import * as React from 'react'
import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area'
import { cn } from '@/lib/utils'
import { productPseudo, useCornerNotch } from '@/design-system/lib/corner-notch'
import { useScrollGround } from './use-scroll-ground'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { ScrollAreaCorner, ScrollAreaScrollbar, ScrollAreaScrollbarsProvider, useScrollAreaScrollbars } from './scroll-area-scrollbar'

/**
 * ScrollArea — 自訂樣式的捲動區
 *
 * 實作 = Radix ScrollArea primitive 的 Root 與 Viewport,加上自己的捲軸(`scroll-area-scrollbar.tsx`;為什麼不用 Radix 的寫在它的檔頭)。
 *
 * ── 為什麼需要 ScrollArea ──
 * Native scrollbar 跨 OS 不一致:
 *   macOS: overlay(不吃寬度,預設隱藏,滾動時浮出)
 *   Windows / Linux: always-visible(永遠吃 ~15-17px 寬度)
 *
 * 結果:同一個 DataTable / Sheet / Dialog 內容在 macOS 看起來對齊,在 Windows
 * 右側被吃 17px 跑版(「Left pinned + Row Actions」那張圖的問題)。
 *
 * ScrollArea 自建 overlay 捲軸 → **跨 OS 一致不吃寬度**,
 * 指標在捲動區上時浮現(含滾輪捲動;只用鍵盤捲動時不浮現 —— type="hover" 只聽 pointerenter / pointerleave)。
 *
 * ── 何時用 ──
 * - 寬內容橫向捲動(寬表格類 demo / 程式碼區塊;例外:DataTable 表身走 native
 *   overflow 單一捲動盒 + 代理捲軸,不用 ScrollArea — 見 scroll-area.spec.md「何時用」)
 * - Sheet / Dialog 垂直內容捲動(body 太長)
 * - Sidebar nav 長列表
 * - 任何「內容可能溢出容器」且「跨 OS 視覺必須一致」的場景
 *
 * ── 何時不用 ──
 * - 全頁捲動(瀏覽器 document scroll,保持 native 即可;ScrollArea 是 sub-region)
 * - 單行 truncate(用 text-overflow:ellipsis 就夠)
 * - 極短內容(不會捲動 → 不需 wrapper)
 */

/** `background` 的三種底色。半透明的顏色一律先鋪一層 `--canvas`,整塊不透明:捲動的那一層跟著鋪同一份也不會疊深 */
const BACKGROUND = {
  canvas: 'bg-canvas',
  surface: 'bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))]',
  muted: 'bg-canvas bg-[image:linear-gradient(var(--muted),var(--muted))]',
} as const

const ScrollArea = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.Root>,
  // asChild Omit(2026-07-18 決策2):Root 恆渲染固定三子節點(Viewport + ScrollBar + Corner)
  // → <Root asChild> Radix Slot React.Children.only crash。children 保留(路由進固定 Viewport)。
  Omit<React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root>, 'asChild'> & {
    /** 2026-07-08(WM 戰役 R2):Radix Viewport 內建 wrapper `display:table; min-width:100%`
     *  讓垂直捲動容器內的 flex 多欄佈局以 max-content 佈局、突破 100% 寬(WM 兩欄 dialog
     *  右欄被裁 33px 實證)。垂直捲動場景 opt-in 此 prop 中和為 block/w-full(水平捲動
     *  場景勿開 — table wrapper 是其 min-content 溢出機制)。 */
    fillX?: boolean
    /** 2026-11-27(H10):內建包層至少撐滿可視高(包層 `min-height: 100%`、單格 grid,裡面那一層被拉到同高;內容比可視區高時照常長高、照常捲)。
     *  給「內容少時也要用到整個可視高」的捲動區:DialogBody / SheetBody 開著 —— 主體只放一個 Empty 時才能在可視區正中(empty.spec.md「垂直定位」有框 → 垂直置中)。
     *  只改包層的高,內容仍從頂端排起、捲動量不變,其他畫面不變。水平捲動場景勿開(同 fillX 的理由)。 */
    fillY?: boolean
    /** 這塊捲動區自己的底色,值 = 色彩 token 的名字(半透明的疊在 `--canvas` 上)。直接放在頁面上、後面是單一底色時給,填後面那個顏色:
     *  低倍率螢幕(1.5 倍以下)上,頁面正忙時開始捲不用等。不傳 = 透明,看得到後面的東西(漸層、圖片、浮水印要這樣)。
     *  給了就不要再用 `className` 寫 `bg-*`(scroll-area.spec.md「圓角與低倍率螢幕」)。 */
    background?: keyof typeof BACKGROUND
    /** Viewport tabIndex。不傳 = 內容真的放不下(捲得動)時才是 0、放得下時不掛 tabindex
     *  (BL-042:短內容不是捲動區,不多一個 Tab 停點;scroll-area.spec.md「鍵盤捲動」)。
     *  傳 0 = 不論捲不捲得動都當 Tab 停點。內容已有自帶 focusable 元素(如 TimePicker
     *  role=listbox tabIndex=0)時傳 -1 消除雙 tab stop。當 ScrollArea 是 ARIA composite
     *  (role=menu 等)的純結構 wrapper 時傳 null,完全省略 tabindex,避免在 composite 直屬樹
     *  插入不合法的可聚焦 generic div。 */
    viewportTabIndex?: 0 | -1 | null
    /** 捲動區的名稱(有具體語意時給,例「留言列表」)。名稱與 `role="region"` 掛在真正捲動、會聚焦的 Viewport 上,而且只在捲得動時掛;
     *  放得下時不是捲動區,兩者都不掛(scroll-area.spec.md「A11y 預設」,BL-781)。明傳 region 以外的 `role` 時,`role` 與名稱照原樣留在根層。 */
    'aria-label'?: string
    /** 同 `aria-label`,名稱由畫面上的標題提供時用。 */
    'aria-labelledby'?: string
  }
