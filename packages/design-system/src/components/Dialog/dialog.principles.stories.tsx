import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Dialog/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>必須先完成或取消眼前的事，才能回到原頁時，用 Dialog。</DocText>
        <TutorialList>
          <li>資料會陸續載入或展開，保留預設高度 <code>fill</code>。捲動<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">成員清單</StoryLink>時，標題和頁尾留在原位。</li>
          <li>確認框、短表單或<StoryLink kind="Design System/Components/Dialog/展示" name="主體放清單">項目固定的清單</StoryLink>用 <code>hug</code> 貼合內容。超過可用高度時只捲動中間區域。</li>
          <li>請使用者建立或刪除資料時，<StoryLink kind="Design System/Components/Dialog/設計原則" name="頁尾按鈕配對">按鈕要說明按下去的結果</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>儲存成功用 Toast。方案即將到期、需要留在頁面上的提醒用 Alert。</li>
          <li>超過三步或需要接近全螢幕的流程，改用獨立頁面。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要對照原清單時，用 <StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">Sheet 從側邊編輯成員</StoryLink>。只需在按鈕旁調整幾項設定時，用 Popover。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

export const FooterActionRule: Story = {
  name: '頁尾按鈕配對',
  render: () => (
    <TutorialPage>
      <DocText>主要動作放最右邊，左側保留「取消」。按鈕文字寫出按下去的結果。</DocText>
      <TutorialList>
        <li><StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>用「建立」。若名稱沒填，送出後在欄位旁說明原因。</li>
        <li><StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>用紅色的「刪除」，內文寫出專案名稱和無法復原的後果。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
