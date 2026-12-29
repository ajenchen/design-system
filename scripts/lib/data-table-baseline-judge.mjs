// DataTable 逐像素基準對照閘(scripts/tools/data-table-baseline-invariant.mjs)的判定 —— 純函式,不開瀏覽器。
// 兩件事:① 宣告清單檔裡哪幾筆在這一次生效(activeDeclarations);② 比完之後結束碼是什麼(judgeBaselineRun)。
// 判定表與突變在閘的 --selftest(scripts/tests/tools/test-data-table-baseline-invariant.mjs 跑它)。
//
// **宣告清單為什麼要對基準那一份取差**(2026-12-04,BL-168 第 0 項):清單檔進 repo、跟著改畫面的 commit 一起改;合併之後,
// 下一支 PR 的基準(main)已經含那次改動,清單裡那幾筆在下一支 PR 一定「宣告了卻沒變」。若要求每次發版後有人去清空清單,
// 就是靠人記得(M37:拿「清單裡有這一筆」代替「這一次的改動宣告過」)。所以生效的只有**候選這邊有、基準那一份沒有**的筆數 ——
// 合併後自動失效;已在上一個發布點的筆數可整批移出(帳本 = 那個發布點的同一個檔)。同一則範例之後再被改,另加一筆(change 不同)就會再生效。

/** @typedef {{ elements: string, geo: number, class: number, style: number, pixels: 0 | { within: [number, number, number, number] } | { size: string } } | { tables: string }} Measured */
/** @typedef {{ key: string, change: string, reason: string, measured?: Measured, evidence?: {base: string, candidate: string} }} Declaration */
/** @typedef {{ attr: 'class' | 'style', pattern: string, replacement: string, moved?: 'to-parent', seenIn?: string, seenOn?: 'ci', change: string, reason: string }} Rewrite */
/** @typedef {{ selector: string, seenIn?: string, change: string, reason: string }} AddedElement */
/** @typedef {{ child: string, wrapper: string, seenIn?: string, change: string, reason: string }} UnwrappedElement */

const ENTRY_KEYS = ['change', 'key', 'reason']

// The legacy contract compares sets. A reviewed pair additionally binds what the user saw.
// Never infer an expected image from the free-text reason, or from the current run.
function checkEvidence(pair, label) {
  if (!pair || typeof pair !== 'object' || Array.isArray(pair) ||
      Object.keys(pair).sort().join(',') !== 'base,candidate' ||
      ![pair.base, pair.candidate].every(value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value))) {
    throw new Error(`${label} 需要 base 及 candidate 的兩份 SHA-256`)
  }
}

/**
 * 一則量到的變動,寫成可以記進宣告的樣子(2026-12-26,BL-1403)。
 * 為什麼要記:宣告過的只核對名字,同一版之後真的改壞那一則也是綠(BL-1360 讓 7 則宣告過的又多了幾筆 class 不同,當時看不到)。
 * 元素、位置、class、style 記**幾筆不同**:CI 與本機逐則相同(2026-12-26 對過兩份 CI 紀錄)。像素記 0,或「變的像素都在這一塊以內」——
 * 字的邊緣每台機器差一點,像素數不能逐一相等(同一則本機 2283、CI 2785);那一塊由宣告的人照量到的範圍寫,可以寬幾格。
 * 抓不到的(照實寫):筆數沒變、只是換成別的 class 或數字,而且畫面與位置都沒變;或像素本來就記一塊,又在那一塊裡面變。
 * @param {object} r compareOne 的結果
 * @returns {Measured}
 */
export function measuredOf(r) {
  if (r.geoDiff === undefined) return { tables: String(r.tables) }
  const pixels = r.pixelDiff === 0 ? 0 : r.pixelDiff === -1 ? { size: r.pixelSize } : { within: r.pixelBox }
  return { elements: String(r.elements), geo: r.geoDiff, class: r.classDiff, style: r.styleDiff, pixels }
}

