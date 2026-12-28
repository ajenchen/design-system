#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: story-layer-drift-invariant 這支棘輪在該紅的時候真的會紅、該綠的時候綠,而且它的綠燈來自真的掃到東西
 *         (2026-10-01 全樹 213 個 story:展示 81 / 設計原則 66 / 設計規格 66、數百顆 Button、上千段 class 字串),不是儀器壞掉後的空集合。
 *   紅: 閘的 --selftest 任一格不符 → 本測試紅;把 selftest 的儀器換成壞的(分類器永遠說 micro / 永遠說不是 micro、
 *       字級集合讀成空的)selftest 必須自己回 false;在重建後的 Rating 原文裡把送出鈕改回「給分前停用」必須在那一行紅;
 *       突變:在真檔的示範容器加入固定間距，拿掉 `@story-counter-example` → 那一行紅;同一段連標記搬進展示層 → 仍紅;
 *       description-list 展示的 h3 標題改回 div → (c) 在那一行紅(規格層真檔 time-picker.anatomy 照樣 0 筆);
 *       spec 出處原句(typography.spec.md、sidebar.spec.md、story-rules.md「三層定位」與測試範例可見性等)被改掉、
 *       ci.yml 出現 --write-baseline、CI 不再呼叫 test:story-layer-drift → 紅;
 *       「基準不得比 base 寬」以 HEAD 那棵樹的真資料走:多記一筆 / 替新檔預留 → 紅,反例標記多 → 只列 review;--base 打錯 → 儀器失效;
 *       基準裡出現「還沒輪到的九個資料夾」以外的漂移數字(反例標記 / 逃生口放行除外)→ 紅;任一個 story 標記引用的 `*.spec.md:N` 指到不存在的檔或
 *       超出檔尾、或 2026-10-01 掃除標記最常引用的那幾句(layoutSpace.spec.md、tag.spec.md、
 *       file-item.spec.md、category-templates.md 正反例分工)內容被改掉 → 紅。
 *       CLI 接線端到端(2026-10-06 審查:13 個突變只碰純函式,把「有新增就紅」改成 if (false) 沒有任何檢查發現):在臨時 git repo
 *       (閘 + 分類器 + 字級 token + 出處原文 + 三層各一支夾具 story,基準由閘自己寫、提交成 base)裡跑 runCli 與真的 `node 閘`:
 *       乾淨 → 0;三層各注入一筆 → 1(展示層那筆同時驗 gap-x / inline style margin / cn() 參數都被點名);數字一致的手改基準
 *       (+1、合法指紋、totals 跟著加)對 base → 1;格式不合的基準 → 1;CI 沒有 base → 2;掃到 0 個 story → 2;
 *       本機沒有 origin/main → 2(只有本地 main 分支也是 2,不退回 HEAD 跟自己比)、補上 origin/main → 0;
 *       規格層範例或 stories-helpers 手寫字級 / 行高 / 字距、頁面自己寫一段說明的樣式 → 1 並點名、小工具 0 檔 → 2(2026-12-22);@submit-intent 出處原文被拿掉 → 2;CI 裡數字變少卻沒收緊基準 → 1(本機 → 0);新增一個逃生口放行 → 1、--write-baseline 後 → 0。
 *   綠: selftest 全過;全樹對已提交的基準沒有新增、基準格式合法;全樹一次判與逐檔判的結果逐筆相同;
 *        送出鈕用 useFormValidation 自己的 submitDisabled 時 0 筆。判定函式直接 import 呼叫;子行程只有被測閘自己叫的分類器、
 *        臨時 repo 的 git,以及兩次真的 `node scripts/gates/static/story-layer-drift-invariant.mjs`(驗進入點那一行)。不讀時間、不開瀏覽器,重複跑結果相同。
 */
// meta-test for story-layer-drift-invariant —— 兩面對照,主角是 82f24938 的原版 Rating「送出評分流程」與重建後的 Rating。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, globSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  BASELINE_PATH,
  COUNTER_KEY,
  PRODUCT_TEXT_KEY,
  ESCAPE_KEY,
  COUNTER_EXAMPLE_SOURCES,
  SUBMIT_INTENTS,
  runCli,
  InstrumentError,
  RATING_STORY,
  REPO,
  RULES,
  SELF,
  analyzeSource,
  auditBaselineAgainstBase,
  compareWithBaseline,
  helperTypography,
  listScope,
  loadInstruments,
  readBaseline,
  LAYERS,
  layerOf,
  listPrivateFiles,
  resolveBase,
  ruleApplies,
  scanTree,
  selftest,
  treeAtCommit,
  validateBaseline,
} from '../../../gates/static/story-layer-drift-invariant.mjs'

let passed = 0
const check = (label, fn) => { fn(); passed++; console.log(`✓ ${label}`) }
// 掃描量下限取 2026-10-01 實測(213 檔:展示 81 / 原則 66 / 規格 66)往下留餘裕;glob 或分層壞掉時會掉到遠低於這裡。
// class 字串 2026-12-22 起 2895 段(說明的粗細、字體收進共用小工具的選項),下限跟著降到 2000。
// 「0 筆漂移」只有在這一關過了之後才是事實 —— 否則是儀器把東西漏光了(M37 第八種形狀:沒量到 ≠ 沒有)。
const assertRealScan = (stats, where) => {
  assert.ok(stats.files >= 150 && stats.buttons >= 300 && stats.classStrings >= 2000, `${where}掃描量太少,儀器可能壞了:${JSON.stringify(stats)}`)
}
const instruments = loadInstruments()
const quiet = []
const keys = (hits) => hits.map((h) => `${h.rule}@${h.line}`)

check('閘的 --selftest 全過(原版 Rating 三條紅、合成新檔四條各在指定行紅、乾淨檔 0 筆、不合法註記仍紅)', () => {
  const lines = []
  assert.equal(selftest((l) => lines.push(l)), true, lines.join('\n'))
})

check('selftest 不是恆綠:儀器換成壞的,selftest 自己要回 false', () => {
  const allMicro = { ...instruments, classify: () => new Set() }
  const noneMicro = { ...instruments, classify: (_text, lines) => new Set(lines) }
  const blindTypography = { ...instruments, typography: { ...instruments.typography, headingSizes: new Set(), allowed: new Set() } }
  for (const [why, broken] of [['分類器永遠說 micro', allMicro], ['分類器永遠說不是 micro', noneMicro], ['字級集合讀成空的', blindTypography]]) {
    assert.equal(selftest((l) => quiet.push(l), REPO, broken), false, `${why} 時 selftest 應該紅`)
  }
})

