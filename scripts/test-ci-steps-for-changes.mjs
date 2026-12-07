#!/usr/bin/env node
/**
 * scripts/ci-steps-for-changes.mjs 的兩面對照(BL-237,2026-12-05)。
 *
 * 錨:add-reciprocal-pointers.mjs 用 globSync('packages/design-system/src/**\/*.spec.md') 找 spec,ci.yml「Focus and drag invariants (static)」
 * 跑 npm run test:reciprocal-pointers;但這支工具的路徑字面遇到 `*` 就比不到,改任何 *.spec.md 都不列那一行 ——
 * 0.1.0-beta.160 bl183 第一輪本機照清單跑、漏掉,推上去才紅(7b09107f1 修)。
 *
 * @gate-contract
 *   保證: ci-steps-for-changes 把腳本裡的 glob 樣式字面當成那支腳本掃的範圍 —— 改到符合樣式的檔,呼叫它的 CI 指令行一定列出來,
 *         而且理由寫明是哪個樣式;樣式外的檔不因那個樣式被列
 *   紅: 改一份 *.spec.md 卻沒列出 npm run test:reciprocal-pointers → 紅;只拿路徑字面(拿掉 glob 那一段,即修前的量法)判同一格會判成
 *       「沒掃到」,本測試斷言這個對照組成立;樣式判讀表任一格判錯(`*` 跨資料夾、`**` 不跨、`{a,b}` / `[ab]` 不認、點檔漏掉、
 *       寫壞的樣式不退回前綴)→ 紅;真腳本 add-reciprocal-pointers.mjs 的樣式沒被收進 footprint → 紅
 *   綠: spec 改動列出那一行、理由含該樣式;只改元件 .tsx 或 ds-canonical 的規則檔(樣式外)不列那一行;純讀 repo、不寫檔,本機約 1 秒
 *
 * (四)--run 執行器(BL-283,2026-12-06)。錨:0.1.0-beta.160 本機用 `( set -e …) && echo OK` 照清單跑,backlog-reconcile 失敗卻報 OK,
 * 推上去 CI run 47537436424 紅一輪 —— bash 在 && / || 左邊那一段裡 set -e 不生效。
 *   保證: 每一步各自一個 `bash -eo pipefail` 行程;中間一行失敗、最後一行成功 → FAIL;管線中段失敗 → FAIL;結尾摘要的 fails 數 = FAIL 步數、
 *         exit code 1;含只在 CI 的行的步驟 → SKIP(不跑、不算 OK、摘要逐步列出);照 CI 的 working-directory、job / 步驟 env 字面值、CI=true;
 *         `${{ … }}` 的 env 不帶;matrix 那一段照 localCommand 拿掉
 *   紅: 上面任一格判錯 → 紅;對照組:同一段指令用 `( set -e …) && echo OK` 跑會印 OK(證明「中間失敗、最後成功」這格真的會騙人,
 *       執行器判 FAIL 不是因為那段指令本來就會讓任何寫法都紅)
 *   綠: 在暫存資料夾寫腳本與日誌,跑完刪掉;本機約 1 秒
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// 一般 import:這支是 harness 測試套件成員,harness 來源清單禁止 createRequire(harness-source-inventory.mjs forbiddenOriginName)
import yaml from 'yaml'
import { argProblems, ciSteps, commandLines, footprint, footprintHit, globLiteralRegExp, plan, PREP, runnerUnits, runSummary, runUnits } from './ci-steps-for-changes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let passed = 0
const check = (label, fn) => {
  try {
    fn()
    passed += 1
  } catch (error) {
    console.error(`✗ ${label}`)
    throw error
  }
}

const SPEC_GLOB = 'packages/design-system/src/**/*.spec.md'
const SPEC = 'packages/design-system/src/patterns/action-bar/action-bar.spec.md'
const COMMAND = 'npm run test:reciprocal-pointers'

