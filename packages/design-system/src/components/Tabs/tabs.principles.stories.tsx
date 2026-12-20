// @principles-rationale: Merged WhenToUse + WhenNotToUse + TabsVsSegmentedControl
// into a single `UsageGuidance` story (3 sections — 何時用 / 何時不用 + 替代 / vs 近親)
// per 2026-04-26 user mandate. SizeSelection + TriggerSlots kept as separate principles.
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Users, Settings, Bell, Search, Filter } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Badge } from '@/design-system/components/Badge/badge'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { DataToolbar } from '@/design-system/stories-helpers/scene/data-toolbar'

const meta: Meta = {
  title: 'Design System/Components/Tabs/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })

/**
 * 任務清單頁的工具列(真實工具列,取代原本手刻外框 + 佔位字「工具列其他控制項…」;稽核 M107):
 * 左邊搜尋、右邊「只看未完成」切換鈕(button.spec.md「pressed(toggle)」那一例)與清單 / 看板切換。
 * 幾何消費 DataToolbar(action-bar 的「左搜尋 / 右操作」);action-bar.spec.md「❌ 操作列被包上邊框」→ 不加外框。
 * 這裡是單獨一則範例、下面沒有表格,工具列自帶的 chrome 內距(用來對齊表格左右緣)用不到 → p-0,左緣對齊上方說明字。
 */
function TaskListToolbar() {
  const [onlyOpen, setOnlyOpen] = React.useState(false)
  return (
    <DataToolbar
      className="w-[560px] p-0"
      search={<Input size="sm" placeholder="搜尋任務" aria-label="搜尋任務" startIcon={Search} />}
    >
      <Button variant="tertiary" size="sm" startIcon={Filter} pressed={onlyOpen} onClick={() => setOnlyOpen((v) => !v)}>
        只看未完成
      </Button>
      <SegmentedControl defaultValue="list" size="sm" aria-label="檢視方式">
        <SegmentedControlItem value="list">清單</SegmentedControlItem>
        <SegmentedControlItem value="board">看板</SegmentedControlItem>
      </SegmentedControl>
    </DataToolbar>
  )
}

// ── UsageGuidance ────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>留在同一頁，切換各自有完整內容的區域。分頁放不下時，依讀者尋找內容的方式選擇。</p>
        <TutorialList>
          <li>按順序瀏覽相鄰分頁，用<StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — 水平捲動">水平捲動</StoryLink>。</li>
          <li>知道分頁名稱、想直接跳過去，用<StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — ⌄ 導覽選單">導覽選單</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 固定內容只有一頁"
          note={<>直接顯示內容即可。若使用者能自行<StoryLink kind="Design System/Components/Tabs/展示" name="專案檢視分頁">新增專案檢視</StoryLink>，則可以保留唯一的分頁和新增按鈕。</>}
        >
          <Tabs defaultValue="a">
            <TabsList>
              <TabsTrigger value="a">唯一選項</TabsTrigger>
            </TabsList>
            <TabsContent value="a" className="text-body">本月營收 NT$512,900，較上月減少 2%。</TabsContent>
          </Tabs>
        </TutorialRule>
        <TutorialRule
          title="❌ 把網站導覽做成分頁"
          note="首頁和產品列表各有自己的網址，用導覽連結才能直接開啟或分享。"
        >
          <Tabs defaultValue="home">
            <TabsList>
              <TabsTrigger value="home">首頁</TabsTrigger>
              <TabsTrigger value="products">產品列表</TabsTrigger>
              <TabsTrigger value="about">關於我們</TabsTrigger>
            </TabsList>
            <TabsContent value="home" className="text-body">春季新品上市，會員享免運。</TabsContent>
            <TabsContent value="products" className="text-body">本季推出 12 款旅行收納袋。</TabsContent>
            <TabsContent value="about" className="text-body">我們在台南設計和製作旅行用品。</TabsContent>
          </Tabs>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="每一頁處理不同工作，用 Tabs"
          note="出貨、顧客分群和商品管理各有自己的篩選條件與操作。"
        >
          <Tabs defaultValue="orders">
            <TabsList>
              {/* 2026-07-04:同組 startIcon 全有或全無(spec 禁止事項)— 原 顧客/設定 混用 icon 已移除 */}
              <TabsTrigger value="orders">訂單</TabsTrigger>
              <TabsTrigger value="customers">顧客</TabsTrigger>
              <TabsTrigger value="products">產品</TabsTrigger>
              <TabsTrigger value="settings">設定</TabsTrigger>
            </TabsList>
            <TabsContent value="orders" className="text-body text-fg-muted">1,284 筆訂單 · 篩選「待出貨」· 批次列印出貨單</TabsContent>
            <TabsContent value="customers" className="text-body text-fg-muted">顧客名單、分群標籤與生命週期價值</TabsContent>
            <TabsContent value="products" className="text-body text-fg-muted">商品目錄、庫存與上下架狀態</TabsContent>
            <TabsContent value="settings" className="text-body text-fg-muted">商店設定：金流、物流、稅率</TabsContent>
          </Tabs>
        </TutorialRule>

        <TutorialRule
          title="只改變同一份資料的顯示方式，用 SegmentedControl"
          note="清單和看板共用任務搜尋與篩選條件。付款方式等會隨表單送出的選項也用 SegmentedControl。"
        >
          <TaskListToolbar />
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const assertControlledPanelExists = async (name: string) => {
      const tab = canvas.getByRole('tab', { name })
      await userEvent.click(tab)
      await waitFor(() => {
        expect(tab).toHaveAttribute('aria-selected', 'true')
        const panelId = tab.getAttribute('aria-controls')
        expect(panelId).toBeTruthy()
        expect(document.getElementById(panelId as string)).not.toBeNull()
      })
    }

    await assertControlledPanelExists('唯一選項')
    await assertControlledPanelExists('首頁')
    await assertControlledPanelExists('產品列表')
    await assertControlledPanelExists('關於我們')
    await assertControlledPanelExists('首頁')
  },
}

