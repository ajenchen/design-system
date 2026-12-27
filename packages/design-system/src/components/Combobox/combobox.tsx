// code-quality-allow: file-size — Combobox 含 CustomCombobox / ReadonlyMultiSelect / ComboboxTagStack + 共用 helpers(單行 Tag 列的量測 2026-10-13 已抽到 ../OverflowIndicator/overflow-tag-list.tsx);CustomCombobox 的觸發欄位、鍵盤與搜尋框共用同一組 state / ref,拆檔要把十幾個 ref 與 handler 跨檔傳遞。
import * as React from 'react'
import { flushSync } from 'react-dom'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { useKnownOptions } from '@/design-system/hooks/use-known-options'
import { ChevronDown, Search } from 'lucide-react'
import { ProgressRing } from '@/design-system/components/CircularProgress/progress-ring'
import { cn } from '@/lib/utils'
import { overlayIndicatorMotion } from '@/design-system/tokens/motion/overlay-indicator-motion'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import { readonlyTabStopProps, readonlyFieldAria, type ReadonlyFieldAria, fieldWrapperStyles, fieldWidthVariant, fieldWidthStyle, bareInputStyles, nakedCellRowModeAlign, nakedCellTagAreaInsetView, nakedCellTagAreaInsetEdit, fieldDisplayTextClass, fieldTagInsetX, fieldTagInsetY, FIELD_TEXT_ENTRY_CURSOR } from '@/design-system/components/Field/field-wrapper'
import { FieldClearButton } from '@/design-system/components/Field/field-clear-button'
import { useFieldContext, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid, useFieldEmptyDisplay, fieldEmptyColorClass, FIELD_DISABLED_TAG_CLASS } from '@/design-system/components/Field/field-context'
import { TAG_HEIGHT_PX, Tag } from '@/design-system/components/Tag/tag'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useFieldFocusTruncated, useTruncated } from '@/design-system/hooks/use-truncated'
import { OverflowTagList, TAG_ROW_CONTAINER_CLASS, TAG_ROW_GAP_PX } from '@/design-system/components/OverflowIndicator/overflow-tag-list'
import { SelectMenu, forwardKeyToListbox, useActiveDescendant, moveHighlightToFirst, isRemoveLastValueKey, routeTypingToSearch, toSelectMenuOption, type SelectMenuProps, type SelectMenuOption, type SelectMenuGroupConfig } from '@/design-system/components/SelectMenu/select-menu'
import { RemovalStatus, removalValueKey, useRemovalAnnouncement } from '@/design-system/components/SelectMenu/select-menu-removal-status'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { applyListboxRelation, type CommandActiveOption } from '@/design-system/components/Command/command'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { keepFieldFocusOnPointerPress } from '@/design-system/lib/pointer-press'
import { fieldOpenProps } from '@/design-system/lib/composite-field-focus'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

// ── constants ───────────────────────────────────────────────────────────────
// Tag 列間距:與單行 Tag 列(overflow-tag-list.tsx)同一個值
const GAP = TAG_ROW_GAP_PX

// 非-wrap tag 列 clip SSOT(3-path 共用:OverflowTagList base / readonly / custom edit;native edit 2026-09-18 隨原生觸控路徑移除):
// 2026-05-18 F2 以 overflow-hidden 修「窄容器 tags 水平越界蓋 chevron / +N」,但雙軸 hidden 副作用
// 是垂直同裁 — PeoplePicker stack hover 的 AvatarDismissOverlay(「-top-px」 + 2px ring,
// person-display.tsx v15.15,早於 F2)上緣被切(user 2026-08-05 指出曾經沒有這問題 = F2 前確實沒有)。
// 雙贏 = overflow-x-clip:水平維持 clip(F2 bug 不回歸;`clip` 不建 scroll container),垂直 visible
// (overlay / avatar ring 完整)。**不可**改 overflow-x-hidden:單軸 hidden 令另一軸 visible 計算成
// auto → 生 scroll container,垂直反而可捲。
const tagRowOverflowClass = 'overflow-x-clip'
/**
 * 單行 Tag 列的裁切邊往外推一個焦點框的寬(外描邊 = `--stack-gap` 2px 縫 + 2px 線):負外距撐大盒子、等量內距把內容推回原位,
 * 內容框的位置與寬度不變(useOverflowCount / 頭像堆疊公式量的都是扣掉內距的內容寬),只有裁切邊外移 ——
 * 第一顆人員標籤 / 頭像的左框、最後的「+N」右框不再被這一層 `overflow-x-clip` 裁掉(2026-10-21 r1b R1b-DT3:9 則 story)。
 * `ds-canonical/references/focus-canonical.md`「正當障礙」:這一層裁切是為了擋 Tag 往右越界蓋到箭頭,框的那 4px 落在欄位自己的內距 /
 * 與箭頭之間的 gap 裡 —— 不是正當障礙,修 wrapper、框照樣往外(view 與 edit 兩條單行路徑同一個常數)。
 */
const tagRowFocusRoomClass = '-mx-[calc(var(--stack-gap)_+_2px)] px-[calc(var(--stack-gap)_+_2px)]'
/** 只有一個標籤:放不下時先伸進上面那 4px 留位、離箭頭還有 4px,再不夠才截字;放得下時那 4px 照樣空著(同 0.1.0-beta.167)。停用的箭頭本來就只隔 4px,不伸;
 *  唯讀右邊沒有箭頭,可以伸到離外框 4px,跟左邊一樣 */
const soleTagRoomClass = "-me-[calc(var(--stack-gap)_+_2px)] after:w-[calc(var(--stack-gap)_+_2px)] after:shrink-[99999] after:content-['']"
const soleTagReadonlyRoomClass = "-me-[calc(var(--field-px)-3px)] after:w-[calc(var(--field-px)-3px)] after:shrink-[99999] after:content-['']"

// Tag 四邊內距的單一來源在 field-wrapper.tsx(`fieldTagInsetX` / `fieldTagInsetY`),Select 共用;理由與公式見該處。
const tagPadding = fieldTagInsetX
const tagPaddingY = fieldTagInsetY

/**
 * 欄位內搜尋框(`searchIn='trigger'`)的寬度量尺:一顆看不見的 span,內容 = 打的字 + 一個空白(插入點的位置),
 * 撐出搜尋框的最小寬(規則 combobox.spec.md「欄位內搜尋框的寬度」)。單行(+N)模式的兩條算法都讀它,給搜尋框留位:
 * DOM 量測(`../OverflowIndicator/overflow-tag-list.tsx` `useOverflowCount`,2026-10-13 起住那裡)與 PeoplePicker 頭像堆疊的公式(people-picker.tsx)—— 同一個屬性、同一支找法(`findInlineSearchMirror`)。
 */
const INLINE_SEARCH_MIRROR_ATTR = 'data-inline-search-mirror'
/**
 * @internal 欄位內搜尋框的量尺(找不到 = 沒有欄位內搜尋框)。它的寬 = 搜尋框此刻要的寬(打的字 + 插入點):
 * 量尺用 `justify-self: start`,寬就是字寬、不被格子拉寬。呼叫端量它的寬、也用 ResizeObserver 觀察它(打字會變寬)。
 */
export function findInlineSearchMirror(root: ParentNode | null | undefined): HTMLElement | null {
  return root?.querySelector<HTMLElement>(`[${INLINE_SEARCH_MIRROR_ATTR}]`) ?? null
}

/**
 * Combobox option schema(2026-05-10 post-Issue-4 audit unify):**explicit extends
 * SelectMenuOption(primitive SSOT)** — 避免重蹈先前 PeoplePicker 改壞的 wrapper schema drift。
 *
 * Why `extends SelectMenuOption`(per user 要求全盤檢查,避免下次又改壞或偏移):
 *   原 `interface ComboboxOption { value: string; label: string }` 是 weak schema,跟 Select 的
 *   `ComboboxOption`(同名)雙重宣告但欄位不同 → TypeScript 不抓(同名 interface 在不同 file
 *   各 export,consumer import 到哪個版本看 import path)→ schema drift。
 *   PeoplePicker multi-mode 走 Combobox 路徑,dropdown menu rows lose avatar / description —
 *   user 看到 single mode 有 avatar、multi mode 沒 avatar 的不一致。
 *
 * Fix(post-Issue-4 follow-up):extend SelectMenuOption → 全 primitive surface 自動繼承。
 * Wrapper-only field 都沒有 → empty body interface(future 加 wrapper-only field 加在此處)。
 * `menuOptions` mapping(below)經 `toSelectMenuOption`(select-menu.tsx 鍵表 + 型別斷言)逐鍵轉發全 SelectMenuOption surface(2026-11-26 起;之前手寫一份漏 iconClassName)。
 *
 * Hook `check_wrapper_primitive_schema_drift.sh`(M30;寫入當下跑的 governance-context-or-block hook:同名 `XxxOption`
 * 沒 extends 另一個 Option 型別 → 擋;手寫 SelectMenuOption 物件字面值、沒經 `toSelectMenuOption` → 提醒)。
 */
export interface ComboboxOption extends SelectMenuOption {
  // (no wrapper-only fields yet — kept for future扩 + same-name SSOT cross-wrapper)
}

/** 「+N」形狀(公開 prop `overflowShape` 的型別;與 overflow-tag-list.tsx `OverflowTagShape` 同一組值) */
type ComboboxOverflowShape = 'circle' | 'tag'

// ── Internal tag-stack renderer (consumed by ReadonlyMultiSelect / mode='view') ───
//
// Phase B2(2026-05-05):原 ComboboxDisplay sub-component 已 retire,改 inline `<Combobox mode="view">`。
// 本 helper 只負責 tag-stack 內容渲染(OverflowTagList 消費),不包 Field wrapper。
function ComboboxTagStack({
  value, options, tagSize = 'md', wrap = false, bare = false, alone = false, refit, mode, tagRenderer, renderHiddenTag,
}: {
  value?: string[] | null; options?: ComboboxOption[]; tagSize?: 'sm' | 'md' | 'lg'
  /** true = 不自己包一層:呼叫端的欄位外框就是 Tag 列的容器(唯讀 / 停用欄位) */
  wrap?: boolean; bare?: boolean; refit?: string; mode: FieldMode
  /** 檢視、沒有欄位外框:外面再包一層給墊片放(lib/hug-room.ts `partsOf`)。表格格子的寬 = 欄寬,不必 */
  alone?: boolean
} & Pick<ComboboxProps, 'tagRenderer' | 'renderHiddenTag'>) {
  const disabled = mode === 'disabled'
  const emptyDisplay = useFieldEmptyDisplay()
  if (!value || value.length === 0) return <span className={fieldEmptyColorClass(disabled ? 'disabled' : 'view')}>{emptyDisplay}</span>
  const items = value.map(v => ({ value: v, label: options?.find(o => o.value === v)?.label ?? v }))
  const disabledClass = disabled ? FIELD_DISABLED_TAG_CLASS : undefined

  const content = (
    <OverflowTagList refit={refit} items={items} size={tagSize} wrap={wrap}
      tagWrapperClassName={items.length > 1 || disabled ? undefined : mode === 'readonly' ? soleTagReadonlyRoomClass : soleTagRoomClass}
      // 2026-05-18 7B' fix(per user 拍板「執行」+ Codex Round 3 共識)— 移除 `unbounded`,Tag 回預設
      // 「max-w-40」 cap(160px)+ 內建 `[data-tag-text] truncate min-w-0` 自帶 ellipsis。原 unbounded 是
      // 「cell-as-input narrow cell < 160px」設計(Tag 的 `unbounded` 說明),但 generic Combobox tag display
      // 應走 Tag canonical cap-with-ellipsis(per `data-table.spec.md`「十一、Cell 單行截斷原則」「Tag 文字內部 truncate;
      // multiSelect 動態 +N」+ `data-table.spec.md`「禁止事項」「Tag 不可被外層 overflow-hidden 裁掉邊框」)。
      // Trade-off:長 tag 觸發 +N 提前(160 + gap + overflowW > available 較 quick)— acceptable per user。
      // Round 2 dynamic slot maxWidth 提案經 user + codex 共識撤回(3 chicken-and-egg fatal,KISS 勝)。
      // consumer 的 tagRenderer 四態同一支(field-controls.spec.md「共享 contract」(a));這三態不能移除 → onRemove 是 undefined,× 自然不畫
      renderTag={(item) => tagRenderer
        ? tagRenderer(item, undefined, { searchActive: false, mode })
        : <Tag size={tagSize} className={disabledClass}>{item.label}</Tag>}
      renderHiddenTag={renderHiddenTag} />
  )

  if (bare) return content
  // 2026-05-05 v9 fix(Bug 4):view path 內 wrapper 必須 `flex-1 min-w-0`,否則在 cell flex
  // parent 下不認領完整可用寬度 → OverflowTagList 量得寬度小於 edit path → 顯 `+N` 多於 edit。
  // edit path tagAreaRef wrapper 已是 `flex-1 min-w-0`(CustomCombobox),
  // view 必對稱才 SSOT。
  // 2026-05-15 F1 Q3 fix(per user round 3 指出單人選取時 Tag 越界蓋住 indicator):
  // `overflow-visible` → `overflow-hidden` 讓 narrow cell width 強制 clip(Tag 內建 truncate
  // 處理 text ellipsis,stack 「-ml-0.5」 負 margin 在 wrapper 內不受影響)。對齊
  // `data-table.spec.md`「十一、Cell 單行截斷原則」(空間不足一律 ellipsis,不硬裁)。
  // (2026-05-14 nakedCellRowModeAlign 同保留 — DataTable 比一行高的列裡的 cell first-line align canonical。)
  // TAG_ROW_CONTAINER_CLASS:`relative` =「+N」量尺的定位容器、`isolate` = Tag 的疊放值只在這一列裡比(OverflowTagList 檔頭)
  const row = ( // 表格自動行高的格裡:整區只佔第一行盒的高(nakedCellTagAreaInsetView;單列 / 換行第一列的 Tag 都在第一行中線,不把列撐高)
    <div className={cn(TAG_ROW_CONTAINER_CLASS, 'flex-1 min-w-0 flex items-center', nakedCellRowModeAlign, nakedCellTagAreaInsetView[tagSize], wrap ? 'flex-wrap' : cn((items.length > 1 || mode !== 'readonly') && tagRowOverflowClass, tagRowFocusRoomClass))} style={{ gap: GAP }}>
      {content}
    </div>
  )
  // 一個標籤不收「+N」,沒人替它守最窄寬:照內容要寬,太窄時標籤自己截短(同檢視的人員)
  return alone ? <div data-overflow-host="" className={cn('flex min-w-0', value.length > 1 ? 'flex-1' : 'w-full max-w-max me-auto')}>{row}</div> : row
}

