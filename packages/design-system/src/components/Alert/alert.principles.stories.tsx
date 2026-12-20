// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert } from './alert'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>使用者可以繼續工作，但稍後還得回來處理問題時，把通知留在相關內容旁。付款失敗時，讓人回到帳務頁仍看得到補繳期限。</p>
        <Alert variant="error" title="訂閱扣款失敗" description="請在 7 天內更新付款方式，以免工作區暫停使用。" />
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>只有一個欄位填錯時，用 FieldError 標在欄位下方。多項問題有同一個解法時，合併成一則通知，讓人一眼找到下一步。</p>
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
  name: '變體選擇',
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

export const PlacementRule: Story = {
  name: '通知要放在哪裡',
  render: () => (
    <TutorialPage>
      <TutorialRule title="只影響一個區塊，就放在該區塊內" note="用 inline 讓人看出哪些資料會受影響。">
        <Alert variant="info" title="封存後，只有管理員能還原專案" />
      </TutorialRule>
      <p>各頁都受影響時，用 fixed 把公告放在<StoryLink kind="Design System/Components/Alert/展示" name="固定顯示">頁首下方</StoryLink>。全站共用的頁首能讓人切換頁面後仍看見公告。</p>
    </TutorialPage>
  ),
}

export const AppearanceRule: Story = {
  name: '何時需要實心底色',
  render: () => (
    <TutorialPage>
      <TutorialRule title="實心底色留給最急的一件事" note="一般提醒用淺底。全站服務中斷等需要立即注意的狀態才用實心底色，每頁最多一則。">
        <Alert variant="error" appearance="solid" title="檔案服務中斷" description="目前無法上傳或下載檔案，請保留本機副本。" />
      </TutorialRule>
    </TutorialPage>
  ),
}
