import * as React from 'react'
import { useCompositeFieldBlur, useOwnTreeEvents, fieldOpenProps } from '@/design-system/lib/composite-field-focus'
import { Clock } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRowFloor } from '@/design-system/lib/row-floor'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import {
  readonlyTabStopProps, readonlyFieldAria,
  fieldWrapperStyles,
  fieldWidthVariant,
  fieldWidthStyle,
  bareInputStyles,
  fieldDisplayTextClass,
} from '@/design-system/components/Field/field-wrapper'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { FieldClearButton } from '@/design-system/components/Field/field-clear-button'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ValueTip, relayTip, type TipHandlers } from '@/design-system/components/Field/field-value-tip'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { FieldMenuAlignScope } from '@/design-system/lib/overlay-placement'
import { OVERLAY_PREFERRED_PLACEMENT } from '@/design-system/tokens/elevation/overlay-geometry'
import { useFieldContext, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { Button } from '@/design-system/components/Button/button'
import { SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { NowButton } from '@/design-system/components/TimePicker/now-button'
import {
  TimeColumns,
  isoToTimeParts,
  isTimeDisabled,
  nowTimeParts,
  timePartsToString,
  toEnabledTime,
  withEmptySlotsDisabled,
  type TimeParts,
  type TimeStep,
  type TimeColumnsDisabled,
} from '@/design-system/components/TimePicker/time-columns'
import { useLatePick } from '@/design-system/components/TimePicker/use-late-pick'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { DEFAULT_DATE_LOCALE } from '@/design-system/lib/date-locale'
import { FIELD_TRIGGER_OWN_CLICK, pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
// 顯示的預設時間寫法(12 / 24 跟語系)與 DatePicker / Calendar 同一份(DATE-TIME(定)2026-11-26;time-picker.spec.md「顯示格式化」);
// 面板的 12 / 24 小時與空白提示字也從同一份推(TIME-12H-PANEL(定)2026-11-26)
import { resolveTimeFormatOptions, resolveTimePanelFormat, timePlaceholder } from '@/design-system/components/DatePicker/range-format'

/**
 * TimePicker — 單一時間(時/分/秒)輸入與顯示元件
 *
 * ── 定位(同 DatePicker 家族)──
 * Value 以 ISO time string 儲存("HH:mm" 或 "HH:mm:ss"),local-time 語義(不帶時區)。
 * Edit 用本 DS 自建 time column panel + Popover 呈現,視覺與 DatePicker 一致。
 * Display 用 Intl.DateTimeFormat 格式化(跨 locale / 12h-24h 統一經過此 API)。
 *
 * ── Layout Family ──
 * CLAUDE.md 4-Family Model Family 4(Field control layout)消費者。結構繼承
 * `fieldWrapperStyles + [<editable>] [endIcon=Clock]`,視覺對齊 DatePicker(同
 * 「點擊觸發浮層」role:indicator 在 suffix slot)。
 *
 * ── 實作基礎 ──
 * Trigger:`<div role="combobox">` + `fieldWrapperStyles`(視覺仍是 Input wrapper,改為可點擊觸發浮層;
 *   2026-04-25 由 `<button>` 改 div 避 nested-interactive,對齊 Select / Combobox,鍵盤靠顯式 onKeyDown)
 * Popup:`Popover`(消費 overlay-surface pattern)
 * Panel 主體:自建 column picker(時 / 分 / 秒 / 上下午 2–4 欄 scrollable list,欄數見 `./time-columns.tsx`),不引入第三方 time library
 *
 * ── 共用規則 ──
 * Mode / size / disabled / error 等詳見 `../Field/field-controls.spec.md`。
 *
 * ── 消費的 SSOT ──
 * - 時間顯示的預設寫法: `../DatePicker/range-format.ts` `resolveTimeFormatOptions`(12 / 24 跟語系,DATE-TIME(定)2026-11-26;
 *   time-picker.spec.md「顯示格式化」)
 * - 面板的 12 / 24 小時(上下午欄、時欄 12 / 01…11)與空白提示字: `../DatePicker/range-format.ts` `resolveTimePanelFormat` / `timePlaceholder`
 *   (TIME-12H-PANEL(定)2026-11-26;判斷與欄位裡的字同一份,本檔不寫 12 / 24 的字面)
 * - 預設語系: `../../lib/date-locale.ts` `DEFAULT_DATE_LOCALE`
 * - 欄位外框 / 尺寸 / 圖示: `../Field/field-wrapper.tsx`、`../../tokens/uiSize/icon-size.ts`;面板: `./time-columns.tsx` + `../../patterns/overlay-surface`
 */

// ── Time ISO <-> parts conversion ───────────────────────────────────────────
// Value 用 ISO time string(HH:mm 或 HH:mm:ss),local-time 語義(不帶時區/日期)。
// 跟 DatePicker 的 ISO date string 策略一致。
// `isoToTimeParts` / `timePartsToString` 改 import from time-columns(M17 SSOT)。

// ── Display formatting ──────────────────────────────────────────────────────

export interface TimeFormatOptions {
  /**
   * Intl.DateTimeFormat options(預設 { hour: 'numeric', minute: '2-digit' },`showSeconds` 時再加兩位數秒 —— 12 / 24 小時跟語系:
   * zh-TW「下午2:30」、en-US「2:30 PM」、en-GB「14:30」)。要固定 24 小時就傳寫了時間欄位的選項(例 `{ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }`)。
   */
  formatOptions?: Intl.DateTimeFormatOptions
  /** locale(預設 'zh-TW' = DS 日期元件共用的 `DEFAULT_DATE_LOCALE`;沒傳 formatOptions 時也決定 12 / 24 小時) */
  locale?: string
}

// 2026-07-06 D3 perf:Intl.DateTimeFormat 是標準庫最貴 constructor 之一(locale data
// resolution)。formatTime 無 cheap path,view/readonly/edit 每 render 必建;DataTable time 欄
// 轉發 config 時每 cell × 每次表格 re-render 重建。module-level cache 重用實例(DateTimeFormat
// 無狀態可安全重用),key = locale|JSON.stringify(options)。行為 Δ=0。
const dtfCache = new Map<string, Intl.DateTimeFormat>()
function getDateTimeFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + '|' + JSON.stringify(options)
  let fmt = dtfCache.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options)
    dtfCache.set(key, fmt)
  }
  return fmt
}

