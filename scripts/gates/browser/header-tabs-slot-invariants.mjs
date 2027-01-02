#!/usr/bin/env node
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Rule W2 「左右內距由頁首給(各一份 `var(--layout-space-loose)`,見下方「實作機制」),產品不自己在 TabsList 加。」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Rule W2 「**捲動區撐到邊、兩端內距放進捲動內容**」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#焦點框不壓字 「menu 模式的捲動區左邊撐到容器邊」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#焦點框不壓字 「右邊撐到 ⌄ / 尾端插槽的左緣」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「分頁露出一半,action 也露出一半,露出來的部分點得到」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「分頁被推開就跟著走(別的分頁變寬、增減、換順序,或間距跟著密度換,BL-1307)」
// @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#Hook re-export 「容器或內容的寬變了就重算」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#尾端插槽 「與最後一個分頁的字相距 `--layout-space-loose`(md 16 / lg 24,同分頁之間的字距)」
// @implements packages/design-system/src/components/Tabs/tabs.spec.md#尾端插槽 「menu 模式那一份 loose 放在捲動內容尾端、捲動區撐到鈕的左緣」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Rule W3 「整列含底線也是這個高:分頁蓋住底線那 1px,跟旁邊的外框標頭同高、底線同一條線(BL-1450)」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#3. Vertical rhythm 「**B 家族**:`h-[var(--chrome-header-height)]`(md=48px / lg=56px)+ `items-center`;**總高含 1px 底線**(相鄰頁首 / Sidebar 頂列的底線因此在同一條線上),底線佔掉的 1px 由上方 `pt-px` 抵回 —— 置中的那一格 = 總高 − 2(md 46 / lg 54,偶數),控制項中線離頁首頂 = 總高 ÷ 2,跟 `tabsSlot` 模式第一列同一條線,偶數高的控制項落在整數像素(md 28px 的鈕上緣 = 10;BL-634)」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Layer 3 — Primitive consumption(元件現況) 「**`leadingRail` 左格 —— 右邊線跟鈕同高,不撐滿頁首**」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Layer 3 — Primitive consumption(元件現況) 「左格高 = 鈕高(md 28 / lg 32)、中線 = 總高 ÷ 2」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Layer 3 — Primitive consumption(元件現況) 「右邊線只有這一段,不碰頁首頂、也不碰底線;左右位置跟側欄收合後的右邊線同一條垂直線,展開與收合都一樣」
// @implements packages/design-system/src/components/AppShell/app-shell.spec.md#API skeleton 「右側整組 + 3 × loose ≤ widthRange.min 時,面板在 widthRange 裡任一寬,右側整組都不被擠出面板、× 右邊留標頭內距 loose」
// Header tabsSlot W2 invariants test — 守 header-canonical.spec.md Rule W1/W2 的 render-level 契約
// (契約實體 = chrome-header.tsx HEADER_TABS_SLOT_WRAPPER_CLASS `[&_[data-tabs-inset]]:px-[...]`
//  + tabs.tsx 在要吃內距的那一層標 data-tabs-inset(TABS_INSET_ATTR;2026-11-29 v5,之前注入在 data-slot="tabs-list")):
//   (W2-a) 注入對象 computed paddingLeft/paddingRight === 解析後 var(--layout-space-loose);
//          注入對象在對的那一層:none = tablist 本身;scroll / menu = 捲動區外面那一列(tablist 本身左 0 內距;
//          menu 有 ⌄ 時 tablist 尾端 = loose − 焦點框位置,那是字到 ⌄ 的 loose 搬進捲動內容,不是 header 的內距 —— 2026-12-17 v6 BL-632)
//   (W2-溢出 v6) menu 模式捲動區撐到邊:捲動區外框左緣 = header 左緣、⌄ 左緣 = 捲動區外框右緣(對照組 G 捲動區退回修前必紅)
//   (W2-溢出)(2026-11-29)溢出模式在頁首裡的幾何 = 獨立使用的幾何(tabs.spec.md「TabsList 容器寬度」「尾端插槽」):
//          捲動區內容框左右緣 = header 邊往內 loose(menu 的右緣看 ⌄:⌄ 右緣 = header 右緣 − loose、⌄ 左緣 − 捲動區 = loose);
//          捲到底:最後一個分頁的字右緣 → menu 到 ⌄ 左緣 = loose、scroll 到 header 右緣 = loose;捲回開頭:第一個字左緣 = header 左緣 + loose;
//          標準密度與寬鬆密度(globals=density:lg,loose = 24)各量一次。修前實量(menu,md):⌄ 右緣 = header 右緣、捲動容器比 header 左緣
//          還外面 4px、最後一個字到 ⌄ 32(兩份 loose)。對照組 D(--selftest):把內距搬回 tablist(= 修前)→ 兩則都必須紅。
//   (W2-b) 解析後 --layout-space-loose === '16px'(md 預設 density;把「token 鏈斷」跟
//          「density 環境漂移」分開報錯)
//   (W2-c) 第一個 [role=tab] rect.left − header rect.left === 16 ± 0.5px(M32 pixel-quantified:
//          視覺意圖 = triggers 對齊 header content row,與實作 selector 機制無關)
//   (W1)   分頁列底線連成整條、右端達 header 邊緣(tabs.spec.md「TabsList 容器寬度」),**以像素判定**(2026-11-17):
//          W1-連續 —— 在 tablist 底邊那一列(分隔線所在的像素列)沿 header 全寬截 1px 高的圖,逐點不能是背景色;
//                    「背景」= 同一個 x 往下兩列(header 底下的留白);「是線」= 與背景的差 ≥ 灰線本身對背景差的一半
//                    (灰線本身 = 在同一塊背景上放一個 bg-divider 探針實拍;選中底線的主色差更大,也算有線)。
//                    紅的時候印出斷開的 x 範圍(頁面座標 + 相對 header 左緣)。
//          W1-選中底線 —— 選中 tab 正中那一行,分隔線那一列與它上面一列必須同色且都是強對比:選中的 2px 主色底線
//                    沒有被灰線蓋掉下半(灰線疊在主色上 = 下半變暗 9%,這一條會紅)。前提:選中 tab 不在遮罩範圍內
//                    (有遮罩的那一側,離捲動容器邊緣 ≥ 箭頭最寬 32(lg;md 28)+ 淡出 16 = 48px),否則記儀器失效,不判產品。
//          W1-寬(輔助,保留原本的寬度量測):none 量 tablist、scroll / menu 量灰線那一列與灰線本身 = header 寬
//          (2026-11-29 前 scroll 量捲動容器 —— 內距搬到捲動區外面後捲動容器本來就比 header 窄兩份 loose)。
//          **這一條是代理量**:2026-11-17 前 W1 只有它,溢出模式的灰線被淡出遮罩吃掉(scroll 右箭頭底下沒有線、
//          menu 捲動區右端淡掉後才接上 ⌄ 的線)時寬度全對 → 一直綠。判定以 W1-連續 / W1-選中底線的像素為準。
//
// 對照組(`--selftest`;只跑對照,不跑正常量測,正常量測是不帶旗標的那一趟):
//   A「灰線畫回遮罩內」—— 注入 CSS 把 [data-tabs-baseline] 藏起來、把灰線顏色還給捲動容器裡的 TabsList border
//     (= 修法前的根因:線畫在帶 mask-image 的捲動容器裡)→ scroll / menu 兩則的 W1-連續都必須變紅(印出斷開範圍)。
//   B「灰線蓋到選中底線上」—— 注入 CSS 把 [data-tabs-baseline] 的 z-index 拉高 → scroll / menu 兩則的 W1-選中底線都必須變紅。
//   W3「清空 overlay」(見 W3 段)→ W3-a / W3-b 都必須變紅;「觀察者收不到鄰居的變化」(BL-1307 修前)→ W3-跟著移動 每一條都必須變紅;「尺寸只看內容寬」→ 只有「前一個分頁多了自己的小鈕」變紅;「在外層視窗外把小鈕拿掉」(BL-1319 修前)→ W3-外層裁切 三條都必須變紅。
//   W4 尾端插槽(2026-11-29;見 W4 段):E1 距離 / E2 順序 / E3 灰線 / E4 溢出回報 各自必須變紅。
//   D「內距搬回 tablist」(2026-11-29;見 W2-溢出 段)→ scroll / menu 兩則的 W2-溢出 都必須變紅。
//   任一組沒有如期變紅 = 那一段的綠燈不算證據,exit 1。
// (W4)尾端插槽 endContent 與 ⌄ 同距離 / 尺寸 / 右留白、灰線延伸到它底下、overflowing 與幾何一致、[插槽][⌄](tabs.spec.md「尾端插槽」)。
// (H)2026-12-17 BL-634:頁首框高 = token 含底線(H3)、框裡控制項中線 = 總高 ÷ 2(H1)、字鈕與圖示鈕的墨水中線差不隨位置變(H2,差分量法);
//   md / lg 各量;對照組 H(--selftest)注入 header{padding-top:0} = 修前 → H1 每個有底線的框紅、H2 兩種密度各至少一對紅(見 H 段)。
//   (H4)leadingRail 左格跟鈕同高、右邊線不碰頁首頂與底線,跟收合後的側欄右邊線同一欄(BL-691);
//   對照組 H4 注入「左格撐滿頁首」→ 兩種密度的 H4-左格、H4-線段都紅;注入「左格多寬 3px」→ H4-同一欄 紅(見 H 段)。
// (X)2026-12-19 BL-710:右側面板窄的時候 × 仍在面板內、右邊留 loose(最窄 240 / 320 × 操作 0–3 顆);
//   對照組 X 注入「標題下限固定 160」→ 窄面板帶操作的四格都紅(見 X 段)。
// (能力等價)2026-12-11 BL-427:header-canonical.spec.md「可裝任意內容的容器:標頭與底部能力等價」能力表 ↔ Sheet / Dialog / AppShellAside 的型別逐格對
//   (不需要 Storybook,最先跑;`--parity-only` 只跑這段),右側面板的分頁列另在 STORIES 量 W1 / W2(分頁列必須在面板自己的標頭裡)。
//
// 病根(2026-07-30 F1):beta.86 inlineAction overlay 包 `<div class="relative">` 把 v3
// direct-child selector `[&>[role=tablist]]` 斷鏈 → px-loose 靜默消失(computed 0px),
// 看原始碼的檢查(ESLint no-undefined-tailwind-utility)抓不到 render 值 → 本 gate 補 render-level 防線。
// 改 HEADER_TABS_SLOT_WRAPPER_CLASS / TabsList overflow DOM 必跑此 script,fail → exit 1 阻 commit。
// Run: `npm run test:header-tabs-slot-invariants` 或 `node scripts/gates/browser/header-tabs-slot-invariants.mjs [--selftest] [--build=<storybook 建置目錄>]`

import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
const { PNG } = createRequire(join(ROOT, 'package.json'))('pngjs')
// `--build=<dir>`(預設 storybook-static):量另一份建置。給對照組用 —— 在建置的複本上注入違規,不必動工作樹的 storybook-static。
const STATIC = resolve(ROOT, process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length) ?? 'storybook-static')

// ── 能力等價(2026-12-11,BL-427;header-canonical.spec.md「可裝任意內容的容器:標頭與底部能力等價」)─────────────
// 不需要 Storybook,在建置檢查之前跑。讀規格的能力表(<!-- container-capability-parity:start/end --> 之間),逐格對元件型別:
//   `元件.prop` → 那個元件(TypeScript 型別檢查器解出來的 props 型別,Omit / extends 都算)上必須真的有這個 prop;
//   `元件`      → 那個元件必須有匯出;
//   `—`         → 那一列最後一欄(不等價的理由)不得空白;
// 另外右側面板的 `tabsSlot` 必須真的轉給標頭的 ChromeHeader(AppShellAside 本體裡的 <ChromeHeader … tabsSlot={tabsSlot}>;
// render-level 由下方 STORIES 的「右側面板」那則量 W1 / W2)。
// 對照組(--selftest):判定表(少 prop / 沒寫理由 / 沒匯出 必紅)+ 真的型別檢查器吃改過的原始碼(拿掉 AppShellAside 的 tabsSlot → 紅、
// 拿掉轉傳 → 紅、原樣 → 綠)。`--parity-only`:只跑這一段(本機不建 Storybook 時用)。
// `--browser-only`:不跑這一段(每天的 Mac / Windows 用:型別在哪台都一樣,那兩台也沒有裝 TypeScript;PR 的 CI 不帶這個旗標,兩半都跑)。
const PARITY_SPEC = join(ROOT, 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md')
const PARITY_FILES = {
  Sheet: 'packages/design-system/src/components/Sheet/sheet.tsx',
  Dialog: 'packages/design-system/src/components/Dialog/dialog.tsx',
  AppShellAside: 'packages/design-system/src/components/AppShell/app-shell.tsx',
}
const PARITY_COLUMNS = ['Sheet', 'Dialog', 'AppShellAside']

/** 規格能力表 → [{ capability, cells: { Sheet, Dialog, AppShellAside }, reason }] */
function parseParityTable(md) {
  const m = md.match(/<!-- container-capability-parity:start -->([\s\S]*?)<!-- container-capability-parity:end -->/)
  if (!m) return null
  const lines = m[1].split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'))
  const cells = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  const head = cells(lines[0] ?? '')
  if (head.slice(1, 4).join(',') !== PARITY_COLUMNS.join(',')) return { headError: head.join(' | ') }
  return lines.slice(2).map((l) => {
    const c = cells(l)
    return { capability: c[0], cells: { Sheet: c[1], Dialog: c[2], AppShellAside: c[3] }, reason: c[4] ?? '' }
  })
}

/** 一格 → { component, prop } | { none: true } | { error } */
function parseParityCell(cell) {
  if (/^[—-]$/.test(cell)) return { none: true }
  const m = cell.match(/^`([A-Z][A-Za-z]*)(?:\.([a-zA-Z]+))?`$/)
  return m ? { component: m[1], prop: m[2] ?? null } : { error: `看不懂的格「${cell}」(要寫 \`元件\`、\`元件.prop\` 或 —)` }
}

/** 純判定:has(component, prop|null) → boolean;forwarded = 右側面板 tabsSlot 有沒有轉給 ChromeHeader */
function judgeParity(rows, has, forwarded) {
  const bad = []
  if (!rows) return ['INSTRUMENT:規格裡找不到能力表(<!-- container-capability-parity:start/end -->)']
  if (rows.headError) return [`INSTRUMENT:能力表欄名不是 能力 | Sheet | Dialog | AppShellAside | …(讀到「${rows.headError}」)`]
  if (rows.length < 5) return [`INSTRUMENT:能力表只讀到 ${rows.length} 列(下限 5),表或解析壞了`]
  for (const row of rows) {
    let anyNone = false
    for (const col of PARITY_COLUMNS) {
      const c = parseParityCell(row.cells[col] ?? '')
      if (c.error) { bad.push(`「${row.capability}」${col}:${c.error}`); continue }
      if (c.none) { anyNone = true; continue }
      if (!has(c.component, c.prop)) bad.push(`「${row.capability}」${col}:表寫 ${c.component}${c.prop ? '.' + c.prop : ''},元件${c.prop ? '型別上沒有這個 prop' : '沒有匯出'}`)
    }
    if (anyNone && !row.reason.trim()) bad.push(`「${row.capability}」有不等價的格(—),最後一欄沒寫理由`)
  }
  if (!forwarded) bad.push('AppShellAside 有 tabsSlot,但沒有轉給標頭的 ChromeHeader(<ChromeHeader … tabsSlot={tabsSlot}>)')
  return bad
}

/** 右側面板本體裡,標頭的 ChromeHeader 有沒有收到 tabsSlot */
function asideForwardsTabsSlot(src) {
  const start = src.indexOf('const AppShellAside = React.forwardRef')
  const end = src.indexOf('AppShellAside.displayName', start)
  if (start < 0 || end < 0) return false
  return /<ChromeHeader\b[^>]*\btabsSlot=\{tabsSlot\}/.test(src.slice(start, end))
}

/** 用 TypeScript 型別檢查器解三個容器的匯出與 props;overrides = { 檔案路徑: 改過的原始碼 }(對照組用) */
async function loadParityTypes(overrides = {}) {
  const ts = createRequire(join(ROOT, 'package.json'))('typescript')
  const cfgPath = join(ROOT, 'packages/design-system/tsconfig.json')
  const parsed = ts.getParsedCommandLineOfConfigFile(cfgPath, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} })
  if (!parsed) throw new Error('讀不到 packages/design-system/tsconfig.json')
  const abs = Object.fromEntries(Object.entries(overrides).map(([k, v]) => [join(ROOT, k), v]))
  const host = ts.createCompilerHost(parsed.options)
  const readFile = host.readFile.bind(host)
  host.readFile = (f) => (abs[f] ?? readFile(f))
  const getSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (f, lang, onErr, create) => (abs[f] != null ? ts.createSourceFile(f, abs[f], lang, true) : getSourceFile(f, lang, onErr, create))
  const roots = Object.values(PARITY_FILES).map((f) => join(ROOT, f))
  const program = ts.createProgram({ rootNames: roots, options: { ...parsed.options, noEmit: true }, host })
  const checker = program.getTypeChecker()
  const exportsBy = {}
  for (const f of roots) {
    const sf = program.getSourceFile(f)
    const mod = sf && checker.getSymbolAtLocation(sf)
    if (!mod) throw new Error(`型別檢查器讀不到 ${f}`)
    for (const sym of checker.getExportsOfModule(mod)) exportsBy[sym.getName()] = { sym, sf }
  }
  const has = (component, prop) => {
    const e = exportsBy[component]
    if (!e) return false
    if (!prop) return true
    const sym = e.sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(e.sym) : e.sym
    const type = checker.getTypeOfSymbolAtLocation(sym, e.sf)
    for (const sig of type.getCallSignatures()) {
      const p = sig.getParameters()[0]
      if (p && checker.getTypeOfSymbolAtLocation(p, e.sf).getProperty(prop)) return true
    }
    return false
  }
  return { has, asideSrc: overrides[PARITY_FILES.AppShellAside] ?? (await import('node:fs')).readFileSync(join(ROOT, PARITY_FILES.AppShellAside), 'utf8') }
}

