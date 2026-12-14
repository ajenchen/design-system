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

/** macOS 沙箱裡 Node 讀系統憑證時每個行程都會印的環境訊息(不是任何步驟的錯;ci-steps-for-changes 的環境前提判定也讀這一條) */
export const TRUST_SETTINGS_NOISE = /^ERROR: failed to copy trust settings of system certificate-\d+$/
/** 最後幾行一律保留(多數工具把結論與失敗數印在最後) @value-role: output-cap */
export const TAIL_LINES = 15
/** 失敗行底下的段落最多跟幾行(違規清單、stack);超過的印一行「這一段還有 N 行」 @value-role: output-cap */
export const BLOCK_LINES = 60
/** 摘要總行數上限(超過時保留前段與後段的失敗行,中間印省略行數;全文路徑永遠在第一行) @value-role: output-cap — 只限本機給 AI 看的摘要長度,全文照樣寫進檔、CI 照舊印全文,不判通過與否 */
export const MAX_LINES = 400
/** 單行最多幾字(一行 JSON 不吃光整份摘要) @value-role: output-cap */
export const LINE_CHARS = 500

const ESC = String.fromCharCode(27)
const ANSI = new RegExp(`${ESC}\\[[0-9;?]*[ -/]*[@-~]`, 'g')
/** 紅字(SGR 31 / 91):size-limit 等工具的錯誤只用顏色表示 */
const RED_SGR = new RegExp(`${ESC}\\[(?:[0-9;]*;)?(?:31|91)m`)
/** 通過行:開頭是通過記號的行,就算句中寫了「紅」(例:「✓ selftest … 判紅(應紅)」)也不是失敗行 */
const PASS_LEAD = /^\s*(?:✓|✔|✅|☑|ok\b|PASS\b|ⓘ|ℹ)/
const FAILURE_PATTERNS = [
  /[✗✘✖❌🔴🚫⛔]/u,
  /\b(?:FAIL(?:ED|URE|S)?|ERROR|ERR!|FATAL|CRITICAL|BLOCKER|BLOCKED|PANIC|INSTRUMENT-FAIL|MISSING-BUILD|STALE-BUILD|SKIPPED-ENV|BROWSER-REQUIRED)\b/,
  /\b[A-Z]?[a-zA-Z]*(?:Error|Exception)\b(?: \[[A-Z0-9_]+\])?:/,
  /^\s*(?:npm (?:error|ERR!)|error(?: TS\d+)?:|fatal:|panic:)/i,
  /\berror TS\d+:/,
  /^\s*not ok\b/,
  /^::error\b/,
  /Traceback \(most recent call last\)/,
  /\bfail(?:ed|s|ure)?\b/i,
  /\bexit(?: code| status)?[ =]?[1-9]\d*\b/i,
]
/** 中文的失敗字;只有它命中、而整行是在講「應該紅」(自我測試的對照組描述)時不算 */
const CJK_FAILURE = /紅|失敗|未通過|沒通過|不通過|沒過|不符|擋下|量不到|找不到|讀不到|漂移/
const EXPECTED_RED = /(?:應|必須?|會|要|才|就|不得|不會|該|仍|照樣|判)紅|→ ?紅|紅面|紅燈證明|(?:應|必須?)(?:失敗|擋下)/
/** 失敗數為 0 的統計行(「FAIL: 0」「ℹ fail 0」「fails=0」)不是失敗行 */
const ZERO_COUNT = /\b(?:fail(?:ed|s|ures?)?|errors?)\s*[:=]?\s*0\b(?!\.\d)/i

const clip = (text) => (text.length > LINE_CHARS ? `${text.slice(0, LINE_CHARS - 1)}…` : text)
export const plainLine = (raw) => String(raw).replace(ANSI, '').split(ESC).join('').split('\r').filter((part) => part !== '').at(-1) ?? ''

/** 純函式:這一行是不是失敗行(看原始行,紅字也算) */
export function isFailureLine(raw) {
  const line = plainLine(raw)
  if (!line.trim() || TRUST_SETTINGS_NOISE.test(line.trim())) return false
  if (PASS_LEAD.test(line)) return false
  if (RED_SGR.test(String(raw))) return true
  const symbol = FAILURE_PATTERNS[0].test(line)
  if (!symbol && ZERO_COUNT.test(line)) return false
  if (FAILURE_PATTERNS.some((re) => re.test(line))) return true
  return CJK_FAILURE.test(line) && !EXPECTED_RED.test(line)
}

