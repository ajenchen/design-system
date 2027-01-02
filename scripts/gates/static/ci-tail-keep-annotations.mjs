#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#CI 環境與量具 「CI 步驟失敗時,註解要看得到失敗原因:既有的錯誤指名不得被截掉,一行都沒有時補上輸出的最後幾行。」
/**
 * @gate-contract
 *   保證: (1) 濾器模式:Visual Regression 裡 visual-audit 的 `::error` / `::warning` / `::notice` 指名行一行都不被截掉
 *        (GitHub 才變得成 check-run annotation),其餘輸出照 `tail -N` 只留最後 N 行;本身結束碼恆 0,上游結束碼由 pipefail 帶出。
 *        (2) shell 模式(workflow 的預設 shell):步驟照 `bash --noprofile --norc -eo pipefail` 跑、輸出原樣即時轉出、結束碼原樣回傳;
 *        結束碼非 0 而且這一步自己沒印過 `::error` 時,多印一行 `::error`,內容是輸出的最後幾行(整則 UTF-8 不超過 4096 位元組 —— GitHub 存註解時依位元組截斷,見「長度與則數」)。
 *   紅: --selftest 對照組:同一份輸入真的 `tail -12` 會吃掉第一行指名、`bash -e`(不帶 pipefail)會讓 `false | true` 過、
 *        不自己裁長度時 runner 從頭截 4096 字會切掉最後一行、以 UTF-16 字元數裁(修前寫法)時 GitHub 依 4096 位元組截掉最後一行(四個條件都先重現);本腳本少保一行指名、指名重複、其餘行不是最後 N 行、
 *        N 不合法沒丟錯、CLI 沒保住指名;shell 模式失敗沒註解 / 註解不是最後幾行 / 結束碼沒原樣回傳 / 成功也印註解 /
 *        已有 `::error` 還重複 / pipefail 沒生效 / 註解超過 4096 位元組 / 標頭寫的行數 ≠ 實際行數 / 跳脫錯 / 沒換行就接在半行後面,任一條即 exit 1。
 *   綠: 純函式 + CLI 兩面,同一份固定輸入(暫存目錄裡的固定腳本),無時鐘、無取樣、無網路。
 *
 * ── 濾器模式 ──
 * `tail -N` 的替代:GitHub workflow command(`::error` / `::warning` / `::notice` 開頭的行)一到就照原樣印,
 * 其餘的行只留最後 N 行、結束時才印。結束碼恆 0 —— 上游的結束碼由 workflow 預設的 `-o pipefail` 帶出。
 * 為什麼(2026-12-07,0.1.0-beta.161 vis2 包):Visual Regression 把 visual-audit 的輸出接 `2>&1 | tail -12`,
 * 第 17 步紅了兩次,check-run 註解只有「exit code 1」。visual-audit 在 GitHub Actions 下會把每個失敗項印成
 * `::error title=visual-audit::…`(scripts/lib/visual-audit-annotations.mjs),但那幾行不在最後 12 行就被 tail 吃掉,
 * GitHub 根本看不到。用法:`<指令> 2>&1 | node scripts/gates/static/ci-tail-keep-annotations.mjs 12`。
 *
 * ── shell 模式 ──
 * 用法(workflow):`defaults: run: shell: node scripts/gates/static/ci-tail-keep-annotations.mjs --shell {0}`
 * (步驟有 working-directory 時,路徑要往上退回 repo 根:`node ../../scripts/gates/static/ci-tail-keep-annotations.mjs --shell {0}`)。
 * 為什麼(2026-12-07,0.1.0-beta.161 annot 包):CI run 47726911462 的「DataTable fast-scroll ratio gates (browser)」紅,
 * check-run 註解只有「Process completed with exit code 1」、output.summary 為 null,而協調者不得下載日誌 —— 根因完全查不到。
 * 濾器模式只救得了本來就印 `::error` 的步驟;大多數閘失敗時不印。所以把「失敗時把最後幾行變成註解」做在 shell 這一層,
 * 每一步都自動有,不靠每支閘自己記得印。
 *
 * 依據(逐字;出處 2026-12-07 讀):
 *   - 自訂 shell(https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#custom-shell):
 *     "You can set the `shell` value to a template string using `command [options] {0} [more_options]`."
 *     "GitHub interprets the first whitespace-delimited word of the string as the command,"
 *     "and inserts the file name for the temporary script at `{0}`."
 *     runner 實作(actions/runner src/Runner.Worker/Handlers/ScriptHandler.cs):
 *     `var arguments = string.Format(argFormat, resolvedScriptPath);` —— 所以 shell 字串裡除了 `{0}` 不得有其他大括號;
 *     `var fileName = isContainerStepHost ? shellCommand : commandPath;` —— 容器 job 用容器裡的 `node`。
 *   - 結束碼(同頁 "Exit codes and error action preference"):
 *     "`sh`-like shells exit with the exit code of the last command executed in a script,"
 *     "The runner will report the status of the step as fail/succeed based on this exit code."
 *     runner:`if (exitCode != 0)` → `ExecutionContext.Error($"Process completed with exit code {exitCode}.");`
 *     —— 所以本腳本的結束碼 = bash 的結束碼(被訊號殺掉時照 bash 慣例回 128 + 訊號編號)。
 *   - bash 旗標(同頁 shell 表):`bash` 列是 `bash --noprofile --norc -eo pipefail {0}`;不指定 shell 時是 `bash -e {0}`
 *     (沒有 pipefail)。本 repo 套用 8 支 workflow(名單 = infra/governance/test/ci-workflow-scope.test.mjs ANNOTATED_WORKFLOWS):
 *     其中 6 支(ci / focus-deep-gates / story-screenshots / composition-fidelity / a11y-and-size / visual-regression)原本就是
 *     `defaults.run.shell: bash -eo pipefail {0}`,非互動、非登入的 `bash <檔案>` 不讀 profile 也不讀 rc,`--noprofile --norc`
 *     兩者等價 —— 這 6 支換成本腳本,bash 的跑法不變;另 2 支(governance-harnesses / packaging-canary)原本沒寫 shell(`bash -e`),
 *     換成本腳本**多了 pipefail**。2026-12-07 逐步看過這 2 支的 7 個 run 步驟:每步都是單一 `npm run …` / `node scripts/….mjs`
 *     指令,沒有管線、沒有 `&`,加 pipefail 不改結果(npm script 裡的管線由 npm 另起 `sh -c` 跑,不受這層旗標影響)。
 *   - workflow command 走 stdout(https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands):
 *     "these commands are then sent to the runner over `stdout`." —— 註解印在 stdout。
 *     runner 認 command 前先去掉行首空白(actions/runner src/Runner.Common/ActionCommand.cs TryParseV2):
 *     "// the message needs to start with the keyword after trim leading space." —— 判「已印過 ::error」也先 trimStart。
 *     資料跳脫 `%`→`%25`、`\r`→`%0D`、`\n`→`%0A`;屬性另加 `:`→`%3A`、`,`→`%2C`(同檔 _escapeDataMappings / _escapePropertyMappings)。
 *   - 長度與則數:runner `private const int _maxIssueMessageLength = 4096;`,超過 `issue.Message = issue.Message[.._maxIssueMessageLength];`
 *     —— 從**頭**留 4096 字,最後幾行(最重要)會被切掉,所以本腳本自己由尾往前挑;
 *     **GitHub 存下來的註解另以 UTF-8 位元組截在 4096**(2026-12-07 讀回四則實測,check-runs/<id>/annotations:
 *     146411445722 / 146439219791 / 146439220076 / 146452563114 字元數 2430 / 2310 / 2558 / 2310、位元組 4096 / 4098 / 4096 / 4098,
 *     4098 = 截在 4096 時切到半個字、剩下的 1 位元組被換成 U+FFFD(3 位元組)—— 四則的標頭都寫「最後 39 / 40 行」,實際只到第 22–26 行)。
 *     Playwright 的進度列(■ U+25A0)、閘的 ✓ / ✗ 與中文每字 3 位元組,以字元數裁時整則約 6–7 千位元組,失敗那幾行全在被截的後半 ——
 *     0.1.0-beta.161 第 7–9 輪 verify-browser-range-latest 與第 8 輪 overlay (b) 的註解因此「看不到錯誤行」。
 *     所以本腳本以 UTF-8 位元組數為單位由尾往前挑、整則不超過 4096 位元組(位元組數 ≥ UTF-16 字元數,runner 的字元上限一併守住);
 *     `_maxCountPerIssueType = 10`(每步每種最多 10 則)、toolkit docs/problem-matchers.md:
 *     "10 warning annotations, 10 error annotations, and 10 notice annotations per step" /
 *     "50 annotations per job (sum of annotations from all the steps)" —— 本腳本每步最多加 1 則。
 *     標題:REST checks "The title that represents the annotation. The maximum size is 255 characters." —— 標題裁到 200 字。
 *   - 步驟名:預設環境變數裡沒有步驟名或 job 顯示名(https://docs.github.com/en/actions/reference/workflows-and-actions/variables):
 *     GITHUB_JOB "The job_id of the current job."、GITHUB_ACTION "GitHub removes special characters, and uses the name `__run`
 *     when the current step runs a script without an `id`." —— 標題 = `<job_id>/<步驟 id>`;沒有 id 的步驟用
 *     `<job_id>/__run_N(步驟第一行:<腳本第一個非註解行>)`。註解本身掛在該 job 的 check run 上(check run 名 = job 顯示名)。
 *     為什麼標明「步驟第一行」:它只用來認是哪一步,不是失敗的那一條指令 —— 沒標明時被讀成「Playwright 安裝失敗」查錯三輪(BL-324);
 *     失敗在哪一條看訊息本身(輸出的最後幾行)。
 *
 * 已知邊界:(a) 步驟用 `::stop-commands::` 停了指令又沒恢復就結束,runner 不會處理本腳本那一行(等同現況:只有 exit code);
 * (b) 步驟在背景留下活過步驟的行程時,bash 結束後最多等 DRAIN_MS 讓管線讀完就收尾,不讓背景行程把步驟卡住
 * (2026-12-07 盤點:套用的 8 支 workflow 裡只有 ci.yml 兩步用 `&` —— proxy parity probe 那步由 EXIT trap kill、
 * film 實拍那步的 probe 子行程由 trap kill -USR1 + wait,其內的 `sleep &` 當場 wait —— 都在同一步內收掉);(c) 機密值由 runner 在 log 與註解兩處都遮
 * (ExecutionContext.cs `issue.Message = HostContext.SecretMasker.MaskSecrets(issue.Message);`),`::add-mask::` 等指令行不放進註解。
 *
 * --selftest:兩種模式的對照組(見上方「紅」)。
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { constants as osConstants, tmpdir } from 'node:os'
import { join } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { fileURLToPath } from 'node:url'
import { readPackageScripts, rewriteControls, scopeFromEnv } from '../../lib/ci-control-scope.mjs'
import { hasParallelMarker, parseParallelScript } from '../../lib/ci-parallel-lines.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

export const WORKFLOW_COMMAND = /^::(error|warning|notice)( [^:]*)?::/

/** 純函式:行陣列 → 輸出的行(指名行依原順序在前,其餘最後 n 行在後) */
export function keepAnnotationsTail(lines, n) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`ci-tail-keep-annotations:N 要是非負整數,拿到 ${String(n)}`)
  const commands = []
  const rest = []
  for (const line of lines) (WORKFLOW_COMMAND.test(line) ? commands : rest).push(line)
  return [...commands, ...(n === 0 ? [] : rest.slice(-n))]
}

