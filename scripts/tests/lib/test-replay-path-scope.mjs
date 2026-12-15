#!/usr/bin/env node
// scripts/tests/lib/test-replay-path-scope.mjs — 重播 hook 副檔名宣告的判定表 + 真 hook 兩面(BL-152 第 3 步;CI「Focused governance and release SSOT checks」)
//
// governance:check 只對副檔名在宣告裡的 (檔, hook) 啟動子行程。這支證明三件事:
// 1. 解析器(scripts/lib/replay-path-scope.mjs):宣告與下一行的提早結束條件逐字一致才過;少一個副檔名、沒宣告、兩行宣告、
//    縮排、python 沒用常數 —— 每一種都丟錯(build 因此失敗)。突變表直接套在每一支真的出貨 hook 上。
// 2. fork manifest 的 ciReplay[].pathSuffixes = 真 hook 原始碼解析出來的(manifest 是產生物,這裡再對一次)。
// 3. 每支出貨的重播 hook 對宣告外的副檔名真的不出聲:以重播的環境跑一次,exit 0、stdout / stderr 全空。
//    對照組:宣告前就輸出的假 hook,同一支量具要紅(證明量具看得到「提早結束條件之前就有動作」)。
// @gate-contract
//   保證: governance:check 預篩掉的 (檔, hook) 那支 hook 自己本來就不看 —— 每支出貨重播 hook 的副檔名宣告逐字等於它下一行的
//       提早結束條件、fork manifest 照抄同一份,而且 hook 對宣告外的副檔名真的 exit 0、不出聲
//   紅: 任一支出貨 hook 拿掉宣告 / 宣告少一個或多一個副檔名(條件不動)/ 兩行宣告 / 縮排 / python 沒用常數 → 解析器丟錯,本測試指名該檔紅;
//       manifest 的 pathSuffixes 與原始碼不同 → 紅;任一支 hook 對宣告外的副檔名 exit 非 0 或有輸出 → 指名該 hook 紅;
//       量具對照組:宣告前就輸出的假 hook 必須被量具判紅,否則本測試紅
//   紅(續): 出貨檢查器的 replayPathSuffixPattern 與 lib 的 SUFFIX_PATTERN 字串或旗標不同 → 指名該檔紅
//   綠: 現行 16 支出貨重播 hook 全過;對照組拿掉那一行輸出後量具轉綠(量具不是一律紅);純本機子行程、只寫隔離暫存目錄,重複跑結果相同
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SUFFIX_PATTERN,
  bashReplayPathGate,
  parseReplayPathScope,
  pythonReplayPathConstant,
  replayPathInScope,
} from '../../lib/replay-path-scope.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const FORK = join(ROOT, 'packages/design-system/ds-canonical/fork')
const failures = []
let checks = 0
const expect = (condition, label) => {
  checks += 1
  if (!condition) failures.push(label)
}
const throws = (fn) => {
  try {
    fn()
    return null
  } catch (error) {
    return error.message
  }
}

// ── 1a. 判定表(合成原始碼)──────────────────────────────────────────────
const bash = (lines) => ['#!/bin/bash', 'FILE=$(jq -r .x)', ...lines, 'echo body'].join('\n')
const python = (lines) => ['#!/usr/bin/env python3', ...lines, 'def f(p):', '    return p.endswith(REPLAY_PATH_SUFFIXES)'].join('\n')
// 0. 路徑結尾規則只有一條:出貨的檢查器(獨立、不 import repo 腳本)手抄的 replayPathSuffixPattern 必須與 lib 的 SUFFIX_PATTERN 字串、旗標相等
//    (全盤稽核 P8 / S16)。量具兩面:抄錯一個字元的副本要被判不同。
const copiedSuffixPattern = (text) => text.match(/^const replayPathSuffixPattern = \/(.+)\/([a-z]*)$/m)
const suffixPatternDrift = (text, label) => {
  const m = copiedSuffixPattern(text)
  if (!m) return `${label}:找不到 const replayPathSuffixPattern = /…/`
  return m[1] === SUFFIX_PATTERN.source && m[2] === SUFFIX_PATTERN.flags ? null : `${label}:/${m[1]}/${m[2]} ≠ lib /${SUFFIX_PATTERN.source}/${SUFFIX_PATTERN.flags}`
}
for (const rel of ['scripts/governance-check.mjs', 'packages/design-system/ds-canonical/fork/consumer/governance-check.mjs']) {
  const drift = suffixPatternDrift(readFileSync(join(ROOT, rel), 'utf8'), rel)
  expect(drift === null, drift ?? rel)
}
{
  const text = readFileSync(join(ROOT, 'scripts/governance-check.mjs'), 'utf8')
  expect(suffixPatternDrift(text.replace('const replayPathSuffixPattern = /^[A-Za-z0-9_-]*', 'const replayPathSuffixPattern = /^[A-Za-z0-9_]*'), 'mutant') !== null, '量具:副本少一個字元要判不同')
  expect(suffixPatternDrift(text.replace(/^const replayPathSuffixPattern = .*$/m, ''), 'mutant') !== null, '量具:副本不見了要判不同')
}

