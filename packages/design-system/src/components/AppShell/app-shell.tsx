// @benchmark-cited: 2026-05-19 — Mantine AppShell / Ant Layout / Material 3 Drawer / Atlassian Navigation System cite in app-shell.spec.md frontmatter.(來源:https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/apps/mantine.dev/src/pages/core/app-shell.mdx#L64-L70 https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/layout/index.en-US.md#L50-L54 https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/components/NavigationDrawer.md https://atlassian.design/components/navigation-system/examples)
/**
 * AppShell — web service page-level layout primitive。
 *
 * 組合 Menu(`Sidebar`)+ ChromeHeader + Main + Right panel(`AppShellAside`)+ AI agent(`AgentPanel`)成完整 page shell。
 * SSOT 邊界:本 composite own slot composition + layout mode + 四區版面(誰並排、誰變浮層、誰暫藏、可拉上限、寬度紀錄、水平捲動);
 * 不 own sidebar / header / AI agent 面板內容的視覺(各自 spec own)。
 *
 * ── 消費的 SSOT ──
 * - 四區版面規則:`app-shell.spec.md`「版面規則」(user 2026-10-14 規格);計算全部經 `./layout-model.ts` 的 `reduceLayout` / `deriveLayout`
 *   (本檔不算任何版面數字,只量寬度、轉交動作、把結果交給面板 —— 判定表 `scripts/tests/test-app-shell-layout-model.mjs` 檢查這件事)
 * - 面板登記契約:`./app-shell-context.ts`(三個面板怎麼交出設定、拿回顯示方式)
 * - 拖寬把手:`patterns/resize-handle`(Right panel 左緣;Menu 與 AI agent 的把手在各自元件裡)
 * - 細列寬 `--sidebar-width-icon`、浮層另一側留白 `--layout-space-viewport-inset`、Menu 預設初始寬 `--sidebar-width`:量實際寬,不寫死
 *   (Menu 與 Right panel 沒設時的最小寬是本檔常數 `PANEL_WIDTH_MIN_DEFAULT` = 240,值住 `lib/content-block-width.ts`,不是 token)
 * - Header:`patterns/header-canonical` ChromeHeader;Aside body:ScrollArea
 *
 * 對齊 Mantine AppShell compound API + Ant Layout slot 模式(per spec.md frontmatter cite)。
 *
 * Spec SSOT:`components/AppShell/app-shell.spec.md`
 */

import * as React from 'react'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { ChromeHeader, ChromeHeaderDefaultRoleContext } from '@/design-system/patterns/header-canonical/chrome-header'
import { ResizeHandle } from '@/design-system/patterns/resize-handle/resize-handle'
import { cn } from '@/lib/utils'
import { useLatest } from '@/design-system/hooks/use-latest'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { dsDevWarn, useDevEffect } from '@/design-system/lib/dev-warnings'
import { whenLaidOut } from '@/design-system/lib/when-laid-out'
import { CONTENT_BLOCK_WIDTH_MIN } from '@/design-system/lib/content-block-width'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import {
  PANEL_PLACEMENT_ORDER,
  defaultMenuWidthRange,
  deriveLayout,
  reduceLayout,
  resolveDisplayedWidth,
  resolveFocusAfterLayoutChange,
  validatePanelWidthRange,
  type AppShellPanelId,
  type LayoutAction,
  type LayoutResult,
  type LayoutState,
  type PanelDisplay,
  type PanelWidthRange,
} from './layout-model'
import {
  AppShellPanelsContext,
  AppShellRegistryContext,
  useAppShellPanel,
  useKeepWhileHidden,
  type AppShellPanelHandle, type AppShellRegistry, type PanelWidthCallbacks, type PanelWidthRegistration,
} from './app-shell-context'
import { AppShellAgentHost, AppShellCoexistenceFrame, useAppShellCoexistence, type AppShellCoexistence } from './app-shell-coexistence'
import { SkipToMain } from './app-shell-skip-link'
import { AsideFocusReturn, recordAsideOpener } from './app-shell-aside-focus'
import { useAsideShortcut } from './app-shell-aside-shortcut'
import { AppShellAsideHeaderContent } from './app-shell-aside-header'; import { hasSlotContent } from '@/design-system/lib/slot-content' // 同一行:本檔在凍結名單(行數只准縮)

export type { PanelDisplay, PanelWidthRange, AppShellCoexistence }

// ── Types ────────────────────────────────────────────────────────────────────

type AppShellLayout = 'primary-sidebar' | 'primary-header'

export interface AppShellProps extends React.HTMLAttributes<HTMLDivElement> {
  /** primary-sidebar(header = 當前頁 local toolbar)| primary-header(多一條跨頁 globalHeader);預設 primary-sidebar */
  layout?: AppShellLayout
  /**
   * **必填**:Main 的最小寬(px)。Main 不能拖寬、始終保留這個寬,並填滿並排面板沒用到的空間(「版面規則」§1;user 2026-10-14 U:5)。
   * DS 不替產品挑預設(AI 建議,工程決定)。設值時照「版面規則」§8 消費者指引:Main 最小寬 + 細列寬 + 每一種 Right 內容的最小寬
   * ≤ 產品要支援的最窄 desktop 版面寬,水平捲軸就幾乎不會出現。
   */
  mainMinWidth: number
  /** Menu(應傳 `<Sidebar>` primitive,per Consumer 紀律;型別 optional 不機械強制,對齊 spec「應」措辭)*/
  sidebar?: React.ReactNode
  /**
   * Local page header(永遠 render 在 main column 頂部,當前頁 actions / breadcrumb / page-level filter)。
   * 兩 layout mode 都會 render 此 slot — `primary-header` mode 多了 globalHeader 在上方,
   * **不取代** local header(per 2026-05-20 user clarification「primary-header = primary-sidebar + 一條 global header」)。
   */
  header?: React.ReactNode
  /**
   * Global header(僅 `primary-header` mode render)。橫跨整 viewport 的頂部 bar:
   * account avatar / workspace switcher / global search / notifications。
   * `primary-sidebar` mode 傳此 prop 會被忽略。
   */
  globalHeader?: React.ReactNode
  /** Right panel(`<AppShellAside>` sub-component);可選 */
  aside?: React.ReactNode
  /** Right panel 開關紀錄(受控);省略 = 非受控,初值關閉 */
  asideOpen?: boolean
  onAsideOpenChange?: (open: boolean) => void
  /** AI agent(`<AgentPanelDock>{({ close }) => <AgentPanel onClose={close}>…</AgentPanel>}</AgentPanelDock>`);可選 */
  agent?: React.ReactNode
  /** Main content;`<main>` landmark + padding=0 */
  children: React.ReactNode
  /**
   * Menu 浮層(Sheet)的 portal 目的地;省略 = document.body。AppShell 撐滿視窗(正常用法)時兩者是同一個範圍,不用傳。
   * AppShell 放在帶 transform、比視窗小的容器裡(story 的「模擬瀏覽器畫布」、嵌入式預覽)時傳那個容器:Menu 浮層與它的遮罩以容器為準,
   * 不會跑出畫布 —— AI agent 浮層本來就以 AppShell 根節點定位(「版面規則」§9)。同 `DialogContent` / `SheetContent` 的 `portalContainer`
   * (2026-10-15 r1b 複驗 F10)。
   */
  portalContainer?: HTMLElement | null; /** 並存的設定(2026-11-29,BL-080;`app-shell.spec.md`「API skeleton」`coexistence` 段)。`maskContainer` = 並存的宿主:有網址、與 AI agent 並存的 Dialog / FileViewer 的遮罩要蓋的範圍,`useAppShell().coexistence.maskContainer` 回的就是它。省略 = `portalContainer`(再沒傳 = document.body);`null` = document.body。宿主比 Menu 浮層容器大時傳:平台 App Bar 在 AppShell 左側 —— Menu 浮層要從 AppShell 左緣開始(「版面規則」§9),`portalContainer` 只能傳 App Bar 右邊那一塊,宿主是含 App Bar 的整頁。包在 `coexistence` 下:攤平的 `maskContainer` 會被讀成 Menu 浮層遮罩的容器。 */ coexistence?: { maskContainer?: HTMLElement | null }; /** 內建「跳到主要內容」(2026-12-01,BL-140;`app-shell.spec.md`「Keyboard shortcuts」Skip-to-main 列)。預設 true = AppShell 自己畫在根節點最前面;AppShell 外還有可聚焦的東西排在它前面(平台 App Bar 在左側 / 上方)時傳 false,改把根出口的 `<SkipToMain />` 放在那些東西之前,讓它仍是整頁的 Tab 第一站。 */ skipToMain?: boolean
}