/** 宣告記的跟量到的不同在哪;相同 → null。像素:記 0 就要 0;記一塊,量到的要落在那一塊以內(變沒了也算不同) */
export function measuredMismatch(expected, actual) {
  const same = Object.keys(actual).every((k) => k === 'pixels' || expected[k] === actual[k]) && Object.keys(expected).length === Object.keys(actual).length
  const [e, a] = [expected.pixels, actual.pixels]
  const inside = e?.within && a?.within ? a.within.every((v, i) => (i < 2 ? v >= e.within[i] : v <= e.within[i])) : JSON.stringify(e) === JSON.stringify(a)
  return same && inside ? null : `宣告 ${JSON.stringify(expected)}、量到 ${JSON.stringify(actual)}`
}

const isCount = (v) => Number.isInteger(v) && v >= 0
function checkMeasured(m, label) {
  const bad = (why) => { throw new Error(`${label}.measured ${why}(照 changed.json 的 measured 抄)`) }
  if (!m || typeof m !== 'object' || Array.isArray(m)) bad('要是物件')
  const keys = Object.keys(m).sort().join()
  if (keys === 'tables') return typeof m.tables === 'string' || bad('的 tables 要是字串')
  if (keys !== 'class,elements,geo,pixels,style') bad(`的欄位要正好是 elements / geo / class / style / pixels(收到 ${keys})`)
  if (typeof m.elements !== 'string' || ![m.geo, m.class, m.style].every(isCount)) bad('的 elements 要是字串,geo / class / style 要是非負整數')
  const p = m.pixels
  if (p !== 0 && !(Array.isArray(p?.within) && p.within.length === 4 && p.within.every(isCount)) && typeof p?.size !== 'string') bad('的 pixels 要是 0、{ within: [左, 上, 右, 下] } 或 { size }')
}

export function readExpectedChanges(doc) {
  const keys = doc?.changed
  if (!Array.isArray(keys) || keys.some(k => typeof k !== 'string' || !k.trim()) || new Set(keys).size !== keys.length) {
    throw new Error('changed 必須是沒有重複的鍵陣列')
  }
  if (!Object.hasOwn(doc, 'evidence')) return new Set(keys)
  const pairs = doc.evidence
  if (!pairs || typeof pairs !== 'object' || Array.isArray(pairs) || Object.keys(pairs).length !== keys.length) {
    throw new Error('evidence 與 changed 必須逐鍵相符')
  }
  return new Map(keys.map(key => {
    if (!Object.hasOwn(pairs, key)) throw new Error(`evidence 缺少 ${key}`)
    checkEvidence(pairs[key], key)
    return [key, { evidence: pairs[key] }]
  }))
}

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
    if (Object.hasOwn(entry, 'evidence')) checkEvidence(entry.evidence, `${label}:entries[${i}]`)
    if (Object.hasOwn(entry, 'measured')) checkMeasured(entry.measured, `${label}:entries[${i}]`)
    const keys = Object.keys(entry).filter(k => k !== 'evidence' && k !== 'measured').sort()
    if (JSON.stringify(keys) !== JSON.stringify(ENTRY_KEYS)) throw new Error(`${label}:entries[${i}] 的欄位要正好是 ${ENTRY_KEYS.join(' / ')}(收到 ${keys.join(' / ')})`)
    for (const k of ENTRY_KEYS) if (typeof entry[k] !== 'string' || entry[k].trim() === '') throw new Error(`${label}:entries[${i}].${k} 要是非空字串`)
    return { ...entry }
  })
}

const REWRITE_KEYS = ['attr', 'change', 'pattern', 'reason', 'replacement']

