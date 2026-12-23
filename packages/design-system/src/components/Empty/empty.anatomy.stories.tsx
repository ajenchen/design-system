// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:(2026-12-01 複查仍成立:empty.tsx 仍無 size / variant prop、emptyMeta 的 variants / sizes 皆空、狀態只有 default / disabled)
//   ColorMatrix N/A — Empty 是純 layout pattern,色彩固定(title foreground、
//     description fg-secondary / fg-muted、Avatar 48px neutral),無 variant ×
//     state 色彩。
//   SizeMatrix N/A — 不提供 size prop;外觀由有沒有圖示、標題、按鈕決定,在
//     Inspector 切換。
//   StateBehavior N/A — Empty 是純展示 layout,本身無 hover / focus / active /
//     selected 互動狀態。互動由 action slot 的 Button 提供,屬 Button 元件範疇。
//     例外:disabled context state(disabled prop,2026-06-03 加)非互動但元件支援——
//     title / description / icon glyph 轉 text-fg-disabled(供 FileUpload disabled 消費)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox, Search, FileText, FolderOpen, Bell, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Empty } from './empty'
import { Button } from '@/design-system/components/Button/button'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

// 範例裡的按鈕做它說的那件事(稽核 L020;user 2026-09-08 F-S2 看得到的按鈕都要能動)
const done = (title: string) => () => toast({ variant: 'success', title })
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
    <ExampleStack>
      <ExampleSection title="空狀態結構" description="說明必填。圖示、標題和動作可依情境省略。">
        <div className="border border-border rounded-md px-[var(--layout-space-loose)]">
          <Empty
            placement="framed"
            icon={Users}
            title="還沒有團隊成員"
            description="把邀請連結傳給同事，加入後名單就會顯示在這裡。"
            action={<Button variant="primary" onClick={copyInviteLink}>複製邀請連結</Button>}
          />
        </div>
      </ExampleSection>

      <ExampleSection title="內容與間距">
        <DocTable>
            <thead><tr><Th>Slot</Th><Th>可選</Th><Th>Typography</Th><Th>上方間距</Th></tr></thead>
            <tbody>
              <tr><Td mono>icon</Td><Td>選填</Td><Td>Avatar 48px neutral + icon</Td><Td>—</Td></tr>
              <tr><Td mono>title</Td><Td>選填</Td><Td>16px font-medium centered</Td><Td>icon → 文字固定 16px(mb-4)</Td></tr>
              <tr><Td mono>description</Td><Td>必填</Td><Td>預設 14px，lg 列內為 16px。有標題或操作時用 fg-secondary，否則用 fg-muted</Td><Td mono>--item-gap-label-desc-reading-lg(2px,title body-lg)</Td></tr>
              <tr><Td mono>action</Td><Td>選填</Td><Td>CTA Button</Td><Td>固定 24px(mt-6)</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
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
    title: { control: 'text', description: '標題。清空就不顯示' },
    description: { control: 'text', description: '說明文字（必填）' },
    withAction: { control: 'boolean', description: '顯示操作按鈕' },
    actionLabel: { control: 'text', description: '操作按鈕的文字' },
  },
  render: (args) => {
    const icon = ICON_OPTIONS[args.iconKey]
    return (
      <ExampleSection description="切換圖示和按鈕，或清空標題。標題和按鈕都拿掉時，說明改用較淡的 fg-muted，有沒有圖示不影響。">
        <div className="border border-border rounded-md px-[var(--layout-space-loose)] max-w-md">
          <Empty
            placement="framed"
            icon={icon}
            title={args.title || undefined}
            description={args.description}
            action={args.withAction ? <Button variant="primary" onClick={done(`已完成「${args.actionLabel}」`)}>{args.actionLabel}</Button> : undefined}
          />
        </div>
      </ExampleSection>
    )
  },
}

export const ScenarioMatrix: Story = {
  name: '上下位置',
  render: () => (
    <ExampleStack>
      {/* 位置的正本是 empty.spec.md「垂直定位」那一張表,這裡只列讀者要選的寫法 */}
      <ExampleSection
        title="先看那一塊的上下兩邊"
        description="上下都是畫出來的邊，提示放正中間。有一邊不是，就靠上。上下留白由 Empty 或外層元件給，不要自己再加。"
      >
        <DocTable>
          <thead><tr><Th>放在哪裡</Th><Th>位置</Th><Th>寫法</Th></tr></thead>
          <tbody>
            <tr><Td>高度固定的區域，上下都有框線</Td><Td>正中間</Td><Td><code>placement="framed"</code></Td></tr>
            <tr><Td>上方還有搜尋框、邀請欄或表單</Td><Td>靠上</Td><Td><code>placement="page"</code></Td></tr>
            <tr><Td>沒有外框的頁面區段</Td><Td>靠上</Td><Td><code>placement="page"</code></Td></tr>
            <tr><Td>表格、區塊卡片</Td><Td>高度跟著內容，上下留白相同</Td><Td>表格放進 <code>emptyState</code>，卡片用 <code>placement="framed"</code></Td></tr>
            <tr><Td>對話框、側邊面板、整頁 404 或 403，裡面只有空狀態</Td><Td>由外層決定</Td><Td>直接放 Empty，不用寫 <code>placement</code></Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection
        title="頁面區段的初次引導"
        description={<>沒有外框的區段靠上排列，用 <code>placement="page"</code>，上下各留 2 × <code>--layout-space-bottom</code>。</>}
      >
        <Empty
          placement="page"
          icon={FileText}
          title="還沒有專案"
          description="建立第一個專案，開始追蹤任務。"
          action={<Button variant="primary" onClick={done('專案已建立')}>建立專案</Button>}
        />
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>整頁 404 或 403 用 <code>titleAs="h1"</code>，頁面區段可用 <code>titleAs="h2"</code>。需要區域名稱時，替外層 section 加上 aria-label。</li>
        <li>搜尋或篩選讓結果變空時，替結果外層加上 <code>aria-live="polite"</code>，並在標題寫出搜尋詞。</li>
        <li>空狀態本身不取得焦點，按 Tab 可以移到操作按鈕。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
