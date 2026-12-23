// @anatomy-rationale: 規則主人 = packages/design-system/src/components/Toast/toast.spec.md
//   SizeMatrix N/A — Toast 消費 Notice primitive,固定 md tier(text-body 14px、
//     px-4 py-3、icon 16px),不提供 size prop——通知是跨 density 一致的訊息
//     載體。Toast 本身無尺寸決策,
//     由 sonner Provider 控制 viewport position 與 stacking。
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RotateCcw } from 'lucide-react'
import { toast, Toaster, ToastSurface } from './toast'
import { Button } from '@/design-system/components/Button/button'
import { useInverseTheme } from '@/design-system/components/Notice/notice'
import { DocTable, Swatch, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Toast/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

/** 三層容器的靜態樣本:跟 toast() 畫的是同一個外殼。按 × 會收起,收起後可以再叫出來 */
function LayeredToastSample() {
  const [shown, setShown] = useState(true)
  if (!shown) return <Button variant="tertiary" size="sm" startIcon={RotateCcw} onClick={() => setShown(true)}>再顯示一次</Button>
  return (
    <div className="w-[360px] max-w-full">
      <ToastSurface variant="success" title="報表已匯出" description="「第三季營收.csv」已下載到這部裝置" onDismiss={() => setShown(false)} />
    </div>
  )
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="觸發通知" description={<>在應用程式根層放一個 <code>{'<Toaster />'}</code>。操作完成後呼叫 <code>toast()</code>，預設在視窗右下角顯示，寬 360px。視窗窄到 600px 以下時改成滿寬。它對齊整個視窗，不會避開側邊面板。</>}>
        <Button variant="tertiary" onClick={() => toast({ variant: 'success', title: '專案已儲存', description: '變更已同步至雲端' })}>
          儲存專案
        </Button>
      </ExampleSection>

      <ExampleSection title="通知參數（ToastOptions）">
        <DocTable>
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
          </DocTable>
      </ExampleSection>

      <ExampleSection title="三層容器" description="陰影在最外層、跟著頁面主題，亮色頁面上的深色通知才不會出現過重的陰影。">
        <LayeredToastSample />
        <DocTable>
            <thead><tr><Th>層</Th><Th>Class</Th><Th>作用</Th></tr></thead>
            <tbody>
              <tr><Td>1. 陰影</Td><Td mono>rounded-lg + elevation-200</Td><Td>依頁面主題決定陰影</Td></tr>
              <tr><Td>2. 底色（對照表的 outer）</Td><Td mono>bg-&#123;color&#125;</Td><Td>藍、黃、橘底色依頁面主題決定</Td></tr>
              <tr><Td>3. 內容（對照表的 inner）</Td><Td mono>data-theme + text-foreground</Td><Td>依內容主題決定圖示與文字顏色</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
      <Toaster />
    </ExampleStack>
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
      <ExampleSection title="調整通知" description="在 Controls 換語意、文字、停留時間或拿掉動作，再按「顯示通知」，看右下角的結果。">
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
      </ExampleSection>
    )
  },
}

