// code-quality-allow: file-size — foundational composite(Field + FieldLabel + FieldDescription + FieldError + context + 8 layout variants),拆檔會讓 Field 家族互相 import 循環
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { InfoTooltip } from '@/design-system/components/InfoTooltip/info-tooltip'
import { ItemPrefix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { cn } from '@/lib/utils'
import { named } from '@/design-system/lib/named-component'
import { blockActivation, stripActivationHandlers, useFocusableDisabled } from '@/design-system/lib/focusable-disabled'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { focusFromPointer } from '@/design-system/lib/pointer-focus-guard'
import { isOwnPointerTarget } from '@/design-system/lib/pointer-press'
import { useComposedRefs } from '@/design-system/lib/compose-refs' // (本行原是 Tooltip 的 import;標籤旁的 ⓘ 用公開元件 InfoTooltip)

/**
 * Field — 表單欄位佈局容器（shadcn Field 風格:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L81 ）
 *
 * ── 定位 ────────────────────────────────────────────────────────────────
 * Field 只負責 **佈局 + 狀態 context**，不擁有任何資料型別邏輯。
 * 每個資料型別對應的 Control（Input、NumberInput、Checkbox、Switch 等）
 * 維持自己的 edit / readonly / disabled 三態，Field 透過 context 把
 * mode / disabled / required / invalid / id 傳給子元件，由子元件決定
 * 如何反映。
 *
 * ── 結構 ────────────────────────────────────────────────────────────────
 *   <Field orientation="vertical | horizontal" labelWidth="120px">
 *     <FieldLabel>姓名</FieldLabel>
 *     <Input value={...} onChange={...} />         ← Control（任何非 label/desc/error 的 child）
 *     <FieldDescription>...</FieldDescription>
 *     <FieldError>{errors.name}</FieldError>
 *   </Field>
 *
 *   Control 會自動包在 control area slot（min-h-field-* + items-center），
 *   確保 Checkbox / Switch / Radio 等高度 < field-height 的 primitive
 *   垂直對齊 Input 中線；Input 等自身為 field-height 的 primitive 填滿。
 *
 * ── Horizontal mode 的 label 垂直對齊 ───────────────────────────────────
 * FieldLabel 在 horizontal 模式下依 controlLayout 分兩套(規則住 field.spec.md「Horizontal 模式 label 垂直對齊」A / B;
 * 實作在下方 FieldLabel 的 isHorizontal 分支):
 *   inline 控件(Input / Select / Switch …):min-h-field-{size} + flex flex-col justify-center
 *     單行 label(≤ field-height)→ 置中,第一行與控件中線對齊
 *     多行 label(> field-height)→ 容器被撐大、justify-center 無作用 → 齊頂,與控件上緣同高(grid items-start);
 *     標籤欄的寬看內容時(labelAuto)上下再各補 calc((field-height - 1lh) / 2):第一行對值的第一行,一行時位置不變
 *   block 控件(RadioGroup / CheckboxGroup):padding-top: calc((var(--field-height-{size}) - 1lh) / 2)
 *     label 第一行永遠對齊第一個選項的第一行(SelectionItem 自帶同一個 py)
 *
 * 兩套都只用 CSS,跟著 field-height 與行高連動,size 切換或字體調整不需 JS 測量。
 *(2026-12-10 BL-381 M-26 照實作更正:舊檔頭只寫 padding-top 一套,並說多行 label 第一行仍對中線,inline 時不成立。)
 *
 * ── Horizontal mode 的 label 寬度 ───────────────────────────────────────
 * labelWidth(單一 Field,或 FieldGroup 的同名 prop 給整組)。數字 = px,也收 CSS 寬度字串("30%"、"fit-content(120px)")。
 * 寫死的長度直接寫進這一列 grid 的第一欄;沒寫、或組寫了看內容的值 → 同組共用一條標籤欄(./field.css「標籤欄」;規則住 field-group.spec.md「標籤欄寬」)。
 *
 * ── Required 星號 ──────────────────────────────────────────────────────
 * Field 的 required prop 會透過 context 傳給 FieldLabel 自動渲染 *，
 * 星號為 neutral-7（fg-muted），貼齊 label 文字（無 gap），disabled
 * 時降為 fg-disabled。也可在個別 FieldLabel 覆寫。
 */

// ── Types & Context ──
// Context 定義在 field-context.ts(打斷 circular import)。
// field.tsx 只 import 不 re-export——consumer 直接從 field-context.ts import useFieldContext。(這裡的 consumer 指 DS 內部控件;產品的自訂控件請用公開 hook `useFieldState`,本檔檔尾轉出。)

import type { FieldMode, FieldVariant, FieldOrientation, FieldSize, FieldControlLayout, FieldContextValue, NestedFieldDescription } from './field-context'
import { FieldContext, FieldDirectDescriptionContext, FieldGroupLabelWidthContext, FieldGroupOrientationContext, useFieldContext, useFieldDescriptionIdentity, useFieldRegionSize, resolveGroupPreferredSize, FIELD_TEXT_CLASS } from './field-context'
import { FieldDescriptionRow, useFieldCountRegistry } from './field-count'
import { groupColumns, isPlainRow, useMarkInlineLayout } from './field-columns'

// ── Internal helpers ────────────────────────────────────────────────────────

const MIN_H_CLASS: Record<FieldSize, string> = {
  sm: 'min-h-field-sm',
  md: 'min-h-field-md',
  lg: 'min-h-field-lg',
}

const FIELD_HEIGHT_VAR: Record<FieldSize, string> = {
  sm: 'var(--field-height-sm)',
  md: 'var(--field-height-md)',
  lg: 'var(--field-height-lg)',
}

// Label / Description / Error 的字體 = field-context.ts FIELD_TEXT_CLASS(text-body 14px,不隨 field size 變;字數計數同一個值)

type SlotKind = 'label' | 'labelAction' | 'description' | 'error' | 'control'

function resolveSlotKind(node: React.ReactNode): SlotKind {
  if (!React.isValidElement(node)) return 'control'
  const displayName = (node.type as { displayName?: string } | null | undefined)?.displayName
  if (displayName === 'FieldLabel') return 'label'
  if (displayName === 'FieldLabelAction') return 'labelAction'
  if (displayName === 'FieldDescription') return 'description'
  if (displayName === 'FieldError') return 'error'
  return 'control'
}

/**
 * 偵測 control children 的 fieldLayout——任一 control 宣告為 'block' 即整個 area 切 block 模式。
 *
 * Convention：block primitive 在自己的元件檔案用 `withStatics` 掛 `fieldLayout: 'block'`,
 * Field 在 render 時讀 `child.type.fieldLayout`。預設 'inline'。
 * 同一個元件依 variant 分屬兩種時(FileUpload:`dropzone` 是區塊、`button` 是行內,field.spec.md「如何宣告 block primitive」),
 * 宣告寫成「收這個元素的 props、回傳 'block' | 'inline'」的函式。
 *
 * 為什麼是「任一」而非「全部」：實務上 Field 一個 control area 通常只有一個 control,
 * 但若 consumer 同時放多個 child(例如 RadioGroup + 一段補充文字節點),只要其中有 block
 * primitive,整個 area 就應該以 block 模式佈局,確保第一行對齊正確。
 */
type FieldLayoutDeclaration = FieldControlLayout | ((props: Record<string, unknown>) => FieldControlLayout)

function detectControlLayout(controlNodes: React.ReactNode[]): FieldControlLayout {
  for (const node of controlNodes) {
    if (!React.isValidElement(node)) continue
    const declared = (node.type as { fieldLayout?: FieldLayoutDeclaration } | null | undefined)?.fieldLayout
    const layout = typeof declared === 'function' ? declared(node.props as Record<string, unknown>) : declared
    if (layout === 'block') return 'block'
  }
  return 'inline'
}

/**
 * 偵測 control child 的偏好尺寸——control primitive 在自己的檔案掛 static `fieldPreferredSize`
 * (如 InlineEdit = 'sm',view 態無邊框,md 過大會讓版面鬆散),Field 未顯式指定 size 時收此偏好。
 * 對齊 detectControlLayout 讀 `type.fieldLayout` 的機制(first-declared-wins);全部缺宣告 → null。
 */
function detectPreferredSize(controlNodes: React.ReactNode[]): FieldSize | null {
  for (const node of controlNodes) {
    if (!React.isValidElement(node)) continue
    const pref = (node.type as { fieldPreferredSize?: FieldSize } | null | undefined)?.fieldPreferredSize
    if (pref) return pref
  }
  return null
}

/** FieldError 有沒有字可畫(沒字不渲染、不佔位)—— FieldError 自己與 Field「使用端的錯誤有沒有字」共用這一支 */
function hasErrorContent(children: React.ReactNode): boolean {
  return !(children == null || children === false || children === '')
}

// ── Field ───────────────────────────────────────────────────────────────────

export interface FieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'id'> {
  id?: string
  mode?: FieldMode
  /**
   * 視覺外殼(2026-05-05)。
   * - `default`(預設)— 含 border + bg(一般 form input)
   * - `naked` — cell-as-input(@internal;不在公開 FieldVariant 型別 — 2026-07-14 收窄至 FieldVariantInternal;2026-07-09 `bare` 退役)。edit×naked 自畫 border-based state
   *   machine(rest/hover/focus/error);view×naked 用 transparent border,host cell 提供視覺邊框
   *
   * 透傳機制:Field 一次宣告,所有 child Field control 自動繼承(per-control prop override 可覆寫)。
   */
  variant?: FieldVariant
  orientation?: FieldOrientation
  size?: FieldSize
  required?: boolean
  disabled?: boolean
  invalid?: boolean
  /**
   * Horizontal mode 的 label 欄寬度,只管這一列。數字 = px(與全 DS 的長度參數同一套,2026-11-15「尺寸:甲」);
   * 也收 CSS 寬度字串（"10rem"、"30%"...——比例寬只能用字串）。不寫:在 FieldGroup 裡 = 整組等寬、跟著最長的標籤;單獨一個 Field = 自己的標籤多寬就多寬。
   */
  labelWidth?: number | string
  /**
   * Control area 佈局模型(逃生艙)。
   *
   * 預設由 Field 自動偵測——迭代全部 control child 的 `type.fieldLayout` static 屬性,
   * 任一宣告為 `'block'` 即整個 area 切 block(first-block-wins);全部缺宣告時視為 `'inline'`。
   *
   * 只有兩種情況需要手動指定:
   * 1. consumer 把自己手寫的 JSX(`<div>` / 函式元件)當 control,系統無法偵測——強制 `'block'`
   * 2. 想覆寫 primitive 的預設(如把 RadioGroup 強制 inline 呈現,罕見)
   */
  controlLayout?: FieldControlLayout
}

// ── FieldGroup Context(cascade labelWidth + 閱讀情境的範圍)──
// 同一畫面多個 horizontal Field,label 寬度應統一對齊 → FieldGroup 提供 SSOT(沒寫 labelWidth 時由 ./field.css「標籤欄」整組等寬)。
// 下面 Field 組件自動 consume,consumer 可用 Field 自己的 labelWidth prop 覆寫單行。
// 組的 orientation 與 labelWidth 走另外兩個 context(field-context.ts):浮層內容要在自己的根清掉它們,本檔的 context 浮層碰不到。
//
// 範圍(field.spec.md「閱讀情境」):最外層 FieldGroup;不在組裡的 Field,範圍就是它自己。標籤色、沒有框的值的內縮、同組同高三件事同一個範圍。
// 最外層 FieldGroup 建 `scope`,內層 FieldGroup 原樣往下傳(labelWidth 是最近一層有寫的,scope 不是)。
interface FieldScopeValue {
  /** 同組同高:登記這一列的控件偏好(null = 收回)。key = 該 Field 的 id */
  registerPreferredSize: (key: string, size: FieldSize | null) => void
  /** 整組沒寫 size 的列共用的尺寸(field-context.ts resolveGroupPreferredSize);沒有人登記 = null */
  preferredSize: FieldSize | null
}
interface FieldGroupContextValue {
  /** 有值 = 這個 Field / FieldGroup 在某個 FieldGroup 裡(值 = 最外層那一組的範圍) */
  scope?: FieldScopeValue
  /** 控件宣告撐滿(Textarea `height="fill"`)的 Field / 內層 FieldGroup 向最近一層 FieldGroup 登記(false = 收回;key = 登記者的 id):
   *  有人撐滿時這一組也在所在的 flex 直欄裡長高,一路長到撐滿層(field.spec.md「FieldContext」表 registerControlHeight 列) */
  registerFill?: (key: string, fill: boolean) => void
}

// 閱讀情境的兩顆元件內變數 --scope-label-color / --scope-value-inset:設在讀它的元素自己身上(標籤 / 沒有框的值)、只有 Field 自己讀;不是 token、不登記
// (tokens/token-system.spec.md「命名」元件內變數)。設值住 ./field.css(閱讀情境唯一的判斷;不設在範圍元素上的理由在該檔檔頭);這裡只讀。名字不用 `--field-` 開頭
// (那一族是共用刻度,field.spec.md「horizontal」labelWidth 段記的稽核 P20),改用掛它的記號 `data-field-scope` 的後半。
// 後備值 = 表單(範圍裡沒有就地編輯、也沒有 Field 層純顯示)與範圍以外(FieldLabel 單獨使用)的樣子,一樣在讀者身上代換、跟著讀者所在的主題。
// 標籤色:閱讀情境(就地編輯或 Field 層純顯示 mode="view")→ fg-secondary,否則 foreground;停用另走 text-fg-disabled(停用優先,M24)
const LABEL_COLOR_CLASS = 'text-[color:var(--scope-label-color,var(--foreground))]'
// 水平排:沒有框的值(開關 / 單一勾選框,掛 FIELD_FRAMELESS_VALUE_ATTR = data-field-frameless-value)往右內縮到同一欄框內的字線;
// 表單範圍 0。字面寫出屬性名(Tailwind 只掃字面 class,不認樣板字串);兩邊同名由 scripts/gates/browser/reading-context-invariant.mjs 靜態段 S2 鎖。
// 標籤欄的寬要看內容的值(auto / min-content / max-content / fit-content(…) / minmax(…, auto)):同組各列各自算會不等寬,交給 ./field.css「標籤欄」整組一起算。
// 寫死的長度(數字、rem、%)各列各自算也一樣寬,照舊寫在每一列自己的 style。組給的值經元件內變數 --group-label-column 進 CSS(命名同上:掛它的記號 data-field-group 的後半)
const isContentSizedLabel = (width: number | string | undefined): width is string => typeof width === 'string' && /auto|content/.test(width)
const FRAMELESS_VALUE_INSET_CLASS = '[&_[data-field-frameless-value]]:ml-[var(--scope-value-inset,0px)]'
// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const FieldGroupContext = React.createContext<FieldGroupContextValue>({})
// Field 收到的 <FieldLabelAction>(null = 沒有),只包住 Field 的 label 節點:FieldLabel 讀它、畫在標籤行右端
const FieldLabelActionContext = React.createContext<React.ReactNode[] | null>(null)

const Field = React.forwardRef<HTMLDivElement, FieldProps>(
  (
    {
      id: idProp,
      mode = 'edit',
      variant = 'default',
      orientation: orientationProp,
      size: sizeProp,
      required = false,
      disabled: disabledProp = false,
      invalid = false,
      labelWidth,
      controlLayout: controlLayoutProp,
      className,
      style,
      children,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId()
    const id = idProp ?? generatedId
    const labelId = `${id}-label`
    const defaultDescriptionId = `${id}-description`
    const errorId = `${id}-error`

    // FieldGroup cascade:group 的 labelWidth / orientation 是 fallback,單行自己寫的覆寫;labelWidth 數字 = px
    const groupCtx = React.useContext(FieldGroupContext)
    const scope = groupCtx.scope
    const groupOrientation = React.useContext(FieldGroupOrientationContext)
    const orientation = orientationProp ?? groupOrientation ?? 'vertical'
    const groupLabelWidth = React.useContext(FieldGroupLabelWidthContext)
    const labelWidthValue = labelWidth ?? (isContentSizedLabel(groupLabelWidth) ? undefined : groupLabelWidth)
    const effectiveLabelWidth = typeof labelWidthValue === 'number' ? `${labelWidthValue}px` : labelWidthValue

    // mode=disabled 與 disabled prop 任一為 true 即視為 disabled
    const disabled = disabledProp || mode === 'disabled'

    // 在組裡、自己寫了排法或寬 → 整組照一般直欄,不合成兩欄(./field-columns.ts)
    const ownLayout = scope && !isPlainRow({ className, style }) ? '' : undefined

    // 把 children 依 slot 類型分組
    const labelNodes: React.ReactNode[] = []
    const labelActionNodes: React.ReactNode[] = []
    const controlNodes: React.ReactNode[] = []
    const descriptionNodes: React.ReactElement<{ id?: string }>[] = []
    const errorNodes: React.ReactNode[] = []

    flattenChildren(children).forEach((child) => {
      const slot = resolveSlotKind(child)
      if (slot === 'label') labelNodes.push(child)
      else if (slot === 'labelAction') labelActionNodes.push(child)
      else if (slot === 'description' && React.isValidElement<{ id?: string }>(child)) descriptionNodes.push(child)
      else if (slot === 'error') errorNodes.push(child)
      else controlNodes.push(child)
    })

    // 標籤行的次要動作(FieldLabelAction;field.spec.md「Field 次要 action 的預留位置」):交給 FieldLabel 畫在標籤行右端。
    // 沒有 FieldLabel 就沒有標籤行 = 沒有這個位置 → 不畫(同 Polaris Labelled:`labelMarkup = label ? (…{actionMarkup}…) : null`,
    // https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Labelled/Labelled.tsx )
    const labelAction = labelActionNodes.length > 0 ? labelActionNodes : null
    if (process.env.NODE_ENV !== 'production' && labelAction && labelNodes.length === 0) {
      dsDevWarn('field/label-action-without-label', '[Field] <FieldLabelAction> 只畫在標籤行右端;這個 Field 沒有 <FieldLabel>,所以不畫(field.spec.md「Field 次要 action 的預留位置」)')
    }
    const labelArea = labelAction
      ? <FieldLabelActionContext.Provider value={labelAction}>{labelNodes}</FieldLabelActionContext.Provider>
      : labelNodes

    // 解析 control layout：consumer 顯式指定 > primitive 自我宣告 > 預設 inline
    const controlLayout: FieldControlLayout =
      controlLayoutProp ?? detectControlLayout(controlNodes)

    // 解析 size：consumer 顯式 > 範圍同組偏好 > control primitive 偏好(如 InlineEdit='sm')> 所在區域的預設尺寸 > 預設 md
    //   (順序住 field.spec.md「Control 偏好尺寸」;實際組合在下方 resolvedPreferredSize。InlineEdit 進 Field 不指定 size 時自動收 sm)
    // 靜態偵測只看得到直接子元件;包 wrapper / memo / HOC 時由 control 於掛載時註冊補位,
    // 讓 Field 的控件槽高度也跟上(control 自身尺寸走 useResolvedFieldSize 同步解析)。
    const [registeredSize, setRegisteredSize] = React.useState<FieldSize | null>(null)
    const registerPreferredSize = React.useCallback((preferred: FieldSize) => {
      setRegisteredSize((current) => (current === preferred ? current : preferred))
    }, [])
    // Control 自己驗出來的錯誤說明(FieldContext.registerControlError;LinkInput 的網址不合法、Input / Textarea 的超過字數上限):
    // 使用端的 <FieldError> 有字時以使用端為準,一個欄位只畫一行。沒有 control 宣告(其他所有用法)時 controlError 一直是 null,畫面不變。
    const [controlError, registerControlError] = React.useState<string | null>(null)
    const consumerErrorShown = errorNodes.some(
      (node) => React.isValidElement<{ children?: React.ReactNode }>(node) && hasErrorContent(node.props.children),
    )
    const controlErrorNode = controlError != null && !consumerErrorShown ? <FieldError>{controlError}</FieldError> : null
    // 控件要念哪幾段說明(field.spec.md「驗證與 aria 屬性」):直接放的這一次重繪就知道;包在自己的小元件或 div 裡的看不到,
    // 由它掛上時自己登記(field-context.ts useFieldDescriptionIdentity)。沒給 id 的第一段用 `${id}-description`,再來的各用自己的,不掛同一個 id。
    const [nestedDescriptions, setNestedDescriptions] = React.useState<readonly NestedFieldDescription[]>([])
    const registerDescription = React.useCallback((description: NestedFieldDescription) => {
      setNestedDescriptions((list) => [...list, description].sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)))
      return () => setNestedDescriptions((list) => list.filter((registered) => registered !== description))
    }, [])
    let unnamed = 0
    const directIds = descriptionNodes.map((node) => node.props.id ?? (unnamed++ ? `${defaultDescriptionId}-${unnamed}` : defaultDescriptionId))
    const directDescriptions = descriptionNodes.map((node, index) => (
      <FieldDirectDescriptionContext.Provider key={node.key} value={directIds[index]}>{node}</FieldDirectDescriptionContext.Provider>
    ))
    const defaultIsDirect = unnamed > 0
    const nestedDescriptionIds = React.useMemo(() => {
      let free = !defaultIsDirect
      return new Map(nestedDescriptions.map(({ key, own }) => {
        if (own != null || !free) return [key, own ?? key]
        free = false
        return [key, defaultDescriptionId]
      }))
    }, [nestedDescriptions, defaultIsDirect, defaultDescriptionId])
    // 字數計數(field-controls.spec.md「字數計數」;2026-11-26 C7):Input / Textarea 開 showCount 時把字數交給 Field(registerControlCount),
    // 說明那一行換成「說明在左、計數在右端」;沒有說明時那一行只有計數。沒有 control 交字數時 controlCount 一直是 null,說明照舊、畫面不變。
    const countId = `${id}-count`
    const [controlCount, registerControlCount] = useFieldCountRegistry()
    const descriptionArea = controlCount
      ? <FieldDescriptionRow description={directDescriptions} count={{ ...controlCount, disabled: disabled || controlCount.disabled }} countId={countId} />
      : directDescriptions
    // 控件宣告撐滿(FieldContext.registerControlHeight,公開入口 useFieldFillHeight;Textarea height="fill" 2026-12-01 BL-154、產品自訂控件 2026-12-20 BL-775):
    // Field 的根在所在的 flex 直欄裡長高(grow),控件那一層也長高、改成直欄讓控件撐滿(field.spec.md「FieldContext」表)。在 FieldGroup 裡時也告訴那一組,那一組跟著長高。
    // 根同時帶 data-field-fill:容器主體最後一個東西是撐滿的欄位 → 底 loose、不收尾(layoutSpace.css bottom-fill-field;layoutSpace.spec.md 總原則 ④)
    // 沒有 control 宣告時 controlHeight 一直是 null,畫面不變。
    const [controlHeight, registerControlHeight] = React.useState<'fill' | null>(null)
    const fillsHeight = controlHeight === 'fill'
    // Field 的 id 只給一個控件(field-context.ts useFieldControlIdentity):排隊領,隊伍第一個拿到;它卸載時由下一個接手。
    // 一起掛上時 layout effect 由前往後跑,隊伍第一個就是畫面上的第一個;後來才出現、重掛、換位置的會排錯 → settleControlId 照 DOM 先後換過來。
    const controlIdQueue = React.useRef<Array<{ setTaken: (taken: boolean) => void; ownId: string }>>([])
    // 使用端自己給 `id` 的控件不領 Field 的 id,登記在這裡;畫面上排最前面的是它時,標籤改指它(field.spec.md「一個 Field 放一組控件」)
    const ownControlIds = React.useRef<string[]>([])
    const [ownControlId, setOwnControlId] = React.useState<string>()
    const settleControlId = React.useCallback(() => {
      let target = document.getElementById(id), targetId: string | undefined
      for (const ownId of ownControlIds.current) {
        const el = document.getElementById(ownId)
        if (el && !(target && target.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) [target, targetId] = [el, ownId]
      }
      setOwnControlId(targetId)
      const [holder, ...others] = controlIdQueue.current
      if (!others.length) return
      // 剛接手、還沒重繪的那一個,元素上還是自己的 id → 先找自己的,再找 Field 的
      let first = holder, firstEl = document.getElementById(holder.ownId) ?? document.getElementById(id)
      for (const other of others) {
        const el = document.getElementById(other.ownId)
        if (el && firstEl && firstEl.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) [first, firstEl] = [other, el]
      }
      if (first === holder) return
      controlIdQueue.current = [first, ...controlIdQueue.current.filter((queued) => queued !== first)]
      holder.setTaken(true)
      first.setTaken(false)
    }, [id])
    const claimControlId = React.useCallback((setTaken: (taken: boolean) => void, ownId: string) => {
      const claim = { setTaken, ownId }
      controlIdQueue.current.push(claim)
      setTaken(controlIdQueue.current[0] !== claim)
      if (ownControlIds.current.length) resettle()
      return () => {
        if (ownControlIds.current.length) resettle()
        const wasFirst = controlIdQueue.current[0] === claim
        controlIdQueue.current = controlIdQueue.current.filter((queued) => queued !== claim)
        if (!wasFirst) return
        controlIdQueue.current[0]?.setTaken(false)
        settleControlId()
      }
    }, [settleControlId])
    // 掛上、卸下或換 `id` 都讓 Field 重繪一次,由下面那個 effect 對(卸下的當下元素還在畫面上,對不準)
    const [, resettle] = React.useReducer((n: number) => n + 1, 0)
    const registerOwnControlId = React.useCallback((ownId: string) => {
      ownControlIds.current.push(ownId)
      resettle()
      return () => {
        ownControlIds.current.splice(ownControlIds.current.indexOf(ownId), 1)
        resettle()
      }
    }, [])
    // 換位置沒有人掛上或卸下 → 每次重繪後對一次;只有一個控件時什麼都不做
    useLayoutEffect(settleControlId)
    const registerFillToGroup = groupCtx.registerFill
    useLayoutEffect(() => {
      if (!registerFillToGroup) return undefined
      registerFillToGroup(id, fillsHeight)
      return () => registerFillToGroup(id, false)
    }, [registerFillToGroup, id, fillsHeight])

    const detectedSize = detectPreferredSize(controlNodes)
    const controlPreferredSize = detectedSize ?? registeredSize
    // 同組同高(field.spec.md「閱讀情境」;繪製前登記):在組裡、自己沒寫 size 的列把控件偏好登記給範圍;
    // 自己寫了 size 的列不登記(那一列的控件偏好已被它蓋掉,不該再帶動別列)。
    const registerToScope = scope?.registerPreferredSize
    const ownPreferenceForScope = sizeProp == null ? controlPreferredSize : null
    useLayoutEffect(() => {
      if (!registerToScope) return undefined
      registerToScope(id, ownPreferenceForScope)
      return () => registerToScope(id, null)
    }, [registerToScope, id, ownPreferenceForScope])
    // 解析順序:Field 自己寫的 → 範圍的同組偏好(各列控件偏好,不同時取最小)→ 自己控件的偏好 → 所在區域的預設尺寸 → md
    //   所在區域(2026-12-18;區域清單與各給哪一檔住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」;
    //   field-context.ts FieldSurfaceSizeContext 的 region)。收了它也算明確(sizeExplicit)→ 欄位裡的控件、按鈕整欄跟著。
    //   不登記給範圍(上方 ownPreferenceForScope 只看控件偏好):區域值是容器給的預設,不是哪一列控件的偏好。
    const regionSize = useFieldRegionSize()
    const resolvedPreferredSize = sizeProp ?? scope?.preferredSize ?? controlPreferredSize ?? regionSize
    const size: FieldSize = resolvedPreferredSize ?? 'md'
    const sizeExplicit = resolvedPreferredSize != null

    // 公開的欄位狀態保留預設 id。控件只連到實際畫出的說明，使用端另給的 id 優先。包起來的在控件那一層,排在直接放的前面
    const descriptionId = [...nestedDescriptionIds.values(), ...directIds].join(' ') || undefined
    const contextValue = React.useMemo<FieldContextValue>(
      () => ({
        id,
        labelId,
        defaultDescriptionId,
        descriptionId,
        registerDescription,
        nestedDescriptionIds,
        errorId,
        mode,
        variant,
        disabled,
        required,
        invalid,
        size,
        sizeExplicit,
        registerPreferredSize,
        registerControlError,
        countId,
        registerControlCount,
        registerControlHeight,
        claimControlId,
        settleControlId,
        registerOwnControlId,
        ownControlId,
        orientation,
        controlLayout,
        labelAuto: effectiveLabelWidth == null || isContentSizedLabel(effectiveLabelWidth),
        hasFieldWrapper: true,
      }),
      [id, labelId, defaultDescriptionId, descriptionId, registerDescription, nestedDescriptionIds, errorId, mode, variant, disabled, required, invalid, size, sizeExplicit, registerPreferredSize, registerControlError, countId, registerControlCount, registerControlHeight, claimControlId, settleControlId, registerOwnControlId, ownControlId, orientation, controlLayout, effectiveLabelWidth]
    )

    // Control area：兩種佈局模型,「第一行內容中線」都錨在 field-height/2,
    // 跟 FieldLabel 在 horizontal 模式下的對齊自然一致(inline:標籤 min-h + justify-center;block:標籤 padding-top 公式)。
    //
    // - inline: min-h-field-{size} + items-center
    //   單行 control(Input、Button 等)中線置中於 min-h box。
    //
    // - block:  flex-col + items-start(不設 min-h、不加 padding-top,內容自己決定高度)
    //   多行 control(RadioGroup 等),第一行中線由 block primitive 自帶 py 推到
    //   field-height/2,後續 item 自然往下流。
    // Block control area 不加額外 paddingTop——block primitive(RadioGroup 等)
    // 的子元件(SelectionItem)已自帶 py = calc((field-height - 1lh) / 2),
    // 第一個 item 的文字自然落在 field-height/2。額外加 paddingTop 會 double padding。
    //
    // 控件宣告撐滿(fillsHeight):控件那一層長高(grow)、改成直欄(控件在裡面以 grow 撐滿;inline 的 items-center 會讓控件縮回自己的高)
    const controlArea =
      controlLayout === 'block' ? (
        <div
          className={cn('flex flex-col items-start min-w-0', fillsHeight && 'grow')}
          data-field-slot="control"
          data-field-control-layout="block"
        >
          {controlNodes}
        </div>
      ) : (
        <div
          className={cn('flex items-center min-w-0', MIN_H_CLASS[size], orientation === 'horizontal' && FRAMELESS_VALUE_INSET_CLASS, fillsHeight && 'grow flex-col items-stretch')}
          data-field-slot="control"
          data-field-control-layout="inline"
        >
          {controlNodes}
        </div>
      )

    // Horizontal：grid 兩欄，label 在左、content 欄堆疊（control → description → error）
    if (orientation === 'horizontal') {
      return (
        <FieldContext.Provider value={contextValue}>
          <div
            ref={ref}
            // 撐滿:根在所在的 flex 直欄裡長高;grid 的那一列跟著撐到根的高(auto 列預設撐滿),右欄以 self-stretch 跟上(標籤仍靠上)
            className={cn('grid gap-x-3 items-start', fillsHeight && 'grow', className)}
            style={{
              // label 欄寬直接寫進欄定義(2026-11-15 前經元件內變數 --field-label-width 轉一手:那個名字的開頭
              // 跟共用刻度 --field-* 同一族,看起來像全系統的值;它只在這個元素上設、只在這個元素上讀,稽核 P20)。
              // 沒有人給寬 → 不寫,掛 data-field-label-auto:在 FieldGroup 裡跟整組共用一條標籤欄,不在組裡由標籤撐開(兩種欄定義都住 ./field.css「標籤欄」)
              ...(effectiveLabelWidth == null ? null : { gridTemplateColumns: `${effectiveLabelWidth} minmax(0, 1fr)` }),
              ...style,
            }}
            data-field-label-auto={effectiveLabelWidth == null ? '' : undefined}
            data-field-own-layout={ownLayout}
            data-field-orientation="horizontal"
            data-field-scope={scope ? undefined : ''}
            data-field-mode={mode}
            data-field-size={size}
            data-field-disabled={disabled ? '' : undefined}
            data-field-invalid={invalid ? '' : undefined}
            data-field-fill={fillsHeight ? '' : undefined}
            {...props}
          >
            {labelArea}
            <div className={cn('flex flex-col gap-1 min-w-0', fillsHeight && 'self-stretch')}>
              {controlArea}
              {descriptionArea}
              {errorNodes}
              {controlErrorNode}
            </div>
          </div>
        </FieldContext.Provider>
      )
    }

    // Vertical（預設）：單欄 flex-col
    return (
      <FieldContext.Provider value={contextValue}>
        <div
          ref={ref}
          // 撐滿:根在所在的 flex 直欄裡長高(控件那一層再往下長,見上方 controlArea)
          className={cn('flex flex-col gap-1 min-w-0', fillsHeight && 'grow', className)}
          style={style}
          data-field-own-layout={ownLayout}
          data-field-orientation="vertical"
          data-field-scope={scope ? undefined : ''}
          data-field-mode={mode}
          data-field-size={size}
          data-field-disabled={disabled ? '' : undefined}
          data-field-invalid={invalid ? '' : undefined}
          data-field-fill={fillsHeight ? '' : undefined}
          {...props}
        >
          {labelArea}
          {controlArea}
          {descriptionArea}
          {errorNodes}
          {controlErrorNode}
        </div>
      </FieldContext.Provider>
    )
  }
)
Field.displayName = 'Field'

// ── FieldLabel ──────────────────────────────────────────────────────────────

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  /**
   * 強制渲染 required 星號（覆寫 Field context 的 required）。
   * 若未設定，預設讀 context。
   */
  required?: boolean
  /**
   * 在 label 文字後方顯示 info icon (ℹ)，hover 出現 tooltip 說明。
   * 傳 string → tooltip 內容。
   *
   * Info icon 是「給資訊」的觸發處（hit-area-canonical.md 三-1），不是行內動作：
   * 平常 fg-muted、滑過 fg-secondary，游標一般箭頭（點下去不做事）。
   * label 的主要互動是 input，info 只是補充說明。
   */
  info?: string
}

