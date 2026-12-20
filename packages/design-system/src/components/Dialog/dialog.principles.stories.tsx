import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Dialog/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule()

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>必須先完成或取消眼前的事，才能回到原頁時，用 Dialog。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>時，把要一起送出的欄位放在同一個對話框。</li>
          <li><StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>前，寫清楚要刪哪個專案、能否復原。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>儲存成功用 Toast。方案即將到期、需要留在頁面上的提醒用 Alert。</li>
          <li>超過三步或需要接近全螢幕的流程，改用獨立頁面或 Sheet。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>要對照原清單時，用 <StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">Sheet 從側邊編輯成員</StoryLink>。只需在按鈕旁調整幾項設定時，用 Popover。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const HeightBehaviorRule: Story = {
  name: '高度行為選擇',
  render: () => (
    <TutorialPage>
      <p>先想想打開後內容還會不會變高。</p>
      <TutorialRule
        title="資料會陸續載入或展開，保留預設高度"
        note={<>用預設的 <code>fill</code> 固定外框。捲動<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">成員列表</StoryLink>時，標題和頁尾留在原位。</>}
      />
      <TutorialRule
        title="內容固定，讓外框貼合內容"
        note={<>確認框、短表單或<StoryLink kind="Design System/Components/Dialog/展示" name="主體放清單">項目固定的清單</StoryLink>用 <code>hug</code>。超過視窗可用高度時，仍能捲動中間的內容。</>}
      />
    </TutorialPage>
  ),
}

export const FooterActionRule: Story = {
  name: '頁尾按鈕配對',
  render: () => (
    <TutorialPage>
      <p>主要動作放最右邊，左側保留「取消」。按鈕文字寫出按下去的結果。</p>
      <TutorialList>
        <li><StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>用「建立」。若名稱沒填，送出後在欄位旁說明原因。</li>
        <li><StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>用紅色的「刪除」，內文寫出專案名稱和無法復原的後果。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
