#!/usr/bin/env node
// status-color-invariant.mjs — 狀態怎麼畫只有一套:① 狀態色用 --info,不混進 --primary(color.spec.md「語義色 › Status」);
// ② 狀態圖示只有一份實心的(item-anatomy.spec.md「狀態圖示」),DS 裡不另外拿線框圖示表示狀態。
//
// ① Why(2026-06-05 user「圖一 bg-primary 不是 bg-info?」抓出 + 拍板「改用 --info」):
//   color.spec.md(token 字典 SSOT)明列 progress fill / in-progress / active 指示 / step indicator
//   屬 --info 用途(L200),且「絕不混入 --primary」(L208),並把 <Progress bg-primary> 標 ❌(L216-217)。
//   但 ProgressBar / CircularProgress / Steps / Calendar-today 過去用 --primary = spec-vs-spec drift。
//   已遷 --info;本 invariant 鎖住,防回潮(grep 機械驗,零 false-positive — 這些是純 status 顯示元件,
//   不該出現 --primary 狀態填色;真有互動 --primary 需求 → 加 per-line `// status-color-allow: <理由>` 逃生)。
// ② Why(user 2026-12-24「把整個ds所有用來顯示成功和失敗和警告等類似狀態的圖示都改成solid的那種icon」「但要確保ssot沒有漂移」):
//   成功 / 失敗的圖示與顏色曾經寫了四份(Notice、FileItem、ProgressBar、範例共用的工作項目),CircularProgress 的範例又教第五種。
//   併成 STATUS_ICON 一份之後,任何一處再從 lucide 拿線框的勾、叉、驚嘆號、i 當狀態,就又是兩套。
//
// 對齊 feedback_ssot_mechanical_p0_not_p1_warn(SSOT canonical = P0 機械強制 with per-line escape)。
// Run: `node scripts/gates/static/status-color-invariant.mjs`(deterministic audit chain)。fail → exit 1;`--selftest` = 對照組。
//
// @implements packages/design-system/src/tokens/color/color.spec.md#Status 「一律使用 status 色系，絕不混入 `--primary`」
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#狀態圖示 「DS 的元件都從這一份拿」
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#狀態圖示 「**實心告訴你結果,線框可以按或看說明**」
// @gate-contract
//   保證: ① 每一個呈現狀態的元件檔(已知的九個固定守,其餘由畫進度、目前步驟、今天、info 色自動認)的每一行(註解行也算)都沒有 --primary 家族的狀態填色寫法
//         (bg- / text- / border- / ring-primary、var(--primary…)、--primary-hover / --primary-active);寫了 status-color-allow: 的行除外。
//         ② DS 原始碼與範本裡,從 lucide 拿的線框狀態圖示(圈起來的勾 / 叉 / 驚嘆號、三角驚嘆號、i,含 lucide 的別名)只當按得到的東西的
//         `startIcon` / `endIcon`;其餘只有 OUTLINE_OK 登記的地方(處數 + 理由)。緊接在「完成 / 成功 / 失敗」前面的圖示是實心那一顆
//         (單獨的 Check / X 也不行);規格與規則檔的範例碼同一條。
//   紅: ① 有任一處、或認出的檔少於 10 個;② 線框圖示當狀態、結果字前面不是實心圖示、OUTLINE_OK 登記的處數對不上(多一處或過期)、
//         status-icon.tsx 找不到四顆圖示 → 印出檔名:行號並 exit 1;配對測試在 progress-bar.tsx 末尾加一行含 bg-primary 的註解、
//         再把它的圖示換回線框,本閘兩次都必須紅
//   綠: 都乾淨時 exit 0;不讀時間,重複跑結果相同。看不到的:自己用 SVG 畫的線框狀態圖示、產品 repo 的程式

import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { realMarkers } from '../../lib/real-marker.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { sourceFiles } from '../../lib/source-files.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')

