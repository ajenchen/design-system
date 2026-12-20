#!/usr/bin/env node
// meta-test for layout-space-utility-invariant — 注入裸 layout-space utility 名 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
//
// Gate 抓什麼:packages/design-system/src/**/*.tsx? 內,className/cn() context 的裸 `px-loose`/`py-tight`/
//   `pb-bottom`/`gap-cozy` 等 layout-space utility 名(Tailwind 未註冊 → silent 產不出 CSS)。合法形式僅
//   `px-[var(--layout-space-loose)]`。Gate 無 --check flag,直接 `node scripts/gates/static/layout-space-utility-invariant.mjs`,fail → exit 1。
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: layout-space-utility-invariant.mjs 在該紅的時候會紅 —— 在 components/Button/button.tsx 末尾加一行 `<div className="px-loose" />`,閘必須 exit 非 0;注入前與還原後同一支閘都必須 exit 0
//   紅: 現況就紅(repo 已有真違規)、注入後閘仍 exit 0(偵測失效)、或還原後不綠 → 印出是哪一步並 exit 1
//   綠: 三步都照預期時 exit 0;button.tsx 在 finally 寫回原文,不讀時間,重複跑結果相同
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const GATE_ARGS = ['scripts/gates/static/layout-space-utility-invariant.mjs']
const run = () => spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS
runGateBaseline(GATE_ARGS.slice())
console.log('✓ baseline PASS(exit 0)')

// 2) 注入違規 → 必 FAIL → 還原
//    在乾淨 component .tsx 末尾插入一行 className 用裸 `px-loose`(gate ACTUAL detection:BARE + CLASS_CTX + 非 comment + 無 var())。
const target = 'packages/design-system/src/components/Button/button.tsx'
const orig = readFileSync(target, 'utf8')
try {
  writeFileSync(target, orig + '\nconst __META_TEST_INJECTION__ = <div className="px-loose" />\n')
  const code = run()
  if (code === 0) { console.error('✗ 注入裸 px-loose 後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 注入裸 px-loose 被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log('✓ 還原後 PASS(exit 0)')

console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
