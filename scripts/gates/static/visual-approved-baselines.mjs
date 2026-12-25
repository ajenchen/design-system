#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 視覺基準的套用不依賴本機下載審核包(BL-309):
 *        (1) 變動表:重拍那一輪把審核包每張 changed / added 的檔名、前後 sha256、歸因與相關數字印成 check-run 註解(notice),
 *            協調者以唯讀 API 讀註解就寫得出核准清單,不必下載 artifact;一張都不漏,放不下就紅(不截斷)。
 *        (2) CI 套用:分支上**已提交**的核准清單(APPROVALS_PATH,apply-approved-baselines.mjs 同一份格式、同一支驗)
 *            只拿**這一輪自己剛重拍**的審核包驗 —— 清單必須是 HEAD 那一份、審核包拍的必須就是 HEAD;
 *            已在分支上的(已提交基準 = 核准的新圖)列「已套用」不重套,其餘整批交給 applyApprovedBaselines 驗 sha256 與核准路;
 *            全過才產出「已核准基準」目錄(curated/ 只含這次核准的那幾張 + approved.json + 收據)。
 *        (3) PR 必過(--check-branch):分支上有核准清單時,每一筆的已提交基準都必須已是核准的那張新圖 ——
 *            核准了卻沒換就合併,main 每週排程就會因那幾張紅(BL-309 本身的失效)。
 *   紅: --selftest 在隔離 git 夾具逐面驗:核准清單的 after sha256 對不上這一輪的審核包 → 紅並指名那張、不產出;
 *       清單在工作區但沒提交或與 HEAD 不同 / 審核包拍的不是 HEAD / curated/ 有不是這次重拍的改動 → 紅;
 *       PR 檢查:核准了但分支上還是舊圖 → 紅並指名「還沒套用」、既不是舊圖也不是新圖 → 紅並指名、清單不合格 → 紅;
 *       變動表:超過每步 10 則註解 → 紅;任一面沒照預期,selftest 本身 exit 1 並指名是哪一面
 *   綠: 對得上 → 只有核准那幾張進輸出、位元組 sha256 = 核准的 after、curated/ 其餘 = HEAD;全部已套用 → 綠、不產出;
 *       沒有清單 → 綠、略過;PR 檢查全部已套用 → 綠;變動表列出每一張 changed / added、每則 ≤ 4096 位元組;
 *       判定只比 sha256 與 git 樹,不碰網路、不依機器速度
 *
 * @implements AGENTS.md#自主執行 canonical 「**Visual baseline**:user 對 exact image set／UI／UX 語意說「可以改」即拍板;Agent 自動 apply/generate/test/commit/PR/CI/merge,禁再核准或簽章。」
 *
 * 為什麼(BL-309,2026-12-08):0.1.0-beta.161 的審核包(Visual Regression run 47721841311 的 artifact `visual-baselines-recaptured`)
 * 在本機下載時被 auto mode 分類器擋下(Undermining Oversight),BL-270 的 5 張基準沒換就發版 → main 每週排程會因這 5 張紅。
 * 照 meta-patterns M36(b'') 不換路下載、不交給 user 代打;改成本機只提交核准清單,驗 sha 與套用都在 CI 用它自己剛重拍的那一包做。
 *
 * 流程(推上分支之後):
 *   1. 分支提交重拍請求(scripts/gates/static/visual-rebake-request.mjs 的 REBAKE_REQUEST_PATH,update_baseline: true)→ Visual Regression 重拍、
 *      建審核包、上傳 `visual-baselines-recaptured`,並以 `--table` 把變動表印成註解(標題「審核包變動表 i/n」)。
 *   2. 協調者讀那一輪的註解(GET /repos/<o>/<r>/check-runs/<id>/annotations),逐張決定核准路(只有說明字變 = 表上 captionOnly 是 y,不問 user / 已拍板決定 / user 逐張說「可以改」),
 *      寫成核准清單提交到 APPROVALS_PATH(格式 = apply-approved-baselines.mjs 檔頭;sha256 照抄變動表那一列)。
 *   3. 推上去(APPROVALS_PATH 也在 push 的 paths 裡;rebake-gate 仍以請求檔的 branch 判定)→ 同一條 workflow 再重拍一次、
 *      以 `--apply` 拿這一輪的審核包驗 → 綠:上傳 `visual-baselines-approved`(本目錄版面見 writeApprovedOutput);紅:註解逐條指名。
 *   4. 已核准基準寫回分支(2026-12-08 user 授權 bl309-impl.md 第 4 段的 (A)):同一個 run 的 write-back-approved job
 *      (只在 push、且這裡 --apply 輸出 approved=true;整條 workflow 唯一有 contents: write 的 job,不讀 secret、只用 github.token)
 *      下載 `visual-baselines-approved`,以 scripts/gates/static/visual-approved-write-back.mjs 逐張再驗 sha256、只寫那幾張,commit 後只准快轉推回
 *      被推上來的那條分支。GITHUB_TOKEN 推的 commit 不觸發 workflow,之後由下一次推送跑 CI;PR 必過的 `--check-branch` 照舊擋住
 *      「核准了卻沒換」的合併(寫回沒成功時)。
 *
 * 核准清單在 main 上可以留著:每一筆都已套用時 `--apply` 略過、`--check-branch` 綠;之後要再換清單裡的某張圖,就得連清單一起換
 *(否則 `--check-branch` 指名「既不是核准前也不是核准後那張」)。
 *
 * 用法:
 *   node scripts/gates/static/visual-approved-baselines.mjs --table --package <審核包目錄>
 *   node scripts/gates/static/visual-approved-baselines.mjs --apply --package <審核包目錄> --out <輸出目錄> [--github-output "$GITHUB_OUTPUT"]
 *   node scripts/gates/static/visual-approved-baselines.mjs --check-branch
 *   node scripts/gates/static/visual-approved-baselines.mjs --selftest
 *   (各模式可加 --repo <repo 根目錄>,預設 = 本檔所在的 repo;selftest 用它對夾具跑 CLI)
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { runClosedGit } from '../../../packages/governance/src/closed-tool-execution.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { ANNOTATION_MESSAGE_LIMIT, ANNOTATION_TITLE_LIMIT, escapeData, escapeProperty, messageBytes } from './ci-tail-keep-annotations.mjs'
import { APPROVALS_KIND, ApprovalRefused, applyApprovedBaselines, approvedByOf } from '../../tools/apply-approved-baselines.mjs'
import { rgbaDigest } from './visual-baseline-diff-report.mjs'
import { APPROVABLE_STATUSES, CURATED_DIR, REVIEW_PACKAGE_KIND, REVIEW_PACKAGE_SCHEMA_VERSION, buildReviewPackage, reviewStem, sha256 } from './visual-baseline-review-package.mjs'
import { APPROVALS_PATH, APPROVED_KIND, APPROVED_SCHEMA_VERSION, CURATED_DIR as WRITE_BACK_CURATED_DIR, FLAT_PNG, SHA256, verifyWriteBack } from './visual-approved-write-back.mjs'

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
/**
 * 分支上提交的核准清單路徑與已核准基準的 kind:正本在 scripts/gates/static/visual-approved-write-back.mjs(寫回 job 不裝依賴、只能 import 那支),
 * 這裡轉出(visual-regression.yml 的 push paths 與 ci-workflow-scope 斷言讀 APPROVALS_PATH)。
 */
