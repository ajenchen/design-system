// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithForm(「新增檢視」對話框照「建立專案」表單)+ packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions(⌄ 面板 = 標題列 + 可拖曳的清單 + 固定在底部的一列,照那則的「欄位顯示」面板 data-table-column-visibility-panel.tsx)
// @story-history: hasSizes 由 anatomy.stories.tsx SizeMatrix owns size showcase;hasInteractiveStates 由 anatomy.stories.tsx StateBehavior owns(展示層 Disabled + AllWithStartIcon story 2026-07-17 Dim 24 retire — 分別與 anatomy StateBehavior disabled 列 / Overview startIcon slot + principles TriggerSlots 全 icon 示範重複)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { ChevronDown, Archive, Pin, EyeOff, Plus, List, CalendarDays, SquareKanban, type LucideIcon } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
import type { TabsOverflowMenuRenderProps } from './tabs-trailing'
import { cn } from '@/lib/utils'
import { Badge } from '@/design-system/components/Badge/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter } from '@/design-system/components/Popover/popover'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { TITLE_ROW_TITLE_MIN } from '@/design-system/stories-helpers/scene/title-row'

const meta: Meta<typeof Tabs> = {
  title: 'Design System/Components/Tabs/展示',
  tags: ['autodocs'],
  component: Tabs,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在同一頁面區域切換彼此平行的內容面板，維持單一選取狀態與鍵盤導覽。內容同層且使用者需要快速來回比較時使用，不表示逐步流程。' } },
  },
}
export default meta

type Story = StoryObj<typeof Tabs>

export const Default: Story = {
  name: '預設',
  // 2026-05-18 fix(user 抓 startIcon 違反 #4 全有全無):原 4 triggers 2 有 startIcon 2 無 →
  // 改成全無 startIcon(badge 是不同 slot 不算 startIcon),展示純文字 tabs 標準型。
  render: () => (
    <Tabs defaultValue="overview" className="w-[600px]">
      <TabsList>
        <TabsTrigger value="overview">總覽</TabsTrigger>
        <TabsTrigger value="members">成員</TabsTrigger>
        <TabsTrigger value="notifications" badge={<Badge count={3} />}>通知</TabsTrigger>
        <TabsTrigger value="settings">設定</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="text-body text-fg-secondary">專案的總覽資訊（KPI、最近活動、團隊成員簡介）</TabsContent>
      <TabsContent value="members" className="text-body text-fg-secondary">專案成員列表（3 人待邀請）</TabsContent>
      <TabsContent value="notifications" className="text-body text-fg-secondary">3 則未讀通知（提及、指派、留言回覆）</TabsContent>
      <TabsContent value="settings" className="text-body text-fg-secondary">專案設定（一般、權限、整合）</TabsContent>
    </Tabs>
  ),
}

