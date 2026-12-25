import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { Slot } from "@radix-ui/react-slot"

import { cn } from "@/lib/utils"
import { OVERLAY_SIDE_OFFSET, OVERLAY_COLLISION_PADDING, OVERLAY_HIDE_WHEN_DETACHED, OVERLAY_PREFERRED_PLACEMENT } from "@/design-system/tokens/elevation/overlay-geometry"
import { MOTION_DELAY_PLAIN_MS, MOTION_DELAY_SKIP_MS } from "@/design-system/tokens/motion/motion"
import { overlayMotion } from "@/design-system/tokens/motion/overlay-motion"
import { composeRefs, useComposedRefs } from "@/design-system/lib/compose-refs"
import { OverlayAnchorScope, regionSourceNode, useOverlayAnchorRegistry, useRegisterOverlayNode, useTriggerRegionDensity } from "@/design-system/lib/overlay-density"
import { treatTouchAsHover } from "@/design-system/lib/touch-hover"
import { ANCHOR_VISIBILITY_CLASS, placementReferenceOf, useAnchorVisibility } from "@/design-system/lib/overlay-anchor-visibility"
import { useOverlayPlacement } from "@/design-system/lib/overlay-placement"
import { createOverlayPortal } from "@/design-system/lib/overlay-portal"
import { attachOverlayScrollHandoff } from "@/design-system/lib/overlay-scroll-handoff"
import { withOverlayEscape } from "@/design-system/lib/overlay-escape"

// ── 外層完全沒有 TooltipProvider 時就地補一份(2026-12-22,BL-816;tooltip.spec.md「邊界狀態」)──
// Radix Root 找不到 Provider 就丟錯、整棵樹卸掉。愈來愈多元件自己帶提示(圖示鈕、截斷文字、唯讀與停用的 Input),
// 產品漏包時升版就整頁壞掉。所以由 Tooltip 根一處補,元件與產品都不必另寫。
// 「元件不得自包全域 Provider」(ds-canonical/rules/ui-development.md)擋的是自包那一份蓋掉應用層的設定(components/Sidebar/sidebar.tsx:
// 原版自包的預設延遲是 0)。這裡外層有一份就一律用外層的;一份都沒有才補,沒有設定可蓋。補的那一份只管這一個提示(與它裡面的提示),
// 「剛關一個、滑到下一個立刻出現」仍要靠應用層那一份(README「App-level Provider」)。
// 外層有沒有,掛上時就定了(多包一層祖先 = 整棵重掛),所以補不補不會中途改變、觸發點不會因此重掛。
const InsideTooltipProviderContext = React.createContext(false)

