import * as React from 'react'
import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayoutDashboard, Inbox, Folder, Hash, Plus } from 'lucide-react'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import {
  SidebarProvider,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  Sidebar,
} from './sidebar'
import { ItemAvatar } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { DocPre, DocTable, DocText, SpecLabel, Td, Th, TkVal, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { MAIN_NAV, navLabel } from '@/design-system/stories-helpers/data/sidebar-nav'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj

// ── Shared UI ─────────────────────────────────────────────────────────────
// 小標、說明、標籤、色塊一律用共用版(anatomy-utils / tutorial-page;2026-10-21 A4 甲;SB-a4)。

/** 收藏至少三項才做成可收合(sidebar.spec.md「何時用」:只有 1–2 項的群組不收合) */
const FAVORITES = [
  { id: 'weekly-notes', label: '週會紀錄' },
  { id: 'release-checklist', label: '版本發布檢查表' },
  { id: 'support-faq', label: '客服常見問題' },
]

/** 縮小的 demo sidebar preview (inside padded story)。`withGroups`:多畫兩個帶標題的群組(列尾 + 與收合箭頭),尺寸對照表用 */
const SidebarPreview = ({
  size = 'md',
  activeId,
  onActiveChange,
  width = 240,
  withGroups = false,
}: {
  size?: 'sm' | 'md' | 'lg'
  activeId?: string
  onActiveChange?: (id: string) => void
  width?: number
  withGroups?: boolean
}) => {
  const [projects, setProjects] = React.useState(['結帳流程改版', '對帳批次'])
  return (
    <div
      className="relative border border-divider rounded-md overflow-hidden bg-surface"
      style={{ width }}
    >
      <SidebarProvider
        size={size}
        activeId={activeId}
        defaultActiveId={MAIN_NAV[0].id}
        onActiveChange={onActiveChange}
        style={{ minHeight: 'auto' }}
      >
        <div className="flex flex-col w-full">
          <SidebarHeader>
            {/* Chrome header canonical:raw <Avatar size={24}> per header-canonical.spec.md「4.5 Chrome header avatar SSOT」 */}
            <div className="flex items-center gap-2 min-w-0">
              <Avatar size={24} shape="square" color="blue" solid alt="Acme Inc" />
              <span className="text-body-lg font-medium truncate">Acme Inc</span>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {MAIN_NAV.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton id={item.id} startIcon={item.icon}>
                        {item.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            {withGroups && (
              <>
                <SidebarGroup>
                  <SidebarGroupLabel>所有專案</SidebarGroupLabel>
                  <SidebarGroupAction
                    icon={Plus}
                    aria-label="建立專案"
                    onClick={() => setProjects((list) => (list.length < 3 ? [...list, '支付失敗通知'] : list))}
                  />
                  <SidebarGroupContent>
                    <TreeView aria-label="所有專案">
                      {projects.map((label) => <TreeItem key={label} id={`project-${label}`} icon={Folder} label={label} />)}
                    </TreeView>
                  </SidebarGroupContent>
                </SidebarGroup>
                <SidebarGroup collapsible value="favorites">
                  <SidebarGroupLabel>收藏</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {FAVORITES.map((favorite) => (
                        <SidebarMenuItem key={favorite.id}>
                          <SidebarMenuButton id={favorite.id} startIcon={Folder}>{favorite.label}</SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </>
            )}
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <button type="button">
                    <ItemAvatar src={demoPersonPhoto('Alan Chen', 48)} alt="Alan Chen" color="blue" />
                    <span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">Alan Chen</span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </div>
      </SidebarProvider>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. 元件總覽
// ═══════════════════════════════════════════════════════════════════════════

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="側欄結構" description="頁首固定高度，頁尾依內容決定高度。中間的 SidebarContent 可捲動，分組放入單層導覽或專案樹。">
        <div className="flex gap-8 items-start max-md:flex-wrap">
          <ExampleGroup>
            <SpecLabel>展開狀態</SpecLabel>
            <SidebarPreview />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel>結構樹</SpecLabel>
            <DocPre>{`SidebarProvider
  Sidebar
    SidebarHeader          ← h-[var(--chrome-header-height)]
    SidebarContent         ← flex-1 + ScrollArea 捲動
      SidebarGroup         ← py-2 + ::before divider
        SidebarGroupLabel  ← item-layout row (header mode)
        SidebarGroupAction ← 渲染進 Label 的列尾槽(ItemSuffix)
        SidebarGroupContent
          SidebarMenu        ← flex-col, no gap
            SidebarMenuItem
              SidebarMenuButton  ← item-layout row
    SidebarFooter          ← shrink-0 py-2 border-t (高度由內容決定)
  SidebarTrigger           ← 放主內容 header`}</DocPre>
          </ExampleGroup>
        </div>
      </ExampleSection>

      {/* Primary exports table */}
      <ExampleSection title="組成元件">
        <DocTable>
          <thead>
            <tr>
              <Th>元件</Th>
              <Th>類別</Th>
              <Th>尺寸</Th>
              <Th>作用</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td mono>SidebarProvider</Td>
              <Td>Provider</Td>
              <Td mono>size (propagates)</Td>
              <Td>全域 context：open 狀態、size、cookie、Cmd+B</Td>
            </tr>
            <tr>
              <Td mono>Sidebar</Td>
              <Td>Container</Td>
              <Td>—</Td>
              <Td>主容器,collapsible = offcanvas / icon / none</Td>
            </tr>
            <tr>
              <Td mono>SidebarHeader</Td>
              <Td>Chrome slot</Td>
              <Td>—</Td>
              <Td>固定高度槽位(<code>--chrome-header-height</code>)</Td>
            </tr>
            <tr>
              <Td mono>SidebarFooter</Td>
              <Td>Container</Td>
              <Td>—</Td>
              <Td>靠底 menu group 容器(shrink-0 + border-t),高度由內容決定</Td>
            </tr>
            <tr>
              <Td mono>SidebarContent</Td>
              <Td>Container</Td>
              <Td>—</Td>
              <Td>捲動容器,無 padding(由 group 處理)</Td>
            </tr>
            <tr>
              <Td mono>SidebarGroup</Td>
              <Td>Container</Td>
              <Td>—</Td>
              <Td>py-2 + [&+&]:::before 自動分隔線</Td>
            </tr>
            <tr>
              <Td mono>SidebarGroupLabel</Td>
              <Td>Row (header)</Td>
              <Td mono>sm / md / lg</Td>
              <Td>群組標題,對齊 MenuItem header</Td>
            </tr>
            <tr>
              <Td mono>SidebarMenuButton</Td>
              <Td>Row (interactive)</Td>
              <Td mono>sm / md / lg</Td>
              <Td>主 menu item,item-layout + hover/active</Td>
            </tr>
            <tr>
              <Td mono>SidebarMenuBadge</Td>
              <Td>Row suffix</Td>
              <Td>—</Td>
              <Td>wrap 專案 <code>Badge</code> 元件,絕對定位</Td>
            </tr>
            <tr>
              <Td mono>SidebarMenuSkeleton</Td>
              <Td>Loading</Td>
              <Td mono>sm / md / lg</Td>
              <Td>跟 MenuButton 同 row height 的 loading 狀態</Td>
            </tr>
            <tr>
              <Td mono>SidebarTrigger</Td>
              <Td>Control</Td>
              <Td>—</Td>
              <Td>切換收合的 Button(text + iconOnly)</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. 元件檢閱器
// ═══════════════════════════════════════════════════════════════════════════

interface InspectorArgs {
  size: 'sm' | 'md' | 'lg'
  /** 主導覽的 id(選項從 MAIN_NAV 讀,不另寫一份) */
  activeId: (typeof MAIN_NAV)[number]['id']
  width: number
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '點選頁面，核對控制面板中的目前位置。再調整列高與側欄寬度，比較文字排列。',
      },
    },
  },
  args: {
    size: 'md',
    activeId: MAIN_NAV[0].id,
    width: 240,
  },
  argTypes: {
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: '一起調整導覽列與群組標題的尺寸。',
    },
    activeId: {
      control: 'radio',
      options: MAIN_NAV.map((item) => item.id),
      description: '目前頁面的識別值。',
    },
    width: {
      control: { type: 'range', min: 240, max: 360, step: 8 },
      description: '展開寬度，預設與最小值皆為 240px。',
    },
  },
  render: function SidebarInspector(args) {
    const { size, activeId, width } = args as InspectorArgs
    const [, updateArgs] = useArgs<{ activeId: string }>()
    return <SidebarPreview size={size} activeId={activeId} width={width} onActiveChange={(id) => updateArgs({ activeId: id })} />
  },
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. Size 對照
// ═══════════════════════════════════════════════════════════════════════════

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="Row size 變體"
        description={<>
          SidebarMenuButton 和 SidebarGroupLabel 共用 item-layout 公式,sm/md/lg 三種尺寸跟 TreeView / MenuItem 完全對齊;標題列列尾的 + (SidebarGroupAction)與收合箭頭住同一個列尾槽(ItemSuffix,h-[1lh]),圖示中線對齊標題文字。
          <code>SidebarProvider</code> 的 size prop 會自動 propagate 到所有 row 元件,不用每個 button 各自傳。
        </>}
      >
        <div className="flex gap-6 items-start flex-wrap">
          {(['sm', 'md', 'lg'] as const).map((s) => (
            <ExampleGroup key={s}>
              <SpecLabel>size = &quot;{s}&quot;</SpecLabel>
              <SidebarPreview size={s} withGroups />
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="Token 公式">
          <DocTable>
            <thead>
              <tr>
                <Th>Property</Th>
                <Th>sm</Th>
                <Th>md</Th>
                <Th>lg</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>Row height (field-height)</Td>
                <Td mono>--field-height-sm</Td>
                <Td mono>--field-height-md</Td>
                <Td mono>--field-height-lg</Td>
              </tr>
              <tr>
                <Td>Horizontal padding</Td>
                <Td mono>var(--layout-space-loose)</Td>
                <Td mono>var(--layout-space-loose)</Td>
                <Td mono>var(--layout-space-loose)</Td>
              </tr>
              <tr>
                <Td>Vertical padding formula</Td>
                <Td mono>calc((sm-1lh)/2)</Td>
                <Td mono>calc((md-1lh)/2)</Td>
                <Td mono>calc((lg-1lh)/2)</Td>
              </tr>
              <tr>
                <Td>Text</Td>
                <Td mono>text-body (14px)</Td>
                <Td mono>text-body (14px)</Td>
                <Td mono>text-body-lg (16px)</Td>
              </tr>
              <tr>
                <Td>Icon</Td>
                <Td mono>size-4 (16px)</Td>
                <Td mono>size-4 (16px)</Td>
                <Td mono>size-5 (20px)</Td>
              </tr>
              <tr>
                <Td>Font weight</Td>
                <Td mono>font-medium</Td>
                <Td mono>font-medium</Td>
                <Td mono>font-medium</Td>
              </tr>
            </tbody>
          </DocTable>
          <DocText>
            各 token 在標準 / 寬鬆密度的實際值見 <StoryLink kind="Design System/Tokens/UiSize" name="總覽">UiSize 設計變數</StoryLink>。
          </DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. 色彩 / 狀態對照
// ═══════════════════════════════════════════════════════════════════════════

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="SidebarMenuButton 狀態" description="跟 TreeItem / MenuItem 共用同一組 semantic token。Default → hover → selected 的色彩都一致。">
        <DocTable aria-label="SidebarMenuButton 狀態色彩表">
          <thead>
            <tr>
              <Th>State</Th>
              <Th>Background</Th>
              <Th>Foreground (text + icon)</Th>
              <Th>Font weight</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td>default</Td>
              <Td><TokenCell token="transparent" /></Td>
              <Td><TokenCell token="--fg-secondary" display="text-fg-secondary (neutral-8)" /></Td>
              <Td mono>500</Td>
            </tr>
            <tr>
              <Td>hover</Td>
              <Td><TokenCell token="--neutral-hover" display="bg-neutral-hover" /></Td>
              <Td><TokenCell token="--foreground" display="text-foreground (neutral-9)" /></Td>
              <Td mono>500</Td>
            </tr>
            <tr>
              <Td>selected (<code>data-active</code>)</Td>
              <Td><TokenCell token="--neutral-selected" display="bg-neutral-selected" /></Td>
              <Td><TokenCell token="--foreground" display="text-foreground" /></Td>
              <Td mono>500 (不加重)</Td>
            </tr>
            <tr>
              <Td>disabled</Td>
              <Td><TokenCell token="transparent" /></Td>
              <Td><TokenCell token="--fg-disabled" display="text-fg-disabled" /></Td>
              <Td mono>500</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="SidebarGroupLabel">
        <DocTable aria-label="SidebarGroupLabel 色彩表">
          <thead>
            <tr>
              <Th>Property</Th>
              <Th>Value</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td>Background</Td>
              <Td>transparent(無 hover / active)</Td>
            </tr>
            <tr>
              <Td>Foreground</Td>
              <Td><TokenCell token="--fg-muted" display="text-fg-muted" /></Td>
            </tr>
            <tr>
              <Td>Font weight</Td>
              <Td mono>font-medium (500)</Td>
            </tr>
            <tr>
              <Td>Interactive</Td>
              <Td mono>pointer-events-none</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. 狀態行為 — Collapse modes / 放不下時(AppShell 的 Menu)/ Active restoration
// ═══════════════════════════════════════════════════════════════════════════

/** 狀態行為的靜態格:真的 SidebarProvider + Sidebar(作法同本檔 SidebarPreview 與下方「展開與收合」那格),開關狀態固定在 `open`。
 *  品牌 = chrome header 標準寫法(raw Avatar 24 + text-body-lg font-medium,sidebar.spec.md「Header — brand」);收成細列時名稱隱藏、Avatar 置中。
 *  標頭的字 = 側欄選中項的字(sidebar.spec.md「選中項的字 = 那一頁標頭的字」):選中狀態由這一格自己管、標頭讀 `navLabel`,
 *  點別的項目標頭跟著換(2026-11-15 前標頭寫死「Dashboard」,點了 Inbox 側欄亮 Inbox、標頭還是 Dashboard)。 */
function CollapseModeFrame({ label, collapsible, open }: { label: string; collapsible: 'icon' | 'offcanvas'; open: boolean }) {
  const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)
  return (
  <ExampleGroup align="start">
    <SpecLabel>{label}</SpecLabel>
    <div className="border border-divider rounded-md overflow-hidden bg-surface" style={{ width: 420, maxWidth: '100%', height: 220 }}>
      <SidebarProvider defaultOpen={open} activeId={activeId} onActiveChange={setActiveId} style={{ minHeight: 'auto', height: '100%' }}>
        <div className="flex w-full h-full">
          <Sidebar side="left" collapsible={collapsible}>
            <SidebarHeader>
              <div className="flex items-center gap-2 min-w-0 group-data-[collapsible=icon]:justify-center">
                <Avatar size={24} shape="square" color="blue" solid alt="Acme Inc" />
                <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Inc</span>
              </div>
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {MAIN_NAV.filter((item) => item.id !== 'notifications').map((item) => (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton id={item.id} startIcon={item.icon}>
                          {item.label}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <div className="flex-1 flex flex-col min-w-0">
            <ChromeHeader className="bg-surface">
              <span className="text-body-lg font-medium">{navLabel(activeId)}</span>
            </ChromeHeader>
          </div>
        </div>
      </SidebarProvider>
    </div>
  </ExampleGroup>
  )
}

/** 狀態行為「展開與收合」那一格:開關按 SidebarTrigger 或 ⌘B。標頭的字 = 側欄選中項的字(同上一格;2026-11-15 前沒有選中項、標頭寫死「Dashboard」,
 *  側欄改成「Due soon」之後那個字已不是側欄上的任何一項 → 這一格也照同一份資料:預設選第一項、標頭讀 `navLabel`)。 */
function LiveToggleFrame() {
  const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)
  return (
    <div className="border border-divider rounded-md overflow-hidden bg-surface" style={{ width: 480, maxWidth: '100%', height: 280 }}>
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId} style={{ minHeight: 'auto', height: '100%' }}>
        <div className="flex w-full h-full">
          <Sidebar side="left" collapsible="icon">
            <SidebarHeader>
              <div className="flex items-center gap-2 min-w-0 group-data-[collapsible=icon]:justify-center">
                <Avatar size={24} shape="square" color="blue" solid alt="Acme Inc" />
                <span className="text-body-lg font-medium truncate group-data-[collapsible=icon]:hidden">Acme Inc</span>
              </div>
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {MAIN_NAV.filter((item) => item.id !== 'notifications').map((item) => (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton id={item.id} startIcon={item.icon}>
                          {item.label}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <div className="flex-1 flex flex-col">
            {/* 2026-07-14 audit Dim 68:主內容 header 消費 ChromeHeader(原手刻 h-10=40px 破壞
                與 SidebarHeader 共用 --chrome-header-height 的兩側 chrome 對齊 — sidebar.spec.md
                「Chrome header 的高度不跟 size 變」段;對齊 sidebar.stories.tsx PageContent baseline)*/}
            <ChromeHeader className="bg-surface">
              <SidebarTrigger />
              <span className="text-body-lg font-medium">{navLabel(activeId)}</span>
            </ChromeHeader>
          </div>
        </div>
      </SidebarProvider>
    </div>
  )
}

// 2026-05-17 ship per audit Dim 45 strict re-run — cva variant matrix codify
// SidebarMenuButton cva 有 variant: { default, meta } 兩個值,本 story 展示 default vs meta 區別
export const VariantMatrix: Story = {
  name: '變體對照（預設 vs 次要）',
  // 2026-06-11:改用真 SidebarMenuButton 渲染(原為手繪灰塊 mock row,違 production-grade composition fidelity)
  render: () => (
    <ExampleStack className="max-w-md">
      <ExampleSection title="導覽項目（default）" description="選擇 Dashboard 或 Inbox，底色會移到目前頁面。文字維持相同字重，避免切換時版面跳動。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] bg-surface">
          <SidebarProvider defaultActiveId="dashboard" style={{ minHeight: 'auto' }}>
            <div className="flex flex-col w-full">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton id="dashboard" startIcon={LayoutDashboard}>Dashboard</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton id="inbox" startIcon={Inbox}>Inbox</SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </div>
          </SidebarProvider>
        </div>
      </ExampleSection>

      <ExampleSection title="群組命令（meta）" description="「新增頻道」和「查看更多」放在群組末端，文字顏色較淡、字重較輕。執行命令時保留原本的頁面選取。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] bg-surface">
          <SidebarProvider style={{ minHeight: 'auto' }}>
            <div className="flex flex-col w-full">
              {/* 頻道只有一層,不會再放子頻道 → 一般選單(sidebar.spec.md「判斷規則」);會長成樹的清單,新增放群組標題右邊(展示「群組動作」) */}
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton id="product" startIcon={Hash}>產品討論</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton id="support" startIcon={Hash}>客服回報</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton variant="meta" startIcon={Plus}>新增頻道</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton variant="meta">查看更多</SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </div>
          </SidebarProvider>
        </div>
      </ExampleSection>
    </ExampleStack>
  )
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection title="展開與收合">
        {/* Collapse modes */}
        <ExampleSection title="收合後的版面" description={<><code>offcanvas</code> 是預設值，收合後整個側欄移出畫面。<code>icon</code> 保留一排圖示。<code>none</code> 固定展開，只能在 AppShell 的選單區以外使用。</>}>
          <div className="flex flex-wrap gap-6">
            <CollapseModeFrame label='展開' collapsible="icon" open />
            <CollapseModeFrame label='保留圖示（icon）' collapsible="icon" open={false} />
            <CollapseModeFrame label='完全隱藏（offcanvas）' collapsible="offcanvas" open={false} />
          </div>
        </ExampleSection>

        {/* Live toggle demo */}
        <ExampleSection title="切換側欄" description="點開關或按 Cmd/Ctrl+B 收成圖示列，再按一次展開。標準密度的圖示列寬 48px，寬鬆密度為 64px。使用 lg 尺寸時各加 4px。">
          <LiveToggleFrame />
        </ExampleSection>
        {/* Rule notes */}
        <ExampleSection title="行為規則" paragraph>
          <TutorialList>
            <li>圖示列保留目前頁面的底色。為每個 SidebarMenuButton 設定 <code>tooltip</code>，滑過或聚焦時就能查看名稱。</li>
            <li>收合狀態會寫入 <code>sidebar_state</code>，保存七天。重新載入時，應用程式讀取這個值並傳給 <code>defaultOpen</code>。</li>
            <li>AppShell 依各區最小寬度判斷能否並排。空間不足時，開關會叫出左側浮層。單獨使用側欄時，展開後一律與內容並排。</li>
          </TutorialList>
        </ExampleSection>
    </ExampleSection>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 6. 尺寸 / 寬度 token
// ═══════════════════════════════════════════════════════════════════════════

export const ChromeTokens: Story = {
  name: '寬度與框架設計變數',
  render: () => (
    <ExampleStack>
      <ExampleSection title="側欄寬度" description={<>收合寬度會依圖示尺寸調整。在 AppShell 內，左右面板的最小寬度預設為 240px，可透過 <code>widthRange</code> 調整。</>}>
        <DocTable aria-label="側欄寬度設計變數表">
          <thead>
            <tr>
              <Th>Token</Th>
              <Th>預設值</Th>
              <Th>用途</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td><TkVal token="--sidebar-width" value="15rem (240px)" /></Td>
              <Td mono>15rem</Td>
              <Td>產品沒設時 Menu 的初始寬(Menu 浮層與並排共用同一份寬度紀錄,沒有浮層專用寬)</Td>
            </tr>
            <tr>
              <Td><TkVal token="--sidebar-width-icon" value="calc(2 × loose + icon)" /></Td>
              <Td mono>calc()</Td>
              <Td>icon 收合模式寬度(= 左右各一個 loose + 這個 Sidebar 畫出來的圖示寬:標準密度 2×16+16 = 48 / 寬鬆密度 2×24+16 = 64;<code>size="lg"</code> 的圖示是 20,各多 4 = 52 / 68。展開與收合時圖示中心 x 不動;換了密度的區塊裡照區塊的密度算)</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="共用頁首高度" description="側欄與主內容的頁首共用高度，會隨密度一起調整。頁尾高度由內容決定。">
        <DocTable aria-label="頁首高度設計變數表">
          <thead>
            <tr>
              <Th>Token</Th>
              <Th>用途</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td mono>--chrome-header-height</Td>
              <Td>Sidebar header 固定高度（footer 為 content-based，不消費此 token）；標準 / 寬鬆密度的實際值見 <StoryLink kind="Design System/Tokens/UiSize" name="總覽">UiSize 設計變數</StoryLink></Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 追溯(不進畫面,稽核 L134 / A02):Cmd/Ctrl+B 三道 guard = 2026-07-05 稽核 D4;方向鍵與 Tab = 2026-09-25 待辦總帳 B9;
// 收合寬公式 = 2026-05-21 v3(ChromeTokens 表)。
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>SidebarTrigger 的預設名稱是「切換側邊欄」，可用 <code>aria-label</code> 更換。群組開關的預設名稱是「展開或收合」，可用 <code>toggleAriaLabel</code> 更換。</DocText>
      <DocText>按 Cmd+B（Mac）或 Ctrl+B（Windows）切換側欄。正在編輯文字、輸入法組字、應用程式已處理按鍵，或背景側欄被對話框遮住時，快捷鍵不會切換側欄。</DocText>
      <DocText>每組 SidebarMenu 只有一個 Tab 停靠點。再次進入會回到上次停留的項目，第一次進入則到目前頁面或第一項。用 ↑↓ 換項目，Home / End 移到首尾。停用項目會略過。</DocText>
      <DocText>按 → 進入該列的動作按鈕，用 ←→ 在按鈕間移動。第一顆按 ← 回到項目，按 ↑↓ 換列。鍵盤焦點進入該列時，原本隱藏的按鈕也會顯示。</DocText>
      <DocText>左側浮層的名稱是「選單」。開啟後，Tab 只在浮層內移動。按 Esc 或點外部關閉，焦點回到開關。若用快捷鍵開啟，則回到先前聚焦且仍在畫面上的元素。</DocText>
    </ExampleSection>
  ),
}
