/**
 * 合併前那一輪:哪些瀏覽器 job 可以沿用同一個 PR 更早一輪的綠、還在跑的輪要不要取消(BL-1506)。
 * user 2026-12-30 同意(範圍:只差帳、待辦、公告文字或說明才沿用,其餘照舊整輪;下一版起)。同一份判法用在四處:
 *   ci-scope(ci-steps-for-changes.mjs --scope --ci)決定沿用哪些;Full suite 那一格(--full-suite)逐格讀回;
 *   release:auto 合併前自己從 GitHub 找更早的輪重算一次(release-orchestrator.mjs readFullSuiteState),不信雲端那一輪報的;
 *   ci-round-companion.yml 取消用不到的舊輪、舊輪跑完後補按放行那一格(scripts/tools/ci-round-companion.mjs)。
 *
 * 判定(每一條不成立就照跑,寧多勿少;讀不到 = 不成立):
 *   範圍:只差帳、待辦、公告與說明(RECORD_FILES,加上只是照來源重生、裡面變的又全是 .md 的範本快照)才沿用。差到程式、設定、檢查、鎖檔、刪或加了程式 → 整輪。
 *   比什麼:CI 驗的是「併進 main 之後的內容」,所以比的是兩次合併結果的檔(mergedChanges),不是兩顆提交;合併不起來 → 整輪。
 *   更早那一輪要是:同一個 PR、pull_request 事件、同一支流程、合併前那一種(草稿少跑對照組)、main 相同、24 小時內、沒被取消、每個欄位都讀得到。
 *   單一 job:選法說它讀到改過的檔 → 跑;那一輪那個 job 有一格紅、被取消、缺席、同名出現兩次、重跑過才綠、或讀不到第幾次 → 不用那一輪。
 *     較新的一輪只要那個 job 已經紅,不管那一輪後來被取消、逾時、是草稿、還是別的理由不能當證據,都照跑 —— 不拿更早的綠蓋過它;較新的一輪逐格讀不到 → 也照跑。
 *   連推好幾顆:每個 job 直接跟「真的跑過它的那一輪」比,不經過中間也是沿用的那幾輪;還在跑、又不知道它有沒有要跑這個 job(planned 讀不到)→ 不用。
 *   每輪都跑的那些 job(安裝、建置、打包、試裝、治理)不在可沿用的範圍:呼叫端只傳選法的 selectable。
 * 那一輪還在跑:先當「會綠」排掉,最後由 reuseEvidenceVerdict 照同一套條件讀回,每一格真的 success 才算數;不是 → 紅,不放行。
 * 取消(cancel):還在跑、又沒有任何 job 靠它的輪才取消。
 *
 * 擋不住的一種:檢查自己時綠時紅,更早那一輪剛好綠。沿用就不會在合併前再看到那個紅:下一次跑是合併後的 main,而現在是先發布才看那一輪。
 * (實例:開發模式那一格量得太早,run 51872726511;那一段改了檢查程式,照現在的範圍會整輪,但同一類情形擋不住。)
 *
 * 試算一對輪次的指令:scripts/tools/ci-round-compare.mjs(另放一支:選法那支 import 這裡,指令住在這裡會變成互相等對方載入、空手結束)
 */
import { FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME } from './ci-full-suite.mjs'
import { splitNulPaths } from './git-nul-paths.mjs'

// 使用者 2026-12-30 同意的範圍(BL-1506)
// @value-source: governance/backlog/items.json 「前一輪超過 24 小時、或主線有新東西進來,全部重跑」
export const REUSE_MAX_AGE_MS = 24 * 60 * 60_000
const OID = /^[0-9a-f]{40}$/
/** 帳與說明:不進瀏覽器建置的紀錄檔。會進建置的說明不算:元件原始碼資料夾裡的,以及 .storybook/main.ts 併進授權聲明檔的兩份 THIRD_PARTY_NOTICES.md。 */
export const RECORD_FILES = [
  // 只收帳本身的兩種格式:放進這三個資料夾的程式不是帳
  /^governance\/(?:backlog|merge-points|planning)\/.+\.(?:json|md)$/,
  // 只改帳時會跟著重算的兩份;同資料夾的 adapters/*.mjs 是程式、providers/*.json 是設定,不算
  /^governance\/generated\/(?:control-plane\.json|PROVENANCE\.md)$/,
  /^governance\/control-plane\.lock\.json$/,
  /^packages\/design-system\/ds-changes\.json$/,
  /^(?!packages\/design-system\/src\/|apps\/|\.github\/)(?!(?:.*\/)?THIRD_PARTY_NOTICES\.md$).+\.md$/,
]

