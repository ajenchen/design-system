#!/usr/bin/env node
// meta-test for naming-structure-invariant — 注入已知違規 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
// R1–R3 是純結構謂詞(掃 packages/design-system/src/components 的資料夾/檔名),注入 = 臨時建一個違 R2 的檔名;
// R4 看會發到產品的檔的內容(名字以小寫 t 開頭、緊接大寫字母),注入 = 在出貨的 src 與範本各臨時建一個帶這種名字的檔(要紅),
// 再建一個不出貨的 .test.ts(package.json files 排除,要綠)。全部 finally 刪除還原。
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync, rmSync } from 'node:fs'

const runFull = () => spawnSync(process.execPath, ['--', 'scripts/gates/static/naming-structure-invariant.mjs'], { stdio: 'pipe' })
const run = () => runFull().status ?? 1
let ok = true

// 1) 現況必 PASS
if (run() !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL(repo 已有真實命名違規,請先清乾淨)'); process.exit(1) }
console.log('✓ baseline PASS')

// 2) 注入違規 → 必 FAIL → 還原
//    在既有元件目錄丟一個大寫開頭檔名 → 觸 R2「檔名非 kebab-case」(regex /^_?[a-z0-9][a-z0-9.-]*$/ 拒大寫首字)
const target = 'packages/design-system/src/components/Button/ZZ-meta-test-BAD.tsx'
if (existsSync(target)) { console.error('✗ 注入目標已存在,拒絕覆蓋:' + target); process.exit(1) }
try {
  writeFileSync(target, '// temporary meta-test injection — should be removed by finally\nexport {}\n')
  const code = run()
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(R2 detection 失效)'); ok = false }
  else console.log('✓ 注入違規被抓(exit ' + code + ')')
} finally {
  if (existsSync(target)) rmSync(target)
}

// 2b) R4:出貨檔裡的名字以小寫 t 開頭、緊接大寫字母 → 必 FAIL 且指名該檔;不出貨的檔 → 不報
const r4 = [
  ['packages/design-system/src/components/Button/zz-meta-test-name-prefix.ts', 'export const tBad = 1\n', true],
  ['template/ds-product-template/zz-meta-test-name-prefix.md', 'Use `tBad` here.\n', true],
  ['packages/design-system/src/components/Button/zz-meta-test-name-prefix.test.ts', 'export const tBad = 1\n', false],
]
for (const [file, body, shipped] of r4) {
  if (existsSync(file)) { console.error('✗ 注入目標已存在,拒絕覆蓋:' + file); process.exit(1) }
  try {
    writeFileSync(file, body)
    const r = runFull()
    const named = String(r.stderr).includes(`R4 `) && String(r.stderr).includes(file)
    if (shipped && !(r.status !== 0 && named)) { console.error(`✗ R4 出貨檔注入沒被指名(${file},exit ${r.status})`); ok = false }
    else if (!shipped && r.status !== 0) { console.error(`✗ R4 不出貨的檔被誤報(${file})`); ok = false }
    else console.log(shipped ? `✓ R4 出貨檔注入被指名(${file})` : `✓ R4 不出貨的檔不報(${file})`)
  } finally {
    if (existsSync(file)) rmSync(file)
  }
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS(臨時檔未清乾淨?)'); process.exit(1) }
console.log('✓ 還原後 PASS')
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
