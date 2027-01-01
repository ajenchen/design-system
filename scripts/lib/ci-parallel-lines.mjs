/**
 * CI 的一個步驟裡,標記 `# ci-parallel: <N>` 之後的每一行指令同時最多跑 N 支(0.1.0-beta.168)。
 * 為什麼:一個瀏覽器 job 常常依序跑 5–12 支互不相關的閘,每支只用一核多一點,4 核的機器大半閒著。
 * 指令仍一行一支照原文寫在 ci.yml,標記是註解 —— 依改動選 job(ci-steps-for-changes.mjs)讀到的指令一個字都沒變。
 *
 * 規則:
 *   - 標記之前的行(裝瀏覽器、裝字型)照舊用 bash 依序跑,失敗就停,後面不跑。
 *   - 標記之後每一行必須是一支獨立的 `node …` 或 `npm run …`(可用 `\` 續行),不得有 && / || / ; / | / & / 重導向 / $( ) —— 一行一個結束碼,
 *     寫了就整步紅,不猜。
 *   - 全部都跑完(前面紅了後面照跑,一次看到全部紅燈);結束碼 = 照行序第一支失敗的結束碼。
 *   - 輸出照行序印,前面的跑完就先印;失敗的最後幾行在結尾再印一次 —— 失敗註解取輸出的最後幾行,才會是失敗的那一支。
 *   - 收到終止訊號(job 逾時):把還沒印的輸出先印出來再結束,才看得到停在哪。
 * 量時間、量影格的閘不要放在標記後面(同機並行會改變它量的東西)。
 *
 * 同一步再標 `# ci-shards: <M>`(標記後面、指令前面):這一格的 `$SHARD`(k/n)再切成 M 小片同時跑 —— 帶 `$SHARD` 的每一行跑 M 次,
 * 第 j 次的片號是 (k + j·n)/(n·M)。n 格合起來剛好是 0/(n·M) … (n·M − 1)/(n·M),各一次:格數少了,檢查一片都沒少。
 * 為什麼:大半在等版面靜止的閘,一格只跑一片時 4 核閒著七成以上,每一格還要各付一次裝套件與瀏覽器。
 * 印出來的指令帶實際片號,紅的那一小片叫得出名字。沒有 `$SHARD` 的行照舊只跑一次;`$SHARD` 讀不到或不是 k/n → 整步紅、什麼都不跑。
 */
import { spawn, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { constants as osConstants } from 'node:os'
import { isDirectRun } from './direct-run.mjs'

const MARKER = /^[ \t]*#[ \t]*ci-parallel:(.*)$/m
const SHARDS_MARKER = /^[ \t]*#[ \t]*ci-shards:(.*)$/m
const SHARD_VARIABLE = /"\$\{?SHARD\}?"/g
const FAILURE_TAIL = 40
/** 引號裡的字不看;剩下的有這些就不是單一指令 */
const SHELL_OPERATOR = /[;&|<>`]|\$\(/

/** 腳本有沒有標記(只寫 ci-shards、忘了 ci-parallel 也算:交給這裡跑才會紅,不會當註解略過) */
export const hasParallelMarker = (script) => MARKER.test(script) || SHARDS_MARKER.test(script)

/** 這一步把一格再切成幾小片(沒標 = 1) */
export function shardFactor(script) {
  const marker = SHARDS_MARKER.exec(script)
  if (!marker) return 1
  const m = Number(marker[1].trim())
  if (!Number.isInteger(m) || m < 2) throw new Error(`\`# ci-shards:\` 後面要是 ≥ 2 的整數,實得「${marker[1].trim()}」`)
  return m
}

/** 第 k/n 格切成 m 小片:它要跑的片號 */
export function subShards(shard, m) {
  const [, k, n] = /^(\d+)\/(\d+)$/.exec(shard ?? '') ?? []
  if (n === undefined || Number(k) >= Number(n)) throw new Error(`\`# ci-shards:\` 要有 SHARD=<k>/<n>,實得「${shard ?? ''}」`)
  return Array.from({ length: m }, (_, j) => `${Number(k) + j * Number(n)}/${Number(n) * m}`)
}

/** 這一行吃不吃 `$SHARD`;依改動改寫過的行(ci-control-scope rewriteControls 的 --instead=)把原文編在參數裡 */
function usesShard(command) {
  const packed = / --instead=([\w-]+)$/.exec(command)?.[1]
  return (packed ? Buffer.from(packed, 'base64url').toString('utf8').replaceAll('\\"', '"') : command).search(SHARD_VARIABLE) >= 0
}

/** 每一行 → 要跑的 { command, shard }(沒切片的 shard 是 null) */
function fanOut(commands, rest, shard) {
  const marker = SHARDS_MARKER.exec(rest), m = shardFactor(rest)
  if (!marker) return commands.map((command) => ({ command, shard: null }))
  if (SHARDS_MARKER.test(rest.slice(marker.index + marker[0].length))) throw new Error('一個步驟只准一個 `# ci-shards:` 標記')
  if (!commands.some(usesShard)) throw new Error('標了 `# ci-shards:`,卻沒有一行用到 "$SHARD"')
  const shards = subShards(shard, m)
  return commands.flatMap((command) => (usesShard(command)
    ? shards.map((one) => ({ command: command.search(SHARD_VARIABLE) >= 0 ? command.replace(SHARD_VARIABLE, `"${one}"`) : `${command} # SHARD=${one}`, shard: one }))
    : [{ command, shard: null }]))
}

