import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner'
import { Notice, useInverseTheme, type NoticeVariant } from '@/design-system/components/Notice/notice'
import { Button } from '@/design-system/components/Button/button'
import { STATUS_ICON } from '@/design-system/patterns/element-anatomy/status-icon'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { returnerTo } from '@/design-system/lib/overlay-focus-return'
import { collapseToastListOnFocusLeave, handBackFocusOfLeavingToast, handBackToastFocus, handBackToastFocusOnOutsidePress, letKeyboardReachToastOverModal, rememberToastFocusOrigin } from '@/design-system/lib/toast-focus'

/**
 * Toast — 非阻斷式浮動通知
 *
 * ── Container 三層結構（所有 variant 統一） ──
 *
 * 1. Shadow wrapper: rounded-lg + elevation-200（永遠在頁面 theme 解析）
 * 2. Bg layer: bg-{color}（有色相 variant 在頁面 theme 解析）
 * 3. Theme layer: data-theme + text-foreground（content token re-resolve）
 *
 * neutral/success(inverse): bg + theme 同層（bg-surface-raised 需要跟 data-theme 一起翻轉）
 * info/error(dark): bg 在 outer,theme 在 inner
 * warning(light always): bg 在 outer,theme="light" 在 inner
 *
 * ── 落點(toast.spec.md「落點」)──
 * 一律以整個視窗為準:sonner 預設角落與邊距,不為側欄、代理面板、入口鈕或輸入框讓位 —— 不傳 offset / mobileOffset / style,
 * 也不量任何元件的位置。閘:`scripts/gates/browser/toast-viewport-placement-invariant.mjs`。
 */

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export type ToastVariant = NoticeVariant

export interface ToastOptions {
  variant?: ToastVariant
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  duration?: number
}

type ToastAnnouncement = {
  id: string | number
  level: 'polite' | 'assertive'
  /** 要播報的幾段字(標題、描述);接成一句的接字在 ToastLiveRegions 依 I18nProvider 決定 */
  parts: string[]
  sequence: number
}

type ToastAnnouncementListener = (announcement: Omit<ToastAnnouncement, 'id'>) => void

const toastAnnouncementListeners = new Set<ToastAnnouncementListener>()
let toastAnnouncementSequence = 0
/** 還沒有朗讀區在聽時發的通知:先留著,開始聽的那一刻補念(畫面那一半 sonner 也是這樣補:dist/index.mjs `Observer.subscribe`) */
let heldToastAnnouncements: ToastAnnouncement[] = []

function subscribeToToastAnnouncements(listener: ToastAnnouncementListener) {
  toastAnnouncementListeners.add(listener)
  // 只補還開著的;同一級有好幾則就接成一句,先發的不會被後發的蓋掉
  const open = new Set(sonnerToast.getToasts().map((one) => one.id))
  const waiting = heldToastAnnouncements.filter((one) => open.has(one.id))
  heldToastAnnouncements = []
  for (const level of ['polite', 'assertive'] as const) {
    const same = waiting.filter((one) => one.level === level)
    if (same.length) listener({ level, parts: same.flatMap((one) => one.parts), sequence: same[same.length - 1].sequence })
  }
  return () => {
    toastAnnouncementListeners.delete(listener)
  }
}

function publishToastAnnouncement(id: string | number, options: ToastOptions) {
  const isCritical = options.variant === 'error' || options.variant === 'warning'
  const announcement: ToastAnnouncement = {
    id,
    level: isCritical ? 'assertive' : 'polite',
    parts: [options.title, options.description].filter((part): part is string => !!part),
    sequence: ++toastAnnouncementSequence,
  }

  if (toastAnnouncementListeners.size === 0) heldToastAnnouncements.push(announcement)
  else toastAnnouncementListeners.forEach((listener) => listener(announcement))
}

/** 朗讀區放進頁面後,等這麼久才開始寫字:一放進去就有字,Safari 不會念(react-aria 同樣等 100ms:https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/live-announcer/LiveAnnouncer.tsx#L32-L50) */
const LIVE_REGION_READY_MS = 100

