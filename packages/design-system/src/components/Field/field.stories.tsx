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
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Rating } from '@/design-system/components/Rating/rating'
import { FileUpload } from '@/design-system/components/FileUpload/file-upload'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { InlineSearchYieldWidthProbe, ViewAlignmentProbe } from './_field-contract-probes'
import { ReadingContextDemo, ReadingContextFixture } from './_demo-reading-context'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Field/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '表單欄位的語意與版面容器，統一 label、說明、錯誤、必填狀態和控制項模式。任何需要讓輸入控制項與其說明、驗證建立關係的表單情境都使用 Field。' } },
  },
}
export default meta

type Story = StoryObj

// ── Vertical（預設） ────────────────────────────────────────────────────

export const Vertical: Story = {
  name: '垂直',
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

        <Field required invalid>
          <FieldLabel>密碼</FieldLabel>
          <Input type="password" placeholder="至少 8 碼" />
          <FieldError>請輸入密碼</FieldError>
        </Field>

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
          '欄位的次要動作(帶入範本、重設、全選)只放在標籤行右端,寫成 `<FieldLabelAction>`:連結樣的字,與標籤同字級同行高,所以標籤行不會因為它變高;點它不會聚焦輸入框,點標籤行的其他空白處照舊聚焦。已經是預設值時「重設」停用;整個欄位停用時它跟著停用。不放在輸入框下面、錯誤訊息的位置或欄位外面。',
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
        <p className="text-caption font-medium text-fg-secondary">{'<Field disabled> — 所有控件自動停用（含 Switch / Rating / Slider / Select / DatePicker）'}</p>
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
        <p className="text-caption font-medium text-fg-secondary">{'<Field mode="readonly"> — 鎖定表單:文字控件灰框;boolean/單選 = 灰框 + 勾/叉 icon/選中項(2026-06-12 拍板);Rating 顯示精簡版「★ 數值」、Slider 鎖互動保留視覺'}</p>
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
        <p className="text-caption font-medium text-fg-secondary">{'<Field mode="view"> — 有展示態的控件自動切純展示（Select / DatePicker / Checkbox / Switch 修復後生效）'}</p>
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

// ── Horizontal ──────────────────────────────────────────────────────────

export const Horizontal: Story = {
  name: '水平',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <WidthContainer maxWidth={672} data-layout-body="hug">
      <FieldGroup labelWidth={120}>
        <Field orientation="horizontal" required>
          <FieldLabel>姓名</FieldLabel>
          <Input placeholder="請輸入姓名" />
          <FieldDescription>中英文皆可</FieldDescription>
        </Field>

        <Field orientation="horizontal">
          <FieldLabel>Email</FieldLabel>
          <Input placeholder="name@example.com" />
        </Field>

        <Field orientation="horizontal" required invalid>
          <FieldLabel>密碼</FieldLabel>
          <Input type="password" placeholder="至少 8 碼" />
          <FieldError>請輸入密碼</FieldError>
        </Field>
      </FieldGroup>
    </WidthContainer>
  ),
}

// ── Horizontal 垂直對齊公式驗證 ─────────────────────────────────────────

