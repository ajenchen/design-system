import { createHash } from 'node:crypto'
import { compareUtf8Bytes } from './provider-lifecycle.mjs'

function fail(message) {
  throw new Error(`a11y audit gate blocked:${message}`)
}

/**
 * 分片(2026-12-01 BL-046):`--gate --shard=<k>/<n>` 只掃「story id 的 sha256 前 8 碼 mod n === k」那一片,判定也只對那一片的基線
 *(故事清單與指紋都切同一片)。切法只看 story id 本身、不看它在清單裡的位置 —— 新增 / 刪掉一則不會讓其他則換片,
 * 所以「每一片各自對上基線的那一片」的聯集 = 全掃對上整份基線(多的 / 少的那一則一定落在某一片、那一片紅)。
 * 只准跟 --gate 一起用;--baseline-write 一律全掃(寫基線要整份)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「全掃 1077 秒,同一個 job 其餘準備 2–7 分(CI,2026-12-01 前四輪);切到 8 片時每片只掃約 135 秒,已經跟準備一樣短,再切只是重複準備(數字讀自 ci.yml 註解,位置是 AI 推導)」
export const A11Y_SHARD_MAX = 8
export function a11yShardIndex(storyId, n) {
  validateStoryId(storyId)
  if (!Number.isSafeInteger(n) || n < 1 || n > A11Y_SHARD_MAX) fail(`shard count must be 1..${A11Y_SHARD_MAX}`)
  return Number.parseInt(createHash('sha256').update(storyId).digest('hex').slice(0, 8), 16) % n
}

/** Closed CLI grammar: enforcement/baseline modes always scan the complete Storybook corpus(--gate 可另帶 --shard,見 a11yShardIndex). */
export function parseA11yAuditArgs(argv) {
  if (!Array.isArray(argv) || argv.some(argument => typeof argument !== 'string')) fail('argv must be a string array')
  const parsed = { limit: 0, tag: null, verbose: false, gate: false, writeBaseline: false, newOnly: false, shard: null }
  const seen = new Set()
  for (const argument of argv) {
    let key
    if (['--verbose', '--gate', '--baseline-write', '--new-only'].includes(argument)) key = argument
    else if (argument.startsWith('--story=')) key = '--story'
    else if (argument.startsWith('--tag=')) key = '--tag'
    else if (argument.startsWith('--shard=')) key = '--shard'
    else fail(`unknown argument:${argument}`)
    if (seen.has(key)) fail(`duplicate argument:${key}`)
    seen.add(key)

    if (argument === '--verbose') parsed.verbose = true
    else if (argument === '--gate') parsed.gate = true
    else if (argument === '--baseline-write') parsed.writeBaseline = true
    else if (argument === '--new-only') parsed.newOnly = true
    else if (key === '--shard') {
      const match = /^([0-9])\/([1-9])$/.exec(argument.slice('--shard='.length))
      const k = match ? Number(match[1]) : NaN
      const n = match ? Number(match[2]) : NaN
      if (!match || n > A11Y_SHARD_MAX || k >= n) fail(`invalid shard:${argument.slice('--shard='.length)}(要 <k>/<n>,0 ≤ k < n ≤ ${A11Y_SHARD_MAX})`)
      parsed.shard = Object.freeze({ k, n })
    } else if (key === '--story') {
      const value = argument.slice('--story='.length)
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) fail(`invalid story limit:${value}`)
      parsed.limit = Number(value)
    } else {
      const value = argument.slice('--tag='.length)
      if (!value || /[\0\r\n]/.test(value)) fail('tag must be a non-empty single-line value')
      parsed.tag = value
    }
  }
  if (parsed.gate && parsed.writeBaseline) fail('--gate and --baseline-write are mutually exclusive')
  if ((parsed.gate || parsed.writeBaseline) && (parsed.limit > 0 || parsed.tag !== null)) {
    fail('gate and baseline-write modes must scan the complete unfiltered story corpus')
  }
  if (parsed.newOnly && !parsed.writeBaseline) fail('--new-only is only allowed with --baseline-write')
  if (parsed.shard && !parsed.gate) fail('--shard is only allowed with --gate (baseline-write and spot checks scan without shards)')
  return Object.freeze(parsed)
}

