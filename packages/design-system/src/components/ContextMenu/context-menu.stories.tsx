// @story-baseline: packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx#Default
// 打開方式 × 位置住設計規格層 context-menu.anatomy.stories.tsx StateBehavior,收起與焦點住同檔 Accessibility;項目的停用等狀態是 DropdownMenu 的(本檔「檢視分頁右鍵」示範停用原因)。
// 三則都照 context-menu.spec.md「禁止事項」第一條:同一份項目另有看得到的入口(列尾 ⋯ / 表格 rowActions / 分頁 inlineAction),項目寫成一個元件、兩個選單共用。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useRef, useState } from 'react'
import { Archive, Copy, ExternalLink, Folder, Link, MoreVertical, Pencil, Trash2, Upload } from 'lucide-react'
import { fireEvent, within } from 'storybook/test'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from './context-menu'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'

const meta: Meta = {
  title: 'Design System/Components/ContextMenu/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '在檔案、訂單列或分頁上按右鍵，試試與「更多」按鈕相同的操作。觸控可長按，鍵盤可按 Shift+F10 或選單鍵。點一下按鈕就要打開選單時，用 DropdownMenu。',
      },
    },
  },
}
export default meta
type Story = StoryObj

// ── 檔案清單:每個檔案一個右鍵選單 + 列尾 ⋯(同一份項目)──
// 檔案列的左鍵 = 開啟(FileItem onClick);次要動作收在右鍵與列尾 ⋯。刪除真的把那一列拿掉。
type ProjectFile = { id: string; name: string; size: string }
const PROJECT_FILES: ProjectFile[] = [
  { id: 'f1', name: 'Q3 行銷企劃.pdf', size: '2.4 MB' },
  { id: 'f2', name: '品牌識別規範 v2.fig', size: '18 MB' },
  { id: 'f3', name: '客戶訪談逐字稿.docx', size: '640 KB' },
]

type RemoveFn = (id: string, pressed: HTMLElement) => void

/** 檔案的動作:右鍵選單與列尾 ⋯ 共用這一份 */
function FileMenuItems({ file, onDelete }: { file: ProjectFile; onDelete: RemoveFn }) {
  return (
    <>
      <DropdownMenuItem startIcon={ExternalLink} onSelect={() => toast({ title: `開啟「${file.name}」` })}>開啟</DropdownMenuItem>
      <DropdownMenuItem startIcon={Link} onSelect={() => toast({ title: '已複製連結' })}>複製連結</DropdownMenuItem>
      <DropdownMenuItem startIcon={Pencil} onSelect={() => toast({ title: `重新命名「${file.name}」` })}>重新命名</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={(e) => onDelete(file.id, e.currentTarget as HTMLElement)}>刪除</DropdownMenuItem>
    </>
  )
}

// 已存在的專案檔案 = 靜態附件,不帶 status(file-item.spec.md 表單情境 surface="form":「完成後 consumer 清掉 status → 變靜態(無 bar、無 icon)」;
// 同 file-item.stories.tsx「已上傳」)。帶 status="completed" 會在列底多一條 100% 進度條,離列尾 ⋯ 只有 3px,⋯ 的焦點框壓到它。
function FileMenu({ file, onDelete }: { file: ProjectFile; onDelete: RemoveFn }) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <FileItem
          mode="compact"
          name={file.name}
          description={file.size}
          onClick={() => toast({ title: `開啟「${file.name}」` })}
          actions={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={`${file.name} 的更多動作`} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <FileMenuItems file={file} onDelete={onDelete} />
              </DropdownMenuContent>
            </DropdownMenu>
          }
        />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <FileMenuItems file={file} onDelete={onDelete} />
      </ContextMenuContent>
    </ContextMenu>
  )
}

function FileListDemo() {
  const [files, setFiles] = useState(PROJECT_FILES)
  const listRef = useRef<HTMLDivElement>(null)
  const uploadRef = useRef<HTMLButtonElement>(null)
  // 刪除前先把焦點接力交給 DS(keyboard-model-canonical.md「鍵盤移除接力」):選單關閉時焦點接到下一列的 ⋯ → 上一列的 ⋯;
  // 刪到清空 → 退路「上傳檔案」(清單容器接不住焦點,產品自組的清單一律給退路 —— 同 item-anatomy 範例的「邀請」欄位)
  const remove: RemoveFn = (id, pressed) => {
    focusAfterCollectionRemoval(listRef.current, { removed: pressed, selector: 'button[aria-haspopup="menu"]', fallback: uploadRef.current })
    setFiles((all) => all.filter((x) => x.id !== id))
  }
  return (
    <>
      <Toaster />
      {/* 標題 + 清單的主要動作 → 清單 = tight(標題區 → 內容,layoutSpace.spec.md) */}
      <div className="flex max-w-md flex-col gap-[var(--layout-space-tight)]">
        <div className="flex items-center justify-between">
          <h3 className="text-body font-medium text-foreground">專案檔案</h3>
          <Button ref={uploadRef} variant="tertiary" size="sm" startIcon={Upload} onClick={() => toast({ title: '選擇要上傳的檔案' })}>上傳檔案</Button>
        </div>
        {/* @layout-space-magic-ok: compact FileItem 清單列距 4px(file-item.spec.md 多 item 間距表 Compact + surface=form 那一列 gap-1) */}
        <div ref={listRef} className="flex flex-col gap-1" data-probe="file-list">
          {files.map((f) => (
            <FileMenu key={f.id} file={f} onDelete={remove} />
          ))}
        </div>
      </div>
    </>
  )
}