export const HorizontalLabelAlignment: Story = {
  name: '水平:標籤與控件垂直對齊',
  // 驗證用(標籤第一行對齊控件中線的公式):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-3xl">
      <ExampleSection title="驗證：單行 label 與 input 中線對齊" description={<>Label 是單行時，文字應與 input 的文字中線完全對齊。
          這是 padding-top: calc((field-height - 1lh) / 2) 的基本情境。</>}>
        <Field orientation="horizontal" labelWidth="160px">
          <FieldLabel>職稱</FieldLabel>
          <Input placeholder="如:資深產品設計師" />
        </Field>
      </ExampleSection>

      <ExampleSection title="驗證：多行 label 第一行對齊 input 中線" description={<>Label 換行時，第一行仍然與 input 中線對齊，後續行往下流。
          視覺上 label 從 input 中線往下延伸，而不是從 input 頂部開始。</>}>
        <Field orientation="horizontal" labelWidth="160px">
          <FieldLabel>緊急聯絡人手機(發生狀況時優先撥打)</FieldLabel>
          <Input placeholder="如:0912-345-678" />
        </Field>
      </ExampleSection>

      <ExampleSection title="驗證：size 切換時 label 自動跟隨" description={<>公式用 <code>var(--field-height-&#123;size&#125;)</code>，size 切換時 padding-top 自動重算，
          無需 JS 測量。</>}>
        <div className="flex flex-col gap-[var(--layout-space-loose)]">
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">小尺寸 sm — 控件高 28px</div>
            <Field orientation="horizontal" labelWidth="100px" size="sm">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="sm" placeholder="name@example.com" />
            </Field>
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">中尺寸 md — 控件高 32px</div>
            <Field orientation="horizontal" labelWidth="100px" size="md">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="md" placeholder="name@example.com" />
            </Field>
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">大尺寸 lg — 控件高 36px</div>
            <Field orientation="horizontal" labelWidth="100px" size="lg">
              <FieldLabel>電子郵件</FieldLabel>
              <Input size="lg" placeholder="name@example.com" />
            </Field>
          </div>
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
      <ExampleSection title="垂直 Field：Input / Checkbox / Switch 高度節奏一致" description={<>每個欄位的控件區都有相同的最小高度,讓整欄看起來節奏一致。
          文字輸入框會撐滿整個高度,勾選框與開關則維持原本尺寸並在區內垂直置中。</>}>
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
      <ExampleSection title="Vertical：SegmentedControl 自動繼承 Field size" description={<>分段控制器放進欄位後,會自動沿用欄位設定的尺寸,不需要再單獨指定——跟按鈕、輸入框的做法一致。
          整個欄位改尺寸時,分段控制器也會跟著一起縮放。</>}>
        <FieldGroup>
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">小尺寸 sm</div>
            <Field size="sm">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
              <FieldDescription>切換內容呈現方式</FieldDescription>
            </Field>
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">中尺寸 md</div>
            <Field size="md">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
            </Field>
          </div>
          <div>
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">大尺寸 lg</div>
            <Field size="lg">
              <FieldLabel>檢視模式</FieldLabel>
              <SegmentedControl defaultValue="list">
                <SegmentedControlItem value="list">清單</SegmentedControlItem>
                <SegmentedControlItem value="board">看板</SegmentedControlItem>
                <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
              </SegmentedControl>
            </Field>
          </div>
        </FieldGroup>
      </ExampleSection>

      <ExampleSection title="Horizontal：label 與 SegmentedControl 中線對齊" description={<>水平排列時,分段控制器跟其他控件(輸入框、勾選框、開關)一樣維持相同的行高節奏,
          標籤的第一行會對齊控件的垂直中線。</>}>
        <FieldGroup labelWidth={120}>
          <Field orientation="horizontal">
            <FieldLabel>名稱</FieldLabel>
            <Input placeholder="如:Q3 行銷看板" />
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

      <ExampleSection title="Disabled：Field disabled 時 SegmentedControl 跟著 disabled" description={<>跟 Button / Input 相同——Field 的 disabled state 透過 context 傳給 SegmentedControl，
          consumer 不需要在 SegmentedControl 上重複傳 disabled。</>}>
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

// @story-history: States retired 2026-05-17 per audit Dim 24 —
//   anatomy.stories.tsx StateBehavior own required/disabled/invalid/readonly state matrix。
//   展示層保留 typical real-product 情境(Block control / Mode 等),避免跟 anatomy trait grid 重複。

// ── Block Control: RadioGroup ───────────────────────────────────────────

export const BlockControlRadioGroup: Story = {
  name: '區塊內控制元件 — RadioGroup',
  render: () => (
    <ExampleStack className="max-w-3xl">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明) */}
      <ExampleSection title="Vertical:RadioGroup 在 control area 內堆疊" description={<>單選群組會讓欄位自動切換成「多行區塊」排版——
          控件區不固定高度,而是把第一個選項的中線對齊到單行控件的中線位置。
          使用時不需要額外傳任何設定。</>}>
        <div className="max-w-sm">
          <Field>
            <FieldLabel>性別</FieldLabel>
            <RadioGroup defaultValue="female">
              <RadioGroupItem value="male" label="男性" />
              <RadioGroupItem value="female" label="女性" />
              <RadioGroupItem value="other" label="其他" />
            </RadioGroup>
            <FieldDescription>會用於統計報表,可隨時修改</FieldDescription>
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection title="Horizontal:label 第一行對齊第一個 option 中線" description={<>水平排列時,標籤與控件區用同一套對齊方式,讓兩者的「第一行中線」落在同一條基準線上,
          所以標籤文字會精準對齊第一個單選項的文字中線,後面的選項往下排列。</>}>
        <Field orientation="horizontal" labelWidth="120px">
          <FieldLabel>性別</FieldLabel>
          <RadioGroup defaultValue="female">
            <RadioGroupItem value="male" label="男性" />
            <RadioGroupItem value="female" label="女性" />
            <RadioGroupItem value="other" label="其他" />
          </RadioGroup>
        </Field>
      </ExampleSection>

      <ExampleSection title="Inline + Block 並排:FieldGroup 韻律不斷" description={<>同一組欄位裡混用單行控件(輸入框)和多行控件(單選群組)時,每個欄位標籤的
          第一行中線都落在同一條視覺基準上——姓名輸入框的中線、性別第一個選項(男性)的中線、Email 輸入框的中線。
          這就是整套欄位一致的行高節奏。</>}>
        <FieldGroup labelWidth={120}>
          <Field orientation="horizontal" required>
            <FieldLabel>姓名</FieldLabel>
            <Input placeholder="請輸入姓名" />
          </Field>
          <Field orientation="horizontal" required>
            <FieldLabel>性別</FieldLabel>
            <RadioGroup defaultValue="female">
              <RadioGroupItem value="male" label="男性" />
              <RadioGroupItem value="female" label="女性" />
              <RadioGroupItem value="other" label="其他" />
            </RadioGroup>
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>Email</FieldLabel>
            <Input placeholder="name@example.com" />
          </Field>
        </FieldGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Button as Data Input Affordance ─────────────────────────────────────

export const ButtonAsControl: Story = {
  name: 'Button 作為控制元件',
  render: () => {
    // 附件欄位的控件 = FileUpload 的按鈕樣式(file-upload.principles「表單內 inline field — 用 FileUpload variant="button"」):
    // 點「上傳檔案」開檔案選擇器,選好的檔案列在按鈕下方、可移除(同 file-upload.stories 內建 files 清單的接法)
    const [files, setFiles] = React.useState<{ id: string; name: string; size?: number; status?: 'completed' }[]>([])
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-3xl">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明) */}
        <ExampleSection title="Upload Button 作為附件欄位的 control" description={<>Button 是「承載 file value 的輸入介面」——點擊開檔案選擇器,結果寫回 field。
            Button 高度與 <code>field-height</code> 共用同一組 token,放進 inline control area 自然對齊
            Input 中線,horizontal label 公式也直接套用,不需要任何特例。</>}>
          <FieldGroup labelWidth={120}>
            <Field orientation="horizontal" required>
              <FieldLabel>專案名稱</FieldLabel>
              <Input placeholder="如:Q2 行銷活動" />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>合約附件</FieldLabel>
              <FileUpload
                variant="button"
                buttonLabel="上傳檔案"
                accept=".pdf,.docx"
                maxSize={10_000_000}
                files={files}
                fileListMode="compact"
                onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
                onUpload={(accepted) =>
                  setFiles((prev) => [...prev, ...accepted.map((f, k) => ({ id: `contract-${Date.now()}-${k}`, name: f.name, size: f.size, status: 'completed' as const }))]) // @nondeterministic-ok: 使用者操作後才產生,初次渲染和截圖都不會有(見 check_story_determinism.sh)
                }
              />
              <FieldDescription>PDF / DOCX,最大 10 MB</FieldDescription>
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>備註</FieldLabel>
              <Input placeholder="選填" />
            </Field>
          </FieldGroup>
        </ExampleSection>
      </div>
    )
  },
}

// ── Label Width 變化 ────────────────────────────────────────────────────

export const LabelWidth: Story = {
  name: '標籤寬度',
  render: () => (
    <ExampleGroup className="max-w-2xl">{/* width-container-allow: 只展示標籤寬度行為的對照欄(每列各一個欄位,不是一張表單) */}
      <p className="text-caption text-fg-muted">labelWidth 支援任何 CSS length 值(80px / 160px / 240px / 30% 等);同一表單依最長的 label 挑一個固定寬,讓控件起點對齊。</p>
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <div>
        <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">labelWidth = 80px</div>
        <Field orientation="horizontal" labelWidth="80px">
          <FieldLabel>城市</FieldLabel>
          <Input placeholder="如:台北市" />
        </Field>
      </div>
      <div>
        <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">labelWidth = 160px(預設常用)</div>
        <Field orientation="horizontal" labelWidth="160px">
          <FieldLabel>公司統一編號</FieldLabel>
          <Input placeholder="8 碼數字" />
        </Field>
      </div>
      <div>
        <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">labelWidth = 240px(寬 label 欄)</div>
        <Field orientation="horizontal" labelWidth="240px">
          <FieldLabel>發票寄送電子郵件地址</FieldLabel>
          <Input placeholder="billing@company.com" />
        </Field>
      </div>
      <div>
        <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">labelWidth = 30%(比例)</div>
        <Field orientation="horizontal" labelWidth="30%">
          <FieldLabel>備註</FieldLabel>
          <Input placeholder="選填" />
        </Field>
      </div>
      </div>
    </ExampleGroup>
  ),
}

// ── Slider in Field ──────────────────────────────────────────────────────

export const WithSlider: Story = {
  name: '包 Slider',
  parameters: { layout: 'fullscreen' },
  render: () => {
    const [volume, setVolume] = React.useState([60])
    const [priceRange, setPriceRange] = React.useState([2000, 8000])
    return (
      <WidthContainer maxWidth={384} data-layout-body="hug">
        <FieldGroup>
          <Field>
            <FieldLabel>音量</FieldLabel>
            <Slider value={volume} onValueChange={setVolume} />
            <FieldDescription>目前 {volume[0]}%</FieldDescription>
          </Field>

          <Field>
            <FieldLabel>價格區間</FieldLabel>
            <Slider
              value={priceRange}
              onValueChange={setPriceRange}
              min={0}
              max={10000}
              step={100}
            />
            <FieldDescription>
              NT$ {priceRange[0].toLocaleString()} – NT${' '}
              {priceRange[1].toLocaleString()}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel>儲存空間配額</FieldLabel>
            <Slider defaultValue={[40]} disabled />
            <FieldDescription>由系統管理員設定,無法自行調整</FieldDescription>
          </Field>
        </FieldGroup>
      </WidthContainer>
    )
  },
}

// ── Slider 跟 Input 並排:驗證 field-height 對齊 ─────────────────────────

export const SliderAlignsWithOtherFields: Story = {
  name: 'Slider 跟 Input / NumberInput 並排',
  // 驗證用(三種控件同高):不是讀者看的表單情境 → test-only(story-rules.md「Technical probe visibility」)
  tags: ['test-only'],
  render: () => (
    <ExampleGroup>
      <p className="text-caption text-fg-secondary max-w-[560px]">
        把 Slider、Input、NumberInput 並排在同一個 Field 行裡,會看到三者的高度
        完全對齊(<code>h-field-*</code>)——Slider 的 track/thumb 視覺身分不變,只有容器
        外高跟著 Field size 變。
      </p>
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <div key={size}>
          <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">size = {size}</div>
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
        </div>
      ))}
      </div>
    </ExampleGroup>
  ),
}

