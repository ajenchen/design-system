#!/usr/bin/env node
// meta-test for repository-hygiene-invariant。2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: repository-hygiene-invariant.mjs(--profile=authority --check) 該紅時紅、該綠時綠 —— 現況必須 exit 0;
//         future-reserved 宣告少 owner / purpose / activationCondition / lifecycle 任一欄、或日期改成過去(時鐘固定 2026-08-02)→ 驗證函式必須丟例外;
//         在 repo 根寫一個 .tmp- 開頭的暫存檔、在 docs/ 寫兩個內容相同的檔 → 閘必須非 0;夾具 repo 的宣告 symlink 齊全 → 0,
//         拿掉一條、或弄斷一條的目標 → 1 且印出 R3 訊息;每次還原後閘都必須 exit 0
//   紅: 任一斷言不成立 → 丟例外,exit 非 0
//         資訊架構(BL-315):同一輪再寫一個沒分類的頂層資料夾與一個沒人引用的 docs 檔 → 閘非 0,而且逐條指名 R1 暫存檔 / R4 重複群組 /
//         R5 未分類路徑 / R6 孤兒;--now 釘在最早到期日當天 → 非 0 並指名 R8 過期,前一天 → 0(R8 最早一筆不早於 future-reserved
//         lifecycle 時暫補一筆比它早一天的 review、finally 寫回);lifecycle 那天 → 非 0 並指名 lifecycle lapsed
//         (證明過期判定只看日期、不看今天幾號);夾具 repo 沒有分類檔 → 印「資訊架構:略過」,不冒充跑過;
//         同一輪:孤兒路徑寫進待辦生成頁(登記帳)仍被指名、寫進一般文件就不算孤兒;經 tsconfig 別名匯入的檔不算孤兒、
//         同類沒人匯入的檔被指名;一個資料夾直接放上限 + 1 個檔 → R9 指名(待辦生成頁在 finally 逐位元寫回)
//         R10(BL-412):developerHomePathViolations 判定表(非佔位帳號 → 紅且帳號名只印首字;佔位名 / <…> / $HOME / 散文 scope/home/type → 不算;
//         Windows 與 file:// 寫法 → 紅;pendingRemovals 有字面 → 不紅、沒字面 → 紅「已不成立」、到期 → 紅);兩支閘的家目錄字面逐字一致;
//         同一輪孤兒檔多寫一行非佔位帳號的家目錄 → 閘指名 R10 該檔:行
//         R11(BL-495):.ignore 逐字等於 renderGeneratedOutputIgnore → 0;少一條 → R11 指名那一條;沒有檔 → R11「檔不存在」;
//         生成樹排除的子路徑不是生成輸出 → renderGeneratedOutputIgnore 丟例外(.ignore 不得連正本一起藏);現況 repo 根 .ignore 由閘本體比對(上面「現況 exit 0」)
//   綠: 都照預期時 exit 0 並印出 ✅;寫進 repo 的檔在 finally 刪掉、夾具在 finally 刪掉(開始前那些路徑已存在就拒跑),
//       判定表用固定時鐘,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GIT_OUTPUT_MAX_BYTES } from '../../../lib/git-output-cap.mjs'
import { renderGeneratedOutputIgnore } from '../../../lib/governance-protected-roots.mjs'
import { developerHomePathViolations, generatedOutputIgnoreViolations, MAX_DIRECT_FILES, POSIX_USER_HOME, topLevelPurposesFromAreas, validateFutureReservedEntries, WINDOWS_USER_HOME } from '../../../gates/static/repository-hygiene-invariant.mjs'

