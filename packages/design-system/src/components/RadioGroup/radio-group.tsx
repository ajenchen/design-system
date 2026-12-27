import * as React from "react"
import { flattenChildren } from '@/design-system/lib/flatten-children'
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group"
import { Circle } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import type { FieldMode, FieldVariant } from "@/design-system/components/Field/field-types"
import { useFieldContext, useResolvedFieldMode, useResolvedFieldDisabled, useResolvedFieldSize } from "@/design-system/components/Field/field-context"
import { ReportSelectedItemText, SelectedItemText, useShowsSelectedText } from "@/design-system/components/SelectionControl/selected-item-text"
import { SelectionItem, selectionItemStyles, selectionGroupLayoutClass } from "@/design-system/components/SelectionControl/selection-item"
import { RowAvatarScope, type RowTextKind } from "@/design-system/patterns/element-anatomy/item-anatomy"
import type { LucideIcon } from "lucide-react"
import type { AvatarData } from "@/design-system/components/Avatar/avatar"
import { fieldWrapperStyles, ReadonlyFormValue, fieldDisplayTextClass } from "@/design-system/components/Field/field-wrapper"
import { useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { isFormResetting, useFormReset } from '@/design-system/hooks/use-form-reset'
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { hasSlotContent } from '@/design-system/lib/slot-content'
import { named, withStatics } from '@/design-system/lib/named-component'

// ── RadioGroup view mode ────────────────────────────────────────────────────
// RadioGroup mode='view' 時:Group 不渲染 Radix primitive(無 radio 視覺),
// 改由 RadioGroup 本體 walk props.children,找 control.value === selectedValue 的
// SelectionItem,把它的 label 渲染為單一純文字 span(其他選項不顯示)。
// 唯讀單選只顯示選中的內容。
// 實作在 RadioGroup forwardRef 內(見下方 mode === 'view' 分支)。

// ── RadioGroup ──────────────────────────────────────────────────────────────

export interface RadioGroupProps
  // asChild Omit(2026-07-18 決策2):RadioGroup 恆持有多個 radio item → <Root asChild> 的
  // Radix Slot React.Children.only crash;view/readonly 模式更直接渲染固定 <div> 忽略之。
  // children 保留(edit 容器內容 + view/readonly 走訪選中 label,見 body cast @line ~105)。
  extends Omit<React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>, 'asChild'> {
  /**
   * Field mode(2026-05-05 Phase B3 align):
   *   edit     — 一般可互動 RadioGroup(預設)
   *   view     — **純展示**:不渲染 Radix Root / 任何 radio 視覺;RadioGroup 本體 walk
   *              children,僅 control.value === group.value 那筆把 label 渲染為純文字 span。
   *              同 DataTable 單選格的唯讀長相。
   *   readonly — standalone:ReadonlyContext 傳 items 鎖互動保留視覺;Field 內:灰框 + 選中項 label(不渲染 radio 群組)
   *   disabled — 同 RadioGroupPrimitive.Root disabled 屬性
   */
  mode?: FieldMode
  /**
   * Visual chrome — RadioGroup 本體無 input wrapper variant,本 prop 對主體無視覺影響;
   * 為對齊 Field 4-mode + chrome 透傳契約而保留(M19 一致性)。
   */
  variant?: FieldVariant
}

// RadioGroup mode='readonly' → 透過 context 把 readOnly 傳給所有 child RadioGroupItem
// (item 已支援 readOnly prop + data-[readonly] 樣式;Radix Root 無 readOnly,故用 context)。
const RadioGroupReadonlyContext = React.createContext(false)

// group-level disabled(standalone <RadioGroup disabled>)→ context 傳給 items,讓 SelectionItem
// label/description 也降 text-fg-disabled(Radix Root disabled 只 propagate 給 radio 圈、不碰 label 色)。
// 對齊本檔 RadioGroupReadonlyContext 既有模式 + spec「Disabled」邊界案例(Group-level disabled 視覺繼承 SelectionItem SSOT text-fg-disabled)。
const RadioGroupDisabledContext = React.createContext(false)

// ── 方向鍵移到就選到,不管放開得多快(BL-1450)──
// Radix 把焦點移到下一個圓是 setTimeout(@radix-ui/react-roving-focus 1.2.6 `setTimeout(() => focusFirst(candidateNodes))`),
// 圓只在「方向鍵還按著」時才跟著選(@radix-ui/react-radio-group 1.5.6 `if (isArrowKeyPressedRef.current) ref.current?.click()`,
// 任何一次 keyup 就清掉)。頁面忙、放開比計時器先處理到 → 焦點走了、值沒變。這裡只補那一種:焦點到的時候已經放開過 = Radix 不會選,由我們選;
// 還按著的由 Radix 選,同一下不會選兩次。`up` 用跟 Radix 同一個時機(document 的 keyup)記。
let arrowPress: { up: boolean } | null = null
function trackArrowPress(e: React.KeyboardEvent) {
  if (!e.key.startsWith('Arrow')) return
  const press = { up: false }
  arrowPress = press
  const doc = e.currentTarget.ownerDocument
  const release = () => { press.up = true }
  doc.addEventListener('keyup', release)
  // 掛在群組上(冒泡),排在圓自己那支移焦點的計時器之後:焦點移完就不再管,之後的滑鼠 / Tab 聚焦照舊
  setTimeout(() => {
    doc.removeEventListener('keyup', release)
    if (arrowPress === press) arrowPress = null
  })
}

// walk children 找 control.value === selectedValue 的 SelectionItem label(view / readonly-in-Field 共用)。
// 選項包在產品自己的元件裡時從外面找不到 → 或只看到同名的 `value`、沒有字 → 回 null,改由選項自己畫(SelectedItemText)
function findSelectedRadioLabel(children: React.ReactNode, selectedValue: string | undefined): React.ReactNode {
  let selectedLabel: React.ReactNode = null
  flattenChildren(children).forEach((child) => {
    if (!React.isValidElement(child)) return
    const cProps = child.props as { control?: unknown; label?: React.ReactNode; value?: unknown }
    // 形狀 1:<RadioGroupItem value label>(主用法)— value/label 直掛 props
    if (cProps.value === selectedValue && cProps.value !== undefined) {
      selectedLabel = cProps.label ?? null
      return
    }
    // 形狀 2:<SelectionItem control={<RadioGroupItem value/>} label>(組合用法)
    const control = cProps.control
    if (React.isValidElement(control)) {
      const controlValue = (control.props as { value?: unknown }).value
      if (controlValue === selectedValue) {
        selectedLabel = cProps.label ?? null
      }
    }
  })
  return selectedLabel
}

const RadioGroup = /* @__PURE__ */ withStatics({ fieldLayout: 'block' }, /* @__PURE__ */ named('RadioGroup', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  RadioGroupProps
>(({ className, mode, variant: _chrome, value, defaultValue, onValueChange, children, ...props }, ref) => {
  // 2026-06-08 SSOT cascade:resolvedMode 經 resolver hook 讀 fieldCtx(原 root 完全不讀 → <Field disabled>/<Field mode> 失效)
  const resolvedMode = useResolvedFieldMode({ mode, disabled: (props as { disabled?: boolean }).disabled })
  const resolvedDisabled = useResolvedFieldDisabled((props as { disabled?: boolean }).disabled)
  const emptyDisplay = useFieldEmptyDisplay()
  const fieldCtx = useFieldContext()
  // readonly 灰框 size:走 SSOT resolver(RadioGroup 無 size prop → ctx > 'md')
  const resolvedBoxSize = useResolvedFieldSize(undefined, 'md') as 'sm' | 'md' | 'lg'

  // Wrapper 持有 value 的單一 resolved state，讓 uncontrolled edit 內的選擇在切換
  // view / readonly 時仍可讀取；否則值只住在 Radix Root，非 edit 分支會退回 defaultValue。
  // Radix 一律收到 controlled value，避免 mode remount 後重建另一份 internal state。
  const isControlled = value !== undefined
  const [resolvedValue, setResolvedValue, putBack] = useControllable<string>({
    value: value === null ? '' : value,
    defaultValue: defaultValue ?? '',
    onChange: onValueChange,
  })

  const innerRef = React.useRef<HTMLDivElement | null>(null)
  useFormReset(innerRef, isControlled ? null : () => { putBack(defaultValue ?? '') }, resolvedMode, props.form)
  const setRef = useComposedRefs<HTMLDivElement>(innerRef, ref)
  // mode='view' — 純展示 selected option 的 label,不渲染任何 radio control 視覺。
  // 唯讀單選只顯示選中的內容。
  // 實作:walk children 找 control.value === selectedValue 的 SelectionItem,render label plain text。
  // (不用 context dispatch 給 RadioGroupItem — SelectionItem layout wrapper 仍會渲染所有 item label)
  // 2026-07-04 修:view / readonly-in-Field 分支的 <div> 原丟棄剩餘 props(id/data-*/aria-*)
  // 且不轉發 forwardRef ref → 自家 radio-group.stories.tsx view demo 傳的 aria-label 都靜默失效。
  // 抽出 Radix 專屬 non-DOM props,其餘 DOM props 於兩分支 spread 轉發(與 Checkbox/Switch 同修);
  // edit 主路徑不受影響(Root 仍 spread 完整 props)。
  const {
    onValueChange: _onValueChange,
    disabled: _disabled,
    required: _required,
    name,
    orientation: _orientation,
    dir: _dir,
    loop: _loop,
    asChild: _asChild,
    ...restDomProps
  } = props as RadioGroupProps & { asChild?: boolean }
  // 使用端自己給名稱時不接欄位標籤(aria-labelledby 會蓋過 aria-label);同 SegmentedControl / ChipGroup
  const labelledBy = props['aria-labelledby'] ?? (props['aria-label'] ? undefined : fieldCtx?.labelId)

  if (resolvedMode === 'view') {
    const selectedValue = resolvedValue || undefined
    // 字級走家族 SSOT field-controls.spec.md「(e) View typography canonical」:同 size 的 text-body / text-body-lg,
    // 與 edit 選項 label 同字級。2026-09-15 前是裸 span → 吃到瀏覽器預設 16px(user 抓 view 字比選項大);
    // 閘 scripts/gates/browser/field-view-font-size-invariant.mjs 量 view 與 edit 字級相等。
    const viewTextClass = fieldDisplayTextClass(resolvedBoxSize)
    // 放進 Field 時,Field 依 RadioGroup 宣告的 fieldLayout='block' 走區塊佈局(不給 min-h,靠第一個選項列自帶的
    // py = (field-height − 1lh) / 2 把第一行中線推到 field-height / 2,見 field.tsx「Control area」)。純顯示只剩一行字,
    // 沿用同一個選項列幾何(selectionItemStyles),值的中線才會跟同排其他欄位的值同高(修前高 5.5 / lg 7.5px)。
    const viewRowClass = fieldCtx?.hasFieldWrapper === true ? selectionItemStyles({ size: resolvedBoxSize }) : undefined
    if (!selectedValue) {
      return <div aria-labelledby={labelledBy} {...restDomProps} ref={setRef} role="group" className={cn('grid', className)}><span className={cn(viewRowClass, viewTextClass, fieldEmptyColorClass(resolvedMode))}>{emptyDisplay}</span></div>
    }
    const selectedLabel = findSelectedRadioLabel(children, selectedValue)
    return (
      <div aria-labelledby={labelledBy} {...restDomProps} ref={setRef} role="group" className={cn('grid', className)}>
        <span className={cn(viewRowClass, viewTextClass, 'text-foreground')}>{selectedLabel ?? <SelectedItemText selected={selectedValue}>{children}</SelectedItemText>}</span>
      </div>
    )
  }

  // ── mode='readonly' in Field(2026-06-12 起,AI 推導;與 Checkbox/Switch 灰框模型一致)──
  // Field 內 readonly 單選 = fieldWrapperStyles readonly 灰框 + 選中項 label 文字
  // (= Select readonly 同款呈現:同為「單選資料」,鎖定時呈現一致)。
  // standalone readonly(無 Field)維持原樣鎖互動(ReadonlyContext 路徑)。
  if (resolvedMode === 'readonly' && fieldCtx?.hasFieldWrapper === true) {
    const selectedValue = resolvedValue || undefined
    const selectedLabel = selectedValue ? findSelectedRadioLabel(children, selectedValue) : null
    const boxSize = resolvedBoxSize
    return (
      <div
        aria-describedby={fieldCtx?.descriptionId}
        {...restDomProps}
        ref={setRef}
        // ⛔ 2026-09-24:這裡原本是 role="radiogroup" + aria-readonly="true",是**空頭承諾**。
        // 這個分支只渲一個 <span> 顯示選中值,**一個 role="radio" 子元素都沒有**,也沒有任何方向鍵
        // —— 螢幕閱讀器會宣告「單選群組」並提供方向鍵,按下去什麼都沒有;而且 radiogroup 的
        // aria-required-children 就是 radio,這棵樹在結構上本來就是壞的。
        //
        // 改成 role="group" 是**對齊本 DS 既有先例**(M23):Select 的 ReadonlyDisplay
        //(select.tsx#ReadonlyDisplay)就是純 <span> / <div>,**不掛任何 role**。
        // aria-readonly 同時拿掉 —— WAI-ARIA 1.2 沒把它列進 group 的支援屬性
        //(axe 的 aria-allowed-attr 會抓;rating.tsx 唯讀分支 role=img 記過同一個坑)。
        // 唯讀語意已由「裡面根本沒有可互動控件」表達,與 Select 一致。
        // 規則 → ds-canonical/references/keyboard-model-canonical.md「宣告了 composite 角色,
        // 就必須真的實作那套鍵盤」;機械閘 scripts/gates/static/composite-role-keyboard-invariant.mjs。
        role="group"
        aria-labelledby={labelledBy}
        aria-invalid={fieldCtx?.invalid || undefined}
        data-readonly="true"
        // Field 家族控件宿主標記:唯讀焦點只認鍵盤的判斷靠它(lib/pointer-focus-guard.ts isInReadonlyField;同 checkbox.tsx)
        data-field-mode="readonly"
        tabIndex={0}
        className={cn(
          fieldWrapperStyles({ size: boxSize, mode: 'readonly', variant: 'default' }),
          // 焦點指示全由 fieldWrapperStyles 的 readonly compound 承擔(鍵盤聚焦 → 邊框轉主色 1px;滑鼠點不變,2026-11-11)——
          // 這裡不另寫 ring / outline(2026-09-07 刪掉本地重抄的 `ring-2 「ring-ring」`;2026-09-10 起改邊框轉色,註解原寫「全域外描邊接手」已過時)。
          className,
        )}
      >
        {selectedValue
          ? <span className="text-foreground">{selectedLabel ?? <SelectedItemText selected={selectedValue}>{children}</SelectedItemText>}</span>
          : <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>}
        {selectedValue && <ReadonlyFormValue mode="readonly" disabled={resolvedDisabled} name={name} value={selectedValue} />}
      </div>
    )
  }

  // mode='disabled' → Radix Root disabled(原生 propagate 給所有 item);
  // mode='readonly' → context 傳 readOnly 給 items(item 渲染為 data-[readonly] 鎖互動 + aria-readonly)。
  return (
    <RadioGroupReadonlyContext.Provider value={resolvedMode === 'readonly'}>
      <RadioGroupDisabledContext.Provider value={resolvedMode === 'disabled'}>
        <RadioGroupPrimitive.Root
          // 版面跟 orientation 走,字串與 CheckboxGroup 同一支(selectionGroupLayoutClass;checkbox.spec.md「Orientation」,Radio 共用):
          // 直排 grid 零外部間距、橫排 flex flex-wrap gap-4。orientation 本身照常經下方 {...props} 交給 Radix(只設 aria-orientation;方向鍵四個都認,不看它)。
          // 2026-11-26 前這裡寫死 grid → orientation="horizontal" 版面照樣直排(閘 scripts/gates/browser/radio-group-tab-stop-invariant.mjs 量橫排與間距)。
          className={cn(selectionGroupLayoutClass(props.orientation), className)}
          value={resolvedValue}
          // Radix 放回的是掛上當時的值,不算
          onValueChange={(next) => { if (isControlled || !isFormResetting()) setResolvedValue(next) }}
          // Field 內:role="radiogroup" 的 <div> 無法被 <label for> 命名 → 自讀 fieldCtx 接
          // aria-labelledby / aria-invalid / aria-describedby(field-context.ts「下游 control 需自讀
          // labelId」;對齊 slider.tsx / Rating / TimePicker 的 fieldLabelId 接線 + 上方 readonly-in-Field 分支)。
          // standalone(無 Field)時皆 undefined,consumer 的 {...props} aria-* 照舊生效(置於 spread 前故可被覆蓋)。
          aria-labelledby={labelledBy}
          aria-invalid={fieldCtx?.invalid || undefined}
          aria-errormessage={fieldCtx?.invalid ? fieldCtx.errorId : undefined}
          aria-describedby={fieldCtx?.descriptionId}
          // 只在 Field 必填時帶:Radix 自己由 required 輸出 aria-required,明寫 undefined 會蓋掉它
          {...(fieldCtx?.required ? { 'aria-required': true } : {})}
          // a11y(2026-07-14 dim-10):readonly 語意放 radiogroup(aria-readonly 合法 role;
          // 對齊上方 readonly-in-Field 分支 L133)。item(role=radio)不帶 aria-readonly —
          // axe 實證 radio 不允許該屬性,item 靠 data-readonly + tabIndex + click guard 鎖互動。
          aria-readonly={resolvedMode === 'readonly' || undefined}
          {...props}
          onKeyDown={(e) => { props.onKeyDown?.(e); trackArrowPress(e) }}
          disabled={resolvedMode === 'disabled'}
          ref={setRef}
        >
          {/* RowAvatarScope:同一份名單只用一種頭像 —— 任一個選項有頭像 + 說明,整個群組都用大頭像(item-anatomy.spec.md「Avatar 尺寸選擇」;
              SelectionItem 自己登記,consumer 不用寫;同 CheckboxGroup、DropdownMenu / Command 的選單) */}
          <RowAvatarScope>{children}</RowAvatarScope>
        </RadioGroupPrimitive.Root>
      </RadioGroupDisabledContext.Provider>
    </RadioGroupReadonlyContext.Provider>
  )
})))
// 上方 withStatics 的 Field layout 宣告：RadioGroup 是 block primitive（多項堆疊），
// 進入 <Field> 時 control area 自動切 items-start（block 分支不設 min-h、不加 padding-top,
// 高度由內容決定;額外加 paddingTop 會 double padding — field.tsx block control area SSOT）。
// Convention 詳見 components/Field/field.spec.md「Control area:Inline vs Block」段落。

// ── RadioGroupItem Variants ─────────────────────────────────────────────────
// 與 Checkbox 完全對齊：sm/md=16px, lg=20px。差異只有形狀（rounded-full）和指示器（filled dot）。

const radioItemVariants = cva(
  [
    'grid place-content-center shrink-0 rounded-full',
    'border border-border bg-surface',
    // @hover-transition-allow: 這條過渡的主人是 checked ↔ unchecked 的狀態切換(外框轉主色、圓點出現),與 checkbox.tsx 同一個例外,
    //   不是 hover;而且它是控件大小的點目標,不是指標掃過去的列面。例外清單的唯一住所 = tokens/motion/motion.spec.md「唯一的例外」
    //   (2026-09-26 補登,待辦總帳 L9 / N4(3):hover 延伸到外框時盤點出 Radio 與 Checkbox 同一種過渡,先前漏列)。
    'transition-colors duration-150',
    'hover:border-border-hover',
    'data-[state=checked]:border-primary data-[state=checked]:text-primary',
    'data-[state=checked]:hover:border-primary-hover data-[state=checked]:hover:text-primary-hover',
    'disabled:cursor-not-allowed disabled:bg-disabled disabled:border-transparent disabled:hover:border-transparent',
    'disabled:data-[state=checked]:bg-disabled disabled:data-[state=checked]:border-transparent disabled:data-[state=checked]:text-fg-disabled',
    // readOnly：鎖定互動但維持 checked/unchecked 視覺
    'data-[readonly=true]:pointer-events-none data-[readonly=true]:cursor-default',
    // readOnly × hover:框與點都釘在自己的靜止值,不升 hover 階(checkbox.spec.md「狀態 › Radio」表 readonly 列)。
    // 指標停在 SelectionItem 的 <label for> 上時控件照樣進入 :hover(pointer-events-none 擋不住),原本只釘了
    // 未選中的框 → 已選中的框與點(text-current)仍轉 primary-hover。寫法與 checkbox.tsx 同一組,`enabled:` 理由同該檔。
    'data-[readonly=true]:enabled:data-[state=unchecked]:hover:border-border',
    'data-[readonly=true]:enabled:data-[state=checked]:hover:border-primary data-[readonly=true]:enabled:data-[state=checked]:hover:text-primary',
  ],
  {
    variants: {
      size: {
        sm: 'h-4 w-4',
        md: 'h-4 w-4',
        lg: 'h-5 w-5',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
)

// ── Dot Size ────────────────────────────────────────────────────────────────
const dotSize: Record<string, number> = { sm: 8, md: 8, lg: 10 }

// ── Types ───────────────────────────────────────────────────────────────────

type RadioItemPrimitiveProps = React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>

export interface RadioGroupItemProps
  // asChild / children Omit(2026-07-18 決策2):item 固定渲染 Indicator dot(<Circle/>)—
  // children 被固定 Indicator 靜默覆蓋,asChild 破壞 radio 結構。對齊 Checkbox 收窄。label 走 `label` prop。
  extends Omit<RadioItemPrimitiveProps, 'asChild' | 'children'>,
    VariantProps<typeof radioItemVariants> {
  /**
   * Inline label。提供時 RadioGroupItem 自動透過 SelectionItem 包裝，
   * 套用 codified 樣式（text-body / text-foreground / disabled 色）。
   * 在 <Field> context 內時此 prop 仍然生效（Radio 的 label 是每個 item
   * 各自的，不是整組 Field 的；FieldLabel 是 RadioGroup 整體的 label）。
   */
  label?: React.ReactNode
  /**
   * Inline description（secondary 文字）。須與 label 搭配使用。
   * 套用 text-body / text-fg-secondary 樣式。
   */
  description?: React.ReactNode
  /** 可選左側 icon(label 前)— 2026-06-12 M30 修:轉發 SelectionItem 既有 canonical 槽(selection-item.tsx jsDoc SSOT;與 avatar 互斥)*/
  icon?: LucideIcon
  /** 可選左側 avatar(label 前)— 同上 */
  avatar?: AvatarData
  /**
   * 說明那一行的字(item-anatomy.spec.md「兩種閱讀模式」;轉發 SelectionItem):預設 `"reading"` 閱讀 —— 說明是要讀完的句子;
   * 說明是辨認用的短資料(挑人時的信箱、職稱)傳 `"scanning"` 快速找。
   */
  readingMode?: RowTextKind
  /**
   * readonly 模式：鎖定互動但維持 checked/unchecked 視覺正確。
   * 通常整個 RadioGroup 一起設 readonly（由 parent RadioGroup 的 disabled
   * 或 readonly 行為決定），個別 item 也可設。
   * @default false
   */
  readOnly?: boolean
}

// ── RadioGroupItem ──────────────────────────────────────────────────────────

const RadioGroupItem = /* @__PURE__ */ named('RadioGroupItem', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  RadioGroupItemProps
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
      id: idProp,
      ...props
    },
    ref
  ) => {
    // 尺寸走共用解析(field-controls.spec.md「Field context cascade」size 列):自己的 size > Field > 所在區域 > 'md';不接表格尺寸。
    // 編輯、唯讀、純顯示同一個值 —— 放進 lg 的 Field,選項跟著變大。
    const sizeKey = useResolvedFieldSize(size ?? undefined, 'md') as 'sm' | 'md' | 'lg'
    const dotPx = dotSize[sizeKey]

    // 注意:RadioGroup mode='view' 的純文字渲染由 RadioGroup 本體 walk-children 處理
    // (見上方 RadioGroup forwardRef 的 mode === 'view' 分支);選項包在產品自己的元件裡、從外面找不到時才畫到這裡(下方 showsSelectedText)。

    // 注意：Radio 的 label 語意與 Checkbox/Switch 不同——
    // Checkbox/Switch 的 label 就是該 control 的唯一 label（被 Field context 接管），
    // RadioGroupItem 的 label 是「該選項」的 label（每 item 各自擁有），
    // FieldLabel 則是整個 RadioGroup 的 label。
    // 因此 RadioGroupItem 的 label 不因 Field context 被忽略。
    // group-level disabled(standalone <RadioGroup disabled>)也要降 label/description 色 —— Radix Root
    // disabled 只 propagate 給 radio 圈,label 色由 SelectionItem disabled 決定,故讀 RadioGroupDisabledContext 補上。
    const groupDisabled = React.useContext(RadioGroupDisabledContext)
    const resolvedDisabled = useResolvedFieldDisabled(disabled) || groupDisabled
    // group-level readonly(RadioGroup mode='readonly')或 item-level readOnly,任一 true 即鎖互動。
    const groupReadonly = React.useContext(RadioGroupReadonlyContext)
    const effectiveReadonly = readOnly || groupReadonly

    const showsSelectedText = useShowsSelectedText()
    const generatedId = React.useId()
    const inputId = idProp ?? generatedId

    const rootEl = (
      <RadioGroupPrimitive.Item
        id={inputId}
        ref={ref}
        disabled={resolvedDisabled}
        // a11y(2026-07-14 dim-10):item(role=radio)不帶 aria-readonly — axe 實證 radio 不允許
        // 該屬性(readonly 語意由 Root role=radiogroup 宣告,見上方 L167-170)。item 靠
        // data-readonly + tabIndex + click guard 鎖互動。
        data-readonly={effectiveReadonly || undefined}
        // tabIndex 只在唯讀時才傳(2026-11-05,MASTER-TODO 3f-n6-radio-tabstop):Radix 把這個 prop 放進 Radio(子元素),
        // 外層 RovingFocusGroup.Item 以 asChild 合併時子元素的 prop 蓋掉 roving 給的 `tabIndex: isCurrentTabStop ? 0 : -1`
        // (@radix-ui/react-roving-focus dist/index.mjs:153)—— 明寫 `tabIndex={undefined}` 也算「有給」,
        // 每顆圓於是回到瀏覽器預設可 Tab,違反 radio-group.spec.md「Focus」整組只佔一個 Tab 停留點。
        // 機械閘 scripts/gates/browser/radio-group-tab-stop-invariant.mjs(實按 Tab / Shift+Tab 數停留點)。
        {...(effectiveReadonly ? { tabIndex: -1 } : {})}
        className={cn(radioItemVariants({ size: sizeKey }), className)}
        {...props}
        // 2026-07-05 D4 修:readOnly 鎖互動補 label 繞道 — <label htmlFor> 的 synthetic click
        // 不是 pointer event,cva pointer-events-none 攔不到,點 label 文字仍選中。
        // preventDefault 讓 Radix composeEventHandlers(checkForDefaultPrevented)跳過內部 onCheck;
        // 必列在 {...props} 之後才不被 consumer onClick 覆蓋(與 Checkbox/Switch 同修)。
        // 同時攔 Radix roving-focus 的 arrow-key onFocus → click() 路徑(同為 click event)。
        onClick={(event) => {
          if (effectiveReadonly) {
            event.preventDefault()
            return
          }
          props.onClick?.(event)
        }}
        onFocus={(event) => {
          props.onFocus?.(event)
          if (arrowPress?.up && !event.defaultPrevented) event.currentTarget.click()
        }}
      >
        <RadioGroupPrimitive.Indicator className="grid place-content-center">
          <Circle
            style={{ width: dotPx, height: dotPx }}
            className="fill-current text-current"
          />
        </RadioGroupPrimitive.Indicator>
      </RadioGroupPrimitive.Item>
    )

    if (showsSelectedText) return <ReportSelectedItemText value={props.value} text={label} />

    // 無 label → 只渲染 radio 本體
    if (!hasSlotContent(label)) return rootEl

    // 有 label → 透過 SelectionItem 包裝，與 Checkbox 一致（disabled 已於上方 useResolvedFieldDisabled 解析）
    return (
      <SelectionItem
        control={rootEl}
        label={label}
        description={description}
        icon={icon}
        avatar={avatar}
        readingMode={readingMode}
        htmlFor={inputId}
        disabled={resolvedDisabled}
        size={sizeKey}
      />
    )
  }
))

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const radioGroupMeta = {
  component: 'RadioGroup',
  family: null, // self-contained primitive(對齊 spec frontmatter self-contained + body L31;非 Family 4 — field-controls.spec.md 成員名單不含 RadioGroup)
  variants: {

  },
  sizes: {
    // iconSize = 渲染指示器尺寸(對齊 checkbox/switch meta 慣例:checkbox iconSize=真 Check glyph 12/12/16)。
    // Radio 指示器是 filled dot 非 glyph,真值 = 上方 `const dotSize` map 8/8/10;
    // 控件框 16/16/20 與 Checkbox 對齊但那是 box 非「指示器」,不入此鍵(避免 metadata 語意 drift)。
    sm: { fieldHeight: 28, iconSize: 8, typography: 'body' },
    md: { fieldHeight: 32, iconSize: 8, typography: 'body' },
    lg: { fieldHeight: 36, iconSize: 10, typography: 'body-lg' },
  },
  // 2026-07-04 修 stale meta:移除 'active' — radioItemVariants cva 無 active-state 樣式,
  // Radix radio 也無 data-state=active(對照 checkboxMeta 正確不含 active)
  // 'checked' = 選定持續態(card 式 = border+text primary;2026-07-07 meta 詞彙統一補列)
  states: ['default', 'hover', 'checked', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-disabled', 'bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground', 'text-primary'],
    ring: ['--ring'],
  },
  defaultSize: 'md',
} as const

export { RadioGroup, RadioGroupItem, radioItemVariants }