// ── Slider 配 NumberInput(常見雙向綁定 pattern)──────────────────────

export const SliderWithLiveNumberInput: Story = {
  name: 'Slider + NumberInput 雙向綁定',
  render: () => {
    const [value, setValue] = React.useState(50)
    return (
      <div className="max-w-sm">
        <Field>
          <FieldLabel>縮放比例</FieldLabel>
          {/* @layout-space-magic-ok: Slider ↔ 同步的 NumberInput = 同一個值的兩個橫排輸入,規則 5「緊密相關」gap 8px(layoutSpace.spec.md:246 規則 5) */}
          <div className="flex items-center gap-2 w-full">
            <div className="flex-1 min-w-0">
              <Slider
                value={[value]}
                onValueChange={v => setValue(v[0])}
                min={0}
                max={200}
              />
            </div>
            <NumberInput
              width={96}
              value={value}
              onChange={v => setValue(v ?? 0)}
              min={0}
              max={200}
            />
          </div>
          {/* Slider 與 NumberInput 透過 `h-field-md` 對齊高度——實作細節,不進使用者可見文案 */}
          <FieldDescription>
            拖曳滑桿或直接輸入數字都能即時調整縮放比例,範圍 0–200%。
          </FieldDescription>
        </Field>
      </div>
    )
  },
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
  // 存檔後:送出的值成為新的比對基準 → 「儲存變更」再度停用、Escape 回到已存的值;焦點留在送出鈕上(button.tsx 可聚焦的停用)。
  const form = useFormValidation({
    initialValues: { name: '產品路線圖', ownerEmail: 'pm@acme.com' },
    intent: 'update', // Update:disabled-until-dirty(沒改就不用存)
    validate: {
      name: (v) => (String(v).trim() ? undefined : '專案名稱必填'),
      ownerEmail: (v) => (/^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: (values) => {
      if (EXISTING_PROJECT_NAMES.includes(String(values.name).trim())) {
        return { name: '此專案名稱已存在' } // 業務驗證(規則 9)→ 自動 setError + anchor
      }
      toast({ variant: 'success', title: '專案設定已儲存' })
    },
  })
  return (
    // 表單放進卡片(四邊 loose,同 Checkbox 設計原則的卡片):按鈕下方 = 卡片自己的底內距,不貼邊也不另訂(layoutSpace.spec.md 規則 4「最後一個東西 → 容器底邊」;依 user 2026-10-21 09:25 同意的 Q5 建議「表單放進看得見的容器」,原話逐字「Q5可以基於你的建議」)
    <form onSubmit={form.handleSubmit} className="w-80 border border-border rounded-md p-[var(--layout-space-loose)]" aria-label="專案設定">
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>專案名稱</FieldLabel>
          <Input {...form.getInputProps('name')} />
          <FieldDescription>專案名稱不得與其他專案重複</FieldDescription>
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.ownerEmail}>
          <FieldLabel>負責人 Email</FieldLabel>
          <Input {...form.getInputProps('ownerEmail')} />
          <FieldError>{form.errors.ownerEmail}</FieldError>
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」:一條隱形分隔線的位置,上下各 loose;user 2026-11-10 PR #172 留言指這顆鈕)。
          規則 4 核心:「內容 → 按鈕」走規則 3,跟「最後一個東西 → 容器底邊」是兩回事 */}
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        {/* 送出中 = 忙碌(焦點留著、擋重送);存檔後因 pristine 停用 —— 兩種都不把焦點丟到 body(button.tsx 可聚焦的停用,待辦總帳 N69) */}
        <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>儲存變更</Button>
      </ButtonGroup>
    </form>
  )
}