const runFull = (...extra) => spawnSync(process.execPath, ['--', 'scripts/gates/static/repository-hygiene-invariant.mjs', '--profile=authority', '--check', ...extra], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
const run = (...extra) => runFull(...extra).status ?? 1

const runFixture = (root) => spawnSync(process.execPath, [
  '--', 'scripts/gates/static/repository-hygiene-invariant.mjs', '--profile=authority', '--check', '--root', root,
], { encoding: 'utf8' })

function makeSymlinkFixture({ missing = null, broken = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'repository-hygiene-symlink-'))
  const targets = [
    '.claude/skills',
    'packages/design-system/ds-canonical/hooks',
    'infra/governance/baseline/visual/targeted',
    'infra/governance/baseline/visual/curated',
  ]
  for (const target of targets) {
    if (broken === 'skills' && target === '.claude/skills') continue
    mkdirSync(join(root, target), { recursive: true })
  }
  mkdirSync(join(root, '.changeset'), { recursive: true })
  mkdirSync(join(root, 'infra/governance'), { recursive: true })
  writeFileSync(join(root, '.changeset/config.json'), '{"fixture":"changeset"}\n')
  writeFileSync(join(root, 'infra/governance/release-workflow.json'), '{"fixture":"release-owner"}\n')
  const links = {
    '.claude/snapshots-baseline': '../infra/governance/baseline/visual/targeted',
    'hooks/scripts': '../packages/design-system/ds-canonical/hooks',
    skills: '.claude/skills',
    'snapshots-baseline': 'infra/governance/baseline/visual/curated',
  }
  for (const [path, target] of Object.entries(links)) {
    if (path === missing) continue
    mkdirSync(join(root, path, '..'), { recursive: true })
    symlinkSync(target, join(root, path))
  }
  spawnSync('git', ['init', '--quiet', root], { encoding: 'utf8' })
  spawnSync('git', ['-C', root, 'add', '--all'], { encoding: 'utf8' })
  return root
}

const transient = '.tmp-repository-hygiene-meta-test.mjs'
const duplicateA = 'docs/repository-hygiene-meta-a.txt'
const duplicateB = 'docs/repository-hygiene-meta-b.txt'
const unclassifiedDir = 'ia-meta-unclassified-home'
const unclassifiedFile = `${unclassifiedDir}/notes.md`
// 檔名在執行時才組出來:寫成字面值,本檔就成了「提到它的檔」,孤兒判定會被本檔自己騙過(引用索引讀全 repo,本檔也在內)
const orphanFile = ['docs', `ia-meta-orphan-${process.pid}.md`].join('/')
// 必修修正(規格核對 2026-12-07):登記帳提到不算引用、tsconfig 別名匯入算引用、擠成一層要紅 —— 各自兩面
const ledgerView = 'governance/backlog/user-view.md'
const mentioned = ['docs', `ia-meta-mentioned-${process.pid}.md`].join('/')
const mentioner = ['docs', `ia-meta-mentioner-${process.pid}.md`].join('/')
const aliasTarget = ['src', `ia-meta-alias-target-${process.pid}.ts`].join('/')
const aliasLonely = ['src', `ia-meta-alias-lonely-${process.pid}.ts`].join('/')
const aliasImporter = ['scripts', `ia-meta-alias-importer-${process.pid}.mjs`].join('/')
const crowdedDir = ['docs', `ia-meta-crowded-${process.pid}`].join('/')
const named = (stderr, rule, path) => new RegExp(`${rule} ${path.replace(/[.]/g, '\\.')}: `).test(stderr)
for (const path of [transient, duplicateA, duplicateB, unclassifiedDir, orphanFile, mentioned, mentioner, aliasTarget, aliasLonely, aliasImporter, crowdedDir]) {
  if (existsSync(path)) throw new Error(`refusing to overwrite meta-test path:${path}`)
}

if (run() !== 0) throw new Error('repository hygiene baseline must pass')

