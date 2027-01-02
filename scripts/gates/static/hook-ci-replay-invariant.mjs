#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「2. hook 不是信任邊界:會擋的 hook 裡的確定性檢查,一律要有 CI 那一份。」
 * @gate-contract
 *   保證: failure-class-registry.json hookCiCopies 宣告「CI 那一份 = 本腳本」的每一支會擋的 hook,在 PR CI 以寫入當下同一支
 *         hook、同一份輸入合約(與消費端 governance-check.mjs 的 CI 重播逐欄相同的 payload / 環境 / 結果判讀)對 DS 樹每個
 *         會被它看的已追蹤檔重播一次;寫入當下會擋的內容,在 PR 一樣擋(rule-placement.md「觸發層級」補充 2:hook 不是信任邊界)。
 *         既有違規凍結在 scripts/data/hook-ci-replay-baseline.json(逐格逐行指紋,只准縮)。
 *   紅: 任一 (hook, event, 檔) 出現基準外的違規行 → 列出 hook / 檔 / 原文,exit 1;基準裡的格已經不紅 → 要求 --update-baseline 縮小,exit 1;
 *       `--selftest` 用合成檔證明:一支宣告的 hook 對違規內容紅、對乾淨內容綠、基準內的不擋、基準外多一行就擋。
 *   綠: 每格都乾淨,或只剩基準裡登記的違規行(同一指紋多重集合)。
 *   儀器失效(exit 2): 宣告的 hook 沒註冊在檔案寫入事件 / 本體不存在 / 子行程結束碼或輸出不合 hook 輸出合約(與
 *       governance-check.mjs 同一支 interpretProviderHookChildResult 判)/ 逾時 / 一個檔都沒掃到 —— 不讀成通過。
 *
 * ── 為什麼有這支(BL-279 (1))──
 * 會擋的 hook 只在 AI 寫入當下跑;不經 hook 的寫入(人手改、別的工具、hook 被關掉)不會被它看到。消費端早就以
 * governance-check.mjs 對整棵樹重播 fork manifest 的 ciReplay(16 支),DS 自己卻沒有。本閘把同一套重播接到 DS PR CI,
 * 並涵蓋只在 DS 註冊、不出貨的判內容 hook(2026-12-07 共 29 支;清單只住 failure-class-registry.json hookCiCopies)。
 *
 * ── 新檔模式(--added-since=<PR base>)──
 * 有些規則只判「新建一個檔」(enforce_home_charter / check_ssot_header_declaration / check_naming_and_abstraction D.1):一般模式重播時
 * 檔已在磁碟上,hook 第一道就放行(空的 CI 那一份,M37)。新檔模式對 PR 新增的每個檔,在 HEAD 的 detached worktree 裡把它暫時移開,
 * 以 PreToolUse Write 重播;寫入當下一定有一個「正在寫的 provider」,CI 不知道是誰,所以對 providers.json 每個 provider 各跑一次、任一紅就紅。
 * 新檔模式的紅不進基準(新增的檔沒有既有欠債)。
 *
 * ── 耗時與分片(2026-12-07 量測;CI 數字讀自下列 run 的 job 起訖時間)──
 * 每次子行程 CPU(user+sys)227–241 ms、牆鐘 107–142 ms(本機 --concurrency=3 仿 4 vCPU runner,三片 1/100 各一次)。
 * 全樹一般模式 29 支 × 2810 檔 → 約 28.3k 次(本機整樹三片合計 28276 次)。三片時每片約 9.4k 次 ÷ 3 個 worker
 * ≈ 6–8 分(Linux 起子行程若比本機沙箱便宜 2 倍)到 16.8 分(與本機同價)—— 上端超過 job 上限 15 分,
 * 所以分六片(ci.yml hooks-ci-replay matrix):每片約 4.7k 次 ≈ 3–8.4 分 + 安裝依賴 < 1 分(PR run 47133567850 讀回 24 秒)。
 * PR 牆鐘不由最長 job 決定,由排隊決定:讀回 PR run 47133567850 牆鐘 30.4 分 > 最長 job 19.7 分(+10.6 分才開始)、
 * main run 47612195089 37.1 分 > 23.9 分(+12.9 分),有效並行約 22 → 本 job 合計 job·分(約 25–51)÷ 22
 * ≈ 牆鐘多 1.2–2.3 分(六片比三片多 3 次安裝,約 +0.1 分),< 3 分,不照 T4(rule-placement.md「觸發層級」)改排程。
 * 第一次 CI 讀回任一片 > 12 分 → 再加片(用 job 起訖時間校正,不靠本機推估)。
 * 新檔模式只在第 0 片跑:HEAD~32 的 18 個新增檔 × 3 provider = 117 次、61 秒(與「每檔 × 有 PreToolUse Write 註冊且副檔名在範圍內的 hook」
 * 逐一算出的 39 × 3 相符)。
 *
 * ── 跟消費端重播一致的部分(改一處看兩處:scripts/governance-check.mjs replayInvocation / interpretReplayResult)──
 * - payload:hook_event_name / tool_name(matcher 裡第一個 Write / Edit / MultiEdit)/ tool_input 帶整份檔(content = new_string = 檔案全文)/
 *   proposed-text-v1 另帶 governance_write_state;changed_paths。
 * - 環境:GOVERNANCE_STATIC_REPLAY=1、GOVERNANCE_STRICT_REPLAY=1、GOVERNANCE_READ_ONLY=1、遙測關、沒有對話紀錄(TRANSCRIPT_TRUST unavailable)、
 *   GOVERNANCE_REPLAY_MEMO_DIR 每次執行一個私有暫存夾。
 * - 判讀:exit 2 = 擋;exit 0 + governanceContext 訊息 = 違規(消費端同樣算 content-violation);其餘形狀 = 儀器失效。
 * - 副檔名預篩:hook 原始碼有 `# @replay-path-suffixes:` 宣告就照它(scripts/lib/replay-path-scope.mjs 同一支解析);沒有宣告的每個檔都跑。
 * 不同的部分:跑的是 DS 自己註冊的 hook(packages/design-system/ds-canonical/hooks/,不是 fork 出貨版),掃的是 git 已追蹤的檔扣掉
 * infra/governance/protected-root-classification.json 列為 generated-output / non-authority-exclusion 的路徑(那些不經寫入 hook,由產生器與
 * governance:check 管)。
 *
 * ── 只重播改到的檔(--changed-since=<base>;推送前本機用,BL-1021)──
 * 全部重播本機要 818 秒,所以只在 CI 跑;但 2026-12-31 六輪裡有三輪因為它紅(52963412109、52973881222、53015019937),每次都是改到的那支檔。
 * 這個模式只重播 <base> 與 HEAD 的共同祖先之後改到的已追蹤檔(含新檔模式),判法、基準與紅綠跟整棵樹那一份同一套;沒改到的檔由 CI 判。
 * 沒有改到任何重播類檔 = 綠並印出來,不讀成整棵樹都過。
 *
 * 用法:node scripts/gates/static/hook-ci-replay-invariant.mjs [--added-since=<base commit>] [--shard=i/n] [--update-baseline] [--selftest]
 *       推送前:--changed-since=<base commit>(不能跟 --shard / --added-since / --update-baseline 一起用)
 *       量測:[--hooks=a.sh,b.py(不比基準)] [--added-only] [--json-out=<檔>] [--concurrency=N]
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { interpretProviderHookChildResult } from '../../lib/provider-hook-output-transport.mjs'
import { parseReplayPathScope, replayPathInScope, REPLAY_PATH_SCOPE_MARKER } from '../../lib/replay-path-scope.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const SELF = 'scripts/gates/static/hook-ci-replay-invariant.mjs'
const REGISTRY = 'packages/design-system/ds-canonical/references/failure-class-registry.json'
const REGISTRATIONS = 'packages/design-system/ds-canonical/hooks/registrations.json'
const HOOKS_DIR = 'packages/design-system/ds-canonical/hooks'
const CLASSIFICATION = 'infra/governance/protected-root-classification.json'
const BASELINE = 'scripts/data/hook-ci-replay-baseline.json'
const PROVIDERS = 'packages/governance/canonical/providers.json'
// 單檔上限、子行程輸出上限、子行程逾時:與消費端重播同值,直接讀 scripts/governance-check.mjs 那三個常數(單一住處,不抄數字);
// 讀不到 = 儀器失效(consumerReplayLimit)。
const CONSUMER_REPLAY = 'scripts/governance-check.mjs'
// 與 governance-check.mjs collectSourceFiles 同一個「重播類檔」判定。
const REPLAY_CLASS = /\.(?:[cm]?[jt]sx?|css|mdx?|html|json|sh|py)$/
const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit']
const REPLAY_EVENTS = new Set(['PreToolUse', 'PostToolUse'])
const RUNTIME_OF = { bash: 'bash', python3: 'python3', node: 'node' }
const EXCLUDED_CLASSIFICATIONS = new Set(['generated-output', 'non-authority-exclusion'])

