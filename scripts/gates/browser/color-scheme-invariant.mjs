#!/usr/bin/env node
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「Chromium 先看會捲的那個元素自己的 `background-color` 亮不亮,不管它多透明」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`scrollbar-color` 一律是 `auto`,所以 Chrome / Edge 的捲軸配色**完全由 `color-scheme` 決定**。」
// @implements packages/design-system/src/tokens/color/forced-colors.spec.md#強制高對比(forced-colors) 「一般模式分得出來的選中狀態,強制高對比下也要分得出來」
/**
 * `color-scheme` 必須跟著 theme 走(2026-09-12)
 *
 * user 截圖:dark mode 的 DataTable 右側捲軸是**亮色**的,跟 DS 的 token 對不上。
 *
 * 根因不在 token:`--scrollbar-track` / `--scrollbar-thumb` 一直都跟著 dark 翻
 * (實測 light `oklch(0 0 0 / 4%)` → dark `oklch(1 0 0 / 8%)`)。問題是**沒有人在用它們** ——
 * DataTable 走原生捲軸,`data-table.css` 的 `scrollbar-color` 一律是 `auto`
 * (不用 `::-webkit-scrollbar` 客製的理由見該檔:它會把 overlay 捲軸強制變成佔版面的捲軸)。
 * 於是捲軸長相完全由瀏覽器決定,而瀏覽器看的是 CSS 的 `color-scheme`。
 * 在這之前整個 DS 從沒宣告過 `color-scheme`,計算值是 `normal` → 永遠畫亮版。
 *
 * 這支閘驗兩件事:
 *   C1 根層與巢狀 theme 邊界的 `color-scheme` 計算值都等於該處的 theme
 *   C2 **瀏覽器真的照做**了 —— 放一個完全不吃我們樣式的原生控制項當觀測器,
 *      light 與 dark 下它的主要像素色必須不同。只驗 C1 等於相信宣告會生效,不是證據。
 *   C3 **捲軸沒有兩個 owner**(2026-09-14 加)。同一支捲軸的軌道與 V/H 交會方塊若一個走原生
 *      (`scrollbar-color` 是 `auto`)、另一個吃 DS token
 *      (`::-webkit-scrollbar-corner { background: var(--...) }`),兩者由不同的人畫,
 *      **結構上不可能同色**。錨:user 2026-09-14 回報右下角方塊跟軌道不同色;根因是
 *      2026-09-08 把軌道改回原生時,corner 那條 token 規則變成孤兒卻沒一起拿掉。
 *   C4 **自動隱藏的捲軸,滑塊跟著 theme**(2026-12-24)。macOS 預設就是這種捲軸(不佔版面、捲動時才浮出)。它的滑塊畫黑還是畫白,
 *      Chromium 先看**捲動元素自己的底色**:不是全透明就只比亮度(超過 0.5 = 淺底 → 黑滑塊),不算透明度、不看祖先、不看
 *      `background-image`;沒有底色才看 `color-scheme`(third_party/blink/renderer/core/scroll/scrollable_area.cc
 *      `ScrollableArea::RecalculateOverlayScrollbarColorScheme`,147 與 156 相同)。所以深色的 `--surface`(8% 白)塗在會捲的元素自己身上
 *      就是黑滑塊:Textarea 修前就是這樣(BL-896;user 2026-12-23「我看mac上的dark mode thumb 是白的，但你的成品是黑的」)。
 *      這段判斷每個平台共用,Linux 也畫得出來:開 `OverlayScrollbar`、拿掉 `--hide-scrollbars`。量的是真的像素:同一個捲動位置,
 *      滑塊在的時候與把它拿掉之後相減 —— 深色要比底亮、淺色要比底暗。目標:Textarea 編輯 / 唯讀 / 停用三態、DataTable 直橫兩條。
 *      每次都先量兩個普通的捲動元素當儀器對照(深色):沒有底色的必須亮、自己塗 8% 白的必須暗;有一個不是,就是這版瀏覽器的判法變了或
 *      畫不出這種捲軸 → 儀器失效(exit 2),不讀成通過。macOS 真機沒有在這裡量到。
 *   C5 **強制高對比(`forced-colors: active`)下,選中 / 目前 / 按下仍看得出來**(BL-847)。每一格(FORCED_CASES)挑一個真的元件,
 *      同一個元素「有狀態」與「拿掉狀態」各拍一張逐像素比:一般模式不同 = 前提成立(沒有不同 = 儀器失效);強制高對比下也要不同。
 *      拿掉狀態 = 把狀態屬性撥回去、把沒帶條件的狀態底色 class 拿掉。另驗日期區間中段的數字換成配對色(底是格子的偽元素畫的)。
 *      修前側欄 / 檔案樹 / 月曆今天 / 分頁底線等全部 0 像素 → 紅。
 *
 * 對照組(`--selftest`):把 `color-scheme` 強制回 `normal`,C1/C2 都必須紅;把目標的底色塗回元素自己身上,C4 深色每一個都必須紅。把當年交會方塊自己上色的那一條放回讀進來的 data-table.css(不寫檔),C3 必須紅;認不出軌道是原生的,C3 會一直綠,也靠這一條抓到。把樣式表裡的 forced-colors 規則拿掉,C5 每一格都必須紅(「游標不填底」那一條改成把游標填底)。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 * Storybook 回報渲染完成(含 play)+ render-health + 字型,才開始切 theme 量。取代原本「networkidle + 固定睡 300ms」:
 * 舊寫法在 story 開不起來(chunk 缺檔 / 錯誤頁)時照樣量根層 color-scheme 並回綠 —— 量的是 Storybook 錯誤頁,不是 DS 頁面(M37)。
 * 現在開不起來 = 儀器失效:點名 story、附同源 404、exit 2;不是產品裁決,`--selftest` 下也不算「對照組如預期紅」。
 *
 *   node scripts/gates/browser/color-scheme-invariant.mjs [--build=<dir>] [--selftest]
 */