/**
 * 讀清單檔的 `rewrites`(選填):**寫法換了、畫面不變**的機械式替換(2026-12-04,BL-168 (1))。
 * 為什麼要有:閘除了幾何與截圖,也比每個元素的 class / style 屬性(畫面上看不到的狀態 —— 滑過、聚焦 —— 只有 class 變了才看得出來)。
 * 把儲存格內距從 `padding-block` 拆成上下兩條,每一張表每一格的 style 字串都變了,但固定列高的表畫面一個像素都沒變;
 * 把這幾百則寫成「有變」= 宣告清單說謊(性質是「畫面有變的集合」)。所以寫法替換另外宣告:比之前先套在候選那一邊(正規式 → 基準的寫法),
 * 其餘差異照樣算有變。跟宣告同一個取差規則(候選有、基準沒有的才生效),沒套到的替換 = 清單過期。
 * `seenIn` = 一定套得到它的那一則的鍵(2026-12-26,BL-1402)。CI 固定分片,每一片只看得到自己那幾則,「一次都沒套到」沒有人判得出來;
 * 寫明在哪一則,輪到那一則的那一片就判得出來,不必等各片合起來。生效的每一條都要寫。
 * `seenOn: 'ci'` = 那一則要 CI 的字型才套得到(字比較寬、被截斷了才跳出提示);CI 照判,別台印出來不判。
 * `moved: 'to-parent'` = 那一段原封不動搬到爸爸身上(2026-12-26,BL-1237:高度上限從捲動盒搬到外面那一層)。比之前把基準的那一段也搬過去再逐字比,
 * 所以搬完數字不一樣照樣算有變。pattern 要從頭認起(`^`),指名到那一種元素;replacement 要是空字串。
 * @param {unknown} doc
 * @param {string} label
 * @returns {Rewrite[]}
 */
export function parseRewrites(doc, label) {
  const list = doc && typeof doc === 'object' && !Array.isArray(doc) ? doc.rewrites : undefined
  if (list === undefined) return []
  if (!Array.isArray(list)) throw new Error(`${label}:rewrites 要是陣列`)
  return list.map((entry, i) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error(`${label}:rewrites[${i}] 要是物件`)
    const keys = Object.keys(entry).sort()
    if (JSON.stringify(keys.filter((k) => !['moved', 'seenIn', 'seenOn'].includes(k))) !== JSON.stringify(REWRITE_KEYS)) throw new Error(`${label}:rewrites[${i}] 的欄位要正好是 ${REWRITE_KEYS.join(' / ')}(可加 moved、seenIn、seenOn;收到 ${keys.join(' / ')})`)
    if (Object.hasOwn(entry, 'moved') && (entry.moved !== 'to-parent' || entry.replacement !== '' || !/^\^/.test(entry.pattern))) throw new Error(`${label}:rewrites[${i}].moved 只能是 to-parent,而且 pattern 要從 ^ 開始、replacement 要是空字串`)
    if (Object.hasOwn(entry, 'seenOn') && entry.seenOn !== 'ci') throw new Error(`${label}:rewrites[${i}].seenOn 只能是 ci`)
    if (entry.attr !== 'class' && entry.attr !== 'style') throw new Error(`${label}:rewrites[${i}].attr 只能是 class 或 style`)
    for (const k of ['pattern', 'change', 'reason']) if (typeof entry[k] !== 'string' || entry[k].trim() === '') throw new Error(`${label}:rewrites[${i}].${k} 要是非空字串`)
    if (typeof entry.replacement !== 'string') throw new Error(`${label}:rewrites[${i}].replacement 要是字串`)
    try { new RegExp(entry.pattern, 'g') } catch (error) { throw new Error(`${label}:rewrites[${i}].pattern 不是合法的正規式(${error.message})`) }
    return { attr: entry.attr, pattern: entry.pattern, replacement: entry.replacement, ...(entry.moved ? { moved: entry.moved } : {}), ...(entry.seenIn ? { seenIn: entry.seenIn } : {}), ...(entry.seenOn ? { seenOn: entry.seenOn } : {}), change: entry.change, reason: entry.reason }
  })
}

