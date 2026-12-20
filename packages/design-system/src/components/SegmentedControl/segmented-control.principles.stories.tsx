// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import {
  List, LayoutGrid, Calendar,
} from 'lucide-react'
import { SegmentedControl, SegmentedControlItem } from './segmented-control'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { Button } from '@/design-system/components/Button/button'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Badge } from '@/design-system/components/Badge/badge'
import { ButtonDivider, ButtonGroup } from '@/design-system/components/Button/button-group'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SegmentedControl/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })
// 範例只有一顆按鈕:範例維持自然寬度(naturalWidth),不逐顆寫 self-start(T15)
const TriggerRule = createTutorialRule({ examples: true, naturalWidth: true })

// ── UsageGuidance — 何時用 / 何時不用 / vs 近親元件 ─────────────────────────

const REVENUE_SUMMARY: Record<string, string> = {
  day: '今日營收 NT$ 18,240 · 較昨日 +3%',
  week: '本週營收 NT$ 128,400 · 較上週 +8%',
  month: '本月營收 NT$ 512,900 · 較上月 −2%',
}

// 撐滿(width="fill")的小容器情境:真的 Dialog,裡面的分段控制撐滿寬
function ReportPeriodDialog() {
  const [open, setOpen] = useState(false)
  const [range, setRange] = useState('day')
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="tertiary">設定報表週期</Button></DialogTrigger>
      <DialogContent height="hug" width="sm">
        <DialogHeader><DialogTitle>報表週期</DialogTitle></DialogHeader>
        <DialogBody>
          <SegmentedControl value={range} onValueChange={(v) => v && setRange(v)} width="fill" aria-label="報表週期">
            <SegmentedControlItem value="day">日</SegmentedControlItem>
            <SegmentedControlItem value="week">週</SegmentedControlItem>
            <SegmentedControlItem value="month">月</SegmentedControlItem>
          </SegmentedControl>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild><Button variant="tertiary">取消</Button></DialogClose>
          <DialogClose asChild><Button variant="primary">套用</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// 二元開關的正確做法本身也要能按:按一下在「釘選 / 已釘選」之間切換(F-S2「畫面上看得到的按鈕都要能動」)
// 帶字、單獨一顆、狀態只靠它自己表達 → tertiary + pressed(../../patterns/action-bar/action-bar.spec.md「Variant 選擇 narrow scope」Standalone / labeled 列)
function PinButton() {
  const [pinned, setPinned] = useState(true)
  return <Button variant="tertiary" pressed={pinned} onClick={() => setPinned((v) => !v)}>{pinned ? '已釘選' : '釘選'}</Button>
}

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [period, setPeriod] = useState('week')
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialRule
            title="選項只有兩到五個，而且一次只選一個"
            note="切換日、週、月，更新的是同一份營收摘要。"
          >
            <ExampleGroup>
              <SegmentedControl value={period} onValueChange={setPeriod} aria-label="營收統計期間">
                <SegmentedControlItem value="day">日</SegmentedControlItem>
                <SegmentedControlItem value="week">週</SegmentedControlItem>
                <SegmentedControlItem value="month">月</SegmentedControlItem>
              </SegmentedControl>
              {/* 下方內容真的跟著變(稽核 M075:不放 chart 就放真的會變的內容) */}
              <p className="text-body text-foreground">{REVENUE_SUMMARY[period]}</p>
            </ExampleGroup>
          </TutorialRule>
        </UsageSection>

        <UsageSection kind="whenNot">
          <TriggerRule
            title="單一功能的開關用切換按鈕"
            note="釘選只有開和關，再按一次就能取消。"
          >
            <PinButton />
          </TriggerRule>
          <TutorialList>
            <li>可同時選多項時用 Checkbox。</li>
            <li>選項超過五個用 Select，需要逐項閱讀說明用 RadioGroup。</li>
          </TutorialList>
        </UsageSection>

        <UsageSection kind="siblings">
          <TutorialRule
            title="切換各有操作工具的子頁，用 Tabs"
            note="訂單要出貨、顧客要分群、產品要管理庫存。三者各有自己的工作區域。"
          >
            <Tabs defaultValue="orders">
              <TabsList>
                <TabsTrigger value="orders">訂單</TabsTrigger>
                <TabsTrigger value="customers">顧客</TabsTrigger>
                <TabsTrigger value="products">產品</TabsTrigger>
              </TabsList>
              <TabsContent value="orders" className="text-body text-fg-muted">今天有 18 筆訂單待出貨。</TabsContent>
              <TabsContent value="customers" className="text-body text-fg-muted">本週新增 12 位回購顧客。</TabsContent>
              <TabsContent value="products" className="text-body text-fg-muted">有 4 件商品需要補貨。</TabsContent>
            </Tabs>
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}