export interface AppShellAsideProps {
  /** Required:`<aside aria-label>` 與標題列文字 */
  title: string
  /**
   * 目前顯示的內容類型(同一類型的不同資料共用寬度設定與寬度紀錄;「版面規則」§1)。省略 = `'default'`。
   * 換成另一種內容時:使用者主動換的,在同一個事件裡呼叫 `useAppShell().requestAside(新類型)`(會走 §4 的連帶關閉);
   * 沒呼叫 = 內容自己變的(U:11,不連帶關閉任何面板)。
   */
  contentType?: string
  /** 這種內容類型的最小 / 初始 / 最大寬(px);省略 = DS 預設 240 / 320 / 640(240 與 Menu 沒設時的最小寬是同一個常數)。 */
  widthRange?: PanelWidthRange
  /** 產品自存的寬度紀錄(重新整理後還原);只在這種內容類型還沒有紀錄時使用。DS 不存寬度(§7)。 */
  defaultWidth?: number
  /** 一次調整寬度結束時的新紀錄(拖曳放開且有位移、鍵盤每按一下;只點一下不發)。要跨重新整理記住就存這個值。 */
  onWidthCommit?: (width: number) => void
  /**
   * 標頭分頁列(2026-12-11,BL-427;`app-shell.spec.md`「Aside 標頭」、`header-canonical.spec.md`「tabsSlot 連動」):轉給標頭的 ChromeHeader,
   * 標題那一列下面多一列分頁(分隔線改由分頁列畫、跨滿面板寬)。傳 `<TabsList size="sm">…</TabsList>`;`<Tabs className="contents">` 包住整個
   * `<AppShellAside>`(TabsList 與放在 children 裡的 TabsContent 要在同一個 Tabs 底下;`contents` 讓 aside 仍是版面列的直接子節點)。同 SheetHeader / DialogHeader 的 `tabsSlot`。
   */
  tabsSlot?: React.ReactNode
  /**
   * 標頭右側操作(2026-12-11,BL-427):排在 × 左邊,兩者之間 DS 自動放分隔線(`action-bar.spec.md`「五、分隔線規則」第 3 條;
   * 同 SheetHeader / DialogHeader 的 `actions`)。只傳按鈕,標題列的控件一律 `size="sm"`、預設 `variant="text"`。
   */
  actions?: React.ReactNode
  /** 標題的下限(px;BL-710):空間不足時標題先縮到這個寬,再窄才輪到右側操作被擠(`action-bar.spec.md`「搜尋框 / 標題」下限列;同 Calendar 的 `titleMinWidth`)。省略 = 由 `widthRange.min` 推導,面板在 widthRange 裡任一寬 × 都在面板內;算式與自訂時要自己保證的條件住 `app-shell.spec.md`「Aside 標頭」。 */
  titleMinWidth?: number
  /** Children content */ children: React.ReactNode
  /** 選填的底部區(2026-12-01,BL-147;`app-shell.spec.md`「Aside body padding」同一條 Pattern B):放在捲動區之外、不跟著捲(例:討論串的輸入盒);內容與內距由產品自帶。 */ footer?: React.ReactNode
  className?: string
}

// ── Context(public:`useAppShell`)─────────────────────────────────────────────

interface AppShellContextValue {
  layout: AppShellLayout
  /** Right panel 的開關紀錄。 */
  asideOpen: boolean
  /** 改 Right panel 的開關紀錄;打開 = 使用者主動要求 Right 顯示內容(走 §4)。 */
  setAsideOpen: (open: boolean) => void
  /**
   * 使用者主動要求 Right panel 顯示內容(「版面規則」§4):關著就打開;開著時切到 `contentType`(省略 = 目前的內容類型,例如換看另一筆同類資料)。
   * Main、Right「新內容」、已開啟 AI agent 的最小寬(+ 細列)合計超過版面寬 → 關閉 AI agent。
   */
  requestAside: (contentType?: string) => void
  /**
   * 使用者在 AI agent 裡點了導向 Main 的東西(內部連結、「確認前往」)時呼叫,和產品自己的導航放在同一個事件裡
   * (「版面規則」§4 末條、`../AgentPanel/agent-panel.spec.md`「浮層時從代理導向 Main」;D:23):
   * AI agent 是浮層 → 收起(開關紀錄變關,對話與草稿保留),焦點在它裡面時回 `#app-shell-main`;並排 → 什麼都不動。
   * 目標是 modal 時,Dialog 開啟時自己聚焦(AppShell 不搶已經被接走的焦點)。
   */
  navigateFromAgent: () => void
  /** 各區此刻的顯示方式(並排 / 浮層 / 暫藏 / 關閉;`layout-model.ts` `PanelDisplay`)。 */
  display: Record<AppShellPanelId, PanelDisplay>
  coexistence: AppShellCoexistence // 並存 modal 的定位框與常駐節點(./app-shell-coexistence.tsx;2026-11-28)
}

const AppShellContext = React.createContext<AppShellContextValue | null>(null)

function useAppShell(): AppShellContextValue {
  const ctx = React.useContext(AppShellContext)
  if (!ctx) throw new Error('useAppShell / AppShellAside must be used within <AppShell>')
  return ctx
}

