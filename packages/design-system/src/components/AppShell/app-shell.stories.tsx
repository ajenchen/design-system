// @benchmark-cited: Sidebar full-layout baseline + DataTable toolbar pattern + 議題追蹤產品的真實場景。
// @story-baseline: packages/design-system/src/components/Sidebar/sidebar.stories.tsx#IconCollapse (Sidebar 完整佈局)
// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions (Toolbar + DataTable)
// @story-baseline: packages/design-system/src/components/AgentPanel/agent-panel.stories.tsx#UrlRegistryDemo (並存對話框:有網址的 modal + AI agent)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { userEvent, within } from 'storybook/test'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { Search, Filter, ArrowUpDown, Info, ListChecks, FileText, CalendarDays, List, SquareKanban, Link2, ExternalLink, MessageSquare, ServerCrash, type LucideIcon } from 'lucide-react'
import { AppShell, AppShellAside, SkipToMain, useAppShell } from './app-shell'
import { AcmeSidebar, PageHeader, GlobalHeader, PlatformAppBar, ActiveSprintView, navLabel, ISSUES, ISSUE_DETAIL_WIDTH, IssueDetail, type DemoProject, type Issue } from './_demo-helpers'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import {
  AgentPanel,
  AgentPanelHeader,
  AgentPromptInput,
} from '@/design-system/components/AgentPanel/agent-panel'
import { AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { ItemContent } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { FileItem } from '@/design-system/components/FileItem/file-item'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { DataTableFilterPanel, createEmptyFilterTree, isFilterTreeActive, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import { DataTableSortManager } from '@/design-system/components/DataTable/data-table-sort-manager'
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { DataToolbar } from '@/design-system/stories-helpers/scene/data-toolbar'
import { SimulatedBrowser } from '@/design-system/stories-helpers/scene/simulated-browser'
import { openOverlayDocsStory } from '@/design-system/stories-helpers/overlay/open-overlay-docs'
import { useAgentDemo, DemoConversation } from '@/design-system/stories-helpers/scene/agent-demo'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { EN_US_LABELS } from '@/design-system/lib/i18n/en-us'
import { BoardView } from './_board-view'
import { Empty } from '@/design-system/components/Empty/empty'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/design-system/components/Dialog/dialog'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { PeoplePicker, type PersonData, type PersonValue } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { demoPersonData, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/design-system/components/Sheet/sheet'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import type { SortingState } from '@tanstack/react-table'

const meta: Meta<typeof AppShell> = {
  title: 'Design System/Components/AppShell/展示',
  tags: ['autodocs'],
  component: AppShell,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '在不同頁面間保留導覽和工作區。縮窄視窗，觀察側欄、詳情和任務助理如何分配空間。' } },
  },
}
export default meta
// 示範用的控制項:同一頁換一個條件就看得到差別的,做成控制項、不另開一則(story-rules.md「範例最高準則」)
type DemoArgs = { composer?: boolean; reason?: UnreachableReason; viewport?: 'full' | 'narrow'; noSelection?: boolean }
type Story = StoryObj<React.ComponentProps<typeof AppShell> & DemoArgs>

// Helpers(AcmeSidebar / PageHeader / WorkspaceBrand / UserFooter / MAIN_NAV / navLabel)從 ./_demo-helpers
// import,跟 anatomy stories 共用 single baseline source(避免 anatomy 跟 showcase 自分歧)。
// 頁面標頭的字一律 `navLabel(activeId)` —— 跟側欄選中項讀同一份字(sidebar.spec.md「選中項的字 = 那一頁標頭的字」);
// 2026-11-15 前每則另留 `?? 'Inbox'` 第二份字。

// ── Mock data — 議題追蹤(issue tracker):Issue / ISSUES / ISSUE_DETAIL_WIDTH / IssueDetail 住 ./_demo-helpers
// (設計規格「元件總覽」的 Right panel 也用同一份,2026-11-11 起)

// ── 版面寬度設定(示範產品的值;規則見 app-shell.spec.md「版面規則」§1:Main 最小寬必填、各區依內容類型給最小 / 初始 / 最大)──
/**
 * Main 最小寬(示範值)= 600:user 規格兩個例子都用 600(U:13、U:35),下方 AgentOverlay / MenuOverlay 的算式照它算。
 * 它**不是**議題表的寬(六欄合計 840):Main 比表窄時,表格在自己裡面水平捲(`../DataTable/data-table.spec.md`「Body viewport」),
 * 不撐開 AppShell。2026-10-14 這裡寫「議題表 6 欄的可讀下限」是 AI 編的理由(與欄寬宣告矛盾;2026-10-15 r1b 複驗 F6,M36(a)),已改正。
 */
const MAIN_MIN_WIDTH = 600

const ch = createDataTableColumnHelper<Issue>()
// 欄名與日期跟設計規格「元件總覽」的 Sprint 議題表(_demo-helpers.tsx SPRINT_OPEN_COLUMNS)、Right panel 議題詳情同一套:
// 中文欄名;截止日 type 'date' = DataTable 日期欄的格式化路徑(YYYY/MM/DD,date-picker.spec.md「格式化」),不直接印 ISO 字串(2026-11-17)
const ISSUE_COLUMNS = [
  ch.accessor('id',       { header: '議題',   meta: { width: 100 } }),
  ch.accessor('title',    { header: '標題',   meta: { width: 280, minWidth: 160 } }),
  ch.accessor('status',   { header: '狀態',   meta: { width: 120 } }),
  ch.accessor('assignee', { header: '負責人', meta: { width: 140 } }),
  ch.accessor('priority', { header: '優先級', meta: { width: 90 } }),
  ch.accessor('due',      { header: '截止日', meta: { type: 'date', width: 110 } }),
]

/**
 * Main content:Toolbar(search + filter + sort)+ DataTable + Row actions trigger Aside。
 * @usage-ref: data-table.stories.tsx#WithBulkActions
 * @usage-consumes: Popover + DataTableFilterPanel + DataTableSortManager + Button text iconOnly pressed + rowActions
 *
 * Per codex Layer B D3(2026-05-20):Aside 由 row 觸發(對某一筆開詳情)才是
 * 真實情境。row 右側 dedicated action button(`Button variant="text" size="xs" iconOnly`
 * per data-table.spec L153 rowActions canonical)→ click 開 Aside + 被選 issue active visual(pressed prop)。
 * AppShell header toggle 降級為 secondary show/hide 不是主入口。
 */
/** 分頁的篩選條件:全部 / 未完成(狀態不是 Done)/ 已完成(狀態是 Done)。 */
type IssueScope = 'all' | 'open' | 'done'
const inScope = (issue: Issue, scope: IssueScope) => scope === 'all' || (scope === 'done' ? issue.status === 'Done' : issue.status !== 'Done')

// onOpenIssue(並存對話框那幾則):列尾「詳情」改開這一筆的議題詳情對話框(有自己網址的 modal),不開 Right panel
function IssuesView({ selectedId, onSelectIssue, onOpenIssue, scope = 'all' }: { selectedId?: string; onSelectIssue: (issue: Issue) => void; onOpenIssue?: (issue: Issue) => void; scope?: IssueScope }) {
  // 點列上的「詳情」= 使用者主動要求 Right panel 顯示內容(app-shell.spec.md「版面規則」§4):關著就打開、開著就換看這一筆
  const { asideOpen, setAsideOpen, requestAside } = useAppShell()
  const [search, setSearch] = React.useState('')
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [filterTree, setFilterTree] = React.useState<FilterTree>(() => createEmptyFilterTree('flat'))
  const [filterOpen, setFilterOpen] = React.useState(false)
  const [sortOpen, setSortOpen] = React.useState(false)

  const filtered = React.useMemo(
    () => {
      const scoped = ISSUES.filter((i) => inScope(i, scope))
      return search
        ? scoped.filter(
            (i) =>
              i.title.toLowerCase().includes(search.toLowerCase()) ||
              i.id.toLowerCase().includes(search.toLowerCase()),
          )
        : scoped
    },
    [search, scope],
  )

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Toolbar:對齊 data-table.stories.tsx#WithBulkActions「左 search / 右 ops」idiom + action-bar canonical;
          幾何住在 stories-helpers/scene/data-toolbar.tsx(搜尋框唯一可壓縮、下限 160px;提示字縮短到下限內放得下,2026-09-16)*/}
      <DataToolbar
        search={
          <Input
            size="sm"
            placeholder="搜尋 issue"
            startIcon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
      >
        {/* Filter:text iconOnly(工具列脈絡,action-bar.spec.md「可配置資料操作」)+ Popover wrap real DataTableFilterPanel + pressed prop active state */}
        <Popover open={filterOpen} onOpenChange={setFilterOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="text"
              size="sm"
              iconOnly
              startIcon={Filter}
              aria-label="篩選"
              pressed={isFilterTreeActive(filterTree)}
            />
          </PopoverTrigger>
          <PopoverContent align="end" width="hug" className="p-0">
            <DataTableFilterPanel
              columns={ISSUE_COLUMNS as any}
              value={filterTree}
              onChange={setFilterTree}
              onClose={() => setFilterOpen(false)}
            />
          </PopoverContent>
        </Popover>
        {/* Sort:text iconOnly(同上)+ Popover wrap real DataTableSortManager + pressed active state */}
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="text"
              size="sm"
              iconOnly
              startIcon={ArrowUpDown}
              aria-label="排序"
              pressed={sorting.length > 0}
            />
          </PopoverTrigger>
          <PopoverContent align="end" width="hug" className="p-0">
            <DataTableSortManager
              columns={ISSUE_COLUMNS as any}
              sorting={sorting}
              onSortingChange={setSorting}
              onClose={() => setSortOpen(false)}
            />
          </PopoverContent>
        </Popover>
      </DataToolbar>
      {/* DataTable:naked structure,layoutSpace 規則 1B 父層 mx 對齊 chrome 內容左右邊界。
          rowActions:per data-table.spec L153 rowActions canonical(Button text xs iconOnly,固定 24px)+
          pressed = 右側面板正開著這一筆(per codex D3 active visual),再按一次收起。 */}
      <div className="flex-1 min-h-0 mx-[var(--layout-space-loose)] mb-[var(--layout-space-loose)]">
        <DataTable
          columns={ISSUE_COLUMNS as any}
          data={filtered}
          maxHeight="100%"
          bordered
          rowActions={(row: Issue) => {
            const pressed = row.id === selectedId && (onOpenIssue ? true : asideOpen)
            return (
              <Button
                variant="text"
                size="xs"
                iconOnly
                startIcon={Info}
                aria-label={`開啟 ${row.id} 詳情`}
                pressed={pressed}
                onClick={() => {
                  // 右側面板開著這一筆時再按一次 = 收起面板(button.spec.md「pressed（toggle）」);開對話框的那幾則表格被蓋住,按不到第二次
                  if (pressed && !onOpenIssue) { setAsideOpen(false); return }
                  onSelectIssue(row)
                  if (onOpenIssue) onOpenIssue(row)
                  else requestAside('issue-detail')
                }}
              />
            )
          }}
        />
      </div>
    </div>
  )
}

