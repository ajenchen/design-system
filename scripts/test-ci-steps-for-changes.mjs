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
 *
 * (五)夜間才跑的 harness 測試依改動進 PR(BL-291,2026-12-08)。錨:0.1.0-beta.161 夜間讀回 run 47644066896 紅 6 支(non-meta 5 + core
 * test-governance-build-graph),觸發都是 160 的改動,ci.yml 沒有一步呼叫它們。
 *   保證: 候選 = inventory 逐支執行的 suite 成員 + direct + core lane 裡 nightlyOnlyPairs 點名的 meta-test,減掉 ci.yml(npm 別名展開後)已點名的;
 *         整包執行的 suite、需要建置的 lane 不算;改到的檔落在候選的 import 閉包(不只測試檔本身)→ 挑中並寫明是哪個檔;
 *         ci-steps-for-changes 對 run-nightly-harness-for-changes 那一行改到任何檔都列
 *   紅: 上面任一格判錯 → 紅;真 repo:161 讀回的 5 支 non-meta + build-graph 必須都是候選,改它們 import 閉包裡的模組(不是測試檔本身)必須挑中;
 *       對照組:只認「測試檔本身」的挑法對同一組改動挑不到(證明是閉包在起作用);
 *       子行程環境(0.1.0-beta.162 PR #190 eefd50dc 只 sanitize、隔離 HOME 後丟了 Playwright 快取):預設組法必須走夜間執行器那一份
 *       (外層明寫可疑 PLAYWRIGHT_BROWSERS_PATH → 同步擋下;只 sanitize 的組法會默默拿掉、擋不到),job 宣告 GOVERNANCE_BROWSER_REQUIRED=1
 *       卻解析不到快取 → 丟錯;夾具兩面對照(帶快取 / 只 sanitize)在 infra/governance/test/harness-runner.test.mjs;
 *       成員收尾(runNightlyHarnessMember):合成成員留背景孫行程 + 唯讀殘留在隔離 HOME → 孫行程收掉、HOME 刪掉;對照組不補權限的刪法 → 記 FAIL 不崩潰
 *   綠: 純讀 repo、不跑任何 harness 測試(只跑一支合成成員);本機約 1–2 秒
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// 一般 import:這支是 harness 測試套件成員,harness 來源清單禁止 createRequire(harness-source-inventory.mjs forbiddenOriginName)
import yaml from 'yaml'
import { argProblems, CHANGE_DRIVEN, ciSteps, commandLines, footprint, footprintHit, globLiteralRegExp, plan, PREP, runnerUnits, runSummary, runUnits } from './ci-steps-for-changes.mjs'
import { shardCountFromWorkflow } from './lib/ci-shard-count.mjs'
import { COVERAGE_BASELINE, expandedCiCommandText, INVENTORY, NIGHTLY_ONLY, nightlyHarnessCandidates, prepareNightlyHarnessEnvironment, runNightlyHarnessMember, selectNightlyHarness } from './run-nightly-harness-for-changes.mjs'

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

// (五)BL-291:夜間才跑的 harness 測試依改動進 PR
{
  const inventory = {
    suites: [
      { id: 'members-suite', memberTimeoutMs: 1000, execution: { kind: 'members' }, members: ['scripts/test-a.mjs', 'infra/governance/test/b.test.mjs', 'scripts/test-in-pr.mjs', 'scripts/test-via-alias.mjs'] },
      { id: 'aggregate-suite', memberTimeoutMs: 1000, execution: { kind: 'aggregate', command: ['bash', 'run-all.sh'] }, members: ['hooks/test_x.sh'] },
    ],
    direct: ['scripts/test-direct.mjs'],
    pairedMeta: { lanes: [
      { id: 'core', memberTimeoutMs: 2000, memberTimeoutOverrides: [], members: ['scripts/test-night-gate.mjs', 'scripts/test-pr-gate.mjs'] },
      { id: 'browser-1', memberTimeoutMs: 2000, memberTimeoutOverrides: [], members: ['scripts/test-browser-gate.mjs'] },
    ] },
  }
  const doc = { jobs: { j: { steps: [{ run: 'node scripts/test-in-pr.mjs\nnpm run --silent alias:x' }] } } }
  const text = expandedCiCommandText(doc, { 'alias:x': 'node scripts/test-via-alias.mjs' })
  const got = nightlyHarnessCandidates({ inventory, nightlyOnlyPairs: ['night-gate', 'browser-gate'], ciCommandText: text }).map((c) => `${c.path}@${c.part}`)
  check('候選:逐支 suite 成員 + direct + core lane 的 nightlyOnly;整包 suite / 建置 lane / PR 已點名(含 npm 別名)不算', () => assert.deepEqual(got, [
    'infra/governance/test/b.test.mjs@members-suite', 'scripts/test-a.mjs@members-suite', 'scripts/test-direct.mjs@direct', 'scripts/test-night-gate.mjs@gate-meta core',
  ]))
  check('排除清單:名單裡的拿掉;名單外的新成員預設是候選', () => {
    const withNew = { ...inventory, suites: [{ ...inventory.suites[0], members: [...inventory.suites[0].members, 'scripts/test-brand-new.mjs'] }, inventory.suites[1]] }
    const paths = nightlyHarnessCandidates({ inventory: withNew, nightlyOnlyPairs: ['night-gate'], ciCommandText: text, exclusions: [{ path: 'scripts/test-a.mjs', reason: 'x' }] }).map((c) => c.path)
    assert.ok(!paths.includes('scripts/test-a.mjs'), '名單裡的沒拿掉')
    assert.ok(paths.includes('scripts/test-brand-new.mjs'), '名單外的新成員沒成為候選')
  })
  const closures = { 'scripts/test-a.mjs': ['scripts/test-a.mjs', 'scripts/lib/a.mjs'], 'scripts/test-direct.mjs': ['scripts/test-direct.mjs'] }
  const cands = [{ path: 'scripts/test-a.mjs' }, { path: 'scripts/test-direct.mjs' }]
  const picked = selectNightlyHarness(['scripts/lib/a.mjs', 'README.md'], cands, { closureOf: (p) => closures[p] })
  check('挑選:改到閉包裡的模組 → 挑中、理由寫是哪個檔;閉包外 → 不挑', () => assert.deepEqual(picked.map((p) => [p.path, p.hits]), [['scripts/test-a.mjs', ['scripts/lib/a.mjs']]]))
  // 真 repo:161 讀回的 6 支
  const realInventory = JSON.parse(readFileSync(join(ROOT, INVENTORY), 'utf8'))
  const realPairs = JSON.parse(readFileSync(join(ROOT, COVERAGE_BASELINE), 'utf8')).redSurface.nightlyOnlyPairs
  const realText = expandedCiCommandText(ciDoc, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts)
  const realCands = nightlyHarnessCandidates({ inventory: realInventory, nightlyOnlyPairs: realPairs, ciCommandText: realText })
  const READBACK = {
    'scripts/test-future-provider-fork-surface.mjs': null,
    'scripts/test-sync-version-safety.mjs': null,
    'infra/governance/test/harness-runner.test.mjs': 'infra/governance/lib/harness-runner.mjs',
    'infra/governance/test/provider-runtime-conformance.test.mjs': null,
    'scripts/test-governance-build-graph.mjs': null,
  }
  const beforeExclusion = nightlyHarnessCandidates({ inventory: realInventory, nightlyOnlyPairs: realPairs, ciCommandText: realText, exclusions: [] })
  const nightlyOnly = new Map(NIGHTLY_ONLY.map((e) => [e.path, e.reason]))
  check('真 repo:候選拿得到資料(> 20 支),161 讀回的 5 支各自是候選、或在排除清單且附理由', () => {
    assert.ok(realCands.length > 20, `候選只有 ${realCands.length} 支`)
    for (const path of Object.keys(READBACK)) assert.ok(realCands.some((c) => c.path === path) || nightlyOnly.get(path), `${path} 既不是候選也不在排除清單`)
  })
  check('真 repo:排除清單每一支都附理由、而且確實是夜間才跑的成員(沒有過期項)', () => {
    for (const { path, reason } of NIGHTLY_ONLY) {
      assert.ok(typeof reason === 'string' && reason.length > 8, `${path} 沒有理由`)
      assert.ok(beforeExclusion.some((c) => c.path === path), `${path} 已不是夜間才跑的成員(過期,拿掉)`)
    }
  })
  check('真 repo:名字在 ci-workflow-scope「fast deterministic scope」禁列的成員一定在排除清單(禁列讀那支測試的原文,不抄)', () => {
    const scope = readFileSync(join(ROOT, 'infra/governance/test/ci-workflow-scope.test.mjs'), 'utf8')
    const m = /assert\.doesNotMatch\(withoutAllowedVisualAudit, \/(.+)\/\)/.exec(scope)
    assert.ok(m, '讀不到 ci-workflow-scope.test.mjs 的禁列(量具失效)')
    const banned = new RegExp(m[1].replace(/\\\//g, '/'))
    const hits = beforeExclusion.filter((c) => banned.test(c.path)).map((c) => c.path)
    assert.ok(hits.length > 0, '禁列一支都沒命中 —— 量具拿不到資料')
    for (const path of hits) assert.ok(nightlyOnly.has(path), `${path} 名字在禁列卻不在排除清單`)
  })
  check('真 repo:harness-registry.test 已在 PR(ci.yml 點名)→ 不是候選', () => assert.ok(!realCands.some((c) => c.path === 'infra/governance/test/harness-registry.test.mjs')))
  for (const path of Object.keys(READBACK).filter((p) => !nightlyOnly.has(p))) {
    const own = [...footprint(new Set([path])).closure].filter((f) => f !== path).sort()
    const module = READBACK[path] ?? own[0]
    check(`真 repo:改 ${path} 閉包裡的 ${module} → 挑中;只認測試檔本身的對照組挑不到`, () => {
      assert.ok(module && own.includes(module), `${path} 的閉包沒有 ${module}`)
      assert.ok(selectNightlyHarness([module], realCands).some((p) => p.path === path), '閉包挑法沒挑中')
      assert.equal(selectNightlyHarness([module], realCands, { closureOf: (p) => [p] }).some((p) => p.path === path), false, '對照組(只認測試檔本身)竟然挑中')
    })
  }
  check('真 ci.yml:剛好一步跑 run-nightly-harness-for-changes,改到任何檔都列出它', () => {
    const real = plan(['README.md'], steps).picked.filter((s) => s.commands.some((c) => CHANGE_DRIVEN.some((re) => re.test(c))))
    assert.equal(real.length, 1, '真 ci.yml 應該剛好一步跑它')
    assert.equal(real[0].job, 'verify-nightly-harness-for-changes')
  })
  // 合成步驟兩面:改到任何檔都列、沒改到不列
  const fakeSteps = ciSteps({ jobs: { j: { steps: [{ name: 's', run: 'node scripts/run-nightly-harness-for-changes.mjs --shard="$SHARD"' }] } } })
  check('ci-steps-for-changes:run-nightly-harness-for-changes 那一行改到任何檔都列、理由寫 BL-291', () => {
    const picked = plan(['README.md'], fakeSteps).picked
    assert.equal(picked.length, 1)
    assert.ok(picked[0].reasons.some((r) => r.includes('BL-291')))
  })
  check('ci-steps-for-changes:沒有改到的檔 → 那一行不列', () => assert.equal(plan([], fakeSteps).picked.length, 0))
  // 子行程環境(PR #190 eefd50dc):預設 = 夜間執行器同一份(harness-runner.mjs prepareIsolatedHarnessEnvironment)
  const settle = (promise) => promise.then((value) => ({ value }), (error) => ({ error }))
  const poisoned = await settle(prepareNightlyHarnessEnvironment({ environment: { PATH: process.env.PATH, PLAYWRIGHT_BROWSERS_PATH: join(tmpdir(), 'poison-browser-cache-absent') } }))
  check('子行程環境預設走夜間執行器那一份:外層明寫可疑 PLAYWRIGHT_BROWSERS_PATH → 同步擋下(只 sanitize 的組法會默默拿掉)', () => assert.match(String(poisoned.error?.message), /Playwright runtime blocked/))
  const noRuntime = { playwrightRuntime: null, childEnvironment: () => ({}) }
  const withRuntime = { playwrightRuntime: { environmentValue: '0' }, childEnvironment: () => ({}) }
  const required = await settle(prepareNightlyHarnessEnvironment({ environment: { GOVERNANCE_BROWSER_REQUIRED: '1' }, prepare: () => noRuntime }))
  const optional = await settle(prepareNightlyHarnessEnvironment({ environment: {}, prepare: () => noRuntime }))
  const satisfied = await settle(prepareNightlyHarnessEnvironment({ environment: { GOVERNANCE_BROWSER_REQUIRED: '1' }, prepare: () => withRuntime }))
  check('job 宣告 GOVERNANCE_BROWSER_REQUIRED=1 卻解析不到 lock 對得上的瀏覽器快取 → 丟錯指名;沒宣告照常;解析得到照常', () => {
    assert.match(String(required.error?.message), /GOVERNANCE_BROWSER_REQUIRED=1/)
    assert.equal(optional.value, noRuntime)
    assert.equal(satisfied.value, withRuntime)
  })
  // 收尾照夜間執行器(ciharness 本機實跑:逾時被砍的成員留下 closed hook 工具目錄、背景孫行程還在寫隔離 HOME → 舊寫法 rmSync 丟錯、runner 崩潰)
  if (process.platform !== 'win32') {
    const { removeTreeRepairingOwnerPermissions } = await import('../infra/governance/lib/common.mjs')
    const probeDir = mkdtempSync(join(tmpdir(), 'nightly-member-cleanup-'))
    const pidFile = join(probeDir, 'grandchild.pid')
    const probe = join(probeDir, 'member-probe.mjs')
    writeFileSync(probe, [
      "import { spawn } from 'node:child_process'",
      "import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'",
      "import { join } from 'node:path'",
      "const locked = join(process.env.HOME, 'tmp', 'closed-tools-residue')",
      "mkdirSync(join(locked, 'nested'), { recursive: true })",
      "writeFileSync(join(locked, 'nested', 'residue.txt'), 'x')",
      "chmodSync(join(locked, 'nested'), 0o500)",
      'chmodSync(locked, 0o500)',
      "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })",
      `writeFileSync(${JSON.stringify(pidFile)}, String(child.pid))`,
      'child.unref()',
    ].join('\n'))
    const homes = []
    const harnessEnv = (home) => { homes.push(home); return { PATH: process.env.PATH, HOME: home } }
    const member = { path: probe, timeoutMs: 60_000, suiteMember: false }
    let fixed
    let plain
    let grandchildAlive = null
    try {
      fixed = runNightlyHarnessMember(member, { harnessEnv, removeHome: removeTreeRepairingOwnerPermissions })
      const grandchild = Number(readFileSync(pidFile, 'utf8'))
      await new Promise((done) => setTimeout(done, 200))
      try { process.kill(grandchild, 0); grandchildAlive = true; process.kill(grandchild, 'SIGKILL') } catch { grandchildAlive = false }
      // 對照組:舊寫法的刪法(不補權限)→ 清不掉,但 runner 記成這一支 FAIL、不崩潰
      plain = runNightlyHarnessMember(member, { harnessEnv, removeHome: (home) => { rmSync(home, { recursive: true, force: true }); return { removed: true } } })
    } finally {
      for (const home of homes) removeTreeRepairingOwnerPermissions(home)
      rmSync(probeDir, { recursive: true, force: true })
    }
    check('成員收尾照夜間執行器:乾淨結束後背景孫行程也收掉、唯讀殘留的隔離 HOME 補權限刪掉 → OK', () => {
      assert.equal(fixed.status, 'OK', fixed.output)
      assert.equal(grandchildAlive, false, '背景孫行程在成員結束後還活著(沒有整組收掉)')
      assert.equal(existsSync(homes[0]), false, '隔離 HOME 沒刪掉')
    })
    check('對照組:不補權限的刪法清不掉唯讀殘留 → 這一支記 FAIL 並寫「隔離 HOME 清不掉」,runner 不崩潰', () => {
      assert.equal(plain.status, 'FAIL')
      assert.match(plain.cleanupError ?? '', /隔離 HOME 清不掉/)
    })
  }
}

// (六)BL-291:夜間 meta-test 的分片分母由 ci.yml matrix 推導(scripts/lib/ci-shard-count.mjs)
{
  const wf = (shards, line = 'node scripts/g.mjs --selftest --shard="$SHARD"') => ({ jobs: { a: { strategy: { matrix: { shard: shards } }, steps: [{ run: `# node scripts/g.mjs --shard="$SHARD" 註解不算\n${line}` }] } } })
  check('分片數 = 跑那支閘的 job 的 matrix.shard 格數;改成 7 格就跟著變(不寫死)', () => {
    assert.equal(shardCountFromWorkflow(wf(['0/6', '1/6', '2/6', '3/6', '4/6', '5/6']), 'scripts/g.mjs'), 6)
    assert.equal(shardCountFromWorkflow(wf(Array.from({ length: 7 }, (_, k) => `${k}/7`)), 'scripts/g.mjs'), 7)
    assert.equal(shardCountFromWorkflow(wf(['0/2', '1/2'], 'node scripts/g.mjs --shard=${{ matrix.shard }}'), 'scripts/g.mjs'), 2)
  })
  check('找不到帶 --shard 的那一行 / 只在註解 / 兩個 job 切法不同 → 丟錯(不退回寫死的數字)', () => {
    assert.throws(() => shardCountFromWorkflow(wf(['0/2', '1/2'], 'node scripts/g.mjs --selftest'), 'scripts/g.mjs'), /沒有任何一步/)
    assert.throws(() => shardCountFromWorkflow(wf(['0/2', '1/2'], 'node scripts/other.mjs --shard="$SHARD"'), 'scripts/g.mjs'), /沒有任何一步/)
    const two = wf(['0/2', '1/2']); two.jobs.b = { strategy: { matrix: { shard: ['0/3', '1/3', '2/3'] } }, steps: [{ run: 'node scripts/g.mjs --shard="$SHARD"' }] }
    assert.throws(() => shardCountFromWorkflow(two, 'scripts/g.mjs'), /切法不同/)
  })
  check('真 ci.yml:四支夜間只跑第 0 片的 meta-test 讀得到分母(3 / 5 / 6 / 5)', () => {
    assert.deepEqual(['calendar-month-invariant', 'data-table-panel-reset-clear-invariant', 'escape-and-focus-contract-invariant', 'overlay-nested-dismiss-invariant']
      .map((g) => shardCountFromWorkflow(ciDoc, `scripts/${g}.mjs`)), [3, 5, 6, 5])
  })
}

console.log(`✓ ci-steps-for-changes:${passed} 格全過(樣式判讀 ${TABLE.length} 格、真腳本 footprint 與修前對照、真 ci.yml spec / 樣式外兩面、--run 執行器含舊寫法對照組、夜間 harness 依改動挑選、分片分母推導)`)
