import type { Meta, StoryObj } from '@storybook/react-vite'
import { Columns } from './columns'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'

const meta: Meta<typeof Columns> = {
  title: 'Design System/Components/Columns/展示',
  tags: ['autodocs'],
  component: Columns,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '幾組獨立的內容要並排時，用 Columns。放得下幾欄就排幾欄，放不下的換到下一列。只供閱讀的一筆資料要分欄時，改用 DescriptionList。' } },
  },
}
export default meta
type Story = StoryObj<typeof Columns>

// ── 通知設定 ──────────────────────────────────────────────────────────────────
// 設定頁裡的一區,三組。840 放得下三欄(寬鬆密度的三欄門檻 768 + 卡片左右留白與框線 50 = 818);視窗窄了自己換成兩欄加一組、再窄一欄。
// 窄處上下排看使用指引,換欄門檻看設計規格「元件總覽」,不在這裡重講。
// 標題管整張卡的內容 → text-h5(16),比各組的組名(14)高一級(header-canonical.spec.md「何時不用」)。
// 留白:標題底下有好幾組 → 標題到第一組 = 組與組之間,loose(layoutSpace.spec.md 規則 3「標題區 → 內容」第 3 題);最上面是標題 → 頂 tight,兩側與底 loose;四邊有框 → bounded(規則 4)。
export const NotificationSettings: Story = {
  name: '通知設定',
  render: () => (
    <WidthContainer maxWidth={840} data-layout-body="hug">
      <section
        aria-labelledby="notification-settings"
        data-layout-region="bounded"
        className="flex flex-col gap-[var(--layout-space-loose)] rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]"
      >
        <h2 id="notification-settings" className="text-h5 font-medium text-foreground">通知設定</h2>
        <Columns>
          <Field>
            <FieldLabel>Email 通知</FieldLabel>
            <CheckboxGroup>
              <Checkbox defaultChecked label="有人指派議題給我" />
              <Checkbox label="每週摘要" />
            </CheckboxGroup>
          </Field>
          <Field>
            <FieldLabel>站內通知</FieldLabel>
            <CheckboxGroup>
              <Checkbox defaultChecked label="有人 @ 提及我" />
              <Checkbox defaultChecked label="議題狀態改變" />
            </CheckboxGroup>
          </Field>
          <Field>
            <FieldLabel>推播通知</FieldLabel>
            <CheckboxGroup>
              <Checkbox defaultChecked label="有人 @ 提及我" />
              <Checkbox label="議題快到期" />
            </CheckboxGroup>
          </Field>
        </Columns>
      </section>
    </WidthContainer>
  ),
}
