import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { zhTW } from 'date-fns/locale/zh-TW'
import type { DateRange } from 'react-day-picker'
import { DateGrid } from './date-grid'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/DateGrid/展示',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// Fixed local date keeps rendered states deterministic across run dates and time zones.
const STORY_TODAY = new Date(2026, 6, 15)
const storyDate = (day: number, monthOffset = 0) =>
  new Date(STORY_TODAY.getFullYear(), STORY_TODAY.getMonth() + monthOffset, day)

// ── Helpers ──────────────────────────────────────────────────────────────────

const Card = ({
  title,
  desc,
  children,
}: {
  title: string
  desc?: React.ReactNode
  children: React.ReactNode
}) => (
  // 區段標題 + 說明 = 共用 ExampleSection(標題 ↔ 說明 2px、標題區 → 內容 loose;A4 甲)
  <ExampleSection title={title} description={desc}>
    {/* 外框不加內距:DateGrid 每張月曆自己四周留內距(左右 --item-px、上下 --field-px,date-grid.tsx month),與 DatePicker 的 PopoverContent(不另加內距)是同一個單一內距 owner;
        單日 / 範圍兩則不在月曆下方放「已選…」讀數:產品裡的選取結果在呼叫端的欄位或報表上,不在月曆元件裡(user 2026-11-27 確認頁:
        「下面那幾張日期選單，最下面那行已選生日和查詢範圍不可能會在元件內出現吧？為何要這樣展示不現實的東西？」)*/}
    <div className="inline-flex bg-surface-raised border border-border rounded-md w-fit">
      {children}
    </div>
  </ExampleSection>
)

// ── Stories ──────────────────────────────────────────────────────────────────

// 測試專用:讀者在設計規格「狀態行為」並排比較單日、多日、區間三種選法;這一則給 date-grid-header-invariant.mjs(單月標頭)、
// row-suffix-first-line-invariant.mjs(換月鈕)與 visual-assertions.json 量。
export const Single: Story = {
  tags: ['test-only'],
  name: '單日 — 生日 / 到期日',
  render: () => {
    const [date, setDate] = useState<Date | undefined>(new Date(1995, 5, 12))
    return (
      <div>
        <Card
          title="選擇生日"
          desc="點另一個日期會更換生日，再點同一天可取消選取。"
        >
          <DateGrid
            mode="single"
            selected={date}
            onSelect={setDate}
            defaultMonth={date}
            today={STORY_TODAY}
            locale={zhTW}
          />
        </Card>
      </div>
    )
  },
}

export const Range: Story = {
  name: '範圍 — 分析時段 / 訂單範圍',
  render: () => {
    const [range, setRange] = useState<DateRange | undefined>({
      from: storyDate(25),
      to: storyDate(7, 1),
    })
    return (
      <Card
        title="營收報表時段"
        desc="這是日期選擇器打開後的月曆，選出要納入營收的起訖日。"
      >
        <DateGrid
          mode="range"
          selected={range}
          onSelect={setRange}
          defaultMonth={range?.from ?? STORY_TODAY}
          today={STORY_TODAY}
          locale={zhTW}
          numberOfMonths={2}
        />
      </Card>
    )
  },
}

// 日期選擇器打開後的那張月曆,今天以前不能選(disabled)。產品用 DatePicker,不直接放 DateGrid(date-grid.spec.md「定位」)
export const Inline: Story = {
  name: '不能選的日子 — 專案截止日',
  render: () => {
    const [deadline, setDeadline] = useState<Date | undefined>(storyDate(20))
    return (
      <Card title="專案截止日" desc="這是日期選擇器打開後的月曆，今天以前的日期不能選。">
        <DateGrid
          mode="single"
          selected={deadline}
          onSelect={setDeadline}
          defaultMonth={STORY_TODAY}
          today={STORY_TODAY}
          locale={zhTW}
          disabled={{ before: STORY_TODAY }}
        />
      </Card>
    )
  },
}
