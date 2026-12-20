// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @overlay-open-skip: 本檔為 usage-guidance(設計原則)story——每個 Rule 卡片以「關閉的 trigger 按鈕」並排比較 Popover / Dialog / DropdownMenu / Tooltip 何時用;全部 defaultOpen 會讓多個 portal 疊在一起、視覺全毀。overlay 開啟狀態的視覺覆蓋由 popover.stories.tsx(展示)+ popover.anatomy.stories.tsx(Inspector defaultOpen)負責。
// @story-baseline: components/DataTable/data-table.stories.tsx#FilterPanelStates —「進階篩選」直接消費 DataTableFilterPanel(放在 PopoverContent width="hug" p-0,同 DataTable 展示工具列的篩選鈕);components/Popover/popover.stories.tsx#OpenSnapshot —「依狀態篩選」就是展示那一份(stories-helpers/scene/status-filter-popover.tsx),「欄位顯示」的選項用同一種 Command 勾選清單(gutter="surface"、主體只撤左右內距)
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { Copy, Edit, Trash2, ChevronDown } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
  PopoverTitle,
} from './popover'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '@/design-system/components/Dialog/dialog'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { DataTableFilterPanel, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging(type / options / filterable)
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'

const meta: Meta = {
  title: 'Design System/Components/Popover/設計原則',
  parameters: { layout: 'padded' },
  // 範例按鈕都要能動(登記簿 A16);確認框的「永久刪除」做完跳 Toast。Toaster 放 story 外層(同 toast.principles.stories.tsx)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

/**
 * 進階篩選 = DS 的進階篩選面板(DataTableFilterPanel;data-table.spec.md「L4:Advanced Filter」):條件列是「一串同樣的條目」、
 * 「加篩選」那一排算最後一筆,頂 = 筆與筆之間 = 底(layoutSpace.spec.md 規則 2「一串同樣的條目」,user 2026-11-14 原話在該段)。
 * 2026-11-28 前這裡手寫勾選群組 + 清除 / 套用 footer,沒消費 DS 元件(story-rules.md「Production-grade composition fidelity」),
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
 * 「欄位顯示」浮層:重設 = 回到預設欄位、套用 = 收起(2026-10-28 前兩顆都沒有作用)。
 * 選項 = DS 自帶上下內距的清單(Command 勾選列,同 Popover 展示「篩選面板」):清單外框自己帶 data-layout-region="unbounded",
 * 主體頂 / 底由容器自判 = 0(layoutSpace.spec.md 規則 2 開頭、規則 4 表「unbounded region → 0」);主體只撤左右內距(列的左右由 gutter="surface" 給 loose)。
 * 2026-11-28 前手寫勾選群組,2026-11-27 留白改版時被當成一般元素 + footer、底被改成 48(同上方進階篩選)。
 * 2026-11-29 拿掉同一份內容放進 Dialog 的對話框版,user 在審核頁(逐字):
 * 「我覺得這個範例很不切實際看是那拿掉還是怎樣，不會有人把這種快捷篩選做成這種這麼厚重又難以開開關關的 modal 吧？通常這種情境都還是以popover元件比較常見吧？」
 * Dialog 用同一套外框,規則改成指向 Dialog 文件。
 */
function ColumnVisibilityPopover() {
  const [open, setOpen] = useState(false)
  const [columns, setColumns] = useState<string[]>(COLUMN_DEFAULTS)
  return (
    <Popover open={open} onOpenChange={setOpen}>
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
          <Button variant="primary" size="sm" onClick={() => setOpen(false)}>套用</Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Popover ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / VsDialogRule / VsDropdownMenuRule / VsTooltipRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="先調整一組條件，再一起套用" note="試著勾選不同狀態。使用者可以先比較選項，也能關閉面板保留原條件。">
          <StatusFilterPopover />
        </TutorialRule>
        <TutorialRule title="條件需要多種控制項" note="即使每次修改都立即生效，若要組合欄位、運算條件與輸入值，仍需要面板。">
          <AdvancedFilterPopover />
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>滑過就能讀到的一句補充說明用 Tooltip。要預覽名片或文件用 HoverCard。</li>
          <li>表單欄位只需要選值時，用 Select 或 Combobox。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule title="必須先做決定時用 Dialog" note={<>永久刪除前要先確認或取消，避免誤觸背景。可與<StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選面板</StoryLink>比較。</>}>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary" danger startIcon={Trash2}>永久刪除專案</Button>
            </DialogTrigger>
            <DialogContent height="hug" width="sm">
              <DialogHeader>
                <DialogTitle>是否永久刪除專案</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p className="text-body">此動作無法復原,所有相關任務、評論、附件都會一併刪除。</p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="tertiary">取消</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" danger onClick={() => toast({ variant: 'success', title: '專案已永久刪除' })}>永久刪除</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TutorialRule>
        <TutorialRule title="直接執行一項動作用 DropdownMenu" note="檔案操作可用方向鍵選取、Enter 執行。若要從一組值勾選後立即生效，還需要搜尋框或底部按鈕，用 SelectMenu。">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" endIcon={ChevronDown}>檔案操作</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem startIcon={Copy}>複製連結</DropdownMenuItem>
              <DropdownMenuItem startIcon={Edit}>重新命名</DropdownMenuItem>
              <DropdownMenuItem startIcon={Trash2}>刪除</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const VisualAlignmentRule: Story = {
  name: '視覺對齊 Dialog（浮層視覺語言共用）',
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
