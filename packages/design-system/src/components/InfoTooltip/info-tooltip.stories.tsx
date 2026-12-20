import type { Meta, StoryObj } from '@storybook/react-vite'
import { InfoTooltip } from './info-tooltip'
import { Switch } from '@/design-system/components/Switch/switch'

const meta: Meta<typeof InfoTooltip> = {
  title: 'Design System/Components/InfoTooltip/展示',
  component: InfoTooltip,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '在標題或數值旁加上 ⓘ，滑過或按 Tab 聚焦就能看到一句補充說明。使用者做決定前必須知道的事，請直接寫在畫面上。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof InfoTooltip>

// 圖示與標題並列，避免讀屏把說明當成標題的一部分。
export const SectionHeading: Story = {
  name: '區塊標題旁',
  render: () => (
    <div className="flex max-w-md flex-col gap-[var(--layout-space-tight)]">
      <div className="inline-flex items-center gap-1">
        <h3 className="text-body-lg font-medium text-foreground">帳單資訊</h3>
        <InfoTooltip info="每月 1 日結算上個月的用量" />
      </div>
      <p className="text-body text-fg-secondary">Acme 設計團隊 · 月繳方案 · 下次結算 2026-12-01</p>
    </div>
  ),
}

// 說明圖示可聚焦，放在 Switch 的 label 外。
export const SettingsGroupHeading: Story = {
  name: '設定區塊標題旁',
  render: () => (
    <div className="flex max-w-md flex-col gap-[var(--layout-space-tight)]">
      <div className="inline-flex items-center gap-1">
        <h4 className="text-body font-medium text-foreground">任務封存</h4>
        <InfoTooltip info="可在「封存區」還原任務" />
      </div>
      <Switch label="自動封存已完成任務" description="完成滿 30 天的任務會移到封存區" defaultChecked />
    </div>
  ),
}

// 單一數值旁:儀表板的用量卡片,ⓘ 說明數字怎麼算(一句話;要兩句以上改寫在卡片說明裡,spec「何時不用」)。
export const MetricLabel: Story = {
  name: '數值標籤旁',
  render: () => (
    <div className="flex w-64 flex-col rounded-md border border-border p-[var(--layout-space-loose)]">
      {/* 文字 ↔ ⓘ 4px:同 FieldLabel 那一行的行內寫法(span inline-flex gap-1,layoutSpace 的行內微距) */}
      <span className="inline-flex items-center gap-1">
        <span className="text-body text-fg-secondary">本月 API 呼叫次數</span>
        <InfoTooltip info="只計入成功的呼叫，重試不重複計算" />
      </span>
      <span className="text-h4 text-foreground">12,840</span>
    </div>
  ),
}
