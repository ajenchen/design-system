import * as React from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { fieldDefaultChromeCompounds, nakedCellViewBorderY } from '@/design-system/components/Field/field-wrapper'
import type { FieldMode, FieldVariant, FieldVariantInternal } from '@/design-system/components/Field/field-types'
import { useFieldContext, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid } from '@/design-system/components/Field/field-context'
import { useFieldEmptyDisplay, fieldEmptyColorClass, useFieldFillHeight } from '@/design-system/components/Field/field-context'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { FieldDescriptionRow, useControlCharCount, useControlOverLimit } from '@/design-system/components/Field/field-count'
import { FieldError } from '@/design-system/components/Field/field'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'

/**
 * Textarea — 多行文字輸入
 *
 * ── 定位 ────────────────────────────────────────────────────────────────
 * 多行版本的 Input，edit / view / readonly / disabled 四態與 Input 邏輯一致(Phase B1 2026-05-05)。
 * 不同於 Input：
 *   - 沒有固定 field-height（高度由 rows 或 min-h 決定）
 *   - 沒有 startIcon / endAction（textarea 慣例不放 icon）
 *   - readonly 保留 padding、填上 bg-readonly 底色，不畫邊框（同 Input readonly），讓多行文字有清楚的閱讀區
 *   - view 渲染 <div> + white-space:pre-wrap 保留多行文本
 *
 * ── Padding 規則 ───────────────────────────────────────────────────────
 * 多行內容必須有上下內距才能閱讀舒適。不沿用 Input 的 items-center；
 * 上下內距使用 size 對應的 `--field-control-py-*` token，左右使用 `--field-px`，與同 size Input/Field family 幾何一致。
 *
 * ── Size ────────────────────────────────────────────────────────────────
 * sm / md → text-body（14px）
 * lg      → text-body-lg（16px）
 *
 * ── rows / min-h ───────────────────────────────────────────────────────
 * 預設 rows={3}。消費者可透過 rows prop 調整，或透過 min-h-* className 覆寫。
 *
 * ── height="fill"(撐滿;2026-12-01 BL-154 甲)──────────────────────────
 * 放在 flex 直欄裡(例:`height="fill"` 對話框的主體寫 `flex flex-col`)時,框長到撐滿那一欄剩下的高度;
 * 欄變矮時縮到 rows 行就不再縮,再矮由外層(對話框主體)捲。撐滿時關掉右下角拖拉手把。
 * 在 Field 裡時經公開的 `useFieldFillHeight`(產品自訂控件同一份)讓 Field 與控件那一層一起長高、根帶撐滿欄位的記號(textarea.spec.md「Rows / 高度控制」)。
 */

