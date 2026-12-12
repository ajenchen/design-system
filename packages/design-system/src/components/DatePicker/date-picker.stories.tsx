// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { DatePicker } from './date-picker'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof DatePicker> = {
  title: 'Design System/Components/DatePicker/展示',
  component: DatePicker,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '用於表單中選擇或顯示單一絕對日期；日期加時間使用 `showTime`。日期範圍改用 `DatePicker.Range`，瀏覽月／週／日事件改用 Calendar，只需輸入純文字日期時改用 Input。',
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
  name: '基本用法',
  render: () => {
    const [value, setValue] = React.useState('2026-04-02')
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
        <DatePicker value={value} onChange={setValue} />
      </div>
    )
  },
}

// typeable(2026-05-10 Issue 10):trigger 內渲染真正的文字輸入框接使用者自由輸入,Enter / Blur 解析 commit、Esc reset;不合法輸入標 aria-invalid。Calendar icon 仍開 popover。
export const TypedInput: Story = {
  name: '可直接輸入日期',
  parameters: { docs: { description: { story: '欄位可以直接打日期:按 Enter 或離開欄位時解析,打錯的格式會標成錯誤;旁邊的月曆圖示照樣能打開月曆選。' } } },
  render: () => {
    const [value, setValue] = React.useState('2026-04-02')
    const [showTimeValue, setShowTimeValue] = React.useState('2026-04-02T14:30:00')
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        <div>
          <p className="text-caption text-fg-secondary mb-[var(--layout-space-tight)]">
            日期:支援 <code>2026-04-02</code> / <code>2026/04/02</code> 等格式,Enter / Blur 解析,
            不合法輸入標 <code>aria-invalid</code>。
          </p>
          <DatePicker typeable value={value} onChange={setValue} />
        </div>
        <div>
          <p className="text-caption text-fg-secondary mb-[var(--layout-space-tight)]">
            日期 + 時間(showTime):框裡的時間跟語系(zh-TW「2026/04/02 下午2:30」),照這個寫法或 <code>2026-04-02 14:30</code> 打都收,月曆與時間欄仍可用。
          </p>
          <DatePicker typeable showTime value={showTimeValue} onChange={setShowTimeValue} />
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'YYYY/MM/DD' })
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

/* ── 四模式 ── */
export const Modes: Story = {
  name: '四模式',
  render: () => (
    <ExampleStack className="max-w-xs">
      <ExampleSection title="edit">
        <LiveDatePicker value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="view">
        <DatePicker mode="view" value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="readonly">
        <DatePicker mode="readonly" value="2026-04-02" />
      </ExampleSection>
      <ExampleSection title="disabled">
        <DatePicker mode="disabled" value="2026-04-02" />
      </ExampleSection>
      {/* 空值(null)與完整 state 矩陣由 anatomy 的 StateBehavior / ColorMatrix 擁有,不在此重複 */}
    </ExampleStack>
  ),
}

/* ── 可清除 ── */
export const Clearable: Story = {
  name: '可清除',
  render: () => {
    const [value, setValue] = React.useState('2026-04-02')
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs">
        <p className="text-caption text-fg-muted">有值時右側出現清除按鈕</p>
        <DatePicker value={value} onChange={setValue} clearable />
      </div>
    )
  },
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

/* ── 尺寸與 Button 對齊 ── */
const SIZE_NAME = { sm: '小', md: '標準', lg: '大' } as const
export const SizeAlignment: Story = {
  name: '尺寸',
  // 只留欄位本身、補上欄位名稱(稽核 L101:拿掉三顆 primary 送出與程式碼標籤);尺寸說明放 docs
  parameters: { docs: { description: { story: '由上到下是小、標準、大三種尺寸;同一個尺寸與按鈕、其他欄位等高。' } } },
  render: () => {
    const [sm, setSm] = React.useState('2026-04-02')
    const [md, setMd] = React.useState('2026-04-02')
    const [lg, setLg] = React.useState('2026-04-02')
    const states: Record<string, [string, (v: string) => void]> = { sm: [sm, setSm], md: [md, setMd], lg: [lg, setLg] }
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <DatePicker key={size} size={size} value={states[size][0]} onChange={states[size][1]} className="max-w-xs" aria-label={`到期日(${SIZE_NAME[size]}尺寸)`} />
        ))}
      </div>
    )
  },
}

