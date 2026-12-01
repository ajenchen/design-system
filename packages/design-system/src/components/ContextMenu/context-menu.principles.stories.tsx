import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ContextMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true })

// 使用指引 —— 何時用 / 何時不用 / 近親分界(內容對齊 context-menu.spec.md「何時用」「何時不用」「與 DropdownMenu 的分界」,不另寫一套)
export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>一塊本身另有用途的內容(檔案列、表格列、分頁鈕),把跟它有關的次要動作收在右鍵;觸控長按、Shift+F10 / 選單鍵打開同一個選單。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">檔案清單右鍵</StoryLink></li>
          <li><StoryLink kind="Design System/Components/ContextMenu/展示" name="表格列右鍵">表格列右鍵</StoryLink></li>
          <li><StoryLink kind="Design System/Components/ContextMenu/展示" name="檢視分頁右鍵">檢視分頁右鍵</StoryLink></li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule
          title="❌ 動作只放在右鍵裡"
          note="右鍵選單平常看不到,觸控、鍵盤、不知道有右鍵的人都找不到;同一組動作另放一個看得到的入口(列上 ⋯ 的 DropdownMenu、工具列按鈕),右鍵當捷徑。"
        />
        <TutorialRule
          title="❌ 觸發點是一顆專門開選單的鈕"
          note={<>那是 DropdownMenu:開在鈕的下方;見{' '}
            <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu 展示 → 基本</StoryLink></>}
        />
        <TutorialRule
          title="❌ 包在一般文字段落或輸入框上"
          note="會拿走瀏覽器自己的複製、貼上、拼字選單。"
        />
        <TutorialRule
          title="❌ 在選單裡放自己刻的列"
          note="項目一律用 DropdownMenu 的零件(DropdownMenuItem、CheckboxItem、Sub…),外觀、停用原因、鍵盤才會一致。"
        />
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li><strong>DropdownMenu</strong> —— 由一顆看得到的鈕打開、開在鈕下方;項目、外觀、鍵盤與本元件同一套</li>
          <li><strong>Tabs inlineAction / DataTable 動作欄</strong> —— 分頁與表格列上看得到的 ⋯ 入口,與右鍵選單放同一組動作</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