// Phase B1(2026-05-05):chrome variant(default / naked;`bare` 2026-07-09 退役),mode×chrome 的
// chrome 規則由 compoundVariants 決定,鏡射 fieldWrapperStyles 對齊 canonical(Phase D 將整併進 fieldWrapperStyles)。
const textareaVariants = cva(
  [
    'block w-full rounded-md', // block:預設 inline-block 在一般區塊容器裡下方多 5px(InlineEdit 多行進編輯跳高;textarea.spec.md「Rows / 高度控制」區塊層級)
    'text-foreground font-normal',
    // @focus-suppress B — B Field 家族輸入控件;承擔者:指示器是 Field wrapper 的邊框
    'outline-none resize-y',
    'placeholder:text-fg-muted',
    // K10 fix(2026-05-04):disabled 時 placeholder + text 切 fg-disabled(parallel 到 bareInputStyles)
    //   Textarea 自身 `<textarea disabled>` 帶 disabled HTML attribute,用 `disabled:` variant 直接命中
    'disabled:placeholder:text-fg-disabled disabled:text-fg-disabled',
    // 停用游標:外框(fieldWrapperStyles disabled compound)是 cursor-not-allowed,但 <textarea disabled> 自己的 UA 樣式
    // 是 cursor: default,指到文字區就變回箭頭 —— 同 Input(input.tsx 停用分支)在控件本身補上禁止符號
    //(field-controls.spec.md「游標指引」disabled → cursor-not-allowed;hit-area-canonical.md 滑過原則一-3「停用的用禁止符號」)。
    'disabled:cursor-not-allowed',
    'px-[var(--field-px)]',
    // 不寫 transition-colors:hover 外框一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到外框,待辦總帳 L9 / N4(3))。
    // 外框規則來自 field-wrapper.tsx 的 fieldDefaultChromeCompounds —— 單行 wrapper(fieldWrapperStyles)、
    // 複合宿主(fieldChromeVariants)與本檔三宿主共用同一份,三處必須一起不寫過渡(hover-instant-invariant 跨檔追這條 spread)。
  ],
  {
    variants: {
      mode: {
        edit: '',
        view: '',
        readonly: '',
        disabled: '',
      },
      // chrome 對齊 fieldWrapperStyles.variant(default / naked;2026-07-09 `bare` 退役)。
      variant: {
        default: '',
        naked: '',
      },
      // py 隨 size 走 --field-control-py-* 公式,讓單行 Textarea 與同 size Input 等高
      // (uiSize.css SSOT;DataTable naked compound 以 !py-* 覆蓋,不受影響)
      size: {
        sm: 'text-body py-[var(--field-control-py-sm)]',
        md: 'text-body py-[var(--field-control-py-md)]',
        lg: 'text-body-lg py-[var(--field-control-py-lg)]',
      },
      // error(2026-07-04 Q1,鏡射 fieldWrapperStyles error variant;Phase D 整併時一起收)
      error: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      // default 外框 × mode / error 全部來自 field-wrapper.tsx fieldDefaultChromeCompounds('control')
      // (單行 wrapper / 多行 Textarea / 複合輸入盒三宿主同一份;host='control' = textarea 自身可聚焦,
      // readonly 的焦點指示長相同編輯態 = 自身邊框轉主色,但只在鍵盤聚焦時畫(focus-visible:not-data-pointer-focus:!border-primary;
      // 唯讀 textarea 滑鼠點瀏覽器也判 :focus-visible,由 lib/pointer-focus-guard.ts 補掛 data-pointer-focus,2026-11-11)、沒有自己的浮層,不會有 data-field-open;Phase D 整併完成 2026-09-02)
      ...fieldDefaultChromeCompounds('control'),
      // disabled 文字色為 Textarea 專屬追加(外框由共用 compounds 提供)
      { mode: 'disabled', variant: 'default', className: 'text-fg-disabled' },
      // (2026-07-09 `bare` chrome × mode compounds 退役已移除;error:true 為 variant-agnostic 保留)
      // (2026-07-09 display×bare / readonly×bare / disabled×bare compounds 退役已移除)
      // naked chrome × mode — cell-as-input substrate(2026-05-06 v14 revert v12)。
      //   v12 `「!absolute」 「-inset-px」` 跟 DataTable 列高跟內容長(當時要寫 rowHeight="hug",0.1.0-beta.160 起每一列都是)不相容 → revert v9 baseline + 保留 v13.3
      //   focus !important。focus-visible 用 textarea 自身 selector(focusable element)。
      {
        mode: 'edit',
        variant: 'naked',
        className: [
          'bg-transparent !rounded-none !resize-none !h-full',
          // 左右內距 = 格子內距 − 框寬(2026-11-25,同 field-wrapper.tsx naked 條):字落在格子左緣往內 --table-cell-px = 表頭字 = 靜止時的字
          // 上下內距讀同一個 --table-cell-py(同 field-wrapper.tsx naked 條;data-table.css「格子的上下內距」段,2026-12-12 BL-447)
          '!px-[calc(var(--table-cell-px)_-_var(--field-border-width))] !pt-[var(--table-cell-py)] !pb-[var(--table-cell-py)]',
          // 框寬在這裡,靜止灰框 + 滑過只屬於沒有錯誤的那條(下一條)—— 同 field-wrapper.tsx naked 條(2026-11-17 A55):
          // 寫在這裡會排在共用錯誤條之後,tailwind-merge 拿掉 `border-error` / `hover:border-error-hover`,無框款 × 驗證錯誤靜止與滑過變灰框
          // 框寬讀 --field-border-width(欄位家族不寫裸 `border`,閘 scripts/gates/browser/reading-context-invariant.mjs 靜態段)
          'border-[length:var(--field-border-width)]',
          // textarea UA stylesheet 預設 line-height: normal(1.2-1.5 不定),會跟 view
          // `<div>` text-body line-height: 1.5(21px @ 14px)不一致 → cell 進 edit 後 height
          // shift。顯式 leading 對齊 div 行為。
          '!leading-[1.5]',
        ],
      },
      { mode: 'edit', variant: 'naked', error: false, className: 'border-border hover:border-border-hover focus-visible:!border-primary focus-visible:hover:!border-primary' },
      // 2026-05-13 Q1 R4 verify(per codex Q1 verdict 補 Textarea nuance):
      // Textarea view×naked 用 `!h-full`,**不**對齊 Field wrapper 的 `!h-auto`。
      // Why divergence:textarea 是 native form element 帶 intrinsic rows-based height,且 cell 內
      // multi-line text 需要撐滿 cell 而非依 line-height intrinsic。`!h-full` 讓 textarea 填滿 cell
      // 高度,文字 anchored to cell.top + cell padding(同視覺結果 Field wrapper autoRow !h-auto)。
      // 此 divergence intentional + documented;非 SSOT violation。
      // 透明框只留上下(2026-11-25,同 field-wrapper.tsx view×naked 條):上下是行高契約,左右那兩條讓字比表頭多 1
      { mode: 'view', variant: 'naked', className: ['bg-transparent !rounded-none !h-full !resize-none !px-0 !py-0', nakedCellViewBorderY, '!leading-[1.5]'] },
      // 2026-07-16 round16:`readonly×naked` / `disabled×naked` 死格移除(鏡射 field-wrapper.tsx;
      //   DataTable cell 廢 disabled 態 + readonly 從不入 naked,全庫 0 消費)。
    ],
    defaultVariants: {
      mode: 'edit',
      variant: 'default',
      size: 'md',
      error: false,
    },
  }
)

