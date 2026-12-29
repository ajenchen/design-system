// @story-history: 尺寸與互動狀態由設計規格 SizeMatrix、StateBehavior 和 Inspector 示範。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Folder, Plus, MoreVertical,
  StarOff,
  Mail, Calendar, RefreshCw,
} from 'lucide-react'
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarTrigger,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuItem,
  SidebarMenuButton,
} from './sidebar'
import { MAIN_NAV, navLabel } from '@/design-system/stories-helpers/data/sidebar-nav'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { ItemAvatar, ItemLabel, ItemInlineAction, ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { AccountMenuItems, WorkspaceBrand } from '@/design-system/components/AppShell/_demo-helpers'
import { DataTable, type DataTableProps } from '@/design-system/components/DataTable/data-table'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { demoPersonData, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '在側欄切換工作區的主要頁面。收合時可保留導覽圖示，或讓整個側欄移出畫面。在同一頁切換平行內容，用 Tabs。' } },
  },
}
export default meta

type Story = StoryObj

// ── 共用元件 ─────────────────────────────────────────────────────────────

/**
 * User footer——帳號入口(當前使用者)。整行 = 帳號選單(DropdownMenu)觸發點,
 * 點開帳號選單。Rule owner = `app-shell.spec.md`
 * 「帳號入口(Account entry)放置 SSOT」:primary-sidebar mode 帳號家 = SidebarFooter,
 * 入口開帳號選單、不是 ProfileCard——ProfileCard 是看「別人」的人員卡
 * (預設動作 Chat / 通話,用在自己身上不對)。選單放什麼由產品決定。
 *
 * Avatar 尺寸遵守 item-layout.spec 的預設:
 * 無 description → inline 模式 24px @ md(20/24/24 for sm/md/lg)
 * 不要為了跟 icon 對齊而把 avatar 改小——不同 prefix 類型(icon 16 / avatar 24)
 * 的 label x 位置略有差異是可接受的,每個 prefix 反映自己的視覺重量(詳見 spec)。
 */
// a11y(2026-07-30 帳號選單 rewrite;取代 2026-04-25 <div role='group'> + Avatar hoverCard 結構):
// SidebarMenuButton asChild → DropdownMenuTrigger asChild → 單一 <button type="button">
// Trigger 的 DOM id 留在按鈕；包反了(Trigger 在外)也不會被當成頁面(sidebar.spec.md「Single selection」)。
// = 整行唯一 interactive element,無 nested-interactive;aria-expanded / keyboard 由 Radix DropdownMenu 提供。
// @canonical-pattern: sidebar-menu-button-with-avatar
// Consumer 抄此 pattern 用於 SidebarMenuButton 含 Avatar prefix 時必走 asChild + <button type="button"> wrap
// + data-sidebar="menu-label" min-w-0 flex-1 truncate。不走會被 SidebarMenuButton 隱式 wrap 進
// ItemLabel 致 Avatar+text 垂直 stack(2026-05-27 user 抓的 bug)。
// 選單內容與 AppShell 展示同一份(_demo-helpers.tsx AccountMenuItems)。
// 打開的樣子看本檔最後兩則 test-only 快照(M15;BL-317)。
const UserFooter = ({ menuOpen = false }: { menuOpen?: boolean }) => (
  <SidebarMenu>
    <SidebarMenuItem>
      <DropdownMenu defaultOpen={menuOpen}>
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

/**
 * 主內容區 — header 消費 ChromeHeader primitive(2026-05-20 migrate per
 * header-canonical.spec.md「6. Background ownership」段:top-level chrome
 * 自畫 bg-surface;Element canonical:ChromeHeader 內部用 `<header>`)。
 * Trigger 是唯一的 sidebar 切換入口。
 * 主區放真實頁面內容(D6 甲,user 10-21「D6 照你建議」:不做手刻指標卡、不亂造元件),而且**跟著選到的項目走**
 * (2026-11-06 #56 甲):專案 → 這個專案的議題;「即將到期」等主導覽 →
 * 同範本 DashboardPage 的做法(DS 元件組成的真實內容:「今日待處理」DataTable;apps/template/src/App.tsx)。
 * 每一頁主區都只有一張表格、標頭標題已說明這頁是什麼,所以不在主區重複放區段標題與說明(app-shell.spec.md「Main 內塞什麼」,user 2026-11-11)。
 * 標頭的字 = 側欄選中項的字(sidebar.spec.md「選中項的字 = 那一頁標頭的字」):`title` 一律從側欄那份資料讀(MAIN_NAV 的 `navLabel`、樹 / 收藏 / 專案的 label),
 * 不另寫字面值 —— 2026-11-15 前每一則都留著 `?? 'Dashboard'` 之類的第二份字。
 * dashboard 放什麼由產品決定,DS 不定義卡片 / 內容框架(app-shell.spec.md「Main 內塞什麼」),所以這裡不做成像 DS 規定的版型。
 * 每則的說明寫在 parameters.docs.description.story(story-rules「整頁情境」:畫布不放便條)。
 */
const PageContent = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="flex-1 flex flex-col min-w-0 min-h-svh bg-canvas">
    <ChromeHeader className="bg-surface">
      {/* 不加 -ml-1(text iconOnly 是 p-0 無 padding,
          trigger 直接貼 loose 邊界即對齊) */}
      <SidebarTrigger />
      {/* Chrome typography:跟 workspace brand 同 `text-body-lg font-medium` (16px),
          平等 sibling。「當下在哪頁」的訊號由 sidebar active item 負責,不靠 title 字重 */}
      <h1 className="text-body-lg font-medium">{title}</h1>
    </ChromeHeader>
    <div className="flex-1 overflow-auto">{children}</div>
  </main>
)

