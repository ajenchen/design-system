// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// M22 retrofit DONE 2026-05-03 v11(spec.md SSOT bears full citations; this file's claims are spec-derived rationale stories)
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimePicker } from './time-picker'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * TimePicker 設計原則 stories — 讀 `time-picker.spec.md` 了解完整規則。
 * 每則 story 示範一條設計判斷(何時用、何時不用、禁止事項)。
 */

const meta: Meta<typeof TimePicker> = {
  title: 'Design System/Components/TimePicker/設計原則',
  component: TimePicker,
  // 2026-10-20 N1:原本 centered(全 DS 67 個教學頁裡唯一一頁置中,內容浮在畫面中間);教學頁一律 padded
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof TimePicker>

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveTimePicker({ value: initial, ...rest }: React.ComponentProps<typeof TimePicker>) {
  const [value, setValue] = React.useState(initial)
  return <TimePicker {...rest} value={value} onChange={setValue} />
}

const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── UsageGuidance — 何時用 / 何時不用 / 和相近元件怎麼選 ──

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>選<StoryLink kind="Design System/Components/TimePicker/展示" name="會議時段">會議開始時間</StoryLink>只要一個時刻。設定<StoryLink kind="Design System/Components/TimePicker/展示" name="店家營業時間">營業時間</StoryLink>則要分別選開店與打烊時間。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>問「多久」要記錄時長。倒數 30 分鐘用計時器，把 00:30 當成時刻會變成凌晨零點半。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>指定某天幾點寄信，用 DatePicker 的 <code>showTime</code> 一次設定日期和時間。</li>
          <li>逐筆輸入精確的測量時間，用 Input 搭配格式驗證，省去反覆開關面板。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const RuleMinuteStepForMeetings: Story = {
  name: '會議時段用 15 分鐘間隔',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓可選的分鐘符合排程單位"
        note="預約會議室時只需列出每刻鐘。核對航班時刻則要能選到每一分鐘。"
      >
        <Field className="w-60">
          <FieldLabel>專案週會時間</FieldLabel>
          <LiveTimePicker value="09:15" minuteStep={15} />
        </Field>
        <ExampleCaption>每 15 分鐘一格，下一個時段是 09:30。</ExampleCaption>
        <Field className="w-60">
          <FieldLabel>航班起飛時間</FieldLabel>
          <LiveTimePicker value="09:07" />
        </Field>
        <ExampleCaption>保留分鐘精度，才能照時刻表填入 09:07。</ExampleCaption>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const RuleClearNoLabelButton: Story = {
  name: '允許取消提醒',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="可留空的欄位才提供清除"
        note="移除提醒時間時，按欄位尾端的清除圖示即可。關閉面板會保留已選時間。"
      >
        <Field className="w-60">
          <FieldLabel>提醒時間</FieldLabel>
          <LiveTimePicker value="14:30" clearable />
        </Field>
      </TutorialRule>
    </TutorialPage>
  ),
}
