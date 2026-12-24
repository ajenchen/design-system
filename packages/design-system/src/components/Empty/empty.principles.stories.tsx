import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Empty/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>確認沒有可顯示的內容後，說明原因，提供下一步。</DocText>
        <TutorialList>
          <li>查無結果時，寫出搜尋詞，讓人<StoryLink kind="Design System/Components/Empty/展示" name="搜尋無結果">清除搜尋條件</StoryLink>。</li>
          <li>清單從來沒有資料時，說明第一步，讓人<StoryLink kind="Design System/Components/Empty/展示" name="空清單">建立第一筆任務</StoryLink>。</li>
          <li>缺少存取權時，讓人<StoryLink kind="Design System/Components/Empty/展示" name="權限不足">聯絡專案擁有者</StoryLink>。</li>
          <li>整頁不存在、沒有權限或載入失敗時，放在主內容區，提供回首頁、申請權限或重新載入的按鈕，見<StoryLink kind="Design System/Components/AppShell/展示" name="整頁打不開 — 已刪除、沒有權限或載入失敗">整頁打不開的三種情況</StoryLink>。</li>
          <li>資料移到別處時，寫出去哪裡找，例如「你可以在『所有郵件』找到已封存的信件」。</li>
          <li>區塊已經有標題時，只寫一句說明，例如「今天的請款單都已審核完畢」。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>查詢還沒結束或連線中斷時，無法判斷有沒有資料。過早顯示「沒有訂單」可能讓人誤以為訂單遺失。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>資料載入中，版面已知用 Skeleton，只需表示等待用 CircularProgress。</li>
          <li>頁面裡的一區查詢失敗用 Alert，說明原因和重試方式；整頁都載入不出來才用 Empty。</li>
          <li>下拉選單找不到選項，用選單內的訊息列。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
