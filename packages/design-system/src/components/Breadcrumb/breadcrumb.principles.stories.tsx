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
          <li>圖示可標出起點。<StoryLink kind="Design System/Components/Breadcrumb/展示" name="用路徑確認目前頁面">路徑預設放在頁首</StoryLink>，最後一項就是頁名，只有上層可點擊，內容區不再放大標題。要另外放大標題，就用相同的文字，字級照<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>。按 Tab 應<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="無障礙與鍵盤">略過目前頁面</StoryLink>。</li>
          <li>超過四層時<StoryLink kind="Design System/Components/Breadcrumb/設計規格" name="元件檢閱器">收起中間層級</StoryLink>，保留能分辨位置的上層。例如多個頁面都叫「編輯角色」，就多保留「權限」。</li>
          <li>路徑一律維持一行。放不下時最上層先變窄，目前頁面最後才縮，被截斷的字滑過可看全文。</li>
          <li>路徑還在查詢時，用 Skeleton 取代整條，元件沒有載入狀態。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>只有一兩層時，頁面標題搭配返回按鈕通常就夠了。搜尋和帳號切換放在路徑外。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>同一個專案的總覽、成員和設定沒有上下層關係，切換這些並列的內容用 <StoryLink kind="Design System/Components/Tabs/設計原則" name="使用指引">Tabs</StoryLink>。</DocText>
        <DocText>跨區導覽用 Sidebar，標示結帳進度用 Steps。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
