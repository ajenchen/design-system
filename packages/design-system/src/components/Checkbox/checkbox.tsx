import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import type { FieldMode, FieldVariant } from "@/design-system/components/Field/field-types"
import { fieldFramelessValueProps, useFieldContext, useFieldControlIdentity, useFieldSurface, useOwnFieldLabelId, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldSize } from "@/design-system/components/Field/field-context"
import { useControllable } from "@/design-system/hooks/use-controllable"
import { isFormResetting, useFormReset } from "@/design-system/hooks/use-form-reset"
import { fieldWrapperStyles, ReadonlyFormValue } from "@/design-system/components/Field/field-wrapper"
import { SelectionItem } from "@/design-system/components/SelectionControl/selection-item"
import type { RowTextKind } from "@/design-system/patterns/element-anatomy/item-anatomy"
import { BooleanValueIcon, useBooleanValueLabel } from "@/design-system/components/SelectionControl/boolean-value"
import type { LucideIcon } from "lucide-react"
import type { AvatarData } from "@/design-system/components/Avatar/avatar"
import { CheckboxGroupContext } from "./checkbox-group"
import type { CategoricalHue } from "@/design-system/tokens/categorical-color"
import { CHECKBOX_BOX_CLASS, CHECKBOX_BOX_SIZE, CHECKBOX_INDICATOR_CLASS, COLORED_CHECKBOX_CLASS, CheckboxGlyphs, coloredCheckboxVars } from "./checkbox-box"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { hasSlotContent } from '@/design-system/lib/slot-content'

// ── Variants ────────────────────────────────────────────────────────────────
// 靜止與停用住 `checkbox-box.tsx`(選單列裡的狀態指示共用);這裡加上只有真的勾選框會遇到的滑過與唯讀。

const checkboxVariants = cva(
  [
    ...CHECKBOX_BOX_CLASS,
    'hover:border-border-hover',
    'data-[state=checked]:hover:bg-primary-hover data-[state=checked]:hover:border-primary-hover',
    'data-[state=indeterminate]:hover:bg-primary-hover data-[state=indeterminate]:hover:border-primary-hover',
    'disabled:hover:border-transparent',
    // readOnly：鎖定互動但維持 checked/unchecked 視覺
    'data-[readonly=true]:pointer-events-none data-[readonly=true]:cursor-default',
    // readOnly × hover:每個勾選狀態釘在**自己的**靜止值,不升 hover 階(checkbox.spec.md「狀態」表 readonly 列)。
    // pointer-events-none 擋不住:指標停在 SelectionItem 的 <label for> 上時,HTML 讓被標記的控件一起進入 :hover。
    // 原本只有一條 「data-[readonly=true]:hover:border-border」:bg 沒釘、已勾選的框與它同特異度且排在後面 → 滑過 label
    // 仍轉 primary-hover;而且 border-border 是「未勾選」的靜止值,就算贏了也會把已勾選的框變灰。
    // 寫法同本檔 disabled 守衛(`disabled:hover:border-transparent`)與 switch.tsx 的 `disabled:data-[state=…]:hover:`。
    // `enabled:`:readOnly 與 disabled 同時成立時靜止外觀本來就是 disabled,hover 交給 disabled 自己的規則,這裡不搶。
    'data-[readonly=true]:enabled:data-[state=unchecked]:hover:border-border',
    'data-[readonly=true]:enabled:data-[state=checked]:hover:border-primary',
    'data-[readonly=true]:enabled:data-[state=indeterminate]:hover:border-primary',
  ],
  { variants: { size: CHECKBOX_BOX_SIZE }, defaultVariants: { size: 'md' } }
)

