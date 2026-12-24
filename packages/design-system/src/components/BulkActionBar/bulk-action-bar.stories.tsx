// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions(「表格的批次操作」的表格照它:勾選欄 + 受控 selection,批次操作列接在表格下面)
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { Archive, Download, FolderInput, Tag, Trash2, UserPlus } from 'lucide-react'
import { BulkActionBar } from './bulk-action-bar'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Alert } from '@/design-system/components/Alert/alert'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { StatusInfoIcon } from '@/design-system/patterns/element-anatomy/status-icon'

const meta: Meta<typeof BulkActionBar> = {
  title: 'Design System/Components/BulkActionBar/展示',
  tags: ['autodocs'],
  component: BulkActionBar,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在清單或表格中勾選資料後，顯示選取總數和可用的批次動作。搜尋與排序留在常駐工具列。範例用通知模擬操作結果。' } },
  },
}
export default meta
/** 只給展示用的開關(Controls 切同一個畫面的條件):表格區塊的寬度 */
type DemoArgs = { tableWidth?: 'narrow' | 'wide' }
type Story = StoryObj<DemoArgs>

const READ_MAIL = ['mail-1', 'mail-2', 'mail-3']

interface Issue { id: string; title: string; assignee: string }
const ISSUES: Issue[] = [
  { id: 'WEB-218', title: '結帳頁在手機上看不到折扣碼欄位', assignee: '林怡君' },
  { id: 'WEB-221', title: '匯出報表缺少時區', assignee: '陳柏翰' },
  { id: 'WEB-224', title: '通知信標題出現亂碼', assignee: '未指派' },
  { id: 'WEB-230', title: '搜尋結果排序不穩定', assignee: '未指派' },
  { id: 'WEB-233', title: '登入後沒有回到原頁', assignee: '張雅婷' },
]
const ISSUE_COLUMNS: DataTableColumnDef<Issue>[] = [
  { accessorKey: 'id', header: '編號', meta: { width: 100 } },
  { accessorKey: 'title', header: '標題', meta: { width: 280 } },
  { accessorKey: 'assignee', header: '負責人', meta: { width: 120 } },
]

// 放不下就收進「⋯」(bulk-action-bar.spec.md「寬度邊界」):actions 照平常寫一串 Button,不用另外設定
export const CollapsesWhenNarrow: Story = {
  name: '表格的批次操作',
  args: { tableWidth: 'narrow' },
  argTypes: { tableWidth: { name: '表格寬度', control: { type: 'inline-radio', labels: { narrow: '窄', wide: '寬' } }, options: ['narrow', 'wide'] } },
  parameters: {
    controls: { include: ['表格寬度'] },
    docs: { description: { story: '勾選議題才會出現操作列，全部取消就收起。放不下的動作從最後一顆起收進「⋯」，重要的排在前面。把「表格寬度」切到寬，就能看到全部動作。' } },
  },
  render: ({ tableWidth }) => {
    const [selection, setSelection] = useState<string[]>(['WEB-218', 'WEB-221', 'WEB-224'])
    const run = (done: string) => () => {
      toast({ variant: 'success', title: `已將 ${selection.length} 個議題${done}` })
      setSelection([])
    }
    return (
      <div className={tableWidth === 'wide' ? 'flex flex-col w-full max-w-[960px]' : 'flex flex-col w-full max-w-[400px]'}>
        {/* 表格左右與底部各留 loose,操作列橫跨整寬(layoutSpace.spec.md「Page 情境」) */}
        <div className="mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
          <DataTable data={ISSUES} columns={ISSUE_COLUMNS} getRowId={(row) => row.id} selectable selection={{ mode: 'include', ids: selection }} onSelectionChange={(next) => setSelection(next.mode === 'include' ? next.ids : ISSUES.map((issue) => issue.id).filter((id) => !next.excluded.includes(id)))} maxHeight="none" />
        </div>
        <BulkActionBar
          selection={selection}
          onClearSelection={() => setSelection([])}
          actions={
            <>
              <Button variant="tertiary" size="md" startIcon={UserPlus} onClick={run('指派給我')}>指派給我</Button>
              <Button variant="tertiary" size="md" startIcon={Tag} onClick={run('加上「本週處理」標籤')}>加標籤</Button>
              <Button variant="tertiary" size="md" startIcon={FolderInput} onClick={run('移到「官網改版」')}>移到專案</Button>
              <Button variant="tertiary" size="md" startIcon={Download} onClick={() => toast({ title: `正在下載 ${selection.length} 個議題` })}>下載</Button>
              <Button variant="tertiary" size="md" startIcon={Archive} onClick={run('封存')}>封存</Button>
              <Button variant="tertiary" size="md" startIcon={Trash2} disabled disabledReason="只有專案管理員可以刪除議題">刪除</Button>
            </>
          }
        />
        <Toaster />
      </div>
    )
  },
}

