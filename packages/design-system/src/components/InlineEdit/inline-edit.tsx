// ── 消費的 SSOT ──
// - components/Field/field-controls.spec.md(「軸二 就地編輯 host」段:InlineEdit = view↔edit 二態疊在 Field 之上;edit-in-place + editable 閘)
// - components/Field/field-edit-keys.ts(editSettleKeyProps = Enter/Esc + 中文 IME guard 結算 SSOT + Esc 層宣告,與 DataTable cell 同源)
// - lib/overlay-escape.ts(escapeLayerProps / isEscapeForControl:自訂 renderEdit 的編輯容器宣告自己那一層 Esc,浮層守門留給它;Radix 已用掉的那一下不取消)
// - lib/ime-composition.ts(isImeComposing:組字中的 Esc 是取消選字,不是取消編輯)
// - lib/focus-after-trigger.ts(tabbableOrder:控件沒接 autoFocus 時,進編輯的焦點交給編輯容器裡第一個可 Tab 到的元素)
// - components/Field/field-wrapper.tsx(fieldViewGeometry = view 幾何 class SSOT〔純值/標題路徑〕;fieldDisplayTextClass = view 字級)
// - components/Input/input.tsx / Textarea/textarea.tsx(預設 renderEdit;不重刻 input chrome)
// - components/Field/field-context.ts(useFieldContext / useResolvedFieldSize;接 size/orientation/labelId cascade)
// - tokens/uiSize/uiSize.css(--field-px 水平內距 SSOT / --field-height-{sm,md,lg} view 態高度)
// - tokens/color/color.spec.md(bg-neutral-hover = hover 回饋)
// - 世界級對照(泛型 readView/editView 就地編輯 + read 態底色 tint + 隱形 Pressable):
//   Atlassian inline-edit(readView/editView 兩 render prop + read wrapper 靠負邊距對齊 edit)
//     https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/internal/read-view.tsx
//   就地編輯無 disabled 態(鎖定 = 純 view 無入口、不灰化):MUI X isCellEditable / cellMode
//     https://mui.com/x/react-data-grid/editing/ + AG Grid editable https://www.ag-grid.com/react-data-grid/cell-editing/
//
// ── Model A(2026-07-16 round16,user GO)──────────────────────────────────────
// InlineEdit **不自帶 geometry cva**(消 M17 重複):
//   - 值-格式化(Select→Tag / Date / avatar)→ renderRead 委派 `<Control mode="view">` 取格式化與內部間距,
//     外包 `fieldViewGeometry`(委派控件 view 左側皆 0 → 統一 field-px;見下方委派分支)→ 多 tag/avatar 間距零偏移。
//   - 純值 / 標題 `<Tag as="h1">` → 套 `fieldViewGeometry(size, multiline)` helper(= view×default 幾何 SSOT)。
//   InlineEdit 本體只給:`-mx`(orientation-aware:垂直排外伸 `--field-bleed` 拉到欄左緣,= 上方 read-view 負邊距對照;水平排不外伸)
//   + hover bg + focus 藍框 + 隱形 Pressable + 閱讀情境記號 data-field-reading(判斷住 components/Field/field.css)。
//   read↔edit 零跳 = view 與 edit 同一顆控件、只差 chrome。
// **格式化 read 鐵律**:renderRead 要顯示 Tag/日期/label,**渲染對應控件的 `mode="view"`**
//   (如 `<Select mode="view" display="tag">`),不可自刻 —— 格式化 SSOT 住在該控件的 view mode。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { afterFocusLands } from '@/design-system/lib/focus-landing'
import { useOwnTreeEvents } from '@/design-system/lib/composite-field-focus'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import type { FieldSize } from '@/design-system/components/Field/field-context'
import { useFieldContext, useResolvedFieldSize, useRegisterFieldPreferredSize, useFieldEmptyDisplay, fieldEmptyColorClass, FieldSurfaceProvider, FieldSurfaceEditEntryProvider } from '@/design-system/components/Field/field-context'
import { fieldDisplayTextClass, fieldViewGeometry } from '@/design-system/components/Field/field-wrapper'
import { focusAtEnd, editSettleKeyProps, isDraftChanged } from '@/design-system/components/Field/field-edit-keys'
import { ESCAPE_LAYER_ATTR, escapeLayerProps, isEscapeForControl } from '@/design-system/lib/overlay-escape'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { tabbableOrder } from '@/design-system/lib/focus-after-trigger'
import { markFocusWithin } from '@/design-system/lib/radix-open-guard'
import { named, withStatics } from '@/design-system/lib/named-component'
import { isCut, useTruncated, watchTruncateInside } from '@/design-system/hooks/use-truncated'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'

// ── Types ───────────────────────────────────────────────────────────────────

/** renderEdit 回呼收到的受控介面 —— consumer 換任意 Field 控件(Textarea / Select / DatePicker …)接線用 */
export interface InlineEditRenderProps<T = string> {
  /** 目前編輯中的草稿值(內部管理,非已 commit 的 value) */
  value: T
  /** 草稿變更 */
  onChange: (next: T) => void
  /** 提交草稿 → onCommit(next) + 回 view 態 */
  commit: () => void
  /** 放棄草稿 → 回 view 態不 commit */
  cancel: () => void
  /** 進 edit 態時自動 focus 控件 */
  autoFocus: boolean
  /** 尺寸(cascade 給控件,與 view 態高度對齊) */
  size: FieldSize
  /** 控件無障礙標籤(= label prop) */
  'aria-label'?: string
}

