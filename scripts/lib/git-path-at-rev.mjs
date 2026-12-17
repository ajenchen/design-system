// 「現在的某個路徑,在某個 commit 那時候叫什麼、內容是什麼」的**唯一**實作(2026-12-12,0.1.0-beta.162 ci 包)。
//
// 為什麼有這支(M37「沒觀察到 ≠ 不存在」):BL-315 把 scripts/ 分進子資料夾之後,好幾支閘用**新路徑**去合併基底
// `git show <base>:<新路徑>`,基底那時候檔案還在舊路徑 → 讀不到 → 各自的 catch 把「讀不到」當成「基底沒有這個檔 = 全新」:
//   - DataTable 逐像素閘把宣告清單整份當成「這一次生效」,兩筆舊宣告同時生效、六片全紅(data-table-baseline-invariant.mjs)
//   - 數量不得增加的例外 / 凍結名單 / 規則出處比對把基底當成空的,檢查被靜默關掉或從 0 算起
// 搬走了被當成新增。判準:路徑在 <rev> 讀不到時,先問「它是不是從別的路徑改名過來的」,改名過來的就讀舊路徑那一份;
// 只有「rev 確定是 commit、改名表裡沒有、那棵樹也確定沒有這個路徑」才回 null(= 那時候真的沒有)。其餘 git 失敗一律丟錯,
// 不當成沒有(呼叫端決定是紅還是儀器失效)。
//
// 改名從哪裡來:`git diff -M -l0 -z --name-status --diff-filter=R <rev> <head>`(head 預設 HEAD)——
//   - **不帶路徑限定**:帶了 `-- <新路徑>` 時舊路徑不在範圍內,git 配不成對,改名偵測永遠是空的(2026-12-12 實測:
//     `git diff -M --diff-filter=R origin/main HEAD -- scripts/data/data-table-baseline-declared.json` 0 行,不限定時 R080 那一行在)
//   - `-l0`:改名偵測的組合數不設上限;預設上限(diff.renameLimit)一超過,git 只印警告、退回只認完全相同的改名
//   - 一個 rev 只算一次(同一個 reader 內快取),整個 repo 約 0.25 秒
// 兩端比對認不出時,再逐個 commit 追(`git log --topo-order --diff-merges=off -M -l0 --diff-filter=R <rev>..<head>`,
// 新 → 舊一步步串起來;2026-12-13 加;**不帶 --first-parent**:CI 跑在 PR 合併預覽 commit(第一個父節點是 main),只沿第一父節點走
// 只看得到那一個 merge,而 merge 對 main 的差異又是兩端比對、認不出改名 —— 0.1.0-beta.162 第一版帶了它,本機綠、CI 六片照紅):搬檔那一步內容幾乎沒變、之後才大改的檔,兩端相似度掉到 50% 以下就配不成對
//(0.1.0-beta.162 DataTable 像素基準宣告清單 362 → 663 筆,CI 把基準讀成 null → 兩筆舊宣告同時生效、五片紅)。這個 repo 約 0.3 秒,
// 每個 rev 只算一次;淺 clone(歷史不完整)追不全 → 丟錯,不當成沒有。
// 量法的邊界(照實寫):
//   - 用的是 git 的相似度判定(預設 50%):**同一個 commit** 裡搬檔又改掉一半以上的認不出是改名 → 回 null;反過來,兩個不相干、內容相近的檔
//     (例:以雜湊命名的 blob,一刪一加)會被配成改名。本 repo 讀這支的都是固定名字的設定 / 清單 / 腳本,不讀雜湊命名的檔
//   - 改名只看 <rev> 與 <head> 兩端:工作樹裡還沒提交的 `git mv` 不算(CI 工作樹 = HEAD)
//
// git 執行器可注入(呼叫端的測試用假 git):`(args) => ({ ok, stdout, stderr? })`。不給就在 root 用 spawnSync 跑真的 git。
// 只用 node 內建模組(defense-health.mjs 會 import 這支;hook 測試照抄靜態 import 鏈到沒有 node_modules 的暫存夾跑)。
//
// GIT_OUTPUT_MAX_BYTES(2026-12-18,0.1.0-beta.168 enobufs 包):讀 repo 內容的 git 子程序(show / cat-file / diff / log / ls-tree -r)
// 一律用這一個緩衝上限,不各寫各的數字。Node 的 execFileSync / spawnSync 不帶 maxBuffer 時只收 1 MiB,超過就殺掉子程序、丟 ENOBUFS:
// 變更帳本 packages/design-system/ds-changes.json 長到 1,052,810 bytes 那天,test-release-consent 的 `git show HEAD:<帳本>` 就紅在這裡;
// 待辦正本 governance/backlog/items.json 2026-12-02 → 12-17 從 576,809 長到 3,467,391 bytes,固定 16 / 64 MiB 的上限幾個月內也會被撐破。
// 值 = 封閉 git(packages/governance/src/closed-tool-execution.mjs 的 MAX_CLOSED_GIT_OUTPUT_BYTES)容許的最大值,封閉 git 的呼叫端
// 直接傳這個常數也不會越界。餘裕由 scripts/tests/lib/test-git-path-at-rev.mjs 守:真 repo 最大的追蹤檔到上限的 1/4 就紅,
// 在任何呼叫端 ENOBUFS 之前先點名(拆檔或調這一個值)。

