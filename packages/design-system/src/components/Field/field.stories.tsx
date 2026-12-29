// @story-history: Field 是 compound component(FieldLabel / FieldError / FieldDescription / FieldGroup),hasSizes / Default 由 anatomy.stories.tsx SizeMatrix + Inspector auto-compile owns(2026-05-15 F-migration);showcase 展示 Vertical / Horizontal 兩種 orientation 真實 form 情境。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import * as React from 'react'
import { Field, FieldLabel, FieldLabelAction, FieldDescription, FieldError, FieldGroup, useFormValidation } from './field'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Slider } from '@/design-system/components/Slider/slider'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Select } from '@/design-system/components/Select/select'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Rating } from '@/design-system/components/Rating/rating'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { InlineSearchYieldWidthProbe, ViewAlignmentProbe } from './_field-contract-probes'
import { ReadingContextDemo, ReadingContextFixture } from './_demo-reading-context'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SaveButtons } from '@/design-system/stories-helpers/scene/save-buttons'

const meta: Meta = {
  title: 'Design System/Components/Field/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: 'Field 把標籤、輸入區、說明與錯誤訊息放在一起。點標籤即可移到對應的欄位。整塊資料都不會編輯時，用 DescriptionList。' } },
  },
}
export default meta

type Story = StoryObj

// ── 表單驗證:放第一則,讀者一進頁看到的就是一張真的表單(兩張表的實作在下方「表單驗證(useFormValidation)」)──

export const FormValidation: Story = {
  name: '建立與更新時的表單驗證',
  // Toast 的 Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個);兩張表共用這一個
  render: () => (
    <>
    <Toaster />
    <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
      <ExampleSection
        className="max-w-80"
        title="更新專案設定"
        description="修改後才能儲存。試著把名稱改成「產品路線圖 Q3」再儲存，查看名稱重複的提示。按「還原」改回全部，Escape 只改回一欄。"
      >
        <UpdateProjectSettingsForm />
      </ExampleSection>
      <ExampleSection
        className="max-w-80"
        title="建立新專案"
        description="先留空，按「建立專案」找出第一個需要修正的欄位。開始輸入後，該欄的錯誤訊息就會消失。"
      >
        <CreateProjectForm />
      </ExampleSection>
    </div>
    </>
  ),
}

// ── 垂直(測試專用)────────────────────────────────────────────────────
// 標準圖與 agent-decision-card-validation-invariant 量它的欄位間距與錯誤字樣;讀者看設計規格「方向與控制元件對照」與展示「建立與更新時的表單驗證」。

// 一進頁停在剛離開必填欄位的樣子;開始輸入就收起錯誤,離開時再檢查(form-validation.spec.md「已出錯的欄位」)
function PasswordField() {
  const [password, setPassword] = React.useState('')
  const [checked, setChecked] = React.useState(true)
  const error = !checked || password.length >= 8 ? undefined : password ? '密碼至少要 8 碼' : '請輸入密碼'
  return (
    <Field required invalid={!!error}>
      <FieldLabel>密碼</FieldLabel>
      <Input
        type="password"
        placeholder="至少 8 碼"
        value={password}
        onChange={(e) => { setPassword(e.target.value); setChecked(false) }}
        onBlur={() => setChecked(true)}
      />
      <FieldError>{error}</FieldError>
    </Field>
  )
}

export const Vertical: Story = {
  name: '垂直',
  tags: ['test-only'],
  parameters: { layout: 'fullscreen' },
  render: () => (
    // 表單限寬 = WidthContainer(width-container.spec.md「範例怎麼寫」):區塊夠寬時置中、窄了兩側固定 loose;
    // 畫布就是內容區 → layout fullscreen(畫布外層的 1rem 內距不疊上 loose),上下由 data-layout-body 給
    <WidthContainer maxWidth={384} data-layout-body="hug">
      <FieldGroup>
        <Field required>
          <FieldLabel>姓名</FieldLabel>
          <Input placeholder="請輸入姓名" />
          <FieldDescription>中英文皆可</FieldDescription>
        </Field>

        <Field>
          <FieldLabel>Email</FieldLabel>
          <Input placeholder="name@example.com" />
        </Field>

        <PasswordField />

        <Field>
          <FieldLabel>備註</FieldLabel>
          <Input placeholder="選填" />
          <FieldDescription>其他專案相關說明</FieldDescription>
        </Field>
      </FieldGroup>
    </WidthContainer>
  ),
}

// ── 標籤旁的說明圖示(FieldLabel info)────────────────────────────────────
// @story-history: 2026-09-26 補 —— 此前全 repo 沒有任何範例用到 `<FieldLabel info>`,ⓘ 的平常 / 滑過樣子
// 在預覽站看不到(M15)。ⓘ = 給資訊的觸發處(hit-area-canonical.md 三-1):平常淡、滑過深一階、游標一般箭頭。

