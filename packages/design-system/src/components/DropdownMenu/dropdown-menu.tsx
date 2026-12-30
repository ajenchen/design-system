import * as React from "react"
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"
import { ChevronRight, type LucideIcon } from "lucide-react"
// 鍵盤接線(開關狀態 / Tab 離開 / 子選單 Esc)住在 dropdown-menu-keyboard.ts —— 本檔只留視覺層(2026-09-26 拆檔,見該檔檔頭)
// 排在前面:它帶著 lib/overlay-focus-return,名片(HoverCard)也用、比這裡早載入;照原來的位置,壓縮後行事曆那個入口多 0.1 kB
import { DropdownMenuKeyboardProvider, DropdownMenuLevelProvider, useDropdownMenuRootKeyboard, useDropdownMenuSubKeyboard, useDropdownMenuOpenState,
  useMenuContentKeyboard, useMenuTriggerRef, triggerPointerFocusHandlers, useSubMenuContentKeyboard, useSubMenuTriggerRef } from './dropdown-menu-keyboard'

import { cn } from "@/lib/utils"
import { named } from '@/design-system/lib/named-component'
import type { AvatarData } from "@/design-system/components/Avatar/avatar"
import { MenuItem, PlainMenuItem, type MenuItemProps } from "@/design-system/components/Menu/menu-item"; import { SwitchIndicatorTrack } from '@/design-system/components/Switch/switch-track'; import { hasSlotContent } from "@/design-system/lib/slot-content" // 同一行:本檔超過 800 行上限,只准不變長
import { OVERLAY_SIDE_OFFSET, OVERLAY_COLLISION_PADDING, OVERLAY_HIDE_WHEN_DETACHED, repositionSubMenus, OVERLAY_AVAILABLE_HEIGHT, OVERLAY_PREFERRED_PLACEMENT, OVERLAY_VIEWPORT_MAX_WIDTH, capHeight } from "@/design-system/tokens/elevation/overlay-geometry"
import { useRowSize, ICON_SIZE, type RowSize } from "@/design-system/patterns/element-anatomy/item-anatomy"
import { overlayMotion } from "@/design-system/tokens/motion/overlay-motion"
import { anchoredFadeZoom, anchoredSlide } from "@/design-system/lib/anchored-geometry"
import { outsideWhileOpen } from "@/design-system/lib/outside-while-open"
import { OverlayAnchorScope, regionSourceNode, useOverlayAnchorRegistry, useRegisterOverlayNode, useTriggerRegionDensity } from "@/design-system/lib/overlay-density"
import { skipModified } from "@/design-system/lib/modifier-keys"
import { ignoreHeldPress } from "@/design-system/lib/overlay-held-key"
import { useOverlayLayer } from "@/design-system/lib/overlay-nesting"
import { ANCHOR_VISIBILITY_CLASS, followAnchorSize, guardUnseenKeys, placementReferenceOf, useAnchorVisibility } from "@/design-system/lib/overlay-anchor-visibility"
import { FieldMenuAlignContext, subMenuOffsets, useOverlayPlacement } from "@/design-system/lib/overlay-placement"
import { createOverlayPortal } from "@/design-system/lib/overlay-portal"
import { isPointerStill, markPointerGrab, useCursorMover } from '@/design-system/hooks/use-input-modality'
import { readOnceAs, treatTouchAsHover } from '@/design-system/lib/touch-hover'
import { useWindowedRowAttributes } from '@/design-system/lib/windowed-rows'
import { MenuBody, MenuRows } from './dropdown-menu-rows'
// 停用原因的接法(停得到、按了不做事、側邊 Tooltip、讀屏念原因)住在 dropdown-menu-disabled-reason.tsx(2026-12-08 拆檔,見該檔檔頭)
import { explainedDisabledClass, useDisabledItem } from './dropdown-menu-disabled-reason'
import { useOwnElement, type OwnElementProps } from './dropdown-menu-own-element' // asChild
import { menuOf } from './dropdown-menu-item-removal'

/**
 * DropdownMenu — Radix DropdownMenu + MenuItem visual layer
 *
 * 架構分工：
 * - Radix primitives：behavior（keyboard nav, focus management, aria roles）
 *   —— 兩處由 DS 蓋掉 Radix 預設(2026-09-25 user 拍板,待辦總帳 B10 / B11;見下方「鍵盤」段):
 *   選單開著按 Tab = 收起全部、從開啟者往下走(Radix 預設擋掉 Tab);子選單 Esc = 只關這一層(Radix 預設關整棵)。
 * - MenuItem：visual（layout, padding, icon alignment, typography）
 *
 * Radix primitive 是外層容器,擁有反白(`data-[highlighted]`)的長相:反白是唯一的游標,誰最後搬動它就用誰的畫法
 *(滑鼠搬的 → 底色、鍵盤搬的 → 框;`radixCursorClass` + `useCursorMover`,focus-canonical 規則一「兩類元件」+ 規則二)。
 * MenuItem 內層只負責佈局,不加互動樣式;項目上**沒有任何 `hover:` 樣式**(滑鼠停著不算搶)。
 *
 * ── Hover / highlight canonical(2026-04-22 修正)──
 * 用 Radix 官方的 `data-[highlighted]` attribute,**不用 `:focus-visible` / `:hover` /
 * `:focus`**:
 *   - Radix 在 **mouse hover、keyboard arrow nav、focus move in** 時自動 set `data-highlighted`
 *   - mouse leave / focus move out / menu close 時自動清掉
 *   - 不會在 click 後留殘影(Radix 內部已處理)
 *   - 跨瀏覽器一致(不依賴 `:focus-visible` 的 heuristic)
 *
 * 曾經用過 「focus-visible:bg-neutral-hover」 的理由:避免 click 後殘影。但實測:mouse hover
 * 觸發 Radix 程式化 `.focus()`,Chromium / Safari / Firefox 對 programmatic focus 是否 fire
 * `:focus-visible` 行為不一致,導致 mouse hover 有時無 bg。改用 `data-[highlighted]:` 後行為
 * 一致 —— Radix 用 `data-highlighted` 標記目前項目,滑鼠移過與鍵盤移動共用同一個狀態,比 `:focus` 可靠(shadcn 現行版反而是 `focus:bg-accent`,本 DS 刻意不同)。(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx#L76)
 */

/** @internal — 右鍵選單(鍵盤打開)也讀它;consumer 用 `minWidth`。root barrel 排除。 */
const DROPDOWN_MENU_MIN_WIDTH_PX = 180 // 動作選單最小寬度地板(px;主選單、子選單、右鍵選單只讀這一個值)。規則住 dropdown-menu.spec.md「浮層規格」表「最小寬度」列(與 SelectMenu 的 240 分開記)
/** @internal — menu 形浮層共用 class(DropdownMenu/SelectMenu/Command 內部);consumer 不 hand-craft menu surface,用元件本身。root barrel 排除(subpath 仍可 wrap 後用)。 */
const floatingLayerClass = [
  'z-50 overflow-hidden rounded-lg border border-border bg-surface-raised',
  // 何時播 / 收尾 / 減少動態由 overlayMotion 負責(tokens/motion/overlay-motion.ts);這裡只寫幾何
  overlayMotion,
  anchoredFadeZoom,
  anchoredSlide,
  'origin-[var(--radix-dropdown-menu-content-transform-origin)]',
].join(' ')

// ── Size:統一用 RowSizeContext(item-layout module),消除本地 SizeContext 漂移 ──
type SizeKey = RowSize

