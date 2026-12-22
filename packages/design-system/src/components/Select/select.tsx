// code-quality-allow: file-size — Select 含 3 子元件(NativeSelect/CustomSelect/ReadonlyDisplay)+ helpers + 4-mode renderer + Field SSOT consumption,split-into-files 會破壞 file-local helper closure
// @renderer-symmetry-allow: 2026-07-08 WM 戰役 A 案回歸修正 — ReadonlyDisplay 現已消費 selectedItemRenderer(view bare-span / D-path / readonly / disabled 四分支),對齊 field-controls.spec.md 共享 contract (a)「view/readonly/disabled/edit 4 mode 共享同一 renderer」。前 note「display→edit unify deferred」已兌現(值內容層);chrome 結構 unify(D-path)仍為 opt-in showDisplayEndIcon。
import * as React from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, Search } from 'lucide-react'
import { CircularProgress } from '@/design-system/components/CircularProgress/circular-progress'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { overlayIndicatorMotion } from '@/design-system/tokens/motion/overlay-motion'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import { readonlyTabStopProps, fieldWrapperStyles, fieldWidthVariant, fieldWidthStyle, bareInputStyles, nakedCellRowModeAlign, nakedCellTagAreaInsetView, nakedCellTagAreaInsetEdit, fieldDisplayTextClass, fieldTagInsetX, type FieldClearFocusOwner } from '@/design-system/components/Field/field-wrapper'
import { FieldClearButton } from '@/design-system/components/Field/field-clear-button'
import { Tag } from '@/design-system/components/Tag/tag'
import { ItemPrefix, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { useFieldContext, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { SelectMenu, forwardKeyToListbox, useActiveDescendant, moveHighlightToFirst, isRemoveLastValueKey, routeTypingToSearch, toSelectMenuOption, type SelectMenuOption } from '@/design-system/components/SelectMenu/select-menu'
import { RemovalStatus, useRemovalAnnouncement } from '@/design-system/components/SelectMenu/select-menu-removal-status'
import { useIsTouchDevice } from '@/design-system/hooks/use-is-touch-device'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useKnownOptions } from '@/design-system/hooks/use-known-options'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { keepFocusOnPointerPress } from '@/design-system/lib/pointer-press'
import { fieldOpenProps } from '@/design-system/lib/composite-field-focus'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { CATEGORICAL_HUES, type CategoricalColor } from '@/design-system/tokens/categorical-color'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

// ── Tag padding per size ────────────────────────────────────────────────────
// Tag 四邊內距的單一來源在 field-wrapper.tsx(`fieldTagInsetX`),Combobox 共用;理由與公式見該處。
const tagPadding = fieldTagInsetX

// ── Display ─────────────────────────────────────────────────────────────────

/**
 * Select 用的 option schema(2026-05-10 Issue 4 + post-prune unify):**explicit extends
 * SelectMenuOption(primitive SSOT)** — 任何 SelectMenuOption 加 field 都自動繼承,不會 drift。
 *
 * Why `extends SelectMenuOption`(per user 要求全盤檢查,避免下次又改壞或偏移):
 *   - **schema SSOT 機械強制**:TypeScript inheritance 跟著 primitive 走,wrapper consumer 永遠
 *     拿得到 primitive 所有 surface field
 *   - **Hook lint**(M30 `check_wrapper_primitive_schema_drift.sh`):grep `interface .*Option`
 *     未 `extends` SelectMenuOption / 同名重複 declare 直接 BLOCK
 *
 * Wrapper-only field(`tagVariant`)— Select 獨有 `display='tag'` 用,SelectMenu primitive 不該知道
 * 此 wrapper-only concern,所以 wrapper 層 extend 加上,不污染 primitive。
 */
export interface SelectOption extends SelectMenuOption {
  /**
   * tag 模式這個選項的 Tag 顏色(只在 `display='tag'` 生效;Wrapper-only)= Tag 的 `color`:`'neutral'` 或 12 個類別色相
   * (`CategoricalColor`,唯一住所 `tokens/categorical-color.ts`)。不傳 → 欄位上是 neutral Tag、選單列是純文字。
   * 2026-11-25 由 `string` 收窄(原本型別收任何字,內部再轉型成五色;認不得的值讓 Tag 沒有底色)。
   */
  tagVariant?: CategoricalColor
}

/** Tag 顏色認得的值:neutral + 12 類別色相(由 SSOT 衍生,不另列)。 */
const TAG_COLORS: ReadonlySet<string> = new Set<CategoricalColor>(['neutral', ...CATEGORICAL_HUES])

/**
 * 選項的 Tag 顏色 —— tag 模式六個渲染點(桌機觸發欄位、唯讀 / 停用、檢視兩條路、手機原生、選單列)唯一的取值處(M17)。
 * 型別已經只收 `CategoricalColor`;執行期再認一次(JS 或 `as` 繞過型別時):認不得的值當沒給 → 欄位上回到 neutral Tag、
 * 選單列純文字,不讓 Tag 拿到不存在的 color 鍵而整顆沒有底色。
 */
function optionTagColor(option: SelectOption | undefined): CategoricalColor | undefined {
  const color = option?.tagVariant
  return color !== undefined && TAG_COLORS.has(color) ? color : undefined
}

/** 分組設定 — 對齊 SelectMenuGroupConfig SSOT */
export interface SelectGroupConfig {
  key: string
  label: string
}

// ── Types ───────────────────────────────────────────────────────────────────

/**
 * 原生 `<select>` 屬性 allowlist(2026-07-14 API 策展 D,user 拍板全部收窄)。
 *
 * 舊契約 `extends Omit<SelectHTMLAttributes, ...>` 型別承諾**全部**原生 select 屬性,但桌機
 * 自訂 combobox(div trigger + hidden input mirror)只有部分真生效 — 其餘 silent no-op /
 * 被元件內部覆寫,「型別承諾 ≠ 實作出口」= footgun。改 `Pick<>` 顯式 allowlist,**只承諾
 * 兩路徑(desktop CustomSelect / mobile NativeSelect)皆有實作出口的屬性**,盤點以 code 為準:
 *
 * - `id` — 桌機 trigger div / mobile `<select>`,皆 `idProp ?? fieldCtx?.id`
 * - `name` / `form` / `required` — 桌機經 hidden input mirror(D2 2026-07-13,見 hiddenInputEl
 *   docblock)/ mobile 原生 `<select>` spread
 * - `disabled` — 兩路徑 `useResolvedFieldDisabled` cascade → mode 分流
 * - `className` / `style` — 兩路徑 field wrapper
 * - `onFocus` / `onBlur` — 桌機 rest spread 到 focusable trigger(tabIndex=0)/ mobile spread
 * - `onKeyDown` — 桌機 consumer handler 先跑再走元件導覽(dim-9)/ mobile 原生
 * - `aria-label` / `aria-describedby` / `aria-errormessage` — 兩路徑顯式接線(fieldCtx fallback)
 * - `autoFocus` / `autoComplete` — **mobile-only**:NativeSelect 原生 `<select>` 生效;桌機
 *   custom combobox 無原生對應 = documented no-op(桌機 autofill 由 hidden input mirror 的
 *   option-match onChange guard 承擔)
 * - `data-*` — 兩路徑 spread passthrough(dim-9 契約;index signature 顯式承諾,見下)
 *
 * 被砍者(原 extends 承諾但從未生效 / 被元件覆寫,不再進型別):`multiple` / `children` /
 * `tabIndex`(桌機恆 0)/ `aria-labelledby`(桌機由 fieldCtx.labelId / aria-label 管理,
 * consumer 值會被覆寫)/ 其餘 generic HTMLAttributes(title / dir / onClick 等)。
 * 需要時先接線(兩路徑等效)再入表,**不回 extends 全開**。
 *
 * 世界級對照:自訂 combobox 皆走 curated 原生屬性子集,無人 extends 全部 SelectHTMLAttributes —
 * Radix Select.Root 顯式列舉 name/disabled/required/form/autoComplete
 * (radix-ui.com/primitives/docs/components/select#root)/ Headless UI Listbox name/form/disabled
 * (headlessui.com/react/listbox#using-with-html-forms)/ React Aria Select name/autoComplete/
 * isDisabled/isRequired(react-spectrum.adobe.com/react-aria/Select.html)。
 */
export interface SelectProps
  extends Pick<
    React.SelectHTMLAttributes<HTMLSelectElement>,
    // ── 兩路徑皆真生效 ──
    | 'id' | 'className' | 'style'
    | 'name' | 'form' | 'required' | 'disabled'
    | 'onFocus' | 'onBlur' | 'onKeyDown'
    | 'aria-label' | 'aria-describedby' | 'aria-errormessage'
    // ── mobile-only(NativeSelect 原生 <select> 生效;桌機 custom combobox documented no-op)──
    | 'autoFocus' | 'autoComplete'
  > {
  /** `data-*` passthrough(桌機 trigger div rest spread / mobile `<select>` spread;dim-9 契約)。 */
  [dataAttribute: `data-${string}`]: unknown
  mode?: FieldMode
  /** Field chrome variant. Default = context.variant ?? 'default'. Per-prop override. */
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ `hug` 依內容收縮:value 寬 + slot 元素寬 + gap +
   *  field 內 padding / 數字 = 固定寬(px,窄容器裡不超出容器);chrome 與互動不變。
   *  SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: FieldWidth
  error?: boolean
  size?: 'sm' | 'md' | 'lg'
  options: SelectOption[]
  /** 分組顯示(對齊 SelectMenu groups SSOT)。option.group 對應 groups[].key */
  groups?: SelectGroupConfig[]
  /** Controlled value(consumer 自管 state)。傳 `value` + `onChange` 表示 controlled mode。 */
  value?: string | null
  /** Uncontrolled 初始值(2026-05-21 D3 audit add per user 決策三照 AI 建議、並要求都做到好)。
   *  不傳 `value` 時 Select 自管 internal state,以 `defaultValue` 為初始值,選變更時 fire `onChange`
   *  callback 通知 consumer(但 state 仍歸 Select)。同 Radix Select
   *  與 React `<input>` 的 `defaultValue` 雙模式。
   *  互斥規則:同時傳 `value` + `defaultValue` 走 controlled(value 勝),`defaultValue` 僅 first-mount 用。 */
  defaultValue?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  clearable?: boolean
  display?: 'plain' | 'tag'
  startIcon?: LucideIcon
  /** 啟用搜尋（desktop 時 field 變 input，打字即篩選） */
  searchable?: boolean
  /**
   * 選單清單的高度上限(桌機;轉給 SelectMenu → CommandList,2026-11-24 總帳 C9):實際上限 = min(可用高, 此值),傳再大也不超出可用高;
   * 不傳 = 半列原則的預設上限(`../Command/command.spec.md`「清單捲動上限(半列原則)」)。數字 = px,字串照原樣。手機走原生 `<select>`,不適用。
   */
  maxHeight?: number | string
  /**
   * 只把看得到的選項放進 DOM(原樣轉給 SelectMenu `virtualScroll`,預設 `false`)。選項上千個、清單開得慢時才開 ——
   * 頁內搜尋(⌘F)找不到沒畫出來的選項;取捨與什麼時候開:`../SelectMenu/select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」。
   */
  virtualScroll?: boolean
  /** 選單浮層的最小寬度(px,桌機;原樣轉給 SelectMenu `minWidth`,2026-11-26 產品 canary 回報 C1):**只能把下限往上拉** ——
   *  有效下限 = max(觸發欄位寬, 15rem, minWidth),傳得比預設小照預設畫(`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」;
   *  規則住 `ds-canonical/references/props-naming.md`「尺寸參數」第 8 條)。手機走原生 `<select>`,不適用。 */
  minWidth?: number
  /** 「這個值」在讀取 / 驗證 / 儲存(Field 家族 `loading` SSOT,`field-controls.spec.md`「Loading state」;2026-09-09 user 拍板
   *  收窄語意,與 Input `loading` 同義):觸發點右側、ChevronDown 左邊放列圖示尺寸的 CircularProgress(順序:
   *  清除 → 轉圈 → 箭頭)+ 觸發點 `aria-busy`;選單照常可開、可選。**不是**選項載入 —— 選項載入用 `optionsLoading`。 */
  loading?: boolean
  /** 選項清單載入中(2026-09-09 user 拍板改名自 `loading`)。Forward 給 SelectMenu SSOT:指示**只在選單內**(沒有可顯示選項時
   *  一列「載入選項中」訊息列 + listbox `aria-busy`),觸發點不轉圈;本機過濾已有選項時保留、遠端搜尋抓資料中舊選項不顯示
   *  (`select-menu.spec.md`「Loading」「遠端搜尋」)。 */
  optionsLoading?: boolean
  /** 遠端搜尋時傳 `false`:不在本機用搜尋字過濾、伺服器回什麼列什麼;抓資料中(`optionsLoading`)舊結果不顯示、關鍵字空時顯示 `suggestions`
   *  (SSOT select-menu.spec.md「遠端搜尋」)。 */
  filterOption?: boolean
  /** 搜尋字改變時回呼(含清空);遠端搜尋搭配 `filterOption={false}` + `optionsLoading`。 */
  onSearchChange?: (value: string) => void
  /** 遠端搜尋、關鍵字空時顯示的建議清單(部分選項;DS 自動包成「建議」群組,讓使用者知道選項不只這幾筆)。只在 `filterOption={false}`
   *  生效;SSOT `select-menu.spec.md`「Suggestions」。 */
  suggestions?: SelectOption[]
  /** 建議群組標題(預設「建議」;forward 給 SelectMenu) */
  suggestionsLabel?: string
  /** 遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列文案(預設「輸入關鍵字搜尋」;forward 給 SelectMenu) */
  searchHintText?: string
  /** Initial open state(uncontrolled)。對齊 Radix Popover defaultOpen canonical;DataTable cell-as-input
   *  click → 1 step open menu,consumer pass `defaultOpen` 達成。
   *  Note:Native Select(mobile)無 popover 概念,此 prop 僅 Custom path 生效。 */
  defaultOpen?: boolean
  /** open state 變更 callback(對齊 Radix Popover onOpenChange canonical)。
   *  DataTable cell-as-input 用:open=false 時 cell 自動 exit edit mode(避免 dismiss 後卡住)。 */
  onOpenChange?: (open: boolean) => void
  /**
   * View mode 顯 picker intrinsic end icon(2026-05-08 D path Phase 1)。
   * 預設 false:`mode="view"` 純展示 bare span(理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * `variant="naked" && mode="view"` 場景(DataTable cell)opt-in 設 true → wrap 進
   * Field naked-view + 渲 ChevronDown ItemSuffix。**只 view mode 生效**;readonly /
   * disabled / edit 已有 Field wrapper + suffix(不受此 prop 影響)。
   * Authority:`data-table.spec.md`「九之二、Cell action primitive 分類」+ `inline-action.spec.md`「Real case 表(所有 DS 用法一覽)」(DataTable body cell internal 列:自動繼承 Field family endAction)。
   * @default false
   */
  showDisplayEndIcon?: boolean
  /**
   * 「已選項目」客製 render(2026-05-07 v15.5;2026-07-08 A 案回歸修正擴及 4 mode)。
   *
   * 設了 → 已選值不走純文字 / Tag 預設 path,改用 consumer 提供的 ReactNode(收 selectedOpt)。
   * **view / readonly / disabled / edit 4 mode 共享同一 renderer**(field-controls.spec.md
   * 共享 contract (a),禁 edit-only)— renderer 輸出屬「值內容」(status icon+text 等語意呈現),
   * view 態照常渲染;A 案撤的是 affordance(chevron/outline),非值內容(field.spec.md「定位」的分層)。
   * Searchable+open 仍走 input(搜尋優先)。Empty value(no selection)仍走 placeholder。
   *
   * 用例:PeoplePicker 用此 slot 把 single 選中的 person render 成 PersonDisplay
   * (avatar + name)而非純文字 label;DataTable status 欄 icon+text。對齊 PeoplePicker = Select wrapper SSOT。
   */
  selectedItemRenderer?: (selectedOpt: SelectOption) => React.ReactNode
  /** 搜尋無結果提示(2026-07-04 Q4 拍板接線 — 原 spec 宣稱可覆寫但 prop 從未轉發)。
   *  Forward 給 SelectMenu primitive SSOT(default 在 SelectMenu 層「沒有符合的選項」);
   *  僅 Custom path(searchable dropdown)生效,Native path 無搜尋空狀態。 */
  emptyText?: string
  /**
   * 可建立新選項(creatable,2026-07-18 決策11 user 拍板 forward 到 Select)。**需搭配 `searchable`**
   * ——搜尋非空且無完全同名既有選項時,dropdown 顯 create row(Plus + `createLabel`)。
   * 邏輯/顯示/互動 SSOT 住在 SelectMenu(Select 的 trigger 搜尋以受控 `search` 驅動 SelectMenu creatable
   * 顯隱)。與 Combobox.creatable 同一底層。非 searchable 時無 create 通道(無輸入處)。 */
  creatable?: boolean
  /** 建立新選項 callback（收使用者輸入的搜尋字串）。 */
  onCreate?: (value: string) => void
  /** create row 的 label 格式，預設 '直接使用「{query}」'（forward SelectMenu SSOT）。 */
  createLabel?: (query: string) => string
}

// ── Icon / size helpers ─────────────────────────────────────────────────────
// 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反)
const getIconSize = (size: string) => ICON_SIZE[size as 'sm' | 'md' | 'lg']

// ── Shared sub-components ───────────────────────────────────────────────────

/**
 * 已選值的前綴 = 選中項的前綴(select.spec.md 圖示對照表「Value icon」「Value 前綴節點」):有 `icon` 畫圖示(套選項的 `iconClassName`,
 * 與選單列同色;停用時 `text-fg-disabled` 勝出 —— M24,同 menu-item.tsx 的 class 順序),沒有 `icon` 才畫 `startContent`(節點自帶顏色;
 * 停用時外層帶 `text-fg-disabled`,給沒自帶顏色的部分繼承,同 ReadonlyDisplay renderer 路徑)。`startIcon` 有傳時呼叫端不畫(startIcon 勝、不疊兩個)。
 * 編輯(桌機 / 手機原生)、檢視(無外框 / D-path)、唯讀 / 停用五條文字路徑唯一的畫法(M17)—— 2026-11-27 前只有兩條編輯路徑畫,
 * 檢視 / 唯讀 / 停用只剩文字(workspace H33;field-controls.spec.md 共享 contract (a)「同一 value identity 不可因 mode 改變而丟失 renderer 資訊」)。
 * tag 模式不畫前綴(欄位上是 Tag、選單列純文字,select-menu.spec.md `suppressPrefixIcon`)。
 */
function SelectedValuePrefix({ icon: Icon, iconClassName, startContent, iconSize, disabled = false }: {
  icon?: LucideIcon
  iconClassName?: string
  startContent?: React.ReactNode
  iconSize: number
  disabled?: boolean
}): React.ReactNode {
  if (Icon) return <ItemPrefix><Icon size={iconSize} className={cn('pointer-events-none', iconClassName, disabled && 'text-fg-disabled')} aria-hidden /></ItemPrefix>
  if (startContent) return <ItemPrefix className={disabled ? 'text-fg-disabled' : undefined}>{startContent}</ItemPrefix>
  return null
}

/**
 * Inline clear button for Select trigger.
 * Native + Custom 兩變體統一消費;× 本身與「焦點交接 → 清」是 Field 家族共用的一份(`../Field/field-clear-button.tsx` FieldClearButton,
 * 2026-11-21 LINK-CLEAR 收成一份),這裡只加 Select 自己的外層(`relative z-10`:畫在原生 / tag 模式那層透明 `<select>` 上面)與 label。
 * 兩變體同一顆;Custom trigger(combobox `<div>`)點 clear 不開關 menu 由觸發欄位自己略過(SelectMenu `handleTriggerClick` 認 FieldClearButton
 * 的 `data-field-clear`;2026-12-04 BL-214 前是在 × 上擋冒泡,擋了別的浮層「點外面關閉」會失效)。
 *
 * 消費的 SSOT:
 * - components/Field/field-clear-button.tsx → FieldClearButton(ItemInlineAction + keepFieldFocusBeforeUnmount)
 */
function SelectClearButton({
  size,
  onClear,
  focusOwner,
}: {
  size: 'sm' | 'md' | 'lg'
  onClear: () => void
  /**
   * 清空後按鈕隨之卸載 —— 焦點在它身上(鍵盤按下 / Chrome 滑鼠按下)時交給誰:Custom = 觸發欄位、Native = 原生 `<select>`
   * (field-wrapper.tsx `keepFieldFocusBeforeUnmount`;2026-09-30 前鍵盤按「清除選取」後焦點落在 body)。
   */
  focusOwner: FieldClearFocusOwner
}) {
  // 清除鈕的讀屏名稱:I18nProvider `select.clear` → 預設「清除選取」
  const { t } = useI18n()
  return (
    <span className="relative z-10">
      <FieldClearButton
        size={size}
        label={t('select', 'clear', '清除選取')}
        onClear={onClear}
        focusOwner={focusOwner}
      />
    </span>
  )
}
SelectClearButton.displayName = 'SelectClearButton'

type CustomSelectTriggerContentProps = {
  searchable: boolean
  open: boolean
  isTextDisplay: boolean
  size: 'sm' | 'md' | 'lg'
  value?: string | null
  selectedLabel: string
  selectedOpt?: SelectOption
  SelectedIcon?: LucideIcon
  /** 選中項的 `startContent`(沒有 icon 時畫在值前綴;與 SelectedIcon 同一條「起始圖示在時不畫」規則) */
  SelectedStartContent?: React.ReactNode
  StartIcon?: LucideIcon
  iconSize: number
  placeholder?: string
  /** 沒傳 placeholder 時的空值字(呼叫端已解析:I18nProvider `select.placeholder` → 預設「選擇…」;本函式不呼叫 hook,見下方註解) */
  defaultPlaceholder: string
  /** 可搜尋、開著、沒傳 placeholder 時搜尋框的提示字(I18nProvider `select.searchPlaceholder` → 預設「搜尋…」) */
  defaultSearchPlaceholder: string
  /** 搜尋框沒有 Field 標籤也沒傳 aria-label 時的讀屏名稱(I18nProvider `select.searchAriaLabel` → 預設「搜尋選項」) */
  defaultSearchAriaLabel: string
  search: string
  setSearch: (v: string) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  ariaLabel?: string
  labelId?: string
  selectedItemRenderer?: (selectedOpt: SelectOption) => React.ReactNode
  /** 截斷 tooltip 量測點(text display 的值 span;tooltip trigger 在外層 combobox host,見 CustomSelect triggerTruncationRef 註解)*/
  truncationRef?: React.Ref<HTMLSpanElement>
}
/**
 * Trigger content for CustomSelect — 三種顯示模式分支(searchable+open / text / tag)
 * 抽出降低 `CustomSelect` forwardRef body 長度;邏輯本質是純展示分流,無 hook / ref。
 */
function CustomSelectTriggerContent(props: CustomSelectTriggerContentProps): React.ReactNode {
  const {
    searchable,
    open,
    isTextDisplay,
    size,
    value,
    selectedLabel,
    selectedOpt,
    SelectedIcon,
    SelectedStartContent,
    StartIcon,
    iconSize,
    placeholder,
    defaultPlaceholder,
    defaultSearchPlaceholder,
    defaultSearchAriaLabel,
    search,
    setSearch,
    inputRef,
    ariaLabel,
    labelId,
    selectedItemRenderer,
    truncationRef,
  } = props
  // Searchable + open: 顯示搜尋 input
  // 2026-05-15 Bug 2 fix(Claude+Codex Step 5 比稿 consensus,user verbatim「就 A」):
  // 撤掉 native `<input placeholder=selectedLabel>` 不可靠 ellipsis renderer(browser-specific
  // placeholder painting,user 抓到 placeholder 直接被截掉、沒有 ellipsis)。改 span overlay:
  // - input native placeholder 限「搜尋…」/「請選擇人員」trigger empty hint(無 selectedLabel)
  // - sibling `<span aria-hidden pointer-events-none absolute inset-0 truncate>` 在 search='' 且
  //   有 selectedLabel 時 overlay 顯該人名(memory aid,truncate-with-ellipsis 可控)
  // 對齊 spec.md §B row 4「open + inline-search + 選 1 人 → input cursor + placeholder = 該人名 + ellipsis」。
  // a11y(2026-07-05 backlog 補接):搜尋 input 是 open 時實際聚焦的元素,accessible name 必接在
  // input 本身(原 codex Q2 guard 註解宣稱「來自 field/label/aria-label」,但接線全在外層 trigger
  // div,焦點所在的 input 無 name)— aria-labelledby 接 FieldLabel labelId、consumer aria-label
  // 優先(對齊 trigger div 同款 guard),兩者皆無時 fallback aria-label「搜尋選項」(對齊
  // combobox.tsx searchAriaLabel canonical default);**不**依賴 placeholder 當 label;overlay
  // span aria-hidden + pointer-events-none。「combobox role 移到 input 本身」屬中期重構另案。
  if (searchable && open) {
    const triggerEmptyPlaceholder = placeholder || defaultSearchPlaceholder
    const showSelectedOverlay = !search && selectedLabel
    // 打開前後欄寬不變(2026-10-13,待辦 K7;field-controls.spec.md「寬度軸」user 定義:「hug 寬 = value 寬 + 其中各元素寬 + 彼此間距 + field 內部 padding」,
    // 同節 K4 規則「hug 欄位打開前後、打的字沒超過那段值之前欄寬不變」):搜尋框所在的一格 = 一格 grid,裡面兩把看不見、高 0、讀屏略過的量尺 ——
    // 關著時那一段值的樣子(值的圖示 / consumer renderer 例如 PeoplePicker 的頭像 + 名字 / Tag / 提示字),與打的字 + 插入點;
    // 這一格的寬 = 兩者取大,輸入框填滿那一格、自己不帶寬(原生 input 的固有寬 —— size=20 約 150–200px —— 就是修前依內容寬的欄位一打開
    // 從 151 撐到 204px 的原因)。與 Combobox 欄位內搜尋框同一招(combobox.tsx 欄位內搜尋框那一格、`yieldedTagText`)。填滿寬的欄位看不出差別。
    // 關著時那一段值 = 關著的那一支本身(同一支函式、同一份 class,寬度逐像素相同);起始圖示在下面另外畫,量尺裡不再算一次
    const closedValue = CustomSelectTriggerContent({ ...props, open: false, StartIcon: undefined, SelectedIcon: StartIcon ? undefined : SelectedIcon, SelectedStartContent: StartIcon ? undefined : SelectedStartContent, truncationRef: undefined })
    // 起始圖示與搜尋框那一格直接當觸發欄位的子項(Fragment)—— 與關著時同一個結構,圖示與那一格之間就是欄位外框的 gap-2(fieldWrapperStyles)。
    // 修前外面多包一層沒有間距的 span:有起始圖示時打開字往左跳 8px、依內容寬的欄位窄 8px,覆蓋的名字還壓在圖示上(K7 同一條:框線、互動、樣式不變)。
    return (
      <>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemPrefix>}
        <span className="relative flex-1 min-w-0 grid grid-cols-[minmax(0,100%)] items-center">
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            // aria-activedescendant / aria-controls 不寫在 JSX:由 useActiveDescendant(inputRef) 直接寫進這顆輸入框(反白 id 與清單 id 的唯一來源
            // 在 Command 根,反白每移一格不重繪整個 Select;規則 select-menu.spec.md「A11y 預設」Focus 段)
            // accessible name:aria-labelledby(Field label)> consumer aria-label > DS default(accname 優先序)
            aria-label={ariaLabel ?? defaultSearchAriaLabel} // DS 預設「搜尋選項」(對齊 combobox.tsx searchAriaLabel canonical)
            aria-labelledby={ariaLabel ? undefined : labelId}
            // 打字會過濾清單(與 Combobox 欄位內搜尋框、浮層內 [cmdk-input] 同宣告);aria-controls 同上,由 useActiveDescendant 寫
            aria-autocomplete="list"
            // Native placeholder 限 trigger empty hint(無 selectedLabel 時);若已 selected,留空交給 overlay span
            placeholder={showSelectedOverlay ? '' : triggerEmptyPlaceholder}
            className={cn(bareInputStyles, 'cursor-text col-start-1 row-start-1 w-0 min-w-full')}
            autoFocus
          />
          {/* 兩把量尺排在輸入框後面:同一格疊放,先後不影響畫面,但欄位(inline-flex)的基線取自這一格的第一個項目 ——
              量尺在前時基線變成高 0 的量尺底緣,行內排版的欄位整個往下掉 2px(2026-10-13 逐像素比對抓到),輸入框在前就與修前同一條基線 */}
          <span aria-hidden className="invisible col-start-1 row-start-1 justify-self-start h-0 overflow-hidden whitespace-nowrap pointer-events-none inline-flex items-center gap-2">{closedValue}</span>
          <span aria-hidden className="invisible col-start-1 row-start-1 justify-self-start h-0 whitespace-pre pointer-events-none">{`${search} `}</span>
          {showSelectedOverlay && (
            // 2026-05-16 Bug B 真 root cause fix(Claude+Codex M31 Step 5 比稿 consensus,user 指出修了很多次還沒好
            // + codex cite W3C CSS Overflow / MDN / Mozilla Bug 972664#c1):
            // 原 `inline-flex items-center truncate` 套同一 span,text 變 anonymous flex item →
            // `text-overflow:ellipsis` 對 anonymous item 不 styleable → ellipsis dots 不可見(text 純 clip)。
            // 對齊 `person-display.tsx:161` 既有 DS canonical:outer flex container + inner truncate 真實 box。
            // DS-wide grep 29 個 truncate 都遵此 pattern,只本處違反 — 修齊。
            // 2026-10-13:疊在搜尋框那一格(不是整段):有起始圖示時名字從輸入處開始,不再壓在圖示上。
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center text-fg-muted"
            >
              <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
            </span>
          )}
        </span>
      </>
    )
  }
  // **selectedItemRenderer slot**(2026-05-07 v15.5):consumer 客製 selected display(e.g.
  // PeoplePicker 接 PersonDisplay)。優先於 isTextDisplay / Tag 預設 path,但 empty value
  // 仍走 placeholder。對齊 PeoplePicker = Select wrapper SSOT。
  if (selectedItemRenderer && value && selectedOpt) {
    return (
      <>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemPrefix>}
        {/* 2026-05-14 item-anatomy SSOT fix(per codex H2 propagation 斷點):加 nakedCellRowModeAlign
            → DataTable 比一行高的列裡的 cell 內 selected renderer 也對齊 first-line,不再 vertical-center 整 row。 */}
        <span className={cn("flex-1 min-w-0 inline-flex items-center", nakedCellRowModeAlign)}>{selectedItemRenderer(selectedOpt)}</span>
      </>
    )
  }
  // Text display: 純文字 + optional value icon
  if (isTextDisplay) {
    return (
      <>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemPrefix>}
        {/* 值前綴 = 選中項的前綴(select.spec.md 圖示對照表「Value icon」;畫法唯一住所 SelectedValuePrefix) */}
        {!StartIcon && value && <SelectedValuePrefix icon={SelectedIcon} iconClassName={selectedOpt?.iconClassName} startContent={SelectedStartContent} iconSize={iconSize} />}
        <span ref={truncationRef} className={cn('flex-1 min-w-0 truncate', !value && 'text-fg-muted')}>
          {value ? selectedLabel : (placeholder ?? defaultPlaceholder)}
        </span>
      </>
    )
  }
  // Tag display: 用 option 的 tagVariant(沒給 / 認不得 → Tag 預設 neutral)
  return (
    <>
      {value
        // 表格自動行高的格裡:Tag 只佔編輯框框內一行字的高(nakedCellTagAreaInsetEdit;進編輯不位移、列不長高)
        ? <Tag size={size} color={optionTagColor(selectedOpt)} className={cn('shrink-0 pointer-events-none', nakedCellTagAreaInsetEdit[size])}>{selectedLabel}</Tag>
        : <span className="text-fg-muted">{placeholder ?? defaultPlaceholder}</span>
      }
      <span className="flex-1" />
    </>
  )
}
CustomSelectTriggerContent.displayName = 'CustomSelectTriggerContent'