async function runParity({ selftest }) {
  const { readFileSync } = await import('node:fs')
  const rows = parseParityTable(readFileSync(PARITY_SPEC, 'utf8'))
  const real = await loadParityTypes()
  const bad = judgeParity(rows, real.has, asideForwardsTabsSlot(real.asideSrc))
  if (!selftest) {
    if (bad.length) { console.log(`✗ 能力等價(header-canonical.spec.md 能力表 ↔ 元件型別):\n  ${bad.join('\n  ')}`); return false }
    console.log(`✓ 能力等價:能力表 ${rows.length} 列 × 3 個容器逐格對過型別;右側面板 tabsSlot 有轉給標頭`)
    return true
  }
  // 對照組:每一組都必須如期變紅(原樣必須綠,否則下面的紅不算證據)
  const missing = []
  if (bad.length) missing.push(`原樣就紅了(對照組無效):${bad.join(';')}`)
  const fake = (drop) => (c, p) => !(c === drop.c && p === drop.p) && real.has(c, p)
  const T = [
    ['表寫 AppShellAside.tabsSlot、型別沒有', judgeParity(rows, fake({ c: 'AppShellAside', p: 'tabsSlot' }), true)],
    ['表寫 SheetHeader.actions、型別沒有', judgeParity(rows, fake({ c: 'SheetHeader', p: 'actions' }), true)],
    ['表寫 DialogFooter、沒有匯出', judgeParity(rows, fake({ c: 'DialogFooter', p: null }), true)],
    ['有 — 卻沒寫理由', judgeParity(rows.map((r) => (r.cells.AppShellAside === '—' ? { ...r, reason: '' } : r)), real.has, true)],
    ['能力表不見了', judgeParity(null, real.has, true)],
  ]
  for (const [name, r] of T) { if (r.length === 0) missing.push(`判定表「${name}」該紅沒紅`); else console.log(`✓ selftest 能力等價「${name}」→ 紅(${r[0]})`) }
  // 真的型別檢查器吃改過的原始碼
  const src = real.asideSrc
  const noProp = src.replace(/\n\s*tabsSlot\?: React\.ReactNode\n/, '\n')
  const noForward = src.replace('<ChromeHeader tabsSlot={tabsSlot}>', '<ChromeHeader>')
  if (noProp === src || noForward === src) missing.push('INSTRUMENT:對照組改不到 app-shell.tsx(原始碼形狀變了,對照組要跟著改)')
  else {
    const t1 = await loadParityTypes({ [PARITY_FILES.AppShellAside]: noProp })
    const r1 = judgeParity(rows, t1.has, asideForwardsTabsSlot(noProp))
    if (!r1.some((b) => b.includes('AppShellAside.tabsSlot'))) missing.push('拿掉 AppShellAside 的 tabsSlot prop 該紅沒紅'); else console.log('✓ selftest 能力等價「型別檢查器:拿掉 AppShellAside 的 tabsSlot」→ 紅')
    const r2 = judgeParity(rows, real.has, asideForwardsTabsSlot(noForward))
    if (!r2.some((b) => b.includes('沒有轉給標頭'))) missing.push('拿掉 tabsSlot 轉傳該紅沒紅'); else console.log('✓ selftest 能力等價「拿掉 tabsSlot 轉給 ChromeHeader」→ 紅')
  }
  if (missing.length) { console.log(`✗ selftest 能力等價:\n  ${missing.join('\n  ')}`); return false }
  return true
}
const BROWSER_ONLY = process.argv.includes('--browser-only')
if (BROWSER_ONLY) console.log('⏭  能力等價(規格表 ↔ 元件型別)這一趟不跑(--browser-only):PR 的 CI 每次都跑')
const PARITY_OK = BROWSER_ONLY || (await runParity({ selftest: process.argv.includes('--selftest') }))
if (process.argv.includes('--parity-only')) process.exit(PARITY_OK ? 0 : 1)

// 沒有建置 → MISSING-BUILD(缺前置,不是產品裁決;lib/launch-browser.mjs 的共用標記與退出碼)
requireStorybookBuild(join(STATIC, 'iframe.html'))

// ── Stale-build guard(idiom = storybook-smoke-test.mjs 2026-07-05 自抓包 codify)──────────
// 本 script 驗的是 storybook-static/ 靜態 build — 若 build 早於 src 最新改動,整輪量測 =
// 驗舊碼的假綠燈。Guard:storybook-static/iframe.html mtime 必 >= src 最新 tsx/ts/css mtime,
// 否則 fail-loud(fail-closed)。純 Node 實作零 shell。
{
  const { readdirSync: rd, statSync: st } = await import('node:fs')
  const staticMtime = st(join(STATIC, 'iframe.html')).mtimeMs
  const stale = []
  const walk = (dir) => {
    for (const e of rd(dir, { withFileTypes: true })) {
      if (stale.length >= 5) return
      const p = join(dir, e.name)
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'dist') walk(p) }
      else if (/\.(tsx|ts|css)$/.test(e.name) && st(p).mtimeMs > staticMtime) stale.push(p)
    }
  }
  for (const root of [join(ROOT, 'packages/design-system/src'), join(ROOT, 'src')]) {
    if (existsSync(root)) walk(root)
  }
  if (stale.length) {
    console.error('✗ storybook-static/ 比 src 舊(stale build = 假綠燈)。先跑 `npm run build-storybook` 再量測。')
    console.error('  比 build 新的檔案(前 5):')
    for (const p of stale) console.error('  ' + p.replace(ROOT + '/', ''))
    console.error(`  build mtime: ${new Date(staticMtime).toISOString()}`)
    process.exit(1)
  }
}

// 供檔:從本次獨佔的建置快照(lib/a11y-static-server.mjs,2026-09-25 起;全部瀏覽器閘同一支)。
// 原本是 sandboxed-verify-browser(0.1.0-beta.167 已沒有任何 import、整支退場)的 serveStaticDir:讀**活的** storybook-static、固定 7501 埠 ——
// 別人同時 build-storybook 清空目錄就全部 404(2026-09-24 data-table 閘踩過),而且沒有 404 帳本可以印。
//
// 啟動:lib/launch-browser.mjs 的 launchBrowserOrSkip(2026-09-25 收斂,M17)。原本這支自己走另一條路 ——
// `resolveProvisionedPlaywrightRuntime` 把 PLAYWRIGHT_BROWSERS_PATH 釘到 lockfile 對應的瀏覽器,再經 sandboxed-verify-browser
//(已退場)的 launchVerifyBrowser(先試多程序、失敗再退 `--single-process --no-zygote`)。逐項查過,**本閘不需要那條特殊路徑**:
//   - 量的是 computed padding 字串、token 解析值與 getBoundingClientRect 的 16±0.5px 幾何,不依賴任何 Chromium 版本特有的
//     字型光柵 / 截圖像素(那才是「必須釘死瀏覽器版本」的理由);
//   - 版本本來就釘著:playwright-core 只會去找 browsers.json 裡那一個 revision(本機 / CI 都是 chromium-1217),找不到就啟動失敗;
//     「瀏覽器裝在 repo 的 node_modules(PLAYWRIGHT_BROWSERS_PATH=0)」的 lane(focus-deep-gates 等)在 job 層就設好這個環境變數,
//     gate-meta 與 harness runner 也各自替子行程設好(disposable-repository-snapshot / harness-runner),不需要閘自己再解析一次;
//   - 同一個 CI job(ci.yml verify-browser-field-dialog-steps,2026-10-14 自 verify-browser-interaction 拆出;`npx playwright install chromium` 裝在預設快取)裡其他瀏覽器閘都是
//     launchBrowser 啟動,只有這支例外 = 平行實作(M17)。
// 起不了:一般環境 SKIPPED-ENV exit 0;CI 的瀏覽器 job(GOVERNANCE_BROWSER_REQUIRED=1)BROWSER-REQUIRED exit 1,不准略過。
// 原本起不了是未攔截例外(exit 1、沒有標記),runtime 解析失敗還是一句與瀏覽器無關的 throw —— 兩者都不在共用政策裡。
const served = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const browser = await launchBrowserOrSkip({}, {
  cleanup: () => served.stop(),
  hint: '請於可開瀏覽器的環境執行 npm run test:header-tabs-slot-invariants 補驗。',
})
console.log('ℹ transport=snapshot-http-server launch=launchBrowser(lib/launch-browser.mjs)')
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })

const failures = []
const passes = []
/** 儀器失效(story 沒渲染完成 / 缺檔 / 等不到 tablist):沒量到,不是產品裁決 —— 但一律 exit 1,不算通過也不准略過 */
const instrumentFailures = []

function record(invariant, label, pass, detail = '') {
  if (pass) passes.push(`✓ ${invariant} | ${label}`)
  else failures.push(`✗ ${invariant} | ${label} | ${detail}`)
}

/**
 * 開一則 story 並證明它真的渲染完成(lib/launch-browser.mjs 的 openStory,全部瀏覽器閘共用)。
 * 原本是 networkidle + 等 tablist 15 秒 + 固定睡 400/500ms:缺 story 檔時只記一條「tablist 未出現」,
 * 說不出是哪個檔 404,也分不出是元件壞了還是儀器沒拿到檔。
 * 現在:Storybook 回報渲染完成 → tablist(量測前提)出現 → beforeSettle → 連續 10 影格靜止才量。
 * 等不到 → 記成儀器失效(點名 story、附 Storybook 錯誤原文與 404),回 false,該段不量。
 */
// 中文字型前提(BL-276,2026-12-06):溢出模式的兩則要真的溢出,靠的是分頁字用真的中文字型排(每字約 1em)。
// 2026-11-17 CI 807f32a8 當時 runner 沒有中文字型,分頁字變成窄的缺字方塊,418px 的 header 塞得下全部分頁 → 沒有溢出、沒有遮罩,
// 「內容溢出 + 遮罩已掛上」等 10 秒等不到;那時這支閘自己把 header 收窄到分頁總寬的 60%(forceOverflow)。
// 現在 CI 裝了寫死版本的中文字型(scripts/gates/static/ci-install-cjk-font.mjs),收窄拿掉,改成量之前呼叫共用的 probeCjkFont 確認前提
// (scripts/lib/cjk-font-probe.mjs);前提不成立 = 儀器失效,不在這支閘裡自己補。
async function cjkFontPrecondition() {
  if (!(await loadStory(STORIES[0].id, `${STORIES[0].label}〔中文字型前提〕`))) return
  const r = await probeCjkFont(page, { within: '[data-slot="tabs-list"] [role="tab"]' })
  if (r.ok) console.log(`ℹ ${describeCjkFont(r)}`)
  else instrumentFailures.push(`✗ 中文字型前提 | ${r.instrument}`)
}

async function loadStory(id, label, { beforeSettle = null, query = '', waitFor = '[data-slot="tabs-list"]' } = {}) {
  try {
    await openStory(page, `${served.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${query}`, {
      waitFor, settleFrames: 10, beforeSettle, notFound: served.notFound,
    })
    return true
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFailures.push(`✗ ${label} | ${error.message}`)
    return false
  }
}

// tabsSlot story(三則 header-anatomy × overflow 模式 + 右側面板一則;story ID = export name;改 export 名 = 此處同步改,
// story 載入失敗 → 儀器失效(exit 1),禁 silent skip 假綠)
const STORIES = [
  { id: 'design-system-patterns-header-anatomy--with-tabs', mode: 'none', label: 'tabsSlot×none' },
  { id: 'design-system-patterns-header-anatomy--with-tabs-overflow-scroll', mode: 'scroll', label: 'tabsSlot×scroll' },
  { id: 'design-system-patterns-header-anatomy--with-tabs-overflow-menu', mode: 'menu', label: 'tabsSlot×menu' },
  // 右側面板標頭分頁(2026-12-11,BL-427):AppShellAside 的 tabsSlot 轉給標頭的 ChromeHeader。header = 量哪一個標頭(頁面上還有頁首、側欄標頭),
  // 分頁列必須在**這個**標頭裡 —— 沒轉傳時分頁列不在面板標頭裡 → 量不到,記成 LOAD 紅(不是略過)
  { id: 'design-system-components-appshell-展示--aside-header-tabs', mode: 'none', label: 'AppShellAside tabsSlot×none', header: 'aside[data-app-shell-panel="right"] header' },
]

const fmt = (v) => (v == null ? 'null' : typeof v === 'number' ? v.toFixed(2) : String(v))
/** `--selftest`:只跑對照組(檔頭 A / B + W3),每一組都必須如期變紅;正常量測是不帶旗標的那一趟 */
const SELFTEST = process.argv.includes('--selftest')

/** W3-跟著移動 的對照組:網址帶哪一個,那一次載入就套哪一種(見 W3 段) */
const W3_CONTROLS = { DEAF: 'tabs-row-deaf', CONTENT_BOX: 'tabs-content-box' }

