// code-quality-allow: file-size — foundational composite(SidebarProvider / Sidebar / SidebarMenu / SidebarGroup / SidebarMenuButton 等 10+ primitives 共享 context + 20+ sidebar-specific features;已是 foundational SSOT spec cap 800)
import * as React from "react"
import { createPortal, flushSync } from "react-dom"
import { Slot } from "@radix-ui/react-slot"
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible"
import { cva, type VariantProps } from "class-variance-authority"
import type { LucideIcon } from "lucide-react"
import { ChevronDown, PanelLeft } from "lucide-react"

import { cn } from "@/lib/utils"
import { disclosureIndicatorMotion } from "@/design-system/tokens/motion/disclosure-motion"
import { Badge } from "@/design-system/components/Badge/badge"
import { Button } from "@/design-system/components/Button/button"
import { Input } from "@/design-system/components/Input/input"
import { ScrollArea } from "@/design-system/components/ScrollArea/scroll-area"
import { Separator } from "@/design-system/components/Separator/separator"
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/design-system/components/Sheet/sheet"
import { Skeleton } from "@/design-system/components/Skeleton/skeleton"
import { ChromeHeader } from "@/design-system/patterns/header-canonical/chrome-header"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { isImeComposing } from "@/design-system/lib/ime-composition"
import { INERT_SPREAD } from "@/design-system/lib/inert"
import { layoutBorderBox, layoutOuterInlineSize } from "@/design-system/lib/layout-box"
import { captureFocusOrigin, returnFocusToOpener } from "@/design-system/lib/overlay-focus-return"
import { CoveredCopyProvider } from "@/design-system/lib/overlay-portal"
import { ResizeHandle } from "@/design-system/patterns/resize-handle/resize-handle"
import { pressLandedInDom } from "@/design-system/lib/pointer-press"
import { watchChildSizes } from "@/design-system/lib/watch-child-sizes"
import { useI18n } from "@/design-system/lib/i18n/i18n-context"
import { dsDevWarn, useDevEffect } from '@/design-system/lib/dev-warnings'
import {
  useAppShellPanel,
  useAppShellPanelOpen,
  useAppShellRegistry,
  type PanelDisplay,
  type PanelWidthRange,
} from "@/design-system/components/AppShell/app-shell-context"
import { isBehindModal } from "@/design-system/components/AppShell/modal-background"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/design-system/components/Tooltip/tooltip"
// Row primitive 共用常數與 helpers——單一 source of truth
import {
  AVATAR_SIZE,
  ICON_SIZE,
  ItemIcon,
  ItemLabel,
  ItemInlineAction,
  ItemInlineActionButton,
  type ItemInlineActionButtonProps,
  ItemSuffix,
  hoverRevealSelfClassName,
  observeRowEndShown,
  ItemPrefix,
  RowSizeProvider,
  useRowSize,
  getUniformPrefixSlotStyle,
  ROW_PADDING_BY_SIZE,
  type RowSize,
  type InlineActionConfig,
} from "@/design-system/patterns/element-anatomy/item-anatomy"
import { TruncatedText } from "@/design-system/patterns/element-anatomy/truncated-text"
// 「列上有小按鈕的一串」鍵盤路線的唯一判定與執行(與 TreeView / FileUpload / Command 共用;見下方 SidebarMenu)
import {
  applyRovingAction,
  isRovingControlReachable,
  isTextEntryElement,
  pickRovingTabStop,
  removeRovingControlsFromTabOrder,
  resolveRovingKey,
  setRovingTabIndex,
} from "@/design-system/lib/roving-list-keyboard"

/**
 * Sidebar
 * ─────────────────────────────────────────────────────────────
 * 本元件的 item / label 視覺規格刻意對齊 MenuItem(menuItemVariants)
 * ——sidebar、dropdown-menu、select-menu 共用同一條 item-layout 公式:
 *
 *   px = var(--layout-space-loose)   (sidebar 脈絡;md=16 / lg=24)
 *   py = calc((--field-height-md - 1lh) / 2)
 *   font: text-body leading-compact font-medium
 *   hover / selected: bg-neutral-hover / bg-neutral-selected
 *
 * 這確保 SidebarGroupLabel(header 模式)和 SidebarMenuButton(互動模式)
 * 擁有完全相同的 row height,消除「label 和 items 之間高度落差」的問題。
 */

const SIDEBAR_COOKIE_NAME = "sidebar_state"
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7
const SIDEBAR_KEYBOARD_SHORTCUT = "b"

// ── Context ────────────────────────────────────────────────────────────────

// Sidebar 的 size 直接用 item-layout pattern 的 RowSize type(sm/md/lg),
// 跟所有 row primitives 保持同一套 size 語意
type SidebarSize = RowSize

type SidebarContextProps = {
  /**
   * **畫面**上的 Menu:展開的 Menu 佔版面 = `"expanded"`;收成細列 / 收掉 = `"collapsed"`。
   * 在 AppShell 裡跟著版面走,不等於開關紀錄 —— 暫藏時 `open` 是 true、`state` 是 `"collapsed"`(sidebar.spec.md「放不下時」;
   * 2026-10-14 前直接等於 `open`)。單獨使用(不在 AppShell 裡)時一律並排,兩者相同。
   */
  state: "expanded" | "collapsed"
  /** 開關紀錄(只有使用者改得動;U:9)。 */
  open: boolean
  setOpen: (open: boolean) => void
  /** = 按 Menu 開關(⌘B 同一條)。在 AppShell 裡由版面決定結果(並排 → 關;暫藏 → 左側浮層;浮層 → 收回暫藏;關閉 → 開,放不下時直接出浮層)。 */
  toggleSidebar: (opener?: HTMLElement) => void
  // 全 sidebar 共用的 size(sm/md/lg)——透過 SidebarProvider 一次設定,
  // 下游所有 SidebarMenuButton / SidebarGroupLabel / SidebarMenuSkeleton 自動繼承。
  size: SidebarSize
  // Single-selection state:整個 sidebar 同時只有一個 active item。
  // SidebarMenuButton 傳 `id` prop,自動從這裡算 isActive、自動 onClick 時 setActiveId。
  // Consumer 可 controlled(傳 activeId + onActiveChange)或 uncontrolled(僅傳
  // defaultActiveId)。Router-driven 的 sidebar 通常 controlled(URL → activeId)。
  activeId: string | undefined
  setActiveId: (id: string) => void
}

const SidebarContext = React.createContext<SidebarContextProps | null>(null)

/**
 * Provider 與 `<Sidebar>` 之間的內部接線(不在 `useSidebar()` 的公開欄位裡)。`SidebarProvider` 通常包在 AppShell **外面**,讀不到 AppShell;
 * 所以住在 AppShell 裡的 `<Sidebar>` 把「版面怎麼處理開關」與「此刻畫面上的 Menu」登記回 Provider —— ⌘B 與 SidebarTrigger 才會照版面規則走。
 */
interface SidebarLayoutHost {
  toggle: () => void
  display: PanelDisplay
}
interface SidebarInternals {
  /** 住在 AppShell 裡的 Sidebar 登記的版面接口;單獨使用時 null(一律並排,D:30 清單 N14)。 */
  setHost: (host: SidebarLayoutHost | null) => void
  /** Menu 浮層的開啟者(開關鈕 / 快捷鍵按下時的焦點),浮層收起時把焦點還給它。 */
  overlayOpenerRef: React.MutableRefObject<HTMLElement | null>
  /** 開關鈕 `aria-controls` 指向的 Menu id。 */
  menuId: string
  /** 此刻畫面上的 Menu 顯示方式(開關鈕的 `aria-expanded` 跟著它;單獨使用時 = 開關紀錄)。 */
  display: PanelDisplay
  /**
   * 可收合群組(`<SidebarGroup collapsible value>`)非受控時的展開狀態,以 `value` 為鍵、住在 Provider。
   * Menu 浮層開著時同一份 Sidebar 內容畫兩份(版面上的細列 + 浮層,見下方 `SidebarSurfaceContext`),狀態若住在各自的元件裡,
   * 浮層裡展開的群組回到並排時又是收起的(2026-10-14 審查抓到)—— 住在這裡,兩份讀同一個值。
   */
  groupOpen: Readonly<Record<string, boolean>>
  setGroupOpen: (value: string, open: boolean) => void
  /**
   * `<Sidebar>` 登記自己的 `collapsible`(卸載時 null)。Provider 據此判斷「包的側欄能不能收合」:
   * `none` 不可收合 → 不攔 ⌘B、開關不寫全站共用的 sidebar cookie(sidebar.spec.md「持久化與快捷鍵」;2026-11-26 產品 canary 回報 C13)。
   */
  setCollapsible: (collapsible: SidebarCollapsible | null) => void
}
type SidebarCollapsible = "offcanvas" | "icon" | "none"
const SidebarInternalsContext = React.createContext<SidebarInternals | null>(null)

/**
 * 這一份 Sidebar 內容此刻畫在哪裡:版面上(`flow`,展開或細列)或 Menu 浮層裡(`overlay`)。Menu 浮層開著時,同一份內容同時畫在
 * 細列(被浮層蓋住;細列留在原地,展開時版面不跳)與浮層裡;
 * 收合時的 Tooltip 只給版面上的細列(浮層裡是展開的),選單的 Tab 停靠點跟著這一份的狀態重算。
 * 內容裡的 Dialog / Popover / 選單等浮層只由沒被蓋住的那一份畫(`CoveredCopyProvider`,lib/overlay-portal.tsx)。
 */
const SidebarSurfaceContext = React.createContext<{ state: "expanded" | "collapsed"; surface: "flow" | "overlay"; rail?: boolean } | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }
  return context
}

/**
 * 呼叫它的這一份 Sidebar 內容畫在哪裡:`"overlay"` = Menu 浮層裡;`"flow"` = 版面上(展開或細列;單獨使用、`collapsible="none"`、
 * 不在 Sidebar 裡時一律是這個)。Menu 浮層開著時 children 同時畫兩份(細列被浮層蓋住),**只該出現在浮層那一份**的東西
 * —— `primary-header` 浮層頂排補回的品牌與帳號(`../AppShell/app-shell.spec.md` 兩條「浮層精修」)—— 用這支判斷,
 * 不用 `useAppShell().display.menu`:後者是整個 Menu 的顯示方式,兩份同時讀到 `"overlay"`,被蓋住的細列也會長出標頭、圖示下跳一列
 * (2026-10-15 r1b 複驗 F4;M37 以「Menu 是浮層」代替「我畫在浮層那一份」)。規則:`sidebar.spec.md`「同一份內容、畫兩份」。
 */
function useSidebarSurface(): "flow" | "overlay" {
  return React.useContext(SidebarSurfaceContext)?.surface ?? "flow"
}

// ── Provider ───────────────────────────────────────────────────────────────

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const SidebarProvider = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    defaultOpen?: boolean
    open?: boolean
    onOpenChange?: (open: boolean) => void
    /** Sidebar row 元件的預設尺寸(sm/md/lg),propagate 給所有 children。Default: "md" */
    size?: SidebarSize
    /** 當前 active item 的 id(controlled)——router-driven sidebar 從 URL 算出來傳進。 */
    activeId?: string
    /** 初始 active id(uncontrolled)。 */
    defaultActiveId?: string
    /** Active id 改變時的 callback(controlled 必傳)。 */
    onActiveChange?: (id: string) => void
    /**
     * 全域 prefix 對齊。**預設 `false`**——只在「sidebar 內有大量 brand logo 跟一般 icon
     * 混用,期待 label 齊左掃視」時 opt-in `true`。
     *
     * **典型 use case**(should opt-in):
     * - integration 清單:Home / Inbox(lucide icon)
     *   + 各家服務的 brand logo(24px)混在同一個 menu
     * - App launcher / workspace switcher / connected apps,brand logo 為主體
     *
     * **不該 opt-in**:
     * - 全 icon 主導覽 + 全 avatar user footer(語意不同層級,該分 group 不該強迫對齊)
     * - 沒有真實混用情境只想要「視覺整齊」(預設行為已經對)
     *
     * 開啟後機制:CSS `:has()` 偵測 sidebar 的選單列(`SidebarMenuButton`)同時存在 `data-prefix-type="icon"` 和
     * `"avatar"`(由 `<ItemIcon>` / `<ItemAvatar>` 自動標記)時,對選單列套用固定槽(sm 20 / md·lg 24px),
     * 跨 menu / 跨 group 全域 label 對齊;同一個 sidebar 裡的 TreeView 與主內容區不受影響。不混用時零成本。
     *
     * 為什麼預設關閉而非 always-on auto:explicit-over-implicit——sidebar 排版行為
     * 應該從寫的 prop 一眼看出,不藏 CSS 魔法。詳見 `sidebar.spec.md`。
     */
    uniformPrefix?: boolean
  }
