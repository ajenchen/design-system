// @internal — LinkInput 的參數型別(只有型別,編譯後不留程式);由 link-input.tsx 轉出,對外的 import 路徑不變。
import type * as React from 'react'
import type { VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import type { FieldMode, FieldVariant, FieldWidth, DisabledPlaceholderProps } from '@/design-system/components/Field/field-types'
import type { fieldWrapperStyles } from '@/design-system/components/Field/field-wrapper'
import type { ItemSuffixHoverGroup } from '@/design-system/patterns/element-anatomy/item-anatomy'

/**
 * @internal — 檢視態(view × 外殼)的編輯入口,只給 DataTable 連結格(跟 naked variant 同一條 cell 通道)。2026-10-28 user「Q4用乙'」:表格網址格滑過才出現的鉛筆是 Button text xs(24、無框),
 * 由 LinkInput 依模式自己換(欄位編輯態 = 行內小按鈕,這裡 = Button xs),宿主只管出現時機與按下去做什麼。
 * 依據 `patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」。
 */
export interface LinkInputViewEditAction {
  /** 按下「編輯連結」:宿主決定怎麼進編輯(DataTable 連結格 = `onRequestEdit`)。鈕帶 `data-link-edit`、不擋冒泡(BL-214);宿主的點擊規則認它略過、不再處理一次 */
  onClick: () => void
  /** 只在這個群組滑過 / 鍵盤焦點時出現(宿主元素要帶 `group/<名>`;瞬間出現不淡入)。不給 = 一直顯示 */
  revealGroup?: ItemSuffixHoverGroup
  /** 鉛筆的讀屏名稱。不給 = 「編輯連結」(網址格);可開啟的文字欄由表格傳「編輯 + 這一格的名字」 */
  ariaLabel?: string
}

/**
 * @internal — 檢視態把值畫成「開這一筆的詳情」(DataTable `type: 'title'`;`../DataTable/data-table.spec.md`「Navigate-valued cell 通用類別」):
 * 值是標題字(不用 `label` / `icon`);外殼、延伸點擊範圍、鉛筆與網址格同一套。`href` = 這一筆的網址(有 = 真連結),`onClick` = 一般左鍵改呼叫它
 * (產品決定怎麼開);只有 `onClick` = 按鈕。兩個至少給一個(DataTable 由 `cellHasOpenTarget` 保證)。
 * `onClick` 名同 `LinkInputViewEditAction.onClick`;155 規格核對前叫 `onOpen`,同字不同義,改掉(理由見 `../DataTable/data-table.spec.md` 命名表 `meta.onRowOpen` 那一列)。`startContent`(BL-201,title 欄 `meta.getRowStartContent`)= 值前面的前置節點;`wrap` / `maxLines` = 換行與截行數(title 欄 `meta.wrap` / `meta.maxLines`)(見 renderOpenValue)。
 */
export interface LinkInputViewOpenAction { onClick?: () => void; href?: string; startContent?: React.ReactNode; wrap?: boolean; maxLines?: number }

export interface LinkInputProps
  // `defaultValue` 一併 Omit(2026-07-05 deep-audit A.1b):spec.md「controlled-only,不支援
  // defaultValue」宣稱的型別面機械封鎖 — 原本仍在型別 surface 且經 {...props} spread 到已
  // controlled 的 input(React dev warning)。
  // 原生 `width` / `height` 一併 Omit(2026-11-15「尺寸:甲」;理由同 input.tsx InputProps 上方註解):寫了不報錯也不生效。
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange' | 'width' | 'height'>,
    Omit<VariantProps<typeof fieldWrapperStyles>, 'mode' | 'variant' | 'width'>, DisabledPlaceholderProps {
  mode?: FieldMode
  /**
   * 寬度軸(field-controls.spec.md「寬度軸」):`'fill'`(預設)撐滿容器 / 數字 = 固定寬(px;窄容器裡不超出容器)。
   * 套在有外框的那幾態(編輯 / 唯讀 / 停用,以及 `showDisplayEndIcon` 的檢視外殼);純文字的檢視態沒有外框,寬度跟著文字。
   */
  width?: Exclude<FieldWidth, 'hug'>
  /**
   * Visual chrome(2026-05-05 Phase B3)。對齊 FieldContext.variant 透傳。
   * - `'default'`(預設)— Field wrapper 完整 chrome(form / Field 內嵌)。
   * (2026-07-09 `bare` variant 退役;naked = cell-as-input substrate,@internal)
   *
   * mode='view' 時 chrome 無視覺意義(view 完全無 wrapper);chrome 僅作用於 edit / readonly / disabled。
   */
  variant?: FieldVariant
  error?: boolean
  value?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  /** 自訂顯示文字（非編輯時）。值不是能開的網址時不套,照原字顯示(link-input.spec.md) */
  label?: string
  /**
   * 值的前綴圖示(2026-11-27 user 定案;link-input.spec.md「值的前綴圖示」):畫在顯示的字前面、**在連結裡**,
   * 跟字同為連結色(滑過一起變色)、一起算點擊與滑過範圍;排法同「一般值加圖示」(Select 欄位上的值圖示:圖示 + 間距 8 + 字),
   * 截斷時圖示不縮、字截斷;停用時跟字一起變停用色。值不是網址時跟一般文字同色照畫;空值與打字狀態不畫【後三者 AI 推導】。
   * 讀屏略過圖示,連結的名字仍是顯示的字。
   * **不是 `startIcon`**(field-controls.spec.md「startIcon」= 提示欄位用途的灰色圖示、不屬於值):這個圖示是值的一部分,由使用端依值傳入,
   * DS 不依網址自動判類型。與 `label` 一對(值的顯示字 / 值的圖示,同 `SelectOption` 的 `label` / `icon`)。表格網址欄用 `meta.linkIcon`。
   */
  icon?: LucideIcon
  /**
   * View 態是否包 Field naked wrapper(D-path opt-in,2026-05-08)
   * — DataTable cell view↔edit 像素級對齊用。預設 false(檢視態只畫值:裸 anchor;理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,
   *   見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * 設 true 時 view 走 fieldWrapperStyles(naked variant)包覆 anchor,
   * 與 cell edit (`<Input naked>`) 同 DOM 結構,消除 Layer-B padding mismatch。
   * **本元件沒有型別 icon**(edit 無 endIcon,UrlCell 用 plain Input edit;`icon` 是值的圖示、畫在連結裡,不是型別 icon)→ 這個開關只給 wrapper;
   * 可編輯時的編輯入口另由 `viewEditAction` 畫(那是 action,不是型別 icon)。
   */
  showDisplayEndIcon?: boolean
  /**
   * @internal — view 態的編輯入口(2026-10-28 user「Q4用乙'」):給了才在外殼裡畫右側槽 + Button text xs「編輯連結」(24、無框),
   * view 一律走外殼(同 `showDisplayEndIcon=true`)。目前只有 DataTable 可編輯的連結格傳。見 `LinkInputViewEditAction`。
   */
  viewEditAction?: LinkInputViewEditAction
  /** @internal — 值畫成「開這一筆的詳情」的按鈕(只有 DataTable `type: 'title'` 的格傳;見 `LinkInputViewOpenAction`) */
  viewOpenAction?: LinkInputViewOpenAction
  /**
   * @internal — 「框裡 Pencil 以外點了開連結」的範圍交給宿主(2026-11-06,user「照①乙②b」):預設延伸範圍 = LinkInput
   * 自己的框(外殼 / 檢視那一行);設 true 時改成最近的定位祖先,宿主自己負責 `position: relative`。
   * 目前只有 DataTable 網址格傳(能不能編輯都延伸到整格;格本來就是 `relative`)。
   */
  linkHitAreaFromHost?: boolean
  /**
   * 打字狀態可一鍵清空(2026-11-21,user 2026-11-19 拍板提案 A;link-input.spec.md「可清除(clearable)」)。與 Select / Combobox /
   * DatePicker / TimePicker 的 `clearable` 同名同語意、預設關:只在編輯模式的**打字狀態**、框裡有字時,右側出現清除 ×
   *(Field 共用的那一顆 `Field/field-clear-button.tsx`)。按 × = 清掉打的字(草稿)、焦點留在輸入框,**不**當場提交;
   * 跟原生輸入框清空一樣送出 `input` 事件(使用端接的 `onInput` 收得到,例:清掉自己給的錯);
   * 之後照既有規則結算(離開 / Enter:空白 = 清值、合法 = 提交、不合法 = 紅框),Esc 還原原值。連結狀態沒有 ×(照舊只有 Pencil)。
   * 何時開照 select.spec.md「何時開 clearable」:「沒有網址」是有效值(選填)才開。
   */
  clearable?: boolean
  /**
   * 網址不合法時框下那一行說明的字(2026-11-22,user 11-22 確認頁拍板丙;link-input.spec.md「驗證」「錯誤說明」)。
   * 不給(或空字串)= 預設「請輸入網址，例如 acme.com」。只能換字、不能關掉:紅框之外一定要有字(form-validation.spec.md「A11y 預設」)。
   * 包在 `<Field>` 裡時這行出在 Field 的錯誤區(FieldError 同位置同長相);使用端自己的 `<FieldError>` 有字時以使用端為準,不出兩行。
   */
  errorText?: string
  /**
   * LinkInput 自己的驗證結果有變時呼叫(link-input.spec.md「驗證」「錯誤說明」):`invalid` = 現在是不是「網址不合法」那一態(紅框 + 說明),
   * `draft` = 當下框裡的字。結算(離開 / Enter)出不合法 → true;開始打字、按 ×、Esc、結算成合法或空白 → false。
   * 不合法的字不會經 `onChange` 送出來(onChange 只送合法網址或空白)—— 要自己寫說明、或在表單層擋送出,用這一支。
   */
  onInvalidChange?: (invalid: boolean, draft: string) => void
}
