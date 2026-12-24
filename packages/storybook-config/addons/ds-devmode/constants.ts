// 為什麼自己做(2026-12-22 逐一讀官方文件比過;要換成現成工具先看這張表):設計師與工程師在 Storybook 上點元件就能看規格,取代 Figma Dev Mode。
//   Storybook Measure / Outline:只畫尺寸、外距、內距與外框,沒有 token 來源、圖層與 CSS 清單。https://storybook.js.org/docs/essentials/measure-and-outline
//   VisBug:能量兩個元素的距離、看樣式、直接改頁面;樣式讀的是算出來的值(getComputedStyle),不說來自哪個 token。
//     https://github.com/GoogleChromeLabs/ProjectVisBug/blob/main/app/components/vis-bug/model.js#L6-L17(guides:Verify alignment & measure distances)、
//     https://github.com/GoogleChromeLabs/ProjectVisBug/blob/main/app/utilities/styles.js#L12-L14
//   Polypane Elements panel:看得到 CSS 變數的值、能跳到變數定義處、能強制 hover / focus;說明頁沒有兩個元素之間的距離,而且要另裝它的瀏覽器,不能放進 Storybook。
//     https://polypane.app/docs/elements-panel/
//   Chrome DevTools:看得到變數來源、能強制 hover / focus,沒有兩個元件之間的距離與逐層規格。https://developer.chrome.com/docs/devtools/css/reference
// 沒有一家同時給「值來自哪個 token」「兩個元件的距離」「強制顯示 hover / focus」,所以沒有能直接換上來的。
// Figma Dev Mode 有、這裡沒有的功能要不要補由 user 定,題目住待辦正本。https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode

export const ADDON_ID = 'ds-devmode'
export const PANEL_ID = `${ADDON_ID}/panel`
export const TOOL_ID = `${ADDON_ID}/tool`
export const PARAM_KEY = 'dsDevmode'

export const EVENTS = {
  TOGGLE: `${ADDON_ID}/toggle`,
  REVEAL: `${ADDON_ID}/reveal`,
  HOVER_SOURCE: `${ADDON_ID}/hover-source`,
  PICK_POINT: `${ADDON_ID}/pick-point`,
  COMPARE_POINT: `${ADDON_ID}/compare-point`,
  INSPECT: `${ADDON_ID}/inspect`,
  REQUEST_LIVE: `${ADDON_ID}/request-live`,
  SELECT_ANCESTOR: `${ADDON_ID}/select-ancestor`,
  LAYER: `${ADDON_ID}/layer`,
  /** Panel → canvas: visit the element of another note on the same screen */
  NOTE: `${ADDON_ID}/note`,
  PICK_MODE: `${ADDON_ID}/pick-mode`,
  CLEAR: `${ADDON_ID}/clear`,
  /** Panel → preview:set forced pseudo-class state on pinned element */
  FORCE_STATE: `${ADDON_ID}/force-state`,
  /** R6 v3(2026-05-13):Panel → preview「點 token 名 highlight 所有用此 token 的 elements」 */
  HOTMAP_HIGHLIGHT: `${ADDON_ID}/hotmap-highlight`,
  /** R6 v3:Panel → preview「clear hot map highlight overlay」 */
  HOTMAP_CLEAR: `${ADDON_ID}/hotmap-clear`,
} as const

export type DevmodeMode = 'off' | 'live' | 'pin'

/** Pseudo-class force-state(對齊 Chrome / Firefox / Safari Inspector idiom) */
export type ForceState = 'none' | 'hover' | 'focus' | 'active'

export const LAYER_PAGE_SIZE = 4
export type PickMode = 'component' | 'dom'
export type LayerCommand = {
  owner: number
} & (
  | { action: 'select' | 'preview'; key: number | null }
  | { action: 'page'; page: number }
  | { action: 'navigate'; key: string }
  | { action: 'back' }
)

export interface Layer {
  key: number
  name: string
  /** Public design system component that renders this element. */
  component?: string
  /** Public component whose own markup, or control, contains it. */
  within?: string
  /** A component around it takes functions, so nobody can tell whether it drew this element. */
  unsure?: true
  /** What the icon package calls this icon. An icon drawn elsewhere has none. */
  icon?: import('./utils/component').IconName
  tag: string
  box: { width: number; height: number } | null
}

