/**
 * 規則出處欠債名單的到期判定(BL-311):帶到期日的各份名單的 id,與「沒寫 / 超過 90 天 / 已過期」的判法。純函式、只用語言內建,
 * 不 import 任何東西 —— release:status 的防線健康(lib/defense-health.mjs)會被 hook 測試照抄靜態 import 鏈到沒有 node_modules 的
 * 暫存夾跑(test_stop_self_audit.sh rsa fixture);implements-trace.mjs 的 isDirectRun 經 direct-run.mjs → launch-browser.mjs → playwright,
 * 所以這兩支共用的判定住這裡,implements-trace.mjs 原樣轉出(gate 與 --due 的 import 路徑不變),兩邊不各寫一份。
 * 讀者:scripts/gates/static/gate-reachability-invariant.mjs(PR CI 驗有寫且 ≤ 90 天)、implements-trace.mjs --due(排程判過期)、
 * defense-health.mjs implementsDueFindings(過期又沒人點名 → 合併前停)。
 */

// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「每筆在 `implementsDue` 帶 90 天內的到期日與清不掉的理由」 sha:a2e73f262aad
// @implements-reviewed 2026-12-22: 這段只改了發現鍵那一句,換成「鍵只寫是哪一種發現,會漂的讀數放明細」與「零捕獲、檢查重疊、貴又零捕獲判「留」記進」判定紀錄(BL-490);本處引文那一句字沒變,判定不用改
// @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);那條的到期日直接沿用本檔 judgeDue 與 90 天上限(lib/frozen-list-due.mjs 匯入),本檔判定不用改
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「沒寫,或那一項已經結了、欠債還在 → PR CI 紅」 sha:79f035106f43
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「配額 = 合併基底那一份每一筆照自己的到期日線性攤到今天」 sha:79f035106f43
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#規則出處的存量 「抄值名單少一行、那支程式這一版卻沒改過 → 不算清掉」 sha:79f035106f43
// @implements-reviewed 2026-12-16: 存量這一節把「每版配額」改成「每版進度」(只印、不擋;拿掉「這一版清掉的少於配額 → `release:status`」一項發現那句,擋合併的只剩到期日);本檔算配額與清掉幾個的判法(引文那兩句字沒變)不用改,擋不擋由 defense-health.mjs 決定
/** 到期日最晚離今天幾天。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md:170 「每筆在 `implementsDue` 帶 90 天內的到期日與清不掉的理由」
export const IMPLEMENTS_DUE_HORIZON_DAYS = 90

/** 帶到期日的欠債名單的全部 id(gate 的 PR 判定、排程 --due、release:status 防線健康讀同一份,不各自拼)。 */
export const DEBT_LISTS = ['implementsMissing', 'gatesWithoutImplements', 'ruleCoveragePending', 'copiedValues']
export const debtIdsOf = (baseline) => [
  ...(baseline?.implementsMissing ?? []),
  ...(baseline?.gatesWithoutImplements ?? []),
  ...(baseline?.ruleCoveragePending ?? []).map((file) => `coverage:${file}`),
  ...(baseline?.copiedValues ?? []).map((id) => `copied:${id}`),
]

/**
 * 各份欠債名單每一筆的到期日(baseline implementsDue:{ id: { expires, why } });today = YYYY-MM-DD。
 * - missing:沒寫、日期格式錯、why 不到 10 個字 → PR CI 紅(與日曆無關)
 * - beyond:到期日離 today 超過 horizonDays → PR CI 紅(只在寫的當下可能紅:日子往後走只會變綠,不會讓無關的 PR 變紅)
 * - requireOwner(規則出處欠債才開;凍結名單的到期宣告沒有 owner 欄):owner 不是待辦編號(BL-<數字>)→ missing;
 *   openOwners(待辦正本裡未結的編號)給了時,owner 不在裡面 → orphaned(PR CI 紅:負責收它的那一項結了,欠債就沒人收)
 * - expired:到期日 < today → 排程紅(`--due`,packaging-canary.yml;rule-placement.md T3「到期日」→ 排程,
 *   與 exemption-expiry-invariant.mjs「不接 PR CI」同一個理由:無關的 PR 不因日曆變紅);release:status 防線健康另以
 *   defense-health/implements-due/<id> 進合併前停點(defense-health.mjs implementsDueFindings)
 */
