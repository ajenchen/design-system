// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @overlay-open-skip: 2026-12-11 BL-026 —— 本檔為設計原則頁,唯一的浮層是「長路徑中段折疊」⋯ 打開的 DropdownMenu(三個一般選單項,沒有自己的版面);
// 規則教的是麵包屑本身「首尾保留、中段折疊」,看的是關著的那一列。選單打開的樣子 = DropdownMenu 本身,由 dropdown-menu.stories.tsx 的 test-only「開啟狀態」(defaultOpen)拍;
// 麵包屑 ⋯ 真的打得開由 breadcrumb.stories.tsx 的 test-only「整合 Router Link — 自動摺疊保留導航」play 點開驗證(斷言完按 Esc 關回)。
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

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
                <BreadcrumbLink href="#">我的雲端硬碟</BreadcrumbLink>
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
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>只有一兩層時，頁面標題搭配返回按鈕通常就夠了。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="並列的內容用 Tabs"
          note="訂單、顧客和產品可以互相切換，彼此沒有上下層關係。"
        >
          <Tabs defaultValue="products">
            <TabsList>
              <TabsTrigger value="orders">訂單</TabsTrigger>
              <TabsTrigger value="customers">顧客</TabsTrigger>
              <TabsTrigger value="products">產品</TabsTrigger>
            </TabsList>
            <TabsContent value="orders" className="text-body text-fg-muted">待出貨 18 筆，退貨 2 筆。</TabsContent>
            <TabsContent value="customers" className="text-body text-fg-muted">本週新增 35 位顧客。</TabsContent>
            <TabsContent value="products" className="text-body text-fg-muted">已上架 48 件產品，3 件缺貨。</TabsContent>
          </Tabs>
        </TutorialRule>
        <TutorialList>
          <li>跨區導覽用 Sidebar，標示結帳進度用 Steps。</li>
          <li>同一路徑層級太多，<StoryLink kind="Design System/Components/Breadcrumb/設計原則" name="長路徑中段折疊（保首尾）">收起中間幾層</StoryLink>，保留回到上層的入口。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const LastItemRule: Story = {
  name: '最後一項是位置標示，不是連結',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="最後一項和頁面標題同名"
        note="在「元件庫」頁面，只有「專案」和「設計系統」能帶人回到上層。末項用純文字，避免連回本頁。"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">專案</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">設計系統</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>元件庫</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 長路徑 ────────────────────────────────────────────────────────────────

export const LongPathRule: Story = {
  name: '長路徑中段折疊（保首尾）',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="保留能分辨位置的上層名稱"
        note="多個頁面都叫「編輯角色」時，保留「權限」能說明正在修改哪裡。其餘上層仍可從省略選單前往。"
        >
          <Breadcrumb>
            <BreadcrumbList
              itemsAfterCollapse={2}
              items={[
                { label: '組織', href: '#' },
                { label: '產品團隊', href: '#' },
                { label: '成員管理', href: '#' },
                { label: '權限', href: '#' },
                { label: '編輯角色' },
              ]}
            />
          </Breadcrumb>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 職責範圍 ──────────────────────────────────────────────────────────────

export const ScopeRule: Story = {
  name: '只放階層指示，不塞功能',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="圖示協助辨認起點，路徑只列頁面"
        note="首頁圖示可以幫讀者快速找到起點。搜尋與帳號切換會打斷逐層閱讀，應放在路徑之外。"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#" startIcon={Home}>首頁</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">設定</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>帳號</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </TutorialRule>
    </TutorialPage>
  ),
}
