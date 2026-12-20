#!/usr/bin/env node
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#兩種閱讀模式 「| `leading-compact` (1.3) | 預設 (1.5) |」 sha:3783d40449cc
// @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#兩種閱讀模式 「**Consumer 消費 2 擇 1**」 sha:3783d40449cc
// @implements-reviewed 2026-12-10: 「兩種閱讀模式」改成單一判準「看說明那一行」(拿掉「場景」那把尺),表頭「Label 行高」改叫「名字行高」,1.3 / 1.5 兩個值一字未改;本檔查的是「套了 leading-compact 就要傳 mode="scanning"」,判定不用改
// @implements-reviewed 2026-12-10: 同一段再改(核對必修 10):拿掉「照元件走」、改成「預設不符合這一列的說明時,自己指定」(MenuItem / Checkbox / Radio 收 readingMode);1.3 / 1.5 兩個值與 mode 的對應沒變,本檔「套了 leading-compact 就要傳 mode="scanning"」照舊
// @implements-reviewed 2026-12-10: BL-409:「名字行高」那一列表頭加註「外層的列給、ItemContent 不設、表格格子不吃這一列」,1.3 / 1.5 兩個值一字未改,(A) 判定不用改(引文改成只引兩個值);同段 Enforcement 新增本檔 (B) 並復用 @item-gap-exempt 標記、名字粗細加表格兩列 —— (B) 是本次新加的判定(selftest 兩面 + meta-test 真檔注入)
// @implements-reviewed 2026-12-10: 同一段的子段「名字粗細」再改(規格核對再驗):「設定列:不論列尾是開關、前往箭頭,還是整列點了進下一頁 | 一般」,拿掉「設定項目」算名字;只動字重,1.3 / 1.5 行高與 mode 的對應沒變,本檔判定不用改
// @implements-reviewed 2026-12-11: BL-409 規格核對必修 4:同段 Enforcement 教的豁免寫法補「要帶指標或日期」(`@item-gap-exempt: <理由>;<指標或日期>`,沒有會被 exemption-expiry-invariant 判無主);(A)(B) 判定不變,本檔修法字串同步改
// @implements-reviewed 2026-12-12: 同段子段「名字粗細」只改兩句的出處標記(BL-453 user「三題可以都照你建議」→【AI 建議、user 採納】),1.3 / 1.5 與「2 擇 1」一字未改,判定不用改
// @implements-reviewed 2026-12-20: 同段子段「名字粗細」表後加一段「一列一筆紀錄的標題不在本節範圍」(BL-761,user 2026-12-20「可以，BL-761 照這樣結案」):任務 / 訊息 / 簽核單的紀錄標題維持一般、產品自己加粗;1.3 / 1.5 行高、mode 對應與 (A)(B) 判定都沒變,不用改
// @implements-reviewed 2026-12-20: item-anatomy.spec.md「兩種閱讀模式」段末加一行指標「第一行行尾的純文字跟說明同一級字級」(同一份字級表 descriptionTextClass)(0.1.0-beta.168 BL-754);行高表與「Consumer 消費 2 擇 1」兩句一字未改,本支判定不用改
/**
 * @gate-contract
 *   保證: (A) 套了 leading-compact 的 <ItemContent> 必對它傳 mode="scanning";(B) DS 內(含範例與夾具)前面有頭像 / 圖示 / 前綴、
 *         或包在 DataTableCellContent 裡的名字 + 說明兩行字,沒用 ItemContent、也沒用 --item-gap-label-desc-* 間距 token、
 *         也沒有帶理由的 `@item-gap-exempt:` → 紅並印 檔:行;綠燈來自真的掃到檔(母體缺 item-anatomy.tsx 或 DataTable/data-table.tsx = 儀器失效,不讀成通過)
 *   紅: --selftest 的合成反例((A) 4 格、(B) 15 格裡標成該紅的)逐格必紅;meta-test(test-item-content-leading-coherence.mjs)在真檔
 *       注入 (A) ProfileCard 加 leading-compact、(B) 匯入預覽角色格拿掉間距 token 必紅並指名 data-table.stories.tsx;
 *       把 7999fcfd 版的 data-table.tsx / _first-line-fixture.tsx / data-table.stories.tsx / progress-bar.principles.stories.tsx 換回來恰好 6 處紅
 *   綠: 現況 (A) 145 檔、(B) 367 檔 0 違規;selftest 正例(token 在外層、ItemContent、有理由的豁免、卡片標頭、列首在後)不紅;純靜態,重複跑結果相同
 */
