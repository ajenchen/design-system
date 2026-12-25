// visual-audit 在 GitHub Actions 下的指名行(2026-12-07,0.1.0-beta.161 BL-308 / vis2 包)。
//
// 為什麼:重拍 job 第 17 步(Instrument stability)紅了兩次,check-run 註解只有「exit code 1」—— 不下載日誌就不知道是哪個
// 場景、哪條斷言。日誌裡其實有,但 workflow 把輸出接 `| tail -12`,真正的原因早被截掉。
// 做法:結束前把**讓結束碼變 1 的每一項**各印一行 `::error title=visual-audit::<名稱> <種類> <量到的數字>`,
// GitHub 把它變成 check-run annotation(API 讀得到、不用下載日誌);workflow 用 scripts/gates/static/ci-tail-keep-annotations.mjs
// 取代 `tail`,這幾行不會被截掉。
//
// 判準一字不改:哪些項目算「失敗」照 lib/visual-audit-exit-policy.mjs 的同一張表 ——
//   一般模式:contrast / geometry / 像素超預算 / render error / diff error;
//   --update-baseline:只有 render error(其餘供參,不讓結束碼變 1,所以也不印成 error)。
// 不變式(判定表在 scripts/tests/test-visual-baseline-review.mjs):「有指名行」⇔「結束碼 1」,而且指名行數 = 結束碼看的那幾個計數相加
// (超過上限時 = 列出的 + 彙總行裡的「另有 N 項」)。只在環境變數 GITHUB_ACTIONS=true 時印(本機輸出不變)。

// GitHub 每一步每種註解只存前 10 則(runner `_maxCountPerIssueType`;出處在 ci-tail-keep-annotations.mjs 檔頭「長度與則數」),第 11 則起直接不見。
// 所以彙總那一則也要算在裡面:超過 10 項 = 指名 9 項 + 一則「另有 N 項」。夜間 harness(run-gate-meta-tests.mjs)讀同一個數。
// @value-role: output-cap — 最多印幾則指名行,結束碼不看它
export const ANNOTATION_LIMIT = 10

/**
 * 這一趟的報告檔名。矩陣(`--matrix`)另用一個檔名:排程在同一個 job 先跑像素比對、再跑矩陣,同名時失敗上傳的 artifact
 * 只剩矩陣那份(diff: null),每個場景的像素差百分比不見(BL-320)。
 */
export const visualAuditReportFile = (matrix) => (matrix ? 'report-matrix.json' : 'report.json')

/** GitHub workflow command 的資料段要跳脫 % \r \n(否則一行會被拆開或吃掉) */
export function escapeWorkflowCommandData(text) {
  return String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
}

const fmt = (value) => {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)))
  if (Array.isArray(value)) return `[${value.map(fmt).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}:${fmt(v)}`).join(',')}}`
  return String(value)
}

/** 一條幾何違規 → 量到的數字(只放數字與期望值,不放說明文字) */
function geometryValue(v) {
  if (v.type === 'selectorMissing') return 'matched=0'
  const parts = []
  if (v.index !== undefined) parts.push(`#${v.index}`)
  if (v.axis !== undefined) parts.push(`axis=${v.axis}`)
  if (v.actual !== undefined) parts.push(`actual=${fmt(v.actual)}`)
  if (v.expected !== undefined) parts.push(`expected=${fmt(v.expected)}`)
  if (!parts.length && v.error) parts.push('invalid')
  return parts.join(' ')
}

/** 一條對比違規 → 數字,加上是哪個字、前景、背景(沒有這三樣就得下載報告才知道要修哪裡) */
const contrastValue = (v) => [`ratio=${fmt(v.ratio)} threshold=${fmt(v.threshold)}`, v.text && `「${v.text}」`, v.fg && `fg=${v.fg}`, v.bg && `bg=${v.bg}`, v.selector].filter(Boolean).join(' ')

/**
 * 結果陣列 → 讓結束碼變 1 的項目(順序 = 場景順序;同場景內 render → 幾何 → 對比 → 像素 → diff error)。
 * @param {Array<object>} results visual-audit 的每個場景結果(auditScenario 的回傳)
 * @param {{ updateBaseline?: boolean, judge?: 'all' | 'stability' | 'content', budgetPct: number }} options judge 只留那一個判定看的項目(VISUAL_AUDIT_JUDGEMENTS)
 * @returns {Array<{ name: string, kind: string, value: string }>}
 */
export function visualAuditFailureItems(results, { updateBaseline = false, judge = 'all', budgetPct } = {}) {
  const items = []
  for (const r of results ?? []) {
    const id = r?.id ?? r?.file ?? '(unknown scenario)'
    if (r?.error) items.push({ name: id, kind: 'render-error', value: r.instrumentKind ?? 'render' })
    if (updateBaseline === true) continue
    for (const v of r?.geometryViolations ?? []) items.push({ name: `${id} ${v.assertion}`, kind: `geometry:${v.type}`, value: geometryValue(v) })
    for (const v of r?.contrast?.violations ?? []) items.push({ name: id, kind: 'contrast', value: contrastValue(v) })
    if (r?.diff?.exceedBudget) items.push({ name: id, kind: 'pixel-diff', value: `${fmt(r.diff.pct)}% > ${fmt(budgetPct)}% diffPixels=${r.diff.diffPixels}` })
    if (r?.diff?.error) items.push({ name: id, kind: 'diff-error', value: /baseline missing/.test(r.diff.error) ? 'baseline-missing' : (r.diff.error.match(/\d+×\d+/g) ?? ['error']).join(' vs ') })
  }
  if (judge === 'all') return items
  return items.filter(({ kind }) => (kind === 'contrast' || kind.startsWith('geometry:')) === (judge === 'content'))
}

/** 沒跑到判定就結束碼 1 的路(0 個場景、Storybook 沒起來、例外)→ 一行指名(只取第一行、截 200 字) */
export function formatInstrumentFailureAnnotation(reason) {
  const first = String(reason ?? '').split('\n')[0].slice(0, 200)
  return `::error title=visual-audit::${escapeWorkflowCommandData(`instrument-fail ${first}`)}`
}

export const inGitHubActions = (env = process.env) => env?.GITHUB_ACTIONS === 'true'

/**
 * 項目 → 要印的行,連彙總那一行最多 limit 行。
 * @param {Array<{ name: string, kind: string, value: string }>} items
 * @param {{ limit?: number, reportFile?: string }} [options]
 * @returns {string[]}
 */
export function formatVisualAuditAnnotations(items, { limit = ANNOTATION_LIMIT, reportFile = visualAuditReportFile() } = {}) {
  const named = items.length > limit ? limit - 1 : items.length
  const shown = items.slice(0, named).map((it) => `::error title=visual-audit::${escapeWorkflowCommandData(`${it.name} ${it.kind} ${it.value}`)}`)
  if (items.length > named) {
    shown.push(`::error title=visual-audit::${escapeWorkflowCommandData(`另有 ${items.length - named} 項未逐行列出(共 ${items.length} 項;全部在 ${reportFile})`)}`)
  }
  return shown
}