/** W2 + W1-寬(輔助)+ 結構檢查。story 已由呼叫端載入。 */
async function measureLayout(story) {
  const d = await page.evaluate((headerSel) => {
    const header = document.querySelector(headerSel ?? 'header')
    const tl = headerSel ? header?.querySelector('[data-slot="tabs-list"]') : document.querySelector('[data-slot="tabs-list"]')
    if (!header || !tl) return { error: `${headerSel ?? 'header'} 或${headerSel ? '它裡面的' : ''} [data-slot=tabs-list] 不存在` }
    const cs = getComputedStyle(tl)
    const hr = header.getBoundingClientRect()
    const tr = tl.getBoundingClientRect()
    const firstTab = tl.querySelector('[role="tab"]')
    // W2-c 量第一個分頁的**內容**(第一個子元素 / 字)左緣,不量分頁盒子:2026-11-27 起分頁左右各有一個焦點框的位置、
    // 第一個分頁往外借回同一個寬度(tabs.tsx TABS_FOCUS_ROOM_PX),盒子左緣本來就在內容左邊 4px;要保證的是「字對齊 header 內容列」
    const firstTabContent = firstTab?.firstElementChild ?? null
    // scroll container = tablist 直接 parent 且 overflow-x auto/scroll(scroll/menu 模式才有)
    const parent = tl.parentElement
    const pOverflowX = parent ? getComputedStyle(parent).overflowX : null
    const sc = pOverflowX === 'auto' || pOverflowX === 'scroll' ? parent : null
    // 注入對象(2026-11-29 v5):tabs.tsx 在要吃容器內距的那一層標 data-tabs-inset —— none = tablist、溢出模式 = 捲動區外面那一列
    const inset = header.querySelector('[data-tabs-inset]')
    const ics = inset ? getComputedStyle(inset) : null
    // 灰線那一列(溢出模式):TabsOverflowBaseline 與它的父層
    const baseline = header.querySelector('[data-tabs-baseline]')
    const br = baseline ? baseline.getBoundingClientRect() : null
    const rowr = baseline?.parentElement ? baseline.parentElement.getBoundingClientRect() : null
    return {
      paddingLeft: ics ? ics.paddingLeft : '',
      paddingRight: ics ? ics.paddingRight : '',
      tablistPaddingLeft: cs.paddingLeft, tablistPaddingRight: cs.paddingRight,
      tablistLoose: parseFloat(cs.getPropertyValue('--layout-space-loose')), tablistFocusRoom: parseFloat(cs.getPropertyValue('--tab-focus-room')),
      menuShown: !!header.querySelector('button[aria-haspopup]'),
      insetIsTablist: inset === tl,
      insetOutsideScroller: !!(sc && inset && inset !== sc && inset.contains(sc)),
      resolvedLoose: cs.getPropertyValue('--layout-space-loose').trim(),
      headerLeft: hr.left, headerWidth: hr.width,
      tablistWidth: tr.width,
      firstTabLeft: firstTabContent ? firstTabContent.getBoundingClientRect().left : null,
      hasScrollContainer: !!sc,
      rowWidth: rowr ? rowr.width : null,
      baselineLeft: br ? br.left : null, baselineWidth: br ? br.width : null,
    }
  }, story.header ?? null)
  if (d.error) {
    record('LOAD', `${story.label} story 量測(${story.id})`, false, d.error)
    return
  }

  // (W2-a) computed padding = 解析後 token(token 鏈通不通)
  record('W2-a', `${story.label} 注入對象 [data-tabs-inset] paddingLeft = resolved var(--layout-space-loose)`,
    d.paddingLeft === d.resolvedLoose && d.paddingLeft !== '',
    `paddingLeft ${fmt(d.paddingLeft)} vs resolved '${fmt(d.resolvedLoose)}'(空 = 找不到 [data-tabs-inset];0px/不等 = wrapper 契約斷鏈)`)
  record('W2-a', `${story.label} 注入對象 [data-tabs-inset] paddingRight = resolved var(--layout-space-loose)`,
    d.paddingRight === d.resolvedLoose && d.paddingRight !== '',
    `paddingRight ${fmt(d.paddingRight)} vs resolved '${fmt(d.resolvedLoose)}'`)
  // 注入對象在對的那一層:none = tablist(灰線是它的 border);溢出模式 = 捲動區外面(tablist 自己 0 內距,否則內距跟著內容捲走、兩份疊加)
  if (story.mode === 'none') {
    record('W2-a', `${story.label} 注入對象 = tablist 本身`, d.insetIsTablist, '[data-tabs-inset] 不是 tablist')
  } else {
    // menu 模式後面接著 ⌄ 時,tablist 尾端那一份 = 字到 ⌄ 的 loose 扣掉 ⌄ 左邊的焦點框位置(BL-632 捲動區撐到 ⌄,不是 header 的內距)
    const wantRight = story.mode === 'menu' && d.menuShown ? d.tablistLoose - d.tablistFocusRoom : 0
    record('W2-a', `${story.label} 注入對象在捲動區外面、tablist 自己左 0 內距、右 = ${story.mode === 'menu' ? '(有 ⌄)loose − 焦點框位置' : '0'}`,
      d.insetOutsideScroller && d.tablistPaddingLeft === '0px' && Math.abs(parseFloat(d.tablistPaddingRight) - wantRight) <= 0.5,
      `在捲動區外=${d.insetOutsideScroller} tablist padding ${fmt(d.tablistPaddingLeft)} / ${fmt(d.tablistPaddingRight)}`)
  }

  // (W2-b) 解析值 = md 預設 16px(density 環境漂移獨立報錯)
  record('W2-b', `${story.label} resolved --layout-space-loose === '16px'(md 預設)`,
    d.resolvedLoose === '16px', `got '${fmt(d.resolvedLoose)}'(density 漂移或 token 改值)`)

  // (W2-c) M32 pixel-quantified:第一個 tab 的內容(字)左緣 − header 左緣 = 16 ± 0.5
  record('W2-c', `${story.label} 第一個 tab 的字左緣 − header 左緣 = 16±0.5px`,
    d.firstTabLeft !== null && Math.abs(d.firstTabLeft - d.headerLeft - 16) <= 0.5,
    `delta ${d.firstTabLeft === null ? 'no [role=tab] 內容' : fmt(d.firstTabLeft - d.headerLeft)}(應 16;0 = px-loose 靜默消失)`)

  // (W1-寬,輔助)全寬 — 量測對象依 overflow 模式(tablist scroll/menu 是 min-w-full 可比容器寬)。
  // 這是代理量(容器寬對,不代表線畫得出來;2026-11-17 前溢出模式的線被遮罩吃掉時它照綠),判定以下方 W1-連續 的像素為準。
  if (story.mode === 'none') {
    record('W1-寬', `${story.label} 結構:none 模式無 scroll container`, !d.hasScrollContainer,
      'tablist parent 是 overflow-x 容器 — story 疑似 render 錯 overflow 模式')
    record('W1-寬', `${story.label} tablist 全寬 = header 寬 ±0.5`,
      Math.abs(d.tablistWidth - d.headerWidth) <= 0.5,
      `tablist ${fmt(d.tablistWidth)} vs header ${fmt(d.headerWidth)}(w-full 注入斷 = border 沒鋪滿)`)
  } else {
    record('W1-寬', `${story.label} 結構:${story.mode} 模式有 scroll container`, d.hasScrollContainer,
      'tablist parent 非 overflow-x 容器 — story 疑似 render 錯 overflow 模式,禁 silent skip')
    // 灰線那一列(含內距、捲動區、箭頭 / ⌄)與灰線本身都跨滿 header;捲動區本身的寬與左緣歸 W2-溢出(它在內距裡面)
    record('W1-寬', `${story.label} 灰線那一列全寬 = header 寬 ±0.5`,
      d.rowWidth !== null && Math.abs(d.rowWidth - d.headerWidth) <= 0.5,
      `row ${fmt(d.rowWidth)} vs header ${fmt(d.headerWidth)}`)
    record('W1-寬', `${story.label} 灰線左緣 = header 左緣、寬 = header 寬 ±0.5`,
      d.baselineLeft !== null && Math.abs(d.baselineLeft - d.headerLeft) <= 0.5 && Math.abs(d.baselineWidth - d.headerWidth) <= 0.5,
      `灰線 left ${fmt(d.baselineLeft)} width ${fmt(d.baselineWidth)} vs header left ${fmt(d.headerLeft)} width ${fmt(d.headerWidth)}`)
  }
}

// ── W2-溢出(2026-11-29):頁首裡溢出模式的內距在捲動區外面,幾何 = 獨立使用 ─────────────────
// 病根:v4 把 header 的 loose 內距注入在 tablist,而溢出模式的 tablist 在捲動區裡面 —— 內距跟著內容捲走、套不到 ⌄。
// 修前實量(md,1280×800,含分頁列 — 溢出 ⌄ 導覽選單):header x 17–435、⌄ 右緣 435(= header 右緣)、捲動容器 x 13–395、
// 最後一個字到 ⌄ 32。量法:先等「溢出 + 遮罩」(同 W1 像素前提),捲到底量最後一個字、捲回開頭量第一個字。
const W2_OVERFLOW_TOL = 0.5

/** 等這一則真的溢出、遮罩掛上(慢機器上遮罩是 React 之後才設的);等不到 = 儀器失效 */
async function waitOverflowReady(label) {
  const ready = await page.waitForFunction(() => {
    const sc = document.querySelector('header [data-slot="tabs-list"]')?.parentElement
    if (!sc) return false
    const cs = getComputedStyle(sc)
    const mask = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage
    return sc.scrollWidth > sc.clientWidth + 1 && !!mask && mask !== 'none'
  }, null, { timeout: 10000 }).then(() => true, () => false)
  if (!ready) instrumentFailures.push(`✗ ${label} | W2-溢出 量測前提:10 秒內沒有等到「內容溢出 + 淡出遮罩已掛上」`)
  return ready
}

/** 把 header 裡的捲動區捲到 `to`('start' | 'end'),等兩個影格 */
async function scrollTabsTo(to) {
  await page.evaluate((to) => {
    const sc = document.querySelector('header [data-slot="tabs-list"]')?.parentElement
    if (sc) sc.scrollLeft = to === 'end' ? sc.scrollWidth : 0
  }, to)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}

/** 量一次(目前的捲動位置):header、捲動區內容框、⌄ / 右箭頭、第一個 / 最後一個分頁的字、解析後的 loose */
function readOverflowGeometry() {
  return page.evaluate(() => {
    const header = document.querySelector('header')
    const tl = header?.querySelector('[data-slot="tabs-list"]')
    const sc = tl?.parentElement
    if (!header || !tl || !sc) return { error: 'header / tablist / 捲動容器不存在' }
    const hr = header.getBoundingClientRect()
    const scr = sc.getBoundingClientRect()
    const scs = getComputedStyle(sc)
    const tabs = [...tl.querySelectorAll('[role="tab"]')]
    const textOf = (t) => t?.lastElementChild?.getBoundingClientRect() ?? null
    const menuBtn = header.querySelector('button[aria-haspopup]')
    const rightArrow = header.querySelector('[data-overflow-arrow="right"] button')
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { left: b.left, right: b.right } }
    return {
      loose: parseFloat(getComputedStyle(tl).getPropertyValue('--layout-space-loose')),
      headerLeft: hr.left, headerRight: hr.right,
      scLeft: scr.left + parseFloat(scs.paddingLeft), scRight: scr.right - parseFloat(scs.paddingRight),
      scBoxLeft: scr.left, scBoxRight: scr.right,
      atStart: sc.scrollLeft <= 0, atEnd: sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 1,
      firstTextLeft: tabs[0]?.firstElementChild?.getBoundingClientRect().left ?? null,
      lastTextRight: textOf(tabs.at(-1))?.right ?? null,
      menuBtn: rect(menuBtn), rightArrow: rect(rightArrow),
    }
  })
}

async function measureOverflowInset(story, tag = '', { expectLoose = 16 } = {}) {
  const L = `${story.label}${tag}`
  const near = (a, b) => a != null && b != null && Math.abs(a - b) <= W2_OVERFLOW_TOL
  if (!(await waitOverflowReady(L))) return
  await scrollTabsTo('start')
  const s = await readOverflowGeometry()
  await scrollTabsTo('end')
  const e = await readOverflowGeometry()
  await scrollTabsTo('start')
  if (s.error || e.error) { instrumentFailures.push(`✗ ${L} | W2-溢出 量測前提:${s.error ?? e.error}`); return }
  if (!s.atStart || !e.atEnd) { instrumentFailures.push(`✗ ${L} | W2-溢出 量測前提:捲不到開頭 / 結尾(atStart=${s.atStart} atEnd=${e.atEnd})`); return }
  const loose = s.loose
  // 密度沒套上(例:lg 那一趟的 globals 沒生效)量的就不是要量的那一格 → 儀器失效,不判產品
  if (loose !== expectLoose) { instrumentFailures.push(`✗ ${L} | W2-溢出 量測前提:--layout-space-loose 解析到 ${loose},這一趟應為 ${expectLoose}`); return }
  // 數字給回報頁(修前 / 修後對照)
  const numbers = `loose=${fmt(loose)} 捲動區外框 ${fmt(s.scBoxLeft - s.headerLeft)}–${fmt(s.headerRight - s.scBoxRight)}、內容框 ${fmt(s.scLeft - s.headerLeft)}–${fmt(s.headerRight - s.scRight)}(離 header 左 / 右)`
    + (e.menuBtn ? `、⌄ 離 header 右 ${fmt(s.headerRight - e.menuBtn.right)}、捲到底最後一個字到 ⌄ ${fmt(e.menuBtn.left - e.lastTextRight)}` : '')
    + (story.mode === 'scroll' ? `、捲到底最後一個字離 header 右 ${fmt(e.headerRight - e.lastTextRight)}${s.rightArrow ? `、右箭頭離 header 右 ${fmt(s.headerRight - s.rightArrow.right)}` : ''}` : '')
    + `、第一個字離 header 左 ${fmt(s.firstTextLeft - s.headerLeft)}`
  console.log(`ℹ W2-溢出 ${L}:${numbers}`)
  record('W2-溢出', `${L} 捲動區內容框左緣 = header 左緣 + loose(${fmt(loose)})`, near(s.scLeft - s.headerLeft, loose),
    `差 ${fmt(s.scLeft - s.headerLeft)}(0 或負 = 捲動區貼 / 超出 header 邊,捲到底分頁字切在 header 邊上)`)
  record('W2-溢出', `${L} 捲回開頭:第一個分頁的字左緣 = header 左緣 + loose`, near(s.firstTextLeft - s.headerLeft, loose),
    `差 ${fmt(s.firstTextLeft == null ? null : s.firstTextLeft - s.headerLeft)}`)
  if (story.mode === 'menu') {
    if (!s.menuBtn || !e.menuBtn) { record('W2-溢出', `${L} ⌄ 有畫出來`, false, '溢出了卻沒有 ⌄'); return }
    record('W2-溢出', `${L} ⌄ 右緣 = header 右緣 − loose`, near(s.headerRight - s.menuBtn.right, loose),
      `⌄ 離 header 右 ${fmt(s.headerRight - s.menuBtn.right)}(0 = 貼邊,修前)`)
    // 捲動區撐到邊(2026-12-17 BL-632;scroll-area.spec.md「捲動區撐到邊界」):左撐到頁首邊、右撐到 ⌄,兩份 loose 都在捲動內容裡。
    // 修前左邊停在頁首邊內 loose − 焦點框位置(md 12)、右邊停在 ⌄ 左邊同樣距離 —— 捲動中的分頁在那裡就被切掉。
    record('W2-溢出', `${L} 捲動區外框左緣 = header 左緣(撐到頁首邊)`, near(s.scBoxLeft, s.headerLeft),
      `差 ${fmt(s.scBoxLeft - s.headerLeft)}(正值 = 捲動區停在頁首邊內,捲動中的分頁在那裡被切,修前)`)
    record('W2-溢出', `${L} ⌄ 左緣 = 捲動區外框右緣(撐到 ⌄)`, near(s.menuBtn.left, s.scBoxRight),
      `差 ${fmt(s.menuBtn.left - s.scBoxRight)}(正值 = 捲動區停在 ⌄ 左邊,修前)`)
    record('W2-溢出', `${L} 捲到底:最後一個分頁的字到 ⌄ = loose`, near(e.menuBtn.left - e.lastTextRight, loose),
      `差 ${fmt(e.lastTextRight == null ? null : e.menuBtn.left - e.lastTextRight)}(兩份 loose = 內距夾在捲動區裡,修前)`)
  } else {
    record('W2-溢出', `${L} 捲動區內容框右緣 = header 右緣 − loose`, near(s.headerRight - s.scRight, loose),
      `差 ${fmt(s.headerRight - s.scRight)}`)
    if (s.rightArrow) {
      record('W2-溢出', `${L} 右箭頭右緣 = header 右緣 − loose`, near(s.headerRight - s.rightArrow.right, loose),
        `差 ${fmt(s.headerRight - s.rightArrow.right)}`)
    } else {
      instrumentFailures.push(`✗ ${L} | W2-溢出 量測前提:捲在開頭卻沒有右箭頭`)
    }
    record('W2-溢出', `${L} 捲到底:最後一個分頁的字右緣 = header 右緣 − loose`, near(e.headerRight - e.lastTextRight, loose),
      `差 ${fmt(e.lastTextRight == null ? null : e.headerRight - e.lastTextRight)}`)
  }
}

// ── W1 像素(2026-11-17):分頁列底線真的畫成整條,選中底線真的是 2px ─────────────────
// 病根:溢出模式的灰線原本是 TabsList 的 border-b,畫在帶 mask-image 的捲動容器裡 —— 遮罩淡化的是整個內容,
// 連線一起淡掉(scroll 右箭頭底下沒有線;menu 捲動區右端淡掉、⌄ 容器自己的 border 才接上 → 中間斷一格)。
// W1-寬 量容器寬,線被吃掉時寬度全對,所以一直綠。這一段直接看畫面。
/**
 * 一側遮罩最多吃進來的寬(px)= 箭頭實際寬(ARROW_BUTTON_WIDTH_CSS = --field-height-sm,lg 最寬 32;md 28)+ FADE_WIDTH 16(horizontal-overflow.tsx)。
 * 這裡只當「選中 tab 離有遮罩那一側夠遠」的前提量程,取最寬的密度(md 實際 44,用 48 較保守,不會把被淡出的 tab 當成可比)。
 * 那一側**有遮罩**(還沒捲到底,判法同 use-overflow-items.ts 的 atStart / atEnd)時,選中 tab 中心要離該側至少這麼遠,上下兩列才可比
 */
const MASK_REACH = 48
/** 背景列 = 分隔線列往下第幾列(header 底下、TabsContent 的上方留白) */
const BG_ROW_OFFSET = 2
/** 選中底線上下兩列「同色」的容差(每個色版 0–255)。灰線(9% 黑)疊在主色上,下半會差約 20 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容差 6 在兩者之間(位置是 AI 推導)」
const SAME_COLOR_TOLERANCE = 6
/** 灰線對背景的差小於這個值,就分不出線與背景 → 儀器失效,不判產品 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「下限 6 在兩者之間(位置是 AI 推導)」
const MIN_DIVIDER_CONTRAST = 6

const channelDiff = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const rgb = (c) => `rgb(${c.join(',')})`

/** 截一塊(CSS px;DPR 1 時 = 裝置像素),回傳 (欄, 列) → [r, g, b] */
async function grab(clip) {
  const png = PNG.sync.read(await page.screenshot({ clip }))
  return (x, row) => {
    const i = (row * png.width + x) * 4
    return [png.data[i], png.data[i + 1], png.data[i + 2]]
  }
}

/**
 * `story.scope`(2026-11-29,W4):CSS 選擇器 —— 只量這一塊裡的分頁列,外框 = 這一塊的灰線那一列(`[data-tabs-baseline]` 的父層)。
 * 沒給 = 原本的 header 量法。`story.mode !== 'none'` 時先等「溢出 + 遮罩」(見下)。
 */