// item-content-leading-coherence — ItemContent 的兩條一致性:
//   (A) 防 Notice 類「reading gap token + compact 行高」off-grid 偏移復發;
//   (B) DS 內手寫的名字 + 說明兩行字(不經 ItemContent、也沒用間距 token)擋下(2026-12-10 BL-409,見檔尾 (B) 段)。
//
// (A) 不變式(2026-06-15 user 拍板,根治 Notice off-grid 偏移):
//   消費 <ItemContent> 的元件,若在 className 套了 `leading-compact`(= scanning 行高),
//   就必須對該 ItemContent 顯式傳 mode="scanning"(讓 gap token 走 scanning,名實相符)。
//   否則 = ItemContent 預設 mode='reading' 拿 --item-gap-label-desc-reading gap,
//   行高卻被 leading-compact 壓成 1.3 = 第五種 off-grid 組合(reading gap + scanning 行高)。
//   正確範例:FileItem(顯式 mode="scanning" + leading-compact,一致)。
//   反例:Notice 修正前(leading-compact + 無 mode,已於 2026-06-15 收斂為純 reading-md)。
//
// 零誤判設計:(1) 先剝註解(// /* */ {/* */}),只看真 className —— Notice 修正後
//   leading-compact 只殘留在註解,不該誤判;(2) 排除定義源 item-anatomy.tsx(modeClass 內含
//   leading-compact 字面是 primitive 實作,非 consumer 套用)。