import { spawnSync } from 'node:child_process'

// @value-role: output-cap — git 子程序的輸出緩衝上限,只決定讀不讀得完,不是任何閘通過與否的判準
export const GIT_OUTPUT_MAX_BYTES = 256 * 1024 * 1024

export class GitPathAtRevError extends Error {
  constructor(message) {
    super(message)
    this.name = 'GitPathAtRevError'
  }
}

/** 在 root 跑真的 git,回 { ok, stdout, stderr }(不丟錯;緩衝上限 = GIT_OUTPUT_MAX_BYTES) */
export function spawnGitRunner(root = process.cwd()) {
  return (args) => {
    const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
    return { ok: !r.error && r.status === 0, stdout: r.stdout ?? '', stderr: String(r.stderr || r.error?.message || '').trim() }
  }
}

/** `git diff -z --name-status` 的輸出 → Map(新路徑 → 舊路徑)(只收 R 開頭的紀錄;純函式) */
export function parseRenameStatus(text) {
  const tokens = String(text ?? '').split('\0')
  const renames = new Map()
  for (let i = 0; i < tokens.length;) {
    const status = tokens[i]
    if (!status) { i += 1; continue }
    if (/^[RC]\d*$/.test(status)) {
      const from = tokens[i + 1]
      const to = tokens[i + 2]
      if (!from || !to) throw new GitPathAtRevError(`改名紀錄不完整(${status} 後面缺路徑)`)
      if (status.startsWith('R')) renames.set(to, from)
      i += 3
      continue
    }
    if (/^[ADMTUX]\d*$/.test(status)) { i += 2; continue }
    throw new GitPathAtRevError(`看不懂的 diff 狀態「${status.slice(0, 20)}」`)
  }
  return renames
}

/** `git log -z --format=%x01%H --name-status` 的輸出 → 每個 commit 一張改名表(新路徑 → 舊路徑),新的在前(純函式) */
export function parseRenameLog(text) {
  return String(text ?? '').split('\x01').filter((chunk) => chunk.trim()).map((chunk) => {
    const end = chunk.indexOf('\0')
    if (end < 0) throw new GitPathAtRevError(`改名歷史格式不對(commit 後面缺 NUL):${chunk.slice(0, 40)}`)
    return parseRenameStatus(chunk.slice(end + 1).replace(/^\n+/, ''))
  })
}

/**
 * @param {{ root?: string, git?: (args: string[]) => { ok: boolean, stdout: string, stderr?: string }, head?: string }} [options]
 * @returns {{ renamesFrom: (rev: string) => Map<string, string>, pathAt: (rev: string, path: string) => string | null,
 *             readAt: (rev: string, path: string) => { path: string, text: string } | null }}
 */