const policy = JSON.parse(readFileSync('packages/design-system/ds-canonical/references/repository-hygiene-policy.json', 'utf8'))
// authority 的頂層用途只住分類檔 repositoryAreas(BL-315),驗證 future-reserved 前照閘的做法推回來
const authorityProfile = {
  ...policy.profiles.authority,
  topLevelPurposes: topLevelPurposesFromAreas(JSON.parse(readFileSync('infra/governance/protected-root-classification.json', 'utf8')).repositoryAreas),
}
// 整個 repo 的檔案清單(約 345 KB、隨檔數長):共用緩衝上限 —— 預設 1 MiB 一超過,spawnSync 的 stdout 只剩前 1 MiB、清單靜默變短
const authorityList = spawnSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
if (authorityList.error || authorityList.status !== 0) throw new Error(`git ls-files 失敗:${authorityList.error?.message ?? authorityList.stderr}`)
const authorityInventory = authorityList.stdout.split('\n').filter(Boolean)
const validationInput = {
  profileName: 'authority',
  inventoryPaths: authorityInventory,
  now: new Date('2026-08-02T00:00:00Z'),
}
validateFutureReservedEntries({ ...validationInput, profile: structuredClone(authorityProfile) })
for (const missingField of ['owner', 'purpose', 'activationCondition', 'lifecycle']) {
  const profile = structuredClone(authorityProfile)
  delete profile.futureReservedEntries[0][missingField]
  let rejected = false
  try { validateFutureReservedEntries({ ...validationInput, profile }) }
  catch { rejected = true }
  if (!rejected) throw new Error(`future-reserved declaration missing ${missingField} must fail closed`)
}
{
  const profile = structuredClone(authorityProfile)
  profile.futureReservedEntries[0].lifecycle.date = '2026-08-01'
  let rejected = false
  try { validateFutureReservedEntries({ ...validationInput, profile }) }
  catch { rejected = true }
  if (!rejected) throw new Error('lapsed future-reserved lifecycle must fail closed')
}

