import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Chip, ChipGroup } from './chip'
import { Badge } from '@/design-system/components/Badge/badge'
import { AgentMessage } from '@/design-system/components/AgentPanel/agent-panel'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import type { FileInfo } from '@/design-system/components/FileViewer/file-viewer-types'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta<typeof ChipGroup> = {
  title: 'Design System/Components/Chip/展示',
  tags: ['autodocs'],
  component: ChipGroup,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '用一組 Chip 篩選文章或任務，可多選，也能限定單選。只顯示分類用 Tag。點擊附件要直接開啟檔案時，用 assist 模式。' } },
  },
}
export default meta

type Story = StoryObj<typeof ChipGroup>

export const SingleSelection: Story = {
  name: '單選',
  parameters: { docs: { description: { story: '任務一次只看一種狀態。切換到「進行中」時，「全部」會取消選取。再按一次「進行中」，會回到「全部」。數字表示各組的任務數。' } } },
  render: () => {
    const [value, setValue] = useState('all')
    return (
      <ChipGroup type="single" value={value} onValueChange={(v) => setValue((v as string) || 'all')}>
        <Chip value="all" badge={<Badge count={24} />}>全部</Chip>
        <Chip value="active" badge={<Badge count={3} />}>進行中</Chip>
        <Chip value="done" badge={<Badge count={21} />}>已完成</Chip>
      </ChipGroup>
    )
  },
}

// 標準圖(visual-assertions.json)與 agent-message-overflow-invariant.mjs 都開這一則;讀者看設計規格「狀態行為」
export const Default: Story = {
  name: '多選',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '文章可以同時符合多個分類。再按一次就取消，也能一個都不選。' } } },
  render: () => {
    const [value, setValue] = useState<string[]>(['TypeScript'])
    return (
      <ChipGroup type="multiple" value={value} onValueChange={setValue}>
        <Chip value="JavaScript">JavaScript</Chip>
        <Chip value="TypeScript">TypeScript</Chip>
        <Chip value="Python">Python</Chip>
        <Chip value="Rust">Rust</Chip>
        <Chip value="Go">Go</Chip>
      </ChipGroup>
    )
  },
}

// ── 單選 + 放不下時的選單(2026-11-27)──
// 單選的溢出選單 = 一般選單項 + 選中底色、選了就關(同分頁溢出選單),不是勾選框 —— item-anatomy.spec.md 規則 B;
// 多選的選單(設計原則「layout」那則)才是勾選項。scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs 的 CH 情境量這一則。
const KB_CATEGORIES = [
  ['all', '全部'], ['release', '產品公告'], ['design', '設計規範'], ['eng', '工程筆記'],
  ['case', '客戶案例'], ['security', '資安通報'], ['hr', '人資公告'], ['finance', '財務報表'],
] as const

// 只供量測(dropdown-menu-keyboard-invariant.mjs 量單選選單的鍵盤):讀者看設計原則「超出處理:換行 vs 捲動 vs 選單」
export const SingleSelectionMenu: Story = {
  name: '單選:放不下時的選單',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '試著從右側選單選取最末一個分類。選單會收起，選取的分類會捲到可見位置。' } } },
  render: () => {
    const [value, setValue] = useState('design')
    return (
      <div className="max-w-80">
        <ChipGroup type="single" layout="menu" value={value} onValueChange={(v) => v && setValue(v as string)}>
          {KB_CATEGORIES.map(([v, label]) => <Chip key={v} value={v}>{label}</Chip>)}
        </ChipGroup>
      </div>
    )
  },
}

// assist 分支(2026-09-02):按鈕語意、可獨立使用——智慧代理訊息內的附件開啟(真實消費場景)。
// 直接渲染消費端 AgentMessage(使用者訊息氣泡 + 附件列),不手抄它的內距 / 附件列間距(那兩個值的主人是 agent-panel.tsx 的 AgentMessage)。
// 點附件 = 開 FileViewer 看那個檔(稽核 M025「附件 Chip 點開 FileViewer」)。
const ATTACHMENTS: FileInfo[] = [
  { id: 'backlog', url: 'https://picsum.photos/seed/sprint-42-backlog/1200/800', name: 'sprint-42-backlog.csv', mimeType: 'text/csv', size: 18_400 },
  { id: 'rules', url: 'https://picsum.photos/seed/schedule-rules/1200/800', name: '排程規則.md', mimeType: 'text/markdown', size: 3_200 },
]

// 附件在別的網域 → 必須自己接 onDownload(file-viewer.spec.md「右 Action」);預設做法只會另開分頁。範例沒有真的檔案可存,跳通知代替(同 FileViewer 範例)。
const startDownload = (file: FileInfo) => { toast({ title: `已開始下載 ${file.name}` }) }

export const AssistAttachments: Story = {
  name: '按鈕語意附件',
  parameters: {
    docs: { description: { story: '按一下附件即可預覽檔案，沒有選取狀態。下載以通知模擬。' } },
  },
  render: () => {
    const [open, setOpen] = useState(false)
    const [index, setIndex] = useState(0)
    return (
      <div className="max-w-xs">
        <AgentMessage
          role="user"
          attachments={ATTACHMENTS.map((f) => ({ id: f.id, label: f.name }))}
          onAttachmentClick={(attachment) => {
            setIndex(Math.max(0, ATTACHMENTS.findIndex((f) => f.id === attachment.id)))
            setOpen(true)
          }}
        >
          把這份待辦按優先級重排,衝突的排程幫我標出來。
        </AgentMessage>
        <FileViewer files={ATTACHMENTS} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} onDownload={startDownload} />
        <Toaster />
      </div>
    )
  },
}
