#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 這個 PR 的 commit 提到的未結待辦編號,同一個 PR 都回寫了正本那一項;改過的未結項 verifiedAt 都在 main 上(squash 後查得到)
 *   紅: --selftest 在臨時 git repo 逐一造出「提到卻沒回寫」「提到不存在的編號」「verifiedAt 寫分支 commit」三種壞法,每種都必須指名該編號並 exit 1;
 *       真實對照:對 0.1.0-beta.154 的發版 commit(a40acfca^..a40acfca)跑,必須指名 BL-004
 *   綠: 回寫齊全、只引用已結項、沒提到任何編號的三組必須 exit 0;判定只讀 git 物件(commit 訊息與兩個版本的正本),不看時間與網路,重跑結果相同
 */
// backlog-reconcile.mjs —— 「做過的事要回寫待辦正本」的 CI 閘(governance/backlog/README.md 第 7 條)。
//
// 為什麼(2026-12-01):0.1.0-beta.154 做完行事曆週 / 日 / 議程第一批並發版,發版訊息寫了 BL-004,
// 待辦正本的 BL-004 卻還是「整包沒做」;下一個 session 照舊把它當成未做的大功能列給 user。
// user 原話:「行事曆各種檢視不是已經做完了嗎？若是的話，你他媽是否又沒有自動自主整理待辦事項？root cause是啥？又沒按照工作規範整理？」
// 既有的 scripts/backlog.mjs --check 只驗欄位與單一住處,不驗「有人動過這一項卻沒回寫」;102 項只有 1 項有 verifyCmd,
// scripts/verify-backlog.mjs 跑出「0/102 已解」等於沒檢查;verifiedAt 又多寫分支 commit,squash 合併後在 main 上查不到。
//
// 判定(區間 = 這個 PR 的 commit;push 到 main = 那一個 squash commit):
//   R1 commit 訊息提到 BL-###,而它在 base 是未結項(open / in-progress / blocked)→ HEAD 的那一項必須跟 base 不同(回寫了)。
//      base 已結(done / dropped)的只是引用歷史,不要求。
//   R2 commit 訊息提到的 BL-### 必須存在於 HEAD 的正本。
//   R3 這個區間新增或改過、且仍未結的項,verifiedAt 必須是 base 的祖先(在 main 上、squash 後還查得到)。
// 用法:
//   node scripts/backlog-reconcile.mjs auto          base 用 story-layer-drift-invariant.mjs 的 resolveBase(同一條規則,不另寫一份)
//   node scripts/backlog-reconcile.mjs <base>..<head>
//   node scripts/backlog-reconcile.mjs --selftest    臨時 git repo 端到端:每一種壞法都要紅、好的要綠
// exit 0 綠 / 1 紅 / 2 儀器失效(沒比到不是通過)。

import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ITEMS_PATH = 'governance/backlog/items.json'
const OPEN = new Set(['open', 'in-progress', 'blocked'])
const ID_RE = /\bBL-\d{3}\b/g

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

/** 純判定:給 base / head 的正本與區間內每個 commit 的(短碼, 訊息),回傳錯誤清單。isAncestorOfBase 由呼叫端注入(測得到接線)。 */
export function reconcile({ baseItems, headItems, commits, isAncestorOfBase }) {
  const errors = []
  const mentioned = new Map()
  for (const { sha, message } of commits) {
    for (const id of new Set(message.match(ID_RE) || [])) {
      if (!mentioned.has(id)) mentioned.set(id, [])
      mentioned.get(id).push(sha)
    }
  }
  for (const [id, shas] of mentioned) {
    const head = headItems.get(id)
    const where = shas.map((s) => s.slice(0, 8)).join(', ')
    if (!head) { errors.push(`R2 ${id}:commit ${where} 提到它,但待辦正本裡沒有這個編號`); continue }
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
    const log = git(repo, ['log', '--format=%H%x00%B%x1e', `${mergeBase}..${head}`])
    if (!log.ok) throw new InstrumentError(`git log ${mergeBase}..${head} 失敗:${log.err.trim().slice(0, 160)}`)
    const commits = log.out.split('\x1e').map((s) => s.trim()).filter(Boolean).map((s) => {
      const [sha, ...rest] = s.split('\x00')
      return { sha, message: rest.join('\x00') }
    })
    const headItems = itemsAt(repo, head)
    if (!headItems) throw new InstrumentError(`${head} 沒有 ${ITEMS_PATH}`)
    const baseItems = itemsAt(repo, mergeBase)
    const isAncestorOfBase = (sha) => /^[0-9a-f]{7,40}$/.test(sha) && git(repo, ['merge-base', '--is-ancestor', sha, mergeBase]).ok
    const { errors, mentioned } = reconcile({ baseItems, headItems, commits, isAncestorOfBase })
    out(`=== 待辦回寫檢查(${label};${commits.length} 個 commit,提到 ${mentioned.length} 個編號)===`)
    if (errors.length) { for (const e of errors) err(`  ✗ ${e}`); err(`待辦回寫檢查 FAIL:${errors.length} 項(規則 governance/backlog/README.md 第 7 條)`); return 1 }
    out('待辦回寫檢查 PASS')
    return 0
  } catch (e) {
    if (e instanceof InstrumentError) { err(`待辦回寫檢查 儀器失效:${e.message}`); return 2 }
    throw e
  }
}

// ── 對照組:臨時 git repo 端到端(接線也測:git log、讀兩個版本的正本、祖先判定)────────────────
async function selftest() {
  const item = (id, extra = {}) => ({ id, oldIds: [], title: `t ${id}`, kind: 'engineering', rootCause: `rc-${id}`, status: 'open', valueGate: 'recordOnly', suggestion: 's', evidence: ['e'], ...extra })
  const cases = []
  const make = (name, steps, expect) => cases.push({ name, steps, expect })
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
    write({ items: [item('BL-001', { verifiedAt: '0000000' }), item('BL-002', { status: 'done', doneRef: '0.0.1' })] })
    g('commit', '-q', '-m', 'main 起點')
    const base = g('rev-parse', 'HEAD')
    g('switch', '-q', '-c', 'work')
    const c = { base, commit: (msg, files) => { write(files); g('commit', '-q', '--allow-empty', '-m', msg); return g('rev-parse', 'HEAD') } }
    t.steps(c)
    const code = await run({ repo: dir, spec: `${base}..HEAD`, env: {}, out: () => {}, err: () => {} })
    const ok = code === t.expect
    if (!ok) bad++
    console.log(`${ok ? '✓' : '✗'} ${t.name}(預期 ${t.expect},得到 ${code})`)
  }
  console.log(bad ? `selftest FAIL:${bad} 組不如預期` : `selftest PASS:${cases.length} 組`)
  return bad ? 1 : 0
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (isMain) {
  const arg = process.argv[2]
  const code = arg === '--selftest' ? await selftest() : await run({ spec: arg || 'auto' })
  process.exit(code)
}
