/**
 * Overlay geometry SSOT — Radix prop number constants(non-CSS-var,JS-side single source).
 *
 * Why JS const not CSS var:Radix `sideOffset` / `collisionPadding` 接 number prop,
 * 不接 `var(--...)`。改值要動 5+ primitive default = 假 SSOT。本檔抽 const,
 * primitive default 統一 import → 改值只動一處全部聯動。
 *
 * Canonical source:`elevation.spec.md` § 浮層間距 sideOffset、§ 浮層高度上限(2026-11-24 起高度上限也住本檔)。
 */

export const OVERLAY_SIDE_OFFSET = 8

/**
 * @internal —— 只給 DS 的 ContextMenu 用,不進 root barrel。
 * 錨點是**一個點**(右鍵 / 長按的指標位置)而不是一個元件時,選單離那個點的距離(2026-12-01,BL-077;`components/ContextMenu/context-menu.spec.md`「開在哪裡」)。
 * 上面的 OVERLAY_SIDE_OFFSET 是浮層與**觸發元件**之間的間距,不外推到點(meta-patterns M8「跨類別外推」);點的值照 DS 底層 Radix ContextMenu 的預設
 * `side="right"` `sideOffset={2}` `align="start"`(https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L254-L256),
 * MUI 的右鍵選單範例同樣右移 2(`mouseX: event.clientX + 2`,https://github.com/mui/material-ui/blob/e6780ad2aca4dffb311ada5f04ad071d255b4723/docs/data/material/components/menus/demos/context/ContextMenu.tsx#L19)。
 */
export const OVERLAY_POINTER_OFFSET = 2

export const OVERLAY_COLLISION_PADDING = 8

/**
 * 浮層寬的視窗夾限(CSS 長度;2026-11-15 抽出):產品用 `width` 指定寬的浮層(PopoverContent `width={數字}`、
 * 表格三個工具面板 `DataTable/lib/panel-width.ts`;2026-11-28 起 SelectMenu 面板也夾、BL-1450 起 DropdownMenu 主選單與子選單也夾,它們跟內容寬)一律夾在這個值以內 —— 視窗再窄,浮層也不超出視窗(左右各留 1rem,
 * 大於上面的 collisionPadding 8px,Radix 推得回視窗內)。值沿用篩選面板 2026-05-04 起寫在自己根元素上的
 * `min(640px, calc(100vw - 2rem))`(`components/DataTable/data-table-filter-panel.tsx`),畫面不變;收成一份免得三個面板各寫一次。
 * 字串不是數字:要放進 `min()` / `max()`,Radix 不讀它。
 */
export const OVERLAY_VIEWPORT_MAX_WIDTH = 'calc(100vw - 2rem)'

// ── 浮層高度上限(2026-11-24 收成一份;`elevation.spec.md`「浮層高度上限」)──────────────────────────────
// 之前同一件事寫在 7 處、寫法各異(class 讀各自的 Radix 變數 / ProfileCard 兩層後備值 / DropdownMenu 只收 px 的 min() /
// CommandList 寫死 18.75rem / Dialog 自己一套 heightCap),DropdownMenuSubContent 則完全沒有上限。現在:
//   上限 = capHeight(可用高, 使用端的 maxHeight) —— 可用高只有兩種(錨定浮層 / modal),公式只有一條,使用端只能往更矮調。
// 字串不是數字:要放進 inline style 與 `min()`;Tailwind class 讀不到 TS 常數,所以消費端一律寫 `style.maxHeight`。
// 閘:scripts/gates/browser/overlay-height-ssot-invariant.mjs(靜態:浮層元件的高度上限只准從本檔來)、
//     scripts/gates/browser/overlay-height-cap-invariant.mjs(執行期:夾具裡各種錨定浮層的 computed max-height = capHeight 的結果,不是全 DS 每個浮層)。

/**
 * 錨定浮層(Popover / HoverCard / DropdownMenu 與其子選單 / 放在它們裡面的 ProfileCard)的可用高:觸發點那一側到碰撞邊界的剩餘高度(已扣間距與 collisionPadding)。
 * 讀 `@radix-ui/react-popper` 自己寫在定位外殼上的 `--radix-popper-available-height`(`dist/index.mjs` size middleware 的
 * `setProperty`),內容元素經 CSS 繼承讀到;各元件的 `--radix-{popover|hover-card|dropdown-menu}-content-available-height`
 * 只是 Radix 在內容元素上把它改個名字(`var(--radix-popper-available-height)`),值逐位相同 —— 所以不再各讀各的。
 * 2026-11-24 在同一份建置量 Popover / HoverCard / DropdownMenu / DropdownMenuSubContent 四種內容上,這個變數與各自改名的變數字串相同。
 * 不在 popper 裡(例:ProfileCard 單獨放在頁面上)時取後備值 100vh,同改動前。
 */
