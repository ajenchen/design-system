// @benchmark-cited: usage 分界與 placement 由 account-menu.spec.md「Benchmark(M8 / M22 cite)」表收斂(各家一手來源只住該表,這裡不抄);
// 本檔只投影 canonical，不新增 email、account switcher 或其他 aspirational contract。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/AccountMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>登入者從固定入口管理帳號。選單先列姓名，方便登出前核對身分。每個畫面只留一個入口。</DocText>
        <TutorialList>
          <li>以標頭為主時，品牌靠左，<StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">頭像靠右</StoryLink>。左側選單蓋住標頭時，把入口移到選單右上角，關閉後回到標頭。</li>
          <li>以側欄為主時，用<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">側欄底部的帳號列</StoryLink>，點整列都能開啟選單。</li>
          <li>換成英文介面時，用 <code>I18nProvider</code> 的 <code>account-menu</code> 字表翻譯動作，姓名在上、登出獨立一組的排法不變。整個產品一起換，看<StoryLink kind="Design System/Components/Pagination/展示" name="換成其他語言">換成其他語言</StoryLink>。</li>
          <li>預設三項一定都會出現。只接上一部分時，沒接的那項點了沒有反應，開發時也不會有警告。產品沒有其中一頁，或要加入切換帳號等新動作時，自訂選單內容，只留能用的。</li>
          <li>入口沒有停用狀態。沒有權限時，只停用選單裡的那一項。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>留言旁的頭像代表留言者。要看他的資料或聯絡他，用 ProfileCard。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>只需標示身分時用 Avatar。排序和匯出等動作跟著資料走，用 DropdownMenu。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