>(
  // code-quality-allow: long-function — SidebarProvider 整合 dual-state(open + activeId)+ AppShell 版面接口 + keyboard handler + context memo + style binding。拆 sub-fn 會打斷 React state binding chain + Context provider 順序語意(M21 prop variant test:拆分降低可讀性,單 fn 內 state lifecycle 一目了然)。當前 97 < cap 200。
  (
    {
      defaultOpen = true,
      open: openProp,
      onOpenChange: setOpenProp,
      size = "md",
      activeId: activeIdProp,
      defaultActiveId,
      onActiveChange,
      uniformPrefix = false,
      className,
      style,
      children,
      ...props
    },
    ref
  ) => {
    const [_activeId, _setActiveId] = React.useState<string | undefined>(defaultActiveId)
    const activeId = activeIdProp ?? _activeId
    const setActiveId = React.useCallback(
      (id: string) => {
        if (activeIdProp === undefined) _setActiveId(id)
        onActiveChange?.(id)
      },
      [activeIdProp, onActiveChange]
    )
    const menuId = React.useId()
    // Menu 浮層的開啟者(SidebarTrigger 傳自己;快捷鍵路徑記此刻的焦點)—— 浮層收起時還給它(lib/overlay-focus-return.ts)
    const overlayOpenerRef = React.useRef<HTMLElement | null>(null)
    // 住在 AppShell 裡的 <Sidebar> 登記的版面接口(單獨使用時 null)
    const hostRef = React.useRef<SidebarLayoutHost | null>(null)
    const [hostDisplay, setHostDisplay] = React.useState<PanelDisplay | null>(null)
    const setHost = React.useCallback((host: SidebarLayoutHost | null) => {
      hostRef.current = host
      setHostDisplay(host ? host.display : null)
    }, [])

    // 可收合群組的展開狀態(非受控時;以 group `value` 為鍵,浮層與版面上的兩份共用 —— 見 SidebarInternals.groupOpen)
    const [groupOpen, setGroupOpenState] = React.useState<Record<string, boolean>>({})
    const setGroupOpen = React.useCallback((value: string, next: boolean) => {
      setGroupOpenState((prev) => (prev[value] === next ? prev : { ...prev, [value]: next }))
    }, [])

    // 包的 <Sidebar> 能不能收合(<Sidebar> 掛上時在 layout effect 登記;沒有 <Sidebar> = null = 沒有側欄可切:⌘B 不攔、不寫 cookie,
    // 只給列 context 的對話框左導覽就是這種,overlay-surface.spec.md「左導覽 + 右內容」;BL-002)
    const collapsibleRef = React.useRef<SidebarCollapsible | null>(null)
    const setCollapsible = React.useCallback((value: SidebarCollapsible | null) => {
      collapsibleRef.current = value
    }, [])
    // 外層 div:⌘B 判斷「這個 Provider 是不是被 modal 浮層藏在背景」用(見下方快捷鍵第 (5) 道)
    const wrapperRef = React.useRef<HTMLDivElement | null>(null)
    const setWrapperRef = useComposedRefs<HTMLDivElement>(wrapperRef, ref)

    const [_open, _setOpen] = React.useState(defaultOpen)
    const open = openProp ?? _open
    const setOpen = React.useCallback(
      (value: boolean | ((value: boolean) => boolean)) => {
        const openState = typeof value === "function" ? value(open) : value
        // 受控/非受控分岔依「有沒有傳 open prop」判定(同上方 activeId pattern),
        // 不依「有沒有傳 onOpenChange」——否則 uncontrolled + onOpenChange 場景
        // internal state 永不更新,sidebar 凍結(同 SelectMenu R2 已修 bug class)。
        if (openProp === undefined) _setOpen(openState)
        setOpenProp?.(openState)
        // 不可收合的側欄沒有「收合狀態」可記:不寫全站共用的 cookie,免得蓋掉頁面上可收合那一份的紀錄(2026-11-26 C13)
        if (collapsibleRef.current === "none") return
        // 沒有任何 <Sidebar> 登記(Provider 只拿來給對話框左導覽的列 context,overlay-surface.spec.md「左導覽 + 右內容」;BL-002):同上,沒有收合狀態可記
        if (collapsibleRef.current === null) return
        document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`
      },
      [openProp, setOpenProp, open]
    )

    const toggleSidebar = React.useCallback((opener?: HTMLElement) => {
      const host = hostRef.current
      // 單獨使用(不在 AppShell 裡):一律並排,開關就是開 / 關(D:30 清單 N14)
      if (!host) return setOpen((o) => !o)
      // 在 AppShell 裡:結果由版面決定(app-shell.spec.md「版面規則」§3);會叫出 Menu 浮層時先記開啟者
      if (host.display !== "side-by-side" && host.display !== "overlay" && typeof document !== "undefined") {
        overlayOpenerRef.current = opener ?? captureFocusOrigin()
      }
      host.toggle()
    }, [setOpen])

    React.useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (
          // 大寫鎖定時送來的是大寫 B;加 Shift 是別的快捷鍵,不接(同 DataTable 的 Ctrl+A)
          event.key.toLowerCase() === SIDEBAR_KEYBOARD_SHORTCUT &&
          !event.shiftKey &&
          (event.metaKey || event.ctrlKey)
        ) {
          // 2026-07-05 D4 修:全域攔截加三道 guard——
          // (1) defaultPrevented:app 層 editor 已處理同快捷鍵時不 double-fire;
          // (2) IME 組字中不攔(組字期間 key 事件不代表使用者意圖;判準 lib/ime-composition.ts,2026-09-30 補 keyCode 229);
          // (3) 可編輯 target:input / textarea / contentEditable 內 Cmd/Ctrl+B 常是粗體等編輯指令,快捷鍵讓位。
          //     這一道是本 DS 自己的理由(編輯語意優先),不是對齊外部產品;規則住 sidebar.spec.md「快捷鍵不衝突」。
          if (event.defaultPrevented || isImeComposing(event)) return
          const target = event.target
          if (
            target instanceof HTMLElement &&
            target.closest(
              'input, textarea, [contenteditable]:not([contenteditable="false"])'
            )
          ) {
            return
          }
          // (4) 不可收合(`collapsible="none"`):沒有東西可切,快捷鍵不攔、不 preventDefault —— 讓給同頁其他側欄或瀏覽器(2026-11-26 C13)。
          if (collapsibleRef.current === "none") return
          // (4b) 沒有任何 <Sidebar> 登記:Provider 只給對話框左導覽的列 context(overlay-surface.spec.md「左導覽 + 右內容」;BL-002),沒有側欄可切 ——
          //      同 (4) 不攔。修前照攔照寫 cookie:左導覽放在 modal 對話框裡,在裡面按 ⌘B 會寫掉 app 側欄的收合紀錄(C13 同族)。
          if (collapsibleRef.current === null) return
          // (5) 被 modal 浮層擋在背景(判斷與 AppShell ⌘. 共用,../AppShell/modal-background.ts):
          //     使用者在浮層裡按的 ⌘B 不是要切背景頁的側欄。修前頁面的 Provider 比浮層裡的先註冊監聽,在對話框裡按 ⌘B
          //     切到背景頁側欄、寫了 cookie(2026-11-26 產品 canary 回報 C13)。例外:浮層就是本 Provider 自己的 Menu 浮層
          //     (id = menuId)—— 在 Menu 浮層裡按 ⌘B 收回它是既有行為(app-shell.spec.md「版面規則」§9)。
          if (
            isBehindModal(wrapperRef.current) &&
            !(target instanceof Element && target.closest(`[id="${menuId}"]`))
          ) {
            return
          }
          event.preventDefault()
          toggleSidebar()
        }
      }
      window.addEventListener("keydown", handleKeyDown)
      return () => window.removeEventListener("keydown", handleKeyDown)
    }, [toggleSidebar, menuId])

    // code-quality-allow: long-function — SidebarProvider 內 dual-state(open + activeId)+ 版面接口 + handler refs + useMemo context 集中一處;拆 sub-fn 會打斷 useMemo dep stability + Context provider 順序。當前 < cap 200。Script naive heuristic 把 `const state = ?` 三元當 fn 起點誤報。
    // 畫面上的 Menu:在 AppShell 裡跟版面(展開的 Menu 佔版面才是 expanded);單獨使用時 = 開關紀錄
    const display: PanelDisplay = hostDisplay ?? (open ? "side-by-side" : "closed")
    const state = display === "side-by-side" ? "expanded" : "collapsed"

    const contextValue = React.useMemo<SidebarContextProps>(
      () => ({
        state,
        open,
        setOpen,
        toggleSidebar,
        size,
        activeId,
        setActiveId,
      }),
      [state, open, setOpen, toggleSidebar, size, activeId, setActiveId]
    )
    const internals = React.useMemo<SidebarInternals>(
      () => ({ setHost, overlayOpenerRef, menuId, display, groupOpen, setGroupOpen, setCollapsible }),
      [setHost, menuId, display, groupOpen, setGroupOpen, setCollapsible]
    )

    // 不在此處包 TooltipProvider——原版預設 delayDuration=0,會覆蓋
    // 應用層的 delay 設定,造成 sidebar 內部 tooltip 行為跟其他地方不一致。
    // TooltipProvider 應由應用層(Storybook preview.tsx、app root)統一設定。
    // RowSizeProvider 讓整個 sidebar 子樹的 <ItemIcon> / <ItemAvatar> 都能 auto-size,
    // asChild consumer 不需要再手動查 ICON_SIZE / AVATAR_SIZE。
    //
    // ── 全域 prefix 對齊(預設關閉,explicit opt-in)──
    // false(預設):school A,各 menu 自然 prefix 寬度,跨 menu 不對齊
    // true:opt-in CSS `:has()` auto-detect,混用時套用、不混用零成本(school B)
    const slotStyle = getUniformPrefixSlotStyle(size)
    const slotValue = slotStyle["--item-prefix-slot" as keyof typeof slotStyle]
    // 2026-05-22 Approach 9 — per-row prefix size mirror(JS const → CSS var):
    //   `--item-icon-size`    ← ICON_SIZE[size]         (sm/md=16, lg=20)
    //   `--item-avatar-size`  ← AVATAR_SIZE.inline[size] (sm=20, md/lg=24)
    // 供 SidebarMenuButton collapsed pl 公式消費,讓所有 prefix 中心(icon/avatar)鎖回
    // rail center = --sidebar-width-icon/2(per user mental model:rail anchor =
    // GlobalHeader toggle geometry,sidebar 收合所有元素 cx 對齊此 rail center)。
    //
    // 2026-11-13 細列寬的圖示欄(元件內變數,不是 token;sidebar.spec.md「尺寸規範」):
    //   `--sidebar-rail-icon-slot` ← ICON_SIZE[size] —— 細列寬 = 2 × loose + 這個 size 畫出來的圖示寬,
    //   隨密度(loose)與 size(圖示)各自變;公式住 sidebar.css「衍生值」段,在這個外層(data-sidebar="wrapper")上重算。
    //   寫 ICON_SIZE[size] 而不是 var(--item-icon-size):開了 uniformPrefix 且圖示與頭像混用時,下方 class 會把
    //   --item-icon-size 改成前綴欄寬(sm 20、md / lg 24),細列寬不跟著它變(那是既有行為,item-anatomy.spec.md 的收合置中公式)。
    //   2026-05-26 到這次之前圖示欄誤跟密度走(舊名 --sidebar-menu-icon-size),size 與密度不同檔時圖示收合前後差 2px。
    const wrapperStyle = React.useMemo<React.CSSProperties>(
      () =>
        ({
          "--item-icon-size": `${ICON_SIZE[size]}px`,
          "--item-avatar-size": `${AVATAR_SIZE.inline[size]}px`,
          "--sidebar-rail-icon-slot": `${ICON_SIZE[size]}px`,
          // --item-mixed-prefix-slot:item-anatomy 規格寫的合約變數,用 pattern 開頭(token-system.spec.md「命名」;2026-11-15 前叫 --mixed-prefix-slot,稽核 P20)
          ...(uniformPrefix ? { "--item-mixed-prefix-slot": slotValue } : {}),
          ...style,
        } as React.CSSProperties),
      [size, uniformPrefix, slotValue, style]
    )

    return (
      <SidebarContext.Provider value={contextValue}>
       <SidebarInternalsContext.Provider value={internals}>
        <RowSizeProvider value={size}>
          <div
            // 樣式檔靠這個屬性在外層重算收合細列寬(sidebar.css「衍生值」段);放在 {...props} 之前,寫法同其他部位的 data-sidebar="<部位>"
            data-sidebar="wrapper"
            style={wrapperStyle}
            className={cn(
              "group/sidebar-wrapper flex min-h-svh w-full",
              // CSS :has() 偵測 — 只在 uniformPrefix=true(opt-in,預設 false;見 sidebar.spec.md「Sidebar 全域 prefix 對齊」)時掛。
              // 偵測與套用都只看 sidebar 自己的導覽列(data-sidebar="menu-button"):選單列裡同時有圖示與頭像前綴,
              // 才把固定槽寫到每一顆選單列上;同一個外層裡的 TreeView(自己的列幾何,tree-view.spec.md「Indent」)與主內容區
              // 不偵測也不繼承(BL-616:舊寫法把 --item-prefix-slot 寫在這個外層,整棵子樹的 ItemPrefix 都被撐到槽寬,
              // 樹的箭頭→圖示 16、圖示→名字 12,規格 8 / 8)。
              // 同時把 --item-icon-size 改成槽寬,寫在選單列自己身上(蓋得過外層 inline 繼承下來的值,不需要 important),
              // 讓 collapsed pl 公式知道「ItemPrefix wrapper 被撐到 24,effective prefix width = 24 非 16」。
              uniformPrefix &&
                "has-[[data-sidebar=menu-button]_[data-prefix-type=icon]]:has-[[data-sidebar=menu-button]_[data-prefix-type=avatar]]:[&_[data-sidebar=menu-button]]:[--item-prefix-slot:var(--item-mixed-prefix-slot)] has-[[data-sidebar=menu-button]_[data-prefix-type=icon]]:has-[[data-sidebar=menu-button]_[data-prefix-type=avatar]]:[&_[data-sidebar=menu-button]]:[--item-icon-size:var(--item-mixed-prefix-slot)]",
              className
            )}
            ref={setWrapperRef}
            {...props}
          >
            {children}
          </div>
        </RowSizeProvider>
       </SidebarInternalsContext.Provider>
      </SidebarContext.Provider>
    )
  }
)
SidebarProvider.displayName = "SidebarProvider"

// ── Sidebar container ──────────────────────────────────────────────────────

/** 一次調整 Menu 寬度的鍵盤步距(與 AgentPanel / Right panel 同一個值;resize-handle 預設)。 */
const SIDEBAR_RESIZE_KEY_STEP = 16

type SidebarProps = React.ComponentProps<"div"> & {
  side?: "left" | "right"
  /** `offcanvas` 收起整個不見 / `icon` 收成細列 / `none` 不可收(不能用在 AppShell 的 Menu,app-shell.spec.md「版面規則」§12)。 */
  collapsible?: "offcanvas" | "icon" | "none"
  /**
   * Viewport top inset(2026-05-20 ship per AppShell `primary-header` unblock)。**只對不在 AppShell 裡的 Sidebar 有作用**:
   * 預設 undefined = sidebar 黏在 viewport top、最高 `100svh`;給值(eg. `'var(--chrome-header-height)'`)時從該值起算、最高扣掉它,
   * 讓頁面自己的 global header 不被蓋住。在 AppShell 裡 Menu 是版面列的一員,高度由版面列給(primary-header 時自然在 globalHeader 下方),
   * 這個 prop 不再需要(傳了也不影響);Menu 浮層一律從視窗頂端起、蓋住 globalHeader(「版面規則」§9)。
   */
  viewportInsetTop?: string
  /** 在 AppShell 裡:目前 Menu 的內容類型(同一類型共用寬度設定與紀錄,「版面規則」§1)。省略 = `'default'`。 */
  contentType?: string
  /**
   * 在 AppShell 裡:這種內容類型的最小 / 初始 / 最大寬(px)。**Menu 的最大寬 DS 沒有既有值,產品必給**(「版面規則」§1);
   * 沒給時開發階段警告,並用 DS 預設最小寬 240(AppShell 的常數)/ `--sidebar-width` / 最大 = 初始(不能拖寬)。不在 AppShell 裡時不用(單獨使用不拖寬)。
   */
  widthRange?: PanelWidthRange
  /** 在 AppShell 裡:產品自存的寬度紀錄(重新整理後還原;只在這種內容類型還沒有紀錄時使用)。 */
  defaultWidth?: number
  /** 在 AppShell 裡:一次調整寬度結束時的新紀錄(拖曳放開且有位移、鍵盤每按一下;只點一下不發)。 */
  onWidthCommit?: (width: number) => void
  /**
   * 版面上那一份 Menu 的底色(任何 CSS 顏色值,例 `"var(--acme-nav-bg)"`)。省略 = `--surface`(畫面與深色模式都不變)。
   * Menu 浮層不吃這個值,一律是遮蓋型浮層的不透明 `--surface-raised`(app-shell.spec.md「版面規則」§9「底色」)。
   * 深色模式的值、換深色底後字的對比,由產品負責;選單列的滑過 / 選中底色與字色不變。規則:sidebar.spec.md「底色(`backgroundColor`)」。
   */
  backgroundColor?: string
}

const Sidebar = React.forwardRef<HTMLDivElement, SidebarProps>(
  (
    {
      side = "left",
      collapsible = "offcanvas",
      viewportInsetTop,
      contentType = "default",
      widthRange,
      defaultWidth,
      onWidthCommit,
      backgroundColor,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const sidebar = useSidebar()
    const internals = React.useContext(SidebarInternalsContext)
    const registry = useAppShellRegistry()
    const { t } = useI18n()
    const inShell = !!registry

    // 開發階段警告(掛上或條件改變時一次,不是每次 render)
    const missingRange = !widthRange
    useDevEffect(() => {
      if (process.env.NODE_ENV === 'production' || !inShell) return
      if (collapsible === "none") {
        dsDevWarn('sidebar/collapsible-none-in-app-shell', '[Sidebar] AppShell 的 Menu 不能用 collapsible="none" —— AppShell 的面板皆可開關(app-shell.spec.md「版面規則」§12)。')
      }
      if (missingRange) {
        dsDevWarn('sidebar/width-range-missing-in-app-shell', "[Sidebar] AppShell 的 Menu 需要 widthRange(最小 / 初始 / 最大);Menu 的最大寬 DS 沒有既有值,產品必給(app-shell.spec.md「版面規則」§1)。")
      }
    }, [inShell, collapsible, missingRange])

    // ── 在 AppShell 裡:登記寬度設定、開關、細列;拿回此刻的顯示方式與寬度 ──
    const range = widthRange ?? registry?.menuDefaultRange
    const panel = useAppShellPanel("menu", inShell && range ? { contentType, widthRange: range, defaultWidth } : null, { onWidthCommit })
    useAppShellPanelOpen("menu", sidebar.open, sidebar.setOpen)
    React.useLayoutEffect(() => registry?.registerMenuRail(collapsible === "icon"), [registry, collapsible])
    // 把「能不能收合」登記回 Provider:`none` 時 ⌘B 不攔、開關不寫 cookie(SidebarInternals.setCollapsible)
    const setCollapsible = internals?.setCollapsible
    React.useLayoutEffect(() => {
      if (!setCollapsible) return
      setCollapsible(collapsible)
      return () => setCollapsible(null)
    }, [setCollapsible, collapsible])
    const display = panel?.display
    const setHost = internals?.setHost
    React.useLayoutEffect(() => {
      if (!setHost || !registry || !display) return
      setHost({ toggle: registry.toggleMenu, display })
    }, [setHost, registry, display])
    React.useLayoutEffect(() => {
      if (!setHost || !registry) return
      return () => setHost(null)
    }, [setHost, registry])

    // 底色參數(sidebar.spec.md「底色(`backgroundColor`)」):只給版面上那一份 —— 這裡與下方 SidebarInner;Menu 浮層(SidebarOverlay)不收。
    // 省略時不寫 inline,沿用 class 的 bg-surface(畫面與深色模式不變)。
    const surfaceStyle: React.CSSProperties | undefined = backgroundColor ? { backgroundColor } : undefined

    // 寬度過渡只給「掛上之後」的寬度改變(BL-145,2026-12-01):第一次定寬那幾格不過渡。AppShell 在 layout effect 量版面寬、登記面板時
    // 讀了版面,寬度的「改變前樣式」被定在掛上那一刻的寬(例:細列 48),接著同一個工作就定成展開寬 —— 有過渡就從 48 滑到 240
    // (修前實測主側欄佈局約 90ms 滑開;sidebar.spec.md「Sidebar 是持續存在的 chrome」不讓載入時整個 shell 改形)。
    // 掛上後第一個畫面畫完才掛過渡(兩個影格:第一個影格的樣式計算以定好的寬為「改變前樣式」);之後的開關、版面切換照常有過渡。
    // 閘 scripts/gates/static/app-shell-first-mount-width-invariant.mjs
    const [widthMotionArmed, setWidthMotionArmed] = React.useState(false)
    React.useEffect(() => {
      let second = 0
      const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setWidthMotionArmed(true)) })
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(second) }
    }, [])

    // Menu 浮層的節點(收起動畫播完才變回 null):浮層那一份還在,版面上那一份就不把 Dialog / Popover 等浮層畫出去(下方 CoveredCopyProvider)
    const [overlayNode, setOverlayNode] = React.useState<HTMLDivElement | null>(null)

    // 畫面上的 Menu(版面上那一份):在 AppShell 裡跟版面,單獨使用時跟開關紀錄
    const expanded = inShell ? display === "side-by-side" : sidebar.open
    const railCollapsed = !expanded && collapsible === "icon"

    // 收成細列的那一刻,焦點所在的東西跟著藏起來(樹、標題的鈕、列尾動作)→ 交給還看得到的列:同一列、下一列、上一列(鍵盤移除接力),
    // 一列都沒有就交給側欄開關,不掉到頁面。這時瀏覽器還沒把焦點收走,看得到原本在哪
    const railRef = React.useRef<HTMLDivElement>(null)
    React.useLayoutEffect(() => {
      const held = document.activeElement
      const rail = railRef.current
      if (!railCollapsed || !held || !rail?.contains(held) || held.getClientRects().length > 0) return
      const rows = [...rail.querySelectorAll<HTMLElement>('[data-sidebar="menu-button"]:not(:disabled)')].filter((el) => el.getClientRects().length > 0)
      const next = rows.find((el) => held.closest('[data-sidebar="menu-item"]')?.contains(el)) ?? rows.find((el) => held.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ?? rows[rows.length - 1]
      ;(next ?? rail.closest('[data-sidebar="wrapper"]')?.querySelector<HTMLElement>('[data-sidebar="trigger"]'))?.focus({ preventScroll: true })
    }, [railCollapsed])

    if (collapsible === "none") {
      return (
        <div
          className={cn(
            "flex h-full w-[var(--sidebar-width)] flex-col bg-surface text-foreground",
            className
          )}
          ref={ref}
          {...props}
          style={surfaceStyle ? { ...surfaceStyle, ...props.style } : props.style}
        >
          {children}
        </div>
      )
    }

    const flowState: "expanded" | "collapsed" = expanded ? "expanded" : "collapsed"
    const resizable = inShell && expanded && panel?.width !== undefined && !!panel.range
    // 版面上那一份的寬 —— 唯一的判斷式,在 AppShell 裡與單獨使用同一條:展開 = AppShell 給的 px(單獨使用 `--sidebar-width`)/
    // 收成細列 = `--sidebar-width-icon` / offcanvas 收掉 = 0。下方「寬 0 時不可操作」也從這個值導出,不另寫一份條件。
    // 2026-10-14 起單獨使用曾改走 `group-data-[collapsible=…]:!w-…` class,但它寫在帶 `group` 的元素**自己**身上:
    // `group-data-*` 編譯成後代選擇器(`:where(.group)[data-collapsible=…] *`),比不到 group 本身 → 收起後仍 240 寬
    // (2026-10-15 r1b 複驗 F1;sidebar.spec.md「Collapsible」)。機械閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs`。
    // 容器畫不畫分隔線:這一欄看得到寬(展開 / 細列),而且右緣沒有拖寬把手(把手自己畫線)—— 直接問這兩件事(BL-103)
    const drawsEdgeLine = (expanded || railCollapsed) && !resizable
    const flowWidth: React.CSSProperties["width"] = expanded
      ? (inShell ? panel?.width : "var(--sidebar-width)")
      : railCollapsed ? "var(--sidebar-width-icon)" : 0
    // 內容的版面寬,與上方外框寬讀同一個 railCollapsed(sidebar.spec.md「Collapsible」的「收起後的寬」):
    //   - 收成細列(含收合過渡)= 外框此刻的寬,捲動區的內容層也鎖在這個寬(SidebarContent 的 ScrollArea 開 `fillX`)、
    //     列鈕右內距歸零(sidebarMenuButtonVariants 的 「!pr-0」)—— 細列裡放什麼,列鈕的版面都不比看得到的寬。Tooltip / 從列鈕打開的選單錨在**列鈕自己的版面矩形**
    //     (Radix Popper 量觸發元素的 getBoundingClientRect,不扣祖先裁掉的部分;elevation.spec.md「浮層間距」),焦點框與選中底色也畫在那個矩形上。
    //     2026-05-21 起(`1100022c` 提出、`b4934ed0` 內層給展開寬、`5e2b7db4` 外框補 overflow-x-hidden)到 2026-10-27,細列也保持展開寬、
    //     只靠外框裁(修前實測:列鈕版面 240、看得到 47),Tooltip 錨在被裁掉的右緣、離細列 201px,鍵盤焦點框缺右邊
    //     (2026-10-21 user:「我發現 sidebar 變成 icon only的時候，每個sidbar menu item 的tooltip距離 sidebar好遠，你確保你知道我在講的問題是什麼，並查證root cause」)。
    //     收合過渡中內容跟著外框一起縮:圖示由左側固定的 pl 公式定位、中心不跳,字在收起的第一格就 sr-only,不會跑省略號。
    //   - 展開(含展開過渡)與 offcanvas 收掉 = 展開寬,由外框 overflow-x 裁出:字從右側被揭開 / 裁掉,不重排、不跑省略號。
    const innerWidth = railCollapsed
      ? "100%"
      : inShell && expanded && panel?.width !== undefined ? `${panel.width}px` : "var(--sidebar-width)"
    const insetStyle: React.CSSProperties | undefined = !inShell && viewportInsetTop
      ? { top: viewportInsetTop, maxHeight: `calc(100svh - ${viewportInsetTop})` }
      : undefined
    const overlayOpen = inShell && display === "overlay"
    const menuId = internals?.menuId
    // 版面上那一份寬 0(offcanvas 收掉 —— 關閉、暫藏或浮層開著時被蓋住的那一份)→ 裡面的選單項看不到,不得留在 Tab 順序與無障礙樹裡
    // (WCAG 2.4.3 / 2.4.7;2026-10-14 審查抓到:沒細列時 Menu 暫藏,Tab 第 2、3 站落在寬 0 的 Dashboard / 帳號與設定)。
    // 細列(`icon`)收起時仍看得到圖示,照常可操作;寬度過渡中就先 inert(收起是使用者 / 版面已經決定的事)。
    // 判準 = 上方 flowWidth 本身是 0(M37:不拿「應該已經 0 寬」的另一份條件代替「這一份的寬」)。
    const flowHidden = flowWidth === 0

    return (
      <>
        <div
          ref={ref}
          // 2026-10-14 起在正常排版裡(不再 `position: fixed` + 佔位 div):殼要能水平捲(「版面規則」§8),fixed 的東西不會跟著捲(D:30 清單 #69)。
          className={cn(
            "group peer relative shrink-0 text-foreground",
            // 展開 ↔ 收合的寬度過渡;拖拉中關掉(畫面要跟得上指標)、第一次定寬之前關掉(上方 widthMotionArmed,BL-145)。寬度一律由 style 給(上方 flowWidth)。曲線 = 在畫面上變化的兩頭緩(motion.spec.md「在畫面上變化」,BL-083);200ms 只有側欄讀(本檔兩處),依 token-system.spec.md 判斷流程第 0 題不開 token;只在 motion-safe 底下過渡,減少動態時直接換
            panel?.resizing || !widthMotionArmed ? "transition-none" : "motion-safe:[transition:width_200ms_var(--motion-easing-standard)]"
          )}
          style={flowWidth !== undefined ? { width: flowWidth } : undefined}
          data-state={flowState}
          data-collapsible={flowState === "collapsed" ? collapsible : ""}
          data-side={side}
          data-app-shell-panel={inShell ? "menu" : undefined}
          id={overlayOpen ? undefined : menuId}
        >
          <div
            className={cn(
              // 在 AppShell 裡:高度 = 版面列;單獨使用:撐滿所在的列、最高一個視窗高並黏在視窗內(頁面比視窗長時跟著捲到的位置;或扣 viewportInsetTop)
              inShell ? "h-full" : cn("sticky h-full", !viewportInsetTop && "top-0 max-h-svh"),
              // 展開過渡與 offcanvas 收掉時裁掉內層的展開寬(細列時內層 = 這一層的寬,不再靠裁;見上方 innerWidth);細列右緣分隔線畫在這一層
              "flex w-full overflow-x-hidden",
              // 分隔線只有一個 owner:可拖時由右緣把手的 1px line 擁有(AgentPanel / Right panel 同款),其餘由容器畫 ——
              // 但只在這一欄**看得到寬**(展開或細列)時畫:offcanvas 收掉 = 寬 0,沒有欄就沒有線(BL-103,2026-12-01;修前條件借「可不可拖寬」當代理,
              // 收掉時 resizable = false → 0 寬容器仍畫 1px,與左側 App Bar 的線並排看起來特別粗)
              drawsEdgeLine && "group-data-[side=left]:border-r group-data-[side=left]:border-divider",
              drawsEdgeLine && "group-data-[side=right]:border-l group-data-[side=right]:border-divider",
              className
            )}
            {...props}
            // 放在 {...props} 之後、合併外面的 style(同上方浮層分支):放在前面時外面的 style 會整個取代 viewportInsetTop 的上緣與高度上限
            style={insetStyle ? { ...insetStyle, ...props.style } : props.style}
            {...(flowHidden ? { ...INERT_SPREAD, "aria-hidden": true } : {})}
          >
            {/* SidebarInner:寬 = 上方 innerWidth(細列 = 外層此刻的寬;其餘 = 展開寬、由外層裁)。 */}
            <div
              ref={railRef}
              data-sidebar="sidebar"
              style={{ width: innerWidth, minWidth: innerWidth, ...surfaceStyle }}
              className="flex h-full shrink-0 flex-col bg-surface"
            >
              <SidebarSurfaceContext.Provider value={{ state: flowState, surface: "flow", rail: railCollapsed }}>
                <CoveredCopyProvider covered={inShell ? overlayOpen || overlayNode !== null : null}>{children}</CoveredCopyProvider>
              </SidebarSurfaceContext.Provider>
            </div>
          </div>
          {resizable && panel?.range && panel.width !== undefined && (
            // Menu 右緣拖寬(user 2026-10-14 規格 U:4);範圍 = [最小, 可拉上限](「版面規則」§5)
            <ResizeHandle
              direction="horizontal"
              position="end"
              value={panel.width}
              min={panel.range.min}
              max={panel.range.max}
              step={SIDEBAR_RESIZE_KEY_STEP}
              ariaLabel={t("sidebar", "resizeHandle", "調整選單寬度") /* i18n-allow: DS 預設文案 */}
              ariaControls={menuId}
              onValueChange={panel.onResize}
              onValueCommit={panel.onResizeCommit}
              onDraggingChange={panel.onDraggingChange}
            />
          )}
        </div>
        {inShell && panel && (
          <SidebarOverlay
            contentRef={setOverlayNode}
            open={overlayOpen}
            panel={panel}
            side={side}
            menuId={menuId}
            onDismiss={registry.dismissMenuOverlay}
            openerRef={internals?.overlayOpenerRef}
            portalContainer={registry.portalContainer}
          >
            {children}
          </SidebarOverlay>
        )}
      </>
    )
  }
)
Sidebar.displayName = "Sidebar"

/**
 * Menu 左側浮層(「版面規則」§9;Sheet 承載,z-50)。從版面左緣開始、蓋住細列,寬度照紀錄(與並排共用)、可拖,右側至少留
 * `--layout-space-viewport-inset`(範圍由 AppShell 給);點外面或 Esc = 收回暫藏、開關紀錄仍是開(D:26)。
 * 從視窗頂端起:`primary-header` 時蓋住 globalHeader(consumer 在浮層頂排補品牌 / 帳號,app-shell.spec.md 兩條「浮層精修」)。
 */
function SidebarOverlay({
  contentRef,
  open,
  panel,
  side,
  menuId,
  onDismiss,
  openerRef,
  portalContainer,
  children,
}: {
  /** 浮層的節點掛上 / 卸下(含收起動畫播完)時回報,`<Sidebar>` 據此判斷浮層那一份還在不在 */
  contentRef: (node: HTMLDivElement | null) => void
  open: boolean
  panel: NonNullable<ReturnType<typeof useAppShellPanel>>
  side: "left" | "right"
  menuId: string | undefined
  onDismiss: () => void
  openerRef: React.MutableRefObject<HTMLElement | null> | undefined
  /** `<AppShell portalContainer>`(AppShell 不撐滿視窗時,浮層與遮罩以那個容器為準;省略 = document.body) */
  portalContainer: HTMLElement | null | undefined
  children: React.ReactNode
}) {
  // 收起動畫期間寬度還要在(此刻的 panel.width 已是 undefined)
  const lastWidthRef = React.useRef<number | undefined>(undefined)
  if (open && panel.width !== undefined) lastWidthRef.current = panel.width
  const width = open ? panel.width : lastWidthRef.current
  // 讀屏文字預設中文、經 <I18nProvider labels={{ sidebar: { … } }}> 可換字(lib/i18n/README.md「Fallback chain」;F1 甲「預設語言是中文」)
  const { t } = useI18n()
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onDismiss() }}>
      <SheetContent
        ref={contentRef}
        id={open ? menuId : undefined}
        data-sidebar="sidebar"
        data-app-shell-panel="menu"
        data-menu-overlay=""
        portalContainer={portalContainer}
        // 關閉後焦點還給開啟浮層的元素(SidebarTrigger 不是 Radix SheetTrigger → Radix 沒有東西可還);
        // 還法全 DS 一支(lib/overlay-focus-return.ts:沒有觸發點 + modal,指標關閉不畫鍵盤框、焦點已被接走不搶)
        onCloseAutoFocus={(event) => {
          const opener = openerRef?.current ?? null
          if (openerRef) openerRef.current = null
          returnFocusToOpener(event, opener, { noTrigger: true, modal: true })
        }}
        // 只有標題沒有描述(見下方 SheetTitle):照 Radix 的寫法明示 aria-describedby={undefined}
        aria-describedby={undefined}
        // overflow-visible:右緣把手 7px 命中區有 3px 在浮層外側,不得被裁(resize-handle.spec.md「命中區」);內容的裁切交給內層
        // border-r-0:分隔線由把手的 1px line 擁有(並排同款)
        // 底色不覆寫:沿用 Sheet 的遮蓋型浮層底色 `bg-surface-raised`(sheet.tsx sheetVariants)。2026-10-14 前寫 `bg-surface` 蓋掉它 ——
        // `--surface` 是非遮蓋型容器色(semantic.css),深色模式半透明,浮層底下的頁首與表格整片透出(2026-10-15 r1b 複驗 F2;AI agent 浮層同一條,agent-panel.tsx)。
        // @focus-suppress E — E 浮層程式落點;承擔者:Sheet 殼,開啟時沒有 body 標記 → 程式聚焦落在殼上(sheet.tsx handleSheetOpenAutoFocus);殼本身不可操作,選單項各自畫框(FileViewer 殼前例)
        className="max-w-none overflow-visible border-r-0 p-0 text-foreground outline-none [&>button]:hidden"
        style={width !== undefined ? { width } : undefined}
        side={side}
      >
        {/* 無障礙名稱只給讀屏器(Radix 要求 Sheet 有 Title;沒有描述 → SheetContent 傳 aria-describedby={undefined},同 agent-panel 展示的任務對話框)。
            不包 SheetHeader:它內建「關閉」×,包在 sr-only 裡只是被裁小、仍在 Tab 順序 —— 2026-10-14 前浮層第一個 Tab 停在看不見的「關閉」、
            還在 Dashboard 上浮出「關閉」提示(2026-10-15 r1b 複驗 N2;WCAG 2.4.3 / 2.4.7)。收回用 Esc、點浮層外或 ⌘B(app-shell.spec.md「版面規則」§9)。
            名稱用中文「選單」(同一元件的把手「調整選單寬度」;N4,AGENTS.md「命名與語言一致性」)。 */}
        <SheetTitle className="sr-only">{t("sidebar", "overlayTitle", "選單") /* i18n-allow: DS 預設文案 */}</SheetTitle>
        <div className="flex h-full w-full flex-col overflow-hidden">
          <SidebarSurfaceContext.Provider value={{ state: "expanded", surface: "overlay" }}>
            {children}
          </SidebarSurfaceContext.Provider>
        </div>
        {open && panel.range && panel.width !== undefined && (
          // 浮層也可以拖曳調寬(U:55);範圍 = 最小 ~ min(最大, 版面寬 − 48)(U:56-59);放不下最小寬時只剩一個值、拖不動
          <ResizeHandle
            direction="horizontal"
            position="end"
            value={panel.width}
            min={panel.range.min}
            max={panel.range.max}
            step={SIDEBAR_RESIZE_KEY_STEP}
            ariaLabel={t("sidebar", "resizeHandle", "調整選單寬度") /* i18n-allow: DS 預設文案 */}
            ariaControls={menuId}
            onValueChange={panel.onResize}
            onValueCommit={panel.onResizeCommit}
            onDraggingChange={panel.onDraggingChange}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

// ── Trigger / Rail / Input ─────────────────────────────────────────────────

// SidebarTrigger — 用 Button 原生的 size="sm" iconOnly,
// 高度自動跟 density 走(field-height-sm @ md=28 / lg=32)
// 不 override size,避免 density 切換時 trigger 不變
const SidebarTrigger = React.forwardRef<
  React.ElementRef<typeof Button>,
  React.ComponentProps<typeof Button>
>(({ className, onClick, ...props }, ref) => {
  const { toggleSidebar, open } = useSidebar()
  const internals = React.useContext(SidebarInternalsContext)
  const { t } = useI18n()
  // aria-expanded 跟**畫面**:展開的 Menu 此刻看得到(並排 / 浮層)= true;暫藏、關閉 = false(app-shell.spec.md「版面規則」§10;
  // 內容看得到 → true、藏起來 → false)。2026-10-14 前沒有 aria-expanded(D:30 清單 N15)。
  const display = internals?.display ?? (open ? "side-by-side" : "closed")

  return (
    <Button
      ref={ref}
      data-sidebar="trigger"
      variant="text"
      size="sm"
      iconOnly
      startIcon={PanelLeft}
      aria-label={t("sidebar", "trigger", "切換側邊欄") /* i18n-allow: DS default;consumer 經 {...props} override,全站換字經 I18nProvider sidebar.trigger */}
      aria-expanded={display === "side-by-side" || display === "overlay"}
      aria-controls={internals?.menuId}
      className={className}
      onClick={(event) => {
        const opener = event.currentTarget
        onClick?.(event)
        toggleSidebar(opener)
      }}
      {...props}
    />
  )
})
SidebarTrigger.displayName = "SidebarTrigger"

// SidebarInput — 用 Input 元件原生高度(跟 density 自動走),不 override;寬度照 Input 的寬度參數(預設 fill = 撐滿側欄,field-controls.spec.md「寬度軸(width: fill / hug)」),
// 不另用 className 寫 w-full(BL-735:修前的 w-full 與預設 fill 同一個 class,沒有作用)
const SidebarInput = React.forwardRef<
  React.ElementRef<typeof Input>,
  React.ComponentProps<typeof Input>
>(({ className, ...props }, ref) => {
  return (
    <Input
      ref={ref}
      data-sidebar="input"
      className={className}
      {...props}
    />
  )
})
SidebarInput.displayName = "SidebarInput"

// ── Shell regions ──────────────────────────────────────────────────────────

// SidebarHeader(固定高度 chrome slot)vs SidebarFooter(content-based):
//   - SidebarHeader:固定高度 `var(--chrome-header-height)`(md=48 / lg=56,density-responsive),
//     跨元件 chrome header 共享同一個 token,自動跟主內容 page header 對齊
//   - SidebarFooter:高度由內容決定(`shrink-0 py-2 border-t`,不消費 chrome-header-height、
//     無自身固定高度),見下方 SidebarFooter 定義的 docblock + spec「Chrome 內容的約束」段
//   - 水平 padding 用 loose token(跟 items 的 px 對齊)
//   - 邊框是結構邊界(分隔 fixed/scroll 區),full-width 不內縮
//
// 為什麼 Header density-responsive:chrome 裡放的 button 綁定 field-height token,
// 會隨 density 變大。Chrome 如果不跟著放大,lg density 下 padding 會被擠壓。
const SidebarHeader = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & { tabsSlot?: React.ReactNode }
>(({ className, tabsSlot, ...props }, ref) => {
  return (
    // 2026-05-21 v9 — restore main behavior(per user「不應該調整原本的樣式,只有說收起來的時候
    // 要調整 header logo 的位置使其與其下 icon 水平置中」):
    //   - Expanded mode:ChromeHeader default `px-loose`(16px L+R),avatar 跟 menu icon 對齊
    //   - Collapsed mode:靠左,左內距 = 下方 v14 公式 `(sidebar-width-icon − avatar)/2`、右內距 0;WorkspaceBrand text
    //     已 `group-data-[collapsible=icon]:hidden`,collapsed 只剩 avatar 24px,avatar 中心落在細列中線 = menu icon 中心 ✓
    //     (2026-12-12 前這裡寫「內距歸零、內容置中」,是 v9 的做法;v14 起改公式靠左,註解沒跟著改,稽核 L-35)
    // v7 leadingRail / v8 「-ml-1」 surgical 全撤回。
    <ChromeHeader
      ref={ref}
      tabsSlot={tabsSlot}
      // 側欄標頭不當整頁的 banner(header-canonical.spec.md「7. Element contract」:只有頁頂那一條可以是 banner;2026-12-12 前它在 body 層、
      // 被瀏覽器當成第二個 banner,稽核 M-01)。元素仍是 <header>;consumer 明寫 role 時以它為準(下方 {...props})
      role="none"
      data-sidebar="header"
      className={cn(
        // 2026-05-21 v14 — rail-derived collapsed padding,full SSOT cascade(原註解把這句標成 user 的話,查無逐字原話、只能當轉述:
        // avatar 尺寸、menu item padding、menu icon 尺寸任一變動都要正確連動 —— 它最早出現在 commit 96995f6d 的這段註解,
        // 該 commit 訊息列的 5 句 user 原話、同 commit 的規格與待辦帳本都沒有這一句,2026-11-13 查;+ codex Layer B 比稿共識):
        //
        // 公式 derivation(rail-centered geometric identity):
        //   avatar.cx = pl + avatar/2 = (sidebar-width-icon - avatar)/2 + avatar/2 = sidebar-width-icon/2
        //   menu icon.cx = loose + icon-size/2
        //   sidebar-width-icon = 2*loose + icon-size  →  sidebar-width-icon/2 = loose + icon-size/2 ✓
        //
        // → 任何 avatar / loose / icon-size 改值,公式自動對齊 menu icon 中心(rail 幾何恆等)。
        //
        // SSOT 連動鏈:
        //   --layout-space-loose (density token) ─┐
        //   --sidebar-rail-icon-slot              ├→ --sidebar-width-icon (calc;sidebar.css「衍生值」段,每個換密度的元素與 SidebarProvider 外層上重算)
        //   (元件內變數 = ICON_SIZE[size],        └→ 公式自動跟 ✓
        //    SidebarProvider 外層設;2026-11-13 前是跟密度走的 --sidebar-menu-icon-size)
        //   --chrome-header-avatar-size (header-canonical.css local token):公式 var 引用,
        //                                JS 端透過 WorkspaceBrand RowSizeProvider value="md"
        //                                + AVATAR_SIZE.inline.md spec-coupled 共識 sync。
        //
        // Collapsed pl 幾何值(rail-centered,--sidebar-width-icon = 2*loose + 這個 size 畫出來的圖示寬;avatar-size = 24 不分密度):
        //   size sm / md:標準密度 (48-24)/2 = 12  ·  寬鬆密度 (64-24)/2 = 20
        //   size lg:     標準密度 (52-24)/2 = 14  ·  寬鬆密度 (68-24)/2 = 22
        // 註:已撤回的 v13 `loose-4` 近似在寬鬆密度給 20、標準密度給 12 —— size sm / md 時與現在的幾何值恰好相同,size lg 時不同;
        //     v14 以 SSOT chain 公式取代該近似。
        "group-data-[collapsible=icon]:!pl-[calc((var(--sidebar-width-icon)-var(--chrome-header-avatar-size))/2)]",
        "group-data-[collapsible=icon]:!pr-0",
        "motion-safe:[transition:padding_200ms_var(--motion-easing-standard)]", // 與側欄寬度同一段過渡(上方 Sidebar 那一處的註解)
        className
      )}
      {...props}
    />
  )
})
SidebarHeader.displayName = "SidebarHeader"

// SidebarFooter — pinned 在 sidebar 底部的 menu group 容器,不是固定高度 chrome slot。
// 行為跟 SidebarGroup 類似(flex flex-col py-2),但永遠靠底(shrink-0)且有 border-t 分隔。
// Consumer 放 SidebarMenu + SidebarMenuButton,高度由內容決定(1~N 個 items)。
// 典型內容:user menu、settings、help、logout 等底部選項群組。
const SidebarFooter = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-sidebar="footer"
      className={cn(
        "flex shrink-0 flex-col py-2 border-t border-divider",
        className
      )}
      {...props}
    />
  )
})
SidebarFooter.displayName = "SidebarFooter"

