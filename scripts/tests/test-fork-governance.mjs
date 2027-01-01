#!/usr/bin/env node
// test-fork-governance.mjs — 假 fork 測試 harness(C-prime 缺點3「假生效」的機械保證)
//
// 合成一個 Scenario-B fork(apps/** 產品 code + node_modules/@qijenchen/design-system/src specs+tokens,
// NO packages/design-system),把生成的 fork-mode hook 逐個對「違規 / 乾淨」樣本跑,斷言:
//   - 該 enforce 的 hook:違規樣本要有反應(exit 2 BLOCKER 或 stderr 提示),乾淨樣本要放行
//   - 絕不「對違規也靜默 exit 0 無輸出」= false-green(這正是 opacity registry 漂移那類陷阱)
//   - REPLACE 的 fork-quality hook:對任何 apps/** 都不得 exit 2(不得 brick)
//   - 全部 hook 不得 crash(exit 127 / syntax error)
//
// 用法:node scripts/tests/test-fork-governance.mjs   (CI / preflight 跑;非 0 = fail)
//
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P 「fork 後 fork user 在自己獨立環境下仍能如預期運行」
// @gate-contract
//   保證: 生成給 fork 的 hook 在合成 fork(沒有 packages/design-system、DS 從 node_modules 讀)裡真的有作用:該擋的對違規樣本有反應、
//         對乾淨樣本放行,REPLACE 的 fork-quality hook 不 brick apps/**,全部不 crash;原本只在每週 packaging-canary 跑(BL-279 搬進 PR CI)
//         出貨技能指到的 DS 文件(ds-canonical/…)裡，使用端沒有的 DS repo 路徑 / `npm run` 都在同一行標了「DS repo 專用」(0.1.0-beta.167 S1;
//         判定在 build-fork-governance.mjs findConsumerUnrunnableLines,本檔跑它的兩面);出貨技能本身的行也照同一套判(BL-563;
//         產生器的出處檔頭、技能自己資料夾裡的相對路徑不算);出貨面上 ./ ../ 的 .md 指標要指得到檔;待別包修的名單照技能身分比對,
//         不綁 provider 的入口檔名(入口檔叫 WORKFLOW.md 的 provider 也認得)
//   紅: 任一 hook 對違規樣本靜默 exit 0 無輸出(false-green)、對乾淨樣本擋、或 exit 127 / 語法錯 → 指名該 hook 並非 0 結束
//       (違規 / 乾淨兩種樣本是本檔每支 hook 都跑的內建對照組);S1 判定對造出的違規沒紅、或加標記 / 改成範本指令後沒變綠;技能本身照做會壞的一行拿掉標記沒紅、或排除規則拿掉後沒紅;
//       技能互指指到出貨面上沒有的檔沒紅、或入口檔改名後名單認不得
//   綠: 現況全部 hook 兩面都對 → exit 0(2026-12-06 本機 75 秒);夾具在 mkdtemp 臨時夾合成,重複跑結果相同

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, copyFileSync, readdirSync, lstatSync, readlinkSync, symlinkSync, cpSync, mkdtempSync, realpathSync, renameSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  authorizeDisposableProviderRefreshTransaction,
  mergeProviderHookSettings,
  refreshLaunchers,
  validateCanonicalSettingsWiring,
  validateInstalledForkCorpus,
  validateInstalledProviderTransition,
} from '../refresh-fork-launchers.mjs'
import { buildRepositoryHookLaunchArgv, providerHookCommandLine } from '../lib/provider-hook-output-transport.mjs'
import { compareUtf8Bytes } from '../lib/provider-lifecycle.mjs'
import { installShippedTokenFiles as installShippedTokenFilesFrom } from '../lib/shipped-token-files.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const CODEX_PROVIDER = JSON.parse(readFileSync(join(ROOT, 'packages/governance/canonical/providers.json'), 'utf8'))
  .providers.find((provider) => provider.id === 'codex')
