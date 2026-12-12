// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// code-quality-allow: file-size — Cell Registry 含 10 cell-type components(string/number/date/time/select/multiSelect/person/multiPerson/boolean/url)+ shared helpers,split-into-files 會破壞 type-keyed registry SSOT canonical
// DataTable Cell Registry — type-keyed SSOT for cell rendering(Phase C 2026-05-05)
//
// 對齊 M17 SSOT consolidation + audit recommendation:
//   原 `renderTypedValue` switch + `EditableCellContent` switch 兩條平行 type-switch 已 collapse
//   為**一張 type → cell component** registry。每個 cell component 同時處理 view / edit mode,
//   靠底層 Field control 的 `mode` prop 切換。
//
// 設計原則:
//   - 每個 cell component 接同一組 props(`CellComponentProps`)
//   - 用 `variant="naked"` — DataTable cell-as-input substrate(Field chrome variant;bare 2026-07-09 退役)
//   - 消費 full Field 家族 primitive(無 stub)
//   - 不再用 `meta._editable` 私有 flag — `isEditable` 直接顯式入參(消除 M1 hack)
//
// World-class 對照(@benchmark-unverified):AG Grid cellRendererSelector / Material X-Grid
// `valueGetter + renderCell` / Notion property type registry。

import * as React from 'react'
import type { ComponentType } from 'react'
import { lineClampClass } from '@/lib/utils'
import type { ColumnType } from './column-types'
import { Input as InputPublic } from '@/design-system/components/Input/input'
import { Textarea as TextareaPublic } from '@/design-system/components/Textarea/textarea'
import { NumberInput as NumberInputPublic } from '@/design-system/components/NumberInput/number-input'
import { Select as SelectPublic } from '@/design-system/components/Select/select'
import { Combobox as ComboboxPublic } from '@/design-system/components/Combobox/combobox'
import { DatePicker as DatePickerPublic } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker as TimePickerPublic } from '@/design-system/components/TimePicker/time-picker'
import { PeoplePicker as PeoplePickerPublic } from '@/design-system/components/PeoplePicker/people-picker'
import { LinkInput as LinkInputPublic, LINK_INPUT_EDIT_ENTRY_ATTR } from '@/design-system/components/LinkInput/link-input'
import { Checkbox as CheckboxPublic } from '@/design-system/components/Checkbox/checkbox'
import { Switch as SwitchPublic } from '@/design-system/components/Switch/switch'
import type { PersonValue } from '@/design-system/components/PeoplePicker/person-display'
import { FieldSurfaceProvider, FieldSurfaceSizeProvider, FieldSurfaceEditableProvider } from '@/design-system/components/Field/field-context'
import { editSettleKeyProps } from '@/design-system/components/Field/field-edit-keys'
import type { WithFieldVariantInternal } from '@/design-system/components/Field/field-types'
import { resolveWeekStartsOn } from '@/design-system/lib/date-locale'
import { rowSelectOptions } from './lib/row-select-options'
import { cellHasOpenTarget, cellStartContent, titleCellText, titleRowHref } from './lib/navigate-valued'

// ── @internal naked variant 通道(2026-07-14 API 策展 E,user 拍板:全部收窄(轉述))──────────────
// `naked` 已從公開 FieldVariant 拆出(field-types.ts `FieldVariantInternal`);本檔是唯一合法
// naked 消費者(field-controls.spec.md「軸二 variant」明文)。以 `WithFieldVariantInternal`
// 型別層 widen 各 Field control 的 `variant` prop — 純型別、零 runtime;元件內部 cva / resolver
// 分支本就吃 FieldVariantInternal,widen 不引入 unsound 行為。
const Input = InputPublic as WithFieldVariantInternal<typeof InputPublic>
const Textarea = TextareaPublic as WithFieldVariantInternal<typeof TextareaPublic>
const NumberInput = NumberInputPublic as WithFieldVariantInternal<typeof NumberInputPublic>
const Select = SelectPublic as WithFieldVariantInternal<typeof SelectPublic>
const Combobox = ComboboxPublic as WithFieldVariantInternal<typeof ComboboxPublic>
const DatePicker = DatePickerPublic as WithFieldVariantInternal<typeof DatePickerPublic>
const TimePicker = TimePickerPublic as WithFieldVariantInternal<typeof TimePickerPublic>
const PeoplePicker = PeoplePickerPublic as WithFieldVariantInternal<typeof PeoplePickerPublic>
const LinkInput = LinkInputPublic as WithFieldVariantInternal<typeof LinkInputPublic>
const Checkbox = CheckboxPublic as WithFieldVariantInternal<typeof CheckboxPublic>

// ── Types ────────────────────────────────────────────────────────────────────

/**
 * 格裡「編輯入口」(連結格的鉛筆)外層標記:一般模式編輯結束後焦點回到這裡(data-table.tsx restoreCellSelection;2026-10-13 待辦總帳 Q3d I)。
 * 2026-10-28 user「Q4用乙'」起鉛筆由 LinkInput 自己畫(`viewEditAction`),標記也是 LinkInput 的 —— 表格認得欄位的標記,欄位不認得表格。
 */
export const CELL_EDIT_ENTRY_ATTR = LINK_INPUT_EDIT_ENTRY_ATTR

export type CellMode = 'view' | 'edit'
export type CellSize = 'sm' | 'md' | 'lg'