/* ── DatePicker.Range — Ant-style 區間選擇(2026-04-21 新增)── */
export const RangePicker: Story = {
  name: '範圍模式:訂房 / 訂機票情境',
  render: () => {
    const [range, setRange] = React.useState<[string | null, string | null]>(['2026-04-15', '2026-04-20'])
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">
            兩個輸入框加中間箭頭:點開始欄開月曆選起日,選完自動跳到結束欄選迄日;有值時右側出現清除鈕。
          </p>
          <DatePicker.Range value={range} onChange={setRange} clearable />
        </div>
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">還沒選日期(沒有值,所以不顯示清除鈕):</p>
          <LiveDatePickerRange
            value={[null, null]}
            placeholder={['入住日期', '退房日期']}
            clearable
          />
        </div>
      </div>
    )
  },
}

/* ── 錯誤狀態(form validation 表現)── */
export const WithError: Story = {
  name: '錯誤狀態',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-xs">
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          驗證失敗時外框轉紅色,滑過或聚焦時同步用較深的紅。
        </p>
        <LiveDatePicker error value="2026-04-02" />
      </div>
      <LiveDatePicker error value={null} placeholder="必填日期" />
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-muted">
          出差期間超過公司上限 14 天:點開其中一端時,那一端壓在外框下邊的線也是紅色,跟外框同色。
        </p>
        <LiveDatePickerRange error value={['2026-04-01', '2026-04-20']} placeholder={['出發日期', '返回日期']} />
      </div>
    </div>
  ),
}

/* ── showTime:datetime 模式(2026-05-02 新增,合併原 DateTimePicker)── */
export const ShowTime: Story = {
  name: '日期加時間:會議排程',
  render: () => {
    const [single, setSingle] = React.useState<string>('2026-04-15T14:30:00')
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-xs">
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">
            日期加時間:展開後月曆右邊多出時間欄可以捲動選 —— 12 小時的語系(預設 zh-TW)是「時(12、01…11)/ 分 / 上午下午」三欄、頂端寫「下午2:30」,24 小時的語系(例 en-GB)是「時(00–23)/ 分」兩欄;底下有「此刻」與「確定」,按「確定」才套用。選好的值同時帶日期與時間。
          </p>
          <DatePicker showTime value={single} onChange={setSingle} clearable />
        </div>
        <div className="flex flex-col gap-[var(--layout-space-tight)]">
          <p className="text-caption text-fg-muted">會議常用每 15 分鐘一格:</p>
          <DatePicker showTime minuteStep={15} value={single} onChange={setSingle} />
        </div>
      </div>
    )
  },
}

/* ── OpenSnapshot stories(M15 visual-audit):共用 play helper 點開 trigger 讓 popover 留在畫面上 ── */
const openPopoverPlay = (selector: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  canvasElement.querySelector<HTMLElement>(selector)?.click()
  await new Promise((r) => setTimeout(r, 200))
}

/* ── OpenSnapshot:Range popover 內 range track 視覺驗證(M15)── */
export const RangePopoverOpen: Story = {
  name: '範圍:浮層展開狀態',
  parameters: { docs: { description: { story: '範圍模式打開月曆的樣子:已選區間的灰色底條與日期按鈕同高(標準尺寸 28×28),格子上下不多留 2px 空白(2026-05-02 設計準則 Q8)。' } } },
  render: () => {
    const [range, setRange] = React.useState<[string | null, string | null]>(['2026-05-04', '2026-05-12'])
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 480)
      <div className="pb-[480px]">
        <DatePicker.Range value={range} onChange={setRange} className="max-w-md" />
      </div>
    )
  },
  play: openPopoverPlay('button[aria-haspopup="dialog"]'),
}

/* ── OpenSnapshot:showTime popover 內 TimePicker side panel(M15)── */
export const ShowTimePopoverOpen: Story = {
  name: '日期加時間:浮層展開狀態',
  parameters: { docs: { description: { story: '日期加時間打開的樣子:月曆右邊是時間欄(頂端用欄位同一種寫法顯示目前選的時間,預設 zh-TW 是「下午2:30」;下面是「時(12、01…11)/ 分 / 上午下午」三欄捲動選,24 小時的語系是「時 / 分」兩欄),底下是「此刻」與「確定」。時間欄跟月曆一樣高,頂端那列跟月曆的「年月」列對齊(2026-05-02 設計準則)。' } } },
  render: () => {
    const [v, setV] = React.useState<string>('2026-04-15T14:30:00')
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 480)
      <div className="pb-[480px]">
        <DatePicker showTime value={v} onChange={setV} className="max-w-xs" />
      </div>
    )
  },
  play: openPopoverPlay('[role="combobox"]'),
}

