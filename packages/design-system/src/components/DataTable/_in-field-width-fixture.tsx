// 「DataTable 放進 Field」的寬度量測夾具(test-only;data-table.stories.tsx「放進 Field 的寬度驗證」渲染它;2026-12-01 BL-123)。
// 只服務自動量測:scripts/gates/browser/data-table-in-field-width-invariant.mjs 逐格量表格最外層的寬 vs Field 控件列的寬。
// 規則出處:data-table.spec.md「十之一、放進 Field」;Field 的控件排法 = field.spec.md「Control area:Inline vs Block」。
// 每格包一層 data-in-field-case 給閘定位;欄寬刻意設得比容器窄(160 / 120 / 100,容器 560),依內容寬時整張實測 385
//(每欄量到 161 / 121 / 101 + 左右框 2;2026-12-01 規格核對),修前縮成這個寬看得出來。閘不寫死這個數,只問有沒有撐到控件列 / 容器寬。
//
// ── 消費的 SSOT ──
// - DataTable(本資料夾 data-table.tsx;在 Field 裡 = 整塊控件、寬 = 控件列寬)
// - Field / FieldLabel / FieldDescription(Field 版面:直排、標籤在左兩種)
import { DataTable, type DataTableColumnDef } from './data-table'
import { Field, FieldDescription, FieldLabel } from '@/design-system/components/Field/field'

type Subtask = { id: string; title: string; assignee: string; due: string }
const SUBTASKS: Subtask[] = [
  { id: 's1', title: '確認發表會場地', assignee: 'Betty Wu', due: '2026-12-03' },
  { id: 's2', title: '寄出客戶邀請函', assignee: 'Charlie Lee', due: '2026-12-05' },
  { id: 's3', title: '準備展示簡報', assignee: 'Alan Chen', due: '2026-12-08' },
]
const COLUMNS: DataTableColumnDef<Subtask>[] = [
  { accessorKey: 'title', header: '子任務', meta: { type: 'string', width: 160 } },
  { accessorKey: 'assignee', header: '指派人', meta: { type: 'string', width: 120 } },
  { accessorKey: 'due', header: '截止日', meta: { type: 'string', width: 100 } },
]
const table = (extra?: { className?: string; pagination?: { pageSize: number } }) => (
  <DataTable columns={COLUMNS} data={SUBTASKS} getRowId={(r) => r.id} maxHeight="none" aria-label="子任務" {...extra} />
)

export function InFieldWidthFixture() {
  return (
    <div className="flex w-[560px] flex-col gap-[var(--layout-space-loose)]">
      {/* 直排(標籤在上):表格寬 = 控件列寬,欄寬長滿 */}
      <div data-in-field-case="vertical">
        <Field>
          <FieldLabel>子任務</FieldLabel>
          <FieldDescription>建立任務時一起建立的子任務</FieldDescription>
          {table()}
        </Field>
      </div>
      {/* 標籤在左:同上(控件列在第二欄) */}
      <div data-in-field-case="horizontal">
        <Field orientation="horizontal" labelWidth={96}>
          <FieldLabel>子任務</FieldLabel>
          {table()}
        </Field>
      </div>
      {/* 有分頁列:最外層(表格 + 分頁列那一層)撐滿 */}
      <div data-in-field-case="paginated">
        <Field>
          <FieldLabel>子任務</FieldLabel>
          {table({ pagination: { pageSize: 2 } })}
        </Field>
      </div>
      {/* consumer 顯式寫寬:照 consumer(field.tsx 控件排法「consumer 顯式指定 > primitive 自我宣告」) */}
      <div data-in-field-case="consumer-width">
        <Field>
          <FieldLabel>子任務</FieldLabel>
          {table({ className: 'w-80' })}
        </Field>
      </div>
      {/* 不在 Field 裡、放在橫排 flex 裡:不受影響,照舊依內容寬 */}
      <div data-in-field-case="outside-field" className="flex">
        {table()}
      </div>
    </div>
  )
}
