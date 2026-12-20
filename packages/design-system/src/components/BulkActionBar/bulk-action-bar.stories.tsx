import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { Trash2, Archive, Tag as TagIcon, MoveRight, Download, Info } from 'lucide-react'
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
    docs: { description: { component: '在清單或表格中勾選資料後，顯示選取總數和可用的批次動作。搜尋與排序不依賴選取，留在常駐工具列。' } },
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
//   2026-12-12(0.1.0-beta.162,BL-452):hiddenByFilter / labels.hiddenSuffix 整個拿掉(user 原話與依據 → spec「API」),
//   principles HintBannerRule 那一則同時刪除;count 一律顯示選取總數。

// 擴選提示列(bulk-action-bar.spec.md「擴選提示列」是唯一住處;DataTable「選取 + 批次操作」同一種寫法,閘 scripts/gates/static/bulk-select-hint-invariant.mjs):
// 灰底 Alert(neutral)+ 前綴 Info 圖示 + 句中的動作連結 Button variant="link" inline(user 2026-12-10「提示改成灰底加句中連結，然後提示要有前綴 info icon」)。
// 唯一出現條件:本頁全選 + 資料集還有沒選到的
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
          variant="neutral"
          icon={Info}
          placement="fixed"
          dismissible={false}
          title={
            allSelected ? (
              <>
                已選取全部 {TOTAL} 個項目。{' '}
                <Button variant="link" inline onClick={() => { setSelection([]); setAllSelected(false) }}>清除選取項目</Button>
              </>
            ) : (
              <>
                已選取本頁全部 {selection.length} 個。{' '}
                <Button variant="link" inline onClick={() => setAllSelected(true)}>點此選取全部 {TOTAL} 個項目</Button>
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
  render: () => {
    const [selected, setSelected] = useState(false)
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <Checkbox checked={selected} onCheckedChange={(checked) => setSelected(checked === true)} label="選取所有已讀郵件（3 封）" />
        <BulkActionBar
          selection={selected ? ['mail-1', 'mail-2', 'mail-3'] : []}
          onClearSelection={() => setSelected(false)}
          actions={<Button variant="tertiary" size="md" startIcon={Archive} onClick={() => setSelected(false)}>封存</Button>}
        />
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