/** 類別色的滑過與唯讀(靜止那幾條 = `COLORED_CHECKBOX_CLASS`;說明見該檔「類別色」段) */
const COLORED_CHECKBOX_LIVE_CLASS = [
  'hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[state=checked]:hover:bg-[var(--checkbox-accent-hover)] data-[state=checked]:hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[state=indeterminate]:hover:bg-[var(--checkbox-accent-hover)] data-[state=indeterminate]:hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[readonly=true]:enabled:data-[state=unchecked]:hover:border-[color:var(--checkbox-accent)]',
  'data-[readonly=true]:enabled:data-[state=checked]:hover:bg-[var(--checkbox-accent)] data-[readonly=true]:enabled:data-[state=checked]:hover:border-[color:var(--checkbox-accent)]',
  'data-[readonly=true]:enabled:data-[state=indeterminate]:hover:bg-[var(--checkbox-accent)] data-[readonly=true]:enabled:data-[state=indeterminate]:hover:border-[color:var(--checkbox-accent)]',
]

// ── Types ───────────────────────────────────────────────────────────────────

// asChild / children 從公開型別 Omit(2026-07-17 d9i6):Checkbox 有**固定 anatomy** —
// 內部恆渲染 Indicator(Check / Minus 兩子節點),非 Slot host。若保留 Radix `asChild`,
// consumer 傳入的元素會被 Radix Slot `React.Children.only` 因多子節點在執行期拋錯(失敗記憶索引
// 已 codify 此 asChild 多子節點 bug class);`children` 同理會被固定 Indicator 覆蓋。需自訂佈局
// 請用 `label` / `description` / `icon` / `avatar` 一級 props(內部自動包 SelectionItem)。
export interface CheckboxProps
  extends Omit<React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>, 'asChild' | 'children'>,
    VariantProps<typeof checkboxVariants> {
  /**
   * Inline label。提供時 Checkbox 自動透過 SelectionItem 包裝，
   * 套用 text-body / text-foreground / disabled 色 的 codified 樣式。
   * 在 <Field> context 內且不在 CheckboxGroup 內時，此 prop 會被忽略（由 FieldLabel 接管）；
   * CheckboxGroup 內每個 checkbox 的 label 是它自己的選項名，必保留
   * （同檔 shouldSuppressLabel = insideField && !insideGroup，AR50 anchor）。
   */
  label?: React.ReactNode
  /**
   * Inline description（secondary 文字）。須與 label 搭配使用。
   * 套用 text-body / text-fg-secondary 樣式。
   * 在 <Field> context 內且不在 CheckboxGroup 內時，此 prop 會被忽略（由 FieldDescription 接管）；
   * CheckboxGroup 內的 description 屬各選項自有，必保留（同 label 的 group 例外）。
   */
  description?: React.ReactNode
  /** 可選左側 icon(label 前)— 2026-06-12 M30 修:轉發 SelectionItem 既有 canonical 槽(selection-item.tsx jsDoc 為 SSOT;與 avatar 互斥)*/
  icon?: LucideIcon
  /** 可選左側 avatar(label 前)— 同上,SelectionItem 槽轉發 */
  avatar?: AvatarData
  /**
   * 說明那一行的字(item-anatomy.spec.md「兩種閱讀模式」;轉發 SelectionItem):預設 `"reading"` 閱讀 —— 說明是要讀完的句子;
   * 說明是辨認用的短資料(挑人時的信箱、職稱)傳 `"scanning"` 快速找。
   */
  readingMode?: RowTextKind
  /**
   * readonly 模式：鎖定互動但維持 checked/unchecked 視覺正確。
   * 與 disabled 的差異：readonly 不降色（可讀），disabled 降色（弱化）。
   * 用於表單 readonly 呈現、DataTable cell 非編輯態。
   */
  readOnly?: boolean
  /**
   * Field mode(2026-05-05 Phase B3 align):
   *   edit     — 一般可互動 checkbox(預設)
   *   view     — **純展示**:渲染 Check / X icon(true=勾 / false=叉,無互動 primitive、無 input chrome),CheckboxGroup 裡連選項名稱一起畫;
   *              DataTable boolean cell 同一場景。取代既有 BooleanDisplay。
   *   readonly — 同 readOnly prop:checkbox 視覺保留 + 鎖互動 + a11y readonly signal
   *   disabled — 同 disabled prop:降色 + 鎖互動
   */
  mode?: FieldMode
  /**
   * Visual chrome — checkbox 本體無 input wrapper variant,本 prop 對 checkbox 主體無視覺影響;
   * 為對齊 Field 4-mode + chrome 透傳契約而保留(M19 一致性)。
   */
  variant?: FieldVariant
  /**
   * 類別色(12 色相之一;沒傳 = 一般勾選框的主色)。只給「勾選框同時是顏色圖例」的情境用 —— 行事曆來源清單(勾 = 顯示這個來源的事件,
   * `CalendarEventSourceItem` 內部就是傳這個);一般表單的勾選不染色(checkbox.spec.md「類別色」)。框線、勾選後的底、滑過換成該色相,
   * 勾號 / 半選橫槓的顏色 = 類別色實心底的前景那一條(白 / 深分桶,與 Tag 實心款同一張表 `CAT_SOLID_TOKENS`;checkbox.spec.md「類別色」);停用照舊全滅。命名同 Tag / Avatar / CalendarEvent 的 `color`(類別色相)。
   */
  color?: CategoricalHue
}

