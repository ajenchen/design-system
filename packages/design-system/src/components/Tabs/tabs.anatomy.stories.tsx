import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Users, Settings, Bell, FileText, CreditCard, Plug, Shield, KeyRound } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
import { Badge } from '@/design-system/components/Badge/badge'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tabs/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>分頁與內容配對</H3>
        <Desc><code>TabsList</code> 內的每個 <code>TabsTrigger</code> 都要對應一個 <code>TabsContent</code>，兩者使用相同的 <code>value</code>。</Desc>
        <div className="border border-border rounded-md p-4 max-w-2xl">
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
      </div>

      <div>
        <H3>Props 速查</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['Tabs', '', '', ''],
                ['  defaultValue / value', 'string', '—', '當前 tab 值(受控 / 非受控)'],
                ['TabsList', '', '', ''],
                ['  size', "'sm' | 'md' | 'lg'", "'sm'", '分頁列高度'],
                ['  overflow', "'none' | 'scroll' | 'menu'", "'none'", '水平溢出處理(捲動 / 下拉選單)'],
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
          </table>
        </div>
      </div>
    </div>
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
  parameters: {
    docs: {
      description: {
        story:
          '切換尺寸、圖示與計數。選擇捲動或選單時，範例會增加分頁並縮窄容器。',
      },
    },
  },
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
    withIcons: { control: 'boolean', description: 'startIcon(對應專案 / 成員 / 設定 icon)' },
    withBadges: { control: 'boolean', description: '成員 tab 顯示 3、設定顯示 12(Badge suffix)' },
  },
  render: function TabsInspector(args) {
    const { size, overflow, value: argValue, withIcons, withBadges } = args as InspectorArgs
    // 點分頁要真的切換(原本 onValueChange 是空函式,點了不動);右側 Controls 改 value 時跟著切回去
    const [value, setValue] = React.useState<string>(argValue)
    React.useEffect(() => setValue(argValue), [argValue])
    const containerClass = overflow === 'scroll' || overflow === 'menu' ? 'max-w-sm' : 'max-w-2xl'
    return (
      <div className={`border border-border rounded-md p-4 ${containerClass}`}>
        <Tabs value={value} onValueChange={setValue}>
          <TabsList size={size} overflow={overflow}>
            <TabsTrigger value="overview" startIcon={withIcons ? FileText : undefined}>
              總覽
            </TabsTrigger>
            <TabsTrigger
              value="members"
              startIcon={withIcons ? Users : undefined}
              badge={withBadges ? <Badge count={3} variant="low" /> : undefined}
            >
              成員
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              startIcon={withIcons ? Settings : undefined}
              badge={withBadges ? <Badge count={12} variant="high" /> : undefined}
            >
              設定
            </TabsTrigger>
            {/* 2026-07-14 audit Dim 68:overflow 額外 triggers 也跟 withIcons 全有全無
                (tabs.spec.md 禁止事項「同一組 Tabs 內 startIcon 全有或全無」— 原本前四個有
                icon、後三個沒有,Inspector withIcons=true + overflow 時違反自家 spec)*/}
            {(overflow === 'scroll' || overflow === 'menu') && (
              <>
                <TabsTrigger value="billing" startIcon={withIcons ? CreditCard : undefined}>計費</TabsTrigger>
                <TabsTrigger value="integrations" startIcon={withIcons ? Plug : undefined}>整合</TabsTrigger>
                <TabsTrigger value="security" startIcon={withIcons ? Shield : undefined}>安全性</TabsTrigger>
                <TabsTrigger value="api" startIcon={withIcons ? KeyRound : undefined}>API keys</TabsTrigger>
              </>
            )}
          </TabsList>
          <TabsContent value="overview" className=" text-body text-fg-secondary">
            本週完成 18 個任務。
          </TabsContent>
          <TabsContent value="members" className=" text-body text-fg-secondary">
            還有 3 位成員尚未接受邀請。
          </TabsContent>
          <TabsContent value="settings" className=" text-body text-fg-secondary">
            有 12 項權限變更待確認。
          </TabsContent>
          {/* overflow 多出來的四個分頁也各有內容,點過去不是空白 */}
          <TabsContent value="billing" className="text-body text-fg-secondary">訂閱方案與付款方式</TabsContent>
          <TabsContent value="integrations" className="text-body text-fg-secondary">已連接的第三方服務(Slack、Zoom、Google 日曆)</TabsContent>
          <TabsContent value="security" className="text-body text-fg-secondary">雙重驗證與登入裝置管理</TabsContent>
          <TabsContent value="api" className="text-body text-fg-secondary">API 金鑰與 Webhook 設定</TabsContent>
        </Tabs>
      </div>
    )
  },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>三種 Size — 對應 <code>--tab-height-*</code> token</H3>
        <Desc>分頁高度由 <code>--tab-height-*</code> 決定，隨密度切換。</Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Size</Th><Th>Token</Th><Th>字體</Th><Th>使用場景</Th></tr></thead>
            <tbody>
              <tr><Td mono>sm ★default</Td><Td mono>--tab-height-sm</Td><Td>text-body</Td><Td>頁首或對話框</Td></tr>
              <tr><Td mono>md</Td><Td mono>--tab-height-md</Td><Td>text-body</Td><Td>保留尺寸</Td></tr>
              <tr><Td mono>lg</Td><Td mono>--tab-height-lg</Td><Td>text-body-lg</Td><Td>分頁列取代頁首</Td></tr>
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-6">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <div key={size}>
              <div className="text-caption text-fg-muted mb-2 font-mono">size="{size}"</div>
              <div className="border border-border rounded-md p-4">
                <Tabs defaultValue="a">
                  <TabsList size={size}>
                    <TabsTrigger value="a">總覽</TabsTrigger>
                    <TabsTrigger value="b">成員</TabsTrigger>
                    <TabsTrigger value="c">設定</TabsTrigger>
                  </TabsList>
                  <TabsContent value="a" className="text-body text-fg-secondary mt-2">專案的總覽資訊（KPI、最近活動）</TabsContent>
                  <TabsContent value="b" className="text-body text-fg-secondary mt-2">專案成員列表(3 人待邀請)</TabsContent>
                  <TabsContent value="c" className="text-body text-fg-secondary mt-2">專案設定(一般、權限、整合)</TabsContent>
                </Tabs>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>TabsTrigger 四態色彩</H3>
        <Desc>
          未選取時滑過只改變文字色。選中項目另有一條 2px 的主色底線。
        </Desc>
        <div className="overflow-x-auto mb-4">
          <table className="text-caption border-collapse">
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
          </table>
        </div>
        <p className="text-footnote text-fg-muted mt-3">
          選取底線覆蓋 1px 的分隔線，兩者底部對齊。
        </p>
      </div>

      <div>
        <H3>計數徽章的顏色</H3>
        <Desc>切換分頁只改變標題和底線。徽章維持自身的強調程度。</Desc>
        <div className="border border-border rounded-md p-4">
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
            <TabsContent value="files" className="text-body text-fg-secondary mt-2">專案文件與附件清單</TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary mt-2">成員名單（3 人待邀請）</TabsContent>
            <TabsContent value="notifications" className="text-body text-fg-secondary mt-2">12 則未讀通知(提及、指派、留言回覆)</TabsContent>
            <TabsContent value="settings" className="text-body text-fg-secondary mt-2">專案設定(一般、權限、整合)</TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>互動狀態對照</H3>
        <Desc>選取「成員」或「通知」可移動底線。「設定」已停用，無法選取。</Desc>
        <div className="border border-border rounded-md p-4">
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">總覽</TabsTrigger>
              <TabsTrigger value="members">成員</TabsTrigger>
              <TabsTrigger value="notifications">通知</TabsTrigger>
              <TabsTrigger value="settings" disabled>設定</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="text-body text-fg-secondary mt-2">專案的總覽資訊（KPI、最近活動）</TabsContent>
            <TabsContent value="members" className="text-body text-fg-secondary mt-2">專案成員列表(3 人待邀請)</TabsContent>
            <TabsContent value="notifications" className="text-body text-fg-secondary mt-2">12 則未讀通知(提及、指派、留言回覆)</TabsContent>
          </Tabs>
        </div>
        <p className="text-footnote text-fg-muted mt-3">
          Selected underline:<code>::after bottom: -1px height: 2px bg: primary</code>——蓋住 TabsList 的 1px gray border
        </p>
      </div>
    </div>
  ),
}