/**
 * 這一次生效的寫法替換 = 候選有、基準沒有的(以 attr + pattern + replacement + moved + change 認)。
 * @param {Rewrite[]} candidate
 * @param {Rewrite[] | null} base
 * @returns {Rewrite[]}
 */
export function activeRewrites(candidate, base) {
  const id = (r) => [r.attr, r.pattern, r.replacement, r.moved ?? '', r.change].join('\u0000')
  const old = new Set((base ?? []).map(id))
  return candidate.filter((r) => !old.has(id(r)))
}

const ADDED_KEYS = ['change', 'reason', 'selector']

/**
 * 讀清單檔的 `added`(選填):**候選新加、看不見的裝飾元素**(2026-12-26,BL-1209)。
 * 為什麼要有:每個元素照文件順序一個對一個比,中間多一個元素,後面幾百個全部錯開一格,整則變成「有變」;
 * 那一則一宣告就只核對名字,同一版之後真的改壞它也看不到。所以指名略過新加的那一種,其他元素照樣一個對一個比、截圖照比。
 * 略過的只能是裝飾:`aria-hidden="true"`、裡面沒有元素也沒有字、不佔位(寬或高連同外距加起來是 0)、同一個爸爸底下只有一個。
 * 量的時候逐個驗,不符的照樣排進去比(= 有變)。取差與過期規則同寫法替換。
 * @param {unknown} doc
 * @param {string} label
 * @returns {AddedElement[]}
 */
export function parseAdded(doc, label) {
  const list = doc && typeof doc === 'object' && !Array.isArray(doc) ? doc.added : undefined
  if (list === undefined) return []
  if (!Array.isArray(list)) throw new Error(`${label}:added 要是陣列`)
  return list.map((entry, i) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error(`${label}:added[${i}] 要是物件`)
    const keys = Object.keys(entry).sort()
    if (JSON.stringify(keys.filter((k) => k !== 'seenIn')) !== JSON.stringify(ADDED_KEYS)) throw new Error(`${label}:added[${i}] 的欄位要正好是 ${ADDED_KEYS.join(' / ')}(可加 seenIn;收到 ${keys.join(' / ')})`)
    for (const k of ADDED_KEYS) if (typeof entry[k] !== 'string' || entry[k].trim() === '') throw new Error(`${label}:added[${i}].${k} 要是非空字串`)
    if (!/^(\[data-[a-z0-9-]+\]|\[aria-hidden\]\.[A-Za-z][\w-]*(?:\[data-[a-z0-9-]+='[\w-]+'\])?)$/.test(entry.selector)) throw new Error(`${label}:added[${i}].selector 只能是一個 data 屬性、或 [aria-hidden] 加一個 class(例:[aria-hidden].dtStickyLane;同一個爸爸底下有好幾個時再加一個 data 值,一條認一個),指名到那一種元素`)
    return { ...entry }
  })
}

/**
 * 這一次生效的「新加的裝飾元素」= 候選有、基準沒有的(以 selector + change 認)。
 * @param {AddedElement[]} candidate
 * @param {AddedElement[] | null} base
 * @returns {AddedElement[]}
 */
export function activeAdded(candidate, base) {
  const old = new Set((base ?? []).map((a) => `${a.selector}\u0000${a.change}`))
  return candidate.filter((a) => !old.has(`${a.selector}\u0000${a.change}`))
}

const UNWRAPPED_KEYS = ['change', 'child', 'reason', 'wrapper']

/**
 * 讀清單檔的 `unwrapped`(選填):**基準有、候選拿掉的空外層**(2026-12-28,BL-1418:每一列外面少一層)。
 * 為什麼要有:跟 `added` 同一個理由,只是反過來 —— 少一層,後面每一個元素都錯開,每一張表都變成「有變」;逐則宣告等於整支不看。
 * 比之前把基準的那一層拿掉,它的 style 原封不動接到裡面那一個的前面再逐字比,所以候選沒把位置搬過去、搬完數字不一樣,照樣算有變。
 * `child` = 裡面那一個(一個 data 屬性);`wrapper` = 外層自己的 class,整串認(`^…$`)。拿掉的只能是空外層:`role="presentation"`、
 * 裡面只有那一個元素、沒有自己的字、位置大小跟裡面那一個完全相同。量的時候逐個驗,不符的照樣排進去比(= 有變)。取差與過期規則同寫法替換。
 * @param {unknown} doc
 * @param {string} label
 * @returns {UnwrappedElement[]}
 */
