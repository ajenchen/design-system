// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @anatomy-rationale:
//   SizeMatrix N/A — Toast 消費 Notice primitive,固定 md tier(text-body 14px、
//     px-4 py-3、icon 16px),不提供 size prop——通知是跨 density 一致的訊息
//     載體(對齊 Polaris / Material / Sonner 共識)。Toast 本身無尺寸決策,
//     由 sonner Provider 控制 viewport position 與 stacking。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { toast, Toaster } from './toast'
import { Button } from '@/design-system/components/Button/button'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Toast/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>觸發通知</H3>
        <Desc>在應用程式根層放一個 <code>{'<Toaster />'}</code>。操作完成後呼叫 <code>toast()</code>，預設在視窗右下角顯示。</Desc>
        <Button variant="tertiary" onClick={() => toast({ variant: 'success', title: '專案已儲存', description: '變更已同步至雲端' })}>
          儲存專案
        </Button>
      </div>
      <Toaster />

      <div>
        <H3>通知參數（ToastOptions）</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Field</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['variant', "'neutral' | 'success' | 'info' | 'warning' | 'error'", "'neutral'", '語意 + 色彩'],
                ['title', 'string', '必填', '主要訊息'],
                ['description', 'string', '—', '補充說明,自然換行'],
                ['action', '{ label: string; onClick: () => void }', '—', '一個選用的動作，使用 tertiary xs 按鈕'],
                ['duration', 'number', 'action ? 10000 : 4000', '自動關閉時間（毫秒）'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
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
  variant: 'neutral' | 'success' | 'info' | 'warning' | 'error'
  title: string
  description: string
  duration: number
  withAction: boolean
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: {
      description: {
        story:
          '調整參數後按「顯示通知」，查看右下角的預覽。',
      },
    },
  },
  args: {
    variant: 'success',
    title: '已刪除 3 則訊息',
    description: '訊息已移至「已刪除」資料夾',
    duration: 10000,
    withAction: true,
  },
  argTypes: {
    variant: {
      control: 'radio',
      options: ['neutral', 'success', 'info', 'warning', 'error'],
      description: 'neutral / success = inverse theme / info / error = dark / warning = light',
    },
    title: { control: 'text', description: '主要訊息' },
    description: { control: 'text', description: '補充說明,自然換行' },
    duration: {
      control: { type: 'range', min: 2000, max: 10000, step: 1000 },
      description: '此處指定毫秒數，會覆寫預設停留時間',
    },
    withAction: { control: 'boolean', description: '加上「復原」按鈕' },
  },
  render: (args) => {
    const { variant, title, description, duration, withAction } = args as InspectorArgs
    return (
      <div className="flex flex-col gap-3">
        <Button
          variant="tertiary"
          onClick={() =>
            toast({
              variant,
              title,
              description,
              duration,
              action: withAction
                ? {
                    label: '復原',
                    onClick: () => toast({ variant: 'info', title: '已復原', duration: 2000 }),
                  }
                : undefined,
            })
          }
        >
          顯示通知
        </Button>
        <Toaster />
      </div>
    )
  },
}

