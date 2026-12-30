/**
 * @internal — DS-internal 單元(per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical;spec frontmatter `isInternal`)。
 * 不進 root barrel front-door;由 Combobox / PeoplePicker 等 DS 元件 wrap 消費,end-user app 請用 wrapper 元件。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_TOOLTIP_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { tagVariants } from '@/design-system/components/Tag/tag'
import { AVATAR_STACK_CUTOUT_CLASS, AVATAR_STACK_LABEL_CUTOUT_CLASS, AVATAR_STACK_LABEL_CUTOUT_STYLE, AVATAR_STACK_PREV_DISMISS_CLASS, avatarStackCutoutStyle } from '@/design-system/components/Avatar/avatar'
import { MOTION_DELAY_PLAIN_MS, MOTION_DELAY_CLOSE_MS } from '@/design-system/tokens/motion/motion'

/**
 * OverflowIndicator — +N 觸發器 + HoverCard 顯示溢出內容
 *
 * 統一用 HoverCard（不用 Tooltip）——溢出內容可能需要互動：
 * - 人員 +N：tag dismiss + hover name card
 * - 一般 +N：穩定顯示溢出項目
 *
 * trigger 不用 Tag 元件（Tag 有內建 truncation Tooltip 會跟 HoverCard 衝突），
 * 改用 tagVariants 直接套樣式。
 */

/**
 * @internal
 * circle 形狀每個尺寸的直徑(px)。寬與高都直接讀這裡(inline style,恆為正圓),不再另寫一份 `h-5 / h-6` class
 * (2026-09-27 前是 class 與數字各一份,M17)。circle 接在頭像堆疊尾端時,挖空的幾何 = 左邊那顆頭像的直徑;
 * 堆疊契約是「同尺寸」(avatar.spec.md「頭像堆疊」),所以取自己的直徑。PeoplePicker 量寬的公式(`avatar-stack-overflow.ts`)
 * 把 +N 圓當成跟頭像同尺寸的一格,不另讀寬度。
 */
export const OVERFLOW_INDICATOR_CIRCLE_PX: Record<'sm' | 'md' | 'lg', number> = { sm: 20, md: 24, lg: 24 }

const triggerText: Record<string, string> = {
  // 不寫 leading-*:行高跟著外層(同 Badge/badge.tsx)
  sm: 'text-[10px]', // @token-registry-ok: 20px 圓裡的 +N 用 10px(overflow-indicator.spec.md「sm 用 `text-[10px]` 的理由」)
  md: 'text-caption',
  lg: 'text-caption',
}

export interface OverflowIndicatorProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  count: number
  shape?: 'circle' | 'tag'
  size?: 'sm' | 'md' | 'lg'
  children: React.ReactNode
  className?: string
  /**
   * 按在浮出清單(HoverCard 內容,portal)上的 mousedown(2026-09-30)。消費者用它把「按在自己的零件上焦點不動」的判準
   * 延伸到這張卡 —— 浮出清單在另一個 portal,consumer 自己容器上的 mousedown 判準以 DOM 包含判斷、看不到它。
   * 兩個使用者,同一支判準(`lib/pointer-press.ts` `keepFocusOnPointerPress`):Combobox 搜尋框握著焦點時,按卡裡的 Tag × 焦點不離開搜尋框
   * (規則 `SelectMenu/select-menu.spec.md`「A11y 預設」Focus 段);AgentPanel 輸入盒 textarea 握著焦點時,按附件 +N 卡裡的 × 焦點與打到一半的字
   * 都留在輸入盒(2026-10-01,待辦總帳 OE30;`AgentPanel/agent-panel.spec.md`「AgentPromptInput」)。
   */
  onContentMouseDown?: React.MouseEventHandler<HTMLDivElement>
  /**
   * 浮出清單(HoverCard 內容,portal)的 id(2026-10-07)。消費者用它把這張卡算成自己的零件 —— 卡在另一個 portal,不是觸發點的 DOM 子孫。
   * 唯一用途:Combobox 的「觸發區 + 它的彈出層 = 同一個欄位」判準(`lib/composite-field-focus.ts` `useCompositeFieldBlur` 的 `extra`,經 SelectMenu `fieldParts`):按卡裡的 Tag × 時焦點搬進卡,
   * 不算離開欄位(規則 `Field/form-validation.spec.md` v1 邊界 (a);修前非搜尋型 Combobox 按卡裡的 × 就觸發 consumer 的 onBlur 驗證)。
   */
  contentId?: string
}

