import * as React from 'react'
import { X } from 'lucide-react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'
import { Button, type ButtonProps } from '@/design-system/components/Button/button'
import { ButtonDivider } from '@/design-system/components/Button/button-group'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Toolbar, ToolbarGroup, ToolbarItem, type ToolbarGroupProps, type ToolbarItemRenderState } from '@/design-system/patterns/action-bar/toolbar'
import { composeRefs } from '@/design-system/lib/compose-refs'
import { canTakeFocus, useFocusLayer } from '@/design-system/lib/overlay-focus-return'
import { PLACEMENT_CONTAINER_SELECTOR } from '@/design-system/lib/overlay-placement'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { formatCount } from '@/design-system/lib/format-count'

// ── 消費的 SSOT ───────────────────────────────────────────────────────────────
// - bulk-action-bar.spec.md(本元件 SSOT)
// - DataTable/data-table.spec.md「L2 選取」(整合方式)
// - button.spec.md + button-group.tsx(action variant=tertiary,size=md,
//   gap-2 + ButtonDivider 自帶 mx-1 = 12px 視覺距離)
// - inline-action.spec.md「Same-row consistency rule(防混用)」(close X 同尺寸 md)
// - tokens/layoutSpace/layoutSpace.spec.md(footer 用 px-loose py-tight)
// - patterns/overlay-surface/overlay-surface.spec.md SurfaceFooter canonical
// - patterns/action-bar/toolbar.tsx `Toolbar`(size="md"):本列就是一條 Toolbar —— 整條一個 Tab 停點 + 方向鍵、
//   放不下時把動作收進末端「⋯」都由它做,規則住 action-bar.spec.md 第六、七節,本檔不新訂
// - 擴選提示列(元件外、consumer 黏在上方):bulk-action-bar.spec.md「擴選提示列」—— Alert neutral + icon={StatusInfoIcon} + title 內 Button variant="link" inline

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
  count: (n) => `已選 ${formatCount(n)} 項`,
  clear: '清除選取',
  ariaLabel: '批次操作',
}

// ── Props ───────────────────────────────────────────────────────────────────

export interface BulkActionBarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 已選 ID,length === 0 時自動隱藏(回傳 null) */
  selection: readonly string[]
  /** 清除選取:按 ×;Esc 由誰接見 bulk-action-bar.spec.md「a11y 預設」(產品接時接在本列與清單的共同外層,不接整頁) */
  onClearSelection?: () => void
  /**
   * 批次 actions(consumer 提供 md Button,一律 variant=tertiary；不用 primary/danger)。
   * 直接給 `<Button>`(可包 Fragment)就會自動收合:放不下時從最後一顆起收進末端「⋯」,選單項的圖示 / 字 / 停用照那顆按鈕。
   * 要自己決定誰先收、或那一顆不是單純的 `<Button>`(包了一層元件、會開選單)→ 用 `<ToolbarItem priority menuItem>` 包它;
   * 沒包的非 Button 內容照原樣畫、不收(bulk-action-bar.spec.md「寬度邊界」)。
   */
  actions?: React.ReactNode
  /**
   * 「擴選整個 dataset」狀態(2026-05-13 ship,per user 抓 Alert「已選 5370」但 BulkActionBar
   * 仍顯「已選 50 項」regression):
   * - undefined / null(default):count 走 `selection.length`(page-level 視覺選取)
   * - number:count 走此數值(整個 dataset 擴選後 user 已選的真總數)
   *
   * Canonical pattern:consumer 把 BulkActionBar 跟「擴選提示列」(灰底 Alert + 前綴 StatusInfoIcon + 句中連結)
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
// 用 Alert variant="neutral" icon={StatusInfoIcon} placement="fixed",title 內放 Button variant="link" inline
// (寫法只住 bulk-action-bar.spec.md「擴選提示列」)。BulkActionBar 自己不再有 hint banner slot。
//
// 浮起 / fixed positioning 由 consumer wrap 決定(BulkActionBar 不限定 placement)。

/** 看得出字、不是切換鈕、不是 asChild 的 `<Button>` = 收起時的選單項推得出來。產品自己寫 `hidden` 藏起來的不收、原樣畫(不出現在列上,也不進「⋯」) */
function isPlainButton(node: React.ReactNode): node is React.ReactElement<ButtonProps> {
  if (!React.isValidElement<ButtonProps>(node) || node.type !== Button) return false
  const { asChild, pressed, hidden, children, 'aria-label': ariaLabel } = node.props
  return !(asChild || hidden) && pressed === undefined && Boolean(children || ariaLabel)
}

