import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider } from '@/design-system/components/Button/button-group'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { useToolbarKeyboard } from '@/design-system/lib/toolbar-keyboard'

// ── 消費的 SSOT ───────────────────────────────────────────────────────────────
// - bulk-action-bar.spec.md(本元件 SSOT)
// - DataTable/data-table.spec.md「L2 選取」(整合方式)
// - button.spec.md + button-group.tsx(action variant=tertiary,size=md,
//   gap-2 + ButtonDivider 自帶 mx-1 = 12px 視覺距離)
// - inline-action.spec.md「Same-row consistency rule(防混用)」(close X 同尺寸 md)
// - tokens/layoutSpace/layoutSpace.spec.md(footer 用 px-loose py-tight)
// - patterns/overlay-surface/overlay-surface.spec.md SurfaceFooter canonical
// - 擴選提示列(元件外、consumer 黏在上方):bulk-action-bar.spec.md「擴選提示列」—— Alert neutral + icon={Info} + title 內 Button variant="link" inline

// ── i18n labels ─────────────────────────────────────────────────────────────

// code-quality-allow: dead-export — public API per spec.md(consumer i18n override hook)
export interface BulkActionBarLabels {
  count: (n: number) => string
  clear: string
  /** root `role="toolbar"` 的 aria-label(預設「批次操作」;舊名 `toolbarAriaLabel` 2026-07-06 停用、2026-11-15 移除)。 */
  ariaLabel: string
}

// code-quality-allow: dead-export — public API per spec.md(consumer spread + override)
export const BULK_ACTION_BAR_DEFAULT_LABELS: BulkActionBarLabels = {
  count: (n) => `已選 ${n} 項`,
  clear: '清除選取',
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
  /**
   * 「擴選整個 dataset」狀態(2026-05-13 ship,per user 抓 Alert「已選 5370」但 BulkActionBar
   * 仍顯「已選 50 項」regression):
   * - undefined / null(default):count 走 `selection.length`(page-level 視覺選取)
   * - number:count 走此數值(整個 dataset 擴選後 user 已選的真總數)
   *
   * Canonical pattern:consumer 把 BulkActionBar 跟「擴選提示列」(灰底 Alert + 前綴 Info 圖示 + 句中連結)
   * 一起 mount,提示列點「點此選取全部 N 個項目」→ setTotalSelected(N) → BulkActionBar count 同步。
   * 先選本頁、再用提示一鍵擴到整個資料集,避免使用者以為「全選」已涵蓋看不到的列。
   * 詳 `bulk-action-bar.spec.md`「擴選提示列」段(唯一住處)。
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
// 擴選提示列(擴 dataset 提示)完全外包給 Alert 元件 — consumer 黏在 BulkActionBar 上方,
// 用 Alert variant="neutral" icon={Info} placement="fixed",title 內放 Button variant="link" inline
// (寫法只住 bulk-action-bar.spec.md「擴選提示列」)。BulkActionBar 自己不再有 hint banner slot。
//
// 浮起 / fixed positioning 由 consumer wrap 決定(BulkActionBar 不限定 placement)。

const BulkActionBar = React.forwardRef<HTMLDivElement, BulkActionBarProps>(
  function BulkActionBar(
    { selection, onClearSelection, actions, totalSelected, labels: labelsOverride, className, ...props },
    ref
  ) {
    const { onFocus: _onFocus, onBlur: _onBlur, onKeyDownCapture, onFocusCapture, ...propsWithoutFocusHandlers } = props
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
    // 工具列鍵盤(2026-12-19 BL-633;keyboard-model-canonical.md「工具列:整條一站 + ← →」):整條一個 Tab 停點,← → / Home / End 換鈕;
    // 判定與執行 = lib/roving-list-keyboard.ts(Toolbar 同一份)。根元素同時交給外面的 ref 與這裡
    const keyboard = useToolbarKeyboard<HTMLDivElement>()
    const keyboardRef = keyboard.ref
    const setRoot = useComposedRefs<HTMLDivElement>(React.useCallback((el: HTMLDivElement | null) => {
      keyboardRef(el)
    }, [keyboardRef]), ref)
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
        ref={setRoot}
        onKeyDownCapture={(e) => { onKeyDownCapture?.(e); keyboard.onKeyDownCapture(e) }}
        onFocusCapture={(e) => { onFocusCapture?.(e); keyboard.onFocusCapture(e) }}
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
        // 2026-12-19 BL-633:role "group" → "toolbar"(控件 ≥ 3 顆時)—— user 2026-12-19(BL-633 source[8])對「工具列要不要一律整條只停一次 Tab,再用方向鍵切換」回「…就照你建議」
        //(原話與條件核對見 keyboard-model-canonical.md「工具列:整條一站 + ← →」);方向鍵由上方 useToolbarKeyboard 實作,所以不再是 2026-07-06 降級時的「空承諾」
        //(APG toolbar「Left Arrow: Moves focus to the previous control.」https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)。
        // 只有「清除」與一個動作(2 顆)時照 APG「only if the group contains 3 or more controls」維持 group、每顆一站(lib/roving-list-keyboard.ts TOOLBAR_MIN_CONTROLS)
        role={keyboard.role}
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

        {/* count
            color canonical(2026-05-04):count = primary foreground + medium weight
            理由:count 是 state-bearing 主資訊(「你在 selection mode + N items」),非裝飾
            count 是使用者正在「選取模式」的唯一數字,用 primary foreground;muted 化會弱化這個 state signal
            count 一律是選取總數:DataTable preserveSelectionOnFilter 開著時,篩選後看不到的已選列也算在內,
            不另標被篩選隱藏幾個(0.1.0-beta.162 拿掉 hiddenByFilter / labels.hiddenSuffix,spec「API」升版對照) */}
        {/* 2026-05-31 #3:aria-live 通知 SR 選取數變更;#20:補 font-medium 對齊 spec「Count text color canonical」表 + 上方 comment(state-bearing 主資訊) */}
        <span className="text-body text-foreground font-medium tabular-nums" aria-live="polite" aria-atomic="true">
          {/* 2026-05-13:totalSelected override 走 dataset 擴選後真總數,否則 fallback page-level selection.length */}
          {labels.count(typeof totalSelected === 'number' ? totalSelected : selection.length)}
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
    fg: ['text-foreground'],
    border: ['border-divider'],
  },
} as const

export { BulkActionBar }