export const OVERLAY_AVAILABLE_HEIGHT = 'var(--radix-popper-available-height, 100vh)'

/** @internal —— 上面那個變數的名字。左右都放不下、擺法由 DS 決定時,可用高也由 DS 寫在內容元素上(`lib/overlay-placement.ts`),不進 root barrel。 */
export const OVERLAY_AVAILABLE_HEIGHT_VAR = '--radix-popper-available-height'

/**
 * Modal 與所在區塊四邊的最小間距(Dialog 的高度上限與最大寬度都吃它;`dialog.spec.md`「Viewport Inset」;2026-11-24 從 dialog.tsx 的
 * `DIALOG_INSET_VAR` 搬來)。2026-09-11 從 `--layout-space-bottom`(語意 = 結論留白)拆成同 family 的另一個 role token:兩者值都是 48px,
 * 但語意不同,耦合在一起會讓「調結論留白」意外改掉全站 Dialog 的高度與最大寬度。
 */
export const MODAL_VIEWPORT_INSET = 'var(--layout-space-viewport-inset)'

/**
 * Modal 所在區塊(containing block)的高:沒傳 `portalContainer` → 視窗;傳了 → 那個帶 transform 的舞台(fixed 以它為準)。
 * 另與 `100svh` 取小 = 行動裝置網址列那道安全帽(`100vh` 在網址列收合時大於實際可視高度,底部主要動作鈕會被切掉);桌機兩者等值。
 * 改回 `100svh` 時舞台裡的對話框會超出舞台(閘 scripts/gates/browser/dialog-width-invariant.mjs W3 的對照組就是這一刀)。
 */
const MODAL_BLOCK_HEIGHT = 'min(100svh, 100%)'

/**
 * Modal(Dialog;CommandDialog 經它)的可用高 = 所在區塊高 − 上下 inset(`dialog.spec.md`「最大高度(上限)」)。
 * 包成標了 `@__PURE__` 的函式:直接寫樣板字串打包工具不敢丟,每個有提示、選單的入口都會帶到這條只有對話框用的式子。
 * `as const`:公開型別是這一整句字串,不是 `string`。
 */
export const MODAL_AVAILABLE_HEIGHT = /* @__PURE__ */ (() => `calc(${MODAL_BLOCK_HEIGHT} - ${MODAL_VIEWPORT_INSET} * 2)` as const)()

/**
 * @internal —— 只給 DS 的 Coachmark 用,不進 root barrel(下面兩個同)。
 * 固定在視窗右下角、不錨定的浮層離視窗邊的距離(2026-12-01,BL-120;Coachmark 不指定錨點時,`coachmark.spec.md`「固定在畫面右下角(不指定錨點)」)——
 * **與 Toast 同一套**:sonner 2.0.8 的預設 `VIEWPORT_OFFSET = '24px'`;視窗寬 600px 以下 `MOBILE_VIEWPORT_OFFSET = '16px'`,
 * 切換條件是 sonner 樣式表的 `@media (max-width: 600px)`(https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/index.tsx#L25-L28、
 * https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/styles.css#L430)。
 * Toast 自己不傳這些值(`toast.spec.md`「落點」〔UD-H31〕:落點一律 sonner 預設),所以這裡是**照抄 sonner 預設的一份鏡像**,不是 Toast 的設定;
 * 值不是 layout-space 的 loose(loose 跟密度切換,這組跟視窗寬切換,兩條軸只是數字湊巧相同)。
 * 閘 `scripts/gates/browser/coachmark-corner-invariant.mjs`:靜態讀 node_modules 裡 sonner 的建置比對三個值,真建置量「卡片右下 = Toast 右下」的像素(寬 / 窄視窗各一)。
 */
export const VIEWPORT_CORNER_OFFSET = { wide: 24, narrow: 16 } as const

/** @internal 上面那組距離從 `wide` 換成 `narrow` 的條件(= sonner 樣式表的 media query,原字串)。照外部套件的預設,不算為手機另做(`ds-canonical/rules/ui-development.md`「以桌機為準,不為手機另做」) */
export const VIEWPORT_CORNER_NARROW_QUERY = '(max-width: 600px)'

/**
 * @internal
 * 固定在視窗右下角的浮層的可用高 =所在區塊高(同 modal:視窗,與 `100svh` 取小)− 下緣離視窗的距離 − 上緣留 collisionPadding
 * (同錨定浮層:Radix 的可用高算到視窗邊、扣 collisionPadding)。超過時照各元件「標題列與頁腳固定、內容區捲動」(Coachmark「高度與捲動」)。
 */
export function viewportCornerAvailableHeight(offset: number): string {
  return `calc(${MODAL_BLOCK_HEIGHT} - ${offset}px - ${OVERLAY_COLLISION_PADDING}px)`
}