/**
 * 產品直接給的一顆 `<Button>` → 會收的一顆。選單項按下 = 代按收起的那一顆(它還在,只是 `hidden`):
 * 產品的 onClick 照樣拿到按鈕自己的 click 事件,載入中 / 停用的擋法也還是按鈕自己那一份。
 * priority:沒宣告的一律在 0 以下、越後面越小 = 從最後一顆起收(同 `useOverflowCollapse`「同值從最後面先收」),
 * 不靠掛載先後,所以動作隨選取增減時順序也對;產品用 ToolbarItem 宣告(0 以上)的比它們晚收。
 */
function PlainAction({ button, order }: { button: React.ReactElement<ButtonProps>; order: number }) {
  const elRef = React.useRef<HTMLElement | null>(null)
  const { children, 'aria-label': ariaLabel, startIcon, badge, disabled, disabledReason, loading } = button.props
  return (
    <ToolbarItem
      priority={-order / 1000}
      menuItem={
        <DropdownMenuItem
          startIcon={startIcon}
          badge={badge}
          disabled={Boolean(disabled || loading)}
          disabledReason={disabled ? disabledReason : undefined}
          onSelect={() => elRef.current?.click()}
        >
          {children || ariaLabel}
        </DropdownMenuItem>
      }
    >
      {({ itemProps }) => <PlainActionButton itemProps={itemProps} elRef={elRef}>{button}</PlainActionButton>}
    </ToolbarItem>
  )
}

function PlainActionButton({ itemProps: { ref, ...itemProps }, elRef, children }: {
  itemProps: ToolbarItemRenderState['itemProps']; elRef: React.MutableRefObject<HTMLElement | null>; children: React.ReactElement
}) {
  // 同一支 ref 才交給 React:每次重畫都換新的,hook 會以為那一顆重新註冊而重量
  const setRef = React.useMemo(() => composeRefs<HTMLElement>(elRef, ref), [elRef, ref])
  return <Slot {...itemProps} ref={setRef}>{children}</Slot>
}

/** DataTable 的根節點;它選到列時,選取欄(`__select__`)的勾選框(表頭「全選」一直都在)不是空的 */
const TABLE_SELECTOR = '[data-data-table-outer]'
const SELECTED_IN_TABLE = '[data-column-id="__select__"] [role="checkbox"]:not([aria-checked="false"])'

/**
 * 選到東西的清單,先認前一組:有選到列的表格、有選到項目的多選樹(樹自己標 `data-has-selection`:選好的列可能收在資料夾裡、沒畫出來);
 * 同一層都沒有才認勾起來的勾選框(產品自己組的清單)—— 樹列上那一顆只是畫給眼睛看的(`aria-hidden`),不算;旁邊的篩選也可能勾著,由 useFocusLayer 事後排除。
 */
const PICKED = [`${TABLE_SELECTOR}, [role="treegrid"][data-has-selection]`, '[role="checkbox"][aria-checked="true"]:not([aria-hidden="true"])']

/**
 * 本列服務的清單裡,焦點要停的那一站。清單 = 選到東西的那一個(本列就是因為它才出現):從本列往外找,第一層有的就是;同一層有好幾個 →
 * 取本列前面最近的(spec「Placement」:本列接在清單下方),前面沒有才取後面第一個;表格的格子裡再放的不算。
 * 表格 → 表格本身;樹 → 它的停靠點那一列(選中的第一列,收在資料夾裡時是樹的第一站);自己組的清單 → 選好的那一顆勾選框。
 * 一個都沒有(產品沒把「選好了」寫在勾選框上)→ null。在對話框 / Popover 裡 → null(那裡由 useFocusLayer 交給浮層自己)。
 */
function pickedBeside(bar: HTMLElement): HTMLElement | null {
  if (bar.closest(PLACEMENT_CONTAINER_SELECTOR)) return null
  for (let scope = bar.parentElement; scope; scope = scope.parentElement) {
    const area = scope
    for (const selector of PICKED) {
      const picked = Array.from(area.querySelectorAll<HTMLElement>(selector)).filter((el) => {
        const host = el.parentElement?.closest(TABLE_SELECTOR)
        return (!host || !area.contains(host)) && (el.matches(TABLE_SELECTOR) ? el.querySelector(SELECTED_IN_TABLE) : canTakeFocus(el))
      })
      const nearest = picked.filter((el) => el.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).pop() ?? picked[0]
      if (nearest) return nearest.querySelector<HTMLElement>('[data-tree-row][tabindex="0"]') ?? nearest
    }
  }
  return null
}

