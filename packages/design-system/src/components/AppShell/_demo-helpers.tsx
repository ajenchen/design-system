// AppShell stories 共用 helper(對齊 sidebar.stories.tsx IconCollapse baseline)
// @story-baseline: packages/design-system/src/components/Sidebar/sidebar.stories.tsx#IconCollapse
//
// **嚴格**對齊既有 production-grade Sidebar story baseline,避免 AppShell stories 跟
// Sidebar 既有範例視覺偏移(2026-05-20 user 抓 anti-drift)。
// Showcase + Anatomy stories 全部 consume 此 file 不重發明 simplified mock。

import {
  Inbox,
  Calendar,
  Settings,
  Users,
  IterationCw,
  LayoutDashboard,
  User,
  LogOut,
  FolderKanban,
  MousePointerClick,
} from 'lucide-react'
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  useSidebar,
  useSidebarSurface,
} from '@/design-system/components/Sidebar/sidebar'
import { useAppShell, type PanelWidthRange } from '@/design-system/components/AppShell/app-shell'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { CHROME_HEADER_AVATAR_PX } from '@/design-system/patterns/header-canonical/chrome-header-avatar'
import {
  ItemAvatar,
  ItemContent,
} from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Tag } from '@/design-system/components/Tag/tag'
import { Empty } from '@/design-system/components/Empty/empty'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { AccountMenu as AccountMenuPrimitive } from '@/design-system/components/AccountMenu/account-menu'
import { DataTable, type DataTableProps } from '@/design-system/components/DataTable/data-table'
import { formatDate } from '@/design-system/components/DatePicker/date-picker'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { demoPersonData, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { cn } from '@/lib/utils'
// 帳號選單內容(AccountMenuItems)在本檔以 DropdownMenu primitives 直接組,
// 供 header AccountMenu demo wrapper 與 footer UserFooter 共用(M17 單一 SSOT)。
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '@/design-system/components/DropdownMenu/dropdown-menu'

// ── MAIN_NAV(對齊 sidebar.stories.tsx baseline)────────────────────────
// 側欄項目的字 = 那一頁標頭的字(同字):PageHeader 的 title 一律讀這裡的 label(`navLabel`),連 AI agent 回覆裡指向那一頁的連結字也讀同一份
// (`../Sidebar/sidebar.spec.md`「選中項的字 = 那一頁標頭的字」;閘 `scripts/gates/browser/sidebar-label-matches-header-invariant.mjs`)。
// 2026-11-15 前第四項是「Insights」(id insights、長條圖圖示):那一頁主區只剩「Sprint 42 還沒完成的議題」一張表(2026-11-11 拿掉區段標題與燃盡摘要),
// 「Insights」說不出那張表 → 改「Active sprint」(id、網址、圖示一起換)【AI 推導 2026-11-15:選字】。

export const MAIN_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'active-sprint', label: 'Active sprint', icon: IterationCw },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

/** 側欄選中項 → 頁面標頭的字(同一份文字來源;找不到 = 空字串,閘會把「側欄字 ≠ 標頭字」判紅) */
export const navLabel = (id: string): string => MAIN_NAV.find((n) => n.id === id)?.label ?? ''

// ── 專案(可收合群組;「版面規則」示範頁用)────────────────────────────
/** 側欄專案的一筆;`children` = 底下的子專案(可有可無)。 */
export type DemoProject = { id: string; label: string; children?: { id: string; label: string }[] }
/** Acme 的進行中專案(側欄的「專案」區段;示範資料)。 */
export const ACME_PROJECTS: DemoProject[] = [
  { id: 'proj-checkout', label: 'Q4 結帳改版', children: [{ id: 'proj-checkout-payment', label: '付款頁' }, { id: 'proj-checkout-refund', label: '退款流程' }] },
  { id: 'proj-mobile', label: '行動版 App 3.0' },
]

// ── WorkspaceBrand(側欄與 AppShell 的範例共用這一份)──────────────────────