export { APPROVALS_PATH, APPROVED_KIND, APPROVED_SCHEMA_VERSION }
// @value-source: scripts/gates/static/ci-tail-keep-annotations.mjs:65 「"10 warning annotations, 10 error annotations, and 10 notice annotations per step" /」
export const ANNOTATIONS_PER_STEP = 10
const BACKLOG_ID = /\bBL-\d+\b/g

export class ApprovedBaselinesError extends Error {
  constructor(errors) {
    super(`✗ 已核准基準不產出:${errors.length} 個問題\n${errors.map((e) => `  · ${e}`).join('\n')}`)
    this.errors = errors
  }
}

function git(repoRoot, args, { output = 'capture', allowFailure = false } = {}) {
  const result = runClosedGit(args, { cwd: repoRoot, output, maxOutputBytes: 64 * 1024 * 1024, timeoutMs: 30_000 })
  if (result.error) throw result.error
  if (result.status !== 0 && !allowFailure) throw new Error(`git ${args.join(' ')} 失敗(exit ${String(result.status)}):${String(result.stderr || '').trim().split('\n')[0]}`)
  return result
}

/** git HEAD 裡某個檔的位元組;沒有這個檔 → null。 */
function committedBytes(repoRoot, path) {
  const [listed] = splitNulPaths(git(repoRoot, ['ls-tree', '-z', '--name-only', 'HEAD', '--', path]).stdout)
  if (listed !== path) return null
  return Buffer.from(git(repoRoot, ['show', `HEAD:${path}`], { output: 'buffer' }).stdout)
}

const headCommit = (repoRoot) => String(git(repoRoot, ['rev-parse', '--verify', 'HEAD^{commit}']).stdout).trim()

// ── 註解 ────────────────────────────────────────────────────────────────────────

/**
 * 純函式:一串行 → 一則或數則註解({ title, message }),每則訊息 ≤ ANNOTATION_MESSAGE_LIMIT 位元組、則數 ≤ ANNOTATIONS_PER_STEP。
 * 每則都帶 head(行首說明)。一行本身放不下或則數超過 → 拋錯(不截斷:截掉的那幾張就是協調者看不到的那幾張)。
 */
export function packAnnotations({ title, head, lines, limit = ANNOTATION_MESSAGE_LIMIT, perStep = ANNOTATIONS_PER_STEP }) {
  const chunks = []
  let current = []
  const sizeOf = (rows) => messageBytes([...head, ...rows].join('\n'))
  for (const line of lines) {
    if (sizeOf([line]) > limit) throw new Error(`註解放不下一行(${messageBytes(line)} 位元組):${line.slice(0, 80)}…`)
    if (current.length && sizeOf([...current, line]) > limit) { chunks.push(current); current = [] }
    current.push(line)
  }
  if (current.length || !chunks.length) chunks.push(current)
  if (chunks.length > perStep) throw new Error(`要 ${chunks.length} 則註解,超過 GitHub 每步每種 ${perStep} 則的上限 —— 不截斷(截掉的就是看不到的)`)
  return chunks.map((rows, index) => ({
    title: (chunks.length > 1 ? `${title} ${index + 1}/${chunks.length}` : title).slice(0, ANNOTATION_TITLE_LIMIT),
    message: [...head, ...rows].join('\n'),
  }))
}

export const annotationLine = (level, { title, message }) => `::${level} title=${escapeProperty(title)}::${escapeData(message)}`

/** 歸因列的 commit(oneline,各最多 8 個)裡出現的待辦編號 —— 只是提示:決定路是否成立由 --apply 的完整驗證判。 */
const backlogIdsOf = (image) => [...new Set([...(image.attribution?.componentCommits ?? []), ...(image.attribution?.sharedLayerCommits ?? [])]
  .flatMap((line) => String(line).match(BACKLOG_ID) ?? []))].sort()

/**
 * 已提交基準(changes/<主檔名>/before.png)與參考重拍是否逐像素相同(歸因列 oldRgbaSha256)。
 * 決定路(BL-310 (b))與說明字那一路都要求相同;不同 = 已提交基準落後參考樹:先把重拍請求檔的 reference_ref 指到那張舊圖當時的
 * 版本再重拍,還是證不出來才走 user 逐張說「可以改」。y / n / -(新增或量不到)。
 */
function beforeIsReference(packageDir, image) {
  const expected = image.attribution?.oldRgbaSha256
  if (!image.beforeSha256 || !SHA256.test(expected || '')) return '-'
  const path = join(packageDir, 'changes', reviewStem(image.file), 'before.png')
  if (!existsSync(path)) return '-'
  const bytes = readFileSync(path)
  if (sha256(bytes) !== image.beforeSha256) return '-'
  try { return rgbaDigest(PNG.sync.read(bytes)) === expected ? 'y' : 'n' } catch { return '-' }
}

/** 歸因有沒有證出「只有說明字變、元件逐像素沒變」(BL-1033):y = 核准清單寫 captionOnly: true 就好,不問 user;n = 證不出來;- = 沒有這一欄。 */
const captionOnlyMark = (image) => (image.attribution?.captionOnly ? (image.attribution.captionOnly.proven === true ? 'y' : 'n') : '-')

export const TABLE_COLUMNS = 'file status reviewedBeforeSha256 reviewedAfterSha256 verdict exactChangedPixels beforeIsReference captionOnly backlogIdsInAttribution'

