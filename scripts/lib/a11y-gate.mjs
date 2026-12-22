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
 */
export function evaluateA11yRegressionGate({ violationsByStory, baselineDocument, scannedStoryIds, shard = null }) {
  const currentFingerprints = createA11yFingerprintMap(violationsByStory)
  const fullBaselineFingerprints = validateBaselineFingerprints(baselineDocument)
  const currentCorpus = createA11yStoryCorpus(scannedStoryIds)
  const fullBaselineCorpus = validateBaselineCorpus(baselineDocument)
  const currentSet = new Set(currentCorpus.storyIds)
  for (const storyId of Object.keys(violationsByStory)) {
    if (!currentSet.has(storyId)) fail(`violationsByStory contains an unscanned story:${storyId}`)
  }
  const fullBaselineSet = new Set(fullBaselineCorpus.storyIds)
  for (const key of Object.keys(fullBaselineFingerprints)) {
    const storyId = key.slice(0, key.indexOf('|'))
    if (!fullBaselineSet.has(storyId)) fail(`baseline fingerprint references a story outside its corpus:${storyId}`)
  }
  let baselineCorpus = fullBaselineCorpus
  let baselineFingerprints = fullBaselineFingerprints
  if (shard !== null) {
    if (!isRecord(shard) || !Number.isSafeInteger(shard.k) || !Number.isSafeInteger(shard.n) || shard.k < 0 || shard.k >= shard.n) fail('shard must be { k, n } with 0 ≤ k < n')
    const inShard = storyId => a11yShardIndex(storyId, shard.n) === shard.k
    const stray = currentCorpus.storyIds.filter(storyId => !inShard(storyId))
    if (stray.length) fail(`scanned stories outside shard ${shard.k}/${shard.n}:${stray.slice(0, 3).join(', ')}`)
    const shardIds = fullBaselineCorpus.storyIds.filter(inShard)
    // 這一片的基線可以是空的(極小的 corpus);空的就用一個不可能等於任何掃描結果的雜湊,讓「掃到東西 = 多出來」照常紅
    baselineCorpus = shardIds.length ? createA11yStoryCorpus(shardIds) : { storyIds: [], storyIdsSha256: 'empty-shard' }
    baselineFingerprints = Object.fromEntries(Object.entries(fullBaselineFingerprints).filter(([key]) => inShard(key.slice(0, key.indexOf('|')))))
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
  return {
    ok: corpusMatches && regressions.length === 0 && auditErrors.length === 0,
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

export const A11Y_BASELINE_PURPOSE = 'a11y baseline-diff gate — 現存 violation 快照;gate 只 fail 新增/增量(regression)。重建:npm run a11y:check -- --baseline-write(需先 build-storybook)'

/**
 * `--baseline-write` 寫出去的整份基線文件(audit-a11y.mjs 只負責寫檔)。
 * `_meta.linuxOnly` 必須跟著 applyA11yLinuxOnlyBaseline 的結果寫回:少了它,第一次在 macOS 寫基線時數字保住了、登記卻被抹掉,
 * 下一次 macOS 寫基線就沒有登記可認,又寫回本機值(22 / 40,e017c41c 那一種)。抽成純函式,讓 test-audit-a11y.mjs 能跑
 * 「macOS 連寫兩次」的序列,測的就是正式流程寫出去的那一份(2026-11-20,A123 r1 審查 minor)。
 */
export function buildA11yBaselineDocument({ merged, corpus, generatedAt }) {
  if (!isRecord(merged?.fingerprints) || !isRecord(merged?.linuxOnly)) fail('baseline document needs the fingerprints and linuxOnly returned by applyA11yLinuxOnlyBaseline')
  if (!Array.isArray(corpus?.storyIds) || typeof corpus?.storyIdsSha256 !== 'string') fail('baseline document needs the scanned story corpus from createA11yStoryCorpus')
  if (typeof generatedAt !== 'string' || !generatedAt) fail('baseline document needs generatedAt')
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
export function applyA11yBaselineDelta({ previousDocument, builtStoryIds, scannedStoryIds, violationsByStory, settledNodes = {} }) {
  const { added, removed } = planA11yBaselineDelta({ previousDocument, builtStoryIds })
  if (!Array.isArray(scannedStoryIds) || JSON.stringify([...scannedStoryIds].sort()) !== JSON.stringify(added)) fail('--new-only must scan exactly the stories missing from the baseline')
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
    corpus: createA11yStoryCorpus(builtStoryIds),
    generatedAt: previousDocument._meta.generatedAt,
  })
  return { document, added, removed, settled }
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