// 2026-05-18 起 Tooltip Provider 預設 delayDuration 對齊 motion token SSOT(當時記為 user 拍板、查無原話【AI 推導】)。
// Radix 預設 700ms 偏保守(MUI 預設 100ms、Atlassian 300ms、Material Components Web 500ms),DS 統一用(來源:https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Tooltip/Tooltip.js#L247 https://cdn.jsdelivr.net/npm/@atlaskit/tooltip@24.4.3/dist/es2019/tooltip.js https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-tooltip/constants.ts#L42-L43)
// plain 檔 500ms = `MOTION_DELAY_PLAIN_MS`(tokens/motion/motion.ts,值的唯一住處;2026-11-15 前另有 CSS 名
// `--motion-delay-plain`,從沒有 CSS 讀者、已退場)。Consumer 仍可 per-instance override。
// 2026-05-21 D5 Phase B codex 抓 comment 200 vs token 500 drift → 註解 500ms 對齊 motion SSOT。
// 掃描窗口 skipDelayDuration 同樣由 DS 給(`MOTION_DELAY_SKIP_MS` = 300,與 Radix 預設同值,畫面與行為不變;2026-12-01 BL-148:
// 修前 DS 不帶、README 還叫產品自己寫 300)。產品端照樣可以傳數字覆寫,不傳 = DS 的值。
const TooltipProvider = ({ delayDuration = MOTION_DELAY_PLAIN_MS, skipDelayDuration = MOTION_DELAY_SKIP_MS, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>) => (
  <InsideTooltipProviderContext.Provider value={true}>
    <TooltipPrimitive.Provider delayDuration={delayDuration} skipDelayDuration={skipDelayDuration} {...props} />
  </InsideTooltipProviderContext.Provider>
)

// 2026-07-30 WM patch-package 吸收:Tooltip 恆以受控模式掛 Radix Root。
// 動機:truncated-text.tsx 截斷抑制 canonical `open={isTruncated ? undefined : false}` 直通
// Radix 會反覆 controlled ↔ uncontrolled 切換(Radix useControllableState dev warning 噪音,
// consumer 大量截斷 cell 實證)。做法:`open` 未傳時以 internal state 鏡射 Radix 的 open/close
// 決策(hover/focus/delay 時機仍由 Radix owns,經 onOpenChange 回報落地),對 Radix 永遠是
// controlled,模式切換消失。`defaultOpen` destructure 出來 seed internal state(語意保留;不可
// 與 `open` 一起 spread 給 Root)。consumer 三 prop(open/defaultOpen/onOpenChange)行為不變;
// open 與 defaultOpen 同傳時 open 勝(Radix idiom)。
// ── 聚焦帶來的捲動不關提示(2026-11-05,MASTER-TODO 3f「AppShell 主標頭佈局窄視窗 Tab 到細列不開 Tooltip」)──
// Radix 在提示打開時對 window 掛捕獲階段的 scroll 監聽:任何「包含觸發點」的祖先一捲就關(radix-ui/primitives
// packages/react/tooltip/src/tooltip.tsx#L546-L552,react-tooltip 1.4.4 dist/index.mjs:320-330)。用意是觸發點被捲走時提示不要懸空。
// 但鍵盤 Tab 到一個在捲動容器裡、此刻不在可視範圍的觸發點時,**瀏覽器自己會把容器捲到看得見它** —— 那一下 scroll 事件
// 在聚焦打開提示之後才派送(實測 AppShell 主標頭佈局 820 寬:focus 931ms → 提示打開 933 → 水平捲動容器 scroll 935 → 關 948),
// 於是 Tab 到的那顆永遠看不到提示,違反 tooltip.spec.md「A11y 預設」「Tab — focus trigger 時顯示」與 WCAG 2.2 SC 1.4.13
// 「Persistent:…remains visible until the hover or focus trigger is removed」(焦點還在觸發點上)。
// 做法:只放過「聚焦後緊接著那一段捲動」造成的關閉 —— 判準是**這次關閉發生在一個 scroll 事件的派送當中**(下方全域監聽在
// Radix 之前登記,把派送中的事件記下來,下一個 task 清掉)且焦點仍在本觸發點、離聚焦或上一次放過的捲動不到 FOCUS_SCROLL_IDLE_MS
// (平滑捲動一幀一個事件,一路延長)、總長不超過 FOCUS_SCROLL_MAX_MS。其他關閉(Esc、點擊、失焦、指標離開、別的提示打開、
// 之後使用者自己捲動)一律照 Radix。同一種「自己造成的捲動不算」的例外,React Aria 也有:useCloseOnScroll 對 input / textarea
// 的捲動不關(游標位置會讓它自己捲;「Ignore scroll events on any input or textarea as the cursor position can cause it to scroll」,
// https://github.com/adobe/react-spectrum/blob/6dec77beccf0545a04318e6a01b8eb9cbe2dccc6/packages/react-aria/src/overlays/useCloseOnScroll.ts )。
// 機械閘:scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs R3k(主標頭佈局 820×700 真按 Tab 到細列列鈕)。
const FOCUS_SCROLL_IDLE_MS = 150
const FOCUS_SCROLL_MAX_MS = 1000

/** 目前正在派送的 scroll 事件(全域一份;在任何提示內容掛上 Radix 的監聽之前登記,所以同一次派送裡一定先跑)。 */
let scrollInDispatch: Event | null = null
let scrollTrackerInstalled = false
function installScrollTracker() {
  if (scrollTrackerInstalled || typeof window === 'undefined') return
  scrollTrackerInstalled = true
  window.addEventListener(
    'scroll',
    (event) => {
      scrollInDispatch = event
      // 監聽器之間會跑 microtask,所以用下一個 task 清(同一次派送的其他監聽器都看得到)
      window.setTimeout(() => {
        if (scrollInDispatch === event) scrollInDispatch = null
      }, 0)
    },
    { capture: true, passive: true },
  )
}

type FocusScrollGuard = { el: HTMLElement; focusAt: number; lastAt: number } | null
const FocusScrollGuardContext = React.createContext<React.MutableRefObject<FocusScrollGuard> | null>(null)

// ── 說明跟觸發點的讀屏名稱同字時不掛描述(2026-11-28,tooltip.spec.md「A11y 預設」)──
// Radix 在提示開著時一律替觸發點掛 aria-describedby = 提示的 id(react-tooltip 1.4.4 dist/index.mjs:187;consumer 自己傳的會跟它串在一起)。
// 圖示鈕(aria-label = 提示字)、InfoTooltip(aria-label = 說明)這類觸發點,讀屏會先念名稱、再把同一句當描述念一次。
// 做法:提示內容掛上去的那一刻(與內容換字時),拿 Radix 給讀屏的那份(`role="tooltip"` 的節點)比觸發點的讀屏名稱;
// 同字 → 觸發點不掛;不同字(截斷字的全文 vs 欄位名稱、有補充的說明)照 Radix 掛。consumer 自己傳的 aria-describedby 一律照留。
// 判不出來(找不到觸發點 / 內容節點)= 照 Radix 掛 —— 錯也只錯在「多念一次」,不會把該念的描述拿掉。
// Radix 兩種形狀都認(BL-233 依賴升版回歸;0.1.0-beta.165 起 DS package.json 是 ^1.4.4,只裝得到 1.4.2 起的那一種;1.2.8 是升版前的形狀):
// - 給讀屏的那份:1.2.8 一律是內容裡的 VisuallyHidden(dist/index.mjs:350);1.4.2 起沒有 aria-label 時 role / id 掛在內容本身(1.4.4 dist/index.mjs:351-352),
//   有 aria-label 才是 VisuallyHidden(1.4.4 dist/index.mjs:369)→ 先看內容本身是不是 role="tooltip",不是再找子層(TooltipContent compareWithTriggerName)。
// - 拿掉描述:1.2.8 把 aria-describedby 寫在 consumer props 之前,傳 undefined 就蓋得掉;1.4.2 起先把它從 props 拿走、打開時自己接上提示 id
//   (1.4.4 dist/index.mjs:172、187 concatAriaDescribedby)→ props 蓋不掉,改在「Radix 交給元素的 props」那一層換掉(TriggerElement)。
type DescriptionEcho = { echoed: boolean; setEchoed: (echoed: boolean) => void }
const TooltipDescriptionEchoContext = React.createContext<DescriptionEcho | null>(null)

// ── 壓住不開的提示完全靜默(2026-11-29,BL-076;truncated-text.spec.md「`open` 控制而非條件 wrap」:`open={false}` 時「tooltip 靜默」)──
// 截斷提示一律「永遠 wrap、`open={isTruncated ? undefined : false}`」(Tag / ItemLabel / Select / DatePicker …)。沒截斷時 Radix 仍照常跑打開流程:
// 滑過停 0.5 秒 → setOpen(true) → 受控值是 false,Radix 照樣呼叫 onChange(true),裡面先 providerContext.onOpen()(全站的開啟延遲被關掉)
// 再對 document 派送 `tooltip.open`(react-tooltip 1.4.4 dist/index.mjs:98-106;受控時值不同就呼叫 onChange:react-use-controllable-state
// 1.3.3 dist/index.mjs:36-42)—— 每個開著的提示都聽這個事件、聽到就關(react-tooltip dist/index.mjs:316-319)。
// 錨例:Tooltip 展示「非 Button 元素」= 外層 Tooltip 包一顆沒截斷的 Tag,兩個觸發點的 0.5 秒計時器在同一次 pointermove 排下;慢機器上外層先開、
// 內容掛上之後 Tag 那顆才到期,它的 `tooltip.open` 把外層剛開的提示關掉(open-close-motion-invariant 的 delayed-open 在 CI 偶發「8 秒內找不到開著的目標」)。
// 做法:`open === false` 且沒有 onOpenChange(= 沒有人能因為這次互動把它打開)時,觸發點的滑過與聚焦對 Radix 的打開流程隱形
// (hideFromRadixOpen,同「程式搬來的焦點」那一套),不經 Provider、不派送事件。有 onOpenChange 的受控提示照 Radix 原樣(使用者要接手決定開不開)。
const TooltipSuppressedContext = React.createContext(false)

// ── 壓住不開的提示先不掛 Radix 的觸發點與內容(2026-12-13,BL-481 長清單打開效能)──
// 截斷提示「永遠 wrap」(truncated-text.spec.md「`open` 控制而非條件 wrap」),選單 / 下拉的每一列標題都包一層:300 列打開時
// 每列都掛上 Radix Trigger(PopperAnchor、兩層 Slot,掛上時再各 setState 一次)與 TooltipContent(Radix Portal + Presence、DS 的擺放 /
// 密度 / 錨點可見度 hook),而它們在提示壓住時什麼都不畫、什麼都不做(滑過 / 聚焦本來就被 hideFromRadixOpen 擋掉)。
// 做法:從一開始就壓住(`open === false` 且沒有 onOpenChange,同上方 TooltipSuppressedContext)的提示,這兩樣先不掛;
// 第一次不再壓住(例:字變成被截斷)起掛上、之後一直掛著(關閉動畫與之後的開關跟修前同一條路)。
// 包著字的 span 一直由 TooltipTrigger 裡同一個 TriggerElement 畫,Radix Trigger 掛在它旁邊(TriggerBridge),span 不重掛(這條 canonical 要守的就是它);
// 內容是觸發點的兄弟、不是祖先,掛不掛不影響 span。壓住的提示畫面上本來就沒有內容 → 畫面、span 的屬性與讀屏樹不變。
// Radix Root 照舊一直掛著(它是 TooltipTrigger / TooltipContent 的祖先,要換就會讓 span 重掛)。
// TooltipContent 帶 `forceMount` 也一樣:本元件的 Portal 沒帶 forceMount,關著時修前本來就不掛內容(2026-12-13 修前修後實測相同)。
// 轉接只給掛上時壓住的觸發點;掛上時就活著的照修前直接包(2026-12-15,見 TooltipTrigger「掛上當下提示就活著的觸發點不走轉接」)。
const TooltipLiveContext = React.createContext(true)

// ── 外層已經有自己的提示時,裡面的截斷提示讓位(2026-12-22,BL-816)──
// 停用欄位的標準寫法是「提示包住整個欄位、說明停用原因」(field-controls.spec.md「disabled 的停用原因」);欄位裡放不下的值也包著一個截斷提示。
// 同一次滑過會冒泡到兩個觸發點,兩個 0.5 秒計時器一起到期 → 全文與原因同時開、互相蓋住。
// 規則:裡面那個是截斷提示(掛上時就壓著、放不下才放開 = truncated-text.spec.md「`open` 控制而非條件 wrap」那個固定寫法),
// 而外層某個提示這一次也會開 → 裡面的不開,只留外層的(外層是使用端刻意寫的說明)。不是截斷提示的(圖示鈕的名稱等)照舊各開各的。
// 「外層這一次也會開」要逐項成立,少一項就不讓位,免得兩個都不開:
// - 外層沒有壓著、而且有內容(原因是空的時候外層不畫,見 TooltipContentImpl 的空內容);
// - 外層不是「產品自己控制、現在關著」的:開不開由產品決定,滑過當下不知道(例:只有停用時才開)→ 裡面的照排,
//   外層真的開了再把裡面的收掉(layer.waiting → dismiss)。不能反過來等外層:產品這次不開,全文就讀不到;
// - 兩個出在同一側才會互相蓋住。停用選項的原因出在行尾那一側(DropdownMenu / Command 的 `side="right"`)、選項全名出在上方,兩個都讀得到,照舊都開;
// - 裡面的元素真的在外層觸發點的 DOM 裡(欄位的選單、日曆畫在 Portal,React 事件雖然冒泡得到,看起來卻不在外層裡面);
// - 聚焦時外層只在自己就是聚焦的那個元素才開(下方 TooltipTrigger onFocus),所以焦點落在裡面的元素時由裡面的開。
// 反過來也一樣(2026-12-22,BL-846):外層是截斷提示、滑鼠直接落在裡面一顆有自己提示的按鈕上(選單 / 日期 / 多選欄位放不下的值包住整個欄位,
// 裡面有清除 ×),兩個計時器同一次滑過排下、一起到期 → 值的全文蓋住「清除選取」。這一次滑過由按鈕那一個接手,外層的截斷提示不排開啟;
// 滑回字上時照常排。同側、真的在 DOM 裡面兩項同上。
// 只在事件當下判,不訂閱外層的狀態:表格每一格都有截斷提示,外層開關不該讓它們重畫。
type TooltipLayer = {
  outer: TooltipLayer | null
  /** 截斷提示(掛上時就壓著的那一種)才讓位 */
  yields: boolean
  suppressed: boolean
  /** 提示出在觸發點的哪一側;null = 沒有內容、不會畫出來 */
  contentSide: React.ComponentProps<typeof TooltipPrimitive.Content>["side"] | null
  trigger: React.MutableRefObject<HTMLElement | null> | null
  /** 產品自己控制、現在關著 */
  heldClosed: boolean
  /** 照排了、等著看這個外層開不開的截斷提示;外層開了就收掉 */
  waiting: Set<TooltipLayer>
  /** 取消排著的開啟、收掉開著的 */
  dismiss: () => void
  /** 外層要求打開時送的 `tooltip.open` 正要關掉自己,等外層回報是不是它送的(見 handleOpenChange) */
  closing: boolean
  /** 取消排著的開啟(Radix 的計時器;TooltipTrigger 給) */
  cancelPending: (() => void) | null
}
/** 自己這一組(Root 給 Trigger / Content) */
const TooltipLayerContext = React.createContext<TooltipLayer | null>(null)
/** 包在外面的那一組(TooltipTrigger 給它裡面的東西) */
const OuterTooltipContext = React.createContext<TooltipLayer | null>(null)

function yieldsToOuterTooltip(self: TooltipLayer | null, el: HTMLElement, by: "hover" | "focus"): boolean {
  if (!self?.yields) return false
  for (let layer = self.outer; layer; layer = layer.outer) {
    const trigger = layer.trigger?.current
    if (layer.suppressed || !trigger || layer.contentSide === null || layer.contentSide !== self.contentSide) continue
    if (layer.heldClosed) {
      if (trigger.contains(el)) layer.waiting.add(self)
      continue
    }
    if (by === "hover" ? trigger.contains(el) : trigger === el) return true
  }
  return false
}

/**
 * 取消排著的開啟時交給 Radix onPointerLeave 的假事件:Radix 讀到離開只清計時器(react-tooltip 1.4.4 dist/index.mjs onTriggerLeave)。
 * 不清的話,外層已經開了、裡面的計時器才到期,Radix 會派送 `tooltip.open` 把外層關掉(見上方 TooltipSuppressedContext)。
 */
const CANCEL_PENDING_OPEN = {} as React.PointerEvent<HTMLButtonElement>

/** 這一次滑過由裡面哪些提示接手(出在哪一側);裡面的 onPointerMove 先跑、外層的後跑,同一顆事件 */
const hoverClaims = new WeakMap<Event, TooltipLayer["contentSide"][]>()
function claimHover(self: TooltipLayer | null, event: React.PointerEvent<HTMLElement>) {
  if (!self || self.yields || self.contentSide === null) return
  hoverClaims.set(event.nativeEvent, [...(hoverClaims.get(event.nativeEvent) ?? []), self.contentSide])
}
function yieldsToInnerTooltip(self: TooltipLayer | null, event: React.PointerEvent<HTMLElement>): boolean {
  if (!self?.yields || !hoverClaims.get(event.nativeEvent)?.includes(self.contentSide)) return false
  return event.target instanceof Node && event.currentTarget.contains(event.target)
}

/** 空內容不掛浮層(tooltip.spec.md「邊界狀態」);外層提示有沒有東西可說也用同一個判法 */
const isEmptyTooltipContent = (children: React.ReactNode): boolean =>
  children == null || children === false || (typeof children === "string" && children.trim() === "")

/** 比對用的字:連續空白(含換行、不換行空白、全形空白,即 JS `\s`)併成一個半形空白、去掉頭尾;其餘逐字比(大小寫、標點不同 = 不同字) */
function flatText(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

/** ARIA 1.2「Roles Supporting Name from Content」:這些角色沒有 aria-labelledby / aria-label 時,名稱 = 自己的文字 */
const NAME_FROM_CONTENT_ROLES = new Set([
  "button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox",
  "menuitemradio", "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem",
])

/** 元素的角色:明寫的 role 取第一個字,沒寫看標籤(只列提示觸發點會用到的;其餘當作沒有名稱來源) */
function roleOf(el: Element): string | null {
  const explicit = el.getAttribute("role")?.trim().split(/\s+/)[0]
  if (explicit) return explicit
  const tag = el.tagName
  if (tag === "BUTTON") return "button"
  if (tag === "A") return el.hasAttribute("href") ? "link" : null
  if (/^H[1-6]$/.test(tag)) return "heading"
  if (tag === "TD") return "cell"
  if (tag === "TH") return "columnheader"
  if (tag === "OPTION") return "option"
  return null
}

/** 子孫的文字(依 accname 1.2 的「名稱取自內容」):跳過 aria-hidden / hidden / 沒畫出來的;子孫自己有 aria-label 用它、圖片用 alt */
function contentText(root: Element): string {
  let out = ""
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) { out += node.textContent ?? ""; continue }
    if (!(node instanceof Element)) continue
    if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) continue
    if (typeof (node as HTMLElement).checkVisibility === "function" && !(node as HTMLElement).checkVisibility()) continue
    const label = node.getAttribute("aria-label")
    if (label && flatText(label)) { out += ` ${label} `; continue }
    if (node.tagName === "IMG") { out += ` ${node.getAttribute("alt") ?? ""} `; continue }
    out += contentText(node)
  }
  return out
}