/** 純函式(讀審核包):變動表的註解。每一張 changed / added 一行,欄位見 TABLE_COLUMNS。 */
export function changeTableAnnotations(packageDir) {
  const manifest = readManifest(packageDir)
  const rows = manifest.images.filter((image) => APPROVABLE_STATUSES.includes(image.status))
  const src = manifest.source || {}
  const head = [
    `commit=${src.commit ?? '?'} run=${src.runId ?? '?'}#${src.runAttempt ?? '?'} since=${manifest.attribution?.sinceRef ?? '?'} approvable=${rows.length}`,
    `columns: ${TABLE_COLUMNS}`,
  ]
  const lines = rows.map((image) => [
    image.file,
    image.status,
    image.beforeSha256 ?? 'null',
    image.afterSha256,
    image.attribution?.verdict ?? '?',
    image.attribution?.exactChangedPixels ?? '-',
    beforeIsReference(packageDir, image),
    captionOnlyMark(image),
    backlogIdsOf(image).join(',') || '-',
  ].join(' '))
  const title = rows.length ? '審核包變動表(核准清單照抄這裡的 sha256)' : '審核包變動表:相對已提交基準沒有要換的圖'
  return { manifest, annotations: packAnnotations({ title, head, lines }) }
}

function readManifest(packageDir) {
  const path = join(packageDir, 'manifest.json')
  if (!existsSync(path)) throw new ApprovedBaselinesError([`審核包沒有 manifest.json:${path}`])
  let manifest
  try { manifest = JSON.parse(readFileSync(path, 'utf8')) } catch (error) { throw new ApprovedBaselinesError([`審核包的 manifest.json 不是合法 JSON:${error.message}`]) }
  if (manifest?.kind !== REVIEW_PACKAGE_KIND || manifest.schemaVersion !== REVIEW_PACKAGE_SCHEMA_VERSION || !Array.isArray(manifest.images)) {
    throw new ApprovedBaselinesError([`不是審核包的 manifest(kind=${manifest?.kind} schemaVersion=${manifest?.schemaVersion})`])
  }
  return manifest
}

// ── 核准清單(分支上已提交的那一份)─────────────────────────────────────────────

/**
 * 讀分支上已提交的核准清單:{ state: 'absent' } 或 { state: 'present', bytes, approvals }。
 * 只認 HEAD 那一份 —— 工作區有、HEAD 沒有,或兩邊位元組不同 → 拒絕(CI 只套用推上分支的那一份,本機只提交它)。
 */
export function readCommittedApprovals(repoRoot) {
  const committed = committedBytes(repoRoot, APPROVALS_PATH)
  const worktreePath = join(repoRoot, APPROVALS_PATH)
  const worktree = existsSync(worktreePath) ? readFileSync(worktreePath) : null
  if (!committed) {
    if (worktree) throw new ApprovedBaselinesError([`${APPROVALS_PATH} 在工作區但沒有提交 —— 只認分支上提交的那一份`])
    return { state: 'absent' }
  }
  if (worktree && !worktree.equals(committed)) throw new ApprovedBaselinesError([`${APPROVALS_PATH} 工作區與 HEAD 不同 —— 只認分支上提交的那一份(先提交)`])
  let approvals
  try { approvals = JSON.parse(committed.toString('utf8')) } catch (error) { throw new ApprovedBaselinesError([`${APPROVALS_PATH} 不是合法 JSON:${error.message}`]) }
  return { state: 'present', bytes: committed, approvals }
}

/** 核准清單的最小形狀(分流與 PR 檢查要用到的欄位);完整驗證在 applyApprovedBaselines。 */
function shapeProblems(approvals) {
  const problems = []
  if (!approvals || typeof approvals !== 'object' || Array.isArray(approvals)) return [`${APPROVALS_PATH} 必須是物件`]
  if (approvals.kind !== APPROVALS_KIND || approvals.schemaVersion !== 1) problems.push(`${APPROVALS_PATH} 的 kind 必須是 ${APPROVALS_KIND}、schemaVersion 1(apply-approved-baselines.mjs 同一份格式)`)
  if (!Array.isArray(approvals.approvals) || !approvals.approvals.length) {
    problems.push(`${APPROVALS_PATH} 的 approvals 是空的 —— 沒有核准就不要留這個檔(0 筆不是「全部通過」)`)
    return problems
  }
  const seen = new Set()
  approvals.approvals.forEach((entry, index) => {
    const label = `第 ${index + 1} 筆(${entry?.file ?? '?'})`
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { problems.push(`${label}:必須是物件`); return }
    if (typeof entry.file !== 'string' || !FLAT_PNG.test(entry.file)) problems.push(`${label}:file 必須是 curated/ 下一層的 .png`)
    else if (seen.has(entry.file)) problems.push(`${label}:同一張圖出現兩次`)
    else seen.add(entry.file)
    if (!SHA256.test(entry.reviewedAfterSha256 || '')) problems.push(`${label}:reviewedAfterSha256 必須是 64 碼 sha256`)
    if (entry.reviewedBeforeSha256 !== null && !SHA256.test(entry.reviewedBeforeSha256 || '')) problems.push(`${label}:reviewedBeforeSha256 必須是 64 碼 sha256(新增場景寫 null)`)
  })
  return problems
}

/** 已提交基準的 sha256(沒有這張 → null)。 */
const committedBaselineSha = (repoRoot, file) => {
  const bytes = committedBytes(repoRoot, `${CURATED_DIR}/${file}`)
  return bytes ? sha256(bytes) : null
}

// ── --check-branch(PR 必過)───────────────────────────────────────────────────

/**
 * 分支上有核准清單時,每一筆的已提交基準都必須已是核准的新圖。
 * 回傳 { state: 'absent' } / { state: 'ok', landed } / { state: 'red', problems }。
 */