import { join, dirname } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { closeBrowserBetweenRounds, launchBrowser, openStory, settleAfterInteraction, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')

/** C4 的目標:[名稱, 選擇器, 捲動軸]。`fill` = 先塞 30 行字,內容才捲得動。 */
const OVERLAY_TARGETS = [
  { story: 'design-system-components-textarea-設計規格--mode-matrix', fill: true, list: [
    ['Textarea 編輯', 'textarea[data-field-mode="edit"]', 'y'],
    ['Textarea 唯讀', 'textarea[data-field-mode="readonly"]', 'y'],
    ['Textarea 停用', 'textarea[data-field-mode="disabled"]', 'y'],
  ] },
  { story: 'design-system-components-datatable-展示--virtual-scroll', fill: false, list: [
    ['DataTable 直捲軸', '[data-datatable-vscroll-proxy]', 'y'],
    ['DataTable 橫捲軸', '[data-datatable-hscroll-proxy]', 'x'],
  ] },
]
/** 修前的寫法:底色塗在會捲的元素自己身上 */
const OVERLAY_BROKEN_CSS = 'textarea,[data-datatable-vscroll-proxy],[data-datatable-hscroll-proxy]{background-image:none!important;background-color:var(--surface)!important}'
/** 滑塊那一條的寬(CSS px)、算「畫了東西」的亮度差(0–255)、至少幾個點才算畫出滑塊、最多滾幾下、每下幾 px。
 *  亮度差取 3:底圖的漸層有 1 階抖色;淺色主題的灰底(245)上畫白滑塊只差 5 階 —— 那是要紅的錯,不能讀成「沒畫」 */
const THUMB_STRIP = 14, THUMB_DELTA = 3, THUMB_MIN_POINTS = 40, THUMB_TRIES = 10, THUMB_WHEEL = 8

// C5 的格:每一種「只用底色說狀態」的寫法至少一個真元件(寫法清單 = forced-colors.spec.md「強制高對比(forced-colors)」)
const DS = 'design-system-components-'
/** 拖曳中的樣子:class 直接取自原始碼(lib/drag-visual.ts),種進頁面量 —— 量的是同一串字,不必真的拖 */
const DRAG_VISUAL = readFileSync(join(REPO, 'packages/design-system/src/lib/drag-visual.ts'), 'utf8')
const DROP_LINE = DRAG_VISUAL.match(/dropIndicatorRow = \{\s*before: '([^']+)'/)?.[1]
const DROP_INSIDE = DRAG_VISUAL.match(/dropIndicatorInside = '([^']+)'/)?.[1]
if (!DROP_LINE || !DROP_INSIDE) throw new Error('lib/drag-visual.ts 讀不到 dropIndicatorRow / dropIndicatorInside —— 量具要跟著改')
/** 停用選項的說明裡再放兩列選項(一列能用、一列也停用):記號照 SelectionItem(selection-item.tsx)畫出來的 —— 範例頁沒有這種組法,種進頁面量 */
const NESTED_ROW = '<p aria-disabled="true">說明<span><span data-selection-control><button role="checkbox" data-forced-plant="control"></button></span><span><label data-forced-plant="text">能用</label></span></span><span><span data-selection-control><button role="checkbox" data-disabled disabled></button></span><span><label data-forced-plant="off">也停用</label></span></span></p>'
/** 停用選項的說明裡:能用的一列(裡面有連結、又套一列停用的),再直接放一顆按鈕與一個停用的欄位值(BL-1306) */
const NESTED_DEEP = '<p aria-disabled="true">說明<span><span data-selection-control><button role="checkbox"></button></span><span><label>能用 <a href="#x" data-forced-plant="link">連結</a></label><span><span><span data-selection-control><button role="checkbox" data-disabled disabled></button></span><span><label aria-disabled="true" data-forced-plant="deep"><b class="text-foreground">最裡面停用</b></label></span></span></span></span></span><button data-forced-plant="button">按鈕</button><span aria-disabled="true"><button class="text-foreground" data-forced-plant="value">停用欄位的值</button></span></p>'
const FORCED_CASES = [
  { name: '側欄目前項', story: `${DS}sidebar-展示--row-sync`, on: '[data-sidebar=menu-button][data-active=true]' },
  { name: '檔案樹選中列', story: `${DS}treeview-展示--row-actions`, on: '[role=row][aria-selected=true]' },
  { name: '月曆今天', story: `${DS}calendar-展示--team-calendar`, on: 'button[aria-current=date]' },
  { name: 'App Bar 目前項(aria-current + bg-neutral-selected)', story: 'apps-template-appshell-primary-header--default', on: '[aria-current=page]' },
  { name: '分頁底線(偽元素)', story: `${DS}tabs-展示--default`, on: '[role=tab][aria-selected=true]', bottomOnly: 4 },
  // 打開後按一次向下鍵:游標離開已選的那一列。已選的要看得出來,游標那一列不能填底(cmdk 的 aria-selected 是游標,填了就像選中的是它)
  { name: '下拉已選的列(游標不在上面)', story: `${DS}select-展示--clearable`, open: '[role=combobox]', on: '[cmdk-item].bg-neutral-selected[aria-selected=false]', notFilled: '[cmdk-item][aria-selected=true]' },
  { name: '日期格選中日', story: 'design-system-internal-dategrid-展示--single', on: '[role=gridcell][aria-selected=true]' },
  { name: '日期區間中段', story: 'design-system-internal-dategrid-展示--range', on: '[role=gridcell][aria-selected=true][class*="before:-inset-x"]', textOnFill: 'button' },
  { name: '切換鈕按下', story: `${DS}button-展示--icon-only`, on: '[aria-pressed=true]' },
  { name: '分頁器目前頁', story: `${DS}pagination-展示--default`, on: '[aria-current=page]' },
  { name: 'Chip 選中(只換字色與框色)', story: `${DS}chip-展示--default`, on: '[data-slot=chip][data-state=on]' },
  { name: 'SegmentedControl 選中(只換字色與框色)', story: `${DS}segmentedcontrol-展示--view-switcher`, on: '[role=radio][aria-checked=true]' },
  { name: '選單單選', story: `${DS}dropdownmenu-展示--radio-items`, press: 'button[aria-haspopup]', on: '[role=menuitemradio][aria-checked=true]' },
  { name: '日期區間起點', story: `${DS}datepicker-展示--range-popover-open`, on: 'td[class*="before:rounded-l-full"]' },
  { name: '日期區間中段(DatePicker,沒有 aria-selected)', story: `${DS}datepicker-展示--range-popover-open`, on: 'td[class*="before:bg-neutral-selected"][class*="before:-inset-x"]', textOnFill: 'button' },
  { name: '日期區間預覽框', story: `${DS}datepicker-展示--range-preview-extend`, on: 'td[class*="after:range-lines"]:not([class*="before:bg-neutral-selected"])' },
  { name: '今天底線(日期面板)', story: 'design-system-internal-dategrid-設計原則--locale-rule', on: 'td.day-today' },
  { name: '選單開著的按鈕', story: `${DS}dropdownmenu-展示--radio-items`, press: 'button[aria-haspopup]', on: 'button[aria-haspopup][aria-expanded=true]' },
  { name: '月曆事件詳情開著', story: `${DS}calendar-設計規格--detail-open`, on: '[data-calendar-event-id][data-detail-open]' },
  { name: '區間格(試算表)', story: `${DS}datatable-展示--spreadsheet-cursor-contract`, press: 'text=Wireless Bluetooth Headphones #1', keys: ['Shift+ArrowDown'], on: '[data-range-cell]:not(:first-child)', nth: 1 },
  { name: '拖曳落點線', story: `${DS}button-展示--default`, plant: DROP_LINE, on: '[data-forced-plant]', hide: true },
  { name: '可放下的那一塊', story: `${DS}button-展示--default`, plant: DROP_INSIDE, on: '[data-forced-plant]', hide: true },
  { name: '欄位焦點(Select,用 Tab 停上去)', story: `${DS}select-展示--clearable`, tab: true, on: '[data-field-mode=edit]' },
  { name: '欄位焦點(唯讀數字欄)', story: `${DS}numberinput-展示--modes`, tab: true, on: '[data-field-mode=readonly]' },
  { name: '欄位焦點(就地編輯的檢視鈕)', story: `${DS}inlineedit-展示--task-title`, tab: true, on: '[data-field-reading]:has(>button)' },
  { name: '欄位開著', story: `${DS}select-展示--clearable`, press: '[role=combobox]', on: '[data-field-open]' },
  { name: '指令清單剛打開的反白', story: 'design-system-internal-command-展示--conversation-switcher', on: '[cmdk-item][aria-selected=true]' },
  { name: '進度條', story: `${DS}progressbar-展示--default`, on: '[role=progressbar] > *', hide: true },
]
/** 填底連帶的幾條:計算後的值要等於指定的系統色(大寫開頭)或那個值本身(像素、none、solid、漸層)。`focus` = 先讓誰拿到鍵盤焦點(true = 量的那一個)。`broke` = 對照組放回去的錯(蓋得過這一段的要寫進更前面的 `@layer theme`:帶 !important 時前面的圖層贏);沒寫 = 拿掉整段規則 */
const FORCED_PAIRS = [
  { name: '側欄目前項右邊的動作:圖示換成 HighlightText', story: `${DS}sidebar-展示--row-sync`, sel: '[data-active=true] ~ [data-sidebar=menu-inline-actions] button', prop: 'color', want: 'HighlightText', broke: null },
  { name: '側欄目前項右邊的動作:焦點框換成 HighlightText', story: `${DS}sidebar-展示--row-sync`, sel: '[data-active=true] ~ [data-sidebar=menu-inline-actions] button', prop: '--ring', want: 'HighlightText', broke: null },
  { name: '選中列裡的勾:跟勾選框的底分得開', story: `${DS}treeview-展示--with-checkbox`, sel: '[aria-selected=true] [data-state=checked]', prop: 'color', want: 'CanvasText', broke: '@layer theme{[data-state=checked]{color:Canvas!important}}' },
  { name: '分頁上的「⋮」焦點框畫在自己的底裡面', story: `${DS}contextmenu-展示--view-tabs`, sel: '[role=tablist] ~ * [class*=translate-x-full] button', focus: true, prop: 'outlineOffset', want: '-2px', broke: null },
  { name: '分頁上的「⋮」焦點框用 CanvasText(不跟分頁的填色混在一起)', story: `${DS}contextmenu-展示--view-tabs`, sel: '[role=tablist] ~ * [class*=translate-x-full] button', focus: true, prop: 'outlineColor', want: 'CanvasText', broke: null },
  { name: '分頁上的「⋮」自己鋪底', story: `${DS}contextmenu-展示--view-tabs`, sel: '[role=tablist] ~ * [class*=translate-x-full] > *', prop: 'backgroundColor', want: 'Canvas', broke: null },
  { name: '選中列裡的勾選框自己鋪底', story: `${DS}treeview-展示--with-checkbox`, sel: '[aria-selected=true] [data-state=checked]', prop: 'backgroundColor', want: 'Canvas', broke: '@layer theme{[data-state=checked]{background:Highlight!important}}' },
  { name: '現在時間線畫得出來', story: `${DS}calendar-展示--team-week-view`, sel: '[data-calendar-now]', prop: 'backgroundColor', want: 'Highlight', broke: null },
  { name: '選中列裡的圓點換成 HighlightText', story: `${DS}button-展示--default`, html: '<div aria-selected="true"><span class="bg-notification" data-forced-plant></span></div>', sel: '[data-forced-plant]', prop: 'backgroundColor', want: 'HighlightText', broke: '@layer theme{[data-forced-plant]{background:Highlight!important}}' },
  { name: '自帶顏色的圖示跟外層的字同色(深色)', story: `${DS}field-展示--value-instead-of-control`, dark: true, sel: 'svg.lucide[class*=text-]', prop: 'color', want: 'CanvasText', broke: null },
  { name: '欄位裡的移除鈕有焦點時,框只畫在欄位外框、裡面那層不多一圈', story: `${DS}combobox-展示--option-prefix`, focus: '[data-field-mode=edit] [data-tag-root] button', sel: '[data-field-mode=edit]:not([data-field-orientation]) [class*="--field-border-width"]:has(:focus)', prop: 'outlineStyle', want: 'none', broke: '@layer theme{[class*="--field-border-width"]:has(:focus){outline:2px solid Highlight!important}}' },
  { name: '通知圓點畫得出來', story: `${DS}badge-設計規格--color-matrix`, sel: '.bg-notification:empty', prop: 'backgroundColor', want: 'Highlight', broke: null },
  { name: '停用又選中:底換成 GrayText(跟能按的分得開)', story: `${DS}segmentedcontrol-設計規格--state-behavior`, sel: '[role=radio][aria-checked=true]:is(:disabled,[aria-disabled=true])', prop: 'backgroundColor', want: 'GrayText', broke: null },
  { name: '主要按鈕不填底(跟選中無關)', story: `${DS}button-設計規格--color-matrix`, sel: 'button.bg-primary', prop: 'backgroundColor', want: 'ButtonFace', broke: 'button.bg-primary{background:Highlight!important}' },
  { name: '輪播的指示點不填底(疊在照片上,填了看不清)', story: `${DS}carousel-展示--product-image-gallery`, sel: '.bg-current[aria-current=true]', prop: 'backgroundColor', want: 'ButtonFace', broke: '.bg-current{background:Highlight!important}' },
  { name: '輪播的指示點有輪廓(深色配色下點是黑的,疊在深色照片、放外側的頁面底上都靠這一圈)', story: `${DS}carousel-展示--product-image-gallery`, dark: true, sel: '.bg-current', prop: 'outlineStyle', want: 'solid', broke: null },
  { name: '選中又有鍵盤焦點:框往內 4px,內外兩側都是填色(分頁)', story: `${DS}tabs-展示--default`, focus: true, sel: '[role=tab][aria-selected=true]', prop: 'outlineOffset', want: '-4px', broke: '@layer theme{[aria-selected=true]{outline-offset:-2px!important}}' },
  { name: '選中又有鍵盤焦點:框往內 4px(側欄目前項)', story: `${DS}sidebar-展示--row-sync`, focus: true, sel: '[data-sidebar=menu-button][data-active=true]', prop: 'outlineOffset', want: '-4px', broke: '@layer theme{[data-active=true]{outline-offset:-2px!important}}' },
  { name: '已選又反白的那一列:框往內 4px', story: `${DS}select-展示--clearable`, press: '[role=combobox]', sel: '[cmdk-item].bg-neutral-selected[aria-selected=true]', prop: 'outlineOffset', want: '-4px', broke: '@layer theme{[cmdk-item]{outline-offset:-2px!important}}' },
  { name: '選中日期的焦點框換成 HighlightText', story: 'design-system-internal-dategrid-展示--single', sel: '[role=gridcell][aria-selected=true]', prop: '--on-emphasis', want: 'HighlightText', broke: '[role=gridcell]{--on-emphasis:Highlight!important}' },
  { name: '日期的標記點畫得出來', story: 'design-system-internal-dategrid-設計規格--state-behavior', sel: 'td.day-marked:not([data-selected]) > button:not(:disabled,[aria-disabled=true])', pseudo: '::before', prop: 'backgroundColor', want: 'CanvasText', broke: null },
  { name: '不能選的日子,標記點用停用色', story: 'design-system-internal-dategrid-設計規格--state-behavior', sel: 'td.day-marked:not([data-selected]) > button:is(:disabled,[aria-disabled=true])', pseudo: '::before', prop: 'backgroundColor', want: 'GrayText', broke: null },
  { name: '選中的日子,標記點跟填色上的數字同色', story: 'design-system-internal-dategrid-設計規格--state-behavior', sel: 'td.day-marked[data-selected] > button', pseudo: '::before', prop: 'backgroundColor', want: 'HighlightText', broke: '@layer theme{.day-marked>button::before{background:CanvasText!important}}' },
  { name: '成功的進度條畫得出來', story: `${DS}progressbar-設計規格--color-matrix`, sel: '.bg-success:empty', prop: 'backgroundColor', want: 'Highlight', broke: null },
  { name: '失敗的進度條畫得出來', story: `${DS}progressbar-設計規格--color-matrix`, sel: '.bg-error:empty', prop: 'backgroundColor', want: 'Highlight', broke: null },
  { name: '進度條的軌道有輪廓', story: `${DS}progressbar-設計規格--color-matrix`, sel: '[role=progressbar]', prop: 'outlineStyle', want: 'solid', broke: null },
  { name: '滑桿的軌道有輪廓', story: `${DS}slider-設計規格--state-behavior`, sel: '[data-orientation]:has(> .bg-primary)', prop: 'outlineStyle', want: 'solid', broke: null },
  { name: '停用的滑桿跟能用的分得開', story: `${DS}slider-設計規格--state-behavior`, sel: '[aria-disabled=true] .bg-primary', prop: 'backgroundColor', want: 'GrayText', broke: null },
  { name: '停用的選項跟能按的分得開(分段切換)', story: `${DS}segmentedcontrol-展示--view-switcher`, sel: '[role=radio][aria-disabled=true]', prop: 'color', want: 'GrayText', broke: null },
  { name: '停用的選項跟能按的分得開(裡面的字)', story: `${DS}segmentedcontrol-展示--view-switcher`, sel: '[role=radio][aria-disabled=true] *', prop: 'color', want: 'GrayText', broke: null },
  { name: '停用選項的說明裡,能用的那一列照自己的控件(字)', story: `${DS}button-展示--default`, html: NESTED_ROW, sel: '[data-forced-plant=text]', prop: 'color', want: 'CanvasText', broke: '@layer theme{[aria-disabled=true] *{color:GrayText!important}}' },
  { name: '停用選項的說明裡,能用的那一列照自己的控件(勾選框)', story: `${DS}button-展示--default`, html: NESTED_ROW, sel: '[data-forced-plant=control]', prop: 'color', want: 'CanvasText', broke: '@layer theme{[aria-disabled=true] *{color:GrayText!important}}' },
  { name: '停用選項的說明裡,也停用的那一列仍是停用色', story: `${DS}button-展示--default`, html: NESTED_ROW, sel: '[data-forced-plant=off]', prop: 'color', want: 'GrayText', broke: '@layer theme{[data-forced-plant=off]{color:CanvasText!important}}' },
  { name: '停用 > 能用 > 又停用:最裡面那一列是停用色', story: `${DS}button-展示--default`, html: NESTED_DEEP, sel: '[data-forced-plant=deep] b', prop: 'color', want: 'GrayText', broke: '@layer theme{[aria-disabled=true] :has(> [data-selection-control] :enabled),[aria-disabled=true] :has(> [data-selection-control] :enabled) *{color:CanvasText!important}}' },
  { name: '停用選項的說明裡,能用那一列裡的連結是連結色', story: `${DS}button-展示--default`, html: NESTED_DEEP, sel: '[data-forced-plant=link]', prop: 'color', want: 'LinkText', broke: '@layer theme{[aria-disabled=true] :has(> [data-selection-control] :enabled),[aria-disabled=true] :has(> [data-selection-control] :enabled) *{color:CanvasText!important}}' },
  { name: '停用選項的說明裡直接放的按鈕是按鈕的字色', story: `${DS}button-展示--default`, html: NESTED_DEEP, sel: '[data-forced-plant=button]', prop: 'color', want: 'ButtonText', broke: '@layer theme{[aria-disabled=true] *{color:GrayText!important}}' },
  { name: '停用選項的說明裡,停用欄位的值仍是停用色', story: `${DS}button-展示--default`, html: NESTED_DEEP, sel: '[data-forced-plant=value]', prop: 'color', want: 'GrayText', broke: '@layer theme{p button{color:ButtonText!important}}' },
  { name: '圖表圖例的色塊留原色', story: `${DS}chart-展示--donut-chart-traffic-source`, sel: '[style*="background-color"]:empty', prop: 'forcedColorAdjust', want: 'none', broke: null },
  { name: '圖表提示的色塊留原色', story: `${DS}chart-展示--donut-chart-traffic-source`, focus: 'svg.recharts-surface', sel: '[style*="--color-bg"]:empty', prop: 'forcedColorAdjust', want: 'none', broke: null },
  { name: '選顏色的選單的色票留原色', story: `${DS}calendar-展示--add-event-source-dialog-open-probe`, sel: '[role=combobox] .rounded-full:empty', prop: 'forcedColorAdjust', want: 'none', broke: null },
  { name: '行事曆的色條不留原色(裝飾,旁邊有時間與標題)', story: `${DS}calendar-展示--launch-week`, sel: '[data-calendar-event-id] .rounded-sm[class*="[var(--color-"]:empty', prop: 'forcedColorAdjust', want: 'auto', broke: '[data-calendar-event-id] .rounded-sm{forced-color-adjust:none!important}' },
  { name: '時間格的事件有輪廓', story: `${DS}calendar-展示--team-day-view`, sel: '[data-calendar-block]', prop: 'outlineStyle', want: 'solid', broke: null },
  { name: '分隔線畫得出來', story: `${DS}separator-設計規格--overview`, sel: '.bg-divider', prop: 'backgroundColor', want: 'CanvasText', broke: null },
  { name: '表格格子的透明邊框不變成實線', story: `${DS}datatable-展示--row-actions`, sel: '[class*="border-y-[length"]', prop: 'borderImageSource', want: 'linear-gradient(rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 0px)', broke: null },
  { name: '藍色徽章不填底(跟選中無關)', story: `${DS}badge-設計規格--color-matrix`, sel: '.bg-info', prop: 'color', want: 'CanvasText', broke: '.bg-info{forced-color-adjust:none;color:HighlightText!important}' },
]
/** 把一個元素(含裡面)的狀態撥回「沒有」;`window.__restoreState()` 還原。頁面內執行。 */
function clearState(root) {
  const undo = []
  const STATE_CLASS = /^(hover:|\[&>button\]:|after:|before:)*!?(bg-(neutral-selected|primary|primary-subtle|info)|(text|border)-primary|text-on-emphasis|range-(lines|clip-start|clip-end)|day-today)$/
  const OFF = { active: 'inactive', on: 'off', checked: 'unchecked', indeterminate: 'unchecked', open: 'closed' }
  for (const node of [root, ...root.querySelectorAll('*')]) {
    const saved = [...node.attributes].map((a) => [a.name, a.value])
    for (const name of ['aria-selected', 'aria-pressed', 'aria-checked', 'data-active', 'data-selected', 'aria-expanded']) if (['true', 'mixed'].includes(node.getAttribute(name))) node.setAttribute(name, 'false')
    for (const name of ['aria-current', 'data-highlighted', 'data-range-cell', 'data-detail-open', 'data-field-open']) node.removeAttribute(name)
    const off = OFF[node.getAttribute('data-state')]
    if (off) node.setAttribute('data-state', off)
    if (node.hasAttribute('class')) node.setAttribute('class', node.getAttribute('class').split(/\s+/).filter((k) => !STATE_CLASS.test(k)).join(' '))
    undo.push([node, saved])
  }
  window.__restoreState = () => { for (const [node, saved] of undo) for (const [k, v] of saved) node.setAttribute(k, v) }
}
/** C3 的對照組:交會方塊自己吃 token(2026-09-14 修前的寫法)。 */
const TOKEN_CORNER_CSS = '[data-datatable-hscroll]::-webkit-scrollbar-corner { background: var(--muted); }'

