import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ScrollArea/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>如果捲動長清單時，面板標題和底部按鈕都應留在原位，就只讓清單捲動。讓捲動區貼齊兩端邊界，把留白放在捲動內容內，才不會提前截斷文字。</DocText>
        <TutorialList>
          <li>項目往下增加時，限制高度即可，例如<StoryLink kind="Design System/Components/ScrollArea/展示" name="側欄導覽">側欄導覽</StoryLink>。</li>
          <li>每欄要保留寬度，或文字不能換行時，才加水平捲軸，例如<StoryLink kind="Design System/Components/AppShell/展示" name="看板檢視頁">看板</StoryLink>和程式碼。</li>
          <li>寬度和高度都受限時，在<StoryLink kind="Design System/Components/ScrollArea/設計規格" name="方向行為">同一區上下左右捲動</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>同一區裡再套一層同方向的捲動區，滾輪和鍵盤會有兩個可能的目標。可用 Tabs 分頁或 Accordion 收合次要內容，保留一個捲動區。看板左右捲、每欄上下捲，方向不同就可以並存。</li>
          <li>整頁捲動交給瀏覽器，返回上一頁時才方便接著閱讀。只有目錄比固定的側欄高時，才讓目錄單獨捲動。</li>
          <li>單行標題放不下時，截斷文字並提供完整提示，比左右捲動更容易掃讀。短內容放得下時，直接顯示即可。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>表格讓 <StoryLink kind="Design System/Components/DataTable/展示" name="容器高度">DataTable 自己捲動</StoryLink>，表頭、表身和釘選欄才能保持對齊。外面再套 ScrollArea 可能產生兩組捲軸。</li>
          <li>需要逐一瀏覽所有項目時，保留可捲動的清單。只需提示還有幾項時，用 OverflowIndicator。</li>
          <li>DialogBody 與 SheetBody 已提供捲動功能，直接放入內容即可。打開<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">長內容對話框</StoryLink>，看標題和頁尾如何留在原位。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
