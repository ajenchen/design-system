#!/usr/bin/env node
// @implements governance/backlog/README.md#規則 「PR 裡任何 commit 訊息提到未結的 `BL-編號`,同一個 PR 就要改到正本的那一項」
// @implements governance/backlog/README.md#規則 「這個 PR 新增或改過的未結項,`verifiedAt` 一律寫查證時 **origin/main** 的 commit」
/**
 * @gate-contract
 *   保證: 這個 PR 的 commit 提到的未結待辦編號,同一個 PR 都回寫了正本那一項;改過的未結項 verifiedAt 都在 main 上(squash 後查得到)
 *         已推 commit 訊息寫錯的編號只能由同一個 PR 後面的 commit 用勘誤行(Backlog-Id-Errata)指名放行,勘誤本身要對得上
 *   紅: --selftest 在臨時 git repo 逐一造出「提到卻沒回寫」「提到不存在的編號」「verifiedAt 寫分支 commit」三種壞法,每種都必須指名該編號並 exit 1;
 *       勘誤漏一個編號 / 指錯 commit / 指名區間外的 commit / 想放行正本真的有的編號 / 格式不合 / 沒寫理由,各自紅並指名(E1–E4 或 R2);
 *       squash 型(被勘誤的 commit 已併進勘誤行所在的那一個 commit)列了正本有的編號 → 紅(E4);
 *       --message 待提交說明對工作樹正本:只在草稿的新編號、沒回寫的未結項、沒帶勘誤 → 紅;
 *       真實對照:對 0.1.0-beta.154 的發版 commit(a40acfca^..a40acfca)跑,必須指名 BL-004;
 *       同一條分支 squash 進 main 之後再加的 commit 真的提到未結項沒回寫 → 照紅,只指名新 commit(BL-529);
 *       squash 之後的新 commit 把其中一檔改回去(三方合併結果樹仍 = base)、提到未結項沒回寫 → 照紅,只指名新 commit(規格核對必修 M1);
 *       沒合併過的分支用 CI 的合併 commit 跑 → 行為不變(提到未結項沒回寫照紅)
 *   綠: 回寫齊全、只引用已結項、沒提到任何編號的三組、勘誤短碼與編號都對、squash 型勘誤(push 到 main 時區間只有那一個 commit)、
 *       待提交說明先套草稿再驗、同一條分支 squash 進 main 之後再開的 PR(CI 合併 commit;舊 commit 的內容已在 base)只判新 commit,
 *       都必須 exit 0;判定只讀 git 物件(commit 訊息、樹與兩個版本的正本),不看時間與網路,重跑結果相同
 */
