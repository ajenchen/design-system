#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/failure-class-registry.json#_meta.invariant 「每類被抓過的 failure class 必須終有 ship 到 consumer 的機械防線」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級:每一道防線什麼時候跑、誰叫它跑(T1–T6,本節是唯一住處) 「是 user 要的產出,不是防線」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M10 「每一塊對應手段,最大的沒手段的塊排第一」
 * @gate-contract
 *   保證: packages/design-system/src/**\/*.spec.md 每一條規格條文(標題段裡有規範字眼的句子)都歸到 scripts/data/consumer-uiux-coverage.json 的一族
 *         (一族 = 一條根不變式);每一族的產品端防線引用都真的存在(出貨 hook 與規則標記、governance:check 規則 id、範本 verify:consumer 步驟、
 *         DS 開發提醒代號、failure-class-registry 類別),沒有自動防線(寫入當下 / PR CI / 元件本身)或有規格沒被任何自動防線管的族都寫了缺口,
 *         缺口指的待辦仍未結 —— 判的是規格、出貨清單與待辦正本,不是回覆文字
 *   紅:   --selftest 對真實 repo 與合成輸入各造一次:新規格條文沒有族收、出貨 hook 的規則標記被拿掉、hook 不在出貨清單、開發提醒代號不存在、範本 PR CI 不跑 verify:consumer、
 *         缺口指到已結的待辦、族沒有自動防線也沒寫缺口、有規格沒防線管也沒寫缺口、只在 user 叫的防線冒充自動、
 *         兜底族的正規式改回去把判過的產品規則吸走(錨點)、明寫給產品的句子只有兜底族收、寫入當下的 hook 沒有花費紀錄、BL-711 結了還沒收到收據、收據壞 —— 每一種都必須紅並指名;還原後綠
 *   綠:   每條條文有族、錨點都歸對族、每族的防線引用都在、每道防線有花費、抓到真問題、漏擋三欄、缺口都有交代
 * 用法: node scripts/gates/static/consumer-uiux-coverage-invariant.mjs [--table | --json | --gaps[=N]] | --selftest
 *   預設 = 判定(結束碼 0 綠 / 1 紅 / 2 讀不到輸入)。--table 印覆蓋表(markdown)、--json 印整份計算結果、--gaps 印缺口排序前 N 名(預設 10);
 *   這三個是產生器出口,同一份計算、不另存檔(表的算出來那一半每次由 repo 現算)。
 * 判定與產生 = scripts/lib/consumer-uiux-coverage.mjs(檔頭有切條文、歸族、觸發與判法怎麼算);表 = scripts/data/consumer-uiux-coverage.json。
 *
 * M32 五問:
 *   弄壞會紅 —— --selftest 對照組(見上「紅」)每格都跑;誰呼叫 —— .github/workflows/ci.yml verify-static(只跑 --selftest:它的第 0 格就是一趟完整判定);
 *   時序 —— 只讀檔、沒有渲染與等待;慢機器 —— 不設時間門檻,結果與機器速度無關;
 *   划算 —— 一次約 1–2 秒(107 份 spec 切句 + 一份 JSON),只在 PR CI 的靜態段跑一次;抓的是「新規格沒人接」「防線被拿掉表沒跟上」「缺口指的項已結」「範本 PR CI 沒在跑那一步」
 *   「判過的條文被正規式改動拉回錯的族」五種沉默漂移。花費欄只讀紀錄(表 costs.hooks、合回點帳本),不現場計時,所以結果仍與機器速度無關。
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun, runViaSymlink } from '../../lib/direct-run.mjs'
import { defenseLedger } from '../../lib/consumer-exemptions.mjs'
import {
  CATCH_PENDING, CATCH_SOURCE_ITEM, DATA_PATH, ESCAPE_PENDING, TEMPLATE_AUDIT, verifyStepsOf, ciJobMinutes, classify, countMatches, extractClauses, formatGaps, formatTable, judgeTable, rankGaps, readEnvironment, repoReader, resolveDefense, screenCorpus, specFilesOf,
} from '../../lib/consumer-uiux-coverage.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
/** ENG-32 已知列(BL-717 第二段:這些編號標「進行中」)。 */
export const ENG32_ITEMS = new Set(['BL-710', 'BL-711', 'BL-712', 'BL-713', 'BL-714', 'BL-715', 'BL-654', 'BL-689'])

