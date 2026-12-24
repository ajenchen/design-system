#!/usr/bin/env node
/**
 * Execute gate mutation tests in a disposable repository snapshot, one declared lane at a time.
 *
 * The snapshot preserves HEAD, the caller index (including staged bytes),
 * current working-tree bytes/types/modes and untracked non-ignored artifacts.
 * Ignored data is never traversed or copied: Git's frozen tracked + untracked
 * non-ignored inventory is the only worktree read authority.
 * Installed dependencies are copied into the snapshot with copy-on-write when
 * the filesystem supports it (portable byte-copy fallback; never hard links).
 * Workspace-package symlinks consequently resolve back into snapshot packages,
 * never the caller. Every mutation, failed restore, or crashed child therefore
 * dies with the disposable repository. This is mutation detection and cleanup,
 * not an OS sandbox and not proof that external writes were contained.
 *
 * Lanes(2026-10-14,待辦總帳 SM2): 每支 meta-test 屬於 `infra/governance/providers/harness-source-inventory.json`
 * `pairedMeta.lanes` 裡恰好一個 lane(契約與驗證:scripts/lib/gate-meta-test-inventory.mjs)。harness 逐 lane 呼叫
 *   node scripts/tools/run-gate-meta-tests.mjs --lane <id>
 * 每個 lane 一個快照、一個明文 lane 預算(含建快照 / build storybook / 收尾保留),每支一個明文單支預算。
 * 成員是測試檔就直接跑;是閘自己(沒有另寫測試檔)就經共用跑法跑:`node scripts/lib/gate-selftest-meta.mjs <閘>` = 現況必綠 + 對照組必紅。
 * 每支開始與結束(含用時)**當下**就印出;超過單支預算 → 終止那支的整個行程群組並點名;lane 預算用完 →
 * 點名當時在跑的那支與沒跑到的清單。harness 外層上限 = lane 預算 + 60 秒,所以外層砍殺不會比這裡的判定先到。
 * 不帶 --lane = 依序跑全部 lane(本機用)。
 *
 * 快照裡的 storybook-static 只有一個建置者:`storybook: "lane-build"` 的 lane 在跑任何成員前先 build
 * (build:lib + build-storybook),並宣告 GOVERNANCE_BROWSER_REQUIRED=1。`storybook: "absent"` 的 lane 保證沒有建置;
 * 在那裡印「缺 storybook-static」的 meta-test 是放錯 lane,判紅並指名(不再計成 pass 的略過)。
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」
 */
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, statfsSync } from 'node:fs'
import { freemem, tmpdir, totalmem } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ANNOTATION_MESSAGE_LIMIT, escapeData, escapeProperty, messageBytes } from '../gates/static/ci-tail-keep-annotations.mjs'
import {
  createDisposableRepositorySnapshot,
  captureFrozenRepositoryManifest,
  diffRepositoryFingerprints,
  disposableSnapshotEnvironment,
  fingerprintCallerRepository,
  removeDisposableRepositorySnapshot,
  verifyDisposableSnapshotToolProfile,
} from '../lib/disposable-repository-snapshot.mjs'
import {
  createGateMetaTestInventory,
  GATE_META_LANE_CLEANUP_RESERVE_MS,
  gateMetaLaneMemberBudgets,
  gateMetaMemberArgs,
  gateMetaMemberReported,
  validateGateMetaLanes,
} from '../lib/gate-meta-test-inventory.mjs'
import { ANNOTATION_LIMIT } from '../lib/visual-audit-annotations.mjs'
import { BROWSER_RELAUNCH_LOG_ENV } from '../lib/browser-gate-markers.mjs'

export { createDisposableRepositorySnapshot, fingerprintCallerRepository }

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const DEFAULT_ROOT = realpathSync(resolve(dirname(SCRIPT_PATH), '../..'))
export const GATE_META_LANE_DOCUMENT = 'infra/governance/providers/harness-source-inventory.json'
// 「略過」只認包裝自己印的標記(lib/gate-selftest-meta.mjs 的「· 略過:」)。
const SKIP_LINE = /^· 略過:/u
const MISSING_STORYBOOK_SKIP = /^· 略過:.*缺 storybook-static/u
const STORYBOOK_HINT = /MISSING-BUILD|STALE-BUILD|storybook-static/u
const TAIL_BYTES = 64 * 1024
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「跑到一半送結束訊號,到整棵行程樹(含 Chromium)真的不見,實量 10 次最慢 245 毫秒;等 2000 毫秒才硬砍,約 8 倍(倍數是 AI 推導)」
const KILL_GRACE_MS = 2_000
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「領頭行程先死、同群組剩下的行程收到結束訊號後,實量 4 次最慢 10 毫秒就不見;等 100 毫秒才硬砍,是它的 10 倍(倍數是 AI 推導)」
const STRAGGLER_REAP_MS = 100
const STORYBOOK_BUILD_STEPS = Object.freeze([
  ['library prerequisite', ['run', '--silent', 'build:lib']],
  ['Storybook', ['run', '--silent', 'build-storybook']],
])
const UTILIZATION_WARNING = 0.8

// ── 只印不判的環境儀器(2026-12-19,0.1.0-beta.168 sched 包;BL-055 evidence[22] 併入的 BL-292)──────────────────────────────
// 夜間 harness 有兩支紅根因未明:form-gap-token 跑滿單支預算被終止、tree-view-step-navigation 啟動 Chromium 時 SIGSEGV;兩支都緊接前一支 ⏱。
// 「孤兒 Chromium」假說被規格核對反證過,不得當根因。所以先不改任何判定,只在三種時候把當下的環境印出來,讓下一次重現時有東西可讀:
//   (1) 一支被 ⏱ 終止(超過單支預算 / lane 預算用完)之後;(2) 一支紅、輸出看得出是瀏覽器起不來 / 崩潰;(3) 一支紅、而且緊接在上一支 ⏱ 之後。
// 印的是:/dev/shm 用量(Chromium 的共享記憶體,容器裡常只有 64 MiB)、可用記憶體、群組外殘留的瀏覽器 / node 行程(不在本 runner 的行程群組、
// 也不是它的祖先 —— 被終止的那一支若有行程逃出自己的群組就會出現在這裡)。在 GitHub Actions 上另印一行 ::notice,讀回只讀 check-run 註解
// 就看得到(不下載日誌)。任何一項量不到就印「量不到」與原因,不印 0(M37:沒看到 ≠ 沒有)。狀態、結束碼、收據一律不受影響。
const FAILURE_LINE = /✗|INSTRUMENT-FAIL|AssertionError|^\s*Error\b/u
export const BROWSER_LAUNCH_FAILURE = /SIGSEGV|SIGABRT|SIGTRAP|Failed to launch|browserType\.launch|launchBrowser|Target page, context or browser has been closed|Browser closed/u
const DIAGNOSTIC_PROCESS = /chrom|headless_shell|node|npm|storybook|vite|esbuild/iu
// @value-role: output-cap — 群組外殘留行程只列前幾支(總數照實印);只防整頁行程表灌進日誌
const DIAGNOSTIC_PROCESS_LINES = 12
const MIB = 1024 * 1024

