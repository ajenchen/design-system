#!/usr/bin/env node
// @implements packages/design-system/src/components/BulkActionBar/bulk-action-bar.spec.md#擴選提示列(唯一住處) 「**寫法只住這裡**」
/**
 * @gate-contract
 *   保證: 擴選提示列(本頁全選後提示擴到整個資料集)只有一種寫法、只住一處 —— bulk-action-bar.spec.md「擴選提示列(唯一住處)」:
 *         `<Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false} title={<>…句子…<Button variant="link" inline>…</Button></>} />`
 *         (user 2026-12-10「提示改成灰底加句中連結，然後提示要有前綴 info icon」;「反正給我確保最SSOT…」)。
 *         同時渲染 `<Alert` 與 `<BulkActionBar` 的檔(DataTable「選取 + 批次操作」與 BulkActionBar 的設計規格、設計原則)裡,title 提到「選取」的 Alert
 *         逐一照這個形式;data-table.spec.md「七、BulkActionBar 整合」只放指向、不重述寫法;spec 的程式碼範例也是同一個形式。
 *   紅: 提示列的 Alert 不是 neutral / 沒有 icon={StatusInfoIcon} / 沒有 placement="fixed" / 沒有 dismissible={false} / 用 endContent 放動作 /
 *       title 裡有原生 `<button>` / title 裡的 Button 不是 `variant="link" inline` / title 裡沒有句中連結 /
 *       title 裡超過一顆 Button(擴前、擴後各寫一顆 → 按下去換成另一顆,焦點掉到頁面最外層;2026-12-24);三個範例住處任何一處找不到提示列;
 *       data-table.spec.md 第七節又寫 `<Alert` / `variant=` 或沒指向「擴選提示列」;bulk-action-bar.spec.md 少了該段或段內範例不是同一形式
 *       → 指名 檔:行 並 exit 1。
 *   綠: 現況 0 筆。--selftest 以合成來源證明每一條紅會在該紅時紅(含 2026-12-10 修前 DataTable 的 endContent 寫法、BulkActionBar 的 info + 原生 button 寫法),
 *       不相干的 Alert(標題沒提「選取」)不抓。純靜態(TypeScript AST),不讀時間、不開瀏覽器;掃到 0 個提示列 = 儀器失效(exit 2),不讀成通過。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const SCAN_ROOTS = ['packages/design-system/src', 'apps']
/** 提示列的範例住處(spec「擴選提示列(唯一住處)」列的三處);每一處都必須找得到提示列。 */
export const EXPECTED_HOMES = [
  'packages/design-system/src/components/DataTable/data-table.stories.tsx',
  'packages/design-system/src/components/BulkActionBar/bulk-action-bar.anatomy.stories.tsx',
  'packages/design-system/src/components/BulkActionBar/bulk-action-bar.principles.stories.tsx',
]
const BAB_SPEC = 'packages/design-system/src/components/BulkActionBar/bulk-action-bar.spec.md'
const DT_SPEC = 'packages/design-system/src/components/DataTable/data-table.spec.md'
const HOME_HEADING = '### 擴選提示列(唯一住處)'
const DT_SECTION_HEADING = '### 七、BulkActionBar 整合'