/** 觸發點的讀屏名稱(accname 1.2 的先後,只做提示觸發點會碰到的幾步):aria-labelledby → aria-label → 名稱取自內容的角色用自己的文字 → title */
function accessibleNameOf(el: Element): string {
  const ids = el.getAttribute("aria-labelledby")?.trim()
  if (ids) {
    const text = ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ")
    if (flatText(text)) return text
  }
  const label = el.getAttribute("aria-label")
  if (label && flatText(label)) return label
  const role = roleOf(el)
  if (role && NAME_FROM_CONTENT_ROLES.has(role)) {
    const text = contentText(el)
    if (flatText(text)) return text
  }
  return el.getAttribute("title") ?? ""
}

/** 這次關閉是不是「聚焦後緊接著的捲動」造成的(是 → 放過,並把放過的時間延長到現在)。 */
function shouldKeepOpenThroughFocusScroll(guardRef: React.MutableRefObject<FocusScrollGuard>): boolean {
  const guard = guardRef.current
  const scroll = scrollInDispatch
  if (!guard || !scroll || typeof document === 'undefined') return false
  if (document.activeElement !== guard.el) return false
  const target = scroll.target
  const contains = target === document || (target instanceof Node && target.contains(guard.el))
  if (!contains) return false
  const now = performance.now()
  if (now - guard.lastAt > FOCUS_SCROLL_IDLE_MS || now - guard.focusAt > FOCUS_SCROLL_MAX_MS) return false
  guard.lastAt = now
  return true
}

