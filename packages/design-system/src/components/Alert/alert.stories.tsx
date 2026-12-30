// @story-baseline: packages/design-system/src/patterns/header-canonical/header-canonical.stories.tsx#WithTabs(「固定顯示」的頁首 = 公開的 ChromeHeader,標題 h2 text-body-lg font-medium —— 嵌在 docs 頁裡的示範頁首不得再出一個 h1)
// @story-history: hasVariants/hasInteractiveStates 的 canonical core stories(AllVariants / States)
//   集中在 anatomy.stories.tsx 的 ColorMatrix + StateBehavior(Inspector 互動);本 showcase
//   提供真實業務 scenario(新版本上線 / 系統維護)而非 trait grid 重複展示。
import { useState } from 'react'
import type { Meta } from '@storybook/react-vite'
import { RefreshCw, Share2 } from 'lucide-react'
import { Alert } from './alert'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Select } from '@/design-system/components/Select/select'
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

// 有新版本可用:重新整理後頁面就是新版,通知不會再出現
function NewVersionAlert() {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <Alert
      variant="info"
      title="新版本已上線，重新整理後即可使用"
      onDismiss={() => setShown(false)}
      endContent={<Button size="xs" variant="tertiary" onClick={() => setShown(false)}>重新整理</Button>}
    />
  )
}

export const WithAction = {
  name: '附操作按鈕',
  parameters: { docs: { description: { story: '操作放在右側，用最小的文字按鈕。通知可以關閉時，按鈕和 × 之間會自動出現分隔線。' } } },
  render: () => (
    <div className="max-w-xl">
      <NewVersionAlert />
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

// 只供量測(overlay-header-actions、row-suffix-first-line 量兩顆圖示鈕加 × 的一組,視覺標準圖也用):讀者看「附操作按鈕」
export const CornerActionGroup = {
  name: '右上角操作群組',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-lg">
      <Toaster />
      <DeployCommitAlert />
    </div>
  ),
}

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

const TIME_ZONE_OPTIONS = [
  { value: 'Asia/Taipei', label: '台北(GMT+8)' },
  { value: 'Asia/Tokyo', label: '東京(GMT+9)' },
]

// 固定顯示:頁首底下只放一條真實的全域警告(同設計原則頁「系統維護中」);原本 5 條 subtle + 5 條 solid 疊在頁首下(稽核 M103)。
// 橫幅說設定暫時無法變更 → 底下的設定欄位整組停用,值仍讀得到
export const Fixed = {
  name: '固定顯示',
  render: () => (
    <div className="max-w-xl border border-divider rounded-md overflow-hidden">
      <ChromeHeader className="bg-surface">
        <h2 className="flex-1 truncate text-body-lg font-medium text-foreground"><TruncatedText display="block">專案設定</TruncatedText></h2>
      </ChromeHeader>
      <Alert variant="info" placement="fixed" title="系統維護中" description="設定暫時無法變更，預計凌晨 4 點恢復。" />
      {/* 上下內距由容器自判:最上面是欄位標籤 → tight、最後是有框的欄位 → loose(layoutSpace.spec.md 總原則 ③) */}
      <div className="px-[var(--layout-space-loose)]" data-layout-body="hug">
        <FieldGroup>
          <Field disabled>
            <FieldLabel>專案名稱</FieldLabel>
            <Input defaultValue="官網改版" />
          </Field>
          <Field disabled>
            <FieldLabel>專案簡介</FieldLabel>
            <Input defaultValue="讓訪客更快找到方案與報價" />
          </Field>
          <Field disabled>
            <FieldLabel>預設時區</FieldLabel>
            <Select options={TIME_ZONE_OPTIONS} defaultValue="Asia/Taipei" />
          </Field>
        </FieldGroup>
      </div>
    </div>
  ),
}
