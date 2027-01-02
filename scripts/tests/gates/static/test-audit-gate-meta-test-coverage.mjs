#!/usr/bin/env node
// audit-gate-meta-test-coverage.mjs 的對照組(2026-11-18,knowledge-prune D10-03)。
//
// 那支稽核的第二層要量「每組配對的紅面在哪個執行面跑」(redSurface = pr / nightly / none),並把 nightly 名單棘輪住。
// 一個只在真實 repo 上跑過、印出 130 / 70 / 0 的量具,證明不了它分得出 pr 與 nightly —— 所以這裡造合成 repo,
// 從同一支 CLI(`--root <合成 repo>`)跑起來,連「值是誰算的」(讀 workflow、desired/github.json、harness registry /
// lane 宣告)一起測(M32 參數邊界、M37 呼叫端要真的消費那支純函式):
//   · 合成配對只出現在 harness lane → nightly;同一支加進必過 workflow 的 run → pr(兩面)
//   · `--selftest` 以單一指令歸屬、註解不算、非必過的 PR workflow 不算、經 npm run 遞移算
//   · baseline 名單多一筆 / 少一筆 / 缺欄位 / 數字對不上、無人跑(none)各自紅,而且指名;--write-baseline 只刪不加
//   · 量不出執行面(必過 check 指向不存在的 workflow)= INSTRUMENT-FAIL,不是綠
//   · 包了瀏覽器閘的 meta-test 只在排程跑 → 紅,baseline 名單放行不了
//   · 沒裝 Chromium 的 job 跑到包了瀏覽器閘的 meta-test → 紅並指名(直接、經 npm script);裝了、或那支閘不開瀏覽器 → 綠
// 最後在真實 repo 跑一次:三類加總 = 配對數、首行格式不變(harness-registry.test 依賴它)、--check 綠。
// 2026-11-20 起由 ci.yml verify-static 直呼(knowledge-prune WP-21),原本只在夜間 harness 跑 —— 這支棘輪要守的病
// (對照組只在排程跑)原本就發生在它自己身上。
//
// @gate-contract
//   保證: audit-gate-meta-test-coverage.mjs 分得出每組配對的紅面在哪個執行面跑 —— 純函式表(--selftest 以單一指令歸屬、只認 step 的 run、
//         觸發事件三種寫法、pr 優先於 nightly);mkdtemp 合成 repo 裡:配對只在 harness lane → nightly、加進必過 workflow → pr、
//         閘自己的 --selftest 與經 npm run 遞移 → pr、非必過的 PR workflow / 註解 / `a && b --selftest` 不算;
//         沒有測試檔的閘(分道直接列它):PR 只跑過現況 → 仍是 nightly,帶 --selftest 或經共用跑法點名 → pr;新閘有 --selftest 自動配對、沒有 → 紅;
//         baseline 名單過期、新增 nightly、無人跑(none)、名單長度不符或未排序都紅,--write-baseline 拒收新 nightly 且不動 baseline;
//         必過 check 指向不存在的 workflow → exit 2;沒裝 Chromium 的 job 跑到包了瀏覽器閘的 meta-test → 紅並指名;最後在真實 repo:三類加總 = 配對數、none = 0、baseline 上限 = nightly 數、--check 綠
//   紅: 任一斷言不成立 → node:assert 丟例外,exit 非 0
//   綠: 都照預期時 exit 0 並逐格印出 ✓;合成 repo 在 finally 刪掉,不寫入受驗的工作樹,不讀時間,重複跑結果相同

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { browserMetaTestsInBrowserlessJobs, classifyRedSurfaces, RED_SURFACES } from '../../../gates/static/audit-gate-meta-test-coverage.mjs'
import { resolveWorkflowInvocationSurface, selftestScriptInvocations, workflowJobRunTexts, workflowRunText, workflowTriggers } from '../../../lib/workflow-invocation-surface.mjs'
import { workflowTriggers as textTriggers } from '../../../lib/script-placement.mjs'

const ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../../..'))
const AUDIT = 'scripts/gates/static/audit-gate-meta-test-coverage.mjs'
let cases = 0
const ok = (label) => { cases += 1; console.log(`  ✓ ${label}`) }

