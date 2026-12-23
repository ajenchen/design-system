#!/usr/bin/env node
// @implements governance/backlog/README.md#規則 「重跑有 `verifyCmd` 的項(輸出含 `fixedSignal` = 已解)」
// verify-backlog.mjs — 證據鏈 backlog 對帳 runner(2026-07-07 治理進化軌道 3)
//
// Why:deep-audit backlog 清單會過期(anchor:2026-07-07 C1 十筆殘項考古半小時,
// 9 筆早已修好)。每筆 finding 出生時附 verifyCmd(+ fixedSignal),對帳 = 跑本 runner 30 秒。
//
// 輸入格式(JSON array 或 JSONL,每筆):
//   { "id": "C1-3", "desc": "TimePicker handleNow 邊界", "verifyCmd": "grep -n alignToStep packages/.../time-picker.tsx",
//     "fixedSignal": "alignToStep" }   // 輸出含 fixedSignal = RESOLVED;省略 fixedSignal → exit 0 = RESOLVED
//
// 用法:node scripts/tools/verify-backlog.mjs <backlog.json|jsonl>
// 輸出:有附重跑指令的每筆 RESOLVED / OPEN + 總結;其中有 OPEN、或指令沒跑成 → exit 1(對帳即紅綠燈,非散文)。
//      正本裡沒附的不重跑、不算紅,但筆數與編號照印 —— 那些是「沒有驗」,不是「驗過了」。
//
// ⚠️ verifyCmd 必用可攜指令(grep -Rn / node scripts/... / bash ...)——`rg` 在 Claude Code
// 環境是 shell function 非 PATH binary,子行程 /bin/sh 解析不到(2026-07-07 首跑實測 127)。
// runner 對 127 fail-loud 不靜默(沉默陷阱鐵律);126(不能執行)、逾時或被砍同樣算沒跑成,中途印出 fixedSignal 也不算數。

import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

const file = process.argv[2]
if (!file) {
  console.error('用法: node scripts/tools/verify-backlog.mjs <backlog.json|jsonl>')
  process.exit(1)
}
const raw = readFileSync(file, 'utf8').trim()
// 待辦正本 governance/backlog/items.json(2026-11-28)是 { items: [...] }:只重跑未結項(open / in-progress / blocked);
// 正本的 verifyCmd 是可選欄,沒有的照該項 evidence 人工核對(governance/backlog/README.md 規則 6)。
const canonical = raw.startsWith('{')
const items = canonical
  ? JSON.parse(raw).items.filter((it) => ['open', 'in-progress', 'blocked'].includes(it.status)).map((it) => ({ ...it, desc: it.desc ?? it.title }))
  : raw.startsWith('[')
    ? JSON.parse(raw)
    : raw.split('\n').filter(Boolean).map((l) => JSON.parse(l))

const unverified = canonical ? items.filter((it) => !it.verifyCmd) : []
const checked = items.filter((it) => !unverified.includes(it))

let open = 0
for (const it of checked) {
  if (!it.verifyCmd) {
    console.log(`⚠️  ${it.id ?? '?'} 無 verifyCmd — 不合格 backlog 項(出生時必附),視為 OPEN`)
    open++
    continue
  }
  let out = ''
  let ok = false
  try {
    out = execSync(it.verifyCmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 })
    ok = it.fixedSignal ? out.includes(it.fixedSignal) : true
  } catch (e) {
    if (e.status === 127 || e.status === 126 || e.status == null) {
      const why = e.status === 127 ? '指令不存在(127)' : e.status === 126 ? '不能執行(126)' : `沒跑完(${e.code ?? e.signal ?? '不明'})`
      console.log(`💥 ${it.id ?? '?'} verifyCmd ${why}:${it.verifyCmd} — 換可攜指令(grep -Rn / node),見檔頭`)
      open++
      continue
    }
    out = String(e.stdout ?? '')
    ok = it.fixedSignal ? out.includes(it.fixedSignal) : false
  }
  if (ok) {
    console.log(`✅ RESOLVED  ${it.id ?? '?'} — ${it.desc ?? ''}`)
  } else {
    console.log(`❌ OPEN      ${it.id ?? '?'} — ${it.desc ?? ''}(cmd: ${it.verifyCmd})`)
    open++
  }
}
if (unverified.length) {
  console.log(`📝 沒附重跑指令、這支沒有驗的 ${unverified.length} 項(照各項 evidence 人工核對):${unverified.map((it) => it.id ?? '?').join(' ')}`)
}
console.log(checked.length
  ? `\n═══ 要驗的 ${checked.length} 項:${checked.length - open} RESOLVED${open ? `,${open} OPEN` : ''};沒附重跑指令、沒驗的 ${unverified.length} 項 ═══`
  : `\n═══ 沒有任何一項附重跑指令,這次什麼都沒驗;沒驗的 ${unverified.length} 項 ═══`)
process.exit(open ? 1 : 0)
