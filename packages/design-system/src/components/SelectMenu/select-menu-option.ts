/**
 * SelectMenu 的選項資料形狀與轉換(2026-12-03 自 select-menu.tsx 搬出:本體超過 800 行上限;內容原樣,只加 `checkboxColor`)。
 * select-menu.tsx 轉出 `SelectMenuOption` / `SelectMenuGroupConfig` / `toSelectMenuOption`,Select / Combobox 既有的 import 路徑不變。
 */
import type * as React from 'react'
import type { LucideIcon } from 'lucide-react'
import type { AvatarData } from '@/design-system/components/Avatar/avatar'
import type { CategoricalHue } from '@/design-system/tokens/categorical-color'

export interface SelectMenuOption {
  value: string
  label: string
  description?: string
  icon?: LucideIcon
  /** icon 染色 className(2026-07-08:status 類彩色 option;M30 primitive schema 擴充) */
  iconClassName?: string
  avatar?: AvatarData
  /**
   * 選項前綴的自訂節點(2026-11-26,workspace F 組 F4-2):例如工作項類型清單每列前面的類型方塊。轉給 MenuItem 的 `startContent`。
   * - 與 `icon` / `avatar` 三選一(`../Menu/menu-item.spec.md`「❌ `startIcon` / `avatar` / `startContent` 三者不可同時使用」)。
   * - 節點尺寸 = 該列的 `ICON_SIZE[size]`(`../Menu/menu-item.spec.md` 前綴尺寸那一列,與 `icon` 同一格)。
   * - 類型方塊本身每種 size 的邊長、圖案大小、圓角、筆畫**待 C5 定案**(workspace F 組 F4-1),本欄位只開槽、不定方塊規格。
   * - Select 欄位上的已選值前綴跟著選中項畫(同 `icon`,`../Select/select.spec.md` 圖示對照表)。
   */
  startContent?: React.ReactNode
  /**
   * 多選時這一列勾選框的類別色(2026-12-03 BL-213;轉給 MenuItem 的 `checkboxColor`,`../Menu/menu-item.spec.md`):勾選框同時當顏色圖例
   * (例:行事曆「來源」每一列染成來源色)。單選沒有勾選框,不作用。M30(b):SelectMenu 是 MenuItem 的包裝,MenuItem 的列欄位逐一轉傳。
   */
  checkboxColor?: CategoricalHue
  /** 停用:選不到;多選已選的也拿不掉(combobox.spec.md「停用而已選的那一項」) */ disabled?: boolean
  /** 停用時說明為什麼不能選(配 `disabled`;方向鍵停得到、滑過 / 停到出側邊 Tooltip、讀屏固定念;原因不寫進 `description`)—— select-menu.spec.md「邊界案例」 */ disabledReason?: string
  group?: string
}

/**
 * SelectMenuOption 的全部鍵 —— 包裝元件(Select / Combobox)的轉換只住 `toSelectMenuOption`,照這份鍵表逐鍵轉發(M30(b))。
 * 2026-11-26 前 Select / Combobox 各寫一份手寫物件,兩份都漏轉 `iconClassName`(git log -S 查無曾轉過),TypeScript 結構型別不報錯。
 */
const SELECT_MENU_OPTION_KEYS = ['value', 'label', 'description', 'icon', 'iconClassName', 'avatar', 'startContent', 'checkboxColor', 'disabled', 'disabledReason', 'group'] as const
type SelectMenuOptionKey = typeof SELECT_MENU_OPTION_KEYS[number]
// 型別斷言:SelectMenuOption 新增欄位卻沒加進鍵表 → 第一行型別錯;鍵表寫了不存在的鍵 → 第二行型別錯(npm run build:lib 紅,CI 必跑)
const optionKeysAllForwarded: [Exclude<keyof SelectMenuOption, SelectMenuOptionKey>] extends [never] ? true : Exclude<keyof SelectMenuOption, SelectMenuOptionKey> = true
const optionKeysAllExist: [Exclude<SelectMenuOptionKey, keyof SelectMenuOption>] extends [never] ? true : Exclude<SelectMenuOptionKey, keyof SelectMenuOption> = true
void optionKeysAllForwarded
void optionKeysAllExist

/**
 * 包裝元件的選項(`extends SelectMenuOption`,可多帶自己的欄位)→ SelectMenu 的選項:只留 SelectMenuOption 的鍵、逐鍵照抄。
 * `suppressPrefixIcon`:這一列不畫前綴圖形(Select tag 模式:選單列是純文字,欄位上是 Tag)—— `icon` 與 `startContent` 都是前綴圖形,一起收(AI 推導)。
 */
export function toSelectMenuOption(opt: SelectMenuOption, opts: { suppressPrefixIcon?: boolean } = {}): SelectMenuOption {
  const out: Partial<Record<SelectMenuOptionKey, unknown>> = {}
  for (const key of SELECT_MENU_OPTION_KEYS) out[key] = opt[key]
  if (opts.suppressPrefixIcon) {
    out.icon = undefined
    out.startContent = undefined
  }
  return out as SelectMenuOption
}

/**
 * `filterOption`(select-menu.spec.md「遠端搜尋」的表):`true` 用 DS 的比對、`false` 遠端搜尋、函式 = 產品決定這一項留不留。
 * 函式收(選項, 打的字):打的字去掉頭尾空白、大小寫照打的;還沒打字不呼叫。Select / Combobox 用同一個型別,PeoplePicker 的選項換成人員。
 */
export type SelectMenuFilterOption<TOption = SelectMenuOption> = boolean | ((option: TOption, search: string) => boolean)

export interface SelectMenuGroupConfig {
  key: string
  label: string
}
