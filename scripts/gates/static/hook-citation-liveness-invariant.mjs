#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md#2. SSOT dead link 「治理文件提到的 hook 檔名必須真的存在於 canonical hook 樹,不在就要在那幾行明講它是舊名 / 已併入別支 / 已退役 / 未實作」 sha:cf139b639191
 * 治理文件提到的 hook 檔名,必須真的存在於 canonical hook 樹。
 *
 * 為什麼要這支:2026-09-19 /knowledge-prune 抓到 hook home 自己的 README 在 Stop 區列了 5 支 hook,
 * 其中 3 支(stop_harvest_corrections / stop_capture_metrics / stop_meta_self_audit)早在 2026-05-13
 * 就被折進 stop_passive_logging.sh,檔名已不存在 —— 而且折進去那件事就寫在同一張表的上一列。
 * 一張表同時說「已折進 dispatcher」和「這三支是 Stop 的居民」。
 *
 * 這是本 repo 反覆踩的同一種病:**文件寫了一條防線,實際那條防線不存在或不會跑**。
 * 同族前例:推播閘(hook 在、測試綠,但真實入口被 requires:peer-cli 擋掉,從沒跑過)、
 * 93 支沒有任何執行面呼叫的閘(scripts/gates/static/gate-reachability-invariant.mjs)。
 * 差別只在那兩支查的是「會不會被呼叫」,這支查的是「檔案在不在」。
 *
 * 判準:live 治理文件裡每一個 hook 檔名 token,要嘛該檔存在於 canonical hook 樹(含 retired/、lib/、
 * tests/),要嘛它所在的那幾行明講了它是舊名/已折/已退役/未實作。兩者皆非 = 紅。
 *
 * canonical hook 樹有兩棵(2026-12-20 ci3,0.1.0-beta.168 CI 1720ec267 誤紅):
 *   1. packages/design-system/ds-canonical/hooks —— 本 repo 自己註冊的 hook。
 *   2. 出貨給產品的 hook —— packages/design-system/ds-canonical/fork/manifest.json 的 hooks 在任一事件登記、
 *      檔案也真的在 packages/design-system/ds-canonical/fork/ 底下的那幾支(例:BL-714 (a) 的
 *      check_fork_product_quality.sh,正本 scripts/fork-hook-overrides/,產品端由 product launcher 依事件觸發)。
 *      判法與 gate-reachability-invariant.mjs 把出貨 hook 算進觸發面同一套:只認 manifest 登記、而且檔案在的;
 *      出貨了但沒登記的不會被叫到,登記了但檔案不在的是死名,兩種都不算存在。manifest 讀不出來 → 儀器失效紅,
 *      不當成「沒有出貨 hook」默默往下判(M37「沒觀察到 ≠ 沒發生」)。
 *
 * @gate-contract
 *   保證: 治理文件裡提到的 hook 檔名,真的存在於 canonical hook 樹(不是已折走的舊名)
 *   紅: 在任一份 live 文件寫上一個不存在的 hook 名且不標舊名 → 本閘必須指名該行並紅
 *   綠: 全部存在或已標舊名時必須綠;9 格對照組每次都跑,含「同名但已標舊名要放行」的反面,與「出貨 hook 只認 manifest 登記而且檔案在的」兩面
 *
 * 用法:node scripts/gates/static/hook-citation-liveness-invariant.mjs [--selftest]
 */