/** 那一輪跑的是合併前那一種還是草稿依改動那一種:看 Full suite 那個 job 叫什麼(它最後才建立,還在跑時讀不到 → null) */
export function roundKind(jobs) {
  const names = new Set((jobs ?? []).map((j) => j?.name))
  if (names.has(FULL_SUITE_SELECTIVE_NAME)) return 'draft'
  return names.has(FULL_SUITE_CHECK_NAME) ? 'pre-merge' : null
}

/** 一個 job 的每一格在那一輪的狀態:{ state: 'green' | 'running' | 'cancelled' | 'red', why }。red = 真的跑過、沒有乾淨地第一次就過 */
function cellsState(names, jobs) {
  let running = false
  let cancelled = null
  for (const name of names) {
    const found = jobs.filter((j) => j?.name === name)
    if (found.length > 1) return { state: 'red', why: `「${name}」出現 ${found.length} 次,分不出是哪一格` }
    const [job] = found
    if (!job) { running = true; continue }
    // 略過 = 那一輪自己沒跑它(它也是沿用):當作沒有這一格,往更早找真的跑過的那一輪
    if (job.status === 'completed' && job.conclusion === 'skipped') { running = true; continue }
    if (job.run_attempt !== 1) return { state: 'red', why: `「${name}」不是第一次就過(第 ${job.run_attempt ?? '?'} 次)` }
    if (job.status !== 'completed') { running = true; continue }
    if (job.conclusion === 'cancelled') { cancelled ??= `「${name}」是 cancelled`; continue }
    if (job.conclusion !== 'success') return { state: 'red', why: `「${name}」是 ${job.conclusion}` }
  }
  return cancelled ? { state: 'cancelled', why: cancelled } : { state: running ? 'running' : 'green', why: null }
}

/**
 * 那一輪能不能當這一輪的證據;能 → null,不能 → 理由。開頭判定與放行前讀回用同一份。
 * now = { event, draft, pr, workflow, head, base };round = { runId, event, pr, workflow, head, base, draft, status, conclusion, createdAt, jobs, planned }。
 */
export function roundProblem({ now, round, nowMs }) {
  if (!round || !Array.isArray(round.jobs)) return '讀不到那一輪'
  if (![now?.head, now?.base, round.head, round.base].every((x) => OID.test(x ?? ''))) return 'head 或 main 不是 40 碼'
  if (round.event !== 'pull_request') return `那一輪的事件是 ${round.event ?? '(讀不到)'},不是 PR`
  if (!now.pr || round.pr !== now.pr) return '那一輪是別的 PR(或讀不到)'
  if (!now.workflow || round.workflow !== now.workflow) return '那一輪是別支流程(或讀不到)'
  if (round.base !== now.base) return 'main 前進過:合併出來的內容不同'
  if (!['completed', 'in_progress', 'queued', 'waiting', 'pending', 'requested'].includes(round.status)) return `那一輪的狀態讀不懂(${round.status ?? '空'})`
  const kind = roundKind(round.jobs) ?? (round.status !== 'completed' && round.draft === false ? 'pre-merge' : round.draft === true ? 'draft' : null)
  if (kind === 'draft') return '那一輪是草稿:少跑了「故意弄壞」的對照組,不能當合併前的證據'
  if (kind !== 'pre-merge') return '那一輪是哪一種讀不到(被取消、或沒跑到最後)'
  if (round.status === 'completed' && !['success', 'failure'].includes(round.conclusion)) return `那一輪沒有裁決(${round.conclusion ?? '讀不到'})`
  const age = nowMs - Date.parse(round.createdAt ?? '')
  if (!(age >= 0 && age <= REUSE_MAX_AGE_MS)) return '那一輪超過 24 小時(或時間讀不到)'
  return null
}

const SNAPSHOT_DIR = 'packages/design-system/product-template/'
const SNAPSHOT_MANIFEST = `${SNAPSHOT_DIR}manifest.json`
/**
 * 範本快照變的是不是全是 .md:兩份清單(manifest.json 的文字)之間變的全是 .md,而且 changed(快照裡改到的檔)除了清單,
 * 都是那幾份 .md 的舊內容或新內容 —— 前一輪的內容檔被改壞、清單沒改,這一推重生還原它,只比清單看不到。讀不到、格式不認得、版號等其他欄位也變了 → false。
 * 「照來源重生」只說它跟來源一致:前一輪的快照要是過期,這一推補重生也會帶進前一輪沒驗到的程式。
 */
