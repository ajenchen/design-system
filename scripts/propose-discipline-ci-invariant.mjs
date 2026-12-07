#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「2. hook 不是信任邊界:會擋的 hook 裡的確定性檢查,一律要有 CI 那一份。」 sha:f8f952edefa6
 * @implements-reviewed 2026-12-07: 這段這版加了「凍結名單不是終點」一條(凍結名單要寫到期日與讀者,PR 由 gate-reachability-invariant 判、防線健康逐份印長度與到期日並在過期時停在合併前);新的那條不靠本程式執行,本程式宣告的那一層沒變,判定不用改
 * @gate-contract
 *   保證: check_propose_discipline.sh 的 r3(規劃 / 報告 / 交接文件裡請 user 拍板,這次寫進去的內容要有可查證的出處)在 PR CI
 *         有一份:對這個 PR 新增 / 改動的 md(任一層目錄名以 planning / report / handoff 開頭,與 hook 同一個判定),
 *         以「這個 PR 加進去的行」當作這一輪寫入、檔案現況當作文件,合成一份 Stop 輸入讓 hook 本體原樣跑一次 ——
 *         判準一個字都不抄(r3 的字眼 / 出處 / escape 規則只住在 hook)。
 *   紅: 任一份文件 hook 判擋(exit 2)→ 列出檔名與 hook 原文,exit 1;`--selftest` 證明合成輸入真的讓 r3 判到
 *       (沒出處的提案紅、有出處綠、不在那三種目錄不看)—— 合成格式一旦不對,hook 會「看不到就不判」,selftest 先紅。
 *   綠: 這個 PR 沒有碰到這類文件,或碰到的每一份 hook 都放行。
 *   儀器失效(exit 2): --base 不是 commit / git diff 失敗 / hook 結束碼或輸出不合 hook 輸出合約(與消費端重播同一支
 *       interpretProviderHookChildResult 判)。沒帶 --base(workflow_dispatch)印「這一段沒跑」,不讀成通過。
 *
 * 為什麼只有 r3(BL-279;rule-placement.md「觸發層級」補充 2):r1(回覆的中文人話)與 r2(回覆裡的斷言要附出處)判的是
 * AI 當下的回覆文字,回覆不進 commit,CI 沒有可重判的內容;r3 判的是進 commit 的文件內容,所以要有 CI 那一份。
 *
 * 用法:node scripts/propose-discipline-ci-invariant.mjs --base=<PR base commit> | --selftest
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { interpretProviderHookChildResult } from './lib/provider-hook-output-transport.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const HOOK = 'packages/design-system/ds-canonical/hooks/check_propose_discipline.sh'
const REGISTRATIONS = 'packages/design-system/ds-canonical/hooks/registrations.json'
// 與 hook 內 R3_PY 的 DIR_PREFIX(re.match = 從開頭比)同一個判定:檔名以外的任一層目錄以這三個字開頭
const DIR_PREFIX = /^(?:planning|report|handoff)/
const NEUTRAL_REPLY = '完成。'
// r3 擋下時訊息的開頭(hook 的 r3 函式 echo 的第一行);r1 / r2 的訊息不帶它
const R3_MARKER = 'PROPOSE-PRE-VERIFY BLOCKER'
const args = process.argv.slice(2)
const valueOf = (name) => args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)

class InstrumentError extends Error {}
const instrument = (message) => { throw new InstrumentError(message) }

export const isCandidate = (path) => path.endsWith('.md') && path.split('/').slice(0, -1).some((part) => DIR_PREFIX.test(part))

function stopOutputMode(root) {
  const registrations = JSON.parse(readFileSync(join(root, REGISTRATIONS), 'utf8'))
  const rows = []
  const walk = (node) => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') {
      if (node.hook === 'check_propose_discipline.sh' || node.script === 'check_propose_discipline.sh' || node.file === 'check_propose_discipline.sh') rows.push(node)
      Object.values(node).forEach(walk)
    }
  }
  walk(registrations)
  const modes = [...new Set(rows.map((row) => row.outputMode).filter(Boolean))]
  if (modes.length !== 1) instrument(`${REGISTRATIONS} 裡 check_propose_discipline.sh 的 outputMode 讀不到或不只一種:${JSON.stringify(modes)}`)
  return modes[0]
}