function ToastLiveRegions() {
  const politeRef = React.useRef<HTMLDivElement>(null)
  const assertiveRef = React.useRef<HTMLDivElement>(null)
  // 標題與描述接成一句播報的接字:I18nProvider `toast.announcementSeparator` → 預設全形句號「。」(英文產品換成句點加空白「. 」;
  // 研究 158 第 5 節 —— 2026-12-01 前寫死「。」,英文介面播報成「Saved。Your changes are live」)
  const { t } = useI18n()
  const separator = t('toast', 'announcementSeparator', '。')

  // layout effect:換頁時舊的朗讀區要先停聽,新頁一掛上發的通知才不會落到它身上
  useLayoutEffect(() => {
    let unsubscribe: (() => void) | undefined
    const timer = window.setTimeout(() => {
      unsubscribe = subscribeToToastAnnouncements((announcement) => {
        const region = announcement.level === 'assertive' ? assertiveRef.current : politeRef.current
        if (!region) return

        // Replace the text node instead of assigning the same React string again. That guarantees an
        // observable child-list mutation even when two consecutive toasts have identical copy.
        region.dataset.announcementSequence = String(announcement.sequence)
        region.replaceChildren(region.ownerDocument.createTextNode(announcement.parts.join(separator)))
      })
    }, LIVE_REGION_READY_MS)
    return () => {
      window.clearTimeout(timer)
      unsubscribe?.()
    }
  }, [separator])

  return (
    <>
      <div
        ref={politeRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-toast-live-region="polite"
        className="sr-only"
      />
      <div
        ref={assertiveRef}
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        data-toast-live-region="assertive"
        className="sr-only"
      />
    </>
  )
}

/** @internal ToastSurface 的 props(同 ToastSurface,不進 root front door) */
export interface ToastSurfaceProps extends Omit<ToastOptions, 'duration'> {
  /** 關閉(右上 ×,與按下 action 之後)—— toast() 接 sonner 的 dismiss;靜態對照接自己的狀態 */
  onDismiss?: () => void
  /** 反轉主題(neutral / success 用);省略 = 依頁面主題自動反轉。Toast 展示頁「有標題與描述」兩欄靜態對照用它固定欄位主題 */
  inverseTheme?: 'dark' | 'light'
  surfaceRef?: React.Ref<HTMLDivElement>
}

// 不高過 sonner 給的外框(`max-h-full`):收合疊著、展開途中,外框的高由 sonner 定;它只藏自己樣式的內容(`[data-styled=true]>*`),
// 這裡是自己畫的,不跟著裁,高的那則就從矮的下面露出來。中間 sonner 那兩層在 Toaster 用 `contents` 拿掉,外框的高才傳得到這裡
const SURFACE_CLASS = 'max-h-full rounded-lg overflow-hidden'

/**
 * @internal Toast 的視覺殼(陰影層 + 底色層 + 主題層 + Notice,含右上 × 與 action 鈕)—— `toast()` 與 Toast 展示頁的靜態對照共用同一份,
 * 不進 root front door。2026-10-28 前展示頁手抄一份,少畫了 ×(toast.spec.md「畫面上可見的 X 關閉鈕由 Notice 渲染」;稽核 M081)。
 */
export function ToastSurface({
  variant = 'neutral',
  action,
  onDismiss,
  inverseTheme: inverseOverride,
  surfaceRef,
  ...rest
}: ToastSurfaceProps) {
  const pageInverse = useInverseTheme()
  const inverseTheme = inverseOverride ?? pageInverse
  const isInverse = variant === 'neutral' || variant === 'success'

  // action 執行後自動 dismiss:關閉「復原/重試」的重複觸發窗口(double-undo / double-retry),
  // 對齊 Material Snackbar action 按後即收(MDC 關閉原因含 'action');Polaris Toast 的 action 只呼叫 onAction、不自動收,本 DS 不跟;(來源:https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/Toast/Toast.tsx#L85-L95 https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-snackbar/README.md#L185)
  // toast.anatomy.stories.tsx「按下動作後關閉」宣稱自此為真。
  // 先把焦點還給頁面再執行:動作常常自己搬焦點(開對話框、跳到那一筆),通知清單不先還,就會把它搬走(lib/toast-focus.ts;toast.spec.md「A11y 預設」焦點交接)
  const actionButton = action ? (
    <Button variant="tertiary" size="xs" onClick={() => { handBackToastFocus(); action.onClick(); onDismiss?.() }}>{action.label}</Button>
  ) : undefined

  // Sonner 2.0.8 owns a fixed aria-live="polite" section around every visual toast and does not
  // expose an override. Mark our custom visual subtree as non-live so it stays readable, and its
  // buttons reachable (⌥T hotkey, Tab), without becoming a nested live region. The two
  // stable sibling regions rendered by <Toaster> own announcements and severity routing.
  const visualA11yProps = {
    role: 'group',
    'aria-live': 'off',
    'data-toast-visual-content': '',
  } as const

  // ── 1. Shadow wrapper（統一,永遠在頁面 theme） ──
  // ── 2+3. Bg + theme layer ──

  if (isInverse) {
    // bg-surface-raised 需要跟 data-theme 同層翻轉
    return (
      <div ref={surfaceRef} {...visualA11yProps} className={SURFACE_CLASS} style={{ boxShadow: 'var(--elevation-200)' }}>
        <div data-theme={inverseTheme} className="bg-surface-raised text-foreground">
          <Notice variant={variant} iconClassName={variant === 'success' ? STATUS_ICON.success.color : undefined}
            endContent={actionButton} onDismiss={onDismiss} {...rest} />
        </div>
      </div>
    )
  }

  const bg = variant === 'warning' ? 'bg-warning' : variant === 'error' ? 'bg-error' : 'bg-info'
  const theme = variant === 'warning' ? 'light' : 'dark'

  return (
    <div ref={surfaceRef} {...visualA11yProps} className={SURFACE_CLASS} style={{ boxShadow: 'var(--elevation-200)' }}>
      <div className={bg}>
        <div data-theme={theme} className="text-foreground">
          <Notice variant={variant} endContent={actionButton} onDismiss={onDismiss} {...rest} />
        </div>
      </div>
    </div>
  )
}

function ToastInner({ id, ...options }: ToastOptions & { id: string | number }) {
  const surfaceRef = React.useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const item = surfaceRef.current?.closest('[data-sonner-toast]')
    // sonner 讓整則通知也佔一個 Tab 停點(寫死 `tabIndex: 0`),停上去什麼都不能做;每則都有 ×,Tab 直接走到按鈕(focus-canonical.md「Tab 得到但其實不能操作」)
    item?.setAttribute('tabindex', '-1')
    return () => { if (item) handBackFocusOfLeavingToast(item) }
  }, [])
  // 按 × 的那一刻就還焦點,不等收起動畫;清單裡還有別則時 sonner 只移除這一則、不還焦點,會掉到 body
  return <ToastSurface {...options} surfaceRef={surfaceRef} onDismiss={() => { handBackToastFocus(); sonnerToast.dismiss(id) }} />
}