// ── 1. 純函式:--selftest 歸屬、run 文字、觸發事件、分類優先序 ──
const sel = (text) => [...selftestScriptInvocations(text)].sort()
assert.deepEqual(sel('node scripts/a-invariant.mjs && node scripts/b-invariant.mjs --with-selftest'), ['b-invariant.mjs'])
assert.deepEqual(sel('node scripts/a-invariant.mjs --with-selftest-only'), [])
assert.deepEqual(sel('node scripts/a-invariant.mjs --with-selftest=false'), [])
assert.deepEqual(sel('node scripts/a-invariant.mjs --selftest'), ['a-invariant.mjs'])
assert.deepEqual(sel('node scripts/a-invariant.mjs && node scripts/b-invariant.mjs --selftest'), ['b-invariant.mjs'],
  '`a && b --selftest` 不得把 b 的對照組記到 a 頭上(test:agent-panel-invariants 的形狀)')
assert.deepEqual(sel('node scripts/a-invariant.mjs; node scripts/b-invariant.mjs --selftest'), ['b-invariant.mjs'])
assert.deepEqual(sel('node scripts/a-invariant.mjs --rows=8 --selftest'), ['a-invariant.mjs'])
assert.deepEqual(sel('node scripts/a-invariant.mjs \\\n  --selftest'), ['a-invariant.mjs'], '`\\` 續行要接回同一條指令')
assert.deepEqual(sel('node scripts/a-invariant.mjs --selftest-force-ink'), [], '長旗標 --selftest-xxx 不是 --selftest')
assert.deepEqual(sel('node scripts/a-invariant.mjs\n--selftest'), [], '不同行就是不同指令')
ok('--selftest 以單一指令歸屬(&& / ; / 換行切開、續行接回、長旗標不算)')

const workflow = (run, on = 'pull_request:\n  push:') => `name: w\non:\n  ${on}\njobs:\n  j:\n    steps:\n      - name: 跑 scripts/test-name-only.mjs\n        env:\n          X: scripts/test-env-only.mjs\n        run: ${run}\n`
assert.equal(workflowRunText(workflow('node scripts/x.mjs')).includes('test-name-only'), false, 'step name 提到的檔名不算有人跑')
assert.equal(workflowRunText(workflow('node scripts/x.mjs')).includes('test-env-only'), false, 'env 提到的檔名不算有人跑')
assert.deepEqual(sel(workflowRunText(workflow('>-\n          node scripts/a-invariant.mjs\n          --selftest'))), ['a-invariant.mjs'], '`run: >-` 折行要還原成同一條指令')
assert.deepEqual(sel(workflowRunText(workflow('|\n          # node scripts/a-invariant.mjs --selftest\n          node scripts/b-invariant.mjs # --selftest'))), [], '整行註解與行尾註解都不算')
assert.deepEqual(workflowJobRunTexts('on: push\njobs:\n  a:\n    steps:\n      - run: npm run x\n      - uses: y\n  b:\n    uses: z\n'), { a: 'npm run x', b: '' }, '逐 job 分開;沒有 run 的 job 是空字串')
// 「有沒有人跑」(gate-reachability-invariant)走同一段文字:把執行那一行搬到步驟名稱、環境變數或註解,就是沒人跑
const steps = (...lines) => `on: pull_request\njobs:\n  j:\n    steps:\n${lines.map((line) => `      ${line}\n`).join('')}`
const reached = (source) => [...resolveWorkflowInvocationSurface({ workflows: { 'w.yml': source }, packageScripts: { 'test:foo': 'node scripts/gates/static/foo-invariant.mjs' } }).scripts]
for (const [why, source, want] of [
  ['run 跑它', steps('- run: npm run test:foo'), ['foo-invariant.mjs']],
  ['只在步驟名稱', steps('- name: npm run test:foo', '  run: echo hi'), []],
  ['只在步驟的環境變數', steps('- run: echo hi', '  env:', '    NOTE: npm run test:foo'), []],
  ['只在註解', steps('# npm run test:foo', '- run: echo hi'), []],
  ['只在別的 action 的輸入', steps('- uses: a/b@1', '  with:', '    version: npm run test:foo'), []],
  ['changesets/action 拿 version 去跑', steps('- uses: changesets/action@1', '  with:', '    version: env -u X npm run test:foo'), ['foo-invariant.mjs']],
  ['changesets/action 的標題', steps('- uses: changesets/action@1', '  with:', '    title: npm run test:foo'), []],
  ['整份預設的 shell 包著它跑', `defaults:\n  run:\n    shell: node scripts/wrap.mjs --shell {0}\n${steps('- run: echo hi')}`, ['wrap.mjs']],
]) assert.deepEqual(reached(source), want, `有沒有人跑:${why}`)
assert.throws(() => reached('on: push\njobs: [\n'), 'YAML 讀不懂要丟例外,不當成沒人跑')
assert.deepEqual(workflowTriggers('on: pull_request\njobs: {}\n'), ['pull_request'])
assert.deepEqual(workflowTriggers('on: [push, schedule]\njobs: {}\n'), ['push', 'schedule'])
assert.deepEqual(workflowTriggers(workflow('x', 'schedule:\n    - cron: "0 3 * * *"')), ['schedule'])
assert.throws(() => workflowTriggers('jobs: {}\n'), /沒有 on:/)
// script-placement 有一份不靠 YAML 解析器的讀法(沒裝套件時也要能判),讀不懂時回空清單、不丟錯。
// 兩份對每一支真的 workflow 必須讀出同一組觸發,否則那一份默默少讀一種不會有人知道。
for (const file of readdirSync(join(ROOT, '.github/workflows')).filter((name) => /\.ya?ml$/.test(name))) {
  const source = readFileSync(join(ROOT, '.github/workflows', file), 'utf8')
  assert.deepEqual(textTriggers(source).sort(), workflowTriggers(source).sort(), `${file}:兩份觸發讀法不一致`)
}
ok('workflow 只認 step 的 run(name / env 不算、折行還原、註解剔除);觸發事件三種寫法都讀得到,沒寫 = 例外')

