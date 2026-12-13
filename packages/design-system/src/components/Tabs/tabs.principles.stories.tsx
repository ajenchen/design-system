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
import { Field, FieldLabel, FieldDescription } from '@/design-system/components/Field/field'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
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
        <div className="max-w-prose">
          <p>適合 Tabs 的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li>
              <StoryLink kind="Design System/Components/Tabs/展示" name="帶後綴">帶後綴</StoryLink>
            </li>
            <li>
              <StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — 水平捲動">溢出處理 — 水平捲動</StoryLink>
            </li>
            <li>
              <StoryLink kind="Design System/Components/Tabs/展示" name="溢出處理 — ⌄ 導覽選單">溢出處理 — ⌄ 導覽選單</StoryLink>
            </li>
            <li>
              <StoryLink kind="Design System/Components/Tabs/展示" name="專案檢視分頁">專案檢視分頁</StoryLink>(尾端「+」新增分頁)
            </li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 單一 tab 的固定 Tabs"
          note="固定的分頁組只有一個 trigger 沒有切換語意——應該直接顯示內容,不需要 tabs。分頁由使用者自建、尾端有「+」新增入口時才可以只剩一個(展示「專案檢視分頁 — 只剩一個檢視」)"
        >
          <Tabs defaultValue="a">
            <TabsList>
              <TabsTrigger value="a">唯一選項</TabsTrigger>
            </TabsList>
            <TabsContent value="a" className="text-body">唯一內容區沒有切換價值,應直接顯示。</TabsContent>
          </Tabs>
          <ExampleCaption warn>↑ 這個 Tabs 沒有意義,直接顯示內容</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 等分 / 撐滿的 Tabs"
          note="Tabs label 長度天然不均(「總覽」2 字 vs「成員管理與權限設定」8 字),強制等分會視覺失衡。需要等分選項改用 SegmentedControl"
        >
          <ExampleGroup>
            <SegmentedControl defaultValue="day" width="fill">
              <SegmentedControlItem value="day">日</SegmentedControlItem>
              <SegmentedControlItem value="week">週</SegmentedControlItem>
              <SegmentedControlItem value="month">月</SegmentedControlItem>
            </SegmentedControl>
            <ExampleCaption>↑ 需要等分?改用 SegmentedControl</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>

        <TutorialRule
          title="❌ 用 Tabs 做頁面層級路由切換"
          note="Tabs 是「同一上下文底下切換 view」,不是頁面導覽。路由層級切換應該用 navigation / breadcrumb,URL 要跟著變"
        >
          <Tabs defaultValue="home">
            <TabsList>
              <TabsTrigger value="home">首頁</TabsTrigger>
              <TabsTrigger value="products">產品列表</TabsTrigger>
              <TabsTrigger value="about">關於我們</TabsTrigger>
            </TabsList>
            <TabsContent value="home" className="text-body">首頁是獨立路由,不應由 Tabs 承載。</TabsContent>
            <TabsContent value="products" className="text-body">產品列表是獨立路由,不應由 Tabs 承載。</TabsContent>
            <TabsContent value="about" className="text-body">關於我們是獨立路由,不應由 Tabs 承載。</TabsContent>
          </Tabs>
          <ExampleCaption warn>↑ 這些是獨立頁面,不該用 Tabs</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="規模:一整塊 container vs 局部變體"
          note="Tabs 切換的是一整塊 container(可能有自己的 header / toolbar / 多個 section),每個 view 是獨立的子頁規模。SegmentedControl 切換的是局部內容的變體——單一 chart 的維度、單一 list 的排序、單一 form section 的條件欄位。兩者都能『切換下方內容』,但前者是結構、後者是 control"
        >
          <ExampleGroup>
            <ExampleCaption>✅ Tabs:電商後台,每個 view 是獨立子頁(各自有 filters / table / actions)</ExampleCaption>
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
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>✅ SegmentedControl:Dashboard chart 的時間維度切換(局部變體,不是結構)</ExampleCaption>
            <SegmentedControl defaultValue="week">
              <SegmentedControlItem value="day">日</SegmentedControlItem>
              <SegmentedControlItem value="week">週</SegmentedControlItem>
              <SegmentedControlItem value="month">月</SegmentedControlItem>
              <SegmentedControlItem value="quarter">季</SegmentedControlItem>
            </SegmentedControl>
            <ExampleCaption>↑ 切換會讓下方 chart 重新載入,但切的是 chart 的一個維度,不是整個 container</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>

        <TutorialRule
          title="視覺角色:container 結構 vs compact control"
          note="Tabs 佔整行、與父容器 header border 對齊,是 section 的 anchor。SegmentedControl 是 pill 尺寸,能跟 Button / Input 並排而不違和。判斷 fallback:放進 toolbar 或 Field 感覺自然 → SegmentedControl;必須自己獨佔一行 → Tabs"
        >
          <ExampleGroup>
            <ExampleCaption>✅ SegmentedControl 在 toolbar 裡跟 Button / Input 並排</ExampleCaption>
            <TaskListToolbar />
            <ExampleCaption>↑ 同 toolbar 尺度,跟其他 control 並排。換成 Tabs 在這個位置會違和</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>

        <TutorialRule
          title="❌ 不能用 Tabs 做 form field"
          note="付款方式 / 配送方式這類「選一個、下方欄位跟著變」的 form section 看起來像 Tabs(切換內容),但它是表單內的一個 field(值會送出、跟其他 form field 同行文化),應該用 SegmentedControl。Tabs 不能塞進 Field、也不參與表單狀態"
        >
          <ExampleGroup>
            <ExampleCaption>✅ 付款方式(SegmentedControl + 下方條件欄位)</ExampleCaption>
            {/* 本則教的就是「它是表單欄位」:欄位必用 Field(標籤 / 說明與控件的間距由 Field 擁有),不手刻 span 標籤 */}
            <Field className="w-[400px]">
              <FieldLabel>付款方式</FieldLabel>
              <SegmentedControl defaultValue="card">
                <SegmentedControlItem value="card">信用卡</SegmentedControlItem>
                <SegmentedControlItem value="bank">銀行轉帳</SegmentedControlItem>
                <SegmentedControlItem value="cash">貨到付款</SegmentedControlItem>
              </SegmentedControl>
              <FieldDescription>(下方依選擇顯示卡號 / 銀行帳號 / 收件資訊欄位)</FieldDescription>
            </Field>
          </ExampleGroup>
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
        title="sm — ★ 預設,overlay / chrome / dense toolbar"
        note="--tab-height-sm(32/40)。所有 header 內 tabs 預設用 sm(對齊 Ant Design verbatim「small size could be used in Modal」)" /* 來源:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/demo/size.md#L7 */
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
        title="md — future tier(目前無 recommended use case)"
        note="--tab-height-md(40/48)。中間階梯保留 token,新 consumer 必先諮詢 DS owner(多家世界級 DS 只有 1 個 default size,無中間階梯)"
      />

      <TutorialRule
        title="lg — 獨立 tabs 取代 chrome header(罕見 page-level hero)"
        note="--tab-height-lg(48/56)= var(--chrome-header-height)。整個頁面的主結構切換,tabs 本身取代 chrome header 位置(對齊 Ant verbatim「Large size tabs are usually used in page header」)" /* 來源:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/demo/size.md#L7 */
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
        title="startIcon 描述 tab 的內容性質"
        note="使用名詞性 icon(人像配「成員」、齒輪配「設定」、鈴鐺配「通知」)。不放動詞性 icon(Download、Trash2),tab 是視圖切換不是動作觸發。同一組 tabs 內 startIcon 全有或全無、不混用(spec 禁止事項),下方三個 trigger 皆帶 icon 即為「全有」的 uniform 示範"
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
        title="badge 傳達該 view 底下的計數"
        note="內容總數用 low（預設），會堆積的待辦升 high（等級見 Badge 規格）。未選中時也應顯示 badge——否則使用者不知道該切過去"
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
