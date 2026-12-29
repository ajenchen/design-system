#!/usr/bin/env node
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#3. Vertical rhythm 「**B 家族**:`h-[var(--chrome-header-height)]`」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#7. Element contract(實作層,2026-05-20) 「**量測記號(不帶樣式;2026-12-19,BL-710)**:ChromeHeader 三種模式的 `<header>` 都帶 `data-slot="chrome-header"`,帶 `tabsSlot` 時固定高的第一列另帶 `data-slot="chrome-header-row"`;AppShell 的頁首欄 / 全域頁首欄外層帶 `data-app-shell-header="page"` / `"global"`」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#7. Element contract(實作層,2026-05-20) 「記號改名或拿掉 → 對照表產生器 `scripts/tools/ui-geometry-contract.mjs` 紅」
// @implements packages/design-system/src/components/Menu/menu-item.spec.md#Size 「單行高度對齊 field-height token」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#搜尋框 / 標題(列裡可壓縮的項目;搜尋框 2026-09-16、標題 2026-12-04、會縮不撐開的下拉 2026-12-05 BL-183) 「| 搜尋框 / 標題 ↔ 操作群間距 | `--layout-space-loose`(標準 16px / 寬鬆 24px)」
/**
 * UI 幾何對照表產生器(2026-12-19,BL-710)。
 * 輸出 packages/design-system/tools/ui-geometry/contract.json(隨 npm 出貨;量具與判定在同資料夾 index.mjs)。
 *
 * 「新增一條幾何規格只加一列」:下面 SOURCES 每一列 = 對照表一列;值一律從規格原句 / componentMeta / token CSS 讀出,這裡不寫任何 px。
 *   - 每一列帶規格出處:檔案 + 段落標題 + 逐字原句;原句不在那一段 → 紅(規格改了句子,這張表跟著改,不默默用舊判準)
 *   - token 名從原句裡讀(`var(--x)` 或 `--x` 寫法);不在 DS token CSS 裡定義 → 紅
 *   - 側欄列的尺寸檔 = 元件 componentMeta 的 sizes 鍵(scripts/lib/component-meta.mjs 讀),每檔的 token = 原句說的 field-height 那一族
 *   - 圓角 = radius.spec.md「四檔」表(scripts/lib/token-allow-sets.mjs parseRadiusScale,與 DS 圓角閘同一份讀法)
 *   - 選擇器靠的 DOM 記號(data-slot="chrome-header" 等)必須真的寫在元件原始碼裡,不在 → 紅
 *
 * 用法:node scripts/tools/ui-geometry-contract.mjs [--check]
 *   --check:重新產生、與已提交的 contract.json 逐位元組比;不同 → exit 1 並指名(PR CI:scripts/tests/test-audit-consumer-a11y.mjs --decision-table 呼叫 buildUiGeometryContract 比對)
 */
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseRadiusScale } from '../lib/token-allow-sets.mjs'
import { readComponentMeta } from '../lib/component-meta.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { validateUiGeometryContract, UI_GEOMETRY_CONTRACT_VERSION } from '../../packages/design-system/tools/ui-geometry/index.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const CONTRACT_PATH = 'packages/design-system/tools/ui-geometry/contract.json'
const TOKENS_DIR = 'packages/design-system/src/tokens'

// 主內容區最上面的 <div> 手刻頁首(chrome-header-height 第四個選擇器;BL-740):第一個子項,或它包的那一層裡的第一個
const PAGE_TOP_DIV = ':not(header):not([data-slot]):not([role="toolbar"]):has(:is(h1, h2, h3, h4, h5, h6, [role="heading"]))'
const PAGE_TOP_DIV_HEADER = `#app-shell-main > :first-child${PAGE_TOP_DIV}, #app-shell-main > :first-child > :first-child${PAGE_TOP_DIV}`

/**
 * 開關、勾選框、單選圓點畫成 `<button role="…">`,但尺寸走自己的刻度(switch.spec.md「尺寸」軌道高 20),不是欄位高的控件,也不是一列 → 量按鈕高、量列高的規則都不選。
 * SegmentedControl 的每一項也是 role="radio",它是欄位高:Radix 給它的 data-state 是 on / off,單選圓點是 checked / unchecked,靠這個分開。
 */
