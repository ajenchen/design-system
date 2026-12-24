// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse into single 使用指引 story per refactor task (2026-04-26)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DatePicker } from './date-picker'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/DatePicker/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

function LiveDatePicker({ value: initial, ...rest }: React.ComponentProps<typeof DatePicker>) {
  const [value, setValue] = React.useState(initial)
  return <DatePicker {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-xs' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>填寫<StoryLink kind="Design System/Components/DatePicker/展示" name="設定專案截止日">截止日</StoryLink>可選完就套用。只有能留空且可編輯的日期才提供清除。</li>
          <li>合約生效日這類會影響計費的日期，加上 <code>needConfirm</code>，讓使用者核對後再按「確定」。起訖日期也能這樣設，兩端都選好才按一次。</li>
          <li>入住與退房要一起選<StoryLink kind="Design System/Components/DatePicker/展示" name="訂機票與住宿的起訖日期">起訖日期</StoryLink>。還要指定幾點時，改選<StoryLink kind="Design System/Components/DatePicker/展示" name="選擇活動起訖時間">起訖時間</StoryLink>。</li>
          <li>記得日期的人要直接打，開放<StoryLink kind="Design System/Components/DatePicker/展示" name="可直接輸入日期">直接輸入</StoryLink>。要對照星期的人仍可點圖示開月曆。</li>
          <li>門市公休這類不能選的日子，<StoryLink kind="Design System/Components/DatePicker/展示" name="不可選日期:門市維修預約">在月曆上停用</StoryLink>。</li>
          <li>不同地區的人要核對同一天時，<StoryLink kind="Design System/Components/DatePicker/設計規格" name="狀態行為">把月份寫成字</StoryLink>。4 月 5 日只寫數字，容易被看成 5 月 4 日。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>要安排一整週的會議，用 <StoryLink kind="Design System/Components/Calendar/展示" name="團隊行事曆:切換日、週、月、議程">Calendar</StoryLink> 瀏覽事件。只要原樣保留日期字串時，用 Input。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>每天固定時間提醒，用 <StoryLink kind="Design System/Components/TimePicker/展示" name="店家營業時間">TimePicker</StoryLink>。只在某一天提醒，用 DatePicker <StoryLink kind="Design System/Components/DatePicker/展示" name="選擇會議開始時間">同時設定日期和時間</StoryLink>。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

// 量測依據 field-text-left-edge-inventory.json;讀者看的在「使用指引」與設計規格「狀態行為」的日期格式與語系。
export const FormattingRule: Story = {
  name: '日期如何避免誤讀',
  tags: ['test-only'],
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

// 量測依據 field-text-left-edge-inventory.json
export const CalendarRule: Story = {
  name: '選完就套用或再確認',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <LiveDatePicker value="2026-05-15" aria-label="訂單查詢日" />
      <LiveDatePicker needConfirm value="2026-05-15" aria-label="合約生效日" />
    </TutorialPage>
  ),
}

// 量測依據 field-text-left-edge-inventory.json
export const ClearableRule: Story = {
  name: '何時可清空',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <LiveDatePicker value="2026-05-15" clearable aria-label="提醒日" />
      <DatePicker mode="readonly" value="2026-05-15" clearable aria-label="送審後的提醒日" />
    </TutorialPage>
  ),
}
