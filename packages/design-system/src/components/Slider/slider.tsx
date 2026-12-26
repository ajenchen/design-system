import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { useFieldContext, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldSize } from '@/design-system/components/Field/field-context'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { FieldValueDisplay } from '@/design-system/components/Field/field-value-display'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { isFormResetting, useFormReset } from '@/design-system/hooks/use-form-reset'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { pointerFocusGuard } from '@/design-system/lib/pointer-focus-guard'
import { useShownKeys } from '@/design-system/lib/shown-keys'
import { formatCount } from '@/design-system/lib/format-count'

/**
 * Slider — 數值範圍選取器
 *
 * 基於 Radix Slider primitive,橋接設計系統 token。詳細設計原則見 `slider.spec.md`。
 *
 * ── 核心設計 ──
 * 1. **視覺單一**:track 厚度、thumb 直徑、thumb 邊框都是固定值,不隨 `size` 變
 * 2. **`size` 只控容器外高**:對齊 Field family 的 `h-field-*` tier,讓 Slider 能跟
 *    Input / NumberInput / Select 在 Field 內並排對齊
 * 3. **Range mode 免費**:Radix 原生支援 `value: number[]`,傳多值自動多 thumb
 * 4. **Hover / active 用 elevation 陰影**:不用色變,避免暗示「這是 button」
 */

