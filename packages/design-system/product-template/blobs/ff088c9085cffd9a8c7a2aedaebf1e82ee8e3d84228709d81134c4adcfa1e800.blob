// 完整 AppShell 範例(第二種版面:primary-header)— 對齊 DS canonical `app-shell.stories.tsx#PrimaryHeader` baseline
// (per `packages/design-system/ds-canonical/rules/story-rules.md`「Production-grade composition fidelity」+ M23(d) nearest-same-purpose canonical wins)
//
// @story-baseline: @qijenchen/design-system/components/AppShell/app-shell.stories.tsx#PrimaryHeader
//
// AppShell 有兩種版面(DS `app-shell.spec.md`「layout」表):
//   - primary-sidebar(`App.tsx`,`main.tsx` 預設畫它):側欄頂天立地,品牌在側欄頂、帳號在側欄底
//   - primary-header(本檔):一條全站列橫跨頂部(品牌左、帳號右),側欄與主內容在它下方,主內容欄仍有自己的頁首
// 產品只留一種:要用本檔 → `main.tsx` 改 import `./PrimaryHeaderApp`,刪掉 `App.tsx` 與 `App.stories.tsx`;反之刪本檔與
// `PrimaryHeaderApp.stories.tsx`。導覽、主內容與 App.tsx 同一份起點,兩檔只差外框。
//
// ── 消費的 SSOT ──
//   - 版面:AppShell `layout="primary-header"` + `globalHeader`(DS `app-shell.spec.md`「primary-header = primary-sidebar + 一條 global header」:
//     全站列加在頁首之上,不是取代頁首)
//   - 品牌只出現一次:全站列左側;側欄不放 SidebarHeader(`app-shell.spec.md`「WorkspaceBrand 放置 SSOT」)。
//     Menu 放不下、叫出浮層時浮層蓋住全站列 → 只在浮層那一份把整條全站列(品牌 + 帳號)搬進 SidebarHeader
//     (同檔「浮層精修」;判斷讀 `useSidebarSurface()`,細列那一份不補)
//   - 帳號入口只出現一次:全站列右側 AccountMenu,側欄不放 SidebarFooter(`app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」)
//   - 側欄開關只在全站列(ChromeHeader `leadingRail`:開關與細列圖示對齊);頁首不再放一顆
//   - 主導覽地標:側欄內容包 `<nav aria-label>`(`app-shell.spec.md`「A11y landmark」sidebar 列)
//   - 頁首 / 全站列:ChromeHeader(`header-canonical.spec.md` Background ownership:top-level chrome 自畫 bg-surface)
//
// SSOT 鐵律:
//   - Consumer 只 import `@qijenchen/design-system` public exports
//   - 禁修改 DS source(走 fork DS repo)
//   - 視覺 token 透過 DS 提供的 `@qijenchen/design-system/styles/tokens` 載入
//
// Fork user 替換步驟(與 App.tsx 同):
//   1. 替換 NAV array(新 product 的真實導覽項)
//   2. 替換 WorkspaceBrand 內 workspace 名 / Avatar 顏色,與 AccountMenu 的使用者;AccountMenu 的三個 callback 接上產品的個人資料頁、設定頁與登出
//   3. 替換 DashboardPage 為真實業務內容(用 DS 元件組:DataTable / Chart 等)與自己的資料來源;
//      主區只有一塊內容時,標頭標題就說明了這頁是什麼,不在主區另放標題與說明(DS `app-shell.spec.md`「Main 內塞什麼」)——
//      所以那一頁的導覽字(NAV 的 label)要說得出主區那塊內容;頁首讀同一份 label,側欄項目的字 = 頁首的字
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
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  useSidebarSurface,
  ChromeHeader,
  CHROME_HEADER_AVATAR_PX,
  TooltipProvider,
  TruncatedText,
  Avatar,
  AccountMenu,
  DataTable,
  type DataTableProps,
} from '@qijenchen/design-system'
import { Truck, Users, Settings, FileText, BarChart3 } from 'lucide-react'

// 範本整份畫面用同一種語言 —— 跟 DS 預設文案一致用中文(DS 元件內建的提示、讀屏名稱預設就是中文)
// 第一項 = 範本的首頁(DashboardPage):主區只有「已付款、還沒出貨」的訂單表,導覽字與頁首字都是「待出貨訂單」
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

