// M22 retrofit DONE 2026-05-03 v11(spec.md SSOT bears full citations; anatomy claim「Ant Design / Google Calendar TimePicker」line 150 = spec-derived `@benchmark-unverified` visual)
// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   StateBehavior covered by ColorMatrix「Trigger Field family + Panel item
//     SelectMenu family」雙層狀態對照(trigger:default / hover / focus / open /
//     disabled / error,panel:default / hover / selected / disabled)+ ModeMatrix(6.)
//     edit / readonly / disabled / empty / error / clearable 6 模式視覺對照。
//     TimePicker 的色彩繼承上游 SSOT(Field + SelectMenu),無 own state 變化,
//     集中於 ColorMatrix + ModeMatrix 比拆 5. 更直觀。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { TimePicker } from './time-picker'
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * TimePicker 設計規格 — 完整技術規格。anatomy 7 story(6-canonical 去 StateBehavior,
 * 加元件特有 ModeMatrix / PrecisionMatrix;見 spec「為何無 StateBehavior」)。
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

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleSection title="時間欄位與選時面板" description="點欄位調整時、分，選項變更後立即更新欄位。「確定」關閉面板。">
      <LiveTimePicker value="09:00" aria-label="時間選擇器總覽" />
    </ExampleSection>
  ),
}

// ColorMatrix — Trigger(Field family)+ Panel item(MenuItem family) 色彩對照;兩層色彩分別繼承不同 SSOT,本 story 展示整合對照。
export const ColorMatrix: Story = {
  name: '色彩對照表',
  // 有表格的這一則用 padded(同其他元件的設計規格頁):置中版面會讓外框跟著表格內容寬走,窄畫面整頁被撐寬、表格自帶的橫捲不作用
  parameters: { layout: 'padded' },
  render: () => {
    return (
      <ExampleStack>
        <ExampleSection title="時間欄位" description="焦點移到面板時，欄位維持主色框線。有錯誤時維持錯誤色。">
          <DocTable aria-label="時間欄位色彩表">
              <thead>
                <tr>
                  <Th>State</Th>
                  <Th>Background</Th>
                  <Th>Border</Th>
                  <Th>Foreground</Th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <Td mono>default</Td>
                  <Td><TokenCell token="--surface" /></Td>
                  <Td><TokenCell token="--border" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>hover</Td>
                  <Td><TokenCell token="--surface" /></Td>
                  <Td><TokenCell token="--border-hover" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>focus / open</Td>
                  <Td><TokenCell token="--surface" /></Td>
                  <Td><TokenCell token="--primary" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
                <tr>
                  <Td mono>disabled</Td>
                  <Td><TokenCell token="--bg-disabled" /></Td>
                  <Td><TokenCell token="transparent" /></Td>
                  <Td><TokenCell token="--fg-disabled" /></Td>
                </tr>
                <tr>
                  <Td mono>error</Td>
                  <Td><TokenCell token="--surface" /></Td>
                  <Td><TokenCell token="--error" /></Td>
                  <Td><TokenCell token="--foreground" /></Td>
                </tr>
              </tbody>
            </DocTable>
          <div className="flex gap-3">
            <LiveTimePicker value="09:00" aria-label="時間欄位配色(預設)" />
            <LiveTimePicker value="09:00" error aria-label="時間欄位配色(錯誤狀態)" />
            <LiveTimePicker value="09:00" disabled aria-label="時間欄位配色(停用)" />
          </div>
        </ExampleSection>

        {/* Panel layer */}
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

/** 尺寸矩陣 sm / md(預設) / lg */
export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <SpecLabel className="w-16 shrink-0">sm</SpecLabel>
        <LiveTimePicker size="sm" value="09:00" aria-label="小尺寸時間選擇器" />
      </div>
      <div className="flex items-center gap-3">
        <SpecLabel className="w-16 shrink-0">md 預設</SpecLabel>
        <LiveTimePicker size="md" value="09:00" aria-label="中尺寸時間選擇器" />
      </div>
      <div className="flex items-center gap-3">
        <SpecLabel className="w-16 shrink-0">lg</SpecLabel>
        <LiveTimePicker size="lg" value="09:00" aria-label="大尺寸時間選擇器" />
      </div>
    </div>
  ),
}

/** Mode / error 狀態 matrix */
export const ModeMatrix: Story = {
  name: '模式對照',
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

/** Panel 精度:showSeconds 多一欄秒(預設語系 zh-TW 是 12 小時:時 / 分 / 上下午三欄 vs 時 / 分 / 秒 / 上下午四欄;24 小時語系沒有上下午欄,是兩欄 vs 三欄)/ 12 / 24 小時跟語系 / minuteStep 粒度 */
export const PrecisionMatrix: Story = {
  name: '精度對照',
  render: () => (
    <div className="flex flex-col gap-3 w-80">
      <ExampleGroup>
        <SpecLabel as="div">預設選到分鐘（HH:mm）</SpecLabel>
        <LiveTimePicker value="09:00" aria-label="選到分鐘的時間選擇器" />
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">showSeconds 加入秒欄（HH:mm:ss）</SpecLabel>
        <LiveTimePicker value="09:00:00" showSeconds aria-label="選到秒的時間選擇器" />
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
      <ExampleGroup>
        <SpecLabel as="div">每刻鐘一格（minuteStep=15）</SpecLabel>
        <LiveTimePicker value="09:00" minuteStep={15} aria-label="15 分鐘間隔時間選擇器" />
      </ExampleGroup>
      <ExampleGroup>
        <SpecLabel as="div">限制時段（disabledTime）</SpecLabel>
        <LiveTimePicker
          value="09:00"
          disabledTime={() => ({ disabledHours: [0, 1, 2, 3, 4, 5] })}
          aria-label="限制可選時段的時間選擇器"
        />
      </ExampleGroup>
    </div>
  ),
}

/** Inspector — live props 調整驗規格 */
export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '選擇時間後，控制面板的 value 會同步更新。打開 showSeconds，再選一個秒數，比較欄位與 value 的格式。' } },
  },
  args: {
    value: '09:00',
    size: 'md',
    clearable: false,
    showSeconds: false,
    minuteStep: 1,
    disabled: false,
    error: false,
    placeholder: '請選擇時間',
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    minuteStep: { control: 'inline-radio', options: [1, 5, 10, 15, 30] },
  },
  render: function Render(args) {
    const [, updateArgs] = useArgs<React.ComponentProps<typeof TimePicker>>()
    return <TimePicker {...args} onChange={(value) => updateArgs({ value })} aria-label="時間選擇器檢閱器" />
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
          <li>按 Enter、空白鍵或向下鍵開啟面板。按 Esc 關閉並回到欄位。</li>
          <li>Tab 和 Shift+Tab 在時、分、秒與上下午之間移動，略過未顯示的欄位。</li>
          <li>上下鍵選值。Home 和 End 跳到本欄首尾可用值。每次選取都會更新時間，按「確定」只關閉面板。</li>
        </TutorialList>
      </ExampleSection>
    </ExampleStack>
  ),
}
