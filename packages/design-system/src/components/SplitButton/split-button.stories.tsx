// @story-baseline: patterns/header-canonical/header-canonical.stories.tsx#SingleRow — 清單標題列(ChromeHeader + 標題 + 右側 sm 按鈕)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Bold, CalendarClock, FileSpreadsheet, FileText, Highlighter, Italic, LayoutTemplate, List, ListOrdered, Plus, Underline, Upload, type LucideIcon } from 'lucide-react'
import { SplitButton } from './split-button'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import {
  DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Toolbar, ToolbarGroup, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { TITLE_ROW_TITLE_GAP, TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'
import { cn } from '@/lib/utils'

const meta: Meta<typeof SplitButton> = {
  title: 'Design System/Components/SplitButton/展示',
  tags: ['autodocs'],
  component: SplitButton,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '一個最常用的動作配上幾個同類的其他做法時用 SplitButton：點左半直接執行，點箭頭才開選單。選單裡的項目彼此無關時，改用會開選單的 Button。' } },
  },
}
export default meta
type Story = StoryObj<typeof SplitButton>

/** 有框的面板(清單或文件的外殼)—— 標題列在上、內容在下 */
function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn('w-full max-w-[640px] rounded-md border border-border bg-surface', className)}>{children}</section>
}

const INITIAL_TASKS = ['確認 Q3 預算表', '更新供應商合約', '安排新人訓練']

/** 任務清單:「建立任務」最常用,範本 / 匯入 / 週期性是同一件事的其他做法 */
function TaskListDemo({ defaultOpen }: { defaultOpen?: boolean }) {
  const [tasks, setTasks] = React.useState(INITIAL_TASKS)
  const add = (name: string) => setTasks((list) => [...list, name])
  return (
    <Panel>
      <ChromeHeader>
        <h2 className={cn('flex-1 text-body-lg font-medium text-foreground', TITLE_ROW_TITLE_MIN, TITLE_ROW_TITLE_GAP)}>
          <TruncatedText display="block">本週任務</TruncatedText>
        </h2>
        <SplitButton
          variant="primary"
          size="sm"
          startIcon={Plus}
          onClick={() => add(`新任務 ${tasks.length + 1}`)}
          menuLabel="更多建立方式"
          defaultOpen={defaultOpen}
          className="shrink-0"
          menu={
            <>
              <DropdownMenuItem startIcon={LayoutTemplate} onSelect={() => add('週會紀錄(範本)')}>從範本建立</DropdownMenuItem>
              <DropdownMenuItem startIcon={CalendarClock} onSelect={() => add('每週一寄出週報')}>建立週期性任務</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem startIcon={Upload} onSelect={() => add('匯入的任務')}>從 CSV 匯入</DropdownMenuItem>
            </>
          }
        >
          建立任務
        </SplitButton>
      </ChromeHeader>
      <ul className="flex flex-col gap-1 px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body text-foreground" aria-label="任務">
        {tasks.map((t, i) => <li key={`${t}-${i}`}>{t}</li>)}
      </ul>
    </Panel>
  )
}

export const CreateTask: Story = {
  name: '建立任務',
  render: () => <TaskListDemo />,
  parameters: {
    docs: { description: { story: '左半直接建立一筆空白任務；箭頭打開其他建立方式。選單左緣對齊整組，最窄 180px，整組比 180px 寬時跟整組同寬。' } },
  },
}

/** 開著選單的快照(截圖、無障礙與互動測試用;文件頁與側欄不顯示) */
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => <TaskListDemo defaultOpen />,
}

/** 報表的匯出:最常用的格式放主鈕,其他格式放選單;一般輔助動作用 tertiary */
function ExportDemo() {
  const [last, setLast] = React.useState<string | null>(null)
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <ButtonGroup>
        <Button variant="tertiary">篩選</Button>
        <SplitButton
          startIcon={FileSpreadsheet}
          onClick={() => setLast('Excel')}
          menuLabel="其他匯出格式"
          menu={
            <>
              <DropdownMenuItem startIcon={FileText} onSelect={() => setLast('PDF')}>匯出 PDF</DropdownMenuItem>
              <DropdownMenuItem startIcon={FileText} onSelect={() => setLast('CSV')}>匯出 CSV</DropdownMenuItem>
            </>
          }
        >
          匯出 Excel
        </SplitButton>
      </ButtonGroup>
      <p className="text-body text-fg-secondary" aria-live="polite">{last ? `已匯出 ${last}:2026 年 11 月營收報表` : '尚未匯出'}</p>
    </div>
  )
}

