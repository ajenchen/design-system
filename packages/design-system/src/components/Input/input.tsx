import * as React from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { useRowFloor } from '@/design-system/lib/row-floor'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import { fieldWrapperStyles, fieldFloorClass, fieldWidthVariant, fieldWidthStyle, bareInputStyles, focusFieldInputFromChrome, FIELD_TEXT_ENTRY_CURSOR } from '@/design-system/components/Field/field-wrapper'
import { useFieldContext, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useFormReset } from '@/design-system/hooks/use-form-reset'
import { FieldDescriptionRow, useControlCharCount, useControlOverLimit } from '@/design-system/components/Field/field-count'
import { FieldEndActions } from '@/design-system/components/Field/field-end-actions'
import { FieldError } from '@/design-system/components/Field/field'
import { ItemPrefix, RowSizeProvider, type InlineActionConfig } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ProgressRing } from '@/design-system/components/CircularProgress/progress-ring'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'

// ── Types ───────────────────────────────────────────────────────────────────

// 原生 `width` / `height` 拿掉(2026-11-15「尺寸:甲」):`<input type="text">` 的 HTML width / height 屬性沒有任何作用
//(只有 type=image 才有),留著 = `<Input width="hug">` 型別檢查會過、畫面卻毫無反應(audit-r7 INV-02 型別探針 + 瀏覽器實測
// width=240 仍 153px)。寬度改走 DS 的寬度軸 `width?: FieldWidth`(下方);高度由 `size` 決定。
export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'width' | 'height'>,
    Omit<VariantProps<typeof fieldWrapperStyles>, 'mode' | 'variant' | 'width'> {
  /** Field mode */
  mode?: FieldMode
  /**
   * Visual variant(正交於 mode),對齊 FieldContext.variant 透傳。
   * 公開 variant 一個(2026-07-09 `bare` 退役,詳 field-types.ts FieldVariant note;naked 2026-07-14 型別收窄至 FieldVariantInternal):
   * - `'default'`(預設)— Field wrapper 完整 variant:bg-surface + 明顯 border + hover/focus 回饋。適用表單、Field 內嵌。
   *
   * @internal `'naked'` — 完全無 chrome / 無 border / 無 focus ring。單獨使用無視覺邊界,**不可直接 standalone 用**;僅供 DS 內部 cell-as-input 組合(edit×naked 的 border/hover/focus/error 由 field-wrapper 自渲 state machine 提供,非 host cell 自管;詳 field-wrapper.tsx)。consumer 請用 `default`(2026-07-14 起型別層已擋:公開 FieldVariant 不含 naked,僅 DataTable cell-registry 經 WithFieldVariantInternal 通道傳入)。
   *
   * 透傳:在 `<Field variant="default">` 內自動繼承 context.variant;per-prop override context。
   */
  variant?: FieldVariant
  /** Error 狀態（正交於 mode）。border-error + aria-invalid。 */
  error?: boolean
  /** 左側靜態 icon — 輔助理解 input 用途（如 Search）。fg-muted。 */
  startIcon?: LucideIcon
  /**
   * 左側自訂前置節點(ReactNode)—— LucideIcon 表達不了的前置視覺(例:表格標題格字前的工作項類型方塊),
   * 畫在與 `startIcon` 同一個前置槽(`ItemPrefix`:跟第一行字置中、不縮,與值之間 8),在外框裡、值的前面;只在顯示狀態畫(檢視 / 唯讀 / 停用),編輯(打字狀態)不畫 —— 框裡是正在改的完整值、不是值的顯示(`../LinkInput/link-input.spec.md`「值的前綴圖示」打字狀態那一句)。
   * 名字與語意同 MenuItem / SelectMenuOption / DropdownMenu / CommandItem 的 `startContent`(`../Menu/menu-item.spec.md`「startIcon vs avatar vs startContent」);
   * 節點自帶顏色與尺寸(尺寸對齊 `ICON_SIZE[size]`),停用時外層帶 `text-fg-disabled` 給沒自帶顏色的部分繼承(同 Select 的值前綴)。
   * 與 `startIcon` 二選一:兩個都傳時畫 `startIcon`。規則 → `./input.spec.md`「startIcon 的使用場景」末段。
   */
  startContent?: React.ReactNode
  /**
   * 右側框內小鈕(inline action)— 宣告式 API,一顆或多顆(陣列,順序 = 畫面左到右),Field 根據 size 自動渲染:
   * 每一顆的尺寸、右緣距離、色、滑過、焦點框、提示、aria-label 與清除 × 同一套(inline-action.spec.md);顆與顆之間 gap-2(「多個 Inline Action 並排」)。
   * 單顆可 `disabled`(自身停用);整組只在編輯狀態渲染(唯讀 / 停用 / 檢視不畫)。
   * 例(權杖欄):`endAction={[{ icon: Eye, label: '顯示權杖', onClick }, { icon: Copy, label: '複製權杖', onClick, disabled }]}`。
   */
  endAction?: InlineActionConfig | InlineActionConfig[]
  /**
   * 右側 slot(ReactNode)— escape hatch:宣告式 `endAction` 表達不出時用(例:框內小鈕要當選單 / 浮層觸發,要接 Radix asChild)。
   * 跟 `endAction` 互斥(同時傳 endSlot 會優先,endAction 被忽略);跟 `endAction` 一樣只在編輯狀態渲染。
   * 裡面的框內小鈕用公開的 `ItemInlineActionButton`(asChild 觸發)/ `ItemInlineAction`(一般一顆):Input 把 slot 包在
   * `RowSizeProvider value={size}` 裡,尺寸自動跟欄位,不傳 `size`(規則 inline-action.spec.md「Escape hatch」)。
   *
   * **使用情境**:FileViewer 縮放比例框的 ⌄ 是 DropdownMenuTrigger,config-only API 無法做到;尋找欄的筆數不是按鈕,跟上一筆 / 下一筆一起放(`./input.spec.md`「在內容裡尋找」)。
   * **禁止情境**:一般框內小鈕(一顆或多顆)→ 用 `endAction` 宣告式 API;`Button` 不放進框裡(長相不同一套,inline-action.spec.md「Same-row consistency rule」)。
   */
  endSlot?: React.ReactNode
  /**
   * 這個值在讀取 / 驗證 / 儲存(不是「建議清單在抓」——那是 Select / Combobox 的 `optionsLoading`)。
   * - **input 保持可編輯**(user 可以邊改邊讀)
   * - 自動在 endAction slot 塞 `<CircularProgress size={iconSize}/>`(與 endAction prop 互斥)
   * - 宣告 `aria-busy="true"` 讓 screen reader 感知處理中
   */
  loading?: boolean
  /**
   * 寬度軸(與 Select / Combobox / DatePicker 同一個 `width`,field-controls.spec.md「寬度軸」):
   * - `'fill'`(預設)— 撐滿容器
   * - `'hug'` — 跟內容:寬度 = 內容寬(value / placeholder 文字寬)+ startIcon + endAction + padding。
   *   使用 CSS `field-sizing: content`(Chrome 123+ / Safari 17.4+;Firefox 還在實驗)。
   *   **使用情境**:Inline edit、ZoomInput(FileViewer
   *   縮放比例:輸入「100%」自動縮到三位數寬)、Tag / Chip 內 inline rename。**不要用在**表單 Field(欄寬要對齊,不該隨值跳動)。
   *   **fallback**:不支援 `field-sizing` 的瀏覽器退化為 `w-auto`(外框縮到內容尺寸,input 為 min-w-0,依 content/placeholder 撐寬)。
   * - 數字 — 固定寬(px;窄容器裡不超出容器)。工具列裡的搜尋框、篩選列的條件欄這類「要固定寬」的地方用它,
   *   不要再用 `className="「!w-[…]」"` 硬蓋。
   */
  width?: FieldWidth
  /**
   * 顯示字數計數(預設 false)。上限用原生 `maxLength`:有上限顯示「12 / 100」、沒有只顯示「12」;
   * 預設打到上限照原生規則擋住不能再打(開 `allowOverLimit` 可以超打)。計數畫在 Field 說明那一行的右端、沒有說明時那一行只有計數;
   * 不在 Field 裡時畫在框下一行的右端。只在可輸入的框(編輯 / 唯讀 / 停用)顯示,純顯示與表格格不顯示。
   * 規則住 `Field/field-controls.spec.md`「字數計數」(2026-11-26 C7)。
   */
  showCount?: boolean
  /**
   * 可以打超過字數上限(預設 false = 打到 `maxLength` 擋住,原生行為)。開了之後 `maxLength` 不交給原生欄位:
   * 貼上的字整段進來、可以繼續打,字數超過時計數當下變錯誤色,離開欄位(或送出)時紅框 + 「超過上限 N 字」,使用者自己刪到上限以內。
   * 給「先貼再刪」的欄位用(活動說明、從文件貼進來的摘要)。規則住 `Field/field-controls.spec.md`「字數計數」(2026-12-01 BL-139 乙)。
   */
  allowOverLimit?: boolean
}