export const FileList: Story = {
  name: '檔案清單右鍵',
  parameters: { docs: { description: { story: '點一下檔案會開啟。在檔案上按右鍵，選單開在指標旁，內容和列尾「更多」相同。' } } },
  render: () => <FileListDemo />,
}

// ── 表格列:整張表一個右鍵選單 + 每列的 ⋯(rowActions,同一份項目)──
// 觸發區的 onContextMenu / onKeyDown 先跑:落在列上 → 記下那一列;落在表頭或空白處 → preventDefault = 這一次不開(context-menu.spec.md「結構」)。
// 鍵盤:Tab 走到某一列的 ⋯ 按 Enter 開同一份選單;焦點在 ⋯ 上按 Shift+F10 也會開那一列的右鍵選單。選單標題寫出訂單編號,提醒動作作用在哪一列。
type Order = { id: string; customer: string; total: number; status: string }
const ORDERS: Order[] = [
  { id: '#1042', customer: '王小明', total: 3280, status: '待出貨' },
  { id: '#1043', customer: '陳美玲', total: 1150, status: '已出貨' },
  { id: '#1044', customer: '林大偉', total: 8900, status: '待付款' },
  { id: '#1045', customer: '張雅婷', total: 640, status: '已出貨' },
]
const ORDER_COLUMNS: DataTableColumnDef<Order>[] = [
  { accessorKey: 'id', header: '訂單編號', meta: { type: 'string', width: 112 } },
  { accessorKey: 'customer', header: '客戶', meta: { type: 'string', width: 128 } },
  { accessorKey: 'total', header: '金額', meta: { type: 'currency', prefix: 'NT$', width: 120 } },
  { accessorKey: 'status', header: '狀態', meta: { type: 'string', width: 112 } },
]
const isMenuKey = (e: React.KeyboardEvent) => e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)

/** 訂單的動作:右鍵選單與列上 ⋯ 共用這一份 */
function OrderMenuItems({ order, onArchive }: { order: Order | null; onArchive: (id: string) => void }) {
  return (
    <>
      <DropdownMenuLabel>訂單 {order?.id}</DropdownMenuLabel>
      <DropdownMenuItem startIcon={ExternalLink} onSelect={() => toast({ title: `檢視訂單 ${order?.id}` })}>檢視詳情</DropdownMenuItem>
      <DropdownMenuItem startIcon={Copy} onSelect={() => toast({ title: `已複製 ${order?.id}` })}>複製訂單編號</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem startIcon={Archive} onSelect={() => { if (order) onArchive(order.id) }}>封存</DropdownMenuItem>
    </>
  )
}