/**
 * 高度上限的唯一一條公式:有 `cap` → `min(available, cap)`;沒有(`undefined` / `null` / 空字串)→ `available`。
 * 上限只能往更矮調 —— `cap` 傳得比可用高大也會被 `min()` 夾住(形狀同 `dialog.spec.md`「最大高度(上限)」)。
 * `cap` 是數字 = px;字串照原樣放進 `min()`(寫得出 `60svh` / `calc(100svh - 120px)`;`ds-canonical/references/props-naming.md`「尺寸參數」)。
 */
export function capHeight(available: string, cap?: number | string | null): string {
  if (cap == null || cap === '') return available
  return `min(${available}, ${typeof cap === 'number' ? `${cap}px` : cap})`
}

/**
 * 半列原則(2026-11-24,總帳 C9):清單的高度上限讓**最後一列切在半列** —— 使用者一眼看出下面還有、要捲;
 * 上限 = 上方固定的部分(`before`)+ N 列(每列含列距)+ 半列。各項都是 CSS 長度(可寫 `var(…)`),回傳 `calc()` 字串。
 * Carbon 下拉清單同一個做法:展開時 `max-block-size: calc(layout.size('height') * 5.5)`,原始碼註解「item height * 5.5 items shown」
 * (https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/list-box/_list-box.scss)。
 * 例:清單型浮層的預設上限(下方 `OVERLAY_LIST_MAX_HEIGHT`);之後 Calendar「+N」清單用同一條(標題列 + N ×(列高 + 列距)+ 半列)。
 */
export function halfRowCap({ rows, rowHeight, gap, before }: {
  /** N:完整看得到幾列(第 N + 1 列切在一半) */
  rows: number
  /** 一列的高(CSS 長度) */
  rowHeight: string
  /** 列與列之間的距離(CSS 長度;沒有 = 列貼列) */
  gap?: string
  /** 第一列上方、也在上限裡的固定高(CSS 長度:清單上內距、標題列) */
  before?: string
}): string {
  const step = gap ? `(${rowHeight} + ${gap})` : rowHeight
  return `calc(${before ? `${before} + ` : ''}${rows} * ${step} + ${rowHeight} / 2)`
}

/**
 * 清單型浮層預設完整看得到幾列(半列原則的 N;上限 = N.5 列),依列的長相分兩種:
 * - `single`:單行列(選單列 = 欄位高,`patterns/element-anatomy/item-anatomy.tsx` `ROW_PADDING_BY_SIZE`)
 * - `described`:帶說明的兩行列(標籤 + 說明,例:PeoplePicker 的人名 + 信箱;列高 = 欄位高 + 標籤與說明的間距 + 說明一行)
 * N 的由來(2026-11-24 實測,`command.spec.md`「清單捲動上限(半列原則)」):讓標準密度、md 尺寸的預設上限最接近改前寫死的 300px ——
 * 單行列高 32:N = 8 → 280、N = 9 → 312,取 9(差 12);兩行列高 49.6:N = 5 → 280.8、N = 6 → 330.4,取 5(差 19.2)。群組上內距 8 都算在內。
 */
export const OVERLAY_LIST_ROWS = { single: 9, described: 5 } as const

/** 清單列的高(CSS 長度),依列的長相與尺寸;與 `item-anatomy.tsx` 前綴區塊高同一組 token(兩行列 = 欄位高 + `--item-gap-label-desc-scanning[-lg]` + 說明一行) */
const LIST_ROW_HEIGHT = {
  single: { sm: 'var(--field-height-sm)', md: 'var(--field-height-md)', lg: 'var(--field-height-lg)' },
  described: {
    sm: 'calc(var(--field-height-sm) + var(--item-gap-label-desc-scanning) + var(--font-caption-size) * 1.3)',
    md: 'calc(var(--field-height-md) + var(--item-gap-label-desc-scanning) + var(--font-caption-size) * 1.3)',
    lg: 'calc(var(--field-height-lg) + var(--item-gap-label-desc-scanning-lg) + var(--font-body-size) * 1.3)',
  },
} as const

/** 清單上方也在捲動區裡的固定高 = `CommandGroup` 的 `py-2` 上內距(`components/Command/command.tsx`;改那裡要改這裡,執行期閘 `scripts/gates/browser/overlay-height-cap-invariant.mjs` 量「最後一列切在半列」) */
const LIST_TOP_PADDING = '0.5rem'

const listCaps = (kind: keyof typeof LIST_ROW_HEIGHT) => ({
  sm: halfRowCap({ rows: OVERLAY_LIST_ROWS[kind], rowHeight: LIST_ROW_HEIGHT[kind].sm, before: LIST_TOP_PADDING }),
  md: halfRowCap({ rows: OVERLAY_LIST_ROWS[kind], rowHeight: LIST_ROW_HEIGHT[kind].md, before: LIST_TOP_PADDING }),
  lg: halfRowCap({ rows: OVERLAY_LIST_ROWS[kind], rowHeight: LIST_ROW_HEIGHT[kind].lg, before: LIST_TOP_PADDING }),
})

