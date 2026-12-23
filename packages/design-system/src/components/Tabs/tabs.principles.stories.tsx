// @principles-rationale: 依 tabs.spec.md，UsageGuidance 說明切換、尺寸、溢出、圖示與計數。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Search, Filter } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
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
 * 連搜尋框的下限都放不下時(手機寬度)由使用方決定 → 這裡讓按鈕換到第二行(flex-wrap),頁面才不必左右捲。
 */
function TaskListToolbar() {
  const [onlyOpen, setOnlyOpen] = React.useState(false)
  return (
    <DataToolbar
      className="w-full max-w-[560px] flex-wrap p-0"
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
        <DocText>留在同一頁，切換各自有完整內容的區域。頁首、對話框和主內容區都用小尺寸，整列取代頁首時用大尺寸，見<StoryLink kind="Design System/Components/Tabs/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>。</DocText>
        <TutorialList>
          <li>分頁名稱維持一行全文，不縮成「…」也不折行。放不下時<StoryLink kind="Design System/Components/Tabs/展示" name="放不下時用選單或捲動">用選單或捲動</StoryLink>：要直接跳到某一頁用選單，按順序瀏覽相鄰幾頁用捲動。</li>
          <li>圖示用來說明分頁的內容，整組都加或全部省略。別用下載、刪除這類容易被當成操作的圖示。</li>
          <li>沒選到的分頁也會顯示計數，方便先看數量再決定要不要切換。計數要多醒目，見<StoryLink kind="Design System/Components/Badge/設計原則" name="預設低強度,有理由才升級">Badge 的強度怎麼選</StoryLink>。</li>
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
          note="首頁和產品列表是不同的主功能，不是同一個對象的不同面向，用側邊導覽切換。"
        >
          <Tabs defaultValue="home">
            <TabsList>
              <TabsTrigger value="home">首頁</TabsTrigger>
              <TabsTrigger value="products">產品列表</TabsTrigger>
              <TabsTrigger value="about">關於我們</TabsTrigger>
            </TabsList>
            <TabsContent value="home" className="text-body">春季新品上市，會員享免運。</TabsContent>
            <TabsContent value="products" className="text-body">本季推出 12 款旅行收納袋。</TabsContent>
            <TabsContent value="about" className="text-body">我們自己設計和製作旅行用品。</TabsContent>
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
          note="清單和看板共用任務搜尋與篩選條件。只有名稱、會隨表單送出的選項也用 SegmentedControl，例如付款方式。"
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
