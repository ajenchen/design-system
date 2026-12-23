// @story-history: 展開、收合與停用見設計規格 StateBehavior，鍵盤操作見 Accessibility。
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'

const meta: Meta<typeof Accordion> = {
  title: 'Design System/Components/Accordion/展示',
  component: Accordion,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '多段內容可以分開閱讀時，用 Accordion 讓讀者按需展開。若只有一段補充說明，用原生 details 即可。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof Accordion>

// 只供量測(focus-indicator-invariants.mjs 量標題的焦點框、open-close-motion 量開合):讀者在「FAQ 常見問題」關掉「可以全部收起」看同一件事
export const Default: Story = {
  name: '退款方式始終展開一段',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '退款只能走一種管道。切換付款方式後，畫面只保留該方式的入帳時間。' } } },
  render: () => (
    <div className="max-w-[480px]">
      <Accordion type="single" defaultValue="card">
        <AccordionItem value="card">
          <AccordionTrigger>信用卡退款</AccordionTrigger>
          <AccordionContent>款項將退回原卡，通常在 5 至 10 個工作天內入帳。</AccordionContent>
        </AccordionItem>
        <AccordionItem value="transfer">
          <AccordionTrigger>銀行轉帳退款</AccordionTrigger>
          <AccordionContent>確認收款帳號後，款項會在 3 個工作天內匯入。</AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
}

// ── FAQ(single + collapsible)—— SaaS 說明頁 / 定價頁類 ─────────

export const FAQ: StoryObj<{ collapsible: boolean }> = {
  name: 'FAQ 常見問題',
  args: { collapsible: true },
  argTypes: { collapsible: { name: '可以全部收起', control: 'boolean' } },
  parameters: {
    controls: { include: ['可以全部收起'] },
    docs: { description: { story: '一次看一則，開下一則時上一則會收起，再按同一個標題就全部收起。關掉「可以全部收起」後，畫面始終留一段展開，適合退款管道這類一定要看其中一種的內容。' } },
  },
  render: ({ collapsible }) => (
    <div className="max-w-[640px]">
      {/* 換條件就重新掛載:不能全部收起時,一開始就要有一段是展開的 */}
      <Accordion key={String(collapsible)} type="single" collapsible={collapsible} defaultValue={collapsible ? undefined : 'item-1'}>
        <AccordionItem value="item-1">
          <AccordionTrigger>如何更改我的訂閱方案？</AccordionTrigger>
          <AccordionContent>
            在帳單設定中選擇新方案。升級立即生效，降級從下一個帳單週期開始。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3">
          <AccordionTrigger>資料可以匯出嗎？</AccordionTrigger>
          <AccordionContent>
            可以。在資料設定中選擇匯出，下載 CSV 或 JSON 檔案。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-4">
          <AccordionTrigger>取消訂閱後資料會保留多久？</AccordionTrigger>
          <AccordionContent>
            取消後保留 90 天，期滿將永久刪除。請在期限內匯出資料。
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
}

const VIEW_MODE_OPTIONS = [
  { value: 'list', label: '清單' },
  { value: 'board', label: '看板' },
  { value: 'calendar', label: '行事曆' },
]
const NOTIFY_OPTIONS = [
  { value: 'assignee', label: '只通知負責人' },
  { value: 'members', label: '專案成員' },
  { value: 'members-watchers', label: '專案成員與關注者' },
]

export const AdvancedOptions: Story = {
  name: '進階選項可隱藏',
  parameters: {
    layout: 'fullscreen',
    docs: { description: { story: '先填專案名稱。要調整預設檢視和通知對象時，可同時展開兩段，收起其中一段不會影響另一段。' } },
  },
  render: () => (
    // 表單限寬 = WidthContainer(width-container.spec.md「範例怎麼寫」):區塊夠寬時置中、窄了兩側固定 loose
    <WidthContainer maxWidth={640} data-layout-body="hug" className="flex flex-col gap-[var(--layout-space-loose)]">
      <Field>
        <FieldLabel>專案名稱</FieldLabel>
        <Input defaultValue="Q2 發布計畫" />
      </Field>
      <Field>
        <FieldLabel>專案描述</FieldLabel>
        <Input placeholder="一句話描述此專案" />
      </Field>
      <Accordion type="multiple">
        <AccordionItem value="advanced">
          <AccordionTrigger>進階選項</AccordionTrigger>
          <AccordionContent>
            <FieldGroup>
              <Field>
                <FieldLabel>專案識別碼（選填）</FieldLabel>
                <Input className="font-mono" placeholder="Q2-RELEASE" />
              </Field>
              <Field>
                <FieldLabel>預設檢視模式</FieldLabel>
                {/* 固定三選一 → Select(稽核 M101:原本用文字欄位讓人自己打「看板」) */}
                <Select aria-label="預設檢視模式" options={VIEW_MODE_OPTIONS} defaultValue="board" />
              </Field>
            </FieldGroup>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="notifications">
          <AccordionTrigger>通知設定</AccordionTrigger>
          <AccordionContent>
            <Field>
              <FieldLabel>狀態變更通知對象</FieldLabel>
              <Select aria-label="狀態變更通知對象" options={NOTIFY_OPTIONS} defaultValue="members-watchers" />
            </Field>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </WidthContainer>
  ),
}
