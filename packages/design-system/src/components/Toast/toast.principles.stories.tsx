import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Toast/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>錯過通知也能照常工作時，用 Toast。一次處理多筆就合成一則，寫出總數，明細留在頁面上，例如<StoryLink kind="Design System/Components/Toast/展示" name="點擊觸發通知">匯入資料</StoryLink>。</DocText>
        <DocText>全部完成用 success，略過幾筆用 warning，整批失敗用 error。複製完成用 neutral，已排入佇列用 info。</DocText>
        <DocText>最多放一個動作，而且不按也找得到同一條路。封存後還能到「已封存」找回對話，通知裡才放<StoryLink kind="Design System/Components/Toast/設計規格" name="元件檢閱器">「復原」捷徑</StoryLink>。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>純訊息停留 4 秒，帶動作時延長到 10 秒，畫面也只留最近 3 則。核准請求可能就這樣錯過，要留在待辦清單，Toast 只提供「查看」入口。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>付款失敗要留在帳務頁提醒補繳，用 Alert。</li>
          <li>永久刪除救不回來，通知裡放「復原」沒有用。執行前先用 Dialog 等使用者回答。</li>
          <li>只有一個欄位填錯，用 FieldError 指出要改哪裡。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