// neutral / success 的底色取自跟頁面相反的主題(toast.tsx 的 inverseTheme):只有色塊放進相反主題,才是通知實際的顏色
const InverseSurfaceCell = () => (
  <span className="inline-flex items-center gap-1.5">
    <span data-theme={useInverseTheme()} className="inline-flex text-foreground"><Swatch value="--surface-raised" /></span>
    <span className="font-mono">bg-surface-raised(同層翻轉)</span>
  </span>
)

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="各類通知的底色與內容主題">
        <ExampleGroup>
        <DocTable>
            <thead><tr><Th>Variant</Th><Th>Bg</Th><Th>data-theme</Th><Th>視覺</Th></tr></thead>
            <tbody>
              <tr><Td mono>neutral</Td><Td><InverseSurfaceCell /></Td><Td mono>{'{inverse}'}</Td><Td>light 頁→暗底 / dark 頁→亮底</Td></tr>
              <tr><Td mono>success</Td><Td><InverseSurfaceCell /></Td><Td mono>{'{inverse}'}</Td><Td>同上 + 綠色 icon</Td></tr>
              <tr><Td mono>info</Td><Td><TokenCell token="--info" display="bg-info(outer)" /></Td><Td mono>"dark"(inner)</Td><Td>藍底白字</Td></tr>
              <tr><Td mono>warning</Td><Td><TokenCell token="--warning" display="bg-warning(outer)" /></Td><Td mono>"light"(inner)</Td><Td>黃底深字</Td></tr>
              <tr><Td mono>error</Td><Td><TokenCell token="--error" display="bg-error(outer)" /></Td><Td mono>"dark"(inner)</Td><Td>橘底白字</Td></tr>
            </tbody>
          </DocTable>
        <ExampleCaption>neutral/success 的 bg + data-theme 在同一層,因為 <code>bg-surface-raised</code> 需要跟 data-theme 一起翻轉。</ExampleCaption>
        </ExampleGroup>
      </ExampleSection>

      <ExampleSection title="預覽各類通知">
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
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="顯示與關閉">
        <DocTable>
            <thead><tr><Th>階段</Th><Th>觸發</Th><Th>行為</Th><Th>Token / 數值</Th></tr></thead>
            <tbody>
              <tr><Td mono>進場</Td><Td mono>toast()</Td><Td>由下往上滑入 + fade-in + stacking shift</Td><Td mono>~400ms(sonner 內建)</Td></tr>
              <tr><Td mono>自動關閉</Td><Td><code>duration</code> 到期</Td><Td>fade-out + 往下滑出</Td><Td mono>duration ?? (action ? 10000 : 4000) ms</Td></tr>
              <tr><Td mono>手動 dismiss</Td><Td>X button / 向右或向下滑動</Td><Td>立即 fade-out。按 X 或向下滑動會往下滑出，向右滑動則往右滑出</Td><Td mono>滑動 ≥ 45px 或速度夠快(velocity {'>'} 0.11)</Td></tr>
              <tr><Td mono>Pause on hover</Td><Td>Hover 任一 toast</Td><Td>暫停倒數，移開後繼續</Td><Td mono>sonner 預設開啟</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="多則通知堆疊" description="四件不相關的事，每秒傳來一則。畫面只留最近三則，滑鼠移入可展開這三則。第四則傳來時，最早的核准請求就被藏起來，很容易錯過，所以待辦清單也要有同一筆。">
        {/* 四則各是不同的工作:同一件工作的多個結果要合成一則(toast.spec.md「禁止事項」) */}
        <Button
          variant="tertiary"
          onClick={() => {
            toast({ variant: 'info', title: 'Alice Chen 請你核准請款單', action: { label: '查看', onClick: () => toast({ title: '已開啟請款單 PO-2381' }) } })
            setTimeout(() => toast({ variant: 'success', title: '專案已儲存' }), 1000)
            setTimeout(() => toast({ title: '連結已複製到剪貼簿' }), 2000)
            setTimeout(() => toast({ variant: 'success', title: '報表已匯出', description: '「Q3 營收報表.csv」已下載' }), 3000)
          }}
        >
          依序收到四則通知
        </Button>
      </ExampleSection>

      <ExampleSection title="拖曳關閉" description="把右下角的通知往右或往下拖，就會關閉。拖得不夠遠會彈回原位。">
        <Button
          variant="tertiary"
          onClick={() => toast({ variant: 'neutral', title: '報表已匯出', description: '「Q3 營收報表.csv」已下載' })}
        >
          匯出報表
        </Button>
      </ExampleSection>

      <ExampleSection title="按下動作後關閉" description={<>按「復原」會先執行 <code>action.onClick</code>，再關閉原通知，避免重複執行。</>}>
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
      </ExampleSection>
      <Toaster />
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="朗讀與鍵盤操作" paragraph>
      <TutorialList>
        <li>一般通知（neutral、info、success）由 <code>role="status"</code>、<code>aria-live="polite"</code> 的區域依序朗讀。</li>
        <li>警告與錯誤（warning、error）由 <code>role="alert"</code>、<code>aria-live="assertive"</code> 的區域立即朗讀。</li>
        <li>Toaster 獨立管理兩個朗讀區。每次更新都會替換文字節點，連續相同訊息也會再次播報。</li>
        <li>可見通知設為 <code>role="group"</code> 與 <code>aria-live="off"</code>，避免重複朗讀。按 Alt+T（Mac 用 Option+T）移到通知區，按 Tab 移到動作或「關閉通知」。</li>
        <li>按動作或「關閉通知」後，焦點先回到原本的位置。動作若開啟對話框，焦點移到對話框內，關閉後再回到原本的位置。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
