// same-row-mixed-allow: file 含 toolbar Button iconOnly + row ItemInlineActionButton,但兩者在不同 row(toolbar 跟 panel row 分離)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Pencil, Trash2, MoreVertical, Search, Filter, Eye, Download, Plus, ArrowUpDown, Copy, Bug, BookOpen, SquareCheck } from 'lucide-react'
import { DataTable, DataTableCellContent, createDataTableColumnHelper, type DataTableApi, type DataTableColumnDef, type DataTableLabels, type DataTableRowMoveAction, type DataTableSelection } from './data-table'
import { dataTableColumnGroup } from './data-table-column-group'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { Tag } from '@/design-system/components/Tag/tag'
import { ICON_SIZE, ItemPrefix, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { StatusInfoIcon } from '@/design-system/patterns/element-anatomy/status-icon'
import { CAT_SOLID } from '@/design-system/tokens/categorical-color'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { PerfDebugOverlay } from './perf-debug-overlay'
import { DataTableSortManager } from './data-table-sort-manager'
import { DataTableColumnVisibilityPanel } from './data-table-column-visibility-panel'
import {
  DataTableFilterPanel,
  evaluateTree,
  createEmptyFilterTree,
  isFilterTreeActive,
  type DataTableFilterPanelLabels,
  type FilterTree,
} from './data-table-filter-panel'
import type { ExpandedState, SortingState } from '@tanstack/react-table'
import { Button } from '@/design-system/components/Button/button'
import { Empty } from '@/design-system/components/Empty/empty'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { Alert } from '@/design-system/components/Alert/alert'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { DataTableRowMoveItems } from './data-table-row-move'
import { Field, FieldLabel, FieldDescription, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Slider } from '@/design-system/components/Slider/slider'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { DataToolbar, ToolbarPanelItem } from '@/design-system/stories-helpers/scene/data-toolbar'
import { noMatch } from '@/design-system/stories-helpers/scene/no-match'
import { Toolbar, ToolbarOverflowMenu } from '@/design-system/patterns/action-bar/toolbar'
import { DocText, ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
// Issue 3 cleanup(2026-05-10):ScrollArea / ButtonDivider / ItemPrefix / ItemLabel /
// ItemInlineActionButton / ROW_PADDING_BY_SIZE / cn / DnD / dragSourceStyle imports retired —
// 全 column visibility row state machine 移到 <DataTableColumnVisibilityPanel> primitive。
import './column-types' // ColumnMeta declaration merging
import { FirstLineFixture } from './_first-line-fixture'
import { InFieldWidthFixture } from './_in-field-width-fixture'

// ── Sample Data ──────────────────────────────────────────────────────────────

// ── Person sample data canonical ──
// 對齊 ProfileCard.stories「Default」預設呈現:name + subtitle + status + statusMessage + fields
// avatar.spec.md DS-wide:所有 person avatar hover 必出現 ProfileCard,展示資訊一致(不可精簡)
// 兩個預設欄位(ID / 員工編號)走 PersonData 的 id / employeeNumber,不寫進 fields —— 2026-10-21 前 ID 寫在 fields:被去重後排到「員工編號」後面,員工編號則是「-」、副標卻寫著 EMP-xxxx(profile-card.spec.md「兩個預設欄位」;閘 overlay-story-contract S8)
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import { productCatalog } from '@/design-system/stories-helpers/data/product-catalog'
import { orderColumns, ORDER_ROWS, type OrderRow } from '@/design-system/stories-helpers/data/order-table'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const SELLERS: PersonData[] = [
  { name: 'Alice Wonderland Wang', avatarUrl: demoPersonPhoto('Alice Wonderland Wang', 128), description: 'Sales｜Tokyo｜EMP-1001', status: 'online', statusMessage: '出差中,週四回。緊急請聯絡 @bob 代理。', id: 'AWW001', employeeNumber: 'EMP-1001', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'JST (GMT+9)' }] },
  { name: 'Bob Christopher Chen', avatarUrl: demoPersonPhoto('Bob Christopher Chen', 128), description: 'Sales｜Taipei｜EMP-1002', status: 'busy', statusMessage: '會議中,訊息我會儘快回。', id: 'BCC002', employeeNumber: 'EMP-1002', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'TST (GMT+8)' }] },
  { name: 'Carol Liu', avatarUrl: demoPersonPhoto('Carol Liu', 128), description: 'Sales｜Singapore｜EMP-1003', status: 'online', statusMessage: '今日彈性工作。', id: 'CL003', employeeNumber: 'EMP-1003', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'SGT (GMT+8)' }] },
  { name: 'Alexander Hamilton Zhang', avatarUrl: demoPersonPhoto('Alexander Hamilton Zhang', 128), description: 'Sales｜Shanghai｜EMP-1004', status: 'away', statusMessage: '已離開辦公室,週一回。', id: 'AHZ004', employeeNumber: 'EMP-1004', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'CST (GMT+8)' }] },
  { name: 'David Wu', avatarUrl: demoPersonPhoto('David Wu', 128), description: 'Sales｜Hong Kong｜EMP-1005', status: 'online', statusMessage: '可線上協助。', id: 'DW005', employeeNumber: 'EMP-1005', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'HKT (GMT+8)' }] },
  { name: 'Elizabeth Montgomery Johnson', avatarUrl: demoPersonPhoto('Elizabeth Montgomery Johnson', 128), description: 'Sales｜Sydney｜EMP-1006', status: 'offline', statusMessage: '已下線,明早 9:00 上線。', id: 'EMJ006', employeeNumber: 'EMP-1006', fields: [{ label: '部門', value: 'Sales / APAC' }, { label: '時區', value: 'AEST (GMT+10)' }] },
]

interface Product {
  sku: string
  name: string
  category: string
  stock: string
  seller: PersonData
  updatedAt: string
  price?: number
  note?: string
}

const sampleData: Product[] = [
  { sku: 'PRD-001', name: 'Wireless Bluetooth Headphones', category: 'Electronics', stock: 'In stock', seller: SELLERS[0], updatedAt: '2025/03/12', price: 2490 },
  { sku: 'PRD-002', name: 'Ergonomic Office Chair with Lumbar Support', category: 'Furniture', stock: 'Low stock', seller: SELLERS[1], updatedAt: '2025/03/14', price: 8900 },
  { sku: 'PRD-003', name: 'Organic Green Tea 100 Bags', category: 'Food', stock: 'In stock', seller: SELLERS[2], updatedAt: '2025/03/15', price: 350 },
  { sku: 'PRD-004', name: 'USB-C Hub 7-in-1 Adapter', category: 'Electronics', stock: 'Out of stock', seller: SELLERS[3], updatedAt: '2025/03/16', price: 1290 },
  { sku: 'PRD-005', name: 'Stainless Steel Water Bottle 750ml', category: 'Lifestyle', stock: 'In stock', seller: SELLERS[4], updatedAt: '2025/03/18', price: 680 },
  { sku: 'PRD-006', name: 'Mechanical Keyboard with Cherry MX Brown Switches and RGB Backlight', category: 'Electronics', stock: 'In stock', seller: SELLERS[5], updatedAt: '2025/03/20', price: 3200 },
]

const dataWithNotes: Product[] = sampleData.map((p, i) => ({
  ...p,
  note: i % 2 === 0
    ? 'This product requires special packaging for international shipping. Please verify customs documentation before dispatch.'
    : 'Standard delivery.',
}))

// 大量資料(虛擬捲動 / 分頁 / 排序示範):商品目錄的單一住所 = stories-helpers/data/product-catalog.ts
//(2026-10-20 R1b-T7:原本本檔、設計原則頁、設計規格頁各寫一支產生器;本檔原本的品名池與算法原樣搬過去,輸出逐筆相同)。
// 本檔只再對應賣家欄。
function generateLargeData(count: number): Product[] {
  return productCatalog(count).map((c) => ({
    sku: c.sku,
    name: c.name,
    category: c.category,
    stock: c.stock,
    seller: SELLERS[c.index % SELLERS.length],
    updatedAt: c.updatedAt,
    price: c.price,
  }))
}

// ── 範例區段(標題 + 說明 + 範例)──────────────────────────────────────────────────────────────────
// 2026-10-28 起改用共用的 `ExampleSection`(stories-helpers/examples/tutorial-page.tsx):標題 ↔ 說明 2px、標題區 → 範例 loose,
// 跟著密度走(user 2026-10-21 A4「我認為標題+說明 -> 內容之間的距離應該 loose」;之前本檔自己的 Section 寫死 tight)。
// 一頁多則有標題的範例上下疊 → 共用的 `ExampleStack`(範例之間 loose × 2,user 2026-10-27 Q2「照你建議」①;
// 值依 tutorial-page 閘 R7 只寫在 stories-helpers/examples/tutorial-page.tsx)。
// 寬度不是區段的事:篩選面板那幾段要 680px 上限(面板的閱讀寬),由呼叫端傳 className(FILTER_SECTION_WIDTH)。
const FILTER_SECTION_WIDTH = 'w-full max-w-[680px]'

// 三則「各種狀態」都把面板攤開並排,× 不會關:同一段提示只寫一次
const PinnedPanelNote = () => (
  <DocText>面板固定攤開，方便比較不同狀態，按 × 不會關閉。實際的開關請看<StoryLink kind="Design System/Components/DataTable/展示" name="選取 + 批次操作">選取 + 批次操作</StoryLink>。</DocText>
)

