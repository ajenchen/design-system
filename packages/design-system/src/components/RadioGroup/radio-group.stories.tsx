// @story-history: hasSizes 由 anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration);Default scenario 由 VerticalGroup / Horizontal 等真實情境 story 覆蓋。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { RadioGroup, RadioGroupItem } from './radio-group'
import { Button } from '@/design-system/components/Button/button'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { samplePersonCard, demoPersonPhoto, type DemoPersonName } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta<typeof RadioGroupItem> = {
  title: 'Design System/Components/RadioGroup/展示',
  component: RadioGroupItem,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '用 RadioGroup 讓人比較 2 至 5 個選項並選出一項。只需找出熟悉的名稱或空間有限時，用 Select。' } },
  },
}

export default meta
type Story = StoryObj<typeof RadioGroupItem>

export const VerticalGroup: Story = {
  name: '直式群組',
  render: () => (
    <RadioGroup defaultValue="monthly" aria-label="付款方案" className="max-w-md">
      <RadioGroupItem value="monthly" label="月付方案" description="每月 NT$299，可按月取消" />
      <RadioGroupItem value="yearly" label="年付方案" description="一次支付 NT$2,990，比月付省兩個月" />
    </RadioGroup>
  ),
}

const ON_DUTY_CANDIDATES: { name: DemoPersonName; note?: string }[] = [
  { name: '林雅婷', note: '這週值班，通常一小時內回覆' },
  { name: '陳俊宇' },
  { name: '張詠晴', note: '負責帳務相關問題，週末不在線上' },
]

export const WithAvatar: Story = {
  name: '指派值班人',
  parameters: { docs: { description: { story: '選人時放頭像，方便認人。名單裡有人附說明，每一列的頭像就一樣大，名字才會對齊。' } } },
  render: () => (
    <RadioGroup aria-label="指派值班人" defaultValue="林雅婷" className="max-w-md">
      {ON_DUTY_CANDIDATES.map((p) => (
        <RadioGroupItem
          key={p.name}
          value={p.name}
          avatar={{ src: demoPersonPhoto(p.name, 64), alt: p.name, hoverCard: samplePersonCard({ name: p.name, avatarSrc: demoPersonPhoto(p.name, 128) }) }}
          label={p.name}
          description={p.note}
        />
      ))}
    </RadioGroup>
  ),
}

export const Horizontal: Story = {
  name: '水平排列',
  render: () => (
    <RadioGroup defaultValue="system" orientation="horizontal" aria-label="外觀主題" className="max-w-md">
      <RadioGroupItem value="light" label="淺色" />
      <RadioGroupItem value="dark" label="深色" />
      <RadioGroupItem value="system" label="跟隨系統" />
    </RadioGroup>
  ),
}

// 量測用:field-view-font-size-invariant.mjs 比對純顯示與編輯的字級。讀者看 Field 展示 ValueInsteadOfControl。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-md">
      {(['edit', 'view', 'readonly', 'disabled'] as const).map((mode) => (
        <ExampleSection key={mode} title={mode}>
          <RadioGroup mode={mode} defaultValue="email" aria-label="發票寄送方式">
            <RadioGroupItem value="email" label="電子郵件" />
            <RadioGroupItem value="post" label="郵寄" />
          </RadioGroup>
        </ExampleSection>
      ))}
    </ExampleStack>
  ),
}

function RadioGroupStateContractHarness() {
  const [uncontrolledMode, setUncontrolledMode] = React.useState<'edit' | 'view'>('edit')
  const [controlledMode, setControlledMode] = React.useState<'edit' | 'view'>('edit')
  const [controlledValue, setControlledValue] = React.useState('monthly')

  return (
    <div className="flex max-w-md flex-col gap-6">
      <section data-testid="radio-uncontrolled-mode">
        <RadioGroup
          data-testid="radio-uncontrolled-group"
          mode={uncontrolledMode}
          defaultValue="monthly"
          aria-label="非受控付款週期"
        >
          <RadioGroupItem value="monthly" label="月繳" />
          <RadioGroupItem value="yearly" label="年繳" />
        </RadioGroup>
        <Button
          type="button"
          size="sm"
          variant="tertiary"
          onClick={() => setUncontrolledMode((current) => current === 'edit' ? 'view' : 'edit')}
        >
          切換非受控模式
        </Button>
      </section>

      <section data-testid="radio-controlled-mode">
        <RadioGroup
          data-testid="radio-controlled-group"
          mode={controlledMode}
          value={controlledValue}
          onValueChange={setControlledValue}
          aria-label="受控付款週期"
        >
          <RadioGroupItem value="monthly" label="月繳" />
          <RadioGroupItem value="yearly" label="年繳" />
        </RadioGroup>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="tertiary" onClick={() => setControlledValue('monthly')}>
            外部設為月繳
          </Button>
          <Button
            type="button"
            size="sm"
            variant="tertiary"
            onClick={() => setControlledMode((current) => current === 'edit' ? 'view' : 'edit')}
          >
            切換受控模式
          </Button>
        </div>
      </section>

      <form data-testid="radio-reset-form">
        <RadioGroup defaultValue="monthly" name="billing-cycle" aria-label="可重設付款週期">
          <RadioGroupItem value="monthly" label="月繳" />
          <RadioGroupItem value="yearly" label="年繳" />
        </RadioGroup>
        <Button type="reset" size="sm" variant="tertiary">重設付款週期</Button>
      </form>
    </div>
  )
}

// State ownership regression coverage:uncontrolled selection survives mode remount,
// controlled updates stay authoritative,and native form reset restores defaultValue.
export const StateContract: Story = {
  name: '狀態同步驗證',
  tags: ['test-only'],
  parameters: { chromatic: { disableSnapshot: true } },
  render: () => <RadioGroupStateContractHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const uncontrolled = within(canvas.getByTestId('radio-uncontrolled-mode'))
    await userEvent.click(uncontrolled.getByRole('radio', { name: '年繳' }))
    await userEvent.click(uncontrolled.getByRole('button', { name: '切換非受控模式' }))
    expect(uncontrolled.getByTestId('radio-uncontrolled-group')).toHaveTextContent('年繳')
    await userEvent.click(uncontrolled.getByRole('button', { name: '切換非受控模式' }))
    expect(uncontrolled.getByRole('radio', { name: '年繳' })).toHaveAttribute('aria-checked', 'true')

    const controlled = within(canvas.getByTestId('radio-controlled-mode'))
    await userEvent.click(controlled.getByRole('radio', { name: '年繳' }))
    expect(controlled.getByRole('radio', { name: '年繳' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(controlled.getByRole('button', { name: '外部設為月繳' }))
    expect(controlled.getByRole('radio', { name: '月繳' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(controlled.getByRole('button', { name: '切換受控模式' }))
    expect(controlled.getByTestId('radio-controlled-group')).toHaveTextContent('月繳')

    const resetForm = within(canvas.getByTestId('radio-reset-form'))
    await userEvent.click(resetForm.getByRole('radio', { name: '年繳' }))
    expect(resetForm.getByRole('radio', { name: '年繳' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(resetForm.getByRole('button', { name: '重設付款週期' }))
    await waitFor(() => {
      expect(resetForm.getByRole('radio', { name: '月繳' })).toHaveAttribute('aria-checked', 'true')
    })
  },
}

// @story-history: Disabled retired 2026-07-14 per audit Dim 24 —
//   disabled 覆蓋已由 Modes story 的 disabled 列 + anatomy StateBehavior
//   「Mutual Exclusion + Disabled Item Matrix」owns;對齊 Checkbox / Switch
//   同 Family 已 retire 的獨立 Disabled story。