// backlog-reconcile.mjs —— 「做過的事要回寫待辦正本」的 CI 閘(governance/backlog/README.md 第 7 條)。
//
// 為什麼(2026-12-01):0.1.0-beta.154 做完行事曆週 / 日 / 議程第一批並發版,發版訊息寫了 BL-004,
// 待辦正本的 BL-004 卻還是「整包沒做」;下一個 session 照舊把它當成未做的大功能列給 user。
// user 原話:「行事曆各種檢視不是已經做完了嗎？若是的話，你他媽是否又沒有自動自主整理待辦事項？root cause是啥？又沒按照工作規範整理？」
// 既有的 scripts/generators/backlog.mjs --check 只驗欄位與單一住處,不驗「有人動過這一項卻沒回寫」;102 項只有 1 項有 verifyCmd,
// scripts/tools/verify-backlog.mjs 跑出「0/102 已解」等於沒檢查;verifiedAt 又多寫分支 commit,squash 合併後在 main 上查不到。
//
// 判定(區間 = 這個 PR 的 commit;push 到 main = 那一個 squash commit):
//   R1 commit 訊息提到 BL-###,而它在 base 是未結項(open / in-progress / blocked)→ HEAD 的那一項必須跟 base 不同(回寫了)。
//      base 已結(done / dropped)的只是引用歷史,不要求。
//   R2 commit 訊息提到的 BL-### 必須存在於 HEAD 的正本。
//   R3 這個區間新增或改過、且仍未結的項,verifiedAt 必須是 base 的祖先(在 main 上、squash 後還查得到)。
// 區間只算「這個 PR 真正新帶的 commit」(2026-12-15,BL-529):
//   錨:0.1.0-beta.164 夜裡 pkg/hotfix-164 squash 成 17543fe9 進 main 後,本機還沒推的 d02a4894 / 94e5eb09 被 release:auto 推上、開了 #198;
//   CI 的合併 commit 與 main 的 merge-base = main,區間 = 這兩個 + squash 前的 48 個舊 commit。舊 commit 提到的編號在 base(main)早已回寫,
//   head 與 base 一樣 → R1 誤紅 9 項。git cherry / patch-id 只認得一對一的 commit,認不出「多個 commit 壓成一個」;GitHub 的 PR commit 清單也含舊 commit。
//   判法 = 內容包含:由新到舊對 commit c 做 git merge-tree --write-tree <base> <c>(--stdin 分批,找到證據就停算它的祖先),判定表(isAbsorptionWitness):
//     | 併到 base 上的結果樹 | c 自己這一步(對第一個 parent)有改東西 | 從 c 與 base 的共同祖先算起有改東西 | c 自己改的每個路徑,base 的內容 = c 的 | 判定 |
//     | = base 的樹,沒衝突   | 有                                    | 有                                   | 是                                     | c 是證據:c 與它在區間裡的祖先都不算(c 的累積改動含它們)|
//     | = base 的樹,沒衝突   | 有                                    | 有                                   | 否(有一個路徑 base 不是 c 改成的樣子)  | 不當證據(2026-12-15 規格核對必修 M1:squash 後的新 commit 把某檔改回去,
//     |                      |                                       |                                      |                                        |   三方合併取 base 那一邊、結果樹仍 = base,但這一步的改動不在 base 裡)|
//     | = base 的樹,沒衝突   | 沒有(空 commit / 合併沒帶新東西)       | —                                    | —                                      | 不當證據,照判 c 的訊息 |
//     | = base 的樹,沒衝突   | 有                                    | 沒有(改了又改回,淨零)              | —                                      | 不當證據 |
//     | ≠ base 的樹 / 衝突   | —                                     | —                                    | —                                      | 不當證據(這個 PR 新帶的)|
//   不算的 commit 照樣印出短碼(不默默略過);它們的勘誤行不再驗(在它自己的 PR 驗過),新 commit 指向它們的勘誤照 E3 / E4 驗。
//   已知盲點(照實寫):squash 之後新加的 commit,若它自己這一步改的每個路徑在 main 上早就是同樣內容(例:main 另外做了一模一樣的改動、
//   或把 main 已有的內容原樣再寫一次),它仍會被當成已併進、訊息不算。「部分還原」(改回 main 沒有的樣子)不在此列 —— 那一步的路徑 base 對不上,照判。
//   與 BL-530(release:auto 不該在已合併的分支續推、續開 PR)互補:那一項防止這種 PR 出現,本段讓 R1 的範圍本身是對的。
// 已推 commit 訊息的勘誤(2026-12-08,BL-321(c);比照帳本 errata:已推的不改寫歷史,由同一個 PR 後面的 commit 補登):
//   訊息裡一行  Backlog-Id-Errata: <commit 短碼 7–40 碼> <BL-### …(空白分隔)> <理由>
//   例:        Backlog-Id-Errata: e6a0df68 <那則訊息裡的兩個合成編號,空白分隔> 測試夾具的合成編號,不是待辦編號
//   = 那個 commit 訊息裡的那幾個字樣不是待辦編號。只對「那個 commit 的那幾個編號」放行 R2,其餘照判;勘誤行本身不算提到編號。
//   勘誤也要對得上:E1 格式不合 / E2 短碼不是這個區間裡唯一的一個 commit / E3 那個 commit 的訊息沒提到該編號 / E4 正本其實有這個編號
//   (那就是真的待辦編號,不能勘誤掉)→ 紅並指名。理由必填,而且不能以 BL-### 開頭(否則最後一個編號會被當成理由)→ E1。
//   錨:e6a0df68(ledger 包)訊息寫了兩個合成編號(九九九、五百號)→ R2 紅,已推、已被三包分支包含,不改歷史。
//   squash 型(2026-12-08 規格核對必修 3-A):PR 用 squash 合進 main(release-orchestrator.mjs --squash,squash 說明 = PR 每個 commit 的說明串起來;
//   超過 SQUASH_MESSAGE_MAX_BYTES 不逐則列,那時說明裡沒有待辦編號也沒有勘誤行,這一段沒有對象),
//   push 到 main 時區間只有那一個 squash commit,被勘誤的 commit 不在區間裡。這時勘誤行所在的 commit 自己的說明(勘誤行以外)就有那幾個編號
//   = 被勘誤的那則已經併進來 → 只對「這個 commit 的這幾個編號」放行;它自己的說明沒有的編號照 E2 / E3,正本有的照 E4。
// 用法:
//   node scripts/gates/static/backlog-reconcile.mjs auto          base 用 story-layer-drift-invariant.mjs 的 resolveBase(同一條規則,不另寫一份)
//   node scripts/gates/static/backlog-reconcile.mjs <base>..<head>
//   node scripts/gates/static/backlog-reconcile.mjs --message=<檔> 還沒提交的 commit 說明(例:合回 commit)接在這個區間最後,對「工作樹」的正本跑
//                                                    整套判定(R1–R3 與勘誤),base 同 auto —— 等於「提交之後 CI 的 auto 會怎麼判」。
//                                                    合回點先套共用檔草稿、再用這條驗說明才提交(BL-321(c);scripts/gates/static/merge-point.mjs --apply --message 也呼叫它)。
//                                                    錨:0.1.0-beta.161 合回 page 的 60b8c319 說明提到 BL-316,正本還沒有(只在草稿)→ CI 第 9 輪 R2 紅
//   node scripts/gates/static/backlog-reconcile.mjs --selftest    臨時 git repo 端到端:每一種壞法都要紅、好的要綠
// exit 0 綠 / 1 紅 / 2 儀器失效(沒比到不是通過)。

import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const ITEMS_PATH = 'governance/backlog/items.json'
const OPEN = new Set(['open', 'in-progress', 'blocked'])
const ID_RE = /\bBL-\d{3,}\b/g
export const ERRATA_KEY = 'Backlog-Id-Errata'
const ERRATA_LINE_RE = new RegExp(`^${ERRATA_KEY}:(.*)$`, 'gm')
const ERRATA_BODY_RE = /^[ \t]*([0-9a-f]{7,40})[ \t]+((?:BL-\d{3,}[ \t]+)+)((?!BL-\d{3,}\b)\S.*)$/

/** 訊息裡的勘誤行與拿掉勘誤行之後的文字(勘誤行本身不算提到編號)。純函式。 */
export function parseErrata(message) {
  const errata = []
  for (const m of message.matchAll(ERRATA_LINE_RE)) {
    const body = ERRATA_BODY_RE.exec(m[1].replace(/\s+$/, ''))
    errata.push(body ? { line: m[0].trim(), sha: body[1], ids: body[2].trim().split(/[ \t]+/), reason: body[3] } : { line: m[0].trim(), malformed: true })
  }
  return { errata, text: message.replace(ERRATA_LINE_RE, '') }
}

class InstrumentError extends Error {}

