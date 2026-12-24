// @story-history: 尺寸與互動狀態由設計規格 SizeMatrix、StateBehavior 和 Inspector 示範。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Folder, FileText, Plus, MoreVertical,
  User, LogOut, Settings, StarOff,
  Users, Bell, CreditCard, Mail, Calendar, RefreshCw,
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
import { Avatar } from '@/design-system/components/Avatar/avatar'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { DataTable, type DataTableProps } from '@/design-system/components/DataTable/data-table'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { demoPersonData, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Field, FieldError, FieldGroup, FieldLabel, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Switch } from '@/design-system/components/Switch/switch'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '在側欄切換工作區的主要頁面。收合時可保留導覽圖示，或讓整個側欄移出畫面。' } },
  },
}
export default meta

type Story = StoryObj

// ── 共用元件 ─────────────────────────────────────────────────────────────

/**
 * Workspace 品牌 header——Avatar 方塊 + workspace 名稱。
 * 不加 padding——SidebarHeader 已用 loose token 提供水平 padding。
 *
 * Chrome typography:`text-body-lg font-medium`(16px)——跟 page title 同級。
 */
// @canonical-pattern: chrome-header-brand
// Consumer 抄此 pattern 用於 SidebarHeader 內 brand。raw <Avatar size={24}>(chrome header 非 row context)。
// Per header-canonical.spec.md「跨家族共同視覺契約」與 sidebar.spec.md「Chrome 內容的約束」。
const WorkspaceBrand = () => (
  // @layout-space-magic-ok: WorkspaceBrand:Avatar ↔ 工作區名稱 8px —— 規格沒寫 8 這個值(layoutSpace.spec.md「刻意固定值 OK」表只把這類列為 micro / 控件內部間距,sidebar.spec.md「Chrome 內的 text element」只定字級),不由 AI 補進規格(F-S7),沿用已發布值(main 同值)
  <div className="flex items-center gap-2 min-w-0 group-data-[collapsible=icon]:justify-center">
    <Avatar size={24} shape="square" color="blue" solid alt="Acme Inc" />
    <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Inc</span>
  </div>
)

/**
 * User footer——帳號入口(當前使用者)。整行 = 帳號選單(DropdownMenu)觸發點,
 * 點開「個人資料 / 設定 / 登出」。Rule owner = `app-shell.spec.md`
 * 「帳號入口(Account entry)放置 SSOT」:primary-sidebar mode 帳號家 = SidebarFooter,
 * 入口開帳號選單、不是 ProfileCard——ProfileCard 是看「別人」的人員卡
 * (預設動作 Chat / 通話,用在自己身上不對);職稱 / 員工編號等身份資訊歸
 * 帳號選單頂部 DropdownMenuLabel 第二行(text-caption)。
 *
 * Avatar 尺寸遵守 item-layout.spec 的預設:
 * 無 description → inline 模式 24px @ md(20/24/24 for sm/md/lg)
 * 不要為了跟 icon 對齊而把 avatar 改小——不同 prefix 類型(icon 16 / avatar 24)
 * 的 label x 位置略有差異是可接受的,每個 prefix 反映自己的視覺重量(詳見 spec)。
 */