// ── 範例裡的按鈕都接上真的反應(2026-10-28)────────────────────────────────────────────────────────
// 之前本檔的新增 / 編輯 / 刪除 / 更多 / 下載 / 匯出全沒有 onClick(user 2026-09-08「一堆按鈕都無法正常反應」)。
// 做法照 DS 既有範例:表單對話框 = dialog.stories.tsx「表單」(useFormValidation、送出跳 Toast);
// 刪除先確認:對話框裡最後那一下才是 primary + danger(button.spec.md 強調等級表);「⋯」= 真的打開選單、列出收進去的動作;
// 匯出 / 下載 = 跳通知。用到通知的 story 自己掛 <Toaster />(toast.spec.md:每個獨立 story root 一個)。
function NameFormDialog({ open, onOpenChange, title, label, placeholder, submitLabel, initialValue = '', intent = 'create', onSubmit }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  label: string
  placeholder?: string
  submitLabel: string
  initialValue?: string
  /** 新增 = create;編輯既有那一筆 = update(沒改就停用,form-validation.spec.md「Submit Button 狀態」第二列) */
  intent?: 'create' | 'update'
  onSubmit: (value: string) => void
}) {
  // 需要填的只有這一欄 → 空白時送出鈕停用(form-validation.spec.md「Submit Button 狀態」第三列;hook 的 soleRequiredField 算);
  // 編輯(intent: 'update')另加「沒改停用」,兩者並用
  const form = useFormValidation({
    initialValues: { value: initialValue },
    intent,
    soleRequiredField: 'value',
    validate: { value: (v) => (String(v).trim() ? undefined : `${label}必填`) },
    onSubmit: (values) => {
      onSubmit(String(values.value).trim())
      onOpenChange(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    onOpenChange(next)
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/* 只有一個欄位 → sm(dialog.spec.md「寬度檔位」) */}
      <DialogContent height="hug" width="sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Field required invalid={!!form.errors.value}>
            <FieldLabel>{label}</FieldLabel>
            <Input placeholder={placeholder} {...form.getInputProps('value')} />
            <FieldError>{form.errors.value}</FieldError>
          </Field>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>{submitLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmDeleteDialog({ open, onOpenChange, title, confirmLabel = '刪除', onConfirm }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  confirmLabel?: string
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent height="hug" width="sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className="text-body">刪除後無法復原。</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary" danger onClick={onConfirm}>{confirmLabel}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 商品列的「編輯 / 刪除 / ⋯」:編輯開表單改名稱、刪除先確認、⋯ 列出全部操作(編輯、複製 SKU、刪除)。回傳的 dialogs 放在 story 裡任何位置 */
function useProductRowActions(initial: Product[]) {
  const [rows, setRows] = React.useState(initial)
  const [editing, setEditing] = React.useState<Product | null>(null)
  const [deleting, setDeleting] = React.useState<Product | null>(null)
  const editButton = (row: Product) => <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label="編輯" onClick={() => setEditing(row)} />
  const deleteButton = (row: Product) => <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除" onClick={() => setDeleting(row)} />
  const moreMenu = (row: Product) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多操作" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem startIcon={Pencil} onClick={() => setEditing(row)}>編輯</DropdownMenuItem>
        <DropdownMenuItem startIcon={Copy} onClick={() => { void navigator.clipboard?.writeText(row.sku).catch(() => {}); toast({ title: `已複製 SKU ${row.sku}` }) }}>複製 SKU</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem startIcon={Trash2} className="text-error" onClick={() => setDeleting(row)}>刪除</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const dialogs = (
    <>
      {/* key = 正在編輯的那一列:換一列就重新帶入它的名稱(useFormValidation 的初始值只在掛上時讀一次) */}
      <NameFormDialog
        key={editing?.sku ?? 'none'}
        open={editing !== null}
        onOpenChange={(o) => { if (!o) setEditing(null) }}
        title="編輯商品"
        label="商品名稱"
        submitLabel="儲存"
        initialValue={editing?.name ?? ''}
        intent="update"
        onSubmit={(name) => {
          const sku = editing?.sku
          setRows((rs) => rs.map((r) => (r.sku === sku ? { ...r, name } : r)))
          toast({ variant: 'success', title: '已儲存變更' })
        }}
      />
      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(o) => { if (!o) setDeleting(null) }}
        title={`刪除「${deleting?.name ?? ''}」?`}
        onConfirm={() => {
          const sku = deleting?.sku
          setRows((rs) => rs.filter((r) => r.sku !== sku))
          toast({ variant: 'success', title: '已刪除 1 個商品' })
        }}
      />
    </>
  )
  return { rows, setRows, editButton, deleteButton, moreMenu, dialogs }
}

/** 工具列末端「⋯」裡的固定項目:真的會動(匯出 CSV → 跳通知)。「⋯」本身由 `ToolbarOverflowMenu` 畫(末端溢出,action-bar.spec.md 第六節;BL-633) */
function ToolbarExportItem({ exportCount }: { exportCount: number }) {
  return (
    <DropdownMenuItem startIcon={Download} onClick={() => toast({ title: `已開始匯出 ${exportCount} 筆資料(CSV)` })}>匯出 CSV</DropdownMenuItem>
  )
}

// ── Column Definitions ───────────────────────────────────────────────────────

const col = createDataTableColumnHelper<Product>()

// 2026-05-06 v14.3 DS canonical:column 寬度走 `meta.width` / `meta.minWidth`
// (避開 `size: 'sm'|'md'|'lg'` density 命名衝突)。內部 pre-process copy 到 TanStack root size。
const baseColumns = [
  col.accessor('sku', { header: 'SKU', meta: { type: 'string', width: 100, minWidth: 80 } }),
  col.accessor('name', { header: 'Product', meta: { type: 'string', width: 280, minWidth: 120 } }),
  col.accessor('category', { header: 'Category', meta: { type: 'select', width: 120 } }),
  col.accessor('stock', { header: 'Stock', meta: { type: 'select', width: 110 } }),
  col.accessor('seller', { header: 'Seller', meta: { type: 'person', width: 150 } }),
  col.accessor('updatedAt', { header: 'Updated', meta: { type: 'date', width: 120 } }),
]

const columnsWithPrice = [
  ...baseColumns,
  col.accessor('price', {
    header: 'Price',
    meta: { type: 'currency', prefix: '$', width: 120 },
  }),
]

const columnsWithNote = [
  col.accessor('sku', { header: 'SKU', meta: { type: 'string', wrap: true, width: 100 } }),
  col.accessor('name', { header: 'Product', meta: { type: 'string', wrap: true, width: 200 } }),
  col.accessor('note', {
    header: 'Note', meta: { type: 'string', wrap: true, width: 300 } }),
  col.accessor('category', { header: 'Category', meta: { type: 'select', width: 120 } }),
  col.accessor('seller', { header: 'Seller', meta: { type: 'person', width: 150 } }),
]

// ── Stories ───────────────────────────────────────────────────────────────────

const meta: Meta<typeof DataTable> = {
  title: 'Design System/Components/DataTable/展示',
  component: DataTable as any,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '比較多筆商品、訂單或任務，並在原處排序、選取或修改資料時，用 DataTable。只看一筆資料的屬性用 DescriptionList，逐層瀏覽資料夾用 TreeView。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// Retired 2026-05-16 audit Dim 24:`ColumnTypes` 跟 anatomy.stories.tsx:167 重複(同 9-type 自動渲染 + col helper demo)。
// Anatomy 是 type-system structural canonical home(用 Product col helper 對齊其他 anatomy 範例);
// 本 showcase 版用 custom `TypeDemo` interface,不對齊 anatomy 通用 type → noise。Retire showcase 版,anatomy 保留。

// 對齊規則(數字與金額靠右、其他靠左)的住所 = 設計規格 `ColumnTypes`(欄位類型表的「預設對齊」欄)。

/* ── 調整欄位:點欄名排序、拖欄名換順序(enableColumnReorder + columnDef.meta.locked)、拖分隔線改寬(enableColumnResize)──
   設計準則:header 任一 reorderable cell 可拖,
   drop indicator 在 target column 邊緣。SKU 標 `meta.locked=true` 鎖定不可拖,亦不可
   接受 drop(主欄固定在最前)。System column(__select__)永遠鎖。
   Pinned column 仍可 reorder 但只在自己 region 內(left/center/right 不跨 region)。 */
export const ColumnReorder: Story = {
  name: '調整欄位（排序、順序與寬度）',
  render: () => {
    // 2026-09-07 修:原本漏了 `seller`。TanStack 對沒列進 columnOrder 的欄位仍會渲染
    // (排在有序的之後),於是畫面上有 7 欄、state 只有 6 個 —— 把某欄拖到 `seller` 上時
    // 這個 handler 的 `indexOf` 回 -1 直接 `return prev`,順序不動,
    // 但 DS 已經送出重排請求、螢幕閱讀器會聽到「已移動」。
    // **列全**才是 controlled columnOrder 的正確用法。
    const initialOrder = ['sku', 'name', 'category', 'price', 'stock', 'updatedAt', 'seller']
    const [columnOrder, setColumnOrder] = React.useState<string[]>(initialOrder)
    const lockedCols = columnsWithPrice.map((c) => {
      const ak = (c as { accessorKey?: string }).accessorKey
      return ak === 'sku' ? { ...c, meta: { ...(c.meta ?? {}), locked: true } } : c
    }) as DataTableColumnDef<Product>[]
    const handleColumnReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setColumnOrder((prev) => {
        const next = prev.filter((id) => id !== sourceId)
        const targetIdx = next.indexOf(targetId)
        if (targetIdx === -1) return prev
        const insertAt = position === 'before' ? targetIdx : targetIdx + 1
        next.splice(insertAt, 0, sourceId)
        return next
      })
    }
    return (
      <ExampleGroup className="max-w-5xl">
        <DocText>
          點欄名排序，再按住 Shift 點另一欄加入下一個排序條件。箭頭是方向，數字是順位，超過第九顯示「9+」。直接點還沒排序的欄，會改成只用那一欄排序。點已排序的欄只會切換方向，要移除就從欄位選單選「取消排序」。
        </DocText>
        <DocText>
          拖曳欄名換順序，等指示線出現在目標欄左側或右側再放開。拖曳欄名右側的分隔線改變寬度。<strong>SKU 鎖定</strong>在第一欄，無法移動，也不能當作落點，但仍可改變寬度。
        </DocText>
        <DataTable
          columns={lockedCols}
          data={sampleData}
          maxHeight="none"
          tableOptions={{ state: { columnOrder } }}
          enableColumnResize
          enableColumnReorder
          onColumnReorder={handleColumnReorder}
        />
      </ExampleGroup>
    )
  },
}

/* ── 標頭分組(BL-1580;data-table-header.spec.md「標頭分組」):同一批數字分兩季比,欄名重複靠上面那一層分 ── */
interface AccountQuarter { id: string; customer: string; owner: string; target: number; actual: number; rate: number; lastTarget: number; lastActual: number; lastRate: number }

const ACCOUNT_QUARTERS: AccountQuarter[] = [
  { id: 'a1', customer: '遠東建設', owner: '林怡君', target: 1200, actual: 1340, rate: 112, lastTarget: 980, lastActual: 1010, lastRate: 103 },
  { id: 'a2', customer: '台灣高鐵', owner: '陳柏翰', target: 860, actual: 790, rate: 92, lastTarget: 820, lastActual: 845, lastRate: 103 },
  { id: 'a3', customer: '中華電信', owner: '王雅婷', target: 640, actual: 655, rate: 102, lastTarget: 600, lastActual: 612, lastRate: 102 },
  { id: 'a4', customer: '統一企業', owner: '林怡君', target: 1520, actual: 1488, rate: 98, lastTarget: 1400, lastActual: 1466, lastRate: 105 },
  { id: 'a5', customer: '長榮航空', owner: '張志豪', target: 730, actual: 812, rate: 111, lastTarget: 700, lastActual: 655, lastRate: 94 },
]

const quarterCol = createDataTableColumnHelper<AccountQuarter>()

/** 「欄位顯示」面板的清單照標頭的組列:兩個「目標」靠上面的組名分 */
const QUARTER_PANEL_COLUMNS: React.ComponentProps<typeof DataTableColumnVisibilityPanel>['columns'] = [
  { id: 'customer', label: '客戶' },
  { id: 'owner', label: '業務' },
  { id: 'thisQuarter', label: '本季', columns: [{ id: 'target', label: '目標' }, { id: 'actual', label: '實際' }, { id: 'rate', label: '達成率' }] },
  { id: 'lastQuarter', label: '上季', columns: [{ id: 'lastTarget', label: '目標' }, { id: 'lastActual', label: '實際' }, { id: 'lastRate', label: '達成率' }] },
]
const QUARTER_LOCKED_COLUMNS = ['customer']

export const ColumnGroups: Story = {
  name: '標頭分組',
  render: () => {
    const columns = React.useMemo(() => [
      // 不能搬 = meta.locked;⌄ 選單不列「隱藏欄位」= enableHiding: false;「欄位顯示」面板的眼睛停用 = lockedIds
      quarterCol.accessor('customer', { header: '客戶', enableHiding: false, meta: { type: 'string', width: 120, locked: true } }),
      quarterCol.accessor('owner', { header: '業務', meta: { type: 'string', width: 110 } }),
      dataTableColumnGroup<AccountQuarter>({
        id: 'thisQuarter', header: '本季', columns: [
          quarterCol.accessor('target', { header: '目標', meta: { type: 'number', width: 110 } }),
          quarterCol.accessor('actual', { header: '實際', meta: { type: 'number', width: 110 } }),
          quarterCol.accessor('rate', { header: '達成率', meta: { type: 'number', suffix: '%', width: 130 } }),
        ],
      }),
      dataTableColumnGroup<AccountQuarter>({
        id: 'lastQuarter', header: '上季', columns: [
          quarterCol.accessor('lastTarget', { header: '目標', meta: { type: 'number', width: 110 } }),
          quarterCol.accessor('lastActual', { header: '實際', meta: { type: 'number', width: 110 } }),
          quarterCol.accessor('lastRate', { header: '達成率', meta: { type: 'number', suffix: '%', width: 130 } }),
        ],
      }),
    ], [])
    const [columnOrder, setColumnOrder] = React.useState<string[]>([])
    const [columnVisibility, setColumnVisibility] = React.useState<Record<string, boolean>>({})
    return (
      <ExampleGroup className="max-w-5xl">
        <DocText>
          兩季都有「目標、實際、達成率」，靠上面的「本季」「上季」分辨，金額單位是萬元。點欄名排序；拖欄名只在自己那一組裡換位置，拖「本季」整組一起搬，沒有分組的「業務」只能排在整組的前面或後面。拖「本季」右側上面那一段分隔線，底下三欄照比例一起變寬；下面那一段只調「達成率」。
        </DocText>
        <DocText>
          「欄位顯示」裡的欄位也分成同樣的兩組：按「本季」的眼睛，整組一起隱藏；組裡已經有欄藏著時，先全部顯示，再按才隱藏。「客戶」鎖在第一欄，不能搬也不能隱藏；往右捲時要一直看得到，另外用 <code>pinnedLeftColumns</code> 釘住。
        </DocText>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="tertiary" size="sm" startIcon={Eye} className="self-end">欄位顯示</Button>
          </PopoverTrigger>
          <PopoverContent align="end">
            <DataTableColumnVisibilityPanel
              columns={QUARTER_PANEL_COLUMNS}
              visibility={columnVisibility}
              onVisibilityChange={setColumnVisibility}
              columnOrder={columnOrder}
              onColumnOrderChange={setColumnOrder}
              lockedIds={QUARTER_LOCKED_COLUMNS}
              defaultVisibility={PRODUCT_DEFAULT_ALL_VISIBLE}
            />
          </PopoverContent>
        </Popover>
        <DataTable
          columns={columns}
          data={ACCOUNT_QUARTERS}
          maxHeight="none"
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={setColumnVisibility}
          tableOptions={{ state: { columnOrder } }}
          enableColumnResize
          enableColumnReorder
          onColumnReorder={(_source, _target, _position, order) => setColumnOrder(order)}
        />
      </ExampleGroup>
    )
  },
}

/* ── 標頭標題換行(BL-1580;data-table-header.spec.md「標頭標題換行」):哪一欄可以換行由產品逐欄指定 ── */
/** 已簽約、還沒入帳的金額:達成率把它算進去,欄名後半句才有意義 */
const SIGNED_NOT_BOOKED = [76, 79, 43, 93, 28]
const ACCOUNT_QUARTERS_WITH_SIGNED = ACCOUNT_QUARTERS.map((row, i) => ({ ...row, signed: SIGNED_NOT_BOOKED[i], rate: Math.round(((row.actual + SIGNED_NOT_BOOKED[i]) / row.target) * 100) }))
const signedCol = createDataTableColumnHelper<(typeof ACCOUNT_QUARTERS_WITH_SIGNED)[number]>()

export const HeaderWrap: Story = {
  name: '標題換行',
  render: () => {
    const columns = React.useMemo(() => [
      signedCol.accessor('customer', { header: '客戶', meta: { type: 'string', width: 130 } }),
      signedCol.accessor('owner', { header: '業務', meta: { type: 'string', width: 100 } }),
      signedCol.accessor('target', { header: '目標', meta: { type: 'number', width: 110 } }),
      signedCol.accessor('actual', { header: '實際', meta: { type: 'number', width: 110 } }),
      signedCol.accessor('signed', { header: '已簽約未入帳', meta: { type: 'number', width: 146 } }),
      signedCol.accessor('rate', { header: '達成率（含已簽約未入帳）', meta: { type: 'number', suffix: '%', width: 170, headerWrap: true } }),
    ], [])
    const [sorting, setSorting] = React.useState<SortingState>([{ id: 'actual', desc: true }])
    return (
      <ExampleGroup className="max-w-3xl">
        <DocText>
          「達成率」把已簽約、還沒入帳的金額也算進去，少了後半句會被讀成只算實際。這一欄用 <code>meta.headerWrap</code> 指定換行，表頭跟著長高；其他欄名留在第一行。把這一欄拉寬到放得下，表頭會自己變矮。金額單位是萬元。
        </DocText>
        <DataTable columns={columns} data={ACCOUNT_QUARTERS_WITH_SIGNED} maxHeight="none"
          enableColumnResize
          tableOptions={{
            state: { sorting },
            onSortingChange: (updater) => setSorting(typeof updater === 'function' ? updater(sorting) : updater),
          }}
        />
      </ExampleGroup>
    )
  },
}

/* 標頭分組的各種情況,給 data-table-column-group 閘量:釘選把一組切成三段(標題換行、橫捲)、可以改寬與拖欄的一張、組裡再分組並藏欄、
   攤開的「欄位顯示」面板、筆數多到只畫看得到的列(虛擬捲動)又釘選。 */
const MANY_QUARTERS: AccountQuarter[] = Array.from({ length: 400 }, (_, i) => ({ ...ACCOUNT_QUARTERS[i % ACCOUNT_QUARTERS.length], id: `m${i}` }))

export const ColumnGroupStates: Story = {
  name: '標頭分組各種情況',
  tags: ['test-only'],
  render: () => {
    const quarter = (wrap: boolean) => [
      dataTableColumnGroup<AccountQuarter>({
        id: 'thisQuarter', header: wrap ? '本季業績（含已簽約但還沒入帳的訂單）' : '本季', meta: { headerWrap: wrap }, columns: [
          quarterCol.accessor('target', { header: '目標', meta: { type: 'number', width: 120 } }),
          quarterCol.accessor('actual', { header: '實際', meta: { type: 'number', width: 140 } }),
          quarterCol.accessor('rate', { header: '達成率', meta: { type: 'number', suffix: '%', width: 160 } }),
        ],
      }),
      dataTableColumnGroup<AccountQuarter>({
        id: 'lastQuarter', header: '上季', columns: [
          quarterCol.accessor('lastTarget', { header: '目標', meta: { type: 'number', width: 200 } }),
          quarterCol.accessor('lastActual', { header: '實際', meta: { type: 'number', width: 100, minWidth: 90 } }),
          quarterCol.accessor('lastRate', { header: '達成率', meta: { type: 'number', suffix: '%', width: 150 } }),
        ],
      }),
    ]
    const people = [
      quarterCol.accessor('customer', { header: '客戶', meta: { type: 'string', width: 140 } }),
      quarterCol.accessor('owner', { header: '業務', meta: { type: 'string', width: 110 } }),
    ]
    const pinned = React.useMemo(() => [...people, ...quarter(true)], [])
    const plain = React.useMemo(() => [...people, ...quarter(false)], [])
    const nested = React.useMemo(() => [people[0], dataTableColumnGroup<AccountQuarter>({ id: 'year', header: '全年', columns: quarter(false) }), people[1]], [])
    const [columnOrder, setColumnOrder] = React.useState<string[]>([])
    const [columnVisibility, setColumnVisibility] = React.useState<Record<string, boolean>>({ rate: false })
    // 上季的「達成率」先藏起來(組名那一列的眼睛 = 還有欄隱藏)
    const [panelVisibility, setPanelVisibility] = React.useState<Record<string, boolean>>({ lastRate: false })
    const [panelOrder, setPanelOrder] = React.useState<string[]>([])
    const [panelLocked, setPanelLocked] = React.useState(false)
    return (
      <ExampleStack>
        <div data-case="pinned" className="w-[640px]">
          <DataTable columns={pinned} data={ACCOUNT_QUARTERS} maxHeight="none" enableColumnResize pinnedLeftColumns={['customer', 'target']} pinnedRightColumns={['lastRate']} />
        </div>
        <div data-case="plain" className="w-[1160px]">
          <DataTable columns={plain} data={ACCOUNT_QUARTERS} maxHeight="none" enableColumnResize enableColumnReorder enableColumnMenu
            tableOptions={{ state: { columnOrder } }}
            onColumnReorder={(_source, _target, _position, order) => setColumnOrder(order)} />
        </div>
        <div data-case="nested" className="w-[1100px]">
          <DataTable columns={nested} data={ACCOUNT_QUARTERS} maxHeight="none"
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={setColumnVisibility} />
          {/* 藏整組 / 全部藏:閘按這兩顆 */}
          <Button onClick={() => setColumnVisibility({ rate: false, lastTarget: false, lastActual: false, lastRate: false })}>隱藏上季</Button>
          <Button onClick={() => setColumnVisibility({ target: false, actual: false, rate: false, lastTarget: false, lastActual: false, lastRate: false })}>隱藏全年</Button>
        </div>
        <Popover>
          <div data-case={panelLocked ? 'panel-locked' : 'panel'} className="w-72">
            <DataTableColumnVisibilityPanel columns={QUARTER_PANEL_COLUMNS} visibility={panelVisibility} onVisibilityChange={setPanelVisibility}
              columnOrder={panelOrder} onColumnOrderChange={setPanelOrder} defaultVisibility={PRODUCT_DEFAULT_ALL_VISIBLE} lockedIds={panelLocked ? ['customer', 'target'] : undefined} />
            <output data-panel-order>{panelOrder.join()}</output>
          </div>
        </Popover>
        {/* 組裡有鎖定欄:閘按這顆 */}
        <Button onClick={() => setPanelLocked(true)}>鎖定客戶與本季目標</Button>
        <div data-case="virtual" className="w-[900px]">
          <DataTable columns={plain} data={MANY_QUARTERS} maxHeight={320} enableColumnResize pinnedLeftColumns={['customer']} />
        </div>
      </ExampleStack>
    )
  },
}

/* ── Column resize(2026-05-06 v11):table 層級開關 + handle hover 變色 ──
   讀者看的在上一則「調整欄位」;這裡的兩張表(沒釘選 / 釘選兩欄)給 data-table-invariants I11、I23 與 data-table-header-scroll-sync 量。 */
export const ColumnResize: Story = {
  name: '欄寬調整',
  tags: ['test-only'],
  // 之前兩則說明底下各印一行「目前各欄寬度:{JSON}」—— 驗回呼用的讀數不放讀者看的範例(沒有讀數之後也不必接 onColumnResize:
  // 欄寬由 DataTable 自己的狀態管)
  render: () => {
    return (
      <ExampleStack className="max-w-5xl">
        <ExampleSection title="調整欄寬" description="拖曳表頭右側的分隔線，讓較長的商品名稱完整顯示。">
          <DataTable
            columns={columnsWithPrice}
            data={sampleData}
            maxHeight="none"
            enableColumnResize
          />
        </ExampleSection>
        <ExampleSection title="調整釘選欄" description="SKU 和品名固定在左側，仍可拖曳分隔線調整寬度。">
          <DataTable
            columns={columnsWithPrice}
            data={sampleData}
            maxHeight="none"
            pinnedLeftColumns={['sku', 'name']}
            enableColumnResize
          />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 行高 — 每一列 = 取大者(標準列高, 內容 + 內距);0.1.0-beta.160 起只有這一種(BL-168 (3),rowHeight 參數已移除) ── */
// 讀者看的在下一則「自動行高」的第二張表;這一則給 data-table-invariants(可編輯的換行欄)與 reading-context 量。
export const RowAutoHeightInlineEdit: Story = {
  name: '自動行高 × 就地編輯',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '點備註欄修改長文。文字換行時，整列會長高，其他欄仍對齊第一行。SKU 保持唯讀。' } },
  },
  render: () => {
    // 2026-05-14 I7 fix(per codex verdict):note 初始化進 state 一次,commit 寫同一 state。
    // 原 `dataWithNotes = list.map(...)` 每 render derive 覆蓋 commit value → user 看似不能編。
    const [list, setList] = React.useState<(Product & { note: string })[]>(() =>
      generateLargeData(4).map((r, i) => ({
        ...r,
        note: i % 2 === 0
          ? 'This product requires special packaging for international shipping. Please verify customs documentation before dispatch.'
          : 'Standard delivery.',
      }))
    )
    const cols: DataTableColumnDef<Product & { note: string }>[] = [
      { accessorKey: 'sku', header: 'SKU', meta: { type: 'string', wrap: true, width: 100 } },
      { accessorKey: 'name', header: 'Product', meta: { type: 'string', wrap: true, editable: true, width: 240 } },
      { accessorKey: 'category', header: 'Category', meta: { type: 'select', editable: true, width: 160, options: [
        { value: 'Electronics', label: 'Electronics' },
        { value: 'Furniture', label: 'Furniture' },
        { value: 'Food', label: 'Food' },
        { value: 'Lifestyle', label: 'Lifestyle' },
      ] } },
      { accessorKey: 'note', header: 'Note (wrap text)', meta: { type: 'string', wrap: true, editable: true, width: 360 } },
      { accessorKey: 'price', header: 'Price', meta: { type: 'currency', editable: true, width: 100 } },
    ]
    return (
      <div className="max-w-5xl">
        <DataTable
          columns={cols} data={list} maxHeight="none" inlineEdit
          onCellCommit={(rowId, col, val) => {
            setList((prev) => prev.map((r) => r.sku === rowId ? { ...r, [col]: val as never } : r))
          }}
          getRowId={(r) => r.sku}
        />
      </div>
    )
  },
}

// 讀者看的「自動行高」只留兩格:全部一行的表 vs 有換行欄的表(0.1.0-beta.160 前是「固定行高 vs rowHeight="hug"」兩種模式,已合成一套);
// 「× 釘選欄 × Row Actions」「× 虛擬捲動」兩格是給閘量三區等高的夾具,在下面的 test-only(story-rules.md「Technical probe visibility」)。
export const RowAutoHeightModes: Story = {
  name: '自動行高',
  render: () => (
    <ExampleStack>
      <ExampleSection title="每一格都是一行" description="整列內容垂直置中，太長的文字會截斷。">
        <DataTable columns={baseColumns} data={sampleData} maxHeight="none" />
      </ExampleSection>
      <ExampleSection title="備註可換行" description={<>長備註會撐高該列，其他欄靠上對齊第一行。備註欄開放編輯時，列高也會跟著輸入的文字增加。每一列固定一樣高時，才用 <code>verticalAlign="middle"</code> 改成置中。</>}>
        <DataTable columns={columnsWithNote} data={dataWithNotes} maxHeight="none" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// 自訂儲存格的公開「第一行」寫法(DataTableCellContent;data-table.spec.md「十一之一」):議題清單的指派人(頭像 + 名字 + email 兩行)
// 與標籤(24px Tag),第一行跟標題、狀態同一條線,換行的標題把列撐高時第一行(含頭像)不動、多的往下長。
interface Issue { key: string; title: string; assignee: PersonData; email: string; label: { text: string; color: 'blue' | 'purple' | 'deep-orange' }; status: string }
const ISSUES: Issue[] = [
  { key: 'WEB-1042', title: '結帳頁在 Safari 17 送出訂單後沒有導向付款完成頁,使用者重複付款', assignee: SELLERS[0], email: 'alice.wang@sonic.example.com', label: { text: 'Bug', color: 'deep-orange' }, status: 'In progress' },
  { key: 'WEB-1043', title: '訂單列表加上匯出 CSV', assignee: SELLERS[1], email: 'bob.chen@sonic.example.com', label: { text: 'Feature', color: 'blue' }, status: 'To do' },
  { key: 'WEB-1047', title: '商品搜尋的同義字表改由後台維護,上線前請行銷確認第一批 120 組字詞', assignee: SELLERS[2], email: 'carol.liu@sonic.example.com', label: { text: 'Improvement', color: 'purple' }, status: 'Review' },
  { key: 'WEB-1050', title: '更新隱私權政策連結', assignee: SELLERS[4], email: 'david.wu@sonic.example.com', label: { text: 'Feature', color: 'blue' }, status: 'Done' },
]
export const RowAutoHeightCustomCells: Story = {
  name: '自動行高 × 自訂儲存格',
  parameters: {
    docs: { description: { story: '議題標題換行時，指派人的頭像、姓名和標籤仍對齊第一行，信箱排在姓名下方。用 `DataTableCellContent` 組合這些內容。' } },
  },
  render: () => {
    const cols: DataTableColumnDef<Issue>[] = [
      { accessorKey: 'key', header: 'Key', meta: { type: 'string', wrap: true, width: 110 } },
      { accessorKey: 'title', header: '標題', meta: { type: 'string', wrap: true, width: 320 } },
      // 這一列代表議題,人只是「指派人」這一欄的屬性 → 名字一般粗細(item-anatomy.spec.md「名字粗細」;data-table.spec.md「十一之一」)
      { id: 'assignee', header: '指派人', meta: { width: 260 }, cell: ({ row }) => (
        <DataTableCellContent avatar={{ src: row.original.assignee.avatarUrl, alt: row.original.assignee.name }} description={row.original.email}>
          {row.original.assignee.name}
        </DataTableCellContent>
      ) },
      { id: 'label', header: '標籤', meta: { width: 140 }, cell: ({ row }) => (
        <DataTableCellContent><ItemPrefix><Tag color={row.original.label.color}>{row.original.label.text}</Tag></ItemPrefix></DataTableCellContent>
      ) },
      { accessorKey: 'status', header: '狀態', meta: { type: 'select', width: 140, options: ['To do', 'In progress', 'Review', 'Done'].map((s) => ({ value: s, label: s })) } },
    ]
    return (
      <div className="max-w-5xl">
        <DataTable columns={cols} data={ISSUES} maxHeight="none" getRowId={(r) => r.key} />
      </div>
    )
  },
}

// 自訂儲存格裡滑過才出現的鈕(2026-12-06 BL-251;row-suffix.spec.md「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」):
// 團隊文件清單的標題格,滑過 / 鍵盤走到才出現「在側邊預覽」「複製連結」兩顆。閘 scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs 量第一列
// (兩顆、換行的格:出現時不擠字、不重新換行、列高不變、鈕底下的字淡出)。
interface TeamDoc { id: string; title: string; owner: string; updatedAt: string }
const TEAM_DOCS: TeamDoc[] = [
  { id: 'DOC-1', title: '2027 第一季產品路線圖:結帳流程改版與會員點數整合', owner: '王怡君', updatedAt: '2026/12/04' },
  { id: 'DOC-2', title: '新進工程師入職指南', owner: '陳柏宇', updatedAt: '2026/11/28' },
  { id: 'DOC-3', title: '事故檢討:12/02 付款閘道逾時造成訂單重複建立', owner: '劉家瑜', updatedAt: '2026/12/03' },
  { id: 'DOC-4', title: '舊版 API 淘汰時程', owner: '吳承恩', updatedAt: '2026/10/15' },
]
function CellHoverActionsDemo() {
  const cols = React.useMemo<DataTableColumnDef<TeamDoc>[]>(() => [
    { id: 'title', header: '文件', meta: { width: 260 }, cell: ({ row }) => (
      // flex-1:整格寬,鈕貼在格的右緣(短標題不被蓋住);被鈕蓋住的那一格撐滿、掛 hover-reveal-overlay-content(鈕出現時第一行字尾淡出)
      <DataTableCellContent className="flex-1">
        <span className="min-w-0 flex-1 break-words hover-reveal-overlay-content">{row.original.title}</span>
        <ItemSuffix hoverReveal hoverGroup="cell">
          <Button variant="text" size="xs" iconOnly startIcon={Eye} aria-label={`在側邊預覽「${row.original.title}」`} onClick={() => toast({ title: '正在側邊預覽', description: row.original.title })} />
          <Button variant="text" size="xs" iconOnly startIcon={Copy} aria-label={`複製「${row.original.title}」的連結`} onClick={() => toast({ title: '已複製連結', description: row.original.title })} />
        </ItemSuffix>
      </DataTableCellContent>
    ) },
    { accessorKey: 'owner', header: '擁有者', meta: { type: 'string', width: 140 } },
    { accessorKey: 'updatedAt', header: '更新於', meta: { type: 'string', width: 140 } },
  ], [])
  return (
    <div className="max-w-3xl">
      <Toaster />
      {/* 標題會換行:每一列從第一行對齊比較好讀(自訂格不算換行欄,不寫會整列置中) */}
      <DataTable columns={cols} data={TEAM_DOCS} maxHeight="none" verticalAlign="top" getRowId={(r) => r.id} />
    </div>
  )
}
export const CellHoverActions: Story = {
  name: '滑過或聚焦時顯示操作',
  parameters: {
    docs: { description: { story: '滑過文件名稱或用 Tab 移到按鈕，即可看見「在側邊預覽」和「複製連結」。按鈕蓋在文字尾端，列高和換行位置不變。這裡只記錄按下的動作。' } },
  },
  render: () => <CellHoverActionsDemo />,
}

// 整列置中(verticalAlign 不寫 = 自動,2026-12-01 BL-159;data-table.spec.md「四、行高模式」):專案設定的成員表 —— 每一列都是
// 頭像 + 名字 + email 兩行、角色是有框的下拉(這張表以閱讀為主、不能就地編輯,角色選單是產品自己放的控件),沒有可編輯欄、換行欄
// → 列高可以預期,不寫 verticalAlign 就整列置中:成員、角色、加入日期、勾選框與列尾的移除鈕都對在列的中線。
interface ProjectMember { id: string; person: PersonData; email: string; role: string; joinedAt: string }
const MEMBER_ROLE_OPTIONS = [
  { value: 'owner', label: '擁有者' },
  { value: 'admin', label: '管理員' },
  { value: 'member', label: '成員' },
  { value: 'viewer', label: '檢視者' },
]
const PROJECT_MEMBERS: ProjectMember[] = [
  { id: 'm1', person: SELLERS[0], email: 'alice.wang@sonic.example.com', role: 'owner', joinedAt: '2025/01/06' },
  { id: 'm2', person: SELLERS[1], email: 'bob.chen@sonic.example.com', role: 'admin', joinedAt: '2025/02/18' },
  { id: 'm3', person: SELLERS[2], email: 'carol.liu@sonic.example.com', role: 'member', joinedAt: '2025/03/03' },
  { id: 'm4', person: SELLERS[4], email: 'david.wu@sonic.example.com', role: 'viewer', joinedAt: '2025/03/21' },
]
// 讀者看的在「匯入名單」那一則(沒有提示的列就是整列置中);這一則有勾選框、下拉與列尾操作,給 data-table-invariants 與 reading-context 量。
export const RowHeightMiddleMembers: Story = {
  name: '專案成員（整列置中）',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '每列都顯示頭像、姓名與信箱。更換成員角色時，可對照下拉選單、勾選框和列尾操作如何沿整列中線對齊。' } },
  },
  render: function ProjectMembersStory() {
    const [roles, setRoles] = React.useState<Record<string, string>>(() => Object.fromEntries(PROJECT_MEMBERS.map((m) => [m.id, m.role])))
    const cols: DataTableColumnDef<ProjectMember>[] = [
      // 這一列代表那個人 → 名字 medium(item-anatomy.spec.md「名字粗細」;data-table.spec.md「十一之一」)
      { id: 'member', header: '成員', meta: { width: 300 }, cell: ({ row }) => (
        <DataTableCellContent avatar={{ src: row.original.person.avatarUrl, alt: row.original.person.name }} description={row.original.email}>
          <span className="font-medium">{row.original.person.name}</span>
        </DataTableCellContent>
      ) },
      { id: 'role', header: '角色', meta: { width: 180 }, cell: ({ row }) => (
        <Select options={MEMBER_ROLE_OPTIONS} value={roles[row.original.id]} onChange={(role) => setRoles((prev) => ({ ...prev, [row.original.id]: role }))} aria-label={`${row.original.person.name} 的角色`} />
      ) },
      { accessorKey: 'joinedAt', header: '加入日期', meta: { width: 140 } },
    ]
    return (
      <div className="max-w-4xl">
        <DataTable
          columns={cols}
          data={PROJECT_MEMBERS}
          getRowId={(m) => m.id}
          maxHeight="none"
          selectable
          rowActions={(m) => <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label={`移除 ${m.person.name}`} />}
        />
      </div>
    )
  },
}

// 逐列齊頂(BL-168 (8)(9);data-table.spec.md「四、行高模式」垂直對齊的「會長高的範圍決定對齊的單位」、L4「Cell errors」):匯入成員名單前的預覽 ——
// CSV 逐列檢查,有問題的格子顯示紅字(cellErrors);已經是成員的那一列,角色格多一行產品自己的提示,並用 getRowHasExtraContent 宣告。
// 這張表不能就地編輯、沒有換行欄,不寫 verticalAlign 就整列置中;會長高的那幾列照第一行規則齊頂,其他列照樣置中、不跟著動。
interface ImportPreviewRow { line: number; person: PersonData; email: string; department: string; role: string; currentRole?: string }
const IMPORT_PREVIEW_ROWS: ImportPreviewRow[] = [
  { line: 2, person: SELLERS[0], email: 'alice.wang@sonic.example.com', department: '產品設計部', role: '成員' },
  { line: 3, person: SELLERS[1], email: 'bob.chen@sonic', department: '業務部', role: '成員' },
  { line: 4, person: SELLERS[2], email: 'carol.liu@sonic.example.com', department: '行銷二部', role: '管理員' },
  { line: 5, person: SELLERS[4], email: 'david.wu@sonic.example.com', department: '工程部', role: '管理員', currentRole: '檢視者' },
  { line: 6, person: SELLERS[5], email: 'elizabeth.johnson@sonic.example.com', department: '產品設計部', role: '成員' },
]
const IMPORT_PREVIEW_ERRORS: Record<string, string | string[]> = {
  '3:member': 'Email 格式不正確(缺少網域)',
  '4:department': ['找不到部門「行銷二部」', '請改成組織裡已有的部門,或先建立這個部門'],
}
export const CellErrorsImportPreview: Story = {
  name: '匯入名單（有提示的列靠上對齊）',
  parameters: {
    docs: { description: { story: '沒有換行欄，也不能就地編輯時，頭像、姓名和其他欄沿整列中線對齊。第 3、4 行有匯入錯誤，第 5 行提示角色即將更新，只有這三列靠上對齊。錯誤由 `cellErrors` 提供，自訂提示用 `getRowHasExtraContent` 標記。' } },
  },
  render: () => {
    const cols: DataTableColumnDef<ImportPreviewRow>[] = [
      { accessorKey: 'line', header: 'CSV 行號', meta: { type: 'number', width: 100 } },
      // 每一列是一位要匯入的成員(這一列代表那個人)→ 名字 medium(item-anatomy.spec.md「名字粗細」;data-table.spec.md「十一之一」)
      { id: 'member', header: '成員', meta: { width: 300 }, cell: ({ row }) => (
        <DataTableCellContent avatar={{ src: row.original.person.avatarUrl, alt: row.original.person.name }} description={row.original.email}>
          <span className="font-medium">{row.original.person.name}</span>
        </DataTableCellContent>
      ) },
      { accessorKey: 'department', header: '部門', meta: { width: 200 } },
      { id: 'role', header: '角色', meta: { width: 200 }, cell: ({ row }) => (
        <DataTableCellContent>
          {/* 第二行是產品提示、會換行(不截斷,所以不用 description):字級、字色、與第一行的間距同 DataTableCellContent 的 description
              (caption 12px + fg-secondary + --item-gap-label-desc-scanning,item-anatomy「兩種閱讀模式」快速找;spec「十一之一」) */}
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{row.original.role}</span>
            {row.original.currentRole && <span className="mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary">目前是「{row.original.currentRole}」,匯入後會更新</span>}
          </span>
        </DataTableCellContent>
      ) },
    ]
    return (
      <div className="max-w-4xl">
        <DataTable
          columns={cols}
          data={IMPORT_PREVIEW_ROWS}
          getRowId={(r) => String(r.line)}
          maxHeight="none"
          cellErrors={IMPORT_PREVIEW_ERRORS}
          getRowHasExtraContent={(r) => r.currentRole != null}
        />
      </div>
    )
  },
}

// 明寫置中 × 換行欄(2026-12-11 BL-428;data-table.spec.md「四、行高模式」垂直對齊):財務的費用報銷核准清單 ——
// 報銷事由是換行欄、最多兩行(meta.maxLines: 2);申請人格每一列都是三行(名字 + 部門 + 員工編號),事由怎麼換行都撐不過它
// → 不管資料怎麼變,每一列都一樣高,產品可以明寫 verticalAlign="middle":DS 照做置中(不寫時有換行欄會自動靠上),
// 開發時實量,有一列比其他置中列高才提醒並指名(這張表每一列等高,0 則提醒;data-table-invariants I52 量)。
interface ExpenseClaim { id: string; person: PersonData; department: string; reason: string; amount: number; submittedAt: string }
const EXPENSE_CLAIMS: ExpenseClaim[] = [
  { id: 'EXP-2025-0312', person: SELLERS[0], department: '業務一部', reason: '東京客戶拜訪高鐵與計程車', amount: 3860, submittedAt: '2025/03/12' },
  { id: 'EXP-2025-0315', person: SELLERS[1], department: '業務二部', reason: '季度經銷商大會場地租借、茶點與講者交通費,依合約分攤三家經銷商後的本公司負擔部分', amount: 48200, submittedAt: '2025/03/15' },
  { id: 'EXP-2025-0318', person: SELLERS[2], department: '行銷部', reason: '新加坡展覽攤位設計費', amount: 26500, submittedAt: '2025/03/18' },
  { id: 'EXP-2025-0321', person: SELLERS[4], department: '客戶成功部', reason: '香港客戶教育訓練講義印製與快遞,客戶要求紙本並於訓練前一天送達會場', amount: 5240, submittedAt: '2025/03/21' },
  { id: 'EXP-2025-0322', person: SELLERS[5], department: '業務三部', reason: '雪梨出差住宿兩晚', amount: 15800, submittedAt: '2025/03/22' },
]
// 「自動行高」的換行表是靠上;明寫置中只有這一則看得到畫面。data-table-invariants I52 也量它。
export const RowHeightMiddleWrapExpenses: Story = {
  name: '費用報銷（換行後仍置中）',
  parameters: {
    docs: { description: { story: '有換行欄的表，每一列都一定一樣高時，才設 `verticalAlign="middle"` 置中。這裡用 `maxLines: 2` 讓報銷事由最多兩行，申請人資料固定三行，事由再長也撐不高那一列。列高會跟著內容變的表，保留預設的靠上對齊。只要有一欄可以編輯，整張表就一律靠上，設了 `middle` 也不會置中。' } },
  },
  render: () => {
    const cols: DataTableColumnDef<ExpenseClaim>[] = [
      // 這一列代表一筆申請 → 申請人名字 medium(item-anatomy.spec.md「名字粗細」);第二、三行字級 / 字色 / 間距同 DataTableCellContent 的 description
      // (caption 12px + fg-secondary + --item-gap-label-desc-scanning;spec「十一之一」),每一列都三行 = 這一欄每一列一樣高
      { id: 'applicant', header: '申請人', meta: { width: 240 }, cell: ({ row }) => (
        <DataTableCellContent>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{row.original.person.name}</span>
            <span className="mt-[var(--item-gap-label-desc-scanning)] truncate text-caption text-fg-secondary">{row.original.department}</span>
            <span className="truncate text-caption text-fg-secondary">{row.original.person.employeeNumber}</span>
          </span>
        </DataTableCellContent>
      ) },
      { accessorKey: 'reason', header: '報銷事由', meta: { type: 'string', wrap: true, maxLines: 2, width: 300 } },
      { accessorKey: 'amount', header: '金額', meta: { type: 'currency', prefix: 'NT$', width: 130 } },
      { accessorKey: 'submittedAt', header: '送出日期', meta: { type: 'date', width: 130 } },
    ]
    return (
      <div className="max-w-4xl">
        <DataTable
          aria-label="待核准的費用報銷"
          columns={cols}
          data={EXPENSE_CLAIMS}
          getRowId={(r) => r.id}
          maxHeight="none"
          verticalAlign="middle"
          selectable
        />
      </div>
    )
  },
}

// 自訂標準列高(data-table.spec.md「四、行高模式」標準列高):3C 零售品牌的商品影片庫,傳 standardRowHeight={48}(中尺寸那一檔 40)
// —— 每一列多 8px,縮圖上下的空白也跟著變多(列高 71 → 79 = 縮圖 54 + 上下內距各 12 + 分隔線 1);表頭不跟。
// 依據(BL-447;user 2026-12-12 逐字):「我覺得這個範例可以呈現自訂列高標準的範例」「我選「2. 改這個範例來示範自訂列高，例如傳 56:每一列都變高，縮圖上下的空白也變多。」
// 因為本來自然的東西應該就不用特別說明」「每列多4即可」—— 所以說明只講自訂列高,不說明縮圖照公式長高(那是本來就會的事)。
// 2026-12-13 44 → 48(BL-461;user 逐字「這樣的話，那個縮圖的範例的列高想再客製化+4」「然後確保第一列真的上下邊距對稱」)。
// 2026-12-10 → 12-12 這一支曾不傳 standardRowHeight(BL-397);量測在 test-only 夾具 _first-line-fixture.tsx(data-table-invariants I50–I52),
// 這一支本身另由 I50「有縮圖的範例」量每一列縮圖到上面那條線(第一列 = 表頭線)與到自己分隔線的距離相等、= 公式值;改 x 要一起改那一條。
// 縮圖很高、每一列內容從同一條線開始比較好讀,所以寫 verticalAlign="top"(這張表沒有擋因,不寫會整列置中)。
// 縮圖 = AspectRatio 16:9 + 示範照片(寫法同 AspectRatio/aspect-ratio.stories.tsx「商品縮圖載入前後」;不放手刻灰底佔位 —— story-rules「禁止佔位符」)。
// 每張照片都是已看過內容的 seed(對照出處:../Carousel/_carousel-demo.ts LAPTOP_PHOTOS、../AspectRatio/aspect-ratio.stories.tsx),影片標題配照片內容。
interface VideoAsset { id: string; title: string; summary: string; photoSeed: string; status: { text: string; color: 'green' | 'blue' | 'neutral' }; views: number; uploadedAt: string }
const VIDEO_ASSETS: VideoAsset[] = [
  { id: 'v1', title: '輕薄筆電 13 吋:開箱與外觀介紹', summary: '商品頁主影片,含四個角度的外觀與接孔說明', photoSeed: 'demo-1959', status: { text: '已發布', color: 'green' }, views: 18420, uploadedAt: '2025/03/12' }, // Picsum 0:筆電左前方
  { id: 'v2', title: '新手教學:五分鐘設定好你的新筆電', summary: '放在說明中心首頁,給第一次開機的使用者', photoSeed: 'demo-1977', status: { text: '已發布', color: 'green' }, views: 9310, uploadedAt: '2025/02/27' }, // Picsum 5:雙手在筆電上打字
  { id: 'v3', title: '旁軸相機上手:三種常用拍攝模式', summary: '剪輯中,待攝影師確認示範照片可以公開', photoSeed: 'demo-2840', status: { text: '審核中', color: 'blue' }, views: 0, uploadedAt: '2025/03/18' }, // Picsum 250:旁軸相機特寫
  { id: 'v4', title: '黑膠唱盤保養:唱針與唱臂的清潔', summary: '客服常見問題影片,先給門市人員內部試看', photoSeed: 'demo-558', status: { text: '草稿', color: 'neutral' }, views: 0, uploadedAt: '2025/03/20' }, // Picsum 39:唱盤與唱臂
]
export const RowHeightStandardThumbnails: Story = {
  name: '自訂標準列高:影片素材庫',
  parameters: {
    docs: { description: { story: '想讓每一列都高一點時傳 `standardRowHeight`。這裡設為 48px，為縮圖留出空間，表頭高度不變。' } },
  },
  render: () => {
    const cols: DataTableColumnDef<VideoAsset>[] = [
      { id: 'thumbnail', header: '縮圖', meta: { width: 128 }, cell: ({ row }) => (
        <div className="w-24 shrink-0">
          <AspectRatio ratio={16 / 9} className="bg-muted rounded-md overflow-hidden">
            {/* alt 留空:影片名稱就在下一格,縮圖對讀屏是裝飾,寫了等於同一列唸兩次 */}
            <img src={`https://picsum.photos/seed/${row.original.photoSeed}/192/108`} alt="" className="w-full h-full object-cover" />
          </AspectRatio>
        </div>
      ) },
      // 這一列代表那支影片(檔案)→ 標題 medium(item-anatomy.spec.md「名字粗細」第一列「這一列代表的人、檔案、專案」;data-table.spec.md「十一之一」)
      { id: 'video', header: '影片', meta: { width: 360 }, cell: ({ row }) => (
        <DataTableCellContent description={row.original.summary}><span className="font-medium">{row.original.title}</span></DataTableCellContent>
      ) },
      { id: 'status', header: '狀態', meta: { width: 120 }, cell: ({ row }) => (
        <DataTableCellContent><ItemPrefix><Tag color={row.original.status.color}>{row.original.status.text}</Tag></ItemPrefix></DataTableCellContent>
      ) },
      { accessorKey: 'views', header: '觀看次數', meta: { type: 'number', width: 120 } },
      { accessorKey: 'uploadedAt', header: '上傳日期', meta: { width: 130 } },
    ]
    return (
      <div className="max-w-5xl">
        <DataTable columns={cols} data={VIDEO_ASSETS} getRowId={(v) => v.id} maxHeight="none" standardRowHeight={48} verticalAlign="top" />
      </div>
    )
  },
}

// 三區等高夾具(test-only;story id 沿用 row-auto-height:data-table-invariants I15、data-table-header-scroll-sync、
// data-table-scrollbar-visibility 都開這一支量釘選左區的自動行高列;四格內容原封不動)
export const RowAutoHeight: Story = {
  name: '自動行高 — 三區等高夾具',
  tags: ['test-only'],
  render: function RowAutoHeightStory() {
    // 虛擬捲動 pane 的資料:50 筆(> VIRTUAL_THRESHOLD 30)+ 長短交錯的備註,讓被撐高的列
    // 隨捲動進出視窗 —— 缺陷 F 在虛擬模式下更嚴重(`vr.start` 全由 center 的量測推出)。
    const virtualNotes = React.useMemo<Product[]>(() => generateLargeData(50).map((p, i) => ({
      ...p,
      note: i % 3 === 0
        ? 'Requires cold-chain handling and customs pre-clearance; confirm the destination warehouse can accept refrigerated pallets before dispatch.'
        : i % 3 === 1
          ? 'Fragile — double-wall carton required.'
          : 'Standard delivery.',
    })), [])
    return (
    <ExampleStack>
      <ExampleSection title="每一格都是一行" description="列高 = 標準列高，內容整列置中，放不下截斷">
        <DataTable columns={baseColumns} data={sampleData} maxHeight="none" />
      </ExampleSection>
      <ExampleSection title="有換行欄（meta.wrap）" description="換行欄撐高那一列，其他格的第一行對齊列頂">
        <DataTable columns={columnsWithNote} data={dataWithNotes} maxHeight="none" />
      </ExampleSection>
      {/* 缺陷 F 的覆蓋案例(2026-09-04):撐高的 Note 欄在 center，釘選的 SKU 與 Row Actions 各自在
          另外兩個容器 —— 這是「同一列在三區各算各的高度」唯一會現形的組合，先前沒有任何 story 命中
          (M15:沒有 story 覆蓋的狀態等於沒被截圖驗過)。三區同一列必須等高，機械閘 I15 逐列比對。 */}
      <ExampleSection title="自動行高 × 釘選欄 × Row Actions" description={<>
          撐高的欄位在中段，釘選欄與 actions 在左右兩個獨立容器；同一列三區必須等高
        </>}>
        <DataTable
          columns={columnsWithNote}
          data={dataWithNotes}
          maxHeight="none"
          pinnedLeftColumns={['sku']}
          rowActions={() => (
            <>
              <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label="編輯" />
              <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除" />
            </>
          )}
        />
      </ExampleSection>
      {/* 同一個缺陷在虛擬模式下的版本:列的位移 `vr.start` 只由 center 的量測推出,pinned 區
          比 center 高的列會直接壓到下一列的位置。共用列高之後 center 量到的就是共用值,三區同解。 */}
      <ExampleSection title="自動行高 × 釘選欄 × Row Actions × 虛擬捲動" description={<>
          50 筆(超過虛擬門檻 30);捲動時被撐高的列進出視窗，三區仍須逐列等高
        </>}>
        <DataTable
          columns={columnsWithNote}
          data={virtualNotes}
          maxHeight={360}
          pinnedLeftColumns={['sku']}
          rowActions={() => (
            <>
              <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label="編輯" />
              <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除" />
            </>
          )}
        />
      </ExampleSection>
    </ExampleStack>
    )
  },
}

/* ── Empty State ── */
// 「預設空狀態」pane = 「自訂空狀態」的對照基線(沒傳 emptyState 時由 Empty 顯示「沒有資料」)
export const EmptyState: Story = {
  name: '空狀態',
  render: function EmptyStateStory() {
    // 自訂空狀態的「下一步」放在 Empty 自己的 action 槽(empty.spec.md「Action」),按了真的開新增表單、送出後列就出現
    //(之前說明寫「點擊上方『新增』」,畫面上根本沒有那顆鈕)
    const [rows, setRows] = React.useState<Product[]>([])
    const [creating, setCreating] = React.useState(false)
    return (
      <>
        <Toaster />
        <ExampleStack>
          <ExampleSection title="預設空狀態" description={<>沒有設定時只顯示「沒有資料」。正式頁面用 <code>emptyState</code> 說明原因和下一步。</>}>
            <DataTable columns={baseColumns} data={[]} />
          </ExampleSection>
          <ExampleSection title="自訂空狀態">
            <DataTable
              columns={baseColumns}
              data={rows}
              emptyState={
                <Empty
                  title="尚無商品"
                  description="新增第一個商品,開始管理庫存。"
                  action={<Button variant="primary" startIcon={Plus} onClick={() => setCreating(true)}>新增商品</Button>}
                />
              }
            />
          </ExampleSection>
          {/* 2026-11-26(產品 canary 回報 C2):釘選左右欄 + 列操作 + 欄寬總和(1000)比容器(640)寬的空表 ——
              左釘選 100、右釘選 Updated 120 + 操作欄,兩邊不等寬。data-table-invariants.mjs I41 量這一格:Empty 對可見寬置中(捲到最右也是)、表身沒有凍結線與釘選面板。 */}
          <ExampleSection title="釘選欄的空表" description="篩選後找不到商品。左右捲動時，提示仍在可見區域置中，釘選欄的分隔線只留在表頭。">
            <div style={{ maxWidth: 640 }}>
              <DataTable
                columns={columnsWithPrice}
                data={[]}
                pinnedLeftColumns={['sku']}
                pinnedRightColumns={['updatedAt']}
                emptyState="找不到符合「藍牙耳機」的商品"
                rowActions={() => (
                  <>
                    <Button variant="text" size="xs" iconOnly startIcon={Pencil} aria-label="編輯" />
                    <Button variant="text" size="xs" iconOnly startIcon={Trash2} aria-label="刪除" />
                  </>
                )}
              />
            </div>
          </ExampleSection>
        </ExampleStack>
        <NameFormDialog
          open={creating}
          onOpenChange={setCreating}
          title="新增商品"
          label="商品名稱"
          placeholder="例:無線藍牙耳機"
          submitLabel="新增"
          onSubmit={(name) => {
            setRows((rs) => [...rs, { ...sampleData[0], sku: `PRD-${String(rs.length + 101).padStart(3, '0')}`, name }])
            toast({ variant: 'success', title: '已新增商品' })
          }}
        />
      </>
    )
  },
}

/* ── Loading ── */
// 2026-12-19(BL-723):還沒有資料列時傳 loading —— 表頭照欄位照常畫(勾選欄、⋮ 欄、釘選、欄寬都在),表身畫骨架(data-table.spec.md「十三、狀態處理職責邊界」)。
// 前兩格同一份設定、只差 data / loading:載入中與資料到了之後每一欄的位置相同(data-table-invariants.mjs 量這兩格的表頭)。
export const Loading: Story = {
  name: '載入中',
  render: function LoadingStory() {
    // @overlay-open-skip: 這一則講的是載入中的版面(⋮ 欄在載入前後都在);列操作選單本身不是這則的主題,選單打開的畫面由列操作那幾則範例涵蓋;2026-12-20 複查:這一則仍是「載入中」,理由成立
    const moreMenu = (row: OrderRow) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多操作" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem startIcon={Copy} onClick={() => { void navigator.clipboard?.writeText(row.orderNo).catch(() => {}); toast({ title: `已複製訂單編號 ${row.orderNo}` }) }}>複製訂單編號</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    const orders = (rows: OrderRow[], loading: boolean) => (
      <DataTable
        columns={orderColumns}
        data={rows}
        loading={loading}
        selectable
        pinnedLeftColumns={['orderNo']}
        rowActions={moreMenu}
        getRowId={(row) => row.id}
        maxHeight={240}
      />
    )
    return (
      <>
        <Toaster />
        <ExampleStack>
          <ExampleSection title="訂單列表初次載入" description="表頭保留選取欄、釘選的訂單編號與操作欄。骨架列填滿表身。">
            <div data-datatable-loading-pair="loading">{orders([], true)}</div>
          </ExampleSection>
          <ExampleSection title="資料到了之後" description="訂單取代骨架列，表頭維持原位。若系統捲軸會占用空間，表格會讓出相應寬度。">
            <div data-datatable-loading-pair="loaded">{orders(ORDER_ROWS.slice(0, 12), false)}</div>
          </ExampleSection>
          <ExampleSection title="分頁的表格" description="每頁 10 筆就顯示 10 列骨架，取得總筆數後才出現頁碼。">
            <DataTable columns={orderColumns} data={[]} loading pagination={{ pageSize: 10 }} getRowId={(row) => row.id} />
          </ExampleSection>
        </ExampleStack>
      </>
    )
  },
}

/* ── Container 高度模式 — maxHeight prop(表格高度上限;2026-11-15 前叫 height) ── */
// 外框的開關與何時關掉 = 設計規格「元件檢閱器」的 bordered 控制項,這裡不另開一則
export const ContainerHeight: Story = {
  name: '容器高度',
  render: () => {
    const manyRows = React.useMemo(() => generateLargeData(50), [])
    return (
      <ExampleStack>
        <ExampleSection title="跟著頁面捲動" description="表格隨內容長高，所有資料列一次展開。">
          <DataTable columns={baseColumns} data={sampleData} maxHeight="none" />
        </ExampleSection>

        <ExampleSection title="在表格內捲動" description="表身上限為 300px，資料超出時才出現垂直捲軸，表頭留在上方。設了上限、沒有分頁且超過 30 筆時，表格只繪製畫面內和附近的列。">
          <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-2">
            <ExampleGroup className="bg-muted rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <ExampleCaption>3 筆資料</ExampleCaption>
              <DataTable columns={baseColumns} data={sampleData.slice(0, 3)} maxHeight={300} />
            </ExampleGroup>
            <ExampleGroup className="bg-muted rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <ExampleCaption>50 筆資料</ExampleCaption>
              <DataTable columns={baseColumns} data={manyRows} maxHeight={300} />
            </ExampleGroup>
          </div>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── Row Actions ── */
export const RowActions: Story = {
  name: '列操作',
  render: function RowActionsStory() {
    // 每顆鈕都有真的反應:編輯開表單、刪除先確認、⋯ 打開選單(useProductRowActions,見檔頭「範例裡的按鈕都接上真的反應」)
    const inline = useProductRowActions(sampleData)
    const more = useProductRowActions(sampleData.slice(0, 3))
    return (
      <>
        <Toaster />
        <ExampleStack>
          <ExampleSection title="直接顯示常用操作" description="編輯與刪除固定在每列右側，橫向捲動後仍可使用。">
            <DataTable
              columns={baseColumns}
              data={inline.rows}
              maxHeight="none"
              getRowId={(row) => row.sku}
              rowActions={(row) => <>{inline.editButton(row)}{inline.deleteButton(row)}</>}
            />
          </ExampleSection>
          <ExampleSection title="把次要操作放進選單" description="保留編輯按鈕，從「更多操作」複製 SKU 或刪除商品。">
            <DataTable
              columns={baseColumns}
              data={more.rows}
              maxHeight="none"
              getRowId={(row) => row.sku}
              rowActions={(row) => <>{more.editButton(row)}{more.moreMenu(row)}</>}
            />
          </ExampleSection>
        </ExampleStack>
        {inline.dialogs}
        {more.dialogs}
      </>
    )
  },
}

/** 量「⋯ 選單裡放所有操作」:外面已經有的「編輯」選單裡也有。讀者看「列操作」。 */
export const RowActionsMenuHasAll: Story = {
  ...RowActions,
  name: '列操作:⋯ 選單有全部操作',
  tags: ['test-only'],
  parameters: { demoFocus: 'keep' }, // play 用鍵盤:焦點留在原地(story-rules.md「示範時的焦點」)
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getAllByRole('button', { name: '更多操作' })[0])
    const menu = within(await within(document.body).findByRole('menu'))
    await expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['編輯', '複製 SKU', '刪除'])
    await userEvent.keyboard('{Escape}')
  },
}

/* ── Pinned Columns ──
   讀者看的在下一則「欄位釘選」;這裡的兩張表給 data-table-invariants(I9、I11、I13、I16、I17…)、捲軸與畫面比對量。 */
export const PinnedColumns: Story = {
  name: '欄位釘選（兩張表的量測頁）',
  tags: ['test-only'],
  render: function PinnedColumnsStory() {
    const manyRows = React.useMemo(() => generateLargeData(50), [])
    // 編輯開表單、⋯ 打開選單(複製 SKU / 刪除,刪除先確認)—— 之前兩顆鈕都沒有 onClick
    const few = useProductRowActions(sampleData)
    const many = useProductRowActions(manyRows)
    return (
      <>
        <Toaster />
        <ExampleStack>
          <ExampleSection title="橫向捲動" description="左右捲動查看其他欄，SKU 留在左側，列操作留在右側。">
            <div style={{ maxWidth: 700 }}>
              <DataTable
                columns={columnsWithPrice}
                data={few.rows}
                maxHeight="none"
                pinnedLeftColumns={['sku']}
                rowActions={(row) => <>{few.editButton(row)}{few.moreMenu(row)}</>}
              />
            </div>
          </ExampleSection>
          <ExampleSection title="同時上下與左右捲動" description="這張表有 50 筆商品。往下捲時表頭固定，左右移動時仍看得到 SKU 和列操作。">
            <div style={{ maxWidth: 700 }}>
              <DataTable
                columns={columnsWithPrice}
                data={many.rows}
                maxHeight={300}
                pinnedLeftColumns={['sku']}
                rowActions={(row) => <>{many.editButton(row)}{many.moreMenu(row)}</>}
              />
            </div>
          </ExampleSection>
        </ExampleStack>
        {few.dialogs}
        {many.dialogs}
      </>
    )
  },
}

/* ── 凍結欄自動解凍(2026-12-08,BL-363;規則 data-table.spec.md 三區域架構「Left / Right 區」的「凍結欄 RWD」句,BL-005)──
   表格外框寬由範例自己的拉桿控制(不是 DataTable 的參數)。拉桿下只寫現在哪幾欄釘著,讓讀者對得上畫面;
   門檻與可捲動區的量法住規格與閘(data-table-invariants I55),不放進給讀者看的範例(BL-891)。 */
const UNFREEZE_DEMO_MIN = 240
const UNFREEZE_DEMO_MAX = 880
function PinnedAutoUnfreezeDemo() {
  const { rows, editButton, moreMenu, dialogs } = useProductRowActions(sampleData)
  const [width, setWidth] = React.useState(UNFREEZE_DEMO_MAX)
  const frameRef = React.useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = React.useState<string[] | null>(null)
  React.useLayoutEffect(() => {
    const host = frameRef.current
    const root = host?.querySelector<HTMLElement>('[data-data-table-outer]')
    const center = root?.querySelector<HTMLElement>('[data-datatable-header-panel="center"]')
    if (!root || !center) return
    const read = () => {
      const left = root.querySelector<HTMLElement>('[data-datatable-header-panel="left"]')
      setPinned(left ? [...left.querySelectorAll<HTMLElement>('[role="columnheader"]')].map((h) => h.textContent?.trim() ?? '').filter(Boolean) : [])
    }
    read()
    // 解凍 / 恢復只改左區與中間區的分界(表格框寬不變)→ 看表頭中間區的寬;框寬由拉桿改 → 看根節點
    const ro = new ResizeObserver(read)
    ro.observe(root)
    ro.observe(center)
    return () => ro.disconnect()
  }, [])
  return (
    <>
      <Toaster />
      <ExampleStack>
        <ExampleSection title="空間不足時解除釘選"
          description="往右捲動，SKU、品名和列操作會留在兩側。再把滑桿往左拖，空間不足時先解除品名欄的釘選，再解除 SKU，拉寬後恢復。右側的列操作始終固定。">
          <Field>
            <FieldLabel>表格寬度</FieldLabel>
            <Slider value={[width]} onValueChange={(v) => setWidth(v[0] ?? UNFREEZE_DEMO_MAX)} min={UNFREEZE_DEMO_MIN} max={UNFREEZE_DEMO_MAX} step={1} />
            <FieldDescription>
              {pinned?.length ? `目前釘選：${pinned.join('、')}` : '目前沒有釘選的資料欄'}
            </FieldDescription>
          </Field>
          <div ref={frameRef} data-unfreeze-demo-frame="" style={{ width, maxWidth: '100%' }}>
            <DataTable
              columns={columnsWithPrice}
              data={rows}
              maxHeight="none"
              getRowId={(row) => row.sku}
              pinnedLeftColumns={['sku', 'name']}
              rowActions={(row) => <>{editButton(row)}{moreMenu(row)}</>}
            />
          </div>
        </ExampleSection>
      </ExampleStack>
      {dialogs}
    </>
  )
}
export const PinnedAutoUnfreeze: Story = {
  name: '欄位釘選',
  parameters: {
    docs: {
      description: {
        story: '欄位多到要左右捲動時，把辨認這一列的欄位固定在左側。滑桿只供這個範例使用。',
      },
    },
  },
  render: () => <PinnedAutoUnfreezeDemo />,
}

/* ── Inline Edit（視覺模式）── */
/* ── Inline Edit canonical(2026-05-05 v3 user 統一):單一 story 覆蓋全 11 cell type ── */
const CATEGORY_OPTIONS = [
  { value: 'Electronics', label: 'Electronics' },
  { value: 'Furniture', label: 'Furniture' },
  { value: 'Food', label: 'Food' },
  { value: 'Lifestyle', label: 'Lifestyle' },
]
const STOCK_OPTIONS = [
  { value: 'In stock', label: 'In stock' },
  { value: 'Low stock', label: 'Low stock' },
  { value: 'Out of stock', label: 'Out of stock' },
]
// 11 cell type 全覆蓋 sample(對齊 cell-registry types):string / number / currency /
// date / time / select / multiSelect / person / multiPerson / boolean / url。
const TAG_OPTIONS = [
  { value: 'urgent', label: '緊急' },
  { value: 'review', label: '待審' },
  { value: 'archived', label: '已封存' },
]
// SAMPLE_PEOPLE 完整 PersonData(2026-05-06 v11):每筆都有 default field values(email/phone/
// department/location)+ status + statusMessage,讓 ProfileCard hoverCard 永遠完整顯示一致。
// 對齊 ProfileCard always-render canonical(NAMECARD_DEFAULT_FIELD_KEYS SSOT)。
// **2026-05-07 v15.7**:ProfileCard default fields 改 ['id', 'employeeNumber'] only。
// Email / Phone / Department / Location 透過 `fields` array opt-in。
const SAMPLE_PEOPLE: PersonData[] = [
  {
    name: 'Alice Chen', avatarUrl: demoPersonPhoto('Alice Chen', 48), description: 'Design',
    id: 'AC001', employeeNumber: 'EMP-1001',
    status: 'online', statusMessage: '本週設計評審,週四前 standup 移到 4pm',
    fields: [
      { label: 'Email', value: 'alice.chen@example.com' },
      { label: 'Phone', value: '+886-2-2700-0001' },
      { label: 'Department', value: 'Design / APAC' },
      { label: 'Location', value: 'Taipei' },
    ],
  },
  {
    name: 'Bob Lin', avatarUrl: demoPersonPhoto('Bob Lin', 48), description: 'Engineering',
    id: 'BL002', employeeNumber: 'EMP-1002',
    status: 'busy', statusMessage: 'Code review 中,訊息我會晚點回',
    fields: [
      { label: 'Email', value: 'bob.lin@example.com' },
      { label: 'Phone', value: '+886-2-2700-0002' },
      { label: 'Department', value: 'Engineering / Platform' },
      { label: 'Location', value: 'Taipei' },
    ],
  },
  {
    name: 'Charlie Wu', avatarUrl: demoPersonPhoto('Charlie Wu', 48), description: 'Product',
    id: 'CWU003', employeeNumber: 'EMP-1003',
    status: 'online', statusMessage: '今日 OKR 規劃日,可線上協助',
    fields: [
      { label: 'Email', value: 'charlie.wu@example.com' },
      { label: 'Phone', value: '+852-2700-0003' },
      { label: 'Department', value: 'Product / Growth' },
      { label: 'Location', value: 'Hong Kong' },
    ],
  },
  {
    name: 'Diana Huang', avatarUrl: demoPersonPhoto('Diana Huang', 48), description: 'Marketing',
    id: 'DH004', employeeNumber: 'EMP-1004',
    status: 'away', statusMessage: '客戶會議中,週四上午回辦公室',
    fields: [
      { label: 'Email', value: 'diana.huang@example.com' },
      { label: 'Phone', value: '+65-6700-0004' },
      { label: 'Department', value: 'Marketing / Brand' },
      { label: 'Location', value: 'Singapore' },
    ],
  },
]
interface EditableProduct {
  sku: string
  name: string
  qty: number
  category: string
  stock: string
  tags: string[]
  owner: PersonData | null
  reviewers: PersonData[]
  inStock: boolean
  url: string
  price: number
  releaseDate: string
  reminderTime: string
}
// 供應商頁(連結欄):每個商品各自的供應商網站 —— 表格只顯示網址的主機名,四列同一個主機名等於這一欄什麼都沒說
//(2026-10-21 前四列都是 shop.example.com,r1b DT-07)。用 example.com 子網域,不指向真實公司。
const SUPPLIER_URLS = [
  'https://sonic.example.com/headphones/wh-500',
  'https://ergo.example.com/chairs/lumbar-pro',
  'https://leafy.example.com/tea/organic-green-100',
  'https://hubco.example.com/adapters/usb-c-7in1',
]
const editableSampleData: EditableProduct[] = sampleData.slice(0, 4).map((p, i) => ({
  sku: p.sku,
  name: p.name,
  qty: 100 + i * 12,
  category: p.category,
  stock: p.stock,
  tags: i === 0 ? ['urgent'] : i === 1 ? ['review', 'urgent'] : i === 2 ? [] : ['archived'],
  owner: SAMPLE_PEOPLE[i],
  reviewers: i % 2 === 0 ? [SAMPLE_PEOPLE[(i + 1) % 4], SAMPLE_PEOPLE[(i + 2) % 4]] : [SAMPLE_PEOPLE[(i + 3) % 4]],
  inStock: p.stock === 'In stock',
  url: SUPPLIER_URLS[i],
  price: p.price ?? 0,
  releaseDate: `2025-0${(i % 9) + 1}-15`,
  reminderTime: `0${9 + i}:30`,
}))

export const InlineEdit: Story = {
  name: '就地編輯',
  parameters: {
    docs: {
      description: {
        // 欄名預設也是編輯器名稱。型別說明放在設計規格「欄位類型」，以免報讀器逐欄唸出型別。
        story: '在同一列試用不同編輯方式。Qty 輸入數量，Stock 選一個狀態，Tags 可選多個標籤，Owner 和 Reviewers 分別選一位或多位成員。',
      },
    },
  },
  render: () => {
    const [data, setData] = React.useState(editableSampleData)
    const editCol = createDataTableColumnHelper<EditableProduct>()
    const editableColumns = React.useMemo(
      () => [
        editCol.accessor('sku', { header: 'SKU', meta: { type: 'string', width: 100 } }),  // 唯讀
        editCol.accessor('name', { header: 'Product', meta: { type: 'string', editable: true, width: 200 } }),
        editCol.accessor('qty', { header: 'Qty', meta: { type: 'number', editable: true, width: 110 } }),
        editCol.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, editable: true, width: 150 } }),
        editCol.accessor('stock', { header: 'Stock', meta: { type: 'select', options: STOCK_OPTIONS, editable: true, width: 140 } }),
        editCol.accessor('tags', { header: 'Tags', meta: { type: 'multiSelect', options: TAG_OPTIONS, editable: true, width: 180 } }),
        editCol.accessor('owner', { header: 'Owner', meta: { type: 'person', people: SAMPLE_PEOPLE, editable: true, width: 160 } }),
        editCol.accessor('reviewers', { header: 'Reviewers', meta: { type: 'multiPerson', people: SAMPLE_PEOPLE, editable: true, width: 180 } }),
        editCol.accessor('inStock', { header: 'Available', meta: { type: 'boolean', editable: true, width: 90 } }),
        // PRD-004 的供應商網址由採購部維護,這裡不能改(不能編輯的網址格:整格點了開連結,2026-11-06 user「照①乙②b」)
        editCol.accessor('url', { header: 'Supplier', meta: { type: 'url', editable: (row: EditableProduct) => row.sku !== 'PRD-004', width: 180 } }),
        editCol.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', editable: true, width: 130 } }),
        editCol.accessor('releaseDate', { header: 'Release', meta: { type: 'date', editable: true, width: 140 } }),
        editCol.accessor('reminderTime', { header: 'Reminder', meta: { type: 'time', editable: true, width: 130 } }),
      ],
      []
    )
    const handleCommit = (rowId: string, colId: string, value: unknown) => {
      setData((prev) => prev.map((row) => row.sku === rowId ? { ...row, [colId]: value } : row))
    }
    return (
      <ExampleGroup>
        <DocText>
          點品名或單價開始修改，按 Enter 儲存，按 Esc 取消。SKU 唯讀。點 Available 切換供貨狀態。點 Supplier 會開啟連結，按鉛筆才會修改網址。PRD-004 的網址由採購部維護，只能開啟。
        </DocText>
        <DataTable
          columns={editableColumns}
          data={data}
          maxHeight="none"
          inlineEdit
          tableOptions={{ getRowId: (row) => row.sku }}
          getRowId={(row) => row.sku}
          onCellCommit={handleCommit}
        />
      </ExampleGroup>
    )
  },
}