const NOT_SELECTION_MARK = ':not([role="switch"], [role="checkbox"], [role="radio"]:is([data-state="checked"], [data-state="unchecked"]))'

// ── 來源表:一列 = 一條幾何規格 ──────────────────────────────────────────────────────────────
export const SOURCES = [
  {
    id: 'radius-usage',
    kind: 'radius',
    text: '圓角照用途(四檔)',
    spec: 'packages/design-system/src/tokens/radius/radius.spec.md',
    section: '四檔',
    quote: '| `rounded-lg` | `--radius-lg` | 8px | 浮層外殼:Dialog、Popover、DropdownMenu、HoverCard、Command、Toast | 浮層外殼(Tooltip 除外) |',
  },
  {
    id: 'chrome-header-height',
    kind: 'box-height-token',
    text: '常駐頁首(ChromeHeader、AppShell 的頁首欄、橫排帶底線的手刻 <header>)總高 = 頁首高 token',
    spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md',
    section: '3. Vertical rhythm',
    quote: '**B 家族**:`h-[var(--chrome-header-height)]`',
    targets: [
      // ChromeHeader(含 SidebarHeader);帶 tabsSlot 時量第一列(分頁那一列另算)
      { select: '[data-slot="chrome-header"]', part: ':scope > [data-slot="chrome-header-row"]', marker: { file: 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', text: 'data-slot="chrome-header"' } },
      // AppShell 的頁首欄 / 全域頁首欄裡不是 ChromeHeader 的頁首(手刻的 <header className="h-12">)
      { select: '[data-app-shell-header] > :not([data-slot="chrome-header"]):not(:has([data-slot="chrome-header"]))', marker: { file: 'packages/design-system/src/components/AppShell/app-shell.tsx', text: 'data-app-shell-header=' } },
      // 不在 AppShell 頁首欄、也沒用 ChromeHeader 的手刻頁首(BL-710 修正輪):B 家族的樣子 = <header> 元素(see[0])、橫排、帶底線(see[1]「總高含 1px 底線」)。
      // 浮層的 A 家族標頭(SurfaceHeader)另有自己的規格,不量;bar = 量具只收「橫排而且有底線」的那幾個
      { select: 'header:not([data-slot="chrome-header"]):not([data-slot="surface-header"]):not(:has([data-slot="chrome-header"])):not([data-app-shell-header] > *)', bar: true },
      // 主內容區最上面用 <div> 手刻的頁首(BL-740):沒有語意記號,用量得到的性質認 —— AppShell 主內容區(#app-shell-main,see[2])的第一個子項
      //(或它包的那一層裡的第一個)、不是 <header>(上一列已量)也不是 DS 元件(帶 data-slot / role="toolbar" 的各有自己的高度規格)、
      // 裡面有標題(h1–h6 / role="heading";列表第一列、分隔線沒有標題,不量)、而且橫排帶底線(bar)。沒有標題元素的 <div> 頁首量不到(記在 BL-740)
      { select: PAGE_TOP_DIV_HEADER, bar: true, marker: { file: 'packages/design-system/src/components/AppShell/app-shell.tsx', text: 'id="app-shell-main"' } },
    ],
    see: [
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '7. Element contract', quote: 'ChromeHeader 內部用 `<header>` element(非 `<div>`)' },
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '3. Vertical rhythm', quote: '**總高含 1px 底線**' },
      { spec: 'packages/design-system/src/components/AppShell/app-shell.spec.md', section: 'Main slot', quote: 'Main 內塞什麼(table / field / card / page header / list)由產品決定' },
    ],
    // 選擇器靠的其餘記號(header-canonical.spec.md「7. Element contract」量測記號那一段逐個列):第一列、AppShell 兩欄各自的值
    markers: [
      { file: 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', text: 'data-slot="chrome-header-row"' },
      { file: 'packages/design-system/src/components/AppShell/app-shell.tsx', text: 'data-app-shell-header="page"' },
      { file: 'packages/design-system/src/components/AppShell/app-shell.tsx', text: 'data-app-shell-header="global"' },
    ],
  },
  {
    id: 'chrome-header-control-height',
    kind: 'box-height-token',
    text: '常駐頁首標題列的按鈕與下拉觸發鈕高度 = sm 欄位高',
    spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md',
    section: 'Layer 1 — Token shared',
    quote: '`--field-height-sm`(button sm 透過 button family 連動)',
    controlsOf: 'chrome-header-height',
    select: `button${NOT_SELECTION_MARK}, [role="combobox"]`,
    see: [
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '4. Dismiss icon button', quote: 'header 內**所有 field-height 控件**(Button / Input / Select / SegmentedControl / Combobox 等)一律 `sm`' },
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '4.5 Chrome header avatar SSOT', quote: 'Chrome header avatar = **24px,density-fixed,row-size-fixed**' },
    ],
    markers: [{ file: 'packages/design-system/src/components/Avatar/avatar.tsx', text: 'data-avatar-size=' }],
  },
  {
    id: 'sidebar-row-height',
    kind: 'row-height-tier',
    text: '側欄單行的列高 = 該尺寸的欄位高(大頭像的列與頭像取大的)',
    spec: 'packages/design-system/src/components/Menu/menu-item.spec.md',
    section: 'Size',
    quote: '單行高度對齊 field-height token',
    see: [
      { spec: 'packages/design-system/src/components/Sidebar/sidebar.spec.md', section: 'Size', quote: 'sm/md/lg 三個 size 的 row height / text size / icon size 跟 `TreeView` / `MenuItem` 完全一致' },
      { spec: 'packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md', section: '列的上下留白', quote: '同一條公式把欄位高換成「欄位高與頭像取大的」(`--item-row-min-h`' },
    ],
    // SidebarMenuButton(含 className 覆寫)與 SidebarMenuItem 裡手刻的列(直接放 <a> / <button>)
    select: '[data-sidebar="menu-button"], [data-sidebar="menu-item"] > :is(a, button):not([data-sidebar])' + NOT_SELECTION_MARK,
    sizesFrom: { file: 'packages/design-system/src/components/Sidebar/sidebar.tsx', exportName: 'sidebarMeta' },
    paddingFrom: 'packages/design-system/src/components/Field/field-wrapper.tsx',
    tierTokenFamily: 'field-height',
    minTokenFrom: 2, // see[1] 原句裡的 token
    markers: ['data-sidebar="menu-button"', 'data-sidebar="menu-item"', 'data-sidebar-size={size}']
      .map((text) => ({ file: 'packages/design-system/src/components/Sidebar/sidebar.tsx', text })),
  },
  {
    id: 'compressible-action-gap',
    kind: 'compressible-action-gap',
    text: '列裡可壓縮的項目(搜尋框 / 下拉 / B 家族頁首的標題)↔ 它後面第一個看得見的操作(按鈕 / 連結,單一顆也算;頁首只有 × 時 × 就是操作):間距至少一個 loose',
    spec: 'packages/design-system/src/patterns/action-bar/action-bar.spec.md',
    section: '搜尋框 / 標題',
    quote: '| 搜尋框 / 標題 ↔ 操作群間距 | `--layout-space-loose`(標準 16px / 寬鬆 24px);標題列在 `ChromeHeader`(`gap-2`)裡時標題補 `margin-inline-end` 到 loose,標題在按鈕前一個 loose 才截斷 |',
    see: [
      { spec: 'packages/design-system/src/patterns/action-bar/action-bar.spec.md', section: '搜尋框 / 標題', quote: '**搜尋框與標題是「可壓縮的項目」的兩例**' },
      // 標題那一半(BL-710 第二輪):B 家族頁首的標題列「標題 + 右側操作」的間距只住 action-bar 這一列;右側操作區 =〔操作 …〕〔分隔線〕〔×〕(只有 × 也是)
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '5. Title typography', quote: 'B 家族標題列(標題 + 右側操作)空間不足時標題怎麼縮、怎麼截斷、按鈕怎麼收、兩者間距多少 → 只住 `../action-bar/action-bar.spec.md`「搜尋框 / 標題」' },
      { spec: 'packages/design-system/src/patterns/header-canonical/header-canonical.spec.md', section: '4. Dismiss icon button', quote: '**右側操作區**(兩個家族同一套規則):〔操作 …〕〔分隔線〕〔×〕,× 永遠最右' },
    ],
    surface: { spec: 'packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md', section: 'SurfaceHeader', quote: '`flex items-center gap-2 shrink-0`' },
    // 可壓縮的項目 = 能打字的欄位與下拉(role=combobox;DS 欄位的外框 = [data-field-mode]);操作 = 按鈕 / 連結。
    // 判的是「項目行尾 → 後面第一個看得見的操作行首」這段距離,操作有沒有包一層、是單一顆還是一組都不影響。
    fieldSelect: 'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], [role="searchbox"], [role="combobox"]',
    fieldRootSelect: '[data-field-mode]',
    // 標題 = B 家族頁首(ChromeHeader、AppShell 的頁首欄 / 全域頁首欄)裡的標題元素;浮層的 A 家族標題列照 overlay-surface.spec.md,不在這一列
    titleSelect: ':is([data-slot="chrome-header"], [data-app-shell-header]) :is(h1, h2, h3, h4, h5, h6, [role="heading"])',
    actionSelect: 'button, [role="button"], a[href]',
    // 只開對話框的搜尋框是按鈕(同一列「例外」那一句):寫的人用 data-opens-dialog 明講、而且值是空的才算,跟按鈕至少留按鈕間距;
    // 沒有標記的(還沒打字的搜尋框、產品自己寫的日期欄)照可壓縮的項目量 —— 從外面看不出一個空的框打不打得進字。
    // 不看唯讀:DS 的 Input 唯讀又沒有值時改畫「-」、頁面上沒有輸入框,照唯讀判就沒有合法寫法。日期 / 下拉的觸發器是 role=combobox,不在內
    opener: {
      select: 'input[data-opens-dialog][aria-haspopup="dialog"]:not([role="combobox"])',
      spec: 'packages/design-system/src/patterns/action-bar/action-bar.spec.md', section: '搜尋框 / 標題', quote: '跟旁邊的按鈕用 `gap-2`',
    },
    markers: [
      { file: 'packages/design-system/src/components/Input/input.tsx', text: 'data-field-mode=' },
      { file: 'packages/design-system/src/patterns/overlay-surface/overlay-surface.tsx', text: 'data-slot="surface-header"' },
      { file: 'packages/design-system/src/components/Dialog/dialog.tsx', text: '<Button data-dismiss' },
      { file: 'packages/design-system/src/patterns/header-canonical/chrome-header.tsx', text: 'data-slot="chrome-header"' },
      { file: 'packages/design-system/src/components/AppShell/app-shell.tsx', text: 'data-app-shell-header=' },
    ],
  },
]