const BulkActionBar = React.forwardRef<HTMLDivElement, BulkActionBarProps>(
  function BulkActionBar(
    { selection, onClearSelection, actions, totalSelected, labels: labelsOverride, className, ...props },
    ref
  ) {
    const { onFocusCapture, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby, ...rest } = props
    // 逐鍵:labels prop → I18nProvider `bulk-action-bar.<鍵>` → BULK_ACTION_BAR_DEFAULT_LABELS
    const labels: BulkActionBarLabels = useI18nLabels('bulk-action-bar', BULK_ACTION_BAR_DEFAULT_LABELS, labelsOverride)

    // selection.length === 0 自動藏(對齊 spec 禁止事項 #3)。
    // 反向選取(DataTable all 模式)例外:visible 全被 excluded 但 totalSelected>0 仍有選取 → 顯示(2026-06-22)
    const visible = !(selection.length === 0 && (totalSelected ?? 0) === 0)

    // ── 焦點接力(spec「a11y 預設」本列消失時還焦點)──
    // 本列從畫面拿掉(選取清空,或外層整個拆掉)時,焦點停在列內、或停在從本列開的確認框 / 「⋯」選單裡 → 還給「進入本列之前」的那一顆
    // (通常是列的勾選框);它跟著被移除的列走了 → 清單算好的接力落點。怎麼記、怎麼還整份在 lib/overlay-focus-return.ts。
    // 頁面一打開就選好、第一下就用滑鼠按本列 → 進來之前焦點不在任何一顆上,沒有東西可以還:當成從本列服務的清單進來(上面 pickedBeside),
    // 清除就回那裡、那一項被移除就照清單的接力(keyboard-model-canonical.md「關了之後焦點去哪」)。只在第一次進來時找,之後記過的照舊。
    const { onFocusCapture: recordOrigin, ...focusLayer } = useFocusLayer<HTMLDivElement>(ref)
    const enteredRef = React.useRef<HTMLDivElement | null>(null)
    const handleFocusCapture = (event: React.FocusEvent<HTMLDivElement>) => {
      onFocusCapture?.(event)
      const bar = event.currentTarget
      const picked = !event.relatedTarget && enteredRef.current !== bar ? pickedBeside(bar) : null
      enteredRef.current = bar
      recordOrigin(event, picked)
    }

    if (!visible) return null

    // 群組溢出(某一組給了自己的收合鈕)時整列沒有末端「⋯」:組外的按鈕收了就沒地方找,所以不收
    const flat = flattenChildren(actions)
    const collapsesToEnd = !flat.some((c) => React.isValidElement<ToolbarGroupProps>(c) && c.type === ToolbarGroup && c.props.overflow != null)

    return (
      <Toolbar
        {...focusLayer}
        onFocusCapture={handleFocusCapture}
        size="md"
        {...(ariaLabelledby ? { 'aria-labelledby': ariaLabelledby } : { 'aria-label': ariaLabel ?? labels.ariaLabel })}
        // role(≥ 3 顆 toolbar、否則 group)、整條一個 Tab 停點與方向鍵 = Toolbar(spec「a11y 預設」;keyboard-model-canonical.md「工具列:整條一站 + ← →」)
        className={cn(
          // 本列是獨立的一條(block / 直排 flex 裡的一格),不搶剩餘空間、不折行:蓋掉 Toolbar 給橫排用的 flex-1 與 ButtonGroup 的 flex-wrap
          'flex-initial flex-nowrap',
          'px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]',
          // 上分隔線:bottom toolbar canonical — 視覺從上方內容收尾,跟上方清單分開
          'border-t border-divider',
          className
        )}
        {...rest}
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
        <span className="shrink-0 whitespace-nowrap text-body text-foreground font-medium tabular-nums" aria-live="polite" aria-atomic="true">
          {/* 2026-05-13:totalSelected override 走 dataset 擴選後真總數,否則 fallback page-level selection.length */}
          {labels.count(typeof totalSelected === 'number' ? totalSelected : selection.length)}
        </span>

        {/* divider */}
        {actions && <ButtonDivider />}

        {/* batch actions slot(consumer 提供 md Buttons):放不下時由 Toolbar 收進末端「⋯」,放得下時一顆都不收、也沒有「⋯」 */}
        {flat.map((child, i) => (
          collapsesToEnd && isPlainButton(child) ? <PlainAction key={child.key} button={child} order={i} /> : child
        ))}
      </Toolbar>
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