/** Scan transport/render failures are blockers in baseline-write, regression, and severity modes. */
export function evaluateA11yScanIntegrity(violationsByStory) {
  createA11yFingerprintMap(violationsByStory)
  const auditErrors = Object.entries(violationsByStory)
    .filter(([, violations]) => violations.some(violation => violation.id === 'audit-error'))
    .map(([storyId]) => storyId)
    .sort()
  return { ok: auditErrors.length === 0, auditErrors }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function positiveInteger(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) fail(`${label} must be a positive safe integer`)
  return value
}

function nonNegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) fail(`${label} must be a non-negative safe integer`)
  return value
}

function fingerprintKey(storyId, ruleId) {
  if (typeof storyId !== 'string' || !storyId || storyId.includes('|') || /[\0\n\r]/.test(storyId)) {
    fail('story id must be a non-empty delimiter-safe string')
  }
  if (typeof ruleId !== 'string' || !ruleId || ruleId.includes('|') || /[\0\n\r]/.test(ruleId)) {
    fail(`${storyId} rule id must be a non-empty delimiter-safe string`)
  }
  return `${storyId}|${ruleId}`
}

function validateStoryId(storyId, label = 'story id') {
  if (typeof storyId !== 'string' || !storyId || storyId.includes('|') || /[\0\n\r]/.test(storyId)) {
    fail(`${label} must be a non-empty delimiter-safe string`)
  }
  return storyId
}

/** Canonical corpus identity used by both baseline writes and regression checks. */
export function createA11yStoryCorpus(storyIds) {
  if (!Array.isArray(storyIds)) fail('scannedStoryIds must be an array')
  const normalized = storyIds.map((storyId, index) => validateStoryId(storyId, `scannedStoryIds[${index}]`)).sort()
  if (normalized.length === 0) fail('scannedStoryIds must not be empty')
  for (let index = 1; index < normalized.length; index += 1) {
    if (normalized[index] === normalized[index - 1]) fail(`duplicate scanned story id:${normalized[index]}`)
  }
  return Object.freeze({
    storyIds: Object.freeze(normalized),
    storyIdsSha256: createHash('sha256').update(JSON.stringify(normalized)).digest('hex'),
  })
}

/**
 * Collapse axe violations to the governed baseline key:
 * `storyId|ruleId -> violating node count`.
 *
 * Infrastructure scan errors stay visible to the caller but are deliberately
 * outside the WCAG regression fingerprint, matching the production gate's
 * documented policy.
 */
export function createA11yFingerprintMap(violationsByStory) {
  if (!isRecord(violationsByStory)) fail('violationsByStory must be an object')
  const fingerprints = new Map()
  for (const [storyId, violations] of Object.entries(violationsByStory)) {
    if (!Array.isArray(violations)) fail(`${storyId} violations must be an array`)
    for (const [index, violation] of violations.entries()) {
      if (!isRecord(violation)) fail(`${storyId} violation ${index} must be an object`)
      const key = fingerprintKey(storyId, violation.id)
      positiveInteger(violation.nodes, `${key} nodes`)
      if (violation.id === 'audit-error') continue
      fingerprints.set(key, (fingerprints.get(key) || 0) + violation.nodes)
    }
  }
  return Object.fromEntries([...fingerprints.entries()].sort(([left], [right]) => compareUtf8Bytes(left, right)))
}

/**
 * 對比判不出的字(axe 的 `incomplete`;2026-12-25 K169):axe 的 color-contrast 有三種結果 —— 不合格(violations)、合格、判不出
 *(字被別的元素蓋住、底是漸層或圖、前後補了內容、只有一個字)。判不出 ≠ 合格,axe 把它交給人看
 *(https://github.com/dequelabs/axe-core/blob/v4.11.3/doc/API.md「incomplete」)。
 * 修前本閘只讀 violations:一個樣式改動讓整塊字變成判不出,違規數變 0,閘照樣綠 —— 替捲動內容加 `isolation: isolate`,
 * 行事曆月檢視從 違規 5、判不出 1 變成 違規 0、判不出 51,畫面一點都沒變。所以判不出的字數也進基線,變多就紅(splitUndecidedIncreases)。
 * 只收 color-contrast:其他規則的 incomplete 講的是結構(例:跳過連結),不是看不見的字。
 */
