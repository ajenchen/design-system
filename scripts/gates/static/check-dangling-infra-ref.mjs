#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/audit-prompts.md#2. SSOT dead link 「治理文件提到的 hook 檔名必須真的存在於 canonical hook 樹,不在就要在同一行寫明已不存在 / 未實作,或直接改寫成現在的檔名」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group Q — Fork-shipped packaging integrity 「(governance docs 引用的 hook/script 必存在磁碟 OR 同行 annotate retired/未實作」
// check-dangling-infra-ref.mjs — infra-self integrity lint(2026-05-30 ship per user「讓 deep-audit 真正含所有 infra」)
//
// Why: 2026-05-30 session 抓出 13 處 check_token_hygiene.sh 死引用 + env-smoke set-e bug,
// 都是「doc 引用的 hook/script 在磁碟上不存在 / 名字改了沒同步」這類 infra-self drift,
// 而沒有任何機械防線抓(M7/M34 broad-vs-narrow gap)。本 lint = deep-audit Group Q dim 的執行 SSOT。
//
// 掃 governance docs 引用的 hook/script/path 名,assert 每個 target 存在磁碟 OR 同行有 retired/未實作 標註。
// hook 檔名另掃 repo 裡其他每一份現行 .md(2026-12-22 從 hook-citation-liveness-invariant.mjs 併入,那支檔案已不存在):
// 兩支原本各認一半的命名、放行規則也不同,同一個死名在兩邊判定不一樣。現在一份名單、一套放行(同一行寫明)。
// 3-bucket: A=annotated-retired(OK) / B=dangling-LIVE(FAIL,--check exit 1) / C=path-deadref。
// Usage: node scripts/gates/static/check-dangling-infra-ref.mjs [--check]
//
// @gate-contract
//   保證: 治理文件(ds-canonical skills / rules / references / commands、governance/memory、AGENTS.md、CLAUDE.md 的 .md / .json,
//         以及 .github/workflows 的每一支 .yml)引用的 hook 名(check_ / stop_ … .sh / .py)與 .mjs 腳本在磁碟上真的找得到,
//         或同一行明確標註已退役 / 未實作 —— 文件講的那道防線、CI 要跑的那支腳本,檔案真的在;
//         hook 程式檔(ds-canonical/hooks 的 .sh / .py / .mjs,tests/ 夾具除外)印的提示與註解同樣要指得到檔;
//         repo 裡其他現行 .md(第三方、產生檢視、planning / archive 除外)另查 hook 名。hook 名只認「檔案真的在 hook 樹裡」或
//         「出貨給產品、manifest 有登記而且檔案在」,已併進別支的舊名不算存在,要在同一行寫明;
//         repo 裡現行 .json 最上層的相對 `$schema` 從那個檔所在的資料夾算起,指得到規格檔
//   紅: 文件裡寫一個不存在的 hook 名、指到 scripts / hooks / 根目錄以外的裸 .mjs 檔名、帶目錄但檔案不在的 .mjs 路徑、
//       或 workflow 呼叫一支不存在的 .mjs(含簽出前綴 `$GITHUB_WORKSPACE/`、`trusted/` 等寫法)→ --check 指名「檔案:行號 → 名稱」並 exit 1;
//       hook 印出來的話或註解指到不存在的 hook / .mjs、相對匯入從那個檔的資料夾算起找不到檔 → 同上;
//       宣告要掃的目錄裡有檔卻 0 份被收進來、或整趟 0 份文件 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成「沒有懸空引用」
//       (scripts/tests/gates/static/test-check-dangling-infra-ref.mjs 在隔離夾具裡逐面驗)
//       hook 三種死名都紅:檔案不在、出貨清單登記了但檔案不在、檔案在出貨資料夾但清單沒登記;
//       .json 的相對 `$schema` 指到不存在的檔(搬了檔、路徑沒跟著改)
//   綠: 引用全部解析得到時 exit 0;只讀檔(.yml 用 js-yaml 取簽出位置)+ 正規表示式,不讀時間、不依機器速度,重複跑結果相同;
//       meta-test 的「完整路徑、檔案在 → 綠」「workflow 帶簽出前綴、檔案在 → 綠」兩面證明綠不是靠略過
//       (2026-10-14 前帶目錄的引用與整個 .github/workflows 都是被略過的)
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { basename, join, posix, resolve } from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { scriptPathsByName } from '../../lib/script-placement.mjs'