/** 溢出對照的八個分頁內容(每個分頁點過去都有內容,不是空白;字同展示頁「溢出處理」的工作區設定頁)。 */
const WORKSPACE_TAB_CONTENT = [
  ['a', '工作區總覽（成員、方案、近期活動）'],
  ['b', '成員名單與角色權限管理'],
  ['c', '專案預設值與範本'],
  ['d', '通知偏好與訂閱範圍'],
  ['e', '已連接的第三方服務（Slack、Zoom、Google 日曆）'],
  ['f', 'API 金鑰與 Webhook 設定'],
  ['g', '訂閱方案與付款方式'],
  ['h', '雙重驗證與登入裝置管理'],
] as const

function WorkspaceTabContents() {
  return (
    <>
      {WORKSPACE_TAB_CONTENT.map(([value, text]) => (
        <TabsContent key={value} value={value} className="text-body text-fg-secondary mt-2">{text}</TabsContent>
      ))}
    </>
  )
}

export const OverflowMatrix: Story = {
  name: '超出處理（捲動 / 選單）',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>水平捲動（scroll）</H3>
        <Desc>還有分頁可捲入時，該側顯示箭頭與漸層。</Desc>
        {/* 2026-05-18 fix(user 抓 overflow demo 沒秀真實溢出):max-w-md (448px) 太寬
            8 個短 Chinese tab 加總 < 448 不觸發 overflow。改 280px 強制觸發 + 視覺可見。*/}
        <div className="border border-border rounded-md p-4 max-w-[280px]">
          <Tabs defaultValue="a">
            <TabsList overflow="scroll">
              <TabsTrigger value="a">總覽</TabsTrigger>
              <TabsTrigger value="b">成員</TabsTrigger>
              <TabsTrigger value="c">專案設定</TabsTrigger>
              <TabsTrigger value="d">通知</TabsTrigger>
              <TabsTrigger value="e">整合</TabsTrigger>
              <TabsTrigger value="f">API</TabsTrigger>
              <TabsTrigger value="g">計費</TabsTrigger>
              <TabsTrigger value="h">安全性</TabsTrigger>
            </TabsList>
            <WorkspaceTabContents />
          </Tabs>
        </div>
      </div>

      <div>
        <H3>選單跳轉（menu）</H3>
        <Desc>寬度不足時，右側按鈕會列出全部分頁。選取後，分頁列會捲到選中項目。</Desc>
        {/* 2026-05-18 fix(user 抓 overflow demo 沒秀真實溢出):max-w-md (448px) 太寬
            8 個短 Chinese tab 加總 < 448 不觸發 overflow。改 280px 強制觸發 + 視覺可見。*/}
        <div className="border border-border rounded-md p-4 max-w-[280px]">
          <Tabs defaultValue="a">
            <TabsList overflow="menu">
              <TabsTrigger value="a">總覽</TabsTrigger>
              <TabsTrigger value="b">成員</TabsTrigger>
              <TabsTrigger value="c">專案設定</TabsTrigger>
              <TabsTrigger value="d">通知</TabsTrigger>
              <TabsTrigger value="e">整合</TabsTrigger>
              <TabsTrigger value="f">API</TabsTrigger>
              <TabsTrigger value="g">計費</TabsTrigger>
              <TabsTrigger value="h">安全性</TabsTrigger>
            </TabsList>
            <WorkspaceTabContents />
          </Tabs>
        </div>
      </div>
    </div>
  ),
}

