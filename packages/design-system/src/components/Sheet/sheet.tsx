import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { cva, type VariantProps } from "class-variance-authority"
import { X as XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { TruncatedText } from "@/design-system/patterns/element-anatomy/truncated-text"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { withOverlayEscape } from "@/design-system/lib/overlay-escape"
import { modalMaskProps, withModalMaskOutsidePress } from "@/design-system/lib/overlay-modal-mask"
import { withToastInteraction } from "@/design-system/lib/toast-focus"
import { useExitStartFocusReturn, useTriggerlessFocusReturn, radixTriggerOf } from "@/design-system/lib/overlay-focus-return"
import { createOverlayPortal } from "@/design-system/lib/overlay-portal"
import { ModalMask, ModalOpenProvider, ModalWheelScope } from "@/design-system/lib/modal-scroll-lock"
import { useControllable } from "@/design-system/hooks/use-controllable"
import { firstOpenFocusTarget } from "@/design-system/lib/focus-after-trigger"
import { DescriptionPresenceContext, useDescriptionPresence, useRegisterDescription } from "@/design-system/lib/overlay-description"
import { useI18n } from "@/design-system/lib/i18n/i18n-context"
import {
  SurfaceHeader,
  SurfaceFooter,
  type SurfaceHeaderProps,
} from "@/design-system/patterns/overlay-surface/overlay-surface"
import { Button } from "@/design-system/components/Button/button"
import { ScrollArea } from "@/design-system/components/ScrollArea/scroll-area"
import { surfaceMotion } from "@/design-system/tokens/motion/overlay-motion"
import { FieldSurfaceSizeBoundary } from "@/design-system/components/Field/field-context"

/**
 * Sheet — **右側 Dialog primitive**(給消費者的 canonical)。
 *
 * ── 定位(2026-04-21 canonical)──
 * Sheet 給**消費者**用的唯一合法形式 = **右側開啟的 modal**(side="right"),
 * 內部結構跟 `Dialog` 一致:`SheetHeader` / `SheetBody` / `SheetFooter`(Header / Footer 消費
 * `SurfaceHeader` / `SurfaceFooter` primitive;Body = `ScrollArea` + 內層 padding div,
 * padding token SSOT 在 `patterns/overlay-surface/`)。side="right" 是 defaultVariants,消費者不傳 side。
 *
 * ── 其他 side(top / bottom / left)——**非消費者 API**,內部基建用 ──
 * top / bottom / left 變體保留給 DS 內部基建(例:AppShell 的 Menu 浮層 —— Sidebar 放不下時從 left 滑入)。
 * 消費者 code **禁止** 傳 `side="top" | "bottom" | "left"` — 這些用途需 user 授權。
 *
 * ── 跟 Dialog 的差異 ──
 * - Dialog = 中央 modal:確認、刪除、填的時候不用對照背後清單的表單
 * - Sheet(side="right")= 側滑 modal:要邊看背後清單邊編輯其中一項(怎麼選住 dialog.spec.md「對話框、側板、浮層、引導:用哪一個」)
 * - 兩者 API 結構 1:1 對應,差異只在 side / 動畫 / 初始寬度
 *
 * ── Header / Footer 消費 SurfaceXxx SSOT;Body 走 ScrollArea canonical ──
 * 避免 padding 漂移 — Dialog / Popover / Sheet / Coachmark 共用同一套 overlay-surface
 * padding token(px-loose / py-tight),改 overlay-surface.tsx 四者自動跟進;
 * SheetBody 同 DialogBody:ScrollArea + 內層左右 px-loose,上下由容器依第一個 / 最後一個東西判(layoutSpace.spec.md 規則 4;詳 SheetBody comment)。
 */

// Content 要知道自己是不是 modal(關閉後還焦點:modal 按遮罩收起也還、非 modal 點外面不搶;lib/overlay-focus-return.ts)。
// Radix 沒有把 modal 暴露給 Content,由 Root 經 context 交下去(同 Dialog 的 DialogModalContext)。
const SheetModalContext = React.createContext<boolean>(true)
const Sheet = ({ modal, open: openProp, defaultOpen, onOpenChange, ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) => {
  // 開關狀態由這裡拿著(理由同 Dialog 的 Root)
  const [open, setOpen] = useControllable({ value: openProp, defaultValue: defaultOpen ?? false, onChange: onOpenChange })
  return (
    <SheetModalContext.Provider value={modal ?? true}>
      <ModalOpenProvider value={open}>
        <SheetPrimitive.Root modal={modal} open={open} onOpenChange={setOpen} {...props} />
      </ModalOpenProvider>
    </SheetModalContext.Provider>
  )
}
Sheet.displayName = 'Sheet'

const SheetTrigger = SheetPrimitive.Trigger

const SheetClose = SheetPrimitive.Close

const SheetPortal = createOverlayPortal(SheetPrimitive.Portal)

// 遮罩的樣式:SheetContent 自己的遮罩(ModalMask)與公開的 SheetOverlay 同一份
// 遮罩與面板同一組 何時播 / 時長 / 曲線 / 收尾 / 減少動態 = surfaceMotion(與 DialogOverlay、FileViewer 遮罩同一份;
// dialog.spec.md「動畫」表 Overlay 列、motion.spec.md「進出場動畫 token」表 `--motion-duration-surface` 那列:「模態面板(Dialog/Sheet/FileViewer,面積大位移遠→慢一階)」)。
// 2026-10-07 前這裡自己寫 animate-in/out + motion-reduce:animate-none:時長吃 tw-animate 預設 150ms/ease(沒接 token),
// 減少動態守衛又輸給 data-[state=…] 的權重、從沒生效(待辦總帳 T7 / T8)。這裡只寫幾何。
const SHEET_MASK_CLASS = cn("fixed inset-0 z-50 bg-overlay", surfaceMotion, "data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0")
const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    // 遮罩擋外部指標,畫在遮罩上面的(Toast、使用端疊在遮罩上的元素)照常可點,同 DialogOverlay(lib/overlay-modal-mask.ts;2026-12-16 BL-481)
    {...modalMaskProps}
    className={cn(SHEET_MASK_CLASS, className)}
    {...props}
    ref={ref}
  />
))
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName

