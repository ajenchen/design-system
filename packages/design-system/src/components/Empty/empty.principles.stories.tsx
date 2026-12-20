// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: Merged WhenToUse + WhenNotToUse + NotLoadingNotErrorRule
// into a single `UsageGuidance` story (3 sections — 何時用 / 何時不用 + 替代 / vs 近親)
// per 2026-04-26 user mandate. NextActionRule / StructureRule / CopyRule kept as
// separate principles.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { Empty } from './empty'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>查詢完成後沒有結果、第一次進入還沒建立資料，或已確認沒有檢視權限時，說清楚這一區為何空白。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>查詢還沒結束或連線中斷時，無法判斷有沒有資料。過早顯示「沒有訂單」可能讓人誤以為訂單遺失。</p>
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

export const NextActionRule: Story = {
  name: '依空白原因安排下一步',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>資料存在但被篩掉，讓人<StoryLink kind="Design System/Components/Empty/展示" name="搜尋無結果">清除搜尋條件</StoryLink>。</li>
        <li>清單還沒開始使用，讓人<StoryLink kind="Design System/Components/Empty/展示" name="空清單">建立第一筆任務</StoryLink>。</li>
        <li>缺少存取權，讓人<StoryLink kind="Design System/Components/Empty/展示" name="權限不足">聯絡專案擁有者</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const StructureRule: Story = {
  name: '哪些內容可以省略',
  render: () => (
    <TutorialPage>
      <TutorialRule title="區塊名稱已交代範圍時，一句說明就夠了" note="例如待審核清單已經有標題，無須再加一組標題和圖示。">
        <Empty description="今天的請款單都已審核完畢" />
      </TutorialRule>
      <p>第一次使用功能時，可加上圖示和標題，再提供一個主要動作。整頁找不到內容或無權檢視時，保留導覽，並提供返回或申請權限的按鈕。</p>
    </TutorialPage>
  ),
}

export const CopyRule: Story = {
  name: '說清楚資料去了哪裡',
  render: () => (
    <TutorialPage>
      <TutorialRule title="用具體去處消除疑慮" note="「沒有資料」無法區分信件被刪除、移動或尚未送達。說明封存位置，讓人知道如何找回。">
        <Empty icon={Inbox} title="收件匣已清空" description="你可以在「所有郵件」找到已封存的信件。" />
      </TutorialRule>
    </TutorialPage>
  ),
}