function git(repo, args) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  return { ok: r.status === 0, out: r.stdout || '', err: r.stderr || '' }
}

function itemsAt(repo, rev) {
  const r = git(repo, ['show', `${rev}:${ITEMS_PATH}`])
  if (!r.ok) return null
  try { return new Map(JSON.parse(r.out).items.map((i) => [i.id, i])) } catch (e) {
    throw new InstrumentError(`${rev}:${ITEMS_PATH} 不是合法 JSON:${e.message}`)
  }
}

/**
 * 判定表(BL-529,見檔頭「區間只算這個 PR 真正新帶的 commit」):這個 commit 能不能當「內容已在 base」的證據。純函式。
 * merged = git merge-tree --write-tree <base> <c> 的結果 { tree, conflicted };tree / parentTree / mergeBaseTree = c、c 的第一個 parent、
 * c 與 base 的共同祖先的樹(結果不等於 base 時呼叫端可以不算後兩個,給 null);ownPathsNotInBase = c 對第一個 parent 改到的路徑裡,
 * base 的內容跟 c 不同的那些(同樣只在結果等於 base 時算,否則給 null)。
 */
export function isAbsorptionWitness({ merged, baseTree, tree, parentTree, mergeBaseTree, ownPathsNotInBase }) {
  if (!merged || merged.conflicted || merged.tree !== baseTree) return false
  if (tree === parentTree) return false
  if (tree === mergeBaseTree) return false
  // c 自己這一步(對第一個 parent)改到的路徑裡,base 的內容不是 c 改成的樣子的那些;沒算(不是陣列)一律不當證據
  if (!Array.isArray(ownPathsNotInBase) || ownPathsNotInBase.length) return false
  return true
}

/** 純函式:區間裡不算這個 PR 的 commit = 每個證據 commit 與它在區間裡的祖先。commits 新到舊,每個 { sha, parents };isWitness(commit) 由呼叫端注入。 */
export function absorbedCommits({ commits, isWitness }) {
  const inRange = new Map(commits.map((c) => [c.sha, c]))
  const excluded = new Set()
  for (const c of commits) {
    if (excluded.has(c.sha) || !isWitness(c)) continue
    const stack = [c.sha]
    while (stack.length) {
      const sha = stack.pop()
      if (excluded.has(sha) || !inRange.has(sha)) continue
      excluded.add(sha)
      stack.push(...(inRange.get(sha).parents || []))
    }
  }
  return excluded
}

/**
 * 純判定:給 base / head 的正本與區間內每個 commit 的(短碼, 訊息),回傳錯誤清單。isAncestorOfBase 由呼叫端注入(測得到接線)。
 * excluded = 內容已在 base 的 commit(absorbedCommits;BL-529):不算它們提到的編號、不驗它們自己的勘誤行;新 commit 指向它們的勘誤照驗。
 */
export function reconcile({ baseItems, headItems, commits, isAncestorOfBase, excluded = new Set() }) {
  const errors = []
  const mentioned = new Map()
  const mentionsBy = new Map()
  const allErrata = []
  for (const { sha, message } of commits) {
    const { errata, text } = parseErrata(message)
    const ids = new Set(text.match(ID_RE) || [])
    mentionsBy.set(sha, ids)
    if (excluded.has(sha)) continue
    for (const e of errata) allErrata.push({ ...e, from: sha })
    for (const id of ids) {
      if (!mentioned.has(id)) mentioned.set(id, [])
      mentioned.get(id).push(sha)
    }
  }
  // 勘誤:先驗對得上,對得上的才放行(那個 commit 的那幾個編號)
  const excused = new Set()
  for (const e of allErrata) {
    const from = e.from.slice(0, 8)
    if (e.malformed) { errors.push(`E1 commit ${from} 的勘誤行「${e.line}」格式不合 —— 要寫 ${ERRATA_KEY}: <commit 短碼> <BL-### …> <理由>(理由必填,不能以 BL-### 開頭)`); continue }
    const targets = commits.filter((c) => c.sha.startsWith(e.sha))
    if (targets.length > 1) { errors.push(`E2 commit ${from} 的勘誤指名 ${e.sha},對到不只一個 commit(短碼寫長一點)—— 勘誤只能更正同一個 PR 裡的 commit`); continue }
    // squash 型:被勘誤的 commit 不在區間,但勘誤行所在的 commit 自己的說明有那幾個編號 = 已併進來,放行的對象改成這個 commit
    const squashed = targets.length === 0
    if (squashed && !e.ids.some((id) => mentionsBy.get(e.from)?.has(id))) {
      errors.push(`E2 commit ${from} 的勘誤指名 ${e.sha},不是這個區間裡的 commit,${from} 自己的說明也沒有 ${e.ids.join(' ')}(squash 併進來的才算)—— 勘誤只能更正同一個 PR 裡的 commit`)
      continue
    }
    const target = squashed ? e.from : targets[0].sha
    for (const id of e.ids) {
      if (!mentionsBy.get(target)?.has(id)) {
        errors.push(squashed
          ? `E3 commit ${from} 的勘誤說 ${e.sha} 提到的 ${id} 不是待辦編號,${e.sha} 不在區間、${from} 自己的說明也沒有 ${id}(squash 型只放行併進來的編號)—— 指錯 commit 或編號`
          : `E3 commit ${from} 的勘誤說 ${target.slice(0, 8)} 提到的 ${id} 不是待辦編號,但 ${target.slice(0, 8)} 的訊息沒有 ${id} —— 指錯 commit 或編號`)
        continue
      }
      if (headItems.has(id)) { errors.push(`E4 commit ${from} 的勘誤說 ${id} 不是待辦編號,但正本有 ${id} —— 真的待辦編號不能勘誤掉,照 R1 回寫`); continue }
      excused.add(`${target}\0${id}`)
    }
  }
  for (const [id, shas] of mentioned) {
    const head = headItems.get(id)
    if (!head) {
      const open = shas.filter((sha) => !excused.has(`${sha}\0${id}`))
      if (open.length) errors.push(`R2 ${id}:commit ${open.map((s) => s.slice(0, 8)).join(', ')} 提到它,但待辦正本裡沒有這個編號(已推的訊息寫錯 → 同一個 PR 後面的 commit 加一行 ${ERRATA_KEY}: <短碼> ${id} <理由>)`)
      continue
    }
    const where = shas.map((s) => s.slice(0, 8)).join(', ')
    const base = baseItems ? baseItems.get(id) : undefined
    if (base && OPEN.has(base.status) && JSON.stringify(base) === JSON.stringify(head)) {
      errors.push(`R1 ${id}:commit ${where} 提到它(動過這一項的工作),但這個 PR 沒有回寫待辦正本的 ${id}(狀態 / 剩下什麼 / 證據 / verifiedAt 至少要更新一項)`)
    }
  }
  for (const [id, head] of headItems) {
    if (!OPEN.has(head.status)) continue
    const base = baseItems ? baseItems.get(id) : undefined
    if (base && JSON.stringify(base) === JSON.stringify(head)) continue
    if (!head.verifiedAt || !isAncestorOfBase(head.verifiedAt)) {
      errors.push(`R3 ${id}:這個 PR 新增或改過它,verifiedAt「${head.verifiedAt}」不在 base(main)上 —— squash 合併後查不到;改寫成查證時 origin/main 的 commit`)
    }
  }
  return { errors, mentioned: [...mentioned.keys()].sort() }
}

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