/** 對照組:把樣式表裡每一段 forced-colors 規則拿掉(= 修前)。回傳拿掉幾段。頁面內執行。 */
function dropForcedRules() {
  let dropped = 0
  const walk = (owner) => {
    for (let i = owner.cssRules.length - 1; i >= 0; i--) {
      const rule = owner.cssRules[i]
      if (rule.media?.mediaText.includes('forced-colors')) { owner.deleteRule(i); dropped++ } else if (rule.cssRules?.length) walk(rule)
    }
  }
  for (const sheet of document.styleSheets) walk(sheet)
  return dropped
}

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
let fail = 0
/** 載體 story 開不起來(StoryRenderInstrumentError):儀器失效,結尾 exit 2 */
let instrumentFailure = null
/** C4 用的第二個瀏覽器 */
let overlayBrowser = null
const failed = []
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) { fail++; failed.push(name) } }

const luminance = (data, i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
/**
 * C4 的量法:滾一下讓滑塊浮出 → 截捲軸那一條;同一個捲動位置把捲軸拿掉再截一次,兩張相減 = 滑塊。
 * 指標不能壓在滑塊上(滑過的滑塊換另一組顏色,淺色主題的那一顆在深底上反而比底亮):捲軸元素把指標放在尾端,每次只滾一點,滑塊到不了那裡。
 * 連續兩輪同一個結果才算數:捲軸剛長出來的第一格可能還是換色前的樣子,DataTable 的代理捲軸第一下由程式帶、第二下起才是使用者自己捲。
 * 量不到(捲不動、捲軸佔版面、看不到滑塊)丟 StoryRenderInstrumentError,不回傳「沒問題」。
 * @returns {Promise<{ lighter: boolean, base: number, thumb: number }>}
 */
async function measureOverlayThumb(page, selector, axis, name) {
  const broken = (reason) => new StoryRenderInstrumentError({ storyId: name, kind: 'no-measurement', reason })
  const el = page.locator(selector).first()
  await el.waitFor({ state: 'attached' })
  await el.scrollIntoViewIfNeeded()
  const geo = await el.evaluate((e, a) => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), num = (v) => parseFloat(v) || 0
    return {
      left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
      overflow: a === 'y' ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth,
      thickness: a === 'y'
        ? e.offsetWidth - e.clientWidth - num(s.borderLeftWidth) - num(s.borderRightWidth)
        : e.offsetHeight - e.clientHeight - num(s.borderTopWidth) - num(s.borderBottomWidth),
    }
  }, axis)
  if (!(geo.overflow > THUMB_TRIES * THUMB_WHEEL)) throw broken(`只多出 ${geo.overflow}px 可捲,滑塊會到得了指標那一端,量不準`)
  if (geo.thickness > 0) throw broken(`捲軸佔 ${geo.thickness}px 版面,不是自動隱藏的那一種`)
  const clip = axis === 'y'
    ? { x: geo.right - THUMB_STRIP, y: geo.top + 4, width: THUMB_STRIP - 1, height: geo.height - 8 }
    : { x: geo.left + 4, y: geo.bottom - THUMB_STRIP, width: geo.width - 8, height: THUMB_STRIP - 1 }
  const shoot = async () => PNG.sync.read(await page.screenshot({ clip }))
  await page.mouse.move(axis === 'y' ? geo.left + geo.width / 2 : geo.right - 6, axis === 'y' ? geo.bottom - 6 : geo.top + geo.height / 2)
  let last = null
  for (let attempt = 0; attempt < THUMB_TRIES; attempt++) {
    await page.mouse.wheel(axis === 'x' ? THUMB_WHEEL : 0, axis === 'y' ? THUMB_WHEEL : 0)
    await settleAfterInteraction(page, { frames: 4 })
    const shown = await shoot()
    await el.evaluate((e) => { e.style.setProperty('scrollbar-width', 'none', 'important') })
    const bare = await shoot(), again = await shoot()
    await el.evaluate((e) => { e.style.removeProperty('scrollbar-width') })
    if (Buffer.compare(bare.data, again.data) !== 0) { last = null; continue } // 底下的內容還在變,這一輪不算
    const changed = []
    for (let i = 0; i < bare.data.length; i += 4) {
      const base = luminance(bare.data, i), thumb = luminance(shown.data, i)
      if (Math.abs(thumb - base) > THUMB_DELTA) changed.push({ base, thumb })
    }
    if (changed.length < THUMB_MIN_POINTS) { last = null; continue }
    // 中位數:滑塊底下有字的那幾點不代表它的顏色
    const { base, thumb } = changed.sort((a, b) => (a.thumb - a.base) - (b.thumb - b.base))[changed.length >> 1]
    const now = { lighter: thumb > base, base: Math.round(base), thumb: Math.round(thumb) }
    if (last && last.lighter === now.lighter) return now
    last = now
  }
  throw broken(`滾了 ${THUMB_TRIES} 下,沒有連續兩輪看到同一種滑塊`)
}

