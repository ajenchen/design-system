import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { Trash2, Archive, Tag as TagIcon, MoveRight, Download } from 'lucide-react'
import { BulkActionBar } from './bulk-action-bar'
import { Button } from '@/design-system/components/Button/button'
import { Alert } from '@/design-system/components/Alert/alert'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'

const meta: Meta<typeof BulkActionBar> = {
  title: 'Design System/Components/BulkActionBar/展示',
  tags: ['autodocs'],
  component: BulkActionBar,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在使用者選取多筆資料後顯示選取數量與批次操作，並可清除選取。表格或清單進入批次處理狀態時使用，動作一律維持次要視覺重量。' } },
  },
}
export default meta
type Story = StoryObj<typeof BulkActionBar>

// 真實業務 scenario:Email inbox 多選後的批次操作
export const Default: Story = {
  name: '基本',
  render: () => {
    const [selection, setSelection] = useState<string[]>(['mail-1', 'mail-2', 'mail-3'])
    return (
      <BulkActionBar
        selection={selection}
        onClearSelection={() => setSelection([])}
        actions={
          <>
            <Button variant="tertiary" size="md" startIcon={Archive}>封存</Button>
            <Button variant="tertiary" size="md" startIcon={TagIcon}>加標籤</Button>
            <Button variant="tertiary" size="md" startIcon={MoveRight}>移動</Button>
            <Button variant="tertiary" size="md" startIcon={Trash2}>刪除</Button>
          </>
        }
      />
    )
  },
}

// @story-history: WithFilterHidden(selection=3 + hiddenByFilter=2)retired 2026-07-17 per audit Dim 24 —
//   principles.stories.tsx HintBannerRule 第三 Rule 已用同情境(selection 3 + hiddenByFilter=2)且多教「filter hidden
//   inline 進 count 區、不開 hint banner」規則;展示版無新增約束(earn-existence 2-test 雙 NO)→ retire。
//   hiddenByFilter inline 呈現 canonical home = principles HintBannerRule。

// Hint banner via Alert primitive(擴 dataset 提示)— 對齊 ref 圖
// hint banner 唯一 trigger condition:本頁全選 + 還有 dataset 沒選到
export const WithExtendDatasetHint: Story = {
  name: '提示擴選整個資料集',
  render: () => {
    const TOTAL = 5370
    const VISIBLE = 50
    const [selection, setSelection] = useState<string[]>(
      Array.from({ length: VISIBLE }, (_, i) => `file-${i}`)
    )
    const [allSelected, setAllSelected] = useState(false)
    // **NEW fix(2026-05-04)**:Alert 必跟著 selection.length 一起 hide,否則「清除選取項目」
    // 後 selection=0 但 Alert 仍 render → 怪 state「已選取本頁全部 0 個」
    return (
      <div className="flex flex-col">
        {selection.length > 0 && (
        <Alert
          variant="info"
          placement="fixed"
          dismissible={false}
          title={
            allSelected ? (
              <>
                已選取全部 {TOTAL} 個項目。{' '}
                {/* @anatomy-exempt-next: 句中文字連結「清除選取項目」(2026-05 既有設計)。BulkActionBar 元件與範例的長相 user 說過原本正確、不要改壞(原話在 bulk-action-bar.anatomy.stories.tsx 檔頭);改成 Alert endContent 的 xs tertiary 按鈕要等 user 決定(BL-379 H-02,2026-12-10 還原) */}
                <button
                  type="button"
                  onClick={() => { setSelection([]); setAllSelected(false) }}
                  className="text-primary hover:text-primary-hover focus-visible:focus-ring-inset rounded-md"
                >
                  清除選取項目
                </button>
              </>
            ) : (
              <>
                已選取本頁全部 {selection.length} 個。{' '}
                {/* @anatomy-exempt-next: 句中文字連結「點此選取全部」(2026-05 既有設計)。理由同上一則:範例長相的改動沒有 user 同意前不動(user 原話在 bulk-action-bar.anatomy.stories.tsx 檔頭),統一畫法等 user 決定(BL-379 H-02) */}
                <button
                  type="button"
                  onClick={() => setAllSelected(true)}
                  className="text-primary hover:text-primary-hover focus-visible:focus-ring-inset rounded-md"
                >
                  點此選取全部 {TOTAL} 個項目
                </button>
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
          onClearSelection={() => { setSelection([]); setAllSelected(false) }}
          actions={
            <>
              <Button variant="tertiary" size="md" startIcon={Download}>下載</Button>
              <Button variant="tertiary" size="md" startIcon={Trash2}>刪除</Button>
            </>
          }
        />
      </div>
    )
  },
}

// 空 selection:回傳 null,不佔 layout
export const EmptySelectionHidden: Story = {
  name: '無選取時自動藏',
  render: () => (
    <div className="text-caption text-fg-muted">
      selection=[] → BulkActionBar 回傳 null,<strong>不佔 layout</strong>(對齊禁止事項 #3)
      <div className="mt-[var(--layout-space-tight)] border border-dashed border-border p-[var(--layout-space-loose)]">
        <BulkActionBar selection={[]} actions={<Button variant="tertiary" size="md">封存</Button>} />
        ↑ 這裡 BulkActionBar 完全不渲染
      </div>
    </div>
  ),
}

/**
 * 焦點接力(2026-09-29 待辦總帳 N46 子項;spec「a11y 預設」):鍵盤使用者從列的勾選框 Tab 進批次列、按下「清除選取」後,
 * 本列整個卸載 —— 焦點不掉到 body,還給進入前的那個勾選框。test-only:以 play 當閘(story-demo-focus 閘會載入每支 story
 * 並跑 play,斷言不成立就紅);對照組 = 先驗證 Tab 真的停在「清除選取」上,再驗證清除後焦點回到同一個勾選框。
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
          actions={<Button variant="tertiary" size="md" startIcon={Download}>下載</Button>}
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
    await userEvent.keyboard('{Enter}')
    await expect(canvas.queryByRole('group', { name: '批次操作' })).toBeNull()
    await expect(document.activeElement).toBe(last)
  },
}
