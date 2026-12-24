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
        <TutorialRule title="只選一項，清單短時直接選" note="名稱本身要能辨識，避免只靠圖示或顏色。">
          <Select aria-label="商品主分類" options={categoryOptions} defaultValue="electronics" />
        </TutorialRule>
        <TutorialRule title="名稱相似時，讓人用編號找" note={<>輸入 B17 找出台中倉。名稱是編號或代碼時，選項再少也開搜尋。其他清單看數量，5 項以內不開，6 到 50 項建議開，超過 50 項一定要開。也可試試<StoryLink kind="Design System/Components/Select/展示" name="搜尋">用關鍵字找出貨國家</StoryLink>。</>}>
          <Select
            aria-label="出貨倉"
            searchable
            options={[
              { value: 'A01', label: 'A01 台北一倉' },
              { value: 'A02', label: 'A02 台北二倉' },
              { value: 'B17', label: 'B17 台中倉' },
            ]}
            placeholder="選擇出貨倉…"
          />
        </TutorialRule>
        <TutorialRule title="要一眼找出缺貨商品時，改用彩色標籤" note="預設用純文字，和其他欄位一起讀。狀態要靠顏色掃過時才換成標籤，文字仍須說清楚狀態，標籤前省去重複的狀態圖示。">
          <Select aria-label="庫存狀態" display="tag" options={statusOptions} defaultValue="out_of_stock" />
        </TutorialRule>
        <TutorialList>
          <li>這一欄可以留空，才給<StoryLink kind="Design System/Components/Select/展示" name="可清除">清除鈕</StoryLink>。每一筆都要有值的欄位不給，例如任務狀態。</li>
          <li>選項由使用者慢慢累積時，例如標籤或專案名稱，讓人<StoryLink kind="Design System/Components/Select/展示" name="建立新選項">直接建立新選項</StoryLink>。狀態、角色、國家這種固定清單不開放。</li>
          <li>選了就生效的欄位不放按鈕，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>的「成員」。要儲存才生效的，同一區一定要看得到「儲存」，否則離開頁面就遺失修改，例如同一個設定的「一般」。</li>
          <li>系統正在儲存或讀取這一欄的值時，<StoryLink kind="Design System/Components/Select/設計規格" name="元件檢閱器">轉圈放在欄位右側</StoryLink>，仍可改選。</li>
          <li>選項還在載入、查不到，或要先打字才開始找時，清單裡會顯示什麼，看<StoryLink kind="Design System/Components/SelectMenu/展示" name="選項狀態">選項狀態</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>商品可同時歸入多個分類時，用 Combobox 保留多個值。</li>
          <li>只需開啟或關閉到貨通知，且切換後立即生效，用 Switch。</li>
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
        <TutorialRule title="頻繁切換檢視時，用 SegmentedControl" note="試著來回切換任務狀態。工具列容得下時，直接列出三個選項就能少開一次清單。">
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

// 只供量測(form-example-card、section-gap 量「欄位 → 按鈕列」)。讀者看上面的使用指引與 Dialog 展示「標頭內含分頁:專案設定」
export const ImmediateVsSubmitRule: Story = {
  name: '選完就套用或等儲存',
  tags: ['test-only'],
  render: () => {
    const [immediate, setImmediate] = React.useState('in_stock')
    const [draft, setDraft] = React.useState('electronics')
    // 儲存 = 寫回並跳 Toast;還原 = 回到上次儲存的值;沒改過時兩顆都停用(稽核 L048:讓兩種時機的差別真的看得出來)
    const [savedCategory, setSavedCategory] = React.useState('electronics')
    const dirty = draft !== savedCategory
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
          title="表單可以還原，儲存後才更新"
          note="改選分類後，先按「還原」。再改一次並按「儲存」，對照下方已儲存的分類。"
        >
          <div className="border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <Field>
              <FieldLabel>商品分類</FieldLabel>
              <Select options={categoryOptions} value={draft} onChange={setDraft} />
            </Field>
            <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
              <Button variant="primary" disabled={!dirty} onClick={() => { setSavedCategory(draft); toast({ variant: 'success', title: '商品分類已儲存' }) }}>儲存</Button>
              <Button variant="tertiary" disabled={!dirty} onClick={() => setDraft(savedCategory)}>還原</Button>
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

// field-text-left-edge-inventory.json 固定量測這個案例。
export const SearchableRule: Story = {
  name: '何時開啟搜尋',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <Select aria-label="產品代碼" searchable options={[{ value: 'sku-8210', label: 'SKU-8210' }]} placeholder="搜尋產品代碼…" />
      <Select aria-label="商品分類" options={categoryOptions} defaultValue="electronics" />
    </TutorialPage>
  ),
}