/** 純函式:這一支結束後要不要印環境、為什麼(null = 不印)。只看狀態與輸出,不改狀態 */
export function memberDiagnosticsTrigger({ status, tail = '', afterTimeout = false }) {
  if (status === 'timed-out' || status === 'lane-deadline') return 'timeout'
  if (status === 'passed' || status === 'skipped') return null
  if (BROWSER_LAUNCH_FAILURE.test(tail)) return 'browser-launch'
  if (afterTimeout) return 'after-timeout'
  return null
}

function readProcessTable() {
  const text = execFileSync('ps', ['-A', '-o', 'pid=,pgid=,ppid=,etime=,rss=,comm='], { encoding: 'utf8', timeout: 5_000, maxBuffer: 8 * MIB })
  return text.split('\n').map(line => line.trim()).filter(Boolean).map((line) => {
    const [pid, pgid, ppid, etime, rss, ...comm] = line.split(/\s+/)
    return { pid: Number(pid), pgid: Number(pgid), ppid: Number(ppid), etime, rssKiB: Number(rss), comm: comm.join(' ') }
  })
}

function readAvailableMemory() {
  if (existsSync('/proc/meminfo')) {
    const match = readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+)\s+kB$/m)
    if (match) return { availableBytes: Number(match[1]) * 1024, totalBytes: totalmem(), source: 'MemAvailable' }
  }
  return { availableBytes: freemem(), totalBytes: totalmem(), source: 'os.freemem' }
}

export const DEFAULT_DIAGNOSTIC_PROBE = Object.freeze({
  shm: () => (existsSync('/dev/shm') ? statfsSync('/dev/shm') : null),
  memory: readAvailableMemory,
  processes: readProcessTable,
  // 暫存區所在的檔案系統(快照、Chromium 的使用者資料夾都在這裡;0.1.0-beta.168 sched 包修正輪:瀏覽器起不來那兩次要排除磁碟滿)
  disk: () => ({ path: tmpdir(), stat: statfsSync(tmpdir()) }),
  selfPid: () => process.pid,
})

const mib = (bytes) => `${(bytes / MIB).toFixed(0)} MiB`
const measure = (label, read) => { try { return { value: read() } } catch (error) { return { error: `${label} 量不到(${String(error?.message ?? error).split('\n')[0]})` } } }

/** 量一次環境,回傳要印的幾行(第一行是摘要)。probe 可注入(對照組用);任何一項丟錯 → 該項印「量不到」,其他項照印 */
export function collectMemberDiagnostics(probe = DEFAULT_DIAGNOSTIC_PROBE) {
  const parts = []
  const shm = measure('/dev/shm', probe.shm)
  if (shm.error) parts.push(shm.error)
  else if (shm.value === null) parts.push('/dev/shm 不存在(這個平台沒有)')
  else {
    const total = shm.value.blocks * shm.value.bsize
    const used = (shm.value.blocks - shm.value.bfree) * shm.value.bsize
    parts.push(`/dev/shm 已用 ${mib(used)} / ${mib(total)}(${total ? Math.round((used / total) * 100) : 0}%)`)
  }
  const memory = measure('可用記憶體', probe.memory)
  parts.push(memory.error ?? `可用記憶體 ${mib(memory.value.availableBytes)} / ${mib(memory.value.totalBytes)}(${memory.value.source})`)
  if (probe.disk) {
    const disk = measure('暫存區磁碟', probe.disk)
    if (disk.error) parts.push(disk.error)
    else {
      const { path, stat } = disk.value
      parts.push(`暫存區磁碟(${path})可用 ${mib(stat.bavail * stat.bsize)} / ${mib(stat.blocks * stat.bsize)}`)
    }
  }
  const table = measure('行程表', probe.processes)
  const lines = []
  if (table.error) parts.push(table.error)
  else {
    const rows = table.value
    const selfPid = probe.selfPid()
    const byPid = new Map(rows.map(row => [row.pid, row]))
    const self = byPid.get(selfPid)
    if (!self) parts.push(`群組外殘留行程量不到(行程表裡沒有本 runner pid ${selfPid})`)
    else {
      const ancestors = new Set()
      for (let row = self; row && !ancestors.has(row.pid); row = byPid.get(row.ppid)) ancestors.add(row.pid)
      const residual = rows.filter(row => row.pgid !== self.pgid && !ancestors.has(row.pid) && DIAGNOSTIC_PROCESS.test(row.comm))
      parts.push(`群組外殘留瀏覽器 / node 行程 ${residual.length} 支`)
      for (const row of residual.slice(0, DIAGNOSTIC_PROCESS_LINES)) {
        lines.push(`pid ${row.pid} pgid ${row.pgid} ppid ${row.ppid} 已跑 ${row.etime} rss ${mib(row.rssKiB * 1024)} ${row.comm}`)
      }
      if (residual.length > DIAGNOSTIC_PROCESS_LINES) lines.push(`…另 ${residual.length - DIAGNOSTIC_PROCESS_LINES} 支沒列`)
    }
  }
  return [parts.join(';'), ...lines]
}

const DIAGNOSTIC_REASON = {
  timeout: '被 ⏱ 終止之後',
  'browser-launch': '輸出看得出瀏覽器起不來 / 崩潰',
  'after-timeout': '緊接上一支 ⏱ 之後紅',
}
/**
 * 註解訊息裁到 GitHub 的單則上限(ANNOTATION_MESSAGE_LIMIT,UTF-8 位元組;同 ci-tail-keep-annotations)。
 * head 恆保留;tail 由尾往前挑(輸出最後幾行最有用),放不下的前段併成一行「…前 N 行沒列」。
 */