export const LabelInfo: Story = {
  name: '標籤旁的說明圖示',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <WidthContainer maxWidth={384} data-layout-body="hug">
      <FieldGroup>
        <Field>
          <FieldLabel info="開立公司發票才需要填寫;個人發票可以留空">統一編號</FieldLabel>
          <Input placeholder="8 碼數字" />
        </Field>

        <Field required>
          <FieldLabel info="每月帳單與付款收據會寄到這個信箱">帳單寄送 Email</FieldLabel>
          <Input placeholder="billing@example.com" />
        </Field>
      </FieldGroup>
    </WidthContainer>
  ),
  // 點擊範圍(2026-11-26 C8 (b) 把 ⓘ 移出 <label> 之後):標籤列上 ⓘ 以外的地方 —— 文字右邊的空白、文字與 ⓘ 之間的 4px、文字本身 —— 點了都聚焦輸入框
  //(同修前整列都是 <label>);點 ⓘ 是看說明,不聚焦。而且一下只交給控件一次:label 交給控件 = 對控件派一次 click,
  // 勾選類控件就是切一次 —— 數控件收到幾次 click,文字上點一下若被原生與外層轉送各交一次就是 2(勾選框一下切兩次)。
  // 最後移開焦點,畫面回到初始狀態
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const input = within(canvasElement).getByPlaceholderText('8 碼數字')
    const row = canvasElement.querySelector<HTMLElement>('[data-field-slot="label"]')!
    const info = within(row).getByRole('button')
    const rowBox = row.getBoundingClientRect()
    const infoBox = info.getBoundingClientRect()
    const midY = infoBox.top + infoBox.height / 2
    const blank = doc.elementFromPoint(rowBox.right - 4, midY) as HTMLElement
    const gap = doc.elementFromPoint(infoBox.left - 2, midY) as HTMLElement
    const text = within(row).getByText('統一編號')
    // 量具先證明點到的真的是空白:文字右邊 = 外層本身、文字與 ⓘ 之間 = 那層 inline-flex
    await expect(blank).toBe(row)
    await expect(gap).toBe(row.firstElementChild)
    let activations = 0
    const countActivation = () => { activations += 1 }
    input.addEventListener('click', countActivation)
    const press = async (target: HTMLElement) => {
      ;(doc.activeElement as HTMLElement | null)?.blur()
      activations = 0
      await userEvent.click(target)
      return { focused: doc.activeElement === input, activations }
    }
    await expect(await press(info)).toEqual({ focused: false, activations: 0 })
    await expect(await press(blank)).toEqual({ focused: true, activations: 1 })
    await expect(await press(gap)).toEqual({ focused: true, activations: 1 })
    await expect(await press(text)).toEqual({ focused: true, activations: 1 })
    input.removeEventListener('click', countActivation)
    input.blur()
  },
}

// ── 標籤行的次要動作(FieldLabelAction,0.1.0-beta.158;field.spec.md「Field 次要 action 的預留位置」)────────────
// 情境:專案管理工具的「建立任務」表單 —— 描述可以從團隊範本帶入、提醒可以重設回預設值。

const REMINDER_OPTIONS = [
  { value: '1d', label: '截止前 1 天' },
  { value: '3d', label: '截止前 3 天' },
  { value: '1w', label: '截止前 1 週' },
  { value: 'none', label: '不提醒' },
]
const DEFAULT_REMINDER = '1d'
const TASK_TEMPLATE = '背景:\n驗收條件:\n相關連結:'

function TaskFormWithLabelActions() {
  const [description, setDescription] = React.useState('')
  const [reminder, setReminder] = React.useState('1w')
  return (
    <WidthContainer maxWidth={384} data-layout-body="hug">
      <FieldGroup>
        <Field>
          <FieldLabel>描述</FieldLabel>
          <FieldLabelAction onClick={() => setDescription(TASK_TEMPLATE)}>從範本帶入</FieldLabelAction>
          <Textarea rows={4} placeholder="這個任務要完成什麼" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel>提醒</FieldLabel>
          <FieldLabelAction disabled={reminder === DEFAULT_REMINDER} onClick={() => setReminder(DEFAULT_REMINDER)}>重設</FieldLabelAction>
          <Select options={REMINDER_OPTIONS} value={reminder} onChange={(v) => setReminder(String(v))} />
          <FieldDescription>預設截止前 1 天寄通知給負責人</FieldDescription>
        </Field>
      </FieldGroup>
    </WidthContainer>
  )
}

export const LabelAction: Story = {
  name: '標籤行的次要動作',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          '按「從範本帶入」填入任務描述，再試著重設提醒。回到預設值後，「重設」會停用。',
      },
    },
  },
  render: () => <TaskFormWithLabelActions />,
}