const SidebarSeparator = React.forwardRef<
  React.ElementRef<typeof Separator>,
  React.ComponentProps<typeof Separator>
>(({ className, ...props }, ref) => {
  // 預設對齊 loose token:分隔兩個 scrollable group 時,跟 item 內容對齊。
  // 分隔 fixed 元件(Header/Footer 與 Content)時,consumer 可傳 className 覆寫成 mx-0。
  return (
    <Separator
      ref={ref}
      data-sidebar="separator"
      className={cn(
        "mx-[var(--layout-space-loose)] w-auto bg-divider",
        className
      )}
      {...props}
    />
  )
})
SidebarSeparator.displayName = "SidebarSeparator"

const SidebarContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-sidebar="content"
      // SidebarContent 用 ScrollArea 處理長列表 scroll——跨 OS 一致不吃寬度(macOS
      // overlay vs Windows/Linux always-visible 差異見 scroll-area.tsx 註解)。
      // 呼吸空間和分隔線由 SidebarGroup 自己處理(對齊 MenuGroup 的 py-2 + [&+&]:border-t)。
      // `fillX`:SidebarContent 只會垂直捲,內容層照 ScrollArea 垂直捲動的做法鎖在捲動區寬(`../ScrollArea/scroll-area.spec.md`
      // 「Radix Viewport `display:table` 陷阱 + `fillX`」)。不開時 Radix 的內容層是 `display: table`,細列裡任何比細列寬的子元素
      // (例:`SidebarMenuSkeleton` 最小寬 = 兩側 loose + 圖示 + gap,標準密度 56;`SidebarInput` 裡原生 input 的最小寬)都會把它撐開,
      // 所有列鈕跟著變寬 → Tooltip 離細列不是 8px、焦點框右邊被裁。列鈕自己的內距由 sidebarMenuButtonVariants 的 「!pr-0」 管。
      // 收成細列時捲動區寬 = 細列寬(見 Sidebar 的 innerWidth):內容比視窗高時,指標在細列上(含用滾輪捲動)照 ScrollArea 通則浮出直捲軸,
      // 只用鍵盤捲動時不出捲軸、聚焦項自己捲進視野(Radix `type="hover"` 只聽 pointerenter / pointerleave;`../ScrollArea/scroll-area.spec.md`
      // 「為什麼需要 ScrollArea」);捲軸貼細列右緣、不蓋到圖示與頭像。細列的捲軸軌道不接指標、只有滑塊接 —— 列鈕被捲軸蓋到的那段照樣點得到、會變色、會開 Tooltip
      // (2026-10-28 user 選「只在側欄細列讓軌道不接收滑鼠」,回覆原文「乙：只在側欄細列讓軌道不接收滑鼠。照這樣」;展開時與全 DS 其他捲動區照 ScrollArea 通則,點軌道跳頁)
      // (`scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 量 R5–R7)。
      // 2026-04-22(`76ef90ee`)這裡寫的是相反的「icon-collapsed 時不會露出 scroll chrome」;2026-05-21 起內層保持展開寬,捲軸其實一直在、只是畫在被裁掉的右緣。
      // 2026-10-21 user 回 E3(確認頁備註,UTC 09:23):「ds規定本來就應該盡量讓使用者在各種情況下都能看完完整內容吧？如果不出現捲軸要如何看完完整內容？？？」→ 細列也出捲軸。
      // 捲動區本身不當 Tab 停靠點(viewportTabIndex={-1};待辦總帳 B9,依 `../ScrollArea/scroll-area.spec.md`「A11y 預設」的「內容已有自帶 focusable + 鍵盤處理的元素」時傳 -1):內容是一串串自帶方向鍵的 SidebarMenu,焦點落進任何一項都會把它捲進視野;先前 Tab 第一站是這個捲動區(「混合內容」實測第 1 站),停在上面按 ↓ 焦點不動。
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      <ScrollArea
        fillX
        viewportTabIndex={-1}
        className={cn(
          "flex-1",
          // 細列:捲軸軌道(Radix ScrollAreaScrollbar,`data-orientation="vertical"`,Root 的直接子層)不接指標,滑塊(它的直接子層)照常接 → 拖曳照常(事件冒泡到捲軸上的 Radix 處理)、滾輪落到底下的列鈕再捲動區
          "group-data-[collapsible=icon]:[&>[data-orientation=vertical]]:pointer-events-none group-data-[collapsible=icon]:[&>[data-orientation=vertical]>*]:pointer-events-auto",
          // 直捲軸疊在右緣「調整選單寬度」把手之上(把手 `z-1`,resize-handle.tsx):把手命中帶內側 3px + 線那 1px 落在捲軸上,
          // 重疊那段由捲軸收、滑塊整條拖得到;把手在捲軸出現那段只剩外側 3px,捲軸收起或沒捲軸的高度照舊 7px
          // (`ds-canonical/references/hit-area-canonical.md`「例外的四個條件」第 4 條與「不得蓋住別人的把手」;
          // `../../patterns/resize-handle/resize-handle.spec.md`「命中區」;閘 `scripts/gates/browser/sidebar-handle-scrollbar-hit-invariant.mjs`)
          "[&>[data-orientation=vertical]]:z-[2]"
        )}
      >
        <div className="flex flex-col">{children}</div>
      </ScrollArea>
    </div>
  )
})
SidebarContent.displayName = "SidebarContent"

