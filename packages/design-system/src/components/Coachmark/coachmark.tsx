import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverSurface,
  PopoverBody,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from '@/design-system/components/Popover/popover'
import { Button } from '@/design-system/components/Button/button'
import { AspectRatio } from '@/design-system/components/AspectRatio/aspect-ratio'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import {
  OVERLAY_COLLISION_PADDING, OVERLAY_PREFERRED_PLACEMENT, OVERLAY_SIDE_OFFSET,
  VIEWPORT_CORNER_NARROW_QUERY,
  VIEWPORT_CORNER_OFFSET,
  viewportCornerAvailableHeight,
} from '@/design-system/tokens/elevation/overlay-geometry'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useOncePer } from '@/design-system/hooks/use-once-per'
import { isOutOfSight } from '@/design-system/lib/overlay-anchor-visibility'
import { useOverlayAnchorRegistry } from '@/design-system/lib/overlay-density'
import { useEscapeRegion } from '@/design-system/lib/overlay-escape'
import { isFocusLost, returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { viewportOf } from '@/design-system/lib/overlay-placement'
import { useI18n, resolveI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { formatCount } from '@/design-system/lib/format-count'

/**
 * Coachmark — 功能介紹 / onboarding tour 的浮層卡片
 *
 *
 * 本元件 = **Popover 的 composition pattern**,consume 相同 overlay-surface SSOT:
 *   - Header(可選,多步驟建議傳 `kind="tips" | "new-features" | 自訂 title`,
 *     single-step 預設無 header 避免視覺過重)
 *   - Media 區(圖 / 截圖 / illustration,full-width 邊緣對齊,由 AspectRatio 管比例)
 *   - Body(SurfaceBody padding):title + description 左對齊
 *   - Footer(SurfaceFooter):step 計數左 / actions 右
 *
 * ── 單 vs 多步驟 canonical(世界級行為規則) ──
 *   1. **Single step**(無 `onPrev` 且 `isLastStep`):CTA 文字 = `doneLabel ?? '知道了'`
 *      (不用「下一步」因為沒有下一步)
 *   2. **Multi step 第一步**(無 `onPrev`,有 `onNext`):CTA =「下一步」,「略過」顯示
 *   3. **Multi step 中間 / 最後步**(有 `onPrev`):**「略過」不顯示**(使用者已投入進度,
 *      再給略過會讓「放棄」入口與「回上一步」衝突)。
 *      CTA = `isLastStep ? '完成' : '下一步'`
 *   (預設文案照 DS 的語言 SSOT = 中文(lib/i18n/README.md「Fallback chain」3);consumer 經 `labels` 覆寫 —— 同 FileViewer `labels` 先例。
 *    2026-10-20 前是寫死的英文 Previous / Skip / Next / Done / `N of M`,連覆寫的 prop 都沒有(獨立驗證 OV-10)。)
 *   4. **抑制 CTA 自動 focus,焦點落在 content 容器** — `onOpenAutoFocus` preventDefault
 *      後 focus content 容器本身(非第一個 CTA),避免使用者還在讀 body 時按 Enter 誤推進;
 *      按 Tab 才移到 content 內按鈕:**單步無 header** 時第一個 tabbable 即推進 CTA;**有 header
 *      (kind / headerTitle 會渲 PopoverHeader 右上 Close X)或多步** 時 DOM 順序上 Close X /
 *      上一步 / 略過 在推進 CTA 之前,需多按幾下 Tab(內容區捲得動時,Close X 之後先到內容區)。焦點不可停在 trigger:non-modal Popover 下
 *      焦點在 DismissableLayer 外按 Tab 會觸發 focus-outside dismiss 誤關閉
 *      (2026-07-05 D4;對齊 dialog.tsx handleOpenAutoFocus `?? content` fallback,見 spec「A11y 預設」)。
 *
 * ── 高度隨內容,超過可用高度時內容區捲動(2026-11-22 user 拍板「丙」;spec「高度與捲動」)──
 *   外殼沿用 PopoverContent 的可用高度上限(popover.tsx#PopoverContent;公式住 tokens/elevation/overlay-geometry.ts capHeight);
 *   Header / Footer 不縮、永遠看得到,中間「內容區」= Media + Body 一起包 ScrollArea(overlay-surface.spec.md
 *   「Body overflow canonical」的 Coachmark 那一條:兩塊要一起捲,所以包 ScrollArea)。放得下時內容區高度 = 內容,畫面跟以前一樣;
 *   放不下才捲。內容區真的捲得動時才進 Tab 順序(tabIndex 0,ScrollArea 自帶 inset 焦點框,可用方向鍵 / PageDown 捲);
 *   放得下時不加這一站(overlay-surface.spec.md「Focus ownership」:短內容不是捲動區,不製造多餘 tab stop)——
 *   2026-12-01 起這是 ScrollArea 自己的預設(BL-042,判定住 scroll-area.tsx useViewportOverflows),這裡不另量。
 *
 * ── 為什麼 Body+Footer 消費 overlay-surface ──
 * 避免 padding token 漂移:Dialog / Popover / Coachmark 三者共用同一套 Header/Body/Footer
 * padding(px-loose / py-tight),改 Dialog 就三邊自動跟進。
 *
 * ── 不指定錨點 = 固定在畫面右下角(2026-12-01 user 定案,BL-120;spec「固定在畫面右下角(不指定錨點)」)──
 *   不傳 `children` 時卡片固定在視窗右下角,**卡片本身(外殼 / 標題列 / 內容區 / 頁腳 / 按鈕 / × 規則)與錨定時是同一份 JSX**(下方 `card`),
 *   只換外層:錨定 = PopoverTrigger + PopoverContent;角落 = PopoverSurface(同一份 Popover 外殼 class,不經 Radix 的定位、關閉層、焦點鎖)。
 *   1. 位置:離視窗右、下 = Toast 同一套(sonner 預設 24px;視窗寬 600px 以下 16px —— tokens/elevation/overlay-geometry.ts VIEWPORT_CORNER_OFFSET);
 *      寬照舊,視窗比卡片還窄時夾在「視窗寬 − 左右各一份距離」裡(自然縮小)。
 *   2. 鍵盤:⌥T / Alt+T(= Toast 的熱鍵)從頁面跳進卡片;焦點已在卡片裡時這一下照舊交給 Toast(sonner 跳進通知清單)。
 *   3. Esc:只有焦點在卡片裡才關(lib/overlay-escape.ts useEscapeRegion);開啟不搶焦點;讀屏 polite 播報卡片名稱與熱鍵。
 *   層級不變(經 Popover 外殼的 z-50):Toast(「z-[60]」)出現時暫時蓋在卡片上,不避讓(toast.spec.md「落點」〔UD-H31〕)。
 */

interface CoachmarkStep {
  current: number
  total: number
}

/**
 * 卡片文案(全部可覆寫;Partial 傳入,逐鍵:`labels` → I18nProvider `coachmark.<鍵>` → DS 預設 —— 同 FileViewer `labels`)。
 * 單步驟完成鍵另由 `doneLabel` 決定(既有 prop;I18nProvider `coachmark.doneLabel`)。
 */
export interface CoachmarkLabels {
  /** 回上一步(多步驟第 2 步起) */
  previous: string
  /** 略過整段導覽(多步驟第一步) */
  skip: string
  /** 推進到下一步 */
  next: string
  /** 多步驟最後一步的完成鍵 */
  finish: string
  /** 步驟計數(footer 左側) */
  step: (current: number, total: number) => string
  /** `kind="tips"` 的標題列文字 */
  kindTips: string
  /** `kind="new-features"` 的標題列文字 */
  kindNewFeatures: string
  /** 卡片沒有標題列也沒有主標題時的讀屏名稱 */
  ariaLabel: string
}

// DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` / I18nProvider `coachmark.*` 覆寫。
// 步驟計數沿用 Steps 的同一句話(steps.tsx 讀屏文字「第 N 步，共 M 步」),全 DS 一種說法。
const DEFAULT_LABELS: CoachmarkLabels = {
  previous: '上一步',
  skip: '略過',
  next: '下一步',
  finish: '完成',
  step: (current, total) => `第 ${formatCount(current)} 步，共 ${formatCount(total)} 步`,
  kindTips: '使用技巧',
  kindNewFeatures: '新功能介紹',
  ariaLabel: '提示',
}

export interface CoachmarkProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** 控制顯示(controlled mode)*/
  open?: boolean
  /** 預設打開(uncontrolled initial state)— 2026-05-15 audit Dim 26 V1 fix per user verbatim「A:1」approval */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * 錨點(選填,2026-12-01 起)。傳了 = 卡片錨定在這個元素旁(觸發點);**不傳 = 卡片固定在畫面右下角**
   * (離視窗右、下與 Toast 同一套距離;spec「固定在畫面右下角(不指定錨點)」)。卡片長相兩種一樣。
   * 傳的話**必為單一 React element**(內部走 `<PopoverTrigger asChild>` =
   * Radix Slot 契約;傳 string / fragment / 多元素會 `React.Children.only` runtime 炸,
   * 見 CLAUDE.md 失敗記憶索引「asChild + Slot」條)。與 Popover / Tooltip / HoverCard
   * 同一錨點契約;型別收緊為 ReactElement 讓契約在 compile 期顯現。
   * 不傳時沒有觸發點可以打開它:進頁面就要出現傳 `defaultOpen`,或用受控 `open`。
   */
  children?: React.ReactElement
  /** 頂部 media 區(圖片 / illustration / video 等);不傳則無 media */
  image?: React.ReactNode
  /**
   * Media 區域的長寬比(ratio = 寬 / 高)。預設 `16/9`(onboarding feature tour
   * 世界級 convention — Intercom / Pendo / Shepherd.js)。其他常用:`4/3` 產品截圖 /
   * `1/1` 方圖 / `3/4` 直式 portrait。消費獨立的 `AspectRatio` primitive 元件。
   */
  mediaRatio?: number
  /**
   * 頂部 header 類型(多步驟 tour 建議傳)。
   * - `'tips'` → header title = "使用技巧"
   * - `'new-features'` → header title = "新功能介紹"
   * - `ReactNode` → 自訂 title(string / JSX)
   * - undefined → 無 header(單步驟常用)
   */
  kind?: 'tips' | 'new-features' | React.ReactNode
  /** 標題(bold) */
  title?: React.ReactNode
  /** 說明文字(normal weight,多行 OK) */
  description?: React.ReactNode
  /** 步驟計數(預設顯示「第 2 步，共 3 步」);若需多步導覽 consumer 自行管理 current */
  step?: CoachmarkStep
  /** 略過鍵 callback;不傳則不顯示略過鍵。多步驟中間 / 最後步自動隱藏(有 onPrev 時) */
  onSkip?: () => void
  /** 推進鍵(下一步 / 完成)callback;不傳則不顯示 */
  onNext?: () => void
  /** 上一步 callback(多步 tour 第 2+ 步顯示);不傳則不顯示 */
  onPrev?: () => void
  /**
   * 最後一步 flag。影響 primary CTA 文字:
   * - single step(無 onPrev 且 isLastStep):CTA = `doneLabel ?? '知道了'`
   * - multi-step 最後步(有 onPrev 且 isLastStep):CTA = `labels.finish`(預設「完成」)
   * - 其他:CTA = `labels.next`(預設「下一步」)
   */
  isLastStep?: boolean
  /** 自訂單步驟完成 CTA 文字(沒傳 → I18nProvider `coachmark.doneLabel` → `'知道了'`)。僅 single-step 使用 */
  doneLabel?: string
  /** 卡片文案覆寫(上一步 / 略過 / 下一步 / 完成 / 步驟計數 / kind 標題 / 後備讀屏名稱);Partial,逐鍵 → I18nProvider → DS 預設 */
  labels?: Partial<CoachmarkLabels>
  /** 浮層定位(對齊 Popover props);只在有錨點(`children`)時作用 */
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  /** 外殼寬度(預設 w-80 = 320px,比一般 Popover 寬,因要放 media + 文字) */
  className?: string
}

// ── 固定在畫面右下角(不指定錨點;spec「固定在畫面右下角(不指定錨點)」)────────────────────────────

/**
 * 跳進右下角那一區的熱鍵 = Toast 的熱鍵:sonner 2.0.8 `<Toaster hotkey>` 的預設 `['altKey', 'KeyT']`
 * (https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/index.tsx#L609;
 * DS 的 `<Toaster>` 不傳 hotkey;toast.spec.md「A11y 預設」⌥T)。判定式照抄 sonner 的
 * `hotkey.every((key) => event[key] || event.code === key)`
 * (同檔 https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/index.tsx#L751-L768)。
 * 閘 scripts/gates/browser/coachmark-corner-invariant.mjs 讀 node_modules 裡 sonner 的建置比對這個預設值。
 */
const CORNER_HOTKEY = ['altKey', 'KeyT'] as const
const isCornerHotkey = (event: KeyboardEvent) =>
  CORNER_HOTKEY.every((key) => Boolean((event as unknown as Record<string, unknown>)[key]) || event.code === key) // 2026-12-01(BL-120):KeyboardEvent 沒有字串索引型別,照熱鍵表的鍵名讀修飾鍵布林值(只讀不寫)
/** 讀屏念的熱鍵寫法 = sonner 地標名稱接在後面的那一段(「通知 alt+T」;toast.spec.md「通知清單的名稱」),同一條式子 */
const CORNER_HOTKEY_LABEL = CORNER_HOTKEY.join('+').replace(/Key/g, '').replace(/Digit/g, '')

/**
 * 播報區掛上後等多久才寫字:區域與字同時出現時讀屏不播(播報區要先進讀屏的樹)。React Aria 的 announcer 建好區域後等 100ms 才寫,
 * 原始碼註解「found most times less than 100ms were not consistent when announcing with Safari」
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/live-announcer/LiveAnnouncer.tsx#L32-L50)。
 */
const CORNER_ANNOUNCE_DELAY_MS = 100

const subscribeNarrowViewport = (onChange: () => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(VIEWPORT_CORNER_NARROW_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const isNarrowViewport = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(VIEWPORT_CORNER_NARROW_QUERY).matches

/** 角落卡離視窗右、下的距離(px):Toast 同一套,跟著視窗寬切換(sonner 是 CSS media query;這裡用同一個 query 字串的 matchMedia) */
function useViewportCornerOffset(): number {
  const narrow = React.useSyncExternalStore(subscribeNarrowViewport, isNarrowViewport, () => false)
  return narrow ? VIEWPORT_CORNER_OFFSET.narrow : VIEWPORT_CORNER_OFFSET.wide
}

/** 卡片的名稱(播報用):標題列文字 + 主標題(畫出來的字,ReactNode 也拿得到);都沒有 = 讀屏名稱的後備「提示」 */
function cornerCardName(surface: HTMLElement): string {
  const parts = [...surface.querySelectorAll('h2, h3')].map((el) => el.textContent?.trim() ?? '').filter(Boolean)
  return parts.length ? parts.join(':') : (surface.getAttribute('aria-label') ?? '')
}

/**
 * 打開時目標不在畫面上 → 先把它捲進來(spec「目標在畫面外」)。不捲的話卡片跟著看不到的目標藏起來、收不到焦點,畫面上什麼都沒有。
 * 要排在卡片判斷「藏不藏」之前(內容根元素掛上 ref 的那一刻),所以是卡片裡面的一個子元件:React 先跑子元件的 layout effect,才掛外層的 ref。
 * 一次到位(`instant`,不吃產品的 `scroll-behavior: smooth`):慢慢捲的那段時間卡片還藏著,焦點一樣收不到。
 */
function RevealAnchor({ side, id }: { side: NonNullable<CoachmarkProps['side']>; id?: string }) {
  const trigger = useOverlayAnchorRegistry('popover')?.trigger
  const sideRef = React.useRef(side), cardId = React.useRef(id) // 只看打開那一刻:開著時使用者自己捲走不追
  const isNewCard = useOncePer()
  useLayoutEffect(() => {
    const anchor = trigger?.current
    // 沒有版面(display: none)捲了也沒用
    if (!anchor?.getClientRects().length || !isNewCard(trigger) || !isOutOfSight(anchor, OVERLAY_COLLISION_PADDING)) return
    anchor.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    const card = anchor.ownerDocument.getElementById(cardId.current ?? anchor.getAttribute('aria-controls') ?? '') // 產品給卡片自己的 id 時,目標的 aria-controls 對不上
    if (!card || (sideRef.current !== 'top' && sideRef.current !== 'bottom')) return
    // 置中後卡片在上下都放不下 → 由裝得下「目標加卡片」的那一層多捲剛好缺的量。矮的捲動區不替卡片讓位:卡片畫在它外面,讓了目標會跑到黏住的表頭底下
    const need = card.offsetHeight + OVERLAY_SIDE_OFFSET + OVERLAY_COLLISION_PADDING
    for (let el = anchor.parentElement; el; el = el.parentElement) {
      const { top, bottom, height } = anchor.getBoundingClientRect()
      const above = need - top, below = need - (viewportOf(anchor).height - bottom)
      if (above <= 0 || below <= 0) return
      if (el.clientHeight >= height + need) el.scrollBy({ top: sideRef.current === 'top' ? -above : below, behavior: 'instant' })
    }
  }, [trigger, isNewCard])
  return null
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const Coachmark = React.forwardRef<HTMLDivElement, CoachmarkProps>(
  (
    {
      open,
      defaultOpen,
      onOpenChange,
      children,
      image,
      mediaRatio = 16 / 9,
      kind,
      title,
      description,
      step,
      onSkip,
      onNext,
      onPrev,
      isLastStep = false,
      doneLabel: doneLabelProp,
      labels: labelsOverride,
      side = OVERLAY_PREFERRED_PLACEMENT.popover.side,
      align = OVERLAY_PREFERRED_PLACEMENT.popover.align,
      sideOffset = OVERLAY_SIDE_OFFSET,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    // 單/多步驟行為推導
    const isSingleStep = isLastStep && !onPrev
    // canonical(spec.md「CTA 語義表」):有 onPrev → 不顯示略過鍵;**單步驟也不顯示略過鍵**
    // (單步「skip」與「知道了」語義重複 = 同一個關閉動作,雙關閉鍵造成困惑)
    const showSkip = Boolean(onSkip) && !onPrev && !isSingleStep
    // 文案逐鍵:labels prop → I18nProvider `coachmark.<鍵>` → DEFAULT_LABELS;doneLabel 同一條路(既有個別 prop)
    const { t } = useI18n()
    const labels = resolveI18nLabels(t, 'coachmark', DEFAULT_LABELS, labelsOverride)
    const doneLabel = doneLabelProp ?? t('coachmark', 'doneLabel', '知道了')
    const nextLabel = isSingleStep ? doneLabel : isLastStep ? labels.finish : labels.next

    const hasFooterContent = Boolean(step || showSkip || onNext || onPrev)
    const stepText = step ? labels.step(step.current, step.total) : null

    // Header title 解析(kind 預設兩種的標題 = labels.kindTips / kindNewFeatures;自訂 ReactNode 照傳)
    const headerTitle =
      kind === 'tips' ? labels.kindTips : kind === 'new-features' ? labels.kindNewFeatures : kind

    // 2026-05-31 #6 / 2026-07-05 改消費 Popover 自動接線:PopoverContent(role=dialog)accessible name 三層 —
    // 1. headerTitle → <PopoverTitle> 掛載時由 popover.tsx PopoverTitleContext 自動接 aria-labelledby(免手動)
    // 2. 無 header 但有 body 主 title(<h3> 非 PopoverTitle,自動接線接不到)→ 仍手動接 aria-labelledby
    // 3. 皆無 → aria-label fallback
    const bodyTitleId = React.useId()
    const bodyTitleLabelledBy = !headerTitle && title ? bodyTitleId : undefined

    // 內容區(Media + Body)— 見檔頭「高度隨內容,超過可用高度時內容區捲動」
    const hasContentRegion = Boolean(image || title || description)

    // ── 不指定錨點 = 固定在畫面右下角(檔頭「不指定錨點」)──
    // 沒有觸發點,開關狀態自己記(受控 `open` / 非受控 `defaultOpen` 同錨定時的語意),卡片的 data-state、熱鍵、播報、焦點歸還都讀它
    const isCorner = children == null
    const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
    const cornerOpen = open ?? uncontrolledOpen
    const setCornerOpen = React.useCallback(
      (next: boolean) => {
        if (open === undefined) setUncontrolledOpen(next)
        onOpenChange?.(next)
      },
      [open, onOpenChange],
    )
    const cornerOffset = useViewportCornerOffset()
    const surfaceRef = React.useRef<HTMLDivElement | null>(null)
    const setSurface = useComposedRefs<HTMLDivElement>(surfaceRef, ref)
    /** 焦點進卡片之前在哪(熱鍵 / Tab 進來時記;同 sonner 通知清單的 lastFocusedElementRef):關閉時還給它 */
    const openerRef = React.useRef<HTMLElement | null>(null)

    // ③ Esc:只有焦點在卡片裡才關(全 DS 唯一的「這一下 Esc 關不關」判定點;IME 組字中不關、卡片裡的控件還有一層先給控件)。
    // 不用 Radix 的關閉層:它在 document 捕獲階段收 Esc、只看是不是最上層、不看焦點 —— 會搶走 Dialog 的 Esc,也會在頁面裡按 Esc 時被關掉
    useEscapeRegion(surfaceRef, { onEscapeClose: isCorner && cornerOpen ? () => setCornerOpen(false) : undefined })

    // ② ⌥T / Alt+T 從頁面跳進卡片(落點 = 卡片容器,同錨定時開啟的落點:Tab 才到按鈕,Enter 不會誤推進)
    React.useEffect(() => {
      if (!isCorner || !cornerOpen) return
      const onKeyDown = (event: KeyboardEvent) => {
        if (!isCornerHotkey(event)) return
        const surface = surfaceRef.current
        if (!surface?.isConnected) return
        // 焦點已在卡片裡:這一下照舊交給 Toast(sonner 跳進通知清單;沒有 Toast 時什麼都不做)
        if (surface.contains(surface.ownerDocument.activeElement)) return
        // 攔在 window 捕獲階段、不往下傳:sonner 的熱鍵掛在 document,收到同一下會先把焦點搶進通知清單,
        // 清單失焦時又把焦點還回原處(sonner 清單的 onBlur)—— 卡片就拿不到焦點
        event.stopPropagation()
        event.preventDefault()
        surface.focus({ preventScroll: true })
      }
      window.addEventListener('keydown', onKeyDown, { capture: true })
      return () => window.removeEventListener('keydown', onKeyDown, { capture: true })
    }, [isCorner, cornerOpen])

    // 關閉的那一刻把焦點還給進卡片之前的地方(keyboard-model-canonical.md「關了之後焦點去哪」;不等收起動畫)。
    // 判斷交給全 DS 唯一一支 returnFocusToOpener(焦點已被別處接走不搶、指標按在外面收起不搶);
    // 它讀 `event.currentTarget` = 正在關的浮層,所以照 Radix FocusScope 卸載還焦點的做法在卡片上派一個可取消的事件
    const wasCornerOpen = React.useRef(cornerOpen)
    useLayoutEffect(() => {
      const was = wasCornerOpen.current
      wasCornerOpen.current = cornerOpen
      const surface = surfaceRef.current
      if (!isCorner || !was || cornerOpen || !surface) return
      const event = new CustomEvent('coachmark.autoFocusOnClose', { cancelable: true })
      surface.addEventListener(event.type, (e) => returnFocusToOpener(e, openerRef.current, { noTrigger: true }), { once: true })
      surface.dispatchEvent(event)
      openerRef.current = null
    }, [isCorner, cornerOpen])

    // 讀屏 polite 播報:區域一直掛著、只換裡面的字(同 Field 字數 / SelectMenu 移除播報);卡片出現後等一下才寫(見 CORNER_ANNOUNCE_DELAY_MS)
    const [announcement, setAnnouncement] = React.useState('')
    React.useEffect(() => {
      if (!isCorner || !cornerOpen) {
        setAnnouncement('')
        return
      }
      const timer = window.setTimeout(() => {
        const surface = surfaceRef.current
        if (surface) setAnnouncement(`${cornerCardName(surface)} ${CORNER_HOTKEY_LABEL}`.trim())
      }, CORNER_ANNOUNCE_DELAY_MS)
      return () => window.clearTimeout(timer)
    }, [isCorner, cornerOpen])

    // 按「上一步」回到第一步,那顆鈕跟著不見 → 焦點交給卡片本身(同打開時的落點),不掉到 body(keyboard-model-canonical.md「焦點不可因 DOM unmount 掉到 body」)
    const wentBackOn = React.useRef<HTMLElement | null>(null)
    const hasPrev = Boolean(onPrev)
    useLayoutEffect(() => {
      const surface = wentBackOn.current
      wentBackOn.current = null
      if (!hasPrev && surface && isFocusLost(document.activeElement, null)) surface.focus({ preventScroll: true })
    }, [hasPrev])

    // 卡片本身:錨定與角落是同一份(檔頭「不指定錨點」—— 只換外層,長相、內容、按鈕、× 規則不分兩套)
    const card = (
      <>
        {headerTitle && (
          // Header title 走 `<PopoverTitle>` 共用 Popover typography canonical(text-body font-medium)。
          // **不 hideClose** — 對齊 Popover / Dialog / 所有 overlay 家族 canonical:header 必有 dismiss X
          // (user 可隨時關閉,跟略過 / 完成是不同入口,canonical 重複不冗)
          <PopoverHeader>
            <PopoverTitle>{headerTitle}</PopoverTitle>
          </PopoverHeader>
        )}

        {hasContentRegion && (
          // 內容區:Media + Body 一起捲(Header / Footer 是 shrink-0,永遠在外殼裡看得到)。
          // flex-1 min-h-0 = 外殼被可用高度壓矮時只縮這一區(overlay-surface.spec.md「Viewport-aware scroll chain invariant」);
          // fillX = 垂直捲動場景把 Radix viewport 內層的 display:table 中和成 block(同 DialogBody)。
          // 捲得動才是 Tab 停點 = ScrollArea 預設(BL-042),不傳 viewportTabIndex。
          <ScrollArea
            fillX
            data-coachmark-content=""
            className="flex-1 min-h-0"
          >
            {image && (
              <AspectRatio ratio={mediaRatio} className="w-full overflow-hidden bg-muted">
                {image}
              </AspectRatio>
            )}

            {(title || description) && (
              // 對齊 Dialog / Popover canonical:body 左對齊(不中置)
              // Why: Coachmark 雖是 onboarding / feature discovery,但文字可讀性 > 視覺焦點;
              // 中文 / 長句中置會「每行起點不同」造成閱讀鋸齒,左對齊最穩。
              <PopoverBody className="flex flex-col">
                {title && (
                  <h3 id={!headerTitle ? bodyTitleId : undefined} className="text-body-lg font-medium text-foreground break-words">{title}</h3>
                )}
                {description && (
                  // title(body-lg 16)+ desc(body 14)→ reading-lg token(label tier 決定)
                  // 對齊 Dialog / Sheet canonical;移除原 gap-1(4px)drift
                  <p className="mt-[var(--item-gap-label-desc-reading-lg)] text-body text-fg-secondary break-words">{description}</p>
                )}
              </PopoverBody>
            )}
          </ScrollArea>
        )}

        {hasFooterContent && (
          // 專屬 Coachmark canonical:footer 無上方分隔線(media + body + footer 視覺一氣呵成,
          // 不像 Dialog 需要 header/footer 分隔強化結構)。override SurfaceFooter default border-t
          <PopoverFooter className="!border-t-0">
            {stepText && (
              // step 文字走 text-body 跟 body content 字體一致;mr-auto = 自己靠左、按鈕留在右邊(按鈕換到下一行時也是)
              <span className="mr-auto text-body text-fg-secondary tabular-nums">
                {stepText}
              </span>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {onPrev && (
                <Button variant="tertiary" size="sm" onClick={(e) => { wentBackOn.current = e.currentTarget.closest('[role="dialog"]'); onPrev() }}>
                  {labels.previous}
                </Button>
              )}
              {showSkip && (
                <Button variant="tertiary" size="sm" onClick={onSkip}>
                  {labels.skip}
                </Button>
              )}
              {onNext && (
                <Button variant="primary" size="sm" onClick={onNext}>
                  {nextLabel}
                </Button>
              )}
            </div>
          </PopoverFooter>
        )}
      </>
    )

    if (isCorner) {
      const { style, onFocus, ...surfaceProps } = props
      return (
        <>
          <Popover open={cornerOpen} onOpenChange={setCornerOpen}>
            <PopoverSurface
              ref={setSurface}
              open={cornerOpen}
              // ① 固定在視窗右下角,離右、下 = Toast 同一套(tokens/elevation/overlay-geometry.ts VIEWPORT_CORNER_OFFSET);
              // 高度上限 = 視窗高扣上下距離(同「高度與捲動」:超過時內容區捲)
              availableHeight={viewportCornerAvailableHeight(cornerOffset)}
              data-coachmark-corner=""
              className={cn('w-80 p-0 overflow-hidden', className)}
              aria-labelledby={bodyTitleLabelledBy}
              aria-label={headerTitle || title ? undefined : labels.ariaLabel}
              id={id}
              {...surfaceProps}
              onFocus={(e) => {
                // 從卡片外面進來(熱鍵 / Tab / 點):記下從哪裡來,關閉時還給它
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  openerRef.current = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null
                }
                onFocus?.(e)
              }}
              style={{
                position: 'fixed',
                right: cornerOffset,
                bottom: cornerOffset,
                // 寬照舊(className 的 w-80);視窗比卡片還窄時夾在「視窗寬 − 左右各一份距離」裡(自然縮小,同 Toast 窄視窗左右各留一份距離)
                maxWidth: `calc(100% - ${cornerOffset * 2}px)`,
                ...style,
              }}
            >
              {card}
            </PopoverSurface>
          </Popover>
          <span role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-coachmark-announcer="">
            {announcement}
          </span>
        </>
      )
    }

    return (
      <Popover open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>{children}</PopoverTrigger>
        <PopoverContent
          ref={ref}
          side={side}
          align={align}
          sideOffset={sideOffset}
          className={cn('w-80 p-0 overflow-hidden', className)}
          // 禁止 Radix 開啟時自動 focus 第一個 focusable(預設會 focus 上一步 / 略過 / 下一步),
          // Coachmark 的 CTA 不該被 auto-focus 偷觸發(user 可能還在讀 body,按 Enter 就推進)。
          // 2026-07-05 D4:preventDefault 後必 focus content 容器本身(FocusScope 容器自帶 tabIndex=-1)——
          // 焦點若停在 trigger(DismissableLayer 外),non-modal Popover 按 Tab 即觸發 focus-outside
          // dismiss 直接關閉,CTA 鍵盤永遠到不了;focus 容器後 Tab 第一下即達第一個 CTA,Enter 按在
          // 容器上無動作(原「不誤推進」意圖保留;對齊 dialog.tsx handleOpenAutoFocus `?? content` fallback)。
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus({ preventScroll: true })
          }}
          aria-labelledby={bodyTitleLabelledBy}
          aria-label={headerTitle || title ? undefined : labels.ariaLabel}
          {...(id !== undefined && { id })} // 沒傳就留 Radix 自己的 id:傳 undefined 會蓋掉它,目標的 aria-controls 就指不到卡片
          {...props}
        >
          <RevealAnchor side={side} id={id} />
          {card}
        </PopoverContent>
      </Popover>
    )
  },
)
Coachmark.displayName = 'Coachmark'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const coachmarkMeta = {
  component: 'Coachmark',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default'], // 純 Popover composition — 無自有 hover / active / disabled 視覺(spec「邊界狀態」)
  tokens: {
    bg: ['bg-muted'],
    fg: ['text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export { Coachmark }
