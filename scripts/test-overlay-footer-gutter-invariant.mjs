#!/usr/bin/env node
// meta-test for overlay-footer-gutter-invariant —— 現況必綠 + 對照組(--selftest 注入合成違規)必紅。
//
// 2026-09-21 補:這支閘先前沒有任何 meta-test,也就是從沒有人證明過它「在該紅的時候會紅」;
// 而唯一會講出這件事的 audit-gate-meta-test-coverage 自己也沒被任何執行面呼叫過。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
//
// 2026-12-04(BL-243):同一支閘多了「hug 按鈕不被擠」那一格(閘檔頭「順帶擋第二件事」),它的對照組是 --break=squeeze。
// 共用實作一次只跑一組「現況 + 對照組」並以 process.exit 收尾,所以兩組各開一個子行程:
//   footer:現況全掃 + --selftest(footer 左內距推 7px)—— 原本那一組,不變;
//   squeeze:現況與對照組都只開「三段結構」那一則(有可見 footer —— 閘的「一個 footer 都沒量到」地板不看 --story —— 也有 3 顆在橫排裡的 hug 按鈕);
//            覆蓋率由 footer 那組的全掃負責(主跑本來就量這一格),這一組只證偵測力:注入 flex-shrink: 1 之後必須只紅這一格並指名那顆。
//            2026-12-04 實測:修後建置注入後抓到「關閉」「寄出邀請」2 筆;修前建置(button.tsx 沒有 shrink-0)不注入主跑就紅同樣 2 筆。
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { runGateSelftestMeta } from './lib/gate-selftest-meta.mjs'

const GATE = 'scripts/overlay-footer-gutter-invariant.mjs'
const SQUEEZE_STORY = 'design-system-internal-patterns-overlay-surface--three-part-structure'
const GROUPS = {
  footer: {},
  squeeze: {
    baseArgs: [`--story=${SQUEEZE_STORY}`],
    selftestArgs: ['--selftest', '--break=squeeze', `--story=${SQUEEZE_STORY}`],
  },
}
const group = process.env.OVERLAY_FOOTER_GUTTER_META_GROUP
if (group) {
  if (!GROUPS[group]) { console.error(`✗ OVERLAY_FOOTER_GUTTER_META_GROUP=${group}:只能是 ${Object.keys(GROUPS).join(' / ')}`); process.exit(1) }
  runGateSelftestMeta(GATE, GROUPS[group])
} else {
  let ok = true
  for (const name of Object.keys(GROUPS)) {
    console.log(`── ${name} ──`)
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, OVERLAY_FOOTER_GUTTER_META_GROUP: name } })
    if (r.status !== 0) ok = false
  }
  process.exit(ok ? 0 : 1)
}