// ── Group ──────────────────────────────────────────────────────────────────

// SidebarGroupContext——讓 `SidebarGroupLabel` 和 `SidebarGroupContent` 知道當前
// 所在的 group 是否 collapsible,以自動切換渲染模式(label 尾端 chevron button 變
// `Collapsible.Trigger`、content 變 `Collapsible.Content`;label 本身維持
// `role="presentation"` div,不升格為 button)。沒有 context 就是舊行為(plain div)。
// `actionSlot`:SidebarGroupLabel 列尾槽裡的掛載點,SidebarGroupAction 渲染進那裡(見 SidebarGroupAction)。
type SidebarGroupContextValue = {
  collapsible: boolean
  actionSlot: HTMLElement | null
  setActionSlot: (el: HTMLElement | null) => void
}
const SidebarGroupContext = React.createContext<SidebarGroupContextValue | null>(null)

function useSidebarGroup() {
  return React.useContext(SidebarGroupContext)
}

/**
 * SidebarGroup
 *
 * 預設是非互動的 plain group(div)。當 `collapsible` = true 時自動切換成 Radix
 * Collapsible:SidebarGroupLabel 尾端自動渲染 chevron button 作為 `Collapsible.Trigger`
 * (承載 aria-expanded / data-state,依 open state 旋轉),SidebarGroupContent 變 Content;
 * label 本身維持 `role="presentation"` div,不升格為 button。
 *
 * ── API 設計決策 ──
 * 為什麼是 group 層級的 prop 而不是 label 層級?因為「group 是否可收合」是結構層
 * 的決定,影響 group 子 primitive 的渲染模式(label 尾端 chevron 變 trigger button、
 * content 變 animated container)。把 prop 放在 label 上會讓 content 不知道自己該不該被包,
 * 形成跨元件的 prop drilling。放在 group 上用 context 傳遞是 React 的標準做法。
 */
type SidebarGroupProps = React.ComponentProps<"div"> &
  (
    | {
        collapsible?: false
        value?: undefined
        defaultOpen?: undefined
        open?: undefined
        onOpenChange?: undefined
      }
    | {
        /** 群組可收合(label 尾端 chevron 收合 / 展開)。 */
        collapsible: true
        /**
         * 群組的穩定識別(**必填**)。非受控的展開狀態以它為鍵存在 `SidebarProvider`:AppShell 的 Menu 浮層開著時,同一份 Sidebar 內容
         * 畫在版面上與浮層裡兩份,兩份讀同一個值 —— 浮層裡展開的群組,收回、放寬回並排時仍是展開的(sidebar.spec.md「SidebarGroup 收合」)。
         * 同 Radix Accordion.Item 的 `value`(必填)。
         */
        value: string
        defaultOpen?: boolean
        /** 受控的展開狀態(傳了就以它為準,`value` 仍必填)。 */
        open?: boolean
        onOpenChange?: (open: boolean) => void
      }
  )

const SidebarGroup = React.forwardRef<HTMLDivElement, SidebarGroupProps>(({ className, collapsible = false, value, defaultOpen = true, open, onOpenChange, children, ...props }, ref) => {
  const [actionSlot, setActionSlot] = React.useState<HTMLElement | null>(null)
  const contextValue = React.useMemo<SidebarGroupContextValue>(
    () => ({ collapsible, actionSlot, setActionSlot }),
    [collapsible, actionSlot]
  )
  // 非受控的展開狀態:有 Provider 就住在 Provider(以 value 為鍵,兩份共用);沒有(不在 SidebarProvider 裡)才退回自己記
  const internals = React.useContext(SidebarInternalsContext)
  const [localOpen, setLocalOpen] = React.useState(defaultOpen)
  const shared = !!internals && value !== undefined
  const uncontrolledOpen = shared ? (internals.groupOpen[value] ?? defaultOpen) : localOpen
  // 細列上標題與箭頭都藏著,收起的群組在那裡打不開 → 裡面的列一律畫出來(sidebar.spec.md「規則 2」);只改這裡看到的開合,不寫回紀錄、不叫 onOpenChange
  const isOpen = !!React.useContext(SidebarSurfaceContext)?.rail || (open ?? uncontrolledOpen)
  const handleOpenChange = React.useCallback((next: boolean) => {
    if (open === undefined) {
      if (shared) internals.setGroupOpen(value as string, next)
      else setLocalOpen(next)
    }
    onOpenChange?.(next)
  }, [open, shared, internals, value, onOpenChange])

  // 非 collapsible 就是 plain div,舊行為完全不變
  // 邊緣標記 data-layout-region="unbounded"(2026-11-17 A102):群組無框、上下留白由自己的 py-2 給 = unbounded region
  // (layoutSpace.spec.md「region 子分類」例:Sidebar nav;規則 4 第 3 列 → 容器底 0)。py 在群組這一層、不在清單元素上,
  // 量具從 DOM 分不出來(舊閘 NOT_COVERED「Sidebar 標頭 → nav」),所以由元件自己宣告;閘另驗「無框、第一 / 最後一列不貼邊」。
  const baseClass = cn(
    "relative flex w-full min-w-0 flex-col py-2",
    "[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:left-[var(--layout-space-loose)] [&+&]:before:right-[var(--layout-space-loose)] [&+&]:before:h-0 [&+&]:before:border-t [&+&]:before:border-t-transparent [&+&]:before:bg-divider [&+&]:before:content-['']",
    className
  )

  if (!collapsible) {
    return (
      <SidebarGroupContext.Provider value={contextValue}>
        <div ref={ref} data-sidebar="group" data-layout-region="unbounded" className={baseClass} {...props}>
          {children}
        </div>
      </SidebarGroupContext.Provider>
    )
  }

  // Collapsible 模式:Radix Collapsible.Root 當 group container
  return (
    <SidebarGroupContext.Provider value={contextValue}>
      <CollapsiblePrimitive.Root
        ref={ref}
        data-sidebar="group"
        data-layout-region="unbounded"
        open={isOpen}
        onOpenChange={handleOpenChange}
        className={baseClass}
        // icon 模式下照畫;只有樹的那一組由 sidebar.css 整組收(sidebar.spec.md「規則 3」)
        {...(props as React.ComponentProps<typeof CollapsiblePrimitive.Root>)}
      >
        {children}
      </CollapsiblePrimitive.Root>
    </SidebarGroupContext.Provider>
  )
})
SidebarGroup.displayName = "SidebarGroup"

const SidebarGroupContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div">
>(({ className, ...props }, ref) => {
  const group = useSidebarGroup()
  // 內容收起時焦點還在裡面(細列上停在這一組的列,再展開側欄)→ 交給這一組標題的箭頭,不掉到頁面。ref 在元素離開頁面之前就會收到 null,那時還看得到焦點在哪
  const held = React.useRef<HTMLElement | null>(null)
  const contentRef = React.useCallback((node: HTMLDivElement | null) => {
    const was = held.current
    held.current = node
    if (node || !was?.contains(document.activeElement)) return
    const chevron = was.closest('[data-sidebar="group"]')?.querySelector<HTMLElement>('[data-sidebar="group-label"] button[aria-expanded]')
    queueMicrotask(() => { if (document.activeElement === document.body) chevron?.focus({ preventScroll: true }) })
  }, [])
  const collapsibleRef = useComposedRefs(ref, contentRef)
  if (group?.collapsible) {
    return (
      <CollapsiblePrimitive.Content
        // Radix 提供 data-state="open|closed",搭配 animate 做展開/收合動畫
        // (若之後需要,可在這個 div 上加 CSS animation)
        data-sidebar="group-content"
        className={cn("w-full overflow-hidden", className)}
        {...(props as React.ComponentProps<typeof CollapsiblePrimitive.Content>)}
      >
        <div ref={collapsibleRef}>{props.children}</div>
      </CollapsiblePrimitive.Content>
    )
  }
  return (
    <div
      ref={ref}
      data-sidebar="group-content"
      className={cn("w-full", className)}
      {...props}
    />
  )
})
SidebarGroupContent.displayName = "SidebarGroupContent"

// SidebarGroupLabel — 完全對齊 MenuItem header 的視覺 + TreeView 的 sm/md/lg 尺寸:
//   - 跟 SidebarMenuButton 共用 item-layout 公式(同 py 公式、同 text size、同 icon size)
//   - 唯一差異:font-medium + text-fg-muted + pointer-events-none(header 語意)
// 這樣 label 和 items 的 row height 在任何 size 下都完全對齊。
//
// Icon 模式:整列 display:none(不是 -mt + opacity 0,避免脆弱的 margin 計算)
const sidebarGroupLabelVariants = cva(
  [
    // items-start 對齊 item-layout 規則(跟 SidebarMenuButton / TreeItem / MenuItem 一致)
    "flex w-full items-start gap-2",
    "px-[var(--layout-space-loose)]",
    "font-medium text-fg-muted",
    // @focus-suppress N — 不適用(不可操作 → 問題一);承擔者:pointer-events-none 的分組標題,不可操作 → 問題一:不該可聚焦,不用畫
    "cursor-default select-none pointer-events-none outline-none",
    // icon 模式:GroupLabel 純視覺分段 → collapsed 連 SR 一併隱藏是刻意(供名責任在各 menu button 的 sr-only label,2026-07-05 D4 修後與 MenuButton 策略分工)
    "group-data-[collapsible=icon]:hidden",
  ],
  {
    variants: {
      // 消費 ROW_PADDING_BY_SIZE SSOT(跟 SidebarMenuButton / MenuItem / TreeItem 一致)
      size: ROW_PADDING_BY_SIZE,
    },
    defaultVariants: { size: "md" },
  }
)

const SidebarGroupLabel = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    asChild?: boolean
    /** ARIA label for the expand/collapse chevron (only when group is collapsible). 取值順序:本 prop → I18nProvider `sidebar.toggleAriaLabel` → 預設「展開或收合」 */
    toggleAriaLabel?: string
  } & VariantProps<typeof sidebarGroupLabelVariants>
>(({ className, asChild = false, size: sizeProp, children, toggleAriaLabel: toggleAriaLabelProp, ...props }, ref) => {
  const { t } = useI18n()
  const toggleAriaLabel = toggleAriaLabelProp ?? t("sidebar", "toggleAriaLabel", "展開或收合") /* i18n-allow: DS default */
  const { size: contextSize } = useSidebar()
  const size = sizeProp ?? contextSize
  const group = useSidebarGroup()

  // Collapsible group:label 本身仍是 plain header(保留原本語意),
  // chevron 是 suffix slot 裡的 inline action button,用 Radix Collapsible.Trigger asChild
  // 包住 `ItemInlineActionButton`——視覺規格完全對齊 patterns/element-anatomy/inline-action.spec.md(Inline Action SSOT),
  // 跟 SidebarMenuButton 的 suffix inline action 同一套 canonical 實作。
  //
  // **為什麼 chevron 是 inline action 而非整個 label 是 trigger**:
  // 1. 同 sidebar 內的 inline action 視覺必須一致(fg-muted → fg-secondary、hover bg、圓角)
  // 2. 本 DS 是「label 裝飾、chevron 互動」。**Notion 不是**(2026-09-29 出處更正,待辦總帳 N46):
  //    Notion 的側欄說明頁逐字 "Click on the name of a sidebar section — Teamspaces, Shared, or Private — to collapse it"
  //    (https://www.notion.com/help/navigate-with-the-sidebar)—— 點區段名稱就收合;本 DS 沒有跟,理由是第 1 與第 3 點。
  //    2026-09-29 前這裡把 Notion 列在同一邊,是憑印象寫的(M22)。
  // 3. 整個 label 當 trigger 會把 label 升格為 button,跟非 collapsible group 的 label
  //    語意不一致(一個是 div、一個是 button),無障礙與視覺焦點都會跳動
  if (group?.collapsible) {
    return (
      <div
        ref={ref}
        data-sidebar="group-label"
        role="presentation"
        className={cn(sidebarGroupLabelVariants({ size }), className)}
        {...props}
      >
        <SidebarGroupLabelText>{children}</SidebarGroupLabelText>
        {/* Chevron:inline action button,Radix Collapsible.Trigger asChild 包住,
            Radix 會 merge onClick + aria-expanded + data-state 到 button。
            ── Suffix 位置的 chevron 用 accordion 慣例 ──
            base = ChevronDown (`v`),open 時 rotate-180° → `^`。
            (Prefix 位置的 chevron 如 TreeView 才用 ChevronRight + rotate-90 的 tree disclosure 慣例) */}
        <SidebarGroupLabelSuffix>
          <CollapsiblePrimitive.Trigger asChild>
            <ItemInlineActionButton
              icon={ChevronDown}
              aria-label={toggleAriaLabel}
              className="pointer-events-auto"
              // 旋轉的時長與曲線 = 原地展開那一檔(disclosureIndicatorMotion;motion.spec.md「展開箭頭跟它打開的東西同步」)。
              // 角度看**自己這顆觸發鈕**的 data-state(圖示是 <button> 的直接子元素):2026-10-13 前寫 `[[data-state=open]_&]`(任一層祖先),
              // 窄螢幕側欄住在 SheetContent(data-state="open")裡,收合的群組箭頭也被轉成朝上
              iconClassName={cn(disclosureIndicatorMotion, "[[data-state=open]>&]:rotate-180")}
            />
          </CollapsiblePrimitive.Trigger>
        </SidebarGroupLabelSuffix>
      </div>
    )
  }

  // 非 collapsible:plain label(div,pointer-events-none)。asChild 時列尾槽沒有地方放(Slot 只收一個子元素),
  // 該群組的 SidebarGroupAction 走退回定位(見 SidebarGroupAction)。
  if (asChild) {
    return (
      <Slot ref={ref} data-sidebar="group-label" role="presentation" className={cn(sidebarGroupLabelVariants({ size }), className)} {...props}>
        {children}
      </Slot>
    )
  }
  return (
    <div
      ref={ref}
      data-sidebar="group-label"
      role="presentation"
      className={cn(sidebarGroupLabelVariants({ size }), className)}
      {...props}
    >
      {isPlainText(children) ? <SidebarGroupLabelText>{children}</SidebarGroupLabelText> : children}
      <SidebarGroupLabelSuffix />
    </div>
  )
})
SidebarGroupLabel.displayName = "SidebarGroupLabel"

// 不可收合的標題放了圖示、徽章、按鈕時不包:整列是 flex,它們照列距並排、`ml-auto` 靠右;包進一段文字裡會各佔一行。
function isPlainText(children: React.ReactNode): boolean {
  return React.Children.toArray(children).every((child) => typeof child === "string" || typeof child === "number")
}

// 標題字:純文字時可收合與不可收合同一種 —— 一行,被截才在滑過時出全文(item-anatomy.spec.md「單行截斷 → tooltip」)。
// 標題列不接指標,只有這段字接,否則永遠滑不到。
function SidebarGroupLabelText({ children }: { children?: React.ReactNode }) {
  return <TruncatedText className="flex-1 pointer-events-auto">{children}</TruncatedText>
}

// 標題列的列尾槽 = item-anatomy 的 suffix slot(`ItemSuffix`:`h-[1lh]` + `ml-auto` + 槽距 gap-2;
// row-suffix.spec.md「列後面的東西:三個位置」的列尾 —— 標題列沒有說明,列尾對第一行)。收合箭頭與 SidebarGroupAction 都住這裡,
// 所以兩者的垂直位置都由標題列自己的版面公式(ROW_PADDING_BY_SIZE 的 py + 1lh)決定,sm / md / lg、兩種密度都不需要任何常數。
// `group-action-slot` 是 SidebarGroupAction 的掛載點(display: contents,不佔版位);沒有箭頭、也沒有群組動作時整個槽不顯示,
// 標題列與從前逐像素相同。
function SidebarGroupLabelSuffix({ children }: { children?: React.ReactNode }) {
  const group = useSidebarGroup()
  return (
    <ItemSuffix
      data-sidebar="group-label-suffix"
      // 列的右端後綴:與標題字的最小距離 = 標題列的右內距(sidebarGroupLabelVariants 的 px,2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)
      rowPaddingEnd="var(--layout-space-loose)"
      className={cn(!children && "has-[>[data-sidebar=group-action-slot]:empty]:hidden")}
    >
      <span ref={group?.setActionSlot} data-sidebar="group-action-slot" className="contents" />
      {children}
    </ItemSuffix>
  )
}

// SidebarGroupAction —— 群組標題列列尾的行內動作(例:「所有專案」的「建立專案」)。
//
// ── 位置:住進標題列的列尾槽(2026-10-27,user 原話:「sidebar的展示“群組動作”為何群組標題'所有專案'右邊的那個‘+'偏上？？？看起來完全沒有遵循 item anatomy 的layout原則啊？」)──
// 消費端寫法不變:仍然寫在 `<SidebarGroupLabel>` 之後、`<SidebarGroupContent>` 之前;元件經 SidebarGroupContext
// 把按鈕渲染進 SidebarGroupLabelSuffix 的掛載點(React portal),所以它是標題列 flex 裡的列尾,跟同一列的收合箭頭同一套公式。
// 在那之前它是標題列的**兄弟**,`absolute top-2` 掛在整個群組盒上:8px 只等於群組上留白,按鈕**上緣**貼齊標題列上緣、
// 不是**中線**對齊標題文字;偏差 = −(列高 − 按鈕高) ÷ 2,實測 md 標準 −8 / 寬鬆 −10(sm −6 / −8、lg −8 / −10)。
// 要置中所需的 top = 8 + (列高 − 按鈕高) ÷ 2,六種尺寸 × 密度要三個不同的值(14 / 16 / 18),任何常數都只會在某幾格剛好對;
// 它也看不到標題列,長標題會跑到按鈕底下。
// 沒有可掛的槽(群組外、標題用 asChild、或群組沒有標題)時:退回絕對定位,錨在群組上留白之下(`top-2` = SidebarGroup 的 `py-2`,
// 也就是標題列上緣),外框套**標題列同一份列公式**(sidebarGroupLabelVariants:同 py、同字級、同 px)再放列尾槽 —— 單行標題時
// 垂直仍對齊標題文字、水平貼齊標題列尾;不擠動下方清單。標題換行或群組根本沒有標題時,它對的是「第一列該在的位置」。
// DS 與 work-management 目前沒有任何一處走這條路(2026-10-27 grep:沒有 `SidebarGroupLabel asChild`、沒有無標題的群組動作)。
// 機械閘:`scripts/gates/browser/row-suffix-first-line-invariant.mjs`(量圖示中線 vs 第一行文字中線)。退回路徑沒有 story(沒有真實用法可示範),
// 2026-10-27 以暫時的探針 story 實測過一次(sm / md / lg × 兩種密度 × 淺深):asChild 標題的「+」與走列尾槽的群組逐格相同
//(圖示中線 − 標題行盒中線 ≤ 0.02px、右距相同),群組高與清單上緣也逐格相同;沒有標題時圖示中線 = 第一列中線(差 ≤ 0.01)。
//
// ── 來歷(2026-10-27 更正)──
// 2026-04-14 `4e53ff99` 從 shadcn 改寫進來時把 shadcn 的「右 12、上 14」
//(https://github.com/shadcn-ui/ui/blob/shadcn@2.3.0/apps/www/registry/new-york/ui/sidebar.tsx#L463)改成「右 loose、上 8」
//(shadcn 的上 14 = 8 + (32 − 20) ÷ 2,是置中;本 DS 一出生就偏上)。`b7b34721` 只是整個資料夾搬家(內容 100% 相同),
// 不是來源 —— 2026-09-24 到 10-27 這裡與 sidebar.spec.md、hit-area-canonical.md 寫成「shadcn 原樣帶進來(b7b34721)」是錯的。
//
// ── 2026-09-24 改為委派 `ItemInlineActionButton`(本顆與下方 SidebarMenuAction)──
// 先前它們自己寫死尺寸,**16 圖示裝在 20 盒裡** —— 而
// `patterns/element-anatomy/inline-action.spec.md` 的尺寸表只有兩種組合(16 圖示配 18 底色、
// 20 圖示配 22 底色),**20 兩種都不是**。同一個檔案的收合箭頭早就在消費
// `ItemInlineActionButton`,於是同一個元件裡兩套幾何並存。
// 依 M23(DS 既有 canonical 優先)與 M30(wrapper 必須繼承 primitive,不得平行宣告)改為委派。
// API 隨之從 children 改成 `icon` prop —— 這是 breaking change,刻意不留 children 後備:
// M23(f)「『向後相容』不是把新裁示變成可選的理由」。
//
// 命中區 ≡ 懸停底色由 primitive 自己保證(hit-area-canonical「一-4 細則」:行內動作平時沒有可視邊界,
// 判準是懸停回饋形狀,不是「可視形狀」;`item-anatomy.tsx#ItemInlineActionButton` 那塊**刻意沒有**
// `pointer-events-none` 的懸停底色 span)。先前這裡另有一圈往外 8px 的命中區(桌機藏起來),
// 只在 <md 生效、每邊多 8px,實測上下各越出宿主 `<li>` 2px 並蓋掉緊貼的下一列列鈕,已於同日移除。
const SidebarGroupAction = React.forwardRef<
  HTMLButtonElement,
  Omit<ItemInlineActionButtonProps, "size">