import { existsSync, readFileSync, readdirSync, lstatSync, statSync } from 'node:fs'
import { join, basename, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const HOOK_ROOT = join(ROOT, 'packages/design-system/ds-canonical/hooks')
const FORK_ROOT = 'packages/design-system/ds-canonical/fork'
const FORK_MANIFEST = `${FORK_ROOT}/manifest.json`

// 掃描範圍排除:第三方、generated provider view、歷史紀錄(planning/archive 本來就在講過去的事)
const SKIP_DIR = new Set([
  'node_modules', '.git', '.claude', '.agents', '.codex', 'generated',
  'planning', 'archive', 'dist', 'storybook-static', 'coverage', '.next',
])

// 只認 hook 命名慣例的前綴,避免把文件裡的 shell 範例(run-all.sh / setup.sh)也算進來。
const HOOK_TOKEN = /\b((?:check|stop|pre_edit|pre_write|post_edit|post_tool|inject|session_start|log|record|sync)_[a-z0-9_]+\.sh)\b/g

// 明講是舊名/已折/未實作的字樣。看該行**前後各 3 行**:README 常把標題寫在上面
// (「## Retired」「最近 retire(2026-04-28):」名字在下一行),而一個跨行的句子也可能把
// 「…折進 X,舊檔名已不存在」的結論留在名字後面那行。只看單邊就會誤報(第一版就踩了)。
const RETIRED_MARKER = /fold|retire|legacy|deprecat|已移除|已退役|已不存在|不存在|舊名|舊 hook|前身|原 |未實作|已合併|折進|歷史/i
const MARKER_WINDOW = 3

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIR.has(entry)) continue
    const p = join(dir, entry)
    let st
    // lstat 不是 stat:stat 會跟著 symlink 走,isSymbolicLink() 就永遠是 false,下面那道防線形同虛設。
    try { st = lstatSync(p) } catch { continue }
    // 不跟 symlink:`hooks/scripts` 指向 `.claude/hooks` 這種 generated provider view,
    // 跟進去等於拿「還沒重生的投影」當 authority 掃,必假紅。
    if (st.isSymbolicLink()) continue
    if (st.isDirectory()) walk(p, out)
    else if (entry.endsWith('.md')) out.push(p)
  }
  return out
}

function hookTreeNames() {
  const names = new Set()
  const rec = (dir) => {
    for (const entry of readdirSync(dir)) {
      const p = join(dir, entry)
      let st
      try { st = statSync(p) } catch { continue }
      if (st.isDirectory()) rec(p)
      else if (entry.endsWith('.sh') || entry.endsWith('.py')) names.add(basename(p))
    }
  }
  rec(HOOK_ROOT)
  return names
}

/**
 * 出貨給產品的 hook 檔名(canonical hook 樹的第二棵,見檔頭)。純函式:接 fork manifest 的 hooks 物件與「檔案在不在」的判定,
 * 回傳 { names, problem }。hooks 不是物件 → problem(儀器失效,呼叫端紅);登記了但檔案不在 → 不算存在。
 */
export function forkShippedHookNames(hooks, fileExists) {
  const names = new Set()
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return { names, problem: `讀不出 ${FORK_MANIFEST} 的 hooks(出貨 hook 的登記)` }
  for (const descriptors of Object.values(hooks)) {
    for (const descriptor of Array.isArray(descriptors) ? descriptors : []) {
      const file = descriptor?.file
      if (typeof file !== 'string' || !file) continue
      if (!fileExists(`${FORK_ROOT}/${file}`)) continue
      names.add(basename(file))
    }
  }
  return { names, problem: null }
}

function readForkManifestHooks() {
  try { return JSON.parse(readFileSync(join(ROOT, FORK_MANIFEST), 'utf8')).hooks } catch { return null }
}

/** 核心判定。接純文字 → 回傳這份文件裡的違規清單。抽出來是為了讓對照組不必碰真檔案。 */
export function findDeadCitations(text, existing) {
  const lines = text.split('\n')
  const bad = []
  for (let i = 0; i < lines.length; i++) {
    const window = lines.slice(Math.max(0, i - MARKER_WINDOW), i + 1 + MARKER_WINDOW).join('\n')
    for (const m of lines[i].matchAll(HOOK_TOKEN)) {
      const name = m[1]
      if (existing.has(name)) continue
      if (RETIRED_MARKER.test(window)) continue
      bad.push({ line: i + 1, name, text: lines[i].trim().slice(0, 160) })
    }
  }
  return bad
}