// 量測用(標籤行高度 / 右端 / 水平排 / 停用 / 長標籤換行;本機與審查的幾何探針量這一則):不是讀者看的範例
function LabelActionGeometryCases() {
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">{/* width-container-allow: test-only 量測範例「標籤行次要動作(量測用)」的內容,只服務量測 */}
      <section data-geometry-case="vertical">
        <Field>
          <FieldLabel>負責人</FieldLabel>
          <FieldLabelAction>指派給我</FieldLabelAction>
          <Input placeholder="輸入姓名搜尋" />
        </Field>
      </section>
      <section data-geometry-case="vertical-plain">
        <Field>
          <FieldLabel>負責人</FieldLabel>
          <Input placeholder="輸入姓名搜尋" />
        </Field>
      </section>
      <section data-geometry-case="vertical-info-required">
        <Field required>
          <FieldLabel info="團隊範本由專案管理員維護">描述</FieldLabel>
          <FieldLabelAction>從範本帶入</FieldLabelAction>
          <Input placeholder="這個任務要完成什麼" />
        </Field>
      </section>
      <section data-geometry-case="vertical-long-label" className="w-60">
        <Field>
          <FieldLabel>這個任務完成後要通知的其他專案成員與外部協作者</FieldLabel>
          <FieldLabelAction>全選</FieldLabelAction>
          <Input placeholder="輸入姓名搜尋" />
        </Field>
      </section>
      <section data-geometry-case="disabled">
        <Field disabled>
          <FieldLabel>提醒</FieldLabel>
          <FieldLabelAction>重設</FieldLabelAction>
          <Input value="截止前 1 週" onChange={() => {}} />
        </Field>
      </section>
      <section data-geometry-case="horizontal">
        <FieldGroup labelWidth={160}>
          <Field orientation="horizontal">
            <FieldLabel>提醒</FieldLabel>
            <FieldLabelAction>重設</FieldLabelAction>
            <Input value="截止前 1 週" onChange={() => {}} />
          </Field>
        </FieldGroup>
      </section>
    </div>
  )
}

export const LabelActionGeometry: Story = {
  name: '標籤行次要動作(量測用)',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => <LabelActionGeometryCases />,
}

// ── Field 狀態 cascade（2026-06-08 補：disabled / mode 透過 context 流給所有 field 控件）──────
// @story-history: Field 透過 context 把 disabled / mode 流給「所有」field 控件。此前無 story 覆蓋此
// cascade，致 picker 漏讀 fieldCtx.mode、Switch/Rating/Slider/PeoplePicker 漏讀 fieldCtx.disabled 的 cascade
// bug 長期隱形（M15）。本 story 為 cascade 視覺驗證 SSOT —— 控件「皆不」自帶 disabled/mode prop，純靠 <Field> cascade。

const CASCADE_PRIORITY = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
]

export const StateCascade: Story = {
  name: '停用與純顯示狀態傳給所有控件',
  // 驗證用(field-text-left-edge 等閘量這一則):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <ExampleGroup>
        <ExampleCaption>{'<Field disabled> — 所有控件自動停用（含 Switch / Rating / Slider / Select / DatePicker）'}</ExampleCaption>
        <div className="flex flex-wrap gap-[var(--layout-space-loose)] max-w-3xl">
          <Field disabled className="w-44"><FieldLabel>負責人</FieldLabel><Input value="王小明" onChange={() => {}} /></Field>
          <Field disabled className="w-44"><FieldLabel>優先級</FieldLabel><Select options={CASCADE_PRIORITY} value="high" onChange={() => {}} aria-label="優先級" /></Field>
          <Field disabled className="w-44"><FieldLabel>截止日</FieldLabel><DatePicker value="2026-06-20" onChange={() => {}} /></Field>
          <Field disabled className="w-44"><FieldLabel>啟用通知</FieldLabel><Switch defaultChecked /></Field>
          <Field disabled className="w-44"><FieldLabel>滿意度</FieldLabel><Rating value={4} aria-label="滿意度" /></Field>
          <Field disabled className="w-44"><FieldLabel>完成度</FieldLabel><Slider value={[60]} onValueChange={() => {}} /></Field>
          <Field disabled className="w-44"><FieldLabel>同意條款</FieldLabel><Checkbox defaultChecked /></Field>
          <Field disabled className="w-44"><FieldLabel>付款方式</FieldLabel><RadioGroup defaultValue="card"><RadioGroupItem value="card" label="信用卡" /><RadioGroupItem value="cash" label="貨到付款" /></RadioGroup></Field>
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <ExampleCaption>{'<Field mode="readonly"> — 鎖定表單:文字控件灰框;boolean/單選 = 灰框 + 勾/叉 icon/選中項(2026-06-12 拍板);Slider 灰框 + 數值、SegmentedControl 灰框 + 選中項、Rating 顯示精簡版「★ 數值」'}</ExampleCaption>
        <div className="flex flex-wrap gap-[var(--layout-space-loose)] max-w-3xl">
          <Field mode="readonly" className="w-44"><FieldLabel>負責人</FieldLabel><Input value="王小明" onChange={() => {}} /></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>同意條款</FieldLabel><Checkbox checked /></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>已啟用</FieldLabel><Switch checked /></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>行銷電子報</FieldLabel><Checkbox /></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>付款方式</FieldLabel><RadioGroup value="card"><RadioGroupItem value="card" label="信用卡" /><RadioGroupItem value="cash" label="貨到付款" /></RadioGroup></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>滿意度</FieldLabel><Rating value={4} aria-label="滿意度" /></Field>
          <Field mode="readonly" className="w-44"><FieldLabel>完成度</FieldLabel><Slider defaultValue={[40]} aria-label="完成度" /></Field>
        </div>
      </ExampleGroup>
      <ExampleGroup>
        <ExampleCaption>{'<Field mode="view"> — 所有控件自動切純展示,值跟唯讀一樣、沒有灰框'}</ExampleCaption>
        <div className="flex flex-wrap gap-[var(--layout-space-loose)] max-w-3xl">
          <Field mode="view" className="w-44"><FieldLabel>負責人</FieldLabel><Input value="王小明" onChange={() => {}} /></Field>
          <Field mode="view" className="w-44"><FieldLabel>優先級</FieldLabel><Select options={CASCADE_PRIORITY} value="high" aria-label="優先級" /></Field>
          <Field mode="view" className="w-44"><FieldLabel>截止日</FieldLabel><DatePicker value="2026-06-20" onChange={() => {}} /></Field>
          <Field mode="view" className="w-44"><FieldLabel>數量</FieldLabel><NumberInput value={42} onChange={() => {}} /></Field>
          <Field mode="view" className="w-44"><FieldLabel>已啟用</FieldLabel><Switch checked /></Field>
          <Field mode="view" className="w-44"><FieldLabel>同意條款</FieldLabel><Checkbox checked /></Field>
        </div>
      </ExampleGroup>
    </div>
  ),
}

