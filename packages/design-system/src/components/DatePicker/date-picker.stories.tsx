import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { DatePicker } from './date-picker'
import { Field, FieldLabel, FieldError, FieldGroup } from '@/design-system/components/Field/field'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta<typeof DatePicker> = {
  title: 'Design System/Components/DatePicker/展示',
  component: DatePicker,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '填寫表單日期用 DatePicker。入住和退房等相連的兩個日期用 DatePicker.Range，查看當天有哪些活動則用 Calendar。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof DatePicker>

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveDatePicker({ value: initial, ...rest }: React.ComponentProps<typeof DatePicker>) {
  const [value, setValue] = React.useState(initial)
  return <DatePicker {...rest} value={value} onChange={setValue} />
}
function LiveDatePickerRange({ value: initial, ...rest }: React.ComponentProps<typeof DatePicker.Range>) {
  const [value, setValue] = React.useState(initial)
  return <DatePicker.Range {...rest} value={value} onChange={setValue} />
}

/* ── 基本用法 ── */
export const Default: Story = {
  name: '設定專案截止日',
  args: { mode: 'edit', needConfirm: false, clearable: false, size: 'md' },
  argTypes: {
    mode: { options: ['edit', 'view', 'readonly', 'disabled'], control: 'inline-radio' },
    size: { options: ['sm', 'md', 'lg'], control: 'inline-radio' },
  },
  parameters: {
    controls: { include: ['mode', 'needConfirm', 'clearable', 'size'] },
    docs: { description: { story: '選好日期就套用並關閉月曆。開啟 needConfirm，要核對後按「確定」才套用。在 Controls 切換 mode，比較可編輯、純顯示、唯讀與停用。開啟 clearable 可清除期限，切換 size 可比較欄位大小。' } },
  },
  render: ({ mode, needConfirm, clearable, size }) => (
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
      <LiveDatePicker mode={mode} value="2026-04-02" size={size} needConfirm={needConfirm} clearable={clearable} aria-label="專案截止日" />
    </div>
  ),
}

/* ── 可直接輸入日期 ── */
export const TypedInput: Story = {
  name: '可直接輸入日期',
  parameters: { docs: { description: { story: '預設只能從月曆選日期，要不要開放直接輸入由產品依情境決定。記得日期的人可以直接打，要對照星期就點圖示開月曆。按 Enter 或離開欄位才檢查，少了年份或日期不存在就標成錯誤，原文留著讓人修改，按 Esc 回到原本的日期。' } } },
  render: () => {
    const [value, setValue] = React.useState('2026-04-02')
    const [showTimeValue, setShowTimeValue] = React.useState('2026-04-02T14:30:00')
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        <ExampleGroup>
          <ExampleCaption>
            到期日可輸入 2026-04-02 或 2026/04/02。
          </ExampleCaption>
          <DatePicker typeable value={value} onChange={setValue} aria-label="到期日" />
        </ExampleGroup>
        <ExampleGroup>
          <ExampleCaption>
            預約時間可輸入 2026-04-02 14:30，也可照欄位顯示的格式輸入。
          </ExampleCaption>
          <DatePicker typeable showTime value={showTimeValue} onChange={setShowTimeValue} aria-label="預約時間" />
        </ExampleGroup>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: '到期日' })
    const visualWrapper = input.parentElement

    // Closed popup 尚未掛載：真 combobox 與純視覺 wrapper 都不得留下懸空 IDREF。
    expect(input).not.toHaveAttribute('aria-controls')
    expect(visualWrapper).not.toHaveAttribute('aria-controls')

    await userEvent.type(input, '{ArrowDown}')
    const dialog = await within(document.body).findByRole('dialog', { name: '日期選擇' })
    await waitFor(() => expect(input).toHaveAttribute('aria-controls', dialog.id))

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(input).not.toHaveAttribute('aria-controls'))
  },
}