// 2026-05-21 v15 — Chrome header avatar SSOT, semantic-correct revise(per user 抓 v14
// RowSizeProvider hijack 是 semantic 漂移 + 「想辦法在語言正確下修到正確」directive):
//
// Chrome header **不是 row context**(per `item-anatomy.spec.md`「互動 control 在 suffix(Switch / Checkbox / Select)」規則 scope 是 row primitive
// consumer + `header-canonical.spec.md` 4.5 chrome header avatar SSOT)。Chrome header avatar
// 是 spec-level canonical 24px、density-fixed、row-size-fixed,跟 row-anatomy 的 sm/md/lg
// lookup 邏輯無關。
//
// 因此 chrome header 內 avatar **用 raw `<Avatar size={24}>`,不用 `<ItemAvatar>`**:
//   - ItemAvatar 透過 RowSizeContext lookup 是 row primitive(Sidebar / SelectMenu / TreeView 等)
//     的 anatomy helper,目的避免 asChild consumer 寫死跨 row size 漂移
//   - Chrome header 沒有 sm/md/lg row size 概念,無 lookup 需求,用 raw Avatar 才語義正確
//   - 父 `<div flex items-center>` 已 provide 縱向對齊,ItemPrefix wrapper(`h-[1lh]`)冗餘
//
// SSOT 鎖定:頭像尺寸讀 CHROME_HEADER_AVATAR_PX(patterns/header-canonical/chrome-header-avatar.ts),
// 它與 `--chrome-header-avatar-size: 1.5rem` token(`header-canonical.css`)由 scripts/tools/token-twin-invariant.mjs 鎖住相等
// (2026-11-15 前是字面值 24 + 註解同步,稽核 P03);canonical 見 `header-canonical.spec.md` 4.5「24px raw Avatar」。
//
// @canonical-pattern: chrome-header-brand
// Avatar 方塊 + workspace 名稱,放進 SidebarHeader / GlobalHeader;不加 padding(標頭已用 loose token 給水平 padding)。
// 字級 `text-body-lg font-medium`(16px),跟 page title 同級。
// Per header-canonical.spec.md「跨家族共同視覺契約」與 sidebar.spec.md「Chrome 內容的約束」。
export const WorkspaceBrand = () => (
  // @layout-space-magic-ok: WorkspaceBrand:Avatar ↔ 工作區名稱 8px —— 規格沒寫 8 這個值(layoutSpace.spec.md「刻意固定值 OK」表只把這類列為 micro / 控件內部間距,sidebar.spec.md「Chrome 內的 text element」只定字級),不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <div className="flex items-center gap-2 min-w-0">
    {/* 24 per header-canonical.spec.md 4.5 chrome header avatar canonical */}
    {/* Workspace brand = 組織識別(非人)→ 首字 letter mark;2026-07-08 人像真實化 sweep 刻意保留,
        真實人像僅套用於 person avatar(組織用人臉照片會誤導身份) */}
    <Avatar size={CHROME_HEADER_AVATAR_PX} shape="square" color="blue" solid alt="Acme Inc" />
    <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Inc</span>
  </div>
)

// ── UserFooter(對齊 sidebar.stories.tsx;primary-sidebar 帳號入口 = footer 行開帳號選單)──
// per app-shell.spec.md「帳號入口(Account entry)放置 SSOT」「入口開什麼」段:入口開
// DropdownMenu 帳號選單,不掛 ProfileCard(看「別人」的人員卡)。選單內容與 AccountMenu
// 共用 AccountMenuItems(同檔單一 SSOT,M17)。

export const UserFooter = () => (
  <SidebarMenu>
    <SidebarMenuItem>
      <DropdownMenu>
        <SidebarMenuButton asChild tooltip="Alan Chen">
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Alan Chen,帳號與設定">
              <ItemAvatar src={demoPersonPhoto('Alan Chen', 48)} alt="Alan Chen" color="blue" />
              <span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">Alan Chen</span>
            </button>
          </DropdownMenuTrigger>
        </SidebarMenuButton>
        <DropdownMenuContent align="start" minWidth={280}>
          <AccountMenuItems />
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  </SidebarMenu>
)

// ── AcmeSidebar(完整 production-grade,對齊 sidebar IconCollapse story)──
// `includeWorkspaceBrand` default true(primary-sidebar 沒有 global header,workspace brand 放 sidebar 頂)。
// `false` 用於 primary-header mode:workspace brand 移到 globalHeader 左側(app-shell.spec.md「WorkspaceBrand 放置 SSOT」)。
// `includeUserFooter` default true(primary-sidebar:帳號在 sidebar 底)。`false` 用於 primary-header:
// 帳號入口移到 globalHeader 右側 AccountMenu(見 app-shell.spec.md 帳號入口放置 SSOT)。

