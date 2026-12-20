// @story-history: 展開、收合與停用見設計規格 StateBehavior，鍵盤操作見 Accessibility。
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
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

// ── Default — minimal single + collapsible(真實退款 FAQ 雙 item)─────────

export const Default: Story = {
  name: '預設',
  render: () => (
    <div className="max-w-[480px]">
      <Accordion type="single" collapsible defaultValue="refund-window">
        <AccordionItem value="refund-window">
          <AccordionTrigger>退款要多久才會入帳？</AccordionTrigger>
          <AccordionContent>
            信用卡退款通常在 5 至 10 個工作天內入帳，實際時間依發卡銀行而定。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="refund-fee">
          <AccordionTrigger>退款會扣手續費嗎？</AccordionTrigger>
          <AccordionContent>
            退款不收手續費。跨境付款的退款金額可能因匯率變動而不同。
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
}

// ── FAQ(single + collapsible)—— SaaS 說明頁 / 定價頁類 ─────────

export const FAQ: Story = {
  name: 'FAQ 常見問題',
  render: () => (
    <div className="max-w-[640px]">
      <Accordion type="single" collapsible>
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

// ── Settings sections(multiple)—— 專案 / 工作區設定頁類 ──────────

export const SettingsSections: Story = {
  name: '設定分組',
  // 每段展開後是「設定名稱 → 目前值」的唯讀摘要 = DescriptionList(story-rules.md「整頁情境」「key/value 用 DescriptionList」),列距由它擁有
  render: () => (
    <div className="max-w-[640px]">
      <Accordion type="multiple" defaultValue={['general', 'notifications']}>
        <AccordionItem value="general">
          <AccordionTrigger>一般設定</AccordionTrigger>
          <AccordionContent>
            <DescriptionList orientation="horizontal">
              <DescriptionItem label="工作區名稱">Acme Design Team</DescriptionItem>
              <DescriptionItem label="時區">台北(UTC+8)</DescriptionItem>
              <DescriptionItem label="預設語言">繁體中文</DescriptionItem>
            </DescriptionList>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="notifications">
          <AccordionTrigger>通知偏好</AccordionTrigger>
          <AccordionContent>
            <DescriptionList orientation="horizontal">
              <DescriptionItem label="每日摘要郵件">開啟</DescriptionItem>
              <DescriptionItem label="桌面即時通知">關閉</DescriptionItem>
              <DescriptionItem label="有人提及我時">立即通知</DescriptionItem>
            </DescriptionList>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
}

// ── 進階選項可隱藏 ───────────────────────────────────────────────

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
  parameters: { layout: 'fullscreen' },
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
      {/* 2026-07-14 Dim 68 修:原單一 AccordionItem 違反 accordion.spec.md「❌ 單一 item 不用
          Accordion」(單區塊該用 <details>,見 principles「單一項目不用 Accordion」)。補第二個
          可獨立收合的低頻設定段(type="multiple" 非互斥),成為合法多段收合場景。 */}
      <Accordion type="multiple">
        <AccordionItem value="advanced">
          <AccordionTrigger>進階選項</AccordionTrigger>
          <AccordionContent>
            <FieldGroup>
              <Field>
                <FieldLabel>專案識別碼(選填)</FieldLabel>
                <Input className="font-mono" placeholder="例:Q2-RELEASE" />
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