// ── shell 模式 ──
/** 與 GitHub `shell: bash` 相同的旗標(檔頭「bash 旗標」) */
export const SHELL_ARGS = Object.freeze(['--noprofile', '--norc', '-eo', 'pipefail'])
/** 單則註解訊息上限,以 UTF-8 位元組計(GitHub 存註解時依位元組截斷,檔頭「長度與則數」;runner 的 _maxIssueMessageLength 4096 是字元,位元組上限較嚴) */
export const ANNOTATION_MESSAGE_LIMIT = 4096
/** 量長度的單位(與 ANNOTATION_MESSAGE_LIMIT 同單位) */
export const messageBytes = (text) => Buffer.byteLength(String(text), 'utf8')
/** REST checks annotation title 上限 255;留餘裕裁到 200 */
export const ANNOTATION_TITLE_LIMIT = 200
/** 註解最多放幾行(放得下的前提下);單行最長幾字(超過截斷加 …,避免一行 JSON 吃光整則) */
export const TAIL_LINE_LIMIT = 40
export const LINE_CHAR_LIMIT = 400
/** runner 會當成 error 指令的行(先 trimStart,同 TryParseV2) */
export const RUNNER_ERROR_COMMAND = /^::error(?:[ \t][^\n]*)?::/
/** 標了 `# ci-parallel: <N>` 的步驟交給它跑(規則在該檔檔頭) */
const PARALLEL_RUNNER = fileURLToPath(new URL('../../lib/ci-parallel-lines.mjs', import.meta.url))
const RING_LIMIT = 200
const RAW_LINE_LIMIT = 4096
const DRAIN_MS = 2000