// (一) 樣式判讀表:glob 慣例(`*` / `?` 不跨資料夾、`**` 跨、`{a,b}`、`[ab]`、點檔也算),比到資料夾 = 底下全部
const TABLE = [
  [SPEC_GLOB, SPEC, true],
  [SPEC_GLOB, 'packages/design-system/src/a.spec.md', true],
  [SPEC_GLOB, 'packages/design-system/src/patterns/action-bar/action-bar.tsx', false],
  [SPEC_GLOB, 'packages/design-system/srcx/a.spec.md', false],
  ['packages/design-system/src/{components,patterns}/*/*.spec.md', 'packages/design-system/src/components/Button/button.spec.md', true],
  ['packages/design-system/src/{components,patterns}/*/*.spec.md', 'packages/design-system/src/tokens/uiSize/uiSize.spec.md', false],
  ['packages/design-system/src/components/*/x.tsx', 'packages/design-system/src/components/Button/sub/x.tsx', false],
  ['packages/**/*.{tsx,ts}', 'packages/x/.hidden/a.ts', true],
  ['packages/design-system/ds-canonical/hooks/check_*.sh', 'packages/design-system/ds-canonical/hooks/check_story_invariants.sh', true],
  ['packages/design-system/ds-canonical/hooks/check_*.sh', 'packages/design-system/ds-canonical/hooks/lib/check_x.sh', false],
  ['packages/x/[ab].ts', 'packages/x/a.ts', true],
  ['packages/x/[ab].ts', 'packages/x/c.ts', false],
  ['packages/*', 'packages/design-system/src/index.ts', true],
  ['packages/<pkg>/src/**', 'packages/design-system/src/index.ts', false],
  // 寫壞的樣式(大括號沒收尾)退回萬用字元前的固定前綴:寧可多列
  ['packages/x/{a,b', 'packages/x/zzz', true],
  ['packages/x/{a,b', 'packages/y/zzz', false],
]
for (const [glob, file, want] of TABLE) {
  check(`樣式 ${glob} 對 ${file} → ${want}`, () => assert.equal(globLiteralRegExp(glob).test(file), want))
}

// (二) 真腳本:add-reciprocal-pointers.mjs 的 globSync 字面被收進 footprint
const fp = footprint(new Set(['scripts/add-reciprocal-pointers.mjs']))
check('add-reciprocal-pointers.mjs 的 glob 字面收進 footprint', () => assert.ok(fp.globs.some(({ glob }) => glob === SPEC_GLOB), JSON.stringify(fp.globs.map(({ glob }) => glob))))
check('footprint 命中 spec 的理由指名樣式', () => assert.equal(footprintHit(SPEC, fp), `原始碼寫到的樣式 ${SPEC_GLOB}`))
// 對照組:修前的量法(只有路徑字面)—— 同一格判成沒掃到。這一格要是變成命中,就是有人把 spec 路徑寫進腳本,對照組不再代表修前
check('對照組:只拿路徑字面 → spec 判成沒掃到(修前的破口)', () => assert.equal(footprintHit(SPEC, { ...fp, globs: [] }), null))

