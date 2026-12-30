/**
 * @internal
 * 圓形進度的那一圈(底圈 + 弧),唯一一份。沒給 `ratio` = 弧固定 25%、整圈旋轉。
 *
 * 兩個消費者:
 *   - `circular-progress.tsx`:加上數值、讀屏語義、標籤與右側文字;
 *   - DS 元件自己的載入中(Button、欄位、選單、列內小按鈕):只要轉圈,不帶上面那些。
 *     載入中由宿主宣告(`aria-busy` / 自己的 `role="status"`),所以這一圈預設不進無障礙樹。
 *
 * ── 消費的 SSOT ──
 * - components / patterns:沒有,只畫一個 span 包 SVG
 * - tokens:弧 = `text-info`(宿主可用 `text-current` 蓋掉)、底圈 = `--secondary`
 * - lib:`cn`(合併宿主傳進來的 class)
 * - 動態:旋轉是 Tailwind 的 `animate-spin`,弧長過渡 300ms;兩個都沒有對應的動效 token,值與減少動態的處理住 spec
 * - spec:`circular-progress.spec.md`「顏色策略」「A11y 策略」「視覺與幾何鐵律」
 */
import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ProgressRingProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** 直徑(px) */
  sizePx: number
  /** 弧佔整圈的比例(0–1)。沒給 = 旋轉 */
  ratio?: number
}

export const ProgressRing = React.forwardRef<HTMLSpanElement, ProgressRingProps>(
  ({ sizePx: size, ratio, className, style, ...props }, ref) => {
    const spinning = ratio == null
    const strokeWidth = Math.max(2, Math.round(size / 10))
    const center = size / 2
    const radius = (size - strokeWidth) / 2
    const circumference = 2 * Math.PI * radius
    const circle = { cx: center, cy: center, r: radius, fill: 'none', strokeWidth }
    return (
      <span
        ref={ref}
        aria-hidden
        className={cn(
          // align-middle:inline context 內讓 SVG 對齊 adjacent text 的 x-height 中線
          //(不加會按 baseline 對齊,在 inline-flex cell 裡視覺下沉 1-2px 看起來歪)
          'inline-flex shrink-0 align-middle text-info',
          // motion-reduce:prefers-reduced-motion 時不停止旋轉(loading 仍需可見回饋),
          // 而是放慢到 3s/cycle(預設 1s),保留資訊不刺激前庭。
          spinning && 'animate-spin motion-reduce:[animation-duration:3s]',
          className,
        )}
        // 外面的 style 合併進來(不留在 ...props:展開時會整個取代寬高)
        style={{ width: size, height: size, ...style }}
        {...props}
      >
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
          <circle {...circle} stroke="var(--secondary)" />
          <circle
            {...circle}
            stroke="currentColor"
            strokeDasharray={circumference}
            // 旋轉時弧固定 25%(25%-30% 視覺最平衡)
            strokeDashoffset={circumference * (1 - (ratio ?? 0.25))}
            strokeLinecap="round"
            transform={`rotate(-90 ${center} ${center})`}
            className={spinning ? undefined : 'transition-[stroke-dashoffset] duration-300 motion-reduce:duration-0'}
          />
        </svg>
      </span>
    )
  },
)
ProgressRing.displayName = 'ProgressRing'