const baseline = readBaseline()
check('已提交的基準格式合法,全樹對它沒有新增漂移,而且真的掃到東西', () => {
  assert.ok(baseline, `${BASELINE_PATH} 不存在`)
  assert.deepEqual(validateBaseline(baseline, { scope: listScope() }), [])
  const { perFile, counterPerFile, escapePerFile, stats } = scanTree({ instruments })
  // 下限取 2026-10-01 實測(213 檔:展示 81 / 原則 66 / 規格 66)往下留餘裕;glob 或分層壞掉時會掉到遠低於這裡
  assert.ok(stats.files >= 180 && stats.buttons >= 300 && stats.classStrings >= 2000, `掃描量太少,儀器可能壞了:${JSON.stringify(stats)}`)
  // 私有檔 2026-12-28 實測收 12 個、不收 8 個;三層照舊各 ≥ 50
  for (const [layer, n] of Object.entries(stats.layers)) assert.ok(n >= (layer === 'private' ? 8 : 50), `${LAYERS[layer].label}只掃到 ${n} 檔,範圍可能壞了:${JSON.stringify(stats.layers)}`)
  for (const [rel, hits] of perFile) for (const h of hits) assert.ok(LAYERS[layerOf(rel)].rules.includes(h.rule), `${rel}:${h.line} ${h.rule} 不在 ${LAYERS[layerOf(rel)].label}的範圍,卻被算成命中`)
  const { increases, decreases } = compareWithBaseline(perFile, baseline, counterPerFile, escapePerFile)
  assert.deepEqual(increases.map((i) => `${i.file} ${i.rule} ${i.before}→${i.after}`), [])
  // CI 不准留鬆的基準:已提交的基準必須剛好等於實測(數字變少要在同一個 PR 收緊)
  assert.deepEqual(decreases.map((d) => `${d.file} ${d.rule} ${d.before}→${d.after}`), [], '已提交的基準比實測鬆 —— 跑 --write-baseline 收緊')
})

check('「基準不得比 base 寬」用真資料走一遍:git 讀得到 HEAD 那棵樹;HEAD 實測 → 基準多記一筆就紅、替新檔預留就紅', () => {
  const head = resolveBase(REPO, ['--base=HEAD'], {})
  assert.ok(head && /^[0-9a-f]{40}$/.test(head.mergeBase), `--base=HEAD 應解析成一個 commit,實得 ${JSON.stringify(head)}`)
  assert.throws(() => resolveBase(REPO, ['--base=no-such-ref-for-story-layer-drift-control'], {}), InstrumentError, '明確指定的 base 打錯 = 儀器失效(不退回別的 ref)')
  const tree = treeAtCommit(REPO, head.mergeBase)
  assert.ok(tree.hasGate && tree.files.length >= 150, `HEAD 那棵樹應有這支閘與 ≥ 150 個 story,實得 ${tree.files.length}`)
  // 讀出來的原文 = git 裡的 blob(對照組:任挑一檔與 git show 比)
  const sample = tree.files.find((f) => f.endsWith('rating.stories.tsx'))
  assert.equal(tree.read(sample), spawnSync('git', ['show', `${head.mergeBase}:${sample}`], { cwd: REPO, encoding: 'utf8' }).stdout)
  const measured = scanTree({ instruments, files: tree.files, read: tree.read })
  // 「HEAD 沒有任何漂移」與「儀器壞了掃出空集合」在 perFile 上長得一樣(都是空的)—— 先證明真的掃到東西,空集合才算數。
  // 2026-10-14(SM2b ③):903ef551 把漂移掃到 0 之後 perFile 是空的,下面原本直接取第一筆 → TypeError 崩在這裡(夜間才跑到)。
  assertRealScan(measured.stats, 'HEAD 那棵樹')
  assert.throws(() => assertRealScan(scanTree({ instruments, files: [], read: tree.read }).stats, '對照組'), /掃描量太少/, '對照組:0 個檔的掃描必須被判成儀器壞了,不得當成「沒有漂移」')
  // 從 HEAD 實測直接建出來的基準:剛好不寬 → 0 筆
  const exact = JSON.parse(JSON.stringify({ files: Object.fromEntries([...measured.perFile].map(([rel, hs]) => [rel, Object.fromEntries(Object.keys(RULES).map((r) => [r, { count: hs.filter((h) => h.rule === r).length }]).filter(([, v]) => v.count))])) }))
  assert.deepEqual(auditBaselineAgainstBase(exact, measured).problems, [])
  // 突變 1:同一份多記一筆(數字一致的手改)→ 紅,指名那一檔。
  // HEAD 有漂移時拿第一筆加 1;HEAD 0 漂移時(現況)挑 HEAD 裡一個真的存在、該規則適用的檔記 1 筆(實測 0)—— 同一個性質:基準比 base 寬。
  const [rel, rule] = (() => {
    const first = Object.entries(exact.files)[0]
    if (first) return [first[0], Object.keys(first[1])[0]]
    const target = [...tree.files].sort().find((f) => ruleApplies(f, 'hardcoded-spacing'))
    assert.ok(target, 'HEAD 那棵樹找不到任何適用 hardcoded-spacing 的 story —— 範圍壞了')
    return [target, 'hardcoded-spacing']
  })()
  const plus = structuredClone(exact)
  plus.files[rel] ??= {}
  plus.files[rel][rule] ??= { count: 0 }
  plus.files[rel][rule].count += 1
  assert.deepEqual(auditBaselineAgainstBase(plus, measured).problems.map((pr) => `${pr.file} ${pr.key}`), [`${rel} ${rule}`])
  // 突變 2:替 HEAD 沒有的檔預留額度 → 紅
  const reserve = structuredClone(exact)
  reserve.files['packages/design-system/src/components/Future/future.stories.tsx'] = { 'hardcoded-spacing': { count: 3 } }
  assert.equal(auditBaselineAgainstBase(reserve, measured).problems.length, 1)
  // 突變 3:反例標記比 HEAD 多 → 只進 review,不擋(它要隨基準檔送審,數字由棘輪鎖)
  const counter = structuredClone(exact)
  counter.files['packages/design-system/src/components/Tag/tag.principles.stories.tsx'] = { [COUNTER_KEY]: { count: 9 } }
  const audit = auditBaselineAgainstBase(counter, measured)
  assert.ok(audit.problems.length === 0 && audit.review.length === 1, JSON.stringify(audit))
})

// 五條規則在每一檔都是 0(2026-10-01 掃完間距與字級,2026-12-22 說明文字全部換成共用小工具):基準裡只准剩被標記放行的數字
const RELEASED = new Set([COUNTER_KEY, ESCAPE_KEY, PRODUCT_TEXT_KEY])
check('基準裡沒有漂移:只准出現被標記放行的數字(反例標記 / 逃生口 / 產品畫面自己的字)', () => {
  const stray = []
  for (const [rel, entry] of Object.entries(baseline.files)) {
    for (const [key, v] of Object.entries(entry)) if (!RELEASED.has(key) && v.count > 0) stray.push(`${rel} ${key} ${v.count}`)
  }
  assert.deepEqual(stray, [], '掃過的檔不得在基準裡留漂移數字(改用 token 或在該行寫逃生口 / 反例標記)')
  // 對照組:同一份基準替一個掃過的檔記 1 筆 → 上面那條必須抓得到
  const probe = structuredClone(baseline)
  probe.files['packages/design-system/src/components/Tag/tag.stories.tsx'] = { 'hardcoded-spacing': { count: 1, hits: ['0123456789ab'] } }
  const caught = Object.entries(probe.files).filter(([, entry]) => Object.entries(entry).some(([key, v]) => !RELEASED.has(key) && v.count > 0))
  assert.equal(caught.length, 1, '對照組沒被抓到 —— 這條檢查本身壞了')
})