const Tooltip = ({
  delayDuration = MOTION_DELAY_PLAIN_MS,
  open: openProp,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false)
  const open = openProp ?? internalOpen
  const guardRef = React.useRef<FocusScrollGuard>(null)
  // 說明跟觸發點名稱同字(TooltipContent 比、TooltipTrigger 讀;見上方「說明跟觸發點的讀屏名稱同字時不掛描述」)
  const [echoed, setEchoed] = React.useState(false)
  const descriptionEcho = React.useMemo(() => ({ echoed, setEchoed }), [echoed])
  React.useEffect(installScrollTracker, [])
  // 壓住不開:受控為 false、而且沒有 onOpenChange 可以接手(見上方 TooltipSuppressedContext)
  const suppressed = openProp === false && onOpenChange === undefined
  // 截斷提示 = 掛上時就壓著的那一種(見上方「外層已經有自己的提示時,裡面的截斷提示讓位」);整個生命週期不換
  const outer = React.useContext(OuterTooltipContext)
  const [layer] = React.useState<TooltipLayer>(() => ({
    outer, yields: suppressed, suppressed, contentSide: null, trigger: null,
    heldClosed: false, waiting: new Set(), closing: false, dismiss: () => { layer.cancelPending?.(); setInternalOpen(false) }, cancelPending: null,
  }))
  layer.outer = outer
  layer.suppressed = suppressed
  layer.heldClosed = openProp === false && !suppressed
  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && shouldKeepOpenThroughFocusScroll(guardRef)) return
      // 外層由產品控制、只是「要求打開」時,Radix 也先送 `tooltip.open`(react-tooltip 1.4.4 dist/index.mjs:98-106)把照排的裡面那個關掉,
      // 緊接著才同步問產品開不開 —— 產品不開就兩個都沒了。裡面的先記著不關:同一段程式裡外層回報是它送的 → 留著(真的開了再由 waiting 收);
      // 沒人回報(別處的提示開了)→ 這一段跑完就照關。
      if (nextOpen && layer.heldClosed) for (const inner of layer.waiting) inner.closing = false
      if (!nextOpen && layer.yields && window.event?.type === 'tooltip.open') {
        layer.closing = true
        queueMicrotask(() => {
          if (!layer.closing) return
          layer.closing = false
          setInternalOpen(false)
        })
        return
      }
      if (openProp === undefined) setInternalOpen(nextOpen)
      onOpenChange?.(nextOpen)
    },
    [layer, onOpenChange, openProp],
  )

  // 外層開了(產品決定要開)→ 收掉當初照排的截斷提示;還沒開的就不開,已經開著的(產品晚一點才決定)照平常淡出
  React.useLayoutEffect(() => {
    if (!open || !layer.waiting.size) return
    for (const inner of layer.waiting) inner.dismiss()
    layer.waiting.clear()
  }, [open, layer])
  // Radix 的觸發點與內容:從一開始就壓住的先不掛,第一次不壓住起一直掛著(見上方 TooltipLiveContext;render 中設 state = React 的「由 props 推導」寫法)
  const [everLive, setEverLive] = React.useState(!suppressed)
  if (!suppressed && !everLive) setEverLive(true)
  const insideProvider = React.useContext(InsideTooltipProviderContext)

  const tooltip = (
    <FocusScrollGuardContext.Provider value={guardRef}>
      <TooltipDescriptionEchoContext.Provider value={descriptionEcho}>
        <TooltipSuppressedContext.Provider value={suppressed}>
          <TooltipLiveContext.Provider value={everLive || !suppressed}>
            <TooltipLayerContext.Provider value={layer}>
              {/* 觸發點登記處:Content 從觸發點那一區讀密度(lib/overlay-density.tsx;density.spec.md「浮層跟觸發點」),也從這裡拿觸發點比讀屏名稱 */}
              <OverlayAnchorScope family="tooltip">
                <TooltipPrimitive.Root
                  delayDuration={delayDuration}
                  open={open}
                  onOpenChange={handleOpenChange}
                  {...props}
                />
              </OverlayAnchorScope>
            </TooltipLayerContext.Provider>
          </TooltipLiveContext.Provider>
        </TooltipSuppressedContext.Provider>
      </TooltipDescriptionEchoContext.Provider>
    </FocusScrollGuardContext.Provider>
  )
  return insideProvider ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>
}

/** @internal — 元素此刻是不是「看得見的焦點」(指標給的不算,同畫框的選擇器,lib/pointer-focus-guard.ts);環境不認 :focus-visible(舊版 jsdom)時當成是,維持 Radix 原行為(HoverCard 的觸發點同一支) */
export function matchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible:not([data-pointer-focus])')
  } catch {
    return true
  }
}

/**
 * @internal — HoverCard 的觸發點同一支(兩家 Radix Trigger 的 onFocus 同一個組法)。
 * 讓 Radix Trigger 的 onFocus / onPointerMove 這一次不開提示,而且對 Radix 來說整件事像沒發生(程式搬來的焦點不開提示,見下方 TooltipTrigger onFocus;
 * 壓住不開的提示,見上方 TooltipSuppressedContext)。
 * Radix 的 onFocus = composeEventHandlers(本元件的 onFocus, 開提示):本元件的 handler 一返回,它就讀**一次** event.defaultPrevented,
 * 是 true 就不呼叫 context.onOpen()(@radix-ui/primitive composeEventHandlers;react-tooltip 1.4.4 dist/index.mjs:209-211);
 * onPointerMove 同一個組法,true 就不呼叫 context.onTriggerEnter()(不排開啟計時器;dist/index.mjs:191-197)。
 * 為什麼不在 Tooltip 根的 onOpenChange 擋(2026-11-26 上午的做法):Radix 在呼叫 onOpenChange **之前**已先呼叫 Provider 的 onOpen
 *(dist/index.mjs:98-106)—— 全站的開啟延遲被關掉,提示又從沒真的打開、不會有 onClose 把它還原,於是下一次滑過任何提示都立刻開
 *(實測:月曆詳情用滑鼠點 × 關掉、焦點回到截斷的事件方塊之後,滑過「下個月」8ms 就開,正常 525ms;tooltip.spec.md「時間參數」初始延遲)。
 * 為什麼不直接 preventDefault:同一個元素上排在 Radix Tooltip 後面的其他 onFocus(工具列 / 分頁的 roving focus、Tabs 自動啟用)也看
 * defaultPrevented,擋了會連它們一起擋。所以只讓「緊接著的那一次讀取」看到 true,讀完當場恢復原值;萬一沒人讀(日後 Radix 改寫),
 * 這一次派送結束時恢復。
 */
export function hideFromRadixOpen(event: React.SyntheticEvent<HTMLElement>) {
  const original = event.defaultPrevented
  let restored = false
  const restore = () => {
    if (restored) return
    restored = true
    Object.defineProperty(event, 'defaultPrevented', { configurable: true, enumerable: true, writable: true, value: original })
  }
  Object.defineProperty(event, 'defaultPrevented', {
    configurable: true,
    enumerable: true,
    get() {
      restore()
      return true
    },
  })
  queueMicrotask(restore)
}

/**
 * 「滑鼠移過帶來的聚焦」(選單項:Radix Menu 滑鼠移過就把焦點搬到項目上)—— 這種聚焦當成滑過,不立刻開提示,
 * 照滑過的 0.5 秒延遲走(待辦 BL-003;tooltip.spec.md「觸發點是停用的控件」選單項那條)。
 * 觸發點自己在 onFocus 裡呼叫 `markFocusAsHover(event)`(Slot 合併時觸發點的 handler 先跑),本元件的 onFocus 看到記號就不開。
 * 記號只認那一顆事件(WeakSet 身分),不改任何全域判準。
 */