function CreateProjectForm() {
  const form = useFormValidation({
    initialValues: { name: '', ownerEmail: '' },
    intent: 'create', // Create:不看填了沒、填對沒,一律 enabled(不讓使用者猜「為什麼按不了」)
    validate: {
      name: (v) => (String(v).trim() ? undefined : '專案名稱必填'),
      ownerEmail: (v) => (/^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: () => { toast({ variant: 'success', title: '專案已建立' }) }, // 送出成功 → Toast(同上方更新表單;新建不重設基準,consumer 要清空自己 reset())
  })
  return (
    // 表單放進卡片:同上方更新表單
    <form onSubmit={form.handleSubmit} className="w-80 border border-border rounded-md p-[var(--layout-space-loose)]" aria-label="建立專案">
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>專案名稱</FieldLabel>
          <Input placeholder="例:結帳流程改版" {...form.getInputProps('name')} />
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.ownerEmail}>
          <FieldLabel>負責人 Email</FieldLabel>
          <Input placeholder="pm@company.com" {...form.getInputProps('ownerEmail')} />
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

export const FormValidation: Story = {
  name: '表單驗證 — useFormValidation 可執行層',
  // Toast 的 Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個);兩張表共用這一個
  render: () => (
    <>
    <Toaster />
    <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
      <ExampleSection
        className="max-w-80"
        title="更新:專案設定(disabled-until-dirty)"
        description={<>
          按鈕沒改不亮;打字中不報錯(blur 才驗);已出錯欄位一編輯立即清 error;
          Escape 回復原值;空 submit / 格式錯 → anchor 到第一個錯誤欄位。送出成功跳 Toast,
          存檔後按鈕再度停用、焦點留在按鈕上、Escape 回到剛存的值。
          試著把名稱改成「產品路線圖 Q3」再儲存,會觸發「名稱重複」業務驗證。
        </>}
      >
        <UpdateProjectSettingsForm />
      </ExampleSection>
      <ExampleSection
        className="max-w-80"
        title="建立:新專案(不看填了沒、填對沒,一律 enabled)"
        description={<>
          Create 按鈕不看填了沒、填對沒,一律可按 —— 點了才驗證全部並 scroll 到第一個錯誤,
          不讓使用者對著 disabled 按鈕猜原因。
        </>}
      >
        <CreateProjectForm />
      </ExampleSection>
    </div>
    </>
  ),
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
  name: '閱讀情境:工作項目與行事曆事件詳情', tags: ['test-only'], argTypes: readingArgTypes,
  render: (args) => <ReadingContextDemo size={args.size} />,
}
export const ReadingContextContract: StoryObj<{ size?: 'sm' | 'md' }> = {
  name: '閱讀情境驗證', tags: ['test-only'], argTypes: readingArgTypes,
  render: (args) => <ReadingContextFixture size={args.size} />,
}
