#!/usr/bin/env node
// meta-test for inline-edit-view-geometry-invariant — 注入已知違規 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
// 2026-07-28 對齊 token 級合約:invariant 現逐 size 驗「fieldViewGeometry 多行 py ==
// Textarea edit py == py-[var(--field-control-py-N)]」+ uiSize.css 公式未漂移,
// 故注入也升級為 (a) class 漂移 (b) token 公式漂移 兩種。
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: inline-edit-view-geometry-invariant.mjs 在該紅的時候會紅 —— (a) field-wrapper.tsx 的多行 md py 改回字面 py-2、
//         (b) uiSize.css 的 --field-control-py-md 拿掉減框寬的邊框修正、(c) field-wrapper.tsx 的 sm 高度下限改回不扣邊框
//         (2026-11-25 前的寫法,靜止 30 / 編輯 28)、(d) inline-edit.tsx 靜止外框拿掉透明邊框、(e) textarea.tsx 基底拿掉 block
//         (2026-11-27 前的寫法,多行就地編輯進編輯高 5px),五次注入閘都必須 exit 非 0;
//         注入前與還原後閘都必須 exit 0
//   紅: 現況就紅、注入點不存在、任一注入後閘仍 exit 0、或還原後不綠 → 印出是哪一步並 exit 非 0
//   綠: 都照預期時 exit 0;被注入的檔在 finally 寫回原文,不讀時間,重複跑結果相同
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const GATE_ARGS = ['scripts/gates/static/inline-edit-view-geometry-invariant.mjs']
const run = () => spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS
runGateBaseline(GATE_ARGS.slice())

// 2) 注入違規 → 必 FAIL → 還原
const MUTATIONS = [
  {
    label: 'field-wrapper 多行 md py 從 token 漂回字面值',
    target: 'packages/design-system/src/components/Field/field-wrapper.tsx',
    from: "multiline && size === 'md' && 'py-[var(--field-control-py-md)]'",
    to: "multiline && size === 'md' && 'py-2'",
  },
  {
    label: 'uiSize.css token 公式丟失減框寬的邊框修正',
    target: 'packages/design-system/src/tokens/uiSize/uiSize.css',
    from: '--field-control-py-md: calc((var(--field-height-md) - 1lh) / 2 - var(--field-border-width));',
    to: '--field-control-py-md: calc((var(--field-height-md) - 1lh) / 2);',
  },
  {
    label: 'field-wrapper sm 高度下限沒扣 InlineEdit 外框上下兩條邊框(2026-11-25 前的寫法)',
    target: 'packages/design-system/src/components/Field/field-wrapper.tsx',
    from: "size === 'sm' && 'min-h-[calc(var(--field-height-sm)_-_2_*_var(--field-border-width))]'",
    to: "size === 'sm' && 'min-h-[var(--field-height-sm)]'",
  },
  {
    label: 'inline-edit.tsx 靜止外框拿掉透明邊框(min-h 扣的兩個框寬失去依據)',
    target: 'packages/design-system/src/components/InlineEdit/inline-edit.tsx',
    from: "'relative flex min-w-0 rounded-md border-[length:var(--field-border-width)] border-transparent'",
    to: "'relative flex min-w-0 rounded-md'",
  },
  {
    label: 'textarea.tsx 基底拿掉 block(2026-11-27 前的寫法:<textarea> 預設 inline-block,InlineEdit 多行進編輯高 5px)',
    target: 'packages/design-system/src/components/Textarea/textarea.tsx',
    from: "'block w-full rounded-md',",
    to: "'w-full rounded-md',",
  },
]
for (const mutation of MUTATIONS) {
  const orig = readFileSync(mutation.target, 'utf8')
  if (!orig.includes(mutation.from)) { console.error(`✗ 注入點不存在:${mutation.label}`); ok = false; continue }
  try {
    writeFileSync(mutation.target, orig.replace(mutation.from, mutation.to))
    const code = run()
    if (code === 0) { console.error(`✗ 注入違規後 gate 未 FAIL(detection 失效):${mutation.label}`); ok = false }
    else console.log(`✓ 注入違規被抓(exit ${code}):${mutation.label}`)
  } finally {
    writeFileSync(mutation.target, orig)
  }
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