// ── 放不下的值,滑過看全文 ──
type TipHandlers = Record<string, ((event: React.SyntheticEvent) => void) | undefined>
const TIP_EVENTS = ['onPointerMove', 'onPointerLeave', 'onPointerDown', 'onClick', 'onFocus'] as const
/**
 * 提示的觸發點放在這裡,不包住輸入框:編輯中用不到提示,包著的話每個輸入框打開、每打一個字都多算一層(200 個改值 4 → 16 毫秒);
 * 編輯、唯讀切換時,拿掉或補上包的那一層又會讓輸入框重掛,焦點與選取都掉。Radix 交給觸發點的 ref 與事件,由這裡轉給輸入框
 */
const TipAnchor = /* @__PURE__ */ React.forwardRef<HTMLElement, { input: React.RefObject<HTMLElement>; handlers: React.MutableRefObject<TipHandlers>; 'data-state'?: string }>(({ input, handlers, 'data-state': state = '', ...tip }, ref) => {
  React.useImperativeHandle(ref, () => input.current!)
  React.useLayoutEffect(() => {
    handlers.current = tip as TipHandlers
    input.current?.setAttribute('data-state', state)
  })
  React.useLayoutEffect(() => {
    const el = input.current
    return () => { handlers.current = {}; el?.removeAttribute('data-state') }
  }, [input, handlers])
  return null
})
/** 量輸入框的值放不放得下(唯讀、停用),放不下過才掛提示、之後一直留著(收起來時照樣淡出) */
const ValueTip = ({ locked, text, input, handlers }: { locked: boolean; text: string | null; input: React.RefObject<HTMLElement>; handlers: React.MutableRefObject<TipHandlers> }) => {
  const { ref, isTruncated } = useTruncated<HTMLElement>({ measure: (el) => locked && el.scrollWidth > el.clientWidth, deps: [locked && text] })
  React.useLayoutEffect(() => { ref.current = input.current }) // 量的是輸入框自己;`useTruncated` 在這之後才讀
  const open = locked && isTruncated
  // 掛上那一次先壓住,下一次才放開:提示照這個認出自己是「截斷才出」的,外層已經有提示時讓位(tooltip.tsx `yields`)
  const [mounted, setMounted] = React.useState(false), [ready, setReady] = React.useState(false)
  if (open && !mounted) setMounted(true)
  React.useLayoutEffect(() => { if (mounted) setReady(true) }, [mounted])
  return mounted ? (
    <Tooltip open={ready && open ? undefined : false}>
      <TooltipTrigger asChild><TipAnchor input={input} handlers={handlers} /></TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  ) : null
}

