#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「「誰呼叫它(grep CI)」」
/**
 * @gate-contract
 *   保證: (1) 每一支註冊成 `test:*` / `check:*` 的 npm script 都有某個 workflow 觸達得到(直接、經 scripts 檔名、或經已觸達 script 的指令字串遞迴);
 *         (2) 每一支由共用跑法驗兩面(測試檔呼叫,或分道直接列閘)、而且會開瀏覽器的閘,它的 `--selftest`(對照組)都有 CI 瀏覽器 job 明確在跑 —— 不能只靠夜間 harness(一晚一次、只在 main 上,PR 的紅側要在 PR 裡證明);
 *         (3) 沒裝 Chromium 的 workflow job 不跑「包裝的閘裡有會開瀏覽器的」那種 meta-test —— 本機有瀏覽器所以收據照綠,到 CI 才紅
 *   紅: 虛構一支沒人跑的 test:* → 判未觸達;虛構一支只跑現況、不跑 --selftest 的瀏覽器閘 → 指名它(--selftest 兩面對照都在本檔);
 *       虛構一個沒裝瀏覽器的 job 直接或經 npm script 跑包了瀏覽器閘的 meta-test → 指名 job、meta-test 與那支閘
 *   綠: 全部觸達得到、全部瀏覽器閘的對照組都有人跑時綠;寫上 --selftest、直接跑其包裝、或用共用跑法的指令點名它即放行;不需要瀏覽器的閘不在第二條之列
 *   量法: 純文字靜態掃描 —— workflow yml + package.json scripts + 配對測試與閘的原始碼(runGateSelftestMeta 與 launch-browser 匯入),
 *         不開瀏覽器、與建置無關,重複跑結果恆等
 *
 * 「宣稱有閘、其實沒人跑」的 meta 閘(2026-09-08)
 *
 * ci.yml 自己的註解記過四次同一件事:distribute-column-widths、pagination、
 * AgentPanel 兩支、以及本輪新建的八支 —— 全都是「寫好了、有 selftest、
 * commit 說『紅綠由 CI 補』,但 CI 從來沒有呼叫過它」。
 *
 * 判準刻意收窄到**不會誤報**的一條:
 *   凡是註冊成 `npm run test:*` 的,CI 就必須觸達得到。
 * 理由:註冊成 test 就是宣告「這是要被跑的」。反過來,`scripts/` 底下會 exit(1)
 * 的檔案有 172 支,其中多數是工具或經由 build graph / deterministic chain 執行,
 * 拿它們當母體會產生一百多個假警報 —— 噪音閘比沒有閘更糟。
 *
 * 觸達的定義(遞迴):CI workflow 直接寫了 `npm run <name>`,或寫了它底下的
 * `scripts/x.mjs`,或某個已觸達的 npm script 的指令字串裡包含 `<name>`。
 *
 * 例外要寫在原地:package.json 的 script 名字加 `#no-ci` 後綴不行(npm 不允許註解),
 * 所以例外集中在本檔 NOT_A_PR_GATE,每一筆都要寫原因。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { basename, join, dirname } from 'node:path'
import { load as parseYaml } from 'js-yaml'
import { npmScriptReferences, readWorkflowSources, selftestScriptInvocations } from '../../lib/workflow-invocation-surface.mjs'
import { discoverGateMetaTestPairs, gateMetaSelftestTargets, isGateMember } from '../../lib/gate-meta-test-inventory.mjs'
import { GATE_META_ENTRYPOINT, gateMetaCommandTargets } from '../../lib/script-placement.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {}
const wfDir = join(ROOT, '.github', 'workflows')
const ci = readdirSync(wfDir).filter((f) => /\.ya?ml$/.test(f))
  .map((f) => readFileSync(join(wfDir, f), 'utf8')).join('\n')

// 這些不是 PR 閘,原因寫在旁邊。改動這份清單等於改動「什麼算閘」,要有理由。
const NOT_A_PR_GATE = new Map([
  ['test:governance-harnesses', '十分鐘等級的治理 harness 套件,ci.yml 明文說刻意排除在 PR 閘之外,另有 governance-harnesses.yml'],
  // 2026-09-21 全部修好並接進 CI 的 governance-control-plane job,因此**不再列為例外**:
  //   test:waived-self-review / test:governance-evidence-control-plane —— 同源:harness 來源清單未閉合
  //     (7 支 test-*.mjs 沒分類 + 一支測試自己用 new Function/--eval 違反來源政策,把整個 runner 擋住)
  //   test:provider-neutral-residue —— 8 筆 provider 專屬措辭缺 adapter/provenance 揭露
  //   test:governance-control-plane —— hook 語料總數寫死 61(實際 62)+ 全庫散落的空 .claude/.cc-writes 殘留
  // 留下這段註解是要記住:它們當初被列成例外的理由是「目前是紅的」,而那正是最不該放行的理由 ——
  // 紅燈沒有觀眾,就永遠不會有人修。
])

// All-Harness registry 也是一條真實執行路徑(governance-harnesses.yml → run-harnesses.mjs
// → infra/governance/providers/harness-registry.json)。不把它算進來的話,
// 由 registry 帶起來的 9 支會變成假警報 —— 噪音閘比沒有閘更糟。
let harnessRegistry = ''
try { harnessRegistry = readFileSync(join(ROOT, 'infra/governance/providers/harness-registry.json'), 'utf8') } catch { /* 沒有就算了 */ }

