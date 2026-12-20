// scripts/lib/output-summary.mjs 的判定表與對照組(BL-495)。不連網、不起瀏覽器,約 1 秒。
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#Meta-Pattern 預警 「截斷是假陰性」 sha:2791591885b3
// @implements-reviewed 2026-12-20: 這段又因 M20 那一列拿掉兩個沿革括號(開場固定載入 A6 超限,0.1.0-beta.168 合回點 mp-ci5)而變;「截斷是假陰性」那一句沒變,本測試的判定不用改
// @implements-reviewed 2026-12-20: 這段因 M20 那一列 Sub-rule M33 的 Rule 句把「WARN + next-turn inject(stop_self_audit.sh Mechanism 11;提醒寫在功能狀態、下一回合注入,不需遙測)」改成「寫的當下自查:真 prereq 寫出缺的 deliverable,否則照做」而變(機器只留 Mechanism 11b;0.1.0-beta.168 hook3b,BL-760);M10「截斷是假陰性」那一句沒變,本測試的判定不用改
//   摘要不得截掉失敗行:20 筆已知紅的夾具形狀逐筆驗失敗行全保住,對照組「最後 5 行」看不到原因必紅。
// @implements-reviewed 2026-12-15: 這段在 0.1.0-beta.165 合回 main 時因本分支 BL-494 甲(12 句寫明由哪支擋的句子搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向)而變;M10「截斷是假陰性」那句沒動,本檔判定不用改
// @implements-reviewed 2026-12-15: M10「掃描不得截斷」那一句把「rg 必加 `--no-ignore`」改成「rg 必加 `-uu`」(rg 預設也不讀 .claude / .agents / .codex 等隱藏目錄,盤讀者會漏;BL-535),只換旗標、要求沒變;「截斷是假陰性」那一句沒變,本測試的判定不用改
// 20 筆真實紅輸出的逐筆量測在 governance/planning/2026-12-14-bl495-quiet-output-evidence.md;這裡是夾具版,守住同一組形狀。
import assert from 'node:assert/strict'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import test from 'node:test'
import {
  formatSummary, fullOutputRequested, isFailureLine, summarizeOutput, summarizeReleaseReport, TRUST_SETTINGS_NOISE, writeFullOutput,
} from '../../lib/output-summary.mjs'

const ESC = String.fromCharCode(27)
const filler = (n, word = '填充') => Array.from({ length: n }, (_, i) => `${word} ${i + 1}`)

test('失敗行判定表:記號 / 大寫標記 / XxxError: / npm error / TS 錯 / ::error / 紅字 / 中文失敗字 → 是;通過行、失敗數 0、對照組描述、雜訊 → 不是', () => {
  const yes = [
    '✗ release-notes-coverage:2 筆',
    '❌ repository-hygiene-invariant FAIL(14;profile=authority):',
    'INSTRUMENT-FAIL:4 格子行程結果不合 hook 輸出合約',
    '  [CRITICAL] GOV-SNAPSHOT-001 (governance/generated/PROVENANCE.md): Generated file content differs',
    "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
    "Error: Cannot find module '/x/y.mjs'",
    'npm error Lifecycle script `build` failed with error:',
    "src/App.tsx(55,8): error TS2307: Cannot find module '@qijenchen/design-system'",
    '::error title=Verify fan-in::讀不到 needs',
    `  ${ESC}[31mSize Limit can’t find files at packages/design-system/dist/x.js${ESC}[39m`,
    'not ok 3 - 排序',
    '這一步沒過:期望 3 實得 2',
  ]
  const no = [
    '✓ selftest「放不下卻沒有停點」→ 判紅(應紅)',
    '✅ 突變 end-drops-position:紅 DESTINATION',
    'PASS  弄壞:id 重複 → 紅(BL-001: id 重複)',
    'Scanned: 84 units   FAIL: 0',
    'ℹ fail 0',
    '   · 對照組:拿掉分類表一類 → 紅面約 66 秒',
    'ERROR: failed to copy trust settings of system certificate-25291',
    '量測完成:12 格',
    '',
  ]
  for (const line of yes) assert.equal(isFailureLine(line), true, `應判失敗行:${line}`)
  for (const line of no) assert.equal(isFailureLine(line), false, `不應判失敗行:${line}`)
})

