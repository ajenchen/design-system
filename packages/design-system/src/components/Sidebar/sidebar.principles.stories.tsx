// @principles-rationale: (2026-12-23 複查) 依 sidebar.spec.md，收合、選取、導覽層級與設定子頁的判斷都寫在 UsageGuidance；沒有非並排看不出來的比較，不另開規則頁。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj

// ── UsageGuidance — 何時用 / 何時不用 / 和相近元件怎麼選

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>使用者需要在收件匣、團隊和設定等頁面之間來回切換時，把主要入口放在側欄。</DocText>
        <TutorialList>
          <li>頻繁切換頁面，收合後仍<StoryLink kind="Design System/Components/Sidebar/展示" name="完整佈局">保留導覽圖示</StoryLink>。每個圖示直達一頁，滑過或聚焦時只提示名稱。</li>
          <li>收成圖示時，群組標題和整棵專案樹會隱藏，有圖示的入口都留著。按側欄開關或 Cmd/Ctrl+B 展開後再瀏覽階層。</li>
          <li>需要更大的編輯空間，收合時讓<StoryLink kind="Design System/Components/Sidebar/設計規格" name="狀態行為">整個側欄移出畫面</StoryLink>。</li>
          <li>入口還在載入時，在那一組放 3 到 5 列骨架（SidebarMenuSkeleton），不用轉圈。一組裡沒有任何入口時，連群組標題一起不顯示。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只有一兩個入口時，放在頁首就能直接切換。</li>
          <li>看完就關的詳情面板，用 Sheet。調整篩選條件，用 Popover。</li>
          <li>輸入關鍵字跳到任意頁面，用 Command。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>入口固定、而且永遠只有一層（例如收件匣、收藏），用 SidebarMenu。使用者會自己新增、以後可能再分層的清單（例如專案、資料夾），用 TreeView，現在只有一筆也一樣。<StoryLink kind="Design System/Components/Sidebar/展示" name="混合內容">兩種放在同一個側欄</StoryLink>時共用 <code>activeId</code>，底色只標示目前頁面。</li>
          <li>設定這類有子頁的頁面，主側欄只放一個入口，進去後在頁面裡用 Tabs 切換。主側欄旁再放一個側欄，DS 不定義。</li>
          <li>常從別頁直達的子頁，才放進主側欄：用「設定」當群組標題，底下每一頁各是一個入口，各有圖示、點了直接到那一頁。不要做成點開才展開的第二層。</li>
          <li>語言、主題、快捷鍵這類只影響自己、很少改的偏好，從帳號選單開啟<StoryLink kind="Design System/Components/Dialog/展示" name="個人設定">個人設定</StoryLink>。分類放在對話框左邊。</li>
          <li>在同一頁切換平行內容，用 Tabs。</li>
          <li>需要一起安排側欄、主內容和右側面板時，用 AppShell。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