const clip = (text, limit) => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text)
export const escapeData = (text) => String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
export const escapeProperty = (text) => escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C')
const unescapeData = (text) => text.replace(/%0D/g, '\r').replace(/%0A/g, '\n').replace(/%25/g, '%')
const unescapeProperty = (text) => text.replace(/%0D/g, '\r').replace(/%0A/g, '\n').replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/%25/g, '%')

// 色碼:CSI 序列與殘留的 ESC(與 ci-instrument-rerun.yml 判定 awk 同一條規則);ESC 由字元碼組出,不在原始碼裡寫控制字元
const ESC = String.fromCharCode(27)
const ANSI_CSI = new RegExp(`${ESC}\\[[0-9;?]*[ -/]*[@-~]`, 'g')

/** 一行輸出 → 放進註解的樣子;workflow command 行(`::` 開頭)回 null 不放 */
export function cleanLine(raw) {
  const plain = String(raw).replace(ANSI_CSI, '').split(ESC).join('')
  // 進度列用 \r 覆寫同一行:只留終端最後看得到的那段
  const shown = plain.split('\r').filter((part) => part !== '').at(-1) ?? ''
  if (shown.trimStart().startsWith('::')) return null
  return clip(shown.trimEnd(), LINE_CHAR_LIMIT)
}

/** 純函式:標題 `<job_id>/<步驟 id>`,沒有 id 時 `<job_id>/__run_N(步驟第一行:<腳本第一個非註解行>)` */
export function stepTitle({ job, action, script }) {
  const first = String(script ?? '').split('\n').map((line) => line.trim()).find((line) => line !== '' && !line.startsWith('#')) ?? ''
  const step = action && !action.startsWith('__') ? action : `${action || '__run'}${first ? `(步驟第一行:${clip(first, 120)})` : ''}`
  return clip(`${job || 'job'}/${step}`, ANNOTATION_TITLE_LIMIT)
}

/**
 * 純函式:步驟結束 → 要補印的那一行 `::error`(不用補回 null)。
 * lines = 原始輸出的最後若干行(stdout / stderr 依到達順序);sawError = 這一步自己印過 runner 認得的 `::error`。
 * measure = 量長度的函式(預設 UTF-8 位元組;只給 --selftest 傳入修前的 UTF-16 字元數重現對照組)。
 */
export function failureAnnotation({ exitCode, lines, title, sawError, measure = messageBytes }) {
  if (exitCode === 0 || sawError) return null
  const kept = []
  for (const raw of lines) {
    const line = cleanLine(raw)
    if (line !== null) kept.push(line)
  }
  while (kept.length && kept.at(-1).trim() === '') kept.pop()
  const header = (count) => `結束碼 ${exitCode};以下是這一步輸出的最後 ${count} 行(ci-tail-keep-annotations --shell 代印,全文在該步驟日誌)`
  const budget = ANNOTATION_MESSAGE_LIMIT - measure(header(TAIL_LINE_LIMIT)) - 1
  const picked = []
  let size = 0
  for (let i = kept.length - 1; i >= 0 && picked.length < TAIL_LINE_LIMIT; i -= 1) {
    const add = measure(kept[i]) + (picked.length ? 1 : 0)
    if (size + add > budget) break
    picked.unshift(kept[i])
    size += add
  }
  const message = picked.length ? `${header(picked.length)}\n${picked.join('\n')}` : `結束碼 ${exitCode};這一步沒有任何輸出`
  return `::error title=${escapeProperty(title)}::${escapeData(message)}`
}

/** Windows 上要指名 Git 附的那一個(GitHub 的 `shell: bash` 開的也是它);只寫 bash 會先找到系統的 WSL 入口,看不到這台的檔案。 */
export const bashFor = (platform = process.platform, env = process.env) => (platform === 'win32' ? `${env.ProgramFiles ?? 'C:\\Program Files'}\\Git\\bin\\bash.exe` : 'bash')

