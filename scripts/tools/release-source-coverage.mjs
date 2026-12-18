#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「從 protected main 自動發布 immutable exact version」 sha:798549344510
// @implements-reviewed 2026-12-18: 公開入口的手動落地改成帶 「--session-id <本 session 對話紀錄檔名>」(來源核對:依原話在那份對話紀錄找 user 打的那一則);本檔引的「從 protected main 自動發布 immutable exact version」那一句一字未改,建 Release 前比對 workflow 檔的判定不受影響
/**
 * BL-486:Release Recover 建 GitHub Release 之前,逐檔比「tag commit 上的 workflow 檔」與「遠端每一條分支上的 workflow 檔」。
 *
 * 為什麼:GitHub 建 Release 時,tag commit 裡若有 workflow 檔(同路徑、同內容)不在任何一條分支上,就要 workflow 權限;
 * GITHUB_TOKEN 拿不到,回的是不透明的「HTTP 403: Resource not accessible by integration」。Recover 從 protected main 跑、
 * main 早已走過 tag —— 只要 tag 之後改過任何一支 workflow,結構上幾乎必撞(0.1.0-beta.131 有 8 支、162 有 1 支不在任何分支)。
 * 規則出處:cli/cli v2.105.0 pkg/cmd/release/create/http.go#L164-L174 的註解(同路徑同內容在另一條分支上就不需要 workflow scope);
 * 162 推 release-source/v0.1.0-beta.162 前 run 49088835108 回 403、推後重派 run 49089485210 成功,分支是唯一變因。
 * 解法:Release 發版當下建 refs/heads/release-source/<tag>(release.yml「Pin release-source branch」);這支在 Recover 的
 * bind job 先驗,缺的時候以具名診斷失敗,不留到最後一步才吃 403。
 *
 * 用法:node scripts/tools/release-source-coverage.mjs --tag <vX.Y.Z…> --commit <40 碼> [--repo <git 工作樹>] [--remote origin]
 * 結束碼:0 tag 上每支 workflow 都在某條分支上 / 1 有不在任何分支的(逐檔列名、指名需要 release-source/<tag>)/
 *        2 用法錯或量不到(列不出遠端分支、0 條分支、讀不到 tag commit 的樹)—— 量不到不是通過
 */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const WORKFLOW_DIR = '.github/workflows/'
export const RELEASE_SOURCE_PREFIX = 'release-source/'
// 拉遠端分支進這個私有命名空間(不碰 refs/remotes/origin/*,也不留下可被當成工作分支的 ref)
const PRIVATE_NAMESPACE = 'refs/release-source-coverage/'

/** `git ls-tree -r <ref> -- .github/workflows/` 的輸出 → Map(path → blob sha)。只收 blob。 */
export function parseWorkflowTree(text) {
  const files = new Map()
  for (const line of `${text}`.split('\n')) {
    const match = /^\d{6} blob ([0-9a-f]{40,64})\t(.+)$/.exec(line)
    if (match && match[2].startsWith(WORKFLOW_DIR)) files.set(match[2], match[1])
  }
  return files
}

/**
 * 純函式:tag 上哪些 workflow 檔(同路徑同 blob)不在任何一條分支上。
 * tagFiles = Map(path → blob);branches = [{ name, files: Map(path → blob) }]。回傳 [{ path, blob }](依路徑排序)。
 */
export function missingWorkflowFiles(tagFiles, branches) {
  const onSomeBranch = new Set()
  for (const branch of branches) for (const [path, blob] of branch.files) onSomeBranch.add(`${path}\0${blob}`)
  return [...tagFiles].filter(([path, blob]) => !onSomeBranch.has(`${path}\0${blob}`))
    .map(([path, blob]) => ({ path, blob }))
    .sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))
}

/** 具名診斷(純函式)。missing 空 → 綠的那一行。 */
export function formatCoverageVerdict({ tag, commit, tagFileCount, branchCount, missing }) {
  if (!missing.length) {
    return `✓ ${tag}(${commit.slice(0, 12)})上 ${tagFileCount} 支 workflow 檔都在某條分支上(比了 ${branchCount} 條遠端分支),建 Release 不需要 workflow 權限`
  }
  return [
    `❌ ${tag}(${commit.slice(0, 12)})上這 ${missing.length} 支 workflow 檔不在任何分支(同路徑同內容;比了 ${branchCount} 條遠端分支):`,
    ...missing.map(item => `   - ${item.path}(blob ${item.blob.slice(0, 12)})`),
    `   GitHub 建 Release 時要 workflow 權限,GITHUB_TOKEN 拿不到 —— 照現狀跑下去會在 gh release create 吃 HTTP 403(Resource not accessible by integration)。`,
    `   需要 refs/heads/${RELEASE_SOURCE_PREFIX}${tag} 指向 ${commit}:Release 發版當下會自動建(release.yml「Pin release-source branch」);`,
    `   這一版沒有(BL-486 之前發的版本,或 Release 沒跑到那一步)→ 由有 workflow 權限的身分建這條分支後重派 Recover。`,
  ].join('\n')
}