/**
 * 一條 npm script 點名的腳本。共用跑法的指令以「入口 + 閘」整段當一個單位:入口的檔名每支閘都一樣,
 * 只看它的話,CI 替別支閘叫過一次,這一支也會被讀成有人跑。
 */
const SCRIPT_UNIT = new RegExp(String.raw`(?:${GATE_META_ENTRYPOINT.replaceAll('.', '\\.')} )?scripts\/(?:[\w-]+\/)*[\w.-]+\.mjs`, 'g')
const scriptUnits = (command) => command.match(SCRIPT_UNIT) ?? []

const reachable = new Set()
for (const name of Object.keys(pkg)) {
  if (ci.includes(`npm run ${name}`) || ci.includes(`npm run --silent ${name}`)) reachable.add(name)
  const files = scriptUnits(pkg[name])
  if (files.some((f) => ci.includes(f) || harnessRegistry.includes(f))) reachable.add(name)
  if (harnessRegistry.includes(name)) reachable.add(name)
}
// 遞迴:已觸達的 script 指令裡提到的其他 script 也算觸達
for (let pass = 0; pass < 20; pass++) {
  let grew = false
  for (const parent of [...reachable]) {
    for (const name of Object.keys(pkg)) {
      if (reachable.has(name)) continue
      if ((pkg[parent] ?? '').includes(name)) { reachable.add(name); grew = true }
    }
  }
  if (!grew) break
}

// 母體 = `test:*` **與** `check:*`。
// 2026-09-21 補 `check:*` 的理由:`check:bundle-size` 與 `check:naming-structure` 兩支都是
// 會 exit(1) 的閘,都只註冊成 npm script、沒有任何 workflow 呼叫,於是一個從 2026-07-14、
// 一個從 2026-08-05 起就是紅的而沒有人看見。`check:` 跟 `test:` 一樣是「宣告這要被跑」的前綴。
const tests = Object.keys(pkg).filter((k) => k.startsWith('test:') || k.startsWith('check:'))
const missing = tests.filter((k) => !reachable.has(k) && !NOT_A_PR_GATE.has(k))
const excused = tests.filter((k) => NOT_A_PR_GATE.has(k))

console.log(`test:* / check:* 共 ${tests.length} 支;CI 觸達 ${tests.length - missing.length - excused.length},明列例外 ${excused.length},未觸達 ${missing.length}`)
for (const k of excused) console.log(`  ⏭  ${k} —— ${NOT_A_PR_GATE.get(k)}`)