// ── Types ───────────────────────────────────────────────────────────────────

/**
 * 欄位上「值」此刻的顯示狀態 —— `tagRenderer` 的第三個參數(2026-10-07,待辦總帳 K4)。
 * `searchActive`:欄位內搜尋框開著(`searchIn='trigger'` + 清單打開)。此刻值裡**用文字畫的部分**讓位給搜尋框,有框的東西(Tag、頭像)留著
 * (people-picker.spec.md §C「open + inline-search」列:多人只選 1 位時名字的位置換成插入點;「不限」同一條由本元件自己做,
 * select-menu-unrestricted.spec.md「欄位顯示」)。PeoplePicker 多人頭像堆疊用它把「頭像 + 名字」換成「頭像 + 空出名字的位置」(插入點就在原本名字那條線)。
 * `mode`:欄位此刻的模式(2026-12-23)。四種模式都呼叫同一支 `tagRenderer`,要在停用時把自己的標籤變灰就看它。
 */
export interface ComboboxTagRenderState {
  searchActive: boolean
  mode: FieldMode
}

export interface ComboboxProps {
  // ── 表單接線(`<Combobox {...form.getInputProps('tags')} />`;同 Select 的 allowlist 做法,只承諾真的有實作出口的屬性)──
  // 為什麼、修前的狀況與總帳編號住 combobox.spec.md「表單整合」與 form-validation.spec.md v1 邊界 (a);這裡的 JSDoc 只寫 consumer 要知道的事
  // (它會原樣出現在 Storybook 的屬性表)。
  /** 表單欄位名稱(`useFormValidation` 規則 8 以它定位、聚焦;掛在可聚焦的觸發區上)。 */
  name?: string
  /** 觸發區的 id(預設沿用 Field 給的 id)。 */
  id?: string
  /** 焦點進入觸發區時呼叫。 */
  onFocus?: React.FocusEventHandler<HTMLDivElement>
  /** 焦點真的離開欄位時呼叫一次(移進自己的清單或「+N」浮出清單不算離開)。 */
  onBlur?: React.FocusEventHandler<HTMLDivElement>
  /** 觸發區的鍵盤事件;先於元件自己的導覽執行,呼叫 `preventDefault()` 就不走元件的導覽。 */
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>
  /** 覆寫觸發區的 `aria-describedby`(預設接 Field 的說明文字)。 */
  'aria-describedby'?: string
  /** 覆寫觸發區的 `aria-errormessage`(預設接 Field 的錯誤訊息)。 */
  'aria-errormessage'?: string
  /** `data-*` 轉到觸發區(同 Select)。 */
  [dataAttribute: `data-${string}`]: unknown
  mode?: FieldMode
  /** Field chrome variant. Default = context.variant ?? 'default'. Per-prop override. */
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ 數字 = 固定寬(px,窄容器裡不超出容器);chrome 與互動不變。
   *  不收 `'hug'`:值有幾個會變,放不下又要收成「+N」,依內容寬會有時貼齊、有時不貼齊;執行時還是拿到就當 `fill`。
   *  SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: Exclude<FieldWidth, 'hug'>
  error?: boolean
  size?: 'sm' | 'md' | 'lg'
  options: ComboboxOption[]
  /** 分組顯示(原樣轉給 SelectMenu `groups`,2026-11-26 產品 canary 回報 C24):option.group 對應 groups[].key。
   *  之前 `ComboboxOption` 繼承了 `group` 欄位、也轉給了 SelectMenu,卻沒有這個參數 —— group 填了等於沒用(M30(b))。
   *  何時分組、分隔線與標題的規則住 `../SelectMenu/select-menu.spec.md`「分組(group)」。 */
  groups?: SelectMenuGroupConfig[]
  value?: string[]
  onChange?: (value: string[]) => void
  /** 無值時的提示文字(`searchIn='trigger'` 時由欄位內搜尋框顯示)。Default:「選擇…」(2026-11-15 前另有舊名 `emptyPlaceholder`,已移除) */
  placeholder?: string
  className?: string
  disabled?: boolean
  wrap?: boolean
  clearable?: boolean
  /** 啟用搜尋 */
  searchable?: boolean
  /**
   * 選單清單的高度上限(轉給 SelectMenu → CommandList,2026-11-24 總帳 C9):實際上限 = min(可用高, 此值),傳再大也不超出可用高;
   * 不傳 = 半列原則的預設上限(`../Command/command.spec.md`「清單捲動上限(半列原則)」)。數字 = px,字串照原樣。
   */
  maxHeight?: number | string
  /**
   * 只把看得到的選項放進 DOM(原樣轉給 SelectMenu `virtualScroll`,預設 `false`)。選項上千個、清單開得慢時才開 ——
   * 頁內搜尋(⌘F)找不到沒畫出來的選項;取捨與什麼時候開:`../SelectMenu/select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」。
   */
  virtualScroll?: boolean
  /** 選單浮層的最小寬度(px,原樣轉給 SelectMenu `minWidth`,2026-11-26 產品 canary 回報 C1):**只能把下限往上拉** ——
   *  有效下限 = max(觸發欄位寬, 15rem, minWidth),傳得比預設小照預設畫(`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」;
   *  規則住 `ds-canonical/references/props-naming.md`「尺寸參數」第 8 條)。 */
  minWidth?: number
  /** 「這個值」在讀取 / 驗證 / 儲存(Field 家族 `loading` SSOT,`field-controls.spec.md`「Loading state」;2026-09-09 user 拍板
   *  收窄語意,與 Input `loading` 同義):觸發點右側、ChevronDown 左邊放列圖示尺寸的 CircularProgress(順序:
   *  清除 → 轉圈 → 箭頭)+ 觸發點 `aria-busy`;選單照常可開、可選。**不是**選項載入 —— 選項載入用 `optionsLoading`。 */
  loading?: boolean
  /** 選項清單載入中(2026-09-09 user 拍板改名自 `loading`)。Forward 給 SelectMenu SSOT:指示**只在選單內**(沒有可顯示選項時
   *  一列「載入選項中」訊息列 + listbox `aria-busy`),觸發點 / 搜尋列不轉圈;本機過濾已有選項時保留、遠端搜尋抓資料中舊選項
   *  不顯示(`select-menu.spec.md`「Loading」「遠端搜尋」)。 */
  optionsLoading?: boolean
  /** 選項清單抓失敗(轉給 SelectMenu):清單裡一列「選項載入失敗，請重試」,欄位本身不變紅(`select-menu-load-error.spec.md`)。 */
  optionsError?: SelectMenuProps['optionsError']
  /** 搜尋框位置：menu（浮層內，預設）或 trigger（inline input） */
  searchIn?: 'menu' | 'trigger'
  /** 遠端搜尋時傳 `false`:不在本機用搜尋字過濾(trigger 模式與浮層模式都不過濾)、伺服器回什麼列什麼;抓資料中(`optionsLoading`)
   *  舊結果不顯示、關鍵字空時顯示 `suggestions`;SSOT select-menu.spec.md「遠端搜尋」。傳函式 = 由產品決定哪些選項留下,例:用代碼也找得到。 */
  filterOption?: SelectMenuProps['filterOption']
  /** 搜尋字改變時回呼(含清空);遠端搜尋搭配 `filterOption={false}` + `optionsLoading`。trigger / menu 兩種搜尋位置都會回呼。 */
  onSearchChange?: (value: string) => void
  /** 遠端搜尋、關鍵字空時顯示的建議清單(部分選項;DS 自動包成「建議」群組,讓使用者知道選項不只這幾筆)。只在 `filterOption={false}`
   *  生效;SSOT `select-menu.spec.md`「Suggestions」。 */
  suggestions?: ComboboxOption[]
  /** 建議群組標題(預設「建議」;forward 給 SelectMenu) */
  suggestionsLabel?: string
  /** 遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列文案(預設「輸入關鍵字搜尋」;forward 給 SelectMenu) */
  searchHintText?: string
  /** 搜尋框 placeholder（未有選項時顯示)。Default: 「搜尋…」 */
  searchPlaceholder?: string
  /** 搜尋框 accessible name 的退路(Default:「搜尋選項」)。浮層內搜尋框(`searchIn='menu'`)用它;欄位內搜尋框(`searchIn='trigger'`)
   *  有欄位名稱(Field label / `aria-label`)時用欄位名稱(同 Select 欄位內搜尋框),兩者都沒有才用它(2026-10-21) */
  searchAriaLabel?: string
  /** 沒有任何可選項目時的訊息:選項是空的,或搜尋沒有結果(2026-07-04 Q4 拍板接線)— forward SelectMenu primitive SSOT(default「沒有選項」) */
  emptyText?: string
  /** 多選 footer 全選按鈕文字 —— 還沒全選時(2026-09-17 補轉發:原本 SelectMenu 有這個 prop 但沒有任何 wrapper 傳下去,
   *  等於 Combobox / PeoplePicker / DataTable 的使用者永遠改不了文案);default「全選」 */
  selectAllLabel?: string
  /** 多選 footer 全選按鈕文字 —— 已全選時,點下去取消(停用而已選的留著);default「取消全選」 */
  deselectAllLabel?: string
  /**
   * 多選:在清單最上面加一列「不限」。**預設關**,由消費端自行開啟(轉發給 `SelectMenu`,
   * 完整語意與「何時該開」見 `../SelectMenu/select-menu-unrestricted.spec.md`)。
   * 只選「不限」時,欄位不渲 Tag,改走**一般已填值**的純文字路徑(與單選欄位同一種樣式)。
   */
  unrestricted?: boolean
  /** 「不限」那一列與欄位上顯示的文字(同一個來源)。預設「不限」。 */
  unrestrictedLabel?: string
  /** 「不限」在 value 陣列裡的保留值。預設 `__unrestricted__`。 */
  unrestrictedValue?: string
  /** 可建立新選項(creatable tag,2026-07-18 user 拍板 forward)—— 搜尋非空且無完全同名既有選項時,
   *  dropdown 顯 create row(Plus + `createLabel`);forward 給底層 SelectMenu(邏輯/顯示/互動 SSOT 住在 SelectMenu)。
   *  需可搜尋(要打字);不分裝置同一條路徑。 */
  creatable?: boolean
  /** 建立新選項 callback(forward SelectMenu `onCreate`)。 */
  onCreate?: (value: string) => void
  /** create row 文字格式(forward SelectMenu `createLabel`,預設「直接使用「{query}」」)。 */
  createLabel?: (query: string) => string
  /** a11y:無 Field wrapper 時提供 role='combobox' 的 accessible name(axe aria-input-field-name) */
  'aria-label'?: string
  /** Initial open state(uncontrolled)— 對齊 Select.defaultOpen / Radix Popover canonical。
   *  DataTable cell-as-input 1-step open 用 */
  defaultOpen?: boolean
  /** open state 變更 callback。DataTable cell-as-input 用:open=false → cell exit edit */
  onOpenChange?: (open: boolean) => void
  /**
   * Selected tag pill 客製 render(2026-05-07 v15.5)。
   *
   * 設了 → 每個 selected tag pill 走 consumer 提供的 ReactNode(收 item={value, label}
   * + onRemove,consumer 自己組 onRemove);沒設 → 走預設 `<Tag>` text-only pill。
   * 可編輯、唯讀、停用、純顯示四種模式都用它;只有可編輯、而且那個選項沒停用時收得到 `onRemove`,其餘是 undefined(原樣傳給 `<Tag onRemove>` 就不畫 ×)。
   *
   * 用例:PeoplePicker(multi)用此 slot 把 selected tag 換成 avatar + name pill,而非
   * 純文字 Tag。對齊 PeoplePicker = Combobox wrapper SSOT。
   */
  tagRenderer?: (item: { value: string; label: string }, onRemove: (() => void) | undefined, state: ComboboxTagRenderState) => React.ReactNode
  /**
   * 2026-05-14 I4 fix:Optional renderer for hidden items in `+N` overflow popover
   * (對齊 view path MultiPersonDisplay overflow popover 含 avatar SSOT)。PeoplePicker stack
   * pass 此 prop 讓 hidden items 顯 avatar + name(同 view path)。預設
   * `<Tag>{label}</Tag>` 純文字(一般選項只有文字標籤)。
   * **移除一律用第二個參數 `onRemove`**(2026-09-30;不能移除的那一項是 undefined):它走與欄位上 Tag 相同的移除路徑(焦點接力 → onChange),
   * 自己呼叫 onChange 會跳過焦點接力 —— 焦點在被移除的 × 上時掉到 body(PeoplePicker 修前實測)。
   */
  renderHiddenTag?: (item: { value: string; label: string }, onRemove: (() => void) | undefined) => React.ReactNode
  /**
   * @internal PeoplePicker stack wrapper 內部協議 — end-user 勿用(measurement-layer hook)。
   *
   * Optional class merged into each tag's outer measurement wrapper (2026-05-07 v15.13)。
   * Stack avatar 模式用此 hook point 達成 sibling-level overlap (「-ml-0.5」) + group selector
   * (`group/avatar`)— 既保留 Combobox 必要 measurement wrapper,又讓 dismiss/overlap 視覺生效。
   */
  tagWrapperClassName?: string
  /**
   * @internal PeoplePicker 內部協議 — end-user 勿用(2026-10-07,待辦總帳 K4 驗證回報)。
   * `tagRenderer` 在欄位內搜尋框開著(`ComboboxTagRenderState.searchActive`)時**讓位**出去的那段文字 —— PeoplePicker 多人只選 1 位時是那個人的名字
   * (people-picker.spec.md §C open + inline-search 列)。名字讓位之後,它原本佔的寬併進搜尋框那一格(看不見的量尺),
   * 欄寬因此不因打開而變、打的字沒超過名字之前也不變;沒有這一格時寬跟著內容走的欄位(外層貼齊內容)一打開就縮(實測 154.92 → 85.8px)。
   * 只在 `tagRenderer` 真的讓位時傳(PeoplePicker 用同一個判斷式決定兩件事);不讓位的 Tag(有框)不傳。
   */
  yieldedTagText?: string
  /** @internal PeoplePicker 內部協議 — end-user 勿用。已選的項目自己帶的字(同 Select `selectedOptions`)。 */
  selectedOptions?: ComboboxOption[]
  /** @internal PeoplePicker stack wrapper 內部協議 — end-user 勿用(measurement-layer hook)。
   *  2026-05-16:overflow chip wrapper 套此 class(對齊 tagWrapperClassName)。Stack 模式
   *  pass `「-ml-0.5」 first:ml-0` 讓 chip 跟 avatar 同 overlap step,物理上 chip = 1 個 slot 不
   *  外加 24px。Default undefined = chip 不 overlap(text-tag mode 等)。*/
  overflowWrapperClassName?: string
  /**
   * Tag area gap in px (2026-05-07 v15.13)。預設 4(pill mode 標準 spacing)。
   * Stack avatar 模式傳 0,讓 `tagWrapperClassName` 的 `-ml-[var(--avatar-stack-overlap)]` negative margin 生效
   * (CSS `gap` 套在 flex container 上會強制 sibling spacing,蓋過 negative margin)。
   * **Q2 known tradeoff**:0 後 `useOverflowCount`(`../OverflowIndicator/overflow-tag-list.tsx`)仍按每顆 Tag 的寬(`[data-tag-root]`
   * getBoundingClientRect)累加、不含 overlap 補償 → +N 偏保守。當前接受;若需精準可 future 加 `overlapPx` 補償邏輯。
   * (PeoplePicker 頭像堆疊實際走 `visibleCountOverride` 公式,不經這條量測。)
   *
   * @internal PeoplePicker stack wrapper 內部協議 — end-user 勿用(measurement-layer hook)。
   */
  tagAreaGapPx?: number
  /**
   * tagAreaRef container 左 paddingLeft(px,2026-05-12 加,for PeoplePicker Avatar inset)。
   * Default undefined = no extra padding(Field wrapper `tagPadding[size]` calc 公式自然 inset)。
   * 設值時 tagAreaRef 增 `style.paddingLeft`,**`useOverflowCount`(`../OverflowIndicator/overflow-tag-list.tsx`)的可用寬 = 容器寬
   * (getBoundingClientRect,小數 px)− 左右 padding − 左右 border,自動 include**(`parseFloat(cs.paddingLeft)` 從 container CSS 抓)
   * → width calc 不漂移,無 side-effect。
   *
   * @internal PeoplePicker stack wrapper 內部協議 — 目前無 active consumer(PeoplePicker 傳 undefined),保留供未來精準 padding;新 consumer 請先評估。
   *
   * **2026-05-13 v2 deprecate path**:原 PeoplePicker pass `{8}` 假設「Combobox tagPadding=4px,4+8=12」
   * 但 `tagPadding[size]` 是 density-dependent calc `(field-height − 2px − tag-height) / 2`(3/3/5;SSOT field-wrapper.tsx fieldTagInsetX,2026-09-15 更正:舊註解寫 icon-size 是錯的),只在 md size +
   * default density 才 = 4px;其他 size/density 漂 6/8px → 4+8=12 公式破。改 PeoplePicker 直接 inject
   * `!px-[var(--field-px)]` className 到 Combobox Field wrapper(per people-picker.spec.md「Avatar 左 inset SSOT」),`tagAreaPaddingLeftPx`
   * 走 undefined。Future 仍保留此 prop 給其他 consumer 精準調整 padding,但 PeoplePicker 已不再用。
   */
  tagAreaPaddingLeftPx?: number
  /**
   * Overflow indicator (+N) 形狀(2026-05-12 Round 7,opt-in 給 avatar stack consumer):
   * - `'tag'`(default)— 矩形 chip(Combobox 文字 tag default)
   * - `'circle'`(opt-in)— 圓形 avatar-shape(PeoplePicker stack 用)
   */
  overflowShape?: ComboboxOverflowShape
  /**
   * @internal PeoplePicker stack wrapper 內部協議 — end-user 勿用(measurement-layer override)。
   *
   * 2026-05-15 Bug 3 fix:override visible count via formula-based primitive(opt-in;default 走
   * DOM-based `useOverflowCount`)。PeoplePicker stack mode 用 `avatar-stack-overflow` primitive
   * deterministic formula 計算 visible count,forward 給 Combobox bypass DOM offsetWidth
   * measurement,避免 dual-algorithm drift。對齊 user 要求的 SSOT:同 cell width 同 overflow 判斷。
   */
  visibleCountOverride?: number
  /**
   * Display 是否渲 ChevronDown + Field naked wrapper(D-path opt-in,2026-05-08)
   * — DataTable cell view↔edit 像素級對齊用。預設 false(檢視態只畫值:裸 tag stack,不畫欄位外框 / 箭頭;
   *   理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * 設 true 時 view 走 fieldWrapperStyles(naked variant)+ ItemSuffix ChevronDown,
   * 與 edit 同 DOM 結構,消除 Layer-B padding mismatch。
   */
  showDisplayEndIcon?: boolean
}