/**
 * 顯示用的時間文字。沒傳 `formatOptions` = 預設時間寫法(range-format.ts `resolveTimeFormatOptions`:12 / 24 跟語系,有秒才寫秒)——
 * DATE-TIME(定)2026-11-26「時間跟語系(12 / 24)」;改前預設寫死 24 小時、而且 `showSeconds` 也不寫秒(與本檔 `showSeconds` 註解的
 * 「true → HH:mm:ss」不符)。
 */
function formatTime(
  iso: string,
  options: TimeFormatOptions & { showSeconds: boolean },
): string {
  const parts = isoToTimeParts(iso)
  if (!parts) return iso
  const {
    formatOptions = resolveTimeFormatOptions(options.showSeconds),
    locale = DEFAULT_DATE_LOCALE,
  } = options
  // 借用 Date 讓 Intl.DateTimeFormat 處理 locale / 12h-24h。日期固定(同 range-format.ts `timeOfDayDate`)、不借今天:
  // 今天是日光節約切換日時,那天不存在的時刻(例紐約 02:30)會被往後推一小時
  return getDateTimeFormatter(locale, formatOptions).format(new Date(2000, 0, 1, parts.hours, parts.minutes, parts.seconds))
}

// 同一個時刻的兩種寫法(有沒有寫秒)算同一個
const timeKey = (iso: string) => { const parts = isoToTimeParts(iso); return parts ? timePartsToString(parts, true) : iso }

// ── Disabled time callback ──────────────────────────────────────────────────
// `Step` / `buildRange` / `TimeColumn`(內部欄位實作)拔掉,改 import `TimeColumns` primitive。

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export interface DisabledTimeResult {
  disabledHours?: number[]
  disabledMinutes?: number[]
  disabledSeconds?: number[]
}

// ── Component props ─────────────────────────────────────────────────────────

