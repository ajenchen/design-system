// DataTable 逐像素基準對照閘(scripts/data-table-baseline-invariant.mjs)的判定 —— 純函式,不開瀏覽器。
// 兩件事:① 宣告清單檔裡哪幾筆在這一次生效(activeDeclarations);② 比完之後結束碼是什麼(judgeBaselineRun)。
// 判定表與突變在閘的 --selftest(scripts/test-data-table-baseline-invariant.mjs 跑它)。
//
// **宣告清單為什麼要對基準那一份取差**(2026-12-04,BL-168 第 0 項):清單檔進 repo、跟著改畫面的 commit 一起改;合併之後,
// 下一支 PR 的基準(main)已經含那次改動,清單裡那幾筆在下一支 PR 一定「宣告了卻沒變」。若要求每次發版後有人去清空清單,
// 就是靠人記得(M37:拿「清單裡有這一筆」代替「這一次的改動宣告過」)。所以生效的只有**候選這邊有、基準那一份沒有**的筆數 ——
// 合併後自動失效,清單本身留作帳本。同一則範例之後再被改,另加一筆(change 不同)就會再生效。

/** @typedef {{ key: string, change: string, reason: string }} Declaration */

const ENTRY_KEYS = ['change', 'key', 'reason']

/**
 * 讀清單檔的內容(已 JSON.parse);形狀不對丟例外(閘把它當儀器失效)。
 * @param {unknown} doc
 * @param {string} label
 * @returns {Declaration[]}
 */
export function parseDeclarations(doc, label) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error(`${label}:最外層要是物件`)
  if (doc.schemaVersion !== 1) throw new Error(`${label}:schemaVersion 要是 1`)
  if (!Array.isArray(doc.entries)) throw new Error(`${label}:entries 要是陣列`)
  return doc.entries.map((entry, i) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error(`${label}:entries[${i}] 要是物件`)
    const keys = Object.keys(entry).sort()
    if (JSON.stringify(keys) !== JSON.stringify(ENTRY_KEYS)) throw new Error(`${label}:entries[${i}] 的欄位要正好是 ${ENTRY_KEYS.join(' / ')}(收到 ${keys.join(' / ')})`)
    for (const k of ENTRY_KEYS) if (typeof entry[k] !== 'string' || entry[k].trim() === '') throw new Error(`${label}:entries[${i}].${k} 要是非空字串`)
    return { key: entry.key, change: entry.change, reason: entry.reason }
  })
}

/**
 * 這一次生效的宣告 = 候選清單裡、基準清單沒有的那幾筆(以 key + change 認)。基準沒有這個檔(null)= 全部生效。
 * 同一個 key 在生效的筆數裡出現兩次 → 丟例外(兩個理由各說各的,哪一個算數說不清)。
 * @param {Declaration[]} candidate
 * @param {Declaration[] | null} base
 * @returns {Map<string, Declaration>}
 */
export function activeDeclarations(candidate, base) {
  const id = (d) => `${d.key}\u0000${d.change}`
  const old = new Set((base ?? []).map(id))
  const active = new Map()
  for (const d of candidate) {
    if (old.has(id(d))) continue
    if (active.has(d.key)) throw new Error(`宣告清單裡「${d.key}」這一次生效了兩筆(${active.get(d.key).change} / ${d.change})—— 併成一筆`)
    active.set(d.key, d)
  }
  return active
}

/**
 * 比完之後的結束碼。
 * @param {{
 *   planned: string[],                 這一次(這一片)要比的鍵
 *   universe?: string[],               全部分片合起來的鍵(分片跑時給;不給 = planned)—— 「宣告的鍵不在比對範圍」對它判,
 *                                      「宣告會變卻沒變」只對這一片判(別片的宣告由別片判)
 *   results: { key: string, status: 'same' | 'changed' | 'no-table' | 'error' }[],
 *   declared: Map<string, Declaration> | Set<string>,   生效的宣告
 *   fullScope: boolean,                沒有用 --only / --limit / --set 縮小範圍(縮小時,不在範圍內的宣告不判)
 * }} input
 * @returns {{ code: 0 | 1 | 2, unexpected: string[], stale: string[], outOfScope: string[], compared: number, errors: number, reason: string }}
 */
export function judgeBaselineRun({ planned, universe = planned, results, declared, fullScope }) {
  const keys = declared instanceof Map ? [...declared.keys()] : [...declared]
  const declaredSet = new Set(keys)
  const plannedSet = new Set(planned)
  const changed = results.filter((r) => r.status === 'changed').map((r) => r.key)
  const errors = results.filter((r) => r.status === 'error').length
  const compared = results.filter((r) => r.status === 'same' || r.status === 'changed').length
  const missing = planned.filter((k) => !results.some((r) => r.key === k))
  const unexpected = changed.filter((k) => !declaredSet.has(k))
  const stale = keys.filter((k) => plannedSet.has(k) && !changed.includes(k))
  const universeSet = new Set(universe)
  const outOfScope = fullScope ? keys.filter((k) => !universeSet.has(k)) : []
  const base = { unexpected, stale, outOfScope, compared, errors }
  // 儀器失效先於任何裁決:量不到 / 沒比到 / 有計畫內的項目沒有結果 —— 沒量到不是通過,也不是「有變」
  if (errors > 0) return { ...base, code: 2, reason: `${errors} 則量不到` }
  if (missing.length > 0) return { ...base, code: 2, reason: `${missing.length} 則計畫內的項目沒有結果(第一則 ${missing[0]})` }
  if (compared === 0) return { ...base, code: 2, reason: '一則都沒比到(全部沒有表格,或範圍被篩空)' }
  if (unexpected.length || stale.length || outOfScope.length) {
    const parts = []
    if (unexpected.length) parts.push(`沒宣告卻有變 ${unexpected.length} 則`)
    if (stale.length) parts.push(`宣告會變卻沒變 ${stale.length} 則`)
    if (outOfScope.length) parts.push(`宣告的鍵不在比對範圍 ${outOfScope.length} 則(打錯字、範例已刪或改名)`)
    return { ...base, code: 1, reason: parts.join(';') }
  }
  return { ...base, code: 0, reason: `有變的 ${changed.length} 則與宣告相符` }
}