export const ContainerArchitecture: Story = {
  name: '容器三層架構',
  render: () => (
    <ExampleStack>
      <div>
        <H3>陰影跟著頁面，文字配合底色</H3>
        <Desc>把陰影放在最外層，可避免亮色頁面上的深色通知套用過重的陰影。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Layer</Th><Th>Class</Th><Th>作用</Th></tr></thead>
            <tbody>
              <tr><Td>1. Shadow wrapper</Td><Td mono>rounded-lg + elevation-200</Td><Td>依頁面主題決定陰影</Td></tr>
              <tr><Td>2. Bg layer</Td><Td mono>bg-&#123;color&#125;</Td><Td>藍、黃、橘底色依頁面主題決定</Td></tr>
              <tr><Td>3. Theme layer</Td><Td mono>data-theme + text-foreground</Td><Td>依內容主題決定圖示與文字顏色</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </ExampleStack>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <div>
        <H3>各類通知的底色與內容主題</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Variant</Th><Th>Bg</Th><Th>data-theme</Th><Th>視覺</Th></tr></thead>
            <tbody>
              <tr><Td mono>neutral</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised(同層翻轉)" /></Td><Td mono>{'{inverse}'}</Td><Td>light 頁→暗底 / dark 頁→亮底</Td></tr>
              <tr><Td mono>success</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised(同層翻轉)" /></Td><Td mono>{'{inverse}'}</Td><Td>同上 + 綠色 icon</Td></tr>
              <tr><Td mono>info</Td><Td><TokenCell token="--info" display="bg-info(outer)" /></Td><Td mono>"dark"(inner)</Td><Td>藍底白字</Td></tr>
              <tr><Td mono>warning</Td><Td><TokenCell token="--warning" display="bg-warning(outer)" /></Td><Td mono>"light"(inner)</Td><Td>黃底深字</Td></tr>
              <tr><Td mono>error</Td><Td><TokenCell token="--error" display="bg-error(outer)" /></Td><Td mono>"dark"(inner)</Td><Td>橘底白字</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <p className="text-footnote text-fg-muted mt-3">neutral/success 的 bg + data-theme 在同一層,因為 <code>bg-surface-raised</code> 需要跟 data-theme 一起翻轉。</p>
      </div>

      <div>
        <H3>預覽各類通知</H3>
        <div className="flex flex-wrap gap-2">
          {([
            { variant: 'neutral', label: 'neutral', title: '已複製到剪貼簿', description: '連結已加入剪貼簿' },
            { variant: 'info', label: 'info', title: '有新版本可用', description: '重新整理即可套用更新' },
            { variant: 'success', label: 'success', title: '訂單已寄送', description: '預計 3 個工作天送達' },
            { variant: 'warning', label: 'warning', title: '連線不穩', description: '部分變更可能尚未同步' },
            { variant: 'error', label: 'error', title: '匯入失敗', description: '檔案格式不符,請改用 CSV' },
          ] as const).map(({ variant, label, title, description }) => (
            <Button key={variant} variant="tertiary" size="sm" onClick={() => toast({ variant, title, description })}>
              {label}
            </Button>
          ))}
        </div>
        <Toaster />
      </div>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>顯示與關閉</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>階段</Th><Th>觸發</Th><Th>行為</Th><Th>Token / 數值</Th></tr></thead>
            <tbody>
              <tr><Td mono>進場</Td><Td mono>toast()</Td><Td>從右下滑入 + fade-in + stacking shift</Td><Td mono>~400ms(sonner 內建)</Td></tr>
              <tr><Td mono>自動關閉</Td><Td><code>duration</code> 到期</Td><Td>fade-out + 向右滑出</Td><Td mono>duration ?? (action ? 10000 : 4000) ms</Td></tr>
              <tr><Td mono>手動 dismiss</Td><Td>X button / 向右滑動</Td><Td>立即 fade-out + 滑出</Td><Td mono>滑動 ≥ 45px 或速度夠快(velocity {'>'} 0.11)</Td></tr>
              <tr><Td mono>Pause on hover</Td><Td>Hover 任一 toast</Td><Td>暫停倒數，移開後繼續</Td><Td mono>sonner 預設開啟</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      <div>
        <H3>多則通知堆疊</H3>
        <Desc>每秒送出一則，共四則。預設只顯示最近三則，滑鼠移入可展開這三則，最舊的一則仍會隱藏。</Desc>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="tertiary"
            onClick={() => {
              // 通知內容寫真實的同步情境;「第幾則、什麼時候進來」的說明放在下方說明文字,不寫進通知本身(稽核 L085)
              toast({ variant: 'info', title: '開始同步工作區', description: '正在下載 128 個檔案的最新版本' })
              setTimeout(() => toast({ variant: 'success', title: '設計稿已上傳', description: '「首頁改版 v3.fig」已加入專案' }), 1000)
              setTimeout(() => toast({ variant: 'warning', title: '網路速度偏慢', description: '上傳可能需要較長時間' }), 2000)
              setTimeout(() => toast({ variant: 'error', title: '部分檔案上傳逾時', description: '2 個檔案沒有上傳成功' }), 3000)
            }}
          >
            同步工作區
          </Button>
        </div>
      </div>

      <div>
        <H3>拖曳關閉</H3>
        <Desc>拖曳右下角的通知，未達關閉門檻時會彈回原位。</Desc>
        <Button
          variant="tertiary"
          onClick={() => toast({ variant: 'neutral', title: '報表已匯出', description: '「Q3 營收報表.csv」已下載' })}
        >
          匯出報表
        </Button>
      </div>

      <div>
        <H3>按下動作後關閉</H3>
        <Desc>按「復原」會先執行 <code>action.onClick</code>，再關閉原通知，避免重複執行。</Desc>
        <Button
          variant="tertiary"
          onClick={() => toast({
            variant: 'success',
            title: '已刪除 3 則訊息',
            description: '訊息已移至「已刪除」',
            action: {
              label: '復原',
              onClick: () => toast({ variant: 'info', title: '已復原' }),
            },
          })}
        >
          刪除 3 則訊息
        </Button>
      </div>
      <Toaster />
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <H3>朗讀與鍵盤操作</H3>
      <TutorialList>
        <li>一般通知（neutral、info、success）由 <code>role="status"</code>、<code>aria-live="polite"</code> 的區域依序朗讀。</li>
        <li>警告與錯誤（warning、error）由 <code>role="alert"</code>、<code>aria-live="assertive"</code> 的區域立即朗讀。</li>
        <li>Toaster 獨立管理兩個朗讀區。每次更新都會替換文字節點，連續相同訊息也會再次播報。</li>
        <li>可見通知設為 <code>role="group"</code> 與 <code>aria-live="off"</code>，避免重複朗讀。按 Alt+T（Mac 用 Option+T）移到通知區，按 Tab 移到動作或「關閉通知」。</li>
      </TutorialList>
    </div>
  ),
}