// ── sheetVariants ─────────────────────────────────────────────────────────
// side="right" 給**消費者**。top/bottom/left 給 **DS 內部基建**用(如 AppShell 的 Menu 浮層
// 用 side="left")。消費者 code 不傳 side,用 default。
const sheetVariants = cva(
  // 核心容器 — 無 padding(由 SheetBody / SheetHeader / SheetFooter 自理 padding,
  // 對齊 overlay-surface pattern + Dialog canonical)
  // Animation canonical:panel = surfaceMotion 250ms(--motion-duration-surface)雙向一致
  // (D4 audit:500ms 太久 sluggish);何時播 / 收尾 / 減少動態也在 surfaceMotion,這裡只寫 slide 幾何
  // overflow-hidden min-h-0:同 Dialog,補上 overlay-surface primitive 要求的父層契約(2026-09-12)。包著主體的中間層(例:<Tabs>)撐滿,同 DialogContent(2026-12-01 BL-151)。
  // outline-none:側板裡沒有可聚焦控件時開啟落點退回殼本身,修前殼畫出 2px 焦點框(2026-11-26 產品 canary 回報 C11;同族 Popover / Dialog)。
  // @focus-suppress E — E 浮層程式落點;承擔者:側板殼,body 與 footer 都沒有可聚焦控件時開啟落點退回殼本身(本檔 handleSheetOpenAutoFocus);殼本身不可操作,內部控件各自有指示
  `fixed z-50 flex flex-col overflow-hidden min-h-0 [&>*:has(>[data-sheet-body])]:flex-1 bg-surface-raised shadow-[var(--elevation-200)] outline-none transition ease-in-out ${surfaceMotion}`,
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 border-b border-divider data-[state=closed]:slide-out-to-top not-data-[state=closed]:slide-in-from-top",
        bottom:
          "inset-x-0 bottom-0 border-t border-divider data-[state=closed]:slide-out-to-bottom not-data-[state=closed]:slide-in-from-bottom",
        left: "inset-y-0 left-0 h-full w-3/4 border-r border-divider data-[state=closed]:slide-out-to-left not-data-[state=closed]:slide-in-from-left sm:max-w-md",
        right:
          "inset-y-0 right-0 h-full w-3/4 border-l border-divider data-[state=closed]:slide-out-to-right not-data-[state=closed]:slide-in-from-right sm:max-w-md",
      },
    },
    defaultVariants: {
      side: "right",
    },
  }
)

