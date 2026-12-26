// @cell-metric-escape-allow: comment describes RETIRED `tagAreaPaddingLeftPx={8}` magic — current code is surface-guarded (`surface === 'form'` only injects `!px-[var(--field-px)]`; table-cell context untouched, lets naked 「!px-[var(--table-cell-px)]」 SSOT take over). Hook regex grep'd the comment word, not the live code path. Per (a) fix 2026-05-13 user-approved Path a.(2026-11-21 複查仍成立:本檔說明退場經過的註解仍寫著那個舊寫法、實際傳 `tagAreaPaddingLeftPx={undefined}`,而 hook 的 regex 整檔 grep、分不出註解;規則見 field-controls.spec.md 共享 contract (c))
import * as React from 'react'
import { useKnownOptions } from '@/design-system/hooks/use-known-options'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import { fieldWrapperStyles, ReadonlyFormValue, fieldWidthVariant, fieldWidthStyle, nakedCellRowModeAlign, fieldDisplayTextClass } from '@/design-system/components/Field/field-wrapper'
import { useFieldContext, useFieldControlIdentity, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { useFieldSurface, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant } from '@/design-system/components/Field/field-context'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Tag } from '@/design-system/components/Tag/tag'
import { Select as SelectPublic, type SelectProps } from '@/design-system/components/Select/select'
import { Combobox as ComboboxPublic, findInlineSearchMirror } from '@/design-system/components/Combobox/combobox'
import { PersonDisplay, MultiPersonDisplay, PersonAvatarTag, buildPersonProfileCard, resolvePerson, type PersonValue } from './person-display'
import {
  getAvatarStackVisibleCount,
  measureStackAvailablePx,
  joinStack,
  soleStack,
  type Stack,
  watchStackRoom,
  AVATAR_STACK_AVATAR_PX,
} from './avatar-stack-overflow'
import type { WithFieldVariantInternal } from '@/design-system/components/Field/field-types'

// ── @internal naked variant forward 通道(2026-07-14 API 策展 E)──────────────────────────
// naked 已從公開 FieldVariant 拆出(field-types.ts FieldVariantInternal)。PeoplePicker 是
// Select / Combobox 的 wrapper:cell-registry 傳入的 naked 需原樣 forward 給 primitive
// (M30 wrapper forward 全 primitive surface)。型別層 widen,純型別、零 runtime。
const Select = SelectPublic as WithFieldVariantInternal<typeof SelectPublic>
const Combobox = ComboboxPublic as WithFieldVariantInternal<typeof ComboboxPublic>
// Pure helpers extracted to sibling for file-size budget(2026-05-18,P1 ≤ 500 lines)。
// 不消費 component closure 的純 constant / 純 mapping function 全部搬走,主檔保留 SSOT-bearing
// render logic(消費 Combobox / Select / state 等 closure 的部分)。
// (2026-11-15 前這裡把兩支 helper 再出口到 `./people-picker`、因此進了 root 出口;那是內部實作,已拿掉,0.x 不留舊出口。)
import {
  getPeoplePickerTagWrapperClass,
  personToSelectOption,
  indexPeople,
  isSamePerson,
  mergeSamePerson,
} from './people-picker-helpers'
import type { SelectMenuFilterOption } from '@/design-system/components/SelectMenu/select-menu-option'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { showTags } from '@/design-system/components/OverflowIndicator/overflow-tag-list'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useRowFloor } from '@/design-system/lib/row-floor'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { layoutBorderBox } from '@/design-system/lib/layout-box'

// ── PeoplePicker ────────────────────────────────────────────────────────────
// **2026-05-07 v15.6 SSOT 重構 v2**:
//
//   - **single mode** wraps `<Select searchable selectedItemRenderer>`
//   - **multi mode** 兩種 displayMode(consumer 自選),**皆 wrap `<Combobox>`**(同 SSOT,
//     差別在 tagRenderer 視覺):
//       - **'stack'**(default,baseline 既有視覺)— Avatar 疊合 + `+N` overflow indicator,
//         不可 wrap。tagRenderer 渲染 avatar stack(visible count 走 shared `avatar-stack-overflow`
//         primitive deterministic formula,2026-05-15 Bug 3 fix;view 路徑 `<MultiPersonDisplay>` 同 primitive)。
//       - **'pill'**(opt-in)— 每人 Tag pill,可 wrap。Wrap `<Combobox tagRenderer>`,
//         tagRenderer 用 Tag 元件 `avatar` prop SSOT(不塞 children)。
//         `pillShowAvatar` 控 pill 內是否顯 avatar prefix(default true,false → 純文字 pill)。
//         同 Combobox 的 tag 輸入。