// 量測依據:readonly-focus-pointer-invariant、field-view-font-size-invariant、field-text-left-edge;讀者看的在「設定專案截止日」的 mode 與設計規格「元件總覽」。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-xs">
      <ExampleSection title="edit" description="申請中，可改假期">
        <LiveDatePicker value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="view" description="請假紀錄">
        <DatePicker mode="view" value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="readonly" description="送審後唯讀">
        <DatePicker mode="readonly" value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="disabled" description="撤回後停用">
        <DatePicker mode="disabled" value="2026-04-02" />
      </ExampleSection>
      {/* 空值(null)與完整 state 矩陣由 anatomy 的 StateBehavior / ColorMatrix 擁有,不在此重複 */}
    </ExampleStack>
  ),
}

// test-only(2026-12-09 dptype):scripts/gates/browser/datepicker-typeable-open.mjs G5 / G7 量「可打字 + 可清除」的 ×
//(規則住 ../Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」二)。
export const TypedClearable: Story = {
  name: '可直接輸入日期且可清除',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '可以直接打日期、也能一鍵清除的欄位。只打了一半的字時清除鈕也會出現,按了把字清掉。' } } },
  render: () => {
    const [value, setValue] = React.useState('2026-04-02')
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
        <DatePicker typeable clearable value={value} onChange={setValue} />
      </div>
    )
  },
}

/* ── DatePicker.Range — 區間選擇(2026-04-21 新增)── */
export const RangePicker: Story = {
  name: '訂機票與住宿的起訖日期',
  parameters: { docs: { description: { story: '兩端都有日期時，改哪一端都是選完就套用並關閉。住宿日期從空白開始，選好入住日會換到退房日，選好退房日才關閉。灰底是目前的日期，滑過另一天出現的藍框是改完後的日期。框外還有灰底，代表那幾天會被移除。' } } },
  render: () => {
    const [range, setRange] = React.useState<[string | null, string | null]>(['2026-04-15', '2026-04-20'])
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        <ExampleGroup>
          <ExampleCaption>
            來回機票（先選出發日，再選回程日）
          </ExampleCaption>
          <DatePicker.Range value={range} onChange={setRange} clearable />
        </ExampleGroup>
        <ExampleGroup>
          <ExampleCaption>住宿日期</ExampleCaption>
          <LiveDatePickerRange
            value={[null, null]}
            placeholder={['入住日期', '退房日期']}
            clearable
          />
        </ExampleGroup>
      </div>
    )
  },
}

// 量測依據 field-text-left-edge-inventory.json、visual-assertions.json;讀者看的在 Field 展示「建立與更新時的表單驗證」、設計規格「元件總覽」與「選擇活動起訖時間」。
export const WithError: Story = {
  name: '錯誤狀態',
  tags: ['test-only'],
  parameters: {
    layout: 'fullscreen',
    docs: { description: { story: '畫面是按下送出後的結果：沒通過的欄位變紅，原因寫在欄位下方。改了日期，錯誤會先消失，下次送出再檢查。同一天的結束時間早於開始時間，月曆不會擋，要在送出時檢查。' } },
  },
  render: () => {
    const [departure, setDeparture] = React.useState('')
    const [departureError, setDepartureError] = React.useState('請選擇出發日期')
    const [visit, setVisit] = React.useState<[string | null, string | null]>(['2026-04-15T15:00:00', '2026-04-15T10:00:00'])
    const [visitError, setVisitError] = React.useState('結束時間要晚於開始時間')
    return (
      <WidthContainer maxWidth={448} data-layout-body="hug">
        <FieldGroup>
          <Field required invalid={departureError !== ''}>
            <FieldLabel>出發日期</FieldLabel>
            <DatePicker value={departure} onChange={(next) => { setDeparture(next); setDepartureError('') }} />
            <FieldError>{departureError}</FieldError>
          </Field>
          <Field invalid={visitError !== ''}>
            <FieldLabel>客戶拜訪時間</FieldLabel>
            <DatePicker.Range showTime value={visit} onChange={(next) => { setVisit(next); setVisitError('') }} />
            <FieldError>{visitError}</FieldError>
          </Field>
        </FieldGroup>
      </WidthContainer>
    )
  },
}

