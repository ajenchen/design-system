// M22 retrofit DONE 2026-05-03 v11(spec.md SSOT bears full citations; stories cite via spec.md ref line 15)
// @story-trait-rationale: isInputLike -> EmployeeShiftSchedule — 下班選得比上班早，按「儲存」後該欄變紅並說明原因，改選時間就收掉。(2026-12-23)
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight } from 'lucide-react'
import { expect, userEvent, within } from 'storybook/test'
import { TimePicker } from './time-picker'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFormValidation } from '@/design-system/components/Field/field'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'

const meta: Meta<typeof TimePicker> = {
  title: 'Design System/Components/TimePicker/展示',
  tags: ['autodocs'],
  component: TimePicker,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '選每天固定的提醒時間或班表上的到班時間，用 TimePicker。若還要指定哪一天，改用 DatePicker 並開啟時間選擇。',
      },
    },
  },
}
export default meta

type Story = StoryObj<typeof TimePicker>

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveTimePicker({ value: initial, ...rest }: React.ComponentProps<typeof TimePicker>) {
  const [value, setValue] = React.useState(initial)
  return <TimePicker {...rest} value={value} onChange={setValue} />
}

export const MeetingSlot: Story = {
  name: '會議時段',
  parameters: { layout: 'fullscreen', docs: { description: { story: '會議室每 15 分鐘開放一個時段，分鐘欄只有 00、15、30、45。開始和結束各自調整。' } } },
  render: () => {
    const [start, setStart] = React.useState<string>('09:00')
    const [end, setEnd] = React.useState<string>('10:00')
    return (
      // 表單限寬 = WidthContainer(width-container.spec.md「範例怎麼寫」;不寫在 FieldGroup 上)
      <WidthContainer maxWidth={320} data-layout-body="hug">
        <FieldGroup>
          <Field>
            <FieldLabel>會議開始</FieldLabel>
            <TimePicker value={start} onChange={setStart} minuteStep={15} />
          </Field>
          <Field>
            <FieldLabel>會議結束</FieldLabel>
            <TimePicker value={end} onChange={setEnd} minuteStep={15} />
          </Field>
        </FieldGroup>
      </WidthContainer>
    )
  },
}

export const ShopBusinessHours: Story = {
  name: '店家營業時間',
  render: () => {
    const [open, setOpen] = React.useState<string>('10:00')
    const [close, setClose] = React.useState<string>('22:00')
    return (
      <Field>
        <FieldLabel>營業時段</FieldLabel>
        {/* @layout-space-magic-ok: 營業時段 開店 → 關店兩個時間欄位 = 同一組值的起迄,規則 5 gap 8px(layoutSpace.spec.md「規則 5:橫排 Input Gap」) */}
        <div className="flex items-center gap-2">
          {/* width="hug"(field-controls.spec.md「寬度軸」:依內容收縮):預設 fill 在這一列被平分,macOS 字型下「22:00」被截成「22:…」 */}
          <TimePicker aria-label="開店時間" value={open} onChange={setOpen} placeholder="開店時間" width="hug" />
          {/* 起迄之間 = ArrowRight 圖示(time-picker.spec.md「時間範圍(from-to)」:兩個 TimePicker 並列 + 之間 <ArrowRight>),尺寸 = 欄位 md 的圖示 token,與 DatePicker 範圍分隔同一套 */}
          <ArrowRight size={ICON_SIZE.md} className="shrink-0 text-fg-muted" aria-hidden />
          <TimePicker aria-label="打烊時間" value={close} onChange={setClose} placeholder="打烊時間" width="hug" />
        </div>
      </Field>
    )
  },
}

// 下班要晚於上班:兩欄一起看才知道,送出時才判(form-validation.spec.md 規則 9);改選那一欄就收掉錯誤(規則 5)。
// 調整既有班次 = 更新表單:沒改就不用存,「儲存」停用(form-validation.spec.md「Submit Button 狀態」)
function ShiftForm({ disabled = false }: { disabled?: boolean }) {
  const form = useFormValidation({
    initialValues: { start: '09:00', end: '18:00' },
    intent: 'update',
    onSubmit: ({ start, end }) => {
      if (end <= start) return { end: '下班時間要晚於上班時間' }
      toast({ variant: 'success', title: '班次已儲存' })
    },
  })
  const shiftTime = { minuteStep: 5, disabledTime: () => ({ disabledHours: [0, 1, 2, 3, 4, 5] }) } as const
  return (
    <form onSubmit={form.handleSubmit} aria-label="調整班次">
      <FieldGroup>
        <Field disabled={disabled}>
          <FieldLabel>上班時間</FieldLabel>
          <TimePicker {...shiftTime} {...form.getInputProps('start')} />
        </Field>
        <Field disabled={disabled} invalid={!!form.errors.end}>
          <FieldLabel>下班時間</FieldLabel>
          <TimePicker {...shiftTime} {...form.getInputProps('end')} />
          {disabled && <FieldDescription>班次已取消，上下班時間先保留</FieldDescription>}
          <FieldError>{form.errors.end}</FieldError>
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」);取消的班次沒有東西可存,不放按鈕 */}
      {!disabled && (
        <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
          <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>儲存</Button>
        </ButtonGroup>
      )}
    </form>
  )
}