export class InstrumentError extends Error {}
const instrument = (message) => { throw new InstrumentError(message) }

/** 消費端重播的上限常數(`const <name> = 16 * 1024 * 1024` 這種純數字乘積);讀不到或形狀變了 = 儀器失效。 */
export function consumerReplayLimit(root, name) {
  const text = readFileSync(join(root, CONSUMER_REPLAY), 'utf8')
  const match = text.match(new RegExp(`^const ${name} = ([0-9][0-9 *]*)$`, 'm'))
  if (!match) instrument(`${CONSUMER_REPLAY} 讀不到 ${name}(消費端重播的同一個上限)—— 不猜一個數字`)
  return match[1].split('*').map((part) => Number(part.trim())).reduce((product, factor) => product * factor, 1)
}

const args = process.argv.slice(2)
const valueOf = (name) => args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)

/** 宣告「CI 那一份 = 本腳本」的 hook(registry.hookCiCopies)。 */
export function declaredHooks(registry) {
  return Object.entries(registry?.hookCiCopies ?? {})
    .filter(([, targets]) => Array.isArray(targets) && targets.includes(SELF))
    .map(([hook]) => hook)
    .sort()
}

/** 一支 hook 在檔案寫入事件上的每一筆註冊(event / matcher / outputMode / inputContract / runtime)。 */
export function replayRegistrations(registrations, hook) {
  const rows = []
  for (const [event, groups] of Object.entries(registrations?.hooks ?? {})) {
    for (const group of groups ?? []) {
      for (const entry of group.hooks ?? []) {
        if (entry.hook !== hook) continue
        const tools = String(group.matcher ?? '').split('|').filter(Boolean)
        const tool = WRITE_TOOLS.find((name) => tools.includes(name))
        if (!REPLAY_EVENTS.has(event) || !tool) continue
        rows.push({ hook, event, matcher: group.matcher, tool, outputMode: entry.outputMode, inputContract: entry.inputContract ?? 'event-v1', runtime: entry.runtime })
      }
    }
  }
  return rows
}

/** 不經寫入 hook 的路徑(產生物 / 非權威):從 protected-root-classification.json 讀,不另抄一份。 */
export function excludedMatcher(classification) {
  const rows = (classification?.entries ?? []).filter((entry) => EXCLUDED_CLASSIFICATIONS.has(entry.classification))
  if (!rows.length) instrument(`${CLASSIFICATION} 讀不到任何 generated-output / non-authority-exclusion 列 —— 量具壞了,不是「沒有產生物」`)
  const trees = rows.filter((row) => row.match === 'tree').map((row) => ({ root: row.path.replace(/\/\*\*$/, ''), excludes: row.excludes ?? [] }))
  const files = new Set(rows.filter((row) => row.match === 'file').map((row) => row.path))
  return (path) => files.has(path)
    || trees.some(({ root, excludes }) => (path === root || path.startsWith(`${root}/`)) && !excludes.some((ex) => path === ex || path.startsWith(`${ex}/`)))
}

/** 與 governance-check.mjs contentDebtItems 同一個正規化:去掉 repo / 暫存根、數字換 #、空白收成一格;逐行指紋。 */
export function violationLines(detail, roots) {
  const lines = String(detail || '').split(/\r?\n/).map((raw) => {
    let text = String(raw)
    for (const root of roots) text = text.split(`${root}/`).join('').split(root).join('<root>')
    return text.replace(/[0-9]+/g, '#').replace(/\s+/g, ' ').trim()
  }).filter(Boolean)
  return (lines.length ? lines : ['<no detail>']).map((text) => ({ fingerprint: createHash('sha256').update(text).digest('hex').slice(0, 16), text: text.slice(0, 240) }))
}