function TableRowsDemo() {
  const [orders, setOrders] = useState(ORDERS)
  const [target, setTarget] = useState<Order | null>(null)
  const ordersRef = useRef(orders)
  ordersRef.current = orders
  const archive = (id: string) => setOrders((all) => all.filter((o) => o.id !== id))
  const pick = (event: React.SyntheticEvent) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-row-index]') : null
    const order = row ? ordersRef.current[Number(row.dataset.rowIndex)] : undefined
    if (!order) { event.preventDefault(); return }
    setTarget(order)
  }
  return (
    <>
      <Toaster />
      <ContextMenu>
        <ContextMenuTrigger asChild onContextMenu={pick} onKeyDown={(e) => { if (isMenuKey(e)) pick(e) }}>
          <div className="max-w-2xl" data-probe="order-table">
            <DataTable
              columns={ORDER_COLUMNS}
              data={orders}
              getRowId={(r) => r.id}
              maxHeight="none"
              aria-label="最近訂單"
              rowActions={(order) => (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={`訂單 ${order.id} 的更多動作`} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <OrderMenuItems order={order} onArchive={archive} />
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <OrderMenuItems order={target} onArchive={archive} />
        </ContextMenuContent>
      </ContextMenu>
    </>
  )
}

export const TableRows: Story = {
  name: '表格列右鍵',
  parameters: { docs: { description: { story: '整張表共用一個右鍵選單，標題會寫出訂單編號。選單開著時，在另一列按右鍵會換成那一列。在表頭按右鍵不會打開。' } } },
  render: () => <TableRowsDemo />,
}

// ── 檢視分頁:每個分頁一個右鍵選單 + 分頁的 inlineAction ⋯(同一份項目)──
// 「多個檢視」分頁:左鍵切換檢視,右鍵或分頁尾的 ⋯「重新命名 / 刪除檢視」(⋯ 是 tabs.spec.md「inlineAction」,鍵盤 Tab 走完分頁後停得到)。
// 只剩一個檢視時「刪除檢視」停用並說明原因(context-menu.spec.md「邊界案例」= DropdownMenu 停用原因)。
const VIEWS = [
  { id: 'board', name: '看板' },
  { id: 'list', name: '清單' },
  { id: 'calendar', name: '行事曆' },
]
type View = (typeof VIEWS)[number]

/** 檢視的動作:右鍵選單與分頁 ⋯ 共用這一份 */
function ViewMenuItems({ view, lastOne, onRemove }: { view: View; lastOne: boolean; onRemove: RemoveFn }) {
  return (
    <>
      <DropdownMenuItem startIcon={Pencil} onSelect={() => toast({ title: `重新命名「${view.name}」` })}>重新命名</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        startIcon={Trash2}
        className="text-error"
        disabled={lastOne}
        disabledReason="至少要留一個檢視"
        onSelect={(e) => onRemove(view.id, e.currentTarget as HTMLElement)}
      >
        刪除檢視
      </DropdownMenuItem>
    </>
  )
}

function ViewTabsDemo() {
  const [views, setViews] = useState(VIEWS)
  const [active, setActive] = useState('board')
  const listRef = useRef<HTMLDivElement>(null)
  // 從右鍵選單(焦點在那顆分頁上打開的)刪掉分頁:選單關閉時焦點接到下一顆 → 上一顆分頁(鍵盤移除接力)
  const remove: RemoveFn = (id, pressed) => {
    // 最後一個檢視不能刪(「刪除檢視」停用並說明原因),清單不會清空 → 不需要退路
    focusAfterCollectionRemoval(listRef.current, { removed: pressed, selector: '[role="tab"]', fallback: null })
    const rest = views.filter((v) => v.id !== id)
    setViews(rest)
    if (active === id && rest[0]) setActive(rest[0].id)
  }
  return (
    <>
      <Toaster />
      <Tabs value={active} onValueChange={setActive} className="max-w-xl">
        <TabsList ref={listRef} data-probe="view-tabs">
          {views.map((v) => (
            <ContextMenu key={v.id}>
              <ContextMenuTrigger asChild anchor="trigger">
                <TabsTrigger
                  value={v.id}
                  inlineAction={
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <ItemInlineActionButton icon={MoreVertical} aria-label={`檢視「${v.name}」的更多動作`} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <ViewMenuItems view={v} lastOne={views.length === 1} onRemove={remove} />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  }
                >
                  {v.name}
                </TabsTrigger>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ViewMenuItems view={v} lastOne={views.length === 1} onRemove={remove} />
              </ContextMenuContent>
            </ContextMenu>
          ))}
        </TabsList>
        {views.map((v) => (
          <TabsContent key={v.id} value={v.id}>
            <p className="text-body text-fg-secondary">「Q3 設計改版」的{v.name}檢視</p>
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}

export const ViewTabs: Story = {
  name: '檢視分頁右鍵',
  parameters: { docs: { description: { story: '在分頁的名稱上按右鍵，選單會對齊那個分頁。刪到只剩一個檢視時，「刪除檢視」會停用並說明原因。' } } },
  render: () => <ViewTabsDemo />,
}

// ── 開啟狀態(給截圖 / 視覺稽核量;M15)──
// 右鍵選單沒有 defaultOpen(一定是使用者在某個位置打開的),由 play 在第一個檔案上派一次 contextmenu。
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => <FileListDemo />,
  play: async ({ canvasElement }) => {
    const row = await within(canvasElement).findByRole('button', { name: '開啟 Q3 行銷企劃.pdf' })
    const r = row.getBoundingClientRect()
    fireEvent.contextMenu(row, { clientX: r.left + 120, clientY: r.top + r.height / 2, button: 2 })
  },
}

// 只給量測閘用(test-only):側欄列的動作鈕畫在列鈕外面(同層兄弟),在它上面按右鍵要開列的右鍵選單
// (context-menu.spec.md「結構」;scripts/gates/browser/context-menu-invariant.mjs SX)。
export const SidebarRowActionProbe: Story = {
  name: '側欄列的動作鈕右鍵(量測用)',
  tags: ['test-only'],
  parameters: { layout: 'fullscreen' },
  render: () => (
    <SidebarProvider>
      <Sidebar aria-label="專案">
        <SidebarContent>
          <SidebarMenu aria-label="專案清單">
            <SidebarMenuItem>
              <ContextMenu>
                <ContextMenuTrigger asChild>
                  <SidebarMenuButton
                    startIcon={Folder}
                    data-probe="sidebar-row"
                    inlineActionsSlot={
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <ItemInlineActionButton icon={MoreVertical} aria-label="「Q3 設計改版」的更多動作" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem startIcon={Pencil}>重新命名</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  >
                    Q3 設計改版
                  </SidebarMenuButton>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <DropdownMenuItem startIcon={Pencil}>重新命名</DropdownMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  ),
}