const hoverFocusEvents = new WeakSet<Event>()
/** @internal — 只給 DS 選單項用(DropdownMenu 停用原因的 Tooltip);root barrel 排除。 */
export function markFocusAsHover(event: React.FocusEvent<HTMLElement>) {
  hoverFocusEvents.add(event.nativeEvent)
}

const focusWithinEvents = new WeakMap<Event, Element>()
const focusOpenedEvents = new WeakSet<Event>()
/**
 * @internal — 這一次聚焦落在觸發點**裡面**的連結 / 按鈕,提示照鍵盤聚焦開(在觸發點的 onFocus 裡呼叫;`TruncatedText`)。
 * 觸發點自己聚焦不了,看的是真正拿到焦點的那一個是不是看得見的焦點。預設不這樣做:包著整個欄位的提示,焦點進到欄位裡時不該冒出來。
 * 裡面那一個自己有提示 → 由它出,這一層讓位。
 */
export function markFocusWithin(event: React.FocusEvent<HTMLElement>): void {
  if (event.target !== event.currentTarget && matchesFocusVisible(event.target)) focusWithinEvents.set(event.nativeEvent, event.currentTarget)
}

/**
 * 觸發點的元素本身:收 Radix Trigger 交下來的全部 props(Radix 以 asChild 交給這一層),原樣畫成 consumer 的子元素(asChild)或 `<button>`
 * (同 Radix Primitive.button)。`describedBy` 有給 = 說明跟名稱同字:aria-describedby 換成 consumer 自己傳的那份(沒傳 = 不掛)——
 * 只有這一層看得到 Radix 最後算出的值(react-tooltip 1.4.2 起在 props 之外自己接上提示 id;見檔上方「說明跟觸發點的讀屏名稱同字時不掛描述」)。
 */
const TriggerElement = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean; describedBy?: { value: string | undefined } }
>(({ asChild, describedBy, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return <Comp ref={ref} {...props} {...(describedBy ? { "aria-describedby": describedBy.value } : null)} />
})
TriggerElement.displayName = "TooltipTriggerElement"

type RelayProps = Record<string, unknown>
type Relayed = { attrs: RelayProps; handlerKeys: readonly string[] }
const isHandlerKey = (key: string) => /^on[A-Z]/.test(key)
/** 壓住、還沒掛 Radix 時給 span 的 onClick(見 TooltipTrigger 的 spanProps):什麼都不做,只讓元素跟修前一樣掛著 onclick */
const keepClickTarget = () => {}
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype
/**
 * 轉接的一個值算不算沒變:跟 React 更新 DOM 的判法一樣 —— style 這種一層的物件逐鍵比(React 也是逐個 style 屬性比),其餘比身分。
 * 為什麼 style 不能比身分:Radix Trigger 外面那層 PopperAnchor 以 asChild(Slot)合併 props,每次重繪都產生新的 style 物件
 *(@radix-ui/react-slot mergeProps:`{ ...slotPropValue, ...childPropValue }`)—— 比身分永遠判成「變了」。
 */
function sameRelayValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const aKeys = Object.keys(a)
  return aKeys.length === Object.keys(b).length && aKeys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]))
}
function sameRelayed(prev: Relayed, attrs: RelayProps, handlerKeys: readonly string[]): boolean {
  if (prev.handlerKeys.length !== handlerKeys.length || prev.handlerKeys.some((key, i) => key !== handlerKeys[i])) return false
  const prevKeys = Object.keys(prev.attrs)
  const nextKeys = Object.keys(attrs)
  return prevKeys.length === nextKeys.length && nextKeys.every((key) => sameRelayValue(prev.attrs[key], attrs[key]))
}

/**
 * Radix Trigger 的落點(2026-12-13,BL-481):不畫任何元素,把 Radix 交給元素的全部 props 與 ref 轉回 TooltipTrigger,
 * 由 TooltipTrigger 用同一個 TriggerElement 畫到 span 上(見下方 TooltipTrigger「span 與 Radix 分開掛」)。
 */
type TriggerBridgeProps = { relay: (props: RelayProps, ref: React.Ref<HTMLElement>) => void; release: () => void }
const TriggerBridge = React.forwardRef<HTMLElement, TriggerBridgeProps>((allProps, radixRef) => {
  // Radix 以 asChild(Slot)把交給元素的 props 合併進來,型別上只宣告本元件自己的兩個
  const { relay, release, ...radixProps } = allProps as TriggerBridgeProps & RelayProps
  React.useLayoutEffect(() => {
    relay(radixProps, radixRef)
  })
  React.useLayoutEffect(() => release, [release])
  return null
})
TriggerBridge.displayName = "TooltipTriggerBridge"

/**
 * Radix Trigger + 記下「誰、何時被聚焦」(給上方的聚焦捲動判準用)+ 程式搬來的焦點不開提示;其餘行為與 props 原樣交給 Radix。
 * ── span 與 Radix 分開掛(2026-12-13,BL-481 長清單打開效能)──
 * 字的 span 一直由下方同一個 TriggerElement 畫(位置與元件型別從不改變 → span 永不重掛,truncated-text.spec.md「`open` 控制而非條件 wrap」要守的就是這個);
 * Radix Trigger 掛在它旁邊(TriggerBridge),Radix 交給元素的 props(data-state、aria-describedby、consumer 的屬性、組好的事件 handler)與 ref
 * 經 relay 轉到 span —— 跟修前 Radix 以 asChild 直接合併到 span 上是同一份東西:屬性原樣、handler 由固定的轉接函式呼叫 Radix 最新那一份、
 * ref 在 span 掛上 / 換掉 / 卸下時交給 Radix(與 React 掛 ref 同義)。
 * 從一開始就壓住的提示(見檔上方 TooltipLiveContext)不掛 Radix Trigger:span 拿到的就是修前 Radix 在壓住時交給它的那幾樣
 * —— data-state="closed"、consumer 的屬性與 aria-describedby、consumer 與本元件的 handler(Radix 那幾個 handler 在壓住時沒有看得到的作用:
 * 滑過 / 聚焦本來就被 hideFromRadixOpen 擋掉,離開 / 按下 / 點擊 / 失焦只清計時器或把受控的 false 再設一次 false)。
 * 這時不呼叫 hideFromRadixOpen / treatTouchAsHover:沒有 Radix 讀那一次,改掉的值會被往上冒泡的下一個 handler(例:選單項的滑過)讀到。
 * ── 掛上當下提示就活著的觸發點不走轉接(2026-12-15,BL-481;0.1.0-beta.165 合回點 CI 讀回 action-bar-toolbar F2)──
 * 轉接的 props 由 TriggerBridge 的 layout effect 交回、下一次重繪才接到 span 上:span 掛上的那一個 commit 裡,span 身上沒有 Radix 的 handler。
 * 那個 commit 裡送到 span 的事件(例:工具列收成只剩圖示時 Button 換成包 Tooltip 的新元素,hooks/use-overflow-items.ts 在新元素的 ref 掛上當下
 * 把焦點還給它;autoFocus 也是這個時點)Radix 收不到 → 鍵盤焦點在它身上,提示卻沒開。
 * 所以:掛上時提示已經活著(沒壓住,或壓住後放開過)的觸發點,照修前把 Radix Trigger 直接包在 span 外面(`mountedLive`,整個生命週期不換);
 * 轉接只留給掛上時壓住的觸發點 —— 長清單的截斷提示就是這一種,減重照舊。它們放開的那一刻 span 早已掛著,那一個 commit 不會有新的聚焦。
 */
