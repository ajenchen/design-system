import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth, DisabledPlaceholderProps } from '@/design-system/components/Field/field-types'
import { fieldWrapperStyles, fieldWidthVariant, fieldWidthStyle, bareInputStyles, ReadonlyFormValue, focusFieldInputFromChrome, FIELD_TEXT_ENTRY_CURSOR } from '@/design-system/components/Field/field-wrapper'
import { disabledPlaceholder, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { useTextControl } from '@/design-system/components/Field/text-control'
import { FieldEndActions } from '@/design-system/components/Field/field-end-actions'
import { ItemPrefix, RowSizeProvider, type InlineActionConfig } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { ValueTip, relayTip, type TipHandlers } from '@/design-system/components/Field/field-value-tip'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { ProgressRing } from '@/design-system/components/CircularProgress/progress-ring'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'

// ── Types ───────────────────────────────────────────────────────────────────

// 原生 `width` / `height` 拿掉(2026-11-15「尺寸:甲」):`<input type="text">` 的 HTML width / height 屬性沒有任何作用
//(只有 type=image 才有),留著 = `<Input width="hug">` 型別檢查會過、畫面卻毫無反應(audit-r7 INV-02 型別探針 + 瀏覽器實測
// width=240 仍 153px)。寬度改走 DS 的寬度軸 `width?: FieldWidth`(下方);高度由 `size` 決定。
export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'width' | 'height'>,
    Omit<VariantProps<typeof fieldWrapperStyles>, 'mode' | 'variant' | 'width'>, DisabledPlaceholderProps {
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

/**
 * 唯讀、停用的值放不下時滑過看全文:字在原生輸入框裡,量的是輸入框自己;觸發點是外框,滑到內距、圖示上也出。
 * `hint` = 停用時畫的是提示字(`showPlaceholderWhenDisabled`):輸入框的 `scrollWidth` 不算提示字,另外排一份看不見的字比寬
 */
const LockedValueTip = ({ locked, hint, text, input, frame, handlers }: { locked: boolean; hint: boolean; text: string | null; input: React.RefObject<HTMLElement>; frame: React.RefObject<HTMLElement>; handlers: React.MutableRefObject<TipHandlers> }) => {
  const hintText = React.useRef<HTMLSpanElement>(null)
  const { ref, isTruncated } = useTruncated<HTMLElement>({
    measure: (el) => locked && (hintText.current ? hintText.current.getBoundingClientRect().width > el.getBoundingClientRect().width : el.scrollWidth > el.clientWidth),
    deps: [locked && text, hint],
  })
  useLayoutEffect(() => { ref.current = input.current }) // `useTruncated` 在這之後才讀
  return (
    <>
      {hint && <span aria-hidden className="absolute size-0 overflow-hidden invisible"><span ref={hintText} className="inline-block whitespace-pre">{text}</span></span>}
      <ValueTip open={locked && isTruncated} text={text} anchor={frame} handlers={handlers} />
    </>
  )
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
      showPlaceholderWhenDisabled = false,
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
    // 2026-05-31 #11/#12:size + disabled 從 Field context cascade(對齊 NumberInput number-input.tsx#NumberInput)。
    // 原 Input 不讀 fieldCtx.size/disabled → <Field size="lg"> / <Field disabled> 對 Input 無效。
    const size = useResolvedFieldSize(sizeProp)
    const disabled = useResolvedFieldDisabled(disabledProp)
    // chrome 透傳:per-prop override context;context 沒值則 'default'
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode 統一解析(prop > 有效 disabled > Field 的 view / readonly / disabled > readOnly > 'edit';Field 的 edit 不蓋 readOnly,BL-364)。
    // loading 期間 input 保持可編輯,只用 aria-busy + endAction Spinner,不動 mode。
    const resolvedMode: FieldMode = useResolvedFieldMode({ mode: modeProp, disabled, readOnly })
    const isEditable = resolvedMode === 'edit'
    const isView = resolvedMode === 'view'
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

    // 值、錯誤、字數計數與超過上限、輸入元素要掛的屬性:跟 Textarea 同一份(Field/text-control.tsx)
    const { inputId, displayValue, displayOnly, emptyDisplay, innerRef, error: resolvedError, before, after, withStandaloneLines } = useTextControl({
      ref, mode: resolvedMode, variant, error, id: idProp, value, defaultValue: defaultValue ?? '', maxLength, showCount, allowOverLimit, showPlaceholderWhenDisabled,
      describedBy: ariaDescribedByProp, errorMessageId: ariaErrorMessageProp, onBlur: onBlurProp, props,
    })
    // 唯讀的值放不下(user 2026-12-22「要，滑過顯示全文」)與停用的值放不下(tooltip.spec.md「何時用」截斷文字)都出全文;編輯中不量、不出提示。
    // 輸入框的字不在 textContent 裡,換值靠 deps 重量
    // 密碼不出提示、純顯示也不畫明文(input.spec.md「密碼不外露」)
    const isMasked = props.type === 'password'
    // 停用時改畫的提示字(`showPlaceholderWhenDisabled`)放不下也一樣出全文
    const lockedHint = displayValue == null ? disabledPlaceholder(resolvedMode, showPlaceholderWhenDisabled, props.placeholder) : undefined
    const lockedText = lockedHint ?? (isMasked ? null : displayValue)
    const isLockedValue = !isEditable && lockedText != null
    // 唯讀過才掛(編輯中的輸入框用不到),之後一直留著
    const [everLocked, setEverLocked] = React.useState(isLockedValue)
    if (isLockedValue && !everLocked) setEverLocked(true)
    const tipHandlers = React.useRef<TipHandlers>({}), frameRef = React.useRef<HTMLDivElement>(null)
    const [everEnds, setEverEnds] = React.useState(!!endAction)
    if (endAction && !everEnds) setEverEnds(true)

    const sized = fieldWidthStyle(width)
    if (displayOnly) {
      const spanMode = isView ? 'view' : 'readonly'
      return (
        <div
          className={cn(
            // hug:外框縮到內容寬,最多跟容器一樣寬(inline-flex w-auto max-w-full);數字走 fixed + 行內寬
            fieldWrapperStyles({ mode: spanMode, variant: variant, size, width: hug ? undefined : fieldWidthVariant(width) }),
            hug && 'inline-flex w-auto max-w-full',
            className,
          )}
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
          {!isView && <ReadonlyFormValue mode="readonly" disabled={disabled} name={props.name} form={props.form} value="" />}
        </div>
      )
    }

    const frame = (
      <div
        ref={frameRef}
        className={cn(
          fieldWrapperStyles({ mode: resolvedMode, variant: variant, size, error: resolvedError, width: hug ? undefined : fieldWidthVariant(width) }),
          // 整個外框都是輸入處:文字游標 + 點內距 / 邊框 / 前置圖示就聚焦 input(待辦總帳 N53③;
          // 規則 owner field-controls.spec.md「點擊與游標原則」;共用實作 field-wrapper.tsx focusFieldInputFromChrome)。
          // 停用不掛:停用的外框自己是 cursor-not-allowed(field-wrapper disabled compound),而且不接受焦點。
          resolvedMode !== 'disabled' && FIELD_TEXT_ENTRY_CURSOR,
          // hug:wrapper 縮到 inline-flex + w-auto,讓寬度由 startIcon + input(field-sizing: content)+ endAction 自然累加
          hug && 'inline-flex w-auto max-w-full',
          className,
        )}
        style={sized}
        onMouseDown={focusFieldInputFromChrome}
        data-field-mode={resolvedMode}
        data-error={isEditable && resolvedError ? '' : undefined}
        aria-busy={loading || undefined}
        {...(everLocked && relayTip({}, tipHandlers, 'hover'))}
      >
        {startSlot}
        <input
          type="text"
          {...before}
          className={cn(
            bareInputStyles,
            resolvedMode === 'disabled' && 'text-fg-disabled placeholder:text-fg-disabled cursor-not-allowed',
            // hug:input 本身 field-sizing:content(Chrome 123+ / Safari 17.4+),寬度跟 value 文字寬。
            // w-auto 關掉預設 w-full;min-w-0 讓 flex shrink 不卡住。
            hug && 'field-sizing-content w-auto min-w-0',
          )}
          {...props}
          {...after}
          {...(everLocked && relayTip({ ...props, onBlur: after.onBlur }, tipHandlers, 'focus'))}
        />
        {/* 見上方 LockedValueTip:滑過的觸發點是外框,焦點的是輸入框(Field/field-value-tip.tsx)。
            讀屏已念出整個值,提示不另外掛成描述(tooltip.tsx compareWithTriggerName) */}
        {everLocked && <LockedValueTip locked={isLockedValue} hint={lockedHint != null} text={lockedText} input={innerRef} frame={frameRef} handlers={tipHandlers} />}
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
    // 單獨用時的那一層:寬度跟框同一套 —— fill 撐滿 / 數字 = 固定寬 / hug 跟框一起縮到內容寬
    return withStandaloneLines(frame, hug ? 'w-fit max-w-full' : typeof width === 'number' ? 'max-w-full' : 'w-full', sized)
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