/**
 * 點標籤時,把焦點交給瀏覽器不會自己交的控件(規則 field.spec.md「一個 Field 放一組控件」)。
 *
 * `<label for>` 只替瀏覽器可標示的元素(button / input / select / textarea …,https://html.spec.whatwg.org/multipage/forms.html#category-label)給焦點。
 * DS 的觸發欄位是 `<div role="combobox">`(Select / Combobox / PeoplePicker / DatePicker / TimePicker)、日期區間的 `id` 在外框上 ——
 * `for` 指得到,點了卻什麼都不發生,焦點留在 body。`label.control` 有值 = 瀏覽器自己會交,這裡不碰(勾選框點一下還是只切一次)。
 * 只給焦點、不替它點:選單不打開。控件本身不收焦點(日期區間的外框)→ 給裡面第一個可標示的元素,同 HTML 對沒寫 `for` 的 label 的取法。
 * 同一個做法:React Aria(https://unpkg.com/react-aria@3.54.0/dist/private/select/useSelect.mjs `labelProps.onClick` → `ref.current?.focus()`)、
 * MUI(https://unpkg.com/@mui/material@9.6.0/Select/SelectInput.js:325–342,點標籤 → `displayRef.current.focus()`)、
 * Base UI(https://unpkg.com/@base-ui/react@1.10.0/internals/labelable-provider/useLabel.mjs `focusControl`)。
 * 標籤裡的字自己跳出的提示(畫在 body)不算點標籤 —— 跟瀏覽器對原生欄位一樣,只認 DOM 上在標籤裡的。
 */