export function snapshotDocsOnly(before, after, changed) {
  try {
    const [old, now] = [before, after].map((text) => {
      const { files, ...rest } = JSON.parse(text)
      return { rest: JSON.stringify(rest), files: new Map(files.map((f) => [f.path, JSON.stringify(f)])) }
    })
    if (old.rest !== now.rest) return false
    const differ = [...new Set([...old.files.keys(), ...now.files.keys()])].filter((p) => old.files.get(p) !== now.files.get(p))
    const contents = differ.flatMap((p) => [old, now].filter(({ files }) => files.has(p)).map(({ files }) => `${SNAPSHOT_DIR}blobs/${JSON.parse(files.get(p)).sha256}.blob`))
    return differ.every((p) => /\.md$/.test(p)) && changed.every((f) => f === SNAPSHOT_MANIFEST || contents.includes(f))
  } catch { return false }
}

/** 改到的檔裡,不是帳也不是說明的那些;selection = selectionForRound 的結果(regenerated = 只是照來源重生的範本快照,snapshotDocs = 裡面變的全是 .md) */
export const notRecords = (selection) => selection.files.filter((f) => !(selection.snapshotDocs === true && selection.regenerated?.includes(f)) && !RECORD_FILES.some((re) => re.test(f)))

/**
 * candidates = 同一個 PR 更早的輪(順序不拘,這裡自己照建立時間排,新的在前;時間讀不到的當最新):[{ round, compared, selection }]。
 *   compared = mergedChanges 的結果({ base, from: 那一輪的 head, to: 這一輪的 head, files });selection = 拿 compared.files 跑 selectForGroups(premerge: true)。
 * names = { 可略過的 job: [GitHub 上的名字] };nowMs = 現在。
 * 回 { mode: 'full' | 'reuse', why, reuse: { job: { runId, head, state } }, run: { job: 理由 }, cancel: [runId], pending }。
 */
export function planRound({ now, candidates, names, nowMs }) {
  const all = Object.keys(names)
  const list = Array.isArray(candidates) ? candidates : []
  const full = (why, mayCancel = true) => ({ mode: 'full', why, reuse: {}, run: Object.fromEntries(all.map((k) => [k, why])), cancel: mayCancel ? cancelOf({}) : [], pending: false })
  // 只取消讀得到、確定是同一個 PR 這支流程的輪
  const cancelOf = (reuse) => list.map((c) => c?.round).filter((r) => r && r.runId && r.status !== 'completed' && r.event === 'pull_request' && r.pr === now.pr && r.workflow === now.workflow && !Object.values(reuse).some((x) => x.runId === r.runId)).map((r) => r.runId)
  if (now?.event !== 'pull_request') return full(`事件 ${now?.event || '(空)'} 一律全套`, false)
  if (now.draft !== false) return full('這一輪是草稿:照草稿自己的規則,不走這裡')
  if (!list.length) return full('沒有更早的輪')
  const at = (c) => { const t = Date.parse(c?.round?.createdAt ?? ''); return Number.isFinite(t) ? t : Infinity }
  // 讀得到、而且真的是別的 PR / 別支流程 / 別種事件的輪跟這裡無關:不能當證據,也不擋。欄位讀不到 → 當成有關(紅的就擋)
  const other = (value, mine) => value !== undefined && value !== null && value !== '' && value !== mine
  const judged = [...list].sort((a, b) => (at(a) === at(b) ? (Number(b?.round?.runId) || Infinity) - (Number(a?.round?.runId) || Infinity) || 0 : at(b) - at(a))).map((c) => ({ ...c, why: candidateProblem({ now, candidate: c, nowMs }) }))
  if (judged.every((c) => c.why)) return full(judged[0].why)
  const related = judged.filter(({ round, why }) => !why || !round || !(other(round.event, 'pull_request') || other(round.pr, now.pr) || other(round.workflow, now.workflow)))
  const reuse = {}
  const run = {}
  for (const job of all) {
    let why = null
    for (const { round, selection, why: unfit } of related) {
      if (!Array.isArray(round?.jobs)) { why = '較新的一輪讀不到,不知道它是不是紅的'; break }
      const cells = cellsState(names[job], round.jobs)
      // 紅的就停在這裡(那一輪能不能當證據都一樣),不往更早找一輪剛好綠的來蓋過它
      if (cells.state === 'red') { why = `run ${round.runId} ${cells.why}`; break }
      if (unfit) { why ??= unfit; continue }
      if (!Object.hasOwn(selection.skip, job)) { why ??= selection.reasons?.[job]?.[0] ?? '選法沒說可以略過'; continue }
      const going = cells.state === 'running' && round.status !== 'completed' && Array.isArray(round.planned) && round.planned.includes(job)
      if (cells.state === 'green' || going) { reuse[job] = { runId: round.runId, head: round.head, state: cells.state }; break }
      why ??= `run ${round.runId} ${cells.why ?? (round.status === 'completed' ? '有格缺席' : '還在跑,不知道它有沒有要跑這個 job')}`
    }
    if (!reuse[job]) run[job] = why
  }
  if (!Object.keys(reuse).length) return full(`沒有一個 job 用得上:${Object.values(run)[0]}`)
  return { mode: 'reuse', why: null, reuse, run, cancel: cancelOf(reuse), pending: Object.values(reuse).some((r) => r.state === 'running') }
}