/**
 * 清單型浮層的預設捲動上限(CommandList;SelectMenu / Select / Combobox / PeoplePicker / CommandDialog 都經它):半列原則 ——
 * 群組上內距 + N 列 + 半列,依列的長相(`single` / `described`)與尺寸(Command 的 `size`)。列高讀 token,所以「一次看幾列」固定、像素跟密度與尺寸走。
 * CommandList 預設取 `single`;SelectMenu 的選項有說明時取 `described`。使用端的 `maxHeight` 參數取代這個預設(仍經 capHeight,不超出可用高)。
 * 是 TS 常數不是 CSS token:只有清單在讀。2026-11-11 user 拍板 token 第 3 題「3全收」收回成元件自己的值,紀錄住 `tokens/uiSize/uiSize.spec.md`「Field Height」。
 * 2026-11-24 前是寫死的 `18.75rem`(300px,不隨列高變;最後一列切在哪裡看運氣 —— Combobox 9 項只捲 4px、PeoplePicker 6 人只捲 14px)。
 * 兩個呼叫標 `@__PURE__`(= 沒有副作用):只有選單家族讀這張表;不標的話打包工具不敢丟,用到浮層擺放的元件(Button、AppShell)都會帶著它(壓縮後約 0.3 kB)。
 */
export const OVERLAY_LIST_MAX_HEIGHT: Readonly<Record<keyof typeof LIST_ROW_HEIGHT, Readonly<Record<'sm' | 'md' | 'lg', string>>>> = {
  single: /* @__PURE__ */ listCaps('single'),
  described: /* @__PURE__ */ listCaps('described'),
}

// ── 蓋在錨點上的浮層(PopoverContent `coverAnchor`;2026-11-24,總帳 Q2b(定))──────────────────────────────
// 「展開型」:浮層蓋在錨點上、中心 = 錨點中心(水平 + 垂直),碰到視窗邊推回、留 OVERLAY_COLLISION_PADDING。
// Radix 只支援貼在錨點某一側(side + align),所以位置由這裡算,經 PopoverAnchor 的虛擬錨點交給 Radix(popover.tsx 檔頭「蓋在錨點上」)。

/** 蓋在錨點上的浮層的可用高 = 視窗高 − 上下各 collisionPadding(它不在錨點的哪一側,Radix 的「觸發點那一側剩多少」不適用)。 */
export const OVERLAY_COVER_AVAILABLE_HEIGHT = `calc(100svh - ${OVERLAY_COLLISION_PADDING * 2}px)`

/** 量得到的矩形 / 尺寸(DOMRect 符合) */
export interface OverlayRect { left: number; top: number; width: number; height: number }
export interface OverlaySize { width: number; height: number }

/**
 * 蓋在錨點上的浮層左上角(純函式):中心 = 錨點中心;碰到視窗邊推回、離邊 `padding`;比視窗(扣兩邊 padding)還大時貼左 / 上緣。
 * 推回的量 = 回傳位置 − (錨點中心 − 浮層一半)。
 */
export function coverAnchorPosition(anchor: OverlayRect, size: OverlaySize, viewport: OverlaySize, padding: number = OVERLAY_COLLISION_PADDING): { x: number; y: number } {
  const place = (start: number, length: number, own: number, limit: number) => Math.max(padding, Math.min(start + length / 2 - own / 2, limit - padding - own))
  return { x: place(anchor.left, anchor.width, size.width, viewport.width), y: place(anchor.top, anchor.height, size.height, viewport.height) }
}

// ── 擺放(2026-12-08 BL-352;`elevation.spec.md`「擺放」= 唯一住所)──────────────────────────────────────────────
// 每個錨定浮層(Popover / DropdownMenu 與子選單 / HoverCard / Tooltip;ContextMenu、SelectMenu、日期與時間選擇、Coachmark 經它們)交給 Radix 的
// side / align / sideOffset / collisionPadding 只從本段與上方兩個常數來;何時改擺由 `lib/overlay-placement.ts` `useOverlayPlacement` 量了之後呼叫下面的純函式。
// 靜態閘 scripts/gates/browser/overlay-placement-ssot-invariant.mjs、瀏覽器閘 scripts/gates/browser/overlay-placement-invariant.mjs。
// Radix 的碰撞只翻到對側、只沿對齊軸推回(`@radix-ui/react-popper` 1.5.1 dist/index.mjs:174-183:`shift` 要 `collisionStrategy` 設成 shift 才推另一軸、
// 那時又不翻面;`flip()` 不給 fallbackPlacements),左右都放不下時浮層照樣跑出視窗;寬又不能像高那樣壓。

export type OverlaySide = 'top' | 'right' | 'bottom' | 'left'
export type OverlayAlign = 'start' | 'center' | 'end'
export interface OverlayPlacement { side: OverlaySide; align: OverlayAlign; sideOffset: number }

