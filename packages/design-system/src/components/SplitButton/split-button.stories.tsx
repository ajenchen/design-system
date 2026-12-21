// @story-baseline: patterns/header-canonical/header-canonical.stories.tsx#SingleRow — 清單標題列(ChromeHeader + 標題 + 右側 sm 按鈕)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Bold, CalendarClock, FileSpreadsheet, FileText, Highlighter, Italic, LayoutTemplate, List, ListOrdered, Plus, Underline, Upload } from 'lucide-react'
import { SplitButton } from './split-button'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider, ButtonGroup } from '@/design-system/components/Button/button-group'
import { DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator } from '@/design-system/components/DropdownMenu/dropdown-menu'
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
function Panel({ children }: { children: React.ReactNode }) {
  return <section className="w-full max-w-[640px] rounded-md border border-border bg-surface">{children}</section>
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
      <ul className="flex flex-col gap-1 px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-foreground" aria-label="任務">
        {tasks.map((t, i) => <li key={`${t}-${i}`}>{t}</li>)}
      </ul>
    </Panel>
  )
}

export const CreateTask: Story = {
  name: '建立任務',
  render: () => <TaskListDemo />,
  parameters: {
    docs: { description: { story: '左半直接建立一筆空白任務；箭頭打開其他建立方式。選單左緣對齊整組，最窄同整組寬。' } },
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

type ListStyle = 'disc' | 'circle' | 'square'
const LIST_STYLE_LABEL: Record<ListStyle, string> = { disc: '實心圓點', circle: '空心圓點', square: '方塊' }
type Mark = 'yellow' | 'green' | 'pink'
const MARK_LABEL: Record<Mark, string> = { yellow: '黃色', green: '綠色', pink: '粉紅色' }

/** 文件編輯器工具列:只有圖示的兩組(螢光筆、清單),主鈕套用上次選的樣式,箭頭換樣式 */
function EditorToolbarDemo() {
  const [mark, setMark] = React.useState<Mark>('yellow')
  const [listStyle, setListStyle] = React.useState<ListStyle>('disc')
  const [applied, setApplied] = React.useState('尚未套用格式')
  return (
    <Panel>
      <ChromeHeader>
        <ButtonGroup className="shrink-0">
          <Button iconOnly variant="text" size="sm" startIcon={Bold} aria-label="粗體" onClick={() => setApplied('粗體')} />
          <Button iconOnly variant="text" size="sm" startIcon={Italic} aria-label="斜體" onClick={() => setApplied('斜體')} />
          <Button iconOnly variant="text" size="sm" startIcon={Underline} aria-label="底線" onClick={() => setApplied('底線')} />
          <ButtonDivider />
          <SplitButton
            iconOnly
            size="sm"
            startIcon={Highlighter}
            aria-label={`螢光筆(${MARK_LABEL[mark]})`}
            onClick={() => setApplied(`螢光筆:${MARK_LABEL[mark]}`)}
            menuLabel="螢光筆顏色"
            menu={
              <DropdownMenuRadioGroup value={mark} onValueChange={(v) => { setMark(v as Mark); setApplied(`螢光筆:${MARK_LABEL[v as Mark]}`) }}>
                {(Object.keys(MARK_LABEL) as Mark[]).map((m) => <DropdownMenuRadioItem key={m} value={m}>{MARK_LABEL[m]}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            }
          />
          <SplitButton
            iconOnly
            size="sm"
            startIcon={List}
            aria-label="項目符號清單"
            onClick={() => setApplied(`項目符號清單:${LIST_STYLE_LABEL[listStyle]}`)}
            menuLabel="清單樣式"
            menu={
              <DropdownMenuRadioGroup value={listStyle} onValueChange={(v) => { setListStyle(v as ListStyle); setApplied(`項目符號清單:${LIST_STYLE_LABEL[v as ListStyle]}`) }}>
                {(Object.keys(LIST_STYLE_LABEL) as ListStyle[]).map((k) => <DropdownMenuRadioItem key={k} value={k}>{LIST_STYLE_LABEL[k]}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            }
          />
          <Button iconOnly variant="text" size="sm" startIcon={ListOrdered} aria-label="編號清單" onClick={() => setApplied('編號清單')} />
        </ButtonGroup>
      </ChromeHeader>
      <p className="px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary" aria-live="polite">{applied}</p>
    </Panel>
  )
}

export const EditorToolbar: Story = {
  name: '編輯器工具列',
  render: () => <EditorToolbarDemo />,
  parameters: {
    docs: { description: { story: '只有圖示的兩組：主鈕套用目前的樣式，箭頭換樣式。箭頭半邊寬同箭頭，兩半之間沒有間隔。' } },
  },
}