export const UNDECIDED_RULE = 'color-contrast'
const UNDECIDED_REASONS = Object.freeze({
  bgOverlap: '被別的元素蓋住', elmPartiallyObscured: '有一部分被蓋住', elmPartiallyObscuring: '有一部分蓋到別的元素', pseudoContent: '底下有前後補的內容(::before / ::after)',
  bgGradient: '底是漸層', bgImage: '底是圖', imgNode: '底下有圖', outsideViewport: '在畫面外', shortTextContent: '只有一個字', nonBmp: '只有符號或圖示字',
  equalRatio: '字跟底同色', colorParse: 'axe 讀不懂的顏色寫法', complexTextShadows: '字有陰影',
})
export const describeUndecidedReason = (reason) => UNDECIDED_REASONS[reason] ?? '原因照 axe 代號'

/** axe 的 results.incomplete → [{ id, reason, nodes, targets }](照原因合計;targets = 前幾個元素,只給紅的時候指名) */
export function collectUndecidedText(incomplete) {
  if (!Array.isArray(incomplete)) fail('axe incomplete must be an array')
  const byReason = new Map()
  for (const { id, nodes } of incomplete) {
    if (id !== UNDECIDED_RULE) continue
    if (!Array.isArray(nodes)) fail(`${id} incomplete nodes must be an array`)
    for (const node of nodes) {
      const reason = node?.any?.find((check) => check?.data?.messageKey)?.data.messageKey ?? 'unknown'
      const entry = byReason.get(reason) ?? { id, reason, nodes: 0, targets: [] }
      entry.nodes += 1
      if (entry.targets.length < 5) entry.targets.push(Array.isArray(node?.target) ? node.target.join(' ') : '?')
      byReason.set(reason, entry)
    }
  }
  return [...byReason.values()].sort((left, right) => compareUtf8Bytes(left.reason, right.reason))
}

/** incompleteByStory → `storyId|ruleId|原因` → 字數(基線 `incomplete` 那一欄的形狀) */
export function createA11yIncompleteMap(incompleteByStory) {
  if (!isRecord(incompleteByStory)) fail('incompleteByStory must be an object')
  const counts = new Map()
  for (const [storyId, entries] of Object.entries(incompleteByStory)) {
    if (!Array.isArray(entries)) fail(`${storyId} incomplete must be an array`)
    for (const entry of entries) {
      if (!isRecord(entry) || typeof entry.reason !== 'string' || !/^[\w-]+$/.test(entry.reason)) fail(`${storyId} incomplete reason must be an axe message key`)
      const key = `${fingerprintKey(storyId, entry.id)}|${entry.reason}`
      counts.set(key, (counts.get(key) || 0) + positiveInteger(entry.nodes, `${key} nodes`))
    }
  }
  return Object.fromEntries([...counts.entries()].sort(([left], [right]) => compareUtf8Bytes(left, right)))
}

/** 基線的 incomplete 那一欄;沒有這一欄 → null(呼叫端要說「先重掃」,不得當成全部 0) */
export function readBaselineIncomplete(baselineDocument) {
  if (!Object.hasOwn(baselineDocument ?? {}, 'incomplete')) return null
  if (!isRecord(baselineDocument.incomplete)) fail('baseline incomplete must be an object')
  for (const [key, count] of Object.entries(baselineDocument.incomplete)) {
    const parts = key.split('|')
    if (parts.length !== 3 || !/^[\w-]+$/.test(parts[2])) fail(`baseline incomplete key is invalid:${key}`)
    fingerprintKey(parts[0], parts[1])
    positiveInteger(count, `baseline incomplete ${key}`)
  }
  return baselineDocument.incomplete
}

const storyOf = (key) => key.slice(0, key.indexOf('|'))
/** 逐則合計比較:同一則裡原因換了、字數沒變不算變多(看不見的字沒有增加)。回 [{ storyId, base, now, reasons }](reasons = 有變的原因) */
export function compareUndecidedText({ baseline, current }) {
  const total = (map) => { const out = new Map(); for (const [key, count] of Object.entries(map)) out.set(storyOf(key), (out.get(storyOf(key)) || 0) + count); return out }
  const before = total(baseline), after = total(current)
  const changes = []
  for (const storyId of new Set([...before.keys(), ...after.keys()])) {
    const base = before.get(storyId) || 0, now = after.get(storyId) || 0
    if (base === now) continue
    const reasons = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].filter((key) => storyOf(key) === storyId && (baseline[key] || 0) !== (current[key] || 0))
      .map((key) => ({ reason: key.split('|')[2], base: baseline[key] || 0, now: current[key] || 0 }))
    changes.push({ storyId, base, now, reasons })
  }
  return changes.sort((left, right) => compareUtf8Bytes(left.storyId, right.storyId))
}

