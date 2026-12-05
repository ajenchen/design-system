// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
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
// Preserve the end-of-month → next-month deadline scenario without wall-clock drift.
const INLINE_TODAY = new Date(2026, 6, 31)
const INLINE_DEADLINE = new Date(2026, 7, 5)

// ── Helpers ──────────────────────────────────────────────────────────────────

const Card = ({
  title,
  desc,
  children,
}: {
  title: string
  desc?: string
  children: React.ReactNode
}) => (
  // 區段標題 + 說明 = 共用 ExampleSection(標題 ↔ 說明 2px、標題區 → 內容 loose;A4 甲)
  <ExampleSection title={title} description={desc}>
    {/* 外框不加內距:DateGrid 每張月曆自己四周留內距(左右 --item-px、上下 --field-px,date-grid.tsx month),與 DatePicker 的 PopoverContent(不另加內距)是同一個單一內距 owner;
        行內小卡的標題列同樣用 --item-px 內縮,不再另加間距。
        單日 / 多日 / 範圍三則不在月曆下方放「已選…」讀數:產品裡的選取結果在呼叫端的欄位或報表上,不在月曆元件裡(user 2026-11-27 確認頁:
        「下面那幾張日期選單，最下面那行已選生日和查詢範圍不可能會在元件內出現吧？為何要這樣展示不現實的東西？」)*/}
    <div className="inline-flex bg-surface-raised border border-border rounded-md w-fit">
      {children}
    </div>
  </ExampleSection>
)

const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'short', day: 'numeric' }).format(d)

// ── Stories ──────────────────────────────────────────────────────────────────

/**
 * Single mode — 生日 / 到期日等單日選擇(Google Calendar 新增事件日期、
 * Stripe 發票到期日輸入)。最常用的 mode,DatePicker 消費此模式。
 */
export const Single: Story = {
  name: '單日 — 生日 / 到期日',
  render: () => {
    const [date, setDate] = useState<Date | undefined>(new Date(1995, 5, 12))
    return (
      <div>
        <Card
          title="選擇生日"
          desc="使用者設定頁填寫個人資料時的生日欄位,對標 Notion / Google Account。單日選擇,點新日取代舊選。"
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

/**
 * Multiple mode — event 報名多日(Luma RSVP 活動可參加日、
 * Notion project 可用日標記)。不連續多選。
 */
export const Multiple: Story = {
  name: '多日 — 活動可參加日期',
  render: () => {
    const [dates, setDates] = useState<Date[]>([
      storyDate(8),
      storyDate(15),
      storyDate(22),
    ])
    return (
      <div>
        <Card
          title="活動可參加日期"
          desc="參考 Luma / Calendly — 受邀者勾選所有能參加的日期,主辦方彙整後決定最終日期。不連續多選,點已選日即取消。"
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
      </div>
    )
  },
}

/**
 * Range mode — 訂單日期範圍(Stripe dashboard 分析時段、
 * Vercel Analytics 報表期間、Airbnb 訂房 check-in/check-out)。
 */
export const Range: Story = {
  name: '範圍 — 分析時段 / 訂單範圍',
  render: () => {
    const [range, setRange] = useState<DateRange | undefined>({
      from: storyDate(1),
      to: storyDate(14),
    })
    return (
      <div>
        <Card
          title="營收報表時段"
          desc="參考 Stripe Dashboard / Vercel Analytics — 選擇查詢的起訖日。第一次點擊設起日,第二次點擊設迄日,中間自動填滿。"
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
      </div>
    )
  },
}

/**
 * Inline widget — 直接嵌在 dashboard card 內(Linear project deadline widget、
 * Notion sidebar 行事曆小卡)。不透過 popup,頁面常駐顯示。
 */
export const Inline: Story = {
  name: '行內 — 儀表板小卡',
  parameters: { docs: { description: { story: '月曆外面那圈框只是示範用的卡片框,DateGrid 本身不帶外框;實際放進儀表板時由所在的卡片或面板提供外框。' } } },
  render: () => {
    const [deadline, setDeadline] = useState<Date | undefined>(
      INLINE_DEADLINE,
    )
    return (
      <div>
        <Card
          title="專案截止日 widget"
          desc="參考 Linear / Height — 專案側欄的 deadline 選擇器,常駐顯示不需點開浮層。DateGrid 是 inline primitive,不自包 Popover。"
        >
          <div className="flex flex-col w-fit">
            <div className="flex items-center justify-between px-[var(--item-px,var(--field-px))] pt-[var(--item-px,var(--field-px))]">
              <span className="text-caption text-fg-muted">專案截止日</span>
              <span className="text-caption font-medium text-foreground">
                {deadline ? formatDate(deadline) : '未設定'}
              </span>
            </div>
            <DateGrid
              mode="single"
              selected={deadline}
              onSelect={setDeadline}
              defaultMonth={deadline ?? INLINE_TODAY}
              today={INLINE_TODAY}
              locale={zhTW}
              disabled={{ before: INLINE_TODAY }}
            />
          </div>
        </Card>
      </div>
    )
  },
}