// ── 主區內容(跟著選到的項目走)────────────────────────────────────────────
// 版面照 layoutSpace.spec.md「Page 情境(全頁 list / dashboard)」:每一頁主區都只有一張表格,直接接在標頭下(MainTable)——
// 左右 loose(規則 1)、標頭 → 有框的表格 loose(規則 2 bounded region)、表格 → 底 loose(規則 4 第 2 列)。
// 表格資料極簡、不開虛擬捲動 / 拖曳 / 篩選(story-rules「整頁情境」)。日期寫死(story-determinism-invariant)。

// 人員欄傳人員物件(字串只會顯示縮寫,person-display.tsx toPersonData);照片走照片名冊,同一個人全 DS 同一張臉
const TEAM = {
  林雅婷: demoPersonData('林雅婷', 48),
  陳柏翰: demoPersonData('陳柏翰', 48),
  張詠晴: demoPersonData('張詠晴', 48),
  王俊傑: demoPersonData('王俊傑', 48),
} as const

type IssueRow = { key: string; title: string; assignee: PersonData; due: string }
const ISSUE_COLUMNS: DataTableProps<IssueRow>['columns'] = [
  { accessorKey: 'key', header: '議題', meta: { type: 'string', width: 120 } },
  { accessorKey: 'title', header: '標題', meta: { type: 'string', width: 320 } },
  { accessorKey: 'assignee', header: '負責人', meta: { type: 'person', width: 160 } },
  { accessorKey: 'due', header: '截止日', meta: { type: 'date', width: 140 } },
]
const PENDING_ISSUES: IssueRow[] = [
  { key: 'ENG-1042', title: '結帳頁 Apple Pay 按鈕在 Safari 17 不出現', assignee: TEAM.林雅婷, due: '2026/11/10' },
  { key: 'ENG-1041', title: '退款成功後訂單狀態沒有更新', assignee: TEAM.陳柏翰, due: '2026/11/10' },
  { key: 'ENG-1037', title: '對帳報表匯出 CSV 金額少了千分位', assignee: TEAM.張詠晴, due: '2026/11/11' },
  { key: 'ENG-1029', title: '支付失敗通知信的重試連結過期', assignee: TEAM.王俊傑, due: '2026/11/12' },
]
// 專案 → 這個專案的議題(剛建立的專案還沒有議題 → DataTable 自己的空狀態)
const PROJECT_ISSUES: Record<string, IssueRow[]> = {
  結帳流程改版: [
    { key: 'ENG-1042', title: '結帳頁 Apple Pay 按鈕在 Safari 17 不出現', assignee: TEAM.林雅婷, due: '2026/11/10' },
    { key: 'ENG-1041', title: '退款成功後訂單狀態沒有更新', assignee: TEAM.陳柏翰, due: '2026/11/10' },
    { key: 'ENG-1035', title: '運費試算在離島地址回傳錯誤', assignee: TEAM.陳柏翰, due: '2026/11/14' },
    { key: 'ENG-1031', title: '折扣碼欄位按 Enter 會直接送出訂單', assignee: TEAM.林雅婷, due: '2026/11/18' },
  ],
  付款頁: [
    { key: 'ENG-1042', title: '結帳頁 Apple Pay 按鈕在 Safari 17 不出現', assignee: TEAM.林雅婷, due: '2026/11/10' },
    { key: 'ENG-1031', title: '折扣碼欄位按 Enter 會直接送出訂單', assignee: TEAM.林雅婷, due: '2026/11/18' },
  ],
  退款流程: [
    { key: 'ENG-1041', title: '退款成功後訂單狀態沒有更新', assignee: TEAM.陳柏翰, due: '2026/11/10' },
  ],
  對帳批次: [
    { key: 'ENG-1037', title: '對帳報表匯出 CSV 金額少了千分位', assignee: TEAM.張詠晴, due: '2026/11/11' },
    { key: 'ENG-1033', title: '跨日批次在 00:00 前後重複入帳', assignee: TEAM.張詠晴, due: '2026/11/15' },
  ],
  支付失敗通知: [
    { key: 'ENG-1029', title: '支付失敗通知信的重試連結過期', assignee: TEAM.王俊傑, due: '2026/11/12' },
    { key: 'ENG-1026', title: '簡訊通知在夜間時段不應發送', assignee: TEAM.王俊傑, due: '2026/11/20' },
  ],
  會員等級重算: [
    { key: 'ENG-1022', title: '退貨後的消費金額沒有扣回', assignee: TEAM.陳柏翰, due: '2026/11/24' },
    { key: 'ENG-1019', title: '年度重算跑超過維護時段', assignee: TEAM.王俊傑, due: '2026/11/26' },
  ],
  運費試算: [
    { key: 'ENG-1016', title: '超取材積超過上限仍可選擇', assignee: TEAM.林雅婷, due: '2026/11/25' },
  ],
  營收週報: [
    { key: 'ENG-1012', title: '週報的退款金額重複計算', assignee: TEAM.張詠晴, due: '2026/11/27' },
  ],
}