/**
 * 接線(BL-529):區間裡內容已在 base 的 commit。git merge-tree --write-tree --stdin 由新到舊分批算(每批大小加倍:1、2、4…),
 * 找到證據就連它的祖先一起排除、不必再算 —— squash 後再開的 PR 通常前三個就找到證據(#198:50 個 commit 只算 3 個;
 * 一次全算要 13.8 秒,舊 commit 與 main 的差很大);沒合併過的分支 N 個 commit 只開 log2(N) 次程序。
 * 只有結果等於 base 的才多查 parent 與共同祖先的樹,以及 c 自己改到的路徑在 base 上是不是同樣內容(規格核對必修 M1)。
 */
function absorbedInRange(repo, base, commits) {
  if (!commits.length) return new Set()
  const rev = (r) => {
    const x = git(repo, ['rev-parse', '--verify', `${r}^{tree}`])
    if (!x.ok) throw new InstrumentError(`讀不到 ${r} 的樹:${x.err.trim().slice(0, 160)}`)
    return x.out.trim()
  }
  const baseTree = rev(base)
  const names = (a, b) => {
    const x = git(repo, ['diff-tree', '-r', '-z', '--name-only', '--no-renames', a, b])
    if (!x.ok) throw new InstrumentError(`git diff-tree ${a} ${b} 失敗:${x.err.trim().slice(0, 160)}`)
    return x.out.split('\0').filter(Boolean)
  }
  const index = new Map(commits.map((c, i) => [c.sha, i]))
  const treeOf = new Map(commits.map((c) => [c.sha, c.tree]))
  const mergedBy = new Map()
  let batch = 1
  const mergeFrom = (start) => {
    const chunk = commits.slice(start, start + batch).filter((c) => !mergedBy.has(c.sha))
    batch *= 2
    const r = spawnSync('git', ['merge-tree', '--write-tree', '--no-messages', '--stdin'], {
      cwd: repo, input: chunk.map((c) => `${base} ${c.sha}\n`).join(''), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
    })
    if (r.status !== 0) throw new InstrumentError(`git merge-tree --write-tree --stdin 失敗(要 git 2.40 以上):${(r.stderr || '').trim().slice(0, 160)}`)
    // 每一組輸出 = 狀態(1 乾淨 / 0 衝突)\0 樹 \0 [衝突檔 \0 …] \0
    const groups = r.stdout.split('\0\0').filter(Boolean)
    if (groups.length !== chunk.length) throw new InstrumentError(`git merge-tree --stdin 回 ${groups.length} 組,送了 ${chunk.length} 組`)
    chunk.forEach((c, i) => {
      const [status, tree] = groups[i].split('\0')
      if (!/^[01]$/.test(status) || !/^[0-9a-f]{40,64}$/.test(tree || '')) throw new InstrumentError(`git merge-tree --stdin 第 ${i + 1} 組讀不懂:${groups[i].slice(0, 80)}`)
      mergedBy.set(c.sha, { tree, conflicted: status !== '1' })
    })
  }
  return absorbedCommits({
    commits,
    isWitness: (c) => {
      if (!mergedBy.has(c.sha)) mergeFrom(index.get(c.sha))
      const merged = mergedBy.get(c.sha)
      const candidate = !merged.conflicted && merged.tree === baseTree
      let parentTree = null
      let mergeBaseTree = null
      let ownPathsNotInBase = null
      if (candidate) {
        const parent = c.parents[0]
        parentTree = parent ? (treeOf.get(parent) ?? rev(parent)) : EMPTY_TREE
        const mb = git(repo, ['merge-base', base, c.sha])
        mergeBaseTree = mb.ok && mb.out.trim() ? rev(mb.out.trim()) : EMPTY_TREE
        const own = parentTree === c.tree ? [] : names(parentTree, c.tree)
        const differ = new Set(own.length ? names(c.tree, baseTree) : [])
        ownPathsNotInBase = own.filter((p) => differ.has(p))
      }
      return isAbsorptionWitness({ merged, baseTree, tree: c.tree, parentTree, mergeBaseTree, ownPathsNotInBase })
    },
  })
}

