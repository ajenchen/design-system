// @anatomy-exempt: anatomy 參考用靜態 props / 責任 / 色彩對照表（純文件,非互動資料表格,不需 DataTable runtime）
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFieldState, fieldChromeVariants } from './field'
import { cn } from '@/lib/utils'
import { Input } from '@/design-system/components/Input/input'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
import { Select } from '@/design-system/components/Select/select'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Slider } from '@/design-system/components/Slider/slider'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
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
      <ExampleSection title="欄位結構" description="每欄有標籤和輸入區，可加上說明或錯誤訊息。Field 負責排列和傳遞狀態，輸入元件負責顯示與格式化值。">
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
  parameters: {
    docs: {
      description: {
        story:
          '調整 `orientation` 與 `labelWidth` 比較排列。開啟 `invalid` 查看邊框和錯誤訊息。',
      },
    },
  },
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
    )
  },
}

export const OrientationMatrix: Story = {
  name: '方向與控制元件對照',
  render: () => (
    <ExampleStack>
      <ExampleSection title="垂直排列（預設）" description="標籤在輸入區上方，兩者相隔 4 px。">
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
        description={<>標籤在輸入區左側，預設依內容決定寬度。用 <code>FieldGroup</code> 的 <code>labelWidth</code> 對齊整組欄位。</>}
      >
        <div className="border border-dashed border-divider rounded-md p-[var(--layout-space-loose)] max-w-2xl">
          <FieldGroup labelWidth={120}>
            <Field orientation="horizontal" required>
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" defaultValue="user@example.com" />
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
              <FieldLabel>訂閱電子報</FieldLabel>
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

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="輸入區最小高度"
        description={<><code>--field-height-*</code> 在密度 md 下依序為 28、32、36 px，密度 lg 下為 32、36、40 px。輸入框填滿單行高度，開關和勾選框保留自己的尺寸並垂直置中。</>}
      >
        <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-3">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size} className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <SpecLabel as="div" className="font-mono">size="{size}"</SpecLabel>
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

      <ExampleSection title="停用（disabled）" description="整欄無法修改，標籤、輸入區和說明一起變淡。">
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <Field disabled>
            <FieldLabel>方案升級</FieldLabel>
            <Input defaultValue="Pro 方案" />
            <FieldDescription>目前方案不可手動修改</FieldDescription>
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection
        title="唯讀（readonly）"
        description={<>輸入框維持原高，底色改為 <code>--bg-readonly</code>。有值時可用鍵盤聚焦並複製。</>}
      >
        <div className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] max-w-md">
          <Field mode="readonly">
            <FieldLabel>註冊時間</FieldLabel>
            <Input defaultValue="2026-04-18 10:35" />
          </Field>
        </div>
      </ExampleSection>

      <ExampleSection title="水平排列的必填欄位（md）">
        <div className="border border-dashed border-divider rounded-md p-[var(--layout-space-loose)] max-w-2xl">
          <FieldGroup labelWidth={120}>
            <Field orientation="horizontal" required size="md">
              <FieldLabel>姓名</FieldLabel>
              <Input defaultValue="Ada Chen" />
            </Field>
            <Field orientation="horizontal" size="md">
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" defaultValue="user@example.com" />
            </Field>
            <Field orientation="horizontal" size="md" invalid>
              <FieldLabel>公司網址</FieldLabel>
              <Input defaultValue="not-a-url" />
              <FieldError>請輸入完整網址(包含 https://)</FieldError>
            </Field>
          </FieldGroup>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="表單色彩"
        description={<>一般表單的標籤用 <code>--foreground</code>。整組欄位含就地編輯或 Field 設為 <code>mode="view"</code> 時，標籤改用 <code>--fg-secondary</code>。</>}
      >
        <DocTable>
            <thead>
              <tr>
                <Th>元素</Th>
                <Th>預設</Th>
                <Th>錯誤</Th>
                <Th>停用</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>FieldLabel</Td>
                <Td><TokenCell token="--foreground" display="foreground" /></Td>
                <Td><TokenCell token="--foreground" display="foreground(不變)" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>必填星號</Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted" /></Td>
                <Td><TokenCell token="--fg-muted" display="fg-muted(不變)" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>FieldDescription</Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-secondary" display="fg-secondary" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled" /></Td>
              </tr>
              <tr>
                <Td mono>FieldError</Td>
                <Td>無訊息時隱藏</Td>
                <Td><TokenCell token="--error-text" display="error-text" /></Td>
                <Td><TokenCell token="--error-text" display="error-text" /></Td>
              </tr>
              <tr>
                <Td>輸入框邊框</Td>
                <Td><TokenCell token="--border" display="border" /></Td>
                <Td><TokenCell token="--error" display="error(border)" /></Td>
                <Td>透明</Td>
              </tr>
              <tr>
                <Td>輸入框底色</Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--surface" display="surface" /></Td>
                <Td><TokenCell token="--bg-disabled" display="bg-disabled" /></Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="欄位對照">
        <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-2 max-w-4xl">
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">default</SpecLabel>
            <Field>
              <FieldLabel>電子郵件</FieldLabel>
              <Input type="email" placeholder="name@example.com" />
              <FieldDescription>我們不會公開您的電子郵件</FieldDescription>
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">required</SpecLabel>
            <Field required>
              <FieldLabel>姓名</FieldLabel>
              <Input placeholder="請輸入姓名" />
              <FieldDescription>本欄位為必填(label 前有星號 *)</FieldDescription>
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">invalid</SpecLabel>
            <Field invalid>
              <FieldLabel>Email</FieldLabel>
              <Input type="email" defaultValue="invalid@" />
              <FieldError>請輸入有效的電子郵件地址</FieldError>
            </Field>
          </ExampleGroup>
          <ExampleGroup>
            <SpecLabel as="div" className="font-mono">disabled</SpecLabel>
            <Field disabled>
              <FieldLabel>方案</FieldLabel>
              <Input defaultValue="Pro 方案" />
              <FieldDescription>目前方案不可手動修改</FieldDescription>
            </Field>
          </ExampleGroup>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const FieldGroupBehavior: Story = {
  name: 'FieldGroup — 多 Field 堆疊',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="欄位間距"
        description={<><code>FieldGroup</code> 用 <code>--layout-space-loose</code> 控制欄位間距，密度 md 為 16 px，lg 為 24 px。</>}
      >
        <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-2 max-w-4xl">
          <ExampleGroup className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <SpecLabel as="div" className="font-mono">垂直排列</SpecLabel>
            <FieldGroup>
              <Field required>
                <FieldLabel>姓名</FieldLabel>
                <Input placeholder="請輸入姓名" />
              </Field>
              <Field required>
                <FieldLabel>電子郵件</FieldLabel>
                <Input type="email" placeholder="name@example.com" />
              </Field>
              <Field>
                <FieldLabel>公司</FieldLabel>
                <Input placeholder="選填" />
              </Field>
            </FieldGroup>
          </ExampleGroup>
          <ExampleGroup className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
            <SpecLabel as="div" className="font-mono">水平排列</SpecLabel>
            {/* labelWidth:同表單 horizontal Field 必統一 label 寬(field-group.spec.md「FieldGroup labelWidth cascade」;硬規則在 field.spec.md「horizontal」)*/}
            <FieldGroup labelWidth={120}>
              <Field orientation="horizontal" required>
                <FieldLabel>姓名</FieldLabel>
                <Input placeholder="請輸入姓名" />
              </Field>
              <Field orientation="horizontal">
                <FieldLabel>電子郵件</FieldLabel>
                <Input type="email" placeholder="name@example.com" />
              </Field>
              <Field orientation="horizontal">
                <FieldLabel>時區</FieldLabel>
                <Select
                  options={[{ value: 'tw', label: '台北 (UTC+8)' }]}
                  defaultValue="tw"
                />
              </Field>
            </FieldGroup>
          </ExampleGroup>
        </div>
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
      <li>有外框的輸入元件聚焦時，1 px 邊框轉為主色。唯讀時只在鍵盤聚焦時變色。</li>
      <li>錯誤訊息用 <code>role="alert"</code> 播報。文字對比至少 4.5:1，介面元素至少 3:1。</li>
    </TutorialList>
  ),
}