// 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反)
const getIconSize = (size: string) => ICON_SIZE[size as 'sm' | 'md' | 'lg']

// ── Shared readonly/disabled/view render ─────────────────────────────────

function ReadonlyMultiSelect({
  mode, variant: variantProp, width, size, options, value, wrap, className, showDisplayEndIcon = false,
  unrestricted = false, unrestrictedLabel, unrestrictedValue = '__unrestricted__',
  ariaLabel, labelledBy, id, aria, tagRenderer, renderHiddenTag,
}: Pick<ComboboxProps, 'mode' | 'width' | 'size' | 'options' | 'value' | 'wrap' | 'className' | 'showDisplayEndIcon' | 'unrestricted' | 'unrestrictedValue' | 'tagRenderer' | 'renderHiddenTag'> & {
  /** 「不限」的字:唯一呼叫端 CustomCombobox 已解析好(prop → I18nProvider `combobox.unrestrictedLabel` → 預設)才傳進來 */
  unrestrictedLabel: string
  /** @internal 2026-07-14 API 策展 E:內部 render helper 吃 FieldVariantInternal(naked 由 cell-registry 通道傳入)*/
  variant?: FieldVariantInternal
  /** consumer 的 aria-label(唯讀 tab stop 的名稱;沒傳時接 Field 標籤) */
  ariaLabel?: string
  /** 名字接到哪(CustomCombobox 算好:沒有 aria-label 時接 Field 標籤) */
  labelledBy?: string
  /** 與編輯態的觸發欄位同一個 id(CustomCombobox 算好) */
  id?: string
  /** 唯讀外殼念的說明、錯誤、必填(CustomCombobox 算好) */
  aria?: ReadonlyFieldAria
}) {
  const resolvedMode = mode ?? 'readonly'
  // 唯讀 = 可 Tab、不可開(field-controls.spec.md「Focus 行為」readonly 那段);view / disabled 只帶 id
  const readonlyStop = readonlyTabStopProps(resolvedMode, 'combobox', { ariaLabel, labelledBy, id, aria })
  const emptyDisplay = useFieldEmptyDisplay()
  const variant = variantProp ?? 'default'
  const sz = size ?? 'md'
  const iconSize = sz === 'lg' ? 20 : 16
  const tagHeight = TAG_HEIGHT_PX[sz]
  // 只選了「不限」時不渲 Tag —— 走**一般已填值**那條純文字路徑(2026-09-18 user 拍板)。
  // 互斥保證它只會單獨存在,所以判斷就是「陣列裡只有它」。
  const isUnrestrictedOnly = unrestricted && (value?.length ?? 0) === 1 && value?.[0] === unrestrictedValue
  const hasTags = (value?.length ?? 0) > 0 && !isUnrestrictedOnly

  // mode='view'(Phase B2 2026-05-05):純內容輸出 — tag stack 不包 Field wrapper / 不 reserve 高度。
  //   對齊原 ComboboxDisplay sub-component(retired)。
  //   Opt-in(showDisplayEndIcon=true,2026-05-08 D-path):Field naked wrapper + ItemSuffix ChevronDown,
  //   與 edit 同結構消除 cell view↔edit 像素偏移(Layer-B padding mismatch)。
  if (resolvedMode === 'view') {
    if (!showDisplayEndIcon) {
      // 2026-05-14 I2 fix(spec contract (e) view typography canonical):empty bare span 套
      // `fieldDisplayTextClass(sz)`(sm/md→text-body,lg→text-body-lg)— 對齊跨 Field family 統一。
      // 「不限」與 placeholder 共用同一顆 span、同一個字級與位置,**唯一差別是不套那層灰**
      // (`Select` 單選欄位就是這樣寫的,select.tsx `CustomSelectTriggerContent` 純文字那一支 `!value && 'text-fg-muted'`;字級 SSOT `field-wrapper.tsx` `fieldDisplayTextClass`)。
      // 放不下時單行截斷、滑過看全文(TruncatedText;單選欄位純顯示同一支,select.tsx)。
      if (isUnrestrictedOnly) return <TruncatedText className={cn(fieldDisplayTextClass(sz), className)}>{unrestrictedLabel}</TruncatedText>
      if (!hasTags) return <span className={cn(fieldDisplayTextClass(sz), fieldEmptyColorClass(resolvedMode), className)}>{emptyDisplay}</span>
      return (
        <ComboboxTagStack alone={!wrap && variant !== 'naked'} value={value} options={options} tagSize={sz} wrap={wrap} mode={resolvedMode} tagRenderer={tagRenderer} renderHiddenTag={renderHiddenTag} />
      )
    }
    return (
      <div
        className={cn(fieldWrapperStyles({ mode: 'view', variant, width: fieldWidthVariant(width), size: sz }), hasTags && tagPadding[sz],
          // wrap 幾何跟 edit / readonly / disabled 全 mode 一致(2026-09-15 補漏):items-start + 同一個內距公式 + 高度放開,
          // 否則 view 態 wrap 的 tag 會被固定的 h-field-* 裁掉;第一行 y 仍 = 單行 y(field.spec.md「Control area:Inline vs Block」中線錨在 field-height/2)。
          hasTags && wrap && cn('items-start', tagPaddingY[sz]), className)}
        style={fieldWidthStyle(width, hasTags ? { paddingRight: 'var(--field-px)', ...(wrap ? { height: 'auto' } : undefined) } : undefined)}
        data-field-mode="view"
      >
        {hasTags ? (
          <ComboboxTagStack value={value} options={options} tagSize={sz} wrap={wrap} mode={resolvedMode} tagRenderer={tagRenderer} renderHiddenTag={renderHiddenTag} />
        ) : (
          isUnrestrictedOnly
            ? <TruncatedText className={cn('flex-1', fieldDisplayTextClass(sz))}>{unrestrictedLabel}</TruncatedText>
            : <span className={cn('flex-1 min-w-0', fieldEmptyColorClass(resolvedMode))}>{emptyDisplay}</span>
        )}
        {/* wrap 時 chevron 鎖第一行 tag 中線,跟 readonly(:628)/ edit 同一招(field-controls.spec.md「多行(Combobox tag wrap)垂直對齊」) */}
        <ItemSuffix className={cn('pointer-events-none', wrap && hasTags && 'self-start')} style={wrap && hasTags ? { height: tagHeight } : undefined}>
          <ChevronDown size={iconSize} className="shrink-0 text-fg-muted" aria-hidden />
        </ItemSuffix>
      </div>
    )
  }

  // 唯讀時焦點停在外框:「不限」放不下時由外框當提示的觸發點(TruncatedText `host`)
  const frame = (unrestrictedText?: React.ReactElement) => (
    <div
      className={cn(fieldWrapperStyles({ mode: resolvedMode, variant, width: fieldWidthVariant(width), size: sz }), hasTags && tagPadding[sz],
        // 欄位外框就是 Tag 列的容器(ComboboxTagStack bare):TAG_ROW_CONTAINER_CLASS(`relative` =「+N」量尺的定位容器、
        // `isolate` = Tag 的疊放值只在這一列裡比;OverflowTagList 檔頭)。換行時不經 OverflowTagList 的單行路徑,沒有疊放值也沒有量尺
        hasTags && !wrap && TAG_ROW_CONTAINER_CLASS,
        // 2026-05-18 #6A Round 1 Step 1/4(per user 拍板決策 6 選 a + codex M31 Step 5 verdict 引的是當時 combobox.tsx 第 451 行):
        // readonly/disabled path 對齊 L293 view wrapper 已 ship 的 overflow-hidden fix。
        // M10 propagation:原 overflow-visible 讓 readonly tag 越界蓋 indicator,跟 view 不對稱。
        // 2026-06-27 對齊 edit path(L598-617):wrap 時 items-start + chevron self-start/tagHeight 鎖第一行;
        // paddingRight: var(--field-px) re-assert 右緣 12px(tagPadding 對稱 calc 會吃掉右緣,跟 edit 一致)。
        // 換行幾何只在有 Tag 時成立(與上方 view 同一個判斷):空值 /「不限」沒有東西可換行,照單行欄位置中(field.spec.md「Control area:Inline vs Block」中線錨在 field-height/2)
        wrap && hasTags ? cn('flex-wrap items-start', tagPaddingY[sz]) : tagRowOverflowClass,
        // 停用:外框是 cursor-not-allowed(fieldWrapperStyles disabled compound),但裡面的 Tag 自帶 cursor-text,指到 tag 上就變回文字游標
        //(2026-09-29 全站掃出);停用的欄位整塊都是禁止符號(field-controls.spec.md「游標指引」disabled → cursor-not-allowed)
        resolvedMode === 'disabled' && '[&_*]:cursor-not-allowed',
        className)}
      style={fieldWidthStyle(width, { gap: GAP, paddingRight: 'var(--field-px)', ...(wrap && hasTags ? { height: 'auto' } : undefined) })} data-field-mode={resolvedMode}
      aria-disabled={resolvedMode === 'disabled' ? true : undefined} {...readonlyStop}>
      {hasTags ? (
        <ComboboxTagStack refit={width + resolvedMode} value={value} options={options} tagSize={sz} wrap={wrap}
          bare={wrap} mode={resolvedMode} tagRenderer={tagRenderer} renderHiddenTag={renderHiddenTag} />
      ) : (
        unrestrictedText ?? <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
      )}
      {/* 2026-06-26 類型身份 indicator:edit 顯示 / readonly 不顯示(純值、不可開下拉) / disabled 保留(fg-disabled,對齊原生 <select disabled>);naked cell 依 showDisplayEndIcon */}
      {(variant === 'naked' ? !!showDisplayEndIcon : resolvedMode === 'disabled') && (
        <ItemSuffix className={cn('pointer-events-none', wrap && hasTags && 'self-start')} style={wrap && hasTags ? { height: tagHeight } : undefined}>
          <ChevronDown size={iconSize} className={cn('shrink-0', resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted')} aria-hidden />
        </ItemSuffix>
      )}
    </div>
  )
  return !hasTags && isUnrestrictedOnly ? <TruncatedText className={fieldDisplayTextClass(sz)} host={frame}>{unrestrictedLabel}</TruncatedText> : frame()
}

// 2026-05-16 Bug A root cause fix(Claude+Codex M31 Step 5 比稿 consensus,user 指出
// 圖二 / 圖三同 180px、不同 length 卻不同 visible,跟一開始抓的問題一模一樣):
// 公開 `Combobox.forwardRef` 之前用 `(props, _ref)` 把 ref drop,內部 `CustomCombobox`
// 從未拿 ref → PeoplePicker `stackContainerRef.current` 永遠 null →
// `useLayoutEffect` early return → `visibleCountOverride` 永遠 undefined →
// Combobox 走原 internal `useOverflowCount` 60px chip fallback bug → drift。(那個 60px 頂替 2026-10-13 已拆:「+N」恆渲染、量真的寬,見 useOverflowCount。)
// Fix:internal `__triggerRef` prop(underscore = internal-only)attach root div;
// 公開 `Combobox.forwardRef` 把 `ref` forward 為 `__triggerRef`。對齊 codex DS-wide iceberg
// audit:`SelectMenu` / `DateGrid` / `Toast` 的 `_ref` 是 intentional documented(no DOM
// target);唯本處 actionable drop。
type ComboboxInternalProps = ComboboxProps & {
  __triggerRef?: React.Ref<HTMLDivElement>
}

// Tag × 移除後的焦點接力(combobox.spec.md「Tag 操作」個別移除):全 DS 一支 lib/collection-removal-focus.ts `focusAfterCollectionRemoval`
// (2026-10-01 由本檔 `focusAfterTagRemoval`、FileUpload、AgentPanel 輸入盒附件列三份收成;本檔那份是最完整的底稿:只在焦點會跟著消失時才動 + rAF 重套)。

// 轉換 ComboboxOption → SelectMenuOption:同一份 mapping 給 options 與 suggestions(2026-09-09 建議清單),不複製第二份。
// 轉換本體是全 DS 一支 `toSelectMenuOption`(select-menu.tsx,鍵表 + 型別斷言:SelectMenuOption 加欄位沒轉 → build:lib 紅)。
// 2026-11-26 前這裡手寫一份、自稱「forward 全 SelectMenuOption surface」,實際漏轉 iconClassName(workspace F 組 F4-2)。
const toMenuOption = (opt: ComboboxOption): SelectMenuOption => toSelectMenuOption(opt)

// ── Custom Combobox (desktop — consumes SelectMenu) ───────────────────

function CustomCombobox({
  mode, variant: variantProp, width, error: errorProp = false, size = 'md', options, value = [], onChange,
  placeholder: placeholderProp,
  className, disabled: disabledProp, wrap = false, clearable = false, searchable = false, maxHeight, virtualScroll, minWidth, groups, loading, optionsLoading, optionsError, searchIn = 'menu', filterOption = true, onSearchChange,
  suggestions, suggestionsLabel, searchHintText,
  // people-picker.spec.md §E(Avatar-presence → placeholder):只把預設字改經 I18nProvider,顯示規則不變
  searchPlaceholder: searchPlaceholderProp,
  searchAriaLabel: searchAriaLabelProp,
  emptyText,
  selectAllLabel,
  deselectAllLabel,
  unrestricted = false,
  unrestrictedLabel: unrestrictedLabelProp,
  unrestrictedValue = '__unrestricted__',
  creatable = false,
  onCreate,
  createLabel,
  defaultOpen = false,
  onOpenChange,
  __triggerRef,
  tagRenderer,
  renderHiddenTag,
  tagWrapperClassName,
  yieldedTagText,
  selectedOptions,
  overflowWrapperClassName,
  tagAreaGapPx,
  visibleCountOverride,
  tagAreaPaddingLeftPx,
  overflowShape,
  showDisplayEndIcon = false,
  'aria-label': ariaLabel,
  name,
  id: idProp,
  onFocus,
  onBlur: onBlurProp,
  onKeyDown: onKeyDownProp,
  'aria-describedby': ariaDescribedByProp,
  'aria-errormessage': ariaErrorMessageProp,
  ...rest
}: ComboboxInternalProps) {
  // 表單接線的 data-*(見 ComboboxProps 檔頭):其餘已具名解構,rest 只剩 data-*
  const dataAttrs = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith('data-')))
  // DS 預設字:prop → I18nProvider `combobox.<鍵>` → 預設(lib/i18n/README.md「Fallback chain」)
  // people-picker.spec.md §E(Avatar-presence → placeholder):只換預設字的來源,何時顯示 placeholder 的規則不變
  const { t } = useI18n()
  const placeholder = placeholderProp ?? t('combobox', 'placeholder', '選擇…')
  const searchPlaceholder = searchPlaceholderProp ?? t('combobox', 'searchPlaceholder', '搜尋…')
  const searchAriaLabel = searchAriaLabelProp ?? t('combobox', 'searchAriaLabel', '搜尋選項')
  const unrestrictedLabel = unrestrictedLabelProp ?? t('combobox', 'unrestrictedLabel', '不限')
  const tagAreaGap = tagAreaGapPx ?? GAP
  const fieldCtx = useFieldContext()
  const error = useResolvedFieldInvalid(errorProp)
  const disabled = useResolvedFieldDisabled(disabledProp)
  // 2026-06-08 SSOT:mode 經 useResolvedFieldMode;修 <Field mode="view"> 漏 cascade
  const resolvedMode = useResolvedFieldMode({ mode, disabled })
  // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
  const { id: controlId, labelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel }, resolvedMode !== 'view')
  const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
  const iconSize = getIconSize(size)
  const [open, setOpen] = React.useState(defaultOpen)
  const [search, setSearchState] = React.useState('')
  // 2026-09-29 exhaustive-deps:`onSearchChange` 走 ref、`setSearch` 身分固定(同 hooks/use-controllable.ts:24 的 onChangeRef 寫法)。
  // setSearch 以 `onSearchChange` 交給 SelectMenu,SelectMenu 的 setSearch 與依賴它的 effect(關閉時清空、欄位內多選挑選後清空)要它身分穩定;
  // 若跟著 consumer 的 inline 箭頭(本檔 stories 的遠端搜尋範例就是)每次父層重繪都換一個,2026-09-29 那種「effect 反覆跑 →
  // onSearchChange('') 反覆呼叫 → 範例 setOptions([]) 新陣列 → 父層再重繪」的無限迴圈就回來了(當時關閉清空的 effect 住在本檔)。
  const onSearchChangeRef = React.useRef(onSearchChange)
  onSearchChangeRef.current = onSearchChange
  const setSearch = React.useCallback((next: string) => { setSearchState(next); onSearchChangeRef.current?.(next) }, [])
  // 2026-05-12 Q3 fix:trigger 內 inline 搜尋 input ref,onOpenAutoFocus 時 explicit focus
  // 讓 user 看到 cursor 知道可 inline search(跟 Select inputRef SSOT 同模式)。
  const inputRef = React.useRef<HTMLInputElement>(null)
  // a11y: 為 listbox 容器(SelectMenu 內 PopoverContent)建立穩定 id,讓 trigger 的
  // aria-controls 能指向它(WAI-ARIA combobox pattern 要求)。React.useId 在 SSR/CSR 都穩定。
  const listboxId = React.useId()
  // +N 浮出清單(portal)也是這個欄位的零件:觸發區的 onBlur 以 id 認得它(lib/composite-field-focus.ts `extra`)
  const overflowCardId = React.useId()
  // a11y:searchIn='trigger' 搜尋框的 aria-activedescendant = 反白列 id(Command 根讀、SelectMenu 轉交,直接寫進 inputRef;
  // 機制詳 select-menu-keyboard.ts useActiveDescendant;必在 early return 前呼叫 — React #310 hook 順序)。
  const onInputActiveOptionChange = useActiveDescendant(inputRef)
  // `searchIn='trigger'` 但沒開搜尋:沒有搜尋框,焦點留在欄位本身 → 同一份關係寫在欄位上(combobox.spec.md「A11y 預設」)。
  // 清單收起時 aria-controls 還給浮層 id:那是 JSX 寫的固定值,拿掉之後 React 不會補回來。
  const fieldRef = React.useRef<HTMLDivElement>(null)
  const setFieldRef = useComposedRefs<HTMLDivElement>(fieldRef, __triggerRef)
  const onFieldActiveOptionChange = React.useCallback((active: CommandActiveOption | undefined) => {
    applyListboxRelation(fieldRef.current, active)
    if (!active) fieldRef.current?.setAttribute('aria-controls', listboxId)
  }, [listboxId])
  // Backspace 刪掉最後一個值時的讀屏播報(SelectMenu/select-menu-removal-status.tsx;必在 early return 前)。
  // 值又變了 / 焦點離開欄位就退場(同檔 (a)(b);下方 onBlur 呼叫 clearRemoval)
  const { said: removalSaid, announce: announceRemoval, clear: clearRemoval } = useRemovalAnnouncement(removalValueKey(value))
  // 搜尋框在欄位內(`searchIn='trigger'`)—— 下方恆在的輸入框、按欄位不搬焦點、aria-activedescendant 接線共用這一個判斷
  // (PeoplePicker 多選 `searchIn='trigger'` 經本元件同吃,顯示規則 people-picker.spec.md §D / §E)
  const inlineSearch = searchable && searchIn === 'trigger'
  // 搜尋框(欄位內 / 本元件浮層內)握著焦點時,按本元件的零件(Tag ×、一鍵清空 ×、Tag 本體、空白處、箭頭,以及 +N 浮出清單裡的 Tag ×)
  // **焦點不離開搜尋框**,click 照常動作(2026-09-30;規則 select-menu.spec.md「A11y 預設」Focus 段的焦點表;判準共用 lib/pointer-press.ts,
  // Select 觸發欄位同一支)。掛兩處、同一支:觸發欄位,與 +N 浮出清單(它在另一個 portal,觸發欄位的 DOM 包含判斷看不到它)。
  // 修前:浮層開著、打了關鍵字,按 Tag × → 焦點被搬到那顆 ×(Chrome 按鈕在 mousedown 就拿到焦點),之後打的字全部丟掉;
  // 按 +N 浮出清單裡的 × → 浮層內搜尋時焦點落到觸發區、PeoplePicker 落到 body(實測)。
  const keepSearchFocus = (e: React.MouseEvent<HTMLElement>) => {
    const holder = !searchable ? null : inlineSearch ? inputRef.current : document.getElementById(listboxId)?.querySelector('[cmdk-input]')
    keepFieldFocusOnPointerPress(e, holder)
  }

  // 關閉時清搜尋:由 SelectMenu 做(下方受控 `search` + `onSearchChange = setSearch`;全 DS 一份,select-menu.tsx「浮層關閉 → 清空」)

  // React #310 fix(對齊 select.tsx):以下 hooks(useMemo/useRef)必在 conditional early-return 前
  // 無條件呼叫。resolvedMode 在 edit↔非edit 切換時 hook 數量不可變動,否則 Rules of Hooks
  // violation → React #310 「rendered fewer/more hooks」crash(ReadonlyMultiSelect 用不到這些值,
  // 多算無害,對齊 select.tsx hoist pattern)。
  // 已選值的 label:呼叫端自己帶的最優先;再查 options、suggestions(2026-09-09:從建議群組選的值不在 options 裡),最後查「看過的選項」
  // (hooks/use-known-options.ts;遠端搜尋關閉後結果被清掉、值還在 → 不能退成 id)
  const findKnown = useKnownOptions([options, suggestions], (o) => o.value)
  const findOption = React.useCallback(
    (v: string) => selectedOptions?.find(o => o.value === v) ?? options.find(o => o.value === v) ?? suggestions?.find(o => o.value === v) ?? findKnown(v),
    [options, suggestions, findKnown, selectedOptions]
  )
  const items = React.useMemo(() => value.map(v => ({ value: v, label: findOption(v)?.label ?? v })), [value, findOption])
  // 停用而已選的那幾項拿不掉:Tag 沒有 ×、Backspace 跳過、一鍵清空留著(combobox.spec.md「停用而已選的那一項」)
  const locked = React.useMemo(() => new Set(value.filter(v => findOption(v)?.disabled)), [value, findOption])
  const lastRemovable = items.filter(item => !locked.has(item.value)).pop()
  // 一鍵清空 × 有拿得掉的值、或欄位內搜尋框裡有打的字就出現(2026-12-09 dptype,user 原話與規則住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」);
  // 浮層內搜尋框的字在浮層裡,欄位上的 × 不看它
  const showClear = clearable && (!!lastRemovable || (inlineSearch && search !== '')) && resolvedMode === 'edit'
  // 只選了「不限」時,欄位不渲 Tag,改走一般已填值的純文字路徑(2026-09-18 user 拍板)。
  // 互斥保證它只會單獨存在;文字用 `unrestrictedLabel`,與選單那一列**同一個來源**。
  const isUnrestrictedOnly = unrestricted && value.length === 1 && value[0] === unrestrictedValue
  // **「有沒有 Tag」只准有這一個判斷式**(2026-09-18 user 抓到的漂移根因)。
  //
  // 依據逐字在 `../Field/field-controls.spec.md`「Select 顯示模式」:
  //   「tagPadding 只在有 Tag 時才套用。Placeholder/空值狀態使用 fieldWrapper 的標準
  //     `--field-px`(`px-[var(--field-px)]`)padding,確保文字與邊框有足夠間距。」
  // `tagPadding`(= `fieldTagInsetX`,`(欄高 − 2px 邊框 − Tag 高) / 2`)的理由是**讓 Tag 四邊等距**
  //(`../Tag/tag.spec.md`「圓角與間距」+ 本 spec :279,2026-09-15 df463144),跟文字沒有關係——
  // 所以欄位裡**沒有 Tag** 的時候,它本來就不該套。
  //
  // 「只選『不限』」是第三種狀態:值非空、但不渲 Tag。上面那條規則按字面就涵蓋它(沒有 Tag)。
  // 出事的原因是這件事當時有**兩個判斷式**:唯讀路徑的內距看 `hasTags`、可編輯路徑看
  // `value.length > 0`;我新增第三種狀態時只改到渲染那一側 → 可編輯的「不限」字跑到 4px(少 9px)。
  const hasTags = value.length > 0 && !isUnrestrictedOnly
  // 「不限」的字放不下時滑過看全文:觸發點 = 整個欄位、量裡面那段字(同單選欄位 select.tsx 的觸發框;truncated-text.spec.md「兩層架構」)。
  // 欄位內搜尋時那段字不收滑鼠(點它就是點輸入處),所以觸發點不能是字自己。deps = 那段字何時掛上 / 拿掉;清單開著不出(字已讓位或變成提示)。
  const { ref: unrestrictedTextRef, isTruncated: unrestrictedTruncated } = useTruncated<HTMLSpanElement>({
    deps: [resolvedMode, inlineSearch, isUnrestrictedOnly && !(inlineSearch && search) ? unrestrictedLabel : ''],
  })
  // 只選一項、值是頭像 + 名字(PeoplePicker 給 yieldedTagText)時:鍵盤停在欄位上才由欄位出全名,滑過由名字自己出(同 select.tsx)
  const sole = useFieldFocusTruncated<HTMLDivElement>(!!tagRenderer, [open, yieldedTagText])
  const fieldTip = open ? undefined : isUnrestrictedOnly ? (unrestrictedTruncated ? unrestrictedLabel : undefined) : (sole.isTruncated ? yieldedTagText : undefined)
  // 唯讀 / 檢視 / 停用分支只拿得到 options:把已選但不在 options 裡的項補上
  const optionsForDisplay = React.useMemo(() => {
    const missing = value.map(v => (options.some(o => o.value === v) ? undefined : (suggestions?.find(o => o.value === v) ?? findKnown(v)))).filter((o): o is ComboboxOption => !!o)
    return missing.length ? [...options, ...missing] : options
  }, [options, suggestions, value, findKnown])
  const tagAreaRef = sole.ref
  const tagHeight = TAG_HEIGHT_PX[size]

  const handleRemove = (v: string) => {
    focusAfterCollectionRemoval(tagAreaRef.current, { fallback: inputRef.current ??tagAreaRef.current?.closest<HTMLElement>('[role="combobox"]') ?? null }) // owner 照 combobox.spec.md「Tag 操作 › 個別移除」:搜尋框,沒有就是欄位本身(2026-11-29 前這條退路寫在 lib 當預設,公開時搬回這裡;行為不變)
    onChange?.(value.filter(x => x !== v))
  }
  const removeAction = (v: string) => (locked.has(v) ? undefined : () => handleRemove(v))

  // 轉換 ComboboxOption → SelectMenuOption(搜尋字在欄位內時的本機過濾由 SelectMenu 依受控 search 做,2026-09-30 自本檔收回那一份)
  // 經上方 toMenuOption → `toSelectMenuOption` 逐鍵轉發全部 SelectMenuOption 欄位(2026-05-10 起的目標;2026-11-26 前漏 iconClassName)
  // — 修先前 PeoplePicker multi-mode dropdown 漏 avatar drift bug 的同一條路。
  const menuOptions: SelectMenuOption[] = React.useMemo(
    () => options.map(toMenuOption),
    [options]
  )
  const menuSuggestions: SelectMenuOption[] | undefined = React.useMemo(
    () => suggestions?.map(toMenuOption),
    [suggestions]
  )

  if (resolvedMode !== 'edit') {
    return <ReadonlyMultiSelect mode={resolvedMode} variant={variant} width={width} size={size} options={optionsForDisplay} value={value} wrap={wrap} className={className} showDisplayEndIcon={showDisplayEndIcon} unrestricted={unrestricted} unrestrictedLabel={unrestrictedLabel} unrestrictedValue={unrestrictedValue} ariaLabel={ariaLabel} labelledBy={labelledBy} id={controlId} aria={readonlyFieldAria(fieldCtx, { describedBy: ariaDescribedByProp, errorMessage: ariaErrorMessageProp, error })} tagRenderer={tagRenderer} renderHiddenTag={renderHiddenTag} />
  }

  // 欄位上值的顯示狀態(2026-10-07 待辦總帳 K4,ComboboxTagRenderState):欄位內搜尋框開著時,值裡用文字畫的部分讓位給搜尋框
  const tagState: ComboboxTagRenderState = { searchActive: inlineSearch && open, mode: resolvedMode }
  // 欄位內搜尋框閒著(換行 × 已有 Tag × 還沒打字;讓位留寬那兩種不算):不參與換列 —— 見下方搜尋框那一格的註解
  const searchCellIdle = wrap && hasTags && !search && !(tagState.searchActive && yieldedTagText)
  // 搜尋框:欄位內(恆在)/ 浮層內(打開之後才在)—— 欄位本身收到打字時把焦點交給它(K3)
  const searchBox = () => (inlineSearch ? inputRef.current : document.getElementById(listboxId)?.querySelector<HTMLInputElement>('[cmdk-input]'))

  // 值處理中的轉圈(Field 家族 loading,2026-09-09 user 拍板收窄):觸發點右側、箭頭左邊(順序:清除 → 轉圈 → 箭頭),
  // 跟 Input 的 endAction 槽同義 —— 與選單開關、選項多寡無關;選項載入的指示在選單內(optionsLoading → SelectMenu)
  const chevronEl = (
    <>
      {loading && <ProgressRing sizePx={iconSize} className="shrink-0" />}
      {/* 欄位內搜尋而且打開時(這時欄位就是搜尋框)類型身份 indicator 換成搜尋圖示、不轉、不做轉場,關上換回箭頭;只聚焦不換
          (2026-12-09 user 選「打開時換成搜尋圖示（建議）」,規則住 Field/field-controls.spec.md「下拉箭頭（Select / Combobox）與類型身份 indicator」;
          浮層內搜尋不換:浮層裡已有搜尋圖示)。照舊 aria-hidden,開關由 aria-expanded 念。
          其餘情形箭頭旋轉跟它打開的選單同一個時長與曲線(overlayIndicatorMotion;motion.spec.md「展開箭頭跟它打開的東西同步」) */}
      {inlineSearch && open
        ? <Search size={iconSize} className="shrink-0 text-fg-muted" aria-hidden />
        : <ChevronDown size={iconSize} className={cn('shrink-0 text-fg-muted', overlayIndicatorMotion(open), open && 'rotate-180')} aria-hidden />}
    </>
  )

  const trigger = (
    <div
      // 表單接線(見 ComboboxProps 檔頭):consumer 的 data-* 與 name 先 spread,元件自己的屬性 / handler 在後(handler 內先呼叫 consumer 的)
      // 轉型:div 的型別沒有 name,而 form-validation.spec.md 規則 8 以 DOM name 定位可聚焦的觸發欄位(68d7860d 加,2026-10-14 複查)
      {...(({ ...dataAttrs, name }) as unknown as React.HTMLAttributes<HTMLDivElement>)}
      {...sole.focusProps}
      ref={setFieldRef}
      id={controlId}
      role="combobox" aria-expanded={open} aria-controls={listboxId} tabIndex={0}
      // 2026-09-25 待辦總帳 B11「多選下拉(有全選)行為不變、只改宣告」:宣告的彈出型別 = 焦點實際去哪。
      // 搜尋框在觸發欄位內(searchIn='trigger')→ 焦點留在欄位、清單用 aria-activedescendant = listbox;
      // 其餘(浮層內搜尋框 / 不可打字)焦點進到浮層、Tab 在面板裡繞圈 = dialog。與下方 onOpenAutoFocus 同一個條件。
      // W3C:popup 不是 listbox 時 aria-haspopup 要寫出型別(https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L410-L411),
      // dialog 型「DOM focus moves into the dialog」(同檔 #L395)
      aria-haspopup={searchIn === 'trigger' ? 'listbox' : 'dialog'}
      aria-label={ariaLabel}
      // a11y(2026-07-14 dim-10):div-based role=combobox 的 <label for> 無效,接 FieldLabel labelId
      // (field-context.ts labelId jsDoc);consumer aria-label 優先 — 與 sibling select.tsx#CustomSelectTriggerContent 同款 guard。
      aria-labelledby={labelledBy}
      aria-invalid={error || undefined}
      // 值處理中(Field 家族 loading):跟 Input wrapper 同樣標 aria-busy(field-controls.spec.md「Loading state」)
      aria-busy={loading || undefined}
      aria-required={fieldCtx?.required || undefined}
      aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
      aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
      onFocus={onFocus}
      // consumer 的 onBlur 由 SelectMenu 的 onFieldBlur 轉(觸發區 + 清單浮層 + 「+N」浮出清單 = 同一個欄位,見下方 <SelectMenu>)
      // 全域焦點框關不關由 fieldWrapperStyles 決定(一般:關,指示是邊框轉主色;驗證錯誤:不關),這裡不另寫 —— 寫了錯誤時那一圈會被一起關掉。
      className={cn(fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error }), hasTags && tagPadding[size], 'relative cursor-pointer',
        // 換行幾何只在有 Tag 時成立(view / 唯讀兩條路徑同一個判斷):空值 /「不限」時照單行欄位置中 ——
        // 修前空值的提示字頂在上內距,比單行偏上 1.5px(md;field.spec.md「Control area:Inline vs Block」:「control 第一行內容的中線」都錨在 field-height/2)
        wrap && hasTags && cn('items-start', tagPaddingY[size]),
        // 2026-05-06 v13.3 SSOT retire:per-control `open && 'border-primary'` 移除。Field default
        // 統一處理 — 自己的浮層開著(data-field-open)= focus = 藍;2026-07-04 Q1:error 亦收進 error variant。
        className)}
      style={fieldWidthStyle(width, { paddingRight: 'var(--field-px)', ...(wrap && hasTags ? { height: 'auto' } : undefined) })}
      data-field-mode="edit" data-error={error ? '' : undefined}
      // 「自己的浮層開著」的記號(外框維持聚焦的樣子):外框自己掛、寫在 consumer 的 data-* 之後(lib/composite-field-focus.ts 檔頭「誰掛記號」)
      {...fieldOpenProps(open)}
      // 搜尋框握著焦點時按欄位上的零件,焦點不離開搜尋框(見上方 keepSearchFocus)
      onMouseDown={keepSearchFocus}
      // WAI-ARIA APG combobox 鍵盤開啟語意 — 對齊 sibling Select(select.tsx#Select 的 onKeyDown)。
      // <div role=combobox> 不像 native <button> 自動 synthesize Enter/Space click,故顯式補:
      //   Enter/Space → 開(searchable 時不攔,讓 inline search input 自行處理打字);
      //   Escape → 關;ArrowDown → 開(APG required combobox 展開鍵,僅在 closed 時攔,
      //   open 後不 preventDefault 讓方向鍵自由流向選單導覽)。
      // 純 additive:此 trigger 原無 onKeyDown,不覆寫既有 handler;open 邏輯仍走 setOpen SSOT。
      onKeyDown={(e) => {
        // consumer 先跑(getInputProps 的 Esc 回復:只在這一下歸它時 —— 浮層開著時 Radix 已用掉這一下,不回復),擋了預設就不走元件導覽(同 Select)
        onKeyDownProp?.(e)
        if (e.defaultPrevented) return
        // 焦點在欄位本身(不是搜尋框)時打字 = 打開清單、字進搜尋框(欄位內 / 浮層內兩種位置;2026-10-07 待辦總帳 K3,判準 select-menu-keyboard.ts
        // routeTypingToSearch)。排在組字判斷之前:欄位本身不能打字,輸入法的第一鍵(keyCode 229)在這裡就是「開始打字」,不是選字
        if (searchable && routeTypingToSearch(e, { open, openNow: () => flushSync(() => setOpen(true)), searchBox })) return
        // 輸入法組字中的 Enter / 空白 / 方向鍵 / Esc 是在選字,不開關選單、不轉送(判準 lib/ime-composition.ts,2026-09-30)
        if (isImeComposing(e)) return
        // a11y(2026-07-14 dim-10):Enter/Space 來自 descendant 互動元素(Tag 移除 / clear 按鈕)
        // 時直接放行 —— 否則下方 preventDefault 會取消 native button activation(鍵盤永遠按不動
        // 按鈕)。guard 限 Enter/Space + button 類:search input 的 Enter 仍走 cmdk 選項選取
        // (forwardKeyToListbox),Escape / 方向鍵仍走 combobox 導覽。
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          e.target !== e.currentTarget &&
          (e.target as HTMLElement).closest?.('button, a, [role="button"]')
        ) return
        // 2026-07-05 D4 P0:open 後 ArrowUp/Down/Enter 轉送 cmdk root(select-menu.tsx forwardKeyToListbox)
        if (open && forwardKeyToListbox(listboxId, e)) return
        // 關鍵字空白時 Backspace = 按「最後一個值」的 ×(2026-10-07 待辦總帳 K1,user「可以跟」):
        // 刪最後一個拿得掉的 Tag(停用而已選的跳過);只選「不限」時就是它 → 回到未選(select-menu-unrestricted.spec.md 互斥第 3 條)。焦點不動、清單開關不變;
        // 連發 / 組字中不算(select-menu-keyboard.ts isRemoveLastValueKey);念「已移除『X』」。哪裡按算數:
        // · 搜尋框在欄位內:欄位內搜尋框或欄位本身(欄位上的按鈕不算);
        // · 其餘(浮層內搜尋框 —— 本元件與 PeoplePicker 多選的預設 —— 與不可搜尋):**清單關著、焦點在欄位本身**(2026-10-13 待辦 K1b (a),
        //   與上一格同一個情境:焦點在握著值的欄位上、沒有關鍵字)。焦點在浮層裡的搜尋框按 Backspace 不刪值(K1b (b) 不做:沒有世界級前例,
        //   搜尋框在另一個 portal、跟 Tag 不相鄰)—— 浮層開著時鍵盤事件本來就不經過這裡。
        const onValueHolder = inlineSearch ? (e.target === inputRef.current || e.target === e.currentTarget) : (!open && e.target === e.currentTarget)
        if (lastRemovable && onValueHolder && isRemoveLastValueKey(e, search)) {
          e.preventDefault()
          const next = value.filter(v => v !== lastRemovable.value)
          announceRemoval(isUnrestrictedOnly ? unrestrictedLabel : lastRemovable.label, removalValueKey(next))
          onChange?.(next)
          return
        }
        if (e.key === 'Enter' || e.key === ' ') {
          // 2026-06-11 P0 a11y(R2,同 select.tsx 修):Combobox 恆 searchable → 原 `!searchable`
          // guard 使 Enter/Space 永遠開不了(僅 ArrowDown 可)。正確 guard = !open。
          if (!open) { e.preventDefault(); setOpen(true) }
        }
        if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true) }
        if (e.key === 'Escape' && !e.defaultPrevented) setOpen(false) // 已被上層浮層(停用選項的原因 Tooltip)用掉的那一下不關選單(同 select.tsx,BL-003)
      }}>
      {/* 2026-05-18 #6A Round 1 Step 2/4(per user 拍板決策 6 選 a + codex M31 Step 5 verdict 引的是當時 combobox.tsx 第 648 行):
          CustomCombobox edit non-wrap tagArea 對齊當時 view + readonly + native edit 已 ship 的 overflow-hidden fix(M10 當時四條一起對齊)。
          原 overflow-visible 讓 tag 越界蓋 chevron / +N indicator(user 圖三)。現況:native edit 2026-09-18 隨原生觸控路徑移除,剩三條共用檔頭 tagRowOverflowClass。 */}
      {/* TAG_ROW_CONTAINER_CLASS(`relative isolate`):標籤 wrapper 的疊放順序(`--overflow-tag-stack-z`,頭像堆疊用)只在這一列裡比,不跟頁面上其他層比 ——
          與 avatar.tsx AVATAR_STACK_CLASS(檢視態的堆疊列)同一件事,編輯態這裡就是那一列(2026-09-26 補,M17;2026-10-14 四個 Tag 列容器收成同一個常數) */}
      {/* 表格自動行高的格裡:整區只佔編輯框框內一行字的高(nakedCellTagAreaInsetEdit)→ 編輯框跟其他欄型一樣高,進編輯不位移、列不長高 */}
      <div ref={tagAreaRef} className={cn(TAG_ROW_CONTAINER_CLASS, 'flex-1 min-w-0 flex items-center', nakedCellRowModeAlign, nakedCellTagAreaInsetEdit[size], wrap ? 'flex-wrap' : cn(tagRowOverflowClass, tagRowFocusRoomClass))}
        // consumer 指定的左內距(PeoplePicker stack)照樣成立:單行時再加上焦點框那 4px,內容起點不變。
        // 換行 × 欄位內搜尋:Tag 寬上限變數設成 100%(這一列的寬)—— Tag 本來就會縮到一列寬,但換列判斷用的是縮之前的寬(上限 160px),
        // 一顆比一列寬的 Tag 會讓後面那個基準寬 0 的閒著搜尋框照樣被擠到下一列(r-F3 缺陷 E:每人一顆標籤撐滿一列的窄欄位)。版面結果不變,只有換列判斷看到真的寬
        style={{ gap: tagAreaGap, paddingLeft: tagAreaPaddingLeftPx != null && !wrap ? `calc(${tagAreaPaddingLeftPx}px + var(--stack-gap) + 2px)` : tagAreaPaddingLeftPx,
          ...(wrap && inlineSearch ? { '--tag-max-inline-size': '100%' } as React.CSSProperties : undefined) }}>
        {/* 有 Tag / 只選「不限」(純文字,同 placeholder 的盒與字級,只是不套灰)/ 空(placeholder)。
            三選一的第一個條件就是上面那個 `hasTags`,與欄位內距**同一個判斷式**。*/}
        {hasTags ? (
          <OverflowTagList refit={`${width}${showClear}${loading}`} items={items} size={size} wrap={wrap}
            tagWrapperClassName={tagWrapperClassName ?? (items.length === 1 && !inlineSearch ? soleTagRoomClass : undefined)}
            overflowWrapperClassName={overflowWrapperClassName}
            gap={tagAreaGap}
            overflowShape={overflowShape}
            visibleCountOverride={visibleCountOverride}
            renderTag={(item) => (
              tagRenderer
                ? tagRenderer(item, removeAction(item.value), tagState)
                : <Tag size={size} className="relative z-10" onRemove={removeAction(item.value)}>{item.label}</Tag>
            )}
            renderHiddenTag={renderHiddenTag}
            removeAction={removeAction}
            onOverflowMouseDown={keepSearchFocus}
            overflowContentId={overflowCardId}
            getReserveEl={inlineSearch ? findInlineSearchMirror : undefined} />
        ) : isUnrestrictedOnly && !inlineSearch ? (
          /* 只選「不限」→ 一般已填值的純文字:與下面 placeholder **同一顆 span 的盒**,
             唯一差別是不套那層灰(對齊單選欄位 select.tsx `CustomSelectTriggerContent` 純文字那一支 `!value && 'text-fg-muted'`)。
             左緣靠上面 `hasTags` 讓欄位退回 `--field-px`,不是在這裡另外補位移。
             欄位內有搜尋框時不畫在這裡,改畫在搜尋框那一格(見下方,單選欄位的讓位做法)。 */
          <span ref={unrestrictedTextRef} className={cn('min-w-0 truncate flex-1', fieldDisplayTextClass(size))}>{unrestrictedLabel}</span>
        ) : inlineSearch ? null : (
          /* 2026-05-12 Stream C Issue 3 fix(codex Q3 Cluster C):placeholder span 必 flex-1 min-w-0
             truncate,narrow container 時單行省略(對齊 Combobox text-tag truncate canonical)。
             原 hardcode wraps in narrow trigger → user 抓到 placeholder 文字換成多行。
             欄位內有搜尋框時,同一句提示由搜尋框自己的 placeholder 顯示(見下方),這顆不渲。 */
          <span className="flex-1 min-w-0 truncate text-fg-muted">{placeholder}</span>
        )}
        {/* 欄位內搜尋框(searchIn='trigger')—— **可搜尋就一直在**,而且永遠是 Tag 區的最後一格:
            空值 / 只選「不限」/ 有 Tag 三態切換不重掛,焦點與已打的字都不會掉(規則 combobox.spec.md「邊界案例」Empty)。
            2026-09-30 前它只是 Tag 清單的尾巴(value=[] 時不存在):空值打字沒反應、取消最後一項輸入框跟著卸載
            (清單仍被看不見的關鍵字過濾)、鍵盤開啟後焦點停在觸發區、第一次挑選後打的字丟掉(實測)。
            提示字 = people-picker.spec.md §E「Avatar-presence → placeholder」:欄位上看得到有框的值(Tag)→ 空、純插入點;只選「不限」→ 輸入框自己的提示字空白,
            「不限」本身畫在同一格當記憶提示(下方疊字,§E :194「看不到有框的值 → 已選值的名字」;2026-10-07 前這裡寫「不限 → 空」,與 :194 相反);
            空值 → 欄位 placeholder(未傳時「選擇…」,與不可搜尋時那顆 span 同一句;field-controls.spec.md「Placeholder vocabulary」)。
            樣式 = Field 家族 bareInputStyles(字級 / 行高繼承欄位、placeholder 灰、截斷省略、停用色、焦點抑制 @focus-suppress B 宣告在那裡;
            Select 觸發欄位內搜尋框同一份)+ 文字游標(field-controls.spec.md「游標指引」input → cursor-text)。
            **寬度 = 打的字**(combobox.spec.md「欄位內搜尋框的寬度」,2026-09-30 取代 60px 固定下限):外層 grid 只有一格,
            看不見的量尺(打的字 + 一個空白 = 插入點)撐出這一格要的寬,輸入框填滿那一格;外層 `flex: 1 1 auto`(flex-auto)—— 基準寬 = 量尺寬,
            再吃掉這一列剩下的空間(點那裡照樣是點輸入處)。空的時候只剩插入點寬 → 不會自己佔一整列;wrap 時打的字放不下這一列剩下的寬才換到下一列;
            單行(+N)時 Tag 讓位收進 +N(useOverflowCount 讀量尺)。
            **字比整列還長時停在整列寬、在框裡捲動**(同一般文字欄位):那一格的欄寬上限是整列(`grid-cols-[minmax(0,100%)]`)。
            2026-09-30 第三輪只寫了 `max-w-full`:它管得到外框、管不到隱含的 auto 欄 —— 欄寬跟著量尺(whitespace-pre 不換行)長,
            `w-full` 的輸入框就跟著字長出欄位、插入點被切在欄位外(實測 67 字時超出 135–218px)。
            輸入框 `w-0 min-w-full`:自己不帶寬(原生 input 就算 size=1 也有約 14px 的固有寬,會被算進 flex 基準寬 —— 三顆 Tag 排滿、
            這一列只剩 11px 時,空的輸入框就自己擠到下一列,實測),排版時再撐滿那一格。基準寬因此只剩量尺(空的時候 = 一個插入點)。
            tabIndex -1:鍵盤停靠點仍只有觸發區一個(本 spec「單一鍵盤聚焦點」),開啟時 onOpenAutoFocus 把焦點交給它、點它也會聚焦。
            高 = 一列 Tag 高(與右側箭頭鎖第一行同一個值):與 Tag 同列、或打的字放不下換到下一列時,那一列也是一列 Tag 高
            (field-controls.spec.md「列數 × Tag 高 + (列數−1) × 4px」);單行 / 空值時欄位高固定、垂直置中,視覺不變。 */}
        {inlineSearch && (
          // 閒著(換行 × 已有 Tag × 還沒打字):不參與換列 —— 基準寬 0(`flex: 1 1 0%` + `min-width: 0`),再用負外距抵掉前面那一道 Tag 間距,
          // 所以最後一列剩不到一個插入點寬(甚至 0:每個 Tag 都撐滿一整列)時也不自己換到下一列;插入點的位置由輸入框的 text-indent 補回同一道間距,
          // 有空間時看起來與修前相同(combobox.spec.md「欄位內搜尋框的寬度」wrap 那條「空的時候不會自己佔一整列」;修前多一列空白,r-F3 缺陷 E)。
          // 一打字基準寬就回到量尺寬、外距歸零,放不下才換列(同一條規則的前半句)。讓位留寬(只選「不限」/ 多人 1 位打開)與單行(+N)不走這條。
          <span className={cn('relative z-10 grid grid-cols-[minmax(0,100%)] max-w-full', FIELD_TEXT_ENTRY_CURSOR,
            searchCellIdle ? 'flex-1 min-w-0' : 'flex-auto')}
            style={searchCellIdle ? { marginLeft: -tagAreaGap } : undefined}>
            {/* 量尺:與輸入框同一格、同字級(兩者都繼承欄位字型),高 0 不佔列高;justify-self-start = 寬就是字寬(findInlineSearchMirror 找它)。
                空值、還沒打字時量尺放提示字本身:依內容寬的欄位才放得下整句提示字(field-controls.spec.md「寬度軸」;
                combobox.spec.md「邊界案例」「字級、顏色、左緣與上一條的 span 逐像素相同」;修前量尺只有一個插入點寬,提示字被切,r-F3 缺陷 P) */}
            <span aria-hidden {...{ [INLINE_SEARCH_MIRROR_ATTR]: '' }} className="invisible col-start-1 row-start-1 justify-self-start h-0 whitespace-pre pointer-events-none">{search || hasTags || isUnrestrictedOnly ? `${search} ` : placeholder}</span>
            {/* 只選「不限」× 欄位內搜尋框(2026-10-07 待辦總帳 K4):照單選欄位的讓位做法(select.tsx `showSelectedOverlay`)——「不限」是純文字、沒有框,
                不和打的關鍵字並排(2026-10-01 起畫成「不限 fo」,同一個欄位裡值與關鍵字同字級同色、只隔 4px)。
                關著 = 一般已填值的黑字(與不可搜尋的「不限」同一顆盒、同字級、同位置,逐像素相同);開著、還沒打字 = 同一個位置的灰色提示、讀屏略過
                (焦點在搜尋框上,值由觸發欄位宣告);一打字就不畫,字從 `--field-px` 那條線開始;字刪光又回來。
                疊在搜尋框同一格、排在輸入框之前(插入點畫在它上面);pointer-events-none —— 點它就是點輸入處。
                規則住 select-menu-unrestricted.spec.md「欄位顯示」;提示字公式 people-picker.spec.md §E :194(看不到有框的值 → 已選值的名字)。 */}
            {isUnrestrictedOnly && !search && (
              <span ref={unrestrictedTextRef} aria-hidden={open || undefined}
                className={cn('pointer-events-none col-start-1 row-start-1 self-center min-w-0 truncate', fieldDisplayTextClass(size), open && 'text-fg-muted')}>
                {unrestrictedLabel}
              </span>
            )}
            {/* 讓位的值留下的寬(2026-10-07,待辦總帳 K4 驗證回報「hug 欄位一打開縮 69px」):值裡用文字畫的部分讓位給搜尋框之後,
                它原本佔的寬併進這一格 —— 看不見、高 0、讀屏略過的量尺,與上面打字量尺同一種(這一格的寬 = 兩者取大)。
                所以外層貼齊內容時,欄位打開前後欄寬一樣,打的字沒超過那段值之前也一樣,超過才跟著字長(同一般欄位內搜尋);
                填滿寬的欄位看不出差別(這一格本來就吃掉這一列剩下的空間)。兩種讓位,量尺內容照「關著時那一段原本是什麼」:
                · 只選「不限」:關著時「不限」就畫在這一格裡(上面那層字),打字讓位後留下「不限」本身的寬;
                · PeoplePicker 多人 1 位(`yieldedTagText`):關著時名字在 Tag 那一格、後面接著這一格空的插入點,所以留下「名字 + 一個插入點空白」
                  (與上面打字量尺 `${search} ` 同一個插入點)—— 兩者加起來剛好是關著那一列的寬,不多不少。 */}
            {isUnrestrictedOnly && search ? (
              <span aria-hidden className={cn('invisible col-start-1 row-start-1 justify-self-start h-0 whitespace-pre pointer-events-none', fieldDisplayTextClass(size))}>{unrestrictedLabel}</span>
            ) : tagState.searchActive && yieldedTagText ? (
              <span aria-hidden className="invisible col-start-1 row-start-1 justify-self-start h-0 whitespace-pre pointer-events-none">{`${yieldedTagText} `}</span>
            ) : null}
            <input ref={inputRef} value={search}
              // 關著時打字 = 要找東西 → 順手打開清單(輸入框恆在之後才碰得到這個情況:鍵盤移除最後一個 Tag 後焦點落在這裡、清單關著)。
              // 世界級同做法:rc-select「Open if from typing」(https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L429-L432);
              // MUI useAutocomplete 輸入非空即 handleOpen(https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1204-L1225)
              onChange={(e) => { setSearch(e.target.value); if (!open) setOpen(true) }}
              placeholder={hasTags || isUnrestrictedOnly ? '' : placeholder}
              // 點搜尋框 = 點欄位(2026-12-09 dptype):框裡有字只開不關、沒字切換 —— 由 SelectMenu 觸發欄位的開關判(lib/pointer-press.ts fieldClickToggles),
              // 這裡不另掛 onClick;不擋冒泡(BL-214)。修前它是「另有動作的零件」(data-field-own-click,點了一律只開),框空時點字後面的空白也關不掉
              tabIndex={-1}
              // accessible name = 這個欄位的名字(同 select.tsx 欄位內搜尋框、select.spec.md「ARIA / Pattern」):Field label(aria-labelledby)勝過 aria-label,
              // consumer 的 aria-label 優先時不接 label;兩者都沒有才用 searchAriaLabel(「搜尋選項」)。焦點會因打字(K3)搬進這顆輸入框,
              // 2026-10-21 前只寫 searchAriaLabel → 讀屏從「文章標籤」變成「搜尋選項」、聽不出是哪個欄位(r1b fields N2;WCAG 2.4.6 / 4.1.2)
              aria-label={ariaLabel ?? searchAriaLabel}
              aria-labelledby={labelledBy}
              // 打字會過濾清單(與浮層內搜尋框 [cmdk-input] 同宣告);aria-activedescendant / aria-controls 由 useActiveDescendant 直接寫
              // (只在清單開著時才有;textbox 不支援 aria-expanded,展開狀態由外層 role=combobox 宣告)
              aria-autocomplete="list"
              className={cn(bareInputStyles, 'col-start-1 row-start-1 w-0 min-w-full')}
              style={{ height: tagHeight, ...(searchCellIdle ? { textIndent: tagAreaGap } : undefined) }} />
          </span>
        )}
      </div>
      <ItemSuffix className={cn('relative z-10 pointer-events-none', wrap && hasTags && 'self-start')}
        style={wrap && hasTags ? { height: tagHeight } : undefined}>
        {showClear && (
          <span className="pointer-events-auto">
            {/* × 與「焦點交接 → 清」是 Field 家族共用的一份(../Field/field-clear-button.tsx,2026-11-21 LINK-CLEAR 收成一份)。
                按鈕隨清空卸載:焦點在它身上(鍵盤按下 / Chrome 滑鼠按下)先交給 owner(欄位內搜尋框,沒有就是觸發欄位),不掉到 body。 */}
            <FieldClearButton
              size={size ?? 'md'}
              label={t('combobox', 'clearAll', '清除全部')}
              focusOwner={() => inputRef.current ?? tagAreaRef.current?.closest<HTMLElement>('[role="combobox"]')}
              // 一鍵清空連打到一半的關鍵字一起清(兩種搜尋框位置同一條;select-menu.spec.md「搜尋關鍵字何時保留、何時清空」一鍵清空列)。
              // 多選:清完清單不關(2026-12-09 dptype;規則住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)
              onClear={() => {
                onChange?.(value.filter(v => locked.has(v)))
                setSearch('')
                // 清單開著:反白回第一列(2026-10-07 待辦總帳 K2;開了「不限」時第一列就是「不限」本身)
                if (open) moveHighlightToFirst(listboxId)
              }}
            />
          </span>
        )}
        {chevronEl}
      </ItemSuffix>
      <RemovalStatus said={removalSaid} />
    </div>
  )

  return (
    // 截斷提示一律包著、不該出時壓住(truncated-text.spec.md「`open` 控制而非條件 wrap」);包法同 select.tsx(TooltipTrigger 緊貼觸發欄位)
    <Tooltip open={fieldTip ? undefined : false}>
      <SelectMenu
        optionsLoading={optionsLoading}
        optionsError={optionsError}
        filterOption={filterOption}
        // 搜尋字一律由本元件持有、以受控 `search` 交給 SelectMenu(兩種搜尋框位置同一份;對齊 select.tsx):
        // 遠端模式要靠它分辨「關鍵字空 → 建議 / 提示」與「抓資料中 → 清舊清單」,creatable 的建立列也依它顯隱(2026-09-09 之前 trigger 模式沒傳,
        // 建立列永遠不出現);欄位上的一鍵清空要能連關鍵字一起清(2026-09-30 起浮層內搜尋框也受控 —— 之前它的字住在 SelectMenu 裡,
        // 欄位上的按鈕碰不到)。關閉時清空由 SelectMenu 經 onSearchChange('') 叫本元件清(全 DS 一份),consumer 的 onSearchChange 一併收到 ''。
        // 不可搜尋時不傳(SelectMenu 會把「受控 + 沒有浮層搜尋框」當成搜尋字在觸發欄位)。
        search={searchable ? search : undefined}
        onSearchChange={setSearch}
        suggestions={menuSuggestions}
        suggestionsLabel={suggestionsLabel}
        searchHintText={searchHintText}
        emptyText={emptyText}
        selectAllLabel={selectAllLabel}
        deselectAllLabel={deselectAllLabel}
        // 「不限」轉發(2026-09-18):Combobox 是恆多選的消費者,開關與文字都由產品端決定。
        unrestricted={unrestricted}
        unrestrictedLabel={unrestrictedLabel}
        unrestrictedValue={unrestrictedValue}
        options={menuOptions}
        // 分組與浮層最小寬度原樣轉下去(2026-11-26 C1 / C24;Select 同樣轉 groups,select.tsx「groups={groups}」)
        groups={groups}
        minWidth={minWidth}
        value={value}
        // 欄位內搜尋 × 多選「每挑一項就清空關鍵字」由 SelectMenu 做(經下方 onSearchChange = setSearch;select-menu-keyboard.ts useTriggerSearch)
        onValueChange={onChange as (value: string | string[]) => void}
        // 焦點留在欄位時才需要(搜尋框,沒開搜尋 = 欄位本身);焦點進浮層的由 Command 自己寫好
        onActiveOptionChange={searchIn !== 'trigger' ? undefined : searchable ? onInputActiveOptionChange : onFieldActiveOptionChange}
        multiple
        creatable={creatable}
        onCreate={onCreate}
        createLabel={createLabel}
        searchable={searchable && searchIn === 'menu'}
        searchPlaceholder={searchPlaceholder}
        searchAriaLabel={searchAriaLabel}
        size={size}
        maxHeight={maxHeight}
        virtualScroll={virtualScroll}
        open={open}
        onOpenChange={(o) => { setOpen(o); onOpenChange?.(o) }}
        // 2026-05-12 Q3 fix(user 抓到 inline-searchable 開浮層應出現 cursor)— 跟 Select line 550
        // 同 SSOT pattern:preventDefault Radix default focus + 顯式 focus inline input → 開時
        // cursor 直接 visible,user 知道可 inline search。
        onOpenAutoFocus={searchIn === 'trigger' ? (e) => { e.preventDefault(); inputRef.current?.focus() } : undefined}
        contentId={listboxId}
        // 觸發區 + 它的清單浮層 = 同一個欄位(lib/composite-field-focus.ts,待辦總帳 N83;判準由握著兩邊的 SelectMenu 掛):焦點搬進浮層
        // (浮層內搜尋框 / cmdk 殼)不算離開,consumer 的 onBlur(規則 2 的驗證)只在真的離開時跑一次 —— 從浮層直接離開(開著點空白處 / 點下一格)
        // 也算(2026-10-21 r1b fields F1)。「+N」浮出清單在另一個 portal,按卡裡的 Tag × 焦點搬進卡,也不算離開(fieldParts;
        // 2026-10-07 前漏了這張卡,非搜尋型 Combobox 按卡裡的 × 就驗證)。離開時也讓「已移除『X』」退場(select-menu-removal-status.tsx (b))
        fieldParts={() => [document.getElementById(overflowCardId)]}
        onFieldBlur={(event) => {
          clearRemoval()
          onBlurProp?.(event)
        }}
      >
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      </SelectMenu>
      <TooltipContent>{fieldTip}</TooltipContent>
    </Tooltip>
  )
}