>(({ className, children, fillX, fillY, background, viewportTabIndex, role, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby, type = 'hover', scrollHideDelay = 600, style, ...props }, ref) => {
  const scrollbars = useScrollAreaScrollbars(type, scrollHideDelay)
  const rootRef = useComposedRefs<HTMLDivElement>(scrollbars.setRoot, ref)
  // 捲動區的名稱(BL-781):掛在根層 = 名稱掛在不聚焦的 div 上,鍵盤停到 Viewport 時念不到;沒有 role 的 div 又不准有名稱(ARIA generic)
  const ownRole = role !== undefined && role !== 'region'
  const named = !ownRole && !!(ariaLabel || ariaLabelledby)
  const { viewport } = scrollbars.context
  useRoundedRoot(viewport)
  useCornerNotch(viewport)
  useScrollGround(viewport, 'data-scroll-ground' in props)
  // 不傳 viewportTabIndex、或有名稱時才量(量的是 viewport 本身捲不捲得動);其餘照傳的值,不掛觀察器
  const overflows = useViewportOverflows(viewportTabIndex === undefined || named ? viewport : null)
  const tabIndex = viewportTabIndex === undefined ? (overflows ? 0 : undefined) : (viewportTabIndex ?? undefined)
  const names = { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby }
  return (
  <ScrollAreaScrollbarsProvider value={scrollbars.context}>
  <ScrollAreaPrimitive.Root
    ref={rootRef}
    data-corner-frame=""
    // 產品自己用了 ::before / ::after(墊底色、色條、淡出):不接手圓角,照舊由外框裁,只是開始捲要等(lib/corner-notch.ts `productPseudo`)
    data-product-pseudo={/(?:^|[\s:])(?:before|after):/.test(className ?? '') ? '' : undefined}
    data-scroll-background={background}
    className={cn(
      // 自己有圓角時(`data-own-radius`)不裁(BL-907):捲動內容自己切角,開始捲才不用等主執行緒(styles/base.css「圓角外框裡的捲動內容自己切角」)
      'relative flex flex-col overflow-hidden corner-notch:data-[own-radius]:overflow-visible corner-notch:data-[own-radius]:min-h-0 corner-notch:data-[own-radius]:min-w-0',
      // 焦點框圖層(2026-12-16,BL-510;focus-canonical.md「框怎麼畫」捲動區列):Viewport 聚焦時,在 Root 上與 Viewport 同形同大、
      // 疊在捲動內容上面的 ::after 再畫一次 `focus-ring-inset`。框只畫在 Viewport 自己身上時,貼邊的內容(有定位的格、溢出的字、
      // 被瀏覽器提成獨立圖層的捲動內容)都畫在它上面,框缺一段;這一層 z 1(與捲軸同層,同值時後畫的在上)
      // 疊在 z 1 以內的內容上面;不給更大,否則捲到外層頁面的黏頂頁首底下時,框會畫到頁首上。
      // 幾何不變(線寬 / 顏色 / 往內 2px / 圓角跟 Root;貼到外面的圓角時跟那幾個角,styles/base.css「捲動區焦點框的圓角」),不接指標;Viewport 自己的框照舊留著(兩者同位置)。
      // Viewport 不加 `isolate`:圈住的話,放在捲動區裡的全螢幕層(`fixed`)出不去,會被旁邊的面板壓住。
      // Root 自己也不加(2026-12-17):捲軸是 Root 的子代,consumer 給它的 z 值要能跟 Root 外面的鄰居比 —— 側欄直捲軸 `z-[2]`
      // 疊在右緣調寬把手 `z-[1]` 上面、重疊那段由捲軸收(elevation.spec.md「疊放順序」第 1 列;閘 sidebar-handle-scrollbar-hit-invariant.mjs H1)。
      // Root 一圈住,捲軸的 z 值出不去,那一段就變成把手收(加了 isolate 的那一版 H1 實測 x235–239 打到把手)。
      'after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] [--corner-ring:initial] [--corner-bar-x:initial] [--corner-bar-y:initial]',
      // 放在頁面上時,沒聚焦這一層是藏起來的(styles/base.css「頁面上的捲動區,焦點框那一層沒聚焦時藏起來」)
      'has-[>[data-radix-scroll-area-viewport]:focus-visible]:after:focus-ring-inset',
      background && BACKGROUND[background],
      className,
    )}
    style={{ ...scrollbars.rootStyle, ...style }}
    {...(ownRole ? { role, ...names } : undefined)}
    {...props}
  >
    {/* Viewport canonical(2026-04-23):Root 用 `flex flex-col`,Viewport 用 `flex-1 min-h-0`。
        原 `h-full` 在 Root 為 flex item(外層 flex-1 min-h-0)時失效 — Chrome 不把
        flex-computed 高度視為 `height: 100%` 的 definite anchor,導致 Viewport 撐成
        content height 而非 parent height → 失去 scroll 能力。
        改 Root 為 flex container,Viewport 成 flex item,flex algorithm 給 definite height。
        `w-full` 保留(水平維度不受影響)。 */}
    {/* a11y(2026-04-25 axe scrollable-region-focusable fix;2026-12-01 BL-042 只在捲得動時):Viewport 捲得動時
        tabIndex=0 才能 keyboard focus(Safari 不自動把 scroll container 標 focusable);放得下時不是捲動區
        (ACT 0ssw9k 只適用 scroll distance > 0 的元素),不多一個 Tab 停點。focus-visible:outline 用 DS focus ring。 */}
    <ScrollAreaPrimitive.Viewport
      ref={scrollbars.setViewport}
      style={scrollbars.viewportStyle}
      tabIndex={tabIndex}
      {...(named && overflows ? { role: 'region', ...names } : undefined)}
      className={cn(
        // @focus-suppress A — 焦點框只由外層的 ::after 畫(同形同大、疊在內容上面):外框不裁之後,這裡直角的框會從圓角露出來;承擔者:scroll-area.tsx#ScrollArea
        'flex-1 min-h-0 w-full rounded-[inherit] corner-notch:rounded-none outline-none',
        fillX && '[&>div]:!block [&>div]:!w-full [&>div]:!min-w-0',
        // fillY:包層改單格 grid + 至少撐滿可視高 —— grid 在只有 min-height 時仍把 auto 列撐到那個高(CSS Grid「Stretch auto Tracks」:
        // 「If the free space is indefinite, but the grid container has a definite min-width/height, use that size」,
        // https://www.w3.org/TR/css-grid-1/#algo-stretch),裡面那一層照預設 stretch 拉滿;欄寫 minmax(0,1fr) = 與 fillX 同寬(不以 max-content 撐寬)。
        // 排在 fillX 之後:兩個都開時 display 取 grid(tailwind-merge 取後者)
        fillY && '[&>div]:!grid [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!min-h-full [&>div]:grid-cols-[minmax(0,1fr)]',
      )}
    >
      {/* 貼到圓角外框時才成形的兩層(styles/base.css「圓角外框裡的捲動內容自己切角」);平常是 display: contents,版面跟沒有它們一樣 */}
      {/* `data-scroll-content` = 捲動內容的直接父層。樣式要指「捲動區裡的第一層內容」一律指它,不數中間有幾層(layoutSpace.css、empty.tsx、tabs.tsx) */}
      <div data-corner-window={fillY ? 'fill' : ''}><div data-corner-track="" data-scroll-content="">{children}</div></div>
    </ScrollAreaPrimitive.Viewport>
    <ScrollBar />
    <ScrollAreaCorner />
  </ScrollAreaPrimitive.Root>
  </ScrollAreaScrollbarsProvider>
  )
})
ScrollArea.displayName = 'ScrollArea'