import { readFileSync } from 'node:fs'
import { globSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const ROOT = path.resolve(import.meta.dirname, '../../..')

// 剝 JS 行註解 / 區塊註解 / JSX {/* */} 註解 — 只保留可能成為 runtime className 的文字
function stripComments(src) {
  return src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ') // JSX {/* ... */}
    .replace(/\/\*[\s\S]*?\*\//g, ' ') // /* ... */
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1') // // ...(避開 http://)
}

// 核心判定:回傳 violation reason 或 null
export function checkSource(src, relPath) {
  if (relPath.includes('patterns/element-anatomy/item-anatomy.tsx')) return null // 定義源排除
  const code = stripComments(src)
  if (!/<ItemContent\b/.test(code)) return null
  if (!/\bleading-compact\b/.test(code)) return null
  // 有 ItemContent + 真 leading-compact className → 必須顯式 mode="scanning"
  if (/mode=["']scanning["']/.test(code)) return null
  return `套了 leading-compact(scanning 行高)卻未對 ItemContent 傳 mode="scanning" → reading gap token + scanning 行高 off-grid 偏移(同 Notice 2026-06-15 修正前)。修:傳 mode="scanning"(若真要 compact)或移除 leading-compact(若該 reading-md)`
}

// ── (B) 手寫的名字 + 說明兩行字(2026-12-10 BL-409)────────────────────────────────────────────
// 規則:item-anatomy.spec.md「兩種閱讀模式」SSOT 架構 ——「Consumer 消費 2 擇 1」:名字 + 說明用 `<ItemContent>`,或直接用
// `--item-gap-label-desc-<mode>[-lg]` 間距 token;偏離要在該元件 spec 寫理由。錨例:DataTableCellContent 自己手寫一份、名字與說明 0px
// (規範 2px),item-anatomy 12/10 把「表格格子裡的人」列進快速找後兩份規格衝突,沒有任何機器看得到。
// 判定(TypeScript AST,只看真的 JSX,註解裡的字不算):
//   兩行 = 一個 JSX 元素(flex-col,或 div 裡兩個以上 div / p)至少兩個子元素:第一個是名字那一行(不是頭像 / 圖示 / 前綴、也不是說明字樣),
//          後面某一個是說明字樣(text-caption / text-footnote / text-fg-secondary / text-fg-muted;條件式 `{x && <span …>}` 也算);
//   是列的內容 = 同一層排在它前面有前綴(ItemPrefix / ItemAvatar / ItemIcon / Avatar / 名字以 Icon 結尾的元件 / CircularProgress / Spinner / img / svg,
//          或只包著其中一個的外層),或它在 `<DataTableCellContent>` 裡。卡片標頭、說明圖的標註前面沒有前綴 → 不在範圍(item-anatomy「現有用法回跑」);
//   過 = 那兩行的外層或說明那一行用了間距 token(mt / gap / gap-y / pt-[var(--item-gap-label-desc-…)]),或上方三行內有 `@item-gap-exempt: <理由>;<指標或日期>`(指標 / 日期由 exemption-expiry-invariant 判)。
// 定義源 item-anatomy.tsx 排除(ItemContent 本身就是那一份)。
const PREFIX_TAG = /^(ItemPrefix|ItemAvatar|ItemIcon|Avatar|AvatarGroup|CircularProgress|Spinner|img|svg|[A-Z][A-Za-z0-9]*Icon)$/
const DESC_CLASS = /(^|[\s'"`])(text-caption|text-footnote|text-fg-secondary|text-fg-muted)(?=[\s'"`]|$)/
const GAP_TOKEN = /(^|[\s'"`:])(mt|gap|gap-y|pt)-\[var\(--item-gap-label-desc-(reading|scanning)(-lg)?\)\]/
const EXEMPT = /@item-gap-exempt:\s*(?!\*\/)\S/ // 冒號後要有理由(緊接註解結尾 = 沒寫)
const STACK_TAG = /^(div|span|p|li)$/

const isEl = (n) => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)
const tagOf = (n) => (ts.isJsxElement(n) ? n.openingElement.tagName.getText() : ts.isJsxSelfClosingElement(n) ? n.tagName.getText() : '')
function classOf(n) {
  const attrs = ts.isJsxElement(n) ? n.openingElement.attributes : ts.isJsxSelfClosingElement(n) ? n.attributes : null
  for (const a of attrs?.properties ?? []) if (ts.isJsxAttribute(a) && a.name.getText() === 'className' && a.initializer) return a.initializer.getText()
  return ''
}
// `{cond && <span/>}` / `{a ? <x/> : <y/>}` / `(<x/>)` → 裡面那個 JSX 元素
function unwrap(n) {
  if (!n) return null
  if (isEl(n)) return n
  if (ts.isJsxExpression(n) || ts.isParenthesizedExpression(n)) return unwrap(n.expression)
  if (ts.isBinaryExpression(n)) return unwrap(n.right)
  if (ts.isConditionalExpression(n)) return unwrap(n.whenTrue) ?? unwrap(n.whenFalse)
  return null
}
const childEls = (n) => (ts.isJsxElement(n) || ts.isJsxFragment(n) ? n.children.map(unwrap).filter(Boolean) : [])
// 前綴 = 元件本身,或只包著一個前綴的外層(`<span className="shrink-0"><Avatar/></span>`);包著一整段內容的區塊不算(說明頁的上一節有 CircularProgress 不是前綴)
const isPrefix = (n) => {
  if (PREFIX_TAG.test(tagOf(n))) return true
  const kids = childEls(n)
  return kids.length === 1 && isPrefix(kids[0])
}

function isTwoLineStack(n) {
  if (!ts.isJsxElement(n)) return null
  const tag = tagOf(n), cls = classOf(n)
  const kids = childEls(n)
  if (kids.length < 2) return null
  const flexCol = /\bflex-col\b/.test(cls)
  const blockStack = tag === 'div' && !/\b(flex|inline-flex|grid|inline-grid)\b/.test(cls) && kids.filter((k) => /^(div|p)$/.test(tagOf(k))).length >= 2
  if (!(flexCol || blockStack) || !(STACK_TAG.test(tag) || flexCol)) return null
  const [first, ...rest] = kids
  if (isPrefix(first) || DESC_CLASS.test(classOf(first))) return null
  const desc = rest.find((k) => DESC_CLASS.test(classOf(k)))
  return desc ? { desc } : null
}
// 同一層排在它前面的兄弟裡有前綴,或它在 <DataTableCellContent> 裡
function inRowContext(n) {
  let child = n, holder = n.parent
  while (holder && !ts.isJsxElement(holder) && !ts.isJsxFragment(holder)) { child = holder; holder = holder.parent }
  if (holder) {
    for (const sib of childEls(holder)) {
      if (sib.pos >= child.pos) break
      if (isPrefix(sib)) return true
    }
  }
  for (let p = n.parent; p; p = p.parent) if (ts.isJsxElement(p) && tagOf(p) === 'DataTableCellContent') return true
  return false
}

export function checkLabelDescription(src, relPath) {
  if (relPath.includes('patterns/element-anatomy/item-anatomy.tsx')) return []
  if (!/<\w/.test(src)) return []
  const sf = ts.createSourceFile(relPath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const lines = src.split('\n')
  const out = []
  const visit = (n) => {
    const hit = isTwoLineStack(n)
    if (hit && inRowContext(n)) {
      const tokenOk = GAP_TOKEN.test(classOf(n)) || GAP_TOKEN.test(classOf(hit.desc))
      const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line
      const exempt = lines.slice(Math.max(0, line - 3), line + 1).some((l) => EXEMPT.test(l))
      if (!tokenOk && !exempt) {
        out.push({ line: line + 1, reason: `手寫的名字 + 說明兩行字沒用 <ItemContent>、也沒用 --item-gap-label-desc-<mode>[-lg] 間距 token(說明那一行:${classOf(hit.desc) || '(無 className)'})。修:改用 <ItemContent mode=…>,或說明那一行加 mt-[var(--item-gap-label-desc-<mode>)];刻意手寫在上方寫 {/* @item-gap-exempt: <理由>;<指標(檔案路徑 / 待辦編號 / commit)或日期 YYYY-MM-DD> */}(沒有指標也沒有日期會被 exemption-expiry-invariant 擋下;item-anatomy.spec.md「兩種閱讀模式」SSOT 架構)` })
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return out
}

function selftest() {
  const cases = [
    { name: 'Notice 修正後(leading-compact 只在註解)', src: `// 原 leading-compact 已移除\n<div className="text-body"><ItemContent label={t} /></div>`, expect: null },
    { name: 'FileItem 正確(顯式 scanning)', src: `<div className="text-body leading-compact"><ItemContent label={n} mode="scanning" /></div>`, expect: null },
    { name: 'Notice 修正前(leading-compact + 無 mode)= 該抓', src: `<div className="text-body leading-compact"><ItemContent label={t} /></div>`, expect: 'fail' },
    { name: '純 reading consumer(無 leading-compact)', src: `<div className="text-body"><ItemContent label={t} /></div>`, expect: null },
  ]
  let ok = true
  for (const c of cases) {
    const r = checkSource(c.src, 'x.tsx')
    const got = r ? 'fail' : null
    const pass = c.expect === 'fail' ? got === 'fail' : got === null
    console.log(`  ${pass ? '✓' : '✗'} (A) ${c.name}`)
    if (!pass) ok = false
  }
  // (B) 兩面:該紅的都紅、該綠的都綠(錨例 = 0.1.0-beta.162 前 DataTableCellContent 與範例的真寫法)
  const AV = '<ItemAvatar mode="inline" alt="Alan" />'
  const LINE2 = (cls) => `<span className="${cls}">{description}</span>`
  const casesB = [
    { name: '錨例:DataTableCellContent 手寫兩行(頭像 + flex-col、說明 0px)= 該抓', expect: 1,
      src: `<span className="flex">{avatar != null && ${AV}}<span data-table-cell-text="" className="flex min-w-0 flex-col"><span className="truncate">{children}</span>{description != null && ${LINE2('truncate text-caption text-fg-secondary')}}</span></span>` },
    { name: '錨例:格裡的產品提示(在 DataTableCellContent 裡、沒有前綴)= 該抓', expect: 1,
      src: `<DataTableCellContent><span className="flex min-w-0 flex-col"><span className="truncate">{role}</span>{current && <span className="text-caption text-fg-secondary">目前是</span>}</span></DataTableCellContent>` },
    { name: '前綴是 Icon 結尾的元件 + div 疊兩行(Fragment 裡)= 該抓', expect: 1,
      src: `<><FileTypeIcon kind="pdf" /><div><div>Q3 報告.pdf</div><div className="text-caption text-fg-muted">2.4 MB</div></div></>` },
    { name: '硬寫 mt-0.5 也算沒用 token = 該抓', expect: 1,
      src: `<div className="flex gap-2"><Avatar size={24} /><div className="flex flex-col"><span>Alan</span><span className="mt-0.5 text-caption text-fg-secondary">alan@acme.com</span></div></div>` },
    { name: '說明那一行用了間距 token = 過', expect: 0,
      src: `<div className="flex gap-2"><Avatar size={24} /><div className="flex flex-col"><span>Alan</span><span className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">alan@acme.com</span></div></div>` },
    { name: '外層用 gap token = 過', expect: 0,
      src: `<div className="flex gap-2"><ItemPrefix><Avatar /></ItemPrefix><div className="flex flex-col gap-[var(--item-gap-label-desc-reading)]"><span>Alan</span><span className="text-fg-secondary">訊息</span></div></div>` },
    { name: '用 ItemContent = 過', expect: 0,
      src: `<div className="flex gap-2">${AV}<ItemContent mode="scanning" label="Alan" description="alan@acme.com" /></div>` },
    { name: '上方寫 @item-gap-exempt: 理由 = 過', expect: 0,
      src: `<div className="flex gap-2"><Avatar size={24} />\n{/* @item-gap-exempt: 對照組 */}\n<div className="flex flex-col"><span>Alan</span><span className="text-caption text-fg-secondary">alan@acme.com</span></div></div>` },
    { name: '@item-gap-exempt: 沒寫理由 = 該抓', expect: 1,
      src: `<div className="flex gap-2"><Avatar size={24} />\n{/* @item-gap-exempt: */}\n<div className="flex flex-col"><span>Alan</span><span className="text-caption text-fg-secondary">alan@acme.com</span></div></div>` },
    { name: '卡片標頭(前面沒有前綴、不在格裡)不在範圍', expect: 0,
      src: `<div className="flex flex-col"><h1 className="text-h4">行動 App 改版</h1><p className="text-body text-fg-secondary">12 項工作</p></div>` },
    { name: '說明圖標註(第一個子元素就是頭像)不在範圍', expect: 0,
      src: `<div className="flex gap-4"><Avatar size={40} /><div className="flex flex-col items-center"><Avatar size={32} /><span className="text-caption text-fg-muted">square</span></div></div>` },
    { name: '前綴排在後面(兩行在前)不算列的內容', expect: 0,
      src: `<div className="flex gap-2"><div className="flex flex-col"><span>Alan</span><span className="text-caption text-fg-secondary">x</span></div><Avatar /></div>` },
    { name: '說明頁:上一節的區塊裡有 CircularProgress,下一節「標題 + 表 + 註腳」不是列', expect: 0,
      src: `<div><div><H3>Anatomy</H3><div className="flex gap-3"><CircularProgress /><span className="text-caption">x</span></div></div><div><H3>Props</H3><div className="overflow-x-auto"><table /></div><p className="text-footnote text-fg-muted mt-3">註</p></div></div>` },
    { name: '只包著一個頭像的外層也是前綴 = 該抓', expect: 1,
      src: `<div className="flex gap-2"><span className="shrink-0"><Avatar size={24} /></span><div className="flex flex-col"><span>Alan</span><span className="text-caption text-fg-secondary">alan@acme.com</span></div></div>` },
    { name: '註解裡的寫法不算', expect: 0,
      src: `<div className="flex gap-2"><Avatar />{/* <div className="flex flex-col"><span>a</span><span className="text-caption">b</span></div> */}</div>` },
  ]
  for (const c of casesB) {
    const got = checkLabelDescription(c.src, 'x.tsx').length
    const pass = got === c.expect
    console.log(`  ${pass ? '✓' : '✗'} (B) ${c.name}(抓到 ${got} 處,期望 ${c.expect})`)
    if (!pass) ok = false
  }
  return ok
}

if (process.argv.includes('--selftest')) {
  console.log('item-content-leading-coherence selftest:')
  process.exit(selftest() ? 0 : 1)
}

const allTsx = globSync('packages/design-system/src/**/*.tsx', { cwd: ROOT }).sort()
const files = allTsx.filter((f) => !f.endsWith('.stories.tsx'))
const violations = []
for (const rel of files) {
  const r = checkSource(readFileSync(path.join(ROOT, rel), 'utf8'), rel)
  if (r) violations.push(`  - ${rel}: ${r}`)
}
// (B) 範圍含範例與夾具(錨例的同族有一半在範例裡)
const violationsB = []
for (const rel of allTsx) {
  for (const v of checkLabelDescription(readFileSync(path.join(ROOT, rel), 'utf8'), rel)) violationsB.push(`  - ${rel}:${v.line} ${v.reason}`)
}
// 儀器:母體至少要有 ItemContent 的定義源與 DataTableCellContent(glob 走錯根目錄 = 0 檔,不讀成通過)
if (!allTsx.some((f) => f.endsWith('item-anatomy.tsx')) || !allTsx.some((f) => f.endsWith('DataTable/data-table.tsx'))) {
  console.error(`❌ 儀器失效:packages/design-system/src 下讀到 ${allTsx.length} 個 .tsx,找不到 item-anatomy.tsx / DataTable/data-table.tsx`)
  process.exit(1)
}
if (violations.length) {
  console.error('❌ (A) ItemContent leading-coherence 偏移:')
  console.error(violations.join('\n'))
}
if (violationsB.length) {
  console.error('❌ (B) 手寫的名字 + 說明兩行字(BL-409):')
  console.error(violationsB.join('\n'))
}
if (violations.length || violationsB.length) process.exit(1)
console.log(`✓ ItemContent leading-coherence:(A) ${files.length} 檔,0 個 reading-gap+compact-行高 off-grid 偏移;(B) ${allTsx.length} 檔(含範例),0 處手寫的名字 + 說明兩行字`)