>(({ className, ...props }, ref) => {
  const slot = useSidebarGroup()?.actionSlot ?? null
  // 不用 useSidebar():它在 Provider 外會丟例外,而這顆在 2026-10-27 前不需要 Provider
  const size = React.useContext(SidebarContext)?.size ?? "md"
  const button = (
    <ItemInlineActionButton
      ref={ref}
      data-sidebar="group-action"
      className={cn(
        // 標題列是 pointer-events-none(header 語意),按鈕自己接指標 —— 同收合箭頭
        "pointer-events-auto",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
  if (slot) return createPortal(button, slot)
  return (
    <span
      data-sidebar="group-action-fallback"
      className={cn(sidebarGroupLabelVariants({ size }), "absolute right-0 top-2 w-auto")}
    >
      <ItemSuffix>{button}</ItemSuffix>
    </span>
  )
})
SidebarGroupAction.displayName = "SidebarGroupAction"

// ── Menu ───────────────────────────────────────────────────────────────────

// SidebarMenu — items 容器
//
// Prefix 對齊由 `SidebarProvider` 的 `uniformPrefix`(opt-in,預設 false)全域處理(school B):
// 開啟後,sidebar 的選單列同時存在 icon 和 avatar prefix 時,自動對選單列套用
// 固定槽,跨 menu 跨 group 對齊(TreeView 與主內容區不吃,BL-616)。要啟用,在 `<SidebarProvider uniformPrefix>` 全域 opt-in
// (explicit > implicit,見 sidebar.spec.md「Sidebar 全域 prefix 對齊」段)。SidebarMenu 沒有
// per-menu 覆寫——沒有真實 use case,YAGNI。
//
// ── 鍵盤:一串 SidebarMenu = 一個 Tab 停靠點(2026-09-25,待辦總帳 B9 乙)──
// 決策出處 = governance/planning/2026-09-25-interaction-and-hover-remediation.md B9,user 逐字:
// 「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(附條件同意;條件查證成立記在同檔 B9)。
// 規格 SSOT = sidebar.spec.md「鍵盤:一串 SidebarMenu = 一個 Tab 停靠點」;按鍵判定與執行 = lib/roving-list-keyboard.ts
// (2026-09-26 與 TreeView / FileUpload / Command 四份合一,同檔〇節「按鍵規則合併」),此處只剩側欄自己的 DOM:誰是列、誰是動作鈕。
//
// 實作 = roving tabindex,**直接改 DOM 的 tabindex 屬性**,不經 React props:
//   - 列上的動作鈕有兩個出口不歸本元件渲染 —— `ItemInlineAction`(item-anatomy.tsx,沒有 tabIndex prop)
//     與 consumer 的 `inlineActionsSlot`,只能在 DOM 上把它們收成 -1。同一件事只用一種機制(M17),
//     所以列鈕的 0 / -1 也在同一個函式裡寫(AI 推導的工程取捨)。
//   - 沒有 JS(SSR 首屏、hydration 前)時什麼都不寫 → 退回瀏覽器原生:每顆都可 Tab,不會變成到不了。
//   - ARIA 角色維持 ul / li / button,不改成 grid / tree:狀態是「你現在在這一頁」(aria-current),
//     不是「在控件裡被挑中」(aria-selected)。
const SIDEBAR_MENU_BUTTON = '[data-sidebar="menu-button"]'
// 列上的動作鈕 = 宣告式 inlineActions / inlineActionsSlot(包在 menu-inline-actions 裡)+ SidebarMenuAction 本身
const SIDEBAR_ROW_ACTIONS =
  '[data-sidebar="menu-inline-actions"] :is(button, a[href], [role="button"]), [data-sidebar="menu-action"]'

type SidebarMenuRow = { button: HTMLElement; actions: HTMLElement[] }

/** 這一串的每一列(只看直接子層 li,依畫面順序)與它自己的動作鈕(依畫面順序;含此刻走不到的,收 -1 時一併收)。 */
function getSidebarMenuRows(menu: HTMLElement): SidebarMenuRow[] {
  const rows: SidebarMenuRow[] = []
  for (const child of Array.from(menu.children)) {
    if (child.tagName !== "LI") continue
    const button = child.querySelector<HTMLElement>(SIDEBAR_MENU_BUTTON)
    if (!button) continue
    rows.push({ button, actions: Array.from(child.querySelectorAll<HTMLElement>(SIDEBAR_ROW_ACTIONS)) })
  }
  return rows
}

// 原生 disabled 本來就聚焦不了 → 跳過(sidebar.spec.md「Disabled item」)。aria-disabled 仍可聚焦,照舊。
const isFocusableSidebarTarget = (el: HTMLElement) => !(el as HTMLButtonElement).disabled
// 畫得出來才走得到:icon 模式的動作鈕、被收起的整組都是 display:none(opacity-0 的滑過才出現鈕不算隱藏)
const isRenderedSidebarTarget = (el: HTMLElement) => el.getClientRects().length > 0

/**
 * 哪些列能當落點(方向鍵與 Tab 停靠點共用)。整串看得見時,略過個別被藏起來的列;整串被藏(icon 模式收起的群組)時
 * 不看可見性,免得重新展開後整串 0 顆可 Tab(展開是祖先屬性變化,本串收不到 mutation)。
 */
function sidebarRowNavigability(menu: HTMLElement, rows: SidebarMenuRow[]) {
  const checkRendered =
    isRenderedSidebarTarget(menu) &&
    rows.some((row) => isFocusableSidebarTarget(row.button) && isRenderedSidebarTarget(row.button))
  return (button: HTMLElement) =>
    isFocusableSidebarTarget(button) && (!checkRendered || isRenderedSidebarTarget(button))
}

/**
 * 整串只留一顆 tabindex=0:上次焦點停過的那一列 → 當前頁(aria-current="page")→ 第一個可用列(X1;
 * 判定 = lib/roving-list-keyboard.ts `pickRovingTabStop`)。動作鈕一律 -1(別項的與本項的都不在 Tab 路上;→ 才進得去)。
 */
function syncSidebarMenuTabStops(menu: HTMLElement, remembered: HTMLElement | null) {
  const rows = getSidebarMenuRows(menu)
  const stop = pickRovingTabStop(rows.map((row) => row.button), {
    remembered,
    isCurrent: (button) => button.getAttribute("aria-current") === "page",
    isNavigable: sidebarRowNavigability(menu, rows),
  })
  for (const row of rows) {
    setRovingTabIndex(row.button, row.button === stop ? 0 : -1)
    removeRovingControlsFromTabOrder(row.actions)
  }
}

const SidebarMenu = React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<"ul">
>(({ className, onKeyDownCapture, onFocus, ...props }, ref) => {
  const menuRef = React.useRef<HTMLUListElement | null>(null)
  const rememberedRef = React.useRef<HTMLElement | null>(null)
  // 這一份收合 / 展開時重算一次(可見性在這些時刻改變,但本串自己的 DOM 沒變);Menu 浮層裡那一份永遠是展開的。
  // 用 useContext 而非 useSidebar():SidebarMenu 單獨渲染(沒有 Provider)時不該丟例外。
  const sidebarContext = React.useContext(SidebarContext)
  const surface = React.useContext(SidebarSurfaceContext)
  const sidebarState = surface?.state ?? sidebarContext?.state
  const sidebarSurface = surface?.surface

  const setRefs = useComposedRefs<HTMLUListElement>(menuRef, ref)

  // 掛上時、以及收合 / 展開後同步一次;本串 DOM 的其他變化交給下方 MutationObserver
  React.useLayoutEffect(() => {
    if (menuRef.current) syncSidebarMenuTabStops(menuRef.current, rememberedRef.current)
  }, [sidebarState, sidebarSurface])

  // 列新增 / 移除、disabled 改變、子層自己重繪而本串沒重繪(例:當前頁換了 → 列鈕的 aria-current 變,
  // 但 SidebarMenu 不訂閱 activeId)
  React.useEffect(() => {
    const menu = menuRef.current
    if (!menu || typeof MutationObserver === "undefined") return
    const observer = new MutationObserver(() => syncSidebarMenuTabStops(menu, rememberedRef.current))
    observer.observe(menu, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-current"],
    })
    return () => observer.disconnect()
  }, [])

  // 焦點用任何方式進到某一列(Tab 進來 / 方向鍵 / 滑鼠點 / 選單關閉後還焦點)→ 停靠點跟過去,
  // 下次 Tab 回來就回到這裡(同 Calendar calendar-month-grid.tsx 日期鈕的 onFocus 同步)。
  const handleFocus = (event: React.FocusEvent<HTMLUListElement>) => {
    onFocus?.(event)
    const menu = event.currentTarget
    const target = event.target as HTMLElement
    const row = getSidebarMenuRows(menu).find(
      (r) => r.button === target || r.actions.includes(target)
    )
    if (!row) return
    rememberedRef.current = row.button
    syncSidebarMenuTabStops(menu, row.button)
  }

  // 用 capture:方向鍵整串歸清單,要搶在列鈕 / 動作鈕自己的處理之前 —— 帳號列是 `DropdownMenuTrigger asChild`、
  // 動作鈕可能是選單觸發鈕(inlineActionsSlot),Radix 會拿 ↓ 開選單;這裡先 preventDefault,Radix 的
  // composeEventHandlers 看到 defaultPrevented 就不執行,開選單照樣用 Enter / Space(AI 推導,見 spec;X6 以此為全宿主的做法)。
  const handleKeyDownCapture = (event: React.KeyboardEvent<HTMLUListElement>) => {
    onKeyDownCapture?.(event)
    const menu = event.currentTarget
    const target = event.target as HTMLElement
    const rows = getSidebarMenuRows(menu)
    const row = rows.find((r) => r.button === target || r.actions.includes(target))
    // 焦點不在列或動作鈕上(consumer 自己放進列裡的其他控件)→ 不接管,讓它自己的鍵盤照舊
    if (!row) return
    const onRow = row.button === target
    const controls = row.actions.filter(isRovingControlReachable)
    const action = resolveRovingKey({
      key: event.key,
      focus: onRow ? "item" : "control",
      controlCount: controls.length,
      controlIndex: onRow ? -1 : controls.indexOf(target),
      controlIsTextEntry: !onRow && isTextEntryElement(target),
      defaultPrevented: event.defaultPrevented,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
    })
    const isNavigable = sidebarRowNavigability(menu, rows)
    applyRovingAction(action, {
      event,
      item: row.button,
      controls,
      items: rows.map((r) => r.button),
      isNavigable,
    })
  }

  return (
    <ul
      ref={setRefs}
      data-sidebar="menu"
      // 無 gap:items 連續緊貼(對齊 DropdownMenu / TreeView 的視覺節奏)
      className={cn("flex w-full min-w-0 flex-col", className)}
      onFocus={handleFocus}
      onKeyDownCapture={handleKeyDownCapture}
      {...props}
    />
  )
})
SidebarMenu.displayName = "SidebarMenu"

/**
 * @internal 列尾徽章回報自己的寬(SidebarMenuBadge → 所在的 SidebarMenuItem)。徽章絕對定位在列尾、寬度隨數字變,
 * 列鈕要讓出 `loose + 徽章寬 + loose`(row-suffix.spec.md「列的右端後綴與內容的最小距離」;2026-12-03 BL-067)——
 * 徽章是列鈕的同層兄弟,列鈕量不到它,所以由徽章量自己、寫到列(li)的 `--sidebar-menu-badge-w`,列鈕讀它。
 * 同一列也有動作(row-suffix.spec.md「側欄列的徽章與動作」):
 *   - 常駐的動作:並排,徽章在左。反過來由列鈕回報自己的動作佔多寬,徽章照它往左讓。沒有徽章的列不回報。
 *   - 滑過才出現的動作:互換。動作出現時(`data-row-end-shown`,同成組切換)徽章藏起、列鈕只讓動作的寬。
 * 列鈕自己改了尺寸時也回報(`rowSize`):`SidebarMenuAction` 同樣是同層兄弟,照這一列的尺寸畫、不照整個側欄的。
 */
type SidebarRowActions = { width: number; iconSize: number }
const SidebarMenuBadgeWidthContext = React.createContext<{
  reportWidth: (width: number | null) => void
  hasBadge: boolean
  actions: SidebarRowActions | null
  reportActions: (actions: SidebarRowActions | null) => void
  rowSize: RowSize | null
  reportSize: (size: RowSize | null) => void
} | null>(null)

/** 徽章與動作之間 = 後綴之間的 `gap-2` */
const ROW_END_GAP = "0.5rem"
/** 列裡有常駐的 SidebarMenuAction 時讓位;列鈕讓字、徽章讓自己,同一份 */
const FIXED_MENU_ACTION_RESERVE = "sidebar-menu-room"

const SidebarMenuItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentProps<"li">
>(({ className, style, ...props }, ref) => {
  const [badgeWidth, setBadgeWidth] = React.useState<number | null>(null)
  const [actions, setActions] = React.useState<SidebarRowActions | null>(null)
  const [rowSize, setRowSize] = React.useState<RowSize | null>(null)
  const hasBadge = badgeWidth !== null
  const rowEnd = React.useMemo(
    () => ({ reportWidth: setBadgeWidth, hasBadge, actions, reportActions: setActions, rowSize, reportSize: setRowSize }),
    [hasBadge, actions, rowSize],
  )
  return (
    <SidebarMenuBadgeWidthContext.Provider value={rowEnd}>
      <li
        ref={ref}
        data-sidebar="menu-item"
        // 並排時(有常駐的 SidebarMenuAction)列鈕另外讓出徽章寬 + 間距
        className={cn("group/menu-item relative", hasBadge && "sidebar-badge-beside", className)}
        style={badgeWidth === null ? style : { ["--sidebar-menu-badge-w" as string]: `${badgeWidth}px`, ...style }}
        {...props}
      />
    </SidebarMenuBadgeWidthContext.Provider>
  )
})
SidebarMenuItem.displayName = "SidebarMenuItem"

/**
 * SidebarMenuButton
 *
 * 對齊 MenuItem / TreeItem 的 item-layout,支援 sm/md/lg 三種尺寸:
 *   - horizontal: px = var(--layout-space-loose)
 *   - vertical:   py = calc((--field-height-{size} - 1lh) / 2)
 *   - typography: text-body leading-compact(sm/md)/ text-body-lg(lg)+ font-medium
 *   - icon:       size-4 (sm/md) / 「size-5」 (lg)
 *   - hover:      bg-neutral-hover
 *   - selected:   bg-neutral-selected(data-active=true)
 *
 * Icon 模式:button 保持 w-full = 細列寬(Sidebar 的 innerWidth 細列時 = 外框、SidebarContent 的 ScrollArea 開 fillX;
 * sidebar.spec.md「Collapsible」),**無 height lock / 無 justify-center**(2026-05-21 v4 C* 撤回寫死的高度——row height 永遠 stable);
 * prefix(icon / avatar)靠 `!pl-[calc((rail - prefix-width)/2)]` 公式置中對齊 rail、右內距歸零,
 * label span 以 sr-only 視覺隱藏(a11y tree 保留,2026-07-05 D4——SR 仍讀得到 accessible name)。
 */
const sidebarMenuButtonVariants = cva(
  [
    "peer/menu-button group/menu-button",
    // items-start(跟 TreeItem / MenuItem 一致的 item-layout 規則):
    // 多行 label 時 prefix 留在第一行不飄移。
    // 單行 label 時(我們的預設情境,truncate = line-clamp-1),效果跟 items-center 完全相同,
    // 因為 prefix 被包在一行高格子(ItemPrefix 的 `line-slot`)裡,強制對齊第一行文字中線。
    "flex w-full items-start gap-2 text-left overflow-hidden",
    "px-[var(--layout-space-loose)]",
    "font-medium text-fg-secondary",
    "cursor-pointer select-none",
    // 細列(icon 收起):row geometry 不靠 justify-center / 鎖高切換(2026-05-21 v4 C*,codex M31 Layer C:那些是 discrete property,
    //   寬度過渡中會讓圖示瞬間跳位;row geometry 永遠 stable = px-loose + items-start + gap-2 + height auto)。
    //   label 走 sr-only(SR 讀到、供 accessible name,見下方 v5/D4 註解);badge / action / inline-actions display:none
    //   (視覺 + SR 一併隱藏 —— collapsed 供名責任在 label,badge 計數屬補充資訊);prefix 走下方 pl 公式、右內距歸零。
    //   列鈕寬 = 細列寬(Sidebar 的 innerWidth + SidebarContent 的 ScrollArea `fillX` 管容器,下方 「!pr-0」 管列鈕自己的內距)——
    //   Tooltip(僅提示、不供名)、焦點框、選中底色都畫在列鈕自己的矩形上。
    //   出處更正(2026-10-27):這裡原寫「對齊 MUI MiniDrawer + shadcn canonical(width morph + overflow clip + row geometry 不變)」,
    //   兩家實際都是**內容跟著外框一起縮**,不是內層保持展開寬、外框裁:
    //   shadcn 內層 `w-full`、列鈕細列時強制 32 見方,Tooltip `side="right" align="center"`
    //   (https://github.com/shadcn-ui/ui/blob/c257f688cf4de7ec10cc1be84cad29cd4631182c/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L247 、#L477 、#L539-L540);
    //   MUI MiniDrawer 的 overflowX hidden 加在抽屜本身(openedMixin / closedMixin),ListItemButton 沒有固定寬、隨抽屜寬
    //   (https://github.com/mui/material-ui/blob/86f517337f96df28a31cc97f4b5f4a7b5efba066/docs/data/material/components/drawers/MiniDrawer.tsx#L24-L43 、#L152)。
    // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
    "hover:bg-neutral-hover hover:text-foreground",
    // 巢狀 hover(2026-09-25,user 選『卡片保留、按鈕再亮一層 (Recommended)』,選項由 AI 提供;SSOT = sidebar.spec.md「Inline actions」段「指標在動作鈕上時(巢狀 hover)」):
    // 指標移到同一列的動作鈕(inlineActions 的 suffix span / SidebarMenuAction)上,列保留上一行的 hover,動作鈕再亮自己那層。
    // 需要這兩行是因為動作鈕是列鈕的**同層兄弟**(避免 button 包 button,見下方 suffixNode 註解)—— 指標在兄弟上時列鈕不算 :hover。
    // - `~` 只往後找:動作必須排在列鈕後面(兩個內建出口都是;SidebarMenuAction 的 peer-data 也早就要求這個順序)。
    // - 外層包 `:where()` 把特異性壓回 (0,1,0),下方 `data-[active=true]` 選中色 (0,2,0) 照樣釘住;不包會是 (0,3,0),選中列指到動作鈕時選中色被 hover 色蓋掉(2026-09-25 Chromium 實測)。
    // - 不掛在 li 的 `group-hover/menu-item`:li 收任意子元素,指到 li 裡的子項目時父列會誤亮(同日實測)。
    // - 不加媒體條件,與上一行 `hover:` 同一條件:`hover:` 在所有裝置都生效(styles/base.css `@custom-variant hover`,BL-006;
    //   2026-12-04 前兩邊都包 `@media (hover: hover)`,觸控裝置整組不生效)。
    // 值與上一行 `hover:` 是同一對;改那一行必須同步改這兩行。
    "[&:where(:has(~:is([data-sidebar=menu-inline-actions],[data-sidebar=menu-action]):hover))]:bg-neutral-hover",
    "[&:where(:has(~:is([data-sidebar=menu-inline-actions],[data-sidebar=menu-action]):hover))]:text-foreground",
    // 鍵盤游標一律畫框、不上底色(focus-canonical 規則二,user 2026-09-09 拍板);選單鈕撐滿側欄寬度 → 內描邊。
    // 2026-09-09 之前非當前項的焦點用 hover 同色底(AI 推導,user 撤回);hover 的底色與文字色只屬於滑鼠。
    // `not-data-pointer-focus`:滑鼠給的焦點不畫框(focus-canonical.md「什麼時候畫(真焦點)」;帳號鈕是選單觸發鈕,滑鼠收起選單時焦點由程式還回來)。
    "focus-visible:not-data-pointer-focus:focus-ring-inset",
    // 2026-05-31 M24:SidebarMenuButton 主要為 icon+label(currentColor 可改寫)→ 用 semantic
    // text-fg-disabled 對齊 MenuItem primitive(menu-item.tsx 停用時的 `text-fg-disabled`:列、前綴圖示、名字三處 + item-anatomy.tsx#ItemContent),
    // 非 opacity-disabled(opacity 保留給圖片/avatar/Switch 等無法改寫內部色者,per color.spec.md「Disabled 狀態」/「Utility Tokens」)。
    // 原生 disabled 的 button 本來就不會發 click,不再 pointer-events-none:留著接指標只為了掛禁止符號
    //(hit-area-canonical.md 滑過原則一-3「停用的用禁止符號」;2026-09-29 全站掃出:「混合內容」的「delta（已封存）」游標是箭頭,
    // 因為 pointer-events-none 讓 cursor 由 li 決定)。上方 hover 的底色 / 字色由 disabled:hover 釘住(:disabled:hover 特異性高過 :hover)。
    "disabled:text-fg-disabled disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-fg-disabled",
    // aria-disabled(asChild 的 <a> 等非 button 宿主)仍靠 pointer-events-none 擋掉點擊 / 導覽 —— 那是它唯一的擋法;
    // 代價是游標由外層決定(箭頭)。要拿掉這裡的 pointer-events-none,得先在 asChild 宿主補 click guard(另案)。
    "aria-disabled:pointer-events-none aria-disabled:text-fg-disabled",
    "data-[active=true]:bg-neutral-selected data-[active=true]:text-foreground",
    // 停用 × 目前這頁:字照停用色(item-anatomy.spec.md「Icon 色彩原則」disabled 列)。少了這行,同特異度、排在後面的上一行會蓋掉停用色,滑過才變灰
    "disabled:data-[active=true]:text-fg-disabled aria-disabled:data-[active=true]:text-fg-disabled",
    // 2026-08-11 user 拍板(SSOT = item-anatomy「選中 × 互動疊加」):滑鼠 hover 當前項釘住不變
    //(先前無規則,靠編譯順序運氣;現寫成顯式,釘住 (0,3,0) > hover (0,2,0))。
    // 鍵盤游標停在當前項 = 框疊在選中底色上(框由上方 focus-visible:focus-ring-inset 統一畫,不分當前與否;
    // 2026-09-07「A5畫框」只補了當前項,2026-09-09 user 拍板後全部畫框、焦點不再改底色)。
    "data-[active=true]:hover:bg-neutral-selected",
    // 列裡放了 SidebarMenuAction(絕對定位在列尾)→ 右內距讓出:loose(動作到列右緣)+ 動作寬 + loose(動作到字的最小距離 = 列的右內距,
    // 2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)。值由 SidebarMenuButton 依 size 寫在 --sidebar-menu-action-reserve。
    // 修前是 shadcn 帶進來的 pr-8(32):md 標準 = 16 + 16 圖示 + 0,字可以貼到動作;寬鬆 loose 24 → 32 − 24 − 16 = −8,字跑到動作底下。
    // 常駐的一直讓出;`showOnHover`(帶 data-hover-reveal)**沒出現不佔位**,只在出現時讓出(BL-221,item-anatomy.spec.md
    // 「滑過才出現的列尾後綴:沒出現不佔位」)—— 出現條件同 SidebarMenuButton 的 revealReserve(滑過這一列 / 列裡有鍵盤焦點 / 它的選單開著)。
    FIXED_MENU_ACTION_RESERVE,
    "sidebar-menu-room-reveal",
    // 2026-05-21 v5 restore label 硬隱藏(user 回報收合後 label 沒有消失;原話查無,轉述):
    // C* outer overflow-x:hidden 理論 clip,但 label.x=40 在 sidebar-width-icon=48 內 → 首字
    // 部分可見。instant 切換非 main animation,跟 C* 「不用 display:none 做主
    // 動畫」不衝突(label 不參與 width 動畫,純 final state)。
    // 2026-07-05 D4 修:v5 的 display:none 讓 accessible-name 計算排除 label
    // (icon aria-hidden、badge 也 hidden)→ collapsed 時 menu button 對 SR 是無名
    // button(WCAG 4.1.2)。改 sr-only:position:absolute + 1px + clip 視覺隱藏但保留
    // a11y tree,button 仍有 accessible name;absolute 移出 flex flow,layout 效果同
    // display:none(icon 置中公式不變)。
    "group-data-[collapsible=icon]:[&_[data-sidebar=menu-label]]:sr-only",
    // 細列時右內距歸零(同 SidebarHeader 的 `「group-data-[collapsible=icon]:!pr-0」`):右側已沒有任何東西(字 sr-only、動作 / 徽章 display:none)。
    // 內容層由 SidebarContent 的 `fillX` 鎖在細列寬,這一行管的是列鈕**自己**:有列尾動作的列,右內距是預留給動作的
    // (上方 inline paddingRight = loose + 動作寬 + loose,或 「sidebar-menu-room」),細列時動作收掉了、預留還在;
    // border-box 的寬不會小於左右內距之和,左側置中公式的 pl 加上它比細列寬(size md:標準密度 16 + 40 = 56 > 看得到的 47、寬鬆 24 + 48 = 72 > 63)
    // → 列鈕被撐寬,Tooltip 離細列不是 8px、焦點框右邊被裁(`scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 量)。
    // `!` 蓋過 inline paddingRight 與 「sidebar-menu-room」。
    "group-data-[collapsible=icon]:!pr-0",
    // 2026-05-22 Approach 9 — 收合時所有 prefix center 鎖回 rail center
    // (--sidebar-width-icon/2 = GlobalHeader toggle geometry SSOT)。
    // 公式: pl = (rail - prefix-width) / 2,prefix-width 由 SidebarProvider 注入的
    // --item-icon-size / --item-avatar-size CSS var(JS const mirror)提供。
    // 任何 row size(sm/md/lg)× density(md/lg)× prefix type(icon/avatar)6 cell 全對齊。
    "group-data-[collapsible=icon]:has-[[data-prefix-type=icon]]:!pl-[calc((var(--sidebar-width-icon)-var(--item-icon-size))/2)]",
    "group-data-[collapsible=icon]:has-[[data-prefix-type=avatar]]:!pl-[calc((var(--sidebar-width-icon)-var(--item-avatar-size))/2)]",
  ],
  {
    variants: {
      // size:消費 ROW_PADDING_BY_SIZE SSOT(item-anatomy.tsx)+ Sidebar-specific collapsed height
      // 前為 3 cva(menu / sidebar / tree)重複同一 py 公式,drift risk 已知。
      // 改用 shared SSOT 後 formula 改一處全同步。
      size: {
        // 2026-05-21 v4 C*:撤回細列時寫死高度的 height lock
        // (per codex Layer C — row height 永遠 stable)
        sm: ROW_PADDING_BY_SIZE.sm,
        md: ROW_PADDING_BY_SIZE.md,
        lg: ROW_PADDING_BY_SIZE.lg,
      },
      variant: {
        /** 預設 — 導覽 item,參與 single-selection */
        default: "",
        /**
         * Meta 命令 row(例:「查看更多」「載入更多」「Show all」「+ 新增專案」)。
         *
         * 語意上**不是導覽目的地**,是 section 底部的命令。規格:
         * - 文字從 `text-fg-secondary` 退到 `text-fg-muted`(視覺重量下沉,hover 才升到 foreground)
         * - **不該參與 single-selection**:不傳 `id`,TS 階段提醒;執行階段傳了也不會 active
         * - `font-medium` 降為 `font-normal`(更輕,signal「這不是 primary 導覽」)
         */
        meta: [
          "font-normal text-fg-muted",
          // meta variant 不該有 active 態;即使誤傳 isActive 也不啟動
          "data-[active=true]:bg-transparent data-[active=true]:text-fg-muted",
        ],
      },
    },
    defaultVariants: { size: "md", variant: "default" },
  }
)

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const SidebarMenuButton = React.forwardRef<
  HTMLButtonElement,
  Omit<React.ComponentProps<"button">, "id"> & {
    asChild?: boolean
    /**
     * Item 的唯一識別(對齊 `SidebarProvider.activeId`)。**強烈建議傳**——
     * 傳了之後 `isActive` 自動從 context 算、`onClick` 自動 setActiveId,
     * 整個 sidebar 的 single-selection 自動成立,不會寫出啞 item。
     */
    id?: string
    /**
     * 手動覆寫 active 狀態(極少用)。預設從 `SidebarProvider.activeId === id` 自動算。
     * 兩者都傳時以 `isActive` 為準。
     */
    isActive?: boolean
    startIcon?: LucideIcon
    tooltip?: string | React.ComponentProps<typeof TooltipContent>
    /**
     * Suffix slot 的 inline actions(宣告式 API,對齊 patterns/element-anatomy/inline-action.spec.md)。
     * Host 自動用 `<ItemInlineAction>` 渲染,consumer 只宣告 intent。
     * Icon 模式下自動隱藏。
     */
    inlineActions?: InlineActionConfig[]
    /**
     * 右側 actions slot(ReactNode)— escape hatch 供 consumer 放自訂元素
     * (如 DropdownMenu trigger / 自訂 popover trigger / 多 tier 動作)。
     *
     * 跟 `inlineActions` 互斥(同時傳 `inlineActionsSlot` 會優先,`inlineActions` 被忽略)。
     * 規則對齊 Input.endSlot canonical:90% case 用 `inlineActions` 宣告式 API,
     * 10% config 表達不出時走 slot。
     *
     * Padding budget:slot mode 量插槽實際寬度預留 paddingRight(不需 consumer 再用 className 補;
     * 滑過才出現時寫死的 `!pr-` 會讓收起時也佔位,違反 row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」)。
     * Reveal / collapsed-hide / 絕對定位 chrome 跟 inlineActions 共用,consumer 不需重做。
     */
    inlineActionsSlot?: React.ReactNode
    /**
     * Inline actions 的顯示模式:
     * - `false`(預設):永遠顯示
     * - `"hover"`:滑過這一列、或鍵盤焦點在這一列時才出現,瞬間出現、不淡入(TreeView 模式;
     *   待辦總帳 L9,sidebar.spec.md「Inline actions」出現時機列)
     */
    actionsReveal?: false | "hover"
  } & VariantProps<typeof sidebarMenuButtonVariants>
>(
  (
    {
      asChild = false,
      id,
      isActive: isActiveProp,
      size: sizeProp,
      variant = "default",
      startIcon: StartIcon,
      tooltip,
      inlineActions,
      inlineActionsSlot,
      actionsReveal = false,
      className,
      children,
      onClick,
      // 外面的 style(產品自己給的,或 ContextMenuTrigger asChild 經 Slot 合進來的)要跟列鈕自己的預留合併,不得留在 ...props:展開時會整個取代下方的預留
      style,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : "button"
    // 沒傳 size 就從 SidebarProvider context 繼承(預設 md)
    const { state: providerState, size: contextSize, activeId, setActiveId } = useSidebar()
    const rowEnd = React.useContext(SidebarMenuBadgeWidthContext)
    // 這一顆畫在哪一份裡(版面上的細列 / 展開,或 Menu 浮層裡);沒有 Sidebar 包著時退回 Provider 的畫面狀態
    const surface = React.useContext(SidebarSurfaceContext) ?? { state: providerState, surface: "flow" as const }
    const size = sizeProp ?? contextSize

    // Meta variant 永不參與 single-selection,即使誤傳 id / isActive
    const isMeta = variant === "meta"

    // Active 狀態:明確傳的 isActive 優先;否則 `activeId === id` 自動算
    // Meta variant 永遠 false
    const isActive = isMeta ? false : (isActiveProp ?? (id !== undefined && activeId === id))

    // Click handler:id 存在且非 meta 才 setActiveId(single-selection 自動建立),
    // 同時呼叫 consumer 傳入的 onClick
    // code-quality-allow: long-function — helper fn 結構緊密,拆 sub-fn 會跨 fn 傳 state 反而複雜
    const handleClick = React.useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        // 名稱放不下時的全文提示畫在 body、照元件樹冒上來:點它不算點這一項(lib/pointer-press.ts pressLandedInDom)
        if (!pressLandedInDom(e)) return
        if (!isMeta && id !== undefined) setActiveId(id)
        onClick?.(e)
      },
      [isMeta, id, setActiveId, onClick]
    )

    // asChild 時,我們不能額外 wrap span / icon——Slot 要求單一 child。
    // 所以 asChild 的 consumer 自行放 icon + label(記得 prefix 要包在 h-[1lh] 容器,
    // label span 要有 data-sidebar="menu-label" attribute 才能參與 icon 模式自動隱藏)。
    //
    // Label span 在 icon 模式下透過 cva base 的 「[&_[data-sidebar=menu-label]]:sr-only」
    // 視覺隱藏(2026-07-05 D4:sr-only 非 display:none,SR 保留 accessible name;
    // absolute 移出 flex flow),這樣 flex 只剩 icon 一個 in-flow child,置中公式不變。
    // Sidebar 寬度 transition 200ms 是唯一持續動畫,使用者視線跟著寬度走,不會察覺 label 的瞬切。
    // 用 `<ItemIcon>` / `<ItemLabel>` helper,**不直接寫 ItemPrefix wrap StartIcon**——
    // ItemIcon 內部會自動加 `data-prefix-type="icon"`,讓 SidebarProvider 的全域
    // `:has()` prefix-mix 偵測能命中。直接用 ItemPrefix 就會錯過這個 tag,
    // 全域對齊功能對 SidebarMenuButton 路徑失效(曾經發生過的 bug)。
    const content = asChild ? (
      children
    ) : (
      <>
        {StartIcon && <ItemIcon icon={StartIcon} />}
        <ItemLabel>{children}</ItemLabel>
      </>
    )

    const hasSlot = !!inlineActionsSlot
    // Host disabled 時 inline actions(config + slot)整段不渲染,paddingRight 預留一併取消
    // (inline-action.spec.md「宿主 disabled 時不渲染」+ sidebar.spec.md「Host disabled 時|不渲染」)。
    // 必須 render 層 guard:suffix 跟 button 是 sibling(避免巢狀 button),
    // native disabled 的 pointer-events-none 蓋不到 sibling,CSS 層無從繼承。
    // aria-disabled 同步 guard——對齊 cva `aria-disabled:` 樣式支線(asChild 非 button host 自傳)。
    const isDisabled =
      !!props.disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true"
    const hasActions = !isDisabled && (hasSlot || (!!inlineActions && inlineActions.length > 0))

    // 計算 suffix 所佔寬度:N×icon + (N-1)×gap-2(8px),再加後綴與 label 之間的最小距離
    // Slot mode 量插槽實際寬(BL-221 起;之前按 1 icon 預留、多顆由 consumer 用 className 寫死 `!pr-` ——
    // 寫死的那份不跟出現條件走,滑過才出現時收起也佔位)。量的是後綴的內容寬 = 每個子元素的版面外寬加總 + 子元素之間的欄距
    //(lib/layout-box.ts;收起時盒子寬 0、子元素仍照排,量得到)。不用 scrollWidth:它把子元素超出的部分也算進去 ——
    // 2026-12-03 實量 mixed-content 兩顆 16px 動作鈕 + 欄距 8 = 40,scrollWidth 41,字到動作鈕 17 ≠ 右內距 16(row-suffix-first-line 水平段)。
    // 量到之前(第一次 layout 前 / SSR)先按 1 icon 估。
    const iconSz = ICON_SIZE[size ?? "md"]
    const suffixRef = React.useRef<HTMLSpanElement>(null)
    const [slotWidth, setSlotWidth] = React.useState<number | null>(null)
    React.useLayoutEffect(() => {
      const el = suffixRef.current
      if (!hasSlot || !hasActions || !el) return
      const measure = () => {
        if (el.getClientRects().length === 0) return // 收成細列時整段不畫:留著上一次的寬,展開就對
        const kids = Array.from(el.children).filter((c) => c.getClientRects().length > 0)
        if (kids.length === 0 && el.childElementCount > 0) return // 有東西但量不到(例:包了一層 `display: contents`)
        const gap = parseFloat(getComputedStyle(el).columnGap) || 0
        setSlotWidth(kids.reduce((sum, c) => sum + layoutOuterInlineSize(c), 0) + gap * Math.max(0, kids.length - 1))
      }
      measure()
      // 插槽裡的元件自己多畫、少畫幾顆時插槽沒換,只看原有的那幾顆收不到。同步畫:中間不會有一格字壓在動作鈕上
      return watchChildSizes(el, () => flushSync(measure))
      // 停用時整段不畫,啟用才畫出來:插槽沒換也要重新量(產品常把插槽寫成固定一份)
    }, [hasSlot, hasActions, inlineActionsSlot])
    const n = hasSlot ? 1 : (inlineActions?.length ?? 0)
    const suffixContentWidth = hasSlot && slotWidth !== null ? slotWidth : n > 0 ? n * iconSz + (n - 1) * 8 : 0
    // Button 的 paddingRight = loose(後綴到列右緣)+ suffix 寬度 + loose(後綴到 label 的最小距離 = 列的右內距,
    // 2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」—— 修前最後一段是 gap-2 = 8)
    // 用 CSS calc 表達 loose token,不硬寫 px(loose 會隨 density 變)
    // 插槽量到一顆都沒有(元件自己收光了)= 沒有後綴,右邊回到列自己的內距
    const reserves = hasActions && !(hasSlot && slotWidth === 0)
    const hasBadge = !!rowEnd?.hasBadge
    // 並排時(動作常駐)再讓出徽章寬 + 兩者的間距
    const badgeReserve = hasBadge && actionsReveal !== "hover" ? ` + var(--sidebar-menu-badge-w) + ${ROW_END_GAP}` : ""
    const buttonPaddingRight = reserves
      ? `calc(var(--layout-space-loose) + ${suffixContentWidth}px + var(--layout-space-loose)${badgeReserve})`
      : undefined
    // 滑過才出現(actionsReveal="hover")的列尾動作**沒出現不佔位**(2026-12-03 user,BL-221;row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」):
    // 後綴絕對定位、不在列鈕的排版裡,預留在列鈕的右內距 —— 收起時只留 cva 的 loose(字用滿整列),出現時才讓出上面那一段(字截斷讓位)。
    // 出現條件 = 後綴 ItemSuffix hoverGroup="menu-item" 那三條(滑過這一列 / 列裡有鍵盤焦點 / 後綴裡的選單開著),逐字同
    // item-anatomy.tsx SUFFIX_HOVER_REVEAL_BY_GROUP["menu-item"] + SUFFIX_HOVER_REVEAL_BASE(兩邊不同步 = 動作蓋到字或字讓出空位;
    // scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs 量側欄這一列兩態的字寬)。值走 CSS 變數:同一個 calc,出現時才由 class 套上。
    const revealReserve = reserves && actionsReveal === "hover"
    const reportActions = rowEnd?.reportActions
    const fixedActionsWidth = reserves && !revealReserve ? suffixContentWidth : 0
    React.useLayoutEffect(() => {
      if (!hasBadge || !reportActions) return
      reportActions({ width: fixedActionsWidth, iconSize: iconSz })
      return () => reportActions(null)
    }, [hasBadge, reportActions, fixedActionsWidth, iconSz])
    const ownSize = size === contextSize ? null : size
    const reportSize = rowEnd?.reportSize
    React.useLayoutEffect(() => {
      if (!ownSize || !reportSize) return
      reportSize(ownSize)
      return () => reportSize(null)
    }, [ownSize, reportSize])

    const button = (
      <Comp
        ref={ref}
        data-sidebar="menu-button"
        data-active={isActive}
        // 2026-09-24:先前這裡**只有** data-active 這個純樣式 attribute,螢幕閱讀器讀不到
        // 「你現在人在這一頁」—— 當前項在視覺上有底色,對 SR 卻跟其他項完全一樣。
        // aria-current="page" 是這個狀態的標準寫法:
        //   W3C APG Disclosure Navigation 範例的連結就帶它
        //   (https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/)。
        // 它與 aria-selected 是兩件事,WAI-ARIA 1.2 aria-current 的 Note 明文說兩者可以並存:
        //   current = 你現在人在這一頁(已發生的事實);selected = 這個控件裡被挑中的那一項。
        // 側欄導覽要表達的是「你現在在這一頁」,不是「控件裡被挑中的那一項」,所以用 current 不用 selected。
        // 2026-09-25 起一串 SidebarMenu 只佔一個 Tab 停靠點、方向鍵在裡面走(待辦總帳 B9,見上方 SidebarMenu),
        // 但 ARIA 角色仍是 ul / li / button、沒有宣告 grid / tree 這類 composite 角色 → aria-selected 不適用,這條不變。
        // 純 SR 語意,**零視覺變化**。
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          sidebarMenuButtonVariants({ size, variant }),
          // 寫成 class 不寫行內:開了前綴對齊時外層那條「圖示欄 = 固定槽」要蓋得過它
          ownSize && "[--item-icon-size:var(--sidebar-menu-row-icon-size)]",
          revealReserve && "sidebar-inline-room",
          className,
          // 列裡放了 SidebarMenuBadge(同樣絕對定位在列尾)→ 同一條讓出:loose + 徽章寬 + loose(2026-12-03 BL-067;徽章寬由徽章自己量、寫在列上,
          // 見 SidebarMenuBadgeWidthContext;徽章掛上時就量,畫面更新前定案)。不帶條件變體:動作出現時的讓位要蓋得過它;排在 className 後面:列的 px / pr 蓋不掉它。
          hasBadge && "pr-[calc(var(--layout-space-loose)+var(--sidebar-menu-badge-w,0px)+var(--layout-space-loose))]",
        )}
        style={{
          // 這一列自己改了尺寸:細列的置中公式讀這一列的圖示與頭像寬(圖示寬由上面的 class 套用)
          ...(ownSize && {
            ["--sidebar-menu-row-icon-size" as string]: `${iconSz}px`,
            ["--item-avatar-size" as string]: `${AVATAR_SIZE.inline[ownSize]}px`,
          }),
          // SidebarMenuAction 的預留(「sidebar-menu-room」讀它):loose + 動作寬(= 本列 ICON_SIZE)+ loose
          ['--sidebar-menu-action-reserve' as string]: `calc(var(--layout-space-loose) + ${iconSz}px + var(--layout-space-loose)${hasBadge ? " + var(--sidebar-menu-badge-beside, 0px)" : ""})`,
          // 常駐的列尾動作:一直讓出;滑過才出現的:值放變數,出現時才由上面的 class 讓出(見 revealReserve)
          ...(revealReserve
            ? { ['--sidebar-inline-actions-reserve' as string]: buttonPaddingRight }
            : reserves ? { paddingRight: buttonPaddingRight } : null),
          ...style,
        }}
        onClick={handleClick}
        {...props}
        data-sidebar-size={size}
      >
        {content}
      </Comp>
    )

    // Suffix inline actions——絕對定位在 menu-item 右邊,
    // 跟 button 同層(不是 button 的 child,避免巢狀 button)。
    // 容器消費 `ItemSuffix`(item-anatomy.tsx):滑過才出現(`hoverReveal`)的規則只住那一份 ——
    // 2026-09-26 之前這裡另抄了一份同字串,出現方式要跟著 SSOT 改時會漏(M17);它也是「滑過造成的變化一律瞬間」
    //(待辦總帳 L9 / N4(3),motion.spec.md「hover 回饋不做過渡」)的唯一落點。group 用 `menu-item`(上方 SidebarMenuItem 的 group/menu-item)。
    // `:has(:focus-visible)` 而非 `:focus-within`:滑鼠點動作鈕不該讓它常駐,只有鍵盤走到時才顯示(ItemSuffix 同註解)。
    const suffixNode = hasActions ? (
      <ItemSuffix
        ref={suffixRef}
        data-sidebar="menu-inline-actions"
        hoverReveal={actionsReveal === "hover"}
        hoverGroup="menu-item"
        className={cn(
          "absolute top-1/2 -translate-y-1/2",
          "right-[var(--layout-space-loose)]",
          // Icon 模式隱藏(跟 SidebarMenuBadge / SidebarMenuAction 一致)
          "group-data-[collapsible=icon]:hidden",
          // 兩顆動作鈕之間的空隙歸列(2026-09-26,待辦總帳 N53 ①,user:「這些看起來幾乎都是bug」;修法 = R20「讓亮著的地方點得到」):
          // 空隙在滑過時讓列亮著(sidebar.spec.md「Inline actions」段「兩顆動作鈕之間的空隙也算在內」),
          // 點下去卻落在這個容器、列不導覽 —— 看得到亮卻點不到(hit-area-canonical.md「看到亮起來卻點不到」)。
          // 容器本身不接指標,只有裡面可以按的東西接;空隙、以及插槽裡不能按的裝飾都穿到底下的列鈕(列鈕 paddingRight 已讓出這一段)。
          // 指到按鈕上時容器仍是 :hover 的祖先,列的巢狀滑過(上方 cva 的 `~` 選擇器)照舊。
          "pointer-events-none [&_:is(button,a[href],[role=button],[tabindex])]:pointer-events-auto",
        )}
      >
        {hasSlot
          ? inlineActionsSlot
          : inlineActions!.map((action, i) => (
              <ItemInlineAction key={action.label + i} action={action} />
            ))}
      </ItemSuffix>
    ) : null

    // code-quality-allow: long-function — helper fn 結構緊密,拆 sub-fn 會跨 fn 傳 state 反而複雜
    const buttonWithTooltip = tooltip ? (
      (() => {
        const tooltipProps =
          typeof tooltip === "string" ? { children: tooltip } : tooltip
        // 只有版面上的細列出提示(收起來只剩圖示);展開的 Menu 與 Menu 浮層裡都看得到字,不出。
        // 「不出」= 不讓它開(`open={false}`),不是開了再藏:2026-10-14 前寫 TooltipContent `hidden`,Radix 照樣進 open 狀態 →
        // 登記 DismissableLayer(Menu 浮層裡第一下 Esc 被它吃掉、要按兩下才收回)+ aria-describedby 指向跟標籤同字的提示(報讀念兩次)
        // (2026-10-15 r1b 複驗 N3)。永遠包著 Tooltip、只切 `open`:元素樹不換,收合 / 展開時列鈕不重掛、焦點不掉 ——
        // 全 DS 同一條寫法(`../../patterns/element-anatomy/truncated-text.spec.md`「永遠 wrap Tooltip、`open={isTruncated ? undefined : false}`」)。
        const railTooltip = surface.surface === "flow" && surface.state === "collapsed"
        return (
          <Tooltip open={railTooltip ? undefined : false}>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent
              side="right"
              align="center"
              {...tooltipProps}
            />
          </Tooltip>
        )
      })()
    ) : (
      button
    )

    // 圖示、頭像、列尾動作的大小照這一列的尺寸(`size` 蓋過側欄那一份時也是)
    return (
      <RowSizeProvider value={size}>
        {buttonWithTooltip}
        {suffixNode}
      </RowSizeProvider>
    )
  }
)
SidebarMenuButton.displayName = "SidebarMenuButton"