// asChild Omit(2026-07-18 決策2):SheetContent 是固定 edge-anchored surface(overlay + sheetVariants
// 定位/slide 動畫 + onOpenAutoFocus),恆渲染 {children}(consumer body 多節點)→ <Content asChild>
// Radix Slot React.Children.only crash。children 保留(consumer body)。同 Dialog 收窄。
interface SheetContentProps
  extends Omit<React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>, 'asChild'>,
    VariantProps<typeof sheetVariants> {
  /**
   * Portal 目的地(與 `DialogContent` 同名同義,`../Dialog/dialog.spec.md`「`portalContainer`」)。預設 document.body;
   * 「模擬瀏覽器畫布」或嵌入式畫布可傳一個帶 transform 的容器,`fixed` 定位以它為準,側板與遮罩不會跑出畫布。
   * 消費者:AppShell 的 Menu 浮層(`<AppShell portalContainer>` 一路帶到這裡;2026-10-15 r1b 複驗 F10)。
   */
  portalContainer?: HTMLElement | null
  /**
   * 側板寬(px;2026-11-15,`ds-canonical/references/props-naming.md`「尺寸參數」= user「尺寸:甲」)。不傳 = 預設
   * 視窗 75%、640px 以上最寬 28rem(`w-3/4 sm:max-w-md`,畫面不變)。傳了 = 這個寬,但仍不超過畫布的 75%
   * (與預設同一條「旁邊永遠留得出點得到的遮罩」)。只作用在 `side="right"` / `"left"`(上 / 下側板的寬恆是整條)。
   * 2026-11-15 前只能用 `className="「sm:max-w-lg」"` 改(沒有型別;className 仍可用,但改寬走這個參數)。
   */
  width?: number
}

// AutoFocus canonical(對齊 Dialog)— 見 dialog.tsx handleOpenAutoFocus 註解
/** @internal DS 預設 open-focus(首個 body 互動元素)。2026-10-01 起 SheetContent 會**組合** consumer 的 onOpenAutoFocus(consumer 先跑、
 *  沒擋預設才走這支),不再被 `{...props}` 整支蓋掉;自訂前置行為(記下開啟者等)後仍可 import 接力呼叫。
 *  比對只住 lib/focus-after-trigger.ts `firstOpenFocusTarget`(Dialog / Popover 同一支):排除停用(含 `aria-disabled="true"`:忙碌 / 握著焦點時被停用的
 *  Button 不轉原生 disabled)與不在 Tab 路上的(2026-12-04 前自寫選擇器,Select 的表單鏡像輸入框 aria-hidden + tabindex=-1 會被選中,b160 審查 N9)。 */