export const WithSuffix: Story = {
  name: '帶後綴',
  // 2026-05-21 v3 升 inlineAction split-click pattern(per user「該後綴應該是 inline action +
  // 點擊 inline action 跟其他地方應該不同反應」directive):
  //   - 「全部」「通知」純文字 / badge 後綴(切 tab)
  //   - 「更多」tab 用 `inlineAction` 包 DropdownMenu — 點 tab body 切 tab,
  //     點 ChevronDown(inline action)開 dropdown 不切 tab。
  // 「更多」是 split-tab:tab 本體切 tab、chevron 開選單,兩個動作分開。endIcon 不再示範
  // 「點下去展開更多」(misleading affordance),已撤回 spec L99。
  render: () => (
    <Tabs defaultValue="notifications" className="w-[700px]">
      <TabsList>
        <TabsTrigger value="all">全部</TabsTrigger>
        <TabsTrigger value="notifications" badge={<Badge count={12} />}>通知</TabsTrigger>
        <TabsTrigger
          value="more"
          inlineAction={
            // ItemInlineActionButton(無 Tooltip 內層)— DropdownMenuTrigger asChild slot 直接 compose
            // props 到 button(aria-haspopup, aria-expanded, data-state, onPointerDown toggle)。
            // 若用外層 ItemInlineAction(有 Tooltip wrap)會斷 asChild chain,trigger 失效。
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ItemInlineActionButton icon={ChevronDown} aria-label="更多選項" />
              </DropdownMenuTrigger>
              {/* 「更多」在分頁列左側 → align="start"(elevation.spec.md「擺放」第 2 條;end 時選單往左伸出畫面被推回) */}
              <DropdownMenuContent align="start">
                <DropdownMenuItem startIcon={Archive}>封存</DropdownMenuItem>
                <DropdownMenuItem startIcon={Pin}>釘選</DropdownMenuItem>
                <DropdownMenuItem startIcon={EyeOff}>隱藏</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          更多
        </TabsTrigger>
      </TabsList>
      <TabsContent value="all" className="text-body text-fg-secondary">全部訊息（通知、提及、系統公告）</TabsContent>
      <TabsContent value="notifications" className="text-body text-fg-secondary">12 則未讀通知（含 3 則需要你回覆）</TabsContent>
      <TabsContent value="more" className="text-body text-fg-secondary">已封存與已釘選的通知</TabsContent>
    </Tabs>
  ),
}

// AllWithStartIcon story 2026-07-17 Dim 24 retire — 「全 trigger 帶 startIcon」的 uniform visual
// 已由 anatomy Overview「Trigger 內部結構」slot(全帶 icon)+ principles TriggerSlots(startIcon 全有全無 rule)
// 完整覆蓋,單獨一則展示屬重複。#4 startIcon 全有全無 rule 語意保留在 TriggerSlots note。

// 工作區設定頁的 8 個分頁 — OverflowScroll / OverflowMenu 共用(narrow 320px 容器強制觸發溢出);
// 每個 trigger 都有對應 TabsContent,是完整可切換的真實設定頁(非只有 TabsList 的空殼)。
const workspaceSettingsTabs = [
  { value: 'overview', label: '總覽', content: '工作區總覽（成員、方案、近期活動）' },
  { value: 'members', label: '成員', content: '成員名單與角色權限管理' },
  { value: 'projects', label: '專案設定', content: '專案預設值與範本' },
  { value: 'notifications', label: '通知', content: '通知偏好與訂閱範圍' },
  { value: 'integrations', label: '整合', content: '已連接的第三方服務（Slack、Zoom、Google 日曆）' },
  { value: 'api', label: 'API', content: 'API 金鑰與 Webhook 設定' },
  { value: 'billing', label: '計費', content: '訂閱方案與付款方式' },
  { value: 'security', label: '安全性', content: '雙重驗證與登入裝置管理' },
] as const

export const OverflowScroll: Story = {
  name: '溢出處理 — 水平捲動',
  // 2026-05-18 加(user 抓 overflow story 沒秀真實溢出):narrow 320px container + 8 tabs
  // 強制觸發 overflow → fade mask + scroll arrow 視覺實際可見。
  render: () => (
    <div className="w-[320px] border border-divider rounded-md p-[var(--layout-space-loose)]">
      <Tabs defaultValue="overview">
        <TabsList overflow="scroll">
          {workspaceSettingsTabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
          ))}
        </TabsList>
        {workspaceSettingsTabs.map((t) => (
          <TabsContent key={t.value} value={t.value} className="text-body text-fg-secondary">{t.content}</TabsContent>
        ))}
      </Tabs>
    </div>
  ),
}

export const OverflowMenu: Story = {
  name: '溢出處理 — ⌄ 導覽選單',
  // 2026-05-18 加:narrow 320px container + 8 tabs 強制觸發 → 右側出現 ⌄ navigator(OverflowMenuTriggerButton),DropdownMenu 列全部 tab 快速跳轉;全 trigger 仍在捲動容器內可見。
  render: () => (
    <div className="w-[320px] border border-divider rounded-md p-[var(--layout-space-loose)]">
      <Tabs defaultValue="overview">
        <TabsList overflow="menu">
          {workspaceSettingsTabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
          ))}
        </TabsList>
        {workspaceSettingsTabs.map((t) => (
          <TabsContent key={t.value} value={t.value} className="text-body text-fg-secondary">{t.content}</TabsContent>
        ))}
      </Tabs>
    </div>
  ),
}

