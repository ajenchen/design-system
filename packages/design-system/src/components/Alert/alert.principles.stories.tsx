import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert } from './alert'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Alert/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-xl' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>稍後還要處理的問題，留在受影響的內容旁。付款失敗時，讓人回到帳務頁仍看得到補繳期限。</DocText>
        <Alert variant="error" title="訂閱扣款失敗" description="請在 7 天內更新付款方式，以免工作區暫停使用。" />
        <DocText>所有頁面都受影響時，把公告<StoryLink kind="Design System/Components/Alert/展示" name="固定顯示">放在頁首下方</StoryLink>。平常用淺底，服務中斷等急事才用實心底色，每頁最多一則。</DocText>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>只有一個欄位填錯時，用 FieldError 標在欄位下方。多項問題有同一個解法時，合併成一則通知，讓人一眼找到下一步。</DocText>
        <DocText>說明超過兩三行時，通知只留摘要和動作，完整內容放進 Dialog 或獨立頁面。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>付款方式已更新，只需回報結果，用 Toast。</li>
          <li>移除最後一張信用卡前需要確認，用 Dialog 讓使用者決定是否繼續。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const VariantRule: Story = {
  name: '預警與失敗怎麼分',
  render: () => (
    <TutorialPage>
      <TutorialRule title="看問題是否已經發生" note="尚有時間預防時用 warning，操作已經失敗時用 error。兩者都會請螢幕報讀器立即朗讀。">
        <Alert variant="warning" title="儲存空間剩下 2 GB" description="清理舊檔案，以免下次上傳中斷。" />
        <Alert variant="error" title="儲存空間不足，上傳失敗" description="請先騰出 500 MB，再重新上傳。" />
      </TutorialRule>
      <TutorialList>
        <li>一般公告用 neutral，預設不加圖示。</li>
        <li>說明功能或流程用 info。</li>
        <li>需要持續顯示的成功狀態用 success，例如帳戶已通過驗證。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
