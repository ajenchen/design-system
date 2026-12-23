#!/usr/bin/env node
// script-placement-invariant.mjs 的配對測試(BL-315 ①):在暫存 repo 造各種放錯,閘必紅並指名;全放對必綠。
// 判定 lib(scripts/lib/script-placement.mjs 與它 import 的兩支)從本 repo 複製進暫存 repo,閘以 --root 判那一份。
//
// @gate-contract
//   保證: scripts/gates/static/script-placement-invariant.mjs 在該紅的時候會紅 —— 暫存 repo 造九種放錯(第一層放檔、測試沒跟受測檔、
//         已接線的閘放 tools、只在發布 workflow 跑的放 gates、瀏覽器閘放 static、資料檔放 tools、出貨給消費端的檔搬進 tools、
//         provider hook 入口搬進 tools、同名),每一種都要 exit 1 並指名該搬去哪;全放對的暫存 repo 要 exit 0 並數對支數
//   紅: 任一格的結束碼或指名不對 → 印出該格名稱與閘的整段輸出,本測試 exit 1
//   綠: 各格全照預期才 exit 0;每格各用一份全新的暫存 repo(判定 lib 從本 repo 複製),不靠時序、網路或隨機,重跑結果相同

import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../../..', import.meta.url))
const GATE = fileURLToPath(new URL('../../../gates/static/script-placement-invariant.mjs', import.meta.url))
const LIBS = ['script-placement.mjs', 'direct-run.mjs', 'browser-gate-markers.mjs']

function makeRepo(files) {
  const dir = mkdtempSync(join(tmpdir(), 'script-placement-'))
  assert.ok(dir, 'mkdtemp 失敗')
  for (const lib of LIBS) {
    mkdirSync(join(dir, 'scripts/lib'), { recursive: true })
    copyFileSync(join(ROOT, 'scripts/lib', lib), join(dir, 'scripts/lib', lib))
  }
  const base = {
    '.github/workflows/ci.yml': 'name: ci\non:\n  pull_request:\njobs:\n  x:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: node scripts/gates/static/wired-gate.mjs\n      - run: node scripts/gates/browser/page-gate.mjs\n',
    '.github/workflows/release.yml': 'name: release\non:\n  repository_dispatch:\njobs:\n  x:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: node scripts/tools/publish-thing.mjs\n',
    'package.json': JSON.stringify({ scripts: { 'check:lint-thing': 'node scripts/gates/static/lint-thing.mjs', build: 'node scripts/tools/publish-thing.mjs' } }),
    'scripts/data/governance-build-graph.json': JSON.stringify({ stages: [{ id: 's', generate: ['node', 'scripts/generators/make-thing.mjs'] }] }),
    'scripts/data/thing-baseline.json': '{}\n',
    'scripts/gates/static/wired-gate.mjs': 'console.log(1)\n',
    'scripts/gates/static/lint-thing.mjs': 'console.log(1)\n',
    'scripts/gates/browser/page-gate.mjs': "import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'\n",
    'scripts/lib/launch-browser.mjs': "import { chromium } from 'playwright'\nexport const launchBrowserOrSkip = chromium\n",
    'scripts/generators/make-thing.mjs': 'console.log(1)\n',
    'scripts/tools/publish-thing.mjs': 'console.log(1)\n',
    'scripts/tests/gates/static/test-wired-gate.mjs': 'console.log(1)\n',
    'scripts/tests/gates/browser/test-page-gate.mjs': 'console.log(1)\n',
    'scripts/tests/lib/test-launch-browser.mjs': 'console.log(1)\n',
    'scripts/tests/test-whole-product-flow.mjs': 'console.log(1)\n',
    // 出貨給消費端(消費端以同一路徑收到):managed-repos.json 登記的一支、範本鏡像 ALLOWLIST 的一支,都留第一層;它們的測試住 tests/ 第一層
    'infra/governance/inventory/managed-repos.json': JSON.stringify({ repos: [{ paths: [{ pattern: 'scripts/setup-thing.mjs', mode: 'upstream-managed' }] }] }),
    'scripts/tools/build-published-template-mirror.mjs': "const ALLOWLIST = [\n  'scripts/create-thing.mjs',\n  'scripts/lib/x.mjs',\n]\n",
    'scripts/setup-thing.mjs': 'console.log(1)\n',
    'scripts/create-thing.mjs': 'console.log(1)\n',
    'scripts/tests/test-setup-thing.mjs': 'console.log(1)\n',
    // provider hook 入口(providers.json 的 hookEntrypoint;路徑寫在每個 checkout 的 provider 設定裡)也留第一層
    'packages/governance/canonical/providers.json': JSON.stringify({ providers: [{ id: 'a', runtime: { hookEntrypoint: 'scripts/run-thing-hook.mjs' } }, { id: 'b', hookEntrypoint: 'scripts/run-thing-hook.mjs' }] }),
    'scripts/run-thing-hook.mjs': 'console.log(1)\n',
  }
  for (const [rel, text] of Object.entries({ ...base, ...files })) {
    if (text === null) continue
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['add', '-A'], { cwd: dir })
  return dir
}