/**
 * 換一套西文字型會讓判不出的字數小幅變動(字寬不同,表格看得見的列與格就不同)。同一份建置用兩組字型各量 1,061 則(2026-12-25;
 * 一組有 Inter,一組只有 DejaVu / Liberation / 文泉驛):不合格一則都沒變;判不出 15 則有變,全部本來就有判不出,最多差 8 個;
 * 本來全部判得出的 807 則沒有一則變。
 * CI 只釘了中文字型(ci-install-cjk-font.mjs),西文是哪一套由 runner 決定,所以這個範圍內只列出、不紅。
 */
export const UNDECIDED_FONT_DRIFT = 8
/**
 * 變多的那幾則分兩堆:increased = 紅;drifted = 可能只是字型,只列出。紅的三種:
 *   1. 本來全部判得出,現在有判不出的;2. 比基線多超過 UNDECIDED_FONT_DRIFT 個;
 *   3. 同一則的對比不合格變少、判不出變多(不論多少)—— 字是看不見了,不是修好了。
 */
export function splitUndecidedIncreases({ changes, baselineFingerprints, currentFingerprints }) {
  const contrast = (fingerprints, storyId) => fingerprints[`${storyId}|${UNDECIDED_RULE}`] || 0
  const more = changes.filter(({ base, now }) => now > base)
  const isRed = ({ storyId, base, now }) => base === 0 || now - base > UNDECIDED_FONT_DRIFT || contrast(currentFingerprints, storyId) < contrast(baselineFingerprints, storyId)
  return { increased: more.filter(isRed), drifted: more.filter((change) => !isRed(change)) }
}

/**
 * 寫基線時的 incomplete 那一欄。判不出多少跟字寬有關(字溢出框就被判成蓋住),別的平台量到的數字跟 CI 不同(同 applyA11yLinuxOnlyBaseline 的錨例),
 * 所以只有 Linux 寫這次量到的;別的平台保留原值,原本沒有這一欄 → 拒寫。
 */
export function mergeA11yIncompleteBaseline({ measured, previousDocument, platform, storyIds }) {
  if (platform === 'linux') return measured
  const previous = previousDocument ? readBaselineIncomplete(previousDocument) : null
  if (!previous) fail(`基線沒有判不出的字那一欄(incomplete),只能在 Linux 整份重掃寫入(platform=${platform})`)
  const inCorpus = new Set(storyIds)
  return Object.fromEntries(Object.entries(previous).filter(([key]) => inCorpus.has(storyOf(key))))
}

function validateBaselineFingerprints(baselineDocument) {
  if (!isRecord(baselineDocument) || !isRecord(baselineDocument.fingerprints)) {
    fail('baseline must contain a fingerprints object')
  }
  const baseline = {}
  for (const [key, count] of Object.entries(baselineDocument.fingerprints)) {
    const parts = key.split('|')
    if (parts.length !== 2) fail(`baseline fingerprint key is invalid:${key}`)
    fingerprintKey(parts[0], parts[1])
    baseline[key] = positiveInteger(count, `baseline ${key}`)
  }
  return baseline
}

function validateBaselineCorpus(baselineDocument) {
  if (!isRecord(baselineDocument?._meta)) fail('baseline must contain a _meta object')
  const storyIds = baselineDocument._meta.storyIds
  if (!Array.isArray(storyIds)) fail('baseline _meta.storyIds must be an array')
  const canonical = createA11yStoryCorpus(storyIds)
  if (storyIds.some((storyId, index) => storyId !== canonical.storyIds[index])) {
    fail('baseline _meta.storyIds must be sorted')
  }
  if (baselineDocument._meta.stories !== canonical.storyIds.length) {
    fail('baseline _meta.stories must equal the full storyIds corpus length')
  }
  if (baselineDocument._meta.storyIdsSha256 !== canonical.storyIdsSha256) {
    fail('baseline _meta.storyIdsSha256 does not match the full sorted storyIds corpus')
  }
  return canonical
}

/**
 * Compare real axe output with the immutable governance baseline.
 * shard({ k, n },可省):只判那一片 —— 基線先整份驗(digest 照舊對整份),再把基線的故事清單與指紋切成同一片來比;
 * 掃到的故事必須全在這一片(混進別片的 = 呼叫端切錯,fail closed)。
 * undecided = 對比判不出的字(collectUndecidedText 那一段):變多就不過(字型造成的小幅變動只列出,splitUndecidedIncreases);基線沒有那一欄 → missing、不過(不當成 0,否則每一則都算變多)。
 * platform 不是 linux 時只回報、不影響 ok(數字只在 Linux 可比,見 mergeA11yIncompleteBaseline)。
 */
