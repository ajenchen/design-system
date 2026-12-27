import * as React from 'react'
import { createPortal } from 'react-dom'
import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area'
import { cn } from '@/lib/utils'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { isLaidOut } from '@/design-system/lib/when-laid-out'

/**
 * ScrollArea — 自訂樣式的捲動區(Radix ScrollArea primitive 包裝)
 *
 * 實作 = Radix ScrollArea primitive 的包裝。
 *
 * ── 為什麼需要 ScrollArea ──
 * Native scrollbar 跨 OS 不一致:
 *   macOS: overlay(不吃寬度,預設隱藏,滾動時浮出)
 *   Windows / Linux: always-visible(永遠吃 ~15-17px 寬度)
 *
 * 結果:同一個 DataTable / Sheet / Dialog 內容在 macOS 看起來對齊,在 Windows
 * 右側被吃 17px 跑版(「Left pinned + Row Actions」那張圖的問題)。
 *
 * ScrollArea 用 Radix 包裝自建 overlay 捲軸 → **跨 OS 一致不吃寬度**,
 * 指標在捲動區上時浮現(含滾輪捲動;只用鍵盤捲動時不浮現 —— Radix type="hover" 只聽 pointerenter / pointerleave)。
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

/**
 * 放在內容裡的捲軸要畫到哪一個外框(undefined = 不在 ScrollArea 的內容裡)。捲軸跟捲動盒並排才貼得住外框的邊;
 * 留在捲動盒裡的話,捲動盒是定位基準,捲軸會跟著內容捲走(scroll-area.spec.md「Orientation」)。
 */
