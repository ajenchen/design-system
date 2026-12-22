// @overlay-open-skip: 2026-12-11 BL-026 —— Sheet 是模態浮層:讀者看的 story 一律按了才開,開著的畫面集中在 test-only「開啟狀態」
// (story-rules.md「預設開啟的模態浮層 story」),本頁「元件總覽」「元件檢閱器」的任務詳情側板因此只放觸發鈕。開著的 Header / Body / Footer
// 由 sheet.stories.tsx 的 test-only「開啟狀態」(defaultOpen)拍;本頁的結構與 token 由表格與說明文字承擔。
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetFooter,
  SheetClose,
} from './sheet'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Sheet/設計規格',
  parameters: { layout: 'padded' },
  // 範例裡的「標記為已解決」「送交複核」= 完成後跳 Toast 再關閉(同 sheet.stories.tsx 展示層);Toaster 是 app 層 Provider,放在 story 外層
  decorators: [(Story) => (<><Story /><Toaster /></>)],
}
export default meta
type Story = StoryObj

/**
 * 元件總覽與元件檢閱器共用的任務詳情側板(同一份內容,不抄兩次)。
 * 內容唯讀 → footer 不放「儲存」;「標記為已解決」按下 = 跳 Toast 再關閉,「關閉」= SheetClose。
 * 畫面上不放副標(SheetDescription 還沒定義,sheet.spec.md「A11y 預設」)。
 */
// width = SheetContent 真的 `width` prop(px;2026-11-15 起,之前這裡收 className 字串 sm:max-w-sm / sm:max-w-lg)
function TaskDetailSheet({ width, showFooter = true }: { width?: number; showFooter?: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="tertiary">開啟任務詳情</Button>
      </SheetTrigger>
      <SheetContent side="right" width={width}>
        <SheetHeader>
          <SheetTitle>修正結帳逾時</SheetTitle>
        </SheetHeader>
        <SheetBody className="text-body">
          <p className="mb-3 text-fg-secondary">在 Safari 17 按「完成付款」後，等候超過 30 秒便回到購物車，訂單未成立。約每五次會發生一次。</p>
          <p className="text-caption text-fg-muted">優先級 P1 · 影響 230 筆訂單 · 截止 2026-04-25</p>
        </SheetBody>
        {showFooter && (
          <SheetFooter>
            <SheetClose asChild>
              <Button variant="tertiary">關閉</Button>
            </SheetClose>
            <SheetClose asChild>
              <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已標記為已解決' })}>標記為已解決</Button>
            </SheetClose>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>側滑面板結構</H3>
        <Desc>SheetHeader 放標題與關閉按鈕，SheetBody 處理捲動，SheetFooter 放固定操作。</Desc>
        <TaskDetailSheet />
      </div>
      <div>
        <H3>屬性速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>side</Td><Td mono>'right'</Td><Td mono>'right'</Td><Td>預設從右側滑入，產品可直接省略</Td></tr>
              <tr><Td mono>width</Td><Td mono>number</Td><Td>依畫布寬度</Td><Td>面板寬度，單位為像素</Td></tr>
              <tr><Td mono>portalContainer</Td><Td mono>HTMLElement | null</Td><Td mono>document.body</Td><Td>掛載面板與遮罩的容器</Td></tr>
              <tr><Td mono>open / onOpenChange</Td><Td mono>boolean / (o) =&gt; void</Td><Td mono>—</Td><Td>在 <code>Sheet</code> 上控制開關</Td></tr>
              <tr><Td mono>onEscapeKeyDown</Td><Td mono>(e) =&gt; void</Td><Td mono>—</Td><Td>Esc 鍵 callback,preventDefault 阻止關閉</Td></tr>
              <tr><Td mono>onPointerDownOutside</Td><Td mono>(e) =&gt; void</Td><Td mono>—</Td><Td>點擊外部 callback,preventDefault 阻止關閉</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────

interface InspectorArgs {
  width: 'default' | 384 | 512
  showFooter: boolean
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '切換寬度或底部操作列，再按「開啟任務詳情」比較面板。',
      },
    },
  },
  args: {
    width: 'default',
    showFooter: true,
  },
  argTypes: {
    width: {
      control: 'radio',
      options: ['default', 384, 512],
      description: 'SheetContent `width`(px,不超過畫布 75%)。default = 不傳(視窗 75%、640px 以上最寬 28rem)/ 384 / 512',
    },
    showFooter: { control: 'boolean', description: '顯示 SheetFooter(含「關閉 / 標記為已解決」)' },
  },
  render: (args) => {
    const { width, showFooter } = args as InspectorArgs
    return <TaskDetailSheet width={width === 'default' ? undefined : width} showFooter={showFooter} />
  },
}

export const SideMatrix: Story = {
  name: '滑入方向',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>從右側滑入</H3>
        <Desc><code>side</code> 預設為 right。產品的詳情與編輯面板都沿用此方向。</Desc>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tertiary">查看第一季財報</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Q1 財報</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <p className="text-body text-fg-secondary">本季營收新臺幣 4,820 萬元，較上季成長 12%，毛利率為 38.5%。</p>
            </SheetBody>
            <SheetFooter>
              <SheetClose asChild>
                <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已送交財務複核' })}>送交複核</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>遮罩與面板色彩</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>層</Th><Th>Token</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>Overlay</Td><Td><TokenCell token="--overlay" display="bg-overlay" /></Td><Td>背景遮罩 semi-transparent</Td></tr>
              <tr><Td>Sheet 背景</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td><Td>比 surface 高一階</Td></tr>
              <tr><Td>容器邊框</Td><Td><TokenCell token="--divider" display="border-divider" /></Td><Td>側緣描邊,較 Dialog 的 border-border 淡一階</Td></tr>
              <tr><Td>分隔線（header / footer）</Td><Td><TokenCell token="--divider" display="border-divider" /></Td><Td>區隔 section</Td></tr>
              <tr><Td>主要文字</Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td>Title</Td></tr>
              <tr><Td>次要文字</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>Description</Td></tr>
              <tr><Td>Shadow</Td><Td mono>--elevation-200</Td><Td>浮層 elevation</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>面板寬度</H3>
        <Desc>右側面板占滿可用高度。調整寬度時，畫布至少保留四分之一給遮罩。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>設定</Th><Th>實際寬度</Th></tr></thead>
            <tbody>
              <tr><Td>預設</Td><Td>畫布的 75%。視窗寬 640px 起，上限為 28rem。</Td></tr>
              <tr><Td mono>{'width={512}'}</Td><Td>取 512px 和畫布寬度 75% 之中較小的值，不受 28rem 限制。</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>進場與離場</H3>
        <Desc>面板滑入時遮罩淡入，關閉時反向播放。兩者使用 <code>--motion-duration-surface</code>（250ms），偏好減少動態效果時停用。開啟期間背景無法捲動。</Desc>
      </div>
      <div>
        <H3>內容狀態</H3>
        <Desc>在 SheetBody 內依情況顯示 Skeleton、Empty 或 Alert。只有空狀態時，由面板決定上下位置。沒有底部列時靠上，有底部列時置中。</Desc>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>面板使用對話框語意，請用 SheetTitle 提供可見的標題。開啟時焦點移入面板，Tab 和 Shift+Tab 在面板內循環。</p>
      <p>按 Esc 一次只關閉最上層。也可按關閉按鈕或點擊遮罩。關閉後焦點回到觸發按鈕。</p>
      <p>文字對比至少 4.5:1，介面元素至少 3:1。</p>
    </div>
  ),
}
