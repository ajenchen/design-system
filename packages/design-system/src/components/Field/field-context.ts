import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from './field-types'
import { EMPTY_DISPLAY } from './field-wrapper'
// 型別只 import 不執行(field-count.tsx 執行期 import 本檔;type-only 不成循環)
import type { FieldCountValue } from './field-count'

// ── Types ──
export type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth }
export type FieldOrientation = 'vertical' | 'horizontal'
export type FieldSize = 'sm' | 'md' | 'lg'
export type FieldControlLayout = 'inline' | 'block'

// Label / Description / Error / 字數計數的字體固定 text-body (14px)，不隨 field size 變。
// 世界級共識：field size 只影響 input 高度，不影響表單佈局元素的 typography。
// 2026-11-26 由 field.tsx 搬來(字數計數 field-count.tsx 是第二個讀者,同一個值只留一個住所)。
export const FIELD_TEXT_CLASS = 'text-body'

/**
 * Field surface(2026-05-12 codex Q2 verdict — Stream C 4-issues Cluster B fix):
 * 替代散落的 `variant === 'naked'` 判 cell heuristic,讓 Field family components
 * 顯式 query「我在哪 surface」derive cell-specific padding / alignment / overflow。
 *
 * - `'form'`(default)— Standalone Field control(對齊 Polaris / Material Form idiom)
 * - `'toolbar'`— Toolbar / Action bar inline Field(future,目前無 consumer)
 * - `'table-cell'`— DataTable cell-as-input substrate(取代 variant='naked' cell-detection
 *   heuristic;canonical metrics 由 surface 推導,不再 hardcode in Field consumer)
 * - `'inline-edit'`(2026-07-17)— InlineEdit view 委派 surface。**唯一語義 = 委派控件 view 態
 *   左 px 統一 `--field-px`(不繼承 tagPadding / avatar inset / bare-span 0px)**,值/tag/avatar 左緣都在框內字線(框寬 + `--field-px` = `--field-bleed`);
 *   InlineEdit 垂直排外伸 `--field-bleed` → 落 label 左緣,水平排不外伸 → 落一般輸入框字線(field.spec.md「閱讀情境」;舊的外伸 12 漏了框寬)。edit 態**不套**
 *   本 surface(edit 完全繼承原 field,含 tagPadding — Jira 式)。對齊 Atlassian inline-edit
 *   read-view「fixed negative margin + read=edit geometry by construction」。只 InlineEdit display
 *   box 注入;DataTable cell(table-cell)/ 純表單(form)的 tagPadding + bare-span 完全不受影響。
 */
type FieldSurface = 'form' | 'toolbar' | 'table-cell' | 'inline-edit'

// ── Context ──
export interface FieldContextValue {
  id: string
  /** a11y(2026-04-25):FieldLabel 渲染時若元素為 div-based role(combobox/slider
   * 等非 native form control),`<label for>` 無效,需 aria-labelledby 指向 labelId。
   * FieldLabel 自動設 id={labelId},下游 control 可讀此值寫入 aria-labelledby。 */
  labelId: string
  defaultDescriptionId: string
  descriptionId: string | undefined
  /** 不是直接放在 Field 底下的 `<FieldDescription>`(包在自己的小元件或 div 裡)掛上時來登記,`descriptionId` 才算得到它;回傳的函式在卸載時收回(`useFieldDescriptionIdentity`) */
  registerDescription?: (description: NestedFieldDescription) => () => void
  /** 登記過的說明各自用哪個 id(鍵 = `NestedFieldDescription.key`) */
  nestedDescriptionIds?: ReadonlyMap<string, string>
  errorId: string
  mode: FieldMode
  /** 視覺外殼透傳(2026-05-05)。default = 含 border+bg;naked = cell-as-input(edit×naked 自畫 border-based state machine;view×naked 用 transparent border 由 host cell 供邊框);`bare` 2026-07-09 退役;naked 2026-07-14 型別收窄至
   *  FieldVariantInternal(@internal)— 公開 `<Field variant>` 只收 default,故本欄位維持 FieldVariant。
   *  child Field control 自動繼承,per-control prop override 可覆寫。詳 field-types.ts。 */
  variant: FieldVariant
  disabled: boolean
  required: boolean
  invalid: boolean
  size: FieldSize
  /** `size` 是被決定過的(consumer 顯式傳 / 範圍同組偏好 / control 宣告偏好 / 所在區域的預設尺寸,區域清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)
   *  還是 Field 的預設 md。預設 md 不得壓過 control 自己宣告的 fallback —— 詳 useResolvedFieldSize 與 field.spec.md「Control 偏好尺寸」。 */
  sizeExplicit: boolean
  /** Control 於掛載時宣告偏好尺寸(wrapper/HOC 遮蔽靜態 `fieldPreferredSize` 時的補位通道)。 */
  registerPreferredSize?: (preferred: FieldSize) => void
  /** Control 把**自己驗出來的**錯誤說明交給 Field 的錯誤區畫(`null` = 收回;2026-11-22 LinkInput「錯誤說明」`../LinkInput/link-input.spec.md`;
   *  2026-12-01 起 Input / Textarea 的「超過上限 N 字」也走這裡,`./field-controls.spec.md`「字數計數」)。畫法同 `<FieldError>`(位置、字級、顏色、`role="alert"`、id = `errorId`);
   *  使用端自己的 `<FieldError>` 有字時以使用端為準、不畫這行(一個欄位只有一行錯誤)。沒有 control 宣告時 Field 畫面不變。 */
  registerControlError?: (text: string | null) => void
  /** 字數計數那一格的 id(Input / Textarea 開 `showCount` 時 `aria-describedby` 接它;field-controls.spec.md「字數計數」) */
  countId: string
  /** Control 把字數交給 Field,畫在說明那一行的右端(`null` = 收回;2026-11-26 C7,`./field-count.tsx`)。
   *  沒有 control 宣告時 Field 畫面不變(說明照舊是欄裡的直接子元素)。 */
  registerControlCount?: (count: FieldCountValue | null) => void
  /** Control 宣告撐滿(`'fill'`;`null` = 收回;一律經公開的 `useFieldFillHeight` 登記,Textarea `height="fill"` 與產品自己的控件同一份):Field 的根在所在的 flex 直欄裡長高、
   *  控件那一層跟著長高讓控件撐滿(`./field.spec.md`「FieldContext」表、`../Textarea/textarea.spec.md`「Rows / 高度控制」)。沒有 control 宣告時 Field 畫面不變。 */
  registerControlHeight?: (height: 'fill' | null) => void
  /** 控件掛載時來領 Field 的 id:同一格第一個領到、其餘用自己的(`useFieldControlIdentity`;field.spec.md「一個 Field 放一組控件」)。
   *  `setTaken(true)` = 已經給了別的控件;`ownId` = 沒拿到時掛的 id;回傳的函式在卸載時還回去,由下一個控件接手。 */
  claimControlId?: (setTaken: (taken: boolean) => void, ownId: string) => () => void
  /** 沒拿到的控件換上自己的 id 之後呼叫:它在畫面上其實排最前面時,Field 的 id 換給它。 */
  settleControlId?: () => void
  /** 使用端自己給了 `id` 的控件來登記(不排隊領 Field 的 id);回傳的函式在卸載或換 `id` 時收回。 */
  registerOwnControlId?: (ownId: string) => () => void
  /** 第一個控件的 `id` 是使用端自己給的 → 就是那個 `id`,標籤改指它;否則 undefined(標籤指 Field 的 `id`)。 */
  ownControlId?: string
  orientation: FieldOrientation
  controlLayout: FieldControlLayout
  /** 標籤欄的寬看內容(沒有人給寬,或 FieldGroup 給 `fit-content(…)`):水平排的標籤換行時第一行照樣對值的第一行(field-group.spec.md「標籤欄寬」) */
  labelAuto?: boolean
  hasFieldWrapper: true
  /** 2026-05-12 Stream C Cluster B fix:surface 上下文(form / toolbar / table-cell)
   *  從 host(Field wrapper / DataTable cell registry)propagate 給 child controls。
   *  Optional — 未設視同 `'form'`(沒有 host 宣告 surface = 一般表單【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】)。 */
  surface?: FieldSurface
}