export function fitAnnotationMessage(head, tail = [], limit = ANNOTATION_MESSAGE_LIMIT) {
  const clipped = messageBytes(head) > limit ? `${Buffer.from(head, 'utf8').subarray(0, limit - 4).toString('utf8').replace(/\uFFFD+$/u, '')}…` : head
  const kept = []
  let bytes = messageBytes(clipped)
  const reserve = 48
  for (let index = tail.length - 1; index >= 0; index -= 1) {
    const cost = messageBytes(tail[index]) + 1
    if (bytes + cost + (index > 0 ? reserve : 0) > limit) {
      kept.unshift(`…前 ${index + 1} 行沒列(全文在該步驟日誌)`)
      break
    }
    kept.unshift(tail[index])
    bytes += cost
  }
  return [clipped, ...kept].join('\n')
}

const workflowCommand = (kind, title, message) => `::${kind} title=${escapeProperty(title)}::${escapeData(message)}`

/** 一支結束後印環境(只印不判);GitHub Actions 上同時印一行 ::notice */
function logMemberDiagnostics({ log, position, file, trigger, probe = DEFAULT_DIAGNOSTIC_PROBE, environment = process.env }) {
  const [summary, ...rest] = collectMemberDiagnostics(probe)
  log(`${position} 🔎 環境(只印不判;${DIAGNOSTIC_REASON[trigger]}):${summary}`)
  for (const line of rest) log(`       ${line}`)
  // CLI 的 log 就是 console.log(stdout,harness 以 stdio: 'inherit' 交給 GitHub 解析 workflow command)
  if (environment.GITHUB_ACTIONS === 'true') {
    log(workflowCommand('notice', 'gate-meta 環境(只印不判)', fitAnnotationMessage(`${position} ${file} ${DIAGNOSTIC_REASON[trigger]}:${summary}`, rest)))
  }
}

// CLI 收到 SIGTERM / SIGINT 時要知道「當下在跑誰」才能點名並收掉它的行程群組(各 member 是 detached 群組,
// 外層對 runner 群組送的訊號不會自己傳過去)。
const runtime = { child: null, terminator: null, snapshot: null, laneId: null, member: null, memberStartedAt: 0 }

function fail(message) {
  throw new Error(`gate meta-test snapshot blocked:${message}`)
}

export function collectGateMetaTestInventory(root, options = {}) {
  return createGateMetaTestInventory({ root, ...options })
}