/* ── OpenSnapshot stories(M15 visual-audit):共用 play helper 點開 trigger 讓 popover 留在畫面上 ── */
const openPopoverPlay = (selector: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  canvasElement.querySelector<HTMLElement>(selector)?.click()
  await new Promise((r) => setTimeout(r, 200))
}

// 供 layout-body-edges-invariant 和 pointer-focus-ring-inventory 量測未懸停的起訖欄位。
export const RangePopoverOpen: Story = {
  name: '範圍:浮層展開狀態',
  tags: ['test-only'],
  render: () => <RangePreviewCanvas />,
  play: openPopoverPlay('button[aria-haspopup="dialog"]'),
}

/* ── OpenSnapshot:showTime popover 內 TimePicker side panel(M15)── */
export const ShowTimePopoverOpen: Story = {
  name: '選擇會議開始時間',
  args: { minuteStep: 1, clearable: false },
  argTypes: { minuteStep: { options: [1, 15], control: 'inline-radio' } },
  parameters: {
    controls: { include: ['minuteStep', 'clearable'] },
    docs: { description: { story: '選好日期和時間，再按「確定」套用。按「此刻」會填入現在的日期和時間，仍要按「確定」。欄位還是空的時候，只選日期會帶入 00:00。手機寬度下，時間欄排在月曆下面。若每 15 分鐘接受一次預約，把 minuteStep 設為 15。' } },
  },
  render: ({ minuteStep, clearable }, { viewMode }) => (
    // @layout-space-magic-ok: 畫布沿用 ec7466f5 的 480px 留白，讓展開的月曆下緣留在畫面內。文件頁不會展開月曆，不留白。
    <div className={viewMode === 'docs' ? undefined : 'pb-[480px]'}>
      <LiveDatePicker key={minuteStep} showTime minuteStep={minuteStep} value="2026-04-15T14:30:00" clearable={clearable} aria-label="會議開始時間" className="max-w-xs" />
    </div>
  ),
  play: openPopoverPlay('[role="combobox"]'),
}

/* ── OpenSnapshot:needConfirm date-only(2026-07-05 D4 修 footer gate 死路)── */
// 量測依據 field-text-left-edge-inventory.json;讀者看的在「設定專案截止日」的 needConfirm。
export const NeedConfirmDateOnlyOpen: Story = {
  name: '確認合約生效日',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '合約生效日會影響計費。選好後先核對日期，再按「確定」套用。' } } },
  render: (_, { viewMode }) => {
    const [effectiveDate, setEffectiveDate] = React.useState('2026-08-01')
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 420px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 420)。文件頁不會展開月曆,不留白
      <ExampleGroup className={viewMode === 'docs' ? 'max-w-xs' : 'max-w-xs pb-[420px]'}>
        <ExampleCaption>
          合約生效日
        </ExampleCaption>
        {/* 不在欄位下方放「已提交值」讀數:產品裡提交的值就在欄位本身(與 DateGrid 範例同一條,user 2026-11-27 確認頁「不可能會在元件內出現吧？」) */}
        <DatePicker needConfirm value={effectiveDate} onChange={setEffectiveDate} aria-label="合約生效日" />
      </ExampleGroup>
    )
  },
  play: openPopoverPlay('[role="combobox"]'),
}