const short = (sha) => sha.slice(0, 8)
const excludedNote = (excluded) => (excluded.size
  ? `;另 ${excluded.size} 個 commit 內容已在 base(squash 進 main 的舊 commit),不算這個 PR 的:${[...excluded].map(short).join(' ')}`
  : '')

async function resolveRange(repo, spec, env) {
  if (spec !== 'auto') {
    const [base, head] = spec.split('..')
    if (!base || spec.includes('...')) throw new InstrumentError(`要給 auto 或 <base>..<head>,收到「${spec}」`)
    const mb = git(repo, ['merge-base', head || 'HEAD', base])
    if (!mb.ok) throw new InstrumentError(`${spec} 找不到共同祖先`)
    return { mergeBase: mb.out.trim(), head: head || 'HEAD', label: spec }
  }
  let resolveBase
  try { ({ resolveBase } = await import('./story-layer-drift-invariant.mjs')) } catch (e) {
    throw new InstrumentError(`載入 story-layer-drift-invariant.mjs 的 resolveBase 失敗(要先裝 node_modules):${String(e.message).split('\n')[0]}`)
  }
  let found
  try { found = resolveBase(repo, [], env) } catch (e) { throw new InstrumentError(`找不到 base:${e.message}`) }
  return { mergeBase: found.mergeBase, head: 'HEAD', label: `auto:${found.ref} 與 HEAD 的 merge-base ${found.mergeBase.slice(0, 8)}..HEAD` }
}

export async function run({ repo = ROOT, spec = 'auto', env = process.env, out = console.log, err = console.error } = {}) {
  try {
    const { mergeBase, head, label } = await resolveRange(repo, spec, env)
    const commits = rangeCommitsOf(repo, mergeBase, head)
    const headItems = itemsAt(repo, head)
    if (!headItems) throw new InstrumentError(`${head} 沒有 ${ITEMS_PATH}`)
    const baseItems = itemsAt(repo, mergeBase)
    const isAncestorOfBase = (sha) => /^[0-9a-f]{7,40}$/.test(sha) && git(repo, ['merge-base', '--is-ancestor', sha, mergeBase]).ok
    const excluded = absorbedInRange(repo, mergeBase, commits)
    const { errors, mentioned } = reconcile({ baseItems, headItems, commits, isAncestorOfBase, excluded })
    out(`=== 待辦回寫檢查(${label};${commits.length - excluded.size} 個 commit,提到 ${mentioned.length} 個編號${excludedNote(excluded)})===`)
    if (errors.length) { for (const e of errors) err(`  ✗ ${e}`); err(`待辦回寫檢查 FAIL:${errors.length} 項(規則 governance/backlog/README.md 第 7 條)`); return 1 }
    out('待辦回寫檢查 PASS')
    return 0
  } catch (e) {
    if (e instanceof InstrumentError) { err(`待辦回寫檢查 儀器失效:${e.message}`); return 2 }
    throw e
  }
}

/**
 * 還沒提交的 commit 說明接在區間最後、對「工作樹」正本跑整套判定(BL-321(c))= 提交之後 CI auto 會怎麼判。
 * headItems = 工作樹的正本(合回點已套草稿、還沒提交);baseItems = base 的正本;rangeCommits = 區間裡已提交的 commit。回傳錯誤清單(空 = 可以提交)。
 */
export function pendingMessageErrors({ baseItems, headItems, message, rangeCommits = [], isAncestorOfBase, excluded = new Set() }) {
  return reconcile({ baseItems, headItems, commits: [...rangeCommits, { sha: '(待提交)', message }], isAncestorOfBase, excluded }).errors
}

function rangeCommitsOf(repo, mergeBase, head) {
  const log = git(repo, ['log', '--format=%H%x00%T%x00%P%x00%B%x1e', `${mergeBase}..${head}`])
  if (!log.ok) throw new InstrumentError(`git log ${mergeBase}..${head} 失敗:${log.err.trim().slice(0, 160)}`)
  return log.out.split('\x1e').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [sha, tree, parents, ...rest] = s.split('\x00')
    return { sha, tree, parents: parents ? parents.split(' ') : [], message: rest.join('\x00') }
  })
}

/** 待提交說明的整套判定,headItems 由呼叫端給(工作樹的正本,或 merge-point 套完草稿、還沒寫檔的那一份)。InstrumentError 照丟。 */
export async function checkPendingMessage({ repo = ROOT, spec = 'auto', env = process.env, message, headItems }) {
  const { mergeBase, head, label } = await resolveRange(repo, spec, env)
  const rangeCommits = rangeCommitsOf(repo, mergeBase, head)
  const isAncestorOfBase = (sha) => /^[0-9a-f]{7,40}$/.test(sha) && git(repo, ['merge-base', '--is-ancestor', sha, mergeBase]).ok
  const excluded = absorbedInRange(repo, mergeBase, rangeCommits)
  const errors = pendingMessageErrors({ baseItems: itemsAt(repo, mergeBase), headItems, message, rangeCommits, isAncestorOfBase, excluded })
  return { errors, label: label + excludedNote(excluded), commitCount: rangeCommits.length - excluded.size + 1 }
}

