// @overlay-open-skip: 進階篩選與欄位顯示按下才開，展示層 popover.stories.tsx 的 OpenSnapshot 保留開啟狀態。
// @story-baseline: components/DataTable/data-table.stories.tsx#FilterPanelStates — 進階篩選使用 DataTableFilterPanel。欄位顯示沿用 components/Popover/popover.stories.tsx#OpenSnapshot 的勾選列。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { ChevronDown } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
  PopoverTitle,
} from './popover'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { DataTableFilterPanel, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging(type / options / filterable)
import { Button } from '@/design-system/components/Button/button'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Popover/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

/**
 * 進階篩選 = DS 的進階篩選面板(DataTableFilterPanel;data-table.spec.md「L4:Advanced Filter」):條件列是「一串同樣的條目」、
 * 「加篩選」那一排算最後一筆,頂 = 筆與筆之間 = 底(layoutSpace.spec.md 規則 2「一串同樣的條目」,user 2026-11-14 原話在該段)。
 * 2026-11-28 前這裡手寫勾選群組 + 清除 / 套用 footer,沒消費 DS 元件(story-rules.md「整頁情境」),
 * 2026-11-27 留白改版時被當成一般元素 + footer、底被改成 48(user 2026-11-28:「進階篩選,欄位顯示早就定好了…」)。
 */
type TaskRow = { status: string; assignee: string; dueDate: string }
const taskCol = createDataTableColumnHelper<TaskRow>()
const ADVANCED_FILTER_COLUMNS = [
  taskCol.accessor('status', { header: '狀態', meta: { type: 'select', filterable: true, options: [
    { value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'done', label: '已完成' },
  ] } }),
  taskCol.accessor('assignee', { header: '負責人', meta: { type: 'select', filterable: true, options: [
    { value: 'me', label: '我' }, { value: 'mei', label: '林美君' }, { value: 'wei', label: '陳志偉' },
  ] } }),
  taskCol.accessor('dueDate', { header: '到期日', meta: { type: 'date', filterable: true } }),
] as const

function AdvancedFilterPopover() {
  const [value, setValue] = useState<FilterTree>(() => ({
    mode: 'flat', conjunction: 'and',
    children: [
      { kind: 'cond', id: 'c1', field: 'status', op: 'is', value: ['doing'] },
      { kind: 'cond', id: 'c2', field: 'assignee', op: 'is', value: ['me'] },
    ],
  }))
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="tertiary" endIcon={ChevronDown}>進階篩選</Button>
      </PopoverTrigger>
      {/* 面板自帶標題列(× 恆在,關閉走 PopoverClose)與內距:外殼不給內距、寬度跟面板(同 DataTable 展示的篩選鈕) */}
      <PopoverContent align="start" width="hug" className="p-0">
        <DataTableFilterPanel columns={[...ADVANCED_FILTER_COLUMNS]} value={value} onChange={setValue} labels={{ title: '進階篩選' }} />
      </PopoverContent>
    </Popover>
  )
}

const COLUMN_OPTIONS = ['狀態', '負責人', '到期日'] as const
const COLUMN_DEFAULTS: string[] = ['狀態', '負責人']

/**
 * 「欄位顯示」只在按下「套用」時保留這次的勾選。
 * 選項 = DS 自帶上下內距的清單(Command 勾選列,同 Popover 展示「篩選面板」):清單外框自己帶 data-layout-region="unbounded",
 * 主體頂 / 底由容器自判 = 0(layoutSpace.spec.md 規則 2 開頭、規則 4 表「unbounded region → 0」);主體只撤左右內距(列的左右由 gutter="surface" 給 loose)。
 * 2026-11-28 前手寫勾選群組,2026-11-27 留白改版時被當成一般元素 + footer、底被改成 48(同上方進階篩選)。
 * 2026-11-29 拿掉同一份內容放進 Dialog 的對話框版,user 在審核頁(逐字):
 * 「我覺得這個範例很不切實際看是那拿掉還是怎樣，不會有人把這種快捷篩選做成這種這麼厚重又難以開開關關的 modal 吧？通常這種情境都還是以popover元件比較常見吧？」
 * Dialog 用同一套外框,規則改成指向 Dialog 文件。
 */