// 同上(見 SidebarGroupAction 上方的遷移說明)。
const SidebarMenuAction = React.forwardRef<
  HTMLButtonElement,
  Omit<ItemInlineActionButtonProps, "size"> & { showOnHover?: boolean }
>(({ className, style, showOnHover = false, ...props }, ref) => {
  const own = React.useRef<HTMLButtonElement>(null)
  const setRef = useComposedRefs<HTMLButtonElement>(own, ref)
  // 同一列有徽章:出現時在自己身上標 data-row-end-shown,徽章看它藏起(同 ItemSuffix hoverReveal;沒有徽章的列不必看)
  const rowEnd = React.useContext(SidebarMenuBadgeWidthContext)
  const swaps = showOnHover && !!rowEnd?.hasBadge
  React.useLayoutEffect(() => (swaps && own.current ? observeRowEndShown(own.current) : undefined), [swaps])
  const sidebarSize = useRowSize()
  return <RowSizeProvider value={rowEnd?.rowSize ?? sidebarSize}><ItemInlineActionButton
    ref={setRef}
    data-sidebar="menu-action"
    // 滑過才出現:沒出現不佔位(BL-221,row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」)—— 兩態與出現條件(滑過這一列 /
    // 列裡有鍵盤焦點 / 它自己的選單開著)只住 item-anatomy.tsx,這裡消費 hoverRevealSelfClassName("menu-item"),與 ItemSuffix hoverReveal 同一份
    // (不包 ItemSuffix:要保留下面跟列鈕的 peer 關係)。列鈕的右內距只在同一組條件下讓出(上方 cva 的 data-hover-reveal 那三條)。
    // 寬交給兩態(收起 0、出現 = 圖示寬):拿掉 primitive 寫在 style 的固定寬,inline style 會蓋過 class。修前只切透明度、列一直預留。
    data-hover-reveal={showOnHover ? "" : undefined}
    style={showOnHover ? { width: undefined, ...style } : style}
    className={cn(
      "absolute right-[var(--layout-space-loose)] top-1/2 -translate-y-1/2",
      "group-data-[collapsible=icon]:hidden",
      showOnHover && hoverRevealSelfClassName("menu-item"),
      showOnHover && "peer-data-[active=true]/menu-button:text-foreground",
      // 當前項旁的動作鈕:靜止已是 foreground(上一行),滑過 / 按下**釘住 foreground**,不讓 ItemInlineActionButton 的
      // `hover:/active:text-fg-secondary` (0,2,0) 把它降回一階(2026-09-25 合成情境量測:淺 #252525→#545454、深 #FFFFFF→#E1E1E1;目前 DS 內無 showOnHover 消費者)。
      // 依據:inline-action.spec.md「Icon 色彩」的階梯 root invariant `fg-muted → fg-secondary → foreground`,滑過只准往前一階;
      // 這顆的靜止已站在最高一階 foreground,沒有下一階可升就留在原地,不得往回掉 ——
      // 同列鈕「選中 × 滑過釘住」的寫法(上方 cva 的 `data-[active=true]:hover:…`)。特異性 (0,3,0) > hover:/active: 的 (0,2,0)。
      showOnHover &&
        "peer-data-[active=true]/menu-button:hover:text-foreground peer-data-[active=true]/menu-button:active:text-foreground",
      className
    )}
    {...props}
  /></RowSizeProvider>
})
SidebarMenuAction.displayName = "SidebarMenuAction"