/**
 * viewport 現在捲不捲得動(任一軸 scroll distance > 1px;1px 以內當放得下 = 小數像素捨入)。
 * viewport 本身(外殼被壓矮)或裡面的內容(圖片載入、文字換行、展開)尺寸一變就重量。
 * 2026-12-01 由 Coachmark 的 useContentRegionOverflows 收進這裡(BL-042,一份判定;Coachmark 改用 ScrollArea 預設)。
 */
function useViewportOverflows(viewport: HTMLElement | null) {
  const [overflows, setOverflows] = React.useState(false)
  React.useLayoutEffect(() => {
    if (!viewport) {
      setOverflows(false)
      return
    }
    const measure = () =>
      setOverflows(viewport.scrollHeight - viewport.clientHeight > 1 || viewport.scrollWidth - viewport.clientWidth > 1)
    // 首次量測交給 ResizeObserver 的首次回呼(observe 之後、下一幀版面算完才送),不在掛載當下同步讀:
    // 浮層開啟時這個 layout effect 夾在 Radix 兩批整頁失效中間,同步讀 scrollHeight = 整頁樣式重算多一次
    // (governance/planning/2026-12-13-bl481-dialog-open-close-performance.md H1)。overflows 只決定 viewport 進不進 Tab 路,
    // 晚一幀不影響畫面;Dialog / Sheet 的開啟落點只找輸入框與按鈕(lib/focus-after-trigger.ts firstOpenFocusTarget),不看它。
    if (typeof ResizeObserver === 'undefined') {
      measure()
      return
    }
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    return () => observer.disconnect()
  }, [viewport])
  return overflows
}