test('摘要保住失敗行與底下的違規清單;對照組:舊的「最後 5 行」漏掉清單前段', () => {
  const lines = [
    ...filler(40, '前段'),
    '❌ repository-hygiene-invariant FAIL(6):',
    ...Array.from({ length: 6 }, (_, i) => `   - R6 scripts/zz-${i}.mjs: orphan:no execution surface references it`),
    '本機家目錄路徑(R10):掃 4485 個文字檔',
    ...filler(30, '後段'),
  ]
  const text = `${lines.join('\n')}\n`
  const { lines: kept, failureLines, total } = summarizeOutput(text)
  assert.equal(total, lines.length)
  assert.deepEqual(failureLines, [40])
  for (let i = 0; i < 6; i += 1) assert.ok(kept.includes(`   - R6 scripts/zz-${i}.mjs: orphan:no execution surface references it`), `清單第 ${i + 1} 項要在摘要裡`)
  assert.ok(kept.includes('前段 40'), '失敗行前一行(段落標題)要在')
  assert.ok(!kept.includes('前段 1'), '前段填充不在')
  assert.ok(kept.includes('後段 30'), '最後幾行在')
  assert.ok(kept.some((line) => /⋯ 略 \d+ 行/.test(line)), '省略處要標行數')
  // 對照組:ci-steps-for-changes --run 修前只印最後 5 行 —— 違規清單與 ❌ 那一行都看不到
  const oldTail = text.trimEnd().split('\n').slice(-5)
  assert.ok(!oldTail.some((line) => line.includes('R6') || line.includes('❌')), '對照組前提:最後 5 行確實看不到原因')
})

test('雜訊行不保留、只計數;重複行合併;最後幾行不算雜訊', () => {
  const noise = 'ERROR: failed to copy trust settings of system certificate-25291'
  assert.ok(TRUST_SETTINGS_NOISE.test(noise))
  const lines = [...Array(50).fill(noise), '✗ STALE-BUILD:x.css 比 storybook-static 新', ...Array(20).fill(noise)]
  const summary = summarizeOutput(lines.join('\n'))
  assert.equal(summary.noise, 70)
  assert.ok(summary.lines.includes('✗ STALE-BUILD:x.css 比 storybook-static 新'))
  assert.ok(!summary.lines.includes(noise), '雜訊一行都不印')
  const repeated = summarizeOutput(['✗ a', '✗ a', '✗ a', '尾'].join('\n'))
  assert.deepEqual(repeated.lines.slice(0, 2), ['✗ a', '   ⋯(上一行再重複 2 次)'])
})

test('超過上限:前後各留一半、標頭寫明另略幾行;全文路徑永遠在第一行', () => {
  const lines = Array.from({ length: 900 }, (_, i) => `✗ 第 ${i + 1} 格紅`)
  const summary = summarizeOutput(lines.join('\n'), { maxLines: 100 })
  assert.equal(summary.capped, 800)
  assert.ok(summary.lines.includes('✗ 第 1 格紅') && summary.lines.includes('✗ 第 900 格紅'))
  const formatted = formatSummary(lines.join('\n'), { path: '/tmp/x.log', maxLines: 100 })
  assert.match(formatted[0], /全文 900 行,在 \/tmp\/x\.log/)
  assert.match(formatted[0], /超過上限另略 800 行 —— 讀全文/)
})

test('release:status 報告:五步與要處理的行(含子行)照印、資訊行(含子行)只計數、認不得的記號照印', () => {
  const report = [
    'ajenchen/design-system v0.1.0-beta.162',
    'pr-checks  complete (AUTO)',
    'merge      complete (AUTO)',
    '   ⓘ 這一版**不會改變任何畫面**',
    '   🔴 Bundle Size(a11y-and-size.yml):2026-12-12 failure',
    '        ✗ Monitor bundle size drift:failure',
    '        https://github.com/ajenchen/design-system/actions/runs/1',
    '   ⓘ 凍結名單到期:只准縮的名單 39 份,過期 0 份',
    '      · scripts/data/x.json#entries:3 筆,到期 2027-03-07',
    '      · scripts/data/y.json#entries:0 筆,到期 2027-03-07',
    '   🚫 發現 15 項:有未結待辦點名 14 項、沒有 1 項 —— release:auto 不合併',
    '      defense-health/skill-due/governance-health:/governance-health 到期',
    '   ★ 以後新加的記號',
  ]
  const { lines, info, total } = summarizeReleaseReport(report)
  assert.equal(total, report.length)
  assert.equal(info, 4)
  for (const must of [0, 1, 2, 4, 5, 6, 10, 11, 12]) assert.ok(lines.includes(report[must]), `要印:${report[must]}`)
  for (const skip of [3, 7, 8, 9]) assert.ok(!lines.includes(report[skip]), `只計數:${report[skip]}`)
})

test('全文寫進檔;CI 或 GOVERNANCE_FULL_OUTPUT=1 照舊全文', () => {
  const path = writeFullOutput('一\n二\n', { name: 'probe.log' })
  try {
    assert.ok(existsSync(path))
    assert.equal(readFileSync(path, 'utf8'), '一\n二\n')
  } finally {
    rmSync(dirname(path), { recursive: true, force: true })
  }
  assert.equal(fullOutputRequested({}), false)
  assert.equal(fullOutputRequested({ CI: 'true' }), true)
  assert.equal(fullOutputRequested({ GOVERNANCE_FULL_OUTPUT: '1' }), true)
  assert.equal(fullOutputRequested({ GOVERNANCE_FULL_OUTPUT: '0' }), false)
})