export function checkBranchApprovals({ repoRoot }) {
  let read
  try { read = readCommittedApprovals(repoRoot) } catch (error) {
    if (error instanceof ApprovedBaselinesError) return { state: 'red', problems: error.errors }
    throw error
  }
  if (read.state === 'absent') return { state: 'absent' }
  const problems = shapeProblems(read.approvals)
  if (problems.length) return { state: 'red', problems }
  const landed = []
  for (const entry of read.approvals.approvals) {
    const current = committedBaselineSha(repoRoot, entry.file)
    const short = (sha) => (sha ? `${sha.slice(0, 12)}…` : '(沒有這張)')
    if (current === entry.reviewedAfterSha256) { landed.push(entry.file); continue }
    if (current === (entry.reviewedBeforeSha256 ?? null)) {
      problems.push(`${entry.file}:核准了但還沒套用 —— 分支上還是核准前那張 ${short(current)},核准的是 ${short(entry.reviewedAfterSha256)}。`
        + '這樣合併,main 每週的 Visual Regression 會因它紅;先讓 CI 產出的已核准基準寫回分支,或把這一筆從核准清單拿掉')
    } else {
      problems.push(`${entry.file}:分支上的基準 ${short(current)} 既不是核准前那張 ${short(entry.reviewedBeforeSha256 ?? null)} 也不是核准的新圖 ${short(entry.reviewedAfterSha256)} —— `
        + '基準被換成沒核准的圖,或核准清單過期(換清單裡的圖要連清單一起換)')
    }
  }
  return problems.length ? { state: 'red', problems } : { state: 'ok', landed }
}

// ── --apply(Visual Regression,重拍與審核包之後)────────────────────────────────

/**
 * 把 curated/ 的工作區還原成 HEAD —— 只丟得掉「這一輪重拍、已在審核包 new/ 留了一份」的位元組:
 * 任何一張工作區與 HEAD 不同、而且也不是審核包 new/ 那張的 → 拒絕(那不是這次重拍,不動它)。
 * applyApprovedBaselines 要求 repo 裡現在的基準 = user 看到的舊圖(已提交那張);重拍那一步把新圖寫進了 curated/。
 */
function restoreCuratedToHead(repoRoot, packageDir) {
  const tracked = String(git(repoRoot, ['ls-tree', '-z', '--name-only', 'HEAD', '--', `${CURATED_DIR}/`]).stdout)
    .split('\0').filter(Boolean).map((path) => path.slice(CURATED_DIR.length + 1))
  const trackedSet = new Set(tracked)
  const dir = join(repoRoot, CURATED_DIR)
  const present = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.png')) : []
  const fromPackage = (file) => { const path = join(packageDir, 'new', file); return existsSync(path) ? readFileSync(path) : null }
  const plan = []
  const errors = []
  for (const file of new Set([...tracked, ...present])) {
    const path = join(dir, file)
    const now = existsSync(path) ? readFileSync(path) : null
    const head = trackedSet.has(file) ? committedBytes(repoRoot, `${CURATED_DIR}/${file}`) : null
    if ((now === null && head === null) || (now && head && now.equals(head))) continue
    const recaptured = fromPackage(file)
    if (now && !(recaptured && recaptured.equals(now))) { errors.push(`${CURATED_DIR}/${file} 有不是這一輪重拍的改動(與 HEAD 和審核包 new/ 都不同)—— 不動它`); continue }
    plan.push({ path, head })
  }
  if (errors.length) throw new ApprovedBaselinesError(errors)
  for (const { path, head } of plan) {
    if (head) writeFileSync(path, head)
    else unlinkSync(path)
  }
}

/**
 * 用這一輪的審核包套用分支上已提交的核准清單。
 * 回傳 { state: 'absent' } / { state: 'all-landed', landed } / { state: 'applied', landed, applied, outDir }。
 * 不合格 → ApprovedBaselinesError(清單 / 審核包 / curated 工作區)或 ApprovalRefused(applyApprovedBaselines 的完整驗證);兩者都不產出。
 */
export function applyCommittedApprovals({ repoRoot, packageDir, outDir, now = new Date() }) {
  const read = readCommittedApprovals(repoRoot)
  if (read.state === 'absent') return { state: 'absent' }
  const manifest = readManifest(packageDir)
  const head = headCommit(repoRoot)
  if (manifest.source?.commit !== head) {
    throw new ApprovedBaselinesError([`審核包拍的是 ${String(manifest.source?.commit).slice(0, 12)},不是這棵樹的 HEAD ${head.slice(0, 12)} —— 只拿這一輪自己剛重拍的那一包驗`])
  }
  const problems = shapeProblems(read.approvals)
  if (problems.length) throw new ApprovedBaselinesError(problems)
  const landed = []
  const pending = []
  for (const entry of read.approvals.approvals) {
    if (committedBaselineSha(repoRoot, entry.file) === entry.reviewedAfterSha256) landed.push(entry.file)
    else pending.push(entry)
  }
  if (!pending.length) return { state: 'all-landed', landed }
  if (existsSync(outDir) && readdirSync(outDir).length) throw new ApprovedBaselinesError([`輸出目錄不是空的:${outDir}`])
  restoreCuratedToHead(repoRoot, packageDir)
  const result = applyApprovedBaselines({ repoRoot, packageDir, approvals: { ...read.approvals, approvals: pending }, now })
  writeApprovedOutput({ repoRoot, outDir, manifest, read, head, landed, result, now })
  return { state: 'applied', landed, applied: result.plan.map((item) => item.file), outDir }
}

/**
 * 「已核准基準」目錄(= artifact `visual-baselines-approved` 的根目錄):
 *   curated/<檔名>.png   這次核准、已驗 sha256 的新圖(只有這幾張;其餘基準不在這裡 = 不變)
 *   approved.json        kind / 拍照 commit 與 run / 核准清單的路徑與 sha256 / 已套用(先前)/ 這次套用的每張前後 sha256 與核准路
 *   receipt.json         applyApprovedBaselines 的收據原樣
 * 寫完逐張讀回 sha256;對不上 → 拋錯。
 */
function writeApprovedOutput({ repoRoot, outDir, manifest, read, head, landed, result, now }) {
  mkdirSync(join(outDir, 'curated'), { recursive: true })
  const applied = []
  for (const item of result.plan) {
    const target = join(outDir, 'curated', item.file)
    copyFileSync(join(repoRoot, CURATED_DIR, item.file), target)
    if (sha256(readFileSync(target)) !== item.image.afterSha256) throw new Error(`✗ 已核准基準寫出後讀回的 sha256 不對:${item.file}`)
    applied.push({
      file: item.file,
      beforeSha256: item.image.beforeSha256 ?? null,
      afterSha256: item.image.afterSha256,
      approvedBy: approvedByOf(item),
      backlogId: item.decision?.backlogId ?? null,
    })
  }
  const approved = {
    schemaVersion: APPROVED_SCHEMA_VERSION,
    kind: APPROVED_KIND,
    generatedAt: now.toISOString(),
    source: manifest.source ?? null,
    approvals: { path: APPROVALS_PATH, sha256: sha256(read.bytes), commit: head },
    landed,
    applied,
  }
  writeFileSync(join(outDir, 'approved.json'), `${JSON.stringify(approved, null, 2)}\n`)
  if (result.receiptPath) copyFileSync(result.receiptPath, join(outDir, 'receipt.json'))
}

