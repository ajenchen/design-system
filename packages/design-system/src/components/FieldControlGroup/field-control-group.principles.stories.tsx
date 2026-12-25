import type { Meta, StoryObj } from '@storybook/react-vite'
import { FieldControlGroup } from './field-control-group'
import { Input } from '@/design-system/components/Input/input'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof FieldControlGroup> = {
  title: 'Design System/Components/FieldControlGroup/設計原則',
  component: FieldControlGroup,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof FieldControlGroup>

const EXAMPLES_WIDTH = 'max-w-[640px]'
const TutorialRule = createTutorialRule({ examples: true, examplesClassName: EXAMPLES_WIDTH })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>兩欄合起來才是一個答案時使用，例如<StoryLink kind="Design System/Components/FieldControlGroup/展示" name="電話">國碼和電話號碼</StoryLink>，或幣別和金額。共用一個標籤和外框，每格再用 <code>aria-label</code> 各給一個報讀名稱，例如「國碼」「電話號碼」。</li>
          <li>內容長度固定的那一格給固定寬度，剩餘空間留給另一格。</li>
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