type ReadTag = 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

export interface InlineEditProps<T = string> {
  /** 已提交的欄位值(view 態顯示;edit 進入時作草稿初值)。泛型:string / number / string[] / PersonValue 等 */
  value: T
  /** 提交回呼 —— blur / Enter 且草稿有變更時觸發 */
  onCommit: (next: T) => void
  /**
   * 自訂 edit 態控件(換 Textarea / Select / DatePicker 等 Field 控件,必用 `mode="edit"`)。
   * 不傳則預設:multiline → `<Textarea mode="edit">`,否則 `<Input mode="edit">`(僅 T=string 時預設有效;非 string 值必傳此 prop)。
   */
  renderEdit?: (props: InlineEditRenderProps<T>) => React.ReactNode
  /**
   * 自訂 view 態格式化顯示。不傳則顯示 `String(value)`(空值顯 placeholder)。
   * **SSOT 鐵律**:要顯示 Tag / 日期格式 / option label 等,**渲染對應控件的 `mode="view"`**
   * (如 `renderRead={(v) => <Select mode="view" display="tag" value={v} options={opts} />}`),
   * 不可自刻 —— 格式化 + 內部間距 SSOT 住在該控件的 view mode(見檔頭 Model A)。
   */
  renderRead?: (value: T) => React.ReactNode
  /** 多行欄位(工作項目描述這類長文):view 態換行 + 預設 edit 態用 `<Textarea>`,Enter=換行、Cmd/Ctrl+Enter 或 blur 提交 */
  multiline?: boolean
  /**
   * 多行 edit 態的高度上限(行數)。預設無上限 —— 高度隨內容,與 view 態同源(= DataTable cell 語意)。
   * 設定後超過行數改為捲動。僅在 `multiline` 時有意義。
   */
  editMaxRows?: number
  /**
   * 是否可編輯(預設 true)。false → view 態無 hover 入口、無藍框、不可點進 edit(對齊世界級就地編輯
   * **無 disabled 態**,鎖定 = 純 view 無入口、**不灰化**;兩家就地編輯的 cite 見檔頭「就地編輯無 disabled 態」那兩行)。(來源:https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/docs/data/data-grid/editing/editing.md?plain=1#L190)
   * 永久唯讀值何時用此 prop 見 inline-edit.spec.md「editable 閘」;不用 disabled。
   */
  editable?: boolean
  /** 欄位人類可讀名稱 —— 組 view 按鈕 aria-label(「編輯 {label}」)+ 控件 aria-label */
  label?: string
  /** 空值時 view 態顯示的提示文字(fg-muted) */
  placeholder?: string
  /** 尺寸 —— view 態最小高度 + 預設 Input 尺寸(不傳則經 useResolvedFieldSize 接 Field size cascade,standalone fallback sm) */
  size?: FieldSize
  /** view 態語意標籤(標題場景傳 'h1'/'h2' 維持文件大綱;預設 'span') */
  as?: ReadTag
  /** view 態文字樣式(如標題的字級與粗細) */
  readClassName?: string
  /** 外層容器 className */
  className?: string
}

/** 委派檢視裡此刻被截的那幾段字(委派控件截斷元素皆帶 truncate class:Tag 內層 span / TruncatedText span / Select view span) */
const clippedParts = (view: HTMLElement) =>
  Array.from(view.querySelectorAll<HTMLElement>('.truncate')).filter(isCut)

/**
 * 委派檢視的提示內容 = 被截的那幾段字,一段一行。值可能不是字串(string[] / PersonValue),從畫面上讀;不讀整塊,頭像的字母與「+N」不是值。
 * 只在提示開著時掛上,畫完才讀、畫面變了再讀:在畫的當下讀,換值時還是上一個值,從編輯回來時那一格還沒掛上(空的)。
 */
function DelegatedText({ view }: { view: React.RefObject<HTMLDivElement | null> }) {
  const [text, setText] = React.useState('')
  useLayoutEffect(() => {
    const el = view.current
    if (!el) return undefined
    const read = () => setText(clippedParts(el).map((node) => node.textContent).join('\n'))
    read()
    return watchTruncateInside(el, read)
  }, [view])
  return text.split('\n').map((line, i) => <span key={i} className="block">{line}</span>)
}

/**
 * InlineEdit — 就地編輯 primitive(view ↔ edit 二態,泛型 <T>)
 *
 * 互動模型 world-class 對照見檔頭「消費的 SSOT」+ inline-edit.spec.md benchmark 表:
 * - **view 態** = 純文字 / 格式化 renderRead、寬度 fill 容器、透明邊框(預留)→ 視覺 = 純內容
 * - **hover(view,editable)** = 灰色底色 `bg-neutral-hover` + `rounded-md`(**非邊框**)+ cursor
 * - **鍵盤 focus(view,editable)** = 外框染 `border-primary` 藍框(Field focus 語言,非 Button ring)
 * - **click / Enter/Space** = 切 edit 態 = 真正的 Field 控件(mode="edit":border + focus + input);多行走 Textarea
 * - **退出**:blur(滑鼠)→ commit + 純 view 不搶焦;Enter(鍵盤)→ commit + 焦點回 view 按鈕 + 藍框;Esc → cancel 還原;
 *   編輯中被卸載(宿主浮層關掉)→ 同滑鼠離開,以草稿 commit
 * - **Esc 層**:編輯中是焦點所在控件自己的一層 —— 預設控件經 editSettleKeyProps、自訂 renderEdit 由編輯容器宣告;放在浮層裡第一下 Esc 只取消編輯
 * - **鍵盤結算**:消費 `makeEditSettleKeyHandler`(含中文 IME guard,與 DataTable cell 同源)
 * - **editable=false**:view 無 hover / 無 Pressable / 不可進 edit、**不灰化**(detail-pane 鎖定語意)
 *
 * view 態用隱形 Pressable(絕對定位 `<button>` 疊於內容上)—— 讓 `as="h1"` 等標題標籤保留文件大綱
 * a11y,同時提供鍵盤 focus + Enter 進 edit(HTML 內容模型不允許 heading 巢狀於 button,故分離)。
 */