const indentOf = (line) => line.length - line.trimStart().length
const BULLET = /^\s*(?:[-•·▸→*]|\d+[.)]|at |\.\.\.|…|\[)/

/**
 * 純函式:全文 → 摘要。回 { lines(要印的行), total, kept, failureLines(失敗行的原始行號,0 起算), noise, capped }。
 * 保留:每一條失敗行 + 它前一行 + 底下縮排較深 / 列點開頭的段落(最多 BLOCK_LINES 行)+ 最後 TAIL_LINES 行(不算雜訊行)。
 * 雜訊行(TRUST_SETTINGS_NOISE)不保留,只計數;同一行連續重複只留一次並註明次數。
 */
export function summarizeOutput(text, { tailLines = TAIL_LINES, blockLines = BLOCK_LINES, maxLines = MAX_LINES } = {}) {
  const raw = String(text ?? '').replace(/\n$/, '').split('\n')
  const total = raw.length === 1 && raw[0] === '' ? 0 : raw.length
  const plain = raw.map(plainLine)
  const noise = plain.filter((line) => TRUST_SETTINGS_NOISE.test(line.trim())).length
  const keep = new Set()
  const failureLines = []
  for (let i = 0; i < total; i += 1) {
    if (!isFailureLine(raw[i])) continue
    failureLines.push(i)
    keep.add(i)
    // 前一行(測項名稱 / 段落標題);空行與雜訊不算
    for (let j = i - 1; j >= 0; j -= 1) {
      if (!plain[j].trim() || TRUST_SETTINGS_NOISE.test(plain[j].trim())) continue
      keep.add(j)
      break
    }
    // 底下的段落:縮排比失敗行深,或列點開頭(違規清單、stack、diff)
    const base = indentOf(plain[i])
    let taken = 0
    for (let j = i + 1; j < total && taken < blockLines; j += 1) {
      const line = plain[j]
      if (!line.trim()) break
      if (TRUST_SETTINGS_NOISE.test(line.trim())) continue
      if (indentOf(line) <= base && !BULLET.test(line)) break
      keep.add(j)
      taken += 1
    }
  }
  // 最後幾行(不算雜訊行)
  let tailTaken = 0
  for (let i = total - 1; i >= 0 && tailTaken < tailLines; i -= 1) {
    if (TRUST_SETTINGS_NOISE.test(plain[i].trim())) continue
    keep.add(i)
    tailTaken += 1
  }
  let order = [...keep].sort((a, b) => a - b)
  let capped = 0
  if (order.length > maxLines) {
    // 超過上限:前半與後半各留一半,中間印省略(全文路徑在第一行)
    capped = order.length - maxLines
    order = [...order.slice(0, Math.ceil(maxLines / 2)), ...order.slice(order.length - Math.floor(maxLines / 2))]
  }
  const lines = []
  let previous = -1
  let repeat = 0
  const flushRepeat = () => {
    if (repeat > 0) lines.push(`   ⋯(上一行再重複 ${repeat} 次)`)
    repeat = 0
  }
  for (const i of order) {
    if (previous >= 0 && i > previous + 1) {
      flushRepeat()
      const gap = i - previous - 1
      lines.push(`   ⋯ 略 ${gap} 行`)
    } else if (previous >= 0 && plain[i] === plain[previous]) {
      repeat += 1
      previous = i
      continue
    } else flushRepeat()
    lines.push(clip(plain[i]))
    previous = i
  }
  flushRepeat()
  if (previous >= 0 && previous < total - 1) lines.push(`   ⋯ 略 ${total - 1 - previous} 行`)
  return { lines, total, kept: order.length, failureLines, noise, capped }
}

/** 摘要的標頭行(一定含全文路徑) */
export function summaryHeader({ total, kept, failureLines, noise, capped }, { path, label } = {}) {
  const parts = [`${label ? `${label}:` : ''}全文 ${total} 行${path ? `,在 ${path}` : ''}`]
  parts.push(`摘要保留 ${kept} 行(失敗行 ${failureLines.length} 行與其段落 + 最後 ${TAIL_LINES} 行)`)
  if (noise) parts.push(`略過系統憑證雜訊 ${noise} 行`)
  if (capped) parts.push(`超過上限另略 ${capped} 行 —— 讀全文`)
  return `── ${parts.join(';')} ──`
}

/** 純函式:摘要整段(標頭 + 內容行) */
export function formatSummary(text, { path, label, ...options } = {}) {
  const summary = summarizeOutput(text, options)
  return [summaryHeader(summary, { path, label }), ...summary.lines]
}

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