// SidebarMenuBadge — 重用專案的 Badge 元件,絕對定位在 menu item 右側
// Consumer 傳入 Badge 的所有 props(count / variant / max 等)
// 列鈕替它讓出 `loose + 徽章寬 + loose`(同 SidebarMenuAction;2026-12-03 BL-067):徽章量自己的版面寬(lib/layout-box.ts,
// 祖先縮放 / 抽屜滑入時也是不縮放的寬),經 SidebarMenuBadgeWidthContext 寫到列上;數字變寬(9 → 99+)時 ResizeObserver 重量。
// 細列時徽章 display:none(量不到寬)→ 不回報、留著上一次的寬;那時列鈕右內距由 cva 的 「!pr-0」 歸零,用不到它。
const SidebarMenuBadge = React.forwardRef<
  React.ElementRef<typeof Badge>,
  React.ComponentProps<typeof Badge>
>(({ className, ...props }, ref) => {
  const rowEnd = React.useContext(SidebarMenuBadgeWidthContext)
  const reportWidth = rowEnd?.reportWidth
  const observer = React.useRef<ResizeObserver | null>(null)
  // 掛上 / 拿掉都經 ref(不用 effect):Badge 沒給 count 時不畫(0 照樣畫),之後才出現的徽章也要量得到
  const setRef = useComposedRefs<HTMLSpanElement>(React.useCallback((el: HTMLSpanElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!reportWidth) return
    if (!el) { reportWidth(null); return }
    const measure = () => {
      const width = layoutBorderBox(el).width
      if (width > 0) reportWidth(width)
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    observer.current = new ResizeObserver(measure)
    observer.current.observe(el)
  }, [reportWidth]), ref)
  // 位置交給外層:平常貼列的右緣,跟動作同列時照上方 SidebarMenuBadgeWidthContext 的說明。
  // 藏起只變透明:它絕對定位、不佔位,讀屏照樣念得到(同 styles/base.css `line-end-swap`)
  const actions = rowEnd?.actions
  const beside = (width: number) => `calc(var(--layout-space-loose) + ${width}px + ${ROW_END_GAP})`
  return (
    <span
      className={cn(
        "pointer-events-none absolute right-0 top-1/2 flex -translate-y-1/2 px-[var(--layout-space-loose)]",
        "group-data-[collapsible=icon]:hidden",
        "group-has-[>[data-row-end-shown]]/menu-item:opacity-0", // `>`:只看自己這一列的動作,列裡再放一層選單時不看裡面那幾列的
        actions && FIXED_MENU_ACTION_RESERVE,
      )}
      style={actions ? {
        ["--sidebar-menu-action-reserve" as string]: beside(actions.iconSize),
        ...(actions.width > 0 ? { paddingRight: beside(actions.width) } : null),
      } : undefined}
    >
      <Badge ref={setRef} data-sidebar="menu-badge" className={className} {...props} />
    </span>
  )
})
SidebarMenuBadge.displayName = "SidebarMenuBadge"

// SidebarMenuSkeleton — 對齊 SidebarMenuButton 的 item-layout 公式,支援 sm/md/lg
// 沒傳 size 就從 context 繼承,確保 loading 狀態跟實際 item 同高不跳動:圖示與字那一條都放在一行高格子裡(同真的列的 ItemPrefix / 第一行字),
// 列高才是「上下留白 + 一行字」;直接放 16 高的條,每列矮 2 到 5px,載入完成時整串往下移
const sidebarMenuSkeletonVariants = cva(
  [
    "flex items-start gap-2",
    "px-[var(--layout-space-loose)]",
  ],
  {
    variants: {
      // 消費 ROW_PADDING_BY_SIZE SSOT(跟 SidebarMenuButton 同一份;字級也要,一行高 `1lh` 由它決定)
      size: ROW_PADDING_BY_SIZE,
    },
    defaultVariants: { size: "md" },
  }
)

const SidebarMenuSkeleton = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    showIcon?: boolean
  } & VariantProps<typeof sidebarMenuSkeletonVariants>
>(({ className, showIcon = false, size: sizeProp, ...props }, ref) => {
  const { size: contextSize } = useSidebar()
  const size = sizeProp ?? contextSize
  const width = React.useMemo(() => {
    return `${Math.floor(Math.random() * 40) + 50}%`
  }, [])

  return (
    <div
      ref={ref}
      data-sidebar="menu-skeleton"
      className={cn(sidebarMenuSkeletonVariants({ size }), className)}
      {...props}
    >
      {showIcon && (
        <ItemPrefix>
          <Skeleton data-sidebar="menu-skeleton-icon" style={{ width: ICON_SIZE[size ?? "md"], height: ICON_SIZE[size ?? "md"] }} />
        </ItemPrefix>
      )}
      <span className="line-slot flex-1" style={{ maxWidth: width }}>
        <Skeleton className="h-4 w-full" data-sidebar="menu-skeleton-text" />
      </span>
    </div>
  )
})
SidebarMenuSkeleton.displayName = "SidebarMenuSkeleton"

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const sidebarMeta = {
  component: 'Sidebar',
  family: 1, // Family 1(Menu item layout)消費者 — 對齊 sidebar.spec.md frontmatter family: 1(SidebarMenuButton rows 消費 item-anatomy;同 tree-view.tsx 慣例)
  variants: {
    default: { when: '標準導覽 row,參與 single-selection' },
    meta: { when: 'Section 底部命令 row(Show more / 新增),不參與 selection' },
  },
  sizes: {
    sm: { px: 28, when: '緊湊空間:用 md 真的放不下時;對話框的左導覽平常也用 md' },
    md: { px: 32, when: '預設 — 應用程式主導覽' },
    lg: { px: 36, when: '重要主導覽 / icon-prominent workspace switcher' },
  },
  // 'selected' = nav 當前項(data-[active=true] → bg-neutral-selected 灰底家族;2026-07-07 meta 詞彙統一補列);
  // 'active' 移除 — 全檔無 Tailwind 按壓 utility(內嵌 SidebarTrigger 的按壓屬 Button meta,同 Notice/Alert
  // 排除內嵌 dismiss Button 慣例;2026-07-07 對抗稽核抓 doc-claim ≠ code 補修)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-neutral-hover', 'bg-neutral-selected', 'bg-surface', 'bg-transparent'],
    fg: ['text-fg-muted', 'text-fg-secondary', 'text-foreground'],
    ring: ['focus-ring-inset'],
  },
  defaultSize: 'md',
} as const

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
  useSidebarSurface,
}