export function judgeDue({ ids, due = {}, today, horizonDays = IMPLEMENTS_DUE_HORIZON_DAYS, requireOwner = false, openOwners = null }) {
  const out = { missing: [], beyond: [], expired: [], orphaned: [] }
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + horizonDays * 86400000).toISOString().slice(0, 10)
  for (const id of ids) {
    const entry = due[id]
    const expires = String(entry?.expires ?? '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(Date.parse(expires)) || typeof entry?.why !== 'string' || entry.why.trim().length < 10) out.missing.push(id)
    else if (requireOwner && !/^BL-\d{3,}$/.test(String(entry?.owner ?? ''))) out.missing.push(id)
    else if (requireOwner && openOwners && !openOwners.has(entry.owner)) out.orphaned.push({ id, owner: entry.owner })
    else if (expires > limit) out.beyond.push({ id, expires, limit })
    else if (expires < today) out.expired.push({ id, expires })
  }
  return out
}

// ── 每版配額(rule-placement.md「規則出處的存量」;到期日沿用上面同一份 implementsDue,不另立一套)──
// 一天的毫秒數同 judgeDue 的寫法(單位換算,不是門檻)
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)

/**
 * 一份 baseline 的欠債單位:id → { units, expires }。coverage:<檔> 的單位 = implementsDue 記的 units(那份檔還沒著落的段數,
 * gate-reachability-invariant.mjs --update-baseline 算、不手填);沒記 → units null(量不到,不當 0)。其餘每筆 1 個單位。
 */
export function debtUnits(baseline) {
  const due = baseline?.implementsDue ?? {}
  return new Map(debtIdsOf(baseline).map((id) => {
    const units = id.startsWith('coverage:') ? (Number.isInteger(due[id]?.units) ? due[id].units : null) : 1
    return [id, { units, expires: String(due[id]?.expires ?? '') }]
  }))
}

/**
 * 每版配額(純函式):這一版(origin/main → HEAD)該清掉多少單位、實際清了多少。只是讀數:defense-health.mjs 印成每版進度,不進發現、不擋合併(期限只有到期日)。
 * 配額 = 合併基底那一份每一筆照自己的到期日線性攤到今天:Σ 單位 × min(1, 上一版發布起過了幾天 / 上一版發布到該筆到期日幾天)——
 *   到期日已經寫在 implementsDue(≤ 90 天),配額只是把「到那天要清完」攤成每一版的份量,讓欠債不會在到期那天一次全紅。
 * 清掉 = 基底有、HEAD 沒有(或 coverage 的 units 變少)的單位;只算兩邊都量得到的那一部分(基底沒記 units 的 coverage 這一版不列入,印出來)。
 *   copied:<程式> 名單是手寫的(--update-baseline 照抄上一份),拿掉那一筆必須那支程式在這一版真的改過(changedFiles),否則不算清掉(M37:名單少一行 ≠ 程式改讀正本)。
 * @param {{ base: object|null, head: object|null, today: string, since: string|null, changedFiles?: Set<string>|null }} input
 *   since = 上一版發布日(YYYY-MM-DD;release tag);changedFiles = origin/main...HEAD 改到的檔(讀不到 = null → copied 一律不算清掉)
 * @returns {null | { quota, cleared, remaining, remainingUnknown: string[], baseUnknown: string[], uncredited: string[], earliestDue: string|null, elapsed: number, met: boolean }}
 *   base / head / since 任一讀不到 → null(量不到)
 */
export function debtQuota({ base, head, today, since, changedFiles = null }) {
  if (!base || !head || !/^\d{4}-\d{2}-\d{2}$/.test(String(since ?? '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(today ?? ''))) return null
  const before = debtUnits(base)
  const after = debtUnits(head)
  const elapsed = Math.max(0, daysBetween(since, today))
  let quota = 0
  let cleared = 0
  const baseUnknown = []
  const uncredited = []
  for (const [id, { units, expires }] of before) {
    if (units === null) { baseUnknown.push(id); continue }
    const span = /^\d{4}-\d{2}-\d{2}$/.test(expires) ? daysBetween(since, expires) : 0
    quota += units * (span <= 0 ? 1 : Math.min(1, elapsed / span))
    const now = after.get(id)
    const left = now === undefined ? 0 : now.units === null ? units : Math.min(units, now.units)
    if (left < units && id.startsWith('copied:') && !(changedFiles && changedFiles.has(id.slice('copied:'.length)))) { uncredited.push(id); continue }
    cleared += units - left
  }
  const remainingUnknown = [...after].filter(([, entry]) => entry.units === null).map(([id]) => id)
  const remaining = [...after.values()].reduce((sum, entry) => sum + (entry.units ?? 0), 0)
  const dues = [...after.values()].map((entry) => entry.expires).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort()
  const rounded = Math.ceil(quota - 1e-9)
  return { quota: rounded, cleared, remaining, remainingUnknown, baseUnknown, uncredited, earliestDue: dues[0] ?? null, elapsed, met: cleared >= rounded }
}