/**
 * @internal —— 只給 DS 的錨定浮層用,不進 root barrel。
 * 各浮層家族沒傳 side / align 時的首選擺法(= 改動前各自寫在元件裡、或 Radix 預設的值,畫面不變;`elevation.spec.md`「擺放」首選擺法表)。
 * 子選單的 side 由 Radix 鎖死(`@radix-ui/react-menu` 2.3.1 dist/index.mjs:797,在使用端參數之後寫 `side: dir === "rtl" ? "left" : "right"`),
 * 這裡寫的是它鎖的值,改擺時改交 sideOffset / alignOffset(`lockedSideOffsets`)。
 */
export const OVERLAY_PREFERRED_PLACEMENT = {
  popover: { side: 'bottom', align: 'center' },
  dropdownMenu: { side: 'bottom', align: 'start' },
  subMenu: { side: 'right', align: 'start' },
  hoverCard: { side: 'bottom', align: 'center' },
  tooltip: { side: 'top', align: 'center' },
  /** 欄位類選單(SelectMenu / DatePicker / TimePicker 的 PopoverContent):下方、左緣對齊;比欄位寬時 align 改由 `fieldMenuAlign` 判 */
  fieldMenu: { side: 'bottom', align: 'start' },
} as const satisfies Record<string, { side: OverlaySide; align: OverlayAlign }>

/**
 * @internal 蓋在錨點上(`PopoverContent coverAnchor`)時交給 Radix 的擺法:浮層左上角 = 虛擬錨點的左下角(= `coverAnchorPosition` 算好的位置),
 * 推回由 DS 算;`hideWhenDetached: false` —— Radix 拿到的是虛擬矩形、不是錨點,改由 DS 對真的錨點判(`coverAnchorHidden`)。
 * (2026-11-24 寫在 popover.tsx,2026-12-08 BL-352 搬來,值不變)
 */
export const OVERLAY_COVER_PLACEMENT = { side: 'bottom', align: 'start', sideOffset: 0, alignOffset: 0, avoidCollisions: false, collisionPadding: 0, hideWhenDetached: false } as const

const OVERLAY_OPPOSITE_SIDE: Record<OverlaySide, OverlaySide> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }

/**
 * @internal 觸發點在容器裡的位置 → align(`elevation.spec.md`「擺放」第 2 條,Align 對齊):觸發點中心在容器左三分之一 `start`、中間 `center`、
 * 右三分之一 `end`【三等分 AI 推導,BL-351】。容器 = 觸發點所在的對話框 / 側板 / 浮層面板(`role="dialog"` / `"alertdialog"`),不在裡面 = 視窗
 * (怎麼找住 `lib/overlay-placement.ts` `placementContainerOf`)。
 */
export function anchorAlign(anchor: OverlayRect, container: OverlayRect): OverlayAlign {
  const center = anchor.left + anchor.width / 2 - container.left
  return center < container.width / 3 ? 'start' : center > (container.width * 2) / 3 ? 'end' : 'center'
}

/**
 * @internal 欄位類選單(觸發點 = 欄位:SelectMenu / Select / Combobox / PeoplePicker、DatePicker 與區間、TimePicker)的 align(`elevation.spec.md`「擺放」第 2 條):
 * 浮層不比欄位寬 → `start`(左緣對齊,與改動前逐像素相同;等寬時 start / end 也看不出差別);比欄位寬 → 跟著欄位在容器裡的位置,
 * 右三分之一 `end`(右緣 = 欄位右緣),其餘 `start` —— 欄位類選單只取 start / end 兩值、不置中(規格出處見該條「由 DS 判的」),中間三分之一不算「右」。
 */
export function fieldMenuAlign(anchor: OverlayRect, width: number, container: OverlayRect): 'start' | 'end' {
  if (width <= anchor.width) return 'start'
  return anchorAlign(anchor, container) === 'end' ? 'end' : 'start'
}

/**
 * @internal 觸發點只是一組控件的其中一顆、選單要以整組為基準時(SplitButton:箭頭鈕開選單,起始邊對齊整組),交給 Radix 的 `alignOffset`。
 * Radix 的 `align="start"` 先貼觸發點的起始邊,再往回移「觸發點離整組起始邊的距離」(`triggerInset`,右到左排版量的是右緣)。
 */
export function groupAlignOffset(triggerInset: number): number {
  return triggerInset > 0 ? -Math.round(triggerInset) : 0
}

/**
 * @internal 觸發點比看得到的外框矮時(日期區間兩端的按鈕:全文提示由按鈕出,外框是整個欄位),交給 Radix 的 `sideOffset`。
 * Radix 從觸發點的邊量起,補上「觸發點離外框的距離」(`triggerInset`,上下相同),浮層才離外框 `OVERLAY_SIDE_OFFSET`。
 */
