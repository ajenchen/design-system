import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pagination } from './pagination'
import { I18nProvider, type I18nLabels } from '@/design-system/lib/i18n/i18n-context'

const meta: Meta<typeof Pagination> = {
  title: 'Design System/Components/Pagination/展示',
  component: Pagination,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '使用者要跳到指定頁或回頭找資料時，用頁碼標示位置。只要接著往下讀的通知清單，可在末尾載入更多。' } },
  },
}
export default meta
type Story = StoryObj<typeof Pagination>

export const Default: Story = {
  name: '客服工單翻頁',
  render: () => {
    const [page, setPage] = React.useState(3)
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">待處理工單 · 第 {(page - 1) * 20 + 1}–{Math.min(page * 20, 128)} 筆</p>
        <Pagination total={128} page={page} onPageChange={setPage} />
      </div>
    )
  },
}

export const FullBar: Story = {
  name: '調整每頁筆數',
  parameters: { docs: { description: { story: '把每頁筆數改為 50，搜尋結果會從第一筆重新顯示。' } } },
  render: () => <Pagination total={85} defaultPage={3} showTotal pageSizeOptions={[10, 20, 50]} />,
}

// 產品自帶字表:I18nProvider 的 pagination 那一組(lib/i18n/README.md「Fallback chain」;range / pageSizeOption 是帶數字的函式)。
// 英文那一份是 workspace Message Center 實際用的「20 per page」(2026-12-20 BL-751 回報);德文 / 日文是常見的後台用字。
const LOCALIZED_QUEUES: { locale: string; queue: string; labels: I18nLabels }[] = [
  {
    locale: 'English',
    queue: 'Message Center 收件匣',
    labels: { pagination: { label: 'Pagination', previous: 'Previous page', next: 'Next page', pageSize: 'Items per page', range: (s: number, e: number, t: number) => `${s}–${e} of ${t} messages`, pageSizeOption: (n: number) => `${n} per page` } },
  },
  {
    locale: 'Deutsch',
    queue: '德國分公司客服工單',
    labels: { pagination: { label: 'Seitennavigation', previous: 'Vorherige Seite', next: 'Nächste Seite', pageSize: 'Einträge pro Seite', range: (s: number, e: number, t: number) => `${s}–${e} von ${t} Tickets`, pageSizeOption: (n: number) => `${n} Einträge pro Seite` } },
  },
  {
    locale: '日本語',
    queue: '日本分公司客服工單',
    labels: { pagination: { label: 'ページ送り', previous: '前のページ', next: '次のページ', pageSize: '1 ページの件数', range: (s: number, e: number, t: number) => `${t} 件中 ${s}–${e} 件`, pageSizeOption: (n: number) => `${n} 件 / ページ` } },
  },
]

export const LocalizedPageSize: Story = {
  name: '不同語系的筆數格式',
  parameters: { docs: { description: { story: '比較各語系的筆數順序。選單會隨選項文字調整寬度。' } } },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {LOCALIZED_QUEUES.map((q) => (
        <div key={q.locale} className="flex flex-col gap-[var(--layout-space-tight)]">
          <span className="text-caption text-fg-muted">{q.locale}・{q.queue}</span>
          <I18nProvider labels={q.labels}>
            <Pagination total={128} defaultPage={2} showTotal pageSizeOptions={[10, 20, 50, 100]} />
          </I18nProvider>
        </div>
      ))}
    </div>
  ),
}

export const NarrowLadder: Story = {
  name: '窄容器階梯',
  parameters: { docs: { description: { story: '容器愈窄，先隱藏每頁筆數選單，再減少相鄰頁碼、隱藏筆數資訊，最後收起首尾頁碼。目前頁和翻頁箭頭始終可見。' } } },
  render: () => {
    const widths = [600, 480, 400, 300, 200]
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        {widths.map((w) => (
          <div key={w} className="flex flex-col gap-[var(--layout-space-tight)]">
            <span className="text-caption text-fg-muted tabular-nums">容器 {w}px</span>
            {/* @layout-space-magic-ok: 量測框內距 8px(外寬 = 標示的容器寬,內距固定每一格的可用寬才可預期)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div style={{ width: w }} className="rounded-md border border-divider p-2">
              <Pagination total={128} defaultPage={5} showTotal pageSizeOptions={[10, 20, 50]} />
            </div>
          </div>
        ))}
      </div>
    )
  },
}

export const ManyPages: Story = {
  name: '在 500 頁商品中跳頁',
  parameters: { docs: { description: { story: '從第 42 頁跳到最後一頁，看看省略號如何移到一側。只有數字和箭頭能翻頁。' } } },
  render: () => <Pagination total={10000} defaultPage={42} />,
}

export const States: Story = {
  name: '最後一頁與單頁結果',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <Pagination total={128} defaultPage={7} showTotal />
      <Pagination total={15} showTotal />
    </div>
  ),
}