/** 多重集合差:observed 中多於 allowed 的那些(依指紋計數)。 */
export function multisetMinus(observed, allowed) {
  const counts = new Map()
  for (const fp of allowed) counts.set(fp, (counts.get(fp) ?? 0) + 1)
  const extra = []
  for (const item of observed) {
    const left = counts.get(item.fingerprint) ?? 0
    if (left > 0) counts.set(item.fingerprint, left - 1)
    else extra.push(item)
  }
  return extra
}

export const cellKey = ({ hook, event, file }) => `${hook}\t${event}\t${file}`

/** 判定:observed = Map<cellKey, items[]>、baseline = { cells: { key: [fingerprint] } } → { added, stale }。純函式。 */
export function judge(observed, baselineCells) {
  const added = []
  const stale = []
  for (const [key, items] of observed) {
    const extra = multisetMinus(items, baselineCells[key] ?? [])
    if (extra.length) added.push({ key, extra })
  }
  for (const [key, fingerprints] of Object.entries(baselineCells)) {
    const now = observed.get(key) ?? []
    const nowCounts = new Map()
    for (const item of now) nowCounts.set(item.fingerprint, (nowCounts.get(item.fingerprint) ?? 0) + 1)
    const allowedCounts = new Map()
    for (const fp of fingerprints) allowedCounts.set(fp, (allowedCounts.get(fp) ?? 0) + 1)
    for (const [fp, count] of allowedCounts) if ((nowCounts.get(fp) ?? 0) < count) { stale.push(key); break }
  }
  return { added, stale }
}

/**
 * 基準檔的內容(純函式;--update-baseline 寫的就是它)。cells = 每格的指紋,判定只讀它;texts = 指紋 → 那一行原文,只給人讀。
 * 同一行在很多檔都會出現,所以原文照指紋只存一次,不在每一格各抄一份。
 */
export function baselineDocument(observed) {
  const byKey = ([a], [b]) => (a < b ? -1 : 1)
  const sorted = [...observed].sort(byKey)
  const texts = new Map(sorted.flatMap(([, items]) => items.map((item) => [item.fingerprint, item.text])))
  return {
    note: `${SELF} 的既有違規凍結名單:cells = 每格(hook \\t event \\t 檔)違規行的指紋(正規化同 governance-check.mjs contentDebtItems:去掉根目錄、數字換 #),只准縮;texts = 指紋對到的那一行原文,每種只存一次、只給人讀。改動只經 --update-baseline,新增的格會出現在 PR diff。`,
    cellCount: sorted.length,
    cells: Object.fromEntries(sorted.map(([key, items]) => [key, items.map((item) => item.fingerprint).sort()])),
    texts: Object.fromEntries([...texts].sort(byKey)),
  }
}

