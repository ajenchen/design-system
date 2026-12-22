#!/usr/bin/env node
// meta-test for audit-story-quality — 注入已知違規(placeholder story name)→ gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const run = () => spawnSync(process.execPath, ['--', 'scripts/gates/static/audit-story-quality.mjs', '--check'], { stdio: 'pipe', encoding: 'utf8' })
let ok = true

// 1) 現況必 PASS
if (run().status !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }

// 2) 注入違規 → 必 FAIL → 還原
//    target = 真 manual story file;把一個真 story name 換成 placeholder「Lorem ipsum」
//    → 命中 gate 的 PLACEHOLDER_PATTERNS(lorem-ipsum,Dim 42)+ Dim 41b mixed-English(拉丁字非白名單)
const target = 'packages/design-system/src/patterns/action-bar/action-bar.stories.tsx'
const orig = readFileSync(target, 'utf8')
try {
  // 找展示頁實際匯出的名稱，不讓文案改寫弄壞反例。
  const mutated = orig.replace(/(^export const \w+[^=\n]*=\s*\{\s*name:\s*)['"][^'"\n]+['"]/m, "$1'Lorem ipsum 佔位文字'")
  if (mutated === orig) { console.error('✗ 注入 anchor 未命中(target 內容漂移,重挑 anchor)'); ok = false }
  else {
    writeFileSync(target, mutated)
    const { status: code, stderr } = run()
    const caught = stderr?.split('\n').some(line => line.includes(target + ':') && line.includes('Lorem ipsum 佔位文字 (lorem-ipsum)'))
    if (code !== 1 || !caught) { console.error('✗ 注入違規後 gate 未 FAIL(detection 失效)'); ok = false }
    else console.log('✓ 注入 placeholder story name 被抓(exit ' + code + ')')
  }
} finally {
  writeFileSync(target, orig)
}

// 2b) 手寫的表格捲動區(BL-780):把一處共用表格(DocTable,自帶 ScrollArea)換回手寫捲動區 → 必 FAIL 並指名該處 → 還原
const tableTarget = 'packages/design-system/src/components/Avatar/avatar.anatomy.stories.tsx'
const tableOrig = readFileSync(tableTarget, 'utf8')
try {
  const mutated = tableOrig.replace(/<DocTable\b[^>]*>/, '<div className="overflow-x-auto" tabIndex={0}><table>')
  if (mutated === tableOrig) { console.error('✗ 手寫捲動區的注入 anchor 未命中'); ok = false }
  else {
    const line = mutated.slice(0, mutated.indexOf('<div className="overflow-x-auto" tabIndex={0}>')).split('\n').length
    writeFileSync(tableTarget, mutated)
    const { status: code, stderr } = run()
    if (code !== 1 || !stderr?.includes(`${tableTarget}:${line} — 手寫捲動區包表格`)) { console.error('✗ 手寫捲動區包表格沒被抓'); ok = false }
    else console.log(`✓ 手寫捲動區包表格被抓(${tableTarget}:${line})`)
  }
} finally {
  writeFileSync(tableTarget, tableOrig)
}

// 3) 還原後必 PASS
if (run().status !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
