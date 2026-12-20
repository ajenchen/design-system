// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: 使用指引固定三段(何時用 / 何時不用 / 和相近元件怎麼選,2026-10-20 T4);
// ContentTypeChoice(SidebarMenu vs TreeView 是元件內部的選擇,不屬「和相近元件怎麼選」)/
// GroupHeaderRules / SettingsScenario / IconModeRules / ActiveState 全保留。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Inbox, Users, Settings, Folder, FileText, FileCode,
} from 'lucide-react'
import {
  SidebarProvider,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from './sidebar'
import { MAIN_NAV } from '@/design-system/stories-helpers/data/sidebar-nav'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/設計原則',
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj

// ── Shared UI ─────────────────────────────────────────────────────────────

// 規則外框(標題 / 說明 / 規則之間的間距)= 共用教學頁元件;Do / Don't 一律是一則規則,✅ / ❌ 寫在規則標題
// (2026-10-20 T5:原本本頁自畫圓形 ✓ / ✕ 標記 + 小標的 DoDont 框與 Desc 說明元件,是第二套教學框)
const TutorialRule = createTutorialRule()

const MiniSidebar = ({
  children,
  activeId,
  onActiveChange,
}: {
  children: React.ReactNode
  activeId?: string
  onActiveChange?: (id: string) => void
}) => (
  <div
    className="relative w-[260px] border border-divider rounded-md overflow-hidden bg-surface"
  >
    <SidebarProvider
      activeId={onActiveChange ? activeId : undefined}
      defaultActiveId={onActiveChange ? undefined : activeId}
      onActiveChange={onActiveChange}
      style={{ minHeight: 'auto' }}
    >
      <div className="flex flex-col w-full">{children}</div>
    </SidebarProvider>
  </div>
)

const renderMainNav = () => (
  <SidebarMenu>
    {MAIN_NAV.map((item) => (
      <SidebarMenuItem key={item.id}>
        <SidebarMenuButton id={item.id} startIcon={item.icon}>
          {item.label}
        </SidebarMenuButton>
      </SidebarMenuItem>
    ))}
  </SidebarMenu>
)

// ═══════════════════════════════════════════════════════════════════════════

// ── UsageGuidance — 何時用 / 何時不用 / 和相近元件怎麼選

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>使用者需要在收件匣、團隊和設定等頁面之間來回切換時，把主要入口放在側欄。</p>
        <TutorialList>
          <li>頻繁切換頁面，收合後仍<StoryLink kind="Design System/Components/Sidebar/展示" name="完整佈局">保留導覽圖示</StoryLink>。</li>
          <li>需要更大的編輯空間，收合時讓<StoryLink kind="Design System/Components/Sidebar/展示" name="抽屜收合（離畫面外）">整個側欄移出畫面</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>只有一兩個入口時，放在頁首就能直接切換。</li>
          <li>只在調整篩選條件時才需要的面板，用 Sheet。</li>
          <li>輸入關鍵字跳到任意頁面，用 Command。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>在同一頁切換平行內容，用 Tabs。</li>
          <li>在側欄瀏覽專案或資料夾，見<StoryLink kind="Design System/Components/Sidebar/設計原則" name="SidebarMenu vs TreeView 的選擇">固定導覽與專案樹的選擇</StoryLink>。</li>
          <li>需要一起安排側欄、主內容和右側面板時，用 AppShell。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ContentTypeChoice: Story = {
  name: 'SidebarMenu vs TreeView 的選擇',
  render: () => {
    const [activeId, setActiveId] = React.useState('inbox')
    const inMenu = MAIN_NAV.some((item) => item.id === activeId)
    return (
      <TutorialPage>
        <TutorialRule
          title="固定的單層入口用 SidebarMenu，其餘用 TreeView"
          note="上方的 Inbox 等入口事先就能列出。下方的 Projects 可由使用者新增，即使起初只有一個專案，也要能容納日後新增的子資料夾。"
        >
          <MiniSidebar activeId={activeId} onActiveChange={setActiveId}>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>{renderMainNav()}</SidebarGroupContent>
              </SidebarGroup>
              <SidebarGroup>
                <SidebarGroupLabel>Projects</SidebarGroupLabel>
                <SidebarGroupContent>
                  <TreeView
                    aria-label="Projects"
                    defaultExpandedIds={['web']}
                    selectedIds={new Set(inMenu ? [] : [activeId])}
                    onSelectedChange={(ids) => {
                      const [id] = ids
                      if (id) setActiveId(id)
                    }}
                  >
                    <TreeItem id="web" icon={Folder} label="Web App">
                      <TreeItem id="fe" icon={Folder} label="frontend" />
                      <TreeItem id="be" icon={FileCode} label="backend" />
                    </TreeItem>
                    <TreeItem id="mobile" icon={Folder} label="Mobile App" />
                  </TreeView>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </MiniSidebar>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

// ═══════════════════════════════════════════════════════════════════════════

export const GroupHeaderRules: Story = {
  name: '群組 / 標籤使用原則',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="標籤跟著項目，分隔線留在群組之間"
        note="把標籤放在所屬群組裡，緊接第一個項目。相鄰的 SidebarGroup 之間已有分隔線，無須再加間距或分隔線。"
      >
        <MiniSidebar>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem><SidebarMenuButton id="inbox" startIcon={Inbox}>Inbox</SidebarMenuButton></SidebarMenuItem>
                  <SidebarMenuItem><SidebarMenuButton id="team" startIcon={Users}>Team</SidebarMenuButton></SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Settings</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton id="general" startIcon={Settings}>General</SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton id="billing" startIcon={FileText}>Billing</SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </MiniSidebar>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════

export const SettingsScenario: Story = {
  name: '設定類有子頁的頁面',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先把子頁放在設定頁內"
        note={<>主側欄只留 Settings。進入設定後，用 Tabs 或<StoryLink kind="Design System/Components/Sidebar/展示" name="頁內子頁選單">頁內子頁選單</StoryLink>切換一般設定、團隊與帳務。</>}
      />

      <TutorialRule
        title="經常從別頁直達的子頁才放進主側欄"
        note="若三個子頁都需要一鍵抵達，就讓 Settings 成為群組標籤。General、Team 和 Billing 各自通往一頁。"
      >
        {/* 導覽項必帶穩定 id(sidebar.spec.md「Single selection › SidebarMenuButton 不傳 `id`」)—
            id 進 SidebarProvider 單一 activeId selection 模型,漏 id = 啞 item 無法 active。 */}
        <MiniSidebar activeId="settings-general">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem><SidebarMenuButton id="inbox" startIcon={Inbox}>Inbox</SidebarMenuButton></SidebarMenuItem>
                  <SidebarMenuItem><SidebarMenuButton id="projects" startIcon={Folder}>Projects</SidebarMenuButton></SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Settings</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem><SidebarMenuButton id="settings-general" startIcon={Settings}>General</SidebarMenuButton></SidebarMenuItem>
                  <SidebarMenuItem><SidebarMenuButton id="settings-team" startIcon={Users}>Team</SidebarMenuButton></SidebarMenuItem>
                  <SidebarMenuItem><SidebarMenuButton id="settings-billing" startIcon={FileText}>Billing</SidebarMenuButton></SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </MiniSidebar>
      </TutorialRule>

      <TutorialRule
        title="個人偏好從帳號選單開啟"
        note="語言、主題和快捷鍵等個人偏好很少變動，放進帳號選單即可。"
      />
    </TutorialPage>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════

export const IconModeRules: Story = {
  name: '圖示模式的 4 條鐵律',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="每個導覽圖示都能直接前往一頁"
        note="收合後只剩圖示。每個入口都要有圖示，點一下就到目的地。"
      />
      <TutorialRule
        title="分組標題用 SidebarGroupLabel"
        note="圖示模式會隱藏標題，保留群組內的導覽項目。"
      />
      <TutorialRule
        title="收合時隱藏整棵專案樹"
        note="單排圖示無法表達階層。要瀏覽專案時，用側欄開關或 Cmd/Ctrl+B 重新展開。"
      />
      <TutorialRule
        title="提示只顯示入口名稱"
        note="滑過圖示或用鍵盤聚焦時，讓使用者確認目的地。避免滑過就彈出多層選單。"
      />
    </TutorialPage>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════

export const ActiveState: Story = {
  name: '啟用狀態跨群組單一',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="主導覽和專案樹共用一個目前位置"
        note={<>在<StoryLink kind="Design System/Components/Sidebar/展示" name="混合內容">混合內容</StoryLink>中，從專案切到 Inbox，專案的選取底色就會消失。SidebarMenu 會自動同步各群組，TreeView 則要用同一個 <code>activeId</code> 設定選取項目。</>}
        />
    </TutorialPage>
  ),
}


