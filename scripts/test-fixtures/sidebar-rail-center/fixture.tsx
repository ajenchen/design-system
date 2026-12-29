// 「收合前後圖示中心不動」(scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs 的 R8)的測試夾具 —— 閘自己掛載的頁面,不是 story。
// 由 scripts/lib/storybook-css-fixture.mjs 用 esbuild 打包、配同一份 storybook 建置的 CSS 在本機靜態頁開。
//
// 為什麼不是 story:
//   DS 沒有任何一則範例是「單獨使用的 Sidebar × size="lg" × 能收成細列」。AppShell「狀態行為」的 `menuSize` 參數給的是 AppShell 裡的那一格;
//   單獨使用的外框寬走 Sidebar 自己讀的 `--sidebar-width-icon`,不經 AppShell 的量值探針,是另一條路,要另外量。
//   size="lg" 的長相在規格頁的尺寸表已有示範,不為了閘再加一則 story。
// 樣式來自「正在服務的那一份建置」:同一支夾具配 2026-11-13 修正前的建置,量到的就是修正前的細列寬
// (標準密度 × size lg 細列 48、圖示收合後往左 2px)—— 新格在修前建置上會紅的證據就是這樣留的。
// 元件行為來自這次 checkout 的原始碼(每次跑閘重新打包)。
//
// 網址參數 `?size=sm|md|lg`(沒給或不認得 = lg);密度由閘寫在 <html data-density>(同 Storybook 預覽的寫法)。
// 閘另有兩格(F3 / F4)在開頁之後把 `data-density` 掛到側欄外框上(標準密度頁面掛寬鬆密度、寬鬆密度頁面鎖回標準密度),
// 驗 SidebarProvider 外層設的圖示欄穿過外框這道密度邊界繼承下去 —— 那個屬性由閘掛,這支夾具不用為它多一個參數。
// 網址參數 `?scene=rows`:同一個側欄多放兩條骨架列(有圖示 / 沒圖示;閘的 R9)與兩組收起的群組(元件自己記的、產品給 `open` 的;閘的 R10)、
// 兩列自己改尺寸(側欄 lg 放 md 列,其餘放 lg 列;一列帶 `inlineActions`、一列帶 `SidebarMenuAction`;閘的 R11)。
// `?scene=trees`:四組只有樹的群組(收起 / 展開 × 元件自己記 / 產品給 `open`,都沒有加隱藏用的 class)、一組樹加一列有圖示的、一組排在主導覽上面的(閘的 R12)。
// `?scene=menus`:兩列選單觸發鈕,DropdownMenuTrigger 包在列外面 / 裡面各一(閘的 R14);切頁通知記在 `window.__pages`。
// 夾具自己的版面用行內樣式:這個檔不在 Tailwind 的 @source 範圍裡,寫 class 不會產生樣式;DS 元件的樣式來自元件本身。
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarProvider,
  SidebarTrigger,
} from '@/design-system/components/Sidebar/sidebar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { MAIN_NAV } from '@/design-system/stories-helpers/data/sidebar-nav'

const SIZES = ['sm', 'md', 'lg'] as const
type FixtureSize = (typeof SIZES)[number]
const query = new URLSearchParams(window.location.search)
const requested = query.get('size')
const size: FixtureSize = SIZES.find((s) => s === requested) ?? 'lg'

