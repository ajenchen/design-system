/**
 * @internal — DS-internal 單元(per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical;spec frontmatter `isInternal`)。
 * 不進 root barrel front-door;由 Avatar(hoverCard)/ OverflowIndicator 等 DS 元件 wrap 消費,end-user app 請用 wrapper 元件。
 */
import * as React from "react"
import * as HoverCardPrimitive from "@radix-ui/react-hover-card"

import { cn } from "@/lib/utils"
import { useLayoutEffect } from "@/design-system/hooks/effects"
import { useControllable } from "@/design-system/hooks/use-controllable"
import { OVERLAY_SIDE_OFFSET, OVERLAY_COLLISION_PADDING, OVERLAY_HIDE_WHEN_DETACHED, OVERLAY_AVAILABLE_HEIGHT, OVERLAY_PREFERRED_PLACEMENT, capHeight } from "@/design-system/tokens/elevation/overlay-geometry"
import { MOTION_DELAY_RICH_MS, MOTION_DELAY_CLOSE_MS } from "@/design-system/tokens/motion/motion"
import { overlayMotion } from "@/design-system/tokens/motion/overlay-motion"
import { anchoredFadeZoom, anchoredSlide } from "@/design-system/lib/anchored-geometry"
import { OverlayAnchorScope, regionSourceNode, useOverlayAnchorRegistry, useRegisterOverlayNode, useTriggerRegionDensity } from "@/design-system/lib/overlay-density"
import { withOverlayEscape } from "@/design-system/lib/overlay-escape"
import { noteCardOpener } from "@/design-system/lib/overlay-focus-return"
import { useOverlayLayer } from "@/design-system/lib/overlay-nesting"
import { ANCHOR_VISIBILITY_CLASS, followAnchorSize, guardUnseenKeys, placementReferenceOf, useAnchorVisibility } from "@/design-system/lib/overlay-anchor-visibility"
import { useOverlayPlacement } from "@/design-system/lib/overlay-placement"
import { ignoreHeldPress } from "@/design-system/lib/overlay-held-key"
import { createOverlayPortal } from "@/design-system/lib/overlay-portal"
import { treatTouchAsHover } from "@/design-system/lib/touch-hover"
import { appearedUnderPointer, hideFromRadixOpen, matchesFocusVisible } from "@/design-system/lib/radix-open-guard"
import { FieldInnerLayerProvider, FieldSurfaceSizeProvider, type FieldSize } from "@/design-system/components/Field/field-context"

/**
 * HoverCard — hover 顯示可互動內容的浮層（行為 primitive）
 *
 * 跟 Tooltip 的差異：內容可互動（按鈕、連結、hover 子元素）。
 *
 * **不含視覺樣式**——底色、邊框、陰影、內距由 consumer 決定。兩種常見外殼各有一份常數(下方),所有使用方消費它、不另抄:
 * - ProfileCard / 內容預覽:`HOVER_CARD_SURFACE_CLASS`(亮色卡片殼,跟隨頁面主題)
 * - OverflowIndicator 溢出清單:`HOVER_CARD_TOOLTIP_SURFACE_CLASS` + `data-theme="dark"`(深色 tooltip 殼)
 *
 * 只提供行為與定位：z-index、動畫與開合延遲、定位（間距 / 視窗邊距 / 高度上限）、沒寫 size 時的預設尺寸；清單住 hover-card.spec.md「純行為 primitive」。
 */

/**
 * 亮色卡片殼(人員卡、連結 / 儲存庫預覽):跟隨頁面主題的浮起面 —— 底色 / 字色 / 邊框 / 圓角 / 陰影同 Popover 殼
 * (popover.tsx PopoverContent;tokens/elevation/elevation.spec.md 配對規則)。**不含內距**:ProfileCard 自帶內距,自訂內容自己加。
 * hover-card.spec.md「純行為 primitive」表第 1 列的唯一住所:Avatar hoverCard 內建外殼(avatar.tsx)與所有 story 都消費這一份。
 * 2026-10-20 前這個殼在 DS 裡手抄 14 處、寫法各異(陰影寫在 class / style、有無字色),其中 6 處沒有陰影、1 處連底色邊框都沒有
 * (獨立驗證 OV-V03 / OV-06;M17)。閘:scripts/gates/browser/overlay-story-contract-invariant.mjs S2(HoverCardContent 一律消費這兩份常數)。
 */
export const HOVER_CARD_SURFACE_CLASS = 'bg-surface-raised text-foreground border border-border rounded-lg shadow-[var(--elevation-200)]'