export function toast(options: ToastOptions) {
  // 2026-07-05 D4:sonner 計時器不因鍵盤 Tab 焦點暫停(僅 hover / pointer 按住 / ⌥T hotkey)——
  // 含 action(復原/重試)預設 10s,給鍵盤使用者足夠時間 Tab 到 action(AI 推導;對齊 Polaris toast with action ≥10s:`DEFAULT_TOAST_DURATION_WITH_ACTION = 10000`,https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Frame/components/Toast/Toast.tsx#L17-L19)
  const { duration = options.action ? 10000 : 4000, ...rest } = options
  const id = sonnerToast.custom((toastId) => <ToastInner id={toastId} {...rest} />, { duration })
  publishToastAnnouncement(id, options)
  return id
}

export interface ToasterProps {
  position?: 'top-left' | 'top-right' | 'top-center' | 'bottom-left' | 'bottom-right' | 'bottom-center'
  /**
   * 通知清單(sonner 的 `<section>` 地標)的無障礙名稱,預設「通知」。sonner 會在後面接上跳進清單的快捷鍵(「通知 alt+T」)。
   * DS 預設文案 = 中文(lib/i18n/README.md「Fallback chain」3;這裡的值 → I18nProvider `toast.containerAriaLabel` → 預設);2026-10-20 前沒傳,地標名稱是 sonner 預設英文「Notifications alt+T」,
   * 同一則 Toast 的關閉鈕卻是「關閉通知」(獨立驗證 OV-V05)。
   */
  containerAriaLabel?: string
}