// ── 布林欄的控件(meta.control,2026-11-27 決策頁第 9 題乙;判準 checkbox.spec.md「表格格子裡」)──
// 「已付款」是這一筆的資料屬性 → 預設勾選框;「自動續約」是這一筆的一個功能開不開 → 開關;
// 合約客戶的續約由業務管理(editable 回 false)→ 唯讀格,兩種欄都畫 ✓ / ✗。
// 點擊範圍(2026-11-27,data-table.spec.md「格的主要動作:整格是點擊範圍」):一般模式格裡任何地方點了都切換;
// 試算表模式點控件本身一下就切換、點空白處第一下選格、已選的格再點一下切換,選取欄一下就勾。
// scripts/gates/browser/data-table-invariants.mjs I44 量這兩則。
interface SubscriptionRow { id: string; customer: string; plan: string; paid: boolean; autoRenew: boolean; contract: boolean }
const SUBSCRIPTION_ROWS: SubscriptionRow[] = [
  { id: 'C-1001', customer: 'ACME 股份有限公司', plan: '企業版', paid: true, autoRenew: true, contract: true },
  { id: 'C-1002', customer: '青田設計工作室', plan: '專業版', paid: true, autoRenew: false, contract: false },
  { id: 'C-1003', customer: '北辰物流', plan: '專業版', paid: false, autoRenew: true, contract: false },
  { id: 'C-1004', customer: '小島咖啡', plan: '入門版', paid: true, autoRenew: true, contract: false },
]
const subscriptionCol = createDataTableColumnHelper<SubscriptionRow>()
const SUBSCRIPTION_COLUMNS = [
  subscriptionCol.accessor('customer', { header: '客戶', meta: { type: 'string', width: 200 } }),
  subscriptionCol.accessor('plan', { header: '方案', meta: { type: 'string', width: 120 } }),
  // meta.ariaLabel 依列給名字(2026-11-29 H9;data-table.spec.md「A11y 預設」格內控件的名字):Tab 走到勾選框 / 開關時讀屏只念控件的名字,
  // 不給的話四列都叫「已付款」;唯讀格(合約客戶)念的是值(是 / 否)
  subscriptionCol.accessor('paid', { header: '已付款', meta: { type: 'boolean', editable: (row: SubscriptionRow) => !row.contract, ariaLabel: (row: SubscriptionRow) => `${row.customer} 已付款`, width: 110 } }),
  subscriptionCol.accessor('autoRenew', { header: '自動續約', meta: { type: 'boolean', control: 'switch', editable: (row: SubscriptionRow) => !row.contract, ariaLabel: (row: SubscriptionRow) => `${row.customer} 自動續約`, width: 120 } }),
]

export const BooleanControl: Story = {
  name: '開關與勾選框',
  parameters: {
    docs: {
      description: {
        story: '「已付款」用勾選框記錄事實，「自動續約」用開關啟用功能。點格內任一處立即切換並儲存。合約客戶的續約由業務管理，唯讀時顯示勾或叉。用 `meta.ariaLabel` 加上客戶名稱，方便報讀器區分各列。',
      },
    },
  },
  render: () => {
    const [data, setData] = React.useState(SUBSCRIPTION_ROWS)
    return (
      <DataTable
        columns={SUBSCRIPTION_COLUMNS}
        data={data}
        maxHeight="none"
        inlineEdit
        tableOptions={{ getRowId: (row) => row.id }}
        getRowId={(row) => row.id}
        onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [colId]: value } : row)))}
      />
    )
  },
}

export const BooleanControlSpreadsheet: Story = {
  name: '開關與勾選框（試算表模式）',
  tags: ['test-only'],
  parameters: {
    docs: {
      description: {
        story: '點勾選框或開關會立即切換。點同格空白處則先選取儲存格，再點一次才切換。最左側的勾選框用來選取整列。',
      },
    },
  },
  render: () => {
    const [data, setData] = React.useState(SUBSCRIPTION_ROWS)
    return (
      <DataTable
        columns={SUBSCRIPTION_COLUMNS}
        data={data}
        maxHeight="none"
        inlineEdit
        experimentalSpreadsheetOverlay
        spreadsheetMode
        experimentalActiveEditorController
        selectable
        tableOptions={{ getRowId: (row) => row.id }}
        getRowId={(row) => row.id}
        onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [colId]: value } : row)))}
      />
    )
  },
}

// ── 可開啟的文字欄(type: 'title' + meta.onRowOpen;user 2026-11-27 H7;data-table.spec.md「Navigate-valued cell 通用類別」)──
// 任務標題點了開這一筆的詳情(產品自己決定怎麼開,這裡是對話框);能編輯時滑過出現鉛筆,按鉛筆才改標題。
// 字靜止是主文字色、滑過整格才換 hover 藍。scripts/gates/browser/data-table-link-cell-invariant.mjs L12 量「量測頁」那一則。
interface OpsTaskRow { id: string; title: string; status: string; owner: string; summary: string }
const TASK_STATUS_OPTIONS = [
  { value: 'todo', label: '未開始' },
  { value: 'doing', label: '進行中' },
  { value: 'done', label: '已完成' },
]
const TASK_ROWS: OpsTaskRow[] = [
  { id: 'OPS-118', title: '續簽第四季物流合約', status: 'doing', owner: '王怡君', summary: '北辰物流報價比上季高 6%,需在 12/5 前確認是否改簽年約。' },
  { id: 'OPS-121', title: '盤點台中倉過期耗材', status: 'todo', owner: '陳柏翰', summary: '列出 2025 年前入庫、未開封的包材與標籤紙,交財務評估報廢。' },
  { id: 'OPS-124', title: '更新退貨流程說明頁', status: 'done', owner: '林佳穎', summary: '客服回報新版退貨表單少了「部分退貨」選項,已補上並重新上線。' },
  { id: 'OPS-127', title: '安排年終盤點人力', status: 'todo', owner: '王怡君', summary: '盤點日定在 12/28,需要三個倉各兩位支援人力。' },
]
const taskCol = createDataTableColumnHelper<OpsTaskRow>()
/** 這一筆詳情的站內網址(範例用的示意路徑):有網址 = 標題是真連結,中鍵 / Cmd·Ctrl+點開新分頁 */
const taskHref = (row: { id: string }) => `/ops/tasks/${row.id}`
const taskColumns = (onRowOpen: (row: OpsTaskRow) => void, getRowHref?: (row: OpsTaskRow) => string) => [
  taskCol.accessor('title', { header: '任務', meta: { type: 'title', onRowOpen, getRowHref, editable: true, width: 260 } }),
  taskCol.accessor('status', { header: '狀態', meta: { type: 'select', options: TASK_STATUS_OPTIONS, editable: true, width: 140 } }),
  taskCol.accessor('owner', { header: '負責人', meta: { type: 'string', width: 140 } }),
]
const commitTask = (setData: React.Dispatch<React.SetStateAction<OpsTaskRow[]>>) => (rowId: string, colId: string, value: unknown) =>
  setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [colId]: value } : row)))

/** 量測頁:試算表模式的同一欄 + 沒有 onRowOpen 的 title 欄與空標題列(一般模式);開了哪一筆寫在 data-title-open-log */
function OpenableTitleProbeTables() {
  const [data, setData] = React.useState(() => [...TASK_ROWS.slice(0, 3), { ...TASK_ROWS[3], title: '' }])
  const [log, setLog] = React.useState<string[]>([])
  const columns = React.useMemo(() => {
    const onRowOpen = (row: OpsTaskRow) => setLog((prev) => [...prev, row.id])
    return [
      ...taskColumns(onRowOpen).slice(0, 2),
      // 同一份標題、沒傳 onRowOpen:沒有可開的目標 = 跟文字欄一樣(點格進編輯)
      taskCol.accessor('title', { id: 'titleNoOpen', header: '任務(不開詳情)', meta: { type: 'title', editable: true, width: 220 } }),
      // 同一份標題、同時給網址:真連結(一般左鍵呼叫 onRowOpen,中鍵 / Cmd·Ctrl+點照瀏覽器開新分頁)
      taskCol.accessor('title', { id: 'titleLink', header: '任務(有網址)', meta: { type: 'title', onRowOpen, getRowHref: taskHref, editable: true, width: 220 } }),
    ]
  }, [])
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <output data-title-open-log={log.join(',')}>{log.join(',')}</output>
      <div data-probe="normal">
        <DataTable columns={columns} data={data} maxHeight="none" inlineEdit tableOptions={{ getRowId: (row) => row.id }} getRowId={(row) => row.id} onCellCommit={commitTask(setData)} />
      </div>
      <div data-probe="sheet">
        <DataTable
          columns={columns}
          data={data}
          maxHeight="none"
          inlineEdit
          experimentalSpreadsheetOverlay
          spreadsheetMode
          experimentalActiveEditorController
          tableOptions={{ getRowId: (row) => row.id }}
          getRowId={(row) => row.id}
          onCellCommit={commitTask(setData)}
        />
      </div>
    </div>
  )
}

export const OpenableTitleProbe: Story = {
  name: '可開啟的文字欄:量測頁',
  tags: ['test-only'],
  render: () => <OpenableTitleProbeTables />,
}

// ── 標題欄字前的前置節點(meta.getRowStartContent;0.1.0-beta.160 BL-201;data-table.spec.md「可開啟的文字欄」的「前置節點」)──
// 產品待辦清單:每一筆的類型圖示在標題字前、同一格。
// 前置節點在開詳情的連結裡(點它 = 開、單色圖示跟著連結色);打字狀態不畫(link-input.spec.md「值的前綴圖示」);換不換行照 meta.wrap。
// 前置節點裡放什麼(類型方塊的規格)另見待辦 BL-010,這裡用線性圖示示意。scripts/gates/browser/data-table-link-cell-invariant.mjs L13 量「量測頁」那一則。
interface BacklogItem { id: string; kind: 'bug' | 'story' | 'task'; title: string; status: string; summary: string }
const BACKLOG_KIND: Record<BacklogItem['kind'], { icon: typeof Bug; label: string }> = {
  bug: { icon: Bug, label: '缺陷' },
  story: { icon: BookOpen, label: '需求' },
  task: { icon: SquareCheck, label: '任務' },
}
const BACKLOG_ROWS: BacklogItem[] = [
  { id: 'SHOP-311', kind: 'bug', title: '結帳頁在 Safari 17 送出訂單後沒有導向付款完成頁', status: 'doing', summary: '使用者回報重複付款;已確認是付款完成頁的重新導向被 Safari 擋下。' },
  { id: 'SHOP-312', kind: 'story', title: '訂單列表可以匯出 CSV', status: 'todo', summary: '財務每月要對帳,目前只能一頁一頁複製。' },
  { id: 'SHOP-315', kind: 'task', title: '更新隱私權政策連結', status: 'done', summary: '頁尾的隱私權政策連到舊版網址,已改成新版。' },
  { id: 'SHOP-318', kind: 'story', title: '商品頁加上「到貨通知我」', status: 'todo', summary: '缺貨商品讓使用者留 email,到貨時寄信通知。' },
]
const backlogCol = createDataTableColumnHelper<BacklogItem>()
/** 類型圖示:尺寸對齊表格的圖示尺寸(ICON_SIZE[size],這張表是 md);類型有意義,給讀屏替代文字 */
const backlogKindIcon = (row: BacklogItem) => {
  const { icon: KindIcon, label } = BACKLOG_KIND[row.kind]
  return <KindIcon size={ICON_SIZE.md} role="img" aria-label={label} />
}
const backlogColumns = (onRowOpen: (row: BacklogItem) => void, singleLine: boolean) => [
  backlogCol.accessor('title', {
    header: '標題',
    meta: {
      type: 'title', onRowOpen, getRowStartContent: backlogKindIcon, editable: true,
      ...(singleLine ? { width: 360 } : { getRowHref: taskHref, wrap: true, width: 260 }),
    },
  }),
  backlogCol.accessor('status', { header: '狀態', meta: { type: 'select', options: TASK_STATUS_OPTIONS, editable: true, width: 140 } }),
  backlogCol.accessor('id', { header: '編號', meta: { type: 'string', width: 120 } }),
]