// 2026-12-01(BL-158):分類器改看 JSX 結構後,全樹一次判改成「一次叫、每個檔各自建樹」(classify.files)。
// 對照組:照舊做法把兩個檔接成一份(中間墊空白行),A 沒關上的清單會把 B 的兩個 li 收成自己的子元素 → 誤判成 micro。
check('逐檔建樹:上一個檔沒關上的元素不會收走下一個檔的元素(接成一份時會判錯)', () => {
  const a = 'export const A = () => (\n  <ul className="flex flex-col gap-2">\n'
  const b = '  <li>Q3 roadmap</li>\n  <li>Q4 roadmap</li>\n'
  assert.equal(typeof instruments.classify.files, 'function', '分類器應帶 .files(一次叫、逐檔建樹)')
  const [fa, fb] = instruments.classify.files([{ text: a, lines: [2] }, { text: b, lines: [] }])
  assert.ok(fa.has(2) && fb.size === 0, `逐檔建樹:A 的清單沒有 li,第 2 行應判成不是 micro,實得 ${[...fa]} / ${[...fb]}`)
  assert.ok(!instruments.classify(a + '\n'.repeat(17) + b, [2]).has(2), '對照組:接成一份時 B 的 li 應被收進 A 的清單(證明接檔真的會判錯)')
})

check('全樹一次判(逐檔建樹)與逐檔判,結果逐筆相同', () => {
  // 三層都要有:原則層的分類器候選行會跟展示層接在同一份裡判,規格層不送候選行
  const files = ['packages/design-system/src/components/Dialog/dialog.stories.tsx', 'packages/design-system/src/components/Field/field.stories.tsx', RATING_STORY, 'packages/design-system/src/components/FileItem/file-item.stories.tsx',
    'packages/design-system/src/components/Field/field.principles.stories.tsx', 'packages/design-system/src/components/ScrollArea/scroll-area.principles.stories.tsx', 'packages/design-system/src/components/TimePicker/time-picker.anatomy.stories.tsx']
  const batch = scanTree({ instruments, files }).perFile
  for (const rel of files) {
    const single = analyzeSource(rel, readFileSync(join(REPO, rel), 'utf8'), instruments).hits
    assert.deepEqual(keys(batch.get(rel) ?? []), keys(single), `${rel} 一次判與逐檔判不同`)
  }
})

// 即使教材已不需要反例，仍在記憶體替現有頁面的根節點插入一組對照。
const COUNTER_PRINCIPLES = 'packages/design-system/src/components/Skeleton/skeleton.principles.stories.tsx'
const COUNTER_SHOWCASE = 'packages/design-system/src/components/Skeleton/skeleton.stories.tsx'
check('同一個反例只有在原則頁加上標記才可使用固定間距', () => {
  const original = readFileSync(join(REPO, COUNTER_PRINCIPLES), 'utf8')
  const text = original.replace(/<TutorialPage\b[^>]*>/, `$&
        {/* @story-counter-example: 反例示範固定間距 */}
        <div className="p-3"><Skeleton /></div>`)
  const lines = text.split('\n')
  const markerAt = lines.findIndex((l) => l.includes('@story-counter-example: 反例示範固定間距')) + 1
  assert.ok(markerAt > 0, `${COUNTER_PRINCIPLES} 找不到 @story-counter-example(被改寫了?請更新本突變的錨點)`)
  const spacingHits = (src) => analyzeSource(COUNTER_PRINCIPLES, src, instruments).hits.filter((h) => h.rule === 'hardcoded-spacing')
  assert.deepEqual(spacingHits(text), [], `${COUNTER_PRINCIPLES} 目前應 0 筆寫死間距`)
  const stripped = [...lines.slice(0, markerAt - 1), ...lines.slice(markerAt)].join('\n')
  const hits = spacingHits(stripped)
  assert.deepEqual(keys(hits), [`hardcoded-spacing@${markerAt}`], '拿掉反例標記後,原本被標的那一行(上移一行)應紅')
  const asShowcase = analyzeSource(COUNTER_SHOWCASE, text, instruments).hits.filter((h) => h.line === markerAt + 1)
  assert.ok(asShowcase.length === 1 && asShowcase[0].note?.includes('只在設計原則層'), `同一份原文當展示層看,被標的那一行應仍紅並說明,實得 ${JSON.stringify(asShowcase)}`)
})

const TIME_PICKER_ANATOMY = 'packages/design-system/src/components/TimePicker/time-picker.anatomy.stories.tsx'
// 錨點(2026-11-05 整合改):原本在 time-picker.anatomy 找單行 h4 標題 —— fields 44a1c83f 把那些標題收進共用 ExampleSection,
// 全庫設計規格檔已沒有「字級 + 字重」的單行標題可突變(git grep 0 筆)。突變改用展示層真檔 description-list.stories.tsx 的
// h3「訂單摘要」;「規格層真檔的寫死間距照樣 0 筆」仍量 time-picker.anatomy(寫死間距類 class 都是並排或小距離,判定 0 筆 = 規格層只收上下疊的大距離)。
const HEADING_REAL = 'packages/design-system/src/components/DescriptionList/description-list.stories.tsx'
check('突變:真檔 description-list 展示的 h3 標題改回 div → (c) 在那一行紅;規格層真檔 time-picker.anatomy 的寫死間距照樣 0 筆', () => {
  // 這裡只問間距;那一檔的說明文字還沒換文件樣式之前有 (f) 的命中,由棘輪記帳
  assert.deepEqual(analyzeSource(TIME_PICKER_ANATOMY, readFileSync(join(REPO, TIME_PICKER_ANATOMY), 'utf8'), instruments).hits, [], `${TIME_PICKER_ANATOMY} 目前應 0 筆`)
  const text = readFileSync(join(REPO, HEADING_REAL), 'utf8')
  const lines = text.split('\n')
  const at = lines.findIndex((l) => /<h([1-6]) className="text-h6 font-(?:semibold|medium)[^"]*">[^<]+<\/h\1>/.test(l)) + 1
  assert.ok(at > 0, `${HEADING_REAL} 找不到單行 h1–h6 標題(被改寫了?請更新本突變的錨點)`)
  assert.deepEqual(analyzeSource(HEADING_REAL, text, instruments).hits, [], `${HEADING_REAL} 目前應 0 筆`)
  lines[at - 1] = lines[at - 1].replace(/<h[1-6] /, '<div ').replace(/<\/h[1-6]>/, '</div>')
  assert.deepEqual(keys(analyzeSource(HEADING_REAL, lines.join('\n'), instruments).hits), [`div-heading@${at}`])
})