// ── Shared item classes on Radix primitive ──
// Highlight(hover + keyboard nav): 用 Radix `data-[highlighted]` canonical(見 docblock)
const radixItemClass = [
  // @focus-suppress A — Radix 用 roving focus 把 DOM 焦點放在項目上,但反白(data-highlighted)滑鼠 hover 也會觸發程式化 focus,
  //   瀏覽器對程式化 focus 的 :focus-visible 跨瀏覽器不一致(見檔頭 docblock),所以抑制瀏覽器那圈、改由本檔依
  //   useCursorMover 判反白來歷(2026-09-09 起;不是 useInputModality —— 那是常駐清單的訊號);承擔者:radixCursorClass 畫在 data-[highlighted] 項上的 focus-ring-inset(鍵盤搬的反白)
  'relative cursor-pointer select-none outline-none',
  // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
  'data-[disabled]:pointer-events-none data-[disabled]:text-fg-disabled data-[disabled]:cursor-default',
].join(' ')

/**
 * 反白(Radix `data-highlighted`)怎麼畫 —— 反白是這裡**唯一的游標**(Radix Menu:反白 = DOM 焦點,滑鼠移過
 * `onPointerMove → item.focus()` 搶走、方向鍵搶回 —— https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx),
 * 誰最後搬動它就用誰的畫法(focus-canonical 規則一「兩類元件」+ 規則二,user 2026-09-09「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11)):
 *   滑鼠搬的:反白 = hover → 底色、無框。
 *   鍵盤搬的:反白 = 游標 → 畫框(列撐滿選單寬 → 內描邊)、不上底色。
 * 兩種畫法永遠不同時出現;項目上**沒有 `hover:` 樣式**,鍵盤把反白搬走後滑鼠停留列的底色跟著消失(滑鼠停著不算搶;
 * user 2026-09-09 三問;shadcn DropdownMenuItem 同樣只畫 focus:、沒有 hover: —— https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx)。
 * 選中 / checked 列的底色由各 item 另外釘住(item-anatomy「選中 × 互動疊加」),框照樣疊在上面。
 * 2026-09-09 之前未選中的反白列用 hover 同色底(AI 推導自 Radix 慣例,user 撤回);
 * 2026-09-09 下午之前鍵盤分支多帶 `hover:bg-neutral-hover`,滑鼠停留列與鍵盤游標列會同時亮。
 */
const radixCursorClass = (cursorByKeyboard: boolean) =>
  cursorByKeyboard
    ? 'data-[highlighted]:focus-ring-inset'
    : 'data-[highlighted]:bg-neutral-hover'
