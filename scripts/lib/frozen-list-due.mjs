/**
 * 凍結名單的登記與讀者(G5;BL-279「凍結名單被當成終點」):每一份「只准縮」的名單 / baseline / 豁免清單都要寫得出
 * 為什麼還清不掉與誰在讀、讀到後做什麼(讀者);登記了就跟 origin/main 比長度,變長合併前停。到期日只給等某件已排定的事的那幾份。純函式、只用語言內建
 * (lib/defense-health.mjs 會被 hook 測試照抄靜態 import 鏈到沒有 node_modules 的暫存夾跑)。
 *
 * 應有集合從 repo 算,不手列,兩條路(M37:檔名是代理,「只准縮」才是性質,所以第二條直接找寫出這個性質的檔):
 *   ① 檔名(frozenListFiles + frozenListUnits):git 追蹤的 JSON、檔名帶 baseline / waiver / allowlist / exemption(s)、不在產生檢視或
 *      消費端投影裡、不是 schema;每個頂層陣列 / 物件欄位(去掉 `_` 開頭與 `$schema`)= 一份,id = `<檔>#<欄位>`(整檔是陣列時 `<檔>#`)。
 *      會多抓到不是名單的欄位(政策設定、量測紀錄),照樣要宣告,宣告成 record 並寫理由 —— 寧可多問一句。
 *   ② 寫出性質的檔(phraseScanFiles + mentionsShrinkOnly):git 追蹤的程式 / JSON(.mjs .cjs .js .sh .py .json)裡寫了「只准縮 / 只能變短 /
 *      只准變少 / 棘輪 / ratchet / shrink-only」的每一支,都要交代:它住著已宣告的名單(id 以 `<檔>#` 開頭),或在
 *      failure-class-registry.json `frozenListSources` 寫 lists(它管的名單 id,名單住別處也行,例:token-registry.json 的
 *      `known.missingSpec`、程式碼裡的常數 `FILE_SIZE_FROZEN`)或 why(為什麼不是名單:一個數字的棘輪、方向相反的覆蓋名單、只是提到)。
 *      所以程式碼裡的常數、檔名對不上的 JSON,只要寫了「只准縮」就會被點名;id 的欄位可以是 JSON 的點路徑(`known.missingSpec`)
 *      或程式碼的常數名(`const X = [...]` / `new Set([...])` / `Object.freeze([...])` / `{...}`)。
 *   ③ 已交代的檔裡又多一份(adjacentConstUnits + siblingUnits):程式碼裡「寫了只准縮那一行」之後 3 行內、最外層的全大寫常數
 *      (`const KNOWN = new Set([...])`)算一份;已宣告的 JSON 點路徑(`known.missingSpec`)的每個兄弟欄位也算一份 ——
 *      同一個檔多一份名單,不會因為檔已經交代過就漏掉。
 *
 * 宣告住 packages/design-system/ds-canonical/references/failure-class-registry.json `frozenListDue`:
 *   { "<檔>#<欄位>": { kind: 'shrink-only', expires?: 'YYYY-MM-DD', why: '為什麼還清不掉', reader: { path, does } }
 *                   | { kind: 'record', why: '為什麼這不是只准縮的名單' } }
 * 判定(judgeFrozenLists):
 *   - 實際有、宣告沒有 → 紅並指名(新增一份名單沒寫理由或讀者)
 *   - 宣告有、實際沒有(locateList 找不到)→ 紅(名單清空移除 / 改名沒同步)
 *   - ② 的檔沒交代 / frozenListSources 交代的檔已經沒寫那個性質 / lists 指到沒宣告的 id → 紅並指名
 *   - shrink-only:why 不到 10 字、寫了的到期日格式錯 / 超過 90 天(judgeDue)→ 紅;
 *     讀者檔不存在、does 不到 10 字、或讀者沒有真的讀它(readerReads 回 false)→ 紅;長度量不到(locateList length = null)→ 紅
 *     (讀者說明寫「印長度」,量不到長度那句就不成立)
 *   - 已過期 → 不在 PR 紅(無關的 PR 不因日曆變紅),由 release:status 防線健康以
 *     defense-health/frozen-list-due/<id> 進合併前停點(defense-health.mjs frozenListDueFindings)
 */