export function parseUnwrapped(doc, label) {
  const list = doc && typeof doc === 'object' && !Array.isArray(doc) ? doc.unwrapped : undefined
  if (list === undefined) return []
  if (!Array.isArray(list)) throw new Error(`${label}:unwrapped 要是陣列`)
  return list.map((entry, i) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error(`${label}:unwrapped[${i}] 要是物件`)
    const keys = Object.keys(entry).sort()
    if (JSON.stringify(keys.filter((k) => k !== 'seenIn')) !== JSON.stringify(UNWRAPPED_KEYS)) throw new Error(`${label}:unwrapped[${i}] 的欄位要正好是 ${UNWRAPPED_KEYS.join(' / ')}(可加 seenIn;收到 ${keys.join(' / ')})`)
    for (const k of UNWRAPPED_KEYS) if (typeof entry[k] !== 'string' || entry[k].trim() === '') throw new Error(`${label}:unwrapped[${i}].${k} 要是非空字串`)
    if (!/^\[data-[a-z0-9-]+\]$/.test(entry.child)) throw new Error(`${label}:unwrapped[${i}].child 只能是一個 data 屬性,指名到那一種元素`)
    if (!/^\^.*\$$/.test(entry.wrapper)) throw new Error(`${label}:unwrapped[${i}].wrapper 要從 ^ 到 $,認整串 class`)
    try { new RegExp(entry.wrapper) } catch (error) { throw new Error(`${label}:unwrapped[${i}].wrapper 不是合法的正規式(${error.message})`) }
    return { ...entry }
  })
}

/**
 * 這一次生效的「拿掉的空外層」= 候選有、基準沒有的(以 child + wrapper + change 認)。
 * @param {UnwrappedElement[]} candidate
 * @param {UnwrappedElement[] | null} base
 * @returns {UnwrappedElement[]}
 */
export function activeUnwrapped(candidate, base) {
  const id = (u) => [u.child, u.wrapper, u.change].join('\u0000')
  const old = new Set((base ?? []).map(id))
  return candidate.filter((u) => !old.has(id(u)))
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
 *   results: { key: string, status: 'same' | 'changed' | 'no-table' | 'error', measured?: Measured, applied?: string[], evidence?: {base: string, candidate: string} }[],
 *                                      measured = 量到的變動(measuredOf);applied = 這一則套到了哪幾條寫法替換與新元素(id)
 *   requireEvidence?: boolean,
 *   declared: Map<string, Declaration> | Set<string>,   生效的宣告
 *   fullScope: boolean,                沒有用 --only / --limit / --set 縮小範圍(縮小時,不在範圍內的宣告不判)
 *   rewrites?: { id: string, seenIn?: string, seenOn?: 'ci' }[],  生效的寫法替換與新元素,各自一定套得到的是哪一則
 *   ci?: boolean,                      這一次在 CI 上跑(不在 = seenOn: 'ci' 的那幾條不判)
 * }} input
 * @returns {{ code: 0 | 1 | 2, unexpected: string[], stale: string[], outOfScope: string[], staleRewrites: string[], unmeasured: string[], offRecord: string[], unverified: string[], drift: string[], incomparable: string[], compared: number, errors: number, reason: string }}
 */