export const FieldContext = React.createContext<FieldContextValue | null>(null)

/** 讓 primitive（Checkbox/Switch/Radio/Button/Input 等）讀 Field context */
export function useFieldContext(): FieldContextValue | null {
  return React.useContext(FieldContext)
}

/**
 * Surface context — **獨立於 FieldContext** 的 surface signal(2026-05-12 v2 fix)。
 *
 * 原 v1 設計(`FieldSurfaceProvider` 透過 FieldContext.Provider 注入)誤把 stub
 * `hasFieldWrapper: true` 傳給沒有真正 Field wrapper 的場景(例 DataTable cell 內 standalone
 * DatePicker),導致 cells 誤以為有 Field 父 → 視覺 regression(2026-05-12 visual-audit 抓 3
 * stories 超過 baseline budget:DatePicker range-picker / FileViewer open-snapshot /
 * DataTable pinned-columns)。
 *
 * v2 修:**完全分離** FieldSurfaceContext;FieldContext 不被污染;non-FieldWrapper hosts
 * 只能影響 surface signal,不能假冒 Field wrapper 身份。
 */
const FieldSurfaceContext = /* @__PURE__ */ React.createContext<FieldSurface | null>(null)

/**
 * 在 Field 裡面、但裡面的控件不算這個 Field 的控件的那一層:放在 Field 裡的表格與排序清單的列、從 Field 裡打開的浮層(field.spec.md「一個 Field 放一組控件」)。
 * `id` = 那個 Field(這一層裡自己再放一個 Field 時對不上,照那個新的 Field 走);`table` = 連 Field 的 id 也不領。
 */
type FieldInnerLayer = { id: string; table: boolean }
const FieldInnerLayerContext = /* @__PURE__ */ React.createContext<FieldInnerLayer | null>(null)

/** 現在在不在上面說的那一層裡 */
function useFieldInnerLayer(): FieldInnerLayer | null {
  const ctx = React.useContext(FieldContext)
  const layer = React.useContext(FieldInnerLayerContext)
  return ctx && ctx.id === layer?.id ? layer : null
}

/**
 * 欄位標籤的 id,只給這個 Field 自己的控件;在上面說的那一層裡沒有。給分段、籌碼、上傳、勾選框與開關的純顯示用。
 * 下拉、日期、時間、群組、滑桿、評分不用這個,直接讀 `labelId`:它們沒有別的字可念,在那一層裡沒給 `aria-label` 時念欄位標籤。
 */
export function useOwnFieldLabelId(): string | undefined {
  const [ctx, layer] = [React.useContext(FieldContext), useFieldInnerLayer()]
  return layer ? undefined : ctx?.labelId
}

/**
 * Helper: 取當前 surface,fall back 'form'。
 *
 * Stream C Cluster B canonical entry point — Field family controls 用此 helper 替代
 * 散落的 `variant === 'naked'` cell heuristic。對齊 codex Q2 verdict「surface context」
 * canonical(替代「inCellContext per-prop」反 pattern)。
 *
 * 優先順序:FieldSurfaceContext(host-provided) → FieldContext.surface(Field-wrapper-provided)
 *           → fallback 'form'。
 *
 * 兩個 context 一律無條件讀完再挑值(Rules of Hooks):FieldSurface 全是非空字串,
 * `??` 與原本的 truthy 早退判定結果一字不差;多訂閱一次 FieldContext 不會多觸發重渲 ——
 * 它的 value 在 field.tsx 已 useMemo,identity 只在 mode/size/disabled 等真值改變時才變。
 */
export function useFieldSurface(): FieldSurface {
  const surfaceCtx = React.useContext(FieldSurfaceContext)
  const fieldCtx = React.useContext(FieldContext)
  return surfaceCtx ?? fieldCtx?.surface ?? 'form'
}

/**
 * Standalone FieldSurface provider — 給 host(non-Field-wrapper, 如 DataTable cell)
 * **僅**設 surface signal,**不**污染 FieldContext。
 *
 * Usage(per cell-registry.tsx,2026-05-12):
 *   <FieldSurfaceProvider surface="table-cell"><Field control /></FieldSurfaceProvider>
 *
 * 與 FieldContext.Provider 差別:
 *   - FieldContext.Provider — 完整 Field wrapper 用,provides mode/variant/disabled/...
 *   - FieldSurfaceProvider — host **僅**注 surface signal,Field controls 透過
 *     `useFieldSurface()` 讀;`useFieldContext()` 仍 returns null(沒被假冒)。
 */
export function FieldSurfaceProvider({
  surface,
  children,
}: {
  surface: FieldSurface
  children: React.ReactNode
}): React.ReactElement {
  return React.createElement(FieldSurfaceContext.Provider, { value: surface }, children)
}

/**
 * 整張表包一層(DataTable 給 `table`),浮層內容的根也包一層(下方 FieldSurfaceSizeBoundary):裡面的控件不算外面那個 Field 的控件 ——
 * 表格內建的格子、產品自己寫的 `cell`、表頭、列操作都算在內。不在 Field 裡什麼都不變;表格裡再打開浮層照表格那一條。
 */