/** 跑一個步驟腳本;回傳結束碼(Promise)。輸出原樣轉出,失敗時在 stdout 補一行註解。 */
export function runShell(scriptPath, { env = process.env, bash = bashFor() } = {}) {
  let script = ''
  try { script = readFileSync(scriptPath, 'utf8') } catch { /* 讀不到就由 bash 自己報錯 */ }
  const title = stepTitle({ job: env.GITHUB_JOB, action: env.GITHUB_ACTION, script })
  // 草稿依改動那一輪:這次的改動碰不到的對照組換掉再跑(ci-control-scope.mjs;沒有清單 = 照原文)
  const controls = scopeFromEnv(env)
  if (controls && script) {
    const rewritten = rewriteControls(script, controls, readPackageScripts())
    if (rewritten !== script) writeFileSync(scriptPath, script = rewritten)
  }
  const ring = []
  let sawError = false
  let stdoutAtLineStart = true
  const push = (line) => {
    if (RUNNER_ERROR_COMMAND.test(line.trimStart())) sawError = true
    ring.push(line.length > RAW_LINE_LIMIT ? line.slice(0, RAW_LINE_LIMIT) : line)
    if (ring.length > RING_LIMIT) ring.shift()
  }
  const lineSplitter = () => {
    const decoder = new StringDecoder('utf8')
    let partial = ''
    return {
      feed(chunk) {
        partial += decoder.write(chunk)
        const parts = partial.split('\n')
        partial = parts.pop()
        for (const part of parts) push(part)
        if (partial.length > RAW_LINE_LIMIT * 4) { push(partial); partial = '' }
      },
      end() {
        partial += decoder.end()
        if (partial) push(partial)
        partial = ''
      },
    }
  }
  return new Promise((resolve) => {
    // 標了 `# ci-parallel: <N>` 的步驟由 ci-parallel-lines 跑(標記後的每一行同時跑 N 支);輸出、結束碼與註解照這裡同一條路
    const [command, commandArgs] = hasParallelMarker(script)
      ? [process.execPath, [PARALLEL_RUNNER, scriptPath, ...SHELL_ARGS]]
      : [bash, [...SHELL_ARGS, scriptPath]]
    const child = spawn(command, commandArgs, { stdio: ['inherit', 'pipe', 'pipe'], env })
    const out = lineSplitter()
    const err = lineSplitter()
    child.stdout.on('data', (chunk) => {
      process.stdout.write(chunk)
      stdoutAtLineStart = chunk[chunk.length - 1] === 0x0a
      out.feed(chunk)
    })
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk)
      err.feed(chunk)
    })
    const relays = ['SIGINT', 'SIGTERM'].map((signal) => {
      const relay = () => { try { child.kill(signal) } catch { /* 已結束 */ } }
      process.on(signal, relay)
      return [signal, relay]
    })
    let exitInfo = null
    let drainTimer = null
    let done = false
    const finish = () => {
      if (done) return
      done = true
      if (drainTimer) clearTimeout(drainTimer)
      for (const [signal, relay] of relays) process.off(signal, relay)
      out.end()
      err.end()
      const { code, signal } = exitInfo
      const exitCode = code ?? 128 + (osConstants.signals[signal] ?? 0)
      const annotation = failureAnnotation({ exitCode, lines: ring, title, sawError })
      if (annotation) process.stdout.write(`${stdoutAtLineStart ? '' : '\n'}${annotation}\n`)
      resolve(exitCode)
    }
    child.on('error', (error) => {
      // 起不了 bash(找不到執行檔等):照 shell 慣例 127,原因進註解
      const line = `ci-tail-keep-annotations:起不了 ${bash}:${error.message}`
      process.stderr.write(`${line}\n`)
      push(line)
      exitInfo = { code: 127, signal: null }
      finish()
    })
    child.on('exit', (code, signal) => {
      exitInfo = { code, signal }
      // 管線通常緊接著關;背景行程還握著管線時最多等 DRAIN_MS(檔頭已知邊界 (b))
      drainTimer = setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); finish() }, DRAIN_MS)
    })
    child.on('close', () => { if (exitInfo) finish() })
  })
}

