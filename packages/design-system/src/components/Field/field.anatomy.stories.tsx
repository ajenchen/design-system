// @anatomy-exempt: anatomy 參考用靜態 props / 責任 / 色彩對照表（純文件,非互動資料表格,不需 DataTable runtime）
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Search, X } from 'lucide-react'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFieldState, fieldChromeVariants } from './field'
import { cn } from '@/lib/utils'
import { Input } from '@/design-system/components/Input/input'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Select } from '@/design-system/components/Select/select'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Slider } from '@/design-system/components/Slider/slider'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Field/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="欄位結構"
        description={<>每欄有標籤和輸入區，可加上說明或錯誤訊息。只影響這一欄的動作放在<StoryLink kind="Design System/Components/Field/展示" name="標籤行的次要動作">標籤列右端</StoryLink>。Field 負責排列和傳遞狀態，輸入元件負責顯示與格式化值。</>}
      >
        <div className="border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-xl bg-muted/20">
          <FieldGroup>
            <Field required>
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" placeholder="name@example.com" />
              <FieldDescription>我們不會公開您的電子郵件</FieldDescription>
            </Field>
            <Field invalid>
              <FieldLabel>密碼</FieldLabel>
              <Input type="password" />
              <FieldError>密碼必須至少 8 個字元</FieldError>
            </Field>
          </FieldGroup>
        </div>
      </ExampleSection>
      <ExampleSection title="Field 屬性">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['orientation', "'vertical' | 'horizontal'", "'vertical'", '標籤位置，分別在上方或左側'],
                ['labelWidth', 'number | string', "'auto'", '水平排列的標籤寬度。數字以 px 計，字串可用百分比。'],
                ['required', 'boolean', 'false', '標示必填'],
                ['invalid', 'boolean', 'false', '將錯誤狀態傳給輸入元件'],
                ['disabled', 'boolean', 'false', '停用整欄'],
                ['size', "'sm' | 'md' | 'lg'", "依群組、控制項與所在區域決定，最後用 md", '水平排列時，在 Field 設定尺寸，讓標籤與輸入框對齊。只設定 Input 時，標籤仍沿用 Field 的尺寸。'],
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '編輯、檢視、唯讀或停用'],
                ['variant', "'default'", "'default'", '標準欄位外觀'],
                ['controlLayout', "'inline' | 'block'", '自動', '自訂元件無法自動辨識時，指定單行或區塊排列'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="FieldLabel 屬性">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['info', 'string', '—', '在標籤後加上說明圖示。滑鼠移入或鍵盤聚焦時顯示提示。'],
                ['required', 'boolean', 'Field.required', '個別設定必填星號'],
                ['htmlFor', 'string', 'Field.id', '指定標籤對應的輸入元件'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  orientation: 'vertical' | 'horizontal'
  size: 'sm' | 'md' | 'lg'
  mode: 'edit' | 'view' | 'readonly' | 'disabled'
  required: boolean
  invalid: boolean
  disabled: boolean
  labelWidth: '100px' | '140px' | 'auto'
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    orientation: 'vertical',
    size: 'md',
    mode: 'edit',
    required: true,
    invalid: false,
    disabled: false,
    labelWidth: '100px',
  },
  argTypes: {
    orientation: {
      control: 'radio',
      options: ['vertical', 'horizontal'],
      description: '標籤位於上方或左側',
    },
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: '輸入區高度對應 --field-height-*',
    },
    mode: {
      control: 'radio',
      options: ['edit', 'view', 'readonly', 'disabled'],
      description: '編輯、檢視、唯讀或停用',
    },
    required: { control: 'boolean', description: '在標籤前顯示必填星號' },
    invalid: { control: 'boolean', description: '這個範例會將欄位說明換成錯誤訊息' },
    disabled: { control: 'boolean', description: '停用整個欄位' },
    labelWidth: {
      control: 'select',
      options: ['auto', '100px', '140px'],
      description: '水平排列時的標籤寬度',
    },
  },
  render: (args) => {
    const { orientation, size, mode, required, invalid, disabled, labelWidth } = args as InspectorArgs
    return (
      <ExampleSection
        title="元件檢閱器"
        description={<>調整 <code>orientation</code> 與 <code>labelWidth</code> 比較排列。開啟 <code>invalid</code> 查看邊框和錯誤訊息。</>}
      >
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-xl">
          <Field
            orientation={orientation}
            size={size}
            mode={mode}
            required={required}
            invalid={invalid}
            disabled={disabled}
            labelWidth={orientation === 'horizontal' ? labelWidth : undefined}
          >
            <FieldLabel>電子郵件</FieldLabel>
            <Input type="email" defaultValue={invalid ? 'invalid-email@' : 'ada@example.com'} />
            {invalid ? (
              <FieldError>請輸入有效的電子郵件地址</FieldError>
            ) : (
              <FieldDescription>我們不會公開您的電子郵件</FieldDescription>
            )}
          </Field>
        </div>
      </ExampleSection>
    )
  },
}