/** 合成一份 Stop 輸入:一則 user 本人訊息(回合起點)→ 一次成功的 Edit(new_string = 這次寫入)→ 成功的 tool_result。 */
export function runHookOnDoc({ root, cwd, absolutePath, written, outputMode, workDir }) {
  const transcript = join(workDir, 'transcript.jsonl')
  const toolId = 'toolu_ci_propose_discipline_1'
  const lines = [
    { type: 'user', message: { role: 'user', content: 'CI 重播:這個 PR 寫進規劃 / 報告 / 交接文件的內容' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: toolId, name: 'Edit', input: { file_path: absolutePath, old_string: '', new_string: written } }] } },
    { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolId, content: 'ok' }] } },
  ]
  writeFileSync(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
  // 最後一則回覆給一句中性的短句:回覆空白時 r2 會退回去讀 transcript 的 assistant 紀錄(含這筆 Edit),把文件內容當成回覆判 ——
  // 那是 r2 的範圍(回覆),不是 r3 的。r1 / r2 對這句不該出聲;出聲了 = 合成輸入壞了,判儀器失效(見下方 R3_MARKER)。
  const payload = JSON.stringify({ hook_event_name: 'Stop', transcript_path: transcript, cwd, last_assistant_message: NEUTRAL_REPLY, stop_hook_active: false })
  const result = spawnSync('bash', [join(root, HOOK)], {
    cwd,
    input: payload,
    encoding: 'utf8',
    timeout: 120_000,
    env: {
      PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: process.env.HOME ?? tmpdir(), TMPDIR: workDir,
      LANG: 'C', LC_ALL: 'C', NO_COLOR: '1',
      CLAUDE_PROJECT_DIR: cwd, GOVERNANCE_PROJECT_DIR: cwd, GOVERNANCE_CORPUS_ROOT: root,
      GOVERNANCE_PROVIDER: 'claude', GOVERNANCE_SELF_PROVIDER: 'claude',
      GOVERNANCE_READ_ONLY: '1', GOVERNANCE_TELEMETRY_OPT_IN: '0', GOVERNANCE_STATE_DIR: '', GOVERNANCE_RUNTIME_ROOT: '',
    },
  })
  if (result.error) return { kind: 'integrity', detail: `子行程 ${result.error.code ?? result.error.message}` }
  if (result.status === 70 || `${result.stderr}`.includes('GOVERNANCE_INTEGRITY')) return { kind: 'integrity', detail: (result.stderr || result.stdout || 'exit 70').trim() }
  try {
    const interpreted = interpretProviderHookChildResult({ status: result.status, outputMode, event: 'Stop', stdout: result.stdout, stderr: result.stderr })
    if (interpreted.kind === 'clean') return { kind: 'clean' }
    const detail = interpreted.reason ?? interpreted.message ?? ''
    if (!['policy-block', 'governance-context', 'governance-decision'].includes(interpreted.kind)) return { kind: 'integrity', detail: `未知結果 ${interpreted.kind}` }
    if (!detail.includes(R3_MARKER)) return { kind: 'integrity', detail: `r3 以外的規則對合成的中性回覆出聲(合成輸入壞了):${detail}` }
    return { kind: 'violation', detail }
  } catch (error) {
    return { kind: 'integrity', detail: error.message }
  }
}

/** PR 加進去的行(git diff -U0 的 + 行);新檔 = 整份。 */
function addedText(root, base, path) {
  const diff = spawnSync('git', ['diff', '-U0', '--no-color', base, 'HEAD', '--', path], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (diff.status !== 0) instrument(`git diff ${path} 失敗:${diff.stderr}`)
  return diff.stdout.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++')).map((line) => line.slice(1)).join('\n')
}

function check(root, base) {
  const verified = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { cwd: root, encoding: 'utf8' })
  if (verified.status !== 0) instrument(`--base 的 ${base} 不是這個 repo 裡的 commit(CI 簽出要 fetch-depth: 0)—— 讀不到 PR 改了什麼,不讀成「沒有文件」`)
  const baseSha = verified.stdout.trim()
  const names = spawnSync('git', ['diff', '--name-only', '--diff-filter=AM', '-z', baseSha, 'HEAD'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (names.status !== 0) instrument(`git diff --name-only 失敗:${names.stderr}`)
  const docs = names.stdout.split('\0').filter((path) => path && isCandidate(path)).sort()
  const outputMode = stopOutputMode(root)
  const flagged = []
  const integrity = []
  for (const path of docs) {
    const written = addedText(root, baseSha, path)
    if (!written.trim()) continue
    const workDir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'propose-discipline-ci-'))
    try {
      const verdict = runHookOnDoc({ root, cwd: root, absolutePath: join(root, path), written, outputMode, workDir })
      if (verdict.kind === 'violation') flagged.push({ path, detail: verdict.detail })
      if (verdict.kind === 'integrity') integrity.push({ path, detail: verdict.detail })
    } finally {
      rmSync(workDir, { recursive: true, force: true })
    }
  }
  return { docs, flagged, integrity }
}