const tagName = (n) => (ts.isJsxElement(n) ? n.openingElement.tagName : n.tagName).getText()
const attrsOf = (n) => (ts.isJsxElement(n) ? n.openingElement.attributes : n.attributes).properties
const attr = (n, name) => attrsOf(n).find((p) => ts.isJsxAttribute(p) && p.name.getText() === name)
/** 屬性的字面值:"x" → 'x';{x} → 'x' 原文;沒寫值(`inline`)→ true;沒有這個屬性 → undefined */
function attrValue(n, name) {
  const a = attr(n, name)
  if (!a) return undefined
  if (!a.initializer) return true
  if (ts.isStringLiteral(a.initializer)) return a.initializer.text
  if (ts.isJsxExpression(a.initializer) && a.initializer.expression) return a.initializer.expression.getText()
  return a.initializer.getText()
}
function walk(node, visit) {
  visit(node)
  ts.forEachChild(node, (child) => walk(child, visit))
}
const isJsxTag = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
const lineOf = (sf, n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1

/** 一支檔裡的提示列:title 提到「選取」的 <Alert>。回傳 { hints, issues }。 */
export function checkSource(text, file = 'synthetic.tsx') {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const issues = []
  let hints = 0
  walk(sf, (n) => {
    if (!isJsxTag(n) || tagName(n) !== 'Alert') return
    const title = attr(n, 'title')
    if (!title?.initializer) return
    let titleText = ''
    const inner = []
    walk(title.initializer, (t) => {
      if (ts.isJsxText(t) || ts.isStringLiteral(t) || ts.isNoSubstitutionTemplateLiteral(t)) titleText += t.text
      else if (ts.isTemplateExpression(t)) titleText += t.getText()
      if (isJsxTag(t)) inner.push(t)
    })
    if (!titleText.includes('選取')) return
    hints++
    const at = `${file}:${lineOf(sf, n)}`
    const want = (name, expected, label) => {
      const got = attrValue(n, name)
      if (got !== expected) issues.push(`${at} 擴選提示列的 ${label}(現在 ${name}=${got === undefined ? '未寫' : JSON.stringify(got)})`)
    }
    want('variant', 'neutral', '底色必須是 variant="neutral"(灰底)')
    want('icon', 'StatusInfoIcon', '前綴圖示必須是 icon={StatusInfoIcon}')
    want('placement', 'fixed', '必須 placement="fixed"')
    want('dismissible', 'false', '必須 dismissible={false}')
    if (attr(n, 'endContent')) issues.push(`${at} 擴選提示列的動作不放 endContent(放在 title 句子裡的 <Button variant="link" inline>)`)
    const buttons = inner.filter((t) => tagName(t) === 'Button')
    for (const raw of inner.filter((t) => tagName(t) === 'button')) issues.push(`${file}:${lineOf(sf, raw)} 擴選提示列的句中連結不用原生 <button>(改 <Button variant="link" inline>)`)
    for (const b of buttons) {
      if (attrValue(b, 'variant') !== 'link' || attrValue(b, 'inline') !== true) {
        issues.push(`${file}:${lineOf(sf, b)} 擴選提示列 title 裡的 Button 必須是 variant="link" inline`)
      }
    }
    if (buttons.length > 1) issues.push(`${at} 擴選提示列 title 裡有 ${buttons.length} 顆 Button(擴前、擴後共用同一顆、只換字;各寫一顆會重掛,按下去焦點就掉了)`)
    if (buttons.length === 0 && !inner.some((t) => tagName(t) === 'button')) issues.push(`${at} 擴選提示列的 title 沒有句中連結(<Button variant="link" inline>)`)
  })
  return { hints, issues }
}

/** 取 markdown 某個標題到下一個同級以上標題之間的段落(含標題那一行的行號)。 */
function sectionOf(md, heading) {
  const lines = md.split('\n')
  const start = lines.findIndex((l) => l.trim() === heading.trim() || l.startsWith(heading))
  if (start < 0) return null
  const level = heading.match(/^#+/)[0].length
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+)\s/)
    if (m && m[1].length <= level) { end = i; break }
  }
  return { line: start + 1, text: lines.slice(start, end).join('\n') }
}

/** bulk-action-bar.spec.md:唯一住處那一段要在、段內 / 全檔的 Alert 程式碼範例都是同一形式。 */
export function checkBabSpec(md, file = BAB_SPEC) {
  const issues = []
  const sec = sectionOf(md, HOME_HEADING)
  if (!sec) return [`${file} 缺「${HOME_HEADING.replace(/^#+\s*/, '')}」段(擴選提示列的唯一住處)`]
  const fences = [...md.matchAll(/```tsx\n([\s\S]*?)```/g)]
  let inHome = 0
  for (const f of fences) {
    if (!/<Alert\b/.test(f[1])) continue
    const line = md.slice(0, f.index).split('\n').length
    if (line >= sec.line && line <= sec.line + sec.text.split('\n').length) inHome++
    for (const [needle, label] of [['variant="neutral"', 'variant="neutral"'], ['icon={StatusInfoIcon}', 'icon={StatusInfoIcon}'], ['placement="fixed"', 'placement="fixed"'], ['inline', '<Button variant="link" inline>']]) {
      if (!f[1].includes(needle)) issues.push(`${file}:${line} 程式碼範例的提示列缺 ${label}(與「擴選提示列(唯一住處)」不同形式)`)
    }
    if (/variant="info"/.test(f[1])) issues.push(`${file}:${line} 程式碼範例的提示列用了 variant="info"`)
  }
  if (inHome === 0) issues.push(`${file}:${sec.line}「擴選提示列(唯一住處)」段裡沒有程式碼範例`)
  return issues
}