// ── Stories ──────────────────────────────────────────────────────────────────

// primary-sidebar mode(header = 當前頁 local toolbar)— 議題追蹤情境:
// - Sidebar 完整佈局(WorkspaceBrand + SidebarFooter avatar HoverCard,對齊 sidebar.stories baseline)
// - Header SidebarTrigger + 當前頁 title 緊鄰 + 右 toggle Aside button
// - Main:Toolbar(search + filter + sort)+ DataTable(對齊 data-table.stories WithBulkActions)
// - Aside:always-on header + close X + issue detail content
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
/** 主側欄佈局的議題追蹤殼(「主側欄佈局」與「右側面板還沒選議題」共用;兩則只差一開始選了哪一筆) */
function PrimarySidebarIssueTracker({ initialSelected }: { initialSelected: Issue | null }) {
  const [activeId, setActiveId] = React.useState<string>('inbox')
  const [asideOpen, setAsideOpen] = React.useState(true)
  const [selected, setSelected] = React.useState<Issue | null>(initialSelected)

  return (
    <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={MAIN_MIN_WIDTH}
        sidebar={<AcmeSidebar />}
        header={
          <PageHeader
            title={navLabel(activeId)}
          />
        }
        aside={
          <AppShellAside title={selected ? selected.id : '詳情'} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
            <IssueDetail issue={selected} />
          </AppShellAside>
        }
        asideOpen={asideOpen}
        onAsideOpenChange={setAsideOpen}
      >
        <IssuesView
          selectedId={selected?.id}
          onSelectIssue={setSelected}
        />
      </AppShell>
    </SidebarProvider>
  )
}

export const PrimarySidebar: Story = {
  name: '主側欄佈局 — Linear 式議題追蹤',
  args: { noSelection: false },
  argTypes: { noSelection: { name: '還沒選議題', control: 'boolean' } },
  parameters: {
    controls: { include: ['還沒選議題'] },
    docs: { description: { story: '按任一列的「詳情」，在右側查看議題。左側導覽維持原位。還沒選議題時，面板開著也只放一句提示，靠面板上緣。' } },
  },
  // 換一種就重新掛載:一開始選了哪一筆只在掛載時讀一次
  render: ({ noSelection }) => <PrimarySidebarIssueTracker key={String(noSelection)} initialSelected={noSelection ? null : ISSUES[0]} />,
}

// 右側面板開著、還沒選議題(BL-392):面板主體只放一個 Empty、不傳 placement → DS 擺成靠上、上下各 2 × bottom
// (empty.spec.md「垂直定位」:面板下緣是視窗底、不算邊 → 無框;layoutSpace.css「其他 DS 容器」)。閘:scripts/gates/browser/header-first-gap-invariant.mjs 的 appshell-aside-empty-top
// 只供量測(header-first-gap-invariant.mjs 量空狀態靠上):讀者在「主側欄佈局」切換「還沒選議題」
export const AsideNothingSelected: Story = {
  name: '右側面板還沒選議題',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '尚未選取議題時，提示靠面板上緣顯示。按「詳情」可換成議題內容。' } },
  },
  render: () => <PrimarySidebarIssueTracker initialSelected={null} />,
}

/** 右側面板底部的留言輸入盒(「標頭分頁」那一則的控制項與量測夾具 AsideFooterComposer 共用) */
function IssueCommentComposer() {
  const [comment, setComment] = React.useState('')
  // 底部區的長相 = SurfaceFooter(overlay-surface.spec.md「底部區域:按鈕列 vs 列式」:輸入框 + 按鈕不鋪滿兩側 → SurfaceFooter,
  // 上緣 border-t、內距 loose / tight);同 Dialog 兩欄留言框(dialog.stories.tsx 的 DialogFooter = SurfaceFooter chrome)
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (comment.trim()) { toast({ title: '已送出留言' }); setComment('') } }}>
      <SurfaceFooter>
        <div className="min-w-0 flex-1">
          <Input aria-label="留言" placeholder="留言給負責人…" value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>
        <Button type="submit" variant="primary">送出</Button>
      </SurfaceFooter>
    </form>
  )
}

