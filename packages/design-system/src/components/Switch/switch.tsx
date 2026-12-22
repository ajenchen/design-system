// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import * as React from 'react'
import * as SwitchPrimitives from '@radix-ui/react-switch'
import { Check } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant } from '@/design-system/components/Field/field-types'
import { fieldFramelessValueProps, useFieldContext, useFieldSurface, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldSize } from '@/design-system/components/Field/field-context'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { fieldRowPaddingY, fieldWrapperStyles } from '@/design-system/components/Field/field-wrapper'
import { BooleanValueIcon, useBooleanValueLabel } from '@/design-system/components/SelectionControl/boolean-value'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { hasSlotContent } from '@/design-system/lib/slot-content'

/**
 * Switch — 開關控件
 *
 * ── 結構 ──
 *   Track（pill 形容器）→ Thumb（白色圓 + 2px border + check icon）
 *   Track 寬 = 2 × 高，thumb 直徑 = track 高度
 *
 * ── 尺寸（sm = md）──
 *   sm/md: track 20×40, thumb 20, 白色圓 16, check 12（= checkbox sm/md）
 *   lg:    track 24×48, thumb 24, 白色圓 20, check 16（= checkbox lg）
 *
 * ── 視覺狀態 ──
 *   OFF: track border (neutral-5), thumb 白色 + 2px border-border(neutral-5,與 OFF track 同色)無 check
 *   ON:  track primary, thumb 白色 + 2px primary border + primary check icon
 *   disabled: opacity-disabled（整體透明度）
 *   readOnly(standalone): 視覺同一般態，但 pointer-events-none + aria-readonly
 *   readOnly(Field 內): 渲染 readonly 灰框 + 勾/叉 icon(2026-06-12 拍板,= Input readonly 同視覺語言)
 *
 * ── label / description / readOnly ──
 * Switch 可以透過 `label` 和 `description` props 在元件內直接渲染一整列設定列(標題 + 說明在左、開關在列尾),
 * 樣式全部 codify 在元件內（text-body、foreground/fg-secondary、disabled 色、列高 = 欄位高）。
 *
 * 單獨使用時：
 *   <Switch label="啟用通知" description="收到新訊息時提醒" />
 *
 * Form 內使用（在 <Field> context 內）：
 *   <Field>
 *     <FieldLabel>啟用通知</FieldLabel>
 *     <Switch />                      ← label/description prop 會被自動忽略
 *     <FieldDescription>收到新訊息時提醒</FieldDescription>
 *   </Field>
 *
 * Field context 透過 useFieldContext() 偵測，避免雙層 label。
 *
 * readOnly 模式：
 *   <Switch readOnly checked={true} label="..." />
 *   standalone:視覺維持 ON/OFF 正確狀態,但無法互動、不在 tab order 內、寫入 aria-readonly。
 *   Field 內:渲染 readonly 灰框 + 勾/叉 icon(不渲染 toggle;見 forwardRef 內 readonly 分支)。
 *   與 disabled 的差異：readonly 不降色（可讀），disabled 降色（弱化）。
 */

