import * as React from 'react'
import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayoutDashboard, Inbox, Folder, Plus } from 'lucide-react'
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
import { H3, Desc, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { SectionDescription, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { MAIN_NAV, navLabel } from '@/design-system/stories-helpers/data/sidebar-nav'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/Sidebar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj

// ── Shared UI ─────────────────────────────────────────────────────────────
// H3 / Desc 用共用版(anatomy-utils:小標 ↔ 說明 2px、標題區 → 並列內容 loose,2026-10-21 A4 甲;SB-a4)——
// 間距由這兩個元件的下方 margin 給,所以包它們的區塊不再用 flex gap。
// 仍留本地的:Th / Td(`p-2 border-b divider`,與共用版的格線表不同)、Swatch(沒有 `size`、帶 `mr-1.5`)、Label。
const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="text-footnote font-medium text-fg-muted">{children}</span>
)
const Th = ({ children }: { children: React.ReactNode }) => (
  <th className="text-left p-2 border-b border-divider text-fg-muted font-medium text-caption whitespace-nowrap">{children}</th>
)
const Td = ({ children, mono }: { children: React.ReactNode; mono?: boolean }) => (
  <td className={`p-2 border-b border-divider align-top text-caption ${mono ? 'font-mono' : ''}`}>{children}</td>
)

const Swatch = ({ value }: { value: string }) => (
  <span
    className="inline-block w-3 h-3 rounded-md shrink-0 border border-black/10 align-middle mr-1.5"
    style={{ backgroundColor: `var(${value})` }}
  />
)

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
            {/* Chrome header canonical:raw <Avatar size={24}> per header-canonical.spec.md:178-194 */}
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
                    <SidebarMenu>
                      {projects.map((label) => (
                        <SidebarMenuItem key={label}>
                          <SidebarMenuButton id={`project-${label}`} startIcon={Folder}>{label}</SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
                <SidebarGroup collapsible value="favorites">
                  <SidebarGroupLabel>收藏</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton id="weekly-notes" startIcon={Folder}>週會紀錄</SidebarMenuButton>
                      </SidebarMenuItem>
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
    <div className="flex flex-col gap-10">
      <div>
        <H3>側欄結構</H3>
        <Desc>頁首固定高度，頁尾依內容決定高度。中間的 SidebarContent 可捲動，分組放入單層導覽或專案樹。</Desc>
        <div className="flex gap-8 items-start">
          <div className="flex flex-col gap-2">
            <Label>展開狀態</Label>
            <SidebarPreview />
          </div>
          <div className="flex flex-col gap-2 max-w-md">
            <Label>結構樹</Label>
            <pre className="text-caption font-mono text-fg-secondary bg-canvas p-4 rounded-md border border-divider">{`SidebarProvider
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
  SidebarTrigger           ← 放主內容 header
`}</pre>
          </div>
        </div>
      </div>

      {/* Primary exports table */}
      <div>
        <H3>組成元件</H3>
        <table className="min-w-full text-left border-collapse">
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
        </table>
      </div>
    </div>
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
    <div className="flex flex-col gap-10">
      <div>
        <H3>Row size 變體</H3>
        <Desc>
          SidebarMenuButton 和 SidebarGroupLabel 共用 item-layout 公式,sm/md/lg 三種尺寸跟 TreeView / MenuItem 完全對齊;
          標題列列尾的 + (SidebarGroupAction)與收合箭頭住同一個列尾槽(ItemSuffix,h-[1lh]),圖示中線對齊標題文字。
          <code>SidebarProvider</code> 的 size prop 會自動 propagate 到所有 row 元件,不用每個 button 各自傳。
        </Desc>
        <div className="flex gap-6 items-start flex-wrap">
          {(['sm', 'md', 'lg'] as const).map((s) => (
            <div key={s} className="flex flex-col gap-2">
              <Label>size = &quot;{s}&quot;</Label>
              <SidebarPreview size={s} withGroups />
            </div>
          ))}
        </div>
      </div>

      <div>
        <H3>Token 公式</H3>
        <div className="flex flex-col gap-2">
          <table className="min-w-full text-left border-collapse">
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
          </table>
          <p className="text-caption text-fg-muted">
            各 token 在標準 / 寬鬆密度的實際值見 <StoryLink kind="Design System/Tokens/UiSize" name="總覽">UiSize 設計變數</StoryLink>。
          </p>
        </div>
      </div>
    </div>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. 色彩 / 狀態對照
// ═══════════════════════════════════════════════════════════════════════════

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>SidebarMenuButton 狀態</H3>
        <Desc>
          跟 TreeItem / MenuItem 共用同一組 semantic token。Default → hover → selected 的色彩都一致。
        </Desc>
        <table className="min-w-full text-left border-collapse">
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
              <Td><Swatch value="--background" />transparent</Td>
              <Td><Swatch value="--fg-secondary" />text-fg-secondary (neutral-8)</Td>
              <Td mono>500</Td>
            </tr>
            <tr>
              <Td>hover</Td>
              <Td><Swatch value="--neutral-hover" />bg-neutral-hover</Td>
              <Td><Swatch value="--foreground" />text-foreground (neutral-9)</Td>
              <Td mono>500</Td>
            </tr>
            <tr>
              <Td>selected (<code>data-active</code>)</Td>
              <Td><Swatch value="--neutral-selected" />bg-neutral-selected</Td>
              <Td><Swatch value="--foreground" />text-foreground</Td>
              <Td mono>500 (不加重)</Td>
            </tr>
            <tr>
              <Td>disabled</Td>
              <Td><Swatch value="--background" />transparent</Td>
              <Td><Swatch value="--fg-disabled" />text-fg-disabled</Td>
              <Td mono>500</Td>
            </tr>
          </tbody>
        </table>
      </div>

      <div>
        <H3>SidebarGroupLabel</H3>
        <table className="min-w-full text-left border-collapse">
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
              <Td><Swatch value="--fg-muted" />text-fg-muted</Td>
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
        </table>
      </div>
    </div>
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
  <div className="flex flex-col gap-2 items-start">
    <Label>{label}</Label>
    <div className="border border-divider rounded-md overflow-hidden bg-surface" style={{ width: 420, height: 220 }}>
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
  </div>
  )
}

/** 狀態行為「展開與收合」那一格:開關按 SidebarTrigger 或 ⌘B。標頭的字 = 側欄選中項的字(同上一格;2026-11-15 前沒有選中項、標頭寫死「Dashboard」,
 *  側欄改成「Due soon」之後那個字已不是側欄上的任何一項 → 這一格也照同一份資料:預設選第一項、標頭讀 `navLabel`)。 */
function LiveToggleFrame() {
  const [activeId, setActiveId] = React.useState<string>(MAIN_NAV[0].id)
  return (
    <div className="border border-divider rounded-md overflow-hidden bg-surface" style={{ width: 480, height: 280 }}>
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
    <div className="flex flex-col gap-6 max-w-md">
      <div>
        <H3>導覽項目（default）</H3>
        <Desc>選擇 Dashboard 或 Inbox，底色會移到目前頁面。文字維持相同字重，避免切換時版面跳動。</Desc>
        <div className="border border-border rounded-md p-3 bg-surface">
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
      </div>

      <div>
        <H3>群組命令（meta）</H3>
        <Desc>「新增專案」和「查看更多」放在群組末端，文字顏色較淡、字重較輕。執行命令時保留原本的頁面選取。</Desc>
        <div className="border border-border rounded-md p-3 bg-surface">
          <SidebarProvider style={{ minHeight: 'auto' }}>
            <div className="flex flex-col w-full">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton id="checkout" startIcon={Folder}>Checkout Revamp</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton id="billing" startIcon={Folder}>Billing Migration</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton variant="meta" startIcon={Plus}>新增專案</SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton variant="meta">查看更多</SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </div>
          </SidebarProvider>
        </div>
      </div>
    </div>
  )
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div>
      <H3>展開與收合</H3>
      <div className="flex flex-col gap-10">
        {/* Collapse modes */}
        <div className="flex flex-col gap-3">
          <span className="text-caption font-medium text-fg-secondary">收合後的版面</span>
          <SectionDescription>
            <code>offcanvas</code> 是預設值，收合後整個側欄移出畫面。<code>icon</code> 保留一排圖示。<code>none</code> 固定展開，只能在 AppShell 的選單區以外使用。
          </SectionDescription>
          <div className="flex flex-wrap gap-6">
            <CollapseModeFrame label='展開' collapsible="icon" open />
            <CollapseModeFrame label='保留圖示（icon）' collapsible="icon" open={false} />
            <CollapseModeFrame label='完全隱藏（offcanvas）' collapsible="offcanvas" open={false} />
          </div>
        </div>

        {/* Live toggle demo */}
        <div className="flex flex-col gap-3">
          <span className="text-caption font-medium text-fg-secondary">切換側欄</span>
          <SectionDescription>
            點開關或按 Cmd/Ctrl+B 收成圖示列，再按一次展開。標準密度的圖示列寬 48px，寬鬆密度為 64px。使用 lg 尺寸時各加 4px。
          </SectionDescription>
          <LiveToggleFrame />
        </div>
        {/* Rule notes */}
        <div className="flex flex-col gap-2 pt-4 border-t border-divider">
          <span className="text-caption font-medium text-fg-secondary">行為規則</span>
          <ul className="text-caption text-fg-secondary space-y-1.5 ml-4 list-disc">
            <li>圖示列保留目前頁面的底色。為每個 SidebarMenuButton 設定 <code>tooltip</code>，滑過或聚焦時就能查看名稱。</li>
            <li>收合狀態會寫入 <code>sidebar_state</code>，保存七天。重新載入時，應用程式讀取這個值並傳給 <code>defaultOpen</code>。</li>
            <li>AppShell 依各區最小寬度判斷能否並排。空間不足時，開關會叫出左側浮層。單獨使用側欄時，展開後一律與內容並排。</li>
          </ul>
        </div>
      </div>
    </div>
  ),
}

// ═══════════════════════════════════════════════════════════════════════════
// 6. 尺寸 / 寬度 token
// ═══════════════════════════════════════════════════════════════════════════

export const ChromeTokens: Story = {
  name: '寬度與框架設計變數',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>側欄寬度</H3>
        <Desc>收合寬度會依圖示尺寸調整。在 AppShell 內，左右面板的最小寬度預設為 240px，可透過 <code>widthRange</code> 調整。</Desc>
        <table className="min-w-full text-left border-collapse">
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
        </table>
      </div>

      <div>
        <H3>共用頁首高度</H3>
        <Desc>側欄與主內容的頁首共用高度，會隨密度一起調整。頁尾高度由內容決定。</Desc>
        <table className="min-w-full text-left border-collapse">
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
        </table>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 追溯(不進畫面,稽核 L134 / A02):Cmd/Ctrl+B 三道 guard = 2026-07-05 稽核 D4;方向鍵與 Tab = 2026-09-25 待辦總帳 B9;
// 收合寬公式 = 2026-05-21 v3(ChromeTokens 表)。
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p>SidebarTrigger 的預設名稱是「切換側邊欄」，可用 <code>aria-label</code> 更換。群組開關的預設名稱是「展開或收合」，可用 <code>toggleAriaLabel</code> 更換。</p>
        <p>按 Cmd+B（Mac）或 Ctrl+B（Windows）切換側欄。正在編輯文字、輸入法組字、應用程式已處理按鍵，或背景側欄被對話框遮住時，快捷鍵不會切換側欄。</p>
        <p>每組 SidebarMenu 只有一個 Tab 停靠點。再次進入會回到上次停留的項目，第一次進入則到目前頁面或第一項。用 ↑↓ 換項目，Home / End 移到首尾。停用項目會略過。</p>
        <p>按 → 進入該列的動作按鈕，用 ←→ 在按鈕間移動。第一顆按 ← 回到項目，按 ↑↓ 換列。鍵盤焦點進入該列時，原本隱藏的按鈕也會顯示。</p>
        <p>左側浮層的名稱是「選單」。開啟後，Tab 只在浮層內移動。按 Esc 或點外部關閉，焦點回到開關。若用快捷鍵開啟，則回到先前聚焦且仍在畫面上的元素。</p>
      </div>
    </div>
  ),
}