export function FieldInnerLayerProvider({ table = false, children }: { table?: boolean; children?: React.ReactNode }): React.ReactElement {
  const fieldId = React.useContext(FieldContext)?.id
  const inTable = (useFieldInnerLayer()?.table ?? false) || table
  const value = React.useMemo(() => (fieldId == null ? null : { id: fieldId, table: inTable }), [fieldId, inTable])
  return React.createElement(FieldInnerLayerContext.Provider, { value }, children)
}

/**
 * 2026-05-13 (c) scroll-defer perf SSOT(per codex DataTable perf brief V3 + user 拍板
 * 「Roadmap still >50ms 進 (c)」):
 * Host(DataTable)在 virtualizer.isScrolling=true 期間 wrap children with `TableScrollProvider`,
 * 重 cell 組件(Avatar HoverCard / PeoplePicker / etc.)讀此 signal 跳過昂貴 subtree(如 HoverCard
 * 的外層與觸發點;打開過的還有掛著的名片),scroll 結束 unset → 重渲染為完整 affordance。
 *
 * 對齊 codex Profile Plan step 6(Scripting vs Layout 判分):scrolling 期間 cell 渲染壓縮 →
 * 240ms/frame catastrophe → close to 50ms target。世界級對齊:AG Grid `deferRender` for slow
 * React cell components / MUI X DataGrid scroll-defer hover affordance。
 *
 * 不放在 FieldSurfaceContext 內(避免 value object identity drift on scroll → 全 cell 重渲)
 * — 用獨立 Context,value = boolean primitive(stable when unchanged)。
 */
const TableScrollContext = /* @__PURE__ */ React.createContext<boolean>(false)

export function useTableIsScrolling(): boolean {
  return React.useContext(TableScrollContext)
}

export function TableScrollProvider({
  isScrolling,
  children,
}: {
  isScrolling: boolean
  children: React.ReactNode
}): React.ReactElement {
  return React.createElement(TableScrollContext.Provider, { value: isScrolling }, children)
}

/**
 * Surface size signal — 獨立於 FieldContext + FieldSurfaceContext 的純視覺 size context(2026-06-08)。
 * 讓 host(DataTable cell substrate)把「這片 surface 的 density size」propagate 給 child Field controls,
 * 未來新 cell 漏傳 size prop 也自動繼承 → 字級一致(根治 StringCell/NumberCell 漏傳 size class)。
 *
 * 不放進 FieldSurfaceContext value(避免 string→object identity drift on scroll → 全 cell 重渲,
 * 同 TableScrollContext L119-121 canonical)— 獨立 Context;value 由 provider 以 useMemo 持有,size / kind / 外層不變時同一個物件(不多觸發重渲)。
 * 絕不污染 FieldContext:不碰 hasFieldWrapper/mode/invalid/disabled,useFieldContext() 在 cell 內仍 null。
 *
 * 三種(`kind`,2026-12-18 產品回報加 region、2026-12-26 加 content;同一個 context = 最近一層勝,區域裡的表格格子照格子、格子裡打開的浮層的內文照區域):
 * - `'cell'`(預設,既有):表格格子這種沒有 `<Field>` 的 host —— 只給不在 Field 裡、也沒傳 fallback 的控件;真 `<Field>` 先於它。
 * - `'region'`:一整塊區域給的預設尺寸(哪幾種區域、各給哪一檔只住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)——
 *   區裡沒寫 size 的 `<Field>` 收它當自己的尺寸(整欄跟著,field.tsx)、Field 外的控件與 Button 也照它(排在控件的 fallback 之前);
 *   明寫的 size 永遠先於它。從區域裡打開的另一層浮層不繼承(`FieldSurfaceSizeBoundary`,掛在各浮層內容的根)。
 *   為什麼不能用 'cell' 的位置:回報的寫法是 `<PopoverBody><Field><Input /></Field></PopoverBody>`,'cell' 排在 Field 預設 md 之後 → 量到 32;
 *   而 'cell' 的位置是表格的既有契約(rating-field-size-invariant `fieldInSurfaceLg` 格鎖住),不能為了浮層搬。
 * - `'content'`:表格的列裡產品自己寫的內容(自訂格;DataTable 整個列區包一層,BL-1228)—— 跟 'cell' 同一群控件接、同一個位置,差兩點:
 *   從裡面打開的浮層不繼承(對話框是 md,內容不該隨表格變);不接表格尺寸的那群(有傳 fallback 的控件、真 `<Field>`)看穿它,照外面的區域。
 */
type FieldSurfaceSizeKind = 'cell' | 'content' | 'region'
interface FieldSurfaceSizeValue {
  size: FieldSize
  kind: FieldSurfaceSizeKind
  /** 外面那一層(boundary 跳過 region 時要還原的那一個) */
  outer: FieldSurfaceSizeValue | null
}
const FieldSurfaceSizeContext = React.createContext<FieldSurfaceSizeValue | null>(null)

/** 看穿表格的列(kind = 'content'):不接表格尺寸的控件與 `<Field>` 看到的那一層 */
function behindContent(surface: FieldSurfaceSizeValue | null): FieldSurfaceSizeValue | null {
  while (surface?.kind === 'content') surface = surface.outer
  return surface
}

/** 所在區域給的預設尺寸(kind = 'region' 才有);field.tsx 用它當 Field 沒寫 size 時的尺寸。 */
export function useFieldRegionSize(): FieldSize | null {
  const surface = behindContent(React.useContext(FieldSurfaceSizeContext))
  return surface?.kind === 'region' ? surface.size : null
}

/**
 * Resolve Field control size — 控件用此 helper 取代散落的 `sizeProp ?? fieldCtx?.size ?? 'md'`。
 * 優先序:prop(caller 顯式)> Field 明確指定的 size(consumer 寫了 size、Field 已解析出控件偏好尺寸,或 Field 收了所在區域的預設尺寸 = `sizeExplicit`)
 * > 所在區域的預設尺寸(region;區域清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」 —— 控件在那一區的 <Field> 裡時 Field 已先收了它)> 控件傳的 fallback(有傳才有)> Field 預設 md(在 <Field> 裡但沒指定)
 * > 表格 surface size(cell / content,沒有 <Field>)> 'md'。
 * 真 <Field> 永遠勝表格 surface(安全序);cell 無 Field wrapper(fieldCtx=null)→ 自動接 surface-size,
 * 漏傳 size 的新 cell 也字級一致。規格表:field-controls.spec.md「Field context cascade — SSOT」size 列(2026-12-10 BL-381 M-23 照本函式改正)。
 * region 排在 fallback 之前:Button / Switch / Checkbox / SegmentedControl / Slider 傳的 'md' 是「不接表格尺寸」的預設,不是偏好;
 * InlineEdit 傳的 'sm' 是偏好,在 Field 外會被區域蓋過 —— 現有每一種區域值(Popover 內文 / 底部、HoverCard 內容、標頭;2026-12-20)都是 sm、與它相同,所以今天不分開;
 * 新增非 sm 的區域值之前要先把 InlineEdit 的偏好搬出 fallback(M37 三問的第 3 題)。
 */