const rootIndex = process.argv.indexOf('--root')
if (rootIndex !== -1 && !process.argv[rootIndex + 1]) {
  console.error('usage: check-dangling-infra-ref.mjs [--check] [--root <repo>]')
  process.exit(2)
}
const ROOT = rootIndex === -1 ? process.cwd() : resolve(process.argv[rootIndex + 1])
const CHECK = process.argv.includes('--check')

// ── scan scope(live governance docs;排除 mirror / 歷史凍結檔)──
// 2026-05-31(infra-audit P1):補 governance/memory — 原漏掉,memory infra ref 零機械防線
// (memory file 可 cite 不存在的 hook 而無人攔)。
// 2026-07-07(治理進化收尾):補 .github/workflows — CI yml 引用的 scripts/*.mjs|sh 同屬
// infra-self ref(workflow 引不存在的 script = release/CI 靜默斷鏈),納入同一 3-bucket 檢查。
const HOOK_TREE = 'packages/design-system/ds-canonical/hooks'
const SCAN_DIRS = [
  'packages/design-system/ds-canonical/skills',
  'packages/design-system/ds-canonical/rules',
  'packages/design-system/ds-canonical/references',
  'packages/design-system/ds-canonical/commands',
  'governance/memory',
  '.github/workflows',
  HOOK_TREE,
]
const SCAN_FILES = ['AGENTS.md', 'CLAUDE.md']
const EXCLUDE = /\/planning\/|\/scratch\/|\/retired\/|\/tmp\/|node_modules/
// 不是治理文件、只是剛好副檔名 .json 的檔(逐一列確切路徑,不用萬用字元、不按檔名或資料夾放寬):
// product-story-film 的剪輯引擎 npm 鎖檔(2026-11-30)—— npm 產生、版本逐一鎖定,裡面的 "bin" 值
// (tools/codemods/cli.mjs、lib/jiti-cli.mjs …)是安裝後套件內部的路徑,不是本 repo 的腳本引用;完整性照舊由 npm ci 驗 integrity。
// 同一個 skill 的 SKILL.md / references 與其他任何 package-lock.json 照常掃(scripts/tests/gates/static/test-check-dangling-infra-ref.mjs 兩面驗)。
const instrumentFailures = []
const NON_DOC_FILES = new Set([
  'packages/design-system/ds-canonical/skills/product-story-film/assets/engine/package-lock.json',
])

// ── annotation = 同行 marker 明確 disclaim「此 ref 本身故意不對應 live 檔」──
// 收緊原則(2026-05-30):只認直接 disclaim THIS ref 的 marker,拿掉 example/e.g./範例
// 這類通用字 — 否則任一行只要含「(e.g., …)」或「每則 … 範例」就讓真 dangling ref 假綠放行
// (anchor:check_story_anatomy.sh 被同行 `(e.g., "Badge …")` 假 annotate;
//  check_principles_canonical.sh 被 `Rule note + 範例` 假 annotate)。
// 2026-11-04(總帳 SM5)試過把「退役」「已刪」加進來:governance/memory/reference_auto_mode_sandbox_boundaries.md 有一行同時寫
// 「該鏡像 2026-08-04 已退役」與一個**活的** approval-evidence.mjs 引用 —— 擴字會把那個活引用一起放掉(marker 是整行判)。
// 所以不擴字;兩句歷史句改在句子裡寫明「檔案已不存在」。
const ANNOTATED = /retired|未實作|planned|待\s*ship|deprecated|mindset enforcement|@[a-z-]+-skip|@[a-z-]+-allow|folded|rename →|不存在/i

// ── infra name patterns(hook / script)──
// 名單 = hook 樹現在用到的全部開頭,`_` 開頭 = 給 hook 載入的共用段;新開頭沒列進來會讓那一支沒人查,由 hookNamesOnDisk() 對真樹核對(認不得 = 儀器失效)。
const HOOK_RE = /(?<![\w-])((?:(?:check|stop|inject|pre_edit|pre_write|pre_new|post_edit|post_tool|session_start|enforce|auto_regen|block|log|record|sync|chrome_header|governance_control)_[a-z0-9_]+|_[a-z][a-z0-9_-]*)\.(?:sh|py))\b/g
// Keep the complete repo-relative path when one is present.  The old pattern
// matched only the suffix after a dot, so
// `infra/governance/test/provider-surface.test.mjs` became `test.mjs` and was
// reported as a dangling script even though the referenced file existed.
const MJS_RE = /(?<![a-z0-9._/-])((?:[a-z0-9._-]+\/)*[a-z0-9][a-z0-9._-]*\.mjs)\b/gi