// ── 預設值(產品沒設時;「版面規則」§1)──────────────────────────────────────────

/** Menu 與 Right panel 沒設時共用的最小寬(px),兩者同一個 240(來源與原話見 `../Sidebar/sidebar.spec.md`「尺寸規範」);2026-12-19 起值住 `../../lib/content-block-width.ts`(Columns 每一塊的下限也是它,兩個讀者必須一起變,BL-724)。
 * 2026-11-13 前是 token `--sidebar-width-min`:只有本檔在讀、不隨密度變、產品不讀,不符合開 token 的條件(`../../tokens/token-system.spec.md` 第 0 題)→ 收回成常數(畫面零差異)。 */
const PANEL_WIDTH_MIN_DEFAULT = CONTENT_BLOCK_WIDTH_MIN
/** Right panel 預設初始 / 最大寬(沿用 2026-10-14 前的 ASIDE_WIDTH_DEFAULT / MAX;最小寬預設 = 上面的 PANEL_WIDTH_MIN_DEFAULT)。 */
const ASIDE_WIDTH_DEFAULT = 320
const ASIDE_WIDTH_MAX = 640
const PANEL_RESIZE_KEY_STEP = 16
const DEFAULT_CONTENT_TYPE = 'default'
/** 還沒登記的面板在模型裡的佔位設定(開關一定是關,不參與任何計算)。 */
const PLACEHOLDER_RANGE: PanelWidthRange = { min: 1, initial: 1, max: 1 }

// ── 量 token 的實際寬(細列 / 浮層留白 / Menu 預設初始寬)────────────────────────────

interface TokenWidths {
  rail: number
  edgeGap: number
  sidebarInitial: number
}

const TOKEN_PROBES: ReadonlyArray<[keyof TokenWidths, string]> = [
  ['rail', 'var(--sidebar-width-icon)'],
  ['edgeGap', 'var(--layout-space-viewport-inset)'],
  ['sidebarInitial', 'var(--sidebar-width)'],
]

/** 量之前的猜測值(token 的預設值;第一格畫面之前就會被實測值取代)。 */
const TOKEN_GUESS: TokenWidths = { rail: 48, edgeGap: 48, sidebarInitial: 240 }

// Skip-to-main link(a11y WCAG 2.4.1)住 ./app-shell-skip-link.tsx(2026-11-28 原封搬出)

// ── 版面引擎(只接線,規則全在 layout-model.ts)──────────────────────────────────

interface Registered {
  registration: PanelWidthRegistration
  callbacks: React.MutableRefObject<PanelWidthCallbacks>
}

interface OpenOwner {
  open: boolean
  setOpen: React.MutableRefObject<(open: boolean) => void>
}

/** 模型自己的狀態(寬度紀錄、內容類型、Menu 浮層旗標、版面寬);開關由各自的主人持有,每次 render 讀回來。 */
interface ModelOwned {
  availableWidth: number | null
  contentType: Record<AppShellPanelId, string>
  widthConfig: Record<AppShellPanelId, Record<string, PanelWidthRange>>
  records: Record<AppShellPanelId, Record<string, number>>
  menuOverlayActive: boolean
}

const INITIAL_MODEL: ModelOwned = {
  availableWidth: null,
  contentType: { menu: DEFAULT_CONTENT_TYPE, right: DEFAULT_CONTENT_TYPE, agent: DEFAULT_CONTENT_TYPE },
  widthConfig: {
    menu: { [DEFAULT_CONTENT_TYPE]: PLACEHOLDER_RANGE },
    right: { [DEFAULT_CONTENT_TYPE]: PLACEHOLDER_RANGE },
    agent: { [DEFAULT_CONTENT_TYPE]: PLACEHOLDER_RANGE },
  },
  records: { menu: {}, right: {}, agent: {} },
  menuOverlayActive: false,
}

/** 量之前用的版面寬:第一格畫面之前 layout effect 就會量到實際寬,這個值只活在第一次 render。 */
const guessAvailableWidth = () => (typeof window === 'undefined' ? 1440 : window.innerWidth)

const PANEL_SELECTOR = (panel: AppShellPanelId) => `[data-app-shell-panel="${panel}"]`

/** 焦點此刻在哪一區(K7 焦點後備要知道「被收掉的面板裡是不是正握著焦點」)。 */
function focusedPanel(): AppShellPanelId | 'main' | null {
  const active = typeof document === 'undefined' ? null : document.activeElement
  if (!active || active === document.body) return null
  for (const panel of PANEL_PLACEMENT_ORDER) {
    for (const el of Array.from(document.querySelectorAll(PANEL_SELECTOR(panel)))) {
      if (el.contains(active)) return panel
    }
  }
  return document.getElementById('app-shell-main')?.contains(active) ? 'main' : null
}

/**
 * 由 AppShell 收掉面板的動作(視窗變化、內容變化、§4 連帶關閉、§4 末條「從 AI agent 導向 Main」):焦點若在被收掉的面板裡 → 回 Main(K7;
 * 導向 Main 那一條同時是 agent-panel.spec「目標是頁面時把焦點交給 Main」)。使用者自己關的(×、開關、Esc)不在此列。
 */
const LAYOUT_CAUSED: ReadonlySet<LayoutAction['type']> = new Set(['resize', 'set-main-min-width', 'set-content-type', 'request-right', 'navigate-main-from-agent'])

/** 收回登記:還是自己登記的那一筆才拿掉(已經換人就不動) */
function unregister<P extends string, T>(
  ref: React.MutableRefObject<Partial<Record<P, T>>>,
  setState: React.Dispatch<React.SetStateAction<Partial<Record<P, T>>>>,
  panel: P,
  entry: T,
) {
  const without = (all: Partial<Record<P, T>>) => {
    if (all[panel] !== entry) return all
    const rest = { ...all }
    delete rest[panel]
    return rest
  }
  if (ref.current[panel] !== entry) return
  ref.current = without(ref.current)
  setState(without)
}