// BL-452 已把 hiddenByFilter / labels.hiddenSuffix 整個拿掉。選取數量一律用總數，篩選結果不另計。
// 只供量測(overlay-header-actions-invariant.mjs 量清除鈕與動作的間距):讀者看「表格的批次操作」
export const Default: Story = {
  name: '選取與清除郵件',
  tags: ['test-only'],
  render: () => {
    const [selected, setSelected] = useState(true)
    const clear = () => setSelected(false)
    const archive = () => {
      clear()
      toast({ variant: 'success', title: `已封存 ${READ_MAIL.length} 封郵件` })
    }
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <Checkbox checked={selected} onCheckedChange={(checked) => setSelected(checked === true)} label="選取所有已讀郵件（3 封）" />
        <BulkActionBar
          selection={selected ? READ_MAIL : []}
          onClearSelection={clear}
          actions={
            <>
              <Button variant="tertiary" size="md" startIcon={Download} onClick={() => toast({ title: `正在下載 ${READ_MAIL.length} 封郵件` })}>下載</Button>
              <Button variant="tertiary" size="md" startIcon={Archive} onClick={archive}>封存</Button>
            </>
          }
        />
        <Toaster />
      </div>
    )
  },
}

// 千分位:提示列與通知的數字跟元件預設字「已選 5,370 項」同一種寫法
const formatCount = (n: number) => n.toLocaleString('zh-TW')

// 擴選提示列(bulk-action-bar.spec.md「擴選提示列」是唯一住處;DataTable「選取 + 批次操作」同一種寫法,閘 scripts/gates/static/bulk-select-hint-invariant.mjs):
// 灰底 Alert(neutral)+ 前綴 StatusInfoIcon + 句中的動作連結 Button variant="link" inline(user 2026-12-10「提示改成灰底加句中連結，然後提示要有前綴 info icon」)。
// 唯一出現條件:本頁全選 + 資料集還有沒選到的
export const WithExtendDatasetHint: Story = {
  name: '提示擴選整個資料集',
  render: () => {
    const TOTAL = 5370
    const VISIBLE = 50
    const [selected, setSelected] = useState(true)
    const [allSelected, setAllSelected] = useState(false)
    const selection = selected ? Array.from({ length: VISIBLE }, (_, i) => `file-${i}`) : []
    const clear = () => { setSelected(false); setAllSelected(false) }
    const count = allSelected ? TOTAL : selection.length
    return (
      <div className="flex flex-col">
        {!selected && <Button variant="tertiary" onClick={() => setSelected(true)}>選取本頁 {VISIBLE} 個項目</Button>}
        {selected && (
          <Alert
            variant="neutral"
            icon={StatusInfoIcon}
            placement="fixed"
            dismissible={false}
            title={
              allSelected ? (
                <>
                  已選取全部 {formatCount(TOTAL)} 個項目。{' '}
                  <Button variant="link" inline onClick={clear}>清除選取項目</Button>
                </>
              ) : (
                <>
                  已選取本頁全部 {selection.length} 個。{' '}
                  <Button variant="link" inline onClick={() => setAllSelected(true)}>點此選取全部 {formatCount(TOTAL)} 個項目</Button>
                </>
              )
            }
          />
        )}
        {/* 2026-05-13 fix(user 抓 Alert「已選 5370」但 BulkActionBar 顯「已選 50」):
            allSelected 時 totalSelected={TOTAL} 同步 count = 5370,標準 extend-dataset 慣用組合 */}
        <BulkActionBar
          selection={selection}
          totalSelected={allSelected ? TOTAL : undefined}
          onClearSelection={clear}
          actions={
            <Button variant="tertiary" size="md" startIcon={Download} onClick={() => toast({ title: `正在下載 ${formatCount(count)} 個項目` })}>下載</Button>
          }
        />
        <Toaster />
      </div>
    )
  },
}