export function createGitPathReader({ root = process.cwd(), git = spawnGitRunner(root), head = 'HEAD' } = {}) {
  const renameCache = new Map()
  const fail = (what, r) => { throw new GitPathAtRevError(`${what}失敗:${String(r?.stderr ?? '').trim().slice(0, 200) || '(git 沒有輸出原因)'}`) }

  /** rev → head 之間的改名(新路徑 → 舊路徑);git 失敗丟錯 */
  function renamesFrom(rev) {
    if (!renameCache.has(rev)) {
      const r = git(['diff', '-M', '-l0', '-z', '--no-color', '--no-ext-diff', '--name-status', '--diff-filter=R', rev, head])
      if (!r?.ok) fail(`git diff -M ${rev} ${head}(找改名)`, r)
      renameCache.set(rev, parseRenameStatus(r.stdout))
    }
    return renameCache.get(rev)
  }

  const historyCache = new Map()
  /** rev..head 逐個 commit 的改名表(新的在前);淺 clone 丟錯 */
  function renameStepsFrom(rev) {
    if (!historyCache.has(rev)) {
      const shallow = git(['rev-parse', '--is-shallow-repository'])
      if (!shallow?.ok) fail('git rev-parse --is-shallow-repository', shallow)
      if (String(shallow.stdout ?? '').trim() !== 'false') throw new GitPathAtRevError(`淺 clone:${rev}..${head} 的歷史可能不完整,逐個 commit 追不到改名 —— 不當成沒有`)
      const r = git(['log', '-z', '--topo-order', '--diff-merges=off', '-M', '-l0', '--no-color', '--no-ext-diff', '--diff-filter=R', '--name-status', '--format=%x01%H', `${rev}..${head}`])
      if (!r?.ok) fail(`git log -M ${rev}..${head}(逐個 commit 找改名)`, r)
      historyCache.set(rev, parseRenameLog(r.stdout))
    }
    return historyCache.get(rev)
  }

  /**
   * 現在的 path 在 rev 那時候叫什麼:先比兩端(via direct),認不出再逐個 commit 往回串(via history);都沒有 = undefined。
   * via history 串到的最舊名字不一定在 rev 那棵樹裡:檔案是 rev 之後才新增、之後又搬家的,串回去是它新增時的名字 ——
   * 那種情況呼叫端要再正面證明兩個名字在 rev 都不存在才回 null(兩端比對的改名一定兩邊都在,讀不到就是錯)。
   */
  function originOf(rev, path) {
    const direct = renamesFrom(rev).get(path)
    if (direct !== undefined) return { from: direct, via: 'direct' }
    let current = path
    for (const step of renameStepsFrom(rev)) if (step.has(current)) current = step.get(current)
    return current === path ? undefined : { from: current, via: 'history' }
  }
  function renamedFrom(rev, path) {
    return originOf(rev, path)?.from
  }
  /** via history 串到的名字在 rev 讀不到:正面證明兩個名字在 rev 都不存在(= rev 之後才新增、之後才搬家)→ true;證明不了丟錯 */
  function bornAfter(rev, path, origin) {
    if (origin.via !== 'history') return false
    assertAbsent(rev, origin.from)
    assertAbsent(rev, path)
    return true
  }

  /** 正面證明「rev 是 commit、那棵樹沒有這個路徑」;證明不了就丟錯(沒觀察到 ≠ 不存在) */
  function assertAbsent(rev, path) {
    const kind = git(['cat-file', '-t', `${rev}^{commit}`])
    if (!kind?.ok || String(kind.stdout ?? '').trim() !== 'commit') fail(`git cat-file -t ${rev}^{commit}(確認 ${rev} 是 commit)`, kind)
    const listed = git(['ls-tree', '--name-only', rev, '--', path])
    if (!listed?.ok) fail(`git ls-tree ${rev} -- ${path}`, listed)
    if (String(listed.stdout ?? '').trim()) throw new GitPathAtRevError(`${rev} 的樹裡有 ${path},卻讀不出來`)
  }

  /** 現在的 path 在 rev 那時候的路徑(沒改名 = 原路徑、改名 = 舊路徑);那時候真的沒有 = null */
  function pathAt(rev, path) {
    if (git(['cat-file', '-e', `${rev}:${path}`])?.ok) return path
    const origin = originOf(rev, path)
    if (origin !== undefined) {
      const { from } = origin
      if (git(['cat-file', '-e', `${rev}:${from}`])?.ok) return from
      if (bornAfter(rev, path, origin)) return null
      throw new GitPathAtRevError(`改名表說 ${path} 在 ${rev} 叫 ${from},那棵樹卻讀不到它`)
    }
    assertAbsent(rev, path)
    return null
  }

  /** 現在的 path 在 rev 那時候的內容({ path: 那時候的路徑, text });那時候真的沒有 = null */
  function readAt(rev, path) {
    const shown = git(['show', `${rev}:${path}`])
    if (shown?.ok) return { path, text: String(shown.stdout ?? '') }
    const origin = originOf(rev, path)
    if (origin !== undefined) {
      const { from } = origin
      const old = git(['show', `${rev}:${from}`])
      if (!old?.ok && bornAfter(rev, path, origin)) return null
      if (!old?.ok) fail(`git show ${rev}:${from}(${path} 改名前的路徑)`, old)
      return { path: from, text: String(old.stdout ?? '') }
    }
    assertAbsent(rev, path)
    return null
  }

  return { renamesFrom, renamedFrom, pathAt, readAt }
}

/** 單次用:現在的 path 在 rev 那時候的路徑(null = 那時候真的沒有;git 失敗丟 GitPathAtRevError) */
export function pathAtRev(rev, path, options = {}) {
  return createGitPathReader(options).pathAt(rev, path)
}

/** 單次用:現在的 path 在 rev 那時候的內容(null = 那時候真的沒有;git 失敗丟 GitPathAtRevError) */
export function readFileAtRev(rev, path, options = {}) {
  return createGitPathReader(options).readAt(rev, path)
}