function focusLabelledControl(label: HTMLLabelElement, pressed: EventTarget): void {
  if (label.control || !(pressed instanceof Element) || !label.contains(pressed) || isOwnPointerTarget(label, pressed)) return
  const control = label.ownerDocument.getElementById(label.htmlFor)
  if (!control || control.getAttribute('aria-disabled') === 'true' || focusFromPointer(control)) return
  const inner = control.querySelector<HTMLElement>(':is(button, input, select, textarea):enabled')
  if (inner) focusFromPointer(inner)
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const FieldLabel = React.forwardRef<HTMLLabelElement, FieldLabelProps>(
  ({ className, required: requiredProp, info, htmlFor: htmlForProp, style, children, ...props }, ref) => {
    const ctx = useFieldContext()
    const required = requiredProp ?? ctx?.required ?? false
    const disabled = ctx?.disabled ?? false
    const htmlFor = htmlForProp ?? ctx?.ownControlId ?? ctx?.id
    // 純顯示(`<Field mode="view">`)底下沒有輸入框可對:`<label for>` 指向不存在的控件 = a11y 錯(axe label 類規則),
    // 改渲 span(同 id,控件的 aria-labelledby 照樣接得到)。
    // 直接讀 ctx.mode(不走 useResolvedFieldMode):這是 Field 讀自己的 mode prop,不是子控件解析 cascade;
    // resolver 是給控件合併「自己的 prop + Field 狀態」用的(field-controls.spec.md「Field context cascade」),Field/ 本身在 check-field-cascade-resolve.mjs 豁免(BL-381 L-30 判放行)
    const isViewMode = ctx?.mode === 'view'
    const isHorizontal = ctx?.orientation === 'horizontal'
    const controlLayout = ctx?.controlLayout ?? 'inline'
    const size: FieldSize = ctx?.size ?? 'md'

    // Horizontal 模式對齊策略 — 依 controlLayout 分兩套 (CSS-only, 不需 JS 測量)
    //
    // ── Inline control (Input / Button / Switch / SegmentedControl) ──
    //   Control 有固定單行高度 = field-height,可以對齊中線。
    //   策略: min-h-field-{size} + flex flex-col + justify-content: center
    //
    //   1) 短 label (總高 ≤ field-height):
    //      min-h 生效 → 容器 = field-height → justify-center 把 label 垂直置中
    //      第一行 top = (field-height - 1lh)/2 → 第一行中線對齊 control 中線 ✓
    //   2) 長 label (總高 > field-height):
    //      min-h 被內容撐大 → 容器 = label 總高 → justify-center 無作用(內容已填滿)
    //      第一行 top = 0 → label top 對齊 control top ✓
    //
    // ── Block control (RadioGroup / CheckboxGroup) ──
    //   Control 是多行群組,沒有「整體中線」可以對齊;錨點是「第一個 item 的第一行
    //   中線永遠在 field-height/2」,由 SelectionItem 的 py 維持。
    //   策略: padding-top = (field-height - 1lh)/2 — 把 label 第一行推到同樣位置。
    //
    //   這個策略對任何 label 長度都正確:label 第一行永遠與第一個 item 第一行對齊,
    //   label 超出 control 時往下流(因為 block control 通常本來就很高,不會有
    //   inline 模式那種「label 比 control 高」的視覺問題)。
    //
    // 內層 <span>: 只有 inline 策略需要(flex-col 會把 * 星號和 label 文字縱向堆疊,
    // 必須包一層讓兩者 inline 同行)。block 策略可以不包,但為了 DOM 一致性一律包。
    const horizontalInlineClass =
      isHorizontal && controlLayout === 'inline'
        ? cn('flex flex-col justify-center', MIN_H_CLASS[size])
        : undefined

    // 沒有人給標籤欄寬(labelAuto)時,inline 也上下各補同一個值:一行 = 剛好 field-height、位置不變;超過上限換行時第一行照樣對值的第一行
    // (寫了 labelWidth 的維持上面 2):齊頂)
    const horizontalLinePad = `calc((${FIELD_HEIGHT_VAR[size]} - 1lh) / 2)`
    const horizontalPadStyle: React.CSSProperties | undefined =
      isHorizontal && controlLayout === 'block' ? { paddingTop: horizontalLinePad }
        : isHorizontal && ctx?.labelAuto ? { paddingBlock: horizontalLinePad }
          : undefined

    // ⓘ 是 <button>(HTML「可被標籤的元素」),HTML 不准它住在 <label> 裡(WHATWG label 的內容規定:不得含 labelable 後代,
    // 除了它標的那個控件;2026-11-26 產品 canary 回報 C8 (b))—— 住在裡面時,控件經 aria-labelledby / <label for> 算出的讀屏名稱
    // 會把 ⓘ 的說明文字一起念進去。有 ⓘ 時改成:外層 span 帶版面(同一組 class / style / data-field-slot,版面與顏色不變),
    // <label> 只包星號 + 標籤文字,ⓘ 是它的兄弟。沒有 ⓘ(或檢視態本來就是 span)維持原本單一 <label> / <span>。
    // 點擊範圍不變:修前整個標籤列(含文字右邊、文字與 ⓘ 之間 4px、橫排時整個標籤欄)都是 <label>,點空白處會交給控件;
    // 拆開後外層把「點在自己或那層 inline-flex 上」(= ⓘ 與文字以外的空白)轉成點 <label>,交給瀏覽器原生的 label 行為(聚焦 / 勾選照舊)。
    // 點在 <label> 本身已由原生處理、點 ⓘ 是看說明,兩者都不轉(轉了會重複觸發:勾選框一下切兩次)。
    const showInfo = Boolean(info) && !disabled
    // 標籤行右端的次要動作(Field 交來的 <FieldLabelAction>,field.spec.md「Field 次要 action 的預留位置」):它是 <button>,同 ⓘ 不能住在 <label> 裡 → 一樣拆開
    const labelAction = React.useContext(FieldLabelActionContext)
    const split = (showInfo || labelAction != null) && !isViewMode
    const RootTag = (isViewMode || split ? 'span' : 'label') as 'label'
    const TextTag = (split ? 'label' : 'span') as 'label'
    const labelAttrs = {
      ref,
      id: ctx?.labelId,
      htmlFor: isViewMode ? undefined : htmlFor,
      // 2026-06-10 a11y:styled-disabled label 必明告 inactive(WCAG 1.4.3 inactive-UI 豁免需可機判;
      // axe 對無 aria-disabled 的 fg-disabled 文字誤報 color-contrast — deep-audit 抓 8 筆)
      'aria-disabled': disabled || undefined,
      ...props,
      // 使用端自己的 onClick 先跑;它擋了預設 = 這一下不要瀏覽器的標籤行為,也就不交焦點
      onClick: (e: React.MouseEvent<HTMLLabelElement>) => {
        props.onClick?.(e)
        if (!isViewMode && !disabled && !e.defaultPrevented) focusLabelledControl(e.currentTarget, e.target)
      },
    }
    // 外層只轉「點在空白處」的那一下(= 自己、那層 inline-flex、裝 ⓘ 的格子,有次要動作時再加標籤行那一層);label.click() 走瀏覽器原生的 label 行為。
    // 點在 <label>、ⓘ、次要動作上的不轉(各自有自己的行為)
    const forwardBlankClick = (e: React.MouseEvent<HTMLElement>) => {
      const target = e.target as Element
      const blank = target === e.currentTarget || target === e.currentTarget.firstChild || target.hasAttribute('data-field-label-row')
      if (!blank) return
      e.currentTarget.querySelector<HTMLLabelElement>('label')?.click()
    }
    // 這一層與裡面的字都要能縮到外層那麼寬(max-w-full / min-w-0),長字才斷得開、ⓘ 與動作不被擠走;有次要動作時點了算空白處(data-field-label-row)
    const labelLine = (
      <span
        className="inline-flex items-start gap-1 min-w-0 max-w-full"
        data-field-label-row={labelAction != null ? '' : undefined}
      >
        <TextTag {...(split ? labelAttrs : {})} className="min-w-0">
          {required && (
            <span
              aria-hidden="true"
              className={disabled ? 'text-fg-disabled' : 'text-fg-muted'}
            >
              *
            </span>
          )}
          {children}
        </TextTag>
        {/* ⓘ = 公開元件 InfoTooltip(長相、游標、讀屏名稱的理由都住 info-tooltip.tsx / info-tooltip.spec.md)。
            size="md" 明寫:標籤字級固定 text-body、不隨欄位尺寸變(field-context.ts FIELD_TEXT_CLASS),
            所以 ⓘ 固定 16,不跟著外面可能有的列尺寸走。
            放在一行高格子(ItemPrefix)裡:標籤換行時 ⓘ 留在第一行(element-anatomy.spec.md「第一行中線」);格子裡 ⓘ 上下的空白照舊算標籤的空白處 */}
        {showInfo && info && <ItemPrefix data-field-label-row=""><InfoTooltip info={info} size="md" /></ItemPrefix>}
      </span>
    )
    return (
      <RootTag
        {...(split ? { onClick: forwardBlankClick } : labelAttrs)}
        className={cn(
          FIELD_TEXT_CLASS,
          'font-normal select-none',
          // 沒有空白的長字在字中間斷,不撐開表單、不蓋到值上(field-group.spec.md「標籤欄寬」)。標籤在左、欄寬看標籤內容時要連最小寬一起縮,
          // 不然欄照樣被長字撐開;其餘不縮最小寬 —— 縮了,放在寬照內容的地方(表格格子)時連一般英文標籤都會被斷開
          isHorizontal && ctx?.labelAuto ? 'wrap-anywhere' : 'break-words',
          // 停用優先(M24);否則讀標籤色變數(./field.css 在閱讀情境把它設在標籤自己身上 = fg-secondary;表單不設 → 後備 foreground;field.spec.md「閱讀情境」)
          disabled ? 'text-fg-disabled' : LABEL_COLOR_CLASS,
          horizontalInlineClass,
          className
        )}
        style={{ ...horizontalPadStyle, ...style }}
        data-field-slot="label"
        data-field-disabled={disabled ? '' : undefined}
      >
        {labelAction == null ? labelLine : (
          // 標籤行 = [標籤(可換行)][次要動作(貼右端)](field.spec.md「Field 次要 action 的預留位置」):兩端對齊,同 FieldDescriptionRow 的
          // 「說明在左、計數在右端」(field-count.tsx;間距 gap-x-3 = Field 欄與欄的水平間距)。動作與標籤同字級同行高、items-start →
          // 標籤第一行與動作同一條基線,標籤行不因動作長高;兩層標 data-field-label-row = 點了算空白處(交給控件,同上方 forwardBlankClick)
          <span className="flex items-start gap-x-3 min-w-0" data-field-label-row="">
            {labelLine}
            <span className="ml-auto flex shrink-0">{labelAction}</span>
          </span>
        )}
      </RootTag>
    )
  }
)
FieldLabel.displayName = 'FieldLabel'

// ── FieldLabelAction ────────────────────────────────────────────────────────

/**
 * 欄位的次要動作(「重設」「全選」「從範本帶入」)—— 寫成 Field 的直接子元素,Field 把它畫在**標籤行右端**
 *(field.spec.md「Field 次要 action 的預留位置」;2026-08-05 user 拍板位置與形式,0.1.0-beta.158 實作)。
 *
 * 長相 = 連結樣文字:字級與行高同 FieldLabel(FIELD_TEXT_CLASS)、主色字、滑過 / 按下換深一階 —— 色與字重照 Button `link` variant
 *(button.tsx `link:` 那一組;不用 Button 本身:它有固定高的框與自己的行高,會把標籤行撐高,field.spec.md 該段 (1))。
 * 不增高的三個盒子條件(同一段):沒有上下內距 / 沒有固定高、單行不換行(whitespace-nowrap)、不用內距撐大 —— 點得到的範圍就是那行字。
 *
 * - Field `disabled`(或 mode="disabled")→ 跟著停用(停用色、不能按;M24 停用優先)。自己也收 `disabled`。
 * - 讀屏:名稱 = 按鈕上的字;另以 `aria-describedby` 指向這個欄位的標籤(同一頁好幾個「重設」時聽得出是哪一欄的)【AI 推導】;自己傳 `aria-describedby` 時用自己的。
 * - 預設 `type="button"`(在 `<form>` 裡不會被當成送出鈕)。
 * - 沒有 FieldLabel 的 Field 不畫它(沒有標籤行 = 沒有這個位置);唯讀 / 純顯示時要不要給由產品決定(通常不給:它會改值)。
 */
export interface FieldLabelActionProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const FieldLabelAction = /* @__PURE__ */ named('FieldLabelAction', /* @__PURE__ */ React.forwardRef<HTMLButtonElement, FieldLabelActionProps>(
  ({ className, disabled: disabledProp, type, 'aria-describedby': describedBy, ...props }, ref) => {
    const ctx = useFieldContext()
    const disabled = Boolean(disabledProp) || (ctx?.disabled ?? false)
    // 按了之後自己變停用(例:「重設」把值改回預設 → 自己停用)/ 整個 Field 在握著焦點時被停用:焦點留在原處,不掉到 body
    //(keyboard-model-canonical.md「按了之後自己變停用:焦點留在原處」;與 Button 同一份 lib/focusable-disabled.ts)。停用長相看 `disabled`,兩種一樣
    const focusable = useFocusableDisabled({ disabled })
    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        disabled={focusable.nativeDisabled}
        aria-disabled={focusable.focusableDisabled || undefined}
        data-disabled-focusable={focusable.focusableDisabled ? '' : undefined}
        aria-describedby={describedBy ?? ctx?.labelId}
        className={cn(
          FIELD_TEXT_CLASS,
          // 單行、不縮、字重與圓角同 Button(焦點框跟著圓角);沒有任何內距 / 高度 class
          'inline-flex shrink-0 whitespace-nowrap font-medium rounded-md select-none',
          // hover 字色瞬間切換,不寫 transition-colors(tokens/motion/motion.spec.md「hover 回饋不做過渡」)
          disabled
            ? 'text-fg-disabled cursor-not-allowed'
            : 'cursor-pointer text-primary hover:text-primary-hover active:text-primary-active',
          className
        )}
        data-field-slot="label-action"
        {...(focusable.focusableDisabled ? stripActivationHandlers(props) : props)}
        onFocus={(e) => { focusable.onFocus(); props.onFocus?.(e) }}
        onBlur={(e) => { focusable.onBlur(); props.onBlur?.(e) }}
        {...(focusable.focusableDisabled ? { onClick: blockActivation, onDoubleClick: blockActivation } : null)}
      />
    )
  }
))