export interface TextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'>,
    Omit<VariantProps<typeof textareaVariants>, 'mode' | 'variant'> {
  /** Field view mode */
  mode?: FieldMode
  /**
   * Visual chrome(正交於 mode);Phase B1(2026-05-05)新增。透傳自 FieldContext.variant,per-prop override。
   * - `'default'` — 完整 chrome(form 場景)
   * (2026-07-09 `bare` variant 退役;naked = cell-as-input substrate,@internal)
   * - `'naked'` — 完全無 chrome,cell-as-input(host cell 提供 border + focus frame)
   */
  variant?: FieldVariant
  /** Error 狀態（正交於 mode）。border-error + aria-invalid。 */
  error?: boolean
  /**
   * Edit 態高度隨內容(`field-sizing: content`)。`{ maxRows }` 設上限,超過改捲動;同時寫 `rows` = 最少幾行(沒寫從一行開始)。
   *
   * 為何是能力而非預設:表單 Textarea 的 `rows={3}` 預留高度是刻意的(textarea.spec.md
   * 「rows / min-h」);但 cell-as-input 與 InlineEdit 的 view 態高度由內容決定,edit 若固定
   * rows 就會在 read↔edit 之間跳高。此 prop 讓兩種語境共用同一份實作,而非各自在呼叫端手刻
   * (原本只有 DataTable cell-registry 有這段膠水,InlineEdit 因此漂移)。
   */
  autoSize?: boolean | { maxRows?: number }
  /**
   * 顯示字數計數(預設 false),與 Input `showCount` 同一套:上限用原生 `maxLength`(「12 / 100」;沒有上限只顯示「12」),
   * 預設打到上限照原生規則擋住(開 `allowOverLimit` 可以超打);計數畫在 Field 說明那一行的右端、沒有說明時那一行只有計數,
   * 不在 Field 裡時畫在框下一行的右端;純顯示與表格格不顯示。規則住 `Field/field-controls.spec.md`「字數計數」(2026-11-26 C7)。
   */
  showCount?: boolean
  /**
   * 可以打超過字數上限(預設 false = 打到 `maxLength` 擋住,原生行為),與 Input `allowOverLimit` 同一套:開了之後 `maxLength` 不交給原生欄位,
   * 貼上的字整段進來,字數超過時計數當下變錯誤色,離開欄位(或送出)時紅框 + 「超過上限 N 字」,使用者自己刪到上限以內。
   * 規則住 `Field/field-controls.spec.md`「字數計數」(2026-12-01 BL-139 乙)。
   */
  allowOverLimit?: boolean
  /**
   * 高怎麼長(`ds-canonical/references/props-naming.md`「尺寸參數」:高度與寬度同一套名字)。
   * - 不寫(預設)— 由 `rows` 決定(或 `autoSize` 跟著內容長高)
   * - `'fill'` — 撐滿所在 flex 直欄剩下的高度(例:`height="fill"` 對話框主體寫 `flex flex-col`,框從標籤下方長到底部按鈕列上緣、留主體底部內距);
   *   欄變矮時縮到 `rows` 行就停,再矮由外層捲動。撐滿時沒有右下角拖拉手把,`autoSize` 不作用。包在 Field 裡時 Field 自動跟著長高。
   *   只在有輸入元素的框作用(純顯示 `mode="view"` 照內容高、表格格不作用)。規則住 `textarea.spec.md`「Rows / 高度控制」(2026-12-01 BL-154 甲)。
   */
  height?: 'fill'
  /**
   * @internal — 值前面的前置節點(只有 DataTable 標題欄換行時傳:`meta.getRowStartContent` + `meta.wrap`,`../DataTable/data-table.spec.md`「可開啟的文字欄」的「前置節點」)。
   * 只畫在純顯示那一層(`mode="view"`):`ItemPrefix` 跟第一行字置中、不縮、與字之間 8,字換行在它右邊;編輯(打字狀態)不畫
   * (`../LinkInput/link-input.spec.md`「值的前綴圖示」打字狀態那一句)。有它時 `className` 套在字那一層(`line-clamp` 要在字那一層才作用)。
   * 不是 Input 的 `startIcon`(欄位用途提示),Textarea 照舊不放那種圖示。
   */
  startContent?: React.ReactNode
}