function runGate(dir) {
  const r = spawnSync(process.execPath, ['--', GATE, '--root', dir], { encoding: 'utf8' })
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const paired = 'scripts/tests/gates/static/test-paired.mjs'
const subject = 'scripts/gates/static/paired.mjs'
const baseline = "const ARGS = ['" + subject + "', '--check']\nrunGateBaseline(ARGS.slice())"
const fixture = "const gate = fileURLToPath(new URL('../../../gates/static/paired.mjs', import.meta.url))\nconst r = spawnSync(process.execPath, ['--', gate, '--check'], { cwd })"
function pairedCase(name, source, connected = true, ok = true) {
  const files = { [subject]: 'console.log(1)', [paired]: source }
  if (connected) files['package.json'] = JSON.stringify({ scripts: {
    'check:lint-thing': 'node scripts/gates/static/lint-thing.mjs', 'test:paired': 'node ' + paired,
  } })
  return { name, files, status: ok ? 0 : 1, expect: ok ? [/✓ scripts\//] : [/paired\.mjs → 搬到 scripts\/tools\/paired\.mjs/] }
}

// 沒有測試檔的閘:接線的指令直接叫共用跑法點名它
const META = 'node scripts/lib/gate-selftest-meta.mjs'
const wiredBy = (path, command) => ({ [path]: 'console.log(1)\n', 'package.json': JSON.stringify({ scripts: {
  'check:lint-thing': 'node scripts/gates/static/lint-thing.mjs', 'test:own': command,
} }) })
const [ownGate, ownTool] = ['scripts/gates/static/own-gate.mjs', 'scripts/tools/own-tool.mjs']

const cases = [
  pairedCase('接線的共用入口 → 綠', "runGateSelftestMeta('" + subject + "')"),
  pairedCase('接線的完整現況檢查 → 綠', baseline),
  pairedCase('只在夾具執行的相容命令仍是測試用閘 → 綠', fixture),
  pairedCase('有測試卻沒接線 → 紅', baseline, false, false),
  pairedCase('只有註解 → 紅', "// runGateSelftestMeta('" + subject + "')", true, false),
  pairedCase('未實際跑的路徑常數 → 紅', fixture.split('\n')[0], true, false),
  pairedCase('實際跑的是另一支 → 紅', fixture.replace(', gate,', ', other,'), true, false),
  pairedCase('同名但路徑不符 → 紅', fixture.replace('/static/', '/browser/'), true, false),
  { name: '共用跑法的指令點名的閘 → 綠', files: wiredBy(ownGate, `${META} ${ownGate}`), status: 0, expect: [/✓ scripts\//] },
  { name: '共用跑法點名的是別支 → 紅', files: wiredBy(ownGate, `${META} scripts/gates/static/lint-thing.mjs`), status: 1, expect: [/own-gate\.mjs → 搬到 scripts\/tools\/own-gate\.mjs/] },
  { name: '共用跑法點名的 tools/ 檔留在 tools → 綠', files: wiredBy(ownTool, `${META} ${ownTool}`), status: 0, expect: [/✓ scripts\//] },
  { name: '同一行另外直接跑那支 tools/ 檔 → 紅', files: wiredBy(ownTool, `${META} ${ownTool} && node ${ownTool}`), status: 1, expect: [/own-tool\.mjs → 搬到 scripts\/gates\/static\/own-tool\.mjs/] },
  { name: '全放對 → 綠', files: {}, status: 0, expect: [/✓ scripts\/ 子資料夾分類:16 支都住對/] },
  { name: '第一層放檔 → 紅,指名該搬去 tools', files: { 'scripts/new-tool.mjs': 'console.log(1)\n' }, status: 1, expect: [/scripts\/new-tool\.mjs → 搬到 scripts\/tools\/new-tool\.mjs/] },
  { name: '測試沒跟受測檔 → 紅', files: { 'scripts/tests/gates/static/test-wired-gate.mjs': null, 'scripts/tests/tools/test-wired-gate.mjs': 'console.log(1)\n' }, status: 1, expect: [/scripts\/tests\/tools\/test-wired-gate\.mjs → 搬到 scripts\/tests\/gates\/static\/test-wired-gate\.mjs/] },
  { name: '已接線的閘放 tools → 紅', files: { 'scripts/gates/static/wired-gate.mjs': null, 'scripts/tools/wired-gate.mjs': 'console.log(1)\n', 'scripts/tests/gates/static/test-wired-gate.mjs': null }, status: 1, expect: [/scripts\/tools\/wired-gate\.mjs → 搬到 scripts\/gates\/static\/wired-gate\.mjs/] },
  { name: '只在發布 workflow 跑的放 gates → 紅(該住 tools)', files: { 'scripts/tools/publish-thing.mjs': null, 'scripts/gates/static/publish-thing.mjs': 'console.log(1)\n' }, status: 1, expect: [/scripts\/gates\/static\/publish-thing\.mjs → 搬到 scripts\/tools\/publish-thing\.mjs/] },
  { name: '瀏覽器閘放 static → 紅', files: { 'scripts/gates/browser/page-gate.mjs': null, 'scripts/gates/static/page-gate.mjs': "import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'\n", 'scripts/tests/gates/browser/test-page-gate.mjs': null }, status: 1, expect: [/scripts\/gates\/static\/page-gate\.mjs → 搬到 scripts\/gates\/browser\/page-gate\.mjs/] },
  { name: '資料檔放 tools → 紅', files: { 'scripts/tools/other-baseline.json': '{}\n' }, status: 1, expect: [/scripts\/tools\/other-baseline\.json → 搬到 scripts\/data\/other-baseline\.json/] },
  { name: '出貨給消費端的檔搬進 tools → 紅(該留第一層)', files: { 'scripts/setup-thing.mjs': null, 'scripts/tools/setup-thing.mjs': 'console.log(1)\n' }, status: 1, expect: [/scripts\/tools\/setup-thing\.mjs → 搬到 scripts\/setup-thing\.mjs/] },
  { name: 'provider hook 入口搬進 tools → 紅(該留第一層)', files: { 'scripts/run-thing-hook.mjs': null, 'scripts/tools/run-thing-hook.mjs': 'console.log(1)\n' }, status: 1, expect: [/scripts\/tools\/run-thing-hook\.mjs → 搬到 scripts\/run-thing-hook\.mjs/, /provider hook 入口/] },
  { name: '同名 → 紅並指名兩份', files: { 'scripts/gates/static/publish-thing.mjs': 'console.log(1)\n' }, status: 1, expect: [/同名 publish-thing\.mjs/] },
]

let failed = 0
for (const c of cases) {
  const dir = makeRepo(c.files)
  try {
    const r = runGate(dir)
    try {
      assert.equal(r.status, c.status, `結束碼 ${r.status},輸出:\n${r.out}`)
      for (const re of c.expect) assert.match(r.out, re)
      console.log(`  ✓ ${c.name}`)
    } catch (error) {
      failed += 1
      console.error(`  ✗ ${c.name}:${error.message}`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
if (failed) {
  console.error(`✗ test-script-placement-invariant:${failed}/${cases.length} 格不符`)
  process.exit(1)
}
console.log(`✓ test-script-placement-invariant:${cases.length} 格(全對綠、放錯各自紅並指名)`)