const TooltipTrigger = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Trigger>
>(({ onFocus, onBlur, onPointerMove, onPointerLeave, asChild, children, ...props }, ref) => {
  const guardRef = React.useContext(FocusScrollGuardContext)
  const descriptionEcho = React.useContext(TooltipDescriptionEchoContext)
  const suppressed = React.useContext(TooltipSuppressedContext)
  const live = React.useContext(TooltipLiveContext)
  const layer = React.useContext(TooltipLayerContext)
  const anchors = useOverlayAnchorRegistry("tooltip")
  if (layer) layer.trigger = anchors?.trigger ?? null
  // 掛上當下提示就活著 → 照修前直接包(見上方「掛上當下提示就活著的觸發點不走轉接」);只在掛上時決定一次,之後不換(換了 span 會重掛)
  const [mountedLive] = React.useState(live)
  const registerRef = useRegisterOverlayNode("tooltip", "trigger", ref)
  // 說明跟名稱同字 → 觸發點的 aria-describedby 只留 consumer 自己傳的(沒傳 = 不掛),拿掉 Radix 接上的提示 id(TriggerElement)
  const describedBy = descriptionEcho?.echoed === true ? { value: props["aria-describedby"] } : undefined

  // span 與 Radix 之間的轉接(見上方註解)
  const nodeRef = React.useRef<HTMLElement | null>(null)
  const radixRef = React.useRef<{ ref: React.Ref<HTMLElement>; node: HTMLElement | null } | null>(null)
  const radixProps = React.useRef<RelayProps>({})
  if (layer?.yields) layer.cancelPending = () => (radixProps.current.onPointerLeave as ((event: unknown) => void) | undefined)?.(CANCEL_PENDING_OPEN)
  const trampolines = React.useRef(new Map<string, (event: unknown) => void>())
  const [relayed, setRelayed] = React.useState<Relayed | null>(null)
  // 最後一次交給 setRelayed 的值(比對用,不從 state 的 prev 讀):見 relay 的註解
  const lastRelayed = React.useRef<Relayed | null>(null)
  const attachRadix = React.useCallback(() => {
    const radix = radixRef.current
    if (!radix || radix.node === nodeRef.current) return
    if (radix.node) composeRefs(radix.ref)(null)
    radix.node = nodeRef.current
    if (radix.node) composeRefs(radix.ref)(radix.node)
  }, [])
  const spanRef = useComposedRefs<HTMLElement>(nodeRef, registerRef as (node: HTMLElement | null) => void, attachRadix)
  const relay = React.useCallback(
    (next: RelayProps, nextRef: React.Ref<HTMLElement>) => {
      const attrs: RelayProps = {}
      const handlerKeys: string[] = []
      for (const [key, value] of Object.entries(next)) {
        if (typeof value === "function" && isHandlerKey(key)) handlerKeys.push(key)
        else attrs[key] = value
      }
      radixProps.current = next
      if (radixRef.current) radixRef.current.ref = nextRef
      else radixRef.current = { ref: nextRef, node: null }
      attachRadix()
      // 沒變就不更新;變了才交一個「值」給 setRelayed(不用 updater 函式)。TriggerBridge 每次重繪都會轉接,所以這裡必須收斂:
      // (1) 比對要跟 React 更新 DOM 同一個判法(sameRelayValue:style 逐鍵比),否則 Slot 每次新產生的 style 物件會一直判成變了;
      // (2) 比對對象是上一次交出去的值(lastRelayed),不是 updater 的 prev —— StrictMode 為新掛上的 TriggerBridge 重跑 layout effect
      //     是在 passive 階段、以較低的優先序送出這次轉接;之後 layout effect 送出的同步更新重繪時會跳過它,並把排在它後面的更新
      //     從較早的 base 重放(react-dom 18.3 updateReducer;實測同一批更新每次重繪都從同一個舊值重放)。updater 每次重放都回傳
      //     新物件 → 這個元件重繪 → TriggerBridge 重繪又轉接一次 → 停不下來。交值的更新重放幾次結果都是同一個物件。
      const prev = lastRelayed.current
      if (prev && sameRelayed(prev, attrs, handlerKeys)) return
      const changed = { attrs, handlerKeys }
      lastRelayed.current = changed
      setRelayed(changed)
    },
    [attachRadix],
  )
  const release = React.useCallback(() => {
    const radix = radixRef.current
    if (radix?.node) composeRefs(radix.ref)(null)
    radixRef.current = null
    radixProps.current = {}
  }, [])

  // Radix Trigger 與本元件的 handler(兩種掛法同一份):直接包 span(mountedLive),或包 TriggerBridge 把 props 轉回 span
  const radixTrigger = (child: React.ReactNode, triggerRef?: React.Ref<React.ElementRef<typeof TooltipPrimitive.Trigger>>) => (
    <TooltipPrimitive.Trigger
      ref={triggerRef}
      {...props}
      asChild
      onPointerMove={(event) => {
        onPointerMove?.(event)
        // 壓住不開的提示:滑過不排開啟計時器(不經 Provider、不派送 tooltip.open,見上方 TooltipSuppressedContext)
        // 外層的提示這一次也會開:截斷提示讓位,同樣不進 Radix 的打開流程(見上方「外層已經有自己的提示時…」)
        // 滑鼠落在裡面一顆有自己提示的按鈕上:這一次由它接手,外層的截斷提示讓位
        if (suppressed || yieldsToOuterTooltip(layer, event.currentTarget, "hover") || yieldsToInnerTooltip(layer, event)) hideFromRadixOpen(event)
        else {
          claimHover(layer, event)
          // 觸控也走滑過(BL-006):Radix 讀到觸控指標就不排開啟計時器,這裡讓它照滑鼠那條路走(lib/touch-hover.ts)
          treatTouchAsHover(event)
        }
      }}
      onPointerLeave={(event) => {
        if (event === CANCEL_PENDING_OPEN) return
        onPointerLeave?.(event)
        layer?.waiting.clear()
      }}
      onFocus={(event) => {
        onFocus?.(event)
        // 程式搬來的焦點不開提示(2026-11-26,truncated-text.spec.md「A11y 預設」;tooltip.spec.md「A11y 預設」):
        // 焦點不是 :focus-visible(例:用滑鼠關掉浮層後,焦點由程式還給打開它的元素 lib/overlay-focus-return.ts)= 不是使用者聚焦到它,
        // 不帶出只給使用者看的提示。Radix 只在「指標按下造成的聚焦」才不開,程式 .focus() 一律開(dist/index.mjs onFocus:`if (!isPointerDownRef.current) context.onOpen()`)。
        // 做法:讓 Radix 這一次的 onFocus 不呼叫開啟(hideFromRadixOpen)—— 不經 Provider,全站的開啟延遲不受影響。
        // 只在 DS Tooltip 根底下(guardRef 有值)擋,範圍同 2026-11-26 上午的做法。
        // 鍵盤 Tab / Esc 關浮層還焦點 = :focus-visible → 照開;滑過由 Radix 的指標事件照開,不受這裡影響。
        // 世界級:React Aria useTooltipTrigger 聚焦時只在 isFocusVisible() 才顯示(https://github.com/adobe/react-spectrum/blob/6dec77beccf0545a04318e6a01b8eb9cbe2dccc6/packages/react-aria/src/tooltip/useTooltipTrigger.ts#L118-L124)。
        // 壓住不開的提示(suppressed)任何聚焦都不進 Radix 的打開流程(見上方 TooltipSuppressedContext)。
        const focused = matchesFocusVisible(event.currentTarget) || (focusWithinEvents.get(event.nativeEvent) === event.currentTarget && !focusOpenedEvents.has(event.nativeEvent))
        if (guardRef && (suppressed || !focused || hoverFocusEvents.has(event.nativeEvent) || yieldsToOuterTooltip(layer, event.currentTarget, "focus"))) hideFromRadixOpen(event)
        else focusOpenedEvents.add(event.nativeEvent)
        installScrollTracker()
        if (guardRef) {
          const now = performance.now()
          guardRef.current = { el: event.currentTarget, focusAt: now, lastAt: now }
        }
      }}
      onBlur={(event) => {
        onBlur?.(event)
        if (guardRef) guardRef.current = null
      }}
    >
      {child}
    </TooltipPrimitive.Trigger>
  )
  // 掛上當下提示就活著:同修前,Radix 以 asChild 把 props 與 ref 直接合併到 span 上,第一個 commit 就帶著 Radix 的 handler
  if (mountedLive) {
    return (
      <OuterTooltipContext.Provider value={layer}>
        {radixTrigger(<TriggerElement asChild={asChild} describedBy={describedBy}>{children}</TriggerElement>, registerRef)}
      </OuterTooltipContext.Provider>
    )
  }

  let spanProps: RelayProps
  if (live && relayed) {
    spanProps = { ...relayed.attrs }
    for (const key of relayed.handlerKeys) {
      let trampoline = trampolines.current.get(key)
      if (!trampoline) {
        trampoline = (event: unknown) => (radixProps.current[key] as ((event: unknown) => void) | undefined)?.(event)
        trampolines.current.set(key, trampoline)
      }
      spanProps[key] = trampoline
    }
  } else {
    // 壓住、還沒掛 Radix(或 Radix 剛掛、第一次轉接之前的同一個 commit):修前 Radix 在壓住時交給 span 的那幾樣
    spanProps = {
      "data-state": "closed",
      // 修前 Radix 一定交一個 onClick(關閉)給 span,React 因此在元素上掛 onclick(trapClickOnNonInteractiveElement),
      // Chromium 的讀屏樹把它當成可點的 generic 節點;沒有 consumer 的 onClick 時補一個空的,讀屏樹與修前相同
      onClick: keepClickTarget,
      ...props,
      onPointerMove,
      onPointerLeave,
      onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
        onFocus?.(event)
        installScrollTracker()
        if (guardRef) {
          const now = performance.now()
          guardRef.current = { el: event.currentTarget, focusAt: now, lastAt: now }
        }
      },
      onBlur: (event: React.FocusEvent<HTMLButtonElement>) => {
        onBlur?.(event)
        if (guardRef) guardRef.current = null
      },
    }
  }

  return (
    <OuterTooltipContext.Provider value={layer}>
      <TriggerElement ref={spanRef as React.Ref<HTMLButtonElement>} asChild={asChild} {...(spanProps as React.ButtonHTMLAttributes<HTMLButtonElement>)} describedBy={describedBy}>
        {children}
      </TriggerElement>
      {live ? radixTrigger(<TriggerBridge relay={relay} release={release} />) : null}
    </OuterTooltipContext.Provider>
  )
})
TooltipTrigger.displayName = TooltipPrimitive.Trigger.displayName