// **codex P2 fix(2026-05-07 v15.10)**:`extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'>`
// 讓 consumer 可傳 `id` / `data-testid` / `onBlur` / `onFocus` / `aria-*` 等 HTML root props,
// component 內部 `...rest` forward 到 trigger 容器(對齊 DS 既有 Combobox / Select 慣例)。
// `onChange` 衝突走 Omit(本 component 用 PersonValue[] custom signature)。
// 2026-07-17 Dim 26 修:`defaultValue` 一併 Omit — 本元件 controlled-only(spec「Controlled-only
// rationale」),React.HTMLAttributes 內建的 `defaultValue` 若不 Omit 會讓 consumer 傳入假
// uncontrolled API,runtime 經 `...rest` 靜默轉送 trigger div 後無效。Omit 本身即 type-level
// regression(consumer 傳 defaultValue 直接 TS 編譯錯)。DS 先例 steps.tsx#StepsProps 同款 Omit。
export interface PeoplePickerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  /** Field mode(edit / view / readonly / disabled),默認 inherit Field context 或 'edit' */
  mode?: FieldMode
  /** Field chrome variant(對齊 Select / Combobox)*/
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ `hug` 依內容收縮(value 寬 + slot 寬 + gap + 內 padding)/ 數字 = 固定寬(px,
   *  窄容器裡不超出容器);chrome 與互動不變。SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: FieldWidth
  size?: 'sm' | 'md' | 'lg'
  /** 當前已選的人(單選 PersonValue,多選 PersonValue[])*/
  value?: PersonValue | PersonValue[] | null
  /** 值變更 callback(永遠 emit array — single mode 取 [0] 即 single value)*/
  onChange?: (value: PersonValue[]) => void
  /** 可選人員清單(edit mode 下拉顯示)*/
  people?: PersonValue[]
  /** 2026-05-12 Stream C Issue 4 fix(codex Q3 Cluster C):trigger empty placeholder。
   *  Default '請選擇人員'。**禁** 將 `emptyText`(search-empty)當 trigger placeholder 傳。 */
  placeholder?: string
  /** 搜尋框 placeholder — **僅 multi 模式 panel-top search(`searchIn='menu'`,default)生效**。
   *  single mode wrap `<Select searchable>` 走 inline-trigger 搜尋,提示取自 `placeholder`
   *  (Select 無 searchPlaceholder prop);multi `searchIn='trigger'` inline 搜尋同理走
   *  placeholder 規則(spec「Trigger display SSOT canonical table」)。 */
  searchPlaceholder?: string
  /** Multi 模式搜尋框 accessible name 的退路。僅轉送 wrapped Combobox(浮層內搜尋框用它;欄位內搜尋框有欄位名稱時用欄位名稱,見 Combobox `searchAriaLabel`)。 */
  searchAriaLabel?: string
  /** 搜尋無結果訊息(filtered menu empty)。**僅**用於 SelectMenu `emptyText`(菜單空狀態,
   *  2026-07-04 Q4 接線完成),不轉 trigger placeholder(2026-05-12 Issue 4 semantic fix)。 */
  emptyText?: string
  /** 多選 footer 全選按鈕文字 —— 還沒全選時。轉發 Combobox → SelectMenu(SSOT 住 SelectMenu);default「全選」 */
  selectAllLabel?: string
  /** 多選 footer 全選按鈕文字 —— 已全選時,點下去取消(停用而已選的留著);default「取消全選」 */
  deselectAllLabel?: string
  /** 「這個值」在讀取 / 驗證 / 儲存(Field 家族 `loading` SSOT,field-controls.spec.md「Loading state」;2026-09-09 user 拍板
   *  收窄語意):機械轉發 wrapped Select / Combobox —— 觸發點右側、箭頭左邊的轉圈 + `aria-busy`。**不是**名錄載入;名錄載入用
   *  `optionsLoading`。 */
  loading?: boolean
  /** 人員名錄載入中(2026-09-08 補轉發、2026-09-09 改名自 `loading`):轉發 Select / Combobox `optionsLoading` —— 指示只在選單內
   *  (沒有可顯示人員時一列「載入選項中」訊息列);本機過濾已載入的人員保留,遠端搜尋抓資料中舊結果不顯示。 */
  optionsLoading?: boolean
  /** 選項清單抓失敗(轉給 SelectMenu):清單裡一列「選項載入失敗，請重試」,欄位本身不變紅(`select-menu-load-error.spec.md`)。 */
  optionsError?: SelectProps['optionsError']
  /** 遠端搜尋名錄時傳 `false`:不在本機二次過濾(轉發 Select / Combobox)。傳函式 = 由產品決定哪些人留下,收到的是 `people` 裡那一位(例:比員工編號)。 */
  filterOption?: SelectMenuFilterOption<PersonValue>
  /** 搜尋字改變時回呼(遠端搜尋名錄用;轉發 Select / Combobox)。 */
  onSearchChange?: (value: string) => void
  /** 遠端搜尋名錄、關鍵字空時顯示的建議人員(部分名單:最近指派 / 同團隊 / 伺服器先給幾筆);DS 自動包成有標題的群組
   *  (`suggestionsLabel`,預設「建議」),讓使用者知道名錄不只這幾位。轉發 Select / Combobox → SelectMenu(SSOT
   *  `select-menu.spec.md`「Suggestions」)。只在 `filterOption={false}` 生效。 */
  suggestions?: PersonValue[]
  /** 建議群組標題(預設「建議」;轉發) */
  suggestionsLabel?: string
  /** 遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列(預設「輸入關鍵字搜尋」;轉發) */
  searchHintText?: string
  className?: string
  disabled?: boolean
  /** Initial open state(uncontrolled)*/
  defaultOpen?: boolean
  /** open state 變更 callback */
  onOpenChange?: (open: boolean) => void
  /**
   * Multi mode 顯示樣式(default 'stack')。Single mode 此 prop 忽略。
   * - 'stack' — Avatar 疊合 + `+N`(空間省、不可 wrap;default)
   * - 'pill'  — 每人 Tag pill(可 wrap)
   */
  multiDisplay?: 'stack' | 'pill'
  /**
   * `multiDisplay='pill'` 模式下是否顯示 avatar prefix(default true)。
   * 設 false → 純文字 pill,進一步節省空間。對齊 Tag 元件 `avatar` prop SSOT。
   */
  pillShowAvatar?: boolean
  /** Pill 模式下是否允許 wrap(default true)— 對齊 Combobox `wrap` prop */
  pillWrap?: boolean
  /**
   * 搜尋型態(2026-05-12 規則 3 ship,3-mode SSOT 對齊 A1-A5 spec):
   * - `'menu'`(預設,與 Combobox 的預設一致)— 浮層內搜尋(panel-top search)
   * - `'trigger'`(multi 模式 opt-in)— inline 搜尋(浮層開時 name 拿掉,avatar 後接 input cursor,
   *   類 Combobox inline-trigger idiom)
   * Single mode 永遠 inline-trigger(wrap Select searchable 直接走 inline),此 prop multi 才有意義。
   */
  searchIn?: 'menu' | 'trigger'
  /**
   * 選單清單的高度上限(單選轉給 Select、多選轉給 Combobox,最後到 CommandList;2026-11-24 總帳 C9):實際上限 = min(可用高, 此值),
   * 傳再大也不超出可用高;不傳 = 半列原則的預設上限(`../Command/command.spec.md`「清單捲動上限(半列原則)」)。數字 = px,字串照原樣。
   */
  maxHeight?: number | string
  /** 選單浮層的最小寬度(px;單選轉給 Select、多選轉給 Combobox,最後到 SelectMenu `minWidth`,2026-11-26 產品 canary 回報 C1):
   *  **只能把下限往上拉** —— 有效下限 = max(觸發欄位寬, 15rem, minWidth)(`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」;
   *  規則住 `ds-canonical/references/props-naming.md`「尺寸參數」第 8 條)。 */
  minWidth?: number
  /** 表單欄位名稱(2026-11-26 產品 canary 回報 C25):`useFormValidation` 規則 8 以 DOM `name` 定位、聚焦第一個錯誤欄位。
   *  只轉給編輯中的 Select(單選)/ Combobox(多選),由它們掛到可聚焦的觸發欄位;檢視 / 唯讀不掛(沒有可聚焦的欄位)。
   *  `{...form.getInputProps('owner')}` 帶的 value / onChange / onBlur / onKeyDown / data-* 照常經其餘屬性轉下去
   *  (`../Field/form-validation.spec.md`「v1 邊界」(a))。之前型別沿用 div 屬性、沒有 `name`,只能靠展開語法帶進來。 */
  name?: string
  /**
   * 一鍵清空(2026-08-05):X 在 ChevronDown 左,family SSOT → field-controls.spec.md「下拉箭頭」段。
   * 機械轉發 wrapped Select(single)/ Combobox(multi)的 `clearable` — X 渲染與清空行為 SSOT 在基座(Select「清除選取」/ Combobox
   * 「清除全部」,都是 Field 共用的那一顆 `../Field/field-clear-button.tsx` FieldClearButton),本 wrapper 不另 render。何時開的判準繼承 select.spec.md
   * 「Clearable」:「無選擇是有效狀態」(選填欄位 / 可清 filter)才開;必填欄位不開。
   */
  clearable?: boolean
  /**
   * View 態是否渲 ChevronDown + Field naked wrapper(D-path opt-in,2026-05-08)
   * — DataTable cell view↔edit 像素級對齊用。預設 false(檢視態只畫值:裸 PersonDisplay;理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,
   *   見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * 設 true 時 view 走 fieldWrapperStyles(naked variant)+ ItemSuffix ChevronDown,
   * 與 edit (Select / Combobox wrapped) 同 DOM 結構,消除 Layer-B padding mismatch。
   */
  showDisplayEndIcon?: boolean
  /** a11y label */
  'aria-label'?: string
}

