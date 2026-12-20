import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Notice } from './notice'
import { Alert } from '@/design-system/components/Alert/alert'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta<typeof Notice> = {
  title: 'Design System/Internal/Notice/展示',
  component: Notice,
  tags: ['!dev'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Alert 與 Toast 都用 Notice 排列圖示、標題、說明和操作。以下用 Alert 示範通知內容的組合。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof Notice>

// 2026-10-28(稽核 L042 / M044 / M045):
// - 原本本檔手抄一份 Alert 的低調 / 實心外殼(SUBTLE_CONTAINER / SOLID_BG / SOLID_THEME)把 Notice 包起來示範 → 直接用 <Alert>(登記簿 B07 有元件就用元件、B18 同一種東西一套樣式);
// - 「Toast 樣式」那則拿掉:Notice 是內部 primitive,Toast 的長相由 Toast 展示頁負責(本檔還畫錯了 —— 成功用實心綠底、說 Toast 不需要 ×);
// - 每則只放業務上真的會有的那一個動作:成功類不放動作;要跳到別頁的動作(查看部署紀錄、更新付款方式、了解更多)在範例裡沒有去處,不放;
//   能在原地做完的動作(重發邀請)接上看得見的結果。

export const DeploymentSuccess: Story = {
  name: '部署成功橫幅',
  render: () => (
    <div className="max-w-2xl">
      <Alert variant="success" title="正式環境已部署 2.4 版" />
    </div>
  ),
}

export const BillingFailed: Story = {
  name: '工作區付款失敗',
  render: () => (
    <div className="max-w-2xl">
      <Alert
        variant="error"
        appearance="solid"
        title="本月訂閱付款失敗"
        description="發卡銀行拒絕扣款。請在 7 天內更新付款方式，以免工作區暫停使用。"
      />
    </div>
  ),
}

function StorageAlert() {
  const [failed, setFailed] = useState(false)
  return failed ? (
    <Alert variant="error" title="上傳失敗" description="剩餘 20 MB，請至少再清出 10 MB 後重試。" />
  ) : (
    <Alert
      variant="warning"
      title="只剩下 20 MB 可用空間"
      endContent={<Button variant="tertiary" size="xs" onClick={() => setFailed(true)}>上傳 30 MB 檔案</Button>}
    />
  )
}

export const InlineVariants: Story = {
  name: '同一服務的兩種狀態',
  render: () => (
    <div className="max-w-2xl">
      <StorageAlert />
    </div>
  ),
}

function PendingInviteNotice() {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <Alert
      variant="neutral"
      title="還有 5 人尚未接受邀請"
      endContent={
        <Button variant="tertiary" size="xs" onClick={() => { setShown(false); toast({ variant: 'success', title: '已重新寄出 5 封邀請' }) }}>
          重發邀請
        </Button>
      }
    />
  )
}

export const NeutralTitleOnly: Story = {
  name: '重發成員邀請',
  render: () => (
    <div className="max-w-2xl">
      <Toaster />
      <PendingInviteNotice />
    </div>
  ),
}