export function evaluateA11yRegressionGate({ violationsByStory, incompleteByStory, baselineDocument, scannedStoryIds, shard = null, platform = 'linux' }) {
  const currentFingerprints = createA11yFingerprintMap(violationsByStory)
  const currentIncomplete = createA11yIncompleteMap(incompleteByStory)
  const fullBaselineFingerprints = validateBaselineFingerprints(baselineDocument)
  const fullBaselineIncomplete = readBaselineIncomplete(baselineDocument)
  const currentCorpus = createA11yStoryCorpus(scannedStoryIds)
  const fullBaselineCorpus = validateBaselineCorpus(baselineDocument)
  const currentSet = new Set(currentCorpus.storyIds)
  for (const storyId of Object.keys(violationsByStory)) {
    if (!currentSet.has(storyId)) fail(`violationsByStory contains an unscanned story:${storyId}`)
  }
  for (const storyId of Object.keys(incompleteByStory)) {
    if (!currentSet.has(storyId)) fail(`incompleteByStory contains an unscanned story:${storyId}`)
  }
  const fullBaselineSet = new Set(fullBaselineCorpus.storyIds)
  for (const key of [...Object.keys(fullBaselineFingerprints), ...Object.keys(fullBaselineIncomplete ?? {})]) {
    const storyId = key.slice(0, key.indexOf('|'))
    if (!fullBaselineSet.has(storyId)) fail(`baseline fingerprint references a story outside its corpus:${storyId}`)
  }
  let baselineCorpus = fullBaselineCorpus
  let baselineFingerprints = fullBaselineFingerprints
  let baselineIncomplete = fullBaselineIncomplete
  if (shard !== null) {
    if (!isRecord(shard) || !Number.isSafeInteger(shard.k) || !Number.isSafeInteger(shard.n) || shard.k < 0 || shard.k >= shard.n) fail('shard must be { k, n } with 0 ≤ k < n')
    const inShard = storyId => a11yShardIndex(storyId, shard.n) === shard.k
    const stray = currentCorpus.storyIds.filter(storyId => !inShard(storyId))
    if (stray.length) fail(`scanned stories outside shard ${shard.k}/${shard.n}:${stray.slice(0, 3).join(', ')}`)
    const shardIds = fullBaselineCorpus.storyIds.filter(inShard)
    // 這一片的基線可以是空的(極小的 corpus);空的就用一個不可能等於任何掃描結果的雜湊,讓「掃到東西 = 多出來」照常紅
    baselineCorpus = shardIds.length ? createA11yStoryCorpus(shardIds) : { storyIds: [], storyIdsSha256: 'empty-shard' }
    baselineFingerprints = Object.fromEntries(Object.entries(fullBaselineFingerprints).filter(([key]) => inShard(key.slice(0, key.indexOf('|')))))
    if (baselineIncomplete) baselineIncomplete = Object.fromEntries(Object.entries(baselineIncomplete).filter(([key]) => inShard(storyOf(key))))
  }
  const baselineSet = new Set(baselineCorpus.storyIds)
  const missingStoryIds = baselineCorpus.storyIds.filter(storyId => !currentSet.has(storyId))
  const unexpectedStoryIds = currentCorpus.storyIds.filter(storyId => !baselineSet.has(storyId))
  const corpusMatches = currentCorpus.storyIdsSha256 === baselineCorpus.storyIdsSha256
  const regressions = []
  for (const [key, now] of Object.entries(currentFingerprints)) {
    const base = baselineFingerprints[key] || 0
    if (now > base) regressions.push({ key, base, now })
  }
  const improved = Object.entries(baselineFingerprints)
    .filter(([key]) => !Object.hasOwn(currentFingerprints, key))
    .map(([key, base]) => ({ key, base, now: 0 }))
  const { auditErrors } = evaluateA11yScanIntegrity(violationsByStory)
  const changes = baselineIncomplete ? compareUndecidedText({ baseline: baselineIncomplete, current: currentIncomplete }) : []
  const undecided = {
    judged: platform === 'linux',
    missing: baselineIncomplete === null,
    ...splitUndecidedIncreases({ changes, baselineFingerprints, currentFingerprints }),
    decreased: changes.filter(({ base, now }) => now < base),
  }
  return {
    ok: corpusMatches && regressions.length === 0 && auditErrors.length === 0 && (!undecided.judged || (!undecided.missing && undecided.increased.length === 0)),
    undecided,
    currentFingerprints,
    regressions,
    improved,
    auditErrors,
    corpus: {
      ok: corpusMatches,
      baselineStoryIdsSha256: baselineCorpus.storyIdsSha256,
      currentStoryIdsSha256: currentCorpus.storyIdsSha256,
      missingStoryIds,
      unexpectedStoryIds,
    },
  }
}

