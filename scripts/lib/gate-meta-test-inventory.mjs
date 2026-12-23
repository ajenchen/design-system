import { existsSync, readFileSync } from 'node:fs'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { compareUtf8Bytes } from './provider-lifecycle.mjs'
import { GATE_META_ENTRYPOINT, gateBaselineCommands, gateMetaTargetPaths, scriptPathsByName } from './script-placement.mjs'
import { commentRanges } from './source-comments.mjs'

export const GATE_META_TEST_EXCLUSIONS = 'scripts/data/gate-meta-test-exclusions.json'
export const GATE_META_TEST_EXECUTION_CLASSES = Object.freeze([
  'deterministic-isolated',
  'environmental-observation',
])

/** 檔名不照下面幾種樣式、但自己就是閘的檔(原本各有一支配對測試)。新的閘照樣式取名,不要加進這裡 */
const CHECKER_GATES_BY_NAME = new Set(['data-table-header-scroll-sync.mjs', 'i18n-label-catalog.mjs'])

export function isCheckerGateFile(file) {
  const checker = /^(audit|check)-.*\.mjs$/.test(file)
    || /-invariant\.mjs$/.test(file)
    || /-coherence\.mjs$/.test(file)
    || /-invariants\.mjs$/.test(file)
    || CHECKER_GATES_BY_NAME.has(file)
  const exempt = /^gen-/.test(file)
    || /^test-/.test(file)
    || /^sync-/.test(file)
    || /\.baseline\.json$/.test(file)
    || file === 'audit-gate-meta-test-coverage.mjs'
  return checker && !exempt
}

/** 閘的檔名(不論住 scripts/ 哪個子資料夾;路徑用 scriptPathsByName 查) */
export function discoverCheckerGates(root) {
  return [...scriptPathsByName(resolve(root)).keys()]
    .filter(file => file.endsWith('.mjs') && isCheckerGateFile(file))
    .sort()
}

const ENTRY_KEYS = [
  'executionClass',
  'executionOwner',
  'fallback',
  'harness',
  'portabilityPolicy',
  'reason',
  'stem',
]

function fail(message) {
  throw new Error(`invalid gate meta-test exclusion inventory:${message}`)
}