// 呈現狀態的檔 = 已知的這幾個,加上從元件檔自動認出的:畫進度、標「目前步驟 / 今天」、或用到 info 色;新元件一寫就守,不用登記。
// 已知的要固定守:只看有沒有 info 色的話,整檔把 info 換成 primary 就不再被守,錯會把自己藏起來(2027-01-01 核對抓到)。
const KNOWN_STATUS = ['ProgressBar/progress-bar.tsx', 'CircularProgress/circular-progress.tsx', 'CircularProgress/progress-ring.tsx', 'Steps/steps.tsx',
  'Calendar/calendar.tsx', 'Calendar/calendar-month-grid.tsx', 'Calendar/calendar-time-grid.tsx', 'Calendar/calendar-agenda.tsx', 'Calendar/calendar-event-piece.tsx',
].map((file) => `packages/design-system/src/components/${file}`)
const SHOWS_STATUS = /\b(?:bg|text|border|ring|fill|stroke)-info\b|var\(--info\b|['"]progressbar['"]|ProgressPrimitive\b|react-progress['"]|<progress\b|aria-current'?[=:][^\n]*['"](?:step|date)['"]|\bisToday\b/
/** 認得出、但同一檔也畫可以按的日子:檔 → 出處 */
const MIXED = new Map([['packages/design-system/src/components/DateGrid/date-grid.css', 'date-grid.spec.md「視覺狀態」表:today 用 primary,滑過圈用 primary-hover;年檢視的今天用 info。today 該不該跟用色規則改成 info:兩句都查不到使用者原話,commit 96f75ac1(2026-06-05)判過維持 primary(AI 判;同一個 commit 記的使用者選項「改用 --info」說的是狀態色);兩色現在同值,先不動']])

// token 使用形式(非 JSX `variant="primary"` prop — 那是 Button 互動入口,合法)。
const PRIMARY_TOKEN = /\b(bg-primary|text-primary|border-primary|ring-primary|var\(--primary(?:-hover|-active|-subtle)?\)|--primary(?:-hover|-active)\b)/
const ESCAPE = /status-color-allow:/

// ── ② 狀態圖示 ────────────────────────────────────────────────────────────
const STATUS_ICON_FILE = 'packages/design-system/src/patterns/element-anatomy/status-icon.tsx'
const ICON_ROOTS = ['packages/design-system/src', 'packages/design-system/ds-canonical', 'apps/template']
/** 會被拿來表示狀態的 lucide 線框圖示(含 lucide 自己的別名;`LucideX` / `XIcon` 兩種寫法在下面剝掉) */
const OUTLINE_STATUS = new Set([
  'CircleCheck', 'CircleCheckBig', 'CheckCircle', 'CheckCircle2', 'CircleX', 'XCircle', 'OctagonX', 'XOctagon',
  'TriangleAlert', 'AlertTriangle', 'CircleAlert', 'AlertCircle', 'OctagonAlert', 'AlertOctagon', 'Info',
])
/** 單獨的勾 / 叉平常是勾選與關閉;只有緊接在結果字前面時才是「拿錯的狀態圖示」 */
const BARE_MARK = new Set(['Check', 'CheckCheck', 'X'])
const plainName = (name) => name.replace(/^Lucide(?=[A-Z])/, '').replace(/(?<=.)Icon$/, '')
/**
 * 刻意用線框的地方。`count` = 那個檔裡有幾處(多一處或少一處都紅:不讓新的混進來,也不留過期的登記)。
 */
const OUTLINE_OK = [
  { file: 'packages/design-system/src/components/InfoTooltip/info-tooltip.tsx', icon: 'Info', count: 1, why: '說明鈕 ⓘ:按下去看說明,不是狀態' },
  { file: 'packages/design-system/src/components/InfoTooltip/info-tooltip.spec.md', icon: 'Info', count: 1, why: '同一顆說明鈕的手刻反例' },
  { file: 'packages/design-system/src/components/AppShell/_board-meta.tsx', icon: 'CircleX', count: 2, why: '看板的「已取消」:不是好壞結果,用弱化色' },
]