/**
 * 觸發點的外觀(形狀 × 尺寸)—— `OverflowIndicator` 與它的量尺 `OverflowIndicatorMeasure` 共用這一份,兩者寬度才會逐像素相同。
 * 游標一般箭頭:+N 只浮出名單、點下去沒有作用(overflow-indicator.spec.md「也沒有 click 切換」;hit-area-canonical.md 滑過原則三-1)。
 */
function triggerClassName(shape: 'circle' | 'tag', size: 'sm' | 'md' | 'lg') {
  return shape === 'tag'
    ? cn(tagVariants({ color: 'neutral', size }), 'cursor-default')
    : cn('relative shrink-0 rounded-full inline-grid', 'text-foreground font-medium cursor-default', triggerText[size])
}
/** 圓形恆為正圓(寬 = 高 = 頭像直徑),不隨字變寬(overflow-indicator.spec.md「邊界案例」大數值) */
const circleSizeStyle = (size: 'sm' | 'md' | 'lg'): React.CSSProperties => ({ height: OVERFLOW_INDICATOR_CIRCLE_PX[size], width: OVERFLOW_INDICATOR_CIRCLE_PX[size] })

/**
 * 「+N」的字(指示器與量尺共用)。整串是**一個**文字節點、外層帶 `data-overflow-count`:
 * 量測端(`useOverflowCount`)要知道「+3」「+12」各多寬時,直接改這個節點的字、量、再改回來 —— 數字的字寬不一樣
 *(本 repo 實測 +1 33.02 / +2 34.97 / +4 35.53 / +10 41.69px),不能拿一個數字的寬代表另一個(2026-10-13 獨立驗證抓到)。
 */
function OverflowCount({ count, className }: { count: number; className?: string }) {
  return <span className={className} data-overflow-count="">{`+${count}`}</span>
}

/**
 * 圓形的字:收起 1–9 個寫「+N」,10 個以上一律「9+」(user 2026-12-23)—— 圓才不用變寬。
 * 讀屏沒有寬度限制,照實念「+12」(同表頭排序順位,`../DataTable/lib/sort-cycle.ts` `sortPriorityLabel`)。
 */
function CircleCount({ count }: { count: number }) {
  if (count <= 9) return <OverflowCount count={count} />
  return (
    <>
      <span aria-hidden data-overflow-count="">9+</span>
      <span className="sr-only">{`+${count}`}</span>
    </>
  )
}

/**
 * 圓形的底與字(指示器與量尺共用),兩個同大的兄弟層。接在頭像後面時各讓什麼(規則:`../Avatar/avatar.spec.md`「頭像堆疊」表):
 *   - 底:讓左邊那顆頭像的縫,也讓它的移除 ×;
 *   - 字:只讓移除 ×。平常一個像素都不少。
 * 什麼時候讓、讓多大全在 `../Avatar/avatar.tsx`「頭像堆疊」段,這裡不寫數字也不寫選擇器。
 * 不掛在外層的觸發點上:遮罩會把全域 :focus-visible 外描邊整圈裁掉。
 */
function CircleFace({ count, size }: { count: number; size: 'sm' | 'md' | 'lg' }) {
  return (
    <>
      <span
        aria-hidden
        className={cn('absolute inset-0 rounded-full bg-secondary', AVATAR_STACK_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS)}
        style={avatarStackCutoutStyle(OVERFLOW_INDICATOR_CIRCLE_PX[size])}
      />
      <span className={cn('relative grid place-content-center', AVATAR_STACK_LABEL_CUTOUT_CLASS, AVATAR_STACK_PREV_DISMISS_CLASS)} style={AVATAR_STACK_LABEL_CUTOUT_STYLE}>
        <CircleCount count={count} />
      </span>
    </>
  )
}

/**
 * tag 形「+N」字的左右內距:指示器與量尺共用這一個值,兩邊才逐像素同寬。
 * 規格沒寫這個值 → 照已發布版(ec7466f5 的 `<span className="px-1">+{count}</span>`)原值保留、不另補規格(F-S8:既有畫面不經 user 同意不改)。
 */
const TAG_COUNT_INSET_X = 'px-1'