function selftest() {
  const failures = []
  const expect = (ok, label) => { console.log(`  ${ok ? '✓' : '✗'} ${label}`); if (!ok) failures.push(label) }
  const outputMode = stopOutputMode(ROOT)
  const sandbox = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'propose-discipline-ci-selftest-'))
  try {
    const run = (relative, body, written = body) => {
      const absolutePath = join(sandbox, relative)
      mkdirSync(dirname(absolutePath), { recursive: true })
      writeFileSync(absolutePath, body)
      const workDir = mkdtempSync(join(sandbox, 'work-'))
      return runHookOnDoc({ root: ROOT, cwd: sandbox, absolutePath, written, outputMode, workDir })
    }
    const proposal = '# 發版前的取捨\n\n兩個做法各有代價,請拍板:A 先上線再補文件,B 文件齊了才上線。\n'
    const red = run('governance/planning/2026-12-07-selftest.md', proposal)
    expect(red.kind === 'violation' && /PROPOSE-PRE-VERIFY/.test(red.detail), 'S1 規劃文件寫進「請拍板」而沒有出處 → hook 判擋(合成的 Stop 輸入真的讓 r3 判到)')
    const cited = `${proposal}出處:\`packages/design-system/src/components/Button/button.spec.md:12\`\n`
    expect(run('governance/planning/2026-12-07-cited.md', cited).kind === 'clean', 'S2 同一段提案附了可查證的出處 → 放行')
    expect(isCandidate('governance/planning/a.md') && isCandidate('tmp/x/reports/b.md') && isCandidate('notes/handoff-2026/c.md'), 'S3 目錄判定與 hook 同:任一層以 planning / report / handoff 開頭')
    expect(!isCandidate('governance/memory/a.md') && !isCandidate('planning.md') && !isCandidate('governance/planning/a.json'), 'S4 不在那三種目錄、或不是 md → 不看')
    const oldOnly = run('governance/planning/2026-12-07-old.md', `${proposal}(本次只補一行說明)\n`, '(本次只補一行說明)')
    expect(oldOnly.kind === 'clean', 'S5 這次寫入沒有提案字眼(提案是文件原有的)→ 放行(與 hook 只判這一輪寫入同)')
  } finally {
    rmSync(sandbox, { recursive: true, force: true })
  }
  if (failures.length) { console.log(`SELFTEST FAIL:${failures.length} 題`); process.exit(1) }
  console.log('SELFTEST PASS')
}

function main() {
  if (args.includes('--selftest')) return selftest()
  const base = valueOf('--base')
  if (!base) { console.log('propose-discipline CI:沒帶 --base,這一段沒跑(r3 這次沒有被重判)'); return }
  const { docs, flagged, integrity } = check(ROOT, base)
  console.log(`propose-discipline CI(r3):相對 ${base.slice(0, 12)} 新增 / 改動的規劃 / 報告 / 交接 md ${docs.length} 份`)
  if (integrity.length) {
    for (const row of integrity) console.error(`  ✗ 儀器失效 ${row.path}:${row.detail.split('\n')[0].slice(0, 300)}`)
    console.error(`INSTRUMENT-FAIL:${integrity.length} 份文件的 hook 結果不合輸出合約`)
    process.exit(2)
  }
  for (const row of flagged) console.log(`  ✗ ${row.path}\n      ${row.detail.split('\n').slice(0, 6).join('\n      ')}`)
  if (flagged.length) { console.log(`FAIL:${flagged.length} 份文件寫進請 user 拍板的字眼卻沒有可查證的出處`); process.exit(1) }
  console.log('PASS')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main() } catch (error) {
    if (error instanceof InstrumentError) { console.error(`INSTRUMENT-FAIL:${error.message}`); process.exit(2) }
    console.error(error)
    process.exit(2)
  }
}