const PeoplePicker = React.forwardRef<HTMLDivElement, PeoplePickerProps>(function PeoplePicker({
  mode: modeProp,
  variant: variantProp,
  width,
  size: sizeProp,
  value,
  onChange,
  people = [],
  placeholder: placeholderProp,
  searchPlaceholder: searchPlaceholderProp,
  searchAriaLabel: searchAriaLabelProp,
  emptyText: emptyTextProp,
  selectAllLabel,
  deselectAllLabel,
  loading = false,
  optionsLoading = false,
  optionsError,
  filterOption = true,
  onSearchChange,
  suggestions,
  suggestionsLabel,
  searchHintText,
  className,
  disabled: disabledProp,
  defaultOpen = false,
  onOpenChange,
  multiDisplay = 'stack',
  pillShowAvatar = true,
  pillWrap = true,
  searchIn = 'menu',
  maxHeight,
  minWidth,
  name,
  clearable = false,
  showDisplayEndIcon = false,
  'aria-label': ariaLabel,
  ...rest
}, ref) {
  // DS 預設字:prop → I18nProvider `people-picker.<prop 名>` → 預設(lib/i18n/README.md「Fallback chain」)。
  // 只換字的來源,placeholder 何時顯示不變 —— people-picker.spec.md §E(Avatar-presence → placeholder)與「搜尋」段(searchPlaceholder / searchAriaLabel / emptyText 三者不互相代用)
  const { t } = useI18n()
  const placeholder = placeholderProp ?? t('people-picker', 'placeholder', '請選擇人員') // i18n-allow: DS default(2026-05-12 Stream C Issue 4)
  const searchPlaceholder = searchPlaceholderProp ?? t('people-picker', 'searchPlaceholder', '搜尋人員…') // i18n-allow: DS default
  const searchAriaLabel = searchAriaLabelProp ?? t('people-picker', 'searchAriaLabel', '搜尋人員') // i18n-allow: DS default
  const emptyText = emptyTextProp ?? t('people-picker', 'emptyText', '沒有人員') // i18n-allow: DS default(2026-09-08 一句到底,對應 No options)— only for SelectMenu noResultsText
  const surface = useFieldSurface()
  const emptyDisplay = useFieldEmptyDisplay()
  const size = useResolvedFieldSize(sizeProp)  // B 組 cascade fix
  const disabled = useResolvedFieldDisabled(disabledProp)
  // 2026-06-08 SSOT:mode/disabled/variant 統一經 helper;修 <Field disabled> 漏 cascade(原只讀 fieldCtx.mode)
  const resolvedMode: FieldMode = useResolvedFieldMode({ mode: modeProp, disabled })
  // 唯讀 / 停用自己畫外框,跟其他控件走同一支領 id(field.spec.md「一個 Field 放一組控件」);編輯中由內層 Select / Combobox 領、檢視不掛 id
  const { id: controlId, labelledBy } = useFieldControlIdentity({ id: rest.id, ariaLabel, ariaLabelledBy: rest['aria-labelledby'] }, resolvedMode === 'readonly' || resolvedMode === 'disabled')
  const fieldCtx = useFieldContext()
  const resolvedVariant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
  const isMulti = Array.isArray(value)
  const isEmpty = !value || (isMulti && value.length === 0)
  // 觸控多選跟桌機一樣(2026-12-20 user 回答協調者選項題「乙:改成跟桌機一樣，用頭像疊在一起顯示。缺點是在手機上比較容易誤刪。」
  // 原話「改成跟桌機一樣」,取代 2026-08-05 的「觸控多選在 form surface 自動換成 pill」):不看裝置,照 consumer 給的 multiDisplay。
  // 移除 × 照桌機是滑過才出現,觸控上點一下就是滑過(BL-006,styles/base.css 的 hover 變體);× 平時透明、手指直接點到時
  // 現身與移除同時發生 = user 選的時候已知的代價。規格 people-picker.spec.md「觸控裝置」。
  // 已選值回查名錄 = people + suggestions(2026-09-09:從建議群組選的人不在 people 裡;hook 必在 early return 前)
  const personKey = (p: PersonValue) => (typeof p === 'string' ? p : p.name)
  const findKnownPerson = useKnownOptions([people, suggestions], personKey)
  const findKnownById = useKnownOptions([people, suggestions], (p) => resolvePerson(p).id ?? '') // 同名的人各記各的
  const submitsReadonly = resolvedMode === 'readonly' && !disabled && !isMulti && !!name
  const directory = React.useMemo(() => {
    // 檢視 / 唯讀直接畫值,不用對照名單;唯讀的單選要隨表單送值時照編輯態對(名單有同名的人時送的是編號)
    if (resolvedMode !== 'edit' && !submitsReadonly) return indexPeople([])
    const base = suggestions?.length ? [...people, ...suggestions] : people
    // 已選但不在名錄裡的人(遠端搜尋關閉後結果被清掉):從「看過的人」補回,名字不同時照值(`mergeSamePerson`);先比編號、沒有才比名字,記得的是另一位時只用值自己帶的
    const selected = Array.isArray(value) ? value : value ? [value] : []
    const missing = selected
      .filter((v) => !base.some((p) => isSamePerson(p, v)))
      .map((v) => {
        const known = findKnownById(resolvePerson(v).id || null) ?? findKnownPerson(personKey(v))
        return known && isSamePerson(known, v) ? mergeSamePerson(v, known) : v
      })
    return indexPeople(base, missing, selected)
  }, [resolvedMode, submitsReadonly, people, suggestions, value, findKnownPerson, findKnownById])
  const toOption = (p: PersonValue) => personToSelectOption(p, directory.keyOf(p))
  const optionFilter: SelectMenuFilterOption = typeof filterOption === 'function' ? (opt, search) => filterOption(directory.listedOf(opt.value), search) : filterOption

  // 2026-07-05 D3 P0 修:以下派生 + 4 hooks 原宣告在 view/readonly/single/pill 四個 early return
  // 之後 — 同一 mounted instance 的 resolvedMode 於 edit↔view/disabled 切換(<Field mode>/<Field
  // disabled> cascade 正是 runtime 翻轉機制)時 hook 數 7→11 變動 → React #310 crash(與 Combobox
  // beta.76 / LinkInput 2026-07-04 同家族)。全部 hoist 到任何 early return 之前(對齊 select.tsx
  // 「所有 hooks 必在 early return 前 call」canonical);effect 加 mode/stack guard,邏輯不變。
  const selectedKeys: string[] = !value
    ? []
    : Array.isArray(value)
      ? value.map(directory.keyOfValue)
      : [directory.keyOfValue(value)]

  // SSOT visible count compute via formula primitive + ResizeObserver(multi stack mode 專用)
  const stackContainerRef = React.useRef<HTMLDivElement | null>(null)
  const [stackVisibleCount, setStackVisibleCount] = React.useState<number | undefined>(undefined)
  const stackId = React.useId(), stackCount = selectedKeys.length
  // 編輯中兩個人以上才收頭像(檢視、唯讀由 MultiPersonDisplay 收);0 或 1 個人只管外框多寬,檢視沒有外框的不必
  const stacks = isMulti && multiDisplay === 'stack' && (stackCount > 1 ? resolvedMode === 'edit' : resolvedMode !== 'view' || showDisplayEndIcon)
  /** 頭像那一格,與怎麼算它放得下幾顆。0 或 1 個人:不收頭像,寬照樣跟同排的一起分 */
  const stackOf = React.useCallback((root: HTMLElement): Stack | undefined => {
    if (stackCount <= 1) return soleStack(root)
    // 2026-05-15 ROOT CAUSE FIX(user 指出之前說的問題都還是存在):
    // stackContainerRef 透過 mergedStackRef 接 Combobox forwarded ref → root **就是** [role=combobox]
    // div 自己。原 `root.querySelector('[role=combobox]')` 不找 self 永遠 null → trigger=null →
    // tagArea=null → available=0 → setStackVisibleCount(0) → 整 stack 全 overflow → fallback 到
    // Combobox DOM-based useOverflowCount(非 deterministic 那個算法)。修:用 root 自己當 trigger,
    // 從 root 內找 tagArea(flex-1 min-w-0 div)。
    // **元素只查一次**(2026-09-11;CPU 剖析:這個 calc 在一次 6,000px/s 手勢裡自身時間 139ms,
    // 是 DataTable 每列成本的第三大項)。兩個 `[class*=…]` 屬性子字串選擇器很貴,而它們找的是
    // 同一棵子樹裡固定的兩個節點 —— ResizeObserver 每次回呼重查是純浪費。查不到時不快取(第一次
    // 掛載可能還沒渲染出來),下次回呼再查。
    const find = () => root.querySelector<HTMLElement>('div[class*="flex-1"][class*="min-w-0"]')
    let tagArea = find()
    return [tagArea ?? root, () => {
      if (!tagArea?.isConnected) tagArea = find()
      // 可用寬 = 頭像堆疊被分配到的寬,不隨畫了幾顆變(與檢視態 person-display.tsx 同一支 `measureStackAvailablePx`)——
      // 修前量這一格自己的 clientWidth:依內容寬(`width="hug"`)時這一格跟著內容縮,少畫一顆 → 變窄 → 再少一顆,
      // 2 人只剩「+2」、6 人只畫 4 顆(r-F3 缺陷 K;field-controls.spec.md「寬度軸」的「定義」依內容寬 = 值的寬 + 各元素寬)。
      // 這一格的內容寬扣掉它自己的 padding(單行 Tag 列帶焦點框留位內距,combobox.tsx `tagRowFocusRoomClass`)。
      // 欄位內搜尋框(`searchIn='trigger'`)的位先扣掉:頭像不擠到搜尋框身上,打的字看得見(與 Combobox 的 DOM 量測同一支量尺,
      // combobox.tsx `findInlineSearchMirror`;規則 combobox.spec.md「欄位內搜尋框的寬度」)。沒有欄位內搜尋框 → 0,公式不變
      const mirror = findInlineSearchMirror(tagArea)
      // 找不到那一格時退回 root 自己,免得量到寬 0、全部收進「+N」
      const [slotW, write] = tagArea ? measureStackAvailablePx(tagArea, stackCount, AVATAR_STACK_AVATAR_PX[size], mirror) : [root.clientWidth]
      if (slotW <= 0) return write
      const visible = getAvatarStackVisibleCount({
        availablePx: slotW - (mirror ? layoutBorderBox(mirror).width : 0),
        total: stackCount,
        avatarPx: AVATAR_STACK_AVATAR_PX[size],
      })
      return () => {
        write?.()
        // 當場收:等重畫之後各自收,一次改很多個的寬時,每一個都逼瀏覽器重排一次
        const list = tagArea?.querySelector<HTMLElement>('[data-overflow-list]')
        if (list) showTags(list, visible, stackCount)
        setStackVisibleCount(visible)
      }
    }]
  }, [stackCount, size])
  // 多了轉圈或清除鈕要自己重算(相依清單的 `loading`、`clearable`):很窄時頭像那一格只剩內距,寬不變,觀察收不到
  // 外框、頭像那一格、同排的東西都看(`watchStackRoom`);欄位內搜尋框的量尺打字變寬也重算(外框尺寸不變,只觀察外框收不到)
  // 掛上時在 insertion effect 登記,第一個跑到的 layout effect 替大家一起算(avatar-stack-overflow.ts `joinStack`)
  const redo = `${resolvedMode} ${searchIn} ${width} ${loading} ${clearable}`
  React.useInsertionEffect(() => (stacks ? joinStack(stackId, stackOf) : undefined), [stackId, stacks, stackOf, redo])
  React.useLayoutEffect(() => {
    const root = stackContainerRef.current, stack = stacks && root && stackOf(root)
    if (!stacks || stackCount <= 1) setStackVisibleCount(undefined)
    if (!stack) return
    const [slot, read] = stack
    return watchStackRoom(slot, read, findInlineSearchMirror(root), root)
  }, [stacks, stackCount, stackOf, redo])
  // Merge ref:forward to parent + capture for ResizeObserver
  const mergedStackRef = useComposedRefs<HTMLDivElement>(stackContainerRef, useRowFloor(ref))

  // 頭像堆疊填滿寬、固定寬時最窄留一個頭像(0、1 位照 md 的大小);依內容寬的由分寬那一支給,表格格子的寬 = 欄寬,都不留
  const stackAvatarPx = !isMulti || width === 'hug' || surface !== 'form' ? undefined
    : selectedKeys.length > 1 ? AVATAR_STACK_AVATAR_PX[size] : multiDisplay === 'stack' ? AVATAR_STACK_AVATAR_PX.md : undefined
  // ── mode='view' ────────────────────────────────────────────────────────
  // Default(showDisplayEndIcon=false):裸 PersonDisplay / MultiPersonDisplay(理由:檢視態只顯示值,見 prop docblock)。
  // Opt-in(showDisplayEndIcon=true,2026-05-08 D-path):Field naked wrapper + ItemSuffix ChevronDown,
  // 與 edit (Select / Combobox wrapped) 同 DOM 結構消除 cell view↔edit 像素偏移。
  if (resolvedMode === 'view') {
    if (!showDisplayEndIcon) {
      // 2026-07-17 Dim 9 修:裸顯示分支原直接 return PersonDisplay/MultiPersonDisplay/span,
      // 遺失 ref / className / DOM-safe rest props(違 spec「forwardRef + 單一 root」root props 契約,
      // 與 readonly/disabled 分支不對稱)。補穩定 forwarding root:`w-full min-w-0` 保留
      // PersonDisplay 既有 w-full truncate 寬度約束鏈(單人 fill + 多人 stack 左靠不變),
      // 對齊 switch.tsx view 分支(`resolvedMode === 'view'`)轉發先例。
      // 2026-08-20 修 beta.100 迴歸(user 拍板):root 必須是 `flex` 彈性容器,不可為純 block ——
      // block 會把 MultiPersonDisplay 的 inline-flex root 放進文字基線行盒,字型下伸空間(~6.5px)
      // 把頭像串推向行盒頂 → DataTable cell 內視覺偏上 6.4px。flex 容器無行盒語意;
      // 單人(flex root)/空值(span)子項幾何不變(2026-08-20 線上注入實證 7.5/7.5 置中)。
      // 字級:root 套 `fieldDisplayTextClass(size)`(sm/md→text-body、lg→text-body-lg),field-controls.spec.md「(e) View typography
      // canonical」—— 修前這條路沒有任何字級 class,名字與空值符號吃外層字級(Field 裡 = 16px),同一顆控件 showDisplayEndIcon=true
      // 那條(fieldWrapperStyles 的 size 字級)是 14px(2026-11-17 A100;閘 scripts/gates/browser/field-view-font-size-invariant.mjs)。
      // 表格格子本來就帶同一個 class(data-table.tsx 格子的 fieldDisplayTextClass),格內字級不變。
      return (
        <div ref={ref} className={cn('flex w-full min-w-0', fieldDisplayTextClass(size), className)} aria-label={ariaLabel} {...rest}>
          {isEmpty
            ? <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
            : isMulti
              ? <MultiPersonDisplay value={value as PersonValue[]} size={size} measured />
              : <PersonDisplay value={value as PersonValue} size={size} />}
        </div>
      )
    }
    // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
    return (
      <div
        // 2026-07-17 Dim 9 修:D-path view root 補 ref / aria-label / {...rest} 轉發(原只套 className,
        // 遺失 root props;對齊 readonly/disabled 分支與 spec root props 契約)。
        ref={mergedStackRef}
        data-stack-id={stacks ? stackId : undefined}
        className={cn(fieldWrapperStyles({ mode: 'view', variant: resolvedVariant, width: fieldWidthVariant(width), size }), className)}
        data-field-mode="view"
        aria-label={ariaLabel}
        {...rest}
        style={stackAvatarPx !== undefined ? fieldWidthStyle(width, rest.style, 1, stackAvatarPx - 13 /* 檢視:沒有框與左內距 */)
          : fieldWidthStyle(width, rest.style, isMulti && selectedKeys[0] ? undefined : Number(selectedKeys.length > 0) + 0.5 /* 同上,右內距、間隔與箭頭 */)}
      >
        <span className={cn('flex-1 min-w-0 inline-flex items-center', nakedCellRowModeAlign)}>
          {isEmpty
            ? <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
            : isMulti
              ? <MultiPersonDisplay key={String(width)} value={value as PersonValue[]} size={size} measured />
              : <PersonDisplay value={value as PersonValue} size={size} />}
        </span>
        <ItemSuffix className="pointer-events-none">
          <ChevronDown size={iconSize} className="shrink-0 text-fg-muted" aria-hidden />
        </ItemSuffix>
      </div>
    )
  }

  // ── readonly / disabled — Field wrapper chrome,Avatar 視覺保留 ───────────
  if (resolvedMode !== 'edit') {
    const hasEndIcon = resolvedVariant === 'naked' ? showDisplayEndIcon : resolvedMode === 'disabled'
    // 有名字的群組才接說明與錯誤;必填這個角色不准用,靠標籤的 `*`
    const groupAria = ariaLabel || labelledBy ? { 'aria-describedby': fieldCtx?.descriptionId, 'aria-invalid': fieldCtx?.invalid || undefined, 'aria-errormessage': fieldCtx?.invalid ? fieldCtx.errorId : undefined } : undefined
    return (
      <div
        ref={mergedStackRef}
        data-stack-id={stacks ? stackId : undefined}
        id={controlId}
        className={cn(fieldWrapperStyles({ mode: resolvedMode, variant: resolvedVariant, width: fieldWidthVariant(width), size }), className)}
        data-field-mode={resolvedMode}
        aria-disabled={resolvedMode === 'disabled' ? true : undefined}
        // 外框自己不收焦點、裡面是頭像與人名:有名字時是帶名字的群組(同 RadioGroup 唯讀灰框),讀屏念「負責人 群組 王小明」。
        // 沒有角色的 div 掛名字,瀏覽器會忽略;沒有名字(例:表格格子)就不多一個沒名字的群組
        role={ariaLabel || labelledBy ? 'group' : undefined}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        {...groupAria}
        {...rest}
        style={fieldWidthStyle(width, rest.style, stackAvatarPx !== undefined ? Number(hasEndIcon) : isMulti && selectedKeys[0] ? undefined : Number(selectedKeys.length > 0) + Number(resolvedMode === 'disabled'), stackAvatarPx)}
      >
        <span className={cn('flex-1 min-w-0 inline-flex items-center', nakedCellRowModeAlign, resolvedMode === 'disabled' && 'text-fg-disabled')}>
          {/* 2026-07-14 deep-audit 修:disabled 傳入 → 抑制 Avatar ProfileCard hoverCard + avatar dim
              (spec「disabled:灰化整個 field,不可互動」原被 hoverCard falsify);readonly 保留 hoverCard(純展示仍可查閱) */}
          {isEmpty
            ? <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
            : isMulti
              ? <MultiPersonDisplay key={String(width)} value={value as PersonValue[]} size={size} measured disabled={resolvedMode === 'disabled'} />
              : <PersonDisplay value={value as PersonValue} size={size} disabled={resolvedMode === 'disabled'} />}
        </span>
        {/* 只有單選可以改時送得出值(背後是 Select);多選的 `name` 只用來定位錯誤欄位 */}
        {!isMulti && <ReadonlyFormValue mode={resolvedMode} disabled={disabled} name={name} value={selectedKeys[0] ?? ''} />}
        {/* 2026-06-26 類型身份 indicator:edit 顯示 / readonly 不顯示 / disabled 保留(fg-disabled,對齊原生 <select disabled>);naked cell 依 showDisplayEndIcon */}
        {hasEndIcon && (
          <ItemSuffix className="pointer-events-none">
            <ChevronDown size={ICON_SIZE[size as 'sm' | 'md' | 'lg']} className={cn('shrink-0', resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted')} aria-hidden />
          </ItemSuffix>
        )}
      </div>
    )
  }

  // ── edit mode ─────────────────────────────────────────────────────────────
  // (selectedKeys 派生已 hoist 至檔上方 hooks 區,見 D3 P0 修註解)

  // ── single mode → wraps Select ────────────────────────────────────────────
  if (!isMulti) {
    // clearable X 清空時 Select emit onChange('') — 空字串必映射為空陣列,
    // 不可進 `directory.personOf`(fallback 會回 '' 字串 = 假人員)。清除後回 placeholder 態(select.spec.md「Clearable」)。
    const handleSingleChange = (key: string) => onChange?.(key ? [directory.listedOf(key)] : [])
    return (
      <Select
        ref={ref as React.Ref<HTMLDivElement>}
        // 2026-07-14 deep-audit fix:width 補 forward(原漏傳 → single edit path 忽略公開 width prop;
        // multi pill / stack 皆有傳,對齊 M30 wrapper forward 全 primitive surface)
        width={width}
        size={size}
        variant={resolvedVariant}
        options={people.map(toOption)}
        selectedOptions={directory.selectedOptions}
        value={selectedKeys[0] ?? null}
        onChange={handleSingleChange}
        searchable
        clearable={clearable}
        placeholder={placeholder}
        // 2026-05-12 Issue 4:placeholder = trigger empty。2026-07-04 Q4:emptyText 走 Select →
        // SelectMenu 接線(search-empty 語意,與 trigger-empty 分離)。
        emptyText={emptyText}
        maxHeight={maxHeight}
        minWidth={minWidth}
        name={name}
        // `selectAllLabel` / `deselectAllLabel` 不傳:那是多選 footer「全選」鈕的字,單選沒有這顆鈕、Select 也不收這兩個 prop ——
        // 2026-11-13 前照傳,落進 Select 的 rest 被展開到觸發欄位的 div 上,React 各報一則「不認得的 prop」(下方 `rest as any` 讓型別檢查看不到)
        loading={loading}
        optionsLoading={optionsLoading}
        optionsError={optionsError}
        filterOption={optionFilter}
        onSearchChange={onSearchChange}
        suggestions={suggestions?.map(toOption)}
        suggestionsLabel={suggestionsLabel}
        searchHintText={searchHintText}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        className={className}
        aria-label={ariaLabel}
        selectedItemRenderer={(opt) => <PersonDisplay value={directory.personOf(opt.value)} size={size} />}
        // **codex P2 forward**:Select 的 DOM 屬性走 allowlist(`Pick<SelectHTMLAttributes>`,
        // 2026-07-14 API 策展 D,見 select.tsx SelectProps docblock),event handler element
        // 型別跟 PeoplePicker `HTMLAttributes<HTMLDivElement>` 不一致(`onCopy` / `onChange` 等)。
        // Runtime spread 等效 — DOM 收到 attrs 不挑剔(非 allowlist attrs 落 CustomSelect rest,
        // 續 spread 到 trigger div,runtime 行為不變)。
        // any-allow: rest 含 `onChange: FormEventHandler` 跟 Select onChange signature 衝突 — DOM runtime spread 安全(per codex P2 forward)
        {...(rest as any)}
      />
    )
  }

  // ── multi 'pill' → wraps Combobox ────
  if (multiDisplay === 'pill') {
    const handleMultiChange = (next: string[]) => {
      onChange?.(next.map(directory.personOf))
    }
    return (
      <Combobox
        loading={loading}
        optionsLoading={optionsLoading}
        optionsError={optionsError}
        filterOption={optionFilter}
        onSearchChange={onSearchChange}
        suggestions={suggestions?.map(toOption)}
        suggestionsLabel={suggestionsLabel}
        searchHintText={searchHintText}
        width={width}
        ref={ref as React.Ref<HTMLDivElement>}
        size={size}
        variant={resolvedVariant}
        options={people.map(toOption)}
        selectedOptions={directory.selectedOptions}
        value={selectedKeys}
        onChange={handleMultiChange}
        searchable
        // 2026-07-14 deep-audit fix:searchIn 補 forward(原漏傳 → pill 模式永遠 Combobox default 'menu',
        // documented multi opt-in `searchIn='trigger'` silently 無效;stack branch 已傳,對齊 M30 forward 全 surface)
        searchIn={searchIn}
        clearable={clearable}
        searchPlaceholder={searchPlaceholder}
        searchAriaLabel={searchAriaLabel}
        // 2026-05-12 Stream C Issue 4(codex Q3):placeholder = trigger empty hint('請選擇人員')
        // — semantic clean separation。2026-07-04 Q4 拍板:emptyPlaceholder forward 移除,
        // emptyText 改傳 Combobox → SelectMenu emptyText(search-empty 真住所,菜單空狀態)。
        placeholder={placeholder}
        emptyText={emptyText}
        maxHeight={maxHeight}
        minWidth={minWidth}
        name={name}
        wrap={pillWrap}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        className={className}
        aria-label={ariaLabel}
        // codex P2 forward(see Select branch comment for type-cast rationale)
        // any-allow: rest 含 `onChange: FormEventHandler` 跟 Combobox onChange signature 衝突 — DOM runtime spread 安全(per codex P2 forward)
        {...(rest as any)}
        // **Tag SSOT canonical**:用 `avatar` prop(不塞 children),Tag 內部統一
        // wrap 進 16×16 圓形 mask container(per Tag tsx line 175)。
        tagRenderer={(item, onRemove) => {
          const p = resolvePerson(directory.personOf(item.value))
          return (
            <Tag
              key={item.value}
              size={size}
              color="neutral"
              // 2026-05-18 7B' fix(per user 拍板「執行」+ Codex Round 3 共識,paired with Combobox L286):
              // 拿掉 `unbounded` 對齊 Tag canonical 「max-w-40」 cap + 內建 ellipsis。PeoplePicker pill 走
              // Combobox tagRenderer slot,SSOT = Tag primitive 視覺(per codex Round 3 verdict)。
              // 人名 99% < 25 chars 不觸發 cap;極端長名(複數姓 + middle name)觸發 ellipsis 是合理 UX。
              avatar={pillShowAvatar
                ? <Avatar src={p.avatarUrl} alt={p.name} size={16} hoverCard={buildPersonProfileCard(p)} />
                : undefined}
              onRemove={onRemove}
            >
              {p.name}
            </Tag>
          )
        }}
      />
    )
  }

  // ── multi 'stack' (default) → wraps Combobox 跟 pill mode 同 SSOT,差別在 tagRenderer 視覺。
  //
  // **2026-05-15 Bug 3 fix(Claude+Codex Step 5 比稿 consensus)**:visible count 走 shared
  // `avatar-stack-overflow` primitive deterministic formula(取代 Combobox DOM offsetWidth-based
  // useOverflowCount + 60px fallback 不 deterministic;60px 頂替 2026-10-13 已拆,useOverflowCount 改住 ../OverflowIndicator/overflow-tag-list.tsx),pass override 給 Combobox bypass internal
  // measurement。`MultiPersonDisplay`(view path)同 primitive,view + edit 結果一致。
  // 對齊 user 要求的 SSOT:同 cell width 同 overflow 判斷 + codex Q3 consensus shared primitive。
  const handleMultiChange = (next: string[]) => {
    onChange?.(next.map(directory.personOf))
  }
  // ── edit mode ─────────────────────────────────────────────────────────────
  // (selectedKeys 派生已 hoist 至檔上方 hooks 區,見 D3 P0 修註解)
  // 多人只選 1 位 = 頭像 + 名字(spec.md §C);欄位內搜尋框開著時名字讓位。「這一格是頭像 + 名字」只判一次,
  // 下方 tagRenderer(畫不畫名字)與 Combobox `yieldedTagText`(讓位後留下名字的寬)用同一個判斷式 —— 兩件事不會各說各話
  const soleName = selectedKeys.length === 1 ? resolvePerson(directory.personOf(selectedKeys[0])).name : undefined

  return (
    <Combobox
      loading={loading}
      optionsLoading={optionsLoading}
      optionsError={optionsError}
      filterOption={optionFilter}
      onSearchChange={onSearchChange}
      suggestions={suggestions?.map(toOption)}
      suggestionsLabel={suggestionsLabel}
      searchHintText={searchHintText}
      width={width}
      {...({ __stackAvatarPx: stackAvatarPx } as object) /* 內部通道,不進公開型別 */}
      ref={mergedStackRef}
      data-stack-id={stackId}
      size={size}
      variant={resolvedVariant}
      options={people.map(toOption)}
      selectedOptions={directory.selectedOptions}
      value={selectedKeys}
      onChange={handleMultiChange}
      searchable
      searchIn={searchIn}
      clearable={clearable}
      searchPlaceholder={searchPlaceholder}
      searchAriaLabel={searchAriaLabel}
      // 2026-05-12 Stream C Issue 4(codex Q3):placeholder = trigger empty('請選擇人員');emptyText = search-empty(轉給 Combobox → SelectMenu)
      placeholder={placeholder}
      emptyText={emptyText}
      maxHeight={maxHeight}
      minWidth={minWidth}
      name={name}
      wrap={false}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      // 2026-05-13 (a) fix(user 拍 Path a + Layer A density-drift root-cause):
      // 撤掉 `tagAreaPaddingLeftPx={8}` magic — Combobox 的 tag 內距是 size-dependent calc 公式
      //(SSOT `fieldTagInsetX`:`(field-height − 2px − tag-height) / 2` = sm 3 / md 3 / lg 5px,2026-09-15 起含邊框),
      // 不是固定值 → 4+8=12 這種加法不成立。
      // (a) fix:form context + 有 tag → 改 inject `!px-[var(--field-px)]`(固定 12px)直接 override `tagPadding[size]`,
      // 達成固定 12px inset。
      // - form + 有 tag → `!px-[var(--field-px)]`(12px 固定 inset)+ tagAreaPaddingLeftPx undefined → field.padL=12 ✓
      // - table-cell + 有 tag → 不 inject:無框款內距 = --table-cell-px − --field-border-width,頭像在格子左緣往內 --table-cell-px = 表頭字
      //   (2026-11-25;之前內距 --table-cell-px、頭像在 13。people-picker.spec.md §E「Avatar 左 inset」那列;field-controls.spec.md「軸二 variant」)✓
      // - isEmpty → 不 inject,走 Combobox 預設文字 inset(`tagPadding[size]` 公式自然 vertical center)
      className={cn(className, !isEmpty && surface === 'form' && '!px-[var(--field-px)]')}
      aria-label={ariaLabel}
      // 2026-05-15 Bug 1 fix(Claude+Codex Step 5 比稿 consensus,user verbatim「就 A」):per-length 動態
      // wrapper class — length=1 降階單人視覺需要 width constraint chain(`flex-1 min-w-0 overflow-hidden`),
      // length>=2 stack 視覺保留 overlap(`「-ml-0.5」 first:ml-0 relative inline-flex group/avatar`)。對齊
      // spec.md §C row 1(length=1 = avatar+人名+ellipsis)+ §D row 1(length>=2 = stack overlap)。
      // 真根因:Combobox `OverflowTagList` 把所有 tagRenderer 結果包 `shrink-0`,加 `inline-flex` 後
      // wrapper 變 intrinsic content-width → PersonDisplay `w-full` resolves to intrinsic → truncate 無效。
      // 修法:length=1 wrapper 改 `flex-1 min-w-0 overflow-hidden` 提供 width constraint 給 PersonDisplay。
      // SSOT helper `getPeoplePickerTagWrapperClass(count)` 集中,future 改 wrapper 行為改一處。
      // 搜尋框在欄位內時,多人 1 位那一格只拿自己要的寬(不跟搜尋框那一格平分空間;helper 註解)
      tagWrapperClassName={getPeoplePickerTagWrapperClass(selectedKeys.length, searchIn === 'trigger')}
      // 名字讓位之後留下它的寬(搜尋框那一格的量尺;依內容寬的欄位打開前後欄寬不變 —— spec.md §C open + inline-search 列,2026-10-07 待辦總帳 K4)
      yieldedTagText={soleName}
      // 2026-05-16 真 root cause fix:overflow chip wrapper 套同 「-ml-0.5」 讓 chip 物理上
      // 跟 avatar 同 slot(等寬同 step,non-overlapping 多 24px 區塊不再 saw)。對齊 user
      // 物理模型 directive(avatars 和 +N 都是同尺寸圓形,空間最多容固定數量圓形)+
      // 相鄰頭像用負 margin 疊放。
      overflowWrapperClassName="-ml-[var(--avatar-stack-overlap)] first:ml-0 relative inline-flex"
      tagAreaGapPx={0}
      tagAreaPaddingLeftPx={undefined}
      // 2026-05-12 Round 7 fix(user 抓 image 2:+N tag 應該圓形不是矩形):
      // Combobox default `overflowShape='tag'`(矩形 chip,文字 Combobox 慣例);PeoplePicker stack
      // mode pass `'circle'`(圓形 avatar-shape,跟 avatar 一樣大)。對齊 MultiPersonDisplay readonly path
      // 既有 OverflowIndicator default 'circle' SSOT。
      overflowShape="circle"
      // 2026-05-15 Bug 3 fix:formula-based visible count override(避免 Combobox DOM measurement +
      // 60px fallback 不 deterministic)。SSOT in `./avatar-stack-overflow.ts`,view + edit 共用。
      // 只有 1 位 = 頭像 + 名字(spec.md §C),讓位的是名字、頭像留著,不照標籤的規則收成「+1」(收了也一樣是一個圓,沒讓出寬)
      visibleCountOverride={selectedKeys.length === 1 ? 1 : stackVisibleCount}
      // 2026-05-14 I4 fix(per codex+Layer A 共識):hidden items 在 `+N` overflow popover 顯
      // Tag with avatar(對齊 view path MultiPersonDisplay popover SSOT,user 抓 display vs edit
      // overflow 視覺不一致)。
      // 移除走 Combobox 給的 onRemove(與欄位上的頭像同一條:焦點接力 → onChange;2026-09-30 前這裡自己呼叫 onChange,
      // 跳過焦點接力,焦點在被移除的 × 上時掉到 body —— 實測)
      renderHiddenTag={(item, onRemove) => {
        const p = resolvePerson(directory.personOf(item.value))
        return (
          <Tag
            key={item.value}
            color="neutral"
            size="sm"
            avatar={
              <Avatar
                src={p.avatarUrl}
                alt={p.name}
                size={16}
                hoverCard={buildPersonProfileCard(p)}
              />
            }
            onRemove={onRemove}
          >
            {p.name}
          </Tag>
        )
      }}
      // any-allow: rest 含 `onChange: FormEventHandler` 跟 Combobox onChange signature 衝突 — DOM runtime spread 安全(per codex P2 forward)
      {...(rest as any)}
      tagRenderer={(item, onRemove, state) => {
        const p = resolvePerson(directory.personOf(item.value))
        // 2026-05-12 Q2 fix(user 拍板:multi 只選 1 人時 trigger = avatar + name,跟 single mode 同):
        // selectedKeys.length === 1 → PersonDisplay(avatar + name)代替 PersonAvatarTag(avatar only)。
        // SSOT 對齊 PeoplePicker single mode line 201 selectedItemRenderer。多選 1 人時視覺等同單選,
        // 只在 length > 1 才走 stack(各 avatar 純 chip)。
        // 欄位內搜尋框開著(state.searchActive)時名字讓位給插入點、頭像留著(spec.md §C open + inline-search 列)——
        // 2026-05-12 這一列就寫了,程式一直沒做,打字時畫成「Alice Chen bo」(2026-10-07 待辦總帳 K4 補上;與「不限」同一條:值裡用文字畫的部分不和關鍵字並排)
        // 降階成單人樣子,互動也跟單人一樣:**不接 Combobox 給的 onRemove**,滑過頭像沒有移除 ×(spec.md §C / §E「互動」列;BL-098)——
        // PersonDisplay 型別上不收 onRemove,傳了 build:lib 就紅。移除這一位:選單取消勾選 / 關鍵字空白時 Backspace / clearable。
        if (soleName !== undefined) {
          return <PersonDisplay key={item.value} value={p} size={size} nameYielded={state.searchActive} />
        }
        return (
          <PersonAvatarTag
            key={item.value}
            person={p}
            size={size}
            onRemove={onRemove}
          />
        )
      }}
    />
  )
})
PeoplePicker.displayName = 'PeoplePicker'

// Story auto-compile metadata
export const peoplePickerMeta = {
  component: 'PeoplePicker',
  family: 4,
  variants: {},
  sizes: {},
  // 'active' 移除 — trigger 走 Field chrome、menu 走 MenuItem,皆無自有按壓視覺(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

export { PeoplePicker }
// 2026-07-10 C14 export 缺口修(R2 同類:定義存在但無 export 面,consumer 想守 PersonValue 鏈
// import 不到 → 被逼手刻)。person-display 表面隨 PeoplePicker subpath + root barrel 一併公開。
export {
  PersonDisplay,
  MultiPersonDisplay,
  PersonAvatarTag,
  buildPersonProfileCard,
  resolvePerson,
  type PersonValue,
  type PersonData,
} from './person-display'