/**
 * 主區只有一張表格:直接接在標頭下,不放區段標題 + 說明(app-shell.spec.md「Main 內塞什麼」;user 2026-11-11 留言(逐字)
 * 「此外我覺得其實大部分的情境根本不用在主內容區又放上標題和描述，因為通常的情境是標頭的標題就可以完整表示這個頁面要幹嘛了吧」)。
 * 表格的讀屏名稱用 aria-label(原本的區段標題文字)。間距照 layoutSpace.spec.md「Page 情境」:標頭 → 有框的 DataTable = bounded region
 * = loose(規則 2)、左右 loose(規則 1)、表格 → 底 loose(規則 4 第 2 列)—— 四邊同為 loose;上下都由容器自判(頂 2026-12-04 BL-082 起,修前這裡手寫 pt)。閘 `scripts/gates/browser/header-first-gap-invariant.mjs`。
 * 2026-11-11 前 Dashboard(現名 Due soon)/ 專案兩處是 TableSection(區段標題 + 說明 + 表格,頂部 tight);資料夾 / 檔案兩處早就是表格直接接標頭。
 */
function MainTable<T extends object>({ label, columns, data }: { label: string; columns: DataTableProps<T>['columns']; data: T[] }) {
  return (
    <div data-layout-body="fill" className="px-[var(--layout-space-loose)]">
      <DataTable columns={columns} data={data} maxHeight="none" aria-label={label} />
    </div>
  )
}

/**
 * 「即將到期」等主導覽:同範本 DashboardPage 的做法 —— 一張 DataTable,不做 DS 規定的 dashboard 版型。
 * 2026-11-15 前這一頁的標頭是「Dashboard」:區段標題拿掉後(2026-11-11),標頭說不出下面是「今天到期或快到期的議題」→
 * 側欄項目與標頭一起改成「Due soon」(同一份字,MAIN_NAV)【AI 推導 2026-11-15:要改字、改成哪個字都是 AI 的讀法與選字;
 * user 2026-11-11 回第三批頁的原話是問句「第二題要確保sidebar menu item 的文案跟標頭是一樣的吧？」】。
 */
const PendingIssuesView = () => <MainTable label="今日待處理議題" columns={ISSUE_COLUMNS} data={PENDING_ISSUES} />

/** 專案 → 這個專案進行中的議題(標頭標題就是專案名)。 */
const ProjectIssuesView = ({ project }: { project: string }) => (
  <MainTable label="進行中的議題" columns={ISSUE_COLUMNS} data={PROJECT_ISSUES[project] ?? []} />
)

// ── 1. 完整佈局(icon 收合模式,預設推薦)────────────────────────────────

// 專案由使用者建立、底下可以再放子專案 → TreeView(sidebar.spec.md「判斷規則」;user 2026-12-23,BL-876)。
type ProjectNode = { id: string; label: string; children?: ProjectNode[] }
const PROJECTS_SEED: ProjectNode[] = [
  { id: 'checkout', label: '結帳流程改版', children: [{ id: 'payment-page', label: '付款頁' }, { id: 'refund', label: '退款流程' }] },
  { id: 'reconcile', label: '對帳批次' },
  { id: 'notify', label: '支付失敗通知' },
]
const PROJECTS_TREE: ProjectNode[] = [
  ...PROJECTS_SEED,
  { id: 'membership', label: '會員等級重算' },
  { id: 'shipping', label: '運費試算' },
  { id: 'sales-report', label: '營收週報' },
]
const findProject = (projects: ProjectNode[], id: string) => projects.flatMap((p) => [p, ...(p.children ?? [])]).find((n) => n.id === id)
// 收藏:沿用上面同一批專案名(稽核 M095:原本 alpha / beta / gamma 是佔位符)
const FAVORITES_SEED = [
  { id: 'fav-checkout', label: '結帳流程改版' },
  { id: 'fav-reconcile', label: '對帳批次' },
  { id: 'fav-notify', label: '支付失敗通知' },
]

/** 收藏列的兩顆動作鈕(寫法同 TreeView 展示的 DocRowActions:⋯ = 真的 DropdownMenu、＋ = 宣告式行內動作):
 *  「更多動作 → 取消收藏」把這一列拿掉;「新增」在這個專案新增一筆議題(Toast 回報,同 UD-B26「送出跳 Toast」)。 */
function FavoriteRowActions({ project, onUnfavorite, menuOpen = false }: { project: string; onUnfavorite: () => void; menuOpen?: boolean }) {
  return (
    <>
    <DropdownMenu defaultOpen={menuOpen}>
      {/* TooltipTrigger 放最內側:放外側時它的 data-state 蓋掉 DropdownMenuTrigger 的 open
          (lib/toggle-under-tooltip.tsx 檔頭;scripts/gates/browser/context-menu-invariant.mjs Z2) */}
      <Tooltip>
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <ItemInlineActionButton icon={MoreVertical} aria-label="更多動作" />
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent>更多動作</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuItem startIcon={StarOff} onClick={onUnfavorite}>取消收藏</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ItemInlineAction action={{ icon: Plus, label: '新增', onClick: () => toast({ variant: 'success', title: `已在「${project}」新增一筆議題` }) }} />
    </>
  )
}