function selftest() {
  const problems = []
  const check = (label, ok, detail = '') => { if (!ok) problems.push(`${label}${detail ? `:${JSON.stringify(String(detail).slice(0, 200))}` : ''}`) }
  // ── 濾器模式 ──
  const log = [
    '[visual-audit] 稽核 a',
    '::error title=visual-audit::chip-展示--default ChipGroup chip 間距 geometry:selectorMissing matched=0',
    ...Array.from({ length: 30 }, (_, i) => `line ${i}`),
    '::error title=visual-audit::accountmenu-展示--open-snapshot pixel-diff 0.62% > 0.5% diffPixels=812',
    'Report: x',
  ]
  // 對照組:真的 tail -12 會吃掉第一行指名(條件真的重現)
  const tail = spawnSync('tail', ['-12'], { input: log.join('\n') + '\n', encoding: 'utf8' })
  check('對照組:tail -12 吃掉第一行指名', tail.status === 0 && !tail.stdout.includes('selectorMissing'), tail.stdout.slice(0, 120))
  const out = keepAnnotationsTail(log, 12)
  check('兩行指名都保住', out.filter((l) => l.startsWith('::error')).length === 2, JSON.stringify(out.slice(0, 3)))
  check('指名行不重複', new Set(out).size === out.length)
  check('其餘行只留最後 12 行', out.filter((l) => !l.startsWith('::')).length === 12 && out.at(-1) === 'Report: x')
  check('沒有指名行時 = tail', JSON.stringify(keepAnnotationsTail(['a', 'b', 'c'], 2)) === JSON.stringify(['b', 'c']))
  check('不是行首的 ::error 不算指名', keepAnnotationsTail(['x ::error title=t::y', 'z'], 1).length === 1)
  check('::warning / ::notice 也保住', keepAnnotationsTail(['::warning::w', '::notice title=n::m', 'a', 'b'], 1).length === 3)
  let threw = false
  try { keepAnnotationsTail([], -1) } catch { threw = true }
  check('N 不合法要丟錯', threw)
  // CLI 兩面:stdin → stdout
  const cli = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '12'], { input: log.join('\n') + '\n', encoding: 'utf8' })
  check('CLI 結束碼 0 且保住指名', cli.status === 0 && cli.stdout.includes('selectorMissing') && cli.stdout.trim().split('\n').length === 14, cli.stderr || cli.stdout.slice(0, 120))

  // ── shell 模式(純函式)──
  const parse = (line) => {
    const match = /^::error title=([^:]*)::(.*)$/.exec(line ?? '')
    return match ? { title: unescapeProperty(match[1]), message: unescapeData(match[2]) } : null
  }
  check('成功不出註解', failureAnnotation({ exitCode: 0, lines: ['x'], title: 't', sawError: false }) === null)
  check('已印過 ::error 不重複', failureAnnotation({ exitCode: 1, lines: ['x'], title: 't', sawError: true }) === null)
  check('runner 認行首空白後的 ::error(TryParseV2 trimStart)', RUNNER_ERROR_COMMAND.test('  ::error::x'.trimStart()) && RUNNER_ERROR_COMMAND.test('::error title=a::b'))
  check('不是 ::error 指令的不算', !RUNNER_ERROR_COMMAND.test('x ::error::y') && !RUNNER_ERROR_COMMAND.test('::errorfoo::y') && !RUNNER_ERROR_COMMAND.test('::warning::y'))
  // 長度:對照組 —— 不自己裁,runner 從頭留 4096 字會切掉最後一行(條件真的重現)
  const long = Array.from({ length: 300 }, (_, i) => `${String(i).padStart(3, '0')} ${'量'.repeat(240)}`)
  const naive = `結束碼 1\n${long.join('\n')}`
  check('對照組:不裁時 runner 截 4096 字切掉最後一行', naive.length > ANNOTATION_MESSAGE_LIMIT && !naive.slice(0, ANNOTATION_MESSAGE_LIMIT).includes(long.at(-1)))
  const longNote = parse(failureAnnotation({ exitCode: 1, lines: long, title: 'j/s', sawError: false }))
  check('裁過後整則 ≤ 4096 位元組(也就 ≤ 4096 字)', longNote && messageBytes(longNote.message) <= ANNOTATION_MESSAGE_LIMIT && longNote.message.length <= ANNOTATION_MESSAGE_LIMIT, messageBytes(longNote?.message ?? ''))
  check('裁過後最後一行還在、是由尾往前挑', longNote && longNote.message.endsWith(long.at(-1)) && longNote.message.includes(long.at(-2)) && !longNote.message.includes(long[0]))
  // 位元組:GitHub 存註解時依 UTF-8 位元組截在 4096(檔頭「長度與則數」;切到半個字時 Node 與 GitHub 一樣補 U+FFFD)。
  // 固定輸入 = 0.1.0-beta.161 第 9 輪 verify-browser-range-latest 的形狀:Playwright 非 TTY 進度列(■ 每字 3 位元組)之後才是錯誤行
  const githubStored = (message) => Buffer.from(message, 'utf8').subarray(0, ANNOTATION_MESSAGE_LIMIT).toString('utf8')
  const bar = (row, size) => `|${'\u25A0'.repeat(row * 8)}${' '.repeat((10 - row) * 8)}| ${String(row * 10).padStart(3)}% of ${size}`
  const lastLine = '  - select-tab-leave-invariant.mjs 用到 ds-source-harness、卻不在 RANGE_LATEST_LANE 也不在 NOT_IN_LANE(新閘要歸類)'
  const progressLog = [
    ...['170.4 MiB', '2.3 MiB', '112 MiB'].flatMap((size) => [`Downloading ${size}`, ...Array.from({ length: 11 }, (_, row) => bar(row, size)), `downloaded ${size}`]),
    '✓ 中文字型 fonts-wqy-zenhei 0.9.45-8 已裝',
    '✗ 範圍內最新依賴 lane 的歸類不全:',
    lastLine,
  ]
  const claimed = (message) => Number(/最後 (\d+) 行/.exec(message)?.[1])
  // 對照組:修前以 UTF-16 字元數裁 —— 字元數在 4096 內、位元組超過,GitHub 截完最後一行不見、標頭行數對不上(第 9 輪的註解就是這樣)
  const byChars = parse(failureAnnotation({ exitCode: 1, lines: progressLog, title: 'j/s', sawError: false, measure: (text) => text.length }))
  check('對照組:以字元數裁時字元 ≤ 4096、位元組 > 4096,GitHub 存下來的看不到最後一行', byChars && byChars.message.length <= ANNOTATION_MESSAGE_LIMIT && messageBytes(byChars.message) > ANNOTATION_MESSAGE_LIMIT && !githubStored(byChars.message).includes(lastLine) && githubStored(byChars.message).split('\n').length - 1 < claimed(byChars.message), byChars && `${byChars.message.length} 字 / ${messageBytes(byChars.message)} 位元組`)
  const byBytes = parse(failureAnnotation({ exitCode: 1, lines: progressLog, title: 'j/s', sawError: false }))
  check('位元組:整則 ≤ 4096 位元組、GitHub 存下來的 = 原文、最後一行在、標頭行數 = 實際行數', byBytes && messageBytes(byBytes.message) <= ANNOTATION_MESSAGE_LIMIT && githubStored(byBytes.message) === byBytes.message && byBytes.message.endsWith(`\n${lastLine}`) && byBytes.message.split('\n').length - 1 === claimed(byBytes.message), byBytes && `${messageBytes(byBytes.message)} 位元組`)
  const manyShort = parse(failureAnnotation({ exitCode: 2, lines: Array.from({ length: 100 }, (_, i) => `l${i}`), title: 'j/s', sawError: false }))
  check(`短行最多 ${TAIL_LINE_LIMIT} 行`, manyShort && manyShort.message.split('\n').length === TAIL_LINE_LIMIT + 1 && manyShort.message.endsWith('l99') && manyShort.message.includes(`\nl${100 - TAIL_LINE_LIMIT}\n`))
  check('單行過長截斷', cleanLine('x'.repeat(5000)).length === LINE_CHAR_LIMIT)
  const escaped = failureAnnotation({ exitCode: 1, lines: ['100% done', 'step 1\rstep 2', '\u001b[31m紅字\u001b[0m', '::add-mask::s3cret', '::notice::n'], title: 'job/a:b,c', sawError: false })
  const escapedNote = parse(escaped)
  check('註解是一行(沒有裸 \\n / \\r)', !/[\r\n]/.test(escaped))
  check('標題跳脫來回一致', escapedNote?.title === 'job/a:b,c', escapedNote?.title)
  check('內文跳脫來回一致、去色碼、\\r 只留最後一段、指令行不放', escapedNote && escapedNote.message.endsWith('\n100% done\nstep 2\n紅字') && !escapedNote.message.includes('s3cret') && !escapedNote.message.includes('::notice'), escapedNote?.message)
  check('沒有輸出也照實說', parse(failureAnnotation({ exitCode: 5, lines: ['', '::endgroup::'], title: 'j/s', sawError: false }))?.message === '結束碼 5;這一步沒有任何輸出')
  check('標題:有 id 用 id', stepTitle({ job: 'verify-browser-x', action: 'gate', script: 'echo a' }) === 'verify-browser-x/gate')
  check('標題:沒有 id 用 __run_N,並寫明後面是步驟第一行(不是失敗的指令)', stepTitle({ job: 'verify-browser-x', action: '__run_7', script: '\n  # 量測\n\nnode scripts/x.mjs --check\n' }) === 'verify-browser-x/__run_7(步驟第一行:node scripts/x.mjs --check)')

  // ── shell 模式(CLI,與 workflow 同一條呼叫形狀:node <本檔> --shell <暫存腳本>)──
  const dir = mkdtempSync(join(tmpdir(), 'ci-tail-keep-annotations-'))
  try {
    const env = { ...process.env, GITHUB_JOB: 'verify-browser-x', GITHUB_ACTION: '__run_7' }
    const run = (name, body, extraEnv = {}) => {
      const file = join(dir, name)
      writeFileSync(file, body)
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--shell', file], { env: { ...env, ...extraEnv }, encoding: 'utf8' })
      const notes = r.stdout.split('\n').filter((line) => line.startsWith('::error'))
      return { ...r, notes, file }
    }
    const fail = run('fail', '# DataTable fast-scroll\nfor ((i=1; i<=60; i++)); do echo "line $i"; done\necho "boom on stderr" >&2\nexit 3\n')
    check('失敗:結束碼原樣回傳', fail.status === 3, fail.status)
    check('失敗:輸出原樣轉出', fail.stdout.includes('line 1\nline 2\n') && fail.stdout.includes('line 60\n') && fail.stderr.includes('boom on stderr'))
    check('失敗:剛好一則註解', fail.notes.length === 1, fail.stdout.slice(-300))
    const failNote = parse(fail.notes[0])
    // stdout / stderr 是兩條管線,同一輪讀到時誰先進來不保證 → 比「集合 + stdout 那幾行的順序」,不比 stderr 插在哪
    const expectedStdout = Array.from({ length: TAIL_LINE_LIMIT - 1 }, (_, i) => `line ${60 - TAIL_LINE_LIMIT + 2 + i}`)
    const noteLines = failNote ? failNote.message.split('\n').slice(1) : []
    check('失敗:註解內容 = 最後幾行(含 stderr)', noteLines.length === TAIL_LINE_LIMIT && noteLines.includes('boom on stderr') && JSON.stringify(noteLines.filter((line) => line.startsWith('line '))) === JSON.stringify(expectedStdout), failNote?.message.slice(0, 200))
    check('失敗:標題 = job/__run_N(步驟第一行:…)', failNote?.title === 'verify-browser-x/__run_7(步驟第一行:for ((i=1; i<=60; i++)); do echo "line $i"; done)', failNote?.title)
    const ok = run('ok', 'echo fine\n')
    check('成功:結束碼 0、沒有註解', ok.status === 0 && ok.notes.length === 0 && ok.stdout === 'fine\n', ok.stdout)
    const named = run('named', 'echo "::error title=gate::already named"\nexit 1\n')
    check('已有 ::error:不重複', named.status === 1 && named.notes.length === 1 && named.notes[0].includes('already named'), named.stdout)
    const indented = run('indented', 'echo "   ::error::indented"\nexit 1\n')
    check('已有行首空白的 ::error:不重複', indented.status === 1 && indented.notes.length === 0, indented.stdout)
    const pipe = run('pipe', 'false | true\necho after-pipe\n')
    check('pipefail 生效:`false | true` 仍失敗、後面不跑、有註解', pipe.status === 1 && !pipe.stdout.includes('after-pipe') && pipe.notes.length === 1, pipe.stdout)
    const control = spawnSync('bash', ['-e', pipe.file], { encoding: 'utf8' })
    check('對照組:不帶 pipefail 的 bash -e 讓 `false | true` 過', control.status === 0 && control.stdout.includes('after-pipe'), control.status)
    const partial = run('partial', "printf 'no newline at end'\nexit 1\n")
    check('半行結尾:註解另起一行', partial.status === 1 && partial.stdout.includes('no newline at end\n::error title='), partial.stdout)
    const killed = run('killed', 'echo before-kill\nkill -TERM $$\n')
    check('被訊號殺掉:回 128+15、有註解', killed.status === 143 && killed.notes.length === 1 && parse(killed.notes[0])?.message.includes('結束碼 143'), `${killed.status} ${killed.stdout}`)
    const withId = run('with-id', 'exit 4\n', { GITHUB_ACTION: 'gate' })
    check('有步驟 id:標題用 id、沒有輸出照實說', withId.status === 4 && parse(withId.notes[0])?.title === 'verify-browser-x/gate' && parse(withId.notes[0])?.message === '結束碼 4;這一步沒有任何輸出', withId.stdout)
    // CLI:同一個形狀(進度列 → stderr 的錯誤行)經 shell 模式,註解整則 ≤ 4096 位元組、結尾是錯誤行
    const progress = run('progress', `cat <<'LOG'\n${progressLog.slice(0, -2).join('\n')}\nLOG\necho '${progressLog.at(-2)}' >&2\necho '${lastLine}' >&2\nexit 1\n`)
    const progressNote = parse(progress.notes[0])
    // stdout / stderr 兩條管線的到達順序不保證(同上)→ 比「錯誤行在註解裡」,不比它是不是最後一行
    check('CLI 進度列:註解 ≤ 4096 位元組、GitHub 存下來的 = 原文、stderr 的錯誤行在註解裡', progress.status === 1 && progress.stdout.includes(bar(10, '112 MiB')) && progressNote && messageBytes(progressNote.message) <= ANNOTATION_MESSAGE_LIMIT && githubStored(progressNote.message) === progressNote.message && progressNote.message.includes(`\n${lastLine}`), progressNote ? messageBytes(progressNote.message) : progress.stdout.slice(-300))
    // ── `# ci-parallel: <N>`(ci-parallel-lines.mjs)──:三支互相等對方開始的指令 —— 依序跑永遠等不到,同時跑才會過(不看時鐘)
    const meet = join(dir, 'meet.mjs')
    writeFileSync(meet, `import { existsSync, writeFileSync } from 'node:fs'
const [me, others, code] = process.argv.slice(2)
writeFileSync(${JSON.stringify(dir)} + '/at-' + me, '')
const until = Date.now() + 20000
while (!others.split(',').every((o) => existsSync(${JSON.stringify(dir)} + '/at-' + o))) { if (Date.now() > until) { console.log(me + ' alone'); process.exit(9) } await new Promise((r) => setTimeout(r, 20)) }
console.log('done ' + me)
process.exit(Number(code ?? 0))
`)
    const line = (me, others, code = 0) => `node "${meet}" ${me} ${others} ${code}`
    const together = run('together', `echo prelude\n# ci-parallel: 3\n# 說明\n${line('a', 'b,c')}\n${line('b', 'a,c')}\n${line('c', 'a,b')}\n`)
    const order = ['prelude', 'done a', 'done b', 'done c'].map((text) => together.stdout.indexOf(text))
    check('並行:三支真的同時在跑、輸出照行序、標記前的行先跑', together.status === 0 && together.notes.length === 0 && order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), together.stdout)
    const oneRed = run('one-red', `# ci-parallel: 2\n${line('d', 'd')}\n${line('e', 'e', 5)}\n${line('f', 'f', 6)}\n${line('g', 'g')}\n`)
    const redNote = parse(oneRed.notes[0])
    check('並行:中間紅了,後面照跑;結束碼 = 第一支失敗的', oneRed.status === 5 && oneRed.stdout.includes('done g'), `${oneRed.status} ${oneRed.stdout}`)
    check('並行:註解點名失敗的兩支,不是最後跑完的那一支', redNote?.message.includes(' e e 5') && redNote.message.includes(' f f 6') && redNote.message.trimEnd().endsWith('done e'), redNote?.message)
    const preludeRed = run('prelude-red', `exit 7\n# ci-parallel: 2\n${line('h', 'h')}\n${line('i', 'i')}\n`)
    check('並行:標記前的行失敗 → 後面不跑、結束碼原樣', preludeRed.status === 7 && !preludeRed.stdout.includes('done'), `${preludeRed.status} ${preludeRed.stdout}`)
    for (const [why, body] of [['串接', 'node a.mjs && node b.mjs\nnode c.mjs\n'], ['管線', 'node a.mjs | tail -1\nnode c.mjs\n'], ['不是 node / npm run', 'cd apps\nnode c.mjs\n'], ['只有一支', 'node a.mjs\n']]) {
      const bad = run('bad', `# ci-parallel: 2\n${body}`)
      check(`並行:寫法不合規則(${why})→ 整步紅、什麼都不跑`, bad.status === 2 && bad.stdout.includes('✗ ci-parallel:') && !bad.stdout.includes('▶'), `${bad.status} ${bad.stdout}`)
    }
    const badCount = run('bad-count', '# ci-parallel: 兩支\nnode a.mjs\nnode b.mjs\n')
    check('並行:N 不是整數 → 紅', badCount.status === 2, badCount.status)
    // ── `# ci-shards: <M>`:第 1/3 格切兩小片 = 1/6 與 4/6,兩片真的同時在跑;沒用到 $SHARD 的行只跑一次
    const says = join(dir, 'says.mjs')
    writeFileSync(says, `const shard = process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? 'none'
console.log('ran ' + shard + ' env ' + (process.env.SHARD ?? 'none'))
process.exit(shard === process.env.RED_SHARD ? 5 : 0)
`)
    const shardScript = `# ci-parallel: 2\n# ci-shards: 2\nnode "${says}" --shard="$SHARD"\nnode "${says}"\n`
    const ranIn = (out) => [...out.matchAll(/^ran (\S+) env (\S+)$/gm)].map((m) => m[1])
    const cell = run('shards', shardScript, { SHARD: '1/3' })
    check('切片:第 1/3 格切兩小片 → 剛好跑 1/6、4/6,沒用到 $SHARD 的行只跑一次', cell.status === 0 && ranIn(cell.stdout).join() === '1/6,4/6,none' && cell.stdout.includes('ran 4/6 env 4/6'), cell.stdout)
    const union = ['0/3', '1/3', '2/3'].flatMap((shard) => ranIn(run('shards', shardScript, { SHARD: shard }).stdout)).filter((one) => one !== 'none').sort()
    check('切片:各格聯集 = 每一小片剛好一次', union.join() === '0/6,1/6,2/6,3/6,4/6,5/6', union.join())
    const redShard = run('shards-red', shardScript, { SHARD: '1/3', RED_SHARD: '4/6' })
    check('切片:只有一小片紅 → 整步紅、註解點得出是哪一小片', redShard.status === 5 && parse(redShard.notes[0])?.message.includes('--shard="4/6"') && !parse(redShard.notes[0]).message.includes('✗ 結束碼 5:node "' + says + '" --shard="1/6"'), `${redShard.status} ${redShard.stdout}`)
    // 依改動那一輪改寫過的行:對照組照樣每一小片各跑一次;正式判定(judge)只在整輪的第 0 小片跑
    const packedScript = rewriteControls(`# ci-parallel: 2\n# ci-shards: 2\nnode scripts/gates/browser/says.mjs --selftest --shard="$SHARD"\nnode "${says}"\n`, { 'scripts/gates/browser/says.mjs': 'judge' }, {})
    const packedRuns = ['0/3', '1/3'].map((shard) => parseParallelScript(packedScript, { shard }).runs)
    check('切片:改寫過的行也切,帶得出片號', packedRuns[0].length === 3 && packedRuns[0][0].shard === '0/6' && packedRuns[1][1].shard === '4/6' && packedRuns[1][1].command.endsWith(' # SHARD=4/6'), JSON.stringify(packedRuns))
    for (const [why, body, shard] of [['沒有 SHARD', shardScript, ''], ['忘了 ci-parallel', shardScript.replace('# ci-parallel: 2\n', ''), '0/3'], ['片號超出', shardScript, '3/3'], ['M 不是整數', shardScript.replace('shards: 2', 'shards: 兩片'), '0/3'], ['沒有一行用到 $SHARD', `# ci-parallel: 2\n# ci-shards: 2\nnode "${says}"\nnode "${says}"\n`, '0/3']]) {
      const bad = run('shards-bad', body, { SHARD: shard })
      check(`切片:寫法不合規則(${why})→ 整步紅、什麼都不跑`, bad.status === 2 && !bad.stdout.includes('ran '), `${bad.status} ${bad.stdout}`)
    }
    const usage = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--shell'], { encoding: 'utf8' })
    check('--shell 沒給檔案:exit 2', usage.status === 2, usage.status)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  if (problems.length) {
    console.error(`✗ ci-tail-keep-annotations selftest:${problems.length} 條失敗`)
    for (const p of problems) console.error(`  - ${p}`)
    process.exit(1)
  }
  console.log('✓ ci-tail-keep-annotations selftest:濾器模式(對照組 tail -12 吃掉指名行)與 shell 模式(對照組 bash -e 放過 false|true、runner 從頭截 4096 字切掉最後一行、以字元數裁時 GitHub 依 4096 位元組截掉最後一行)兩面,純函式 + CLI')
}