export function useResolvedFieldSize<T extends string = FieldSize>(sizeProp?: T | null, fallback?: T): T {
  const fieldCtx = React.useContext(FieldContext)
  const nearest = React.useContext(FieldSurfaceSizeContext)
  const surface = fallback === undefined ? nearest : behindContent(nearest)
  const regionSize = surface?.kind === 'region' ? surface.size : undefined
  // generic T(預設 FieldSize)讓非-input 控件(SegmentedControl 的 'xs'|'sm'|'md'|'lg' 超集、各自 fallback)
  // 也走同一 SSOT resolution。fieldCtx.size / surface.size 為 FieldSize(T 的子集)→ widen cast 安全。
  // fallback 未傳預設 'md'(input-class 控件的預設尺寸;它們要接表格 surface size,所以不傳 fallback【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】);SegmentedControl / Switch / Checkbox 傳 'md'(它們不接表格 surface size),
  // Rating 不傳(要接 surface size;它曾傳 'xs',Field 內沒指定 size 時因下面的 sizeExplicit 規則靜默變 xs 兩個月,2026-09-27 xs 退役)。
  // 注意:傳了 fallback 就排在 Field 預設 md 與 surface size 前面 —— 要接表格尺寸的控件不能傳。
  //
  // 2026-07-28:Field 的 size 只有在 consumer 顯式指定、或 Field 已解析出 control 偏好時才算「決定過」
  // (`sizeExplicit`)。否則那只是 Field 的預設 md,不該壓過控件自己宣告的 fallback ——
  // 舊行為讓「InlineEdit 被包一層 wrapper」時靜默退回 md(詳 field.spec.md 偏好尺寸 SSOT)。
  const contextSize = fieldCtx?.sizeExplicit ? (fieldCtx.size as T | undefined) : undefined
  return (sizeProp ?? contextSize ?? (regionSize as T | undefined) ?? fallback ?? (fieldCtx?.size as T | undefined) ?? (surface?.size as T | undefined) ?? ('md' as T))
}

/**
 * Control 向外層 Field 宣告偏好尺寸(render-time)。靜態 `fieldPreferredSize` 只有在 control 是
 * Field 的**直接子元件**時才偵測得到;包 wrapper / `React.memo` / HOC 會遮蔽它。本 hook 讓 control
 * 在掛載時主動註冊,Field 的**控件槽高度**因此也能跟上(控件本身的尺寸則由 `useResolvedFieldSize`
 * 同步解析,不等這次註冊)。
 *
 * **繪製前登記**(2026-11-25,field.spec.md「Control 偏好尺寸」解析時序與「閱讀情境」同組同高):用 layout effect —— 登記觸發的
 * Field(與它所在範圍裡其他列)重繪在瀏覽器第一次畫之前完成,第一格就是對的高度。2026-11-25 前是 useEffect:先畫一格 md(32)再跳成 sm(28)。
 */
export function useRegisterFieldPreferredSize(preferred?: FieldSize | null): void {
  const fieldCtx = React.useContext(FieldContext)
  const register = fieldCtx?.registerPreferredSize
  useLayoutEffect(() => {
    if (preferred && register) register(preferred)
  }, [preferred, register])
}

/**
 * 同組同高:一個範圍(最外層 FieldGroup)裡各列登記的控件偏好尺寸 → 整組沒寫 size 的列共用的那一個(field.spec.md「閱讀情境」)。
 * 沒有人登記 → null(各列照舊:自己的控件偏好 → md)。**偏好不同時取最小的**(sm < md < lg)【AI 推導 2026-11-25】:
 * 同組只能有一個高度(uiSize.spec.md「默認對齊」),結果不能取決於各列掛載的先後;目前唯一的宣告者是 InlineEdit 的 sm,
 * 所以今天不會出現兩種偏好。純函式;判定表在 scripts/tests/gates/browser/test-reading-context-invariant.mjs。
 */
const FIELD_SIZE_ORDER: Record<FieldSize, number> = { sm: 0, md: 1, lg: 2 }
export function resolveGroupPreferredSize(registered: Iterable<FieldSize>): FieldSize | null {
  let smallest: FieldSize | null = null
  for (const size of registered) {
    if (smallest == null || FIELD_SIZE_ORDER[size] < FIELD_SIZE_ORDER[smallest]) smallest = size
  }
  return smallest
}

/**
 * 沒有框的值控件(開關、單一勾選框)放在 `<Field>` 裡時掛的記號 —— 水平排的閱讀情境裡,Field 把它往右內縮到同一欄框內的字線
 * (`--field-bleed`;field.spec.md「閱讀情境」)。只是記號、不帶樣式:內縮的量與要不要內縮由 Field 決定(field.tsx 讀 field.css 的判斷)。
 * 在 Field 外(表格格子、設定列、獨立使用)回 undefined,DOM 不多任何屬性。
 */
export const FIELD_FRAMELESS_VALUE_ATTR = 'data-field-frameless-value'
export function fieldFramelessValueProps(insideField: boolean): Record<typeof FIELD_FRAMELESS_VALUE_ATTR, ''> | undefined {
  return insideField ? { [FIELD_FRAMELESS_VALUE_ATTR]: '' } : undefined
}

/**
 * 沒有框的按鈕(Button `text` / `link`,不含只有圖示的)放在 `<Field>` 裡時掛的記號 —— Field 層純顯示(`<Field mode="view">`)時,
 * 它看得見的邊界是圖示 / 字本身,Field 讓它收掉左右內距、左右框寬與最小寬,內容齊控件欄左緣(field.spec.md「閱讀情境」的「檢視態的按鈕」)。
 * 只是記號、不帶樣式:要不要收只住 field.css。在 Field 外回 undefined,DOM 不多任何屬性。
 */
export const FIELD_FRAMELESS_ACTION_ATTR = 'data-field-frameless-action'
export function fieldFramelessActionProps(framelessInField: boolean): Record<typeof FIELD_FRAMELESS_ACTION_ATTR, ''> | undefined {
  return framelessInField ? { [FIELD_FRAMELESS_ACTION_ATTR]: '' } : undefined
}

/**
 * Resolve Field control 的 **disabled** — 取代散落的 `disabledProp ?? fieldCtx?.disabled`(2026-06-08 SSOT)。
 * 優先序:顯式 prop > FieldContext.disabled(`<Field disabled>` / `<Field mode="disabled">`)> false。
 * **caller 必傳「未預設」的原始 prop**(沒傳 = undefined),否則 `disabled=false` 預設會吃掉 `??` fallback。
 * DataTable cell 無 FieldContext(fieldCtx=null)→ 回 prop 或 false,行為與現況完全一致(inert)。
 */