/**
 * `--baseline-write` 的平台保護(2026-11-20,A123 / A121-F2):有些指紋的數量**只有 Linux(CI)量得到**。
 * 錨例:Combobox / Select「設計規格 › inspector」藍圖區塊的 9px `text-fg-muted` 小標 —— macOS 的等寬字較寬、溢出區塊,
 * axe 判「被遮住」歸 incomplete 不計;Linux 放得下 → 計入(2f367ee3 ②:Linux 實測 23 / 41)。
 * 下一個 commit e017c41c 在 macOS 重產基線,又寫回 22 / 40 → 只在 Linux 跑的 a11y drift 排程從此每天紅。
 * 基線 `_meta.linuxOnly`(指紋 → 理由)登記這些指紋;寫基線時:
 *   - 不是 Linux:這幾個指紋**保留基線原本的值**(= 最後一次 Linux 實測),不用本機量到的;基線裡沒有那個值 → 拒寫
 *     (沒有 Linux 值可保留,寫下去就是把本機值冒充 Linux 值)。
 *   - Linux:照實量寫;實量裡已經沒有那個指紋 → 差異消失,那一列從 linuxOnly 拿掉。
 *   - 指紋的 story 已不在掃描範圍 → 那一列拿掉。
 * 純函式;寫檔與印訊息在 audit-a11y.mjs。
 */
export function applyA11yLinuxOnlyBaseline({ measuredFingerprints, previousDocument, platform, storyIds }) {
  if (!isRecord(measuredFingerprints)) fail('measuredFingerprints must be an object')
  if (typeof platform !== 'string' || !platform) fail('platform must be a non-empty string')
  const corpus = new Set(createA11yStoryCorpus(storyIds).storyIds)
  const declared = previousDocument?._meta?.linuxOnly ?? {}
  if (!isRecord(declared)) fail('baseline _meta.linuxOnly must be an object(fingerprint → reason)')
  const previous = isRecord(previousDocument?.fingerprints) ? previousDocument.fingerprints : {}
  const fingerprints = { ...measuredFingerprints }
  const linuxOnly = {}
  const kept = []
  const dropped = []
  for (const [key, reason] of Object.entries(declared)) {
    const parts = key.split('|')
    if (parts.length !== 2) fail(`baseline _meta.linuxOnly key is invalid:${key}`)
    fingerprintKey(parts[0], parts[1])
    if (typeof reason !== 'string' || !reason.trim()) fail(`baseline _meta.linuxOnly ${key} must state its reason`)
    if (!corpus.has(parts[0])) { dropped.push({ key, why: 'story 已不在掃描範圍' }); continue }
    if (platform === 'linux') {
      if (!Object.hasOwn(measuredFingerprints, key)) { dropped.push({ key, why: 'Linux 實量已沒有這個指紋' }); continue }
      linuxOnly[key] = reason
      continue
    }
    const linuxValue = previous[key]
    if (!Number.isSafeInteger(linuxValue) || linuxValue <= 0) {
      fail(`${key} 登記在 _meta.linuxOnly,但基線裡沒有它的 Linux 實測值可保留 —— 只能在 Linux 寫基線(platform=${platform})`)
    }
    kept.push({ key, measured: measuredFingerprints[key] ?? 0, kept: linuxValue })
    fingerprints[key] = linuxValue
    linuxOnly[key] = reason
  }
  const sorted = (record) => Object.fromEntries(Object.entries(record).sort(([left], [right]) => compareUtf8Bytes(left, right)))
  return { fingerprints: sorted(fingerprints), linuxOnly: sorted(linuxOnly), kept, dropped }
}