/**
 * Acme 示範產品給 Menu 的寬度設定(app-shell.spec.md「版面規則」§1:Menu 的最大寬 DS 沒有既有值,產品必給)。
 * 最小 / 初始 = DS 預設 240(最小 = AppShell 的常數 `PANEL_WIDTH_MIN_DEFAULT`、初始 = `--sidebar-width`,user 2026-05-21 定);最大 320 = 示範產品自己的值
 * (多留 80px 給較長的專案名稱;示範用,不是 DS 規則)。
 */
export const ACME_MENU_WIDTH: PanelWidthRange = { min: 240, initial: 240, max: 320 }

/**
 * Acme 側欄頂排 —— **每一份自己判斷**(Menu 浮層開著時 Sidebar 的 children 畫兩份:版面上的細列 + 浮層;`sidebar.spec.md`「同一份內容、畫兩份」)。
 * 浮層精修(2026-06-18 v2;2026-10-14 改條件;2026-10-15 改成每一份自己判斷):Menu 浮層(Sheet,z-50)從視窗頂端起、蓋住 globalHeader →
 * primary-header 把品牌 + 帳號放 globalHeader,浮層內就看不到、浮層變孤兒,故在**浮層那一份**補回。
 * **每 mode 鏡像自己桌面的帳號家**(per app-shell.spec.md「帳號入口(Account entry)放置 SSOT」浮層精修):
 *   - primary-header:桌面帳號在 globalHeader 右(brand 左 / account 右)→ 浮層把整條 globalHeader 搬進 SidebarHeader
 *     (brand + flex-1 + AccountMenu;**SidebarHeader 即 ChromeHeader 基底,與 GlobalHeader 同 primitive** = 結構 SSOT,非手刻對齊),
 *     **不放 SidebarFooter**(footer 是 primary-sidebar 的帳號位置;primary-header 的帳號本來就在頂排,浮層照搬整條頂排,帳號就跟著在 header)。(來源:https://github.com/material-components/material-components-android/blob/66b0eeb53afeb6025ffbbd37734b08e5bce197ed/docs/components/NavigationDrawer.md#L66-L70)
 *   - primary-sidebar:桌面帳號在 sidebar 底(SidebarFooter)→ 頂排 = brand(兩份都有,細列只露出品牌方塊)。
 * 被浮層蓋住的細列那一份**不補**(細列在浮層開著時保留、版面不跳,sidebar.spec.md「放不下時」)。判斷讀 `useSidebarSurface()`(這一份畫在哪),
 * 不讀 `useAppShell().display.menu`(整個 Menu 的顯示方式,兩份同時是 "overlay")—— 2026-10-14 版讀後者,primary-header 叫出浮層時細列那一份
 * 也長出標頭:細列圖示下跳 48px、品牌與帳號各 3 份(2026-10-15 r1b 複驗 F4)。「只能出現一次」= 同一時間看得到的只有一份。
 */
function AcmeSidebarHeader({ includeWorkspaceBrand }: { includeWorkspaceBrand: boolean }) {
  const { layout } = useAppShell()
  const menuIsOverlay = useSidebarSurface() === 'overlay'
  if (!includeWorkspaceBrand && !menuIsOverlay) return null
  // primary-header 的 Menu 浮層:帳號入口鏡像 globalHeader 放 SidebarHeader 右(SidebarHeader = ChromeHeader 基底,
  // 與 GlobalHeader「brand 左 + flex-1 + account 右」完全同結構 → avatar 24px + 右緣距 px-loose 由 construction 保證)。
  const headerHasAccount = layout === 'primary-header' && menuIsOverlay
  return (
    <SidebarHeader>
      <WorkspaceBrand />
      {headerHasAccount && (
        <>
          <div className="flex-1" />
          <AccountMenu />
        </>
      )}
    </SidebarHeader>
  )
}

