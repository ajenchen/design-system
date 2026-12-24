// 完整 AppShell 範例 — 對齊 DS canonical `sidebar.stories.tsx#IconCollapse` baseline
// (per `packages/design-system/ds-canonical/rules/story-rules.md`「整頁情境」+ M23(d) nearest-same-purpose canonical wins)
//
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
// (2026-06-02 conformance-model:@story-baseline = consume canonical 結構的意圖,由靜態 conformance hook 驗
//  〔check_consumer_ds_primitive_misuse〔含 Pattern 8〕/ check_layout_space_magic_numbers / check_story_invariants
//  R7+R8〕。舊的 shell-only 視覺 identity-diff 標記已移除(此範本品牌 Acme Product / nav / 內容 by-design
//  異於 DS demo Acme Inc / MAIN_NAV,連 shell 文字都不同,pixel/DOM identity 即使遮罩內容也必 false-positive,
//  per composition-fidelity.md「禁 拿產品範本(內容刻意不同)去 pixel 比 DS showcase」)。注意:此註解刻意不寫可被 diff script regex
//  解析的標記字面,以免「解釋移除」反而把標記種回去。)
//
// SSOT 鐵律:
//   - Consumer 只 import `@qijenchen/design-system` public exports
//   - 禁修改 DS source(走 fork DS repo)
//   - 視覺 token 透過 DS 提供的 `@qijenchen/design-system/styles/tokens` 載入
//
// Fork user 替換步驟:
//   1. 替換 NAV array(新 product 的真實導覽項)
//   2. 替換 WorkspaceBrand 內 workspace 名 / Avatar 顏色
//   3. 替換 DashboardPage 為真實業務內容(用 DS 元件組:DataTable / Chart 等)與自己的資料來源;
//      主區只有一塊內容時,標頭標題就說明了這頁是什麼,不在主區另放標題與說明(DS `app-shell.spec.md`「Main 內塞什麼」)——
//      所以那一頁的導覽字(NAV 的 label)要說得出主區那塊內容;標頭讀同一份 label,側欄項目的字 = 標頭的字
//      (DS `sidebar.spec.md`「選中項的字 = 那一頁標頭的字」)
//   4. 頁面有主要動作時,放進 PageHeader 的 rightSlot(只放在用得到的那一頁,按鈕要接上真實行為)
//   5. 替換版面寬度設定(MAIN_MIN_WIDTH / MENU_WIDTH)為產品的值:AppShell 的 Main 最小寬必填、Menu 的最大寬產品必給
//      (DS `app-shell.spec.md`「版面規則」§1;§8 消費者指引:Main 最小寬 + 細列寬 + 每種 Right 內容最小寬 ≤ 要支援的最窄 desktop 版面寬,
//      水平捲軸就幾乎不會出現)

import { useState, type ReactElement } from 'react'
import {
  AppShell,
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  ChromeHeader,
  CHROME_HEADER_AVATAR_PX,
  TooltipProvider,
  TruncatedText,
  Avatar,
  ItemAvatar,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DataTable,
  type DataTableProps,
} from '@qijenchen/design-system'
import { Truck, Users, Settings, FileText, BarChart3, User, LogOut } from 'lucide-react'

// 範本整份畫面用同一種語言 —— 跟 DS 預設文案一致用中文(DS 元件內建的提示、讀屏名稱預設就是中文)
// 第一項 = 範本的首頁(DashboardPage):主區只有「已付款、還沒出貨」的訂單表,導覽字與標頭字都是「待出貨訂單」
// (2026-11-15 前是「總覽」—— 主區的區段標題 2026-11-11 拿掉後,「總覽」說不出下面那張表)
const NAV = [
  { id: 'to-ship', label: '待出貨訂單', icon: Truck },
  { id: 'customers', label: '客戶', icon: Users },
  { id: 'orders', label: '訂單', icon: FileText },
  { id: 'reports', label: '報表', icon: BarChart3 },
  { id: 'settings', label: '設定', icon: Settings },
] as const

// ── 版面寬度設定(產品的值;DS `app-shell.spec.md`「版面規則」§1)──
// Main 最小寬:AppShell 必填,DS 不替產品挑預設。480 = 範本起點(示範值,產品依自己最寬的主內容調整)。
const MAIN_MIN_WIDTH = 480
// Menu 最小 / 初始 / 最大:最小與初始 240 = DS 預設(最小是 AppShell 內建的 240、初始是 `--sidebar-width`);最大 DS 沒有既有值,產品必給(範本示範 320)。
const MENU_WIDTH = { min: 240, initial: 240, max: 320 }