export const A11Y_BASELINE_PURPOSE = 'a11y baseline-diff gate — 現存 violation 與對比判不出的字(incomplete)快照;gate 只 fail 新增/增量(regression)。重建:npm run a11y:check -- --baseline-write(需先 build-storybook)'

/**
 * `--baseline-write` 寫出去的整份基線文件(audit-a11y.mjs 只負責寫檔)。
 * `_meta.linuxOnly` 必須跟著 applyA11yLinuxOnlyBaseline 的結果寫回:少了它,第一次在 macOS 寫基線時數字保住了、登記卻被抹掉,
 * 下一次 macOS 寫基線就沒有登記可認,又寫回本機值(22 / 40,e017c41c 那一種)。抽成純函式,讓 test-audit-a11y.mjs 能跑
 * 「macOS 連寫兩次」的序列,測的就是正式流程寫出去的那一份(2026-11-20,A123 r1 審查 minor)。
 */
export function buildA11yBaselineDocument({ merged, incomplete, corpus, generatedAt }) {
  if (!isRecord(merged?.fingerprints) || !isRecord(merged?.linuxOnly)) fail('baseline document needs the fingerprints and linuxOnly returned by applyA11yLinuxOnlyBaseline')
  if (!Array.isArray(corpus?.storyIds) || typeof corpus?.storyIdsSha256 !== 'string') fail('baseline document needs the scanned story corpus from createA11yStoryCorpus')
  if (typeof generatedAt !== 'string' || !generatedAt) fail('baseline document needs generatedAt')
  if (!isRecord(incomplete)) fail('baseline document needs the incomplete counts returned by mergeA11yIncompleteBaseline')
  return {
    _meta: {
      purpose: A11Y_BASELINE_PURPOSE,
      generatedAt,
      stories: corpus.storyIds.length,
      storyIds: corpus.storyIds,
      storyIdsSha256: corpus.storyIdsSha256,
      fingerprints: Object.keys(merged.fingerprints).length,
      ...(Object.keys(merged.linuxOnly).length ? { linuxOnly: merged.linuxOnly } : {}),
    },
    fingerprints: merged.fingerprints,
    incomplete,
  }
}

/**
 * `--baseline-write --new-only`:只登記清單的差異。修前改一則範例的名稱也要把全庫一千多則重掃一次才能登記。
 * 建置裡有、基線沒有的 = added(只掃這幾則);基線有、建置裡沒有的 = removed(清單、指紋、linuxOnly 一起拿掉)。
 * 其他則的數字沒有重量,照基線原樣留著,對不對仍由 CI 的全掃(--gate)判。
 */
export function planA11yBaselineDelta({ previousDocument, builtStoryIds }) {
  validateBaselineFingerprints(previousDocument)
  const baseline = validateBaselineCorpus(previousDocument)
  const built = createA11yStoryCorpus(builtStoryIds)
  const inBaseline = new Set(baseline.storyIds)
  const inBuild = new Set(built.storyIds)
  return { added: built.storyIds.filter(id => !inBaseline.has(id)), removed: baseline.storyIds.filter(id => !inBuild.has(id)) }
}

/**
 * 這個對比違規節點是不是已定案的淡灰字:color.spec.md「已定案(禁再問):`--fg-muted` 在淺色主題未達 WCAG AA」。
 * 認法:淺色 `--fg-muted` = 45% 黑疊在底色上(primitives.css `--_na7`),所以字色 = 底色 × 0.55,差 1 以內(取整)。
 * 疊了半透明、換成別的灰都不會相等,照違規算。
 */
