import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { Empty } from './empty'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Empty/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>確認沒有可顯示的內容後，說明原因，提供下一步。</DocText>
        <TutorialList>
          <li>查無結果，讓人<StoryLink kind="Design System/Components/Empty/展示" name="搜尋無結果">清除搜尋條件</StoryLink>。</li>
          <li>清單尚未使用，讓人<StoryLink kind="Design System/Components/Empty/展示" name="空清單">建立第一筆任務</StoryLink>。</li>
          <li>缺少存取權，讓人<StoryLink kind="Design System/Components/Empty/展示" name="權限不足">聯絡專案擁有者</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>查詢還沒結束或連線中斷時，無法判斷有沒有資料。過早顯示「沒有訂單」可能讓人誤以為訂單遺失。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>資料載入中，版面已知用 Skeleton，只需表示等待用 CircularProgress。</li>
          <li>查詢失敗用 Alert，說明原因和重試方式。</li>
          <li>下拉選單找不到選項，用選單內的訊息列。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const StructureRule: Story = {
  name: '何時需要補充說明',
  render: () => (
    <TutorialPage>
      <TutorialRule title="區塊名稱已交代範圍時，一句說明就夠了" note="例如待審核清單已經有標題，無須再加一組標題和圖示。">
        <Empty description="今天的請款單都已審核完畢" />
      </TutorialRule>
      <TutorialRule title="資料移到別處時，說明如何找回" note="只說「沒有資料」容易讓人以為郵件已刪除。保留導覽，讓人能前往封存位置。">
        <Empty icon={Inbox} title="收件匣已清空" description="你可以在「所有郵件」找到已封存的信件。" />
      </TutorialRule>
    </TutorialPage>
  ),
}