if (isDirectRun(import.meta.url)) {
  const arg = process.argv[2]
  if (arg === '--selftest') selftest()
  else if (arg === '--shell') {
    const scriptPath = process.argv[3]
    if (!scriptPath) {
      console.error('ci-tail-keep-annotations:用法 shell: node scripts/gates/static/ci-tail-keep-annotations.mjs --shell {0}(少了腳本路徑)')
      process.exit(2)
    }
    runShell(scriptPath).then((code) => {
      // 等前面轉出的輸出都寫完再結束(macOS 的管線是非同步寫)
      process.stderr.write('', () => process.stdout.write('', () => process.exit(code)))
    })
  } else {
    const n = Number(arg)
    let buffered = ''
    const rest = []
    const keep = Number.isInteger(n) && n >= 0 ? n : (() => { console.error(`ci-tail-keep-annotations:用法 <指令> | node scripts/gates/static/ci-tail-keep-annotations.mjs <N>(拿到 ${String(arg)})`); process.exit(2) })()
    const take = (line) => {
      if (WORKFLOW_COMMAND.test(line)) process.stdout.write(line + '\n')
      else { rest.push(line); if (rest.length > keep) rest.shift() }
    }
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk) => {
      buffered += chunk
      const parts = buffered.split('\n')
      buffered = parts.pop()
      for (const line of parts) take(line)
    })
    process.stdin.on('end', () => {
      if (buffered) take(buffered)
      if (keep > 0 && rest.length) process.stdout.write(rest.join('\n') + '\n')
    })
  }
}