export const FROZEN_LIST_DUE_KEY = 'frozenListDue'
/** 自己寫了到期日的,最晚離今天幾天。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md 「只有等某一件已排定的事做完就該清空的才另寫 `expires`(90 天內)」
export const FROZEN_LIST_HORIZON_DAYS = 90

/**
 * 每份名單的到期日(due:{ id: { expires, why } });today = YYYY-MM-DD。
 * - missing:why 不到 10 個字、或寫了 expires 但日期格式錯 → PR CI 紅(與日曆無關);沒寫 expires = 只准縮、不訂期限,變長由
 *   defense-health.mjs declaredListGrowth / frozenListGrowth 比 origin/main 擋
 * - beyond:到期日離 today 超過 horizonDays → PR CI 紅(只在寫的當下可能紅:日子往後走只會變綠,不會讓無關的 PR 變紅)
 * - expired:到期日 < today → release:status 防線健康進合併前停點(PR CI 不因日曆變紅)
 */
export function judgeDue({ ids, due = {}, today, horizonDays = FROZEN_LIST_HORIZON_DAYS }) {
  const out = { missing: [], beyond: [], expired: [] }
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + horizonDays * 86400000).toISOString().slice(0, 10)
  for (const id of ids) {
    const entry = due[id]
    const dated = entry?.expires !== undefined
    const expires = String(entry?.expires ?? '')
    if ((dated && (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(Date.parse(expires)))) || typeof entry?.why !== 'string' || entry.why.trim().length < 10) out.missing.push(id)
    else if (!dated) continue
    else if (expires > limit) out.beyond.push({ id, expires, limit })
    else if (expires < today) out.expired.push({ id, expires })
  }
  return out
}
/** 讀全部宣告、過期就停的通用讀者(release:status 防線健康)。宣告它當讀者 = 由它印長度、變長或過期進合併前停點。 */
export const GENERIC_READER = 'scripts/lib/defense-health.mjs'
const NAME = /(baseline|waiver|allowlist|allow-list|exemption|exception)/i
/** 寫出「只准縮」這個性質的字(② 用;判定前先去掉不算的檔:schema、產生檢視)。 */
export const SHRINK_PHRASE = /只(?:准|能|可)(?:縮|變短|減少|變少)|shrink-only|only[ -]shrink|ratchet|棘輪/i
export const FROZEN_LIST_SOURCES_KEY = 'frozenListSources'
const CODE_OR_DATA = /\.(?:mjs|cjs|js|sh|py|json)$/
const EXCLUDED = /^(?:\.claude|\.agents|\.codex|template|generated|governance\/generated)\/|^packages\/design-system\/(?:ds-canonical\/fork|product-template)\//

/** git 追蹤的檔案清單 → 可能裝著凍結名單的 JSON 檔(純函式)。 */
export function frozenListFiles(trackedFiles) {
  return trackedFiles
    .filter((path) => path.endsWith('.json') && !path.endsWith('.schema.json') && NAME.test(path.split('/').pop()) && !EXCLUDED.test(path))
    .sort()
}

/** git 追蹤的檔案清單 → 要掃「只准縮」字樣的程式 / JSON(純函式)。 */
export function phraseScanFiles(trackedFiles) {
  return trackedFiles.filter((path) => CODE_OR_DATA.test(path) && !path.endsWith('.schema.json') && !EXCLUDED.test(path)).sort()
}

/** 這段文字有沒有寫出「只准縮」這個性質(純函式)。 */
export function mentionsShrinkOnly(text) {
  return SHRINK_PHRASE.test(String(text ?? ''))
}

/** `<檔>#<欄位>` → { file, key }(欄位可為空 = 整檔)。 */
export function splitListId(id) {
  const at = id.indexOf('#')
  return at < 0 ? { file: id, key: '' } : { file: id.slice(0, at), key: id.slice(at + 1) }
}

function countLiteral(text, open) {
  const close = text[open] === '[' ? ']' : '}'
  let depth = 0
  let items = 0
  let pending = false
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch
      for (i += 1; i < text.length && text[i] !== quote; i += 1) if (text[i] === '\\') i += 1
      if (depth === 1) pending = true
      continue
    }
    if (ch === '/' && text[i + 1] === '/') { while (i < text.length && text[i] !== '\n') i += 1; continue }
    if (ch === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2); if (i < 0) return null; i += 1; continue }
    if (ch === '[' || ch === '{' || ch === '(') { if (depth === 1) pending = true; depth += 1; continue }
    if (ch === ']' || ch === '}' || ch === ')') {
      depth -= 1
      if (depth === 0) return ch === close ? items + (pending ? 1 : 0) : null
      continue
    }
    if (depth === 1 && ch === ',') { if (pending) items += 1; pending = false; continue }
    if (depth === 1 && !/\s/.test(ch)) pending = true
  }
  return null
}

