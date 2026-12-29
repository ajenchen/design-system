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
          <li>打開後內容會變多或變少時，保留預設高度 <code>fill</code>，外框不會跟著跳動。例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">切換分頁</StoryLink>，或在「新增成員」選了很多人、欄位變高。</li>
          <li>寬度照內容選。切到放不下的那一頁時換寬一檔，外框會滑過去，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>切到「成員」的表格。不想換寬時，每一頁都給同一個 <code>width</code>，照最寬的那一頁。表單裡帶一張簡單的小表格，不用因此加寬。</li>
          <li>確認框、每一欄高度都固定的短表單，或<StoryLink kind="Design System/Components/Dialog/展示" name="長內容">項目固定的清單</StoryLink>用 <code>hug</code> 貼合內容。超過可用高度時只捲動中間區域。</li>
          <li>按鈕管整個對話框時放頁尾，例如<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>。能單獨關掉的那一欄也有自己的頁尾，例如<StoryLink kind="Design System/Components/Dialog/展示" name="並排編輯面板:任務類型設定">編輯任務狀態</StoryLink>。內容很短時可以不放頁尾，把按鈕接在內容下方、靠左。</li>
          <li>只管其中一頁的按鈕接在那一頁的欄位下方，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>的「一般」。改了就生效的不放按鈕，用右上角的 × 關閉，例如<StoryLink kind="Design System/Patterns/Item Anatomy" name="分享名單:角色選擇器與移除確認">分享名單</StoryLink>。</li>
          <li>有好幾個欄位或要打一大段字的表單，改過還沒儲存就按 ×、Esc 或點外面，先問要不要放棄。沒改過、按「取消」，或整個對話框只有一個短欄位時直接關閉。例如在<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>填了名稱再按 ×。</li>
          <li>頁尾右側放主要動作，左側放「取消」，按鈕寫出按下去的結果。<StoryLink kind="Design System/Components/Dialog/展示" name="表單">建立專案</StoryLink>用「建立」，<StoryLink kind="Design System/Components/Dialog/展示" name="危險操作">刪除專案</StoryLink>用紅色的「刪除」。送出鈕什麼時候停用，看 Field 的<StoryLink kind="Design System/Components/Field/展示" name="建立與更新時的表單驗證">表單驗證</StoryLink>。</li>
          <li>確認刪除也用 Dialog，寬度用 <code>sm</code>，沒有另外的確認框元件。</li>
          <li>對話框裡可以再開對話框，例如<StoryLink kind="Design System/Components/Dialog/展示" name="標頭內含分頁:專案設定">專案設定</StoryLink>的「新增成員」，DS 不限制疊幾層。每一層做完或按 Esc，都回到下面那一層。流程有好幾步時，在同一個對話框裡換步驟，不要一步開一個。</li>
          <li>開著時旁邊還有一塊要能操作，也用 Dialog，例如<StoryLink kind="Design System/Components/AppShell/展示" name="並存對話框 — 議題詳情 + 任務助理">議題詳情與任務助理並排</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>儲存成功用 Toast。方案即將到期、需要留在頁面上的提醒用 Alert。</li>
          <li>超過三步或需要接近全螢幕的流程，改用獨立頁面。</li>
          <li>整個工作區共用、會把網址貼給別人看的設定，改用整頁，子頁用 Tabs 切換。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要對照原清單時，用 <StoryLink kind="Design System/Components/Sheet/展示" name="編輯成員詳情（右側滑入）">Sheet 從側邊編輯成員</StoryLink>。只需在按鈕旁調整幾項設定時，用 Popover。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
