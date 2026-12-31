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
 *   - 改到的檔名(例 calendar.tsx)沒有出現在閉包的程式碼裡(夾具、範例引用到的也算);
 *   - 檢查的頁面用不到改到的元件原始碼,間接 import 的也算(pageSources)。用不用得到不知道、改到樣式檔、或那個檔刪掉了 → 照跑。
 * 正式判定不會跟著不見:這一輪選到的 job 裡有同一支不帶 --selftest 的指令 → 'drop'(只略過對照組);
 * 沒有(基準判定只寫在 --selftest 裡)→ 'judge'(改跑同一支的正式判定;分片的只在第 0 片跑一次)。
 *
 * 改到的是突變名單那支檔(import 閉包裡叫 `*-mutants.mjs` 的)、而且說得出是哪幾個突變的定義變了(mutant-list-changes.mjs)→ 'changed:<id,…>':
 * 對照組只跑那幾個與跟它們共用該紅列的(檢查自己的 `--changed=`)。同一輪另外改到的檔照上面幾條判,有一條不成立就整支照跑;
 * 檢查本身、別的共用程式、名單檔裡突變以外的東西改了,也是整支照跑。
 * 合併前那一輪(wideScope):一支都不略過、每個突變都跑,只是定義跟 main 不同的那幾個加上 `--wide=`,連鄰居該紅的列一起量;檢查檔裡新加或改過的列加上 `--rows=`,鄰居突變也量。
 * 突變與列都寫在檢查自己檔裡、認得 `--wide=all` 的:那支檔跟 main 不同 → 整支每個突變都量全部的列。
 * 不只加量定義變了的那幾個:新加一列時,早就在的突變該跟著寫的那一列漏掉了,它的定義正好沒變。
 * 只改註解與空白的不算改(BL-1538):程式的字詞與語法樹都相同,每個突變量每一列的結果就跟 main 那一份相同,加量重量的是夜間在量的同一件事;說不出 → 照舊量全部。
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
const SELFTEST = /(?:^|\s)--selftest(?=\s|$)/
const MUTANT_LIST = /-mutants\.mjs$/
const CHANGED_FLAG = '--changed='
const WIDE_FLAG = '--wide='
const ROWS_FLAG = '--rows='
/** 突變與列都寫在檢查自己檔裡的,認得這個 = 每個突變都量全部的列 */
const WIDE_ALL = `${WIDE_FLAG}all`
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
 * @param {{ mode: string, run: string[], files: string[], doc: object, scripts: Record<string, string>, closureOf: (gate: string) => Iterable<string>, readText: (file: string) => string, targetsOf: (gate: string) => string[] | null, changedOf?: (list: string) => string[] | null, pageOf?: (gate: string, code: string) => Set<string> | null }} input
 * @returns {Record<string, string>} 可以略過對照組的檢查
 */
export function controlScope({ mode, run, files, doc, scripts, closureOf, readText, targetsOf, changedOf = () => null, pageOf = () => null }) {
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
  // 會進頁面的改動:說明文件不會;樣式檔編進每一頁、刪掉的檔看不出誰用過 → 一律當成用得到
  const product = files.filter((file) => file.startsWith(`${DS_SOURCE}/`) && !file.endsWith('.md'))
  const readable = (file) => { try { return typeof readText(file) === 'string' } catch { return false } }
  const everywhere = product.some((file) => !/\.tsx?$/.test(file) || !readable(file))
  const scope = {}
  for (const gate of [...controls].sort()) {
    const closure = [...closureOf(gate)]
    if (!closure.length) continue
    const inside = files.filter((file) => closure.includes(file))
    // 只有突變名單改了:那一支不算「檢查本身改了」,其餘改到的檔照判
    const changed = inside.length === 1 && MUTANT_LIST.test(inside[0]) && readText(gate).includes(CHANGED_FLAG) ? changedOf(inside[0]) : null
    if (inside.length && !changed) continue
    const names = files.filter((file) => !inside.includes(file)).map((file) => file.split('/').pop())
    const code = closure.filter((file) => /\.(?:mjs|cjs|js)$/.test(file)).map((file) => maskComments(readText(file))).join('\n')
    if (names.some((name) => code.includes(name))) continue
    // 突變名單在閉包裡,每一個要改壞的檔名都寫在上面那份程式碼裡,已經比過
    const targets = changed ? [] : targetsOf(gate)
    if ((!changed && !targets?.length) || files.some((file) => targets.includes(file))) continue
    if (product.length) {
      const page = everywhere ? null : pageOf(gate, code)
      if (!page || product.some((file) => page.has(file))) continue
    }
    scope[gate] = changed ? `changed:${changed.join(',')}` : judged.has(gate) ? 'drop' : 'judge'
  }
  return scope
}