/** 一份 JSON 名單裡總共幾筆:陣列算元素、數字算它的值、有 count 的物件算 count、其他物件把每個值加起來、文字算 1。 */
export function listAmount(value) {
  if (Array.isArray(value)) return value.length
  if (Number.isFinite(value)) return value
  if (!value || typeof value !== 'object') return 1
  return Number.isFinite(value.count) ? value.count : Object.values(value).reduce((sum, item) => sum + listAmount(item), 0)
}

/**
 * 一份名單在不在、有幾筆(純函式;text = 那個檔的內容)。JSON:欄位是點路徑,陣列算元素數、物件算鍵數;
 * 另給 amount = 裡面總共幾筆(listAmount),比長度用它:同一格多一筆、鍵沒變多也看得到。
 * 程式碼:`const|let|var <名> = [ / { / new Set( / new Map( / Object.freeze(`,數最外層的元素。找不到 → found false;
 * 找到但數不出來 → length null(量不到,不當 0)。
 */
export function locateList(id, text) {
  const { file, key } = splitListId(id)
  if (text === null || text === undefined) return { found: false, length: null }
  if (file.endsWith('.json')) {
    let value
    try { value = JSON.parse(text) } catch { return { found: false, length: null } }
    for (const part of key ? key.split('.') : []) value = value && typeof value === 'object' ? value[part] : undefined
    if (!value || typeof value !== 'object') return { found: false, length: null }
    return { found: true, length: Array.isArray(value) ? value.length : Object.keys(value).length, amount: listAmount(value) }
  }
  if (!/^[A-Za-z_$][\w$]*$/.test(key)) return { found: false, length: null }
  const decl = new RegExp(`(?:const|let|var)\\s+${key}\\s*=\\s*(?:new\\s+(?:Set|Map)\\s*\\(\\s*|Object\\.freeze\\s*\\(\\s*)*`).exec(text)
  if (!decl) return { found: false, length: null }
  const open = decl.index + decl[0].length
  if (text[open] !== '[' && text[open] !== '{') return { found: true, length: null }
  return { found: true, length: countLiteral(text, open) }
}

/**
 * 通用讀者真的讀:去掉註解行後,要有一行把 frozenListDueFindings 的結果接進防線健康(`frozenListDue = frozenListDueFindings(`)。
 * 只有函式定義(`function frozenListDueFindings(`)不算 —— 有定義 ≠ 有人呼叫(M37)。純函式。
 */
