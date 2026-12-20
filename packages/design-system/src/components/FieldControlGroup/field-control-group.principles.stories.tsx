import type { Meta, StoryObj } from '@storybook/react-vite'
import { FieldControlGroup } from './field-control-group'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Select } from '@/design-system/components/Select/select'
import { Input } from '@/design-system/components/Input/input'
import { OPERATOR_REGISTRY } from '@/design-system/components/DataTable/filter-operators'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof FieldControlGroup> = {
  title: 'Design System/Components/FieldControlGroup/設計原則',
  component: FieldControlGroup,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof FieldControlGroup>

const CODES = [{ value: '+886', label: '+886' }, { value: '+1', label: '+1' }]
const FIELDS = [{ value: 'sku', label: 'SKU' }, { value: 'name', label: '名稱' }]
// op 選項消費 OPERATOR_REGISTRY SSOT(audit dim 32 — 禁 hardcode op 字串)
const OPS = OPERATOR_REGISTRY.string
  .filter((o) => ['is', 'contains'].includes(o.op))
  .map((o) => ({ value: o.op, label: o.label }))

const EXAMPLES_WIDTH = 'max-w-[640px]'
const TutorialRule = createTutorialRule({ examples: true, examplesClassName: EXAMPLES_WIDTH })

/* 使用指引固定三段;內容準則與尺寸規則各自一則(2026-10-20 T4:原本六段全擠在使用指引裡) */
export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>幣別和金額合起來才是完整報價，讓兩欄共用一個外框。</li>
          <li>按鈕只送出旁邊的輸入內容時，也可以接在一起，例如<StoryLink kind="Design System/Components/FieldControlGroup/展示" name="搜尋與提交">搜尋商品</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule title="❌ 姓名和電子郵件需要各自的標籤" note="兩欄可以分別填寫和驗證。接在一起，容易讓人誤以為要合併輸入。">
          <FieldControlGroup width="fill">
            <Input className="flex-1" placeholder="姓名" aria-label="姓名" />
            <Input className="flex-1" placeholder="電子郵件" aria-label="電子郵件" />
          </FieldControlGroup>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>將聯絡資訊分成多個獨立的 Field，再用 FieldGroup 排列。</li>
          <li>同一題有多個選項時，單選用 RadioGroup，多選用 Checkbox。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ContentGuidelines: Story = {
  name: '內容準則',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>把整組放在同一個 Field 裡。每一格直接放進 FieldControlGroup，中間多包一層會讓邊框無法接合。</li>
        <li>先替國碼或幣別預留固定寬度，號碼或金額欄用 <code>flex-1</code> 填滿剩餘空間。</li>
        <li>為每一格分別命名，例如「國碼」和「電話號碼」，讓使用者能分辨目前焦點在哪一格。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const SizeRule: Story = {
  name: '尺寸怎麼給',
  render: () => (
    <TutorialPage>
      <TutorialRule title="在表單裡，讓各欄繼承 Field 的尺寸" note="只要在外層 Field 設定一次，下方兩欄就會一起變大。">
        <Field size="lg">
          <FieldLabel>聯絡電話</FieldLabel>
          <FieldControlGroup width="fill">
            <Select width={88} options={CODES} defaultValue="+886" aria-label="國碼" />
            <Input className="flex-1" placeholder="912 345 678" aria-label="電話號碼" />
          </FieldControlGroup>
        </Field>
      </TutorialRule>

      <TutorialRule title="獨立的篩選列要逐欄指定尺寸" note="FieldControlGroup 沒有 size 屬性。這裡三欄都設為 sm，讓上下邊框對齊。">
        <FieldControlGroup width="fill">
          {/* 逐一設尺寸:每個控件明寫 size(稽核 L032) */}
          <Select size="sm" width={140} options={FIELDS} defaultValue="name" aria-label="篩選欄位" />
          <Select size="sm" width={120} options={OPS} defaultValue="contains" aria-label="篩選運算子" />
          <Input size="sm" className="flex-1" defaultValue="無線滑鼠" aria-label="篩選值" />
        </FieldControlGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