// ── Shared readonly/disabled/view render ─────────────────────────────────
function ReadonlyDisplay({
  mode, variant: variantProp, width, size, options, value, display, startIcon: StartIcon, className, placeholder, showDisplayEndIcon, selectedItemRenderer, ariaLabel, id: idProp,
}: Pick<SelectProps, 'mode' | 'width' | 'size' | 'options' | 'value' | 'display' | 'startIcon' | 'className' | 'placeholder' | 'showDisplayEndIcon' | 'selectedItemRenderer'> & {
  /** @internal 2026-07-14 API 策展 E:內部 render helper 吃 FieldVariantInternal(naked 由 cell-registry 通道傳入)*/
  variant?: FieldVariantInternal
  /** consumer 的 aria-label(唯讀 tab stop 的名稱;沒傳時接 Field 標籤) */
  ariaLabel?: string
  /** consumer 的 id(沒傳時接 Field 的 id,與編輯態的觸發欄位同一個) */
  id?: string
}) {
  const resolvedMode = mode ?? 'readonly'
  // 唯讀 = 可 Tab、不可開(field-controls.spec.md「Focus 行為」readonly 那段);view / disabled 只帶 id
  const fieldCtx = useFieldContext()
  const readonlyStop = readonlyTabStopProps(resolvedMode, 'combobox', { ariaLabel, labelledBy: fieldCtx?.labelId, id: idProp ?? fieldCtx?.id })
  const emptyDisplay = useFieldEmptyDisplay()
  const variant = variantProp ?? 'default'
  const sz = size ?? 'md'
  const iconSize = getIconSize(sz)
  // selectedOpt 提前 hoist(2026-07-08 A 案回歸修正):view / D-path / readonly / disabled
  // 四分支都需要 — renderer 值內容(field-controls.spec.md contract (a) 4-mode 共享)+ tagVariant 查找。
  const selectedOpt = options?.find(o => o.value === value)
  const label = selectedOpt?.label ?? value
  const iconColor = resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted'
  const isTextDisplay = display !== 'tag'
  // K10+K14 fix(2026-05-04):disabled mode placeholder/empty 顯示色 → fg-disabled(neutral-6),非 fg-muted(neutral-7)
  //   user canonical:disabled 顯著性優於 muted。同時 plain mode 必須 respect placeholder prop(之前忽略 = bug)
  const emptyColorCls = fieldEmptyColorClass(resolvedMode)
  // 檢視 / 唯讀沒有值時一律「-」(可編輯的表格格子空白),不畫提示字 —— 提示字是給填寫的人看的(field-controls.spec.md「null / undefined 值」)
  const emptyText = resolvedMode === 'disabled' ? placeholder ?? emptyDisplay : emptyDisplay
  // 值前綴(選中項的 icon / startContent):與編輯態同一支 SelectedValuePrefix、同一條優先序(startIcon 有傳就不畫)。
  // 三條文字路徑(view 無外框 / view D-path / readonly・disabled)都畫;2026-11-27 前只有編輯態畫(workspace H33,contract (a))。
  const valuePrefix = !StartIcon && value && selectedOpt && (selectedOpt.icon || selectedOpt.startContent)
    ? <SelectedValuePrefix icon={selectedOpt.icon} iconClassName={selectedOpt.iconClassName} startContent={selectedOpt.startContent} iconSize={iconSize} disabled={resolvedMode === 'disabled'} />
    : null

  // mode='view':2 path(2026-05-08 D path Phase 1 Select canary)
  //   ❌ 預設(無 showDisplayEndIcon):純內容輸出 bare span/Tag(理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)
  //      對齊原 SelectDisplay sub-component(retired)。readonly / disabled 仍走下方 fieldWrapperStyles。
  //   ✅ showDisplayEndIcon=true(DataTable cell opt-in):Field naked-view wrapper +
  //      ChevronDown ItemSuffix。SSOT canonical 跟 readonly/edit/disabled mode 同 DOM 結構。
  //      Authority: data-table.spec.md「九之二、Cell action primitive 分類」+ inline-action.spec.md「Real case 表(所有 DS 用法一覽)」
  if (resolvedMode === 'view') {
    if (!showDisplayEndIcon) {
      // 2026-05-14 I2 fix(spec contract (e) view typography canonical):bare span 必套
      // `fieldDisplayTextClass(sz)`(sm/md→text-body,lg→text-body-lg)— 對齊跨 Field
      // family view 視覺尺寸統一。
      if (!value) return <span className={cn(fieldDisplayTextClass(sz), emptyColorCls, className)}>{emptyText}</span>
      // 2026-07-08 A 案回歸修正:selectedItemRenderer(值內容:status icon+text 等語意呈現)
      // view 態照常渲染 — 無 chrome 無 chevron,只有值內容本身。分層原則(field.spec.md「定位」):
      // 本 renderer 歸「值內容」,恆顯;A 案撤的是 affordance(chevron/outline),非值內容。
      // 對齊 field-controls.spec.md 共享 contract (a)「4 mode 共享同一 renderer(禁 edit-only)」。
      if (selectedItemRenderer && selectedOpt) {
        return (
          <span className={cn(fieldDisplayTextClass(sz), 'inline-flex items-center min-w-0', nakedCellRowModeAlign, className)}>
            {selectedItemRenderer(selectedOpt)}
          </span>
        )
      }
      // 截斷必附 tooltip(tooltip.spec.md:30)— 改消費 truncated-text primitive(同 input.tsx:260 同型修;
      // display='tag' 路徑由 Tag 內建 useTruncated 自管,text 路徑原本裸 truncate = gap)
      if (isTextDisplay) {
        // 有值前綴:包一層行內列放前綴 + 文字;字級留在外層(contract (e)),前綴 ↔ 文字 gap-2 = 編輯態欄位的 gap-2(contract (d) 編輯幾何減外框);
        // 截斷仍由 TruncatedText 自管(變成 flex 子項後 min-w-0 讓它真的能縮)。沒有前綴照舊單獨回傳,DOM 不變。
        if (valuePrefix) {
          return (
            <span className={cn(fieldDisplayTextClass(sz), 'inline-flex max-w-full items-center gap-2 min-w-0', nakedCellRowModeAlign, className)}>
              {valuePrefix}
              <TruncatedText>{label}</TruncatedText>
            </span>
          )
        }
        return <TruncatedText className={cn(fieldDisplayTextClass(sz), className)}>{label}</TruncatedText>
      }
      // 表格自動行高的格裡:Tag 只佔第一行盒的高(nakedCellTagAreaInsetView;在第一行中線、不把列撐高)
      return <Tag size={sz} color={optionTagColor(selectedOpt)} className={cn(nakedCellTagAreaInsetView[sz], className)}>{label}</Tag>
    }
    // D path opt-in: Field naked-view wrapper + ItemSuffix ChevronDown
    return (
      <div
        className={cn(fieldWrapperStyles({ mode: 'view', variant, width: fieldWidthVariant(width), size: sz }), value && !isTextDisplay && tagPadding[sz], className)}
        // tag 容器必 re-assert 右緣 = --field-px(field-controls.spec.md「下拉箭頭（Select / Combobox）與類型身份 indicator」右側元素右緣條):tagPadding 的對稱 px 會把 chevron 右隙
        // 吃成 3/3/5,readonly(:495)與 edit 早已 re-assert,view D-path 漏掉(2026-09-15 補;閘 I6)。
        style={fieldWidthStyle(width, value && !isTextDisplay ? { paddingRight: 'var(--field-px)' } : undefined)}
        data-field-mode="view"
      >
        {selectedItemRenderer && value && selectedOpt ? (
          // renderer 優先(同 CustomSelectTriggerContent 優先序):值內容歸 renderer,chevron 歸 D-path chrome
          <span className={cn('flex-1 min-w-0 inline-flex items-center', nakedCellRowModeAlign)}>
            {selectedItemRenderer(selectedOpt)}
          </span>
        ) : isTextDisplay ? (
          // 截斷必附 tooltip(tooltip.spec.md:30;data-table.spec.md「十一、Cell 單行截斷原則」view 態元件自管 truncation)
          <>
            {valuePrefix}
            <TruncatedText className={cn(bareInputStyles, 'flex-1 min-w-0', !value && emptyColorCls)}>
              {value ? label : emptyText}
            </TruncatedText>
          </>
        ) : value ? (
          <Tag size={sz} color={optionTagColor(selectedOpt)}>{label}</Tag>
        ) : (
          <span className={cn('flex-1 min-w-0', emptyColorCls)}>{emptyText}</span>
        )}
        <ItemSuffix><ChevronDown size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemSuffix>
      </div>
    )
  }

  // 2026-06-26 類型身份 indicator 規則:edit 顯示 / readonly 不顯示(純值、不可開下拉,箭頭會誤導) /
  // disabled 保留(fg-disabled,對齊原生 <select disabled> 灰示箭頭 + Accordion M24 precedent)。
  // naked cell 情境依 showDisplayEndIcon = isEditable,維持 2026-05-10 cell canonical「非可編欄不顯」。
  // aria-disabled:styled-disabled(非 native disabled 元素)需明告 AT「inactive」,同時讓 axe 正確
  // 豁免 disabled 文字的 color-contrast(WCAG 1.4.3 inactive UI 例外)。
  const showIndicator = variant === 'naked' ? !!showDisplayEndIcon : resolvedMode === 'disabled'
  const ariaDisabled = resolvedMode === 'disabled' ? true : undefined

  // 2026-07-08 A 案回歸修正:readonly / disabled 同樣消費 selectedItemRenderer(值內容 4-mode
  // 共享,field-controls.spec.md contract (a);對照 PeoplePicker readonly/disabled 渲 PersonDisplay
  // 先例)。renderer 優先於 isTextDisplay / Tag 預設 path(同 CustomSelectTriggerContent 優先序);
  // disabled 時 wrapper span 帶 text-fg-disabled 供未自帶色的文字繼承(M24 disabled > muted)。
  if (selectedItemRenderer && value && selectedOpt) {
    return (
      <div className={cn(fieldWrapperStyles({ mode: resolvedMode, variant, width: fieldWidthVariant(width), size: sz }), className)} style={fieldWidthStyle(width)} data-field-mode={resolvedMode} aria-disabled={ariaDisabled} {...readonlyStop}>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className={cn('pointer-events-none', iconColor)} aria-hidden /></ItemPrefix>}
        <span className={cn('flex-1 min-w-0 inline-flex items-center', nakedCellRowModeAlign, resolvedMode === 'disabled' && 'text-fg-disabled')}>
          {selectedItemRenderer(selectedOpt)}
        </span>
        {showIndicator && <ItemSuffix className="pointer-events-none"><ChevronDown size={iconSize} className={cn('shrink-0', iconColor)} aria-hidden /></ItemSuffix>}
      </div>
    )
  }

  if (isTextDisplay) {
    return (
      <div className={cn(fieldWrapperStyles({ mode: resolvedMode, variant, width: fieldWidthVariant(width), size: sz }), className)} style={fieldWidthStyle(width)} data-field-mode={resolvedMode} aria-disabled={ariaDisabled} {...readonlyStop}>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className={cn('pointer-events-none', iconColor)} aria-hidden /></ItemPrefix>}
        {valuePrefix}
        {/* 截斷必附 tooltip(tooltip.spec.md:30)— readonly/disabled 無下拉入口,tooltip 是唯一補救路徑 */}
        <TruncatedText className={cn('flex-1', resolvedMode === 'disabled' && 'text-fg-disabled')}>
          {value ? label : <span className={emptyColorCls}>{emptyText}</span>}
        </TruncatedText>
        {showIndicator && <ItemSuffix className="pointer-events-none"><ChevronDown size={iconSize} className={cn('shrink-0', iconColor)} aria-hidden /></ItemSuffix>}
      </div>
    )
  }

  return (
    // 停用:Tag 自帶 cursor-text,指到 tag 上會蓋掉外框的 cursor-not-allowed(2026-09-29 全站掃出)→ 整塊釘成禁止符號(同 Combobox 非 edit 分支)
    <div className={cn(fieldWrapperStyles({ mode: resolvedMode, variant, width: fieldWidthVariant(width), size: sz }), value && tagPadding[sz], resolvedMode === 'disabled' && '[&_*]:cursor-not-allowed', className)} style={fieldWidthStyle(width, { paddingRight: 'var(--field-px)' })} data-field-mode={resolvedMode} aria-disabled={ariaDisabled} {...readonlyStop}>
      {value ? <Tag size={sz} color={optionTagColor(selectedOpt)}>{label}</Tag> : <span className={emptyColorCls}>{emptyText}</span>}
      {showIndicator && <ItemSuffix className="pointer-events-none"><ChevronDown size={iconSize} className={cn('shrink-0', iconColor)} aria-hidden /></ItemSuffix>}
    </div>
  )
}