// ── Component ───────────────────────────────────────────────────────────────

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(
  (
    {
      className,
      size,
      label,
      icon,
      avatar,
      readingMode,
      description,
      readOnly = false,
      disabled,
      mode,
      // chrome 對 Checkbox 主體無視覺影響(無 input wrapper)— 接收純為 prop 一致性;destructure 防 leak 到 DOM。
      variant: _chrome,
      color,
      // controllable checked triplet(2026-07-17 d26i0):於 wrapper 層取出,交由 useControllable 持有
      // resolved 值,供 edit / view / readonly 三分支共用。原本 view / readonly 分支各自讀 raw prop →
      // uncontrolled(只傳 defaultChecked)在 edit 態 toggle 後切 mode 會丟失目前值(Radix 內部狀態
      // wrapper 讀不到)。移出 props 後 edit 主路徑改由 checked={resolvedChecked} 受控(見下方 rootEl)。
      checked: checkedProp,
      defaultChecked: defaultCheckedProp,
      onCheckedChange,
      id: idProp,
      ...props
    },
    ref
  ) => {
    // 尺寸走共用解析(field-controls.spec.md「Field context cascade」size 列):自己的 size > Field > 所在區域 > 'md';不接表格尺寸。
    // 編輯、唯讀、純顯示同一個值 —— 放進 lg 的 Field,勾選框 / 開關跟著變大。
    const sizeKey = useResolvedFieldSize(size ?? undefined, 'md') as 'sm' | 'md' | 'lg'

    // Field context:Checkbox 單獨塞進 Field(binary toggle)時,忽略自己的 label 讓 FieldLabel 接管
    // 2026-05-31 #35:hooks(useFieldContext / useContext / useId)必在任何 conditional return 前呼叫(Rules of Hooks)。
    // 原 mode='view' early return 寫在 hooks 之上 → runtime 切 mode 會 hook count 不一致 crash;已下移至 hooks 後。
    //
    // **例外**:Checkbox 是 CheckboxGroup 的 child 時(multi-select 情境),**每個 checkbox
    // 的 label 是它自己的選項名**,FieldLabel 只是群組名稱 — 此時 label **必須保留**,
    // 不能被 Field context 吞掉。AR50 的根因就是這個 branch 之前誤把 group 內的 checkbox
    // label 全清空,導致 sheet 內 3 個 checkbox 沒 label。
    const fieldCtx = useFieldContext()
    const ownFieldLabelId = useOwnFieldLabelId()
    const checkboxGroupCtx = React.useContext(CheckboxGroupContext)
    const insideField = fieldCtx?.hasFieldWrapper === true
    const insideGroup = checkboxGroupCtx?.inGroup === true
    const shouldSuppressLabel = insideField && !insideGroup
    // 「沒有框的值」記號只給直接放在 Field 裡的單一勾選框;當 InlineEdit 的檢視委派(renderRead,例:editable={false} 鎖定的布林值)時
    // 值的位置已由 InlineEdit 的檢視幾何給,再掛記號會被 Field 多內縮一次(2026-12-08 BL-355;同 switch.tsx)
    const fieldSurface = useFieldSurface()
    const framelessInField = shouldSuppressLabel && fieldSurface !== 'inline-edit'
    const effectiveLabel = shouldSuppressLabel ? undefined : label
    const effectiveDescription = shouldSuppressLabel ? undefined : description

    // Id 連結
    //
    // ── 2026-04-21 bug fix ──
    // 原本:`idProp ?? fieldCtx?.id ?? generatedId`。
    // 在 Field 內 fieldCtx.id 存在,CheckboxGroup 所有 children 共用同一個 id →
    // 每個 checkbox 的 `<label htmlFor={sameId}>` 全指向第一個 checkbox →
    // **點任何 label 都只開關第一個 checkbox(real bug)**。
    //
    // 修法:group 內的 checkbox 強制用 generatedId(唯一),不沿用 Field id;
    //      solo in Field(binary toggle)才沿用 Field 的 id 讓 FieldLabel htmlFor 生效(同一格的第二個控件用自己的,見下方 inputId)。
    const generatedId = React.useId()

    // Field 的錯誤與必填(field.spec.md「驗證與 aria 屬性」)。只在成立時帶 key:明寫 undefined 會蓋掉 Radix 由 required 算出的 aria-required。
    // 群組裡的選項不帶必填 —— 必填是整組的,每格各帶會變成「每一項都要勾」(同 agent-panel.tsx 複選題)
    const fieldStateAria: React.AriaAttributes = {
      ...(fieldCtx?.invalid ? { 'aria-invalid': true, 'aria-errormessage': fieldCtx.errorId } : {}),
      ...(fieldCtx?.required && !insideGroup ? { 'aria-required': true } : {}),
    }

    // 2026-06-08 SSOT cascade:disabled + mode 經 resolver hook(原 raw prop → <Field disabled>/<Field mode="view"> 漏 cascade)
    const resolvedDisabled = useResolvedFieldDisabled(disabled)
    const resolvedMode = useResolvedFieldMode({ mode, disabled, readOnly })
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const identity = useFieldControlIdentity({ id: idProp ?? (insideGroup ? generatedId : undefined), ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] }, resolvedMode !== 'view' && !insideGroup)
    const inputId = identity.id ?? generatedId
    // mode='disabled'(如 DataTable disabled cell 直傳)必須落到真 disabled chrome —
    // 2026-06-12 修:原本只看 resolvedDisabled(prop/fieldCtx),mode='disabled' 無人消費
    // → disabled boolean cell 渲出可 focus 的正常外觀 checkbox(停用要看得出來、停不住焦點)
    const effectiveDisabled = resolvedDisabled || resolvedMode === 'disabled'
    // 明寫 mode="edit" 又寫 readOnly / disabled:照窄的那個鎖住(field-controls.spec.md「原生屬性與 mode」);兩個都寫是停用。
    const effectiveReadOnly = resolvedMode === 'readonly' || (readOnly && resolvedMode === 'edit' && !effectiveDisabled)

    // 2026-07-04 修:view / readonly-in-Field 分支的裸 span/div 原丟棄剩餘 props
    // (id/data-*/aria-*)且不轉發 forwardRef ref → consumer 的 aria-label 等靜默失效。
    // 抽出 Radix 專屬 form props(required/name/value 不可落到裸 span/div),其餘 DOM props 於兩分支
    // spread 轉發(與 Switch/RadioGroup 同修);edit 主路徑不受影響(rootEl 仍 spread 完整 props)。
    // (checked/defaultChecked/onCheckedChange 已於上方 top-level destructure 取出交 useControllable;
    //  asChild/children 已從 CheckboxProps 型別 Omit — 固定 anatomy 非 Slot host,見型別註解。)
    const {
      required: _required,
      name,
      form,
      value,
      ...restDomProps
    } = props

    // ── Resolved checked SSOT(controlled / uncontrolled dual-mode,2026-07-17 d26i0)──────────
    // 對齊 Input / Textarea 既有做法(useControllable 內部
    // resolved value + useFormReset)。修 view / readonly 分支原各自讀 raw prop 導致「uncontrolled
    // 切 mode 丟失目前值」的 dual-mode 缺口。controlled(傳 checked)時 useControllable 純 passthrough,
    // edit 行為 Δ=0。
    const isControlled = checkedProp !== undefined
    // view 態的讀屏字(是 / 否)經 I18nProvider `boolean-value`(hook 必在 view early return 之前)
    const booleanValueLabel = useBooleanValueLabel()
    const [resolvedChecked, setResolvedChecked, putBack] = useControllable<boolean | 'indeterminate'>({
      value: checkedProp,
      defaultValue: defaultCheckedProp ?? false,
    })

    const innerRef = React.useRef<HTMLButtonElement | null>(null)
    const defaultChecked = defaultCheckedProp ?? false
    useFormReset(innerRef, isControlled ? null : () => { if (putBack(defaultChecked)) onCheckedChange?.(defaultChecked) }, resolvedMode, form)
    // innerRef 供 useFormReset 問它在哪張表單,同時轉發 forwardRef ref。
    const setRef = useComposedRefs<HTMLButtonElement>(innerRef, ref)

    // 帶名稱的那一列:可以改、唯讀、停用、群組裡的檢視都是這一份,只換前面那一格。檢視沒有控件可以點,不給 controlId
    const optionRow = (control: React.ReactNode, name: React.ReactNode, controlId?: string) => (
      <SelectionItem
        control={control}
        label={name}
        description={effectiveDescription}
        icon={icon}
        avatar={avatar}
        readingMode={readingMode}
        htmlFor={controlId}
        disabled={controlId !== undefined && effectiveDisabled}
        size={sizeKey}
      />
    )

    // ── mode='view'(下移至所有 hooks 之後,per #35 Rules of Hooks)──────────
    // 純展示模式:無互動 primitive、渲染 Check / X / Minus icon(true=勾 / false=叉 / 部分勾選=橫槓,中性 foreground 色)。
    // boolean 值展示符號 SSOT = SelectionControl/boolean-value.tsx(勾/叉 icon + 中性色 + M22 世界級對照)。取代 BooleanDisplay。
    if (resolvedMode === 'view') {
      // a11y(2026-07-17 d10i2):BooleanValueIcon 帶 aria-hidden → 裸 span 在 a11y tree 無名,
      // 布林值對螢幕閱讀器完全消失。給 view 容器 role="img" + aria-label 承載值語意;consumer 若自帶 aria-label 則優先。
      const consumerLabel = (restDomProps as { 'aria-label'?: string })['aria-label']
      const viewAriaLabel = consumerLabel ?? booleanValueLabel(resolvedChecked)
      // Field 裡:欄位標籤 + 值(aria-labelledby 指回自己 = 接上自己的 aria-label)→「已同意條款 是」。
      // 群組裡的選項不接:欄位標籤是整組的名字,已由群組帶
      const namedByField = shouldSuppressLabel && consumerLabel == null && ownFieldLabelId != null
      const viewId = idProp ?? (namedByField ? generatedId : undefined)
      // 群組裡的選項連名稱一起畫(checkbox.spec.md「`mode` prop」);值接在名稱後面念(「電子郵件 是」),圖示自己不念,名稱才不會念兩次
      const namedOption = insideGroup && hasSlotContent(effectiveLabel)
      const valueInName = namedOption && consumerLabel == null
      const valueEl = (
        <span
          {...(namedByField ? { 'aria-labelledby': `${ownFieldLabelId} ${viewId}` } : {})}
          {...restDomProps}
          id={viewId}
          // 沒有框的值:單獨放進 Field 時掛記號,水平排閱讀情境由 Field 內縮到框內字線(field.spec.md「閱讀情境」);
          // CheckboxGroup 裡的選項不掛(那是一組選項列,不是這一欄的值)
          {...fieldFramelessValueProps(framelessInField)}
          ref={ref as React.Ref<HTMLSpanElement>}
          {...(valueInName ? {} : { role: 'img', 'aria-label': viewAriaLabel })}
          // 群組裡:格子跟方框一樣大、圖示置中,圖示與名稱就跟唯讀的方框與名稱同一個位置
          className={cn('inline-flex', namedOption && ['items-center justify-center', CHECKBOX_BOX_SIZE[sizeKey]])}
        >
          <BooleanValueIcon checked={resolvedChecked} size={sizeKey} />
        </span>
      )
      if (!namedOption) return valueEl
      return optionRow(valueEl, valueInName ? <>{effectiveLabel}<span className="sr-only"> {viewAriaLabel}</span></> : effectiveLabel)
    }

    // ── mode='readonly' in Field(2026-06-12 起「灰框 + 勾/叉」,AI 推導;2026-07-09 ✓/— glyph → Check/X icon)─
    // Field 內 readonly boolean = readonly 灰框 chrome + view 同款值語言(勾/叉 icon)。
    // 灰框消費 fieldWrapperStyles 同一 cva = 與 Input readonly 字面同源(SSOT,改一處全動)。
    // 理由:同一張 readonly 表單裡文字控件有 bg-readonly 灰框鎖定訊號,boolean 保留全彩
    // 控件會誤導「仍可操作」。
    // Scope:僅 Field 內且無 inline label(FieldLabel 接管 label 的表單欄位場景);
    // standalone readOnly(settings list / SelectionItem row)維持原樣鎖互動不變。
    if (effectiveReadOnly && insideField && !hasSlotContent(effectiveLabel)) {
      const boxSize = sizeKey
      return (
        <div
          {...fieldStateAria}
          aria-describedby={fieldCtx?.descriptionId}
          {...(restDomProps as React.HTMLAttributes<HTMLDivElement>)}
          ref={ref as React.Ref<HTMLDivElement>}
          id={inputId}
          role="checkbox"
          aria-checked={resolvedChecked === 'indeterminate' ? 'mixed' : resolvedChecked}
          aria-readonly="true"
          aria-labelledby={identity.labelledBy}
          data-readonly="true"
          // Field 家族控件宿主標記(同 Input / Select 等 wrapper):唯讀焦點只認鍵盤的判斷靠它認出「這是唯讀欄位」(lib/pointer-focus-guard.ts isInReadonlyField)
          data-field-mode="readonly"
          tabIndex={0}
          className={cn(
            fieldWrapperStyles({ size: boxSize, mode: 'readonly', variant: 'default' }),
            className,
          )}
        >
          <BooleanValueIcon checked={resolvedChecked} size={boxSize} />
          {resolvedChecked === true && <ReadonlyFormValue mode="readonly" disabled={effectiveDisabled} name={name} form={form} value={String(value ?? 'on')} />}
        </div>
      )
    }

    const rootEl = (
      <CheckboxPrimitive.Root
        id={inputId}
        ref={setRef}
        disabled={effectiveDisabled}
        // controllable checked SSOT(2026-07-17 d26i0):Root 受 wrapper resolvedChecked 主導,
        // onCheckedChange 先同步 wrapper 內部 state 再 forward consumer → uncontrolled(只傳
        // defaultChecked)toggle 後切 mode(view / readonly)仍保留目前值。controlled(傳 checked)
        // 時 useControllable 純 passthrough,edit 行為 Δ=0。
        checked={resolvedChecked}
        onCheckedChange={(next) => {
          if (!isControlled && isFormResetting()) return // Radix 放回的是掛上當時的值,不算
          setResolvedChecked(next)
          onCheckedChange?.(next)
        }}
        aria-readonly={effectiveReadOnly || undefined}
        data-readonly={effectiveReadOnly || undefined}
        tabIndex={effectiveReadOnly ? -1 : undefined}
        // 群組裡的選項不接欄位標籤:它是整組的名字,已由群組帶
        aria-labelledby={insideGroup ? undefined : identity.inputLabelledBy}
        aria-describedby={fieldCtx?.descriptionId}
        {...fieldStateAria}
        className={cn(checkboxVariants({ size: sizeKey }), color && [COLORED_CHECKBOX_CLASS, COLORED_CHECKBOX_LIVE_CLASS], className)}
        // 沒有框的值:單獨放進 Field 時掛記號(同上方 view 分支;CheckboxGroup 裡的選項不掛)
        {...fieldFramelessValueProps(framelessInField)}
        {...props}
        // 類別色的三個變數(consumer 自己的 style 照併、排在後面)
        style={color ? { ...coloredCheckboxVars(color), ...props.style } : props.style}
        // 2026-07-05 D4 修:readOnly 鎖互動補 label 繞道 — <label htmlFor> 的 synthetic click
        // 不是 pointer event,cva pointer-events-none 攔不到,點 label 文字仍 toggle。
        // preventDefault 讓 Radix composeEventHandlers(checkForDefaultPrevented)跳過內部 toggle;
        // 必列在 {...props} 之後才不被 consumer onClick 覆蓋(readOnly 時 consumer onClick 一併鎖,
        // 與 pointer-events-none 擋直接點擊的行為一致)。
        onClick={(event) => {
          if (effectiveReadOnly) {
            event.preventDefault()
            return
          }
          props.onClick?.(event)
        }}
      >
        {/* 圖示切換走 Radix data-state(CSS),非 props.checked(JS)—— uncontrolled
            defaultChecked="indeterminate" 時 props.checked=undefined,JS 判斷會錯渲 Check;
            data-state 涵蓋 controlled/uncontrolled 全部轉換(Radix 為 SSOT)。 */}
        <CheckboxPrimitive.Indicator className={CHECKBOX_INDICATOR_CLASS}>
          <CheckboxGlyphs size={sizeKey} />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
    )

    // 無 label → 只渲染 checkbox 本體
    if (!hasSlotContent(effectiveLabel)) return rootEl

    // 有 label → 透過 SelectionItem 包裝（control 在左、label+description 在右）
    return optionRow(rootEl, effectiveLabel, inputId)
  }
)
Checkbox.displayName = CheckboxPrimitive.Root.displayName

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const checkboxMeta = {
  component: 'Checkbox',
  family: null, // self-contained primitive(對齊 spec frontmatter self-contained + body L31;非 Family 4)
  variants: {

  },
  sizes: {
    // 2026-06-10 修 stale meta:iconSize 對齊 checkIconSize 真值(L49 sm/md=12, lg=16;deep-audit A.1b 抓 metadata drift)
    sm: { fieldHeight: 28, iconSize: 12, typography: 'body' },
    md: { fieldHeight: 32, iconSize: 12, typography: 'body' },
    lg: { fieldHeight: 36, iconSize: 16, typography: 'body-lg' },
  },
  // 'checked' = 勾選持續態(bg-primary;2026-07-07 meta 詞彙統一補列,含 indeterminate 同族)
  states: ['default', 'hover', 'checked', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-disabled', 'bg-primary', 'bg-primary-hover', 'bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground'],
    ring: ['--ring'],
  },
  defaultSize: 'md',
} as const

export { Checkbox, checkboxVariants }
