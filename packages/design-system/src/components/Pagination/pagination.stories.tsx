import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pagination } from './pagination'
import { I18nProvider, type I18nLabels } from '@/design-system/lib/i18n/i18n-context'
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
  argTypes: { total: { name: '工單總筆數', options: [15, 128, 10000], control: { type: 'select', labels: { 10000: '10,000' } } } },
  parameters: {
    controls: { include: ['工單總筆數'] },
    docs: { description: { story: '改成每頁 50 筆，確認頁碼回到第一頁。在 Controls 選 15 筆，只有一頁時分頁列仍會顯示。選 10,000 筆，試著跳到末頁。' } },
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

// 全庫「介面換成別的語言」只在這一則示範(lib/i18n/README.md「Usage」「帶參數的句子 = 函式」);別的元件屬性表寫到 I18nProvider 時連到這裡。
// pagination-narrow-ladder-invariant.mjs P6 也量這一則:三份選單的字都不截斷。
export const LocalizedPageSize: Story = {
  name: '換成其他語言',
  parameters: { docs: { description: { story: '元件內建的字是中文。換語言時在產品最外層包一次 `I18nProvider`，把各元件的字放進 `labels`，畫面上的字和螢幕閱讀器念的名稱會一起換，沒給的字維持中文。英文可直接用 `EN_US_LABELS`。只改這一列時，直接傳分頁列的 `labels`。帶數字的句子要傳函式，因為各語言的數字位置不同，例如日文先寫總筆數。日期的寫法另外用元件的 `locale` 設定。' } } },
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {LOCALIZED_QUEUES.map((q) => (
        <ExampleGroup key={q.locale}>
          <ExampleCaption>{q.locale}・{q.queue}</ExampleCaption>
          <I18nProvider labels={q.labels}>
            <Pagination total={128} defaultPage={2} showTotal pageSizeOptions={[10, 20, 50, 100]} />
          </I18nProvider>
        </ExampleGroup>
      ))}
    </div>
  ),
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const FullBar: Story = {
  name: '調整每頁筆數',
  tags: ['test-only'],
  render: () => <Pagination total={85} defaultPage={3} showTotal pageSizeOptions={[10, 20, 50]} />,
}