const surface = (scripts = [], selftests = [], metaRuns = []) => ({ scripts: new Set(scripts), selftests: new Set(selftests), metaRuns: new Set(metaRuns) })
const table = classifyRedSurfaces([
  { file: 'test-a.mjs', stem: 'a' }, { file: 'test-b.mjs', stem: 'b' }, { file: 'test-c.mjs', stem: 'c' }, { file: 'test-d.mjs', stem: 'd' },
  // 沒有測試檔的閘:配對的檔名就是閘的檔名。e 在 PR 只跑過現況;f 經共用跑法點名;g 帶 --selftest 跑
  { file: 'e.mjs', stem: 'e' }, { file: 'f.mjs', stem: 'f' }, { file: 'g.mjs', stem: 'g' },
], {
  pr: surface(['test-a.mjs', 'e.mjs', 'f.mjs', 'g.mjs'], ['b.mjs', 'g.mjs'], ['f.mjs']),
  nightly: surface(['test-a.mjs', 'test-b.mjs', 'test-c.mjs'], [], ['e.mjs', 'f.mjs', 'g.mjs']),
})
assert.deepEqual(table.map((r) => [r.stem, r.redSurface, r.via]), [
  ['a', 'pr', 'meta-test'], ['b', 'pr', 'selftest'], ['c', 'nightly', 'meta-test'], ['d', 'none', null],
  ['e', 'nightly', 'meta-test'], ['f', 'pr', 'meta-test'], ['g', 'pr', 'selftest'],
])
assert.deepEqual(RED_SURFACES, ['pr', 'nightly', 'none'])
ok('分類:pr 優先於 nightly;meta-test 與 --selftest 都算紅面;兩面都沒有 = none;PR 只跑過閘的現況不算對照組在 PR 跑過')

// 沒裝 Chromium 的 job:直接跑、經 npm script(遞移)跑都要指名;裝了瀏覽器、或那支閘不開瀏覽器(只匯入標記字串)→ 放行
{
  const files = {
    'scripts/tests/gates/static/test-ghost.mjs': "runGateSelftestMeta('scripts/gates/static/ghost.mjs')\nrunGateSelftestMeta('scripts/gates/browser/ghost.mjs')\n",
    'scripts/tests/gates/static/test-plain.mjs': "runGateSelftestMeta('scripts/gates/static/ghost.mjs')\n",
    'scripts/gates/static/ghost.mjs': "import { INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'\n",
    'scripts/gates/browser/ghost.mjs': 'const browser = await launchBrowserOrSkip()\n',
  }
  const packageScripts = { 'test:outer': 'npm run test:inner', 'test:inner': 'node scripts/tests/gates/static/test-ghost.mjs' }
  const gaps = (text) => browserMetaTestsInBrowserlessJobs({ job: text }, { packageScripts, readScript: (rel) => files[rel] ?? '' })
  const named = [{ job: 'job', meta: 'scripts/tests/gates/static/test-ghost.mjs', gate: 'scripts/gates/browser/ghost.mjs' }]
  assert.deepEqual(gaps('node scripts/tests/gates/static/test-ghost.mjs'), named, '直接跑要指名')
  assert.deepEqual(gaps('npm run test:outer'), named, '經 npm script 遞移跑要指名')
  assert.deepEqual(gaps('npx playwright install chromium\nnode scripts/tests/gates/static/test-ghost.mjs'), [], '這個 job 裝了瀏覽器')
  assert.deepEqual(gaps('node scripts/tests/gates/static/test-plain.mjs'), [], '那支閘不開瀏覽器')
  // 沒有測試檔的閘由共用跑法點名:同一套判法
  const command = 'node scripts/lib/gate-selftest-meta.mjs'
  assert.deepEqual(gaps(`${command} scripts/gates/browser/ghost.mjs`), [{ job: 'job', meta: 'scripts/lib/gate-selftest-meta.mjs', gate: 'scripts/gates/browser/ghost.mjs' }], '共用跑法點名瀏覽器閘要指名')
  assert.deepEqual(gaps(`npx playwright install chromium\n${command} scripts/gates/browser/ghost.mjs`), [], '這個 job 裝了瀏覽器')
  assert.deepEqual(gaps(`${command} scripts/gates/static/ghost.mjs`), [], '共用跑法點名的閘不開瀏覽器')
  ok('沒裝 Chromium 的 job:直接或經 npm script 跑到包了瀏覽器閘的 meta-test → 指名;裝了瀏覽器、純靜態閘 → 放行')
}