export function useResolvedFieldDisabled(disabledProp?: boolean | null): boolean {
  const fieldCtx = React.useContext(FieldContext)
  return disabledProp ?? fieldCtx?.disabled ?? false
}

/**
 * Resolve Field control 的 **mode**(view / readonly / disabled / edit)— 2026-06-08 SSOT,統一兩派散落:
 *   舊 Input 派 `modeProp ?? fieldCtx?.mode ?? (...)` → `<Field disabled>` 時 ctx.mode 仍 'edit',漏 disabled chrome。
 *   舊 picker 派 `disabled ? 'disabled' : mode`(mode 預設 'edit')→ 完全不讀 fieldCtx.mode,`<Field mode="view">` 失效。
 * 統一優先序(world-class:MUI FormControl disabled 完整 cascade + 顯式 prop 永遠最優先):
 *   1. 顯式 mode prop(caller / DataTable cell 傳 mode="view")→ **永遠最優先**,故表格等顯式場景 inert
 *   2. 有效 disabled(prop 或 `<Field disabled>`)→ 'disabled'(完整 disabled chrome)
 *   3. FieldContext.mode 是 view / readonly / disabled(`<Field mode="view"/"readonly">`)→ 讓 mode cascade 真正生效
 *   4. 本地 readOnly → 'readonly'
 *   5. 'edit'
 * 第 3 步不收 Field 的 'edit'(2026-12-10 BL-364):Field 不寫 mode 時 context 一律是 'edit'(field.tsx 預設),舊序讓它排在 readOnly 前面 ——
 * `<Field><Input readOnly /></Field>` 畫成可編輯、可打字,也沒有任何警告。Field 的 edit(預設或明寫)只表示「這一欄可以編輯」,
 * 控件自己的 readOnly 是更窄的限制,照它;Field 的 view / readonly / disabled 照舊蓋過控件的 readOnly(整欄 / 整組的狀態)。
 * 世界級同向:控件自己的 readOnly 在表單欄位包裝元件裡照樣生效 —— MUI InputBase 的 FormControl 狀態清單不含 readOnly、readOnly 直接給 input
 * (https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/InputBase/InputBase.js#L329 、#L588);
 * Chakra `isReadOnly: readOnly ?? isReadOnly ?? field?.isReadOnly`(控件的先於 FormControl 的,
 * https://github.com/chakra-ui/chakra-ui/blob/a1005f7f129f225058e7616c52e580b6cf8dcfdc/packages/components/src/form-control/use-form-control.ts#L81 );
 * Ark UI `mergeProps(field?.getInputProps(), props)`(控件自己的 props 蓋過 Field.Root 給的,
 * https://github.com/chakra-ui/ark/blob/e09ce9dc7c27b6d14258eca4119f546f2b69b680/packages/react/src/components/field/field-input.tsx#L13 )。
 * 判定表:scripts/gates/static/check-field-cascade-resolve.mjs Check 3(真的 Field + 真的控件靜態渲染)。
 * cell:mode prop 必有 → step 1 命中、fieldCtx=null → 完全 inert(Δ=0)。`disabled` 傳已 resolve 的 boolean 或未預設 prop。
 */
export function useResolvedFieldMode({
  mode,
  disabled,
  readOnly,
}: {
  mode?: FieldMode | null
  disabled?: boolean | null
  readOnly?: boolean
}): FieldMode {
  const fieldCtx = React.useContext(FieldContext)
  if (mode) return mode
  if ((disabled ?? fieldCtx?.disabled) === true) return 'disabled'
  if (fieldCtx?.mode && fieldCtx.mode !== 'edit') return fieldCtx.mode
  if (readOnly) return 'readonly'
  return 'edit'
}

/**
 * Resolve Field control 的 **variant**(default / naked 視覺外殼;`bare` 2026-07-09 退役)— 2026-06-08 SSOT。
 * 優先序:顯式 prop > FieldContext.variant > 'default'。與既有各控件公式一字不差(Δ=0),統一以利 gate 強制。
 * 2026-07-14 API 策展 E:入參 / 回傳 widen 為 FieldVariantInternal — naked 僅 DataTable cell-registry
 * 經 @internal 通道傳入(公開 prop 型別 = FieldVariant,不含 naked)。
 */
export function useResolvedFieldVariant(variantProp?: FieldVariantInternal | null): FieldVariantInternal {
  const fieldCtx = React.useContext(FieldContext)
  return variantProp ?? fieldCtx?.variant ?? 'default'
}

/**
 * Resolve Field control 的 **error/invalid** — 取代散落的 `errorProp || (fieldCtx?.invalid ?? false)`(2026-06-08 SSOT)。
 * 自身 error prop **或** FieldContext.invalid(`<Field invalid>`)任一為真即 error。與既有公式一致(Δ=0)。
 */
export function useResolvedFieldInvalid(errorProp?: boolean): boolean {
  const fieldCtx = React.useContext(FieldContext)
  return Boolean(errorProp) || (fieldCtx?.invalid ?? false)
}

/**
 * Host(non-Field-wrapper,如 DataTable cell)注 surface density size 給 child Field controls。
 * 僅注 size 視覺訊號,不污染 FieldContext。Usage:cell-registry buildCellWithSurface(kind 預設 'cell');DataTable 的列區(kind="content");
 * 區域(kind="region";清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)。三種的差別見上方 FieldSurfaceSizeContext。
 */
export function FieldSurfaceSizeProvider({
  size,
  kind = 'cell',
  children,
}: {
  size: FieldSize
  kind?: FieldSurfaceSizeKind
  children: React.ReactNode
}): React.ReactElement {
  const outer = React.useContext(FieldSurfaceSizeContext)
  const value = React.useMemo<FieldSurfaceSizeValue>(() => ({ size, kind, outer }), [size, kind, outer])
  return React.createElement(FieldSurfaceSizeContext.Provider, { value }, children)
}

/**
 * FieldGroup `orientation` 給整組的排法(field-group.spec.md「方向由組往下帶」):組裡沒有自己寫 orientation 的 Field 用這一種。
 * 只到這一層:從組裡打開的對話框、面板是另一張表單,不跟著變(下方 FieldSurfaceSizeBoundary 在浮層內容的根清掉)。
 */
export const FieldGroupOrientationContext = /* @__PURE__ */ React.createContext<FieldOrientation | undefined>(undefined)

/** FieldGroup `labelWidth` 給整組的標籤欄寬(field-group.spec.md「標籤欄寬」):內層的組沒寫就沿用外層寫死的寬;範圍同上,浮層裡不收 */
export const FieldGroupLabelWidthContext = /* @__PURE__ */ React.createContext<number | string | undefined>(undefined)