/** 腳本 → { prelude, limit, commands, runs };寫法不合規則就丟。commands = 寫在 ci.yml 的每一行,runs = 切片後真的要跑的 */
export function parseParallelScript(script, { shard } = {}) {
  const match = MARKER.exec(script)
  if (!match) throw new Error('沒有 `# ci-parallel: <N>` 標記')
  const limit = Number(match[1].trim())
  if (!Number.isInteger(limit) || limit < 2) throw new Error(`\`# ci-parallel:\` 後面要是 ≥ 2 的整數,實得「${match[1].trim()}」`)
  const rest = script.slice(match.index + match[0].length)
  if (MARKER.test(rest)) throw new Error('一個步驟只准一個 `# ci-parallel:` 標記')
  if (SHARDS_MARKER.test(script.slice(0, match.index))) throw new Error('`# ci-shards:` 要寫在 `# ci-parallel:` 後面')
  const commands = []
  let pending = null
  for (const raw of rest.split('\n')) {
    const line = raw.trim()
    if (pending === null && (!line || line.startsWith('#'))) continue
    pending = pending === null ? line : `${pending}\n${line}`
    if (!line.endsWith('\\')) { commands.push(pending); pending = null }
  }
  if (pending !== null) throw new Error(`最後一行還在續行:「${pending}」`)
  const runs = fanOut(commands, rest, shard)
  if (runs.length < 2) throw new Error(`標記後面只有 ${runs.length} 支指令 —— 不用並行就把標記拿掉`)
  for (const command of commands) {
    const bare = command.replace(/'[^']*'|"[^"]*"/g, '')
    if (!/^(?:node|npm run)\s/.test(command) || SHELL_OPERATOR.test(bare)) throw new Error(`標記後面的每一行要是單一的 node / npm run 指令:「${command}」`)
  }
  return { prelude: script.slice(0, match.index), limit, commands, runs }
}

const exitCodeOf = (code, signal) => code ?? 128 + (osConstants.signals[signal] ?? 0)

/** 跑整個腳本;回結束碼(Promise) */
export async function runParallelScript(script, { bash = 'bash', shellArgs, write = (text) => process.stdout.write(text), env = process.env } = {}) {
  let plan
  try {
    plan = parseParallelScript(script, { shard: env.SHARD })
  } catch (error) {
    write(`✗ ci-parallel:${error.message}\n`)
    return 2
  }
  if (plan.prelude.trim()) {
    const prelude = spawnSync(bash, [...shellArgs, '-c', plan.prelude], { stdio: 'inherit', env })
    const code = exitCodeOf(prelude.status, prelude.signal)
    if (code !== 0) return code
  }
  const jobs = plan.runs.map(({ command, shard }) => ({ command, env: shard ? { ...env, SHARD: shard } : env, output: '', code: null, seconds: 0, child: null }))
  let next = 0
  let printed = 0
  const flush = () => {
    for (; printed < jobs.length && jobs[printed].code !== null; printed += 1) {
      const { command, output, code, seconds } = jobs[printed]
      write(`\n▶ ${command}\n${output}${output.endsWith('\n') || !output ? '' : '\n'}⏱ ${seconds} 秒,結束碼 ${code}:${command}\n`)
    }
  }
  const onSignal = (signal) => {
    for (const job of jobs.slice(printed)) if (job.child) write(`\n▶ ${job.command}(${job.code === null ? '還沒跑完' : `結束碼 ${job.code}`})\n${job.output}\n`)
    for (const job of jobs) if (job.code === null) job.child?.kill(signal)
    process.exit(exitCodeOf(null, signal))
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, onSignal)
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next]
      next += 1
      const started = Date.now()
      await new Promise((resolve) => {
        job.child = spawn(bash, [...shellArgs, '-c', job.command], { stdio: ['ignore', 'pipe', 'pipe'], env: job.env })
        for (const stream of [job.child.stdout, job.child.stderr]) stream.setEncoding('utf8').on('data', (text) => { job.output += text })
        job.child.on('error', (error) => { job.output += `起不了 ${bash}:${error.message}\n`; job.code = 127; resolve() })
        job.child.on('close', (code, signal) => { job.code ??= exitCodeOf(code, signal); resolve() })
      })
      job.seconds = Math.round((Date.now() - started) / 1000)
      flush()
    }
  }
  await Promise.all(Array.from({ length: Math.min(plan.limit, jobs.length) }, worker))
  for (const signal of ['SIGINT', 'SIGTERM']) process.off(signal, onSignal)
  const failed = jobs.filter((job) => job.code !== 0)
  for (const { command, output, code } of [...failed].reverse()) {
    write(`\n✗ 結束碼 ${code}:${command}\n${output.trimEnd().split('\n').slice(-Math.ceil(FAILURE_TAIL / failed.length)).join('\n')}\n`)
  }
  return failed[0]?.code ?? 0
}

// 由 ci-tail-keep-annotations.mjs 的 shell 模式起:node scripts/lib/ci-parallel-lines.mjs <步驟腳本> <bash 旗標…>
if (isDirectRun(import.meta.url)) {
  const [scriptPath, ...shellArgs] = process.argv.slice(2)
  const code = await runParallelScript(readFileSync(scriptPath, 'utf8'), { shellArgs })
  process.stdout.write('', () => process.exit(code))
}