// R10(BL-412)判定表:帳號名在執行時才組出來(寫成字面值,本檔自己就成了 R10 的違規)
const someone = ['some', 'one'].join('')
const home = (user) => ['', 'Users', user, 'proj'].join('/')
const homeConfig = { reason: 'meta-test', placeholderUsers: ['alice', 'x'], pendingRemovals: [] }
const homeCase = (text, config = homeConfig, now = new Date('2026-12-11T00:00:00Z')) => developerHomePathViolations({ files: [{ rel: 'docs/a.md', text }], config, now })
for (const [label, text, red] of [
  ['非佔位帳號的家目錄(引號內)', `"path": "${home(someone)}/a.json"`, true],
  ['佔位帳號 alice', `"${home('alice')}/a"`, false],
  ['佔位寫法 <帳號> / $HOME', `cd ${['', 'Users', '<帳號>', 'p'].join('/')} && ls $HOME/x`, false],
  ['散文 scope/home/type 不是路徑', 'scope/home/type/hook 等工程判斷', false],
  ['Windows 家目錄', `run C:\\Users\\${someone}\\proj`, true],
  ['file:// 網址', `at (file://${home(someone)}/node_modules/x.js)`, true],
  ['Linux /home/<帳號>', `HOME='${['', 'home', someone].join('/')}'`, true],
  // 前導邊界 = 前面不是路徑字元(英數 . _ ~ / -):中文行文的「」、中文緊貼、[ ]、<code> 都要擋(修前這四格放行)
  ['「」括住', `見「${home(someone)}」`, true],
  ['中文緊貼', `在${home(someone)}底下`, true],
  ['[ ] 括住', `[${home(someone)}]`, true],
  ['<code> 緊接', `<code>${home(someone)}</code>`, true],
  ['小寫 /users/(macOS 不分大小寫)', `${['', 'users', someone, 'p'].join('/')} `, true],
  // 對照:前面接路徑字元 = 別的路徑的一段;按鍵寫法「↑↓/Home/End」不是家目錄(POSIX 段大小寫照實)
  ['前面接路徑字元(別的路徑的一段)', `vendor${home(someone)}`, false],
  ['按鍵寫法 ↑↓/Home/End', '單 tab stop + ↑↓/Home/End = spec', false],
  // 家目錄換成 ~ 之後仍帶身分的兩種寫法(0.1.0-beta.168;ledger 留了 189 處信箱)
  ['雲端硬碟資料夾名帶信箱', `"~/Library/${['CloudStorage', 'GoogleDrive-'].join('/')}${someone}@example.com/proj/CLAUDE.md"`, true],
  ['雲端硬碟資料夾名用佔位 <信箱>', `"~/Library/${['CloudStorage', 'GoogleDrive-'].join('/')}<信箱>/proj/CLAUDE.md"`, false],
  ['Claude 專案資料夾名帶帳號', `"~/.claude/projects/${['', 'Users', someone, 'Library'].join('-')}-proj/memory/MEMORY.md"`, true],
  ['Claude 專案資料夾名用佔位', '"~/.claude/projects/<專案>/memory/MEMORY.md"', false],
]) {
  const got = homeCase(text)
  if ((got.violations.length > 0) !== red) throw new Error(`R10 判定表「${label}」應${red ? '紅' : '綠'},實得 ${JSON.stringify(got.violations)}(${text})`)
  if (red && (got.violations[0].message.includes(someone) || !got.violations[0].message.includes(`「${someone[0]}…」`))) throw new Error(`R10「${label}」訊息要只印帳號首字:${got.violations[0].message}`)
}
{
  const pendingConfig = (expiresOn) => ({ ...homeConfig, pendingRemovals: [{ path: 'docs/a.md', reason: '等合回點套草稿', expiresOn }] })
  if (homeCase(`"${home(someone)}"`, pendingConfig('2026-12-31')).violations.length !== 0) throw new Error('R10 pendingRemovals:登記的檔還有字面 → 不紅')
  if (!homeCase('nothing here', pendingConfig('2026-12-31')).violations.some((v) => v.message.includes('已不成立'))) throw new Error('R10 pendingRemovals:登記的檔已沒有字面 → 紅「已不成立」')
  if (!homeCase(`"${home(someone)}"`, pendingConfig('2026-12-11')).violations.some((v) => v.message.includes('到期'))) throw new Error('R10 pendingRemovals:到期當天 → 紅')
  let threw = false
  try { homeCase('x', { reason: 'r', placeholderUsers: 'alice', pendingRemovals: [] }) } catch { threw = true }
  if (!threw) throw new Error('R10 政策形狀不對(placeholderUsers 不是陣列)→ 要丟例外')
  // 兩支閘的家目錄字面一致(本閘只多一個帳號名捕獲組)
  const residue = readFileSync('scripts/gates/static/check-provider-neutral-ssot-residue.mjs', 'utf8')
  const literal = (name) => residue.match(new RegExp(`const ${name} = /(.+)/([a-z]*)\n`))?.slice(1, 3).join(' 旗標 ')
  // 只拿掉帳號名那一個捕獲組 ( [字元類]+ ) → [字元類]+
  const strip = (source) => source.replace(/\((?!\?)(\[[^\]]*\]\+)\)/, '$1')
  if (!literal('LITERAL_POSIX_USER_HOME') || literal('LITERAL_POSIX_USER_HOME') !== `${strip(POSIX_USER_HOME.source)} 旗標 ${POSIX_USER_HOME.flags}`) throw new Error(`R10 的 POSIX 家目錄字面與 check-provider-neutral-ssot-residue.mjs 不一致:\n${literal('LITERAL_POSIX_USER_HOME')}\n${strip(POSIX_USER_HOME.source)}`)
  if (!literal('LITERAL_WINDOWS_USER_HOME') || literal('LITERAL_WINDOWS_USER_HOME') !== `${strip(WINDOWS_USER_HOME.source)} 旗標 ${WINDOWS_USER_HOME.flags}`) throw new Error(`R10 的 Windows 家目錄字面與 check-provider-neutral-ssot-residue.mjs 不一致:\n${literal('LITERAL_WINDOWS_USER_HOME')}\n${strip(WINDOWS_USER_HOME.source)}`)
}