const TooltipPortal = createOverlayPortal(TooltipPrimitive.Portal)

/** 內容的實作(交給 Radix Content 的那一層);對外的 TooltipContent 在下方,壓住時不掛這一層 */
const TooltipContentImpl = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, side = OVERLAY_PREFERRED_PLACEMENT.tooltip.side, align = OVERLAY_PREFERRED_PLACEMENT.tooltip.align, sideOffset = OVERLAY_SIDE_OFFSET, avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached = OVERLAY_HIDE_WHEN_DETACHED, style, children, ...props }, ref) => {
  // 空內容不掛浮層:children 為 null / undefined / false / 空字串時不渲染帶 padding 的空
  // role="tooltip" 殼(見 spec「邊界狀態」)。Tooltip 是資訊補救機制,無補充內容即不出現,
  // trigger 由 TooltipTrigger 原樣保留。
  // 觸發點那一區的兩軸檔位(lib/overlay-density.tsx)。hook 依 React 規則寫在提早 return 之前,但它關著時一次都不讀 DOM:
  // 只在內容根元素真的掛上去(= Tooltip 打開)那一刻讀一次,開著的期間才盯密度屬性。表格每一格的 TruncatedText 都包著
  // Tooltip,關著時的成本 = 兩個 useState + 兩個 useCallback + 一個 no-op effect(2026-11-12 修;原本每格每次重繪都爬祖先鏈)。
  // 2026-11-28 加讀屏名稱比對(下方):關著時多一個 useRef + 兩個 useCallback + 一個立刻 return 的 layout effect,同樣不讀 DOM。
  const { attrs: regionDensity, ref: densityRef } = useTriggerRegionDensity("tooltip", ref)
  // 說明跟觸發點名稱同字時不掛描述(見檔上方同名段落):內容掛上去的那一刻(callback ref)與每次重繪(內容換字)比一次
  const registry = useOverlayAnchorRegistry("tooltip")
  const setEchoed = React.useContext(TooltipDescriptionEchoContext)?.setEchoed
  const contentNodeRef = React.useRef<HTMLDivElement | null>(null)
  const compareWithTriggerName = React.useCallback(() => {
    const node = contentNodeRef.current
    const trigger = registry?.trigger.current
    if (!setEchoed || !node || !trigger) return
    // Radix 給讀屏的那一份(aria-describedby 指的就是它;children 或 Content 的 aria-label):
    // 1.4.2 起沒有 aria-label 時就是內容本身,其餘(有 aria-label,或升版前的 1.2.8)是內容裡的 VisuallyHidden(見檔上方同名段落)
    const forScreenReader = node.getAttribute("role") === "tooltip" ? node : node.querySelector(':scope > [role="tooltip"]')
    if (!forScreenReader) return
    const description = flatText(forScreenReader.textContent ?? "")
    // 同值時 React 不重繪(useState 的 bail-out),所以每次都設不必先比
    // 觸發點是輸入框時,讀屏念完名稱接著念整個值 → 提示就是那個值(唯讀 Input 放不下時的全文)也算同字
    const value = trigger instanceof HTMLInputElement ? flatText(trigger.value) : ""
    setEchoed(description !== "" && (description === flatText(accessibleNameOf(trigger)) || description === value))
  }, [registry, setEchoed])
  // 錨點看不看得到由 DS 判(lib/overlay-anchor-visibility.ts;視窗那一關扣 collisionPadding、捲動區裡只露一小條也算看得到)
  const attachAnchorVisibility = useAnchorVisibility<HTMLDivElement>("tooltip", hideWhenDetached, collisionPadding)
  // 擺放(全 DS 一支,lib/overlay-placement.ts;elevation.spec.md「擺放」):side 是 left / right(側欄收合時的提示)兩側都放不下 → 改擺。
  // 只有 side 是 left / right 時才掛監聽、讀 DOM(表格每一格的提示是 top,關著與開著都只多幾個 hook)
  const overlayPlacement = useOverlayPlacement<HTMLDivElement>({
    enabled: true, side, align, sideOffset, avoidCollisions, collisionPadding,
    reference: () => placementReferenceOf(registry, "tooltip"),
  })
  const attachPlacement = overlayPlacement.attach
  const placement = overlayPlacement.placement
  const releaseScrollRef = React.useRef<(() => void) | null>(null)
  const contentRef = React.useCallback((node: HTMLDivElement | null) => {
    contentNodeRef.current = node
    densityRef(node)
    attachAnchorVisibility(node)
    attachPlacement(node)
    // 提示不登記進浮層疊(不收點擊、不參與 Esc 的層序),捲動交接在這裡自己接
    releaseScrollRef.current?.()
    releaseScrollRef.current = node ? attachOverlayScrollHandoff(node, () => regionSourceNode(registry)) : null
    if (node) compareWithTriggerName()
  }, [densityRef, attachAnchorVisibility, attachPlacement, compareWithTriggerName, registry])
  React.useLayoutEffect(compareWithTriggerName)
  if (isEmptyTooltipContent(children)) return null
  return (
  // collisionPadding default 8px:避免 tooltip 貼 viewport 邊(Radix avoidCollisions 預設 true 但 padding 0 會貼邊)
  // 消費 OVERLAY_COLLISION_PADDING overlay 家族 canonical(與 Popover / DropdownMenu / HoverCard 同一個值,elevation.spec.md「擺放」)避免 viewport edge clipping
  <TooltipPortal>
    <TooltipPrimitive.Content
      ref={contentRef}
      // 不必改擺 → 使用端的值原樣;左右都放不下 → useOverlayPlacement 判的值,內容掛 data-side-fallback = 改到哪一側
      side={placement?.side ?? side}
      align={placement?.align ?? align}
      sideOffset={placement?.sideOffset ?? sideOffset}
      avoidCollisions={avoidCollisions}
      collisionPadding={collisionPadding}
      data-side-fallback={placement?.fallbackSide}
      // 錨點失去版面(被 display:none 藏起來 / 卸載 / 回收)時不畫:否則 Radix 拿 0×0 量測值把它定位到視窗左上角
      // (0, sideOffset),關閉動畫還會讓它在那裡閃一下(2026-09-16 user 回報);詳 overlay-geometry.ts
      hideWhenDetached={hideWhenDetached}
      // Density:不鎖,跟觸發點那一區(2026-11-11 user「浮層密度:跟按鈕」,在那之前是跟整頁)。Tooltip padding 寫死 px-3 py-2、
      // 內容 text-body,目前不消費任何 density / layout-space token(原 data-density="md" 是 409b91da a11y 批次「對齊 Popover」順手加,
      // 2026-06-15 移除);仍照小浮層同一條規則蓋上觸發點的檔位,以後內容消費密度 token 時不必再補。
      {...regionDensity}
      className={cn(
        // **刻意不設 `pointer-events: none`**(2026-09-04 撤回同日的錯誤改動;同日這檔翻了三次「加 → 改 → 撤」,
        // 所以由機械閘守著:`scripts/gates/browser/agent-fab-hit-area-invariant.mjs` H6 量開著的 tooltip 本體與 Radix popper
        // 外殼的 computed pointer-events ≠ none、H7 真指標從觸發點移進內容後仍開著):
        // 讓 tooltip 穿透會直接命中 WCAG **F95**「Failure of SC 1.4.13 due to content shown on hover
        // not being hoverable」—— 使用者(尤其用螢幕放大鏡的)無法把指標移上去閱讀。
        // 世界級實證(2026-09-04 逐家查第一手 CSS,10 家;2026-09-05 逐行複核,精確到條件而不是二分「設／不設」):
        // - 只有 Polaris 對整個 overlay 無條件設穿透(TooltipOverlay.module.css:18
        //   https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Tooltip/components/TooltipOverlay/TooltipOverlay.module.css)。
        // - AG Grid v33.3.2 只對**非互動** tooltip 設,並留 `.ag-tooltip-interactive` 逃生口
        //   (`.ag-tooltip:where(:not(.ag-tooltip-interactive)) { pointer-events: none }`,tooltip.css:17-20
        //   https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/tooltip/tooltip.css)。
        // - MUI 基底寫 `pointerEvents: 'none'`,但 `open && !disableInteractive` 變體覆寫成 `'auto'`(Tooltip.js:60、63-67
        //   https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Tooltip/Tooltip.js)——
        //   預設 interactive,生效值是 auto;只有開 `disableInteractive` 才穿透。v5 遷移文件更把
        //   「interactive by default」直接連到 WCAG 1.4.13。
        // - Fluent 只在 `hidden` 狀態設(useTooltipStyles.styles.ts:43-46
        //   https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-tooltip/library/src/components/Tooltip/useTooltipStyles.styles.ts),
        //   看得見時不穿透。
        // - Bootstrap / Ant / Radix / shadcn 完全不設(Bootstrap scss/_tooltip.scss@v5.3.8、Ant components/tooltip/style/index.ts、shadcn new-york-v4 tooltip.tsx 整檔都沒有 pointer-events)。(來源:https://github.com/twbs/bootstrap/blob/v5.3.8/scss/_tooltip.scss https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tooltip/style/index.ts https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tooltip.tsx)
        // 註:tooltip 與觸發點恆距 8px(`OVERLAY_SIDE_OFFSET`),兩者不重疊 ——
        // 「tooltip 擋住觸發點的點擊」本來就不會發生,穿透解決的不是這個問題。
        // `z-[70]`:蓋在 Toast(`z-[60]`)與所有 modal / 浮層(`z-50`)之上(其上只有拖曳影像,經 portal 掛到 body);
        // 層級表與理由的唯一住所 → tokens/elevation/elevation.spec.md「疊放順序」(user 2026-10-13 採納:所有提示都蓋在 Toast 上面)。
        // @layout-space-magic-ok: 內距 px-3 py-2(12 / 8)是已發布版同值(ec7466f5 同一串 class,F-S8),規格沒寫這兩個值(放行章 (d));本行在 PR 只多了 z-[70]
        "z-[70] overflow-hidden rounded-md px-3 py-2 text-body font-normal text-on-emphasis bg-tooltip max-w-[280px] break-words elevation-200-apart",
        overlayMotion,
        // 何時播 / 收尾 / 減少動態由 overlayMotion 負責(tokens/motion/overlay-motion.ts);這裡只寫幾何。
        // 進場幾何用「不是 closed」當打開判準:Radix Tooltip 打開時是 delayed-open / instant-open,從來不是 open
        // (2026-10-13 前寫 data-[state=open],進場動畫一次都沒播過;判準的住所 = overlay-motion.ts 檔頭)
        "not-data-[state=closed]:fade-in-0 not-data-[state=closed]:zoom-in-95 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        "origin-[var(--radix-tooltip-content-transform-origin)]",
        // 錨點看不到 → 藏;只露一小條、Radix 卻藏了外殼 → 蓋回可見(lib/overlay-anchor-visibility.ts)
        ANCHOR_VISIBILITY_CLASS,
        className
      )}
      style={style}
      {...props}
      // 正在淡出的提示不收 Esc,交給下一層(lib/overlay-escape.ts;overlay-surface.spec.md「A11y 預設」)
      {...withOverlayEscape(props.onEscapeKeyDown, () => contentNodeRef.current)}
    >
      {/* @theme-boundary-ok: 外層 Content 已宣告 text-on-emphasis,這層只讓子元件的 token 解析成深色,字色照外層 */}
      <div data-theme="dark" className="contents">{children}</div>
    </TooltipPrimitive.Content>
  </TooltipPortal>
  )
})
/** 內容那一半:從一開始就壓住的提示先不掛(見檔上方 TooltipLiveContext),其餘照常掛 TooltipContentImpl */
const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ side = OVERLAY_PREFERRED_PLACEMENT.tooltip.side, align = OVERLAY_PREFERRED_PLACEMENT.tooltip.align, sideOffset = OVERLAY_SIDE_OFFSET, avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached = OVERLAY_HIDE_WHEN_DETACHED, ...props }, ref) => {
  const live = React.useContext(TooltipLiveContext)
  // 有東西可說時出在哪一側(截斷提示讓不讓位要看,見檔上方「外層已經有自己的提示時…」);沒內容或這一層卸下 = null
  const layer = React.useContext(TooltipLayerContext)
  const contentSide = isEmptyTooltipContent(props.children) ? null : side
  React.useLayoutEffect(() => {
    if (!layer) return
    layer.contentSide = contentSide
    return () => { layer.contentSide = null }
  }, [layer, contentSide])
  // 預設值兩層都寫、讀同一組 overlay-geometry 常數:這一層是對外的元件(public-surface-invariant 從這裡讀預設),
  // 上方 TooltipContentImpl 是交給 Radix Content 的地方(overlay-placement-ssot-invariant P1 在那裡驗預設讀常數)
  return live ? (
    <TooltipContentImpl ref={ref} side={side} align={align} sideOffset={sideOffset} avoidCollisions={avoidCollisions} collisionPadding={collisionPadding} hideWhenDetached={hideWhenDetached} {...props} />
  ) : null
})
TooltipContent.displayName = TooltipPrimitive.Content.displayName

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const tooltipMeta = {
  component: 'Tooltip',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default'], // 2026-06-11 R2:Tooltip 浮層本身無互動 state(anatomy rationale L9-12),
  tokens: {
    bg: [],
    fg: [],
    ring: [],
  },
} as const

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