// ── CLI ─────────────────────────────────────────────────────────────────────────

const short = (sha) => (sha ? sha.slice(0, 12) : '(新增)')

function printAnnotations(level, packed) {
  for (const annotation of packed) console.log(annotationLine(level, annotation))
}

/** 依 UTF-8 位元組裁一行(錯誤訊息可能列幾十個 commit);裁掉的部分在步驟日誌(stderr 印全文)。 */
export function clipToBytes(text, maxBytes) {
  if (messageBytes(text) <= maxBytes) return text
  const suffix = '…(全文見步驟日誌)'
  let kept = ''
  for (const char of text) {
    if (messageBytes(kept + char + suffix) > maxBytes) break
    kept += char
  }
  return kept + suffix
}

/** 錯誤 → ::error 註解:每條先裁到一則放得下,則數放不下時最後一則寫「其餘 N 條見步驟日誌」。 */
export function errorAnnotations(title, errors) {
  const lines = errors.map((line) => clipToBytes(String(line), ANNOTATION_MESSAGE_LIMIT - 64))
  try { return packAnnotations({ title, head: [], lines }) } catch {
    const kept = []
    for (const line of lines) {
      try { packAnnotations({ title, head: [], lines: [...kept, line, `……其餘 ${lines.length - kept.length - 1} 條見步驟日誌`] }); kept.push(line) } catch { break }
    }
    return packAnnotations({ title, head: [], lines: [...kept, `……其餘 ${lines.length - kept.length} 條見步驟日誌`] })
  }
}

function main(argv) {
  const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null }
  if (argv.includes('--selftest')) return selftest()
  const repoRoot = valueOf('--repo') ? realpathSync(resolve(valueOf('--repo'))) : ROOT
  if (argv.includes('--table')) {
    const packageDir = valueOf('--package')
    if (!packageDir) { console.error('用法:--table --package <審核包目錄>'); return 2 }
    const { manifest, annotations } = changeTableAnnotations(resolve(packageDir))
    printAnnotations('notice', annotations)
    console.log(`✓ 變動表:${annotations.length} 則註解,可核准 ${manifest.approvable?.length ?? 0} 張(拍照 commit ${String(manifest.source?.commit).slice(0, 12)})`)
    return 0
  }
  if (argv.includes('--check-branch')) {
    const result = checkBranchApprovals({ repoRoot })
    if (result.state === 'absent') { console.log(`✓ 分支上沒有核准清單(${APPROVALS_PATH}),略過`); return 0 }
    if (result.state === 'ok') { console.log(`✓ 核准清單 ${result.landed.length} 筆都已套用在分支上:${result.landed.join(', ')}`); return 0 }
    printAnnotations('error', errorAnnotations('核准清單 ↔ 分支上的基準對不上(BL-309)', result.problems))
    console.error(`✗ 核准清單 ↔ 分支上的基準:${result.problems.length} 個問題\n${result.problems.map((p) => `  · ${p}`).join('\n')}`)
    return 1
  }
  if (argv.includes('--apply')) {
    const packageDir = valueOf('--package')
    const outDir = valueOf('--out')
    const githubOutput = valueOf('--github-output')
    if (!packageDir || !outDir) { console.error('用法:--apply --package <審核包目錄> --out <輸出目錄> [--github-output <檔>]'); return 2 }
    const setOutput = (approved) => { if (githubOutput) appendFileSync(githubOutput, `approved=${approved}\n`) }
    let result
    try {
      result = applyCommittedApprovals({ repoRoot, packageDir: resolve(packageDir), outDir: resolve(outDir) })
    } catch (error) {
      if (!(error instanceof ApprovalRefused) && !(error instanceof ApprovedBaselinesError)) throw error
      setOutput(false)
      printAnnotations('error', errorAnnotations('核准清單不套用(sha256 / 核准路對不上這一輪的審核包)', error.errors))
      console.error(error.message)
      return 1
    }
    if (result.state === 'absent') {
      setOutput(false)
      console.log(annotationLine('notice', { title: '這棵樹沒有核准清單', message: `${APPROVALS_PATH} 不在 HEAD —— 只產審核包,不產已核准基準` }))
      return 0
    }
    if (result.state === 'all-landed') {
      setOutput(false)
      console.log(annotationLine('notice', { title: '核准清單都已套用', message: `${result.landed.length} 筆的已提交基準已是核准的新圖:${result.landed.join(', ')}` }))
      return 0
    }
    setOutput(true)
    const approved = JSON.parse(readFileSync(join(result.outDir, 'approved.json'), 'utf8'))
    const lines = approved.applied.map((row) => `${row.file} ${short(row.beforeSha256)} -> ${row.afterSha256} ${row.approvedBy}${row.backlogId ? ` ${row.backlogId}` : ''}`)
    if (approved.landed.length) lines.push(`先前已套用:${approved.landed.join(', ')}`)
    printAnnotations('notice', packAnnotations({ title: `已核准基準 ${approved.applied.length} 張(CI 用這一輪重拍驗過 sha256)`, head: [`commit=${approved.approvals.commit} approvals.sha256=${approved.approvals.sha256}`], lines }))
    console.log(`✓ 已核准基準 ${approved.applied.length} 張 → ${result.outDir}`)
    return 0
  }
  console.error('用法:--table --package <dir> | --apply --package <dir> --out <dir> [--github-output <檔>] | --check-branch | --selftest(各模式可加 --repo <dir>)')
  return 2
}

// ── --selftest ─────────────────────────────────────────────────────────────────

