/**
 * 草稿 PR 依改動選 job 的那一輪,瀏覽器檢查的對照組(--selftest)只在它真的受影響時才跑(BL-848,0.1.0-beta.168)。
 * 對照組證明的是「檢查會紅」:檢查本身、它 import 的程式、它拿來改壞的原始碼都沒變,結果就跟上一次一樣,不必每次改元件都重跑。
 * 合併前全套、合併前依改動(pre-merge)、main 與夜間那幾輪一律照 ci.yml 原文全跑 —— 只有 mode = selective 才算得出清單。
 *
 * 誰可以略過(controlScope;寧多勿少,有一條不成立就照跑):
 *   - 這一輪改到的檔全部是元件原始碼、說明文件、治理資料或 scripts/(其他檔 —— 套件清單、建置設定、workflow —— 改了就一支都不略過);
 *   - 改到的檔不在這支檢查的 import 閉包裡;
 *   - 每一個突變要改壞哪個原始碼檔都宣告得出來(ci-control-targets.mjs 讀突變清單的 `file:`),而且這次沒改到那些檔。
 *     推不出來(改打包後的檔、改頁面樣式或 DOM、沒寫 `file:`)→ 不知道它碰不碰得到,照跑;
 *   - 改到的檔名(例 calendar.tsx)沒有出現在閉包的程式碼裡(夾具、範例引用到的也算)。
 * 名單很長的檢查逐項判(untouchedItems):檢查自己讀得懂 `--untouched=`(ds-source-harness.mjs untouchedFromArgs)時,點名這次改動碰不到的那幾項不跑,沒點到名的都跑。碰得到 ——
 *   改的就是那一檔的、跟它們有同一列該紅的(兩支檔接力做同一件事,改一支會讓另一支的弄壞多紅)、讀不出改哪一檔或該紅哪幾列的;
 *   改到的檔沒有任何一項宣告:沒被這支檢查包進頁面(bundledSources)→ 碰不到;包進去的用同一個元件資料夾的那幾項當它,資料夾裡也沒有 → 推不出,整支照跑。現行原始碼那一趟照樣在第 0 片跑。
 * 正式判定不會跟著不見:這一輪選到的 job 裡有同一支不帶 --selftest 的指令 → 'drop'(只略過對照組);
 * 沒有(基準判定只寫在 --selftest 裡)→ 'judge'(改跑同一支的正式判定;分片的只在第 0 片跑一次)。
 *
 * 接線:ci-scope 把清單放進輸出 controls,瀏覽器 job 用環境變數 CI_CONTROL_SCOPE 帶進來,步驟的 shell(ci-tail-keep-annotations)
 * 在跑之前改寫那幾行(rewriteControls)。沒有這個變數、讀不懂 → 照原文跑。ci.yml 的指令一個字都不用改。
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'
import { DS_SOURCE } from './ci-control-targets.mjs'
import { maskComments } from './source-comments.mjs'

export const CONTROL_SCOPE_ENV = 'CI_CONTROL_SCOPE'
const SELF = 'scripts/lib/ci-control-scope.mjs'
const GATE_COMMAND = /^node (scripts\/gates\/browser\/[\w./-]+\.mjs)((?:\s+[^\s;&|<>`]+)*)$/
/** 檢查自己讀 `--untouched=`(點名的那幾項弄壞不跑)才逐項判 */
const UNTOUCHED_AWARE = /\buntouchedFromArgs\(/
const SELFTEST = /(?:^|\s)--selftest(?=\s|$)/
/** 改到這些以外的檔 → 一支都不略過 */
const UNDERSTOOD = [/^packages\/design-system\/src\//, /^packages\/design-system\/(?:ds-changes|ds-story-manifest)\.json$/, /^packages\/design-system\/(?:ds-canonical|product-template)\//, /^governance\//, /^infra\/governance\//, /^docs\//, /^\.claude\//, /^scripts\//, /\.md$/]

/** 一行 ci.yml 指令 → 依序要跑的 node 指令(npm 別名展開一層);讀不懂 → null(照原文跑) */
export function commandsOfLine(line, scripts) {
  const text = line.trim()
  const alias = /^npm run ([\w:-]+)(?: -- (.*))?$/.exec(text)
  if (alias) {
    const body = scripts?.[alias[1]]
    if (typeof body !== 'string') return null
    // `npm run x -- 參數`:參數接在最後一支後面(npm 的行為)
    return `${body}${alias[2] ? ` ${alias[2]}` : ''}`.split('&&').map((part) => part.trim())
  }
  return text.startsWith('node ') ? [text] : null
}

const gateOf = (command) => {
  const match = GATE_COMMAND.exec(command)
  return match ? { gate: match[1], control: SELFTEST.test(match[2]) } : null
}

/**
 * 名單裡哪幾項這次改動碰不到(= 可以不跑);推不出 → null(整支照跑)。
 * @param {{ id: string | null, files: string[] | null, rows: string[] | null }[]} items 讀不懂的欄是 null
 * @param {string[]} files 這一輪改到的檔
 * @param {Set<string> | null} bundled 檢查掛進頁面的元件原始碼(bundledSources);null = 不知道
 */
export function untouchedItems(items, files, bundled = null) {
  // 改哪一檔讀不出來的,這次改動可能就是它:當成碰得到
  const seeds = new Set(items.filter((item) => !item.files))
  let product = false
  for (const file of files) {
    if (!file.startsWith(`${DS_SOURCE}/`) || file.endsWith('.md')) continue
    const own = items.filter((item) => item.files?.includes(file))
    // 沒有任何一項宣告它,也沒被包進頁面(例:這支檢查沒用到的元件、範例檔)→ 碰不到。樣式檔另外編,不看 import
    if (!own.length && bundled && /\.tsx?$/.test(file) && !bundled.has(file)) continue
    product = true
    const folder = /^(?:components|patterns)\/[^/]+\//.exec(file.slice(DS_SOURCE.length + 1))?.[0]
    const near = own.length || !folder ? own : items.filter((item) => item.files?.some((name) => name.startsWith(`${DS_SOURCE}/${folder}`)))
    if (!near.length) return null
    for (const item of near) seeds.add(item)
  }
  const named = items.filter((item) => item.id)
  if (!product) return named.map((item) => item.id)
  // 該紅哪幾列讀不出來 → 不知道還有誰跟它量同一列
  if ([...seeds].some((item) => !item.rows)) return null
  const rows = new Set([...seeds].flatMap((item) => item.rows))
  return named.filter((item) => !seeds.has(item) && item.rows && !item.rows.some((row) => rows.has(row))).map((item) => item.id)
}

const canRead = (readText, file) => { try { return typeof readText(file) === 'string' } catch { return false } }

/** 閉包的程式碼(拿掉註解);給 spans 就再把名單那幾段拿掉 */
const codeOf = (closure, readText, spans = []) => closure.filter((file) => /\.(?:mjs|cjs|js)$/.test(file)).map((file) => {
  let text = readText(file)
  for (const { from, to } of spans.filter((span) => span.file === file).sort((a, b) => b.from - a.from)) text = `${text.slice(0, from)}[]${text.slice(to)}`
  return maskComments(text)
}).join('\n')

/**
 * @param {{ mode: string, run: string[], files: string[], doc: object, scripts: Record<string, string>, closureOf: (gate: string) => Iterable<string>, readText: (file: string) => string, targetsOf: (gate: string) => string[] | null, itemsOf?: (gate: string) => (ReturnType<typeof import('./ci-control-targets.mjs').controlItems> & { bundled?: Set<string> | null }) | null }} input
 * @returns {Record<string, 'drop' | 'judge' | { untouched: string[] }>} 可以略過對照組的檢查;untouched = 只有這幾項不跑
 */
export function controlScope({ mode, run, files, doc, scripts, closureOf, readText, targetsOf, itemsOf = () => null }) {
  if (mode !== 'selective' || !files.length || files.some((file) => !UNDERSTOOD.some((re) => re.test(file)))) return {}
  const controls = new Set()
  const judged = new Set()
  for (const job of run) {
    for (const step of doc?.jobs?.[job]?.steps ?? []) {
      for (const line of String(step.run ?? '').split('\n')) {
        for (const command of commandsOfLine(line, scripts) ?? []) {
          const hit = gateOf(command)
          if (hit) (hit.control ? controls : judged).add(hit.gate)
        }
      }
    }
  }
  const names = files.map((file) => file.split('/').pop())
  const scope = {}
  for (const gate of [...controls].sort()) {
    const closure = [...closureOf(gate)]
    if (!closure.length || files.some((file) => closure.includes(file))) continue
    const list = UNTOUCHED_AWARE.test(maskComments(readText(gate))) ? itemsOf(gate) : null
    if (list) {
      // 刪掉、改名的檔已經不在 import 圖裡,看不出誰用過它 → 整支照跑
      if (files.some((file) => file.startsWith(`${DS_SOURCE}/`) && !canRead(readText, file))) continue
      const code = codeOf(closure, readText, list.spans)
      const untouched = names.some((name) => code.includes(name)) ? null : untouchedItems(list.items, files, list.bundled ?? null)
      if (!untouched?.length) continue
      scope[gate] = untouched.length < list.items.length ? { untouched } : judged.has(gate) ? 'drop' : 'judge'
      continue
    }
    const code = codeOf(closure, readText)
    if (names.some((name) => code.includes(name))) continue
    const targets = targetsOf(gate)
    if (!targets?.length || files.some((file) => targets.includes(file))) continue
    scope[gate] = judged.has(gate) ? 'drop' : 'judge'
  }
  return scope
}

/** 步驟腳本 → 把可以略過的對照組換掉;沒有要換的回原文 */
export function rewriteControls(script, scope, scripts) {
  return script.split('\n').map((line) => {
    const commands = commandsOfLine(line, scripts)
    if (!commands || !commands.every((command) => /^node [^;&|<>`]+$/.test(command))) return line
    const keep = []
    const skipped = []
    const partial = []
    for (const command of commands) {
      const hit = gateOf(command)
      const verdict = hit?.control ? scope[hit.gate] : null
      if (!verdict) { keep.push(command); continue }
      if (typeof verdict === 'object') {
        keep.push(`${command} --untouched=${verdict.untouched.join(',')}`)
        partial.push(`${command}(${verdict.untouched.length} 項不跑)`)
        continue
      }
      skipped.push(command)
      // 分片的對照組:正式判定是一整趟,只在第 0 片跑一次(片號讀不到 → 照跑)
      if (verdict === 'judge') keep.push(/\s--shard=/.test(command) ? { command: `node ${hit.gate}`, shardOf: command } : `node ${hit.gate}`)
    }
    if (!skipped.length && !partial.length) return line
    return `${/^\s*/.exec(line)[0]}node ${SELF} --instead=${Buffer.from(JSON.stringify({ skipped, keep, partial })).toString('base64url')}`
  }).join('\n')
}

/** 要跑的那一筆 → 指令;分片而且不是第 0 片 → null(第 0 片會跑) */
export function commandToRun(entry, env = process.env) {
  if (typeof entry === 'string') return entry
  const value = /\s--shard=(\S+)/.exec(entry.shardOf)?.[1].replace(/^"\$\{?SHARD\}?"$/, env.SHARD ?? '')
  return /^[1-9]\d*\/\d+$/.test(value ?? '') ? null : entry.command
}

/** 環境變數 → 清單;沒有或讀不懂 → null(照原文跑) */
export function scopeFromEnv(env = process.env) {
  if (!env[CONTROL_SCOPE_ENV]) return null
  try {
    const scope = JSON.parse(env[CONTROL_SCOPE_ENV])
    return scope && typeof scope === 'object' && !Array.isArray(scope) && Object.keys(scope).length ? scope : null
  } catch { return null }
}

// 由改寫後的步驟呼叫:印出略過了什麼,再依序跑留下來的(有一支紅就停,結束碼原樣)
if (isDirectRun(import.meta.url)) {
  const raw = process.argv[2]?.startsWith('--instead=') ? process.argv[2].slice('--instead='.length) : null
  if (!raw) {
    console.error(`${fileURLToPath(import.meta.url)}:只由 CI 步驟的 shell 呼叫(--instead=…)`)
    process.exit(2)
  }
  const { skipped, keep, partial = [] } = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
  for (const command of skipped) console.log(`⏭ 對照組這一輪不跑(這次的改動碰不到它;合併前與夜間照跑):${command}`)
  for (const command of partial) console.log(`⏭ 對照組這一輪只跑這次改動碰得到的那幾項(合併前與夜間照跑全部):${command}`)
  for (const entry of keep) {
    const command = commandToRun(entry)
    if (!command) { console.log(`⏭ 正式判定在第 0 片跑一整趟,這一片不重跑:${entry.command}`); continue }
    console.log(`▶ ${command}`)
    const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-s'], { input: command, stdio: ['pipe', 'inherit', 'inherit'] })
    if (result.status !== 0) process.exit(result.status ?? 1)
  }
}
export const readPackageScripts = (path = 'package.json') => JSON.parse(readFileSync(path, 'utf8')).scripts ?? {}