/**
 * 合併前那一輪:突變名單的定義跟 main 不同的那幾個、檢查檔裡新加或改過的列 → 'wide:<id,…>|<列,…>';名單在檢查自己檔裡而那支檔改了 → 'wide:all'。只加量、不略過任何東西,所以不影響那一輪算不算合併前全套。
 * CI 設定改了、整套都跑的那一輪也照加。說不出是哪幾個(changedOf / rowsOf 回 null;main 還沒有這份名單檔也算)→ 那一半不加,由排程那一輪接手。
 */
export function wideScope({ run, files, doc, scripts, closureOf, readText, changedOf, rowsOf = () => null, codeOf = () => null }) {
  const scope = {}
  const lines = run.flatMap((job) => (doc?.jobs?.[job]?.steps ?? []).flatMap((step) => String(step.run ?? '').split('\n')))
  for (const hit of lines.flatMap((line) => commandsOfLine(line, scripts) ?? []).map(gateOf)) {
    if (!hit?.control || !readText(hit.gate).includes(WIDE_FLAG)) continue
    if (readText(hit.gate).includes(WIDE_ALL)) { if (files.includes(hit.gate) && codeOf(hit.gate)?.length !== 0) scope[hit.gate] = 'wide:all'; continue }
    const lists = [...closureOf(hit.gate)].filter((file) => MUTANT_LIST.test(file) && files.includes(file))
    const ids = lists.length === 1 ? changedOf(lists[0]) : null
    const rows = files.includes(hit.gate) && readText(hit.gate).includes(ROWS_FLAG) ? rowsOf(hit.gate) : null
    if (ids?.length || rows?.length) scope[hit.gate] = `wide:${(ids ?? []).join(',')}${rows?.length ? `|${rows.join(',')}` : ''}`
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
    let narrowed = false
    for (const command of commands) {
      const hit = gateOf(command)
      const verdict = hit?.control ? scope[hit.gate] : null
      if (!verdict) { keep.push(command); continue }
      const [kind, ids] = verdict.split(':')
      if (ids !== undefined) {
        const [mutants, rows] = ids.split('|')
        keep.push([command, kind === 'changed' ? CHANGED_FLAG + mutants : mutants && WIDE_FLAG + mutants, rows && ROWS_FLAG + rows].filter(Boolean).join(' '))
        narrowed = true
        continue
      }
      skipped.push(command)
      // 分片的對照組:正式判定是一整趟,只在第 0 片跑一次(片號讀不到 → 照跑)
      if (verdict === 'judge') keep.push(/\s--shard=/.test(command) ? { command: `node ${hit.gate}`, shardOf: command } : `node ${hit.gate}`)
    }
    if (!skipped.length && !narrowed) return line
    return `${/^\s*/.exec(line)[0]}node ${SELF} --instead=${Buffer.from(JSON.stringify({ skipped, keep })).toString('base64url')}`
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
  const { skipped, keep } = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
  for (const command of skipped) console.log(`⏭ 對照組這一輪不跑(這次的改動碰不到它;合併前與夜間照跑):${command}`)
  for (const entry of keep) {
    const command = commandToRun(entry)
    if (!command) { console.log(`⏭ 正式判定在第 0 片跑一整趟,這一片不重跑:${entry.command}`); continue }
    console.log(`▶ ${command}`)
    const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-s'], { input: command, stdio: ['pipe', 'inherit', 'inherit'] })
    if (result.status !== 0) process.exit(result.status ?? 1)
  }
}
export const readPackageScripts = (path = 'package.json') => JSON.parse(readFileSync(path, 'utf8')).scripts ?? {}