/* ── 不可選日期(disabledDate,2026-11-26 產品 canary 回報 C33)── */
// 門市維修預約:週末、12/25(行憲紀念日)與今天(盤點)不開放。不可選的日子照 date-grid.spec.md「Disabled day」畫成灰底圓圈 + 淺灰字、點不動;
// 欄位可打字,打進不可選的日期比照解析失敗(date-picker.spec.md「不可選日期」)。
const STORE_CLOSED_DATES = new Set(['2026-12-25'])
const isStoreClosed = (date: Date) => {
  const day = date.getDay()
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return day === 0 || day === 6 || STORE_CLOSED_DATES.has(iso)
}
const isToday = (date: Date) => date.toDateString() === new Date().toDateString() // @nondeterministic-ok: 「今天」就是被測的性質(元件用真實今天判斷「此刻」);「此刻」在任何日期都停用,截圖不隨日期變(2026-11-28 新增;date-picker.spec.md「不可選日期」BL-027 那一條)
export const DisabledDates: Story = {
  name: '不可選日期:門市維修預約',
  args: { showTime: false },
  parameters: {
    controls: { include: ['showTime'] },
    docs: { description: { story: '週末、12 月 25 日和今天（盤點）不能選。直接輸入這些日子，欄位會標成錯誤並保留原文。開啟 showTime，面板裡的「此刻」也會停用，滑過就能看到原因。選期間時，只有開始和結束不能落在這些日子，中間可以包含。' } },
  },
  render: ({ showTime }, { viewMode }) => (
    // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 與「選擇會議開始時間」同一個畫布留白值,規格沒寫這個值、不由 AI 補進規格(F-S7;2026-11-26 新增,C33 範例)。文件頁不會展開月曆,不留白
    <ExampleGroup className={viewMode === 'docs' ? 'max-w-xs' : 'max-w-xs pb-[480px]'}>
      <ExampleCaption>預約到店維修（週末、12/25 與今天不開放）</ExampleCaption>
      <LiveDatePicker
        key={String(showTime)}
        typeable
        showTime={showTime}
        value={showTime ? '2026-12-08T10:00:00' : '2026-12-08'}
        disabledDate={(date) => isStoreClosed(date) || isToday(date)}
        aria-label="預約日期"
      />
    </ExampleGroup>
  ),
  // 斷言 disabledDate 真的生效(C33):週六 12/5、週日 12/6、12/25 不可選,週一 12/7 可選;打進 2026-12-25 → 標錯、保留打的字。
  // 最後改回 2026-12-08、月曆開著 = 快照與 a11y 基線量的畫面(與只打開浮層時相同)
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('combobox')
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.click(input)
    const dialog = await page.findByRole('dialog', { name: '日期選擇' })
    const unavailable = (iso: string) => {
      const day = dialog.querySelector<HTMLButtonElement>(`[data-day="${iso}"] button`)
      if (!day) throw new Error(`月曆上找不到 ${iso}`)
      return day.disabled || day.getAttribute('aria-disabled') === 'true'
    }
    for (const iso of ['2026-12-05', '2026-12-06', '2026-12-25']) await expect(unavailable(iso)).toBe(true)
    await expect(unavailable('2026-12-07')).toBe(false)
    // 打字一律 skipClick:焦點已在輸入框(clear 會聚焦),不必再點(2026-12-09 起點欄位只開不關、焦點留在輸入框;這裡量的是不可選日期,不量點擊)
    await userEvent.clear(input)
    await userEvent.type(input, '2026-12-25{Enter}', { skipClick: true })
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'))
    await expect(input).toHaveValue('2026-12-25')
    await userEvent.clear(input)
    await userEvent.type(input, '2026-12-08{Enter}', { skipClick: true })
    await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid', 'true'))
    if (!page.queryByRole('dialog', { name: '日期選擇' })) await userEvent.click(input)
    await page.findByRole('dialog', { name: '日期選擇' })
  },
}