function startChild(command, commandArgs, options) {
  return new Promise((resolvePromise) => {
    let error = null
    let child
    const out = { stdout: [], stderr: [] }
    const bytes = { stdout: 0, stderr: 0 }
    try {
      child = spawn(command, commandArgs, { cwd: options.cwd, env: options.env, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (spawnError) {
      resolvePromise({ error: spawnError, status: null, stdout: '', stderr: '' })
      return
    }
    const timer = setTimeout(() => { error = Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }); try { child.kill('SIGKILL') } catch {} }, options.timeout)
    for (const stream of ['stdout', 'stderr']) {
      child[stream].on('data', (chunk) => {
        bytes[stream] += chunk.length
        if (bytes[stream] > options.maxBuffer) { error = Object.assign(new Error('ENOBUFS'), { code: 'ENOBUFS' }); try { child.kill('SIGKILL') } catch {} return }
        out[stream].push(chunk)
      })
    }
    child.on('error', (spawnError) => { error ??= spawnError })
    child.on('close', (status) => {
      clearTimeout(timer)
      resolvePromise({ error, status, stdout: Buffer.concat(out.stdout).toString('utf8'), stderr: Buffer.concat(out.stderr).toString('utf8') })
    })
    child.stdin.on('error', () => {})
    child.stdin.end(options.input)
  })
}

/** 與 governance-check.mjs replayInvocation 逐欄相同的 payload 與環境(corpus 根 = DS repo 本身)。 */
export function replayInvocation({ root, file, body, registration, memoDir, hookPath, limits, provider = 'ci-replay', nodeOptions = '' }) {
  const absoluteFile = join(root, file)
  const proposedState = registration.inputContract === 'proposed-text-v1' ? { schemaVersion: 1, path: file, kind: 'text', content: body } : null
  const materialized = { file_path: absoluteFile, path: absoluteFile, content: body, new_string: body, ...(proposedState ? { governance_write_state: proposedState } : {}) }
  const payload = JSON.stringify({
    hook_event_name: registration.event,
    event: registration.event,
    tool_name: registration.tool,
    tool: 'write_file',
    operation: 'write',
    tool_input: { ...materialized, edits: [materialized], changed_paths: [absoluteFile] },
    ...(proposedState ? { governance_write_state: proposedState } : {}),
    changed_paths: [absoluteFile],
  })
  return {
    command: RUNTIME_OF[registration.runtime],
    args: [hookPath],
    options: {
      cwd: root,
      input: Buffer.from(payload),
      timeout: limits.childTimeoutMs,
      maxBuffer: limits.childOutputBytes,
      env: {
        PATH: process.env.PATH ?? '/usr/bin:/bin',
        HOME: process.env.HOME ?? tmpdir(),
        TMPDIR: process.env.TMPDIR ?? tmpdir(),
        LANG: 'C', LC_ALL: 'C', NO_COLOR: '1', PYTHONDONTWRITEBYTECODE: '1', PYTHONNOUSERSITE: '1',
        CLAUDE_PROJECT_DIR: root,
        GOVERNANCE_PROJECT_DIR: root,
        GOVERNANCE_CORPUS_ROOT: root,
        GOVERNANCE_PROVIDER: provider,
        GOVERNANCE_SELF_PROVIDER: provider,
        GOVERNANCE_READ_ONLY: '1',
        GOVERNANCE_TELEMETRY_OPT_IN: '0',
        GOVERNANCE_STRICT_REPLAY: '1',
        GOVERNANCE_STATIC_REPLAY: '1',
        GOVERNANCE_RUNTIME_ROOT: '',
        GOVERNANCE_STATE_DIR: '',
        GOVERNANCE_TRANSCRIPT_PATH: '',
        GOVERNANCE_TRANSCRIPT_TRUST: 'unavailable',
        GOVERNANCE_WRITE_STATE_TRUST: proposedState ? 'runner-v1' : 'unavailable',
        GOVERNANCE_REPLAY_MEMO_DIR: memoDir,
        // 只有新檔模式帶(hiddenModuleLoader):其餘與 governance-check.mjs 逐欄相同
        ...(nodeOptions ? { NODE_OPTIONS: nodeOptions } : {}),
      },
    },
  }
}

/** 與 governance-check.mjs interpretReplayResult 同一個判讀(同一支 interpretProviderHookChildResult)。 */
export function interpretResult({ registration, result }) {
  if (result.error) return { kind: 'integrity', detail: `子行程 ${result.error.code ?? result.error.message}` }
  if (result.status === 70) return { kind: 'integrity', detail: (result.stderr || result.stdout).trim() || 'exit 70' }
  if (result.stderr.includes('GOVERNANCE_INTEGRITY:')) return { kind: 'integrity', detail: 'child output contains the reserved governance integrity marker' }
  try {
    const interpreted = interpretProviderHookChildResult({ status: result.status, outputMode: registration.outputMode, event: registration.event, stdout: result.stdout, stderr: result.stderr })
    if (interpreted.kind === 'clean') return interpreted
    if (interpreted.kind === 'policy-block') return { kind: 'violation', detail: interpreted.reason }
    if (interpreted.kind === 'governance-context') return { kind: 'violation', detail: interpreted.message }
    if (interpreted.kind === 'governance-decision') return { kind: 'violation', detail: interpreted.reason }
    return { kind: 'integrity', detail: `未知結果 ${interpreted.kind}` }
  } catch (error) {
    return { kind: 'integrity', detail: error.message }
  }
}

/** 重播:回傳 { cells: Map<key, {registration, file, detail}>, executions, prefiltered, files, integrity: [] }。 */
export async function replay({ root, hooks, files, concurrency, syntheticBodies = null, asNew = false, provider = 'ci-replay', nodeOptions = '' }) {
  const registrations = JSON.parse(readFileSync(join(root, REGISTRATIONS), 'utf8'))
  const plans = []
  for (const hook of hooks) {
    const rows = replayRegistrations(registrations, hook)
    if (!rows.length) instrument(`${hook}:宣告 CI 那一份 = ${SELF},但它沒有註冊在 PreToolUse / PostToolUse 的檔案寫入(Write / Edit / MultiEdit)上,無從重播`)
    const hookPath = join(root, HOOKS_DIR, hook)
    if (!existsSync(hookPath)) instrument(`${hook}:hook 本體不存在(${HOOKS_DIR}/${hook})`)
    const source = readFileSync(hookPath, 'utf8')
    let suffixes = null
    if (source.split('\n').some((line) => line.trimStart().startsWith(REPLAY_PATH_SCOPE_MARKER))) {
      suffixes = parseReplayPathScope(source, { file: `${HOOKS_DIR}/${hook}`, kind: hook.endsWith('.py') ? 'python' : 'bash' }).suffixes
    }
    for (const registration of rows) {
      if (!RUNTIME_OF[registration.runtime]) instrument(`${hook}:不認得的 runtime ${registration.runtime}`)
      // 新檔模式:寫入當下「新建一個檔」= Write 工具、檔案還不在磁碟上;只有 PreToolUse 看得到這個狀態(PostToolUse 時檔已寫好,
      // 與一般模式相同),所以只重播 matcher 含 Write 的 PreToolUse 註冊。
      if (asNew) {
        if (registration.event !== 'PreToolUse' || !String(registration.matcher).split('|').includes('Write')) continue
        plans.push({ registration: { ...registration, tool: 'Write' }, hookPath, suffixes, label: `${registration.event}:新檔` })
      } else plans.push({ registration, hookPath, suffixes, label: registration.event })
    }
  }
  const limits = {
    sourceBytes: consumerReplayLimit(root, 'maxReplaySourceBytes'),
    childOutputBytes: consumerReplayLimit(root, 'maxReplayChildOutputBytes'),
    childTimeoutMs: consumerReplayLimit(root, 'replayChildTimeoutMs'),
  }
  const memoDir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'hook-ci-replay-memo-'))
  const roots = [root, memoDir].sort((a, b) => b.length - a.length)
  const jobs = []
  let prefiltered = 0
  for (const file of files) for (const plan of plans) {
    if (plan.suffixes && !replayPathInScope(file, plan.suffixes)) { prefiltered += 1; continue }
    jobs.push({ file, plan })
  }
  const bodies = new Map(syntheticBodies ? Object.entries(syntheticBodies) : [])
  const bodyOf = (file) => {
    if (!bodies.has(file)) {
      const buffer = readFileSync(join(root, file))
      if (buffer.length > limits.sourceBytes) instrument(`${file} 超過 ${limits.sourceBytes} bytes(消費端重播同一個上限)`)
      bodies.set(file, buffer.toString('utf8'))
    }
    return bodies.get(file)
  }
  const cells = new Map()
  const integrity = []
  const perHookMs = new Map()
  let next = 0
  const worker = async () => {
    while (next < jobs.length) {
      const { file, plan } = jobs[next++]
      const invocation = replayInvocation({ root, file, body: bodyOf(file), registration: plan.registration, memoDir, hookPath: plan.hookPath, limits, provider, nodeOptions })
      const started = Date.now()
      const result = await startChild(invocation.command, invocation.args, invocation.options)
      perHookMs.set(plan.registration.hook, (perHookMs.get(plan.registration.hook) ?? 0) + Date.now() - started)
      const verdict = interpretResult({ registration: plan.registration, result })
      const key = cellKey({ hook: plan.registration.hook, event: plan.label, file })
      if (verdict.kind === 'integrity') integrity.push({ key, detail: verdict.detail })
      else if (verdict.kind === 'violation') cells.set(key, { items: violationLines(verdict.detail, roots), detail: verdict.detail })
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker))
  } finally {
    rmSync(memoDir, { recursive: true, force: true })
  }
  return { cells, executions: jobs.length, prefiltered, integrity, perHookMs }
}

/**
 * PR 新增的檔(git diff --diff-filter=A <base> HEAD)以「寫進一個還沒有它的樹」重播:在 HEAD 的 detached worktree 裡把那一個檔
 * 暫時移開,PreToolUse 的 Write 註冊照寫入當下的新檔判定跑(新檔專屬的規則:檔頭宣告 / home charter / 新元件抽象 …)。
 * 一般模式重播時檔已在磁碟上,這些 hook 第一道就放行 —— 沒有這一段,它們的 CI 那一份是空的(M37)。
 * 新檔模式的紅不進基準(新增的檔沒有既有欠債;它依 base 而變,進基準會在下一個 PR 變成要縮的假欠債)。
 * 寫入當下一定有一個「正在寫的 provider」(enforce_home_charter 依它的 managed roots 判 home);CI 不知道是誰寫的,
 * 所以對 packages/governance/canonical/providers.json 的每一個 provider 各跑一次,任一個紅就紅(取最嚴)。
 */
