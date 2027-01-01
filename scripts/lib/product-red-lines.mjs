/**
 * 一份失敗輸出裡「不是沒量到」的紅行。只要有一行,這份輸出就有裁決,不得當成「沒量到」去重跑或略過。
 *
 * 為什麼(2026-12-30):讀「沒量到」標記的工具原本只問「有沒有標記」。同一步裡一支印 INSTRUMENT-FAIL、另一支是產品真的紅時,
 * 標記替產品紅作保 —— 偶發的產品紅第二次綠就被放過。所以要反過來問:紅的行裡有沒有任何一行沒說自己是沒量到。
 *
 * 規則(與 .github/workflows/ci-instrument-rerun.yml「判」那一步的 awk 同一套;那支不簽出程式,不能 import 這裡,
 * infra/governance/test/ci-workflow-scope.test.mjs 拿同一張表同時驗兩邊):
 *   - 紅行 = 去掉縮排後以 ✗ / ❌ / ✖ / ✘ / 「not ok 」/ 「FAIL」/ 「AssertionError」開頭;
 *   - 帶沒量到字樣(INSTRUMENT-FAIL 或「儀器失效」)的不算,ci-parallel-lines 結尾代印的「✗ 結束碼 N:指令」不算(每一支已經逐支判過);
 *   - 「⏱ N 秒,結束碼 0:」= 那一支過了:它印的 ✗ 是對照組在示範,不算;
 *   - PASSED_SO_FAR_LINE = 前面的指令都過了(`bash -e` 走得到這一行就是),在它之前的 ✗ 不算。
 * 分不清是不是對照組在示範的 ✗ 一律算紅(寧可不重跑)。
 */
import { stripVTControlCharacters } from 'node:util'

export const PASSED_SO_FAR_LINE = '▶▶ 前面的指令都過了'
export const NOT_MEASURED = /INSTRUMENT-FAIL|儀器失效/
const RED_LINE = /^(?:✗|❌|✖|✘|not ok |FAIL([: ]|$)|AssertionError)/
const PART_START = /^▶ [a-z]+ /
const PART_PASSED = /^⏱ [0-9]+ 秒,結束碼 0:/
const PART_FAILED = /^⏱ [0-9]+ 秒,結束碼 [0-9]+:/
const REPRINT = /^✗ 結束碼 [0-9]+:/

/** @param {string} text @param {{ notMeasured?: RegExp }} [options] notMeasured = 呼叫端認的沒量到字樣(預設只有標記與「儀器失效」) */
export function productRedLines(text, { notMeasured = NOT_MEASURED } = {}) {
  let settled = [], open = [], parts = false
  for (const raw of stripVTControlCharacters(String(text)).split('\n')) {
    const line = raw.trim()
    if (line === PASSED_SO_FAR_LINE) { settled = []; open = []; continue }
    if (PART_START.test(line)) { if (parts) settled.push(...open); parts = true; open = []; continue }
    if (PART_PASSED.test(line)) { open = []; continue }
    if (PART_FAILED.test(line)) { settled.push(...open); open = []; continue }
    if (RED_LINE.test(line) && !REPRINT.test(line) && !NOT_MEASURED.test(line) && !notMeasured.test(line)) open.push(line)
  }
  return [...settled, ...open]
}

/** 讀的人看得到的尾巴:代印失敗輸出時印最後這麼多行(ds-range-latest-root) */
export const TAIL_LINES = 40

/**
 * 這份輸出的紅全部都是沒量到:有一行宣告,而且沒有任何別的紅行。
 * 宣告 = 提到標記的紅行,或最後 TAIL_LINES 行裡提到標記的非通過行。更早、又不是紅行的那種只是途中提了一下
 * (例:印完提示、重試之後才以 TypeError 當掉)—— 那一趟的紅不是它說的,不替它作保。
 */
export const onlyNotMeasured = (text) => {
  const lines = stripVTControlCharacters(String(text)).split('\n')
  const declared = lines.some((raw, i) => {
    const line = raw.trim()
    return /INSTRUMENT-FAIL/.test(line) && (RED_LINE.test(line) || (i >= lines.length - TAIL_LINES && !/^(?:✓|✅|✔|ok )/.test(line)))
  })
  return declared && productRedLines(text).length === 0
}

/**
 * 量到一半打不開時,先印已經量到的不對,再印沒量到(BL-1554):只印沒量到 = 產品的錯被當成儀器問題重跑,第二次剛好綠就放過。
 * @param {string} message 沒量到什麼 @param {string[]} reds 已經量到的不對 @returns {number} 結束碼
 */
export function reportNotMeasured(message, reds = []) {
  for (const red of reds) console.error(`✗ ${red}`)
  if (reds.length) console.error(`✗ 上面 ${reds.length} 項是中斷前就量到的不對`)
  console.error(`✗ INSTRUMENT-FAIL ${message}`)
  return 1
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const complete = (good, measured) => !isRecord(good) || !isRecord(measured) || Object.keys(good).every((key) => key in measured && complete(good[key], measured[key]))
/**
 * 中斷時的量測結果 → 判定函式看得懂的一整份:量完的那幾段用量到的,沒量到的用好樣本補(不會因為沒量到而亂紅)。
 * 一段裡面只有各自獨立的小格 → 逐格看;還有別的值(小格要跟它比)→ 整段量完才算,量一半的不判。
 */
export function measuredSoFar(good, measured) {
  return Object.fromEntries(Object.keys({ ...good, ...measured }).map((key) => {
    const [want, got] = [good[key], measured?.[key]]
    if (!(key in (measured ?? {}))) return [key, want]
    if (complete(want, got)) return [key, got]
    return [key, Object.values(want).every(isRecord) ? measuredSoFar(want, got) : want]
  }))
}