async function measureBaselinePixels(story, tag = '') {
  const label = `${story.label}${tag}`
  const scope = story.scope ?? null
  if (story.mode !== 'none') {
    // 前提:溢出模式要真的溢出、而且淡出遮罩已經掛上。遮罩是 useScrollEdges 量到溢出之後才由 React 設上的(非同步),
    // 量得太早,灰線就算畫在遮罩裡也是整條 —— 2026-11-17 CI(5f0c05f8)對照組 A 該紅沒紅、本機卻紅,就是慢機器上量在遮罩之前。
    // 等「那個狀態本身」,不等固定時間(M32 第四題);等不到 = 儀器失效,不是綠。
    const ready = await page.waitForFunction((scope) => {
      const sc = (scope ? document.querySelector(scope) : document)?.querySelector('[data-slot="tabs-list"]')?.parentElement
      if (!sc) return false
      const cs = getComputedStyle(sc)
      const mask = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage
      return sc.scrollWidth > sc.clientWidth + 1 && !!mask && mask !== 'none'
    }, scope, { timeout: 10000 }).then(() => true, () => false)
    if (!ready) {
      const why = await page.evaluate((scope) => {
        const sc = (scope ? document.querySelector(scope) : document)?.querySelector('[data-slot="tabs-list"]')?.parentElement
        if (!sc) return 'tablist 沒有父容器'
        const cs = getComputedStyle(sc)
        return `scrollWidth ${sc.scrollWidth} / clientWidth ${sc.clientWidth}、mask-image「${cs.maskImage || ''}」、-webkit-mask-image「${cs.webkitMaskImage || ''}」、header 寬 ${document.querySelector('header')?.getBoundingClientRect().width}`
      }, scope)
      instrumentFailures.push(`✗ ${label} | W1 像素量測前提:10 秒內沒有等到「內容溢出 + 淡出遮罩已掛上」—— 量不到要防的那種斷線(${why})`)
      return
    }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  }
  const g = await page.evaluate(({ scope, headerSel }) => {
    const root = scope ? document.querySelector(scope) : headerSel ? document.querySelector(headerSel) : document
    const tl = root?.querySelector('[data-slot="tabs-list"]')
    const header = scope ? root?.querySelector('[data-tabs-baseline]')?.parentElement : headerSel ? root : document.querySelector('header')
    if (!header || !tl) return { error: `${scope ? `${scope} 的灰線那一列` : headerSel ?? 'header'} 或 [data-slot=tabs-list] 不存在` }
    const hr = header.getBoundingClientRect()
    const tr = tl.getBoundingClientRect()
    const sel = tl.querySelector('[role="tab"][aria-selected="true"]')
    const sr = sel ? sel.getBoundingClientRect() : null
    const parent = tl.parentElement
    const ox = parent ? getComputedStyle(parent).overflowX : null
    const scr = ox === 'auto' || ox === 'scroll' ? parent.getBoundingClientRect() : null
    // 遮罩量程 MASK_REACH 從捲動容器的**內容框**邊算(2026-11-27 起容器外推一個焦點框的位置、遮罩預留寬跟著加同一個數,
    // 從內容框邊算起仍是箭頭實際寬 + 淡出 16;tabs.tsx TABS_SCROLLER_FOCUS_ROOM_CLASS / TABS_SCROLL_MASK_RESERVE)
    const pcs = scr ? getComputedStyle(parent) : null
    return {
      dpr: devicePixelRatio, left: hr.left, right: hr.right, bottom: tr.bottom,
      sel: sr ? { left: sr.left, right: sr.right } : null,
      sc: scr ? {
        left: scr.left + parseFloat(pcs.paddingLeft), right: scr.right - parseFloat(pcs.paddingRight),
        atStart: parent.scrollLeft <= 0,
        atEnd: parent.scrollLeft + parent.clientWidth >= parent.scrollWidth - 1,
      } : null,
    }
  }, { scope, headerSel: story.header ?? null })
  if (g.error) { instrumentFailures.push(`✗ ${label} | W1 像素量測前提:${g.error}`); return }
  // 前提:DPR 1、分隔線與 header 左右緣都落在整數像素上 —— 否則「那一列」不是一列,逐點判讀沒有意義
  const offGrid = [g.bottom, g.left, g.right].some((v) => Math.abs(v - Math.round(v)) > 0.01)
  if (g.dpr !== 1 || offGrid) {
    instrumentFailures.push(`✗ ${label} | W1 像素量測前提:DPR=${g.dpr}、tablist 底 ${fmt(g.bottom)}、header ${fmt(g.left)}–${fmt(g.right)} 不在整數像素上`)
    return
  }
  const x0 = Math.round(g.left)
  const width = Math.round(g.right) - x0
  const y = Math.round(g.bottom) - 1 // 分隔線列 = tablist border-box 最下面那一列
  // 列 0 = 選中底線上半(y−1)、列 1 = 分隔線列(y)、列 1+BG_ROW_OFFSET = 背景
  const px = await grab({ x: x0, y: y - 1, width, height: 2 + BG_ROW_OFFSET })
  const LINE = 1
  const BG = 1 + BG_ROW_OFFSET

  // 灰線本身對背景的差:在 header 底下同一塊背景放一個 bg-divider 探針實拍(掛在 header 裡,吃同一套主題 token),拍完拿掉
  const probeTop = y + BG_ROW_OFFSET + 1
  const probe = await page.evaluate(({ left, top, scope, headerSel }) => {
    const p = document.createElement('div')
    p.setAttribute('data-w1-divider-probe', '')
    p.className = 'bg-divider'
    Object.assign(p.style, { position: 'fixed', left: `${left}px`, top: `${top}px`, width: '8px', height: '1px', pointerEvents: 'none', zIndex: '2147483647' })
    ;(scope ? document.querySelector(scope) : document.querySelector(headerSel ?? 'header')).appendChild(p)
    const r = p.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }, { left: x0 + 2, top: probeTop, scope, headerSel: story.header ?? null })
  let contrast = null
  if (probe.left === x0 + 2 && probe.top === probeTop && probe.width === 8 && probe.height === 1) {
    const ref = await grab({ x: x0 + 2, y: probeTop - 1, width: 8, height: 2 }) // 列 0 = 背景、列 1 = 探針
    const ds = Array.from({ length: 8 }, (_, i) => channelDiff(ref(i, 1), ref(i, 0))).sort((a, b) => a - b)
    contrast = ds[4]
  }
  await page.evaluate(() => document.querySelector('[data-w1-divider-probe]')?.remove())
  if (contrast === null || contrast < MIN_DIVIDER_CONTRAST) {
    instrumentFailures.push(`✗ ${label} | W1 像素量測前提:灰線探針${contrast === null ? `沒有落在要求的位置(${JSON.stringify(probe)})` : `對背景只差 ${contrast},分不出線與背景`}`)
    return
  }
  const threshold = contrast / 2
  console.log(`ℹ W1 ${label}:分隔線列 y=${y},header x=${x0}–${x0 + width},灰線對背景差 ${contrast}(低於 ${threshold} 算斷)`)

  // W1-連續:逐點,與同一個 x 的背景差 ≥ 灰線差的一半 = 有線(選中底線的主色差更大,也算)
  const gaps = []
  for (let x = 0; x < width; x++) {
    if (channelDiff(px(x, LINE), px(x, BG)) >= threshold) continue
    const last = gaps[gaps.length - 1]
    if (last && last.to === x - 1) last.to = x
    else gaps.push({ from: x, to: x })
  }
  record('W1-連續', `${label} 分隔線列沿 header 全寬 ${width}px 逐點有線`, gaps.length === 0,
    `斷開 ${gaps.length} 段:${gaps.map((r) => `x=${x0 + r.from}–${x0 + r.to}(相對 header 左緣 ${r.from}–${r.to},${r.to - r.from + 1}px)`).join('、')}`)

  // W1-選中底線:選中 tab 正中,上下兩列都是強對比且同色 = 2px 主色底線沒有被灰線蓋掉下半
  if (!g.sel) { instrumentFailures.push(`✗ ${label} | W1-選中底線前提:沒有 aria-selected=true 的 tab`); return }
  const cxAbs = Math.round((g.sel.left + g.sel.right) / 2)
  if (g.sc && ((!g.sc.atStart && cxAbs - g.sc.left < MASK_REACH) || (!g.sc.atEnd && g.sc.right - cxAbs < MASK_REACH))) {
    instrumentFailures.push(`✗ ${label} | W1-選中底線前提:選中 tab 中心 x=${cxAbs} 落在捲動容器 ${fmt(g.sc.left)}–${fmt(g.sc.right)} 有遮罩那一側的 ${MASK_REACH}px 內(atStart=${g.sc.atStart} atEnd=${g.sc.atEnd}),上下兩列不可比`)
    return
  }
  const cx = cxAbs - x0
  const upper = px(cx, 0), lower = px(cx, LINE), bg = px(cx, BG)
  const ok = channelDiff(upper, bg) >= contrast && channelDiff(lower, bg) >= contrast && channelDiff(upper, lower) <= SAME_COLOR_TOLERANCE
  record('W1-選中底線', `${label} 選中 tab(x=${cxAbs})底線兩列同色、都壓過背景`, ok,
    `上列 ${rgb(upper)} / 分隔線列 ${rgb(lower)} / 背景 ${rgb(bg)};兩列差 ${channelDiff(upper, lower)}(> ${SAME_COLOR_TOLERANCE} = 下半被別的東西蓋過)`)
}

/** `--selftest` 的 W1 對照組(檔頭 A / B):只對溢出模式,每一組指定哪一條必須變紅 */
const BASELINE_CONTROLS = [
  {
    tag: '〔對照 A:灰線畫回遮罩內〕',
    css: '[data-tabs-baseline]{display:none!important}[data-slot="tabs-list"]{border-bottom-color:var(--divider)!important}',
    expectRed: 'W1-連續',
  },
  { tag: '〔對照 B:灰線蓋到選中底線上〕', css: '[data-tabs-baseline]{z-index:30!important}', expectRed: 'W1-選中底線' },
  // 對照 C:灰線畫回遮罩內,而且遮罩永遠不掛上 = 「量在遮罩之前」那種慢機器狀態。必須是儀器失效(沒量到),不准是綠:
  // 前提沒等到就量,這一組會量到整條線而判綠(2026-11-17 CI 5f0c05f8 對照組 A 該紅沒紅的成因)。
  {
    tag: '〔對照 C:遮罩沒掛上〕',
    css: '[data-tabs-baseline]{display:none!important}[data-slot="tabs-list"]{border-bottom-color:var(--divider)!important}[data-overflow-scroller]{mask-image:none!important;-webkit-mask-image:none!important}',
    expectInstrument: true,
  },
]
const OVERFLOW_STORIES = STORIES.filter((s) => s.mode !== 'none')
const expectedInstrument = []

/** `--selftest` 的 W2-溢出 對照組 D:把內距搬回 tablist(= 2026-11-29 修前的注入位置)→ 兩則溢出模式的 W2-溢出 都必須紅 */
const INSET_CONTROL = {
  tag: '〔對照 D:內距搬回 tablist〕',
  css: '[data-tabs-inset]:not([data-slot="tabs-list"]){padding-left:0!important;padding-right:0!important}'
    + '[data-slot="tabs-list"]{padding-left:var(--layout-space-loose)!important;padding-right:var(--layout-space-loose)!important}',
}

/**
 * `--selftest` 的對照組 G(2026-12-17 BL-632):menu 模式的捲動區退回修前(左邊只推焦點框位置、⌄ / 尾端插槽左邊一份 loose、tablist 尾端不留)
 * → menu 那一則的 W2-溢出「撐到頁首邊 / 撐到 ⌄」與 W4 menu 格的 W4-距離 都必須紅。選擇器:分頁列那一層 > 會縮的外框 > 捲動容器 > tablist;
 * scroll 模式的外框同時是箭頭的定位框(`relative`),用它排除掉 —— 不排除的話,scroll 格先紅就看不出 menu 格沒紅。
 */
const MENU_EDGE_FRAME = '[data-tabs-inset]>div:not(.relative):has(>div>[data-slot="tabs-list"])'
const MENU_EDGE_SCROLLER = `${MENU_EDGE_FRAME}>div`
const menuEdgeControlMisses = []
const MENU_EDGE_CONTROL = {
  tag: '〔對照 G:捲動區退回修前〕',
  css: `${MENU_EDGE_SCROLLER}{margin-left:calc(-1*var(--tab-focus-room))!important;padding-left:var(--tab-focus-room)!important}`
    + `${MENU_EDGE_SCROLLER}>[data-slot="tabs-list"]{padding-right:0!important}`
    + `${MENU_EDGE_FRAME}~div{padding-left:var(--layout-space-loose)!important}`,
}

await cjkFontPrecondition()
if (!SELFTEST) {
  for (const story of STORIES) {
    if (!(await loadStory(story.id, story.label))) continue
    await measureLayout(story)
    await measureBaselinePixels(story)
    if (story.mode !== 'none') await measureOverflowInset(story, '〔md〕')
  }
  // W2-溢出 寬鬆密度(loose = 24):同兩則,經 Storybook globals 換密度(preview decorator 寫 <html data-density>)
  for (const story of OVERFLOW_STORIES) {
    if (!(await loadStory(story.id, `${story.label}〔lg〕`, { query: '&globals=density:lg' }))) continue
    await measureOverflowInset(story, '〔lg〕', { expectLoose: 24 })
  }
} else {
  for (const story of OVERFLOW_STORIES) {
    if (!(await loadStory(story.id, `${story.label}${INSET_CONTROL.tag}`, { beforeSettle: (p) => p.addStyleTag({ content: INSET_CONTROL.css }) }))) continue
    await measureOverflowInset(story, INSET_CONTROL.tag)
  }
  {
    const story = OVERFLOW_STORIES.find((x) => x.mode === 'menu')
    const before = failures.length
    if (story && (await loadStory(story.id, `${story.label}${MENU_EDGE_CONTROL.tag}`, { beforeSettle: (p) => p.addStyleTag({ content: MENU_EDGE_CONTROL.css }) }))) {
      await measureOverflowInset(story, MENU_EDGE_CONTROL.tag)
    }
    const reds = failures.slice(before).filter((x) => x.startsWith('✗ W2-溢出 |') && x.includes(MENU_EDGE_CONTROL.tag) && (x.includes('撐到頁首邊') || x.includes('撐到 ⌄')))
    if (reds.length < 2) menuEdgeControlMisses.push(`W2-溢出 | ${MENU_EDGE_CONTROL.tag}(紅 ${reds.length} 條,應 2 條)`)
  }
  for (const control of BASELINE_CONTROLS) {
    for (const story of OVERFLOW_STORIES) {
      // 在靜止判定之前注入(beforeSettle),量的就是注入之後穩定下來的畫面
      if (!(await loadStory(story.id, `${story.label}${control.tag}`, { beforeSettle: (p) => p.addStyleTag({ content: control.css }) }))) continue
        const before = { inst: instrumentFailures.length, pass: passes.length, fail: failures.length }
      await measureBaselinePixels(story, control.tag)
      if (control.expectInstrument) {
        // 預期中的儀器失效:移到對照紀錄,不算這趟的儀器失效;同時確認它沒有留下任何綠 / 紅判定
        const got = instrumentFailures.splice(before.inst)
        expectedInstrument.push({ key: `${story.label}${control.tag}`, ok: got.length > 0 && passes.length === before.pass && failures.length === before.fail })
      }
    }
  }
}