export function computeAll(root = ROOT) {
  const read = repoReader(root)
  const raw = read(DATA_PATH)
  if (raw === null) return { error: `讀不到 ${DATA_PATH}` }
  let table
  try { table = JSON.parse(raw) } catch (error) { return { error: `${DATA_PATH} 不是合法 JSON:${error.message}` } }
  const specFiles = specFilesOf(root)
  if (!specFiles.length) return { error: '找不到任何 packages/design-system/src/**/*.spec.md(量不到,不是通過)' }
  const clauses = extractClauses(read, specFiles)
  const env = readEnvironment(read, root)
  if (!env.hooks.size) return { error: '出貨清單(fork/manifest.json)讀不到任何 hook(量不到,不是通過)' }
  return { table, clauses, env, result: judgeTable({ table, clauses, env }), read }
}

function readCorpus(root, read) {
  return screenCorpus(root).map((file) => ({ file, text: read(file) ?? '' }))
}

function occurrencesByFamily(families, corpus) {
  return new Map(families.map((family) => [family.id, family.screenProbe ? countMatches(family.screenProbe, corpus, family.probeFiles) : 0]))
}

function selftest() {
  const lines = []
  let failed = 0
  const check = (name, ok, detail = '') => { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` —— ${detail}` : ''}`); if (!ok) failed++ }
  const base = computeAll()
  if (base.error) { console.log(`FAIL 讀不到輸入:${base.error}`); return 1 }
  const { table, clauses, env } = base
  // 0. 現行原始碼(selftest 基準)= 綠
  check('真實 repo:綠', base.result.problems.length === 0, base.result.problems.slice(0, 3).join(' / '))
  check('真實 repo:條文數 > 0、族數 > 0', base.result.clauses > 0 && base.result.families.length > 0, `${base.result.clauses} 條 / ${base.result.families.length} 族`)
  const clone = (value) => JSON.parse(JSON.stringify(value))
  const envWith = (patch) => ({ ...env, ...patch })
  // 1. 新規格條文沒有族收 → 紅並指名(合成一份 spec,經真實 extractClauses 切)
  const fakeSpec = 'packages/design-system/src/components/Haptic/haptic.spec.md'
  const fakeText = '# Haptic\n\n## 振動回饋\n\n手機上按下時必須震動五十毫秒。\n'
  const fakeClauses = extractClauses((p) => (p === fakeSpec ? fakeText : null), [fakeSpec])
  check('合成條文:切得出來(否則下一格不算數)', fakeClauses.length === 1, JSON.stringify(fakeClauses))
  const r1 = judgeTable({ table, clauses: [...clauses, ...fakeClauses], env })
  check('新條文沒有族收 → 紅並指名檔與段', r1.problems.some((p) => p.includes('沒有族收') && p.includes('haptic.spec.md#振動回饋')), r1.problems[0])
  // 2. 出貨 hook 的規則標記被拿掉 → 紅並指名
  const hooks = new Map([...env.hooks].map(([k, v]) => [k, { ...v }]))
  const app = hooks.get('check_consumer_app_invariants.sh')
  app.text = app.text.replaceAll('# C24', '# CXX')
  const r2 = judgeTable({ table, clauses, env: envWith({ hooks }) })
  check('出貨 hook 拿掉 C24 → 紅並指名標記', r2.problems.some((p) => p.includes('C24') && p.includes('找不到規則標記')), r2.problems[0])
  // 3. hook 不在出貨清單 → 紅
  const hooks3 = new Map(env.hooks)
  hooks3.delete('check_item_list_gap.sh')
  const r3 = judgeTable({ table, clauses, env: envWith({ hooks: hooks3 }) })
  check('hook 從出貨清單拿掉 → 紅', r3.problems.some((p) => p.includes('check_item_list_gap.sh') && p.includes('不在出貨清單')), r3.problems[0])
  // 4. 開發提醒代號不存在 → 紅
  const dev = new Set(env.devWarnings)
  dev.delete('dialog/unknown-width-tier')
  const r4 = judgeTable({ table, clauses, env: envWith({ devWarnings: dev }) })
  check('開發提醒代號消失 → 紅', r4.problems.some((p) => p.includes('dialog/unknown-width-tier')), r4.problems[0])
  // 5. 缺口指到已結的待辦 → 紅。缺口與待辦編號都合成:表裡最後一筆指到待辦的缺口補上之後,現取的寫法沒有對象(2026-12-30 BL-916 結時就空了)
  const t5 = clone(table)
  const gapItem = 'BL-SELFTEST'
  t5.families.find((f) => f.id === 'motion').gaps = [{ what: '合成的缺口', item: gapItem, defended: 'partial' }]
  const r5With = (status) => judgeTable({ table: t5, clauses, env: envWith({ backlog: new Map(env.backlog).set(gapItem, status) }) })
  const r5Open = r5With('open')
  check('對照:缺口指的待辦還沒結 → 綠(否則下一格不算數)', r5Open.problems.length === 0, r5Open.problems[0])
  const r5 = r5With('done')
  check(`缺口指的 ${gapItem} 已結 → 紅並指名`, r5.problems.some((p) => p.includes(gapItem) && p.includes('已結')), r5.problems[0])
  // 6. 族沒有自動防線也沒寫缺口 → 紅
  const t6 = clone(table)
  const motion = t6.families.find((f) => f.id === 'motion')
  motion.defenses = []
  motion.gaps = []
  const r6 = judgeTable({ table: t6, clauses, env })
  check('motion 族拿掉防線與缺口 → 紅', r6.problems.some((p) => p.includes('motion') && p.includes('沒有任何自動的產品端防線')), r6.problems[0])
  // 7. registry 列只當兜底紀錄、不算產品端自動防線(scripts/lib/consumer-uiux-coverage.mjs defenseTriggers 的 registry 分支)。
  //    e62e55564(BL-714 (a))起 avatar-anatomy-misuse 的抓手是 skill:product-ui-audit(ai-mechanical:產品改到畫面檔時出貨 hook 在結束前要收據)
  //    與 DS 端 hook:check_sidebar_avatar_canonical.sh(pr-ci),已不是「只在 user 叫」;registry 列照樣不能冒充 —— 產品端的 hook 要另以 kind: hook 列出
  const t7 = clone(table)
  const icon = t7.families.find((f) => f.id === 'icon-media')
  icon.defenses = [{ kind: 'registry', ref: 'avatar-anatomy-misuse' }]
  icon.gaps = []
  const r7 = judgeTable({ table: t7, clauses, env })
  check('只剩 registry 兜底紀錄(avatar-anatomy-misuse:product-ui-audit AI 機械觸發 + DS 端 hook)→ registry 列不算產品端自動防線、仍判沒有、紅', r7.problems.some((p) => p.includes('icon-media') && p.includes('沒有任何自動的產品端防線')), r7.problems[0])
  // 8. 有規格沒被任何自動防線管、也沒寫缺口 → 紅並列出規格
  const t8 = clone(table)
  const sel = t8.families.find((f) => f.id === 'component-selection')
  sel.defenses = sel.defenses.filter((d) => !(Array.isArray(d.covers) && d.covers.includes('*')))
  sel.gaps = []
  const r8 = judgeTable({ table: t8, clauses, env })
  check('元件選用族只剩引特定規格的 hook、拿掉缺口 → 紅並列出沒防線的規格', r8.problems.some((p) => p.includes('component-selection') && p.includes('份規格沒有任何自動防線管')), r8.problems[0])
  // 9. 歸族是機械的:同一條條文在 fallback 族與主族同時命中時只歸主族
  const sample = { file: 'x.spec.md', heading: '結構', sentence: '間距一律用 layout-space token。' }
  const { assigned } = classify([sample], table.families)
  check('主族優先於 fallback 族', (assigned.get(0) ?? []).includes('spacing') && !(assigned.get(0) ?? []).includes('ds-builtin'), JSON.stringify(assigned.get(0)))
  // 9a. 範本 PR CI 不跑 verify:consumer → 串在 package.json 的步驟不算 PR CI(經真實 readEnvironment 讀,只把 audit.yml 換掉)
  const read = base.read
  const envNoCi = readEnvironment((path) => (path === TEMPLATE_AUDIT ? 'name: audit\non: pull_request\njobs: {}\n' : read(path)))
  const r9a = judgeTable({ table, clauses, env: envNoCi })
  check('範本 audit.yml 不跑 verify:consumer → 紅並指名 audit.yml', r9a.problems.some((p) => p.includes(TEMPLATE_AUDIT)), r9a.problems[0])
  check('範本 audit.yml 不跑 verify:consumer → 重播的 hook 不再算 PR CI', !resolveDefense({ kind: 'hook', ref: 'check_consumer_app_invariants.sh## C24' }, envNoCi).triggers.includes('pr-ci') && resolveDefense({ kind: 'hook', ref: 'check_consumer_app_invariants.sh## C24' }, env).triggers.includes('pr-ci'))
  const uiStep = table.families.flatMap(f => f.defenses).find(d => d.ref === 'lint:imports')
  const native = 'check_consumer_code_quality.sh'
  const hookEnv = (changes) => envWith({ hooks: new Map(env.hooks).set(native, { ...env.hooks.get(native), ...changes }) })
  check('單檔與整批各自接線', resolveDefense(uiStep, env).triggers.join() === 'write-time,pr-ci')
  check('只留重播不算寫入', Boolean(resolveDefense(uiStep, hookEnv({ native: false })).problem))
  check('刪除實際呼叫時不能靠同名 hook 通過', Boolean(resolveDefense(uiStep, hookEnv({ text: '' })).problem))
  const noBatch = resolveDefense(uiStep, envWith({ verifySteps: new Set(['governance:check']) }))
  check('重播品質 hook 不能代替 lint:imports', noBatch.problem && noBatch.triggers.join() === 'write-time')
  // 只讀合成 workflow，不重切規格或重掃整個 repo。條件限定在執行 verify 的 job 和 step。
  const audit = (yaml) => readEnvironment((path) => path === TEMPLATE_AUDIT ? yaml : null).ciRunsVerify
  const action = 'run: npm run verify:consumer'
  const workflow = (job, step) => `on: pull_request\njobs:\n  audit:\n    ${job}\n    steps:\n      - name: verify\n        ${step}\n        ${action}`
  check('job 掛 if: false 不算 PR CI', !audit(workflow('if: false', '')))
  check('step 掛 if: false 不算 PR CI', !audit(workflow('', 'if: ${{ false }}')))
  check('只有 push 不算 PR CI', !audit(workflow('', '').replace('pull_request', 'push')))
  check('另一個 script 同字首不算 PR CI', !audit(workflow('', '') + '-noop'))
  check('明確執行的 PR 步驟仍算 PR CI', audit(workflow('if: true', 'if: ${{ true }}')))
  check('只限其他分支不算 main 的 PR CI', !audit(workflow('', '').replace('on: pull_request', 'on: { pull_request: { branches: [elsewhere] } }')))
  check('忽略失敗的步驟不算 PR 保證', !audit(workflow('', 'continue-on-error: true')))
  const steps = body => verifyStepsOf({ scripts: { 'verify:consumer': body } }).join(',')
  check('真正串接的步驟保留順序並去重', steps('npm run test && npm run --silent build && npm run test') === 'test,build')
  check('單一步驟和非執行字樣分開', steps('npm run test') === 'test' && !steps('echo npm run test') && !steps('npm run test || true') && !steps('npm run verify:consumer'))
  // 9b. 缺口排序只數 probeFiles 指定的檔(.css 那幾塊不把 tsx 的 style 物件算進去)、權重照 defended
  const rows = rankGaps(
    [{ id: 'x', status: 'partial', gaps: [{ what: 'w', defended: 'partial', screenProbe: String.raw`\bcolor\s*:`, probeFiles: String.raw`\.css$` }] }],
    [{ file: 'a.tsx', text: 'style={{ color: 1 }}' }, { file: 'b.css', text: '.a { color: red } .b { color: blue }' }],
  )
  check('排序:probeFiles 只數指定的檔、partial 權重 0.5', rows[0]?.occurrences === 2 && rows[0]?.score === 1, JSON.stringify(rows[0] && { n: rows[0].occurrences, s: rows[0].score }))
  // 9c. 錨點(0.1.0-beta.168 規格核對必修 1):把兜底族與主族的正規式改回修正前 → 判過的產品規則被吸回兜底族,紅並指名那一句
  const famOf = (t, id) => t.families.find((f) => f.id === id)
  const t9c = clone(table)
  famOf(t9c, 'not-product').claim.sentences = [String.raw`[Ss]tor(?:y|ies)|spec\.md|閘|\bgate|\bCI\b|測試|\btest|snapshot|baseline|[Bb]enchmark|治理|AGENTS|codex|Claude|audit|稽核|scripts/|\.mjs|\bPR\b|commit|待辦|BL-\d|SSOT|規格`]
  famOf(t9c, 'not-product').claim.headings = ['產題守則|驗證|稽核|測試|治理|範例|文件|命名|退場|擺放|搬家|反 pattern']
  famOf(t9c, 'component-selection').claim.sentences = [String.raw`改用|→ ?用|手刻|hand-?craft|自刻|自己刻|自己做|raw HTML|原生 ?<|<(?:table|button|input|select|hr|ul|div)\b|不用 ?<|別用|代替|取代|選 ?<|消費端|consumer|Consumer`]
  const r9c = judgeTable({ table: t9c, clauses, env })
  check('兜底族與元件選用族改回修正前 → 錨點紅:#752「不要把 <Switch> / <Checkbox> 放進 DropdownMenuItem」被吸回兜底族', r9c.problems.some((p) => p.startsWith('錨點「不要把 `<Switch>`') && /不得歸 (?:not-product|ds-builtin)|要歸 component-selection/.test(p)), r9c.problems.find((p) => p.startsWith('錨點')) ?? r9c.problems[0])
  check('同上 → 錨點紅:「複選改 CheckboxGroup」不歸元件選用', r9c.problems.some((p) => p.startsWith('錨點「複選改 CheckboxGroup') && p.includes('要歸 component-selection')), r9c.problems.find((p) => p.includes('複選')) ?? '')
  const t9d = clone(table)
  famOf(t9d, 'variant-emphasis').claim.headings = ['[Vv]ariant|[Ee]mphasis|強調|級別使用頻率']
  const r9d = judgeTable({ table: t9d, clauses, env })
  check('強調族標題改回 [Vv]ariant → "invariant" 標題的條文被吸進強調族,錨點紅', r9d.problems.some((p) => p.startsWith('錨點「中間 gap 自動填') && p.includes('不得歸 variant-emphasis')), r9d.problems[0])
  const t9e = clone(table)
  famOf(t9e, 'a11y').claim.sentences = famOf(t9e, 'a11y').claim.sentences.map((s) => s.replace('[Cc]ontrast', 'contrast'))
  const r9e = judgeTable({ table: t9e, clauses, env })
  check('無障礙族的 contrast 改回分大小寫 → "Contrast floor" 不歸無障礙,錨點紅', r9e.problems.some((p) => p.startsWith('錨點「Contrast floor') && p.includes('要歸 a11y')), r9e.problems[0])
  const anchorLost = judgeTable({ table: { ...table, anchors: [{ file: 'packages/design-system/src/components/Checkbox/checkbox.spec.md', includes: '這一句不存在於規格', notIn: ['not-product'], why: 'x' }] }, clauses, env })
  check('錨點那一句在規格裡找不到 → 紅(不默默失效)', anchorLost.problems.some((p) => p.includes('找不到')), anchorLost.problems[0])
  // 9f. 明寫給產品的句子:沒有主族收就紅(ds-builtin 的 exclude);拿掉 exclude → 被兜底族吞掉、不紅(兩面)
  const productSentence = { file: 'packages/design-system/src/components/Haptic/haptic.spec.md', heading: '結構', sentence: '產品不要自己改這一格的寬。' }
  const r9f = judgeTable({ table, clauses: [...clauses, productSentence], env })
  const t9f = clone(table)
  delete famOf(t9f, 'ds-builtin').claim.exclude
  const r9f2 = judgeTable({ table: t9f, clauses: [...clauses, productSentence], env })
  check('明寫給產品、沒有主族收的句子 → 紅並指名;拿掉 ds-builtin 的 exclude → 被兜底族吞掉不紅', r9f.problems.some((p) => p.includes('沒有族收') && p.includes('haptic.spec.md#結構')) && !r9f2.problems.some((p) => p.includes('haptic.spec.md#結構')), `${r9f.problems.length} / ${r9f2.problems.length}`)
  // 9g. 每道防線三欄(必修 2):表與計算結果每列都有花費、抓到真問題、漏擋,不留白、不寫 0;寫入當下的 hook 沒有花費紀錄 → 紅。
  //     「沒收到」那一面用空帳(owners 不影響),不靠 repo 現況,第一份真收據進來後照樣成立
  const noReceipt = { ledger: defenseLedger({ owners: new Map() }), problems: [] }
  const bare = judgeTable({ table, clauses, env: envWith({ consumer: noReceipt }) })
  const own = bare.families.flatMap((f) => f.defensesResolved.filter((d) => d.kind !== 'registry').map((d) => ({ f: f.id, d })))
  const badCost = own.filter(({ d }) => !d.cost || /^0(?:\D|$)/.test(String(d.cost)) || d.catches !== CATCH_PENDING || d.escapes !== ESCAPE_PENDING)
  check('沒收據時每道產品端防線的抓到真問題與漏擋都印「沒收到」,沒有空白或 0', own.length > 0 && badCost.length === 0, badCost.slice(0, 2).map(({ f, d }) => `${f}:${d.ref}=${d.cost}/${d.catches}/${d.escapes}`).join(' '))
  const tableText = formatTable(bare, new Map())
  const tableRows = tableText.split('\n').filter((l) => /^\| [a-z0-9-]+ \|/.test(l))
  const head = tableText.split('\n').find((l) => l.startsWith('| 族 |')).split(' | ')
  const costCol = head.indexOf('花費(逐道)')
  const catchCol = head.indexOf('抓到真問題(逐道)')
  const escapeCol = head.indexOf('漏擋(逐道)')
  const emptyRows = tableRows.filter((l) => { const c = l.split(' | '); return [costCol, catchCol, escapeCol].some((col) => !c[col]?.trim() || c[col].trim() === '0') })
  check('--table 每一列都有花費、抓到真問題、漏擋三欄', costCol > 0 && catchCol > 0 && escapeCol > 0 && tableRows.length === base.result.families.length && emptyRows.length === 0, `${costCol}/${catchCol}/${tableRows.length}/${emptyRows.length}`)
  const t9g = clone(table)
  delete t9g.costs.hooks['check_item_list_gap.sh']
  const r9g = judgeTable({ table: t9g, clauses, env })
  check('寫入當下的 hook 沒有花費紀錄 → 紅並指名 hook', r9g.problems.some((p) => p.includes('沒有花費紀錄') && p.includes('check_item_list_gap.sh')), r9g.problems[0])
  const noLedger = judgeTable({ table, clauses, env: envWith({ ciJobs: new Map() }) })
  const prCiCosts = noLedger.families.flatMap((f) => f.defensesResolved).filter((d) => d.kind !== 'registry' && d.triggers?.includes('pr-ci')).map((d) => d.cost)
  check('帳本沒有那個 job → PR CI 花費印量不到(不是 0、不是空白),不紅', prCiCosts.length > 0 && prCiCosts.every((c) => c.includes('量不到')) && noLedger.problems.length === 0, prCiCosts[0])
  const backlog711 = new Map(env.backlog)
  backlog711.set(CATCH_SOURCE_ITEM, 'done')
  const r9h = judgeTable({ table, clauses, env: envWith({ backlog: backlog711, consumer: noReceipt }) })
  check(`${CATCH_SOURCE_ITEM} 結了「抓到真問題」還沒收到收據 → 紅`, r9h.problems.some((p) => p.includes(CATCH_SOURCE_ITEM) && p.includes('抓到真問題')), r9h.problems[0])
  // 9i. 有收據(假產品;形狀照出貨的 governance-check.mjs --json)→ 數字進表;漏擋照分流紀錄;壞紀錄 → 紅並指名檔
  const receipt = { product: 'acme-notes', dsVersion: '0.1.0-beta.168', receivedVia: 'selftest', receivedAt: '2026-12-22', report: { ok: false, evidence: {
    staticReplay: { hookExecutions: 9, skippedForPreexistingBlocker: false, hooks: ['PostToolUse:check_item_list_gap.sh'] },
    contentDebt: { blockedByCheck: { 'PostToolUse:check_item_list_gap.sh': { cells: 2, lines: 7 } } },
    exemptions: { total: 0, byMarker: {} } } } }
  const triage = [{ id: 'T1', escapedDrift: { drift: 'apps/a.tsx:1', shouldHaveBlocked: 'check_item_list_gap.sh', why: 'x' } }, { id: 'T2', escapedDrift: { drift: 'apps/b.tsx:2', shouldHaveBlocked: 'none', why: 'x' } }]
  const got = { ledger: defenseLedger({ receipts: [receipt], triage: [triage], owners: new Map() }), problems: [] }
  const r9i = judgeTable({ table, clauses, env: envWith({ backlog: backlog711, consumer: got }) })
  const gapHook = r9i.families.flatMap((f) => f.defensesResolved).find((d) => d.kind === 'hook' && d.ref.startsWith('check_item_list_gap.sh'))
  check('有收據 → 擋的數字與漏擋進那一道', gapHook?.catches.startsWith('擋 2 格 7 行') && gapHook.escapes === '漏 1 次', `${gapHook?.catches} / ${gapHook?.escapes}`)
  check('有收據 → BL-711 結了不再紅;沒有任何檢查管的漏擋也印在表上', !r9i.problems.some((p) => p.includes('抓到真問題')) && formatTable(r9i, new Map()).includes('none ×1'))
  const r9j = judgeTable({ table, clauses, env: envWith({ consumer: { ...got, problems: ['acme-notes/x.json:缺 product'] } }) })
  check('收據壞 → 紅並指名檔與欄', r9j.problems.some((p) => p.includes('acme-notes/x.json:缺 product')))
  const medians = ciJobMinutes(JSON.stringify({ merges: [{ ciCost: { after: { jobs: { a: 3, b: 1 } } } }, { ciCost: { after: { jobs: { a: 1, b: 'x' } } } }, { ciCost: { after: { jobs: { a: 2 } } } }, {}] }))
  check('帳本中位:奇數取中間、非數字略過、讀不到 = 空', medians.get('a')?.median === 2 && medians.get('a')?.n === 3 && medians.get('b')?.n === 1 && ciJobMinutes('not json').size === 0, JSON.stringify([...medians]))
  // 10. 還原 = 基準(上面每格都是在複本上改,真實表與環境沒動)
  const again = judgeTable({ table, clauses, env })
  check('還原後綠', again.problems.length === 0, again.problems[0])
  // 11. 經符號連結叫自己也真的跑(不是 0 行 exit 0)
  const linked = runViaSymlink(import.meta.url, ['--gaps=1'], { cwd: ROOT })
  check('經符號連結叫自己:真的跑了', linked.made && linked.status === 0 && /名次/.test(linked.text ?? '') && linked.helperRuns === true, linked.why ?? `status ${linked.status}`)
  console.log(lines.join('\n'))
  console.log(failed ? `selftest:${failed} 格失敗` : `selftest:全部 ${lines.length} 格通過`)
  return failed ? 1 : 0
}

function main(argv) {
  if (argv.includes('--selftest')) return selftest()
  const all = computeAll()
  if (all.error) { console.error(`consumer-uiux-coverage:${all.error}`); return 2 }
  const { result, read } = all
  if (argv.includes('--json') || argv.includes('--table') || argv.some((a) => a.startsWith('--gaps'))) {
    const corpus = readCorpus(ROOT, read)
    const ranked = rankGaps(result.families, corpus)
    if (argv.includes('--json')) {
      const occurrences = occurrencesByFamily(result.families, corpus)
      console.log(JSON.stringify({
        clauses: result.clauses, unclaimed: result.unclaimed, corpusFiles: corpus.length, problems: result.problems,
        families: result.families.map((f) => ({
          id: f.id, dimension: f.dimension, invariant: f.invariant, status: f.status, clauseCount: f.clauseCount, members: f.members, undefended: f.undefended,
          occurrences: occurrences.get(f.id) ?? 0,
          defenses: f.defensesResolved.map((d) => ({ kind: d.kind, ref: d.ref, triggers: d.triggers, judge: d.judge, covers: d.covers, problem: d.problem ?? null, cost: d.cost, catches: d.catches, escapes: d.escapes, ...(d.registryStatus ? { registryStatus: d.registryStatus, catchers: d.catchers } : {}) })),
          gaps: f.gaps ?? [], ...(f.notProduct !== undefined ? { notProduct: f.notProduct } : {}),
        })),
        ranking: ranked.map((row) => ({ family: row.family, what: row.gap.what, items: row.items, defended: row.gap.defended, occurrences: row.occurrences, weight: row.weight, score: row.score, inProgress: row.items.filter((id) => ENG32_ITEMS.has(id)) })),
      }, null, 2))
    }
    if (argv.includes('--table')) console.log(formatTable(result, occurrencesByFamily(result.families, corpus)))
    const gapsArg = argv.find((a) => a.startsWith('--gaps'))
    if (gapsArg) {
      const limit = Number(gapsArg.split('=')[1] ?? 10) || 10
      console.log(`缺口排序(語料 ${corpus.length} 檔:DS 範例 *.stories.tsx 扣 anatomy / principles / 探索稿 + 範本與 apps 的 tsx / css;產品 repo 不在本機)`)
      console.log(formatGaps(ranked, limit, ENG32_ITEMS))
    }
    return result.problems.length ? 1 : 0
  }
  if (result.problems.length) {
    console.error(`consumer-uiux-coverage:紅 ${result.problems.length} 筆(規格條文 ${result.clauses} 條、${result.families.length} 族)`)
    for (const p of result.problems) console.error(`  - ${p}`)
    return 1
  }
  const counts = result.families.reduce((acc, f) => ({ ...acc, [f.status]: (acc[f.status] ?? 0) + 1 }), {})
  console.log(`consumer-uiux-coverage:綠 —— 規格條文 ${result.clauses} 條全部歸族;${result.families.length} 族(有自動防線 ${counts.covered ?? 0}、部分 ${counts.partial ?? 0}、沒有 ${counts.none ?? 0}、不影響產品畫面 ${counts['not-product'] ?? 0});缺口都有交代`)
  return 0
}

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2))
