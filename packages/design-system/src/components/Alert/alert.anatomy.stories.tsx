// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
// @anatomy-rationale: 規則主人 = alert.spec.md(2026-12-24 複查)
//   SizeMatrix N/A — Alert 固定 md tier(由消費的 Notice primitive 決定),
//     不隨 density 縮放(僅 placement="fixed" 的水平 px 走 --layout-space-loose,density-aware)。Placement(inline / fixed)取代 size 作為佈局決策,
//     兩種位置的圓角、邊框與內距寫在 Overview「Props 速查」的 placement 那一列。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert, type AlertProps } from './alert'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/Alert/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj
type InspectorStory = StoryObj<AlertProps>

/**
 * 按 × 真的把這條 Alert 移除(Alert 不自己管顯示狀態,由使用端從畫面拿掉 —— 寫法見下方「狀態行為」)。
 * 2026-10-28 前範例接的是空函式,× 點了沒反應(登記簿 A16「一堆按鈕都無法正常反應」;alert.spec.md「無 handler 的 X 是死按鈕」)。
 */
function DismissibleAlert(props: Omit<AlertProps, 'onDismiss'>) {
  const [shown, setShown] = useState(true)
  return shown ? <Alert {...props} onDismiss={() => setShown(false)} /> : null
}

const PARTS: readonly (readonly [part: React.ReactNode, note: React.ReactNode])[] = [
  ['狀態圖示', '跟著 variant 換，neutral 沒有。'],
  ['標題', '只有一行，放不下就截斷，句尾的連結也會一起被截掉，所以整句要短。'],
  ['說明', '選填，可以換行。'],
  ['右側動作', <>選填，放在 <code>endContent</code>。跟關閉按鈕之間自動加分隔線。</>],
  ['關閉按鈕', <>傳入 <code>onDismiss</code> 才出現。</>],
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="部位" description={<>圖示、右側動作和關閉按鈕都對齊標題那一行。換類型、加說明的畫面見<StoryLink kind="Design System/Components/Alert/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，加動作的畫面見<StoryLink kind="Design System/Components/Alert/展示" name="附操作按鈕">附操作按鈕</StoryLink>。</>}>
        <DocTable>
          <thead><tr><Th>部位</Th><Th>說明</Th></tr></thead>
          <tbody>
            {PARTS.map(([part, note], index) => <tr key={index}><Td className="whitespace-nowrap">{part}</Td><Td>{note}</Td></tr>)}
          </tbody>
        </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['variant', "'neutral' | 'info' | 'success' | 'warning' | 'error'", "'neutral'", '決定圖示、色彩與朗讀優先順序'],
                ['appearance', "'subtle' | 'solid'", "'subtle'", '淺底或實心底色'],
                ['placement', "'inline' | 'fixed'", "'inline'", '內嵌有圓角（rounded-md，4px），淺底另有 1px 邊框，左右內距固定 16px（--notice-px）。頁首橫幅沒有圓角和邊框，左右內距跟著密度變（--layout-space-loose）'],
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: InspectorStory = {
  name: '元件檢閱器',
  // 設定的初值 = 元件預設
  args: {
    variant: 'neutral',
    appearance: 'subtle',
    placement: 'inline',
    title: '新功能上線',
    description: '可在設定開啟深色模式。',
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
  render: (args) => (
    <ExampleSection title="元件檢閱器" description={<>切換 <code>appearance</code> 和 <code>placement</code>，比較邊框與圓角。關閉後改任一設定，通知就會再出現。</>}>
      <DismissibleAlert key={[args.variant, args.appearance, args.placement, args.title, args.description, String(args.dismissible)].join('|')} {...args} />
    </ExampleSection>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="淺底（subtle，預設）" description="淺底跟隨頁面主題。除了中性通知，內嵌通知的邊框與圖示同色。">
        <div className="flex flex-col gap-3 max-w-xl">
          <Alert variant="neutral" title="新功能上線" description="可在設定開啟深色模式。" />
          <Alert variant="info" title="系統維護中" description="部分功能暫停，預計 30 分鐘內恢復。" />
          <Alert variant="success" title="驗證通過" description="電子郵件已驗證。" />
          <Alert variant="warning" title="額度即將用完" description="本月 API 額度已使用 90%。" />
          <Alert variant="error" title="付款失敗" description="請更新付款方式後重試。" />
        </div>
      </ExampleSection>

      <ExampleSection title="實心底色（solid）" description="下方列出不同配色。同一頁最多用一則實心通知。">
        <div className="flex flex-col gap-3 max-w-xl">
          <Alert variant="info" appearance="solid" title="系統升級" description="本站將於 02:00 進行升級" />
          <Alert variant="warning" appearance="solid" title="配額用盡" description="請立即升級方案以繼續使用" />
          <Alert variant="error" appearance="solid" title="服務中斷" description="工程團隊正在修復 API 服務。" />
        </div>
      </ExampleSection>

      <ExampleSection title="底色、邊框與內容主題">
        <DocTable>
            <thead><tr><Th>Variant</Th><Th>Subtle</Th><Th>Solid</Th></tr></thead>
            <tbody>
              <tr><Td mono>neutral</Td><Td mono>bg-muted + border-border（預設無圖示）</Td><Td>bg-surface-raised + data-theme（與頁面相反）</Td></tr>
              <tr><Td mono>info</Td><Td mono>bg-info-subtle + border-[var(--info-text)] + text-info-text</Td><Td mono>bg-info + data-theme="dark"(藍底白字)</Td></tr>
              <tr><Td mono>success</Td><Td mono>bg-success-subtle + border-[var(--success-text)] + text-success-text</Td><Td mono>bg-success + data-theme="dark"(綠底白字)</Td></tr>
              <tr><Td mono>warning</Td><Td mono>bg-warning-subtle + border-[var(--warning-text)] + text-warning-text</Td><Td mono>bg-warning + data-theme="light"(黃底深字)</Td></tr>
              <tr><Td mono>error</Td><Td mono>bg-error-subtle + border-[var(--error-text)] + text-error-text</Td><Td mono>bg-error + data-theme="dark"(橘底白字)</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// 只供量測(row-suffix-first-line-invariant.mjs 量兩種位置的圖示對齊第一行):讀者在「元件檢閱器」切換 placement,數字在「元件總覽」的 Props 速查
export const PlacementMatrix: Story = {
  name: '出現位置（內嵌 vs 固定）',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="內嵌（inline，預設）"
        description={<>圓角 <code>rounded-md</code>（4px），淺底有 1px 邊框。左右內距 <code>--notice-px</code> 固定為 16px。</>}
      >
        <Alert variant="warning" title="方案將在 3 天後到期" />
      </ExampleSection>
      <ExampleSection
        title="頁首橫幅（fixed）"
        description={<>無圓角、無邊框，左右內距改用 <code>--layout-space-loose</code>。切換密度即可比較。橫幅跟著頁面捲動。</>}
      >
        <Alert variant="info" placement="fixed" title="系統維護中，部分功能暫停至凌晨 4 點" />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection
      title="關閉通知"
      description={<>傳入 <code>onDismiss</code> 才有關閉按鈕。按下後由頁面移除通知。需要保留時，省略回呼或將 <code>dismissible</code> 設為 false。按鈕出現後一直可按，沒有停用狀態，要避免重複觸發，由頁面在回呼裡擋掉。到<StoryLink kind="Design System/Components/Alert/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>按一次。</>}
    >
      <DocTable>
          <thead><tr><Th>State</Th><Th>視覺</Th><Th>Token</Th></tr></thead>
          <tbody>
            <tr><Td>default</Td><Td>關閉按鈕 24 × 24px，圖示 16px</Td><Td mono>text-fg-muted</Td></tr>
            <tr><Td>hover</Td><Td>顯示底色並加深圖示</Td><Td mono>bg-neutral-hover / text-fg-secondary</Td></tr>
            <tr><Td>active</Td><Td>按住時，底色再明顯一階</Td><Td mono>bg-neutral-active / text-fg-secondary</Td></tr>
            <tr><Td>focus</Td><Td>鍵盤聚焦時顯示外框</Td><Td mono>outline: 2px solid var(--ring) / outline-offset: 2px</Td></tr>
            <tr><Td>solid</Td><Td>圖示顏色依通知的內容主題切換</Td><Td mono>text-fg-muted → text-fg-secondary</Td></tr>
          </tbody>
        </DocTable>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="通知的朗讀順序" paragraph>
      <TutorialList>
        <li>neutral、info、success 使用 <code>role="status"</code> 和 <code>aria-live="polite"</code>，等目前的內容讀完再通知。</li>
        <li>warning、error 使用 <code>role="alert"</code> 和 <code>aria-live="assertive"</code>，要求立即朗讀。</li>
        <li>按 Tab 依序移到句中連結、右側動作及「關閉通知」。用 Enter 或空白鍵執行。純圖示按鈕要用 aria-label 說明動作。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