// ── W3:分頁的 inlineAction 必須真的渲染在 overlay 裡(2026-09-10)────────────────
// 病根:`resolveTabsInlineActionPosition` 對傳進來的活 DOMRect 做 `{ ...overlay }`,
// 而 DOMRect 的 left/top/right/bottom 都在**原型**上 → 展出來是 `{}` → 每一項比較都是
// `undefined > undefined` = false → 永遠回 null。從 2026-07-18 改成 overlay portal 起,
// Tabs 的 inlineAction **一次都沒有渲染過**,而單元測試的 fixture 全是普通物件所以一直綠。
// 這一段是 render-level 防線:帶 inlineAction 的 story,overlay 裡就必須有那顆鈕,且位置對齊 tab 右緣。
{
  const story = { id: 'design-system-components-tabs-展示--with-suffix', label: 'Tabs×inlineAction' }
  // 疊放小鈕的那一層蓋住整組分頁(tabs.tsx 的 overlayEl)。menu / scroll 模式的清單外面還隔著捲動容器,
  // 所以直接找這一層,不從清單往上一層找;`inset-0` 把它跟只貼底邊的灰線分開(2026-12-24:範例改用 menu 模式後,舊寫法兩條都誤報)。
  const OVERLAY = '.pointer-events-none.absolute.inset-0'
  // 對照組(`--selftest`):重現這個 bug 當時的可觀測狀態 —— overlay 裡什麼都沒有 ——
  // W3 必須因此變紅。不跑這一步的話,「W3 綠」不算證據(儀器要先證明它該紅的時候會紅)。
  // 在靜止判定**之前**掛上(beforeSettle),靜止判定就會一併等到「overlay 被清空之後」的畫面。
  // 注意 waitFor 是 tablist(量測前提)而不是 overlay 的鈕 —— 鈕沒渲染正是 W3 要抓的產品缺陷,等它會把產品紅改寫成儀器紅。
  const strip = SELFTEST ? (p) => p.evaluate((sel) => {
    const clear = () => { const o = document.querySelector(sel); if (o) o.replaceChildren() }
    clear(); new MutationObserver(clear).observe(document.body, { childList: true, subtree: true })
  }, OVERLAY) : null
  if (await loadStory(story.id, story.label, { beforeSettle: strip })) {
    const a = await page.evaluate((sel) => {
      const overlay = document.querySelector(sel)
      const action = overlay?.querySelector('button')
      const tabs = [...document.querySelectorAll('[role="tab"]')]
      // 帶 inlineAction 的那個 tab:paddingRight 比 paddingLeft 多預留 icon 16 + gap 8 = 24px
      //(2026-11-27 起兩側各有一個焦點框的位置 = paddingLeft;action 右緣對齊 tab 的內距邊 = tab 右緣 − paddingLeft)
      const padL = (t) => parseFloat(getComputedStyle(t).paddingLeft)
      const host = tabs.find((t) => Math.round(parseFloat(getComputedStyle(t).paddingRight) - padL(t)) === 24)
      const ar = action?.getBoundingClientRect(), hr = host?.getBoundingClientRect()
      return { hasOverlay: !!overlay, overlayChildren: overlay?.childElementCount ?? null, hasAction: !!action,
        label: action?.getAttribute('aria-label') ?? null,
        rightAligned: ar && hr ? Math.abs(ar.right - (hr.right - padL(host))) : null,
        insideTab: ar && hr ? (ar.top >= hr.top - 0.5 && ar.bottom <= hr.bottom + 0.5) : null }
    }, OVERLAY)
    record('W3-a', `${story.label} overlay 裡有 inlineAction 鈕`, a.hasOverlay && a.hasAction,
      `overlay=${a.hasOverlay} 子節點=${fmt(a.overlayChildren)} 鈕=${a.hasAction}(null = resolver 回 null,portal 從未渲染)`)
    record('W3-b', `${story.label} 鈕的右緣對齊 tab 的內距邊(tab 右緣 − 焦點框位置,±1px)且垂直在 tab 內`,
      a.rightAligned != null && Math.abs(a.rightAligned) <= 1 && a.insideTab === true,
      `右緣差 ${fmt(a.rightAligned)}px / 垂直在內=${fmt(a.insideTab)}`)
  }

  // W3-跟著移動(BL-1307):小鈕的位置是量出來的,分頁自己的尺寸沒變、只是被推開時也要重量;⌄ 出不出現同理(內容變寬、容器沒變)。
  // 修前只看自己的尺寸:前一個分頁的計數變長,小鈕留在舊位置、壓到字(差 15.7px)。
  // 對照組(`--selftest`):DEAF = 觀察者收不到鄰居、分頁列與密度的變化(= 修前)→ 每一條都必須紅;
  // CONTENT_BOX = 尺寸只看內容寬(拿掉 border-box)→ 只有「前一個分頁多了自己的小鈕」必須紅。
  if (SELFTEST) await page.addInitScript(({ DEAF, CONTENT_BOX }) => {
    if (location.search.includes(CONTENT_BOX)) {
      const size = ResizeObserver.prototype.observe
      ResizeObserver.prototype.observe = function (el) { size.call(this, el) }
    }
    if (!location.search.includes(DEAF)) return
    const inRow = (el) => el instanceof Element && (el.matches('[data-slot="tabs-list"]') || (el.matches('[role="tab"]') && !el.style.paddingRight))
    const size = ResizeObserver.prototype.observe, tree = MutationObserver.prototype.observe
    ResizeObserver.prototype.observe = function (el, options) { if (!inRow(el)) size.call(this, el, options) }
    MutationObserver.prototype.observe = function (el, options) { if (!inRow(el) && !options.attributeFilter?.includes('data-layout-space')) tree.call(this, el, options) }
  }, W3_CONTROLS)
  // W3-外層裁切(BL-1319):分頁列在外層捲動區的視窗外、後來露出來,小鈕要在;露出一半時小鈕跟著分頁被切,露出的部分點得到、切掉的點不到。
  // 修前程式替外層也算「看不看得到」、算完存著:看不到就拿掉,露出來時沒有人通知就一直不在;外層捲 1px 也整顆拿掉。
  // 對照組(`--selftest`):在視窗外那一刻把小鈕拿掉(= 修前的可觀測狀態)→ 三條都必須紅。
  // 外層要在分頁掛上之前就是捲動區(掛上時才認外層),所以樣式在文件一開始就放。
  const OUTER = 'tabs-outer-scroller'
  await page.addInitScript((flag) => {
    if (!location.search.includes(flag)) return
    const add = () => {
      if (!document.head || document.getElementById(flag)) return
      const style = document.createElement('style')
      style.id = flag
      style.textContent = '#storybook-root{margin-top:40px!important;height:300px!important;overflow:auto!important}#storybook-root::before{content:"";display:block;height:var(--above,500px)}#storybook-root::after{content:"";display:block;height:900px}'
      document.head.append(style)
    }
    new MutationObserver(add).observe(document, { childList: true, subtree: true })
  }, OUTER)
  if (await loadStory(story.id, `${story.label} 外層裁切`, { query: `&${OUTER}` })) {
    const c = await page.evaluate(async ({ sel, selftest }) => {
      const settle = () => new Promise((done) => { let n = 0; const tick = () => (++n > 10 ? done() : requestAnimationFrame(tick)); tick() })
      const outer = document.querySelector('#storybook-root')
      const button = () => document.querySelector(`${sel} button`)
      const host = [...document.querySelectorAll('[role="tab"]')].find((t) => t.style.paddingRight)
      const top = outer.getBoundingClientRect().top
      const hidden = host.getBoundingClientRect().top > outer.getBoundingClientRect().bottom
      if (selftest) document.querySelector(sel).replaceChildren()
      outer.style.setProperty('--above', '20px'); await settle()
      const shown = host.getBoundingClientRect().top >= top && !!button()
      outer.scrollTop = host.getBoundingClientRect().top - top + host.offsetHeight / 2; await settle()
      const b = button()?.getBoundingClientRect(), hit = (y) => b && !!document.elementFromPoint(b.left + b.width / 2, y)?.closest('button:not([role="tab"])')
      return { hidden, shown, cut: b ? Math.min(b.bottom, top) - b.top : null, inside: hit(top + 2) ?? null, outside: hit(top - 2) ?? null }
    }, { sel: OVERLAY, selftest: SELFTEST })
    if (!c.hidden) instrumentFailures.push('✗ W3-外層裁切 | 分頁列一開始沒有在外層視窗外,量不到')
    record('W3-外層裁切', '分頁列從外層視窗外露出來 → 小鈕在', c.shown, '露出來了,小鈕不在')
    record('W3-外層裁切', '外層切到一半 → 小鈕跟著分頁被切', c.cut > 0, `小鈕被切掉 ${fmt(c.cut)}px(null = 整顆不在)`)
    record('W3-外層裁切', '露出的部分點得到、切掉的點不到', c.inside === true && c.outside === false, `露出的點得到=${fmt(c.inside)}、切掉的點得到=${fmt(c.outside)}`)
  }
  for (const control of SELFTEST ? Object.values(W3_CONTROLS) : ['']) {
    const tag = control && `〔對照 ${control}〕`
    if (!await loadStory(story.id, `${story.label} 跟著移動${tag}`, { query: control && `&${control}` })) continue
    const steps = await page.evaluate(async (sel) => {
      const settle = () => new Promise((done) => { let n = 0; const tick = () => (++n > 10 ? done() : requestAnimationFrame(tick)); tick() })
      const list = document.querySelector('[data-slot="tabs-list"]')
      const host = [...list.children].find((t) => t.style.paddingRight)
      const off = () => { const act = document.querySelector(`${sel} button`); return act ? host.getBoundingClientRect().right - parseFloat(getComputedStyle(host).paddingLeft) - act.getBoundingClientRect().right : null }
      const out = []
      const step = async (what, change) => {
        const from = host.getBoundingClientRect(); change(); await settle(); const to = host.getBoundingClientRect()
        out.push({ what, moved: to.left - from.left, grew: to.width - from.width, off: off() })
      }
      const text = document.createTreeWalker(list.children[1], NodeFilter.SHOW_TEXT)
      while (text.nextNode() && !/^\d+$/.test(text.currentNode.data));
      await step('前一個分頁的計數 12 → 1,248', () => { text.currentNode.data = '1,248' })
      await step('前一個分頁多了自己的小鈕(留位的右內距)', () => { list.children[1].style.paddingRight = '32px' })
      await step('前面多一個分頁', () => list.prepend(list.children[0].cloneNode(true)))
      await step('換到最前面', () => list.prepend(host))
      await step('換回最後面', () => list.append(host))
      await step('只有分頁間距換成寬鬆', () => document.documentElement.setAttribute('data-layout-space', 'lg'))
      const wide = document.head.appendChild(document.createElement('style'))
      const menu = () => !!document.querySelector('[data-tabs-baseline]').parentElement.querySelector('button[aria-haspopup="menu"]')
      const before = menu(); wide.textContent = '[data-slot="tabs-list"]{column-gap:400px!important}'; await settle(); const during = menu(); wide.textContent = ''; await settle()
      return { out, menu: { before, during, after: menu() } }
    }, OVERLAY)
    for (const m of steps.out) {
      if (Math.abs(m.moved) < 2 || Math.abs(m.grew) > 0.5) instrumentFailures.push(`✗ W3-跟著移動 | ${m.what}:分頁移了 ${fmt(m.moved)}px、自己寬變了 ${fmt(m.grew)}px(要移動而且自己的寬不變才量得到)`)
      record('W3-跟著移動', `${m.what}${tag}`, m.off != null && Math.abs(m.off) <= 1, `分頁移了 ${fmt(m.moved)}px,小鈕離該在的位置 ${fmt(m.off)}px`)
    }
    record('W3-跟著移動', `內容變寬到放不下 / 又放得下(容器寬沒變)→ ⌄ 出現 / 收掉${tag}`, !steps.menu.before && steps.menu.during && !steps.menu.after, `之前 ${steps.menu.before}、放不下 ${steps.menu.during}、放得下 ${steps.menu.after}`)
  }
}

// ── W4:尾端插槽(endContent)與 ⌄ 同幾何、灰線延伸、overflowing 照實、[插槽][⌄](2026-11-29,0.1.0-beta.154)────────
// 契約:tabs.spec.md「尾端插槽」(user 2026-11-29「這個add與最後一個tabs的距離和尺寸和至少的右邊距，其實都跟下拉箭頭一樣」)。
// 量 Tabs 展示「尾端插槽幾何(量測用)」:每一格 [data-geometry-case=<case>-<md|lg>] 一組分頁,「+」把 DS 給的 overflowing 寫在
// data-reported-overflowing;「workspace 互斥」那一格放不下就不畫「+」。逐格(標準 / 寬鬆密度各一份):
//   W4-距離     插槽外框左內距 = 解析後 --layout-space-loose;插槽鈕左緣 − 捲動區(none = tablist)右緣 = loose(= ⌄ 與捲動區的距離);
//               menu 格(2026-12-17 BL-632「捲動區撐到邊界」)改量:外框左內距 = 焦點框位置、鈕左緣 = 捲動區外框右緣(字到鈕的 loose 在捲動內容裡);
//               放得下的格另量「插槽鈕左緣 − 最後一個分頁的字右緣 = loose」;⌄ 同樣量(⌄ 左緣 − 前一個東西右緣 = loose)
//   W4-尺寸     插槽鈕寬高 = 同密度 ⌄ 寬高(menu-both 那一格量到的 ⌄)
//   W4-右留白   釘在右端的那一顆(有 ⌄ = ⌄;scroll 放不下 = 插槽)右緣 = 外框右緣(= ⌄ 的最少右留白)
//   W4-順序     兩顆都在時 插槽右緣 ≤ ⌄ 左緣,且垂直中線相同
//   W4-溢出回報 data-reported-overflowing = 幾何量到的「放不下」(getBoundingClientRect:tablist 寬 > 捲動區內容寬;none = 列的內容超出列),
//               互斥那一格:放不下 → 沒有插槽、有 ⌄;且每格的放不下與設計的那一格相符(不符 = 儀器失效,例:外框太寬沒溢出)
//   W1-連續 / W1-選中底線(scope = 該格)灰線延伸到插槽底下、右端達外框
// 對照組(--selftest):E1 插槽外框左內距歸 0 → W4-距離 紅;E2 插槽排到 ⌄ 後面(order)→ W4-順序 紅;E3 拿掉灰線 → W1-連續 紅;
//   G menu 捲動區退回修前 → W4-距離 紅(同一組也讓 W2-溢出 menu 那一則紅);
//   E4 頁面在 React 之前讓 clientWidth、scrollWidth 都量成很寬(DS 量到的「放不下」恆假;幾何照常)→ W4-溢出回報 紅;
//   E5 觀察者收不到插槽(BL-1333 修前)→ W4-溢出回報「插槽變寬到放不下」紅。
const GEOMETRY_STORY_ID = 'design-system-components-tabs-展示--trailing-slot-geometry'
const GEOMETRY_CASES = [
  { id: 'menu-fit', overflowing: false, hasMenu: false, hasEnd: true },
  { id: 'menu-exclusive-overflow', overflowing: true, hasMenu: true, hasEnd: false },
  { id: 'menu-both', overflowing: true, hasMenu: true, hasEnd: true },
  { id: 'menu-single', overflowing: false, hasMenu: false, hasEnd: true },
  { id: 'scroll-overflow', overflowing: true, hasMenu: false, hasEnd: true },
  { id: 'none-fit', overflowing: false, hasMenu: false, hasEnd: true },
]
const W4_TOL = 0.5