const FORK_HOOKS = join(ROOT, 'packages/design-system/ds-canonical/fork/hooks')
const CANONICAL_UTILITY_REGISTRY = join(ROOT, 'packages/design-system/src/tokens/utility-registry.json')
// 已安裝套件裡 hook 會讀的發布檔:清單與理由只住 scripts/lib/shipped-token-files.mjs(consumer clean-room 夾具取同一份)
const installShippedTokenFiles = (installedDsRoot) => installShippedTokenFilesFrom({ sourceDsRoot: join(ROOT, 'packages/design-system'), installedDsRoot })
const CANONICAL_STORY_REGISTRY = join(
  ROOT,
  'packages/design-system/ds-canonical/references/story-baseline-registry.json',
)
const TEST_ROOT = mkdtempSync(join(tmpdir(), 'ds-fork-governance-'))
try {
const RUNTIME_TEMP = join(TEST_ROOT, 'runtime')
const FIX = join(TEST_ROOT, 'fixture')
const FIX_CORPUS = join(FIX, 'private-fork-corpus')
const FULL = join(TEST_ROOT, 'full')
const SKEL = join(TEST_ROOT, 'skeleton')
mkdirSync(RUNTIME_TEMP)

const childEnvironment = (overrides = {}) => ({
  ...process.env,
  TMPDIR: RUNTIME_TEMP,
  NODE_COMPILE_CACHE: join(RUNTIME_TEMP, 'node-compile-cache'),
  ...overrides,
})

// ── 合成 fork 佈局 ──
function buildFixture() {
  if (existsSync(FIX)) rmSync(FIX, { recursive: true, force: true })
  mkdirSync(join(FIX, 'apps/demo/src'), { recursive: true })
  const dsSpecDir = join(FIX, 'node_modules/@qijenchen/design-system/src')
  mkdirSync(join(dsSpecDir, 'components/CircularProgress'), { recursive: true })
  mkdirSync(join(FIX_CORPUS, 'references'), { recursive: true })
  // Direct hook probes receive an explicit mini corpus matching the authenticated runtime snapshot.
  // The installed package copy is only consumer application material; governance must never treat
  // that mutable dependency view as the authority or rediscover this repository through git.
  installShippedTokenFiles(dirname(dsSpecDir))
  copyFileSync(CANONICAL_UTILITY_REGISTRY, join(FIX_CORPUS, 'references/utility-registry.json'))
  copyFileSync(CANONICAL_STORY_REGISTRY, join(FIX_CORPUS, 'references/story-baseline-registry.json'))
  writeFileSync(join(dsSpecDir, 'components/CircularProgress/circular-progress.spec.md'), '# CircularProgress\nsize 預設 24\n')
  writeFileSync(join(FIX, 'apps/demo/src/App.tsx'), 'export const App = () => <div>x</div>\n')
  // check_item_list_gap.sh 用 consumer 專案自己的 TypeScript 解析 TSX(fork corpus 帶 hooks/lib/tsx-governance-analysis.mjs,
  // 不帶 parser);合成 fork 借 repo 已安裝的那一份,跟 consumer 專案裝了 typescript 同一個形狀。
  symlinkSync(join(ROOT, 'node_modules/typescript'), join(FIX, 'node_modules/typescript'), 'dir')
}

// run a hook with a synthetic tool_input; returns {exit, stderr}
// spawnSync 同時拿 status + stderr + stdout(不管 exit code)→ 避免「exit 0 但有 stderr 警告」被漏判 false-green。
function runHook(hookFile, toolName, filePath, content) {
  const payload = JSON.stringify({ tool_name: toolName, tool_input: { file_path: filePath, content, new_string: content } })
  // 依副檔名選 interpreter,對齊 dispatcher(用 bash 跑 .py 會 syntax-error exit 2 = false-block;
  // harness 若也用 bash 跑 .py 就會 false-green 漏掉 dispatcher 的同 bug,故必對齊)。
  const env = childEnvironment({
    GOVERNANCE_CORPUS_ROOT: FIX_CORPUS,
    GOVERNANCE_PROJECT_DIR: FIX,
    GOVERNANCE_PROVIDER: 'generic',
  })
  delete env.CLAUDE_PROJECT_DIR
  const args = ['--', join(FORK_HOOKS, hookFile)]
  const options = { input: payload, encoding: 'utf8', cwd: FIX, env }
  const r = hookFile.endsWith('.py')
    ? spawnSync('python3', args, options)
    : spawnSync('bash', args, options)
  // EPIPE = hook 沒讀輸入就先結束(例:_log-fire.sh 只給別支 source),機器忙時才會遇到;有結束碼就照結束碼判,
  // 同 scripts/run-provider-hook.mjs 對 child stdin 的處理。啟動不了、逾時、被殺掉都沒有結束碼,照舊算 127。
  if (r.error && !(r.error.code === 'EPIPE' && r.status !== null)) return { exit: 127, stderr: String(r.error.message || r.error) }
  return { exit: r.status == null ? 127 : r.status, stderr: (r.stderr || '') + (r.stdout || '') }
}

// ── 高風險 enforce 案例:violation 必有反應 / clean 必放行 ──
// 每個 fork-relevant 品質 hook 一組(違規 + 乾淨)。
const A = 'apps/demo/src/App.tsx'
const CASES = [
  { hook: 'check_consumer_app_invariants.sh', tool: 'Write', enforce: true,
    violation: 'export const X=()=><table><thead><th>a</th></thead></table>',
    clean: 'import {DataTable} from "@qijenchen/design-system"\nexport const X=()=><DataTable columns={c} data={d}/>' },
  // 2026-07-10 隊列 14:偽表格(R4 分支)專屬 case — 防該分支 regress 靜默(raw <table> case 蓋不到它)
  { hook: 'check_consumer_app_invariants.sh', tool: 'Write', enforce: true,
    violation: 'const MINI_TABLE_ROW_PAD="px-3 py-2"\nexport const X=()=><div className="grid grid-cols-[88px_72px_1fr] bg-muted font-medium">h</div>',
    clean: 'import {DataTable} from "@qijenchen/design-system"\nexport const X=()=><DataTable size="sm" maxHeight="none" columns={c} data={d}/>' },
  { hook: 'check_layout_space_magic_numbers.sh', tool: 'Write', enforce: true,
    violation: 'export const X=()=><div className="gap-13 mt-7">x</div>',
    clean: 'export const X=()=><div className="gap-[var(--layout-space-tight)]">x</div>' },
  // 幻覺 token 在 consumer 端:白名單讀已安裝套件的 layoutSpace.css。乾淨樣本用只有那份 css 才宣告的 viewport-inset,
  // 證明放行是因為真的讀到了已安裝的檔(不是寫死的 loose / tight 清單);髒樣本是 2026-07-08 WM 錨例的 distant。
  { hook: 'check_layout_space_magic_numbers.sh', tool: 'Write', enforce: true,
    violation: 'export const X=()=><div className="gap-[var(--layout-space-distant)]">x</div>',
    clean: 'export const X=()=><div className="p-[var(--layout-space-viewport-inset)]">x</div>' },
  { hook: 'check_opacity_token_usage.sh', tool: 'Write', enforce: true,
    violation: 'export const X=()=><div className="bg-[#ff0000] text-[14px] shadow-md">x</div>',
    clean: 'export const X=()=><div className="bg-surface text-body">x</div>' },
  { hook: 'check_fork_product_quality.sh', tool: 'Write', enforce: false, neverBrick: true,
    violation: 'export const X=()=><table><thead><th>a</th></thead></table>',
    clean: 'export const X=()=><div>ok</div>' },
  // FileItem 清單外層(file-item.spec.md「List wrapper canonical」):rich 卡片清單外層沒有 gap → 擋;gap-2 → 放
  { hook: 'check_item_list_gap.sh', tool: 'Write', enforce: true,
    violation: 'export const X=({files})=><div className="flex flex-col">{files.map((f)=><FileItem key={f.id} mode="rich" name={f.name}/>)}</div>',
    clean: 'export const X=({files})=><div className="flex flex-col gap-2">{files.map((f)=><FileItem key={f.id} mode="rich" name={f.name}/>)}</div>' },
  // PNG P2.4:codex-projected hook(fork/codex/hooks.json 唯一投影)— 違規必擋 / 乾淨必放
  { hook: 'check_tailwind_wildcard_in_docs.sh', tool: 'Write', enforce: true,
    violation: 'docs shorthand: `shadow-[var(--elevation-*)]`',
    clean: 'math notation: var(--elevation-N) N∈{100,200}' },
]

  buildFixture()
  let fail = 0
  const results = []

// 1) 高風險案例:enforce 行為
for (const c of CASES) {
  const v = runHook(c.hook, c.tool, A, c.violation)
  const cl = runHook(c.hook, c.tool, A, c.clean)
  let verdict = 'ok'
  if (c.neverBrick) {
    // 不得 exit 2(brick);違規時可有提示(stderr)但不得擋
    if (v.exit === 2 || cl.exit === 2) { verdict = `❌ BRICK: exit 2 on apps/** (v=${v.exit} c=${cl.exit})`; fail++ }
    else verdict = `✅ never-brick (v.exit=${v.exit} c.exit=${cl.exit})`
  } else if (c.enforce) {
    const reacted = v.exit === 2 || v.stderr.trim().length > 0
    const passedClean = cl.exit === 0 && cl.stderr.trim().length === 0
    if (!reacted) { verdict = `❌ FALSE-GREEN: 違規樣本靜默放行(exit=${v.exit}, 無 stderr)`; fail++ }
    else if (!passedClean) {
      verdict = `❌ FALSE-POSITIVE: clean 樣本未乾淨放行(exit=${cl.exit}, stderr=${JSON.stringify(cl.stderr.trim())})`
      fail++
    }
    else verdict = `✅ enforce (violation→exit ${v.exit}/stderr / clean→pass)`
  }
  results.push(`  ${c.hook}: ${verdict}`)
}

// 對照組:上面的乾淨樣本放行,必須是因為讀到了已安裝套件的 layoutSpace.css。拿掉那份檔,
// 同一個乾淨樣本就得 fail-closed(exit 70 + 點名 layoutSpace.css),不准默默放行。
{
  const installedCss = join(FIX, 'node_modules/@qijenchen/design-system/src/tokens/layoutSpace/layoutSpace.css')
  const parked = `${installedCss}.parked`
  renameSync(installedCss, parked)
  let control
  try {
    control = runHook('check_layout_space_magic_numbers.sh', 'Write', A, 'export const X=()=><div className="gap-[var(--layout-space-tight)]">x</div>')
  } finally {
    renameSync(parked, installedCss)
  }
  if (control.exit === 70 && control.stderr.includes('layoutSpace.css')) {
    results.push('  check_layout_space_magic_numbers.sh(對照組:已安裝套件缺 layoutSpace.css): ✅ fail-closed exit 70')
  } else {
    results.push(`  check_layout_space_magic_numbers.sh(對照組:已安裝套件缺 layoutSpace.css): ❌ 沒有 fail-closed(exit=${control.exit}, stderr=${JSON.stringify(control.stderr.trim())})`)
    fail++
  }
}

// block_prototype_imports reads the post-edit file from disk. Prove the shipped fork hook covers
// the real consumer layout (`apps/<app>/src/**`), not only the legacy root `src/**` layout.
{
  const appPath = join(FIX, A)
  const original = readFileSync(appPath, 'utf8')
  writeFileSync(appPath, "import { Proto } from './explorations/prototype'\nexport const App = () => <Proto />\n")
  const violation = runHook('block_prototype_imports.py', 'Write', A, '')
  writeFileSync(appPath, original)
  if (violation.exit !== 2 || !violation.stderr.includes('Blocked')) {
    results.push(`  block_prototype_imports.py(apps/*/src): ❌ FALSE-GREEN(exit=${violation.exit})`); fail++
  } else results.push('  block_prototype_imports.py(apps/*/src): ✅ real consumer production import blocked')
}

// BL-714 (a)(2026-12-19):check_fork_product_quality.sh 的 Stop 分支 —— 這一輪改到產品畫面檔(apps/** 的 tsx / css)
// → 結束前要有綁這次改動的 product-ui-audit 收據(governance/product-ui-audit/receipt.json 的 fingerprint 對得上、報告寫到每個檔),
// 沒有就 governanceDecision block,同一份改動只擋一次。兩面 + 對照組(弄壞畫面檔判準 → 該擋的那格放行)。
{
  const label = 'check_fork_product_quality.sh(Stop 收據)'
  const repo = join(TEST_ROOT, 'ui-audit-receipt')
  const gitEnv = childEnvironment({ GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.test' })
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { stdio: 'pipe', env: gitEnv }).toString()
  const write = (rel, text) => { mkdirSync(dirname(join(repo, rel)), { recursive: true }); writeFileSync(join(repo, rel), text) }
  mkdirSync(repo, { recursive: true })
  git('init', '-q', '-b', 'main')
  write('apps/demo/src/App.tsx', 'export const App = () => <div>x</div>\n')
  git('add', '-A'); git('commit', '-qm', 'base'); git('checkout', '-qb', 'feat')
  const stop = (hookPath = join(FORK_HOOKS, 'check_fork_product_quality.sh')) => {
    const env = childEnvironment({ GOVERNANCE_PROJECT_DIR: repo, GOVERNANCE_PROVIDER: 'generic' })
    delete env.CLAUDE_PROJECT_DIR
    const r = spawnSync('bash', ['--', hookPath], { input: JSON.stringify({ hook_event_name: 'Stop', session_id: 's' }), encoding: 'utf8', cwd: repo, env })
    let reason = ''
    if ((r.stdout || '').trim()) {
      try { const j = JSON.parse(r.stdout.trim()); reason = j.governanceDecision === 'block' ? String(j.reason) : `UNEXPECTED:${r.stdout.trim()}` } catch { reason = `UNPARSEABLE:${r.stdout.trim()}` }
    }
    return { exit: r.status, reason, stderr: r.stderr || '' }
  }
  const clearAsked = () => rmSync(join(repo, '.git/governance-runtime/product-ui-audit-asked'), { recursive: true, force: true })
  const fingerprintOf = (reason) => (reason.match(/"fingerprint": "([0-9a-f]{40})"/) || [])[1] || ''
  const cells = []
  const cell = (name, ok, detail = '') => { cells.push(`${ok ? '✅' : '❌'} ${name}${ok ? '' : `(${detail})`}`); if (!ok) fail++ }

  write('apps/demo/src/App.stories.tsx', 'export default {}\n'); write('apps/demo/src/util.ts', 'export const u = 1\n')
  let r = stop()
  cell('只改範例 / .ts → 不擋', r.exit === 0 && r.reason === '', `exit=${r.exit} reason=${r.reason.slice(0, 80)}`)
  write('apps/demo/src/App.tsx', 'export const App = () => <div className="p-4">x</div>\n'); write('apps/demo/src/new.css', '.x{}\n')
  r = stop()
  const fp1 = fingerprintOf(r.reason)
  cell('改到 App.tsx + 新的 new.css → 擋,列出兩個檔、不列範例、exit 0',
    r.exit === 0 && r.reason.includes('apps/demo/src/App.tsx') && r.reason.includes('apps/demo/src/new.css')
      && !r.reason.includes('App.stories.tsx') && r.reason.includes('/product-ui-audit') && Boolean(fp1),
    `exit=${r.exit} reason=${r.reason.slice(0, 120)}`)
  r = stop()
  cell('同一份改動再停 → 只擋一次', r.exit === 0 && r.reason === '', `reason=${r.reason.slice(0, 80)}`)
  write('governance/product-ui-audit/2026-12-19.md', '# 稽核\n- apps/demo/src/App.tsx:無問題\n')
  write('governance/product-ui-audit/receipt.json', JSON.stringify({ fingerprint: fp1, report: 'governance/product-ui-audit/2026-12-19.md' }))
  clearAsked(); r = stop()
  cell('收據對、報告缺 new.css → 擋並點名 new.css', r.reason.includes('沒有寫到') && r.reason.includes('apps/demo/src/new.css'), `reason=${r.reason.slice(0, 120)}`)
  write('governance/product-ui-audit/2026-12-19.md', '# 稽核\n- apps/demo/src/App.tsx:無問題\n- apps/demo/src/new.css:無問題\n')
  clearAsked(); r = stop()
  cell('收據對、報告寫到每個檔 → 不擋', r.exit === 0 && r.reason === '', `reason=${r.reason.slice(0, 120)}`)
  write('governance/product-ui-audit/2026-12-19.md', '# 稽核\n- apps/demo/src/App.tsx.bak\n- other/apps/demo/src/new.css\n')
  clearAsked(); r = stop()
  cell('路徑只佔另一檔名的一部分不可代替正本', r.reason.includes('沒有寫到') && r.reason.includes('App.tsx') && r.reason.includes('new.css'))
  write('governance/product-ui-audit/2026-12-19.md', '# 稽核\n- apps/demo/src/App.tsx:無問題\n- apps/demo/src/new.css:無問題\n')
  git('add', '-A'); git('commit', '-qm', 'ui')
  clearAsked(); r = stop()
  cell('commit 之後(內容沒變)→ 收據仍對、不擋', r.exit === 0 && r.reason === '', `reason=${r.reason.slice(0, 120)}`)
  write('apps/demo/src/App.tsx', 'export const App = () => <div className="p-2">y</div>\n')
  r = stop()
  cell('收據之後又改畫面檔 → 指紋對不上、再擋', r.reason.includes('fingerprint 不是這份改動的') && fingerprintOf(r.reason) !== fp1, `reason=${r.reason.slice(0, 120)}`)
  // 對照組(M32):畫面檔判準弄壞(永遠比不到)→ 上一格的情境放行,證明上面幾格會紅;副本放暫存目錄
  const broken = join(TEST_ROOT, 'broken-product-quality.sh')
  const source = readFileSync(join(FORK_HOOKS, 'check_fork_product_quality.sh'), 'utf8')
  const mutated = source.replace("SCREEN_RE='^(apps|packages)/.+\\.(tsx|css)$'", "SCREEN_RE='^__never__$'")
  writeFileSync(broken, mutated)
  clearAsked(); r = stop(broken)
  cell('對照組:畫面檔判準弄壞 → 同一情境放行(證明會紅)', mutated !== source && r.reason === '', mutated === source ? '沒改到 SCREEN_RE' : `reason=${r.reason.slice(0, 80)}`)
  // Git 預設會在顯示路徑時替中文及引號加跳脫字元。收據綁實際路徑，不能漏掉或誤列舊檔。
  git('config', 'core.quotePath', 'true')
  const moved = 'apps/demo/src/報告 "A".tsx'
  const style = 'apps/demo/src/自訂 樣式.css'
  git('mv', 'apps/demo/src/App.tsx', moved)
  write(style, '.page {}\n')
  write('apps/demo/src/報告.stories.tsx', 'export default {}\n')
  r = stop()
  const renamed = fingerprintOf(r.reason)
  cell('改名與未追蹤檔 → 中文、引號、空格按原路徑列出', r.exit === 0 && Boolean(renamed)
    && r.reason.includes(moved) && r.reason.includes(style) && !r.reason.includes('apps/demo/src/App.tsx')
    && !r.reason.includes('報告.stories.tsx'), r.reason.slice(0, 220))
  git('add', '--', style, moved)
  git('commit', '-qm', 'rename')
  clearAsked(); r = stop()
  cell('同一份改動提交後仍按中文路徑綁定', Boolean(renamed) && fingerprintOf(r.reason) === renamed)
  git('checkout', '-qb', 'shared-only', 'main')
  write('governance/shared-workspaces.json', JSON.stringify({ schemaVersion: 1, sharedWorkspaces: ['packages/platform-ui'], hosts: ['apps/demo'] }))
  write('packages/other/src/Other.tsx', 'export const x = 1\n')
  write('packages/platform-ui/src/Button.stories.tsx', 'export default {}\n')
  clearAsked(); r = stop()
  cell('未登記套件和共用層 story 不觸發', r.reason === '' && r.exit === 0)
  const common = 'packages/platform-ui/src/編輯器 樣式.css'
  const commonEditor = 'packages/platform-ui/src/RichTextEditor.tsx'
  write(common, '.probe{}\n')
  write(commonEditor, 'export const Editor = () => <div/>\n')
  git('add', '--', commonEditor)
  r = stop()
  cell('只改登記過的共用層也要提醒，略過其他套件和範例', Boolean(fingerprintOf(r.reason)) && r.reason.includes(common) && r.reason.includes(commonEditor)
    && !r.reason.includes('Other.tsx') && !r.reason.includes('.stories.tsx'))
  cell('同一份共用層改動只提醒一次', stop().reason === '')

  results.push(`  ${label}:\n${cells.map((line) => `    ${line}`).join('\n')}`)
}

// 2026-12-24:scripts/fork-hook-overrides/check_fork_user_question.sh —— 結束前看這一則回覆、提問工具送出前看它的題目:定過的又問、規則說 AI 自己比對就能換的又問 → 擋
// (回覆只擋一次);讀不到回覆或題目 / 判定跑不成 → 印「沒有檢查」,不當通過。句子是自編的中性例子;認哪些寫法由 hooks/tests/test_check_user_question.sh 逐條測。
{
  const label = 'check_fork_user_question.sh(提問檢查)'
  const HOOK = 'check_fork_user_question.sh'
  const send = (payload, corpus = dirname(FORK_HOOKS)) => {
    const r = spawnSync('bash', ['--', join(corpus, 'hooks', HOOK)], {
      input: JSON.stringify({ session_id: 's', ...payload }), encoding: 'utf8', cwd: TEST_ROOT, env: childEnvironment(),
    })
    let context = ''
    try {
      const note = JSON.parse(r.stdout || '{}').governanceContext
      context = !note || note.hookEventName === payload.hook_event_name ? note?.message || '' : `WRONG_EVENT:${note.hookEventName}`
    } catch { context = `UNPARSEABLE:${r.stdout}` }
    return { exit: r.status, stdout: r.stdout || '', stderr: r.stderr || '', context }
  }
  const stop = (fields, corpus) => send({ hook_event_name: 'Stop', stop_hook_active: false, ...fields }, corpus)
  const ask = (questions, corpus) => send({ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_input: { questions } }, corpus)
  // 弄壞的複本:只放這支 hook 用到的檔,edit(複本根目錄) 改掉其中一處
  const copyCorpus = (name, edit) => {
    const root = join(TEST_ROOT, name)
    for (const rel of [`hooks/${HOOK}`, 'hooks/lib/ask-route.mjs', 'hooks/lib/request-exclusion.mjs', 'launchers/approval-evidence.mjs', 'skills/propose-options/SKILL.md']) {
      mkdirSync(dirname(join(root, rel)), { recursive: true })
      copyFileSync(join(dirname(FORK_HOOKS), rel), join(root, rel))
    }
    const swap = (rel, from, to) => {
      const source = readFileSync(join(root, rel), 'utf8')
      if (source.split(from).length !== 2) throw new Error(`${name}: 要弄壞的那一行不是剛好一處:${from}`)
      writeFileSync(join(root, rel), source.replace(from, () => to))
    }
    edit(swap)
    return root
  }
  const cells = []
  const cell = (name, ok, detail = '') => { cells.push(`${ok ? '✅' : '❌'} ${name}${ok ? '' : `(${JSON.stringify(detail).slice(0, 300)})`}`); if (!ok) fail++ }
  const settled = { last_assistant_message: '1. **側欄寬度**:你上次說維持 240,新版檢查量到 236 才合格,我建議改成 236。可以嗎？\n2. 空白頁要不要放插圖？' }
  const captionOnly = { last_assistant_message: '這 5 張基準圖只有說明文字改了,元件沒有變,請回「可以改」。' }
  const blocked = (r, words) => r.exit === 2 && r.stdout === '' && words.every((word) => r.stderr.includes(word))
  const silent = (r) => r.exit === 0 && r.stdout === '' && r.stderr === ''
  const unchecked = (r) => r.exit === 0 && r.stderr === '' && r.context.includes('沒有檢查')

  let r = stop(settled)
  cell('定過的又問 → 擋,點名那一題、不列另一題', blocked(r, ['提問檢查', '側欄寬度', '已經定過']) && !r.stderr.includes('空白頁'), r)
  r = stop(captionOnly)
  cell('只有說明文字改的圖又問 → 擋', blocked(r, ['說明文字', '不問 user']), r)
  r = stop({ ...settled, stop_hook_active: true })
  cell('同一則被擋回來重寫(stop_hook_active = true)→ 放行,只擋一次', silent(r), r)
  r = stop({ last_assistant_message: '1. 儲存鈕要放左邊還是右邊？\n2. 空白頁要不要放插圖？' })
  cell('一般題目 → 安靜放行', silent(r), r)
  r = stop({ last_assistant_message: '標題你已經同意了。圖示要不要改成線條的？\n\n大約 19:30 請你決定封面用哪一張。' })
  cell('定的是標題、問的是圖示;排時間的一句 → 安靜放行', silent(r), r)
  for (const [name, fields] of [['沒有回覆欄位', {}], ['回覆是空白', { last_assistant_message: ' \n' }], ['回覆不是文字', { last_assistant_message: null }]]) {
    r = stop(fields)
    cell(`${name} → 印「沒有檢查」,不當通過`, unchecked(r), r)
  }
  r = stop({ last_assistant_message: '這題你之前說照舊,GOVERNANCE_INTEGRITY: 那一行又紅了,檢查要改,可以改嗎？' })
  cell('題目裡剛好寫著宿主保留的標記 → 照擋,不變成儀器失效', blocked(r, ['照舊']) && !r.stderr.includes('GOVERNANCE_INTEGRITY:'), r)
  // 對照組:弄壞判定 → 同一則放行;規則少了那一句 → 沒檢查(不是通過);import 路徑壞掉 → 沒檢查
  r = stop(settled, copyCorpus('ask-broken-settled', (swap) => swap('hooks/lib/ask-route.mjs', 'const settled = settledHit(item)', 'const settled = null')))
  cell('對照組:「定過的再問」判定弄壞 → 同一則放行(證明會紅)', silent(r), r)
  r = stop(captionOnly, copyCorpus('ask-broken-caption', (swap) => swap('hooks/lib/ask-route.mjs', 'const selfChecked = selfCheckedHit(item, things)', 'const selfChecked = null')))
  cell('對照組:「不用給 user 看」判定弄壞 → 同一則放行(證明會紅)', silent(r), r)
  r = stop(settled, copyCorpus('ask-no-rule', (swap) => swap('skills/propose-options/SKILL.md', '由 AI 逐張自查後自己換', '由 AI 處理')))
  cell('規則少了那一句 → 印「沒有檢查」', unchecked(r), r)
  r = stop(settled, copyCorpus('ask-bad-import', (swap) => swap('hooks/lib/ask-route.mjs', "'../../launchers/approval-evidence.mjs'", "'./approval-evidence.mjs'")))
  cell('判定載入失敗 → 印「沒有檢查」', unchecked(r), r)
  // 提問工具:同一套判法,一題一題看;每次送出都看(改好重送就過)
  const [settledAsk, openAsk] = settled.last_assistant_message.split('\n').map((line) => line.replace(/^\d\. /, ''))
  const captionAsk = captionOnly.last_assistant_message
  r = ask([{ question: openAsk }, { question: settledAsk }])
  cell('提問工具:定過的又問 → 不送出,點名第 2 題、不列另一題', blocked(r, ['提問檢查', '沒有送出', '第 2 題', '已經定過']) && !r.stderr.includes('空白頁'), r)
  r = ask([{ title: captionAsk, options: ['可以', '不行'] }])
  cell('提問工具(題目欄位叫 title):只有說明文字改的圖又問 → 不送出', blocked(r, ['第 1 題', '說明文字', '不問 user']), r)
  r = ask([{ question: openAsk, options: [{ label: '放', description: '小插圖' }, { label: '不放' }] }])
  cell('提問工具:一般題目 → 安靜放行', silent(r), r)
  for (const [name, questions] of [['沒有題目欄位', undefined], ['題目是空的', []], ['有一題是空白', [{ question: openAsk }, { question: ' ' }]]]) {
    r = ask(questions)
    cell(`提問工具:${name} → 印「沒有檢查」,不當通過`, unchecked(r), r)
  }
  r = ask([{ question: settledAsk }], copyCorpus('ask-tool-broken', (swap) => swap('hooks/lib/ask-route.mjs', 'const settled = settledHit(item)', 'const settled = null')))
  cell('對照組:提問工具的「定過的再問」判定弄壞 → 放行(證明會紅)', silent(r), r)
  results.push(`  ${label}:\n${cells.map((line) => `    ${line}`).join('\n')}`)
}

// 2) 全 15 hook crash 檢查(語法 + 不得 127)
const allHooks = readdirSync(FORK_HOOKS).filter((f) => f.endsWith('.sh') || f.endsWith('.py'))
const crashed = []
for (const h of allHooks) {
  if (h.endsWith('.sh')) {
    try { execFileSync('bash', ['-n', '--', join(FORK_HOOKS, h)], { stdio: 'pipe' }) }
    catch (e) { crashed.push(`${h}: syntax error`); fail++ }
  }
  if (h.endsWith('.py')) {
    try {
      execFileSync('python3', ['-m', 'py_compile', join(FORK_HOOKS, h)], {
        stdio: 'pipe',
        env: childEnvironment({ PYTHONPYCACHEPREFIX: join(RUNTIME_TEMP, 'python-cache') }),
      })
    }
    catch (e) { crashed.push(`${h}: python syntax error`); fail++ }
  }
  // 跑一次 generic CLEAN apps edit:任何非 0 都是 crash 或 false-block。
  // Warning-only hook 仍必須 exit 0；這能防止 exit 1/3/其他錯誤碼被假當成放行。
  const r = runHook(h, 'Write', A, 'export const X=()=><div>x</div>')
  if (r.exit !== 0) { crashed.push(`${h}: exit ${r.exit} on CLEAN file = crash/false-block`); fail++ }
}

// 3) committed 模板治理流程(#6 codex C3:測 dispatcher/bootstrap/injection,不只 fork hook 本體)
// 合成「完整 fork」:committed provider-neutral governance/bin + npm fork corpus,跑 shared 啟動器。
const TPL_LAUNCHERS = join(ROOT, 'template/ds-product-template/governance/bin')
const flowResults = []
function buildFullFixture() {
  if (existsSync(FULL)) rmSync(FULL, { recursive: true, force: true })
  mkdirSync(join(FULL, 'apps/demo/src'), { recursive: true })
  mkdirSync(join(FULL, 'governance/bin'), { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: FULL, stdio: 'pipe' })
  const npmFork = join(FULL, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
  mkdirSync(dirname(npmFork), { recursive: true })
  // committed 啟動器
  for (const h of readdirSync(TPL_LAUNCHERS).filter((f) => f.endsWith('.sh') || f.endsWith('.mjs'))) copyFileSync(join(TPL_LAUNCHERS, h), join(FULL, 'governance/bin', h))
  // npm fork corpus(hooks + manifest + provider/common instruction artifacts)
  cpSync(join(ROOT, 'packages/design-system/ds-canonical/fork'), npmFork, { recursive: true })
  installShippedTokenFiles(join(FULL, 'node_modules/@qijenchen/design-system'))
  // Day-0 committed bootstrap + immutable governance lock. SessionStart 只驗證，絕不建立它們。
  copyFileSync(join(ROOT, 'template/ds-product-template/AGENTS.md'), join(FULL, 'AGENTS.md'))
  mkdirSync(join(FULL, 'governance'), { recursive: true })
  writeFileSync(join(FULL, 'governance/lock.json'), '{"schemaVersion":1,"governanceVersion":"fixture"}\n')
  writeFileSync(join(FULL, 'node_modules/@qijenchen/design-system/package.json'), '{"name":"@qijenchen/design-system","version":"0.0.0-fixture"}\n')
  writeFileSync(join(FULL, 'apps/demo/src/App.tsx'), 'export const App = () => <div>x</div>\n')
}
function runTpl(hookFile, payload, extraEnv = {}) {
  const r = spawnSync('bash', ['--', join(FULL, 'governance/bin', hookFile)], {
    input: payload,
    encoding: 'utf8',
    cwd: FULL,
    env: childEnvironment({ CLAUDE_PROJECT_DIR: FULL, ...extraEnv }),
  })
  return { exit: r.status == null ? 127 : r.status, out: (r.stdout || ''), err: (r.stderr || '') }
}

// SessionStart 的核心契約是 zero-workspace-mutation。比較完整樹狀內容、mode 與 symlink target，
// 防止未來又偷偷恢復 npm install / launcher refresh / lockfile rewrite。
function fixtureSnapshot(root) {
  const rows = []
  function walk(abs, rel = '') {
    for (const entry of readdirSync(abs, { withFileTypes: true }).sort((a, b) => compareUtf8Bytes(a.name, b.name))) {
      const path = join(abs, entry.name)
      const key = rel ? `${rel}/${entry.name}` : entry.name
      const st = lstatSync(path)
      if (entry.isDirectory()) {
        rows.push(['dir', key, st.mode & 0o777])
        walk(path, key)
      } else if (entry.isSymbolicLink()) {
        rows.push(['link', key, st.mode & 0o777, readlinkSync(path)])
      } else {
        rows.push(['file', key, st.mode & 0o777, createHash('sha256').update(readFileSync(path)).digest('hex')])
      }
    }
  }
  walk(root)
  return JSON.stringify(rows)
}
buildFullFixture()
// injection:輸出短狀態，且完整工作區 byte-for-byte 不變。
{
  const before = fixtureSnapshot(FULL)
  const r = runTpl('inject_fork_governance_preamble.sh', '{"hook_event_name":"SessionStart"}')
  const after = fixtureSnapshot(FULL)
  let ok = false
  try {
    const j = JSON.parse(r.out)
    const context = j.hookSpecificOutput.additionalContext || ''
    ok = context.includes('committed AGENTS.md') && context.includes('唯讀驗證')
  } catch (e) { ok = false }
  if (!ok) { flowResults.push('  inject_verify_only: ❌ 未輸出 committed AGENTS.md + 唯讀驗證狀態'); fail++ }
  else if (r.err.includes('GOVERNANCE-COMMON-INSTRUCTION-UNAVAILABLE')) { flowResults.push('  inject_verify_only: ❌ 套件與 manifest 都在,卻報治理本體不可用'); fail++ }
  else if (before !== after) { flowResults.push('  inject_verify_only: ❌ SessionStart 改寫了工作區'); fail++ }
  else flowResults.push('  inject_verify_only: ✅ valid status + zero workspace mutation')

  const neutral = runTpl('inject_fork_governance_preamble.sh', '{"event":"SessionStart"}', {
    CLAUDE_PROJECT_DIR: '', GOVERNANCE_PROJECT_DIR: FULL, GOVERNANCE_PROVIDER: 'codex',
  })
  if (neutral.exit !== 0 || !neutral.out.includes('systemMessage')) {
    flowResults.push(`  inject neutral root: ❌ Codex/future adapter root 未生效(exit=${neutral.exit})`); fail++
  } else flowResults.push('  inject neutral root: ✅ GOVERNANCE_PROJECT_DIR works without Claude env')

  // BL-1608:產品列了別的套件的 AI 技能、裝著的跟指路檔不一樣 → 開工提醒帶那一行指令(只讀);拿掉名單 → 輸出跟原本逐字相同
  const list = join(FULL, 'governance/package-skills.json')
  const script = join(FULL, 'scripts/lib/package-skills.mjs')
  const skill = join(FULL, 'node_modules/@example/ios-components/skills/build-screen')
  for (const path of [list, script]) mkdirSync(dirname(path), { recursive: true })
  mkdirSync(skill, { recursive: true })
  writeFileSync(script, readFileSync('scripts/lib/package-skills.mjs'))
  writeFileSync(join(skill, 'SKILL.md'), '---\nname: build-screen\ndescription: Build a screen\n---\n')
  const plain = runTpl('inject_fork_governance_preamble.sh', '{"hook_event_name":"SessionStart"}')
  writeFileSync(list, '{ "schemaVersion": 1, "packages": ["@example/ios-components"] }\n')
  const withList = fixtureSnapshot(FULL)
  const stale = runTpl('inject_fork_governance_preamble.sh', '{"hook_event_name":"SessionStart"}')
  let staleContext = ''
  try { staleContext = JSON.parse(stale.out).hookSpecificOutput.additionalContext } catch { /* 下面判紅 */ }
  if (plain.out !== r.out || !staleContext.includes('GOV-SKILL-005') || !staleContext.includes('npm run skills:refresh') || fixtureSnapshot(FULL) !== withList) {
    flowResults.push(`  inject package skills: ❌ 有名單要提醒那一行指令、沒有名單要逐字不變、都不准寫檔(${JSON.stringify(staleContext)})`); fail++
  } else flowResults.push('  inject package skills: ✅ 有名單且沒跟上才提醒;沒有名單逐字不變')
  for (const path of [list, script, join(FULL, 'node_modules/@example')]) rmSync(path, { recursive: true })
}
// dispatcher:PostToolUse 違規(手刻 table)→ 轉發 exit 2
{
  const v = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: {
      file_path: 'apps/demo/src/App.tsx',
      content: 'export const X=()=><table><thead><th>a</th></thead></table>',
    },
  }))
  if (v.exit !== 2) { flowResults.push(`  dispatcher(PostToolUse 違規): ❌ 未轉發攔截(exit=${v.exit})`); fail++ }
  else flowResults.push('  dispatcher(PostToolUse 違規): ✅ 轉發 exit 2')
}
// Provider adapter parity:true Codex event/tool/patch fields must normalize into exactly the same
// canonical predicate corpus as Claude. This locks the prior false-green where apply_patch exited 0.
{
  const violation = 'export const X=()=><div className="gap-13 mt-7">x</div>'
  const claude = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    hook_event_name: 'PostToolUse', tool_name: 'Write',
    tool_input: { file_path: 'apps/demo/src/App.tsx', content: violation },
  }), { GOVERNANCE_PROVIDER: 'claude' })
  const codex = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    event: 'PostToolUse', tool: 'apply_patch',
    tool_input: {
      command: `*** Begin Patch\n*** Update File: apps/demo/src/App.tsx\n@@\n-export const App = () => <div>x</div>\n+${violation}\n*** End Patch`,
    },
  }), { GOVERNANCE_PROVIDER: 'codex' })
  const codexClean = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    event: 'PostToolUse', tool: 'apply_patch',
    tool_input: {
      command: '*** Begin Patch\n*** Update File: apps/demo/src/App.tsx\n@@\n-export const App = () => <div>x</div>\n+export const Clean = () => null\n*** End Patch',
    },
  }), { GOVERNANCE_PROVIDER: 'codex' })
  if (claude.exit !== 2 || codex.exit !== 2 || codexClean.exit !== 0) {
    flowResults.push(`  provider normalization parity: ❌ Claude=${claude.exit} Codex=${codex.exit} Codex-clean=${codexClean.exit}; clean-stderr=${JSON.stringify(codexClean.err.trim())}`); fail++
  } else flowResults.push('  provider normalization parity: ✅ Claude Write = Codex apply_patch; both block, clean passes')
}
// 2026-12-24:結束前提問檢查要經產品派發器真的收到回覆文字與 stop_hook_active(兩個欄位在派發器的欄位清單裡),
// 而且排在 product-ui-audit 收據那支前面(第一支擋下就結束這一批;排後面會因 stop_hook_active 變 true 而輪不到)。
{
  const reply = '側欄寬度:你上次說維持 240,新版檢查量到 236 才合格,要改成 236 嗎？'
  const stop = (provider, fields) => runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    ...(provider === 'claude' ? { hook_event_name: 'Stop' } : { event: 'Stop' }), session_id: 'ask-item', ...fields,
  }), { GOVERNANCE_PROVIDER: provider })
  const wrong = []
  for (const provider of ['claude', 'codex']) {
    const first = stop(provider, { last_assistant_message: reply, stop_hook_active: false })
    if (first.exit !== 2 || !first.err.includes('提問檢查') || first.err.includes('product-ui-audit')) wrong.push(`${provider} 第一次 exit=${first.exit} ${first.err.slice(0, 160)}`)
    const second = stop(provider, { last_assistant_message: reply, stop_hook_active: true })
    if (second.exit !== 0 || second.err.includes('提問檢查') || second.out.includes('提問檢查')) wrong.push(`${provider} 重寫後 exit=${second.exit} ${second.out.slice(0, 160)}`)
    const unread = stop(provider, { stop_hook_active: false })
    if (unread.exit !== 0 || !unread.out.includes('這次沒有檢查')) wrong.push(`${provider} 沒有回覆文字 exit=${unread.exit} ${unread.out.slice(0, 160)}`)
  }
  if (wrong.length) { flowResults.push(`  Stop 提問檢查(派發器端到端): ❌ ${wrong.join(' | ')}`); fail++ }
  else flowResults.push('  Stop 提問檢查(派發器端到端): ✅ 兩家都擋一次、重寫後放行、讀不到回覆會說沒有檢查')

  // 提問工具:DS 登記的每一個工具名,產品的兩份設定都要掛到(漏一個 = 那個工具的題目永遠沒人看),而且題目真的送得到那支 hook
  const registered = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/hooks/registrations.json'), 'utf8')).hooks.PreToolUse
    .find((group) => group.hooks.some((entry) => entry.hook === 'check_user_question.sh')).matcher.split('|')
  const unasked = []
  for (const [provider, config] of [['claude', '.claude/settings.json'], ['codex', '.codex/hooks.json']]) {
    const wired = JSON.parse(readFileSync(join(ROOT, 'template/ds-product-template', config), 'utf8')).hooks.PreToolUse.flatMap((group) => group.matcher.split('|'))
    for (const tool of registered) {
      if (!wired.includes(tool)) unasked.push(`${config} 沒掛 ${tool}`)
      const sent = (question) => runTpl('fork-governance-dispatcher.sh', JSON.stringify({
        ...(provider === 'claude' ? { hook_event_name: 'PreToolUse', tool_name: tool } : { event: 'PreToolUse', tool }), tool_input: { questions: [{ question }] },
      }), { GOVERNANCE_PROVIDER: provider })
      const bad = sent(reply)
      if (bad.exit !== 2 || !bad.err.includes('沒有送出')) unasked.push(`${provider} ${tool} exit=${bad.exit} ${bad.err.slice(0, 160)}`)
      const good = sent('空白頁要不要放插圖？')
      if (good.exit !== 0 || good.out || good.err) unasked.push(`${provider} ${tool} 一般題目 exit=${good.exit} ${(good.out + good.err).slice(0, 160)}`)
    }
  }
  if (!registered.includes('AskUserQuestion') || unasked.length) { flowResults.push(`  提問工具檢查(派發器端到端): ❌ ${unasked.join(' | ') || 'DS 登記裡找不到提問工具'}`); fail++ }
  else flowResults.push(`  提問工具檢查(派發器端到端): ✅ DS 登記的 ${registered.length} 個工具名兩家都掛到;不該問的不送出、一般題目放行`)
}
// An undeclared provider has no normalization/environment contract and must not silently reuse one.
{
  const unknown = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    event: 'PostToolUse', operation: 'write_file', path: 'apps/demo/src/Clean.tsx', content: 'clean',
  }), { GOVERNANCE_PROVIDER: 'undeclared-provider' })
  if (unknown.exit !== 70 || !unknown.err.includes('GOVERNANCE_INTEGRITY:ADAPTER_UNKNOWN:undeclared-provider')) {
    flowResults.push(`  unknown provider fail-closed: ❌ exit=${unknown.exit}`); fail++
  } else flowResults.push('  unknown provider fail-closed: ✅ integrity-class machine-readable adapter rejection')
}
// G4 同族(2026-10-07):派發器找不到 jq 時要講「工具不在」,不是「provider 不認得」(改前就是 ADAPTER_UNKNOWN)。
// 對照組:把派發器裡的 jq 路徑換成不存在的位置跑一次,跑完原樣寫回。
{
  const dispatcherPath = join(FULL, 'governance/bin', 'fork-governance-dispatcher.sh')
  const dispatcherSource = readFileSync(dispatcherPath, 'utf8')
  const withoutJq = dispatcherSource.replaceAll('/usr/bin/jq', '/nonexistent-governance-tool/jq')
  let missingJq
  try {
    if (withoutJq === dispatcherSource) throw new Error('dispatcher no longer references /usr/bin/jq')
    writeFileSync(dispatcherPath, withoutJq)
    missingJq = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
      event: 'PostToolUse', operation: 'write_file', path: 'apps/demo/src/Clean.tsx', content: 'clean',
    }))
  } finally {
    writeFileSync(dispatcherPath, dispatcherSource)
  }
  if (missingJq?.exit !== 70 || !missingJq.err.includes('GOVERNANCE_INTEGRITY:HOOK_TOOL_MISSING:jq')) {
    flowResults.push(`  missing jq fail-closed: ❌ exit=${missingJq?.exit} err=${JSON.stringify((missingJq?.err || '').trim().slice(0, 200))}`); fail++
  } else flowResults.push('  missing jq fail-closed: ✅ named tool failure, not an adapter rejection')
}
// dispatcher:PostToolUse CLEAN 檔 → 必 exit 0(B1 回歸鎖:用 bash 跑 .py hook 會 syntax-error exit 2 → 誤擋所有乾淨編輯 = brick)
{
  const c = runTpl('fork-governance-dispatcher.sh', JSON.stringify({
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: {
      file_path: 'apps/demo/src/App.tsx',
      content: 'export const Clean = () => null',
    },
  }))
  if (c.exit !== 0) { flowResults.push(`  dispatcher(PostToolUse CLEAN 檔): ❌ exit ${c.exit}(應 0;B1 brick 回歸 = 用 bash 跑 .py); stderr=${JSON.stringify(c.err.trim())}`); fail++ }
  else flowResults.push('  dispatcher(PostToolUse CLEAN 檔): ✅ exit 0 不誤擋乾淨編輯')
}
// dispatcher:PostToolUse Bash git-push → exit 0(deploy-url 修:matcher 補 Bash 後,dispatcher 會在 git push 跑;
// file-hooks 在 Bash payload 必自守 no-op,不得誤擋每次 push = brick。此為 deploy-url-relay 修正的安全鎖)
{
  const b = runTpl('fork-governance-dispatcher.sh', JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'git push origin main' } }))
  if (b.exit !== 0) { flowResults.push(`  dispatcher(Bash git-push): ❌ exit ${b.exit}(應 0;file-hook 在 Bash 誤擋 = 每次 push 被 brick)`); fail++ }
  else flowResults.push('  dispatcher(Bash git-push): ✅ exit 0(deploy-url 路徑可跑 + file-hooks 在 Bash 自守不誤擋)')
}
// dispatcher:manifest 缺 → 不 brick(exit 0)
{
  rmSync(join(FULL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'), { force: true })
  const v = runTpl('fork-governance-dispatcher.sh', JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: 'apps/demo/src/App.tsx', new_string: 'x' } }))
  if (v.exit !== 0) { flowResults.push(`  dispatcher(manifest 缺): ❌ brick(exit=${v.exit},應 0)`); fail++ }
  else flowResults.push('  dispatcher(manifest 缺): ✅ exit 0 不 brick')
  // manifest 缺時 SessionStart 必須講出來:fork 的 SessionStart 只登記這一支(template 的 .claude/settings.json 與
  // .codex/hooks.json 都是)。DS 端原本另有 check_plugin_fork_health.sh 想做同一件事,但它在每一種部署情境都提早結束,
  // 2026-11-21 退場。另一面 = 上面 inject_verify_only(套件與 manifest 都在 → 不報)。
  const beforeMissingManifest = fixtureSnapshot(FULL)
  const m = runTpl('inject_fork_governance_preamble.sh', '{"hook_event_name":"SessionStart"}')
  const afterMissingManifest = fixtureSnapshot(FULL)
  if (m.exit !== 0 || !m.err.includes('GOVERNANCE-COMMON-INSTRUCTION-UNAVAILABLE') || !m.err.includes('npm run setup:all') || m.out.trim() !== '') {
    flowResults.push(`  inject(manifest 缺): ❌ 沒有講出治理本體不可用 + npm run setup:all(exit=${m.exit} stdout=${JSON.stringify(m.out.trim())} stderr=${JSON.stringify(m.err.trim())})`); fail++
  } else if (beforeMissingManifest !== afterMissingManifest) {
    flowResults.push('  inject(manifest 缺): ❌ SessionStart 自己動手改了工作區'); fail++
  } else flowResults.push('  inject(manifest 缺): ✅ exit 0 + GOVERNANCE-COMMON-INSTRUCTION-UNAVAILABLE + npm run setup:all + zero workspace mutation')
  // committed bootstrap 缺失時只報 degraded；不得自動安裝或修補工作區。
  copyFileSync(join(ROOT, 'packages/design-system/ds-canonical/fork/manifest.json'), join(FULL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'))
  rmSync(join(FULL, 'AGENTS.md'), { force: true })
  const before = fixtureSnapshot(FULL)
  const b = runTpl('inject_fork_governance_preamble.sh', '{"hook_event_name":"SessionStart"}')
  const after = fixtureSnapshot(FULL)
  if (b.exit !== 0) { flowResults.push(`  inject(本體缺 fail-open): ❌ exit ${b.exit}(應 0)`); fail++ }
  else if (!b.err.includes('GOVERNANCE-BOOTSTRAP-MISSING')) { flowResults.push('  inject(bootstrap 缺): ❌ 未輸出可機器辨識 degraded code'); fail++ }
  else if (before !== after) { flowResults.push('  inject(bootstrap 缺): ❌ 自動改寫了工作區'); fail++ }
  else flowResults.push('  inject(bootstrap 缺): ✅ exit 0 + degraded notice + zero workspace mutation')
}

// 4) sync-all 接線骨架刷新(refresh-fork-launchers:idempotent + 不 clobber user hook + opt-out)
// 既有 fork 的「接線層完全同步」命脈。模擬既有 fork(有 user 自有 hook + 舊 launcher 註冊)+ npm-current launchers。
const skelResults = []
function buildSkelFixture(withOptOut) {
  if (existsSync(SKEL)) rmSync(SKEL, { recursive: true, force: true })
  mkdirSync(join(SKEL, '.claude/hooks'), { recursive: true })
  const executionRuntime = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/fork/manifest.json'), 'utf8')).consumer.executionRuntime
  const fixturePackage = {
    name: 'ds-fork-skel',
    private: true,
    scripts: { build: 'vite build' },
    devDependencies: { npm: executionRuntime.exactNpmVersion },
    engines: { node: `>=${executionRuntime.minimumNodeVersion}` },
  }
  writeFileSync(join(SKEL, 'package.json'), `${JSON.stringify(fixturePackage, null, 2)}\n`)
  writeFileSync(join(SKEL, 'package-lock.json'), `${JSON.stringify({
    name: fixturePackage.name,
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': {
        name: fixturePackage.name,
        devDependencies: fixturePackage.devDependencies,
        engines: fixturePackage.engines,
      },
      'node_modules/npm': {
        version: executionRuntime.exactNpmVersion,
        resolved: `https://registry.npmjs.org/npm/-/npm-${executionRuntime.exactNpmVersion}.tgz`,
        integrity: 'sha512-A3eSBeF7eSqCa3kuXymOstWCI9uLMcNxZY7glJosUTnvLJMsV9w6V8Ikirx08w6ch5bYT6BbUsQmJMyEkCfdDA==',
        dev: true,
        bin: { npm: 'bin/npm-cli.js' },
      },
    },
  }, null, 2)}\n`)
  if (withOptOut) { mkdirSync(join(SKEL, '.github'), { recursive: true }); writeFileSync(join(SKEL, '.github/no-governance-sync'), '') }
  const npmFork = join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
  const installedDsRoot = join(SKEL, 'node_modules/@qijenchen/design-system')
  mkdirSync(installedDsRoot, { recursive: true })
  copyFileSync(join(ROOT, 'packages/design-system/package.json'), join(installedDsRoot, 'package.json'))
  // Refresh now authenticates the complete installed corpus before its first write. Copy the exact
  // packed layout so this fixture cannot accidentally test a weaker, hand-picked subset.
  cpSync(join(ROOT, 'packages/design-system/ds-canonical/fork'), npmFork, { recursive: true })
  installShippedTokenFiles(installedDsRoot)
  // 既有 fork settings:user 自有「非治理」hook + 一個「舊版 launcher 註冊」(模擬 pre-update,測去重)
  writeFileSync(join(SKEL, '.claude/settings.json'), JSON.stringify({
    defaultMode: 'auto',
    disableAutoMode: 'disable',
    permissions: {
      allow: [
        'Bash(npm install)',
        'Bash(npm ci)',
        'Bash(npm run *)',
        'Bash(npx *)',
        'Bash(git *)',
        'Bash(my-consumer-owned-safe-tool *)',
      ],
      ask: [
        'Bash(git push *)',
        'Bash(npm publish *)',
        'Bash(my-consumer-owned-sensitive-tool *)',
      ],
    },
    hooks: {
      SessionStart: [{ hooks: [{ type: 'command', command: 'bash my-own-hook.sh' }, { type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/.claude/hooks/inject_fork_governance_preamble.sh"' }] }],
      // PostToolUse:user 自有 lint + 一個「含啟動器名為子字串但不是啟動器」的 hook(adversarial FINDING 2b 不得誤刪)
      PostToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'bash user-lint.sh' }, { type: 'command', command: 'bash ".claude/hooks/my-fork-governance-dispatcher.sh.bak"' }] }],
    },
  }, null, 2))
}
function authorizedRefresh(projectDir, opts = {}) {
  // A dry run and an explicit repository opt-out cannot mutate provider surfaces, so neither
  // needs a durable journal capability. Every real refresh below proves the same trust chain
  // used by sync-all: installed BOM/corpus -> lifecycle transition -> durable journal snapshot.
  if (opts.dryRun || existsSync(join(projectDir, '.github/no-governance-sync'))) {
    return refreshLaunchers(projectDir, opts)
  }
  const verifiedCorpus = validateInstalledForkCorpus(projectDir)
  const providerTransition = validateInstalledProviderTransition(verifiedCorpus, verifiedCorpus)
  const transactionCapability = authorizeDisposableProviderRefreshTransaction({
    projectDir,
    verifiedCorpus,
    providerTransition,
  })
  return refreshLaunchers(projectDir, {
    ...opts,
    verifiedCorpus,
    providerTransition,
    transactionCapability,
  })
}
// 4a 正常刷新
buildSkelFixture(false)
const r1 = authorizedRefresh(SKEL)
{
  const installedNpmFork = join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
  const installedForkManifest = JSON.parse(readFileSync(
    join(installedNpmFork, 'manifest.json'),
    'utf8',
  ))
  const expectedLaunchers = installedForkManifest.launchers
  const launchersCopied = JSON.stringify(r1.copied) === JSON.stringify(expectedLaunchers)
    && expectedLaunchers.every((launcher) => existsSync(join(SKEL, installedForkManifest.consumer.launcherDestination, launcher)))
  const s = JSON.parse(readFileSync(join(SKEL, '.claude/settings.json'), 'utf8'))
  const cmds = JSON.stringify(s.hooks)
  const hasAllLaunchers = ['fork-governance-dispatcher.sh', 'inject_fork_governance_preamble.sh'].every((l) => cmds.includes(l))
  const events5 = ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop', 'UserPromptSubmit'].every((ev) => s.hooks[ev])
  const userHookKept = cmds.includes('my-own-hook.sh') && cmds.includes('user-lint.sh')
  const substringHookKept = cmds.includes('my-fork-governance-dispatcher.sh.bak') // FINDING 2b:子字串碰撞不得誤刪
  // 數「幾個 handler 會啟動它」,不數字串出現幾次(一條啟動指令裡入口路徑會出現不只一次)
  const noDupInject = Object.values(s.hooks).flat().flatMap((group) => group.hooks || [])
    .filter((handler) => (handler.command || '').includes('/inject_fork_governance_preamble.sh ')).length === 1
  const retiredUnsafeAllows = ['Bash(npm install)', 'Bash(npm ci)', 'Bash(npm run *)', 'Bash(npx *)', 'Bash(git *)']
  const retiredUnsafeAllowsGone = retiredUnsafeAllows.every((rule) => !(s.permissions?.allow || []).includes(rule))
  const canonicalClaudeConfig = JSON.parse(readFileSync(
    join(installedNpmFork, installedForkManifest.providerSurfaces.claude.hookArtifact),
    'utf8',
  ))
  const consumerSafeAllowKept = (s.permissions?.allow || []).includes('Bash(my-consumer-owned-safe-tool *)')
  const staleConsumerAsksRetired = [
    'Bash(git push *)',
    'Bash(npm publish *)',
    'Bash(my-consumer-owned-sensitive-tool *)',
  ].every((rule) => !(s.permissions?.ask || []).includes(rule))
  const canonicalAskApplied =
    JSON.stringify(s.permissions?.ask || []) === JSON.stringify(canonicalClaudeConfig.permissions?.ask || [])
  const unsafeModesDisabled = !Object.hasOwn(s, 'disableAutoMode')
    && !Object.hasOwn(canonicalClaudeConfig, 'disableAutoMode')
    && s.permissions?.defaultMode === canonicalClaudeConfig.permissions?.defaultMode
    && s.permissions?.disableBypassPermissionsMode === canonicalClaudeConfig.permissions?.disableBypassPermissionsMode
    && !Object.hasOwn(s.permissions || {}, 'disableAutoMode')
    && !Object.hasOwn(s, 'defaultMode')
  if (!launchersCopied) { skelResults.push(`  refresh: ❌ 啟動器未依 authenticated manifest 全量 copy(expected=${expectedLaunchers.length}, actual=${r1.copied?.length ?? 0})`); fail++ }
  else if (!hasAllLaunchers || !events5) { skelResults.push('  refresh: ❌ settings 缺啟動器註冊 / 缺 5-event'); fail++ }
  else if (!userHookKept) { skelResults.push('  refresh: ❌ clobber 了 user 自有非治理 hook'); fail++ }
  else if (!substringHookKept) { skelResults.push('  refresh: ❌ 子字串碰撞 hook 被誤刪(FINDING 2b 回歸)'); fail++ }
  else if (!noDupInject) { skelResults.push('  refresh: ❌ 舊 launcher 註冊沒去重(inject 重複)'); fail++ }
  else if (!retiredUnsafeAllowsGone || !consumerSafeAllowKept || !staleConsumerAsksRetired || !canonicalAskApplied || !unsafeModesDisabled) { skelResults.push('  refresh: ❌ unsafe allow/ask 退役 / consumer safe allow 保留 / canonical ask / safe mode 不完整'); fail++ }
  else skelResults.push(`  refresh: ✅ authenticated launcher inventory copy(${expectedLaunchers.length})+ 5-event 註冊 + user hook/safe allow 保留 + 子字串不誤刪 + 去重 + stale engineering ask 退役 + canonical ask/safe-mode 強制`)
}
// 4b idempotent
{
  const before = readFileSync(join(SKEL, '.claude/settings.json'), 'utf8')
  authorizedRefresh(SKEL)
  const after = readFileSync(join(SKEL, '.claude/settings.json'), 'utf8')
  if (before !== after) { skelResults.push('  idempotent: ❌ 第二次刷新改了 settings(非冪等 → 重跑會疊加)'); fail++ }
  else skelResults.push('  idempotent: ✅ 重跑 settings 完全一致')
}
// 4c opt-out
{
  buildSkelFixture(true)
  const r = authorizedRefresh(SKEL)
  if (!r.skipped) { skelResults.push('  opt-out: ❌ 有 .github/no-governance-sync 仍刷新(應 skip)'); fail++ }
  else skelResults.push(`  opt-out: ✅ skip(${r.skipped})`)
}
// 4d JSONC settings(// 註解,Claude Code 允許)→ 仍能容忍 + merge(MINOR 2 回歸鎖)
{
  buildSkelFixture(false)
  writeFileSync(join(SKEL, '.claude/settings.json'), '{\n  // fork user 自己加的註解\n  "defaultMode": "auto",\n  "hooks": {} /* block 註解 */\n}')
  let r, threw = false
  try { r = authorizedRefresh(SKEL) } catch (e) { threw = true }
  const s = (!threw && r?.settingsMerged) ? JSON.parse(readFileSync(join(SKEL, '.claude/settings.json'), 'utf8')) : null
  const hasLauncher = s && JSON.stringify(s.hooks).includes('inject_fork_governance_preamble.sh')
  if (threw || !hasLauncher) { skelResults.push(`  JSONC settings: ❌ // 註解的 settings 沒容忍/沒 merge(threw=${threw})`); fail++ }
  else skelResults.push('  JSONC settings: ✅ // + block 註解容忍 + merge 成功')
}
// 4e obsolete plugin-era registration 移除(BLOCKER run-3 回歸鎖:舊 blocker 不得再被執行)。
// 不刪同名檔:consumer 可能已自行修改；只移除 BOM/corpus-bound 的 exact registration。
{
  buildSkelFixture(false)
  writeFileSync(join(SKEL, '.claude/hooks/block_production_edit_without_plugin.sh'), '#!/bin/bash\nexit 2\n')
  writeFileSync(join(SKEL, '.claude/settings.json'), JSON.stringify({
    hooks: { PreToolUse: [{ matcher: 'Edit|Write', hooks: [
      { type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/.claude/hooks/block_production_edit_without_plugin.sh"' },
      { type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/.claude/hooks/my-block_production_edit_without_plugin.sh.bak"' },
    ] }] },
  }, null, 2))
  const r = authorizedRefresh(SKEL)
  const fileKept = existsSync(join(SKEL, '.claude/hooks/block_production_edit_without_plugin.sh'))
  const s = JSON.parse(readFileSync(join(SKEL, '.claude/settings.json'), 'utf8'))
  const serializedHooks = JSON.stringify(s.hooks)
  const exactRegistrationGone = !serializedHooks.includes('/block_production_edit_without_plugin.sh"')
  const substringHookKept = serializedHooks.includes('my-block_production_edit_without_plugin.sh.bak')
  const reported = (r.removed || []).includes('claude-plugin-bootstrap-blocker')
  if (!fileKept || !exactRegistrationGone || !substringHookKept || !reported) {
    skelResults.push(`  obsolete registration: ❌ fileKept=${fileKept}/exactGone=${exactRegistrationGone}/substringKept=${substringHookKept}/reported=${reported}`); fail++
  } else skelResults.push('  obsolete registration: ✅ 舊 blocker 停用；相似 user hook + 同名檔保留；migration 可稽核')
}
// 4e' F6 迴歸鎖(WM commit 1f71fec):餵「另一世代 settings-hooks.json」→ 必 throw + 絕不寫檔。
// 舊代 refresh 對新代 schema 用 `canonical.hooks || {}` 寬鬆 fallback,把看不懂的世代當「零 hooks」,
// strip 照跑 + append 空 → 靜默清空 .claude/settings.json hooks。本測試只改 artifact 形狀、
// 同步重封 authenticity 鏈(corpus lock entry sha + BOM forkCorpusLockSha256),證明擋下它的是
// schema generation gate,不是 digest gate — F6 的前提正是「authentic 但看不懂」。
const sha256hex = (content) => createHash('sha256').update(content).digest('hex')
function resealSettingsHooks(newContent) {
  const npmFork = join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
  writeFileSync(join(npmFork, 'launchers/settings-hooks.json'), newContent)
  const corpusLockPath = join(npmFork, 'governance.lock')
  const corpusLock = JSON.parse(readFileSync(corpusLockPath, 'utf8'))
  for (const entry of corpusLock.entries) {
    if (entry.file === 'launchers/settings-hooks.json') entry.sha256 = sha256hex(newContent)
  }
  writeFileSync(corpusLockPath, JSON.stringify(corpusLock, null, 2))
  const bomPath = join(npmFork, 'consumer/lock.json')
  const bom = JSON.parse(readFileSync(bomPath, 'utf8'))
  bom.payload.forkCorpusLockSha256 = sha256hex(readFileSync(corpusLockPath))
  writeFileSync(bomPath, JSON.stringify(bom, null, 2))
}
for (const [generationLabel, artifact] of [
  ['old-generation direct hook map(pre-beta.96)', {
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/.claude/hooks/inject_fork_governance_preamble.sh"' }] }] },
    permissions: { allow: ['Bash(npm run *)'] },
  }],
  ['future-generation schemaVersion 2', {
    _generated: 'build-fork-governance.mjs',
    kind: 'provider-hook-merge-policies',
    schemaVersion: 2,
    sourceDigest: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    surfaces: {},
  }],
]) {
  buildSkelFixture(false)
  const settingsPath = join(SKEL, '.claude/settings.json')
  const settingsBefore = readFileSync(settingsPath, 'utf8')
  resealSettingsHooks(JSON.stringify(artifact, null, 2) + '\n')
  let threw = null
  try { authorizedRefresh(SKEL) } catch (e) { threw = e }
  const settingsAfter = readFileSync(settingsPath, 'utf8')
  const unchanged = settingsBefore === settingsAfter
  const migrationMessage = !!threw && /provider-hook-merge-policies/.test(String(threw.message)) && /sync-all/.test(String(threw.message))
  const hooksNotEmptied = JSON.stringify(JSON.parse(settingsAfter).hooks || {}).includes('my-own-hook.sh')
  if (!threw || !unchanged || !migrationMessage || !hooksNotEmptied) {
    skelResults.push(`  F6 schema gate(${generationLabel}): ❌ threw=${!!threw}/unchanged=${unchanged}/migrationMsg=${migrationMessage}/hooksKept=${hooksNotEmptied}(絕不可靜默清空 hooks)`); fail++
  } else skelResults.push(`  F6 schema gate(${generationLabel}): ✅ throw + 未寫檔 + 遷移指引`)
}
// F6 姊妹案例:corpus 存在但 settings-hooks.json 整個消失(另一世代搬家)→ 必 throw,不得靜默 skip
{
  buildSkelFixture(false)
  rmSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/launchers/settings-hooks.json'))
  let threw = null
  try { refreshLaunchers(SKEL, { dryRun: true }) } catch (e) { threw = e }
  if (!threw || !/sync-all/.test(String(threw.message))) {
    skelResults.push(`  F6 missing-policy gate: ❌ corpus 在但 settings-hooks.json 缺 → 應 throw 不 skip(threw=${!!threw})`); fail++
  } else skelResults.push('  F6 missing-policy gate: ✅ corpus 在 + policy 缺 → fail-closed throw(非靜默 skip)')
}
// F6 hook-artifact drift(單元層):canonical hook-config 的 hooks map 被另一世代搬走/改名 →
// merge 必 throw,不得把「map 缺席」當「零 hooks」寫出清空的 surface
{
  const forkManifest = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/fork/manifest.json'), 'utf8'))
  const refreshPolicy = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/ds-canonical/fork/launchers/settings-hooks.json'), 'utf8'))
  const validatedPolicy = validateCanonicalSettingsWiring(refreshPolicy, forkManifest)
  let threw = null
  try {
    mergeProviderHookSettings({
      settings: { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/governance/bin/inject_fork_governance_preamble.sh"' }] }] } },
      canonicalConfig: { schemaVersion: 99, hookRegistrations: { SessionStart: [] }, permissions: {} },
      policy: validatedPolicy.surfaces.claude,
      label: 'F6 drifted hook artifact',
    })
  } catch (e) { threw = e }
  if (!threw || !/does not understand/.test(String(threw.message))) {
    skelResults.push(`  F6 hook-artifact drift: ❌ canonical hooks map 缺仍靜默 merge(threw=${!!threw})`); fail++
  } else skelResults.push('  F6 hook-artifact drift: ✅ canonical hooks map 缺 → throw 不清空')
}
// 4f skill 送達(2026-06-18:C-prime 補 skill 送達 → fork 可叫用 /prototype;根治 root cause)
{
  buildSkelFixture(false)
  // user 自有非治理 skill(不得被 clobber)
  mkdirSync(join(SKEL, '.claude/skills/my-team-skill'), { recursive: true })
  writeFileSync(join(SKEL, '.claude/skills/my-team-skill/SKILL.md'), '---\nname: my-team-skill\n---\nmine')
  const r = authorizedRefresh(SKEL)
  const protoPath = join(SKEL, '.claude/skills/prototype/SKILL.md')
  const protoThere = existsSync(protoPath)
  const fmValid = protoThere && /^---[\s\S]*?\bname:\s*prototype\b[\s\S]*?^---/m.test(readFileSync(protoPath, 'utf8'))
  const forkManifest = JSON.parse(readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'), 'utf8'))
  const claudeSurface = forkManifest.providerSurfaces.claude
  const expectedClaudeSkillPaths = claudeSurface.skills.map((name) => `${claudeSurface.skillDestination}/${name}`)
  const reportedClaudeSkills = (r.providers?.claude?.installed || []).filter((path) => path.startsWith(`${claudeSurface.skillDestination}/`))
  const allSkillsReported = JSON.stringify(reportedClaudeSkills.sort()) === JSON.stringify(expectedClaudeSkillPaths.sort())
  const expectedSummarySkills = [...new Set(Object.values(forkManifest.providerSurfaces).flatMap((surface) => surface.skills || []))].sort()
  const skillSummaryReported = JSON.stringify((r.skills || []).sort()) === JSON.stringify(expectedSummarySkills)
  const noDropSkill = !existsSync(join(SKEL, '.claude/skills/design-system-audit')) // DROP 的 DS-internal 不得誤送
  const userSkillKept = existsSync(join(SKEL, '.claude/skills/my-team-skill/SKILL.md'))
  // clobber proof:竄改治理 skill → 再 refresh → 還原
  writeFileSync(protoPath, 'tampered')
  authorizedRefresh(SKEL)
  const reverted = existsSync(protoPath) && readFileSync(protoPath, 'utf8') !== 'tampered'
  // idempotent:第二次 refresh skill byte 不變
  const b = readFileSync(protoPath, 'utf8'); authorizedRefresh(SKEL); const idem = readFileSync(protoPath, 'utf8') === b
  if (!protoThere) { skelResults.push('  skill 送達: ❌ /prototype 未複製進 .claude/skills/'); fail++ }
  else if (!fmValid) { skelResults.push('  skill 送達: ❌ prototype SKILL.md frontmatter name 不合法(Claude Code 會靜默不載)'); fail++ }
  else if (!allSkillsReported || !skillSummaryReported) { skelResults.push(`  skill 送達: ❌ manifest 宣告 ${expectedClaudeSkillPaths.length} 個，provider report 實得 ${reportedClaudeSkills.length}，union summary=${skillSummaryReported}`); fail++ }
  else if (!noDropSkill) { skelResults.push('  skill 送達: ❌ DROP 的 DS-internal skill(design-system-audit)被誤送'); fail++ }
  else if (!userSkillKept) { skelResults.push('  skill 送達: ❌ clobber 了 user 自有 skill(my-team-skill)'); fail++ }
  else if (!reverted) { skelResults.push('  skill 送達: ❌ 竄改的治理 skill 沒被還原(clobber 失效)'); fail++ }
  else if (!idem) { skelResults.push('  skill 送達: ❌ 重跑 skill 內容變動(非冪等)'); fail++ }
  else skelResults.push(`  skill 送達: ✅ /prototype 等 ${expectedClaudeSkillPaths.length} skill 由 provider manifest 完整送達 + frontmatter 合法 + 無 DROP 誤送 + user skill 保留 + clobber 還原 + 冪等`)
}
// 4g committed scaffold == generated(drift lock:stale scaffold → CI 紅,同 ds-canonical/fork 一致)
{
  const genSkills = join(ROOT, 'packages/design-system/ds-canonical/fork/providers/claude/skills')
  const scaffoldSkills = join(ROOT, 'template/ds-product-template/.claude/skills')
  const drift = fixtureSnapshot(genSkills) !== fixtureSnapshot(scaffoldSkills)
  if (drift) { skelResults.push('  scaffold drift: ❌ template/.claude/skills ≠ fork/providers/claude/skills(重跑 build-fork-governance + commit)'); fail++ }
  else skelResults.push('  scaffold drift: ✅ committed Claude scaffold == provider projection(byte-equal)')
}
// 4h codex surface 送達(PNG P2.4b:sync-all 把 AGENTS.md / .codex/hooks.json / .agents/skills 裝進既有 fork root)
{
  buildSkelFixture(false)
  // user 自有 .agents skill(治理名以外,不得被 clobber)
  mkdirSync(join(SKEL, '.agents/skills/my-own-review'), { recursive: true })
  writeFileSync(join(SKEL, '.agents/skills/my-own-review/SKILL.md'), 'mine')
  mkdirSync(join(SKEL, 'governance'), { recursive: true })
  writeFileSync(join(SKEL, 'governance/overlay.md'), '# Product-owned policy\n')
  const r = authorizedRefresh(SKEL)
  const agentsMd = join(SKEL, 'AGENTS.md')
  const codexHooks = join(SKEL, '.codex/hooks.json')
  const codexPrototypeSkill = join(SKEL, '.agents/skills/prototype/SKILL.md')
  const governanceLock = join(SKEL, 'governance/lock.json')
  const governanceCheck = join(SKEL, 'scripts/governance-check.mjs')
  const forkManifest = JSON.parse(readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'), 'utf8'))
  const codexSurface = forkManifest.providerSurfaces.codex
  const expectedCodex = [codexSurface.hookDestination, ...codexSurface.skills.map((name) => `${codexSurface.skillDestination}/${name}`)]
  const corpusAgents = readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/AGENTS.md'), 'utf8')
  const created = existsSync(agentsMd) && existsSync(codexHooks) && existsSync(codexPrototypeSkill) && existsSync(governanceLock) && existsSync(governanceCheck) &&
    codexSurface.skills.every((name) => existsSync(join(SKEL, `${codexSurface.skillDestination}/${name}/SKILL.md`)))
  const reported = expectedCodex.length === (r.providers?.codex?.installed || []).length && expectedCodex.every((path) => (r.providers?.codex?.installed || []).includes(path))
  const codexPrototype = readFileSync(join(SKEL, '.agents/skills/prototype/SKILL.md'), 'utf8')
  const claudePrototype = readFileSync(join(SKEL, '.claude/skills/prototype/SKILL.md'), 'utf8')
  const stripProjectionProvenance = (body) => body.replace(
    /<!-- _generated: canonical provider skill projection; source:[^>]*; provider:[^>]*; do not edit this adapter view\. -->\r?\n/g,
    '',
  )
  const sharedSkillParity = stripProjectionProvenance(codexPrototype) === stripProjectionProvenance(claudePrototype) &&
    /provider: codex;/.test(codexPrototype) && /provider: claude;/.test(claudePrototype)
  const governanceReported = JSON.stringify((r.governance || []).sort()) === JSON.stringify(['AGENTS.md', 'governance/lock.json', 'governance/lock.schema.json', 'scripts/governance-check.mjs'])
  const corpusGovernanceLock = readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/lock.json'), 'utf8')
  const corpusGovernanceCheck = readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs'), 'utf8')
  writeFileSync(governanceLock, '{"tampered":true}\n')
  writeFileSync(governanceCheck, 'tampered\n')
  authorizedRefresh(SKEL)
  const governanceReverted = readFileSync(governanceLock, 'utf8') === corpusGovernanceLock &&
    readFileSync(governanceCheck, 'utf8') === corpusGovernanceCheck
  const userAgentsSkillKept = readFileSync(join(SKEL, '.agents/skills/my-own-review/SKILL.md'), 'utf8') === 'mine'
  // clobber proof:竄改 generated AGENTS.md(留 marker)→ 再 refresh → 還原 byte-equal corpus
  writeFileSync(agentsMd, '> stale generated by build-fork-governance.mjs\ntampered')
  authorizedRefresh(SKEL)
  const reverted = readFileSync(agentsMd, 'utf8') === corpusAgents
  // AGENTS.md 是 BOM-bound governance authority，無論 marker 都必須 clobber；product 只可放 overlay。
  writeFileSync(agentsMd, '# My own agents doc\n')
  const r2 = authorizedRefresh(SKEL)
  const unmanagedAgentsClobbered = readFileSync(agentsMd, 'utf8') === corpusAgents
  const managedAgentsReported = (r2.governance || []).includes('AGENTS.md')
  const overlayKept = readFileSync(join(SKEL, 'governance/overlay.md'), 'utf8') === '# Product-owned policy\n'
  // 還原 generated 後:冪等(重跑三檔 byte 不變)
  writeFileSync(agentsMd, corpusAgents)
  const b1 = readFileSync(agentsMd, 'utf8'); const b2 = readFileSync(codexHooks, 'utf8'); const b3 = readFileSync(codexPrototypeSkill, 'utf8')
  authorizedRefresh(SKEL)
  const idem = readFileSync(agentsMd, 'utf8') === b1 && readFileSync(codexHooks, 'utf8') === b2 && readFileSync(codexPrototypeSkill, 'utf8') === b3
  // dry-run(§15):刪 .codex → dryRun 報 would-install 但 disk 不寫
  rmSync(join(SKEL, '.codex'), { recursive: true, force: true })
  const rd = authorizedRefresh(SKEL, { dryRun: true })
  const dryOk = (rd.codex || []).includes('.codex/hooks.json') && !existsSync(codexHooks) && rd.dryRun === true
  if (!created || !reported) { skelResults.push(`  codex 送達: ❌ AGENTS.md/.codex/.agents 未全裝(created=${created} / reported=${(r.codex || []).join(',')})`); fail++ }
  else if (!sharedSkillParity) { skelResults.push('  codex 送達: ❌ prototype provider views 未保留同一 semantic body + 獨立 provenance'); fail++ }
  else if (!userAgentsSkillKept) { skelResults.push('  codex 送達: ❌ clobber 了 user 自有 .agents/skills(my-own-review)'); fail++ }
  else if (!reverted) { skelResults.push('  codex 送達: ❌ 竄改的 generated AGENTS.md 沒被還原(clobber 失效)'); fail++ }
  else if (!unmanagedAgentsClobbered || !managedAgentsReported || !overlayKept) { skelResults.push(`  codex 送達: ❌ immutable AGENTS/overlay 邊界失效(clobbered=${unmanagedAgentsClobbered} / reported=${managedAgentsReported} / overlay=${overlayKept})`); fail++ }
  else if (!idem) { skelResults.push('  codex 送達: ❌ 重跑內容變動(非冪等)'); fail++ }
  else if (!dryOk) { skelResults.push(`  codex 送達: ❌ dry-run 失契(codex=${(rd.codex || []).join(',')} / 寫了檔=${existsSync(codexHooks)})`); fail++ }
  else skelResults.push(`  codex 送達: ✅ bootstrap + ${codexSurface.skills.length} skills + immutable BOM 全裝；Claude/Codex parity + tamper restore + dry-run`)
}

// An attacker-controlled parent symlink must never redirect a managed copy outside the consumer.
// Exercise both the earliest provider surface and a later managed workflow destination.
for (const targetName of ['governance', '.claude', '.github']) {
  buildSkelFixture(false)
  const external = join(TEST_ROOT, `symlink-external-${targetName.replace(/^\./, '')}`)
  mkdirSync(external, { recursive: true })
  const canary = join(external, 'DO-NOT-TOUCH.txt')
  writeFileSync(canary, 'external canary')
  rmSync(join(SKEL, targetName), { recursive: true, force: true })
  symlinkSync(external, join(SKEL, targetName))
  let rejected = false
  try { authorizedRefresh(SKEL) } catch (error) { rejected = /symlink/.test(String(error?.message || error)) }
  const externalNames = readdirSync(external).sort()
  if (!rejected || readFileSync(canary, 'utf8') !== 'external canary' || externalNames.join(',') !== 'DO-NOT-TOUCH.txt') {
    skelResults.push(`  symlink containment(${targetName}): ❌ 未在 external mutation 前 fail closed`); fail++
  } else skelResults.push(`  symlink containment(${targetName}): ✅ parent symlink rejected; external canary unchanged`)
  rmSync(join(SKEL, targetName), { force: true })
  rmSync(external, { recursive: true, force: true })
}

// 5) codex surface(PNG P2.4:AGENTS.md / codex/hooks.json / product-role skill parity)
const codexResults = []
{
  const FORK_OUT = join(ROOT, 'packages/design-system/ds-canonical/fork')
  // 5a fork AGENTS.md:存在 + true product-role authority + installed canonical pointers;
  // DS-author-only release/preflight/local-tool instructions must never leak into consumers.
  const agentsPath = join(FORK_OUT, 'AGENTS.md')
  if (!existsSync(agentsPath)) { codexResults.push('  codex AGENTS.md: ❌ fork/AGENTS.md 不存在'); fail++ }
  else {
    const a = readFileSync(agentsPath, 'utf8')
    const productRole = a.includes('Product consumer AI governance') && a.includes('npm run governance:check')
    const installedPointers = a.includes('node_modules/@qijenchen/design-system/src/')
    const authorLeak = /release:preflight|npm publish|scripts\/tools\/codex-run-guarded\.mjs|check_file_size_budget\.sh|sync-governance-counters\.mjs/.test(a)
    const rootAgents = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')
    const authorityStart = '<!-- canonical-decision-authority:start -->'
    const authorityEnd = '<!-- canonical-decision-authority:end -->'
    const startOffset = rootAgents.indexOf(authorityStart)
    const endOffset = rootAgents.indexOf(authorityEnd)
    const authorityProjection = startOffset >= 0 && endOffset > startOffset
      ? rootAgents.slice(startOffset, endOffset + authorityEnd.length)
      : ''
    const productRoleSource = readFileSync(join(ROOT, 'scripts/fork-role-sources/AGENTS.product.md'), 'utf8')
    const projectionBound = authorityProjection.length > 0
      && rootAgents.lastIndexOf(authorityStart) === startOffset
      && rootAgents.lastIndexOf(authorityEnd) === endOffset
      && (a.split(authorityProjection).length - 1) === 1
      && (productRoleSource.split('<!-- canonical-decision-authority:inject -->').length - 1) === 1
      && !a.includes('<!-- canonical-decision-authority:inject -->')
    const corpusLock = JSON.parse(readFileSync(join(FORK_OUT, 'governance.lock'), 'utf8'))
    const instructionLock = corpusLock.entries.find((entry) => entry.file === 'common/instruction.md')
    const projectionProvenance = instructionLock?.source ===
      'scripts/fork-role-sources/AGENTS.product.md + AGENTS.md#canonical-decision-authority'
    if (!productRole || !installedPointers || authorLeak || !projectionBound || !projectionProvenance) {
      codexResults.push(`  codex AGENTS.md: ❌ product=${productRole} / installed=${installedPointers} / authorLeak=${authorLeak} / authorityProjection=${projectionBound} / provenance=${projectionProvenance}`); fail++
    } else codexResults.push('  codex AGENTS.md: ✅ product-role content + exact root Decision Authority projection + installed pointers + zero DS-author command leakage')
  }
  // 5b template committed AGENTS.md == fork/AGENTS.md(byte-equal;stale scaffold → 紅)
  const tplAgents = join(ROOT, 'template/ds-product-template/AGENTS.md')
  if (!existsSync(tplAgents) || readFileSync(tplAgents, 'utf8') !== readFileSync(agentsPath, 'utf8')) {
    codexResults.push('  template AGENTS.md: ❌ 缺檔或 ≠ fork/AGENTS.md(重跑 build-fork-governance + commit)'); fail++
  } else codexResults.push('  template AGENTS.md: ✅ committed scaffold == 生成物(byte-equal)')
  // 5c codex/hooks.json:可 parse + event wiring 與 Claude settings 同源 + 每 command 指向
  // provider-neutral shared adapter。兩 provider 因而進同一 dispatcher/manifest/corpus，不維護第二份 rule mapping。
  const hj = join(FORK_OUT, 'codex/hooks.json')
  if (!existsSync(hj)) { codexResults.push('  codex hooks.json: ❌ fork/codex/hooks.json 不存在'); fail++ }
  else {
    let parsed = null
    try { parsed = JSON.parse(readFileSync(hj, 'utf8')) } catch { /* parse fail ↓ */ }
    const eventCmds = parsed ? Object.entries(parsed.hooks || {}).flatMap(([event, groups]) => groups.flatMap((g) => (g.hooks || []).map((h) => [event, h.command || '']))) : []
    const cmds = eventCmds.map(([, command]) => command)
    const tplSettings = JSON.parse(readFileSync(join(ROOT, 'template/ds-product-template/.claude/settings.json'), 'utf8'))
    const expectedEvents = Object.keys(tplSettings.hooks || {}).sort()
    const actualEvents = Object.keys(parsed?.hooks || {}).sort()
    const launcherNames = cmds.map((c) => c.match(/governance\/bin\/([a-z0-9_-]+\.sh)/)?.[1]).filter(Boolean)
    const badPath = launcherNames.filter((name) => !existsSync(join(ROOT, 'template/ds-product-template/governance/bin', name)))
    const rootPinned = eventCmds.every(([event, command]) => {
      const launcher = command.match(/governance\/bin\/([a-z0-9_-]+\.sh) codex$/)?.[1]
      if (!launcher) return false
      const entry = `governance/bin/${launcher}`
      const expected = providerHookCommandLine(
        buildRepositoryHookLaunchArgv({ provider: CODEX_PROVIDER, event, entry, argv: ['/bin/bash', '--', entry, 'codex'] }))
      return command === expected
        && !/\$\(|bash\s+-lc|GOVERNANCE_PROJECT_DIR=|GOVERNANCE_PROVIDER=/.test(command)
    })
    const sameEvents = JSON.stringify(expectedEvents) === JSON.stringify(actualEvents)
    const manifestLaunchers = JSON.parse(readFileSync(join(FORK_OUT, 'manifest.json'), 'utf8')).codex.hooksJson || []
    const sameLaunchers = JSON.stringify([...new Set(launcherNames)].sort()) === JSON.stringify([...manifestLaunchers].sort())
    if (!parsed) { codexResults.push('  codex hooks.json: ❌ JSON parse fail'); fail++ }
    else if (!cmds.length || launcherNames.length !== cmds.length || badPath.length || !rootPinned || !sameEvents || !sameLaunchers) {
      codexResults.push(`  codex hooks.json: ❌ commands=${cmds.length} / unresolved=${badPath.length} / structured-relative=${rootPinned} / events=${sameEvents} / manifest=${sameLaunchers}`); fail++
    } else codexResults.push(`  codex hooks.json: ✅ ${actualEvents.length} events → fixed env-clean command / zero shell interpolation → governance/bin 的 ${manifestLaunchers.length} shared thin adapters`)
  }
  // 5c-bis The template's Claude settings are a generated view: `governance:generate` materializes
  // template/ds-product-template/.claude/settings.json from claude-settings-base.json (the claude
  // hookView in providers.json, listed by productProviderOutputs in scripts/gates/static/governance-build-graph.mjs;
  // a hand edit to its sandbox block is rewritten on the next generate), so it is never edited by hand.
  // This comment used to call it a canonical source that generate never rewrites — true when 5c-bis was
  // written, no longer true. The parity check still earns its place: the template once kept shipping
  // `enableWeakerNestedSandbox: false` after the policy flipped it to true, handing every new fork a
  // cloud session that dies before its first tool call. It reads the policy source rather than another
  // generated artifact, so a template that was not regenerated shows up as drift.
  const tplSandbox = JSON.parse(
    readFileSync(join(ROOT, 'template/ds-product-template/.claude/settings.json'), 'utf8'),
  ).sandbox
  const policySandbox = JSON.parse(
    readFileSync(join(ROOT, 'packages/design-system/ds-canonical/adapters/claude-settings-base.json'), 'utf8'),
  ).sandbox
  if (JSON.stringify(tplSandbox) !== JSON.stringify(policySandbox)) {
    codexResults.push('  template sandbox parity: ❌ template/.claude/settings.json 的 sandbox 段與 canonical policy(claude-settings-base.json)已分叉;template 那份是 governance:generate 從 claude-settings-base.json 生成的,跑 npm run governance:generate 重生(不准手改生成檔)'); fail++
  } else codexResults.push('  template sandbox parity: ✅ template settings.sandbox == canonical policy sandbox(deep-equal)')
  // 5d Product-role skill inventory must be provider-symmetric. The product-safe reviewer is
  // present for both providers while the DS-author canonical reviewer stays excluded.
  const codexIndependent = join(FORK_OUT, 'providers/codex/skills/independent-review/SKILL.md')
  const claudeIndependent = join(FORK_OUT, 'providers/claude/skills/independent-review/SKILL.md')
  const canonicalReviewers = [
    join(FORK_OUT, 'providers/codex/skills/canonical-reviewer/SKILL.md'),
    join(FORK_OUT, 'providers/claude/skills/canonical-reviewer/SKILL.md'),
  ]
  const surfaceManifest = JSON.parse(readFileSync(join(FORK_OUT, 'manifest.json'), 'utf8')).providerSurfaces
  const claudeProductSkills = surfaceManifest.claude.skills || []
  const codexProductSkills = surfaceManifest.codex.skills || []
  const symmetricProductSkills = JSON.stringify(claudeProductSkills) === JSON.stringify(codexProductSkills)
  const productReviewerPresent = existsSync(codexIndependent) && existsSync(claudeIndependent)
  const authorReviewerAbsent = canonicalReviewers.every((path) => !existsSync(path))
  const reviewerRoleSafe = productReviewerPresent
    && [codexIndependent, claudeIndependent].every((path) => {
      const body = readFileSync(path, 'utf8')
      return body.includes('targetCertificationContract: exact-provider-runtime-surface-role-target-v1')
        && body.includes('reviewMutation: read-only')
        && body.includes('never acquire DS-author, release, or mutation authority')
    })
  if (!reviewerRoleSafe || !authorReviewerAbsent || !symmetricProductSkills) {
    codexResults.push(`  product skill role boundary: ❌ product-review=${productReviewerPresent}/${reviewerRoleSafe} / author-review-absent=${authorReviewerAbsent} / provider parity=${symmetricProductSkills}`); fail++
  } else codexResults.push('  product skill role boundary: ✅ Claude/Codex independent-review parity; read-only/certified-target contract; DS-author reviewer excluded')
  // Product-role rewriting must not treat a `.sh` substring inside a hostname
  // as a shell-hook reference. This previously changed
  // `polaris.shopify.com` into `the installed immutable governance
  // checkeropify.com` in every Claude/Codex product skill projection.
  const benchmarkCopies = [
    join(FORK_OUT, 'skills/prototype/references/benchmark-sources.md'),
    join(FORK_OUT, 'providers/claude/skills/prototype/references/benchmark-sources.md'),
    join(FORK_OUT, 'providers/codex/skills/prototype/references/benchmark-sources.md'),
    join(ROOT, 'template/ds-product-template/.claude/skills/prototype/references/benchmark-sources.md'),
    join(ROOT, 'template/ds-product-template/.agents/skills/prototype/references/benchmark-sources.md'),
  ]
  const hostnamePreserved = benchmarkCopies.every((path) => existsSync(path)
    && readFileSync(path, 'utf8').includes('polaris.shopify.com')
    && !readFileSync(path, 'utf8').includes('checkeropify.com'))
  if (!hostnamePreserved) { codexResults.push('  skill prose integrity: ❌ product projection corrupted a non-hook hostname'); fail++ }
  else codexResults.push('  skill prose integrity: ✅ hook rewriting preserves ordinary hostnames across shared/Claude/Codex views')
}

// 6) Retire-Claude dependency closure. Removing the entire Claude discovery/runtime surface must
// not remove any byte or path needed by Codex. This is stronger than checking config strings: the
// post-retirement Codex dispatcher must still execute the shared corpus and block a real violation.
{
  buildSkelFixture(false)
  mkdirSync(join(SKEL, 'apps/demo/src'), { recursive: true })
  writeFileSync(join(SKEL, 'apps/demo/src/App.tsx'), 'export const App = () => null\n')
  execFileSync('git', ['init', '-q'], { cwd: SKEL, stdio: 'pipe' })
  authorizedRefresh(SKEL)
  const forkManifest = JSON.parse(readFileSync(join(SKEL, 'node_modules/@qijenchen/design-system/ds-canonical/fork/manifest.json'), 'utf8'))
  const codexConfig = JSON.parse(readFileSync(join(SKEL, '.codex/hooks.json'), 'utf8'))
  const commands = Object.values(codexConfig.hooks || {}).flatMap((groups) => groups.flatMap((group) => (group.hooks || []).map((hook) => hook.command || '')))
  const launcherDestination = forkManifest.consumer.launcherDestination
  const sharedOwnedByProvider = Object.entries(forkManifest.providerSurfaces).some(([, surface]) =>
    (surface.managedSurfaces || []).some((managed) => managed.path === launcherDestination || managed.path.startsWith(`${launcherDestination}/`)))
  const codexDependsOnClaude = commands.some((command) => command.includes('/.claude/'))
  const neutralLauncherCommands = new Set((forkManifest.codex.hooksJson || []).flatMap((name) => {
    const entry = `${launcherDestination}/${name}`
    return Object.keys(codexConfig.hooks || {}).map((event) => providerHookCommandLine(
      buildRepositoryHookLaunchArgv({ provider: CODEX_PROVIDER, event, entry, argv: ['/bin/bash', '--', entry, 'codex'] })))
  }))
  const codexUsesNeutral = commands.length > 0 && commands.every((command) => neutralLauncherCommands.has(command))
  rmSync(join(SKEL, '.claude'), { recursive: true, force: true })
  const runCodex = (payload) => spawnSync('bash', ['--', join(SKEL, launcherDestination, 'fork-governance-dispatcher.sh')], {
    input: JSON.stringify(payload), encoding: 'utf8', cwd: SKEL,
    env: childEnvironment({ GOVERNANCE_PROVIDER: 'codex', GOVERNANCE_PROJECT_DIR: SKEL }),
  })
  const clean = runCodex({
    event: 'PostToolUse',
    tool: 'apply_patch',
    tool_input: {
      command: '*** Begin Patch\n*** Update File: apps/demo/src/App.tsx\n@@\n-export const App = () => null\n+export const Clean = () => null\n*** End Patch',
    },
  })
  const violation = runCodex({
    event: 'PostToolUse', tool: 'apply_patch',
    tool_input: {
      command: '*** Begin Patch\n*** Update File: apps/demo/src/App.tsx\n@@\n-export const App = () => null\n+export const X=()=><table><thead><th>a</th></thead></table>\n*** End Patch',
    },
  })
  const claudeStillAbsent = !existsSync(join(SKEL, '.claude'))
  if (sharedOwnedByProvider || codexDependsOnClaude || !codexUsesNeutral || clean.status !== 0 || violation.status !== 2 || !claudeStillAbsent) {
    codexResults.push(`  retire-Claude closure: ❌ sharedOwned=${sharedOwnedByProvider}/claudeDependency=${codexDependsOnClaude}/neutral=${codexUsesNeutral}/clean=${clean.status}/violation=${violation.status}/claudeAbsent=${claudeStillAbsent}; clean-stderr=${JSON.stringify((clean.stderr || '').trim())}`); fail++
  } else codexResults.push('  retire-Claude closure: ✅ 刪除整個 .claude 後，Codex 仍由 governance/bin 執行同一 corpus（clean pass / violation block）')
}

// 7) fork 治理鏈缺件時,consumer 已安裝的 hard gate 必須指名(2026-11-21)。
// 這是 dim 58 的擋點:SessionStart launcher 只提醒、不擋;擋的是 fork/consumer/governance-check.mjs
// (npm run governance:check,setup:all 經 scripts/setup-governance.mjs 也會跑)。夾具用跟發布同一支
// build-published-template-mirror.mjs 造出來的 template fork。判定只看「拿掉 → 出現、還原 → 消失」那一條
// 診斷:同一份夾具在不同機器上可能另有與本題無關的診斷(例如沙箱裡沒有封閉工具組),不拿整體 ok 當判準。
const chainResults = []
{
  const MIRROR = join(TEST_ROOT, 'consumer-mirror')
  const build = spawnSync(process.execPath, ['--', join(ROOT, 'scripts/tools/build-published-template-mirror.mjs'), `--out=${MIRROR}`], {
    cwd: ROOT, encoding: 'utf8', env: childEnvironment(),
  })
  if (build.status !== 0) {
    chainResults.push(`  mirror build: ❌ exit ${build.status}:${(build.stderr || build.stdout || '').trim().slice(0, 400)}`); fail++
  } else {
    const installedDs = join(MIRROR, 'node_modules/@qijenchen/design-system')
    const installedSb = join(MIRROR, 'node_modules/@qijenchen/storybook-config')
    mkdirSync(installedDs, { recursive: true })
    mkdirSync(installedSb, { recursive: true })
    copyFileSync(join(ROOT, 'packages/design-system/package.json'), join(installedDs, 'package.json'))
    cpSync(join(ROOT, 'packages/design-system/ds-canonical'), join(installedDs, 'ds-canonical'), { recursive: true })
    installShippedTokenFiles(installedDs)
    copyFileSync(join(ROOT, 'packages/storybook-config/package.json'), join(installedSb, 'package.json'))
    const checker = join(installedDs, 'ds-canonical/fork/consumer/governance-check.mjs')
    const diagnostics = (label) => {
      const run = spawnSync(process.execPath, ['--', checker, '--repo', MIRROR, '--json', '--hooks-off'], {
        cwd: ROOT, encoding: 'utf8', env: childEnvironment(),
      })
      try {
        const report = JSON.parse(run.stdout)
        return { status: run.status, rows: report.diagnostics.map((item) => `${item.ruleId} ${item.message}`) }
      } catch {
        chainResults.push(`  ${label}: ❌ checker 沒有輸出可解析的 JSON(exit=${run.status}):${(run.stderr || run.stdout || '').trim().slice(0, 300)}`); fail++
        return null
      }
    }
    const pair = ({ label, target, signature }) => {
      const hits = (result) => result.rows.filter((row) => row.startsWith(`${signature.ruleId} `) && row.includes(signature.text))
      const baseline = diagnostics(`${label}(現況)`)
      if (!baseline) return
      const bytes = readFileSync(target)
      rmSync(target)
      let missing
      try { missing = diagnostics(`${label}(拿掉)`) } finally { writeFileSync(target, bytes) }
      const restored = diagnostics(`${label}(還原)`)
      if (!missing || !restored) return
      if (hits(baseline).length !== 0) {
        chainResults.push(`  ${label}: ❌ 現況就已經報 ${signature.ruleId}(夾具不乾淨,對照組無效):${hits(baseline).join(' / ')}`); fail++
      } else if (missing.status === 0 || hits(missing).length === 0) {
        chainResults.push(`  ${label}: ❌ 拿掉之後 checker 沒有指名(exit=${missing.status};要的是 ${signature.ruleId} 含「${signature.text}」)`); fail++
      } else if (hits(restored).length !== 0) {
        chainResults.push(`  ${label}: ❌ 還原之後 ${signature.ruleId} 沒有消失`); fail++
      } else {
        chainResults.push(`  ${label}: ✅ 現況不報 / 拿掉 → ${signature.ruleId}「${signature.text}」 / 還原 → 消失`)
      }
    }
    pair({
      label: 'committed dispatcher 缺',
      target: join(MIRROR, 'governance/bin/fork-governance-dispatcher.sh'),
      signature: { ruleId: 'GOV-ADAPTER-005', text: 'shared thin adapter drift: fork-governance-dispatcher.sh' },
    })
    pair({
      label: 'installed fork manifest 缺',
      target: join(installedDs, 'ds-canonical/fork/manifest.json'),
      signature: { ruleId: 'GOV-CORPUS-001', text: 'fork/manifest.json missing' },
    })

    // BL-138(2026-12-03):巢狀子專案的建置輸出(apps/<app>/<子專案>/dist)。git 證明整個資料夾未追蹤且被 .gitignore
    // 忽略 → 不進原始碼集合;同一個檔一旦追蹤中 → 照收(取什麼資料夾名都躲不掉)。夾具放在上面兩題之後才 git init,
    // 不影響上面兩題的判定基礎。
    // 量的是 checker 證據裡的 sourceInventory.files(重播逐檔走的就是這個集合,governance-check.mjs `collectSourceFiles`):
    // 這份夾具沒有 package-lock / 執行期合約,checker 不會走到逐檔重播(實測:追蹤中的一般違規檔也沒有 GOV-CONTENT 列),
    // 所以不拿 GOV-CONTENT 列當判準 —— 那在這裡永遠是 0 筆,會把「沒量到」讀成「沒掃」。
    const appName = readdirSync(join(MIRROR, 'apps')).sort().find((name) => existsSync(join(MIRROR, 'apps', name, 'package.json')))
    const nestedRel = `apps/${appName}/nested-project/dist/NestedOutput.tsx`
    const nestedFile = join(MIRROR, nestedRel)
    const git = (...args) => spawnSync('git', ['-c', 'core.fsmonitor=false', '-c', 'user.name=fork-test', '-c', 'user.email=fork-test@invalid', '-c', 'commit.gpgsign=false', ...args], {
      cwd: MIRROR, encoding: 'utf8', env: childEnvironment(),
    })
    // checker 要求 --repo 就是 git 頂層本身(realpath 相同);TEST_ROOT 在 /tmp(macOS 是 /private/tmp 的連結)底下,
    // 這一題以 realpath 跑,否則 git 未就緒、巢狀判定根本沒機會執行(綠面會是假的)。
    const realMirror = realpathSync(MIRROR)
    const sourceCount = (label) => {
      const run = spawnSync(process.execPath, ['--', checker, '--repo', realMirror, '--json', '--hooks-off'], {
        cwd: ROOT, encoding: 'utf8', env: childEnvironment(),
      })
      try {
        const report = JSON.parse(run.stdout)
        return {
          files: report.evidence?.sourceInventory?.files,
          gitNotReady: report.diagnostics.filter((item) => item.ruleId === 'GOV-INVENTORY-001').map((item) => item.message),
        }
      } catch {
        chainResults.push(`  ${label}: ❌ checker 沒有輸出可解析的 JSON(exit=${run.status}):${(run.stderr || run.stdout || '').trim().slice(0, 300)}`); fail++
        return null
      }
    }
    const prepared = appName && [git('init', '-q'), git('add', '-A'), git('commit', '-q', '-m', 'fixture')].every((step) => step.status === 0)
    if (!prepared) {
      chainResults.push(`  巢狀建置輸出(BL-138): ❌ 夾具準備失敗(app=${appName || '無'})`); fail++
    } else if (!readFileSync(join(MIRROR, '.gitignore'), 'utf8').split(/\r?\n/).includes('dist/')) {
      chainResults.push('  巢狀建置輸出(BL-138): ❌ 範本 .gitignore 沒有 dist/(夾具前提不成立,對照組無效)'); fail++
    } else {
      const before = sourceCount('巢狀建置輸出(寫入前)')
      mkdirSync(dirname(nestedFile), { recursive: true })
      writeFileSync(nestedFile, 'export const NestedOutput = 1\n')
      const ignored = sourceCount('巢狀建置輸出(未追蹤且被忽略)')
      const tracked = git('add', '-f', nestedRel).status === 0 ? sourceCount('巢狀建置輸出(追蹤中)') : null
      if (!before || !ignored || !tracked) {
        chainResults.push('  巢狀建置輸出(BL-138): ❌ checker 沒跑完(見上)'); fail++
      } else if ([before, ignored, tracked].some((result) => result.gitNotReady.length || !Number.isInteger(result.files))) {
        chainResults.push(`  巢狀建置輸出(BL-138): ❌ checker 判 git 未就緒或沒有 sourceInventory = 儀器失效:${[before, ignored, tracked].flatMap((result) => result.gitNotReady).join(' / ') || 'sourceInventory.files 缺'}`); fail++
      } else if (ignored.files !== before.files) {
        chainResults.push(`  巢狀建置輸出(BL-138): ❌ 未追蹤且被忽略的巢狀 dist 仍進了原始碼集合(${before.files} → ${ignored.files})`); fail++
      } else if (tracked.files !== before.files + 1) {
        chainResults.push(`  巢狀建置輸出(BL-138): ❌ 同一個檔追蹤中卻沒進原始碼集合(${before.files} → ${tracked.files};綠面可能只是沒掃到,對照組無效)`); fail++
      } else {
        chainResults.push(`  巢狀建置輸出(BL-138): ✅ 原始碼集合 ${before.files} 檔 / 寫入未追蹤且被忽略的巢狀 dist → ${ignored.files} / 同一個檔追蹤中 → ${tracked.files}`)
      }
    }
  }
}

// ── 出貨面指到的 DS 文件，使用端要跑得起來(0.1.0-beta.167 S1;判定 = build-fork-governance.mjs findConsumerUnrunnableLines,
//    在 governance:generate / --check 的 assertConsumerRoleSurface 擋)。兩面:造一個違規 → 紅並指名 檔:行;
//    同一行加「DS repo 專用」或改成範本有的指令 → 綠;再用真實 repo 的接線(checkShippedDsDocuments)跑一次兩面。──
const consumerDocResults = []
{
  const {
    DS_REPO_ONLY_MARK, PENDING_CONSUMER_POINTERS, checkShippedDsDocuments, findConsumerUnrunnableLines, localizeForkSkillPointers,
    rewriteForkHookMessagePaths, GENERATED_HEADER, retargetSkillEntryPointers, skillFileOf, skillRootOf, markedSpans, pathGlobRegExp, managedMarkdownSurfaces,
  } = await import('../generators/build-fork-governance.mjs')
  const { markdownRange } = await import('../lib/implements-trace.mjs')
  const record = (label, ok, detail = '') => {
    consumerDocResults.push(`  ${label}: ${ok ? '✅' : '❌'}${detail ? ` ${detail}` : ''}`)
    if (!ok) fail++
  }
  const TARGET = 'ds-canonical/rules/demo.md'
  const targetBody = (line2) => `# 段甲\n${line2}\n# 段乙\n閘 \`scripts/gates/static/demo-invariant.mjs\`\n`
  const run = ({ pointer = `\`node_modules/@qijenchen/design-system/${TARGET}\`「段甲」`, line2 = '跑 `npm run release:status` 看結果', pending = [], exists = true } = {}) =>
    findConsumerUnrunnableLines({
      surfaces: [{ rel: '.claude/skills/demo/SKILL.md', body: `# demo\n- 照 ${pointer} 做\n` }],
      readTarget: (target) => (exists && target === TARGET ? targetBody(line2) : null),
      dsRepoHas: (path) => ['scripts/gates/static/demo-invariant.mjs', 'scripts/gates/static'].includes(path),
      consumerHas: () => false,
      templateScripts: new Set(['build', 'governance:check']),
      pending,
      sectionRange: markdownRange,
    })
  const red = run()
  record('違規(段甲寫了範本沒有的 npm run release:status)→ 紅並指名 檔:行',
    red.length === 1 && red[0].startsWith(`packages/design-system/${TARGET}:2 `) && red[0].includes('npm run release:status') && red[0].includes('.claude/skills/demo/SKILL.md:2'), red.join(' | '))
  const marked = run({ line2: `跑 \`npm run release:status\` 看結果(${DS_REPO_ONLY_MARK};使用端本機跑 \`npm run governance:check\`)` })
  record('同一行加「DS repo 專用」→ 綠', marked.length === 0, marked.join(' | '))
  const replaced = run({ line2: '跑 `npm run governance:check` 看結果' })
  record('改成範本有的指令 → 綠', replaced.length === 0, replaced.join(' | '))
  const wholeFile = run({ pointer: `\`node_modules/@qijenchen/design-system/${TARGET}\``, line2: '跑 `npm run build` 看結果' })
  record('沒點名段落 → 整份檔都看(段乙的 DS 閘路徑紅)', wholeFile.length === 1 && wholeFile[0].startsWith(`packages/design-system/${TARGET}:4 `), wholeFile.join(' | '))
  const surfaceMarked = run({ pointer: `\`node_modules/@qijenchen/design-system/${TARGET}\`(${DS_REPO_ONLY_MARK};使用端照本檔做)` })
  record('出貨面那一行自己寫了「DS repo 專用」→ 不跟這個指標', surfaceMarked.length === 0, surfaceMarked.join(' | '))
  const traceOnly = run({ pointer: `<!-- @implements node_modules/@qijenchen/design-system/${TARGET}#段甲 「x」 -->` })
  record('@implements 追溯註解不算讀檔指示', traceOnly.length === 0, traceOnly.join(' | '))
  const missing = run({ exists: false })
  record('指到套件裡沒有的檔 → 紅', missing.length === 1 && missing[0].includes('套件裡沒有這個檔'), missing.join(' | '))
  const held = run({ pending: [{ surface: 'demo/SKILL.md', target: TARGET, owner: '測試' }] })
  record('別包正在改的指標(pending)→ 先不跟', held.length === 0, held.join(' | '))
  const stale = run({ pointer: '`node_modules/@qijenchen/design-system/ds-canonical/rules/other.md`', pending: [{ surface: 'demo/SKILL.md', target: TARGET, owner: '測試' }] })
  record('pending 那一筆已不存在 → 紅(只准縮)', stale.some((item) => item.includes('待別包修的指標已不存在')), stale.join(' | '))
  // 出貨技能本身的行(BL-563):同一套判定;產生器的出處檔頭與技能自己資料夾裡的相對路徑不算
  const runSelf = (line, { own = false } = {}) => findConsumerUnrunnableLines({
    surfaces: [{ rel: '.claude/skills/demo/SKILL.md', body: `# demo\n${line}\n`, skillRoot: '/fixture/.claude/skills/demo' }],
    readTarget: () => null,
    dsRepoHas: (path) => ['scripts/lib/demo-evidence.mjs', 'scripts/tests'].includes(path),
    consumerHas: () => false,
    templateScripts: new Set(['build', 'governance:check']),
    sectionRange: markdownRange,
    surfaceHas: (surface, path) => own && surface.skillRoot === '/fixture/.claude/skills/demo' && path === 'scripts/tests',
  })
  const selfRed = runSelf('寫入前先跑 `node scripts/lib/demo-evidence.mjs --prepare-file`')
  record('出貨技能本身寫了使用端沒有的 DS 腳本 → 紅並指名技能的 檔:行',
    selfRed.length === 1 && selfRed[0].startsWith('.claude/skills/demo/SKILL.md:2 ') && selfRed[0].includes('scripts/lib/demo-evidence.mjs') && selfRed[0].includes('出貨技能本身'), selfRed.join(' | '))
  const selfMarked = runSelf(`寫入前先跑 \`node scripts/lib/demo-evidence.mjs --prepare-file\`(${DS_REPO_ONLY_MARK};使用端改用 \`git rev-parse --absolute-git-dir\`)`)
  record('技能本身那一行標「DS repo 專用」→ 綠', selfMarked.length === 0, selfMarked.join(' | '))
  const selfNpm = runSelf('跑 `npm run release:status`')
  record('技能本身寫了範本沒有的 npm run → 紅', selfNpm.length === 1 && selfNpm[0].includes('npm run release:status'), selfNpm.join(' | '))
  const header = runSelf('<!-- _generated: canonical provider skill projection; source: scripts/lib/demo-evidence.mjs; do not edit this provider view. -->')
  const headerUnwrapped = runSelf('_generated: canonical provider skill projection; source: scripts/lib/demo-evidence.mjs; do not edit this provider view.')
  record('產生器的出處檔頭(整行 <!-- _generated: … -->)不算;拿掉註解外殼的同一句 → 紅', header.length === 0 && headerUnwrapped.length === 1, `${header.join(' | ')} / ${headerUnwrapped.length}`)
  const binding = runSelf('<!-- provider-binding: profile=x; provider=claude; evidence=scripts/lib/demo-evidence.mjs -->')
  record('產生器的 provider-binding 檔頭不算', binding.length === 0, binding.join(' | '))
  const ownGreen = runSelf('| `scripts/tests/` | 工具自測', { own: true })
  const ownRed = runSelf('| `scripts/tests/` | 工具自測')
  record('技能自己資料夾裡有的相對路徑不算;同一個路徑技能資料夾沒有 → 紅', ownGreen.length === 0 && ownRed.length === 1 && ownRed[0].includes('scripts/tests/'), `${ownGreen.join(' | ')} / ${ownRed.join(' | ')}`)
  // BL-564(0.1.0-beta.168):「DS repo 專用」只放過它所在的那一段指令(markedSpans);認得 ./、generated/ 等頂層資料夾、
  // 萬用字元整串比對、不帶 node_modules 的套件指標、.cjs / .py 指標、npm run-script。改前(整行 includes / 舊正規式)下面標「改前綠」的格都不紅。
  const runSeg = (line, extra = {}) => findConsumerUnrunnableLines({
    surfaces: [{ rel: '.claude/skills/demo/SKILL.md', body: `# demo\n${line}\n` }],
    readTarget: () => null,
    dsRepoHas: (path) => ['scripts/lib/demo-evidence.mjs', 'scripts/lib', 'generated/governance', 'apps/template'].includes(path),
    consumerHas: () => false,
    templateScripts: new Set(['build', 'governance:check']),
    sectionRange: markdownRange,
    ...extra,
  })
  const segRed = runSeg(`跑 \`npm run release:status\`(${DS_REPO_ONLY_MARK})再跑 \`npm run hooks:test\``)
  record('一行兩個指令、記號只標在前一個 → 後一個紅並指名(改前整行放過)', segRed.length === 1 && segRed[0].includes('npm run hooks:test') && !segRed[0].includes('release:status'), segRed.join(' | '))
  const segBefore = runSeg(`跑 \`npm run hooks:test\` 再跑 \`npm run release:status\`(${DS_REPO_ONLY_MARK})`)
  record('記號標在後一個 → 只放過最近的那一個,前一個紅(改前整行放過)', segBefore.length === 1 && segBefore[0].includes('npm run hooks:test'), segBefore.join(' | '))
  const segAlt = runSeg(`跑 \`npm run release:status\`(${DS_REPO_ONLY_MARK};使用端跑 \`npm run hooks:test\`)`)
  record('括號裡分號後給使用端的替代做法照判(替代做法使用端也沒有 → 紅)', segAlt.length === 1 && segAlt[0].includes('npm run hooks:test'), segAlt.join(' | '))
  const segLabel = runSeg(`The surviving surfaces (${DS_REPO_ONLY_MARK}) are \`scripts/lib/demo-evidence.mjs\` and \`npm run release:status\`. Product reviewers never run them.`)
  const segBack = runSeg(`版本判斷 \`scripts/lib/demo-evidence.mjs\`、\`npm run release:status\`。這些閘是 ${DS_REPO_ONLY_MARK};使用端跑 \`npm run governance:check\`。`)
  const segInner = runSeg(`\`apps/**\`(create-app 產物;${DS_REPO_ONLY_MARK}:DS repo 自家的 \`apps/template\` 也算)`)
  record('標在主詞上(後面整句)、回指(「這些閘是 DS repo 專用」)、記號後同一段的 DS 說明 → 綠', segLabel.length === 0 && segBack.length === 0 && segInner.length === 0, [...segLabel, ...segBack, ...segInner].join(' | '))
  record('markedSpans:記號在括號裡、前面有指令 → 從那個指令到括號收起',
    JSON.stringify(markedSpans('跑 `a`(DS repo 專用)再跑 `b`', [2])) === JSON.stringify([[2, 17]]))
  const dotSlash = runSeg('跑 `node ./scripts/lib/demo-evidence.mjs`')
  const generatedDir = runSeg('計數住 `generated/governance`')
  const runScript = runSeg('跑 `npm run-script release:status`')
  record('認得 ./scripts、generated/ 頂層資料夾、npm run-script(改前三格都綠)',
    dotSlash.length === 1 && dotSlash[0].includes('scripts/lib/demo-evidence.mjs') && generatedDir.length === 1 && runScript.length === 1 && runScript[0].includes('release:status'),
    [...dotSlash, ...generatedDir, ...runScript].join(' | '))
  const globRed = runSeg('跑 `scripts/**/demo-*.mjs`', { dsRepoMatches: (glob) => pathGlobRegExp(glob).test('scripts/lib/demo-evidence.mjs'), consumerMatches: () => false })
  const globGreen = runSeg('跑 `scripts/**/demo-*.mjs`', { dsRepoMatches: () => true, consumerMatches: (glob) => pathGlobRegExp(glob).test('scripts/demo-x.mjs') })
  const layout = runSeg('放在 `apps/**` 或 `scripts/`', { dsRepoMatches: () => true, consumerMatches: () => false })
  record('萬用字元整串比對:DS 有符合、使用端沒有 → 紅(改前只看萬用字元前一段 scripts、不判);使用端有符合 → 綠;只寫資料夾(apps/**、scripts/)= 版面描述不判',
    globRed.length === 1 && globRed[0].includes('scripts/**/demo-*.mjs') && globGreen.length === 0 && layout.length === 0, [...globRed, ...globGreen, ...layout].join(' | '))
  const twoFiles = (glob) => ['scripts/gates/demo.mjs', 'scripts/gates/static/demo.mjs'].some((path) => pathGlobRegExp(glob).test(path))
  const folderRed = runSeg('看 `scripts/gates/**`', { dsRepoMatches: twoFiles, consumerMatches: () => false })
  const folderGreen = runSeg('看 `scripts/gates/**`', { dsRepoMatches: () => true, consumerMatches: twoFiles })
  const folderNear = runSeg('看 `scripts/gate/**`', { dsRepoMatches: twoFiles, consumerMatches: () => false })
  record('點名整個資料夾(** 收尾)= 底下每一支檔:DS 有、使用端沒有 → 紅(改前一支都對不到、一律放過);使用端有 → 綠;名字只像一半的資料夾 → 綠',
    folderRed.length === 1 && folderRed[0].includes('scripts/gates/**') && folderGreen.length === 0 && folderNear.length === 0, [...folderRed, ...folderGreen, ...folderNear].join(' | '))
  record('pathGlobRegExp:** 跨資料夾、* 不跨、{a,b} 擇一',
    pathGlobRegExp('scripts/**/test-*.mjs').test('scripts/tests/gates/test-x.mjs') && !pathGlobRegExp('scripts/*.mjs').test('scripts/lib/x.mjs')
      && pathGlobRegExp('infra/{a,b}/*.png').test('infra/b/x.png') && !pathGlobRegExp('infra/{a,b}/*.png').test('infra/c/x.png'))
  const bare = findConsumerUnrunnableLines({
    surfaces: [{ rel: '.claude/skills/demo/SKILL.md', body: `照 \`@qijenchen/design-system/${TARGET}\`「段甲」做;腳本 \`node_modules/@qijenchen/design-system/ds-canonical/skills/demo/scripts/run.py\`\n` }],
    readTarget: (target) => (target === TARGET ? targetBody('跑 `npm run release:status` 看結果') : null),
    dsRepoHas: () => false, consumerHas: () => false, templateScripts: new Set(['build']), sectionRange: markdownRange,
  })
  record('不帶 node_modules 的套件指標照跟(段甲的 release:status 紅);.py 指標指到套件裡沒有的檔 → 紅(改前兩格都不認)',
    bare.some((item) => item.startsWith(`packages/design-system/${TARGET}:2 `) && item.includes('release:status')) && bare.some((item) => item.includes('scripts/run.py') && item.includes('套件裡沒有這個檔')), bare.join(' | '))
  record('技能資料夾 = base 底下第一個 skills/<名>(fork codex 是 agents/skills/<名>)',
    skillRootOf('/t/.claude/skills', '/t/.claude/skills/x/references/y.md') === '/t/.claude/skills/x'
      && skillRootOf('/c/codex', '/c/codex/agents/skills/z/SKILL.md') === '/c/codex/agents/skills/z'
      && skillRootOf('/t/.claude/skills', '/t/.claude/skills/README.md') === null)
  // 同族(M37:檔名 ≠ 身分):待別包修的名單與技能互指不綁 provider 的入口檔名(future provider 的入口檔叫 WORKFLOW.md)
  record('技能身分 = <技能>/<技能內路徑>,provider 入口檔一律寫成 SKILL.md',
    skillFileOf('/t/.future/skills/demo', '/t/.future/skills/demo/WORKFLOW.md', 'WORKFLOW.md') === 'demo/SKILL.md'
      && skillFileOf('/t/.future/skills/demo', '/t/.future/skills/demo/references/a.md', 'WORKFLOW.md') === 'demo/references/a.md'
      && skillFileOf(null, '/t/x.md') === null)
  const runEntry = (surface) => findConsumerUnrunnableLines({
    surfaces: [surface],
    readTarget: (target) => (target === TARGET ? targetBody('跑 `npm run release:status` 看結果') : null),
    dsRepoHas: (path) => path === 'scripts/lib/demo-evidence.mjs',
    consumerHas: () => false,
    templateScripts: new Set(['build']),
    pending: [{ surface: 'demo/SKILL.md', target: TARGET, owner: '測試' }],
    sectionRange: markdownRange,
  })
  const futureBody = `流程照 \`node_modules/@qijenchen/design-system/${TARGET}\`\n`
  const futureHeld = runEntry({ rel: '.future-provider/skills/demo/WORKFLOW.md', body: futureBody, skillFile: 'demo/SKILL.md' })
  const futureByName = runEntry({ rel: '.future-provider/skills/demo/WORKFLOW.md', body: futureBody })
  record('待別包修的名單照技能身分比對:入口檔叫 WORKFLOW.md 也算同一支(只比路徑結尾的 SKILL.md → 紅,M37 對照組)',
    futureHeld.length === 0 && futureByName.length > 0, `${futureHeld.join(' | ')} / ${futureByName.length}`)
  const runLink = (line, exists) => findConsumerUnrunnableLines({
    surfaces: [{ rel: '.future-provider/skills/demo/WORKFLOW.md', body: `${line}\n` }],
    readTarget: () => null, dsRepoHas: () => false, consumerHas: () => false, templateScripts: new Set(),
    sectionRange: markdownRange, relativeHas: (surface, link) => exists.includes(link),
  })
  const linkRed = runLink('效能層看 `../perf/SKILL.md`', ['../perf/WORKFLOW.md'])
  const linkGreen = runLink('效能層看 `../perf/WORKFLOW.md`', ['../perf/WORKFLOW.md'])
  record('出貨面上的 ./ ../ .md 指標指到沒有的檔 → 紅並指名;指得到 → 綠',
    linkRed.length === 1 && linkRed[0].startsWith('.future-provider/skills/demo/WORKFLOW.md:1 ') && linkRed[0].includes('../perf/SKILL.md') && linkGreen.length === 0, `${linkRed.join(' | ')} / ${linkGreen.join(' | ')}`)
  const projected = new Set(['perf', 'demo'])
  record('provider 入口檔不叫 SKILL.md:技能互指改成它的入口檔;入口檔是 SKILL.md、或指到沒投影的技能 → 不動',
    retargetSkillEntryPointers('看 `../perf/SKILL.md`', 'demo/WORKFLOW.md', 'WORKFLOW.md', projected) === '看 `../perf/WORKFLOW.md`'
      && retargetSkillEntryPointers('看 `../../perf/SKILL.md`', 'demo/references/a.md', 'WORKFLOW.md', projected) === '看 `../../perf/WORKFLOW.md`'
      && retargetSkillEntryPointers('看 `../perf/SKILL.md`', 'demo/SKILL.md', 'SKILL.md', projected) === '看 `../perf/SKILL.md`'
      && retargetSkillEntryPointers('看 `../other/SKILL.md`', 'demo/WORKFLOW.md', 'WORKFLOW.md', projected) === '看 `../other/SKILL.md`')
  const localized = localizeForkSkillPointers(
    'a `node_modules/@qijenchen/design-system/ds-canonical/skills/ux-audit/SKILL.md` b `node node_modules/@qijenchen/design-system/ds-canonical/skills/ux-audit/scripts/t.mjs` c `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/SKILL.md`',
    'skills/visual-audit/references/x.md', new Set(['ux-audit', 'visual-audit']))
  record('指到也出貨的技能文件 → 改指出貨面自己那一份;指令與沒出貨的技能不動',
    localized === 'a `../../ux-audit/SKILL.md` b `node node_modules/@qijenchen/design-system/ds-canonical/skills/ux-audit/scripts/t.mjs` c `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/SKILL.md`', localized)
  // 出貨說明指到套件裡的檔:照 npm 真的會放進去的算(README / LICENSE / package.json 不管 `files` 寫什麼都在;BL-935),資料夾看底下有沒有出貨的檔
  const shipped = (pointer) => checkShippedDsDocuments([{ rel: '.claude/skills/seeded/SKILL.md', body: `看 \`packages/${pointer}\`\n` }], { pending: [] }).length === 0
  const inPackage = ['design-system/README.md', 'design-system/package.json', 'design-system/src/tokens/README.md', 'design-system/src/tokens/radius/radius.spec.md', 'design-system/src/tokens', 'storybook-config/addons/ui-flow', 'storybook-config/ui-flow-tools']
  const notInPackage = ['design-system/vite.config.ts', 'design-system/tools/eslint-plugin/tests', 'storybook-config/tsconfig.json', 'storybook-config/addons/ds-devmode']
  record('指到套件裡的檔與資料夾:npm 會放進去的 → 綠,不會放的 → 紅', inPackage.every(shipped) && !notInPackage.some(shipped),
    `該綠卻紅 ${inPackage.filter((pointer) => !shipped(pointer)).join('、') || '無'};該紅卻綠 ${notInPackage.filter(shipped).join('、') || '無'}`)
  // 真實接線:現行出貨面全綠;同一份真實接線，加一個指到 work-process.md(DS 專用工具滿檔)而沒標記的出貨行 → 紅;那一行標「DS repo 專用」→ 綠
  const templateDir = join(ROOT, 'template/ds-product-template')
  const surfaces = []
  const collect = (dir, label = null) => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
      if (entry.isFile() && entry.name.endsWith('.md')) {
        const path = join(entry.parentPath ?? entry.path, entry.name)
        const rel = label ? `${label}/${path.slice(dir.length + 1)}` : path.slice(templateDir.length + 1)
        const skillRoot = skillRootOf(dir, path)
        surfaces.push({ rel, body: readFileSync(path, 'utf8'), abs: path, skillRoot, skillFile: skillFileOf(skillRoot, path) })
      }
    }
  }
  collect(join(templateDir, '.claude/skills'))
  collect(join(templateDir, '.agents/skills'))
  collect(join(ROOT, 'packages/design-system/ds-canonical/fork/skills'), 'packages/design-system/ds-canonical/fork/skills')
  collect(join(ROOT, 'packages/design-system/ds-canonical/fork/codex'), 'packages/design-system/ds-canonical/fork/codex')
  // 受管的 .md(鏡像到產品 repo,例 governance/consumer-governance.md)也是出貨面(BL-564;assertConsumerRoleSurface 同一支)
  const managed = managedMarkdownSurfaces()
  record('受管的 .md 進出貨面(至少有 governance/consumer-governance.md)', managed.some((surface) => surface.rel === 'governance/consumer-governance.md'), managed.map((surface) => surface.rel).join('、'))
  surfaces.push(...managed)
  const realGreen = checkShippedDsDocuments(surfaces)
  record(`真實出貨面(${surfaces.length} 個 .md,pending ${PENDING_CONSUMER_POINTERS.length} 筆)→ 綠`, surfaces.length > 0 && realGreen.length === 0, realGreen.slice(0, 5).join(' | '))
  const seeded = { rel: '.claude/skills/seeded/SKILL.md', body: '流程照 `node_modules/@qijenchen/design-system/ds-canonical/rules/work-process.md`\n' }
  const realRed = checkShippedDsDocuments([...surfaces, seeded])
  record('真實接線造一個違規(出貨行指到 work-process.md 沒標記)→ 紅並指名 work-process.md 的行',
    realRed.length > 0 && realRed.every((item) => /^packages\/design-system\/ds-canonical\/rules\/work-process\.md:\d+ /.test(item)), `${realRed.length} 行;${realRed[0] || ''}`)
  const realMarked = checkShippedDsDocuments([...surfaces, { ...seeded, body: seeded.body.replace('\n', `(${DS_REPO_ONLY_MARK};使用端本機跑 \`npm run governance:check\`)\n`) }])
  record('同一行標「DS repo 專用」→ 綠', realMarked.length === 0, realMarked.slice(0, 3).join(' | '))
  // 出貨技能本身(BL-563)真實接線兩面:真的照做會壞的一行(visual-audit 寫證據檔前的 governance-runtime-evidence.mjs)拿掉標記 → 紅並指名那一行;
  // 誤報(產生器出處檔頭)與技能自己資料夾的路徑(product-story-film 的 scripts/tests/)在上面的全綠裡;拿掉技能資料夾 → 那一行紅(排除規則是承重的)
  const visualRel = '.claude/skills/visual-audit/SKILL.md'
  const visual = surfaces.find((surface) => surface.rel === visualRel)
  const evidenceLine = visual ? visual.body.split('\n').findIndex((line) => line.includes('governance-runtime-evidence.mjs') && line.includes(DS_REPO_ONLY_MARK)) : -1
  const unmarked = evidenceLine >= 0 ? visual.body.split('\n').map((line, index) => (index === evidenceLine ? line.replace(DS_REPO_ONLY_MARK, '') : line)).join('\n') : ''
  const realSelfRed = checkShippedDsDocuments(surfaces.map((surface) => (surface === visual ? { ...surface, body: unmarked } : surface)))
  record('真實接線:技能本身照做會壞的一行(visual-audit governance-runtime-evidence.mjs)拿掉「DS repo 專用」→ 紅並指名那一行',
    evidenceLine >= 0 && realSelfRed.length === 1 && realSelfRed[0].startsWith(`${visualRel}:${evidenceLine + 1} `) && realSelfRed[0].includes('scripts/lib/governance-runtime-evidence.mjs'), realSelfRed.join(' | '))
  const filmRel = '.claude/skills/product-story-film/SKILL.md'
  const film = surfaces.find((surface) => surface.rel === filmRel)
  const realOwnRed = checkShippedDsDocuments(surfaces.map((surface) => (surface === film ? { ...surface, skillRoot: null } : surface)))
  record('真實接線:product-story-film 的 scripts/tests/ 因在技能自己資料夾而不紅;拿掉技能資料夾 → 紅',
    Boolean(film) && realOwnRed.length > 0 && realOwnRed.every((item) => item.startsWith(`${filmRel}:`) && item.includes('scripts/tests/')), realOwnRed.join(' | '))
  const headerCount = surfaces.reduce((sum, surface) => sum + surface.body.split('\n').filter((line) => GENERATED_HEADER.test(line) && /packages\/governance\//.test(line)).length, 0)
  record(`真實接線:產生器出處檔頭(${headerCount} 行寫了 packages/governance/…)不紅(已在上面的全綠裡)`, headerCount > 0 && realGreen.length === 0)
  // 同族真實接線:技能互指寫成別的入口檔名 → 紅(出貨面上讀不到);performance-audit 換成入口檔叫 WORKFLOW.md 的 provider 路徑,名單照技能身分仍認得
  const uxRel = '.claude/skills/ux-audit/SKILL.md'
  const ux = surfaces.find((surface) => surface.rel === uxRel)
  const realLinkRed = checkShippedDsDocuments(surfaces.map((surface) => (surface === ux ? { ...surface, body: surface.body.replace('../performance-audit/SKILL.md', '../performance-audit/WORKFLOW.md') } : surface)))
  record('真實接線:技能互指改成出貨面上沒有的入口檔 → 紅並指名那一行',
    Boolean(ux) && realLinkRed.length === 1 && realLinkRed[0].startsWith(`${uxRel}:`) && realLinkRed[0].includes('../performance-audit/WORKFLOW.md'), realLinkRed.join(' | '))
  const perfRel = '.claude/skills/performance-audit/SKILL.md'
  const perf = surfaces.find((surface) => surface.rel === perfRel)
  const asFuture = (keepIdentity) => checkShippedDsDocuments(surfaces.map((surface) => (surface === perf ? { ...surface, rel: '.future-provider/skills/performance-audit/WORKFLOW.md', skillFile: keepIdentity ? surface.skillFile : undefined } : surface)))
  // 受管檔真實接線兩面:consumer-governance.md 加一行 DS 專用腳本 → 紅並指名產品 repo 裡的路徑;`apps/*/package.json`(使用端 create-app 建的)不紅(在全綠裡)
  const consumerDoc = surfaces.find((surface) => surface.rel === 'governance/consumer-governance.md')
  const managedRed = checkShippedDsDocuments(surfaces.map((surface) => (surface === consumerDoc ? { ...surface, body: `${surface.body}\n跑 \`node scripts/gates/static/merge-point.mjs\`\n` } : surface)))
  record('真實接線:受管檔(governance/consumer-governance.md)寫了使用端沒有的 DS 腳本 → 紅並指名;它的 `apps/*/package.json` 是使用端 create-app 的版面 → 不紅',
    Boolean(consumerDoc) && consumerDoc.body.includes('apps/*/package.json') && managedRed.length === 1 && managedRed[0].startsWith('governance/consumer-governance.md:') && managedRed[0].includes('merge-point.mjs'), managedRed.join(' | '))
  // 出貨 hook 印給使用端看的路徑(2026-12-22):DS repo 路徑改指已安裝的套件;註解、程式在比對的字串不動;指到沒出貨的檔 → 丟錯
  const messagePaths = (content, options) => rewriteForkHookMessagePaths(content, { file: 'demo.sh', ...options })
  const hookMessage = '  詳 packages/design-system/ds-canonical/rules/story-rules.md「Title 命名」\n  - \\`packages/design-system/ds-story-manifest.json\\`'
  const hookCode = '# 註解 packages/design-system/ds-canonical/rules/story-rules.md\nowner "packages/design-system/ds-canonical/references/story-baseline-registry.json"\n[ -f "$ROOT/packages/design-system/ds-changes.json" ]\n  packages/design-system/*.json) exit 0 ;;\n  packages/design-system/src/*.stories.tsx) ;;'
  record('hook 訊息裡的 DS repo 路徑 → 改指 node_modules;註解與程式比對用的字串 → 不動',
    messagePaths(hookMessage) === hookMessage.replaceAll('packages/design-system/', 'node_modules/@qijenchen/design-system/') && messagePaths(hookCode) === hookCode, messagePaths(hookCode) === hookCode ? messagePaths(hookMessage) : '程式被改到')
  let unshipped = ''
  try { messagePaths('  見 packages/design-system/scripts/not-shipped.md') } catch (error) { unshipped = error.message }
  record('hook 訊息指到套件沒出貨的檔 → 擋建置並指名 檔:行', unshipped.startsWith('demo.sh:1 ') && unshipped.includes('scripts/not-shipped.md'), unshipped)
  const staleMessages = readdirSync(FORK_HOOKS).filter((name) => /\.(?:sh|py)$/.test(name))
    .flatMap((name) => { const body = readFileSync(join(FORK_HOOKS, name), 'utf8'); return rewriteForkHookMessagePaths(body, { file: name }) === body ? [] : [name] })
  record('真實接線:出貨的每支 hook 訊息都不帶 DS repo 路徑', staleMessages.length === 0, staleMessages.join('、'))
  const futureGreen = asFuture(true)
  const futureRed = asFuture(false)
  record(`真實接線:performance-audit 放在入口檔叫 WORKFLOW.md 的 provider 路徑,待別包修的名單照技能身分仍認得(只比路徑結尾 → ${futureRed.length} 行紅)`,
    Boolean(perf) && futureGreen.length === 0 && futureRed.length > 0, futureGreen.slice(0, 3).join(' | '))
}

console.log('=== 假 fork 測試 harness 結果 ===')
console.log(`fixture: ${FIX}(apps/** + node_modules/@qijenchen/design-system/src,NO packages/design-system)`)
console.log(results.join('\n'))
console.log('\n=== committed 模板治理流程(dispatcher/bootstrap/injection)===')
console.log(flowResults.join('\n'))
console.log('\n=== 接線骨架刷新(sync-all refresh-fork-launchers:idempotent / 不 clobber / opt-out)===')
console.log(skelResults.join('\n'))
console.log('\n=== codex surface(PNG P2.4:AGENTS.md / hooks.json / product-role skill parity)===')
console.log(codexResults.join('\n'))
console.log('\n=== consumer hard gate(fork 治理鏈缺件 → installed governance-check 指名)===')
console.log(chainResults.join('\n'))
console.log('\n=== 出貨面指到的 DS 文件，使用端跑得起來(0.1.0-beta.167 S1)===')
console.log(consumerDocResults.join('\n'))
console.log(`\ncrash 檢查(${allHooks.length} hook):${crashed.length ? '\n  ' + crashed.join('\n  ') : '✅ 無 syntax error / 無 exit-127'}`)
console.log(`\n${fail === 0 ? '✅ FORK-GOVERNANCE HARNESS PASS — 無 false-green / 無 brick / 無 crash' : `❌ ${fail} 項 fail(見上）`}`)
if (fail !== 0) process.exitCode = 1
} finally {
  rmSync(TEST_ROOT, { recursive: true, force: true })
}