class ContractSourceError extends Error {}
const read = (rel) => {
  const path = join(ROOT, rel)
  if (!existsSync(path)) throw new ContractSourceError(`來源檔不存在:${rel}`)
  return readFileSync(path, 'utf8')
}

/** 段落:標題文字(去掉 #)是 section 的那一行,到下一個同級或更高級的標題為止 */
export function sectionText(markdown, section, where) {
  const lines = markdown.split('\n')
  // 標題完全相同,或標題 = section + 括號說明(「四檔(唯一住處;…)」寫成「四檔」;與 implements-trace 的段名寫法一致)
  const title = (l) => l.replace(/^#{1,6} /, '').trim()
  const start = lines.findIndex((l) => /^#{1,6} /.test(l) && (title(l) === section || title(l).startsWith(`${section}(`) || title(l).startsWith(`${section}\uFF08`)))
  if (start < 0) throw new ContractSourceError(`${where} 找不到段落「${section}」`)
  const level = lines[start].match(/^#+/)[0].length
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6}) /)
    if (m && m[1].length <= level) { end = i; break }
  }
  return lines.slice(start + 1, end).join('\n')
}

function citeOf({ spec, section, quote }) {
  const body = sectionText(read(spec), section, spec)
  if (!body.includes(quote)) throw new ContractSourceError(`${spec}「${section}」裡找不到原句「${quote}」—— 規格改了句子,先照新句子改產生器的來源表`)
  return `${spec}#${section}`
}