function TabsStateContractHarness() {
  const [controlledValue, setControlledValue] = React.useState('overview')

  return (
    <div className="flex max-w-lg flex-col gap-6">
      <section data-testid="tabs-no-default">
        <Tabs>
          <TabsList aria-label="未預選頁籤">
            <TabsTrigger value="overview">總覽</TabsTrigger>
            <TabsTrigger value="members">成員</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">總覽內容</TabsContent>
          <TabsContent value="members">成員內容</TabsContent>
        </Tabs>
      </section>

      <section data-testid="tabs-default-value">
        <Tabs defaultValue="overview">
          <TabsList aria-label="預設頁籤">
            <TabsTrigger value="overview">總覽</TabsTrigger>
            <TabsTrigger value="members">成員</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">預設總覽內容</TabsContent>
          <TabsContent value="members">預設成員內容</TabsContent>
        </Tabs>
      </section>

      <section data-testid="tabs-controlled">
        <Tabs value={controlledValue} onValueChange={setControlledValue}>
          <TabsList aria-label="受控頁籤">
            <TabsTrigger value="overview">總覽</TabsTrigger>
            <TabsTrigger value="members">成員</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">受控總覽內容</TabsContent>
          <TabsContent value="members">受控成員內容</TabsContent>
        </Tabs>
        <Button type="button" size="sm" variant="tertiary" onClick={() => setControlledValue('overview')}>
          外部切回總覽
        </Button>
      </section>

      <section data-testid="tabs-overflow-proxy" className="w-[240px]">
        <Tabs defaultValue="overview">
          <TabsList overflow="menu" aria-label="工作區頁籤">
            {workspaceSettingsTabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>
            ))}
          </TabsList>
          {workspaceSettingsTabs.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>{tab.content}</TabsContent>
          ))}
        </Tabs>
      </section>
    </div>
  )
}