// ── FieldDescription ────────────────────────────────────────────────────────

const FieldDescription = /* @__PURE__ */ named('FieldDescription', /* @__PURE__ */ React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, id: idProp, ...props }, ref) => {
  const ctx = useFieldContext()
  const disabled = ctx?.disabled ?? false
  const identity = useFieldDescriptionIdentity(idProp)

  return (
    <p
      ref={useComposedRefs<HTMLParagraphElement>(identity.ref, ref)}
      id={identity.id}
      className={cn(
        FIELD_TEXT_CLASS,
        'break-words',
        disabled ? 'text-fg-disabled' : 'text-fg-secondary',
        className
      )}
      data-field-slot="description"
      // 2026-09-29 a11y(待辦總帳 OE21):與上方 FieldLabel 同一條理由 —— styled-disabled 的說明文字必明告 inactive,
      // 否則 axe color-contrast 把 fg-disabled(#BFBFBF,1.83:1)當一般文字誤報(field 色彩對照 / 狀態行為兩則 story 各 1 筆)
      aria-disabled={disabled || undefined}
      {...props}
    >
      {children}
    </p>
  )
}))

// ── FieldError ──────────────────────────────────────────────────────────────

const FieldError = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, id: idProp, ...props }, ref) => {
  const ctx = useFieldContext()

  // 無內容不渲染，避免空殼佔位
  if (!hasErrorContent(children)) return null

  return (
    <p
      ref={ref}
      id={idProp ?? ctx?.errorId}
      className={cn(FIELD_TEXT_CLASS, 'break-words text-error-text', className)}
      data-field-slot="error"
      role="alert"
      {...props}
    >
      {children}
    </p>
  )
})
FieldError.displayName = 'FieldError'

