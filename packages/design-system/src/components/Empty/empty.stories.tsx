// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#EmptyState — 前兩則的空狀態放在 DataTable 真正的住處(同款空狀態寫法)
// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithForm — 「建立任務」對話框照「建立專案」表單版面(Field 直排)
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SearchX, Lock, Inbox, Search, X } from 'lucide-react'
import { Empty } from './empty'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { Input } from '@/design-system/components/Input/input'
import { Field, FieldError, FieldLabel, useFormValidation } from '@/design-system/components/Field/field'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ORDER_ROWS, orderColumns } from '@/design-system/stories-helpers/data/order-table'

const meta: Meta<typeof Empty> = {
  title: 'Design System/Components/Empty/展示',
  component: Empty,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '確定沒有可顯示的內容時，用 Empty 說明原因與下一步。仍在載入時用 Skeleton 或 CircularProgress。頁面裡的一區載入失敗用 Alert，整頁都載入不出來才用 Empty 加「重新載入」。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof Empty>

// 每一則的按鈕都做它說的那件事(稽核 L020:清除篩選 → 清單恢復、建立 → 開 Dialog;user 2026-09-08 F-S2 看得到的按鈕都要能動)。
// 前兩則放在 Empty 真正的住處 —— DataTable 的空狀態(empty.spec.md「現有消費者」DataTable 列)。
// 這兩則的動作放在表格上方(搜尋框的清除鈕、工具列的「建立任務」),空狀態只寫說明。DataTable 的空狀態裡也能放按鈕,見 DataTable 展示「空狀態」。

/* ── 搜尋無結果:訂單表搜客戶,清除搜尋 → 清單回來 ─────────────────────────── */
function OrderSearch() {
  const [query, setQuery] = React.useState('Hooli')
  const rows = ORDER_ROWS.slice(0, 6).filter((r) => r.customer.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    // 搜尋框 → 表格 = tight(搜尋的值驅動下面的清單 = functional 交互,layoutSpace.spec.md「具體推導 walkthrough」範例 2)
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xl">
      <div className="max-w-xs">
        {/* 清除鈕 = Input 的 endAction(input.spec.md「endAction 的常見模式」表的「清除內容」列:有值時出現、清空後消失) */}
        <Input
          size="sm"
          aria-label="搜尋客戶"
          placeholder="搜尋客戶"
          startIcon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          endAction={query ? { icon: X, label: '清除搜尋', onClick: () => setQuery('') } : undefined}
        />
      </div>
      {/* aria-live + 標題帶搜尋詞:結果變空時讀屏念得出來(empty.spec.md「A11y 預設」搜尋無結果那一列) */}
      <div aria-live="polite">
        <DataTable
          columns={orderColumns}
          data={rows}
          getRowId={(r) => r.id}
          maxHeight="none"
          emptyState={
            <Empty
              icon={SearchX}
              title={`找不到符合「${query.trim()}」的訂單`}
              description="換個客戶名稱，或清除搜尋查看全部訂單。"
            />
          }
        />
      </div>
    </div>
  )
}

export const SearchNoResults: Story = {
  name: '搜尋無結果',
  parameters: { docs: { description: { story: '標題寫出搜尋詞，讓人確認自己找的是什麼。清除搜尋後，訂單會回來。' } } },
  render: () => <OrderSearch />,
}

/* ── 空清單:這個 Sprint 還沒有任務,建立任務 → 表格出現第一筆 ───────────────── */
type SprintTask = { id: string; title: string; status: string }
const TASK_COLUMNS: DataTableColumnDef<SprintTask>[] = [
  { accessorKey: 'title', header: '任務' },
  { accessorKey: 'status', header: '狀態' },
]

function SprintBacklog() {
  const [tasks, setTasks] = React.useState<SprintTask[]>([])
  const [open, setOpen] = React.useState(false)
  // 對話框裡的表單同 Dialog 展示「表單」:走 useFormValidation、沒有 <form>(footer 鈕呼叫 handleSubmit)、打開那一刻 reset、送出成功 Toast 再關。
  // 需要填的只有任務名稱 → 空白時「建立」停用(form-validation.spec.md「Submit Button 狀態」第三列;hook 的 soleRequiredField 算)
  const form = useFormValidation({
    initialValues: { title: '' },
    soleRequiredField: 'title',
    validate: { title: (v) => (String(v ?? '').trim() ? undefined : '任務名稱必填') },
    onSubmit: (values) => {
      setTasks((list) => [...list, { id: `task-${list.length + 1}`, title: String(values.title).trim(), status: '待處理' }])
      toast({ variant: 'success', title: '任務已建立' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    setOpen(next)
  }
  return (
    // 工具列 → 表格 = tight(工具列的動作直接作用在這張表 = functional 交互,layoutSpace.spec.md「具體推導 walkthrough」toolbar → table)
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xl">
      {/* 這一列沒有標題 → 靠左、primary 最左(action-bar.spec.md「對齊方向的決定」) */}
      <ButtonGroup>
        <Button variant="primary" onClick={() => handleOpenChange(true)}>建立任務</Button>
      </ButtonGroup>
      <DataTable
        columns={TASK_COLUMNS}
        data={tasks}
        getRowId={(r) => r.id}
        maxHeight="none"
        emptyState={
          <Empty
            icon={Inbox}
            title="這個 Sprint 還沒有任務"
            description="點上方「建立任務」，加入第一筆工作。"
          />
        }
      />
      <Dialog open={open} onOpenChange={handleOpenChange}>
        {/* 只有一個欄位(任務名稱)→ sm(dialog.spec.md「寬度檔位」) */}
        <DialogContent height="hug" width="sm">
          <DialogHeader>
            <DialogTitle>建立任務</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field required invalid={!!form.errors.title}>
              <FieldLabel>任務名稱</FieldLabel>
              <Input placeholder="例:結帳頁加入 Apple Pay" {...form.getInputProps('title')} />
              <FieldError>{form.errors.title}</FieldError>
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">取消</Button>
            </DialogClose>
            <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>建立</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const NoTasks: Story = {
  name: '空清單',
  parameters: { docs: { description: { story: '說明寫出第一步和按鈕的位置。建立任務後，提示就換成清單。' } } },
  render: () => (
    <>
      {/* Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個) */}
      <Toaster />
      <SprintBacklog />
    </>
  ),
}

/* ── 權限不足 ─────────────────────────────────────────────────────── */
export const NoPermission: Story = {
  name: '權限不足',
  render: () => (
    <>
      <Toaster />
      {/* 區塊卡片:左右 = 版面間距 loose(layoutSpace.spec.md 規則 1);上下由 Empty placement="framed" 給(empty.spec.md「垂直定位」) */}
      <div className="border border-border rounded-md px-[var(--layout-space-loose)] max-w-md">
        <Empty
          placement="framed"
          icon={Lock}
          title="你沒有檢視這個專案的權限"
          description="請向專案擁有者申請存取權。核准後，你會收到通知信。"
          action={<Button variant="tertiary" onClick={() => toast({ variant: 'success', title: '已通知專案擁有者' })}>聯絡擁有者</Button>}
        />
      </div>
    </>
  ),
}