function candidateProblem({ now, candidate, nowMs }) {
  const { round, compared, selection } = candidate ?? {}
  const why = roundProblem({ now, round, nowMs })
  if (why) return why
  if (!round.runId) return '那一輪沒有 run 編號'
  if (!compared || compared.base !== now.base || compared.from !== round.head || compared.to !== now.head || !Array.isArray(compared.files)) return '沒有比到這兩次的合併結果(合併不起來、或比錯對象)'
  if (!selection || !Array.isArray(selection.files) || selection.fullReasons?.length || !selection.skip) return `選法說要全套:${selection?.fullReasons?.[0] ?? '讀不到選法'}`
  if ([...selection.files].sort().join('\0') !== [...compared.files].sort().join('\0')) return '選法看的檔跟合併結果差的檔不是同一份'
  const other = notRecords(selection)
  return other.length ? `不只改帳或說明(${other.length} 個檔,例 ${other[0]})` : null
}

/**
 * 最後放行前讀回:沿用的每個 job,來源那一輪照 roundProblem 重驗一次,每一格都要 completed / success、第一次就過。
 * reuse 讀不到(null、不是物件)= 紅;{} = 這一輪沒有沿用任何 job。now / nowMs 同 planRound,rounds = { [runId]: round }。
 * 回 { ok, status: 'green' | 'running' | 'red', problems }。
 */
export function reuseEvidenceVerdict({ now, reuse, names, rounds, nowMs }) {
  if (!reuse || typeof reuse !== 'object' || Array.isArray(reuse)) return { ok: false, status: 'red', problems: ['讀不到沿用清單'] }
  const problems = []
  let running = false
  for (const [job, from] of Object.entries(reuse)) {
    const round = rounds?.[from?.runId]
    if (!names?.[job]?.length) { problems.push(`${job}:不知道它在 GitHub 上叫什麼`); continue }
    const why = roundProblem({ now, round, nowMs }) ?? (round.head !== from.head ? 'head 對不上' : null)
    if (why) { problems.push(`${job}:run ${from?.runId}:${why}`); continue }
    const { state, why: bad } = cellsState(names[job], round.jobs)
    if (state === 'green') { if (round.status !== 'completed') running = true }
    else if (state === 'running' && round.status !== 'completed') running = true
    else problems.push(`${job}:${bad ?? '有格缺席'}`)
  }
  return problems.length ? { ok: false, status: 'red', problems } : running ? { ok: false, status: 'running', problems } : { ok: true, status: 'green', problems }
}

/** 兩顆提交各自併進同一個 main 之後,內容差在哪些檔(刪掉的、改名的兩邊都列);併不起來或讀不到 → null。gitRun 可注入。 */
export function mergedChanges({ base, from, to, gitRun }) {
  try {
    const tree = (head) => {
      const oid = gitRun('merge-tree', '--write-tree', base, head).trim()
      if (!OID.test(oid)) throw new Error('合併結果不是一棵樹')
      return oid
    }
    const [before, after] = [tree(from), tree(to)]
    return { base, from, to, before, after, files: splitNulPaths(gitRun('diff', '--name-only', '-z', '--no-renames', before, after)) }
  } catch { return null }
}

/** 差的內容拿去選:compared = mergedChanges 的結果。selector = ci-steps-for-changes.mjs 的匯出(那支 import 這裡,這裡不反過來 import)。 */
export function selectionForRound({ selector, doc, yaml, compared, readFile, snapshotRegenerated }) {
  const selection = selector.selectForGroups({ doc, premerge: true, readFile, groups: [{ jobs: null, files: compared.files, oldRefs: [compared.before], basis: `更早一輪 ${compared.from.slice(0, 12)}` }],
    snapshotRegenerated, selfOf: (oldRefs, changed) => selector.scopeSelf(changed, oldRefs, { doc, yaml, read: readFile }) })
  return { ...selection, snapshotDocs: Boolean(selection.regenerated?.length) && snapshotDocsOnly(readFile(compared.before, SNAPSHOT_MANIFEST), readFile(compared.after, SNAPSHOT_MANIFEST), selection.regenerated) }
}