// ── 第二條規則(2026-09-29,待辦總帳 G5):瀏覽器閘的**對照組**也要有人跑 ──
//
// 56 支 `scripts/test-<閘>.mjs` 包裝(lib/gate-selftest-meta.mjs:現況必綠 + `--selftest` 必紅)只在夜間 harness 的
// 拋棄式快照裡跑,而快照永不複製 gitignore 的建置產物 → 沒有 storybook-static → 36 支需要瀏覽器的包裝一律
// 「缺前置 → 略過 → exit 0」(2026-09-29 盤點)。那是設計:真正的紅側是 ci.yml 各瀏覽器 job(自己 build-storybook、
// 宣告 GOVERNANCE_BROWSER_REQUIRED=1、永不略過)。
// (2026-10-14 更正,SM2:夜間不再「恆略過」—— 需要瀏覽器的包裝現在住在 storybook: "lane-build" 的 gate-meta lane,
// 由 lane 先 build 再真跑、略過即紅(infra/governance/providers/harness-source-inventory.json pairedMeta.lanes)。
// 但夜間 lane 一晚只跑一次、而且只在 main 上,PR 改壞的對照組要等合併後隔天才看得到 —— 所以本條規則照舊:PR 的紅側在 PR 證明。)**但同一次盤點發現 5 支閘的 `--selftest` 在那些 job 裡也沒人跑**
// (dialog-coexistence / focus-indicator / overlay-shortcut-scope / pagination-narrow-ladder / virtual-cursor-modality):
// 兩邊都以為對方在跑,結果誰都沒跑,而且零訊號 —— 跟本檔第一條是同一種病(宣稱有對照組、其實沒人跑)。
// 判準:凡是有 meta-test 包裝、而且會開瀏覽器的閘,它的 `--selftest`(或直接跑它的包裝)必須出現在某個 workflow
// 或 workflow 觸達得到的 npm script 指令裡。不需要瀏覽器的包裝在快照裡真的會跑,不在此列。
// 沒有另寫測試檔的閘(分道直接列閘)一樣算有包裝:包裝就是共用跑法那條指令 `node scripts/lib/gate-selftest-meta.mjs <閘>`。
// 觸達文字 = 全部 workflow + 已觸達的 npm script 指令(同上面第一條的定義,不另造第二套)。
const reachableText = [ci, ...[...reachable].map((k) => pkg[k] ?? '')].join('\n')
export function browserGateControlGroupGaps(wrappers, text) {
  const controls = selftestScriptInvocations(text)
  const metaRuns = new Set(gateMetaCommandTargets(text).map((gate) => basename(gate)))
  return wrappers
    .filter((w) => w.browser)
    .filter((w) => !controls.has(`${w.stem}.mjs`) && !text.includes(`test-${w.stem}.mjs`) && !metaRuns.has(`${w.stem}.mjs`))
    .map((w) => w.stem)
}
const opensBrowser = (source) => /launch-browser\.mjs|from 'playwright'|playwright-core/.test(source)
// 配對的定義與 run-gate-meta-tests 同一支探索;這裡只看由共用跑法跑兩面的(手寫的配對測試不在此列)
const wrappers = discoverGateMetaTestPairs(ROOT)
  .filter(({ rel }) => isGateMember(rel) || readFileSync(join(ROOT, rel), 'utf8').includes('runGateSelftestMeta('))
  .map((w) => ({ ...w, browser: opensBrowser(readFileSync(join(ROOT, w.gateRel), 'utf8')) }))
const browserWrappers = wrappers.filter((w) => w.browser)
const controlGroupGaps = browserGateControlGroupGaps(wrappers, reachableText)
console.log(`meta-test 包裝 ${wrappers.length} 支,其中需要瀏覽器 ${browserWrappers.length} 支;對照組(--selftest)有 CI 瀏覽器 job 跑的 ${browserWrappers.length - controlGroupGaps.length},沒人跑的 ${controlGroupGaps.length}`)

// ── 第三條規則(2026-12-22):沒裝 Chromium 的 job 不跑包了瀏覽器閘的 meta-test ──
// 一支 meta-test 可以連跑同一族的幾支閘;把瀏覽器閘掛進 verify-static 跑的那一支,本機有 Chromium 照綠,CI 那個 job 開不起來 → 紅
//(2026-12-22 批次操作列那支就這樣掛錯過一次)。只判包裝(現況與 --selftest 兩趟都真的開瀏覽器);直接點名一支閘、只跑它的靜態段不在此列。
// 「會開」= 真的呼叫開瀏覽器(或走 ds-source-rows 代開);只從 launch-browser 匯入標記字串的(兩支只做伺服器端渲染)不算。
const startsBrowser = (source) => /\b(?:launchBrowser\w*|chromium\.launch\w*)\(|\/ds-source-rows\.mjs/.test(source)
export function browserMetaTestsInBrowserlessJobs(jobs, { packageScripts, readScript }) {
  const problems = []
  for (const { name, text } of jobs) {
    if (/playwright install/.test(text)) continue
    const seen = new Set()
    let surface = text
    for (let queue = [...npmScriptReferences(text).rootScripts]; queue.length;) {
      const script = queue.pop()
      if (seen.has(script) || !packageScripts[script]) continue
      seen.add(script); surface += `\n${packageScripts[script]}`
      queue.push(...npmScriptReferences(packageScripts[script]).rootScripts)
    }
    for (const meta of new Set(surface.match(/scripts\/tests\/(?:[\w-]+\/)*[\w.-]+\.mjs/g) ?? [])) {
      for (const gate of gateMetaSelftestTargets(readScript(meta))) if (startsBrowser(readScript(gate))) problems.push({ job: name, meta, gate })
    }
    // 指令直接點名閘(`node scripts/lib/gate-selftest-meta.mjs <閘>`)跟包裝一樣:兩趟都真的開瀏覽器
    for (const gate of gateMetaCommandTargets(surface)) if (startsBrowser(readScript(gate))) problems.push({ job: name, meta: GATE_META_ENTRYPOINT, gate })
  }
  return problems
}
const workflowJobs = Object.entries(readWorkflowSources(ROOT)).flatMap(([file, source]) => Object.entries(parseYaml(source)?.jobs ?? {})
  .map(([key, job]) => ({ name: `${file} ${key}`, text: (job.steps ?? []).map((step) => step.run ?? '').join('\n') })))
const readScript = (rel) => (existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel), 'utf8') : '')
const browserlessGaps = browserMetaTestsInBrowserlessJobs(workflowJobs, { packageScripts: pkg, readScript })
console.log(`workflow job ${workflowJobs.length} 個;沒裝 Chromium 卻跑到瀏覽器閘的 meta-test ${browserlessGaps.length} 支`)

