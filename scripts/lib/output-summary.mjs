// 冗長輸出先摘要再給 AI 看(BL-495;研究出處 governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md 第 4 節 C3)。
//
// 為什麼:工具輸出一進 context,之後每一次呼叫都要重讀一次(同一份研究 2b / 2c:repo 外日誌 16.2%、跑閘輸出 2.3%、
// release:status 1.1%)。本機給 AI 看的只要「哪裡紅、為什麼紅」與全文的路徑;全文照樣寫進檔,要看再讀。
//
// 誰用(都只 import 本檔,不另寫一份判準):
//   - scripts/gates/static/ci-steps-for-changes.mjs --run(閘 runner):FAIL 那一步印本檔的摘要,取代原本的最後 5 行
//   - packages/design-system/ds-canonical/hooks/tests/run-all.sh(測試 runner):經本檔 CLI 印失敗 suite 的摘要
//   - scripts/tools/release-orchestrator.mjs status(release:status):文字報告預設只印要處理的行(summarizeReleaseReport)
//
// 什麼時候照舊印全文(fullOutputRequested):
//   - CI(環境變數 CI 有值,GitHub Actions 一律設 CI=true):CI 照跑全文判定,日誌與 ci-tail-keep-annotations 的註解都不變;
//     只有本機給 AI 看的輸出改成摘要(研究 C3「拿掉後誰擋」第 1 點)
//   - GOVERNANCE_FULL_OUTPUT=1:本機要看全文(或測試要逐行讀 runner 輸出)時設
//
// M37 三問(摘要會不會藏掉失敗):
// (1) 要保證的性質:摘要裡看得到每一條說明「哪裡紅、為什麼紅」的行(失敗行),而且永遠指得到全文。
// (2) 實際拿來判的值:行的樣子 —— 失敗記號(✗ ❌ 🔴 …)、大寫標記(FAIL / ERROR / INSTRUMENT-FAIL …)、`XxxError:`、`npm error`、
//     `error TS…`、`::error`、紅色 ANSI、中文的「紅 / 失敗 / 未通過」…;失敗行底下縮排較深或列點開頭的整段(違規清單、stack)一起留;
//     再加最後 TAIL_LINES 行(多數工具把結論印在最後)。
// (3) 兩者何時分開:失敗原因寫在一行沒有任何記號、又不在失敗行的段落裡、也不在最後幾行 → 摘要看不到。
//     方向寫明:這種行只會漏在「摘要」,不會漏在判定 —— 結束碼不經本檔,CI 照跑全文;摘要第一行永遠印全文路徑與行數。
//     驗證(BL-495):20 筆已知紅的歷史輸出逐筆人工標出失敗行,摘要全部保住(證據 governance/planning/2026-12-14-bl495-quiet-output-evidence.md);
//     夾具版判定表在 scripts/tests/lib/test-output-summary.mjs。
//
// CLI:node scripts/lib/output-summary.mjs <日誌檔> [--label=<名稱>] —— 印該檔的摘要(run-all.sh 用);檔讀不到 exit 2。

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDirectRun } from './direct-run.mjs'

export * from './failure-lines.mjs'
import { formatSummary, indentOf, isFailureLine, plainLine, summarizeOutput } from './failure-lines.mjs'

/** 這次要不要照舊印全文(CI 照舊;本機設 GOVERNANCE_FULL_OUTPUT=1 也照舊) */
export function fullOutputRequested(env = process.env) {
  return Boolean(env.CI) || env.GOVERNANCE_FULL_OUTPUT === '1'
}

/** 全文寫進暫存檔,回路徑(dir 不給 = 系統暫存目錄底下新開一個) */
export function writeFullOutput(text, { name = 'output.log', dir } = {}) {
  const target = dir ?? mkdtempSync(join(tmpdir(), 'full-output-'))
  mkdirSync(target, { recursive: true })
  const path = join(target, name)
  writeFileSync(path, String(text ?? ''))
  return path
}

// ── release:status 的文字報告(summarizeReleaseReport)──
// 報告每一行開頭的記號就是它的分級(scripts/tools/release-orchestrator.mjs printReport 與 scripts/lib/defense-health.mjs formatDefenseHealthLines):
//   🔴 / 🚫 / ⚠️ / 🔔 / ✗ = 要處理或量不到;ⓘ / ✓ = 資訊。五步的狀態行(`pr-checks  complete (AUTO)`)與 repo / 版號那一行永遠印。
// 要處理的行底下縮排更深的子行一起印(例:🚫 發現底下逐條列的待辦鍵 —— 要寫進 items.json evidence 的就是那幾個字);
// 資訊行只計數。M37:分級看的是記號本身,報告的記號換了這裡就會把新記號當資訊 —— 所以未知記號一律當「要處理」印出來(寧多不漏)。
const ACTION_MARK = /^\s*(?:🔴|🚫|⚠️|⚠|🔔|✗|❌)/u
const INFO_MARK = /^\s*(?:ⓘ|✓|·)/u
const STEP_LINE = /^(?:pr-checks|merge|publish|readback|consumer)\s+\S+ \(\S+\)$/

/** 純函式:release:status 的文字報告(行陣列)→ { lines, info(只計數的資訊行數), total } */
export function summarizeReleaseReport(reportLines) {
  const lines = []
  let info = 0
  let parentIndent = null // 目前在印的「要處理」行的縮排;子行縮排比它深就跟著印
  let skipIndent = null   // 目前在略的資訊行的縮排;子行縮排比它深就跟著略
  reportLines.forEach((line, index) => {
    const indent = indentOf(line)
    if (index === 0 || STEP_LINE.test(line)) { lines.push(line); parentIndent = null; skipIndent = null; return }
    if (parentIndent !== null && indent > parentIndent && !ACTION_MARK.test(line) && !INFO_MARK.test(line)) { lines.push(line); return }
    if (skipIndent !== null && indent > skipIndent && !ACTION_MARK.test(line)) { info += 1; return }
    parentIndent = null
    skipIndent = null
    if (INFO_MARK.test(line)) { info += 1; skipIndent = indent; return }
    // 要處理的行,或認不得記號的行(寧多不漏)
    lines.push(line)
    parentIndent = indent
  })
  return { lines, info, total: reportLines.length }
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const file = args.find((arg) => !arg.startsWith('--'))
  const label = args.find((arg) => arg.startsWith('--label='))?.slice('--label='.length)
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    console.error(`output-summary:讀不到日誌 ${file ?? '(沒給路徑)'}:${error?.message ?? error}`)
    process.exit(2)
  }
  for (const line of formatSummary(text, { path: file, label })) console.log(line)
}