expect(bashReplayPathGate('FILE', ['.ts', '.tsx']) === 'case "$FILE" in *.ts|*.tsx) ;; *) exit 0 ;; esac', 'bash gate text')
expect(pythonReplayPathConstant(['.ts', '.tsx']) === 'REPLAY_PATH_SUFFIXES = (".ts", ".tsx")', 'python constant text')
expect(pythonReplayPathConstant(['.ts']) === 'REPLAY_PATH_SUFFIXES = (".ts",)', 'python one-element tuple keeps the comma')
const okBash = parseReplayPathScope(bash(['# @replay-path-suffixes: .ts .tsx', 'case "$FILE" in *.ts|*.tsx) ;; *) exit 0 ;; esac']), { file: 'ok.sh', kind: 'bash' })
expect(JSON.stringify(okBash) === JSON.stringify({ suffixes: ['.ts', '.tsx'], variable: 'FILE' }), 'bash happy path')
const okPython = parseReplayPathScope(python(['# @replay-path-suffixes: .ts .tsx', 'REPLAY_PATH_SUFFIXES = (".ts", ".tsx")']), { file: 'ok.py', kind: 'python' })
expect(JSON.stringify(okPython.suffixes) === '[".ts",".tsx"]', 'python happy path')
// 檔名結尾 + 副檔名(BL-506:hook 只看某一個 .json 檔,寫 .json 會把每個 .json 都拉進來)
const okStem = parseReplayPathScope(bash(['# @replay-path-suffixes: .tsx token-registry.json', 'case "$FILE" in *.tsx|*token-registry.json) ;; *) exit 0 ;; esac']), { file: 'stem.sh', kind: 'bash' })
expect(JSON.stringify(okStem.suffixes) === '[".tsx","token-registry.json"]', 'bash happy path:檔名結尾 + 副檔名')
const mustThrow = [
  ['沒有宣告', bash(['case "$FILE" in *.ts) ;; *) exit 0 ;; esac']), 'bash'],
  ['兩行宣告', bash(['# @replay-path-suffixes: .ts', 'case "$FILE" in *.ts) ;; *) exit 0 ;; esac', '# @replay-path-suffixes: .ts', 'case "$FILE" in *.ts) ;; *) exit 0 ;; esac']), 'bash'],
  ['宣告少一個副檔名', bash(['# @replay-path-suffixes: .tsx', 'case "$FILE" in *.ts|*.tsx) ;; *) exit 0 ;; esac']), 'bash'],
  ['宣告多一個副檔名', bash(['# @replay-path-suffixes: .ts .tsx .md', 'case "$FILE" in *.ts|*.tsx) ;; *) exit 0 ;; esac']), 'bash'],
  ['宣告與條件順序不同', bash(['# @replay-path-suffixes: .tsx .ts', 'case "$FILE" in *.ts|*.tsx) ;; *) exit 0 ;; esac']), 'bash'],
  ['條件不在下一行', bash(['# @replay-path-suffixes: .ts', '', 'case "$FILE" in *.ts) ;; *) exit 0 ;; esac']), 'bash'],
  ['條件不是 exit 0', bash(['# @replay-path-suffixes: .ts', 'case "$FILE" in *.ts) ;; *) exit 2 ;; esac']), 'bash'],
  ['宣告縮排(不在頂層)', bash(['  # @replay-path-suffixes: .ts', 'case "$FILE" in *.ts) ;; *) exit 0 ;; esac']), 'bash'],
  ['副檔名不帶點', bash(['# @replay-path-suffixes: tsx', 'case "$FILE" in *tsx) ;; *) exit 0 ;; esac']), 'bash'],
  ['檔名結尾沒有副檔名', bash(['# @replay-path-suffixes: token-registry', 'case "$FILE" in *token-registry) ;; *) exit 0 ;; esac']), 'bash'],
  ['帶資料夾(不是路徑結尾)', bash(['# @replay-path-suffixes: tokens/token-registry.json', 'case "$FILE" in *tokens/token-registry.json) ;; *) exit 0 ;; esac']), 'bash'],
  ['萬用字元', bash(['# @replay-path-suffixes: .*', 'case "$FILE" in *.*) ;; *) exit 0 ;; esac']), 'bash'],
  ['重複', bash(['# @replay-path-suffixes: .ts .ts', 'case "$FILE" in *.ts|*.ts) ;; *) exit 0 ;; esac']), 'bash'],
  ['空宣告', bash(['# @replay-path-suffixes:', 'case "$FILE" in ) ;; *) exit 0 ;; esac']), 'bash'],
  ['python 常數與宣告不同', python(['# @replay-path-suffixes: .ts .tsx', 'REPLAY_PATH_SUFFIXES = (".tsx",)']), 'python'],
  ['python 沒用常數', ['# @replay-path-suffixes: .ts', 'REPLAY_PATH_SUFFIXES = (".ts",)', 'def f(p):', '    return p.endswith((".ts", ".tsx"))'].join('\n'), 'python'],
  ['python 用了兩次', python(['# @replay-path-suffixes: .ts', 'REPLAY_PATH_SUFFIXES = (".ts",)', 'x = y.endswith(REPLAY_PATH_SUFFIXES)']), 'python'],
  ['不認得的種類', bash(['# @replay-path-suffixes: .ts', 'case "$FILE" in *.ts) ;; *) exit 0 ;; esac']), 'node'],
]
for (const [label, source, kind] of mustThrow) {
  expect(throws(() => parseReplayPathScope(source, { file: label, kind })) !== null, `parser must reject:${label}`)
}
expect(replayPathInScope('apps/a/src/A.stories.tsx', ['.stories.tsx']), 'in scope: stories')
expect(!replayPathInScope('apps/a/src/A.tsx', ['.stories.tsx']), 'out of scope: plain tsx vs stories')
expect(!replayPathInScope('apps/a/src/a.ts', ['.tsx']), 'out of scope: ts vs tsx')
expect(replayPathInScope('docs/a.spec.md', ['.md']), 'in scope: spec.md by .md')
expect(replayPathInScope('packages/design-system/src/tokens/token-registry.json', ['token-registry.json']), 'in scope: 檔名結尾')
expect(!replayPathInScope('governance/backlog/items.json', ['.tsx', '.css', 'token-registry.json']), 'out of scope: 別的 .json(BL-506)')