// ── Native Select (mobile) ─────────────────────────────────────────────

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const NativeSelect = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ mode, variant: variantProp, width, error: errorProp = false, size: sizeProp, options, value: valueProp, defaultValue, onChange, placeholder, className, disabled: disabledProp, clearable = false, display = 'plain', startIcon: StartIcon, showDisplayEndIcon, id: idProp, 'aria-describedby': ariaDescribedByProp, 'aria-errormessage': ariaErrorMessageProp,
    // 2026-07-04:Custom-path-only props 顯式 destructure 丟棄(不 spread 到原生 <select> 消 React
    // unknown-prop warning);各 prop docblock 已註「僅 Custom path 生效」語意
    // 2026-07-08 A 案回歸修正:selectedItemRenderer 從丟棄名單移出 — Native path 的
    // ReadonlyDisplay(view/readonly/disabled)同樣消費值內容 renderer(contract (a) 4-mode
    // 共享,值內容不因 pointer type 而異);native <select> edit 路徑仍不消費(原生 option 無法客製 render)。
    searchable: _searchable, maxHeight: _maxHeight, virtualScroll: _virtualScroll, minWidth: _minWidth, groups: _groups, loading: _loading, optionsLoading: _optionsLoading, filterOption: _filterOption, onSearchChange: _onSearchChange, suggestions: _suggestions, suggestionsLabel: _suggestionsLabel, searchHintText: _searchHintText, emptyText: _emptyText, creatable: _creatable, onCreate: _onCreate, createLabel: _createLabel, defaultOpen: _defaultOpen, onOpenChange: _onOpenChange, selectedItemRenderer,
    ...props }, ref) => {
    const fieldCtx = useFieldContext()
    const { t } = useI18n()
    const error = useResolvedFieldInvalid(errorProp)
    const disabled = useResolvedFieldDisabled(disabledProp)
    // 2026-05-31 #11:size 從 Field context cascade(對齊 Input/NumberInput)
    const size = useResolvedFieldSize(sizeProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode(prop > 有效 disabled > fieldCtx.mode > 'edit');修 <Field mode="view"> 漏 cascade
    const resolvedMode = useResolvedFieldMode({ mode, disabled })
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const iconSize = getIconSize(size)
    // 2026-05-21 D3 audit:Controlled / Uncontrolled dual-mode via 既有 SSOT hook(同 CustomSelect)
    const [value, setValue] = useControllable<string | null>({
      value: valueProp,
      defaultValue: defaultValue ?? null,
      onChange: onChange ? (next) => onChange(next ?? '') : undefined,
    })
    const handleNativeChange = (v: string) => setValue(v)
    const showClear = clearable && value && resolvedMode === 'edit'
    const isTextDisplay = display === 'plain'
    const selectRef = React.useRef<HTMLSelectElement | null>(null)
    const setSelectRef = useComposedRefs<HTMLSelectElement>(selectRef, ref)

    if (resolvedMode !== 'edit') {
      return <ReadonlyDisplay mode={resolvedMode} variant={variant} width={width} size={size} options={options} value={value} display={display} startIcon={StartIcon} className={className} placeholder={placeholder} showDisplayEndIcon={showDisplayEndIcon} selectedItemRenderer={selectedItemRenderer} ariaLabel={(props as { 'aria-label'?: string })['aria-label']} id={idProp} />
    }

    // 沒傳 placeholder 也要有佔位那一項(同桌機預設字):原生 <select> 找不到 value 對應的選項時會自己顯示第一個選項,
    // 沒選卻看起來已選,而且點那一項不會觸發 onChange(它已經是「目前選的」)
    const nativePlaceholder = placeholder ?? t('select', 'placeholder', '選擇…')
    const selectedOpt = options?.find(o => o.value === value)
    const selectEl = (
      <select
        ref={setSelectRef}
        id={idProp ?? fieldCtx?.id}
        value={value ?? ''}
        onChange={(e) => handleNativeChange(e.target.value)}
        disabled={disabled}
        // 值處理中(Field 家族 loading):原生路徑同樣標 aria-busy,轉圈在 chevronEl(下方)
        aria-busy={_loading || undefined}
        aria-invalid={error || undefined}
        aria-required={fieldCtx?.required || undefined}
        aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
        aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
        className={cn(bareInputStyles, 'cursor-pointer appearance-none', !value && 'text-fg-muted', (!isTextDisplay || (value && selectedItemRenderer && selectedOpt)) && 'absolute inset-0 w-full h-full opacity-0 z-0')}
        {...props}
      >
        <option value="" disabled>{nativePlaceholder}</option>
        {/* 選項還沒到、查無這個值時照桌機顯示值本身(否則原生 <select> 改選第一個選項 = 顯示成別的值) */}
        {value && !selectedOpt && <option value={value} disabled>{value}</option>}
        {/* disabled forward(2026-07-04):對齊桌機 path menuOptions disabled forward — 觸控原生 option 同樣不可選(spec「disabled 選項」邊界案例) */}
        {options.map(opt => <option key={opt.value} value={opt.value} disabled={opt.disabled}>{opt.label}</option>)}
      </select>
    )

    const clearEl = showClear ? (
      <SelectClearButton size={size ?? 'md'} onClear={() => handleNativeChange('')} focusOwner={() => selectRef.current} />
    ) : null

    const chevronEl = (
      <ItemSuffix className="relative z-10 pointer-events-none">
        {_loading && <CircularProgress size={iconSize} className="shrink-0" />}
        <ChevronDown size={iconSize} className="text-fg-muted" aria-hidden />
      </ItemSuffix>
    )
    const label = selectedOpt?.label ?? value
    const SelectedOptIcon = selectedOpt?.icon

    // Display-layer parity(2026-08-05 user 拍板):selectedItemRenderer 有值 → 渲 renderer 輸出為
    // 可見層(PeoplePicker 單人手機 = avatar+人名,與桌機同 SSOT),native <select> 沿 tag 模式既有
    // pattern 作透明 overlay(tap 開原生 picker)。原 native edit 只顯 option 純文字 = touch 分支
    // 從未接 display 層的病根。空值 fall through 原分支(native placeholder)。selectedOpt 查無
    // (async options 未到)→ fallback {value,label:value},renderer 端自行降級(initials)。
    if (selectedItemRenderer && value && selectedOpt) {
      return (
        <div className={cn(fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error }), 'relative', className)}
          style={fieldWidthStyle(width, { paddingRight: 'var(--field-px)' })} data-field-mode="edit" data-error={error ? '' : undefined}>
          {/* Review fix(2026-08-05 F5/F6):StartIcon + nakedCellRowModeAlign 與桌機 renderer 分支
              (CustomSelect,gate 同為 selectedOpt truthy — renderer 公開契約只收 options 真實 entry,
              async options 未到 fall through 原生文字分支,與桌機 fallback 對稱)逐項對齊;
              pointer-events-none → tap 穿透 select overlay 開原生 picker。 */}
          {StartIcon && <ItemPrefix><StartIcon size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemPrefix>}
          <span className={cn('relative z-10 pointer-events-none flex-1 min-w-0 inline-flex items-center', nakedCellRowModeAlign)}>
            {selectedItemRenderer(selectedOpt)}
          </span>
          {selectEl}
          {clearEl}
          {chevronEl}
        </div>
      )
    }

    if (!isTextDisplay) {
      return (
        <div className={cn(fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error }), value && tagPadding[size], 'relative',
          className)}
          style={fieldWidthStyle(width, { paddingRight: 'var(--field-px)' })} data-field-mode="edit" data-error={error ? '' : undefined}>
          {value ? <Tag size={size} color={optionTagColor(selectedOpt)} className={cn('shrink-0 relative z-10 pointer-events-none', nakedCellTagAreaInsetEdit[size])}>{label}</Tag> :<span className="text-fg-muted">{nativePlaceholder}</span>}
          {selectEl}
          <span className="flex-1" />
          {clearEl}
          {chevronEl}
        </div>
      )
    }

    return (
      <div className={cn(fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error }),
        className)}
        style={fieldWidthStyle(width)}
        data-field-mode="edit" data-error={error ? '' : undefined}>
        {StartIcon && <ItemPrefix><StartIcon size={iconSize} className="text-fg-muted pointer-events-none" aria-hidden /></ItemPrefix>}
        {/* 與桌機同一條(select.spec.md「顯示模式 › 雙分支同 SSOT」):值前綴 = 選中項的前綴(SelectedValuePrefix) */}
        {!StartIcon && value && <SelectedValuePrefix icon={SelectedOptIcon} iconClassName={selectedOpt?.iconClassName} startContent={selectedOpt?.startContent} iconSize={iconSize} />}
        {selectEl}
        {clearEl}
        {chevronEl}
      </div>
    )
  }
)
NativeSelect.displayName = 'NativeSelect'

