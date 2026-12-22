// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale:
//   SizeMatrix N/A — Alert 固定 md tier(由消費的 Notice primitive 決定),
//     不隨 density 縮放(僅 placement="fixed" 的水平 px 走 --layout-space-loose,density-aware)。Placement(inline / fixed)取代 size 作為佈局決策,
//     已由 PlacementMatrix 涵蓋。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert, type AlertProps } from './alert'
import { ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Alert/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<AlertProps>

/**
 * 按 × 真的把這條 Alert 移除(Alert 不自己管顯示狀態,由使用端從畫面拿掉 —— 下方「狀態行為」那段的寫法)。
 * 2026-10-28 前範例接的是空函式,× 點了沒反應(登記簿 A16「一堆按鈕都無法正常反應」;alert.spec.md「無 handler 的 X 是死按鈕」)。
 */
function DismissibleAlert(props: Omit<AlertProps, 'onDismiss'>) {
  const [shown, setShown] = useState(true)
  return shown ? <Alert {...props} onDismiss={() => setShown(false)} /> : null
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <div>
        <H3>通知結構</H3>
        <Desc>標題單行顯示，補充說明可以換行。圖示、操作與關閉按鈕都對齊標題。</Desc>
        {/* 展示含右上角 × 的完整結構(× 只在傳 onDismiss 時渲染) */}
        <DismissibleAlert
          variant="warning"
          title="方案即將到期"
          description="請在 3 天內續訂，以免專案改為唯讀。"
        />
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['variant', "'neutral' | 'info' | 'success' | 'warning' | 'error'", "'neutral'", '決定圖示、色彩與朗讀優先順序'],
                ['appearance', "'subtle' | 'solid'", "'subtle'", '淺底或實心底色'],
                ['placement', "'inline' | 'fixed'", "'inline'", '內嵌或頁首橫幅'],
                ['icon', 'LucideIcon', '照 variant', '替換預設圖示，保留原色'],
                ['title', 'ReactNode', '必填', '主要訊息。句中動作用 Button variant="link" inline'],
                ['description', 'ReactNode', '—', '補充說明'],
                ['endContent', 'ReactNode', '—', '獨立動作放右側，按鈕尺寸用 xs'],
                ['dismissible', 'boolean', 'true', '設為 false 時隱藏關閉按鈕'],
                ['onDismiss', '() => void', '—', '按下關閉時呼叫，未提供時隱藏按鈕'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </ExampleStack>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story: '切換外觀和位置，觀察邊框與圓角的變化。關閉後調整任一設定即可再顯示。',
      },
    },
  },
  args: {
    variant: 'warning',
    appearance: 'subtle',
    placement: 'inline',
    title: '方案即將到期',
    description: '請在 3 天內續訂，以免專案改為唯讀。',
    dismissible: true,
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['neutral', 'info', 'success', 'warning', 'error'],
      description: '決定圖示、色彩與朗讀優先順序',
    },
    appearance: {
      control: 'radio',
      options: ['subtle', 'solid'],
      description: '淺底或實心底色',
    },
    placement: {
      control: 'radio',
      options: ['inline', 'fixed'],
      description: '內嵌或頁首橫幅',
    },
    title: { control: 'text', description: '主要訊息' },
    description: { control: 'text', description: '補充說明' },
    dismissible: { control: 'boolean', description: '提供 onDismiss 時可顯示關閉按鈕' },
  },
  // × 只在傳 onDismiss 時渲染;這裡由 DismissibleAlert 接上「按下就移除」,切任何 control 會重新掛上(key)
  render: (args) => <DismissibleAlert key={[args.variant, args.appearance, args.placement, args.title, args.description, String(args.dismissible)].join('|')} {...args} />,
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>淺底（subtle，預設）</H3>
        <Desc>淺底跟隨頁面主題。除了中性通知，內嵌通知的邊框與圖示同色。</Desc>
        <div className="flex flex-col gap-3 max-w-xl">
          <Alert variant="neutral" title="新功能上線" description="可在設定開啟深色模式。" />
          <Alert variant="info" title="系統維護中" description="部分功能暫停，預計 30 分鐘內恢復。" />
          <Alert variant="success" title="驗證通過" description="電子郵件已驗證。" />
          <Alert variant="warning" title="額度即將用完" description="本月 API 額度已使用 90%。" />
          <Alert variant="error" title="付款失敗" description="請更新付款方式後重試。" />
        </div>
      </div>

      <div>
        <H3>實心底色（solid）</H3>
        <Desc>下方列出不同配色。同一頁最多用一則實心通知。</Desc>
        <div className="flex flex-col gap-3 max-w-xl">
          <Alert variant="info" appearance="solid" title="系統升級" description="本站將於 02:00 進行升級" />
          <Alert variant="warning" appearance="solid" title="配額用盡" description="請立即升級方案以繼續使用" />
          <Alert variant="error" appearance="solid" title="服務中斷" description="工程團隊正在修復 API 服務。" />
        </div>
      </div>

      <div>
        <H3>底色、邊框與內容主題</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Variant</Th><Th>Subtle</Th><Th>Solid</Th></tr></thead>
            <tbody>
              <tr><Td mono>neutral</Td><Td mono>bg-muted + border-border（預設無圖示）</Td><Td>bg-surface-raised + data-theme（與頁面相反）</Td></tr>
              <tr><Td mono>info</Td><Td mono>bg-info-subtle + border-[var(--info-text)] + text-info-text</Td><Td mono>bg-info + data-theme="dark"(藍底白字)</Td></tr>
              <tr><Td mono>success</Td><Td mono>bg-success-subtle + border-[var(--success-text)] + text-success-text</Td><Td mono>bg-success + data-theme="dark"(綠底白字)</Td></tr>
              <tr><Td mono>warning</Td><Td mono>bg-warning-subtle + border-[var(--warning-text)] + text-warning-text</Td><Td mono>bg-warning + data-theme="light"(黃底深字)</Td></tr>
              <tr><Td mono>error</Td><Td mono>bg-error-subtle + border-[var(--error-text)] + text-error-text</Td><Td mono>bg-error + data-theme="dark"(橘底白字)</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const PlacementMatrix: Story = {
  name: '出現位置（內嵌 vs 固定）',
  render: () => (
    <ExampleStack>
      <div>
        <H3>內嵌（inline，預設）</H3>
        <Desc>圓角 <code>rounded-md</code>（4px），淺底有 1px 邊框。左右內距 <code>--notice-px</code> 固定為 16px。</Desc>
        <Alert variant="warning" title="方案將在 3 天後到期" />
      </div>
      <div>
        <H3>頁首橫幅（fixed）</H3>
        <Desc>無圓角、無邊框，左右內距改用 <code>--layout-space-loose</code>。切換密度即可比較。橫幅跟著頁面捲動。</Desc>
        <Alert variant="info" placement="fixed" title="系統維護中，部分功能暫停至凌晨 4 點" />
      </div>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <div>
        <H3>關閉通知</H3>
        <Desc>傳入 <code>onDismiss</code> 才有關閉按鈕。按下後由頁面移除通知。需要保留時，省略回呼或將 <code>dismissible</code> 設為 false。</Desc>
        <DismissibleAlert variant="info" title="新版本已上線，重新整理後即可使用" />
      </div>
      <div>
        <H3>關閉按鈕的狀態</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>State</Th><Th>視覺</Th><Th>Token</Th></tr></thead>
            <tbody>
              <tr><Td>default</Td><Td>關閉按鈕 24 × 24px，圖示 16px</Td><Td mono>text-fg-muted</Td></tr>
              <tr><Td>hover</Td><Td>顯示底色並加深圖示</Td><Td mono>bg-neutral-hover / text-fg-secondary</Td></tr>
              <tr><Td>focus</Td><Td>鍵盤聚焦時顯示外框</Td><Td mono>outline: 2px solid var(--ring) / outline-offset: 2px</Td></tr>
              <tr><Td>solid</Td><Td>圖示顏色依通知的內容主題切換</Td><Td mono>text-fg-muted → text-fg-secondary</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div>
      <H3 paragraph>通知的朗讀順序</H3>
      <TutorialList>
        <li>neutral、info、success 使用 <code>role="status"</code> 和 <code>aria-live="polite"</code>，等目前的內容讀完再通知。</li>
        <li>warning、error 使用 <code>role="alert"</code> 和 <code>aria-live="assertive"</code>，要求立即朗讀。</li>
        <li>按 Tab 依序移到句中連結、右側動作及「關閉通知」。用 Enter 或空白鍵執行。純圖示按鈕要用 aria-label 說明動作。</li>
      </TutorialList>
    </div>
  ),
}