/**
 * 焦點接力(2026-09-29 待辦總帳 N46 子項;spec「a11y 預設」):鍵盤使用者從列的勾選框 Tab 進批次列、按下「清除選取」後,
 * 本列整個卸載 —— 焦點不掉到 body,還給進入前的那個勾選框。test-only:以 play 當閘(story-demo-focus 閘會載入每支 story
 * 並跑 play,斷言不成立就紅);對照組 = 先驗證 Tab 真的停在「清除選取」上,再驗證清除後焦點回到同一個勾選框。
 * 2026-12-19 BL-633 加工具列鍵盤:清除 + 下載 + 封存 = 3 顆(W3C APG Toolbar「Use toolbar as a grouping element only if the group contains 3 or more controls.」https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)→ 「下載」不在 Tab 路上、→ 換到「下載」、← 回到「清除選取」(整條一個 Tab 停點,keyboard-model-canonical.md「工具列」)。
 */
export const FocusReturnsAfterClear: Story = {
  name: '清除後焦點回到勾選框',
  tags: ['test-only'],
  parameters: { demoFocus: 'keep' },
  render: () => {
    const [selection, setSelection] = useState<string[]>(['doc-1', 'doc-2'])
    const docs = [
      { id: 'doc-1', name: 'Q3 財報' },
      { id: 'doc-2', name: '合約範本 v4' },
    ]
    return (
      <div className="flex flex-col gap-2">
        <ul className="flex flex-col gap-1">
          {docs.map((doc) => (
            <li key={doc.id} className="flex items-center gap-2 text-body">
              <Checkbox
                aria-label={`選取 ${doc.name}`}
                checked={selection.includes(doc.id)}
                onCheckedChange={(next) => setSelection((prev) => (next === true ? [...prev, doc.id] : prev.filter((id) => id !== doc.id)))}
              />
              <span>{doc.name}</span>
            </li>
          ))}
        </ul>
        <BulkActionBar
          selection={selection}
          onClearSelection={() => setSelection([])}
          actions={<><Button variant="tertiary" size="md" startIcon={Download}>下載</Button><Button variant="tertiary" size="md" startIcon={Archive}>封存</Button></>}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const last = canvas.getByRole('checkbox', { name: '選取 合約範本 v4' })
    last.focus()
    await expect(document.activeElement).toBe(last)
    await userEvent.tab()
    const clear = canvas.getByRole('button', { name: '清除選取' })
    await expect(document.activeElement).toBe(clear)
    // 工具列:「下載」不在 Tab 路上(-1),→ 才到得了;← 回來
    const download = canvas.getByRole('button', { name: '下載' })
    await expect(download.getAttribute('tabindex')).toBe('-1')
    await userEvent.keyboard('{ArrowRight}')
    await expect(document.activeElement).toBe(download)
    await userEvent.keyboard('{ArrowLeft}')
    await expect(document.activeElement).toBe(clear)
    await userEvent.keyboard('{Enter}')
    await expect(canvas.queryByRole('toolbar', { name: '批次操作' })).toBeNull()
    await expect(document.activeElement).toBe(last)
  },
}