function useAppShellLayoutEngine(options: {
  mainMinWidth: number
  asideOpen: boolean
  setAsideOpenOwner: (open: boolean) => void
}) {
  const { mainMinWidth, asideOpen, setAsideOpenOwner } = options
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const probeRef = React.useRef<HTMLDivElement | null>(null)
  const [model, setModel] = React.useState<ModelOwned>(INITIAL_MODEL)
  const [widthRegs, setWidthRegs] = React.useState<Partial<Record<AppShellPanelId, Registered>>>({})
  const [openOwners, setOpenOwners] = React.useState<Partial<Record<'menu' | 'agent', OpenOwner>>>({})
  const [menuHasRail, setMenuHasRail] = React.useState(false)
  const [tokens, setTokens] = React.useState<TokenWidths>(TOKEN_GUESS)
  const [live, setLive] = React.useState<{ panel: AppShellPanelId; width: number } | null>(null)
  const [dragging, setDragging] = React.useState<AppShellPanelId | null>(null)

  // 這兩份只由登記與收回的那一刻寫(同一刻也改 state),重畫不寫:重畫寫會把剛收回的又放回去
  const widthRegsRef = React.useRef(widthRegs)
  const openOwnersRef = React.useRef(openOwners)
  const setAsideOpenOwnerRef = useLatest(setAsideOpenOwner)

  // ── 這一格的模型狀態:模型自己的欄位 + 開關(讀各自的主人)+ 量到的寬 ──
  const records = React.useMemo(() => {
    // 受控紀錄(AgentPanel `width`)就是那種內容類型的紀錄
    const merged = { menu: { ...model.records.menu }, right: { ...model.records.right }, agent: { ...model.records.agent } }
    for (const panel of PANEL_PLACEMENT_ORDER) {
      const reg = widthRegs[panel]?.registration
      if (reg?.width !== undefined) merged[panel][reg.contentType] = reg.width
    }
    return merged
  }, [model.records, widthRegs])
  const state: LayoutState = {
    availableWidth: model.availableWidth ?? guessAvailableWidth(),
    mainMinWidth,
    railWidth: menuHasRail && widthRegs.menu ? tokens.rail : 0,
    overlayEdgeGap: tokens.edgeGap,
    open: {
      menu: !!widthRegs.menu && !!openOwners.menu?.open,
      right: !!widthRegs.right && asideOpen,
      agent: !!widthRegs.agent && !!openOwners.agent?.open,
    },
    contentType: model.contentType,
    widthConfig: model.widthConfig,
    records,
    menuOverlayActive: model.menuOverlayActive,
  }
  const stateRef = useLatest(state)
  const layout: LayoutResult = deriveLayout(state)

  // ── 動作:一律經 reduceLayout;開關的變化交還給各自的主人 ──
  // K7 焦點後備在**動作當下**判定(用模型算出的下一個狀態):開關的主人要再 render 一次才回報新開關,等 render 後再看會看到舊的。
  // 記的是「焦點原本在哪一區」,搬的時候才分得出焦點還在那一區(該搬)還是已經被別的東西接走(不搶)
  const focusMainFromRef = React.useRef<AppShellPanelId | null>(null)
  const asideOpenerRef = React.useRef<HTMLElement | null>(null)
  const dispatch = React.useCallback((action: LayoutAction) => {
    if (action.type === 'request-right') recordAsideOpener(asideOpenerRef)
    const before = stateRef.current
    const next = reduceLayout(before, action)
    stateRef.current = next
    if (LAYOUT_CAUSED.has(action.type)) {
      const focused = focusedPanel()
      if (focused && focused !== 'main' && resolveFocusAfterLayoutChange({ focusedPanel: focused, displayAfter: deriveLayout(next).display }) === 'main') {
        focusMainFromRef.current = focused
      }
    }
    setModel((m) => ({
      ...m,
      availableWidth: next.availableWidth,
      contentType: next.contentType,
      widthConfig: next.widthConfig,
      records: next.records,
      menuOverlayActive: next.menuOverlayActive,
    }))
    if (next.open.menu !== before.open.menu) openOwnersRef.current.menu?.setOpen.current(next.open.menu)
    if (next.open.agent !== before.open.agent) openOwnersRef.current.agent?.setOpen.current(next.open.agent)
    if (next.open.right !== before.open.right) setAsideOpenOwnerRef.current(next.open.right)
    return next
  }, [setAsideOpenOwnerRef, stateRef])

  // K7:AppShell 把焦點所在的面板收掉了 → 回 #app-shell-main(lib/overlay-focus-return.ts 的同一個後備)。
  // 收起的是 AI agent 浮層時,Main 身上的 inert 要等 AgentPanel 的並存 effect 清理才拿掉 —— 而 AI agent 的開關由 Dock 經 layout effect
  // 登記回來,AppShell 要再一次 commit 才算出「關閉」,那之前 Main 仍是 inert、focus() 會落空(2026-10-14 實測:點 AI agent 裡的連結,焦點掉到 body)。
  // 所以 Main 還在 inert 底下時,等解除的那一刻(看那個屬性,不數影格:產品晚一點才真的關掉面板,也等得到;BL-1390)。
  // 解除時焦點在 body、還在被收掉的那一區 → 搬;在別的地方(例:從 AI agent 導向的目標是 modal,Dialog 開啟時自己聚焦)→ 不搶。
  const focusMainWaitRef = React.useRef<MutationObserver | null>(null)
  React.useEffect(() => {
    const from = focusMainFromRef.current
    if (!from) return
    focusMainFromRef.current = null
    focusMainWaitRef.current?.disconnect()
    const attempt = () => {
      focusMainWaitRef.current?.disconnect()
      const main = document.getElementById('app-shell-main')
      if (!main) return
      const active = document.activeElement
      const stillThere = Array.from(document.querySelectorAll(PANEL_SELECTOR(from))).some((el) => el.contains(active))
      if (active && active !== document.body && active !== main && !stillThere) return
      const covered = main.closest('[inert]')
      if (!covered) {
        // 產品攔下來沒關面板,之後版面變寬、面板變回並排也會解除 → 面板還看得到就不搬
        const { display } = deriveLayout(stateRef.current)
        if (resolveFocusAfterLayoutChange({ focusedPanel: from, displayAfter: display }) === 'main') main.focus({ preventScroll: true })
        return
      }
      focusMainWaitRef.current = new MutationObserver(attempt)
      focusMainWaitRef.current.observe(covered, { attributeFilter: ['inert'] })
    }
    attempt()
  })
  React.useEffect(() => () => focusMainWaitRef.current?.disconnect(), [])

  // ── 量:版面寬(ResizeObserver 量 AppShell 根節點看得到的寬,不量 window、不含水平捲出去的部分;§1)與 token 實際寬 ──
  React.useLayoutEffect(() => {
    const root = rootRef.current
    const probe = probeRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const measureRoot = () => {
      const w = root.clientWidth // 沒有版面時量到的 0 不代表任何事(同 AgentPanel / AgentConversation 的守衛)
      if (w > 0 && w !== stateRef.current.availableWidth) dispatch({ type: 'resize', availableWidth: w })
    }
    const measureTokens = () => {
      if (!probe) return
      const next = { ...TOKEN_GUESS }
      for (const [key] of TOKEN_PROBES) {
        const el = probe.querySelector<HTMLElement>(`[data-token-probe="${key}"]`)
        const w = el?.getBoundingClientRect().width ?? 0
        if (w > 0) next[key] = w
      }
      setTokens((prev) => (TOKEN_PROBES.every(([k]) => prev[k] === next[k]) ? prev : next))
    }
    measureTokens()
    measureRoot()
    const ro = new ResizeObserver(whenLaidOut(root, (entries: ResizeObserverEntry[]) => {
      if (entries.some((e) => e.target === root)) measureRoot()
      if (entries.some((e) => e.target !== root)) measureTokens()
    }))
    ro.observe(root)
    // token 隨密度變,細列寬還隨側欄的 size 變(48 / 52 / 64 / 68,sidebar.spec.md「尺寸規範」):探針的尺寸一變就重量
    if (probe) for (const el of Array.from(probe.children)) ro.observe(el)
    return () => ro.disconnect()
  }, [dispatch, stateRef])

  // Main 最小寬換了(例:換頁)= 系統重排:模型讀的是 props(每次 render 現讀),這裡只為了讓 K7 焦點後備跑一次
  //(焦點所在的面板因此被暫藏時回 Main;動作經 reduceLayout,判定表 `set-main-min-width`)
  const prevMainMinWidthRef = React.useRef(mainMinWidth)
  React.useLayoutEffect(() => {
    if (prevMainMinWidthRef.current === mainMinWidth) return
    prevMainMinWidthRef.current = mainMinWidth
    dispatch({ type: 'set-main-min-width', mainMinWidth })
  }, [mainMinWidth, dispatch])

  // ── 開 Right = 使用者主動要求(U:12;已關閉的面板不會自動重開,U:11 —— 所以「打開」一定是使用者)──
  const pendingRequestRef = React.useRef<string | null>(null)
  /** 使用者剛要求 Right 顯示內容:這次排好之後,若它被水平捲出看得到的範圍,捲到看得到(§8 末條,AI 推導;原則 D:31)。 */
  const revealRightRef = React.useRef(false)
  const prevAsideOpenRef = React.useRef(asideOpen)
  React.useLayoutEffect(() => {
    const was = prevAsideOpenRef.current
    prevAsideOpenRef.current = asideOpen
    if (asideOpen && !was) revealRightRef.current = true
    if (asideOpen && !was && widthRegsRef.current.right) {
      pendingRequestRef.current = null
      dispatch({ type: 'request-right', contentType: widthRegsRef.current.right.registration.contentType })
    }
  }, [asideOpen, dispatch])

  // 使用者要求的 Right 必須端到眼前(原則:user D:12 問句、AI D:31 確認,app-shell.spec.md「版面規則」開頭;本條是 §8 的 AI 推導):
  // Right 放不下仍並排(§3)時殼會水平捲,新開的 Right 可能落在捲軸右邊、只露出一截。排好之後(Right 已經畫出來)把唯一的捲動容器
  // 捲到 Right 整個看得到 —— 只捲 AppShell 自己的捲動容器(不用 scrollIntoView:它會連帶捲動頁面 / 文件)。
  // 右緣對齊看得到的右緣;Right 比看得到的範圍還寬時(DS 不為過小視窗設計)以左緣為準。
  // 等到下一個影格才量:這次要求在同一輪可能還會連帶排版(§4 關 AI agent、換內容類型後重新登記寬度),要量排完的樣子。
  // 之後 Menu 的寬度過渡讓內容變窄時,瀏覽器把捲動位置夾回最大值,Right 仍貼右緣(放不下時 Menu 只會變窄,不會變寬)。
  const revealFrameRef = React.useRef(0)
  React.useLayoutEffect(() => {
    if (!revealRightRef.current) return
    if (!asideOpen) { revealRightRef.current = false; return }
    if (revealFrameRef.current) return
    revealFrameRef.current = requestAnimationFrame(() => {
      revealFrameRef.current = 0
      if (!revealRightRef.current) return
      const root = rootRef.current
      const aside = root?.querySelector<HTMLElement>(`aside${PANEL_SELECTOR('right')}`)
      const scroller = root?.querySelector<HTMLElement>('[data-app-shell-scroll]')
      if (!aside || !scroller) return // Right 還沒畫出來(內容類型還在登記)→ 下一次 commit 再排
      revealRightRef.current = false
      const view = scroller.getBoundingClientRect()
      const box = aside.getBoundingClientRect()
      const overRight = box.right - view.right
      const overLeft = view.left - box.left
      if (overRight > 0) scroller.scrollLeft += Math.min(overRight, box.left - view.left)
      else if (overLeft > 0) scroller.scrollLeft -= overLeft
    })
  })
  React.useEffect(() => () => { if (revealFrameRef.current) cancelAnimationFrame(revealFrameRef.current) }, [])

  const untilRemoved = useKeepWhileHidden()
  const registry = React.useMemo<AppShellRegistry>(() => ({
    asideOpenerRef,
    registerWidth: (panel, registration, callbacks) => {
      const problem = validatePanelWidthRange(registration.widthRange)
      if (problem) {
        if (process.env.NODE_ENV !== 'production') dsDevWarn('app-shell/panel-width-range-invalid', `[AppShell] ${panel} 內容類型「${registration.contentType}」的寬度設定不合法 —— ${problem}(「版面規則」§1)`)
        return () => {}
      }
      const entry: Registered = { registration, callbacks }
      widthRegsRef.current = { ...widthRegsRef.current, [panel]: entry }
      setWidthRegs((prev) => ({ ...prev, [panel]: entry }))
      // 設定併進模型(累積:換回舊類型時仍查得到它的最小寬)+ 產品自存的紀錄當成這種類型的紀錄(還沒有時)
      const s = stateRef.current
      const widthConfig = { ...s.widthConfig, [panel]: { ...s.widthConfig[panel], [registration.contentType]: registration.widthRange } }
      const seeded = registration.defaultWidth !== undefined && s.records[panel][registration.contentType] === undefined
      const recordsNext = seeded
        ? { ...s.records, [panel]: { ...s.records[panel], [registration.contentType]: registration.defaultWidth as number } }
        : s.records
      stateRef.current = { ...s, widthConfig, records: recordsNext }
      setModel((m) => ({
        ...m,
        widthConfig: { ...m.widthConfig, [panel]: { ...m.widthConfig[panel], [registration.contentType]: registration.widthRange } },
        records: seeded ? { ...m.records, [panel]: { ...m.records[panel], [registration.contentType]: registration.defaultWidth as number } } : m.records,
      }))
      // 內容類型換了:使用者在同一個事件裡要求過這種內容 → 走 §4;沒有 → 內容自己變的(U:11)
      if (stateRef.current.contentType[panel] !== registration.contentType) {
        const requested = panel === 'right' && pendingRequestRef.current === registration.contentType && stateRef.current.open.right
        if (requested) {
          pendingRequestRef.current = null
          dispatch({ type: 'request-right', contentType: registration.contentType })
        } else {
          dispatch({ type: 'set-content-type', panel, contentType: registration.contentType })
        }
      }
      return untilRemoved(() => unregister(widthRegsRef, setWidthRegs, panel, entry))
    },
    registerOpen: (panel, registration, setOpen) => {
      if (panel === 'right') return () => {}
      const owner: OpenOwner = { open: registration.open, setOpen }
      openOwnersRef.current = { ...openOwnersRef.current, [panel]: owner }
      const s = { ...stateRef.current, open: { ...stateRef.current.open, [panel]: registration.open } }
      stateRef.current = s
      setOpenOwners((prev) => ({ ...prev, [panel]: owner }))
      // 「已是浮層」只在 Menu 仍是浮層時成立(U:25):開關被主人從外面改掉(不經 Menu 開關)之後,模型裡的旗標同步歸零
      // (= layout-model `normalizeMenuOverlay`;經 reduceLayout 的動作本來就會做,這裡補「主人自己改」那一條路)
      if (panel === 'menu' && s.menuOverlayActive && deriveLayout(s).display.menu !== 'overlay') {
        stateRef.current = { ...s, menuOverlayActive: false }
        setModel((m) => ({ ...m, menuOverlayActive: false }))
      }
      return untilRemoved(() => unregister(openOwnersRef, setOpenOwners, panel, owner))
    },
    registerMenuRail: setMenuHasRail, // 不用收回:Menu 沒有登記寬度時不看它(state.railWidth)
    toggleMenu: () => {
      if (!widthRegsRef.current.menu) return
      dispatch({ type: 'toggle-menu' })
    },
    dismissMenuOverlay: () => dispatch({ type: 'dismiss-menu-overlay' }),
    railWidth: tokens.rail,
    // 初始 / 最大 = 量到的 --sidebar-width(rem)與最小寬取大:瀏覽器字級小於 16px 時 15rem < 240,範圍不合法(layout-model `defaultMenuWidthRange`)
    menuDefaultRange: defaultMenuWidthRange(tokens.sidebarInitial, PANEL_WIDTH_MIN_DEFAULT),
  }), [dispatch, tokens, untilRemoved, stateRef])

  const requestAside = React.useCallback((contentType?: string) => {
    const right = widthRegsRef.current.right
    revealRightRef.current = true
    if (!asideOpen) {
      pendingRequestRef.current = contentType ?? null
      setAsideOpenOwnerRef.current(true)
      return
    }
    if (!right) return
    if (contentType === undefined || contentType === right.registration.contentType) {
      dispatch({ type: 'request-right', contentType: right.registration.contentType })
    } else {
      // 新內容類型的設定要等 AppShellAside 以那種類型登記時才查得到 —— 到時候(同一個事件的 commit 裡)走 §4
      pendingRequestRef.current = contentType
    }
  }, [asideOpen, dispatch, setAsideOpenOwnerRef])

  // §4 末條(D:23):AI agent 浮層時從 agent 導向 Main → AI agent 收起;並排時不動(判斷在模型 `navigate-main-from-agent`)
  const navigateFromAgent = React.useCallback(() => { dispatch({ type: 'navigate-main-from-agent' }) }, [dispatch])

  // ── 每個面板此刻的樣子 + 調寬接口 ──
  const commitResize = React.useCallback((panel: AppShellPanelId, width: number) => {
    const next = dispatch({ type: 'user-resize', panel, width, moved: true })
    setLive(null)
    // 新紀錄 = 此刻顯示的寬(D:19);交給產品自存(§7「DS 不存」)
    const record = next.records[panel][next.contentType[panel]]
    if (record !== undefined) widthRegsRef.current[panel]?.callbacks.current.onWidthCommit?.(record)
  }, [dispatch])

  const panels = React.useMemo(() => {
    const handleOf = (panel: AppShellPanelId): AppShellPanelHandle => {
      const display = layout.display[panel]
      const config = state.widthConfig[panel][state.contentType[panel]] ?? PLACEHOLDER_RANGE
      const range = display === 'side-by-side'
        ? { min: config.min, max: layout.caps[panel] as number }
        : display === 'overlay'
          ? { min: (layout.overlayRanges[panel] as { min: number }).min, max: (layout.overlayRanges[panel] as { max: number }).max }
          : undefined
      let width = layout.widths[panel]
      if (range && live?.panel === panel) width = resolveDisplayedWidth(live.width, range)
      return {
        display,
        width,
        range,
        resizing: dragging === panel,
        onResize: (next) => {
          if (!range) return
          const shown = resolveDisplayedWidth(next, range)
          setLive({ panel, width: shown })
          widthRegsRef.current[panel]?.callbacks.current.onWidthChange?.(shown)
        },
        onResizeCommit: (next) => commitResize(panel, next),
        onDraggingChange: (isDragging) => {
          setDragging(isDragging ? panel : null)
          if (!isDragging) setLive(null)
        },
      }
    }
    return { menu: handleOf('menu'), right: handleOf('right'), agent: handleOf('agent') }
    // layout / state 每格重算;依賴用它們的組成值
  }, [layout, state.widthConfig, state.contentType, live, dragging, commitResize])

  return { rootRef, probeRef, layout, registry, panels, requestAside, navigateFromAgent, availableWidth: state.availableWidth }
}

