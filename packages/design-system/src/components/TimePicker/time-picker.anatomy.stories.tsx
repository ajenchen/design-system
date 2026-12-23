// M22 retrofit DONE 2026-05-03 v11(spec.md SSOT bears full citations; anatomy claim「Ant Design / Google Calendar TimePicker」line 150 = spec-derived `@benchmark-unverified` visual)
// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale: 規則主人 = time-picker.spec.md(2026-12-23 複查)
//   StateBehavior N/A — 四種模式與驗證錯誤跟所有輸入欄位相同,看 Field 展示 ValueInsteadOfControl 與 FormValidation;面板選項的狀態色在本頁 ColorMatrix,要自己切用 Inspector 的 mode / error。
//   SizeMatrix N/A — 高度、圖示、字級跟所有輸入欄位相同,看 Field 規格 SizeMatrix;要自己切用 Inspector 的 size。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { TimePicker } from './time-picker'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * TimePicker 設計規格 — 只放時間欄位自己的答案:組成、面板選項的顏色、精度與語系、鍵盤。
 * 跟其他輸入欄位相同的(模式、尺寸、外框色)不重複,見檔頭 @anatomy-rationale。
 * 深度規格見 `time-picker.spec.md`。
 */

const meta: Meta<typeof TimePicker> = {
  title: 'Design System/Components/TimePicker/設計規格',
  component: TimePicker,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof TimePicker>

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveTimePicker({ value: initial, ...rest }: React.ComponentProps<typeof TimePicker>) {
  const [value, setValue] = React.useState(initial)
  return <TimePicker {...rest} value={value} onChange={setValue} />
}

const STRUCTURE = [
  { title: '欄位', parts: [{ name: '時間', color: 'success' }, { name: '清除 ×', color: 'error' }, { name: '時鐘', color: 'info' }] },
  { title: '面板', parts: [{ name: '時', color: 'success' }, { name: '分', color: 'success' }, { name: '秒', color: 'success' }, { name: '上午／下午', color: 'success' }] },
  { title: '面板底部', parts: [{ name: '此刻', color: 'info' }, { name: '確定', color: 'info' }] },
]

export const Overview: Story = {
  name: '元件總覽',
  parameters: { layout: 'padded' },
  render: () => (
    <ExampleStack>
      <ExampleSection title="時間欄位與選時面板" description="點欄位調整時、分，選項變更後立即更新欄位。「確定」關閉面板。">
        <div className="max-w-80">
          <LiveTimePicker value="09:00" aria-label="時間選擇器總覽" />
        </div>
      </ExampleSection>

      <ExampleSection title="組成" description={<>開啟 <code>clearable</code> 而且有值，才出現清除鈕。開啟 <code>showSeconds</code> 才有秒。12 小時制的語系才有上午／下午。</>}>
        <div className="flex gap-8 max-md:flex-wrap">
          {STRUCTURE.map(({ title, parts }) => (
            <div key={title} className="flex flex-col gap-2 items-start">
              <SpecLabel strong>{title}</SpecLabel>
              <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-1">
                {parts.map((part) => (
                  <span
                    key={part.name}
                    className="rounded px-2 py-1 text-caption whitespace-nowrap border border-dashed"
                    style={{ borderColor: `var(--${part.color})`, backgroundColor: `var(--${part.color}-subtle)`, color: `var(--${part.color}-text)` }}
                  >
                    {part.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="時間專用的屬性">
        <DocTable aria-label="時間選擇器屬性表">
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
          <tbody>
            {[
              ['value', 'string | null', '—', '「09:00」，選到秒時是「09:00:00」'],
              ['minuteStep', '1 | 5 | 10 | 15 | 30', '1', '分鐘欄每隔幾分鐘一格'],
              ['showSeconds', 'boolean', 'false', '面板多一欄秒，欄位也寫到秒'],
              ['disabledTime', '(parts) => { disabledHours?, … }', '—', '不能選的時、分、秒變灰，仍列在原位。小時填 0–23'],
              ['clearable', 'boolean', 'false', '允許留空時才開啟'],
              ['locale', 'string', "'zh-TW'", '決定 12 或 24 小時制，以及欄位和面板的寫法'],
            ].map(([name, type, fallback, desc]) => (
              <tr key={name}><Td mono>{name}</Td><Td mono>{type}</Td><Td mono>{fallback}</Td><Td>{desc}</Td></tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// 只列面板選項:欄位外框色跟所有輸入欄位相同(Field 規格 ColorMatrix)。選中用灰底不用藍底,是時間面板自己的答案(time-picker.spec.md「欄內 item 狀態」)
export const ColorMatrix: Story = {
  name: '色彩對照表',
  // 有表格的這一則用 padded(同其他元件的設計規格頁):置中版面會讓外框跟著表格內容寬走,窄畫面整頁被撐寬、表格自帶的橫捲不作用
  parameters: { layout: 'padded' },
  render: () => {
    return (
      <ExampleStack>
        <ExampleSection title="面板選項" description="選中的時、分、秒和上下午各自保留灰底，滑鼠移入也不變色。">
          <DocTable aria-label="面板選項色彩表">
              <thead>
                <tr>
                  <Th>State</Th>
                  <Th>Background</Th>
                  <Th>Foreground</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td mono>default</Td>
                  <Td><TokenCell token="transparent" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>hover</Td>
                  <Td><TokenCell token="--neutral-hover" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>selected</Td>
                  <Td><TokenCell token="--neutral-selected" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>disabled(disabledTime)</Td>
                  <Td><TokenCell token="transparent" /></Td>
                  <Td><TokenCell token="--fg-disabled" display="--fg-disabled + cursor-not-allowed" /></Td>
                </tr>
              </tbody>
            </DocTable>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// 量測依據 visual-assertions.json(timepicker-modes.png);讀者看 Field 展示 ValueInsteadOfControl,或在 Inspector 切 mode
export const ModeMatrix: Story = {
  name: '模式對照',
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-3 w-80">
      {([
        ['可編輯', {}],
        ['唯讀', { mode: 'readonly' }],
        ['已停用', { disabled: true }],
        ['尚未選擇', { value: '', placeholder: '請選擇時間' }],
        ['有錯誤', { error: true }],
        ['可清除', { clearable: true }],
      ] as const).map(([label, props]) => (
        <div key={label} className="flex items-center gap-3">
          <SpecLabel className="w-20 shrink-0">{label}</SpecLabel>
          <LiveTimePicker value="09:00" {...props} aria-label={label} />
        </div>
      ))}
    </div>
  ),
}

/** Panel 精度:showSeconds 多一欄秒(預設語系 zh-TW 是 12 小時:時 / 分 / 上下午三欄 vs 時 / 分 / 秒 / 上下午四欄;24 小時語系沒有上下午欄,是兩欄 vs 三欄)/ 12 / 24 小時跟語系。間隔與不能選的時段各在 MeetingSlot、EmployeeShiftSchedule 操作 */
export const PrecisionMatrix: Story = {
  name: '精度對照',
  render: () => (
    <div className="flex flex-col gap-3 w-80">
      <ExampleGroup>
        <SpecLabel as="div">預設選到分鐘（HH:mm）</SpecLabel>
        <LiveTimePicker value="09:00" aria-label="選到分鐘的時間選擇器" />
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">showSeconds 加入秒欄，clearable 可清除（HH:mm:ss）</SpecLabel>
        <LiveTimePicker value="14:35:22" showSeconds clearable aria-label="選到秒的時間選擇器" />
      </ExampleGroup>
      {/* 12 / 24 小時跟語系(TIME-12H-PANEL(定)2026-11-26;time-picker.spec.md「顯示格式化」):同一個時刻、同一份判斷,
          欄位的字、面板的欄、空白提示字一起換 */}
      <ExampleGroup>
        <SpecLabel as="div">台北（zh-TW）上午或下午在時間前</SpecLabel>
        <div className="flex flex-col gap-2">
          <LiveTimePicker value="14:30" locale="zh-TW" aria-label="台北辦公室週會開始時間" />
          <LiveTimePicker value={null} locale="zh-TW" aria-label="台北辦公室週會結束時間" />
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">紐約（en-US）AM 或 PM 在時間後</SpecLabel>
        <div className="flex flex-col gap-2">
          <LiveTimePicker value="14:30" locale="en-US" aria-label="紐約辦公室週會開始時間" />
          <LiveTimePicker value={null} locale="en-US" aria-label="紐約辦公室週會結束時間" />
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">倫敦（en-GB）24 小時制</SpecLabel>
        <div className="flex flex-col gap-2">
          <LiveTimePicker value="14:30" locale="en-GB" aria-label="倫敦辦公室週會開始時間" />
          <LiveTimePicker value={null} locale="en-GB" aria-label="倫敦辦公室週會結束時間" />
        </div>
      </ExampleGroup>
    </div>
  ),
}

/** Inspector — live props 調整驗規格 */
export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    value: '09:00',
    mode: 'edit',
    size: 'md',
    clearable: false,
    showSeconds: false,
    minuteStep: 1,
    error: false,
    placeholder: '請選擇時間',
  },
  argTypes: {
    mode: { control: 'inline-radio', options: ['edit', 'view', 'readonly', 'disabled'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    minuteStep: { control: 'inline-radio', options: [1, 5, 10, 15, 30] },
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs<React.ComponentProps<typeof TimePicker>>()
    return (
      <ExampleSection
        className="max-w-md"
        description={<>選時間後，控制面板的 <code>value</code> 會跟著更新。打開 <code>showSeconds</code> 再選一次，比較欄位和 <code>value</code> 的寫法。高度、外框色和四種模式跟其他輸入欄位相同，對照見 <StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">Field 設計規格</StoryLink>。</>}
      >
        <TimePicker {...args} onChange={(value) => updateArgs({ value })} aria-label="時間選擇器檢閱器" />
      </ExampleSection>
    )
  },
}

// ═══════════════════════════════════════════════════════════════════════════
// 7. Accessibility — ARIA roles + keyboard map
// ═══════════════════════════════════════════════════════════════════════════

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack>
      <ExampleSection title="欄位與選項" paragraph>
        <DocText>觸發欄位使用 <code>role="combobox"</code>，以 <code>aria-expanded</code> 表示開合。Field 會關聯標籤，獨立使用時請提供 <code>aria-label</code>。</DocText>
        <DocText>各欄為 <code>listbox</code>，每個 <code>option</code> 用 <code>aria-selected</code> 表示選取。</DocText>
      </ExampleSection>
      <ExampleSection title="鍵盤操作" paragraph>
        <TutorialList>
          <li>按 Enter、空白鍵或向下鍵開啟面板。按 Esc 關閉並回到欄位，已選的時間會留著。</li>
          <li>Tab 和 Shift+Tab 在時、分、秒與上下午之間移動，略過未顯示的欄位。</li>
          <li>上下鍵選值。Home 和 End 跳到本欄首尾可用值。每次選取都會更新時間，按「確定」只關閉面板。</li>
        </TutorialList>
      </ExampleSection>
    </ExampleStack>
  ),
}
