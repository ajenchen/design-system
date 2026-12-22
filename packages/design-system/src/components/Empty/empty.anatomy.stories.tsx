// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:(2026-12-01 複查仍成立:empty.tsx 仍無 size / variant prop、emptyMeta 的 variants / sizes 皆空、狀態只有 default / disabled)
//   ColorMatrix N/A — Empty 是純 layout pattern,色彩固定(title foreground、
//     description fg-secondary / fg-muted、Avatar 48px neutral),無 variant ×
//     state 色彩。
//   SizeMatrix N/A — 不提供 size prop;由 slot 組合決定外觀,SlotCombinations
//     已涵蓋 4 種強度從 minimal 到 full。
//   StateBehavior N/A — Empty 是純展示 layout,本身無 hover / focus / active /
//     selected 互動狀態。互動由 action slot 的 Button 提供,屬 Button 元件範疇。
//     例外:disabled context state(disabled prop,2026-06-03 加)非互動但元件支援——
//     title / description / icon glyph 轉 text-fg-disabled(供 FileUpload disabled 消費)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox, Search, SearchX, FileText, FolderOpen, Bell, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Empty } from './empty'
import { Button } from '@/design-system/components/Button/button'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { orderColumns, type OrderRow } from '@/design-system/stories-helpers/data/order-table'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

// 範例裡的按鈕做它說的那件事(稽核 L020;user 2026-09-08 F-S2 看得到的按鈕都要能動)
const done = (title: string) => () => toast({ variant: 'success', title })
/** 「常見場景」Table 空資料:一筆訂單都沒有的訂單表(欄位同展示頁的訂單表) */
const NO_ORDERS: OrderRow[] = []
const copyInviteLink = async () => {
  try {
    await navigator.clipboard.writeText('https://app.example.com/invite/acme-design')
    toast({ variant: 'neutral', title: '邀請連結已複製' })
  } catch {
    toast({ variant: 'error', title: '無法存取剪貼簿,請改從瀏覽器網址列複製' })
  }
}

type InspectorArgs = {
  iconKey: 'none' | 'Inbox' | 'Search' | 'FileText' | 'FolderOpen' | 'Bell' | 'Users'
  title: string
  description: string
  withAction: boolean
  actionLabel: string
}

const ICON_OPTIONS: Record<string, LucideIcon | undefined> = {
  none: undefined,
  Inbox,
  Search,
  FileText,
  FolderOpen,
  Bell,
  Users,
}

const meta: Meta = {
  title: 'Design System/Components/Empty/設計規格',
  parameters: { layout: 'padded' },
  // 範例裡的按鈕跳 Toast:Toaster 是 app 層 Provider(toast.spec.md),放在 story 外層、不佔版面(同 Toast 設計原則頁)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<InspectorArgs>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>空狀態結構</H3>
        <Desc>說明必填。圖示、標題和動作可依情境省略。</Desc>
        <div className="border border-border rounded-md px-8">
          <Empty
            placement="framed"
            icon={Users}
            title="還沒有團隊成員"
            description="把邀請連結傳給同事，加入後名單就會顯示在這裡。"
            action={<Button variant="primary" onClick={copyInviteLink}>複製邀請連結</Button>}
          />
        </div>
      </div>

      <div>
        <H3>內容與間距</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Slot</Th><Th>可選</Th><Th>Typography</Th><Th>上方間距</Th></tr></thead>
            <tbody>
              <tr><Td mono>icon</Td><Td>選填</Td><Td>Avatar 48px neutral + icon</Td><Td>—</Td></tr>
              <tr><Td mono>title</Td><Td>選填</Td><Td>16px font-medium centered</Td><Td>icon → 文字固定 16px(mb-4)</Td></tr>
              <tr><Td mono>description</Td><Td>必填</Td><Td>預設 14px，lg 列內為 16px。有標題或操作時用 fg-secondary，否則用 fg-muted</Td><Td mono>--item-gap-label-desc-reading-lg(2px,title body-lg)</Td></tr>
              <tr><Td mono>action</Td><Td>選填</Td><Td>CTA Button</Td><Td>固定 24px(mt-6)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['icon', 'LucideIcon | ReactElement', '—', 'LucideIcon 自動包 Avatar 48px;ReactElement 原樣渲染(自訂 Avatar / img / CircularProgress)'],
                ['title', 'string', '—', '主要標題(16px medium)'],
                ['titleAs', 'h1 至 h6', 'span', '指定標題層級，不改變外觀'],
                ['placement', "'page' | 'framed'", '容器決定', '頁面區段用 page，有框區域用 framed'],
                ['description', 'string', '必填', '說明為何空白或下一步可以做什麼'],
                ['action', 'ReactNode', '—', '操作區'],
                ['disabled', 'boolean', 'false', '停用時標題、說明與圖示改用 fg-disabled'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '切換圖示與操作，或清空標題，觀察說明的字色和間距。',
      },
    },
  },
  args: {
    iconKey: 'Inbox',
    title: '收件匣已清空',
    description: '新訊息會顯示在這裡。',
    withAction: false,
    actionLabel: '重新整理',
  },
  argTypes: {
    iconKey: {
      control: 'select',
      options: ['none', 'Inbox', 'Search', 'FileText', 'FolderOpen', 'Bell', 'Users'],
      description: '選 none 隱藏圖示',
    },
    title: { control: 'text', description: '主要標題(留白則不渲染)' },
    description: { control: 'text', description: '說明文字（必填）' },
    withAction: { control: 'boolean', description: '是否顯示 操作按鈕' },
    actionLabel: { control: 'text', description: '操作按鈕 文字' },
  },
  render: (args) => {
    const icon = ICON_OPTIONS[args.iconKey]
    return (
      <div className="border border-border rounded-md px-8 max-w-md">
        <Empty
          placement="framed"
          icon={icon}
          title={args.title || undefined}
          description={args.description}
          action={args.withAction ? <Button variant="primary" onClick={done(`已完成「${args.actionLabel}」`)}>{args.actionLabel}</Button> : undefined}
        />
      </div>
    )
  },
}