// ── Custom Select (desktop — consumes SelectMenu) ────────────────────────

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const CustomSelect = React.forwardRef<HTMLDivElement, SelectProps>(
  ({ mode, variant: variantProp, filterOption = true, onSearchChange, width, maxHeight, virtualScroll, minWidth, error: errorProp = false, size: sizeProp, options, groups, value: valueProp, defaultValue, onChange, placeholder, className, disabled: disabledProp, name, required, form, clearable = false, display = 'plain', startIcon: StartIcon, searchable = false, loading, optionsLoading, suggestions, suggestionsLabel, searchHintText, emptyText, creatable = false, onCreate, createLabel, defaultOpen = false, onOpenChange, selectedItemRenderer, showDisplayEndIcon, id: idProp, 'aria-describedby': ariaDescribedByProp, 'aria-errormessage': ariaErrorMessageProp, 'aria-label': ariaLabel, onKeyDown: onKeyDownProp, onBlur: onBlurProp, style: styleProp,
    // 2026-07-14 API 策展 D:mobile-only props(allowlist 註記)desktop 顯式丟棄 — div trigger 無原生
    // 對應,不 spread 進 DOM(對稱 NativeSelect 丟棄 custom-path-only props 的既有 pattern)
    autoFocus: _autoFocus, autoComplete: _autoComplete, ...rest }, ref) => {
    const fieldCtx = useFieldContext()
    // 換字管道(I18nProvider `select.*`):觸發欄位的空值字 / 搜尋框提示字與讀屏名稱在這裡解析,交給 CustomSelectTriggerContent(它不呼叫 hook)
    const { t } = useI18n()
    const error = useResolvedFieldInvalid(errorProp)
    const disabled = useResolvedFieldDisabled(disabledProp)
    // 2026-05-31 #11:size 從 Field context cascade(對齊 Input/NumberInput)
    const size = useResolvedFieldSize(sizeProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode(prop > 有效 disabled > fieldCtx.mode > 'edit');修 <Field mode="view"> 漏 cascade
    const resolvedMode = useResolvedFieldMode({ mode, disabled })
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const iconSize = getIconSize(size)
    // 2026-05-21 D3 audit:Controlled / Uncontrolled dual-mode via 既有 SSOT hook(M17 對齊,取代自刻 isControlled pattern)。
    // Phase B codex 抓:之前 Custom clear 走 `onChange?.('')` 沒 setInternalValue → uncontrolled clear 失效。useControllable 統一 setter 修。
    // onChange forward coerce null → ''(consumer 簽名 `(value: string) => void`,null 是 internal empty signal)。
    const [value, setValue] = useControllable<string | null>({
      value: valueProp,
      defaultValue: defaultValue ?? null,
      onChange: onChange ? (next) => onChange(next ?? '') : undefined,
    })
    const isTextDisplay = display === 'plain'

    const [open, setOpen] = React.useState(defaultOpen)
    const [search, setSearchState] = React.useState('')
    // 一鍵清空 × 有值、或可搜尋時框裡有打的字就出現(2026-12-09 dptype;規則與 user 原話住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)
    const showClear = clearable && (!!value || (searchable && search !== '')) && resolvedMode === 'edit'
    // onSearchChange 走 ref(同 agent-panel.tsx onModeChangeRef 的寫法):setSearch 身分因此穩定 —— 它以 `onSearchChange` 交給 SelectMenu,
    // SelectMenu 的 setSearch 與依賴它的 effect(關閉時清空、欄位內多選挑選後清空)才不會隨消費端的 inline 箭頭函式(select.stories.tsx
    // RemoteSearchDemo 就是)每次 render 換身分。2026-09-29 曾因此無限更新(當時關閉清空的 effect 住在本檔);ref 讀的永遠是最新一版回呼,沒有過期閉包。
    const onSearchChangeRef = React.useRef(onSearchChange)
    onSearchChangeRef.current = onSearchChange
    const setSearch = React.useCallback((next: string) => { setSearchState(next); onSearchChangeRef.current?.(next) }, [])
    const inputRef = React.useRef<HTMLInputElement>(null)
    // a11y(2026-07-04):listbox 容器 id——trigger aria-controls 指向 SelectMenu PopoverContent
    // (對齊姊妹元件 combobox.tsx#listboxId 既有 canonical;React.useId SSR/CSR 穩定)。
    const listboxId = React.useId()
    // a11y:搜尋框在觸發欄位內時,輸入框的 aria-activedescendant = 反白列 id(Command 根讀、SelectMenu 轉交,直接寫進 inputRef;
    // 機制詳 select-menu-keyboard.ts useActiveDescendant;必在 early return 前呼叫 — React #310 hook 順序)。
    const onActiveOptionChange = useActiveDescendant(inputRef)
    // Backspace 清掉值時的讀屏播報(SelectMenu/select-menu-removal-status.tsx;必在 early return 前 —— React #310 hook 順序)。
    // 值又變了 / 焦點離開欄位就退場(同檔 (a)(b);下方 onBlur 呼叫 clearRemoval)
    const { said: removalSaid, announce: announceRemoval, clear: clearRemoval } = useRemovalAnnouncement(value ?? '')

    // 關閉時清搜尋:由 SelectMenu 做(下方受控 `search` + `onSearchChange = setSearch`;全 DS 一份,select-menu.tsx「浮層關閉 → 清空」)

    // **React #310 fix(2026-05-04)**:所有 hooks 必在任何 early return 前 call,
    //   否則 disabled→edit 切換時 hook count 變動 → React 死亡。
    //   原本 useMemo(L280, L291) 在 early return 之後 = latent bug,K13 觸發(filter Op 從 disabled
    //   變 edit 當 user 選欄位)。修法:把所有 useMemo 提到 early return 之前。
    // 已選項先查 options,再查 suggestions(2026-09-09:從建議群組選的值不在 options 裡),最後查「看過的選項」
    // (遠端搜尋關閉後結果被清掉、值還在 → 不能退成 id;hooks/use-known-options.ts)
    const findKnown = useKnownOptions([options, suggestions], (o) => o.value)
    const selectedOpt = options?.find(o => o.value === value) ?? suggestions?.find(o => o.value === value) ?? findKnown(value)
    // 唯讀 / 檢視 / 停用分支只拿得到 options:把已選但不在 options 裡的那一項補上,label 才查得到
    const optionsForDisplay = React.useMemo(() => (selectedOpt && !options?.some(o => o.value === selectedOpt.value) ? [...(options ?? []), selectedOpt] : options), [options, selectedOpt])
    // 2026-05-06 v9.1:value 不在 options 也要顯示原值(不沉默丟失)。原 fallback `''` 致
    // SelectCell 開 edit 時若 cell value 不在當前 options(e.g. 上游資料漂移 / options async
    // 後到 / 跨 dataset),trigger 顯示空白 — user 回報 value 不見。對齊 ReadonlyDisplay 同
    // 級 fallback `?? value`。
    const selectedLabel = selectedOpt?.label ?? value ?? ''
    const SelectedIcon = selectedOpt?.icon
    const SelectedStartContent = selectedOpt?.startContent
    // 截斷 tooltip(tooltip.spec.md:30 截斷 → 顯完整內容,僅實際截斷時):closed trigger text
    // display 的值 span 是截斷元素;trigger = 整個 combobox host(interactive host,hover 直達)、
    // 量測內層值 span — useTruncated 自組 pattern(truncated-text.spec.md「兩層架構(對齊世界級聯集)」:trigger ≠ 量測元素時只用 hook 自組;
    // 範本 inline-edit.tsx:259。tag display 由 Tag 內建 useTruncated 自管,不經此路)。
    // deps 含 open:searchable && open 切搜尋 input branch 時值 span 會 unmount,關閉重掛後
    // effect 需重跑重新 observe(Tag always-wrap 教訓:RO 卡在 detached node → isTruncated 凍結)。
    // hook 必在下方 resolvedMode early return 之前(React #310 hook-count 鐵律,見上方註解)。
    const { ref: triggerTruncationRef, isTruncated: triggerTruncated } = useTruncated<HTMLSpanElement>({
      deps: [open, isTextDisplay && value ? selectedLabel : ''],
    })
    const triggerTooltipActive = isTextDisplay && !!value && triggerTruncated && !open
    // 過濾選項:搜尋字在觸發欄位時由 SelectMenu 依受控 `search` 過濾(label 含關鍵字、去頭尾空白;2026-09-30 自本檔與 combobox.tsx
    // 兩份收回 SelectMenu 一份,「不限」列同一條 —— select-menu.tsx labelMatchesSearch),這裡只轉換。
    // ── 轉換 SelectOption → SelectMenuOption(必在 early return 前) ──
    // 全 DS 一支 `toSelectMenuOption`(select-menu.tsx,鍵表 + 型別斷言:SelectMenuOption 加欄位沒轉 → build:lib 紅;2026-11-26 前這裡手寫一份、漏轉 iconClassName)。
    // tag 模式選單列是純文字(欄位上是 Tag):前綴圖形(icon / startContent)不給。同一份 mapping 給 options 與 suggestions(2026-09-09 建議清單)。
    const toMenuOption = React.useCallback(
      (opt: SelectOption): SelectMenuOption => toSelectMenuOption(opt, { suppressPrefixIcon: !isTextDisplay }),
      [isTextDisplay],
    )
    const menuOptions: SelectMenuOption[] = React.useMemo(
      () => options.map(toMenuOption),
      [options, toMenuOption]
    )
    const menuSuggestions: SelectMenuOption[] | undefined = React.useMemo(
      () => suggestions?.map(toMenuOption),
      [suggestions, toMenuOption]
    )
    // ── Tag display 自訂 label 渲染(必在 early return 前) ──
    const renderLabel = React.useMemo(() => {
      if (isTextDisplay) return undefined
      return (menuOpt: SelectMenuOption) => {
        const color = optionTagColor(options.find(o => o.value === menuOpt.value))
        return color ? <Tag size={size} color={color}>{menuOpt.label}</Tag> : menuOpt.label
      }
    }, [isTextDisplay, options, size])

    // **React #310 fix v2(2026-05-04)**:`handleValueChange` useCallback 也必在 early return 前
    //   原本 L306(early return 後)→ disabled→edit 切換時 hook count 仍變 → #310 持續
    // 2026-05-21 D3:`useControllable` 統一 controlled / uncontrolled state + onChange forward,不再手動 if-branch。
    const handleValueChange = React.useCallback(
      (newValue: string | string[]) => {
        setValue(Array.isArray(newValue) ? newValue[0] : newValue)
      },
      [setValue]
    )

    // Early return AFTER all hooks(disabled / readonly / view mode 走 ReadonlyDisplay)
    if (resolvedMode !== 'edit') {
      return <ReadonlyDisplay mode={resolvedMode} variant={variant} width={width} size={size} options={optionsForDisplay} value={value} display={display} startIcon={StartIcon} className={className} placeholder={placeholder} showDisplayEndIcon={showDisplayEndIcon} selectedItemRenderer={selectedItemRenderer} ariaLabel={ariaLabel} id={idProp} />
    }

    // 2026-05-21 D3 Phase B codex 抓:Custom clear 用 setValue 不直接 onChange,uncontrolled clear 才能真清 internal state。
    // 一鍵清空連打到一半的關鍵字一起清(select-menu.spec.md「搜尋關鍵字何時保留、何時清空」一鍵清空列,2026-09-30);
    // 清單開著時反白回第一列(2026-10-07 待辦總帳 K2,select-menu-keyboard.ts moveHighlightToFirst)。
    // 2026-12-09 起這一支只給關鍵字空白時的 Backspace(K1:鍵盤刪值 = 打字中的修改,清單開著不收)
    const clearValue = () => { setValue(''); setSearch(''); if (open) moveHighlightToFirst(listboxId) }
    // 按 ×(2026-12-09 dptype):清掉打的字與值,單選清完一律收起 —— 取代 K2「清單開著按 × 不收、反白回第一列」在單選的那一半
    // (規則與 user 原話住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)。沒有值、只清打的字時不送 onChange。
    // 收起照選完的路通知 consumer 的 onOpenChange(DataTable 格子編輯器收到 false = 結束編輯);焦點由 SelectMenu 的 onCloseAutoFocus 還給觸發欄位
    const pressClear = () => {
      if (value) setValue('')
      setSearch('')
      if (open) { setOpen(false); onOpenChange?.(false) }
    }
    const clearEl = showClear ? (
      <SelectClearButton size={size ?? 'md'} onClear={pressClear}
        focusOwner={(button) => button.closest<HTMLElement>('[role="combobox"]')} />
    ) : null

    const chevronEl = (
      <ItemSuffix>
        {/* 值處理中的轉圈(Field 家族 loading,2026-09-09 user 拍板收窄):跟 Input 的 endAction 槽同義 —— 這個值在讀取 / 驗證 / 儲存,
            與選單開關、選項多寡無關;選項載入的指示在選單內(optionsLoading → SelectMenu),觸發點不為它轉圈 */}
        {loading && <CircularProgress size={iconSize} className="shrink-0" />}
        {/* 可搜尋而且打開時(這時欄位就是搜尋框)類型身份 indicator 換成搜尋圖示、不轉、不做轉場,關上換回箭頭;只聚焦不換
            (2026-12-09 user 選「打開時換成搜尋圖示（建議）」,規則住 Field/field-controls.spec.md「下拉箭頭（Select / Combobox）與類型身份 indicator」;
            開著點它照打字區的規則只開不關,朝上的箭頭會說「點這裡收起」)。照舊 aria-hidden,開關由 aria-expanded 念。
            其餘情形箭頭旋轉跟它打開的選單同一個時長與曲線(overlayIndicatorMotion;motion.spec.md「展開箭頭跟它打開的東西同步」) */}
        {searchable && open
          ? <Search size={iconSize} className="text-fg-muted" aria-hidden />
          : <ChevronDown size={iconSize} className={cn('text-fg-muted', overlayIndicatorMotion(open), open && 'rotate-180')} aria-hidden />}
      </ItemSuffix>
    )

    // ── Hidden input form mirror(2026-07-13 D2 拍板 Option A;MUI SelectInput idiom)──
    // 桌機自訂 combobox 無原生 form control,`name` / `required` / `form` 歷史上被靜默丟棄
    // (mobile NativeSelect 卻經 {...props} 生效 = 雙路徑提交語義不對稱 footgun)。
    // 補 visually-hidden `<input>` 鏡像,讓桌機也參與原生表單(裸 <form> submit / FormData):
    // - value **單向鏡射**受控 state(useControllable)= projection,非第二 SSOT(M17);
    //   空值時 value=''(不採 Radix hidden <select> 完整 option tree — 其無空 option 時
    //   default 第一項,radix-ui/primitives issue #3521 documented footgun)
    // - 原生 required 僅收顯式 `required` prop(裸表單 opt-in);fieldCtx.required 續走
    //   aria-required + useFormValidation(RHF)方法論(form-validation.spec.md 規則 1-9),
    //   不對既有 Field+RHF consumer 注入瀏覽器原生 bubble
    // - onChange 唯一用途 = 瀏覽器 autofill:match 既有非 disabled option 才經 canonical
    //   setter 寫回(對齊 MUI SelectInput handleChange 同款 guard),其餘輸入忽略
    // - aria-hidden + tabIndex={-1}:AT 與 Tab 序皆不見(semantics 由 role=combobox trigger
    //   own);form-validation 規則 8 focus-first-error 以 DOM name 定位 → 可聚焦 mirror →
    //   trigger focus-within 顯示 focus 邊框(桌機 Select 因此定位得到,不落入 v1 邊界 (b)「沒有帶 name 的元素就不移焦點」那一支)
    // 世界級對照:MUI Select 非原生模式 opacity-0 hidden input 攜 name/required
    // (github.com/mui/material-ui .../Select/SelectInput.js;Select.test.js 官方測試涵蓋
    // required 阻止提交 + FormData 值)+ React Spectrum HiddenSelect(github.com/adobe/
    // react-spectrum .../@react-aria/select/src/HiddenSelect.tsx)+ Headless UI Listbox
    // name → hidden input kept in sync(headlessui.com/react/listbox#using-with-html-forms)。
    const hiddenInputEl = (
      <input
        type="text"
        name={name}
        form={form}
        value={value ?? ''}
        onChange={(e) => {
          const matched = options.find((o) => o.value === e.target.value && !o.disabled)
          if (matched) setValue(matched.value)
        }}
        required={required || undefined}
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute bottom-0 left-0 w-full opacity-0 pointer-events-none"
      />
    )

    const triggerContent = (
      <CustomSelectTriggerContent
        searchable={searchable}
        open={open}
        isTextDisplay={isTextDisplay}
        size={size}
        value={value}
        selectedLabel={selectedLabel}
        selectedOpt={selectedOpt}
        SelectedIcon={SelectedIcon}
        SelectedStartContent={SelectedStartContent}
        StartIcon={StartIcon}
        iconSize={iconSize}
        placeholder={placeholder}
        defaultPlaceholder={t('select', 'placeholder', '選擇…')}
        defaultSearchPlaceholder={t('select', 'searchPlaceholder', '搜尋…')}
        defaultSearchAriaLabel={t('select', 'searchAriaLabel', '搜尋選項')}
        search={search}
        setSearch={setSearch}
        inputRef={inputRef}
        ariaLabel={ariaLabel}
        labelId={fieldCtx?.labelId}
        selectedItemRenderer={selectedItemRenderer}
        truncationRef={triggerTruncationRef}
      />
    )

    // hooks(menuOptions / renderLabel / handleValueChange)已全 hoist(React #310 fix v2)

    const trigger = (
      <div
        // passthrough(2026-07-14 dim-9 修;同日 API 策展 D 收窄):SelectProps allowlist
        // (Pick<SelectHTMLAttributes>,見 SelectProps docblock)承諾的 data-* / onFocus /
        // onBlur 等 attrs,mobile NativeSelect 經 {...props} spread 到 <select> 生效,desktop
        // 原本完整列舉全丟 → 同一 <Select> API 隨 pointer type 靜默失效(consumer data-testid /
        // onBlur mobile 有、desktop 無)。rest 先 spread —— component 契約 attrs(role / aria-* /
        // id / tabIndex / onKeyDown / className)在後,不可被覆寫;consumer onKeyDown 經
        // onKeyDownProp 在 handler 內先跑(見下)。mobile-only attrs(autoFocus / autoComplete)
        // 已在 destructure 層丟棄不進 rest(div trigger 無原生語意;desktop 表單語意由 hidden
        // input mirror 承擔,見 D2 docblock)。
        {...(rest as unknown as React.HTMLAttributes<HTMLDivElement>)}
        ref={ref}
        id={idProp ?? fieldCtx?.id}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-label={ariaLabel}
        // a11y(2026-07-04):div-based role=combobox 的 <label for> 無效,接 FieldLabel labelId
        // (field-context.ts labelId jsDoc 明文);consumer aria-label 優先(對齊 slider.tsx:189 guard canonical)。
        aria-labelledby={ariaLabel ? undefined : fieldCtx?.labelId}
        aria-invalid={error || undefined}
        // 值處理中(Field 家族 loading):跟 Input wrapper 同樣標 aria-busy(field-controls.spec.md「Loading state」)
        aria-busy={loading || undefined}
        // D2(2026-07-13):顯式 required prop 同步進 aria-required(mirror 本身 aria-hidden,
        // AT 看不到其 required;語意由 trigger 播報 — 對齊 mobile 原生 <select required> 行為)
        aria-required={(required || fieldCtx?.required) || undefined}
        aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
        aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
        tabIndex={0}
        className={cn(
          fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error }),
          !isTextDisplay && value && !searchable && tagPadding[size],
          // 2026-05-06 v13.3 SSOT retire:per-control `open && 'border-primary'` 移除。Field default
          // state machine 處理 open:自己的浮層開著(`data-field-open`)= 維持聚焦的框(2026-11-12 起;field-wrapper.tsx)。
          // 2026-07-04 Q1:error border 同樣收進 fieldWrapperStyles error variant(error 勝 focus 色)。
          // D2(2026-07-13):`relative` = hidden input mirror 的 absolute 定位容器
          // (fieldWrapperStyles base 無 relative;對齊 NativeSelect tag 分支同款顯式加法)。
          'relative cursor-pointer',
          className,
        )}
        style={fieldWidthStyle(width, styleProp || !isTextDisplay ? { ...styleProp, ...(!isTextDisplay ? { paddingRight: 'var(--field-px)' } : undefined) } : undefined)}
        data-field-mode="edit"
        data-error={error ? '' : undefined}
        // 「自己的浮層開著」的記號(外框維持聚焦的樣子):外框自己掛、寫在 `{...rest}` 之後(lib/composite-field-focus.ts 檔頭「誰掛記號」)
        {...fieldOpenProps(open)}
        // 觸發欄位內的搜尋框握著焦點時,按欄位上的其他東西(清除 ×、選中值疊字、空白處、箭頭)焦點不離開搜尋框,click 照常動作
        // (2026-09-30;判準共用 lib/pointer-press.ts,Combobox 觸發區同一支;規則 select-menu.spec.md「A11y 預設」Focus 段的焦點表)
        onMouseDown={(e) => keepFocusOnPointerPress(e, e.currentTarget, searchable ? inputRef.current : null)}
        onKeyDown={(e) => {
          // passthrough(dim-9):consumer onKeyDown 先跑 —— 對齊 native path(<select> 上
          // consumer handler 同樣最先收到);component 導覽邏輯照舊在後。
          onKeyDownProp?.(e as unknown as React.KeyboardEvent<HTMLSelectElement>)
          // 焦點在欄位本身(不是搜尋框)時打字 = 打開清單、字進搜尋框(2026-10-07 待辦總帳 K3;判準 select-menu-keyboard.ts routeTypingToSearch)。
          // 排在組字判斷之前:欄位本身不能打字,輸入法的第一鍵(keyCode 229)在這裡就是「開始打字」,不是選字
          if (searchable && routeTypingToSearch(e, { open, openNow: () => flushSync(() => setOpen(true)), searchBox: () => inputRef.current })) return
          // 輸入法組字中的 Enter / 空白 / 方向鍵 / Esc 是在選字,不開關選單、不轉送(判準 lib/ime-composition.ts,2026-09-30)
          if (isImeComposing(e)) return
          // 2026-07-14 dim-10 修:內層清除按鈕(SelectClearButton → ItemInlineAction <button>)
          // 的 Enter/Space 會 bubble 到本 handler 被 preventDefault 吞掉 → 鍵盤無法清除。
          // 事件源自 descendant button 時不執行 trigger 鍵盤邏輯(保留原生 activation)。
          // 注意:不能一刀切 e.target !== e.currentTarget — searchable inline <input> 的
          // 鍵盤事件仍需下方 forwardKeyToListbox 轉送選單導覽。
          if (e.target !== e.currentTarget && (e.target as HTMLElement).closest?.('button')) return
          // 2026-07-05 D4 P0:open 後 ArrowUp/Down/Enter 轉送 cmdk root(見 select-menu.tsx
          // forwardKeyToListbox docblock — 原「open 後不攔讓方向鍵導覽」在跨 DOM 子樹機制上不成立)
          if (open && forwardKeyToListbox(listboxId, e)) return
          // 關鍵字空白時 Backspace = 按清除 ×(2026-10-07 待辦總帳 K1):只在 clearable —— 必須有值的欄位不開 clearable(select.spec.md「何時開 clearable」),
          // Backspace 不能做出 × 做不到的事;焦點在欄位本身或搜尋框都算;連發 / 組字中不算(select-menu-keyboard.ts isRemoveLastValueKey);念「已移除『X』」。
          // 可搜尋與否都一樣(K1「Select 單選只在可清除時清值」沒有可搜尋的條件;不可搜尋時清單開著焦點在浮層裡、鍵盤事件不經過這裡 = 清單關著、焦點在欄位本身,
          // 與不可搜尋的 Combobox 同一格 K1b (a))。2026-10-21 前多了 `searchable &&`,不可搜尋 + 可清除的 Select 按 Backspace 不清(r1b fields F3)
          if (showClear && isRemoveLastValueKey(e, search)) {
            e.preventDefault()
            announceRemoval(selectedLabel, '')
            clearValue()
            return
          }
          if (e.key === 'Enter' || e.key === ' ') {
            // 2026-06-11 P0 a11y(R2 deep-audit):原 guard `!searchable` 連「關閉時的鍵盤開啟」一起擋
            // → searchable Select / PeoplePicker single 鍵盤打不開(WCAG 2.1.1)。原意只是開啟後
            // 別吃掉搜尋框的 Space/Enter → 正確 guard = !open(關閉才攔;開啟後不干擾 input 輸入)。
            if (!open) { e.preventDefault(); setOpen(true) }
          }
          // 展開鍵:ArrowDown 也可開(對齊 combobox.tsx 同 pattern;open 後不攔讓方向鍵導覽選單)
          if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true) }
          if (e.key === 'Escape' && !e.defaultPrevented) setOpen(false) // 已被上層浮層(停用選項的原因 Tooltip)用掉的那一下不關選單:第一下只收原因(BL-003)
        }}
      >
        {triggerContent}
        {clearEl}
        {chevronEl}
        {hiddenInputEl}
        <RemovalStatus said={removalSaid} />
      </div>
    )

    return (
      // 截斷 tooltip:恆 wrap(truncated-text.spec.md always-wrap),未截斷或選單開啟時 open={false}
      // 靜默。TooltipTrigger 放 SelectMenu 的 PopoverTrigger asChild 內側(緊貼 trigger div):
      // PopoverTrigger 注入的 data-state 在 TooltipTrigger 內以
      // triggerProps 後 spread 勝出;反序會被 tooltip 的 data-state 蓋掉(外框「開著 = 聚焦的框」認 data-field-open,不靠它)。Tooltip root / Content
      // 都不產 DOM(Content portal),SelectMenu children 結構與佈局不變。
      <Tooltip open={triggerTooltipActive ? undefined : false}>
        <SelectMenu
          options={menuOptions}
          groups={groups}
          value={value ?? null}
          onValueChange={handleValueChange}
          searchable={false}
          creatable={creatable}
          onCreate={onCreate}
          createLabel={createLabel}
          search={searchable ? search : undefined}
          onSearchChange={searchable ? setSearch : undefined}
          // 遠端搜尋三件套(2026-09-09):filterOption 讓 SelectMenu 知道清單是部分的(建議標題 / 抓資料中清舊清單 / 提示列);
          // 本機時 SelectMenu 依它與受控 search 過濾(2026-09-30 起過濾只住 SelectMenu)
          filterOption={filterOption}
          optionsLoading={optionsLoading}
          suggestions={menuSuggestions}
          suggestionsLabel={suggestionsLabel}
          searchHintText={searchHintText}
          emptyText={emptyText}
          size={size}
          maxHeight={maxHeight}
          virtualScroll={virtualScroll}
          minWidth={minWidth}
          open={open}
          onOpenChange={(o) => { setOpen(o); onOpenChange?.(o) }}
          contentId={listboxId}
          // 觸發欄位 + 它的清單浮層 = 同一個欄位(lib/composite-field-focus.ts,待辦總帳 N83;判準由握著兩邊的 SelectMenu 掛):
          // 開啟時焦點搬進浮層(不可搜尋 → cmdk 殼;可搜尋 → 欄位內的搜尋框)不算離開,consumer 的 onBlur(規則 2 的驗證)只在真的離開時跑一次 ——
          // 從觸發欄位離開、從浮層直接離開(開著點空白處 / 點下一格 / 按 Tab)、握著焦點的搜尋框隨收起卸載,都算(2026-10-21 r1b fields F1)。
          // 2026-10-01 前一開清單就 blur,必填錯誤在還沒選任何東西時就長出來(實測)。離開時也讓「已移除『X』」退場(select-menu-removal-status.tsx (b))
          onFieldBlur={(event) => {
            clearRemoval()
            // 轉型:SelectProps 的 onBlur 沿用 <select> 的事件型別(手機原生分支共用),桌機觸發欄位是 div(68d7860d 加,2026-10-14 複查)
            ;(onBlurProp as unknown as ((event: React.FocusEvent<HTMLDivElement>) => void) | undefined)?.(event)
          }}
          // 只有搜尋框在觸發欄位時才需要(不可打字時焦點在浮層裡,Command 自己寫好清單的 aria-activedescendant)
          onActiveOptionChange={searchable ? onActiveOptionChange : undefined}
          renderLabel={renderLabel}
          onOpenAutoFocus={searchable ? (e) => { e.preventDefault(); inputRef.current?.focus() } : undefined}
        >
          <TooltipTrigger asChild>
            {trigger}
          </TooltipTrigger>
        </SelectMenu>
        <TooltipContent>{triggerTooltipActive ? selectedLabel : null}</TooltipContent>
      </Tooltip>
    )
  }
)
CustomSelect.displayName = 'CustomSelect'

// ── Public component（自動偵測 mobile / desktop）──────────────────────────────

const Select = React.forwardRef<HTMLSelectElement | HTMLDivElement, SelectProps>(
  (props, ref) => {
    const isMobile = useIsTouchDevice()

    if (isMobile) {
      return <NativeSelect ref={ref as React.Ref<HTMLSelectElement>} {...props} />
    }

    return <CustomSelect ref={ref as React.Ref<HTMLDivElement>} {...props} />
  }
)
Select.displayName = 'Select'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const selectMeta = {
  component: 'Select',
  family: 4,
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — trigger 走 Field chrome、menu row 走 MenuItem(其 meta 無 active)(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

export { Select }