function OpenableTitleDemo({ singleLine = false }: { singleLine?: boolean }) {
  const [data, setData] = React.useState(BACKLOG_ROWS)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const columns = React.useMemo(() => backlogColumns((row) => setOpenId(row.id), singleLine), [singleLine])
  const item = data.find((row) => row.id === openId)
  return (
    <>
      <DataTable columns={columns} data={data} maxHeight="none" inlineEdit getRowId={(row) => row.id} onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [colId]: value } : row)))} />
      <Dialog open={item != null} onOpenChange={(open) => { if (!open) setOpenId(null) }}>
        <DialogContent width="sm">
          <DialogHeader>
            <DialogTitle>{item?.title}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-body text-foreground">{item?.summary}</p>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const OpenableTitle: Story = {
  name: '可開啟的文字欄',
  parameters: {
    docs: { description: { story: '點標題或類型圖示開啟詳情，按鉛筆只改標題。圖示有替代文字，換行時對齊第一行。提供網址時可按住 ⌘ 或 Ctrl 點標題開新分頁，這裡的網址僅供示意。' } },
  },
  render: () => <OpenableTitleDemo />,
}

// DataTable 像素基準保留 360px 單行標題，點圖示開啟詳情，不導向網址。
export const TitleStartContent: Story = {
  name: '標題欄:字前的類型圖示',
  tags: ['test-only'],
  render: () => <OpenableTitleDemo singleLine />,
}

/**
 * 量測頁(data-table-link-cell-invariant L13):有可開目標的標題欄 + 沒有目標的標題欄(點格進編輯),再各一欄標 `meta.wrap`(換行);
 * 第 0 列前置節點 = 單色線性圖示(currentColor),第 1 列 = 自帶顏色的類型方塊(CAT_SOLID,`data-probe-swatch`),兩種都是有意義的類型(`role="img"` + `aria-label`,
 * 連結名字念成「標題 類型」,L13 n 量),其餘同展示;開了哪一筆寫在 data-title-open-log
 */
const probeStartContent = (row: BacklogItem) => row.id !== 'SHOP-312' ? backlogKindIcon(row) : (
  <span data-probe-swatch="" role="img" aria-label={BACKLOG_KIND[row.kind].label} className={`inline-flex size-4 shrink-0 items-center justify-center rounded-md ${CAT_SOLID.green}`}>
    <BookOpen className="size-3" strokeWidth={2.5} aria-hidden />
  </span>
)
function TitleStartContentProbeTable() {
  const [data, setData] = React.useState(BACKLOG_ROWS)
  const [log, setLog] = React.useState<string[]>([])
  const columns = React.useMemo(() => {
    const onRowOpen = (row: BacklogItem) => setLog((prev) => [...prev, row.id])
    return [
      backlogCol.accessor('title', { id: 'title', header: '標題', meta: { type: 'title', onRowOpen, getRowStartContent: probeStartContent, editable: true, width: 300 } }),
      backlogCol.accessor('title', { id: 'titleNoOpen', header: '標題(不開詳情)', meta: { type: 'title', getRowStartContent: probeStartContent, editable: true, width: 260 } }),
      backlogCol.accessor('title', { id: 'titleWrap', header: '標題(換行)', meta: { type: 'title', onRowOpen, getRowStartContent: probeStartContent, editable: true, wrap: true, width: 220 } }),
      backlogCol.accessor('title', { id: 'titleWrapNoOpen', header: '標題(換行、不開詳情)', meta: { type: 'title', getRowStartContent: probeStartContent, editable: true, wrap: true, width: 220 } }),
    ]
  }, [])
  // 外層限寬:量測視窗很寬(2300),欄寬會分到多出來的寬度,換行那兩欄就放得下整句、量不到「換成兩行」
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]" style={{ maxWidth: 1040 }}>
      <output data-title-open-log={log.join(',')}>{log.join(',')}</output>
      <DataTable columns={columns} data={data} maxHeight="none" inlineEdit getRowId={(row) => row.id} onCellCommit={(rowId, _colId, value) => setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, title: String(value) } : row)))} />
    </div>
  )
}

export const TitleStartContentProbe: Story = {
  name: '標題欄:字前的類型圖示:量測頁',
  tags: ['test-only'],
  render: () => <TitleStartContentProbeTable />,
}

// ── 程式指定焦點格(apiRef.focusCell;2026-11-29 工作區 H12;data-table.spec.md「Focus」段)──
// 盤點表 500 列(虛擬捲動)、試算表模式:輸入 SKU 按「前往」→ 格游標移到那一列的價格格,看不到的先捲過去;找不到 = focusCell 回 false。
// scripts/gates/browser/data-table-invariants.mjs I45 量這一則(含一般模式的量測頁)。
const FOCUS_CELL_ROWS = generateLargeData(500)
// 一般模式量測頁:價格可就地編輯 → 價格格是 Tab 停靠點,focusCell 把焦點放在格上
const FOCUS_CELL_EDITABLE_COLUMNS = [
  ...baseColumns,
  col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120, editable: true } }),
]
function FocusCellDemo({ spreadsheet = true }: { spreadsheet?: boolean }) {
  const api = React.useRef<DataTableApi>(null)
  // 需要填的只有 SKU、唯一擋住「前往」的是它空白 → 表單 + 送出鈕,空白時停用(form-validation.spec.md「Submit Button 狀態」第三列
  // 「需要填的欄位只有一個」,寫法照同段:hook 的 soleRequiredField 算、`<form onSubmit>` + `type="submit"`;Enter 由表單送出)。
  // 找不到 = 業務錯誤,onSubmit 回到欄位下方(同檔「Submit 驗證」規則 9),之後一改欄位就清掉(規則 5)。
  // 欄位 → 「前往」= tight(layoutSpace.spec.md 總原則 ①「操作它」),不是 action-bar.spec.md「搜尋框 / 標題」那種並列的操作群
  const form = useFormValidation({
    initialValues: { sku: '' },
    soleRequiredField: 'sku',
    onSubmit: (values) => (api.current?.focusCell(String(values.sku).trim(), 'price') ? undefined : { sku: '找不到這個 SKU' }),
  })
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <form onSubmit={form.handleSubmit}>
        {/* 輸入框與「前往」同在 Field 的控件那一格:「找不到」長在整排下面,「前往」留在輸入框那一行(data-table-invariants I45) */}
        <Field invalid={!!form.errors.sku}>
          <FieldLabel>SKU</FieldLabel>
          <div className="flex gap-[var(--layout-space-tight)]">
            <Input width={200} placeholder={`例:${FOCUS_CELL_ROWS[419].sku}`} {...form.getInputProps('sku')} />
            <Button type="submit" variant="tertiary" disabled={form.submitDisabled}>前往</Button>
          </div>
          <FieldError>{form.errors.sku}</FieldError>
        </Field>
      </form>
      <DataTable
        apiRef={api}
        columns={spreadsheet ? columnsWithPrice : FOCUS_CELL_EDITABLE_COLUMNS}
        data={FOCUS_CELL_ROWS}
        maxHeight={360}
        spreadsheetMode={spreadsheet}
        inlineEdit={!spreadsheet}
        tableOptions={{ getRowId: (row) => row.sku }}
        getRowId={(row) => row.sku}
      />
    </div>
  )
}

export const FocusCell: Story = {
  name: '搜尋商品並跳到單價',
  parameters: {
    docs: {
      description: {
        story: '輸入 SKU 後按「前往」，表格會捲到該商品的單價，接著可用方向鍵移動。若該列已被篩除、在別頁或欄位已隱藏，`focusCell` 會回傳 `false`。',
      },
    },
  },
  render: () => <FocusCellDemo />,
}

export const FocusCellProbe: Story = {
  name: '程式指定焦點格:一般模式量測頁',
  tags: ['test-only'],
  render: () => <FocusCellDemo spreadsheet={false} />,
}

// 表頭沒有可聚焦內容 + 橫向溢出(test-only,2026-11-30 BL-102;workspace 0.1.0-beta.155 回報:載入中的骨架表全欄不排序、關掉 ⌄、
// 沒開欄寬拖拉,欄寬總和 880 > 表寬 600)。scripts/gates/browser/data-table-header-scroll-sync.mjs A1 / A2 量:axe scrollable-region-focusable 0、
// 指標停在表頭上橫向滾輪 / 觸控橫滑時表身與表頭一起捲。
const NO_FOCUSABLE_HEADER_COLUMNS = baseColumns.map((c) => ({ ...c, enableSorting: false }))
export const NoFocusableHeaderProbe: Story = {
  name: '表頭沒有可聚焦內容:量測頁',
  tags: ['test-only'],
  render: () => (
    <div className="w-[600px]">
      <DataTable columns={NO_FOCUSABLE_HEADER_COLUMNS} data={sampleData} maxHeight="none" enableColumnMenu={false} getRowId={(row) => row.sku} />
    </div>
  ),
}

// (開發備忘,用一般註解:不進 Autodocs 的說明;2026-10-28 前寫成 JSDoc,讀者在 docs 頁看到的是這段開發備忘)
// Slice D spreadsheet semantics + overlay 整合 demo(2026-05-10 Issue 7 移過來)。
//
// 啟 4 條 spreadsheet flag:
//   1. `inlineEdit` — base inline edit
//   2. `experimentalSpreadsheetOverlay` — hover/selected/range overlay layer(Contract 8 「one
//      geometry owner, two paint owners」)
//   3. `spreadsheetMode` — 試算表式選格: click 1=select / click 2=edit /
//      Shift+click=range / ArrowKeys=nav
//   4. `experimentalActiveEditorController` — portal Field active editor(Slice D Step 5 D.3,
//      cell 永遠 mode="view" SSOT preserved + portal host renders mode="edit")
//
// 驗證點:
//   - hover editable cell → 1px overlay 邊框 var(--border-hover)
//   - sku(readonly)/ inStock(boolean)/ PRD-004 的 url(不能編輯)→ 不出現 hover overlay(Contract 15);能編輯的 url 跟其他可編輯格一樣出
//     (overlay = 這格可以編輯,2026-11-10 user「…這樣不是跟輸入框一致？」;點了做什麼看 data-table.spec.md navigate-valued 第 1 條)
//   - click 1 → cell selected(DS 焦點框 `focus-ring-inset` 2px `--ring` 往內,`CELL_RING_STYLES.selected`);
//     唯讀 / 開關空白處 / 連結空白處同樣會選取(2026-09-26);有格游標時表格外圈不畫框
//   - click 2 / Enter / F2 → enter edit(portal Field, cell mode 不變;唯讀 / 開關不進;有連結的連結格 click 2 開連結(鉛筆進編輯)、
//     Enter / F2 把焦點放進格裡的連結(Tab 到鉛筆,F2 / Esc 回格導覽);開關格 Enter / F2 把焦點放到勾選框)
//   - Shift+click → range(起點格保留焦點框 + 內 cells `--primary-subtle` bg;列被滑過時區間格維持原色)
//   - cell border-box 對齊(float coords 直接 pass-through 不 round / 不 snap,hover overlay outline
//     -1px 剛好壓 cell 邊線;dtCellGrid right-edge inset divider + row border-b 共軌)
//   - Issue 6 viewport clip:H scroll cell out → overlay 被 panel ClipMask 裁切不溢出
export const InlineEditWithSpreadsheetOverlay: Story = {
  name: '就地編輯 + 試算表浮層',
  render: () => {
    const [data, setData] = React.useState(editableSampleData)
    const editCol = createDataTableColumnHelper<EditableProduct>()
    const editableColumns = React.useMemo(
      () => [
        editCol.accessor('sku', { header: 'SKU', meta: { type: 'string', width: 100 } }),
        editCol.accessor('name', { header: 'Product', meta: { type: 'string', editable: true, width: 200 } }),
        editCol.accessor('qty', { header: 'Qty', meta: { type: 'number', editable: true, width: 110 } }),
        editCol.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, editable: true, width: 150 } }),
        editCol.accessor('inStock', { header: 'Available', meta: { type: 'boolean', editable: true, width: 90 } }),
        // PRD-004 的供應商網址由採購部維護,這裡不能改(不能編輯的網址格:整格點了開連結,2026-11-06 user「照①乙②b」)
        editCol.accessor('url', { header: 'Supplier', meta: { type: 'url', editable: (row: EditableProduct) => row.sku !== 'PRD-004', width: 180 } }),
      ],
      []
    )
    const handleCommit = (rowId: string, colId: string, value: unknown) => {
      setData((prev) => prev.map((row) => row.sku === rowId ? { ...row, [colId]: value } : row))
    }
    return (
      <ExampleGroup>
        <DocText>
          點品名選取儲存格，再點一次編輯。用方向鍵移動，按住 Shift 點另一格選取範圍。直接點勾選框或連結會立即操作，點格內空白處則先選格。按鉛筆修改網址，PRD-004 的網址唯讀。選到連結或勾選框時，按 Enter 或 F2 移入，按 F2 或 Esc 回到儲存格。
        </DocText>
        <DataTable
          columns={editableColumns}
          data={data}
          maxHeight="none"
          inlineEdit
          experimentalSpreadsheetOverlay
          spreadsheetMode
          experimentalActiveEditorController
          tableOptions={{ getRowId: (row) => row.sku }}
          getRowId={(row) => row.sku}
          onCellCommit={handleCommit}
        />
      </ExampleGroup>
    )
  },
}

// 試算表游標契約(test-only,2026-09-26):給 `scripts/gates/browser/data-table-invariants.mjs` I32 步驟 4、5 量兩件事 ——
//   1. 游標所在的列被篩掉(篩選 / 換頁 / 刪除)→ 游標清掉,不留懸空的 id;Tab 進表時從第一列重新起算,
//      根節點與格游標框恆只出現一個(修前:id 留著、格不在、根節點也不畫 = 鍵盤聚焦零指示)。
//   2. 鍵盤移動時游標格捲進可視範圍(60 列、限高 → 虛擬捲動;修前:游標走到畫面外就沒有任何指示)。
// 資料是 `editableSampleData` 複製 60 份、名稱加 `#序號`,篩「#2」會把第 1 列篩掉、留 #2 與 #20–#29。
//   3. 點格裡頭像名片(portal)上的按鈕,格游標不搬到頭像那一格(I42,2026-11-26 workspace F 組 F1)——
//      Owner(person)欄加在**最後**,不改 I32 量的第一格與 I39 挑的文字格。
export const SpreadsheetCursorContract: Story = {
  name: '試算表游標契約',
  tags: ['test-only'],
  render: () => {
    const [query, setQuery] = React.useState('')
    const all = React.useMemo(() => Array.from({ length: 60 }, (_, i) => {
      const base = editableSampleData[i % editableSampleData.length]
      return { ...base, sku: `SKU-${String(i + 1).padStart(3, '0')}`, name: `${base.name} #${i + 1}` }
    }), [])
    const rows = React.useMemo(() => all.filter((r) => r.name.includes(query)), [all, query])
    const editCol = createDataTableColumnHelper<EditableProduct>()
    const columns = React.useMemo(
      () => [
        editCol.accessor('sku', { header: 'SKU', meta: { type: 'string', width: 110 } }),
        editCol.accessor('name', { header: 'Product', meta: { type: 'string', editable: true, width: 240 } }),
        editCol.accessor('qty', { header: 'Qty', meta: { type: 'number', editable: true, width: 110 } }),
        editCol.accessor('owner', { header: 'Owner', meta: { type: 'person', people: SAMPLE_PEOPLE, editable: true, width: 160 } }),
      ],
      []
    )
    return (
      <div className="flex flex-col gap-3">
        <Input aria-label="篩選產品名稱" placeholder="篩選產品名稱(例:#2)" value={query} onChange={(e) => setQuery(e.target.value)} data-sheet-filter />
        <DataTable
          columns={columns}
          data={rows}
          maxHeight={240}
          inlineEdit
          experimentalSpreadsheetOverlay
          spreadsheetMode
          experimentalActiveEditorController
          tableOptions={{ getRowId: (row) => row.sku }}
          getRowId={(row) => row.sku}
          onCellCommit={() => {}}
        />
      </div>
    )
  },
}

// (開發備忘,用一般註解:不進 Autodocs 的說明;2026-10-28 前寫成 JSDoc,讀者在 docs 頁看到的是這段開發備忘)
// Issue 9 cell error system(2026-05-10):consumer-supplied `cellErrors` map shows error message
// 14px text-error-text 在 view content 下方,gap-1 spacing。Edit cell 自動 clear visual error。
// Multi-error 用 array → ul li 分行。aria-describedby + aria-invalid for AT。
//
// 錯誤訊息要跟那一格的資料對得上(之前 PRD-001 名稱明明有值卻報「不可為空白」、PRD-002 數量 112 卻報「必須 ≥ 0 / 目前小數」):
// 資料使用會出錯的值 —— PRD-001 名稱空白、PRD-002 數量 -2.5
const CELL_ERROR_SAMPLE: EditableProduct[] = editableSampleData.map((p) =>
  p.sku === 'PRD-001' ? { ...p, name: '' } : p.sku === 'PRD-002' ? { ...p, qty: -2.5 } : p,
)

function CellErrorsDemo({ singleLine = false, children }: { singleLine?: boolean; children: React.ReactNode }) {
  const [data, setData] = React.useState(() =>
    singleLine ? editableSampleData.map((p) => (p.sku === 'PRD-001' ? { ...p, name: '' } : p)) : CELL_ERROR_SAMPLE,
  )
  const editCol = createDataTableColumnHelper<EditableProduct>()
  const editableColumns = React.useMemo(
    () => [
      editCol.accessor('sku', { header: 'SKU', meta: { type: 'string', ...(!singleLine && { wrap: true }), width: 110 } }),
      editCol.accessor('name', { header: 'Product', meta: { type: 'string', ...(!singleLine && { wrap: true }), editable: true, width: 240 } }),
      editCol.accessor('qty', { header: 'Qty', meta: { type: 'number', editable: true, width: 110 } }),
      editCol.accessor('category', { header: 'Category', meta: { type: 'select', options: CATEGORY_OPTIONS, editable: true, width: 160 } }),
    ],
    [singleLine]
  )
  // Demo cellErrors map(consumer 自管 state;edit commit 後可清 / 加 error)
  const [cellErrors, setCellErrors] = React.useState<Record<string, string | string[]>>({
    'PRD-001:name': '商品名稱必填',
    ...(!singleLine && { 'PRD-002:qty': ['數量不可小於 0', '數量必須是整數'] }),
    'PRD-003:category': '這個分類已停用,請改選其他分類',
  })
  const handleCommit = (rowId: string, colId: string, value: unknown) => {
    setData((prev) => prev.map((row) => row.sku === rowId ? { ...row, [colId]: value } : row))
    // 範例:commit 後 clear 該 cell error
    setCellErrors((prev) => {
      const next = { ...prev }
      delete next[`${rowId}:${colId}`]
      return next
    })
  }
  return (
    <ExampleGroup className="max-w-4xl">
      {children}
      <DataTable
        columns={editableColumns}
        data={data}
        maxHeight="none"
        inlineEdit
        getRowId={(row) => row.sku}
        tableOptions={{ getRowId: (row) => row.sku }}
        onCellCommit={handleCommit}
        cellErrors={cellErrors}
      />
    </ExampleGroup>
  )
}

export const CellErrors: Story = {
  name: '欄位錯誤訊息',
  render: () => (
    <CellErrorsDemo>
      <DocText>
        只有出錯的列會加高。試著把 PRD-002 的數量改成正整數，兩則提示會在編輯時隱藏，儲存後清除。
      </DocText>
    </CellErrorsDemo>
  ),
}

// DataTable 像素基準量測只有 PRD-001 與 PRD-003 有錯誤時的列高。
export const CellErrorsFixedRowOverride: Story = {
  name: '欄位錯誤訊息（只有出錯的列變高）',
  tags: ['test-only'],
  render: () => (
    <CellErrorsDemo singleLine>
      <DocText>
        每一格都只有一行,但 PRD-001 跟 PRD-003 有錯誤訊息 → 這兩列往下長顯示訊息;PRD-002、PRD-004 沒錯誤,列高 = 標準列高。觀察列之間的高度差,以及同一列每一格的第一行對在同一條線上。
      </DocText>
    </CellErrorsDemo>
  ),
}

/* ── Nested rows (tree-table) ── */
interface TaskRow {
  id: string
  task: string
  owner: string
  status: string
  children?: TaskRow[]
}
const NESTED_DATA: TaskRow[] = [
  {
    id: 'task-1',
    task: 'Q1 行銷活動',
    owner: 'Alice Wang',
    status: 'In progress',
    children: [
      {
        id: 'task-1-1',
        task: '社群素材設計',
        owner: 'Bob Chen',
        status: 'Done',
        children: [
          { id: 'task-1-1-1', task: 'Instagram post 設計', owner: 'Bob Chen', status: 'Done' },
          { id: 'task-1-1-2', task: 'Facebook cover 設計', owner: 'Bob Chen', status: 'Done' },
        ],
      },
      { id: 'task-1-2', task: 'KOL 合作協調', owner: 'Carol Liu', status: 'In progress' },
      { id: 'task-1-3', task: '預算審核', owner: 'Alice Wang', status: 'Blocked' },
    ],
  },
  {
    id: 'task-2',
    task: 'Q2 產品上架',
    owner: 'David Wu',
    status: 'Not started',
    children: [
      { id: 'task-2-1', task: '產品文案撰寫', owner: 'Carol Liu', status: 'Not started' },
      { id: 'task-2-2', task: 'SKU 設定', owner: 'David Wu', status: 'Not started' },
    ],
  },
]

const NESTED_STATUS_OPTIONS = [
  { value: 'Not started', label: 'Not started' },
  { value: 'In progress', label: 'In progress' },
  { value: 'Blocked', label: 'Blocked' },
  { value: 'Done', label: 'Done' },
]
const nestedTaskColumn = createDataTableColumnHelper<TaskRow>()
const NESTED_COLUMNS = [
  nestedTaskColumn.accessor('task', { header: '任務', meta: { type: 'string', width: 360 } }),
  nestedTaskColumn.accessor('owner', { header: '負責人', meta: { type: 'string', width: 160 } }),
  nestedTaskColumn.accessor('status', { header: '狀態', meta: { type: 'select', options: NESTED_STATUS_OPTIONS, width: 140 } }),
]

export const NestedRows: Story = {
  name: '巢狀列（樹狀表格）',
  render: () => {
    const [expanded, setExpanded] = React.useState<Record<string, boolean>>({ 'task-1': true, 'task-1-1': true })
    return (
      <ExampleGroup>
        {/* 實作:forward TanStack getSubRows;縮排共用 --tree-indent-{sm,md,lg} token(跨 TreeView
            設計語言);chevron click stopPropagation 不觸發 row select。 */}
        <DocText>
          點列首的三角形展開或收合子任務。要選取整列，請勾選左側方框。
        </DocText>
        <DataTable
          columns={NESTED_COLUMNS}
          data={NESTED_DATA}
          maxHeight="none"
          getRowId={(row) => row.id}
          selectable
          tableOptions={{
            getSubRows: (row: TaskRow) => row.children,
            getRowCanExpand: (row) => Boolean(row.original.children?.length),
            state: { expanded },
            onExpandedChange: setExpanded as any,
          }}
        />
      </ExampleGroup>
    )
  },
}

// 只供量測(視覺標準圖比展開鈕的滑過樣子)。上緣的 pt-8 讓表格停在固定的位置,說明字的距離改了整塊不跟著移動
export const NestedRowsExpanderHoverState: Story = {
  name: '巢狀列展開鈕：滑鼠移過狀態',
  tags: ['test-only'],
  render: () => {
    const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})
    return (
      <ExampleGroup className="max-w-3xl px-6 pb-6 pt-8">
        <ExampleCaption>
          真實滑鼠停在第一列的展開鈕，驗證弱化圖示只前進一階到次要文字色。
        </ExampleCaption>
        <DataTable
          columns={NESTED_COLUMNS}
          data={NESTED_DATA}
          maxHeight="none"
          getRowId={(row) => row.id}
          tableOptions={{
            getSubRows: (row: TaskRow) => row.children,
            getRowCanExpand: (row) => Boolean(row.original.children?.length),
            state: { expanded },
            onExpandedChange: setExpanded as any,
          }}
        />
      </ExampleGroup>
    )
  },
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const expander = canvas.getAllByRole('button', { name: '展開' })[0]
    expect(expander).toHaveAttribute('aria-expanded', 'false')
    // play 只做 deterministic target selection；真 hover 完全由 visual-audit
    // 的 Playwright locator.hover() 擁有，避免 synthetic userEvent 假綠。
    expander.dataset.visualHoverTarget = 'true'
    expect(canvasElement.querySelectorAll('[data-visual-hover-target]')).toHaveLength(1)
  },
}

/* ── 巢狀 row × 拖曳重排(tree-table drag)──
   Tree drag 設計準則(2026-05-06 v14.7,對齊 spec.md「Cross-parent drop 禁止」)
   - **Top-level rows**:有 drag handle(absolute pinned to row left edge),可拖重排
   - **Sub-rows**(`row.depth > 0`):**無 handle**,不可拖(設計保守)
   - **Cross-parent drop**:過濾,顯 invalid signal(handle cursor `not-allowed`)
   - **Drop indicator**:水平 2px primary line(top/bottom)— 主檔對齊 TreeView */
export const NestedRowsWithDrag: Story = {
  name: '巢狀列 × 拖曳重排',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '滑過最上層任務，拖曳左側把手調整順序。指示線標出放開後的位置。子任務會跟著父任務移動，無法單獨拖曳。' } },
  },
  render: () => {
    const [expanded, setExpanded] = React.useState<Record<string, boolean>>({ 'task-1': true })
    const [list, setList] = React.useState<TaskRow[]>(NESTED_DATA)
    const handleReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setList((prev) => {
        // top-level reorder only(sub-rows 不可拖)
        const sourceIdx = prev.findIndex((r) => r.id === sourceId)
        const targetIdx = prev.findIndex((r) => r.id === targetId)
        if (sourceIdx === -1 || targetIdx === -1) return prev
        const next = [...prev]
        const [moved] = next.splice(sourceIdx, 1)
        const adjustedTarget = next.findIndex((r) => r.id === targetId)
        const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
        next.splice(insertAt, 0, moved)
        return next
      })
    }
    return (
      <div className="max-w-3xl">
        <DataTable
          columns={NESTED_COLUMNS}
          data={list}
          maxHeight="none"
          getRowId={(row) => row.id}
          enableRowDrag
          onRowReorder={handleReorder}
          tableOptions={{
            getSubRows: (row: TaskRow) => row.children,
            getRowCanExpand: (row) => Boolean(row.original.children?.length),
            state: { expanded },
            onExpandedChange: setExpanded as any,
          }}
        />
      </div>
    )
  },
}

/* ── 任務與子任務 × 搬移(樹狀拖曳 + 列選單「上移 / 下移 / 移到…」;2026-12-04 BL-084 + BL-029,data-table.spec.md「樹狀搬移」「點得到的替代路徑」)──
   Sprint 待辦兩層:任務 / 子任務。子任務底下不能再有子任務(產品規則,寫在 canDropRow);其餘位置都能放。 */
interface SprintTask {
  id: string
  title: string
  assignee: string
  status: string
  children?: SprintTask[]
}
const SPRINT_TASKS: SprintTask[] = [
  {
    id: 'SHOP-101', title: '結帳頁改版', assignee: '林怡君', status: 'doing',
    children: [
      { id: 'SHOP-102', title: '設計付款方式選單', assignee: '陳柏宇', status: 'done' },
      { id: 'SHOP-103', title: '串接新版金流 API', assignee: '王思涵', status: 'doing' },
      { id: 'SHOP-104', title: '撰寫結帳流程端對端測試', assignee: '張家豪', status: 'todo' },
    ],
  },
  {
    id: 'SHOP-110', title: '會員登入改用單一登入', assignee: '王思涵', status: 'todo',
    children: [
      { id: 'SHOP-111', title: '串接 Google 登入', assignee: '王思涵', status: 'todo' },
      { id: 'SHOP-112', title: '舊帳號資料搬移', assignee: '陳柏宇', status: 'todo' },
    ],
  },
  { id: 'SHOP-120', title: '修正行動版購物車跑版', assignee: '張家豪', status: 'doing' },
  { id: 'SHOP-121', title: '訂單匯出 CSV', assignee: '林怡君', status: 'todo' },
]
const sprintTaskColumn = createDataTableColumnHelper<SprintTask>()
const SPRINT_TASK_COLUMNS = [
  sprintTaskColumn.accessor('title', { header: '任務', meta: { type: 'title', width: 320 } }),
  sprintTaskColumn.accessor('assignee', { header: '負責人', meta: { type: 'string', width: 140 } }),
  // 狀態值與字沿用同檔「待辦」那組(未開始 / 進行中 / 已完成)
  sprintTaskColumn.accessor('status', { header: '狀態', meta: { type: 'select', options: TASK_STATUS_OPTIONS, width: 140 } }),
]
/** 每個任務的層級與有沒有子任務(判斷回呼要讀) */
function indexSprintTasks(tasks: SprintTask[], depth = 0, out = new Map<string, { depth: number; hasChildren: boolean }>()) {
  for (const t of tasks) {
    out.set(t.id, { depth, hasChildren: Boolean(t.children?.length) })
    if (t.children) indexSprintTasks(t.children, depth + 1, out)
  }
  return out
}
/** 搬完的結果:拿掉來源,放到目標的前 / 後,或目標子任務的最後 */
function moveSprintTask(tasks: SprintTask[], sourceId: string, targetId: string, position: 'before' | 'after' | 'inside'): SprintTask[] {
  let moved: SprintTask | undefined
  const strip = (items: SprintTask[]): SprintTask[] => items.flatMap((t) => {
    if (t.id === sourceId) { moved = t; return [] }
    return [t.children ? { ...t, children: strip(t.children) } : t]
  })
  const rest = strip(tasks)
  if (!moved) return tasks
  const source = moved
  const place = (items: SprintTask[]): SprintTask[] => items.flatMap((t) => {
    if (t.id === targetId) {
      if (position === 'before') return [source, t]
      if (position === 'after') return [t, source]
      return [{ ...t, children: [...(t.children ?? []), source] }]
    }
    return [t.children ? { ...t, children: place(t.children) } : t]
  })
  return place(rest)
}

/** 長清單(量測頁「虛擬捲動 + 釘選欄」):一季的 20 個功能,各有「規格與設計稿」「前端實作」兩個子任務,全部展開 = 60 列 */
const SPRINT_FEATURES = ['商品搜尋加上篩選', '購物車保留 30 天', '訂單追蹤頁', '退貨申請流程', '會員點數折抵', '發票載具綁定', '商品評價審核', '優惠券到期提醒', '多倉庫存同步', '客服對話紀錄匯出',
  '首頁推薦排序', '結帳頁地址自動完成', '行動版商品圖放大', '願望清單分享', '缺貨商品到貨通知', '訂閱制定期配送', '門市自取時段', '禮品卡餘額查詢', '後台報表排程寄送', '供應商對帳單']