// ── 規模限制 ─────────────────────────────────────────────────────────────────

export const SizeLimits: Story = {
  name: '選項數量規則',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="選項要能並排讀完"
        note="依季查詢只需四個選項。若改成逐月查詢，十二個月份難在一行中讀完，改用 Select。"
        >
          <SegmentedControl defaultValue="q1" aria-label="報表季度">
            <SegmentedControlItem value="q1">第一季</SegmentedControlItem>
            <SegmentedControlItem value="q2">第二季</SegmentedControlItem>
            <SegmentedControlItem value="q3">第三季</SegmentedControlItem>
            <SegmentedControlItem value="q4">第四季</SegmentedControlItem>
        </SegmentedControl>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── iconOnly ─────────────────────────────────────────────────────────────────

export const IconOnlyRule: Story = {
  name: 'iconOnly 是群組層級決策',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="只要有一個圖示不易辨認，就整組加上文字"
        note="同樣的格狀圖示可能代表看板或圖庫。保留名稱能讓人直接分辨。"
      >
        <ExampleGroup>
          <ExampleCaption>熟悉的工具可只顯示圖示，滑過或聚焦會顯示名稱。</ExampleCaption>
          <SegmentedControl aria-label="檢視模式" defaultValue="list" iconOnly>
            <SegmentedControlItem value="list" startIcon={List} aria-label="清單" />
            <SegmentedControlItem value="board" startIcon={LayoutGrid} aria-label="看板" />
            <SegmentedControlItem value="calendar" startIcon={Calendar} aria-label="行事曆" />
          </SegmentedControl>
        </ExampleGroup>
        <ExampleGroup>
          <ExampleCaption>加上文字，直接說明每種檢視方式。</ExampleCaption>
          <SegmentedControl aria-label="檢視模式" defaultValue="list">
            <SegmentedControlItem value="list" startIcon={List}>清單</SegmentedControlItem>
            <SegmentedControlItem value="board" startIcon={LayoutGrid}>看板</SegmentedControlItem>
            <SegmentedControlItem value="calendar" startIcon={Calendar}>行事曆</SegmentedControlItem>
          </SegmentedControl>
        </ExampleGroup>
      </TutorialRule>

      <TutorialRule
        title="數量會影響選擇時，才加上計數"
        note="檢查進度時，先看有幾件工作進行中，再決定要不要查看明細。"
      >
        <SegmentedControl aria-label="工作狀態" defaultValue="all">
          <SegmentedControlItem value="all" badge={<Badge count={12} />}>全部</SegmentedControlItem>
          <SegmentedControlItem value="active" badge={<Badge count={3} />}>進行中</SegmentedControlItem>
          <SegmentedControlItem value="done" badge={<Badge count={9} />}>已完成</SegmentedControlItem>
        </SegmentedControl>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 寬度模式(width;2026-11-15 前叫 fullWidth)──────────────────────────────────

export const FullWidthRule: Story = {
  name: '撐滿的適用情境',
  render: () => <FullWidthRuleDemo />,
}

function FullWidthRuleDemo() {
  const [toolbarRange, setToolbarRange] = useState('week')
  return (
    <TutorialPage>
      <TutorialRule
        title="獨占一行就等分，與其他操作並排就依內容決定寬度"
        note="對話框裡的週期選項可以用滿整行。同行有「今天」按鈕時，要留出按鈕的空間。"
      >
        <ExampleGroup>
          {/* 真的 Dialog(稽核 M075:Dialog 情境放真的 Dialog,不手畫一個像 Dialog 的框) */}
          <ReportPeriodDialog />
        </ExampleGroup>

        <ExampleGroup>
          {/* 工具列外框(chrome 內距)+ 控件 / 分隔線之間交給 ButtonGroup(action region 8px 槽距的主人,action-bar.spec.md:292-296),
              不手刻槽距(同 tabs.principles「SegmentedControl 在 toolbar 裡跟 Button / Input 並排」) */}
          <div className="px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] border border-border rounded-md">
            <ButtonGroup>
              <span className="text-caption text-fg-muted">報表週期</span>
              <SegmentedControl aria-label="報表週期" value={toolbarRange} onValueChange={(v) => v && setToolbarRange(v)} size="sm">
                <SegmentedControlItem value="day">日</SegmentedControlItem>
                <SegmentedControlItem value="week">週</SegmentedControlItem>
                <SegmentedControlItem value="month">月</SegmentedControlItem>
              </SegmentedControl>
              <ButtonDivider />
              {/* 真實的工具列按鈕(稽核 M075):「今天」把檢視切回日 */}
              <Button variant="tertiary" size="sm" onClick={() => setToolbarRange('day')}>今天</Button>
            </ButtonGroup>
          </div>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  )
}