const sliderRootVariants = cva(
  // 容器外層:水平置中 + relative(Radix 會絕對定位內部元素)
  // flex items-center 讓 track+thumb 在任何 field-height 下都垂直置中
  //
  // ── Disabled 策略:灰階 token swap(對齊 Button / Checkbox)──
  // Slider 的藍色 range 是美學視覺,不是 semantic state——使用者從 disabled
  // slider 需要辨識的是 thumb 位置 + range 長度,這兩者不依賴顏色。失去藍色
  // 沒有資訊損失。
  //
  // 跟 Switch 的差別:Switch 的 on/off 是純顏色差異(沒有形狀差異),所以必須
  // 靠 opacity 保留色彩身分。Slider 的位置/長度是形狀差異,不需要保留顏色身分,
  // 跟 Checkbox(checkmark 形狀 = semantic 載體)同類,應該走灰階。
  //
  // 詳細判準見 `slider.spec.md` 的「Disabled 策略」章節。
  [
    'relative flex items-center w-full min-w-0 touch-none select-none',
    'data-[disabled]:cursor-not-allowed',
  ],
  {
    variants: {
      size: {
        sm: 'h-field-sm',
        md: 'h-field-md',
        lg: 'h-field-lg',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
)

export interface SliderProps
  // 'orientation' 一併 Omit(2026-07-07 deep-audit A.1b 殘項):spec「不支援 vertical」宣稱的
  // 型別面機械封鎖 — DS 樣式(track h-1 / w-full / items-center)假設 horizontal,透傳 vertical 壞版。
  extends Omit<React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>, 'children' | 'orientation'>,
    VariantProps<typeof sliderRootVariants> {}

// code-quality-allow: long-function — foundational composite(thumb-count 推導 + Field disabled 整合 + multi-mode render)
const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, size, value, defaultValue, onValueChange, 'aria-label': ariaLabel, ...props }, ref) => {
  // Field 家族整合:被 <Field mode="disabled"> 包裹時自動 disabled(per slider.spec.md「Slider 作為 Field
  // 家族整合時繼承其 canonical」)。Slider 已有完整 data-[disabled] 視覺,故只需把 fieldCtx disabled 接上。
  // 2026-06-08 SSOT:讀 useResolvedFieldDisabled()(fieldCtx.disabled)→ <Field disabled> 與 <Field mode="disabled"> 都生效
  const fieldDisabled = useResolvedFieldDisabled()
  const fieldMode = useResolvedFieldMode({ mode: undefined, disabled: undefined, readOnly: undefined })
  // 外高跟著 Field 的 size(2026-12-10 BL-381 M-02:field-controls.spec.md「Field context cascade」把 size 流給所有子控件,名單含 Slider);
  // 傳 fallback 'md' = 同 Switch / Checkbox:prop > Field 明確指定的 size > 所在區域的預設尺寸(區域清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)> md,
  // 不接表格尺寸(Slider 不放進表格格子;順序住 field-controls.spec.md「Field context cascade」表 size 列)
  const resolvedSize = useResolvedFieldSize(size ?? undefined, 'md')
  // 2026-06-10 a11y:Field 內 Slider thumb(role=slider)無 accessible name(deep-audit axe 抓 aria-input-field-name)
  // → 預設接 FieldLabel(aria-labelledby),consumer ariaLabel 優先。對齊 rating/time-picker labelId 接線。
  const fieldCtx = useFieldContext()
  const fieldLabelId = fieldCtx?.labelId
  const thumbIdBase = React.useId()
  const { t } = useI18n()
  // Degenerate-input 硬化(2026-07 deep-audit d7i20 / d8i7):value / defaultValue 傳空陣列
  // 時,Radix 無對應值 → thumb display:none,留下沒有可操作 thumb 的空軌道。正規化為 `[min]`
  // (min 未傳時 Radix 預設 0),保證至少一個坐落在 min 的可操作 thumb —— 對齊 spec API
  //「value / defaultValue 必為非空陣列」契約,且不影響任何有效輸入。
  const minValue = (props as { min?: number }).min ?? 0
  const safeValue =
    Array.isArray(value) && value.length === 0 ? [minValue] : value
  const safeDefaultValue =
    Array.isArray(defaultValue) && defaultValue.length === 0 ? [minValue] : defaultValue
  // 值由這一層持有(同 RadioGroup):純顯示 / 唯讀不畫軌道,只傳 defaultValue 時也要讀得到目前的值
  const initialValue = safeDefaultValue ?? [minValue]
  const [currentValue, setCurrentValue, putBack] = useControllable<number[]>({ value: safeValue, defaultValue: initialValue, onChange: onValueChange })
  const isControlled = safeValue !== undefined
  const innerRef = React.useRef<HTMLSpanElement | null>(null)
  useFormReset(innerRef, isControlled ? null : () => { if (String(currentValue) !== String(initialValue)) putBack(initialValue) }, fieldMode, props.form)
  const setRef = useComposedRefs<HTMLSpanElement>(innerRef, ref)
  // 推導要渲染幾個 thumb:controlled 用 value,uncontrolled 用 defaultValue,
  // 都沒有時 fallback 單 thumb(Radix 預設行為)
  const thumbCount =
    (Array.isArray(safeValue) && safeValue.length) ||
    (Array.isArray(safeDefaultValue) && safeDefaultValue.length) ||
    1

  // 每顆把手各有自己的名稱(WAI-ARIA APG multi-thumb slider,
  // https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/slider-multithumb/examples/slider-multithumb.html#L70-L75)。
  // 沒有名稱可給時不帶 aria-label 這個 key:明寫的 undefined 也會蓋掉 Radix 自己放的
  const thumbNameProps = (index: number): React.AriaAttributes & { id?: string } => {
    if (ariaLabel) return { 'aria-label': thumbCount > 1 ? `${ariaLabel} (${index + 1})` : ariaLabel }
    if (thumbCount === 1) return fieldLabelId ? { 'aria-labelledby': fieldLabelId } : {}
    const ownName =
      thumbCount > 2
        ? t('slider', 'thumb', (position: number, total: number) => `第 ${formatCount(position)} 個值，共 ${formatCount(total)} 個`)
          (index + 1, thumbCount)
        : index === 0
          ? t('slider', 'minimum', '最小')
          : t('slider', 'maximum', '最大')
    if (!fieldLabelId) return { 'aria-label': ownName }
    // aria-labelledby 指回自己 = 把自己的 aria-label 接在欄位標籤後面(accname 演算法)→「價格區間 最小」
    const id = `${thumbIdBase}-thumb-${index}`
    return { id, 'aria-label': ownName, 'aria-labelledby': `${fieldLabelId} ${id}` }
  }

  // 純顯示 / 唯讀:只顯示數值,區間寫「起 – 迄」(slider.spec.md「Readonly 與 View」)
  const valueOnly = fieldMode === 'view' || fieldMode === 'readonly'
  // 把手貼邊的位移照 Radix 量到的把手寬算(@radix-ui/react-use-size),藏著時它記成 0,切回來第一格會偏最多半顆把手
  const [shown] = useShownKeys(innerRef, undefined, !valueOnly)
  if (valueOnly) {
    // 給了 name 就照舊隨原生表單送出:軌道不畫,Radix 放在把手裡的隱形 input 也跟著沒了,這裡補上;
    // 名稱照 Radix 的寫法 —— 一個值 = name,區間 = name[](@radix-ui/react-slider SliderThumb)。`disabled` 的照原生規則不送
    const { name, form, disabled } = props
    const formInputs = name && currentValue.map((v, index) => (
      <input key={index} type="hidden" name={currentValue.length > 1 ? `${name}[]` : name} value={v} form={form} disabled={disabled} />
    ))
    return <FieldValueDisplay mode={fieldMode} size={resolvedSize} text={<>{currentValue.join(' – ')}{formInputs}</>} aria-label={ariaLabel} id={props.id} className={className} ref={ref as React.Ref<HTMLDivElement>} />
  }

  return (
    <SliderPrimitive.Root
      ref={setRef}
      value={currentValue}
      // Radix 放回的是掛上當時的值,不算
      onValueChange={(next) => { if (isControlled || !isFormResetting()) setCurrentValue(next) }}
      className={cn(sliderRootVariants({ size: resolvedSize }), className)}
      {...props}
      disabled={(props as { disabled?: boolean }).disabled || fieldDisabled}
    >
      {/*
        Track — rest 用 bg-secondary(n-3,「微淡可辨」),disabled 用 bg-disabled(n-2,元件停用狀態色)。
        rest 跟 Tag neutral / Badge low 同家族。
      */}
      <SliderPrimitive.Track className={cn(
        'hc-edge relative grow overflow-hidden rounded-full h-1',
        // Rest:bg-secondary(n-3,「微淡可辨」的 subtle fill,跟 Tag neutral / Badge low 同級)
        // Disabled:bg-disabled(n-2)。2026-09-25 由 bg-muted 改(待辦總帳 C2 / R12 W3):這層底只在元件停用時出現,
        // 是元件的停用狀態色,依 color.spec.md「Static Subtle Background」段邊界句「component disabled bg 不走 muted」
        // 走 --bg-disabled;--muted 是靜態非互動 surface 的 token。兩者同值 neutral-2,畫面零變化。
        'bg-secondary data-[disabled]:bg-disabled',
      )}>
        {/*
          Range — 填滿段。

          ── Range 色 = Thumb border 色(語意一致) ──
          Rest 兩者都是 `primary`,disabled 兩者都是 `border`(n-5)。為什麼要一致?
          Range 是「填充視覺」,Thumb border 是「thumb 的輪廓線」——視覺上 thumb
          的 border 剛好是 range 的延續(thumb 坐落在 range 的端點上,border 跟
          range 在色彩上融為一體,看起來像「range 包住 thumb」而不是「thumb 浮在
          range 上」)。兩個 token 綁在一起 —— **同色綁定 scope = rest 與 disabled 兩態**;
          互動態(hover/active/focus)只動 thumb border 色階,range 填色恆 primary
          (詳下方 Thumb 註解 2026-07-06 retract)。
        */}
        <SliderPrimitive.Range
          className={cn(
            'absolute h-full bg-primary',
            'data-[disabled]:bg-border',
          )}
        />
      </SliderPrimitive.Track>

      {/*
        Thumb — N 個(由 thumbCount 決定)。
        白底 + 2px 邊框,邊框色 = Range 色(**一致綁定**):
          - Rest: `border-primary` ↔ Range `bg-primary`
          - Disabled: `border-border` ↔ Range `bg-border`
        這個一致性讓 thumb border 跟 range 融為一體,看起來像「range 包住 thumb」
        的連續視覺。**同色綁定 scope = rest 與 disabled 兩態**;互動態(hover/active/focus)
        只動 thumb border 色階(+ elevation),range 填色恆定 —— 2026-07-06 修正原
        「不論 state 永遠同色」過度宣稱(hover/active 一直都只動 thumb,claim 與 code 不符)。

        **Thumb bg 兩態(2026-06-12 user 拍板,深色模式破洞修正)**:
          - Rest/hover/active:`bg-on-emphasis`(固定白、深淺主題不反轉)— 對齊自家
            Switch thumb(switch.tsx bg-on-emphasis)+ Radix Themes(thumb 字面 white
            無 dark override;原另列的行動平台原生滑桿 2026-11-21 查不到一手原文,拿掉)。原 `bg-surface` 在深色
            = 8% 白半透明 → thumb 變深色破洞且 track 穿透。
          - Disabled:`bg-canvas`(不透明頁面背景色)— 沉回背景表達「不可動」,
            = Radix disabled thumb 用 gray-1(app background)同款;不透明故 track
            不穿透。不可用 bg-muted / bg-disabled(兩者與 track 停用底同值 n-2,曾踩 thumb 跟 track
            同色融合 bug;canvas 與 track 的停用底隔 n-5 邊框 + 不同值,不融)。
      */}
      {Array.from({ length: thumbCount }).map((_, i) => (
        <SliderPrimitive.Thumb
          key={`${shown}-${i}`}
          className={cn(
            'block h-4 w-4 shrink-0 rounded-full cursor-grab',
            'bg-on-emphasis border-2 border-primary',
            // 只過渡陰影(hover / 按壓時的高度),不再過渡外框色:hover 外框一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;
            // 2026-09-26 由底色延伸到外框,待辦總帳 L9 / N4(3));按壓的外框是同一組屬性,一併瞬間(同 Button 按壓,button.tsx 無過渡)。
            // 原 transition-all 連外框與停用底色一起過渡。陰影升級不在 2026-09-26 同意範圍(motion.spec.md「不在本規則」),維持 150ms。
            'transition-shadow duration-150 motion-reduce:duration-0',
            // Hover:border 升 hover 階(light mode 淺一階 lift,= Button primary hover 變色邏輯)
            // + elevation 陰影。2026-07-06 修語:原註解寫「加深」但 primary-hover 比 base 淺,
            // 措辭與 token 相反 — token 不遷就錯註解,註解修正。
            'hover:border-primary-hover hover:[box-shadow:var(--elevation-100)]',
            // Active(按壓拖曳):深一階 primary-active(= Button active 邏輯 button.tsx active:*-active
            // 對照組;原誤用 hover 階 = 全 DS 唯一 active-用-hover 偏移,2026-07-06 雙向全掃修正)
            'active:cursor-grabbing active:border-primary-active active:[box-shadow:var(--elevation-200)]',
            // Focus(2026-09-07 C6 修):原本是「跟 hover 同視覺,不加 ring 或 halo」——
            // 但把手**平常就是藍邊**(上面 `border-2 border-primary`),聚焦只換成 primary-hover,
            // 實測兩色的對比只有 **1.46:1(淺)/ 1.33:1(深)**:等於看不出來,
            // 而且與 hover 完全同色 —— 鍵盤使用者分不出「我在這裡」與「滑鼠經過」。
            // WCAG 2.4.7 要的是**看得見**的焦點指示;把手是可操作元件,依 focus-canonical
            // 問題一「可操作 → 必須畫」,而且它不屬「明確不用畫框」四類的任何一類。
            // 改法是**拿掉 outline-none**,讓全域外描邊畫上去(元件不需要自己寫任何東西)。
            //
            // 2026-09-07 再修:連 「focus-visible:border-primary-hover」 一起刪。
            // 留著的話同一顆把手上會有**兩個**焦點指示(外描邊 + 邊框變色),
            // 違反 focus-canonical「一個項目只有一個指示器」;而且那個變色與 hover 同色,
            // 反而讓「鍵盤在這裡」與「滑鼠經過」看起來一樣。
            // 上面的 `hover:border-primary-hover` 保留 —— 它表達的是 hover,那是另一件事。
            // Disabled:border 跟 Range 一起退成 border(n-5),bg 沉回 canvas(不透明背景色)
            'data-[disabled]:cursor-not-allowed data-[disabled]:border-border data-[disabled]:bg-canvas',
            'data-[disabled]:hover:[box-shadow:none]',
          )}
          // 名稱:consumer 的 aria-label > Field 標籤 > 各把手自己的「最小 / 最大」(slider.spec.md「A11y 預設」)
          {...thumbNameProps(i)}
          // 說明與錯誤接在 role=slider 上;WAI-ARIA 1.2 的 slider 不支援 aria-required,不帶
          aria-describedby={fieldCtx?.descriptionId}
          aria-invalid={fieldCtx?.invalid || undefined}
          aria-errormessage={fieldCtx?.invalid ? fieldCtx.errorId : undefined}
          // 指標按軌道 / 把手時 Radix 1.3 自己 focus() 把手(程式聚焦)→ Chromium 判 :focus-visible、滑鼠一按就畫框(BL-106 全 DS 實測抓到);
          // 掛 pointerFocusGuard:按著指標時落下的焦點不畫框(全域外描邊寫 `:focus-visible:not([data-pointer-focus])`),鍵盤 Tab / 方向鍵照畫。
          // Radix 1.6 自己改成 `focus({ focusVisible: false })`,同一個意思(lib/pointer-focus-guard.ts 第三個差異)
          onPointerDown={pointerFocusGuard.onPointerDown}
          onFocus={pointerFocusGuard.onFocus}
          onKeyDown={pointerFocusGuard.onKeyDown}
          onBlur={pointerFocusGuard.onBlur}
        />
      ))}
    </SliderPrimitive.Root>
  )
})
Slider.displayName = 'Slider'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const sliderMeta = {
  component: 'Slider',
  family: null, // self-contained(對齊 spec;同 rating.tsx 慣例),
  variants: {},
  // size 只控容器外高,對齊 Field family h-field-*(md density:28/32/36px,uiSize.css)。
  // track 厚度 / thumb 直徑固定不隨 size 變,故無 iconSize / typography。
  // fieldHeight key 對齊 compile-stories.mjs 消費 schema(同 Button/Checkbox/Switch)。
  sizes: {
    sm: { fieldHeight: 28, when: 'Toolbar / inline 編輯' },
    md: { fieldHeight: 32, when: '預設 — Form / cell inline edit' },
    lg: { fieldHeight: 36, when: 'Marketing hero 互動' },
  },
  states: ['default', 'hover', 'active', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-disabled', 'bg-primary', 'bg-secondary', 'bg-on-emphasis', 'bg-canvas'],
    fg: [],
    ring: [],
  },
} as const

export { Slider, sliderRootVariants }