export function judgeBaselineRun({ planned, universe = planned, results, declared, fullScope, rewrites = [], ci = true, requireEvidence = false }) {
  const keys = declared instanceof Map ? [...declared.keys()] : [...declared]
  const declaredSet = new Set(keys)
  const plannedSet = new Set(planned)
  const changed = results.filter((r) => r.status === 'changed').map((r) => r.key)
  const errors = results.filter((r) => r.status === 'error').length
  const compared = results.filter((r) => r.status === 'same' || r.status === 'changed').length
  const byKey = new Map(results.map(r => [r.key, r]))
  const missing = planned.filter(k => !byKey.has(k))
  const unexpected = changed.filter((k) => !declaredSet.has(k))
  const stale = keys.filter(k => plannedSet.has(k) && byKey.get(k)?.status !== 'changed')
  const universeSet = new Set(universe)
  const outOfScope = fullScope ? keys.filter((k) => !universeSet.has(k)) : []
  // 輪到寫明的那一則、卻沒套到 = 過期;沒寫是哪一則、或寫的鍵哪一片都沒有,也是清單寫錯
  const staleRewrites = rewrites.filter((r) => (plannedSet.has(r.seenIn) ? (ci || r.seenOn !== 'ci') && !byKey.get(r.seenIn)?.applied?.includes(r.id) : fullScope && !universeSet.has(r.seenIn)))
    .map((r) => `${r.id};${r.seenIn ? `應該在 ${r.seenIn}` : '沒寫 seenIn'}`)
  // 宣告過的那幾則:量到的數字要跟宣告記的相同;沒記 = 之後再變也看不到,也算紅
  const unmeasured = [], offRecord = []; let onRecord = 0
  if (declared instanceof Map) for (const key of changed) {
    const d = declared.get(key)
    if (!d || !Object.hasOwn(d, 'reason')) continue
    if (!d.measured) { unmeasured.push(key); continue }
    const why = measuredMismatch(d.measured, byKey.get(key).measured ?? {})
    if (why) offRecord.push(`${key}:${why}`); else onRecord += 1
  }
  const unverified = [], drift = [], incomparable = []
  for (const key of changed) {
    if (!declaredSet.has(key)) continue
    const expected = declared instanceof Map && declared.get(key)?.evidence
    const actual = byKey.get(key).evidence
    if (!expected) unverified.push(key)
    else if (!actual || expected.base !== actual.base) incomparable.push(key)
    else if (expected.candidate !== actual.candidate) drift.push(key)
  }
  const base = { unexpected, stale, outOfScope, staleRewrites, unmeasured, offRecord, compared, errors, unverified, drift, incomparable }
  if (byKey.size !== results.length || results.some(r => !plannedSet.has(r.key))) {
    return { ...base, code: 2, reason: '量測結果有重複或計畫外的鍵' }
  }
  // 儀器失效先於任何裁決:量不到 / 沒比到 / 有計畫內的項目沒有結果 —— 沒量到不是通過,也不是「有變」
  if (errors > 0) return { ...base, code: 2, reason: `${errors} 則量不到` }
  if (missing.length > 0) return { ...base, code: 2, reason: `${missing.length} 則計畫內的項目沒有結果(第一則 ${missing[0]})` }
  if (compared === 0) return { ...base, code: 2, reason: '一則都沒比到(全部沒有表格,或範圍被篩空)' }
  if (incomparable.length) return { ...base, code: 2, reason: `缺量測或參考畫面不一致，無法比對 ${incomparable.length} 則（${incomparable[0]}）` }
  if (unexpected.length || stale.length || outOfScope.length || staleRewrites.length || unmeasured.length || offRecord.length || drift.length) {
    const parts = []
    if (drift.length) parts.push(`已宣告的畫面再次變動 ${drift.length} 則`)
    if (unexpected.length) parts.push(`沒宣告卻有變 ${unexpected.length} 則`)
    if (stale.length) parts.push(`宣告會變卻沒變 ${stale.length} 則`)
    if (outOfScope.length) parts.push(`宣告的鍵不在比對範圍 ${outOfScope.length} 則(打錯字、範例已刪或改名)`)
    if (staleRewrites.length) parts.push(`宣告的寫法替換、新元素沒套到 ${staleRewrites.length} 條(清單過期或寫錯)`)
    if (offRecord.length) parts.push(`宣告過、但量到的跟宣告記的不同 ${offRecord.length} 則`)
    if (unmeasured.length) parts.push(`宣告沒記量到的數字 ${unmeasured.length} 則`)
    return { ...base, code: 1, reason: parts.join(';') }
  }
  if (requireEvidence && unverified.length) return { ...base, code: 2, reason: `缺少已核對的圖像與幾何證據 ${unverified.length} 則（${unverified[0]}）` }
  return { ...base, code: 0, reason: `變更清單相符:宣告過的 ${changed.length} 則裡,量到的數字也核對過 ${onRecord} 則、畫面證據比對過 ${changed.length - unverified.length} 則` }
}