export function readerCallsFrozenListDue(code) {
  return /\bfrozenListDue\s*=\s*frozenListDueFindings\s*\(/.test(String(code ?? ''))
}

/** ③ 程式碼:寫了「只准縮」那一行之後 3 行內、最外層的全大寫常數(陣列 / 物件 / Set / Map)= 一份(純函式)。 */
export function adjacentConstUnits(file, text) {
  if (file.endsWith('.json')) return []
  const lines = String(text ?? '').split('\n')
  const out = new Set()
  lines.forEach((line, index) => {
    if (!mentionsShrinkOnly(line)) return
    for (let j = index; j <= index + 3 && j < lines.length; j += 1) {
      const m = /^(?:export\s+)?(?:const|let|var)\s+([A-Z][A-Z0-9_]*)\s*=\s*(?:new\s+(?:Set|Map)\s*\(\s*|Object\.freeze\s*\(\s*)*[[{]/.exec(lines[j])
      if (m) { out.add(`${file}#${m[1]}`); break }
    }
  })
  return [...out].sort()
}

/** ③ JSON:已宣告的點路徑 id 的每個兄弟欄位(同一個父物件底下的陣列 / 物件)= 一份(純函式;readText 讀檔)。 */
export function siblingUnits(declaredIds, readText) {
  const out = new Set()
  for (const id of declaredIds) {
    const { file, key } = splitListId(id)
    if (!file.endsWith('.json') || !key.includes('.')) continue
    let value
    try { value = JSON.parse(readText(file)) } catch { continue }
    const parentPath = key.split('.').slice(0, -1)
    for (const part of parentPath) value = value && typeof value === 'object' ? value[part] : undefined
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    for (const [child, v] of Object.entries(value)) if (v && typeof v === 'object' && !child.startsWith('_')) out.add(`${file}#${[...parentPath, child].join('.')}`)
  }
  return [...out].sort()
}

/** 一個檔解析後的內容 → 它的每一份(純函式)。 */
export function frozenListUnits(file, json) {
  if (Array.isArray(json)) return [`${file}#`]
  if (!json || typeof json !== 'object') return []
  return Object.entries(json)
    .filter(([key, value]) => !key.startsWith('_') && key !== '$schema' && value && typeof value === 'object')
    .map(([key]) => `${file}#${key}`)
}

/**
 * units = ① 算出的每一份 id;declared = registry.frozenListDue;sources = registry.frozenListSources;phraseFiles = ② 寫了性質的檔;
 * locate(id) → locateList 的結果(呼叫端注入:讀檔);today = YYYY-MM-DD;
 * readerReads(id, reader) → 讀者有沒有真的讀它(呼叫端注入)。
 * @returns {{ errors: string[], expired: {id, expires}[], shrinkOnly: string[] }}
 */
export function judgeFrozenLists({ units, declared = {}, sources = {}, phraseFiles = [], locate = () => ({ found: true, length: 0 }), today, readerReads = () => true, horizonDays = FROZEN_LIST_HORIZON_DAYS }) {
  const errors = []
  const actual = new Set(units)
  for (const id of units) if (!declared[id]) errors.push(`${id}:實際有、宣告沒有 —— 新增的名單要在 failure-class-registry.json ${FROZEN_LIST_DUE_KEY} 寫 kind(shrink-only 要理由、讀者;不是名單寫 record 與理由)`)
  const present = new Set(units)
  for (const id of Object.keys(declared)) {
    if (actual.has(id)) continue
    if (locate(id).found) present.add(id)
    else errors.push(`${id}:宣告有、實際沒有 —— 名單已移除或改名,從 ${FROZEN_LIST_DUE_KEY} 拿掉`)
  }
  const hosted = new Set(Object.keys(declared).map((id) => splitListId(id).file))
  const scanned = new Set(phraseFiles)
  for (const file of phraseFiles) if (!hosted.has(file) && !sources[file]) errors.push(`${file}:寫了「只准縮 / 棘輪」卻沒有交代它的名單 —— 在 failure-class-registry.json ${FROZEN_LIST_SOURCES_KEY} 寫 lists(它管的名單 id,每份都要在 ${FROZEN_LIST_DUE_KEY} 宣告)或 why(為什麼不是名單,≥ 10 字)`)
  for (const [file, entry] of Object.entries(sources)) {
    if (!scanned.has(file)) { errors.push(`${file}:${FROZEN_LIST_SOURCES_KEY} 有交代,但這支已經沒寫「只准縮 / 棘輪」(或不在 repo)—— 拿掉這一筆`); continue }
    const lists = Array.isArray(entry?.lists) ? entry.lists : []
    for (const id of lists) if (!declared[id]) errors.push(`${file}:${FROZEN_LIST_SOURCES_KEY} 指到的 ${id} 沒在 ${FROZEN_LIST_DUE_KEY} 宣告`)
    if (!lists.length && (typeof entry?.why !== 'string' || entry.why.trim().length < 10)) errors.push(`${file}:${FROZEN_LIST_SOURCES_KEY} 要寫 lists(它管的名單)或 why(為什麼不是名單,≥ 10 字)`)
  }
  const shrinkOnly = []
  for (const id of [...present].sort()) {
    const entry = declared[id]
    if (!entry) continue
    if (entry.kind === 'record') {
      if (typeof entry.why !== 'string' || entry.why.trim().length < 10) errors.push(`${id}:record 要寫為什麼這不是只准縮的名單(≥ 10 字)`)
      continue
    }
    if (entry.kind !== 'shrink-only') { errors.push(`${id}:kind 只能是 shrink-only / record,實得 ${entry.kind}`); continue }
    shrinkOnly.push(id)
    const reader = entry.reader
    if (!reader || typeof reader.path !== 'string' || typeof reader.does !== 'string' || reader.does.trim().length < 10) errors.push(`${id}:要寫讀者(reader.path = 誰在讀;reader.does = 讀到後做什麼,≥ 10 字)`)
    else if (!readerReads(id, reader)) errors.push(`${id}:讀者 ${reader.path} 不存在或沒有讀它(通用讀者要真的把 frozenListDueFindings 接進防線健康;其他讀者的程式碼要寫到這個檔名)`)
    if (locate(id).length === null) errors.push(`${id}:量不到長度(找不到這份或數不出筆數)—— 讀者要印每份的長度,量不到就不成立`)
  }
  const due = judgeDue({ ids: shrinkOnly, due: declared, today, horizonDays })
  for (const id of due.missing) errors.push(`${id}:shrink-only 要寫還清不掉的理由(why ≥ 10 字);寫了到期日就要是 expires: YYYY-MM-DD`)
  for (const { id, expires, limit } of due.beyond) errors.push(`${id}:到期日 ${expires} 超過 ${horizonDays} 天(最晚 ${limit})`)
  return { errors, expired: due.expired, shrinkOnly }
}