if (process.argv.includes('--selftest')) {
  // 對照組 1:假裝有一支沒人跑的 test:*,這支必須抓到
  const fake = 'test:__selftest_never_called__'
  const named = (command, text) => scriptUnits(command).some((unit) => text.includes(unit))
  const viaMeta = (gate) => `node ${GATE_META_ENTRYPOINT} scripts/tools/${gate}.mjs`
  const ownUnit = !named(viaMeta('ghost'), viaMeta('other')) && named(viaMeta('ghost'), viaMeta('ghost')) && named('node scripts/tools/ghost.mjs --x', 'node scripts/tools/ghost.mjs')
  const saw = !reachable.has(fake) && !NOT_A_PR_GATE.has(fake) && ownUnit
  console.log(saw ? '\n✓ selftest:沒被 CI 觸達的 test:* 確實會被判為未觸達;CI 替別支閘叫過共用跑法,不算這一支也有人跑'
                  : `\n✗ selftest:虛構一支沒人跑的 test:* 卻沒被抓到(共用跑法以整條指令認=${ownUnit})`)
  // 對照組 2(兩面):一支虛構的瀏覽器閘 —— CI 文字裡沒有它的 --selftest 必須被抓到;寫上去之後必須放行;
  // 只跑現況(沒有 --selftest)也必須被抓到(那正是 G5 那 5 支的形狀)。
  const ghost = [{ stem: '__ghost_browser_gate__', browser: true }]
  const red = browserGateControlGroupGaps(ghost, 'node scripts/__ghost_browser_gate__.mjs\n').length === 1
  const green = browserGateControlGroupGaps(ghost, 'node scripts/__ghost_browser_gate__.mjs && node scripts/__ghost_browser_gate__.mjs --selftest\n').length === 0
  const wrapperGreen = browserGateControlGroupGaps(ghost, 'node scripts/test-__ghost_browser_gate__.mjs\n').length === 0
  const commandGreen = browserGateControlGroupGaps(ghost, 'node scripts/lib/gate-selftest-meta.mjs scripts/gates/browser/__ghost_browser_gate__.mjs\n').length === 0
    && browserGateControlGroupGaps(ghost, 'node scripts/lib/gate-selftest-meta.mjs scripts/gates/browser/other.mjs\nnode scripts/gates/browser/__ghost_browser_gate__.mjs\n').length === 1
  const nonBrowserIgnored = browserGateControlGroupGaps([{ stem: '__ghost_static_gate__', browser: false }], '').length === 0
  const combined = browserGateControlGroupGaps(ghost, 'node scripts/__ghost_browser_gate__.mjs --with-selftest').length === 0
  const separate = browserGateControlGroupGaps(ghost, 'node scripts/__ghost_browser_gate__.mjs && node scripts/other.mjs --with-selftest').length === 1
  const ok2 = red && green && wrapperGreen && commandGreen && nonBrowserIgnored && combined && separate
  console.log(ok2 ? '✓ selftest:瀏覽器閘只跑現況、沒人跑 --selftest 會被抓到;寫上 --selftest、直接跑包裝、用共用跑法的指令點名它就放行(點名別支不算);靜態閘不在此列'
                  : `✗ selftest:對照組判定壞了(只跑現況被抓到=${red} 寫上 selftest 放行=${green} 跑包裝放行=${wrapperGreen} 共用跑法的指令=${commandGreen} 靜態閘略過=${nonBrowserIgnored})`)
  // 對照組 3(兩面):沒裝瀏覽器的 job 直接跑、經 npm script 跑都要指名;裝了瀏覽器、或那支閘不開瀏覽器 → 放行
  const files = {
    'scripts/tests/gates/static/test-ghost.mjs': "runGateSelftestMeta('scripts/gates/static/ghost.mjs')\nrunGateSelftestMeta('scripts/gates/browser/ghost.mjs')\n",
    'scripts/tests/gates/static/test-plain.mjs': "runGateSelftestMeta('scripts/gates/static/ghost.mjs')\n",
    'scripts/gates/static/ghost.mjs': "import { INSTRUMENT_FAIL_MARKER } from '../../lib/launch-browser.mjs'\n", 'scripts/gates/browser/ghost.mjs': 'const browser = await launchBrowserOrSkip()\n',
  }
  const gaps = (text) => browserMetaTestsInBrowserlessJobs([{ name: 'job', text }], { packageScripts: { 'test:outer': 'npm run test:inner', 'test:inner': 'node scripts/tests/gates/static/test-ghost.mjs' }, readScript: (rel) => files[rel] ?? '' })
  const direct = gaps('node scripts/tests/gates/static/test-ghost.mjs')
  const rows = { 直接跑指名: direct.length === 1 && direct[0].gate === 'scripts/gates/browser/ghost.mjs', '經 npm script 指名': gaps('npm run test:outer').length === 1,
    裝了瀏覽器放行: gaps('npx playwright install chromium\nnode scripts/tests/gates/static/test-ghost.mjs').length === 0, 靜態閘放行: gaps('node scripts/tests/gates/static/test-plain.mjs').length === 0,
    指令點名瀏覽器閘指名: gaps('node scripts/lib/gate-selftest-meta.mjs scripts/gates/browser/ghost.mjs').length === 1, 指令點名靜態閘放行: gaps('node scripts/lib/gate-selftest-meta.mjs scripts/gates/static/ghost.mjs').length === 0 }
  const ok3 = Object.values(rows).every(Boolean)
  console.log(ok3 ? '✓ selftest:沒裝 Chromium 的 job 跑到包了瀏覽器閘的 meta-test 會被指名(直接、經 npm script、共用跑法的指令);裝了瀏覽器或純靜態閘就放行'
                  : `✗ selftest:第三條判定壞了(${Object.entries(rows).map(([k, v]) => `${k}=${v}`).join(' ')})`)
  process.exit(saw && ok2 && ok3 ? 0 : 1)
}