const switchVariants = cva(
  [
    'group peer inline-flex shrink-0 cursor-pointer items-center rounded-full',
    // @hover-transition-allow: 這條過渡的主人是 checked ↔ unchecked 的狀態切換(Ant / Material 的核取框與切換鈕同樣會動),
    //   不是 hover;而且它是控件大小的點目標,不是指標掃過去的列面。hover 一律瞬間的規則見 tokens/motion/motion.spec.md。
    'transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:opacity-disabled',
    // readOnly：鎖定互動但視覺正常
    'data-[readonly=true]:pointer-events-none data-[readonly=true]:cursor-default',
    // OFF → ON 背景色
    'data-[state=unchecked]:bg-border',
    'data-[state=checked]:bg-primary',
    // 選中之上的 hover = 同色相升 hover 階(2026-07-06 user 掃出 Switch 是「藍色選中家族」
    // 唯一漏網:Checkbox checked hover 早有同款、Ant Switch checked hover = colorPrimaryHover
    // 源碼實錘;順修 meta states 宣稱 'hover' 但 code 原本零 hover 樣式的 claim-vs-code 落差)。
    // unchecked hover:border(n-5)→ border-hover(n-6)深一階,對齊 Checkbox 未選 hover
    // 加深一階慣例 + Ant unchecked hover(colorTextTertiary 加深)同方向。
    // `disabled:` 前綴把 hover 升階擋掉:Radix 的 disabled Switch 是 `<button disabled>`,
    // 而 `:disabled` 不會關掉 `:hover` —— 沒擋的話停在一個「按不動」的 Switch 上 track 仍會變深,
    // 等於用視覺回饋承諾了一個不存在的互動。Checkbox 早有同款守衛(`checkbox.tsx:36`
    // `disabled:hover:border-transparent`),Ant Switch 也是 `&:hover:not(&-disabled)`。
    'data-[state=unchecked]:hover:bg-border-hover disabled:data-[state=unchecked]:hover:bg-border',
    'data-[state=checked]:hover:bg-primary-hover disabled:data-[state=checked]:hover:bg-primary',
    // readOnly 同一道守衛(switch.spec.md 狀態表 Readonly 列「hover 不升階」):上面 `data-[readonly=true]:pointer-events-none`
    // 只擋直接指到 track;指標停在外層 <label htmlFor> 上時,HTML 讓被標記的控件一起進入 :hover,track 照樣升階。
    // 外圈白邊是透出的 track(見 Thumb 註解),釘住 track 就一起釘住。寫法與 checkbox.tsx / radio-group.tsx 同一組。
    'data-[readonly=true]:enabled:data-[state=unchecked]:hover:bg-border',
    'data-[readonly=true]:enabled:data-[state=checked]:hover:bg-primary',
  ],
  {
    variants: {
      size: {
        sm: 'h-5 w-10',   // 20×40
        md: 'h-5 w-10',   // 20×40
        lg: 'h-6 w-12',   // 24×48
      },
    },
    defaultVariants: { size: 'md' },
  }
)

const SPECS: Record<string, { thumb: number; check: number; checkStroke: number }> = {
  // checkStroke:16px 以下 icon 視覺不夠顯眼 → 加粗 stroke 補償(跟 Checkbox 共用原則,
  // 見 checkbox.tsx 的 checkStrokeWidth 註解)。12px 用 3.5(render ≈ 1.75px 線寬,比 Lucide
  // 預設的 1px render 明顯更粗,視覺跟 16px 預設 stroke 的 1.33px 有足夠區別),16px 用 2.5
  // (render ≈ 1.67px,比預設 1.33px 稍粗讓 toggle check 夠顯眼)。跨 size 配對值由 checkbox.tsx 共用。
  // 2026-05-18 簡化 per user 視覺證 + Checkbox 同步(3.5 → 3 sm/md):effective render 差
  // 0.08px 視覺看不出,保留 compensation 主旨但不過度差異化。
  // 2026-07-04 刪 dead field translate:整檔零消費,實際位移 SSOT = Thumb className
  // translate-x-5(20px)/ translate-x-6(24px)(見下方 Thumb),消除雙住所漂移風險。
  sm: { thumb: 20, check: 12, checkStroke: 3 },
  md: { thumb: 20, check: 12, checkStroke: 3 },
  lg: { thumb: 24, check: 16, checkStroke: 2.5 },
}