async function measureEndSlotGeometry(tag = '') {
  const cells = await page.evaluate((cases) => {
    const out = {}
    for (const density of ['md', 'lg']) {
      for (const c of cases) {
        const key = `${c.id}-${density}`
        const sec = document.querySelector(`[data-geometry-case="${key}"]`)
        if (!sec) { out[key] = { error: '找不到這一格' }; continue }
        const row = sec.querySelector('[data-tabs-baseline]')?.parentElement
        const tl = sec.querySelector('[data-slot="tabs-list"]')
        if (!row || !tl) { out[key] = { error: '沒有灰線那一列或 tablist' }; continue }
        const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height } }
        const tabs = [...tl.querySelectorAll('[role="tab"]')]
        const lastText = tabs.at(-1)?.lastElementChild ? r(tabs.at(-1).lastElementChild).right : null
        const p = tl.parentElement
        const ox = getComputedStyle(p).overflowX
        const scroller = ox === 'auto' || ox === 'scroll' ? p : null
        let areaRight, overflowGeom, scrollerRight = null
        if (scroller) {
          const pcs = getComputedStyle(scroller)
          const sr = r(scroller)
          areaRight = sr.right - parseFloat(pcs.paddingRight)
          scrollerRight = sr.right
          const contentWidth = sr.width - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight)
          overflowGeom = r(tl).width > contentWidth + 1
        } else {
          areaRight = r(tl).right
          const lastChild = [...row.children].filter((el) => !el.hasAttribute('data-tabs-baseline')).at(-1)
          overflowGeom = (lastChild ? r(lastChild).right : areaRight) > r(row).right + 1
        }
        const end = sec.querySelector('[data-tabs-end]')
        const endBtn = end?.querySelector('button') ?? null
        const menuBtn = sec.querySelector('button[aria-haspopup]')
        const menuWrap = menuBtn?.parentElement ?? null
        out[key] = {
          loose: parseFloat(getComputedStyle(row).getPropertyValue('--layout-space-loose')),
          row: r(row), areaRight, scrollerRight, lastText, overflowGeom,
          focusRoom: parseFloat(getComputedStyle(row).getPropertyValue('--tab-focus-room')),
          endPadL: end ? parseFloat(getComputedStyle(end).paddingLeft) : null,
          endBtn: endBtn ? r(endBtn) : null,
          reported: endBtn?.getAttribute('data-reported-overflowing') ?? null,
          menuPadL: menuWrap ? parseFloat(getComputedStyle(menuWrap).paddingLeft) : null,
          menuBtn: menuBtn ? r(menuBtn) : null,
        }
      }
    }
    return out
  }, GEOMETRY_CASES.map(({ id }) => ({ id })))
  const near = (a, b) => a != null && b != null && Math.abs(a - b) <= W4_TOL
  for (const density of ['md', 'lg']) {
    const ref = cells[`menu-both-${density}`]?.menuBtn
    for (const c of GEOMETRY_CASES) {
      const key = `${c.id}-${density}`
      const d = cells[key]
      const L = `Tabs×尾端插槽 ${key}${tag}`
      if (!d || d.error) { instrumentFailures.push(`✗ ${L} | W4 量測前提:${d?.error ?? '沒有量到'}`); continue }
      if (!Number.isFinite(d.loose) || d.loose <= 0) { instrumentFailures.push(`✗ ${L} | W4 量測前提:--layout-space-loose 解析不到(${d.loose})`); continue }
      // 設計的那一格要真的是「放得下 / 放不下」—— 不是的話(外框或 story 改了;中文字型另由開頭的 probeCjkFont 確認)量的不是要防的情境 → 儀器失效
      if (d.overflowGeom !== c.overflowing) { instrumentFailures.push(`✗ ${L} | W4 量測前提:這一格應${c.overflowing ? '放不下' : '放得下'},幾何量到相反`); continue }
      if (c.hasEnd && !d.endBtn) { record('W4-溢出回報', `${L} 尾端插槽有畫出來`, false, '沒有 [data-tabs-end] 裡的鈕'); continue }
      // 溢出回報
      if (c.hasEnd) {
        record('W4-溢出回報', `${L} overflowing(DS 給的)= 幾何量到的放不下(${c.overflowing})`, d.reported === String(d.overflowGeom),
          `reported=${d.reported} 幾何=${d.overflowGeom}`)
      } else {
        record('W4-溢出回報', `${L} 互斥:放不下 → 沒有插槽、有 ⌄`, !d.endBtn && !!d.menuBtn, `插槽=${!!d.endBtn} ⌄=${!!d.menuBtn}`)
      }
      if (c.hasMenu && !d.menuBtn) { record('W4-距離', `${L} ⌄ 有畫出來`, false, '放不下卻沒有 ⌄'); continue }
      // 距離
      // menu 模式(2026-12-17 BL-632「捲動區撐到邊界」):捲動區撐到後面那一顆鈕的左緣,字到鈕那一份 loose 在捲動內容裡 ——
      //   鈕的外框左內距 = 焦點框位置(接捲動容器外推的那一截)、鈕左緣 = 捲動區外框右緣;字到鈕 = loose 照舊(放得下的格量)。
      //   scroll / none 照舊:scroll 的箭頭就是邊界、none 不捲動,鈕離捲動區(none = tablist)一份 loose。
      const menuEdge = c.id.startsWith('menu-')
      if (menuEdge && !Number.isFinite(d.focusRoom)) { instrumentFailures.push(`✗ ${L} | W4 量測前提:--tab-focus-room 解析不到(${d.focusRoom})`); continue }
      if (menuEdge && d.scrollerRight == null) { instrumentFailures.push(`✗ ${L} | W4 量測前提:menu 格找不到捲動容器`); continue }
      if (d.endBtn && menuEdge) {
        record('W4-距離', `${L} 插槽外框左內距 = 焦點框位置(${d.focusRoom})`, near(d.endPadL, d.focusRoom), `paddingLeft ${fmt(d.endPadL)}`)
        record('W4-距離', `${L} 插槽鈕左緣 = 捲動區外框右緣(捲動區撐到插槽)`, near(d.endBtn.left, d.scrollerRight), `差 ${fmt(d.endBtn.left - d.scrollerRight)}`)
      } else if (d.endBtn) {
        record('W4-距離', `${L} 插槽外框左內距 = loose(${d.loose})`, near(d.endPadL, d.loose), `paddingLeft ${fmt(d.endPadL)}`)
        record('W4-距離', `${L} 插槽鈕左緣 − 捲動區右緣 = loose(${d.loose})`, near(d.endBtn.left - d.areaRight, d.loose), `差 ${fmt(d.endBtn.left - d.areaRight)}`)
      }
      if (d.endBtn) {
        if (!c.overflowing) {
          record('W4-距離', `${L} 放得下:插槽鈕左緣 − 最後一個分頁的字右緣 = loose(${d.loose})`, near(d.endBtn.left - d.lastText, d.loose), `差 ${fmt(d.lastText == null ? null : d.endBtn.left - d.lastText)}`)
          record('W4-右留白', `${L} 放得下:插槽在外框內`, d.endBtn.right <= d.row.right + W4_TOL, `插槽右 ${fmt(d.endBtn.right)} / 外框右 ${fmt(d.row.right)}`)
        }
        record('W4-尺寸', `${L} 插槽鈕寬高 = ${density} 的 ⌄(${fmt(ref?.width)}×${fmt(ref?.height)})`, !!ref && near(d.endBtn.width, ref.width) && near(d.endBtn.height, ref.height),
          `插槽 ${fmt(d.endBtn.width)}×${fmt(d.endBtn.height)}`)
      }
      if (d.menuBtn && !d.endBtn) {
        record('W4-距離', `${L} ⌄ 外框左內距 = 焦點框位置(${d.focusRoom})、⌄ 左緣 = 捲動區外框右緣(捲動區撐到 ⌄)`, near(d.menuPadL, d.focusRoom) && near(d.menuBtn.left, d.scrollerRight),
          `paddingLeft ${fmt(d.menuPadL)} / 差 ${fmt(d.menuBtn.left - d.scrollerRight)}`)
      }
      if (d.menuBtn) {
        if (d.endBtn) {
          record('W4-距離', `${L} ⌄ 外框左內距 = loose、⌄ 左緣 − 插槽鈕右緣 = loose`, near(d.menuPadL, d.loose) && near(d.menuBtn.left - d.endBtn.right, d.loose),
            `paddingLeft ${fmt(d.menuPadL)} / 差 ${fmt(d.menuBtn.left - d.endBtn.right)}`)
        }
        record('W4-右留白', `${L} ⌄ 右緣 = 外框右緣`, near(d.menuBtn.right, d.row.right), `⌄ 右 ${fmt(d.menuBtn.right)} / 外框右 ${fmt(d.row.right)}`)
      } else if (d.endBtn && c.overflowing) {
        record('W4-右留白', `${L} 放不下(沒有 ⌄):插槽右緣 = 外框右緣(= ⌄ 的最少右留白)`, near(d.endBtn.right, d.row.right), `插槽右 ${fmt(d.endBtn.right)} / 外框右 ${fmt(d.row.right)}`)
      }
      if (d.endBtn && d.menuBtn) {
        const midE = (d.endBtn.top + d.endBtn.bottom) / 2, midM = (d.menuBtn.top + d.menuBtn.bottom) / 2
        record('W4-順序', `${L} [插槽][⌄]:插槽右緣 ≤ ⌄ 左緣、垂直中線相同`, d.endBtn.right <= d.menuBtn.left + W4_TOL && near(midE, midM),
          `插槽 ${fmt(d.endBtn.left)}–${fmt(d.endBtn.right)} / ⌄ ${fmt(d.menuBtn.left)}–${fmt(d.menuBtn.right)};中線 ${fmt(midE)} / ${fmt(midM)}`)
      }
    }
  }
  return cells
}

/** W4 一輪:載入 → 幾何 → 每一格的灰線像素(scope = 該格;放不下的格等遮罩) */
/** 這一則有 12 格、高約 1200px:截圖量灰線的那一列要在視窗裡(截圖範圍超出視窗會丟例外),量這一則時把視窗拉高,量完還原 */
const W4_VIEWPORT = { width: 1280, height: 1600 }
async function runEndSlotRound(tag = '', beforeSettle = null) {
  const original = page.viewportSize()
  await page.setViewportSize(W4_VIEWPORT)
  try {
    if (!(await loadStory(GEOMETRY_STORY_ID, `Tabs×尾端插槽${tag}`, { beforeSettle }))) return null
    const cells = await measureEndSlotGeometry(tag)
    for (const density of ['md', 'lg']) {
      for (const c of GEOMETRY_CASES) {
        await measureBaselinePixels({ label: `Tabs×尾端插槽 ${c.id}-${density}`, mode: c.overflowing ? 'menu' : 'none', scope: `[data-geometry-case="${c.id}-${density}"]` }, tag)
      }
    }
    return cells
  } finally {
    if (original) await page.setViewportSize(original)
  }
}

/** W4-溢出回報(跟著變):none 模式的尾端插槽只有自己變寬、又變窄(列與分頁列的尺寸都沒變,例:字型晚到)→ 放不下要跟著改判(BL-1333)。
 *  對照組 SLOT_DEAF(`--selftest`):觀察者收不到插槽的變化(= 修前)→ 判定停在「放得下」,變寬那一條必須紅(變回來那一條本來就對)。 */
const SLOT_DEAF = 'tabs-end-slot-deaf'
async function measureEndSlotFollow(tag = '') {
  const L = `Tabs×尾端插槽 none-fit-md${tag}`
  if (!await loadStory(GEOMETRY_STORY_ID, `${L} 跟著變`, { query: tag && `&${SLOT_DEAF}` })) return
  const steps = await page.evaluate(async () => {
    const settle = () => new Promise((done) => { let n = 0; const tick = () => (++n > 10 ? done() : requestAnimationFrame(tick)); tick() })
    const sec = document.querySelector('[data-geometry-case="none-fit-md"]')
    const button = sec?.querySelector('[data-tabs-end] button')
    if (!button) return null
    const row = button.closest('[data-tabs-end]').parentElement, list = row.querySelector('[data-slot="tabs-list"]')
    const sizes = () => [row, list].map((el) => { const r = el.getBoundingClientRect(); return `${r.width}×${r.height}` }).join('/')
    const before = sizes(), out = []
    for (const [what, width] of [['插槽變寬到放不下', `${row.clientWidth}px`], ['插槽變回來', '']]) {
      button.style.minWidth = width
      await settle()
      out.push({ what, same: sizes() === before, fits: button.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1, reported: button.getAttribute('data-reported-overflowing') })
    }
    return out
  })
  if (!steps || !steps.every((m) => m.same) || steps[0].fits || !steps[1].fits) { instrumentFailures.push(`✗ ${L} | 跟著變的量測前提(只有插槽變、先放不下再放得下):${JSON.stringify(steps)}`); return }
  for (const m of steps) record('W4-溢出回報', `${L} ${m.what} → overflowing 跟著變`, m.reported === String(!m.fits), `reported=${m.reported} 幾何=${!m.fits}`)
}

/** W4 對照組:每一組指定哪一條必須變紅 */
const W4_CONTROLS = [
  { tag: '〔對照 E1:插槽外框左內距歸 0〕', css: '[data-tabs-end]{padding-left:0!important}', expectRed: 'W4-距離' },
  { tag: '〔對照 E2:插槽排到 ⌄ 後面〕', css: '[data-tabs-end]{order:9!important}', expectRed: 'W4-順序' },
  { tag: '〔對照 E3:拿掉灰線〕', css: '[data-tabs-baseline]{display:none!important}', expectRed: 'W1-連續' },
  { tag: MENU_EDGE_CONTROL.tag, css: MENU_EDGE_CONTROL.css, expectRed: 'W4-距離' },
]
const w4ControlMisses = []
/** 印給 review 頁的數字(一般量測那一趟):每格 插槽 / ⌄ 與最後分頁、捲動區的距離與尺寸 */
let w4Numbers = null

if (!SELFTEST) {
  w4Numbers = await runEndSlotRound()
  await measureEndSlotFollow()
} else {
  for (const control of W4_CONTROLS) {
    const before = failures.length
    await runEndSlotRound(control.tag, (p) => p.addStyleTag({ content: control.css }))
    const reds = failures.slice(before).filter((f) => f.startsWith(`✗ ${control.expectRed} |`) && f.includes(control.tag))
    if (reds.length === 0) w4ControlMisses.push(`${control.expectRed} | ${control.tag}`)
  }
  // E4:頁面上讓每個元素的 clientWidth 都量成很寬、scrollWidth 跟它一樣(DS 判放不放得下時,容器的寬只讀這兩個 → 一律「放得下」),再把每一格加寬 1px
  // 讓它們重新量一次(ResizeObserver);幾何量法用 getBoundingClientRect,不受影響,放不下的格仍放不下。
  // 不另開分頁:沙箱裡瀏覽器是單一程序(--single-process),開第二頁會整個崩掉(2026-11-29 實測 SIGTRAP);
  // 也不用 addInitScript(會留在這一頁,之後的 W3 也會被它影響)。下一次 loadStory 換文件,原型上的改動跟著消失。
  const tagE4 = '〔對照 E4:DS 量到的放不下恆假〕'
  const before = failures.length
  const original = page.viewportSize()
  await page.setViewportSize(W4_VIEWPORT)
  const patch = (p) => p.evaluate(() => {
    for (const name of ['scrollWidth', 'clientWidth']) Object.defineProperty(Element.prototype, name, { configurable: true, get: () => 100000 })
    for (const sec of document.querySelectorAll('[data-geometry-case]')) sec.style.width = `${sec.getBoundingClientRect().width + 1}px`
  })
  if (await loadStory(GEOMETRY_STORY_ID, `Tabs×尾端插槽${tagE4}`, { beforeSettle: patch })) await measureEndSlotGeometry(tagE4)
  if (original) await page.setViewportSize(original)
  // DS 不再掛遮罩、不畫 ⌄,前提(幾何的放不下 = 設計)照樣成立;會紅的是 W4-溢出回報
  const reds = failures.slice(before).filter((f) => f.startsWith('✗ W4-溢出回報 |') && f.includes(tagE4))
  if (reds.length === 0) w4ControlMisses.push(`W4-溢出回報 | ${tagE4}`)
  await page.addInitScript((flag) => {
    if (!location.search.includes(flag)) return
    const size = ResizeObserver.prototype.observe
    ResizeObserver.prototype.observe = function (el, options) { if (!el.matches('[data-tabs-end]')) size.call(this, el, options) }
  }, SLOT_DEAF)
  const tagDeaf = '〔對照 E5:觀察者收不到插槽〕'
  await measureEndSlotFollow(tagDeaf)
  const follow = (list) => list.filter((x) => x.includes(tagDeaf) && x.includes('跟著變')).length
  if (follow(failures) !== 1 || follow(passes) !== 1) w4ControlMisses.push(`W4-溢出回報 跟著變 | ${tagDeaf}(紅 ${follow(failures)}、綠 ${follow(passes)},應各 1)`)
}

// ── H:頁首控制項的中線 = 頁首中線、字與圖示的墨水中線不隨位置變(2026-12-17,BL-634)──────────────────────────────
// 要保證的性質(header-canonical.spec.md「3. Vertical rhythm」B 家族):頁首總高 = --chrome-header-height、含 1px 底線;
//   控制項中線離頁首頂 = 總高 ÷ 2(md 24 / lg 28,整數)→ 偶數高的控制項上緣落在整數像素,帶字的鈕跟圖示鈕畫出來同一條中線。
// 病根:總高含底線(border-box),沒有抵回那 1px 時置中格 = 47 / 55(奇數),28px 的鈕上緣 = 9.5,瀏覽器把字吸到整數列、
//   把圖示畫成跨兩列的半透明邊 → 帶字的鈕比圖示鈕高約 1px(workspace 實量 1.09px)。修法 = 上方 pt-px(chrome-header.tsx)。
//   (H3)每一個頁首框(單列 / leadingRail = <header> 本身;tabsSlot = 第一列)高 = token(相鄰頁首 / Sidebar 頂列的底線因此同一條線),
//        單列 / leadingRail 的底線 1px;tabsSlot 的第一列不畫線(線歸 TabsList,W1 管)。
//   (H1)框裡每個看得到的控制項(框的直屬子元素、鈕、連結、標題字;分頁列裡的不算)中線 − 框頂 = token ÷ 2(±0.01)。
//   (H2)墨水中線量法(差分,不受字型影響):同一個頁首裡帶字的鈕(字)與圖示鈕(圖示)各截圖、取墨水列(跟背景不同色的列,同色定義同 W1)的中點,兩者的差記 d。
//        A = 頁面位置歸整數(兩顆鈕各平移 round(頁首頂) − 頁首頂,只消掉範例在頁面上的位置,保留頁首自己的置中結果);
//        B = 再把鈕平移到下一個整數像素(上緣是 .5 → +0.5;已是整數 → +1)。兩次 d 相差 > 0.25 → 紅
//        (頁首把鈕放在整數像素時,B 只是整數平移,畫面逐像素相同,d 必相等)。平移用 position:relative + top,不改版面。
//   (H4)leadingRail 左格(BL-691;header-canonical.spec.md「`leadingRail` 左格」):
//        H4-左格:左格高 = 裡面最高的鈕、中線 = token ÷ 2(±0.01)、右邊線 1px、上緣離框頂與下緣離底線都 ≥ 1px。
//        H4-線段(看像素;展開、收合各量一次):左格右邊線那一欄(DPR 1,一欄 = 一個裝置像素)在頁首裡是線的列,
//        剛好等於左格上緣到下緣那一段。是不是線 = 跟往右 3 欄的背景差 ≥ MIN_DIVIDER_CONTRAST;底線那一列不算在內。
//        H4-同一欄(點左格裡的鈕、等側欄收合完):同一欄往底線下面 40 列都是線 = 側欄的右邊線。
//        儀器前提:底線那一列對它上面 2 列的背景差 ≥ MIN_DIVIDER_CONTRAST,不然分不出線與背景 = 儀器失效。
// 對照組(--selftest):注入 header{padding-top:0} = 修前 → H1 每個有底線的框都紅、H2 兩種密度各至少一對紅;
//   注入「左格撐滿頁首」→ 兩種密度的 H4-左格、H4-線段(展開與收合)都紅;注入「左格多寬 3px」→ 兩種密度的 H4-同一欄 都紅。
const HEADER_STORIES = [
  { id: 'design-system-patterns-header-anatomy--single-row', label: '單列' },
  { id: 'design-system-patterns-action-bar--structure', label: '動作列結構(三個頁首,字鈕 + 圖示鈕)', ink: true },
  { id: 'design-system-components-appshell-展示--primary-header', label: 'AppShell 主頁首(leadingRail)', railLine: true },
  { id: 'design-system-components-appshell-展示--primary-sidebar', label: 'AppShell 側欄頂列 + 頁首相鄰' },
  { id: 'design-system-patterns-header-anatomy--with-tabs', label: 'tabsSlot 第一列' },
]
const H_CONTROL = { tag: '〔對照 H:拿掉抵回底線的 1px〕', css: 'header{padding-top:0!important}' }
const H4_CONTROL = { tag: '〔對照 H4:左格撐滿頁首〕', css: 'header > [data-header-rail]{align-self:stretch!important;margin-top:-1px!important;padding-top:1px!important}' }
const H4_COLUMN_CONTROL = { tag: '〔對照 H4:左格多寬 3px〕', css: 'header > [data-header-rail]{width:calc(var(--sidebar-width-icon) + 3px)!important}' }
/** H4-同一欄:收合後往底線下面看幾列(側欄的右邊線) */
const RAIL_BELOW = 40
/** BL-653:拿掉左格記號 → H4-左格 必須記儀器失效並指名(不得整段跳過) */
const H4_MARKER_CONTROL_TAG = '〔對照 H4:左格記號拿掉〕'
const hControlMisses = []