/** 一支程式檔裡,線框狀態圖示不是 startIcon / endIcon 的每一處(AST)。回傳 [{ icon, line, text }] */
function outlineStatusUses(rel, src) {
  if (!src.includes('lucide-react')) return []
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const named = new Map()
  const namespaces = new Set()
  for (const node of sf.statements) {
    if (!ts.isImportDeclaration(node) || node.moduleSpecifier.text !== 'lucide-react') continue
    const bindings = node.importClause?.namedBindings
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text)
    if (bindings && ts.isNamedImports(bindings)) for (const el of bindings.elements) {
      const icon = plainName((el.propertyName ?? el.name).text)
      if (OUTLINE_STATUS.has(icon)) named.set(el.name.text, icon)
    }
  }
  const uses = []
  const slotOf = (node) => {
    // startIcon={X}(JSX 參數)或 { startIcon: X }(動作清單的物件):按得到的東西的前後圖示
    let parent = node.parent
    while (parent && (ts.isJsxExpression(parent) || ts.isConditionalExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isPropertyAccessExpression(parent))) parent = parent.parent
    if (parent && (ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent))) return parent.name.getText(sf)
    return null
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) return
    if (ts.isIdentifier(node)) {
      const viaNamespace = ts.isPropertyAccessExpression(node.parent) && node.parent.name === node && namespaces.has(node.parent.expression.getText(sf))
      const icon = named.get(node.text) ?? (viaNamespace && OUTLINE_STATUS.has(plainName(node.text)) ? plainName(node.text) : undefined)
      const closing = ts.isJsxClosingElement(node.parent)
      if (icon && !closing && !['startIcon', 'endIcon'].includes(slotOf(node))) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
        uses.push({ icon, line: line + 1, text: src.split('\n')[line].trim().slice(0, 90) })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return uses
}