/** 滑鼠或觸控移過項目 = 指標搶走反白(鏡射 Radix Menu 的 whenMouse 加上下面的 touchAsHover —— https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx);capture 版搶在 Radix 自己的 onPointerMove 之前記來歷。2026-12-20 前只算 mouse(當時 Radix 不理觸控);觸控一定先有 pointerdown(模組層已記成指標),加進來只是讓鏡射跟 Radix 實際放行的一致。筆照 Radix 不理。 */
const radixGrab = (consumer: PointerHandler) => (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse' || e.pointerType === 'touch') markPointerGrab(e); consumer?.(e) }

// ── 觸控也走滑過(2026-12-20,BL-006 通盤盤點補上;機制與依據住 lib/touch-hover.ts)──
// Radix Menu 的項目反白、子選單「停 100ms 打開」、內容記指標方向都包 `whenMouse`(只放行 mouse);這裡在 Radix 讀 `pointerType` 的那一次報成 mouse,
// 觸控照滑鼠那條路走(計時、寬限區全照 Radix,不另寫觸控規則);滑鼠 / 筆原樣。consumer 自己的 handler 先跑、看到的仍是真的 touch。全部 Radix 的觸控略過與 DS 接上的地方由 scripts/tests/test-hover-revealed-affordances.mjs 第 (4) 條對帳。
type PointerHandler = React.PointerEventHandler<HTMLDivElement> | undefined
// 鍵盤在搬反白時,滑鼠「離開」某一列不搶焦點(真的移到別列才搶,見 radixGrab):清單自己捲了、滑鼠底下換了一列,瀏覽器也會補發離開,Radix 收到就把焦點收回選單再落到第一項(dropdown-menu.spec.md「浮層規格」開著時變矮)。
// `byKeyboard`(只有離開才給):寫成 pen = 選單收焦點的那一次讀不到滑鼠;子選單觸發項自己的那一次(清掉開啟計時、寬限區)在前面,照舊讀到滑鼠
// 滑鼠沒動、卻落進另一層選單 = 那一層在它底下變大變小,也不算離開。開在左側的子選單內容變寬,會先往右長、蓋到停在觸發項上的滑鼠,再擺回左邊;
// 這之間只要有人先讀了版面,瀏覽器就補發一次離開,Radix 收走焦點,子選單自己關掉。落在同一層的別列(滾輪捲過)照舊收
/**
 * 是這種離開 → true。那一次沒算離開,瀏覽器卻從此以為滑鼠在 `layer` 裡(擺回左邊只改 transform,不重算):滑鼠接著直接離開,收到離開的就是 `layer` 的那一列;
 * `row` 的子選單還開著 → 把那次離開也給 `row`(滾輪把 `row` 捲走也是:滑鼠沒動,底下換成同一份選單的別項;底下不是選單 = 整份選單被搬走,不算)。這之間收過任何一次移動 = 瀏覽器已經重算,不用補(比 `pointerout` 晚到,直接離開的那一下還來得及;不比座標 —— 走一圈回到同一點也算動過;捕獲 = 頁面外層擋掉冒泡也收得到)
 */
const stayed = ({ nativeEvent, currentTarget: row, relatedTarget }: React.PointerEvent<HTMLDivElement>) => {
  const layer = isPointerStill(nativeEvent) && menuOf(relatedTarget)
  if (!layer || layer === menuOf(row)) return false
  const next = (out: PointerEvent) => {
    if (menuOf(out.relatedTarget) === layer || (isPointerStill(out) && !menuOf(out.relatedTarget))) return
    document.removeEventListener('pointerout', next)
    if (menuOf(out.target) === layer && row.dataset.state === 'open' && !row.contains(out.relatedTarget as Node | null)) row.dispatchEvent(new PointerEvent('pointerout', out))
  }
  document.addEventListener('pointerout', next)
  document.addEventListener('pointermove', () => document.removeEventListener('pointerout', next), { once: true, capture: true })
  return true
}
const touchAsHover = (consumer: PointerHandler, byKeyboard?: boolean) => (e: React.PointerEvent<HTMLDivElement>) => { consumer?.(e); if (byKeyboard || stayed(e)) e.pointerType = 'pen'; treatTouchAsHover(e) }
// 子選單觸發項補兩次(2026-12-20 tb2 規格核對 M1):Radix 的 MenuSubTrigger 把自己的 whenMouse(開子選單計時)組進 props 再交給 MenuItemImpl,MenuItemImpl 又組一層自己的 whenMouse(反白 + 聚焦)—— 同一顆 move / leave 讀兩次 pointerType(@radix-ui/react-menu 2.2.4 dist/index.mjs
// MenuSubTrigger 的 onPointerMove / onPointerLeave → MenuItemImpl 的同名 handler)。只補一次 = 只開子選單、不反白;疊兩次照 touch-hover.ts「疊在同一顆事件上」。每顆事件該補幾次由 test-hover-revealed-affordances.mjs 第 (4) 條從 Radix 原始碼數出來對帳。
const touchAsHoverTwice = (consumer: PointerHandler, byKeyboard?: boolean) => (e: React.PointerEvent<HTMLDivElement>) => { consumer?.(e); if (byKeyboard || stayed(e)) { e.pointerType = 'pen'; return readOnceAs(e, 'pointerType', 'mouse') } treatTouchAsHover(e); treatTouchAsHover(e) }

/**
 * 四種項目(一般 / 子選單 / 勾選 / 單選)開頭都要的:這一列的尺寸、游標是不是鍵盤帶的,以及掛在 Radix 項目上、使用端 props 蓋得過的那幾個。
 * 虛擬游標的框只在鍵盤模態下畫(對齊 :focus-visible 啟發式;SSOT = hooks/use-input-modality.ts)
 */
function useMenuRow(children: React.ReactNode) {
  return {
    size: useRowSize(),
    cursorByKeyboard: useCursorMover() === 'keyboard',
    rowDefaults: {
      // 2026-07-05:typeahead 只比對 label——children 為字串時 auto-forward textValue,避免 Radix
      // fallback 拿整段 textContent(label+description+badge+shortcut 串接)比對。consumer 顯式
      // textValue 在項目的 {...props} 較後 spread,仍優先。
      textValue: typeof children === 'string' ? children : undefined,
      ...useWindowedRowAttributes(),
    },
  }
}

/** 項目裡面那一列只負責畫:角色、底色、指標都由外層的 Radix 項目管 */
const DRAWN_ROW = { role: 'presentation', className: 'bg-transparent! hover:!bg-transparent pointer-events-none', textTakesPointer: true } as const

// ── 鍵盤:選單開著時按 Tab / 子選單裡按 Esc(2026-09-25 user 拍板,待辦總帳 B10 / B11)──
// 規則住所 = ds-canonical/references/keyboard-model-canonical.md「彈出框開著時的 Tab 與 Esc」;機械落地 = ./dropdown-menu-keyboard.ts(「從觸發點算下一站」與 SelectMenu 共用 lib/focus-after-trigger.ts)。

// ── Root ──
// **預設 non-modal(2026-09-10 user 指出:這是 popover 那一類的互動,不是 dialog 那一類)**。
// Radix 的 modal menu 會在開啟時對外面整片下 `pointer-events: none`(DismissableLayer 的
// `disableOutsidePointerEvents`),於是選單開著時在外面點任何東西,**第一次點擊只會被拿去關選單**,
// 要再點第二次才會生效 —— user 2026-09-10 在分頁的 inlineAction 選單上抓到:「為何該選單打開後點擊其他 tab
// 沒有反應?要再點第二下才有反應」。選單是浮層(popover)不是對話框(dialog):它不接管整個畫面,
// 所以外面的第一次點擊應該同時關掉它並命中目標。`modal={true}` 仍可由 consumer 顯式指定
//(需要擋住背景互動的情境,例如破壞性確認流程)。
//
// modal 時另有一件要處理:Radix 會把 trigger 所在的 app subtree 設成 aria-hidden,瀏覽器仍
// 讓 subtree 內原本的 trigger 留在 sequential focus order,axe 因而正確報 aria-hidden-focus。
// 由 Root SSOT 對所有 DropdownMenu 統一同步 trigger tab stop;Portal 仍保留 React context,
// 所以不需要 consumer/story 各自 patch。non-modal 沒有 aria-hidden,這段自然是 no-op。(開關狀態 + modal 由 dropdown-menu-keyboard.ts 的 context 給)
const DropdownMenu = ({
  open,
  defaultOpen,
  onOpenChange,
  modal = false,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Root>) => {
  // 開關狀態由本層擁有、受控地交給 Radix(Tab 離開與子選單 Esc 傳到根都要從 DS 這一側關掉選單;見 dropdown-menu-keyboard.ts)
  const { resolvedOpen, handleOpenChange, keyboard, level, openState } = useDropdownMenuRootKeyboard({ open, defaultOpen, onOpenChange, modal })
  return (
    <DropdownMenuKeyboardProvider keyboard={keyboard} level={level} openState={openState}>
      {/* 觸發點登記處:Content 從觸發點那一區讀密度(lib/overlay-density.tsx;density.spec.md「浮層跟觸發點」) */}
      <OverlayAnchorScope family="dropdown-menu">
        <DropdownMenuPrimitive.Root open={resolvedOpen} onOpenChange={handleOpenChange} modal={modal} {...props} />
      </OverlayAnchorScope>
    </DropdownMenuKeyboardProvider>
  )
}
DropdownMenu.displayName = DropdownMenuPrimitive.Root.displayName

const DropdownMenuTrigger = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Trigger>
>(({ className, tabIndex, onPointerDown, onFocus, onKeyDown, onBlur, ...props }, ref) => {
  const { open: rootOpen, modal } = useDropdownMenuOpenState()
  const modalOpen = modal && rootOpen
  // 記下觸發點:選單開著按 Tab 時從它算下一站(B11;dropdown-menu-keyboard.ts)
  const setMenuTriggerRef = useMenuTriggerRef(ref)
  // 同一個節點也登記成密度來源(lib/overlay-density.tsx)
  const setRef = useRegisterOverlayNode("dropdown-menu", "trigger", setMenuTriggerRef)
  return (
    <DropdownMenuPrimitive.Trigger
      ref={setRef}
      // 滑鼠點觸發鈕收起選單不畫鍵盤焦點框(BL-444;接法與理由住 dropdown-menu-keyboard.ts triggerPointerFocusHandlers)
      {...triggerPointerFocusHandlers({ onPointerDown, onFocus, onKeyDown, onBlur })}
      // modal open 時 trigger 位於 Radix aria-hidden subtree：移出 sequential focus order；關閉時仍由 Radix programmatically focus，且恢復 consumer 原 tabIndex。
      tabIndex={modalOpen ? -1 : tabIndex}
      // 2026-07-05:非 asChild 裸用需可見 focus 指示(WCAG 2.4.7)——原 `outline-none` 讓裸 Trigger 完全無 focus ring。消費 Button focus canonical(button.tsx buttonVariants base)。asChild+Button 場景同名 class 重複,無影響。
      className={cn(className)}
      {...props}
    />
  )
})
DropdownMenuTrigger.displayName = DropdownMenuPrimitive.Trigger.displayName
// DropdownMenuGroup — 對齊 MenuGroup 的 group separation 設計語言
//
// 設計語言(跨 Menu-like 元件統一,SSOT 見 item-anatomy.spec.md
// 「Group auto-separation」):
//   每個 group 上下各 8px padding,相鄰 group 之間用 border-divider 分隔
//   兩個 group 之間視覺 gap = 8px(上一個 bottom)+ 8px(下一個 top)= 16px + border
//
// MenuGroup(menu-item.tsx)實作:`py-2 [&+&]:border-t [&+&]:border-divider`
//   (在 Command.List 下提供 Content 邊界 8px + group 間 16px gap)
//
// DropdownMenuGroup(本元件)實作:`[&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t
// [&+&]:border-divider`(因為 DropdownMenuContent 已有 py-2 提供 Content 邊界
// 的 8px,只需在第二個起的 group 加 8+8 = 16px gap + border)
//
// **視覺結果等同**:兩種實作的 visual output 一致,只是「padding 住在哪層」
// 不同。不強制統一 CSS 表達式——DropdownMenuContent 的 py-2 是純視覺 Content
// 邊界 padding(Radix roving focus 依 collection refs + element.focus(),不讀
// CSS padding;對齊 spec.md「為什麼不直接套 py-2」段)。Group 若再套 py-2 會
// double padding,故 Group 用 mt-2/pt-2 只加在第二個起。
const DropdownMenuGroup = /* @__PURE__ */ named('DropdownMenuGroup', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Group>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Group>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Group
    ref={ref}
    className={cn('[&+&]:border-t [&+&]:border-divider [&+&]:mt-2 [&+&]:pt-2', className)}
    {...props}
  />
)))

// 不得拿來包 DropdownMenuSubContent:子選單刻意不經 Portal、留在父選單裡,才吃得到父選單那一層的密度屬性
// (density.spec.md「浮層跟觸發點」表「子選單」列);包了就會逃到 body、拿整頁密度。DS 與 WM 目前沒有使用處(2026-11-12 git grep 0 筆)。
const DropdownMenuPortal = createOverlayPortal(DropdownMenuPrimitive.Portal, ignoreHeldPress)