// ── Sidebar(對齊 DS IconCollapse baseline:collapsible="icon" + WorkspaceBrand + footer)──
function AppSidebar() {
  return (
    <Sidebar collapsible="icon" widthRange={MENU_WIDTH}>
      <SidebarHeader>
        {/* Chrome header avatar canonical(header-canonical.spec.md「4.5 Chrome header avatar SSOT」):chrome header 不是 row context → raw <Avatar size={CHROME_HEADER_AVATAR_PX}>(= 24),禁用 <ItemAvatar>(會誤啟動 row anatomy lookup)*/}
        {/* @layout-space-magic-ok: Sidebar#IconCollapse chrome-header-brand baseline owns fixed 8px Avatar-to-label micro spacing; layout-space tokens govern macro spacing */}
        <div className="flex items-center gap-2 min-w-0 group-data-[collapsible=icon]:justify-center">
          <Avatar alt="Acme Product" size={CHROME_HEADER_AVATAR_PX} shape="square" color="blue" solid />
          <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Product</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {/* 主導覽地標:AppShell / Sidebar 都不自帶 <nav>,由產品包在 SidebarContent 裡、導覽群組外
            (DS app-shell.spec.md「A11y landmark」sidebar 列;與 PrimaryHeaderApp.tsx 同一寫法) */}
        <nav aria-label="主要導覽">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map(({ id, label, icon }) => (
                  <SidebarMenuItem key={id}>
                    <SidebarMenuButton id={id} startIcon={icon} tooltip={label}>
                      {label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter>
        {/* 對齊 DS canonical UserFooter(sidebar.stories.tsx):footer user 行 = 帳號入口,點開帳號選單
            (DropdownMenu;rule owner = app-shell.spec.md「帳號入口(Account entry)放置 SSOT」——
            自己的 avatar 不掛 ProfileCard,那是看「別人」的人員卡)。asChild + <button type="button">
            + data-sidebar="menu-label" 必有,否則 SidebarMenuButton 把 children 全 wrap 進 ItemLabel 視覺垂直 stack */}
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <SidebarMenuButton asChild tooltip="林雅婷">
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="林雅婷,帳號與設定">
                    <ItemAvatar alt="林雅婷" color="blue" />
                    <span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">林雅婷</span>
                  </button>
                </DropdownMenuTrigger>
              </SidebarMenuButton>
              <DropdownMenuContent align="start" minWidth={280}>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>林雅婷</DropdownMenuLabel>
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
      </SidebarFooter>
    </Sidebar>
  )
}

// ── PageHeader(消費 DS ChromeHeader primitive,2026-06-12 修:原手刻 <header className=...>
// 繞過 header-canonical 全部機械簽名 + 違反「消費 primitive 不 hand-craft」canonical;
// 對齊 _demo-helpers.tsx PageHeader 同款消費形)──
// SidebarTrigger 必有(primary-sidebar mode 的 menu toggle 入口,⌘B keyboard shortcut)
// rightSlot 型別用 ReactElement<any, any>(= 舊全域 JSX.Element 的去全域等價寫法):
//   - 不用裸 JSX.Element:React 19 @types/react 移除「全域」JSX namespace → `JSX.Element` 在 fresh React19 install
//     下 TS2503「Cannot find namespace 'JSX'」(本機 @types/react 19.2.15 仍含全域 shim → 源端 tsc 假陰性,
//     只在 receiver 拿到無 shim 的 19.x fresh install 才炸;2026-06-12 bde81e7e 引入,brick 下游 receiver build + audit)
//   - 不用裸 ReactElement:@types/react@19 預設參數由 any 改 unknown,`ReactElement<unknown>` 因 ReactPortal.children
//     分支不可指派給 ReactNode(TS2322)→ 必顯式 <any, any>(JSX.Element 本就是 ReactElement<any, any>,語意不變)
//   - 不用 ReactNode:workspace app 自帶 @types/react 副本與 DS .d.ts 的 ReactNode 版本 bigint 差異不相容
// 標題是列裡會撐開的可壓縮項目(packages/design-system/src/patterns/action-bar/action-bar.spec.md 七「搜尋框 / 標題」):
//   明確下限 min-w-40(「下限」列的預設 160px;truncate 沒寫下限 = 下限 0);有 rightSlot 時標題補行尾外距,
//   ChromeHeader 的 gap-2 + 這段 = loose(「搜尋框 / 標題 ↔ 操作群間距」列),標題在按鈕前一個 loose 才截斷;沒有操作時不加
function PageHeader({ title, rightSlot }: { title: string; rightSlot?: ReactElement<any, any> }) {
  return (
    <ChromeHeader className="bg-surface">
      <SidebarTrigger />
      <h1 className={`text-body-lg font-medium flex-1 min-w-40 ${rightSlot ? 'me-[calc(var(--layout-space-loose)_-_var(--spacing)_*_2)]' : ''}`}><TruncatedText display="block">{title}</TruncatedText></h1>
      {rightSlot}
    </ChromeHeader>
  )
}

// ── 今日待處理訂單(範例資料:已付款、還沒出貨;fork 後換成產品自己的資料來源)──
// 主內容一律用 DS 元件組(清單用 DataTable,`packages/design-system/ds-canonical/rules/story-rules.md`「整頁情境」),不手刻卡片。
type PendingOrder = { orderNo: string; customer: string; itemCount: number; amount: number; placedAt: string }
const PENDING_ORDERS: PendingOrder[] = [
  { orderNo: 'SO-20261027-0412', customer: '晨光文具行', itemCount: 12, amount: 8640, placedAt: '08:42' },
  { orderNo: 'SO-20261027-0415', customer: '大和精品咖啡', itemCount: 3, amount: 2350, placedAt: '09:05' },
  { orderNo: 'SO-20261027-0421', customer: '森林系選物店', itemCount: 7, amount: 5180, placedAt: '09:37' },
  { orderNo: 'SO-20261027-0428', customer: '北辰科技', itemCount: 25, amount: 31200, placedAt: '10:14' },
  { orderNo: 'SO-20261027-0433', customer: '好日子烘焙坊', itemCount: 4, amount: 1960, placedAt: '10:52' },
  { orderNo: 'SO-20261027-0440', customer: '藍海貿易', itemCount: 9, amount: 12480, placedAt: '11:20' },
]
const PENDING_ORDER_COLUMNS: DataTableProps<PendingOrder>['columns'] = [
  { accessorKey: 'orderNo', header: '訂單編號', meta: { type: 'string', width: 180 } },
  { accessorKey: 'customer', header: '客戶', meta: { type: 'string', width: 200 } },
  { accessorKey: 'itemCount', header: '件數', meta: { type: 'number', width: 100 } },
  { accessorKey: 'amount', header: '金額', meta: { type: 'currency', prefix: 'NT$', width: 140 } },
  { accessorKey: 'placedAt', header: '下單時間', meta: { type: 'time', width: 120 } },
]

// 主區只有一塊內容、頁面標頭(PageHeader 的標題)已經說明這頁是什麼 → 不在主區重複放區段標題與說明,表格直接接在標頭下
// (DS `app-shell.spec.md`「Main 內塞什麼」);表格的讀屏名稱用 aria-label。
function DashboardPage() {
  return (
    // 四邊都是 loose:chrome header → 有框的 DataTable = bounded region(DS `layoutSpace.spec.md` 規則 2)、
    // 左右 = 規則 1、最後是有框的 DataTable → 容器底 = 規則 4「bounded region → 容器底」—— 底由容器自己給(data-layout-body,DS 依最後一個東西判)
    <div data-layout-body="fill" className="px-[var(--layout-space-loose)] pt-[var(--layout-space-loose)]">
      <DataTable columns={PENDING_ORDER_COLUMNS} data={PENDING_ORDERS} maxHeight="none" aria-label="今日待處理訂單" />
    </div>
  )
}

export default function App() {
  const [activeId, setActiveId] = useState<string>(NAV[0].id)
  // 標頭的字 = 側欄選中項的字:兩邊讀同一個 NAV 項目的 label,不另寫一份
  const current = NAV.find((n) => n.id === activeId) ?? NAV[0]
  // TooltipProvider self-wrap(Storybook story render 跳過 main.tsx → App 必自帶 TooltipProvider context)
  return (
    <TooltipProvider>
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AppSidebar />}
          header={<PageHeader title={current.label} />}
        >
          <DashboardPage />
        </AppShell>
      </SidebarProvider>
    </TooltipProvider>
  )
}
