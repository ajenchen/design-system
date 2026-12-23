import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Users, Settings, Bell, FileText } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
import { Badge } from '@/design-system/components/Badge/badge'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tabs/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="分頁與內容配對" description={<><code>TabsList</code> 內的每個 <code>TabsTrigger</code> 都要對應一個 <code>TabsContent</code>，兩者使用相同的 <code>value</code>。</>}>
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-2xl">
          <Tabs defaultValue="files">
            <TabsList>
              <TabsTrigger value="files" startIcon={FileText}>文件</TabsTrigger>
              <TabsTrigger value="members" startIcon={Users} badge={<Badge count={3} variant="low" />}>
                成員
              </TabsTrigger>
              <TabsTrigger value="notifications" startIcon={Bell} badge={<Badge count={12} variant="high" />}>
                通知
              </TabsTrigger>
              <TabsTrigger value="settings" startIcon={Settings}>設定</TabsTrigger>
            </TabsList>
            <TabsContent value="files" className="text-body text-fg-secondary">專案文件與附件清單</TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary">專案成員列表(3 人待邀請)</TabsContent>
            <TabsContent value="notifications" className="text-body text-fg-secondary">12 則未讀通知(提及、指派、留言回覆)</TabsContent>
            <TabsContent value="settings" className="text-body text-fg-secondary">專案設定(一般、權限、整合)</TabsContent>
          </Tabs>
        </div>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['Tabs', '', '', ''],
                ['  defaultValue / value', 'string', '—', '當前 tab 值(受控 / 非受控)'],
                ['  onValueChange', '(value: string) => void', '—', '切換分頁時呼叫，受控時用它更新 value'],
                ['TabsList', '', '', ''],
                ['  size', "'sm' | 'md' | 'lg'", "'sm'", '分頁列高度'],
                ['  overflow', "'none' | 'scroll' | 'menu'", "'none'", '水平溢出處理(捲動 / 下拉選單)'],
                ['  endContent', 'ReactNode | ({ overflowing }) => ReactNode', '—', '接在最後一個分頁後面的內容，常見是新增按鈕'],
                ['  renderOverflowMenu', '({ items, value, select, close }) => ReactNode', '—', '自訂溢出選單的內容，overflow="menu" 時才有作用'],
                ['  labels', 'Partial<TabsListLabels>', '—', '溢出選單與左右箭頭的讀屏名稱'],
                ['  enableReorder', 'boolean', 'false', '可以直接拖曳分頁排序'],
                ['  onReorder', '(values: string[]) => void', '—', '順序改變時呼叫，開啟排序時必填'],
                ['TabsTrigger', '', '', ''],
                ['  value', 'string', '必填', '唯一識別碼,對應 TabsContent value'],
                ['  startIcon', 'LucideIcon', '—', '前綴 icon(描述 tab 類型)'],
                ['  badge', 'ReactNode', '—', '後綴計數指示(通常放 Badge)'],
                ['  endIcon', 'LucideIcon', '—', '後綴純視覺 indicator(方向 / 狀態,連同 tab 一起點)'],
                ['  inlineAction', 'ReactNode', '—', '後綴獨立點擊區(自己的 handler,不切 tab)'],
                ['  disabled', 'boolean', 'false', '停用該 tab'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  size: 'sm' | 'md' | 'lg'
  overflow: 'none' | 'scroll' | 'menu'
  value: 'overview' | 'members' | 'settings'
  withIcons: boolean
  withBadges: boolean
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    size: 'sm',
    overflow: 'none',
    value: 'overview',
    withIcons: true,
    withBadges: true,
  },
  argTypes: {
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: '預設 sm，分頁列取代頁首時用 lg。',
    },
    overflow: {
      control: 'radio',
      options: ['none', 'scroll', 'menu'],
      description: 'none 不處理溢出，scroll 可左右捲動，menu 可從選單跳轉。',
    },
    value: {
      control: 'radio',
      options: ['overview', 'members', 'settings'],
      description: '目前的分頁',
    },
    withIcons: { control: 'boolean', description: '各分頁名稱前顯示圖示。' },
    withBadges: { control: 'boolean', description: '在成員和設定的名稱旁顯示計數。' },
  },
  render: function TabsInspector(args) {
    const { size, overflow, value, withIcons, withBadges } = args as InspectorArgs
    const [, updateArgs] = useArgs<{ value: string }>()
    // 各模式共用同一批分頁。只改可用寬度，切回一般模式仍能看見原選項。
    const containerClass = overflow === 'none' ? 'max-w-2xl' : 'max-w-52'
    return (
      <ExampleSection
        title="元件檢閱器"
        description={<>切換尺寸、圖示與計數。選擇捲動或選單時會縮窄容器，試著切換到最後一頁。計數放在哪裡、用哪種強調程度，見 Badge 的<StoryLink kind="Design System/Components/Badge/設計原則" name="三種放置模式">三種放置模式</StoryLink>。</>}
      >
        <div className={`border border-border rounded-md p-[var(--layout-space-loose)] ${containerClass}`}>
          <Tabs value={value} onValueChange={(next) => updateArgs({ value: next })}>
            <TabsList size={size} overflow={overflow}>
              <TabsTrigger value="overview" startIcon={withIcons ? FileText : undefined}>
                專案總覽
              </TabsTrigger>
              <TabsTrigger
                value="members"
                startIcon={withIcons ? Users : undefined}
                badge={withBadges ? <Badge count={3} variant="low" /> : undefined}
              >
                專案成員
              </TabsTrigger>
              <TabsTrigger
                value="settings"
                startIcon={withIcons ? Settings : undefined}
                badge={withBadges ? <Badge count={12} variant="high" /> : undefined}
              >
                權限設定
              </TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="text-body text-fg-secondary">
              本週完成 18 個任務。
            </TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary">
              還有 3 位成員尚未接受邀請。
            </TabsContent>
            <TabsContent value="settings" className="text-body text-fg-secondary">
              有 12 項權限變更待確認。
            </TabsContent>
          </Tabs>
        </div>
      </ExampleSection>
    )
  },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title={<>三種 Size — 對應 <code>--tab-height-*</code> token</>} description={<>分頁高度由 <code>--tab-height-*</code> 決定，隨密度切換。</>}>
        <DocTable>
            <thead><tr><Th>Size</Th><Th>Token</Th><Th>字體</Th><Th>使用場景</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm ★default</Td><Td mono>--tab-height-sm</Td><Td mono>text-body</Td><Td>頁首、對話框、主內容區</Td></tr>
              <tr><Td mono>md</Td><Td mono>--tab-height-md</Td><Td mono>text-body</Td><Td>保留尺寸，目前沒有建議用途</Td></tr>
              <tr><Td mono>lg</Td><Td mono>--tab-height-lg</Td><Td mono>text-body-lg</Td><Td>分頁列取代頁首</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size}>
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
                <Tabs defaultValue="a">
                  <TabsList size={size}>
                    <TabsTrigger value="a">總覽</TabsTrigger>
                    <TabsTrigger value="b">成員</TabsTrigger>
                    <TabsTrigger value="c">設定</TabsTrigger>
                  </TabsList>
                  <TabsContent value="a" className="text-body text-fg-secondary">專案的總覽資訊（KPI、最近活動）</TabsContent>
                  <TabsContent value="b" className="text-body text-fg-secondary">專案成員列表(3 人待邀請)</TabsContent>
                  <TabsContent value="c" className="text-body text-fg-secondary">專案設定(一般、權限、整合)</TabsContent>
                </Tabs>
              </div>
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="三種尺寸共用的間距" description="焦點框只在鍵盤操作時出現，出現時不會推動旁邊的分頁。">
        <DocTable>
            <thead><tr><Th>位置</Th><Th>Token</Th><Th>值</Th></tr></thead>
            <tbody>
              <tr><Td>分頁名稱之間</Td><Td mono>--layout-space-loose</Td><Td>隨密度切換</Td></tr>
              <tr><Td>圖示、名稱和計數之間</Td><Td mono>gap-2</Td><Td>8px</Td></tr>
              <tr><Td>計數和尾端圖示之間</Td><Td mono>gap-1</Td><Td>4px</Td></tr>
              <tr><Td>名稱和焦點框之間</Td><Td mono>--stack-gap</Td><Td>2px</Td></tr>
              <tr><Td>分頁列和內容之間</Td><Td mono>--layout-space-tight</Td><Td>隨密度切換，TabsContent 內建</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="TabsTrigger 四態色彩" description="未選取時滑過只改變文字色。選中項目另有一條 2px 的主色底線。">
        <ExampleGroup>
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>Text</Th>
                <Th>Background</Th>
                <Th>Underline(::after)</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>default(未選)</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td>—(transparent)</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>hover(未選)</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td>—(transparent)</Td>
                <Td>—</Td>
              </tr>
              <tr>
                <Td mono>selected</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td>—(transparent)</Td>
                <Td><TokenCell token="--primary" display="2px primary" /></Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
                <Td>—</Td>
                <Td>—</Td>
              </tr>
            </tbody>
          </DocTable>
        <ExampleCaption>選取底線覆蓋 1px 的分隔線，兩者底部對齊。</ExampleCaption>
        </ExampleGroup>
      </ExampleSection>

      <ExampleSection title="計數徽章的顏色" description="切換分頁只改變標題和底線。徽章維持自身的強調程度。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
          <Tabs defaultValue="members">
            <TabsList>
              <TabsTrigger value="files" startIcon={FileText}>文件</TabsTrigger>
              <TabsTrigger value="members" startIcon={Users} badge={<Badge count={3} variant="low" />}>
                成員
              </TabsTrigger>
              <TabsTrigger value="notifications" startIcon={Bell} badge={<Badge count={12} variant="high" />}>
                通知
              </TabsTrigger>
              <TabsTrigger value="settings" startIcon={Settings}>設定</TabsTrigger>
            </TabsList>
            <TabsContent value="files" className="text-body text-fg-secondary">專案文件與附件清單</TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary">成員名單（3 人待邀請）</TabsContent>
            <TabsContent value="notifications" className="text-body text-fg-secondary">12 則未讀通知(提及、指派、留言回覆)</TabsContent>
            <TabsContent value="settings" className="text-body text-fg-secondary">專案設定(一般、權限、整合)</TabsContent>
          </Tabs>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection title="互動狀態對照" description="選取「成員」或「通知」，底線會跟著移動。「設定」已停用，點不到，用方向鍵切換時也會跳過。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">總覽</TabsTrigger>
              <TabsTrigger value="members">成員</TabsTrigger>
              <TabsTrigger value="notifications">通知</TabsTrigger>
              <TabsTrigger value="settings" disabled>設定</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="text-body text-fg-secondary">專案的總覽資訊（KPI、最近活動）</TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary">專案成員列表(3 人待邀請)</TabsContent>
            <TabsContent value="notifications" className="text-body text-fg-secondary">12 則未讀通知(提及、指派、留言回覆)</TabsContent>
            <TabsContent value="settings" className="text-body text-fg-secondary">專案設定(一般、權限、整合)</TabsContent>
          </Tabs>
        </div>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
        <DocText>
          <strong>ARIA / 模式</strong>:繼承 Radix Tabs 的無障礙預設(role、aria-* 與鍵盤導覽),見{' '}
          <a href="https://www.radix-ui.com/primitives/docs/components/tabs#accessibility" target="_blank" rel="noopener noreferrer">Radix Tabs 的 Accessibility 說明</a>。
        </DocText>
        <DocText><strong>鍵盤</strong>:</DocText>
        <TutorialList>
            <li>按 Tab 進入分頁列，左右鍵移動焦點，Home 和 End 前往首尾。</li>
            <li>預設移動焦點就切換分頁。手動模式下按 Enter 或空白鍵才切換。</li>
            <li>啟用排序時，按 Ctrl + Shift + Page Up 或 Page Down 左移或右移一格。拖曳時按 Esc 可取消。</li>
        </TutorialList>
        <DocText>分頁的鍵盤焦點框畫在分頁列內側。內容面板另有自己的焦點框。</DocText>
    </ExampleSection>
  ),
}
