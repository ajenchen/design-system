import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <DocText>讀者能從標題挑出想看的內容時，依照需要同時閱讀的段數選擇。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Accordion/展示" name="FAQ 常見問題">常見問題</StoryLink>一次看一則，讀完再按標題就能全部收起。一定要看其中一種時，改成始終留一段展開。</li>
          <li><StoryLink kind="Design System/Components/Accordion/展示" name="進階選項可隱藏">建立專案</StoryLink>先顯示主要欄位，進階選項和通知設定可同時展開對照。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只有一段補充說明，用原生 <code>&lt;details&gt;</code>，本身就支援鍵盤操作。清單要逐批顯示，提供「顯示更多」按鈕。</li>
          <li>刪除確認按鈕和多步驟表單不要收進段落，收起後鍵盤焦點回不到裡面。一次只開一段時，也不要放要填的欄位，點開別段就會收掉正在填的那一段。</li>
          <li>段落裡不再放一層 Accordion。同一層的設定直接並列，要保留資料夾與文件的上下層時用 TreeView。</li>
          <li>每一段都要讀完的內容直接攤開，用 DescriptionList 或 TreeView，不靠「全部展開」按鈕補救。</li>
          <li>一段內容都沒有時整塊不畫。元件沒有空狀態，由頁面說明原因。</li>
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