export const ExportReport: Story = {
  name: '匯出報表',
  render: () => <ExportDemo />,
  parameters: {
    docs: { description: { story: '沒有指定 variant 時是 tertiary，和旁邊的一般按鈕同一等級。' } },
  },
}

const MARK_COLORS = ['黃色', '綠色', '粉紅色']
const BULLET_STYLES = ['實心圓點', '空心圓點', '方塊']

/** 按一下就套用的格式;放不下時收進「⋯」 */
function FormatButton({ label, icon, priority, onApply }: { label: string; icon: LucideIcon; priority: number; onApply: (format: string) => void }) {
  return (
    <ToolbarItem priority={priority} menuItem={<DropdownMenuItem startIcon={icon} onSelect={() => onApply(label)}>{label}</DropdownMenuItem>}>
      <Button iconOnly variant="text" size="sm" startIcon={icon} aria-label={label} onClick={() => onApply(label)} />
    </ToolbarItem>
  )
}

/**
 * 記得住樣式的格式:主鈕套用目前的樣式,箭頭換樣式。放不下時整組收成「⋯」裡的子選單、放同一份選單 ——
 * 點已勾選的那一項就是主鈕的動作(split-button.spec.md「A11y 預設」放進 Toolbar 那一條)。
 */
function StyledFormatSplit({ label, menuLabel, icon, options, priority, onApply }: {
  label: string; menuLabel: string; icon: LucideIcon; options: string[]; priority: number; onApply: (format: string) => void
}) {
  const [style, setStyle] = React.useState(options[0])
  const name = `${label}(${style})`
  const menu = (
    <DropdownMenuRadioGroup value={style} onValueChange={(next) => { setStyle(next); onApply(`${label}:${next}`) }}>
      {options.map((o) => <DropdownMenuRadioItem key={o} value={o}>{o}</DropdownMenuRadioItem>)}
    </DropdownMenuRadioGroup>
  )
  return (
    <ToolbarItem
      priority={priority}
      menuItem={
        <DropdownMenuSub>
          <DropdownMenuSubTrigger startIcon={icon}>{name}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>{menu}</DropdownMenuSubContent>
        </DropdownMenuSub>
      }
    >
      <SplitButton iconOnly size="sm" startIcon={icon} aria-label={name} onClick={() => onApply(`${label}:${style}`)} menuLabel={menuLabel} menu={menu} />
    </ToolbarItem>
  )
}

/** 文件編輯器:工具列在上、套用結果在下。`className` 給面板寬 */
function EditorPanel({ label, className }: { label: string; className?: string }) {
  const [applied, setApplied] = React.useState('尚未套用格式')
  return (
    <Panel className={className}>
      <ChromeHeader>
        <Toolbar aria-label={label}>
          <ToolbarGroup>
            <FormatButton label="粗體" icon={Bold} priority={6} onApply={setApplied} />
            <FormatButton label="斜體" icon={Italic} priority={5} onApply={setApplied} />
            <FormatButton label="底線" icon={Underline} priority={4} onApply={setApplied} />
          </ToolbarGroup>
          <ToolbarGroup>
            <StyledFormatSplit label="螢光筆" menuLabel="螢光筆顏色" icon={Highlighter} options={MARK_COLORS} priority={3} onApply={setApplied} />
            <StyledFormatSplit label="項目符號清單" menuLabel="清單樣式" icon={List} options={BULLET_STYLES} priority={2} onApply={setApplied} />
            <FormatButton label="編號清單" icon={ListOrdered} priority={1} onApply={setApplied} />
          </ToolbarGroup>
        </Toolbar>
      </ChromeHeader>
      <p className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body text-fg-secondary" aria-live="polite">{applied}</p>
    </Panel>
  )
}

export const EditorToolbar: Story = {
  name: '編輯器工具列',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <EditorPanel label="文件格式" />
      <EditorPanel label="留言格式" className="max-w-[240px]" />
    </div>
  ),
  parameters: {
    docs: { description: { story: '主鈕套用目前的樣式，箭頭換樣式。整條工具列一個 Tab 停點，用左右鍵走到每一半。下面的留言面板比較窄，放不下的整組收進「⋯」，點目前勾選的樣式就會套用。' } },
  },
}
