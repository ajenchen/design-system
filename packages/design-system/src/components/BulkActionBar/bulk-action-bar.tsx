import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider } from '@/design-system/components/Button/button-group'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'

// ── 消費的 SSOT ───────────────────────────────────────────────────────────────
// - bulk-action-bar.spec.md(本元件 SSOT)
// - DataTable/data-table.spec.md「L2 選取」(整合方式)
// - button.spec.md + button-group.tsx(action variant=tertiary,size=md,
//   gap-2 + ButtonDivider 自帶 mx-1 = 12px 視覺距離)
// - inline-action.spec.md「Same-row consistency rule(防混用)」(close X 同尺寸 md)
// - tokens/layoutSpace/layoutSpace.spec.md(footer 用 px-loose py-tight)
// - patterns/overlay-surface/overlay-surface.spec.md SurfaceFooter canonical
// - Alert(banner)用 title ReactNode 帶 inline link CTA

// ── i18n labels ─────────────────────────────────────────────────────────────

// code-quality-allow: dead-export — public API per spec.md(consumer i18n override hook)
export interface BulkActionBarLabels {
  count: (n: number) => string
  clear: string
  hiddenSuffix: (hidden: number) => string
  /** root `role="group"` 的 aria-label(預設「批次操作」;舊名 `toolbarAriaLabel` 2026-07-06 停用、2026-11-15 移除)。 */
  ariaLabel: string
}

// code-quality-allow: dead-export — public API per spec.md(consumer spread + override)
export const BULK_ACTION_BAR_DEFAULT_LABELS: BulkActionBarLabels = {
  count: (n) => `已選 ${n} 項`,
  clear: '清除選取',
  hiddenSuffix: (hidden) => `· ${hidden} 個被篩選隱藏`,
  ariaLabel: '批次操作',
}

// ── Props ───────────────────────────────────────────────────────────────────

export interface BulkActionBarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 已選 ID,length === 0 時自動隱藏(回傳 null) */
  selection: readonly string[]
  /** Clear 觸發,user 點 X icon 或 Esc(consumer 在 page-level 監聽) */
  onClearSelection?: () => void
  /** 批次 actions(consumer 提供 md Button,一律 variant=tertiary；不用 primary/danger) */
  actions?: React.ReactNode
  /** Filter 模式:hidden 數量,顯示在 count 區 inline「已選 {N} 項 · {M} 個被篩選隱藏」 */
  hiddenByFilter?: number
  /**
   * 「擴選整個 dataset」狀態(2026-05-13 ship,per user 抓 Alert「已選 5370」但 BulkActionBar
   * 仍顯「已選 50 項」regression):
   * - undefined / null(default):count 走 `selection.length`(page-level 視覺選取)
   * - number:count 走此數值(整個 dataset 擴選後 user 已選的真總數)
   *
   * Canonical pattern:consumer 把 BulkActionBar 跟「Alert neutral banner(提示擴選 dataset;data-table.spec.md「L2 選取」)」
   * 一起 mount,Alert 點「點此選取全部 N 個」→ setTotalSelected(N) → BulkActionBar count 同步。
   * 先選本頁、再用提示一鍵擴到整個資料集,避免使用者以為「全選」已涵蓋看不到的列。
   * 詳 `bulk-action-bar.spec.md`「Extend dataset pattern」段。
   */
  totalSelected?: number | null
  /** i18n labels(Partial,逐鍵:本 prop → I18nProvider `bulk-action-bar.<鍵>` → 預設) */
  labels?: Partial<BulkActionBarLabels>
}

// ── Component ───────────────────────────────────────────────────────────────
// 視覺結構(同 SurfaceFooter / DataTable toolbar canonical):
//   px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]
//   gap-2 between elements
//   全 md Buttons(same-row consistency)
//   <ButtonDivider /> 自帶 mx-1 = 12px 視覺距離
//
// Hint banner(擴 dataset 提示)完全外包給 Alert 元件 — consumer 視 ref 圖
// 黏在 BulkActionBar 上方/下方,用 Alert variant="neutral" placement="fixed",
// 提示句放 title、動作放 endContent 的 <Button variant="link">(bulk-action-bar.spec.md「結構」Hint banner;
// 正本 data-table.spec.md「L2 選取」)。BulkActionBar 自己不再有 hint banner slot。
//
// 浮起 / fixed positioning 由 consumer wrap 決定(BulkActionBar 不限定 placement)。