// ── Sub ──
// 開關狀態由本層擁有(受控交給 Radix),並提供「關掉這一層」給子選單的 Esc 用(B10:Esc 只關最內層、焦點回上一層那一項;dropdown-menu-keyboard.ts)。
// 一般函式沒有 displayName 欄位,`named` 的型別收不下;用 Object.assign 做同一件事,沒用到時一樣能整段刪掉
const DropdownMenuSub = /* @__PURE__ */ Object.assign(({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Sub>) => {
  const { resolvedOpen, handleOpenChange, level } = useDropdownMenuSubKeyboard({ open, defaultOpen, onOpenChange })
  return (
    <DropdownMenuLevelProvider level={level}>
      <DropdownMenuPrimitive.Sub open={resolvedOpen} onOpenChange={handleOpenChange} {...props} />
    </DropdownMenuLevelProvider>
  )
}, { displayName: 'DropdownMenuSub' })

const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup

// ── Content ──
interface DropdownMenuContentProps
  // asChild Omit(2026-07-18 決策2):Content 恆注入固定 <RowSizeProvider> + <ScrollArea>
  // wrapper 於 Portal 內 → <Content asChild> 會把 Content props slot-merge 到非-DOM Provider 上而壞。
  // children 保留(合法渲染於固定 wrapper 內)。
  extends Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>, 'asChild'> {
  size?: SizeKey
  /**
   * 最小寬度（px）**只能把下限往上拉**:有效下限 = `max(180px, 觸發元件寬度, minWidth)`(預設 `max(180px, 觸發元件寬度)`,窄 trigger 吃 180px 地板),
   * 傳得比預設小照預設畫、不會比觸發元件窄(2026-11-17 A95;跟表格三個工具面板同一套,props-naming.md「尺寸參數」第 8 條。之前是整個取代預設下限)。
   */
  minWidth?: number
  /**
   * 最大高度 ——**可選更低上限**。預設已 viewport-adaptive(夾到 trigger→視窗碰撞邊界的剩餘高度、
   * 離窗 ≥8px、超過即捲動);傳 `maxHeight` 只在「想比視窗剩餘更矮」時用(取 `min(視窗剩餘, maxHeight)`)。
   * 數字 = px;2026-11-24 起另收字串(`60svh` / `calc(100svh - 120px)`),契約同 `DialogContent` / `PopoverContent` 的 `maxHeight`
   * (公式住 `tokens/elevation/overlay-geometry.ts` 的 `capHeight`)。
   */
  maxHeight?: number | string
  /** 只把看得到的列放進 DOM(預設 `false`;上千列、開得慢時才開,代價見 dropdown-menu.spec.md「長選單只畫看得到的列」)。`DropdownMenuSubContent` 同名 */
  virtualScroll?: boolean
}

// 主體只有一份,`virtualScroll` 開了用哪一套畫列由呼叫端給(同 menu-item.tsx 的 createRow)
const createContent = (VirtualRows?: typeof MenuRows) => outsideWhileOpen(React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Content>,
  DropdownMenuContentProps
>(({ className, size = 'md', side = OVERLAY_PREFERRED_PLACEMENT.dropdownMenu.side, sideOffset = OVERLAY_SIDE_OFFSET, avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached = OVERLAY_HIDE_WHEN_DETACHED, align = OVERLAY_PREFERRED_PLACEMENT.dropdownMenu.align, minWidth, maxHeight, virtualScroll, children, onKeyDown, onCloseAutoFocus, onEscapeKeyDown, onInteractOutside, style, ...props }, ref) => {
  // 記下根內容(觸發點是透明錨點時靠它的 id 找開啟者)+ 開著按 Tab(B11)+ Tab 離開時不自動還焦點 + 子選單剛開時收到的 Esc 交給最上層(B10)
  // + 關閉的那一刻就還焦點、淡出中的選單 inert、每次打開換一份新的內容(BL-415)—— 全在 dropdown-menu-keyboard.ts
  const menuKeyboard = useMenuContentKeyboard(ref, onKeyDown, onCloseAutoFocus, onEscapeKeyDown, onInteractOutside, props.onPointerDownOutside)
  // 登記進浮層疊(lib/overlay-nesting.ts):選單是從觸發鈕開出來的一層 —— 觸發鈕住在另一層浮層裡時(清單旁的詳情標題列的「⋯」),點選單不關那一層
  const anchorRegistry = useOverlayAnchorRegistry("dropdown-menu")
  const layerRef = useOverlayLayer<React.ElementRef<typeof DropdownMenuPrimitive.Content>>(() => regionSourceNode(anchorRegistry), menuKeyboard.ref)
  // 錨點看不看得到由 DS 判(lib/overlay-anchor-visibility.ts;視窗那一關扣 collisionPadding、捲動區裡只露一小條也算看得到)
  const attachAnchorVisibility = useAnchorVisibility<React.ElementRef<typeof DropdownMenuPrimitive.Content>>("dropdown-menu", hideWhenDetached, collisionPadding, followAnchorSize, guardUnseenKeys, menuKeyboard.close)
  // 擺放(全 DS 一支,lib/overlay-placement.ts;elevation.spec.md「擺放」):side 是 left / right(右鍵選單從指標那一點往右開)兩側都放不下 → 改擺
  // 包在 FieldMenuAlignScope 裡(右鍵選單對齊觸發區)→ align 由 DS 量了判;只管這一層,不往選單裡面的浮層傳
  const fieldAlign = React.useContext(FieldMenuAlignContext)
  const overlayPlacement = useOverlayPlacement<React.ElementRef<typeof DropdownMenuPrimitive.Content>>({
    enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,
    reference: () => placementReferenceOf(anchorRegistry, "dropdown-menu"),
  })
  const attachPlacement = overlayPlacement.attach
  const visibilityRef = React.useCallback((node: React.ElementRef<typeof DropdownMenuPrimitive.Content> | null) => {
    attachAnchorVisibility(node)
    attachPlacement(node)
    layerRef(node)
  }, [attachAnchorVisibility, attachPlacement, layerRef])
  // 觸發點那一區的兩軸檔位(lib/overlay-density.tsx;內容根元素掛上去才讀、關著不讀)
  const { attrs: regionDensity, ref: contentRef } = useTriggerRegionDensity("dropdown-menu", visibilityRef)
  return (
  <DropdownMenuPortal>
    <DropdownMenuPrimitive.Content
      key={menuKeyboard.contentKey}
      ref={contentRef}
      {...regionDensity}
      // side / align / sideOffset / 碰撞與 data-side-fallback:不必改擺 → 使用端的值原樣;要改 → DS 判的值(lib/overlay-placement.ts)
      {...overlayPlacement.contentProps}
      // 錨點失去版面時不畫(同 Tooltip;詳 tokens/elevation/overlay-geometry.ts)
      hideWhenDetached={hideWhenDetached}
      // Density:不鎖,跟觸發點那一區(上方 regionDensity;2026-11-11 user「浮層密度:跟按鈕」,在那之前是跟整頁)。
      // menu item 高度 = field-height-{size},而 field-height 隨 density 變(md 28/32/36 → lg 32/36/40)→ 鎖 data-density="md"
      // 會把選單釘在 md-scale,對不上 lg 觸發點(2026-06-15 移除 409b91da a11y 批次順手加的 data-density)。tier 仍由 size prop 決定。
      // Focus return on close:還給誰照 Radix 內建 default(close 時 focus 還 trigger;W3C APG menubar「Escape: …return focus to the element…from which the menu was opened」,
      // https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/menubar/menu-and-menubar-pattern.html#L153),
      // 時機改成關閉的那一刻(BL-415);Tab 離開 / 開啟者被移除兩條例外與時機的理由都住 dropdown-menu-keyboard.ts useMenuContentKeyboard。
      className={cn(floatingLayerClass, 'flex flex-col min-h-0', ANCHOR_VISIBILITY_CLASS /* 錨點看不到 → 藏;只露一小條、Radix 卻藏了外殼 → 蓋回可見(lib/overlay-anchor-visibility.ts) */, className)}
      style={{
        boxShadow: 'var(--elevation-200)',
        minWidth: `max(${DROPDOWN_MENU_MIN_WIDTH_PX}px, var(--radix-dropdown-menu-trigger-width)${minWidth != null ? `, ${minWidth}px` : ''})`,
        maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH, // 字比視窗長時夾在視窗內、由列截斷(BL-1450;dropdown-menu.spec.md「浮層規格」最大寬度)
        // 2026-07-18 viewport-adaptive max-h(對齊 HoverCard/Popover 既有 canonical):夾到「trigger 到
        //   碰撞邊界(已內縮 collisionPadding=8px)的剩餘高度」→ 高選單不溢出視窗、離視窗邊 ≥8px、
        //   短選單仍貼內容;consumer `maxHeight` 為**可選更低上限**(min 取小者)。inline style 非 class,
        //   故動態 maxHeight 不觸 Tailwind 掃描陷阱。2026-11-24 起公式讀 overlay-geometry 的 capHeight(全 DS 一條)。
        maxHeight: capHeight(OVERLAY_AVAILABLE_HEIGHT, maxHeight), ...style, // 外面的 style 合併進來(同 Popover / HoverCard / Tooltip 的內容;留在 ...props 會整個取代陰影、最小寬與高度上限)
      }}
      {...props}
      onAnimationEnd={(event) => { props.onAnimationEnd?.(event); repositionSubMenus(event) }}
      onPointerMove={touchAsHover(props.onPointerMove)}
      // 選單開著按 Tab = 收起全部、從開啟者往下 / 往上走(B11;蓋掉 Radix 的擋 Tab)
      onKeyDown={menuKeyboard.onKeyDown}
      onCloseAutoFocus={menuKeyboard.onCloseAutoFocus}
      {...menuKeyboard.escapeProps}
      onInteractOutside={menuKeyboard.onInteractOutside}
    >
      <FieldMenuAlignContext.Provider value={false}><MenuBody size={size} Rows={virtualScroll && VirtualRows}>{children}</MenuBody></FieldMenuAlignContext.Provider>
    </DropdownMenuPrimitive.Content>
  </DropdownMenuPortal>
  )
}))
const DropdownMenuContent = /* @__PURE__ */ createContent(MenuRows)
DropdownMenuContent.displayName = DropdownMenuPrimitive.Content.displayName

/** @internal DS 內部從不開 `virtualScroll` 的選單用:跟 `DropdownMenuContent` 同一個主體,只是不收 `virtualScroll`。 */
export const PlainDropdownMenuContent = /* @__PURE__ */ createContent() as React.ForwardRefExoticComponent<Omit<DropdownMenuContentProps, 'virtualScroll'> & React.RefAttributes<HTMLDivElement>>
PlainDropdownMenuContent.displayName = DropdownMenuPrimitive.Content.displayName

// ── SubContent ──
const DropdownMenuSubContent = /* @__PURE__ */ named('DropdownMenuSubContent', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.SubContent>,
  // asChild Omit(BL-705;同 DropdownMenuContent):子固定是 DS 的 provider + ScrollArea,傳了合併到的是內部包裝
  Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent>, 'asChild'> & Pick<DropdownMenuContentProps, 'virtualScroll'>
>(({ className, children, virtualScroll, onKeyDown, onEscapeKeyDown, sideOffset = OVERLAY_SIDE_OFFSET, alignOffset = 0, collisionPadding = OVERLAY_COLLISION_PADDING, avoidCollisions = true, style, ...props }, ref) => {
  const size = useRowSize()
  // 子選單裡 Tab 收起全部層(B11)、Esc 只關這一層(B10)—— dropdown-menu-keyboard.ts
  const subKeyboard = useSubMenuContentKeyboard(ref, onKeyDown, onEscapeKeyDown)
  // 登記進浮層疊(lib/overlay-nesting.ts):子選單的錨點 = 它的 SubTrigger(Radix 寫在子選單上的 aria-labelledby)
  const layerRef = useOverlayLayer<React.ElementRef<typeof DropdownMenuPrimitive.SubContent>>(subTriggerOf, subKeyboard.ref)
  // 擺放(全 DS 一支,lib/overlay-placement.ts;elevation.spec.md「擺放」):左右兩側都放不下 → 下方 → 上方 → 空間最大再推回;
  // side 被 Radix 鎖在右側(OVERLAY_PREFERRED_PLACEMENT.subMenu),改擺時改交位移(overlay-geometry.ts lockedSideOffsets)
  const { attach: attachPlacement, placement } = useOverlayPlacement<React.ElementRef<typeof DropdownMenuPrimitive.SubContent>>({
    enabled: true, side: OVERLAY_PREFERRED_PLACEMENT.subMenu.side, align: OVERLAY_PREFERRED_PLACEMENT.subMenu.align, sideOffset, avoidCollisions, collisionPadding,
    lockedSide: subMenuOffsets,
    reference: (node) => {
      const trigger = subTriggerOf(node)
      const rect = trigger?.getBoundingClientRect()
      return trigger && rect ? { rect, element: trigger, laidOut: rect.width > 0 || rect.height > 0 } : null
    },
  })
  const contentRef = React.useCallback((node: React.ElementRef<typeof DropdownMenuPrimitive.SubContent> | null) => {
    ignoreHeldPress(node) // 子選單不經傳送門,自己掛
    attachPlacement(node)
    layerRef(node)
  }, [attachPlacement, layerRef])
  return (
    <DropdownMenuPrimitive.SubContent
      ref={contentRef}
      // 不必改擺 → 預設擺法原樣(右側、上緣對齊,放不下由 Radix 翻到左側);左右都放不下 → useOverlayPlacement 換成的位移
      sideOffset={placement?.sideOffset ?? sideOffset}
      alignOffset={placement?.alignOffset ?? alignOffset}
      // 改擺時不讓 Radix 把對齊軸的位移夾在 SubTrigger 上下緣之間(預設 sticky="partial" = limitShift,`@radix-ui/react-popper` 1.4.1
      // dist/index.mjs:154):開在下方 / 上方時 alignOffset 會超出那個範圍,被夾就貼死 SubTrigger、少了 sideOffset 的間距。位置已整塊在視窗內
      sticky={placement?.fallbackSide ? "always" : undefined}
      avoidCollisions={avoidCollisions}
      // 碰撞邊距與主選單同一個值(2026-12-08 BL-352 前沒傳 = Radix 預設 0,子選單可以貼死視窗邊)
      // 留在左邊(打開後不換邊):side 被 Radix 鎖在右側,判定把右邊收到放不下,讓它照平常翻到左側
      collisionPadding={placement?.collisionPadding ?? collisionPadding}
      data-side-fallback={placement?.fallbackSide}
      // 高度上限與捲動同主選單(2026-11-24;elevation.spec.md「浮層高度上限」):修前子選單沒有任何上限、也沒有 ScrollArea,
      // 比可用高還高時超出視窗被切掉而且捲不到。現在夾到可用高、超過就在 ScrollArea 裡捲;
      // 短子選單 flex-1 貼內容,畫面與修前相同(py-2 搬到捲動區內層,跟 DropdownMenuContent 同一套)。
      className={cn(floatingLayerClass, 'flex flex-col min-h-0', className)}
      style={{ boxShadow: 'var(--elevation-200)', minWidth: DROPDOWN_MENU_MIN_WIDTH_PX, maxHeight: capHeight(OVERLAY_AVAILABLE_HEIGHT), maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH, ...style }}
      {...props}
      asChild={false}
      onAnimationEnd={(event) => { props.onAnimationEnd?.(event); repositionSubMenus(event) }}
      onPointerMove={touchAsHover(props.onPointerMove)}
      onKeyDown={subKeyboard.onKeyDown}
      {...subKeyboard.escapeProps}
    >
      <MenuBody size={size} Rows={virtualScroll && MenuRows}>{children}</MenuBody>
    </DropdownMenuPrimitive.SubContent>
  )
}))

/** 子選單的 SubTrigger(Radix 寫在子選單上的 aria-labelledby):浮層疊的錨點、擺放判定的錨點都是它 */
function subTriggerOf(node: Element): HTMLElement | null {
  const id = node.getAttribute('aria-labelledby')
  return id ? node.ownerDocument.getElementById(id) : null
}

// ── Helper: build endContent(列尾)from badge + endIcon + shortcut;badge 只有右邊沒有別的行尾時才在這裡(見 DropdownMenuItem 的 badgeAtRowEnd)──
function buildEndContent(
  size: SizeKey,
  badge?: React.ReactNode,
  EndIcon?: LucideIcon,
  shortcut?: string,
): React.ReactNode | undefined {
  if (!hasSlotContent(badge) && !EndIcon && !shortcut) return undefined
  const iconPx = ICON_SIZE[size]
  return (
    <>
      {badge}
      {EndIcon && <EndIcon size={iconPx} className="text-fg-muted" aria-hidden />}
      {shortcut && <span className="text-caption text-fg-muted tracking-shortcut">{shortcut}</span>}
    </>
  )
}

// ── 前綴槽(四種 item 共用)──
// 仿 command.tsx `CommandItemMenuProps` 的 Pick 寫法:前綴槽的型別與說明直接取自 MenuItem(內層就是它),
// MenuItem 以後新增前綴槽,型別自動跟上(2026-11-26,workspace F 組 F4-2;修前四種 item 只收 startIcon,
// 2026-07-10 為類型徽章開的 MenuItem `startContent` 公開入口一個都用不到)。
// startIcon / avatar / startContent 三選一(menu-item.spec.md「❌ startIcon / avatar / startContent 三者不可同時使用」);
// startContent 節點尺寸 = ICON_SIZE[size],類型方塊每種 size 的規格待 C5 定案。
// 說明那一行的字(快速找 / 閱讀)同樣取自 MenuItem;有 `description` 的三種 item 收(item-anatomy.spec.md「兩種閱讀模式」)。
type DropdownMenuPrefixProps = Pick<MenuItemProps, 'startIcon' | 'startIconClassName' | 'startContent'>
type DropdownMenuReadingModeProps = Pick<MenuItemProps, 'readingMode'>
type DropdownMenuLineSlotProps = Pick<MenuItemProps, 'labelEndContent' | 'descriptionLineEndContent'> // 名字後面 / 第二行行尾(BL-370):原樣轉給 MenuItem

// ── 停用原因(待辦 BL-003;規則 dropdown-menu.spec.md「停用項的原因」,出處 tooltip.spec.md「觸發點是停用的控件」)──
// 接法(不交給 Radix 的 disabled、擋選取、側邊 Tooltip、隱藏原因給 aria-describedby、滑過帶來的聚焦算滑過)與出處住 dropdown-menu-disabled-reason.tsx;
// Item / CheckboxItem / RadioItem 各接一處,本檔只留型別。
interface DisabledReasonProps {
  /**
   * 停用時說明「為什麼不能按」的一句話(只在 `disabled` 時生效)。有它的停用項鍵盤停得到、滑過出 Tooltip(出在選項側邊、不蓋其他選項)、
   * 讀屏固定念;原因不寫進選項裡(dropdown-menu.spec.md「停用項的原因」)。【命名 AI 推導:沿用本元件 `disabled` 加 Reason】
   */
  disabledReason?: string
}

// ── Item ──
interface DropdownMenuItemProps
  extends Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>, 'children'>,
    DropdownMenuPrefixProps, DropdownMenuReadingModeProps, DropdownMenuLineSlotProps,
    DisabledReasonProps, OwnElementProps {
  children: React.ReactNode
  /** 左側頭像資料（AvatarData），與 startIcon / startContent 互斥 */
  avatar?: AvatarData
  /** 次要說明文字 */
  description?: React.ReactNode
  /** 第一行行尾的 Tag(ReactNode;同 MenuItem `tag`) */
  tag?: React.ReactNode
  /** Badge(未讀數、計數)。右邊只有它 → 列尾;同一列還有 `tag` → 有說明就在第二行行尾,沒有說明就排在 `tag` 右邊;`descriptionLineEndContent` 已有東西 → 第一行行尾(row-suffix.spec.md「一翻兩瞪眼:這樣東西放哪」第 3 題)。要放別處,把 Badge 直接傳給 `tag` 或 `descriptionLineEndContent` */
  badge?: React.ReactNode
  /** 後綴指示型 icon（LucideIcon），fg-muted */
  endIcon?: LucideIcon
  /** 鍵盤快捷鍵提示 —— 渲染進 MenuItem `endContent` 正規後綴 slot(唯一的快捷鍵 API;shadcn 式 `<DropdownMenuShortcut>` child 2026-11-15 移除;shadcn 原件 https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx )。 */
  shortcut?: string
  /** 單選選中（bg-neutral-selected，持續選中狀態）*/
  selected?: boolean
}

// 主體只有一份,列由呼叫端給(同 menu-item.tsx 的 createRow):公開的給 `MenuItem`,DS 內部從不放頭像的選單給 `PlainMenuItem`。
// 其餘四種列(勾選、單選、子選單、分組標題)本來就不收 `avatar`,直接用 `PlainMenuItem`
const createItem = (Row: typeof MenuItem) => named('DropdownMenuItem', React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Item>,
  DropdownMenuItemProps
>(({ className, children, startIcon, startIconClassName, startContent, avatar, description, readingMode, labelEndContent, tag: tagProp, badge: badgeProp, descriptionLineEndContent, endIcon, shortcut, selected, disabled, disabledReason, asChild, ...props }, ref) => {
  const { size, cursorByKeyboard, rowDefaults } = useMenuRow(children)
  // `badge={count && <Badge/>}` 數量是 0 時交進來的是 0:跟沒傳一樣,不留一個「0」(要顯示 0 就傳 `<Badge count={0} />`);`tag` 是空字串時不佔位,不把 badge 推到第二行
  const [tag, badge] = [tagProp === '' ? undefined : tagProp, badgeProp || undefined]
  // badge 的位置(row-suffix.spec.md「一翻兩瞪眼」第 3 題):右邊只有它 → 列尾,對整列置中;同一列還有 `tag` → 有說明就放第二行行尾(跟聊天列表同一種:時間在上、未讀數在下),沒有說明就排在 `tag` 右邊;第二行行尾已經有別的東西 → 第一行行尾
  const badgeAtRowEnd = !hasSlotContent(tag) && !hasSlotContent(descriptionLineEndContent)
  const badgeAtSecondLine = hasSlotContent(badge) && hasSlotContent(tag) && Boolean(description) && !hasSlotContent(descriptionLineEndContent)
  const endContent = buildEndContent(size, badgeAtRowEnd ? badge : undefined, endIcon, shortcut)
  // 不在列尾也不在第二行時,badge 跟 tag 同在第一行行尾、排在它右邊(BL-370)。「有沒有東西」跟 MenuItem 同一個判準(lib/slot-content.ts hasSlotContent:false 也算沒有)—— 只有一邊有東西就原樣傳那一邊,兩邊都沒有就不組:`badge={n > 0 && <Badge/>}` 傳進 false 時 DOM 與沒傳相同(規格核對必修 2)
  const lineEnd = !badgeAtRowEnd && !badgeAtSecondLine && hasSlotContent(badge) ? (hasSlotContent(tag) ? <>{tag}{badge}</> : badge) : tag
  const { item, explained, explain } = useDisabledItem({ ...props, disabled }, disabledReason, ref)
  const own = useOwnElement(asChild, children, disabled) // asChild:選單項怎麼接使用端的元素(./dropdown-menu-own-element.tsx)
  const rowOf = (label: React.ReactNode) => <Row
      size={size} startIcon={startIcon} startIconClassName={startIconClassName}
      startContent={startContent} avatar={avatar} description={description} readingMode={readingMode}
      labelEndContent={labelEndContent} tag={lineEnd} descriptionLineEndContent={badgeAtSecondLine ? badge : descriptionLineEndContent} endContent={endContent} disabled={disabled}
      {...DRAWN_ROW}
    >
      {label}
    </Row>

  return explain(
    <DropdownMenuPrimitive.Item
      asChild={own.isItem}
      {...rowDefaults}
      className={cn(
        radixItemClass, own.className,
        radixCursorClass(cursorByKeyboard),
        // 2026-07-04 Q2 拍板:selected bg 勝 hover/highlighted(bg 是唯一選中指示器,被 hover 洗掉
        // = 選中資訊消失)。對齊 MenuItem(menu-item.tsx selected 時關 hover bg)+ Ant Menu(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/menu/style/theme.ts#L100-L104)
        // `:not(-item-selected)` + VS Code list `:hover:not(.selected)`(https://github.com/microsoft/vscode/blob/37a810122e886264b40e69a0c505b5a92e6f3a18/src/vs/base/browser/ui/list/listWidget.ts#L988-L989)。
        // 2026-08-11 user 拍板(SSOT = item-anatomy「選中 × 互動疊加」):滑鼠 hover 釘住不變;
        // 2026-09-07 user 在 A5 選了畫框:選中 × 鍵盤游標 = 畫框;2026-09-09:框由 radixCursorClass 統一畫在反白列上
        //(不分選中與否),這裡只剩「選中底色釘住」—— 框直接疊在選中底色上。
        selected && 'bg-neutral-selected data-[highlighted]:bg-neutral-selected',
        explained && explainedDisabledClass,
        className,
      )}
      {...own.itemProps(item)}
      onPointerMoveCapture={radixGrab(props.onPointerMoveCapture)}
      onPointerMove={touchAsHover(props.onPointerMove)}
      onPointerLeave={touchAsHover(props.onPointerLeave, cursorByKeyboard)}
    >
      {own.fill(rowOf)}
    </DropdownMenuPrimitive.Item>,
  )
}))
const DropdownMenuItem = /* @__PURE__ */ createItem(MenuItem)

/** @internal DS 內部從不放頭像的選單用:跟 `DropdownMenuItem` 同一個主體,只是不收 `avatar`。 */
export const PlainDropdownMenuItem = /* @__PURE__ */ createItem(PlainMenuItem) as React.ForwardRefExoticComponent<Omit<DropdownMenuItemProps, 'avatar'> & React.RefAttributes<HTMLDivElement>>

// ── SubTrigger（子選單觸發器，自動附加 ChevronRight）──
// `disabled` 不收(2026-12-01,BL-096 parts miss158-5):規格「有子選單的項目不停用」(dropdown-menu.spec.md「停用項的原因」末句),
// 停用的是子選單裡的項目;2026-12-01 前型別照 Radix 收 disabled,畫得出規格禁止的停用子選單觸發項。
interface DropdownMenuSubTriggerProps
  extends Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger>, 'children' | 'disabled'>,
    DropdownMenuPrefixProps {
  children: React.ReactNode
  /** 子選單目前狀態值文字（如 "深色"） */
  value?: string
  /** 子選單狀態 badge */
  badge?: React.ReactNode
}

const DropdownMenuSubTrigger = /* @__PURE__ */ named('DropdownMenuSubTrigger', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.SubTrigger>,
  DropdownMenuSubTriggerProps
>(({ className, children, startIcon, startIconClassName, startContent, value, badge, ...props }, ref) => {
  const { size, cursorByKeyboard, rowDefaults } = useMenuRow(children)
  // 記下這一層的觸發項:子選單按 Esc 只關這一層時,焦點回到它(B10;dropdown-menu-keyboard.ts)
  const setRef = useSubMenuTriggerRef(ref)

  // SubTrigger suffix: [value?] [badge?] [ChevronRight] with gap-1
  const endContent = (
    <div className="flex items-center gap-1">
      {value && <span className="text-fg-muted">{value}</span>}
      {badge}
      <ChevronRight size={ICON_SIZE[size]} className="text-fg-muted" />
    </div>
  )

  return (
    <DropdownMenuPrimitive.SubTrigger
      ref={setRef}
      {...rowDefaults}
      className={cn(
        radixItemClass,
        radixCursorClass(cursorByKeyboard),
        // 子選單開著 = 狀態(同選中一類的持續態),用底色表達;游標的框照 radixCursorClass 疊上去
        'data-[state=open]:bg-neutral-hover',
        className,
      )}
      {...props}
      onKeyDown={skipModified(props.onKeyDown)}
      onPointerMoveCapture={radixGrab(props.onPointerMoveCapture)}
      onPointerMove={touchAsHoverTwice(props.onPointerMove)}
      onPointerLeave={touchAsHoverTwice(props.onPointerLeave, cursorByKeyboard)}
    >
      <PlainMenuItem
        size={size}
        startIcon={startIcon}
        startIconClassName={startIconClassName}
        startContent={startContent}
        endContent={endContent}
        {...DRAWN_ROW}
      >
        {children}
      </PlainMenuItem>
    </DropdownMenuPrimitive.SubTrigger>
  )
}))

// ── 勾選列與單選列共用 ──
/**
 * 勾選列與單選列共用的那一份:外層 Radix 列吃 `item`、裡面的 MenuItem 吃 `row`,停用原因的提示由 `explain` 包。
 * 觸控走滑過的兩個(`onPointerMove` / `onPointerLeave`)各自寫在 Radix 列上:每一種列都接到,由 test-hover-revealed-affordances.mjs 第 (4) 條逐列對帳。
 */
function useChoiceItem(
  { className, children, startIcon, startIconClassName, startContent, description, readingMode, disabled, disabledReason, ...props }:
    Omit<DropdownMenuRadioItemProps, 'value'>,
  ref: React.ForwardedRef<HTMLDivElement>,
  checkedClass?: string,
) {
  const { size, cursorByKeyboard, rowDefaults } = useMenuRow(children)
  const { item, explained, explain } = useDisabledItem({ ...props, disabled }, disabledReason, ref)
  return {
    item: {
      ...rowDefaults,
      className: cn(radixItemClass, radixCursorClass(cursorByKeyboard), checkedClass, explained && explainedDisabledClass, className),
      ...item,
      onPointerMoveCapture: radixGrab(props.onPointerMoveCapture),
    },
    row: {
      size, startIcon, startIconClassName, startContent, description, readingMode, disabled, children,
      ...DRAWN_ROW,
    },
    explain, cursorByKeyboard,
  } as const
}

/** 勾選項切了留在選單裡接著勾;單選項沒有這一條,選完就關(判準 = checkbox.spec.md「選單裡」(d)) */
const keepOpen = (e: Event) => e.preventDefault()

// ── CheckboxItem ──
// 兩種外觀、同一種行為(2026-11-27 H41;判準 SSOT = checkbox.spec.md「與 Switch 的分界」的「選單裡」):
//   indicator="checkbox"(預設)= 從一組裡挑幾個(顯示哪幾欄、篩選哪幾個狀態)→ 前綴勾選框;
//   indicator="switch" = 單獨一個即時生效的設定(全寬顯示、隱藏已完成)→ 列尾開關。
// 兩者都是整列點擊切換、選單不關(onSelect preventDefault)、row = role="menuitemcheckbox" + aria-checked(Radix CheckboxItem:
// https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L844-L845 );
// 指示器只是畫面(MenuItem 內 aria-hidden + inert)。對齊 Fluent MenuItemSwitch = MenuItemCheckbox 換外觀(同 role、persistOnClick)——
// https://github.com/microsoft/fluentui/blob/b9b6302a1b00e739e18c799cd1e74a62cd2a7ea7/packages/react-components/react-menu/library/src/components/MenuItemSwitch/useMenuItemSwitch.tsx#L44
type DropdownMenuCheckboxItemProps =
  Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>, 'children' | 'checked'> &
  DropdownMenuPrefixProps & DropdownMenuReadingModeProps & DisabledReasonProps & {
    children: React.ReactNode
    /** 次要說明文字 */
    description?: React.ReactNode
  } & (
    // 勾選外觀才收 `checkboxColor`:型別與說明直接取自 MenuItem(內層就是它;CommandItem / SelectMenuOption 同一個欄位,M30 不平行宣告)
    | ({
        /** 指示器外觀:`checkbox`(預設,前綴勾選框)= 一組裡挑幾個;`switch`(列尾開關)= 單獨一個即時生效的設定 */
        indicator?: 'checkbox'
        checked?: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>['checked']
      } & Pick<MenuItemProps, 'checkboxColor'>)
    | {
        indicator: 'switch'
        /** 開關只有開 / 關 —— 沒有 indeterminate(型別擋掉) */
        checked?: boolean
        /** 開關外觀沒有勾選框可染色(型別擋掉) */
        checkboxColor?: never
      }
  )

const DropdownMenuCheckboxItem = /* @__PURE__ */ named('DropdownMenuCheckboxItem', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  DropdownMenuCheckboxItemProps
>(({ checked, checkboxColor, indicator = 'checkbox', ...props }, ref) => {
  const { item, row, explain, cursorByKeyboard } = useChoiceItem(props, ref)
  return explain(
    <DropdownMenuPrimitive.CheckboxItem onSelect={keepOpen} checked={checked} {...item} onPointerMove={touchAsHover(props.onPointerMove)} onPointerLeave={touchAsHover(props.onPointerLeave, cursorByKeyboard)}>
      <PlainMenuItem
        {...row}
        checkbox={indicator === 'checkbox'}
        switchIndicator={indicator === 'switch' && <SwitchIndicatorTrack size={row.size} checked={checked === true} />}
        // indeterminate 原樣交給勾選框(2026-11-27 前寫 `!!checked`:'indeterminate' 被轉成 true,畫成打勾、讀屏卻念 mixed)
        checked={checked === 'indeterminate' ? 'indeterminate' : checked === true}
        // 勾選框同時是顏色圖例(例:行事曆來源收進工具列「⋯」後子選單裡的同一份選項)→ 同 CommandItem 原樣交給 MenuItem
        checkboxColor={indicator === 'checkbox' ? checkboxColor : undefined}
      />
    </DropdownMenuPrimitive.CheckboxItem>,
  )
}))

// ── Label（群組標題）──
// 名字不能改:dropdown-menu-rows.tsx 靠它認「不是列」
const DropdownMenuLabel = /* @__PURE__ */ named('DropdownMenuLabel', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Label>,
  // asChild Omit(BL-705):子固定是 DS 的 MenuItem,傳了合併到的是內部那一列、不是使用端元素
  Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>, 'asChild'>
>(({ className, children, ...props }, ref) => {
  const size = useRowSize()
  return (
    <DropdownMenuPrimitive.Label
      ref={ref}
      // @focus-suppress E — E 浮層程式落點;承擔者:浮層開啟時的程式落點;內部每個 item 各自有 A 類指示
      className={cn('outline-none', className)}
      {...props}
      asChild={false}
    >
      <PlainMenuItem
        size={size}
        header
        role="presentation"
        className="pointer-events-none text-fg-secondary"
      >
        {children}
      </PlainMenuItem>
    </DropdownMenuPrimitive.Label>
  )
}))

// ── Separator ──
const DropdownMenuSeparator = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={cn("my-2 h-0 border-t border-t-transparent bg-divider", className)}
    {...props}
  />
))
DropdownMenuSeparator.displayName = 'DropdownMenuSeparator' // 名字不能改,同 DropdownMenuLabel