// 右側面板的底部區(AppShellAside `footer`,BL-147):議題詳情捲動,留言輸入盒固定在面板底部、不跟著捲。
// 內容與內距由產品自帶(app-shell.spec.md「Aside 底部區」;同 body 的 Pattern B)。scripts/gates/browser/app-shell-aside-footer-invariant.mjs 量這一則。
// 只供量測(app-shell-aside-footer-invariant.mjs 量底部區不跟著捲):讀者在「右側面板標頭分頁」打開「底部放留言輸入盒」
export const AsideFooterComposer: Story = {
  name: '右側面板底部的留言輸入盒',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '捲動議題詳情時，留言輸入框固定在面板底部。' } },
  },
  render: function AsideFooterComposerStory() {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    const [selected, setSelected] = React.useState<Issue | null>(ISSUES[0])
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar />}
          header={<PageHeader title={navLabel(activeId)} />}
          aside={
            <AppShellAside
              title={selected ? selected.id : '詳情'}
              contentType="issue-detail"
              widthRange={ISSUE_DETAIL_WIDTH}
              footer={<IssueCommentComposer />}
            >
              <IssueDetail issue={selected} />
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <IssuesView selectedId={selected?.id} onSelectIssue={setSelected} />
        </AppShell>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// 右側面板標頭分頁(2026-12-11,BL-427;app-shell.spec.md「Aside 標頭」):
// - AppShellAside 的 tabsSlot 轉給標頭的 ChromeHeader(header-canonical.spec.md「tabsSlot 連動」W1–W4,同 SheetHeader / DialogHeader)
// - <Tabs className="contents"> 包住整個 AppShellAside:TabsList(標頭)與 TabsContent(children)同一個 Tabs;contents 讓 aside 仍是版面列的直接子節點
// - actions = 標頭右側操作(複製連結 / 在新分頁開啟),× 前的分隔線由 AppShellAside 放(action-bar.spec.md「五、分隔線規則」第 3 條)
// - 分頁內容照「Aside body padding」由內容自帶內距;TabsContent mt-0(上緣留白由 data-layout-body 給,同沒有分頁的右側面板)
// - 分頁內容撐滿面板寬、四邊貼著捲動容器 → 焦點框往內(focus-canonical.md「框怎麼畫」:撐滿容器寬度的區塊)
type IssueActivity = { who: string; what: string; when: string }
const ISSUE_ACTIVITY: Record<string, IssueActivity[]> = {
  'ENG-1042': [
    { who: 'Alan Chen', what: '把狀態從 Backlog 改成 In Progress', when: '今天 10:24' },
    { who: 'Jamie Lin', what: '把優先度從 P1 改成 P0', when: '昨天 18:02' },
    { who: 'Sophia Wang', what: '建立了這個議題', when: '5 月 18 日' },
  ],
}
const DEFAULT_ACTIVITY: IssueActivity[] = [{ who: 'Sophia Wang', what: '建立了這個議題', when: '5 月 18 日' }]
type IssueAttachment = { name: string }
const ISSUE_ATTACHMENTS: Record<string, IssueAttachment[]> = {
  'ENG-1042': [
    { name: 'redirect-loop.har' },
    { name: '登入流程-錄影.mp4' },
    { name: 'auth-callback.log' },
  ],
}

function IssueActivityList({ issue }: { issue: Issue }) {
  const items = ISSUE_ACTIVITY[issue.id] ?? DEFAULT_ACTIVITY
  return (
    <ol data-layout-body="fill" className="flex flex-col gap-[var(--layout-space-tight)] px-[var(--layout-space-loose)]">
      {items.map((a) => (
        <li key={`${a.when}-${a.what}`}>
          <ItemContent label={`${a.who} ${a.what}`} description={a.when} descriptionTone="muted" labelTruncate={false} />
        </li>
      ))}
    </ol>
  )
}

function IssueAttachmentList({ issue }: { issue: Issue }) {
  const files = ISSUE_ATTACHMENTS[issue.id] ?? []
  if (files.length === 0) {
    return <div data-layout-body="fill" className="px-[var(--layout-space-loose)] text-fg-muted">這個議題還沒有附件</div>
  }
  return (
    // 最後是一串條目(精簡檔案列):底照 layoutSpace.spec.md 總原則 ③ 第 3 條 = 預設 tight;撐滿的容器認不出一串、自判會給 48,所以手寫
    // @layout-space-magic-ok: compact FileItem 清單列距 4px(file-item.spec.md「List wrapper canonical(多 item 間距)」 Compact + surface=form 那一列 gap-1)
    <div data-layout-body="fill" className="flex flex-col gap-1 px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)]">
      {files.map((f) => (
        <FileItem key={f.name} mode="compact" name={f.name} onClick={() => toast({ title: `開啟「${f.name}」` })} />
      ))}
    </div>
  )
}

const ASIDE_TABS = [
  { value: 'detail', label: '詳情' },
  { value: 'activity', label: '活動' },
  { value: 'attachments', label: '附件' },
] as const

export const AsideHeaderTabs: Story = {
  name: '右側面板標頭分頁:議題詳情 / 活動 / 附件',
  args: { composer: false },
  argTypes: { composer: { name: '底部放留言輸入盒', control: 'boolean' } },
  parameters: {
    controls: { include: ['底部放留言輸入盒'] },
    docs: { description: { story: '切換「詳情」「活動」「附件」，觀察標題列的操作和分頁如何一起保留。議題可以隨時留言時，把「底部放留言輸入盒」打開，捲動內容時輸入盒固定在面板底部。' } },
  },
  render: function AsideHeaderTabsStory({ composer }) {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    const [selected, setSelected] = React.useState<Issue>(ISSUES[0])
    const [tab, setTab] = React.useState<string>('detail')
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar />}
          header={<PageHeader title={navLabel(activeId)} />}
          aside={
            <Tabs value={tab} onValueChange={setTab} className="contents">
              <AppShellAside
                title={`${selected.id} ${selected.title}`}
                contentType="issue-detail"
                widthRange={ISSUE_DETAIL_WIDTH}
                tabsSlot={
                  <TabsList size="sm">
                    {ASIDE_TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
                  </TabsList>
                }
                actions={
                  <>
                    <Button variant="text" size="sm" iconOnly startIcon={Link2} aria-label="複製議題連結" onClick={() => toast({ title: `已複製 ${selected.id} 的連結` })} />
                    <Button variant="text" size="sm" iconOnly startIcon={ExternalLink} aria-label="在新分頁開啟" onClick={() => toast({ title: `在新分頁開啟 ${selected.id}` })} />
                  </>
                }
                footer={composer ? <IssueCommentComposer /> : undefined}
              >
                <TabsContent value="detail" className="mt-0 focus-visible:focus-ring-inset"><IssueDetail issue={selected} /></TabsContent>
                <TabsContent value="activity" className="mt-0 focus-visible:focus-ring-inset"><IssueActivityList issue={selected} /></TabsContent>
                <TabsContent value="attachments" className="mt-0 focus-visible:focus-ring-inset"><IssueAttachmentList issue={selected} /></TabsContent>
              </AppShellAside>
            </Tabs>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <IssuesView selectedId={selected?.id} onSelectIssue={setSelected} />
        </AppShell>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// primary-sidebar + header tabs(W1-W6 canonical 落地範例)。
// @usage-ref: patterns/header-canonical/header-canonical.spec.md(W1-W6 + Background ownership)
// @usage-consumes: ChromeHeader tabsSlot + Tabs + TabsList + TabsTrigger + TabsContent
// 頁面內 status filter 走 header tabs(切的是本頁清單的篩選,屬於 local header):
// - Tabs root wrap 整 AppShell(Radix TabsList ↔ TabsContent 必同 Tabs root)
// - PageHeader 接 tabsSlot → ChromeHeader 自動 column mode:row 1 = title / row 2 = tabs
// - W1 border auto-suppress(header 不畫 border,TabsList 接管)/ W2 tabs padding 對齊 header(px-loose)/ W3 tabs size = sm / W4 flush stack
// - TabsContent 放 AppShell children 內,自動 Tabs context binding
// - 每個分頁真的篩選:未完成 = 狀態不是 Done、已完成 = 狀態是 Done(稽核 H13:原本三個分頁放同一份沒篩選的清單,點「已完成」照樣列出全部)
// - 分頁內容撐滿主內容區、四邊貼著捲動容器 → 焦點框往內(focus-canonical.md「框怎麼畫」:撐滿容器寬度的區塊)
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
const ISSUE_TABS: { value: IssueScope; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'open', label: '未完成' },
  { value: 'done', label: '已完成' },
]

export const PrimarySidebarWithTabs: Story = {
  name: '主側欄佈局 + 頁面分頁',
  parameters: {
    docs: { description: { story: '在頁首切換「全部」「未完成」「已完成」，只更新下方的清單。' } },
  },
  render: () => {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    const [selected, setSelected] = React.useState<Issue | null>(ISSUES[0])

    return (
      <Tabs defaultValue="all">
        <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
          <AppShell
            layout="primary-sidebar"
            mainMinWidth={MAIN_MIN_WIDTH}
            sidebar={<AcmeSidebar />}
            header={
              <PageHeader
                title={navLabel(activeId)}
                tabsSlot={
                  <TabsList size="sm">
                    {ISSUE_TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
                  </TabsList>
                }
              />
            }
            aside={
              <AppShellAside title={selected ? selected.id : '詳情'} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
                <IssueDetail issue={selected} />
              </AppShellAside>
            }
            asideOpen={asideOpen}
            onAsideOpenChange={setAsideOpen}
          >
            {/* 分頁內容撐滿主區的高(h-full):AppShell 的 <main> 是一般區塊(overflow-y-auto,不是 flex),flex-1 撐不到高 ——
                議題表格(maxHeight 100%)才會在自己的捲動區裡捲、離主區底 loose,跟沒有分頁的「主側欄佈局」一樣(BL-354 同族) */}
            {ISSUE_TABS.map((t) => (
              <TabsContent key={t.value} value={t.value} className="mt-0 h-full min-h-0 flex flex-col focus-visible:focus-ring-inset">
                <IssuesView
                  scope={t.value}
                  selectedId={selected?.id}
                  onSelectIssue={setSelected}
                />
              </TabsContent>
            ))}
          </AppShell>
        </SidebarProvider>
      </Tabs>
    )
  },
}

// 看板檢視頁(照抄下游 Tasks 的 Board 檢視;DS 沒有看板元件,待辦 BL-060 dropped,卡片照 BL-156 用 token + item anatomy 自組)。
// @usage-consumes: AppShell + PageHeader + _board-view.tsx(工具列 / 欄 / 泳道 / 卡片 / 拖曳)+ I18nProvider(EN_US_LABELS:下游 Tasks 是英文介面)
// 打開詳情 / 新增 / 匯出 / 編輯與刪除檢視在產品裡是對話框,範例用 Toast 說明(資料與權限是範例內的示範 state,權限全開)。
// 頁首檢視分頁:同 PrimarySidebarWithTabs 的接法(Tabs root 包整個 AppShell、PageHeader tabsSlot 放 TabsList sm);
// 分頁與圖示照 Tabs 展示「專案檢視分頁」(tabs.stories.tsx PROJECT_VIEW_TYPES:清單 List / 行事曆 CalendarDays / 看板 SquareKanban),看板選中。
// 範例只有看板:另外兩個分頁的內容是一句說明(沒有清單 / 行事曆檢視可放)。
const BOARD_PAGE_VIEWS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: 'list', label: 'List', icon: List },
  { value: 'calendar', label: 'Calendar', icon: CalendarDays },
  { value: 'board', label: 'Board', icon: SquareKanban },
]

// 側欄「Projects」群組:頁面是某一個專案 → 側欄選中那個專案、標頭 = 專案名(sidebar.spec.md「選中項的字 = 那一頁標頭的字」;
// 寫法同 ../Sidebar/sidebar.stories.tsx「所有專案」:標頭 = 選中的專案 ?? navLabel)。看板資料是 Mobile App v2 的,其他專案只放一句說明。
const BOARD_PROJECTS: DemoProject[] = [
  { id: 'proj-mobile-v2', label: 'Mobile App v2', children: [{ id: 'proj-mobile-ios', label: 'iOS' }, { id: 'proj-mobile-android', label: 'Android' }] },
  { id: 'proj-web-checkout', label: 'Web Checkout' },
  { id: 'proj-payments-api', label: 'Payments API' },
]
const BOARD_PROJECT = BOARD_PROJECTS[0]

/** 範例沒有內容可放的頁:一句說明(同下方「另外兩個分頁」的寫法);主內容區 / 分頁內容沒有外框 → 靠上(empty.spec.md「垂直定位」無框)。
 *  主內容區 / 分頁面板只放這一個 Empty,DS 自動擺(layoutSpace.css,BL-392),不傳 placement;左右 loose 寫在 className(主內容區 padding 0,
 *  layoutSpace.spec.md 規則 1;同下方 FullPageState —— 2026-12-12 前沒寫、左右貼主內容區的邊,header-content-sides 新登記這一格時量出) */
const BoardPageNote = ({ icon, children }: { icon: LucideIcon; children: string }) => (
  <Empty icon={icon} description={children} className="px-[var(--layout-space-loose)]" />
)

function BoardViewPage({ initialPrefs }: { initialPrefs?: React.ComponentProps<typeof BoardView>['initialPrefs'] }) {
  const [activeId, setActiveId] = React.useState<string>(BOARD_PROJECT.id)
  const project = BOARD_PROJECTS.flatMap((p) => [p, ...(p.children ?? [])]).find((p) => p.id === activeId)
  return (
    <I18nProvider labels={EN_US_LABELS}>
      <Tabs defaultValue="board">
        <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
          <AppShell
            layout="primary-sidebar"
            mainMinWidth={MAIN_MIN_WIDTH}
            sidebar={<AcmeSidebar projects={{ label: 'Projects', items: BOARD_PROJECTS }} />}
            header={
              <PageHeader
                title={project?.label ?? navLabel(activeId)}
                tabsSlot={
                  project && (
                    <TabsList size="sm">
                      {BOARD_PAGE_VIEWS.map((v) => (
                        <TabsTrigger key={v.value} value={v.value} startIcon={v.icon}>
                          {v.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  )
                }
              />
            }
          >
            {/* 分頁內容撐滿主區的高(h-full):AppShell 的 <main> 是一般區塊(overflow-y-auto,不是 flex),flex-1 撐不到高 ——
                看板要量得到主區的高,欄才會在離主區底 loose 處停住自己捲、分泳道時整個看板在自己的捲動區裡捲(欄頭列固定在上面)、
                橫向捲軸貼主區底(BL-354) */}
            {!project ? (
              <BoardPageNote icon={SquareKanban}>{`This example only includes the project board. In the product, this opens ${navLabel(activeId)}.`}</BoardPageNote>
            ) : BOARD_PAGE_VIEWS.map((v) => (
              <TabsContent key={v.value} value={v.value} className="mt-0 h-full min-h-0 flex flex-col focus-visible:focus-ring-inset">
                {v.value !== 'board' ? (
                  <BoardPageNote icon={v.icon}>{`This example only includes the board view. In the product, this tab opens the ${v.label.toLowerCase()} view.`}</BoardPageNote>
                ) : project.id !== BOARD_PROJECT.id ? (
                  <BoardPageNote icon={SquareKanban}>{`This example only includes the ${BOARD_PROJECT.label} board. In the product, this tab opens the ${project.label} board.`}</BoardPageNote>
                ) : (
                  <BoardView
                    projectName={BOARD_PROJECT.label}
                    initialPrefs={initialPrefs}
                    onOpenItem={(item) => toast({ title: `${item.index} ${item.title}`, description: 'Opens the work item details in the product' })}
                    onCreateItem={({ category, laneTitle }) =>
                      toast({ title: `Create work item in ${category}${laneTitle ? `, ${laneTitle}` : ''}`, description: 'Opens the create dialog in the product' })
                    }
                  />
                )}
              </TabsContent>
            ))}
          </AppShell>
        </SidebarProvider>
      </Tabs>
      <Toaster />
    </I18nProvider>
  )
}

export const BoardViewByStatus: Story = {
  name: '看板檢視頁',
  parameters: {
    docs: {
      description: {
        story: '將卡片拖到另一欄可變更狀態，在同一欄內拖曳可調整順序。從工具列的「⋮」打開「Group by task group」分成泳道，再把卡片拖到另一列，就能變更任務群組。DS 沒有看板元件，此頁示範如何用現有零件組合。',
      },
    },
  },
  render: () => <BoardViewPage />,
}

// 只供量測(頭像框清單與無障礙掃描要一打開就是泳道):讀者在「看板檢視頁」的「⋮」選單切換
export const BoardViewSwimlanes: Story = {
  name: '看板檢視頁:依任務群組分泳道',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '把卡片拖到另一列可變更任務群組。子任務留在原群組，欄名固定在上方。' } },
  },
  render: () => <BoardViewPage initialPrefs={{ groupByTaskGroup: true }} />,
}

//
// primary-header mode — global header 橫跨頂部 + local header 仍在 main col 頂。
//
// @usage-ref: app-shell.spec.md「primary-header = primary-sidebar + 一條 global header」段(2-layer model)
// @usage-consumes: ChromeHeader + Sidebar + GlobalHeader + PageHeader + IssuesView
//
// 2026-05-21 v2 per user clarification「primary-header = primary-sidebar + 一條 global header」:
// - **Row 1 globalHeader**:跨頁 chrome(WorkspaceBrand 左 + account / search 右),對齊
// - **Row 1 globalHeader**:跨頁 chrome(WorkspaceBrand 左 + account / search 右)
//   (2026-10-14 起;`viewportInsetTop` 只對不在 AppShell 裡的 Sidebar 有作用,這裡不傳)
// - **Main col 仍有 local header(PageHeader)** — 當前頁 title / breadcrumb / page actions
// - **Main col 仍有 local header(PageHeader)** — 當前頁 title / breadcrumb / page actions(上層整個 app 共用、下層屬於當前頁)
// - **Menu 放不下時**(沒有固定斷點,用各區最小寬現算):按開關叫出的 Menu 左側浮層從視窗頂端起、蓋住 globalHeader →
//   AcmeSidebar 讀 `useSidebarSurface()`(這一份畫在浮層裡)+ `useAppShell().layout`,只在**浮層那一份**把整條 globalHeader 搬進 SidebarHeader
//   (brand 左 + 帳號 avatar 右,鏡像桌面 global bar;SidebarHeader = ChromeHeader 基底 → 結構 SSOT、非手刻);被浮層蓋住的細列那一份不補、不跳。
//   **不放 SidebarFooter**(primary-header 帳號家在 header 右,非 footer — footer 是 primary-sidebar 慣例)。
//   Menu 並排時維持無 header/footer。見 app-shell.spec.md「帳號入口(Account entry)放置 SSOT」的「浮層精修」子句。
//   (把 Storybook 視窗縮到 Menu 放不下、再按 globalHeader 最左的開關,即可見浮層頂排一排品牌 + 帳號。)
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
export const PrimaryHeader: Story = {
  name: '主標頭佈局 — 全域+本地兩層',
  parameters: {
    docs: { description: { story: '全站標頭放品牌和帳號，頁首保留本頁操作。縮窄視窗後，用左上角的開關叫出側欄。' } },
  },
  render: () => {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    const [selected, setSelected] = React.useState<Issue | null>(ISSUES[0])

    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-header"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={
            <AcmeSidebar
              includeWorkspaceBrand={false}
              includeUserFooter={false}
            />
          }
          globalHeader={<GlobalHeader />}
          header={
            <PageHeader
              title={navLabel(activeId)}
              includeSidebarTrigger={false}
            />
          }
          aside={
            <AppShellAside title={selected ? selected.id : '詳情'} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
              <IssueDetail issue={selected} />
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <IssuesView
            selectedId={selected?.id}
            onSelectIssue={setSelected}
          />
        </AppShell>
      </SidebarProvider>
    )
  },
}

// ── 整頁 404 / 403 / 載入失敗(Empty 放在主內容區;empty.spec.md「整頁狀態」)────────────────────
// ── 消費的 SSOT ──
//   - Empty(標題 + 說明 + 動作;標題 titleAs="h1" = 這一頁唯一的 h1,外觀仍是 Empty 標題那一格 —— empty.spec.md「A11y 預設」Title slot heading level、「整頁狀態」)
//   - 主內容區沒有外框 → 靠上:empty.spec.md「垂直定位」無框那一列(頂部對齊、上下 2 × `--layout-space-bottom`;「整頁狀態」第 4 點,
//     user 2026-11-28 選研究頁的甲、取代 C22 的「狀態置中」)。主內容區只放一個 Empty 時由 DS 擺(layoutSpace.css,BL-392),不傳 placement;
//     左右照 layoutSpace.spec.md 規則 1 = `--layout-space-loose`(主內容區 padding 0,左右由這裡給)
//   - 導覽照常:primary-header 的 GlobalHeader(品牌、側欄開關、帳號)+ AcmeSidebar 與「主標頭佈局」那一則同一份(@story-baseline 同檔 PrimaryHeader)
//   - 動作:404 = 回首頁(Dashboard);403 = 申請存取(empty.spec.md「何時用」容器級無權限提示那一條的 request-access 規則,整頁同樣適用);載入失敗 = 重新載入
//   - 圖示:載入失敗帶 ServerCrash(empty.spec.md「整頁狀態」第 5 點,user 2026-12-24 選;選填,產品可以不放或換掉);404 / 403 不帶
//   - Toast(申請送出的回饋;每個獨立 story root 掛一個 Toaster,toast.spec.md)
// 閘:scripts/gates/browser/header-first-gap-invariant.mjs 的 appshell-full-page-404 / -403 / -500(全域標頭底 → 狀態頂 = 2 × --layout-space-bottom、頁面唯一的 h1 = 狀態標題、有動作;載入失敗另驗標題上方有圖示)。

/** 整頁狀態:主內容區沒有外框 → 貼上方、上下 2 × bottom(empty.spec.md「垂直定位」無框;主內容區只放它,DS 自動擺,不傳 placement);標題 titleAs="h1"(頁面上唯一的 h1)。 */
function FullPageState({ icon, title, description, action }: UnreachableState) {
  return (
    <Empty
      titleAs="h1"
      icon={icon}
      title={title}
      description={description}
      action={action}
      className="px-[var(--layout-space-loose)]"
    />
  )
}

/** 打不開的那一頁(側欄沒有這一項:404 是已刪除的專案、403 是別人的私人專案、載入失敗是從連結打開的頁)—— 選中項 = 這個 id 時主內容區放整頁狀態、不放本頁標頭 */
const UNREACHABLE = 'unreachable-page'

/**
 * 打開一條連結卻到不了那一頁:全域標頭與 Menu 照常(還能去別的地方),主內容區只放整頁狀態。
 * 那一頁不存在 / 看不到 / 沒載入 → 沒有本頁的標題與動作可放,主內容欄不放本頁標頭;狀態標題就是這一頁的 h1【AI 推導 2026-11-26】。
 * 從 Menu、404 的「回到 Dashboard」或載入失敗的「重新載入」換頁後,回到一般頁面的樣子(本頁標頭 + 議題清單,同「主標頭佈局」那一則)。
 */
function UnreachablePageShell({ state }: { state: (goTo: (id: string) => void) => UnreachableState }) {
  const [activeId, setActiveId] = React.useState<string>(UNREACHABLE)
  const [asideOpen, setAsideOpen] = React.useState(false)
  const [selected, setSelected] = React.useState<Issue | null>(ISSUES[0])
  const unreachable = activeId === UNREACHABLE
  const page = state(setActiveId)
  return (
    <>
      <Toaster />
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-header"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar includeWorkspaceBrand={false} includeUserFooter={false} />}
          globalHeader={<GlobalHeader />}
          header={unreachable ? undefined : <PageHeader title={navLabel(activeId)} includeSidebarTrigger={false} />}
          aside={
            unreachable ? undefined : (
              <AppShellAside title={selected ? selected.id : '詳情'} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
                <IssueDetail issue={selected} />
              </AppShellAside>
            )
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          {unreachable ? <FullPageState {...page} /> : <IssuesView selectedId={selected?.id} onSelectIssue={setSelected} />}
        </AppShell>
      </SidebarProvider>
    </>
  )
}

type UnreachableReason = 'deleted' | 'noAccess' | 'loadFailed'
type UnreachableState = { icon?: LucideIcon; title: string; description: string; action: React.ReactNode }
/** 打不開的原因決定說明與下一步:不存在 → 帶人離開;存在但看不到 → 申請存取;沒載入 → 重新載入(empty.spec.md「整頁狀態」) */
const UNREACHABLE_STATES: Record<UnreachableReason, (goTo: (id: string) => void) => UnreachableState> = {
  deleted: (goTo) => ({
    title: '找不到這個專案',
    description: '「舊版計費系統」可能已被刪除,或連結打錯了。請向分享連結的人確認,或回到 Dashboard 看你參與的專案。',
    action: <Button variant="primary" onClick={() => goTo('dashboard')}>回到 Dashboard</Button>,
  }),
  noAccess: () => ({
    title: '你沒有這個專案的存取權限',
    description: '「2027 年度預算」是私人專案,只有成員看得到。送出申請後,專案擁有者 Alan Chen 核准就會寄信通知你。',
    action: <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已送出申請,Alan Chen 核准後會寄信通知你' })}>申請存取</Button>,
  }),
  loadFailed: (goTo) => ({
    icon: ServerCrash,
    title: '這一頁載入不出來',
    description: '伺服器沒有回應。請重新載入，還是不行就過幾分鐘再試。',
    action: <Button variant="primary" onClick={() => goTo('dashboard')}>重新載入</Button>,
  }),
}

export const FullPageNotFound: Story = {
  name: '整頁打不開 — 已刪除、沒有權限或載入失敗',
  args: { reason: 'deleted' },
  argTypes: {
    reason: { name: '打不開的原因', control: { type: 'radio', labels: { deleted: '專案已刪除', noAccess: '沒有權限', loadFailed: '載入失敗' } }, options: ['deleted', 'noAccess', 'loadFailed'] },
  },
  parameters: {
    controls: { include: ['打不開的原因'] },
    docs: { description: { story: '打開連結卻到不了那一頁時，保留全站導覽，主內容區說明原因和下一步。專案已刪除，提供「回到 Dashboard」。專案還在、只是沒有權限，提供「申請存取」。伺服器沒有回應，提供「重新載入」；圖示可以不放，也可以換成產品自己的插圖。' } },
  },
  render: ({ reason = 'deleted' }) => <UnreachablePageShell key={reason} state={UNREACHABLE_STATES[reason]} />,
}

// 下面兩則只供量測(header-first-gap-invariant.mjs 量 403、載入失敗的上緣與唯一的 h1):讀者在「整頁打不開」切換「打不開的原因」
export const FullPageNoAccess: Story = {
  name: '整頁 403 — 沒有權限的私人專案',
  tags: ['test-only'],
  render: () => <UnreachablePageShell state={UNREACHABLE_STATES.noAccess} />,
}

export const FullPageLoadFailed: Story = {
  name: '整頁載入失敗 — 伺服器沒有回應',
  tags: ['test-only'],
  render: () => <UnreachablePageShell state={UNREACHABLE_STATES.loadFailed} />,
}

// ── AI agent(第四區)──────────────────────────────────────────────────────────

/** 議題助理回覆裡指向 Active sprint 頁的連結要做的事(換頁由示範產品給;收起浮層由 AppShell 給)—— 經 context 交給回覆那一則 */
const OpenActiveSprintContext = React.createContext<() => void>(() => undefined)

/** 回覆連結指向的那一頁(id = 側欄項目、網址;連結字 = 那一頁的標頭字,讀同一份 navLabel) */
const ACTIVE_SPRINT = 'active-sprint'

/**
 * 議題助理的回覆:「Active sprint」連結 = 從 AI agent 導向 Main(app-shell.spec.md「版面規則」§4 末條):產品自己的導航(換到 Active sprint 頁)
 * 與 `useAppShell().navigateFromAgent()` 放在同一個事件裡 —— AI agent 是浮層時收起、讓 Main 的目標端到眼前;並排時維持開著。
 * 連結字 = 目標頁的標頭字(同一份 navLabel;2026-11-15 前那一頁叫 Insights,改名理由見 _demo-helpers.tsx MAIN_NAV)。
 */
function TriageReply() {
  const onOpenActiveSprint = React.useContext(OpenActiveSprintContext)
  const { navigateFromAgent } = useAppShell()
  return (
    <>
      有兩筆。ENG-1042「登入後 redirect 失敗」由 Alan Chen 處理中，週五到期。ENG-1041「Stripe webhook timeout」由 Jamie Lin 負責，還沒開始，下週一到期，建議今天先處理。Sprint 42 還沒完成的議題都整理在{' '}
      <a
        href={`#${ACTIVE_SPRINT}`}
        data-agent-link={ACTIVE_SPRINT}
        onClick={(event) => {
          event.preventDefault()
          onOpenActiveSprint()
          navigateFromAgent()
        }}
      >
        {navLabel(ACTIVE_SPRINT)}
      </a>
      。
    </>
  )
}

/**
 * 議題助理:AI agent 面板的示範內容(AgentPanel 家族,`agent-panel.stories.tsx` 同一組元件)。
 * 面板關閉時右下角入口鈕接手(`AgentPanelDock`);寬度用 DS 預設(最小 360 / 初始 400 / 最大 640)。
 * 輸入盒、送出、加附件、標題列的歷史與 + 都接上真的行為(共用對話模型 stories-helpers/scene/agent-demo.tsx;
 * 稽核 M058:原本 + 與加附件接空函式,按了沒反應)。
 */
function IssueAssistant({ onOpenActiveSprint, persistentElements }: { onOpenActiveSprint: () => void; persistentElements?: () => Element[] }) {
  const demo = useAgentDemo({
    sessions: [
      {
        id: 'triage',
        title: '本週 P0 議題整理',
        group: '今天',
        messages: [
          { role: 'user', content: '這週還有哪些 P0 沒處理完?' },
          { role: 'agent', content: <TriageReply /> },
        ],
      },
    ],
  })
  return (
    <OpenActiveSprintContext.Provider value={onOpenActiveSprint}>
      <AgentPanelDock defaultOpen logoState="still">
        {({ close, logoState }) => (
          <AgentPanel onClose={close} persistentElements={persistentElements}>
            <AgentPanelHeader {...demo.header} logoState={logoState} onClose={close} />
            <DemoConversation messages={demo.messages} />
            <AgentPromptInput {...demo.prompt} placeholder="問我或指派工作…" />
          </AgentPanel>
        )}
      </AgentPanelDock>
    </OpenActiveSprintContext.Provider>
  )
}

/**
 * 四區都在的整頁(Menu + Main + Right panel + AI agent)。
 * `frameWidth`:放進**模擬瀏覽器**(`stories-helpers/scene/simulated-browser.tsx`,story-rules.md「整頁情境」),畫布寬 = `frameWidth` ——
 * 不用縮視窗就看得到「放不下」的樣子,而且畫布邊框標出這個瀏覽器視窗的範圍。AppShell 撐滿畫布(`h-full`),AI agent 浮層本來就以 AppShell 根節點定位;
 * Menu 浮層(Sheet)以 `portalContainer` 傳送進帶 transform 的畫布,側板與遮罩不跑出視窗。2026-10-14 版用裸 `<div style={{ width }}>` 釘殼寬:
 * AI agent 浮層停在畫面中段、右側一大片空白,Menu 浮層的遮罩蓋到殼外(2026-10-15 r1b 複驗 F10)。
 * `agent`:AI agent 由 story 自己給(拿到換頁函式與「浮層時仍要可用的節點」,回傳 AgentPanelDock)—— 有沒有預設開著的 AI agent 寫在 story 上看得到,
 * docs 隔離閘(`scripts/gates/browser/dialog-coexistence-invariant.mjs` D 靜態)也才判得出來;沒給 = 沒有 AI agent。
 * `keep` = 模擬瀏覽器的工具列:它不是宿主(`stories-helpers/scene/simulated-browser.tsx` 檔頭契約),AI agent 浮層開著時網址列仍要點得到 →
 * 傳進 AgentPanel 的 `persistentElements`(同 agent-panel / file-viewer 展示的寫法;2026-10-20 r1b 複核 D3:漏傳時工具列整條被設成 inert)。
 * 沒有網址的 modal(Menu 浮層是 Sheet)照既有做法蓋住一切、不保留工具列(agent-panel 展示的刪除確認框同理)。
 */
function FourRegionShell({ frameWidth, agent }: { frameWidth?: number; agent?: (navigate: (id: string) => void, keep: () => Element[]) => React.ReactNode }) {
  const [activeId, setActiveId] = React.useState<string>('inbox')
  const [asideOpen, setAsideOpen] = React.useState(true)
  const [selected, setSelected] = React.useState<Issue | null>(ISSUES[0])
  const [canvas, setCanvas] = React.useState<HTMLDivElement | null>(null)
  const toolbarRef = React.useRef<HTMLDivElement | null>(null)
  const keep = React.useCallback(() => [toolbarRef.current].filter((el): el is HTMLDivElement => !!el), [])
  // 換頁(示範產品的導航邏輯,不是 AppShell 規則):Active sprint 是自己的一頁,右側的議題詳情跟它無關 → 一起收起
  // (換頁時議題詳情一起收 —— 詳情屬於原頁的那一筆;2026-10-15 r1b 複驗 F11:原本 Main 換到這一頁(當時叫 Insights),右側仍掛著 ENG-1042)。其餘選單項示範仍是議題清單,詳情保留。
  const navigate = React.useCallback((id: string) => {
    setActiveId(id)
    if (id === ACTIVE_SPRINT) setAsideOpen(false)
  }, [])
  const shell = (
    // 放進畫布時:SidebarProvider 預設 `min-h-svh` 會把殼撐到整個視窗高、超出畫布 → 取消並撐滿畫布(先例 sidebar.anatomy.stories.tsx「狀態行為」)
    <SidebarProvider activeId={activeId} onActiveChange={navigate} style={frameWidth ? { minHeight: 'auto', height: '100%' } : undefined}>
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={MAIN_MIN_WIDTH}
        className={frameWidth ? 'h-full' : undefined}
        portalContainer={frameWidth ? canvas : undefined}
        sidebar={<AcmeSidebar />}
        header={<PageHeader title={navLabel(activeId)} />}
        aside={
          <AppShellAside title={selected ? selected.id : '詳情'} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
            <IssueDetail issue={selected} />
          </AppShellAside>
        }
        asideOpen={asideOpen}
        onAsideOpenChange={setAsideOpen}
        agent={agent?.(navigate, keep)}
      >
        {activeId === ACTIVE_SPRINT ? <ActiveSprintView /> : <IssuesView selectedId={selected?.id} onSelectIssue={setSelected} />}
      </AppShell>
    </SidebarProvider>
  )
  if (!frameWidth) return shell
  return (
    <div className="flex h-dvh flex-col p-[var(--layout-space-loose)]">
      {/* 畫布左右各 1px 邊框:外框寬 = frameWidth + 2,畫布(= 這個瀏覽器視窗)剛好 frameWidth */}
      <div className="flex min-h-0 flex-1 flex-col" style={{ width: frameWidth + 2 }}>
        <SimulatedBrowser url={`/${activeId}`} height="fill" canvasRef={setCanvas} toolbarRef={toolbarRef}>
          {shell}
        </SimulatedBrowser>
      </div>
    </div>
  )
}

// 2026-10-15 r1b 複驗 N5:原說明寫「一般桌機寬度下四區並存」,實測 1520 才四區並排(1440 只有細列 + 三區)→ 改寫成算式;F3:載入即浮層 → docs 隔離。
// 四區版面:由左至右 Menu、Main、Right panel、AI agent(app-shell.spec.md「版面規則」;user 2026-10-14 規格)。
// 依 Right → AI agent → Menu 的順序,每一步只看各區最小寬:放得下就並排,放不下時 Right 仍並排、AI agent 變右側浮層、Menu 收成細列。
// 四區同時並排要 Main 600 + 詳情 320 + 任務助理 360 + Menu 240 = 1520 以上(Menu 展開時取代細列);窄一點先收起 Menu(只剩細列),
// 再窄到 Main + 細列 + 詳情 + 任務助理的最小寬也放不下(細列 48 時是 1328)AI agent 變浮層。沒有任何固定斷點。
// AI agent 回覆裡的「Active sprint」連結 = 從 AI agent 導向 Main:並排時 Main 換到 Active sprint 頁、AI agent 維持開著(§4 末條);右側的議題詳情跟著換頁收起。
// 文件頁的畫布比 1328 窄,這一則載入時 AI agent 就是浮層(遮罩 + 底下不可操作),所以在文件頁各自進 iframe(story-rules.md「預設開啟的模態浮層 story」)。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
export const FourRegions: Story = {
  name: '四區版面 — 議題追蹤 + 詳情 + 任務助理',
  parameters: {
    docs: {
      story: openOverlayDocsStory('720px'),
      description: { story: '逐漸縮窄視窗。詳情留在主內容旁，任務助理改為浮層，側欄則收成細列。切換時機取決於各區的最小寬度，要逐一調寬度比較，看設計規格「狀態行為」。' },
    },
  },
  render: () => <FourRegionShell agent={(navigate, keep) => <IssueAssistant onOpenActiveSprint={() => navigate(ACTIVE_SPRINT)} persistentElements={keep} />} />,
}

// 2026-10-15 r1b 複驗 F3(docs 頁互相 inert 卡死 → docs 隔離)、F10(裸 div 釘寬 → 模擬瀏覽器)。
// AI agent 放不下時變右側浮層(OpenSnapshot,M15):模擬瀏覽器的視窗寬 1100px —— Main 最小 600 + 細列 48 + 詳情最小 320 之後,只剩 132px,
// 放不下 AI agent 的最小寬 360 → AI agent 改成蓋在右側的浮層:寬度照紀錄(沒調過 = 初始 400)、左側至少留 48px、底下鋪遮罩、
// 底下其餘區域暫時不能操作;點遮罩、按 ×、或焦點在面板裡按 Esc 都會收起(對話與草稿保留,入口鈕接手)。Menu 也放不下,只剩細列。
// 點回覆裡的「Active sprint」連結 → Main 換到 Active sprint 頁,浮層的 AI agent 自己收起、焦點交給 Main(使用者要看的目標端到眼前;§4 末條)。
// 2026-10-14 前這個狀態由「容器 < 960」決定(agent-panel 展示的「窄畫布:蓋板與遮罩」),現在每次用各區最小寬現算。
// 載入就是浮層(遮罩 + 底下不可操作、焦點進面板)→ 文件頁各自進 iframe(story-rules.md「預設開啟的模態浮層 story」)。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
// 只供量測(app-shell-layout-invariant.mjs 量放不下時的浮層):讀者在設計規格「狀態行為」調寬度
export const AgentOverlay: Story = {
  name: '任務助理放不下時 — 右側浮層',
  tags: ['test-only'],
  parameters: {
    docs: {
      story: openOverlayDocsStory('720px'),
      description: { story: '將視窗設為 1,100px 時，主內容、細列和詳情占去 968px，放不下最少要 360px 的任務助理。按遮罩可收起浮層。' },
    },
  },
  render: () => <FourRegionShell frameWidth={1100} agent={(navigate, keep) => <IssueAssistant onOpenActiveSprint={() => navigate(ACTIVE_SPRINT)} persistentElements={keep} />} />,
}

// 2026-10-15 r1b 複驗 F7(原寫「600 + 細列 48 + 320 之後只剩 80」,字面相減是 32;模型比的是 available − reserved + 細列)、F10(模擬瀏覽器 + 浮層傳送進畫布)。
// Menu 放不下時按開關 → 左側浮層(OpenSnapshot,M15):模擬瀏覽器的視窗寬 1000px、詳情開著 —— Main 600 + 詳情 320 之後剩 80px
// (Menu 展開時取代細列,所以細列不另扣),
// Menu(最小 240)放不下,收成細列(開關紀錄仍是「開」,這叫「暫藏」)。這時按開關(或 ⌘B)叫出左側浮層:從版面左緣蓋住細列、
// 寬度照紀錄、可拖寬、右側至少留 48px;再按開關、按 Esc 或點浮層外 → 收回細列,之後視窗放寬放得下時 Menu 自己回來並排。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
// 只供量測(app-shell-layout-invariant.mjs 量 Menu 浮層):讀者在設計規格「狀態行為」調寬度
export const MenuOverlay: Story = {
  name: 'Menu 放不下時 — 按開關出左側浮層',
  tags: ['test-only'],
  parameters: {
    docs: { description: { story: '在 1,000px 寬的視窗中打開詳情，側欄會收成細列。按側欄開關叫出浮層，可拖曳調整寬度。' } },
  },
  render: () => <FourRegionShell frameWidth={1000} />,
  play: async ({ canvasElement }) => {
    // Menu 此刻是暫藏(只剩細列);按一下 Main 頁首最左的開關 = 叫出左側浮層
    await userEvent.click(within(canvasElement).getByRole('button', { name: '切換側邊欄' }))
  },
}

// ── 並存對話框(2026-11-28;下游 Tasks「任務詳情對話框 + AI agent」回報的 DS 範例)─────────────────────

const ISSUE_STATUS_OPTIONS: SelectOption[] = (['Backlog', 'In Progress', 'In Review', 'Done'] as const).map((s) => ({ value: s, label: s }))
// 照片走照片名冊(stories-helpers/data/people.ts DemoPersonName;同一個人全 DS 同一張臉);已選值也要傳這裡的物件(同 agent-panel.stories.tsx 任務對話框)。
// ISSUES 的 Marco Tsai(ENG-1035 負責人)不在名冊、DS 裡沒有他的照片 → 只給名字、不給 avatarUrl,頭像顯示縮寫(不借別人的臉)
const ISSUE_PEOPLE: PersonData[] = [...(['Alan Chen', 'Jamie Lin', 'Sophia Wang'] as const).map((name) => demoPersonData(name, 48)), { name: 'Marco Tsai' }]
const issuePerson = (name: string) => ISSUE_PEOPLE.find((p) => p.name === name) ?? null
const issuePersonName = (p: PersonValue) => (typeof p === 'string' ? p : p.name)

/**
 * 議題詳情對話框:有自己網址的 modal(`/issues/ENG-1042`),與 AI agent 並存(`../Dialog/dialog.spec.md`「並存」)。
 * 傳送目的地與常駐節點都從 `useAppShell().coexistence` 拿(`app-shell.spec.md`「Dialog / Sheet / Popover 互動」並存 modal)——
 * 不自己量 AI agent 的寬、不自己包殼;模擬瀏覽器的工具列不是宿主,接在常駐節點後面(`stories-helpers/scene/simulated-browser.tsx` 檔頭契約)。
 * 版面 = agent-panel.stories.tsx 任務對話框同款:header 一行、body 四個 Field 疊成一欄(寬預設 md)、footer 取消 / 儲存。
 */
function IssueDetailDialog({ issue, keep, onClose }: { issue: Issue; keep: () => Element[]; onClose: () => void }) {
  const { coexistence } = useAppShell()
  const persistentElements = React.useCallback(() => [...coexistence.persistentElements(), ...keep()], [coexistence, keep])
  const form = useFormValidation({
    initialValues: { title: issue.title, status: issue.status as string, assignee: issue.assignee, due: issue.due },
    intent: 'update',
    validate: { title: (v) => (String(v).trim() ? undefined : '標題必填') },
    // 送出成功 → Toast(form-validation.spec.md「Submit 成功宣告」,同 agent-panel.stories.tsx 任務對話框)→ 關掉對話框
    onSubmit: () => { toast({ variant: 'success', title: '議題已更新' }); onClose() },
  })
  // 定位框第一次 commit 前是 null:等它有值再開(app-shell.spec.md Hook contract)
  if (!coexistence.portalContainer) return null
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }} persistentElements={persistentElements}>
      {/* 本體在定位框置中;遮罩蓋整個宿主(coexistence.maskContainer,這裡 = 模擬瀏覽器畫布),含 AppShell 外的平台 App Bar —— 定位框裡那段在本體之下、框外由宿主那段蓋 */}
      <DialogContent height="hug" portalContainer={coexistence.portalContainer} maskContainer={coexistence.maskContainer} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{issue.id} {issue.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field required id="coexist-issue-title" invalid={!!form.errors.title}>
              <FieldLabel>標題</FieldLabel>
              <Input {...form.getInputProps('title')} />
              <FieldError>{form.errors.title}</FieldError>
            </Field>
            <Field>
              <FieldLabel>狀態</FieldLabel>
              <Select aria-label="狀態" options={ISSUE_STATUS_OPTIONS} {...form.getInputProps('status')} />
            </Field>
            <Field>
              <FieldLabel>負責人</FieldLabel>
              <PeoplePicker aria-label="負責人" value={issuePerson(form.values.assignee)} people={ISSUE_PEOPLE} onChange={(v) => form.setFieldValue('assignee', v[0] ? issuePersonName(v[0]) : '')} />
            </Field>
            <Field>
              <FieldLabel>截止日</FieldLabel>
              <DatePicker aria-label="截止日" typeable {...form.getInputProps('due')} value={form.values.due || null} />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>取消</Button>
          <Button id="coexist-issue-save" variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>儲存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 左側平台 App Bar:AppShell **外面**、在它左邊的一條(多個 app 共用的平台切換列;下游 workspace 的平台形狀,2026-11-29 回報)。
 * 並存對話框 test-only 快照用 —— 並存遮罩要蓋到它(宿主 = 整頁)。只放平台裡的 app 切換鈕(只有圖示的 `text` 鈕,名稱靠 aria-label 與自動提示);
 * 寬 = Menu 細列寬 `--sidebar-width-icon`、底色與邊線同側欄,目前所在的 app 只標 `aria-current`(畫面細節【AI 推導】,只在 test-only 快照裡出現)。
 */
function PlatformAppRail() {
  return (
    <nav aria-label="Acme 工作平台" className="flex w-[var(--sidebar-width-icon)] flex-shrink-0 flex-col items-center gap-[var(--layout-space-tight)] border-r border-border bg-surface py-[var(--layout-space-tight)]" data-demo-app-bar="">
      <Button iconOnly variant="text" startIcon={ListChecks} aria-label="任務" aria-current="page" />
      <Button iconOnly variant="text" startIcon={FileText} aria-label="文件" />
      <Button iconOnly variant="text" startIcon={CalendarDays} aria-label="行事曆" />
    </nav>
  )
}

/**
 * 並存對話框的整頁:模擬瀏覽器(story-rules.md「整頁情境」)裡的 AppShell —— Menu + 議題清單 + 任務助理(+ 選填 Right panel)。
 * 點列尾「詳情」開議題詳情對話框(網址列跟著變成那一筆);換頁(Menu 或任務助理回覆裡的連結)= 網址換了,對話框跟著關。
 * `frameWidth`:模擬瀏覽器畫布寬(同 FourRegionShell);`openIssueId` / `asideIssueId`:test-only 快照一開場就開著的對話框 / Right panel(M15)。
 * `appBar`:AppShell 外面多一條平台 App Bar(test-only 快照用:量並存遮罩蓋到 AppShell 外、點它關對話框)。
 *   `'top'` = 在 AppShell 上方:AppShell 的 `portalContainer` 傳整個畫布(含 App Bar),並存遮罩照預設跟著它蓋整個畫布。
 *   `'start'` = 在 AppShell 左側(下游 workspace 的平台形狀,2026-11-29 回報):Menu 浮層要從 AppShell 的左緣開始(app-shell.spec.md「版面規則」§9),
 *   所以 AppShell 的 `portalContainer` 只能傳 App Bar 右邊那一塊(帶 transform);並存的宿主(整個畫布,含 App Bar)另用 `coexistence.maskContainer` 指定。
 * `agent`:同 FourRegionShell —— 由 story 給(拿到換頁函式與工具列),「預設開著 AI agent」寫在 story 上看得到(docs 隔離閘追得到)。
 */
function CoexistShell({ frameWidth, openIssueId, asideIssueId, appBar, agent }: {
  frameWidth?: number
  openIssueId?: string
  asideIssueId?: string
  appBar?: 'top' | 'start'
  agent: (navigate: (id: string) => void, keep: () => Element[]) => React.ReactNode
}) {
  const [activeId, setActiveId] = React.useState<string>('inbox')
  const [openId, setOpenId] = React.useState<string | null>(openIssueId ?? null)
  const [asideOpen, setAsideOpen] = React.useState(!!asideIssueId)
  const [canvas, setCanvas] = React.useState<HTMLDivElement | null>(null)
  // App Bar 在左側時 AppShell 那一塊(Menu 浮層的傳送目的地)
  const [shellBlock, setShellBlock] = React.useState<HTMLDivElement | null>(null)
  const toolbarRef = React.useRef<HTMLDivElement | null>(null)
  const keep = React.useCallback(() => [toolbarRef.current].filter((el): el is HTMLDivElement => !!el), [])
  const navigate = React.useCallback((id: string) => { setActiveId(id); setOpenId(null) }, [])
  const openIssue = ISSUES.find((i) => i.id === openId) ?? null
  const asideIssue = ISSUES.find((i) => i.id === asideIssueId) ?? null
  const startBar = appBar === 'start'
  const shell = (
    // 殼撐滿畫布剩下的高(SidebarProvider 預設 min-h-svh 會撐出畫布,同 FourRegionShell 取消)
    <SidebarProvider activeId={activeId} onActiveChange={navigate} style={{ minHeight: 0, flex: '1 1 0%' }}>
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={MAIN_MIN_WIDTH}
        className="h-full"
        portalContainer={startBar ? shellBlock : canvas}
        coexistence={startBar ? { maskContainer: canvas } : undefined}
        // 平台 App Bar 在 AppShell 外、排在它前面:內建的「跳到主要內容」關掉,改放在 App Bar 之前(下方畫布第一個子節點),仍是整頁 Tab 第一站(BL-140)
        skipToMain={!appBar}
        sidebar={<AcmeSidebar />}
        header={<PageHeader title={navLabel(activeId)} />}
        aside={asideIssue ? (
          <AppShellAside title={asideIssue.id} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
            <IssueDetail issue={asideIssue} />
          </AppShellAside>
        ) : undefined}
        asideOpen={asideOpen}
        onAsideOpenChange={setAsideOpen}
        agent={agent(navigate, keep)}
      >
        {activeId === ACTIVE_SPRINT
          ? <ActiveSprintView />
          : <IssuesView selectedId={openId ?? undefined} onSelectIssue={() => undefined} onOpenIssue={(issue) => setOpenId(issue.id)} />}
        {openIssue && <IssueDetailDialog key={openIssue.id} issue={openIssue} keep={keep} onClose={() => setOpenId(null)} />}
      </AppShell>
    </SidebarProvider>
  )
  return (
    <div className="flex h-dvh flex-col p-[var(--layout-space-loose)]">
      {/* 畫布左右各 1px 邊框:外框寬 = frameWidth + 2(同 FourRegionShell);沒給 = 撐滿 story */}
      <div className="flex min-h-0 flex-1 flex-col" style={frameWidth ? { width: frameWidth + 2 } : undefined}>
        <SimulatedBrowser url={openIssue ? `/issues/${openIssue.id}` : `/${activeId}`} height="fill" canvasRef={setCanvas} toolbarRef={toolbarRef}>
          {appBar && <SkipToMain />}
          {startBar ? (
            <div className="flex h-full min-h-0 w-full">
              <PlatformAppRail />
              {/* AppShell 那一塊:帶 transform,Menu 浮層(fixed)以它為準、從它的左緣開始 */}
              <div ref={setShellBlock} className="flex min-h-0 min-w-0 flex-1 flex-col" style={{ transform: 'translateZ(0)' }} data-demo-shell-block="">
                {shell}
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-0 w-full flex-col">
              {appBar === 'top' && <PlatformAppBar />}
              {shell}
            </div>
          )}
        </SimulatedBrowser>
      </div>
      {/* 儲存成功的 Toast:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個) */}
      <Toaster />
    </div>
  )
}

const coexistAgent = (navigate: (id: string) => void, keep: () => Element[]) => (
  <IssueAssistant onOpenActiveSprint={() => navigate(ACTIVE_SPRINT)} persistentElements={keep} />
)

// 並排:任務助理放得下(Main 最小 600 + 細列 48 + 任務助理最小 360 = 1008 以內)。載入就開著 AI agent,文件頁窄到變浮層 → 各自進 iframe。
// (開發備忘用一般註解,不進 docs —— 稽核 L136;讀者看的說明在 docs.description)
// 「窄視窗」= 畫布 900,放不下任務助理(1008):任務助理是右側浮層,開著時對話框暫停操作(遮罩 + 底下不可操作)。
export const CoexistingDialog: Story = {
  name: '並存對話框 — 議題詳情 + 任務助理',
  args: { viewport: 'full' },
  argTypes: { viewport: { name: '視窗', control: { type: 'radio', labels: { full: '整個視窗，助理並排', narrow: '900px，助理變浮層' } }, options: ['full', 'narrow'] } },
  parameters: {
    controls: { include: ['視窗'] },
    docs: {
      story: openOverlayDocsStory('720px'),
      description: { story: '按「詳情」開啟對話框。右側助理仍可輸入與切換對話，在助理裡按 Esc 不會關閉議題。收起助理後也能從右下角再開啟。視窗換成 900px，助理改成浮層，開著時對話框會暫停操作，點遮罩只會關閉助理。' },
    },
  },
  render: ({ viewport }) => <CoexistShell key={viewport} frameWidth={viewport === 'narrow' ? 900 : undefined} agent={coexistAgent} />,
}

// 開啟狀態(M15;截圖 / a11y / scripts/gates/browser/dialog-coexistence-invariant.mjs AS 段量的就是這兩則):一開場就開著 ENG-1042 的詳情對話框,
// AppShell 上方多一條平台 App Bar(在 AppShell 外;量「並存遮罩蓋到 AppShell 外、點它關對話框」)。
// 第二則畫布 900 + Right panel 開著:Main 600 + 細列 48 + 詳情 320 放不下 → 殼水平捲、任務助理是浮層(量「水平捲動時框不跑」「遮罩蓋 Right」)。
export const CoexistingDialogOpen: Story = {
  name: '並存對話框開啟狀態(並排)',
  tags: ['test-only'],
  render: () => <CoexistShell appBar="top" openIssueId="ENG-1042" agent={coexistAgent} />,
}

export const CoexistingDialogOpenOverlay: Story = {
  name: '並存對話框開啟狀態(浮層 + 水平捲動)',
  tags: ['test-only'],
  render: () => <CoexistShell appBar="top" frameWidth={900} openIssueId="ENG-1042" asideIssueId="ENG-1041" agent={coexistAgent} />,
}

// 左側平台 App Bar(2026-11-29 下游 workspace 回報的平台形狀;scripts/gates/browser/dialog-coexistence-invariant.mjs AS 段「左側 App Bar」量的就是這兩則):
// AppShell 的 portalContainer = App Bar 右邊那一塊(帶 transform,Menu 浮層從它的左緣開始),並存的宿主 = 整個畫布(AppShell 的 coexistence.maskContainer)。
// 量:遮罩蓋到 App Bar、對話框本體在遮罩之上、點 App Bar 關對話框;第二則畫布 900 → 任務助理放不下、是浮層(浮層與它的遮罩蓋在對話框上面,BL-218)。
export const CoexistingDialogOpenStartAppBar: Story = {
  name: '並存對話框開啟狀態(左側平台導覽列、並排)',
  tags: ['test-only'],
  render: () => <CoexistShell appBar="start" openIssueId="ENG-1042" agent={coexistAgent} />,
}

export const CoexistingDialogOpenStartAppBarOverlay: Story = {
  name: '並存對話框開啟狀態(左側平台導覽列、浮層)',
  tags: ['test-only'],
  render: () => <CoexistShell appBar="start" frameWidth={900} openIssueId="ENG-1042" agent={coexistAgent} />,
}

// 右側面板主體只有空狀態、帶底部區(2026-12-12 規格核對必修;test-only 夾具):議題的留言面板還沒有人留言,留言輸入盒在底部區。
// 面板上緣是標頭、下緣是底部區的上框線(SurfaceFooter border-t)→ 上下兩邊都是畫出來的邊 → 空狀態在主體可視高正中
// (empty.spec.md「垂直定位」判準第 2 條;同有底部列的側滑面板)。Empty 不傳 placement,由 layoutSpace.css「右側面板有底部區」那一條擺。
// 放在檔尾:不挪動前面各則的行號(別處有「app-shell.stories.tsx:行號」引用)。
// 閘:scripts/gates/browser/header-first-gap-invariant.mjs 的 appshell-aside-empty-with-footer(--selftest (d) 拿掉底部區標記 → 紅)
export const AsideEmptyWithFooter: Story = {
  name: '右側面板主體只有空狀態(有底部區)',
  tags: ['test-only'],
  render: function AsideEmptyWithFooterStory() {
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    const [comment, setComment] = React.useState('')
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar />}
          header={<PageHeader title={navLabel(activeId)} />}
          aside={
            <AppShellAside
              title="留言"
              contentType="issue-comments"
              widthRange={ISSUE_DETAIL_WIDTH}
              footer={
                <form onSubmit={(e) => { e.preventDefault(); if (comment.trim()) { toast({ title: '已送出留言' }); setComment('') } }}>
                  <SurfaceFooter>
                    <div className="min-w-0 flex-1">
                      <Input aria-label="留言" placeholder="寫下第一則留言…" value={comment} onChange={(e) => setComment(e.target.value)} />
                    </div>
                    <Button type="submit" variant="primary">送出</Button>
                  </SurfaceFooter>
                </form>
              }
            >
              <Empty
                icon={MessageSquare}
                title="ENG-1042 還沒有留言"
                description="在下方輸入框留言,負責人 Alan Chen 會收到通知"
                className="px-[var(--layout-space-loose)]"
              />
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <IssuesView selectedId={ISSUES[0].id} onSelectIssue={() => undefined} />
        </AppShell>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// 從 Menu 裡打開的浮層只開一份(2026-12-22;test-only 夾具):窄視窗叫出 Menu 浮層時側欄內容畫兩份(sidebar.spec.md
// 「同一份內容、畫兩份」),開關狀態照規格放在側欄外 → 四種浮層各一個入口,量開了幾份、讀不讀得到、打不打得了字、關掉後焦點回不回得去。
// `outside` = 對照:三種蓋住整頁的浮層寫在 <Sidebar> 外、Popover 不受控,跟側欄內容畫幾份無關,行為不得改變。
// 閘:scripts/gates/browser/escape-and-focus-contract-invariant.mjs 的 L-* 各列(直接掛這兩則)
type MenuLayer = 'dialog' | 'sheet' | 'viewer' | 'popover'
const MENU_LAYER_FILES = [{ id: 'ENG-1042', name: '結帳頁錄影截圖.png', mimeType: 'image/png', url: demoPersonPhoto('Alan Chen', 48) }]

function MenuLayersShell({ outside = false }: { outside?: boolean }) {
  const [layer, setLayer] = React.useState<MenuLayer | null>(null)
  const layerProps = (kind: MenuLayer) => ({
    open: layer === kind,
    onOpenChange: (next: boolean) => setLayer(next ? kind : null),
  })
  const pageLayers = (
    <>
      <Dialog {...layerProps('dialog')}>
        <DialogContent height="hug">
          <DialogHeader><DialogTitle>新增議題</DialogTitle></DialogHeader>
          <DialogBody><Input aria-label="議題標題" placeholder="例：結帳頁載入過慢" /></DialogBody>
        </DialogContent>
      </Dialog>
      <Sheet {...layerProps('sheet')}>
        <SheetContent>
          <SheetHeader><SheetTitle>議題詳情</SheetTitle></SheetHeader>
          <SheetBody><Input aria-label="議題備註" placeholder="補充說明" /></SheetBody>
        </SheetContent>
      </Sheet>
      <FileViewer files={MENU_LAYER_FILES} readOnly {...layerProps('viewer')} />
    </>
  )
  return (
    <SidebarProvider defaultActiveId="issues">
      <AppShell
        layout="primary-sidebar"
        mainMinWidth={MAIN_MIN_WIDTH}
        sidebar={
          <Sidebar collapsible="icon" widthRange={{ min: 200, initial: 240, max: 320 }}>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton id="issues" startIcon={List} tooltip="議題">議題</SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton startIcon={ListChecks} tooltip="新增議題" onClick={() => setLayer('dialog')}>新增議題</SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton startIcon={Info} tooltip="議題詳情" onClick={() => setLayer('sheet')}>議題詳情</SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton startIcon={FileText} tooltip="最近的附件" onClick={() => setLayer('viewer')}>最近的附件</SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
              <Popover {...(outside ? {} : layerProps('popover'))}>
                <PopoverTrigger asChild>
                  <Button variant="text" iconOnly startIcon={Filter} aria-label="篩選議題" />
                </PopoverTrigger>
                <PopoverContent aria-label="篩選議題">
                  <PopoverBody>
                    <Input aria-label="議題關鍵字" placeholder="輸入關鍵字" />
                  </PopoverBody>
                </PopoverContent>
              </Popover>
              {!outside && pageLayers}
            </SidebarContent>
          </Sidebar>
        }
        header={<PageHeader title="議題" />}
      >
        <IssuesView selectedId={ISSUES[0].id} onSelectIssue={() => undefined} />
      </AppShell>
      {outside && pageLayers}
    </SidebarProvider>
  )
}

export const LayersInsideMenu: Story = {
  name: '側欄裡的浮層只開一份',
  tags: ['test-only'],
  render: () => <MenuLayersShell />,
}

export const LayersOutsideMenu: Story = {
  name: '從側欄打開、寫在側欄外的浮層',
  tags: ['test-only'],
  render: () => <MenuLayersShell outside />,
}

// 真實產品頁的組合(2026-12-23;test-only 夾具):外殼 + 撐滿的長表格 + 收起的 AI 入口鈕 + 右側面板。只放一張表的範例看不出
// 「看不見的滿版框把旁邊接指標的小東西併成一層」這件事 —— 少一樣都是好的,湊在一起每個捲動區開始捲都要等主執行緒。
// 規則 → focus-canonical.md「看不見的框圖層」;閘:scripts/gates/browser/data-table-scroll-cost.mjs S0e(直接掛這一則)
const LONG_ISSUES: Issue[] = Array.from({ length: 200 }, (_, i) => ({ ...ISSUES[i % ISSUES.length], id: `ENG-${2000 - i}` }))

// 側欄的專案與右側面板的留言都放長一點,視窗開矮時三個區塊都捲得動
const LONG_PROJECTS = { label: '所有專案', items: Array.from({ length: 16 }, (_, i) => ({ id: `project-${i + 1}`, label: `第 ${i + 1} 季改版` })) }
const LONG_COMMENTS = Array.from({ length: 12 }, (_, i) => ({ id: i, author: ISSUES[i % ISSUES.length].assignee, text: ['已重現,正在查原因', '修正送審中', '測試環境確認過了'][i % 3] }))

export const LongTableWithAgentEntry: Story = {
  name: '長表格與收起的任務助理(量測用)',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: function LongTableWithAgentEntryStory() {
    const demo = useAgentDemo({ sessions: [{ id: 'triage', title: '本週 P0 議題整理', group: '今天', messages: [{ role: 'user', content: '這週還有哪些 P0 沒處理完?' }] }] })
    const [activeId, setActiveId] = React.useState<string>('inbox')
    const [asideOpen, setAsideOpen] = React.useState(true)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar projects={LONG_PROJECTS} />}
          header={<PageHeader title={LONG_PROJECTS.items.find((p) => p.id === activeId)?.label ?? navLabel(activeId)} />}
          aside={
            <AppShellAside title={LONG_ISSUES[0].id} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
              <IssueDetail issue={LONG_ISSUES[0]} />
              <div className="flex flex-col gap-[var(--layout-space-loose)] p-[var(--layout-space-loose)]">
                {LONG_COMMENTS.map((c) => <ItemContent key={c.id} label={c.author} description={c.text} />)}
              </div>
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
          agent={
            <AgentPanelDock defaultOpen={false} logoState="still">
              {({ close, logoState }) => (
                <AgentPanel onClose={close}>
                  <AgentPanelHeader {...demo.header} logoState={logoState} onClose={close} />
                  <DemoConversation messages={demo.messages} />
                  <AgentPromptInput {...demo.prompt} placeholder="問我或指派工作…" />
                </AgentPanel>
              )}
            </AgentPanelDock>
          }
        >
          <div className="h-full min-h-0 bg-canvas p-[var(--layout-space-loose)]">
            <DataTable columns={ISSUE_COLUMNS} data={LONG_ISSUES} maxHeight="100%" bordered getRowId={(row: Issue) => row.id} />
          </div>
        </AppShell>
      </SidebarProvider>
    )
  },
}
