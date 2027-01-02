// scripts/ 子資料夾分類的唯一判定(BL-315,0.1.0-beta.162):每支檔「自己是什麼」決定它住哪個子資料夾,不靠手寫清單。
//
// 讀者(三個都只 import 本檔,不另寫一份判準):
//   - CI 閘 scripts/gates/static/script-placement-invariant.mjs(① 放錯就紅,指名該搬去哪;配對測試 scripts/tests/gates/static/test-script-placement-invariant.mjs)
//   - 寫入當下的 hook packages/design-system/ds-canonical/hooks/enforce_home_charter.sh(② 新檔直接放 scripts/ 第一層或放錯子資料夾就擋;經本檔 CLI --new-file)
//   - 搬檔腳本(0.1.0-beta.162 scriptsia 包;不進 repo,重跑步驟寫在該包報告)
//
// 判定順序(先中先贏;每一條都從檔案本身或執行面讀出來):
//   0. 出貨給消費端、消費端 repo 以同一路徑 scripts/<檔名> 收到的檔(infra/governance/inventory/managed-repos.json 的 scripts/<檔名>
//      樣式,或範本鏡像 build-published-template-mirror.mjs 的 ALLOWLIST)→ 留在 scripts/ 第一層:搬了等於改消費端的版面
//      同一條也管 provider hook 入口(packages/governance/canonical/providers.json 各 provider 的 hookEntrypoint):這個路徑寫在
//      每個 checkout 的 provider 設定裡(.claude/settings.json 等),那份設定不一定跟著 git 走 —— Claude Code 不讓代理寫
//      .claude/settings.json,主資料夾又標了 skip-worktree —— 搬了它,沒跟上的 checkout 每一支 hook 都叫不到入口
//   1. 資料(副檔名不是 .mjs / .js / .cjs / .sh / .py)→ data/
//   2. 測試(檔名 test-*.<ext> 或 *.test.<ext>,或 import node:test)→ tests/<受測檔住的子資料夾>/
//      受測檔 = 檔名去掉 test- / .test 之後同名的腳本(先找本分類樹,再找 lib/);找不到 → tests/ 第一層
//   3. 產生器(governance-build-graph.json 某個 stage 的 generate 入口)→ generators/
//   4. 閘(自動觸發的 workflow —— push / pull_request / pull_request_target / merge_group / schedule —— 的步驟提到它,
//      或根 package.json 名字是 test / test:* / check / check:* 的指令呼叫它;npm run 逐層展開)
//      這兩條入口跑配對測試、或直接叫共用跑法(node scripts/lib/gate-selftest-meta.mjs <閘>)時,指名的 scripts/gates/ 底下的閘也算;
//      只在未接線的測試提到不算,共用跑法點名的 tools/ 檔也不算(它自己沒有別的入口就還是工具,不因此搬家)。
//      → 直接 import playwright(或直接 import「本身 import playwright 的 lib」)= gates/browser/,其餘 gates/static/
//   5. 其餘(人或代理手動跑、被別的腳本呼叫、只在手動 / 發布 workflow 跑)→ tools/
//
// 不管的區(各有自己的 charter,見 infra/governance/protected-root-classification.json repositoryAreas):
//   lib / schemas / test-fixtures / user-probe / fork-hook-overrides / fork-role-sources / package-role-sources / .gate-bundles
//
// 身分 = 檔名(basename):本分類樹 + lib/ 裡不准有兩支同名(閘會紅)—— 測試靠檔名對上受測檔,別的腳本也靠檔名找閘。

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, extname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from './direct-run.mjs'

/** 分類樹的第一層資料夾(scripts/ 底下);scripts/ 第一層只留出貨給消費端的檔與 provider hook 入口(判定第 0 條)。 */
export const CATEGORY_ROOTS = Object.freeze(['data', 'gates', 'generators', 'tests', 'tools'])
export const DIR = Object.freeze({
  DATA: 'data',
  GATE_BROWSER: 'gates/browser',
  GATE_STATIC: 'gates/static',
  GENERATOR: 'generators',
  TEST: 'tests',
  TOOL: 'tools',
})
const CODE_EXTENSIONS = new Set(['.mjs', '.js', '.cjs', '.sh', '.py'])
/** 自動觸發 = 會讓 PR / main / 夜間排程紅的 workflow;手動、發布、被別的 workflow 帶起來的不算閘的執行面 */
const AUTOMATIC_TRIGGERS = new Set(['push', 'pull_request', 'pull_request_target', 'merge_group', 'schedule'])
const BROWSER_PACKAGES = ['playwright', 'playwright-core', '@playwright/test']
const BUILD_GRAPH_NAME = 'governance-build-graph.json'
const MANAGED_REPOS = 'infra/governance/inventory/managed-repos.json'
const TEMPLATE_MIRROR_NAME = 'build-published-template-mirror.mjs'
const PROVIDERS = 'packages/governance/canonical/providers.json'
/** 子資料夾(相對 scripts/)+ 檔名 → repo 相對路徑;dir 空字串 = scripts/ 第一層 */
export const placementPath = (dir, name) => (dir ? `scripts/${dir}/${name}` : `scripts/${name}`)