function assertExactKeys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be an object`)
  const actual = Object.keys(value).sort()
  const wanted = [...expected].sort()
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) {
    fail(`${label} keys must be exactly ${wanted.join(',')};got ${actual.join(',')}`)
  }
}

function readJson(path, label) {
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    fail(`${label} is not readable JSON:${error.message}`)
  }
  return value
}

function assertNonEmptyString(value, label) {
  if (typeof value !== 'string' || !value.trim()) fail(`${label} must be a non-empty string`)
}

const ARGV_HOLDER = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:new Set\(\s*)?process\.argv\b/gu
const SELFTEST_READ = /(?<![\w$.])(process\.argv|[A-Za-z_$][\w$]*)(?:\.slice\(\s*\d*\s*\))?\.(?:includes|has|indexOf)\(\s*(['"])--selftest\2\s*\)/gu
/** 這個位置是程式,不是註解也不是字串裡的字:在那裡插一段空註解,判讀器認得出它 = 程式 */
const isCodeAt = (source, at) => commentRanges(`${source.slice(0, at)}/**/${source.slice(at)}`, { kind: 'ts' }).some(([start, end]) => start === at && end === at + 4)

/**
 * 這支程式自己處理 `--selftest`:真的在行程參數裡查這個旗標 —— `process.argv.includes('--selftest')`,或先把 process.argv 收進一個名字再查。
 * 寫在註解 / 說明 / 夾具字串裡的、拿旗標去叫別支閘的(`[gate, '--selftest']`)、名字更長的旗標(`--selftest-…`)都不算:
 * 一支不理會旗標的閘帶著它跑,只是把現況再跑一次、照樣結束碼 0,會被讀成「對照組被抓到」。
 */
export function handlesSelftestFlag(source) {
  const held = (name) => [...source.matchAll(ARGV_HOLDER)].some((match) => match[1] === name && isCodeAt(source, match.index))
  return [...source.matchAll(SELFTEST_READ)].some((match) => (match[1] === 'process.argv' || held(match[1])) && isCodeAt(source, match.index))
}

/**
 * 配對三種,前面的優先;rel = 執行單位的 repo 相對路徑(夜間分道的成員),gateRel = 閘的:
 *   1. test-<stem>.mjs 與 <stem>.mjs(各自住哪個子資料夾都行);
 *   2. 閘沒有同名測試,但同一族的配對測試多跑了它一次(`runGateSelftestMeta('<閘的路徑>')` 字面寫著);
 *   3. 兩者都沒有,但閘自己處理 `--selftest`(handlesSelftestFlag)→ 自己配自己,rel = 閘的路徑,經共用跑法的指令跑(gateMetaMemberArgs)。
 *      所以新開一支閘不必再開一支只差檔名的測試;要多驗別的才寫 test-<stem>.mjs。
 * 三種都不是的閘不在這裡,`audit-gate-meta-test-coverage --check` 會紅。
 */
export function discoverGateMetaTestPairs(root) {
  const repositoryRoot = resolve(root)
  const byName = scriptPathsByName(repositoryRoot)
  const testFiles = [...byName.keys()].filter((file) => /^test-.+\.mjs$/.test(file))
  const named = testFiles
    .map((file) => ({ file, stem: file.replace(/^test-/, '').replace(/\.mjs$/, ''), rel: byName.get(file) }))
    .filter(({ stem }) => byName.has(`${stem}.mjs`))
    .map((pair) => ({ ...pair, gateRel: byName.get(`${pair.stem}.mjs`) }))
  const stems = new Set(named.map(({ stem }) => stem))
  const hosted = []
  for (const { file, rel, gateRel: own } of [...named].sort((left, right) => compareUtf8Bytes(left.file, right.file))) {
    if (!rel.startsWith('scripts/tests/gates/')) continue
    const source = readFileSync(join(repositoryRoot, rel), 'utf8')
    // runGateBaseline 只跑現況、沒有對照組,不能當成配對
    const baselineOnly = new Set(gateBaselineCommands(source).map(([path]) => path))
    for (const gateRel of gateMetaTargetPaths(source).filter((path) => !baselineOnly.has(path))) {
      const name = basename(gateRel)
      const stem = name.replace(/\.mjs$/, '')
      if (gateRel === own || stems.has(stem) || byName.get(name) !== gateRel) continue
      stems.add(stem)
      hosted.push({ file, stem, rel, gateRel })
    }
  }
  const selfPaired = [...byName]
    .map(([file, gateRel]) => ({ file, stem: file.replace(/\.mjs$/, ''), rel: gateRel, gateRel }))
    .filter(({ file, stem, gateRel }) => isCheckerGateFile(file) && !stems.has(stem)
      && handlesSelftestFlag(readFileSync(join(repositoryRoot, gateRel), 'utf8')))
  return [...named, ...hosted, ...selfPaired]
    .sort((left, right) => compareUtf8Bytes(left.file, right.file) || compareUtf8Bytes(left.stem, right.stem))
}

/**
 * 執行單位(配對的 rel、夜間分道的成員;repo 相對路徑)是閘自己,不是測試檔 = 自己配自己的那一種。
 * 這種的檔名就是閘的檔名:「檔名出現在某處」只代表閘跑過現況,不代表對照組跑過。
 */
export function isGateMember(path) {
  return path.startsWith('scripts/') && isCheckerGateFile(basename(path))
}

/** 一個執行單位怎麼跑(node 後面的參數):測試檔直接跑;閘經共用跑法跑(現況必綠 + 對照組必紅) */
export function gateMetaMemberArgs(member) {
  return isGateMember(member) ? [GATE_META_ENTRYPOINT, member] : [member]
}

/**
 * 結束碼 0 的閘成員,輸出裡要有共用跑法印的結果:對照組被抓到,或明說略過(lib/gate-selftest-meta.mjs 每一條結束碼 0 的路都印其中一行)。
 * 都沒有 = 那條指令什麼都沒跑就結束 —— 每支閘走的是同一條指令,它默默不跑,全部閘的對照組會一起消失,所以不算通過。測試檔照舊只看結束碼。
 */
export function gateMetaMemberReported(member, output) {
  return !isGateMember(member) || /^(?:✓ 對照組被抓到|· 略過:)/mu.test(output)
}

function validateOwner(root, entry) {
  const owner = entry.executionOwner
  assertNonEmptyString(owner?.kind, `${entry.stem}.executionOwner.kind`)
  assertNonEmptyString(owner?.path, `${entry.stem}.executionOwner.path`)
  if (owner?.kind !== 'harness-registry') {
    assertNonEmptyString(owner?.evidence, `${entry.stem}.executionOwner.evidence`)
  }
  if (isAbsolute(owner.path) || owner.path.includes('\\')) {
    fail(`${entry.stem} execution owner path must be portable and repository-relative:${owner.path}`)
  }
  const ownerPath = resolve(root, owner.path)
  const ownerRelative = relative(root, ownerPath)
  if (ownerRelative === '..' || ownerRelative.startsWith(`..${sep}`) || isAbsolute(ownerRelative)) {
    fail(`${entry.stem} execution owner path escapes the repository:${owner.path}`)
  }
  if (!existsSync(ownerPath)) fail(`${entry.stem} execution owner path does not exist:${owner.path}`)

  if (owner.kind === 'package-script') {
    assertExactKeys(owner, ['kind', 'path', 'script', 'evidence'], `${entry.stem}.executionOwner`)
    assertNonEmptyString(owner.script, `${entry.stem}.executionOwner.script`)
    const packageJson = readJson(ownerPath, `${entry.stem} execution owner`)
    const command = packageJson.scripts?.[owner.script]
    if (typeof command !== 'string') fail(`${entry.stem} owner script is missing:${owner.script}`)
    if (!command.split(/\s*&&\s*/).includes(owner.evidence)) {
      fail(`${entry.stem} owner script ${owner.script} lacks evidence:${owner.evidence}`)
    }
    return
  }

  if (owner.kind === 'source-reference') {
    assertExactKeys(owner, ['kind', 'path', 'evidence'], `${entry.stem}.executionOwner`)
    if (!readFileSync(ownerPath, 'utf8').includes(owner.evidence)) {
      fail(`${entry.stem} owner source lacks evidence:${owner.evidence}`)
    }
    return
  }

  if (owner.kind === 'harness-registry') {
    assertExactKeys(owner, ['kind', 'path', 'command'], `${entry.stem}.executionOwner`)
    if (!Array.isArray(owner.command)
      || owner.command.length < 2
      || owner.command.some(token => typeof token !== 'string' || !token)) {
      fail(`${entry.stem} harness-registry owner command must be a non-empty argv array`)
    }
    const registry = readJson(ownerPath, `${entry.stem} execution owner`)
    const commandKey = JSON.stringify(owner.command)
    const matches = (registry.entries ?? [])
      .flatMap(candidate => candidate.commands ?? [])
      .filter(command => JSON.stringify(command) === commandKey)
    if (matches.length !== 1) {
      fail(`${entry.stem} harness-registry owner must register the exact command once;got ${matches.length}`)
    }
    return
  }

  fail(`${entry.stem} has unsupported execution owner kind:${owner.kind}`)
}

function validateExclusion(root, entry, discoverableByStem) {
  assertExactKeys(entry, ENTRY_KEYS, `entry ${entry?.stem ?? '<unknown>'}`)
  if (typeof entry.stem !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(entry.stem)) {
    fail(`entry stem is invalid:${entry.stem}`)
  }
  const pair = discoverableByStem.get(entry.stem)
  if (!pair) fail(`${entry.stem} is inert:there is no ${entry.stem}.mjs + test-${entry.stem}.mjs pair under scripts/`)
  if (entry.harness !== pair.rel) {
    fail(`${entry.stem} harness must identify its discovered pair:${pair.rel}`)
  }
  // 排除清單的執行者是「node <harness>」;自己配自己的閘這樣跑只有現況、沒有對照組
  if (isGateMember(pair.rel)) fail(`${entry.stem} runs its own --selftest in a lane and cannot be excluded:write a test-${entry.stem}.mjs first`)
  assertNonEmptyString(entry.reason, `${entry.stem}.reason`)
  if (!GATE_META_TEST_EXECUTION_CLASSES.includes(entry.executionClass)) {
    fail(`${entry.stem} has unsupported execution class:${entry.executionClass}`)
  }

  if (entry.executionClass === 'deterministic-isolated') {
    if (entry.portabilityPolicy !== 'required' || entry.fallback !== null) {
      fail(`${entry.stem} deterministic exclusion must be portability-required with no fallback`)
    }
    if (entry.executionOwner?.kind !== 'harness-registry') {
      fail(`${entry.stem} deterministic exclusion must name the canonical harness-registry execution owner`)
    }
    if (JSON.stringify(entry.executionOwner?.command) !== JSON.stringify(['node', entry.harness])) {
      fail(`${entry.stem} deterministic owner command must execute exactly node ${entry.harness}`)
    }
  } else {
    if (entry.portabilityPolicy !== 'excluded' || typeof entry.fallback !== 'string' || !entry.fallback.trim()) {
      fail(`${entry.stem} environmental observation must be portability-excluded with an explicit fallback`)
    }
    if (entry.executionOwner?.kind !== 'source-reference') {
      fail(`${entry.stem} environmental observation must name a source-reference owner`)
    }
  }
  validateOwner(root, entry)
}

export function createGateMetaTestInventory({
  root,
  exclusionDocument,
  exclusionPath,
} = {}) {
  assertNonEmptyString(root, 'repository root')
  const repositoryRoot = resolve(root)
  const discoverable = discoverGateMetaTestPairs(repositoryRoot)
  const inventoryPath = exclusionPath ?? join(repositoryRoot, GATE_META_TEST_EXCLUSIONS)
  const document = exclusionDocument ?? readJson(inventoryPath, GATE_META_TEST_EXCLUSIONS)
  assertExactKeys(document, ['entries', 'schemaVersion'], 'inventory document')
  if (document.schemaVersion !== 2) fail(`schemaVersion must be 2;got ${document.schemaVersion}`)
  if (!Array.isArray(document.entries)) fail('entries must be an array')

  const discoverableByStem = new Map(discoverable.map((pair) => [pair.stem, pair]))
  const entries = [...document.entries].sort((left, right) => compareUtf8Bytes(left.stem, right.stem))
  const seen = new Set()
  for (const entry of entries) {
    if (seen.has(entry?.stem)) fail(`duplicate exclusion stem:${entry.stem}`)
    seen.add(entry?.stem)
    validateExclusion(repositoryRoot, entry, discoverableByStem)
  }

  const excludedByStem = new Map(entries.map((entry) => [entry.stem, entry]))
  const runnable = discoverable.filter(({ stem }) => !excludedByStem.has(stem))
  const excludedByClass = Object.fromEntries(GATE_META_TEST_EXECUTION_CLASSES.map((name) => [name, []]))
  for (const entry of entries) excludedByClass[entry.executionClass].push(entry)

  return {
    discoverable,
    runnable,
    excluded: entries,
    excludedByClass,
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Gate meta-test lanes(2026-10-14,待辦總帳 SM2)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼要分 lane**:`scripts/tools/run-gate-meta-tests.mjs` 原本把全部 meta-test 一支接一支跑在**一個**
// 45 分鐘上限底下(harness-registry timeoutMs 2700000),輸出全部存到最後才印。支數 64 → 147、而且快照裡
// 第 53 支 `test-data-table-invariants` 會順手 build storybook,排在它後面的瀏覽器 meta-test 從「略過」變成真跑
// —— 09-22 → 09-28 連 7 晚在 2,700,222 ~ 2,706,603 ms 被外層砍掉,零診斷,8 個 domain 一起紅。
//
// 現在的契約(單一住所:`infra/governance/providers/harness-source-inventory.json` 的 `pairedMeta`,
// 驗證與判讀只有這一份實作 —— harness 驗證、同步產生器、runner 三處都呼叫這裡):
//   · 每支 meta-test(測試檔,或自己配自己的閘)**恰好屬於一個 lane**;lane 各自是一條 harness 指令
//     `node scripts/tools/run-gate-meta-tests.mjs --lane <id>`,各自一個拋棄式快照、各自一個外層上限。
//   · `membership: "remainder"` 的 lane(恰好一個,storybook 必須是 absent)收「沒宣告在別的 lane 的全部」,
//     成員由 `npm run governance:generate` 產生;其餘 lane 的成員是**人寫的宣告**。
//   · `storybook: "lane-build"` 的 lane 由 runner 在快照裡**先 build 一次** storybook(build:lib + build-storybook,
//     預算 `storybookBuildTimeoutMs`),並宣告 GOVERNANCE_BROWSER_REQUIRED=1 —— 缺建置 / 起不了瀏覽器一律紅。
//     `storybook: "absent"` 的 lane 保證快照裡**沒有** storybook-static;在那裡印「缺 storybook-static」的
//     meta-test = 放錯 lane,紅,並指名該搬去哪裡(不再是「計在 pass 的略過」)。
//   · 單支預算 = `memberTimeoutOverrides` 裡寫的值,沒寫就是 lane 的 `memberTimeoutMs`(明文,不再是環境變數預設)。
//     超過 → runner 終止那支的整個行程群組並**當場**印出它的名字。
//   · lane 預算 `totalTimeoutMs` 從 runner 啟動起算(含建快照、build storybook、清理保留)。runner 自己守這條線:
//     每支拿 min(單支預算, lane 剩餘),lane 剩餘用完的當下印出「是在跑哪一支時用完的」與沒跑到的清單。
//     harness 外層上限 = totalTimeoutMs + GATE_META_LANE_OUTER_RESERVE_MS(與 suite 同一條規則;registry 那一列由 governance:generate
//     推導,算法 infra/governance/lib/harness-source-inventory.mjs deriveHarnessOuterDeadlines —— 改預算只改 inventory),
//     所以外層的砍殺永遠不會比 runner 自己的判定先到 —— lane 不可能無聲地超過自己的上限。
export const GATE_META_TEST_RUNNER = 'scripts/tools/run-gate-meta-tests.mjs'
export const GATE_META_LANE_STORYBOOK_MODES = Object.freeze(['absent', 'lane-build'])
export const GATE_META_LANE_MEMBERSHIPS = Object.freeze(['declared', 'remainder'])
// runner 內部在 lane 截止前留給「移除快照 + 印摘要」的時間;外層再多留 60 秒(同 suite 的 +60 秒規則)。
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「移除一份快照(748 MB、約 45000 個檔)實量 2 次,最慢 6.7 秒;保留 120000 毫秒,約 18 倍(倍數是 AI 推導)」
export const GATE_META_LANE_CLEANUP_RESERVE_MS = 120_000
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「外層多留 60000 毫秒,跟同一套件的 +60 秒規則同一個值,只要求比 runner 自己的判定晚到(多留多少是 AI 推導)」
export const GATE_META_LANE_OUTER_RESERVE_MS = 60_000
const LANE_ID = /^[a-z][a-z0-9-]*$/
const MEMBER_PATH = /^scripts\/(?:[A-Za-z0-9_-]+\/)*([A-Za-z0-9._-]+\.mjs)$/
/** 分道成員只有兩種檔:配對測試 test-*.mjs,或自己配自己的閘 */
function isLaneMemberPath(path) {
  const name = typeof path === 'string' ? MEMBER_PATH.exec(path)?.[1] : undefined
  return name !== undefined && (/^test-.+\.mjs$/.test(name) || isCheckerGateFile(name))
}
// @value-source: infra/governance/schemas/harness-registry.schema.json:82 「"timeoutMs": {"type": "integer", "minimum": 1000, "maximum": 21600000}」 —— 與 MAX_LANE_TOTAL_MS 同一行
const MIN_BUDGET_MS = 1_000
// @value-source: infra/governance/schemas/harness-registry.schema.json:82 「"timeoutMs": {"type": "integer", "minimum": 1000, "maximum": 21600000}」 —— harness 那一列 = lane 預算 + 外層保留,infra/governance/lib/harness-registry.mjs 逐值比對
const MAX_LANE_TOTAL_MS = 21_600_000 - GATE_META_LANE_OUTER_RESERVE_MS

function laneFail(message) {
  throw new Error(`invalid gate meta-test lanes:${message}`)
}

function sortedUnique(values) {
  return [...new Set(values)].sort(compareUtf8Bytes)
}

function assertLaneExactKeys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) laneFail(`${label} must be an object`)
  const actual = Object.keys(value).sort()
  const wanted = [...expected].sort()
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) laneFail(`${label} keys must be exactly ${wanted.join(',')};got ${actual.join(',')}`)
}

function assertSortedUniqueList(values, label) {
  if (!Array.isArray(values)) laneFail(`${label} must be an array`)
  if (JSON.stringify(values) !== JSON.stringify(sortedUnique(values))) laneFail(`${label} must be sorted (UTF-8 bytes) and unique`)
}

function assertBudget(value, label, maximum) {
  if (!Number.isInteger(value) || value < MIN_BUDGET_MS || value > maximum) {
    laneFail(`${label} must be an integer between ${MIN_BUDGET_MS} and ${maximum} ms;got ${JSON.stringify(value)}`)
  }
}

export function gateMetaLaneCommand(laneId) {
  if (typeof laneId !== 'string' || !LANE_ID.test(laneId)) laneFail(`lane id is invalid:${JSON.stringify(laneId)}`)
  return ['node', GATE_META_TEST_RUNNER, '--lane', laneId]
}

export function isGateMetaLaneCommand(command) {
  return Array.isArray(command)
    && command.length === 4
    && command[0] === 'node'
    && command[1] === GATE_META_TEST_RUNNER
    && command[2] === '--lane'
    && typeof command[3] === 'string'
    && LANE_ID.test(command[3])
}

function laneKeys(lane) {
  const base = ['id', 'storybook', 'membership', 'memberTimeoutMs', 'memberTimeoutOverrides', 'totalTimeoutMs', 'members']
  return lane?.storybook === 'lane-build' ? [...base, 'storybookBuildTimeoutMs'] : base
}

/**
 * 驗證 lane 宣告的形狀與預算(不看成員是否等於現行 inventory —— 那一步在 validateGateMetaLanes)。
 * @returns {{ runner: string, lanes: object[] }} 原物件(驗過)
 */
function validateGateMetaLaneShapes(pairedMeta) {
  assertLaneExactKeys(pairedMeta, ['runner', 'lanes'], 'pairedMeta')
  if (pairedMeta.runner !== GATE_META_TEST_RUNNER) laneFail(`pairedMeta.runner must be ${GATE_META_TEST_RUNNER}`)
  if (!Array.isArray(pairedMeta.lanes) || pairedMeta.lanes.length === 0) laneFail('pairedMeta.lanes must be a non-empty array')
  const ids = pairedMeta.lanes.map(lane => lane?.id)
  assertSortedUniqueList(ids, 'lane ids')
  const remainder = pairedMeta.lanes.filter(lane => lane?.membership === 'remainder')
  if (remainder.length !== 1) laneFail(`exactly one lane must have membership "remainder";got ${remainder.length}`)
  if (remainder[0].storybook !== 'absent') {
    laneFail(`remainder lane ${remainder[0].id} must be storybook "absent" —— 沒宣告的 meta-test 不得在預設 lane 裡默默拿到建置`)
  }
  for (const lane of pairedMeta.lanes) {
    assertLaneExactKeys(lane, laneKeys(lane), `lane ${lane?.id ?? '<missing>'}`)
    if (!LANE_ID.test(lane.id)) laneFail(`lane id is invalid:${JSON.stringify(lane.id)}`)
    if (!GATE_META_LANE_STORYBOOK_MODES.includes(lane.storybook)) laneFail(`lane ${lane.id} storybook mode is invalid:${JSON.stringify(lane.storybook)}`)
    if (!GATE_META_LANE_MEMBERSHIPS.includes(lane.membership)) laneFail(`lane ${lane.id} membership is invalid:${JSON.stringify(lane.membership)}`)
    assertBudget(lane.totalTimeoutMs, `lane ${lane.id} totalTimeoutMs`, MAX_LANE_TOTAL_MS)
    assertBudget(lane.memberTimeoutMs, `lane ${lane.id} memberTimeoutMs`, lane.totalTimeoutMs)
    const buildBudget = lane.storybook === 'lane-build' ? lane.storybookBuildTimeoutMs : 0
    if (lane.storybook === 'lane-build') assertBudget(buildBudget, `lane ${lane.id} storybookBuildTimeoutMs`, lane.totalTimeoutMs)
    assertSortedUniqueList(lane.members, `lane ${lane.id} members`)
    if (lane.membership === 'declared' && lane.members.length === 0) laneFail(`declared lane ${lane.id} has no members`)
    for (const member of lane.members) {
      if (!isLaneMemberPath(member)) laneFail(`lane ${lane.id} member is neither a test-*.mjs nor a checker gate under scripts/:${JSON.stringify(member)}`)
    }
    if (!Array.isArray(lane.memberTimeoutOverrides)) laneFail(`lane ${lane.id} memberTimeoutOverrides must be an array`)
    assertSortedUniqueList(lane.memberTimeoutOverrides.map(override => override?.path), `lane ${lane.id} memberTimeoutOverrides paths`)
    const members = new Set(lane.members)
    let largest = lane.memberTimeoutMs
    for (const override of lane.memberTimeoutOverrides) {
      assertLaneExactKeys(override, ['path', 'timeoutMs'], `lane ${lane.id} memberTimeoutOverride`)
      if (!members.has(override.path)) laneFail(`lane ${lane.id} overrides the budget of a non-member:${override.path}`)
      assertBudget(override.timeoutMs, `lane ${lane.id} budget for ${override.path}`, lane.totalTimeoutMs)
      if (override.timeoutMs === lane.memberTimeoutMs) laneFail(`lane ${lane.id} override for ${override.path} repeats the lane default`)
      largest = Math.max(largest, override.timeoutMs)
    }
    // 最大的那一支在 build 之後仍拿得到它的完整單支預算,並留得下清理時間 —— 否則那支的預算只是寫好看的。
    const floor = buildBudget + largest + GATE_META_LANE_CLEANUP_RESERVE_MS
    if (floor > lane.totalTimeoutMs) {
      laneFail(`lane ${lane.id} totalTimeoutMs ${lane.totalTimeoutMs} cannot fit storybook build ${buildBudget} + largest per-test budget ${largest} + cleanup reserve ${GATE_META_LANE_CLEANUP_RESERVE_MS}`)
    }
  }
  return pairedMeta
}

// ── 需要 storybook-static 的 meta-test 不得落在 storybook: "absent" 的 lane(2026-12-06,BL-055 夜間第一次讀回)──
// 夜間 run 47644066896 core lane 8 支「放錯 lane」:新的瀏覽器 meta-test 沒宣告 lane → 產生器把它放進 remainder(core,保證
// 沒有建置)→ 只有夜間 runner 跑到它、看到「缺 storybook-static」才判紅。PR 一輪從不跑 run-gate-meta-tests,所以 PR 抓不到;
// 夜間又連紅在安裝依賴好幾天,最早的那支(a17339b1,12-02)到 12-06 才第一次被看到。
// 這裡在**宣告層**判:meta-test 經 runGateSelftestMeta 跑的閘(或成員自己:手寫的 meta-test、自己配自己的閘)呼叫了「沒有建置就印 MISSING-BUILD」的
// 那幾個入口(lib/launch-browser.mjs 的 requireStorybookBuild / requireFreshStorybookBuild、讀 storybook-static 的
// lib/a11y-static-server.mjs startA11yStaticServer)→ 它需要建置。這是代理量(M37):真正的性質是「跑起來印缺建置」,
// 由夜間 runner 的 misassigned 判定(scripts/tools/run-gate-meta-tests.mjs)當後盾;這裡讓 governance:check(每個 PR,
// harness-authority-bindings 階段的 --check)在合併前就紅,而不是等到合併後的夜間。新的建置入口要加進這條式子。
// 認得的兩種寫法:`runGateSelftestMeta('scripts/x.mjs'…)`,以及 `const GATE = 'scripts/x.mjs'` 再 `runGateSelftestMeta(GATE…)`
//(2026-12-06 規格核對 M1:第二種原本認不出,17 支用它、其中 5 支需要建置,放回 core 時 PR 照綠)。
// 已知限制:自己 spawnSync 閘的手寫 meta-test(header-tabs-slot、data-table-invariants、data-table-scroll-perception)
// 判定式看不到它跑的是哪支閘 → 只認 meta 自己的原始碼;這幾支放錯 lane 仍只由夜間 runner 抓。
// 不擴成「meta 原始碼提到任何會讀建置的閘」:test-hover-reveal-uniform-actions-invariant 刻意跑在 core,那樣會誤判它。
const STORYBOOK_BUILD_ENTRYPOINT = /\b(?:requireStorybookBuild|requireFreshStorybookBuild|startA11yStaticServer)\s*\(/u
export { gateBaselineCommands } from './script-placement.mjs'
export function gateMetaSelftestTargets(source) {
  return sortedUnique(gateMetaTargetPaths(source))
}

/** 一個執行單位經共用跑法跑的是哪幾支閘:閘成員就是它自己;測試檔是它的原始碼呼叫 runGateSelftestMeta 點名的。 */
export function gateMetaMemberTargets(member, source) {
  return isGateMember(member) ? [member] : gateMetaSelftestTargets(source)
}

/** 這個分道成員(測試檔或閘)跑起來是否需要 storybook-static(靜態判定,定義見上)。 */
export function gateMetaTestRequiresStorybookBuild(root, metaPath) {
  const base = resolve(root)
  const read = (path) => {
    const absolute = resolve(base, path)
    if (!absolute.startsWith(`${base}${sep}`) || !existsSync(absolute)) return ''
    return readFileSync(absolute, 'utf8')
  }
  const source = read(metaPath)
  if (STORYBOOK_BUILD_ENTRYPOINT.test(source)) return true
  return gateMetaSelftestTargets(source).some(gate => STORYBOOK_BUILD_ENTRYPOINT.test(read(gate)))
}

/** runnable 裡需要 storybook-static 的那些(排序、去重)。 */
export function gateMetaStorybookRequiredPaths(root, runnablePaths) {
  return sortedUnique((runnablePaths ?? []).filter(path => gateMetaTestRequiresStorybookBuild(root, path)))
}

/**
 * 完整驗證:形狀、預算,而且全部 lane 的成員**恰好**分割 runnable(不多、不少、不重疊)。
 * 給了 `storybookRequiredPaths`(gateMetaStorybookRequiredPaths 的結果)時,另驗其中每一支都不在 storybook: "absent" 的 lane。
 * @param {object} pairedMeta harness-source-inventory.json 的 pairedMeta
 * @param {{ runnablePaths: string[], storybookRequiredPaths?: string[] }} options 現行 gate-meta inventory 的 runnable(每筆配對的 rel)
 */
export function validateGateMetaLanes(pairedMeta, { runnablePaths, storybookRequiredPaths } = {}) {
  validateGateMetaLaneShapes(pairedMeta)
  if (!Array.isArray(runnablePaths)) laneFail('runnable gate meta-test paths are required')
  const expected = sortedUnique(runnablePaths)
  const owner = new Map()
  for (const lane of pairedMeta.lanes) {
    for (const member of lane.members) {
      if (owner.has(member)) laneFail(`${member} is declared in two lanes:${owner.get(member)} and ${lane.id}`)
      owner.set(member, lane.id)
    }
  }
  const runnable = new Set(expected)
  const stale = [...owner.keys()].filter(path => !runnable.has(path)).sort(compareUtf8Bytes)
  if (stale.length) laneFail(`lane members are not runnable gate meta-tests (renamed, removed or excluded):${stale.map(path => `${path}@${owner.get(path)}`).join(', ')}`)
  const unowned = expected.filter(path => !owner.has(path))
  if (unowned.length) laneFail(`runnable gate meta-tests are in no lane (run npm run governance:generate):${unowned.join(', ')}`)
  if (storybookRequiredPaths !== undefined) {
    if (!Array.isArray(storybookRequiredPaths)) laneFail('storybookRequiredPaths must be an array')
    const absent = new Set(pairedMeta.lanes.filter(lane => lane.storybook === 'absent').map(lane => lane.id))
    const misplaced = sortedUnique(storybookRequiredPaths).filter(path => absent.has(owner.get(path)))
    if (misplaced.length) {
      laneFail(`meta-tests that need storybook-static sit in a storybook "absent" lane(它們在那裡只會印「缺 storybook-static」、`
        + `夜間判「放錯 lane」)—— 宣告到 storybook: "lane-build" 的 lane 並附實測單支預算:${misplaced.map(path => `${path}@${owner.get(path)}`).join(', ')}`)
    }
  }
  return pairedMeta
}

/**
 * governance:generate 用:remainder lane 的成員 = runnable − 其他 lane 的宣告;宣告裡有不再 runnable 的成員 → 丟例外點名
 * (不默默丟掉:被改名的瀏覽器 meta-test 若被掉進 remainder,會在沒有建置的 lane 裡紅 —— 要人重新宣告)。
 */
export function synchronizeGateMetaLaneMembers(pairedMeta, { runnablePaths, storybookRequiredPaths } = {}) {
  const next = structuredClone(pairedMeta)
  if (!Array.isArray(next?.lanes)) laneFail('pairedMeta.lanes must be a non-empty array')
  const remainders = next.lanes.filter(lane => lane?.membership === 'remainder')
  if (remainders.length !== 1) laneFail(`exactly one lane must have membership "remainder";got ${remainders.length}`)
  const declared = new Set(next.lanes
    .filter(lane => lane !== remainders[0])
    .flatMap(lane => (Array.isArray(lane?.members) ? lane.members : [])))
  remainders[0].members = sortedUnique(runnablePaths ?? []).filter(path => !declared.has(path))
  return validateGateMetaLanes(next, { runnablePaths, storybookRequiredPaths })
}

/** 每支成員的明文單支預算(override 優先,否則 lane 預設)。 */
export function gateMetaLaneMemberBudgets(lane) {
  const overrides = new Map(lane.memberTimeoutOverrides.map(override => [override.path, override.timeoutMs]))
  return lane.members.map(path => ({ path, budgetMs: overrides.get(path) ?? lane.memberTimeoutMs }))
}