const SPRINT_PEOPLE = ['林怡君', '陳柏宇', '王思涵', '張家豪']
const SPRINT_TASKS_LONG: SprintTask[] = SPRINT_FEATURES.map((title, i) => {
  const n = 200 + i * 10
  return {
    id: `SHOP-${n}`, title, assignee: SPRINT_PEOPLE[i % 4], status: 'todo',
    children: [
      { id: `SHOP-${n + 1}`, title: `${title}:規格與設計稿`, assignee: SPRINT_PEOPLE[(i + 1) % 4], status: 'todo' },
      { id: `SHOP-${n + 2}`, title: `${title}:前端實作`, assignee: SPRINT_PEOPLE[(i + 2) % 4], status: 'todo' },
    ],
  }
})
// 中央區(任務 + 負責人)刻意比可視寬大很多:任務欄 420 + 負責人 140 = 560,在 max-w-3xl 底下中央區約 451–468,明確橫向溢出。
// 這張量測頁要同時量到垂直與水平兩條捲軸;若中央區剛好只比可視寬多 9px(舊寬 320 + 140 = 460),Chromium 會判定「橫向溢出只是垂直捲軸占位造成的」
// 而不畫水平捲軸(scrollWidth > clientWidth 卻沒有水平捲軸),捲軸量測閘就量到「有溢出但捲軸厚度 0」。溢出量要不是 0 就要遠大於捲軸厚度。
const SPRINT_TASK_COLUMNS_PINNED = [
  sprintTaskColumn.accessor('id', { header: '編號', meta: { type: 'string', width: 110 } }),
  sprintTaskColumn.accessor('title', { header: '任務', meta: { type: 'title', width: 420 } }),
  ...SPRINT_TASK_COLUMNS.slice(1),
]

/** 產品規則量測頁(BL-257):已完成的任務鎖定、不能搬 */
const sprintTaskCanDrag = (task: SprintTask) => task.status !== 'done'
/** 產品規則量測頁(BL-316):鎖定的列為什麼不能搬 —— 停用把手的 Tooltip、⋯ 停用搬移項念這一句 */
const sprintTaskDragDisabledReason = () => '已完成的任務不能移動,要調整請先重新開啟'
/**
 * 產品規則量測頁(BL-316):鎖定原因由誰給。`product` = 傳 getRowDragDisabledReason;`default` = 不傳,念表格預設
 * (`labels.rowDragDisabledReason`)。閘以網址 `&args=lockReason:default` 切換(data-table-invariants T11)
 */
type SprintLockReason = 'product' | 'default'
/** 產品規則量測頁(BL-257):播報與「移到…」念工作項目編號 */
const sprintTaskName = (task: SprintTask) => task.id
/** 產品規則量測頁(BL-257):寫回要等伺服器;「撰寫結帳流程端對端測試」剛被別人改過 → 伺服器拒絕(版本衝突) */
const SPRINT_SAVE_DELAY_MS = 300
const SPRINT_CONFLICT_ID = 'SHOP-104'
/**
 * 產品規則量測頁(BL-257 (e)):列 ⋯ 放哪幾個搬移項(DataTable `rowMoveActions`)。量測頁的 `moveMenu` 參數選一組,
 * 閘以網址 `&args=moveMenu:<名>` 切換(data-table-invariants T15);`all` = 不傳、照預設
 */
const SPRINT_MOVE_MENUS = {
  all: undefined,
  'move-to-only': ['move-to'],
  'move-to-first': ['move-to', 'up', 'down'],
  none: [],
} satisfies Record<string, readonly DataTableRowMoveAction[] | undefined>
type SprintMoveMenu = keyof typeof SPRINT_MOVE_MENUS
/**
 * 產品規則量測頁(BL-296):寫回怎麼回。閘以網址 `&args=rowWrite:<名>` 切換(data-table-invariants T12)
 * - `server` = 等伺服器 300ms;SHOP-104 剛被別人改過 → 伺服器回 false(預設)
 * - `local-check` = SHOP-104 有還沒儲存的編輯 → 前端當場擋下、回 false(不送伺服器)
 * - `offline` = 網路斷線 → SHOP-104 的請求失敗(Promise 被拒絕)
 * - `slow` = 伺服器忙,每一筆等 1.5 秒(量「結果出來之前使用者已經開始下一趟」)
 */
const SPRINT_ROW_WRITES = ['server', 'local-check', 'offline', 'slow'] as const
type SprintRowWrite = (typeof SPRINT_ROW_WRITES)[number]
const SPRINT_SLOW_SAVE_DELAY_MS = 1500

/**
 * `twoLevels` = 這個團隊的「子任務底下不能再有子任務」規則(傳給 canDropRow);量測頁關掉它,只剩 DS 自己擋的結構(自己 / 子孫 / 原位)。
 * `long` = 長清單、表格有高度上限(虛擬捲動)、編號欄釘在左邊、狀態欄釘在右邊(量測頁)
 * `productRules` = 產品規則量測頁(BL-257):已完成的鎖定(getRowCanDrag;BL-316 起把手與 ⋯ 搬移項停用、帶原因 getRowDragDisabledReason)、
 *   念編號(getRowName)、寫回等伺服器且可能失敗(onRowMove 回 Promise)、放到不能放的列上方跳提示(onRowDropRejected)
 * `reorderOnly` = 只傳 `onRowReorder`(非樹狀模式,只能同一層前後換;BL-296 量 rowMoveActions 在這個模式略過「移到…」)
 */
function SprintTaskMoveDemo({ twoLevels = true, long = false, productRules = false, moveMenu = 'all', lockReason = 'product', rowWrite = 'server', reorderOnly = false }: { twoLevels?: boolean; long?: boolean; productRules?: boolean; moveMenu?: SprintMoveMenu; lockReason?: SprintLockReason; rowWrite?: SprintRowWrite; reorderOnly?: boolean }) {
  const [tasks, setTasks] = React.useState<SprintTask[]>(long ? SPRINT_TASKS_LONG : SPRINT_TASKS)
  const [expanded, setExpanded] = React.useState<ExpandedState>(long ? true : { 'SHOP-101': true })
  // 產品規則量測頁的提示:寫回失敗 = error(動作沒成功),放到不能放的地方 = warning(說明規則)
  const [notice, setNotice] = React.useState<{ variant: 'error' | 'warning'; text: string } | null>(null)
  const index = React.useMemo(() => indexSprintTasks(tasks), [tasks])
  // 子任務底下不能再有子任務:落點會讓來源變成子任務時(放進去 / 放在子任務前後),目標要是最上層的任務、來源自己不能有子任務
  const canDropRow = React.useCallback((sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => {
    const target = index.get(targetId)
    if (!target) return false
    if (position !== 'inside' && target.depth === 0) return true
    if (position === 'inside' && target.depth > 0) return false
    return !index.get(sourceId)?.hasChildren
  }, [index])
  const handleRowMove = (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => {
    setTasks((prev) => moveSprintTask(prev, sourceId, targetId, position))
    // 放進收合著的任務:展開它,看得到搬過去的子任務
    if (position === 'inside') setExpanded((prev) => (prev === true ? prev : { ...prev, [targetId]: true }))
  }
  // 產品規則量測頁:先送伺服器,成功才改畫面;失敗回 false(DS 念「未變更順序」),畫面上說明原因
  const saveRowMove = async (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => {
    await new Promise((resolve) => { setTimeout(resolve, rowWrite === 'slow' ? SPRINT_SLOW_SAVE_DELAY_MS : SPRINT_SAVE_DELAY_MS) })
    if (rowWrite === 'offline' && sourceId === SPRINT_CONFLICT_ID) {
      setNotice({ variant: 'error', text: `網路連線中斷,${sourceId} 沒有移動。連線恢復後再試一次。` })
      throw new Error(`${sourceId}:網路連線中斷`)
    }
    if (rowWrite === 'server' && sourceId === SPRINT_CONFLICT_ID) {
      setNotice({ variant: 'error', text: `${sourceId} 剛被張家豪改過,沒有移動。重新整理後再試一次。` })
      return false
    }
    setNotice(null)
    handleRowMove(sourceId, targetId, position)
    return true
  }
  // 前端先檢查(`local-check`):有還沒儲存的編輯就當場擋下(同步回 false,不送伺服器)
  const writeRowMove = (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => {
    if (rowWrite === 'local-check' && sourceId === SPRINT_CONFLICT_ID) {
      setNotice({ variant: 'error', text: `${sourceId} 有還沒儲存的編輯,先儲存再移動。` })
      return false
    }
    return saveRowMove(sourceId, targetId, position)
  }
  // 放開在不能放的列上:說明是哪一條規則擋下(放進自己的子任務 = DS 擋的結構;其餘 = 這個團隊的兩層規則)
  const rejectDrop = (sourceId: string, targetId: string) => {
    const source = tasks.flatMap((t) => [t, ...(t.children ?? [])]).find((t) => t.id === sourceId)
    const ownChild = source?.children?.some((c) => c.id === targetId)
    setNotice({ variant: 'warning', text: `${sourceId} 不能放在 ${targetId} 這裡:${ownChild ? '不能放進自己的子任務裡' : '子任務底下不能再有子任務'}。` })
  }
  return (
    // 提示與表格之間 = tight(同一塊的說明與內容);只有產品規則量測頁有提示,其餘維持原本的單層外框
    <div
      className={productRules ? 'flex max-w-3xl flex-col gap-[var(--layout-space-tight)]' : 'max-w-3xl'}
      data-move-menu={productRules ? moveMenu : undefined}
      data-lock-reason={productRules ? lockReason : undefined}
      data-row-write={productRules ? rowWrite : undefined}
      data-reorder-only={productRules ? String(reorderOnly) : undefined}
    >
      {notice && <div data-row-move-notice=""><Alert variant={notice.variant} title={notice.text} dismissible={false} /></div>}
      <DataTable
        columns={long ? SPRINT_TASK_COLUMNS_PINNED : SPRINT_TASK_COLUMNS}
        data={tasks}
        maxHeight={long ? 400 : 'none'}
        pinnedLeftColumns={long ? ['id'] : undefined}
        pinnedRightColumns={long ? ['status'] : undefined}
        getRowId={(row) => row.id}
        enableRowDrag
        enableSubRowDrag
        canDropRow={twoLevels && !reorderOnly ? canDropRow : undefined}
        onRowMove={reorderOnly ? undefined : productRules ? writeRowMove : handleRowMove}
        onRowReorder={reorderOnly ? writeRowMove : undefined}
        getRowCanDrag={productRules ? sprintTaskCanDrag : undefined}
        getRowDragDisabledReason={productRules && lockReason === 'product' ? sprintTaskDragDisabledReason : undefined}
        getRowName={productRules ? sprintTaskName : undefined}
        onRowDropRejected={productRules ? rejectDrop : undefined}
        rowMoveActions={SPRINT_MOVE_MENUS[moveMenu]}
        tableOptions={{
          getSubRows: (row: SprintTask) => row.children,
          getRowCanExpand: (row) => Boolean(row.original.children?.length),
          state: { expanded },
          onExpandedChange: setExpanded,
        }}
      />
    </div>
  )
}

export const SubtaskMove: Story = {
  name: '任務與子任務 × 搬移',
  parameters: {
    docs: {
      description: {
        story: '拖到任務上緣或下緣可調整順序，拖到中間可改成子任務，搬父任務時子任務一起移動。這個團隊只允許一層子任務，無法放置時不顯示落點。也可從每列的選單選「上移」、「下移」或「移到…」。如果只開放最上層換順序，子任務不會出現把手。',
      },
    },
  },
  render: () => <SprintTaskMoveDemo />,
}

// 量測頁(data-table-invariants T4 / T6):沒有產品規則,只剩 DS 自己擋的結構 —— 量「不能放進自己的子孫」不會被產品規則先擋掉
export const SubtaskMoveUnrestricted: Story = {
  name: '任務與子任務 × 搬移:不限層級(量測頁)',
  tags: ['test-only'],
  render: () => <SprintTaskMoveDemo twoLevels={false} />,
}

// 量測頁(data-table-invariants T11–T15;2026-12-06 BL-257):產品自己的規則 —— 已完成的任務鎖定(BL-316 起:把手滑過出現但停用、
// 滑上去說原因;⋯ 搬移項照列、停用、帶同一句原因)、播報與「移到…」念編號、寫回等伺服器 300ms 且 SHOP-104 會被拒絕
// (版本衝突:不念「已移動」、順序不變)、放到判斷回呼擋下的列上方跳提示;
// `moveMenu` = 列 ⋯ 放哪幾個搬移項(rowMoveActions,T15 以網址參數切換;預設 all = 不傳);
// `lockReason` = 鎖定原因由產品給或用表格預設(T11 以網址參數切換;預設 product);
// `rowWrite` = 寫回怎麼回(T12 以網址參數切換;預設 server,見 SPRINT_ROW_WRITES);
// `reorderOnly` = 只傳 onRowReorder 的非樹狀模式(T15 以網址參數切換;預設 false)
export const SubtaskMoveProductRules: Story = {
  name: '任務與子任務 × 搬移:產品規則(量測頁)',
  tags: ['test-only'],
  args: { moveMenu: 'all', lockReason: 'product', rowWrite: 'server', reorderOnly: false },
  argTypes: {
    moveMenu: { control: 'select', options: Object.keys(SPRINT_MOVE_MENUS), description: '列 ⋯ 放哪幾個搬移項(DataTable rowMoveActions)' },
    lockReason: { control: 'select', options: ['product', 'default'], description: '鎖定原因:產品給(getRowDragDisabledReason)/ 表格預設(labels.rowDragDisabledReason)' },
    rowWrite: { control: 'select', options: SPRINT_ROW_WRITES, description: '寫回怎麼回:等伺服器 / 前端當場擋下 / 網路斷線(Promise 被拒絕)/ 伺服器忙(1.5 秒)' },
    reorderOnly: { control: 'boolean', description: '只傳 onRowReorder(非樹狀模式,只能同一層前後換)' },
  },
  render: (args) => {
    const { moveMenu, lockReason, rowWrite, reorderOnly } = args as { moveMenu: SprintMoveMenu; lockReason: SprintLockReason; rowWrite: SprintRowWrite; reorderOnly: boolean }
    return <SprintTaskMoveDemo productRules moveMenu={moveMenu} lockReason={lockReason} rowWrite={rowWrite} reorderOnly={reorderOnly} />
  },
}

// 「移到…」對話框開著的畫面(截圖 / a11y 閘用;M15):點「串接新版金流 API」的 ⋯ → 移到…
export const SubtaskMoveDialogOpen: Story = {
  name: '任務與子任務 × 搬移:「移到…」開啟狀態',
  tags: ['test-only'],
  render: () => <SprintTaskMoveDemo />,
  play: async ({ canvasElement }) => {
    const menu = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[role="row"][data-sortable-row-id="SHOP-103"] [data-row-move-menu]')
      expect(el).not.toBeNull()
      return el!
    })
    await userEvent.click(menu)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('menuitem', { name: '移到…' }))
    await body.findByRole('dialog')
  },
}

// 量測頁(data-table-invariants T9):樹狀搬移在虛擬捲動 + 釘選欄的表上 —— 下游把「虛擬捲動與左右釘選欄」列為要件
// (consumer-feedback 2026-11-29 workspace 巢狀列拖曳);60 列全部展開、表格高度上限 400(虛擬捲動)、編號欄釘在左邊、狀態欄釘在右邊
export const SubtaskMoveVirtualPinned: Story = {
  name: '任務與子任務 × 搬移:虛擬捲動 + 釘選欄(量測頁)',
  tags: ['test-only'],
  render: () => <SprintTaskMoveDemo long />,
}

// ── 樹狀表 + 可開啟的標題欄(BL-258;下游 workspace 2026-12-05 回報「連結鋪滿整格的點擊區可能疊在展開箭頭上」)──
// 第一欄同時有展開箭頭(Nested rows)與開詳情的延伸點擊範圍(data-table.spec.md「格的主要動作:整格是點擊範圍」):點箭頭只展開 / 收合、不開詳情,
// 點標題與格裡其他空白照樣開詳情。scripts/gates/browser/data-table-link-cell-invariant.mjs L14 量這一則。
/** 這一筆詳情的站內網址(示意路徑,同上方「可開啟的文字欄」量測頁):有網址 = 標題是真連結 */
const sprintTaskHref = (row: SprintTask) => `/ops/tasks/${row.id}`
function TreeTitleProbeTable({ probe, onRowOpen, withHref = false, spreadsheet = false }: { probe: string; onRowOpen: (row: SprintTask) => void; withHref?: boolean; spreadsheet?: boolean }) {
  const [tasks, setTasks] = React.useState(SPRINT_TASKS)
  const [expanded, setExpanded] = React.useState<ExpandedState>({})
  const columns = React.useMemo(() => [
    sprintTaskColumn.accessor('title', { header: '任務', meta: { type: 'title', onRowOpen, getRowHref: withHref ? sprintTaskHref : undefined, editable: true, width: 320 } }),
    sprintTaskColumn.accessor('assignee', { header: '負責人', meta: { type: 'string', width: 140 } }),
  ], [onRowOpen, withHref])
  const commit = (rowId: string, colId: string, value: unknown) => {
    const patch = (items: SprintTask[]): SprintTask[] => items.map((t) => (t.id === rowId ? { ...t, [colId]: value } : t.children ? { ...t, children: patch(t.children) } : t))
    setTasks((prev) => patch(prev))
  }
  return (
    <div data-probe={probe}>
      <DataTable
        columns={columns}
        data={tasks}
        maxHeight="none"
        inlineEdit
        experimentalSpreadsheetOverlay={spreadsheet || undefined}
        spreadsheetMode={spreadsheet || undefined}
        experimentalActiveEditorController={spreadsheet || undefined}
        getRowId={(row) => row.id}
        onCellCommit={commit}
        tableOptions={{
          getSubRows: (row: SprintTask) => row.children,
          getRowCanExpand: (row) => Boolean(row.original.children?.length),
          state: { expanded },
          onExpandedChange: setExpanded,
        }}
      />
    </div>
  )
}
/** 三張:一般模式標題是按鈕(只給 onRowOpen)、一般模式標題是真連結(再給網址)、試算表模式;開了哪一筆寫在 data-title-open-log */
function TreeTitleProbeTables() {
  const [log, setLog] = React.useState<string[]>([])
  const onRowOpen = React.useCallback((row: SprintTask) => setLog((prev) => [...prev, row.id]), [])
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]" style={{ maxWidth: 720 }}>
      <output data-title-open-log={log.join(',')}>{log.join(',')}</output>
      <TreeTitleProbeTable probe="button" onRowOpen={onRowOpen} />
      <TreeTitleProbeTable probe="link" onRowOpen={onRowOpen} withHref />
      <TreeTitleProbeTable probe="sheet" onRowOpen={onRowOpen} withHref spreadsheet />
    </div>
  )
}

export const TreeOpenableTitleProbe: Story = {
  name: '樹狀表 + 可開啟的標題欄:量測頁',
  tags: ['test-only'],
  render: () => <TreeTitleProbeTables />,
}

/* ── 虛擬捲動（大量資料）── 測試專用:1 萬筆,給捲動效能與虛擬捲動的檢查量。讀者看「容器高度」。 */
export const VirtualScroll: Story = {
  name: '大量資料',
  tags: ['test-only'],
  render: () => {
    const largeData = React.useMemo(() => generateLargeData(10000), [])
    return (
      <DataTable
        columns={columnsWithPrice}
        data={largeData}
        maxHeight={500}
        overscan={10}
      />
    )
  },
}

/* ── L2 Selection — DataTable + BulkActionBar inline composition(canonical) ──
   保留 toolbar 功能(filter / sort / search 在選取期間仍可用)— ref 圖的 additive 派

   排版設計準則(本 showcase):
   - Toolbar:左 search input / 右 ops 群(action-bar.spec.md 七「搜尋框」;世界級出處在該檔,這裡不重抄)
   - 各 chrome 元件 self-pad px-loose;table mx-loose 對齊 chrome 內容左右邊界
   - bordered=true(maxHeight="100%" 為垂直滾動 trigger,per spec)
   - Alert variant="neutral"(資訊性 hint,非 info hue) */
// Issue 3(2026-05-10):VisibilityRow inline helper retired — 移到
// `<DataTableColumnVisibilityPanel>` primitive 內部(SSOT)。
/** 商品後台(選取 + 批次操作)與 Roadmap 兩則展示的產品預設欄位 = 全部顯示(寫法同 visibility:沒寫 = 顯示)。
 *  隱藏任何一欄、或拖過欄位順序後,欄位顯示面板的標題列出現「恢復預設」,按下回到全部顯示、順序回到欄位定義的順序
 *  (沒傳 defaultColumnOrder = columns 順序;2026-11-15 前靠 `resettable`、只還原顯示)。 */
const PRODUCT_DEFAULT_ALL_VISIBLE: Record<string, boolean> = {}

/** 「選取 + 批次操作」的整份商品:第一頁是 sampleData,其餘 5,364 筆在別頁(編號接著排) */
const createProductDataset = (): Product[] => [
  ...sampleData,
  ...generateLargeData(5364).map((p, i) => ({ ...p, sku: `PRD-${String(i + sampleData.length + 1).padStart(3, '0')}` })),
]

/** 最大的編號再加一:移除過再新增也不會撞號 */
const nextProductSku = (rows: Product[]) => `PRD-${String(rows.reduce((max, r) => Math.max(max, Number(r.sku.slice(4))), 0) + 1).padStart(3, '0')}`

/** Esc 清除選取:浮層、格編輯、表格自己已經用掉這一下(defaultPrevented)就略過,一下只收一層 */
const clearOnEscape = (active: boolean, clear: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !active) return
  e.preventDefault()
  clear()
}

/** SKU 在「欄位顯示」面板鎖著(lockedIds),⌄ 選單也不列「隱藏欄位」:兩處都收不起來 */
const TOOLBAR_COLUMNS = baseColumns.map((column) => ((column as { accessorKey?: string }).accessorKey === 'sku' ? { ...column, enableHiding: false } : column))

export const WithBulkActions: Story = {
  name: '選取 + 批次操作',
  parameters: {
    layout: 'fullscreen',
    docs: { description: { story: '勾選任一列，下方就會出現批次操作。選取期間仍可搜尋、篩選和排序。全選這一頁後，還能選取其他頁的商品。' } },
  },
  render: () => {
    const [selection, setSelection] = React.useState<DataTableSelection>({ mode: 'include', ids: [] })
    const [search, setSearch] = React.useState('')
    const [columnVisibility, setColumnVisibility] = React.useState<Record<string, boolean>>({})
    // Issue 3(2026-05-10):columnSearch 移到 `<DataTableColumnVisibilityPanel>` 內 own,
    // story 不再 hold;columnOrder 仍 hold(table 跟 panel 共用同 state)。
    const [columnOrder, setColumnOrder] = React.useState<string[]>(() =>
      baseColumns.map((c) => (c as any).accessorKey ?? (c as any).id)
    )
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [filterTree, setFilterTree] = React.useState<FilterTree>(() => createEmptyFilterTree('flat'))
    // 表頭 ⌄「依此欄篩選…」挑的欄位:叫篩選面板打開並先填好,面板用掉就清掉。面板開著沒由 ToolbarPanelItem 自己記,開關面板不重畫表格
    // (從表頭打開、或篩選面板第一次打開會先補一列空條件,這兩種照舊重算)
    const [filterPrefilledId, setFilterPrefilledId] = React.useState<string | undefined>(undefined)
    // 整份商品:表格只顯示一頁,搜尋與篩選走整份,所以「全部」的筆數跟著變(data-table.spec.md「Selection × filter / sort 互動」)。
    // 「新增商品」「移除」真的會改資料
    const [products, setProducts] = React.useState<Product[]>(createProductDataset)
    const [creating, setCreating] = React.useState(false)
    const [removing, setRemoving] = React.useState(false)
    const matching = React.useMemo(() => {
      const keyword = search.trim().toLowerCase()
      const filtering = isFilterTreeActive(filterTree)
      return products.filter((p) =>
        (p.name.toLowerCase().includes(keyword) || p.sku.toLowerCase().includes(keyword)) &&
        (!filtering || evaluateTree(filterTree, p, baseColumns)))
    }, [search, filterTree, products])
    const pageRows = React.useMemo(() => matching.slice(0, sampleData.length), [matching])
    const total = matching.length
    const missing = noMatch('商品', search, isFilterTreeActive(filterTree))
    // 反向選取(inverted)showcase:這一頁全選了、其他頁還有 → 「點此選取全部」;
    // all 模式 → 「已選取全部(排除 K 個)」。被篩掉的 excluded 不扣,回到原本的條件時仍排除。
    const isAll = selection.mode === 'all'
    const excludedCount = isAll ? matching.filter((p) => selection.excluded.includes(p.sku)).length : 0
    const visibleIds = pageRows.map((p) => p.sku)
    const selectedCount = isAll ? total - excludedCount : selection.ids.length
    const visibleSelectedIds = isAll
      ? visibleIds.filter((id) => !selection.excluded.includes(id))
      : selection.ids.filter((id) => visibleIds.includes(id))
    const allVisibleSelected = pageRows.length > 0 && visibleSelectedIds.length === pageRows.length
    const clearSelection = () => setSelection({ mode: 'include', ids: [] })
    const showHint = isAll || (allVisibleSelected && total > pageRows.length)

    return (
      // 撐滿 parent(layout=fullscreen);
      // toolbar 自帶 py = toolbar→table 間距(無父 gap);table→底部 chrome group = loose(footer 呼吸 canonical)
      <div className="flex flex-col w-full h-screen bg-canvas">
        {/* Toolbar — 左 search / 右 ops(action-bar.spec.md 七「搜尋框」);幾何住在 stories-helpers/scene/data-toolbar.tsx(搜尋框唯一可壓縮、下限 160px、上限 320px;2026-09-16 / 2026-11-26)*/}
        <DataToolbar
          search={
            <Input
              size="sm"
              placeholder="搜尋商品 / SKU"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              startIcon={Search}
            />
          }
        >
          {/* 操作群 = Toolbar(patterns/action-bar/toolbar.tsx;BL-633):整條一個 Tab 停點、← → / Home / End 在裡面走
              (ds-canonical/references/keyboard-model-canonical.md「工具列:整條一站 + ← →」),末端「⋯」= ToolbarOverflowMenu。
              空間不夠時搜尋框先縮到下限,再依 priority 把欄位顯示 → 排序 → 篩選收進「⋯」;主按鈕不包 ToolbarItem、保留字、一直都在
              (action-bar.spec.md 第七節「末端溢出的操作列」)。 */}
          <Toolbar aria-label="商品操作">
            {/* L3 Filter:global panel(flat conditions MVP)
                pressed prop:套用條件後 trigger 維持 active 視覺(toggle pressed,Button 設計準則) */}
            <ToolbarPanelItem priority={3} icon={Filter} label="篩選" active={isFilterTreeActive(filterTree)} openFor={filterPrefilledId} width="hug">
              <DataTableFilterPanel
                columns={baseColumns}
                value={filterTree}
                onChange={setFilterTree}
                prefilledColumnId={filterPrefilledId}
                onPrefillConsumed={() => setFilterPrefilledId(undefined)}
              />
            </ToolbarPanelItem>
            {/* L3 Sort:global panel(多欄條件)
                pressed prop:套用條件後 trigger 維持 active 視覺 */}
            <ToolbarPanelItem priority={2} icon={ArrowUpDown} label="排序" active={sorting.length > 0} width="hug">
              {/* 這個後台沒有存預設排序 → 不傳 defaultSorting(標題列不出現「恢復預設」);「清除全部」在加排序那一排最右(clearable 預設開) */}
              <DataTableSortManager
                columns={baseColumns}
                sorting={sorting}
                onSortingChange={setSorting}
              />
            </ToolbarPanelItem>
            {/* L3 column visibility:Popover panel
                標題 / search input / column list with Checkbox / Show all */}
            <ToolbarPanelItem priority={1} icon={Eye} label="欄位顯示">
              {/* Issue 3(2026-05-10):從 inline 149-line panel 改用 SSOT primitive
                  `<DataTableColumnVisibilityPanel>`(搜尋 + DnD reorder 是固定零件、恆在;恢復預設給 defaultVisibility 才有;
                  columnOrder / onColumnOrderChange 必填)。SKU 永遠鎖在第一位 = `lockedIds=['sku']`。 */}
              <DataTableColumnVisibilityPanel
                columns={baseColumns.map((c) => ({
                  id: ((c as any).accessorKey ?? (c as any).id) as string,
                  label: typeof (c as any).header === 'string' ? (c as any).header : ((c as any).accessorKey ?? (c as any).id),
                }))}
                visibility={columnVisibility}
                onVisibilityChange={setColumnVisibility}
                columnOrder={columnOrder}
                onColumnOrderChange={setColumnOrder}
                lockedIds={['sku']}
                defaultVisibility={PRODUCT_DEFAULT_ALL_VISIBLE}
              />
            </ToolbarPanelItem>
            <Button variant="primary" size="sm" startIcon={Plus} onClick={() => setCreating(true)}>新增商品</Button>
            <ToolbarOverflowMenu>
              <ToolbarExportItem exportCount={total} />
            </ToolbarOverflowMenu>
          </Toolbar>
        </DataToolbar>

        {/* DataTable — bordered=true(height 約束 = 垂直滾動 trigger,per spec line 150)
            mx-loose:水平 padding(規則 1)
            mb-loose:fw → 容器底 / viewport 底 / 底部 chrome 都是 loose(規則 4)— 永遠保留底部呼吸,不貼邊 */}
        {/* 表格與批次操作列的共同外層:焦點在批次操作列上按 Esc 由這裡清除選取(bulk-action-bar.spec.md「a11y 預設」) */}
        <div className="flex flex-1 min-h-0 flex-col" onKeyDown={clearOnEscape(selectedCount > 0, clearSelection)}>
        <div className="flex-1 min-h-0 mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
          <DataTable
            columns={TOOLBAR_COLUMNS}
            data={pageRows}
            maxHeight="100%"
            emptyState={missing.emptyState}
            selectable
            selection={selection}
            onSelectionChange={setSelection}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={setColumnVisibility}
            getRowId={(row) => row.sku}
            onColumnFilterTrigger={setFilterPrefilledId}
            tableOptions={{
              // 沒有生效條件時不交篩選狀態:表格引擎看到有值,每次資料變動都跑一輪篩選(每一列都過、結果相同)
              state: { sorting, globalFilter: isFilterTreeActive(filterTree) ? filterTree : undefined, columnOrder },
              onColumnOrderChange: (updater) => {
                setColumnOrder(typeof updater === 'function' ? updater(columnOrder) : updater)
              },
              onSortingChange: (updater) => {
                setSorting(typeof updater === 'function' ? updater(sorting) : updater)
              },
              onGlobalFilterChange: setFilterTree,
              globalFilterFn: (row, _columnId, t: FilterTree) => evaluateTree(t, row.original, baseColumns),
            }}
          />
          <span role="status" className="sr-only">{total === 0 ? missing.title : ''}</span>
        </div>

        {/* 底部 chrome group(撤回前一版 absolute overlay,2026-05-04 user 抓 BulkActionBar 沒底色 + 蓋表底列 regression):
            回 flex flow 自然推 table。Q7 mount-time growth 真因 = virtualizer estimateRowHeight ≠ token,已在 DataTable 內修(estimate size-aware) */}
        <div className="flex flex-col">
          {showHint && (
            // 擴選提示列:寫法只住 bulk-action-bar.spec.md「擴選提示列」(灰底 neutral + 前綴 StatusInfoIcon + 句中連結 Button variant="link" inline;
            // user 2026-12-10「提示改成灰底加句中連結，然後提示要有前綴 info icon」),BulkActionBar 範例同一種寫法;閘 scripts/gates/static/bulk-select-hint-invariant.mjs
            <Alert
              variant="neutral"
              icon={StatusInfoIcon}
              placement="fixed"
              dismissible={false}
              title={
                // 兩種狀態共用同一顆連結(換字、不換顆):按「點此選取全部」後焦點留在它身上
                <>
                  {isAll
                    ? <>已選取全部 {total.toLocaleString('zh-TW')} 個項目{excludedCount > 0 ? `(排除 ${excludedCount} 個)` : ''}。</>
                    : <>已選取本頁全部 {selectedCount} 個。</>}{' '}
                  <Button variant="link" inline onClick={() => setSelection(isAll ? { mode: 'include', ids: [] } : { mode: 'all', excluded: [] })}>
                    {isAll ? '清除選取項目' : <>點此選取全部 {total.toLocaleString('zh-TW')} 個項目</>}
                  </Button>
                </>
              }
            />
          )}
          <BulkActionBar
            selection={visibleSelectedIds}
            totalSelected={selectedCount}
            onClearSelection={clearSelection}
            actions={
              <>
                {/* BulkActionBar 本身與這兩顆鈕的長相不動(user 2026-10-21「bulkactionbar原本就是正確正常的，你他媽不要給我改壞喔」);只接上反應:
                    下載 = 跳通知並清除選取;移除 = 先確認,確認後拿掉那幾列、清除選取 */}
                <Button variant="tertiary" size="md" startIcon={Download} onClick={() => {
                  toast({ title: `已開始下載 ${selectedCount.toLocaleString('zh-TW')} 個商品的資料` })
                  setSelection({ mode: 'include', ids: [] })
                }}>下載</Button>
                <Button variant="tertiary" size="md" startIcon={Trash2} onClick={() => setRemoving(true)}>移除</Button>
              </>
            }
          />
        </div>
        </div>
        <Toaster />
        <NameFormDialog
          open={creating}
          onOpenChange={setCreating}
          title="新增商品"
          label="商品名稱"
          placeholder="例:無線藍牙耳機"
          submitLabel="新增"
          onSubmit={(name) => {
            setProducts((ps) => [{ ...sampleData[0], sku: nextProductSku(ps), name }, ...ps])
            toast({ variant: 'success', title: '已新增商品' })
          }}
        />
        <ConfirmDeleteDialog
          open={removing}
          onOpenChange={setRemoving}
          title={`移除 ${selectedCount.toLocaleString('zh-TW')} 個商品?`}
          confirmLabel="移除"
          onConfirm={() => {
            const ids = new Set(isAll ? matching.map((p) => p.sku).filter((id) => !selection.excluded.includes(id)) : selection.ids)
            setProducts((ps) => ps.filter((p) => !ids.has(p.sku)))
            setSelection({ mode: 'include', ids: [] })
            toast({ variant: 'success', title: `已移除 ${ids.size.toLocaleString('zh-TW')} 個商品` })
          }}
        />
      </div>
    )
  },
}