export function AcmeSidebar({
  includeWorkspaceBrand = true,
  includeUserFooter = true,
  widthRange = ACME_MENU_WIDTH,
  collapsible = 'icon',
  includeProjects = false,
  projects,
  backgroundColor,
}: {
  includeWorkspaceBrand?: boolean
  includeUserFooter?: boolean
  /** Menu 寬度設定(預設 = Acme 示範產品的值;「版面規則」示範頁換成 user 例子的數字)。 */
  widthRange?: PanelWidthRange
  /** `icon` = 有細列(收起時只剩圖示,預設,同 Sidebar IconCollapse baseline);`offcanvas` = 收起整個不見。 */
  collapsible?: 'icon' | 'offcanvas'
  /**
   * 加上可收合的「專案」群組(預設收起;`value="projects"`)。「版面規則」示範頁用來示範 Menu 浮層與版面上兩份內容共用展開狀態
   * (sidebar.spec.md「同一份內容、畫兩份」):在浮層裡展開、收回、放寬回並排,群組仍是展開的。
   */
  includeProjects?: boolean
  /**
   * 換一份「專案」群組(給了就不看 `includeProjects`;一直展開、不可收合,同 sidebar.stories.tsx「所有專案」)。
   * 看板檢視頁用:頁面是某一個專案,側欄要有那個專案可以選中(sidebar.spec.md「選中項的字 = 那一頁標頭的字」)。
   */
  projects?: { label: string; items: DemoProject[] }
  /** 版面上那一份 Menu 的底色(Sidebar `backgroundColor`;省略 = `--surface`)。「版面規則」示範頁用它量 Menu 浮層不吃這個值(sidebar.spec.md「底色(`backgroundColor`)」)。 */
  backgroundColor?: string
} = {}) {
  // 專案由使用者建立、底下可以再放子專案 → TreeView(sidebar.spec.md「判斷規則」;user 2026-12-23,BL-876);選中項跟主導覽同一個 activeId
  const { activeId, setActiveId } = useSidebar()
  const projectItems = (label: string, items: DemoProject[]) => (
    <SidebarGroupContent>
      <TreeView aria-label={label} selectedIds={new Set(items.flatMap((project) => [project, ...(project.children ?? [])]).some((project) => project.id === activeId) ? [activeId as string] : [])} onSelectedChange={(ids) => { const first = Array.from(ids)[0]; if (first) setActiveId(first) }}>
        {items.map((project) => (
          <TreeItem key={project.id} id={project.id} icon={FolderKanban} label={project.label}>
            {project.children?.map((child) => <TreeItem key={child.id} id={child.id} icon={FolderKanban} label={child.label} />)}
          </TreeItem>
        ))}
      </TreeView>
    </SidebarGroupContent>
  )
  return (
    <Sidebar collapsible={collapsible} widthRange={widthRange} backgroundColor={backgroundColor}>
      <AcmeSidebarHeader includeWorkspaceBrand={includeWorkspaceBrand} />
      <SidebarContent>
        {/* 主導覽地標:AppShell / Sidebar 都不自帶 <nav>,由產品包(app-shell.spec.md「A11y landmark」sidebar 列;2026-12-12 前範例沒包,稽核 M-01)。
            包在 SidebarContent 裡、兩個群組外:群組仍是兄弟(分隔線 [&+&] 照舊),Sidebar 在版面列裡的那一層不變 */}
        <nav aria-label="主要導覽">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {MAIN_NAV.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      id={item.id}
                      startIcon={item.icon}
                      tooltip={item.label}
                    >
                      {item.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {/* 專案樹在細列上由側欄自己整組藏(sidebar.spec.md「規則 3」) */}
          {projects ? (
            <SidebarGroup>
              <SidebarGroupLabel>{projects.label}</SidebarGroupLabel>
              {projectItems(projects.label, projects.items)}
            </SidebarGroup>
          ) : includeProjects && (
            <SidebarGroup collapsible value="projects" defaultOpen={false}>
              <SidebarGroupLabel>專案</SidebarGroupLabel>
              {projectItems('專案', ACME_PROJECTS)}
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>
      {/* Footer 只 primary-sidebar(帳號在 sidebar 底);primary-header 帳號改放 SidebarHeader 右(見上),
          Menu 浮層時也不放 footer(誤用他 mode 慣例)。 */}
      {includeUserFooter && (
        <SidebarFooter>
          <UserFooter />
        </SidebarFooter>
      )}
    </Sidebar>
  )
}

// ── AccountMenuItems(帳號選單內容;header AccountMenu + footer UserFooter 共用,M17 SSOT;Sidebar 展示的帳號列也用它)──
// DropdownMenuLabel 兩行 = 名字 + 身份資訊(text-caption)——per sidebar.spec.md
// 「SidebarFooter user 區必單行」:身份資訊歸帳號選單頂部,不佔 footer 行第二行。
export function AccountMenuItems() {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>
          <ItemContent mode="scanning" label="Alan Chen" description="Design｜D-0042｜EMP-1001" descriptionClassName="font-normal" />
        </DropdownMenuLabel>
        <DropdownMenuItem startIcon={User}>個人資料</DropdownMenuItem>
        <DropdownMenuItem startIcon={Settings}>設定</DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuGroup>
        <DropdownMenuItem startIcon={LogOut}>登出</DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}

// ── AccountMenu(primary-header mode 用,主標頭右側「個人設定入口」)──────────────
// 2026-06-17 加 per user directive「primary-header 不該把個人設定放 sidebar footer,該放主標頭右側 avatar」。
// 2026-07-30 F9 升 public:元件本體升級至 `components/AccountMenu/account-menu.tsx`(SSOT),
// demo 只留綁 Alan Chen 示範資料的薄 wrapper 消費之,不再重複實作(視覺 / 行為 / 放置 canonical 不變;
// 放置 SSOT 仍在 app-shell.spec.md「帳號入口(Account entry)放置 SSOT」段)。
export function AccountMenu() {
  return (
    <AccountMenuPrimitive
      user={{
        name: 'Alan Chen',
        avatar: { src: demoPersonPhoto('Alan Chen', 48), color: 'blue' },
      }}
      onViewProfile={() => {}}
      onOpenSettings={() => {}}
      onSignOut={() => {}}
    />
  )
}

// ── GlobalHeader(primary-header mode 用,跨頁 chrome:WorkspaceBrand 左 + 帳號入口右)──
// 2026-05-21 加 per user clarification「primary-header = primary-sidebar + 一條 global header」。
// 排法:WorkspaceBrand 左 / search 中 / account 右(app-shell.spec.md「為什麼 primary-header 帳號入口在「右上」」)。
// 消費 ChromeHeader(per `header-canonical.spec.md` Element + Background ownership 段:
// top-level chrome → 自畫 bg-surface)。

export function GlobalHeader({ rightSlot }: { rightSlot?: React.ReactNode } = {}) {
  // 2026-05-21 v2 ship Option B(per user「primary header toggle 為了與 sidebar menu item
  // startIcon 水平對齊...container 寬度 = sidebar-width-icon」+ Issue 2 geometry formula 落地):
  // 用 ChromeHeader `leadingRail` slot(width = `--sidebar-width-icon` = 2*loose + icon-size)。
  // Toggle center x = rail 寬度中點 = sidebar collapsed icon center x = 完美 vertical 對齊。
  return (
    <ChromeHeader className="bg-surface" leadingRail={<SidebarTrigger />}>
      <WorkspaceBrand />
      <div className="flex-1" />
      {rightSlot ?? <AccountMenu />}
    </ChromeHeader>
  )
}

/**
 * 平台 App Bar:AppShell **外面**的那一條(多個 app 共用的平台頂列;2026-11-28 下游回報的情境)。並存對話框的 test-only 快照用 ——
 * 並存遮罩要蓋到它(宿主 = 整頁;app-shell.spec.md「Dialog / Sheet / Popover 互動」並存 modal)。同 GlobalHeader 用 ChromeHeader 承載,
 * 只放平台名稱:工作區品牌與帳號入口已在 AppShell 的側欄裡,不再放第二份(本檔 WorkspaceBrand「只能出現一次」;AppShell spec 帳號入口放置),
 * 也沒有 Menu 開關(它不屬於 AppShell)。
 */
export function PlatformAppBar() {
  return (
    <div className="shrink-0" data-demo-app-bar="">
      <ChromeHeader className="bg-surface">
        <TruncatedText display="block" className="text-body-lg font-medium">Acme 工作平台</TruncatedText>
      </ChromeHeader>
    </div>
  )
}

// ── PageHeader(top-level chrome header,消費 ChromeHeader primitive)──
// 2026-05-20 migrate 消費 ChromeHeader,撤回自刻 `<header>` + 重複 className
// (per header-canonical.spec.md「6. Background ownership」段 Top-level chrome header 那一列「自畫 `bg-surface`」
// +「7. Element contract」段「ChromeHeader 內部用 `<header>` element」)。
// global header aside toggle 已撤回(2026-05-20 user 指出 global header 不該有這顆)— 由
// DataTable rowActions Info icon 主入口(row-driven)取代,page header 純 title。

export function PageHeader({
  title,
  tabsSlot,
  includeSidebarTrigger = true,
  actions,
}: {
  title: string
  /**
   * Optional tabs row(per header-canonical.spec.md W1-W6 + Background ownership 段)。
   * 提供時 ChromeHeader 自動 column mode + suppress border + delegate paint 給 TabsList。
   */
  tabsSlot?: React.ReactNode
  /**
   * 是否含 SidebarTrigger(2026-05-21 加;user 指示 primary-header mode 的 sidebar toggle 只放在 primary header)。
   * - `primary-sidebar` mode = true(預設):PageHeader 是 chrome 第一層,trigger 自然在這
   * - `primary-header` mode = false:SidebarTrigger 已在 GlobalHeader,PageHeader 不該重複
   */
  includeSidebarTrigger?: boolean
  /**
   * 標題右邊的頁面操作(2026-11-29 加;例:頁面主按鈕「建立」)。照 header-canonical.spec.md「右側操作區」B 家族(ChromeHeader):
   * 標題 flex-1 推開、操作靠右、按鈕一律 size="sm"(同 header-canonical.stories.tsx SingleRow)。
   * 空間不足時照 action-bar.spec.md 七「搜尋框 / 標題」:標題先縮到下限,操作群不被擠(shrink-0)。這個範例頁首不接收合:
   * `actions` 包在 shrink-0 的 ButtonGroup 裡、寬由內容決定,不合 useOverflowCollapse 的前提(use-overflow-items.ts「前提」:容器的寬不由內容決定);
   * 現有呼叫端(Calendar 範例頁的 CalendarPage)只放一顆「建立」,action-bar.spec.md 七「群組溢出的操作列」第 3 條:單一按鈕的群組不需要溢出。要收好幾顆有字按鈕 → 不走 `actions`,照 action-bar.stories.tsx TitleRow 拿頁首本身當容器。
   */
  actions?: React.ReactNode
}) {
  return (
    <ChromeHeader className="bg-surface" tabsSlot={tabsSlot}>
      {includeSidebarTrigger && <SidebarTrigger />}
      {/* 標題是這一列唯一可壓縮的項目:flex-1 + 明確下限、沒有上限,截斷才出全文(TruncatedText;tooltip.spec.md 截斷文字 → tooltip);
          後面有操作時與操作群 = loose(補外距),沒有操作時右邊是標頭自己的內距、不補(值住 stories-helpers/scene/title-row.ts) */}
      <h1 className={cn('flex-1 text-body-lg font-medium', TITLE_ROW_TITLE_MIN, actions ? TITLE_ROW_TITLE_GAP : undefined)}>
        <TruncatedText display="block">{title}</TruncatedText>
      </h1>
      {actions ? <ButtonGroup className="shrink-0">{actions}</ButtonGroup> : null}
    </ChromeHeader>
  )
}

// 負責人傳人員物件(字串只會顯示縮寫,person-display.tsx toPersonData);照片走照片名冊,同一個人全 DS 同一張臉
type SprintIssueRow = { id: string; title: string; assignee: PersonData; due: string }
const SPRINT_OPEN_COLUMNS: DataTableProps<SprintIssueRow>['columns'] = [
  { accessorKey: 'id', header: '議題', meta: { type: 'string', width: 120 } },
  { accessorKey: 'title', header: '標題', meta: { type: 'string', width: 280 } },
  { accessorKey: 'assignee', header: '負責人', meta: { type: 'person', width: 160 } },
  { accessorKey: 'due', header: '截止日', meta: { type: 'date', width: 140 } },
]
// 同 app-shell.stories.tsx `ISSUES` 裡還沒完成的五筆(議題、標題、負責人、截止日照抄;日期寫死,story-determinism-invariant)
const SPRINT_OPEN_ISSUES: SprintIssueRow[] = [
  { id: 'ENG-1042', title: '登入後 redirect 失敗', assignee: demoPersonData('Alan Chen', 48), due: '2026-05-22' },
  { id: 'ENG-1041', title: 'Stripe webhook timeout > 10s', assignee: demoPersonData('Jamie Lin', 48), due: '2026-05-25' },
  { id: 'ENG-1038', title: 'PeoplePicker multi-select bug', assignee: demoPersonData('Sophia Wang', 48), due: '2026-05-26' },
  { id: 'ENG-1031', title: '匯出 CSV 漏特殊字元', assignee: demoPersonData('Sophia Wang', 48), due: '2026-05-28' },
  { id: 'ENG-1028', title: 'Onboarding 第 3 步無 a11y', assignee: demoPersonData('Jamie Lin', 48), due: '2026-06-02' },
]

/**
 * Active sprint 頁(Sprint 42 還沒完成的議題;2026-11-15 前叫 Insights 頁 / InsightsView,改名理由見上方 MAIN_NAV):
 * 展示頁「四區版面」從 AI agent 連結導過來的目標頁,設計規格「元件總覽」的 Main 也放這一頁
 * —— 兩處同一份真實頁面內容(稽核 L117:總覽的 Main 原本是一段說明文字,說明搬到 docs)。
 * 內容 = 還沒完成的議題 DataTable 一張,直接接在頁面標頭下,同 Sidebar 展示 / 範本 DashboardPage 的做法。
 * 2026-11-10 前主區只有一份 DescriptionList(Sprint / 已完成 / 燃盡進度 / P0 未處理):user 2026-11-10 PR #172 留言(逐字)
 * 「而且我不想要提供主內容是 description list的範例，太浪費空間了」—— 全 DS 同族一起改(app-shell.spec.md「Main 內塞什麼」:DS 不規定一定用 DescriptionList)。
 * 2026-11-11 前表格上方還有區段標題「Sprint 42 還沒完成的議題」+ 一句燃盡摘要:user 2026-11-11 在這張圖留言(逐字)
 * 「此外我覺得其實大部分的情境根本不用在主內容區又放上標題和描述，因為通常的情境是標頭的標題就可以完整表示這個頁面要幹嘛了吧」——
 * 主區只有一塊內容,標頭已說明這頁是什麼,不再重複放標題與說明(app-shell.spec.md「Main 內塞什麼」);原標題改當表格的讀屏名稱(aria-label)。
 * 間距照 layoutSpace.spec.md「Page 情境」:標頭 → 有框的 DataTable = bounded region = loose(規則 2)、左右 loose(規則 1)、
 * 最後是有框的 DataTable → 底 loose(規則 4 第 2 列)—— 四邊同為 loose;上下都由容器自判(頂 2026-12-04 BL-082 起,修前這裡手寫 pt)。閘 `scripts/gates/browser/header-first-gap-invariant.mjs` appshell-active-sprint。
 */
export function ActiveSprintView() {
  return (
    <div data-layout-body="fill" className="px-[var(--layout-space-loose)]">
      <DataTable columns={SPRINT_OPEN_COLUMNS} data={SPRINT_OPEN_ISSUES} maxHeight="none" aria-label="Sprint 42 還沒完成的議題" />
    </div>
  )
}

// ── 議題追蹤的示範資料與 Right panel 議題詳情(展示頁與設計規格「元件總覽」共用一份)──────────────
// 2026-11-11 前這段住在 app-shell.stories.tsx;「元件總覽」的 Right panel 另放一份「訂單詳情」,主區卻是 Sprint 42 議題表 ——
// 兩件事對不上(第三批審查)。改成同一張表其中一筆的議題詳情,兩支 story 讀同一份,不再各寫一份(M17)。

export type Issue = {
  id: string
  title: string
  status: 'In Progress' | 'Backlog' | 'In Review' | 'Done'
  assignee: string
  priority: 'P0' | 'P1' | 'P2'
  due: string
}

export const ISSUES: Issue[] = [
  { id: 'ENG-1042', title: '登入後 redirect 失敗',         status: 'In Progress', assignee: 'Alan Chen',   priority: 'P0', due: '2026-05-22' },
  { id: 'ENG-1041', title: 'Stripe webhook timeout > 10s', status: 'Backlog',     assignee: 'Jamie Lin',   priority: 'P0', due: '2026-05-25' },
  { id: 'ENG-1038', title: 'PeoplePicker multi-select bug', status: 'In Review',  assignee: 'Sophia Wang', priority: 'P1', due: '2026-05-26' },
  { id: 'ENG-1035', title: 'DataTable Safari scroll jitter', status: 'Done',      assignee: 'Marco Tsai',  priority: 'P1', due: '2026-05-20' },
  { id: 'ENG-1031', title: '匯出 CSV 漏特殊字元',           status: 'In Progress', assignee: 'Sophia Wang', priority: 'P2', due: '2026-05-28' },
  { id: 'ENG-1028', title: 'Onboarding 第 3 步無 a11y',     status: 'Backlog',     assignee: 'Jamie Lin',   priority: 'P2', due: '2026-06-02' },
]

/** Right panel「議題詳情」這種內容的寬度(示範值:最小 320 放得下欄位標籤 + 值兩欄,最大 560 免得留言行過長)。 */
export const ISSUE_DETAIL_WIDTH: PanelWidthRange = { min: 320, initial: 360, max: 560 }

// Status / Priority → Tag color mapping(per Tag spec status marker canonical)
const STATUS_COLOR = {
  'In Progress': 'blue',
  'Backlog': 'neutral',
  'In Review': 'yellow',
  'Done': 'green',
} as const

const PRIORITY_COLOR = {
  P0: 'red',
  P1: 'yellow',
  P2: 'neutral',
} as const

/**
 * Aside content:Issue detail panel。
 * @usage-ref: packages/design-system/src/components/DescriptionList/description-list.stories.tsx
 * @usage-consumes: ItemContent(entity identity)+ Tag(status/priority)+ DescriptionList(metadata)
 *
 * Per codex Layer B D1+D2(2026-05-20):
 * - Entity identity(title + id 副標)→ ItemContent(item-anatomy Family 2 subtitle pattern,非 ProfileCard 因 scope 是 people only)
 * - Status / Priority marker → Tag color-coded(per tag.spec.md status use case)
 * - Metadata fields → DescriptionList + DescriptionItem(per description-list.spec.md「Profile / detail panel 的屬性列表」use case)
 *
 * 2026-10-28:原本面板底部還有「分派給我」「標記完成」兩顆按鈕 —— 沒有規格依據、按了沒反應,user 訊息裡搜『分派』『標記完成』都是 0 筆;
 * 詳情面板該放哪些動作是產品內容,範例不替產品決定,拿掉(稽核 M057;ssot PA5)。面板只示範內容。
 * 底部 = bottom 48:右欄高度撐滿版面欄、最後是一般元素(layoutSpace.spec.md 規則 4 第 1 列;user 2026-10-28「這個沒問題」)。
 * 最後一個 DescriptionList 列不自帶下內距(description-list.tsx `last:pb-0`),底部只由這一層給。
 */
export function IssueDetail({ issue }: { issue: Issue | null }) {
  if (!issue) {
    // 還沒選議題:面板主體只放一個 Empty、不傳 placement → 面板下緣是視窗底、不是畫出來的邊 → 無框 → DS 擺成靠上、上下各 2 × bottom
    // (empty.spec.md「垂直定位」判準第 2 條;layoutSpace.css「其他 DS 容器」右側面板那兩個選擇器,BL-392,2026-12-12 同日由置中改靠上)。左右照面板內容自帶的 loose(app-shell.spec.md「Aside body padding」)。
    // 2026-12-12 前這裡是一行灰字「選一個 issue 看詳情」包在 data-layout-body 層裡,沒有任何範例走到
    return (
      <Empty
        icon={MousePointerClick}
        title="還沒選議題"
        description="在左邊的清單按一列的「詳情」,這裡會顯示那一筆的狀態、負責人與截止日"
        className="px-[var(--layout-space-loose)]"
      />
    )
  }
  return (
    <div data-layout-body="fill" className="flex flex-col px-[var(--layout-space-loose)]">
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <ItemContent
            size="lg"
            label={issue.title}
            description={issue.id}
            descriptionTone="muted"
            labelTruncate={false}
            labelClassName="font-medium text-foreground"
          />
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
          <div className="flex flex-wrap gap-1">
            <Tag size="sm" color={STATUS_COLOR[issue.status]}>{issue.status}</Tag>
            <Tag size="sm" color={PRIORITY_COLOR[issue.priority]}>{issue.priority}</Tag>
          </div>
        </div>
        {/* 標籤與日期跟旁邊的議題表同一套:欄名「負責人 / 截止日」;日期走 DataTable 日期欄同一條格式化路徑
            (DatePicker `formatDate`,預設 YYYY/MM/DD —— date-picker.spec.md「格式化」),不直接印 ISO 字串(2026-11-17 重拍前確認) */}
        <DescriptionList orientation="horizontal" divided>
          <DescriptionItem label="負責人">{issue.assignee}</DescriptionItem>
          <DescriptionItem label="截止日">{formatDate(issue.due)}</DescriptionItem>
        </DescriptionList>
      </div>
    </div>
  )
}