/**
 * 深色 tooltip 殼(+N 溢出清單):**一定要跟 `data-theme="dark"` 寫在同一個元素上**,而且字色在這一層重新解析(`text-foreground`)——
 * CSS 的 `color` 從外面繼承的是**已解析的值**,`data-theme` 只換變數不換 color;只寫 data-theme 的深色殼,文字是頁面主題的黑字
 * (2026-10-20 前淺色頁量到 1.92:1,獨立驗證 OV-02;規則同 alert.tsx 檔頭「data-theme 必須搭配 text-foreground」與 M3)。
 * hover-card.spec.md「純行為 primitive」表第 2 列的唯一住所:OverflowIndicator 與設計規格頁都消費這一份。
 */
export const HOVER_CARD_TOOLTIP_SURFACE_CLASS = 'bg-tooltip text-foreground rounded-lg'

// 2026-06-11 user 拍板 A 案(要確保所有 hover 延遲都照設計原則):Root 預設接 motion token SSOT
// (rich 700ms open / close 200ms)— 對齊 tooltip.tsx 同 pattern(2026-05-18 起;當時記為 user 拍板、查無原話【AI 推導】)。
// 原裸用 Radix 預設 open 700 / close 300:open 巧合同值、close 300 ≠ canonical 200(drift)。
// Consumer 仍可 per-instance override(Avatar 同值傳入、OverflowIndicator 傳 plain)。
/** 這一張開過沒有。沒開過就不掛內容(頭像每顆都帶名片,一頁幾百顆);開過之後照掛,收起動畫才播得完 */
const HoverCardOpenedContext = React.createContext(true)

// 觸發點登記處:Content 從觸發點那一區讀密度(lib/overlay-density.tsx;density.spec.md「浮層跟觸發點」)
const HoverCard = ({ openDelay = MOTION_DELAY_RICH_MS, closeDelay = MOTION_DELAY_CLOSE_MS, open: openProp, defaultOpen = false, onOpenChange, children, ...props }: React.ComponentProps<typeof HoverCardPrimitive.Root>) => {
  const [open, setOpen] = useControllable({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange })
  const [opened, setOpened] = React.useState(open)
  if (open && !opened) setOpened(true)
  // 收起之前排的「打開」不算數:開著時移進卡片、移回觸發點,Radix 都再排一次(react-hover-card handleOpen),收起時不取消 → 按 Esc 收起,0.7 秒內又自己打開。
  // 「打開」一律晚 `openDelay` 才送來,所以離收起不到那麼久 = 收起之前排的
  const closedAt = React.useRef(0)
  useLayoutEffect(() => { if (!open) closedAt.current = performance.now() }, [open])
  return (
    <OverlayAnchorScope family="hover-card">
      <HoverCardPrimitive.Root openDelay={openDelay} closeDelay={closeDelay} open={open} onOpenChange={(next) => { if (!next || performance.now() - closedAt.current >= openDelay) setOpen(next) }} {...props}>
        <HoverCardOpenedContext.Provider value={opened}>{children}</HoverCardOpenedContext.Provider>
      </HoverCardPrimitive.Root>
    </OverlayAnchorScope>
  )
}