const ratingNow = readFileSync(join(REPO, RATING_STORY), 'utf8')
// 2026-11-17 起(規格第三列「需要填的欄位只有一個」)真檔的送出鈕接 hook 的 submitDisabled(soleRequiredField 算沒給分);
// 突變仍是「手寫 rating === 0」—— 同樣是給分前停用,但不是 hook 算的 = 第二份規則,照紅
const SUBMIT = '<Button type="submit" variant="primary" disabled={form.submitDisabled}>送出評分</Button>'
check('突變:重建後的 Rating 把送出鈕改回手寫的「給分前停用」→ 在那一行紅;hook 自己的 submitDisabled(現行真檔)→ 不紅', () => {
  const at = ratingNow.split('\n').findIndex((l) => l.includes(SUBMIT)) + 1
  assert.ok(at > 0, `重建後的 Rating 找不到送出鈕 ${SUBMIT}(被改寫了?請更新本突變的錨點)`)
  const reverted = ratingNow.replace(SUBMIT, '<Button type="submit" variant="primary" disabled={form.values.rating === 0}>送出評分</Button>')
  const hits = analyzeSource(RATING_STORY, reverted, instruments).hits.filter((h) => h.rule === 'primary-submit-disabled')
  assert.deepEqual(keys(hits), [`primary-submit-disabled@${at}`])
  const hookState = ratingNow.replace(SUBMIT, '<Button type="submit" variant="primary" disabled={form.submitDisabled}>送出評分</Button>')
  assert.deepEqual(analyzeSource(RATING_STORY, hookState, instruments).hits.filter((h) => h.rule === 'primary-submit-disabled'), [])
})

check('規則出處仍在(原句被改掉,閘的說明就會指錯地方)', () => {
  // 核對原句在不在那一份規格裡,不核對行號 —— 規格只是上下搬動、意思沒變時不該紅(2026-12-22 文字收斂搬動三處就紅)
  const cites = [
    ['packages/design-system/src/tokens/typography/typography.spec.md', '視覺標題 ≠ 語義標題（一律用 `h1–h6`'],
    ['packages/design-system/src/tokens/typography/typography.spec.md', 'token 決定，不可繞過'],
    ['packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md', '元素間 gap 硬寫'],
    ['packages/design-system/src/components/Field/form-validation.spec.md', '不看填了沒、填對沒,一律 enabled'],
    ['packages/design-system/src/components/Field/form-validation.spec.md', '❌ 對 Create form 用 disabled-until-dirty Submit button'],
    ['packages/design-system/src/components/Field/form-validation.spec.md', 'Create always-enabled / Update disabled-until-dirty 不對稱'],
    // (c) 不收 span 的出處:標頭文字(workspace brand)明文用 text-body-lg font-medium
    ['packages/design-system/src/components/Sidebar/sidebar.spec.md', '**一律使用 `text-body-lg font-medium`**'],
    // @layout-space-magic-ok 標記最常引用的幾列(右欄「刻意固定」的各類 + 判準一句話)
    ...['同範疇 / bundled', '緊密相關(同一組值的起迄)', '同質 list 的列間距', 'micro / icon / 控件內部', '為視覺平衡 / 對稱 刻意調的值', '元件自身刻意固定', '判準一句話']
      .map((needle) => ['packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md', needle]),
    ['packages/design-system/src/components/Tag/tag.spec.md', 'Tag 與 Tag 之間：`gap-1`'],
    ['packages/design-system/src/components/FileItem/file-item.spec.md', 'compact form `gap-1`'],
  ]
  // 範例規則會重新編排。直接核對決定分層和可見性的原句，換行號不影響判定。
  const rule = readFileSync(join(REPO, 'packages/design-system/ds-canonical/rules/story-rules.md'), 'utf8')
  for (const fragment of [
    '側欄與文件頁不顯示，清單、直接網址、無障礙與互動測試仍保留。',
    '| 1 展示 | `*.stories.tsx`',
    '| 2 設計規格 | `*.anatomy.stories.tsx`',
    '| 3 設計原則 | `*.principles.stories.tsx`',
  ]) assert.ok(rule.includes(fragment), 'story-rules.md 缺少「' + fragment + '」')
  const guide = readFileSync(join(REPO, 'packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md'), 'utf8')
  assert.ok(guide.includes('正反例只在設計原則頁並列'))
  for (const [rel, needle] of cites) assert.ok(readFileSync(join(REPO, rel), 'utf8').includes(needle), `${rel} 找不到「${needle}」`)
  for (const [id, rule] of Object.entries(RULES)) assert.doesNotMatch(rule.owner, /\.md:\d/, `${id} 的出處要引原句,不引行號`)
})

check('story 標記引用的每一個 `*.spec.md:N` 都指得到(檔在、行號沒超出檔尾)', () => {
  const specs = new Map()
  for (const f of globSync('packages/design-system/**/*.spec.md', { cwd: REPO })) {
    const name = f.split('/').pop()
    specs.set(name, [...(specs.get(name) ?? []), f])
  }
  const MARKER_RE = /@(?:layout-space-magic-ok|story-counter-example):[^\n]*/g
  const CITE_RE = /([A-Za-z][\w-]*\.spec\.md):(\d+)(?:-(\d+))?/g
  const citesIn = (text) => [...text.matchAll(MARKER_RE)].flatMap((m) => [...m[0].matchAll(CITE_RE)])
  const dangling = []
  const scope = listScope()
  for (const rel of scope) {
    for (const c of citesIn(readFileSync(join(REPO, rel), 'utf8'))) {
      const candidates = specs.get(c[1]) ?? []
      const last = Number(c[3] ?? c[2])
      if (!candidates.length) dangling.push(`${rel}:${c[0]}(找不到 ${c[1]})`)
      else if (!candidates.some((f) => readFileSync(join(REPO, f), 'utf8').split('\n').length >= last)) dangling.push(`${rel}:${c[0]}(超出檔尾)`)
    }
  }
  // 儀器證據不拿真實引用數當下限:C6(owner-claims)要「檔名:行號」改宣告名 / 段名,真實引用只會變少
  // (2026-10-28 basic 家族放行章改引段名,371 → 275,原本的 ≥ 300 下限因此假紅 —— 量具在指控一個正確的改動)。
  // 改成兩件跟改寫無關的事:掃到的檔數(同 assertRealScan 的下限),與正對照(一段含兩個引用的標記必須數到 2、且都指得到檔)。
  assert.ok(scope.length >= 150, `掃到的 story 檔太少(${scope.length}),掃描可能壞了`)
  const positive = '{/* @layout-space-magic-ok: 夾具(layoutSpace.spec.md:13;tag.spec.md:1-2) */}' // @cite-fixture:正對照
  const hits = citesIn(positive)
  assert.equal(hits.length, 2, `正對照應數到 2 個引用,實得 ${hits.length}`)
  assert.ok(hits.every((c) => (specs.get(c[1]) ?? []).some((f) => readFileSync(join(REPO, f), 'utf8').split('\n').length >= Number(c[3] ?? c[2]))), '正對照的引用應指得到檔')
  assert.deepEqual(dangling, [])
  // 對照組:一個指到檔尾之外的引用必須被抓到
  const fake = '{/* @layout-space-magic-ok: 夾具(layoutSpace.spec.md:99999) */}' // @cite-fixture:故意指到檔尾之外的對照組
  const m = [...fake.matchAll(/([A-Za-z][\w-]*\.spec\.md):(\d+)/g)][0]
  assert.ok(!(specs.get(m[1]) ?? []).some((f) => readFileSync(join(REPO, f), 'utf8').split('\n').length >= Number(m[2])), '對照組(:99999)應被判為超出檔尾')
})