// ── where a referenced name could legitimately live on disk ──
// scripts/ 依「自己是什麼」分子資料夾(BL-315):裸的 .mjs 檔名照分類樹 + 第一層找(身分 = 檔名),不只看 scripts/<檔名>
let scriptsByName = null
function resolvesOnDisk(rawName) {
  // 指令範例用環境變數當資料夾(`node "$FLOW/check-flow.mjs"`)會被抓成 `FLOW/check-flow.mjs`:變數段不是路徑,去掉再找。
  const name = rawName.replace(/^[A-Z][A-Z0-9_]*\//, '')
  if (!name.endsWith('.mjs')) return hookNamesOnDisk().has(name)
  if (name.includes('/') && existsSync(join(ROOT, name))) return true
  if (!name.includes('/') && (scriptsByName ??= scriptPathsByName(ROOT)).has(name)) return true
  // ui-flow-tools = 隨 @qijenchen/storybook-config 出貨的流程畫布工具(ui-flow 技能呼叫);ds-canonical = 規則檔裡寫的 `hooks/lib/x.mjs`
  return ['scripts', 'packages/design-system/ds-canonical/hooks', 'packages/design-system/ds-canonical', 'packages/storybook-config/ui-flow-tools', '.']
    .some((dir) => existsSync(join(ROOT, dir, name)))
}

// 出貨給產品的 hook(canonical hook 樹的第二棵):fork manifest 的 hooks 在任一事件登記、檔案也真的在 FORK_ROOT 底下的那幾支(例:BL-714 (a) 的
// check_fork_product_quality.sh,正本 scripts/fork-hook-overrides/)。出貨了但沒登記的不會被叫到,登記了但檔案不在的是死名,兩種都不算存在。
const FORK_ROOT = 'packages/design-system/ds-canonical/fork'
const FORK_MANIFEST = `${FORK_ROOT}/manifest.json`

/**
 * 出貨 hook 的檔名(純函式):接 fork manifest 的 hooks 物件與「repo 相對路徑的檔在不在」的判定,回 { names, problem }。
 * hooks 不是物件 → problem(儀器失效由呼叫端決定怎麼紅);登記了但檔案不在 → 不算存在。
 */
function forkShippedHookNames(hooks, fileExists) {
  const names = new Set()
  if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return { names, problem: `讀不出 ${FORK_MANIFEST} 的 hooks(出貨 hook 的登記)` }
  for (const descriptors of Object.values(hooks)) {
    for (const descriptor of Array.isArray(descriptors) ? descriptors : []) {
      const file = descriptor?.file
      if (typeof file !== 'string' || !file) continue
      if (!fileExists(`${FORK_ROOT}/${file}`)) continue
      names.add(basename(file))
    }
  }
  return { names, problem: null }
}

/** root 底下 fork manifest 的 hooks(讀不到 / 不是 JSON → null)。 */
function readForkManifestHooks(root) {
  try { return JSON.parse(readFileSync(join(root, FORK_MANIFEST), 'utf8')).hooks } catch { return null }
}

// 真的存在的 hook 檔名:hook 樹(含 lib/、tests/、retired/)、產品端薄啟動檔,加上出貨給產品的 hook(fork manifest 登記而且檔案在,
// 判定 = forkShippedHookNames)。manifest 檔在卻讀不出來 = 儀器失效;整份沒有(夾具 repo)= 沒有出貨 hook 可認,只會讓更多名字紅。
const HOOK_HOMES = ['packages/design-system/ds-canonical/hooks', 'template/ds-product-template/.claude/hooks', 'packages/design-system/ds-canonical/fork/launchers']
let hookNames = null
function hookNamesOnDisk() {
  if (hookNames) return hookNames
  hookNames = new Set()
  const collect = (dir) => {
    let ents
    try { ents = readdirSync(join(ROOT, dir), { withFileTypes: true }) } catch { return }
    for (const e of ents) {
      if (e.isDirectory()) collect(`${dir}/${e.name}`)
      else if (/\.(?:sh|py)$/.test(e.name)) {
        hookNames.add(e.name)
        // 真樹第一層每一支都要被 HOOK_RE 認得,否則文件寫錯它的名字沒人會紅
        if (dir === HOOK_HOMES[0] && !e.name.match(HOOK_RE)) instrumentFailures.push(`${dir}/${e.name}:檔名開頭不在 HOOK_RE 的名單裡,文件引用它時沒人查`)
      }
    }
  }
  for (const home of HOOK_HOMES) collect(home)
  const shipped = forkShippedHookNames(readForkManifestHooks(ROOT), (p) => existsSync(join(ROOT, p)))
  if (shipped.problem && existsSync(join(ROOT, FORK_MANIFEST))) instrumentFailures.push(`${shipped.problem} —— 出貨 hook 量不到,不判`)
  for (const name of shipped.names) hookNames.add(name)
  return hookNames
}

// ── hook 程式檔裡的 .mjs 照程式怎麼找檔來判(文件的判法不變)──
//   ./、../ 開頭 → 從那個檔自己的資料夾算;帶資料夾 → 從 repo 根、hooks/、ds-canonical/、packages/design-system/ 找;
//   只有檔名 → hook 樹或 scripts/ 任何一層有這個檔就算(跟 hook 名一樣認檔名)。
//   變數或指令替換當資料夾($here/lib/x.mjs、$(dirname "$0")/lib/x.mjs)先拿掉那一段再找 —— 不拿掉就整條比不到,等於沒查。
const SHELL_DIR = /\$(?:\{[^{}]*\}|[A-Za-z_]\w*|\((?:[^()]|\([^()]*\))*\))"?\//g
let codeFileNames = null
function hookCodeRefExists(file, name) {
  if (!name.endsWith('.mjs')) return hookNamesOnDisk().has(name)
  if (/^\.\.?\//.test(name)) return existsSync(join(ROOT, posix.dirname(file), name))
  if (name.includes('/')) return ['.', HOOK_TREE, posix.dirname(HOOK_TREE), 'packages/design-system'].some((dir) => existsSync(join(ROOT, dir, name)))
  if (!codeFileNames) {
    codeFileNames = new Set()
    const collect = (dir) => {
      let ents
      try { ents = readdirSync(join(ROOT, dir), { withFileTypes: true }) } catch { return }
      for (const e of ents) e.isDirectory() ? EXCLUDE.test(`/${dir}/${e.name}/`) || collect(`${dir}/${e.name}`) : codeFileNames.add(e.name)
    }
    for (const dir of [HOOK_TREE, 'scripts']) collect(dir)
  }
  return codeFileNames.has(name)
}
// 註解裡「原 X」講的是它以前叫什麼、從哪支併進來,不是叫人去找。只認註解行、而且「原」緊貼在每一個 X 前面(「還原 X」不是)。
// 印出去的話照樣要寫明;`cat <<EOF` 裡 # 開頭的行也是印出去的話,不是註解。
const FORMER_NAME = /(?<![還復])原\s*(?:[\w.-]+\/)*$/
function commentLines(file, lines) {
  const comment = file.endsWith('.mjs') ? /^\s*(?:\/\/|\/?\*)/ : /^\s*#/
  let end = null
  return lines.map((line) => {
    if (end) { if (line.trim() === end) end = null; return false }
    if (comment.test(line)) return true
    if (file.endsWith('.sh')) end = /\bcat\b.*(?<!<)<<(?!<)-?\s*["'\\]?(\w+)/.exec(line)?.[1] ?? null
    return false
  })
}

// ── 收哪些檔 ──
// 散文文件收 .md / .json;.github/workflows 收 .yml / .yaml。2026-07-07 把 .github/workflows 加進 SCAN_DIRS 時 walk 只收
// .md / .json,14 支 workflow 一支都沒讀過,輸出只有一行「Scanned 120」看不出來 —— 宣告掃了、實際沒掃(M37 第八種形狀:
// 沒觀察到被讀成沒發生)。所以下面另外檢查「宣告的目錄有檔、卻 0 份收進來」,收不到就是儀器失效。
const WORKFLOW_DIR = '.github/workflows'
const isWorkflowFile = (rel) => rel.startsWith(`${WORKFLOW_DIR}/`) && /\.ya?ml$/.test(rel)
// hook 的提示是叫人(和 AI)照著做的話,指到不存在的檔一樣是死路。tests/ 是夾具,裡面的名字多半故意不存在,不收。
const inHookTests = (rel) => rel.startsWith(`${HOOK_TREE}/tests/`)
const isHookCode = (rel) => rel.startsWith(`${HOOK_TREE}/`) && !inHookTests(rel) && /\.(?:sh|py|mjs)$/.test(rel)
const isScannedDoc = (rel) => (/\.(md|json)$/.test(rel) && !inHookTests(rel)) || isWorkflowFile(rel) || isHookCode(rel)

function walk(dir, acc) {
  let ents
  try { ents = readdirSync(join(ROOT, dir), { withFileTypes: true }) } catch { return }
  for (const e of ents) {
    const rel = `${dir}/${e.name}`
    if (EXCLUDE.test(rel)) continue
    if (e.isDirectory()) walk(rel, acc)
    else if (isScannedDoc(rel) && !NON_DOC_FILES.has(rel)) acc.push(rel)
  }
}

function hasAnyFile(dir) {
  let ents
  try { ents = readdirSync(join(ROOT, dir), { withFileTypes: true }) } catch { return false }
  return ents.some((e) => {
    const rel = `${dir}/${e.name}`
    if (EXCLUDE.test(rel)) return false
    return e.isDirectory() ? hasAnyFile(rel) : e.isFile()
  })
}

const files = []
for (const d of SCAN_DIRS) {
  const before = files.length
  walk(d, files)
  if (files.length === before && hasAnyFile(d)) instrumentFailures.push(`${d}:目錄裡有檔,卻 0 份被收進掃描(收檔的副檔名規則沒對上這個目錄)`)
}
for (const f of SCAN_FILES) if (existsSync(join(ROOT, f))) files.push(f)
// 上面那幾處以外的現行 .md:只查 hook 名(.mjs 在元件文件裡多半是第三方範例)。不跟捷徑;產生檢視、第三方、講過去的 planning / archive 不掃。
// 同一趟收 .json 給下面的 `$schema` 判;fixtures 裡的檔是替別的位置寫的,不收。
// 根目錄 tmp/ 不進 git、整個不掃:別的檢查中途被中止會在 tmp/gate-scratch/ 留下規格副本,掃進去就是假紅。
const SKIP_DIR = new Set(['node_modules', '.git', '.claude', '.agents', '.codex', 'generated', 'planning', 'archive', 'dist', 'storybook-static', 'coverage', '.next'])
const hookOnlyFiles = []
const jsonFiles = []
const scanned = new Set(files)
function walkRepo(dir) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name) || (dir === '.' && e.name === 'tmp')) continue
    const rel = dir === '.' ? e.name : `${dir}/${e.name}`
    if (e.isDirectory()) walkRepo(rel)
    else if (e.isFile() && e.name.endsWith('.md') && !scanned.has(rel)) hookOnlyFiles.push(rel)
    else if (e.isFile() && e.name.endsWith('.json') && !/(?:^|\/)(?:fixtures|tmp)\//.test(rel)) jsonFiles.push(rel)
  }
}
walkRepo('.')
hookNamesOnDisk()
if (files.length === 0) instrumentFailures.push(`${ROOT}:0 份文件被掃到 —— 根目錄或掃描路徑錯了,不是「沒有懸空引用」`)

