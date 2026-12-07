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
//         R5 未分類路徑 / R6 孤兒;--now 釘在最早到期日當天 → 非 0 並指名 R8 過期(scripts/ charter 2027-01-31),前一天 → 0
//         (證明過期判定只看日期、不看今天幾號);夾具 repo 沒有分類檔 → 印「資訊架構:略過」,不冒充跑過;
//         同一輪:孤兒路徑寫進待辦生成頁(登記帳)仍被指名、寫進一般文件就不算孤兒;經 tsconfig 別名匯入的檔不算孤兒、
//         同類沒人匯入的檔被指名;一個資料夾直接放上限 + 1 個檔 → R9 指名(待辦生成頁在 finally 逐位元寫回)
//   綠: 都照預期時 exit 0 並印出 ✅;寫進 repo 的檔在 finally 刪掉、夾具在 finally 刪掉(開始前那些路徑已存在就拒跑),
//       判定表用固定時鐘,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MAX_DIRECT_FILES, topLevelPurposesFromAreas, validateFutureReservedEntries } from './repository-hygiene-invariant.mjs'

const runFull = (...extra) => spawnSync(process.execPath, ['--', 'scripts/repository-hygiene-invariant.mjs', '--profile=authority', '--check', ...extra], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
const run = (...extra) => runFull(...extra).status ?? 1

const runFixture = (root) => spawnSync(process.execPath, [
  '--', 'scripts/repository-hygiene-invariant.mjs', '--profile=authority', '--check', '--root', root,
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
const authorityInventory = spawnSync('git', ['ls-files'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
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
  writeFileSync(orphanFile, '# a document no execution surface, document or export mentions\n')
  const result = runFull()
  if ((result.status ?? 1) === 0) throw new Error('transient / duplicate / unclassified / orphan mutations must fail closed')
  for (const [rule, pattern] of [
    ['R1 transient', /R1 \.tmp-repository-hygiene-meta-test\.mjs/],
    ['R4 duplicate', /R4 docs\/repository-hygiene-meta-a\.txt \| docs\/repository-hygiene-meta-b\.txt/],
    ['R5 unclassified', /R5 ia-meta-unclassified-home: unclassified repository path/],
    ['R6 orphan', new RegExp(`R6 ${orphanFile.replace(/[.]/g, '\\.')}: orphan`)],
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
{
  const areas = JSON.parse(readFileSync('infra/governance/protected-root-classification.json', 'utf8')).repositoryAreas
  const dates = [...areas.findings.map((finding) => finding.expiresOn), ...areas.areas.filter((area) => area.review).map((area) => area.review.date)].sort()
  const earliest = dates[0]
  const dayBefore = new Date(Date.parse(`${earliest}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const lapsed = runFull(`--now=${earliest}`)
  if ((lapsed.status ?? 1) === 0 || !/R8 \S+: expired /.test(lapsed.stderr)) throw new Error(`lapsed review / finding dates must fail closed and be named (--now=${earliest}):\n${lapsed.stderr}`)
  if (run(`--now=${dayBefore}`) !== 0) throw new Error(`the day before the earliest expiry (${dayBefore}) must pass`)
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
console.log('✅ repository hygiene paired mutation PASS(transient + duplicate + unclassified + orphan + crowded named; ledger mention stays orphan, document mention and tsconfig alias import count as references; lapsed dates named, day before passes; future-reserved four-field/lifecycle fail closed; restore PASS)')
