// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse into single 使用指引 story per refactor task (2026-04-26)
// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { NumberInput } from './number-input'
import { Input } from '@/design-system/components/Input/input'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/NumberInput/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <div className="max-w-prose">
          <p>適合 NumberInput 的真實業務場景(點擊跳轉「展示」頁範例):</p>
          <TutorialList>
            <li><StoryLink kind="Design System/Components/NumberInput/展示" name="四模式">四模式</StoryLink></li>
            <li><StoryLink kind="Design System/Components/NumberInput/設計規格" name="尺寸對照表">三種尺寸與高度對照</StoryLink></li>
            <li><StoryLink kind="Design System/Components/NumberInput/展示" name="格式化選項">格式化選項</StoryLink></li>
            <li><StoryLink kind="Design System/Components/NumberInput/展示" name="DataTable 整合">DataTable 整合</StoryLink></li>
          </TutorialList>
        </div>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 不用 NumberInput 做 DataTable 列表展示"
          note={<>Table cell 用 <code>mode='view'</code> 渲染,不用 edit 模式輸入元件。DataTable 的 currency 欄位自動消費 <code>&lt;NumberInput mode='view'&gt;</code></>}
        >
          <ExampleCaption warn>Table cell 顯示值 → <code>mode='view'</code> 渲染,不用 edit Input</ExampleCaption>
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="❌ 不用 NumberInput 做電話號碼或郵遞區號 → Input"
          note="電話、郵遞區號、身分證字號、產品代碼都「長得像數字」但不是算術型 value——不做加減、不做千分位、不做 step。改用 Input + type='tel' / pattern。用 NumberInput 會錯誤套用千分位、吃掉前導零,且誤導 mobile 彈出數字鍵盤"
        >
          <NumberInput mode="readonly" value={912345678} aria-label="電話號碼（NumberInput 誤用）" />
          <ExampleCaption warn>↑ 電話 0912-345-678 被當數值,顯示時加上千分位 912,345,678 → 數字意義錯誤(前導零也被吃掉)</ExampleCaption>
          <Input defaultValue="0912-345-678" aria-label="電話號碼" />
          <ExampleCaption>↑ 電話用 Input(可自訂 type=tel 或 pattern),保留 dash / 前導零</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 NumberInput 做音量 / 亮度滑動調整 → Slider"
          note="視覺調整用 Slider。NumberInput 是「輸入精確值」的 form field。音量這類「拖到感覺對就好」的值也用 Slider"
        >
          <ExampleCaption warn>音量 / 亮度 → Slider,使用者目標是「感受」而非「輸入精確值」</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="✅ 數值資料一律 NumberInput,不用 Input type=number"
          note="NumberInput 提供:千分位格式化、locale 切換、prefix/suffix、precision、edit 左 / table 右 對齊、DataTable 自動整合。原生 input type=number 這些都沒有"
        >
          <NumberInput mode="readonly" value={1234567} prefix="$" aria-label="美元價格" />
          <NumberInput mode="readonly" value={85.5} suffix="%" precision={1} aria-label="百分比" />
          <NumberInput mode="readonly" value={12500} aria-label="數量" />
        </TutorialRule>

        <TutorialRule
          title="❌ 不用 Input 顯示數字"
          note="即使值看起來「就是數字字串」,缺少格式化會讓大數字不可讀(1234567 vs 1,234,567)。Edit 與 Display 分離是 Field 設計的基本前提——用 NumberInput 兩者都得到"
        >
          <Input defaultValue="1234567" aria-label="數值（Input 誤用）" />
          <ExampleCaption warn>↑ 1234567 難讀、無貨幣前綴、無 locale、無右對齊</ExampleCaption>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const AlignmentRule: Story = {
  name: '對齊原則',
  render: () => {
    const [value, setValue] = React.useState<number | null>(2490)
    interface Row { product: string; price: number; stock: number }
    const data: Row[] = [
      { product: 'Headphones', price: 2490, stock: 12 },
      { product: 'Chair', price: 890, stock: 3 },
      { product: 'Green Tea', price: 35, stock: 120 },
      { product: 'USB Hub', price: 1290, stock: 0 },
    ]
    const col = createDataTableColumnHelper<Row>()
    const columns = [
      col.accessor('product', { header: 'Product', meta: { type: 'string', width: 160 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('stock', { header: 'Stock', meta: { type: 'number', width: 100 } }),
    ]
    return (
      <TutorialPage>
        <TutorialRule
          title="Edit 模式 — 靠左(input 打字由左往右)"
          note="使用者打字是由左到右的連續動作,數字從左邊出現最自然。Edit 模式不需要比較位數"
        >
          <NumberInput value={value} onChange={setValue} prefix="$" aria-label="價格" />
        </TutorialRule>

        <TutorialRule
          title="Table cell — 靠右(縱向比較位數)"
          note="表格中同欄的數字需要對齊小數點/個位數,右對齊讓使用者一眼比較大小。由 DataTable 的 column meta type=number / currency 自動套用,不需要手動設對齊"
        >
          <div className="w-full max-w-lg">
            <DataTable columns={columns} data={data} maxHeight="none" />
          </div>
          <ExampleCaption>↑ price 和 stock 欄自動右對齊,小數點縱向對齊</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要手動改動對齊方向"
          note="edit 左:輸入時視線跟著游標從左往右;table 右:欄內數字個位對齊,上下比大小一眼看完。手動反向會讓這兩種掃視都被打斷"
        >
          <NumberInput
            value={value}
            onChange={setValue}
            prefix="$"
            aria-label="價格（錯誤右對齊示範）"
            className="text-right"
          />
          <ExampleCaption warn>↑ Edit input 強制右對齊 → 打字時游標位置感變怪</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const FormatOptionsRule: Story = {
  name: '格式化選項使用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="prefix — 置於數字前的符號(貨幣是最常見場景)"
        note="prefix 出現在 readonly / view / disabled 與 DataTable cell 的格式化值;edit 模式輸入 raw 純數字、不渲染 prefix——使用者不需要自己輸入 $"
      >
        <NumberInput mode="readonly" value={2490} prefix="$" aria-label="美元價格" />
        <NumberInput mode="readonly" value={12500} prefix="NT$" precision={0} aria-label="新台幣價格" />
      </TutorialRule>

      <TutorialRule
        title="suffix — 置於數字後的單位(百分比、度量)"
        note="suffix 標示「這個數字代表什麼」。%、°C、kg、ms 都是適合 suffix 的單位"
      >
        <NumberInput mode="readonly" value={85.5} suffix="%" precision={1} aria-label="完成百分比" />
        <NumberInput mode="readonly" value={36.5} suffix="°C" precision={1} aria-label="溫度" />
      </TutorialRule>

      <TutorialRule
        title="precision — 固定小數位數"
        note="需要一致位數時才設——金融、科學、測量。整數欄位不需要 precision(預設就是不補零)"
      >
        <NumberInput mode="readonly" value={85} suffix="%" precision={2} aria-label="精確百分比" />
        <ExampleCaption>↑ 85 → 85.00%(科學報告、金融報表場景)</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="❌ 不要手動拼接格式化字串"
        note="手動用 toLocaleString() 或字串模板格式化會導致 edit / readonly / table cell 不一致——三個地方都要各自寫一遍格式化邏輯,且 locale 切換時全部要改"
      >
        <Input defaultValue="$2,490.00" aria-label="手動格式化價格（不建議）" />
        <ExampleCaption warn>↑ 用 Input + 手動格式化字串 → 使用者打字時要 parse「$2,490.00」→ 脆且不 locale-aware</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

// @story-history: DataTypeMatchRule(數字一律用 NumberInput)retired 2026-06-11 per audit Dim 24/25 —
//   與 UsageGuidance「vs 近親元件」段完整重複(✅ NumberInput-over-Input / ❌ 電話號碼非算術型);
//   唯一未覆蓋的「❌ 不用 Input 顯示數字」與「非算術型資料」完整 note 已折入 UsageGuidance。
