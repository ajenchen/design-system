import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Notice, useInverseTheme, SUBTLE_ICON_COLOR, type NoticeVariant } from '@/design-system/components/Notice/notice'
import { useFocusLayer } from '@/design-system/lib/overlay-focus-return'

/**
 * Alert — inline / fixed 通知
 *
 * ── data-theme 必須搭配 text-foreground ──
 * CSS color 從 body 繼承已解析值,data-theme 只改 --foreground 不改 color。
 * 在 theme boundary 設 text-foreground 強制 re-resolve。
 *
 * ── Appearance ──
 * subtle: 淺底色 + 四邊 1px border(色相 text 色 = icon 同色,見下方 SUBTLE_CONTAINER 註)。不設 data-theme,跟隨頁面。
 * solid: neutral / info / error / warning 跟 Toast 對齊;success 的底色見 alert.spec.md:
 *   neutral → data-theme={inverse} + bg-surface-raised（同層翻轉）
 *   info/success/error → bg on outer, data-theme="dark" on inner
 *   warning → bg on outer, data-theme="light" on inner
 *
 * ── Placement ──
 * inline: rounded-md(card-level 圓角,非 overlay — 因 Alert 在頁面流內,非 floating)
 * fixed: 無圓角,full-width,無 border
 */

// border 用 `--{hue}-text`(= icon 同色,AI 推導,登記簿 J16;直接共用 hue-text,不開新 token)。
// 原借 `--{hue}-hover`(互動狀態 token)當靜態 border 是語意 smell + 跟 icon 不同色;
// 改共用 hue-text(SUBTLE_ICON_COLOR 用的同一顆,blue-7 等)→ 0 新 token + border/icon cohesion。
const SUBTLE_CONTAINER: Record<NoticeVariant, string> = {
  neutral: 'bg-muted border border-border',
  info: 'bg-info-subtle border border-[var(--info-text)]',
  success: 'bg-success-subtle border border-[var(--success-text)]',
  warning: 'bg-warning-subtle border border-[var(--warning-text)]',
  error: 'bg-error-subtle border border-[var(--error-text)]',
}

const SOLID_HUE_BG: Record<string, string> = {
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
}

const SOLID_HUE_THEME: Record<string, string> = {
  info: 'dark',
  success: 'dark',
  warning: 'light',
  error: 'dark',
}

const alertVariants = cva('w-full overflow-hidden', {
  variants: {
    placement: {
      inline: 'rounded-md',
      fixed: 'rounded-none border-none',
    },
  },
  defaultVariants: { placement: 'inline' },
})