const rowSize: FixtureSize = size === 'lg' ? 'md' : 'lg'
const [FIRST, SECOND] = MAIN_NAV
/** 自己改尺寸的兩列 */
function OwnSizeRows() {
  return (
    <SidebarMenu>
      <SidebarMenuItem data-r11="inline">
        <SidebarMenuButton size={rowSize} startIcon={FIRST.icon} inlineActions={[{ icon: SECOND.icon, label: '更多', onClick: () => {} }]}>{FIRST.label}</SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem data-r11="action">
        <SidebarMenuButton size={rowSize} startIcon={SECOND.icon}>{SECOND.label}</SidebarMenuButton>
        <SidebarMenuAction icon={FIRST.icon} aria-label="更多" />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** 有樹的群組。`own` = 開合由元件自己記,否則產品給 `open`;`row` = 樹後面再放一列有圖示的 */
function TreeGroup({ name, open, own, row }: { name: string; open: boolean; own?: boolean; row?: boolean }) {
  return (
    <SidebarGroup collapsible value={name} {...(own ? { defaultOpen: open } : { open })} data-r12={name}>
      <SidebarGroupLabel>{name}</SidebarGroupLabel>
      <SidebarGroupContent>
        <TreeView aria-label={name}><TreeItem id={`${name}-1`} icon={FIRST.icon} label="結帳流程改版" /><TreeItem id={`${name}-2`} icon={SECOND.icon} label="對帳批次" /></TreeView>
        {row && <SidebarMenu><SidebarMenuItem><SidebarMenuButton startIcon={FIRST.icon} tooltip="所有專案">所有專案</SidebarMenuButton></SidebarMenuItem></SidebarMenu>}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

/** 兩列選單觸發鈕:Trigger 包在列外面、包在裡面 */
function MenuRows() {
  const items = <DropdownMenuContent><DropdownMenuItem>設定</DropdownMenuItem></DropdownMenuContent>
  return (
    <SidebarMenu>
      <SidebarMenuItem data-r14="外面">
        <DropdownMenu>
          <DropdownMenuTrigger asChild><SidebarMenuButton startIcon={FIRST.icon}>林雅婷</SidebarMenuButton></DropdownMenuTrigger>
          {items}
        </DropdownMenu>
      </SidebarMenuItem>
      <SidebarMenuItem data-r14="裡面">
        <DropdownMenu>
          <SidebarMenuButton asChild>
            <DropdownMenuTrigger asChild><button type="button"><span data-sidebar="menu-label">陳志明</span></button></DropdownMenuTrigger>
          </SidebarMenuButton>
          {items}
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** 收起的群組;`open` 給了 = 產品自己管(受控)。產品收到幾次開合通知記在 `window.__groupChanges` */
function ClosedGroup({ name, open, items }: { name: string; open?: boolean; items: typeof MAIN_NAV }) {
  return (
    <SidebarGroup collapsible value={name} defaultOpen={false} open={open} onOpenChange={() => { Object.assign(window, { __groupChanges: Number(Reflect.get(window, '__groupChanges') ?? 0) + 1 }) }} data-r10={name}>
      <SidebarGroupLabel>{name}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.id}><SidebarMenuButton startIcon={item.icon} tooltip={item.label}>{item.label}</SidebarMenuButton></SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function Fixture() {
  return (
    // data-fixture-size:給人看頁面時辨認用;閘不讀這個屬性,它確認「這一頁真的是要量的那個 size」靠量畫出來的圖示寬
    <SidebarProvider size={size} defaultActiveId={query.get('scene') === 'menus' ? FIRST.id : 'dashboard'} onActiveChange={(id) => { Object.assign(window, { __pages: [...(Reflect.get(window, '__pages') ?? []), id] }) }} data-fixture-size={size}>
      <Sidebar collapsible="icon">
        <SidebarContent>
          {query.get('scene') === 'trees' && <TreeGroup name="最上面" own open />}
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
          {query.get('scene') === 'rows' && (
            <>
              <SidebarMenuSkeleton data-r9="skeleton" />
              <SidebarMenuSkeleton data-r9="skeleton-icon" showIcon />
              <OwnSizeRows />
              <ClosedGroup name="收藏" items={MAIN_NAV.slice(0, 2)} />
              <ClosedGroup name="報表" open={false} items={MAIN_NAV.slice(2, 4)} />
            </>
          )}
          {query.get('scene') === 'menus' && <MenuRows />}
          {query.get('scene') === 'trees' && (
            <>
              <TreeGroup name="自己記、展開" own open />
              <TreeGroup name="自己記、收起" own open={false} />
              <TreeGroup name="產品管、展開" open />
              <TreeGroup name="產品管、收起" open={false} />
              <TreeGroup name="樹加一列" own open row />
            </>
          )}
        </SidebarContent>
      </Sidebar>
      <main style={{ flex: 1, minWidth: 0, padding: 24 /* @layout-space-magic-ok: 夾具:固定間距把場景拉開,量的是被測元件自己的座標 */ }}>
        <SidebarTrigger />
      </main>
    </SidebarProvider>
  )
}

const root = document.getElementById('fixture-root')
if (!root) throw new Error('sidebar-rail-center fixture:找不到 #fixture-root')
// 與 Storybook 預覽同一層包裝(packages/storybook-config/preview.tsx sharedDecorators:TooltipProvider + 畫布底色 / 字色);
// Storybook 預設不開 StrictMode,這裡也不開(同 field-open-border、dialog-coexistence 夾具)
createRoot(root).render(
  <TooltipProvider delayDuration={500} skipDelayDuration={300}>
    <div style={{ backgroundColor: 'var(--canvas)', color: 'var(--foreground)' }}>
      <Fixture />
    </div>
  </TooltipProvider>,
)
