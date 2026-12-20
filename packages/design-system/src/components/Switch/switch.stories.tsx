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

export const States: Story = {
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

/* ── 搭配標籤 ── */
// 2026-07-14 dim-68 修:原直用 internal <SelectionItem control={...}>(selection-item.spec.md
// 明定僅 Checkbox / RadioGroup 消費路徑;Switch 不在其中)→ 改公開 `<Switch label description>`
// (switch.spec.md「label / description 整合」canonical:一整列設定列,標題左 / 開關在列尾,自動 wire htmlFor)。
export const WithLabel: Story = {
  name: '搭配標籤',
  render: () => (
    <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-sm">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <div key={size}>
          <p className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">size="{size}"</p>
          {/* 三列各管一件事的設定列:列與列之間 = loose(layoutSpace.spec.md 規則 3「跨範疇 + parallel」;2026-10-27 Q6 甲),
              列高 = 欄位高由元件自己給(switch.spec.md「label / description 整合」)。不是 :165「同質 list 的列間距」—— 沒有規格把一排獨立開關定成一組 */}
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Switch size={size} defaultChecked label="啟用通知" description="接收電子郵件和推播通知" />
            <Switch size={size} label="自動更新" />
            <Switch size={size} disabled label="維護模式（管理員限定）" />
          </div>
        </div>
      ))}
    </div>
  ),
}