export const handleSheetOpenAutoFocus = (e: Event) => {
  e.preventDefault()
  const content = e.currentTarget as HTMLElement
  const firstBodyTarget = firstOpenFocusTarget(content, '[data-sheet-body]')
  const firstFooterButton = firstOpenFocusTarget(content, '[data-sheet-footer]', 'button')
  ;(firstBodyTarget ?? firstFooterButton ?? content).focus({ preventScroll: true })
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(({ side = "right", className, style, width, children, onEscapeKeyDown, onOpenAutoFocus, onCloseAutoFocus, portalContainer, ...props }, ref) => {
  // width={數字}(左 / 右側板):寬 = min(指定, 75%),並拿掉預設 class 的 sm:max-w-md 上限(inline style 勝過 class;consumer 的 style 最後展開,仍可蓋)
  const widthStyle: React.CSSProperties | undefined =
    width != null && (side === "right" || side === "left") ? { width: `min(${width}px, 75%)`, maxWidth: "none" } : undefined
  // 關閉後焦點還給開啟者(2026-10-01 預設,待辦總帳 OE29;同 DialogContent):受控 `open`、沒有 SheetTrigger 開的側板,Radix 沒有東西可還。
  // 內容掛上時記下開啟者,關閉時找不到 Radix 觸發點就由全 DS 一支 lib/overlay-focus-return.ts 還;consumer 自己接了的(Sidebar 的 Menu 浮層)照舊先跑、擋了預設就不接。
  const modal = React.useContext(SheetModalContext)
  const focusReturn = useTriggerlessFocusReturn(modal)
  // 沒有 SheetDescription 時不寫 aria-describedby —— Radix 預設指向一個不存在的 id(lib/overlay-description.ts;獨立驗證 OV-15)
  const descriptionPresence = useDescriptionPresence('aria-describedby' in props)
  // Esc 守門要知道「焦點所在的控件在不在這一層裡面」(lib/overlay-escape.ts withOverlayEscape):內容節點走內部 ref,再合進 forwarded ref
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const handleOpenAutoFocus = (e: Event) => {
    focusReturn.onOpenAutoFocus(e)
    onOpenAutoFocus?.(e)
    if (!e.defaultPrevented) handleSheetOpenAutoFocus(e)
  }
  const handleCloseAutoFocus = (e: Event) => {
    onCloseAutoFocus?.(e)
    focusReturn.onCloseAutoFocus(e)
  }
  // 還焦點的時機 = 關閉的那一刻,不等收起動畫;同時撤掉這次開啟加上的 aria-hidden、淡出中的內容 inert(同 DialogContent,
  // lib/overlay-focus-return.ts useExitStartFocusReturn;待辦總帳 R1b-FN1b)。只接 Radix modal;radixDefault = Radix modal 的預設(還給 SheetTrigger)。
  const exitFocus = useExitStartFocusReturn({
    onCloseAutoFocus: handleCloseAutoFocus,
    onOpenAutoFocus: handleOpenAutoFocus,
    radixDefault: (e) => { radixTriggerOf(e.currentTarget instanceof Element ? e.currentTarget : null)?.focus() },
    modal: true,
  })
  // 先取出 ref 再用(同 PopoverContent 的 attachExitFocus;理由見 DialogContent 同一段)
  const attachExitFocus = exitFocus.ref
  const composedRef = useComposedRefs<HTMLDivElement>(React.useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node
    if (modal) attachExitFocus(node)
  }, [modal, attachExitFocus]), ref)
  const within = () => [portalContainer] // 捲動鎖看它在不在頁面內部的捲動區裡(lib/modal-scroll-lock.tsx)
  return (
    <SheetPortal container={portalContainer ?? undefined}>
      <ModalMask modal={modal} within={within} {...modalMaskProps} className={SHEET_MASK_CLASS} />
      <SheetPrimitive.Content
        ref={composedRef}
        onOpenAutoFocus={handleOpenAutoFocus}
        onCloseAutoFocus={exitFocus.onCloseAutoFocus}
        // Sheet 不自設 density,繼承 page 層級的 `html[data-density]`(2026-04-21 canonical 定案)
        className={cn(sheetVariants({ side }), className)}
        style={widthStyle ? { ...widthStyle, ...style } : style}
        {...descriptionPresence.descriptionPresenceProps}
        {...props}
        // modal:按在畫在遮罩上面的東西不算點外面、不關(同 DialogContent;lib/overlay-modal-mask.ts)。非 modal 側板沒有遮罩,照 Radix;
        // 只有通知(Toast)例外:點它、焦點進去都不關(lib/toast-focus.ts,同 DialogContent)
        {...(modal ? { onPointerDownOutside: withModalMaskOutsidePress(props.onPointerDownOutside) } : { onInteractOutside: withToastInteraction(props.onInteractOutside) })}
        // 這一下 Esc 由誰處理(全 DS 一支,判準與出處住 lib/overlay-escape.ts withOverlayEscape):輸入法組字中不關;焦點所在控件宣告了自己還有一層且在這一層裡面 → 留給控件;其餘照舊關閉
        {...withOverlayEscape(onEscapeKeyDown, () => contentRef.current)}
      >
        {/* consumer 自己指定 aria-describedby 時 Radix 誤報「Missing `Description`」的處理,同 DialogContent(理由與出處住 dialog.tsx 同一段註解) */}
        {props['aria-describedby'] != null && <SheetPrimitive.Description hidden />}
        {/* 外面區域給的預設尺寸不往側板裡傳(同 DialogContent;field-context.ts FieldSurfaceSizeBoundary) */}
        <DescriptionPresenceContext.Provider value={descriptionPresence.register}><FieldSurfaceSizeBoundary><ModalWheelScope modal={modal} within={within}>{children}</ModalWheelScope></FieldSurfaceSizeBoundary></DescriptionPresenceContext.Provider>
      </SheetPrimitive.Content>
    </SheetPortal>
  )
})
SheetContent.displayName = SheetPrimitive.Content.displayName

