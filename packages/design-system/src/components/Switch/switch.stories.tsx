import type { Meta, StoryObj } from '@storybook/react-vite'
import { Switch } from './switch'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { useState } from 'react'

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

export const Modes: Story = {
  name: '四模式',
  parameters: {
    docs: { description: { story: '比較同一項通知設定。檢視時只顯示結果，唯讀時保留開關，停用時顏色變淡。' } },
  },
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