export const IconCollapse: Story = {
  name: '完整佈局',
  parameters: { docs: { description: { story: '先選專案裡的「付款頁」，再切到「收件匣」。底色只標示目前頁面。按「專案」旁的加號，清單最上面會多一個專案。滑過收藏的專案，可從「更多動作」取消收藏。按左上角的開關或 Cmd/Ctrl+B 收合後，主導覽和收藏只留圖示，專案和未讀數會隱藏。' } } },
  // openMenu 只有檔尾兩則 test-only 快照會給;這一則不給 = 選單都關著
  render: ({ openMenu }: { openMenu?: string }) => {
    // 單一 active state 跨整個 sidebar——SidebarProvider 內建 single-selection,
    // 每個 SidebarMenuButton 只要傳 `id`,點擊自動 setActiveId、isActive 自動算。
    // TreeView 的 selectedIds 需要手動同步(TreeView 有自己的 selection state)。
    const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)
    // Show-more 展示:預設只顯示前 3 個專案,點「查看更多」展開全部。剛建立的放最上面、不算進那 3 個,按完就看得到
    const [showAllProjects, setShowAllProjects] = React.useState(false)
    const [createdProjects, setCreatedProjects] = React.useState<ProjectNode[]>([])
    const visibleProjects = [...createdProjects, ...(showAllProjects ? PROJECTS_TREE : PROJECTS_SEED)]
    const remainingCount = PROJECTS_TREE.length - PROJECTS_SEED.length
    const currentProject = findProject([...createdProjects, ...PROJECTS_TREE], activeId)
    // 群組收著時按「建立專案」也要看得到結果 → 一併展開
    const [projectsOpen, setProjectsOpen] = React.useState(true)
    const createProject = () => {
      const n = createdProjects.length + 1
      setCreatedProjects([{ id: `new-project-${n}`, label: n === 1 ? '未命名專案' : `未命名專案 ${n}` }, ...createdProjects])
      setProjectsOpen(true)
    }
    const [favorites, setFavorites] = React.useState(FAVORITES_SEED)
    const [showArchived, setShowArchived] = React.useState(true)
    const currentPage = currentProject ?? favorites.find((x) => x.id === activeId)
    const favoritesRef = React.useRef<HTMLUListElement>(null)
    const inboxRef = React.useRef<HTMLButtonElement>(null)
    // 拿掉一列:焦點給下一列 → 上一列 → 收件匣;拿掉的正是目前頁面時,頁面也照同一個順序換過去
    const unfavorite = (id: string) => {
      const index = favorites.findIndex((x) => x.id === id)
      const list = favoritesRef.current
      focusAfterCollectionRemoval(list, {
        removed: list?.querySelector(`[data-favorite-row="${id}"]`)?.closest('li'),
        selector: '[data-favorite-row]',
        fallback: inboxRef.current,
      })
      if (id === activeId) setActiveId((favorites[index + 1] ?? favorites[index - 1])?.id ?? 'inbox')
      setFavorites(favorites.filter((x) => x.id !== id))
    }

    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            {/* 主導覽——`id` prop 讓每個 button 自動接 SidebarProvider 的 single-selection,
                不需要 consumer 手動 isActive + onClick */}
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {/* 側欄只有「要你處理的未讀」標數量,其他列不放(sidebar.spec.md「側欄的數量徽章」)。徽章是列鈕的同層兄弟、不在按鈕裡,
                      所以數字併進列鈕的讀屏名、徽章本身 aria-hidden(badge.spec.md「aria-label 模式」) */}
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        id={item.id}
                        ref={item.id === 'inbox' ? inboxRef : undefined}
                        startIcon={item.icon}
                        tooltip={item.label}
                        aria-label={item.id === 'inbox' ? '收件匣, 12 則未讀' : undefined}
                      >
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === 'inbox' && <SidebarMenuBadge count={12} max={99} variant="high" aria-hidden />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* User data:TreeView,收成細列時整組由側欄自己藏(sidebar.spec.md「規則 3」),不用加 class。
                `collapsible` 讓整個 group 可收合——label 尾端自動加 chevron button 作為
                Collapsible.Trigger(label 本身維持 presentation div,不升格為 button),
                content 用 Radix Collapsible 包起來。
                群組之間的分隔線由 SidebarGroup 自動處理。
                標題右邊的加號 = 這一組的「新增一筆」,跟收合箭頭並排(sidebar.spec.md「行內動作的命中區 = 懸停底色」)。 */}
            <SidebarGroup collapsible value="projects" open={projectsOpen} onOpenChange={setProjectsOpen}>
              <SidebarGroupLabel>專案</SidebarGroupLabel>
              <SidebarGroupAction icon={Plus} aria-label="建立專案" onClick={createProject} />
              <SidebarGroupContent>
                <TreeView
                  aria-label="專案"
                  defaultExpandedIds={['checkout']}
                  selectedIds={new Set(currentProject ? [activeId] : [])}
                  onSelectedChange={(ids) => {
                    const first = Array.from(ids)[0]
                    if (first) setActiveId(first)
                  }}
                >
                  {visibleProjects.map((proj) => (
                    <TreeItem key={proj.id} id={proj.id} icon={Folder} label={proj.label}>
                      {proj.children?.map((child) => (
                        <TreeItem key={child.id} id={child.id} icon={Folder} label={child.label} />
                      ))}
                    </TreeItem>
                  ))}
                </TreeView>
                {/* Section 底部的「查看更多」——variant="meta" 自動:
                    - fg-muted 文字(視覺退到 meta 層)
                    - font-normal(從 nav 的 medium 退下來)
                    - 不參與 single-selection(不會變 active,不需 id)
                    - hover 時升到 foreground,跟其他 row 共用 row rhythm
                    label x 自然跟上方 tree items 錯位是 feature(meta != data 視覺訊號)*/}
                {remainingCount > 0 && (
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        variant="meta"
                        onClick={() => setShowAllProjects((v) => !v)}
                      >
                        {showAllProjects ? '顯示更少' : `查看更多 (${remainingCount})`}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                )}
              </SidebarGroupContent>
            </SidebarGroup>

            {/* 收藏:扁平清單 + hover-reveal inline actions。
                四列圖示一樣 → 每一列傳 tooltip,收成細列時滑過或聚焦才分得出是哪一個(sidebar.spec.md「規則 1」)。
                每個 item 傳 `id` 就自動參與整個 sidebar 的 single-selection——
                選「對帳批次」會自動取消主導覽 / 專案樹的選項,反之亦然。 */}
            <SidebarGroup>
              <SidebarGroupLabel>收藏</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu ref={favoritesRef}>
                  {favorites.map((fav) => (
                    <SidebarMenuItem key={fav.id}>
                      <SidebarMenuButton
                        id={fav.id}
                        data-favorite-row={fav.id}
                        startIcon={Folder}
                        tooltip={fav.label}
                        actionsReveal="hover"
                        inlineActionsSlot={<FavoriteRowActions project={fav.label} menuOpen={openMenu === fav.id} onUnfavorite={() => unfavorite(fav.id)} />}
                      >
                        {fav.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {/* 停用的收藏(已封存專案):host disabled 時 inline actions
                      整組不渲染——hover 也不出現 ⋯,不可操作就不暗示可操作
                      (sidebar.spec.md「Host disabled 時」+ inline-action.spec.md 宿主 disabled 規則)。 */}
                  {showArchived && (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        startIcon={Folder}
                        tooltip="發票寄送（已封存）"
                        disabled
                        actionsReveal="hover"
                        inlineActionsSlot={<FavoriteRowActions project="發票寄送" onUnfavorite={() => setShowArchived(false)} />}
                      >
                        發票寄送（已封存）
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter menuOpen={openMenu === 'account'} />
          </SidebarFooter>
        </Sidebar>

        <PageContent title={currentPage?.label ?? navLabel(activeId)}>
          {currentPage ? <ProjectIssuesView project={currentPage.label} /> : <PendingIssuesView />}
        </PageContent>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// SidebarMenuAction 的 hover 階梯證據。2026-09-24 起它委派 `ItemInlineActionButton`(不再手刻),
// 所以這則同時是「委派後幾何正確」的視覺回歸樣本:16 圖示 / 18 懸停底色。
// 用 public Sidebar composition render 真實 row/action 關係,不直接複製 action class。
// 兩顆都是選單的觸發鈕:選單開著時維持滑過的底色,不用另外寫(scripts/gates/browser/hover-reveal-open-menu-invariant.mjs 量)。
// 第二列 = `showOnHover`(滑過才出現):沒出現不佔位、出現時字讓位(BL-221),scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs 量這一列。
export const ActionHoverState: Story = {
  name: '側邊欄動作懸停狀態',
  tags: ['test-only'],
  render: () => (
    <div className="w-[320px] overflow-hidden rounded-md border border-divider bg-surface p-2">
      <SidebarProvider defaultActiveId="roadmap" style={{ minHeight: 'auto' }}>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton id="roadmap" startIcon={Folder}>
              產品路線圖
            </SidebarMenuButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuAction icon={MoreVertical} aria-label="更多產品路線圖操作" data-visual-hover-target />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem startIcon={StarOff}>取消收藏</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton id="release-checklist" startIcon={Folder}>
              發布前檢查清單
            </SidebarMenuButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuAction icon={MoreVertical} showOnHover aria-label="更多發布前檢查清單操作" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem startIcon={StarOff}>取消收藏</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>
    </div>
  ),
}

// ── 1b. 群組動作(SidebarGroupAction)──────────────────────────────────────
// 群組標題列右端那顆行內動作鈕:清單型群組的「新增一筆」入口(work-management `AppSidebar.tsx` 的
// All projects + Create project 同款,2026-09-29 補 story,待辦總帳 OE12)。`icon` 必填 —— 2026-09-24 起委派
// `ItemInlineActionButton`,API 從 children 改成 icon prop,刻意不留 children 後備(sidebar.spec.md「API 破壞性變更」,M23(f));
// 尺寸(16 圖示 / 18 懸停底色)由那顆 primitive 決定;位置 = 標題列自己的列尾槽(ItemSuffix,h-[1lh]),跟收合箭頭同一套公式,icon 收合模式整顆隱藏。
// 專案名稱取自代理整頁示範同一個假資料世界(結帳流程改版 …),「建立專案」把待排程的下一個專案加進群組。
const PROJECTS_BACKLOG = ['會員等級重算', '發票寄送']
// 只給量測閘用(test-only):量不可收合群組的加號、未讀數與主區跟著選到的專案換。給人看的加號與未讀數在「完整佈局」。
export const GroupAction: Story = {
  name: '新增專案與未讀數',
  tags: ['test-only'],
  render: function GroupActionStory() {
    const [activeId, setActiveId] = React.useState<string>('checkout')
    const [projects, setProjects] = React.useState(PROJECTS_SEED)
    const createProject = () => {
      const next = PROJECTS_BACKLOG[projects.length - PROJECTS_SEED.length]
      if (!next) return
      setProjects((list) => [...list, { id: `p${list.length + 1}`, label: next }])
    }
    const currentProject = projects.flatMap((p) => [p, ...(p.children ?? [])]).find((p) => p.id === activeId)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {/* 側欄只有「要你處理的未讀」標數量,其他列不放(sidebar.spec.md「側欄的數量徽章」)。徽章是列鈕的同層兄弟、不在按鈕裡,
                      所以數字併進列鈕的讀屏名、徽章本身 aria-hidden(badge.spec.md「aria-label 模式」) */}
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={item.id === 'inbox' ? '收件匣, 12 則未讀' : undefined}>
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === 'inbox' && <SidebarMenuBadge count={12} max={99} variant="high" aria-hidden />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>所有專案</SidebarGroupLabel>
              <SidebarGroupAction icon={Plus} aria-label="建立專案" onClick={createProject} />
              <SidebarGroupContent>
                <TreeView aria-label="所有專案" defaultExpandedIds={['checkout']} selectedIds={new Set(currentProject ? [activeId] : [])} onSelectedChange={(ids) => { const first = Array.from(ids)[0]; if (first) setActiveId(first) }}>
                  {projects.map((p) => (
                    <TreeItem key={p.id} id={p.id} icon={Folder} label={p.label}>
                      {p.children?.map((child) => <TreeItem key={child.id} id={child.id} icon={Folder} label={child.label} />)}
                    </TreeItem>
                  ))}
                </TreeView>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>
        <PageContent title={currentProject?.label ?? navLabel(activeId)}>
          {currentProject ? <ProjectIssuesView project={currentProject.label} /> : <PendingIssuesView />}
        </PageContent>
      </SidebarProvider>
    )
  },
}

// 只給量測閘用(test-only):真實側欄的群組標題只有幾個字(「所有專案」「收藏」),這麼長只為了量截斷與滑過看全文(可收合、不可收合兩種)。(BL-891)
export const LongGroupTitles: Story = {
  name: '群組標題過長',
  tags: ['test-only'],
  render: function LongGroupTitlesStory() {
    const [activeId, setActiveId] = React.useState<string>('checkout')
    const groups = [
      { title: '第四季付款流程改版與退款整合專案', props: { collapsible: true, value: 'payments', defaultOpen: true } as const, items: PROJECTS_SEED },
      { title: '跨部門共用的對帳與通知設定專案', props: {}, items: PROJECTS_BACKLOG.map((label) => ({ id: label, label })) },
    ]
    const current = groups.flatMap((group) => group.items).find((p) => p.id === activeId)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            {groups.map((group) => (
              <SidebarGroup key={group.title} {...group.props}>
                <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <TreeView aria-label={group.title} selectedIds={new Set(group.items.some((p) => p.id === activeId) ? [activeId] : [])} onSelectedChange={(ids) => { const first = Array.from(ids)[0]; if (first) setActiveId(first) }}>
                    {group.items.map((p) => <TreeItem key={p.id} id={p.id} icon={Folder} label={p.label} />)}
                  </TreeView>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>
        <PageContent title={current?.label ?? navLabel(activeId)}>
          <ProjectIssuesView project={current?.label ?? ''} />
        </PageContent>
      </SidebarProvider>
    )
  },
}

// ── 1c. 收件匣未讀數(SidebarMenuBadge)──────────────────────────────────
// 側欄只有「要你處理的未讀」標數量,其他列不放(sidebar.spec.md「側欄的數量徽章」)。level 照 badge.spec.md「具體場景對照」Inbox 那一列:這個 Inbox 裝的是待處理議題,不是信件或私訊 → high。
// 徽章是列鈕的同層兄弟、不在按鈕裡,所以數字併進列鈕的讀屏名、徽章本身 aria-hidden(badge.spec.md「aria-label 模式」:由父層整合主內容 + 計數,不念兩次)。
// 只給量測閘用(test-only):scripts/gates/browser/sidebar-main-follows-selection-invariant.mjs 量「點專案、點導覽,主區跟著換」。給人看的未讀數在「完整佈局」。
export const NavCountBadge: Story = {
  name: '收件匣未讀數',
  tags: ['test-only'],
  render: function NavCountBadgeStory() {
    const [activeId, setActiveId] = React.useState<string>('checkout')
    const project = PROJECTS_SEED.flatMap((p) => [p, ...(p.children ?? [])]).find((p) => p.id === activeId)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={item.id === 'inbox' ? '收件匣, 12 則未讀' : undefined}>
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === 'inbox' && <SidebarMenuBadge count={12} max={99} variant="high" aria-hidden />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>所有專案</SidebarGroupLabel>
              <SidebarGroupContent>
                <TreeView aria-label="所有專案" defaultExpandedIds={['checkout']} selectedIds={new Set(project ? [activeId] : [])} onSelectedChange={(ids) => { const first = Array.from(ids)[0]; if (first) setActiveId(first) }}>
                  {PROJECTS_SEED.map((p) => (
                    <TreeItem key={p.id} id={p.id} icon={Folder} label={p.label}>
                      {p.children?.map((child) => <TreeItem key={child.id} id={child.id} icon={Folder} label={child.label} />)}
                    </TreeItem>
                  ))}
                </TreeView>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>
        <PageContent title={project?.label ?? navLabel(activeId)}>
          {project ? <ProjectIssuesView project={project.label} /> : <PendingIssuesView />}
        </PageContent>
      </SidebarProvider>
    )
  },
}

// 只給量測閘用(test-only):量長名稱在徽章前截斷、不跑到徽章底下,數字變寬(3 → 99+)讓出的寬跟著變(row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
// 不是建議用法 —— 真實側欄不會每列都放徽章、也不會混兩種(user 2026-12-23「真實設計不會有人在sidebar放那麼多種類的badge好嗎？？？？？」)。
const NAV_BADGE_PROBE: Partial<Record<string, number>> = { inbox: 12, notifications: 128 }
const PROJECT_OPEN_ISSUES = [
  { id: 'checkout', label: '結帳流程改版:第四季付款頁與退款流程整合', open: 8 },
  { id: 'reconcile', label: '對帳批次', open: 23 },
  { id: 'notify', label: '支付失敗通知', open: 3 },
]
const badgeCount = (n: number) => (n > 99 ? '99+' : String(n))
export const NavBadgeTruncationProbe: Story = {
  name: '長名稱與寬徽章',
  tags: ['test-only'],
  render: function NavBadgeTruncationProbeStory() {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const project = PROJECT_OPEN_ISSUES.find((p) => p.id === activeId)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {MAIN_NAV.map((item) => {
                    const unread = NAV_BADGE_PROBE[item.id]
                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={unread ? `${item.label}, ${badgeCount(unread)} 則未讀` : undefined}>
                          {item.label}
                        </SidebarMenuButton>
                        {unread ? <SidebarMenuBadge count={unread} max={99} variant="high" aria-hidden /> : null}
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {PROJECT_OPEN_ISSUES.map((p) => (
                    <SidebarMenuItem key={p.id}>
                      <SidebarMenuButton id={p.id} startIcon={Folder} tooltip={p.label} aria-label={`${p.label},${p.open} 個待處理議題`}>
                        {p.label}
                      </SidebarMenuButton>
                      <SidebarMenuBadge count={p.open} variant="medium" aria-hidden />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>
        <PageContent title={project?.label ?? navLabel(activeId)}>
          {project ? <ProjectIssuesView project={project.label} /> : <PendingIssuesView />}
        </PageContent>
      </SidebarProvider>
    )
  },
}

// ── 重新同步一列(inline-action.spec.md「處理中」)────────────────────
const CONNECTED_SERVICES = [
  { id: 'mailbox', label: '公司信箱', icon: Mail },
  { id: 'team-calendar', label: '團隊行事曆', icon: Calendar },
  { id: 'drive', label: '雲端資料夾', icon: Folder },
]
// 主區 = 這個服務同步哪些帳號(MainTable;不用 DescriptionList 當主內容,見上方 FileVersionRow 的 user 2026-11-10 留言)
type SyncAccountRow = { account: string; scope: string; syncedAt: string }
const SYNC_ACCOUNT_COLUMNS: DataTableProps<SyncAccountRow>['columns'] = [
  { accessorKey: 'account', header: '帳號', meta: { type: 'string', width: 280 } },
  { accessorKey: 'scope', header: '同步範圍', meta: { type: 'string', width: 280 } },
  { accessorKey: 'syncedAt', header: '上次同步', meta: { type: 'string', width: 160 } },
]
const SYNC_ACCOUNTS: Record<string, SyncAccountRow[]> = {
  mailbox: [
    { account: 'support@example.com', scope: '收件匣與寄件備份', syncedAt: '12 分鐘前' },
    { account: 'billing@example.com', scope: '收件匣', syncedAt: '12 分鐘前' },
    { account: 'hr@example.com', scope: '最近 90 天的郵件', syncedAt: '1 小時前' },
  ],
  'team-calendar': [
    { account: 'product@example.com', scope: '產品團隊的行程', syncedAt: '35 分鐘前' },
    { account: 'rooms@example.com', scope: '會議室預約', syncedAt: '35 分鐘前' },
    { account: 'holidays@example.com', scope: '公司假日', syncedAt: '1 天前' },
  ],
  drive: [
    { account: 'design@example.com', scope: '設計稿與圖片', syncedAt: '2 小時前' },
    { account: 'finance@example.com', scope: '報價單與合約', syncedAt: '2 小時前' },
    { account: 'marketing@example.com', scope: '活動素材', syncedAt: '3 小時前' },
  ],
}
const SYNC_DELAY = 2500
const SyncServices = () => {
  const [activeId, setActiveId] = React.useState(CONNECTED_SERVICES[0].id)
  const [syncing, setSyncing] = React.useState<string[]>([])
  const [synced, setSynced] = React.useState<string[]>([])
  const accounts = React.useMemo(
    () => (SYNC_ACCOUNTS[activeId] ?? []).map((row) => (synced.includes(activeId) ? { ...row, syncedAt: '剛剛' } : row)),
    [activeId, synced],
  )
  const start = (id: string, label: string) => {
    setSyncing((prev) => [...prev, id])
    setTimeout(() => { setSyncing((prev) => prev.filter((x) => x !== id)); setSynced((prev) => [...prev, id]); toast({ variant: 'success', title: `「${label}」已同步` }) }, SYNC_DELAY)
  }
  return (
    <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
      <Sidebar collapsible="icon">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>連接的服務</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {CONNECTED_SERVICES.map((s) => (
                  <SidebarMenuItem key={s.id}>
                    <SidebarMenuButton
                      id={s.id}
                      startIcon={s.icon}
                      tooltip={s.label}
                      actionsReveal="hover"
                      inlineActions={[{ icon: RefreshCw, label: '重新同步', loading: syncing.includes(s.id), onClick: () => start(s.id, s.label) }]}
                    >
                      {s.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <PageContent title={CONNECTED_SERVICES.find((s) => s.id === activeId)?.label ?? ''}>
        <MainTable label="同步的帳號" columns={SYNC_ACCOUNT_COLUMNS} data={accounts} />
      </PageContent>
      <Toaster />
    </SidebarProvider>
  )
}

export const RowSync: Story = {
  name: '重新同步一列',
  parameters: { docs: { description: { story: '滑過「公司信箱」，按「重新同步」，那顆按鈕會原地轉圈。移開滑鼠它也不會消失，做完才收起來，右邊的上次同步變成「剛剛」。' } } },
  render: () => <SyncServices />,
}

// ── 3. Offcanvas 模式 ─────────────────────────────────────────────────────

// 只給量測閘用(test-only):scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs 量「收起後寬 0、選單項不可聚焦、不畫分隔線」。給人看的在設計規格「狀態行為」。
export const Offcanvas: Story = {
  name: '抽屜收合（離畫面外）',
  tags: ['test-only'],
  render: () => {
    const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)

    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <Sidebar collapsible="offcanvas">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton id={item.id} startIcon={item.icon}>
                        {item.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>

        <PageContent title={navLabel(activeId)}>
          <PendingIssuesView />
        </PageContent>
      </SidebarProvider>
    )
  },
}

// ── 4. Mixed prefix(uniformPrefix:nav icon + brand logo)──────────────
// 量測用:sidebar-standalone-collapse-invariant.mjs 量收成細列時頭像右緣,sidebar-main-follows-selection-invariant.mjs 比主區。
// 整頁跟「完整佈局」只差選單中間三列;讀者看設計規格「尺寸對照表」的「圖示和標誌混排」(沒開 / 開了並排)。

export const IntegrationSidebar: Story = {
  name: '導覽圖示和服務標誌並列',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '比較上方的導覽圖示和下方的服務標誌。圖示寬度不同，名稱仍從同一位置開始。同一份選單裡圖示和標誌並列時才需要這樣對齊，整排都是圖示時不用。' } } },
  render: () => {
    // 用 uniformPrefix 對齊主導覽圖示與服務標誌後面的名稱。
    // 主導覽取 MAIN_NAV 前三項(同一份字;2026-11-15 前這裡另寫一份 Home / Inbox / Team,
    // 「Home」標頭下是「今天到期或快到期的議題」那張表、說不出那張表 → 跟其他則一樣用「Due soon」)
    const NAV_ITEMS = MAIN_NAV.slice(0, 3)
    const [activeId, setActiveId] = React.useState<string>(NAV_ITEMS[0].id)

    const INTEGRATIONS = [
      { id: 'github', label: 'GitHub', color: 'neutral' as const },
      { id: 'slack',  label: 'Slack',  color: 'purple'  as const },
      { id: 'figma',  label: 'Figma',  color: 'red'     as const },
    ]

    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId} uniformPrefix>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <WorkspaceBrand />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV_ITEMS.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label}>
                        {item.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {INTEGRATIONS.map((app) => (
                    <SidebarMenuItem key={app.id}>
                      <SidebarMenuButton id={app.id} tooltip={app.label} asChild>
                        <button type="button">
                          <ItemAvatar shape="square" alt={app.label} color={app.color} />
                          <ItemLabel>{app.label}</ItemLabel>
                        </button>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserFooter />
          </SidebarFooter>
        </Sidebar>

        <PageContent title={[...NAV_ITEMS, ...INTEGRATIONS].find((n) => n.id === activeId)?.label ?? ''}>
          <PendingIssuesView />
        </PageContent>
      </SidebarProvider>
    )
  },
}

// ── 選單打開快照(test-only)───────────────────────────────────────────────
// 側欄裡兩種選單各拍一則打開的樣子(M15;BL-317):同一時間只能有一個選單開著,所以分兩則。畫面就是「完整佈局」那一則,
// 只服務截圖與自動檢查,不是給讀者看的範例(story-rules「Technical probe visibility」)。
export const AccountMenuOpen: Story = {
  name: '完整佈局 — 帳號選單打開',
  tags: ['test-only'],
  args: { openMenu: 'account' },
  render: IconCollapse.render,
}

export const FavoriteMenuOpen: Story = {
  name: '完整佈局 — 收藏列選單打開',
  tags: ['test-only'],
  args: { openMenu: 'fav-checkout' },
  render: IconCollapse.render,
}