// ── Public component ────────────────────────────────────────────────────────

const Combobox = React.forwardRef<HTMLDivElement, ComboboxProps>(
  ({ size: sizeProp, ...props }, ref) => {
    // B 組 cascade fix:public wrapper 一處 resolve size(順序只住 field-controls.spec.md「Field context cascade」表 size 列)後 forward 給內層,
    // 讓 <Field size> / 所在區域的預設尺寸 / DataTable cell surface-size 對 Combobox 生效(內層默認 'md' 被此顯式 size 覆蓋)。
    const size = useResolvedFieldSize(sizeProp)
    // 2026-05-16 真 root cause fix:之前用 `_ref` drop ref。修為 forward 給 internal
    // `__triggerRef`,讓 PeoplePicker stack 透過 ref 量 trigger DOM(visibleCountOverride
    // 才生效)。照 React forwardRef 的公開 API 慣例
    // + codex M31 Step 5 比稿 verdict + DS-wide ref-drop iceberg audit。
    // 2026-09-18 user 拍板:**手機與桌機同一套**,不為裝置分流。
    // 「我完全不想要為了手機客製化元件,我希望就是 SSOT,直接用桌機版的,什麼都完全不動,
    //   就只是讓手機跟桌機同步而已」。
    // 原本觸控會走一個隱藏原生 `<select>` 的 NativeCombobox。移除的理由是**證據**不是偏好:
    //   (a) 原生 `<select multiple>` 在任何裝置上都不是下拉(加了 multiple 瀏覽器改渲染成常駐
    //       清單、沒有展開收合),所以那條路徑只能用單選 select「一次加一個」繞,先天做不到多選選單;
    //   (b) 它靜默丟棄 20 個 prop(沒有 rest-spread、TypeScript 不報錯、零 warning),
    //       搜尋 / 全選 / 分組 / 遠端搜尋 / 可建立 / 不限 在觸控上全部無效,而 36 個呼叫點正在傳;
    //   (c) 它宣稱的 a11y 好處沒有兌現 —— 那顆 `<select>` 的 value 恆為空字串、也沒有 multiple,
    //       輔助科技從被命名的控件上讀不到已選了什麼;
    //   (d) 不為手機換一套多選 UI:同一個元件、同一條路徑,觸控只調定位。
    // 量過:390px 寬下浮層 356px、不溢出、高度放得下;列高 32px 高於 DS 自己的 24px 地板
    // (owner = tokens/uiSize/uiSize.spec.md「元件高度地板」:169)。**刻意不為觸控加大尺寸** ——
    // 那會變成第二套規格,正是這次要消滅的東西。**不拿觸控尺寸建議當依據**:先前這裡寫的
    // 「過 WCAG 2.2 AA(24×24)」已於 2026-09-24 撤回(本 DS 以滑鼠精度為前提,見
    // ds-canonical/references/hit-area-canonical.md「本 DS 不採納觸控尺寸建議」);
    // 同時把 24 門檻的出處從 overlay-surface.spec.md 的舊段落(只記檔名不記行號:那份規格常改、行號會漂;該段 2026-09-27 起住 overlay-chrome-sizing.spec.md「為什麼用負 margin 而非 fixed wrapper / size="xs"」)改指真正的 owner(上一行)。
    return <CustomCombobox {...props} width={(props.width as FieldWidth) === 'hug' ? 'fill' : props.width} size={size} __triggerRef={ref} />
  }
)
Combobox.displayName = 'Combobox'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const comboboxMeta = {
  component: 'Combobox',
  family: 4,
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — trigger 走 Field chrome(field-wrapper 無按壓態)、menu row 走 MenuItem(其 meta 無 active)(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-disabled', 'bg-transparent'],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

export { Combobox }