// ── 四種模式怎麼選 ──────────────────────────────────────────────────────
// 編輯 / 唯讀 / 檢視 / 停用的正本是 field-controls.spec.md「Mode」「View — 值呈現」;各輸入元件的說明都連到這一則。
// 後四格(評分、兩種滑桿、分段控制)放在 data-row 裡:下方 play 逐一核對三種模式的值與鍵盤停點,其餘格子在 data-row 外,不影響數到的停點。
const LABEL_OPTIONS = [
  { value: 'design', label: '設計' },
  { value: 'marketing', label: '行銷' },
  { value: 'legal', label: '法務' },
]

const FIELD_MODES = [
  { mode: 'edit', title: '編輯（edit）', use: '可以修改。沒有值時顯示提示文字。' },
  { mode: 'readonly', title: '唯讀（readonly）', use: '表單裡這一欄不能修改，但還要能選取、複製或點開連結。仍然佔一個欄位的位置，有值時可用鍵盤聚焦。' },
  { mode: 'view', title: '檢視（view）', use: '只顯示資料，沒有外框，也不佔鍵盤停留點。整塊資料都不會編輯時，改用 DescriptionList。' },
  { mode: 'disabled', title: '停用（disabled）', use: '條件還沒滿足，暫時不能修改。原因和怎麼解除寫在欄位下方。' },
] as const

function FieldsInMode({ mode }: { mode: (typeof FIELD_MODES)[number]['mode'] }) {
  const [labels, setLabels] = React.useState(['design', 'marketing'])
  const state = mode === 'disabled' ? { disabled: true } : { mode }
  return (
    <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
      <Field {...state} className="w-44">
        <FieldLabel>負責人</FieldLabel>
        <Input defaultValue="王小明" />
        {mode === 'disabled' && <FieldDescription>專案鎖定中，解除鎖定後才能更換負責人</FieldDescription>}
      </Field>
      <Field {...state} className="w-44"><FieldLabel>優先級</FieldLabel><Select options={CASCADE_PRIORITY} defaultValue="high" /></Field>
      <Field {...state} className="w-44"><FieldLabel>標籤</FieldLabel><Combobox options={LABEL_OPTIONS} value={labels} onChange={setLabels} /></Field>
      <Field {...state} className="w-44"><FieldLabel>同意條款</FieldLabel><Checkbox defaultChecked /></Field>
      <Field {...state} className="w-44"><FieldLabel>專案通知（部分開啟）</FieldLabel><Checkbox defaultChecked="indeterminate" /></Field>
      <Field {...state} className="w-44"><FieldLabel>公開專案</FieldLabel><Switch defaultChecked /></Field>
      <Field {...state} className="w-44"><FieldLabel>付款方式</FieldLabel><RadioGroup defaultValue="card"><RadioGroupItem value="card" label="信用卡" /><RadioGroupItem value="cash" label="貨到付款" /></RadioGroup></Field>
      <Field {...state} className="w-44"><FieldLabel>備註（未填）</FieldLabel><Input placeholder="例如週五前完成" /></Field>
      <div data-row={mode} className="contents">
        <Field {...state} className="w-44"><FieldLabel>滿意度</FieldLabel><Rating defaultValue={4} /></Field>
        <Field {...state} className="w-44"><FieldLabel>完成度（%）</FieldLabel><Slider defaultValue={[40]} /></Field>
        <Field {...state} className="w-44"><FieldLabel>年齡範圍</FieldLabel><Slider defaultValue={[20, 60]} /></Field>
        <Field {...state} className="w-44"><FieldLabel>計費週期</FieldLabel><SegmentedControl width="fill" defaultValue="year"><SegmentedControlItem value="month">月繳</SegmentedControlItem><SegmentedControlItem value="year">年繳</SegmentedControlItem></SegmentedControl></Field>
      </div>
    </div>
  )
}