/**
 * 格子裡 DS 自己的字(2026-12-01,BL-087;修前寫死)。這幾個鍵併進 DataTable 的 `labels`(`data-table.tsx`
 * `DataTableLabels extends DataTableCellLabels`):取值 `labels` prop → I18nProvider `data-table.<鍵>` → 下方預設,
 * DataTable 把解析好的那一份經 `DataTableCellLabelsContext` 交給格子(格子只在 DataTable 裡畫;沒有 provider = 預設)。
 */
export interface DataTableCellLabels {
  /** 勾選格 / 開關格的讀屏名最後一層(`meta.ariaLabel`、欄名都沒有時) */
  toggleCell: string
  /** 可開啟的文字欄(`type: 'title'`)鉛筆的讀屏名:「編輯」+ 這一格的名字 */
  editCell: (name: string) => string
}

export const DATA_TABLE_CELL_DEFAULT_LABELS: DataTableCellLabels = {
  toggleCell: '切換', // i18n-allow: DS 預設(= 修前寫死的字)
  editCell: (name) => `編輯${name}`, // i18n-allow: DS 預設(同網址格的「編輯連結」)
}

/** DataTable → 格子:解析好的格子字(見 `DataTableCellLabels`) */
export const DataTableCellLabelsContext = React.createContext<DataTableCellLabels>(DATA_TABLE_CELL_DEFAULT_LABELS)

