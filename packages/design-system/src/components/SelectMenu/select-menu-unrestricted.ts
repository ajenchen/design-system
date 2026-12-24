/**
 * @internal — 只給 select-menu.tsx 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * SelectMenu「不限」列什麼時候出現,與兩條開發模式警告(規則 select-menu-unrestricted.spec.md「出現條件」;互斥與全選分母仍住 select-menu.tsx 的
 * handleSelect / handleSelectAll,那段刻意不拆)。2026-12-08 從 select-menu.tsx 原樣搬出(該檔 823 行,超過 scripts/gates/static/code-quality-audit.mjs
 * 凍結的 814 行;同 select-menu-keyboard.ts / select-menu-text.ts 的拆法),判斷與警告字一字未改。
 *
 * ── 消費的 SSOT ──
 * - Command 的 `commandFilter`:遠端模式自己比「不限」時,用跟本機過濾**同一支**函式,才不會本機一套標準、遠端另一套
 * - 搜尋字在觸發欄位時的比對:select-menu.tsx 的 labelMatchesSearch(一條規則,由呼叫端傳進來,這裡不另寫)
 */
import { commandFilter } from '../Command/command-search'
import { dsDevWarn } from '../../lib/dev-warnings'

// ── 不限:什麼時候出現(2026-09-18 user 拍板)────────────────────────────────
//
// 兩條各自獨立的規則:
//
// **(a) 三種訊息列的情境一律不出現**(user 原話:「這三種狀態有需要出現不限的選項嗎?應該不用
// 出現吧」)——載入中 / 清單真的沒東西 / 遠端還沒打字。這一條由 `!optionsLoading` 與閒置時的
// `visibleOptionCount > 0`(呼叫端的 visibleOptions.length)兩個條件落地。
//
// **(b) 搜尋時,跟一般選項一樣照關鍵字配對**(user 原話:「如果要可以搜得到,不是應該遠端和
// 非遠端都搜得到嗎?但前提是關鍵字要有配對到吧?然後遠端搜尋的話,應該要等結果都回傳回來了
// 才一起跟其他一般選項同時秀出?」)。
//   本機(cmdk 自己過濾):照渲染出來,cmdk 用 `value` + `keywords` 比,跟其他選項同一套規則。
//   遠端(`shouldFilter={false}`,cmdk 不過濾):cmdk 幫不上忙,自己用**同一支** `commandFilter`
//     比一次;「等結果回傳」由 `!optionsLoading` 保證(載入中不出現)。
//
// 2026-09-18 之前這裡寫的是 `isIdle`(搜尋框一有字就整列不渲染)。那不是 user 說的,是我自己
// 放寬的 —— 後果是打「不限」兩個字會得到「沒有選項」,而那一列上一秒還在第一行(實測),
// 同時我傳的 `keywords` 變成永遠到不了的死碼。
//
// 這個條件同時解掉一個**不做就會無聲壞掉**的問題:cmdk 的訊息列只在「筆數 = 0」時渲
//(`node_modules/cmdk`:`P(u => u.filtered.count === 0) ? <div cmdk-empty> : null`)。
// 本機模式「不限」是一顆會被註冊、也會被過濾的普通列,筆數自然正確;遠端模式不過濾,
// 但它只在配對到時才渲染,所以「沒有選項」該出現的時候仍然出得來。兩邊都不需要 `forceMount`
//(那會讓它不被計入筆數,反而造成「不限 + 沒有選項」同時出現)。
// 搜尋字在觸發欄位時 cmdk 不過濾(shouldFilter=false),所以本機也要自己比,用跟一般選項同一條(呼叫端的 labelMatchesSearch;
// 2026-09-30 前這裡把「本機」一律當成 cmdk 在過濾 → 打「fo」清單出現「不限、Food」、反白在「不限」,Enter 就把「不限」取消了)

/** 「不限」列的出現條件要讀的狀態(名字與 select-menu.tsx 裡同名的變數一一對應)。 */
export interface UnrestrictedRowState {
  multiple: boolean
  unrestricted: boolean
  /** 選項還沒到手:在抓,或抓失敗 */
  optionsLoading: boolean
  /** 關鍵字是空的(去頭尾空白後) */
  isIdle: boolean
  /** 遠端搜尋(`filterOption={false}`,cmdk 不過濾) */
  isRemote: boolean
  /** 搜尋字在觸發欄位(受控 search、本元件不畫搜尋框) */
  isTriggerSearch: boolean
  /** 本元件要列的選項(select-menu.tsx `visibleOptions`) */
  visibleOptionCount: number
  search: string
  unrestrictedValue: string
  unrestrictedLabel: string
  labelMatchesSearch: (label: string) => boolean
}

/** 「不限」列這一輪要不要渲染(規則見上方兩條)。 */
export function showUnrestrictedRow(s: UnrestrictedRowState): boolean {
  const unrestrictedMatchesSearch = s.isIdle
    ? s.visibleOptionCount > 0
    : s.isRemote ? commandFilter(s.unrestrictedValue, s.search, [s.unrestrictedLabel]) > 0
    : !s.isTriggerSearch || s.labelMatchesSearch(s.unrestrictedLabel)
  return s.multiple && s.unrestricted && !s.optionsLoading && unrestrictedMatchesSearch
}

/** 開發模式警告(每次渲染查一次,同搬出前在元件本體裡的位置)。 */
export function warnUnrestrictedMisuse(s: { unrestricted: boolean; multiple: boolean; isRemote: boolean; unrestrictedValue: string; options: readonly { value: string }[] }) {
  // 保留值跟真實選項撞名 → cmdk 以 value 當 identity,撞名會雙亮 + 選錯(同 `__create__` 的病)
  if (process.env.NODE_ENV !== 'production' && s.unrestricted && s.options.some((o) => o.value === s.unrestrictedValue)) {
    dsDevWarn('select-menu/unrestricted-value-collision', `[SelectMenu] unrestrictedValue「${s.unrestrictedValue}」跟某個選項的 value 撞名了,改傳一個不會撞的 unrestrictedValue。`)
  }
  // 開了「不限」卻一個可選選項都沒有 = 這個選單根本不給選,設定本身沒有意義
  //(user 原話:「那就表示這個東西根本不給選啊，怪設計」)
  if (process.env.NODE_ENV !== 'production' && s.unrestricted && s.multiple && !s.isRemote && s.options.length === 0) {
    dsDevWarn('select-menu/unrestricted-without-options', '[SelectMenu] 開了 unrestricted 但一個選項都沒有 —— 只有「不限」可選的選單沒有意義,請確認選項來源。')
  }
}
