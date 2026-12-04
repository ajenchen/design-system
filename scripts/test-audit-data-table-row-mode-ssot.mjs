#!/usr/bin/env node
// meta-test for audit-data-table-row-mode-ssot — 注入已知違規 → gate 必 exit 非零 → 還原(PNG P4.3 gate-meta-test 家族)
//
// 驗這支閘真能抓「第二種行高模式回流」(0.1.0-beta.160 BL-168 (3)(7) 合成一套後要守的性質),而且不會被註解裡的歷史說明誤紅:
//   (a) 在 data-table.tsx 的參數宣告 `standardRowHeight?:` 前插一行 `rowHeight?: 'hug'` → 必紅(對外模式參數回流)
//   (b) 在 cell-registry.tsx 的 StringCell 換行判斷插回 `autoRowHeight &&` → 必紅(整表模式布林回流)
//   (c) 在 data-table.tsx 插一行只含註解的 `// effectiveAutoRow rowHeight="hug"` → 必綠(註解是歷史說明,不算)
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: audit-data-table-row-mode-ssot.mjs 在該紅的時候會紅((a)(b) 各自 exit 非 0)、只在註解裡提到時不紅((c) exit 0);
//         注入前與還原後閘都必須 exit 0
//   紅: 現況就紅、注入錨點找不到(要更新本測試)、(a)(b) 注入後閘仍 exit 0(偵測失效)、(c) 注入後閘紅(去註解失效)、或還原後不綠
//       → 印出是哪一步並 exit 1
//   綠: 都照預期時 exit 0;被注入的檔在 finally 寫回原文,只讀寫這兩個檔,不讀時間,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIR = join(__dirname, '..', 'packages/design-system/src/components/DataTable')
const GATE = join(__dirname, 'audit-data-table-row-mode-ssot.mjs')
const run = () => spawnSync(process.execPath, ['--', GATE], { stdio: 'pipe' }).status ?? 1
let ok = true

// 1) 現況必 PASS
if (run() !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }
console.log('✓ baseline PASS(exit 0)')

const CASES = [
  {
    name: '(a) 對外模式參數 rowHeight 回流',
    file: 'data-table.tsx',
    needle: /^(\s*)standardRowHeight\?:/m,
    inject: (src, m) => src.replace(m[0], `${m[1]}rowHeight?: 'hug'\n${m[0]}`),
    expectRed: true,
  },
  {
    name: '(b) 整表模式布林 autoRowHeight 回流',
    file: 'cell-registry.tsx',
    needle: /const wrap = meta\?\.wrap === true/,
    inject: (src, m) => src.replace(m[0], 'const wrap = autoRowHeight && meta?.wrap === true'),
    expectRed: true,
  },
  {
    name: '(c) 只在註解裡提到(歷史說明)',
    file: 'data-table.tsx',
    needle: /^(\s*)standardRowHeight\?:/m,
    inject: (src, m) => src.replace(m[0], `${m[1]}// effectiveAutoRow rowHeight="hug" autoRowHeight(歷史說明)\n${m[0]}`),
    expectRed: false,
  },
]

for (const c of CASES) {
  const target = join(DIR, c.file)
  const orig = readFileSync(target, 'utf8')
  const m = orig.match(c.needle)
  if (!m) { console.error(`✗ ${c.name}:注入錨點不存在(${c.needle})— 需更新 meta-test`); process.exit(1) }
  try {
    writeFileSync(target, c.inject(orig, m))
    const code = run()
    const red = code !== 0
    if (red === c.expectRed) console.log(`✓ ${c.name}:${red ? `被抓(exit ${code})` : '不誤紅(exit 0)'}`)
    else { console.error(`✗ ${c.name}:預期${c.expectRed ? '紅' : '綠'},實得 exit ${code}`); ok = false }
  } finally {
    writeFileSync(target, orig)
  }
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