// (三) 真 ci.yml:spec 改動 → 列出 test:reciprocal-pointers;樣式外的檔 → 不列
const steps = ciSteps(yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')))
check('ci.yml 真的有 test:reciprocal-pointers 那一行(量具拿得到資料)', () => assert.ok(steps.some((s) => s.commands.includes(COMMAND))))
const listing = (file) => plan([file], steps).picked.filter((s) => s.commands.includes(COMMAND))
check(`改 ${SPEC} → 列出 ${COMMAND}`, () => {
  const hit = listing(SPEC)
  assert.equal(hit.length, 1)
  assert.ok(hit[0].reasons.includes(`原始碼寫到的樣式 ${SPEC_GLOB}`), JSON.stringify(hit[0].reasons))
})
for (const file of ['packages/design-system/src/components/Button/button.tsx', 'packages/design-system/ds-canonical/rules/work-process.md']) {
  check(`改 ${file}(樣式外)→ 不列 ${COMMAND}`, () => assert.deepEqual(listing(file), []))
}

// (三之一)固定版本中文字型(BL-276)是準備、不是檢查:真 ci.yml 裡找得到它(量具拿得到資料),沒有任何一步的檢查指令留著它、
// 「Chromium + 字型」那種只有準備的步驟整步不列;每個瀏覽器 job 的前置都帶它。對照組:PREP 拿掉字型那一條 → 字型行回到檢查指令裡
const FONT_LINE = 'node scripts/ci-install-cjk-font.mjs'
check('真 ci.yml 有固定版本中文字型那一行(量具拿得到資料)', () => assert.ok(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8').split('\n').filter((l) => l.trim() === FONT_LINE).length > 0))
check('字型那一行不進任何一步的檢查指令、只進前置', () => {
  assert.deepEqual(steps.filter((s) => s.commands.includes(FONT_LINE)).map((s) => s.step), [])
  assert.ok(steps.filter((s) => s.prep.includes('npx --no-install playwright install chromium')).every((s) => s.prep.includes(FONT_LINE)))
})
check('對照組:PREP 少了字型那一條 → 字型行回到檢查指令裡', () => {
  const saved = PREP.pop()
  try {
    const bad = ciSteps(yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')))
    assert.ok(bad.some((s) => s.commands.includes(FONT_LINE)))
  } finally {
    PREP.push(saved)
  }
})

// (三之二)行尾 `\` 接續的幾行是同一個指令(--run 要跑整個指令,不是碎片)
check('commandLines:接續行併成一個指令、去空行與註解', () => assert.deepEqual(
  commandLines('node scripts/a.mjs \\\n  --x=1 \\\n  --y\n\n# 註解\necho done\n'),
  ['node scripts/a.mjs \\\n--x=1 \\\n--y', 'echo done'],
))
const ciDoc = yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
const fragments = (split) => Object.values(ciDoc.jobs).flatMap((job) => (job.steps ?? []).flatMap((s) => split(s.run))).filter((l) => /^--[\w-]/.test(l))
check('對照組:真 ci.yml 照實體行切會切出以 -- 開頭的接續碎片(這一格不成立,下一格就證明不了什麼)', () => {
  assert.ok(fragments((run) => (typeof run === 'string' ? run.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : [])).length > 0)
})
check('真 ci.yml 照 commandLines 切:沒有任何指令以 -- 開頭(接續行都併回它的指令)', () => assert.deepEqual(fragments(commandLines), []))

// (四)--run 執行器:每步獨立 bash -eo pipefail,逐步 OK / FAIL / SKIP,結尾失敗數
const MIDDLE_FAILS = ['false', 'true']
const step = (name, commands, extra = {}) => ({ job: 'probe', jobName: 'Probe job', step: name, commands, env: null, jobEnv: null, workingDirectory: null, prep: [], ...extra })
const picked = [
  step('中間失敗、最後成功', MIDDLE_FAILS),
  step('管線中段失敗', ['false | cat']),
  step('全過', ['true', 'echo 量測完成']),
  step('只在 CI 的行', ['echo 摘要 >> "$GITHUB_STEP_SUMMARY"']),
  step('照 CI 的目錄與 env', ['test "$(basename "$PWD")" = template', 'test "$GOVERNANCE_BROWSER_REQUIRED" = 1', 'test "$DT_GAP" = 130', 'test "$CI" = true', 'test -z "${SHARD:-}"'], {
    workingDirectory: 'apps/template', jobEnv: { GOVERNANCE_BROWSER_REQUIRED: '1' }, env: { DT_GAP: 130, SHARD: '${{ matrix.shard }}' },
  }),
  step('matrix 那一段拿掉', ['test "$(printf "%s" x --shard="$SHARD")" = x']),
]
const units = runnerUnits(picked)
check('runnerUnits:只在 CI 的行 → skip 有理由;其餘 skip = null', () => {
  assert.deepEqual(units.map((u) => Boolean(u.skip)), [false, false, false, true, false, false])
  assert.match(units[3].skip, /GITHUB_STEP_SUMMARY/)
})
check('runnerUnits:env = CI=true + job / 步驟 env 的字面值(`${{ … }}` 不帶)', () => {
  assert.deepEqual(units[4].env, { CI: 'true', GOVERNANCE_BROWSER_REQUIRED: '1', DT_GAP: '130' })
  assert.equal(units[4].cwd, 'apps/template')
})
check('runnerUnits:matrix 那一段照 localCommand 拿掉', () => {
  const u = runnerUnits([step('分片', ['node scripts/layout-body-edges-invariant.mjs --shard="$SHARD"'])])[0]
  assert.equal(u.script, 'node scripts/layout-body-edges-invariant.mjs\n')
})
const logDir = mkdtempSync(join(tmpdir(), 'ci-steps-run-test-'))
try {
  // 對照組:同一段指令用舊寫法跑會報 OK —— 這一格要是不成立,下面「中間失敗 → FAIL」就證明不了執行器有用
  check('對照組:`( set -e; false; true ) && echo OK` 會印 OK(舊寫法的破口真的存在)', () => {
    const legacy = join(logDir, 'legacy.sh')
    writeFileSync(legacy, `( set -e; ${MIDDLE_FAILS.join('; ')} ) && echo OK || echo FAIL\n`)
    // 靜態的 '--' 在腳本路徑之前(harness-source-inventory 的 POSIX 分隔規則)
    const r = spawnSync('bash', ['--', legacy], { encoding: 'utf8' })
    assert.equal(r.stdout.trim(), 'OK')
  })
  const printed = []
  const results = runUnits(units, { logDir, root: ROOT, print: (line) => printed.push(line) })
  const status = Object.fromEntries(results.map((r) => [r.step, r.status]))
  check('中間失敗、最後成功 → FAIL(舊寫法報 OK 的那一格)', () => assert.equal(status['中間失敗、最後成功'], 'FAIL'))
  check('管線中段失敗 → FAIL(pipefail)', () => assert.equal(status['管線中段失敗'], 'FAIL'))
  check('全過 → OK,日誌有該步的輸出', () => {
    assert.equal(status['全過'], 'OK')
    assert.match(readFileSync(results[2].logPath, 'utf8'), /量測完成/)
  })
  check('只在 CI 的行 → SKIP(沒跑、不算 OK)', () => assert.equal(status['只在 CI 的行'], 'SKIP'))
  check('照 CI 的 working-directory 與 env', () => assert.equal(status['照 CI 的目錄與 env'], 'OK', readFileSync(results[4].logPath, 'utf8')))
  check('matrix 那一段拿掉後實跑(--shard="$SHARD" 不帶進本機)', () => assert.equal(status['matrix 那一段拿掉'], 'OK', readFileSync(results[5].logPath, 'utf8')))
  check('每一步印 OK / FAIL / SKIP 與日誌路徑', () => {
    assert.equal(printed.filter((l) => /^(OK {2}|FAIL|SKIP) \[\d+\/6\]/.test(l)).length, 6)
    assert.ok(printed.some((l) => l.startsWith('FAIL [1/6]') && l.includes(results[0].logPath)), printed.join('\n'))
  })
  check('結尾摘要:fails = FAIL 步數、exit code 1、SKIP 逐步列出', () => {
    const { lines, exitCode } = runSummary(results)
    assert.match(lines[0], /^DONE fails=2 ok=3 skipped=1/)
    assert.equal(exitCode, 1)
    assert.ok(lines.some((l) => l.startsWith('  SKIP [4]')))
  })
  check('全部 OK / SKIP → exit code 0', () => assert.equal(runSummary(results.filter((r) => r.status !== 'FAIL')).exitCode, 0))
} finally {
  rmSync(logDir, { recursive: true, force: true })
}
// 參數:--run 與 --json 不並用;--job / --log-dir 只跟 --run;舊參數照舊
for (const [list, bad] of [
  [['--files=a', '--run', '--job=verify-static'], false],
  [['--run', '--log-dir=/tmp/x'], false],
  [['--run', '--json'], true],
  [['--job=verify-static'], true],
  [['--log-dir=/tmp/x'], true],
  [['--run', '--run'], true],
  [['--job', 'verify-static', '--run'], true],
]) check(`參數 ${list.join(' ')} → ${bad ? '報錯' : '可用'}`, () => assert.equal(argProblems(list) !== null, bad, String(argProblems(list))))

console.log(`✓ ci-steps-for-changes:${passed} 格全過(樣式判讀 ${TABLE.length} 格、真腳本 footprint 與修前對照、真 ci.yml spec / 樣式外兩面、--run 執行器含舊寫法對照組)`)