/* ── 「此刻」停用:今天不可選(BL-027,user 2026-11-28 定案)── */
// 預約到店時間:門市今天盤點、暫停預約 → 今天不可選,日期時間面板底的「此刻」停用,滑過 / 聚焦說明原因(date-picker.spec.md「不可選日期」)。
// 只排除「今天」這一天:值釘在固定日期(月曆停在 2026 年 12 月),畫面除了今天那一格(本來就跟其他月曆範例一樣看當天)都不隨日期變
// 量測依據:這則的 play(「此刻」停用、按了值不變、滑過出現原因),TimePicker 的「此刻」鈕也以這則為基準;讀者看的在「不可選日期:門市維修預約」的 showTime。
export const NowUnavailable: Story = {
  name: '「此刻」停用:門市今天盤點',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '今天不可預約，因此「此刻」也會停用。移入滑鼠或用鍵盤聚焦，便能查看原因。' } } },
  render: () => (
    // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 與「選擇會議開始時間」同一個畫布留白值,規格沒寫這個值、不由 AI 補進規格(F-S7;2026-11-28 新增,範例出處 date-picker.spec.md「不可選日期」BL-027 那一條)
    <ExampleGroup className="max-w-xs pb-[480px]">
      <ExampleCaption>預約到店時間(門市今天盤點,暫停預約)</ExampleCaption>
      <LiveDatePicker showTime value="2026-12-08T10:00:00" disabledDate={isToday} aria-label="預約時間" />
    </ExampleGroup>
  ),
  // 斷言:「此刻」是可聚焦的停用(aria-disabled,不是原生 disabled)、按了值不變;聚焦後原因出現
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const field = within(canvasElement).getByRole('combobox')
    await userEvent.click(field)
    const dialog = await page.findByRole('dialog', { name: '日期選擇' })
    const now = within(dialog).getByRole('button', { name: '此刻' })
    await expect(now).toHaveAttribute('aria-disabled', 'true')
    await expect(now).not.toBeDisabled()
    const before = field.textContent
    await userEvent.click(now)
    await expect(field.textContent).toBe(before)
    // 滑過停 0.5 秒出現原因(DS Tooltip 初始延遲)。點過之後 Radix 要等指標離開再進來才重開提示,所以先移開再滑過;
    // 滑鼠點過之後程式聚焦不開提示(tooltip.tsx「程式搬來的焦點不開提示」),所以用滑過驗。最後停在提示開著 = 截圖的畫面
    await userEvent.unhover(now)
    await userEvent.hover(now)
    await waitFor(() => expect(page.getByRole('tooltip')).toHaveTextContent('今天不可選'), { timeout: 2000 })
  },
}

/* ── OpenSnapshot:showTime Range popover(activeEnd='start')── */
export const ShowTimeRangePopoverOpen: Story = {
  name: '選擇活動起訖時間',
  args: { minuteStep: 1, clearable: false },
  argTypes: { minuteStep: { options: [1, 15], control: 'inline-radio' } },
  parameters: {
    controls: { include: ['minuteStep', 'clearable'] },
    docs: { description: { story: '先選開始的日期和時間，按「確定」換到結束。再選結束的日期和時間，按「確定」才套用。藍底是正在改的那一端，滑過另一天出現的藍框是改完後的期間。手機寬度下，時間欄排在月曆下面。比開始日早的結束日選不到，但同一天的結束時間早於開始時間，月曆不會擋，要在送出時檢查。將 minuteStep 設為 15 可改為每 15 分鐘一格。' } },
  },
  render: ({ minuteStep, clearable }, { viewMode }) => {
    const [range, setRange] = React.useState<[string | null, string | null]>([
      '2026-04-15T09:00:00',
      '2026-04-20T18:00:00',
    ])
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 480)。文件頁不會展開月曆,不留白
      <div className={viewMode === 'docs' ? undefined : 'pb-[480px]'}>
        <DatePicker.Range
          showTime
          minuteStep={minuteStep}
          value={range}
          onChange={setRange}
          placeholder={['活動開始', '活動結束']}
          clearable={clearable}
          className="max-w-md"
        />
      </div>
    )
  },
  play: openPopoverPlay('button[aria-haspopup="dialog"]'),  // 第一個 match = start input
}