const BarHost = React.createContext<HTMLElement | null | undefined>(undefined)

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
>(({ className, children, fillX, fillY, viewportTabIndex, role, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby, ...props }, ref) => {
  // 捲動區的名稱(BL-781):掛在根層 = 名稱掛在不聚焦的 div 上,鍵盤停到 Viewport 時念不到;沒有 role 的 div 又不准有名稱(ARIA generic)
  const ownRole = role !== undefined && role !== 'region'
  const named = !ownRole && !!(ariaLabel || ariaLabelledby)
  // 不傳 viewportTabIndex、或有名稱時才量(量的是 viewport 本身捲不捲得動);其餘照傳的值,不掛觀察器
  const [viewport, setViewport] = React.useState<HTMLDivElement | null>(null)
  const [root, setRoot] = React.useState<HTMLElement | null>(null)
  const overflows = useViewportOverflows(viewportTabIndex === undefined || named ? viewport : null)
  const tabIndex = viewportTabIndex === undefined ? (overflows ? 0 : undefined) : (viewportTabIndex ?? undefined)
  const [focused, setFocused] = React.useState(false)
  const names = { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby }
  return (
  <ScrollAreaPrimitive.Root
    ref={useComposedRefs(ref, setRoot)}
    className={cn('relative flex flex-col overflow-hidden', className)}
    {...(ownRole ? { role, ...names } : undefined)}
    {...props}
  >
    {/* Viewport canonical(2026-04-23):Root 用 `flex flex-col`,Viewport 用 `flex-1 min-h-0`。
        原 `h-full` 在 Root 為 flex item(外層 flex-1 min-h-0)時失效 — Chrome 不把
        flex-computed 高度視為 `height: 100%` 的 definite anchor,導致 Viewport 撐成
        content height 而非 parent height → 失去 scroll 能力。
        改 Root 為 flex container,Viewport 成 flex item,flex algorithm 給 definite height。
        `w-full` 保留(水平維度不受影響)。
        `relative`:內容裡絕對定位的東西(例:只給讀屏的隱藏字)由捲動盒框住、跟著內容捲。沒有的話算在 Root 的範圍裡,
        表單驗證把欄位捲進畫面時 Root 會被程式一起捲走,標題列不見(scroll-area.spec.md「邊界案例」)。 */}
    {/* a11y(2026-04-25 axe scrollable-region-focusable fix;2026-12-01 BL-042 只在捲得動時):Viewport 捲得動時
        tabIndex=0 才能 keyboard focus(Safari 不自動把 scroll container 標 focusable);放得下時不是捲動區
        (ACT 0ssw9k 只適用 scroll distance > 0 的元素),不多一個 Tab 停點。focus-visible:outline 用 DS focus ring。 */}
    <ScrollAreaPrimitive.Viewport
      ref={setViewport}
      tabIndex={tabIndex}
      onFocus={(event) => { if (event.target === event.currentTarget) setFocused(true) }}
      onBlur={(event) => { if (event.target === event.currentTarget) setFocused(false) }}
      {...(named && overflows ? { role: 'region', ...names } : undefined)}
      className={cn(
        'relative flex-1 min-h-0 w-full rounded-[inherit] focus-visible:focus-ring-inset',
        fillX && '[&>div]:!block [&>div]:!w-full [&>div]:!min-w-0',
        // fillY:包層改單格 grid + 至少撐滿可視高 —— grid 在只有 min-height 時仍把 auto 列撐到那個高(CSS Grid「Stretch auto Tracks」:
        // 「If the free space is indefinite, but the grid container has a definite min-width/height, use that size」,
        // https://www.w3.org/TR/css-grid-1/#algo-stretch),裡面那一層照預設 stretch 拉滿;欄寫 minmax(0,1fr) = 與 fillX 同寬(不以 max-content 撐寬)。
        // 排在 fillX 之後:兩個都開時 display 取 grid(tailwind-merge 取後者)
        fillY && '[&>div]:!grid [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!min-h-full [&>div]:grid-cols-[minmax(0,1fr)]',
      )}
    >
      <BarHost.Provider value={root}>{children}</BarHost.Provider>
    </ScrollAreaPrimitive.Viewport>
    <Bar />
    <ScrollAreaPrimitive.Corner />
    {/* 焦點框圖層(2026-12-16,BL-510;focus-canonical.md「框怎麼畫」捲動區列):Viewport 聚焦時,在 Root 裡與 Viewport 同形同大、
        疊在捲動內容上面的一層再畫一次 `focus-ring-inset`。框只畫在 Viewport 自己身上時,貼邊的內容(有定位的格、溢出的字、
        被瀏覽器提成獨立圖層的捲動內容)都畫在它上面,框缺一段;這一層 z 1(與捲軸同層,同值時後畫的在上)
        疊在 z 1 以內的內容上面;不給更大,否則捲到外層頁面的黏頂頁首底下時,框會畫到頁首上。
        幾何不變(線寬 / 顏色 / 往內 2px / 圓角跟 Root),不接指標;Viewport 自己的框照舊留著(兩者同位置)。
        是一個元素、只在 Viewport 有焦點時才放進來(2026-12-25):用 Root 的 `::after` 畫會跟使用端自己寫的 `after:`(色條、淡出)搶同一個偽元素,
        一直放著會改到使用端 `[&>*]`、`last:` 選到的東西。要不要畫由 `:focus-visible` 決定,滑鼠點進來時不畫。
        外面那層 `contents` 不產生盒子:使用端的 `[&>*]:bg-*` 塗不到,不會在聚焦時蓋住整塊內容。
        Root 自己有內距(class 或行內 `padding`)時 Viewport 退在內距裡,框也要退:內距一層一層繼承進來,最裡面那層才畫框。
        `order-1`:內容裡的捲軸比框晚畫進 Root 時,框仍在捲軸上面(彈性容器裡絕對定位的子代照 order 決定誰蓋誰)。
        內距與底色帶 `!`:使用端的 `[&>*]:p-*`、`[&_span]:bg-*` 改得到的話,框會退錯位置、或聚焦時蓋住整塊內容。
        Viewport 不加 `isolate`:圈住的話,放在捲動區裡的全螢幕層(`fixed`)出不去,會被旁邊的面板壓住。
        Root 自己也不加(2026-12-17):捲軸是 Root 的子代,consumer 給它的 z 值要能跟 Root 外面的鄰居比 —— 側欄直捲軸 `z-2`
        疊在右緣調寬把手 `z-1` 上面、重疊那段由捲軸收(elevation.spec.md「疊放順序」第 1 列;閘 sidebar-handle-scrollbar-hit-invariant.mjs H1)。
        Root 一圈住,捲軸的 z 值出不去,那一段就變成把手收(加了 isolate 的那一版 H1 實測 x235–239 打到把手)。 */}
    {focused && (
      <span aria-hidden className="hidden rounded-[inherit] p-[inherit]! [[data-radix-scroll-area-viewport]:focus-visible~&]:contents">
        <span className="pointer-events-none absolute inset-0 z-1 order-1 rounded-[inherit] bg-transparent! p-[inherit]!">
          <span data-scroll-ring="" className="block size-full rounded-[inherit] bg-transparent! focus-ring-inset" />
        </span>
      </span>
    )}
  </ScrollAreaPrimitive.Root>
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
    const measure = () => {
      // 整塊藏著時四個大小都是 0,不是放得下:留著藏之前的,切回來第一格就在 Tab 路上(BL-1373;同 lib/when-laid-out.ts 的「藏著時不量」)。
      // 不包 whenLaidOut:它一建立就同步讀版面,下面那段說明為什麼這裡不讀
      if (isLaidOut(viewport)) setOverflows(viewport.scrollHeight - viewport.clientHeight > 1 || viewport.scrollWidth - viewport.clientWidth > 1)
    }
    // 首次量測交給 ResizeObserver 的首次回呼(observe 之後、下一幀版面算完才送),不在掛載當下同步讀:
    // 浮層開啟時這個 layout effect 夾在 Radix 兩批整頁失效中間,同步讀 scrollHeight = 整頁樣式重算多一次
    // (governance/planning/2026-12-13-bl481-dialog-open-close-performance.md H1)。overflows 只決定 viewport 進不進 Tab 路,
    // 晚一幀不影響畫面;Dialog / Sheet 的開啟落點只找輸入框與按鈕(lib/focus-after-trigger.ts firstOpenFocusTarget),不看它。
    // 沒有 ResizeObserver 的只有不算版面的測試環境(jsdom),量也量不到
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    return () => observer.disconnect()
  }, [viewport])
  return overflows
}