/** data-table.spec.md 第七節:只放指向,不重述寫法。 */
export function checkDtSpec(md, file = DT_SPEC) {
  const sec = sectionOf(md, DT_SECTION_HEADING)
  if (!sec) return [`${file} 缺「${DT_SECTION_HEADING.replace(/^#+\s*/, '')}」段`]
  const issues = []
  if (/<Alert\b|variant="(?:neutral|info)"/.test(sec.text)) issues.push(`${file}:${sec.line} 第七節重述了提示列的寫法(只放指向 bulk-action-bar.spec.md「擴選提示列」)`)
  if (!/bulk-action-bar\.spec\.md`?「擴選提示列/.test(sec.text)) issues.push(`${file}:${sec.line} 第七節沒有指向 bulk-action-bar.spec.md「擴選提示列」`)
  return issues
}

function listTsx(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) listTsx(p, out)
    else if (name.endsWith('.tsx')) out.push(p)
  }
  return out
}

function selftest() {
  const good = (extra = '') => `const X = () => (<>
  <Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false}${extra}
    title={<>已選取本頁全部 50 個。{' '}<Button variant="link" inline onClick={f}>點此選取全部 5370 個項目</Button></>} />
  <BulkActionBar selection={s} />
</>)`
  const cases = [
    { n: '正確形式 = 不抓', src: good(), e: 0, hints: 1 },
    { n: '擴前 / 擴後共用同一顆、只換字 = 不抓', src: `<Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false} title={<>{all ? '已選取全部。' : '已選取本頁全部。'}{' '}<Button variant="link" inline onClick={f}>{all ? '清除選取項目' : '點此選取全部'}</Button></>} />`, e: 0, hints: 1 },
    { n: '修前 2026-12-24 的寫法(擴前、擴後各寫一顆 Button)= 抓', src: `<Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false} title={all ? (<>已選取全部 {T} 個項目。{' '}<Button variant="link" inline>清除選取項目</Button></>) : (<>已選取本頁全部 {n} 個。{' '}<Button variant="link" inline>點此選取全部</Button></>)} />`, e: 1, hints: 1 },
    { n: '不相干的 Alert(標題沒提選取)= 不抓', src: '<Alert variant="error" title="儲存失敗" endContent={<Button>重試</Button>} />', e: 0, hints: 0 },
    { n: 'variant="info"(修前藍底)= 抓', src: good().replace('variant="neutral"', 'variant="info"'), e: 1 },
    { n: '沒有 icon = 抓', src: good().replace(' icon={StatusInfoIcon}', ''), e: 1 },
    { n: 'icon 換成別的 = 抓', src: good().replace('icon={StatusInfoIcon}', 'icon={CircleCheck}'), e: 1 },
    { n: '沒有 placement="fixed" = 抓', src: good().replace(' placement="fixed"', ''), e: 1 },
    { n: '沒有 dismissible={false} = 抓', src: good().replace(' dismissible={false}', ''), e: 1 },
    { n: 'Button 少了 inline = 抓', src: good().replace('variant="link" inline', 'variant="link"'), e: 1 },
    { n: 'Button 不是 link = 抓', src: good().replace('variant="link" inline', 'variant="tertiary" inline'), e: 1 },
    // 2026-12-10 修前 BulkActionBar 三層範例的寫法:info 藍底 + 句中原生 button + 沒有 icon
    { n: '修前 BulkActionBar 寫法(info + 原生 button)= 抓', src: `<Alert variant="info" placement="fixed" dismissible={false} title={<>已選取本頁全部 50 個。{' '}<button type="button" className="text-primary">點此選取全部 5370 個項目</button></>} />`, e: 3 },
    // 2026-12-10 修前 DataTable WithBulkActions 的寫法:字串 title + 動作放 endContent(靠右、離開句子)+ 沒有 icon
    { n: '修前 DataTable 寫法(endContent + 沒有 icon)= 抓', src: '<Alert variant="neutral" placement="fixed" dismissible={false} title={isAll ? `已選取全部 ${T} 個項目。` : `已選取本頁全部 ${n} 個。`} endContent={<Button variant="link" onClick={f}>點此選取全部</Button>} />', e: 3 },
  ]
  let bad = 0
  for (const c of cases) {
    const r = checkSource(c.src)
    if (r.issues.length !== c.e || (c.hints !== undefined && r.hints !== c.hints)) {
      bad++
      console.error(`❌ selftest「${c.n}」期望 ${c.e} 筆${c.hints !== undefined ? ` / ${c.hints} 個提示列` : ''},得 ${r.issues.length} 筆 / ${r.hints} 個:${r.issues.join(';')}`)
    }
  }
  const babGood = `${HOME_HEADING}\n\n說明\n\n\`\`\`tsx\n<Alert variant="neutral" icon={StatusInfoIcon} placement="fixed" dismissible={false} title={<>…<Button variant="link" inline>…</Button></>} />\n\`\`\`\n\n## 下一段\n`
  const dtGood = `${DT_SECTION_HEADING}\n\n擴選提示列的寫法只住 \`../BulkActionBar/bulk-action-bar.spec.md\`「擴選提示列」,本檔不重述。\n\n### 八、a11y\n`
  const specCases = [
    { n: 'bulk-action-bar.spec 正確 = 不抓', got: checkBabSpec(babGood).length, e: 0 },
    { n: 'bulk-action-bar.spec 少了唯一住處段 = 抓', got: checkBabSpec(babGood.replace(HOME_HEADING, '### 別的')).length, e: 1 },
    { n: 'bulk-action-bar.spec 範例回到 info = 抓', got: checkBabSpec(babGood.replace('variant="neutral" icon={StatusInfoIcon}', 'variant="info"')).length, e: 3 },
    { n: 'bulk-action-bar.spec 別段的範例不同形式 = 抓', got: checkBabSpec(babGood + '\n```tsx\n<Alert variant="info" placement="fixed" title={<>…</>} />\n```\n').length, e: 4 },
    { n: 'data-table.spec 第七節只放指向 = 不抓', got: checkDtSpec(dtGood).length, e: 0 },
    // 2026-12-10 修前第七節的句子:重述寫法、指向 data-table.stories.tsx
    { n: 'data-table.spec 第七節重述寫法 = 抓', got: checkDtSpec(`${DT_SECTION_HEADING}\n\nHint banner 用 \`<Alert variant="neutral" placement="fixed">\` + ReactNode title(canonical 見 \`data-table.stories.tsx\` WithBulkActions)。\n`).length, e: 2 },
  ]
  for (const c of specCases) if (c.got !== c.e) { bad++; console.error(`❌ selftest「${c.n}」期望 ${c.e} 筆,得 ${c.got}`) }
  SELFTEST_TOTAL = cases.length + specCases.length
  return bad === 0
}
/** selftest 案例數(由 selftest() 填;不手寫數字,M17)。 */
let SELFTEST_TOTAL = 0