/**
 * @internal「+N」的量尺(2026-10-13):與 `OverflowIndicator` 的觸發點同一套外觀、同一個字,但不能互動 —— 不可聚焦、沒有浮出清單、讀屏略過。
 * 給「先量『+N』多寬、再決定收幾個」的呼叫端用(`./overflow-tag-list.tsx` `useOverflowCount`;Combobox 與 AgentPanel 輸入盒附件列經它):沒有東西要收的時候,它代替指示器留在 DOM 裡讓呼叫端量,
 * 由呼叫端把它藏起來(不佔位、看不見)。修前沒溢出時「+N」不渲染,第一次決定只能猜它多寬(猜 60px、實際 33–35px;combobox.spec.md「單行溢出」)。
 * 不帶 `data-overflow-indicator`(那是「畫面上有一顆『+N』」的標記,閘與測試以它找指示器)。
 */
export function OverflowIndicatorMeasure({ count, shape = 'circle', size = 'md' }: { count: number; shape?: 'circle' | 'tag'; size?: 'sm' | 'md' | 'lg' }) {
  return shape === 'tag' ? (
    <span aria-hidden className={triggerClassName('tag', size)}><OverflowCount className={TAG_COUNT_INSET_X} count={count} /></span>
  ) : (
    <span aria-hidden className={triggerClassName('circle', size)} style={circleSizeStyle(size)}><CircleFace count={count} size={size} /></span>
  )
}

function ShrinkWrapList({ children }: { children: React.ReactNode }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)

  // 2026-05-16 audit codex Round 6:rAF capture + cancel on unmount/re-run(defensive hygiene)。
  // 原 callback ref `requestAnimationFrame(() => ...)` 沒 cancel,unmount-during-rAF 可能 fire 後
  // mutate detached element.style — no-op but pattern hygiene 應對齊 DS-wide rAF cancel canonical。
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    let rafId = 0
    rafId = requestAnimationFrame(() => {
      rafId = 0
      const cs = getComputedStyle(container)
      const padL = parseFloat(cs.paddingLeft) || 0
      const padR = parseFloat(cs.paddingRight) || 0
      const gap = parseFloat(cs.gap) || parseFloat(cs.columnGap) || 0
      const available = container.offsetWidth - padL - padR

      const items = Array.from(container.children) as HTMLElement[]
      if (items.length === 0) return

      let currentRow = 0
      let maxRow = 0

      items.forEach(item => {
        const w = item.offsetWidth
        const needed = currentRow > 0 ? currentRow + gap + w : w

        if (needed > available && currentRow > 0) {
          maxRow = Math.max(maxRow, currentRow)
          currentRow = w
        } else {
          currentRow = needed
        }
      })
      maxRow = Math.max(maxRow, currentRow)

      container.style.maxWidth = `${Math.ceil(maxRow) + padL + padR + 1}px`
    })
    return () => { if (rafId) cancelAnimationFrame(rafId) }
  }, [children])

  return (
    <div ref={containerRef} className="flex flex-wrap gap-1 p-2 max-w-[280px]">
      {children}
    </div>
  )
}

/** 名單捲動的鍵與捲到哪(scroll-area.spec.md「鍵盤捲動」列的那幾個鍵;一下 40px = 瀏覽器方向鍵捲動的量) */
const NAMES_SCROLL_KEYS: Record<string, ((view: HTMLElement) => number) | undefined> = {
  ArrowDown: (view) => view.scrollTop + 40,
  ArrowUp: (view) => view.scrollTop - 40,
  PageDown: (view) => view.scrollTop + view.clientHeight,
  PageUp: (view) => view.scrollTop - view.clientHeight,
  Home: () => 0,
  End: (view) => view.scrollHeight,
}

