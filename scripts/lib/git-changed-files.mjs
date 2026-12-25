// `--scope=changed` 看哪些檔的**唯一**住處(0.1.0-beta.168;code-quality-audit.mjs 與 visual-audit.mjs 共用,同名選項才同一個意思)。
//
// changed = 跟基準(預設 origin/main)的共同起點之後已提交的 + 工作樹 + 暫存;untracked = 連還沒 `git add` 的新檔也算。
// 找不到基準、或 git 跑不起來一律丟錯,由呼叫的人印 INSTRUMENT-FAIL 並結束碼非 0:當成「沒有改動」就是假綠。
// 兩面測試:scripts/gates/static/code-quality-audit.mjs --selftest。
import { spawnSync } from 'node:child_process'
import { splitNulPaths } from './git-nul-paths.mjs'

const ZERO_SHA = /^0{40}$/

/** 比對的基準 → ref。明確指定的 base 打錯就是錯,不退回別的;只有全零 sha(首推 / force-push 的 event.before)視同沒指定。 */
export function changedBase({ cwd, base = '', env = process.env }) {
  const exists = (ref) => spawnSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { cwd, encoding: 'utf-8' }).status === 0
  if (base && !ZERO_SHA.test(base)) {
    if (exists(base)) return base
    throw new Error(`--base=${base} 不是這個 repo 裡存在的 commit;scope=changed 拒絕猜別的 base`)
  }
  const candidates = [env.GITHUB_BASE_REF ? `origin/${env.GITHUB_BASE_REF}` : null, 'origin/main', 'main'].filter(Boolean)
  const found = candidates.find(exists)
  if (!found) throw new Error(`scope=changed 找不到可比對的 base(試過:${candidates.join(', ')});傳 --base=<ref> 或 fetch origin/main`)
  return found
}

/** → { base, committed, working, untracked, files }(files = 合起來去重;路徑相對 repo 根,已刪的檔也在內) */
export function changedFiles({ cwd, base, env, untracked = false }) {
  const from = changedBase({ cwd, base, env })
  const run = (...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf-8', maxBuffer: 256 * 1024 * 1024 })
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} 失敗:${(r.stderr || r.error?.message || '').trim()}`)
    return splitNulPaths(r.stdout)
  }
  const committed = run('diff', '--name-only', '-z', `${from}...HEAD`)
  const working = [...run('diff', '--name-only', '-z', 'HEAD'), ...run('diff', '--cached', '--name-only', '-z')]
  const added = untracked ? run('ls-files', '-z', '--others', '--exclude-standard', '--full-name', ':/') : []
  return { base: from, committed, working, untracked: added, files: [...new Set([...committed, ...working, ...added])] }
}