// ── SheetHeader:SurfaceHeader + Close X(對齊 DialogHeader canonical)──────────
// 2026-05-18 audit gap fix:type 對齊 SurfaceHeaderProps,tabsSlot expose
// 給 consumer(per header-canonical.spec.md W1 跨 6 consumer 同契約),可以 type-safe 寫
// `<SheetHeader tabsSlot={<TabsList>…</TabsList>}>`。
// 關閉鈕的讀屏名稱:I18nProvider 的 `sheet.close` → DS 預設「關閉」(lib/i18n/README.md「Fallback chain」;user F1 預設中文、WM 要能傳英文)
function SheetCloseButton() {
  const { t } = useI18n()
  return (
    <SheetPrimitive.Close asChild>
      <Button data-dismiss iconOnly dismiss size="sm" startIcon={XIcon} aria-label={t('sheet', 'close', '關閉')} />{/* i18n-allow: DS 預設 */}
    </SheetPrimitive.Close>
  )
}

const SheetHeader = React.forwardRef<
  HTMLDivElement,
  Omit<SurfaceHeaderProps, 'dismiss' | 'back'>
>(({ className, children, ...props }, ref) => (
  // 2026-05-18:className 不再硬加 justify-between(同 DialogHeader 邏輯,避 column mode 破裂)。
  // 右側〔actions〕〔分隔線〕〔×〕由 SurfaceHeader 的右側按鈕位排(overlay-surface.spec.md「SurfaceHeader」右側按鈕位);
  // Dismiss X = native sm,SurfaceHeader 負 my trick 讓 layout 佔位 24 → chrome-header-height
  <SurfaceHeader ref={ref} className={className} {...props} dismiss={<SheetCloseButton />}>
    {children}
  </SurfaceHeader>
))
SheetHeader.displayName = "SheetHeader"

