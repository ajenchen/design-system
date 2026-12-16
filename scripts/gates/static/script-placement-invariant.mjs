#!/usr/bin/env node
// scripts/ 子資料夾分類的 CI 閘(BL-315 ①,0.1.0-beta.162)。
// @implements packages/design-system/ds-canonical/references/repository-hygiene.md#Information architecture(BL-315,authority profile) 「住戶符合子資料夾 charter 由」 sha:218a60a3a824
// @implements-reviewed 2026-12-16: 這段只把「看過的兩對」裡 `generated/governance` 那一句換行到下一行並標成「`generated/governance`(DS repo 專用;build graph 步驟的計數 / 矩陣」(BL-564:出貨面判定認得 generated/ 頂層資料夾後抓到它沒標);住戶符合子資料夾 charter 的那一句沒動,判定不用改
//
// @gate-contract
//   保證: scripts/ 底下本分類管的每支檔(第一層的檔 + gates / tests / tools / generators / data 底下的檔)都住在
//         「它自己是什麼」推出的子資料夾 —— 判定只住 scripts/lib/script-placement.mjs(檔頭有完整順序;寫入當下的 hook 用同一支),不靠手寫清單;
//         scripts/ 第一層只留出貨給消費端、消費端以同一路徑收到的檔(managed-repos.json / 範本鏡像 ALLOWLIST)與 provider hook 入口(providers.json 的 hookEntrypoint);本分類樹與 scripts/lib/ 沒有兩支同名的程式(身分 = 檔名:測試靠檔名對受測檔)
//   紅: 住錯 / 第一層有檔 → 逐支印「現在的路徑 → 應搬到的路徑(理由)」並 exit 1;同名 → 指名每一份並 exit 1;
//       配對測試 scripts/tests/gates/static/test-script-placement-invariant.mjs 在暫存 repo 造第一層放檔、測試放錯、
//       已接線的閘放 tools、瀏覽器閘放 static、同名檔,各自必紅並指名;全放對必綠
//   綠: 全部住對 → exit 0,印管了幾支、各子資料夾幾支;只讀 git 清單、workflow、package.json、build graph 與各檔內容,不看時間與網路
//
// @implements-reviewed 2026-12-16: 「Information architecture」在分類檔、本閘、script-placement.mjs 與 DS 自家資料夾那幾行加「DS repo 專用」與使用端做法(0.1.0-beta.167 S1 規格核對 M3,出貨文件標 DS repo 專用);子資料夾分類的規則本身沒改,本檔判定不用改
// 用法:node scripts/gates/static/script-placement-invariant.mjs [--root <repo 根目錄> | --root=<repo 根目錄>]

import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { placementProblems, readPlacementInputs } from '../../lib/script-placement.mjs'

const DEFAULT_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)))

/** 判定(回印出的行與結束碼);root 給暫存 repo 就判那一份 */
export function runPlacementCheck(root) {
  const inputs = readPlacementInputs(root)
  const { problems, duplicates, index } = placementProblems(inputs)
  const lines = []
  if (!inputs.files.length) {
    lines.push('✗ scripts/ 底下找不到任何本分類管的檔 —— 掃描本身壞了(git ls-files 讀不到?)')
    return { code: 1, lines }
  }
  if (problems.length || duplicates.length) {
    lines.push(`✗ scripts/ 子資料夾分類:${problems.length} 支住錯、${duplicates.length} 組同名(判定 scripts/lib/script-placement.mjs)`)
    for (const p of problems) lines.push(`  - ${p.rel} → 搬到 ${p.expected}(${p.reason})`)
    for (const [name, rels] of duplicates) lines.push(`  - 同名 ${name}:${rels.join('、')}(身分 = 檔名,改名其中一支)`)
    return { code: 1, lines }
  }
  const counts = new Map()
  for (const f of inputs.files) {
    const dir = f.rel.split('/').slice(1, -1).join('/')
    counts.set(dir, (counts.get(dir) ?? 0) + 1)
  }
  const summary = [...counts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, n]) => `${d || '第一層'} ${n}`).join(' / ')
  lines.push(`✓ scripts/ 子資料夾分類:${inputs.files.length} 支都住對(${summary});自動觸發 workflow 提到 ${index.automatic.size} 支、test / check 指令 ${index.checkScripts.size} 支、產生器 ${index.generators.size} 支`)
  return { code: 0, lines }
}

if (isDirectRun(import.meta.url)) {
  const rootFlag = process.argv.indexOf('--root')
  const rootArg = rootFlag >= 0 ? process.argv[rootFlag + 1] : process.argv.find((a) => a.startsWith('--root='))?.slice('--root='.length)
  const root = rootArg ? resolve(rootArg) : DEFAULT_ROOT
  const { code, lines } = runPlacementCheck(root)
  for (const line of lines) (code ? console.error : console.log)(line)
  process.exit(code)
}