/**
 * 浮層內容的根掛這一層:外面 FieldGroup 給的排法與標籤欄寬(上方兩個 context)不往裡傳;
 * 外面區域(清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)給的預設尺寸也不往這一層浮層裡傳 —— 從區域裡打開的下拉、日期面板、
 * 對話框是另一個表面,用它自己的規格(overlay-chrome-sizing.spec.md「Size canonical」);裡面的控件也不算外面那個 Field 的控件(FieldInnerLayerProvider)。只讓表格內建格子的 cell 照舊穿過
 * (格子裡打開的浮層原本就接格子的尺寸,本層不改),region 與 content 都跳過。永遠渲染同一個 Provider(不依值換元素類型,外層變了子樹也不重掛)。
 * 同一種「只管這一層」的先例:popover.tsx 內容根的 `FieldMenuAlignContext.Provider value={false}`。
 */
export function FieldSurfaceSizeBoundary({ children }: { children?: React.ReactNode }): React.ReactElement {
  let value = React.useContext(FieldSurfaceSizeContext)
  while (value && value.kind !== 'cell') value = value.outer
  const inside = React.createElement(FieldGroupLabelWidthContext.Provider, { value: undefined }, React.createElement(FieldGroupOrientationContext.Provider, { value: undefined }, children))
  return React.createElement(FieldSurfaceSizeContext.Provider, { value }, React.createElement(FieldInnerLayerProvider, null, inside))
}

/**
 * Table-cell 可編輯訊號(2026-07-08 user 拍板)— 獨立於 FieldSurfaceContext / FieldSurfaceSizeContext
 * 的純 boolean context,由 host(DataTable cell registry)注入該 cell 是否可編輯,讓 useFieldEmptyDisplay
 * 分流「可編輯 cell 空 view → 空白」vs「不可編輯 cell 空 view → '-'」。
 * value = boolean primitive(stable when unchanged),不破壞 cell memo identity(同 TableScrollContext /
 * FieldSurfaceSizeContext L119-121 canonical);絕不污染 FieldContext(useFieldContext() 在 cell 內仍 null)。
 */
const FieldSurfaceEditableContext = /* @__PURE__ */ React.createContext<boolean>(false)

export function FieldSurfaceEditableProvider({
  isEditable,
  children,
}: {
  isEditable: boolean
  children: React.ReactNode
}): React.ReactElement {
  return React.createElement(FieldSurfaceEditableContext.Provider, { value: isEditable }, children)
}

/**
 * 就地編輯的「進編輯」(InlineEdit 可編輯的檢視態給 `renderRead` 裡的控件;BL-1499)。值本身有點擊動作的控件(LinkInput 的連結)
 * 蓋住了 InlineEdit 整格的編輯鈕,要自己畫編輯入口,就從這裡拿。`null` = 不在可編輯的檢視態裡(表單、表格格、`editable={false}`)。
 */
const FieldSurfaceEditEntryContext = /* @__PURE__ */ React.createContext<(() => void) | null>(null)

export function FieldSurfaceEditEntryProvider({
  onEdit,
  children,
}: {
  onEdit: (() => void) | null
  children: React.ReactNode
}): React.ReactElement {
  return React.createElement(FieldSurfaceEditEntryContext.Provider, { value: onEdit }, children)
}

export function useFieldSurfaceEditEntry(): (() => void) | null {
  return React.useContext(FieldSurfaceEditEntryContext)
}

/**
 * 空值顯示分流(2026-07-08 user 拍板,verbatim「...都用"-"...我從頭到尾哪裡有說要用全形的」):
 *
 * | 情境                                           | 空值顯示 |
 * |------------------------------------------------|----------|
 * | table-cell **可編輯** 的 view 靜止態        | **空白 `''`**(不佔位,affordance = hover outline)|
 * | table-cell **不可編輯**(readonly cell)        | **半形 `-`** |
 * | standalone view / readonly / disabled / form / toolbar | **半形 `-`**(有寫 placeholder 也不畫;停用的例外 = `whenDisabled`)|
 *
 * 收斂式:`surface==='table-cell' && isEditable ? '' : EMPTY_DISPLAY`。
 * 可編輯 form / edit 輸入框走 native placeholder(不經此 hook)。boolean → unchecked,各控件自理;
 * disabled 的「-」用 text-fg-disabled(M24)。
 * 世界級對照:table-cell blank = MUI X / AG Grid / Ant core / Notion / Airtable grid 域共識;
 * 非 table `-` = Ant ProTable `columnEmptyText`(見 field-wrapper.tsx EMPTY_DISPLAY 註)。
 * SSOT 條文 → field-controls.spec.md「null / undefined 值」;全 Field family view/readonly/disabled
 * 空值渲染必經此 hook,禁直接引 EMPTY_DISPLAY 常數(genre 分流會漏)。
 */
export function useFieldEmptyDisplay(whenDisabled?: string): string {
  const surface = useFieldSurface()
  const isEditable = React.useContext(FieldSurfaceEditableContext)
  return whenDisabled ?? (surface === 'table-cell' && isEditable ? '' : EMPTY_DISPLAY)
}

/**
 * 空值符號「-」顏色分流(2026-07-09 user 拍板 verbatim「「-」代表的是不可編輯只拿來供檢視的值
 * 所以應該跟readonly 的value同樣顏色吧」):
 *
 * 「-」是「不可編輯、供檢視的值」→ 同 readonly value 色 = `text-foreground`
 * (field-wrapper.tsx base `text-foreground`),**非** `text-fg-muted`(muted 是「可編輯 placeholder
 * 提示」的裝飾語意;空值符號不是提示、是被檢視的值狀態)。
 * disabled 態維持 `text-fg-disabled`(M24 disabled 顯著性 > foreground/muted,不可被蓋)。
 *
 * SSOT:全 Field family view/readonly/disabled 空值 span 消費此 helper,傳入已 resolve 的
 * resolvedMode。純函式(非 hook)—— resolvedMode 已由 useResolvedFieldMode 解析(含控件自身
 * disabled prop,context hook 讀不到);故以 resolvedMode 為入參,可條件呼叫、不受 Rules of Hooks 限制。
 * 世界級對照:Ant read-only / Carbon read-only value = 正常前景色;placeholder 才 muted。
 */
export function fieldEmptyColorClass(resolvedMode: FieldMode): string {
  return resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-foreground'
}

/**
 * 唯讀的欄位沒有值時裡面沒有停點。焦點還停在裡面、值就被清空時,停點留到焦點離開為止,不然焦點掉到 body、鍵盤要從頁首再來
 * (field-controls.spec.md「Focus 行為」)。`ref` = 原本的停點,或裝著它的外框;值清空後指到畫「-」的那個外框,由它接著;回傳的屬性掛在那個外框上。
 */