export async function runMessage({ repo = ROOT, spec = 'auto', message, env = process.env, out = console.log, err = console.error } = {}) {
  try {
    if (typeof message !== 'string' || !message.trim()) throw new InstrumentError('--message 的檔是空的')
    let headItems
    try { headItems = new Map(JSON.parse(readFileSync(join(repo, ITEMS_PATH), 'utf8')).items.map((i) => [i.id, i])) } catch (e) {
      throw new InstrumentError(`讀不到工作樹的 ${ITEMS_PATH}:${e.message}`)
    }
    const { errors, label, commitCount } = await checkPendingMessage({ repo, spec, env, message, headItems })
    out(`=== 待提交說明的待辦檢查(${label} + 待提交的這一則;工作樹正本;${commitCount} 個 commit)===`)
    if (errors.length) { for (const e of errors) err(`  ✗ ${e}`); err(`待提交說明 FAIL:${errors.length} 項 —— 先套共用檔草稿(node scripts/gates/static/merge-point.mjs --apply)或改說明,再提交`); return 1 }
    out('待提交說明 PASS')
    return 0
  } catch (e) {
    if (e instanceof InstrumentError) { err(`待提交說明 儀器失效:${e.message}`); return 2 }
    throw e
  }
}

// ── 對照組:臨時 git repo 端到端(接線也測:git log、讀兩個版本的正本、祖先判定)────────────────
async function selftest() {
  const item = (id, extra = {}) => ({ id, oldIds: [], title: `t ${id}`, kind: 'engineering', rootCause: `rc-${id}`, status: 'open', valueGate: 'recordOnly', suggestion: 's', evidence: ['e'], ...extra })
  const cases = []
  // needles:紅的時候輸出必須指名的字;absent:不准出現的字(兩面都驗,不只看結束碼)
  const make = (name, steps, expect, { needles = [], absent = [] } = {}) => cases.push({ name, steps, expect, needles, absent })
  // 每個 case:main 上一個 commit(正本有 BL-001 open、BL-002 done),再在分支上做 steps,最後跑 base..HEAD。
  make('提到未結項卻沒回寫 → 紅(R1)', (c) => { c.commit('修好表格 BL-001', { 'x.txt': '1' }) }, 1)
  make('提到未結項且回寫(verifiedAt = main)→ 綠', (c) => { c.commit('修好 BL-001', { items: [item('BL-001', { status: 'done', doneRef: '0.0.1', verifiedAt: c.base }), item('BL-002', { status: 'done', doneRef: '0.0.1' })] }) }, 0)
  make('提到已結項(只是引用歷史)→ 綠', (c) => { c.commit('依 BL-002 的做法', { 'x.txt': '2' }) }, 0)
  // 不存在的編號用組字串拼出來:原文寫死會被 backlog.mjs 的單一住處防線當成「程式指向不存在的待辦」
  make('提到不存在的編號 → 紅(R2)', (c) => { c.commit(`BL-${'777'} 新東西`, { 'x.txt': '3' }) }, 1)
  make('改過的未結項 verifiedAt 是分支 commit → 紅(R3)', (c) => {
    const s = c.commit('先改程式', { 'x.txt': '4' })
    c.commit('BL-001 回寫', { items: [item('BL-001', { verifiedAt: s }), item('BL-002', { status: 'done', doneRef: '0.0.1' })] })
  }, 1)
  make('沒提到任何編號、正本沒動 → 綠', (c) => { c.commit('一般修改', { 'x.txt': '5' }) }, 0)
  // --message(BL-321(c)):還沒提交的說明對工作樹正本。新編號只在草稿 = 60b8c319 那一型(說明提到 BL-316、正本還沒有)
  const draftOnly = `BL-${'003'}`
  const withMessage = (name, steps, message, expect) => cases.push({ name, steps, message: () => message, expect, needles: [], absent: [] })
  withMessage('待提交說明提到只在草稿的新編號(工作樹正本還沒有)→ 紅(R2)', () => {}, `合回 page 包(${draftOnly})`, 1)
  withMessage('先套草稿(工作樹正本有了)再驗同一則說明 → 綠', (c) => { c.stage({ items: [item('BL-001', { verifiedAt: '0000000' }), item('BL-002', { status: 'done', doneRef: '0.0.1' }), item(draftOnly, { verifiedAt: c.base })] }) }, `合回 page 包(${draftOnly})`, 0)
  withMessage('待提交說明提到未結項、工作樹沒回寫 → 紅(R1)', () => {}, '合回 BL-001', 1)
  withMessage('待提交說明提到未結項、工作樹已回寫 → 綠', (c) => { c.stage({ items: [item('BL-001', { status: 'in-progress', verifiedAt: c.base }), item('BL-002', { status: 'done', doneRef: '0.0.1' })] }) }, '合回 BL-001', 0)
  // 已推 commit 訊息的勘誤(BL-321(c);錨 e6a0df68:測試夾具的兩個合成編號寫進訊息 → R2 紅;這裡的編號也用組字串,理由同上,已推不改歷史)
  const [fake1, fake2] = [`BL-${'999'}`, `BL-${'500'}`]
  const fixtureMessage = `測試夾具的合成待辦編號改用組字串(寫死的 ${fake1} / ${fake2})`
  const fixture = (c) => c.commit(fixtureMessage, { 'x.txt': 'f' })
  const errata = (sha, ids, reason = '測試夾具的合成編號,不是待辦編號') => `合回\n\n${ERRATA_KEY}: ${sha} ${ids.join(' ')} ${reason}\n`
  make('訊息寫了合成編號、沒有勘誤 → 紅(R2 兩個都指名)', (c) => { fixture(c) }, 1, { needles: [`R2 ${fake1}`, `R2 ${fake2}`] })
  make('同一個 PR 後面的 commit 勘誤(短碼 + 兩個編號都對)→ 綠', (c) => { const f = fixture(c); c.commit(errata(f.slice(0, 8), [fake1, fake2]), { 'y.txt': '1' }) }, 0)
  make('勘誤漏一個編號 → 紅(只指名漏的那個)', (c) => { const f = fixture(c); c.commit(errata(f.slice(0, 8), [fake1]), { 'y.txt': '1' }) }, 1, { needles: [`R2 ${fake2}`], absent: [`R2 ${fake1}`] })
  make('勘誤指錯 commit(那個 commit 沒提到)→ 紅(E3,兩個編號仍 R2)', (c) => { const other = c.commit('一般修改', { 'z.txt': '1' }); fixture(c); c.commit(errata(other.slice(0, 8), [fake1, fake2]), { 'y.txt': '1' }) }, 1, { needles: ['E3 ', `R2 ${fake1}`, `R2 ${fake2}`] })
  make('勘誤指名不在這個 PR 的 commit → 紅(E2)', (c) => { fixture(c); c.commit(errata(c.base.slice(0, 8), [fake1, fake2]), { 'y.txt': '1' }) }, 1, { needles: ['E2 '] })
  make('勘誤想放行正本真的有的編號 → 紅(E4)', (c) => { const f = c.commit('依 BL-002 的做法', { 'x.txt': 'g' }); c.commit(errata(f.slice(0, 8), ['BL-002']), { 'y.txt': '1' }) }, 1, { needles: ['E4 commit', '但正本有 BL-002'] })
  make('勘誤行格式不合 → 紅(E1)', (c) => { const f = fixture(c); c.commit(`合回\n\n${ERRATA_KEY}: ${f.slice(0, 8)} 沒有編號`, { 'y.txt': '1' }) }, 1, { needles: ['E1 '] })
  make('勘誤列了編號卻沒寫理由 → 紅(E1 理由必填,不把最後一個編號當理由)', (c) => { const f = fixture(c); c.commit(`合回\n\n${ERRATA_KEY}: ${f.slice(0, 8)} ${fake1} ${fake2}`, { 'y.txt': '1' }) }, 1, { needles: ['E1 ', '理由必填', `R2 ${fake1}`, `R2 ${fake2}`] })
  // squash 型(必修 3-A):PR squash 合進 main 後,push 的區間只有那一個 commit;說明照 GitHub COMMIT_MESSAGES 的串法(「* 」+ 每個 commit 的說明)
  const squash = (...messages) => messages.map((m) => `* ${m}`).join('\n\n')
  make('squash 型:被勘誤的 commit 不在區間、已併進勘誤行所在的 commit → 綠', (c) => { const f = c.outside(fixtureMessage); c.commit(squash(fixtureMessage, errata(f.slice(0, 8), [fake1, fake2])), { 'x.txt': 'f', 'y.txt': '1' }) }, 0)
  make('squash 型但勘誤列了正本有的編號 → 紅(E4)', (c) => { const f = c.outside('依 BL-002 的做法'); c.commit(squash('依 BL-002 的做法', errata(f.slice(0, 8), ['BL-002'])), { 'x.txt': 'g', 'y.txt': '1' }) }, 1, { needles: ['E4 commit', '但正本有 BL-002'] })
  make('squash 型但勘誤列了併進來的說明裡沒有的編號 → 紅(E3,只指名那一個)', (c) => { const f = c.outside(`夾具 ${fake1}`); c.commit(squash(`夾具 ${fake1}`, errata(f.slice(0, 8), [fake1, fake2])), { 'y.txt': '1' }) }, 1, { needles: ['E3 ', fake2], absent: [`R2 ${fake1}`] })
  cases.push({ name: '--message:待提交的合回說明帶勘誤 → 綠(提交後 CI auto 同判)', steps: (c) => { c.shaHolder = fixture(c) }, message: (c) => errata(c.shaHolder.slice(0, 8), [fake1, fake2]), expect: 0, needles: [], absent: [] })
  cases.push({ name: '--message:待提交的合回說明沒帶勘誤 → 紅(區間裡的 R2 照報)', steps: (c) => { fixture(c) }, message: () => '合回', expect: 1, needles: [`R2 ${fake1}`], absent: [] })
  // BL-529:同一條分支 squash 進 main 後再加 commit、開新 PR;CI 簽出的是合併 commit(parent = main、分支),與 main 的 merge-base = main,
  // 區間 = squash 前的舊 commit + 新 commit + 合併 commit。舊 commit 的內容(含回寫)已在 main → 不算;只判新的。
  const written = (c, status = 'in-progress') => ({ items: [item('BL-001', { status, verifiedAt: c.base }), item('BL-002', { status: 'done', doneRef: '0.0.1' })] })
  make('squash 進 main 後再加一個 commit 開新 PR(CI 合併 commit)→ 舊 commit 不算、新 commit 沒提到編號 → 綠', (c) => {
    c.commit('修好 BL-001(第一刀)', { 'x.txt': 'a1' })
    c.commit('BL-001 回寫', written(c))
    c.commit('BL-001 第二刀:同一行改回去再改', { 'x.txt': 'a2' })
    const s = c.squash()
    c.commit('一般修改', { 'n.txt': '1' })
    c.spec = `${s}..${c.ciMerge()}`
  }, 0)
  make('squash 進 main 後的新 commit 提到未結項沒回寫 → 紅(R1 只指名新 commit,不指名已併進的舊 commit)', (c) => {
    const old = c.commit('修好 BL-001', written(c))
    const s = c.squash()
    const neu = c.commit('BL-001 再補一刀', { 'n.txt': '2' })
    c.spec = `${s}..${c.ciMerge()}`
    c.needles = [`R1 BL-001:commit ${neu.slice(0, 8)} 提到它`]
    c.absent = [old.slice(0, 8)]
  }, 1)
  make('squash 進 main 後的空 commit(--allow-empty)提到未結項 → 照判(不當已併進的證據)→ 紅(R1)', (c) => {
    c.commit('修好 BL-001', written(c))
    const s = c.squash()
    const neu = c.commit('BL-001 記一筆', {})
    c.spec = `${s}..${c.ciMerge()}`
    c.needles = [`R1 BL-001:commit ${neu.slice(0, 8)}`]
  }, 1)
  make('沒合併過的分支 + CI 合併 commit(main 另有前進)→ 行為不變:提到未結項沒回寫 → 紅(R1)', (c) => {
    c.commit('修好表格 BL-001', { 'x.txt': 'b1' })
    const m = c.onMain('main 另一個修改', { 'm.txt': '1' })
    c.spec = `${m}..${c.ciMerge()}`
  }, 1, { needles: ['R1 BL-001'] })
  // 規格核對必修 M1(2026-12-15):分支改 x 與 a、squash 進 main,再加一個 commit 把 a 改回去、提到未結項沒回寫。
  // 三方合併 a 取 main 那一邊、結果樹 = main,但這一步改的 a 不在 main 裡 → 不當證據,照判 → 紅(只指名新 commit)。
  make('squash 進 main 後的新 commit 把其中一檔改回去(部分還原)、提到未結項沒回寫 → 紅(R1;結果樹 = base 不夠,自己改的路徑要在 base)', (c) => {
    const old = c.commit('改 x 與 a', { 'x.txt': 'p1', 'a.txt': 'p1' })
    const s = c.squash()
    const neu = c.commit('BL-001 把 a 改回去', { 'a.txt': '0' })
    c.spec = `${s}..${c.ciMerge()}`
    c.needles = [`R1 BL-001:commit ${neu.slice(0, 8)} 提到它`]
    c.absent = [old.slice(0, 8)]
  }, 1)
  make('沒合併過的分支改了又改回(淨零)、訊息提到未結項 → 照判 → 紅(R1;淨零不當已併進的證據)', (c) => {
    c.commit('BL-001 試一刀', { 'x.txt': 'c1' })
    c.commit('撤回 BL-001 那一刀', { 'x.txt': '0' })
  }, 1, { needles: ['R1 BL-001'] })
  let bad = 0
  for (const t of cases) {
    const dir = mkdtempSync(join(tmpdir(), 'backlog-reconcile-'))
    if (!dir) throw new Error('mktemp 失敗')
    const g = (...a) => { const r = git(dir, a); if (!r.ok) throw new Error(`git ${a.join(' ')}:${r.err}`); return r.out.trim() }
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't')
    const write = (files) => {
      for (const [p, v] of Object.entries(files)) {
        const path = p === 'items' ? join(dir, ITEMS_PATH) : join(dir, p)
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, p === 'items' ? JSON.stringify({ items: v }, null, 2) : v)
      }
      g('add', '-A')
    }
    write({ items: [item('BL-001', { verifiedAt: '0000000' }), item('BL-002', { status: 'done', doneRef: '0.0.1' })], 'x.txt': '0', 'a.txt': '0' })
    g('commit', '-q', '-m', 'main 起點')
    const base = g('rev-parse', 'HEAD')
    g('switch', '-q', '-c', 'work')
    const c = {
      base, stage: write, commit: (msg, files) => { write(files); g('commit', '-q', '--allow-empty', '-m', msg); return g('rev-parse', 'HEAD') },
      // 區間外的 commit(= PR 分支上、squash 之後不在 main 區間裡的那一則):commit-tree 造一個不在 HEAD 歷史上的 commit
      outside: (msg) => g('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', msg),
      // BL-529:把分支目前的內容 squash 成 main 上的一個 commit(= release-orchestrator --squash 的結果)
      squash: () => { const s = g('commit-tree', 'HEAD^{tree}', '-p', g('rev-parse', 'main'), '-m', '分支 squash 進 main'); g('update-ref', 'refs/heads/main', s); return s },
      // main 上另一個 commit(分支沒有)
      onMain: (msg, files) => { g('switch', '-q', 'main'); write(files); g('commit', '-q', '-m', msg); const s = g('rev-parse', 'HEAD'); g('switch', '-q', 'work'); return s },
      // CI(pull_request)簽出的合併 commit:parent = main、分支
      ciMerge: () => { const main = g('rev-parse', 'main'); const tree = g('merge-tree', '--write-tree', main, 'HEAD').split('\n')[0]; return g('commit-tree', tree, '-p', main, '-p', 'HEAD', '-m', `Merge HEAD into ${main.slice(0, 8)}`) },
    }
    t.steps(c)
    const said = []
    const spec = c.spec || `${base}..HEAD`
    const code = t.message
      ? await runMessage({ repo: dir, spec, message: t.message(c), env: {}, out: () => {}, err: (m) => said.push(m) })
      : await run({ repo: dir, spec, env: {}, out: () => {}, err: (m) => said.push(m) })
    const text = said.join('\n')
    const needles = [...t.needles, ...(c.needles || [])]
    const absent = [...t.absent, ...(c.absent || [])]
    const ok = code === t.expect && needles.every((n) => text.includes(n)) && !absent.some((n) => text.includes(n))
    if (!ok) bad++
    console.log(`${ok ? '✓' : '✗'} ${t.name}(預期 ${t.expect},得到 ${code})${ok ? '' : `\n    ${text.replace(/\n/g, '\n    ')}`}`)
  }
  console.log(bad ? `selftest FAIL:${bad} 組不如預期` : `selftest PASS:${cases.length} 組`)
  return bad ? 1 : 0
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const arg = process.argv[2]
  let code
  if (arg === '--selftest') code = await selftest()
  else if (arg?.startsWith('--message=')) {
    const file = arg.slice('--message='.length)
    let message
    try { message = readFileSync(resolve(file), 'utf8') } catch (e) { console.error(`待提交說明 儀器失效:讀不到 ${file}:${e.message}`); process.exit(2) }
    code = await runMessage({ message, spec: process.argv[3] || 'auto' })
  } else code = await run({ spec: arg || 'auto' })
  process.exit(code)
}