export function frameSideOffset(triggerInset: number): number {
  return OVERLAY_SIDE_OFFSET + triggerInset
}

const horizontal = (side?: OverlaySide) => side !== 'top' && side !== 'bottom'

/**
 * 打開後不換邊(`elevation.spec.md`「擺放」的「打開後不換邊」;上下左右每一側都用這一支):內容比這次打開以來最大的一次(`longest`)小、
 * 現在這一側的空間(`room`)又放得下 → 留著。上下側給高,左右側給寬。
 */
const staysOn = (room: number, length: number, longest: number) => length < longest && room >= length

/**
 * 左右側浮層要不要改擺、改擺到哪(純函式)。回 `null` = 首選側或它的對側放得下 → 照 Radix(首選側放不下由碰撞翻到對側),畫面與改前相同。
 * 兩側都放不下:依序 **下方 → 上方**(align 跟著錨點在容器裡的位置,`anchorAlign`;`container` 不給 = 視窗);
 * 四側都放不下 → **空間最大的一側**,`sideOffset` 改成把浮層推回視窗內、離邊 `padding` 要的量(負值 = 蓋住錨點一部分;推回左右側時 align 照原本的)。
 * 放得下 = 浮層那一軸的長度 ≤ 錨點那一側到視窗邊的距離(扣 `sideOffset` 與 `padding`;同 floating-ui flip 的主軸溢出判法)。
 * `size.height` 要給**不受可用高限制時的高**(使用端自己給的 `maxHeight` 照算;左右側的高度上限是整個視窗高,上下側是那一側的可用高 —— 拿壓過的高判會永遠判「放得下」)。
 * `size.tallest` = 這次打開以來最高的一次,拿它判上下側放不放得下(四側都放不下、蓋著錨點的,內容變少也留在那裡)。
 * `size.widest` = 這次打開以來最寬的一次:已經改到上下側時拿它判左右側放不放得下(內容變窄不換回左右側),否則拿 `size.width` 判。
 * `size.now` = 現在開在哪一側,`staysOn` 拿它判。
 *   在左右側留下的只回 `side` 與 `collisionPadding`:不是改擺,align 與間距照原樣。`collisionPadding` = 右邊收到錨點左緣,側邊被 Radix 鎖在右側的子選單拿它讓 Radix 翻到左側;
 *   右邊給剛好的值、不給很大的數:Radix 寫在外殼上的可用寬跟著錨點變,錨點移動才會重判(子選單跟著選單一起走,位移本身不變)。
 * 規則住 `elevation.spec.md`「擺放」第 3 條(2026-12-08 BL-351 定、BL-352 搬過去並推到每個錨定浮層)。
 */
export function sideFallbackPlacement({ anchor, size, viewport, side, align: preferredAlign, sideOffset, padding = OVERLAY_COLLISION_PADDING, container }: {
  anchor: OverlayRect; size: OverlaySize & { tallest: number; widest: number; now?: OverlaySide }; viewport: OverlaySize; side: OverlaySide; align: OverlayAlign; sideOffset: number; padding?: number; container?: OverlayRect
}): OverlayPlacement | { side: OverlaySide; collisionPadding: Partial<Record<OverlaySide, number>>; align?: undefined } | null {
  if (!horizontal(side)) return null
  const space: Record<OverlaySide, number> = {
    right: viewport.width - padding - (anchor.left + anchor.width + sideOffset),
    left: anchor.left - sideOffset - padding,
    bottom: viewport.height - padding - (anchor.top + anchor.height + sideOffset),
    top: anchor.top - sideOffset - padding,
  }
  const fits = (s: OverlaySide) => space[s] >= (horizontal(s) ? horizontal(size.now) ? size.width : size.widest : size.tallest)
  const opposite = OVERLAY_OPPOSITE_SIDE[side]
  if (size.now === opposite && staysOn(space[opposite], size.width, size.widest)) return { side: opposite, collisionPadding: { top: padding, bottom: padding, right: viewport.width - anchor.left } }
  if (fits(side) || fits(opposite)) return null
  const align = anchorAlign(anchor, container ?? { left: 0, top: 0, ...viewport })
  if (!horizontal(size.now) && staysOn(space[size.now!], size.height, size.tallest)) return { side: size.now, align, sideOffset }
  for (const s of ['bottom', 'top'] as const) if (fits(s)) return { side: s, align, sideOffset }
  // 四側都放不下:空間最大的一側(同大照首選 → 對側 → 下 → 上),貼著那一側的視窗邊、離邊 padding(比視窗還大時已由高度上限 / 寬度夾限壓到視窗內)
  const best = ([side, opposite, 'bottom', 'top'] as const).reduce<OverlaySide>((a, s) => (space[s] > space[a] ? s : a), side)
  const axis = horizontal(best) ? 'width' : 'height'
  const length = Math.min(size[axis], viewport[axis] - padding * 2)
  // Radix 的位置:right x = 錨點右緣 + sideOffset;left x = 錨點左緣 − sideOffset − 寬;bottom / top 同理。往內取整(floor),不因小數超出邊距
  // `space` 已扣掉 sideOffset 與 padding:加回 sideOffset、再扣掉浮層的長,就是貼著 padding 時離錨點多遠(負的 = 壓在錨點上);內容變少之後放得下了,照 sideOffset 貼著錨點
  return { side: best, align: horizontal(best) ? preferredAlign : align, sideOffset: Math.min(sideOffset, Math.floor(space[best] + sideOffset - length)) }
}

