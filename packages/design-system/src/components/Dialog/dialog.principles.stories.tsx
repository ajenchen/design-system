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
          <li>打開後內容會變多或變少時，保留預設高度 <code>fill</code>，外框不會跟著跳動。例如<StoryLink kind="Design System/Components/Dialog/展示" name="開著換寬度:新增事件或任務">切換事件與任務</StoryLink>。</li>
          <li>確認框、短表單或<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">項目固定的清單</StoryLink>用 <code>hug</code> 貼合內容。超過可用高度時只捲動中間區域。</li>
          <li>頁尾右側放主要動作，左側放「取消」，按鈕寫出按下去的結果。<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>用「建立」，<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>用紅色的「刪除」。送出鈕什麼時候停用，看 Field 的<StoryLink kind="Design System/Components/Field/展示" name="建立與更新時的表單驗證">表單驗證</StoryLink>。</li>
          <li>做完就該關閉的事才放頁尾，例如<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>。設定分成好幾頁、改完一頁還會接著改下一頁的，不放頁尾，用右上角的 × 關閉，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>：要按才存的那一頁，把「儲存」和「還原」放在欄位下方；改了就生效的那一頁不放按鈕。</li>
          <li>確認刪除也用 Dialog，寬度用 <code>sm</code>，沒有另外的確認框元件。</li>
          <li>開著時旁邊還有一塊要能操作，也用 Dialog，例如<StoryLink kind="Design System/Components/AppShell/展示" name="並存對話框 — 議題詳情 + 任務助理">議題詳情與任務助理並排</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>儲存成功用 Toast。方案即將到期、需要留在頁面上的提醒用 Alert。</li>
          <li>超過三步或需要接近全螢幕的流程，改用獨立頁面。</li>
          <li>整個工作區共用、會把網址貼給別人看的設定，改用整頁，例如<StoryLink kind="Design System/Components/Sidebar/展示" name="頁內子頁選單">工作區設定</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要對照原清單時，用 <StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">Sheet 從側邊編輯成員</StoryLink>。只需在按鈕旁調整幾項設定時，用 Popover。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