export const EmployeeShiftSchedule: Story = {
  name: '調整或取消班次',
  args: { disabled: false },
  parameters: {
    layout: 'fullscreen',
    controls: { include: ['disabled'] },
    docs: { description: { story: '06:00 以前不能選，這段時間打開面板，「此刻」也不能按。把下班改得比上班早，按「儲存」才會報錯，重選下班時間就收掉。開啟 disabled 模擬取消班次，時間會保留。' } },
  },
  render: ({ disabled }) => (
    <>
      <Toaster />
      <WidthContainer maxWidth={320} data-layout-body="hug">
        <ShiftForm disabled={disabled} />
      </WidthContainer>
    </>
  ),
}

// 量測依據 field-open-border-invariant.mjs, readonly-focus-pointer-invariant.mjs, virtual-cursor-modality-invariant.mjs,
// field-view-typography-invariant.mjs;讀者看 Field 展示 ValueInsteadOfControl(四種模式是輸入欄位共用的)
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="w-80">
      <ExampleSection title="edit" description="預約中，可調整">
        <LiveTimePicker value="14:30" aria-label="會議開始時間" />
      </ExampleSection>
      <ExampleSection title="view" description="行程摘要">
        <TimePicker mode="view" value="14:30" aria-label="會議開始時間" />
      </ExampleSection>
      <ExampleSection title="readonly" description="已確認，僅供查閱">
        <TimePicker mode="readonly" value="14:30" aria-label="會議開始時間" />
      </ExampleSection>
      <ExampleSection title="disabled" description="已取消，停用">
        <TimePicker mode="disabled" value="14:30" aria-label="會議開始時間" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// 量測依據 field-open-border-invariant.mjs(要一則載入時就有錯的時間欄位);讀者看 EmployeeShiftSchedule
export const WithError: Story = {
  name: '驗證錯誤',
  tags: ['test-only'],
  // 只示範錯誤長相:固定 invalid + 固定錯誤字,不隨值變(稽核 L008:隨值即時切換 = 邊打邊驗,違反 form-validation.spec.md「Blur 時驗證」)
  render: () => {
    const [time, setTime] = React.useState<string>('')
    return (
      <Field invalid>
        <FieldLabel required>會議時段</FieldLabel>
        <TimePicker value={time} onChange={setTime} placeholder="尚未選擇時段" />
        <FieldError>請選擇會議時段才能預約</FieldError>
      </Field>
    )
  },
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const FlightDepartureTime: Story = {
  name: '航班起飛時間',
  tags: ['test-only'],
  render: () => (
    <Field>
      <FieldLabel>起飛時間</FieldLabel>
      <LiveTimePicker value="14:35" placeholder="請選擇起飛時間" />
    </Field>
  ),
}

// 量測依據 field-text-left-edge-inventory.json
export const Disabled: Story = {
  name: '取消面試後停用時段',
  tags: ['test-only'],
  render: () => (
    <Field>
      <FieldLabel>面試時段（已取消）</FieldLabel>
      <LiveTimePicker value="14:00" disabled />
    </Field>
  ),
}

// 面板底的「此刻」是帶框的次要按鈕,跟日期時間面板那一顆同長相(time-picker.spec.md「結構」Footer)
export const NowIsSecondaryButton: Story = {
  name: '「此刻」是帶框的次要按鈕(回歸鎖)',
  tags: ['test-only'],
  render: () => <LiveTimePicker value="14:35" aria-label="面試開始時間" />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'))
    const now = await within(document.body).findByRole('button', { name: '此刻' })
    const { borderTopColor, borderTopWidth } = getComputedStyle(now)
    await expect(parseFloat(borderTopWidth), '「此刻」有外框').toBeGreaterThan(0)
    await expect(borderTopColor, '外框看得見').not.toBe('rgba(0, 0, 0, 0)')
  },
}