// ── CLI 接線端到端(臨時 git repo)──────────────────────────────────────────────
// 閘的檔案、分類器、字級 token、出處原文照真檔複製;三層各一支夾具 story;node_modules 用 symlink(typescript / tailwindcss)。
const FIXTURE_FILES = [
  SELF,
  // 閘 import 的共用庫(讀基準時跟著改名找舊路徑);0.1.0-beta.162 BL-315 起閘住 scripts/gates/static/,相對路徑 ../../lib/
  'scripts/lib/git-path-at-rev.mjs',
  // git-path-at-rev.mjs 的緩衝上限常數住這支(0.1.0-beta.168 enobufs2 包),import 鏈少了它閘在夾具裡載入就失敗
  'scripts/lib/git-output-cap.mjs',
  // 列檔名帶 -z 之後怎麼切(0.1.0-beta.168 BL-832)
  'scripts/lib/git-nul-paths.mjs',
  // (f) 頁面自己寫說明文字的樣式:判斷式(2026-12-22)
  'scripts/lib/document-text-hits.mjs',
  // 範例用的私有檔:誰用它(2026-12-28)與它借的匯入解析
  'scripts/lib/story-private-files.mjs',
  'scripts/lib/story-import-reach.mjs',
  // 它切 class 變體用的那一份(document-text-hits.mjs import)
  'scripts/lib/class-token.mjs',
  // 自組列的留白判定住在 lint-ds-internal-imports.mjs(rowPartIssues),它的相依也要帶
  'scripts/lint-ds-internal-imports.mjs',
  'scripts/lib/consumer-output-roots.mjs',
  'scripts/lib/source-comments.mjs',
  // hook 的共用 lib 整個資料夾帶過去:分類器(_micro_geometry.sh)會再載別支,手列漏過兩次(2026-12-01 _comment_mask.sh、2026-12-22 _hook_integrity.sh)
  ...globSync('packages/design-system/ds-canonical/hooks/lib/*.sh', { cwd: REPO }),
  'packages/design-system/src/tokens/utility-registry.json',
  'packages/design-system/src/tokens/typography/typography.css',
  'packages/design-system/src/tokens/layoutSpace/layoutSpace.css',
  // (d) 2026-10-20 擴充:DS 顏色集合從 tokens 的 @theme --color-* 讀
  ...globSync('packages/design-system/src/tokens/**/*.css', { cwd: REPO }).filter((f) => /@theme/.test(readFileSync(join(REPO, f), 'utf8'))),
  ...new Set([...Object.values(SUBMIT_INTENTS).map((d) => d.spec), ...COUNTER_EXAMPLE_SOURCES.map((d) => d.spec)]),
]
const FX = {
  showcase: 'packages/design-system/src/components/Demo/demo.stories.tsx',
  principles: 'packages/design-system/src/components/Demo/demo.principles.stories.tsx',
  anatomy: 'packages/design-system/src/components/Demo/demo.anatomy.stories.tsx',
}
/** 範例共用小工具(2026-12-22:本閘的 (d) 也看 stories-helpers) */
const FX_HELPER = 'packages/design-system/src/stories-helpers/anatomy/demo-utils.tsx'
const FX_SOURCE = {
  [FX.showcase]: [
    "import { Button } from '@/design-system/components/Button/button'",
    'export const Demo = () => (',
    '  <div className="flex flex-col gap-[var(--layout-space-loose)]">',
    '    <h3 className="text-h6 font-semibold">建立專案</h3>',
    '    <div className="flex flex-col gap-12">舊的寫死間距(基準記 1 筆)</div>',
    '    <Button variant="primary">建立</Button>',
    '  </div>',
    ')',
    '',
  ].join('\n'),
  [FX.principles]: [
    'export const Rule = () => (',
    '  <div className="flex flex-col gap-[var(--layout-space-loose)]">',
    '    {/* @layout-space-magic-ok: 夾具 —— 刻意固定的 16px 樣本卡內距 */}',
    '    <div className="rounded-md border p-4">樣本卡</div>',
    '  </div>',
    ')',
    '',
  ].join('\n'),
  [FX.anatomy]: [
    'export const Overview = () => (',
    '  <div className="flex flex-col gap-6">',
    '    <h4 className="text-h6 font-semibold">量測</h4>',
    '    <Inspector />',
    '  </div>',
    ')',
    '',
  ].join('\n'),
  [FX_HELPER]: "export const Label = ({ children }) => <span className=\"text-caption text-fg-muted\">{children}</span>\n",
}
const fxGit = (dir, ...args) => {
  const r = spawnSync('git', ['-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' })
  assert.equal(r.status, 0, `git ${args.join(' ')} 失敗:${r.stderr}`)
  return r.stdout
}
function createFixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'story-layer-drift-cli-'))
  assert.ok(dir && readdirSync(dir).length === 0, 'mkdtemp 失敗')
  for (const rel of FIXTURE_FILES) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    cpSync(join(REPO, rel), join(dir, rel))
  }
  for (const [rel, text] of Object.entries(FX_SOURCE)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
  writeFileSync(join(dir, 'package.json'), '{ "name": "story-layer-drift-fixture", "private": true }\n')
  writeFileSync(join(dir, '.gitignore'), 'node_modules\n')
  symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'))
  // --write-baseline 寫到 scripts/data/(0.1.0-beta.162 BL-315 搬家後的位置),夾具 repo 要先有這個資料夾
  mkdirSync(join(dir, 'scripts', 'data'), { recursive: true })
  fxGit(dir, 'init', '-q', '-b', 'work')
  const sink = []
  assert.equal(runCli({ repo: dir, argv: ['--write-baseline'], env: {}, out: (l) => sink.push(l), err: (l) => sink.push(l) }), 0, sink.join('\n'))
  fxGit(dir, 'add', '-A')
  fxGit(dir, 'commit', '-q', '-m', 'base')
  return dir
}
const fxRun = (dir, argv, env = {}) => {
  const lines = []
  const code = runCli({ repo: dir, argv, env, out: (l) => lines.push(l), err: (l) => lines.push(l) })
  return { code, text: lines.join('\n') }
}
const fxReset = (dir) => { fxGit(dir, 'checkout', '-q', '--', '.'); fxGit(dir, 'clean', '-fdq') }
const fxEdit = (dir, rel, from, to) => {
  const text = readFileSync(join(dir, rel), 'utf8')
  assert.ok(text.includes(from), `夾具 ${rel} 找不到「${from}」`)
  writeFileSync(join(dir, rel), text.replace(from, to))
}