// 觸控也走滑過(2026-12-04,BL-006):Radix 的觸發點與內容讀到觸控指標就不開 / 不關(excludeTouch),
// 這兩處在 Radix 讀之前讓它照滑鼠那條路走(lib/touch-hover.ts;開啟 / 關閉延遲照舊)。consumer 自己的 handler 先跑、看到的是真的指標種類。
// 不是鍵盤給的焦點不開卡(規則同 Tooltip,tooltip.spec.md「A11y 預設」「程式搬來的焦點不顯示」):Radix 的 onFocus 一律排開啟 ——
// 滑鼠關掉對話框、焦點還給觸發點時卡片自己跳出來;滑鼠點下去的聚焦又多排一次,蓋掉滑過那一次的計時編號(react-hover-card handleOpen 不清舊的),
// 離開時取消不到,卡片會在剛打開的對話框上面冒出來。鍵盤 Tab / Esc 還回來的焦點(:focus-visible)照開,滑過照開。
// 點下去的聚焦只放行手指的(focusFromPress):手機上點一下就是靠這次聚焦開卡。卡片開著時用滑鼠點觸發點,卡片本來就不收(HoverCardContent `onPointerDownOutside`)。
const HoverCardTrigger = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Trigger>
>(({ onFocus, onPointerDown, onMouseDown, onPointerEnter, onPointerLeave, ...props }, ref) => {
  const composedRef = useRegisterOverlayNode("hover-card", "trigger", ref)
  const pressMayOpen = React.useRef(false)
  const focusFromPress = React.useRef(false)
  const enteredAt = React.useRef(0)
  return (
    <HoverCardPrimitive.Trigger
      ref={composedRef}
      {...props}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        pressMayOpen.current = event.pointerType !== "mouse"
      }}
      onMouseDown={(event) => {
        onMouseDown?.(event)
        // 聚焦緊接在 mousedown 之後、同一輪事件裡(手指點也會補送 mousedown);過了這一輪就不算,免得連之後程式還回來的焦點也放行
        focusFromPress.current = pressMayOpen.current
        setTimeout(() => { focusFromPress.current = false })
      }}
      onFocus={(event) => { onFocus?.(event); if (!focusFromPress.current && !matchesFocusVisible(event.currentTarget)) hideFromRadixOpen(event) }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event)
        // 點擊或按鍵之後,是這個觸發點換到或露到滑鼠底下(點格子進編輯、清單收掉):不算滑過來,移開再移回來才算(lib/radix-open-guard.ts)
        // 同一下進入送來兩次,只算一次:開過任何浮層後 React 也在 `body` 上聽,滑鼠從 `body` 的空白(產品沒鋪滿整頁)進來時,離開 `body`、進入這裡各送一次(React 19.3.1 還是)。
        // @radix-ui/react-hover-card 1.3.1 的 handleOpen 每次都排一個打開、離開只取消後一個 → 滑鼠早就走了,名片自己打開而且不收。
        // Radix 1.3.2 起會先清前一個;這裡不單獨升它:它把浮層底層的每個套件都釘在新版,只升它就會裝兩份,DataTable、Combobox 各多約 11 KB。整套 Radix 一起升上去之後,`enteredAt` 可以拿掉
        if (enteredAt.current === (enteredAt.current = event.timeStamp) || appearedUnderPointer(event)) hideFromRadixOpen(event)
        else treatTouchAsHover(event)
      }}
      onPointerLeave={(event) => { onPointerLeave?.(event); treatTouchAsHover(event) }}
    />
  )
})
HoverCardTrigger.displayName = HoverCardPrimitive.Trigger.displayName

const HoverCardPortal = createOverlayPortal(HoverCardPrimitive.Portal, ignoreHeldPress)

/**
 * 卡裡沒有 Tab 停點(hover-card.spec.md「A11y 預設」)。Radix 只在內容整個重畫時把可 Tab 的改成 -1(react-hover-card `HoverCardContentImpl` 最後一個 effect);
 * 打開之後才變成停點的 —— 量到放不下才補的捲動區、晚到的按鈕 —— 它不知道,要等下一次重畫,同一張卡前後兩種結果。這裡看著內容,一有就照同一條改。
 */
function useNoTabStops() {
  const observer = React.useRef<MutationObserver | null>(null)
  return React.useCallback((content: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null // 不留住關掉的那一張
    if (!content) return
    observer.current = new MutationObserver(() => { for (const el of content.querySelectorAll<HTMLElement>('*')) if (el.tabIndex >= 0) el.setAttribute('tabindex', '-1') })
    observer.current.observe(content, { childList: true, subtree: true, attributeFilter: ['tabindex'] })
  }, [])
}

// asChild Omit(BL-705;同 DialogContent):子固定是 DS 的區域 provider,傳了合併到的是內部包裝、不是使用端元素
interface HoverCardContentProps extends Omit<React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content>, 'asChild'> {
  /**
   * 最大高度 —— **只能選更矮的上限**(2026-11-24;契約同 `DialogContent` / `PopoverContent` 的 `maxHeight`)。預設上限 = 觸發點那一側的可用高
   * (`OVERLAY_AVAILABLE_HEIGHT`);傳值時取 `min(可用高, 此值)`。數字 = px;字串照原樣。公式住 `tokens/elevation/overlay-geometry.ts` 的 `capHeight`。
   */
  maxHeight?: number | string
}

/** 沒打開過就不掛(`HoverCardOpenedContext`)。套在外面,擺放的預設留在內容自己那一層:對外介面與擺放兩支檢查都從那裡讀 */
const whenOpened = (Content: React.ForwardRefExoticComponent<HoverCardContentProps & React.RefAttributes<React.ElementRef<typeof HoverCardPrimitive.Content>>>) => {
  Content.displayName = 'MountedHoverCardContent'
  return React.forwardRef<React.ElementRef<typeof HoverCardPrimitive.Content>, HoverCardContentProps>((props, ref) => (React.useContext(HoverCardOpenedContext) || props.forceMount ? <Content {...props} ref={ref} /> : null))
}