// ── 1b + 2. 每一支真的出貨重播 hook:manifest 一致 + 突變表 ──────────────────
const manifest = JSON.parse(readFileSync(join(FORK, 'manifest.json'), 'utf8'))
const replayHooks = Array.isArray(manifest.ciReplay) ? manifest.ciReplay : []
expect(replayHooks.length > 0, 'fork manifest has ciReplay hooks')
const shipped = new Map()
for (const hook of replayHooks) {
  const kind = hook.interpreter === 'python3' ? 'python' : hook.interpreter === 'bash' ? 'bash' : null
  expect(kind !== null, `${hook.file}: interpreter ${hook.interpreter} is bash or python3`)
  if (!kind) continue
  const source = readFileSync(join(FORK, hook.file), 'utf8')
  const parsed = throws(() => parseReplayPathScope(source, { file: hook.file, kind }))
  expect(parsed === null, `${hook.file}: shipped hook parses (${parsed})`)
  if (parsed !== null) continue
  const { suffixes, variable } = parseReplayPathScope(source, { file: hook.file, kind })
  expect(JSON.stringify(hook.pathSuffixes) === JSON.stringify(suffixes), `${hook.file} ${hook.event}: manifest pathSuffixes = 原始碼宣告`)
  shipped.set(hook.file, { kind, source, suffixes, variable, interpreter: hook.interpreter })
  const lines = source.split('\n')
  const at = lines.findIndex((line) => line.startsWith('# @replay-path-suffixes:'))
  const mutate = (replacement) => [...lines.slice(0, at), ...replacement, ...lines.slice(at + 1)].join('\n')
  // 突變:拿掉宣告 / 宣告少最後一個副檔名(條件不動)/ 宣告多一個副檔名(條件不動)→ 都要丟錯
  expect(throws(() => parseReplayPathScope(mutate([]), { file: hook.file, kind })) !== null, `${hook.file}: 拿掉宣告要紅`)
  if (suffixes.length > 1) {
    expect(
      throws(() => parseReplayPathScope(mutate([`# @replay-path-suffixes: ${suffixes.slice(0, -1).join(' ')}`]), { file: hook.file, kind })) !== null,
      `${hook.file}: 宣告少一個副檔名要紅`,
    )
  }
  expect(
    throws(() => parseReplayPathScope(mutate([`# @replay-path-suffixes: ${[...suffixes, '.replayprobe'].join(' ')}`]), { file: hook.file, kind })) !== null,
    `${hook.file}: 宣告多一個副檔名要紅`,
  )
}