function selftest() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'visual-approved-baselines-')))
  const faces = []
  let failed = 0
  const face = (name, fn) => {
    try { fn(); faces.push(`✓ ${name}`) } catch (error) { failed += 1; console.error(`✗ ${name}\n${error.stack}`) }
  }
  const expect = (condition, message) => { if (!condition) throw new Error(message) }
  const expectThrows = (fn, Type, pattern) => {
    let caught = null
    try { fn() } catch (error) { caught = error }
    expect(caught instanceof Type, `應拋 ${Type.name},得到 ${caught ? `${caught.constructor.name}:${caught.message}` : '放行'}`)
    expect(pattern.test(caught.message), `錯誤訊息沒有指名(期望 ${pattern}):${caught.message}`)
    return caught
  }
  try {
    const home = join(base, 'home')
    mkdirSync(home)
    const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C', GIT_AUTHOR_NAME: 'f', GIT_AUTHOR_EMAIL: 'f@example.invalid', GIT_COMMITTER_NAME: 'f', GIT_COMMITTER_EMAIL: 'f@example.invalid' }
    const gitIn = (cwd, args) => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env })
      if (r.status !== 0) throw new Error(`fixture git ${args.join(' ')}:${r.stderr}`)
      return r.stdout.trim()
    }
    const write = (root, rel, bytes) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), bytes) }
    const png = (x) => { const p = new PNG({ width: 8, height: 8 }); p.data.fill(255); if (x !== undefined) p.data[x * 4] = 0; return PNG.sync.write(p) }
    // 已提交:a(不變)/ b(要換、核准)/ d(變了、沒核准);c 是新增場景(沒核准)
    const committed = { 'a.png': png(), 'b.png': png(1), 'd.png': png(3) }
    const fresh = { 'a.png': committed['a.png'], 'b.png': png(5), 'c.png': png(6), 'd.png': png(7) }
    const scenarios = ['a', 'b', 'c', 'd'].map((stem) => ({ id: `x-${stem}--story`, file: `${stem}.png` }))
    const verdicts = { 'a.png': 'identical', 'b.png': 'approved-change-candidate', 'c.png': 'new-scenario', 'd.png': 'approved-change-candidate' }
    const userEntry = (file, patch = {}) => ({
      file,
      reviewedAfterSha256: sha256(fresh[file]),
      reviewedBeforeSha256: committed[file] ? sha256(committed[file]) : null,
      userVerbatim: '這張可以改',
      approvedAt: '2026-12-08T10:00:00+08:00',
      ...patch,
    })
    const approvalsDoc = (...entries) => `${JSON.stringify({ schemaVersion: 1, kind: APPROVALS_KIND, approvals: entries }, null, 2)}\n`
    let counter = 0
    /** 夾具:提交基準(+ 核准清單)→ 以 HEAD 為拍照 commit 建審核包 → 把重拍的新圖寫進 curated/ 工作區(= CI 重拍之後的狀態)。 */
    const fixture = ({ approvals = null, curated = committed, sourceCommit = null, captionOnly = {} } = {}) => {
      const repo = join(base, `repo-${++counter}`)
      mkdirSync(repo)
      gitIn(repo, ['init', '-q'])
      for (const [file, bytes] of Object.entries(curated)) write(repo, `${CURATED_DIR}/${file}`, bytes)
      write(repo, 'scripts/data/visual-assertions.json', `${JSON.stringify({ scenarios })}\n`)
      write(repo, 'scripts/gates/browser/visual-audit.mjs', '// capture v1\n')
      write(repo, 'package-lock.json', '{"lockfileVersion":3,"packages":{"node_modules/playwright":{"version":"1.59.1"}}}\n')
      write(repo, 'packages/design-system/src/components/X/x.tsx', 'export const X = 1\n')
      if (approvals) write(repo, APPROVALS_PATH, approvals)
      gitIn(repo, ['add', '-A'])
      gitIn(repo, ['commit', '-q', '-m', 'fixture'])
      const commit = gitIn(repo, ['rev-parse', 'HEAD'])
      const attributionDir = join(base, `attr-${counter}`)
      mkdirSync(attributionDir)
      const report = { oldSource: 'reference', sinceRef: 'f'.repeat(40), counts: {}, scenarios: scenarios.map((s) => ({ file: s.file, id: s.id, verdict: verdicts[s.file], componentCommits: s.file === 'b.png' ? ['abc1234 修下拉箭頭(BL-270)'] : [], oldRgbaSha256: s.file === 'b.png' ? rgbaDigest(PNG.sync.read(committed['b.png'])) : null, ...(captionOnly[s.file] ? { captionOnly: captionOnly[s.file] } : {}) })) }
      for (const row of report.scenarios) report.counts[row.verdict] = (report.counts[row.verdict] || 0) + 1
      writeFileSync(join(attributionDir, 'report.json'), JSON.stringify(report))
      const packageDir = join(base, `pkg-${counter}`)
      buildReviewPackage({
        scenarios,
        readCommitted: (file) => curated[file] ?? null,
        readNew: (file) => fresh[file] ?? null,
        committedFiles: Object.keys(curated),
        attribution: { dir: attributionDir, report },
        source: { repository: 'owner/repo', runId: '7', runAttempt: '1', event: 'push', ref: 'refs/heads/pkg/x', commit: sourceCommit ?? commit, referenceRef: 'f'.repeat(40), request: null },
        outDir: packageDir,
        generatedAt: '2026-12-08T00:00:00.000Z',
      })
      for (const [file, bytes] of Object.entries(fresh)) write(repo, `${CURATED_DIR}/${file}`, bytes) // CI 重拍寫進工作區
      return { repo, packageDir, out: join(base, `out-${counter}`), commit }
    }
    const curatedNow = (repo) => Object.fromEntries(['a.png', 'b.png', 'c.png', 'd.png'].map((file) => {
      const path = join(repo, CURATED_DIR, file)
      return [file, existsSync(path) ? sha256(readFileSync(path)) : null]
    }))

    // ── 兩面對照:核准清單 sha256 對得上 → 綠;對不上 → 紅並指名 ──
    face('--apply 綠:b 的 after sha256 = 這一輪審核包 → 只有 b 進輸出、sha256 = 核准的新圖、curated/ 其餘還原成 HEAD', () => {
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png')) })
      const result = applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out })
      expect(result.state === 'applied', `state 應為 applied,得到 ${result.state}`)
      expect(JSON.stringify(result.applied) === JSON.stringify(['b.png']), `只該套用 b,得到 ${result.applied}`)
      expect(JSON.stringify(readdirSync(join(ctx.out, 'curated'))) === JSON.stringify(['b.png']), '輸出的 curated/ 只能有 b')
      expect(sha256(readFileSync(join(ctx.out, 'curated', 'b.png'))) === sha256(fresh['b.png']), '輸出的 b 必須是核准的新圖')
      const approved = JSON.parse(readFileSync(join(ctx.out, 'approved.json'), 'utf8'))
      expect(approved.kind === APPROVED_KIND && approved.approvals.commit === ctx.commit && approved.applied[0].approvedBy === 'user-verbatim', `approved.json 不對:${JSON.stringify(approved)}`)
      expect(approved.approvals.sha256 === sha256(readFileSync(join(ctx.repo, APPROVALS_PATH))), 'approved.json 要記核准清單的 sha256')
      expect(existsSync(join(ctx.out, 'receipt.json')), '要附 applyApprovedBaselines 的收據')
      const now = curatedNow(ctx.repo)
      expect(now['b.png'] === sha256(fresh['b.png']) && now['a.png'] === sha256(committed['a.png']) && now['d.png'] === sha256(committed['d.png']) && now['c.png'] === null,
        `curated/ 應 = HEAD + 核准的 b(d 還原、沒核准的新增 c 移除):${JSON.stringify(now)}`)
    })
    face('--apply 的輸出直接餵給寫回 job 的驗證(visual-approved-write-back.mjs verifyWriteBack)→ 綠、只列 b;兩支的 curated 路徑同一個字串', () => {
      expect(WRITE_BACK_CURATED_DIR === CURATED_DIR, `寫回那支的 CURATED_DIR(${WRITE_BACK_CURATED_DIR})≠ 審核包那支的(${CURATED_DIR})`)
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png')) })
      applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out })
      const verified = verifyWriteBack({ repoRoot: ctx.repo, approvedDir: ctx.out })
      expect(verified.head === ctx.commit && JSON.stringify(verified.files.map((f) => f.file)) === JSON.stringify(['b.png']) && verified.files[0].afterSha256 === sha256(fresh['b.png']),
        `寫回驗證讀 --apply 的輸出不對:${JSON.stringify(verified)}`)
    })
    face('--apply 紅:b 的 after sha256 對不上這一輪審核包 → ApprovalRefused 指名 b.png、不產出', () => {
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png', { reviewedAfterSha256: sha256(png(9)) })) })
      expectThrows(() => applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out }), ApprovalRefused, /b\.png[\s\S]*≠ 審核包這張/)
      expect(!existsSync(ctx.out), '對不上時不得產出已核准基準')
    })
    face('--apply 紅:核准清單工作區與 HEAD 不同(沒提交)→ 指名「只認分支上提交的那一份」', () => {
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png')) })
      write(ctx.repo, APPROVALS_PATH, approvalsDoc(userEntry('b.png'), userEntry('d.png')))
      expectThrows(() => applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out }), ApprovedBaselinesError, /工作區與 HEAD 不同/)
    })
    face('--apply 紅:審核包拍的不是 HEAD → 指名「只拿這一輪自己剛重拍的那一包」', () => {
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png')), sourceCommit: 'e'.repeat(40) })
      expectThrows(() => applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out }), ApprovedBaselinesError, /不是這棵樹的 HEAD/)
      expect(!existsSync(ctx.out), '不得產出')
    })
    face('--apply 紅:curated/ 有不是這一輪重拍的改動 → 拒絕、那張不被還原', () => {
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png')) })
      write(ctx.repo, `${CURATED_DIR}/d.png`, png(11))
      expectThrows(() => applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out }), ApprovedBaselinesError, /d\.png 有不是這一輪重拍的改動/)
      expect(sha256(readFileSync(join(ctx.repo, CURATED_DIR, 'd.png'))) === sha256(png(11)), '不是這次重拍的改動不得被丟掉')
    })
    face('--apply 綠:清單每一筆都已在分支上 → all-landed、不產出(main 上留著的清單不讓之後的重拍紅)', () => {
      const landedCurated = { ...committed, 'b.png': fresh['b.png'] }
      const ctx = fixture({ approvals: approvalsDoc(userEntry('b.png', { reviewedBeforeSha256: sha256(committed['b.png']) })), curated: landedCurated })
      const result = applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out })
      expect(result.state === 'all-landed' && result.landed.join() === 'b.png', `應為 all-landed [b],得到 ${JSON.stringify(result)}`)
      expect(!existsSync(ctx.out), '全部已套用時不產出')
    })
    face('--apply 綠:沒有核准清單 → absent、不產出', () => {
      const ctx = fixture()
      expect(applyCommittedApprovals({ repoRoot: ctx.repo, packageDir: ctx.packageDir, outDir: ctx.out }).state === 'absent', '應為 absent')
    })

    // ── --check-branch(PR 必過)兩面 ──
    const branch = (approvals, curated) => {
      const repo = join(base, `branch-${++counter}`)
      mkdirSync(repo)
      gitIn(repo, ['init', '-q'])
      for (const [file, bytes] of Object.entries(curated)) write(repo, `${CURATED_DIR}/${file}`, bytes)
      if (approvals) write(repo, APPROVALS_PATH, approvals)
      write(repo, 'README.md', '# x\n')
      gitIn(repo, ['add', '-A'])
      gitIn(repo, ['commit', '-q', '-m', 'branch'])
      return repo
    }
    const landedB = { ...committed, 'b.png': fresh['b.png'] }
    face('--check-branch 綠:清單的 b 已是核准的新圖', () => {
      const result = checkBranchApprovals({ repoRoot: branch(approvalsDoc(userEntry('b.png')), landedB) })
      expect(result.state === 'ok' && result.landed.join() === 'b.png', JSON.stringify(result))
    })
    face('--check-branch 紅:核准了但分支上還是舊圖 → 指名 b.png「還沒套用」', () => {
      const result = checkBranchApprovals({ repoRoot: branch(approvalsDoc(userEntry('b.png')), committed) })
      expect(result.state === 'red' && /^b\.png:核准了但還沒套用/.test(result.problems[0]), JSON.stringify(result))
    })
    face('--check-branch 紅:分支上的基準既不是核准前也不是核准後那張 → 指名 b.png', () => {
      const result = checkBranchApprovals({ repoRoot: branch(approvalsDoc(userEntry('b.png')), { ...committed, 'b.png': png(12) }) })
      expect(result.state === 'red' && /^b\.png:分支上的基準 .* 既不是核准前那張/.test(result.problems[0]), JSON.stringify(result))
    })
    face('--check-branch 紅:新增場景核准了但分支上沒有這張 → 指名 c.png「還沒套用」', () => {
      const result = checkBranchApprovals({ repoRoot: branch(approvalsDoc(userEntry('c.png')), committed) })
      expect(result.state === 'red' && /^c\.png:核准了但還沒套用/.test(result.problems[0]), JSON.stringify(result))
    })
    face('--check-branch 紅:清單不合格(kind 錯、空清單)', () => {
      const wrongKind = checkBranchApprovals({ repoRoot: branch('{"schemaVersion":1,"kind":"x","approvals":[]}\n', committed) })
      expect(wrongKind.state === 'red' && wrongKind.problems.some((p) => /kind 必須是/.test(p)) && wrongKind.problems.some((p) => /approvals 是空的/.test(p)), JSON.stringify(wrongKind))
    })
    face('--check-branch 綠:分支上沒有核准清單 → 略過', () => {
      expect(checkBranchApprovals({ repoRoot: branch(null, committed) }).state === 'absent', '應為 absent')
    })

    // ── 變動表 ──
    face('--table:每一張 changed / added 一行、前後 sha256 全碼、已提交基準 = 參考重拍標 y、待辦編號提示;沒變的不列', () => {
      const ctx = fixture()
      const { annotations } = changeTableAnnotations(ctx.packageDir)
      const text = annotations.map((a) => a.message).join('\n')
      for (const file of ['b.png', 'c.png', 'd.png']) expect(text.includes(`${file} `), `變動表缺 ${file}`)
      expect(!/^a\.png /m.test(text), '沒變的 a 不該列')
      expect(text.includes(`b.png changed ${sha256(committed['b.png'])} ${sha256(fresh['b.png'])} approved-change-candidate`), `b 那一列不對:${text}`)
      expect(/^b\.png .* y - BL-270$/m.test(text), `b 的已提交基準 = 參考重拍應標 y、沒有說明字證明標 -、提示 BL-270:${text}`)
      const proven = fixture({ captionOnly: { 'b.png': { proven: true, blocks: [{}] }, 'd.png': { proven: false, reason: '元件變了' } } })
      const marks = changeTableAnnotations(proven.packageDir).annotations.map((a) => a.message).join('\n')
      expect(/^b\.png .* y y BL-270$/m.test(marks) && /^d\.png .* n -$/m.test(marks), `證得出只有說明字變的標 y、證不出來的標 n:${marks}`)
      expect(/^c\.png added null /m.test(text), `新增的 c 舊圖應寫 null:${text}`)
      for (const a of annotations) expect(messageBytes(a.message) <= ANNOTATION_MESSAGE_LIMIT, '每則不超過 4096 位元組')
    })
    face('--table:放不下 10 則 → 拋錯(不截斷);放得下 → 每則都帶表頭、跳脫 % 與換行', () => {
      const lines = Array.from({ length: 400 }, (_, i) => `scene-${i}.png changed ${'a'.repeat(64)} ${'b'.repeat(64)} identical 1 n -`)
      let caught = null
      try { packAnnotations({ title: 't', head: ['h'], lines }) } catch (error) { caught = error }
      expect(caught && /超過 GitHub 每步每種 10 則/.test(caught.message), `400 行應放不下:${caught?.message}`)
      const packed = packAnnotations({ title: 't', head: ['h1', 'h2'], lines: lines.slice(0, 60) })
      expect(packed.length > 1 && packed.every((a) => a.message.startsWith('h1\nh2\n') && messageBytes(a.message) <= ANNOTATION_MESSAGE_LIMIT), '分則後每則都要帶表頭且 ≤ 4096 位元組')
      expect(packed.flatMap((a) => a.message.split('\n').slice(2)).length === 60, '分則後一行都不能少')
      expect(annotationLine('notice', { title: 'a:b,c', message: '50%\nx' }) === '::notice title=a%3Ab%2Cc::50%25%0Ax', '跳脫規則要與 runner 相同')
    })

    // ── CLI 以路徑呼叫真的會跑(守衛判錯 = 靜默 exit 0 的假綠)──
    face('CLI:--check-branch 紅時 exit 1 並印 ::error 指名;綠時 exit 0', () => {
      const self = fileURLToPath(import.meta.url)
      const red = spawnSync(process.execPath, [self, '--check-branch', '--repo', branch(approvalsDoc(userEntry('b.png')), committed)], { encoding: 'utf8' })
      expect(red.status === 1 && /^::error title=.*::b\.png:核准了但還沒套用/m.test(red.stdout), `紅面 CLI:exit ${red.status} ${red.stdout}${red.stderr}`)
      const green = spawnSync(process.execPath, [self, '--check-branch', '--repo', branch(approvalsDoc(userEntry('b.png')), landedB)], { encoding: 'utf8' })
      expect(green.status === 0 && /✓ 核准清單 1 筆都已套用/.test(green.stdout), `綠面 CLI:exit ${green.status} ${green.stdout}${green.stderr}`)
    })
    face('CLI:--apply 對不上時 exit 1、::error 指名、GITHUB_OUTPUT 寫 approved=false;對得上時 approved=true', () => {
      const self = fileURLToPath(import.meta.url)
      const bad = fixture({ approvals: approvalsDoc(userEntry('b.png', { reviewedAfterSha256: sha256(png(9)) })) })
      const badOut = join(base, 'gh-out-bad')
      const red = spawnSync(process.execPath, [self, '--apply', '--repo', bad.repo, '--package', bad.packageDir, '--out', bad.out, '--github-output', badOut], { encoding: 'utf8' })
      expect(red.status === 1 && /^::error title=.*b\.png/m.test(red.stdout) && readFileSync(badOut, 'utf8') === 'approved=false\n', `紅面 CLI:exit ${red.status} ${red.stdout}${red.stderr}`)
      const good = fixture({ approvals: approvalsDoc(userEntry('b.png')) })
      const goodOut = join(base, 'gh-out-good')
      const green = spawnSync(process.execPath, [self, '--apply', '--repo', good.repo, '--package', good.packageDir, '--out', good.out, '--github-output', goodOut], { encoding: 'utf8' })
      expect(green.status === 0 && /^::notice title=已核准基準 1 張/m.test(green.stdout) && readFileSync(goodOut, 'utf8') === 'approved=true\n', `綠面 CLI:exit ${green.status} ${green.stdout}${green.stderr}`)
    })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
  for (const line of faces) console.log(line)
  if (failed) { console.error(`✗ visual-approved-baselines selftest:${failed} 面沒照預期`); return 1 }
  console.log(`✓ visual-approved-baselines selftest:${faces.length} 面(核准清單 sha256 對得上 → 綠、對不上 → 紅並指名;PR 檢查已套用 → 綠、還沒套用 / 不是核准的圖 → 紅並指名;變動表不漏不截)`)
  return 0
}

// 比 realpath 不比字面路徑:經 symlink 呼叫時字面不等,CLI 會靜默不跑、結束碼 0(假綠)
const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