export interface AlertProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>,
    VariantProps<typeof alertVariants> {
  variant?: NoticeVariant
  appearance?: 'subtle' | 'solid'
  /** 前綴圖示(不傳 = 照 variant;neutral 沒有圖示)。原樣交給 Notice,規則住 notice.spec.md「前綴圖示」(2026-12-10,BL-411)。 */
  icon?: LucideIcon
  title: React.ReactNode
  description?: React.ReactNode
  endContent?: React.ReactNode
  /**
   * 顯示關閉鈕(預設 true)。**需同時傳 `onDismiss` 才會渲染 X** — Alert 是 controlled-only
   * (不自我移除),無 handler 的 X 是死按鈕(2026-07-05 D4)。
   * 條件判斷 SSOT 在 Notice(notice.tsx `showDismiss`),Alert 原樣 forward。
   */
  dismissible?: boolean
  onDismiss?: () => void
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  (
    {
      variant = 'neutral',
      appearance = 'subtle',
      placement,
      icon,
      title,
      description,
      endContent,
      // 2026-07-05 D4:不 destructure-default(原 `= true` 會把「consumer 沒傳」materialize 成顯式
      // true,讓 Notice 的 dev-warn 無法分辨消費端矛盾)。等效預設 true 由 Notice showDismiss
      // `!== false` 承擔,行為不變;X 僅在同時傳 onDismiss 時渲染(SSOT 在 notice.tsx)。
      dismissible,
      onDismiss,
      className,
      onFocusCapture,
      ...props
    },
    ref,
  ) => {
    const inverseTheme = useInverseTheme()
    // 自己消失時還焦點(alert.spec.md「A11y 預設」):按 × 或句中連結讓 Alert 不見 → 回進來之前的那一顆
    const focusLayer = useFocusLayer<HTMLDivElement>(ref, onFocusCapture)
    const isSolid = appearance === 'solid'
    const iconClassName = !isSolid ? SUBTLE_ICON_COLOR[variant] : undefined

    // ── Live region 由 wrapping consumer 擁有 ──
    // Alert 是 outer host —— 自己擁有 role + aria-live;Notice(inner layout)不再帶 role,
    // 避免 nested live region 造成 screen reader 重複朗讀。
    // - error / warning → role="alert" + aria-live="assertive"(中斷,使用者必須立刻知道)
    // - info / success / neutral → role="status" + aria-live="polite"(空閒朗讀,不打斷)
    const isCritical = variant === 'error' || variant === 'warning'
    const liveRole = isCritical ? 'alert' : 'status'
    const liveLevel = isCritical ? 'assertive' : 'polite'

    // placement="fixed" 用 loose px(density-aware)讓 Alert 嵌在更大佈局內時跟周圍
   // loose-padding 元素(Toolbar / BulkActionBar / DataTable 等)左右對齊。
    // py 維持 py-3 fixed(notification banner family canonical,垂直不隨 density)。
    const noticeEl = (
      <Notice
        variant={variant}
        icon={icon}
        title={title}
        description={description}
        endContent={endContent}
        dismissible={dismissible}
        onDismiss={onDismiss}
        iconClassName={iconClassName}
        // fixed 的水平內距換成 loose:換的是 Notice 的 --notice-px(不是直接寫 px),右側操作區與內容的最小距離讀同一顆、一起變
        className={placement === 'fixed' ? '[--notice-px:var(--layout-space-loose)]' : undefined}
      />
    )

    // ── Subtle ──
    if (!isSolid) {
      return (
        <div
          {...focusLayer}
          role={liveRole} data-corner-banner="" // 貼到圓角外框時裁它自己(lib/corner-notch.ts)
          aria-live={liveLevel}
          className={cn(alertVariants({ placement }), SUBTLE_CONTAINER[variant], className)}
          {...props}
        >
          {noticeEl}
        </div>
      )
    }

    // ── Solid neutral (inverse: bg + theme 同層) ──
    if (variant === 'neutral') {
      return (
        <div
          {...focusLayer}
          role={liveRole} data-corner-banner=""
          aria-live={liveLevel}
          data-theme={inverseTheme}
          className={cn(alertVariants({ placement }), 'bg-surface-raised text-foreground', className)}
          {...props}
        >
          {noticeEl}
        </div>
      )
    }

    // ── Solid 有色相: bg outer + data-theme inner ──
    return (
      <div
        {...focusLayer}
        role={liveRole} data-corner-banner=""
        aria-live={liveLevel}
        className={cn(alertVariants({ placement }), SOLID_HUE_BG[variant], className)}
        {...props}
      >
        <div data-theme={SOLID_HUE_THEME[variant]} className="text-foreground">
          {noticeEl}
        </div>
      </div>
    )
  },
)
Alert.displayName = 'Alert'

// Story auto-compile metadata — Phase 2 fill(2026-05-15)
// Variants = NoticeVariant 5 hues(prop name `variant`,cva 內僅 placement,色相由 SUBTLE_CONTAINER / SOLID_HUE_BG map 控)
// Sizes = none(Alert 視覺尺寸繼承 Notice primitive,不隨 size 變;見 spec「為何無 SizeMatrix」)
export const alertMeta = {
  component: 'Alert',
  family: 2, // List item(對齊 alert.spec.md frontmatter family: 2)
  variants: {
    neutral: { purpose: '中性提示(系統公告、非緊急說明);無情緒色' },
    info: { purpose: '資訊性提示(版本更新、流程說明);藍色 hue' },
    success: { purpose: '成功狀態的持久性宣告(綁定生效、付款完成需保留確認)' },
    warning: { purpose: '警告但非阻斷(方案到期、需更新付款方式);最高頻' },
    error: { purpose: '錯誤但非阻斷(系統錯誤可重試、API 失敗摘要);aria-live=assertive' },
  },
  sizes: {},
  states: ['default'], // 2026-06-11 R2:Alert 本體無互動 state(alert.spec.md「邊界案例」明文無 disabled;dismiss 互動屬內部 Button),
  tokens: {
    bg: ['bg-error', 'bg-error-subtle', 'bg-info', 'bg-info-subtle', 'bg-muted', 'bg-success', 'bg-success-subtle', 'bg-surface-raised', 'bg-warning', 'bg-warning-subtle'],
    fg: ['text-foreground'],
    ring: [],
  },
  defaultVariant: 'neutral',
} as const

export { Alert, alertVariants }