function InlineEditImpl<T = string>(
  {
    value,
    onCommit,
    renderEdit,
    renderRead,
    multiline = false,
    editMaxRows,
    editable = true,
    label,
    placeholder,
    size: sizeProp,
    as = 'span',
    readClassName,
    className,
  }: InlineEditProps<T>,
  ref: React.Ref<HTMLDivElement>,
) {
  const { t } = useI18n()
  // size:接 fieldCtx.size cascade,fallback sm。Field 只有在 consumer 顯式指定或已解析出偏好時
  //   才壓過此 fallback(sizeExplicit),因此包一層 wrapper 也不會靜默退回 md。
  const size = useResolvedFieldSize(sizeProp, 'sm')
  // 同時向外層 Field 註冊偏好,讓 Field 的控件槽高度跟上(靜態 fieldPreferredSize 被 wrapper 遮蔽時的補位)。
  useRegisterFieldPreferredSize('sm')
  // orientation:vertical(值貼 label 左緣 → 外伸 --field-bleed)/ horizontal(框 = 一般輸入框的位置,字落框內字線 → 不外伸)。
  const fieldCtx = useFieldContext()
  const orientation = fieldCtx?.orientation ?? 'vertical'

  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState<T>(value)
  // draft 最新值 ref —— commit 從事件 handler 呼叫時避免 stale closure
  const draftRef = React.useRef(draft)
  // 上次從外面換進草稿的值;草稿跟它一樣 = 使用者還沒改
  const baseRef = React.useRef(value)
  // 單次結算 guard —— Enter/Esc 已結算後,unmount 觸發的 onBlur 不再重複 commit
  const finalizedRef = React.useRef(false)
  // 鍵盤結算後把 focus 送回 view 按鈕(a11y:焦點不遺失);滑鼠 blur 不送回(不搶焦)
  const returnFocusRef = React.useRef(false)
  const readButtonRef = React.useRef<HTMLButtonElement>(null)
  // edit 態容器 ref(pointerdown-outside 用);與 forwarded ref merge。
  // 顯式 `| null` → mutable overload(手動賦值 .current;`useRef<T>(null)` 會匹配 readonly RefObject overload)。
  const editContainerRef = React.useRef<HTMLDivElement | null>(null)
  const setEditContainerRef = useComposedRefs<HTMLDivElement>(editContainerRef, ref)
  // 編輯容器的元件樹(含 edit 控件 portal 出去的選單 / 日曆)經過哪些事件 —— 點外結算用它認「本 edit 開的浮層」(lib/composite-field-focus.ts useOwnTreeEvents)
  const ownTree = useOwnTreeEvents()

  const setDraftValue = React.useCallback((next: T) => {
    draftRef.current = next
    setDraft(next)
  }, [])

  const enterEdit = React.useCallback(() => {
    finalizedRef.current = false
    baseRef.current = value
    setDraftValue(value)
    setEditing(true)
  }, [value, setDraftValue])

  // 編輯中外面換了值、使用者還沒改 → 草稿跟著換;不換的話,沒改就離開也會把進編輯時的舊值送出去、蓋掉新的
  React.useEffect(() => {
    if (!editing || draftRef.current !== baseRef.current) return
    baseRef.current = value
    setDraftValue(value)
  }, [editing, value, setDraftValue])

  // commit(returnFocus):鍵盤結算傳 true(焦點回 view 按鈕);滑鼠 blur 傳 false(不搶焦、純 view)
  const commit = React.useCallback(
    (returnFocus: boolean, next?: EventTarget | null) => {
      if (finalizedRef.current) return
      finalizedRef.current = true
      returnFocusRef.current = returnFocus
      // `next` = 失焦時焦點要去的元素:輸入框等它拿到焦點才卸載(lib/focus-landing.ts)
      afterFocusLands(next, () => setEditing(false))
      if (isDraftChanged(draftRef.current, baseRef.current, value)) onCommit(draftRef.current)
    },
    [value, onCommit],
  )

  const cancel = React.useCallback(() => {
    if (finalizedRef.current) return
    finalizedRef.current = true
    returnFocusRef.current = true // Esc = 鍵盤路徑,焦點回 view 按鈕
    setEditing(false)
  }, [])

  // 編輯中變成不能改 → 當下放棄草稿(spec「退出 edit 態」)。畫出來之前就結算,下面卸載時提交、點外面那兩支才不會送出去
  useLayoutEffect(() => { if (editing && !editable) cancel() }, [editing, editable, cancel])

  // ── Exit-on-blur SSOT(2026-07-17 root cause 修:blur 後 chrome 殘留)──────────────
  // InlineEdit **保證**任何 edit 控件(預設 Input + 自訂 renderEdit 的 Select/DatePicker/Combobox…)
  // blur 都回 view,**不靠** consumer 在 renderEdit 自接 onBlur(舊設計缺口:story Select 只接
  //   onChange→commit,不選直接 blur → commit 從沒呼叫 → 卡 editing=true,edit chrome 殘留)。
  // portal-aware:overlay 控件(Select/DatePicker)開的 Radix popper/listbox 是 portaled 出子樹,
  //   焦點在其中時**不誤結算**(dropdown 操作中);真正離開(都不在 edit 子樹 + 不在本 edit 的 overlay)才 commit。
  // rAF 延一拍讓焦點落定(Radix 關 popover 時焦點先回 trigger,避免 blur 瞬間誤判)。
  // 「本 edit 開的 overlay」以元件樹認(2026-11-03,lib/composite-field-focus.ts useOwnTreeEvents):焦點此刻在編輯容器的元件樹裡
  //   (含 edit 控件 portal 出去的選單)才算。修前認的是「任何 popper / listbox / dialog」—— InlineEdit 放在 Dialog / Sheet / Popover 裡時
  //   宿主本身也是 dialog / popper,點宿主空白、Tab 到宿主裡的下一格都不結算,卡在 edit。
  const handleEditBlur = React.useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    const wrapper = e.currentTarget
    requestAnimationFrame(() => {
      if (finalizedRef.current) return
      const active = document.activeElement
      if (active && wrapper.contains(active)) return // 仍在 edit 子樹(如 trigger)
      // 焦點在本 edit 開的 overlay 內(元件樹上的子孫)→ dropdown 操作中,不結算
      if (ownTree.focusInside()) return
      commit(false) // blur 離開 → 回 view(滑鼠路徑不搶焦)
    })
  }, [commit, ownTree])

  // 焦點的兩支 effect(結算後送回檢視鈕 / 進編輯補進編輯容器)、卸載時提交、自訂編輯控件的 Esc 層:見下方「編輯中的保證」段(hook,在 `if (editing)` 之前)

  // ── Pointerdown-outside exit(2026-07-17,blur 殘留 root cause 真修)──────────────
  // focusout 不夠:overlay 控件(Select)點外面關 popover 時 Radix 把焦點送回 trigger(在 edit 子樹內)
  //   → onBlur 不觸發 → 卡 editing。改用 document-level pointerdown-outside 偵測(對齊 Radix
  //   DismissableLayer onPointerDownOutside https://www.radix-ui.com/primitives/docs/utilities/dismissable-layer
  //   + Atlassian inline-edit click-outside 退出
  //   https://github.com/pioug/atlassian-frontend-mirror/blob/main/design-system/inline-edit/src/inline-edit.tsx):
  //   editing 時點在 edit 子樹外且不在本 edit popover 內的 pointerdown → commit 回 view。
  //   保證任何控件(含 overlay)點外面都回 display,不靠 consumer 在 renderEdit 自接。
  React.useEffect(() => {
    if (!editing) return
    const onPointerDown = (e: PointerEvent) => {
      if (finalizedRef.current) return
      const target = e.target as Element | null
      if (!target) return
      const box = editContainerRef.current
      if (box && box.contains(target)) return // 點在 edit 子樹內(trigger 等)
      // 點在本 edit 開的 overlay 內(edit 控件的選單 / 日曆;元件樹上的子孫,lib/composite-field-focus.ts useOwnTreeEvents)→ dropdown 操作中,不結算。
      // 這支掛在 document 的捕獲階段(比 React 早收到,consumer 在冒泡階段擋掉事件也照樣結算),元件樹的記號要等這一下派送到 React 才有 → 派送完再判。
      window.setTimeout(() => { if (!finalizedRef.current && !ownTree.owns(e)) commit(false) }, 0)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [editing, commit, ownTree])

  const isEmpty =
    value == null || (value as unknown) === '' || (Array.isArray(value) && value.length === 0)
  // 空值依能不能改分兩種(spec「空值」):能改 = placeholder(還沒填、點來填);鎖定(editable=false)= 被檢視的值,
  // 照 Field 家族唯讀空值「-」+ 正常字色(field-controls.spec.md「null / undefined 值」同一支 hook)
  const readonlyEmptyDisplay = useFieldEmptyDisplay()
  const Tag = as as React.ElementType

  // 單行純值 view 的截斷 tooltip:量測內層值 span,但 **trigger = 整個 view 容器**。
  // 不能用 <TruncatedText>(trigger=值 span 本身):view 上疊著透明 Pressable(click-to-edit
  // 入口,absolute inset-0),所有 hover 都被按鈕吞掉,值 span 永遠收不到 pointerenter →
  // tooltip 永不開(2026-07-28 user 實測抓到)。truncated-text.spec 對「trigger 需自控」場景
  // 的指定解 = 直接消費 public useTruncated 自組;DataTable cell 無疊層所以能用 primitive。
  const singleLinePlainView = !renderRead && !multiline
  const { ref: truncationRef, isTruncated } = useTruncated<HTMLSpanElement>()
  const plainTruncationActive = singleLinePlainView && !isEmpty && isTruncated

  // 委派 view(renderRead)同規則(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容。」,截斷才顯):委派控件
  // 自帶的截斷 tooltip(Input <TruncatedText> / Tag)trigger 在內層,editable 時同樣被透明
  // Pressable 吞掉 hover → 永不開,故外層容器 Tooltip 一併服務委派路徑。字是委派控件畫的,掛不到
  // ref → 看與量都是 wrapper 裡的每一個 `.truncate`(`watchTruncateInside`),任一格溢出即視為截斷;只看 wrapper 的話,
  // 控件裡多了圖示把字擠短時外框沒變,不會重量(2026-12-26)。editable=false 不渲染 Pressable → 控件自身
  // tooltip 可達,外層讓位避免雙重顯示。
  const delegatedView = !!renderRead
  const { ref: delegatedViewRef, isTruncated: delegatedTruncated } = useTruncated<HTMLDivElement>({
    measure: (el) => clippedParts(el).length > 0,
    watch: watchTruncateInside,
    deps: [delegatedView && editable && !isEmpty ? value : null, editing],
  })
  const delegatedTruncationActive = delegatedView && editable && !isEmpty && delegatedTruncated
  const truncationTooltipActive = plainTruncationActive || delegatedTruncationActive

  // ══ 編輯中的保證(焦點 / 卸載 / 自訂控件的 Esc 層)══════════════════════════════════
  // 鍵盤結算後把 focus 送回 view 按鈕(commit(true)/cancel);滑鼠 blur(commit(false))刻意不送回——
  //   對齊 inline-edit.spec.md「退出 edit 態(focus 分流)」:鍵盤結算焦點回 view 按鈕 + 藍框、
  //   滑鼠 blur 回純 view 不搶焦。focus-visible 保證只有鍵盤路徑顯藍框。
  React.useEffect(() => {
    if (!editing && returnFocusRef.current) {
      returnFocusRef.current = false
      readButtonRef.current?.focus()
    }
  }, [editing])

  // ── 卸載時仍在編輯 = 以草稿提交(2026-11-25;inline-edit.spec.md「退出 edit 態」卸載那一條,calendar.spec.md「點外面」(1))──
  // 宿主(Popover / Dialog / 詳情面板)沒播收起動畫就被拿掉時,上面兩條結算路(handleEditBlur / 點外面那支 effect)都等不到:
  //   被拿掉的輸入框不發 blur(focusInside 留在 true,blur 那條不結算),整棵子樹被移走(即時同步把這一筆移走、錨點那一列不在了)
  //   與減少動態下的程式關閉(產品自己的快捷鍵)也都沒有 pointerdown。有收起動畫的程式關閉不在此列:修前就會提交(實測 1 次)。
  //   2026-11-25 量(DS 原始碼空白頁 Popover):整棵移走(有 / 無減少動態)、減少動態下程式關閉,修前 onCommit 0 次、字遺失;修後皆 1 次。
  // 卸載那一刻還沒結算 → 照「滑鼠離開」提交(草稿有變更才呼叫 onCommit、焦點不送回)。已按 Esc 取消、已 Enter / blur 結算的由 finalizedRef 擋;
  //   點外面那一支稍後才到的 setTimeout 也被它擋,不重複提交。
  // deps 只放 editing:consumer 每次重繪傳一支新的 onCommit,不能因此提早結算 → cleanup 讀最新的 commit。
  const latestCommitRef = React.useRef(commit)
  React.useInsertionEffect(() => { latestCommitRef.current = commit })
  React.useEffect(() => {
    if (!editing) return undefined
    return () => {
      if (!finalizedRef.current) latestCommitRef.current(false)
    }
  }, [editing])

  // ── 進編輯:焦點一定落在編輯控件上(2026-11-25;spec「A11y 預設」Focus 管理「進 edit 態自動 focus 控件」)──
  // 預設的 Input / Textarea 自己 autoFocus;自訂 renderEdit 的控件不一定照做 —— 例:Select 沒有 `autoFocus`
  //   (select.tsx SelectProps)。這時檢視鈕已卸載,焦點掉到 body(放在 Dialog 裡則停在對話框本身),
  //   編輯容器宣告的 Esc 層與控件的 Enter 都收不到,第一下 Esc 直接把外層浮層關掉(2026-11-25 量:Dialog 裡 renderEdit = Select,焦點停在對話框、Esc 一下就關)。
  // 判準:焦點停在「裝著編輯容器的東西」上(body / 宿主浮層)= 沒有控件接手 → 交給容器裡第一個可 Tab 到的元素(lib/focus-after-trigger.ts tabbableOrder)。
  //   控件已經拿到焦點(在容器裡)、或把焦點搬進自己 portal 出去的彈出層(defaultOpen 的選單)時,焦點不在容器的祖先上 → 不動。
  React.useEffect(() => {
    if (!editing) return
    const box = editContainerRef.current
    if (!box) return
    const active = box.ownerDocument.activeElement
    if (active && !active.contains(box)) return
    tabbableOrder(box)[0]?.focus()
  }, [editing])

  // ── 自訂編輯控件的 Esc 層(2026-11-25;keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」)──
  // 預設的 Input / Textarea 經 editSettleKeyProps 宣告這一層;自訂 renderEdit(Select / DatePicker / Combobox …)的控件不認得 InlineEdit 的
  //   cancel,修前沒有任何人宣告 —— 放在 Dialog / Popover 裡按 Esc,Radix 直接關掉外層、草稿跟著丟。改由編輯容器宣告(只在自訂 renderEdit 時;
  //   預設控件已由 helper 宣告,不重複),這一下歸本層才取消編輯、焦點回檢視鈕(cancel 的鍵盤分流)。
  // 這一下不歸本層的兩種(一下只少一層):
  //   1. 就近的那一層不是編輯容器 —— 焦點所在處自己宣告了更內層(可打字 DatePicker 有打了還沒存的字),或焦點在控件 portal 出去的彈出層裡
  //      (DOM 上不在容器內;React 合成事件照元件樹冒泡到這裡)。判準同浮層守門(lib/overlay-escape.ts escapeLayerOf:就近的那一層)。
  //   2. Radix 已用這一下關掉控件自己的彈出層 / 別的控件獨占(isEscapeForControl 回 false)。
  const handleCustomEditKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Escape' || isImeComposing(e)) return
      const nearest = e.target instanceof Element ? e.target.closest(`[${ESCAPE_LAYER_ATTR}]`) : null
      if (nearest !== e.currentTarget) return
      if (!isEscapeForControl(e)) return
      e.preventDefault()
      cancel()
    },
    [cancel],
  )

  // 對齊盒(orientation-aware,Model A;規則住 inline-edit.spec.md「對齊盒」,閱讀情境的其餘幾何住 field.spec.md「閱讀情境」):
  //   vertical(預設,含 standalone)→ 框(靜止外框 / 編輯中的輸入框)左右各外伸 `--field-bleed`(= 框寬 1 + field-px 12 = 13,
  //     框外緣到框內字線的距離)→ 字 / Tag / 頭像左緣落在欄左緣 = 標籤左緣。2026-11-25 前外伸 --field-px(12)漏了 1px 框 → 字比標籤右 1px。
  //   horizontal → 不外伸(`w-full`):框 = 一般輸入框的位置與寬(標籤欄 + 12 + 控件框),字在框內 13;同欄沒有框的值(開關 / 勾選框)
  //     由 Field 內縮到同一條框內字線(field.spec.md「閱讀情境」)。
  //   只依 orientation、不依 fieldCtx(2026-07-17 移除 `fieldCtx &&` gate:standalone 預設 vertical,舊 gate 讓它不外伸 → 不對齊)。
  //   外伸進容器內距 = 刻意(滑過 / 編輯才顯真實邊界)→ consumer 的容器左右內距要 ≥ --field-bleed(detail panel / card 的 16 > 13;
  //   閘 scripts/gates/browser/reading-context-invariant.mjs 量框不出容器內緣)。
  const alignBleed =
    orientation === 'vertical'
      ? '-mx-[var(--field-bleed)] w-[calc(100%_+_2_*_var(--field-bleed))]'
      : 'w-full min-w-0'

  if (editing) {
    const editProps: InlineEditRenderProps<T> = {
      value: draft,
      onChange: setDraftValue,
      commit: () => commit(true),
      cancel,
      autoFocus: true,
      size,
      'aria-label': label,
    }
    // 預設 edit 控件:multiline → Textarea(Enter=換行、Cmd/Ctrl+Enter/blur 提交);否則 Input。
    // 兩者皆 mode="edit"(edit 態 = 真正的 edit-mode Field 控件),Enter/Esc 結算走 makeEditSettleKeyHandler(含 IME guard)。
    // string-only 預設路徑;非 string 值必傳 renderEdit。
    const defaultEditNode = multiline ? (
      <Textarea
        ref={focusAtEnd}
        mode="edit"
        // view 態高度由內容決定,edit 態必須同源,否則 read↔edit 之間跳高(DataTable cell 早就是
        // 內容驅動,standalone InlineEdit 原本卡在 rows=3)。consumer 要上限就傳 editMaxRows。
        autoSize={editMaxRows === undefined ? true : { maxRows: editMaxRows }}
        value={draft as unknown as string}
        size={size}
        aria-label={label}
        onChange={(e) => setDraftValue(e.target.value as unknown as T)}
        onBlur={(e) => commit(false, e.relatedTarget)}
        // 多行:plain Enter=換行、Esc=cancel、Cmd/Ctrl+Enter=commit —— 全走 editSettleKeyProps SSOT(含 Esc 層宣告:
        // 編輯中是焦點所在控件自己的一層,放在 Dialog / Sheet 裡第一下 Esc 只取消編輯、不關浮層;lib/overlay-escape.ts)。
        {...editSettleKeyProps({ onCommit: () => commit(true), onCancel: cancel, commitOnEnter: false })}
      />
    ) : (
      <Input
        autoFocus
        mode="edit"
        value={draft as unknown as string}
        size={size}
        aria-label={label}
        onChange={(e) => setDraftValue(e.target.value as unknown as T)}
        onBlur={(e) => commit(false, e.relatedTarget)}
        {...editSettleKeyProps({ onCommit: () => commit(true), onCancel: cancel })}
      />
    )
    const editNode = renderEdit ? renderEdit(editProps) : defaultEditNode
    return (
      // exit SSOT 雙保險:onBlur(focusout,tab-out / 非 overlay 控件)+ document pointerdown-outside(overlay
      //   點外面 Radix 送焦回 trigger 時 focusout 不觸發之補位)。任何 edit 控件離開 → 回 view。
      // edit 態**不套** surface='inline-edit'(完全繼承原 field,含 tagPadding —— 進入編輯就是那個欄位本人;user 2026-07-17 拍板)。
      // 自訂 renderEdit:容器宣告 Esc 層 + 收這一下(見上方 handleCustomEditKeyDown);預設控件由 editSettleKeyProps 自己宣告,容器不重複。
      // 閱讀情境記號兩個根都掛(靜止外框 + 這個編輯容器):只掛靜止外框的話,範圍裡唯一的就地編輯一進編輯,整組就翻回表單
      //(標籤變回 foreground、開關 / 勾選框跳回框邊)—— 判斷住 components/Field/field.css(field.spec.md「閱讀情境」)。
      <div
        ref={setEditContainerRef}
        data-editing
        data-field-reading=""
        className={cn(alignBleed, className)}
        onBlur={handleEditBlur}
        {...ownTree.capture}
        {...(renderEdit ? { ...escapeLayerProps(true), onKeyDown: handleCustomEditKeyDown } : null)}
      >
        {editNode}
      </div>
    )
  }

  // view 態:外框只承載對齊盒 + (editable 時) hover bg + 鍵盤 focus 藍框;幾何由內容(委派控件 view / fieldViewGeometry)提供。
  // 空值不分路徑(spec「空值」):傳了 renderRead 也照上面 readonlyEmptyDisplay 那兩種畫,不呼叫 renderRead(BL-105,2026-12-01;修前委派路徑直接
  // renderRead(空值) → 委派控件畫自己的空樣子、placeholder 不出,下游只好「有值才傳 renderRead」繞過)
  const viewNode = renderRead && !isEmpty ? (
    // 格式化 view(consumer 傳 <Control mode="view"> 等)。**對齊 SSOT(2026-07-17)**:委派控件的
    // bare view 一律 0px 左內距(audit 證實 Select/Combobox/DatePicker/TimePicker/PeoplePicker/LinkInput
    // 預設 view 皆裸 span/Tag),故 InlineEdit 用**與純值路徑同一個 `fieldViewGeometry(field-px + min-h +
    // py)`** 包住 renderRead → 委派控件 view 左 px 統一 field-px、高度統一 field-height → 值 / tag / avatar 左緣都在框內字線(--field-bleed);
    // 垂直排外框外伸 --field-bleed(上方 alignBleed)→ 落標籤左緣,水平排不外伸 → 落一般輸入框字線(舊的外伸 12 漏了框寬)。不碰任何控件 tagPadding。
    // surface='inline-edit' 保留為 per-control 逃生訊號(若某控件 bare view 有內部 inset 破壞對齊,該控件可
    // 讀 surface 自抑;目前全控件 bare view=0px 不需)。
    <FieldSurfaceProvider surface="inline-edit">
      {/* delegatedViewRef = 委派路徑截斷量測根(walk `.truncate` 後代;見上方 useTruncated 註解) */}
      {/* 值是連結時(LinkInput)連結蓋住下面整格的編輯鈕,它自己畫鉛筆 → 把「進編輯」交給它(inline-edit.spec.md「值是連結」) */}
      <FieldSurfaceEditEntryProvider onEdit={editable ? enterEdit : null}>
        <div ref={delegatedViewRef} className={fieldViewGeometry(size, multiline)}>{renderRead(value)}</div>
      </FieldSurfaceEditEntryProvider>
    </FieldSurfaceProvider>
  ) : (
    <Tag
      data-empty={isEmpty}
      className={cn(
        // 純值/標題共用 view 幾何 SSOT(px-field-px + min-h-field + 單行 items-center / 多行 items-start + 同尺寸 --field-control-py-*)
        fieldViewGeometry(size, multiline),
        // view 態 typography 預設消費 Field view SSOT(sm/md→text-body,lg→text-body-lg)——
        // plain 用法 view 字級 = edit <Input>(text-body)= <Input mode="view"> 字級,三者一致零跳字。
        fieldDisplayTextClass(size),
        // 多行:保留換行(pre-wrap)+ 長字斷行 —— view 忠實呈現 Textarea 內容(長文描述欄)。
        multiline && 'whitespace-pre-wrap break-words',
        readClassName,
        isEmpty && (editable ? 'text-fg-muted' : fieldEmptyColorClass('view')),
      )}
    >
      {isEmpty
        ? (editable ? placeholder : readonlyEmptyDisplay)
        // 多行:字要包一層 min-w-0(同 Textarea 檢視、下方單行)。外層是 flex,直接放在裡面的字最窄只縮到最長的那個字,break-words 斷不了,長網址會畫出欄外
        : multiline ? <span className="min-w-0">{String(value)}</span>
        // 單行 view 恆一行:溢出改 ellipsis(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容。」);
        // tooltip 掛在外層 view 容器(見 truncationRef 註解——隱形 Pressable 吞 hover)。
        : <span ref={truncationRef} className="truncate min-w-0">{String(value)}</span>}
    </Tag>
  )

  return (
    // 截斷 tooltip:trigger = 整個 view 容器(隱形 Pressable 吞掉內層 hover,故不能掛在值 span);
    // 純值路徑量內層值 span、委派路徑量 wrapper 子樹(見上方兩段 useTruncated 註解);
    // 恆 wrap 保 DOM 生命週期穩定(truncated-text 檔頭 always-wrap 教訓),未截斷時 open={false} 靜默。
    // 鍵盤焦點停在裡面的隱形 Pressable、不在容器身上 → markFocusWithin 讓它一樣看得到全文(同 <TruncatedText>;BL-1324)。
    // 只認 Pressable:值裡面自己停得住的(頭像)有自己的名片,一起開會疊在一起。
    <Tooltip open={truncationTooltipActive ? undefined : false}>
      <TooltipTrigger asChild onFocus={(event) => { if (event.target === readButtonRef.current) markFocusWithin(event) }}>
        <div
          ref={ref}
          data-editing={false}
          data-editable={editable || undefined}
          // 閱讀情境記號(見上方編輯容器同一段註解);editable=false 也掛 —— 鎖定的值同樣是「被閱讀的值」(inline-edit.spec.md「editable 閘」:
          // 有就地編輯的範圍裡,不能改的值一律 editable={false}),整組照樣是閱讀情境,權限切換時版面不跳
          data-field-reading=""
          className={cn(
            // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
            // 框寬讀 --field-border-width(與編輯中的輸入框同一顆;欄位家族不寫裸 `border`,閘 scripts/gates/browser/reading-context-invariant.mjs 靜態段)
            'relative flex min-w-0 rounded-md border-[length:var(--field-border-width)] border-transparent',
            alignBleed,
            // editable 才有 hover 底色 + 鍵盤 focus 藍框(Field focus 語言,非 Button ring);
            //   editable=false = 純 view 鎖定,無入口、無藍框、不灰化。
            // `group/cell`:連結的鉛筆滑過這一格 / 鍵盤停在這一格才出現(同表格格的 ItemSuffix hoverGroup="cell")
            editable && 'group/cell hover:bg-neutral-hover [&:has(button:focus-visible)]:border-primary',
            className,
          )}
        >
          {viewNode}
          {/* 隱形 Pressable(僅 editable):提供 click + 鍵盤 Tab focus + Enter/Space 進 edit;透明疊於內容上。
              hover 底色 + focus 藍框由外層 div 承載(Field focus 語言),故本 button 只需 outline-none 消瀏覽器預設外框。
              往外蓋一個框寬(不是 inset-0):外層 div 有 1px 透明邊框,滑過底色塗滿整個 border box(含那 1px),
              而 absolute 的 inset-0 只蓋到 padding box —— 外圈那 1px 亮著、點了卻不進 edit(待辦總帳 N53⑤;
              一般螢幕左 / 右 / 下三邊、Retina 8 點中 5 點點不到)。往外多蓋一個 --field-border-width = 恰好等於外框的 border box,
              「亮的範圍 = 點得到的範圍」(inline-edit.spec.md「點得到的範圍 = 底色範圍」;hit-area-canonical.md「看到亮起來卻點不到」)。
              不縮滑過底色:底色與 edit 輸入框逐 pixel 對齊是既有不變量,動的只能是命中區。 */}
          {editable && (
            <button
              ref={readButtonRef}
              type="button"
              // 讀屏名稱:I18nProvider `inline-edit.edit`(沒有 label 時參數是 undefined)→ DS 預設
              aria-label={t('inline-edit', 'edit', (name?: string) => (name ? `編輯 ${name}` : '編輯'))(label || undefined)}
              onClick={enterEdit}
              // @focus-suppress C — C 隱形整列觸發器;承擔者:指示器在外層 div(上方的 `[&:has(button:focus-visible)]:border-primary`)
              className="absolute -inset-[var(--field-border-width)] cursor-text rounded-md focus-visible:outline-none"
            />
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent>
        {delegatedTruncationActive
          ? <DelegatedText view={delegatedViewRef} />
          : plainTruncationActive
            ? String(value)
            : null}
      </TooltipContent>
    </Tooltip>
  )
}

// 泛型 forwardRef:forwardRef 不原生支援泛型,以 cast 還原公開型別(標準 workaround)。
// `fieldPreferredSize` = 靜態偏好尺寸:外層 `<Field>` render 時讀 `child.type.fieldPreferredSize` → Field.size 未顯式指定時收 sm
//   (對齊 detectControlLayout 讀 fieldLayout 的機制;InlineEdit view 態無邊框,md 過大會讓版面鬆散)。
const InlineEdit = /* @__PURE__ */ withStatics({ fieldPreferredSize: 'sm' }, /* @__PURE__ */ named('InlineEdit', /* @__PURE__ */ React.forwardRef(InlineEditImpl))) as (<T = string>(
  props: InlineEditProps<T> & { ref?: React.Ref<HTMLDivElement> },
) => React.ReactElement) & { displayName?: string; fieldPreferredSize?: FieldSize }

// Story auto-compile metadata — canonical migration(2026-08-01)
// Geometry and size belong to Field controls; InlineEdit owns only the
// view-to-edit orchestration and its read-view interaction affordances.
export const inlineEditMeta = {
  component: 'InlineEdit',
  family: 'composite',
  variants: {},
  sizes: {},
  states: ['default', 'hover', 'focus-visible', 'editing', 'readonly'],
  tokens: {
    bg: ['bg-neutral-hover'],
    fg: ['text-fg-muted'],
    border: ['border-transparent', 'border-primary'],
    ring: [],
  },
  defaultVariant: undefined,
  defaultSize: undefined,
} as const

export { InlineEdit }