/** 量「總數跟著搜尋與篩選」「Esc 清除選取」「⋯ 選單有全部操作」;讀者看上面那一則與「列操作」。 */
export const WithBulkActionsContract: Story = {
  ...WithBulkActions,
  name: '選取 + 批次操作:總數與清除',
  tags: ['test-only'],
  parameters: { ...WithBulkActions.parameters, demoFocus: 'keep' }, // play 用鍵盤:焦點留在原地(story-rules.md「示範時的焦點」)
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const headerCheckbox = () => canvas.getAllByRole('checkbox')[0]
    const bar = () => canvas.queryByRole('group', { name: '批次操作' }) ?? canvas.queryByRole('toolbar', { name: '批次操作' })
    await userEvent.click(headerCheckbox())
    await userEvent.click(await canvas.findByRole('button', { name: '點此選取全部 5,370 個項目' }))
    await expect(bar()).toHaveTextContent('5,370')
    // 擴選後再搜尋:總數 = 符合搜尋的筆數,不再停在 5,370
    await userEvent.type(canvas.getByPlaceholderText('搜尋商品 / SKU'), 'PRD-00')
    await waitFor(() => expect(canvas.getByText(/已選取全部 9 個項目/)).toBeVisible())
    await expect(bar()).toHaveTextContent('9')
    // 焦點在批次操作列上按 Esc → 清除選取
    canvas.getByRole('button', { name: '清除選取' }).focus()
    // 一下只收一層:按鈕的提示開著時先收提示,所以按到收掉為止
    await waitFor(async () => {
      await userEvent.keyboard('{Escape}')
      await expect(bar()).toBeNull()
    })
  },
}

function ProductSelection({ mode }: { mode: 'single' | 'multi' }) {
  const [selection, setSelection] = React.useState<DataTableSelection>({ mode: 'include', ids: [] })
  const data = React.useMemo(() => mode === 'single' ? sampleData : generateLargeData(15), [mode])
  return (
    <ExampleGroup className="max-w-4xl">
      <DocText>
        {mode === 'single' ? '點另一列的單選鈕，原先的選取會自動取消。' : (
          <>
            勾選第一列，按住 <kbd>Shift</kbd> 勾選第五列，或移到第五列勾選框後按 <kbd>Shift</kbd> 加空白鍵，即可選取前五列。按 <kbd>Ctrl+A</kbd> 或 <kbd>⌘A</kbd> 全選，按 <kbd>Esc</kbd> 清除選取。
          </>
        )}
      </DocText>
      <DataTable
        columns={baseColumns}
        data={data}
        maxHeight={mode === 'single' ? 'none' : 400}
        selectable={mode}
        selection={selection}
        onSelectionChange={setSelection}
        getRowId={(row) => row.sku}
      />
    </ExampleGroup>
  )
}

// 讀者看的在「單選、多選與不可選取的列」;這一則 15 列(有高度上限)給 data-table-invariants 與虛擬游標的檢查量。
export const SelectionKeyboardAndShift: StoryObj<{ selectable: 'single' | 'multi' }> = {
  name: '單選、範圍選取與鍵盤',
  tags: ['test-only'],
  args: { selectable: 'multi' },
  argTypes: { selectable: { options: ['single', 'multi'], control: 'inline-radio' } },
  parameters: { controls: { include: ['selectable'] } },
  render: ({ selectable }) => <ProductSelection key={selectable} mode={selectable} />,
}

/* ── L2 Selection — 多選但不給全選(showSelectAll,2026-12-11 BL-408)──
   簽核清單:費用報銷 / 採購 / 差旅的核准流程不同,產品規則 = 選了類別才給全選,免得一鍵把不同流程的單據勾進同一批。
   閘 scripts/gates/browser/data-table-invariants.mjs I59 讀這則(「全部」時表頭沒有勾選框、Cmd/Ctrl+A 不全選;選了類別之後兩者都回來)。 */
type ApprovalRequest = { id: string; category: '費用報銷' | '採購' | '差旅'; subject: string; applicant: string; amount: number }
const APPROVAL_REQUESTS: ApprovalRequest[] = [
  { id: 'EXP-2041', category: '費用報銷', subject: '拜訪桃園客戶計程車資', applicant: '林怡君', amount: 860 },
  { id: 'PO-1187', category: '採購', subject: '設計組 27 吋螢幕 × 2', applicant: '陳建宏', amount: 23800 },
  { id: 'TRV-0352', category: '差旅', subject: '東京展會 3 天住宿與機票', applicant: '王雅婷', amount: 48600 },
  { id: 'EXP-2043', category: '費用報銷', subject: '季度團隊聚餐', applicant: '張志明', amount: 5400 },
  { id: 'PO-1190', category: '採購', subject: 'Figma 年訂閱(10 席)', applicant: '黃詩涵', amount: 54000 },
  { id: 'EXP-2047', category: '費用報銷', subject: '客戶簡報印刷', applicant: '李宗翰', amount: 1250 },
  { id: 'TRV-0355', category: '差旅', subject: '高雄門市巡店高鐵來回', applicant: '吳佩珊', amount: 2980 },
]
const approvalCol = createDataTableColumnHelper<ApprovalRequest>()
const approvalColumns = [
  approvalCol.accessor('id', { header: '單號', meta: { type: 'string', width: 110 } }),
  approvalCol.accessor('category', { header: '類別', meta: { type: 'select', width: 110 } }),
  approvalCol.accessor('subject', { header: '事由', meta: { type: 'string', width: 260 } }),
  approvalCol.accessor('applicant', { header: '申請人', meta: { type: 'string', width: 120 } }),
  approvalCol.accessor('amount', { header: '金額', meta: { type: 'currency', prefix: 'NT$', width: 130 } }),
]
const APPROVAL_CATEGORIES = ['費用報銷', '採購', '差旅'] as const

export const SelectionWithoutSelectAll: Story = {
  name: '多選但不給全選',
  render: () => {
    const [category, setCategory] = React.useState<string>('all')
    const [selection, setSelection] = React.useState<DataTableSelection>({ mode: 'include', ids: [] })
    const rows = category === 'all' ? APPROVAL_REQUESTS : APPROVAL_REQUESTS.filter((r) => r.category === category)
    return (
      <ExampleGroup className="max-w-4xl">
        <DocText>
          不同類別的單據有不同簽核流程。選「全部」時，可逐列勾選或按住 <kbd>Shift</kbd> 選一段。先選定類別，才能用表頭或快捷鍵全選。
        </DocText>
        <SegmentedControl
          size="sm"
          aria-label="單據類別"
          value={category}
          onValueChange={(v) => {
            if (!v) return
            setCategory(v)
            setSelection({ mode: 'include', ids: [] })
          }}
        >
          <SegmentedControlItem value="all">全部</SegmentedControlItem>
          {APPROVAL_CATEGORIES.map((c) => <SegmentedControlItem key={c} value={c}>{c}</SegmentedControlItem>)}
        </SegmentedControl>
        <DataTable
          columns={approvalColumns}
          data={rows}
          maxHeight="none"
          selectable
          showSelectAll={category !== 'all'}
          selection={selection}
          onSelectionChange={setSelection}
          getRowId={(row) => row.id}
        />
      </ExampleGroup>
    )
  },
}

/* ── L2 Selection — 單選、多選(範圍、鍵盤)與不可選取的列 ── */
function StockSelection({ mode }: { mode: 'single' | 'multi' }) {
  const [selection, setSelection] = React.useState<DataTableSelection>({ mode: 'include', ids: [] })
  return (
    <ExampleGroup className="max-w-4xl">
      <DocText>
        {mode === 'single' ? '點另一列的單選鈕，原先的選取會自動取消。缺貨商品（Out of stock）無法選取。' : (
          <>
            勾選第一列，按住 <kbd>Shift</kbd> 勾選最後一列，或移到最後一列的勾選框後按 <kbd>Shift</kbd> 加空白鍵，即可選取中間整段。按 <kbd>Ctrl+A</kbd> 或 <kbd>⌘A</kbd> 全選，按 <kbd>Esc</kbd> 清除選取。缺貨商品（Out of stock）無法選取，範圍選取和全選都會略過。
          </>
        )}
      </DocText>
      <DataTable
        columns={baseColumns}
        data={sampleData}
        maxHeight="none"
        selectable={mode}
        selection={selection}
        onSelectionChange={setSelection}
        getRowId={(row) => row.sku}
        isRowSelectable={(row) => row.stock !== 'Out of stock'}
      />
    </ExampleGroup>
  )
}

export const SelectionDisabledRows: StoryObj<{ selectable: 'single' | 'multi' }> = {
  name: '單選、多選與不可選取的列',
  args: { selectable: 'multi' },
  argTypes: { selectable: { options: ['single', 'multi'], control: 'inline-radio' } },
  parameters: { controls: { include: ['selectable'] } },
  render: ({ selectable }) => <StockSelection key={selectable} mode={selectable} />,
}

/* ────────────────────────────────────────────────────────────────────────────
   進階篩選(Filter Panel)— 2026-05-04 從 data-table-filter-panel.stories.tsx
   inline 過來,sidebar 收斂於 DataTable/展示 同一層(Q1 設計準則)
   ──────────────────────────────────────────────────────────────────────────── */

const FILTER_COLUMNS = [
  col.accessor('sku',      { header: 'SKU',      meta: { type: 'string', filterable: true } }),
  col.accessor('name',     { header: '名稱',     meta: { type: 'string', filterable: true } }),
  col.accessor('category', { header: '類別',     meta: {
    type: 'select', filterable: true,
    options: [
      { value: 'Electronics', label: 'Electronics' },
      { value: 'Furniture', label: 'Furniture' },
      { value: 'Food', label: 'Food' },
      { value: 'Lifestyle', label: 'Lifestyle' },
    ],
  }}),
  col.accessor('stock',     { header: '庫存',     meta: { type: 'select', filterable: true,
    options: [
      { value: 'In stock', label: 'In stock' },
      { value: 'Low stock', label: 'Low stock' },
      { value: 'Out of stock', label: 'Out of stock' },
    ],
  }}),
  // 2026-05-07 v15.3:加 seller(person column)demo,讓 user 在 FilterPanel demo 中
  // 看見 PeoplePicker filter UI 真實渲染(否則 picker render 但 people pool=undefined → 選項空)。
  col.accessor('seller',    { header: '負責人',   meta: { type: 'person', filterable: true, people: SELLERS } }),
  col.accessor('updatedAt', { header: '更新時間', meta: { type: 'date', filterable: true, includeTime: true } }),
] as const

const FILTER_COLUMNS_ENGLISH = [
  col.accessor('name', { header: 'Name', meta: { type: 'string', filterable: true } }),
  col.accessor('category', { header: 'Category', meta: {
    type: 'select',
    filterable: true,
    options: [
      { value: 'Electronics', label: 'Electronics' },
      { value: 'Furniture', label: 'Furniture' },
    ],
  } }),
  col.accessor('seller', { header: 'Owner', meta: {
    type: 'person',
    filterable: true,
    people: SELLERS,
  } }),
  col.accessor('updatedAt', { header: 'Updated at', meta: { type: 'date', filterable: true } }),
] as const

const FILTER_CHILD_PICKER_COLUMNS = [
  col.accessor('category', { header: 'Category', meta: {
    type: 'select',
    filterable: true,
    options: [],
  } }),
  col.accessor('seller', { header: 'Owner', meta: {
    type: 'person',
    filterable: true,
    people: [],
  } }),
] as const

const FILTER_PANEL_ENGLISH_LABELS: Partial<DataTableFilterPanelLabels> = {
  title: 'Filters',
  resetToDefault: 'Reset to default',
  resetToDefaultDone: 'Default filters restored',
  clearAll: 'Clear all',
  clearAllDone: 'All filters cleared',
  close: 'Close',
  where: 'Where',
  and: 'And',
  or: 'Or',
  conjunctionAriaLabel: 'Conjunction for this group',
  fieldPlaceholder: 'Choose field',
  fieldAriaLabel: 'Filter field',
  operatorPlaceholder: 'Operator',
  operatorAriaLabel: 'Filter operator',
  valuePlaceholder: 'Enter value…',
  numberPlaceholder: 'Enter number…',
  relativeDatePlaceholder: 'Choose relative date',
  singleSelectPlaceholder: 'Choose value',
  multiSelectPlaceholder: 'Choose values…',
  multiSelectEmptyText: 'No matching values',
  peoplePlaceholder: 'Choose people',
  peopleSearchPlaceholder: 'Search people…',
  peopleSearchAriaLabel: 'Search filter people',
  peopleEmptyText: 'No matching people',
  filterValueAriaLabel: (columnLabel) => columnLabel ? `${columnLabel} filter value` : 'Filter value',
  deleteCondition: 'Delete condition',
  addFilter: 'Add filter',
  addGroup: 'Add filter group',
  addNestedFilter: 'Add nested filter',
  removeEmptyGroup: 'Remove empty group',
  operatorLabels: {
    contains: 'contains',
    does_not_contain: 'does not contain',
    is: 'is',
    is_not: 'is not',
    starts_with: 'starts with',
    ends_with: 'ends with',
    equals: 'equals',
    not_equals: 'does not equal',
    gt: 'is greater than',
    gte: 'is greater than or equal to',
    lt: 'is less than',
    lte: 'is less than or equal to',
    is_before: 'is before',
    is_after: 'is after',
    is_on_or_before: 'is on or before',
    is_on_or_after: 'is on or after',
    is_between: 'is between',
    is_relative: 'is relative',
    has_any_of: 'has any of',
    has_all_of: 'has all of',
    has_none_of: 'has none of',
    is_set: 'is set',
    is_not_set: 'is not set',
    is_true: 'is checked',
    is_false: 'is not checked',
  },
  relativeDateGroupLabels: {
    past: 'Past',
    current: 'Current',
    future: 'Future',
  },
  relativeDateOptionLabels: {
    past_30_days: 'Past 30 days',
    past_7_days: 'Past 7 days',
    last_month: 'Last month',
    last_week: 'Last week',
    yesterday: 'Yesterday',
    today: 'Today',
    this_week: 'This week',
    this_month: 'This month',
    tomorrow: 'Tomorrow',
    next_week: 'Next week',
    next_month: 'Next month',
    next_7_days: 'Next 7 days',
    next_30_days: 'Next 30 days',
  },
}

/* ── 進階篩選 — 空狀態 ── */
// 真的浮層,跟產品工具列的「篩選」同一種接法:× 與 Esc 關得掉。單獨開這一則時先打開(畫面比對與量測閘看的是面板),
// 文件頁按了才開(同頁好幾個一起打開會搶焦點、互相關掉;同 sortable-list.stories.tsx)。
// 下面三則「各種狀態」把面板攤開來並排比較,只放 `<Popover>` 根、不開浮層:× 恆渲染、關閉走 PopoverClose,要有 Popover 才能渲染
// (data-table-filter-panel.tsx)。那三頁第一行告訴讀者 × 不會關;放行與理由登記在 overlay-story-contract-invariant.mjs S17。
// 2026-11-10 前這幾格沒傳 onClose 就沒有 ×,跟產品裡的面板長相不同(n7 第七節 3、M23(f))。
// 讀者從「選取 + 批次操作」工具列的「篩選」打開就是這個狀態;這一則給標題列與左緣的檢查量。
export const FilterPanelEmpty: Story = {
  name: '進階篩選 — 空狀態',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '按「篩選」打開面板。還沒設條件時，面板先列出一列空白條件。' } } },
  render: (_args, { viewMode }) => {
    const [value, setValue] = React.useState<FilterTree>(() => createEmptyFilterTree('flat'))
    return (
      <Popover defaultOpen={viewMode !== 'docs'}>
        <PopoverTrigger asChild>
          <Button variant="tertiary" startIcon={Filter}>篩選</Button>
        </PopoverTrigger>
        <PopoverContent align="start" width="hug" className="p-0">
          <DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={value} onChange={setValue} />
        </PopoverContent>
      </Popover>
    )
  },
}

/* ── 進階篩選 — 各種狀態(2026-09-06 由五支合併,內容一字未改)──
 *
 * 合併理由(user 2026-09-06):七支 story 讓同一個面板有七個入口,讀的人得逐一點開才知道差別。
 * 逐支讀完後確認**沒有任何一支是重複的** —— 平鋪 / 巢狀 / 相對時間 / 已改動 / 長標籤各自展示
 * 不同的東西,所以這是「合併入口」不是「刪內容」:五種情境原封不動搬進同一支,各自帶標題。
 * 「空狀態」與「標籤與條件上限」維持獨立(前者是唯一的無條件態;後者是帶互動測試的自動化夾具,2026-10-21 起標 test-only、不給讀者看)。
 * 各情境的標題 + 說明走本檔的 `Section`(檔頭「範例區段」,寬度上限由這裡傳 FILTER_SECTION_WIDTH)。
 */
