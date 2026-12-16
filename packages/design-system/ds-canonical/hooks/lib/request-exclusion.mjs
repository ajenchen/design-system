// request-exclusion.mjs —— 「排除詞要直接修飾這一次請求才放行」的唯一判法(helper,非註冊 hook)。
//
// 消費者(一份判準兩處消費,M37;2026-12-15 BL-NEW-2 → 0.1.0-beta.167 從 scripts/tools/release-self-audit.mjs 搬來):
//   - scripts/tools/release-self-audit.mjs(stop_self_audit.sh Mechanism 12「請 user 說發版」):HEAD_EXCLUDE / NARROW_HEAD_EXCLUDE 與 headClause 的動詞前一段。
//   - lib/ask-route.mjs(stop_self_audit.sh Mechanism 13「該不該問」):命中處前面同一子句;否定 / 過去 / 描述過去被擋 / 撤回。
// 放在 hooks/lib:ds-canonical 隨 npm 套件出貨,hooks/lib 只 import 同目錄,不能反向 import repo 的 scripts/。
//
// 判法(BL-539 ⓐ,fail-closed;沿革與判定表 = scripts/tests/tools/test-release-self-audit.mjs「BL-539」、
// hooks/tests/test_stop_self_audit.sh「Test 167」):取請求前那一段裡**最後一個**排除詞,它要**緊貼**請求才排除;
// 中間只准夾呼叫端給的已知填充字(清單來自判定表實證),夾了任何別的字 = 視為轉回請求、照擋。
//   第一版「排除詞在子句任何位置 / 6 字內就放行」放過了真請求(「這不是催促而是請你說」「撤回舊說法並請你說」「不過請你決定」)。
//   代價(接受的誤擋):中間夾了別的字、其實是在描述的句子會被擋;要描述就讓排除詞緊貼請求,或用逗號分開。

// 「沒問題就在對話說「發版」」:動詞前的「在對話(框)(裡)」是地點,比對前先拿掉。
export const IN_CHAT_TAIL = /在對話(?:框)?(?:裡|中)?\s*$/u

// 排除詞與動詞之間,扣掉填充字之後只准剩請求本身(排除詞若已吃掉「請」—— 再請 / 才請 / 會請 —— 只剩「你」)。
const GAP_REQUEST_TAIL = /(?:請|麻煩|煩請)?(?:你|您)?(?:直接|就)?$/u

/** 請求前那一段裡最後一個排除詞的結尾位置;沒有 = -1。排除詞會重疊(被擋 / 擋下),逐位置試、取最遠的結尾。sticky = 帶 y 旗標的排除詞 regex。 */
export function lastExcludeEnd(head, sticky) {
  let end = -1
  for (let index = 0; index < head.length; index += 1) {
    sticky.lastIndex = index
    const match = sticky.exec(head)
    if (match) end = Math.max(end, index + match[0].length)
  }
  return end
}

/** 排除詞到請求之間那一段:扣掉結尾的請求本身與(在對話框)地點,剩下的只能是填充字(依序吃掉,同一位置取最長的那個),吃完什麼都不剩 = 排除詞緊貼請求。 */
export function gapOnlyFillers(gap, fillers) {
  let rest = gap.replace(/\s+/gu, '').replace(IN_CHAT_TAIL, '').replace(GAP_REQUEST_TAIL, '')
  for (;;) {
    // 最長的先吃(「算成」不會被「算」吃掉一半留下「成」;M13 清單有這種前綴重疊,M12 兩份清單沒有,行為不變)
    const filler = fillers.filter((word) => rest.startsWith(word)).sort((left, right) => right.length - left.length)[0]
    if (!filler) break
    rest = rest.slice(filler.length)
  }
  return rest === ''
}

/**
 * fail-closed:最後一個排除詞緊貼請求(中間只有填充字)才排除;中間夾了別的字 = 轉回請求,照擋。
 * directModifier 只給測試的對照組用(預設 true = 上面這條規則;hook 一律不傳):false = 退回第一版「排除詞在子句任何位置就放行」,
 * 證明判定表真的靠「緊貼請求」這一條(改用參數,不改壞原始碼再載入)。
 */
export function headExcludes(head, sticky, fillers, { directModifier = true } = {}) {
  const end = lastExcludeEnd(head, sticky)
  if (end < 0) return false
  if (directModifier && !gapOnlyFillers(head.slice(end), fillers)) return false  // BL-539 必修:排除詞沒緊貼請求 = 轉回
  return true
}

// 描述過去被擋 / 引述被擋的句子 / 撤回 / 否定(BL-539 A 收窄;噪音證據 = 四次 M12 誤擋與 2026-12-15 一次 M13 誤擋,逐字見檔頭兩支測試)。
export const NARROW_HEAD_EXCLUDE = /不是|並非|擋下|被擋|擋了|誤擋|太早|過早|撤回|收回|原句|那句|上一則|上一句|前一則|那\s*[0-9０-９一二三四五六七八九十兩幾]+\s*次/u
const NARROW_HEAD_EXCLUDE_AT = new RegExp(NARROW_HEAD_EXCLUDE.source, 'uy')
// 描述過去 / 撤回 / 否定後面只准夾「在」(6af75281 2026-12-11「…不是在請你說「發版」」、規格核對再驗「那句不是在請你說「發版」」)。
// 再次 / 重新 / 仍 在這組**不**安全:「上一則被擋下重新請你說」= 撤回後又請一次,是真請求。
export const NARROW_GAP_FILLERS = Object.freeze(['在'])

/** 描述過去被擋 / 引述被擋 / 撤回 / 否定(NARROW_HEAD_EXCLUDE)直接修飾這一次請求。head = 請求前同一子句(已遮引號)。rules 同 headExcludes(對照組用)。 */
export function narrowHeadExcludes(head, rules = {}) {
  return headExcludes(head, NARROW_HEAD_EXCLUDE_AT, NARROW_GAP_FILLERS, rules)
}