export const ScenarioMatrix: Story = {
  name: '常見場景',
  render: () => (
    <ExampleStack>
      {/* 上下的位置由 DS 擺(empty.spec.md「垂直定位」那一張表,BL-357)。下面兩則各是表裡的一列:
          表格沒有資料 → 置中,DataTable emptyState,表格擺;頁面區段 → 靠上,placement="page",Empty 擺。兩則都不寫上下 class。 */}
      <div>
        <H3>Table 空資料</H3>
        <Desc>空狀態那一塊的四邊是表頭和表格的框,都是表格自己的邊 → 置中。寫法:放進 DataTable 的 <code>emptyState</code>,上下由表格給。</Desc>
        <DataTable columns={orderColumns} data={NO_ORDERS} getRowId={(r) => r.id} maxHeight="none" emptyState="還沒有訂單" />
      </div>

      <div>
        <H3>頁面區段的初次引導</H3>
        <Desc>無框區域靠上排列，使用 <code>placement="page"</code>，上下各留 2 × <code>--layout-space-bottom</code>。</Desc>
        <Empty
          placement="page"
          icon={FileText}
          title="還沒有專案"
          description="建立第一個專案，開始追蹤任務。"
          action={<Button variant="primary" onClick={done('專案已建立')}>建立專案</Button>}
        />
      </div>
    </ExampleStack>
  ),
}

export const SlotCombinations: Story = {
  name: '說明與圖示的組合',
  render: () => (
    <ExampleStack>
      <div>
        <H3>省略標題時，圖示直接接說明</H3>
        <Desc>加上圖示而沒有標題或按鈕時，說明仍使用 <code>fg-muted</code>。</Desc>
        <Empty placement="page" icon={SearchX} description="找不到「運費明細」，請縮短關鍵字再試一次。" />
      </div>
      <div>
        <H3>內容間距</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>關係</Th>
                <Th>間距來源</Th>
                <Th>數值</Th>
              </tr>
            </thead>
            <tbody>
              <tr><Td>icon → 文字</Td><Td mono>mb-4</Td><Td>固定 16px(展示性元件,不隨密度變)</Td></tr>
              <tr><Td>title → description</Td><Td mono>--item-gap-label-desc-reading-lg</Td><Td>2px(緊密配對,title=body-lg 16 + desc=body 14)</Td></tr>
              <tr><Td>description → action</Td><Td mono>mt-6</Td><Td>固定 24px(展示性元件,不隨密度變)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <TutorialList>
        <li>整頁 404 或 403 用 <code>titleAs="h1"</code>，頁面區段可用 <code>titleAs="h2"</code>。需要區域名稱時，替外層 section 加上 aria-label。</li>
        <li>搜尋結果變動時，可在結果容器設定 <code>aria-live="polite"</code>，說明中帶上搜尋詞。表格也可以用 aria-describedby 連到空狀態文字。</li>
        <li>空狀態本身不取得焦點，按 Tab 可以移到操作按鈕。</li>
      </TutorialList>
    </div>
  ),
}
