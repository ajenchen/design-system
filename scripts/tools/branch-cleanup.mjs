#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「完成後才清 remote/local branch 並 `git switch main && git pull --ff-only`」 sha:798549344510
// @implements-reviewed 2026-12-18: 公開入口的手動落地改成帶 「--session-id <本 session 對話紀錄檔名>」(來源核對:依原話在那份對話紀錄找 user 打的那一則);本檔引的「完成後才清 remote/local branch」那一句一字未改,清分支的判定不受影響
// 2026-08-12 governed branch cleanup(anti-self-lock SSOT 配套)。
// Squash merge 後 git 的 ancestor 判定必為 UNMERGED(失敗記憶索引明載),裸 -D 又是盲刪。
// 本 script 的 fail-closed 判準:該分支尖端 commit == 某個「已合併 PR」的 head sha
//(向 GitHub 核對事實)→ 內容已在 main by construction → 以 update-ref 刪除本地 ref。
// 任何分支對不上已合併 PR 且非 main 祖先 → 跳過並列明,絕不刪。
// BL-486:自動化分支命名空間(infra/governance/release-workflow.json automation.automationBranchNamespaces,例:release-source/)
// 一律跳過 —— 它指向 tag commit(必為 main 祖先),照上面的判準會被當成「已合併」刪掉;它不是 chat 開的工作分支。
// 清單讀不到 → 一個都不刪(讀不到 ≠ 沒有)。
// 使用:node scripts/tools/branch-cleanup.mjs <owner/repo> <local-repo-path> <branch> [branch...]
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [repository, repoPath, ...branches] = process.argv.slice(2)
if (!repository || !repoPath || !branches.length) {
  console.error('usage: branch-cleanup.mjs <owner/repo> <local-repo-path> <branch> [branch...]')
  process.exit(2)
}
let automationPrefixes
try {
  const workflow = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../infra/governance/release-workflow.json'), 'utf8'))
  automationPrefixes = workflow.automation.automationBranchNamespaces.map(item => item.prefix)
  if (!automationPrefixes.length || !automationPrefixes.every(prefix => typeof prefix === 'string' && prefix.endsWith('/'))) throw new Error('empty or malformed')
} catch (error) {
  console.error(`讀不到自動化分支命名空間(release-workflow.json automation.automationBranchNamespaces:${error.message})—— 不刪任何分支`)
  process.exit(2)
}
// 憑證只在真的要問 GitHub 時才讀(自動化分支在那之前就跳過)
let token = null
const githubToken = () => (token ??= readFileSync(join(homedir(), '.config', 'qijenchen-governance', 'github-token'), 'utf8').trim())
const git = (...args) => {
  const result = spawnSync('git', args, { cwd: repoPath, encoding: 'utf8' })
  return { ok: result.status === 0, out: (result.stdout || '').trim(), err: (result.stderr || '').trim() }
}
const mergedPullFor = (branch, tipSha) => {
  const owner = repository.split('/')[0]
  const args = ['-sS', '-H', `Authorization: Bearer ${githubToken()}`, '-H', 'Accept: application/vnd.github+json',
    '-H', 'User-Agent: branch-cleanup',
    `https://api.github.com/repos/${repository}/pulls?state=closed&head=${owner}:${encodeURIComponent(branch)}&per_page=10`]
  const result = spawnSync('curl', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  let pulls = []
  try { pulls = JSON.parse(result.stdout) } catch { /* fail-closed */ }
  return Array.isArray(pulls) ? pulls.find(pull => pull.merged_at && pull.head?.sha === tipSha) || null : null
}
let failures = 0
for (const branch of branches) {
  const automation = automationPrefixes.find(prefix => branch.startsWith(prefix))
  if (automation) { console.log(`skip(自動化分支 ${automation}*,不是 chat 開的工作分支,不清理): ${branch}`); continue }
  const tip = git('rev-parse', `refs/heads/${branch}`)
  if (!tip.ok) { console.log(`skip(不存在): ${branch}`); continue }
  const current = git('branch', '--show-current')
  if (current.out === branch) { console.log(`skip(目前所在分支): ${branch}`); failures += 1; continue }
  const bound = mergedPullFor(branch, tip.out)
  if (!bound) {
    const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', tip.out, 'origin/main'], { cwd: repoPath })
    if (ancestor.status !== 0) { console.log(`skip(無已合併 PR 綁定且非 main 祖先,不刪): ${branch} @ ${tip.out.slice(0, 8)}`); failures += 1; continue }
  }
  const del = git('update-ref', '-d', `refs/heads/${branch}`)
  if (del.ok) console.log(`deleted: ${branch} @ ${tip.out.slice(0, 8)}${bound ? `(PR #${bound.number} merged)` : '(main 祖先)'}`)
  else { console.log(`delete 失敗: ${branch}: ${del.err}`); failures += 1 }
}
process.exit(failures ? 1 : 0)
// @implements-reviewed 2026-12-15: 五步表、1.5 發版同意、公開入口與禁止清單逐字搬到 「standard-release/SKILL.md」(BL-496;AGENTS.md 該段只留一句指向,語意一字未改);宣告改指新住處、引文不變,判定不用改
// @implements-reviewed 2026-12-16: standard-release 五步表加了 1.6 產品候選驗證、merge 那一列句尾加「產品在等的版本另要 1.6 的候選驗證收據」、readback 那一列加「發布後 session 專案資料夾以兩樹更新同步到發布的 commit」(機器正本早有的 session-project-folder-synced)、公開入口改成「公開入口只有四支」(加 release:candidate);本檔引的那一句一字未改,本檔的判定不用改(候選驗證的判定在 release-orchestrator.mjs productCandidateCoverage)
