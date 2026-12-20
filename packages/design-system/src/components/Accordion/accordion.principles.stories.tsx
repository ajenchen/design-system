import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { Folder, FileText } from 'lucide-react'

const meta: Meta = {
  title: 'Design System/Components/Accordion/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-[640px]' })

// ── Stories ──────────────────────────────────────────────────────

// ── UsageGuidance — 何時用 / 何時不用 / 和相近元件怎麼選(固定三段,tutorial-page.tsx USAGE_SECTION_TITLES)──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>讀者只關心其中幾段，而且看標題就能決定要不要展開。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Accordion/展示" name="FAQ 常見問題">常見問題</StoryLink>讓讀者先找問題，再讀答案。</li>
          <li><StoryLink kind="Design System/Components/Accordion/展示" name="進階選項可隱藏">建立專案</StoryLink>時，保留主要欄位，收起進階設定與通知選項。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只有一段補充說明，改用<StoryLink kind="Design System/Components/Accordion/設計原則" name="單一項目不用 Accordion">原生收合區塊</StoryLink>。清單要逐批顯示，提供「顯示更多」按鈕。</li>
          <li>需要標示流程進度時用 Steps，主選單用 Sidebar。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="切換同一個專案的不同頁面，用 Tabs"
          note="從總覽切到成員名單時，內容會在同一個位置替換。"
        >
          <Tabs defaultValue='overview'>
            <TabsList>
              <TabsTrigger value='overview'>總覽</TabsTrigger>
              <TabsTrigger value='members'>成員</TabsTrigger>
              <TabsTrigger value='settings'>設定</TabsTrigger>
            </TabsList>
            <TabsContent value='overview'>
              <p className='text-body text-fg-secondary'>結帳流程改版已完成 68%。</p>
            </TabsContent>
            <TabsContent value='members'>
              <p className='text-body text-fg-secondary'>林雅婷(產品經理)、陳志明(前端)、王佩珊(設計)。</p>
            </TabsContent>
            <TabsContent value='settings'>
              <p className='text-body text-fg-secondary'>只有團隊成員能查看專案。</p>
            </TabsContent>
          </Tabs>
        </TutorialRule>

        <TutorialRule
          title="在原處查閱條款，用 Accordion"
          note="展開退款政策後，仍能保留付款週期，方便對照。"
        >
          <Accordion type="multiple" defaultValue={['pricing']}>
            <AccordionItem value='pricing'>
              <AccordionTrigger>付款週期與折扣</AccordionTrigger>
              <AccordionContent>年付享 20% 折扣。</AccordionContent>
            </AccordionItem>
            <AccordionItem value='refund'>
              <AccordionTrigger>退款政策</AccordionTrigger>
              <AccordionContent>14 天內可全額退款。</AccordionContent>
            </AccordionItem>
          </Accordion>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const TypeRule: Story = {
  name: '單一展開 vs 多重展開',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="一次讀一題"
        note="展開下一題會收起上一題。讀完再按一次標題，就能回到完整的問題清單。"
      >
        <Accordion type="single" collapsible defaultValue="q1">
          <AccordionItem value='q1'>
            <AccordionTrigger>如何取消訂閱？</AccordionTrigger>
            <AccordionContent>
              在帳單設定中選擇「取消訂閱」。目前的方案可用到本期結束。
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value='q2'>
            <AccordionTrigger>資料可以匯出嗎？</AccordionTrigger>
            <AccordionContent>
              可以。取消訂閱後的 90 天內，仍可匯出 CSV 檔。
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </TutorialRule>

      <TutorialRule
        title="同時比對兩段"
        note="核對寄送時間時，需要一併查看工作區時區。兩段可以各自展開或收起。"
      >
        <Accordion type="multiple" defaultValue={['notifications', 'timezone']}>
          <AccordionItem value='notifications'>
            <AccordionTrigger>通知偏好</AccordionTrigger>
            <AccordionContent>每週一上午 9 點寄出摘要，依工作區時區排程。</AccordionContent>
          </AccordionItem>
          <AccordionItem value="timezone">
            <AccordionTrigger>工作區時區</AccordionTrigger>
            <AccordionContent>台北（UTC+8）</AccordionContent>
          </AccordionItem>
        </Accordion>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const NoNestingRule: Story = {
  name: '不可巢狀',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="同一層的設定直接並列"
        note="把顯示偏好和鍵盤快捷鍵藏進「一般設定」，讀者得先猜對分類才能找到選項。"
      >
        <Accordion type='multiple'>
          <AccordionItem value='display'>
            <AccordionTrigger>顯示偏好</AccordionTrigger>
            <AccordionContent>跟隨系統切換淺色與深色模式。</AccordionContent>
          </AccordionItem>
          <AccordionItem value='keyboard'>
            <AccordionTrigger>鍵盤快捷鍵</AccordionTrigger>
            <AccordionContent>按 Ctrl + K 開啟搜尋。</AccordionContent>
          </AccordionItem>
        </Accordion>
      </TutorialRule>

      <TutorialRule
        title="保留資料夾與文件的層級時，用 TreeView"
        note="縮排能看出文件屬於哪個資料夾，收合時也知道會隱藏哪些文件。"
      >
        <TreeView aria-label='產品文件' defaultExpandedIds={['settings']}>
          <TreeItem id='settings' icon={Folder} label='一般設定'>
            <TreeItem id='display' icon={FileText} label='顯示偏好' />
            <TreeItem id='keyboard' icon={FileText} label='鍵盤快捷鍵' />
          </TreeItem>
          <TreeItem id='security' icon={Folder} label='安全與登入' />
        </TreeView>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ContentRule: Story = {
  name: '內容限制',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="把可以單獨填完的欄位放在一起"
        note="自訂網域和頁面標題可以分開填寫。將兩段都展開，仍能核對網站設定。"
      >
        <Accordion type="multiple" defaultValue={['deploy']}>
          <AccordionItem value='deploy'>
            <AccordionTrigger>進階部署設定</AccordionTrigger>
            <AccordionContent>
              <FieldGroup>
                <Field>
                  <FieldLabel>專案識別碼</FieldLabel>
                  <Input placeholder='例:Q2-RELEASE' />
                </Field>
                <Field>
                  <FieldLabel>自訂網域</FieldLabel>
                  <Input placeholder='your-team.example.com' />
                </Field>
              </FieldGroup>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value='seo'>
            <AccordionTrigger>SEO 與中繼資料</AccordionTrigger>
            <AccordionContent>
              <Field>
                <FieldLabel>頁面標題</FieldLabel>
                <Input placeholder='顯示於瀏覽器分頁與搜尋結果' />
              </Field>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </TutorialRule>

      <TutorialRule
        title="判斷法 — 收起這段會中斷操作嗎？"
        note="內容一旦收起，鍵盤焦點就無法回到裡面的按鈕或欄位。"
      >
        <ExampleCaption>✅ 查閱說明、填寫單一設定值，完成後就能收起。</ExampleCaption>
        <ExampleCaption warn>❌ 將刪除確認按鈕或多步驟表單藏在段落內。這類操作需要持續顯示的獨立區域。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const SingleItemRule: Story = {
  name: '單一項目不用 Accordion',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title={<>只有一段補充說明，用 <code>&lt;details&gt;</code></>}
        note="摘要本身就是開關。原生元素已支援鍵盤操作，不必管理多段的展開狀態。"
      >
        <details>
          <summary className='text-body font-medium text-foreground cursor-pointer'>
            查看退款明細
          </summary>
          <p className='mt-[var(--layout-space-tight)] text-body text-fg-secondary'>已將 NT$1,280 退回尾號 4242 的信用卡。</p>
        </details>
      </TutorialRule>
    </TutorialPage>
  ),
}