// ── FieldGroup ──────────────────────────────────────────────────────────────
// 垂直堆疊多個 Field，共用 gap 節奏。
// 用於表單中多個欄位排列。

export interface FieldGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 同一 group 內所有 horizontal Field 共用的 label 欄寬度 —— 跟單一 Field 的 `labelWidth` **同一個名字、同一種值**
   *(2026-11-15「尺寸:甲」:同一個值不再有兩個名字)。數字 = px;也收任何 CSS length 字串(`"10rem"` / `"30%"` 等)。
   * 不寫 = 整組等寬,跟著最長的那個標籤;要上限寫 `fit-content(上限)`,到了上限才換行,整組照樣等寬(field-group.spec.md「標籤欄寬」)。
   * 包在另一個 FieldGroup 裡、外層寫死了寬時,不寫 = 沿用外層的寬。從組裡打開的對話框、面板不收。
   *
   * 單一 Field 可以用自己的 `labelWidth` prop 覆寫 cascade 值。
   */
  labelWidth?: number | string
  /**
   * 組裡沒有自己寫 `orientation` 的 Field 都用這一種排法 —— 跟單一 Field 的 `orientation` 同一個名字、同一種值。
   * 不寫 = 沿用外層 FieldGroup;外層也沒寫 = `'vertical'`(標籤在上)。單一 Field 自己寫的優先。從組裡打開的對話框、面板不跟著變。
   */
  orientation?: FieldOrientation
}