// ── workflow 裡的路徑相對於「簽出位置」,不是 repo 根(2026-10-14)──
//   `$GITHUB_WORKSPACE/`、`${GITHUB_WORKSPACE}/`、`${{ github.workspace }}/` = 主簽出的根;
//   actions/checkout 的 `with.path`(trusted / source / candidate / reference / recovery-tools)= 同一個 repo 簽在子目錄;
//   `$RUNNER_TEMP/<簽出 path>/` = release-recover.yml 把簽出搬到 RUNNER_TEMP 之後再呼叫。
// 三種變數寫法先統一成裸字:MJS_RE 的前置排除擋 `/`,`${{ github.workspace }}/scripts/x.mjs` 原樣整條比不到 = 靜默不檢查。
// 只拿掉「這支 workflow 自己宣告的簽出 path」,不猜別的前綴;RUNNER_TEMP 底下不是簽出的,照原樣判(找不到就紅)。
function workflowCheckoutPaths(f, text) {
  let doc
  try { doc = loadYaml(text) } catch (error) {
    instrumentFailures.push(`${f}:YAML 解析失敗,判不了簽出位置(${String(error.message).split('\n')[0]})`)
    return null
  }
  const paths = new Set()
  // workflow / job 層的 defaults.run.working-directory 會改變底下每一步的工作目錄,但這裡是逐行掃、對不到行屬於哪個 job
  // → 判不了相對路徑,照實報儀器失效(2026-12-07 盤點:repo 裡 0 處;真有人用時再把它接進 workflowLineWorkingDirs)
  const layered = [['workflow', doc?.defaults], ...Object.entries(doc?.jobs ?? {}).map(([id, job]) => [`job ${id}`, job?.defaults])]
    .filter(([, defaults]) => defaults?.run?.['working-directory'] !== undefined)
  if (layered.length) {
    instrumentFailures.push(`${f}:${layered.map(([where]) => where).join('、')} 有 defaults.run.working-directory,逐行掃描對不到步驟的工作目錄,判不了相對路徑`)
    return null
  }
  for (const job of Object.values(doc?.jobs ?? {})) {
    for (const step of job?.steps ?? []) {
      if (typeof step?.uses === 'string' && step.uses.startsWith('actions/checkout@') && typeof step.with?.path === 'string') {
        paths.add(step.with.path.replace(/^\.\//, '').replace(/\/+$/, ''))
      }
    }
  }
  return [...paths].sort((a, b) => b.length - a.length)
}
const normalizeWorkflowLine = (line) => line
  .replace(/\$\{\{\s*github\.workspace\s*\}\}|\$\{GITHUB_WORKSPACE\}|\$GITHUB_WORKSPACE\b/g, 'GITHUB_WORKSPACE')
  .replace(/\$\{\{\s*runner\.temp\s*\}\}|\$\{RUNNER_TEMP\}|\$RUNNER_TEMP\b/g, 'RUNNER_TEMP')
// ── 步驟的 working-directory(2026-12-07,0.1.0-beta.161 annot 規格核對必修 1)──
// GitHub 在步驟的 working-directory 底下跑 run 與自訂 shell(actions/runner ScriptHandler.cs:
// `workingDirectory = Path.Combine(workspaceDir, workingDirectory ?? string.Empty);`),那一步裡的相對路徑相對於它、不是 repo 根。
// 舊判法不看它:ci.yml apps/template 那步的 `node ../../scripts/gates/static/ci-tail-keep-annotations.mjs` 假紅;visual-regression.yml
// reference 那步的 `../scripts/…` 綠只是巧合(resolvesOnDisk 拿 scripts 當候選目錄,join('scripts', '../scripts/x') 剛好回到 scripts/x)。
// 逐行標出所在步驟的 working-directory:步驟 = `steps:` 底下同縮排的 `- ` 項目,到下一個同縮排項目或縮排更淺的行為止;
// 只標到步驟最後一個非註解行(步驟之間的註解屬於下一步的說明,不屬於上一步)。
function workflowLineWorkingDirs(lines) {
  const dirs = new Array(lines.length).fill(null)
  const indentOf = (line) => line.length - line.trimStart().length
  const isContent = (line) => line.trim() !== '' && !line.trimStart().startsWith('#')
  for (let i = 0; i < lines.length; i += 1) {
    const head = /^(\s*)steps:\s*$/.exec(lines[i])
    if (!head) continue
    let itemIndent = null
    let start = null
    let last = null
    const close = () => {
      if (start === null) return
      const key = new RegExp(`^ {${itemIndent}}(?:- |  )working-directory:\\s*['"]?([^'"#\\s]+)`)
      const dir = lines.slice(start, last + 1).map((line) => key.exec(line)?.[1]).find(Boolean)
      if (dir) for (let k = start; k <= last; k += 1) dirs[k] = dir.replace(/^\.\//, '').replace(/\/+$/, '')
    }
    let j = i + 1
    for (; j < lines.length; j += 1) {
      const line = lines[j]
      if (!isContent(line)) continue
      const indent = indentOf(line)
      const item = line.trimStart().startsWith('- ')
      if (itemIndent === null) {
        if (!item || indent < head[1].length) break
        itemIndent = indent
      }
      if (indent < itemIndent || (indent === itemIndent && !item)) break
      if (indent === itemIndent) { close(); start = j }
      last = j
    }
    close()
    i = j - 1
  }
  return dirs
}

function workflowRefToRepoPath(name, checkoutPaths, workingDirectory = null) {
  const underCheckout = (rest) => checkoutPaths.find((p) => rest.startsWith(`${p}/`))
  let rest = name
  if (rest.startsWith('GITHUB_WORKSPACE/')) rest = rest.slice('GITHUB_WORKSPACE/'.length)
  else if (rest.startsWith('RUNNER_TEMP/')) {
    const afterTemp = rest.slice('RUNNER_TEMP/'.length)
    if (!underCheckout(afterTemp)) return name
    rest = afterTemp
  } else if (workingDirectory || rest.split('/').includes('..') || rest.startsWith('./')) {
    // 相對路徑:相對於步驟的工作目錄(沒有 working-directory = 主簽出的根)。跑出根的留著 `..`,呼叫端判懸空
    rest = posix.normalize(posix.join(workingDirectory ?? '.', rest))
    if (rest === '..' || rest.startsWith('../')) return rest
  }
  const p = underCheckout(rest)
  return p ? rest.slice(p.length + 1) : rest
}

// 散文文件的 .mjs 一律驗存在(2026-11-04,總帳 SM5):原本散文只檢查「檔名開頭是 check / sync / audit … 那張清單」的 .mjs,
// 其餘略過 —— 裸檔名 `consumerctl.mjs`、`approval-evidence.mjs` 這種不在清單裡的,寫錯、搬走、刪掉都從沒被驗過(拿「檔名像不像
// infra」當「要不要驗」的代理,M37)。拿掉過濾後實測 19 筆:14 筆裸檔名 / 半截路徑(改成完整路徑)、3 筆套件建置產物
// `dist/index.mjs`(node_modules 裡第三方套件的檔,不是 repo 檔 → BUILD_ARTIFACT 排除)、2 筆早已寫明退役 / 已刪的歷史句(句子裡補「檔案已不存在」,ANNOTATED 不擴字,理由見上)。
// workflow 原本就不套過濾(2026-10-14)。
const BUILD_ARTIFACT = /^dist\//

const bucketB = [] // dangling-live(no annotation)= FAIL
const bucketA = [] // annotated-retired = disclosed OK
const seen = new Set()
let workflowCount = 0
let hookCodeCount = 0

for (const f of [...files, ...hookOnlyFiles]) {
  let text
  try { text = readFileSync(join(ROOT, f), 'utf8') } catch (error) {
    instrumentFailures.push(`${f}:讀不到(${error.code ?? error.message}),這一份等於沒掃`)
    continue
  }
  const workflow = isWorkflowFile(f)
  const hookOnly = !scanned.has(f)
  const checkoutPaths = workflow ? workflowCheckoutPaths(f, text) : []
  if (!checkoutPaths) continue
  if (workflow) workflowCount++
  const hookCode = !hookOnly && isHookCode(f)
  if (hookCode) hookCodeCount++
  const lines = text.split('\n')
  const lineWorkingDirs = workflow ? workflowLineWorkingDirs(lines) : []
  const isComment = hookCode ? commentLines(f, lines) : []
  lines.forEach((raw, i) => {
    const full = workflow ? normalizeWorkflowLine(raw) : hookCode ? raw.replace(SHELL_DIR, '') : raw
    // 第三方網址裡的路徑(unpkg 的 react-stately@3.51.0/dist/….mjs 等 benchmark 一手原文)不是本 repo 的檔:先拿掉;
    // 指回本 repo 的網址(ajenchen/design-system)照掃 —— 那種網址真的會指到被刪掉的腳本。同一行單獨提到、且正好是
    // 被拿掉網址最後檔名的字(「main.esm.mjs 第 37010 行」)也不算本 repo 的檔(2026-11-30 keyboard-model-sources.md 收的那幾條出處假紅 5 筆)
    const foreignUrls = [...full.matchAll(/https?:\/\/[^\s)）」>`]+/g)].map((m) => m[0]).filter((u) => !u.includes('ajenchen/design-system'))
    const foreignBasenames = new Set(foreignUrls.map((u) => u.split(/[?#]/)[0].split('/').pop()))
    const line = foreignUrls.reduce((s, u) => s.split(u).join(' '), full)
    const matches = [...line.matchAll(HOOK_RE), ...(hookOnly ? [] : line.matchAll(MJS_RE))]
    const refs = matches.map((m) => m[1]).filter((n) => !foreignBasenames.has(n))
    for (const name of refs) {
      if (BUILD_ARTIFACT.test(name)) continue
      // 註解行是寫給人看的說明,路徑照 repo 根讀;只有指令行(run / shell / env 值)相對於步驟的工作目錄
      const workingDirectory = workflow && !raw.trimStart().startsWith('#') ? lineWorkingDirs[i] : null
      const target = workflow ? workflowRefToRepoPath(name, checkoutPaths, workingDirectory) : name
      // 解析後還帶 `..` = 跑出簽出根,一律懸空(不給 resolvesOnDisk 的候選目錄 join 巧合對回去)
      if (hookCode ? hookCodeRefExists(f, name) : !(workflow && target.split('/').includes('..')) && resolvesOnDisk(target)) continue
      const key = `${f}:${i + 1}:${name}`
      if (seen.has(key)) continue
      seen.add(key)
      const shown = target === name ? name : `${name}(對到 repo 的 ${target})`
      const entry = { file: f, line: i + 1, name: shown, text: raw.trim().slice(0, 120) }
      // 檔名自己帶 folded / retired 這類字不算寫明,先拿掉檔名再看這一行
      const former = isComment[i] && matches.every((m) => m[1] !== name || FORMER_NAME.test(line.slice(0, m.index)))
      if (former || ANNOTATED.test(raw.split(name).join(' '))) bucketA.push(entry)
      else bucketB.push(entry)
    }
  })
}

// JSON 最上層的 `$schema` 也是引用:相對路徑從那個檔所在的資料夾算起。網址、`#` 開頭與絕對路徑不是指 repo 的檔。
let schemaRefCount = 0
for (const f of jsonFiles) {
  const text = readFileSync(join(ROOT, f), 'utf8')
  if (!text.includes('"$schema"')) continue
  let schema
  try { schema = JSON.parse(text)?.$schema } catch { continue } // 帶註解的設定檔(tsconfig 等)由讀它的工具判
  if (typeof schema !== 'string' || /^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(schema)) continue
  schemaRefCount++
  const target = posix.join(posix.dirname(f), schema)
  if (!target.startsWith('../') && existsSync(join(ROOT, target))) continue
  const line = text.split('\n').findIndex((l) => l.includes('"$schema"')) + 1
  bucketB.push({ file: f, line, name: schema, text: `$schema 從 ${posix.dirname(f)}/ 算起指不到檔` })
}

console.log('═══════════════════════════════════════════════════')
console.log('▶ Infra-ref integrity(dangling hook/script reference scan)')
console.log(`   Scanned ${files.length} governance docs(其中 workflow ${workflowCount} 支、hook 程式檔 ${hookCodeCount} 支);另 ${hookOnlyFiles.length} 份 .md 只查 hook 名、${schemaRefCount} 份 .json 查相對 $schema`)
console.log(`   Bucket A(annotated retired/未實作/folded/不存在 — OK): ${bucketA.length}`)
console.log(`   Bucket B(dangling LIVE — no annotation, FAIL):   ${bucketB.length}`)
console.log('═══════════════════════════════════════════════════')

if (instrumentFailures.length) {
  console.error('\n✗ INSTRUMENT-FAIL —— 掃描本身壞了,下面的計數不代表「沒有懸空引用」:')
  for (const m of instrumentFailures) console.error(`   ${m}`)
  process.exit(1)
}

if (bucketB.length) {
  console.error('\n🚨 Bucket B — dangling LIVE infra refs(修:repoint live 檔 OR 同行加 retired/未實作 標註):')
  for (const e of bucketB) console.error(`   ${e.file}:${e.line}  →  ${e.name}\n      « ${e.text} »`)
}

if (bucketB.length && CHECK) process.exit(1)
console.log(bucketB.length ? '\n⚠️  dangling-live refs present(non-check mode)' : '\n✅ No dangling-live infra refs')
process.exit(0)