// ── 3. 真 hook 對宣告外的副檔名不出聲(重播環境)+ 量具對照組 ──────────────────
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'replay-path-scope-')))
try {
  const project = join(scratch, 'project')
  const target = join(project, 'apps/demo/src/notes.replayprobe')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, '// @ds-misuse-allow:\nvar(--x-*)\n')
  const git = spawnSync('git', ['init', '-q', project], { encoding: 'utf8' })
  expect(git.status === 0, `probe project git init (${git.stderr})`)
  // function 宣告(不是 const 箭頭函式):harness 的入口審查把 const 初始值整段當成「可能外流」,箭頭函式體內的 options 會被判成不可審查
  function runHook(interpreter, hookPath, event) {
    const materialized = { file_path: target, path: target, content: readFileSync(target, 'utf8'), new_string: readFileSync(target, 'utf8') }
    const payload = JSON.stringify({
      hook_event_name: event,
      event,
      tool_name: 'Write',
      tool: 'write_file',
      operation: 'write',
      tool_input: { ...materialized, edits: [materialized], changed_paths: [target] },
      changed_paths: [target],
    })
    const options = {
      cwd: project,
      input: payload,
      encoding: 'utf8',
      timeout: 30000,
      env: {
        PATH: process.env.PATH,
        HOME: scratch,
        TMPDIR: scratch,
        LC_ALL: 'C',
        CLAUDE_PROJECT_DIR: project,
        GOVERNANCE_PROJECT_DIR: project,
        GOVERNANCE_CORPUS_ROOT: FORK,
        GOVERNANCE_PROVIDER: 'ci-replay',
        GOVERNANCE_SELF_PROVIDER: 'ci-replay',
        GOVERNANCE_READ_ONLY: '1',
        GOVERNANCE_TELEMETRY_OPT_IN: '0',
        GOVERNANCE_STRICT_REPLAY: '1',
        GOVERNANCE_STATIC_REPLAY: '1',
        GOVERNANCE_TRANSCRIPT_TRUST: 'unavailable',
        GOVERNANCE_WRITE_STATE_TRUST: 'unavailable',
      },
    }
    // 直譯器只有這兩種(第 1 段已逐支斷言);寫成兩個字面值,讓 harness 的執行檔白名單看得到
    if (interpreter !== 'python3' && interpreter !== 'bash') throw new Error(`unsupported replay hook interpreter:${interpreter}`)
    const args = ['--', hookPath]
    const result = interpreter === 'python3'
      ? spawnSync('python3', args, options)
      : spawnSync('bash', args, options)
    return result
  }
  const silent = (result) => result.status === 0 && result.signal === null && !result.error && result.stdout === '' && result.stderr === ''
  for (const hook of replayHooks) {
    const record = shipped.get(hook.file)
    if (!record) continue
    expect(!replayPathInScope(target, record.suffixes), `${hook.file}: 探針副檔名在宣告外`)
    const result = runHook(hook.interpreter, join(FORK, hook.file), hook.event)
    expect(silent(result), `${hook.file} ${hook.event}: 宣告外的副檔名要 exit 0 且不出聲(status=${result.status} stdout=${JSON.stringify(result.stdout).slice(0, 120)} stderr=${JSON.stringify(result.stderr).slice(0, 200)})`)
  }
  // 對照組:宣告格式正確、但宣告之前就輸出 → 解析器放行(它只管格式),量具必須抓到
  const noisy = join(scratch, 'noisy.sh')
  writeFileSync(noisy, [
    '#!/bin/bash',
    'FILE=$(jq -r \'.tool_input.file_path // ""\')',
    'echo "acted before the gate" >&2',
    '# @replay-path-suffixes: .tsx',
    'case "$FILE" in *.tsx) ;; *) exit 0 ;; esac',
    'exit 2',
  ].join('\n'))
  expect(throws(() => parseReplayPathScope(readFileSync(noisy, 'utf8'), { file: 'noisy.sh', kind: 'bash' })) === null, '對照組:假 hook 格式正確')
  expect(!silent(runHook('bash', noisy, 'PreToolUse')), '對照組:宣告前就輸出的假 hook,量具要紅')
  const quiet = join(scratch, 'quiet.sh')
  writeFileSync(quiet, readFileSync(noisy, 'utf8').replace('echo "acted before the gate" >&2\n', ''))
  expect(silent(runHook('bash', quiet, 'PreToolUse')), '對照組:拿掉那一行輸出後量具轉綠')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

if (failures.length) {
  console.error(`❌ replay path scope: ${failures.length} / ${checks} failed`)
  for (const failure of failures) console.error(`   - ${failure}`)
  process.exit(1)
}
console.log(`✅ replay path scope: ${checks} checks(${shipped.size} 支出貨重播 hook 的宣告、manifest、突變表與宣告外不出聲;量具對照組兩面)`)
