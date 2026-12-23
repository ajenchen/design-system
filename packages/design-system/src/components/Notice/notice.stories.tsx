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
          'Alert 和 Toast 共用 Notice。下方示範通知裡同時有動作和關閉按鈕時怎麼排，完成後改用 Toast 回報結果。',
      },
    },
  },
}
export default meta
type Story = StoryObj<typeof Notice>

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

// 測試專用:給 visual-assertions.json 的基準圖。通知隨結果換內容的用法,讀者看 Alert 展示頁。
export const InlineVariants: Story = {
  tags: ['test-only'],
  name: '上傳超過容量的檔案',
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
      onDismiss={() => setShown(false)}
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

// visual-assertions.json 比對固定畫面，公開範例使用可操作的情境。
export const DeploymentSuccess: Story = {
  tags: ['test-only'],
  name: '部署成功橫幅',
  render: () => (
    <div className="max-w-2xl">
      <Alert variant="success" title="正式環境已部署 2.4 版" />
    </div>
  ),
}