/**
 * 基準建置從哪來(2026-12-04,datatable3 規格核對必修 M1)—— 純函式。
 * 性質(逐字,同閘檔頭):基準 = **合併基底的那一份建置**。預設路徑 tmp/ref-storybook 由 CI 的參考建置那一步建;
 * 夜間 gate-meta 的 lane(scripts/tools/run-gate-meta-tests.mjs,storybook: "lane-build")在 main 排程只建候選一份,沒有參考建置;
 * 分支請求(governance-harnesses.yml 的 push 觸發,HEAD 有合併基底之後的提交)由 workflow 先在合併基底建 tmp/ref-storybook、
 * runner 帶進快照(bringReferenceBuild,0.1.0-beta.168 sched 包修正輪),走 'ref'。main 排程那裡候選本身就是合併基底建的(在 main 上跑:HEAD = origin/main = 合併基底):候選的 build-info.json commit = 合併基底,
 * 而且建置輸入沒有未提交的改動 —— 兩件**直接量**「這份建置的內容 = 合併基底的內容」,不拿「在哪個 lane / 叫什麼名字」代替(M37)。
 * 這時基準與候選是同一份位元組:「畫面有變的集合」依定義是空的,唯一要判的是「這一次生效的宣告也是空的」;
 * 儀器還量不量得到差別由 --selftest 的對照組判(自己比自己 0、每列 +1px / 內容下移 0.5px 必判出),不必把同一份建置自己比 770 則。
 * @param {{ refPresent: boolean, candidateCommit: string | null, head: string, mergeBase: string, inputsClean: boolean }} input
 *   candidateCommit = 候選建置 build-info.json 的 commit;head = 現在的 HEAD;inputsClean = 建置輸入(套件、apps、.storybook)沒有未提交的改動
 * @returns {{ kind: 'ref' | 'candidate-is-base' | 'missing', reason: string }}
 */
export function resolveBaseBuild({ refPresent, candidateCommit, head, mergeBase, inputsClean }) {
  if (refPresent) return { kind: 'ref', reason: '參考建置在(它的 build-info.json commit 另外核對是不是合併基底)' }
  if (!candidateCommit) return { kind: 'missing', reason: '沒有參考建置,候選的 build-info.json 也讀不到 commit' }
  if (head !== mergeBase) return { kind: 'missing', reason: `沒有參考建置,而且 HEAD ${String(head).slice(0, 9)} 有合併基底 ${mergeBase.slice(0, 9)} 之後的提交` }
  if (candidateCommit !== mergeBase) return { kind: 'missing', reason: `沒有參考建置,候選建自 ${candidateCommit.slice(0, 9)}、不是合併基底 ${mergeBase.slice(0, 9)}` }
  if (!inputsClean) return { kind: 'missing', reason: '沒有參考建置;候選建自合併基底,但建置輸入有未提交的改動(建置內容不等於合併基底)' }
  return { kind: 'candidate-is-base', reason: `候選就是合併基底 ${mergeBase.slice(0, 9)} 建的(建置輸入沒有未提交的改動)` }
}