if (isDirectRun(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    if (!selftest()) process.exit(1)
    console.log(`✅ bulk-select-hint-invariant --selftest PASS(${SELFTEST_TOTAL}/${SELFTEST_TOTAL} 個對照組在該紅時紅、該綠時綠)`)
    process.exit(0)
  }
  const issues = []
  let total = 0
  const perHome = new Map(EXPECTED_HOMES.map((f) => [f, 0]))
  const files = SCAN_ROOTS.flatMap((r) => listTsx(path.join(ROOT, r)))
  for (const abs of files) {
    const text = readFileSync(abs, 'utf8')
    const rel = path.relative(ROOT, abs)
    if (!(perHome.has(rel) || (/<Alert\b/.test(text) && /<BulkActionBar\b/.test(text)))) continue
    const r = checkSource(text, rel)
    total += r.hints
    if (perHome.has(rel)) perHome.set(rel, r.hints)
    issues.push(...r.issues)
  }
  for (const [home, n] of perHome) if (n === 0) issues.push(`${home} 找不到擴選提示列(spec「擴選提示列(唯一住處)」列的範例住處之一)`)
  issues.push(...checkBabSpec(readFileSync(path.join(ROOT, BAB_SPEC), 'utf8')))
  issues.push(...checkDtSpec(readFileSync(path.join(ROOT, DT_SPEC), 'utf8')))
  if (total === 0) {
    console.error(`INSTRUMENT-FAIL bulk-select-hint-invariant:掃了 ${files.length} 支 .tsx,一個擴選提示列都沒找到 —— 量具壞了,不是通過`)
    process.exit(2)
  }
  if (issues.length) {
    console.error(`❌ bulk-select-hint-invariant:${issues.length} 筆(SSOT:${BAB_SPEC}「擴選提示列(唯一住處)」)`)
    for (const i of issues) console.error(`   - ${i}`)
    process.exit(1)
  }
  console.log(`✅ bulk-select-hint-invariant PASS(${total} 個擴選提示列、${EXPECTED_HOMES.length} 個範例住處都是同一形式;兩份 spec 一處住、一處指向)`)
}