export const ValueInsteadOfControl: Story = {
  name: '四種模式怎麼選',
  parameters: { docs: { description: { story: '四段是同一組欄位，往下對照同一格的變化。唯讀和檢視時，勾選與開關改用圖示表示，單選、[滑桿](?path=/story/design-system-components-slider-設計原則--usage-guidance)和分段控制只顯示選到的值。評分顯示一顆星和分數，唯讀時也沒有灰底。除了編輯，沒有值的欄位預設都顯示短橫線。' } } },
  render: () => (
    <ExampleStack>
      {FIELD_MODES.map(({ mode, title, use }) => (
        <ExampleSection key={mode} title={title} description={use}>
          <FieldsInMode mode={mode} />
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
  play: async ({ canvasElement }) => {
    const row = (mode: string) => canvasElement.querySelector(`[data-row="${mode}"]`)!
    await expect(row('edit').querySelectorAll('[role="slider"]').length, '編輯態照常畫控件').toBe(4)
    for (const mode of ['readonly', 'view']) {
      await expect(row(mode).querySelectorAll('[role="slider"], [role="radio"]').length, `${mode} 不畫控件`).toBe(0)
      for (const value of ['4', '40', '20 – 60', '年繳']) await expect(within(row(mode) as HTMLElement).getByText(value)).toBeVisible()
      await expect(within(row(mode) as HTMLElement).queryByText('月繳')).toBeNull()
      await expect(row(mode).querySelectorAll('[tabindex="0"]').length, `${mode} 的停點`).toBe(mode === 'readonly' ? 3 : 0)
    }
  },
}

// ── 停用時顯示提示字(`showPlaceholderWhenDisabled`;field-controls.spec.md「例外表」)────────────
// 情境:專案管理工具的「建立議題」—— 里程碑與負責人都跟著專案走,沒選專案之前沒有東西可選。

const ISSUE_PROJECTS = [
  { value: 'checkout', label: '結帳流程改版' },
  { value: 'mobile', label: '行動版會員中心' },
]
const PROJECT_MILESTONES: Record<string, { value: string; label: string }[]> = {
  checkout: [{ value: 'beta', label: '內部測試' }, { value: 'launch', label: '正式上線' }],
  mobile: [{ value: 'design', label: '設計定稿' }, { value: 'pilot', label: '小量開放' }],
}
const PROJECT_MEMBERS: Record<string, string[]> = { checkout: ['林雅婷', '陳冠宇'], mobile: ['王小明', '張詠晴'] }

function IssueFormWithDependentFields() {
  const [project, setProject] = React.useState<string | null>(null)
  const [milestone, setMilestone] = React.useState<string | null>(null)
  const [owner, setOwner] = React.useState<React.ComponentProps<typeof PeoplePicker>['value']>(null)
  const chooseProject = (next: string) => { setProject(next); setMilestone(null); setOwner(null) }
  return (
    <WidthContainer maxWidth={384} data-layout-body="hug">
      <FieldGroup>
        <Field>
          <FieldLabel>專案</FieldLabel>
          <Select options={ISSUE_PROJECTS} value={project} onChange={chooseProject} placeholder="選擇專案" />
        </Field>
        <Field disabled={!project}>
          <FieldLabel>里程碑</FieldLabel>
          {/* @ds-misuse-allow: 里程碑屬於專案,沒選專案前要讓人知道先選哪一欄(field-controls.spec.md「例外表」) */}
          <Select showPlaceholderWhenDisabled options={project ? PROJECT_MILESTONES[project] : []} value={milestone} onChange={setMilestone} placeholder={project ? '選擇里程碑' : '請先選擇專案'} />
        </Field>
        <Field disabled={!project}>
          <FieldLabel>負責人</FieldLabel>
          {/* @ds-misuse-allow: 只能指派給專案成員,沒選專案前要讓人知道先選哪一欄(field-controls.spec.md「例外表」) */}
          <PeoplePicker showPlaceholderWhenDisabled people={project ? PROJECT_MEMBERS[project] : []} value={owner} onChange={(next) => setOwner(next[0] ?? null)} placeholder={project ? '選擇負責人' : '請先選擇專案'} />
        </Field>
      </FieldGroup>
    </WidthContainer>
  )
}

export const DisabledPlaceholder: Story = {
  name: '停用時說明下一步',
  parameters: {
    layout: 'fullscreen',
    docs: { description: { story: '停用的欄位沒有值時，預設顯示短橫線。要先填別的欄位才能填這一欄時，可以改成顯示提示字，說明下一步。選了專案，里程碑和負責人就能填。' } },
  },
  render: () => <IssueFormWithDependentFields />,
}

// ── 水平(測試專用)──────────────────────────────────────────────────────
// layout-body-edges-invariant 量它的四邊留白;讀者看設計規格「方向與控制元件對照」。

export const Horizontal: Story = {
  name: '水平',
  tags: ['test-only'],
  parameters: { layout: 'fullscreen' },
  render: () => (
    <WidthContainer maxWidth={672} data-layout-body="hug">
      <FieldGroup labelWidth={120}>
        <Field orientation="horizontal" required>
          <FieldLabel>姓名</FieldLabel>
          <Input placeholder="請輸入姓名" />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel>發票寄送方式</FieldLabel>
          <RadioGroup defaultValue="email">
            <RadioGroupItem value="email" label="電子郵件" />
            <RadioGroupItem value="post" label="郵寄" />
          </RadioGroup>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel>備註</FieldLabel>
          <Input placeholder="選填" />
        </Field>
      </FieldGroup>
    </WidthContainer>
  ),
}

export const HorizontalLabelAlignment: Story = {
  name: '水平:標籤與控件垂直對齊',
  // 驗證用(標籤第一行對齊控件中線的公式):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection title="驗證：單行 label 與 input 中線對齊" description={<>Label 是單行時，文字應與 input 的文字中線完全對齊。這是 padding-top: calc((field-height - 1lh) / 2) 的基本情境。</>}>
        <Field orientation="horizontal" labelWidth="160px">
          <FieldLabel>職稱</FieldLabel>
          <Input placeholder="例如資深產品設計師" />
        </Field>
      </ExampleSection>

      <ExampleSection title="驗證：多行 label 第一行對齊 input 中線" description={<>Label 換行時，第一行仍然與 input 中線對齊，後續行往下流。視覺上 label 從 input 中線往下延伸，而不是從 input 頂部開始。</>}>
        <Field orientation="horizontal" labelWidth="160px">
          <FieldLabel>緊急聯絡人手機(發生狀況時優先撥打)</FieldLabel>
          <Input placeholder="例如 0912-345-678" />
        </Field>
      </ExampleSection>

      <ExampleSection title="驗證：size 切換時 label 自動跟隨" description={<>公式用 <code>var(--field-height-&#123;size&#125;)</code>，size 切換時 padding-top 自動重算，無需 JS 測量。</>}>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          <ExampleGroup>
            <ExampleCaption>小尺寸 sm — 控件高 28px</ExampleCaption>
            <Field orientation="horizontal" labelWidth="100px" size="sm">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="sm" placeholder="name@example.com" />
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>中尺寸 md — 控件高 32px</ExampleCaption>
            <Field orientation="horizontal" labelWidth="100px" size="md">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="md" placeholder="name@example.com" />
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>大尺寸 lg — 控件高 36px</ExampleCaption>
            <Field orientation="horizontal" labelWidth="100px" size="lg">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="lg" placeholder="name@example.com" />
            </Field>
          </ExampleGroup>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Checkbox / Switch 在 Field 內的高度對齊 ─────────────────────────────

export const MixedControlAlignment: Story = {
  name: '混合控制元件的高度對齊',
  // 驗證用(控件區高度節奏):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection title="垂直 Field：Input / Checkbox / Switch 高度節奏一致" description={<>每個欄位的控件區都有相同的最小高度,讓整欄看起來節奏一致。文字輸入框會撐滿整個高度,勾選框與開關則維持原本尺寸並在區內垂直置中。</>}>
        <FieldGroup>
          <Field>
            <FieldLabel>姓名</FieldLabel>
            <Input placeholder="請輸入姓名" />
          </Field>
          <Field>
            <FieldLabel>訂閱電子報</FieldLabel>
            <Checkbox />
          </Field>
          <Field>
            <FieldLabel>開啟通知</FieldLabel>
            <Switch />
          </Field>
        </FieldGroup>
      </ExampleSection>

      <ExampleSection title="水平並排：Input / Checkbox / Switch 中線對齊" description="多個 Field 橫向並排時，每個 Field 的 control 中線都在同一水平線上。">
        <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
          <Field>
            <FieldLabel>姓名</FieldLabel>
            <Input placeholder="請輸入姓名" />
          </Field>
          <Field>
            <FieldLabel>訂閱</FieldLabel>
            <Checkbox />
          </Field>
          <Field>
            <FieldLabel>通知</FieldLabel>
            <Switch />
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection title="Horizontal Field：label 與任何 control 都對齊中線">
        <FieldGroup labelWidth={120}>
          <Field orientation="horizontal">
            <FieldLabel>姓名</FieldLabel>
            <Input placeholder="請輸入姓名" />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>訂閱電子報</FieldLabel>
            <Checkbox />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>開啟通知</FieldLabel>
            {/* 混合表單 = Form-edit → 開關跟其他控件同起點(switch.spec.md「設定列 vs 水平 Field」;2026-10-21 起是預設) */}
            <Switch />
          </Field>
        </FieldGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── SegmentedControl 在 Field 內 ────────────────────────────────────────

export const SegmentedControlInField: Story = {
  name: 'SegmentedControl 作為 Field 控制元件',
  // 驗證用(size / 中線 / disabled 透傳):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection title="Vertical：SegmentedControl 自動繼承 Field size" description={<>分段控制器放進欄位後,會自動沿用欄位設定的尺寸,不需要再單獨指定——跟按鈕、輸入框的做法一致。整個欄位改尺寸時,分段控制器也會跟著一起縮放。</>}>
        <FieldGroup>
          <ExampleGroup>
            <ExampleCaption>小尺寸 sm</ExampleCaption>
            <Field size="sm">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
              <FieldDescription>切換內容呈現方式</FieldDescription>
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>中尺寸 md</ExampleCaption>
            <Field size="md">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>大尺寸 lg</ExampleCaption>
            <Field size="lg">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
            </Field>
          </ExampleGroup>
        </FieldGroup>
      </ExampleSection>

      <ExampleSection title="Horizontal：label 與 SegmentedControl 中線對齊" description={<>水平排列時,分段控制器跟其他控件(輸入框、勾選框、開關)一樣維持相同的行高節奏,標籤的第一行會對齊控件的垂直中線。</>}>
        <FieldGroup labelWidth={120}>
          <Field orientation="horizontal">
            <FieldLabel>名稱</FieldLabel>
            <Input placeholder="例如 Q3 行銷看板" />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>檢視模式</FieldLabel>
            <SegmentedControl defaultValue="list">
              <SegmentedControlItem value="list">清單</SegmentedControlItem>
              <SegmentedControlItem value="board">看板</SegmentedControlItem>
              <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
            </SegmentedControl>
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>訂閱通知</FieldLabel>
            {/* 混合表單(Input/SegmentedControl 同列)= Form-edit 情境 → Switch 跟其他控件同起點
                (switch.spec.md「設定列 vs 水平 Field」;2026-10-21 起是預設,不再需要 ml-0 覆寫)*/}
            <Switch />
          </Field>
        </FieldGroup>
      </ExampleSection>

      <ExampleSection title="Disabled：Field disabled 時 SegmentedControl 跟著 disabled" description={<>跟 Button / Input 相同——Field 的 disabled state 透過 context 傳給 SegmentedControl，consumer 不需要在 SegmentedControl 上重複傳 disabled。</>}>
        <Field disabled>
          <FieldLabel>檢視模式</FieldLabel>
          <SegmentedControl defaultValue="list">
            <SegmentedControlItem value="list">清單</SegmentedControlItem>
            <SegmentedControlItem value="board">看板</SegmentedControlItem>
            <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
          </SegmentedControl>
        </Field>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Slider 跟 Input 並排:驗證 field-height 對齊 ─────────────────────────

export const SliderAlignsWithOtherFields: Story = {
  name: 'Slider 跟 Input / NumberInput 並排',
  // 驗證用(三種控件同高):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleGroup>
      <ExampleCaption>
        把 Slider、Input、NumberInput 並排在同一個 Field 行裡,會看到三者的高度完全對齊(<code>h-field-*</code>)——Slider 的 track/thumb 視覺身分不變,只有容器外高跟著 Field size 變。
      </ExampleCaption>
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <ExampleGroup key={size}>
          <ExampleCaption>size = {size}</ExampleCaption>
          <FieldGroup labelWidth={96}>
            <Field orientation="horizontal">
              <FieldLabel>姓名</FieldLabel>
              <Input size={size} placeholder="請輸入姓名" />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>年齡</FieldLabel>
              <NumberInput size={size} placeholder="0" />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>音量</FieldLabel>
              <Slider size={size} defaultValue={[50]} />
            </Field>
          </FieldGroup>
        </ExampleGroup>
      ))}
      </div>
    </ExampleGroup>
  ),
}

// ── 表單驗證(useFormValidation)──────────────────────────────────────────
// form-validation.spec.md 可執行層 showcase:blur 驗證 / edit 清 error / Escape 回復 /
// submit 全驗 + anchor 第一個錯誤 / 業務錯誤同軌 / Create·Update 按鈕不對稱。

const EXISTING_PROJECT_NAMES = ['產品路線圖 Q3', '客服工單系統'] // 模擬「名稱重複」業務驗證(規則 9)

function UpdateProjectSettingsForm() {
  // 送出成功 → Toast(user 2026-10-01 逐字:「以上噎一律處理到完美，然後送出成功跳提示」;form-validation.spec.md「A11y 預設 › Submit 成功宣告」)。
  // 讀屏由 Toaster 的 polite 朗讀區宣讀(toast.spec.md「DS 自帶完整 announcer」),表單內不再自建 role=status;
  // 業務驗證回傳錯誤時不跳。文案沿用 toast.spec 範例的「名詞 + 已 + 動詞」句型(「專案已儲存」;Polaris "noun + verb",
  // https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/internal-only/toast.mdx#L81-L88)。
  // 存檔後:送出的值成為新的比對基準 → 「儲存」「還原」再度停用、Escape 回到已存的值。
  const form = useFormValidation({
    initialValues: { name: '產品路線圖', ownerEmail: 'pm@acme.com' },
    intent: 'update', // Update:disabled-until-dirty(沒改就不用存)
    validate: {
      name: (v) => (String(v).trim() ? undefined : '專案名稱必填'),
      ownerEmail: (v) => (!String(v).trim() ? 'Email 必填' : /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: (values) => {
      if (EXISTING_PROJECT_NAMES.includes(String(values.name).trim())) {
        return { name: '此專案名稱已存在' } // 業務驗證(規則 9)→ 自動 setError + anchor
      }
      toast({ variant: 'success', title: '專案設定已儲存' })
    },
  })
  return (
    // 表單放進卡片(左右下 loose;最上面是文字,上方 tight —— layoutSpace.spec.md 總原則 ③ 第 1 條):按鈕下方 = 卡片自己的底內距,不貼邊也不另訂(layoutSpace.spec.md 規則 4「最後一個東西 → 容器底邊」;依 user 2026-10-21 09:25 同意的 Q5 建議「表單放進看得見的容器」,原話逐字「Q5可以基於你的建議」)
    <form noValidate onSubmit={form.handleSubmit} className="w-80 border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]" aria-label="專案設定">
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>專案名稱</FieldLabel>
          <Input {...form.getInputProps('name')} />
          <FieldDescription>專案名稱不得與其他專案重複</FieldDescription>
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.ownerEmail}>
          <FieldLabel>負責人 Email</FieldLabel>
          <Input type="email" {...form.getInputProps('ownerEmail')} />
          <FieldError>{form.errors.ownerEmail}</FieldError>
        </Field>
      </FieldGroup>
      <SaveButtons form={form} />
    </form>
  )
}

function CreateProjectForm() {
  const form = useFormValidation({
    initialValues: { name: '', ownerEmail: '' },
    intent: 'create', // Create:不看填了沒、填對沒,一律 enabled(不讓使用者猜「為什麼按不了」)
    validate: {
      name: (v) => (String(v).trim() ? undefined : '專案名稱必填'),
      ownerEmail: (v) => (!String(v).trim() ? 'Email 必填' : /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: (values): { name: string } | void => {
      if (EXISTING_PROJECT_NAMES.includes(String(values.name).trim())) return { name: '此專案名稱已存在' } // 同上方更新表單
      toast({ variant: 'success', title: '專案已建立' }) // 送出成功 → Toast(同上方更新表單)
      form.reset() // 清空,接著建下一筆(form-validation.spec.md「Submit Button 狀態」:新建表單由使用端自己 reset())
    },
  })
  return (
    // 表單放進卡片:同上方更新表單
    <form noValidate onSubmit={form.handleSubmit} className="w-80 border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]" aria-label="建立專案">
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>專案名稱</FieldLabel>
          <Input placeholder="例:結帳流程改版" {...form.getInputProps('name')} />
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.ownerEmail}>
          <FieldLabel>負責人 Email</FieldLabel>
          <Input type="email" placeholder="pm@company.com" {...form.getInputProps('ownerEmail')} />
          <FieldError>{form.errors.ownerEmail}</FieldError>
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(同上方更新表單;layoutSpace.spec.md 規則 3「組 ↔ 組」) */}
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary" loading={form.isSubmitting}>建立專案</Button>
      </ButtonGroup>
    </form>
  )
}

// ── 欄位內搜尋讓位 × 欄寬(test-only 契約 probe,2026-10-07 待辦總帳 K4;2026-10-13 加 K6 / K7)──────────────────────────
// probe 元件住 `_field-contract-probes.tsx`(K9:本檔超過 800 行上限而搬出;說明、規則 owner 與閘都寫在那裡)。
// story 匯出留在本檔:另開同 title 的 story 檔會讓 Storybook 拿那個檔當「Field/展示」文件頁的入口(2026-10-13 驗證抓到)。
export const InlineSearchYieldWidthContract: Story = {
  name: '欄位內搜尋讓位 × 欄寬驗證',
  tags: ['test-only'],
  render: () => <InlineSearchYieldWidthProbe />,
}

// ── 純顯示齊標籤 × 兩種標籤位置(test-only 契約 probe,2026-10-27 C1 甲;說明與閘寫在 `_field-contract-probes.tsx`)──
export const ViewAlignmentContract: Story = {
  name: '純顯示齊標籤驗證',
  tags: ['test-only'],
  render: () => <ViewAlignmentProbe />,
}

// ── 閱讀情境(field.spec.md「閱讀情境」;畫面與夾具住 `_demo-reading-context.tsx`,閘 scripts/gates/browser/reading-context-invariant.mjs)── 只服務量測與
// 前後對照圖 → test-only(story-rules.md「Technical probe visibility」);size 由閘以網址 args 切(不給 = 看同組同高怎麼解)。
const readingArgTypes = { size: { control: 'inline-radio', options: ['sm', 'md'] } } as const
export const ReadingContextDetail: StoryObj<{ size?: 'sm' | 'md' }> = {
  name: '閱讀情境:標籤在左與標籤在上', tags: ['test-only'], argTypes: readingArgTypes,
  render: (args) => <ReadingContextDemo size={args.size} />,
}
export const ReadingContextContract: StoryObj<{ size?: 'sm' | 'md' }> = {
  name: '閱讀情境驗證', tags: ['test-only'], argTypes: readingArgTypes,
  render: (args) => <ReadingContextFixture size={args.size} />,
}