export async function replayAddedFiles({ root, hooks, base, concurrency }) {
  const verified = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { cwd: root, encoding: 'utf8' })
  if (verified.status !== 0) instrument(`--added-since 的 ${base} 不是這個 repo 裡的 commit(CI 簽出要 fetch-depth: 0)—— 讀不到 PR 新增了哪些檔,不讀成「沒有新檔」`)
  const diff = spawnSync('git', ['diff', '--name-only', '--diff-filter=A', '-z', verified.stdout.trim(), 'HEAD'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (diff.status !== 0) instrument(`git diff --diff-filter=A 失敗:${diff.stderr}`)
  const tracked = new Set(trackedReplayFiles(root))
  const added = diff.stdout.split('\0').filter((path) => path && tracked.has(path)).sort()
  const result = { cells: new Map(), executions: 0, prefiltered: 0, integrity: [], perHookMs: new Map(), added }
  if (!added.length) return result
  const providers = (JSON.parse(readFileSync(join(root, PROVIDERS), 'utf8')).providers ?? []).map((entry) => entry.id)
  if (!providers.length || providers.some((id) => !/^[a-z][a-z0-9-]*$/.test(id))) instrument(`${PROVIDERS} 讀不到 provider id(或形狀不對):${JSON.stringify(providers)}`)
  result.providers = providers
  const holder = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'hook-ci-replay-new-'))
  const tree = join(holder, 'tree')
  const made = spawnSync('git', ['worktree', 'add', '--detach', '--quiet', tree, 'HEAD'], { cwd: root, encoding: 'utf8' })
  if (made.status !== 0) { rmSync(holder, { recursive: true, force: true }); instrument(`git worktree add 失敗:${made.stderr}`) }
  // 依賴不在 git 裡:worktree 沒有 node_modules,會 import 套件的 hook 在那裡會判成儀器失效;借用同一份已安裝的依賴(一般模式用的也是它)。
  if (existsSync(join(root, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(tree, 'node_modules'))
  try {
    for (const file of added) {
      const body = readFileSync(join(root, file), 'utf8')
      const one = await replayHiddenNewFile({ tree, holder, file, body, hooks, providers, concurrency })
      for (const [key, cell] of one.cells) result.cells.set(key, cell)
      result.integrity.push(...one.integrity)
      result.executions += one.executions
      result.prefiltered += one.prefiltered
    }
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: root, encoding: 'utf8' })
    rmSync(holder, { recursive: true, force: true })
  }
  return result
}

/**
 * 一個新增檔的新檔模式重播(每個 provider 各一次):把它從 tree 移開 → 跑 → 移回。
 * 「寫入當下那個檔還不在」要模擬的是**寫入目標**不在;hook 自己叫的程式(例:enforce_home_charter → script-placement.mjs →
 * direct-run.mjs → browser-gate-markers.mjs)仍是 HEAD 那一份、完整的(2026-12-12,0.1.0-beta.162 Hook CI replay 0/6:
 * 把 PR 新增的 browser-gate-markers.mjs 移開,連帶讓判定程式 import 不到它,三個 provider 都判儀器失效 —— 量到的是「重播把 hook 的程式弄壞了」,
 * 不是那個新檔的判定,M37)。所以移開的同時,給 hook 底下的 node 一個 import 解析器:**只有**「找不到模組、而且要的正是被移開的那個檔」
 * 才改讀移開後的那一份;目錄列舉、存在判斷看到的仍是「檔還不在」。只認 .mjs / .json(格式由副檔名唯一決定);其他副檔名照舊找不到 = 照舊儀器失效。
 * `hiddenModuleLoader: false` 只給 selftest 的對照組用(證明移開真的會弄壞判定程式、解析器真的接住了)。
 */
const HIDDEN_MODULE_FORMAT = { '.mjs': 'module', '.json': 'json' }

export async function replayHiddenNewFile({ tree, holder, file, body, hooks, providers, concurrency, hiddenModuleLoader = true }) {
  const target = join(tree, file)
  const hidden = `${target}.hook-ci-replay-hidden`
  const format = HIDDEN_MODULE_FORMAT[file.slice(file.lastIndexOf('.'))]
  let nodeOptions = ''
  if (hiddenModuleLoader && format) {
    const hooksSource = [
      // Node 以解析過符號連結的真實路徑比對(macOS /tmp → /private/tmp),鍵值一律用 realpath
      `const HIDDEN = ${JSON.stringify({ [pathToFileURL(realpathSync(target)).href]: pathToFileURL(`${realpathSync(target)}.hook-ci-replay-hidden`).href })}`,
      `const FORMAT = ${JSON.stringify(format)}`,
      'export async function resolve(specifier, context, nextResolve) {',
      '  try { return await nextResolve(specifier, context) } catch (error) {',
      "    if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !context.parentURL) throw error",
      '    let url = null',
      '    try { url = new URL(specifier, context.parentURL).href } catch { throw error }',
      '    if (!Object.hasOwn(HIDDEN, url)) throw error',
      '    return { url: HIDDEN[url], format: FORMAT, shortCircuit: true }',
      '  }',
      '}',
    ].join('\n')
    const loader = join(holder, 'hidden-module-loader.mjs')
    writeFileSync(loader, `import { register } from 'node:module'\nregister(${JSON.stringify(`data:text/javascript,${encodeURIComponent(hooksSource)}`)})\n`)
    nodeOptions = `--import=${pathToFileURL(loader).href}`
  }
  const result = { cells: new Map(), integrity: [], executions: 0, prefiltered: 0 }
  renameSync(target, hidden)
  try {
    for (const provider of providers) {
      const one = await replay({ root: tree, hooks, files: [file], concurrency, syntheticBodies: { [file]: body }, asNew: true, provider, nodeOptions })
      for (const [key, cell] of one.cells) result.cells.set(`${key}(provider ${provider})`, cell)
      result.integrity.push(...one.integrity.map((row) => ({ ...row, key: `${row.key}(provider ${provider})` })))
      result.executions += one.executions
      result.prefiltered += one.prefiltered
    }
  } finally {
    renameSync(hidden, target)
  }
  return result
}

