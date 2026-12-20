import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pagination } from './pagination'
import { I18nProvider, type I18nLabels } from '@/design-system/lib/i18n/i18n-context'

const meta: Meta<typeof Pagination> = {
  title: 'Design System/Components/Pagination/展示',
  component: Pagination,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '讓使用者在離散資料頁之間前後移動或直接跳頁，並保留目前頁位置。資料量需要分頁載入或 URL 可定位頁碼時使用；連續探索內容可改用載入更多。' } },
  },
}
export default meta
type Story = StoryObj<typeof Pagination>

/* ── 預設 ── */
export const Default: Story = {
  name: '預設',
  render: () => {
    const [page, setPage] = React.useState(3)
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          客服工單佇列:共 128 筆、每頁 20 筆 → 7 頁。
        </p>
        <Pagination total={128} page={page} onPageChange={setPage} />
      </div>
    )
  },
}

/* ── 完整形態(資訊左、操作右) ── */
export const FullBar: Story = {
  name: '完整形態',
  render: () => {
    const [page, setPage] = React.useState(1)
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          搜尋結果頁:顯示總筆數 + 每頁筆數選單,左資訊右操作;換每頁筆數會自動回第 1 頁。
        </p>
        <Pagination
          total={85}
          page={page}
          onPageChange={setPage}
          showTotal
          pageSizeOptions={[10, 20, 50]}
        />
      </div>
    )
  },
}

/* ── 換字(多語介面) ── */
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
  name: '換字(多語介面)',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <p className="text-caption text-fg-muted">
        跨國客服的工單佇列:各語系產品用 I18nProvider 換掉「第 x–y 筆」與「N 筆/頁」。每頁筆數選單依內容寬,換成較長的字也不截斷。
      </p>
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

/* ── 窄容器階梯 ── */
/**
 * 同一份分頁列放進五個固定寬度的容器 —— 每一階砍掉的都**不是導覽模型本身**,所以數字頁碼
 * 一路活到最窄:先收「每頁筆數」(設定),再把格位 7 → 5(同一模式、視窗變小),
 * 最後收「第 x–y 筆」(opt-in 資訊)。**資訊文字永遠不會超過一行** —— 階梯在它需要換行之前
 * 就先砍別的。砍無可砍時整條橫向可捲,不換行也不截斷。
 *
 * 量的是**容器**不是視窗:表格被側欄擠窄時,視窗可能還有 1440px,視窗斷點在那個情境不會動。
 */
export const NarrowLadder: Story = {
  name: '窄容器階梯',
  render: () => {
    const widths = [600, 480, 400, 300, 200]
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          由寬到窄:完整 → 收每頁筆數 → 格位 7 變 5 → 收資訊文字 → 橫向可捲。
        </p>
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
      </div>
    )
  },
}

/* ── 大量頁數摺疊 ── */
export const ManyPages: Story = {
  name: '大量頁數摺疊',
  render: () => {
    const [page, setPage] = React.useState(42)
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          商品 SKU 目錄 10,000 筆 / 每頁 20 = 500 頁:恆 ≤ 7 格位、雙側 … 摺疊(boundary/sibling
          = 1/1,MUI 預設同款);… 為純指示不可點。翻到頭尾附近時摺疊自動變單側。
        </p>
        <Pagination total={10000} page={page} onPageChange={setPage} />
      </div>
    )
  },
}

/* ── 邊界狀態(R3 hasInteractiveStates) ── */
export const States: Story = {
  name: '邊界狀態',
  render: () => {
    const [first, setFirst] = React.useState(1)
    const [last, setLast] = React.useState(7)
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">第一頁 — 上一頁按鈕 disabled</p>
          <Pagination total={128} page={first} onPageChange={setFirst} />
        </div>
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">最後一頁 — 下一頁按鈕 disabled</p>
          <Pagination total={128} page={last} onPageChange={setLast} />
        </div>
        <div>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">
            單頁(total ≤ pageSize)— 照常渲染保持版面穩定(Ant hideOnSinglePage=false + MUI 同);
            total=0 則整個不渲染
          </p>
          <Pagination total={15} defaultPage={1} />
        </div>
      </div>
    )
  },
}