/* ── OpenSnapshot:needConfirm date-only(2026-07-05 D4 修 footer gate 死路)── */
export const NeedConfirmDateOnlyOpen: Story = {
  name: '需確認:合約生效日確認',
  parameters: { docs: { description: { story: '需確認模式:選日期只會先暫存(輸入框即時顯示),要按下方「確定」才真正套用。適用選錯成本高的日期,例如合約生效日、帳單結算起算日。' } } },
  render: () => {
    const [effectiveDate, setEffectiveDate] = React.useState('2026-08-01')
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 420px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 420)
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs pb-[420px]">
        <p className="text-caption text-fg-muted">
          合約生效日選錯成本高:點日期先暫存,按「確定」才真正寫入。
        </p>
        {/* 不在欄位下方放「已提交值」讀數:產品裡提交的值就在欄位本身(與 DateGrid 範例同一條,user 2026-11-27 確認頁「不可能會在元件內出現吧？」) */}
        <DatePicker needConfirm value={effectiveDate} onChange={setEffectiveDate} />
      </div>
    )
  },
  play: openPopoverPlay('[role="combobox"]'),
}

/* ── 不可選日期(disabledDate,2026-11-26 產品 canary 回報 C33)── */
// 門市維修預約:週末與 12/25(行憲紀念日)不開放。不可選的日子照 date-grid.spec.md「Disabled day」畫成灰底圓圈 + 淺灰字、點不動;
// 欄位可打字,打進不可選的日期比照解析失敗(date-picker.spec.md「不可選日期」)。
const STORE_CLOSED_DATES = new Set(['2026-12-25'])
const isStoreClosed = (date: Date) => {
  const day = date.getDay()
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return day === 0 || day === 6 || STORE_CLOSED_DATES.has(iso)
}
export const DisabledDates: Story = {
  name: '不可選日期:門市維修預約',
  parameters: { docs: { description: { story: '週末與 12/25 不開放預約:這些日子在日曆上不可選(灰底圓圈 + 淺灰字、點不動、鍵盤跳過);直接打字輸入不開放的日期,欄位標成錯誤、保留打的字讓使用者修。' } } },
  render: () => (
    // @layout-space-magic-ok: 展開快照在欄位下方保留 420px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 與「需確認:合約生效日確認」同一個畫布留白值,規格沒寫這個值、不由 AI 補進規格(F-S7;2026-11-26 新增,C33 範例)
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs pb-[420px]">
      <p className="text-caption text-fg-muted">預約到店維修(週末與 12/25 不開放)</p>
      <LiveDatePicker typeable value="2026-12-08" disabledDate={isStoreClosed} aria-label="預約日期" />
    </div>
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
const isToday = (date: Date) => date.toDateString() === new Date().toDateString() // @nondeterministic-ok: 「今天」就是被測的性質(元件用真實今天判斷「此刻」);「此刻」在任何日期都停用,截圖不隨日期變(2026-11-28 新增;date-picker.spec.md「不可選日期」BL-027 那一條)
export const NowUnavailable: Story = {
  name: '「此刻」停用:門市今天盤點',
  parameters: { docs: { description: { story: '門市今天盤點、暫停預約:今天在月曆上不可選,面板底的「此刻」跟著停用(灰掉、按了不做事、鍵盤仍停得到),滑過或聚焦會說明「今天不可選」。原因的字可用 `labels.nowDisabledReason` 換。' } } },
  render: () => (
    // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 與「日期加時間:浮層展開狀態」同一個畫布留白值,規格沒寫這個值、不由 AI 補進規格(F-S7;2026-11-28 新增,範例出處 date-picker.spec.md「不可選日期」BL-027 那一條)
    <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-xs pb-[480px]">
      <p className="text-caption text-fg-muted">預約到店時間(門市今天盤點,暫停預約)</p>
      <LiveDatePicker showTime value="2026-12-08T10:00:00" disabledDate={isToday} aria-label="預約時間" />
    </div>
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
  name: '日期加時間範圍:浮層展開狀態',
  parameters: { docs: { description: { story: '日期加時間的範圍打開的樣子:一次只編一端,所以只顯示正在編的那一端的一個月(這裡是開始日),右邊是時間欄,底下只有「確定」—— 按下才套用這一端。一次編一端是 Ant Design 範圍選擇器的做法(2026-05-02 設計準則)。' } } },
  render: () => {
    const [range, setRange] = React.useState<[string | null, string | null]>([
      '2026-04-15T09:00:00',
      '2026-04-20T18:00:00',
    ])
    return (
      // @layout-space-magic-ok: 展開快照在欄位下方保留 480px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距)—— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值,原寫法 style paddingBottom: 480)
      <div className="pb-[480px]">
        <DatePicker.Range showTime value={range} onChange={setRange} className="max-w-md" />
      </div>
    )
  },
  play: openPopoverPlay('button[aria-haspopup="dialog"]'),  // 第一個 match = start input
}

/* ── 區間預覽(2026-09-23 user 拍板):滑鼠停在哪一天,就框出「點下去會變成」的區間 ──
   規則表與原話:date-picker.spec.md「區間預覽」;畫法:DateGrid RANGE_PREVIEW_CLASSNAMES。
   三則各教一個狀態(延長 / 縮小 / 重選開始日);play 只開對應那一端並標記停留目標,真實 CSS :hover 由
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

export const RangePreviewExtend: Story = {
  name: '範圍預覽:往後延長(框長過灰色軌道)',
  parameters: { docs: { description: { story: '已選 5/4–5/12、正在選結束日,滑鼠停在 5/20:藍色細框從 5/4 框到 5/20,**長過灰色軌道、跨列畫到白底格上**,框的右端就是停留日的半圓(缺口朝區間);灰色軌道照舊顯示現在的 5/4–5/12。與下一則「往前縮短」成對:這則看框在軌道外,下一則看框在軌道內。' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('end', '2026-05-20'),
}

export const RangePreviewShrink: Story = {
  name: '範圍預覽:往前縮短(框縮在軌道內,尾段只剩灰底)',
  parameters: { docs: { description: { story: '已選 5/4–5/12、正在選結束日,滑鼠停在中段的 5/7:框只到 5/7,**縮在灰色軌道裡面,5/8–5/12 只剩灰底、沒有框**——「現在是 5/4–5/12」與「點下去會變 5/4–5/7」同時看得到,這是灰色軌道留著的理由(Q4);停留日不再畫單獨的一圈。與上一則「往後延長」成對:上一則看框在軌道外,這則看框在軌道內。' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('end', '2026-05-07'),
}

export const RangePreviewStart: Story = {
  name: '範圍預覽:重選開始日',
  parameters: { docs: { description: { story: '已選 5/4–5/12、正在選開始日,滑鼠停在 5/1:框從 5/1 到 5/12,停留日成為框的左端半圓(缺口朝右);結束日之後的日子不可點也不預覽。(兩月視圖不渲染鄰月日子,所以停留點取本月的 5/1,不取四月底)' } } },
  render: () => <RangePreviewCanvas />,
  play: rangePreviewPlay('start', '2026-05-01'),
}

/* ── showTime + Range:活動時段 ── */
export const ShowTimeRange: Story = {
  name: '日期加時間範圍:活動時段',
  render: () => {
    const [range, setRange] = React.useState<[string | null, string | null]>([
      '2026-04-15T09:00:00',
      '2026-04-15T18:00:00',
    ])
    return (
      <div className="flex flex-col gap-[var(--layout-space-tight)] max-w-lg">
        <p className="text-caption text-fg-muted">
          範圍 + 時間:點開始欄選起始日期與時間,點結束欄選結束的日期與時間;兩端都選好、按下方「確定」才會套用。
        </p>
        <DatePicker.Range
          showTime
          minuteStep={15}
          value={range}
          onChange={setRange}
          placeholder={['活動開始', '活動結束']}
          clearable
        />
      </div>
    )
  },
}

/* ── View（DataTable cell 用）── */
export const View: Story = {
  name: '檢視樣式',
  render: () => (
    // 「標籤 → 唯讀值」一列一組 = DescriptionList(story-rules.md「整頁情境」「key/value 用 DescriptionList」);列距與標籤 ↔ 值的距離都由它擁有
    <DescriptionList orientation="horizontal" className="max-w-sm">
      <DescriptionItem label="預設格式">
        <DatePicker mode="view" value="2026-04-02" />
      </DescriptionItem>
      <DescriptionItem label="完整日期">
        {/* 明寫 en-US:元件預設語系 2026-11-24 起是 zh-TW,不寫會跟下一列「中文日期」一模一樣 */}
        <DatePicker mode="view" value="2026-04-02" locale="en-US" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
      </DescriptionItem>
      <DescriptionItem label="中文日期">
        <DatePicker mode="view" value="2026-04-02" locale="zh-TW" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
      </DescriptionItem>
      <DescriptionItem label="尚未填寫">
        <DatePicker mode="view" value={null} />
      </DescriptionItem>
    </DescriptionList>
  ),
}