// Covers no-default first selection,defaultValue,controlled updates,and overflow-menu proxy.
export const StateContract: Story = {
  name: '狀態同步驗證',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => <TabsStateContractHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const noDefault = within(canvas.getByTestId('tabs-no-default'))
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(' ')) }
    try {
      await userEvent.click(noDefault.getByRole('tab', { name: '總覽' }))
      await waitFor(() => {
        expect(noDefault.getByRole('tab', { name: '總覽' })).toHaveAttribute('aria-selected', 'true')
      })
      expect(warnings.filter((message) => message.includes('changing from uncontrolled to controlled'))).toHaveLength(0)
    } finally {
      console.warn = originalWarn
    }

    const defaultValue = within(canvas.getByTestId('tabs-default-value'))
    expect(defaultValue.getByRole('tab', { name: '總覽' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(defaultValue.getByRole('tab', { name: '成員' }))
    expect(defaultValue.getByRole('tab', { name: '成員' })).toHaveAttribute('aria-selected', 'true')

    const controlled = within(canvas.getByTestId('tabs-controlled'))
    await userEvent.click(controlled.getByRole('tab', { name: '成員' }))
    expect(controlled.getByRole('tab', { name: '成員' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(controlled.getByRole('button', { name: '外部切回總覽' }))
    expect(controlled.getByRole('tab', { name: '總覽' })).toHaveAttribute('aria-selected', 'true')

    const overflow = within(canvas.getByTestId('tabs-overflow-proxy'))
    const menuTrigger = await overflow.findByRole('button', { name: /頁籤選單/ })
    await userEvent.click(menuTrigger)
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.click(await page.findByRole('menuitem', { name: '安全性' }))
    await waitFor(() => {
      expect(overflow.getByRole('tab', { name: '安全性' })).toHaveAttribute('aria-selected', 'true')
      expect(overflow.getByText('雙重驗證與登入裝置管理')).toBeVisible()
    })
  },
}

// @story-history: overflow 機制對照(none / scroll / menu side-by-side)由 anatomy
//   OverflowMatrix own;上方兩則「溢出處理」是 320px 窄容器的真實情境示範
//   (2026-05-18 加,user 要求展示層要真的看得到溢出),兩層分工不重複。

// Disabled story 2026-07-17 Dim 24 retire — 「可用 / 停用 / 可用」的 disabled 態
// 已由 anatomy StateBehavior 的 disabled 列(selected / hover / disabled 三態並列)完整覆蓋,
// 單獨一則展示屬重複。hasInteractiveStates trait 由 anatomy StateBehavior owns(見檔首 rationale)。

// ── 專案檢視分頁(2026-11-29,0.1.0-beta.154;tabs.spec.md「尾端插槽」「⌄ 面板內容」)──
// 情境:專案管理工具的「檢視」分頁(清單 / 行事曆 / 使用者自建的檢視),尾端「+」開「新增檢視」對話框。
// 尾端的互斥照 workspace 擁有者的設計:放得下時尾端是「+」;放不下時只剩 ⌄,⌄ 打開產品自己的面板(檢視清單 + 底部「新增檢視」)。
// 互斥不是 DS 寫死的 —— endContent 拿到 { overflowing } 由產品決定;DS 只保證「+」與 ⌄ 同幾何、[+][⌄] 的順序。
type ProjectViewType = 'list' | 'calendar' | 'board'
interface ProjectView { id: string; name: string; type: ProjectViewType }

const PROJECT_VIEW_TYPES: Record<ProjectViewType, { label: string; icon: LucideIcon; content: string }> = {
  list: { label: '清單', icon: List, content: '依截止日排序的任務清單,可批次指派與改狀態' },
  calendar: { label: '行事曆', icon: CalendarDays, content: '把任務排在截止日那一天,拖曳即可改期' },
  board: { label: '看板', icon: SquareKanban, content: '依狀態分欄:待處理、進行中、待審核、已完成' },
}

const PROJECT_VIEWS: ProjectView[] = [
  { id: 'list', name: '清單', type: 'list' },
  { id: 'calendar', name: '行事曆', type: 'calendar' },
  { id: 'due-this-week', name: '本週到期', type: 'list' },
]

/** 使用者自建了很多檢視之後(溢出狀態那一則用) */
const PROJECT_VIEWS_MANY: ProjectView[] = [
  ...PROJECT_VIEWS,
  { id: 'sprint-board', name: 'Sprint 24 看板', type: 'board' },
  { id: 'design-review', name: '設計審查', type: 'board' },
  { id: 'launch-calendar', name: '上線排程', type: 'calendar' },
  { id: 'blocked', name: '卡關中的任務', type: 'list' },
  { id: 'my-tasks', name: '指派給我', type: 'list' },
]

/** 「+」:與 ⌄ 同一個樣式(Button text sm iconOnly),tabs.spec.md「尾端插槽」建議 */
function AddViewButton({ onClick }: { onClick: () => void }) {
  return <Button variant="text" size="sm" iconOnly startIcon={Plus} aria-label="新增檢視" onClick={onClick} />
}

/**
 * 產品自己的 ⌄ 面板(經 TabsList `renderOverflowMenu`;不傳時 ⌄ 照舊是 DS 預設的分頁清單):
 * 標題列 + 可拖曳排序的檢視清單(只有它捲動)+ 固定在底部的「新增檢視」。形狀照 DataTable「欄位顯示」面板:
 * 根 flex-col + 高度鏈(PopoverContent 的視窗高上限)→ 清單放 PopoverBody(放不下時它自己捲)、底部一列放 PopoverFooter(不捲)。
 * 分隔線只有 PopoverHeader / PopoverFooter 自己那兩條,清單裡不另插。
 * 清單 = 公開的 SortableList + SortableListItem(2026-12-04,BL-078;之前這裡自己組 DndContext / MenuItem / 把手,產品端要自己裝 @dnd-kit):
 * 每一列 [拖曳把手][類型圖示][名稱],點整列(鍵盤:Tab 到那一列按 Enter)= 切到這個檢視並關面板;目前的檢視 = 選中;把手只拖曳、不切。
 */
function ProjectViewsPanel({ items, value, select, close, views, onReorder, onAdd }: TabsOverflowMenuRenderProps & { views: ProjectView[]; onReorder: (ids: string[]) => void; onAdd: () => void }) {
  // 拖曳中 Esc 的範圍 = 整個面板(焦點可能還在底部「新增檢視」):面板根交給 SortableList escapeLayerElement
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  return (
    // 寬取 Popover 預設 18rem(PopoverContent width="hug",寬由面板決定);拖曳中按 Esc 只取消拖曳、面板不關
    <div ref={setPanelElement} className="flex h-full min-h-0 w-72 flex-col">
      <PopoverHeader>
        <PopoverTitle>檢視</PopoverTitle>
      </PopoverHeader>
      {/* List-as-region:body 撤內距;清單外框的上下內距與 unbounded 標記由 SortableList 預設的 gutter="surface" 給(同欄位顯示面板) */}
      <PopoverBody className="!px-0 !py-0">
        <SortableList
          items={items.map((item) => item.value)}
          onReorder={(next) => onReorder(next)}
          getItemName={(id) => views.find((v) => v.id === id)?.name}
          // 種類字是產品自己的(`{ text }` 原樣念)
          itemKind={{ text: '檢視' }}
          escapeLayerElement={panelElement}
        >
          {items.map((item) => {
            const view = views.find((v) => v.id === item.value)
            return view ? (
              <SortableListItem
                key={view.id}
                id={view.id}
                // 檢視類型圖示代表內容 → 與字同色(item-anatomy.spec.md「Icon 色彩原則」)
                startIcon={PROJECT_VIEW_TYPES[view.type].icon}
                selected={item.value === value}
                onSelect={() => { select(item.value); close() }}
                selectLabel={`切到「${view.name}」`}
                // 每一顆把手的讀屏名稱帶檢視名稱(一排同名的「拖曳重排」分不出是哪一列)
                dragHandleLabel={`拖曳重排「${view.name}」`}
              >
                {view.name}
              </SortableListItem>
            ) : null
          })}
        </SortableList>
      </PopoverBody>
      <PopoverFooter className="justify-start">
        <Button variant="tertiary" size="sm" startIcon={Plus} onClick={() => { close(); onAdd() }}>新增檢視</Button>
      </PopoverFooter>
    </div>
  )
}

/** 「新增檢視」對話框:名稱 + 類型;建立後切到新檢視 */
// @tabs-content-gap-ok: 2026-11-29 這個 DialogBody 是「新增檢視」對話框的表單,裡面沒有分頁;分頁列在頁面上(不在對話框的 header / body),由尾端「+」開這個對話框
function AddViewDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (open: boolean) => void; onCreate: (view: Omit<ProjectView, 'id'>) => void }) {
  const [type, setType] = React.useState<ProjectViewType>('list')
  const form = useFormValidation({
    initialValues: { name: '' },
    validate: { name: (v) => (String(v).trim() ? undefined : '檢視名稱必填') },
    onSubmit: (values) => {
      onCreate({ name: String(values.name).trim(), type })
      onOpenChange(false)
    },
  })
  // 由「+」或面板底部的「新增檢視」以程式打開(沒有 DialogTrigger):每次打開都是空白表單(同 Dialog 展示「建立專案」的 reset 時機)
  React.useEffect(() => { if (open) { form.reset(); setType('list') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps -- 2026-11-29 只在「打開」那一刻清空;form.reset 每次重畫是新函式,放進依賴會每畫一次就清一次
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent height="hug">
        <DialogHeader>
          <DialogTitle>新增檢視</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field required invalid={!!form.errors.name}>
              <FieldLabel>檢視名稱</FieldLabel>
              <Input placeholder="例:本週到期" {...form.getInputProps('name')} />
              <FieldError>{form.errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel>類型</FieldLabel>
              <SegmentedControl value={type} onValueChange={(v) => v && setType(v as ProjectViewType)}>
                {(Object.keys(PROJECT_VIEW_TYPES) as ProjectViewType[]).map((t) => (
                  <SegmentedControlItem key={t} value={t} startIcon={PROJECT_VIEW_TYPES[t].icon}>{PROJECT_VIEW_TYPES[t].label}</SegmentedControlItem>
                ))}
              </SegmentedControl>
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" onClick={() => void form.handleSubmit()}>建立</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 專案檢視分頁:放得下 → 尾端「+」;放不下 → 只剩 ⌄,⌄ 打開產品自己的面板(面板底部也能新增)。
 * 傳 headerTitle = 分頁列放進頁首(ChromeHeader tabsSlot,待辦 BL-135:產品端任務頁就是這樣用 —— 第一列專案名稱、第二列檢視分頁);
 * 分頁列、尾端「+」、⌄ 面板與「新增檢視」都是同一份,只換外層容器。
 */
function ProjectViewTabs({ initialViews, frameClassName, headerTitle }: { initialViews: ProjectView[]; frameClassName: string; headerTitle?: string }) {
  const [views, setViews] = React.useState(initialViews)
  const [value, setValue] = React.useState(initialViews[0].id)
  const [adding, setAdding] = React.useState(false)
  const create = (view: Omit<ProjectView, 'id'>) => {
    const id = `view-${views.length + 1}`
    setViews((prev) => [...prev, { ...view, id }])
    setValue(id)
  }
  // ⌄ 面板拖完:分頁列照新順序排
  const reorder = (ids: string[]) => setViews((prev) => ids.flatMap((id) => prev.filter((v) => v.id === id)))
  const tabsList = (
    <TabsList
      overflow="menu"
      aria-label="專案檢視"
      // 分頁列上直接拖曳排序(BL-061):與 ⌄ 面板裡的拖曳排序改同一份順序(views),兩邊同一個 reorder
      enableReorder
      onReorder={reorder}
      endContent={({ overflowing }) => (overflowing ? null : <AddViewButton onClick={() => setAdding(true)} />)}
      renderOverflowMenu={(menu) => <ProjectViewsPanel {...menu} views={views} onReorder={reorder} onAdd={() => setAdding(true)} />}
    >
      {views.map((v) => (
        <TabsTrigger key={v.id} value={v.id} startIcon={PROJECT_VIEW_TYPES[v.type].icon}>{v.name}</TabsTrigger>
      ))}
    </TabsList>
  )
  const viewText = (v: ProjectView) => `${v.name}:${PROJECT_VIEW_TYPES[v.type].content}`
  if (headerTitle) {
    // 頁首版:外框照 Header Anatomy「含分頁列」(header-canonical.stories.tsx WithTabs)—— tabsSlot 讓標頭自動進兩列、分頁列全寬畫線;
    // 分頁列左右對齊標頭內容、「+」與 ⌄ 的右緣離標頭邊一份 loose,都由標頭給(header-canonical.spec.md W2;tabs.spec.md「尾端插槽」幾何表「在 header tabsSlot 裡」)。
    // 標題後面沒有操作 → 不加標題 ↔ 操作群的外距(title-row.ts TITLE_ROW_TITLE_GAP 註解)
    return (
      <div className={cn('rounded-md border border-divider bg-surface', frameClassName)}>
        <Tabs value={value} onValueChange={setValue}>
          <ChromeHeader tabsSlot={tabsList}>
            <h2 className={cn('flex-1 text-body-lg font-medium text-foreground', TITLE_ROW_TITLE_MIN)}>
              <TruncatedText display="block">{headerTitle}</TruncatedText>
            </h2>
          </ChromeHeader>
          {/* TabsContent 內建 mt-tight 已擁有標頭 → 內容;內層只補水平 loose + 底部 tight(同 WithTabs) */}
          {views.map((v) => (
            <TabsContent key={v.id} value={v.id}>
              <p className="px-[var(--layout-space-loose)] pb-[var(--layout-space-tight)] text-body text-fg-secondary">{viewText(v)}</p>
            </TabsContent>
          ))}
        </Tabs>
        <AddViewDialog open={adding} onOpenChange={setAdding} onCreate={create} />
      </div>
    )
  }
  return (
    <div className={cn('border border-divider rounded-md p-[var(--layout-space-loose)]', frameClassName)}>
      <Tabs value={value} onValueChange={setValue}>
        {tabsList}
        {views.map((v) => (
          <TabsContent key={v.id} value={v.id} className="text-body text-fg-secondary">
            {viewText(v)}
          </TabsContent>
        ))}
      </Tabs>
      <AddViewDialog open={adding} onOpenChange={setAdding} onCreate={create} />
    </div>
  )
}

export const ProjectViews: Story = {
  name: '專案檢視分頁',
  parameters: {
    docs: {
      description: {
        story:
          '分頁放得下時,尾端「+」緊接最後一個分頁,按了開「新增檢視」。新增到放不下時「+」收起、改由 ⌄ 接手 —— ⌄ 打開的是產品自己的面板(經 `renderOverflowMenu` 換上的範例,不是 DS 元件;不傳時 ⌄ 照舊是 DS 預設的分頁清單,見「溢出處理 — ⌄ 導覽選單」)。面板裡的檢視清單可以拖曳排序(把手、鍵盤、讀屏播報與 DataTable「欄位顯示」面板同一套),排完分頁列跟著變;點一列(鍵盤:Tab 到那一列按 Enter)切到那個檢視;只有清單會捲動,「新增檢視」固定在面板底部。「+」與 ⌄ 同一個位置、同一個大小,所以兩者交接時分頁不會跳動。分頁列本身也開了直接拖曳排序(選填的開關,不開就不能拖):按住分頁拖到別的位置放開,其他分頁讓出位置(拖曳中按 Esc 取消);鍵盤是 Tab 到分頁、按 Ctrl+Shift+Page Up / Page Down 往左 / 往右移一格(同瀏覽器移動分頁的鍵;Enter / 空白鍵照舊是切換分頁)。分頁列與面板改的是同一份順序。',
      },
    },
  },
  render: () => <ProjectViewTabs initialViews={PROJECT_VIEWS} frameClassName="w-[560px]" />,
}

export const ProjectViewsSingle: Story = {
  name: '專案檢視分頁 — 只剩一個檢視',
  parameters: {
    docs: {
      description: {
        story: '有尾端新增入口的分頁組可以只剩一個分頁(使用者自建的檢視全部刪掉時):「+」仍在,使用者知道怎麼再建一個。固定的分頁組仍至少要兩個(tabs.spec.md「禁止事項」)。',
      },
    },
  },
  render: () => <ProjectViewTabs initialViews={PROJECT_VIEWS.slice(0, 1)} frameClassName="w-[560px]" />,
}

export const ProjectViewsInHeader: Story = {
  name: '專案檢視分頁 — 放在頁首',
  parameters: {
    docs: {
      description: {
        story:
          '任務頁的頁首:第一列是專案名稱,第二列是檢視分頁,尾端「+」新增一個檢視(標頭的分頁列插槽;Header Anatomy「含分頁列」)。' +
          '「+」、⌄ 面板、拖曳排序都與上面「專案檢視分頁」同一份;放進頁首後,分頁列左右對齊標頭內容,「+」與 ⌄ 的右緣離標頭邊一段標準留白,分頁列底線橫跨整個標頭。',
      },
    },
  },
  render: () => <ProjectViewTabs initialViews={PROJECT_VIEWS} frameClassName="w-[560px]" headerTitle="官網改版" />,
}

export const ProjectViewsOverflow: Story = {
  name: '專案檢視分頁 — 溢出狀態',
  tags: ['test-only'],
  render: () => <ProjectViewTabs initialViews={PROJECT_VIEWS_MANY} frameClassName="w-[420px]" />,
}

export const ProjectViewsPanelOpen: Story = {
  name: '專案檢視分頁 — ⌄ 面板開啟',
  tags: ['test-only'],
  render: () => <ProjectViewTabs initialViews={PROJECT_VIEWS_MANY} frameClassName="w-[420px]" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: /頁籤選單/ }))
    const body = within(canvasElement.ownerDocument.body)
    const panel = await body.findByRole('dialog', { name: /頁籤選單/ })
    // 面板有淡入動畫(overlayMotion),起點透明度 0 —— 等它播完再判可見
    await waitFor(() => expect(panel).toBeVisible())
    await waitFor(() => expect(within(panel).getByText('新增檢視')).toBeVisible())
  },
}

// ── 分頁拖曳排序(量測用;BL-061)──
// scripts/gates/browser/tabs-reorder-invariant.mjs 量這一則:每一格 [data-reorder-case] 一組分頁,目前的順序寫在 data-tab-order(產品持有的順序,onReorder 收到就改)。
// on-pointer / on-keyboard = 開了開關(none 模式);off = 同一組分頁**不傳** enableReorder(產品預設;對照:拖了、按移動鍵都不得變);
// scroll = 溢出捲動(量邊緣捲動);disabled = 第二個分頁停用(停用的不能拖);manual = activationMode="manual"(Enter / 空白鍵照舊啟用焦點所在的分頁)。
// 分頁名稱用專案檢視的真實名稱;value 用 view-* 內部 id —— 閘驗讀屏只念名稱、不念 id。
const REORDER_VIEWS = [
  { id: 'view-list', name: '清單' },
  { id: 'view-calendar', name: '行事曆' },
  { id: 'view-board', name: '看板' },
  { id: 'view-due', name: '本週到期' },
]
const REORDER_VIEWS_MANY = [
  ...REORDER_VIEWS,
  { id: 'view-sprint', name: 'Sprint 24 看板' },
  { id: 'view-review', name: '設計審查' },
  { id: 'view-launch', name: '上線排程' },
  { id: 'view-mine', name: '指派給我' },
]

type ReorderCaseProps = {
  id: string; enable: boolean; overflow?: 'none' | 'scroll'; width: string; views: { id: string; name: string }[]; disabledId?: string
  activationMode?: 'automatic' | 'manual'
}

function ReorderCase({ id, enable, overflow = 'none', width, views, disabledId, activationMode }: ReorderCaseProps) {
  const [order, setOrder] = React.useState(views)
  const reorder = (values: string[]) => setOrder((prev) => values.flatMap((v) => prev.filter((p) => p.id === v)))
  const triggers = order.map((v) => <TabsTrigger key={v.id} value={v.id} disabled={v.id === disabledId}>{v.name}</TabsTrigger>)
  return (
    <section data-reorder-case={id} data-tab-order={order.map((v) => v.id).join(',')} className={width}>
      <Tabs defaultValue={order[0].id} activationMode={activationMode}>
        {/* 不開的那一格不傳 enableReorder(驗的是預設值本身,不是傳 false) */}
        {enable
          ? <TabsList overflow={overflow} aria-label="專案檢視" enableReorder onReorder={reorder}>{triggers}</TabsList>
          : <TabsList overflow={overflow} aria-label="專案檢視">{triggers}</TabsList>}
        {order.map((v) => <TabsContent key={v.id} value={v.id} className="text-body text-fg-secondary">{v.name}</TabsContent>)}
      </Tabs>
    </section>
  )
}

export const ReorderContract: Story = {
  name: '分頁拖曳排序(量測用)',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <ReorderCase id="on-pointer" enable width="w-[560px]" views={REORDER_VIEWS} />
      <ReorderCase id="on-keyboard" enable width="w-[560px]" views={REORDER_VIEWS} />
      <ReorderCase id="off" enable={false} width="w-[560px]" views={REORDER_VIEWS} />
      <ReorderCase id="scroll" enable overflow="scroll" width="w-[320px]" views={REORDER_VIEWS_MANY} />
      <ReorderCase id="disabled" enable width="w-[560px]" views={REORDER_VIEWS} disabledId="view-calendar" />
      <ReorderCase id="manual" enable width="w-[560px]" views={REORDER_VIEWS} activationMode="manual" />
    </div>
  ),
}

// ── 尾端插槽幾何(量測用)──
// scripts/gates/browser/header-tabs-slot-invariants.mjs W4 量這一則:每一格 [data-geometry-case] 一組分頁,「+」一律畫出來並在 data-reported-overflowing
// 寫下 DS 給的 overflowing(閘拿它跟實際幾何比);「workspace 互斥」那一格照 ProjectViews 的寫法(放不下就不畫「+」)。
// 標準密度與寬鬆密度各一份(寬鬆密度用 data-density="lg" 包住)。分頁字數取長一點、外框取窄一點:CI 沒有中文字型時字變窄,仍要溢出。
const GEOMETRY_TABS = ['清單檢視', '行事曆檢視', '本週到期的任務', 'Sprint 24 看板', '設計審查排程', '上線前檢查清單', '卡關中的任務', '指派給我的任務']

type GeometryCase = { id: string; overflow: 'none' | 'scroll' | 'menu'; tabs: number; width: string; exclusive?: boolean }
const GEOMETRY_CASES: GeometryCase[] = [
  { id: 'menu-fit', overflow: 'menu', tabs: 3, width: 'w-[640px]' },
  { id: 'menu-exclusive-overflow', overflow: 'menu', tabs: 8, width: 'w-[280px]', exclusive: true },
  { id: 'menu-both', overflow: 'menu', tabs: 8, width: 'w-[280px]' },
  { id: 'menu-single', overflow: 'menu', tabs: 1, width: 'w-[640px]' },
  { id: 'scroll-overflow', overflow: 'scroll', tabs: 8, width: 'w-[280px]' },
  { id: 'none-fit', overflow: 'none', tabs: 3, width: 'w-[640px]' },
]

function GeometryRow({ c, density }: { c: GeometryCase; density: 'md' | 'lg' }) {
  const tabs = GEOMETRY_TABS.slice(0, c.tabs)
  return (
    <section data-geometry-case={`${c.id}-${density}`} className={c.width}>
      <Tabs defaultValue="t0">
        <TabsList
          overflow={c.overflow}
          endContent={({ overflowing }) =>
            c.exclusive && overflowing ? null : (
              <Button variant="text" size="sm" iconOnly startIcon={Plus} aria-label="新增檢視" data-reported-overflowing={String(overflowing)} />
            )}
        >
          {tabs.map((label, i) => <TabsTrigger key={label} value={`t${i}`}>{label}</TabsTrigger>)}
        </TabsList>
        {tabs.map((label, i) => <TabsContent key={label} value={`t${i}`} className="text-body text-fg-secondary">{label}</TabsContent>)}
      </Tabs>
    </section>
  )
}

export const TrailingSlotGeometry: Story = {
  name: '尾端插槽幾何(量測用)',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {(['md', 'lg'] as const).map((density) => (
        <div key={density} data-density={density} className="flex flex-col gap-[var(--layout-space-loose)]">
          {GEOMETRY_CASES.map((c) => <GeometryRow key={c.id} c={c} density={density} />)}
        </div>
      ))}
    </div>
  ),
}
