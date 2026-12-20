// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse into single 使用指引 story per refactor task (2026-04-26)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DatePicker } from './date-picker'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/DatePicker/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveDatePicker({ value: initial, ...rest }: React.ComponentProps<typeof DatePicker>) {
  const [value, setValue] = React.useState(initial)
  return <DatePicker {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-xs' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>表單要記錄哪一天，用 DatePicker。訂房的入住和退房日彼此有先後關係，用 <StoryLink kind="Design System/Components/DatePicker/展示" name="訂機票與住宿的起訖日期">DatePicker.Range</StoryLink> 在同一張月曆選起訖。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>要安排一整週的會議，用 Calendar 瀏覽事件。只要原樣輸入日期字串，例如測試 API 的輸入格式，用 Input。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>每天下午三點提醒，用 TimePicker 選時間。</li>
          <li>只在 5 月 15 日下午三點提醒，開啟 DatePicker 的 <code>showTime</code>，一次指定日期和時間。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CalendarRule: Story = {
  name: '選完就套用或再確認',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="依改錯日期的影響決定是否確認"
        note="容易更改的查詢條件，選完即可套用。會影響計費的合約日期，先讓使用者核對。"
      >
        <LiveDatePicker value="2026-05-15" aria-label="訂單查詢日" />
        <ExampleCaption>訂單查詢日，選好就關閉月曆。</ExampleCaption>
        <LiveDatePicker needConfirm value="2026-05-15" aria-label="合約生效日" />
        <ExampleCaption>合約生效日，按「確定」才套用。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const FormattingRule: Story = {
  name: '日期如何避免誤讀',
  render: () => {
    const [deadline, setDeadline] = React.useState('2026-04-05')
    return (
      <TutorialPage>
        <TutorialRule
          title="跨地區核對日期時，寫清楚月份"
          note="4 月 5 日容易被看成 5 月 4 日。依讀者的語系顯示月份名稱或年月日，讓兩地同事核對同一天。"
        >
          <DatePicker mode="readonly" value="2026-04-05" locale="en-US" aria-label="美國團隊截止日"
            formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
          <DatePicker mode="readonly" value="2026-04-05" locale="zh-TW" aria-label="台灣團隊截止日"
            formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
        </TutorialRule>
        <TutorialRule title="編輯與核對時沿用相同格式" note="修改下方截止日，比對送審摘要，確認日期順序沒有改變。">
          <DatePicker value={deadline} onChange={setDeadline} locale="zh-TW" aria-label="修改截止日"
            formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
          <DatePicker mode="readonly" value={deadline} locale="zh-TW" aria-label="送審摘要的截止日"
            formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const ClearableRule: Story = {
  name: '何時可清空',
  render: () => (
    <TutorialPage>
      <TutorialRule title="只有可留空、可編輯的日期才提供清除" note="提醒日可以取消。送審後只能查閱日期，便不再顯示清除按鈕。">
        <LiveDatePicker value="2026-05-15" clearable aria-label="提醒日" />
        <ExampleCaption>草稿可清除提醒日，重新選取後清除按鈕會再出現。</ExampleCaption>
        <DatePicker mode="readonly" value="2026-05-15" clearable aria-label="送審後的提醒日" />
        <ExampleCaption>送審後保留日期，不能清除。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}
