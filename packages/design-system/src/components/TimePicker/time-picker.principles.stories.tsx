import * as React from 'react'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimePicker } from './time-picker'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof TimePicker> = {
  title: 'Design System/Components/TimePicker/設計原則',
  component: TimePicker,
  // 2026-10-20 N1:原本 centered(全 DS 67 個教學頁裡唯一一頁置中,內容浮在畫面中間);教學頁一律 padded
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof TimePicker>

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>固定時段的會議預約可<StoryLink kind="Design System/Components/TimePicker/設計規格" name="元件檢閱器">每 15 分鐘一格</StoryLink>。航班要保留每一分鐘，比對伺服器紀錄才<StoryLink kind="Design System/Components/TimePicker/設計規格" name="精度對照">選到秒</StoryLink>。</li>
          <li><StoryLink kind="Design System/Components/TimePicker/展示" name="店家營業時間">營業時間</StoryLink>要分別選開店與打烊時刻。<StoryLink kind="Design System/Components/TimePicker/展示" name="調整或取消班次">排班</StoryLink>則限制最早能上班的時間，並在儲存時檢查下班是否晚於上班。</li>
          <li>可留空才提供<StoryLink kind="Design System/Components/TimePicker/設計規格" name="精度對照">清除按鈕</StoryLink>。只關閉面板會保留已選的時間。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>記錄時長用計時器。倒數 30 分鐘若填成 00:30，會被讀成凌晨零點半。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>指定某天幾點開會，用 DatePicker <StoryLink kind="Design System/Components/DatePicker/展示" name="選擇會議開始時間">一起選日期和時間</StoryLink>。逐筆輸入測量時間，用 Input 搭配格式驗證。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

function TimeField({ label, time, ...options }: { label: string; time: string; minuteStep?: 15; clearable?: boolean }) {
  const [value, setValue] = React.useState(time)
  return (
    <Field className="w-60">
      <FieldLabel>{label}</FieldLabel>
      <TimePicker {...options} value={value} onChange={setValue} />
    </Field>
  )
}

// 量測依據 field-text-left-edge-inventory.json
export const RuleMinuteStepForMeetings: Story = {
  name: '會議時段用 15 分鐘間隔',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TimeField label="專案週會時間" time="09:15" minuteStep={15} />
      <TimeField label="航班起飛時間" time="09:07" />
    </TutorialPage>
  ),
}

// 量測依據 field-text-left-edge-inventory.json
export const RuleClearNoLabelButton: Story = {
  name: '允許取消提醒',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TimeField label="提醒時間" time="14:30" clearable />
    </TutorialPage>
  ),
}
