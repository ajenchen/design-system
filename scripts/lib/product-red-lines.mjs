/**
 * @takes-over packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「儀器自己宣告「不是被測物」的也是沒量到:閘印 INSTRUMENT-FAIL、照樣紅,不算過也不默默放行;同一輪 CI 只有這種紅時由 `.github/workflows/ci-instrument-rerun.yml` 在另一台 runner 重跑一次,判準不動。」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「儀器自己宣告「不是被測物」的也是沒量到:閘印 INSTRUMENT-FAIL、照樣紅,不算過也不默默放行」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「同一輪 CI 只有這種紅時」
 * 真正決定要不要重跑的是 .github/workflows/ci-instrument-rerun.yml;這支是同一套判法的 JS 版,只供本機與各支檢查判自己的輸出;測試拿同一張表對兩邊。
 *
 * 一份失敗輸出裡「不是沒量到」的紅行。只要有一行,這份輸出就有裁決,不得當成「沒量到」去重跑或略過。
 *
 * 為什麼(2026-12-30):讀「沒量到」標記的工具原本只問「有沒有標記」。同一步裡一支印 INSTRUMENT-FAIL、另一支是產品真的紅時,
 * 標記替產品紅作保 —— 偶發的產品紅第二次綠就被放過。所以要反過來問:紅的行裡有沒有任何一行沒說自己是沒量到。
 *
 * 規則(與 .github/workflows/ci-instrument-rerun.yml「判」那一步的 awk 同一套;那支不簽出程式,不能 import 這裡,
 * infra/governance/test/ci-workflow-scope.test.mjs 拿同一張表同時驗兩邊):
 *   - 紅行 = 去掉縮排後以 ✗ / ❌ / ✖ / ✘ / 「not ok 」/ 「FAIL」/ 「AssertionError」開頭;
 *   - 帶沒量到字樣(INSTRUMENT-FAIL 或「儀器失效」)的不算,ci-parallel-lines 結尾「✗ 結束碼 N:指令」那一行與它底下代印的最後幾行不算(每一支已經逐支判過);
 *   - 「⏱ N 秒,結束碼 0:」= 那一支過了:它印的 ✗ 是對照組在示範,不算;
 *   - 「── 突變 …」之後縮排的 ✗ = 故意弄壞的那一趟印的:工具逐列對過、不多不少(那一趟印了「→ 剛好紅了該紅的 N 列」,
 *     或整段印了「✓ …各自剛好紅了該紅的列」)就不算(BL-1628:有對照組的那幾格以前永遠不會自動重跑);現行原始碼那一趟、多紅或少紅的突變、沒有縮排的 ✗ 照算;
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
const TRIP_START = /^── /
const MUTANT_TRIP = /^── 突變 /
const MUTANT_EXACT = /^→ 剛好紅了該紅的 [0-9]+ 列$/
const ALL_MUTANTS_EXACT = /^✓ .*各自剛好紅了該紅的(?:列|格)/
const REPRINT = /^✗ 結束碼 [0-9]+:/

/** @param {string} text @param {{ notMeasured?: RegExp }} [options] notMeasured = 呼叫端認的沒量到字樣(預設只有標記與「儀器失效」) */
export function productRedLines(text, { notMeasured = NOT_MEASURED } = {}) {
  let settled = [], open = [], mutants = [], mutant = [], parts = false, inPart = false, reprint = false, mutantTrip = false
  const clear = () => { open = []; mutants = []; mutant = []; mutantTrip = false }
  const settle = () => { settled.push(...open, ...mutants, ...mutant); clear() }
  for (const raw of stripVTControlCharacters(String(text)).split('\n')) {
    const line = raw.trim()
    if (line === PASSED_SO_FAR_LINE) { settled = []; clear(); continue }
    if (PART_START.test(line)) { if (parts) settle(); parts = true; inPart = true; reprint = false; clear(); continue }
    if (PART_PASSED.test(line)) { clear(); inPart = false; continue }
    if (PART_FAILED.test(line)) { settle(); inPart = false; continue }
    if (parts && !inPart && REPRINT.test(line)) reprint = true
    if (reprint) continue
    if (TRIP_START.test(line)) { mutants.push(...mutant); mutant = []; mutantTrip = MUTANT_TRIP.test(line); continue }
    if (mutantTrip && MUTANT_EXACT.test(line)) { mutant = []; mutantTrip = false; continue }
    if (ALL_MUTANTS_EXACT.test(line)) { mutants = []; mutant = []; mutantTrip = false; continue }
    if (RED_LINE.test(line) && !REPRINT.test(line) && !NOT_MEASURED.test(line) && !notMeasured.test(line)) (mutantTrip && /^\s/.test(raw) ? mutant : open).push(line)
  }
  return [...settled, ...open, ...mutants, ...mutant]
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
const fill = (good, measured) => (isRecord(good) && isRecord(measured) ? Object.fromEntries(Object.keys({ ...good, ...measured }).map((key) => [key, key in measured ? fill(good[key], measured[key]) : good[key]])) : measured)
/**
 * 量到一半打不開時,已經量到的不對有哪些。同一份量測判兩次:沒量到的格一次用好樣本補、一次留空;兩次都說的同一句,才跟沒量到的無關。
 * 不猜「這一段量完了沒」:猜錯就把已經量到的紅丟掉(2027-01-01 核對,六種)。
 * @param {(m: object) => string[]} judge @param {object} good 好樣本 @param {object} measured
 */
export function redsSoFar(judge, good, measured) {
  const whole = judge(fill(good, measured))
  let bare
  try { bare = new Set(judge({ ...good, ...measured })) } catch { return whole } // 留空那次判不下去:寧可多印,不可少印
  return whole.filter((red) => bare.has(red))
}

/** 壞樣本只留壞的那幾格。一段裡全是獨立的小格才往下拆;混著別的值 = 一次量完的,整段留。整格都是數字的是座標,不算小格 */
const isCell = (value) => isRecord(value) && !Object.values(value).every((v) => typeof v === 'number')
const onlyBad = (good, bad) => Object.fromEntries(Object.entries(bad).filter(([key, value]) => value !== good[key] && (value === undefined || JSON.stringify(value) !== JSON.stringify(good[key])))
  .map(([key, value]) => [key, isRecord(value) && isRecord(good[key]) && Object.values(value).every(isCell) ? onlyBad(good[key], value) : value]))

/**
 * redsSoFar 在這支檢查上成不成立(--selftest 用):好樣本拿掉任何一格都不得紅;判定表每一種壞法只剩壞的那一格(同一段的其他格都還沒量)也要紅。
 * @param {[string, object, boolean][]} table [名稱, 樣本, 該不該綠] @returns {string[]}
 */
export function soFarProblems(judge, good, table) {
  const problems = []
  const drop = (node, [key, ...rest]) => Object.fromEntries(Object.entries(node).filter(([k]) => k !== key || rest.length).map(([k, v]) => [k, k === key ? drop(v, rest) : v]))
  const paths = (node) => Object.entries(node).flatMap(([key, value]) => [[key], ...(isRecord(value) ? paths(value).map((rest) => [key, ...rest]) : [])])
  for (const path of paths(good)) {
    const reds = redsSoFar(judge, good, drop(good, path))
    if (reds.length) problems.push(`沒量到 ${path.join('.')} 就亂紅:${reds[0]}`)
  }
  for (const [name, bad] of table.filter(([, , green]) => !green)) {
    const measured = onlyBad(good, bad)
    if (!redsSoFar(judge, good, measured).length) problems.push(`已經量到「${name}」,後面打不開就看不到`)
  }
  return problems
}