function selftest(existing) {
  const cases = [
    {
      why: '文件把一個不存在的 hook 當現行防線列出來 → 必須紅',
      text: '| `stop_capture_metrics.sh` | session 結束 metric snapshot |',
      expectBad: true,
    },
    {
      why: '同一個名字,但同行講明已折進 dispatcher → 放行',
      text: '2026-05-13 已折進 `stop_passive_logging.sh` R3(原 `stop_capture_metrics.sh`)',
      expectBad: false,
    },
    {
      why: '名字寫在下一行、退役字樣在上面的標題 → 前後 3 行的 window 要接得住',
      text: '## Retired\n\n最近 retire:\n- `check_button_icon_literal.sh` — 違反 Rule-of-3',
      expectBad: false,
    },
    {
      why: '真的存在的 hook → 放行',
      text: '| `stop_passive_logging.sh` | Dispatcher |',
      expectBad: false,
    },
    {
      why: '非 hook 命名慣例的 shell 檔不該被誤抓',
      text: '跑 `bash packages/design-system/ds-canonical/hooks/tests/run-all.sh`',
      expectBad: false,
    },
  ]
  // 出貨 hook 兩面:合成的 manifest 與檔案判定,不碰真檔案;名字刻意取兩棵真樹都沒有的,免得被真樹的名字放行。
  const shipped = 'check_fork_selftest_shipped.sh'
  const shippedText = `出貨的 \`${shipped}\` 在結束前擋一次`
  const withShipped = (hooks, present) => {
    const fork = forkShippedHookNames(hooks, (p) => present.includes(p))
    return { names: new Set([...existing, ...fork.names]), problem: fork.problem }
  }
  const shippedPath = `${FORK_ROOT}/hooks/${shipped}`
  cases.push(
    {
      why: 'fork manifest 登記、檔案也在的出貨 hook → 放行',
      text: shippedText,
      expectBad: false,
      existing: withShipped({ Stop: [{ file: `hooks/${shipped}` }] }, [shippedPath]).names,
    },
    {
      why: '同一個名字,檔案在 fork 底下但 manifest 沒登記(出貨了卻不會被叫到)→ 必須紅',
      text: shippedText,
      expectBad: true,
      existing: withShipped({ Stop: [{ file: 'hooks/check_other.sh' }] }, [shippedPath]).names,
    },
    {
      why: '同一個名字,manifest 登記了但檔案不在(死名)→ 必須紅',
      text: shippedText,
      expectBad: true,
      existing: withShipped({ Stop: [{ file: `hooks/${shipped}` }] }, []).names,
    },
  )
  let ok = true
  const unreadable = forkShippedHookNames(null, () => true)
  const unreadableOk = unreadable.problem !== null && unreadable.names.size === 0
  if (!unreadableOk) ok = false
  console.log(`${unreadableOk ? '✓' : '✗'} 對照組:fork manifest 的 hooks 讀不出來 → 回報儀器失效,不當成沒有出貨 hook(實得 ${unreadable.problem ?? '沒回報'})`)
  for (const c of cases) {
    const got = findDeadCitations(c.text, c.existing ?? existing).length > 0
    const pass = got === c.expectBad
    if (!pass) ok = false
    console.log(`${pass ? '✓' : '✗'} 對照組:${c.why}(預期${c.expectBad ? '紅' : '綠'},實得${got ? '紅' : '綠'})`)
  }
  return ok
}

const forkShipped = forkShippedHookNames(readForkManifestHooks(), (p) => existsSync(join(ROOT, p)))
if (forkShipped.problem) {
  console.error(`✗ 儀器失效:${forkShipped.problem} —— 出貨 hook 量不到,不判`)
  process.exit(1)
}
const existing = new Set([...hookTreeNames(), ...forkShipped.names])

if (process.argv.includes('--selftest')) {
  process.exit(selftest(existing) ? 0 : 1)
}

const docs = walk(ROOT)
const violations = []
for (const file of docs) {
  const bad = findDeadCitations(readFileSync(file, 'utf8'), existing)
  for (const b of bad) violations.push({ file: relative(ROOT, file), ...b })
}

console.log(`掃了 ${docs.length} 份 live 治理文件,canonical hook 樹有 ${existing.size} 個檔名(其中出貨 hook ${forkShipped.names.size} 個由 ${FORK_MANIFEST} 登記)`)

if (violations.length) {
  console.error(`\n✗ ${violations.length} 處文件把不存在的 hook 當現行防線:\n`)
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  ${v.name}`)
    console.error(`      ${v.text}`)
  }
  console.error('\n修法:該 hook 已折進別處 → 把行文改成指向現行 owner 並寫明是舊名;')
  console.error('      該 hook 該存在卻不在 → 補回檔案並註冊;純屬範例 → 標「未實作」。')
  process.exit(1)
}

if (!selftest(existing)) {
  console.error('\n✗ 對照組沒過 —— 這支量具現在的綠燈不算證據')
  process.exit(1)
}
console.log('✓ 沒有文件宣稱不存在的 hook,且對照組會紅')
