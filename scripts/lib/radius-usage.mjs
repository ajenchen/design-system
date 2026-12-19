// ═══════════════════════════════════════════════════════════════════════════
// 圓角照用途 —— 例外清單的比對(2026-11-15;閘 scripts/gates/browser/radius-usage-invariant.mjs 呼叫)
// ═══════════════════════════════════════════════════════════════════════════
//
// user 2026-11-15:「本來在該使用什麼圓角的時候不就要動腦想看到底怎樣用才符合ds規範嗎？」
// 判定本身(judgeRadius / RULE_TEXT / cornerPx)2026-12-19(BL-710)搬進隨 npm 出貨的 packages/design-system/tools/ui-geometry/index.mjs:
// 產品端 `npm run verify:consumer` 的 audit:a11y 與 DS 閘量同一份 UI 幾何對照表,判定只住那裡;這裡只轉出,舊的 import 路徑照用。

export { RADIUS_RULE_TEXT as RULE_TEXT, cornerPx, judgeRadius } from '../../packages/design-system/tools/ui-geometry/index.mjs'

/**
 * 例外 / 待決清單的一筆有沒有對到這個元素;對到就回對中的那一個 story 寫法(stories 裡的一項,結尾 * = 開頭相同),沒對到回 null。
 * 呼叫端用回傳值記「這一項用過」—— 清單裡任何一項沒用過 = 過期。
 * el.violation.rule = 圓角的 R0–R3,或 UI 幾何對照表其他列的 id(chrome-header-height 等)。
 */
export function entryMatch(entry, story, el) {
  if (entry.rule && entry.rule !== el.violation?.rule) return null
  if (entry.tag && entry.tag !== el.tag) return null
  const classes = new Set(String(el.cls).split(/\s+/))
  if (!(entry.classIncludes ?? []).every((c) => classes.has(c))) return null
  return entry.stories.find((s) => (s.endsWith('*') ? story.startsWith(s.slice(0, -1)) : story === s)) ?? null
}