/* ── 區間預覽(2026-09-23 user 拍板):滑鼠停在哪一天,就框出「點下去會變成」的區間 ──
   規則表與原話:date-picker.spec.md「區間預覽」;畫法:DateGrid RANGE_PREVIEW_CLASSNAMES。
   三則各量一個狀態(延長 / 縮小 / 重選開始日),讀者看的在「訂機票與住宿的起訖日期」;play 只開對應那一端並標記停留目標,真實 CSS :hover 由
   visual-audit 的 Playwright 在截圖前建立;幾何由 scripts/gates/browser/datepicker-range-preview.mjs 逐格量。 */
const rangePreviewPlay = (which: 'start' | 'end', hoverDay: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const triggers = canvasElement.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]')
  const trigger = triggers[which === 'start' ? 0 : 1]
  if (!trigger) throw new Error(`日期區間 ${which} trigger 不存在`)
  await userEvent.click(trigger)
  // Popover 在 Portal；等待固定 ISO 日期出現,避免用可變 locale 文字與固定 sleep 判定。
  let target: HTMLButtonElement | null = null
  await waitFor(() => {
    target = document.querySelector<HTMLButtonElement>(`[data-day="${hoverDay}"] > button`)
    if (!target) throw new Error('預覽目標日期不存在')
  })
  // 放掉浮層開啟時程式搬過去的焦點:合成點擊不是瀏覽器眼中的真指標,之後的 autoFocus 會被判成 :focus-visible,
  // 示範一開就帶著鍵盤焦點框(user 2026-09-23:「為何範例要直接呈現鍵盤焦點？」)。真人用滑鼠點開不會這樣。
  ;(document.activeElement as HTMLElement | null)?.blur?.()
  // 只標記 deterministic target；真實 CSS :hover(button 的圈)由 visual-audit 的 Playwright 在截圖前建立。
  target!.setAttribute('data-visual-hover-target', '')
  // 讓示範自己就看得到框:userEvent.hover 派發 mouseover → React onMouseEnter → 停留日狀態 → 框。
  // 沒有這一行,三則故事在瀏覽器裡長得一模一樣,差別只存在於截圖儀器的 hover 裡
  //(user 2026-09-23:「為何往前縮短和往後延長的範例看起來是一樣的？」)。
  await userEvent.hover(target!)
}

const RangePreviewCanvas = () => {
  const [range, setRange] = React.useState<[string | null, string | null]>(['2026-05-04', '2026-05-12'])
  return (
    // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 480)
    <div className="pb-[480px]">
      <DatePicker.Range value={range} onChange={setRange} className="max-w-md" />
    </div>
  )
}

// 量測依據:datepicker-range-preview 與畫面基準;讀者看的在「訂機票與住宿的起訖日期」。
export const RangePreviewExtend: Story = {
  name: '範圍預覽｜延後結束',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '原訂 5/4 至 5/12。將結束日移到 5/20，預覽框會延伸到原本灰底以外。' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('end', '2026-05-20'),
}

// 量測依據:datepicker-range-preview 與畫面基準;讀者看的在「訂機票與住宿的起訖日期」。
export const RangePreviewShrink: Story = {
  name: '範圍預覽｜提早結束',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '把結束日移到 5/7。框外仍有灰底的 5/8 至 5/12，就是縮短後會移除的日期。' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('end', '2026-05-07'),
}

// 量測依據:datepicker-range-preview 與畫面基準;讀者看的在「訂機票與住宿的起訖日期」。
export const RangePreviewStart: Story = {
  name: '範圍預覽｜更改開始日',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '把開始日移到 5/1，結束日仍是 5/12。結束日之後的日期無法選取，也不會出現預覽框。' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('start', '2026-05-01'),
}

