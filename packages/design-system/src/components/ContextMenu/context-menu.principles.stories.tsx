import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ContextMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>點一下有主要用途，右鍵就能留給同一個項目的其他動作。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">檔案</StoryLink>點一下開啟，右鍵複製連結。</li>
          <li>在<StoryLink kind="Design System/Components/ContextMenu/展示" name="表格列右鍵">訂單列</StoryLink>上按右鍵，封存該筆訂單。</li>
          <li>在<StoryLink kind="Design System/Components/ContextMenu/展示" name="檢視分頁右鍵">檢視分頁</StoryLink>上按右鍵，重新命名該分頁。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>別把動作只藏在右鍵裡。很少用的進階動作也不放，留在頁面的「更多」選單或設定頁。一般文字和輸入框要保留瀏覽器的複製、貼上和拼字選單。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>在列尾或分頁上放「更多」按鈕，用 <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu</StoryLink> 開啟。兩個入口共用同一組選單項目，停用原因和鍵盤操作也會一致。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