try {
  const page = await browser.newPage({ viewport: { width: 600, height: 400 }, deviceScaleFactor: 2 })
  await installPendingTimerLedger(page, { currentDocument: true })
  const index = JSON.parse(await (await fetch(`${server.origin}/index.json`)).text())
  const anyStory = Object.entries(index.entries).find(([, e]) => e.type === 'story')?.[0]
  if (!anyStory) throw new StoryRenderInstrumentError({ storyId: '(index.json)', kind: 'no-preview', reason: '建置的 index.json 裡沒有任何 story' })
  // 載體 story 只是讓 DS 樣式載進頁面;要保證的是「這一頁是渲染完成的 DS story」,不是「網路閒了 300ms」
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(anyStory)}&viewMode=story`, { notFound: server.notFound })
  if (SELFTEST) await page.addStyleTag({ content: ':root,[data-theme]{color-scheme:normal !important}' }).catch(() => {})

  // 觀測器:`all: revert` 讓它退回瀏覽器原生外觀,完全不吃 DS 樣式
  await page.evaluate(() => {
    const d = document.createElement('div')
    d.id = 'native-probe'
    d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999'
    d.innerHTML = '<input type="checkbox" style="all:revert;width:20px;height:20px;margin:0"><progress value="0.4" style="all:revert;display:block;width:60px"></progress>'
    document.body.appendChild(d)
  })

  const dominant = async () => {
    // 只取核取方塊那一塊:整個觀測框最多的顏色是頁面底色,color-scheme 沒生效也會兩個 theme 不同(2026-12-24 前就是這樣量,對照組下 C2 從沒紅過)
    const box = await page.locator('#native-probe input').boundingBox()
    const png = PNG.sync.read(await page.screenshot({ clip: box }))
    const hist = new Map()
    for (let i = 0; i < png.data.length; i += 4) {
      const k = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`
      hist.set(k, (hist.get(k) ?? 0) + 1)
    }
    return [...hist.entries()].sort((a, b) => b[1] - a[1])[0][0]
  }

  const seen = {}
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    // 等切 theme 之後觀測框背後 story 內容的 transition-colors 走完再截圖(頁面早已渲染完成,等的是顏色過渡,別截到中間值)
    await untilSettled(page)
    const cs = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
    ck(`C1 ${theme}:根層 color-scheme = ${theme}`, cs === theme, `實際 ${cs}`)
    seen[theme] = await dominant()
  }
  ck('C2 原生控制項在兩個 theme 下真的長不一樣(瀏覽器確實照 color-scheme 畫)',
     seen.light !== seen.dark, `light 主色 ${seen.light} / dark 主色 ${seen.dark}`)

  // 巢狀 theme 邊界(tooltip / portal 內 data-theme="dark")也要翻
  const nested = await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'light')
    const n = document.createElement('div')
    n.setAttribute('data-theme', 'dark'); n.id = 'nested'
    document.body.appendChild(n)
    return getComputedStyle(n).colorScheme
  })
  ck('C1b 巢狀 [data-theme="dark"] 邊界內也翻成 dark', nested === 'dark', `實際 ${nested}`)

  // C3:靜態源碼檢查 —— macOS 是浮動捲軸,量不到原生軌道像素,所以這條驗「有沒有混合擁有」
  // 而不是驗顏色相等(驗不到的東西不要假裝驗到)。
  const css = readFileSync(join(REPO, 'packages/design-system/src/components/DataTable/data-table.css'), 'utf8')
  // 對照組:把 2026-09-14 修掉的那條錯放回去(只有 C3 讀這份字串,不影響別條)
  const code = maskComments(SELFTEST ? `${css}\n${TOKEN_CORNER_CSS}` : css, { kind: 'css' }) // 先剝註解,否則被說明文字騙走
  const nativeTrack = [...code.matchAll(/scrollbar-color\s*:\s*([^;}]+)/g)].every((m) => m[1].trim() === 'auto') // 沒寫也是 auto
  const tokenCorner = /::-webkit-scrollbar-corner\s*\{[^}]*var\(--/.test(code)
  ck('C3 捲軸軌道與交會方塊不得一個原生一個吃 token(混合擁有 = 必然不同色)',
     !(nativeTrack && tokenCorner),
     nativeTrack && tokenCorner ? '軌道是 auto(原生),但 ::-webkit-scrollbar-corner 仍指定 var(--…)' : `軌道原生=${nativeTrack} / 交會方塊吃 token=${tokenCorner}`)

  // C5:強制高對比(BL-847)
  for (const c of FORCED_CASES) {
    await page.emulateMedia({ forcedColors: 'none' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story`, { notFound: server.notFound })
    const noForced = SELFTEST ? await page.evaluate(dropForcedRules) : -1
    if (noForced === 0) throw new StoryRenderInstrumentError({ storyId: c.story, kind: 'no-measurement', reason: '頁面上找不到任何 forced-colors 規則,對照組沒有東西可拿掉' })
    await page.addStyleTag({ content: '*,::before,::after{transition:none!important;caret-color:transparent!important}' })
    if (c.open) {
      await page.locator(c.open).first().click()
      await page.waitForSelector('[cmdk-item]')
      await page.keyboard.press('ArrowDown')
      await untilSettled(page)
    }
    if (c.press) {
      await page.locator(c.press).filter({ visible: true }).first().click()
      for (const k of c.keys ?? []) await page.keyboard.press(k)
      await untilSettled(page)
    }
    if (c.plant) await page.evaluate((k) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:40px;top:300px;width:200px;height:32px;z-index:9'; const el = document.createElement('div'); el.className = k; el.dataset.forcedPlant = ''; el.style.minHeight = '2px'; if (!k.includes('absolute')) el.style.height = '32px'; d.append(el); document.body.append(d) }, c.plant)
    if (c.tab) {
      let there = false
      const stops = await page.locator('a, button, input, textarea, [tabindex]').count() // 每個可聚焦的都走過一次還沒到 = 走不到
      for (let i = 0; i < stops && !there; i++) { await page.keyboard.press('Tab'); there = await page.evaluate((s) => !!document.activeElement?.closest(s), c.on) }
      if (!there) throw new StoryRenderInstrumentError({ storyId: c.story, kind: 'no-measurement', reason: `按 ${stops} 次 Tab 走不到 ${c.on}` })
    }
    const target = page.locator(c.tab ? `${c.on}:focus, ${c.on}:has(:focus)` : c.on).filter({ visible: true }).nth(c.nth ?? 0)
    if (!(await target.count())) throw new StoryRenderInstrumentError({ storyId: c.story, kind: 'no-measurement', reason: `找不到 ${c.on}` })
    await target.scrollIntoViewIfNeeded()
    const box = await target.boundingBox()
    // bottomOnly:只量最下面幾 px(分頁選中時字也變粗,量整顆會把字重的差算成底線)
    const clip = c.bottomOnly
      ? { x: box.x, y: box.y + box.height - c.bottomOnly, width: box.width, height: c.bottomOnly }
      : { x: Math.max(0, box.x - 2), y: Math.max(0, box.y - 2), width: box.width + 4, height: box.height + 4 }
    const changed = {}
    for (const mode of ['none', 'active']) {
      await page.emulateMedia({ forcedColors: mode })
      await page.mouse.move(0, 0)
      const on = PNG.sync.read(await page.screenshot({ clip }))
      if (c.tab) await page.evaluate(() => { const el = document.activeElement; el.blur(); window.__restoreState = () => el.focus({ focusVisible: true }) })
      else if (c.hide) await target.evaluate((el) => { el.style.visibility = 'hidden'; window.__restoreState = () => { el.style.visibility = '' } }) // 填色本身就是狀態:跟沒有填色的比
      else await target.evaluate(clearState)
      const off = PNG.sync.read(await page.screenshot({ clip }))
      await page.evaluate(() => window.__restoreState())
      changed[mode] = 0
      for (let i = 0; i < on.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(on.data[i + k] - off.data[i + k]) >= 2)) changed[mode]++
    }
    if (!changed.none) throw new StoryRenderInstrumentError({ storyId: c.story, kind: 'no-measurement', reason: `${c.name}:一般模式下有沒有狀態就一模一樣 —— 拿掉狀態的步驟沒生效,量不到` })
    ck(`C5 ${c.name}:強制高對比下看得出來`, changed.active > 0, `一般模式差 ${changed.none} 像素 / 強制高對比差 ${changed.active} 像素`)
    if (c.notFilled) {
      await page.emulateMedia({ forcedColors: 'active' })
      // 這一條守的是「游標被填底」,拿掉規則造不出來 → 對照組把那個錯放回去
      if (SELFTEST) await page.addStyleTag({ content: `:is(${c.on}, ${c.notFilled}) { forced-color-adjust: none; background: Highlight !important }` })
      const [chosen, cursor] = await page.evaluate(([a, b]) => [a, b].map((sel) => getComputedStyle(document.querySelector(sel)).backgroundColor), [c.on, c.notFilled])
      ck(`C5 ${c.name}:游標那一列不填底`, chosen !== cursor, `已選 ${chosen} / 游標 ${cursor}`)
    }
    if (c.textOnFill) {
      await page.emulateMedia({ forcedColors: 'active' })
      const [ink, want] = await target.evaluate((el, sel) => {
        const probe = document.createElement('i')
        probe.style.cssText = 'forced-color-adjust:none;color:HighlightText'
        document.body.append(probe)
        const pair = [getComputedStyle(el.querySelector(sel)).color, getComputedStyle(probe).color]
        probe.remove()
        return pair
      }, c.textOnFill)
      ck(`C5 ${c.name}:字換成 HighlightText`, ink === want, `字 ${ink} / HighlightText ${want}`)
    }
  }
  // 填了底之後,疊在上面的東西也要看得清;不是選中的不能被填
  for (const { name, story, sel, prop, want, broke, focus, html, dark, press, pseudo = null } of FORCED_PAIRS) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: dark ? 'dark' : 'light' })
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { notFound: server.notFound })
    await page.addStyleTag({ content: '*,::before,::after{transition:none!important}' }) // 勾選框有顏色過渡,不關掉會讀到換色途中的值
    if (press) { await page.locator(press).first().click(); await page.waitForSelector(sel) }
    if (html) await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), html)
    if (SELFTEST && broke) await page.addStyleTag({ content: broke })
    if (SELFTEST && !broke) await page.evaluate(dropForcedRules)
    if (focus) { await page.keyboard.press('Tab'); await page.locator(focus === true ? sel : focus).first().focus() } // 先按一次鍵,程式聚焦才算鍵盤焦點
    const [got, target] = await page.evaluate(([s, k, color, part]) => {
      const el = document.querySelector(s)
      if (!el) return [null, null]
      if (!/^[A-Z]/.test(color)) return [getComputedStyle(el, part)[k], color]
      const probe = document.createElement('i')
      probe.style.cssText = `forced-color-adjust:none;color:${color}`
      document.body.append(probe)
      const pair = [k.startsWith('--') ? (() => { probe.style.color = getComputedStyle(el).getPropertyValue(k); return getComputedStyle(probe).color })() : getComputedStyle(el, part)[k], null]
      probe.style.color = color
      pair[1] = getComputedStyle(probe).color
      probe.remove()
      return pair
    }, [sel, prop, want, pseudo])
    if (got === null) throw new StoryRenderInstrumentError({ storyId: story, kind: 'no-measurement', reason: `找不到 ${sel}` })
    ck(`C5 ${name}`, got === target, `實際 ${got} / 應為 ${want} ${target}`)
  }
  await page.emulateMedia({ forcedColors: 'none' })
  // C4:另開一個會畫自動隱藏捲軸的瀏覽器(同一個瀏覽器程序裡切不過去)
  overlayBrowser = await launchBrowser({ args: ['--enable-features=OverlayScrollbar'], ignoreDefaultArgs: ['--hide-scrollbars'] })
  const overlayPage = await overlayBrowser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 })
  // 儀器對照:同一塊內容,只差捲動元素自己有沒有塗底色
  await overlayPage.setContent('<style>:root{color-scheme:dark}body{margin:0;background:#1c1c1e}.s{width:200px;height:100px;margin:12px;overflow:auto}p{height:600px;margin:0}</style><div class="s" id="plain"><p></p></div><div class="s" id="tinted" style="background-color:rgb(255 255 255 / .08)"><p></p></div>')
  const plain = await measureOverlayThumb(overlayPage, '#plain', 'y', '儀器對照:沒有底色'), tinted = await measureOverlayThumb(overlayPage, '#tinted', 'y', '儀器對照:自己塗 8% 白')
  if (!plain.lighter || tinted.lighter) throw new StoryRenderInstrumentError({ storyId: '儀器對照', kind: 'no-measurement', reason: `深色下沒有底色的滑塊應該亮(實際 ${plain.lighter ? '亮' : '暗'})、自己塗 8% 白的應該暗(實際 ${tinted.lighter ? '亮' : '暗'})—— 這版瀏覽器的判法變了,C4 的依據要重查` })
  // 對照組的樣式在範例畫出來之前就掛上 = 真的寫錯時的樣子,不是畫好之後才換
  if (SELFTEST) await overlayPage.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s) }) }, OVERLAY_BROKEN_CSS)
  for (const theme of ['light', 'dark']) for (const { story, fill, list } of OVERLAY_TARGETS) {
    await openStory(overlayPage, `${server.origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story&globals=${encodeURIComponent(`theme:${theme}`)}`, { waitFor: list[0][1], notFound: server.notFound })
    if (fill) await overlayPage.evaluate(() => { for (const e of document.querySelectorAll('textarea')) e.value = Array.from({ length: 30 }, (_, i) => `第 ${i + 1} 行`).join('\n') })
    for (const [name, selector, axis] of list) {
      const seenThumb = await measureOverlayThumb(overlayPage, selector, axis, `${name}(${theme})`)
      ck(`C4 ${theme}:${name}的自動隱藏捲軸,滑塊比底${theme === 'dark' ? '亮' : '暗'}`, seenThumb.lighter === (theme === 'dark'), `底 ${seenThumb.base} / 滑塊 ${seenThumb.thumb}`)
    }
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  instrumentFailure = error
} finally {
  await closeBrowserBetweenRounds(browser)
  await closeBrowserBetweenRounds(overlayBrowser)
  await server.stop()
}
if (instrumentFailure) {
  // 沒量到 ≠ 沒問題:載體 story 開不起來是儀器失效(exit 2),不是產品裁決,也絕不算通過(selftest 亦同)
  console.error(`✗ ${instrumentFailure.message}`)
  if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', '))
  console.error('✗ color-scheme-invariant:儀器失效 —— 有一段沒量到,上面印的也不算通過')
  process.exit(2)
}

if (SELFTEST) {
  // 逐條點名,不只看「有沒有紅」:少紅一條就是這支量不到那一條
  const expected = ['C1 light', 'C1 dark', 'C1b', 'C2', 'C3', ...OVERLAY_TARGETS.flatMap(({ list }) => list.map(([name]) => `C4 dark:${name}`)), ...FORCED_CASES.flatMap((c) => [`C5 ${c.name}:強制高對比下看得出來`, ...(c.notFilled ? [`C5 ${c.name}:游標那一列不填底`] : []), ...(c.textOnFill ? [`C5 ${c.name}:字換成 HighlightText`] : [])]), ...FORCED_PAIRS.map((c) => `C5 ${c.name}`)]
  const missed = expected.filter((name) => !failed.some((got) => got.startsWith(name)))
  if (missed.length) { console.log(`\n✗ 對照組:弄壞之後這幾條沒有紅 —— ${missed.join('、')}`); process.exit(1) }
  console.log(`\n✓ 對照組:弄壞之後 ${expected.length} 條都如預期紅(儀器有效)`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ color-scheme 跟著 theme 走,且瀏覽器確實照做;強制高對比下選中 / 目前 / 按下都看得出來')
process.exit(fail ? 1 : 0)