export interface CellComponentProps {
  // any-allow: free-form column value(consumer-defined,跨 type 共用 signature)
  value: any
  // any-allow: free-form consumer meta bag(prefix / options / formatOptions / locale / linkLabel 等)
  meta: Record<string, any>
  mode: CellMode
  size: CellSize
  /** 該 cell 的 accessible name(`meta.ariaLabel` 字串 / 依列函式 > 欄標題;2026-11-29 H9 起依列,data-table.tsx `cellAccessibleName`)。naked Field 控件在 cell 內無 FieldLabel,
   *  漏此名 → editor 成無名控件(axe aria-input-field-name / select-name)。由 data-table.tsx 的
   *  `columnAccessibleName`(`meta.headerName` → 欄標題字串 → 欄 id;BL-150)解析後注入 —— 兩條畫格子的路(MemoCellSlot 與
   *  試算表浮層編輯器 activeEditorRender)都傳;**全部 10 個 cell 元件的編輯器都接上**(2026-10-13 待辦總帳 Q3d J:
   *  此前只有 String / Number 收這個參數、而且兩條路都沒傳 —— 宣告了卻沒有任何地方接上)。
   *  對齊 AG Grid / MUI X「editor aria-label = column headerName」。 */
  ariaLabel?: string
  /** 這一格所在列的原始資料(TanStack `row.original`)。select 欄編輯器用它呼叫 `meta.getRowOptions(row)` 取這一列的選項
   *  (data-table.spec.md「七、Column Type」的「依列可選項」段);兩條畫格子的路(MemoCellSlot 與試算表浮層編輯器 activeEditorRender)都傳。 */
  row?: unknown
  /** 該 cell 是否可編。replaces 舊 `meta._editable` 私有 flag(Phase C M1 hack 移除)。 */
  isEditable?: boolean
  /** Cell 進 edit mode → 提交新值(blur / Enter / option select 都觸發)— 提交後**自動 exit edit**。
   *  適用 single-shot commit:string / number / select(single)/ person(single)/ date / time / boolean / url。 */
  onCommit?: (next: unknown) => void
  /** Live commit — 提交新值但 **不 exit edit**(popover 持續開)。
   *  適用 multi-select 類:multiSelect / multiPerson — user 連續勾選,直到點外面才關。
   *  對齊 Notion / Linear / Airtable canonical:multi-pick popover 不在每次 toggle 後關閉。 */
  onCommitLive?: (next: unknown) => void
  /** Esc 取消編輯,不 commit。 */
  onCancel?: () => void
  /** URL cell 專用:滑過格 / 鍵盤聚焦時出現的 Pencil → 進 edit mode(網址文字本身保留開連結的語意)。 */
  onRequestEdit?: () => void
  /** Per-keystroke draft propagation(2026-05-10 Phase 7 D.3 portal Field virtualizer unmount preserve draft):
   *  Edit mode 內部 input onChange/onValueChange 每 keystroke 呼叫 onDraft,讓 lifted draft state(in
   *  data-table.tsx)持有 user 編輯中字。Cell DOM unmount(virtualizer scroll out)時 draft 在
   *  parent state 不丟;mount-back 時 portal Field value 從 draft 取,user 字保留。
   *  非 portal mode(inline edit)不傳此 prop,各 Cell 走原 uncontrolled defaultValue 路徑。 */
  onDraft?: (next: unknown) => void
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** 鍵盤 commit / cancel — string / number cell edit mode 共用 */
function makeKeyHandler(
  onCommit?: (v: unknown) => void,
  onCancel?: () => void,
  parseValue?: (raw: string) => unknown,
) {
  // 消費 edit-in-place 鍵盤結算 SSOT(field-edit-keys.ts):IME guard + Enter/Esc dispatch 統一
  // (2026-07-09 抽出;原本 InlineEdit 漏 IME guard = bug,現同源)。value 讀取為 input-specific,留本地。
  // commitOnF2:格子裡的編輯器再按一次 F2 = 結算、回到格導覽(keyboard-model-canonical.md「F2 恆為進到格裡的控件,
  // 再按一次回到格導覽」;2026-09-29 前 F2 只有進格的一半,出格只剩 Escape / Enter)。
  // 2026-10-01 回傳的是一組 props(onKeyDown + data-escape-layer):格編輯中是焦點所在控件自己的一層,表格放在 Dialog / Sheet 裡時
  // 第一下 Esc 只取消編輯、不關浮層(lib/overlay-escape.ts;keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」)
  return editSettleKeyProps({
    onCommit: (e) => {
      const raw = (e.target as HTMLInputElement).value
      onCommit?.(parseValue ? parseValue(raw) : raw)
    },
    onCancel: () => onCancel?.(),
    commitOnF2: true,
  })
}

const sizeForInput = (size: CellSize): CellSize => size

// 2026-07-16 round16:cell「disabled」態廢除(世界級 grid 無 disabled cell — MUI X / AG Grid /
//   Handsontable 皆只有 editable/readonly;meta.disabled 全庫 0 消費)。cell view 態一律 mode="view",
//   鎖定用 `editable:(row)=>false` 閘(= isCellEditable 模型)。原 displayOrDisabled helper 已移除。

// ── Cell Components ──────────────────────────────────────────────────────────

// `startContent`:只有 TitleCell 傳(title 欄的前置節點,BL-201)—— 只在檢視畫(Input / Textarea 外框裡的前置槽;換行照 `meta.wrap`、對第一行);
// 編輯 = 打字狀態不畫,所以編輯器不傳(link-input.spec.md「值的前綴圖示」打字狀態;data-table.spec.md「可開啟的文字欄」的「前置節點」)
function StringCell({ value, meta, mode, size, onCommit, onCancel, onDraft, ariaLabel, startContent }: CellComponentProps & { startContent?: React.ReactNode }) {
  // 2026-05-14 I9 fix(per codex+Layer A 共識):meta.maxLines opt-in line-clamp。
  // view autoRow 用 Tailwind arbitrary line-clamp 支援 N rows;edit textarea field-sizing
  // 已 auto-grow to content,natural match clamp。
  // 2026-05-16 Round 5 audit Dim 27 fix:narrow type 取代 `as any` cast。
  const maxLines: number | undefined = (meta as { maxLines?: number } | undefined)?.maxLines
  // 換不換行逐欄決定(2026-12-04 BL-168 (2)(3)):欄定義寫了 `meta.wrap: true` 的那一欄才換行、撐高那一列;
  // 其餘一律單行截斷(同 MultiSelectCell 與 data-table.tsx renderCellContent 的 `wrap`)。規則 → data-table.spec.md「四、行高模式」。
  const wrap = meta?.wrap === true
  const clampClass = wrap ? lineClampClass(maxLines) : undefined
  // string type canonical(2026-05-05 v2 user 校正:input space ≥ display space):
  //   - 換行欄(wrap): Textarea(view + edit)— view wrap text 撐高 row,edit textarea
  //     多行輸入、`!h-full` 填 cell。對齊 Notion long-text cell canonical。
  //   - 不換行欄: Input(view + edit)— 單行 truncate view,單行 input edit;Field naked intrinsic
  //     高 = cell 高 = h-field-md,文字位置 view↔edit 完全一致。對齊 AG Grid / Material X-Grid。
  //   - 互動(Textarea):Esc cancel / Cmd|Ctrl+Enter commit / blur commit;Enter 保留換行
  //   - 互動(Input):Esc cancel / Enter commit / blur commit
  const v = value != null ? String(value) : ''
  if (mode === 'view') {
    // size 必傳:DataTable cell 字級隨 size 變(sm/md text-body / lg text-body-lg),
    // 對齊 Field family size→font SSOT(field-wrapper.tsx#fieldWrapperStyles)。漏傳 → fallback md → lg 表格
    // 字卡 14px 跟 Select/Date 等有傳 size 的 cell 不一致(2026-06-08 user 抓 frozen string 欄字偏小)。
    return wrap
      ? <Textarea variant="naked" mode="view" value={v} size={size} className={clampClass} aria-label={ariaLabel} startContent={startContent} />
      : <Input variant="naked" mode="view" value={v} size={size} aria-label={ariaLabel} startContent={startContent} />
  }
  if (wrap) {
    // 2026-05-14 I8 fix(per codex verdict + user 抓:edit cell shrink(轉述)):
    // 原 `wrapRows = value.length / 40` 字元估算不準(對應實際 column width 不同
    // → cell 進 edit shrink)。改 CSS `field-sizing: content`(Chrome 123+ / FF 122+ /
    // Safari 17+)讓 textarea 自動 grow to content,匹配 view wrap 真實高度。
    // Fallback rows 仍保留給舊 browser(rows attr 在 field-sizing 支援時被覆蓋)。
    return (
      <Textarea
        autoFocus
        variant="naked"
        aria-label={ariaLabel}
        size={sizeForInput(size)}
        // 2026-07-28:原本 field-sizing + rows 估算是本檔的呼叫端膠水,只有 cell 有、InlineEdit 沒有
        // → 兩者 edit 高度漂移。已提升為 Textarea `autoSize` 能力,兩個語境共用同一份實作。
        autoSize
        defaultValue={v}
        onChange={(e) => onDraft?.((e.target as HTMLTextAreaElement).value)}
        onBlur={(e) => onCommit?.((e.target as HTMLTextAreaElement).value)}
        // 多行:走 edit-in-place 鍵盤結算 SSOT(IME guard + Esc 分層 + Cmd/Ctrl+Enter commit;
        // plain Enter=換行)。commitOnEnter:false → 純 Enter 不攔。
        {...editSettleKeyProps({
          onCommit: (e) => onCommit?.((e.target as HTMLTextAreaElement).value),
          onCancel: () => onCancel?.(),
          commitOnEnter: false,
        })}
      />
    )
  }
  return (
    <Input
      autoFocus
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      defaultValue={v}
      onChange={(e) => onDraft?.(e.target.value)}
      onBlur={(e) => onCommit?.(e.target.value)}
      {...makeKeyHandler(onCommit, onCancel)}
    />
  )
}

function NumberCell({ value, meta, mode, size, onCommit, onCancel, onDraft, ariaLabel }: CellComponentProps) {
  // currency 透過 columnType-aware prefix:type='currency' → 預設 '$'(可 override)
  const isCurrency = meta?.type === 'currency'
  const prefix = isCurrency ? (meta?.prefix ?? '$') : meta?.prefix
  // React #310 fix:useState 必在 view early-return 前無條件呼叫。同一 memo'd cell instance
  // 在 view↔edit 切換時被重用(render site = data-table.tsx `MemoCellSlot`,無 key={mode}),hook 數量不可變,
  // 否則 Rules of Hooks violation → React #310 crash。對齊 combobox/select hoist pattern。
  const initial = typeof value === 'number' ? value : null
  const [localValue, setLocalValue] = React.useState<number | null>(initial)
  if (mode === 'view') {
    return (
      <NumberInput
        variant="naked"
        mode="view"
        aria-label={ariaLabel}
        value={value as number | null}
        // size 必傳(同 StringCell)— currency/number cell 字級隨 DataTable size 變,對齊 Field SSOT。
        size={size}
        prefix={prefix}
        suffix={meta?.suffix}
        precision={meta?.precision}
        locale={meta?.locale}
      />
    )
  }
  // Edit mode value pre-fill canonical(2026-05-05):NumberInput edit 強制 controlled
  // (`value={value ?? ''}`)— 若 NumberCell 以 `defaultValue` 傳入,NumberInput value=undefined → ''
  // empty。對齊 cell-as-input「edit mode 自動帶入 view 值」(對齊 Notion / Airtable 共識),
  // 改用 local state controlled。User typing → setLocalValue;blur/Enter → onCommit(localValue)。
  // (initial + useState 已 hoist 到 view-return 前 — 見上方 React #310 fix。)
  return (
    <NumberInput
      autoFocus
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      value={localValue}
      onChange={(v) => { setLocalValue(v); onDraft?.(v) }}
      prefix={prefix}
      suffix={meta?.suffix}
      precision={meta?.precision}
      onBlur={() => onCommit?.(localValue)}
      // 單行:走 edit-in-place 鍵盤結算 SSOT(IME guard + Esc 分層 + Enter commit)。
      // commit localValue(controlled state,非 e.target.value)。
      {...editSettleKeyProps({
        onCommit: () => onCommit?.(localValue),
        onCancel: () => onCancel?.(),
      })}
    />
  )
}

// Cell-as-input dismiss canonical(2026-05-05):defaultOpen=true 開始 → user click 外 popover 關
// → 元件 fire onOpenChange(false) → cell call onCancel exit edit。否則 cell 卡 edit mode 不可 re-trigger
// (對齊 Airtable / Notion canonical:click 外即關)。
const dismissOnClose = (onCancel?: () => void) => (open: boolean) => { if (!open) onCancel?.() }

// Mode-keyed remount canonical(2026-05-05):view↔edit 切換時,因 React reconciliation 同 type 同
// position 會重用 instance,導致 `useState(defaultOpen)` 只在首次 mount 跑(那時 mode='view'
// defaultOpen 沒給→預設 false)。後續 mode='edit' 即使傳 defaultOpen=true 也無效。
// Fix:`key={mode}` 強制 React unmount + remount,每次切 mode 都重跑 useState init。
// 對齊 Notion / Airtable cell-as-input「view 跟 edit 是不同 mount cycle」語義。

function DateCell({ value, meta, mode, size, onCommit, onCancel, ariaLabel, row }: CellComponentProps) {
  if (mode === 'view') {
    return (
      <DatePicker
        key="view"
        variant="naked"
        mode="view"
        value={value as string | null}
        size={size}
        formatOptions={meta?.formatOptions}
        locale={meta?.locale}
        // 2026-07-08 user 拍板 A 案(推翻 2026-05-10/06-26 兩次拍板,per 6 家 benchmark 6/6 共識
        // Ant/MUI X/AG Grid/Atlaskit/Notion/Airtable:view 態零恆顯型別 icon;editable
        // affordance 統一 = hover outline(field.spec.md L4)。showDisplayEndIcon 不再傳
        //(prop 保留為 spreadsheet-flavored 消費端 opt-in 逃生門,見 field.spec.md L6)。
      />
    )
  }
  return (
    <DatePicker
      key="edit"
      autoFocus
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      value={typeof value === 'string' ? value : null}
      showTime={meta?.includeTime === true}
      // 日曆面的週起始日跟這一欄的「本週」篩選同一個值(meta.weekStartsOn ?? 由 meta.locale 推;filter-operators.spec.md「8. 邊界案例」)
      weekStartsOn={resolveWeekStartsOn(meta?.locale, meta?.weekStartsOn)}
      // 不可選日期(BL-142;meta.disabledDate(date, row)):轉給 DatePicker 既有的 disabledDate,長相與行為沿用 date-picker.spec.md「不可選日期」
      disabledDate={typeof meta?.disabledDate === 'function' ? (date: Date) => meta.disabledDate(date, row) : undefined}
      onChange={(v) => onCommit?.(v)}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

function TimeCell({ value, meta, mode, size, onCommit, onCancel, ariaLabel }: CellComponentProps) {
  if (mode === 'view') {
    return (
      <TimePicker
        key="view"
        variant="naked"
        mode="view"
        value={value as string | null}
        size={size}
        formatOptions={meta?.formatOptions}
        locale={meta?.locale}
        // showDisplayEndIcon 不傳 — 2026-07-08 A 案:view 態零恆顯 icon(同 DateCell 註)
      />
    )
  }
  return (
    <TimePicker
      key="edit"
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      value={typeof value === 'string' ? value : null}
      showSeconds={meta?.showSeconds === true}
      minuteStep={meta?.minuteStep}
      secondStep={meta?.secondStep}
      onChange={(v) => onCommit?.(v)}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

function SelectCell({ value, meta, mode, size, row, onCommit, onCancel, ariaLabel }: CellComponentProps) {
  // View canonical(2026-05-05):cell IS variant,default plain text(no Tag pill 疊在 cell border 內)。
  // Consumer 可在 column meta.display='tag' opt-in 內容導向的 Tag 視覺(category 含色彩標籤等)。
  // 對齊 JTable / AG Grid「renderer/editor 視覺一致」canonical。
  const displayMode = (meta?.display as 'plain' | 'tag' | undefined) ?? 'plain'
  // 依列可選項(2026-11-26,user 第五輪 C4「B:只列可選的」;data-table.spec.md「七、Column Type」):只有編輯器的選單換成這一列的清單,
  // 檢視態仍用整欄 meta.options 查顯示文字。目前的值不在這一列清單時由 rowSelectOptions 從整欄補回(顯示為已選、不被清掉)。
  // hook 必在下方 view 分支 early return 之前(React #310 hook 順序)。
  const editOptions = React.useMemo(
    () => (mode === 'edit'
      ? rowSelectOptions(meta?.options ?? [], row !== undefined && typeof meta?.getRowOptions === 'function' ? meta.getRowOptions(row) : undefined, value)
      : undefined),
    [mode, meta, row, value],
  )
  if (mode === 'view') {
    return (
      <Select
        key="view"
        variant="naked"
        mode="view"
        value={value as string | null}
        options={meta?.options ?? []}
        size={size}
        display={displayMode}
        // showDisplayEndIcon 不傳 — 2026-07-08 A 案:view 態零恆顯 icon(同 DateCell 註)
        selectedItemRenderer={meta?.selectedItemRenderer}  // 2026-07-08 WM 戰役:status 類彩色 cell 顯示通道
      />
    )
  }
  return (
    <Select
      key="edit"
      autoFocus
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      selectedItemRenderer={meta?.selectedItemRenderer}
      options={editOptions ?? []}
      value={value as string | null | undefined}
      onChange={(v) => onCommit?.(v)}
      // B7(2026-05-05):cell 編輯時支援 inline search,沿用 Select.searchable 機制(對齊 cell-as-input
      // 「沿用既有輸入框互動」原則)。Default false,consumer 在 meta.searchable 開啟。
      searchable={meta?.searchable === true}
      display={displayMode}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

function MultiSelectCell({ value, meta, mode, size, onCommitLive, onCancel, ariaLabel }: CellComponentProps) {
  const wrap = meta?.wrap === true
  if (mode === 'view') {
    return (
      <Combobox
        key="view"
        variant="naked"
        mode="view"
        value={(value as string[] | null) ?? []}
        options={meta?.options ?? []}
        wrap={wrap}
        size={size}
        // showDisplayEndIcon 不傳 — 2026-07-08 A 案:view 態零恆顯 icon(同 DateCell 註)
      />
    )
  }
  // Multi 用 onCommitLive(commit 但不 exit edit)— 每勾一項即時生效,popover 持續開
  // 直到點外面;onOpenChange(false) → onCancel exit edit。對齊 Notion / Linear / Airtable canonical。
  return (
    <Combobox
      key="edit"
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      options={meta?.options ?? []}
      value={Array.isArray(value) ? (value as string[]) : []}
      onChange={(v) => onCommitLive?.(v)}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

function PersonCell({ value, mode, size, onCommit, onCancel, meta, ariaLabel }: CellComponentProps) {
  if (mode === 'view') {
    // 2026-07-08 A 案:view 態零恆顯 icon(同 DateCell 註)
    return <PeoplePicker key="view" variant="naked" mode="view" value={value as PersonValue | null} size={size} />
  }
  return (
    <PeoplePicker
      key="edit"
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      value={value as PersonValue | null}
      people={meta?.people ?? []}
      // PeoplePicker onChange 永遠 emit array(API contract);single mode commit 取首位
      onChange={(next) => onCommit?.(next[0] ?? null)}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

function MultiPersonCell({ value, mode, size, onCommitLive, onCancel, meta, ariaLabel }: CellComponentProps) {
  if (mode === 'view') {
    // 2026-07-08 A 案:view 態零恆顯 icon(同 DateCell 註)
    return <PeoplePicker key="view" variant="naked" mode="view" value={(value as PersonValue[]) ?? []} size={size} />
  }
  // Multi 用 onCommitLive(commit 但不 exit edit)— 每勾一人即時生效,popover 持續開
  // 直到點外面;onOpenChange(false) → onCancel exit edit。對齊 multiSelect canonical。
  return (
    <PeoplePicker
      key="edit"
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      value={Array.isArray(value) ? (value as PersonValue[]) : []}
      people={meta?.people ?? []}
      onChange={(next) => onCommitLive?.(next)}
      defaultOpen
      onOpenChange={dismissOnClose(onCancel)}
    />
  )
}

/**
 * 布林格的主要動作(切換)= 整格都是點擊範圍(2026-11-27,data-table.spec.md「格的主要動作:整格是點擊範圍」)。
 * 做法同網址格的延伸連結(LinkInput `renderLinkAnchor` 的 `stretch`):控件自己的 `::before` 鋪滿最近的定位祖先(格本來就 `relative`),
 * 所以點格裡任何地方 = 點控件本身(Radix 照常切換、照常送出),滑過整格 = 滑過控件(控件自己的滑過色 + 手形)——
 * 懸停回饋與點擊範圍同一塊(hit-area-canonical「懸停回饋 ≡ 命中區」)。控件盒子本身不變(勾選框 16 / 開關 20×40),焦點框仍畫在盒子上。
 * `data-bool-stretch`:試算表沒選中的格第一下只選格 —— 格帶 `data-dt-select-first` 時 data-table.css 先收起延伸區(同網址格)。
 */
const BOOLEAN_CELL_STRETCH = "cursor-pointer before:absolute before:inset-0 before:content-['']"

function BooleanCell({ value, mode, meta, size, isEditable, onCommit, ariaLabel }: CellComponentProps) {
  const cellLabels = React.useContext(DataTableCellLabelsContext)
  // boolean 不分 read/edit mode — view 渲 mode='view' 純展示;editable 時直接 toggle Checkbox。
  // 不可編(!isEditable)→ 走 view branch,Checkbox mode="view" 純展示不接 onCheckedChange(唯讀格沒有主要動作,不鋪延伸區)。
  if (mode === 'view' && !isEditable) {
    // size 傳入 → boolean 值 icon(Check/X)@lg 縮放對齊其他 cell(對齊 editable 分支同 size 邏輯)
    // 唯讀格不分 meta.control:開關欄、勾選欄都畫同一組 ✓ / ✗(資料型別是 boolean,控件只是可編輯時的寫法;2026-11-27 決策頁第 9 題乙)
    return <Checkbox variant="naked" size={size === 'lg' ? 'lg' : 'md'} mode="view" checked={value === true} />
  }
  if (meta?.control === 'switch') {
    // 開關欄(meta.control 'switch',2026-11-27 決策頁第 9 題乙;判準 checkbox.spec.md「表格格子裡」):
    // 跟勾選格同一套 —— 整格都切換並送出(試算表模式點空白處第一下選格,見 BOOLEAN_CELL_STRETCH)、Enter / F2 把焦點放進控件(CELL_WIDGET_SELECTOR 認 button)、
    // 讀屏名字同勾選格(meta.ariaLabel(字串或依列函式)> 欄標題 > 預設)。尺寸對齊勾選框:sm / md 用 Switch md(20×40)、lg 用 Switch lg(24×48)。
    return (
      <SwitchPublic
        size={size === 'lg' ? 'lg' : 'md'}
        checked={value === true}
        onCheckedChange={(checked) => onCommit?.(checked === true)}
        aria-label={ariaLabel ?? cellLabels.toggleCell} // 最後一層 fallback(同下方勾選格)
        data-bool-stretch=""
        className={BOOLEAN_CELL_STRETCH}
      />
    )
  }
  return (
    <Checkbox
      size={size === 'lg' ? 'lg' : 'md'}
      checked={value === true}
      data-bool-stretch=""
      className={BOOLEAN_CELL_STRETCH}
      onCheckedChange={(checked) => onCommit?.(checked === true)}
      // 名字:`ariaLabel` 已由 data-table.tsx `cellAccessibleName` 解析(meta.ariaLabel 字串 / 依列函式 > 欄名;2026-11-29 H9)> DS 預設 `toggleCell`
      aria-label={ariaLabel ?? cellLabels.toggleCell}
    />
  )
}

/**
 * UrlCell(2026-11-06 user「照①乙②b」;data-table.spec.md「Navigate-valued cell 通用類別」第 1 條):
 *   view branch = `<LinkInput mode="view">`(URL parse / hostname 顯示 / 不合法的值畫成一般文字,SSOT 在 LinkInput);
 *   連結盒子只有網址文字那麼寬(LinkInput `renderLinkAnchor`),點擊範圍延伸到整格:格裡 Pencil 以外點了開連結,能不能編輯都一樣
 *   (有連結的格因此不是點格即編輯的格,data-table.tsx `isLinkInputValueLinkable`;但能編輯的格滑過照樣出淺框 = 這格可以編輯,
 *   data-table.tsx `cellShowsEditableHover`,2026-11-10)。editable 時右側 Pencil 在滑過格 / 鍵盤走到時出現,
 *   是滑鼠唯一、也是鍵盤的編輯入口(格本身不是 Tab 停靠點,同 link-input.spec.md「外框本身不是 tab stop」)。
 *   Pencil = Button text xs iconOnly(24、無框;2026-10-28 user「Q4用乙'」,inline-action.spec.md 實例表
 *   「DataTable body cell internal — 檢視態滑過才出現的動作」),由 LinkInput 的 `viewEditAction` 自己畫(單一主人);
 *   表格只給出現時機(`revealGroup: 'cell'` = 滑過格 / 格裡有鍵盤焦點,td 帶 `group/cell`)與按下去做什麼(`onRequestEdit`)。
 *   出現時浮在字上、不讓位,被蓋住的字淡出(2026-12-06 BL-251;row-suffix.spec.md「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」)。
 *   演進:2026-10-13 前是 24px 有框的 Button tertiary xs(表格自己拼在 LinkInput 外面)→ 2026-10-13 行內小按鈕 ItemInlineAction → 本版。
 *   edit branch = plain `<Input variant="naked">`(LinkInput edit 預設顯示成連結,格子需要直接打字 —— data-table.spec.md 編輯表 url 列寫明);
 *   URL 驗證留給 consumer 的 onCellCommit(data-table.spec.md cellErrors,表格不另加內建驗證)。
 */
function UrlCell({ value, meta, mode, size, isEditable, onRequestEdit, onCommit, onCancel, ariaLabel }: CellComponentProps) {
  if (mode === 'view') {
    // showDisplayEndIcon ← D path Phase 2(2026-05-08):Field naked wrapper 包 anchor,與 Input edit 同 chrome。
    // 修 I1:原無條件 true 違反「= isEditable」knob 等式(field-controls.spec.md cell 例外),改等式。
    // 可編輯時再給 viewEditAction:鉛筆由 LinkInput 畫在自己外殼的右側槽(data-table.spec.md 編輯表 url 列),是滑鼠唯一的編輯入口。出現時機 = `revealGroup: 'cell'`(item-anatomy ItemSuffix
    // hoverReveal 同一份,`hoverGroup="cell"` 出現時浮在字上:滑過格 / 格裡有鍵盤焦點,不用 focus-within —— r1b DT-06;瞬間出現不淡入;
    // guard scripts/tests/test-hover-revealed-affordances.mjs)。鈕自己 stopPropagation:鉛筆已經進編輯,不讓格的點擊規則再處理一次。
    // 不可編 URL 不給(純 view 顯示連結,無編輯入口)。
    // 格裡鉛筆以外點了開連結,能不能編輯都一樣(2026-11-06 user「照①乙②b」;data-table.spec.md「Navigate-valued cell 通用類別」):
    // `linkHitAreaFromHost` 讓連結的延伸範圍鋪到格(格本來就 `relative`);試算表沒選中的格第一下只選格(data-table.css)。
    // 空值 / 不是網址 = 沒有連結,可編輯的格照其他可編輯格點格進編輯(data-table.tsx `isLinkInputValueLinkable`)。
    return (
      <LinkInput
        variant="naked"
        mode="view"
        value={value as string | null}
        label={meta?.linkLabel}
        // 值的前綴圖示(link-input.spec.md「值的前綴圖示」):在連結裡、跟字同色,LinkInput 自己畫
        icon={meta?.linkIcon}
        size={size}
        showDisplayEndIcon={isEditable === true}
        viewEditAction={isEditable ? { onClick: () => onRequestEdit?.(), revealGroup: 'cell' } : undefined}
        linkHitAreaFromHost
      />
    )
  }
  // edit mode value pre-fill canonical(2026-05-05):LinkInput edit `value` prop 強制 controlled
  // (line 113 `useState(value ?? '')`)+ `showLink = !editing && hasValidValue` 預設顯 link 不顯 input
  // → cell-as-input editing 場景需要 input 直接 focus 編輯。改用 plain `<Input>`(uncontrolled
  // `defaultValue` 正確 pre-fill,Input.tsx `value={value}` 是 undefined → uncontrolled 走 defaultValue)。
  // URL 驗證等 deferred 到 commit phase(consumer 可在 onCommit 時 validate)。
  return (
    <Input
      autoFocus
      variant="naked"
      aria-label={ariaLabel}
      size={sizeForInput(size)}
      defaultValue={value != null ? String(value) : ''}
      onBlur={(e) => onCommit?.(e.target.value)}
      {...makeKeyHandler(onCommit, onCancel)}
    />
  )
}

/**
 * TitleCell — 可開啟的文字欄(`type: 'title'`;2026-11-29 實作,user 2026-11-27 H7 定案;data-table.spec.md「Navigate-valued cell 通用類別」):
 *   與 UrlCell 同一套 —— 檢視態同一個 LinkInput 外殼(`showDisplayEndIcon` = 可編輯)、同一顆鉛筆(`viewEditAction`,出現時機 `revealGroup: 'cell'`)、
 *   同一個延伸點擊範圍(`linkHitAreaFromHost`),只把值換成「開這一筆的詳情」(LinkInput `viewOpenAction`):這一列有網址(`meta.getRowHref`)= 真連結,
 *   一般左鍵呼叫 `meta.onRowOpen(row)`(有傳時)、中鍵 / Cmd·Ctrl+點照瀏覽器開新分頁;只有 `onRowOpen` = 按鈕。
 *   字靜止主文字色、滑過才換連結色。沒有可開的目標(兩個都沒傳、或這一格沒有字)= 跟一般文字格一模一樣(StringCell),
 *   判斷與 data-table.tsx 分「點格即編輯」同一支(lib/navigate-valued.ts `cellHasOpenTarget`)。
 *   編輯器 = 文字格的編輯器(StringCell edit:Input;欄標了 `wrap: true` 時 Textarea)。
 */
function TitleCell(props: CellComponentProps) {
  const { value, meta, mode, size, row, isEditable, onRequestEdit, ariaLabel } = props
  const cellLabels = React.useContext(DataTableCellLabelsContext)
  // 字前的前置節點(`meta.getRowStartContent`,BL-201):檢視才畫 —— 開詳情時在連結 / 按鈕裡(點得到、跟著連結色),不能開時在文字格的前置槽;
  // 編輯 = 打字狀態不畫(StringCell 的編輯器不收它)。換行照 `meta.wrap`(兩條檢視路徑都吃),節點對第一行
  const startContent = cellStartContent('title', meta, row)
  if (mode !== 'view' || !cellHasOpenTarget('title', value, meta, row)) return <StringCell {...props} startContent={startContent} />
  const onRowOpen = typeof meta.onRowOpen === 'function' ? meta.onRowOpen as (row: unknown) => void : undefined
  const href = titleRowHref(meta, row) ?? undefined
  return (
    <LinkInput
      variant="naked"
      mode="view"
      value={titleCellText(value)}
      size={size}
      showDisplayEndIcon={isEditable === true}
      viewEditAction={isEditable ? { onClick: () => onRequestEdit?.(), revealGroup: 'cell', ariaLabel: cellLabels.editCell(ariaLabel ?? '') } : undefined} // 鉛筆名 =「編輯」+ 這一格的名字(DataTableCellLabels.editCell)
      viewOpenAction={{ onClick: onRowOpen ? () => onRowOpen(row) : undefined, href, startContent, wrap: meta?.wrap === true, maxLines: (meta as { maxLines?: number }).maxLines }}
      linkHitAreaFromHost
    />
  )
}

// ── Registry ────────────────────────────────────────────────────────────────
//
// type → cell component。新增 columnType 必同步註冊一條(否則 fallback 到 string)。

export const cellRegistry: Record<ColumnType, ComponentType<CellComponentProps>> = {
  string:      StringCell,
  number:      NumberCell,
  currency:    NumberCell,  // 共用 NumberCell — currency-ness 走 meta.type 判 prefix='$'
  date:        DateCell,
  time:        TimeCell,
  select:      SelectCell,
  multiSelect: MultiSelectCell,
  person:      PersonCell,
  multiPerson: MultiPersonCell,
  boolean:     BooleanCell,
  url:         UrlCell,
  title:       TitleCell,
}

/** Resolve cell component by type;default = StringCell(consumer 沒設 type 的 fallback)。
 *  2026-05-12 Stream C Cluster B fix:wrap with FieldSurfaceProvider `surface='table-cell'`
 *  讓所有 Cell 內的 Field family controls 透過 `useFieldSurface()` 取得「我在 cell 裡」context,
 *  取代散落的 `variant === 'naked'` cell-detection heuristic + per-prop hardcoded padding。
 *
 *  **2026-05-13 (a) perf fix(user 拍板 + codex V1 verdict + Layer A grep root cause)**:
 *  原 factory pattern 每次 call 在 function body 內宣告新 `CellWithSurface` FC closure → 每 scroll
 *  × 每 visible cell 都 return 新 FC reference → React 認 component type 變,**整 subtree mount/
 *  unmount cascade**(Field + ItemPrefix/Suffix + Avatar / Tag / PersonDisplay)。
 *  Fix:每 ColumnType **module-level 預建** wrapped FC + `React.memo`,resolve 走 cached map,
 *  identity stable across scroll → memo 真生效 + subtree 不 mount/unmount。
 *  Cite world-class:AG Grid「cell renderer per-type stable reference」/ MUI X DataGrid「memoized
 *  subcomponents」/ Glide Data Grid「DOM virtualization 加解掛 = bottleneck」。 */
const cellWithSurfaceCache = new Map<ColumnType | '_default_', ComponentType<CellComponentProps>>()

function buildCellWithSurface(Inner: ComponentType<CellComponentProps>, key: string): ComponentType<CellComponentProps> {
  const CellWithSurface = React.memo(function CellWithSurface(props: CellComponentProps) {
    return (
      <FieldSurfaceProvider surface="table-cell">
        {/* 2026-06-08:把 table-density size 經獨立 surface-size context 注給 child Field controls,
            漏傳 size 的 cell 也自動繼承(根治「新 cell 漏傳 size」class);size primitive 不破壞 memo identity。*/}
        <FieldSurfaceSizeProvider size={props.size}>
          {/* 2026-07-08 user 拍板:cell 可編輯訊號經獨立 boolean context 注給 child Field controls,
              讓 useFieldEmptyDisplay 分流「可編輯 cell 空 view → 空白」vs「不可編輯 cell → '-'」。
              boolean primitive 不破壞 memo identity(同 size context)。 */}
          <FieldSurfaceEditableProvider isEditable={props.isEditable ?? false}>
            <Inner {...props} />
          </FieldSurfaceEditableProvider>
        </FieldSurfaceSizeProvider>
      </FieldSurfaceProvider>
    )
  })
  ;(CellWithSurface as { displayName?: string }).displayName = `CellWithSurface(${key})`
  return CellWithSurface as ComponentType<CellComponentProps>
}

// Pre-build per-type cached wrapped components(module-level,one-time init)
for (const type of Object.keys(cellRegistry) as ColumnType[]) {
  cellWithSurfaceCache.set(type, buildCellWithSurface(cellRegistry[type], type))
}
cellWithSurfaceCache.set('_default_', buildCellWithSurface(StringCell, 'StringCell-fallback'))

export function resolveCellComponent(type?: ColumnType): ComponentType<CellComponentProps> {
  return cellWithSurfaceCache.get(type ?? '_default_') ?? cellWithSurfaceCache.get('_default_')!
}