// R11(BL-495)判定表:純函式,夾具資料夾,不寫 repo
{
  const derived = { entries: [
    { path: 'generated', classification: 'generated-output', excludes: [] },
    { path: 'hooks', classification: 'generated-output', excludes: ['hooks/scripts'] },
    { path: 'hooks/scripts', classification: 'generated-output', excludes: [] },
    { path: 'scripts', classification: 'canonical-source', excludes: [] },
  ] }
  const expected = renderGeneratedOutputIgnore(derived)
  if (!/^\/generated\n\/hooks\n\/hooks\/scripts\n$/m.test(expected) || expected.includes('/scripts\n/') || /^\/scripts$/m.test(expected)) throw new Error(`R11 renderGeneratedOutputIgnore 只列生成輸出、排序、錨定根目錄:${expected}`)
  const dir = mkdtempSync(join(tmpdir(), 'r11-ignore-'))
  try {
    if (generatedOutputIgnoreViolations(dir, expected).length !== 1 || !generatedOutputIgnoreViolations(dir, expected)[0].message.includes('檔不存在')) throw new Error('R11 沒有 .ignore → 紅「檔不存在」')
    writeFileSync(join(dir, '.ignore'), expected)
    if (generatedOutputIgnoreViolations(dir, expected).length !== 0) throw new Error('R11 .ignore 與應有內容逐字相同 → 綠')
    writeFileSync(join(dir, '.ignore'), expected.replace('/hooks/scripts\n', ''))
    const red = generatedOutputIgnoreViolations(dir, expected)
    if (red.length !== 1 || red[0].rule !== 'R11' || !red[0].message.includes('少 1 條(/hooks/scripts)')) throw new Error(`R11 少一條 → 指名那一條,實得 ${JSON.stringify(red)}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  let threw = false
  try { renderGeneratedOutputIgnore({ entries: [{ path: 'hooks', classification: 'generated-output', excludes: ['hooks/own-canonical'] }] }) } catch { threw = true }
  if (!threw) throw new Error('R11 生成樹排除的子路徑不是生成輸出 → renderGeneratedOutputIgnore 要丟例外(父層略過會連正本一起藏)')
}

// 一輪寫進四種違規(每跑一次全 repo 引用索引約數秒,合成一輪省 CI 時間),每一種都必須被指名
const ledgerViewBytes = readFileSync(ledgerView)
try {
  writeFileSync(transient, 'temporary meta-test artifact\n')
  // 登記帳那一面:孤兒的完整路徑寫進待辦生成頁(ledger)→ 仍是孤兒;引用那一面:寫進一般文件 → 不是孤兒
  writeFileSync(ledgerView, Buffer.concat([ledgerViewBytes, Buffer.from(`\n- ${orphanFile}\n`)]))
  writeFileSync(mentioned, '# mentioned by an ordinary document\n')
  writeFileSync(mentioner, `# points at ${mentioned}\n`)
  // 別名那一面:經 tsconfig.app.json 的 @/* 匯入 → 不是孤兒;沒人匯入的同類檔 → 孤兒
  writeFileSync(aliasTarget, 'export const iaMetaAliasTarget = 1\n')
  writeFileSync(aliasLonely, 'export const iaMetaAliasLonely = 1\n')
  writeFileSync(aliasImporter, `import { iaMetaAliasTarget } from '@/${aliasTarget.slice('src/'.length, -'.ts'.length)}'\nconsole.log(iaMetaAliasTarget)\n`)
  // 擠成一層:一個資料夾直接放上限 + 1 個內容各不相同的檔 → R9
  mkdirSync(crowdedDir)
  for (let index = 0; index <= MAX_DIRECT_FILES; index += 1) writeFileSync(`${crowdedDir}/note-${index}.md`, `# crowded note ${index}\n`)
  writeFileSync(duplicateA, 'paired undeclared duplicate\n')
  writeFileSync(duplicateB, 'paired undeclared duplicate\n')
  mkdirSync(unclassifiedDir)
  writeFileSync(unclassifiedFile, '# a home nobody chartered\n')
  writeFileSync(orphanFile, `# a document no execution surface, document or export mentions\nworkdir: ${home(someone)}/repo\n`)
  const result = runFull()
  if ((result.status ?? 1) === 0) throw new Error('transient / duplicate / unclassified / orphan mutations must fail closed')
  for (const [rule, pattern] of [
    ['R1 transient', /R1 \.tmp-repository-hygiene-meta-test\.mjs/],
    ['R4 duplicate', /R4 docs\/repository-hygiene-meta-a\.txt \| docs\/repository-hygiene-meta-b\.txt/],
    ['R5 unclassified', /R5 ia-meta-unclassified-home: unclassified repository path/],
    ['R6 orphan', new RegExp(`R6 ${orphanFile.replace(/[.]/g, '\\.')}: orphan`)],
    ['R10 home path', new RegExp(`R10 ${orphanFile.replace(/[.]/g, '\\.')}:2: literal developer home path`)],
  ]) if (!pattern.test(result.stderr)) throw new Error(`${rule} was not named:\n${result.stderr}`)
  for (const [label, ok] of [
    ['ledger mention must not count as a reference', named(result.stderr, 'R6', orphanFile)],
    ['ordinary document mention counts as a reference', !named(result.stderr, 'R6', mentioned) && named(result.stderr, 'R6', mentioner)],
    ['tsconfig alias import counts as a reference', !named(result.stderr, 'R6', aliasTarget) && named(result.stderr, 'R6', aliasLonely) && named(result.stderr, 'R6', aliasImporter)],
    ['crowded folder is named', named(result.stderr, 'R9', crowdedDir)],
  ]) if (!ok) throw new Error(`${label}:\n${result.stderr.slice(0, 4000)}`)
} finally {
  writeFileSync(ledgerView, ledgerViewBytes)
  for (const path of [mentioned, mentioner, aliasTarget, aliasLonely, aliasImporter]) rmSync(path, { force: true })
  rmSync(crowdedDir, { recursive: true, force: true })
  rmSync(transient, { force: true })
  rmSync(duplicateA, { force: true })
  rmSync(duplicateB, { force: true })
  rmSync(unclassifiedDir, { recursive: true, force: true })
  rmSync(orphanFile, { force: true })
}

// 過期:時鐘釘在最早到期日當天必紅並指名;前一天必綠 —— 只看日期,與今天幾號無關(M37 第九種形狀)
// future-reserved 的 lifecycle 日期也是到期日,而且到了閘直接丟例外、不走 R8:R8 最早的一筆若不早於它,現況資料測不到 R8
// (2026-12-12 BL-315 處理完 2027-01-31 那批登記後,R8 最早一筆是 2027-06-05,晚於 lifecycle 2027-02-20)。
// 這時暫時在一區 charter 補一筆比 lifecycle 早一天的 review,R8 兩面照測,finally 逐位元寫回;lifecycle 那天另測一次必紅並指名。
{
  const classificationPath = 'infra/governance/protected-root-classification.json'
  const classificationBytes = readFileSync(classificationPath)
  const policy = JSON.parse(readFileSync('packages/design-system/ds-canonical/references/repository-hygiene-policy.json', 'utf8'))
  const dayBeforeOf = (date) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const lifecycleDates = (policy.profiles.authority.futureReservedEntries ?? []).map((entry) => entry.lifecycle.date).sort()
  try {
    const classification = JSON.parse(classificationBytes.toString('utf8'))
    const areas = classification.repositoryAreas
    const r8Dates = () => [...areas.findings.map((finding) => finding.expiresOn), ...areas.areas.filter((area) => area.review).map((area) => area.review.date)].sort()
    if (lifecycleDates.length > 0 && !(r8Dates()[0] < lifecycleDates[0])) {
      const host = areas.areas.find((area) => !area.review)
      host.review = { date: dayBeforeOf(lifecycleDates[0]), note: 'test-repository-hygiene-invariant 暫時補的到期日(R8 兩面對照,finally 寫回)' }
      writeFileSync(classificationPath, `${JSON.stringify(classification, null, 2)}\n`)
    }
    const earliest = r8Dates()[0]
    const dayBefore = dayBeforeOf(earliest)
    const lapsed = runFull(`--now=${earliest}`)
    if ((lapsed.status ?? 1) === 0 || !/R8 \S+: expired /.test(lapsed.stderr)) throw new Error(`lapsed review / finding dates must fail closed and be named (--now=${earliest}):\n${lapsed.stderr}`)
    // R10 pendingRemovals(BL-412)有自己的到期日(等合回點套草稿):比 R8 最早到期日還早的,前一天那一輪只准它被指名、R8 不准出現
    const pendingLapsed = (policy.profiles.authority.developerHomePaths?.pendingRemovals ?? []).filter((entry) => entry.expiresOn <= dayBefore)
    const before = runFull(`--now=${dayBefore}`)
    if (pendingLapsed.length === 0) {
      if ((before.status ?? 1) !== 0) throw new Error(`the day before the earliest expiry (${dayBefore}) must pass:\n${before.stderr}`)
    } else {
      const lines = before.stderr.split('\n').filter((line) => /^\s+- R\d+ /.test(line))
      const unexpected = lines.filter((line) => !pendingLapsed.some((entry) => line.includes(`R10 ${entry.path}: pendingRemovals 到期 ${entry.expiresOn}`)))
      if (/R8 \S+: expired /.test(before.stderr) || unexpected.length > 0 || lines.length !== pendingLapsed.length) {
        throw new Error(`the day before the earliest R8 expiry (${dayBefore}) may only name the lapsed R10 pendingRemovals:\n${before.stderr}`)
      }
    }
    if (lifecycleDates.length > 0) {
      const lifecycleLapsed = runFull(`--now=${lifecycleDates[0]}`)
      if ((lifecycleLapsed.status ?? 1) === 0 || !lifecycleLapsed.stderr.includes(`future-reserved lifecycle lapsed:${lifecycleDates[0]}`)) {
        throw new Error(`a lapsed future-reserved lifecycle must fail closed and be named (--now=${lifecycleDates[0]}):\n${lifecycleLapsed.stderr}`)
      }
    }
  } finally {
    writeFileSync(classificationPath, classificationBytes)
  }
}

if (run() !== 0) throw new Error('repository hygiene must pass after paired mutations are restored')

for (const fixtureCase of [
  { options: {}, expected: 0, label: 'declared symlink fixture baseline' },
  { options: { missing: 'skills' }, expected: 1, label: 'missing declared symlink' },
  { options: { broken: 'skills' }, expected: 1, label: 'broken declared symlink target' },
]) {
  const fixture = makeSymlinkFixture(fixtureCase.options)
  try {
    const result = runFixture(fixture)
    if ((result.status ?? 1) !== fixtureCase.expected) {
      throw new Error(`${fixtureCase.label} expected exit ${fixtureCase.expected}, got ${result.status}\n${result.stdout}\n${result.stderr}`)
    }
    if (fixtureCase.options.missing && !/declared repository symlink is missing/.test(result.stderr)) {
      throw new Error('missing declared symlink did not emit the R3 diagnostic')
    }
    if (fixtureCase.options.broken && !/declared symlink target is missing/.test(result.stderr)) {
      throw new Error('broken declared symlink target did not emit the R3 diagnostic')
    }
    if (!/資訊架構:略過/.test(result.stdout)) throw new Error('fixture repository without a classification must announce the skipped information-architecture rules')
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
}
console.log('✅ repository hygiene paired mutation PASS(transient + duplicate + unclassified + orphan + crowded + R10 home path named; R10 judgment table + regex parity; ledger mention stays orphan, document mention and tsconfig alias import count as references; lapsed dates named, day before passes; future-reserved four-field/lifecycle fail closed; restore PASS)')
