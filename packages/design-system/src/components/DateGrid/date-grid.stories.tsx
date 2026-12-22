import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { zhTW } from 'date-fns/locale/zh-TW'
import type { DateRange } from 'react-day-picker'
import { DateGrid } from './date-grid'
import { CalendarDateNavigator } from '@/design-system/components/Calendar/calendar-date-navigator'
import { ExampleSection, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        單日 / 多日 / 範圍三則不在月曆下方放「已選…」讀數:產品裡的選取結果在呼叫端的欄位或報表上,不在月曆元件裡(user 2026-11-27 確認頁:
        「下面那幾張日期選單，最下面那行已選生日和查詢範圍不可能會在元件內出現吧？為何要這樣展示不現實的東西？」)*/}
    <div className="inline-flex bg-surface-raised border border-border rounded-md w-fit">
      {children}
    </div>
  </ExampleSection>
)

// ── Stories ──────────────────────────────────────────────────────────────────

export const Single: Story = {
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

export const Multiple: Story = {
  name: '多日 — 活動可參加日期',
  render: () => {
    const [dates, setDates] = useState<Date[]>([
      storyDate(8),
      storyDate(15),
      storyDate(22),
    ])
    return (
      <Card
        title="活動可參加日期"
        desc="選出所有能出席的日子。再點一次即可取消當天。"
      >
        <DateGrid
          mode="multiple"
          selected={dates}
          onSelect={(d) => setDates(d ?? [])}
          defaultMonth={STORY_TODAY}
          today={STORY_TODAY}
          locale={zhTW}
        />
      </Card>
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
        desc="比較相鄰兩個月，選出要納入營收的起訖日。"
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

// 常駐月曆 = CalendarDateNavigator(內部就是本元件,date-grid.spec.md「何時用」);產品不直接放 DateGrid,所以這一則示範 DS 自己怎麼用它。
export const Inline: Story = {
  name: '常駐 — 行事曆側欄的小月曆',
  render: () => {
    const [referenceDate, setReferenceDate] = useState(STORY_TODAY)
    return (
      <Card
        title="行事曆側欄的小月曆"
        desc={<>點某一天，選取會移到那一天。左右箭頭只翻月份。和主行事曆放在一起的樣子，見<StoryLink kind="Design System/Components/Calendar/展示" name="側欄:導覽小月曆與來源">行事曆側欄</StoryLink>。</>}
      >
        <CalendarDateNavigator referenceDate={referenceDate} onReferenceDateChange={setReferenceDate} today={STORY_TODAY} />
      </Card>
    )
  },
}