export interface SwitchProps
  // asChild / children 從公開型別 Omit(2026-07-18 決策2):Switch 固定 anatomy —
  // 恆渲染 Thumb + BooleanValueIcon,非 Slot host;children 被固定 Thumb 靜默覆蓋,
  // asChild(Radix Slot 單子節點)破壞 track/thumb 結構(CLAUDE.md 失敗記憶「asChild ? Slot」)。
  // 對齊 Checkbox 同款收窄(sibling selection control)。
  extends Omit<React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>, 'asChild' | 'children'>,
    VariantProps<typeof switchVariants> {
  /**
   * Inline label。提供時 Switch 自動包一個 <label> 並連結 htmlFor，
   * 套用 text-body / text-foreground / disabled 色 的 codified 樣式。
   * 在 <Field> context 內時此 prop 會被忽略（由 FieldLabel 接管）。
   */
  label?: React.ReactNode
  /**
   * Inline description（secondary 文字）。須與 label 搭配使用，
   * 單獨設定 description 無效果。套用 text-body / text-fg-secondary 樣式。
   * 在 <Field> context 內時此 prop 會被忽略（由 FieldDescription 接管）。
   */
  description?: React.ReactNode
  /**
   * readonly 模式:standalone = 鎖定互動但維持 ON/OFF 視覺;Field 內 = 灰框 + 勾/叉 icon。
   * 與 disabled 的差異:readonly 不降色(可讀),disabled 降色(弱化)。
   * DataTable cell 非編輯態用 mode="view"(勾/叉 icon),非 readOnly。
   */
  readOnly?: boolean
  /**
   * Field mode(2026-05-05 Phase B3 align):
   *   edit     — 一般可互動 Switch(預設)
   *   view  — **純展示**:渲染 勾/叉 icon(無互動 primitive、無 input chrome);
   *              對齊 Carbon read-only / DataTable boolean cell。
   *              `view` 完全無 toggle 形體;`readonly` 視場景(field-types.ts)。
   *   readonly — standalone 同 readOnly prop(保留視覺鎖互動);Field 內 = 灰框 + 勾/叉 icon
   *   disabled — 同 disabled prop
   */
  mode?: FieldMode
  /**
   * Visual chrome — Switch 本體無 input wrapper variant,本 prop 對 Switch 主體無視覺影響;
   * 為對齊 Field 4-mode + chrome 透傳契約而保留(M19 一致性)。
   */
  variant?: FieldVariant
}