const OverflowIndicator = React.forwardRef<HTMLSpanElement, OverflowIndicatorProps>(
  function OverflowIndicator(
    { count, shape = 'circle', size = 'md', children, className, style, onContentMouseDown, contentId, ...props },
    ref,
  ) {
    const namesRef = React.useRef<HTMLDivElement | null>(null)
    if (count <= 0) return null

    // 焦點留在觸發點(hover-card.spec.md「A11y 預設」Focus:焦點一離開卡片就關),所以名單由觸發點的鍵盤捲,捲動區自己不當停點。
    // 放得下時不攔,鍵照常交給外層(Combobox 的 ↓ 開選單)。
    const scrollNames = (event: React.KeyboardEvent) => {
      const view = namesRef.current?.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]')
      const scrollTopFor = NAMES_SCROLL_KEYS[event.key]
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      if (!view || view.scrollHeight <= view.clientHeight + 1 || !scrollTopFor) return
      event.preventDefault()
      view.scrollTop = scrollTopFor(view)
    }

    // a11y(2026-07-14 dim-6):拆 role="button" + aria-haspopup="dialog" —— trigger 無
    // activation 行為(無 Enter/Space handler,HoverCard 靠 hover/focus 自動開),宣告了
    // button/haspopup 卻按 Enter 無反應 = 對 AT 空承諾。對齊 Avatar hoverCard 同款拆除
    // (avatar.tsx 2026-07-06 + hover-card.spec.md「A11y 預設」:Radix 官方零 role/aria 定位)。
    // trigger 有可見 "+N" 文字,無需 aria-label / role;保留 tabIndex=0 + focus ring(WCAG 2.1.1)。
    const trigger = shape === 'tag' ? (
      <span
        ref={ref}
        data-overflow-indicator=""
        tabIndex={0}
        // 游標一般箭頭:+N 只浮出名單、點下去沒有作用(overflow-indicator.spec.md「也沒有 click 切換」;
        // hit-area-canonical.md 滑過原則三-1「不能讓人以為點下去會做事」)
        className={cn(triggerClassName('tag', size), className)}
        style={style}
        {...props}
      >
        <OverflowCount className={TAG_COUNT_INSET_X} count={count} />
      </span>
    ) : (
      // circle = 頭像堆疊的尾端(avatar.spec.md「頭像堆疊(疊在一起時)」)。
      // 底色 `--secondary`(2026-09-26 採用,待辦總帳 L3;跟 Tag 預設灰同一顆):+N 雖然不能點,但可以 Tab 聚焦、
      // 滑過或聚焦會開名單卡 = 可互動元素;`--muted` 不可當可互動元素的靜止底(color.spec.md
      // 「能不能當可互動元素的靜止底」條 + 「Static Subtle Background」表 `bg-muted` 列「靜態非互動」)。
      // 觸發點只管焦點、滑過與大小;看得到的東西都在 CircleFace。
      <span
        ref={ref}
        data-overflow-indicator=""
        data-avatar-stack=""
        tabIndex={0}
        className={cn(triggerClassName('circle', size), className)}
        style={{ ...circleSizeStyle(size), ...style }}
        {...props}
      >
        <CircleFace count={count} size={size} />
      </span>
    )

    // 2026-05-18 fix(per user audit:所有 hovercard 應消費 hover delay token + motion.spec.md SSOT):
    // plain tier(純列表展開、無 fetch)= MOTION_DELAY_PLAIN_MS,per motion.spec.md 對照表 row;
    // close = MOTION_DELAY_CLOSE_MS。2026-06-11 修:2026-05-18 token 遷移誤挑 rich(原 hardcode 200/300
    // 兩 tier 皆非,遷移未對照 spec 表)— popup 可互動性由 close 緩衝保障,與 open tier 無關。
    return (
      <HoverCard openDelay={MOTION_DELAY_PLAIN_MS} closeDelay={MOTION_DELAY_CLOSE_MS}>
        <HoverCardTrigger asChild onKeyDown={scrollNames}>
          {trigger}
        </HoverCardTrigger>
        {/* 深色 tooltip 殼 = hover-card.tsx HOVER_CARD_TOOLTIP_SURFACE_CLASS(含 text-foreground:data-theme 只換變數不換已繼承的 color,
            2026-10-20 前只寫 data-theme → 淺色頁上清單是黑字配深底 1.92:1,獨立驗證 OV-02) */}
        <HoverCardContent id={contentId} className={HOVER_CARD_TOOLTIP_SURFACE_CLASS} data-theme="dark" onMouseDown={onContentMouseDown}>
          {/* 卡片高度被可用高夾住時在這裡捲(hover-card.spec.md「邊界案例 / 空值」);放得下時畫面不變 */}
          <ScrollArea ref={namesRef} fillX viewportTabIndex={-1} className="min-h-0">
            <ShrinkWrapList>{children}</ShrinkWrapList>
          </ScrollArea>
        </HoverCardContent>
      </HoverCard>
    )
  },
)
OverflowIndicator.displayName = 'OverflowIndicator'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const overflowIndicatorMeta = {
  component: 'OverflowIndicator',
  family: 'self-contained', // 對齊 overflow-indicator.spec.md frontmatter family: self-contained(SSOT)
  variants: {

  },
  sizes: {

  },
  // 2026-07-04 audit 對齊(spec:95「本身無 hover / active / disabled / selected 變化」;code 有 focus-visible ring tsx:106/121)
  states: ['default', 'focus-visible'],
  tokens: {
    bg: ['bg-secondary'],
    fg: ['text-foreground'],
    ring: [],
  },
} as const

export { OverflowIndicator }