/** 頁首框與框裡的控制項(story 已載入) */
async function readHeaderFrames() {
  return page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--chrome-header-height)'
    document.body.appendChild(probe)
    const token = probe.getBoundingClientRect().height
    probe.remove()
    const frames = []
    for (const el of document.querySelectorAll('[class~="h-[var(--chrome-header-height)]"]')) {
      const header = el.tagName === 'HEADER' ? el : (el.parentElement?.tagName === 'HEADER' && el === el.parentElement.firstElementChild ? el.parentElement : null)
      if (!header) continue
      const fr = el.getBoundingClientRect()
      // leadingRail 左格是裝鈕的容器(H4 量),不是控制項;裡面的鈕照樣在下面的 querySelectorAll 裡
      const railEl = el === header ? header.querySelector(':scope > [data-header-rail]') : null
      let rail = null
      if (railEl) {
        const rr = railEl.getBoundingClientRect(), cs = getComputedStyle(railEl)
        const heights = [...railEl.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height).filter((h) => h > 0)
        rail = { top: rr.top - fr.top, bottom: rr.bottom - fr.top, borderRight: parseFloat(cs.borderRightWidth) || 0,
          center: (rr.top + rr.bottom) / 2 - fr.top, control: heights.length ? Math.max(...heights) : null }
      }
      const seen = new Set()
      const controls = []
      for (const c of [...el.children, ...el.querySelectorAll('button, [role="button"], a, h1, h2, h3')]) {
        if (c === railEl || seen.has(c) || c.closest('[data-slot="tabs-list"]')) continue
        seen.add(c)
        const r = c.getBoundingClientRect()
        if (r.height < 8 || r.width < 1) continue
        controls.push({ name: `${c.tagName.toLowerCase()}${c.getAttribute('aria-label') ? `「${c.getAttribute('aria-label')}」` : (c.textContent || '').trim() ? `「${(c.textContent || '').trim().slice(0, 10)}」` : ''}`,
          h: r.height, center: (r.top + r.bottom) / 2 - fr.top })
      }
      frames.push({ mode: el === header ? (railEl ? 'leadingRail' : '單列') : 'tabsSlot 第一列',
        h: fr.height, top: fr.top, border: parseFloat(getComputedStyle(el).borderBottomWidth) || 0, token, controls, rail })
    }
    return frames
  })
}

/**
 * H4-線段 / H4-同一欄:leadingRail 左格右邊線那一欄(DPR 1)從框頂往下 rows 列,回傳是線的區段(相對框頂,不含底線那一列)。
 * 線 = 跟往右 3 欄的背景差 ≥ MIN_DIVIDER_CONTRAST。回傳 { error } = 儀器失效。
 */
async function railLineRuns(below) {
  const g = await page.evaluate(() => {
    const h = [...document.querySelectorAll('header[class~="h-[var(--chrome-header-height)]"]')].find((x) => x.querySelector(':scope > [data-header-rail]'))
    if (!h) return null
    const hr = h.getBoundingClientRect(), rr = h.querySelector(':scope > [data-header-rail]').getBoundingClientRect()
    return { x: Math.round(rr.right) - 1, top: Math.round(hr.top), h: Math.round(hr.height), railTop: Math.round(rr.top - hr.top), railBottom: Math.round(rr.bottom - hr.top) - 1 }
  })
  if (!g) return { error: '找不到 leadingRail 的頁首' }
  const rows = g.h + below
  const px = await grab({ x: g.x, y: g.top, width: 4, height: rows })
  const borderRow = g.h - 1
  if (channelDiff(px(3, borderRow), px(3, borderRow - 2)) < MIN_DIVIDER_CONTRAST) {
    return { error: `底線(${rgb(px(3, borderRow))})對背景(${rgb(px(3, borderRow - 2))})差 < ${MIN_DIVIDER_CONTRAST},分不出線與背景` }
  }
  const runs = []
  for (let y = 0; y < rows; y++) {
    if (y === borderRow || channelDiff(px(0, y), px(3, y)) < MIN_DIVIDER_CONTRAST) continue
    const last = runs[runs.length - 1]
    if (last && last[1] === y - 1) last[1] = y
    else runs.push([y, y])
  }
  return { inside: runs.filter(([a]) => a < borderRow), under: runs.filter(([a]) => a > borderRow), x: g.x, borderRow, want: [g.railTop, g.railBottom] }
}

const fmtRuns = (runs) => (runs.length === 0 ? '沒有線' : runs.map(([a, b]) => (a === b ? `y ${a}` : `y ${a}–${b}`)).join('、'))
const sameRun = (runs, [a, b]) => runs.length === 1 && runs[0][0] === a && runs[0][1] === b

/** H4-線段 量展開;點左格裡的鈕、等側欄收合完再量一次,並量 H4-同一欄(底線下面 RAIL_BELOW 列) */
async function measureRailLine(label) {
  const segment = (state, r) => record('H4-線段', `${label} ${state}:左格右邊線(x ${r.x})在頁首裡只有左格那一段 y ${r.want[0]}–${r.want[1]},離框頂與底線都有空`,
    sameRun(r.inside, r.want) && r.want[0] >= 1 && r.want[1] <= r.borderRow - 2, `是線的列:${fmtRuns(r.inside)}(相對框頂;底線在 y ${r.borderRow})`)
  const open = await railLineRuns(0)
  if (open.error) { instrumentFailures.push(`✗ H4-線段 | ${label} 展開 | ${open.error}`); return }
  segment('展開', open)
  const clicked = await page.evaluate(() => {
    const h = [...document.querySelectorAll('header[class~="h-[var(--chrome-header-height)]"]')].find((x) => x.querySelector(':scope > [data-header-rail]'))
    const b = h?.querySelector(':scope > [data-header-rail] button')
    const sb = document.querySelector('[data-app-shell-panel="menu"]')
    if (!b || !sb) return false
    window.__railOpenRight = sb.getBoundingClientRect().right
    b.click()
    return true
  })
  if (!clicked) { instrumentFailures.push(`✗ H4-同一欄 | ${label} | 找不到側欄,或左格裡沒有鈕可以收合它`); return }
  // 等「側欄收合完成」這個狀態本身(寬度過渡 200ms):已經比展開時窄、過渡動畫跑完,而且連兩個影格不再動(M32 第四題:不睡固定時間)。
  // 不拿「側欄右緣 = 左格右緣」當等待條件 —— 那是 H4-同一欄 要判的事。
  const settled = await page.waitForFunction(() => {
    const sb = document.querySelector('[data-app-shell-panel="menu"]')
    if (!sb) return false
    const w = window
    const right = sb.getBoundingClientRect().right
    // 同一影格可能連判兩次(主執行緒忙時),光看「沒再動」會在過渡中途就放行 —— 另外要求寬度的過渡動畫都跑完了
    const moving = document.getAnimations().some((m) => m.playState !== 'finished' && /width|left|right|transform/.test(m.transitionProperty ?? ''))
    const same = sb.getAttribute('data-state') === 'collapsed' && !moving && right < w.__railOpenRight - 1 && w.__railLast === right
    w.__railLast = right
    return same
  }, null, { timeout: 5000, polling: 'raf' }).then(() => true, () => false)
  if (!settled) { instrumentFailures.push(`✗ H4-同一欄 | ${label} 收合 | 5 秒內側欄沒有收合完([data-app-shell-panel="menu"] data-state=collapsed、寬度不再變)`); return }
  const closed = await railLineRuns(RAIL_BELOW)
  if (closed.error) { instrumentFailures.push(`✗ H4-同一欄 | ${label} 收合 | ${closed.error}`); return }
  segment('收合', closed)
  const wantUnder = [closed.borderRow + 1, closed.borderRow + RAIL_BELOW]
  record('H4-同一欄', `${label} 收合:同一欄(x ${closed.x})底線下面 ${RAIL_BELOW} 列都是側欄的右邊線`, sameRun(closed.under, wantUnder), `是線的列:${fmtRuns(closed.under)},應 ${fmtRuns([wantUnder])}`)
}

/** H2:一個頁首裡的字鈕 / 圖示鈕,在兩種平移下的墨水中線差 */
async function inkPairs() {
  const pairs = await page.evaluate(() => [...document.querySelectorAll('header[class~="h-[var(--chrome-header-height)]"]')].map((h, hi) => {
    const btns = [...h.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0)
    const t = btns.findIndex((b) => (b.textContent || '').trim() && !b.getAttribute('aria-label'))
    const i = btns.findIndex((b) => !(b.textContent || '').trim() && b.querySelector('svg'))
    return { hi, t, i, tLabel: t >= 0 ? btns[t].textContent.trim().slice(0, 8) : null, iLabel: i >= 0 ? btns[i].getAttribute('aria-label') : null }
  }).filter((p) => p.t >= 0 && p.i >= 0))
  const out = []
  for (const p of pairs) {
    const at = async (extra) => {
      const rects = await page.evaluate(({ hi, t, i, extra }) => {
        const h = document.querySelectorAll('header[class~="h-[var(--chrome-header-height)]"]')[hi]
        const btns = [...h.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0)
        const hTop = h.getBoundingClientRect().top
        const res = {}
        for (const [key, idx] of [['t', t], ['i', i]]) {
          const b = btns[idx]
          b.style.top = ''
          const pos = getComputedStyle(b).position
          if (pos !== 'static' && pos !== 'relative') return { error: `鈕是 position:${pos},平移量法不適用` }
          const internal = b.getBoundingClientRect().top - hTop
          const frac = internal - Math.floor(internal)
          const shift = (Math.round(hTop) - hTop) + (extra ? (frac > 0.001 ? 1 - frac : 1) : 0)
          b.style.position = 'relative'
          b.style.top = `${shift}px`
          let r
          if (key === 't') {
            const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
            let n; while ((n = w.nextNode())) if (n.textContent.trim()) break
            const range = document.createRange(); range.selectNodeContents(n); r = range.getBoundingClientRect()
          } else r = b.querySelector('svg').getBoundingClientRect()
          res[key] = { x: r.left, y: r.top, w: r.width, h: r.height, shift, internal }
        }
        return res
      }, { ...p, extra })
      if (rects.error) return rects
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const mid = async (r, pad) => {
        const clip = { x: Math.floor(r.x) - 1, y: Math.floor(r.y) - pad, width: Math.ceil(r.w) + 2, height: Math.ceil(r.h) + pad * 2 }
        const px = await grab(clip)
        const corners = [px(0, 0), px(clip.width - 1, 0), px(0, clip.height - 1), px(clip.width - 1, clip.height - 1)]
        const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4)
        // 墨水 = 跟背景(截圖四角平均)不同色:與 W1 同一個「同色」定義(channelDiff ≤ SAME_COLOR_TOLERANCE 算同色)
        let first = null, last = null
        for (let y = 0; y < clip.height; y++) {
          let ink = false
          for (let x = 0; x < clip.width && !ink; x++) ink = channelDiff(px(x, y), bg) > SAME_COLOR_TOLERANCE
          if (ink) { if (first == null) first = y; last = y }
        }
        return first == null ? null : clip.y + (first + last + 1) / 2
      }
      const tm = await mid(rects.t, 3), im = await mid(rects.i, 1)
      if (tm == null || im == null) return { error: `截圖裡找不到墨水(字 ${tm} / 圖示 ${im})` }
      return { d: (tm - rects.t.shift) - (im - rects.i.shift), internal: rects.t.internal }
    }
    const a = await at(false)
    const b = await at(true)
    out.push({ ...p, a, b })
  }
  return out
}

async function runHeaderRound(tag = '', beforeSettle = null, { stories = HEADER_STORIES, railLine = true } = {}) {
  for (const density of ['md', 'lg']) {
    for (const story of stories) {
      const label = `${story.label}〔${density}〕${tag}`
      if (!(await loadStory(story.id, label, { waitFor: 'header', beforeSettle, query: `&globals=${encodeURIComponent(`density:${density}`)}` }))) continue
      const frames = await readHeaderFrames()
      if (frames.length === 0) { instrumentFailures.push(`✗ H | ${label} | 找不到頁首框([class~="h-[var(--chrome-header-height)]"])`); continue }
      // 有左格的範例(railLine)一定要認得到左格:認不到 = 下面 H4-左格 會整段跳過,記儀器失效、不當通過
      if (story.railLine && !frames.some((f) => f.rail)) instrumentFailures.push(`✗ H4-左格 | ${label} | 有 leadingRail 的頁首裡找不到左格([data-header-rail])`)
      frames.forEach((f, k) => {
        const where = `${label} 框${k + 1}(${f.mode})`
        const wantBorder = f.mode === 'tabsSlot 第一列' ? 0 : 1
        record('H3', `${where} 高 = token ${fmt(f.token)}、底線 ${wantBorder}px`, Math.abs(f.h - f.token) <= 0.01 && f.border === wantBorder,
          `高 ${fmt(f.h)} / 底線 ${fmt(f.border)}px`)
        const off = f.controls.filter((c) => Math.abs(c.center - f.token / 2) > 0.01)
        if (f.controls.length === 0) instrumentFailures.push(`✗ H1 | ${where} | 框裡沒有量得到的控制項`)
        else record('H1', `${where} ${f.controls.length} 個控制項中線 = 總高 ÷ 2(${fmt(f.token / 2)})`, off.length === 0,
          off.map((c) => `${c.name} 高 ${fmt(c.h)} 中線 ${fmt(c.center)}(上緣 ${fmt(c.center - c.h / 2)})`).join(';'))
        if (f.rail) {
          const r = f.rail
          if (r.control === null) { instrumentFailures.push(`✗ H4-左格 | ${where} | 左格裡沒有鈕,量不到鈕高`); return }
          record('H4-左格', `${where} 左格高 = 鈕高 ${fmt(r.control)}、中線 = ${fmt(f.token / 2)}、右邊線 1px、不碰框頂與底線`,
            Math.abs(r.bottom - r.top - r.control) <= 0.01 && Math.abs(r.center - f.token / 2) <= 0.01 && r.borderRight === 1 && r.top >= 1 && f.h - f.border - r.bottom >= 1,
            `上緣 ${fmt(r.top)}、下緣 ${fmt(r.bottom)}(底線上緣 ${fmt(f.h - f.border)})、右邊線 ${fmt(r.borderRight)}px、中線 ${fmt(r.center)}`)
        }
      })
      if (story.railLine && railLine) await measureRailLine(label)
      if (!story.ink) continue
      const pairs = await inkPairs()
      if (pairs.length === 0) { instrumentFailures.push(`✗ H2 | ${label} | 沒有同一個頁首裡的字鈕 + 圖示鈕`); continue }
      for (const p of pairs) {
        const where = `${label} 頁首${p.hi + 1}「${p.tLabel}」vs「${p.iLabel}」`
        if (p.a.error || p.b.error) { instrumentFailures.push(`✗ H2 | ${where} | ${p.a.error ?? p.b.error}`); continue }
        record('H2', `${where} 墨水中線差不隨位置變(鈕上緣 ${fmt(p.a.internal)};A ${fmt(p.a.d)} / B ${fmt(p.b.d)})`, Math.abs(p.a.d - p.b.d) <= 0.25,
          `A(原位)字 − 圖示 = ${fmt(p.a.d)}、B(移到整數像素)= ${fmt(p.b.d)},差 ${fmt(Math.abs(p.a.d - p.b.d))} > 0.25:鈕不在整數像素,字與圖示往不同方向吸附`)
      }
    }
  }
}