/** repo 相對路徑是不是本分類管的腳本(scripts/ 第一層的檔,或分類樹底下的檔) */
export function isManagedScriptPath(rel) {
  const parts = rel.split('/')
  if (parts[0] !== 'scripts' || parts.length < 2) return false
  if (parts.length === 2) return true
  return CATEGORY_ROOTS.includes(parts[1])
}

export function isCodeFile(name) {
  return CODE_EXTENSIONS.has(extname(name))
}

export function isTestFile(name, text = '') {
  return /^test-/.test(name) || /\.test\.[a-z]+$/.test(name) || /\bfrom\s+['"]node:test['"]/.test(text)
}

/** 測試檔名對到的受測檔「主幹」(不含副檔名);不是 test- / .test 命名(只靠 node:test 認出來的)→ null */
export function testSubjectStem(name) {
  if (/^test-/.test(name)) return name.slice('test-'.length).replace(/\.[a-z]+$/, '')
  const m = name.match(/^(.+)\.test\.[a-z]+$/)
  return m ? m[1] : null
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 直接 import 瀏覽器:playwright 系套件,或「本身直接 import playwright 的 lib」 */
export function importsBrowser(text, browserLibNames) {
  const libs = [...browserLibNames].map(escapeRegExp).join('|')
  const pkgs = BROWSER_PACKAGES.map(escapeRegExp).join('|')
  const re = new RegExp(String.raw`(?:\bfrom\s*|\bimport\s*\(\s*)['"](?:${pkgs}${libs ? `|(?:\.{1,2}\/)+lib\/(?:${libs})` : ''})['"]`)
  return re.test(text)
}

/** workflow 的觸發事件(on: 底下的鍵;單行寫法 on: push / on: [push, pull_request] 也認) */
export function workflowTriggers(text) {
  const inline = text.match(/^on:[ \t]*(\S.*)$/m)
  if (inline) return inline[1].replace(/[[\]]/g, '').split(',').map((s) => s.trim().replace(/:$/, '')).filter(Boolean)
  const block = text.match(/^on:[ \t]*\n((?:[ \t]+.*\n|[ \t]*\n)+)/m)
  if (!block) return []
  return [...block[1].matchAll(/^ {2}([a-z_]+):?/gm)].map((m) => m[1])
}

/** 去掉 YAML / shell 的整行註解(只剔「整行是註解」的行,不碰行內 `#`,免得誤傷 `${{ }}` 之類)。 */
export function stripCommentLines(text) {
  return String(text ?? '').split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
}

// CI 的 Verify 不安裝套件。判讀腳本名和自測入口的共用過濾必須能在未載入 YAML 解析器時獨立使用。
// 只剔除整行註解，行尾仍可能有真正的呼叫。是否執行另由各入口判定。
export function stripCodeCommentLines(text) {
  return String(text ?? '').split('\n').filter((line) => !/^\s*(?:#|\/\/|\/\*|\*)/.test(line)).join('\n')
}

const SCRIPT_MENTION = /(?:^|[^A-Za-z0-9_.@-])scripts\/(?:[A-Za-z0-9_.@-]+\/)*([A-Za-z0-9_.@-]+\.(?:mjs|js|cjs|sh|py))(?![A-Za-z0-9_.@-])/g
const NPM_RUN = /\bnpm\s+run(?:-script)?\s+(?:(?:--silent|-s|--if-present)\s+)*([A-Za-z0-9:_.@/-]+)/g

/** 閘的共用跑法(現況必綠 + 對照組必紅)當指令用時的入口;夜間分道的閘成員與 CI 都這樣叫:`node <入口> <閘的路徑>` */
export const GATE_META_ENTRYPOINT = 'scripts/lib/gate-selftest-meta.mjs'
/**
 * 閘的 --selftest 開頭就是一趟現行原始碼的完整判定時,那一格標題的開頭。要認這種閘的程式都引這個常數:
 * 把這串字抄進自己的原始碼,就會被當成那種閘(2027-01-02 夜間紅過一次)。
 */
export const SELFTEST_BASELINE_MARK = '現行原始碼(selftest 基準'
const GATE_META_COMMAND = new RegExp(String.raw`(^|[^A-Za-z0-9_.@-])${escapeRegExp(GATE_META_ENTRYPOINT)}[ \t]+(scripts\/(?:[A-Za-z0-9_.@-]+\/)*[A-Za-z0-9_.@-]+\.mjs)(?![A-Za-z0-9_.@/-])`, 'g')

/** 一段指令文字經共用跑法跑的閘(repo 相對路徑,照出現先後、去重)。只提到閘、或閘自己帶 --selftest 跑,不算 */
export function gateMetaCommandTargets(text) {
  return [...new Set([...String(text ?? '').matchAll(GATE_META_COMMAND)].map((m) => m[2]))]
}

/** 一段文字提到的 scripts/ 腳本檔名(不論它住哪個子資料夾)。共用跑法點名的 tools/ 檔不算提到(判定第 4 條) */
export function mentionedScriptNames(text) {
  const own = text.replace(GATE_META_COMMAND, (command, lead, gate) => (gate.startsWith('scripts/tools/') ? `${lead}${GATE_META_ENTRYPOINT}` : command))
  return new Set([...own.matchAll(SCRIPT_MENTION)].map((m) => m[1]))
}

const SELFTEST_META_TARGET = /^[ \t]*runGateSelftestMeta\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][\w$]*)\b)/gmu
// 只採用實際傳給共用入口的整行字面陣列。變數、展開式、注釋或僅有檔名均不足以證明有帶旗標。
// .slice() 無參數才保證完整複製。共用入口收到副本，反例所用的原陣列可由 harness 靜態驗證。
const BASELINE_CALL = /^[ \t]*runGateBaseline\(\s*([A-Za-z_$][\w$]*)(?:\.slice\(\))?\s*\)[ \t]*;?[ \t]*$/gmu
const ARGV_CONSTANT = /^[ \t]*const\s+([A-Za-z_$][\w$]*)\s*=\s*\[(\s*'scripts\/gates\/[a-zA-Z0-9_./-]+\.mjs'(?:\s*,\s*'--[a-zA-Z0-9_=.-]+')*\s*)\][ \t]*;?[ \t]*$/gmu
export function gateBaselineCommands(source) {
  const argv = new Map([...source.matchAll(ARGV_CONSTANT)].map(([, name, args]) =>
    [name, [...args.matchAll(/'([^']+)'/gu)].map(([, arg]) => arg)]))
  return [...source.matchAll(BASELINE_CALL)].map(([, name]) => argv.get(name)).filter(Boolean)
}
const STRING_CONSTANT = /^[ \t]*const\s+([A-Za-z_$][\w$]*)\s*=\s*['"]([^'"]+\.mjs)['"]/gmu

/** meta-test 原始碼經 runGateSelftestMeta 或 runGateBaseline(參數陣列常數的首項)跑的閘路徑(字面字串,或 `const <名字> = '<路徑>.mjs'` 定義的名字)。 */
export function gateMetaTargetPaths(source) {
  const constants = new Map([...source.matchAll(STRING_CONSTANT)].map(([, name, path]) => [name, path]))
  return [...source.matchAll(SELFTEST_META_TARGET)]
    .map(([, literal, name]) => literal ?? constants.get(name))
    .concat(gateBaselineCommands(source).map(([path]) => path))
    .filter(Boolean)
}

// 測試也可能只在暫存 repo 執行相容入口。此處只判檔案分類，不把夾具當成全庫的現況檢查。
// 必須有從測試位置解析出的靜態相對路徑，且同一變數確實是 node -- 後的腳本。
function fixtureGatePaths({ rel, text }) {
  const urls = new Map([...text.matchAll(/^[ \t]*const (\w+) = fileURLToPath\(new URL\(['"](\.[./\w-]+\.mjs)['"], import\.meta\.url\)\)[ \t]*;?$/gmu)]
    .map(([, name, path]) => [name, posix.join(posix.dirname(rel), path)]))
  return [...text.matchAll(/^[ \t]*(?:const (?:\w+|\{[^}\n]+\}) = )?spawnSync\(process\.execPath, \[['"]--['"], (\w+)[,\]]/gmu)]
    .map(([, name]) => urls.get(name)).filter(Boolean)
}

/** package.json 某個指令(npm run 逐層展開)呼叫到的腳本檔名 */
function namesOfPackageScript(key, pkgScripts, memo, seen = new Set()) {
  if (memo.has(key)) return memo.get(key)
  if (seen.has(key) || typeof pkgScripts[key] !== 'string') return new Set()
  seen.add(key)
  const out = mentionedScriptNames(pkgScripts[key])
  for (const m of pkgScripts[key].matchAll(NPM_RUN)) for (const n of namesOfPackageScript(m[1], pkgScripts, memo, seen)) out.add(n)
  memo.set(key, out)
  return out
}

/**
 * 判定要用的輸入(純資料;測試可以自己組):
 *   files:       [{ rel, name, text }] 本分類管的檔(isManagedScriptPath)
 *   libNames:    scripts/lib/ 底下的檔名(受測檔可能住 lib)
 *   browserLibs: scripts/lib/ 裡直接 import playwright 的檔名
 *   workflows:   [{ name, text }]
 *   pkgScripts:  根 package.json 的 scripts
 *   buildGraph:  governance-build-graph.json 的內容(null = 讀不到)
 *   consumerShipped: 出貨給消費端、消費端以同一路徑 scripts/<檔名> 收到的檔名(判定第 0 條)
 *   hookEntrypoints: 各 provider 的 hook 入口檔名(判定第 0 條)
 */
export function placementIndex({ files, libNames = [], browserLibs = [], workflows = [], pkgScripts = {}, buildGraph = null, consumerShipped = [], hookEntrypoints = [] }) {
  const memo = new Map()
  const automatic = new Set()
  const manualOnly = new Set()
  for (const wf of workflows) {
    const triggers = workflowTriggers(wf.text)
    const body = stripCommentLines(wf.text)
    const names = mentionedScriptNames(body)
    for (const m of body.matchAll(NPM_RUN)) for (const n of namesOfPackageScript(m[1], pkgScripts, memo)) names.add(n)
    const target = triggers.some((t) => AUTOMATIC_TRIGGERS.has(t)) ? automatic : manualOnly
    for (const n of names) target.add(n)
  }
  const checkScripts = new Set()
  for (const key of Object.keys(pkgScripts)) {
    if (!/^(?:test|check)(?::|$)/.test(key)) continue
    for (const n of namesOfPackageScript(key, pkgScripts, memo)) checkScripts.add(n)
  }
  const generators = new Set()
  for (const stage of buildGraph?.stages ?? []) {
    const entry = (stage.generate ?? []).find((arg) => /(?:^|\/)scripts\//.test(arg))
    if (entry) generators.add(basename(entry))
  }
  const byName = new Map()
  for (const f of files) byName.set(f.name, f)
  // 與 gate-meta-test-inventory 共用同一份解析，避免把已由配對測試執行的閘誤歸為手動工具。
  for (const entrypoints of [automatic, checkScripts]) {
    for (const name of entrypoints) {
      const file = byName.get(name)
      if (!file?.rel?.startsWith('scripts/tests/gates/')) continue
      for (const path of [...gateMetaTargetPaths(file.text), ...fixtureGatePaths(file)]) {
        if (path.startsWith('scripts/gates/') && byName.get(basename(path))?.rel === path) entrypoints.add(basename(path))
      }
    }
  }
  return { files, byName, libNames: new Set(libNames), browserLibs: new Set(browserLibs), automatic, manualOnly, checkScripts, generators, consumerShipped: new Set(consumerShipped), hookEntrypoints: new Set(hookEntrypoints) }
}

/**
 * 一支檔該住的子資料夾(相對 scripts/)與理由。
 * @returns {{ dir: string, reason: string }}
 */
export function expectedPlacement(file, index, seen = new Set()) {
  const { name, text = '' } = file
  if (index.consumerShipped.has(name)) return { dir: '', reason: `出貨給消費端(消費端 repo 以同一路徑 scripts/${name} 收到;${MANAGED_REPOS} 或範本鏡像 ALLOWLIST),留在第一層` }
  if (index.hookEntrypoints?.has(name)) return { dir: '', reason: `provider hook 入口(${PROVIDERS} 的 hookEntrypoint;路徑寫在每個 checkout 的 provider 設定裡,設定不一定跟著 git 走),留在第一層` }
  if (!isCodeFile(name)) return { dir: DIR.DATA, reason: '不是程式(資料 / 設定 / 基準)' }
  if (isTestFile(name, text)) {
    const stem = testSubjectStem(name)
    if (stem && !seen.has(name)) {
      seen.add(name)
      for (const ext of ['.mjs', '.sh', '.js', '.cjs', '.py']) {
        const subject = index.byName.get(`${stem}${ext}`)
        if (subject && subject.name !== name && !isTestFile(subject.name, subject.text)) {
          const where = expectedPlacement(subject, index, seen).dir
          return { dir: where ? `${DIR.TEST}/${where}` : DIR.TEST, reason: `測試;受測檔 ${subject.name} 住 ${where ? `${where}/` : 'scripts/ 第一層'}` }
        }
      }
      if (index.libNames.has(`${stem}.mjs`)) return { dir: `${DIR.TEST}/lib`, reason: `測試;受測檔 lib/${stem}.mjs` }
    }
    return { dir: DIR.TEST, reason: '測試(沒有同名的受測腳本)' }
  }
  if (index.generators.has(name)) return { dir: DIR.GENERATOR, reason: `${BUILD_GRAPH_NAME} 的 generate 入口` }
  const viaWorkflow = index.automatic.has(name)
  const viaCheck = index.checkScripts.has(name)
  if (viaWorkflow || viaCheck) {
    const why = viaWorkflow ? '自動觸發的 workflow 呼叫' : 'package.json test / check 指令呼叫'
    if (importsBrowser(text, index.browserLibs)) return { dir: DIR.GATE_BROWSER, reason: `閘(${why});直接 import 瀏覽器` }
    return { dir: DIR.GATE_STATIC, reason: `閘(${why});不開瀏覽器` }
  }
  const manual = index.manualOnly.has(name) ? '(只在手動 / 發布 workflow 跑)' : ''
  return { dir: DIR.TOOL, reason: `工具${manual}` }
}

// ---------- 讀 repo(閘、hook、搬檔腳本共用) ----------

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
}

/** 工作樹裡實際存在的 scripts/ 路徑(追蹤 + 未追蹤未忽略;刪除中的不算) */
export function presentScriptPaths(root) {
  const out = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'scripts'])
  return [...new Set(out.split('\0').filter(Boolean))].filter((rel) => existsSync(join(root, rel))).sort()
}

/** 讀出判定要用的全部輸入。paths 不給 = presentScriptPaths(root) */
export function readPlacementInputs(root, paths = presentScriptPaths(root)) {
  const files = paths.filter(isManagedScriptPath).map((rel) => ({ rel, name: basename(rel), text: readFileSync(join(root, rel), 'utf8') }))
  const libNames = paths.filter((rel) => /^scripts\/lib\/[^/]+$/.test(rel)).map((rel) => basename(rel))
  const browserPkg = new RegExp(String.raw`(?:\bfrom\s*|\bimport\s*\(\s*)['"](?:${BROWSER_PACKAGES.map(escapeRegExp).join('|')})['"]`)
  const browserLibs = libNames.filter((n) => n.endsWith('.mjs') && browserPkg.test(readFileSync(join(root, 'scripts/lib', n), 'utf8')))
  const wfDir = join(root, '.github/workflows')
  const workflows = existsSync(wfDir)
    ? readdirSync(wfDir).filter((n) => /\.ya?ml$/.test(n)).sort().map((n) => ({ name: n, text: readFileSync(join(wfDir, n), 'utf8') }))
    : []
  const pkgPath = join(root, 'package.json')
  const pkgScripts = existsSync(pkgPath) ? (JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {}) : {}
  const graphRel = paths.find((rel) => basename(rel) === BUILD_GRAPH_NAME && isManagedScriptPath(rel))
  const buildGraph = graphRel ? JSON.parse(readFileSync(join(root, graphRel), 'utf8')) : null
  return { files, libNames, browserLibs, workflows, pkgScripts, buildGraph, graphRel, consumerShipped: readConsumerShipped(root, files), hookEntrypoints: readProviderHookEntrypoints(root) }
}

/** 判定第 0 條的輸入:managed-repos.json 的 scripts/<檔名> 樣式 + 範本鏡像 ALLOWLIST 的 scripts/<檔名>(兩者都讀不到 = 空)。
 * provider hook 入口(providers.json 的 hookEntrypoint)由 readProviderHookEntrypoints 另讀,同樣判第 0 條。 */
export function readConsumerShipped(root, files) {
  const out = new Set()
  const managedPath = join(root, MANAGED_REPOS)
  if (existsSync(managedPath)) {
    const walk = (node) => {
      if (Array.isArray(node)) node.forEach(walk)
      else if (node && typeof node === 'object') {
        const m = typeof node.pattern === 'string' && node.pattern.match(/^scripts\/([^/*?]+)$/)
        if (m) out.add(m[1])
        Object.values(node).forEach(walk)
      }
    }
    walk(JSON.parse(readFileSync(managedPath, 'utf8')))
  }
  const mirror = files.find((f) => f.name === TEMPLATE_MIRROR_NAME)
  const block = mirror?.text.match(/\bconst ALLOWLIST = \[([\s\S]*?)\n\]/)
  if (block) for (const m of block[1].matchAll(/['"]scripts\/([^/'"]+)['"]/g)) out.add(m[1])
  return [...out].sort()
}

/** 判定第 0 條的另一半:各 provider 的 hookEntrypoint(路徑寫在每個 checkout 的 provider 設定裡)的檔名;讀不到 = 空 */
export function readProviderHookEntrypoints(root) {
  const path = join(root, PROVIDERS)
  if (!existsSync(path)) return []
  const out = new Set()
  const walk = (node) => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') {
      if (typeof node.hookEntrypoint === 'string' && /^scripts\//.test(node.hookEntrypoint)) out.add(basename(node.hookEntrypoint))
      Object.values(node).forEach(walk)
    }
  }
  walk(JSON.parse(readFileSync(path, 'utf8')))
  return [...out].sort()
}

/**
 * 全部放錯的檔 + 同名衝突。回 { problems: [{ rel, expected, reason }], duplicates: [[name, rels]], index }
 */
export function placementProblems(inputs) {
  const index = placementIndex(inputs)
  const problems = []
  for (const file of inputs.files) {
    const { dir, reason } = expectedPlacement(file, index)
    const expected = placementPath(dir, file.name)
    if (file.rel !== expected) problems.push({ rel: file.rel, expected, reason })
  }
  const owners = new Map()
  for (const f of inputs.files) owners.set(f.name, [...(owners.get(f.name) ?? []), f.rel])
  for (const n of inputs.libNames) if (owners.has(n) && isCodeFile(n)) owners.set(n, [...owners.get(n), `scripts/lib/${n}`])
  const duplicates = [...owners].filter(([, rels]) => rels.length > 1)
  return { problems, duplicates, index }
}

/** 磁碟上本分類管的檔(scripts/ 第一層 + 分類樹;不經 git,夾具目錄也能用),repo 相對路徑、排序 */
export function managedScriptPathsOnDisk(root) {
  const out = []
  const base = join(root, 'scripts')
  if (!existsSync(base)) return out
  const walk = (dirRel) => {
    for (const entry of readdirSync(join(root, dirRel), { withFileTypes: true })) {
      const rel = `${dirRel}/${entry.name}`
      if (entry.isDirectory()) {
        if (dirRel === 'scripts' && !CATEGORY_ROOTS.includes(entry.name)) continue
        walk(rel)
      } else if (entry.isFile() && isManagedScriptPath(rel)) out.push(rel)
    }
  }
  walk('scripts')
  return out.sort()
}

/** 檔名 → repo 相對路徑(分類樹 + 第一層);給要「依檔名找腳本」的程式用,不必知道它住哪個子資料夾 */
export function scriptPathsByName(root, paths = managedScriptPathsOnDisk(root)) {
  const map = new Map()
  for (const rel of paths) if (isManagedScriptPath(rel)) map.set(basename(rel), rel)
  return map
}

/**
 * 寫入當下(② hook)的判定:新檔要放的位置對不對。純函式。
 * 與 CI 閘(①)的差別只有一處:寫入當下還沒接線的閘 / 產生器(workflow、package.json、build graph 還沒提到它)
 * 放在 gates/ 或 generators/ 先放行 —— 接線之後 CI 閘照完整判定;接不上線就會被 CI 閘指名搬到 tools/。
 * 測試檔對受測檔「現在住的地方」(受測檔還沒寫的,tests/ 底下哪裡都先放行)。
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function newFileVerdict(rel, text, inputs) {
  if (!isManagedScriptPath(rel)) return { ok: true }
  const name = basename(rel)
  const file = { rel, name, text }
  const files = [...inputs.files.filter((f) => f.rel !== rel), file]
  const index = placementIndex({ ...inputs, files })
  const { dir, reason } = expectedPlacement(file, index)
  const parts = rel.split('/')
  const actualDir = parts.slice(1, -1).join('/')
  const where = placementPath(dir, name)
  const block = (why) => ({ ok: false, message: `${rel}:${why}。照它是什麼放 ${where}(${reason};判定 scripts/lib/script-placement.mjs 檔頭)` })
  if (parts.length === 2) return dir === '' ? { ok: true } : block('scripts/ 第一層只放出貨給消費端的檔與 provider hook 入口(先登記在 managed-repos.json、範本鏡像 ALLOWLIST 或 providers.json 的 hookEntrypoint)')
  if (actualDir === dir) return { ok: true }
  if (!isCodeFile(name) || dir === DIR.DATA || actualDir === DIR.DATA) return block('資料檔住 scripts/data/,程式不住 scripts/data/')
  if (isTestFile(name, text)) {
    if (!actualDir.startsWith(DIR.TEST)) return block('測試住 scripts/tests/')
    const stem = testSubjectStem(name)
    const subject = stem && ['.mjs', '.sh', '.js', '.cjs', '.py'].map((ext) => inputs.files.find((f) => f.name === `${stem}${ext}`)).find(Boolean)
    if (subject) {
      const subjectDir = subject.rel.split('/').slice(1, -1).join('/')
      const testDir = subjectDir ? `${DIR.TEST}/${subjectDir}` : DIR.TEST
      return actualDir === testDir ? { ok: true } : block(`測試跟著受測檔 ${subject.rel} 住 scripts/${testDir}/`)
    }
    if (stem && inputs.libNames.includes(`${stem}.mjs`)) return actualDir === `${DIR.TEST}/lib` ? { ok: true } : block(`測試跟著受測檔 scripts/lib/${stem}.mjs 住 scripts/${DIR.TEST}/lib/`)
    const known = [DIR.TEST, ...[DIR.GATE_BROWSER, DIR.GATE_STATIC, DIR.GENERATOR, DIR.TOOL, 'lib'].map((d) => `${DIR.TEST}/${d}`)]
    return known.includes(actualDir) ? { ok: true } : block('tests/ 底下只有 tests/、tests/gates/browser、tests/gates/static、tests/generators、tests/tools、tests/lib')
  }
  if (actualDir.startsWith(DIR.TEST)) return block('不是測試(檔名不是 test-* / *.test.*、也沒 import node:test)就不住 scripts/tests/')
  const browser = importsBrowser(text, index.browserLibs)
  if (dir === DIR.TOOL && (actualDir === DIR.GATE_BROWSER || actualDir === DIR.GATE_STATIC)) {
    // 還沒接線的閘:先放行,但瀏覽器 / 靜態要分對
    if (actualDir === DIR.GATE_BROWSER && !browser) return block('沒有直接 import 瀏覽器(playwright 或本身 import playwright 的 lib)就不住 gates/browser/')
    if (actualDir === DIR.GATE_STATIC && browser) return block('直接 import 瀏覽器的閘住 gates/browser/')
    return { ok: true }
  }
  if (dir === DIR.TOOL && actualDir === DIR.GENERATOR) return { ok: true }
  return block(`住錯子資料夾(scripts/${actualDir}/)`)
}

// CLI(② hook 呼叫):node scripts/lib/script-placement.mjs --new-file=<repo 相對路徑> < 新檔內容
//   放對 / 不歸本分類管 → exit 0、不印;放錯 → stderr 印該搬去哪、exit 2
if (isDirectRun(import.meta.url)) {
  const arg = process.argv.find((a) => a.startsWith('--new-file='))
  if (!arg) { console.error('用法:node scripts/lib/script-placement.mjs --new-file=<repo 相對路徑> < 內容'); process.exit(64) }
  const rel = arg.slice('--new-file='.length)
  const root = fileURLToPath(new URL('../..', import.meta.url))
  const text = readFileSync(0, 'utf8')
  const verdict = newFileVerdict(rel, text, readPlacementInputs(root))
  if (!verdict.ok) { console.error(`❌ ${verdict.message}`); process.exit(2) }
}
