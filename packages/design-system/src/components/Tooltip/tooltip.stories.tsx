import type { Meta, StoryObj } from '@storybook/react-vite'
import { Palette } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'
import { Button } from '../Button/button'
import { FieldLabel } from '@/design-system/components/Field/field'
import { Tag } from '@/design-system/components/Tag/tag'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta<typeof TooltipContent> = {
  title: 'Design System/Components/Tooltip/展示',
  component: TooltipContent,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '滑過或用鍵盤聚焦時，為控制項補上一句說明。提示裡若需要連結或按鈕，改用 HoverCard 預覽或 Popover 操作。',
      },
    },
  },
  decorators: [
    (Story) => (
      // @layout-space-magic-ok: decorator 四周 64px 畫布留白是範例原值(與已發布版同值,F-S8),讓 Tooltip 浮層落在畫布內;規格沒寫這個值(放行章 (d))
      <div className="flex items-center justify-center p-16">
        <Story />
      </div>
    ),
  ],
}

export default meta
type Story = StoryObj<typeof TooltipContent>

/* ── 基本用法 ── */
export const Default: Story = {
  name: '基本用法',
  render: () => (
    // 觸發點是真的動作(按了套用並跳 Toast),Tooltip 只補一句非必要的說明;只給資訊的 ⓘ 用 FieldLabel info(見「長文字」)
    <>
      <Tooltip defaultOpen>
        <TooltipTrigger asChild>
          <Button variant="tertiary" startIcon={Palette} onClick={() => toast({ variant: 'success', title: '已套用品牌', description: '付款頁已套用品牌標誌與主色' })}>
            自動套用品牌
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          付款頁將套用品牌標誌與主色
        </TooltipContent>
      </Tooltip>
      <Toaster />
    </>
  ),
}

/* ── 非 Button 元素搭配 Tooltip ── */
export const NonButtonTrigger: Story = {
  name: '非 Button 元素',
  render: () => (
    // 狀態標記 = Tag(不手刻紅字底線);停權原因放 tooltip。Tooltip 要鍵盤到得了才算數 → Tag 給 tabIndex(同 tag.spec.md「Keyboard」截斷時可 focus 的理由)
    <Tooltip>
      <TooltipTrigger asChild>
        <Tag color="red" tabIndex={0}>停權中</Tag>
      </TooltipTrigger>
      <TooltipContent>管理員於 2026/12/01 暫停此帳號</TooltipContent>
    </Tooltip>
  ),
}

/* ── 長文字（測試換行） ── */
export const LongText: Story = {
  name: '長文字',
  render: () => (
    // 只給資訊的 ⓘ 用 FieldLabel info(不用 Button:Button 有底色與手形,點了也沒事做);長文字超過 280px 自動換行
    <FieldLabel info="你可以在工作區的「開發者設定」查看每把金鑰的建立日期與上次使用時間。">API 金鑰</FieldLabel>
  ),
}
