// @principles-rationale: Merged WhenToUse + CalendarVsDatePickerRule + NotAnEventViewRule
// into a single `UsageGuidance` story (3 sections) per 2026-04-26 user mandate to
// consolidate decision-related stories. ModeRule / VisualTokenRule / LocaleRule kept.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { zhTW } from 'date-fns/locale/zh-TW'
import { enGB } from 'date-fns/locale/en-GB'
import { DateGrid } from './date-grid'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Internal/DateGrid/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// Fixed local date keeps rendered states deterministic across run dates and time zones.
const STORY_TODAY = new Date(2026, 6, 15)
const storyDate = (day: number) =>
  new Date(STORY_TODAY.getFullYear(), STORY_TODAY.getMonth(), day)

const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// 一則範例 + 它的說明(說明在上):組內 tight 由 ExampleGroup 擁有,說明一律 ExampleCaption(2026-10-20 T6:原本是本頁自抄的 span 說明)
const Demo = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <ExampleGroup className="min-w-0">
    <ExampleCaption>{title}</ExampleCaption>
    {/* 外框不加內距:DateGrid 每張月曆自己四周留內距(左右 --item-px、上下 --field-px,date-grid.tsx month),與 DatePicker 的 PopoverContent(不另加內距)是同一個單一內距 owner */}
    <div className="bg-surface-raised border border-border rounded-md w-fit">{children}</div>
  </ExampleGroup>
)

// ── Stories ──────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [date, setDate] = useState<string | null>('2026-07-20')

    return (
      <TutorialPage>
        <UsageSection kind="when">
          <p>DateGrid 是 DatePicker 內部的月曆。排班時要一直對照整月，可把月曆留在<StoryLink kind="Design System/Internal/DateGrid/展示" name="行內 — 儀表板小卡">儀表板小卡</StoryLink>中。</p>
        </UsageSection>
        <UsageSection kind="whenNot">
          <p>要看同一天有哪些會議，用 Calendar 呈現事件。行事曆側欄若只負責跳到某天，用 CalendarDateNavigator。</p>
        </UsageSection>
        <UsageSection kind="siblings">
          <TutorialRule title="表單只需顯示一個日期" note="用 DatePicker 讓使用者在修改時才展開月曆。只讀日期可直接顯示文字。">
            <Demo title="訂閱續約日">
              <div className="w-[220px] box-content p-[var(--item-px,var(--field-px))]">
                <DatePicker value={date} onChange={setDate} aria-label="訂閱續約日" />
              </div>
            </Demo>
          </TutorialRule>
        </UsageSection>
      </TutorialPage>
    )
  },
}

export const ModeRule: Story = {
  name: '單日、多日或連續範圍',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>只存一天，用 <code>single</code>。更改<StoryLink kind="Design System/Internal/DateGrid/展示" name="單日 — 生日 / 到期日">生日</StoryLink>會取代舊值。</li>
        <li>中間可以跳過幾天，用 <code>multiple</code>。例如只在週三有空，逐一選出<StoryLink kind="Design System/Internal/DateGrid/展示" name="多日 — 活動可參加日期">能參加活動的日子</StoryLink>。</li>
        <li>中間每天都算，用 <code>range</code>。選<StoryLink kind="Design System/Internal/DateGrid/展示" name="範圍 — 分析時段 / 訂單範圍">報表期間</StoryLink>只需指定兩端。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const VisualTokenRule: Story = {
  name: '辨認今天、已選日和停用日',
  render: () => {
    const [delivery, setDelivery] = useState<Date | undefined>(storyDate(18))
    return (
      <TutorialPage>
        <TutorialRule
          title="把今天和選定的日期分開標示"
          note="今天固定有底線，實心底色跟著選取移動。試著把到貨日改成今天，兩個標記都會保留。"
        >
          <Demo title="預計到貨日（今天是 7 月 15 日，之前的日期不可選）">
            <DateGrid
              mode="single"
              selected={delivery}
              onSelect={setDelivery}
              defaultMonth={STORY_TODAY}
              today={STORY_TODAY}
              locale={zhTW}
              disabled={{ before: STORY_TODAY }}
            />
          </Demo>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const LocaleRule: Story = {
  name: '語系與每週第一天',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="依地區決定每週從哪一天開始"
        note="同一個月，台灣習慣把星期日放在第一欄，英國則從星期一開始。沿用產品的地區設定，避免同一頁的月曆錯開一欄。"
      >
        <Demo title="台灣（zh-TW）">
          <DateGrid mode="single" defaultMonth={STORY_TODAY} today={STORY_TODAY} locale={zhTW} />
        </Demo>
        <Demo title="英國（en-GB）">
          <DateGrid mode="single" defaultMonth={STORY_TODAY} today={STORY_TODAY} locale={enGB} />
        </Demo>
      </TutorialRule>
    </TutorialPage>
  ),
}