const BulkActionBar = React.forwardRef<HTMLDivElement, BulkActionBarProps>(
  function BulkActionBar(
    { selection, onClearSelection, actions, hiddenByFilter, totalSelected, labels: labelsOverride, className, ...props },
    ref
  ) {
    const { onFocus: _onFocus, onBlur: _onBlur, ...propsWithoutFocusHandlers } = props
    void _onFocus; void _onBlur
    // 逐鍵:labels prop → I18nProvider `bulk-action-bar.<鍵>` → BULK_ACTION_BAR_DEFAULT_LABELS
    const labels: BulkActionBarLabels = useI18nLabels('bulk-action-bar', BULK_ACTION_BAR_DEFAULT_LABELS, labelsOverride)

    // selection.length === 0 自動藏(對齊 spec 禁止事項 #3)。
    // 反向選取(DataTable all 模式)例外:visible 全被 excluded 但 totalSelected>0 仍有選取 → 顯示(2026-06-22)
    const visible = !(selection.length === 0 && (totalSelected ?? 0) === 0)

    // ── 焦點接力(2026-09-29,待辦總帳 N46 子項「批次動作列消失後焦點回表格」;spec「a11y 預設」)──
    // 選取清空 / 批次動作把選取消掉時本列整個卸載;鍵盤使用者若正停在列內(清除 × 或某個動作鈕),焦點會掉到 body、
    // 下一次 Tab 從文件開頭重來。卸載時把焦點還給「進入本列之前」的元素(通常是列的勾選框或表格),同 Dialog 的
    // return-focus 契約;它已不在文件裡就不動。沒有新 prop:進入前的元素由 focus 事件的 relatedTarget 記下(內建 fallback,M23(f))。
    const focusWithinRef = React.useRef(false)
    const returnFocusToRef = React.useRef<HTMLElement | null>(null)
    React.useLayoutEffect(() => {
      if (visible || !focusWithinRef.current) return
      focusWithinRef.current = false
      const target = returnFocusToRef.current
      returnFocusToRef.current = null
      if (target && target.isConnected && (document.activeElement === document.body || document.activeElement === null)) {
        target.focus({ preventScroll: true })
      }
    }, [visible])

    if (!visible) return null

    return (
      <div
        ref={ref}
        onFocus={(e) => {
          props.onFocus?.(e)
          focusWithinRef.current = true
          const from = e.relatedTarget as HTMLElement | null
          if (from && !e.currentTarget.contains(from)) returnFocusToRef.current = from
        }}
        onBlur={(e) => {
          props.onBlur?.(e)
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusWithinRef.current = false
        }}
        // 2026-07-06 user 拍板:role "toolbar" → "group" — 原宣告 toolbar 但未實作 APG toolbar(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/toolbar/toolbar-pattern.html#L59-L72)
        // 方向鍵 roving 契約(AT 告知「工具列」但方向鍵無反應 = 空承諾);group 語意誠實,
        // Tab 序照 DOM(spec 本有 canonical)。
        role="group"
        aria-label={labels.ariaLabel}
        className={cn(
          'flex items-center gap-2',
          'px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]',
          // 上分隔線:bottom toolbar canonical — 視覺從上方內容收尾,跟上方清單分開
          'border-t border-divider',
          className
        )}
        {...propsWithoutFocusHandlers}
      >
        {/* X close — md dismiss(2026-05-04 spec update:default placement = footer variant,
            visual weight 對齊 Dialog footer commitment buttons md;same-row consistency 維持)
            未來若有 top-toolbar variant(覆蓋 sm-density toolbar)→ 該 variant override sm */}
        {onClearSelection && (
          <Button
            variant="text"
            size="md"
            iconOnly
            dismiss
            startIcon={X}
            aria-label={labels.clear}
            onClick={onClearSelection}
          />
        )}

        {/* count + filter hidden inline
            color canonical(2026-05-04):count = primary foreground + medium weight
            理由:count 是 state-bearing 主資訊(「你在 selection mode + N items」),非裝飾
            count 是使用者正在「選取模式」的唯一數字,用 primary foreground;muted 化會弱化這個 state signal
            hiddenByFilter suffix 維持 muted(這是次資訊,視覺層次正確) */}
        {/* 2026-05-31 #3:aria-live 通知 SR 選取數變更;#20:補 font-medium 對齊 spec「Count text color canonical」表 + 上方 comment(state-bearing 主資訊) */}
        <span className="text-body text-foreground font-medium tabular-nums" aria-live="polite" aria-atomic="true">
          {/* 2026-05-13:totalSelected override 走 dataset 擴選後真總數,否則 fallback page-level selection.length */}
          {labels.count(typeof totalSelected === 'number' ? totalSelected : selection.length)}
          {hiddenByFilter !== undefined && hiddenByFilter > 0 && (
            <span className="text-fg-muted font-normal"> {labels.hiddenSuffix(hiddenByFilter)}</span>
          )}
        </span>

        {/* divider */}
        {actions && <ButtonDivider />}

        {/* batch actions slot(consumer 提供 md Buttons) */}
        {actions && (
          <div className="flex items-center gap-2 flex-1 min-w-0">{actions}</div>
        )}
      </div>
    )
  }
)
BulkActionBar.displayName = 'BulkActionBar'

// Story auto-compile metadata
export const bulkActionBarMeta = {
  component: 'BulkActionBar',
  family: null,
  variants: {},
  sizes: {},
  states: ['default'],
  tokens: {
    fg: ['text-foreground', 'text-fg-muted'],
    border: ['border-divider'],
  },
} as const

export { BulkActionBar }