if (browserlessGaps.length) {
  console.error('\n✗ 下列 job 沒裝 Chromium(沒有 `playwright install`),卻跑到會開瀏覽器的閘 —— 本機有瀏覽器會綠,CI 開不起來就紅:')
  browserlessGaps.forEach(({ job, meta, gate }) => console.error(`  ${job}:${meta} → ${gate}`))
  console.error('\n  修法:把那支閘從這個 job 拿掉(夜間瀏覽器分道會跑它,PR 的兩面放到有裝 Chromium 的 job),或在這個 job 先裝 Chromium。')
  process.exit(1)
}

if (controlGroupGaps.length) {
  console.error('\n✗ 下列瀏覽器閘有 meta-test 包裝,但它的 --selftest 沒有任何 CI 瀏覽器 job 跑 —— 夜間 harness 一晚一次、只在 main 上跑,PR 改壞的對照組在 PR 裡從來沒被證明過:')
  controlGroupGaps.forEach((stem) => console.error(`  scripts/${stem}.mjs --selftest`))
  console.error('\n  修法:在跑它現況的那個 ci.yml 瀏覽器 job(或它的 npm script)加上 `node scripts/<閘>.mjs --selftest`。')
  process.exit(1)
}

if (missing.length) {
  console.error(`\n✗ 下列 test:* / check:* 沒有任何 CI workflow 觸達得到 —— 註冊成 test 就是宣告「這要被跑」:`)
  missing.forEach((k) => console.error(`  ${k}  →  ${pkg[k].slice(0, 100)}`))
  console.error('\n  修法二擇一:接進 .github/workflows,或寫進本檔 NOT_A_PR_GATE 並說明原因。')
  process.exit(1)
}
console.log('✓ 每一支 test:* / check:* 都有 CI 觸達得到')
