// @principles-rationale: Merged WhenToUse + WhenNotToUse(已是 vs 近親 — RadioGroup /
// SegmentedControl / Combobox / Switch)into a single `UsageGuidance` story (3 sections)
// per 2026-04-26 user mandate. DisplayModeRule / ImmediateVsSubmitRule / SearchableRule
// / NativeSelectRule kept as separate principles.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Select, type SelectOption } from './select'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta = {
  title: 'Design System/Components/Select/設計原則',
  parameters: { layout: 'padded' },
  // 範例的儲存成功跳 Toast(form-validation.spec.md「Submit 成功宣告」);Toaster 一頁一個,放 decorators(同 Toast 設計原則頁)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-xs' })

// ── Options ───────────────────────────────────────────────────────────────────

const statusOptions: SelectOption[] = [
  { value: 'in_stock', label: 'In stock', tagVariant: 'green' },
  { value: 'low_stock', label: 'Low stock', tagVariant: 'yellow' },
  { value: 'out_of_stock', label: 'Out of stock', tagVariant: 'red' },
]

const categoryOptions = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'food', label: 'Food' },
]

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="一個欄位只存一個值" note="商品只有一個主分類，收起清單後顯示目前的分類即可。">
          <Select aria-label="商品主分類" options={categoryOptions} defaultValue="electronics" />
        </TutorialRule>
        <TutorialRule title="選項多，使用者知道要找什麼" note="倉庫名稱相似時，輸入編號就能找到出貨倉。">
          <Select
            aria-label="出貨倉"
            searchable
            options={[
              { value: 'A01', label: 'A01 台北一倉' },
              { value: 'A02', label: 'A02 台北二倉' },
              { value: 'B17', label: 'B17 台中倉' },
              { value: 'C05', label: 'C05 高雄倉' },
            ]}
            placeholder="選擇出貨倉…"
          />
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>商品可同時歸入多個分類時，用 Combobox 保留多個值。</li>
          <li>只需開啟或關閉到貨通知時，用 Switch。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule title="需要比較費用與時程時，用 RadioGroup" note="試著收起下方清單，比較其他付款方式的手續費。若必須重開清單才能決定，就該攤開選項。">
          <Select
            aria-label="付款方式"
            options={[
              { value: 'credit', label: '信用卡（手續費 2.5%，即時）' },
              { value: 'bank', label: '銀行轉帳（免手續費，1–2 個工作日）' },
              { value: 'cash', label: '貨到付款（手續費 NT$30）' },
            ]}
            defaultValue="credit"
          />
        </TutorialRule>
        <TutorialRule title="頻繁切換檢視時，用 SegmentedControl" note="工具列容得下這三項時，直接列出來，每次切換就能少開一次清單。">
          <Select
            aria-label="任務狀態篩選"
            options={[
              { value: 'all', label: '全部' },
              { value: 'active', label: '進行中' },
              { value: 'done', label: '已完成' },
            ]}
            defaultValue="active"
          />
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const DisplayModeRule: Story = {
  name: '顯示模式選擇',
  render: () => {
    const [category, setCategory] = React.useState('electronics')
    const [status, setStatus] = React.useState('in_stock')
    return (
      <TutorialPage>
        <TutorialRule
          title="分類名稱已足夠辨識時，用純文字"
          note="預設顯示選項文字，讓商品分類和其他欄位一起閱讀。"
        >
          <Select aria-label="商品分類" options={categoryOptions} value={category} onChange={setCategory} />
        </TutorialRule>

        <TutorialRule
          title="需要快速找出缺貨商品時，用彩色標籤"
          note="顏色輔助掃讀，文字仍須說清楚狀態。標籤前省去重複的狀態圖示。"
        >
          <Select aria-label="庫存狀態" display="tag" options={statusOptions} value={status} onChange={setStatus} />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const ImmediateVsSubmitRule: Story = {
  name: '即時套用 vs 隨表單送出',
  render: () => {
    const [immediate, setImmediate] = React.useState('in_stock')
    const [draft, setDraft] = React.useState('electronics')
    // 儲存 = 寫回並跳 Toast;取消 = 還原到上次儲存的值(稽核 L048:讓兩種時機的差別真的看得出來)
    const [savedCategory, setSavedCategory] = React.useState('electronics')
    const [looseDraft, setLooseDraft] = React.useState('electronics')
    return (
      <TutorialPage>
        <TutorialRule
          title="獨立調整庫存狀態，選完就套用"
          note="把生效時機寫在欄名旁，使用者就知道無須另按儲存。"
        >
          <Field>
            <FieldLabel>庫存狀態（立即套用）</FieldLabel>
            <Select display="tag" options={statusOptions} value={immediate} onChange={setImmediate} />
          </Field>
          <ExampleCaption>目前狀態為 {statusOptions.find((item) => item.value === immediate)?.label}</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="表單允許取消，儲存後才更新"
          note="改選分類後，先按取消還原。再改一次並按儲存，對照下方已儲存的分類。"
        >
          <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
            <Field>
              <FieldLabel>商品分類</FieldLabel>
              <Select options={categoryOptions} value={draft} onChange={setDraft} />
            </Field>
            <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
              <Button variant="primary" onClick={() => { setSavedCategory(draft); toast({ variant: 'success', title: '商品分類已儲存' }) }}>儲存</Button>
              <Button variant="tertiary" onClick={() => setDraft(savedCategory)}>取消</Button>
            </ButtonGroup>
          </div>
          <ExampleCaption>已儲存的分類為 {categoryOptions.find((item) => item.value === savedCategory)?.label}</ExampleCaption>
        </TutorialRule>

        <TutorialRule title="避免讓草稿看起來已經生效" note="下方欄位只保留暫時的選擇，卻沒有儲存按鈕。離開頁面就會遺失修改。">
          <Select aria-label="未儲存的商品分類" options={categoryOptions} value={looseDraft} onChange={setLooseDraft} />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const SearchableRule: Story = {
  name: '何時開啟搜尋',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="已知編號時，讓使用者直接搜尋"
        note="在桌機輸入 8210，試著從相同開頭的產品代碼中找出一筆。"
      >
        <Select aria-label="產品代碼"
          searchable
          options={[
            { value: 'sku-4837', label: 'SKU-4837' },
            { value: 'sku-8210', label: 'SKU-8210' },
            { value: 'sku-9104', label: 'SKU-9104' },
          ]}
          placeholder="搜尋產品代碼…"
        />
      </TutorialRule>

      <TutorialRule title="短清單能一眼看完時，直接選取" note="商品分類好辨認，展開就能選。清單變長時，再看使用者是否常用關鍵字找項目。">
        <Select aria-label="商品分類" options={categoryOptions} defaultValue="electronics" />
      </TutorialRule>
      <StoryLink kind="Design System/Components/Select/展示" name="搜尋">試用國家搜尋</StoryLink>
    </TutorialPage>
  ),
}

export const NativeSelectRule: Story = {
  name: '桌機自建選單 vs 手機原生選擇器',
  render: () => {
    const [value, setValue] = React.useState('electronics')
    return (
      <TutorialPage>
        <TutorialRule
          title="觸控裝置使用系統選擇器"
          note="用滑鼠點開可看到浮動清單。主要輸入方式為觸控時，系統接手選取，選項名稱本身就要能辨識，避免只靠顏色或圖示。"
        >
          <Select aria-label="商品分類" options={categoryOptions} value={value} onChange={setValue} />
        </TutorialRule>
      </TutorialPage>
    )
  },
}