/**
 * @internal 首選在上下側的浮層開在哪一側(純函式;`elevation.spec.md`「擺放」的「打開後不換邊」):首選側放得下 → 首選側;放不下 → 空間大的那一側,一樣大照首選
 * (同 floating-ui `flip` 的 `bestFit`)。`size.tallest` = 這次打開以來最高的一次、不受可用高限制,不是現在畫出來的高;`size.edges` = 看得到的視窗上下緣。
 * `size.now` / `size.drawn` = 現在開在哪一側、現在的內容多高,`staysOn` 拿它判(捲動頁面、改視窗大小時,篩短的清單不會跳到另一側)。
 */
export function verticalSide({ anchor, size: { tallest, now, drawn, edges }, side, sideOffset, padding = OVERLAY_COLLISION_PADDING }: {
  anchor: OverlayRect; size: { tallest: number; now?: OverlaySide; drawn: number; edges: { top: number; bottom: number } }; side: 'top' | 'bottom'; sideOffset: number; padding?: number
}): 'top' | 'bottom' {
  const space = { top: anchor.top - sideOffset - padding - edges.top, bottom: edges.bottom - padding - (anchor.top + anchor.height + sideOffset) }
  if (staysOn(space[now as 'top'], drawn, tallest)) return now as 'top'
  const opposite = side === 'top' ? 'bottom' : 'top'
  return space[side] >= Math.min(tallest, space[opposite]) ? side : opposite
}

/**
 * @internal side 被 Radix 鎖死的浮層(子選單:`OVERLAY_PREFERRED_PLACEMENT.subMenu`)要擺到 `placement` 那一側時,改交給 Radix 的 sideOffset / alignOffset(純函式)。
 * Radix 照鎖死的那一側(`locked`,align 固定 start)算:right → x = 錨點右緣 + sideOffset、y = 錨點上緣 + alignOffset;left → x = 錨點左緣 − sideOffset − 寬。
 * 所以先算出 `placement` 在畫面上的左上角(上下側:align 對齊錨點、再夾回視窗內離邊 `padding` —— 真的開在上下側時 Radix 沿對齊軸推回的那一步),
 * 再換成鎖死那一側的兩個位移。左右側只換 sideOffset(y 照 Radix 沿對齊軸推回)。浮層整塊在視窗內,Radix 的碰撞翻面不會再介入。
 */
export function lockedSideOffsets({ placement, locked, anchor, size, viewport, padding = OVERLAY_COLLISION_PADDING }: {
  placement: OverlayPlacement; locked: 'left' | 'right'; anchor: OverlayRect; size: OverlaySize; viewport: OverlaySize; padding?: number
}): { sideOffset: number; alignOffset: number } {
  const right = anchor.left + anchor.width
  const bottom = anchor.top + anchor.height
  const { side, align, sideOffset } = placement
  let x: number
  let y: number | null = null
  if (horizontal(side)) {
    x = side === 'right' ? right + sideOffset : anchor.left - sideOffset - size.width
  } else {
    const wanted = align === 'start' ? anchor.left : align === 'end' ? right - size.width : anchor.left + (anchor.width - size.width) / 2
    x = Math.max(padding, Math.min(wanted, viewport.width - padding - size.width))
    y = side === 'bottom' ? bottom + sideOffset : anchor.top - sideOffset - size.height
  }
  return {
    sideOffset: Math.round(locked === 'right' ? x - right : anchor.left - x - size.width),
    alignOffset: y == null ? 0 : Math.round(y - anchor.top),
  }
}

/** 裁切祖先在某一軸的邊(只裁上下的祖先只給 top / bottom,只裁左右的只給 left / right) */
export interface OverlayClipEdges { left?: number; right?: number; top?: number; bottom?: number }

