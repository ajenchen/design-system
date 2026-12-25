import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/FileItem/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>一列代表一個檔案，先看讀者靠什麼辨認。</DocText>
        <TutorialList>
          <li>看檔名和進度就能核對報表，用<StoryLink kind="Design System/Components/FileItem/展示" name="緊湊樣式">緊湊樣式</StoryLink>，失敗時再說明原因。</li>
          <li>照片要靠縮圖區分，用<StoryLink kind="Design System/Components/FileItem/展示" name="豐富樣式">豐富樣式</StoryLink>。</li>
          <li>同一份<StoryLink kind="Design System/Components/FileItem/展示" name="已上傳">工單附件</StoryLink>若兩種都需要，把圖片與文件分組，組內維持相同列高。</li>
          <li>使用者會回來核對整批結果時，用<StoryLink kind="Design System/Components/FileItem/展示" name="上傳管理器">上傳管理器</StoryLink>，完成的列保留勾號和完整進度條。檔案存進表單或工單後，就拿掉勾號和進度條。</li>
          <li>取消和移除一直留在列尾，選錯檔案時不必等到傳完。<StoryLink kind="Design System/Components/FileItem/設計規格" name="狀態行為">下載和重試</StoryLink>可以等指標移入或鍵盤聚焦，再取代勾號和叉號。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>要找照片時，用縮圖總覽或 Carousel。要展開資料夾層級時，用 TreeView。只需要一個檔名連結時，用一般連結。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>用 FileUpload 接收新檔案，用 FileItem 列出結果。若需要預覽，點擊檔案列後再開啟 FileViewer。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