// ── AppShell root ────────────────────────────────────────────────────────────

// code-quality-allow: long-function — AppShell root = 兩種 layout mode 的 JSX + 引擎接線;拆開會把同一份 slot 結構寫兩次
const AppShell = React.forwardRef<HTMLDivElement, AppShellProps>(
  (
    {
      layout = 'primary-sidebar',
      mainMinWidth,
      sidebar,
      header,
      globalHeader,
      aside,
      asideOpen: asideOpenProp,
      onAsideOpenChange,
      agent,
      children,
      portalContainer, coexistence: coexistenceOptions, skipToMain = true,
      className,
      style,
      ...props
    },
    ref
  ) => {
    useDevEffect(() => {
      if (process.env.NODE_ENV !== 'production' && !(Number.isFinite(mainMinWidth) && mainMinWidth > 0)) {
        dsDevWarn('app-shell/main-min-width-invalid', `[AppShell] mainMinWidth 必須是正數(「版面規則」§1),收到 ${String(mainMinWidth)}`)
      }
    }, [mainMinWidth])
    const [asideOpenInternal, setAsideOpenInternal] = React.useState(false)
    const isControlled = asideOpenProp !== undefined
    const asideOpen = isControlled ? asideOpenProp : asideOpenInternal

    const setAsideOpenOwner = React.useCallback(
      (open: boolean) => {
        if (!isControlled) setAsideOpenInternal(open)
        onAsideOpenChange?.(open)
      },
      [isControlled, onAsideOpenChange]
    )

    const engine = useAppShellLayoutEngine({ mainMinWidth, asideOpen, setAsideOpenOwner })
    const { layout: result, registry: engineRegistry, panels, requestAside, navigateFromAgent, rootRef, probeRef } = engine
    const { coexistence, agentHostRef, frameRef } = useAppShellCoexistence(portalContainer, coexistenceOptions?.maskContainer) // 並存 modal 的定位框、並存的宿主(沒指定 = Menu 浮層的視窗)與 AI agent 常駐殼(./app-shell-coexistence.tsx)
    // Menu 浮層的 portal 目的地跟著登記接口交給 Sidebar(Sidebar 讀不到 AppShell 的 props;同 railWidth / menuDefaultRange 的接法);並存的宿主同一條路交給 AgentPanel(浮層遮罩蓋到 AppShell 外的 App Bar,與並存 Dialog 同一份值;BL-100)
    const registry = React.useMemo<AppShellRegistry>(() => ({ ...engineRegistry, portalContainer: portalContainer ?? null, maskContainer: coexistence.maskContainer }),
      [engineRegistry, portalContainer, coexistence.maskContainer])

    const setAsideOpen = React.useCallback(
      (open: boolean) => {
        if (open === asideOpen) return
        setAsideOpenOwner(open)
      },
      [asideOpen, setAsideOpenOwner]
    )

    // ── Keyboard: cmd+. toggle Right panel(打開算使用者主動要求,走 §4)──
    // ⌘B Menu toggle by Sidebar SSOT(本 component 不重覆 register)
    useAsideShortcut(rootRef, hasSlotContent(aside), asideOpen, setAsideOpen)

    const ctxValue = React.useMemo<AppShellContextValue>(() => ({ layout, asideOpen, setAsideOpen, requestAside, navigateFromAgent, display: result.display, coexistence }),
      [layout, asideOpen, setAsideOpen, requestAside, navigateFromAgent, result.display, coexistence])

    const setRootRef = useComposedRefs<HTMLDivElement>(rootRef, ref)

    // 水平捲動(§8):Main 與並排面板的最小寬(+ 細列)合計超過版面寬 → 各自維持最小寬、整個殼水平捲。
    // 列的最小寬 = 那個合計(模型的 horizontalOverflow + 版面寬);不超過時不設,Main 照常填滿。
    const rowMinWidth = result.horizontalOverflow > 0 ? engine.availableWidth + result.horizontalOverflow : undefined

    // Main 欄:最小寬 = mainMinWidth(U:5「始終保留最小寬度」;2026-10-14 前是 min-w-0,會被壓到 0)。版面是兩列格線(Header auto + Main 填滿;2026-12-16 BL-510 前是 flex 直欄),只為了讓焦點框圖層(::after;focus-canonical.md「框怎麼畫」捲動區列)與 Main 疊在同一格 —— Header 有無、多高都不必量;Main 仍是這一欄的直接子代(`[data-app-shell-main-column] > main` 的規則照舊生效)。Main 被程式聚焦(跳到主內容、面板收起後的後備)而且 :focus-visible 時,圖層畫 `focus-ring-inset`,z 20(局部列的上限)在 Main 的捲動內容上面 —— 框只畫在 Main 自己身上時,貼邊的內容會蓋掉一段。Main 自己不 `isolate`:圈住的話,放在 Main 裡的全螢幕層出不去,會被右側面板與 AI 入口鈕壓住(elevation.spec.md「疊放順序」)
    const mainColumn = (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden after:pointer-events-none after:invisible after:col-start-1 after:row-start-2 after:z-20 has-[>main:focus-visible]:after:visible has-[>main:focus-visible]:after:focus-ring-inset" style={{ minWidth: mainMinWidth }} data-app-shell-main-column="">
        {header && (
          // Header 在 main column 內(非 main descendant;`<div>` 不 scope out banner)。整頁只有一個 banner = 頁頂那一條(app-shell.spec.md「A11y landmark」):
          // primary-sidebar 這條就是頁頂 → 原生 banner;primary-header 頁頂是 globalHeader → 這條裡的 ChromeHeader role="none"(2026-12-12 前兩條都是 banner,稽核 M-01);data-app-shell-header = 頁首欄的記號(不帶樣式):產品端 audit:a11y 的 UI 幾何量測靠它量總高 = --chrome-header-height(BL-710;記號清單住 header-canonical.spec.md「7. Element contract」)
          <div className="col-start-1 row-start-1" data-app-shell-header="page">{layout === 'primary-header' ? <ChromeHeaderDefaultRoleContext.Provider value="none">{header}</ChromeHeaderDefaultRoleContext.Provider> : header}</div>
        )}
        <main
          id="app-shell-main"
          tabIndex={-1}
          className="col-start-1 row-start-2 min-h-0 overflow-y-auto focus-visible:focus-ring-inset" // @native-overflow-ok: Main 是整頁內容的原生捲動區(app-shell.spec.md「Scroll ownership」:垂直由 Main 自帶 scroll)
        >
          {children}
        </main>
      </div>
    )

    // 版面列:[Menu][Main 欄][Right panel][AI agent]。列**不設定位**(static):AI agent 浮層與它的遮罩以根節點定位,不跟著水平捲走、也不被捲動容器裁掉(§8「浮層與遮罩釘在看得到的視窗範圍」)。
    // AI agent 包一層 display:contents 的常駐殼(並存 modal 的 persistentElements;沒有盒子,版面不變)
    const row = (
      <div className="flex min-h-0 w-full flex-1" style={rowMinWidth ? { minWidth: rowMinWidth } : undefined} data-app-shell-row="">
        {sidebar}
        {mainColumn}
        {aside}
        {hasSlotContent(agent) && <AppShellAgentHost ref={agentHostRef}>{agent}</AppShellAgentHost>}
      </div>
    )

    return (
      <AppShellContext.Provider value={ctxValue}>
        <AppShellRegistryContext.Provider value={registry}>
          <AppShellPanelsContext.Provider value={panels}>
            <div
              ref={setRootRef}
              // 根節點:定位脈絡(浮層、遮罩、AI agent 入口鈕以它為準)+ 不捲;不設 z-index(spec「Dialog / Sheet / Popover 互動」)
              className={cn('relative h-svh min-h-0 w-full min-w-0 overflow-clip bg-canvas', className)}
              style={style}
              data-app-shell=""
              {...props}
            >
              {skipToMain && <SkipToMain />}{/* skipToMain={false}:產品把根出口的 <SkipToMain /> 放在 AppShell 外的 App Bar 之前(Tab 第一站,BL-140) */}
              <AppShellCoexistenceFrame ref={frameRef} />{/* 並存定位框:捲動容器外、釘在看得到的範圍(z-40,規則見元件說明)。下一行:唯一的捲動容器:水平可捲、垂直不捲(垂直捲動在各區自己裡面;不會出現兩條垂直捲軸)。不設定位,理由同上 */}
              <div className="flex h-full w-full flex-col overflow-x-auto overflow-y-hidden" /* @native-overflow-ok: 整個版面的水平原生捲動區(app-shell.spec.md「Scroll ownership」水平那列) */ data-app-shell-scroll="">
                {layout === 'primary-header' && globalHeader && (
                  // Row 1:Global header(account / workspace switcher / notifications);跟著整個殼一起水平捲;data-app-shell-header 同上一欄
                  <div className="shrink-0" style={rowMinWidth ? { minWidth: rowMinWidth } : undefined} data-app-shell-header="global">{globalHeader}</div>
                )}
                {row}
              </div>
              {/* token 實際寬的探針(細列 / 浮層留白 / Menu 預設寬;不可見、不佔版面、不在無障礙樹) */}
              <div ref={probeRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 h-0 overflow-hidden">
                {TOKEN_PROBES.map(([key, width]) => (
                  <div key={key} data-token-probe={key} className="h-px" style={{ width }} />
                ))}
              </div>
            </div>
          </AppShellPanelsContext.Provider>
        </AppShellRegistryContext.Provider>
      </AppShellContext.Provider>
    )
  }
)
AppShell.displayName = 'AppShell'

// ── AppShellAside sub-component(Right panel)────────────────────────────────

/**
 * AppShellAside — Right panel:**只有並排一種形態**(「版面規則」§3:放不下仍然並排,user D1「我就是要並排」)。
 *   - Vertical extent:primary-sidebar → 頂天立地 / primary-header → header 下方
 *   - 寬度 = 這種內容類型的最小 / 初始 / 最大 + 寬度紀錄(§1、§7);左緣 `ResizeHandle` 可拖寬,上限 = AppShell 給的可拉上限(§5)
 *   - 2026-10-14 前「viewport < 768 走右側 Sheet」整支退場(D:30 清單 #49)
 */
const AppShellAside = React.forwardRef<HTMLElement, AppShellAsideProps>(
  ({ title, contentType = DEFAULT_CONTENT_TYPE, widthRange, defaultWidth, onWidthCommit, tabsSlot, actions, titleMinWidth, children, footer, className }, ref) => {
    const { setAsideOpen } = useAppShell(), registry = React.useContext(AppShellRegistryContext)
    const range = widthRange ?? {
      min: PANEL_WIDTH_MIN_DEFAULT,
      initial: ASIDE_WIDTH_DEFAULT,
      max: ASIDE_WIDTH_MAX,
    }
    const panel = useAppShellPanel('right', { contentType, widthRange: range, defaultWidth }, { onWidthCommit })
    // 把手以 aria-controls 指向自己調整的這一欄(W3C APG Window Splitter;resize-handle.spec.md API `ariaControls`;Menu 的把手早已如此)(來源:https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/windowsplitter/windowsplitter-pattern.html#L95)
    const asideId = React.useId()
    const { t } = useI18n()
    if (!panel || panel.display !== 'side-by-side' || panel.width === undefined || !panel.range) return null

    return (
      <aside
        ref={ref}
        id={asideId}
        aria-label={title}
        data-app-shell-panel="right"
        className={cn(
          // 不 `overflow-hidden`:左緣把手 7px 命中區有 3px 在面板外側(宿主那側),裁掉就只剩 4px 點得到
          //(resize-handle.spec.md「命中區」;AgentPanel 2026-09-29 OE1 同一條)。橫向不裁、縱向 clip。
          // shrink-0:Main 有最小寬以後,flex 不得把 Right panel 壓窄 —— 放不下時整個殼水平捲(§8;D:30 清單 #113)。
          'relative flex h-full min-h-0 min-w-0 shrink-0 flex-col overflow-y-clip bg-surface',
          className
        )}
        style={{ width: panel.width }}
      >
        <AsideFocusReturn asideId={asideId} openerRef={registry?.asideOpenerRef} />
        {/* 分隔線只有一個 owner:左緣把手的 1px line(DataTable 欄間 / AgentPanel 同款);2026-10-14 前是 `border-l border-divider` */}
        <ResizeHandle
          direction="horizontal"
          position="start"
          value={panel.width}
          min={panel.range.min}
          max={panel.range.max}
          step={PANEL_RESIZE_KEY_STEP}
          // 名稱帶出這一欄自己的名字(= aside 的 aria-label):AI agent 的把手原本同名「調整面板寬度」,兩顆分不出來(WCAG 2.4.6;2026-10-15 r1b 複驗 F9)
          ariaLabel={t('app-shell', 'resizePanel', (panelTitle: string) => `調整 ${panelTitle} 寬度`)(title)}
          ariaControls={asideId}
          onValueChange={panel.onResize}
          onValueCommit={panel.onResizeCommit}
          onDraggingChange={panel.onDraggingChange}
        />
        {/* always-on header + body(ScrollArea;padding 由內容自帶,spec「Aside body padding」;主體只放一個 Empty → 沒有底部區時靠上、上下各 2 × bottom(下緣是視窗底、不算邊),有底部區時在主體可視高置中(下緣是底部區的上框線),layoutSpace.css 認 data-app-shell-aside-body / data-app-shell-aside-footer,BL-392)。
            2026-05-20 起消費 ChromeHeader(header-canonical.spec.md「6. Background ownership」:aside 自身已 bg-surface);標題列內容 → ./app-shell-aside-header.tsx(BL-427) */}
        <ChromeHeader tabsSlot={tabsSlot}>
          <AppShellAsideHeaderContent title={title} actions={actions} onClose={() => setAsideOpen(false)} panelMinWidth={range.min} titleMinWidth={titleMinWidth} />
        </ChromeHeader>
        <ScrollArea className="flex-1 min-h-0" data-app-shell-aside-body="">
          {children}
        </ScrollArea>{hasSlotContent(footer) && <div data-app-shell-aside-footer="" className="shrink-0">{footer}</div>}{/* 底部區:捲動區之外、不捲(BL-147) */}
      </aside>
    )
  }
)
AppShellAside.displayName = 'AppShellAside'

// ── Exports ──────────────────────────────────────────────────────────────────

// Story auto-compile metadata — canonical migration(2026-08-01)
// AppShell is a page-level composition primitive. `layout` is a structural mode,
// not a visual variant axis; slot controls own their interaction states and sizes.
export const appShellMeta = {
  component: 'AppShell',
  family: 'composite',
  variants: {},
  sizes: {},
  states: [],
  tokens: {
    bg: ['bg-canvas', 'bg-surface'],
    fg: ['text-foreground'],
    // 2026-10-14 起 AppShell 自己不畫邊線:Right panel 的分隔線由左緣 ResizeHandle 的 1px line 擁有(resize-handle 消費 --divider),
    // 原本這裡的 `border-divider` 已無使用(2026-10-15 r1b 複驗 F8)
    ring: ['focus-ring-inset', '--ring'],
  },
  defaultVariant: undefined,
  defaultSize: undefined,
} as const

// useAppShell 是公開的 compound API hook(consumer 可自拼 custom aside layout、
// 讀各區顯示方式 `display`、使用者要求 Right 顯示內容時呼叫 `requestAside`;對齊 MUI `useFormControl` 慣例)。(來源:https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/text-fields/text-fields.md#L192-L200)
// 由 src/index.ts 公開;跨檔使用的是同目錄的 _demo-helpers.tsx、app-shell.stories.tsx、app-shell.anatomy.stories.tsx —— code-quality-audit 的 dead-export 本來就不會報它,不需要豁免標記。
export { AppShell, AppShellAside, useAppShell, SkipToMain }