export function useHeldStop(ref: React.RefObject<HTMLElement | null>, canStay: boolean, canHold: boolean, label?: string, labelledBy?: string) {
  const [held, setHeld] = React.useState(false)
  // 要在舊的停點還在畫面上時看,所以在 render 裡讀;畫完再看它已經不在了
  // 停用、檢視沒有停點 → 放掉
  if (canStay ? canHold && !held && ref.current?.contains(document.activeElement) : held) setHeld(canStay)
  useLayoutEffect(() => {
    const stop = held && ref.current
    if (stop) {
      // 切到別的視窗也會收到 blur,那時焦點其實還在
      stop.onblur = () => setHeld(document.activeElement === stop)
      stop.focus({ preventScroll: true })
    }
  }, [held, canHold, ref]) // 值填回來時外框可能換成原生輸入元素,焦點跟過去
  return held && { tabIndex: 0, role: 'textbox', 'aria-readonly': true, 'aria-label': label, 'aria-labelledby': labelledBy }
}

/**
 * 停在唯讀的外框裡、停著的東西被換掉,焦點不掉到 body:換成編輯 → 新外框的停點;還是唯讀(多選拿掉停著的那個人)→ 框裡剩下的第一個。
 * `own` = 這個欄位自己的外框,唯讀與編輯掛同一個 ref(編輯的外框掛不上時,`to` 給編輯的停點)。只認自己的:旁邊的東西同一次更新裡增減、
 * 欄位整個拿掉,都不會交到別人身上。不靠 id:使用端沒給 id 的控件不自動給(DOM 不變)。
 */
export function useStopFollows(mode: FieldMode, own: React.RefObject<HTMLElement | null>, to = own) {
  // 要在舊的還在畫面上時看,所以在 render 裡讀
  const inside = own.current?.dataset.fieldMode === 'readonly' && own.current.contains(document.activeElement)
  useLayoutEffect(() => {
    const now = mode === 'edit' ? to.current : mode === 'readonly' && own.current
    if (!inside || !now || document.activeElement !== document.body) return
    const stops = '[tabindex="0"],input:enabled,button'
    ;(now.matches(stops) ? now : now.querySelector<HTMLElement>(stops))?.focus({ preventScroll: true })
  })
}

/** 停用欄位裡的標籤(Select 單選、Combobox 多選同一份):底色與字色都換成停用的,不留選項自己的顏色(color.spec.md「兩種 disabled 策略」) */
export const FIELD_DISABLED_TAG_CLASS = 'bg-disabled text-fg-disabled'

/**
 * 公開、唯讀的 Field 狀態(2026-11-26,ws-upstream C29 / WS5-2):產品自己做的控件(DS 沒有的,例:接第三方編輯器)
 * 放進 `<Field>` 時,用它拿到 id 與狀態,自己接 `aria-*`。只給下面九個值;登記用的函式、`variant`、`surface`、
 * `hasFieldWrapper` 等 DS 內部欄位不外露(DS 自己的控件照舊讀 `useFieldContext`)。接法與範例:field.spec.md「FieldContext」段。
 * 放在檔尾:別處以行號引用本檔(例 checkbox.tsx / switch.tsx 引 fieldFramelessValueProps 那幾行),插在中間會讓那些引用全部位移。
 */
export interface FieldState {
  /** 控件本身的 id —— `<FieldLabel>` 的 `htmlFor` 指向它(原生 input / textarea / select 會因此有名字) */
  id: string
  /** `<FieldLabel>` 的 id —— 控件不是原生表單元素(例 `role="textbox"` 的 div)時,`aria-labelledby` 接它 */
  labelId: string
  /** `<FieldDescription>` 的 id —— `aria-describedby` 接它 */
  descriptionId: string
  /** `<FieldError>` 的 id —— `invalid` 為 true 時 `aria-errormessage` 接它 */
  errorId: string
  invalid: boolean
  required: boolean
  disabled: boolean
  mode: FieldMode
  size: 'sm' | 'md' | 'lg'
}

/** 讀所在 `<Field>` 的公開狀態;不在 Field 裡回 `null`。只挑出九個值,不把整個 context 交出去。 */
export function useFieldState(): FieldState | null {
  const ctx = React.useContext(FieldContext)
  return React.useMemo(
    () =>
      ctx
        ? { id: ctx.id, labelId: ctx.labelId, descriptionId: ctx.defaultDescriptionId, errorId: ctx.errorId, invalid: ctx.invalid, required: ctx.required, disabled: ctx.disabled, mode: ctx.mode, size: ctx.size }
        : null,
    [ctx],
  )
}

/**
 * 公開:控件宣告「撐滿這個 Field 剩下的高度」(2026-12-20,0.1.0-beta.168 BL-775;Textarea `height="fill"` 走同一份)。
 * 產品自己做的控件(例:名單匯入的標籤框、接第三方編輯器)放進 `<Field>`、要跟著所在的 flex 直欄長高時呼叫它:
 * Field 的根在直欄裡長高、控件那一層改成直欄讓控件撐滿(控件自己的根要 `grow` / `h-full` 接住高度);
 * Field 的根同時帶撐滿欄位的記號(`data-field-fill`),它是容器主體最後一個東西時,框(含框下的說明 / 錯誤 / 字數)到主體底給 loose 16、不給收尾的 48
 * (`../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ④「不收尾」);頂部不變。`active` = false 或卸載時收回;不在 Field 裡什麼都不做。
 * 接法與範例:`./field.spec.md`「產品自己寫的控件怎麼撐滿剩下的高度」。只公開這一個動作,登記函式本身照舊不外露(同 `useFieldState`,先例 BL-049)。
 */
export function useFieldFillHeight(active: boolean = true): void {
  const registerControlHeight = React.useContext(FieldContext)?.registerControlHeight
  useLayoutEffect(() => {
    if (!registerControlHeight || !active) return undefined
    registerControlHeight('fill')
    return () => registerControlHeight(null)
  }, [registerControlHeight, active])
}