// ── RadioItem（單選：選完就關；一次要調好幾項的才由使用端明寫 onSelect={(e) => e.preventDefault()} 留著）──
// Radix handles checked state;checked 底色套在外層 Radix RadioItem 本身(parent-bg
// pattern,詳下方 2026-05-31 #10 註解),內層 MenuItem 恆 bg-transparent! 讓它透出。
interface DropdownMenuRadioItemProps
  // children Omit + redeclare required(2026-07-18 決策2 一致性):對齊 sibling Item/SubTrigger/
  // CheckboxItem — menu item 必有 label,children 為 required 非 Radix optional。RadioItem 恆渲染
  // 固定 <MenuItem>{children}</MenuItem>,children 是合法 label(非 lie),此為 required 化一致性修。
  extends Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>, 'children'>,
    DropdownMenuPrefixProps, DropdownMenuReadingModeProps,
    DisabledReasonProps {
  children: React.ReactNode
  /** 次要說明文字 */
  description?: React.ReactNode
}

const DropdownMenuRadioItem = /* @__PURE__ */ named('DropdownMenuRadioItem', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.RadioItem>,
  DropdownMenuRadioItemProps
>(({ value, ...props }, ref) => {
  // 2026-05-31 #10:selected 底色套在外層 Radix RadioItem 本身(非 `[&>*]` 子 MenuItem),
  // 因內層 MenuItem 自帶 `bg-transparent!` 會蓋掉子層 bg → 選中底色從不顯示。
  // 改 parent-bg pattern(對齊 DropdownMenuItem selected):RadioItem 上底色,MenuItem 透明讓它透出。
  // 2026-07-04 Q2:checked 亦勝 highlighted(同 DropdownMenuItem selected 規則);鍵盤游標的框由 radixCursorClass 疊在 checked 底色上(2026-09-09)
  const { item, row, explain, cursorByKeyboard } = useChoiceItem(props, ref, 'data-[state=checked]:bg-neutral-selected data-[state=checked]:data-[highlighted]:bg-neutral-selected')
  return explain(
    <DropdownMenuPrimitive.RadioItem value={value} {...item} onPointerMove={touchAsHover(props.onPointerMove)} onPointerLeave={touchAsHover(props.onPointerLeave, cursorByKeyboard)}>
      <PlainMenuItem {...row} />
    </DropdownMenuPrimitive.RadioItem>,
  )
}))

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const dropdownMenuMeta = {
  component: 'DropdownMenu',
  family: 1, // 對齊 dropdown-menu.spec.md frontmatter L3(Family 1 消費者;DS 慣例 = meta 對齊 spec frontmatter,原 null 是 Phase 1 boilerplate 殘留)
  variants: {},
  sizes: {},
  // 'selected' = 單選/checked item 持續選中(bg-neutral-selected);選中項的鍵盤反白自 2026-09-07 起
  // **畫框**而非深一階底色(2026-09-07 user 在 A5 選了畫框;底色已被選中佔走,不能再擠第二個意義進同一通道)。
  states: ['default', 'hover', 'active', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-neutral-hover', 'bg-neutral-selected', 'bg-surface-raised', 'bg-transparent'],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    // Trigger 的焦點框走全域外描邊(base.css);選中項的鍵盤游標走內描邊。
    ring: ['focus-ring-inset'],
  },
} as const

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  floatingLayerClass,
  DROPDOWN_MENU_MIN_WIDTH_PX,
}
export type { SizeKey, DropdownMenuItemProps }