// a11y(2026-07-30 帳號選單 rewrite;取代 2026-04-25 <div role='group'> + Avatar hoverCard 結構):
// SidebarMenuButton asChild → DropdownMenuTrigger asChild → 單一 <button type="button">
// Trigger 的 DOM id 必須留在按鈕，不能交給 SidebarMenuButton 當成切換頁面的 id。
// = 整行唯一 interactive element,無 nested-interactive;aria-expanded / keyboard 由 Radix DropdownMenu 提供。
// @canonical-pattern: sidebar-menu-button-with-avatar
// Consumer 抄此 pattern 用於 SidebarMenuButton 含 Avatar prefix 時必走 asChild + <button type="button"> wrap
// + data-sidebar="menu-label" min-w-0 flex-1 truncate。不走會被 SidebarMenuButton 隱式 wrap 進
// ItemLabel 致 Avatar+text 垂直 stack(2026-05-27 user 抓的 bug)。
// 選單 baseline = dropdown-menu.stories.tsx Groups(DropdownMenuLabel + DropdownMenuGroup 分組)。
// 打開的樣子看本檔最後兩則 test-only 快照(M15;BL-317)。
const UserFooter = ({ menuOpen = false }: { menuOpen?: boolean }) => (
  <SidebarMenu>
    <SidebarMenuItem>
      <DropdownMenu defaultOpen={menuOpen}>
        <SidebarMenuButton asChild tooltip="Alan Chen">
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="帳號與設定">
              <ItemAvatar src={demoPersonPhoto('Alan Chen', 48)} alt="Alan Chen" color="blue" />
              <span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">Alan Chen</span>
            </button>
          </DropdownMenuTrigger>
        </SidebarMenuButton>
        <DropdownMenuContent align="start" minWidth={280}>
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block truncate">Alan Chen</span>
              <span className="block truncate text-caption font-normal text-fg-secondary">Design｜D-0042｜EMP-1001</span>
            </DropdownMenuLabel>
            <DropdownMenuItem startIcon={User}>個人資料</DropdownMenuItem>
            <DropdownMenuItem startIcon={Settings}>設定</DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuItem startIcon={LogOut}>登出</DropdownMenuItem>
          </DropdownMenuGroup>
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
 * (2026-11-06 #56 甲):資料夾 → 裡面的檔案清單;檔案 → 這個檔案的版本紀錄(2026-11-10 PR #172 留言起;原本是屬性清單);專案 → 這個專案的議題;Due soon 等主導覽 →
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
// 專案 → 這個專案的議題(「新增專案與未讀數」新建的專案還沒有議題 → DataTable 自己的空狀態)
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
}

type FileRow = { name: string; updatedAt: string; updatedBy: PersonData }
const FILE_COLUMNS: DataTableProps<FileRow>['columns'] = [
  { accessorKey: 'name', header: '名稱', meta: { type: 'string', width: 280 } },
  { accessorKey: 'updatedAt', header: '最後修改', meta: { type: 'date', width: 160 } },
  { accessorKey: 'updatedBy', header: '修改者', meta: { type: 'person', width: 180 } },
]
// 資料夾 → 裡面的檔案(「混合內容」專案樹的資料夾;有子節點的資料夾就是樹上那幾個子節點)
const FOLDER_FILES: Record<string, FileRow[]> = {
  web: [
    { name: 'frontend', updatedAt: '2026/11/09', updatedBy: TEAM.林雅婷 },
    { name: 'backend', updatedAt: '2026/11/08', updatedBy: TEAM.陳柏翰 },
    { name: 'README.md', updatedAt: '2026/10/30', updatedBy: TEAM.張詠晴 },
  ],
  frontend: [
    { name: 'src', updatedAt: '2026/11/09', updatedBy: TEAM.林雅婷 },
    { name: 'public', updatedAt: '2026/10/21', updatedBy: TEAM.林雅婷 },
    { name: 'package.json', updatedAt: '2026/11/06', updatedBy: TEAM.陳柏翰 },
    { name: 'vite.config.ts', updatedAt: '2026/10/15', updatedBy: TEAM.林雅婷 },
  ],
  backend: [
    { name: 'api', updatedAt: '2026/11/08', updatedBy: TEAM.陳柏翰 },
    { name: 'migrations', updatedAt: '2026/11/03', updatedBy: TEAM.王俊傑 },
    { name: 'Dockerfile', updatedAt: '2026/10/27', updatedBy: TEAM.王俊傑 },
  ],
  mobile: [
    { name: 'iOS', updatedAt: '2026/11/07', updatedBy: TEAM.張詠晴 },
    { name: 'Android', updatedAt: '2026/11/05', updatedBy: TEAM.王俊傑 },
  ],
  ios: [
    { name: 'Podfile', updatedAt: '2026/11/07', updatedBy: TEAM.張詠晴 },
    { name: 'Podfile.lock', updatedAt: '2026/11/07', updatedBy: TEAM.張詠晴 },
    { name: 'Info.plist', updatedAt: '2026/10/22', updatedBy: TEAM.王俊傑 },
  ],
  android: [
    { name: 'build.gradle', updatedAt: '2026/11/05', updatedBy: TEAM.王俊傑 },
    { name: 'gradle.properties', updatedAt: '2026/11/04', updatedBy: TEAM.王俊傑 },
    { name: 'proguard-rules.pro', updatedAt: '2026/10/24', updatedBy: TEAM.王俊傑 },
  ],
  docs: [
    { name: '上線檢查清單.md', updatedAt: '2026/11/04', updatedBy: TEAM.張詠晴 },
    { name: '付款流程說明.md', updatedAt: '2026/10/28', updatedBy: TEAM.林雅婷 },
  ],
  design: [
    { name: '色彩 token.fig', updatedAt: '2026/11/02', updatedBy: TEAM.林雅婷 },
    { name: '元件清單.fig', updatedAt: '2026/10/25', updatedBy: TEAM.林雅婷 },
  ],
  infra: [
    { name: 'terraform', updatedAt: '2026/11/01', updatedBy: TEAM.王俊傑 },
    { name: 'k8s', updatedAt: '2026/10/29', updatedBy: TEAM.王俊傑 },
  ],
  analytics: [
    { name: '每週營收.sql', updatedAt: '2026/11/03', updatedBy: TEAM.張詠晴 },
    { name: '轉換漏斗.sql', updatedAt: '2026/10/31', updatedBy: TEAM.張詠晴 },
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
 * Due soon 等主導覽:同範本 DashboardPage 的做法 —— 一張 DataTable,不做 DS 規定的 dashboard 版型。
 * 2026-11-15 前這一頁的標頭是「Dashboard」:區段標題拿掉後(2026-11-11),標頭說不出下面是「今天到期或快到期的議題」→
 * 側欄項目與標頭一起改成「Due soon」(同一份字,MAIN_NAV)【AI 推導 2026-11-15:要改字、改成哪個字都是 AI 的讀法與選字;
 * user 2026-11-11 回第三批頁的原話是問句「第二題要確保sidebar menu item 的文案跟標頭是一樣的吧？」】。
 */
const PendingIssuesView = () => <MainTable label="今日待處理議題" columns={ISSUE_COLUMNS} data={PENDING_ISSUES} />

/** 專案 → 這個專案進行中的議題(標頭標題就是專案名)。 */
const ProjectIssuesView = ({ project }: { project: string }) => (
  <MainTable label="進行中的議題" columns={ISSUE_COLUMNS} data={PROJECT_ISSUES[project] ?? []} />
)

/**
 * 選到檔案 → 這個檔案的版本紀錄(DataTable:版本 / 說明 / 修改者 / 時間)。
 * 2026-11-10 前是 `max-w-2xl` 包一份 DescriptionList(位置 / 最後修改 / 修改者);那個寬度沿用自改版前「Sprint 42」摘要,
 * description-list.spec.md、layoutSpace.spec.md 都沒有依據。user 2026-11-10 PR #172 留言(逐字):
 * 「為何 description list 沒有撐滿容器寬度？設計原則是？而且我不想要提供主內容是 description list的範例，太浪費空間了」;
 * 同日補充(逐字):「我的意思是不想要看到description list類型的主內容，我建議改成table之類的」。
 * 版面同資料夾 → 檔案清單(layoutSpace「Page 情境」:表格直接接在標頭下,撐滿主區、只扣頁面左右 loose)。日期寫死(story-determinism-invariant)。
 */
type FileVersionRow = { version: string; note: string; author: PersonData; at: string }
const FILE_VERSION_COLUMNS: DataTableProps<FileVersionRow>['columns'] = [
  { accessorKey: 'version', header: '版本', meta: { type: 'string', width: 120 } },
  { accessorKey: 'note', header: '說明', meta: { type: 'string', width: 360 } },
  { accessorKey: 'author', header: '修改者', meta: { type: 'person', width: 180 } },
  { accessorKey: 'at', header: '時間', meta: { type: 'date', width: 160 } },
]
// 最新一筆 = 資料夾清單上 README.md 的「最後修改 2026/10/30、張詠晴」(FOLDER_FILES.web)
const FILE_VERSIONS: Record<string, FileVersionRow[]> = {
  readme: [
    { version: '第 12 版', note: '補上發版流程與上線檢查清單的位置', author: TEAM.張詠晴, at: '2026/10/30' },
    { version: '第 11 版', note: '本機開發改用 pnpm 9', author: TEAM.陳柏翰, at: '2026/10/18' },
    { version: '第 10 版', note: '加入測試環境金流金鑰的申請方式', author: TEAM.林雅婷, at: '2026/09/26' },
    { version: '第 9 版', note: '說明結帳流程改版的議題放在哪個專案', author: TEAM.林雅婷, at: '2026/09/12' },
    { version: '第 8 版', note: 'Node.js 版本需求改成 20', author: TEAM.陳柏翰, at: '2026/08/29' },
    { version: '第 7 版', note: '新增前端與 API 的資料夾說明', author: TEAM.王俊傑, at: '2026/08/14' },
  ],
}

/**
 * 專案樹:資料夾 → 檔案清單、檔案 → 這個檔案的版本紀錄(兩者都是 layoutSpace「Page 情境」:表格直接接在標頭下,同 MainTable)。
 * 頂部依 layoutSpace.spec.md 規則 2「標頭 → bounded region = loose」:標頭下第一個東西是有框的 DataTable(bounded region),
 * 所以 pt = loose(md 16 / lg 24),四邊同為 loose。
 * 閘 `scripts/gates/browser/header-first-gap-invariant.mjs`(2026-11-10 前兩處誤寫 tight —— 抄當時的 TableSection(第一個是區段標題 = element = tight)沒依第一個東西的角色重推規則 2)。
 */
function ProjectTreeView({ id }: { id: string }) {
  const node = PROJECTS_TREE.flatMap((p) => [p, ...(p.children ?? [])]).find((n) => n.id === id)
  if (!node) return null
  if (node.icon === Folder) return <MainTable label={`${node.label} 裡的檔案`} columns={FILE_COLUMNS} data={FOLDER_FILES[id] ?? []} />
  // 樹上唯一的檔案是 README.md(iOS / Android 是 Mobile App 底下的平台資料夾,見 PROJECTS_TREE)
  return <MainTable label={`${node.label} 的版本紀錄`} columns={FILE_VERSION_COLUMNS} data={FILE_VERSIONS[id] ?? []} />
}

// ── 1. 完整佈局(icon 收合模式,預設推薦)────────────────────────────────

export const IconCollapse: Story = {
  name: '完整佈局',
  parameters: { docs: { description: { story: '先選一個頁面，再按左上角的開關或 Cmd/Ctrl+B。收合後，底色仍會標出目前頁面。滑過圖示可查看名稱。' } } },
  render: () => {
    const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)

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
// 專案由使用者建立、底下可以再放子專案 → TreeView(sidebar.spec.md「判斷規則」;user 2026-12-23,BL-876)。
const PROJECTS_SEED: { id: string; label: string; children?: { id: string; label: string }[] }[] = [
  { id: 'checkout', label: '結帳流程改版', children: [{ id: 'payment-page', label: '付款頁' }, { id: 'refund', label: '退款流程' }] },
  { id: 'reconcile', label: '對帳批次' },
  { id: 'notify', label: '支付失敗通知' },
]
const PROJECTS_BACKLOG = ['會員等級重算', '發票寄送']
export const GroupAction: Story = {
  name: '新增專案與未讀數',
  parameters: { docs: { description: { story: '按「所有專案」旁的加號，清單會新增一筆專案。專案底下可以再放子專案，所以用樹狀清單。未讀數只標在 Inbox，其他列不放。收合側欄時，未讀數和整組專案一起隱藏。' } } },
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
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={item.id === 'inbox' ? 'Inbox, 12 unread' : undefined}>
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === 'inbox' && <SidebarMenuBadge count={12} max={99} variant="high" aria-hidden />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup className="group-data-[collapsible=icon]:hidden">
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
              <SidebarGroup key={group.title} {...group.props} className="group-data-[collapsible=icon]:hidden">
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
// 側欄只有「要你處理的未讀」標數量,其他列不放(sidebar.spec.md「側欄的數量徽章」)。level 照 badge.spec.md「選 level 的流程」:未讀 = 有感影響的待辦 → high。
// 徽章是列鈕的同層兄弟、不在按鈕裡,所以數字併進列鈕的讀屏名、徽章本身 aria-hidden(badge.spec.md「aria-label 模式」:由父層整合主內容 + 計數,不念兩次)。
// 只給量測閘用(test-only):scripts/gates/browser/sidebar-main-follows-selection-invariant.mjs 量「點專案、點導覽,主區跟著換」。給人看的未讀數在「新增專案與未讀數」。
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
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={item.id === 'inbox' ? 'Inbox, 12 unread' : undefined}>
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === 'inbox' && <SidebarMenuBadge count={12} max={99} variant="high" aria-hidden />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup className="group-data-[collapsible=icon]:hidden">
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
                        <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label} aria-label={unread ? `${item.label}, ${badgeCount(unread)} unread` : undefined}>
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

// ── 2. 混合內容(SidebarMenu + TreeView)─────────────────────────────────

const PROJECTS_TREE = [
  { id: 'web', label: 'Web App', icon: Folder, children: [
    { id: 'frontend', label: 'frontend', icon: Folder },
    { id: 'backend', label: 'backend', icon: Folder },
    { id: 'readme', label: 'README.md', icon: FileText },
  ]},
  // iOS / Android = 兩個平台的資料夾(真實 repo 的 mobile/ios、mobile/android;2026-11-10 前畫成程式碼檔圖示、點了顯示屬性清單)
  { id: 'mobile', label: 'Mobile App', icon: Folder, children: [
    { id: 'ios', label: 'iOS', icon: Folder },
    { id: 'android', label: 'Android', icon: Folder },
  ]},
  { id: 'docs', label: 'Docs', icon: Folder },
  { id: 'design', label: 'Design System', icon: Folder },
  { id: 'infra', label: 'Infrastructure', icon: Folder },
  { id: 'analytics', label: 'Analytics', icon: Folder },
]

// 收藏(Favorites 群組):真實專案名,沿用同檔「新增專案與未讀數」的專案(稽核 M095:原本 alpha / beta / gamma 是佔位符)
const FAVORITES_SEED = [
  { id: 'fav-checkout', label: '結帳流程改版' },
  { id: 'fav-reconcile', label: '對帳批次' },
  { id: 'fav-notify', label: '支付失敗通知' },
]
const treeLabel = (id: string) => PROJECTS_TREE.flatMap((p) => [p, ...(p.children ?? [])]).find((n) => n.id === id)?.label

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

export const MixedContent: Story = {
  name: '混合內容',
  parameters: { docs: { description: { story: '先選下方專案，再切到上方的 Inbox。底色只標示目前頁面。收合側欄後，專案樹會隱藏。' } } },
  // openMenu 只有檔尾兩則 test-only 快照會給;這一則不給 = 選單都關著
  render: ({ openMenu }: { openMenu?: string }) => {
    // 單一 active state 跨整個 sidebar——SidebarProvider 內建 single-selection,
    // 每個 SidebarMenuButton 只要傳 `id`,點擊自動 setActiveId、isActive 自動算。
    // TreeView 的 selectedIds 需要手動同步(TreeView 有自己的 selection state)。
    const [activeId, setActiveId] = React.useState<string>('frontend')
    const isInMainNav = MAIN_NAV.some((n) => n.id === activeId)
    // Show-more 展示:預設只顯示前 2 個 project,點「查看更多」展開全部
    const [showAllProjects, setShowAllProjects] = React.useState(false)
    const visibleProjects = showAllProjects ? PROJECTS_TREE : PROJECTS_TREE.slice(0, 2)
    const remainingCount = PROJECTS_TREE.length - 2
    const [favorites, setFavorites] = React.useState(FAVORITES_SEED)
    const [showArchived, setShowArchived] = React.useState(true)
    const currentFavorite = favorites.find((x) => x.id === activeId)
    const favoritesRef = React.useRef<HTMLUListElement>(null)
    const inboxRef = React.useRef<HTMLButtonElement>(null)
    // 拿掉一列:焦點給下一列 → 上一列 → Inbox;拿掉的正是目前頁面時,頁面也照同一個順序換過去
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
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        id={item.id}
                        ref={item.id === 'inbox' ? inboxRef : undefined}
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

            {/* User data:TreeView,icon 模式整區隱藏(下方 group 手動加 group-data-[collapsible=icon]:hidden)。
                `collapsible` 讓整個 group 可收合——label 尾端自動加 chevron button 作為
                Collapsible.Trigger(label 本身維持 presentation div,不升格為 button),
                content 用 Radix Collapsible 包起來。
                群組之間的分隔線由 SidebarGroup 的 [&+&]:before 自動處理。 */}
            <SidebarGroup collapsible value="projects" className="group-data-[collapsible=icon]:hidden">
              <SidebarGroupLabel>Projects</SidebarGroupLabel>
              <SidebarGroupContent>
                <TreeView
                  aria-label="Projects"
                  defaultExpandedIds={['web']}
                  selectedIds={new Set(isInMainNav ? [] : [activeId])}
                  onSelectedChange={(ids) => {
                    const first = Array.from(ids)[0]
                    if (first) setActiveId(first)
                  }}
                >
                  {visibleProjects.map((proj) => (
                    <TreeItem key={proj.id} id={proj.id} icon={proj.icon} label={proj.label}>
                      {proj.children?.map((child) => (
                        <TreeItem key={child.id} id={child.id} icon={child.icon} label={child.label} />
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

            {/* Favorites:扁平清單 + hover-reveal inline actions。
                每個 item 傳 `id` 就自動參與整個 sidebar 的 single-selection——
                選 alpha 會自動 deselect Due soon / TreeView 的選項,反之亦然。 */}
            <SidebarGroup className="group-data-[collapsible=icon]:hidden">
              <SidebarGroupLabel>Favorites</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu ref={favoritesRef}>
                  {favorites.map((fav) => (
                    <SidebarMenuItem key={fav.id}>
                      <SidebarMenuButton
                        id={fav.id}
                        data-favorite-row={fav.id}
                        startIcon={Folder}
                        actionsReveal="hover"
                        inlineActionsSlot={<FavoriteRowActions project={fav.label} menuOpen={openMenu === fav.id} onUnfavorite={() => unfavorite(fav.id)} />}
                      >
                        {fav.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                  {/* Disabled favorite(已封存專案):host disabled 時 inline actions
                      整組不渲染——hover 也不出現 ⋯,不可操作就不暗示可操作
                      (sidebar.spec.md「Host disabled 時」+ inline-action.spec.md 宿主 disabled 規則)。 */}
                  {showArchived && (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        startIcon={Folder}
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

        <PageContent title={(isInMainNav ? navLabel(activeId) : treeLabel(activeId) ?? favorites.find((x) => x.id === activeId)?.label) ?? ''}>
          {isInMainNav ? <PendingIssuesView />
            : currentFavorite ? <ProjectIssuesView project={currentFavorite.label} />
            : <ProjectTreeView id={activeId} />}
        </PageContent>
        <Toaster />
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

export const IntegrationSidebar: Story = {
  name: '導覽圖示和服務標誌並列',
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

// ── 5. 頁內子頁選單(sidebar.spec.md「路徑 A」程式給法;BL-002)──────────────
// 主側欄只放一顆「Settings」;設定頁裡左欄是頁內子頁選單 —— 列直接用 Sidebar 的選單零件(長相 / 鍵盤同一份程式),
// SidebarProvider 只給列要的 context(目前子頁 / 列尺寸),不放 <Sidebar> 外框(外框是版面上的 Menu,會接收合與 ⌘B)。
// 外層 <nav> 寬 = Sidebar 預設寬、與內容之間的線由這一欄畫;Provider 外層預設 min-h-svh 是給 app 外殼的 → className="min-h-0"。
// 同一個寫法的對話框版:dialog.stories.tsx「超大檔位:兩欄個人設定」的 SettingsSectionNav。設定內容寫法同該檔(Switch 設定列、Field + Input)。
const WORKSPACE_SETTINGS_PAGES = [
  { id: 'general', label: '一般', icon: Settings },
  { id: 'members', label: '成員與權限', icon: Users },
  { id: 'notifications', label: '通知', icon: Bell },
  { id: 'billing', label: '帳單', icon: CreditCard },
] as const
type WorkspaceSettingsPageId = (typeof WORKSPACE_SETTINGS_PAGES)[number]['id']

function WorkspaceSettingsNav({ page, onPageChange }: { page: WorkspaceSettingsPageId; onPageChange: (next: WorkspaceSettingsPageId) => void }) {
  return (
    <nav aria-label="工作區設定分類" className="flex w-[var(--sidebar-width)] shrink-0 flex-col border-r border-divider">
      <SidebarProvider activeId={page} onActiveChange={(id) => onPageChange(id as WorkspaceSettingsPageId)} className="min-h-0 flex-col">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {WORKSPACE_SETTINGS_PAGES.map((p) => (
                <SidebarMenuItem key={p.id}>
                  <SidebarMenuButton id={p.id} startIcon={p.icon}>{p.label}</SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarProvider>
    </nav>
  )
}

/** 「一般」= 文字欄位,要按才存:「儲存」「還原」緊接在欄位下方靠左,存完 Toast(dialog.spec.md「Footer 按鈕」)。切到別的子頁時只藏起來,打到一半的字還在 */
function WorkspaceGeneralForm({ hidden }: { hidden: boolean }) {
  const form = useFormValidation({
    initialValues: { name: 'Acme 產品團隊', url: 'acme-product' },
    intent: 'update',
    validate: {
      name: (v) => (String(v).trim() ? undefined : '工作區名稱必填'),
      url: (v) => (String(v).trim() ? undefined : '工作區網址必填'),
    },
    onSubmit: () => { toast({ variant: 'success', title: '工作區設定已儲存' }) },
  })
  return (
    <form aria-label="一般" hidden={hidden} onSubmit={form.handleSubmit}>
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>工作區名稱</FieldLabel>
          <Input {...form.getInputProps('name')} />
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.url}>
          <FieldLabel>工作區網址</FieldLabel>
          <Input {...form.getInputProps('url')} />
          <FieldError>{form.errors.url}</FieldError>
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」;同 Field 展示「表單驗證」) */}
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting}>儲存</Button>
        <Button variant="tertiary" disabled={!form.isDirty} onClick={form.reset}>還原</Button>
      </ButtonGroup>
    </form>
  )
}

/** 其他三頁都是開關,一改就生效,沒有按鈕 */
function WorkspaceSettingsBody({ page }: { page: Exclude<WorkspaceSettingsPageId, 'general'> }) {
  if (page === 'members') {
    return (
      <>
        <Switch label="成員可以邀請新成員" description="關閉後只有管理員能寄出邀請" defaultChecked />
        <Switch label="新成員預設為檢視者" description="加入後要由管理員改成編輯者才能修改議題" />
      </>
    )
  }
  if (page === 'notifications') {
    return (
      <>
        <Switch label="議題指派給我時通知" description="桌面通知與信件同時送出" defaultChecked />
        <Switch label="每日摘要" description="每天早上 9:00 寄一封今天到期的議題清單" defaultChecked />
      </>
    )
  }
  return <Switch label="每月寄送電子發票" description="寄到帳單聯絡人 billing@acme.example" defaultChecked />
}

export const InPageSubNav: Story = {
  name: '頁內子頁選單',
  parameters: { docs: { description: { story: '在 Settings 頁內切換子頁，主側欄仍標示 Settings。「一般」按「儲存」才生效，其他三頁改了就生效。按 Cmd/Ctrl+B 只會收合主側欄。' } } },
  render: () => {
    const [activeId, setActiveId] = React.useState<string>('settings')
    const [page, setPage] = React.useState<WorkspaceSettingsPageId>('general')
    const current = WORKSPACE_SETTINGS_PAGES.find((p) => p.id === page) ?? WORKSPACE_SETTINGS_PAGES[0]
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
                      <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label}>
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
          {activeId === 'settings' ? (
            <div className="flex h-full min-h-0">
              <WorkspaceSettingsNav page={page} onPageChange={setPage} />
              <div className="flex min-w-0 flex-1 flex-col gap-[var(--layout-space-loose)] p-[var(--layout-space-loose)]">
                <h2 className="text-h5 text-foreground">{current.label}</h2>
                <WorkspaceGeneralForm hidden={page !== 'general'} />
                {page !== 'general' && <WorkspaceSettingsBody page={page} />}
              </div>
            </div>
          ) : (
            <PendingIssuesView />
          )}
        </PageContent>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// ── 選單打開快照(test-only)───────────────────────────────────────────────
// 側欄裡兩種選單各拍一則打開的樣子(M15;BL-317):同一時間只能有一個選單開著,所以分兩則。畫面就是「混合內容」那一則,
// 只服務截圖與自動檢查,不是給讀者看的範例(story-rules「Technical probe visibility」)。
export const AccountMenuOpen: Story = {
  name: '混合內容 — 帳號選單打開',
  tags: ['test-only'],
  args: { openMenu: 'account' },
  render: MixedContent.render,
}

export const FavoriteMenuOpen: Story = {
  name: '混合內容 — 收藏列選單打開',
  tags: ['test-only'],
  args: { openMenu: 'fav-checkout' },
  render: MixedContent.render,
}