export interface TimePickerProps
  extends TimeFormatOptions,
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      // 'defaultValue' 明確排除:本元件 controlled-only(time-picker.spec.md「Controlled-only
      // rationale」),不支援 uncontrolled 初始值 — 若不 Omit,HTMLAttributes 會讓 defaultValue
      // 通過型別卻靜默無效(不初始化 draft),與 spec contract 矛盾。
      'onChange' | 'placeholder' | 'defaultValue'
    > {
  mode?: FieldMode
  /** 表單欄位名稱(`useFormValidation` 規則 8 以它定位、聚焦;掛在可聚焦的觸發欄位上)。 */
  name?: string
  /** Field chrome variant. Default = context.variant ?? 'default'. Per-prop override. */
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ `hug` 依內容收縮 / 數字 = 固定寬(px,窄容器裡不超出容器);chrome 與互動不變。
   *  與 DatePicker 同一條(2026-11-15「尺寸:甲」補齊)。SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: FieldWidth
  error?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** ISO time string("HH:mm" 或 "HH:mm:ss") */
  value?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  /** 允許清空已選值 */
  clearable?: boolean
  /**
   * 是否顯示秒欄(面板多一欄秒)。預設 false。欄數跟語系:24 小時語系是時 / 分兩欄、開秒三欄;12 小時語系(例預設 zh-TW)最後多一欄上午 / 下午,是三欄、開秒四欄。
   * value 格式自動對應:false → "HH:mm",true → "HH:mm:ss";顯示(沒傳 formatOptions 時)有秒才寫秒,12 / 24 跟語系(例 zh-TW「下午2:30:15」)。
   */
  showSeconds?: boolean
  /** 分鐘步進(會議常用 15)。預設 1 */
  minuteStep?: TimeStep
  /** 秒步進。預設 1。僅 showSeconds=true 有效 */
  secondStep?: TimeStep
  /** 動態 disabled 某些時/分/秒(基於已選其他欄位)。 */
  disabledTime?: (parts: TimeParts) => DisabledTimeResult
  /**
   * Suffix indicator(2026-05-05 v9 canonical fix):「點擊觸發浮層」indicator 一律 suffix
   * (對齊 DatePicker calendar)。預設 Clock,傳 null 可關閉。
   */
  endIcon?: LucideIcon | null
  /**
   * View 態是否渲 endIcon + Field naked wrapper(D-path opt-in,2026-05-08)
   * — DataTable cell view↔edit 像素級對齊用。預設 false(檢視態只畫值:裸 span;理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,
   *   見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * 設 true 時 view 也走 fieldWrapperStyles(naked variant)+ ItemSuffix Clock,
   * 與 edit 同 DOM 結構,消除 Layer-B padding mismatch。
   */
  showDisplayEndIcon?: boolean
  /** Initial open state(uncontrolled)— DataTable cell-as-input 1-step open canonical */
  defaultOpen?: boolean
  /** open state 變更 callback。DataTable cell-as-input 用:open=false → cell exit edit */
  onOpenChange?: (open: boolean) => void
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const TimePicker = React.forwardRef<HTMLDivElement, TimePickerProps>(
  (
    {
      mode,
      variant: variantProp,
      error: errorProp = false,
      size: sizeProp,
      value,
      onChange,
      placeholder,
      width,
      className,
      disabled: disabledProp,
      clearable = false,
      showSeconds = false,
      minuteStep = 1,
      secondStep = 1,
      disabledTime,
      endIcon,
      showDisplayEndIcon = false,
      formatOptions,
      locale,
      defaultOpen = false,
      onOpenChange,
      id: idProp,
      name,
      onBlur: onBlurProp,
      onKeyDown: onKeyDownProp,
      'aria-describedby': ariaDescribedByProp,
      'aria-errormessage': ariaErrorMessageProp,
      ...props
    },
    forwardedRef,
  ) => {
    const ref = useRowFloor(forwardedRef)
    const fieldCtx = useFieldContext()
    // DS 預設字(清除 / 面板名稱 / 此刻 / 確定)經 I18nProvider `time-picker.*` 換;宣告在任何 early return 之前(Rules-of-Hooks)
    const { t } = useI18n()
    const size = useResolvedFieldSize(sizeProp)  // B 組 cascade fix
    const error = useResolvedFieldInvalid(errorProp)
    // 觸發欄位 + 它的面板 = 同一個欄位(lib/composite-field-focus.ts):面板用這個 id 讓 onBlur 認得「焦點只是搬進面板」
    const popupId = React.useId()
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode;修 <Field mode="view"> 漏 cascade
    const resolvedMode = useResolvedFieldMode({ mode, disabled: useResolvedFieldDisabled(disabledProp) })
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: controlId, labelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] }, resolvedMode !== 'view')
    const emptyDisplay = useFieldEmptyDisplay()
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const isEditable = resolvedMode === 'edit'
    // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
    const EndIconCmp: LucideIcon | null =
      endIcon === null ? null : (endIcon ?? Clock)
    // 面板的時間寫法:欄位寫法(沒傳 = 預設時間寫法)交給 Intl 讀回 12 / 24 —— 與欄位裡的字同一份判斷(TIME-12H-PANEL(定)2026-11-26)。
    // 12 小時制:面板多一欄上下午、時欄寫 12 / 01…11;空白提示字也照語系寫(zh-TW「上午/下午HH:MM」【AI 推導】);24 小時制照舊 HH:MM
    const panelFormat = React.useMemo(
      () => resolveTimePanelFormat(locale ?? DEFAULT_DATE_LOCALE, formatOptions ?? resolveTimeFormatOptions(showSeconds), showSeconds, getDateTimeFormatter),
      [locale, formatOptions, showSeconds],
    )
    const defaultPlaceholder = timePlaceholder(panelFormat, showSeconds, getDateTimeFormatter)
    const resolvedPlaceholder = placeholder ?? defaultPlaceholder
    const showClear = clearable && !!value && isEditable
    const [open, setOpenState] = React.useState(defaultOpen)
    const setOpen = React.useCallback((next: boolean) => { setOpenState(next); onOpenChange?.(next) }, [onOpenChange])
    // 觸發欄位 + 它的面板 = 同一個欄位(lib/composite-field-focus.ts,待辦總帳 N83):焦點搬進面板不算離開;從欄位離開、從面板直接離開
    // (開著點空白處 / 點下一格)都算,consumer 的 onBlur 只跑一次(2026-10-21 r1b fields F1:修前只掛在觸發欄位,從面板直接離開時收不到 blur)。
    // 兩邊都掛:觸發欄位經 PopoverTrigger、面板經 PopoverContent。hook 必在下方 early return 之前
    const fieldTriggerRef = React.useRef<HTMLButtonElement>(null) // 型別跟 PopoverTrigger(Radix Trigger 的 ref 型別);asChild 時拿到的是欄位的 div(同 select-menu-keyboard.ts triggerRef)
    const fieldFocus = useCompositeFieldBlur<React.FocusEvent<HTMLDivElement>>({
      onBlur: onBlurProp, popupId, triggerRef: fieldTriggerRef,
    })
    // 欄位自己的零件(清除 ×)上的按下不算「按在外面」(2026-12-09 dptype;同 DatePicker / SelectMenu,判準 lib/composite-field-focus.ts useOwnTreeEvents):
    // × 隨清空卸載,Radix 到 click 才判點外面時找不到它、會當成外面而關 —— 修前「按 × 會關」是這樣來的。現在由 × 自己照規則收起(下方 onClear)
    const ownTree = useOwnTreeEvents()

    // 面板照這個值畫:選了就送出,產品還沒存完時接著最後選的那個改(use-late-pick.ts)
    const [latest, notePick] = useLatePick(value ?? '', open, timeKey)
    const currentParts = React.useMemo(() => isoToTimeParts(latest), [latest])
    // 停用清單:`disabledTime` 給的,加上「選了也沒有時刻可用」的那一格(time-columns.tsx withEmptySlotsDisabled)
    const disabledAt = React.useMemo(() => {
      const none = (): TimeColumnsDisabled => ({})
      if (!disabledTime) return none
      return withEmptySlotsDisabled((parts) => {
        const res = disabledTime(parts)
        return { hours: res.disabledHours, minutes: res.disabledMinutes, seconds: res.disabledSeconds }
      }, { minuteStep, secondStep, showSeconds })
    }, [disabledTime, minuteStep, secondStep, showSeconds])
    // 空值的起點 = 00:00;00:00 被 `disabledTime` 停用時換成第一個可選的 —— 否則先選分會把停用的 0 點一起寫出去
    const emptyStart = (): TimeParts => {
      const zero = { hours: 0, minutes: 0, seconds: 0 }
      return toEnabledTime(zero, disabledAt, { minuteStep, secondStep, showSeconds }) ?? zero
    }
    // 每次打開、或值變回空的時候定一次:停用規則在開著時換了,不把面板的起點換掉,所以停用規則不進依賴
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只看打開與值,停用規則不進依賴(2026-12-26 新增;time-picker.spec.md「驗證時機」)
    const draft = React.useMemo<TimeParts>(() => currentParts ?? emptyStart(), [open, currentParts])

    const disabledForColumns: TimeColumnsDisabled | undefined = React.useMemo(() => {
      if (!disabledTime) return undefined
      return disabledAt(draft)
    }, [disabledTime, disabledAt, draft])

    // 停用清單隨時重算,換了時之後原本的分可能變成不可選 → 落到可選的那一格再送,不把停用的時刻寫出去;
    // 手上那個時刻本身就停用時,落在往前最近的(spec「驗證時機」)
    const commitDraft = (picked: TimeParts) => {
      const next = toEnabledTime(picked, disabledAt, { minuteStep, secondStep, showSeconds, from: draft })
      if (!next) return
      const iso = timePartsToString(next, showSeconds)
      notePick(iso)
      onChange?.(iso)
    }

    // 「此刻」= 現在的時刻、對齊步進(time-columns.tsx nowTimeParts,DatePicker 同一支);落在 `disabledTime` 停用的時刻時按不得
    const nowParts = () => nowTimeParts(new Date(), { minuteStep, secondStep, showSeconds })
    const nowUnavailable = open && isTimeDisabled(nowParts(), disabledAt, showSeconds)
    const handleNow = () => {
      const next = nowParts()
      // 面板開著時時間會走:按下那一刻再判一次
      if (isTimeDisabled(next, disabledAt, showSeconds)) return
      commitDraft(next)
      setOpen(false)
    }

    // 截斷提示的觸發點 = 整個欄位(焦點停在它身上),量的是裡面的字;包法同 date-picker.tsx 的 triggerTruncationRef。面板開著時不出
    const valueText = value ? formatTime(value, { formatOptions, locale, showSeconds }) : ''
    const { ref: valueTextRef, isTruncated: valueTruncated } = useTruncated<HTMLSpanElement>({ deps: [resolvedMode, valueText] })
    const tipHandlers = React.useRef<TipHandlers>({})
    const valueTipActive = !!value && valueTruncated && !open

    // mode='view'(Phase B2 2026-05-05):純內容輸出 — 對齊原 TimePickerDisplay sub-component(retired)。
    //   Default(showDisplayEndIcon=false):無 Field wrapper / 無 Clock icon —— 裸 span(理由:檢視態只顯示值,見 prop docblock)。
    //   Opt-in(showDisplayEndIcon=true,2026-05-08 D-path):Field naked wrapper + ItemSuffix Clock,
    //   與 edit 同結構消除 cell view↔edit 像素偏移(Layer-B padding mismatch)。
    if (resolvedMode === 'view') {
      // 2026-07-16 DA3 fix:view 分支補 {...props} spread(aria-label 等 DOM attr 原本靜默丟失;
      // Switch 同型 2026-07-04 已修,本檔漏 — M10 同型)。
      if (!showDisplayEndIcon) {
        // 2026-05-14 I2 fix(spec contract (e) view typography canonical):bare span 套
        // `fieldDisplayTextClass(size)`(sm/md→text-body,lg→text-body-lg)— 對齊 Field family 統一。
        if (!value) return <span {...props} ref={ref as React.Ref<HTMLSpanElement>} className={cn(fieldDisplayTextClass(size), fieldEmptyColorClass(resolvedMode), className)}>{emptyDisplay}</span>
        // 截斷必附 tooltip(tooltip.spec.md:30)— 外層 span 保留 ref/props 轉發(2026-07-16 DA3),
        // 值文字包 TruncatedText(display="block":外層 span 在 flex cell 內是 block container)
        return <span {...props} ref={ref as React.Ref<HTMLSpanElement>} className={cn(fieldDisplayTextClass(size), 'truncate tabular-nums', className)}><TruncatedText display="block">{formatTime(value, { formatOptions, locale, showSeconds })}</TruncatedText></span>
      }
      return (
        <div
          ref={ref}
          {...props}
          className={cn(fieldWrapperStyles({ mode: 'view', variant, size, width: fieldWidthVariant(width) }), className)}
          style={fieldWidthStyle(width, props.style, 0.5 /* 檢視:沒有框與左內距,只有右內距、間隔與箭頭 */)}
          data-field-mode="view"
        >
          {/* 截斷必附 tooltip(tooltip.spec.md:30;data-table.spec.md「十一、Cell 單行截斷原則」view 態元件自管 truncation) */}
          <TruncatedText className={cn(bareInputStyles, 'flex-1 min-w-0 tabular-nums', !value && fieldEmptyColorClass(resolvedMode))}>
            {value ? formatTime(value, { formatOptions, locale, showSeconds }) : emptyDisplay}
          </TruncatedText>
          {EndIconCmp && (
            <ItemSuffix className="pointer-events-none">
              <EndIconCmp size={iconSize} className="text-fg-muted" aria-hidden />
            </ItemSuffix>
          )}
        </div>
      )
    }

    // readonly / disabled
    if (!isEditable) {
      return (
        <TruncatedText className={cn('flex-1 tabular-nums', resolvedMode === 'disabled' && 'text-fg-disabled')} host={(text) => (
        <div
          // 2026-07-16 DA3 fix:非-edit 分支補 ref 轉發(forwardRef<HTMLDivElement> 原本只有 edit
          // 與 bare-span view 接 ref,readonly/disabled 及 endIcon-view div 靜默丟失 — 同 view props 漏接)。
          ref={ref}
          className={cn(fieldWrapperStyles({ mode: resolvedMode, variant: variant, size, width: fieldWidthVariant(width) }), className)}
          data-field-mode={resolvedMode}
          aria-disabled={resolvedMode === 'disabled' ? true : undefined}
          // 唯讀 = 可 Tab、不可開(field-controls.spec.md「Focus 行為」readonly 那段)
          {...readonlyTabStopProps(resolvedMode, 'combobox', { ariaLabel: props['aria-label'], labelledBy, id: controlId, aria: readonlyFieldAria(fieldCtx, { describedBy: ariaDescribedByProp, errorMessage: ariaErrorMessageProp, error }) })}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
          style={fieldWidthStyle(width, props.style, Number(resolvedMode === 'disabled'))}
        >
          {/* 截斷必附 tooltip(tooltip.spec.md:30)— 唯讀 / 停用打不開面板,tooltip 是唯一看得到全文的路(同 date-picker.tsx 這一段) */}
          {text}
          {/* 2026-06-26 類型身份 indicator:edit 顯示 / readonly 不顯示 / disabled 保留(fg-disabled);naked cell 依 showDisplayEndIcon=isEditable(修 disabled cell 漏顯 bug)*/}
          {EndIconCmp && (variant === 'naked' ? showDisplayEndIcon : resolvedMode === 'disabled') && (
            <ItemSuffix className="pointer-events-none">
              <EndIconCmp
                size={iconSize}
                className={resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted'}
                aria-hidden
              />
            </ItemSuffix>
          )}
        </div>
        )}>
          {value
            ? formatTime(value, { formatOptions, locale, showSeconds })
            : <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>}
        </TruncatedText>
      )
    }

    const displayText = value
      ? valueText
      : <span className="text-fg-muted">{resolvedPlaceholder}</span>

    return (
      <Popover open={open} onOpenChange={setOpen}>
        {/* a11y(2026-04-25 nested-interactive fix):trigger 改 <div role='combobox'>
            (對齊 Select / Combobox 同 pattern),原 <button> 會與內層 ItemInlineAction
            清除 button 構成 nested-interactive。
            2026-06-01 鍵盤開啟修正:Radix PopoverTrigger 只 compose onClick
            (@radix-ui/react-popover index.js:145),不 inject 任何 onKeyDown。原生 <button>
            靠瀏覽器在 Enter/Space 自動派發 click 才能開;但本 trigger 是 <div role=combobox>,
            div 不會自動派發 click → 鍵盤使用者打不開 panel。故顯式加 onKeyDown
            (對齊 select.tsx#Select 的 onKeyDown 既有 canonical)。 */}
        {/* 按在一鍵清空 × 或欄位的提示(畫在 body)上不開關面板:× 不擋冒泡(BL-214,擋了別的浮層「點外面關閉」會失效),由這裡略過;preventDefault = Radix 不跑自己的開關。
            開著時點欄位其他地方 = 切換(不能打字;規則 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」,判準 lib/pointer-press.ts
            fieldClickToggles 對不能打字一律回切換 = Radix 原樣,這裡不另呼叫) */}
        <PopoverTrigger asChild ref={fieldTriggerRef} {...fieldFocus.trigger} {...ownTree.capture}
          onClick={(e) => { if (!pressLandedInDom(e) || pressLandedOnInner(e, FIELD_TRIGGER_OWN_CLICK)) e.preventDefault() }}>
          <div
            ref={ref}
            id={controlId}
            role="combobox"
            tabIndex={0}
            aria-labelledby={labelledBy}
            aria-invalid={error || undefined}
            aria-required={fieldCtx?.required || undefined}
            aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
            aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popupId : undefined}
            data-field-mode="edit"
            data-error={error ? '' : undefined}
            className={cn(
              fieldWrapperStyles({ mode: 'edit', variant: variant, size, error, width: fieldWidthVariant(width) }),
              // 全域焦點框關不關由 fieldWrapperStyles 決定,這裡不另寫(同 combobox.tsx)
              'text-left cursor-pointer',
              className,
            )}
            // consumer 的 data-* 等先 spread;元件自己的 handler 列在後面、在 handler 內先呼叫 consumer 的
            // (2026-10-01 前 `{...props}` 在後 → `useFormValidation` getInputProps 帶來的 onKeyDown 整支蓋掉元件的,鍵盤打不開面板)
            {...props}
            {...relayTip(props, tipHandlers)}
            style={fieldWidthStyle(width, props.style, 1 + Number(showClear))}
            // 表單欄位名稱掛在可聚焦的觸發欄位(規則 8 以 name 定位、聚焦)
            // 轉型:div 的型別沒有 name(規則 8 = form-validation.spec.md;68d7860d 加,2026-10-14 複查)
            {...(name ? ({ name } as unknown as React.HTMLAttributes<HTMLDivElement>) : null)}
            // 「自己的浮層開著」的記號(外框維持聚焦的樣子):外框自己掛、寫在 `{...props}` 之後(lib/composite-field-focus.ts 檔頭「誰掛記號」)
            {...fieldOpenProps(open)}
            onKeyDown={(e) => {
              // consumer 先跑(getInputProps 的 Esc 回復:只在這一下歸它時,lib/overlay-escape.ts),擋了預設就不走元件的
              onKeyDownProp?.(e)
              if (e.defaultPrevented) return
              // 2026-07-14 dim-10 修:內層「清除時間」ItemInlineAction button 的 Enter/Space
              // 會 bubble 到本 handler 被 preventDefault 吞掉(按鈕 activation 被取消、panel 反而開)。
              // trigger 鍵盤邏輯只在事件源自 trigger div 本身時執行。
              if (e.target !== e.currentTarget) return
              // Enter / Space / ArrowDown / Alt+ArrowDown → 開 panel(Select canonical)
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault()
                setOpen(true)
              }
              // Escape → 關(Radix Content 已自帶,trigger 補位對齊 select.tsx#Select 的 onKeyDown)
              if (e.key === 'Escape') setOpen(false)
            }}
          >
            {/* 值的數字等寬(tabular-nums):同下拉時間欄 time-columns.tsx 的欄內 item(time-picker.spec.md「顯示格式化」) */}
            <span ref={valueTextRef} className={cn(bareInputStyles, 'truncate tabular-nums', !value && 'text-fg-muted')}>
              {displayText}
            </span>
            {showClear && (
              <FieldClearButton
                size={size ?? 'md'}
                label={t('time-picker', 'clear', '清除時間')} // i18n-allow: DS default inline-action label
                // 按鈕隨清空卸載:焦點在它身上先交回觸發欄位,不掉到 body(Field 共用的 × ../Field/field-clear-button.tsx,
                // 交接 = field-wrapper.tsx keepFieldFocusBeforeUnmount;2026-09-30 前實測落在 body)
                focusOwner={(button) => button.closest<HTMLElement>('[role="combobox"]')}
                // 清完一律收起(2026-12-09 dptype;單一值欄位,規則住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)
                onClear={() => { onChange?.(''); if (open) setOpen(false) }}
              />
            )}
            {EndIconCmp && (
              <ItemSuffix className="pointer-events-none">
                <EndIconCmp size={iconSize} className="text-fg-muted" aria-hidden />
              </ItemSuffix>
            )}
          </div>
        </PopoverTrigger>
        <ValueTip open={valueTipActive} text={valueTipActive ? valueText : null} anchor={fieldTriggerRef} handlers={tipHandlers} />
        {/* a11y(2026-07-14 dim-10):Radix PopoverContent 輸出 role="dialog",無 title 需
            accessible name(WAI-ARIA dialog required);對齊 date-picker.tsx#DatePickerRange「日期區間選擇」同款 DS default。 */}
        {/* 欄位類選單:日曆比欄位寬、欄位在容器右三分之一 → 右緣對齊欄位(lib/overlay-placement.ts;elevation.spec.md「擺放」第 2 條) */}
        <FieldMenuAlignScope>
        <PopoverContent
          id={popupId}
          {...fieldFocus.popup}
          // 關掉的那一下補量欄位的 blur(fieldFocus.popupClosed,lib/composite-field-focus.ts)
          onCloseAutoFocus={fieldFocus.popupClosed}
          // 按在欄位自己的零件上(清除 ×)不算外面(上方 ownTree)
          onInteractOutside={(e) => { if (ownTree.owns(e.detail.originalEvent)) e.preventDefault() }}
          className="w-auto p-0"
          align={OVERLAY_PREFERRED_PLACEMENT.fieldMenu.align}
          aria-label={t('time-picker', 'panelLabel', '選擇時間') /* i18n-allow: DS default dialog label */}
          // 開啟時把 DOM 焦點放在第一欄的 listbox(虛擬游標容器),不是第一顆選項鈕。Popover 預設抓第一個 <button>,
          // 那顆 tabIndex=-1 的鈕拿到焦點後方向鍵照常換值(事件冒泡到 listbox),但瀏覽器的 :focus-visible 框會留在
          // 那顆停在原地的舊鈕上 —— 游標(aria-activedescendant)其實已經走了(2026-09-09 真瀏覽器實測:滑鼠點開後
          // activeElement = BUTTON[role=option],按 ↓ 後選中格 outline=none)。focus-canonical A 類:框畫在被指到的那一格。
          onOpenAutoFocus={(e) => {
            const listbox = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[role="listbox"]')
            if (!listbox) return
            e.preventDefault()
            listbox.focus({ preventScroll: true })
          }}
        >
          {/* Panel 對齊 ref/timepicker.png:2-4 個 SelectMenu 式欄位並排,分隔線分開。
              Width 依欄數由 TimeColumns 決定(time-columns.tsx timeColumnsWidthClass:每欄約 80px,
              時 / 分 / 秒 / 上下午 2–4 欄 → w-40 / w-60 / w-80;12 小時制多上下午一欄)。
              Height 由 wrapper 控:216px 預設(扣 footer 後 list 約可見 5-6 items)。
              TimeColumns 本身 h-full,parent 控 height — 讓 DatePicker showTime / Range 可
              用 flex-row items-stretch 自動同 calendar 高。 */}
          <div className="flex flex-col h-[216px]">
            <TimeColumns
              value={draft}
              onChange={commitDraft}
              showSeconds={showSeconds}
              minuteStep={minuteStep}
              secondStep={secondStep}
              disabled={disabledForColumns}
              clock={panelFormat.clock}
              // 2026-05-06 v9.1 M25 chain fix:TimeColumns 自然高 = 24 buttons × ~28.7px = 688px
              // 會撐破 parent h-[216px]。flex-1 + min-h-0 讓 TimeColumns 取 parent 剩餘空間
              // (216 − footer ≈53px ≈ 163px)→ ScrollArea h-full 才能正確收斂 →
              // 選中的時、分捲的是欄內的 viewport(time-columns.tsx),
              // 不會走到 document body 把 popover 內容推出畫面(user 回報 hours 欄空白的根因)。
              className="flex-1 min-h-0"
            />
            {/* Footer:消費 SurfaceFooter SSOT(border-t + py-tight + gap-2 + shrink-0 + justify-end)。
                **本元件是「footer 對齊內容左邊界」那條規則的唯一例外**(2026-09-18 全庫掃描確認只有這一個):
                時 / 分 / 秒是**置中的數字欄、欄本身零內距**(2 欄實測面板寬 162、欄寬 79.5 且貼齊面板邊;12 小時制多一欄同寬),
                沒有任何內容左邊界可以對齊。所以 footer 的 px 不是「對齊誰」,是**面板自己的內距** ——
                取 `layout-space-tight`,與同一顆 footer 的 `py-tight` 成對(12/12 方正內距)。
                判準與對照表:`patterns/overlay-surface/overlay-surface.spec.md`「要對齊誰」;
                機械閘 `scripts/gates/browser/overlay-footer-gutter-invariant.mjs` 對這種面板只檢查「內距必須是既有 layout token」。
                此刻 mr-auto 把確定推右,視覺等同原 justify-between。 */}
            <SurfaceFooter className="px-[var(--layout-space-tight)]">
              <NowButton unavailable={nowUnavailable} label={t('time-picker', 'now', '此刻')} reason={t('time-picker', 'nowDisabledReason', '現在的時間不可選')} onNow={handleNow} />
              <Button
                variant="primary"
                size="sm"
                onClick={() => setOpen(false)}
              >
                {t('time-picker', 'confirm', '確定')}
              </Button>
            </SurfaceFooter>
          </div>
        </PopoverContent>
        </FieldMenuAlignScope>
      </Popover>
    )
  },
)
TimePicker.displayName = 'TimePicker'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const timePickerMeta = {
  component: 'TimePicker',
  family: 4,
  variants: {

  },
  sizes: {

  },
  // states 對齊真實視覺態:trigger 與 panel item 皆無 'active'(按下)專屬視覺態(2026-07-04 audit 對齊);
  // 'selected' = panel item 持續選中(bg-neutral-selected,time-columns.tsx isSelected;2026-07-07 詞彙統一補列)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    // panel selected 走 bg-neutral-selected(time-columns.tsx isSelected;spec「欄內 item 狀態」),非 bg-primary。
    bg: ['bg-neutral-hover', 'bg-neutral-selected', 'bg-transparent'],
    fg: ['text-fg-disabled', 'text-fg-muted', 'text-foreground'],
    ring: ['focus-ring-inset'],
  },
} as const

export { TimePicker }
