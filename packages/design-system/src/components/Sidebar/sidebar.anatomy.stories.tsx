import * as React from 'react'
import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Folder, Hash, Plus } from 'lucide-react'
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
import { ItemAvatar, ItemLabel } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'
import { DocPre, DocTable, DocText, LivePx, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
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
                    <TreeView size={size} aria-label="所有專案">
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
// 元件總覽
// ═══════════════════════════════════════════════════════════════════════════

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="側欄結構" description={<>頁首固定高度，頁尾依內容決定高度。中間的 SidebarContent 可捲動，分組放入單層導覽或專案樹。畫面見<StoryLink kind="Design System/Components/Sidebar/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，帶標題的分組見<StoryLink kind="Design System/Components/Sidebar/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>。</>}>
        <DocPre>{`SidebarProvider
  Sidebar
    SidebarHeader
    SidebarContent
      SidebarGroup
        SidebarGroupLabel
        SidebarGroupAction
        SidebarGroupContent
          SidebarMenu
            SidebarMenuItem
              SidebarMenuButton
    SidebarFooter
  SidebarTrigger`}</DocPre>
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
              <Td>py-2;兩組相鄰時自動畫分隔線</Td>
            </tr>
            <tr>
              <Td mono>SidebarGroupLabel</Td>
              <Td>Row (header)</Td>
              <Td mono>sm / md / lg</Td>
              <Td>群組標題,對齊 MenuItem header</Td>
            </tr>
            <tr>
              <Td mono>SidebarGroupAction</Td>
              <Td>Row suffix</Td>
              <Td>—</Td>
              <Td>群組標題右邊的動作,畫在標題的列尾槽(ItemSuffix)</Td>
            </tr>
            <tr>
              <Td mono>SidebarMenu</Td>
              <Td>Container</Td>
              <Td>—</Td>
              <Td>一組導覽列,列與列之間沒有間距</Td>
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
              <Td>切換收合的 Button(text + iconOnly),放在側欄外、最上面那一列標頭的最左</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 元件檢閱器
// ═══════════════════════════════════════════════════════════════════════════

interface InspectorArgs {
  size: 'sm' | 'md' | 'lg'
  /** 主導覽的 id(選項從 MAIN_NAV 讀,不另寫一份) */
  activeId: (typeof MAIN_NAV)[number]['id']
  width: number
}

export const Inspector: Story = {
  name: '元件檢閱器',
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
    return (
      <ExampleSection
        title="元件檢閱器"
        description={<>點選頁面，核對控制面板中的目前位置。再調整列高與側欄寬度，比較文字排列。列高、字級與圖示大小是清單共用的，數字見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="尺寸對照表">選單的尺寸對照表</StoryLink>。計數徽章怎麼放，見<StoryLink kind="Design System/Components/Badge/設計原則" name="三種放置模式">徽章的三種放置模式</StoryLink>。</>}
      >
        <SidebarPreview size={size} activeId={activeId} width={width} onActiveChange={(id) => updateArgs({ activeId: id })} />
      </ExampleSection>
    )
  },
}

// ═══════════════════════════════════════════════════════════════════════════
// 色彩 / 狀態對照
// ═══════════════════════════════════════════════════════════════════════════

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="導覽項目" description="滑過和選取的底色跟選單列一樣。側欄的文字和圖示平常淡一階，滑過或選取才變深。字重固定 500，換頁時版面不會跳動。">
        <DocTable aria-label="導覽項目狀態色彩表">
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

      <ExampleSection title="群組命令（meta）" description="「新增頻道」和「查看更多」放在群組末端，文字顏色較淡、字重較輕。執行命令時保留原本的頁面選取。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] bg-surface max-w-md">
          <SidebarProvider style={{ minHeight: 'auto' }}>
            <div className="flex flex-col w-full">
              {/* 頻道只有一層,不會再放子頻道 → 一般選單(sidebar.spec.md「判斷規則」);會長成樹的清單,新增放群組標題右邊(展示「混合內容」) */}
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
        <DocTable aria-label="群組命令狀態色彩表">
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
              <Td><TokenCell token="--fg-muted" display="text-fg-muted" /></Td>
              <Td mono>400</Td>
            </tr>
            <tr>
              <Td>hover</Td>
              <Td><TokenCell token="--neutral-hover" display="bg-neutral-hover" /></Td>
              <Td><TokenCell token="--foreground" display="text-foreground" /></Td>
              <Td mono>400</Td>
            </tr>
            <tr>
              <Td>disabled</Td>
              <Td><TokenCell token="transparent" /></Td>
              <Td><TokenCell token="--fg-disabled" display="text-fg-disabled" /></Td>
              <Td mono>400</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="群組標題">
        <DocTable aria-label="群組標題色彩表">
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
              <Td>不能點；名稱被截斷時，滑過看得到全文</Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// Size 對照