check('真樹:每個 `_` 開頭的檔只落在一邊;滑桿的示範小工具收、入口鈕點擊探針與選單自己的零件不收', () => {
  const { visible, hidden } = listPrivateFiles()
  const has = (list, name) => list.some((f) => f.endsWith(`/${name}`))
  assert.ok(has(visible, '_slider-demo.tsx') && has(visible, '_board-card.tsx'), `給讀者看的範例用到的應收(含隔一層):${visible.join(' ')}`)
  assert.ok(has(hidden, '_fab-click-probe.tsx') && has(hidden, '_disabled-parts.tsx'), `量測探針與元件自己的零件不收:${hidden.join(' ')}`)
  assert.equal(visible.filter((f) => hidden.includes(f)).length, 0)
})

const fixture = createFixtureRepo()
try {
  check('CLI 接線:乾淨的臨時 repo → 0;基準是閘自己寫的(展示層舊間距 1 筆、原則層逃生口 1 筆)', () => {
    const r = fxRun(fixture, ['--base=HEAD'])
    assert.equal(r.code, 0, r.text)
    const doc = JSON.parse(readFileSync(join(fixture, BASELINE_PATH), 'utf8'))
    assert.equal(doc.files[FX.showcase]?.['hardcoded-spacing']?.count, 1, JSON.stringify(doc.files))
    assert.equal(doc.files[FX.principles]?.[ESCAPE_KEY]?.count, 1, JSON.stringify(doc.files))
  })

  check('CLI 接線:三層各注入一筆新漂移 → 1;展示層那筆的 gap-x / inline style margin / cn() 參數都被點名', () => {
    fxEdit(fixture, FX.showcase, '    <Button variant="primary">建立</Button>',
      '    <div className="flex gap-x-6" style={{ margin: 24 }}><span className={cn(\'p-6\')}>新卡片</span></div>\n    <Button variant="primary">建立</Button>')
    const show = fxRun(fixture, ['--base=HEAD'])
    assert.equal(show.code, 1, show.text)
    for (const token of ['gap-x-6', 'style.margin:24', 'p-6']) assert.ok(show.text.includes(token), `展示層注入的 ${token} 沒被點名:\n${show.text}`)
    fxReset(fixture)
    fxEdit(fixture, FX.principles, '    <div className="rounded-md border p-4">樣本卡</div>', '    <div className="rounded-md border p-4">樣本卡</div>\n    <div className="flex flex-col gap-8">新的寫死間距</div>')
    assert.equal(fxRun(fixture, ['--base=HEAD']).code, 1, '原則層注入應紅')
    fxReset(fixture)
    fxEdit(fixture, FX.anatomy, '    <h4 className="text-h6 font-semibold">量測</h4>', '    <div className="text-h6 font-semibold">量測</div>')
    const anat = fxRun(fixture, ['--base=HEAD'])
    assert.ok(anat.code === 1 && anat.text.includes('用 div / p 做標題'), `規格層 div 標題應紅並點名:\n${anat.text}`)
    fxReset(fixture)
  })

  // 2026-12-22:設計規格層與 stories-helpers 原本都看不到手寫字級(前者明文不收、後者不在掃描範圍),四百多處就是這樣留下來的
  check('CLI 接線:規格層範例或共用小工具手寫字級 / 行高 / 字距、頁面自己寫說明的樣式 → 1 並點名那一行;小工具一檔都掃不到 → 2', () => {
    fxEdit(fixture, FX.anatomy, '    <Inspector />', '    <span className="text-[11px] leading-none text-fg-muted">尺寸</span>\n    <span className="text-caption uppercase tracking-wider">色彩</span>')
    const anat = fxRun(fixture, ['--base=HEAD'])
    for (const token of [`${FX.anatomy}:4  [設計規格層] (d)`, 'text-[11px]', 'leading-none', `${FX.anatomy}:5  [設計規格層] (d)`, 'tracking-wider']) assert.ok(anat.code === 1 && anat.text.includes(token), `規格層的 ${token} 應紅並點名:\n${anat.text}`)
    fxReset(fixture)
    // (f):同一頁多一段自己寫樣式的說明 → 1、點名該用的小工具;換成共用小工具 → 0(夾具基準裡那個 h4 是既有的 1 筆,不擋)
    fxEdit(fixture, FX.anatomy, '    <Inspector />', '    <p className="text-body text-fg-secondary">高度固定的一列。</p>\n    <Inspector />')
    const doc = fxRun(fixture, ['--base=HEAD'])
    for (const token of [`${FX.anatomy}  (f) 頁面自己寫說明文字的樣式  1 → 2`, `${FX.anatomy}:4  [設計規格層] (f)`, '改用 <DocText>']) assert.ok(doc.code === 1 && doc.text.includes(token), `頁面自己寫的說明應紅並點名「${token}」:\n${doc.text}`)
    fxReset(fixture)
    fxEdit(fixture, FX.anatomy, '    <Inspector />', '    <DocText>高度固定的一列。</DocText>\n    <Inspector />')
    assert.equal(fxRun(fixture, ['--base=HEAD']).code, 0, '用共用小工具寫說明應綠')
    fxReset(fixture)
    fxEdit(fixture, FX_HELPER, 'text-caption', 'text-[9px]')
    const helper = fxRun(fixture, ['--base=HEAD'])
    assert.ok(helper.code === 1 && helper.text.includes(`${FX_HELPER}:1  [範例共用小工具]`) && helper.text.includes('text-[9px]'), `共用小工具手寫字級應紅並點名:\n${helper.text}`)
    fxReset(fixture)
    unlinkSync(join(fixture, FX_HELPER))
    const none = fxRun(fixture, ['--base=HEAD'])
    assert.ok(none.code === 2 && none.text.includes('範例共用小工具'), `小工具 0 檔應儀器失效:\n${none.text}`)
    fxReset(fixture)
  })

  check('真檔突變:把任一處 SpecLabel 換回手寫 text-[11px](Button 設計規格頁、anatomy-utils)、或自己加粗 / 寫上方距離 → 只多那一筆', () => {
    const story = 'packages/design-system/src/components/Button/button.anatomy.stories.tsx'
    const text = readFileSync(join(REPO, story), 'utf8')
    const from = '<SpecLabel strong>標準</SpecLabel>'
    assert.ok(text.includes(from), `${story} 找不到錨點 ${from}`)
    const typographyHits = (src) => analyzeSource(story, src, instruments).hits.filter((h) => h.rule === 'unknown-typography').map((h) => `${h.line}:${h.token}`)
    assert.deepEqual(typographyHits(text), [])
    const line = text.slice(0, text.indexOf(from)).split('\n').length
    assert.deepEqual(typographyHits(text.replace(from, '<span className="text-[11px] text-fg-muted font-medium">標準</span>')), [`${line}:text-[11px]`])
    // 2026-12-22:小標的粗細只由 strong 給 —— 換回頁面自己加粗、自己寫上方距離,各只多那一行。
    const documentHits = (src) => analyzeSource(story, src, instruments).hits.filter((h) => h.rule === 'document-text').map((h) => h.line)
    assert.deepEqual(documentHits(text), [])
    // 第三個:斷點底下、圓括號簡寫裡有冒號的上方距離(圓括號裡的冒號不是變體分隔)
    for (const own of ['className="font-medium"', 'strong className="mt-1"', 'strong className="md:mt-(length:--layout-space-tight)"']) assert.deepEqual(documentHits(text.replace(from, `<SpecLabel ${own}>標準</SpecLabel>`)), [line], own)
    const helper = 'packages/design-system/src/stories-helpers/anatomy/anatomy-utils.tsx'
    const helperText = readFileSync(join(REPO, helper), 'utf8')
    const helperHits = (src) => helperTypography(helper, src, instruments.typography).map((h) => h.token)
    assert.deepEqual(helperHits(helperText), [])
    assert.deepEqual(helperHits(helperText.replace("cn('document-label', tone", "cn('text-[12px]', tone")), ['text-[12px]'])
  })

  check('CLI 接線:數字一致的手改基準(+1、合法指紋、totals 跟著加)對 base → 1;格式不合 → 1', () => {
    const path = join(fixture, BASELINE_PATH)
    const doc = JSON.parse(readFileSync(path, 'utf8'))
    const loosened = structuredClone(doc)
    loosened.files[FX.showcase]['hardcoded-spacing'].count += 1
    loosened.files[FX.showcase]['hardcoded-spacing'].hits.push('0123456789ab')
    loosened.totals['hardcoded-spacing'] += 1
    writeFileSync(path, `${JSON.stringify(loosened, null, 2)}\n`)
    const r = fxRun(fixture, ['--base=HEAD'])
    assert.ok(r.code === 1 && r.text.includes('基準卻記 2 筆'), `數字一致的手改應被 base 實測擋下:\n${r.text}`)
    const malformed = structuredClone(doc)
    malformed.files[FX.showcase]['hardcoded-spacing'].count = 5
    writeFileSync(path, `${JSON.stringify(malformed, null, 2)}\n`)
    const m = fxRun(fixture, ['--base=HEAD'])
    assert.ok(m.code === 1 && m.text.includes('格式不合'), `格式不合的基準應紅:\n${m.text}`)
    fxReset(fixture)
  })

  // 2026-12-22:一條規則第一次進來時,base 沒有更早的數字可以守(跟整支閘第一次進來一樣);合併後 base 有了它,同一筆就擋
  check('CLI 接線:base 的基準檔還沒列的規則 = 本次引入 → 0 並印起點;base 已經列了 → 同一筆手改 1', () => {
    const start = fxGit(fixture, 'rev-parse', 'HEAD').trim()
    const path = join(fixture, BASELINE_PATH)
    const doc = JSON.parse(readFileSync(path, 'utf8'))
    const addOne = () => {
      fxEdit(fixture, FX.anatomy, '    <Inspector />', '    <p className="text-body text-fg-secondary">高度固定的一列。</p>\n    <Inspector />')
      assert.equal(fxRun(fixture, ['--write-baseline']).code, 0)
      return fxRun(fixture, ['--base=HEAD'])
    }
    const known = addOne()
    assert.ok(known.code === 1 && known.text.includes('基準卻記 2 筆'), `base 已經有這條規則時應擋:\n${known.text}`)
    fxReset(fixture)
    writeFileSync(path, `${JSON.stringify({ ...doc, rules: doc.rules.filter((r) => r !== 'document-text') }, null, 2)}\n`)
    fxGit(fixture, 'commit', '-q', '-am', 'base without the rule')
    const introduced = addOne()
    assert.ok(introduced.code === 0 && introduced.text.includes('以這次提交的 2 筆當起點'), `base 還沒有這條規則時應綠並印起點:\n${introduced.text}`)
    fxReset(fixture)
    fxGit(fixture, 'reset', '-q', '--hard', start)
  })

  check('CLI 接線:CI 找不到 base → 2;掃到 0 個 story → 2;@submit-intent 出處原文被拿掉 → 2', () => {
    const noBase = fxRun(fixture, [], { CI: 'true' })
    assert.ok(noBase.code === 2 && noBase.text.includes('INSTRUMENT-FAIL'), `CI 沒有 base 應儀器失效:\n${noBase.text}`)
    for (const rel of Object.values(FX)) unlinkSync(join(fixture, rel))
    const empty = fxRun(fixture, ['--base=HEAD'])
    assert.ok(empty.code === 2 && empty.text.includes('INSTRUMENT-FAIL'), `0 個 story 應儀器失效:\n${empty.text}`)
    fxReset(fixture)
    const intent = SUBMIT_INTENTS.update
    fxEdit(fixture, intent.spec, intent.quote, '(夾具:這句原文被拿掉)')
    const quote = fxRun(fixture, ['--base=HEAD'])
    assert.ok(quote.code === 2 && quote.text.includes('@submit-intent'), `出處原文不見應儀器失效:\n${quote.text}`)
    fxReset(fixture)
  })

  check('CLI 接線:數字變少卻沒收緊基準 —— CI → 1(延遲誤紅的源頭),本機 → 0;收緊後 CI → 0', () => {
    fxEdit(fixture, FX.showcase, '<div className="flex flex-col gap-12">', '<div className="flex flex-col gap-[var(--layout-space-loose)]">')
    const ci = fxRun(fixture, ['--base=HEAD'], { CI: 'true' })
    assert.ok(ci.code === 1 && ci.text.includes('--write-baseline'), `CI 裡留鬆的基準應紅並指示收緊:\n${ci.text}`)
    assert.equal(fxRun(fixture, ['--base=HEAD']).code, 0, '本機只提示')
    assert.equal(fxRun(fixture, ['--write-baseline']).code, 0)
    const tightened = fxRun(fixture, ['--base=HEAD'], { CI: 'true' })
    assert.equal(tightened.code, 0, tightened.text)
    fxReset(fixture)
  })

  // 2026-12-28:以前只掃 *.stories.tsx,同一段寫死的間距搬進旁邊的 `_x-demo.tsx` 就看不到
  check('CLI 接線:寫死的間距放在範例用的私有檔 → 1 並點名;改給 test-only 範例用 → 0;base 已經有的不算新增;私有檔不見 → 2', () => {
    const start = fxGit(fixture, 'rev-parse', 'HEAD').trim()
    const demo = join(fixture, 'packages/design-system/src/components/Demo')
    const story = (tags) => `import { Part } from './_part-demo'\nimport { Probe } from './_probe'\nexport const Use = { ${tags}render: () => <Part /> }\nexport const Keep = { render: () => <Seen /> }\nimport { Seen } from './_seen-demo'\nexport const P = { tags: ['test-only'], render: () => <Probe /> }\n`
    const drift = 'export const Part = () => <div className="flex items-center gap-[13px]"><b>a</b></div>\n'
    writeFileSync(join(demo, 'use.stories.tsx'), story(''))
    writeFileSync(join(demo, '_part-demo.tsx'), drift)
    writeFileSync(join(demo, '_probe.tsx'), drift.replace('Part', 'Probe'))
    writeFileSync(join(demo, '_seen-demo.tsx'), 'export const Seen = () => <i>a</i>\n')
    const red = fxRun(fixture, ['--base=HEAD'])
    for (const token of ['_part-demo.tsx:1  [範例用的私有檔] (b)', 'gap-[13px]']) assert.ok(red.code === 1 && red.text.includes(token), `私有檔裡寫死的間距應紅並點名「${token}」:\n${red.text}`)
    assert.ok(!red.text.includes('_probe.tsx'), `只給 test-only 範例用的夾具不收:\n${red.text}`)
    writeFileSync(join(demo, 'use.stories.tsx'), story("tags: ['test-only'], "))
    assert.equal(fxRun(fixture, ['--base=HEAD']).code, 0, '只給 test-only 範例用 → 不收')
    writeFileSync(join(demo, 'use.stories.tsx'), story(''))
    assert.equal(fxRun(fixture, ['--write-baseline']).code, 0)
    const reserved = fxRun(fixture, ['--base=HEAD'])
    assert.ok(reserved.code === 1 && reserved.text.includes('基準卻記 1 筆'), `替新的私有檔加額度應被 base 實測擋下:\n${reserved.text}`)
    fxGit(fixture, 'add', '-A')
    fxGit(fixture, 'commit', '-q', '-m', 'private file on base')
    assert.equal(fxRun(fixture, ['--base=HEAD']).code, 0, 'base 那棵樹的私有檔也要量到')
    unlinkSync(join(demo, '_part-demo.tsx'))
    const gone = fxRun(fixture, ['--base=HEAD'])
    assert.ok(gone.code === 2 && gone.text.includes('_part-demo'), `範例匯入的私有檔不見應儀器失效:\n${gone.text}`)
    fxReset(fixture)
    fxGit(fixture, 'reset', '-q', '--hard', start)
  })

  check('CLI 接線:新增一個逃生口放行 → 1(逃生口進棘輪);--write-baseline 隨 PR 送審後 → 0 並列進 review', () => {
    fxEdit(fixture, FX.showcase, '    <Button variant="primary">建立</Button>', '    {/* @layout-space-magic-ok: aaaaaa */}\n    <div className="flex flex-col gap-12">x</div>\n    <Button variant="primary">建立</Button>')
    const r = fxRun(fixture, ['--base=HEAD'])
    assert.ok(r.code === 1 && r.text.includes('被逃生口放行'), `新增的逃生口放行應紅:\n${r.text}`)
    assert.equal(fxRun(fixture, ['--write-baseline']).code, 0)
    const reviewed = fxRun(fixture, ['--base=HEAD'])
    assert.ok(reviewed.code === 0 && reviewed.text.includes('⚠'), `基準已記錄 → 綠,並列進 review:\n${reviewed.text}`)
    fxReset(fixture)
  })

  check('CLI 進入點:真的 `node scripts/gates/static/story-layer-drift-invariant.mjs` 在臨時 repo —— 乾淨 → 0、注入一筆 → 1', () => {
    // 腳本路徑寫成本檔的字面常數(相對臨時 repo 的 cwd):harness 來源清單要能靜態審查 node 的 script operand,
    // 從別支模組 import 的 SELF 審不到(`Harness source uses unreviewable Node pre-script argv`,2026-10-07 CI 治理套件抓到);
    // 下一行斷言把它綁回 SELF,兩者不得分岔。
    const GATE_CLI = 'scripts/gates/static/story-layer-drift-invariant.mjs'
    assert.equal(GATE_CLI, SELF)
    const run = () => spawnSync(process.execPath, [GATE_CLI, '--base=HEAD'], { cwd: fixture, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME } })
    const clean = run()
    // 綠燈必須來自真的跑完判定(印出結論),不是進入點沒觸發的 exit 0
    assert.ok(clean.status === 0 && clean.stdout.includes('沒有新增漂移'), `${clean.stdout}\n${clean.stderr}`)
    fxEdit(fixture, FX.showcase, '    <Button variant="primary">建立</Button>', '    <div className="flex flex-col gap-10">x</div>\n    <Button variant="primary">建立</Button>')
    const dirty = run()
    assert.ok(dirty.status === 1 && dirty.stderr.includes('gap-10'), `${dirty.stdout}\n${dirty.stderr}`)
    fxReset(fixture)
  })

  // 放最後:這一題會在臨時 repo 留下 main 分支與 origin/main(之後只剩 finally 整個刪掉)
  check('CLI 接線:本機沒有 origin/main → 2(只有本地 main 分支也是 2,不退回 HEAD 跟自己比);補上 origin/main → 0', () => {
    const none = fxRun(fixture, [])
    assert.ok(none.code === 2 && none.text.includes('INSTRUMENT-FAIL') && none.text.includes('origin/main'), `本機沒有 origin/main 應儀器失效:\n${none.text}`)
    fxGit(fixture, 'branch', 'main')
    const localMain = fxRun(fixture, [])
    assert.ok(localMain.code === 2 && localMain.text.includes('INSTRUMENT-FAIL'), `只有本地 main 分支也不算 base:\n${localMain.text}`)
    fxGit(fixture, 'update-ref', 'refs/remotes/origin/main', 'HEAD')
    const withOrigin = fxRun(fixture, [])
    assert.ok(withOrigin.code === 0 && withOrigin.text.includes('base origin/main'), `有 origin/main → 照常比、綠:\n${withOrigin.text}`)
  })
} finally {
  rmSync(fixture, { recursive: true, force: true })
}