// 欄位垂直間距 = `--layout-space-loose`,**不開放 per-instance 選檔**(2026-09-12 AI 建議、user 採納;出處住 field-group.spec.md)。
// 閱讀情境(範圍裡有就地編輯)也是 loose、沒有例外(2026-11-28 撤回 0.1.0-beta.153 的閱讀情境 tight;經過與 user 原話住 field-group.spec.md)。
//
// 這是回歸 DS 自己早就寫下的規則:`layoutSpace.spec.md`「親疏 3 級」逐字把
// 「跨範疇 + parallel / independent」的例子列為「**form fields stack(parallel inputs)**」→ 規則 3 = **loose**。
// 表單間距是**系統級**設定,要調就整個 density 一起調(md 16px / lg 24px),不是每個表單各自挑。
//
// 原本的 `gap?: 'compact' | 'normal' | 'loose'`(硬寫 gap-3/4/6、凍結不隨 density)來自
// 2026-04-10 的 `9917993e`,commit 訊息宣稱「rename to shadcn conventions」(git show 9917993e 核對)——(來源:https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/field.tsx#L44)
// 但 shadcn 的 `FieldGroup` **根本沒有 gap prop**(props 只有 className,間距由元件固定),
// 那三檔是重構時自己長出來的,沒有任何 user 決定背書。實際使用也證實它不帶資訊:
// 全 repo 33 個 `<FieldGroup>` 只有 2 個傳過 gap(1 個 compact 無理由、1 個傳的就是預設值),
// `loose` 一次都沒用過。世界級同樣沒有一家開放 per-instance 檔位:
// shadcn 元件固定 / MUI Stack 任意數值經 `theme.spacing()` 換算(「The spacing value can be any number, including decimals,
// or a string.」https://mui.com/material-ui/react-stack/ )/ Ant 全域 component token `itemMarginBottom`
// (https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/form/style/index.ts )
// 走 ConfigProvider 的 `theme.components`(「Modify Component Token and Alias Token applied to components」,
// https://github.com/ant-design/ant-design/blob/615d1baef4a4d3197bd611651e6415d15d8bb4ca/docs/react/customize-theme.en-US.md )。
//
// md density 下新舊值都是 16px,所以 33 個用法裡 32 個視覺零變化;lg 下從凍結的 16px 變成 24px,
// 也就是開始履行 density 的承諾。
//
// 範圍(2026-11-25,field.spec.md「閱讀情境」):最外層 FieldGroup 掛 `data-field-scope`、持有同組同高的登記;內層 FieldGroup 沿用外層的範圍。
// 同組同高是內部機制,FieldGroup **不新增**公開的 size 參數(某一列要固定尺寸,照舊在那個 Field 上寫 size)。
const FieldGroup = /* @__PURE__ */ named('FieldGroup', /* @__PURE__ */ React.forwardRef<HTMLDivElement, FieldGroupProps>(
  ({ className, labelWidth, orientation: orientationProp, style, ...props }, ref) => {
    const parent = React.useContext(FieldGroupContext)
    const outerOrientation = React.useContext(FieldGroupOrientationContext)
    // 外層看內容的寬不往內傳:那由共用的標籤欄帶進來(./field.css「標籤欄」)
    const outerLabelWidth = React.useContext(FieldGroupLabelWidthContext)
    const groupLabelWidth = labelWidth ?? (isContentSizedLabel(outerLabelWidth) ? undefined : outerLabelWidth)
    const [preferences, setPreferences] = React.useState<Readonly<Record<string, FieldSize>>>({})
    const registerPreferredSize = React.useCallback((key: string, size: FieldSize | null) => {
      setPreferences((current) => {
        if (size == null) {
          if (!(key in current)) return current
          const next = { ...current }
          delete next[key]
          return next
        }
        return current[key] === size ? current : { ...current, [key]: size }
      })
    }, [])
    const preferredSize = resolveGroupPreferredSize(Object.values(preferences))
    const ownScope = React.useMemo<FieldScopeValue>(
      () => ({ registerPreferredSize, preferredSize }),
      [registerPreferredSize, preferredSize],
    )
    const scope = parent.scope ?? ownScope
    // 撐滿(Field 的控件宣告撐滿,Textarea height="fill"):組裡有人撐滿 → 這一組也在所在的 flex 直欄裡長高,內層組再往外一層登記
    const [fillers, setFillers] = React.useState<ReadonlySet<string>>(() => new Set())
    const registerFill = React.useCallback((key: string, fill: boolean) => {
      setFillers((current) => {
        if (current.has(key) === fill) return current
        const next = new Set(current)
        if (fill) next.add(key)
        else next.delete(key)
        return next
      })
    }, [])
    const fillsHeight = fillers.size > 0
    const groupKey = React.useId()
    const registerFillToParent = parent.registerFill
    useLayoutEffect(() => {
      if (!registerFillToParent) return undefined
      registerFillToParent(groupKey, fillsHeight)
      return () => registerFillToParent(groupKey, false)
    }, [registerFillToParent, groupKey, fillsHeight])
    const groupCtxValue = React.useMemo(
      () => ({ scope, registerFill }),
      [scope, registerFill],
    )
    const columns = groupColumns({ className, style }, props.children)
    const groupRef = useMarkInlineLayout(columns, ref)
    return (
      <FieldGroupContext.Provider value={groupCtxValue}>
        <FieldGroupOrientationContext.Provider value={orientationProp ?? outerOrientation}>
          <FieldGroupLabelWidthContext.Provider value={groupLabelWidth}>
            <div
              ref={groupRef}
              // 直欄(display / flex-direction)與「整組共用一條標籤欄」的 grid 都住 ./field.css「標籤欄」(@layer base:使用端的 class 一律蓋得過,例 hidden)
              className={cn('min-w-0 gap-[var(--layout-space-loose)]', fillsHeight && 'grow', className)}
              style={isContentSizedLabel(labelWidth) ? { '--group-label-column': labelWidth, ...style } as React.CSSProperties : style}
              data-field-group=""
              data-field-columns={columns}
              data-field-scope={parent.scope ? undefined : ''}
              {...props}
            />
          </FieldGroupLabelWidthContext.Provider>
        </FieldGroupOrientationContext.Provider>
      </FieldGroupContext.Provider>
    )
  }
))

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const fieldMeta = {
  component: 'Field',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — field-wrapper compoundVariants 無按壓態(TimePicker 2026-07-04 audit 同結論)(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-error-text', 'text-fg-disabled', 'text-fg-muted', 'text-fg-secondary', 'text-foreground'],
    ring: [],
  },
} as const

export { Field, FieldLabel, FieldLabelAction, FieldDescription, FieldError, FieldGroup }

// form-validation.spec.md 可執行層(per-component index gen 只 re-export 主檔,故經此公開)
export { useFieldState, useFieldFillHeight, type FieldState } from './field-context'
// 產品自己做的欄位控件的外框(BL-149):與 DS 欄位同一份外框 class;field-wrapper.tsx 其餘仍是內部
export { fieldChromeVariants } from './field-wrapper'
export { useFormValidation } from './use-form-validation'
export type { UseFormValidationOptions, UseFormValidationReturn, FormFieldInputProps } from './use-form-validation'
