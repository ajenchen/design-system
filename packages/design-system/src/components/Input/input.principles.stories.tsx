import type { Meta, StoryObj } from '@storybook/react-vite'
import { Mail, AlertCircle } from 'lucide-react'
import { Input } from './input'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Input/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>姓名、搜尋詞和訂單編號都能在一行內填完。即使編號全是數字，也要保留開頭的零。</li>
          <li>表單欄位保持等寬。只有像<StoryLink kind="Design System/Components/Input/展示" name="檔名隨內容調整寬度">重新命名檔案</StoryLink>這類行內編輯才讓欄寬跟著文字改變。</li>
          <li><StoryLink kind="Design System/Components/Input/設計規格" name="元件總覽">清除搜尋</StoryLink>只在有內容時出現，空白時把空間留給輸入區。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>需要換行的備註用 Textarea。需要選日期時用 DatePicker。</li>
          <li>金額、數量和百分比需要計算或格式化，用 NumberInput。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>網址只貼一次、之後不用點開時用 Input。要儲存、之後會點開時用 LinkInput。</li>
          <li><StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">只顯示結果用檢視模式</StoryLink>。仍需選取和複製時用唯讀，暫時停用則說明原因。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const StartIconRule: Story = {
  name: '前置圖示與錯誤說明',
  render: () => (
    <TutorialPage>
      <TutorialRule title="✅ 用圖示辨認欄位" note="信箱即使填錯，信封仍能幫人辨認欄位。">
        <Input startIcon={Mail} type="email" defaultValue="alice@" error aria-label="電子郵件" />
      </TutorialRule>
      <TutorialRule title="❌ 別用警告圖示取代信封" note="警告圖示無法指出少了什麼。請在欄位下方說明修正方法。">
        <Input startIcon={AlertCircle} type="email" defaultValue="alice@" error aria-label="電子郵件（誤用警告圖示）" />
      </TutorialRule>
      <TutorialList>
        <li><StoryLink kind="Design System/Components/Input/展示" name="電子郵件格式錯誤">信箱少了網域</StoryLink>時，附上完整地址範例。若格式正確卻不能送出，寫出原因與下一步，例如「這個代號已有人使用，請換一個」。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