export interface LayerContext {
  path: Layer[]
  children: Layer[]
  peers: Layer[]
  page: number
  more: boolean
  /** Component names are not known yet or could not be read, so a missing name says nothing. */
  names?: 'loading' | 'failed'
}

/** A flow note about one element of the inspected screen. */
export type InspectNote = { number: number; text: string; on: boolean }

export interface InspectPayload {
  notes?: InspectNote[]
  /** Name from a recorded flow frame. Live-only controls wait for the DOM. */
  recorded?: string
  /** Same identity as the layer list. Older captures have none of it. */
  component?: string
  within?: string
  unsure?: true
  icon?: Layer['icon']
  /** Request the matching live layer only for advanced prototype tools. */
  liveState?: 'idle' | 'loading' | 'changed' | 'unavailable'
  guides?: import('./utils/spacing').Guide[]
  labelsHidden?: boolean
  previewRect?: InspectPayload['rect']
  compareRect?: InspectPayload['rect']
  layers?: LayerContext
  tag: string
  className: string
  id: string
  rect: { x: number; y: number; width: number; height: number }
  forceState?: ForceState
  contentRect?: { width: number; height: number }
  parentRect: { x: number; y: number; width: number; height: number } | null
  distancesToParent: {
    top: number
    right: number
    bottom: number
    left: number
  } | null
  padding: { top: number; right: number; bottom: number; left: number }
  margin: { top: number; right: number; bottom: number; left: number }
  border: { top: number; right: number; bottom: number; left: number }
  /** Position offsets — **Inspired by** Chrome `MetricsSidebarPane.ts` 的 5-layer model(2026-05-13 verify Chromium source 真是 flex 非 grid,本 addon 用 grid 但 5-layer 概念對齊)。`type` = static 時
   * 4 邊值無意義(panel 顯 N/A)。non-static(absolute/relative/fixed/sticky)才有意義。 */
  position: {
    type: string
    top: string
    right: string
    bottom: string
    left: string
  }
  computed: Record<string, string>
  drift?: ReturnType<typeof import('./utils/token-drift-detector').detectDrift>
  tokenUsage: Array<{
    inheritedFrom?: { tag: string; levels: number }
    property: string
    /** Author 在 stylesheet 寫的 raw expression(可能含 calc / 多個 var)。Source-first 用此 for full formula display。 */
    raw: string
    /** 全部 var() token names(順序:外到內) */
    tokens: string[]
    /** Browser computed 最終值 */
    resolved: string
    /** 'author' = 從 source stylesheet/inline 抓的(可信);'speculative' = reverse-lookup 候選(同值多 token 推測,可能 misleading) */
    source: 'author' | 'speculative'
  }>
  /** Element ancestor chain(html → body → ... → element)。Click 任一 breadcrumb 可 pin parent。Chrome DevTools idiom。
   * Optional: filled in Stage 2 by preview build pipeline,measureElement raw geometry pass 不填。 */
  breadcrumb?: Array<{
    tag: string
    id: string
    className: string
  }>
  /** **完整 author CSS**(2026-04-25 加)— Author 在 stylesheet / inline 寫的所有
   * declarations(不限 var-containing,不限 whitelist)。對齊 user 底線「完整
   * 顯示原本 css」+ Chrome DevTools Styles panel idiom。
   *
   * Property → { rawValue (author 原文)/ resolved (browser computed) / tokens
   * (var token names) / fromSelector (哪 rule)}。
   */
  authorCss?: Array<{
    property: string
    rawValue: string
    resolved: string
    tokens: string[]
    fromSelector: string
  }>
  /** A touching edge has a zero gap on its axis. An overlap has no
   * separating axis. A null comparison means no peer is being inspected. */
  siblingDistance?: {
    overlap?: boolean
    horizontal: number | null
    vertical: number | null
  } | null
  /** Auto-layout context — element 是 flex / grid container 時填,讓 inspector 顯示 layout intent(對齊 Figma Inspect / Chrome layout panel idiom)。 */
  autoLayout?: {
    display: 'flex' | 'grid' | null
    flexDirection?: string
    gap?: string
    rowGap?: string
    columnGap?: string
    justifyContent?: string
    alignItems?: string
    flexWrap?: string
    gridTemplateColumns?: string
    gridTemplateRows?: string
  } | null
}