const HoverCardContent = whenOpened(React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  HoverCardContentProps
>(({ className, style, maxHeight, side = OVERLAY_PREFERRED_PLACEMENT.hoverCard.side, align = OVERLAY_PREFERRED_PLACEMENT.hoverCard.align, sideOffset = OVERLAY_SIDE_OFFSET, avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached = OVERLAY_HIDE_WHEN_DETACHED, onPointerEnter, onPointerLeave, children, ...props }, ref) => {
  // 登記進浮層疊(lib/overlay-nesting.ts):卡片是從觸發點開出來的一層 —— 觸發點住在另一層浮層裡時(清單旁的詳情裡的頭像),點卡片不關那一層
  const anchorRegistry = useOverlayAnchorRegistry("hover-card")
  const layerRef = useOverlayLayer<React.ElementRef<typeof HoverCardPrimitive.Content>>(() => regionSourceNode(anchorRegistry), ref)
  // 錨點看不看得到由 DS 判(lib/overlay-anchor-visibility.ts;視窗那一關扣 collisionPadding、捲動區裡只露一小條也算看得到)
  const attachAnchorVisibility = useAnchorVisibility<React.ElementRef<typeof HoverCardPrimitive.Content>>("hover-card", hideWhenDetached, collisionPadding, followAnchorSize, guardUnseenKeys)
  // 擺放(全 DS 一支,lib/overlay-placement.ts;elevation.spec.md「擺放」):side 是 left / right 兩側都放不下 → 改擺
  const overlayPlacement = useOverlayPlacement<React.ElementRef<typeof HoverCardPrimitive.Content>>({
    enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding,
    reference: () => placementReferenceOf(anchorRegistry, "hover-card"),
  })
  const attachPlacement = overlayPlacement.attach
  const attachNoTabStops = useNoTabStops()
  const contentNodeRef = React.useRef<React.ElementRef<typeof HoverCardPrimitive.Content> | null>(null)
  const visibilityRef = React.useCallback((node: React.ElementRef<typeof HoverCardPrimitive.Content> | null) => {
    // 卡片不搬焦點,但用滑鼠按裡面的按鈕,焦點會跟著進去 → 收起、或連同觸發點一起不見時要還
    noteCardOpener(node, contentNodeRef.current, anchorRegistry?.trigger.current)
    contentNodeRef.current = node
    attachAnchorVisibility(node)
    attachPlacement(node)
    attachNoTabStops(node)
    layerRef(node)
  }, [anchorRegistry, attachAnchorVisibility, attachPlacement, attachNoTabStops, layerRef])
  // 觸發點那一區的兩軸檔位(不鎖任何一軸;稽核 R7-04 甲:照 density.spec.md 預設「繼承」,只是來源從整頁改成觸發點那一區)
  const { attrs: regionDensity, ref: contentRef } = useTriggerRegionDensity("hover-card", visibilityRef)
  return (
  // HoverCardPortal(2026-04-23):把 Content 搬到 `document.body`。
  // 不 Portal 時 Content 會 DOM-nested 在 trigger subtree,如 trigger 位於 OverflowIndicator
  // `data-theme="dark"` tooltip 內部 → Avatar 自帶 HoverCard 的 Content 也卡在 dark subtree,
  // CSS var(--foreground) 繼承 dark 值 → ProfileCard 內部文字變 white 看不見(user 抓的 bug)。
  // Portal 到 body 讓 CSS 繼承 chain 從 app root data-theme 起算,不受 trigger subtree 污染。
  //
  // collisionPadding = OVERLAY_COLLISION_PADDING(8,與其他錨定浮層同一個;elevation.spec.md「擺放」)。2026-12-08 BL-352 前是 12,
  // 理由寫「Radix / browser rounding 讓 visual padding 少 1-2px」—— 實測不成立(scripts/gates/browser/overlay-placement-invariant.mjs E 列量貼邊的卡片離視窗邊 = 8)。
  <HoverCardPortal>
    <HoverCardPrimitive.Content
      ref={contentRef}
      {...regionDensity}
      // side / align / sideOffset / 碰撞與 data-side-fallback:不必改擺 → 使用端的值原樣;要改 → DS 判的值(lib/overlay-placement.ts)
      {...overlayPlacement.contentProps}
      // 錨點失去版面時不畫(同 Tooltip;詳 tokens/elevation/overlay-geometry.ts)
      hideWhenDetached={hideWhenDetached}
      className={cn(
        // @focus-suppress E — E 浮層程式落點;承擔者:浮層開啟時的程式落點
        "z-50 outline-none",
        // 2026-05-04 viewport-aware 高度上限(對齊 Popover):header/footer 永遠 in-viewport,body 壓縮 scroll。
        // 上限本身寫在下方 style.maxHeight(2026-11-24 起讀 overlay-geometry 的 capHeight;class 讀不到 TS 常數)
        // 2026-05-05 audit dim 35 fix:加 `min-h-0` 完成 M25 chain invariant
        "flex flex-col overflow-hidden min-h-0",
        // 何時播 / 時長 / 曲線 / 收尾 / 減少動態 = overlayMotion(tokens/motion/overlay-motion.ts;與 Popover / DropdownMenu / Tooltip 同一份,只差減少動態時不多留那一格);
        // 這裡只寫幾何。(2026-07-05 曾在此補 motion-reduce 豁免,但那條守衛的權重輸給 data-[state=…]:animate-*,
        // 從來沒生效 —— 2026-10-07 改由共用常數只在 motion-safe 下宣告動畫,待辦總帳 T7)
        // 拿掉那一刻才還焦點,不多留看不見的那一格:瀏覽器會先把那一格裡的焦點收走,就還不回去了(motion.spec.md「開合動畫」;BL-1473)
        overlayMotion.replace('data-[state=closed]:overlay-exit-hold', ''),
        anchoredFadeZoom,
        anchoredSlide,
        "origin-[var(--radix-hover-card-content-transform-origin)]",
        // 錨點看不到 → 藏;只露一小條、Radix 卻藏了外殼 → 蓋回可見(lib/overlay-anchor-visibility.ts)
        ANCHOR_VISIBILITY_CLASS,
        className,
      )}
      // 高度上限 = capHeight(可用高, maxHeight)(與 Popover / DropdownMenu / Dialog 同一條公式);consumer 的 style 最後展開,仍可蓋
      style={{ maxHeight: capHeight(OVERLAY_AVAILABLE_HEIGHT, maxHeight), ...style }}
      {...props}
      asChild={false}
      // Esc 由誰處理 = 全 DS 同一道守門(lib/overlay-escape.ts;正在淡出的卡片不收,交給下一層)
      {...withOverlayEscape(props.onEscapeKeyDown, () => contentNodeRef.current)}
      // 按在自己的觸發點上不算點外面:卡片留著。觸發點自己、或包著它的欄位會打開選單或清單的照收,免得兩個疊在一起(右鍵也是)
      onPointerDownOutside={(event) => {
        props.onPointerDownOutside?.(event)
        const trigger = anchorRegistry?.trigger.current
        if (!event.detail.originalEvent.button && trigger?.contains(event.target as Node) && !trigger.closest('[aria-haspopup]')) event.preventDefault()
      }}
      // 觸控也走滑過(BL-006,同 HoverCardTrigger):手指移進 / 移出卡片照滑鼠那條路取消 / 排關閉
      onPointerEnter={(event) => {
        onPointerEnter?.(event)
        // 正在淡出:移進去不算,不然收完 0.7 秒後又自己打開
        if (event.currentTarget.dataset.state === "closed") hideFromRadixOpen(event)
        else treatTouchAsHover(event)
      }}
      onPointerLeave={(event) => { onPointerLeave?.(event); treatTouchAsHover(event) }}
    >
      {/* 卡片內容是一個區域:沒寫 size 的欄位控件與按鈕 = 表上 HoverCard 列的 sm、明寫的優先;最近一層勝,外面的區域本身就擋掉(BL-688;規則只住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」) */}
      <FieldInnerLayerProvider><FieldSurfaceSizeProvider size={HOVER_CARD_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider></FieldInnerLayerProvider>
    </HoverCardPrimitive.Content>
  </HoverCardPortal>
  )
}))
HoverCardContent.displayName = HoverCardPrimitive.Content.displayName

/** 懸浮卡片內容給沒寫 size 的欄位控件與按鈕的預設尺寸 = overlay-chrome-sizing.spec.md「Size canonical」表 HoverCard 列(body sm / footer sm);同 popover.tsx POPOVER_REGION_SIZE 一套 */
const HOVER_CARD_REGION_SIZE: FieldSize = "sm"

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const hoverCardMeta = {
  component: 'HoverCard',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default'],
  tokens: {
    // 2026-07-16 deep-audit A.1b:清 Phase-1 佔位 — HoverCard 為純行為 primitive,
    // Content 不套任何 bg/fg(spec「純行為 primitive」段);bg-surface-raised 屬 consumer(ProfileCard)。
    bg: [],
    fg: [],
    ring: [],
  },
} as const

export { HoverCard, HoverCardTrigger, HoverCardContent }