// ═══════════════════════════════════════════════════════════════════════════

/** 一份選單混用圖示與服務標誌:沒開 / 開了 `uniformPrefix` 並排比名稱的起點(同展示 test-only「導覽圖示和服務標誌並列」那一份選單) */
const MixedPrefixPreview = ({ uniformPrefix = false }: { uniformPrefix?: boolean }) => (
  <div className="border border-divider rounded-md overflow-hidden bg-surface" style={{ width: 240 }}>
    <SidebarProvider uniformPrefix={uniformPrefix} defaultActiveId={MAIN_NAV[0].id} style={{ minHeight: 'auto' }}>
      <div className="flex flex-col w-full">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {MAIN_NAV.slice(0, 3).map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton id={item.id} startIcon={item.icon}>{item.label}</SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                {([['GitHub', 'neutral'], ['Slack', 'purple'], ['Figma', 'red']] as const).map(([name, color]) => (
                  <SidebarMenuItem key={name}>
                    <SidebarMenuButton id={name} asChild>
                      <button type="button">
                        <ItemAvatar shape="square" alt={name} color={color} />
                        <ItemLabel>{name}</ItemLabel>
                      </button>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </div>
    </SidebarProvider>
  </div>
)

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="三種列尺寸"
        description={<>在 <code>SidebarProvider</code> 設一次 <code>size</code>，導覽列和群組標題一起變。專案樹要另外傳同一個 <code>size</code>。標題右邊的加號與收合箭頭跟標題同一行。</>}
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

      <ExampleSection
        title="圖示和標誌混排"
        description={<>同一份選單混用 16px 圖示和 24px 標誌時，名稱不會從同一個位置開始。在 <code>SidebarProvider</code> 加 <code>uniformPrefix</code>，圖示就跟標誌佔一樣寬。只有圖示的選單不用加。</>}
      >
        <div className="flex gap-6 items-start flex-wrap">
          <ExampleGroup>
            <SpecLabel>預設</SpecLabel>
            <MixedPrefixPreview />
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel>uniformPrefix</SpecLabel>
            <MixedPrefixPreview uniformPrefix />
          </ExampleGroup>
        </div>
      </ExampleSection>

      <ExampleSection title="側欄自己的寬與高" description={<>收合寬是左右各一個 <code>--layout-space-loose</code>，中間放一個圖示，所以展開和收合時圖示停在原位。在 AppShell 裡，最窄、一開始與最寬由 <code>widthRange</code> 設定，最寬一定要給。下表是目前密度的數值。</>}>
        <DocTable aria-label="側欄寬與高的設計變數表">
          <thead>
            <tr>
              <Th>項目</Th>
              <Th>設計變數</Th>
              <Th>數值</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td>展開寬（產品沒設時的初始寬）</Td>
              <Td mono>--sidebar-width</Td>
              <Td mono><LivePx length="--sidebar-width" /></Td>
            </tr>
            <tr>
              <Td>收合寬（sm、md）</Td>
              <Td mono>--sidebar-width-icon</Td>
              <Td mono><LivePx length="--sidebar-width-icon" /></Td>
            </tr>
            <tr>
              <Td>收合寬（lg，圖示大 4px）</Td>
              <Td mono>--sidebar-width-icon</Td>
              <Td mono><LivePx length="calc(var(--sidebar-width-icon) + 4px)" /></Td>
            </tr>
            <tr>
              <Td>頁首高（跟主內容的頁首同高，不隨 size 變）</Td>
              <Td mono>--chrome-header-height</Td>
              <Td mono><LivePx length="--chrome-header-height" /></Td>
            </tr>
            <tr>
              <Td>列的左右內距</Td>
              <Td mono>--layout-space-loose</Td>
              <Td mono><LivePx length="--layout-space-loose" /></Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 狀態行為 — 三種收合 / 收合記憶 / 放不下時(AppShell 的 Menu)
// ═══════════════════════════════════════════════════════════════════════════

/** 狀態行為的一格:真的 SidebarProvider + Sidebar(作法同本檔 SidebarPreview),`open` 是一開始的狀態,標頭的 SidebarTrigger 可以切換。
 *  第一格一定是「icon、一開始展開」:sidebar-standalone-collapse-invariant.mjs 量頁上第一顆開關控制的側欄(先收再展);同一頁有多個會收合的 Provider 時,Cmd/Ctrl+B 沒有固定對象(sidebar.spec.md「Provider cardinality」),所以說明請讀者按每一格的開關。
 *  品牌 = chrome header 標準寫法(raw Avatar 24 + text-body-lg font-medium,sidebar.spec.md「Chrome 內容的約束」「Chrome 內的 text element:統一 typography」);收成細列時名稱隱藏、Avatar 置中。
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
                        <SidebarMenuButton id={item.id} startIcon={item.icon} tooltip={item.label}>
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
            {/* 主內容標頭消費 ChromeHeader,與 SidebarHeader 共用 --chrome-header-height(sidebar.spec.md「Chrome header / footer 高度」) */}
            <ChromeHeader className="bg-surface">
              <SidebarTrigger />
              <span className="text-body-lg font-medium">{navLabel(activeId)}</span>
            </ChromeHeader>
          </div>
        </div>
      </SidebarProvider>
    </div>
  </ExampleGroup>
  )
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="收合與展開"
        description={<>按每一格的開關，比較收合後留下什麼。<code>icon</code> 保留一排圖示。<code>offcanvas</code> 是預設值，整個側欄移出畫面。<code>none</code> 固定展開，只能在 AppShell 的選單區以外使用。</>}
      >
        <div className="flex flex-wrap gap-6">
          <CollapseModeFrame label="icon（一開始展開）" collapsible="icon" open />
          <CollapseModeFrame label="icon（一開始收合）" collapsible="icon" open={false} />
          <CollapseModeFrame label="offcanvas（一開始收合）" collapsible="offcanvas" open={false} />
        </div>
      </ExampleSection>
      <ExampleSection title="行為規則" paragraph>
        <TutorialList>
          <li>一頁只放一個會收合的側欄，按 Cmd/Ctrl+B 就能切換。這裡為了比較放了三個，請按每一格的開關。</li>
          <li>圖示列保留目前頁面的底色。為每個 SidebarMenuButton 設定 <code>tooltip</code>，滑過或聚焦時就能查看名稱。</li>
          <li>收合狀態會寫入 <code>sidebar_state</code>，保存七天。重新載入時，應用程式讀取這個值並傳給 <code>defaultOpen</code>。</li>
          <li>AppShell 依各區最小寬度判斷能否並排。空間不足時，開關會叫出左側浮層。單獨使用側欄時，展開後一律與內容並排。</li>
        </TutorialList>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 追溯(不進畫面,稽核 L134 / A02):Cmd/Ctrl+B 三道 guard = 2026-07-05 稽核 D4;方向鍵與 Tab = 2026-09-25 待辦總帳 B9;
// 收合寬公式 = 2026-05-21 v3(SizeMatrix 第二節)。
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>SidebarTrigger 的預設名稱是「切換側邊欄」，可用 <code>aria-label</code> 更換。群組開關的預設名稱是「展開或收合」，可用 <code>toggleAriaLabel</code> 更換。</DocText>
      <DocText>按 Cmd+B（Mac）或 Ctrl+B（Windows）切換側欄。正在編輯文字、輸入法組字、應用程式已處理按鍵，或背景側欄被對話框遮住時，快捷鍵不會切換側欄。</DocText>
      <DocText>每組 SidebarMenu 只有一個 Tab 停靠點。再次進入會回到上次停留的項目，第一次進入則到目前頁面或第一項。用 ↑↓ 換項目，Home / End 移到首尾。停用項目會略過。</DocText>
      <DocText>收合後，項目上的未讀數會隱藏。把數量寫進那個項目的 <code>aria-label</code>，例如「Inbox, 12 unread」，展開和收合時讀屏都讀得到。</DocText>
      <DocText>按 → 進入該列的動作按鈕，用 ←→ 在按鈕間移動。第一顆按 ← 回到項目，按 ↑↓ 換列。鍵盤焦點進入該列時，原本隱藏的按鈕也會顯示。</DocText>
      <DocText>左側浮層的名稱是「選單」。開啟後，Tab 只在浮層內移動。按 Esc 或點外部關閉，焦點回到開關。若用快捷鍵開啟，則回到先前聚焦且仍在畫面上的元素。</DocText>
    </ExampleSection>
  ),
}