export const OrientationMatrix: Story = {
  name: '方向與控制元件對照',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="垂直排列（預設）"
        description={<>標籤在輸入區上方，兩者相隔 4 px。欄位之間用 <code>--layout-space-loose</code> 隔開，密度 md 為 16 px，lg 為 24 px。</>}
      >
        <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-2 max-w-4xl">
          <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <FieldGroup>
              <Field required>
                <FieldLabel>姓名</FieldLabel>
                <Input placeholder="請輸入姓名" />
              </Field>
              <Field>
                <FieldLabel>年齡</FieldLabel>
                <NumberInput placeholder="0" />
              </Field>
            </FieldGroup>
          </div>
          <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <FieldGroup>
              <Field>
                <FieldLabel>簡介</FieldLabel>
                <Textarea placeholder="簡單介紹自己..." rows={2} />
              </Field>
              <Field>
                <FieldLabel>音量</FieldLabel>
                <Slider defaultValue={[60]} />
              </Field>
            </FieldGroup>
          </div>
        </div>
      </ExampleSection>

      <ExampleSection
        title="水平排列"
        description={<>標籤在輸入區左側，兩者相隔 12 px。說明和錯誤訊息對齊輸入框，不放到標籤下方。用 <code>FieldGroup</code> 的 <code>labelWidth</code> 對齊整組欄位。有好幾行選項時，標籤對齊第一行。切換後立刻生效的設定用開關，跟表單一起送出的用勾選框。</>}
      >
        <div className="border border-dashed border-divider rounded-md p-[var(--layout-space-loose)] max-w-2xl">
          <FieldGroup labelWidth={120}>
            <Field orientation="horizontal" required>
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" defaultValue="user@example.com" />
            </Field>
            <Field orientation="horizontal" invalid>
              <FieldLabel>公司網址</FieldLabel>
              <Input defaultValue="acme" />
              <FieldError>請輸入完整網址，例如 https://acme.com</FieldError>
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>時區</FieldLabel>
              <Select
                options={[
                  { value: 'tw', label: '台北 (UTC+8)' },
                  { value: 'jp', label: '東京 (UTC+9)' },
                ]}
                defaultValue="tw"
              />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>發票寄送方式</FieldLabel>
              <RadioGroup defaultValue="email">
                <RadioGroupItem value="email" label="電子郵件" />
                <RadioGroupItem value="post" label="郵寄" />
              </RadioGroup>
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>自動儲存</FieldLabel>
              {/* 混合表單(Input/Select 同列)= Form-edit 情境 → Switch 跟其他控件同起點
                  (switch.spec.md「設定列 vs 水平 Field」;2026-10-21 起是預設,不再需要 ml-0 覆寫) */}
              <Switch defaultChecked />
            </Field>
            <Field orientation="horizontal">
              <FieldLabel>允許搜尋引擎索引</FieldLabel>
              {/* 單一布林欄位只用 FieldLabel,不再給 Checkbox 傳 label —— field.spec.md 禁止事項
                  「不得同時放 FieldLabel 和 primitive label」(Field context 會抑制 primitive label,
                  傳了不生效且重複宣告);與上方 Switch 列同款 pattern */}
              <Checkbox />
            </Field>
          </FieldGroup>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── 輸入框的尺寸與色彩:Input / NumberInput / LinkInput / DatePicker 等欄位共用同一份外框(field-wrapper.tsx),數值只在這裡對照 ──

function SearchField(props: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'defaultValue' | 'startIcon' | 'endAction'>) {
  const [value, setValue] = React.useState('無線耳機')
  return (
    <Input
      {...props}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      startIcon={Search}
      endAction={value ? { icon: X, label: '清除', onClick: () => setValue('') } : undefined}
    />
  )
}

/** 兩種密度各畫一份真的輸入框,高度是量到的,不是另抄的數字。 */
function MeasuredSearchField({ density, size }: { density: 'md' | 'lg'; size: 'sm' | 'md' | 'lg' }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [height, setHeight] = React.useState<number>()
  React.useLayoutEffect(() => {
    const box = ref.current?.firstElementChild
    if (box) setHeight(Math.round(box.getBoundingClientRect().height))
  }, [density, size])
  return (
    <div data-density={density} className="flex flex-col gap-1">
      <div ref={ref}><SearchField size={size} width={176} aria-label={`搜尋商品（密度 ${density}、尺寸 ${size}）`} /></div>
      <SpecLabel mono>{height === undefined ? '' : `${height} px`}</SpecLabel>
    </div>
  )
}

const CONTROL_SIZES = ['sm', 'md', 'lg'] as const
const CONTROL_SIZE_ROWS: { label: string; cells: Record<(typeof CONTROL_SIZES)[number], [token: string | undefined, value: string | undefined]> }[] = [
  { label: '高度', cells: { sm: ['--field-height-sm', undefined], md: ['--field-height-md', undefined], lg: ['--field-height-lg', undefined] } },
  { label: '左右內距', cells: { sm: ['--field-px', '12 px'], md: ['--field-px', '12 px'], lg: ['--field-px', '12 px'] } },
  { label: '元素間距', cells: { sm: ['gap-2', '8 px'], md: ['gap-2', '8 px'], lg: ['gap-2', '8 px'] } },
  { label: '字級', cells: { sm: ['text-body', '14 px'], md: ['text-body', '14 px'], lg: ['text-body-lg', '16 px'] } },
  { label: '圖示', cells: { sm: [undefined, '16 px'], md: [undefined, '16 px'], lg: [undefined, '20 px'] } },
  { label: '尾端操作的底色直徑', cells: { sm: [undefined, '18 px'], md: [undefined, '18 px'], lg: [undefined, '22 px'] } },
]

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="輸入框" description="輸入欄位和同尺寸的按鈕等高。前兩列分別用密度 md 和 lg 畫出真的輸入框，下方是量到的高度。其他數值不隨密度改變。">
        <DocTable aria-label="輸入框尺寸對照表">
          <thead>
            <tr>
              <Th>屬性</Th>
              {CONTROL_SIZES.map((size) => <Th key={size}>{size}{size === 'md' ? '（預設）' : ''}</Th>)}
            </tr>
          </thead>
          <tbody>
            {(['md', 'lg'] as const).map((density) => (
              <tr key={density}>
                <Td>密度 {density}</Td>
                {CONTROL_SIZES.map((size) => <Td key={size}><MeasuredSearchField density={density} size={size} /></Td>)}
              </tr>
            ))}
            {CONTROL_SIZE_ROWS.map(({ label, cells }) => (
              <tr key={label}>
                <Td>{label}</Td>
                {CONTROL_SIZES.map((size) => {
                  const [token, value] = cells[size]
                  return (
                    <Td key={size} mono>
                      {token && <div>{token}</div>}
                      {value && <SpecLabel as="div" mono>{value}</SpecLabel>}
                    </Td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection
        title="放進表單欄位"
        description="尺寸只在 Field 設定一次，裡面的輸入元件會跟著改。開關不會撐到輸入框的高度，只垂直置中。標籤、說明和錯誤訊息固定 14 px。"
      >
        <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-3">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size} className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              <FieldGroup>
                <Field size={size}>
                  <FieldLabel>姓名</FieldLabel>
                  <Input placeholder="請輸入姓名" />
                </Field>
                <Field size={size}>
                  <FieldLabel>數量</FieldLabel>
                  <NumberInput placeholder="0" />
                </Field>
                <Field size={size}>
                  <FieldLabel>時區</FieldLabel>
                  <Select
                    options={[{ value: 'tw', label: '台北' }]}
                    defaultValue="tw"
                  />
                </Field>
                <Field size={size}>
                  <FieldLabel>開啟通知</FieldLabel>
                  <Switch defaultChecked />
                </Field>
              </FieldGroup>
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="必填（required）"
        description={<>標籤前的星號只供視覺辨識，輸入元件用 <code>aria-required</code> 告知讀屏軟體。</>}
      >
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <Field required>
            <FieldLabel>姓名</FieldLabel>
            <Input placeholder="請輸入姓名" />
            <FieldDescription>本欄位為必填</FieldDescription>
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection
        title="錯誤（invalid）"
        description={<>輸入框顯示紅框並設定 <code>aria-invalid</code>。<code>FieldError</code> 有內容時才顯示，可與 <code>FieldDescription</code> 並存。</>}
      >
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <Field invalid>
            <FieldLabel>Email</FieldLabel>
            <Input type="email" defaultValue="invalid-email@" />
            <FieldError>請輸入有效的電子郵件地址</FieldError>
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection title="停用（disabled）" description="整欄無法修改，標籤、輸入區和說明一起變淡。停用原因寫在說明文字，不要只放在滑過才看得到的提示裡。">
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <Field disabled>
            <FieldLabel>結算幣別</FieldLabel>
            <Input defaultValue="新臺幣" />
            <FieldDescription>先選好收款帳戶，才能更換幣別</FieldDescription>
          </Field>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

const CONTROL_COLOR_ROWS = [
  { state: 'default', bg: '--surface', text: '--foreground', border: '--border', icon: '--fg-muted', props: {} },
  { state: 'hover', bg: '--surface', text: '--foreground', border: '--border-hover', icon: '--fg-muted', props: {} },
  { state: 'focus', bg: '--surface', text: '--foreground', border: '--primary', icon: '--fg-muted', props: {} },
  { state: 'error', bg: '--surface', text: '--foreground', border: '--error', icon: '--fg-muted', props: { error: true } },
  { state: 'error:hover', bg: '--surface', text: '--foreground', border: '--error-hover', icon: '--fg-muted', props: { error: true } },
  { state: 'readonly', bg: '--bg-readonly', text: '--foreground', border: 'transparent', icon: '--fg-muted', props: { mode: 'readonly' } },
  { state: 'disabled', bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled', props: { mode: 'disabled' } },
] as const

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="輸入框"
        description={<>滑過 hover 列、聚焦 focus 列，對照右側的邊框色。有錯誤時聚焦，邊框維持 <code>--error</code>。關著的下拉類欄位用鍵盤聚焦時，外面另有一圈焦點框。唯讀欄位用鍵盤聚焦時，邊框轉為 <code>--primary</code>。提示文字和圖示同色。</>}
      >
        <DocTable aria-label="輸入框色彩對照表" align="middle">
          <thead>
            <tr>
              <Th>狀態</Th>
              <Th>預覽</Th>
              <Th>底色</Th>
              <Th>文字</Th>
              <Th>邊框</Th>
              <Th>圖示</Th>
            </tr>
          </thead>
          <tbody>
            {CONTROL_COLOR_ROWS.map(({ state, bg, text, border, icon, props }) => (
              <tr key={state}>
                <Td mono>{state}</Td>
                <Td><SearchField {...props} width={176} aria-label={`搜尋商品（${state}）`} /></Td>
                <Td><TokenCell token={bg} /></Td>
                <Td><TokenCell token={text} /></Td>
                <Td><TokenCell token={border} /></Td>
                <Td><TokenCell token={icon} /></Td>
              </tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="尾端操作" description="例如清除和顯示密碼。唯讀與停用時不顯示。">
        <DocTable aria-label="尾端操作色彩對照表">
          <thead><tr><Th>元素</Th><Th>default</Th><Th>hover</Th><Th>active</Th></tr></thead>
          <tbody>
            <tr>
              <Td>圖示</Td>
              <Td><TokenCell token="--fg-muted" /></Td>
              <Td><TokenCell token="--fg-secondary" /></Td>
              <Td><TokenCell token="--fg-secondary" /></Td>
            </tr>
            <tr>
              <Td>底色</Td>
              <Td><TokenCell token="transparent" /></Td>
              <Td><TokenCell token="--neutral-hover" /></Td>
              <Td><TokenCell token="--neutral-active" /></Td>
            </tr>
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection
        title="標籤和訊息"
        description={<>一般表單的標籤用 <code>--foreground</code>。整組欄位含就地編輯或 Field 設為 <code>mode="view"</code> 時，標籤改用 <code>--fg-secondary</code>。</>}
      >
        <DocTable aria-label="標籤和訊息色彩對照表">
            <thead>
              <tr>
                <Th>元素</Th>
                <Th>預設</Th>
                <Th>錯誤</Th>
                <Th>唯讀</Th>
                <Th>停用</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>FieldLabel</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>必填星號</Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>FieldDescription</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>FieldError</Td>
                <Td>無訊息時隱藏</Td>
                <Td><TokenCell token="--error-text" display="error-text" /></Td>
                <Td>無訊息時隱藏</Td>
                <Td><TokenCell token="--error-text" display="error-text" /></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── 自訂控件接上 Field(field.spec.md「FieldContext — 子元件如何讀 Field 狀態」的「公開給產品的值」;2026-11-26 ws-upstream C29)──
// 情境:客服工單的「回覆客戶」用第三方富文字編輯器(DS 沒有),本例以 contentEditable 的可編輯區代表編輯器本體。
// 控件用公開的 useFieldState 拿 id 與狀態,自己接 aria-*;不是原生表單元素 → 名字走 aria-labelledby = labelId。
// 外框用根出口的 fieldChromeVariants(2026-12-01,BL-149):靜止 / 滑過 / 聚焦 / 錯誤 / 停用與 DS 欄位同一份 class;
// 控件自己有浮層(例:編輯器的提及選單)時,在同一個宿主展開 {...fieldOpenProps(open)},開著的框也由它帶。尺寸與內距由控件自己給。
function ThirdPartyEditor({ onChange, onBlur }: { onChange: (text: string) => void; onBlur: () => void }) {
  const field = useFieldState()
  return (
    <div
      role="textbox"
      aria-multiline="true"
      contentEditable={!field?.disabled}
      id={field?.id}
      aria-labelledby={field?.labelId}
      aria-describedby={field?.descriptionId}
      aria-required={field?.required || undefined}
      aria-invalid={field?.invalid || undefined}
      aria-errormessage={field?.invalid ? field.errorId : undefined}
      onInput={(e) => onChange(e.currentTarget.textContent ?? '')}
      onBlur={onBlur}
      className={cn(
        fieldChromeVariants({ mode: field?.disabled ? 'disabled' : 'edit', error: !!field?.invalid }),
        // 上下內距用 DS 多行欄位同一個 token(= md Textarea),多行編輯器第一行與同尺寸 Input 的字同一條線
        'min-h-20 w-full rounded-md px-[var(--field-px)] py-[var(--field-control-py-md)] text-body text-foreground',
      )}
    />
  )
}

function CustomControlWiringDemo() {
  const [reply, setReply] = React.useState('')
  const [touched, setTouched] = React.useState(false)
  const invalid = touched && reply.trim() === ''
  return (
    <div className="max-w-md">
      <Field required invalid={invalid}>
        <FieldLabel>回覆客戶</FieldLabel>
        <ThirdPartyEditor onChange={setReply} onBlur={() => setTouched(true)} />
        <FieldDescription>會連同工單編號寄到客戶的信箱</FieldDescription>
        <FieldError>{invalid ? '回覆內容必填' : undefined}</FieldError>
      </Field>
    </div>
  )
}

export const CustomControlWiring: Story = {
  name: '自訂控件接上 Field',
  render: () => (
    <ExampleSection
      title="自訂編輯器的標籤和錯誤訊息"
      description={<>用 <code>useFieldState()</code> 取得欄位狀態與識別碼。將 <code>labelId</code> 和 <code>descriptionId</code> 分別接到 <code>aria-labelledby</code> 和 <code>aria-describedby</code>。留空後離開編輯器，<code>aria-errormessage</code> 會指向 <code>errorId</code>。</>}
    >
      <CustomControlWiringDemo />
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>Tab 依序移到可操作的元件。點標籤可聚焦對應的輸入框，標籤旁的說明與動作可獨立操作。</li>
      <li>Enter 和 Escape 的行為由輸入元件或表單決定。展開選單時，先按 Escape 收起選單。</li>
      <li>有外框的輸入元件聚焦時，1 px 邊框轉為主色。驗證錯誤時邊框維持錯誤色，關著的下拉類欄位用鍵盤聚焦時，外面多一圈焦點框。唯讀時只在鍵盤聚焦時變色。</li>
      <li>錯誤訊息用 <code>role="alert"</code> 播報。</li>
    </TutorialList>
  ),
}