// ── Component ───────────────────────────────────────────────────────────────

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      mode: modeProp,
      variant: variantProp,
      error = false,
      size: sizeProp,
      startIcon: StartIcon,
      startContent,
      endAction,
      endSlot,
      loading = false,
      width = 'fill',
      showCount = false,
      allowOverLimit = false,
      maxLength,
      className,
      disabled: disabledProp,
      readOnly,
      value,
      defaultValue,
      id: idProp,
      'aria-describedby': ariaDescribedByProp,
      'aria-errormessage': ariaErrorMessageProp,
      onBlur: onBlurProp,
      ...props
    },
    ref
  ) => {
    const hug = width === 'hug'
    // ── FieldContext 自動讀取(在 <Field> 內時,invalid / disabled / mode / chrome 由 context 接管) ──
    const fieldCtx = useFieldContext()
    // 2026-05-31 #11/#12:size + disabled 從 Field context cascade(對齊 NumberInput number-input.tsx#NumberInput)。
    // 原 Input 不讀 fieldCtx.size/disabled → <Field size="lg"> / <Field disabled> 對 Input 無效。
    const size = useResolvedFieldSize(sizeProp)
    const disabled = useResolvedFieldDisabled(disabledProp)
    // chrome 透傳:per-prop override context;context 沒值則 'default'
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode 統一解析(prop > 有效 disabled > Field 的 view / readonly / disabled > readOnly > 'edit';Field 的 edit 不蓋 readOnly,BL-364)。
    // loading 期間 input 保持可編輯,只用 aria-busy + endAction Spinner,不動 mode。
    const resolvedMode: FieldMode = useResolvedFieldMode({ mode: modeProp, disabled, readOnly })
    const emptyDisplay = useFieldEmptyDisplay()
    const isEditable = resolvedMode === 'edit'
    const isView = resolvedMode === 'view'
    // error 合併:自身 error prop OR Field context invalid(超過字數上限的錯誤在下方 overLimit 之後併入)
    const fieldInvalid = useResolvedFieldInvalid(error)
    // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
    const iconColor = resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted'
    // 前置槽(檢視的 span 與編輯的外框同一支):`startIcon` 勝;沒有才畫 `startContent`(節點自帶顏色,停用時外層帶 text-fg-disabled 給沒自帶顏色的部分);`startContent` 只在顯示狀態畫,編輯 = 打字狀態不畫(LinkInput「值的前綴圖示」打字狀態同一條)
    const startSlot = StartIcon ? (
      <ItemPrefix>
        <StartIcon
          size={iconSize}
          className={cn('pointer-events-none', iconColor)}
          aria-hidden
        />
      </ItemPrefix>
    ) : startContent != null && startContent !== false && resolvedMode !== 'edit' ? (
      <ItemPrefix data-field-start-content="" className={resolvedMode === 'disabled' ? 'text-fg-disabled' : undefined}>{startContent}</ItemPrefix>
    ) : null

    // ── view mode(+ readonly 空值)純展示,渲染 <span> 取代 <input> ──
    // 2026-07-08 user 拍板:readonly 空值也走 view-span 顯 '-'(readonly **有值** 仍走下方
    // native <input readOnly> 保留選取/複製語意 — field-controls.spec.md「null / undefined 值」)。
    // 2026-07-14 audit Dim 26(dual-mode coherence):uncontrolled `defaultValue` 也要被
    // view / readonly-空值判定認得 — 原本只讀 `value`,uncontrolled Input 切 view 會誤顯 '-'。
    // 2026-07-14 R2(dual-model consensus,取代同日稍早 onChange-mirror 版):resolved value 改走
    // useControllable 內部 SSOT(Radix idiom,同 Select / Pagination 既有消費)。uncontrolled 時
    // native input 由 value={resolved} 內部驅動(defaultValue 只作初始值,不落 DOM attribute),
    // 修 mirror 版兩個真缺陷:
    // (1) remount-stale — 切 view / readonly(native input unmount)再回 edit,native input 從
    //     defaultValue attribute 重掛 → 顯示 stale 初始值,與 mirror 判定分歧;
    // (2) form.reset() stale — HTML 標準 reset 不發 input event,onChange mirror 停在 reset 前的值
    //     (下方 useFormReset 修)。
    // controlled(傳 value)時 useControllable 純 passthrough,行為與原本完全一致。
    // consumer onChange 不接進 hook(保留 native event signature),於 <input> onChange 另行轉發。
    const isControlled = value !== undefined
    const [resolved, setResolved, putBack] = useControllable<string | number | readonly string[]>({
      value: value as string | number | readonly string[] | undefined,
      defaultValue: defaultValue ?? '',
    })
    const displayValue = resolved != null && resolved !== '' ? String(resolved) : null
    const showDisplaySpan = isView || (resolvedMode === 'readonly' && displayValue == null)

    const innerRef = React.useRef<HTMLInputElement | null>(null)
    useFormReset(innerRef, isControlled ? null : () => { putBack(defaultValue ?? '') }, showDisplaySpan)
    // innerRef 供 useFormReset 問它在哪張表單,同時轉發 forwardRef ref
    // 唯讀的值放不下(user 2026-12-22「要，滑過顯示全文」)與停用的值放不下(tooltip.spec.md「何時用」截斷文字)都出全文;編輯中不量、不出提示。
    // 輸入框的字不在 textContent 裡,換值靠 deps 重量
    // 密碼不出提示、純顯示也不畫明文(input.spec.md「密碼不外露」)
    const isMasked = props.type === 'password'
    const isLockedValue = !isEditable && displayValue != null && !isMasked
    // 唯讀過才掛(編輯中的輸入框用不到),之後一直留著
    const [everLocked, setEverLocked] = React.useState(isLockedValue)
    if (isLockedValue && !everLocked) setEverLocked(true)
    const tipHandlers = React.useRef<TipHandlers>({})
    const setRef = useComposedRefs<HTMLInputElement>(innerRef, ref)
    const [everEnds, setEverEnds] = React.useState(!!endAction)
    if (endAction && !everEnds) setEverEnds(true)
    const frameRef = useRowFloor()

    // 字數計數(Field/field-count.tsx;規則 field-controls.spec.md「字數計數」):只在有輸入元素的框顯示(純顯示 / 表格格不顯示)。
    // 在 Field 裡交給 Field 畫在說明那一行右端;單獨用時下方自己畫一行。Hook 一律呼叫(Rules of Hooks),不顯示時 enabled=false。
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: inputId, inputLabelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] })
    // 超過字數上限(field-controls.spec.md「字數計數」超過上限;Field/field-count.tsx useControlOverLimit):計數當下變色,紅框 + 說明離開欄位才出現。
    // 可以超打(allowOverLimit)與外部給的值本來就超過,是同一個狀態、同一種樣子。
    const overLimit = useControlOverLimit({
      count: String(resolved ?? '').length,
      maxLength,
      editable: isEditable && variant !== 'naked',
      controlRef: innerRef,
    })
    const resolvedError = fieldInvalid || overLimit.errorText != null
    const charCount = useControlCharCount({
      enabled: showCount && !showDisplaySpan && variant !== 'naked',
      value: resolved,
      maxLength,
      controlId: inputId,
      disabled: resolvedMode === 'disabled',
      over: overLimit.over > 0,
    })
    // 單獨用時「超過上限」那一行一出現過,框外那一層就一直留著:之後開始編輯、那一行收掉時框不重掛(焦點留在輸入框;同 LinkInput「這一層一律存在」)
    const [keepStandaloneColumn, setKeepStandaloneColumn] = React.useState(false)
    React.useLayoutEffect(() => {
      if (overLimit.standaloneError) setKeepStandaloneColumn(true)
    }, [overLimit.standaloneError])
    const ariaDescribedBy = [ariaDescribedByProp ?? fieldCtx?.descriptionId, charCount.countId, overLimit.errorLineId].filter(Boolean).join(' ') || undefined

    // 被壓窄時最窄多寬:尾端每一顆加前置圖示;尾端沒有東西時,只要前置圖示自己不跑出右框(用得到右內距),連圖示都沒有就留內距與框
    const ends = showDisplaySpan ? 0 : [loading || (isEditable && (endSlot || endAction))].flat().filter(Boolean).length
    const sized = fieldWidthStyle(width, undefined, ends ? ends + Number(!!startSlot) : startSlot ? 0.3 : isView ? undefined : 0)
    if (showDisplaySpan) {
      const spanMode = isView ? 'view' : 'readonly'
      return (
        <div
          className={cn(
            // hug:外框縮到內容寬(inline-flex w-auto);數字走 fixed + 行內寬
            fieldWrapperStyles({ mode: spanMode, variant: variant, size, width: hug ? undefined : fieldWidthVariant(width) }),
            hug && 'inline-flex w-auto',
            className,
          )}
          ref={frameRef}
          style={sized}
          id={inputId}
          data-field-mode={spanMode}
        >
          {startSlot}
          <span
            className={cn(
              bareInputStyles,
              // B1 fix(2026-05-05):view mode 單行 ellipsis 截斷
              //   (single-line value 過長 → ellipsis。Textarea view 走 wrap path,
              //   不在此處;Input view 永遠 single-line。)
              'min-w-0',
              displayValue == null && fieldEmptyColorClass(resolvedMode),
            )}
          >
            {/* 2026-07-28:截斷必附 tooltip(tooltip.spec.md)—— 原本只有 `truncate` 沒有 tooltip,
                長值被裁掉就再也讀不到。改消費 truncated-text primitive(截斷才顯,未截斷靜默)。 */}
            {displayValue == null
              ? emptyDisplay
              : <TruncatedText>{isMasked ? '••••••••' : displayValue}</TruncatedText>}
          </span>
        </div>
      )
    }

    // 沒開計數、也沒有「超過上限」那一行、或在 Field 裡(計數與那一行由 Field 畫):只有框,DOM 跟以前一樣
    const standaloneCount = charCount.standalone && charCount.countId ? { value: charCount.standalone, id: charCount.countId } : null
    const inColumn = standaloneCount || overLimit.standaloneError || keepStandaloneColumn
    const frame = (
      <div
        ref={inColumn ? undefined : frameRef}
        className={cn(
          fieldWrapperStyles({ mode: resolvedMode, variant: variant, size, error: resolvedError, width: hug ? undefined : fieldWidthVariant(width) }),
          // 整個外框都是輸入處:文字游標 + 點內距 / 邊框 / 前置圖示就聚焦 input(待辦總帳 N53③;
          // 規則 owner field-controls.spec.md「點擊與游標原則」;共用實作 field-wrapper.tsx focusFieldInputFromChrome)。
          // 停用不掛:停用的外框自己是 cursor-not-allowed(field-wrapper disabled compound),而且不接受焦點。
          resolvedMode !== 'disabled' && FIELD_TEXT_ENTRY_CURSOR,
          // hug:wrapper 縮到 inline-flex + w-auto,讓寬度由 startIcon + input(field-sizing: content)+ endAction 自然累加
          hug && 'inline-flex w-auto',
          className,
        )}
        style={sized}
        onMouseDown={focusFieldInputFromChrome}
        data-field-mode={resolvedMode}
        data-error={isEditable && resolvedError ? '' : undefined}
        aria-busy={loading || undefined}
      >
        {startSlot}
        <input
          ref={setRef}
          type="text"
          // 開了計數又沒有 id(單獨用、使用端沒給)時,計數 hook 自動給一個(播報以 id 找輸入元素);其餘 = inputId
          id={charCount.controlId}
          aria-labelledby={inputLabelledBy}
          value={resolved}
          // 上限:預設交給原生(打到上限擋住);可以超打時不交給原生,超過由 overLimit 報錯
          maxLength={allowOverLimit ? undefined : maxLength}
          // 送出時算錯(useFormValidation 讀它;值 = 「超過上限 N 字」那一句)
          data-over-limit={overLimit.submitMarker}
          readOnly={resolvedMode === 'readonly'}
          disabled={resolvedMode === 'disabled'}
          aria-invalid={resolvedError || undefined}
          aria-required={fieldCtx?.required || undefined}
          aria-describedby={ariaDescribedBy}
          aria-errormessage={ariaErrorMessageProp ?? (resolvedError ? (fieldCtx?.errorId ?? overLimit.errorLineId) : undefined)}
          className={cn(
            bareInputStyles,
            resolvedMode === 'disabled' && 'text-fg-disabled placeholder:text-fg-disabled cursor-not-allowed',
            // hug:input 本身 field-sizing:content(Chrome 123+ / Safari 17.4+),寬度跟 value 文字寬。
            // w-auto 關掉預設 w-full;min-w-0 讓 flex shrink 不卡住。
            hug && 'field-sizing-content w-auto min-w-0',
          )}
          {...props}
          {...(everLocked && Object.fromEntries(TIP_EVENTS.map((name) => [name, (event: React.SyntheticEvent) => { (props as TipHandlers)[name]?.(event); tipHandlers.current[name]?.(event) }])))}
          // 停用又沒有值畫「-」,不畫提示字(field-controls.spec.md「null / undefined 值」);仍是原生輸入元素,框高與計數不變
          placeholder={resolvedMode === 'disabled' && displayValue == null ? emptyDisplay : props.placeholder}
          // 置於 {...props} 後:寫回 resolved SSOT(controlled 時 useControllable 內部為 no-op)再轉發 consumer onChange。
          // 開始編輯就收掉「超過上限」那一行(form-validation.spec.md 規則 5)
          onChange={(e) => {
            setResolved(e.target.value)
            overLimit.onChange()
            props.onChange?.(e)
          }}
          // 離開欄位才驗「超過上限」(規則 2 / 6);consumer 的 onBlur 先跑
          onBlur={(e) => {
            onBlurProp?.(e)
            overLimit.onBlur()
            tipHandlers.current.onBlur?.(e)
          }}
        />
        {/* 唯讀 / 停用的值放不下時滑過看全文:字在原生輸入框裡,不能用 TruncatedText,輸入框本身就是觸發點(見 TipAnchor)。
            讀屏已念出整個值,提示不另外掛成描述(tooltip.tsx compareWithTriggerName) */}
        {everLocked && <ValueTip locked={isLockedValue} text={displayValue} input={innerRef} handlers={tipHandlers} />}
        {loading ? (
          <ProgressRing sizePx={iconSize} className="shrink-0" />
        ) : endSlot && isEditable ? (
          // endSlot escape hatch:consumer 自控右側 slot(如 DropdownMenuTrigger asChild wrap)。
          // 包 RowSizeProvider:slot 裡的 ItemInlineActionButton / ItemInlineAction 尺寸跟欄位(不讓使用端傳 size;Provider 不畫 DOM,gap-2 照舊作用在 slot 的子元素)
          <RowSizeProvider value={size ?? 'md'}>{endSlot}</RowSizeProvider>
        ) : null}
        {/* 一顆或多顆;畫過就一直掛著(不畫時傳 undefined),按鈕隨動作消失時才交得了焦點 */}
        {everEnds && <FieldEndActions action={isEditable && !loading && !endSlot ? endAction : undefined} size={size ?? 'md'} inputRef={innerRef} />}
      </div>
    )
    if (!inColumn) return frame
    // 單獨用:框 + 計數那一行(+「超過上限」那一行)包在同一層 `flex-col gap-1`(= Field 欄內的排法,框下 4px;同 link-input.tsx 單獨用的錯誤說明),
    // 寬度跟框同一套:fill 撐滿 / 數字 = 固定寬 / hug 跟框一起縮到內容寬。這一層開了計數就一律存在、那一行出現過也一直留著,打字時框不重掛。
    return (
      <div
        ref={frameRef}
        className={cn('flex flex-col gap-1', fieldFloorClass, hug ? 'w-fit max-w-full' : typeof width === 'number' ? 'max-w-full' : 'w-full')}
        style={sized}
      >
        {frame}
        {standaloneCount && <FieldDescriptionRow count={standaloneCount.value} countId={standaloneCount.id} />}
        {overLimit.standaloneError && <FieldError id={overLimit.standaloneError.id}>{overLimit.standaloneError.text}</FieldError>}
      </div>
    )
  }
)
Input.displayName = 'Input'

// Phase B1(2026-05-05):InputDisplay 退場。改用 `<Input mode="view" value={...} />`
// 統一 mode 模型。

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// 2026-07-05 Phase 2 fill(deep-audit A.1b):variants 按 input.tsx variant jsdoc、sizes 按
// fieldWrapperStyles cva 真值(h-field-sm/md/lg = 28/32/36,uiSize.css)+ ICON_SIZE SSOT
// (sm/md 16、lg 20)填。`naked` 為 @internal cell-as-input substrate → 不列入 public variants。
export const inputMeta = {
  component: 'Input',
  family: 4,
  variants: {
    default: { purpose: 'Field wrapper 完整 chrome(bg-surface + border + hover/focus 回饋)— 表單 / Field 內嵌' },
    // (2026-07-09 `bare` variant 退役 — 見 field-types.ts FieldVariant note)
  },
  sizes: {
    sm: { fieldHeight: 28, iconSize: 16, typography: 'body' },
    md: { fieldHeight: 32, iconSize: 16, typography: 'body' },
    lg: { fieldHeight: 36, iconSize: 20, typography: 'body-lg' },
  },
  // 'active' 移除 — Field chrome 無按壓態(對齊 Textarea / LinkInput meta 既有寫法)(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

export { Input }