// 量測依據 field-text-left-edge-inventory.json
export const Clearable: Story = {
  name: '可清除',
  tags: ['test-only'],
  render: () => <LiveDatePicker value="2026-04-02" className="max-w-xs" aria-label="結案日" clearable />,
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const SizeAlignment: Story = {
  name: '尺寸',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <LiveDatePicker size="sm" value="2026-04-02" className="max-w-xs" aria-label="到期日(小尺寸)" />
      <LiveDatePicker size="md" value="2026-04-02" className="max-w-xs" aria-label="到期日(標準尺寸)" />
      <LiveDatePicker size="lg" value="2026-04-02" className="max-w-xs" aria-label="到期日(大尺寸)" />
    </div>
  ),
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const ShowTime: Story = {
  name: '日期加時間:會議排程',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-xs">
      <ExampleGroup>
        <ExampleCaption>會議開始時間（可選到分鐘）</ExampleCaption>
        <LiveDatePicker showTime value="2026-04-15T14:35:00" clearable aria-label="會議開始時間" />
      </ExampleGroup>
      <ExampleGroup>
        <ExampleCaption>會議室預約（每 15 分鐘一格）</ExampleCaption>
        <LiveDatePicker showTime minuteStep={15} value="2026-04-15T14:30:00" aria-label="會議室預約時間" />
      </ExampleGroup>
    </div>
  ),
}

// 量測依據 field-text-left-edge-inventory.json, visual-assertions.json
export const ShowTimeRange: Story = {
  name: '日期加時間範圍:活動時段',
  tags: ['test-only'],
  render: () => (
    <ExampleGroup className="max-w-lg">
      <ExampleCaption>活動起訖時間（每 15 分鐘一格）</ExampleCaption>
      <LiveDatePickerRange
        showTime
        minuteStep={15}
        value={['2026-04-15T09:00:00', '2026-04-15T18:00:00']}
        placeholder={['活動開始', '活動結束']}
        clearable
      />
    </ExampleGroup>
  ),
}

// 不能打字的日期欄位:停在欄位上按 ↓ 打開日曆,跟可打字的一樣(date-picker.spec.md「A11y 預設」Trigger 鍵盤)
export const ArrowDownOpensNonTypeable: Story = {
  name: '不能打字的欄位按 ↓ 打開日曆(回歸鎖)',
  tags: ['test-only'],
  render: () => <LiveDatePicker value="2026-04-15" aria-label="到期日" />,
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole('combobox').focus()
    await userEvent.keyboard('{ArrowDown}')
    await within(document.body).findByRole('dialog', { name: '日期選擇' })
  },
}

// 只打日期不打時間:送出的值補 00:00,跟面板只選日期一樣(date-picker.spec.md value 格式)
export const TypedDateOnlyIsMidnight: Story = {
  name: '日期加時間只打日期 = 00:00(回歸鎖)',
  tags: ['test-only'],
  render: () => {
    const [value, setValue] = React.useState('')
    return (
      <div className="flex max-w-xs flex-col gap-[var(--layout-space-tight)]">
        <DatePicker typeable showTime value={value} onChange={setValue} aria-label="預約時間" />
        <output><SpecLabel>{value}</SpecLabel></output>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('combobox', { name: '預約時間' })
    const sent = canvasElement.querySelector('output')
    for (const text of ['2026/05/20', 'May 20 2026']) {
      await userEvent.clear(input)
      await userEvent.type(input, `${text}{Enter}`)
      await waitFor(() => expect(sent).toHaveTextContent('2026-05-20T00:00:00'))
    }
  },
}

// 不能編輯的區間只填了一端:空的那端是「-」,不放「結束日期」這種提示字(../Field/field-controls.spec.md「null / undefined 值」)
export const RangeOneEndEmpty: Story = {
  name: '不能編輯的區間只填一端(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="flex max-w-sm flex-col gap-[var(--layout-space-tight)]">
      <DatePicker.Range mode="view" value={['2026-07-15', null]} />
      <DatePicker.Range mode="readonly" value={['2026-07-15', null]} aria-label="簽約期間" />
      <DatePicker.Range mode="disabled" value={[null, '2026-07-31']} aria-label="保固期間" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByText('-')).toHaveLength(3)
    await expect(canvas.queryByText(/開始日期|結束日期/)).toBeNull()
  },
}