/** Root 自己有沒有圓角(使用端用 className 給的)。跟切角一樣等 ResizeObserver 的回呼再讀,不在掛載當下同步讀;class 換了也重看。 */
function useRoundedRoot(viewport: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const root = viewport?.parentElement
    if (!root || typeof ResizeObserver === 'undefined') return
    const sync = () => root.toggleAttribute('data-own-radius', getComputedStyle(root).borderRadius !== '0px' && !productPseudo(root))
    const size = new ResizeObserver(sync), look = new MutationObserver(sync)
    size.observe(root)
    look.observe(root, { attributeFilter: ['class', 'style'] })
    return () => { size.disconnect(); look.disconnect() }
  }, [viewport])
}

const ScrollBar = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  // asChild Omit(BL-705):子固定是滑塊,傳了合併到的是滑塊、軌道整個不見
  Omit<React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>, 'asChild'>
>(({ className, orientation = 'vertical', ...props }, ref) => (
  <ScrollAreaScrollbar
    ref={ref}
    orientation={orientation}
    data-corner-own="" // 自己照外框的圓角切(下面的 clip-path),浮層外框不用替它裁
    className={cn(
      // 不掛 transition-colors:hover 回饋不做過渡(motion.spec.md「hover 回饋不做過渡」);捲軸本體也沒有會變的顏色,
      // 2026-12-12 前掛著的 transition-colors 沒有作用(稽核 L-31)。滑塊 hover 加深即時
      // z 1:捲軸疊在 z 1 以內的捲動內容(黏頂列)上面;不給更大,否則捲軸會穿出外層頁面 z 2 以上的黏頂列;
      // 外層那一列剛好 z 1 時同值、捲軸在上,仍會穿出(scroll-area.spec.md「A11y 預設」)
      // 自己一層(BL-907):捲軸接指標,跟旁邊看不見的滿版框併成同一層時,瀏覽器判不出要捲誰,每次開始捲都要等主執行緒。
      // 用 opacity 不用 transform:分數倍率時線才不會落到別的裝置像素(focus-canonical.md「看不見的框圖層」)
      'z-[1] flex touch-none select-none will-change-[opacity]',
      orientation === 'vertical' && 'h-full w-2.5 border-l border-l-transparent p-[1px] [clip-path:inset(0_round_var(--corner-bar-y,0px))]',
      orientation === 'horizontal' && 'h-2.5 flex-col border-t border-t-transparent p-[1px] [clip-path:inset(0_round_var(--corner-bar-x,0px))]',
      className,
    )}
    {...props}
    // 滑塊用 scrollbar-thumb / -hover semantic alias(2026-05-09 抽 SSOT;DataTable 是原生捲軸、
    // 不吃這組,scroll-area.spec.md「視覺 token」Thumb bg 列)。Token 值仍 = `--border` / `--border-hover`(neutral-5/-6)— 世界級 SaaS
    // scrollbar thumb 要「很淡、幾乎看不見,hover 略深」。
    // 前身直接 `bg-border` borrowing(2026-04 ship)→ semantic alias 收斂 SSOT(避免 thumb 視覺
    // 未來演化時誤動 Field/Input/Checkbox border 視覺)。
    thumbClassName="relative flex-1 rounded-full bg-[var(--scrollbar-thumb)] hover:bg-[var(--scrollbar-thumb-hover)]"
  />
))
ScrollBar.displayName = 'ScrollBar'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const scrollAreaMeta = {
  component: 'ScrollArea',
  family: 'self-contained', // 對齊 scroll-area.spec.md frontmatter(SSOT;同 Separator/OverflowIndicator meta 寫法)
  variants: {

  },
  sizes: {

  },
  states: ['default'],
  tokens: {
    bg: [],
    fg: [],
    ring: ['focus-ring-inset'],
  },
} as const

export { ScrollArea, ScrollBar }
