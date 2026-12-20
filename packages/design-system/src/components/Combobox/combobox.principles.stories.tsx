// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { Combobox } from './combobox'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Combobox/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveCombobox({ value: initial, ...rest }: React.ComponentProps<typeof Combobox>) {
  const [value, setValue] = React.useState(initial)
  return <Combobox {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Options ───────────────────────────────────────────────────────────────────

const categoryOptions = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'food', label: 'Food' },
  { value: 'lifestyle', label: 'Lifestyle' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'books', label: 'Books' },
  { value: 'sports', label: 'Sports' },
]

// 「表格儲存格用單行 + +N」範例:消費真 DataTable 的 multiSelect 欄(cell-registry 的 MultiSelectCell 就是表格裡的
// Combobox),欄位不標 wrap(表格欄位預設單行)—— 不手刻表頭 / 列幾何去模擬一張表。
// 2026-10-20 T1:原本這則是「❌ Table cell 不用 wrap」,示範的卻是 DataTable 正式支援的「wrap 欄位換行撐高列」
// (data-table.spec.md「四、行高模式」:換不換行逐欄決定,0.1.0-beta.160 起只看 meta.wrap、表格沒有 rowHeight 參數了;
// cell-registry.tsx MultiSelectCell)—— 表格的 owner 已經允許的事不該被標成 ❌,改成教欄位預設的單行 + +N。
type ProductRow = { name: string; categories: string[] }
const WRAP_ROWS: ProductRow[] = [
  { name: 'Headphones', categories: ['electronics', 'lifestyle', 'sports'] },
  { name: 'USB Hub', categories: ['electronics'] },
]
const productCol = createDataTableColumnHelper<ProductRow>()
const WRAP_COLUMNS = [
  productCol.accessor('name', { header: 'Product', meta: { type: 'string', width: 120 } }),
  productCol.accessor('categories', { header: 'Categories', meta: { type: 'multiSelect', options: categoryOptions, width: 200 } }),
]

// ── Stories ───────────────────────────────────────────────────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="一件商品可同時歸入多個分類" note="分類名稱簡短、可選項目多時，收起清單也能從標籤看出已選項目。">
          <LiveCombobox options={categoryOptions} value={['electronics', 'lifestyle']} aria-label="商品分類" />
        </TutorialRule>
        <TutorialRule title="用同一個關鍵字連續加選" note="要配送到多個城市時，搜尋「台」後可連續勾選台北和台中。">
          <LiveCombobox
            options={[
              { value: 'taipei', label: '台北市' },
              { value: 'new-taipei', label: '新北市' },
              { value: 'taoyuan', label: '桃園市' },
              { value: 'taichung', label: '台中市' },
              { value: 'tainan', label: '台南市' },
              { value: 'kaohsiung', label: '高雄市' },
            ]}
            searchable
            value={[]}
            placeholder="選擇配送城市…"
            aria-label="配送城市"
          />
          <StoryLink kind="Design System/Components/Combobox/展示" name="搜尋">比較兩種搜尋位置</StoryLink>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>資料夾要展開子層時，用 TreeView 表達階層。</li>
          <li>每項通知都能獨立開關時，各用一個 Switch。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialRule title="只能指定一個主分類時，用 Select" note="試著改選 Furniture。這裡會保留 Electronics，無法保證只有一個主分類。">
          <LiveCombobox options={categoryOptions} value={['electronics']} aria-label="商品主分類（多選反例）" />
        </TutorialRule>
        <TutorialRule title="每項權限都要逐一確認時，攤開 Checkbox 清單" note="收起清單會藏起未授予的權限。條款和權限需要完整閱讀，應列出每個選項和說明。">
          <LiveCombobox
            options={[
              { value: 'read', label: '查看訂單' },
              { value: 'edit', label: '編輯訂單' },
              { value: 'refund', label: '核准退款' },
            ]}
            value={['read']}
            aria-label="訂單權限（收合反例）"
          />
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const WrapRule: Story = {
  name: 'Wrap 模式選擇',
  render: () => {
    const [categories, setCategories] = React.useState(['electronics', 'food', 'lifestyle', 'clothing', 'books'])
    return (
      <TutorialPage>
        <TutorialRule
          title="工具列要維持固定高度，用單行"
          note="超出寬度的分類收成 +N。增減分類時，可和下方同一組選擇比較。"
        >
          <Combobox options={categoryOptions} value={categories} onChange={setCategories} aria-label="商品分類（單行）" />
        </TutorialRule>

        <TutorialRule title="送出前要逐項確認，讓標籤換行" note="讓欄位隨內容增高，使用者不必展開清單就能查看全部分類。">
          <Combobox wrap options={categoryOptions} value={categories} onChange={setCategories} aria-label="商品分類（換行）" />
        </TutorialRule>

        <TutorialRule
          title="表格儲存格:用單行 + +N(表格欄位預設不換行)"
          note="表格欄位預設單行,每一列同高,放不下的 Tag 收成 +N,滑過看完整清單 —— 掃視節奏不被打斷。只有欄定義標了 wrap: true(給描述 / 備註這類要完整顯示的欄位)時,那一欄才會換行撐高該列"
        >
          {/* 表格寬 = 窄欄位(DataTable 預設各欄均分剩餘寬度;max-w-sm 讓 Categories 欄放不下三個 Tag → 看得到 +N) */}
          <div className="w-full max-w-sm">
            <DataTable columns={WRAP_COLUMNS} data={WRAP_ROWS} getRowId={(r) => r.name} maxHeight="none" />
          </div>
          <ExampleCaption>↑ 每列同高,放不下的 Tag 收成 +N</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const TagOperationRule: Story = {
  name: 'Tag 操作規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="改一項時，移除對應的標籤" note="按 Food 旁的 ×，或展開清單取消勾選。兩者都會保留其他分類。標籤無法直接改名或拖曳排序。">
        <LiveCombobox options={categoryOptions} value={['electronics', 'food']} aria-label="商品分類（逐項移除）" />
      </TutorialRule>
      <TutorialRule title="允許清空時，提供獨立的清除按鈕" note="按欄位最右側箭頭旁的 ×，一次移除所有分類。唯讀或停用時不提供移除或清除按鈕。">
        <LiveCombobox options={categoryOptions} value={['electronics', 'food']} clearable aria-label="商品分類（清除全部）" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const OverflowRule: Story = {
  name: '溢出指示必須存在',
  render: () => {
    const [value, setValue] = React.useState(['electronics', 'food', 'lifestyle', 'clothing', 'books', 'sports'])
    return (
      <TutorialPage>
        <TutorialRule
          title="用 +N 告知還有幾個分類沒顯示"
          note="將游標移到 +N 上查看收起的分類。試著移除一項，比對剩餘總數與畫面上看得到的標籤數。"
        >
          <Combobox options={categoryOptions} value={value} onChange={setValue} aria-label="商品分類（單行）" width={256} />
          <ExampleCaption>共選取 {value.length} 個分類</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}
