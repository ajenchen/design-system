import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/FileViewer/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── UsageGuidance — 何時用 / 何時不用 / vs 近親元件 ──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li><StoryLink kind="Design System/Components/FileViewer/展示" name="放大單張封面">放大細節</StoryLink>時，深色背景讓淺色圖片的邊緣清楚可見。</li>
          <li>先收起資訊面板，把空間留給圖片。要<StoryLink kind="Design System/Components/FileViewer/展示" name="核對工單附件與回報人">核對回報人</StoryLink>時，按 I 或點資訊按鈕。</li>
          <li>從<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">配圖清單</StoryLink>開啟第二張，按 I 顯示資訊，再點另一張縮圖。檔名和大小會在原面板更新。按 Esc 回到清單。</li>
          <li>逐張看過就好時，不放縮圖列，讓人按方向鍵換檔。需要比對或跳著看時，加上<StoryLink kind="Design System/Components/FileViewer/展示" name="從清單開啟指定配圖">縮圖列</StoryLink>（<code>showFilmstrip</code>）。其他按鍵見<StoryLink kind="Design System/Components/FileViewer/設計規格" name="狀態行為">快捷鍵與按鈕</StoryLink>。</li>
          <li>負責整理附件的人可以<StoryLink kind="Design System/Components/FileViewer/展示" name="核對工單附件與回報人">改說明</StoryLink>，移開焦點就會存。只給人查看時設成唯讀，文字仍能選取、複製。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>裁切或標註會改變原圖，請另開編輯器。檢視器只能修改檔案說明。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>只需查看檔名和大小時，用 FileItem。</li>
          <li>需要填寫表單或<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">確認刪除</StoryLink>時，用 Dialog。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