// ── Size ─────────────────────────────────────────────────────────────────────

export const SizeSelection: Story = {
  name: '尺寸選擇',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="頁首或對話框內預設用小尺寸"
        note="分頁上方已有標題時，較矮的分頁列能為內容保留更多空間。"
      >
        <Tabs defaultValue="a">
          <TabsList size="sm">
            <TabsTrigger value="a">一般</TabsTrigger>
            <TabsTrigger value="b">進階</TabsTrigger>
          </TabsList>
          <TabsContent value="a" className="text-body text-fg-secondary">名稱、描述與可見範圍等一般設定</TabsContent>
          <TabsContent value="b" className="text-body text-fg-secondary">權限繼承、封存與刪除等進階設定</TabsContent>
        </Tabs>
      </TutorialRule>

      <TutorialRule
        title="中尺寸保留給特殊需求"
        note="目前沒有建議情境。新用途請先與設計系統維護者確認。"
      />

      <TutorialRule
        title="分頁列本身就是頁首時，用大尺寸"
        note="此時分頁列取代整個頁首，兩者高度相同。"
      />
    </TutorialPage>
  ),
}

// ── Trigger 結構 ──────────────────────────────────────────────────────────────

export const TriggerSlots: Story = {
  name: '觸發位置插槽使用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="圖示說明分頁內容"
        note="同一組分頁統一加上圖示或全部省略。避免用下載、刪除這類容易被當成操作的圖示。"
      >
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a" startIcon={Users}>成員</TabsTrigger>
            <TabsTrigger value="b" startIcon={Settings}>設定</TabsTrigger>
            <TabsTrigger value="c" startIcon={Bell}>通知</TabsTrigger>
          </TabsList>
          <TabsContent value="a" className="text-body text-fg-secondary">成員名單與角色權限管理</TabsContent>
          <TabsContent value="b" className="text-body text-fg-secondary">專案設定（一般、權限、整合）</TabsContent>
          <TabsContent value="c" className="text-body text-fg-secondary">通知偏好與訂閱範圍</TabsContent>
        </Tabs>
      </TutorialRule>

      <TutorialRule
        title="未選取時也顯示計數"
        note="讀者可以先看未讀數量，再決定要不要切換。一般總數用低強調，需要處理的待辦用高強調。"
      >
        <Tabs defaultValue="inbox">
          <TabsList>
            <TabsTrigger value="inbox">收件匣</TabsTrigger>
            <TabsTrigger value="unread" badge={<Badge count={12} />}>未讀</TabsTrigger>
            <TabsTrigger value="starred" badge={<Badge count={3} />}>星標</TabsTrigger>
          </TabsList>
          <TabsContent value="inbox" className="text-body text-fg-secondary">收件匣的所有訊息（依時間排序）</TabsContent>
          <TabsContent value="unread" className="text-body text-fg-secondary">12 則未讀訊息</TabsContent>
          <TabsContent value="starred" className="text-body text-fg-secondary">3 則星標訊息</TabsContent>
        </Tabs>
      </TutorialRule>
    </TutorialPage>
  ),
}