// ── SheetBody:flex-1 ScrollArea + chrome padding(對齊 DialogBody + ScrollArea canonical) ──
// 捲軸必用 ScrollArea(跨 OS 一致、不吃寬度)— 不自寫 overflow-y-auto。
// padding 搬進 viewport inner div:左右 px-loose;上下由容器自己給(data-layout-body="fill":側板擋住頁面 = 規則 4 第 1 列,
// 底依最後一個東西的邊緣 element 48 / bounded loose / unbounded 0;實作 tokens/layoutSpace/layoutSpace.css,同 DialogBody)。
// data-sheet-body:讓 SheetContent onOpenAutoFocus 找得到 body 第一個互動元素
//
// ── List-as-region 場景(menu / nav / settings list)──
// 不再提供 `flush` variant(2026-05-01 移除)。canonical = consumer 撤左右、清單外框標 unbounded,上下由容器自己判成 0(2026-11-27 起頂部也自判):
// `<SheetBody className="!px-0"><div data-layout-region="unbounded" className="py-2">{items}</div></SheetBody>`(同 DialogBody 註解)
// 詳 DialogBody comment + `tokens/layoutSpace/layoutSpace.spec.md`「List-as-region in overlay body」
// `className` forward 到 **inner content div**(非外層 ScrollArea wrapper)——
// consumer `<SheetBody className="flex flex-col gap-X">` 期望作用於 children 排列;
// 套在 ScrollArea 上會 0 效果(children 住 inner div),曾造成 Sheet form field 完全貼邊。
const SheetBody = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof ScrollArea>
>(({ className, children, ...props }, ref) => (
  // fillY + 內層 min-h-full(2026-11-27 H10,同 DialogBody):內層至少撐滿主體可視高;只放一個 Empty 時 layoutSpace.css 讓它在可視區正中
  <ScrollArea fillY ref={ref} data-sheet-body className="flex-1 min-h-0" {...props}>
    {/* [--width-container-px:0px]:這一層已給兩側 loose,裡面的 WidthContainer 不再加自己的一層(width-container.spec.md「版面規則」,BL-630) */}
    <div data-layout-body="fill" className={cn("min-h-full px-[var(--layout-space-loose)] [--width-container-px:0px]", className)}>
      {children}
    </div>
  </ScrollArea>
))
SheetBody.displayName = "SheetBody"

// ── SheetFooter:SurfaceFooter wrap 加 data-sheet-footer(autoFocus fallback target)──
const SheetFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ ...props }, ref) => <SurfaceFooter ref={ref} data-sheet-footer {...props} />)
SheetFooter.displayName = "SheetFooter"

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  // asChild Omit(BL-705;同 DialogTitle)
  Omit<React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>, 'asChild'>
>(({ className, children, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn("text-body-lg font-medium truncate", className)}
    {...props}
    asChild={false}
  >
    {/* 截斷必附 tooltip(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容」),同 DialogTitle / PopoverTitle(07-29 b644488f 全 DS 收斂時 Sheet 漏了,
        2026-11-10 補;n7 第六節 1)。display="block":h2 是 block container,inline span 量不到 clientWidth。 */}
    <TruncatedText display="block">{children}</TruncatedText>
  </SheetPrimitive.Title>
))
SheetTitle.displayName = SheetPrimitive.Title.displayName

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => {
  // 向 SheetContent 登記「有說明」:沒有任何說明時 SheetContent 不寫 aria-describedby(lib/overlay-description.ts)
  useRegisterDescription()
  return (
    <SheetPrimitive.Description
      ref={ref}
      // title → description 間距 canonical:SheetTitle body-lg(16)+ desc body(14)→ reading-lg token
      // (label tier 決定;對齊 Dialog canonical。Tailwind preflight reset h2/p margin=0 → 必顯式 mt)
      className={cn("mt-[var(--item-gap-label-desc-reading-lg)] text-body text-fg-secondary", className)}
      {...props}
    />
  )
})
SheetDescription.displayName = SheetPrimitive.Description.displayName

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const sheetMeta = {
  component: 'Sheet',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 2026-07-04 audit 對齊:Sheet 本身無 disabled state(surface container,spec 邊界案例明文;對齊 popover/dialog meta pattern)
  states: ['default'],
  tokens: {
    bg: ['bg-surface-raised'],
    fg: ['text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export {
  Sheet,
  SheetPortal,
  SheetOverlay,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
  SheetTitle,
  SheetDescription,
  sheetVariants,
}