/**
 * 蓋在錨點上的浮層:**錨點本身**看不看得到(純函式;2026-12-03 BL-214)。看不到 → 浮層藏起來(`popover.spec.md`「蓋在錨點上(展開型)」錨點不在畫面上)。
 * 看不到 = 沒有版面(0×0)、整個在視窗外,或整個在某一層裁切祖先(那一軸 overflow 不是 visible)的可見範圍外 —— 同 floating-ui `hide`
 * `referenceHidden` 的判法(任一邊整個被裁掉),只是判的是真的錨點。
 * 為什麼不交給 Radix 的 `hideWhenDetached`:蓋上時交給 Radix 的是「浮層左上角、高 0」的虛擬矩形(位置由 `coverAnchorPosition` 算),
 * 不是錨點;`@radix-ui/react-popper` 1.4.0 起 hide 改對裁切祖先判定,拿虛擬矩形判 → 浮層上緣高過捲動區頂端就被藏(月曆第一週「+N」清單
 * visibility:hidden,下游回報 ws-1203-1)。1.2.8 只比視窗,所以 DS 鎖的版本測不到。
 * 一般擺法(不蓋上)的錨定浮層的「沒有版面 / 裁切祖先」那一關也照這一支判、不扣邊距(2026-12-07,`lib/overlay-anchor-visibility.ts`;
 * 1.4.1 對裁切祖先扣 `collisionPadding`,錨點在捲動區裡只露幾 px 就被藏 —— 1.2.8 不看裁切祖先,照畫是修回);
 * 視窗那一關在 `lib/overlay-anchor-visibility.ts` 另判、照 1.2.8 扣 `collisionPadding`。
 */
export function coverAnchorHidden(anchor: OverlayRect, viewport: OverlaySize, clips: ReadonlyArray<OverlayClipEdges>): boolean {
  const right = anchor.left + anchor.width
  const bottom = anchor.top + anchor.height
  if (anchor.width === 0 && anchor.height === 0) return true
  if (bottom <= 0 || right <= 0 || anchor.top >= viewport.height || anchor.left >= viewport.width) return true
  return clips.some((c) =>
    (c.top != null && bottom <= c.top) || (c.bottom != null && anchor.top >= c.bottom)
    || (c.left != null && right <= c.left) || (c.right != null && anchor.left >= c.right))
}

/**
 * 錨點失去版面時不畫浮層(2026-09-16 user:「為何我關閉 ai agent 的panel之後 關閉那顆按鈕的tooltip會跑去視窗左上角閃動一下?」)。
 *
 * 錨點被藏起來(`display:none` 祖先 / keep-mounted 收起 / 隱藏的 docs 分頁 / 虛擬捲動回收)時量出來是 0×0,
 * Radix 的定位仍會拿那個值算,結果是 `(0, OVERLAY_SIDE_OFFSET)` —— 視窗左上角往下 8px;浮層若正在播關閉動畫,
 * 使用者就看到它在左上角閃一下。**沒有版面時量到的數字不代表任何事,不能拿來做決定**
 * (`components/AgentPanel/agent-panel.spec.md`「關閉不等於卸載」段第 3 點已有同一句,本常數把它推廣到所有 portal 浮層)。
 *
 * `hideWhenDetached` 是 floating-ui `hide({ strategy: 'referenceHidden' })`:位置與 `visibility:hidden` 由
 * **同一次定位計算**寫進 popper 外殼的**同一個 style 物件**(`@radix-ui/react-popper` 的 `transform` 與
 * `middlewareData.hide?.referenceHidden`),所以錯位的那一幀不可能被畫出來 —— 不是「先畫錯再補救」。
 * 錨點正常時 `referenceHidden` 為 false,不影響任何既有行為。
 *
 * 機械閘:`scripts/gates/browser/overlay-detached-anchor-invariant.mjs`(藏錨點後浮層不得出現在視窗左上角;對照組關掉必紅)。
 * 例外:蓋在錨點上的浮層(`coverAnchor`)不交給 Radix 判,改由 DS 對真的錨點判(上方 `coverAnchorHidden`;閘 `scripts/gates/browser/overlay-cover-anchor-invariant.mjs` V / D 列)。
 * 一般擺法:Radix 照判(錯位那一幀不畫的保證),DS 再判一次、以 DS 的結果為準(`lib/overlay-anchor-visibility.ts`;視窗那一關:整個在視窗裡就看得到,有一截在外面才扣 collisionPadding;捲動區裡只露一小條也算看得到)。
 */
export const OVERLAY_HIDE_WHEN_DETACHED = true

/**
 * @internal — 選單進場動畫結束 → 叫開在裡面的子選單重算一次位置。子選單長在父選單裡(`position: fixed`):動畫中的 transform 讓它從父選單框線內側起算,
 * 動畫一結束改從外側起算,就歪一條框線;那時觸發列不再動,沒有人會叫它重算。Floating UI 的 `autoUpdate` 另外聽觸發列每一層裁切祖先的
 * `resize`(https://github.com/floating-ui/floating-ui/blob/%40floating-ui/dom%401.8.1/packages/dom/src/autoUpdate.ts#L188-L191),父選單就是其中一層。
 */
export const repositionSubMenus = (event: { target: EventTarget; currentTarget: EventTarget }): void => {
  if (event.target === event.currentTarget) event.currentTarget.dispatchEvent(new Event('resize'))
}
