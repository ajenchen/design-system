// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @overlay-open-skip: 本檔為 usage-guidance(設計原則)story——每個 Rule 卡片以「關閉的 trigger 按鈕」並排比較 Popover / Dialog / DropdownMenu / Tooltip 何時用;全部 defaultOpen 會讓多個 portal 疊在一起、視覺全毀。overlay 開啟狀態的視覺覆蓋由 popover.stories.tsx(展示)+ popover.anatomy.stories.tsx(Inspector defaultOpen)負責。
// @story-baseline: components/DataTable/data-table.stories.tsx#FilterPanelStates —「進階篩選」直接消費 DataTableFilterPanel(放在 PopoverContent width="hug" p-0,同 DataTable 展示工具列的篩選鈕);components/Popover/popover.stories.tsx#OpenSnapshot —「欄位顯示」的選項用同一份 Command 勾選清單(gutter="surface"、主體只撤左右內距)
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createColumnHelper } from '@tanstack/react-table'
import { Filter, Copy, Edit, Trash2, ChevronDown } from 'lucide-react'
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
import { FieldLabel } from '@/design-system/components/Field/field'
import { Command, CommandList, CommandGroup, CommandItem } from '@/design-system/components/Command/command'
import { DataTableFilterPanel, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging(type / options / filterable)
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
const taskCol = createColumnHelper<TaskRow>()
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
 * 「欄位顯示」同一份內容分別放進 Popover / Dialog:重設 = 回到預設欄位、套用 = 收起(2026-10-28 前兩顆都沒有作用)。
 * 選項 = DS 自帶上下內距的清單(Command 勾選列,同 Popover 展示「篩選面板」):清單外框自己帶 data-layout-region="unbounded",
 * 主體頂 / 底由容器自判 = 0(layoutSpace.spec.md 規則 2 開頭、規則 4 表「unbounded region → 0」);主體只撤左右內距(列的左右由 gutter="surface" 給 loose)。
 * 2026-11-28 前手寫勾選群組,2026-11-27 留白改版時被當成一般元素 + footer、底被改成 48(同上方進階篩選)。
 */
function ColumnVisibilityFields({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  return (
    <Command label="顯示的欄位" gutter="surface">
      <CommandList>
        <CommandGroup>
          {COLUMN_OPTIONS.map((c) => (
            <CommandItem key={c} value={c} checkbox checked={value.includes(c)} onSelect={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])}>
              {c}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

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
          <ColumnVisibilityFields value={columns} onChange={setColumns} />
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

function ColumnVisibilityDialog() {
  const [columns, setColumns] = useState<string[]>(COLUMN_DEFAULTS)
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="tertiary">欄位顯示</Button>
      </DialogTrigger>
      <DialogContent height="hug" width="sm">
        <DialogHeader><DialogTitle>欄位顯示</DialogTitle></DialogHeader>
        <DialogBody className="!px-0">
          <ColumnVisibilityFields value={columns} onChange={setColumns} />
        </DialogBody>
        {/* 同上:重設靠左、套用靠右(UD-H15) */}
        <DialogFooter className="justify-between">
          <Button variant="tertiary" onClick={() => setColumns(COLUMN_DEFAULTS)}>重設</Button>
          <DialogClose asChild>
            <Button variant="primary">套用</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
        <p>點擊打開、不擋住背景的輕量浮層:篩選面板、日期選擇展開、小型設定面板;裡面可以放按鈕、輸入框、勾選群組。使用者可以不理它、繼續主流程。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">篩選面板</StoryLink></li>
        </TutorialList>
        <TutorialRule
          title="Popover — non-modal 輕量浮層,使用者可 ignore 繼續主流程"
          note="篩選 / 設定 / 快速切換等補充 UI。背景仍可 scroll、可 click,使用者不需要「處理完」才能繼續工作。典型案例:Jira filter panel、Linear view settings、GitHub file tree 的 branch switcher"
        >
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="tertiary" startIcon={Filter}>依狀態篩選</Button>
            </PopoverTrigger>
            <PopoverContent align="start">
              <PopoverHeader><PopoverTitle>依狀態篩選</PopoverTitle></PopoverHeader>
              <PopoverBody>
                {/* CheckboxGroup zero-gap canonical(checkbox.spec.md L225)— 非手刻 grid div */}
                <CheckboxGroup>
                  <Checkbox defaultChecked label="進行中" />
                  <Checkbox label="已完成" />
                </CheckboxGroup>
              </PopoverBody>
            </PopoverContent>
          </Popover>
          <ExampleCaption>↑ 篩選條件是輔助工具,使用者可選擇不用;不該阻斷背景的列表互動</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 把 Popover 當 DropdownMenu 用"
          note="一排 MenuItem 塞進 Popover 會失去 menu 語意(鍵盤導覽不完整、role='menu' 缺失、screen reader 不知道這是選單)"
        >
          <ExampleCaption warn>一排可點選動作應該用 DropdownMenu;Popover 的內容應該是自由組合不只單一 list</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 把 Popover 當 Tooltip 用"
          note="Popover 必須 click 觸發,「滑到 icon 上看說明」的場景用 Popover 使用者得先點一下才看得到,體驗變重"
        >
          <ExampleCaption warn>純文字提示應該 hover 就出現 → 用 Tooltip(不要用 Popover)</ExampleCaption>
        </TutorialRule>
        <TutorialList>
          <li>滑過就出現(不是點擊)→ HoverCard</li>
          <li>選值的下拉 → Select / Combobox:不要自己用 Popover 加清單拼</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="Dialog — modal 阻斷背景,使用者必須處理才能繼續"
          note="建立 / 編輯表單、破壞性確認、重要決策。Overlay 強制聚焦,使用者完成或取消才回到主頁。典型案例:Stripe 建立付款方式、Notion 永久刪除頁面確認、Linear 建立 issue form"
        >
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
          <ExampleCaption>↑ 要回到頁面得先處理這個框(點遮罩 / Esc 等於返回)</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="判準 — 問「使用者可以 ignore 這個浮層、繼續用主介面嗎?」"
          note="可以 ignore → Popover(filter / settings / quick switch)。不能 ignore,必須完成或取消才能繼續 → Dialog(confirm / 表單 wizard / 破壞性動作)"
        >
          <ExampleCaption>Popover:filter 面板、Linear priority picker、Notion 字體設定</ExampleCaption>
          <ExampleCaption>Dialog:建立 project、刪除確認、付款資訊輸入、多步驟 wizard</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="DropdownMenu — 固定結構的操作選單(一排 item list)"
          note="語意是「從清單中選一個動作」。鍵盤可上下導覽、Enter 觸發,MenuItem 結構統一。典型案例:Gmail 右鍵選單、Figma layer context menu、GitHub 檔案的 ⋯ 選單"
        >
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
          <ExampleCaption>↑ 一排可點選的動作 → DropdownMenu,MenuItem 結構鍵盤可直接上下選</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="Popover — 自由組合的 UI 面板(多欄、輸入、圖表皆可)"
          note="語意是「這裡給我一塊可組自訂內容的浮層」。內容完全由 consumer 決定,可放輸入框、多個 section、圖表。典型案例:Jira advanced filter、Notion 屬性編輯、Linear date range picker"
        >
          <AdvancedFilterPopover />
          <ExampleCaption>↑ 多種控制元件並存(欄位 / 條件 / 值的下拉 + 加篩選)→ Popover</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="Tooltip — hover 觸發,純文字輔助說明"
          note="解釋 icon 按鈕含義、欄位說明、快捷鍵提示。使用者 hover 看到、移開就消失,內容不可互動。典型案例:Figma toolbar icon tooltip、Slack 按鈕功能提示、Gmail 的快捷鍵說明"
        >
          <FieldLabel info="此欄位只接受英文與數字">專案代碼</FieldLabel>{/* 只給資訊的 ⓘ 用 FieldLabel info(內部就是 Tooltip;平常淡、滑過深一階、一般箭頭),不用 Button:Button 會帶按鈕底色與手形,iconOnly 還會自己再掛一層提示 → 同時浮出兩個 */}
          <ExampleCaption>↑ 純文字輔助 → Tooltip(hover 觸發,移開消失)</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="Popover — click 觸發,互動式內容面板"
          note="浮層內可放按鈕、輸入、選擇。使用者點擊才出現,點外部 / Esc 才關閉。典型案例:Linear priority picker、Jira filter panel、Notion 頁面設定"
        >
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="tertiary" startIcon={Filter}>篩選</Button>
            </PopoverTrigger>
            {/* naked popover(無 PopoverTitle)→ 自傳 aria-label 讓 role="dialog" 有 accessible name(popover.spec.md A11y) */}
            <PopoverContent align="start" aria-label="篩選任務">
              <PopoverBody>
                <CheckboxGroup>
                  <Checkbox defaultChecked label="我的任務" />
                  <Checkbox label="全部" />
                </CheckboxGroup>
              </PopoverBody>
            </PopoverContent>
          </Popover>
          <ExampleCaption>↑ 需要互動 → Popover(click 觸發,內容可點擊)</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 把 Tooltip 當 Popover 用"
          note="Tooltip 在 hover 離開時就消失,使用者無法把滑鼠移到浮層上點按鈕。放互動元素會失效"
        >
          <ExampleCaption warn>浮層裡要放按鈕 / checkbox / link → 必須 Popover 或 HoverCard(不是 Tooltip)</ExampleCaption>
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
        title="Popover 與 Dialog 共用 overlay-surface 視覺語言"
        note="bg-surface-raised / border-border / rounded-lg / elevation-200 完全一致。Header / Footer 內距來自 overlay-surface pattern 主檔;Body 的上下由容器看第一個 / 最後一個東西自己給(layoutSpace.spec.md 規則 2 / 規則 4「容器自己判」)—— 這兩則的主體是自帶上下內距的清單:主體上下 0(容器自判)、左右 0(範例寫 !px-0,清單列自帶左右內距),清單外層自帶上下 8;主體最後換成一般元素、後面又接 footer 時底 = 48。差異:(1) Popover 是 non-modal 無 overlay 遮罩,(2) Popover 鎖 layout-space=md(header 精簡);Dialog 不鎖 layout-space,全繼承 page(md page → 16 / lg page → 24)。兩者 ui-size 都繼承 page"
      >
        {/* @overlay-open-skip:視覺語言比較卡片——同一「欄位顯示」內容分別以 Popover / Dialog 呈現,證明 chrome 視覺完全一致;trigger 刻意關閉並排(見檔頭 escape),開啟態覆蓋於展示 / anatomy */}
        <ExampleGroup align="start">
          <ColumnVisibilityPopover />
          <ExampleCaption>↑ 同一內容以 Popover 呈現(non-modal 輕量浮層)</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup align="start">
          <ColumnVisibilityDialog />
          <ExampleCaption>↑ 同一內容以 Dialog 呈現(modal 阻斷背景)</ExampleCaption>
        </ExampleGroup>
        <ExampleCaption>↑ 容器不同、chrome 視覺語言完全一致,consumer 切換不會產生視覺斷層</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="為什麼 layout-space 鎖 md"
        note="Popover 只鎖 layout-space=md(header / footer padding 永遠精簡),內部控件的 ui-size 繼承 page(對齊 trigger)。頁面 layout-space 大(lg)時,Popover 若 header / footer 跟著放大會失去「輕量補充 UI」的定位 — 使用者會誤以為是主 modal。鎖 layout-space=md 讓 Popover chrome 永遠比主頁面緊湊,保持「這是補充不是主流程」的視覺暗示"
      >
        <ExampleCaption>頁面 layout-space = lg,Popover header / footer 仍是 md(內部控件 ui-size 繼承 page)— 輕量感不被放大破壞</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