/** 開發環境提醒只講一次(同一頁多顆誤用的 Switch 不洗版) */
let warnedLabelInField = false

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  SwitchProps
>(
  (
    {
      className,
      size,
      label,
      description,
      readOnly = false,
      disabled: disabledProp,
      mode,
      // chrome 對 Switch 主體無視覺影響(無 input wrapper)— 接收純為 prop 一致性;destructure 防 leak 到 DOM。
      variant: _chrome,
      checked: checkedProp,
      defaultChecked: defaultCheckedProp,
      onCheckedChange,
      id: idProp,
      ...props
    },
    ref
  ) => {
    const sizeKey = size ?? 'md'
    const spec = SPECS[sizeKey]

    // Field context 偵測：在 Field 內時忽略自己的 label/description，避免雙層
    // 2026-05-31 #35:hooks(useFieldContext / useId)必在任何 conditional return 前呼叫(Rules of Hooks)。
    // 原 mode='view' early return 寫在 hooks 之上 → runtime 切 mode 會 hook count 不一致 crash;已下移至 hooks 後。
    const fieldCtx = useFieldContext()
    // 2026-06-08 SSOT:<Field disabled>/<Field mode> cascade(原 disabled/mode 直傳 prop,漏 fieldCtx)
    const disabled = useResolvedFieldDisabled(disabledProp)
    const resolvedMode = useResolvedFieldMode({ mode, disabled, readOnly })
    const effectiveReadOnly = readOnly || resolvedMode === 'readonly'
    // mode='disabled' 直傳(無 Field ctx 的 cell 場景)必須落到真 disabled chrome(同 Checkbox 2026-06-12 修)
    const effectiveDisabled = disabled || resolvedMode === 'disabled'
    // readonly 灰框 size:走 SSOT resolver(傳了 fallback 'md':prop > Field 明確指定的 size > 所在區域的預設尺寸(區域清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)> 'md',
    // 不接表格尺寸;field-context.ts useResolvedFieldSize,順序住 field-controls.spec.md「Field context cascade」表 size 列)
    const resolvedBoxSize = useResolvedFieldSize(size ?? undefined, 'md') as 'sm' | 'md' | 'lg'
    const insideField = fieldCtx?.hasFieldWrapper === true
    // 「沒有框的值」記號只給直接放在 Field 裡的開關。當 InlineEdit 的檢視委派(renderRead,例:editable={false} 鎖定的布林值)時,
    // 值的位置已由 InlineEdit 的檢視幾何給到框內字線,再掛記號會被 Field 多內縮一次(2026-12-08 BL-355;inline-edit.spec.md「editable 閘」)
    const fieldSurface = useFieldSurface()
    const framelessInField = insideField && fieldSurface !== 'inline-edit'
    const effectiveLabel = insideField ? undefined : label
    const effectiveDescription = insideField ? undefined : description

    // 水平 Field 裡的開關跟其他控件同起點,不自動靠右(2026-10-21 S1 甲;switch.spec.md「設定列 vs 水平 Field」)。
    // 一列一個開關的設定列改用自帶標題的 <Switch label description>(下方 label 分支:標題在左、開關在列尾)。
    // Field 會忽略自帶的 label / description(field.spec.md「Primitive 的 Field-aware 行為」:誤傳時「開發環境可 warn」)。
    if (process.env.NODE_ENV !== 'production' && insideField && (hasSlotContent(label) || hasSlotContent(description)) && !warnedLabelInField) {
      warnedLabelInField = true
      dsDevWarn('switch/label-inside-field', '[Switch] 在 <Field> 裡傳 label / description 會被忽略(由 FieldLabel / FieldDescription 接管);一列一個開關的設定列請改用不包 Field 的 <Switch label description>。')
    }
    // 自帶標題時讀屏名稱 = 標題、說明 = 描述(不把說明併進名稱);consumer 自己傳了名稱就不蓋掉
    const ownTitleId = React.useId()
    const ownDescId = React.useId()
    const consumerNamed = (props as { 'aria-label'?: string })['aria-label'] != null || (props as { 'aria-labelledby'?: string })['aria-labelledby'] != null

    // Id 連結：優先使用 prop，再退到 Field context 的 id，最後用 useId 生成
    const generatedId = React.useId()
    const inputId = idProp ?? fieldCtx?.id ?? generatedId

    // 2026-07-04 修:view / readonly-in-Field 分支的裸 span/div 原丟棄剩餘 props
    // (id/data-*/aria-*)且不轉發 forwardRef ref → consumer 的 aria-label 等靜默失效。
    // 抽出 Radix 專屬 non-DOM props,其餘 DOM props 於兩分支 spread 轉發(與 Checkbox/
    // RadioGroup 同修);edit 主路徑不受影響(rootEl 仍 spread 完整 props)。
    const {
      required: _required,
      name: _name,
      value: _value,
      asChild: _asChild,
      children: _children,
      ...restDomProps
      // asChild/children 已從 SwitchProps 型別 Omit(見型別註解);此處 cast 保留 runtime strip
      // (防 any-cast consumer 洩漏到 primitive),與 RadioGroup 同款防禦。
    } = props as SwitchProps & { asChild?: boolean; children?: React.ReactNode }

    // Wrapper 持有 dual-mode 狀態，讓 edit toggle 後改成 view / Field readonly
    // 仍顯示當前值；否則 Radix 內部 uncontrolled state 無法被非 Root 分支讀取。
    const isControlled = checkedProp !== undefined
    // view 態的讀屏字(是 / 否)經 I18nProvider `boolean-value`,與 Checkbox 同一份(hook 必在 view early return 之前)
    const booleanValueLabel = useBooleanValueLabel()
    const [resolvedChecked, setResolvedChecked] = useControllable<boolean>({
      value: checkedProp,
      defaultValue: defaultCheckedProp ?? false,
    })

    // form.reset() 不發 checked-change event；wrapper 持有 uncontrolled SSOT 後需回復初始值。
    const innerRef = React.useRef<HTMLButtonElement | null>(null)
    React.useEffect(() => {
      if (isControlled) return
      const form = innerRef.current?.form
      if (!form) return
      const handleReset = () => setResolvedChecked(defaultCheckedProp ?? false)
      form.addEventListener('reset', handleReset)
      return () => form.removeEventListener('reset', handleReset)
    }, [defaultCheckedProp, isControlled, resolvedMode, setResolvedChecked])
    const setRef = React.useCallback((element: HTMLButtonElement | null) => {
      innerRef.current = element
      if (typeof ref === 'function') ref(element)
      else if (ref) (ref as React.MutableRefObject<HTMLButtonElement | null>).current = element
    }, [ref])

    // ── mode='view'(下移至所有 hooks 之後,per #35 Rules of Hooks)──────────
    // 純展示模式:無互動 toggle、渲染 Check / X icon。與 Checkbox view 對齊(同 boolean primitive,
    // 共用 SelectionControl/boolean-value.tsx SSOT — 勾/叉 icon + 中性 foreground 色)。
    if (resolvedMode === 'view') {
      const isChecked = resolvedChecked
      const viewAriaLabel = (restDomProps as { 'aria-label'?: string })['aria-label'] ?? booleanValueLabel(isChecked)
      return (
        <span
          {...restDomProps}
          // 沒有框的值:在 Field 裡掛記號,水平排閱讀情境由 Field 內縮到框內字線(field.spec.md「閱讀情境」)
          {...fieldFramelessValueProps(framelessInField)}
          ref={ref as React.Ref<HTMLSpanElement>}
          role="img"
          aria-label={viewAriaLabel}
          className={cn('inline-flex', className)}
        >
          <BooleanValueIcon checked={isChecked} size={resolvedBoxSize} />
        </span>
      )
    }

    // ── mode='readonly' in Field(2026-06-12 拍板「灰框 + 勾/叉」,與 Checkbox 同款;2026-07-09 glyph → Check/X icon)──
    // Field 內 readonly boolean = fieldWrapperStyles readonly 灰框(= Input readonly 同源)
    // + 勾/叉 icon 值語言;standalone readOnly(settings list)維持原樣鎖互動。詳 checkbox.tsx 同段註解。
    if (effectiveReadOnly && insideField) {
      const isChecked = resolvedChecked
      const boxSize = resolvedBoxSize
      return (
        <div
          {...(restDomProps as React.HTMLAttributes<HTMLDivElement>)}
          ref={ref as React.Ref<HTMLDivElement>}
          role="switch"
          aria-checked={isChecked}
          aria-readonly="true"
          aria-labelledby={fieldCtx?.labelId}
          aria-invalid={fieldCtx?.invalid || undefined}
          data-readonly="true"
          // Field 家族控件宿主標記:唯讀焦點只認鍵盤的判斷靠它(lib/pointer-focus-guard.ts isInReadonlyField;同 checkbox.tsx)
          data-field-mode="readonly"
          tabIndex={0}
          className={cn(
            fieldWrapperStyles({ size: boxSize, mode: 'readonly', variant: 'default' }),
            className,
          )}
        >
          <BooleanValueIcon checked={isChecked} size={boxSize} />
        </div>
      )
    }

    const rootEl = (
      <SwitchPrimitives.Root
        id={inputId}
        className={cn(switchVariants({ size }), className)}
        ref={setRef}
        disabled={effectiveDisabled}
        checked={resolvedChecked}
        onCheckedChange={(next) => {
          setResolvedChecked(next)
          onCheckedChange?.(next)
        }}
        aria-readonly={effectiveReadOnly || undefined}
        data-readonly={effectiveReadOnly || undefined}
        tabIndex={effectiveReadOnly ? -1 : undefined}
        aria-labelledby={hasSlotContent(effectiveLabel) && !consumerNamed ? ownTitleId : undefined}
        aria-describedby={hasSlotContent(effectiveLabel) && hasSlotContent(effectiveDescription) ? ownDescId : fieldCtx?.descriptionId}
        // 沒有框的值:在 Field 裡掛記號,水平排閱讀情境由 Field 內縮到框內字線(field.spec.md「閱讀情境」)
        {...fieldFramelessValueProps(framelessInField)}
        {...props}
        // 2026-07-05 D4 修:readOnly 鎖互動補 label 繞道 — <label htmlFor> 的 synthetic click
        // 不是 pointer event,cva pointer-events-none 攔不到,點 label 文字仍 toggle。
        // preventDefault 讓 Radix composeEventHandlers(checkForDefaultPrevented)跳過內部 toggle;
        // 必列在 {...props} 之後才不被 consumer onClick 覆蓋(與 Checkbox/RadioGroupItem 同修)。
        onClick={(event) => {
          if (effectiveReadOnly) {
            event.preventDefault()
            return
          }
          props.onClick?.(event)
        }}
      >
        <SwitchPrimitives.Thumb
          className={cn(
            // **那圈 2px 邊直接透出 track,不再用「跟 track 同色」去模擬(2026-09-11 root-layer 修法)**。
            // 舊做法:邊框色 = track 色。它在三種情況會破:
            //   (1) hover — track 升階、邊框沒跟(user 截圖的那圈灰邊)
            //   (2) **dark mode** — 邊框色是白 25%,而 `background-clip` 預設 border-box 會把 thumb 自己的白底
            //       鋪到邊框底下 → 白疊白、邊框消失。像素實測:白圓視覺寬度 light 15.5px vs **dark 19.5px**,
            //       而 spec.md 的尺寸表要求白色圓 16px —— dark mode 一直是壞的,跟 hover 無關。
            //   (3) 非白底的容器上,rest 態就會露環(邊框疊在白 thumb 上、track 疊在容器底色上,兩者只有白底時才相等)
            // 新做法:`bg-clip-padding` 讓白底停在 padding box、`border-transparent` 讓那 2px 直接顯示 track 本身。
            // 於是「邊框與 track 同色」不再是需要維護的巧合,而是**幾何上必然成立** —— 任何 theme、任何 hover 階、任何容器底色。
            'pointer-events-none flex items-center justify-center rounded-full bg-on-emphasis bg-clip-padding border-2 border-transparent',
            'transition-all duration-150 motion-reduce:duration-0',
            'data-[state=unchecked]:translate-x-0',
            sizeKey === 'lg' ? 'data-[state=checked]:translate-x-6' : 'data-[state=checked]:translate-x-5',
          )}
          style={{ width: spec.thumb, height: spec.thumb }}
        >
          {/* Check icon — Radix Thumb inherits data-state from Root */}
          <Check
            size={spec.check}
            strokeWidth={spec.checkStroke}
            className="text-primary opacity-0 transition-opacity duration-150 motion-reduce:duration-0 group-data-[state=checked]:opacity-100"
            aria-hidden
          />
        </SwitchPrimitives.Thumb>
      </SwitchPrimitives.Root>
    )

    // 無 label → 只渲染 switch 本體
    if (!hasSlotContent(effectiveLabel)) return rootEl

    // 有 label → 包 <label> + codified 樣式 = 一列設定列(item anatomy:[content: 標題 + 說明] [suffix: 開關])
    // Switch 慣例：label 在左、switch 在列尾（對齊 iOS / Polaris / Material 標準;2026-10-21 S1 甲)
    // label 行第一行對齊 switch 中線：容器用 items-start + switch 包一行高格子(line-slot,styles/base.css)
    // 整列 `flex`(不是 inline-flex):撐滿父層 → 開關在列尾、點列上任何地方都切換(S1 甲「整列可點」),
    // 父層若是 items-start 的 flex 欄,要讓這一列撐開(switch.spec.md「label / description 整合」)。
    // 單行列高 = 欄位高(2026-10-27 Q6 甲):上下內距 = fieldRowPaddingY,與 SelectionItem(Checkbox / Radio 選項列)同一個公式。
    return (
      <label
        htmlFor={inputId}
        // 2026-07-05 D4 修:readOnly 時在 label 端取消 synthetic activation(第一道防線;
        // Root onClick guard 為第二道 — 兩道對齊 finding suggestion 防 consumer 自寫 label 繞過)。
        onClick={(event) => {
          if (effectiveReadOnly) event.preventDefault()
        }}
        className={cn(
          'flex items-start gap-3 select-none',
          fieldRowPaddingY[sizeKey],
          // 容器設跟標籤同一字級,下方 h-[1lh] 的 1lh 才是標籤那一行的行高(同 selection-item.tsx「容器設 text-body / text-body-lg 建立 1lh context」)。
          // 2026-10-27 前沒設,1lh 取的是外層字級:外層 16/24 時開關比標籤第一行中線低 1.5px(外層 14/21 時剛好 0 —— 對不對齊取決於別人家的字級)。
          sizeKey === 'lg' ? 'text-body-lg' : 'text-body',
          effectiveDisabled ? 'cursor-not-allowed' : effectiveReadOnly ? 'cursor-default' : 'cursor-pointer'
        )}
      >
        {/* Label↔desc gap typography-mode-aware:
            sm/md = reading(body+body 14/1.5),lg = reading-lg(body-lg+body 14/1.5) */}
        <span
          className={cn(
            'flex-1 min-w-0 flex flex-col',
            sizeKey === 'lg'
              ? 'gap-[var(--item-gap-label-desc-reading-lg)]'
              : 'gap-[var(--item-gap-label-desc-reading)]',
          )}
        >
          <span
            id={ownTitleId}
            className={cn(
              // Reading mode 字級:lg → text-body-lg (16px),sm/md → text-body (14px)
              sizeKey === 'lg' ? 'text-body-lg' : 'text-body',
              effectiveDisabled ? 'text-fg-disabled' : 'text-foreground'
            )}
          >
            {effectiveLabel}
          </span>
          {hasSlotContent(effectiveDescription) && (
            <span
              id={ownDescId}
              className={cn(
                effectiveDisabled ? 'text-fg-disabled' : 'text-fg-secondary'
              )}
              // Reading mode description:**最小 14px**(spec 14→14px, 16→14px),lh 預設 1.5。
              // 用 inline style 直接繞過 tailwind-merge 對 text-body / text-fg-* 的潛在衝突。
              style={{ fontSize: 'var(--font-body-size)' }} // @token-registry-ok: 值就是字級 token,理由見上一行註解(tailwind-merge 衝突)
            >
              {effectiveDescription}
            </span>
          )}
        </span>
        {/* 一行高格子(styles/base.css `line-slot`,element-anatomy.spec.md「第一行中線」)+ 不縮:開關對標籤第一行中線。
            @row-slot-handcraft-allow: Field 控件的第一行對齊格(開關只對第一行;Checkbox / Radio 經 SelectionItem 跟前綴同一條線),不是清單列的前綴 / 列尾,不消費 ItemPrefix */}
        <span className="line-slot shrink-0">
          {rootEl}
        </span>
      </label>
    )
  }
)
Switch.displayName = SwitchPrimitives.Root.displayName

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const switchMeta = {
  component: 'Switch',
  family: null, // self-contained primitive(對齊 spec frontmatter self-contained + 正文「定位」的 Layout Family 那句;非 Family 4)
  variants: {

  },
  sizes: {
    sm: { fieldHeight: 28, iconSize: 12, typography: 'body' },
    md: { fieldHeight: 32, iconSize: 12, typography: 'body' },
    lg: { fieldHeight: 36, iconSize: 16, typography: 'body-lg' },
  },
  // 2026-07-04 修 stale meta:移除 'active' — switchVariants / Thumb 無 active-state 樣式
  // (cva 只有 unchecked/checked/disabled/readonly/focus-visible;對照 checkboxMeta 正確不含 active)
  // 'checked' = ON 持續態(bg-primary;2026-07-07 meta 詞彙統一補列,toggle 家族用 'checked')
  states: ['default', 'hover', 'checked', 'focus-visible', 'disabled'],
  tokens: {
    // 2026-07-04 補齊漏列:bg-border = OFF track(cva data-[state=unchecked]:bg-border)、
    // bg-on-emphasis = Thumb 白圓(Thumb className)— 兩者 code 實際消費,meta 原漏列
    bg: ['bg-border', 'bg-on-emphasis', 'bg-primary'],
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground', 'text-primary'],
    ring: ['--ring'],
  },
  defaultSize: 'md',
} as const

export { Switch, switchVariants }