export function formatDuration(ms) {
  const value = Math.max(0, Math.round(Number(ms) || 0))
  if (value < 60_000) return `${(value / 1000).toFixed(1)}s`
  const totalSeconds = Math.round(value / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return hours > 0
    ? `${hours}h${String(minutes).padStart(2, '0')}m${String(seconds).padStart(2, '0')}s`
    : `${minutes}m${String(seconds).padStart(2, '0')}s`
}

export function readGateMetaLaneDocument(root) {
  const path = join(root, GATE_META_LANE_DOCUMENT)
  let document
  try {
    document = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    fail(`${GATE_META_LANE_DOCUMENT} is unreadable:${error.message}`)
  }
  return document?.pairedMeta
}

function selectLane(pairedMeta, laneId) {
  if (laneId === undefined || laneId === null) {
    if (pairedMeta.lanes.length !== 1) fail(`a lane id is required;declared lanes:${pairedMeta.lanes.map(lane => lane.id).join(', ')}`)
    return pairedMeta.lanes[0]
  }
  const lane = pairedMeta.lanes.find(candidate => candidate.id === laneId)
  if (!lane) fail(`unknown gate meta-test lane:${laneId};declared lanes:${pairedMeta.lanes.map(candidate => candidate.id).join(', ')}`)
  return lane
}

function killGroup(child, signal) {
  if (!child?.pid) return
  if (process.platform !== 'win32') {
    try {
      process.kill(-child.pid, signal)
      return
    } catch {}
  }
  try { child.kill(signal) } catch {}
}

/**
 * 純函式(BL-055 evidence[22] / 原 BL-292;0.1.0-beta.168 sched 包修正輪):行程表裡 rootPid 的子孫中,不在 rootPid 那個行程群組裡的。
 * Playwright 讓 Chromium 自成一個行程群組,只終止成員的群組收不到它 —— CI 讀回:⏱ 之後群組外殘留 chrome-headless(pgid = 自己、
 * 父行程死後 ppid 1、rss 731 MiB),緊接的下一支紅。groups = 領頭行程也是子孫的群組(整群收),pids = 其餘自成一格的子孫(只收它)。
 * 父行程死後子孫會被 init 收養、ppid 鏈就斷了,所以要在終止之前量。
 */
export function escapedDescendants(rows, rootPid) {
  const children = new Map()
  for (const row of rows) {
    if (!children.has(row.ppid)) children.set(row.ppid, [])
    children.get(row.ppid).push(row)
  }
  const descendants = new Map()
  const stack = [rootPid]
  while (stack.length) {
    for (const row of children.get(stack.pop()) ?? []) {
      if (descendants.has(row.pid) || row.pid === rootPid) continue
      descendants.set(row.pid, row)
      stack.push(row.pid)
    }
  }
  const rootGroup = rows.find(row => row.pid === rootPid)?.pgid ?? rootPid
  const groups = new Set()
  const pids = new Set()
  for (const row of descendants.values()) {
    if (row.pgid === rootGroup) continue
    if (descendants.has(row.pgid)) groups.add(row.pgid)
    else pids.add(row.pid)
  }
  return { groups: [...groups].sort((a, b) => a - b), pids: [...pids].sort((a, b) => a - b) }
}

/**
 * 終止一支成員:先量它逃出群組的子孫(行程表),再對成員群組與那些子孫送同一個訊號。行程表量不到(沒有 ps、沙箱)→
 * 只收得到成員自己的群組,並把原因記在 unreadable(呼叫端印出來;M37:量不到 ≠ 沒有逃出去的)。
 */
function createMemberTerminator(child, readTable = readProcessTable) {
  const escaped = { groups: new Set(), pids: new Set() }
  let unreadable = null
  const note = () => {
    if (!child?.pid || process.platform === 'win32') return
    try {
      const found = escapedDescendants(readTable(), child.pid)
      for (const group of found.groups) escaped.groups.add(group)
      for (const pid of found.pids) escaped.pids.add(pid)
    } catch (error) {
      unreadable = `行程表量不到(${String(error?.message ?? error).split('\n')[0]}),只收得到成員自己的行程群組`
    }
  }
  return {
    terminate(signal, { measure = true } = {}) {
      if (measure) note()
      killGroup(child, signal)
      for (const group of escaped.groups) { try { process.kill(-group, signal) } catch {} }
      for (const pid of escaped.pids) { try { process.kill(pid, signal) } catch {} }
    },
    report: () => ({ groups: [...escaped.groups], pids: [...escaped.pids], unreadable }),
  }
}

/** 純函式:lane 逐支用時,由快到慢(最慢的在最後)。每行「用時 / 單支預算(百分比)狀態 檔名」 */
export function memberTimingLines(timings) {
  return [...timings]
    .sort((a, b) => a.durationMs - b.durationMs)
    .map(({ file, budgetMs, durationMs, status, relaunches = 0 }) => `${formatDuration(durationMs)} / ${formatDuration(budgetMs)}(${budgetMs ? Math.round((durationMs / budgetMs) * 100) : 0}%)${status} ${file}${relaunches ? ` 重開瀏覽器 ${relaunches} 次` : ''}`)
}

/** 逾時終止那一行的尾巴:逃出群組的子孫收了哪些 / 沒有 / 量不到(量不到照實寫,不寫成「沒有」) */
export function describeEscaped(report) {
  if (!report) return ''
  if (report.unreadable) return `;${report.unreadable}`
  const parts = [
    ...(report.groups.length ? [`行程群組 ${report.groups.join(', ')}`] : []),
    ...(report.pids.length ? [`行程 ${report.pids.join(', ')}`] : []),
  ]
  return parts.length ? `;另收逃出群組的子孫(Chromium 等):${parts.join('、')}` : ';沒有逃出群組的子孫'
}

function createOutputCollector() {
  const chunks = []
  let bytes = 0
  let carry = ''
  const skipLines = []
  const scan = (text, final = false) => {
    const lines = `${carry}${text}`.split('\n')
    carry = final ? '' : lines.pop()
    for (const line of lines) if (SKIP_LINE.test(line) && skipLines.length < 8) skipLines.push(line)
  }
  return {
    push(stream, chunk) {
      chunks.push(chunk)
      bytes += chunk.length
      while (bytes - chunks[0].length >= TAIL_BYTES) bytes -= chunks.shift().length
      if (stream === 'stdout') scan(chunk.toString('utf8'))
    },
    finish() {
      scan('', true)
      const text = Buffer.concat(chunks).toString('utf8')
      return { tail: text.length > TAIL_BYTES ? text.slice(-TAIL_BYTES) : text, skipLines }
    },
  }
}

/**
 * 跑一支子行程(獨立行程群組),在 timeoutMs 時終止整個群組(SIGTERM → KILL_GRACE_MS 後 SIGKILL);
 * 領頭行程結束後也收掉群組裡的殘留(Chromium、build worker),不讓它們抓著 pipe 讓這支「結束不了」。
 */
function runChild(command, args, { cwd, env, timeoutMs, member = null }) {
  return new Promise((complete) => {
    const started = Date.now()
    const output = createOutputCollector()
    let child
    try {
      child = spawn(command, args, {
        cwd,
        env,
        detached: process.platform !== 'win32',
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      complete({ exitCode: null, signal: null, timedOut: false, launchError: error, durationMs: 0, tail: '', skipLines: [] })
      return
    }
    const terminator = createMemberTerminator(child)
    runtime.child = child
    runtime.terminator = terminator
    runtime.member = member
    runtime.memberStartedAt = started
    let timedOut = false
    let launchError = null
    let escalate = null
    let reap = null
    child.stdout.on('data', chunk => output.push('stdout', chunk))
    child.stderr.on('data', chunk => output.push('stderr', chunk))
    child.once('error', (error) => { launchError = error })
    // 逾時:成員還活著、子孫的 ppid 鏈還在 —— 先量逃出群組的子孫(Chromium),連同成員群組一起終止;升級成 SIGKILL 時再量一次
    const timer = setTimeout(() => {
      timedOut = true
      terminator.terminate('SIGTERM')
      escalate = setTimeout(() => terminator.terminate('SIGKILL'), KILL_GRACE_MS)
    }, timeoutMs)
    child.once('exit', () => {
      killGroup(child, 'SIGTERM')
      reap = setTimeout(() => killGroup(child, 'SIGKILL'), STRAGGLER_REAP_MS)
    })
    child.once('close', (exitCode, signal) => {
      clearTimeout(timer)
      if (escalate) clearTimeout(escalate)
      if (reap) clearTimeout(reap)
      // 逾時的那支:已量到的逃出子孫再補一次 SIGKILL(成員已死,ppid 鏈斷了,不再量)
      if (timedOut) terminator.terminate('SIGKILL', { measure: false })
      else killGroup(child, 'SIGKILL')
      runtime.child = null
      runtime.terminator = null
      runtime.member = null
      complete({ exitCode, signal, timedOut, launchError, durationMs: Date.now() - started, escaped: timedOut ? terminator.report() : null, ...output.finish() })
    })
  })
}

function tailLines(text, count) {
  return `${text ?? ''}`.trim().split('\n').slice(-count).join('\n')
}

function indent(text) {
  return text.split('\n').map(line => `       ${line}`).join('\n')
}

async function buildStorybookInSnapshot({ snapshot, environment, budgetMs, deadlineAt, log, prefix }) {
  const started = Date.now()
  const buildDeadline = Math.min(started + budgetMs, deadlineAt)
  for (const [label, args] of STORYBOOK_BUILD_STEPS) {
    const remaining = buildDeadline - Date.now()
    if (remaining < 1_000) {
      return { status: 'timed-out', durationMs: Date.now() - started, detail: `storybook build budget ${formatDuration(budgetMs)} exhausted before the ${label} step` }
    }
    log(`${prefix} ▶ build ${label}(npm ${args.join(' ')};剩餘建置預算 ${formatDuration(remaining)})`)
    const step = await runChild('npm', args, { cwd: snapshot.snapshotRoot, env: environment, timeoutMs: remaining, member: `build ${label}` })
    if (step.timedOut) {
      return { status: 'timed-out', durationMs: Date.now() - started, detail: `${label} build exceeded the lane storybook build budget ${formatDuration(budgetMs)}\n${tailLines(step.tail, 20)}` }
    }
    if (step.launchError || step.exitCode !== 0) {
      const reason = step.launchError?.message ?? `exit ${step.exitCode ?? step.signal}`
      return { status: 'failed', durationMs: Date.now() - started, detail: `${label} build failed(${reason})\n${tailLines(step.tail, 20)}` }
    }
    log(`${prefix} ✓ build ${label} ${formatDuration(step.durationMs)}`)
  }
  const missing = ['storybook-static/iframe.html', 'storybook-static/index.json']
    .filter(path => !existsSync(join(snapshot.snapshotRoot, path)))
  if (missing.length) {
    return { status: 'failed', durationMs: Date.now() - started, detail: `INSTRUMENT-FAIL:build exited 0 but did not produce ${missing.join(', ')}` }
  }
  return { status: 'passed', durationMs: Date.now() - started, detail: '' }
}

// 合併基底的參考建置(2026-12-19,0.1.0-beta.168 sched 包修正輪必修 4;BL-055):快照是 git clone --local,帶不走呼叫端 gitignore 的 tmp/。
// 要跟「合併基底那一份建置」比的閘(data-table-baseline-invariant:基準預設 tmp/ref-storybook,lib/data-table-baseline-judge.mjs resolveBaseBuild)
// 在 main 排程上候選就是合併基底建的,不需要參考建置;分支請求(HEAD 有合併基底之後的提交)沒有它就 MISSING-BUILD 紅 ——
// 這是缺前置,而那支閘寫明不准略過。分支請求時 workflow 先在呼叫端建好 tmp/ref-storybook(.github/workflows/governance-harnesses.yml
//「Reference Storybook at the merge base」),這裡在 lane 建完候選之後原樣帶進快照;呼叫端沒有 → 不動(閘照自己的判法走)。
// 參考建置是不是真的建自合併基底,由閘核對 build-info.json 的 commit,不由這裡代判(M37)。
export const REFERENCE_STORYBOOK = 'tmp/ref-storybook'
export function bringReferenceBuild({ callerRoot, snapshotRoot }) {
  const source = join(callerRoot, REFERENCE_STORYBOOK)
  if (!existsSync(join(source, 'iframe.html'))) return null
  const target = join(snapshotRoot, REFERENCE_STORYBOOK)
  mkdirSync(dirname(target), { recursive: true })
  cpSync(source, target, { recursive: true, verbatimSymlinks: true })
  return `參考建置帶進快照:${REFERENCE_STORYBOOK}(呼叫端在跑 harness 前建的合併基底建置;是不是合併基底由閘核對 build-info.json)`
}

/**
 * 跑一個 lane。`lane` 省略時文件必須恰好只有一個 lane。
 * @returns {Promise<object>} lane 結果(pass / failed / notRun / timings / callerDrift / cleaned …)
 */
export async function runGateMetaTests({
  root = DEFAULT_ROOT,
  dependencyRoot = root,
  exclusionDocument,
  pairedMetaDocument,
  lane: laneId,
  log = line => console.log(line),
  // 只印不判的環境儀器的量具(對照組注入;正式跑一律用預設)
  diagnosticProbe = DEFAULT_DIAGNOSTIC_PROBE,
  environment: callerEnvironment = process.env,
} = {}) {
  const started = Date.now()
  const callerRoot = realpathSync(resolve(root))
  const before = fingerprintCallerRepository(callerRoot)
  const manifest = captureFrozenRepositoryManifest(callerRoot)
  let snapshot
  let result
  try {
    snapshot = createDisposableRepositorySnapshot({ root: callerRoot, dependencyRoot, manifest })
    runtime.snapshot = snapshot
    const inventory = collectGateMetaTestInventory(snapshot.snapshotRoot, { exclusionDocument })
    const runnablePaths = inventory.runnable.map(({ rel }) => rel)
    const pairedMeta = pairedMetaDocument ?? readGateMetaLaneDocument(snapshot.snapshotRoot)
    try {
      validateGateMetaLanes(pairedMeta, { runnablePaths })
    } catch (error) {
      fail(`${error.message}(lane 宣告住 ${GATE_META_LANE_DOCUMENT} pairedMeta.lanes;改完跑 npm run governance:generate)`)
    }
    const lane = selectLane(pairedMeta, laneId)
    runtime.laneId = lane.id
    const deadlineAt = started + lane.totalTimeoutMs - GATE_META_LANE_CLEANUP_RESERVE_MS
    const environment = disposableSnapshotEnvironment(snapshot)
    if (lane.storybook === 'lane-build') environment.GOVERNANCE_BROWSER_REQUIRED = '1'
    else delete environment.GOVERNANCE_BROWSER_REQUIRED
    // 瀏覽器剛開就當掉、共用啟動又開一次:判定不變,但通過的自測不印輸出,所以共用啟動另記到這個檔,跑完一支就讀出來印(BL-055)
    const relaunchLog = join(environment.TMPDIR, 'browser-relaunch.log')
    environment[BROWSER_RELAUNCH_LOG_ENV] = relaunchLog
    let relaunchesSeen = 0
    const members = gateMetaLaneMemberBudgets(lane)
    const prefix = `[gate-meta ${lane.id}]`
    log(`${prefix} lane 開始:${members.length} 支,storybook=${lane.storybook},單支預算預設 ${formatDuration(lane.memberTimeoutMs)}`
      + `(另 ${lane.memberTimeoutOverrides.length} 支明文另訂),lane 預算 ${formatDuration(lane.totalTimeoutMs)}`
      + `(含收尾保留 ${formatDuration(GATE_META_LANE_CLEANUP_RESERVE_MS)};建快照用了 ${formatDuration(Date.now() - started)})`)

    const timings = []
    const failed = []
    const skipped = []
    const notRun = []
    let pass = 0
    let laneDeadlineReached = false
    let storybookBuild = null
    if (lane.storybook === 'lane-build') {
      storybookBuild = await buildStorybookInSnapshot({
        snapshot,
        environment,
        budgetMs: lane.storybookBuildTimeoutMs,
        deadlineAt,
        log,
        prefix,
      })
      if (storybookBuild.status !== 'passed') {
        log(`${prefix} ✗ storybook build ${storybookBuild.status}(${formatDuration(storybookBuild.durationMs)};建置預算 ${formatDuration(lane.storybookBuildTimeoutMs)})`)
        if (storybookBuild.detail) log(indent(storybookBuild.detail))
        for (const { path } of members) notRun.push(path.replace(/^scripts\//, ''))
        log(`${prefix} ⛔ 沒有建置,這個 lane 的 ${notRun.length} 支一支都沒跑:${notRun.join(', ')}`)
      } else {
        log(`${prefix} ✓ storybook build 完成 ${formatDuration(storybookBuild.durationMs)}(建置預算 ${formatDuration(lane.storybookBuildTimeoutMs)})`)
        const reference = bringReferenceBuild({ callerRoot, snapshotRoot: snapshot.snapshotRoot })
        if (reference) log(`${prefix} ${reference}`)
      }
    }

    let previousTimedOut = false
    for (const [index, { path, budgetMs }] of members.entries()) {
      if (storybookBuild && storybookBuild.status !== 'passed') break
      const file = path.replace(/^scripts\//, '')
      const stem = basename(file).replace(/^test-/, '').replace(/\.mjs$/, '')
      const position = `[gate-meta ${lane.id} ${index + 1}/${members.length}]`
      const remaining = deadlineAt - Date.now()
      if (remaining < 1_000) {
        laneDeadlineReached = true
        for (const rest of members.slice(index)) notRun.push(rest.path.replace(/^scripts\//, ''))
        log(`${prefix} ⛔ lane 預算 ${formatDuration(lane.totalTimeoutMs)} 用完,沒跑到 ${notRun.length} 支:${notRun.join(', ')}`)
        break
      }
      const timeoutMs = Math.min(budgetMs, remaining)
      const stopReason = timeoutMs < budgetMs ? 'lane-deadline' : 'member-budget'
      log(`${position} ▶ ${file}(單支預算 ${formatDuration(budgetMs)}${stopReason === 'lane-deadline' ? `;lane 只剩 ${formatDuration(remaining)}` : ''})`)
      verifyDisposableSnapshotToolProfile(snapshot)
      const [entry, ...operands] = gateMetaMemberArgs(path)
      const child = await runChild(process.execPath, [join(snapshot.snapshotRoot, entry), ...operands], {
        cwd: snapshot.snapshotRoot,
        env: environment,
        timeoutMs,
        member: file,
      })
      verifyDisposableSnapshotToolProfile(snapshot)
      const relaunched = existsSync(relaunchLog) ? readFileSync(relaunchLog, 'utf8').trim().split('\n').slice(relaunchesSeen) : []
      relaunchesSeen += relaunched.length
      const record = { stem, file, budgetMs, durationMs: child.durationMs, ...(relaunched.length ? { relaunches: relaunched.length } : {}) }
      let status
      let message
      if (child.timedOut && stopReason === 'lane-deadline') {
        laneDeadlineReached = true
        status = 'lane-deadline'
        message = `${position} ⏱ ${file} 在 lane 預算用完時被終止:lane ${lane.id} 的 ${formatDuration(lane.totalTimeoutMs)} 在這支跑到 ${formatDuration(child.durationMs)} 時用完(單支預算 ${formatDuration(budgetMs)})${describeEscaped(child.escaped)}`
      } else if (child.timedOut) {
        status = 'timed-out'
        message = `${position} ⏱ ${file} 超過單支預算 ${formatDuration(budgetMs)},已終止它的整個行程群組(用時 ${formatDuration(child.durationMs)})${describeEscaped(child.escaped)}`
      } else if (child.launchError) {
        status = 'failed'
        message = `${position} ✗ ${file} 起不來:${child.launchError.message}`
      } else if (child.exitCode === 0 && lane.storybook === 'absent' && child.skipLines.some(line => MISSING_STORYBOOK_SKIP.test(line))) {
        status = 'misassigned'
        message = `${position} ✗ ${file} ${formatDuration(child.durationMs)} 放錯 lane:它需要 storybook-static,而 lane ${lane.id} 保證沒有建置 —— 把它宣告到 storybook: "lane-build" 的 lane(${GATE_META_LANE_DOCUMENT} pairedMeta.lanes)`
      } else if (child.exitCode === 0 && lane.storybook === 'lane-build' && child.skipLines.length) {
        status = 'skipped-in-browser-lane'
        message = `${position} ✗ ${file} ${formatDuration(child.durationMs)} 在已建置、必需瀏覽器的 lane 裡仍然「略過」—— 這次什麼都沒驗,不得算通過`
      } else if (child.exitCode === 0 && child.skipLines.length) {
        status = 'skipped'
        message = `${position} · ${file} ${formatDuration(child.durationMs)} 略過(計在 pass,但沒驗到東西):${child.skipLines[0]}`
      } else if (child.exitCode === 0 && !gateMetaMemberReported(path, child.tail)) {
        status = 'failed'
        message = `${position} ✗ ${file} ${formatDuration(child.durationMs)} 結束碼 0,但沒印出對照組的結果 —— 共用跑法沒有真的跑,不算通過`
      } else if (child.exitCode === 0) {
        status = 'passed'
        message = `${position} ✓ ${file} ${formatDuration(child.durationMs)}`
      } else {
        status = 'failed'
        message = `${position} ✗ ${file} ${formatDuration(child.durationMs)}(exit ${child.exitCode ?? child.signal ?? 'unknown'})`
          + (lane.storybook === 'absent' && STORYBOOK_HINT.test(child.tail) ? ` —— 輸出提到 storybook-static:若它需要建置,宣告到 lane-build 的 lane` : '')
      }
      // 只印不判(BL-292):紅而且緊接在上一支 ⏱ 之後 → 訊息與收尾摘要都標出來;狀態不變
      const afterTimeout = previousTimedOut && status !== 'passed' && status !== 'skipped'
      if (afterTimeout) message += ' —— 緊接上一支 ⏱ 之後'
      previousTimedOut = status === 'timed-out'
      record.status = status
      timings.push(record)
      log(message)
      for (const line of relaunched) log(indent(line))
      if (status === 'passed' || status === 'skipped') {
        pass += 1
        if (status === 'skipped') skipped.push(stem)
        continue
      }
      const detail = tailLines(child.tail || child.launchError?.message || '', 12)
      if (detail) log(indent(detail))
      const diagnosticsTrigger = memberDiagnosticsTrigger({ status, tail: child.tail, afterTimeout })
      if (diagnosticsTrigger) logMemberDiagnostics({ log, position, file, trigger: diagnosticsTrigger, probe: diagnosticProbe, environment: callerEnvironment })
      failed.push({
        stem,
        file,
        status,
        code: status === 'timed-out' || status === 'lane-deadline' ? status : (child.exitCode ?? child.signal ?? child.launchError?.code ?? 'unknown'),
        durationMs: child.durationMs,
        budgetMs,
        detail: tailLines(child.tail || child.launchError?.message || '', 8),
        // 指名行另帶輸出裡標了 ✗ / INSTRUMENT-FAIL / AssertionError 的行(最後 8 行常常只剩對照組與結尾,不符的那一項在更前面)
        failureLines: String(child.tail || '').split('\n').filter(line => FAILURE_LINE.test(line)).slice(-20),
        ...(afterTimeout ? { afterTimeout: true } : {}),
        // 逾時終止時另收了哪些逃出群組的子孫(⏱ 那一行的尾巴;指名行也帶,讀回不讀日誌就看得到)
        ...(child.escaped ? { escapedNote: describeEscaped(child.escaped).replace(/^;/u, '') } : {}),
      })
      if (status === 'lane-deadline') {
        for (const rest of members.slice(index + 1)) notRun.push(rest.path.replace(/^scripts\//, ''))
        if (notRun.length) log(`${prefix} ⛔ lane 預算用完,沒跑到 ${notRun.length} 支:${notRun.join(', ')}`)
        break
      }
    }
    // 逐支用時(只印不判;0.1.0-beta.168 sched 包修正輪必修 2):⏱ 是「預算不夠」還是「卡住」,要有沒被終止時的實際用時才判得出來,
    // 單支預算也照「實測 × 1.5」訂(BL-055 evidence[13])。GitHub Actions 上整條 lane 每一支的用時 / 單支預算 / 狀態印成一則 ::notice,
    // 讀回只讀 check-run 註解(不下載日誌)。由快到慢排、最慢的在最後(註解放不下時裁掉的是最快的那幾支)。
    // 印在「lane 結束」那一行之前:那一行留在最後(讀者與測試都拿最後一行當 lane 摘要)。
    if (callerEnvironment.GITHUB_ACTIONS === 'true' && timings.length) {
      log(workflowCommand('notice', `gate-meta ${lane.id} 逐支用時(只印不判)`, fitAnnotationMessage(
        `lane ${lane.id} ${timings.length} 支逐支用時(由快到慢,最慢的在最後;用時 / 單支預算 狀態):`,
        memberTimingLines(timings),
      )))
    }
    const durationMs = Date.now() - started
    const utilization = durationMs / lane.totalTimeoutMs
    log(`${prefix} lane 結束:通過 ${pass - skipped.length}、略過 ${skipped.length}、紅 ${failed.length}、沒跑到 ${notRun.length};`
      + `用時 ${formatDuration(durationMs)} / 預算 ${formatDuration(lane.totalTimeoutMs)}(${Math.round(utilization * 100)}%)`)
    if (utilization >= UTILIZATION_WARNING && !laneDeadlineReached) {
      log(`${prefix} ⚠️  已用掉 lane 預算的 ${Math.round(utilization * 100)}% —— 把幾支搬到別的 lane 或開新 lane(${GATE_META_LANE_DOCUMENT} pairedMeta.lanes),不要只把上限調大`)
    }
    result = {
      lane: {
        id: lane.id,
        storybook: lane.storybook,
        memberTimeoutMs: lane.memberTimeoutMs,
        totalTimeoutMs: lane.totalTimeoutMs,
        ...(lane.storybook === 'lane-build' ? { storybookBuildTimeoutMs: lane.storybookBuildTimeoutMs } : {}),
      },
      pass,
      total: members.length,
      discoverable: inventory.discoverable.length,
      ran: pass + failed.length,
      // 計在 pass 裡(exit 0),但單獨列出:「略過」不是「驗過」
      skipped,
      failed,
      notRun,
      timings,
      storybookBuild,
      laneDeadlineReached,
      durationMs,
      excluded: inventory.excluded.map(({ stem, executionClass }) => ({ stem, executionClass })),
      excludedByClass: Object.fromEntries(
        Object.entries(inventory.excludedByClass).map(([name, entries]) => [name, entries.map(({ stem }) => stem)]),
      ),
      snapshotRoot: snapshot.snapshotRoot,
      snapshotParent: snapshot.parent,
    }
  } finally {
    removeDisposableRepositorySnapshot(snapshot)
    runtime.snapshot = null
    runtime.laneId = null
  }
  const after = fingerprintCallerRepository(callerRoot)
  const callerDrift = diffRepositoryFingerprints(before, after)
  return { ...result, callerDrift, cleaned: snapshot ? !existsSync(snapshot.parent) : true }
}

/**
 * 讓這條 lane 結束碼變 1 的每一項 → 各一行 `::error title=gate-meta <lane> …`(2026-12-19,0.1.0-beta.168 sched 包;BL-055)。
 * 為什麼:夜間 harness 一個 job 跑一條 lane,紅了 check-run 註解只剩 harness 摘要 JSON 的最後 40 行(ci-tail-keep-annotations 代印),
 * 看不到是哪幾支紅、紅在哪 —— 不讀日誌就判不了根因。做法同 scripts/lib/visual-audit-annotations.mjs(結束前每一項印一行指名行):
 * 每支紅的一則(狀態、用時 / 單支預算、是否緊接 ⏱、輸出最後幾行),沒跑到 / 呼叫端被改 / 快照沒清各一則。
 * 判準一字不改:哪些算紅照 laneResultFailed 的同一份 result;不變式「有指名行 ⇔ laneResultFailed」,則數 = 項數(超過 10 則時 = 9 + 一則彙總)。
 */
export function gateMetaFailureAnnotations(result) {
  const lane = result.lane?.id ?? '?'
  const items = result.failed.map((failure) => ({
    title: `gate-meta ${lane} ${basename(failure.file)}`,
    head: `${failure.status}${failure.status === 'failed' ? ` exit ${failure.code}` : ''}(${formatDuration(failure.durationMs)} / 單支預算 ${formatDuration(failure.budgetMs)}${failure.afterTimeout ? ';緊接上一支 ⏱ 之後' : ''}${failure.escapedNote ? `;${failure.escapedNote}` : ''})`,
    tail: (() => {
      const last = String(failure.detail ?? '').split('\n').filter(line => line.trim())
      const marked = (failure.failureLines ?? []).filter(line => line.trim() && !last.includes(line))
      // fitAnnotationMessage 放不下時由前往後丟:✗ 行排在最後,放不下先丟的是較早的輸出
      return marked.length ? [...last, '— 輸出裡標了 ✗ 的行 —', ...marked] : last
    })(),
  }))
  if (result.notRun.length) items.push({ title: `gate-meta ${lane} 沒跑到 ${result.notRun.length} 支`, head: result.notRun.join('、'), tail: [] })
  if (result.callerDrift.length) items.push({ title: `gate-meta ${lane} 呼叫端被改`, head: `${result.callerDrift.length} 個路徑`, tail: result.callerDrift.slice(0, 20) })
  if (!result.cleaned) items.push({ title: `gate-meta ${lane} 快照沒清`, head: 'disposable repository cleanup failed', tail: [] })
  const shown = items.length > ANNOTATION_LIMIT ? items.slice(0, ANNOTATION_LIMIT - 1) : items
  const lines = shown.map(item => workflowCommand('error', item.title, fitAnnotationMessage(item.head, item.tail)))
  if (shown.length < items.length) {
    const rest = items.slice(shown.length)
    lines.push(workflowCommand('error', `gate-meta ${lane} 另有 ${rest.length} 項`, fitAnnotationMessage(`另有 ${rest.length} 項(全文在該步驟日誌)`, rest.map(item => `${item.title.replace(`gate-meta ${lane} `, '')} ${item.head}`))))
  }
  return lines
}

export function printResult(result, { out = line => console.log(line), err = line => console.error(line), environment = process.env } = {}) {
  const console = { log: out, error: err }
  const excluded = Object.entries(result.excludedByClass)
    .map(([name, stems]) => `${name}:${stems.length}[${stems.join(',')}]`)
    .join(',')
  const skipped = result.skipped ?? []
  console.log(`gate meta-tests(snapshot, lane=${result.lane.id}): discoverable=${result.discoverable} lane-members=${result.total} ran=${result.ran} pass=${result.pass} skipped=${skipped.length} failed=${result.failed.length} not-run=${result.notRun.length} duration=${formatDuration(result.durationMs)}/${formatDuration(result.lane.totalTimeoutMs)} excluded-by-class={${excluded}}`)
  if (skipped.length) {
    console.log('· 略過(計在 pass 但沒驗到任何東西;它們的對照組由 ci.yml 瀏覽器 job 跑,scripts/gates/static/audit-gate-meta-test-coverage.mjs 守):')
    console.log(`  ${result.timings.filter(({ status }) => status === 'skipped').map(({ file }) => basename(file)).join(', ')}`)
  }
  if (result.callerDrift.length) {
    console.error('❌ caller repository changed while disposable meta-tests ran:')
    result.callerDrift.slice(0, 100).forEach((path) => console.error(`   - ${path}`))
  }
  if (result.failed.length) {
    console.error(`❌ ${result.failed.length} gate meta-test(s) failed in lane ${result.lane.id}:`)
    for (const failure of result.failed) {
      console.error(`   - ${basename(failure.file)}(${failure.status}${failure.status === 'failed' ? ` ${failure.code}` : ''};${formatDuration(failure.durationMs)} / 單支預算 ${formatDuration(failure.budgetMs)}${failure.afterTimeout ? ';緊接上一支 ⏱ 之後' : ''})`)
    }
  }
  if (result.notRun.length) console.error(`❌ ${result.notRun.length} gate meta-test(s) never ran in lane ${result.lane.id}:${result.notRun.join(', ')}`)
  if (!result.cleaned) console.error('❌ disposable repository cleanup failed')
  // GitHub Actions 上另印指名行(stdout;runner 解析成 check-run 註解,讀回不用下載日誌)
  if (environment.GITHUB_ACTIONS === 'true') for (const line of gateMetaFailureAnnotations(result)) out(line)
}

export function laneResultFailed(result) {
  return Boolean(result.failed.length || result.notRun.length || result.callerDrift.length || !result.cleaned)
}

export function parseGateMetaArguments(argv) {
  if (argv.length === 0) return { lane: null }
  if (argv.length === 2 && argv[0] === '--lane' && /^[a-z][a-z0-9-]*$/.test(argv[1])) return { lane: argv[1] }
  return null
}

const IS_MAIN = (() => {
  if (!process.argv[1]) return false
  try { return realpathSync(process.argv[1]) === realpathSync(SCRIPT_PATH) } catch { return false }
})()

function installSignalHandlers() {
  for (const [signal, number] of [['SIGTERM', 15], ['SIGINT', 2], ['SIGHUP', 1]]) {
    process.once(signal, () => {
      const running = runtime.member
        ? `${runtime.member}(已跑 ${formatDuration(Date.now() - runtime.memberStartedAt)})`
        : '(建快照 / 收尾,沒有成員在跑)'
      console.error(`[gate-meta ${runtime.laneId ?? '?'}] ⛔ 收到 ${signal}:當時在跑 ${running};收掉它的行程群組、移除快照後結束`)
      if (runtime.terminator) runtime.terminator.terminate('SIGKILL')
      else if (runtime.child) killGroup(runtime.child, 'SIGKILL')
      try { removeDisposableRepositorySnapshot(runtime.snapshot) } catch (error) {
        console.error(`   快照移除失敗(外層 harness 會補擁有者權限再刪):${error.message}`)
      }
      process.exit(128 + number)
    })
  }
}

if (IS_MAIN) {
  const parsed = parseGateMetaArguments(process.argv.slice(2))
  if (!parsed) {
    console.error('usage: node scripts/tools/run-gate-meta-tests.mjs [--lane <id>]  (不帶 --lane = 依序跑全部 lane)')
    process.exit(2)
  }
  installSignalHandlers()
  try {
    const declared = (readGateMetaLaneDocument(DEFAULT_ROOT)?.lanes ?? []).map(lane => lane.id)
    if (declared.length === 0) fail(`no lanes declared in ${GATE_META_LANE_DOCUMENT}`)
    // 打錯 lane 名在建快照之前就擋(建快照本身要幾分鐘);快照裡的文件仍會再驗一次
    if (parsed.lane && !declared.includes(parsed.lane)) fail(`unknown gate meta-test lane:${parsed.lane};declared lanes:${declared.join(', ')}`)
    const laneIds = parsed.lane ? [parsed.lane] : declared
    let failedLanes = 0
    for (const lane of laneIds) {
      const result = await runGateMetaTests({ lane })
      printResult(result)
      if (laneResultFailed(result)) failedLanes += 1
    }
    // exitCode 而不是 process.exit:stdout 是 pipe 時(macOS 非同步)不截掉還沒寫出去的逐支行
    if (failedLanes) process.exitCode = 1
    else console.log(`✅ all gate mutation tests passed in ${laneIds.length === 1 ? `lane ${laneIds[0]}` : `${laneIds.length} lanes`} (isolated repository); caller stayed byte/mode/type identical`)
  } catch (error) {
    console.error(`❌ ${error.message}`)
    process.exitCode = 1
  }
}
