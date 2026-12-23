import { useState, type ComponentProps } from 'react'
import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps, StepItem, StepLabel, StepDescription, StepContent } from './steps'
import { DocTable, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'

// 自訂網域寄件時要複製到 DNS 的 TXT 記錄。
// p= 是真的 2048-bit RSA 公鑰(openssl 產生、私鑰當場丟棄),2026-10-21 前是手打的字母序列(…fGhJ5kMnO7PqRsTuVwXyZ0a1B2c3D4…),一眼看得出是假的(r1b OTH-12)
const DKIM_TXT_RECORD =
  'v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzLo2z5wSGqHlkrDJeSZsz5HIx2FAGc3840Pg16k1Mkv2fgeX5kY9m9FuR1QKvhnuFUgJTbqL4f3VLPStnLgZSIWdtiPViSq4/f4Rb0PS+ZDClgoGLsiKhUHomcz6ucUA0LZ2QG0Q0q1ny09247NutuBaJFf+sqxH4YGNtvo0XQfJF9FqZ3ZPNXWQ9ZZyZWZHo7y+d8dVoCpza0mnRjhEg5A0t4USn5gEvyj4X8DQOotPHNrxY8EabDme+t4K9rymLLm74v8U5YAm06QKRVRmhLkGLKJtHnbg4DKM0Z7bmWR/rhERHVrYJS2ZvgjtUVrvT0abJGZlA+SWTBczDGS5uQIDAQAB'

const meta: Meta = {
  title: 'Design System/Components/Steps/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="步驟結構" description={<>每個 <code>StepItem</code> 都要有 <code>StepLabel</code>，需要補充細節時加上 <code>StepDescription</code>。垂直排列可在目前步驟下方顯示 <code>StepContent</code>，例如要複製到 DNS 的兩個值。本例為唯讀，可以複製設定，無法切換步驟。</>}>
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-md">
          <Steps orientation="vertical" readOnly value="dns" completedValues={['keys']} aria-label="DKIM 設定進度">
            <StepItem value="keys"><StepLabel>產生 DKIM 金鑰</StepLabel><StepDescription>為 mail.acme.example 產生 2048-bit 金鑰對</StepDescription></StepItem>
            <StepItem value="dns">
              <StepLabel>在 DNS 新增 TXT 記錄</StepLabel>
              <StepDescription>到網域代管商貼上主機名稱與記錄值</StepDescription>
              <StepContent>
                <FieldGroup>
                  <Field mode="readonly">
                    <FieldLabel>主機名稱</FieldLabel>
                    <Input value="acme._domainkey" />
                  </Field>
                  <Field mode="readonly">
                    <FieldLabel>TXT 記錄值</FieldLabel>
                    {/* autoSize:記錄值全文看得到,不在 3 行高的框裡捲(user 2026-10-21「Q4 照你建議」= 乙:唯讀欄位 + autoSize) */}
                    <Textarea autoSize value={DKIM_TXT_RECORD} />
                  </Field>
                </FieldGroup>
              </StepContent>
            </StepItem>
            <StepItem value="verify"><StepLabel>開始驗證</StepLabel><StepDescription>DNS 生效（最長 48 小時）後回來按驗證</StepDescription></StepItem>
          </Steps>
        </div>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['Steps', '', '', ''],
                ['  value', 'string', '—', '目前步驟，搭配 onValueChange 更新'],
                ['  defaultValue', 'string', '—', '由元件自己記住目前步驟時的起點'],
                ['  completedValues', 'string[]', '[]', '已完成的步驟'],
                ['  errorValues', 'string[]', '[]', '出錯的步驟，優先於已完成'],
                ['  size', "'sm' | 'md' | 'lg'", "'md'", '指示點與文字的大小'],
                ['  orientation', "'horizontal' | 'vertical'", "'vertical'", '步驟排列方向'],
                ['  linear', 'boolean', 'true', '開啟時依序前進，關閉後可跳到任何未停用的步驟'],
                ['  readOnly', 'boolean', 'false', '只顯示進度，每一步都不能點'],
                ['  onValueChange', '(value: string) => void', '—', '點選可前往的步驟時觸發，回傳那一步的 value'],
                ['StepItem', '', '', ''],
                ['  value', 'string', '必填', '唯一識別碼'],
                ['  state', "'error'", '—', '直接把這一步標成錯誤，一般用 errorValues 就好'],
                ['  disabled', 'boolean', 'false', '停用這一步'],
                ['  <StepLabel>', 'children', '必填', '步驟名稱'],
                ['  <StepDescription>', 'children', '—', '補充說明'],
                ['  <StepContent>', 'children', '—', '只在目前步驟顯示，水平排列時不顯示'],
              ].map(([p, t, d, desc], i) => (
                <tr key={i}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    value: 'payment',
    completedValues: ['cart', 'shipping'],
    errorValues: [],
    size: 'md',
    orientation: 'vertical',
    linear: true,
    readOnly: false,
  },
  argTypes: {
    value: {
      control: 'radio',
      options: ['cart', 'shipping', 'payment', 'review', 'done'],
      description: '目前步驟，點選可前往的步驟也會同步。',
    },
    completedValues: {
      control: 'object',
      description: '已完成步驟，例如 ["cart", "shipping"]。',
    },
    errorValues: {
      control: 'object',
      description: '出錯的步驟，例如 ["payment"]。',
    },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    orientation: { control: 'radio', options: ['vertical', 'horizontal'] },
    linear: {
      control: 'boolean',
      description: '開啟時須依序前進，關閉後可跳步。',
    },
    readOnly: {
      control: 'boolean',
      description: '開啟後只能查看進度，無法點選步驟。',
    },
  },
  render: function StepsInspector(args) {
    const [, updateArgs] = useArgs<{ value: string }>()
    return (
      <ExampleSection title="元件檢閱器" description={<>設定目前步驟，切換排列和尺寸。關閉 <code>linear</code> 後，試著跳到後面的步驟。</>}>
        <InspectorSteps {...args} onValueChange={(value) => updateArgs({ value })} />
      </ExampleSection>
    )
  },
}

function InspectorSteps(args: ComponentProps<typeof Steps>) {
  return (
    <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-2xl">
      <Steps aria-label="結帳進度" {...args}>
        <StepItem value="cart"><StepLabel>購物車</StepLabel><StepDescription>3 件商品，合計 NT$ 2,490</StepDescription></StepItem>
        <StepItem value="shipping"><StepLabel>配送方式</StepLabel><StepDescription>宅配 2-3 個工作天</StepDescription></StepItem>
        <StepItem value="payment"><StepLabel>付款資訊</StepLabel><StepDescription>信用卡 / ATM / LINE Pay</StepDescription></StepItem>
        <StepItem value="review"><StepLabel>確認訂單</StepLabel><StepDescription>檢視並送出</StepDescription></StepItem>
        <StepItem value="done"><StepLabel>完成</StepLabel></StepItem>
      </Steps>
    </div>
  )
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="指示點、標題與連接線" description="下表為中、大尺寸。小尺寸只有圓點，目前和可前往的步驟是空心圓點。錯誤優先於已完成，兩者都優先於目前步驟的一般樣式。目前步驟的標題加深，另加一圈外環，指示點的底色不變。">
        <DocTable>
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>Indicator bg</Th>
                <Th>Indicator icon/text</Th>
                <Th>Label</Th>
                <Th>目前步驟的外環</Th>
                <Th>通往下一步的連接線</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td mono>completed</Td>
                <Td><TokenCell token="--info" /></Td>
                <Td><TokenCell token="--on-emphasis" display="白色 Check icon" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td><TokenCell token="--info-hover" /></Td>
                <Td><TokenCell token="--info" display="bg-info" /></Td>
              </tr>
              <tr>
                <Td mono>current(= value)</Td>
                <Td><TokenCell token="--info" /></Td>
                <Td><TokenCell token="--on-emphasis" display="白色數字" /></Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--info-hover" /></Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>reachable(可前往)</Td>
                <Td><TokenCell token="--info" /></Td>
                <Td><TokenCell token="--on-emphasis" display="白色數字" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td>—</Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>upcoming</Td>
                <Td><TokenCell token="--muted" display="filled muted" /></Td>
                <Td><TokenCell token="--fg-disabled" display="fg-disabled 數字" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td>—</Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>error</Td>
                <Td><TokenCell token="--error" /></Td>
                <Td><TokenCell token="--on-emphasis" display="白色 X icon" /></Td>
                <Td><TokenCell token="--error-text" /></Td>
                <Td><TokenCell token="--error-hover" /></Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>current, linear=false</Td>
                <Td><TokenCell token="--secondary" /></Td>
                <Td><TokenCell token="--foreground" display="foreground 數字" /></Td>
                <Td><TokenCell token="--foreground" /></Td>
                <Td><TokenCell token="--border-hover" /></Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>upcoming, linear=false</Td>
                <Td><TokenCell token="--secondary" /></Td>
                <Td><TokenCell token="--foreground" display="foreground 數字" /></Td>
                <Td><TokenCell token="--fg-secondary" /></Td>
                <Td>—</Td>
                <Td><TokenCell token="--border" display="bg-border" /></Td>
              </tr>
              <tr>
                <Td mono>disabled</Td>
                <Td mono>opacity-disabled</Td>
                <Td mono>opacity-disabled</Td>
                <Td><TokenCell token="--fg-disabled" /></Td>
                <Td>—</Td>
                <Td>依原本的狀態</Td>
              </tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="同一條流程的四種狀態" description="公司資料送審後被退回，標成錯誤。目前正在填收款帳戶。只有已完成的電子信箱會接出藍線。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-2xl">
          <Steps aria-label="商家開通進度" readOnly value="bank" completedValues={['email']} errorValues={['company']}>
            <StepItem value="email"><StepLabel>驗證電子信箱</StepLabel></StepItem>
            <StepItem value="company"><StepLabel>公司資料</StepLabel><StepDescription>查不到營業登記號碼，請重新填寫。</StepDescription></StepItem>
            <StepItem value="bank"><StepLabel>收款帳戶</StepLabel></StepItem>
            <StepItem value="launch"><StepLabel>啟用收款</StepLabel></StepItem>
          </Steps>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="三種 Size" description="小尺寸只有圓點，看不出是第幾步。可以點的步驟，整列標題和說明都能點，不只指示點。">
        <DocTable>
            <thead><tr><Th>Size</Th><Th>指示點</Th><Th>圖示</Th><Th>數字與標題</Th><Th>說明</Th><Th>用在哪裡</Th></tr></thead>
            <tbody>
              {[
                ['sm', '8px 圓點，佔 24px 寬', '—', 'text-body', 'text-caption', '側欄或空間緊湊的次要進度'],
                ['md ★default', '24px', '16px', 'text-body', 'text-caption', '結帳、註冊和一般設定流程'],
                ['lg', '32px', '20px', 'text-body-lg', 'text-body', '身分驗證這類重要申請，寬度不到 480px 時改用 md'],
              ].map(([size, dot, icon, label, desc, use]) => (
                <tr key={size}><Td mono>{size}</Td><Td>{dot}</Td><Td>{icon}</Td><Td mono>{label}</Td><Td mono>{desc}</Td><Td>{use}</Td></tr>
              ))}
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-4">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <ExampleGroup key={size} className="border border-dashed border-divider rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              <SpecLabel as="div" mono>size="{size}"</SpecLabel>
              <Steps aria-label="訂單流程進度" readOnly size={size} value="b" completedValues={['a']}>
                <StepItem value="a"><StepLabel>填寫資料</StepLabel></StepItem>
                <StepItem value="b"><StepLabel>確認訂單</StepLabel></StepItem>
                <StepItem value="c"><StepLabel>完成付款</StepLabel></StepItem>
              </Steps>
            </ExampleGroup>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="標題與指示點對齊" description="各尺寸都以第一行標題的中線對齊指示點，說明的行數不影響位置。">
        <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-md">
          <Steps aria-label="商家開通進度" readOnly orientation="vertical" value="b" completedValues={['a']}>
            <StepItem value="a"><StepLabel>驗證電子信箱</StepLabel></StepItem>
            <StepItem value="b">
              <StepLabel>完善公司資料</StepLabel>
              <StepDescription>準備營業登記號碼、負責人身分證明和收款銀行帳戶，審核通過後即可收款。</StepDescription>
            </StepItem>
            <StepItem value="c"><StepLabel>啟用收款</StepLabel></StepItem>
          </Steps>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   狀態行為 — 進度流轉 / linear / 付款失敗
   ═══════════════════════════════════════════════════════════════════════════ */

const CHECKOUT_STEPS = [
  { value: 'cart', label: '購物車' },
  { value: 'shipping', label: '配送資訊' },
  { value: 'payment', label: '付款' },
  { value: 'review', label: '確認訂單' },
  { value: 'done', label: '完成' },
] as const

const ProgressFlow = () => {
  const [idx, setIdx] = useState(1)
  const [completedCount, setCompletedCount] = useState(1)
  const current = CHECKOUT_STEPS[idx]!.value
  const completed = CHECKOUT_STEPS.slice(0, completedCount).map((s) => s.value)
  const goNext = () => {
    setCompletedCount((n) => Math.max(n, idx + 1))
    setIdx(idx + 1)
  }
  return (
    <div className="flex flex-col gap-3 min-w-[340px]">
      <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
        <Steps aria-label="結帳進度" readOnly value={current} completedValues={completed} orientation="horizontal">
          {CHECKOUT_STEPS.map((s) => (
            <StepItem key={s.value} value={s.value}>
              <StepLabel>{s.label}</StepLabel>
            </StepItem>
          ))}
        </Steps>
      </div>
      {/* 2026-10-20 XF-01:同一組動作 = ButtonGroup(鈕距由群組擁有,原本手寫 flex gap-2);這一列沒有標題 → 靠左、primary 最左
          (action-bar.spec.md「對齊方向的決定」/「全局排序」,與 Steps 展示同一個排法;原本上一步在左) */}
      <ButtonGroup>
        <Button variant="primary" size="sm" disabled={idx >= CHECKOUT_STEPS.length - 1} onClick={goNext}>
          下一步
        </Button>
        <Button variant="tertiary" size="sm" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
          上一步
        </Button>
      </ButtonGroup>
    </div>
  )
}

const LinearVsNonlinear = () => {
  return (
    <div className="flex flex-wrap gap-6">
      <ExampleGroup className="min-w-[240px]">
        <ExampleCaption><code>linear</code>(預設)</ExampleCaption>
        <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
          <Steps aria-label="結帳進度" defaultValue="shipping" completedValues={['cart']} orientation="vertical">
            {CHECKOUT_STEPS.slice(0, 4).map((s) => (
              <StepItem key={s.value} value={s.value}>
                <StepLabel>{s.label}</StepLabel>
              </StepItem>
            ))}
          </Steps>
        </div>
        <ExampleCaption>可回到「購物車」，還不能跳到「付款」。</ExampleCaption>
      </ExampleGroup>
      <ExampleGroup className="min-w-[240px]">
        <ExampleCaption><code>linear={'{false}'}</code>(可以跳著填)</ExampleCaption>
        <div className="border border-border rounded-md p-[var(--layout-space-loose)]">
          <Steps aria-label="結帳進度" defaultValue="shipping" completedValues={['cart']} linear={false} orientation="vertical">
            {CHECKOUT_STEPS.slice(0, 4).map((s) => (
              <StepItem key={s.value} value={s.value}>
                <StepLabel>{s.label}</StepLabel>
              </StepItem>
            ))}
          </Steps>
        </div>
        <ExampleCaption>可直接前往「付款」，略過的步驟仍未完成。</ExampleCaption>
      </ExampleGroup>
    </div>
  )
}

const PaymentFailed = () => {
  const [value, setValue] = useState('payment')
  return (
    <div className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-md">
      <Steps aria-label="結帳進度" value={value} onValueChange={setValue} completedValues={['cart', 'shipping']} errorValues={['payment']}>
        {CHECKOUT_STEPS.slice(0, 4).map((s) => (
          <StepItem key={s.value} value={s.value}>
            <StepLabel>{s.label}</StepLabel>
            {s.value === 'payment' && <StepDescription>信用卡授權失敗，請確認卡號與有效期限。</StepDescription>}
          </StepItem>
        ))}
      </Steps>
    </div>
  )
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="進度流轉" description="按「下一步」，配送資訊會標為完成，通往付款的線變藍。按「上一步」只移動目前步驟，完成紀錄留著。">
        <ProgressFlow />
      </ExampleSection>

      <ExampleSection title="可切換的步驟" description={<>循序模式可回到已完成或有錯誤的步驟，也能前往第一個未完成的步驟。關閉 <code>linear</code> 後，可前往任何未停用的其他步驟。</>}>
        <LinearVsNonlinear />
      </ExampleSection>

      <ExampleSection title="付款失敗時保留哪些進度" description={<>把付款加入 <code>errorValues</code>，那一步的指示點、標題和外環一起變紅，前面的勾號留著。點「購物車」再回到「付款」，外環跟著移動，錯誤標記還在，由表單決定何時清除。改過的資料要重新驗證時，才把那一步從 <code>completedValues</code> 移除。</>}>
        <PaymentFailed />
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>
          W3C APG 沒有正式的步驟條 pattern,本元件照{' '}
          <a href="https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348" target="_blank" rel="noreferrer">Carbon ProgressIndicator</a>{' '}
          的做法:整條是 <code>{'<ol>'}</code>;可點的步驟是 <code>role="button"</code>;目前那一步帶 <code>aria-current="step"</code>;圓形指示點是 <code>aria-hidden</code>,狀態由看不見的文字念出「第 N 步,共 M 步,狀態」。
        </li>
        <li>步驟條要有名字:<code>{'<Steps aria-label="註冊流程進度">'}</code>。</li>
        <li><kbd>Tab</kbd> 一個一個停在可點的步驟上(不用方向鍵切換);目前那一步、還沒解鎖的步、<code>readOnly</code> 的步驟條都不停。</li>
        <li><kbd>Enter</kbd> / <kbd>Space</kbd> 跳到那一步。</li>
        <li>焦點框跟全 DS 一樣:2px 外框、與元件之間留 2px。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