export function trackedReplayFiles(root) {
  const listed = spawnSync('git', ['ls-files', '-z', '--cached'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (listed.status !== 0) instrument(`git ls-files 失敗:${listed.stderr}`)
  const classification = JSON.parse(readFileSync(join(root, CLASSIFICATION), 'utf8'))
  const excluded = excludedMatcher(classification)
  return listed.stdout.split('\0').filter(Boolean).filter((path) => REPLAY_CLASS.test(path) && !excluded(path) && existsSync(join(root, path))).sort()
}

/**
 * --selftest:真 hook × 合成內容(不讀也不寫 repo 檔;合成路徑不存在於磁碟,PreToolUse hook 只讀 payload 帶的全文)
 * + 判定純函式 + 判讀純函式。每題各自指名,任一題不符 → exit 1。
 */
async function selftest() {
  const root = DEFAULT_ROOT
  const failures = []
  const expect = (condition, label) => { if (!condition) failures.push(label); console.log(`  ${condition ? '✓' : '✗'} ${label}`) }
  const probe = 'packages/design-system/src/components/__HookCiReplaySelftest__/selftest-probe.tsx'
  if (existsSync(join(root, probe))) instrument(`selftest 的合成路徑 ${probe} 竟然存在,換一個`)
  const hook = 'check_dynamic_tailwind_class.sh'
  const run = (body) => replay({ root, hooks: [hook], files: [probe], concurrency: 1, syntheticBodies: { [probe]: body } })
  const bad = await run('export const rowClass = (size: string) => `h-table-row-${size}`\n')
  const good = await run("export const rowClass = { sm: 'h-table-row-sm', md: 'h-table-row-md' }\n")
  const key = cellKey({ hook, event: 'PreToolUse', file: probe })
  expect(bad.integrity.length === 0 && bad.cells.has(key) && /h-table-row-\$\{size\}/.test(bad.cells.get(key).detail), 'S1 真 hook 對違規內容紅,而且指名那一行')
  expect(good.integrity.length === 0 && good.cells.size === 0 && good.executions === 1, 'S2 真 hook 對乾淨內容綠(且真的執行了 1 次,不是預篩跳過)')
  const skipped = await replay({ root, hooks: [hook], files: ['packages/design-system/src/components/__HookCiReplaySelftest__/notes.md'], concurrency: 1, syntheticBodies: { 'packages/design-system/src/components/__HookCiReplaySelftest__/notes.md': '`h-${x}`' } })
  expect(skipped.executions === 0 && skipped.prefiltered === 1, 'S3 副檔名預篩照 hook 自己的 @replay-path-suffixes 宣告(.md 不啟動)')
  const items = bad.cells.get(key)?.items ?? []
  const baselineCells = { [key]: items.map((item) => item.fingerprint) }
  const same = judge(new Map([[key, items]]), baselineCells)
  expect(!same.added.length && !same.stale.length, 'S4 基準內的違規不擋')
  const extraLine = violationLines('另一行新的違規 999', [root])[0]
  const more = judge(new Map([[key, [...items, extraLine]]]), baselineCells)
  expect(more.added.length === 1 && more.added[0].extra.length === 1 && more.added[0].extra[0].fingerprint === extraLine.fingerprint, 'S5 基準外多一行 → 擋,只指名多出來的那一行')
  const clean = judge(new Map(), baselineCells)
  expect(clean.stale.length === 1 && clean.stale[0] === key, 'S6 基準裡的格已經不紅 → 要求縮基準')
  const doc = baselineDocument(new Map([[key, items], [`${key}(另一個檔)`, items]]))
  const cellPrints = [...new Set(Object.values(doc.cells).flat())]
  expect(cellPrints.length > 0 && Object.keys(doc.texts).sort().join() === cellPrints.sort().join() && items.every((item) => doc.texts[item.fingerprint] === item.text), 'S16 基準檔:兩個檔紅同一行 → 原文只存一次,每個指紋都查得到原文')
  const reread = judge(new Map([[key, items], [`${key}(另一個檔)`, [...items, extraLine]]]), doc.cells)
  expect(reread.added.length === 1 && reread.added[0].key === `${key}(另一個檔)` && !reread.stale.length, 'S17 寫出去的基準讀回來判:登記過的不擋,多一行的那個檔照擋')
  const renumbered = violationLines(bad.cells.get(key)?.detail.replace(/1:/g, '7:') ?? '', [root]).map((item) => item.fingerprint).sort().join()
  expect(renumbered === items.map((item) => item.fingerprint).sort().join(), 'S7 行號改變不影響指紋(數字一律正規化)')
  const tracked = trackedReplayFiles(root)
  const touched = changedReplayFiles(tracked, [tracked[3], tracked[0], '不在清單裡的檔.png'])
  expect(touched.join() === [tracked[0], tracked[3]].join() && changedReplayFiles(tracked, []).length === 0, 'S20 只重播改到的檔:剛好改到的那兩個,沒改到的與不重播的不算;沒有改到 = 0 個,不是全部')
  const registration = { outputMode: 'blocking', event: 'PreToolUse' }
  expect(interpretResult({ registration, result: { status: 0, stdout: '', stderr: 'oops' } }).kind === 'integrity', 'S8 blocking hook exit 0 卻寫 stderr → 儀器失效,不讀成通過')
  expect(interpretResult({ registration, result: { status: 1, stdout: '', stderr: 'x' } }).kind === 'integrity', 'S9 未定義的結束碼 → 儀器失效')
  expect(interpretResult({ registration: { outputMode: 'governance-context-or-block', event: 'PostToolUse' }, result: { status: 0, stdout: JSON.stringify({ governanceContext: { hookEventName: 'PostToolUse', message: '既有違規 1 筆' } }), stderr: '' } }).kind === 'violation', 'S10 governanceContext 訊息 = 違規(與 governance-check.mjs 同判)')
  let unregistered = null
  try { await replay({ root, hooks: ['check_solo_workflow.sh'], files: [probe], concurrency: 1, syntheticBodies: { [probe]: '' } }) } catch (error) { unregistered = error }
  expect(unregistered instanceof InstrumentError && /沒有註冊在/.test(unregistered.message), 'S11 宣告了沒註冊在檔案寫入事件上的 hook → 儀器失效')
  // S12–S14 新檔模式(asNew + provider):只判新建檔的規則。合成路徑不在磁碟上 = 寫入當下的新檔;一般模式的 provider 'ci-replay'
  // 不是登記的 provider,enforce_home_charter 會判儀器失效 —— 這正是新檔模式要逐一換成登記 provider 的原因。
  const newDir = 'tmp/__HookCiReplaySelftest__'
  const todoProbe = `${newDir}/release-todo-list.md`
  const notesProbe = `${newDir}/release-notes.md`
  const asNewRun = (file, provider) => replay({ root, hooks: ['enforce_home_charter.sh'], files: [file], concurrency: 1, syntheticBodies: { [file]: '# 發版前要做的事\n' }, asNew: true, provider })
  const todoNew = await asNewRun(todoProbe, 'claude')
  const todoKey = cellKey({ hook: 'enforce_home_charter.sh', event: 'PreToolUse:新檔', file: todoProbe })
  expect(todoNew.cells.has(todoKey) && /待辦只住/.test(todoNew.cells.get(todoKey).detail) && !todoNew.integrity.length, 'S12 新檔模式:正本外新建待辦清單檔 → 紅、指名該檔')
  const notesNew = await asNewRun(notesProbe, 'claude')
  expect(!notesNew.cells.size && !notesNew.integrity.length && notesNew.executions === 1, 'S13 新檔模式:一般檔名 → 綠(而且真的跑了一次)')
  const ciProvider = await asNewRun(todoProbe, 'ci-replay')
  expect(ciProvider.integrity.length === 1 && !ciProvider.cells.size, 'S14 新檔模式用沒登記的 provider → 儀器失效(不讀成通過)')
  // S15 新檔模式:新增檔正好在 hook 判定程式的 import 鏈上(enforce_home_charter → script-placement.mjs 靜態 import 到的檔)。
  // 對照組(不給解析器)必須儀器失效 = 移開真的弄壞了判定程式;給解析器 → 綠、真的跑了一次 = 判的是那個新檔,不是重播的副作用。
  const closureFile = staticImportClosure(root, 'scripts/lib/script-placement.mjs').find((rel) => rel !== 'scripts/lib/script-placement.mjs' && rel.endsWith('.mjs'))
  if (!closureFile) instrument('S15:scripts/lib/script-placement.mjs 已經沒有 import 任何 repo 內的 .mjs —— 換一支 hook 判定程式當對照組')
  const s15Holder = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'hook-ci-replay-s15-'))
  const s15Tree = join(s15Holder, 'tree')
  const s15Made = spawnSync('git', ['worktree', 'add', '--detach', '--quiet', s15Tree, 'HEAD'], { cwd: root, encoding: 'utf8' })
  if (s15Made.status !== 0) { rmSync(s15Holder, { recursive: true, force: true }); instrument(`S15:git worktree add 失敗:${s15Made.stderr}`) }
  try {
    if (existsSync(join(root, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(s15Tree, 'node_modules'))
    const s15Body = readFileSync(join(root, closureFile), 'utf8')
    const s15 = (hiddenModuleLoader) => replayHiddenNewFile({ tree: s15Tree, holder: s15Holder, file: closureFile, body: s15Body, hooks: ['enforce_home_charter.sh'], providers: ['claude'], concurrency: 1, hiddenModuleLoader })
    const broken = await s15(false)
    expect(broken.integrity.length === 1 && /ERR_MODULE_NOT_FOUND|resolve/.test(broken.integrity[0].detail), `S15 對照組:新增檔 ${closureFile} 在判定程式的 import 鏈上,移開又不給解析器 → 儀器失效`)
    const healed = await s15(true)
    expect(!healed.integrity.length && !healed.cells.size && healed.executions === 1, `S15 同一格給解析器 → 綠且真的跑了一次(判的是 ${closureFile} 這個新檔)`)
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', s15Tree], { cwd: root, encoding: 'utf8' })
    rmSync(s15Holder, { recursive: true, force: true })
  }
  if (failures.length) { console.log(`SELFTEST FAIL:${failures.length} 題`); process.exit(1) }
  console.log('SELFTEST PASS')
}

/** repo 相對路徑起點的靜態相對 import 閉包(只追 `from './x'` / `import './x'`;S15 用來找「在判定程式 import 鏈上」的檔)。 */
export function staticImportClosure(root, start) {
  const seen = new Set()
  const queue = [start]
  while (queue.length) {
    const rel = queue.shift()
    if (seen.has(rel) || !existsSync(join(root, rel))) continue
    seen.add(rel)
    const text = readFileSync(join(root, rel), 'utf8')
    for (const match of text.matchAll(/^\s*(?:import|export)\b[^'"]*?(?:from\s+)?['"](\.{1,2}\/[^'"]+)['"]/gm)) {
      queue.push(join(dirname(rel), match[1]).split('\\').join('/'))
    }
  }
  return [...seen]
}

/** 純函式:重播類檔裡,這次改到的那幾個 */
export const changedReplayFiles = (tracked, changed) => { const touched = new Set(changed); return tracked.filter((file) => touched.has(file)) }

/** 共同祖先到 HEAD 改到的檔(含刪掉的與改名前的舊路徑:它在基準裡的格要一起縮)。base 讀不到 = 儀器失效,不讀成「沒有改到檔」 */
function changedSince(root, base) {
  const ancestor = spawnSync('git', ['merge-base', base, 'HEAD'], { cwd: root, encoding: 'utf8' })
  if (ancestor.status !== 0) instrument(`--changed-since 的 ${base} 跟 HEAD 找不到共同祖先 —— 讀不到改了哪些檔`)
  const from = ancestor.stdout.trim()
  const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', from, 'HEAD'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (diff.status !== 0) instrument(`git diff 失敗:${diff.stderr}`)
  return { from, files: diff.stdout.split('\0').filter(Boolean) }
}

/** 分片:依路徑雜湊決定一個檔屬於哪一片(與清單順序無關,基準的「要縮」也照同一個判定只看自己這一片)。 */
export const shardOf = (file, count) => parseInt(createHash('sha256').update(file).digest('hex').slice(0, 8), 16) % count

async function main() {
  if (args.includes('--selftest')) return selftest()
  const root = DEFAULT_ROOT
  const concurrency = Number(valueOf('--concurrency') ?? Math.max(2, Math.min(8, availableParallelism() - 1)))
  const measureHooks = valueOf('--hooks')
  const shardArg = valueOf('--shard')
  const shard = shardArg ? shardArg.split('/').map(Number) : [0, 1]
  if (!(Number.isInteger(shard[0]) && Number.isInteger(shard[1]) && shard[1] >= 1 && shard[0] >= 0 && shard[0] < shard[1])) instrument(`--shard 要寫成 i/n(0 ≤ i < n),實際「${shardArg}」`)
  const [shardIndex, shardCount] = shard
  const changedBase = valueOf('--changed-since')
  if (changedBase && (shardArg || valueOf('--added-since') || args.includes('--update-baseline'))) instrument('--changed-since 不能跟 --shard / --added-since / --update-baseline 一起用')
  const changed = changedBase ? changedSince(root, changedBase) : null
  const addedSince = changed?.from ?? valueOf('--added-since')
  const registry = JSON.parse(readFileSync(join(root, REGISTRY), 'utf8'))
  const hooks = measureHooks ? measureHooks.split(',').filter(Boolean) : declaredHooks(registry)
  if (!hooks.length) instrument(`${REGISTRY} hookCiCopies 沒有任何一支 hook 宣告 CI 那一份 = ${SELF}`)
  const allFiles = trackedReplayFiles(root)
  if (!allFiles.length) instrument('一個重播類檔都沒掃到 —— 量具壞了')
  // --added-only 只給量測用(搭配 --hooks):只跑新檔模式
  const files = measureHooks && args.includes('--added-only') ? [] : changed ? changedReplayFiles(allFiles, changed.files) : allFiles.filter((file) => shardOf(file, shardCount) === shardIndex)
  if (changed) console.log(`只重播 ${changed.from.slice(0, 9)} 之後改到的 ${files.length} 個檔(全部 ${allFiles.length} 個;其餘由 CI 判)`)
  const started = Date.now()
  const { cells, executions, prefiltered, integrity, perHookMs } = await replay({ root, hooks, files, concurrency })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`hook CI 重播(第 ${shardIndex + 1}/${shardCount} 片):${hooks.length} 支 hook × ${files.length} 個檔 → 執行 ${executions} 次、預篩跳過 ${prefiltered} 次、並行 ${concurrency}、${seconds} 秒`)
  // 新檔模式只在第 1 片跑一次(PR 新增的檔通常很少)。CI 一律帶 --added-since;本機沒帶 = 這一段沒跑,照實印出來。
  let addedRun = null
  if (addedSince && shardIndex === 0) {
    const addedStarted = Date.now()
    addedRun = await replayAddedFiles({ root, hooks, base: addedSince, concurrency })
    console.log(`新檔模式(相對 ${addedSince.slice(0, 12)} 新增 ${addedRun.added.length} 個檔):執行 ${addedRun.executions} 次、${((Date.now() - addedStarted) / 1000).toFixed(1)} 秒`)
  } else if (!addedSince) console.log('新檔模式:沒帶 --added-since,這一段沒跑(只判新建檔的規則這次沒有被重播)')
  const allIntegrity = [...integrity, ...(addedRun?.integrity ?? [])]
  const jsonOut = valueOf('--json-out')
  if (jsonOut) {
    writeFileSync(jsonOut, `${JSON.stringify({ hooks, files: files.length, executions, prefiltered, seconds: Number(seconds), perHookMs: Object.fromEntries(perHookMs), integrity: allIntegrity, cells: Object.fromEntries([...cells, ...(addedRun?.cells ?? [])].map(([key, cell]) => [key, cell.detail])) }, null, 2)}\n`)
  }
  if (allIntegrity.length) {
    for (const row of allIntegrity.slice(0, 50)) console.error(`  ✗ 儀器失效 ${row.key.replaceAll('\t', ' / ')}:${row.detail.split('\n')[0].slice(0, 300)}`)
    console.error(`INSTRUMENT-FAIL:${allIntegrity.length} 格子行程結果不合 hook 輸出合約(上面列前 50 格)`)
    process.exit(2)
  }
  if (measureHooks) {
    for (const [key, cell] of [...cells, ...(addedRun?.cells ?? [])]) console.log(`  ● ${key.replaceAll('\t', ' / ')}\n      ${cell.detail.split('\n').slice(0, 3).join('\n      ').slice(0, 600)}`)
    console.log(`量測模式(--hooks):紅 ${cells.size + (addedRun?.cells.size ?? 0)} 格,不比基準`)
    return
  }
  const baselinePath = join(root, BASELINE)
  const observed = new Map([...cells].map(([key, cell]) => [key, cell.items]))
  if (args.includes('--update-baseline')) {
    if (shardCount !== 1) instrument('--update-baseline 要整棵樹一起跑(不帶 --shard)')
    writeFileSync(baselinePath, `${JSON.stringify(baselineDocument(observed), null, 1)}\n`)
    console.log(`基準已更新:${observed.size} 格 → ${BASELINE}`)
    return
  }
  if (!existsSync(baselinePath)) instrument(`${BASELINE} 不存在 —— 沒有基準不讀成「全部都是新違規」或「全部放行」`)
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
  const baselineCells = Object.fromEntries(Object.entries(baseline.cells ?? {}).filter(([key]) => (changed ? changed.files.includes(key.split('\t')[2]) : shardOf(key.split('\t')[2], shardCount) === shardIndex)))
  const { added, stale } = judge(observed, baselineCells)
  const newFileViolations = [...(addedRun?.cells ?? [])]
  for (const { key, extra } of added) {
    console.log(`  ✗ ${key.replaceAll('\t', ' / ')}`)
    for (const item of extra.slice(0, 8)) console.log(`      ${item.text}`)
  }
  for (const [key, cell] of newFileViolations) {
    console.log(`  ✗ ${key.replaceAll('\t', ' / ')}(PR 新增的檔,寫入當下會被擋)`)
    for (const item of cell.items.slice(0, 8)) console.log(`      ${item.text}`)
  }
  for (const key of stale) console.log(`  ✗ 基準裡的「${key.replaceAll('\t', ' / ')}」已經不紅(或少了),跑 node ${SELF} --update-baseline 縮小名單`)
  if (added.length || stale.length || newFileViolations.length) {
    console.log(`FAIL:${added.length} 格基準外的違規、${newFileViolations.length} 格新檔違規、${stale.length} 格基準要縮(這一片基準 ${Object.keys(baselineCells).length} 格)`)
    process.exit(1)
  }
  console.log(`PASS:紅 ${observed.size} 格全在基準內(這一片基準 ${Object.keys(baselineCells).length} 格)`)
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL:${error.message}`); process.exit(2) }
    console.error(error)
    process.exit(2)
  })
}