check('CI 只跑判定與 selftest,永遠不跑 --write-baseline', () => {
  const pkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).scripts ?? {}
  // 要保證的是「CI 叫的這支 npm script 真的跑了 selftest 與判定」,不是整串字逐字相等 ——
  // 158286ad 起同一支 script 後面串了 test:data-table-tree-view-doc(讓那支閘有 CI 呼叫者),逐字相等會把這種正確的串接判紅。
  const steps = String(pkg['test:story-layer-drift'] ?? '').split(/\s*&&\s*/)
  // selftest 由這支配對測試自己跑(上面「閘的 --selftest 全過」),指令裡不再另跑一次同一個函式。
  assert.ok(steps.includes('node scripts/tests/gates/static/test-story-layer-drift-invariant.mjs'), 'test:story-layer-drift 必須跑這支配對測試(它跑 selftest)')
  assert.ok(steps.includes(`node ${SELF}`), 'test:story-layer-drift 必須跑判定')
  for (const [name, cmd] of Object.entries(pkg)) assert.ok(!(cmd.includes(SELF) && cmd.includes('--write-baseline')), `package.json ${name} 不得跑 --write-baseline`)
  const workflowsDir = join(REPO, '.github/workflows')
  for (const f of readdirSync(workflowsDir).filter((n) => /\.ya?ml$/.test(n))) {
    assert.doesNotMatch(readFileSync(join(workflowsDir, f), 'utf8'), /story-layer-drift-invariant\.mjs[^\n]*--write-baseline/, `${f} 不得跑 --write-baseline`)
  }
  const ci = readFileSync(join(workflowsDir, 'ci.yml'), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')
  assert.match(ci, /\n\s+npm run test:story-layer-drift\n/, 'ci.yml 必須呼叫 npm run test:story-layer-drift(註解不算)')
})

console.log(`\n✓ story-layer-drift-invariant meta-test ${passed} 題全過(基準:${Object.entries(baseline.totals).map(([r, n]) => `${r} ${n}`).join(' / ')})`)
