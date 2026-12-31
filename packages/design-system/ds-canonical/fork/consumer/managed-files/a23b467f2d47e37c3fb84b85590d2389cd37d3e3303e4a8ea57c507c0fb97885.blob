// 冗長輸出挑出失敗行(純函式,不 import 任何東西)。判準與三問住 scripts/lib/output-summary.mjs 檔頭,那支照舊轉出這裡的全部名字。
// 獨立一支的理由:共用安裝驗證(registry-install-runner.mjs)要用同一份判準,它會出貨到產品 repo,出貨的檔不能帶出沒出貨的依賴。
// 只決定印哪幾行,不參與任何判定。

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

export const indentOf = (line) => line.length - line.trimStart().length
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