function ColumnVisibilityPopover() {
  const [open, setOpen] = useState(false)
  const [applied, setApplied] = useState<string[]>(COLUMN_DEFAULTS)
  const [columns, setColumns] = useState<string[]>(applied)
  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) setColumns(applied)
      setOpen(next)
    }}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">欄位顯示</Button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <PopoverHeader><PopoverTitle>欄位顯示</PopoverTitle></PopoverHeader>
        <PopoverBody className="!px-0">
          <Command label="顯示的欄位" gutter="surface">
            <CommandList>
              <CommandGroup>
                {COLUMN_OPTIONS.map((c) => (
                  <CommandItem key={c} value={c} checkbox checked={columns.includes(c)} onSelect={() => setColumns(columns.includes(c) ? columns.filter((x) => x !== c) : [...columns, c])}>
                    {c}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverBody>
        {/* 選取類浮層的 footer:操作選取(重設)靠左、提交(套用)靠右(overlay-surface.spec.md「選取類浮層的 footer 內容順序」UD-H15) */}
        <PopoverFooter className="justify-between">
          <Button variant="tertiary" size="sm" onClick={() => setColumns(COLUMN_DEFAULTS)}>重設</Button>
          <Button variant="primary" size="sm" onClick={() => { setApplied(columns); setOpen(false) }}>套用</Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Popover ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親
// 合併自舊 WhenToUse / VsDialogRule / VsDropdownMenuRule / VsTooltipRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>多個條件要一起生效，用<StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選面板</StoryLink>。按「套用」才更新，直接關閉則保留原條件。</DocText>
        <TutorialRule title="條件需要多種控制項" note="即使每次修改都立即生效，若要組合欄位、運算條件與輸入值，仍需要面板。">
          <AdvancedFilterPopover />
        </TutorialRule>
        <DocText>勾了就生效時不放「套用」。表格的<StoryLink kind="Design System/Components/DataTable/展示" name="欄位顯示面板 — 各種狀態">欄位顯示</StoryLink>還能拖曳排序，所以用面板。只有幾個勾選框時，改用 DropdownMenu 的<StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">勾選項</StoryLink>。</DocText>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>滑過就能讀到的一句補充說明用 Tooltip。預覽人員名片用 <StoryLink kind="Design System/Components/ProfileCard/展示" name="懸停展開 ProfileCard">ProfileCard</StoryLink>，預覽連結用 <StoryLink kind="Design System/Components/HoverCard/展示" name="連結預覽卡">HoverCard</StoryLink>。</li>
          <li>表單欄位只需要選值時，用 Select 或 Combobox。</li>
          <li>面板裡還要再開一層才放得下時，改用 Dialog 或 Sheet。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>面板不遮住背景，點到旁邊就收起。必須先<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">確認刪除</StoryLink>或取消才能繼續時，用 Dialog，背景會被遮罩擋住。</li>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">選一個動作立即執行</StoryLink>，用 DropdownMenu。選項清單還需要搜尋或底部按鈕時，用 SelectMenu。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

// 量測依據:scripts/gates/browser/layout-body-edges-invariant.mjs(「欄位顯示」面板);讀者看「使用指引」。
export const VisualAlignmentRule: Story = {
  name: '和對話框比較遮罩與間距',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先看浮層開啟後，還能不能操作背景"
        note={<>「欄位顯示」在按鈕旁展開，不加遮罩。<StoryLink kind="Design System/Components/Dialog/展示" name="基本">Dialog</StoryLink> 共用同一套外框、圓角和陰影，另加遮罩隔開背景。</>}
      >
        <ColumnVisibilityPopover />
      </TutorialRule>
      <TutorialRule
        title="切換頁面密度，比較標題列與按鈕"
        note="Popover 的版面間距固定為 md，控制項大小跟隨觸發點所在區域。Dialog 的間距和控制項大小都跟隨頁面。"
      />
    </TutorialPage>
  ),
}
