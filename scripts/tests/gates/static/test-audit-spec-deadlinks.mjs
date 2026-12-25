#!/usr/bin/env node
// meta-test for audit-spec-deadlinks — 注入死連結 → gate 必 exit 1 → 還原(PNG P4.3 gate-meta-test 家族)
//
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑。
//
// @gate-contract
//   保證: audit-spec-deadlinks.mjs(--check) 在該紅的時候會紅 —— 段落層(2026-12-12 BL-378):注入「檔名對、段名不存在」與「# 錨點不存在」各一行必紅並指名那一行,換成真段名 / 「甲 › 乙」必綠;檔案層:在 patterns/overlay-surface/overlay-surface.spec.md 末尾加一行指向不存在的 spec,閘必須 exit 非 0;注入前與還原後同一支閘都必須 exit 0
//   紅: 現況就紅(repo 已有真違規)、注入後閘仍 exit 0(偵測失效)、或還原後不綠 → 印出是哪一步並 exit 1
//   綠: 三步都照預期時 exit 0;overlay-surface.spec.md 在 finally 寫回原文,不讀時間,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { runGateBaseline } from '../../../lib/gate-selftest-meta.mjs'

const GATE_ARGS = ['scripts/gates/static/audit-spec-deadlinks.mjs', '--check']
const runFull = () => { const r = spawnSync(process.execPath, ['--', ...GATE_ARGS], { stdio: 'pipe', encoding: 'utf8' }); return { code: r.status ?? 1, out: `${r.stdout}${r.stderr}` } }
const run = () => runFull().code
let ok = true

// 1) 現況必 PASS(無死連結)
// CI 只跑這一支:真實原始碼的判定由下面這一次負責,閘的原文輸出照印
runGateBaseline(GATE_ARGS.slice())

// 2) 注入死連結 → 必 FAIL → 還原
//    gate 掃 spec.md 內 `<name>.spec.md` pointer,target 不存在 = 死連結。
//    追加一行指向不存在的 spec.md（非自我引用、無 @deadlink-allow 豁免）→ 觸發 detection。
const target = 'packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md'
const orig = readFileSync(target, 'utf8')
try {
  writeFileSync(target, orig + '\n\n詳見 nonexistent-deadlink-meta-test-target.spec.md。\n')
  const code = run()
  if (code === 0) { console.error('✗ 注入死連結後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 注入死連結被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 2a) 帶路徑的連結要真的到得了(2026-12-22):檔名對、資料夾打錯 → 必紅;相對路徑與從 src 起算的路徑兩種對的寫法 → 必綠
const pathCases = [
  ['資料夾打錯', '詳見 [`dialog.spec.md`](../../components/Dialogs/dialog.spec.md)。', false],
  ['相對路徑', '詳見 [`dialog.spec.md`](../../components/Dialog/dialog.spec.md)。', true],
  ['從 src 起算', '詳見 `components/Dialog/dialog.spec.md`。', true],
]
try {
  for (const [name, line, pass] of pathCases) {
    writeFileSync(target, orig + '\n\n' + line + '\n')
    const { code, out } = runFull()
    const good = pass ? code === 0 : code !== 0 && out.includes('components/Dialogs/dialog.spec.md')
    if (!good) { console.error(`✗ 帶路徑「${name}」:預期${pass ? '綠' : '紅並印出那個路徑'},實得 exit ${code}`); ok = false } else console.log(`✓ 帶路徑「${name}」${pass ? '綠' : '紅'}`)
  }
} finally {
  writeFileSync(target, orig)
}

// 2b) 段落層(2026-12-12 BL-378):檔名對、段名不存在 → 必 FAIL,而且指名注入那一行;同一行換成真的段名(含「甲 › 乙」與內文原句兩種寫法)→ 必 PASS
const lineNo = orig.split('\n').length + 2
const sectionCases = [
  ['段名不存在', '詳見 `../element-anatomy/item-anatomy.spec.md`「這一段從來不存在的段落名」。', false],
  ['# 錨點不存在', '詳見 item-anatomy.spec.md#從來不存在的錨點段落。', false],
  ['真標題', '詳見 `../element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」。', true],
  ['甲 › 乙', '詳見 `../element-anatomy/row-suffix.spec.md`「列尾移除:要不要先確認 › 什麼時候生效」。', true],
  // 同名不只一份的檔(2026-12-25 BL-933):修前一律不判,斷了也綠
  ['同名檔、只寫檔名,段名不存在', '詳見 AGENTS.md「這一段從來不存在的段落名」。', false],
  ['同名檔、帶路徑,段名不存在', '詳見 `skills/bug-fix-rhythm/SKILL.md`「這一段從來不存在的段落名」。', false],
  ['同名檔的真標題,只寫檔名、帶路徑、# 後面接引號', '詳見 AGENTS.md「自主執行 canonical」、`skills/bug-fix-rhythm/SKILL.md`「When to invoke」、AGENTS.md#canonical-decision-authority「Human-only boundaries」。', true],
]
try {
  for (const [name, line, pass] of sectionCases) {
    writeFileSync(target, orig + '\n\n' + line + '\n')
    const { code, out } = runFull()
    const named = out.includes(`overlay-surface.spec.md:${lineNo} →`)
    if (pass ? code !== 0 : code === 0 || !named) { console.error(`✗ 段落層「${name}」:預期${pass ? '綠' : '紅且指名第 ' + lineNo + ' 行'},實得 exit ${code}${pass ? '' : named ? '' : '(沒指名)'}`); ok = false }
    else console.log(`✓ 段落層「${name}」${pass ? '綠' : `紅並指名 overlay-surface.spec.md:${lineNo}`}`)
  }
} finally {
  writeFileSync(target, orig)
}

// 3) 還原後必 PASS
if (run() !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