// code-quality-allow: long-function — Textarea forwardRef body 含 mode×size×variant×error 4 軸 prop + autoFocus + aria 完整覆蓋,拆 sub-fn 會把 useFieldContext / fieldWrapperStyles 跨檔 drilling
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      mode: modeProp,
      variant: variantProp,
      error: errorProp = false,
      size: sizeProp,
      className,
      disabled,
      readOnly,
      rows: rowsProp,
      autoSize: autoSizeProp = false,
      showCount = false,
      allowOverLimit = false,
      height: heightProp,
      startContent,
      maxLength,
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
    // Field context 整合：disabled / mode / chrome / invalid / size / id 都能從 context 繼承
    const fieldCtx = useFieldContext()
    // chrome 透傳:per-prop override context
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const fieldInvalid = useResolvedFieldInvalid(errorProp)
    const size = useResolvedFieldSize(sizeProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode 統一解析(prop > 有效 disabled > Field 的 view / readonly / disabled > readOnly > 'edit';Field 的 edit 不蓋 readOnly,BL-364)
    const resolvedMode: FieldMode = useResolvedFieldMode({ mode: modeProp, disabled, readOnly })
    const emptyDisplay = useFieldEmptyDisplay()
    const isEditable = resolvedMode === 'edit'
    const isView = resolvedMode === 'view'
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: inputId, inputLabelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] })

    // ── view mode(+ readonly 空值)純展示,渲染 <div> 取代 <textarea>(white-space:pre-wrap 保留多行) ──
    // 2026-07-08 user 拍板:readonly 空值也走 view-div 顯 '-'(readonly **有值** 仍走下方
    // native <textarea readOnly> 保留選取/複製語意 — field-controls.spec.md「null / undefined 值」)。
    // 2026-07-13 fix:空值判斷需認得 uncontrolled defaultValue — readonly / view 也要顯示內容,
    //   不可誤判為空值渲 '-'(原為靜態 value ?? defaultValue)。
    // 2026-07-14 R2(dual-model consensus,同 Input input.tsx):resolved value 改走 useControllable
    // 內部 SSOT(Radix idiom)。原靜態版有 typing-stale gap:uncontrolled 打字後外部切
    // view / readonly 仍顯示 stale defaultValue。uncontrolled 時 native textarea 由
    // value={resolved} 內部驅動(defaultValue 只作初始值,不落 DOM attribute),同時修
    // remount-stale(切 view 再回 edit 從 defaultValue attribute 重掛)+ form.reset() stale
    // (HTML 標準 reset 不發 input event,下方 reset bridge 修)。controlled(傳 value)時
    // useControllable 純 passthrough,行為與原本完全一致。consumer onChange 不接進 hook
    // (保留 native event signature),於 <textarea> onChange 另行轉發。
    const isControlled = value !== undefined
    const [resolved, setResolved] = useControllable<string | number | readonly string[]>({
      value: value as string | number | readonly string[] | undefined,
      defaultValue: defaultValue ?? '',
    })
    const displayValue = resolved != null && resolved !== '' ? String(resolved) : null
    const showDisplaySpan = isView || (resolvedMode === 'readonly' && displayValue == null)

    // form.reset() bridge(uncontrolled only):reset 恢復 defaultValue 但不發 input event →
    // 手動把 resolved 歸位 defaultValue。keyed on showDisplaySpan:view 分支不掛 native
    // textarea,回 edit 重掛時 effect 重跑補掛 listener。
    const innerRef = React.useRef<HTMLTextAreaElement | null>(null)
    React.useEffect(() => {
      if (isControlled || showDisplaySpan) return
      const form = innerRef.current?.form
      if (!form) return
      const handleReset = () => setResolved(defaultValue ?? '')
      form.addEventListener('reset', handleReset)
      return () => form.removeEventListener('reset', handleReset)
    }, [isControlled, showDisplaySpan, defaultValue, setResolved])
    // innerRef 供 reset bridge 取 form,同時轉發 forwardRef ref
    const setRef = useComposedRefs<HTMLTextAreaElement>(innerRef, ref)

    // 超過字數上限(同 Input;Field/field-count.tsx useControlOverLimit):計數當下變色,紅框 + 說明離開欄位才出現
    const overLimit = useControlOverLimit({
      count: String(resolved ?? '').length,
      maxLength,
      editable: isEditable && variant !== 'naked',
      controlRef: innerRef,
    })
    const error = fieldInvalid || overLimit.errorText != null
    const ariaErrorMessage = ariaErrorMessageProp ?? (error ? (fieldCtx?.errorId ?? overLimit.errorLineId) : undefined)
    // 字數計數(Field/field-count.tsx;規則 field-controls.spec.md「字數計數」,同 Input):只在有輸入元素的框顯示(純顯示 / 表格格不顯示)。
    const charCount = useControlCharCount({
      enabled: showCount && !showDisplaySpan && variant !== 'naked',
      value: resolved,
      maxLength,
      controlId: inputId,
      disabled: resolvedMode === 'disabled',
      over: overLimit.over > 0,
    })
    // 單獨用時「超過上限」那一行一出現過,框外那一層就一直留著(同 Input:之後那一行收掉時 textarea 不重掛、焦點不掉)
    const [keepStandaloneColumn, setKeepStandaloneColumn] = React.useState(false)
    React.useLayoutEffect(() => {
      if (overLimit.standaloneError) setKeepStandaloneColumn(true)
    }, [overLimit.standaloneError])
    const ariaDescribedBy = [ariaDescribedByProp ?? fieldCtx?.descriptionId, charCount.countId, overLimit.errorLineId].filter(Boolean).join(' ') || undefined
    // 撐滿(height="fill";textarea.spec.md「Rows / 高度控制」):只在有輸入元素的框、非表格格作用。
    // 在 Field 裡時告訴 Field「控件宣告撐滿」,Field 的根與控件那一層一起長高、根帶撐滿欄位的記號 —— 走公開的 useFieldFillHeight,
    // 跟產品自己做的控件同一份(field-context.ts;2026-12-20 BL-775)
    const fill = heightProp === 'fill' && !showDisplaySpan && variant !== 'naked'
    useFieldFillHeight(fill)
    const autoSize = fill ? false : autoSizeProp

    if (showDisplaySpan) {
      const spanMode = isView ? 'view' : 'readonly'
      // 前置節點(@internal startContent):一列 = 節點 + 字,字換行在節點右邊;截斷行數(className)改套在字那一層
      const lead = startContent != null && startContent !== false
      const text = displayValue ?? emptyDisplay
      return (
        <div
          id={inputId}
          data-field-mode={spanMode}
          aria-describedby={ariaDescribedBy}
          className={cn(
            textareaVariants({ mode: spanMode, variant: variant, size }),
            lead ? 'flex items-start gap-2' : 'whitespace-pre-wrap break-words',
            displayValue == null && fieldEmptyColorClass(resolvedMode),
            !lead && className,
          )}
        >
          {lead ? (
            <>
              <ItemPrefix data-field-start-content="">{startContent}</ItemPrefix>
              <span className={cn('min-w-0 flex-1 whitespace-pre-wrap break-words', className)}>{text}</span>
            </>
          ) : text}
        </div>
      )
    }

    // autoSize:`field-sizing: content` 讓 textarea 長到內容高度(Chrome 123+ / FF 122+ / Safari 17+)。
    // rows 是舊瀏覽器 fallback——沿用 cell 既有的換行 + 折行估算,別讓不支援的環境退回單行。
    const autoSizeMaxRows = typeof autoSize === 'object' ? autoSize.maxRows : undefined
    const autoSizeRows = () => {
      const text = String(resolved ?? '')
      const newlineRows = (text.match(/\n/g) || []).length + 1
      const wrapRows = Math.ceil(text.length / 40)
      return Math.min(autoSizeMaxRows ?? 10, Math.max(1, newlineRows, wrapRows))
    }
    const rows = rowsProp ?? (autoSize ? autoSizeRows() : 3)
    // 行數換成框高 = N 行 + 上下內距 + 上下兩條框(框寬讀 --field-border-width;2026-11-25 前寫死 + 2px,值不變)。autoSize 的上限與撐滿的下限共用
    const rowsHeight = (n: number) => `calc(${n} * 1lh + 2 * var(--field-control-py-${size}) + 2 * var(--field-border-width))`
    const autoSizeStyle: React.CSSProperties | undefined = autoSize
      ? ({
        // any-allow: CSS `field-sizing` 尚未進 TypeScript lib.dom,narrow 到 CSSProperties 仍需 cast
        fieldSizing: 'content',
        ...(autoSizeMaxRows === undefined ? {} : { maxHeight: rowsHeight(autoSizeMaxRows) }),
        ...(rowsProp === undefined ? {} : { '--textarea-min-height': rowsHeight(rowsProp) }),
      } as React.CSSProperties)
      : undefined
    // 撐滿:框最矮 = rows 行(欄變矮時縮到這裡就停,再矮由外層捲)
    const sizingStyle: React.CSSProperties | undefined = fill ? { minHeight: rowsHeight(rows) } : autoSizeStyle
    // 框的底畫成底圖(`bg-scroller-*`;ScrollArea/scroll-area.spec.md「邊界案例」),會蓋住使用端用 style 只換的底色 → 那時收掉底圖。
    // class 的 `bg-*` 由 tailwind-merge 整個取代、`background` 簡寫自己會收底圖,都不用管;CSS 檔裡的 `background-color` 這裡看不到,要寫成 `background`。
    // 帶條件的 `bg-*`(`hover:bg-…`、`data-[…]:bg-…`)只在那一刻換底色,帶 `!` 的 tailwind-merge 當成另一組、不會取代 —— 底圖一直在就永遠蓋住 → 這一顆整個改用一般底色(顏色一樣)
    const { background, backgroundColor, backgroundImage } = props.style ?? {}
    const ownFillStyle = backgroundColor && background === undefined ? { backgroundImage: backgroundImage ?? 'none' } : undefined
    const plainFill = /[:!]bg-|bg-\S*!/.test(className ?? '') ? (classes: string) => classes.replace(/(^|\s)bg-scroller-/g, '$1bg-') : (classes: string) => classes

    const control = (
      <textarea
        ref={setRef}
        // 開了計數又沒有 id(單獨用、使用端沒給)時,計數 hook 自動給一個(播報以 id 找輸入元素);其餘 = inputId
        id={charCount.controlId}
        aria-labelledby={inputLabelledBy}
        rows={rows}
        value={resolved}
        // 上限:預設交給原生(打到上限擋住);可以超打時不交給原生,超過由 overLimit 報錯
        maxLength={allowOverLimit ? undefined : maxLength}
        // 送出時算錯(useFormValidation 讀它;值 = 「超過上限 N 字」那一句)
        data-over-limit={overLimit.submitMarker}
        disabled={resolvedMode === 'disabled'}
        readOnly={resolvedMode === 'readonly'}
        aria-invalid={error || undefined}
        aria-required={fieldCtx?.required || undefined}
        aria-describedby={ariaDescribedBy}
        aria-errormessage={ariaErrorMessage}
        data-field-mode={resolvedMode}
        data-error={isEditable && error ? '' : undefined}
        className={plainFill(cn(
          textareaVariants({ mode: resolvedMode, variant: variant, size, error }),
          // 撐滿:在 flex 直欄裡長高(flex-grow;基準 = rows 的高);撐滿了再拖沒有意義 → 關掉拖拉手把
          fill && 'grow resize-none',
          // 自動長高又寫了 rows:框最矮 = rows 行(空的、字少時不縮成一行)。用 class 不用行內 min-height,產品的 `min-h-*` 才照舊蓋得過
          autoSize && rowsProp !== undefined && 'min-h-[var(--textarea-min-height)]',
          className
        ))}
        {...props}
        // 停用又沒有值畫「-」,不畫提示字(field-controls.spec.md「null / undefined 值」);仍是原生輸入元素,框高與計數不變
        placeholder={resolvedMode === 'disabled' && displayValue == null ? emptyDisplay : props.placeholder}
        // 置於 {...props} 後、合併外面的 style:放在前面時 {...props} 帶的 style 會整個取代撐滿 / 自動長高的尺寸
        style={sizingStyle || ownFillStyle ? { ...sizingStyle, ...props.style, ...ownFillStyle } : props.style}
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
        }}
      />
    )
    // 沒開計數、也沒有「超過上限」那一行、或在 Field 裡(計數與那一行由 Field 畫):只有 textarea,DOM 跟以前一樣
    const standaloneCount = charCount.standalone && charCount.countId ? { value: charCount.standalone, id: charCount.countId } : null
    if (!standaloneCount && !overLimit.standaloneError && !keepStandaloneColumn) return control
    // 單獨用:textarea + 計數那一行(+「超過上限」那一行)包在同一層 `flex-col gap-1`(= Field 欄內的排法,框下 4px;同 Input 單獨用);
    // 撐滿時這一層在外面的 flex 直欄裡長高,textarea 在這一層裡長高
    return (
      <div className={cn('flex flex-col gap-1 min-w-0 w-full', fill && 'grow')}>
        {control}
        {standaloneCount && <FieldDescriptionRow count={standaloneCount.value} countId={standaloneCount.id} />}
        {overLimit.standaloneError && <FieldError id={overLimit.standaloneError.id}>{overLimit.standaloneError.text}</FieldError>}
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// sizes 只反映 Textarea 真實控制的軸:typography(size 只控字體,不綁 field-height、無 icon slot —
//   高度由 rows + resize-y 決定,per textarea.spec.md「為什麼不完全對齊 `--field-height-*`」與「與 Input 的差異」)。
export const textareaMeta = {
  component: 'Textarea',
  family: 4,
  variants: {

  },
  sizes: {
    sm: { typography: 'body' },
    md: { typography: 'body' },
    lg: { typography: 'body-lg' },
  },
  // states 對齊 cva compoundVariants + Field 規格 ColorMatrix 真實 state 集合;
  //   text input 無 'active'(按下)視覺態。
  //   'focus-visible' 泛指 focus 態:default chrome 實為 focus-within(滑鼠+鍵盤皆亮),naked chrome
  //   naked chrome 寫 focus-visible: 只因宿主是控件自己(textarea 滑鼠點擊也 match :focus-visible,與 default 等價);
  //   readonly 有值態的焦點長相同編輯態 = 邊框轉主色 1px,但只在鍵盤聚焦時畫、滑鼠點不變(見上方 compoundVariants;2026-11-11)。
  states: ['default', 'hover', 'focus-visible', 'readonly', 'disabled', 'error'],
  tokens: {
    bg: ['bg-disabled', 'bg-readonly', 'bg-surface'], // 2026-07-04 補:readonly×default cva 實際消費(spec「Readonly 特例」主打 token)
    fg: ['text-fg-disabled', 'text-fg-muted', 'text-foreground'],
    ring: [],
  },
  defaultSize: 'md',
} as const

export { Textarea, textareaVariants }