// ── 2. CLI × 合成 repo ──
const scratch = mkdtempSync(join(tmpdir(), 'gate-red-surface-'))
let fixtureIndex = 0
function makeRepo({
  ci = 'node scripts/gates/static/audit-gate-meta-test-coverage.mjs --check',
  extraWorkflows = {},
  nightlyOn = 'schedule:\n    - cron: "0 3 * * *"\n  workflow_dispatch:',
  packageScripts = {},
  stems = ['alpha-invariant', 'beta-invariant'],
  laneMembers = stems.map((stem) => `scripts/test-${stem}.mjs`),
  registryCommands = [['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', 'core']],
  requiredWorkflow = '.github/workflows/ci.yml',
  files = {},
  baseline,
} = {}) {
  fixtureIndex += 1
  const root = join(scratch, `repo-${fixtureIndex}`)
  const write = (path, body) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`)
  }
  for (const stem of stems) {
    write(`scripts/${stem}.mjs`, `// 合成閘 ${stem}\n`)
    write(`scripts/test-${stem}.mjs`, `// 合成 meta-test ${stem}\n`)
  }
  write('.github/workflows/ci.yml', workflow(`|\n          ${ci.split('\n').join('\n          ')}`))
  write('.github/workflows/nightly.yml', `name: nightly\non:\n  ${nightlyOn}\njobs:\n  h:\n    steps:\n      - run: npm run --silent test:governance-harnesses\n`)
  for (const [name, body] of Object.entries(extraWorkflows)) write(`.github/workflows/${name}`, body)
  write('package.json', { name: 'fixture', private: true, scripts: { 'test:governance-harnesses': 'node infra/governance/bin/run-harnesses.mjs', ...packageScripts } })
  write('infra/governance/desired/github.json', { profiles: { 'design-system-authority': { requiredChecks: [
    { context: 'Verify', integration: 'githubActions', requiredEvents: ['pull_request'], workflow: requiredWorkflow },
  ] } } })
  write('infra/governance/providers/harness-registry.json', {
    runner: { command: ['node', 'infra/governance/bin/run-harnesses.mjs'] },
    entries: [{ id: 'fake-green-ratchet', commands: registryCommands }],
  })
  write('infra/governance/providers/harness-source-inventory.json', { pairedMeta: { runner: 'scripts/tools/run-gate-meta-tests.mjs', lanes: [
    { id: 'core', membership: 'remainder', members: laneMembers },
  ] } })
  if (baseline !== undefined) write('scripts/data/audit-gate-meta-test-coverage.baseline.json', baseline)
  for (const [path, body] of Object.entries(files)) write(path, body)
  return root
}
const baselineOf = (pairs) => ({ _note: 'fixture', redSurface: { nightlyOnly: pairs.length, nightlyOnlyPairs: pairs } })
function audit(root, ...args) {
  const result = spawnSync(process.execPath, ['--', AUDIT, '--root', root, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
  return { status: result.status, out: `${result.stdout}\n${result.stderr}`, stdout: result.stdout }
}
function surfaces(root) {
  const result = audit(root, '--json')
  assert.equal(result.status, 0, result.out)
  return Object.fromEntries(JSON.parse(result.stdout).pairs.map((record) => [record.stem, `${record.redSurface}/${record.via}`]))
}

try {
  // 2a. 綠面:配對只在 harness lane → nightly;初始化 baseline 後 --check 綠
  {
    const root = makeRepo()
    assert.deepEqual(surfaces(root), { 'alpha-invariant': 'nightly/meta-test', 'beta-invariant': 'nightly/meta-test' })
    const missing = audit(root, '--check')
    assert.equal(missing.status, 1, `baseline 沒有 redSurface 必須紅:${missing.out}`)
    assert.match(missing.out, /缺 redSurface/)
    const init = audit(root, '--write-baseline')
    assert.equal(init.status, 0, init.out)
    const written = JSON.parse(readFileSync(join(root, 'scripts/data/audit-gate-meta-test-coverage.baseline.json'), 'utf8'))
    assert.deepEqual(written.redSurface.nightlyOnlyPairs, ['alpha-invariant', 'beta-invariant'])
    assert.equal(written.redSurface.nightlyOnly, 2)
    const green = audit(root, '--check')
    assert.equal(green.status, 0, green.out)
    assert.match(green.out, /checker gate:\s*2\s*\/\s*有 meta-test:\s*2\s*\/\s*缺:\s*0/)
    assert.match(green.out, /pr 0.*nightly 2.*none 0/)
    ok('合成配對只出現在 harness lane → nightly;缺 redSurface 紅,初始化後綠')
  }

  // 2b. 紅面 → pr:同一支加進必過 workflow 的 run;baseline 名單過期 → 紅並指名;--write-baseline 降上限後綠
  {
    const root = makeRepo({ ci: 'node scripts/test-alpha-invariant.mjs', baseline: baselineOf(['alpha-invariant', 'beta-invariant']) })
    assert.deepEqual(surfaces(root), { 'alpha-invariant': 'pr/meta-test', 'beta-invariant': 'nightly/meta-test' })
    const stale = audit(root, '--check')
    assert.equal(stale.status, 1, `已不是 nightly 的名單項目必須紅(否則之後從 ci 拿掉也照樣綠):${stale.out}`)
    assert.match(stale.out, /上限過期[\s\S]*- alpha-invariant/)
    const lower = audit(root, '--write-baseline')
    assert.equal(lower.status, 0, lower.out)
    assert.match(lower.out, /2 → 1/)
    assert.equal(audit(root, '--check').status, 0)
    ok('配對 meta-test 加進必過 workflow → pr;baseline 過期指名紅,--write-baseline 2 → 1 後綠')
  }

  // 2c. 閘自己的 --selftest 在必過 workflow 跑 → pr(selftest);經 npm run 遞移也算
  {
    const direct = makeRepo({ ci: 'node scripts/beta-invariant.mjs\nnode scripts/beta-invariant.mjs --selftest' })
    assert.equal(surfaces(direct)['beta-invariant'], 'pr/selftest')
    const viaNpm = makeRepo({ ci: 'npm run --silent test:beta', packageScripts: { 'test:beta': 'node scripts/test-beta-invariant.mjs' } })
    assert.equal(surfaces(viaNpm)['beta-invariant'], 'pr/meta-test')
    ok('閘自己的 --selftest 在必過 workflow → pr;經 npm run → package.json script 遞移 → pr')
  }

  // 2d. 看起來像、其實不算:&& 後面別支的 --selftest、註解、非必過的 PR workflow
  {
    const chained = makeRepo({ ci: 'node scripts/beta-invariant.mjs && node scripts/alpha-invariant.mjs --selftest' })
    assert.deepEqual(surfaces(chained), { 'alpha-invariant': 'pr/selftest', 'beta-invariant': 'nightly/meta-test' },
      'beta 在 PR 只跑現況,它的對照組不在 PR')
    const commented = makeRepo({ ci: '# node scripts/test-beta-invariant.mjs\necho skip' })
    assert.equal(surfaces(commented)['beta-invariant'], 'nightly/meta-test', '只在 workflow 註解出現不算')
    const notRequired = makeRepo({ extraWorkflows: { 'deep.yml': workflow('node scripts/beta-invariant.mjs --selftest', 'pull_request:') } })
    assert.equal(surfaces(notRequired)['beta-invariant'], 'nightly/meta-test', '有 pull_request 觸發、但不是 required check 的 workflow 不算 pr')
    ok('`a && b --selftest` 不算 a、註解不算、非必過 PR workflow(focus-deep-gates 的形狀)不算 → 仍是 nightly')
  }

  // 2e. 新配對只在排程跑 → 不在名單 → 紅並指名;--write-baseline 不收(只准往下)
  {
    const root = makeRepo({ stems: ['alpha-invariant', 'beta-invariant', 'gamma-invariant'], baseline: baselineOf(['alpha-invariant', 'beta-invariant']) })
    const added = audit(root, '--check')
    assert.equal(added.status, 1, added.out)
    assert.match(added.out, /新增紅面只在排程跑的配對[\s\S]*- gamma-invariant/)
    const before = readFileSync(join(root, 'scripts/data/audit-gate-meta-test-coverage.baseline.json'), 'utf8')
    const refuse = audit(root, '--write-baseline')
    assert.equal(refuse.status, 1, `--write-baseline 不得把新的 nightly 配對收進名單:${refuse.out}`)
    assert.match(refuse.out, /只准往下[\s\S]*gamma-invariant/)
    assert.equal(readFileSync(join(root, 'scripts/data/audit-gate-meta-test-coverage.baseline.json'), 'utf8'), before, '拒絕時 baseline 一個 byte 都不能動')
    ok('新配對紅面只在排程 → 指名紅;--write-baseline 拒收且 baseline 不動')
  }

  // 2f. 沒有任何執行面跑:registry 沒登錄 lane / 排程 workflow 沒有 schedule → none。
  //     baseline 名單刻意給空的:這樣唯一會讓它紅的只剩 none 那條規則(名單有列的話,「過期」也會紅,會把 none 規則失效蓋掉)。
  {
    const noLane = makeRepo({ registryCommands: [], baseline: baselineOf([]) })
    assert.deepEqual(surfaces(noLane), { 'alpha-invariant': 'none/null', 'beta-invariant': 'none/null' })
    const red = audit(noLane, '--check')
    assert.equal(red.status, 1, `none 必須紅(不靠名單過期):${red.out}`)
    assert.match(red.out, /沒有任何執行面跑它的配對[\s\S]*- alpha-invariant[\s\S]*- beta-invariant/)
    assert.doesNotMatch(red.out, /上限過期|新增紅面只在排程/, '這一格只該由 none 規則判紅')
    assert.equal(audit(noLane, '--write-baseline').status, 1, 'none 不得寫進 baseline')
    const manualOnly = makeRepo({ nightlyOn: 'workflow_dispatch:', baseline: baselineOf([]) })
    assert.deepEqual(surfaces(manualOnly), { 'alpha-invariant': 'none/null', 'beta-invariant': 'none/null' }, '只能手動觸發的 workflow 不算排程')
    assert.equal(audit(manualOnly, '--check').status, 1, '只能手動觸發 → none → 紅')
    const direct = makeRepo({ laneMembers: [], registryCommands: [['node', 'scripts/test-alpha-invariant.mjs']] })
    assert.deepEqual(surfaces(direct), { 'alpha-invariant': 'nightly/meta-test', 'beta-invariant': 'none/null' }, 'registry 直接登錄的 meta-test(exclusion 形狀)算 nightly')
    ok('lane 沒登錄 / 只能手動觸發 → none 指名紅且不准寫進 baseline;registry 直接登錄的 meta-test 算 nightly')
  }

  // 2g. baseline 自身壞掉:數字與名單長度不符、名單沒排序 → 紅
  {
    const mismatch = makeRepo({ baseline: { ...baselineOf(['alpha-invariant', 'beta-invariant']), redSurface: { nightlyOnly: 3, nightlyOnlyPairs: ['alpha-invariant', 'beta-invariant'] } } })
    const red = audit(mismatch, '--check')
    assert.equal(red.status, 1, red.out)
    assert.match(red.out, /nightlyOnly 3 ≠ 名單長度 2/)
    const unsorted = makeRepo({ baseline: baselineOf(['beta-invariant', 'alpha-invariant']) })
    assert.match(audit(unsorted, '--check').out, /必須排序且不重複/)
    ok('baseline 的 nightlyOnly 與名單長度不符、名單未排序 → 紅')
  }

  // 2g-2. 缺配對沒有欄位可以放行:baseline 寫回舊的豁免欄位,新閘照樣紅
  {
    const root = makeRepo({ files: { 'scripts/lonely-invariant.mjs': '// 沒有 meta-test 的閘\n' }, baseline: { ...baselineOf(['alpha-invariant', 'beta-invariant']), knownDebt: ['lonely-invariant.mjs'], debtReasons: { 'lonely-invariant.mjs': '先放著' } } })
    const red = audit(root, '--check')
    assert.equal(red.status, 1, red.out)
    assert.match(red.out, /checker gate 沒有對照組[\s\S]*- lonely-invariant\.mjs/)
    ok('沒有對照組的閘 → 指名紅;baseline 裡寫什麼都放行不了')
  }

  // 2g-3. 沒裝 Chromium 的 job 跑到包了瀏覽器閘的 meta-test → 指名紅;同一個 job 先裝瀏覽器 → 綠
  {
    const files = {
      'scripts/tests/gates/browser/test-ghost-invariant.mjs': "runGateSelftestMeta('scripts/gates/browser/ghost-invariant.mjs')\n",
      'scripts/gates/browser/ghost-invariant.mjs': 'const browser = await launchBrowserOrSkip()\n',
    }
    const run = 'node scripts/tests/gates/browser/test-ghost-invariant.mjs'
    const red = audit(makeRepo({ ci: run, files, baseline: baselineOf(['alpha-invariant', 'beta-invariant']) }), '--check')
    assert.equal(red.status, 1, red.out)
    assert.match(red.out, /ci\.yml j:scripts\/tests\/gates\/browser\/test-ghost-invariant\.mjs → scripts\/gates\/browser\/ghost-invariant\.mjs/)
    const green = audit(makeRepo({ ci: `npx playwright install chromium\n${run}`, files, baseline: baselineOf(['alpha-invariant', 'beta-invariant']) }), '--check')
    assert.equal(green.status, 0, green.out)
    ok('沒裝 Chromium 的 job 跑到包了瀏覽器閘的 meta-test → 指名 job、meta-test、閘並紅;那個 job 先裝瀏覽器 → 綠')
  }

  // 2g-4. 包了瀏覽器閘的 meta-test 只在夜間跑:列進名單也紅;它的 --selftest 接進必過 workflow → 綠
  {
    const files = {
      'scripts/tests/gates/browser/test-ghost-invariant.mjs': "runGateSelftestMeta('scripts/gates/browser/ghost-invariant.mjs')\n",
      'scripts/gates/browser/ghost-invariant.mjs': "import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'\nconst browser = await launchBrowserOrSkip()\n",
    }
    const laneMembers = ['scripts/test-alpha-invariant.mjs', 'scripts/test-beta-invariant.mjs', 'scripts/tests/gates/browser/test-ghost-invariant.mjs']
    const listed = baselineOf(['alpha-invariant', 'beta-invariant', 'ghost-invariant'])
    const red = audit(makeRepo({ files, laneMembers, baseline: listed }), '--check')
    assert.equal(red.status, 1, red.out)
    assert.match(red.out, /瀏覽器閘的對照組只在排程跑[\s\S]*- ghost-invariant →/)
    assert.doesNotMatch(red.out, /- alpha-invariant →/)
    const ci = 'npx playwright install chromium\nnode scripts/gates/browser/ghost-invariant.mjs --selftest'
    const green = audit(makeRepo({ ci, files, laneMembers, baseline: baselineOf(['alpha-invariant', 'beta-invariant']) }), '--check')
    assert.equal(green.status, 0, green.out)
    ok('瀏覽器閘的對照組只在夜間跑 → 列進名單也指名紅(靜態閘照名單放行);接進必過 workflow → 綠')

    // 同一條規則,換成沒有測試檔的瀏覽器閘(分道直接列它):PR 只跑它的現況也照樣紅
    const gate = 'scripts/gates/browser/ghost-invariant.mjs'
    const own = (text) => makeRepo({ stems: [], files: { [gate]: `${files[gate]}if (process.argv.includes('--selftest')) process.exit(0)\n` }, laneMembers: [gate], ci: `npx playwright install chromium\n${text}`, baseline: baselineOf(/selftest/.test(text) ? [] : ['ghost-invariant']) })
    const ownRed = audit(own(`node ${gate}`), '--check')
    assert.equal(ownRed.status, 1, ownRed.out)
    assert.match(ownRed.out, /瀏覽器閘的對照組只在排程跑[\s\S]*- ghost-invariant →/)
    for (const text of [`node ${gate} --selftest`, `node scripts/lib/gate-selftest-meta.mjs ${gate}`]) {
      const ownGreen = audit(own(text), '--check')
      assert.equal(ownGreen.status, 0, ownGreen.out)
    }
    ok('沒有測試檔的瀏覽器閘:對照組只在夜間跑 → 列進名單、PR 跑過現況都照樣紅;帶 --selftest 或經共用跑法接進必過 workflow → 綠')
  }

  // 2h. 量不出執行面 = 儀器失效,不是綠
  {
    const root = makeRepo({ requiredWorkflow: '.github/workflows/missing.yml', baseline: baselineOf(['alpha-invariant', 'beta-invariant']) })
    for (const args of [['--check'], []]) {
      const result = audit(root, ...args)
      assert.equal(result.status, 2, result.out)
      assert.match(result.out, /INSTRUMENT-FAIL[\s\S]*missing\.yml/)
    }
    ok('必過 check 指向不存在的 workflow → INSTRUMENT-FAIL exit 2(有無 --check 都一樣)')
  }

  // 2i. 沒有測試檔的閘(分道直接列它):PR 只跑過現況,不得被讀成「對照組在 PR 跑過」
  const selftestGate = { 'delta-invariant': "if (process.argv.includes('--selftest')) process.exit(0)\n" }
  const onlyGates = (gates, options) => makeRepo({ stems: [], files: Object.fromEntries(Object.entries(gates).map(([stem, source]) => [`scripts/${stem}.mjs`, source])), ...options })
  {
    const command = 'node scripts/lib/gate-selftest-meta.mjs'
    for (const [ci, want] of [
      ['echo skip', 'nightly/meta-test'],
      ['node scripts/delta-invariant.mjs', 'nightly/meta-test'],
      [`node scripts/delta-invariant.mjs\n${command} scripts/other-invariant.mjs`, 'nightly/meta-test'],
      ['node scripts/delta-invariant.mjs --selftest', 'pr/selftest'],
      [`${command} scripts/delta-invariant.mjs`, 'pr/meta-test'],
    ]) assert.equal(surfaces(onlyGates(selftestGate, { ci, laneMembers: ['scripts/delta-invariant.mjs'] }))['delta-invariant'], want, ci)
    assert.equal(surfaces(onlyGates(selftestGate, { ci: 'node scripts/delta-invariant.mjs' }))['delta-invariant'], 'none/null', '不在任何分道、PR 只跑現況 = 沒有人跑它的對照組')
    ok('沒有測試檔的閘:PR 只跑現況、或共用跑法點名的是別支 → 仍是 nightly;帶 --selftest / 被共用跑法點名 → pr;兩邊都沒有 → none')
  }

  // 2j. 新開一支閘、不寫測試檔:自己處理 --selftest → 自動配對;沒有、或只寫在註解裡 → 紅並指名
  {
    const paired = audit(onlyGates(selftestGate, { laneMembers: ['scripts/delta-invariant.mjs'], baseline: baselineOf(['delta-invariant']) }), '--check')
    assert.equal(paired.status, 0, paired.out)
    assert.match(paired.out, /checker gate:\s*1\s*\/\s*有 meta-test:\s*1\s*\/\s*缺:\s*0/)
    for (const source of ['console.log(1)\n', "// process.argv.includes('--selftest')\nconsole.log(1)\n"]) {
      const bare = audit(onlyGates({ 'delta-invariant': source }, { baseline: baselineOf([]) }), '--check')
      assert.equal(bare.status, 1, bare.out)
      assert.match(bare.out, /checker gate 沒有對照組[\s\S]*- delta-invariant\.mjs/)
    }
    ok('新閘自己處理 --selftest → 自動配對、綠;沒有對照組(或只在註解裡提到)→ 指名紅')
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

// ── 3. 真實 repo:三類加總 = 配對數、首行格式不變、--check 綠 ──
{
  const json = spawnSync(process.execPath, ['--', AUDIT, '--json'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
  assert.equal(json.status, 0, json.stderr)
  const report = JSON.parse(json.stdout)
  assert.equal(report.counts.pr + report.counts.nightly + report.counts.none, report.counts.pairs)
  assert.equal(report.counts.pr, report.counts.prViaMetaTest + report.counts.prViaSelftest)
  assert.ok(report.pairs.every((record) => RED_SURFACES.includes(record.redSurface)))
  assert.ok(report.workflows.pr.includes('.github/workflows/ci.yml'), 'ci.yml 是 required check 的 workflow,必須被認成 PR 必過面')
  assert.ok(report.workflows.nightly.includes('.github/workflows/governance-harnesses.yml'))
  assert.equal(report.harness.nightly.reached, true, '夜間 workflow 必須讀得到 harness runner,否則全部 lane 會被算成 none')
  assert.equal(report.counts.none, 0)
  assert.deepEqual(report.browserlessJobs, [])
  assert.equal(report.baselineNightlyOnly, report.counts.nightly)
  const plain = spawnSync(process.execPath, ['--', AUDIT, '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
  assert.equal(plain.status, 0, `${plain.stdout}\n${plain.stderr}`)
  assert.match(plain.stdout, /checker gate:\s*(\d+)\s*\/\s*有 meta-test:\s*(\d+)\s*\/\s*缺:\s*(\d+)/, 'harness-registry.test 解析這一行,格式不得變')
  ok(`真實 repo:配對 ${report.counts.pairs} = pr ${report.counts.pr} + nightly ${report.counts.nightly} + none ${report.counts.none};--check 綠`)
}

console.log(`\n✅ audit-gate-meta-test-coverage 對照組 ${cases} 組全過`)