/**
 * DS 控件在 `<Field>` 裡用哪個 id、名字接到哪裡(2026-12-22,0.1.0-beta.168 稽核;規則 field.spec.md「一個 Field 放一組控件」)。
 * 一個 Field 可以放一組控件(FieldControlGroup 的國碼 + 電話、證號 + 上傳按鈕、開店 + 打烊時間),但 Field 的 id 只有一個:
 * - 第一個控件拿 Field 的 id —— `<FieldLabel>` 的 `for`、錯誤摘要的 `#id` 連結指到它。
 * - 其餘用自己的 id、名字改由 `aria-labelledby` 接欄位標籤;修前每個控件都掛同一個 id,`for` 只認第一個,後面的原生輸入框就沒有名字。
 * - 使用端自己給 `id` 的不領 Field 的 id,登記給 Field:它排最前面時標籤指它(`ownControlId`)。
 * - 使用端自己給的 `id` / `aria-label` / `aria-labelledby` 一律優先;控件有自己的原生 `<label>`(`htmlFor` 指到它或包住它)時念那一個,不接欄位標籤。
 * - 放在 Field 裡的表格與排序清單的列、從 Field 裡打開的浮層,裡面的控件不是這個 Field 的控件(FieldInnerLayerProvider):表格裡不拿它的 id;
 *   原生輸入框與按鈕不接欄位標籤,念自己的字(提示字、自己的 `<label>`);沒有字可念的觸發欄位照舊接。
 *
 * `labelledBy` 給不是原生表單元素的觸發欄位(`role="combobox"` 的 div 等);`inputLabelledBy` 給原生輸入框與按鈕(拿到 Field 的 id 時由
 * `<label for>` 命名,不用再接)。`claims` = false:這個模式畫面上沒有掛 id 的元素(例:Select 的純顯示),不佔 Field 的 id。
 * 都在 layout effect 內定案(繪製前):同一格第二個以後的控件多重繪一次,後來才出現在最前面的、有自己原生標籤的再多一次;只有一個控件的 Field 不多重繪。
 */
export function useFieldControlIdentity(
  own: { id?: string; ariaLabel?: string; ariaLabelledBy?: string },
  claims: boolean = true,
): { id: string | undefined; labelledBy: string | undefined; inputLabelledBy: string | undefined } {
  const ctx = React.useContext(FieldContext)
  const layer = useFieldInnerLayer()
  const fallbackId = React.useId()
  const [taken, setTaken] = React.useState(false)
  const field = layer?.table ? null : ctx
  const claim = own.id == null && claims ? field?.claimControlId : undefined
  useLayoutEffect(() => claim?.(setTaken, fallbackId), [claim, fallbackId])
  // 自己的 id 掛上元素之後才比得出誰在前面;每次重繪都比,控件在自己的小元件裡換位置時 Field 不會重繪
  const ownId = claims && !layer && own.id !== ctx?.id ? own.id : undefined
  const registerOwn = ctx?.registerOwnControlId
  useLayoutEffect(() => (ownId ? registerOwn?.(ownId) : undefined), [registerOwn, ownId])
  const settle = ownId || (claim && taken) ? field?.settleControlId : undefined
  useLayoutEffect(() => settle?.())
  const id = own.id ?? (field ? (claim && taken ? fallbackId : field.id) : undefined)
  const labelledBy = own.ariaLabelledBy ?? (own.ariaLabel ? undefined : ctx?.labelId)
  // `aria-labelledby` 比原生標籤優先,接了就蓋掉它 → 掛上後看元素自己有沒有標籤(沒有才接;不是原生表單元素的沒有 `labels`)
  const [ownLabel, setOwnLabel] = React.useState(false)
  const named = field && id === field.id && !field.ownControlId // 標籤的 `for` 就指它
  const fieldLabelId = field && !layer && !named && labelledBy === field.labelId ? labelledBy : undefined
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 每次重繪都看:標籤是 DOM 上的事,出現或拿掉時 id 不變;只寫 true / false,同值不再重繪(2026-12-24 新增)
  useLayoutEffect(() => {
    if (!id || !fieldLabelId) return
    const labels = (document.getElementById(id) as HTMLInputElement | null)?.labels
    setOwnLabel(!!labels && Array.from(labels).some((label) => label.id !== fieldLabelId))
  })
  return { id, labelledBy, inputLabelledBy: layer || named || (fieldLabelId && ownLabel) ? own.ariaLabelledBy : labelledBy }
}

/** 登記給 Field 的一段說明:`own` = 使用端自己給的 id;`el` 用來照畫面先後排。 */
export interface NestedFieldDescription { key: string; own: string | undefined; el: HTMLElement }

/** 直接放在 Field 底下的說明由 Field 給 id(畫的時候就看得到,伺服器先畫的那一版就接好),不用登記。 */
export const FieldDirectDescriptionContext = /* @__PURE__ */ React.createContext<string | undefined>(undefined)

/**
 * `<FieldDescription>` 用哪個 id(規則 field.spec.md「驗證與 aria 屬性」:有放說明,控件就接到它 —— 直接放、包在自己的小元件或 `div` 裡都一樣)。
 * Field 只看得到直接子元素;看不到的掛上時自己登記,layout effect 內定案(繪製前),拿掉時收回。直接放的不登記,不多重繪。
 */
export function useFieldDescriptionIdentity(own: string | undefined) {
  const ctx = React.useContext(FieldContext)
  const directId = React.useContext(FieldDirectDescriptionContext)
  const key = React.useId()
  const ref = React.useRef<HTMLParagraphElement>(null)
  const register = directId == null ? ctx?.registerDescription : undefined
  useLayoutEffect(() => (ref.current ? register?.({ key, own, el: ref.current }) : undefined), [register, key, own])
  return { id: own ?? directId ?? ctx?.nestedDescriptionIds?.get(key) ?? ctx?.defaultDescriptionId, ref }
}

/**
 * @internal 勾選框、開關、單選組接 Field 的錯誤與必填(field.spec.md「驗證與 aria 屬性」)。只在成立時帶 key:明寫 undefined 會蓋掉 Radix 由 required 算出的 aria-required。
 */
export function fieldStateAria(field: FieldContextValue | null, required = field?.required): React.AriaAttributes {
  return {
    ...(field?.invalid ? { 'aria-invalid': true, 'aria-errormessage': field.errorId } : {}),
    ...(required ? { 'aria-required': true } : {}),
  }
}

/**
 * @internal 唯讀的勾選框、開關、單選鈕鎖住點擊(2026-07-05 D4)。點 `<label htmlFor>` 的文字時瀏覽器補的那一下不是 pointer event,
 * `pointer-events-none` 攔不到;preventDefault 讓 Radix 跳過自己的切換。必列在 `{...props}` 之後才不被使用端的 onClick 蓋掉(唯讀時使用端的也一併鎖)。
 */
export const lockClick = <E extends React.SyntheticEvent>(locked: boolean, onClick?: (event: E) => void) => (event: E) => {
  if (locked) event.preventDefault()
  else onClick?.(event)
}

/**
 * @internal 停用又沒有值時要改畫的提示字(`showPlaceholderWhenDisabled`,field-types.ts);不改畫 = undefined,照舊「-」。
 * `placeholder` 給使用端自己寫的那一句,不給元件的預設字:打開是為了說明原因,預設字(「選擇…」「YYYY/MM/DD」)說不出來。
 */
export function disabledPlaceholder(mode: FieldMode, show: boolean | undefined, placeholder: string | undefined): string | undefined {
  return mode === 'disabled' && show ? placeholder || undefined : undefined
}
