#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Select/select.spec.md#單一路徑（不分裝置） 「Select **只有一條實作**」
 * test-native-custom-renderer-parity.mjs — 欄位元件不分裝置:原始碼裡不得再長出觸控專用的第二條路。
 * @gate-contract
 *   保證: Select / Combobox / PeoplePicker 的原始碼沒有依觸控裝置分流,也沒有原生 <select>(註解裡提到不算)。
 *   紅: 在 select.tsx 加一行 `useIsTouchDevice()` → 指名 Select/select.tsx 並紅;判定式壞了由對照組先紅(exit 2)。
 *   綠: 三支檔都沒有第二條路時必綠;只讀原始碼,同一份輸入永遠同一個結果,沒有抽籤成分。
 *
 * Anchor(2026-08-05):手機那條原生分支漏接 renderer,PeoplePicker 在手機上掉回純文字。當時的防線是「兩條分支同步」;
 * Combobox(2026-09-18)與 Select(2026-12-22)先後移除原生分支,防線改成「沒有第二條」。
 * 這支是便宜的原始碼檢查(每個 PR 都跑);觸控模擬下真的長什麼樣由 scripts/gates/browser/combobox-single-path-invariant.mjs 量。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
const FILES = ['Select/select.tsx', 'Combobox/combobox.tsx', 'PeoplePicker/people-picker.tsx']
const problemsOf = (source) => {
  const code = maskComments(source, { kind: 'tsx' })
  return [
    /useIsTouchDevice|pointer:\s*coarse/.test(code) && '依觸控裝置分流',
    /<select[\s>]/.test(code) && '渲染原生 <select>',
  ].filter(Boolean)
}

// 對照組:兩種舊寫法都要抓得到,註解裡提到不算
const controls = [
  ['const isTouch = useIsTouchDevice()', 1],
  ['return <select value={v}>', 1],
  ["const accept = 'image/*'\nconst isTouch = useIsTouchDevice()\n/* 說明 */", 1], // 註解記號在字串裡、違規在後面(BL-817 同族)
  ['// 以前走原生 <select>\n/* useIsTouchDevice */ return <div />', 0],
]
const broken = controls.filter(([source, n]) => problemsOf(source).length !== n)
if (broken.length) { console.error(`✗ 對照組失效:${broken.map(([s]) => s).join(' | ')}`); process.exit(2) }

let failures = 0
for (const file of FILES) {
  const source = readFileSync(join(ROOT, 'packages/design-system/src/components', file), 'utf8')
  for (const problem of problemsOf(source)) { console.error(`✗ ${file}: ${problem}`); failures += 1 }
}
if (failures) process.exit(1)
console.log(`欄位元件單一路徑 PASS(${FILES.length} 支:沒有觸控分流、沒有原生 <select>)`)
