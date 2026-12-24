/**
 * @internal — SelectMenu 的 DS 預設字(2026-12-01,BL-087 (b))。
 *
 * 取值順序(每個鍵各自):SelectMenu 的同名參數 → I18nProvider `select-menu.<鍵>` → 下面的預設中文(`../../lib/i18n/README.md`「Fallback chain」)。
 * 鍵 = SelectMenu 的參數名(`aria-label` 參數的鍵叫 `ariaLabel`);`listboxLabel` 沒有參數,只經 I18nProvider 換。
 * 住在這裡不在 select-menu.tsx:主檔已超過 `scripts/gates/static/code-quality-audit.mjs` 的 800 行上限,新增的字放旁邊這一支(同 select-menu-keyboard.ts 搬家理由)。
 */
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'

const SELECT_MENU_DEFAULT_TEXT = {
  /** 可建立列的字 */
  createLabel: (query: string) => `直接使用「${query}」`,
  searchPlaceholder: '搜尋…',
  searchAriaLabel: '搜尋選項',
  /** 2026-09-08 user 拍板:一句到底,對應 No options;打開就沒選項與搜尋無結果共用 */
  emptyText: '沒有選項',
  loadingText: '載入選項中',
  /** 選項沒載入成功的整句話;跟 `retryLabel` 相同的字是連結(BL-978,user 2026-12-24 選的字)。參數在 `optionsError` 裡(`message` / `retryLabel`) */
  loadErrorText: '選項載入失敗，請重試',
  retryLabel: '重試',
  /** 2026-09-09:遠端搜尋還沒打字、也沒建議時的提示 */
  searchHintText: '輸入關鍵字搜尋',
  selectAllLabel: '全選',
  deselectAllLabel: '取消全選',
  unrestrictedLabel: '不限',
  /** 2026-09-09 user 拍板「群組標題名叫Suggestion之類的」 */
  suggestionsLabel: '建議',
  /** 浮層(dialog)的讀屏名稱 */
  ariaLabel: '選項清單',
  /** 清單(listbox)的讀屏名稱 —— cmdk List 的 `label`(直接傳 aria-label 會被 cmdk 預設 "Suggestions" 蓋掉) */
  listboxLabel: '選項',
}

export type SelectMenuText = typeof SELECT_MENU_DEFAULT_TEXT

/** SelectMenu 每一個預設字解析成最終的字(`overrides` = SelectMenu 收到的參數;沒傳的鍵照 I18nProvider → 預設) */
export function useSelectMenuText(overrides: Partial<SelectMenuText>): SelectMenuText {
  return useI18nLabels('select-menu', SELECT_MENU_DEFAULT_TEXT, overrides)
}