const Bar = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  // asChild Omit(BL-705):子固定是滑塊,傳了合併到的是滑塊、軌道整個不見
  Omit<React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>, 'asChild'>
>(({ className, orientation = 'vertical', ...props }, ref) => (
  <ScrollAreaPrimitive.ScrollAreaScrollbar
    ref={ref}
    orientation={orientation}
    className={cn(
      // 不掛 transition-colors:hover 回饋不做過渡(motion.spec.md「hover 回饋不做過渡」);捲軸本體也沒有會變的顏色,
      // 2026-12-12 前掛著的 transition-colors 沒有作用(稽核 L-31)。滑塊 hover 加深即時
      // z 1:捲軸疊在 z 1 以內的捲動內容(黏頂列)上面;不給更大,否則捲軸會穿出外層頁面 z 2 以上的黏頂列;
      // 外層那一列剛好 z 1 時同值、捲軸在上,仍會穿出(scroll-area.spec.md「A11y 預設」)
      'z-1 flex touch-none select-none',
      orientation === 'vertical' && 'h-full w-2.5 border-l border-l-transparent p-[1px]',
      orientation === 'horizontal' && 'h-2.5 flex-col border-t border-t-transparent p-[1px]',
      className,
    )}
    {...props}
    asChild={false}
  >
    {/* Thumb 用 scrollbar-thumb / -hover semantic alias(2026-05-09 抽 SSOT;DataTable 是原生捲軸、
         不吃這組,scroll-area.spec.md「視覺 token」Thumb bg 列)。Token 值仍 = `--border` / `--border-hover`(neutral-5/-6)— 世界級 SaaS
         scrollbar thumb 要「很淡、幾乎看不見,hover 略深」。
         前身直接 `bg-border` borrowing(2026-04 ship)→ semantic alias 收斂 SSOT(避免 thumb 視覺
         未來演化時誤動 Field/Input/Checkbox border 視覺)。 */}
    <ScrollAreaPrimitive.ScrollAreaThumb
      className={cn('relative flex-1 rounded-full bg-[var(--scrollbar-thumb)] hover:bg-[var(--scrollbar-thumb-hover)]')}
    />
  </ScrollAreaPrimitive.ScrollAreaScrollbar>
))
Bar.displayName = ScrollAreaPrimitive.ScrollAreaScrollbar.displayName

/** 使用端放在 ScrollArea 內容裡的捲軸(多半是橫向那一條):直接放、包在 Fragment 或別的元件裡,都畫到外框的邊上 */
const ScrollBar = React.forwardRef<React.ElementRef<typeof Bar>, React.ComponentPropsWithoutRef<typeof Bar>>((props, ref) => {
  const host = React.useContext(BarHost)
  const bar = <Bar ref={ref} {...props} />
  return host === undefined ? bar : host && createPortal(bar, host)
})
ScrollBar.displayName = Bar.displayName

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
