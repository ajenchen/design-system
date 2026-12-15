/**
 * 規則出處欠債名單的到期判定(BL-311):帶到期日的各份名單的 id,與「沒寫 / 超過 90 天 / 已過期」的判法。純函式、只用語言內建,
 * 不 import 任何東西 —— release:status 的防線健康(lib/defense-health.mjs)會被 hook 測試照抄靜態 import 鏈到沒有 node_modules 的
 * 暫存夾跑(test_stop_self_audit.sh rsa fixture);implements-trace.mjs 的 isDirectRun 經 direct-run.mjs → launch-browser.mjs → playwright,
 * 所以這兩支共用的判定住這裡,implements-trace.mjs 原樣轉出(gate 與 --due 的 import 路徑不變),兩邊不各寫一份。
 * 讀者:scripts/gates/static/gate-reachability-invariant.mjs(PR CI 驗有寫且 ≤ 90 天)、implements-trace.mjs --due(排程判過期)、
 * defense-health.mjs implementsDueFindings(過期又沒人點名 → 合併前停)。
 */

// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「每筆在 `implementsDue` 帶 90 天內的到期日與清不掉的理由」 sha:202847d1006e
// @implements-reviewed 2026-12-15: 這段只改了「門檻出處」那一條的寫法(新增「行號可省」:待辦正本這類會長的檔必須省行號、錨點是檔加逐字那一句),其他段落與本處引文那一句字沒變、意思沒變,判定不用改
// @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);那條的到期日直接沿用本檔 judgeDue 與 90 天上限(lib/frozen-list-due.mjs 匯入),本檔判定不用改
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
 * - expired:到期日 < today → 排程紅(`--due`,packaging-canary.yml;rule-placement.md T3「到期日」→ 排程,
 *   與 exemption-expiry-invariant.mjs「不接 PR CI」同一個理由:無關的 PR 不因日曆變紅);release:status 防線健康另以
 *   defense-health/implements-due/<id> 進合併前停點(defense-health.mjs implementsDueFindings)
 */
export function judgeDue({ ids, due = {}, today, horizonDays = IMPLEMENTS_DUE_HORIZON_DAYS }) {
  const out = { missing: [], beyond: [], expired: [] }
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + horizonDays * 86400000).toISOString().slice(0, 10)
  for (const id of ids) {
    const entry = due[id]
    const expires = String(entry?.expires ?? '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || Number.isNaN(Date.parse(expires)) || typeof entry?.why !== 'string' || entry.why.trim().length < 10) out.missing.push(id)
    else if (expires > limit) out.beyond.push({ id, expires, limit })
    else if (expires < today) out.expired.push({ id, expires })
  }
  return out
}
