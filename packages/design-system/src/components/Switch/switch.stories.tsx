import type { Meta, StoryObj } from '@storybook/react-vite'
import { Switch } from './switch'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { useState } from 'react'
import { expect } from 'storybook/test'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'

const meta: Meta<typeof Switch> = {
  title: 'Design System/Components/Switch/展示',
  component: Switch,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '用 Switch 開啟或關閉一項設定，切換後立即生效。要等到儲存才套用時，用 Checkbox。' } },
  },
}
export default meta
type Story = StoryObj<typeof Switch>

export const WithLabel: Story = {
  name: '搭配標籤',
  parameters: { docs: { description: { story: '點「允許通知」或下方的說明關閉通知。兩個子項會停用，重新開啟後會保留各自的設定。' } } },
  args: { size: 'md' },
  argTypes: { size: { name: '尺寸', control: 'radio', options: ['sm', 'md', 'lg'] } },
  render: ({ size }) => {
    const [enabled, setEnabled] = useState(true)
    return (
      <div className="flex max-w-sm flex-col gap-[var(--layout-space-loose)]">
        <Switch size={size} checked={enabled} onCheckedChange={setEnabled} label="允許通知" description="接收電子郵件和推播通知" />
        <Switch size={size} label="播放提示音" defaultChecked disabled={!enabled} />
        <Switch size={size} label="顯示訊息預覽" disabled={!enabled} />
      </div>
    )
  },
}

// 量測用:focus-indicator-invariants.mjs 用這一則確認唯讀與停用以外的開關 Tab 停得到。讀者看 Field 展示 ValueInsteadOfControl。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="edit">
        <Switch defaultChecked label="推播通知" />
      </ExampleSection>
      <ExampleSection title="view">
        <Switch mode="view" checked aria-label="推播通知已開啟" />
      </ExampleSection>
      <ExampleSection title="readonly">
        <Switch readOnly checked label="推播通知" />
      </ExampleSection>
      <ExampleSection title="disabled">
        <Switch disabled checked label="推播通知" />
      </ExampleSection>
    </ExampleStack>
  ),
}

// visual-assertions.json 固定量測這個案例。
export const States: Story = {
  tags: ['test-only'],
  name: '通知總開關',
  render: () => {
    const [enabled, setEnabled] = useState(true)
    return (
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
        <Switch label="允許通知" checked={enabled} onCheckedChange={setEnabled} />
        <Switch label="播放提示音" defaultChecked disabled={!enabled} />
        <Switch label="顯示訊息預覽" disabled={!enabled} />
      </div>
    )
  },
}

// 開關、勾選框、單選沒寫 size 時跟著 <Field size>,自己寫了照自己的(field-controls.spec.md「Field context cascade」size 列)
export const SizeFollowsField: Story = {
  name: '尺寸跟著 Field(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="flex max-w-sm flex-col gap-[var(--layout-space-loose)]">
      <Field size="lg"><FieldLabel>到貨通知</FieldLabel><Switch data-size-probe="lg" defaultChecked /></Field>
      <Field size="lg"><FieldLabel>含稅</FieldLabel><Checkbox data-size-probe="lg" defaultChecked /></Field>
      <Field size="lg">
        <FieldLabel>配送方式</FieldLabel>
        <RadioGroup defaultValue="courier">
          <RadioGroupItem data-size-probe="lg" value="courier" label="宅配" />
          <RadioGroupItem data-size-probe="md" size="md" value="pickup" label="門市自取" />
        </RadioGroup>
      </Field>
      <Field><FieldLabel>缺貨通知</FieldLabel><Switch data-size-probe="md" defaultChecked /></Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const heights = Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-size-probe]'))
      .map((el) => `${el.getAttribute('role')} ${el.dataset.sizeProbe} ${el.offsetHeight}`)
    await expect(heights).toEqual(['switch lg 24', 'checkbox lg 20', 'radio lg 20', 'radio md 16', 'switch md 20'])
  },
}