// DS 結構慣例(ui-development.md「結構」):forwardRef + displayName 統一。SonnerToaster 不轉發 ref,(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/%28root%29/tailwind-v4.mdx#L13)
// 故 ref 無實際 DOM 節點可接;viewport 為就地渲染的 <section>,以 CSS position:fixed
// 覆蓋 viewport(非 portal — sonner 全庫 0 createPortal,2026-07-04 grep 驗證)。
// 保留 forwardRef 簽名以符合 DS 統一 API(consumer 可 typecheck 傳 ref)。
const Toaster = React.forwardRef<HTMLDivElement, ToasterProps>(
  ({ position = 'bottom-right', containerAriaLabel: containerAriaLabelProp, ...props }, _ref) => {
    // 地標名稱:containerAriaLabel prop → I18nProvider `toast.containerAriaLabel` → 預設「通知」(lib/i18n/README.md「Fallback chain」)
    const { t } = useI18n()
    const containerAriaLabel = containerAriaLabelProp ?? t('toast', 'containerAriaLabel', '通知')
    // 焦點進通知的那一刻記下還給誰(同檔)
    React.useEffect(() => rememberToastFocusOrigin(returnerTo), [])
    // 點過通知再點頁面別處:焦點先還、再交給被按的那一格(lib/toast-focus.ts)
    React.useEffect(() => handBackToastFocusOnOutsidePress(), [])
    // Alt+T 展開後,焦點離開就收合、恢復倒數(同檔)
    React.useEffect(() => collapseToastListOnFocusLeave(), [])
    // modal 開著時 Alt+T 也進得來(同檔)
    React.useEffect(() => letKeyboardReachToastOverModal(), [])
    return (
      <>
        <SonnerToaster
          position={position}
          // 疊放順序:Toast 在所有 modal / 浮層(`z-50`)之上、Tooltip(`z-[70]`)之下;頁面層的拖曳影像(拖曳元件不在任何疊放脈絡裡時)也在它上面 ——
          // 層級表 tokens/elevation/elevation.spec.md「疊放順序」。sonner 不經 portal,清單就地渲染在 `<Toaster>` 掛的地方 → 依「app root 掛一次」的合約在頁面層。
          // sonner 自己注入的樣式寫死 `[data-sonner-toaster]{z-index:999999999}`,而且**不在任何 cascade layer 裡**;
          // Tailwind 的 utility 住在 `@layer utilities`,一般權重一律輸給沒有 layer 的樣式 → 必須用 important(`!`)才蓋得過。
          // className 落在清單 `<ol data-sonner-toaster>` 本身(sonner 2.0.8 dist/index.mjs 的 `className: className`)。
          // 這裡只放層級、不放任何落點:不傳 offset / mobileOffset / style,落點一律 sonner 預設(toast.spec.md「落點」)。
          className="!z-[60]"
          containerAriaLabel={containerAriaLabel}
          toastOptions={{ unstyled: true, className: 'w-[360px] font-sans [&_:is([data-content],[data-title])]:contents' }}
          {...props}
        />
        <ToastLiveRegions />
      </>
    )
  },
)
Toaster.displayName = 'Toaster'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const toastMeta = {
  component: 'Toast',
  family: 2, // Family 2(List item layout)— 透過 Notice 繼承,對齊 toast.spec.md frontmatter L3 + L39
  variants: {
    neutral: { when: '預設 · 無圖示;一般操作回饋 / 通知(已複製 / 偏好已儲存)' },
    info: { when: '資訊性提示(新版本 / 同步完成)' },
    success: { when: '選用:要用綠勾強調完成時傳(已寄送 / 付款完成 / 已儲存)' },
    warning: { when: '可恢復警告(未儲存 / 連線不穩)' },
    error: { when: '錯誤(匯入失敗 / 權限不足);action prop 可加重試' },
  },
  sizes: {},
  // 2026-07-04 audit 對齊:Toast 無 disabled state(spec 邊界案例明文;對齊 noticeMeta ['default'] 已修 pattern)
  states: ['default'],
  tokens: {
    bg: ['bg-error', 'bg-info', 'bg-surface-raised', 'bg-warning'],
    fg: ['text-foreground'],
    ring: [],
  },
} as const

export { Toaster }
