import type { Meta, StoryObj } from '@storybook/react-vite'
import { Home } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './breadcrumb'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Breadcrumb/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="頁面有三層以上，讀者需要回到上層"
          note="從搜尋結果打開規格書，按「2026 Q2」能查看同一季的其他檔案。瀏覽器的返回鍵則會帶你回到搜尋結果。"
        >
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#" startIcon={Home}>我的雲端硬碟</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">專案</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">2026 Q2</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>產品規格書.pdf</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </TutorialRule>
        <TutorialList>
          <li>圖示可標出起點。最後一項和<StoryLink kind="Design System/Components/Breadcrumb/展示" name="用路徑確認目前頁面">頁面標題</StoryLink>同名，只有上層可點擊。按 Tab 應<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="狀態行為">略過目前頁面</StoryLink>。</li>
          <li>路徑太長時<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="長路徑收合（Ellipsis）">收起中間層級</StoryLink>，保留能分辨位置的上層。例如多個頁面都叫「編輯角色」，就多保留「權限」。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>只有一兩層時，頁面標題搭配返回按鈕通常就夠了。搜尋和帳號切換放在路徑外。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>訂單、顧客和產品沒有上下層關係，切換這些並列的內容用 <StoryLink kind="Design System/Components/Tabs/設計原則" name="使用指引">Tabs</StoryLink>。</DocText>
        <DocText>跨區導覽用 Sidebar，標示結帳進度用 Steps。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
