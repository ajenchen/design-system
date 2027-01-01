#!/usr/bin/env node
// meta-test for status-color-invariant — 注入已知違規(狀態填色回潮 --primary、狀態圖示換回線框)→ gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
// Gate SSOT: scripts/gates/static/status-color-invariant.mjs:① 純 status-display 元件禁 bg-/text-/var(--primary) 狀態填色(逃生 = per-line `status-color-allow:`);
// ② 狀態圖示只讀 STATUS_ICON,不另外拿 lucide 線框圖示。
// 執行方式:gate 無 --check flag,直接 `node scripts/gates/static/status-color-invariant.mjs`,fail → exit 1;`--selftest` = 內建對照組。
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: status-color-invariant.mjs 在該紅的時候會紅 —— 在 components/ProgressBar/progress-bar.tsx 末尾加一行含 bg-primary 的註解、
//         或把它的狀態圖示換回 lucide 線框的 CircleCheck,閘兩次都必須 exit 非 0;內建對照組(--selftest)全過;注入前與還原後同一支閘都必須 exit 0
//   紅: 現況就紅(repo 已有真違規)、對照組不過、任一次注入後閘仍 exit 0(偵測失效)、或還原後不綠 → 印出是哪一步並 exit 1
//   綠: 每一步都照預期時 exit 0;progress-bar.tsx 在 finally 寫回原文,不讀時間,重複跑結果相同
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'

const GATE = 'scripts/gates/static/status-color-invariant.mjs'
const run = () => spawnSync(process.execPath, ['--', GATE], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS,內建對照組全過
runGateSelftestMeta(GATE)
if (process.exitCode) process.exit()

// 2) 注入違規 → 必 FAIL → 還原
//    target 是呈現狀態的檔之一;注入一行 status 填色回潮 --primary(gate PRIMARY_TOKEN regex 抓 bg-primary)。
const target = 'packages/design-system/src/components/ProgressBar/progress-bar.tsx'
const orig = readFileSync(target, 'utf8')
try {
  // 注入真實會被 gate 抓的違規:status 進度填色從 --info 回潮成 bg-primary。
  writeFileSync(target, orig + '\n// injected-violation: <div className="bg-primary" /> // status 填色回潮\n')
  const code = run()
  if (code === 0) { console.error('✗ 注入 bg-primary 後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 注入違規被抓(exit ' + code + ')')

  // 狀態圖示換回線框:2026-12-24 前 progress-bar.tsx 自己那份圖示表的樣子
  writeFileSync(target, `import { CircleCheck } from 'lucide-react'\n${orig}\nexport const injectedStatusIcon = { success: { Icon: CircleCheck } }\n`)
  const iconCode = run()
  if (iconCode === 0) { console.error('✗ 狀態圖示換回線框後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 線框狀態圖示被抓(exit ' + iconCode + ')')
} finally {
  writeFileSync(target, orig)
}

// 2b) 名單上沒有的新元件:畫進度列卻用 bg-primary → 自己被抓到並指名;一樣用 bg-primary 但不呈現狀態的 → 綠
const NEW = 'packages/design-system/src/components/Badge/selftest-new-progress.tsx'
try {
  for (const [name, source, red] of [
    ['新的進度元件', `export const P = () => <div role="progressbar"><i className="bg-primary" /></div>\n`, true],
    ['新的進度元件(Radix 寫法)', `import * as ProgressPrimitive from '@radix-ui/react-progress'\nexport const R = () => <ProgressPrimitive.Root className="bg-primary" />\n`, true],
    ['新的按鈕', `export const B = () => <button className="bg-primary" />\n`, false],
  ]) {
    writeFileSync(NEW, source)
    const r = spawnSync(process.execPath, ['--', GATE], { encoding: 'utf8' })
    const good = red ? r.status === 1 && r.stdout.includes(NEW) : r.status === 0
    if (good) console.log(`✓ ${name}:${red ? '沒登記也被抓到並指名' : '不誤報'}`)
    else { console.error(`✗ ${name}:預期${red ? '紅並指名' : '綠'},實得 exit ${r.status}\n${r.stdout}`); ok = false }
  }
} finally { rmSync(NEW, { force: true }) }

// 2c) 整檔把 info 換成 primary:認法不能跟著失效,要指名那個檔
for (const file of ['ProgressBar/progress-bar.tsx', 'CircularProgress/progress-ring.tsx', 'Calendar/calendar.tsx'].map((name) => `packages/design-system/src/components/${name}`)) {
  const before = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, before.replace(/\b(bg|text|border|stroke|fill)-info\b/g, '$1-primary').replaceAll('var(--info', 'var(--primary'))
    const r = spawnSync(process.execPath, ['--', GATE], { encoding: 'utf8' })
    if (r.status === 1 && r.stdout.includes(file)) console.log(`✓ 整檔換成 primary 被抓並指名 ${file}`)
    else { console.error(`✗ ${file} 整檔換成 primary,應紅並指名,實得 exit ${r.status}`); ok = false }
  } finally { writeFileSync(file, before) }
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS(restore 失效)'); process.exit(1) }
console.log('✓ 還原後 PASS')

console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