export const SpacingTokens: Story = {
  name: '間距設計變數',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>分頁之間的距離</H3>
        <Desc>字與字的距離 = <code>--layout-space-loose</code>(16px md / 24px lg density)——density-aware,跟著系統密度切換。TabsList 的 <code>gap</code> 本身是它減掉兩側焦點框的位置(各 4px),所以字與字仍是 16 / 24。</Desc>
      </div>

      <div>
        <H3>分頁內的間距</H3>
        <Desc>[startIcon] → [label] → [suffix]:slot 之間 <code>gap-2</code>(8px)。suffix 內 badge 和 endIcon 之間 <code>gap-1</code>(4px)。</Desc>
      </div>

      <div>
        <H3>焦點框留白</H3>
        <Desc>Trigger 左右各 4px(焦點框 2px + <code>--stack-gap</code> 2px),只為了鍵盤聚焦時往內畫的框離字 2px、不壓字;第一個 / 最後一個 trigger 往外借回 4px,selected underline(<code>::after</code> 兩端各縮 4px)仍剛好 fit label —— 平常畫面跟沒有這 4px 時一樣。trigger 之間的分隔靠 TabsList 的 gap,不是 padding(tabs.spec.md「焦點框不壓字」)。</Desc>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      {/* 段落之間 = tight(純文字 / 清單的內容之間,tutorial-page.tsx createTutorialRule 不給 examples 那一種) */}
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p>
          <strong>ARIA / 模式</strong>:繼承 Radix Tabs 的無障礙預設(role、aria-* 與鍵盤導覽),見{' '}
          <a href="https://www.radix-ui.com/primitives/docs/components/tabs#accessibility" target="_blank" rel="noopener noreferrer">Radix Tabs 的 Accessibility 說明</a>。
        </p>
        <div>
          <p><strong>鍵盤</strong>:</p>
          <TutorialList>
            <li>按 Tab 進入分頁列，左右鍵移動焦點，Home 和 End 前往首尾。</li>
            <li>預設移動焦點就切換分頁。手動模式下按 Enter 或空白鍵才切換。</li>
            <li>啟用排序時，按 Ctrl + Shift + Page Up 或 Page Down 左移或右移一格。拖曳時按 Esc 可取消。</li>
          </TutorialList>
        </div>
        <p>
          分頁的鍵盤焦點框畫在分頁列內側。內容面板另有自己的焦點框。
        </p>
      </div>
    </div>
  ),
}