const RESULT_WORD = '已?(?:完成|成功|失敗)'
/** 緊接在結果字前面的圖示(同一行,或下一行包著字的 <span>):線框的狀態圖示與單獨的勾 / 叉都不行 */
function wrongIconBeforeResult(src) {
  const re = new RegExp(`<([A-Z][A-Za-z0-9]*)\\b[^<>]*/>\\s*(?:<span\\b[^<>]*>\\s*)?(${RESULT_WORD})`, 'g')
  const hits = []
  for (const m of src.matchAll(re)) {
    const icon = plainName(m[1])
    if (OUTLINE_STATUS.has(icon) || BARE_MARK.has(icon)) hits.push({ icon: m[1], word: m[2], line: src.slice(0, m.index).split('\n').length })
  }
  return hits
}
/** 規格與規則檔的範例碼:`<XCircle …>` 或 `icon={XCircle}`(行內提到名字不算,圖示表要能寫「❌ 線框 X」) */
function outlineInDocs(src) {
  const hits = []
  src.split('\n').forEach((text, i) => {
    for (const m of text.matchAll(/(?:<|\bicon=\{)([A-Z][A-Za-z0-9]*)\b/g)) {
      const icon = plainName(m[1])
      if (OUTLINE_STATUS.has(icon)) hits.push({ icon, line: i + 1, text: text.trim().slice(0, 90) })
    }
  })
  return hits
}

/** files:[相對路徑, 內容];allowed:登記的例外。回傳紅的那幾行 */
function statusIconProblems(files, allowed) {
  const problems = []
  const left = new Map(allowed.map((row) => [`${row.file}\u0000${row.icon}`, { ...row, found: 0 }]))
  for (const [rel, src] of files) {
    const wrong = wrongIconBeforeResult(src)
    for (const hit of wrong) problems.push(`✗ ${rel}:${hit.line} 「${hit.word}」前面是 <${hit.icon}> —— 結果用實心的狀態圖示`)
    const reported = new Set(wrong.map((hit) => hit.line))
    for (const use of rel.endsWith('.md') ? outlineInDocs(src) : outlineStatusUses(rel, src)) {
      if (reported.has(use.line)) continue
      const row = left.get(`${rel}\u0000${use.icon}`)
      if (row && ++row.found <= row.count) continue
      problems.push(`✗ ${rel}:${use.line} 線框 ${use.icon} 當狀態圖示 —— ${use.text}`)
    }
  }
  for (const row of left.values()) if (row.found < row.count) problems.push(`✗ ${row.file} 登記了 ${row.count} 處線框 ${row.icon}(${row.why}),實際 ${row.found} 處 —— 更新 OUTLINE_OK`)
  return problems
}

const iconFiles = () => sourceFiles(ICON_ROOTS, /\.(?:tsx?|md)$/, { inside: ['components', 'patterns'], skip: ['dist'] }).map((rel) => [rel, readFileSync(join(ROOT, rel), 'utf8')])

/** 對照組:每一種該紅的寫法各一筆,加上不該紅的寫法 */
function selftest() {
  const DIR = 'packages/design-system/src/__selftest__'
  const code = (body, names) => `import { ${names} } from 'lucide-react'\n${body}\n`
  const cases = [
    // 2026-12-24 前真的存在的五種寫法
    ['Notice / ProgressBar 自己一份圖示表 = 抓兩處', 'a.tsx', code('const T = { success: { Icon: CircleCheck }, error: { Icon: XCircle } }', 'CircleCheck, XCircle'), 2],
    ['擴選提示列傳線框 Info = 抓', 'b.stories.tsx', code('const a = <Alert variant="neutral" icon={Info} title="已選取本頁全部 50 個。" />', 'Info'), 1],
    ['原則頁「勾 + 已完成」分兩行 = 抓', 'c.stories.tsx', code('const a = <div>\n  <Check size={16} aria-hidden />\n  <span className="text-body">已完成</span>\n</div>', 'Check'), 1],
    ['規格範例碼「驚嘆號 + 失敗」= 抓一次', 'd.spec.md', '{error ? <><AlertCircle /> 失敗,重試</> : null}', 1],
    ['規格範例碼 icon={Info} = 抓', 'e.spec.md', '<Alert variant="neutral" icon={Info} placement="fixed" />', 1],
    // 換寫法繞過
    ['別名與 Icon 結尾 = 抓', 'f.tsx', code('const a = <Warn size={16} />\nconst b = <CheckCircle2Icon size={16} />', 'AlertTriangle as Warn, CheckCircle2Icon'), 2],
    ['整包引入再取 = 抓', 'g.tsx', "import * as Icons from 'lucide-react'\nconst a = <Icons.CircleCheck size={16} />\n", 1],
    // 不該紅的
    ['實心圖示 + 結果字 = 不抓', 'h.tsx', 'const a = <><StatusSuccessIcon size={16} aria-hidden /><span className="text-body">已完成</span><StatusErrorIcon size={16} /> 失敗</>', 0],
    ['按得到的東西的前後圖示 = 不抓', 'i.tsx', code('const a = <Button startIcon={Info}>詳情</Button>\nconst b = [{ startIcon: open ? CircleX : Info, label: "顯示已取消" }]', 'CircleX, Info'), 0],
    ['勾選清單的勾、進度圈後面接結果字 = 不抓', 'j.tsx', code('const a = <li><Check size={16} aria-hidden /> 只顯示未讀</li>\nconst b = <><CircularProgress value={62} size={16} /> 完成 62%</>', 'Check'), 0],
    ['圖示表寫「❌ 線框 CircleCheck」= 不抓', 'k.md', '| 結果:成功 / 完成 | `StatusSuccessIcon` | ❌ 線框 `CircleCheck` |', 0],
  ]
  let bad = 0
  const expect = (name, got, want) => { if (got !== want) { bad++; console.error(`❌ selftest「${name}」期望 ${want} 筆,得 ${got}`) } }
  for (const [name, file, src, want] of cases) expect(name, statusIconProblems([[`${DIR}/${file}`, src]], []).length, want)
  const row = { file: `${DIR}/l.tsx`, icon: 'Info', count: 1, why: '對照組' }
  const one = code('const a = <Info size={16} />', 'Info')
  expect('登記過的例外 = 不抓', statusIconProblems([[row.file, one]], [row]).length, 0)
  expect('登記的檔多了一處 = 抓', statusIconProblems([[row.file, `${one}const b = <Info size={16} />\n`]], [row]).length, 1)
  expect('登記過期(已經沒有那一處)= 抓', statusIconProblems([[row.file, 'export {}']], [row]).length, 1)
  const total = cases.length + 3
  if (bad) return false
  console.log(`✅ status-color-invariant --selftest PASS(${total}/${total} 個對照組在該紅時紅、該綠時綠)`)
  return true
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)

const failures = []
let scanned = 0

const componentFiles = sourceFiles(['packages/design-system/src/components', 'packages/design-system/src/patterns'], (path) => /\.(?:tsx?|css)$/.test(path) && !path.includes('.stories.'))
const showsStatus = componentFiles.filter((rel) => SHOWS_STATUS.test(maskComments(readFileSync(join(ROOT, rel), 'utf8'), { path: rel })))
if (showsStatus.length < 10) failures.push(`✗ 只認出 ${showsStatus.length} 個呈現狀態的檔 —— 認法壞了`)
for (const rel of KNOWN_STATUS) if (!componentFiles.includes(rel)) failures.push(`✗ 找不到 ${rel}(搬家或改名要同步 KNOWN_STATUS)`)
for (const rel of MIXED.keys()) if (!showsStatus.includes(rel)) failures.push(`✗ MIXED 過期:${rel} 已經不呈現狀態`)
const guarded = [...new Set([...showsStatus, ...KNOWN_STATUS.filter((rel) => componentFiles.includes(rel))])].filter((rel) => !MIXED.has(rel))
for (const rel of guarded) {
  const src = readFileSync(join(ROOT, rel), 'utf8')
  scanned++
  src.split('\n').forEach((line, i) => {
    // 跳過註解行裡單純提到 "primary" 作命名說明(非 token 使用)+ 有逃生註解的行
    if (ESCAPE.test(realMarkers(line))) return
    // 跳過 JSX variant="primary"(Button 互動入口合法) — 該形式不含 bg-/text-/var(--primary)
    if (PRIMARY_TOKEN.test(line)) {
      // 排除純命名 rationale 註解(如「`primary` 會撞 Button」)— 這類不含 token 形式,上面 regex 也不會中
      failures.push(`✗ ${rel}:${i + 1} 出現 --primary 狀態填色(應 --info)— ${line.trim().slice(0, 90)}`)
    }
  })
}

const statusIconSrc = existsSync(join(ROOT, STATUS_ICON_FILE)) ? readFileSync(join(ROOT, STATUS_ICON_FILE), 'utf8') : ''
const missing = ['StatusSuccessIcon', 'StatusErrorIcon', 'StatusWarningIcon', 'StatusInfoIcon', 'STATUS_ICON'].filter((name) => !statusIconSrc.includes(`export const ${name} `))
const sources = iconFiles()
const iconFailures = [
  ...missing.map((name) => `✗ ${STATUS_ICON_FILE} 找不到 ${name} —— 狀態圖示的唯一來源`),
  ...statusIconProblems(sources, OUTLINE_OK),
]

console.log('\n=== Status-Color Invariant(progress/step/in-progress 必 --info,禁 --primary;狀態圖示只有一份實心的)===')
console.log(`Scanned: ${scanned}/${guarded.length} files   FAIL: ${failures.length}`)
console.log(`狀態圖示:掃 ${sources.length} 個檔   FAIL: ${iconFailures.length}\n`)
if (failures.length) {
  console.log(failures.join('\n'))
  console.error(`\n✗ ${failures.length} 處狀態填色誤用 --primary。color.spec.md「語義色 › Status」段:狀態色用 --info,絕不混入 --primary。`)
  console.error(`  修:--primary→--info / --primary-hover→--info-hover / bg-primary→bg-info(同色 blue-6,零視覺差,語義正確)。`)
  console.error(`  若真為互動入口需 --primary → 加 per-line \`// status-color-allow: <理由>\`。`)
}
if (iconFailures.length) {
  console.log(iconFailures.join('\n'))
  console.error(`\n✗ ${iconFailures.length} 處狀態圖示不是共用的那一份。item-anatomy.spec.md「狀態圖示」:實心告訴你結果,線框可以按或看說明。`)
  console.error(`  修:改用 ${STATUS_ICON_FILE} 的 STATUS_ICON / Status*Icon;真的不是狀態(看說明、已取消)→ 在本檔 OUTLINE_OK 登記檔、處數與理由。`)
}
if (failures.length || iconFailures.length) process.exit(1)
console.log(`✓ ${scanned} 個 status 元件全用 --info(無 --primary 狀態填色回潮);狀態圖示都讀同一份。`)
process.exit(0)
