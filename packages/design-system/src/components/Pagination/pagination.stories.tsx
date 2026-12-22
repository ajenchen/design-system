import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pagination } from './pagination'
import { I18nProvider, type I18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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
  args: { total: 128 },
  argTypes: { total: { name: '工單總筆數', options: [15, 128, 10000], control: 'select' } },
  parameters: {
    controls: { include: ['total'] },
    docs: { description: { story: '改成每頁 50 筆，確認頁碼回到第一頁。在 Controls 選 15 筆看單頁結果，或選 10,000 筆試著跳到末頁。' } },
  },
  render: ({ total }) => (
    <Pagination key={total} total={total} defaultPage={total === 10000 ? 42 : total > 20 ? 3 : 1} showTotal pageSizeOptions={[10, 20, 50]} />
  ),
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
        <ExampleGroup key={q.locale}>
          <ExampleCaption>{q.locale}・{q.queue}</ExampleCaption>
          <I18nProvider labels={q.labels}>
            {/* 比的是選單的字與寬:容器窄了會先收起選單(pagination.spec.md「窄容器階梯」第 1 階),手機寬留住放得下的寬、橫向捲 */}
            <WideFigure aria-label={q.queue}>
              <div className="min-w-[44rem]">
                <Pagination total={128} defaultPage={2} showTotal pageSizeOptions={[10, 20, 50, 100]} />
              </div>
            </WideFigure>
          </I18nProvider>
        </ExampleGroup>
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
          <ExampleGroup key={w}>
            <ExampleCaption>容器 {w}px</ExampleCaption>
            {/* @layout-space-magic-ok: 量測框內距 8px(外寬 = 標示的容器寬,內距固定每一格的可用寬才可預期)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 同值) */}
            <div style={{ width: w }} className="rounded-md border border-divider p-2">
              <Pagination total={128} defaultPage={5} showTotal pageSizeOptions={[10, 20, 50]} />
            </div>
          </ExampleGroup>
        ))}
      </div>
    )
  },
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const FullBar: Story = {
  name: '調整每頁筆數',
  tags: ['test-only'],
  render: () => <Pagination total={85} defaultPage={3} showTotal pageSizeOptions={[10, 20, 50]} />,
}
