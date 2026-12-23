// @story-baseline: packages/design-system/src/patterns/header-canonical/header-canonical.stories.tsx#WithTabs(「固定顯示」的頁首 = 公開的 ChromeHeader,標題 h2 text-body-lg font-medium —— 嵌在 docs 頁裡的示範頁首不得再出一個 h1)
// @story-history: hasVariants/hasInteractiveStates 的 canonical core stories(AllVariants / States)
//   集中在 anatomy.stories.tsx 的 ColorMatrix + StateBehavior(Inspector 互動);本 showcase
//   提供真實業務 scenario(部署 / 系統警示)而非 trait grid 重複展示。
import { useState } from 'react'
import type { Meta } from '@storybook/react-vite'
import { RefreshCw, Share2 } from 'lucide-react'
import { Alert } from './alert'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ChromeHeader } from '@/design-system/patterns/header-canonical/chrome-header'

const meta: Meta = {
  title: 'Design System/Components/Alert/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '付款失敗、方案將到期等狀態需要留在頁面上，讓使用者稍後處理。只需告知一次的操作結果用 Toast。' } },
  },
}
export default meta

// 只供量測(visual-assertions 的標準圖、row-suffix-first-line-invariant.mjs 量圖示對齊第一行):讀者在「元件檢閱器」清空說明,在「使用指引」看扣款失敗
export const WithDescription = {
  name: '含說明文字',
  tags: ['test-only'],
  args: { description: '銀行拒絕扣款。請在 7 天內更新付款方式，以免工作區暫停使用。' },
  argTypes: { description: { name: '說明', control: 'text' } },
  parameters: { docs: { description: { story: '標題先交代結果。清空「說明」可查看只需一行的通知。' } } },
  render: ({ description }: { description: string }) => (
    <div className="max-w-xl">
      <Alert variant="error" title="訂閱付款失敗" description={description || undefined} />
    </div>
  ),
}

function DeployCommitAlert() {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <Alert
      variant="info"
      appearance="subtle"
      title="有新的部署進度"
      description="重新整理即可查看結果。"
      onDismiss={() => setShown(false)}
      endContent={
        <>
          <Button iconOnly size="xs" variant="text" startIcon={RefreshCw} aria-label="重新整理" onClick={() => { setShown(false); toast({ title: '已同步到最新的部署狀態' }) }} />
          <Button iconOnly size="xs" variant="text" startIcon={Share2} aria-label="分享連結" onClick={() => toast({ title: '已複製連結' })} />
        </>
      }
    />
  )
}

export const CornerActionGroup = {
  name: '右上角操作群組',
  parameters: { docs: { description: { story: '分享後保留通知，重新整理後收起通知。關閉按鈕旁的分隔線會自動出現。' } } },
  render: () => (
    <div className="max-w-lg">
      <Toaster />
      <DeployCommitAlert />
    </div>
  ),
}

// 固定顯示:頁首底下只放一條真實的全域警告(同設計原則頁「系統維護中」);原本 5 條 subtle + 5 條 solid 疊在頁首下(稽核 M103)
export const Fixed = {
  name: '固定顯示',
  parameters: { docs: { description: { story: '整站都受影響時，把通知放在頁首下方。' } } },
  render: () => (
    <div className="border border-divider rounded-md overflow-hidden">
      <ChromeHeader className="bg-surface">
        <h2 className="flex-1 truncate text-body-lg font-medium text-foreground"><TruncatedText display="block">專案設定</TruncatedText></h2>
      </ChromeHeader>
      <Alert variant="info" placement="fixed" title="系統維護中" description="設定暫時無法變更，預計凌晨 4 點恢復。" />
      <div className="p-[var(--layout-space-loose)] text-fg-muted text-caption">調整此專案的權限與通知偏好。變更會立刻套用到所有成員。</div>
    </div>
  ),
}