let tokenCssCache = null
function tokenDefined(token) {
  if (!tokenCssCache) {
    const files = []
    const walk = (rel) => { for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) { const p = `${rel}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith('.css')) files.push(p) } }
    walk(TOKENS_DIR)
    tokenCssCache = files.map(read).join('\n')
  }
  return new RegExp(`(^|[\\s{;])${token.replace(/[-]/g, '\\-')}\\s*:`, 'm').test(tokenCssCache)
}
const tokensIn = (quote) => [...new Set([...quote.matchAll(/(--[a-z][a-z0-9-]*[a-z0-9])/g)].map((m) => m[1]))]
function oneToken(quote, where) {
  const found = tokensIn(quote)
  if (found.length !== 1) throw new ContractSourceError(`${where}:原句裡要剛好一個 token,實得 ${found.length} 個(${found.join(' / ') || '無'})`)
  return found[0]
}
function requireTokenDefined(token, where) {
  if (!tokenDefined(token)) throw new ContractSourceError(`${where}:token ${token} 不在 ${TOKENS_DIR} 的任何 CSS 裡定義`)
}
function requireMarker({ file, text }, where) {
  if (!read(file).includes(text)) throw new ContractSourceError(`${where}:選擇器靠的記號 ${text} 不在 ${file} 裡(元件改了 DOM,對照表的選擇器要跟著改)`)
}

/** 產生對照表(純讀檔;丟 ContractSourceError = 來源讀不懂) */
export function buildUiGeometryContract() {
  const rules = SOURCES.map((src) => {
    const where = `來源表「${src.id}」`
    const base = { id: src.id, kind: src.kind, text: src.text, spec: citeOf(src), quote: src.quote }
    if (src.see) base.see = src.see.map((s) => ({ spec: citeOf(s), quote: s.quote }))
    for (const marker of [...(src.markers ?? []), ...(src.targets ?? []).map((t) => t.marker).filter(Boolean)]) requireMarker(marker, where)
    if (src.kind === 'radius') return base
    if (src.kind === 'box-height-token') {
      const token = oneToken(src.quote, where)
      requireTokenDefined(token, where)
      if (src.controlsOf) return { ...base, token, controlsOf: src.controlsOf, select: src.select }
      return { ...base, token, targets: src.targets.map(({ select, part, bar }) => ({ select, ...(part ? { part } : {}), ...(bar ? { bar: true } : {}) })) }
    }
    if (src.kind === 'row-height-tier') {
      const meta = readComponentMeta(read(src.sizesFrom.file), { exportName: src.sizesFrom.exportName })
      if (!meta.found || meta.error || !meta.meta?.sizes) throw new ContractSourceError(`${where}:讀不到 ${src.sizesFrom.file} ${src.sizesFrom.exportName}.sizes(${meta.error ?? '沒有這個 componentMeta'})`)
      if (!src.quote.includes(src.tierTokenFamily)) throw new ContractSourceError(`${where}:原句沒有提到 ${src.tierTokenFamily}`)
      // Sidebar → ROW_PADDING_BY_SIZE → fieldRowPaddingY。只取列本身用的完整 class，不重寫內距公式。
      const fields = read(src.paddingFrom).match(/^export const fieldRowPaddingY\b[^=]*=\s*\{([^{}]+)\}/m)
      if (!fields) throw new ContractSourceError(`${where}:讀不到 ${src.paddingFrom} fieldRowPaddingY`)
      const padding = [...fields[1].matchAll(/\b(\w+)\s*:\s*(['"])(py-\[[^\s'"]+\])\2/g)]
      requireMarker({ file: src.sizesFrom.file, text: 'size: ROW_PADDING_BY_SIZE,' }, where)
      const tiers = Object.keys(meta.meta.sizes).map((size) => {
        const token = `--${src.tierTokenFamily}-${size}`
        requireTokenDefined(token, where)
        const matches = padding.filter(([, key]) => key === size)
        const paddingClass = matches[0]?.[3]
        if (matches.length !== 1) throw new ContractSourceError(`${where}:fieldRowPaddingY.${size} 需要唯一的列內距 class`)
        requireMarker({ file: 'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx', text: `fieldRowPaddingY.${size}` }, where)
        return { size, token, paddingClass }
      })
      const minToken = oneToken(src.see[src.minTokenFrom - 1].quote, where)
      return { ...base, select: src.select, tiers, minToken, sizesFrom: `${src.sizesFrom.file} ${src.sizesFrom.exportName}.sizes` }
    }
    if (src.kind === 'compressible-action-gap') {
      const units = Number(src.surface.quote.match(/\bgap-(\d+)\b/)?.[1])
      if (!(units > 0)) throw new ContractSourceError(`${where}:SurfaceHeader 原句讀不到 gap 刻度`)
      const surface = { spec: citeOf(src.surface), quote: src.surface.quote, units }
      const token = oneToken(src.quote, where)
      requireTokenDefined(token, where)
      const openerUnits = src.opener && Number(src.opener.quote.match(/\bgap-(\d+)\b/)?.[1])
      if (src.opener && !(openerUnits > 0)) throw new ContractSourceError(`${where}:只開對話框的搜尋框那一句讀不到 gap 刻度`)
      return { ...base, token, surface, fieldSelect: src.fieldSelect, fieldRootSelect: src.fieldRootSelect, ...(src.titleSelect ? { titleSelect: src.titleSelect } : {}), actionSelect: src.actionSelect, ...(src.opener ? { opener: { select: src.opener.select, spec: citeOf(src.opener), quote: src.opener.quote, units: openerUnits } } : {}) }
    }
    throw new ContractSourceError(`${where}:kind ${src.kind} 不認得`)
  })
  const contract = {
    $comment: `由 scripts/tools/ui-geometry-contract.mjs 從規格原句、元件 componentMeta 與 token CSS 產生,不手改(--check 在 PR CI 驗)。量具與判定:同資料夾 index.mjs。`,
    version: UI_GEOMETRY_CONTRACT_VERSION,
    radiusScale: parseRadiusScale(read('packages/design-system/src/tokens/radius/radius.spec.md')),
    rules,
  }
  return validateUiGeometryContract(contract)
}

export const serializeContract = (contract) => `${JSON.stringify(contract, null, 2)}\n`

/** --check 的判定:已提交的與重新產生的逐位元組相同 → null;否則回一句原因 */
export function contractDrift() {
  const want = serializeContract(buildUiGeometryContract())
  const path = join(ROOT, CONTRACT_PATH)
  if (!existsSync(path)) return `${CONTRACT_PATH} 不存在 —— 跑 node scripts/tools/ui-geometry-contract.mjs`
  return readFileSync(path, 'utf8') === want ? null : `${CONTRACT_PATH} 跟規格 / componentMeta 重新產生的不一樣 —— 跑 node scripts/tools/ui-geometry-contract.mjs 重產後一起提交`
}

if (isDirectRun(import.meta.url)) {
  try {
    if (process.argv.includes('--check')) {
      const drift = contractDrift()
      if (drift) { console.log(`✗ ${drift}`); process.exit(1) }
      console.log(`✓ ${CONTRACT_PATH} 與規格 / componentMeta 一致`)
    } else {
      const contract = buildUiGeometryContract()
      writeFileSync(join(ROOT, CONTRACT_PATH), serializeContract(contract))
      console.log(`✓ 寫入 ${CONTRACT_PATH}:${contract.rules.length} 列(${contract.rules.map((r) => r.id).join('、')})`)
    }
  } catch (e) {
    if (e instanceof ContractSourceError) { console.log(`✗ ${e.message}`); process.exit(1) }
    throw e
  }
}