// ── 品牌(全站列左側;Menu 浮層那一份的 SidebarHeader 也用同一份)──
// Chrome header avatar canonical(header-canonical.spec.md「4.5 Chrome header avatar SSOT」):chrome header 不是 row context → raw <Avatar size={CHROME_HEADER_AVATAR_PX}>(= 24),禁用 <ItemAvatar>
function WorkspaceBrand() {
  return (
    // @layout-space-magic-ok:(待辦 BL-584)AppShell#PrimaryHeader chrome-header-brand baseline owns fixed 8px Avatar-to-label micro spacing; layout-space tokens govern macro spacing
    <div className="flex items-center gap-2 min-w-0">
      <Avatar alt="Acme Product" size={CHROME_HEADER_AVATAR_PX} shape="square" color="blue" solid />
      <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Product</span>
    </div>
  )
}

// ── 帳號入口(全站列右側;DS AccountMenu 自帶個人資料 / 設定 / 登出三項與選單頂的名字)──
// 自己的 avatar 不掛 ProfileCard(那是看「別人」的人員卡;app-shell.spec.md「帳號入口(Account entry)放置 SSOT」)
function AccountEntry() {
  return (
    <AccountMenu
      user={{ name: '林雅婷', avatar: { color: 'blue' } }}
      // fork 後接上產品的個人資料頁、設定頁與登出流程
      onViewProfile={() => {}}
      onOpenSettings={() => {}}
      onSignOut={() => {}}
    />
  )
}

// ── 全站列(primary-header 的 globalHeader:品牌左 + 帳號右;側欄開關放 leadingRail,與細列圖示同一條垂直線)──
function GlobalHeader() {
  return (
    <ChromeHeader className="bg-surface" leadingRail={<SidebarTrigger />}>
      <WorkspaceBrand />
      <div className="flex-1" />
      <AccountEntry />
    </ChromeHeader>
  )
}

// ── 側欄頂排:只在 Menu 浮層那一份補(浮層蓋住全站列,把整條全站列搬進來);並排與細列時沒有頂排 ──
function OverlaySidebarHeader() {
  const menuIsOverlay = useSidebarSurface() === 'overlay'
  if (!menuIsOverlay) return null
  return (
    <SidebarHeader>
      <WorkspaceBrand />
      <div className="flex-1" />
      <AccountEntry />
    </SidebarHeader>
  )
}

// ── Sidebar(collapsible="icon";primary-header 不放 SidebarFooter —— 帳號在全站列右側)──
function AppSidebar() {
  return (
    <Sidebar collapsible="icon" widthRange={MENU_WIDTH}>
      <OverlaySidebarHeader />
      <SidebarContent>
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
    </Sidebar>
  )
}

// ── PageHeader(這一頁的頁首,在主內容欄頂;側欄開關已在全站列,這裡不放)──
// rightSlot 型別用 ReactElement<any, any>(理由同 App.tsx PageHeader:React 19 型別下不用全域 JSX.Element / 裸 ReactElement / ReactNode)
// 標題下限與標題 ↔ 操作群的 loose:同 App.tsx PageHeader(action-bar.spec.md 七「搜尋框 / 標題」)
function PageHeader({ title, rightSlot }: { title: string; rightSlot?: ReactElement<any, any> }) {
  return (
    <ChromeHeader className="bg-surface">
      <h1 className={`text-body-lg font-medium flex-1 min-w-40${rightSlot ? ' me-[calc(var(--layout-space-loose)_-_var(--spacing)_*_2)]' : ''}`}><TruncatedText display="block">{title}</TruncatedText></h1>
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

// 主區只有一塊內容、頁首標題已經說明這頁是什麼 → 不在主區重複放區段標題與說明,表格直接接在頁首下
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

export default function PrimaryHeaderApp() {
  const [activeId, setActiveId] = useState<string>(NAV[0].id)
  // 頁首的字 = 側欄選中項的字:兩邊讀同一個 NAV 項目的 label,不另寫一份
  const current = NAV.find((n) => n.id === activeId) ?? NAV[0]
  // TooltipProvider self-wrap(Storybook story render 跳過 main.tsx → App 必自帶 TooltipProvider context)
  return (
    <TooltipProvider>
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-header"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AppSidebar />}
          globalHeader={<GlobalHeader />}
          header={<PageHeader title={current.label} />}
        >
          <DashboardPage />
        </AppShell>
      </SidebarProvider>
    </TooltipProvider>
  )
}
