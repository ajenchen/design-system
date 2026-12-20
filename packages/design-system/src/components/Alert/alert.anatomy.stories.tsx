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
        <div className="overflow-x-auto">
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
        </div>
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
    <ExampleStack>
      <div>
        <H3>同一則警告的兩種外觀</H3>
        <div className="flex flex-col gap-3 max-w-xl">
          <Alert variant="warning" title="本月已用掉 90% 的 API 額度" />
          <Alert variant="warning" appearance="solid" title="本月已用掉 90% 的 API 額度" />
        </div>
      </div>
      <div>
        <H3>淺底與實心底色</H3>
        <Desc>實心底色依背景切換內容主題，警告採深色文字。</Desc>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Variant</Th><Th>淺底（subtle）</Th><Th>實心（solid）</Th></tr></thead>
            <tbody>
              <tr><Td mono>neutral</Td><Td mono>bg-muted + border-border（預設無圖示）</Td><Td>bg-surface-raised（與頁面主題相反）</Td></tr>
              <tr><Td mono>info</Td><Td mono>bg-info-subtle + border-[var(--info-text)] + text-info-text</Td><Td mono>bg-info + data-theme="dark"(藍底白字)</Td></tr>
              <tr><Td mono>success</Td><Td mono>bg-success-subtle + border-[var(--success-text)] + text-success-text</Td><Td mono>bg-success + data-theme="dark"(綠底白字)</Td></tr>
              <tr><Td mono>warning</Td><Td mono>bg-warning-subtle + border-[var(--warning-text)] + text-warning-text</Td><Td mono>bg-warning + data-theme="light"(黃底深字)</Td></tr>
              <tr><Td mono>error</Td><Td mono>bg-error-subtle + border-[var(--error-text)] + text-error-text</Td><Td mono>bg-error + data-theme="dark"(橘底白字)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </ExampleStack>
  ),
}

export const PlacementMatrix: Story = {
  name: '內嵌與頁首橫幅',
  render: () => (
    <ExampleStack>
      <div>
        <H3>內嵌（inline，預設）</H3>
        <Desc>圓角用 <code>rounded-md</code>，淺底有 1px 邊框。</Desc>
        <Alert variant="info" title="維護期間無法變更設定" />
      </div>
      <div>
        <H3>頁首橫幅（fixed）</H3>
        <Desc>移除圓角與邊框，左右內距改用 <code>--layout-space-loose</code>。頁面負責放置橫幅，元件本身不會固定在視窗上。</Desc>
        <Alert variant="info" placement="fixed" title="維護期間無法變更設定" />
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
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>State</Th><Th>視覺</Th><Th>Token</Th></tr></thead>
            <tbody>
              <tr><Td>default</Td><Td>Button xs iconOnly(24×24),X icon 16,fg-muted</Td><Td mono>text-fg-muted(<code>dismiss</code> override)</Td></tr>
              <tr><Td>hover</Td><Td>Button bg 套 neutral-hover,icon 往前一階到 fg-secondary</Td><Td mono>bg-neutral-hover / text-fg-secondary</Td></tr>
              <tr><Td>focus</Td><Td>2px 外描邊(鍵盤導航;全域 <code>:focus-visible</code> 規則,Button 不寫任何 class)</Td><Td mono>outline: 2px solid var(--ring) / outline-offset: 2px(全域規則,無 class)</Td></tr>
              <tr><Td>solid appearance</Td><Td>icon 隨 variant 的 data-theme:info / success / error(dark theme)白字,warning(light theme)深字</Td><Td mono>text-fg-muted → hover text-fg-secondary(隨 data-theme 翻轉)</Td></tr>
            </tbody>
          </table>
        </div>
      </div>

    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack>
      <H3>通知的朗讀順序</H3>
      <TutorialList>
        <li>neutral、info、success 使用 <code>role="status"</code> 和 <code>aria-live="polite"</code>，等目前的內容讀完再通知。</li>
        <li>warning、error 使用 <code>role="alert"</code> 和 <code>aria-live="assertive"</code>，要求立即朗讀。</li>
        <li>按 Tab 依序移到句中連結、右側動作及「關閉通知」。用 Enter 或空白鍵執行。純圖示按鈕要用 aria-label 說明動作。</li>
      </TutorialList>
    </ExampleStack>
  ),
}