export const A11Y_SETTLED_MUTED_ALPHA = 0.45
export function isSettledMutedText({ ruleId, fg, bg }) {
  const channels = hex => (/^#[0-9a-f]{6}$/i.test(hex ?? '') ? [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16)) : null)
  const text = channels(fg)
  const surface = channels(bg)
  return ruleId === 'color-contrast' && text !== null && surface !== null
    && text.every((value, index) => Math.abs(value - surface[index] * (1 - A11Y_SETTLED_MUTED_ALPHA)) <= 1)
}

/**
 * 依上面的差異產出新的基線文件。新的那幾則有違規、或沒掃完,就丟例外不寫 ——
 * 沒有舊數字可比,替它登記等於把新違規直接收進基線。唯一例外:整則的違規節點全是已定案的淡灰字(isSettledMutedText)
 * → 登記那個數字(settledNodes:指紋 → 其中淡灰字的節點數)。generatedAt 留原值:沒重量的數字仍是那一次全掃量到的。
 */
export function applyA11yBaselineDelta({ previousDocument, builtStoryIds, scannedStoryIds, violationsByStory, incompleteByStory, settledNodes = {} }) {
  const { added, removed } = planA11yBaselineDelta({ previousDocument, builtStoryIds })
  if (!Array.isArray(scannedStoryIds) || JSON.stringify([...scannedStoryIds].sort()) !== JSON.stringify(added)) fail('--new-only must scan exactly the stories missing from the baseline')
  const previousIncomplete = readBaselineIncomplete(previousDocument)
  if (!previousIncomplete) fail('基線沒有判不出的字那一欄(incomplete):先整份重掃 `npm run a11y:check -- --baseline-write`')
  const undecided = createA11yIncompleteMap(incompleteByStory)
  const { auditErrors } = evaluateA11yScanIntegrity(violationsByStory)
  if (auditErrors.length) fail(`story scan failed:${auditErrors.join(', ')}`)
  const settled = {}
  const found = []
  for (const [key, nodes] of Object.entries(createA11yFingerprintMap(violationsByStory))) {
    if (key.endsWith('|color-contrast') && settledNodes[key] === nodes) settled[key] = nodes
    else found.push([key, nodes])
  }
  if (found.length) fail(`new stories have violations:${found.map(([key, nodes]) => `${key} = ${nodes}`).join(', ')}`)
  const gone = new Set(removed)
  const keep = record => Object.fromEntries(Object.entries(record).filter(([key]) => !gone.has(key.slice(0, key.indexOf('|')))))
  const document = buildA11yBaselineDocument({
    merged: {
      fingerprints: Object.fromEntries(Object.entries({ ...keep(previousDocument.fingerprints), ...settled }).sort(([left], [right]) => compareUtf8Bytes(left, right))),
      linuxOnly: keep(previousDocument._meta.linuxOnly ?? {}),
    },
    incomplete: Object.fromEntries(Object.entries({ ...keep(previousIncomplete), ...undecided }).sort(([left], [right]) => compareUtf8Bytes(left, right))),
    corpus: createA11yStoryCorpus(builtStoryIds),
    generatedAt: previousDocument._meta.generatedAt,
  })
  return { document, added, removed, settled, undecided }
}

/** Default developer-mode gate: critical and serious violations are blocking. */
export function evaluateA11ySeverityGate(results) {
  const severity = results?.summary?.bySeverity
  if (!isRecord(severity)) fail('results summary.bySeverity must be an object')
  const critical = nonNegativeInteger(severity.critical, 'critical severity count')
  const serious = nonNegativeInteger(severity.serious, 'serious severity count')
  const hard = critical + serious
  const { auditErrors } = evaluateA11yScanIntegrity(results?.violationsByStory)
  return { ok: hard === 0 && auditErrors.length === 0, hard, auditErrors }
}

/**
 * 表單控件沒有讀屏名稱(2026-10-21,r1b fields N3):axe 的 `aria-input-field-name` 不報 `div[role=combobox]` 這類自建控件 ——
 * DS 的 Select / Combobox 觸發欄位、cmdk 的搜尋框沒有名稱時,axe 全掃 0 筆,讀屏卻只念「組合方塊」(WCAG 4.1.2 Name, Role, Value)。
 * 這裡讀瀏覽器算好的無障礙樹(CDP `Accessibility.getFullAXTree`,與讀屏拿到的是同一份),角色是表單控件、名稱是空的就算一個。
 * 修前實測:DS 1,074 則 story 裡 21 則、47 個控件(Select 範例 15 則、Command inline 範例 5 則、FieldControlGroup 篩選列 1 則)。
 */
export const UNNAMED_CONTROL_RULE = 'ds-unnamed-form-control'
export const UNNAMED_CONTROL_ROLES = Object.freeze(['combobox', 'textbox', 'searchbox', 'listbox', 'spinbutton'])
/** 純函式:CDP AX 節點 → 名稱為空的表單控件(被 AX 樹忽略的節點不算 —— 它們讀屏也看不到) */
export function findUnnamedFormControls(nodes) {
  if (!Array.isArray(nodes)) fail('AX nodes must be an array')
  return nodes.filter((node) => isRecord(node) && !node.ignored
    && UNNAMED_CONTROL_ROLES.includes(node.role?.value)
    && !String(node.name?.value ?? '').trim())
}