if (!SELFTEST) {
  await runHeaderRound()
} else {
  const before = failures.length
  await runHeaderRound(H_CONTROL.tag, (p) => p.addStyleTag({ content: H_CONTROL.css }), { railLine: false })
  const reds = failures.slice(before)
  // 有底線的框(單列 / leadingRail)每一個都要紅;tabsSlot 第一列本來就沒有內距,不受這組影響
  const h1Red = reds.filter((f) => f.startsWith('✗ H1 |') && !f.includes('tabsSlot 第一列'))
  const h1Want = passes.filter((x) => x.startsWith('✓ H3 |') && x.includes(H_CONTROL.tag) && !x.includes('tabsSlot 第一列')).length
  if (h1Want === 0 || h1Red.length < h1Want) hControlMisses.push(`H1 | ${H_CONTROL.tag}(紅 ${h1Red.length} 個框,應 ${h1Want} 個)`)
  for (const density of ['md', 'lg']) {
    if (!reds.some((f) => f.startsWith('✗ H2 |') && f.includes(`〔${density}〕`))) hControlMisses.push(`H2 | ${H_CONTROL.tag}〔${density}〕(一對都沒紅)`)
  }
  // H4:只跑有 leadingRail 的範例;H 對照組那一趟不量線段(上面 railLine: true 只在這兩趟與正常量測)
  const before4 = failures.length
  await runHeaderRound(H4_CONTROL.tag, (p) => p.addStyleTag({ content: H4_CONTROL.css }), { stories: HEADER_STORIES.filter((x) => x.railLine) })
  const reds4 = failures.slice(before4)
  const before5 = failures.length
  await runHeaderRound(H4_COLUMN_CONTROL.tag, (p) => p.addStyleTag({ content: H4_COLUMN_CONTROL.css }), { stories: HEADER_STORIES.filter((x) => x.railLine) })
  const reds5 = failures.slice(before5)
  for (const density of ['md', 'lg']) {
    const full = `〔${density}〕${H4_CONTROL.tag}`, column = `〔${density}〕${H4_COLUMN_CONTROL.tag}`
    for (const [reds, inv, want] of [[reds4, 'H4-左格', full], [reds4, 'H4-線段', `${full} 展開`], [reds4, 'H4-線段', `${full} 收合`], [reds5, 'H4-同一欄', `${column} 收合`]]) {
      if (!reds.some((f) => f.startsWith(`✗ ${inv} |`) && f.includes(want))) hControlMisses.push(`${inv} | ${want}(沒紅)`)
    }
  }
  // 記號拿掉 → 兩種密度都要是「H4-左格 找不到左格」的儀器失效;這一趟的其他紅(左格被當成控制項,H1)不計
  const mark = { inst: instrumentFailures.length, fail: failures.length, pass: passes.length }
  await runHeaderRound(H4_MARKER_CONTROL_TAG, (p) => p.evaluate(() => document.querySelectorAll('[data-header-rail]').forEach((el) => el.removeAttribute('data-header-rail'))), { stories: HEADER_STORIES.filter((x) => x.railLine), railLine: false })
  const lost = instrumentFailures.splice(mark.inst)
  failures.splice(mark.fail)
  passes.splice(mark.pass)
  for (const density of ['md', 'lg']) {
    if (!lost.some((f) => f.startsWith('✗ H4-左格 |') && f.includes(`〔${density}〕${H4_MARKER_CONTROL_TAG}`))) hControlMisses.push(`H4-左格 | ${H4_MARKER_CONTROL_TAG}〔${density}〕(找不到左格卻沒記儀器失效)`)
  }
}

// ── X:右側面板窄的時候 × 仍在面板內、右邊留 loose(2026-12-19,BL-710)──────────────────────────────
// 要保證的性質(逐字,app-shell.spec.md「API skeleton」段 AppShellAside 的「標題下限」;檔頭 @implements):「右側整組 + 3 × loose ≤ widthRange.min 時,面板在 widthRange 裡任一寬,右側整組都不被擠出面板、× 右邊留標頭內距 loose」。
// 前提外那一格(寬鬆密度 lg 最窄 240 + 三顆:169 + 72 > 240,下限算到 0、× 擠進右內距 1px)規格寫明交消費端,不量;X 段 10 格都是標準密度 md、都在前提內。
// 起因:標題下限固定成 160 時,帶操作的面板窄時 × 被擠出面板、點不到(BL-710 規格核對,commit d0a066cd5),所以由面板最窄寬推導。
// 量法:AppShell 設計規格「狀態行為」(LayoutRuleDemo)用 URL args 把 Right panel 定在指定寬(rightMin / rightInitial),標頭右側操作 0–3 顆
//(rightActions;app-shell.spec.md「API skeleton」段 AppShellAside 的舉例);最窄 240(DS 預設)與 320(展示頁 ISSUE_DETAIL_WIDTH.min),另加最窄 240、開在 280。
// 每格量:面板寬 = 指定寬、操作顆數 = 指定顆數(不是 → 儀器失效,沒量到要保證的那一格)、× 右緣到面板右緣 = 解析後的 loose ±0.5、
// × 中心點 elementFromPoint 打得到 ×。
// 對照組(--selftest):標題下限改回固定 160 → 240/240 三顆、240/280 兩顆與三顆、320/320 三顆都必紅。
const X_STORY = 'design-system-components-appshell-設計規格--state-behavior'
const X_CASES = [
  ...[0, 1, 2, 3].map((n) => ({ min: 240, initial: 240, actions: n })),
  ...[2, 3].map((n) => ({ min: 240, initial: 280, actions: n })),
  ...[0, 1, 2, 3].map((n) => ({ min: 320, initial: 320, actions: n })),
]
const X_CONTROL = {
  tag: '〔對照:標題下限固定 160〕',
  css: 'aside[data-app-shell-panel="right"] header h2 { min-inline-size: 10rem !important; }',
  mustRed: ['240/240 三顆', '240/280 兩顆', '240/280 三顆', '320/320 三顆'],
}
const xLabel = (c) => `${c.min}/${c.initial} ${['零', '一', '兩', '三'][c.actions]}顆`
const xControlMisses = []
async function runAsideDismissRound(tag = '', beforeSettle = null) {
  for (const c of X_CASES) {
    const label = `X | 右側面板 ${xLabel(c)}${tag}`
    const query = `&args=rightMin:${c.min};rightInitial:${c.initial};rightActions:${c.actions};agentOpen:!false`
    if (!(await loadStory(X_STORY, label, { query, beforeSettle, waitFor: 'aside[data-app-shell-panel="right"] header button[aria-label="關閉"]' }))) continue
    const d = await page.evaluate(() => {
      const aside = document.querySelector('aside[data-app-shell-panel="right"]')
      const x = aside?.querySelector('header button[aria-label="關閉"]')
      if (!aside || !x) return { error: '找不到右側面板或它標頭的 ×' }
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;inline-size:var(--layout-space-loose)'
      aside.appendChild(probe)
      const loose = probe.getBoundingClientRect().width
      probe.remove()
      const a = aside.getBoundingClientRect()
      const b = x.getBoundingClientRect()
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      const group = aside.querySelector('[data-slot="app-shell-aside-header-actions"]')
      return {
        asideWidth: a.width, loose, inset: a.right - b.right, hit: !!hit && (hit === x || x.contains(hit)),
        actions: group ? group.querySelectorAll('button').length - 1 : 0,
        titleMin: getComputedStyle(aside.querySelector('header h2')).minInlineSize,
      }
    })
    if (d.error) { instrumentFailures.push(`✗ ${label} | ${d.error}`); continue }
    if (Math.abs(d.asideWidth - c.initial) > 0.5 || d.actions !== c.actions) {
      instrumentFailures.push(`✗ ${label} | 前提不成立:面板寬 ${fmt(d.asideWidth)}(要 ${c.initial})、操作 ${d.actions} 顆(要 ${c.actions})—— 沒量到要保證的那一格`)
      continue
    }
    record('X', `右側面板 ${xLabel(c)}${tag}:× 在面板內、右緣到面板右緣 = loose(標題下限 ${d.titleMin})`,
      Math.abs(d.inset - d.loose) <= 0.5 && d.hit, `× 右緣到面板右緣 ${fmt(d.inset)}(要 ${fmt(d.loose)})${d.hit ? '' : '、× 中心點打不到 ×'}`)
  }
}
if (!SELFTEST) {
  await runAsideDismissRound()
} else {
  const before = failures.length
  await runAsideDismissRound(X_CONTROL.tag, (p) => p.addStyleTag({ content: X_CONTROL.css }))
  const reds = failures.slice(before)
  for (const want of X_CONTROL.mustRed) {
    if (!reds.some((f) => f.startsWith('✗ X |') && f.includes(`${want}${X_CONTROL.tag}`))) xControlMisses.push(`X | ${want}${X_CONTROL.tag}(沒紅)`)
  }
}

// ── W3 大分頁的整列高(BL-1450)────────────────────────────────────────────
// 契約:header-canonical.spec.md W3 —— lg 分頁取代外框標頭,整列**含底線** = --chrome-header-height(md 48 / lg 56),分頁自己也是這個高,
// 選中底線的底 = 整列的底。量設計原則那一則的 lg 分頁。修前分頁 48 + 線 1 = 49。
// 對照組(--selftest):分頁不蓋住那 1px 線(margin-bottom 0)= 修前 → 兩種密度的整列高都紅。
const LG_ROW_STORY = 'design-system-components-tabs-設計原則--usage-guidance'
const lgRowControlMisses = []
async function runLgRowRound(tag = '', beforeSettle = null) {
  for (const [density, want] of [['md', 48], ['lg', 56]]) {
    const label = `Tabs lg ${density}${tag}`
    if (!(await loadStory(LG_ROW_STORY, label, { query: density === 'lg' ? '&globals=density:lg' : '', beforeSettle }))) continue
    const d = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--tab-height-lg)'
      document.body.appendChild(probe)
      const token = probe.getBoundingClientRect().height
      probe.remove()
      const tab = [...document.querySelectorAll('[data-slot="tabs-list"] [role="tab"][data-state="active"]')].find((t) => Math.abs(t.getBoundingClientRect().height - token) < 0.1)
      if (!tab) return { error: `找不到高 ${token} 的 lg 分頁` }
      const list = tab.closest('[data-slot="tabs-list"]').getBoundingClientRect(), t = tab.getBoundingClientRect()
      return { row: list.height, tab: t.height, lineGap: list.bottom - (t.bottom - parseFloat(getComputedStyle(tab, '::after').bottom)) }
    })
    if (d.error) { instrumentFailures.push(`✗ W3-整列高 | ${label} | ${d.error}`); continue }
    record('W3-整列高', `${label} 整列含底線 = ${want}`, Math.abs(d.row - want) <= 0.1, `整列 ${fmt(d.row)}、分頁 ${fmt(d.tab)}`)
    record('W3-選中線', `${label} 選中底線的底 = 整列的底`, Math.abs(d.lineGap) <= 0.1, `差 ${fmt(d.lineGap)}`)
  }
}
if (!SELFTEST) await runLgRowRound()
else {
  const tag = '〔對照:分頁不蓋住底線那 1px〕'
  await runLgRowRound(tag, (p) => p.addStyleTag({ content: '[data-slot="tabs-list"] [role="tab"]{margin-bottom:0!important}' }))
  for (const density of ['md', 'lg']) if (!failures.some((f) => f.startsWith(`✗ W3-整列高 | Tabs lg ${density}${tag}`))) lgRowControlMisses.push(`W3-整列高 | ${density}${tag}(沒紅)`)
}

// ── Output ──
console.log(`\n=== Header tabsSlot W1 / W2 / W3 Invariants Test ===`)
console.log(`PASS: ${passes.length}`)
console.log(`FAIL: ${failures.length}`)
// 計數列不印 INSTRUMENT-FAIL 標記字:那是「真的發生儀器失效」的機讀標記(lib/launch-browser.mjs),
// 印「INSTRUMENT-FAIL: 0」會讓讀標記的一方(meta-test)把乾淨的一趟誤判成儀器失效;真的失效時每一筆的訊息本身就帶著標記。
console.log(`儀器失效(沒量到): ${instrumentFailures.length}\n`)
if (passes.length > 0) console.log(passes.join('\n'))
if (w4Numbers) {
  // 給審核頁的數字(W4 一般量測):插槽 / ⌄ 與最後分頁的字、與捲動區的距離,鈕的寬高
  console.log('\n--- W4 量到的數字(px)---')
  for (const [key, d] of Object.entries(w4Numbers)) {
    if (!d || d.error) continue
    const e = d.endBtn, m = d.menuBtn
    console.log(`${key}: loose=${fmt(d.loose)}`
      + (e ? ` | 插槽 ${fmt(e.width)}×${fmt(e.height)},離捲動區 ${fmt(e.left - d.areaRight)}${d.lastText != null && !d.overflowGeom ? `、離最後分頁的字 ${fmt(e.left - d.lastText)}` : ''},離外框右 ${fmt(d.row.right - e.right)}` : ' | 無插槽')
      + (m ? ` | ⌄ ${fmt(m.width)}×${fmt(m.height)},離前一個 ${fmt(m.left - (e ? e.right : d.areaRight))},離外框右 ${fmt(d.row.right - m.right)}` : ''))
  }
}
if (failures.length > 0) {
  console.log('\n--- FAILURES ---')
  console.log(failures.join('\n'))
}
if (instrumentFailures.length > 0) {
  console.log('\n--- 儀器失效(沒量到,不是產品裁決;但這次不能算通過)---')
  console.log(instrumentFailures.join('\n'))
}

await browser.close()
await served.stop()

if (instrumentFailures.length > 0) {
  console.error(`\n✗ ${instrumentFailures.length} 則 story 沒有量到(儀器失效)—— ${SELFTEST ? '對照組不成立' : '不變條件未驗'},exit 1。`)
  process.exit(1)
}
if (SELFTEST) {
  const missing = []
  for (const control of BASELINE_CONTROLS) {
    for (const story of OVERFLOW_STORIES) {
      if (control.expectInstrument) {
        const e = expectedInstrument.find((x) => x.key === `${story.label}${control.tag}`)
        if (!e || !e.ok) missing.push(`儀器失效 | ${story.label}${control.tag}(遮罩沒掛上卻量了、或留下判定)`)
        continue
      }
      const key = `${control.expectRed} | ${story.label}${control.tag}`
      if (!failures.some((f) => f.startsWith(`✗ ${key}`))) missing.push(key)
    }
  }
  for (const story of OVERFLOW_STORIES) {
    const key = `W2-溢出 | ${story.label}${INSET_CONTROL.tag}`
    if (!failures.some((f) => f.startsWith(`✗ ${key}`))) missing.push(key)
  }
  const w3 = failures.filter((f) => /W3-[ab]/.test(f))
  if (w3.length < 2) missing.push(`W3-a / W3-b | 清空 overlay(只紅了 ${w3.length} 條)`)
  const w3Clip = failures.filter((f) => f.includes('W3-外層裁切'))
  if (w3Clip.length !== 3) missing.push(`W3-外層裁切 | 在視窗外把小鈕拿掉(只紅了 ${w3Clip.length} / 3 條)`)
  const w3Move = (list, control) => list.filter((x) => x.includes('W3-跟著移動') && x.includes(control))
  const deafGreen = w3Move(passes, W3_CONTROLS.DEAF), boxRed = w3Move(failures, W3_CONTROLS.CONTENT_BOX)
  if (deafGreen.length > 0 || w3Move(failures, W3_CONTROLS.DEAF).length === 0) missing.push(`W3-跟著移動 | 觀察者收不到鄰居的變化(還綠 ${deafGreen.length} 條:${deafGreen.join(';')})`)
  if (boxRed.length !== 1 || !boxRed[0].includes('多了自己的小鈕')) missing.push(`W3-跟著移動 | 尺寸只看內容寬(應該只紅「多了自己的小鈕」,紅了 ${boxRed.length} 條:${boxRed.join(';')})`)
  missing.push(...w4ControlMisses)
  missing.push(...menuEdgeControlMisses)
  missing.push(...hControlMisses)
  missing.push(...xControlMisses)
  missing.push(...lgRowControlMisses)
  if (!PARITY_OK) missing.push('能力等價 | 對照組(見上方 ✗ selftest 能力等價)')
  if (missing.length === 0) {
    console.log(`\n✓ selftest:灰線畫回遮罩內 → W1-連續 兩則都紅;灰線蓋到選中底線上 → W1-選中底線 兩則都紅;遮罩沒掛上 → 兩則都是儀器失效(不是綠);內距搬回 tablist → W2-溢出 兩則都紅;menu 捲動區退回修前 → W2-溢出 撐到邊兩條與 W4 menu 格都紅;清空 overlay → W3 兩條都紅;觀察者收不到鄰居的變化 → W3-跟著移動 每一條都紅;尺寸只看內容寬 → 只紅「多了自己的小鈕」;在外層視窗外把小鈕拿掉 → W3-外層裁切 三條都紅;尾端插槽 E1 距離 / E2 順序 / E3 灰線 / E4 溢出回報各自紅;拿掉抵回底線的 1px → H1 每個有底線的頁首框、H2 兩種密度都紅;左格撐滿頁首 → H4-左格、H4-線段(展開與收合)兩種密度都紅;左格多寬 3px → H4-同一欄 兩種密度都紅;左格記號拿掉 → H4-左格 兩種密度都記儀器失效;右側面板標題下限改回固定 160 → X 窄面板帶操作的四格都紅;大分頁不蓋住底線那 1px → W3-整列高 兩種密度都紅 —— 儀器有效`)
    process.exit(0)
  }
  console.log(`\n✗ selftest:下列對照組該紅卻沒紅 —— 那一段的綠燈不算證據:\n  ${missing.join('\n  ')}`)
  process.exit(1)
}
if (!PARITY_OK) failures.push('✗ 能力等價 | header-canonical.spec.md 能力表 ↔ 元件型別(見最上方)')
if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} invariant(s) failed. Block commit.`)
  process.exit(1)
}
console.log(`\n✓ All ${passes.length} invariants pass.`)
process.exit(0)
