/**
 * 跑一支檢查、時間到連它開的瀏覽器一起收 —— 唯一一份。
 *
 * 使用者:夜間整套(scripts/tools/run-gate-meta-tests.mjs)、PR 上只跑改到的那幾支(scripts/gates/static/run-nightly-harness-for-changes.mjs)、
 * 範圍內最新依賴那一支(scripts/gates/static/ds-range-latest-root.mjs)。
 * Playwright 的 Chromium 自成一個行程群組,只砍檢查自己的群組收不到它;頁面卡在停不下來的迴圈時它不會自己關,會吃滿一顆核心、拖慢後面的檢查(BL-055)。
 */
import { execFileSync, spawn } from 'node:child_process'

// 「略過」只認包裝自己印的標記(lib/gate-selftest-meta.mjs 的「· 略過:」)。
const SKIP_LINE = /^· 略過:/u
const TAIL_BYTES = 64 * 1024
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「跑到一半送結束訊號,到整棵行程樹(含 Chromium)真的不見,實量 10 次最慢 245 毫秒;等 2000 毫秒才硬砍,約 8 倍(倍數是 AI 推導)」
const KILL_GRACE_MS = 2_000
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「領頭行程先死、同群組剩下的行程收到結束訊號後,實量 4 次最慢 10 毫秒就不見;等 100 毫秒才硬砍,是它的 10 倍(倍數是 AI 推導)」
const STRAGGLER_REAP_MS = 100

export function readProcessTable() {
  const text = execFileSync('ps', ['-A', '-o', 'pid=,pgid=,ppid=,etime=,rss=,comm='], { encoding: 'utf8', timeout: 5_000, maxBuffer: 8 * 1024 * 1024 })
  return text.split('\n').map(line => line.trim()).filter(Boolean).map((line) => {
    const [pid, pgid, ppid, etime, rss, ...comm] = line.split(/\s+/)
    return { pid: Number(pid), pgid: Number(pgid), ppid: Number(ppid), etime, rssKiB: Number(rss), comm: comm.join(' ') }
  })
}

export function killGroup(child, signal) {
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
export function createMemberTerminator(child, readTable = readProcessTable) {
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
 * 領頭行程結束後也收掉群組裡的殘留(Chromium、build worker),不讓它們抓著 pipe 讓這支「結束不了」。`timeoutMs` 沒給 = 不設上限。
 * `onStart` / `onEnd` 給呼叫端記「現在在跑誰」(被外面叫停時要點名、收掉它)。
 */
export function runChild(command, args, { cwd, env, timeoutMs, onStart, onEnd }) {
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
    onStart?.({ child, terminator, startedAt: started })
    let timedOut = false
    let launchError = null
    let escalate = null
    let reap = null
    child.stdout.on('data', chunk => output.push('stdout', chunk))
    child.stderr.on('data', chunk => output.push('stderr', chunk))
    child.once('error', (error) => { launchError = error })
    // 逾時:成員還活著、子孫的 ppid 鏈還在 —— 先量逃出群組的子孫(Chromium),連同成員群組一起終止;升級成 SIGKILL 時再量一次
    const timer = timeoutMs == null ? null : setTimeout(() => {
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
      onEnd?.()
      complete({ exitCode, signal, timedOut, launchError, durationMs: Date.now() - started, escaped: timedOut ? terminator.report() : null, ...output.finish() })
    })
  })
}
