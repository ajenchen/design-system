/**
 * 凍結名單的到期日與讀者(G5;BL-279「凍結名單被當成終點」):每一份「只准縮」的名單 / baseline / 豁免清單都要寫得出
 * 什麼時候該清完(到期日)與誰在讀、讀到後做什麼(讀者);沒寫就是終點,沒有任何東西會推它變小。純函式、只用語言內建
 * (lib/defense-health.mjs 會被 hook 測試照抄靜態 import 鏈到沒有 node_modules 的暫存夾跑)。
 *
 * 應有集合從 repo 算(frozenListFiles + frozenListUnits),不手列:git 追蹤的 JSON、檔名帶 baseline / waiver / allowlist / exemption、
 * 不在產生檢視或消費端投影裡、不是 schema;每個檔的每個頂層陣列 / 物件欄位(去掉 `_` 開頭與 `$schema`)= 一份,id = `<檔>#<欄位>`
 * (整檔是陣列時 `<檔>#`)。檔名規則會多抓到不是名單的欄位(例:政策設定、量測紀錄),那些照樣要宣告,只是宣告成 record 並寫理由 ——
 * 寧可多問一句,不讓新的一份名單因為名字取得不像就漏掉。
 *
 * 宣告住 packages/design-system/ds-canonical/references/failure-class-registry.json `frozenListDue`:
 *   { "<檔>#<欄位>": { kind: 'shrink-only', expires: 'YYYY-MM-DD', why: '為什麼還清不掉', reader: { path, does } }
 *                   | { kind: 'record', why: '為什麼這不是只准縮的名單' } }
 * 判定(judgeFrozenLists):
 *   - 實際有、宣告沒有 → 紅並指名(新增一份名單沒寫到期或讀者)
 *   - 宣告有、實際沒有 → 紅(名單清空移除 / 改名沒同步)
 *   - shrink-only:到期日沒寫 / 格式錯 / why 不到 10 字 / 超過 90 天(judgeDue,與規則出處欠債同一支判定)→ 紅;
 *     讀者檔不存在、does 不到 10 字、或讀者沒有真的讀它(readerReads 回 false)→ 紅
 *   - 已過期 → 不在 PR 紅(無關的 PR 不因日曆變紅,同 implements-debt.mjs),由 release:status 防線健康以
 *     defense-health/frozen-list-due/<id> 進合併前停點(defense-health.mjs frozenListDueFindings)
 */
import { IMPLEMENTS_DUE_HORIZON_DAYS, judgeDue } from './implements-debt.mjs'

export const FROZEN_LIST_DUE_KEY = 'frozenListDue'
/** 讀全部宣告、過期就停的通用讀者(release:status 防線健康)。宣告它當讀者 = 由它印長度與到期日、過期進合併前停點。 */
export const GENERIC_READER = 'scripts/lib/defense-health.mjs'
const NAME = /(baseline|waiver|allowlist|allow-list|exemption)/i
const EXCLUDED = /^(?:\.claude|\.agents|\.codex|template|generated|governance\/generated)\/|^packages\/design-system\/(?:ds-canonical\/fork|product-template)\//

/** git 追蹤的檔案清單 → 可能裝著凍結名單的 JSON 檔(純函式)。 */
export function frozenListFiles(trackedFiles) {
  return trackedFiles
    .filter((path) => path.endsWith('.json') && !path.endsWith('.schema.json') && NAME.test(path.split('/').pop()) && !EXCLUDED.test(path))
    .sort()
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
 * units = 實際的每一份 id;declared = registry.frozenListDue;today = YYYY-MM-DD;
 * readerReads(id, reader) → 讀者有沒有真的讀它(呼叫端注入:檔在不在、程式碼有沒有寫到那個檔名)。
 * @returns {{ errors: string[], expired: {id, expires}[], shrinkOnly: string[] }}
 */
export function judgeFrozenLists({ units, declared = {}, today, readerReads = () => true, horizonDays = IMPLEMENTS_DUE_HORIZON_DAYS }) {
  const errors = []
  const actual = new Set(units)
  for (const id of units) if (!declared[id]) errors.push(`${id}:實際有、宣告沒有 —— 新增的名單要在 failure-class-registry.json ${FROZEN_LIST_DUE_KEY} 寫 kind(shrink-only 要到期日、理由、讀者;不是名單寫 record 與理由)`)
  for (const id of Object.keys(declared)) if (!actual.has(id)) errors.push(`${id}:宣告有、實際沒有 —— 名單已移除或改名,從 ${FROZEN_LIST_DUE_KEY} 拿掉`)
  const shrinkOnly = []
  for (const id of units) {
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
    else if (!readerReads(id, reader)) errors.push(`${id}:讀者 ${reader.path} 不存在或沒有讀它(程式碼裡沒寫到這個檔名;通用讀者是 ${GENERIC_READER})`)
  }
  const due = judgeDue({ ids: shrinkOnly, due: declared, today, horizonDays })
  for (const id of due.missing) errors.push(`${id}:shrink-only 要寫到期日(expires: YYYY-MM-DD)與還清不掉的理由(why ≥ 10 字)`)
  for (const { id, expires, limit } of due.beyond) errors.push(`${id}:到期日 ${expires} 超過 ${horizonDays} 天(最晚 ${limit})`)
  return { errors, expired: due.expired, shrinkOnly }
}