function git(repo, args) {
  const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { ok: result.status === 0, stdout: result.stdout || '', stderr: `${result.stderr || result.error?.message || ''}`.trim() }
}

/** 讀 git:tag commit 的 workflow 樹 + 遠端每一條分支的 workflow 樹。任何一步讀不到 → { error }。 */
export function readCoverage({ repo, remote = 'origin', commit }) {
  // 遠端全部分支拉進私有命名空間(--prune:遠端刪掉的分支不留在這裡被當成還在)
  const fetched = git(repo, ['fetch', '--no-tags', '--force', '--prune', '--quiet', remote, `+refs/heads/*:${PRIVATE_NAMESPACE}*`])
  if (!fetched.ok) return { error: `拉不下 ${remote} 的分支:${fetched.stderr || '沒有訊息'}` }
  const listed = git(repo, ['for-each-ref', '--format=%(objectname) %(refname)', PRIVATE_NAMESPACE])
  if (!listed.ok) return { error: `列不出拉下來的分支:${listed.stderr || '沒有訊息'}` }
  const heads = listed.stdout.split('\n').map(line => /^([0-9a-f]{40,64}) (.+)$/.exec(line)).filter(Boolean)
    .map(match => ({ sha: match[1], name: match[2].slice(PRIVATE_NAMESPACE.length) }))
  if (!heads.length) return { error: `${remote} 上 0 條分支 —— 量不到,不是「沒有分支有這些檔」` }
  const tagTree = git(repo, ['ls-tree', '-r', commit, '--', WORKFLOW_DIR])
  if (!tagTree.ok) return { error: `讀不到 ${commit.slice(0, 12)} 的 workflow 樹:${tagTree.stderr || '沒有訊息'}` }
  const branches = []
  for (const head of heads) {
    const tree = git(repo, ['ls-tree', '-r', head.sha, '--', WORKFLOW_DIR])
    if (!tree.ok) return { error: `讀不到分支 ${head.name}(${head.sha.slice(0, 12)})的 workflow 樹:${tree.stderr || '沒有訊息'}` }
    branches.push({ name: head.name, files: parseWorkflowTree(tree.stdout) })
  }
  return { tagFiles: parseWorkflowTree(tagTree.stdout), branches }
}

function parseArgs(argv) {
  const options = { repo: process.cwd(), remote: 'origin', tag: null, commit: null }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    const value = argv[index + 1]
    if (!['--tag', '--commit', '--repo', '--remote'].includes(name) || value === undefined) return { error: `不認得的參數或缺值:${name}` }
    options[name.slice(2)] = value
    index += 1
  }
  if (!/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(options.tag || '')) return { error: `--tag 要是 vX.Y.Z[-pre]:${options.tag}` }
  if (!/^[0-9a-f]{40}$/.test(options.commit || '')) return { error: `--commit 要是 40 碼 sha:${options.commit}` }
  return options
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv)
  if (options.error) {
    console.error(`release-source-coverage:${options.error}`)
    return 2
  }
  const coverage = readCoverage({ repo: resolve(options.repo), remote: options.remote, commit: options.commit })
  if (coverage.error) {
    console.error(`⚠️ release-source-coverage 量不到(${coverage.error})—— 量不到不是通過`)
    return 2
  }
  const missing = missingWorkflowFiles(coverage.tagFiles, coverage.branches)
  const verdict = formatCoverageVerdict({
    tag: options.tag, commit: options.commit, tagFileCount: coverage.tagFiles.size, branchCount: coverage.branches.length, missing,
  })
  if (missing.length) {
    console.error(verdict)
    return 1
  }
  console.log(verdict)
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main())
// @implements-reviewed 2026-12-15: 五步表、1.5 發版同意、公開入口與禁止清單逐字搬到 「standard-release/SKILL.md」(BL-496;AGENTS.md 該段只留一句指向,語意一字未改);宣告改指新住處、引文不變,判定不用改
// @implements-reviewed 2026-12-16: standard-release 五步表加了 1.6 產品候選驗證、merge 那一列句尾加「產品在等的版本另要 1.6 的候選驗證收據」、readback 那一列加「發布後 session 專案資料夾以兩樹更新同步到發布的 commit」(機器正本早有的 session-project-folder-synced)、公開入口改成「公開入口只有四支」(加 release:candidate);本檔引的那一句一字未改,本檔的判定不用改(候選驗證的判定在 release-orchestrator.mjs productCandidateCoverage)