export const FilterPanelStates: Story = {
  name: '進階篩選 — 各種狀態',
  render: () => {

    const [flat, setFlat] = React.useState<FilterTree>(() => ({
      mode: 'flat', conjunction: 'and',
      children: [
        { kind: 'cond', id: 'c1', field: 'name',     op: 'contains', value: 'phone' },
        { kind: 'cond', id: 'c2', field: 'category', op: 'is',       value: ['Electronics'] },
        { kind: 'cond', id: 'c3', field: 'stock',    op: 'is',       value: ['In stock'] },
      ],
    }))

    const [nested, setNested] = React.useState<FilterTree>(() => ({
      mode: 'nested', conjunction: 'or',
      children: [
        {
          kind: 'group', id: 'g1', conjunction: 'and',
          children: [
            { kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Electronics'] },
            { kind: 'cond', id: 'c2', field: 'stock',    op: 'is', value: ['In stock'] },
          ],
        },
        {
          kind: 'group', id: 'g2', conjunction: 'and',
          children: [
            { kind: 'cond', id: 'c3', field: 'category', op: 'is', value: ['Furniture'] },
            { kind: 'cond', id: 'c4', field: 'stock',    op: 'is', value: ['Low stock'] },
          ],
        },
      ],
    }))

    const [relative, setRelative] = React.useState<FilterTree>(() => ({
      mode: 'flat', conjunction: 'and',
      children: [
        { kind: 'cond', id: 'c1', field: 'updatedAt', op: 'is_relative', value: 'past_7_days' },
      ],
    }))

    const modifiedInitial: FilterTree = {
      mode: 'flat', conjunction: 'and',
      children: [{ kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Electronics'] }],
    }
    const [modified, setModified] = React.useState<FilterTree>({
      mode: 'flat', conjunction: 'and',
      children: [{ kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Furniture'] }],
    })

    // 製造業 ERP 的產品分類名稱普遍很長 — 示範多選後 Combobox tag 溢出時的 +N 摘要收斂
    const longLabelColumns = [
      col.accessor('category', {
        header: '類別',
        meta: { type: 'select', filterable: true, options: [
          { value: 'Heavy Industrial Manufacturing Equipment', label: 'Heavy Industrial Manufacturing Equipment' },
          { value: 'Premium Consumer Electronics & Accessories', label: 'Premium Consumer Electronics & Accessories' },
          { value: 'Sustainable Organic Food & Beverage Products', label: 'Sustainable Organic Food & Beverage Products' },
          { value: 'Lifestyle Home & Garden Decoration', label: 'Lifestyle Home & Garden Decoration' },
        ] },
      }),
    ]
    const [longLabel, setLongLabel] = React.useState<FilterTree>(() => ({
      mode: 'flat', conjunction: 'and',
      children: [
        { kind: 'cond', id: 'c1', field: 'category', op: 'is', value: [
          'Heavy Industrial Manufacturing Equipment',
          'Premium Consumer Electronics & Accessories',
          'Sustainable Organic Food & Beverage Products',
        ]},
      ],
    }))

    return (
      <ExampleStack>
        <PinnedPanelNote />
        <ExampleSection title="已填條件" className={FILTER_SECTION_WIDTH}>
          <Popover><DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={flat} onChange={setFlat} /></Popover>
        </ExampleSection>

        <ExampleSection title="巢狀群組" className={FILTER_SECTION_WIDTH}>
          <Popover><DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={nested} onChange={setNested} /></Popover>
        </ExampleSection>

        <ExampleSection title="相對時間" className={FILTER_SECTION_WIDTH} description="選擇「過去 7 天」後，日期範圍會隨查詢日移動。">
          <Popover><DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={relative} onChange={setRelative} /></Popover>
        </ExampleSection>

        <ExampleSection title="已改動" className={FILTER_SECTION_WIDTH} description="按「恢復預設」把類別從 Furniture 改回 Electronics。按「清除全部」則移除所有條件。">
          <Popover><DataTableFilterPanel
            columns={[...FILTER_COLUMNS]}
            value={modified}
            defaultValue={modifiedInitial}
            onChange={setModified}
          /></Popover>
        </ExampleSection>

        <ExampleSection title="長標籤溢出" className={FILTER_SECTION_WIDTH} description="分類名稱太長時，畫面以「+數量」顯示放不下的標籤。">
          <Popover><DataTableFilterPanel columns={[...longLabelColumns]} value={longLabel} onChange={setLongLabel} /></Popover>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 排序面板 — 各種狀態(2026-11-11)──
 * 「恢復預設」與「清除全部」是兩件事(user 2026-11-11):前者回到產品存的排序(defaultSorting,與目前不同才出現),後者清掉全部排序(clearable,預設開、有排序才出現)。
 * 規格:data-table.spec.md L4「Header 恢復預設 / 清除全部」;閘 scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs。
 */
type SavedFilterIssue = { key: string; summary: string; priority: string; status: string; dueDate: string; updatedAt: string }
const issueCol = createDataTableColumnHelper<SavedFilterIssue>()
const ISSUE_SORT_COLUMNS = [
  issueCol.accessor('key', { header: '鍵值' }),
  issueCol.accessor('summary', { header: '摘要' }),
  issueCol.accessor('priority', { header: '優先級' }),
  issueCol.accessor('status', { header: '狀態' }),
  issueCol.accessor('dueDate', { header: '到期日' }),
  issueCol.accessor('updatedAt', { header: '更新時間' }),
]
/** 篩選器「我的未解決問題」存檔時的排序:優先級 降冪 → 到期日 升冪 */
const SAVED_FILTER_SORTING: SortingState = [{ id: 'priority', desc: true }, { id: 'dueDate', desc: false }]
const SORT_SECTION_WIDTH = 'w-full max-w-[480px]'

export const SortPanelStates: Story = {
  name: '排序面板 — 各種狀態',
  render: function Render() {
    const [saved, setSaved] = React.useState<SortingState>([{ id: 'updatedAt', desc: true }, { id: 'priority', desc: true }])
    const [plain, setPlain] = React.useState<SortingState>([{ id: 'dueDate', desc: false }])
    const [noClear, setNoClear] = React.useState<SortingState>([{ id: 'priority', desc: true }])
    return (
      <ExampleStack>
        <PinnedPanelNote />
        <ExampleSection
          title="已變更排序"
          className={SORT_SECTION_WIDTH}
          description="先依最上面的條件排，相同時再看下一條，拖曳可以換先後。按「恢復預設」回到先排優先級、再排到期日。按「清除全部」移除所有排序條件。"
        >
          <Popover><DataTableSortManager columns={ISSUE_SORT_COLUMNS} sorting={saved} onSortingChange={setSaved} defaultSorting={SAVED_FILTER_SORTING} /></Popover>
        </ExampleSection>
        <ExampleSection title="沒有預設排序" className={SORT_SECTION_WIDTH} description="可按「清除全部」移除排序。沒有儲存過排序時，標題列不顯示「恢復預設」。">
          <Popover><DataTableSortManager columns={ISSUE_SORT_COLUMNS} sorting={plain} onSortingChange={setPlain} /></Popover>
        </ExampleSection>
        <ExampleSection title="不提供清除全部" className={SORT_SECTION_WIDTH} description="按每個條件旁的刪除鈕，逐一移除排序條件。">
          <Popover><DataTableSortManager columns={ISSUE_SORT_COLUMNS} sorting={noClear} onSortingChange={setNoClear} clearable={false} /></Popover>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 欄位顯示面板 — 各種狀態(2026-11-15)──
 * 「恢復預設」= 還原這個面板改得動的全部:顯示 / 隱藏回到 defaultVisibility、順序回到 defaultColumnOrder(沒傳 = columns 定義順序,
 * 鎖定欄排最前);與目前不同才出現、兩個預設都不傳就沒有,跟排序 / 篩選面板同一條。搜尋框與拖曳把手是面板的固定零件
 * (2026-11-15 起恆在、不靠參數;user 同日留言問句:「為何這個範例沒有搜尋框也沒有 drag?我們本來的元件不是有嗎？」、
 * 「“是我寫範例時漏接了”為何可以漏接？這幾個面板不都是有很多地方是固定設計的「元件」嗎」);三個狀態都接必填的
 * columnOrder + onColumnOrderChange,與產品工具列那則同一組 lockedIds。
 * 規格:data-table.spec.md L4「Header 恢復預設 / 清除全部」;閘 scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs。
 */
const ISSUE_VISIBILITY_COLUMNS = ISSUE_SORT_COLUMNS.map((c) => ({ id: c.accessorKey, label: typeof c.header === 'string' ? c.header : c.accessorKey }))
/** 欄位定義順序 = 這個專案的預設順序(不傳 defaultColumnOrder 時「恢復預設」回到這個順序) */
const ISSUE_COLUMN_IDS = ISSUE_VISIBILITY_COLUMNS.map((c) => c.id)
/** 「鍵值」永遠在第一欄、不能收起也不能拖(同產品工具列那則的 SKU) */
const ISSUE_LOCKED_COLUMNS = ['key']
/** 專案管理員為議題清單設的預設欄位:「更新時間」預設不顯示(寫法同 visibility:沒寫 = 顯示) */
const ISSUE_DEFAULT_VISIBILITY: Record<string, boolean> = { updatedAt: false }

export const ColumnVisibilityPanelStates: Story = {
  name: '欄位顯示面板 — 各種狀態',
  render: function Render() {
    const [changed, setChanged] = React.useState<Record<string, boolean>>({ updatedAt: true, priority: false })
    // 「到期日」被拖到「摘要」前面
    const [changedOrder, setChangedOrder] = React.useState<string[]>(['key', 'dueDate', 'summary', 'priority', 'status', 'updatedAt'])
    const [same, setSame] = React.useState<Record<string, boolean>>({ updatedAt: false })
    const [sameOrder, setSameOrder] = React.useState<string[]>(ISSUE_COLUMN_IDS)
    const [noDefault, setNoDefault] = React.useState<Record<string, boolean>>({ dueDate: false, updatedAt: false })
    // 「狀態」被拖到「摘要」前面
    const [noDefaultOrder, setNoDefaultOrder] = React.useState<string[]>(['key', 'status', 'summary', 'priority', 'dueDate', 'updatedAt'])
    return (
      <ExampleStack>
        <PinnedPanelNote />
        <ExampleSection
          title="已變更顯示欄位與順序"
          description="按「恢復預設」會同時還原欄位和順序。更新時間會隱藏，優先級會重新顯示，到期日回到狀態後方。"
        >
          <Popover>
            <DataTableColumnVisibilityPanel
              className="w-72"
              columns={ISSUE_VISIBILITY_COLUMNS}
              visibility={changed}
              onVisibilityChange={setChanged}
              columnOrder={changedOrder}
              onColumnOrderChange={setChangedOrder}
              lockedIds={ISSUE_LOCKED_COLUMNS}
              defaultVisibility={ISSUE_DEFAULT_VISIBILITY}
            />
          </Popover>
        </ExampleSection>
        <ExampleSection title="跟預設一樣" description="試著拖動或隱藏一欄。當設定和預設值不同時，才會出現「恢復預設」。鍵值用來辨認每一筆，已鎖定在第一欄，不能隱藏或移動。">
          <Popover>
            <DataTableColumnVisibilityPanel
              className="w-72"
              columns={ISSUE_VISIBILITY_COLUMNS}
              visibility={same}
              onVisibilityChange={setSame}
              columnOrder={sameOrder}
              onColumnOrderChange={setSameOrder}
              lockedIds={ISSUE_LOCKED_COLUMNS}
              defaultVisibility={ISSUE_DEFAULT_VISIBILITY}
            />
          </Popover>
        </ExampleSection>
        <ExampleSection title="沒有預設欄位" description="按「顯示全部」可重新顯示到期日和更新時間，狀態仍排在摘要前面。">
          <Popover>
            <DataTableColumnVisibilityPanel
              className="w-72"
              columns={ISSUE_VISIBILITY_COLUMNS}
              visibility={noDefault}
              onVisibilityChange={setNoDefault}
              columnOrder={noDefaultOrder}
              onColumnOrderChange={setNoDefaultOrder}
              lockedIds={ISSUE_LOCKED_COLUMNS}
            />
          </Popover>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

const FilterPanelLabelsAndLimitHarness = () => {
  const [childPickerLabels, setChildPickerLabels] = React.useState<FilterTree>({
    mode: 'flat',
    conjunction: 'and',
    children: [
      { kind: 'cond', id: 'labels-category', field: 'category', op: 'is', value: [] },
      { kind: 'cond', id: 'labels-owner', field: 'seller', op: 'is', value: [] },
    ],
  })
  const [flat, setFlat] = React.useState<FilterTree>({
    mode: 'flat',
    conjunction: 'and',
    children: [
      { kind: 'cond', id: 'flat-1', field: 'updatedAt', op: 'is_relative', value: 'past_7_days' },
    ],
  })
  const [nestedCondition, setNestedCondition] = React.useState<FilterTree>({
    mode: 'nested',
    conjunction: 'and',
    children: [{
      kind: 'group',
      id: 'nested-condition-group',
      conjunction: 'and',
      children: [{ kind: 'cond', id: 'nested-condition-1', field: 'name', op: 'contains', value: 'phone' }],
    }],
  })
  const [nestedGroup, setNestedGroup] = React.useState<FilterTree>({
    mode: 'nested',
    conjunction: 'and',
    children: [{
      kind: 'group',
      id: 'nested-group-1',
      conjunction: 'and',
      children: [{ kind: 'cond', id: 'nested-group-cond-1', field: 'name', op: 'contains', value: 'phone' }],
    }],
  })
  const [mountCapZero, setMountCapZero] = React.useState<FilterTree>(() => createEmptyFilterTree('flat'))
  const [prefillValue, setPrefillValue] = React.useState<FilterTree>({
    mode: 'flat',
    conjunction: 'and',
    children: [{ kind: 'cond', id: 'prefill-1', field: 'name', op: 'contains', value: 'phone' }],
  })
  const [prefilledColumnId, setPrefilledColumnId] = React.useState<string | undefined>('category')
  const [prefillConsumed, setPrefillConsumed] = React.useState(false)

  return (
    <ExampleStack>
      <ExampleSection data-testid="filter-label-child-pickers" title="English child-picker labels">
        <Popover><DataTableFilterPanel
          columns={[...FILTER_CHILD_PICKER_COLUMNS]}
          value={childPickerLabels}
          onChange={setChildPickerLabels}
          maxConditions={2}
          labels={FILTER_PANEL_ENGLISH_LABELS}
        /></Popover>
      </ExampleSection>

      <ExampleSection data-testid="filter-limit-flat" title="English labels + flat cap">
        <Popover><DataTableFilterPanel
          columns={[...FILTER_COLUMNS_ENGLISH]}
          value={flat}
          onChange={setFlat}
          maxConditions={2}
          labels={FILTER_PANEL_ENGLISH_LABELS}
        /></Popover>
      </ExampleSection>

      <ExampleSection data-testid="filter-limit-nested-condition" title="Nested condition cap">
        <Popover><DataTableFilterPanel
          columns={[...FILTER_COLUMNS_ENGLISH]}
          value={nestedCondition}
          onChange={setNestedCondition}
          maxConditions={2}
          labels={FILTER_PANEL_ENGLISH_LABELS}
        /></Popover>
      </ExampleSection>

      <ExampleSection data-testid="filter-limit-nested-group" title="Nested group cap">
        <Popover><DataTableFilterPanel
          columns={[...FILTER_COLUMNS_ENGLISH]}
          value={nestedGroup}
          onChange={setNestedGroup}
          maxConditions={2}
          labels={FILTER_PANEL_ENGLISH_LABELS}
        /></Popover>
      </ExampleSection>

      <ExampleSection data-testid="filter-limit-mount-zero" title="Initial mount at zero capacity">
        <Popover><DataTableFilterPanel
          columns={[...FILTER_COLUMNS_ENGLISH]}
          value={mountCapZero}
          onChange={setMountCapZero}
          maxConditions={0}
          labels={FILTER_PANEL_ENGLISH_LABELS}
        /></Popover>
      </ExampleSection>

      <ExampleSection data-testid="filter-limit-prefill" title="Prefill at capacity">
        <ExampleGroup>
          <SpecLabel as="p" data-testid="prefill-consumed">
            Prefill consumed: {prefillConsumed ? 'yes' : 'no'}
          </SpecLabel>
          <Popover><DataTableFilterPanel
            columns={[...FILTER_COLUMNS_ENGLISH]}
            value={prefillValue}
            onChange={setPrefillValue}
            prefilledColumnId={prefilledColumnId}
            onPrefillConsumed={() => {
              setPrefilledColumnId(undefined)
              setPrefillConsumed(true)
            }}
            maxConditions={1}
            labels={FILTER_PANEL_ENGLISH_LABELS}
          /></Popover>
        </ExampleGroup>
      </ExampleSection>
    </ExampleStack>
  )
}

// 自動化夾具(test-only,2026-10-21 r1b DT-05):畫布是給 play 斷言用的六組狀態(英文子選單標籤、上限邊界、預填),不是讀者看的情境 ——
// story-rules.md「Technical probe visibility」:只服務 automation 的 story 標 test-only(不進側欄與 Autodocs,index / 直接網址 / a11y / 互動 runner 照跑)。
// 修前沒有 tags,側欄與 docs 頁都看得到 'English child-picker labels'、'Prefill consumed: yes' 這類夾具標題。回歸清單:scripts/data/storybook-probe-inventory.json。
export const FilterPanelLabelsAndLimit: Story = {
  name: '進階篩選 — 標籤與條件上限',
  tags: ['test-only'],
  render: () => <FilterPanelLabelsAndLimitHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const page = within(canvasElement.ownerDocument.body)

    // 2026-09-06:第一個斷言改用 `findBy*`(非同步)。`getByRole('combobox', { name })` 需要
    // **無障礙名稱已經算得出來**;在慢裝置／窄視窗上,harness 的子 picker 可能比 play 的第一個 tick
    // 晚一拍才掛上名稱,於是 play 直接丟 "Unable to find an accessible element with the role
    // combobox and name ..."(user 2026-09-06 在手機上的預覽站遇到)。同一顆元素在桌機本機建置
    // 實測存在,故非渲染缺陷而是 play 的時序假設。`findByRole` 內建 retry,零行為變更。
    const childPickers = within(await canvas.findByTestId('filter-label-child-pickers'))
    const categoryValue = await childPickers.findByRole('combobox', { name: 'Category filter value' })
    await expect(categoryValue).toHaveTextContent('Choose values…')
    await userEvent.click(categoryValue)
    await expect(page.getAllByText('No matching values')).toHaveLength(2)
    await userEvent.keyboard('{Escape}')

    await userEvent.click(await childPickers.findByRole('combobox', { name: 'Owner filter value' }))
    const peopleSearch = await page.findByPlaceholderText('Search people…')
    await expect(peopleSearch).toHaveAccessibleName('Search filter people')
    await expect(page.getAllByText('No matching people')).toHaveLength(2)
    await userEvent.keyboard('{Escape}')

    const flat = within(canvas.getByTestId('filter-limit-flat'))
    await expect(flat.getByText('Filters')).toBeInTheDocument()
    await expect(flat.getByText('Where')).toBeInTheDocument()
    await expect(flat.getByText('is relative')).toBeInTheDocument()
    await expect(flat.getByText('Past 7 days')).toBeInTheDocument()
    await userEvent.click(flat.getByRole('button', { name: 'Add filter' }))
    await waitFor(() => expect(flat.getAllByLabelText('Filter field')).toHaveLength(2))
    // 剛按下去的那顆鈕握著焦點時變停用 → 不轉原生 disabled、改 aria-disabled(button.tsx 可聚焦的停用,2026-10-01;焦點不掉到 body);
    // 沒被按的同族鈕照舊原生 disabled(下方)
    await expect(flat.getByRole('button', { name: 'Add filter' })).toHaveAttribute('aria-disabled', 'true')

    const nestedCondition = within(canvas.getByTestId('filter-limit-nested-condition'))
    await userEvent.click(nestedCondition.getByRole('button', { name: 'Add nested filter' }))
    await waitFor(() => expect(nestedCondition.getAllByLabelText('Filter field')).toHaveLength(2))
    await expect(nestedCondition.getByRole('button', { name: 'Add nested filter' })).toHaveAttribute('aria-disabled', 'true')
    await expect(nestedCondition.getByRole('button', { name: 'Add filter group' })).toBeDisabled()

    const nestedGroup = within(canvas.getByTestId('filter-limit-nested-group'))
    await userEvent.click(nestedGroup.getByRole('button', { name: 'Add filter group' }))
    await waitFor(() => expect(nestedGroup.getAllByLabelText('Filter field')).toHaveLength(2))
    for (const button of nestedGroup.getAllByRole('button', { name: 'Add nested filter' })) {
      await expect(button).toBeDisabled()
    }
    await expect(nestedGroup.getByRole('button', { name: 'Add filter group' })).toHaveAttribute('aria-disabled', 'true')

    const mountCapZero = within(canvas.getByTestId('filter-limit-mount-zero'))
    await expect(mountCapZero.queryAllByLabelText('Filter field')).toHaveLength(0)
    await expect(mountCapZero.getByRole('button', { name: 'Add filter' })).toBeDisabled()

    const prefill = within(canvas.getByTestId('filter-limit-prefill'))
    await waitFor(() => expect(prefill.getByTestId('prefill-consumed')).toHaveTextContent('yes'))
    await expect(prefill.getAllByLabelText('Filter field')).toHaveLength(1)
    await expect(prefill.getByRole('button', { name: 'Add filter' })).toBeDisabled()
  },
}

/* ── 列拖曳重排(3-panel pinned columns)──────────────────────
   enableRowDrag + onRowReorder 整合範例(v3 設計準則):
   - handle 浮在 row 左緣(fixed-position;Button tertiary iconOnly xs = elevated chip)
   - 不佔 column 空間 — table 看起來乾淨,沒有預留拖曳欄位
   - hover row → handle 浮現(JS 控 opacity)
   - 拖曳 row → @dnd-kit/core useDraggable + useDroppable(v15.0 Path B);放下 → onRowReorder(sourceId, targetId, 'before' | 'after')
   - consumer 自管 data array mutation
   - sort 啟用時 drag handle 自動 disabled + Tooltip 解釋
   - pinned-left + pinned-right 同時存在 → source 留原位,2px drop indicator 跨三 region 同步標示落點
     (per-region useDraggable / useDroppable,不 auto-shift) */
// 讀者看的在「列拖曳重排」(200 筆);這一則是唯一帶 pinnedRightColumns 的表,給把手位置、疊層與三區對齊的檢查量。
export const RowDragInteractive: Story = {
  name: '列拖曳重排（含釘選欄）',
  tags: ['test-only'],
  render: () => {
    const [list, setList] = React.useState<Product[]>(sampleData)
    const handleReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setList((prev) => {
        const sourceIdx = prev.findIndex((r) => r.sku === sourceId)
        const targetIdx = prev.findIndex((r) => r.sku === targetId)
        if (sourceIdx === -1 || targetIdx === -1) return prev
        const next = [...prev]
        const [moved] = next.splice(sourceIdx, 1)
        // splice 後 target 可能位移,重算
        const adjustedTarget = next.findIndex((r) => r.sku === targetId)
        const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
        next.splice(insertAt, 0, moved)
        return next
      })
    }
    return (
      <ExampleGroup className="max-w-3xl">
        <DocText>
          拖曳列左側的把手。指示線會橫跨 SKU 到 Updated，標出這一列的新位置。放開後，其他列才會移動。
        </DocText>
        <DataTable
          columns={columnsWithPrice}
          data={list}
          maxHeight="none"
          getRowId={(row) => row.sku}
          pinnedLeftColumns={['sku']}
          pinnedRightColumns={['updatedAt']}
          enableRowDrag
          onRowReorder={handleReorder}
        />
      </ExampleGroup>
    )
  },
}

// 把手跟著滑過瞬間出現與消失,不淡入(tokens/motion/motion.spec.md「hover 回饋不做過渡」;滑過由 JS 算,靜態閘看不到,所以在這裡量)
export const RowDragHandleInstant: Story = {
  name: '列拖曳把手瞬間出現(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <DataTable columns={columnsWithPrice} data={sampleData.slice(0, 3)} maxHeight="none" getRowId={(row) => row.sku} enableRowDrag onRowReorder={() => {}} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(await within(canvasElement).findByText(sampleData[1].name))
    await waitFor(() => expect(document.querySelectorAll('[data-row-drag-handle]').length).toBeGreaterThan(0))
    for (const handle of document.querySelectorAll('[data-row-drag-handle]')) {
      const { transitionProperty, transitionDuration } = getComputedStyle(handle)
      const fades = /(^|, )(all|opacity)(,|$)/.test(transitionProperty) && transitionDuration.split(', ').some((d) => d !== '0s')
      await expect(fades, `把手的 ${transitionProperty} ${transitionDuration}`).toBe(false)
    }
  },
}

// 列拖曳把手在 DS Dialog 裡(test-only,2026-11-26,workspace F 組 F3):給 `scripts/gates/browser/data-table-handle-clip-invariant.mjs` P5 量
// 「把手中心 = 表格外框左緣、列中心」。Dialog 進場動畫期間帶 transform(2026-12-27 前連置中也靠 `translate`,一直帶著)→ fixed 把手的定位基準換成 Dialog,
// 修前把手偏出 Dialog 的原點。設定照 workspace 回報的那一組(enableRowDrag、size="sm"、當時的 rowHeight="hug";0.1.0-beta.160 起列高只有這一種、參數已移除)。
// SKU / 商品名換行(BL-168 (2) 逐欄換行):columnsWithPrice 也給其他表用,照 codemod 的指示另開一份、只在這張表標 wrap: true。
const columnsWithPriceWrapped = [
  col.accessor('sku', { header: 'SKU', meta: { type: 'string', wrap: true, width: 100, minWidth: 80 } }),
  col.accessor('name', { header: 'Product', meta: { type: 'string', wrap: true, width: 280, minWidth: 120 } }),
  ...columnsWithPrice.slice(2),
]
export const RowDragInDialog: Story = {
  name: '列拖曳把手(對話框內)',
  tags: ['test-only'],
  render: () => {
    const [list, setList] = React.useState<Product[]>(sampleData.slice(0, 6))
    const handleReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setList((prev) => {
        const next = prev.filter((r) => r.sku !== sourceId)
        const moved = prev.find((r) => r.sku === sourceId)
        const at = next.findIndex((r) => r.sku === targetId)
        if (!moved || at === -1) return prev
        next.splice(position === 'before' ? at : at + 1, 0, moved)
        return next
      })
    }
    return (
      <Dialog defaultOpen>
        <DialogContent width="lg" height="hug">
          <DialogHeader>
            <DialogTitle>調整商品上架順序</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DataTable
              columns={columnsWithPriceWrapped}
              data={list}
              size="sm"
              maxHeight="none"
              getRowId={(row) => row.sku}
              enableRowDrag
              onRowReorder={handleReorder}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>
    )
  },
}

// 每列操作數量不一(test-only,2026-11-27,workspace H 組 H8):給 `scripts/gates/browser/data-table-invariants.mjs` I43 量
// 「每一列的操作格都沒被裁、表頭與表身右區同寬」。總部鎖定的商品(第一列)沒有操作、草稿商品(第三列)可編輯也可刪除、其他只能編輯;
// 修前表頭佔位只畫第一列那一份(null)→ 右區只剩內距寬,第三列的兩顆鈕被裁掉。下面那張 200 列有虛擬捲動,走「虛擬範圍裡的列」那條路。
// 日期格的不可選日期(test-only;BL-142,scripts/gates/browser/data-table-invariants.mjs I46):截止日不可早於這一列的開始日 ——
// meta.disabledDate(date, row) 依列限制,編輯器日曆上早於開始日的那幾天不能選(長相與行為照 DatePicker「不可選日期」)。
type MilestoneRow = { id: string; milestone: string; start: string; due: string }
const MILESTONE_ROWS: MilestoneRow[] = [
  { id: 'm1', milestone: '結帳流程改版上線', start: '2026-04-10', due: '2026-04-20' },
  { id: 'm2', milestone: '客服知識庫搬遷', start: '2026-04-03', due: '2026-04-08' },
]
const startOfLocalDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
const milestoneCol = createDataTableColumnHelper<MilestoneRow>()
const MILESTONE_COLUMNS = [
  milestoneCol.accessor('milestone', { header: '里程碑', meta: { type: 'string', width: 200 } }),
  milestoneCol.accessor('start', { header: '開始日', meta: { type: 'date', editable: true, width: 140 } }),
  milestoneCol.accessor('due', { header: '截止日', meta: { type: 'date', editable: true, width: 140, disabledDate: (date: Date, row: MilestoneRow) => date < startOfLocalDay(row.start) } }),
]
export const DateCellDisabledDates: Story = {
  name: '日期格的不可選日期:截止日不早於開始日',
  tags: ['test-only'],
  render: function DateCellDisabledDatesStory() {
    const [data, setData] = React.useState(MILESTONE_ROWS)
    return (
      <div style={{ maxWidth: 520 }}>
        <DataTable
          columns={MILESTONE_COLUMNS}
          data={data}
          maxHeight="none"
          getRowId={(row) => row.id}
          onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [colId]: value } : row)))}
        />
      </div>
    )
  },
}

export const RowActionsVaryingWidth: Story = {
  name: '每列操作數量不一',
  tags: ['test-only'],
  render: function RowActionsVaryingWidthStory() {
    const few = useProductRowActions(sampleData)
    const manyRows = React.useMemo(() => generateLargeData(200), [])
    const many = useProductRowActions(manyRows)
    // 空表 → 新增第一筆(BL-143):操作欄在空表時已經是一顆 xs 圖示鈕的寬,第一筆出現時各欄不跳寬(I43「空表」那幾格量的就是這一張)
    const first = useProductRowActions([])
    const lockedSku = sampleData[0].sku
    const draftSku = sampleData[2].sku
    return (
      <>
        <Toaster />
        <ExampleStack>
          <ExampleSection title="一頁 6 筆" description="總部鎖定的商品沒有操作;草稿商品可以編輯也可以刪除;其他只能編輯">
            <div data-case="page" style={{ maxWidth: 760 }}>
              <DataTable
                columns={baseColumns}
                data={few.rows}
                maxHeight="none"
                getRowId={(row) => row.sku}
                rowActions={(row) => (row.sku === lockedSku ? null : row.sku === draftSku ? <>{few.editButton(row)}{few.deleteButton(row)}</> : few.editButton(row))}
              />
            </div>
          </ExampleSection>
          <ExampleSection title="200 筆(虛擬捲動)" description="第一筆鎖定沒有操作;每三筆一筆草稿,可編輯也可刪除">
            <div data-case="virtual" style={{ maxWidth: 760 }}>
              <DataTable
                columns={baseColumns}
                data={many.rows}
                maxHeight={300}
                getRowId={(row) => row.sku}
                rowActions={(row) => {
                  const i = manyRows.findIndex((r) => r.sku === row.sku)
                  if (i === 0) return null
                  return i % 3 === 2 ? <>{many.editButton(row)}{many.deleteButton(row)}</> : many.editButton(row)
                }}
              />
            </div>
          </ExampleSection>
          <ExampleSection title="空表新增第一筆" description="新開的商品清單還沒有商品;按「新增商品」加入第一筆,每一筆都能編輯">
            <div data-case="empty-then-first" style={{ maxWidth: 760 }} className="flex flex-col gap-[var(--layout-space-tight)]">
              <div><Button variant="primary" size="sm" startIcon={Plus} onClick={() => first.setRows((rs) => [...rs, sampleData[rs.length % sampleData.length]])}>新增商品</Button></div>
              <DataTable
                columns={baseColumns}
                data={first.rows}
                maxHeight="none"
                getRowId={(row) => row.sku}
                rowActions={(row) => first.editButton(row)}
              />
            </div>
          </ExampleSection>
        </ExampleStack>
        {few.dialogs}
        {many.dialogs}
        {first.dialogs}
      </>
    )
  },
}

// 表頭 ⌄ 欄位選單的項目(test-only,2026-11-27,workspace H42):給 `scripts/gates/browser/data-table-multi-sort-invariant.mjs` C 段量
// 「選單沒有任何項目的欄不畫 ⌄」「分隔線只在兩組之間」「labels / I18nProvider 換掉選單與排序的字」。
// 第一張照 workspace 回報的設定:關掉欄位隱藏(tableOptions.enableHiding: false)、SKU 不可排序 —— 修前 SKU 滑過仍出現 ⌄、點開是空選單,
// 可排序欄的選單底部多一條分隔線;第二張同一份欄、開著隱藏(對照:分隔線在排序與「隱藏欄位」之間);
// 第三張是英文介面,經 `labels` 換字(含帶參數的讀屏名與播報句);第四張只包 I18nProvider(字串鍵);
// 第五張整張表 `enableColumnMenu={false}`(workspace 2026-11-27 追加:產品表頭一律不要 ⌄,排序只靠點表頭);
// 第六張逐欄關掉篩選或調整寬度。
const COLUMN_MENU_COLUMNS = [
  col.accessor('sku', { header: 'SKU', enableSorting: false, meta: { type: 'string', width: 110, minWidth: 80 } }),
  col.accessor('name', { header: 'Product', meta: { type: 'string', width: 280, minWidth: 120 } }),
  col.accessor('category', { header: 'Category', meta: { type: 'select', width: 140 } }),
  col.accessor('stock', { header: 'Stock', meta: { type: 'select', width: 130 } }),
]
// 逐欄關掉能力(2026-12-22):每一欄各關一種,那一欄的 ⌄ 選單少那一項,其他欄不受影響。
const COLUMN_SWITCH_COLUMNS = [
  col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200, minWidth: 120 } }),
  col.accessor('sku', { header: 'SKU', enableColumnFilter: false, meta: { type: 'string', width: 140, minWidth: 80 } }),
  col.accessor('category', { header: 'Category', meta: { type: 'select', width: 160, filterable: false } }),
  col.accessor('stock', { header: 'Stock', meta: { type: 'select', width: 130, resizable: false } }),
]
const COLUMN_MENU_ENGLISH_LABELS: Partial<DataTableLabels> = {
  columnMenu: (column) => `${column} column menu`,
  sortAscending: 'Sort ascending',
  sortDescending: 'Sort descending',
  cancelSort: 'Clear sort',
  filterByColumn: 'Filter by this column…',
  hideColumn: 'Hide column',
  autoFitColumnWidth: 'Autosize column',
  ascending: 'ascending',
  descending: 'descending',
  priorityDescription: (priority) => `Sort priority ${priority}`,
  announceSorted: (column, direction) => `Sorted by ${column} ${direction}`,
  announceRemoved: (column) => `Sort removed from ${column}`,
  announceOthersCleared: 'other sorts cleared',
  announceSummary: (count, entries) => `${count} sorted columns: ${entries}`,
  announceSummaryEntry: (priority, column, direction) => `${priority} ${column} ${direction}`,
  announceRemaining: (column, direction) => `now sorted by ${column} ${direction}`,
  announceNone: 'no sorting',
}
const COLUMN_MENU_I18N = { 'data-table': { sortAscending: 'Sort ascending', sortDescending: 'Sort descending', hideColumn: 'Hide column' } }
export const ColumnMenuItems: Story = {
  name: '表頭欄位選單的項目',
  tags: ['test-only'],
  render: function ColumnMenuItemsStory() {
    const rows = sampleData.slice(0, 4)
    const [filterColumn, setFilterColumn] = React.useState<string | null>(null)
    return (
      <ExampleStack>
        <ExampleSection title="關掉欄位隱藏" description="SKU 不可排序,選單沒有任何項目 → 不畫 ⌄;可排序的欄只有排序項,沒有分隔線">
          <div data-case="no-hiding" style={{ maxWidth: 760 }}>
            <DataTable columns={COLUMN_MENU_COLUMNS} data={rows} maxHeight="none" getRowId={(row) => row.sku} tableOptions={{ enableHiding: false }} />
          </div>
        </ExampleSection>
        <ExampleSection title="開著欄位隱藏" description="SKU 只有「隱藏欄位」;可排序的欄排序項與「隱藏欄位」之間一條分隔線">
          <div data-case="hiding" style={{ maxWidth: 760 }}>
            <DataTable columns={COLUMN_MENU_COLUMNS} data={rows} maxHeight="none" getRowId={(row) => row.sku} />
          </div>
        </ExampleSection>
        <ExampleSection title="English labels" description="labels prop: menu items, the ⌄ accessible name, priority description and sort announcements">
          <ExampleGroup data-case="labels" style={{ maxWidth: 760 }}>
            <DataTable
              columns={COLUMN_MENU_COLUMNS}
              data={rows}
              maxHeight="none"
              getRowId={(row) => row.sku}
              labels={COLUMN_MENU_ENGLISH_LABELS}
              enableColumnResize
              onColumnFilterTrigger={setFilterColumn}
            />
            <SpecLabel as="p" data-filter-requested={filterColumn ?? ''}>{filterColumn ? `Filter requested: ${filterColumn}` : 'No filter requested'}</SpecLabel>
          </ExampleGroup>
        </ExampleSection>
        <ExampleSection title="I18nProvider" description="只包 I18nProvider:字串鍵(升冪 / 降冪 / 隱藏欄位)換掉,其餘照 DS 預設">
          <div data-case="i18n" style={{ maxWidth: 760 }}>
            <I18nProvider labels={COLUMN_MENU_I18N}>
              <DataTable columns={COLUMN_MENU_COLUMNS} data={rows} maxHeight="none" getRowId={(row) => row.sku} />
            </I18nProvider>
          </div>
        </ExampleSection>
        <ExampleSection title="整張表關掉欄位選單" description="enableColumnMenu={false}:每一欄都沒有 ⌄,點表頭照常排序(只在升冪 / 降冪之間切)">
          <div data-case="menu-off" style={{ maxWidth: 760 }}>
            <DataTable columns={COLUMN_MENU_COLUMNS} data={rows} maxHeight="none" getRowId={(row) => row.sku} enableColumnMenu={false} enableColumnResize onColumnFilterTrigger={setFilterColumn} />
          </div>
        </ExampleSection>
        <ExampleSection title="逐欄關掉" description="SKU 與 Category 不能篩選,Stock 不能調整寬度:各自的選單少那一項">
          <div data-case="switches" style={{ maxWidth: 760 }}>
            <DataTable columns={COLUMN_SWITCH_COLUMNS} data={rows} maxHeight="none" getRowId={(row) => row.sku} enableColumnResize onColumnFilterTrigger={setFilterColumn} />
          </div>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── 列拖曳重排（200 列,會虛擬捲動）────────────────────────────────────────────
   v3 fix(2026-05-05)— scroll bug 修法:
   1. enableRowDrag 時 overscan 自動拉到 Math.max(overscan, 5)(避免 row unmount 時 useDraggable/useDroppable subscription 跟著
      消失導致 dnd-kit stale lookup → 拖到該 id 視覺錯位)
   2. (已撤,2026-12-02 BL-175)原本 drag 進行中(activeDragId != null)整個略過 measureElement —— commit 7958dc63 原文
      「to stop transform vs measurement competition」,防的是當時 useSortable 套在每一列的 transform;v10 / v15 起列上沒有那個
      transform,留著只讓拖曳中才捲進來的列照估計值排、高的列互相壓。現在只有被拖的那一列不量,其他列照常量。
   3. DndContext modifier 用 snapToCursorModifier(ghost top-left 對齊 cursor,不鎖軸)— row drag
      期間 ghost 跟隨游標
   - 200 列 + 固定高度 → virtualizer 啟用
   - 拖曳長距離 + 持續往下捲 → 視覺位置仍對齊,放下後 onRowReorder 收到正確 sourceId / targetId */
export const RowDragWithVirtualization: Story = {
  name: '列拖曳重排',
  render: () => {
    const [list, setList] = React.useState<Product[]>(() => generateLargeData(200))
    const handleReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setList((prev) => {
        const sourceIdx = prev.findIndex((r) => r.sku === sourceId)
        const targetIdx = prev.findIndex((r) => r.sku === targetId)
        if (sourceIdx === -1 || targetIdx === -1) return prev
        const next = [...prev]
        const [moved] = next.splice(sourceIdx, 1)
        const adjustedTarget = next.findIndex((r) => r.sku === targetId)
        const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
        next.splice(insertAt, 0, moved)
        return next
      })
    }
    return (
      <ExampleGroup className="max-w-3xl">
        {/* 實作:enableRowDrag 自動拉高 overscan ≥ 5;被拖的那一列不量列高、其他列拖曳中照常量(2026-12-02 BL-175 撤掉 v3 的
            「drag 期間 freeze measureElement」);snapToCursorModifier 讓 ghost 對齊游標(不鎖軸)。 */}
        <DocText>
          滑過一列，拖曳左側的把手，看到指示線後放開。要移到較遠的位置，就拖到表格上緣或下緣，等 200 筆商品的清單捲到目標位置。也可從列尾的選單選「上移」或「下移」。依某一欄排序時無法拖曳，要先從欄位選單選「取消排序」。
        </DocText>
        <DataTable
          columns={baseColumns}
          data={list}
          maxHeight={500}
          getRowId={(row) => row.sku}
          enableRowDrag
          onRowReorder={handleReorder}
        />
      </ExampleGroup>
    )
  },
}

/* ────────────────────────────────────────────────────────────────────────────
 * RoadmapInteractive — Slice A RFC `Demo deliverable(per S5 codex feedback +
 * USER #50 verbatim「DataTable demo 就可以開始做了啊」+ codex 2026-05-10 review red-light fixes)。
 *
 * 場景:Product Initiative Roadmap(Q2 2026 PM OKR)。13 column 全 cell type 覆蓋。
 *
 * Cell type:string(readonly id + editable title)/ select(status / priority)/
 *            multiSelect(tags)/ person(owner)/ multiPerson(reviewers)/
 *            date(start / due)/ number(progress / hours)/ url(spec)/ boolean(shipped)
 *
 * World-class M22 cite(per codex review,2026-05-10):
 *   - Linear Display options: https://linear.app/docs/display-options
 *   - Asana Custom fields: https://developers.asana.com/docs/custom-fields-guide
 *   - Jira Product Discovery fields reference: https://support.atlassian.com/jira-product-discovery/docs/jira-product-discovery-fields-reference/
 * ──────────────────────────────────────────────────────────────────────────── */

interface RoadmapItem {
  id: string
  title: string
  status: 'not-started' | 'in-progress' | 'blocked' | 'done' | 'cancelled'
  priority: 'P0' | 'P1' | 'P2' | 'P3'
  owner: PersonData
  reviewers: PersonData[]
  tags: string[]
  startDate: string
  dueDate: string
  progress: number
  spec: string
  hours: number
  /** Standup time(per user 2026-05-10:補一個會出現 timepicker 的欄位(轉述))。HH:MM 格式 */
  standup: string
  /** Nested sub-tasks(per Issue 7 nested rows requirement, 2026-05-10)*/
  children?: RoadmapItem[]
}

const STATUS_OPTIONS = [
  { value: 'not-started', label: '未開始' },
  { value: 'in-progress', label: '進行中' },
  { value: 'blocked', label: '受阻' },
  { value: 'done', label: '完成' },
  { value: 'cancelled', label: '取消' },
]

// 狀態流轉:每一張單現在能切到哪些狀態(沒有流轉線的狀態不列在選單裡)。
// 完成的單只能重新開啟回到進行中、不能回到未開始;取消的單重新開啟回到未開始。
// 狀態欄的 meta.getRowOptions 用它只列這一列能選的值;格子顯示、篩選、排序仍用整欄 STATUS_OPTIONS(data-table.spec.md「七、Column Type」依列可選項)。
const STATUS_TRANSITIONS: Record<RoadmapItem['status'], RoadmapItem['status'][]> = {
  'not-started': ['in-progress', 'cancelled'],
  'in-progress': ['blocked', 'done', 'cancelled'],
  blocked: ['in-progress', 'cancelled'],
  done: ['in-progress'],
  cancelled: ['not-started'],
}
const statusOptionsForRow = (row: RoadmapItem) => STATUS_OPTIONS.filter((o) => STATUS_TRANSITIONS[row.status].includes(o.value as RoadmapItem['status']))

const PRIORITY_OPTIONS = [
  { value: 'P0', label: 'P0', tagVariant: 'red' as const },
  { value: 'P1', label: 'P1', tagVariant: 'orange' as const },
  { value: 'P2', label: 'P2', tagVariant: 'yellow' as const },
  { value: 'P3', label: 'P3', tagVariant: 'neutral' as const },
]

const TAG_LABELS = [
  { value: 'design', label: 'design' },
  { value: 'frontend', label: 'frontend' },
  { value: 'backend', label: 'backend' },
  { value: 'qa', label: 'qa' },
  { value: 'ops', label: 'ops' },
  { value: 'docs', label: 'docs' },
  { value: 'mobile', label: 'mobile' },
  { value: 'spike', label: 'spike' },
]

/** 新增那一筆的編號 = 目前最大的加一(同 nextProductSku):照筆數算的話,刪掉一筆再新增會跟還在的那一筆同編號 */
const nextRoadmapId = (rows: RoadmapItem[]) => `RDM-${rows.reduce((max, r) => Math.max(max, Number(r.id.slice(4))), 99) + 1}`
/** 只留符合的那幾筆和它們的上層(同表格篩選的 filterFromLeafRows):旁邊不符合的子任務不留,全選再移除才不會動到沒搜的 */
const keepInTree = (rows: RoadmapItem[], hit: (row: RoadmapItem) => boolean): RoadmapItem[] =>
  rows.flatMap((row) => {
    const children = row.children && keepInTree(row.children, hit)
    if (!hit(row) && !children?.length) return []
    // 底下沒少任何一筆就沿用原物件:表格只重畫資料換了的列
    const same = children?.length === row.children?.length && !children?.some((child, i) => child !== row.children?.[i])
    return [same ? row : { ...row, children }]
  })
const ROADMAP_DATA: RoadmapItem[] = [
  { id: 'RDM-001', title: '結帳流程改版 v2', status: 'in-progress', priority: 'P0', owner: SELLERS[0], reviewers: [SELLERS[1], SELLERS[2]], tags: ['frontend', 'design'], startDate: '2026-04-01', dueDate: '2026-05-30', progress: 65, spec: 'https://notion.so/checkout-v2', hours: 120, standup: '10:00' },
  { id: 'RDM-002', title: '會員忠誠度系統', status: 'not-started', priority: 'P1', owner: SELLERS[1], reviewers: [SELLERS[3]], tags: ['backend', 'spike'], startDate: '2026-05-15', dueDate: '2026-07-30', progress: 0, spec: 'https://notion.so/loyalty', hours: 0, standup: '10:00' },
  { id: 'RDM-003', title: '行動端 push 通知', status: 'blocked', priority: 'P1', owner: SELLERS[2], reviewers: [SELLERS[0], SELLERS[4]], tags: ['mobile', 'backend'], startDate: '2026-04-15', dueDate: '2026-06-15', progress: 30, spec: 'https://notion.so/push', hours: 45, standup: '10:00' },
  { id: 'RDM-004', title: '搜尋 SEO 優化', status: 'done', priority: 'P2', owner: SELLERS[3], reviewers: [SELLERS[2]], tags: ['frontend', 'docs'], startDate: '2026-02-01', dueDate: '2026-04-01', progress: 100, spec: 'https://notion.so/seo', hours: 80, standup: '10:00' },
  { id: 'RDM-005', title: '客服 CSAT 儀表板', status: 'in-progress', priority: 'P2', owner: SELLERS[4], reviewers: [SELLERS[5]], tags: ['frontend', 'design', 'docs'], startDate: '2026-04-10', dueDate: '2026-05-25', progress: 50, spec: 'https://notion.so/csat-dashboard', hours: 65, standup: '10:00' },
  { id: 'RDM-006', title: '物流即時追蹤', status: 'not-started', priority: 'P3', owner: SELLERS[5], reviewers: [SELLERS[1]], tags: ['backend', 'qa'], startDate: '2026-06-01', dueDate: '2026-09-15', progress: 0, spec: 'https://notion.so/tracking', hours: 0, standup: '10:00' },
  { id: 'RDM-007', title: 'A/B 測試平台', status: 'cancelled', priority: 'P3', owner: SELLERS[0], reviewers: [], tags: ['ops', 'spike'], startDate: '2026-03-01', dueDate: '2026-05-01', progress: 15, spec: 'https://notion.so/ab-test', hours: 20, standup: '10:00' },
  { id: 'RDM-008', title: 'Dark mode 全站支援', status: 'in-progress', priority: 'P2', owner: SELLERS[1], reviewers: [SELLERS[0], SELLERS[3]], tags: ['frontend', 'design'], startDate: '2026-04-20', dueDate: '2026-06-10', progress: 75, spec: 'https://notion.so/dark-mode', hours: 90, standup: '10:00' },
]

// 大量 roadmap row 衍生用的真實工作範疇後綴（避免 "(#N)" 佔位符計數）
const ROADMAP_SCOPES = ['行動版', '桌面版', 'API 層', '後台管理', '資料遷移', '效能優化', '無障礙改善', '國際化', '監控告警', '權限控管']

// 專案排程範例的欄位定義
function useRoadmapColumns(idWidth = 100) {
  const col = createDataTableColumnHelper<RoadmapItem>()
  return React.useMemo(
    () => [
      col.accessor('id', { header: 'ID', meta: { type: 'string', width: idWidth } }),
      col.accessor('title', { header: '標題', meta: { type: 'string', editable: true, width: 240 } }),
      col.accessor('status', { header: '狀態', meta: { type: 'select', options: STATUS_OPTIONS, getRowOptions: statusOptionsForRow, editable: true, width: 130 } }),
      col.accessor('priority', { header: '優先級', meta: { type: 'select', options: PRIORITY_OPTIONS, editable: true, width: 100 } }),
      col.accessor('owner', { header: '負責人', meta: { type: 'person', people: SELLERS, editable: true, width: 160 } }),
      col.accessor('reviewers', { header: '審核', meta: { type: 'multiPerson', people: SELLERS, editable: true, width: 140 } }),
      col.accessor('tags', { header: '標籤', meta: { type: 'multiSelect', options: TAG_LABELS, editable: true, width: 200 } }),
      col.accessor('startDate', { header: '開始', meta: { type: 'date', editable: true, width: 120 } }),
      col.accessor('dueDate', { header: '截止', meta: { type: 'date', editable: true, width: 120 } }),
      col.accessor('progress', { header: '進度%', meta: { type: 'number', editable: true, width: 100 } }),
      col.accessor('spec', { header: '規格', meta: { type: 'url', editable: true, width: 180 } }),
      col.accessor('hours', { header: '工時', meta: { type: 'number', editable: true, width: 90 } }),
      // 2026-05-10(per user 補 timepicker 欄位):time column type 用 standup HH:MM
      col.accessor('standup', { header: '站立', meta: { type: 'time', editable: true, width: 100 } }),
      // 已出(shipped boolean)retired per user directive 2026-05-10
    ],
    [idWidth]
  )
}

// (開發備忘,用一般註解:不進 Autodocs 的說明;2026-10-28 前寫成 JSDoc,讀者在 docs 頁看到的是這段開發備忘)
// **單一整合 demo**(2026-05-10 user 拍板:全部合起來放在同一個範例方便我檢查(轉述)+ codex Layer B
// 比稿 confirm「one primary integrated demo」):取代 6 個分散 stories(原 RoadmapInteractive +
// 5 stress stories: Pinned / AllSizes / SpreadsheetOverlay / Selection / BigData)。
//
// 整合所有 DataTable 主功能,模擬真實 product UI(無 inner title / 無 demo description,
// 對齊 user 圖4 reference:整個範例要看起來是真實的(轉述)+ codex Q4.2 confirm):
//   - Search(consumer-side filter via Input)
//   - Filter panel(DataTableFilterPanel + evaluateTree)
//   - Sort manager(DataTableSortManager 多欄條件)
//   - Column visibility(Popover + checkbox per column)
//   - Selection + bulk actions(BulkActionBar)
//   - Pinned columns(left=id)
//   - Spreadsheet overlay(experimentalSpreadsheetOverlay + Contract 8/15)
//   - 500 rows + virtualization(per fold-in BigData)
//   - Inline edit(per Contract 12)
//
// Play function assertion(virtualization invariant per codex Q-3):500 rows + 固定高 →
// rendered rows ≤ 30(VIRTUAL_THRESHOLD + overscan;非全 500)。從原 RoadmapBigData fold 進。
//
// Layer C dissent vs codex Layer B:codex 建議 retain BigData 獨立,Layer A own DISAGREE
// 採 user explicit:全部合起來(轉述)— play assertion fold 進整合 demo 不另留 separate story。
//
// idColumnWidth:ID 欄是樹的展開欄,子列縮排後「RDM-100-1」要 146 才放得下,所以是 160。
// 做成參數是給快速捲動檢查用:它跟 main 比的是中央區,左釘選欄一變寬中央區就變窄,兩邊不能比;檢查用網址把它固定成 100。
export const RoadmapAllInOne: StoryObj<{ idColumnWidth: number }> = {
  name: '專案排程全功能整合',
  args: { idColumnWidth: 160 },
  argTypes: { idColumnWidth: { control: 'number', table: { disable: true } } },
  parameters: { layout: 'fullscreen' },
  render: ({ idColumnWidth }) => {
    // 500 top-level rows derived from ROADMAP_DATA(fold-in BigData per codex Q4.1 + user 整合 ask)。
    // **Issue 7(2026-05-10):前 8 rows 補 sub-tasks** 展示 nested row tree-table — 其餘 row 維持 flat
    // 確保 virtualization invariant 仍在 500-row scale 驗證。
    const bigData = React.useMemo(() => {
      const arr: RoadmapItem[] = []
      for (let i = 0; i < 500; i++) {
        const base = ROADMAP_DATA[i % ROADMAP_DATA.length]
        const id = `RDM-${String(i + 100).padStart(3, '0')}`
        const item: RoadmapItem = {
          ...base,
          id,
          title: `${base.title} — ${ROADMAP_SCOPES[i % ROADMAP_SCOPES.length]}`,
        }
        // 前 8 個 top row 補 sub-tasks(展示 nested row + drag canonical:top-level only)
        if (i < 8) {
          item.children = [
            { ...base, id: `${id}-1`, title: `${base.title}：介面設計與前端實作`, progress: Math.min(100, base.progress + 10), hours: Math.max(0, Math.floor(base.hours / 3)) },
            { ...base, id: `${id}-2`, title: `${base.title}：API 整合與 QA 驗收`, progress: Math.max(0, base.progress - 10), hours: Math.max(0, Math.floor(base.hours / 4)) },
          ]
        }
        arr.push(item)
      }
      return arr
    }, [])
    const [data, setData] = React.useState(bigData)
    const columns = useRoadmapColumns(idColumnWidth)
    const [search, setSearch] = React.useState('')
    const [selection, setSelection] = React.useState<string[]>([])
    // DataTable 收 DataTableSelection(跟 onSelectionChange 同型);這張表只用 include(沒有「選取全部 N 筆」),
    // ids 存在 state 給 BulkActionBar 用,傳給表格的物件用 useMemo 固定身分(每次 render 現做新物件 = 列快取每次失效)
    const tableSelection = React.useMemo<DataTableSelection>(() => ({ mode: 'include', ids: selection }), [selection])
    const [columnVisibility, setColumnVisibility] = React.useState<Record<string, boolean>>({})
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [filterTree, setFilterTree] = React.useState<FilterTree>(() => createEmptyFilterTree('flat'))
    // Issue 7:nested row expansion state(預設展開前 2 個 top-row 的 sub-tasks)
    const [expanded, setExpanded] = React.useState<ExpandedState>({ 'RDM-100': true, 'RDM-101': true })
    // 搜尋或篩選時另記一份展開:一找就全展開,找到的子任務才看得到;清掉之後回到原本的樣子
    const [foundExpanded, setFoundExpanded] = React.useState<ExpandedState>(true)
    const finding = !!search.trim() || isFilterTreeActive(filterTree)
    React.useEffect(() => setFoundExpanded(true), [search, filterTree])
    // Issue 7:column order(enableColumnReorder 用 controlled state,DnD 後 setColumnOrder)
    const [columnOrder, setColumnOrder] = React.useState<string[]>([])
    // 新增 / 刪除 / 匯出都真的有反應(之前工具列的「新增」「更多」、列尾 ⋯、批次「匯出」「移除」都沒有 onClick)
    const [creating, setCreating] = React.useState(false)
    const [deleting, setDeleting] = React.useState<{ ids: string[]; verb: '刪除' | '移除' } | null>(null)
    const removeRows = (ids: string[]) => {
      const drop = new Set(ids)
      // 沒動到的列(與底下沒變的子列)沿用原物件:表格只重畫資料換了的列(列資料的身分是列元素快取的鍵)
      const prune = (rows: RoadmapItem[]): RoadmapItem[] => {
        const next = rows.filter((r) => !drop.has(r.id)).map((r) => {
          const children = r.children ? prune(r.children) : r.children
          return children === r.children ? r : { ...r, children }
        })
        return next.length === rows.length && next.every((r, i) => r === rows[i]) ? rows : next
      }
      setData((prev) => prune(prev))
    }

    // Search consumer-side filter(per codex Q4.3「Search not a DataTable prop;
    // story implements consumer-side filtering」)。Filter / sort 走 TanStack state。
    const filteredData = React.useMemo(
      () => {
        const keyword = search.trim().toLowerCase()
        return keyword ? keepInTree(data, (r) => r.title.toLowerCase().includes(keyword) || r.id.toLowerCase().includes(keyword)) : data
      },
      [data, search]
    )
    const none = React.useMemo(() => !keepInTree(filteredData, (r) => evaluateTree(filterTree, r, baseColumns)).length, [filteredData, filterTree])
    const missing = noMatch('任務', search, isFilterTreeActive(filterTree))

    const handleCommit = (rowId: string, colId: string, value: unknown) => {
      // 只有改到的那一列(與它的祖先)換新物件,其餘沿用原物件:表格只重畫資料換了的列(列資料的身分是列元素快取的鍵)
      const updateRow = (rows: RoadmapItem[]): RoadmapItem[] => {
        const next = rows.map((r) => {
          if (r.id === rowId) return { ...r, [colId]: value }
          const children = r.children ? updateRow(r.children) : r.children
          return children === r.children ? r : { ...r, children }
        })
        return next.every((r, i) => r === rows[i]) ? rows : next
      }
      setData((prev) => updateRow(prev))
    }

    // Issue 7:enableRowDrag handler — top-level only(nested children 不可拖,per NestedRowsWithDrag canonical)
    const handleRowReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setData((prev) => {
        const sourceIdx = prev.findIndex((r) => r.id === sourceId)
        const targetIdx = prev.findIndex((r) => r.id === targetId)
        if (sourceIdx === -1 || targetIdx === -1) return prev
        const next = [...prev]
        const [moved] = next.splice(sourceIdx, 1)
        const adjustedTarget = next.findIndex((r) => r.id === targetId)
        const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
        next.splice(insertAt, 0, moved)
        return next
      })
    }

    // Issue 7:enableColumnReorder handler(對齊 ColumnReorder 那一則)
    const handleColumnReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
      setColumnOrder((prev) => {
        // 用既有 column accessorKey 順序作 fallback initial
        const accessorKeys = columns.map((c) => (c as any).accessorKey ?? (c as any).id) as string[]
        const base = prev.length > 0 ? prev : accessorKeys
        const next = base.filter((id) => id !== sourceId)
        const targetIdx = next.indexOf(targetId)
        if (targetIdx === -1) return prev
        const insertAt = position === 'before' ? targetIdx : targetIdx + 1
        next.splice(insertAt, 0, sourceId)
        return next
      })
    }

    // 2026-05-10(per user:操作列只要 ⋯ 一個 action(轉述)):3 buttons → 1 MoreVertical;⋯ 真的打開選單(複製連結 / 刪除)
    // useCallback:身分不跟著這個元件每次重畫而變 → 勾一列時表格只重畫那一列(傳行內函式也能用,代價是每列的操作格多重畫一次)
    // @overlay-open-skip: 既有的列操作選單原樣搬位置(2026-12-17 從 JSX 屬性抽成 useCallback),沒有新增浮層;這一則的 play 驗的是虛擬捲動
    const renderRowActions = React.useCallback((row: RoadmapItem) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多操作" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { void navigator.clipboard?.writeText(row.spec).catch(() => {}); toast({ title: `已複製 ${row.id} 的規格連結` }) }}>複製規格連結</DropdownMenuItem>
            {/* 拖曳的單指標替代路徑(BL-029):開了列拖曳又有自己的 ⋯ → 搬移項放進來(破壞性的刪除留在最後);子項目不能搬時它什麼都不畫 */}
            <DataTableRowMoveItems />
            <DropdownMenuSeparator />
            <DropdownMenuItem startIcon={Trash2} className="text-error" onClick={() => setDeleting({ ids: [row.id], verb: '刪除' })}>刪除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
    ), [])
    return (
      <div className="flex flex-col w-full h-screen bg-canvas">
        {/* 效能診斷面板:只有網址帶 `?perfdebug` 才出現(見 perf-debug-overlay.tsx 檔頭的來由)。 */}
        <PerfDebugOverlay />
        {/* Toolbar — 左 search / 右 ops(對齊 WithBulkActions 同一個 DataToolbar;規則 = action-bar.spec.md 七「搜尋框」);幾何住在 stories-helpers/scene/data-toolbar.tsx(2026-09-16)*/}
        <DataToolbar
          search={
            <Input
              size="sm"
              placeholder="搜尋 ID / 標題"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              startIcon={Search}
            />
          }
        >
          {/* 操作群 = Toolbar(同 WithBulkActions;BL-633):整條一站 + ← →、末端「⋯」= ToolbarOverflowMenu,放不下時依 priority 收進去 */}
          <Toolbar aria-label="排程操作">
            <ToolbarPanelItem priority={3} icon={Filter} label="篩選" active={isFilterTreeActive(filterTree)} width="hug">
              <DataTableFilterPanel
                columns={columns}
                value={filterTree}
                onChange={setFilterTree}
              />
            </ToolbarPanelItem>
            <ToolbarPanelItem priority={2} icon={ArrowUpDown} label="排序" active={sorting.length > 0} width="hug">
              {/* 沒有存預設排序 → 不傳 defaultSorting;「清除全部」在加排序那一排最右 */}
              <DataTableSortManager
                columns={columns}
                sorting={sorting}
                onSortingChange={setSorting}
              />
            </ToolbarPanelItem>
            <ToolbarPanelItem priority={1} icon={Eye} label="欄位顯示">
              {/* Issue 3(2026-05-10)+ F1 fix(2026-05-10):primitive
                  `<DataTableColumnVisibilityPanel>` + columnOrder/onColumnOrderChange wired
                  →  panel 內啟 drag handle(per user 抓:為什麼還會有偏移?為什麼沒 drag?(轉述))。
                  跟「批次操作」那一則同一種寫法:面板裡拖曳排欄序。 */}
              <DataTableColumnVisibilityPanel
                columns={columns.map((c) => ({
                  id: ((c as any).accessorKey ?? (c as any).id) as string,
                  label: typeof (c as any).header === 'string' ? (c as any).header : ((c as any).accessorKey ?? (c as any).id),
                }))}
                visibility={columnVisibility}
                onVisibilityChange={setColumnVisibility}
                columnOrder={columnOrder.length > 0 ? columnOrder : columns.map((c) => ((c as any).accessorKey ?? (c as any).id) as string)}
                onColumnOrderChange={setColumnOrder}
                defaultVisibility={PRODUCT_DEFAULT_ALL_VISIBLE}
              />
            </ToolbarPanelItem>
            <Button variant="primary" size="sm" startIcon={Plus} onClick={() => setCreating(true)}>新增</Button>
            <ToolbarOverflowMenu>
              <ToolbarExportItem exportCount={filteredData.length} />
            </ToolbarOverflowMenu>
          </Toolbar>
        </DataToolbar>

        {/* DataTable container — flex-1 min-h-0(撐滿 toolbar 跟 footer 之間 space) */}
        {/* 共同外層:焦點在批次操作列上按 Esc 清除選取(同「選取 + 批次操作」) */}
        <div className="flex flex-1 min-h-0 flex-col" onKeyDown={clearOnEscape(selection.length > 0, () => setSelection([]))}>
        <div className="flex-1 min-h-0 mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)] flex flex-col">
          <DataTable
            columns={columns}
            data={filteredData}
            maxHeight="100%"
            emptyState={missing.emptyState}
            inlineEdit
            selectable
            selection={tableSelection}
            onSelectionChange={(s) => setSelection(s.mode === 'include' ? s.ids : [])}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={setColumnVisibility}
            pinnedLeftColumns={['id']}
            // 2026-05-10:retire pinnedRightColumns(原 shipped boolean,user 拿掉「已出」欄位)
            // 2026-05-10 B4:啟 enableColumnResize(per user:Roadmap demo 應該要有欄寬調整(轉述))。
            // H2 fix:pinned 欄位右邊也可 resize(panel boundary col hot zone 可拖)。
            // H3:system cols + meta.resizable=false col 自動 lock 不允許拖。
            enableColumnResize
            enableRowDrag
            onRowReorder={handleRowReorder}
            enableColumnReorder
            onColumnReorder={handleColumnReorder}
            rowActions={renderRowActions}
            getRowId={(row) => row.id}
            onCellCommit={handleCommit}
            tableOptions={{
              state: {
                sorting,
                // 沒有生效條件時不交篩選狀態(同上一則範例的註解;500 列送出一格編輯時少跑一輪篩選)
                globalFilter: isFilterTreeActive(filterTree) ? filterTree : undefined,
                expanded: finding ? foundExpanded : expanded,
                ...(columnOrder.length > 0 ? { columnOrder } : {}),
              },
              onSortingChange: (updater) => {
                setSorting(typeof updater === 'function' ? updater(sorting) : updater)
              },
              onGlobalFilterChange: setFilterTree,
              globalFilterFn: (row, _columnId, t: FilterTree) => evaluateTree(t, row.original, baseColumns),
              // 子任務符合條件時,上層跟著留下來(同上面的搜尋)
              filterFromLeafRows: true,
              // Issue 7 nested rows:tree-table 啟用
              getSubRows: (row: RoadmapItem) => row.children,
              getRowCanExpand: (row) => Boolean(row.original.children?.length),
              onExpandedChange: finding ? setFoundExpanded : setExpanded,
            }}
          />
          <span role="status" className="sr-only">{none ? missing.title : ''}</span>
        </div>

        {/* Bulk action bar — 底部 chrome;沒有選取時它自己不畫,不用再包條件(bulk-action-bar.spec.md「Placement」) */}
        <BulkActionBar
          selection={selection}
          onClearSelection={() => setSelection([])}
          actions={
            <>
              {/* BulkActionBar 與兩顆鈕的長相不動,只接上反應:匯出 = 跳通知並清除選取;移除 = 先確認,確認後拿掉那幾列 */}
              <Button variant="tertiary" size="md" startIcon={Download} onClick={() => {
                toast({ title: `已開始匯出 ${selection.length} 個項目(CSV)` })
                setSelection([])
              }}>匯出</Button>
              <Button variant="tertiary" size="md" startIcon={Trash2} onClick={() => setDeleting({ ids: selection, verb: '移除' })}>移除</Button>
            </>
          }
        />
        </div>
        <Toaster />
        <NameFormDialog
          open={creating}
          onOpenChange={setCreating}
          title="新增項目"
          label="標題"
          placeholder="例:結帳流程改版 v3"
          submitLabel="新增"
          onSubmit={(title) => {
            setData((prev) => [{ ...ROADMAP_DATA[0], id: nextRoadmapId(prev), title, status: 'not-started', progress: 0, hours: 0, children: undefined }, ...prev])
            toast({ variant: 'success', title: '已新增項目' })
          }}
        />
        <ConfirmDeleteDialog
          open={deleting !== null}
          onOpenChange={(o) => { if (!o) setDeleting(null) }}
          title={deleting && deleting.ids.length > 1 ? `${deleting.verb} ${deleting.ids.length} 個項目?` : `${deleting?.verb ?? '刪除'}這個項目?`}
          confirmLabel={deleting?.verb ?? '刪除'}
          onConfirm={() => {
            const ids = deleting?.ids ?? []
            const verb = deleting?.verb ?? '刪除'
            removeRows(ids)
            setSelection((sel) => sel.filter((id) => !ids.includes(id)))
            toast({ variant: 'success', title: `已${verb} ${ids.length} 個項目` })
          }}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    // Virtualization perf invariant(fold-in 自原 RoadmapBigData play function,per codex Q-3):
    // 500 rows + height 100% → rendered rows 應 << 500(virtualizer 應只 render visible viewport
    // + overscan)。Threshold 100 height-aware:full-screen viewport(~1080px viewport)~ 25 visible
    // rows + overscan padding → 50-70 typical;遠 < 200 → virtualization work。
    await new Promise((r) => setTimeout(r, 300))
    const dataRows = canvasElement.querySelectorAll('[role="row"][data-row-index]')
    const visibleCount = dataRows.length
    if (visibleCount > 200) {
      throw new Error(`Virtualization broken:rendered ${visibleCount} rows,expected ≤ 200(viewport-aware)`)
    }
    if (visibleCount < 5) {
      throw new Error(`Virtualization too aggressive:rendered only ${visibleCount} rows`)
    }
  },
}

/* ── Feature-split perf budget story(2026-05-14 codex perf debate verdict;2026-06-12 deep-audit
   R2 重建 — 2026-05-17 stories 整併批次誤 retire,但 spec(data-table-scroll-performance.spec.md)「六之三」Case B
   仍指向本 story):──────────────────
   獨立 perf 量測 story — 同 Roadmap 13 cols rich-cell data(useRoadmapColumns SSOT),但**禁用**
   row drag / column reorder / column resize / selection / spreadsheet overlay,只保 inline edit
   view。目的:隔離 feature-stack 疊加 cost(SortableRowProvider / filter / sort / columnOrder
   state),驗證 rich cell 本體的捲動預算(門檻與量的條件見 data-table-scroll-performance.spec.md「六之三」)。**不動** RoadmapAllInOne demo IA(user 2026-05-10 directive 全合一)。
   重建版去掉原手刻說明 banner(px-loose + border-b border-divider = R9 chrome-header drift
   簽名,且量測 story 不需 chrome;說明留本註解)。 */
export const RoadmapPerfBudget: Story = {
  name: '效能預算量測',
  parameters: { layout: 'fullscreen' },
  tags: ['test-only'],
  render: () => {
    const bigData = React.useMemo(() => {
      const arr: RoadmapItem[] = []
      for (let i = 0; i < 500; i++) {
        const base = ROADMAP_DATA[i % ROADMAP_DATA.length]
        const id = `RDM-${String(i + 100).padStart(3, '0')}`
        arr.push({ ...base, id, title: `${base.title} — ${ROADMAP_SCOPES[i % ROADMAP_SCOPES.length]}` })
      }
      return arr
    }, [])
    const [data, setData] = React.useState(bigData)
    const columns = useRoadmapColumns()
    const handleCommit = (rowId: string, colId: string, value: unknown) => {
      setData((prev) => prev.map((r) => (r.id === rowId ? { ...r, [colId]: value } : r)))
    }
    return (
      <div className="mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
        <DataTable
          columns={columns}
          data={data}
          maxHeight={600}
          inlineEdit
          getRowId={(row) => row.id}
          onCellCommit={handleCommit}
        />
      </div>
    )
  },
}

export const WithPagination: StoryObj<{ pageNumbersOnly: boolean }> = {
  name: '分頁',
  args: { pageNumbersOnly: false },
  argTypes: { pageNumbersOnly: { name: '只有頁碼', control: 'boolean' } },
  parameters: {
    controls: { include: ['只有頁碼'] },
    // 參數說明放 docs、用人話寫(之前兩段 prop 名稱與實作術語印在畫布上)
    docs: { description: { story: '128 筆訂單每頁顯示 20 筆，共 7 頁。調整每頁筆數後會回到第一頁。總筆數和每頁筆數選單要另外開啟，切換「只有頁碼」看沒開的樣子。' } },
  },
  render: ({ pageNumbersOnly }) => (
    <div className="mx-[var(--layout-space-loose)] my-[var(--layout-space-loose)]">
      <DataTable
        columns={orderColumns}
        data={ORDER_ROWS}
        pagination={pageNumbersOnly ? { pageSize: 20 } : { pageSize: 20, pageSizeOptions: [10, 20, 50], showTotal: true }}
        getRowId={(row) => row.id}
      />
    </div>
  ),
}

// ── 三個狀態面板的標題列右側按鈕位(測試;閘 scripts/gates/browser/overlay-header-actions-invariant.mjs)──
// 面板放在 Popover 根(不開浮層)裡,前兩格傳 onClose(選填的通知)、後兩格不傳,× 都要在;並給一份與目前不同的預設(defaultSorting / defaultValue),讓「恢復預設 + 分隔線 + ×」三者都在;
// 欄位顯示面板的標題列 = PopoverHeader + actions,與 overlay-surface「標題列右側按鈕位(測試)」的 popover-header 那格同一條路徑,不在這裡重複
//(它的 footer 一展開就讓 overlay-footer-gutter 閘假紅:列是無 role 的 div、閘認不得,改回 body 左緣比 —— 已記 found.md)。
// 規則 = overlay-surface.spec.md「SurfaceHeader」右側按鈕位(分隔線由 SurfaceHeader 放,兩側各 12)。
export const HeaderActionsFixture: Story = {
  name: '面板標題列右側按鈕位',
  tags: ['test-only'],
  render: function Render() {
    const [sorting, setSorting] = React.useState<SortingState>([{ id: 'name', desc: false }])
    const [tree, setTree] = React.useState<FilterTree>(() => ({
      mode: 'flat', conjunction: 'and',
      children: [{ kind: 'cond', id: 'c1', field: 'name', op: 'contains', value: 'phone' }],
    }))
    const shell = 'overflow-hidden rounded-md border border-border bg-surface-raised'
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <div data-case="sort" data-expect="actions,dismiss" className={`w-[480px] ${shell}`}>
          <Popover>
            <DataTableSortManager columns={[...FILTER_COLUMNS]} sorting={sorting} onSortingChange={setSorting} defaultSorting={[{ id: 'updatedAt', desc: true }]} onClose={() => {}} />
          </Popover>
        </div>
        <div data-case="filter" data-expect="actions,dismiss" className={`w-[640px] ${shell}`}>
          <Popover>
            <DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={tree} onChange={setTree} defaultValue={createEmptyFilterTree('flat')} onClose={() => {}} />
          </Popover>
        </div>
        {/* 沒傳 onClose:× 照樣在(M23(f);2026-11-10 前以 onClose 有無當 × 的渲染閘,這兩格少了分隔線與 ×) */}
        <div data-case="sort-no-onclose" data-expect="actions,dismiss" className={`w-[480px] ${shell}`}>
          <Popover>
            <DataTableSortManager columns={[...FILTER_COLUMNS]} sorting={sorting} onSortingChange={setSorting} defaultSorting={[{ id: 'updatedAt', desc: true }]} />
          </Popover>
        </div>
        <div data-case="filter-no-onclose" data-expect="actions,dismiss" className={`w-[640px] ${shell}`}>
          <Popover>
            <DataTableFilterPanel columns={[...FILTER_COLUMNS]} value={tree} onChange={setTree} defaultValue={createEmptyFilterTree('flat')} />
          </Popover>
        </div>
      </div>
    )
  },
}

// 第一行對齊夾具(test-only,2026-11-28 BL-045):給 scripts/gates/browser/data-table-invariants.mjs I14(每格第一行中線、單行列高)
// 與 I1–I4(進編輯第一行位移)量 —— 一張表、組合由量測腳本經 `tblcfg` 網址參數 / window.__tblSet 換(_first-line-fixture.tsx)。
export const FirstLineMatrix: Story = {
  name: '第一行對齊夾具',
  tags: ['test-only'],
  render: () => <FirstLineFixture />,
}

// 放進 Field 的寬度夾具(test-only,2026-12-01 BL-123):給 scripts/gates/browser/data-table-in-field-width-invariant.mjs 量表格最外層寬 = Field 控件列寬
//(直排 / 標籤在左 / 有分頁列)、consumer 寫寬照 consumer、不在 Field 裡照舊依內容寬(_in-field-width-fixture.tsx;data-table.spec.md「十之一、放進 Field」)。
export const InFieldWidthContract: Story = {
  name: '放進 Field 的寬度驗證',
  tags: ['test-only'],
  render: () => <InFieldWidthFixture />,
}

// 量測依據 avatar-anchor-box-inventory.json, data-table-scrollbar-visibility-inventory.json
export const SelectionSingleMode: Story = {
  name: '單選模式',
  tags: ['test-only'],
  render: () => <ProductSelection mode="single" />,
}
