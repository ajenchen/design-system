// @anatomy-rationale: Inspector + ColorMatrix N/A — FieldControlGroup 是
// self-contained layout-primitive(border-collapse 接合 N 個 Field child),
// spec frontmatter `variants: {}` / `sizes: {}` / `traits: []`(明示 layout-primitive 無 trait variants)。
// 無 cva color variant → ColorMatrix N/A;無 interactive prop control(僅 children layout)→ Inspector N/A。
// 對齊 design-system-audit Dim 13 `@anatomy-rationale` 例外 marker(audit-prompts.md Dim 13;
// 2026-07-04 修:原誤用 @story-trait-rationale — 那是 R3 trait escape,Dim 13 機械檢查認不得)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FieldControlGroup } from './field-control-group'
import { Select } from '@/design-system/components/Select/select'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { OPERATOR_REGISTRY } from '@/design-system/components/DataTable/filter-operators'
import { DocText, ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof FieldControlGroup> = {
  title: 'Design System/Components/FieldControlGroup/設計規格',
  component: FieldControlGroup,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof FieldControlGroup>

const FIELDS = [
  { value: 'sku', label: 'SKU' },
  { value: 'name', label: '名稱' },
]
// op 選項消費 OPERATOR_REGISTRY SSOT(audit dim 32 — 禁 hardcode op 字串)
const OPS = OPERATOR_REGISTRY.string
  .filter((o) => ['is', 'contains'].includes(o.op))
  .map((o) => ({ value: o.op, label: o.label }))

/* Overview */
export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack className="max-w-[520px]">
      <TutorialList>
        <li>整組預設用 <code>width="hug"</code> 配合內容寬度，用 <code>width="fill"</code> 填滿容器。</li>
        <li>每格保有自己的邊框，相鄰的邊框重疊一個 <code>--field-border-width</code>，只有整組外側保留圓角。</li>
        <li>可直接接合 Input、NumberInput、Select、Combobox、DatePicker、DatePickerRange 和 Button。</li>
        <li>每一格要直接放進來，中間不要再包一層 <code>div</code>，否則外側圓角會破掉。</li>
      </TutorialList>
      <ExampleSection title="共用邊框" description="打開中間的選單，再將滑鼠移到右側輸入框。選單開著或欄位聚焦時，四邊仍完整可見。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
          <Select width={100} options={OPS} defaultValue="contains" aria-label="篩選運算子" />
          <Input className="flex-1" defaultValue="無線滑鼠" aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* Export id 保留 corpus 穩定；此矩陣只改 child size，FieldControlGroup 本身沒有 size API。 */
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack className="max-w-[420px]">
      <DocText>FieldControlGroup 沒有 <code>size</code> 屬性。放在表單欄位裡時，只在外層 Field 設定一次。單獨使用時，每一格都要設成同一個尺寸，上下邊框才會對齊。</DocText>
      {(['sm', 'md', 'lg'] as const).map(size => (
        <ExampleSection key={size} title={size}>
          <FieldControlGroup width="fill">
            <Select size={size} width={120} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
            <Input size={size} className="flex-1" defaultValue="無線滑鼠" aria-label="篩選值" />
          </FieldControlGroup>
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
}

/* StateBehavior */
export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-[420px]">
      <ExampleSection title="可編輯" description="預設層級為 2，滑過時升為 3，聚焦或選單開啟時升為 4。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
          <Input className="flex-1" defaultValue="無線滑鼠" aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
      <ExampleSection title="整組停用" description="每格分別設為 disabled。外框與中間分隔線仍保留，每一格的層級都降為 0，滑過也不變。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" disabled aria-label="篩選欄位" />
          <Input className="flex-1" defaultValue="無線滑鼠" disabled aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
      <ExampleSection title="單欄錯誤" description="中間欄還沒選條件。錯誤只改變邊框顏色，不把那格抬高：右邊共用的線由右邊那格畫，滑過、聚焦或開啟時才四邊都是自己的框色。用鍵盤停上來時，焦點框畫在紅框裡面。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
          <Select width={100} options={OPS} placeholder="條件" error aria-label="篩選運算子" />
          <Input className="flex-1" defaultValue="無線滑鼠" aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
      <ExampleSection title="整組唯讀" description="檢視別人建立的篩選條件。兩格都是唯讀的灰底，沒有外框，中間相接的地方有一條淡淡的線。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" mode="readonly" aria-label="篩選欄位" />
          <Input className="flex-1" defaultValue="無線滑鼠" mode="readonly" aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
      <ExampleSection title="可編輯接唯讀" description="欄位可以換，篩選值由系統帶入。唯讀那格保留灰底，可編輯那格的框仍畫滿四邊。">
        <FieldControlGroup width="fill">
          <Select width={120} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
          <Input className="flex-1" defaultValue="無線滑鼠" mode="readonly" aria-label="篩選值" />
        </FieldControlGroup>
      </ExampleSection>
      <ExampleSection title="欄位接停用的主要按鈕" description="還沒輸入關鍵字，搜尋先停用。停用的主要按鈕補上跟停用欄位一樣的外框，整組的框不會斷開。分隔線由欄位的右框畫。">
        <FieldControlGroup width="fill">
          <Input className="flex-1" placeholder="輸入商品名稱" aria-label="關鍵字" />
          <Button variant="primary" disabled>搜尋</Button>
        </FieldControlGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* Accessibility */
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="逐格移動焦點" description="按 Tab 依序移到篩選欄位、篩選條件和篩選值，Shift + Tab 往回移。外層只排列，不加群組角色，每一格分別提供名稱。" className="max-w-[520px]">
      <FieldControlGroup width="fill">
        <Select width={120} options={FIELDS} defaultValue="sku" aria-label="篩選欄位" />
        <Select width={100} options={OPS} defaultValue="is" aria-label="篩選條件" />
        <Input className="flex-1" defaultValue="KB-031" aria-label="篩選值" />
      </FieldControlGroup>
    </ExampleSection>
  ),
}
