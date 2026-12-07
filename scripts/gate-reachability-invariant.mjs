#!/usr/bin/env node
/**
 * 不變式:**寫了閘就要有人跑它 —— 而且要分清楚「會擋 PR」與「只在夜間跑」。**
 *
 * 本 repo 反覆踩同一個病:spec 寫「由 xxx.mjs 機械強制」、腳本也真的存在、甚至還有包裝測試,
 * 但**沒有任何 CI workflow、npm script 或 hook 會呼叫它** —— 於是那條「機械強制」是假的,
 * 而且沒有任何訊號會告訴你。已知錨例:
 *   - 2026-09-18 推播閘:hook 存在、測試 6 個情境全綠,但整條路徑被 `requires: peer-cli` 擋掉,
 *     真實 session 從沒跑過(測試全都直接跑 hook 檔,沒走過真實入口)。
 *   - 2026-09-18 native/custom parity 閘:只掛在自述「非 required check」的 nightly。
 *   - ci.yml 註解自己記過兩次 distribute-column-widths / pagination 同一種病。
 *
 * 量法:把「執行面」當根(`.github/workflows/**`、`ds-canonical/hooks/**`、
 * `ds-canonical/skills/**`、`infra/governance/{test,lib}/**`、harness inventory),遞移展開它們提到的
 * `scripts/*.mjs`,算不出來的就是孤兒。名字像閘/測試的孤兒(`invariant|probe|audit|check|test-|gate`)才進判定 ——
 * 一次性工具腳本不在此列。
 *
 * **package.json 不是根(2026-09-27,N33)**:它只是 `npm run <name>` 的查表。舊量法把它當根,
 * 於是「從 ci.yml 拿掉一道閘」不會紅 —— package.json 還留著那條 script,閘就被判成可達
 * (拿「有一條 npm script 提到它」代替「CI 會跑它」,M37)。現在 npm script 只在**某個執行面真的
 * `npm run` 到它**時才算數(lib/workflow-invocation-surface.mjs;pre/post hook 與 npm script 互相呼叫都遞移),
 * 而且 workflow 的 `#` 註解整行剔除 —— ci.yml 註解裡記過的「這支沒被呼叫」病史,名字出現在那裡不算有人跑。
 * 對照組多兩面:只在 package.json 出現的合成閘必紅;只被 workflow 註解提到的合成閘必紅。
 *
 * **「有人跑」不等於「會擋」(2026-11-18,D10-02)**:上面那套把夜間 harness 也當執行面 —— 它真的每晚在跑,
 * 但 governance-harnesses.yml 檔頭自己寫「It is not a required check and never blocks the five-step release」。
 * 只問「有沒有人跑」,棘輪說只有 4 支孤兒;分開問「PR 上有沒有人跑」,2026-11-18 量到 25 支名字像閘的腳本只在夜間跑
 * (之後以 baseline 為準)—— 規格說它「機械強制」,PR 上卻沒有任何東西會因為它變紅
 * (M37 ④ 換了一層:拿「有人跑」代替「會擋」)。所以同一份掃描分三輪,每支腳本落在四類之一:
 *   PR 可達   根 = `on:` 帶 pull_request / pull_request_target / merge_group 的 workflow(與它們 `npm run` 到的 script)
 *             + hook 目錄裡的 .sh / .mjs(hook 寫入當下就跑,CI 的 hooks:test 也跑;.json 是資料)
 *             + 上面這些用**完整路徑**點名的 infra/governance 檔(例:ci.yml 直接 `node --test infra/governance/test/x.test.mjs`)。
 *             不用檔名比對 infra:harness-registry.mjs / harness-registry.test.mjs 的夾具字串會把 check-branch-protection 等
 *             只在夜間跑的腳本誤算成 PR 可達(2026-11-18 實測 6 支)。
 *   只在夜間  再加上 `on:` 只有 schedule(沒有 PR 事件)的 workflow、harness inventory、全部 infra/governance/{test,lib} 可執行檔
 *             (inventory 的 roots 就是 `infra/governance/test/**\/*.test.mjs`,harness 每晚全跑)。
 *             gate-meta 配對(run-gate-meta-tests.mjs 探索出來的)只在**探索者本身在那一輪可達**時才算;
 *             「可達」跟其他腳本同一套執行形狀 —— 只被讀原文(check-provider-neutral-ssot-residue.mjs 的
 *             `text('scripts/run-gate-meta-tests.mjs')`)不算有人跑它,所以 PR 一輪探索者不可達,配對與它們跑到的閘歸夜間。
 *   只在其他  只有寬口徑(下一行)才搆得到:技能文件的散文、hook / 腳本的註解、腳本裡**提到但不跑**的地方
 *             (assert 的期望值、複製清單、說明字串)、發布或手動觸發的 workflow。
 *   孤兒      連寬口徑都搆不到。寬口徑 = 2026-09-27 起的原量法(全部 workflow + hooks + skills + infra + harness,原文不剔註解)。
 * 兩輪窄口徑裡,**程式碼文字只認執行形狀**(2026-11-18,WP-18 反駁 #2;形狀定義的唯一住處是
 * lib/workflow-invocation-surface.mjs 的 execShapedText):腳本原文遞移展開、hook 的 .sh / .mjs、infra 的 .mjs 都先濾成
 * 「spawn / exec / fork / import 的引數(跨行)、流進這些引數的常數、shell 的 node / npm 指令行與它用到的變數」再比對。
 * 註解、assert、夾具資料、訊息裡出現的檔名一律不算有人跑。改這條之前,PR 一輪只剔註解 ——
 * test-run-deterministic-deep-audit.mjs:77 一行 `assert.deepEqual(… ['node', 'scripts/repository-hygiene-invariant.mjs', …])`
 * 就讓那支只在夜間跑的閘被算成 PR 可達、不在棘輪裡;同形的漏網 2026-11-18 量到 10 支(逐支見 commit)。
 * workflow 與 npm script 是指令面,原文提到即算(PR workflow 每一行提到腳本的都帶 `node`,2026-11-18 實查)。
 * 另外,`test-<stem>.mjs` 可達且原文提到 `<stem>.mjs` 時,`<stem>.mjs` 算被它跑到(gate-meta 配對的定義;
 * 2026-11-18 實查 121 支 meta-test 經 `runGateSelftestMeta(…)` 這個 helper 跑閘(lib/gate-selftest-meta.mjs#runGateSelftestMeta spawnSync 它的引數),
 * helper 呼叫本身不是執行形狀;121 支全是 test-<stem> 配對、原文都提到 <stem>.mjs,這條規則全數接得住)。
 * 已知近似 —— **雙向,不是上限**:
 *   少算 PR 可達(閘多報夜間 / 其他,看得見的方向):包一層的 helper(`run('scripts/x.mjs')`)、動態組字串
 *     (`node scripts/${name}`)、迴圈變數(`for (const g of GATES) spawnSync(…, [g])`)、腳本裡的 `npm run`(不解析)、
 *     資料驅動的執行計畫(governance-build-graph.json 的 stage 指令由 governance-build-graph.mjs 跑;2026-11-18 實測
 *     把它加進模型,名字像閘的分類一支都不變,所以沒加)。
 *   多算 PR 可達(閘默默放行,看不見的方向):PR workflow 裡被 job `if:` 跳過的步驟、hook 測試沒走到的分支、
 *     靜態 import 一支閘只為了拿它的函式(模組載入但它的檢查沒跑)、常數同名但不同作用域、
 *     檔名是另一支檔名的尾段(`includes` 比對,`stale-governance-check.mjs` 也會命中 `governance-check.mjs`)。
 *
 * **棘輪,不是一次到位**:現況有一批既有孤兒,一次全接進 CI 會同時炸開且無法評估落點。
 * 因此鎖 baseline(`scripts/gate-reachability-baseline.json`):**新增孤兒 = 紅**,既有孤兒清掉會提醒更新
 * baseline。數字只准往下,不准往上。要合法新增一支閘,就得同時把它接進某個執行面。
 * 「只在夜間」與「只在其他」兩類同樣棘輪,但只鎖**名字像閘、不是 test- 開頭**的那些:
 * test- 開頭的是測試,整套刻意不進 PR 閘(governance-harnesses.yml 檔頭「deliberately kept out of the PR gate」),
 * 配對 meta-test 的紅面在 PR 還是夜間跑,歸 audit-gate-meta-test-coverage 那一層管(D10-03),這裡只印數字、不重複鎖。
 *
 * @gate-contract
 *   保證: 名字像閘/測試的腳本,真的有執行面(CI workflow 直接或經 npm run / hook / skill / harness)會呼叫它;
 *        而且名字像閘、不是 test- 開頭的,要嘛在 PR 執行面以**執行形狀**跑得到(直接,或經 PR 會跑的腳本 spawn / exec / import 它;
 *        近似的方向與邊界見上方「已知近似」),要嘛記在 baseline 的「只在夜間」或「只在其他」清單裡(數字只准往下)
 *   紅: 新增一支沒有任何人呼叫的閘(或把某支從 CI 拿掉、只剩 package.json 那條 script)→ 指名它並紅;
 *       把一支閘從 PR 執行面拿掉、只剩夜間 harness / 排程 workflow 跑它 → 指名它「新增只在夜間可達」並紅;
 *       PR 會跑的腳本只在 assert / 資料 / 訊息裡提到它,不會讓它算成 PR 可達
 *   綠: 沒有新增時必須綠;selftest 每次注入 18 支合成腳本,期望類別全部由合成情境寫死(不從受測程式算出的值推回來):
 *       無人提到 / 只在 package.json / 只在 workflow 註解 → 孤兒;PR workflow 經 npm run / PR workflow 加 harness /
 *       PR 腳本用常數 + 跨行 spawnSync 跑的探索者 B 與它的配對(配對測試只用 helper 呼叫)/ hook 先放變數再 node "$VAR" / PR caller 本身 → PR;
 *       只在 harness / 只在排程 workflow / 探索者 A(排程 workflow 點名,PR 腳本只讀它原文)與它的配對 /
 *       PR 腳本只在 assert、夾具 package.json、console 訊息提到(另在 harness)→ 夜間;
 *       只在手動 workflow / 只在 hook 的註解、echo 字串、夾具寫檔 → 其他。
 *       每一支都必須落在它該在的那一類、而且該紅的那幾支要真的讓判定變紅,任一支落錯就是量具壞了
 *
 * 用法:
 *   node scripts/gate-reachability-invariant.mjs              判定
 *   node scripts/gate-reachability-invariant.mjs --update-baseline   接好線之後重記
 *   node scripts/gate-reachability-invariant.mjs --selftest    對照組(注入合成腳本,逐支驗它落在哪一類)
 */
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname, resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseWorkflowSemantics } from '../infra/governance/lib/workflow-trust.mjs'
import { discoverGateMetaTestPairs } from './lib/gate-meta-test-inventory.mjs'
import {
  execShapedText,
  executableLanguageOf,
  readWorkflowSources,
  readWorkspaceScripts,
  resolveWorkflowInvocationSurface,
  stripCodeCommentLines,
} from './lib/workflow-invocation-surface.mjs'
import { VALUE_ROLE_KINDS } from './lib/defense-health.mjs'
import { HUMAN_DUE_CHAIN_PARENT_TRIGGERS, defenseRowOwnFile, isCompatible, judgeDefenses, mentionsSkill, ratchet, skillClaims, skillDescription, stripCommentOnlyLines } from './lib/defense-trigger-model.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SELFTEST = process.argv.includes('--selftest')
// selftest 的合成出處檔(@value-source 的句子對照組;只在 --selftest 填)
const syntheticSourceTexts = {}
const UPDATE = process.argv.includes('--update-baseline')
const BASELINE = join(ROOT, 'scripts', 'gate-reachability-baseline.json')
const GATE_LIKE = /invariant|probe|audit|check|^test-|gate/
// 棘輪「只在夜間 / 只在其他」兩類的對象:名字像閘、不是測試(理由見檔頭)
const RATCHETED_GATE = (f) => GATE_LIKE.test(f) && !f.startsWith('test-')

// 對照組:每支合成腳本只出現在一種地方,各自必須落在註明的那一類 —— 兩面都驗,量具才不是抽籤。
const SYNTHETIC = 'synthetic-orphan-invariant.mjs'                         // 無人提到 → 孤兒
const SYNTHETIC_PKG_ONLY = 'synthetic-pkg-only-invariant.mjs'               // 只在 package.json → 孤兒(N33)
const SYNTHETIC_COMMENT_ONLY = 'synthetic-comment-only-invariant.mjs'       // 只在 PR workflow 的 # 註解 → 孤兒(N33)
const SYNTHETIC_VIA_NPM = 'synthetic-via-npm-invariant.mjs'                 // PR workflow `npm run` → script → PR
const SYNTHETIC_PR_AND_HARNESS = 'synthetic-pr-and-harness-invariant.mjs'   // PR workflow 直接跑 + 也在 harness → PR
const SYNTHETIC_HARNESS_ONLY = 'synthetic-harness-only-invariant.mjs'       // 只在 harness → 夜間(同一支換個地方 = 兩面)
const SYNTHETIC_SCHEDULED_ONLY = 'synthetic-scheduled-only-invariant.mjs'   // 只在 schedule workflow → 夜間
const SYNTHETIC_DISPATCH_ONLY = 'synthetic-dispatch-only-invariant.mjs'     // 只在 workflow_dispatch workflow → 其他
const SYNTHETIC_HOOK_COMMENT = 'synthetic-hook-comment-only-invariant.mjs'  // 只在 hook 的 # 註解 / echo 字串 / 夾具寫檔 → 其他(寬口徑才算)
// 以下為 WP-18 反駁 #1 / #2 的對照組:期望值全部由情境本身決定,不讀受測程式算出的任何值。
// 探索者 A / B 是合成的 gate-meta runner(各自探索一組配對),與真的 run-gate-meta-tests.mjs 在哪裡被點名無關。
const SYNTHETIC_PR_CALLER = 'synthetic-pr-caller.mjs'                       // PR workflow 直接跑;下面幾支的「提到」都寫在它裡面 → PR
const SYNTHETIC_RUNNER_TEXT = 'synthetic-meta-runner-a.mjs'                 // 探索者 A:排程 workflow 點名;PR caller 只 `text('scripts/…')` 讀它原文 → 夜間
const SYNTHETIC_PAIR_GATE = 'synthetic-pair-invariant.mjs'                  // A 探索出來的配對 → 夜間(寫死;反駁 #1)
const SYNTHETIC_PAIR_TEST = `test-${SYNTHETIC_PAIR_GATE}`
const SYNTHETIC_ASSERT_ONLY = 'synthetic-assert-only-invariant.mjs'         // PR caller 只在 assert / 夾具 package.json / console 訊息提到,另在 harness → 夜間(反駁 #2 E 形)
const SYNTHETIC_RUNNER_EXEC = 'synthetic-meta-runner-b.mjs'                 // 探索者 B:PR caller 用常數 + 跨行 spawnSync 真的跑它 → PR(反駁 #2 正面)
const SYNTHETIC_EXEC_PAIR_GATE = 'synthetic-exec-pair-invariant.mjs'        // B 探索出來的配對;配對測試只用 helper 呼叫它 → 靠 test-<stem> 規則 → PR
const SYNTHETIC_EXEC_PAIR_TEST = `test-${SYNTHETIC_EXEC_PAIR_GATE}`
const SYNTHETIC_HOOK_VAR = 'synthetic-hook-var-invariant.mjs'               // hook 先 GATE="…/scripts/…" 再 node "$GATE" → PR
const SYNTHETICS = [SYNTHETIC, SYNTHETIC_PKG_ONLY, SYNTHETIC_COMMENT_ONLY, SYNTHETIC_VIA_NPM, SYNTHETIC_PR_AND_HARNESS,
  SYNTHETIC_HARNESS_ONLY, SYNTHETIC_SCHEDULED_ONLY, SYNTHETIC_DISPATCH_ONLY, SYNTHETIC_HOOK_COMMENT,
  SYNTHETIC_PR_CALLER, SYNTHETIC_RUNNER_TEXT, SYNTHETIC_PAIR_GATE, SYNTHETIC_PAIR_TEST, SYNTHETIC_ASSERT_ONLY,
  SYNTHETIC_RUNNER_EXEC, SYNTHETIC_EXEC_PAIR_GATE, SYNTHETIC_EXEC_PAIR_TEST, SYNTHETIC_HOOK_VAR]

/** 量具本身讀不到 / 讀不懂輸入:不是判定,exit 2(沒量到 ≠ 沒有問題)。 */
const instrumentFail = (message) => { console.error(`✗ 量具失效:${message}`); process.exit(2) }

const read = (p) => { try { return readFileSync(p, 'utf8') } catch { return '' } }
const walk = (dir, out = []) => {
  let entries; try { entries = readdirSync(dir) } catch { return out }
  for (const name of entries) {
    if (name === 'node_modules' || name === '.git') continue
    const full = join(dir, name)
    let info; try { info = statSync(full) } catch { continue }
    if (info.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}
const SURFACE_EXT = /\.(ya?ml|json|sh|mjs|md)$/
// 窄口徑只讀「會被執行的檔」(.sh / .mjs),而且只讀其中執行形狀的那幾段(lib 的 execShapedText);
// .md 是說明文字、.json 是資料(hooks/lib/benchmark-citation-sources.json 之類),提到檔名不等於會跑它
const execShaped = (s) => execShapedText(s.text, executableLanguageOf(s.path))
const isExecutable = (s) => executableLanguageOf(s.path) !== null
const surface = (path) => ({ path: relative(ROOT, path), text: read(path) })

// 執行面 = 真的會把腳本跑起來的地方。**package.json 不在裡面**:它只是 `npm run` 的查表(見檔頭)。
const hookSurfaces = walk(join(ROOT, 'packages/design-system/ds-canonical/hooks')).filter((p) => SURFACE_EXT.test(p)).map(surface)
const skillSurfaces = walk(join(ROOT, 'packages/design-system/ds-canonical/skills')).filter((p) => SURFACE_EXT.test(p)).map(surface)
const infraSurfaces = [
  ...walk(join(ROOT, 'infra/governance/test')),
  ...walk(join(ROOT, 'infra/governance/lib')),
].filter((p) => SURFACE_EXT.test(p)).map(surface)
// harness 套件的成員清單:governance-harnesses.yml(夜間)→ run-harnesses.mjs → 這份 inventory,
// 逐一把成員跑起來。它是真的執行面,只是入口在 providers/ 而不是 workflows/ ——
// 漏掉它會讓 22 支真的每晚都在跑的測試被誤判成「沒人呼叫的孤兒」(2026-09-21)。
// 但它只在夜間跑、不擋任何東西(2026-11-18 起歸「只在夜間」那一輪,見檔頭)。
const harnessSurfaces = [surface(join(ROOT, 'infra/governance/providers/harness-source-inventory.json'))]
const workflows = readWorkflowSources(ROOT)
const packageScripts = JSON.parse(read(join(ROOT, 'package.json')) || '{}').scripts ?? {}
const workspaceScripts = readWorkspaceScripts(ROOT)
if (SELFTEST) {
  // 只在 package.json 出現:沒有任何 workflow / hook 會 `npm run` 到這條 script
  packageScripts['test:synthetic-pkg-only'] = `node scripts/${SYNTHETIC_PKG_ONLY}`
  // PR workflow:註解裡那行不該算數;`npm run` 那條經 package.json script 才是真的可達;直接 `node` 那條也是
  workflows['synthetic-selftest.yml'] = [
    'name: synthetic', 'on:', '  pull_request:', `# node scripts/${SYNTHETIC_COMMENT_ONLY}`, 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    '      - run: npm run test:synthetic-via-npm', `      - run: node scripts/${SYNTHETIC_PR_AND_HARNESS}`,
    `      - run: node scripts/${SYNTHETIC_PR_CALLER}`, '',
  ].join('\n')
  packageScripts['test:synthetic-via-npm'] = `node scripts/${SYNTHETIC_VIA_NPM} && node scripts/${SYNTHETIC_VIA_NPM} --selftest`
  // 只有 schedule 的 workflow(與 governance-harnesses.yml 同形):夜間;探索者 A 只在這裡被點名
  workflows['synthetic-nightly.yml'] = [
    'name: synthetic nightly', 'on:', '  schedule:', "    - cron: '0 3 * * *'", '  workflow_dispatch:', 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    `      - run: node scripts/${SYNTHETIC_SCHEDULED_ONLY}`, `      - run: node scripts/${SYNTHETIC_RUNNER_TEXT}`, '',
  ].join('\n')
  // 有 PR 事件、但不是 PR 必過那支(release-workflow.json ciWorkflow)、又有排程的 workflow(與 focus-deep-gates.yml 同形):
  // 宣告 pr-ci 要紅(PR 上那份不擋合併,不是 T4 的「必過」)
  workflows['synthetic-pr-sched.yml'] = [
    'name: synthetic pr+schedule', 'on:', '  pull_request:', '  schedule:', "    - cron: '0 4 * * 2'", 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    '      - run: echo synthetic', '',
  ].join('\n')
  // 只能手動觸發的 workflow:不擋 PR、也不是排程 → 其他
  workflows['synthetic-dispatch.yml'] = [
    'name: synthetic dispatch', 'on:', '  workflow_dispatch:', 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    `      - run: node scripts/${SYNTHETIC_DISPATCH_ONLY}`, '',
  ].join('\n')
  // harness inventory 片段:一支只在這裡、一支同時也在 PR workflow、一支 PR caller 只在 assert / 資料裡提到
  harnessSurfaces.push({ path: 'synthetic-harness-inventory.json', text: JSON.stringify({ suites: [{ members: [`scripts/${SYNTHETIC_HARNESS_ONLY}`, `scripts/${SYNTHETIC_PR_AND_HARNESS}`, `scripts/${SYNTHETIC_ASSERT_ONLY}`] }] }) })
  // hook:HOOK_COMMENT 只在註解 / echo 字串 / 夾具寫檔提到(寬口徑原文搆得到,窄口徑的執行形狀搆不到);
  // HOOK_VAR 先放進變數、再 `node "$GATE"`(真的跑它)
  hookSurfaces.push({
    path: 'packages/design-system/ds-canonical/hooks/synthetic-selftest.sh',
    text: [
      '#!/usr/bin/env bash', `# 見 scripts/${SYNTHETIC_HOOK_COMMENT}`,
      `echo "修好後跑 node scripts/${SYNTHETIC_HOOK_COMMENT} --update"`,
      `printf '%s\\n' 'process.exit(0)' > "$FIXTURE/scripts/${SYNTHETIC_HOOK_COMMENT}"`,
      `GATE="$PROJECT_DIR/scripts/${SYNTHETIC_HOOK_VAR}"`,
      'if [ -f "$GATE" ]; then', '  OUT=$(node "$GATE" --check 2>&1 || true)', 'fi', 'exit 0', '',
    ].join('\n'),
  })
}

// ── lane:這支 workflow 會不會擋 PR ──
// 看 `on:`,用 workflow identity 同一支 YAML 解析(infra/governance/lib/workflow-trust.mjs),不另寫一份 regex(M17)。
const PR_EVENTS = new Set(['pull_request', 'pull_request_target', 'merge_group'])
const workflowLane = (name, text) => {
  let events
  try { events = Object.keys(parseWorkflowSemantics(text).on) } catch (error) {
    instrumentFail(`讀不出 .github/workflows/${name} 的 on:(${String(error?.message ?? error).split('\n')[0]})—— 分不出它擋不擋 PR,不猜`)
  }
  if (events.some((event) => PR_EVENTS.has(event))) return 'pr'
  if (events.includes('schedule')) return 'scheduled'
  return 'other'
}
const lanes = Object.fromEntries(Object.entries(workflows).map(([name, text]) => [name, workflowLane(name, text)]))
const workflowsIn = (...wanted) => Object.fromEntries(Object.entries(workflows).filter(([name]) => wanted.includes(lanes[name])))

const SELF = 'gate-reachability-invariant.mjs'
const scripts = readdirSync(join(ROOT, 'scripts')).filter((f) => f.endsWith('.mjs'))
// 量具自己不當「呼叫者」:它的原始碼提到 baseline 裡每一支孤兒的檔名(還有對照組的合成名),
// 不排除的話它一被接進 CI,就會把所有它列出來的孤兒都「變成可達」——量具把自己量綠。
// 2026-09-18 實測:接進 CI 後對照組立刻假綠,就是這個自我參照。
const source = Object.fromEntries(scripts.filter((f) => f !== SELF).map((f) => [f, read(join(ROOT, 'scripts', f))]))
// 門檻出處另掃 scripts/lib 每一支(閘的判準常住在 lib 的 policy 模組裡;BL-279 剩餘 (2),0.1.0-beta.161 trig2c)—— 只給門檻那一段讀,不當呼叫者
const libSource = Object.fromEntries(readdirSync(join(ROOT, 'scripts/lib')).filter((f) => f.endsWith('.mjs')).map((f) => [f, read(join(ROOT, 'scripts/lib', f))]))
// gate-meta pair 是**動態探索**出來的:run-gate-meta-tests.mjs 掃 `scripts/test-<stem>.mjs`
// 且 `scripts/<stem>.mjs` 存在者全跑,沒有任何地方會字面提到它們的檔名。
// 只看「有沒有被字面提到」會把這些全判成孤兒 —— 那是拿「被提到」當「會被跑」的替身,
// 跟這支閘自己要守的病同一種(2026-09-21:41 支新 meta-test 全被誤判成孤兒)。
// 用同一支探索實作,不另寫一份規則(M17:同公式不得有第二個住所)。
const GATE_META_RUNNER = 'run-gate-meta-tests.mjs'
const pairs = discoverGateMetaTestPairs(ROOT)
// 動態探索的執行者 → 它會跑的檔:探索者本身在某一輪可達,它探索出來的檔就在那一輪可達
const discoveredBy = new Map([[GATE_META_RUNNER, pairs.map(({ file }) => file)]])
// test-<stem>.mjs → <stem>.mjs:meta-test 跑它的閘(多半經 runGateSelftestMeta helper,不是執行形狀,所以另立一條)
const pairGateOf = new Map(pairs.map(({ file, stem }) => [file, `${stem}.mjs`]))
if (SELFTEST) {
  for (const f of SYNTHETICS) { scripts.push(f); source[f] = `// 合成腳本 ${f}:只給對照組用\n` }
  // 探索者 A 的配對測試真的在跑它的閘(執行形狀);B 的配對測試只用 helper 呼叫(只有 test-<stem> 規則搆得到)
  source[SYNTHETIC_PAIR_TEST] = `spawnSync(process.execPath, ['scripts/${SYNTHETIC_PAIR_GATE}'])\n`
  source[SYNTHETIC_EXEC_PAIR_TEST] = `runGateSelftestMeta('scripts/${SYNTHETIC_EXEC_PAIR_GATE}')\n`
  discoveredBy.set(SYNTHETIC_RUNNER_TEXT, [SYNTHETIC_PAIR_TEST])
  discoveredBy.set(SYNTHETIC_RUNNER_EXEC, [SYNTHETIC_EXEC_PAIR_TEST])
  pairGateOf.set(SYNTHETIC_PAIR_TEST, SYNTHETIC_PAIR_GATE)
  pairGateOf.set(SYNTHETIC_EXEC_PAIR_TEST, SYNTHETIC_EXEC_PAIR_GATE)
  // PR caller:前四行只「提到」(assert 期望值 / 夾具 package.json / 訊息 / 讀原文,形狀照抄真實的
  // test-run-deterministic-deep-audit.mjs:77 與 check-provider-neutral-ssot-residue.mjs:318),後面才真的跑探索者 B
  source[SYNTHETIC_PR_CALLER] = [
    `assert.deepEqual(plan.argv, ['node', 'scripts/${SYNTHETIC_ASSERT_ONLY}', '--check'])`,
    `const fixture = { scripts: { 'x:check': 'node scripts/${SYNTHETIC_ASSERT_ONLY}' } }`,
    `console.log('修好後跑 node scripts/${SYNTHETIC_ASSERT_ONLY} --update')`,
    `const metaRunner = text('scripts/${SYNTHETIC_RUNNER_TEXT}')`,
    `const META = join(ROOT, 'scripts/${SYNTHETIC_RUNNER_EXEC}')`,
    'const result = spawnSync(process.execPath, [',
    '  META,',
    "  '--lane', 'x',",
    '], { cwd: ROOT })', '',
  ].join('\n')
}
// 窄口徑用:剔整行註解(test-<stem> 規則看它有沒有提到 <stem>)/ 只留執行形狀(遞移展開用)
const strippedSource = Object.fromEntries(Object.entries(source).map(([f, text]) => [f, stripCodeCommentLines(text)]))
const execSource = Object.fromEntries(Object.entries(source).map(([f, text]) => [f, execShapedText(text, 'js')]))

/**
 * 從一組根出發,算出會被跑到的 scripts/*.mjs。
 * @param {{ workflows: Record<string,string>, surfaces: string[], sources: Record<string,string> }} roots
 *   workflows 的 `#` 註解行由 resolver 剔除;surfaces / sources 由呼叫端決定原文或執行形狀
 */
const reachableFrom = ({ workflows: rootWorkflows, surfaces, sources }) => {
  const invocation = resolveWorkflowInvocationSurface({ workflows: rootWorkflows, packageScripts, workspaceScripts, extraSurfaces: surfaces })
  // 執行面直接提到的算可達(量具自己被 CI 呼叫,所以它本身是可達的)
  const reachable = new Set(scripts.filter((f) => invocation.corpus.includes(f)))
  const runnersReached = new Set()
  for (let changed = true; changed;) {
    changed = false
    const add = (f) => { if (!reachable.has(f)) { reachable.add(f); changed = true } }
    // 探索者自己得先在這一輪可達(跟其他腳本同一把尺:窄口徑只認執行形狀),它探索出來的東西才會被跑
    for (const [runner, files] of discoveredBy) {
      if (runnersReached.has(runner) || !reachable.has(runner)) continue
      runnersReached.add(runner)
      for (const f of files) add(f)
    }
    for (const [test, gate] of pairGateOf) if (reachable.has(test) && strippedSource[test]?.includes(gate)) add(gate)
    for (const f of scripts) {
      if (reachable.has(f)) continue
      for (const r of reachable) if (sources[r]?.includes(f)) { add(f); break }
    }
  }
  return { reachable, invocation, runnerReached: runnersReached.has(GATE_META_RUNNER), runnersReached }
}

// 寬口徑(2026-09-27 起的原量法,決定孤兒):全部 workflow + hooks + skills + infra + harness,原文
const wide = reachableFrom({
  workflows,
  surfaces: [...hookSurfaces, ...skillSurfaces, ...infraSurfaces, ...harnessSurfaces].map((s) => s.text),
  sources: source,
})
// PR 一輪:PR workflow + hook 可執行檔 + 被它們用完整路徑點名的 infra 檔;程式碼文字一律只留執行形狀
const hookExecutables = hookSurfaces.filter(isExecutable).map(execShaped)
const infraExecutables = infraSurfaces.filter(isExecutable)
const prProbeCorpus = resolveWorkflowInvocationSurface({ workflows: workflowsIn('pr'), packageScripts, workspaceScripts, extraSurfaces: hookExecutables }).corpus
const infraNamedByPr = infraExecutables.filter((s) => prProbeCorpus.includes(s.path))
const pr = reachableFrom({
  workflows: workflowsIn('pr'),
  surfaces: [...hookExecutables, ...infraNamedByPr.map(execShaped)],
  sources: execSource,
})
// PR + 夜間一輪:再加 schedule workflow、harness inventory(成員清單,提到即跑)、全部 infra 可執行檔
const nightly = reachableFrom({
  workflows: workflowsIn('pr', 'scheduled'),
  surfaces: [...hookExecutables, ...infraExecutables.map(execShaped), ...harnessSurfaces.map((s) => s.text)],
  sources: execSource,
})
// 三輪必須一層包一層(PR ⊆ PR+夜間 ⊆ 寬口徑);不是的話分類沒有意義
for (const [inner, outer, label] of [[pr, nightly, 'PR ⊆ PR+夜間'], [nightly, wide, 'PR+夜間 ⊆ 寬口徑']]) {
  const escaped = [...inner.reachable].filter((f) => !outer.reachable.has(f))
  if (escaped.length) instrumentFail(`${label} 不成立:${escaped.slice(0, 8).join(', ')} —— 窄口徑搆得到、寬口徑卻搆不到,剔註解或分 lane 的邏輯壞了`)
}

const classOf = (f) => (pr.reachable.has(f) ? 'pr' : nightly.reachable.has(f) ? 'nightly' : wide.reachable.has(f) ? 'elsewhere' : 'orphan')
const gateLike = scripts.filter((f) => GATE_LIKE.test(f)).sort()
const byClass = { pr: [], nightly: [], elsewhere: [], orphan: [] }
for (const f of gateLike) byClass[classOf(f)].push(f)
const orphans = byClass.orphan
const nightlyOnly = byClass.nightly.filter(RATCHETED_GATE)
const elsewhereOnly = byClass.elsewhere.filter(RATCHETED_GATE)

// ── 防線的觸發模型(BL-279):清單宣告的觸發 vs 機器算出的接線 ──
// 規則住 rule-placement.md「觸發層級」;判定表住 lib/defense-trigger-model.mjs;這裡只負責「列出實際有什麼、算出誰會跑它」。
// 上面三輪把 hook 算進 PR 可達(寫入當下就跑);這裡另算**只看 PR workflow** 的一輪 —— hook 不是信任邊界,
// 「宣稱 PR CI」要 PR workflow 真的跑得到(rule-placement.md 觸發層級補充 2)。
const REGISTRY = join(ROOT, 'packages/design-system/ds-canonical/references/failure-class-registry.json')
const SKILLS_ROOT = join(ROOT, 'packages/design-system/ds-canonical/skills')
const HOOKS_ROOT = join(ROOT, 'packages/design-system/ds-canonical/hooks')
let registry
try { registry = JSON.parse(read(REGISTRY)) } catch (error) { instrumentFail(`讀不出 failure-class-registry.json(${error.message})`) }
const defenseRows = Array.isArray(registry?.defenses) ? [...registry.defenses] : instrumentFail('failure-class-registry.json 沒有 defenses 陣列 —— 觸發模型的清單不存在,不猜')
const hookCiCopies = { ...(registry.hookCiCopies ?? {}) }
// 判的是「動作 / 對話 / 寫入當下的狀態」、不是 commit 進去的內容的 hook(BL-279 (b)):沒有可以在 CI 重判的東西,
// 改宣告它的伺服器端邊界(或明說沒有)。宣告住 registry.hookActionGuards;機器驗:已註冊、會擋、kind 合法、
// kind=action 必須至少掛在一個非檔案寫入的事件上(只掛在 Edit / Write 上的 hook 判的是內容,要 CI 那一份,不得用這條豁免)。
const hookActionGuards = { ...(registry.hookActionGuards ?? {}) }
// 資料驅動的執行計畫:governance-build-graph.mjs 照 governance-build-graph.json 每個 stage 的 check 指令與 runtimeEntrypoints 跑
//(上面三輪沒建模 —— 檔頭「已知近似」;2026-11-18 實測加進去名字像閘的分類一支都不變)。這裡的三輪要判「某一項檢查有沒有在 PR 跑」,
// 例如 knowledge-prune D8 的 memory 索引一致性只經這條路在 PR 跑(validate-memory-contract.mjs),不建模就會誤報,所以建模:
// 該輪跑得到 governance-build-graph.mjs → 計畫裡的指令與入口都算那一輪跑得到。
const BUILD_GRAPH_RUNNER = 'governance-build-graph.mjs'
let buildGraphPlanText = ''
try {
  const graph = JSON.parse(read(join(ROOT, 'scripts/governance-build-graph.json')) || '{}')
  const lines = []
  const visit = (node) => {
    if (Array.isArray(node)) { for (const item of node) visit(item); return }
    if (!node || typeof node !== 'object') return
    for (const key of ['check', 'generate']) if (Array.isArray(node[key]) && node[key].every((token) => typeof token === 'string')) lines.push(node[key].join(' '))
    if (Array.isArray(node.runtimeEntrypoints)) for (const entry of node.runtimeEntrypoints) if (typeof entry === 'string') lines.push(`node ${entry}`)
    for (const value of Object.values(node)) if (value && typeof value === 'object') visit(value)
  }
  visit(graph)
  buildGraphPlanText = lines.join('\n')
} catch { instrumentFail('讀不出 scripts/governance-build-graph.json —— 資料驅動的執行計畫量不到,不猜') }
const withDataPlans = (args) => {
  const first = reachableFrom(args)
  return first.reachable.has(BUILD_GRAPH_RUNNER) ? reachableFrom({ ...args, surfaces: [...args.surfaces, buildGraphPlanText] }) : first
}
const prWorkflowCorpus = resolveWorkflowInvocationSurface({ workflows: workflowsIn('pr'), packageScripts, workspaceScripts }).corpus
const prWorkflowOnly = withDataPlans({
  workflows: workflowsIn('pr'),
  surfaces: infraExecutables.filter((s) => prWorkflowCorpus.includes(s.path)).map(execShaped),
  sources: execSource,
})
const scheduledOnlyRound = withDataPlans({
  workflows: workflowsIn('scheduled'),
  surfaces: [...infraExecutables.map(execShaped), ...harnessSurfaces.map((s) => s.text)],
  sources: execSource,
})
const RELEASE_ORCHESTRATOR = 'release-orchestrator.mjs'
const releaseRound = withDataPlans({
  workflows: workflowsIn('other'),
  surfaces: [execShapedText(source[RELEASE_ORCHESTRATOR] ?? '', 'js')],
  sources: execSource,
})
releaseRound.reachable.add(RELEASE_ORCHESTRATOR)
const ROUNDS = { pr: prWorkflowOnly, scheduled: scheduledOnlyRound, release: releaseRound }
const lanesOf = (test) => Object.fromEntries(Object.entries(ROUNDS).map(([lane, round]) => [lane, test(round)]))
/** implementedBy / 指令探針 → 被哪幾輪跑到;`scripts/x.mjs` 走遞移展開,其餘(hook 加參數、npm script、可執行檔名)比對該輪的指令語料 */
const reachOf = (target) => {
  const text = String(target)
  const script = /^scripts\/([^/\s]+\.mjs)$/.exec(text)?.[1]
  if (script) return scripts.includes(script) ? lanesOf((round) => round.reachable.has(script)) : null
  const npm = /^npm:(.+)$/.exec(text)?.[1]
  if (npm) return lanesOf((round) => round.invocation.npmScripts.has(npm))
  const file = text.split(/\s+/)[0]
  if (file.includes('/') && !existsSync(join(ROOT, file))) return null
  return lanesOf((round) => round.invocation.corpus.includes(text))
}
const probeOf = (argv) => {
  if (argv[0] === 'node' && /^scripts\/[^/]+\.mjs$/.test(argv[1] ?? '')) return argv[1]
  if (argv[0] === 'npm' && argv[1] === 'run') return `npm:${argv.slice(2).find((token) => !token.startsWith('-'))}`
  if (argv[0] === 'npx') return argv.slice(1).find((token) => !token.startsWith('-'))
  return argv.join(' ')
}
// 實際有什麼:workflow / 技能 / deep audit 每條確定性指令 / knowledge-prune 每個維度 / 發版步驟
const workflowEvents = {}
for (const [name, text] of Object.entries(workflows)) {
  try { workflowEvents[name] = Object.keys(parseWorkflowSemantics(text).on) } catch { workflowEvents[name] = [] }
}
const skillTexts = Object.fromEntries(readdirSync(SKILLS_ROOT).filter((dir) => existsSync(join(SKILLS_ROOT, dir, 'SKILL.md'))).map((dir) => [dir, read(join(SKILLS_ROOT, dir, 'SKILL.md'))]))
let plan
try { plan = JSON.parse(read(join(ROOT, 'scripts/deep-audit-deterministic-plan.json'))) } catch (error) { instrumentFail(`讀不出 deep-audit-deterministic-plan.json(${error.message})`) }
// 帶 `--` 參數的計畫指令(node scripts/x.mjs --a --b=1):腳本被跑到還不夠,該輪語料裡要有一行(`\` 續行接起來)同時寫著腳本與每個參數 ——
// 2026-12-07 規格核對:`visual-audit.mjs --scope=all --matrix=theme-density` 被 PR 的 `--scope=changed` 冒充成 PR 可達。
// `npm run <別名> -- <參數>` 先把別名換回 package.json 裡的指令再比(`npm run a11y:check -- --gate` = `node scripts/audit-a11y.mjs --gate`)。
const roundLines = {}
const expandNpmAlias = (line) => line.replace(/npm run(?: --silent)? ([\w:.-]+)(?: --(?=\s|$))?/g, (whole, alias) => (typeof packageScripts[alias] === 'string' ? packageScripts[alias] : whole))
const linesOfRound = (lane) => (roundLines[lane] ??= String(ROUNDS[lane].invocation.corpus ?? '').replace(/\\\r?\n[ \t]*/g, ' ').split('\n').map(expandNpmAlias))
const commandLanes = (argv) => {
  const probe = probeOf(argv)
  const base = reachOf(probe)
  const flags = argv.slice(2).filter((token) => token.startsWith('--'))
  if (!base || argv[0] !== 'node' || probe !== argv[1] || !flags.length) return base
  return Object.fromEntries(Object.entries(base).map(([lane, reached]) => [lane, reached && linesOfRound(lane).some((line) => line.includes(argv[1]) && flags.every((flag) => line.includes(flag)))]))
}
const checks = Object.fromEntries((plan.commands ?? []).map((command) => {
  const argv = command.argv ?? []
  return [`check:deep-audit/${command.id}`, { probe: probeOf(argv), lanes: commandLanes(argv) ?? { pr: false, scheduled: false, release: false }, exact: argv[0] === 'node' && argv.slice(2).some((token) => token.startsWith('--')) }]
}))
const kpTexts = [join(SKILLS_ROOT, 'knowledge-prune/SKILL.md'), join(SKILLS_ROOT, 'knowledge-prune/references/prune-dimensions-d5-d10.md')].map(read).join('\n')
const kpDims = [...new Set([...kpTexts.matchAll(/^#### D(\d+) —/gm)].map((match) => Number(match[1])))].sort((a, b) => a - b)
if (!kpDims.length) instrumentFail('knowledge-prune 的維度一個都讀不到(`#### D<n> —` 標題)—— 量具壞了,不是「沒有維度」')
let releaseSteps
try { releaseSteps = JSON.parse(read(join(ROOT, 'infra/governance/release-workflow.json'))).steps.map((step) => step.id) } catch (error) { instrumentFail(`讀不出 release-workflow.json 的 steps(${error.message})`) }
// 機械觸發點 = 已註冊的 hook(遞移展開它們 source / 呼叫到的 hooks 檔)+ release-orchestrator.mjs(release:status 每輪印防線健康)
let registrations
try { registrations = JSON.parse(read(join(HOOKS_ROOT, 'registrations.json'))) } catch (error) { instrumentFail(`讀不出 hooks/registrations.json(${error.message})`) }
const registeredHooks = new Map()
const hookMatchers = new Map()  // hook → [{ event, tools }]
for (const [event, groups] of Object.entries(registrations.hooks ?? {})) for (const group of groups) for (const entry of group.hooks ?? []) {
  if (!entry.hook) continue
  registeredHooks.set(entry.hook, entry.outputMode ?? '')
  if (!hookMatchers.has(entry.hook)) hookMatchers.set(entry.hook, [])
  hookMatchers.get(entry.hook).push({ event, tools: String(group.matcher ?? '').split('|').filter(Boolean) })
}
const hookFiles = hookSurfaces.filter((s) => /\.(sh|py|mjs)$/.test(s.path) && !/\/(tests|retired)\//.test(s.path))
const triggerSurfaces = new Map(hookFiles.filter((s) => registeredHooks.has(s.path.split('/').pop())).map((s) => [s.path, stripCommentOnlyLines(s.text)]))
for (let grew = true; grew;) {
  grew = false
  for (const s of hookFiles) {
    if (triggerSurfaces.has(s.path)) continue
    const base = s.path.split('/').pop()
    if ([...triggerSurfaces.values()].some((code) => code.includes(base))) { triggerSurfaces.set(s.path, stripCommentOnlyLines(s.text)); grew = true }
  }
}
// release:status 每輪印的防線健康:orchestrator 本體 + 它的判定模組(到期的 T5 技能在那裡提出)
triggerSurfaces.set(`scripts/${RELEASE_ORCHESTRATOR}`, stripCommentOnlyLines(source[RELEASE_ORCHESTRATOR] ?? ''))
const DEFENSE_HEALTH_LIB = 'scripts/lib/defense-health.mjs'
if (!existsSync(join(ROOT, DEFENSE_HEALTH_LIB))) instrumentFail(`找不到 ${DEFENSE_HEALTH_LIB}(release:status 防線健康的判定模組)`)
if (!(source[RELEASE_ORCHESTRATOR] ?? '').includes("from './lib/defense-health.mjs'")) instrumentFail(`${RELEASE_ORCHESTRATOR} 沒有 import ${DEFENSE_HEALTH_LIB} —— 它提出的觸發不會被印出來,不能算觸發`)
triggerSurfaces.set(DEFENSE_HEALTH_LIB, stripCommentOnlyLines(read(join(ROOT, DEFENSE_HEALTH_LIB))))
const skillWiring = (name, text, parents = skillTexts) => {
  const claims = skillClaims(skillDescription(text))
  const triggers = [...triggerSurfaces].filter(([, code]) => mentionsSkill(code, name)).map(([path]) => path)
  const chainParents = Object.fromEntries(claims.chains.map((parent) => [parent, typeof parents[parent] === 'string' && parents[parent].includes(name)]))
  return { claims, triggers, chainParents }
}

if (SELFTEST) {
  // 對照組(兩面,期望值由情境寫死):合成的 workflow 已在上面注入(synthetic-selftest.yml = PR、synthetic-nightly.yml = 排程、
  // synthetic-dispatch.yml = 只手動)。這裡再注入合成技能 / hook / 清單列,全部走跟真資料同一條計算路徑。
  skillTexts['synthetic-monthly-skill'] = '---\nname: synthetic-monthly-skill\ndescription: Monthly scan of things.\n---\n'
  skillTexts['synthetic-wired-skill'] = '---\nname: synthetic-wired-skill\ndescription: Invoke quarterly(session_start 注入).\n---\nchains synthetic-chain-ok\n'
  skillTexts['synthetic-chain-broken'] = '---\nname: synthetic-chain-broken\ndescription: auto-chained by /synthetic-monthly-skill Phase 2.\n---\n'
  skillTexts['synthetic-chain-ok'] = '---\nname: synthetic-chain-ok\ndescription: auto-invoked by /synthetic-wired-skill Phase 3.\n---\n'
  skillTexts['synthetic-comment-only-skill'] = '---\nname: synthetic-comment-only-skill\ndescription: Invoke monthly.\n---\n'
  triggerSurfaces.set('packages/design-system/ds-canonical/hooks/synthetic-trigger.sh', stripCommentOnlyLines([
    '#!/usr/bin/env bash', '# 只在註解提到 /synthetic-comment-only-skill(註解不是觸發)',
    'if [ "$N" -gt 40 ]; then echo "門檻到了:先跑 /synthetic-wired-skill"; fi', '',
  ].join('\n')))
  // 門檻出處的對照組:沒寫出處 → 進「新增沒有出處」;出處檔不存在 / 檔裡沒有這個數 → 對不上;出處對得上 → 不出現
  source[SYNTHETIC_HOOK_VAR] += 'const SYNTHETIC_GAP_MAX_PX = 7\n'
  // 合成出處檔:第 1 行是規格「改過」的那一句(1.25 → 1.35,規格核對的同一個例子)、第 2–3 行同一句寫兩次、第 4 行中文數字
  syntheticSourceTexts['synthetic/value-source-spec.md'] = '對參考建置的比值門檻 1.35,底下的跑間雜訊另量。\n同一句:上限 3 次。\n同一句:上限 3 次。\n一格最多兩顆,第三顆起收進選單。\n格線寬 2。\n'
  const SYN_SPEC = 'synthetic/value-source-spec.md'
  source[SYNTHETIC_VIA_NPM] += '// @value-source: scripts/does-not-exist-anywhere.md:1 「上限 3」\nconst SYNTHETIC_GHOST_TOLERANCE_PX = 3\n'
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:5 「格線寬 2。」\nconst SYNTHETIC_WRONG_LIMIT = 987654321\n`
  // 句子改了(1.25 → 1.35)→ 紅並指名;同一句兩次 → 紅;只寫檔名(舊寫法)→ 紅;中文數字「兩」= 2 → 綠
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:1 「對參考建置的比值門檻 1.25,底下的跑間雜訊另量。」\nconst SYNTHETIC_STALE_RATIO = 1.25\n`
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:2 「同一句:上限 3 次。」\nconst SYNTHETIC_DUP_LIMIT = 3\n`
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}\nconst SYNTHETIC_FILE_ONLY_MAX = 2\n`
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:4 「一格最多兩顆」\nconst SYNTHETIC_CJK_MAX = 2\n`
  // 名字不像門檻(沒有 MAX / LIMIT…)但寫了出處 → 照樣驗那一句(句子改了照樣紅);沒寫出處 → 不算門檻、不進名單
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:1 「對參考建置的比值門檻 1.25,底下的跑間雜訊另量。」\nconst SYNTHETIC_STALE_STREAK = 1.25\nconst SYNTHETIC_PLAIN_STREAK = 7\n`
  // 出處指向程式自己 / 鎖檔(裡面剛好有這個數)→ 不算出處
  source[SYNTHETIC_EXEC_PAIR_GATE] += '// @value-source: scripts/gate-reachability-invariant.mjs:1 「SYNTHETIC_SELF_MAX = 987654321」\nconst SYNTHETIC_SELF_MAX = 987654321\n' // 存在、而且裡面真有這個數(就是這一行)
  source[SYNTHETIC_EXEC_PAIR_GATE] += '// @value-source: package-lock.json:1 「"lockfileVersion"」\nconst SYNTHETIC_LOCK_MAX = 1\n'
  // 多行說明(YAML 區塊寫法)裡的定期宣稱也要讀得到
  skillTexts['synthetic-multiline-skill'] = '---\nname: synthetic-multiline-skill\ndescription: >\n  Sweeps the design system\n  monthly for drift.\n---\n'
  source[SYNTHETIC_PAIR_GATE] += `const SYNTHETIC_OK_RATIO = 2 // @value-source: ${SYN_SPEC}:5 「格線寬 2。」\n`
  // scripts/lib 也在掃描範圍:沒出處 → 新增(id 前綴 lib/);有出處 → 綠。凍結名單裡 25 的那一筆原始碼改成 2500 → 「值改了」(下方注入 baseline)
  libSource['synthetic-lib-policy.mjs'] = 'export const SYNTHETIC_LIB_LIMIT = 9\n'
  libSource['synthetic-lib-sourced.mjs'] = `// @value-source: ${SYN_SPEC}:5 「格線寬 2。」\nexport const SYNTHETIC_LIB_OK_RATIO = 2\n`
  source[SYNTHETIC_HOOK_VAR] += 'const SYNTHETIC_RELAXED_MAX = 2500 // 凍結時是 25\n'
  // 借用:上一個常數那一行的出處不算下一個常數的出處(下一行的 B 沒寫 → 新增沒有出處)
  source[SYNTHETIC_PAIR_GATE] += `const SYNTHETIC_LENDER_RATIO = 2 // @value-source: ${SYN_SPEC}:5 「格線寬 2。」\nconst SYNTHETIC_BORROWER_RATIO = 2\n`
  // N3 @value-role 對照組:有類別有理由 → 不進凍結名單、記進 valueRoles;空理由 / 不認得的類別 → 紅;隔著宣告式不得借上一個常數的標記
  source[SYNTHETIC_PAIR_GATE] += '// @value-role: fixture — 造情境用的夾具寬度,改它不會放寬判定\nconst SYNTHETIC_FIXTURE_PX = 240\n'
  source[SYNTHETIC_PAIR_GATE] += 'const SYNTHETIC_EMPTY_ROLE_PX = 9 // @value-role: output-cap —\n'
  source[SYNTHETIC_PAIR_GATE] += 'const SYNTHETIC_BAD_ROLE_MS = 5 // @value-role: loose-criterion — 想把判準標成不是判準\n'
  source[SYNTHETIC_PAIR_GATE] += '// @value-role: control-injection — 對照組注入的延遲\nconst SYNTHETIC_ROLE_LENDER_MS = 40\nconst SYNTHETIC_ROLE_BORROWER_MS = 41\n'
  // hook 豁免的對照組:只掛在檔案寫入上的內容 hook 冒充 action → 紅;沒註冊的 → 紅(真資料的宣告是綠的那一面)
  hookActionGuards['check_story_invariants.sh'] = { kind: 'action', boundary: '合成對照組:內容 hook 冒充動作守門' }
  hookActionGuards['synthetic-unregistered-guard.sh'] = { kind: 'action', boundary: '合成對照組:沒有註冊的 hook' }
  hookActionGuards['check_escape_marker_abuse.sh'] = { kind: 'edit-context', boundary: '合成對照組:讀內容的 hook 冒充寫入當下狀態' }
  // 本體只讀 file_path、把整份輸入交給 lib/approval-evidence.mjs 判(lib 讀 new_string)→ 要指名 lib
  hookActionGuards['check_substantive_edit_approval_preflight.sh'] = { kind: 'edit-context', boundary: '合成對照組:內容交給 lib 判的 hook' }
  // PostToolUse 的 hook 冒充寫入當下狀態 → 紅
  hookActionGuards['check_tabs_content_chrome_body_double_gap.sh'] = { kind: 'edit-context', boundary: '合成對照組:寫入之後才跑的 hook' }
  checks['check:deep-audit/synthetic-nightly-check'] = { probe: `scripts/${SYNTHETIC_SCHEDULED_ONLY}`, lanes: reachOf(`scripts/${SYNTHETIC_SCHEDULED_ONLY}`) }
  checks['check:deep-audit/synthetic-pr-check'] = { probe: `scripts/${SYNTHETIC_PR_AND_HARNESS}`, lanes: reachOf(`scripts/${SYNTHETIC_PR_AND_HARNESS}`) }
  checks['check:deep-audit/synthetic-hook-only-check'] = { probe: `scripts/${SYNTHETIC_HOOK_VAR}`, lanes: reachOf(`scripts/${SYNTHETIC_HOOK_VAR}`) }
  const row = (id, trigger, reason, extra = {}) => ({ id, trigger, reason, retire: '合成對照組,selftest 結束即丟', costSeconds: 1, ...extra })
  defenseRows.push(
    row('workflow:synthetic-nightly.yml', 'pr-ci', 'T4'),
    row('workflow:synthetic-dispatch.yml', 'on-demand', 'service'),
    row('workflow:synthetic-ghost.yml', 'pr-ci', 'T4'),
    row('skill:synthetic-monthly-skill', 'human', 'T1'),
    row('skill:synthetic-wired-skill', 'ai-mechanical', 'T5'),
    row('skill:synthetic-chain-broken', 'on-demand', 'service'),
    row('skill:synthetic-chain-ok', 'on-demand', 'service'),
    row('skill:synthetic-comment-only-skill', 'ai-mechanical', 'T5'),
    row('check:deep-audit/synthetic-nightly-check', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-pr-check', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-hook-only-check', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-skill-only-check', 'ai-mechanical', 'T5'),
  )
  checks['check:deep-audit/synthetic-skill-only-check'] = { probe: 'scripts/synthetic-orphan-invariant.mjs', lanes: reachOf(`scripts/${SYNTHETIC}`) }
  // 帶參數的計畫指令:腳本在 PR 跑、參數沒人跑 → 紅;經 npm 別名、參數對得上 → 綠;
  // 相容的列帶 deviation:算不到接線 → 收進偏離名單(不紅);算得到 → 紅「已歸位」
  const differ = ['node', `scripts/${SYNTHETIC_PR_AND_HARNESS}`, '--matrix=synthetic-nobody-runs-this']
  checks['check:deep-audit/synthetic-args-differ'] = { probe: probeOf(differ), lanes: commandLanes(differ) }
  checks['check:deep-audit/synthetic-args-deviation'] = { probe: probeOf(differ), lanes: commandLanes(differ) }
  const viaAlias = ['node', `scripts/${SYNTHETIC_VIA_NPM}`, '--selftest']
  checks['check:deep-audit/synthetic-args-alias'] = { probe: probeOf(viaAlias), lanes: commandLanes(viaAlias) }
  checks['check:deep-audit/synthetic-healed-deviation'] = { probe: `scripts/${SYNTHETIC_PR_AND_HARNESS}`, lanes: reachOf(`scripts/${SYNTHETIC_PR_AND_HARNESS}`) }
  const deviation = { deviation: '合成對照組:相容的列、宣稱的觸發算不到接線時才准帶 deviation(≥ 20 字)' }
  defenseRows.push(
    row('workflow:synthetic-pr-sched.yml', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-args-differ', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-args-deviation', 'pr-ci', 'T4', deviation),
    row('check:deep-audit/synthetic-args-alias', 'pr-ci', 'T4'),
    row('check:deep-audit/synthetic-healed-deviation', 'pr-ci', 'T4', deviation),
  )
  // 人為觸發的到期條件:宣告對得上 → 綠;路徑不存在 / 出處那一句不在檔裡 → 紅;放在不是人為觸發的列 → 紅;沒宣告 → 進凍結名單的「新增」
  const quote = { file: 'AGENTS.md', quote: 'merge 前 invoke `/component-quality-gate`' }
  for (const name of ['synthetic-human-due', 'synthetic-human-ghost-path', 'synthetic-human-bad-quote', 'synthetic-human-nodue', 'synthetic-human-wrong-trigger']) {
    skillTexts[name] = `---\nname: ${name}\ndescription: Invoke when asked.\n---\n`
  }
  defenseRows.push(
    row('skill:synthetic-human-due', 'human', 'T1', { humanDue: { when: 'changed', paths: ['scripts/'], source: quote } }),
    row('skill:synthetic-human-ghost-path', 'human', 'T1', { humanDue: { when: 'changed', paths: ['synthetic/does-not-exist/'], source: quote } }),
    row('skill:synthetic-human-bad-quote', 'on-demand', 'service', { humanDue: { when: 'added', paths: ['scripts/'], source: { file: 'AGENTS.md', quote: '這一句不在任何一份開場檔裡' } } }),
    row('skill:synthetic-human-nodue', 'human', 'T1'),
    row('skill:synthetic-multiline-skill', 'on-demand', 'service', { humanDue: { when: 'changed', paths: ['scripts/'], source: quote } }),
    row('skill:synthetic-human-wrong-trigger', 'ai-mechanical', 'T5', { humanDue: { when: 'changed', paths: ['scripts/'], source: quote } }),
  )
  // Stop 回 decision: block 的 hook(governance-decision)也是會擋的:沒有 CI 那一份、也沒宣告守門 → 進「新增」
  registeredHooks.set('synthetic-decision-hook.sh', 'governance-decision')
  // G6 / G8 第 3 點的對照組(期望值寫死):有 CI 那一份的 hook 宣告成 ai-mechanical → 紅;動作守門宣告成 pr-ci → 紅;
  // 實際有的 provider adapter 清單沒有 → 紅;宣稱排程、PR 必過的那支卻跑同一條帶參數的指令 → 紅「性質變了」
  const hookRow = (hook) => defenseRows.find((item) => item?.id === `hook:${hook}`)
  if (hookRow('check_item_list_gap.sh')) Object.assign(hookRow('check_item_list_gap.sh'), { trigger: 'ai-mechanical', reason: 'T5' })
  if (hookRow('check_solo_workflow.sh')) Object.assign(hookRow('check_solo_workflow.sh'), { trigger: 'pr-ci', reason: 'T4' })
  defenseRows.splice(defenseRows.findIndex((item) => item?.id === 'adapter:codex'), 1)
  checks['check:deep-audit/synthetic-moved-to-pr'] = { probe: probeOf(viaAlias), lanes: commandLanes(viaAlias), exact: true }
  defenseRows.push(row('check:deep-audit/synthetic-moved-to-pr', 'scheduled', 'T4', { postSubmitWhy: '合成對照組:說 PR 裝不下,其實 PR 已經在跑同一條指令' }))
  // 帶 deviation 的列(宣稱排程、排程跑不到 → 偏離)指令搬進 PR → 仍要紅「性質變了」,不得被收成「仍偏離」(規格核對必修 2)
  checks['check:deep-audit/synthetic-deviation-moved-to-pr'] = { probe: probeOf(viaAlias), lanes: commandLanes(viaAlias), exact: true }
  defenseRows.push(row('check:deep-audit/synthetic-deviation-moved-to-pr', 'scheduled', 'T3', { deviation: '合成對照組:宣稱排程卻沒有任何排程跑它,現在 PR 必過的那支已經跑同一條指令' }))
  // 只在夜間的 test- 名單:拿掉一支真的 + 多一支不存在的 → 各自紅
  const harnessGroup = registry.nightlyTests?.groups?.harness
  if (harnessGroup?.members?.length) harnessGroup.members = [...harnessGroup.members.slice(1), 'test-synthetic-ghost-nightly.mjs']
  // humanDue 的 chained / requested(0.1.0-beta.161 trig2c):出處要是自己的檔、chained 的 parent 要在清單裡且有條件可跟、
  // requested 只給 on-demand / service。兩面:對得上 → 綠;各種寫錯 → 各自指名
  const ownSkill = (name) => `packages/design-system/ds-canonical/skills/${name}/SKILL.md`
  for (const name of ['synthetic-requested-ok', 'synthetic-chained-ok', 'synthetic-requested-on-human', 'synthetic-requested-foreign', 'synthetic-chained-ghost', 'synthetic-chained-no-mention', 'synthetic-chained-to-service', 'synthetic-runby-ai-ok', 'synthetic-runby-chained', 'synthetic-runby-foreign']) {
    skillTexts[name] = `---\nname: ${name}\ndescription: Invoke when asked.\n---\nOnly when the user asks for it. Runs after /synthetic-human-due finds work. Also runs after /synthetic-requested-ok.\n`
  }
  const chainQuote = (name) => ({ file: ownSkill(name), quote: 'Runs after /synthetic-human-due finds work' })
  defenseRows.push(
    row('skill:synthetic-requested-ok', 'on-demand', 'service', { humanDue: { when: 'requested', source: { file: ownSkill('synthetic-requested-ok'), quote: 'Only when the user asks for it' } } }),
    row('skill:synthetic-chained-ok', 'on-demand', 'service', { humanDue: { when: 'chained', parent: 'skill:synthetic-human-due', source: chainQuote('synthetic-chained-ok') } }),
    row('skill:synthetic-requested-on-human', 'human', 'T1', { humanDue: { when: 'requested', source: { file: ownSkill('synthetic-requested-on-human'), quote: 'Only when the user asks for it' } } }),
    row('skill:synthetic-requested-foreign', 'on-demand', 'service', { humanDue: { when: 'requested', source: quote } }),
    row('skill:synthetic-chained-ghost', 'on-demand', 'service', { humanDue: { when: 'chained', parent: 'skill:synthetic-does-not-exist', source: { file: ownSkill('synthetic-chained-ghost'), quote: 'Runs after /synthetic-does-not-exist' } } }),
    row('skill:synthetic-chained-no-mention', 'on-demand', 'service', { humanDue: { when: 'chained', parent: 'skill:synthetic-human-due', source: { file: ownSkill('synthetic-chained-no-mention'), quote: 'Only when the user asks for it' } } }),
    row('skill:synthetic-chained-to-service', 'on-demand', 'service', { humanDue: { when: 'chained', parent: 'skill:synthetic-requested-ok', source: { file: ownSkill('synthetic-chained-to-service'), quote: 'Also runs after /synthetic-requested-ok' } } }),
    // runBy: 'ai'(路徑條件成立時 AI 跑、不印「該由人看」):對得上 → 綠;掛在 chained → 紅;出處不是自己的檔 → 紅
    row('skill:synthetic-runby-ai-ok', 'on-demand', 'service', { humanDue: { when: 'changed', runBy: 'ai', paths: ['scripts/'], source: { file: ownSkill('synthetic-runby-ai-ok'), quote: 'Only when the user asks for it' } } }),
    row('skill:synthetic-runby-chained', 'on-demand', 'service', { humanDue: { when: 'chained', runBy: 'ai', parent: 'skill:synthetic-human-due', source: chainQuote('synthetic-runby-chained') } }),
    row('skill:synthetic-runby-foreign', 'on-demand', 'service', { humanDue: { when: 'changed', runBy: 'ai', paths: ['scripts/'], source: quote } }),
  )
}
const BLOCKING_MODES = new Set(['blocking', 'governance-context-or-block', 'governance-decision'])
/** 一支 hook 與它遞移 source / 呼叫到的 hooks 檔(去掉註解);找不到本體 = null。 */
const hookClosure = (hook) => {
  const start = hookFiles.find((s) => s.path.endsWith(`/${hook}`))
  if (!start) return null
  const closure = new Map([[start.path, stripCommentOnlyLines(start.text)]])
  for (let grew = true; grew;) {
    grew = false
    for (const s of hookFiles) {
      if (closure.has(s.path)) continue
      const base = s.path.split('/').pop()
      if ([...closure.values()].some((code) => code.includes(base))) { closure.set(s.path, stripCommentOnlyLines(s.text)); grew = true }
    }
  }
  return closure
}
const skillsWiring = Object.fromEntries(Object.entries(skillTexts).map(([name, text]) => [name, skillWiring(name, text)]))
// ── 「所有 infra」逐項列(G6;rule-placement.md「觸發層級」範圍)──
// 應有集合一律由 git ls-files 與宣告檔算(不手寫):已註冊的 hook、.husky、desired/github.json 的 profile、
// managed-repos.json 的消費 repo 與出貨給消費端的產生檢視、providers.json 會產生檢視的 provider。清單少一個 → 「實際有、清單沒有」紅並指名。
const gitFiles = (() => {
  try { return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean) }
  catch (error) { instrumentFail(`git ls-files 失敗(${String(error?.message ?? error).split('\n')[0]})—— 應有集合算不出來,不猜`) }
})()
if (!gitFiles.length) instrumentFail('git ls-files 回 0 個檔 —— 證明不了拿得到資料(M32),不當成「沒有 infra」')
const HOOKS_REL = 'packages/design-system/ds-canonical/hooks/'
const readJsonOrFail = (rel) => { try { return JSON.parse(read(join(ROOT, rel))) } catch (error) { return instrumentFail(`讀不出 ${rel}(${error.message})`) } }
const huskyFiles = gitFiles.filter((p) => p.startsWith('.husky/') && !p.startsWith('.husky/_/')).map((p) => p.slice('.husky/'.length))
const desiredGithub = readJsonOrFail('infra/governance/desired/github.json')
const protectionProfiles = Object.keys(desiredGithub.profiles ?? {})
if (!protectionProfiles.length) instrumentFail('infra/governance/desired/github.json 沒有任何 profile —— GitHub 端保護設定的應有集合算不出來')
const managedRepos = readJsonOrFail('infra/governance/inventory/managed-repos.json')
const consumerRepos = (managedRepos.repositories ?? []).filter((repo) => repo?.role && repo.role !== 'authority').map((repo) => repo.id)
const classification = readJsonOrFail('infra/governance/protected-root-classification.json')
// 出貨給消費端的產生檢視:protected-root-classification 的 generated-output 裡,路徑在消費端那幾棵樹(fork 檢視 / product-template 酬載 / template 鏡像)
const CONSUMER_VIEW = /^(?:packages\/design-system\/ds-canonical\/fork(?:\/|$)|packages\/design-system\/product-template(?:\/|$)|template\/)/
const consumerViews = (classification.entries ?? []).filter((entry) => entry?.classification === 'generated-output' && CONSUMER_VIEW.test(String(entry.path))).map((entry) => entry.id)
const providerRegistry = readJsonOrFail(classification.providerRegistryPath || 'packages/governance/canonical/providers.json')
const adapterProviders = (providerRegistry.providers ?? []).filter((provider) => provider?.adapter?.generate === true).map((provider) => provider.id)
if (!adapterProviders.length) instrumentFail('providers.json 沒有任何 adapter.generate = true 的 provider —— provider adapter 的應有集合算不出來')
// hook 的事實(給 judgeDefenses 比宣告 vs 實際):會不會擋、有沒有 CI 那一份、是不是動作守門
const hookFacts = Object.fromEntries([...registeredHooks].map(([hook, mode]) => [hook, {
  mode, blocking: BLOCKING_MODES.has(mode), ciCopy: Boolean(hookCiCopies[hook]?.length), guard: Boolean(hookActionGuards[hook]),
  events: [...new Set((hookMatchers.get(hook) ?? []).map(({ event }) => event))],
}]))
// 共用檔怎麼算:hooks 底下沒有註冊的 .sh / .py / .mjs(頂層 `_*.sh`、lib/*)不單獨列清單,但必須被某支已註冊 hook 遞移用到
//(同 triggerSurfaces 的展開法:本體與它 source / 呼叫到的 hooks 檔);沒人用 = 孤兒共用檔,紅並指名。
const trackedHookFiles = gitFiles.filter((p) => p.startsWith(HOOKS_REL) && /\.(sh|py|mjs)$/.test(p) && !/\/(tests|retired)\//.test(p))
// 展開用 git ls-files 的全部 hook 程式檔(含 .py;上面 hookFiles 只收 SURFACE_EXT,.py 不在裡面),去掉註解行再比對檔名
const trackedHookCode = new Map(trackedHookFiles.map((p) => [p, stripCommentOnlyLines(read(join(ROOT, p)))]))
const registeredClosure = new Set(trackedHookFiles.filter((p) => registeredHooks.has(p.split('/').pop())))
for (let grew = true; grew;) {
  grew = false
  for (const p of trackedHookFiles) {
    if (registeredClosure.has(p)) continue
    const base = p.split('/').pop()
    if ([...registeredClosure].some((user) => trackedHookCode.get(user)?.includes(base))) { registeredClosure.add(p); grew = true }
  }
}
if (SELFTEST) trackedHookFiles.push(`${HOOKS_REL}lib/_synthetic_orphan_shared.sh`)
const sharedHookFiles = trackedHookFiles.filter((p) => !registeredHooks.has(p.split('/').pop()))
const orphanSharedHookFiles = sharedHookFiles.filter((p) => !registeredClosure.has(p)).sort()
const unregisteredTopLevel = trackedHookFiles.filter((p) => !p.slice(HOOKS_REL.length).includes('/') && !registeredHooks.has(p.split('/').pop()) && !p.split('/').pop().startsWith('_'))
const defenseInventory = [
  ...Object.keys(workflows).map((name) => `workflow:${name}`),
  ...Object.keys(skillTexts).map((name) => `skill:${name}`),
  ...Object.keys(checks),
  ...kpDims.map((dim) => `check:knowledge-prune/D${dim}`),
  ...releaseSteps.map((id) => `release-step:${id}`),
  ...[...registeredHooks.keys()].map((hook) => `hook:${hook}`),
  ...huskyFiles.map((file) => `husky:${file}`),
  ...protectionProfiles.map((profile) => `protection:${profile}`),
  ...consumerRepos.map((id) => `consumer:${id}`),
  ...consumerViews.map((id) => `consumer:${id}`),
  ...adapterProviders.map((id) => `adapter:${id}`),
  // 閘腳本不逐支列(接線由上面三輪守);只為了「抓哪一類失效」(catches)才登記的閘一列 check:gate/<檔名去 .mjs>,實際有 = 那支腳本在
  ...defenseRows.filter((row) => /^check:gate\/[\w.-]+$/.test(String(row?.id)) && scripts.includes(`${row.id.slice('check:gate/'.length)}.mjs`)).map((row) => row.id),
]
// PR 必過的那支 workflow(release-workflow.json automation.ciWorkflow);讀不到 = 量具失效,不當成「全部都必過」
const requiredPrWorkflows = (() => {
  try {
    const file = JSON.parse(read(join(ROOT, 'infra/governance/release-workflow.json'))).automation?.ciWorkflow?.file
    if (typeof file !== 'string' || !workflows[file]) instrumentFail(`release-workflow.json automation.ciWorkflow.file(${file})不是存在的 workflow`)
    return [file]
  } catch (error) { instrumentFail(`讀不出 release-workflow.json 的 PR 必過 workflow(${error.message})`) }
})()
const defenseJudgement = judgeDefenses({
  rows: defenseRows, inventory: defenseInventory, workflowEvents, skills: skillsWiring, checks, reachOf, requiredPrWorkflows,
  knowledgePruneTriggered: (skillsWiring['knowledge-prune']?.triggers.length ?? 0) > 0,
  hooks: hookFacts,
})
// 會擋的 hook(outputMode blocking / governance-context-or-block)裡的確定性檢查要有 CI 那一份(rule-placement.md 觸發層級補充 2)。
// 宣告住 registry.hookCiCopies(hook → 守同一件事的 CI 指令);機器驗那條指令真的在 PR workflow 跑。還沒有的在凍結名單,只准縮。
// 會擋的輸出模式:blocking / governance-context-or-block(exit 2)與 governance-decision(Stop 回 decision: block,讓回合不結束;
// 2026-12-07 規格核對:原本漏了這一種,stop_self_audit.sh 不在任何一份名單)。與 scripts/audit-coverage-matrix.mjs 的可擋模式同一組。
const hookCopyErrors = []
for (const [hook, targets] of Object.entries(hookCiCopies)) {
  if (!registeredHooks.has(hook)) { hookCopyErrors.push(`hookCiCopies.${hook}:不是已註冊的 hook`); continue }
  for (const target of Array.isArray(targets) ? targets : []) {
    const reach = reachOf(target)
    if (!reach?.pr) hookCopyErrors.push(`hookCiCopies.${hook}:宣告的 CI 那一份「${target}」PR workflow 跑不到`)
  }
}
const FILE_WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit'])
const ACTION_GUARD_KINDS = new Set(['action', 'edit-context'])
for (const [hook, declaration] of Object.entries(hookActionGuards)) {
  const id = `hookActionGuards.${hook}`
  if (!registeredHooks.has(hook)) { hookCopyErrors.push(`${id}:不是已註冊的 hook`); continue }
  if (!BLOCKING_MODES.has(registeredHooks.get(hook))) hookCopyErrors.push(`${id}:不是會擋的 hook,不需要宣告`)
  if (hookCiCopies[hook]?.length) hookCopyErrors.push(`${id}:同時宣告了 CI 那一份,二選一`)
  if (!ACTION_GUARD_KINDS.has(declaration?.kind)) hookCopyErrors.push(`${id}:kind 必須是 action / edit-context`)
  if (typeof declaration?.boundary !== 'string' || declaration.boundary.trim().length < 12) hookCopyErrors.push(`${id}:boundary 要寫出伺服器端邊界(或明說沒有)`)
  if (declaration?.kind === 'action') {
    const actionSurface = (hookMatchers.get(hook) ?? []).some(({ event, tools }) => !['PreToolUse', 'PostToolUse'].includes(event) || tools.some((tool) => !FILE_WRITE_TOOLS.has(tool)))
    if (!actionSurface) hookCopyErrors.push(`${id}:kind action 卻只掛在檔案寫入上 —— 判的是內容,要 CI 那一份`)
  }
  if (declaration?.kind === 'edit-context') {
    // 只判寫入當下的狀態(分支 / 對話證據)、不讀寫進去的字:
    // (1) 只准掛在 PreToolUse(PostToolUse 時檔案已寫到硬碟,hook 讀的就是內容);
    // (2) hook 本體與它遞移 source / 呼叫到的 hooks 檔(同 triggerSurfaces 的展開法;2026-12-07 規格核對:只看本體會漏掉把整份輸入
    //     交給 lib 判的寫法)去掉註解後,讀了 new_string / old_string / content 就是在判內容。
    // 已知限制:只用寫入路徑判的(例如新檔放哪個資料夾)機器分不出來,宣告逐筆由審查讀。
    if ((hookMatchers.get(hook) ?? []).some(({ event }) => event !== 'PreToolUse')) hookCopyErrors.push(`${id}:kind edit-context 只能掛在 PreToolUse(掛在寫入之後 = 讀的是寫好的內容)`)
    const closure = hookClosure(hook)
    if (!closure) hookCopyErrors.push(`${id}:讀不到 hook 本體,無法驗它不讀內容`)
    else {
      const readers = [...closure].filter(([, code]) => /\bnew_string\b|\bold_string\b|\.content\b/.test(code)).map(([path]) => path.split('/').pop())
      if (readers.length) hookCopyErrors.push(`${id}:kind edit-context 卻讀了寫入的內容(new_string / old_string / content,在 ${readers.join('、')})—— 判的是內容,要 CI 那一份`)
    }
  }
}
// ── 「所有 infra」的其餘兩類(G6):hook 共用檔、只在夜間的 test- 腳本 ──
const infraErrors = []
for (const path of orphanSharedHookFiles) infraErrors.push(`hook 共用檔 ${path}:沒有任何已註冊的 hook 遞移用到它(共用檔算在用它的 hook 底下;沒人用 = 孤兒,接上或退役)`)
for (const path of unregisteredTopLevel) infraErrors.push(`hook ${path}:在 hooks 頂層、沒有註冊、也不是 _ 開頭的共用檔 —— 註冊它(並在清單加 hook: 列)或移走`)
// 只在夜間的 test- 腳本逐支列(原本只印數):每支歸一個 via —— harness(夜間 harness inventory 點名)/ gate-meta(run-gate-meta-tests.mjs 探索到的配對,
// 那支執行器 PR 不可達)/ scheduled-workflow(其餘:排程 workflow 跑到);清單 nightlyTests.groups.<via>.members 要與算出來的逐支相同。
const harnessText = harnessSurfaces.filter((surface) => !surface.path.startsWith('synthetic-')).map((surface) => surface.text).join('\n')
const pairFiles = new Set(pairs.map(({ file }) => file))
const nightlyTestVia = (file) => (harnessText.includes(`scripts/${file}`) ? 'harness' : pairFiles.has(file) ? 'gate-meta' : 'scheduled-workflow')
// 只在其他非 PR 面被提到的 test-(技能文件 / 註解 / 發布或手動 workflow):沒有任何逐列清單收它 → 紅(現況 0 支;要嘛接 PR、要嘛進夜間)
const elsewhereTests = [...byClass.elsewhere.filter((file) => file.startsWith('test-') && !SYNTHETICS.includes(file)), ...(SELFTEST ? ['test-synthetic-elsewhere-only.mjs'] : [])]
for (const file of elsewhereTests) infraErrors.push(`scripts/${file}:test- 腳本只在其他非 PR 面被提到(技能文件 / 註解 / 發布或手動 workflow),沒有逐列清單收它 —— 接上 PR(ci.yml)或夜間(harness inventory 會把它列進 nightlyTests)`)
const nightlyTestsActual = byClass.nightly.filter((file) => file.startsWith('test-') && !SYNTHETICS.includes(file)).sort()
const nightlyGroups = registry.nightlyTests?.groups
if (!nightlyGroups || typeof nightlyGroups !== 'object') infraErrors.push('failure-class-registry.json 沒有 nightlyTests.groups —— 只在夜間的 test- 腳本沒有逐支列')
else {
  const declaredVia = new Map()
  for (const [via, group] of Object.entries(nightlyGroups)) {
    const tag = `nightlyTests.groups.${via}`
    if (!['harness', 'gate-meta', 'scheduled-workflow'].includes(via)) infraErrors.push(`${tag}:via 只能是 harness / gate-meta / scheduled-workflow`)
    const asRow = { id: `check:${via}`, trigger: group?.trigger, reason: group?.reason, retire: group?.retire, postSubmitWhy: group?.postSubmitWhy }
    if (group?.trigger !== 'scheduled' || !isCompatible(asRow)) infraErrors.push(`${tag}:只在夜間跑的測試要宣告 scheduled + 理由(T4 要寫 postSubmitWhy:PR 為什麼裝不下;T3 = 沒 commit 也會變壞)`)
    if (!(typeof group?.retire === 'string' && group.retire.trim().length >= 10)) infraErrors.push(`${tag}:retire(退場 / 歸位條件)必須寫得出條件`)
    for (const member of Array.isArray(group?.members) ? group.members : []) {
      if (declaredVia.has(member)) infraErrors.push(`${tag}:${member} 重複(也在 ${declaredVia.get(member)})`)
      declaredVia.set(member, via)
    }
  }
  for (const file of nightlyTestsActual) {
    const via = nightlyTestVia(file)
    if (!declaredVia.has(file)) infraErrors.push(`nightlyTests:scripts/${file} 只在夜間跑(${via}),清單沒有 —— 加進 nightlyTests.groups.${via}.members,或接進 PR 執行面`)
    else if (declaredVia.get(file) !== via) infraErrors.push(`nightlyTests:scripts/${file} 清單寫 ${declaredVia.get(file)},實際由 ${via} 跑 —— 改了跑法沒同步`)
  }
  for (const [file, via] of declaredVia) {
    if (!nightlyTestsActual.includes(file)) infraErrors.push(`nightlyTests.groups.${via}:scripts/${file} 已不是只在夜間跑(${scripts.includes(file) ? `現在是 ${classOf(file)}` : '檔案不在了'})—— 從清單移除`)
  }
}
const hooksWithoutCiCopy = [...registeredHooks].filter(([hook, mode]) => BLOCKING_MODES.has(mode) && !(hookCiCopies[hook]?.length) && !hookActionGuards[hook]).map(([hook]) => hook).sort()

// ── 人為觸發的到期條件(BL-279 規格 (1);rule-placement.md「觸發層級」T1「需要人看了由機器偵測並提出」)──
// human / on-demand 的列要宣告 humanDue(什麼改動之後該由人看 + 寫著那一句的出處),由 release:status 防線健康的 dueHumanReviews 提出;
// 還寫不出條件的列在凍結名單 humanRowsWithoutDue,只准縮。這裡驗:路徑存在、出處那一句逐字在那個檔裡(空白不計)、讀的那一端真的接上。
const humanDueErrors = []
const humanRowsWithoutDue = []
const squash = (text) => String(text ?? '').replace(/\s+/g, '')
for (const row of defenseRows) {
  if (!['human', 'on-demand'].includes(row?.trigger)) continue
  const due = row.humanDue
  if (!due) { humanRowsWithoutDue.push(row.id); continue }
  for (const path of Array.isArray(due.paths) ? due.paths : []) {
    if (typeof path === 'string' && !existsSync(join(ROOT, path))) humanDueErrors.push(`${row.id}:humanDue.paths 的 ${path} 不存在(改名 / 搬家沒同步,條件永遠不會成立)`)
  }
  // chained / requested:出處要是這一列自己的檔(它自己寫著何時被叫 / 被誰串);chained 的 parent 要在清單裡、而且本身有到期條件或機械觸發
  // runBy: 'ai'(路徑條件成立時由 AI 跑)同理:出處要是它自己檔裡「何時跑」的那一句
  if (due.when === 'chained' || due.when === 'requested' || due.runBy === 'ai') {
    const own = defenseRowOwnFile(row.id)
    if (!own) humanDueErrors.push(`${row.id}:humanDue.when = ${due.when} 只給技能 / workflow 的列(要讀得到它自己的檔)`)
    else if (due.source?.file !== own) humanDueErrors.push(`${row.id}:humanDue.source.file 要是這一列自己的檔 ${own}(它自己寫著何時被叫的那一句),實得 ${due.source?.file}`)
  }
  if (due.when === 'chained') {
    const parent = defenseRows.find((candidate) => candidate?.id === due.parent)
    const parentName = String(due.parent ?? '').replace(/^[a-z-]+:/, '')
    if (!parent) humanDueErrors.push(`${row.id}:humanDue.parent ${due.parent} 不在清單裡(改名 / 刪除沒同步,跟著它的條件永遠不會成立)`)
    else if (!HUMAN_DUE_CHAIN_PARENT_TRIGGERS.includes(parent.trigger)) humanDueErrors.push(`${row.id}:humanDue.parent ${due.parent} 的 trigger 是 ${parent.trigger} —— 只有人為觸發或機械觸發的列才有到期條件可跟`)
    else if (parent.trigger === 'human' && !['added', 'changed'].includes(parent.humanDue?.when)) humanDueErrors.push(`${row.id}:humanDue.parent ${due.parent} 是人為觸發卻沒有自己的路徑條件(added / changed)—— 不准串到另一個串接上`)
    if (typeof due.source?.quote === 'string' && !due.source.quote.includes(`/${parentName}`)) humanDueErrors.push(`${row.id}:humanDue.source 那一句沒有提到 /${parentName} —— 出處要是「被它串」的那一句`)
  }
  const file = due.source?.file
  if (typeof file === 'string' && typeof due.source?.quote === 'string') {
    // 技能自己的 SKILL.md 讀 skillTexts(同一批檔讀進來的那一份;selftest 的合成技能也只在這裡)
    const skillFile = /^packages\/design-system\/ds-canonical\/skills\/([^/]+)\/SKILL\.md$/.exec(file)
    const text = skillFile && typeof skillTexts[skillFile[1]] === 'string' ? skillTexts[skillFile[1]] : existsSync(join(ROOT, file)) ? read(join(ROOT, file)) : null
    if (text === null) humanDueErrors.push(`${row.id}:humanDue.source.file ${file} 不存在`)
    else if (!squash(text).includes(squash(due.source.quote))) humanDueErrors.push(`${row.id}:humanDue.source 那一句不在 ${file} 裡 —— 出處對不上就是沒有出處`)
  }
}
humanRowsWithoutDue.sort()
if (!/export function dueHumanReviews\b/.test(read(join(ROOT, DEFENSE_HEALTH_LIB)))) instrumentFail(`${DEFENSE_HEALTH_LIB} 沒有 dueHumanReviews —— humanDue 沒有人讀,宣告了也不會提出`)
if (!/thresholdLedger:\s*\(\)\s*=>\s*readThresholdLedger\(/.test(source[RELEASE_ORCHESTRATOR] ?? '')) instrumentFail(`${RELEASE_ORCHESTRATOR} 沒有把門檻名單(含 @value-role 標記數)交給防線健康(thresholdLedger: () => readThresholdLedger(…))`)
if (!/humanRows:\s*readHumanDueRows\(\)/.test(source[RELEASE_ORCHESTRATOR] ?? '')) instrumentFail(`${RELEASE_ORCHESTRATOR} 沒有把清單的 humanDue 列交給防線健康(humanRows: readHumanDueRows())`)

// ── 門檻出處(BL-279 第 6 點;rule-placement.md「觸發層級」落地「門檻出處」)──
// 名字像閘的腳本裡,名字帶門檻字樣、值是數字字面值的常數 = 寫死的門檻。每一個要在同一行或上 3 行寫
// `@value-source: <檔>:<行> 「<該句逐字>」`(連「那一句」一起記;下方 VALUE_SOURCE 段);讀 spec / token 拿值的不是字面值,本來就不在這裡。
// 寫不出出處的既有門檻進凍結名單 unsourcedThresholds,只准縮 —— 寫不出真出處就不編(M36)。
// 範圍(0.1.0-beta.161 trig2c,BL-279 剩餘 (2)(6)):名字像閘的 scripts/*.mjs + scripts/lib 每一支(id 前綴 lib/);
// 凍結名單記「id=值」(等號右邊整個算式,空白壓成一格)—— 已列的門檻改了值(例 25 → 2500)就不是當初凍結的那一個,照樣紅。
const THRESHOLD_NAME = /(?:^|_)(?:MAX|MIN|LIMIT|BUDGET|THRESHOLD|TOLERANCE|CAP|EPS|EPSILON|MARGIN|RATIO|PCT|PERCENT|PX|MS|SECONDS|MINUTES|DAYS)(?:_|$)/
const THRESHOLD_LINE = /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*(-?\d[\d_]*(?:\.\d+)?)\b/
// 等號右邊整個算式(去掉行尾註解與分號,空白壓成一格):凍結名單記的「值」
const thresholdExpression = (line) => line.replace(/^[^=]*=\s*/, '').replace(/\s*\/\/.*$/, '').replace(/\s*;\s*$/, '').replace(/\s+/g, ' ').trim()
// 凍結名單一筆 = 「id=值」;id 本身不含 =
const splitThresholdEntry = (entry) => { const at = String(entry).indexOf('='); return at < 0 ? { id: String(entry), value: null } : { id: entry.slice(0, at), value: entry.slice(at + 1) } }
// @value-source 連「那一句」一起記(0.1.0-beta.161 trig2c 價值閘 ③;user 2026-12-07「我改過原則或工作規範等SSOT,相關的檢查應該也都應該要同步資訊不能用舊的去檢查吧？」):
//   寫法 `@value-source: <檔>:<行> 「<該句逐字>」`。機器驗:(1) 檔存在、不是程式 / 鎖檔;(2) 該句逐字(去掉空白比,換行不算)在檔裡**恰好一次**;
//   (3) 該句裡有這個值(獨立數字;0–10 的整數也認中文數字,例「一格最多兩顆」)。句子改了(例規格把 1.25 改成 1.35)→ (2) 紅並指名常數:
//   照新那一句改閘的值,或更新出處。行號只供人定位、閘不比(規格上方增刪行不該讓閘紅)。只寫檔名的舊寫法 → 紅:
//   「檔裡剛好有這個數」不等於規則寫著這個值(規格核對實測:同檔 1.25 出現 5 次,改掉出處那一句閘仍綠;42 個出處只有 7 個的值在檔裡只出現一次)。
//   分工(合回時注意):b161-trace 包的 `@implements`(scripts/lib/implements-trace.mjs)綁「防線實作哪條 canonical 規則」的整段雜湊,
//   只收 canonical 檔;本標記綁「門檻的值寫在哪一句」,出處可以是實測紀錄 / schema / token 檔。兩邊的「去空白逐字比」同義;
//   獨立數字判定不同:本標記允許單位緊接在數字後(1.5px、50ms、32KiB),`@implements` 的 value: 不允許 —— 合併成同一支前先對齊這一點。
const VALUE_SOURCE = /@value-source:\s*([^\s(),;:「]+)(?::(\d+))?\s*(?:「(.*)」)?/
const CJK_NUMERAL = '零〇一二兩三四五六七八九十百千萬'
const CJK_DIGIT = ['零〇', '一', '二兩', '三', '四', '五', '六', '七', '八', '九', '十']
// 該句裡有沒有這個值:前面不接英數字或小數點(T3、v2、beta.161 裡的數字不算)、後面不接數字或小數(1.25 裡沒有 1,單位字可以緊接)
const quoteHasValue = (quote, value) => {
  if (new RegExp(`(?<![\\w.])${value.replace('.', '\\.')}(?!\\d|\\.\\d)`).test(quote)) return true
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= 10 && new RegExp(`(?<![${CJK_NUMERAL}])[${CJK_DIGIT[n]}](?![${CJK_NUMERAL}])`).test(quote)
}
// 名字被掃到、但不是通過與否判準的常數(造情境的夾具尺寸 / 對照組注入量 / 輸出上限):逐行標 `@value-role: <類> — <理由>`
//(user 2026-05-27 認可的「P0 + 逐行 escape 註解」做法,governance/memory/feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md;
// 0.1.0-beta.161 trig2c 規格核對 N3)。位置規則同 @value-source(同一行或上 3 行、不得隔著別的宣告式借用);
// 類別只准三種、理由不得空 —— 寫錯就紅。標了的不進 unsourcedThresholds,改記 valueRoles(同樣進 baseline,PR diff 看得到;
// 數量印在 release:status 防線健康)。判準不放寬:真正的判準照樣要 @value-source 或留在凍結名單。
// 類別清單只住 lib/defense-health.mjs 的 VALUE_ROLE_KINDS(防線健康分類計數讀同一份)
const VALUE_ROLE = /@value-role:\s*([A-Za-z-]*)\s*(?:—|--?|:)?\s*(.*)$/
const valueRoleReason = (raw) => String(raw ?? '').replace(/\*\/\s*$/, '').trim()
const sourceFileCache = new Map(Object.entries(syntheticSourceTexts))
const sourceText = (file) => {
  if (!sourceFileCache.has(file)) sourceFileCache.set(file, existsSync(join(ROOT, file)) ? read(join(ROOT, file)) : null)
  return sourceFileCache.get(file)
}
const squashSpace = (text) => String(text ?? '').replace(/\s+/g, '')
const unsourcedThresholds = []
const valueRoles = []
const thresholdErrors = []
let thresholdCount = 0
const thresholdScan = [
  ...scripts.filter(RATCHETED_GATE).sort().map((f) => [f, source[f]]),
  ...Object.keys(libSource).sort().map((f) => [`lib/${f}`, libSource[f]]),
]
for (const [f, text] of thresholdScan) {
  const lines = String(text ?? '').split('\n')
  lines.forEach((line, index) => {
    const match = THRESHOLD_LINE.exec(line)
    if (!match) return
    // 名字不像門檻、但寫了 @value-source 的常數(例 DEFENSE_ESCALATE_NON_GREEN_STREAK)也驗那一句 —— 宣告了出處就要對得上;
    // 只是不算進門檻數、沒寫出處也不進凍結名單
    const named = THRESHOLD_NAME.test(match[1])
    if (named) thresholdCount += 1
    const value = match[2].replace(/_/g, '')
    // 同一行或上 3 行裡離常數最近的那一個宣告(不是第一個:相鄰兩個常數各自宣告時不得互相借用)。
    // 上面的宣告與常數之間不得隔著另一個宣告式(const / let / var),宣告本身也不得寫在別的宣告式那一行 ——
    // 否則沒寫出處的常數會借到上一個常數的出處(0.1.0-beta.161 trig2c 補出處時發現的借用路徑)
    const DECLARATION = /^\s*(?:export\s+)?(?:const|let|var)\s/
    let sourceHit = VALUE_SOURCE.exec(line)
    if (!sourceHit) {
      for (let above = index - 1; above >= Math.max(0, index - 3); above -= 1) {
        if (DECLARATION.test(lines[above])) break
        const hit = VALUE_SOURCE.exec(lines[above])
        if (hit) { sourceHit = hit; break }
      }
    }
    const [, declared, declaredLine, quote] = sourceHit ?? []
    if (!named && !declared) return
    const id = `${f}:${match[1]}`
    if (!declared) {
      let role = VALUE_ROLE.exec(line)
      if (!role) {
        for (let above = index - 1; above >= Math.max(0, index - 3); above -= 1) {
          if (DECLARATION.test(lines[above])) break
          const hit = VALUE_ROLE.exec(lines[above])
          if (hit) { role = hit; break }
        }
      }
      if (!role) { unsourcedThresholds.push(`${id}=${thresholdExpression(line)}`); return }
      const [, kind, reason] = role
      if (!VALUE_ROLE_KINDS.includes(kind)) { thresholdErrors.push(`${id}:@value-role 的類別「${kind}」不認得 —— 只准 ${VALUE_ROLE_KINDS.join(' / ')}`); return }
      if (!valueRoleReason(reason)) { thresholdErrors.push(`${id}:@value-role: ${kind} 沒寫理由 —— 標記必須帶理由(${kind} — <為什麼它不是通過與否的判準>)`); return }
      valueRoles.push(`${id}=${kind}`)
      return
    }
    const text = sourceText(declared)
    if (text === null) { thresholdErrors.push(`${id}:@value-source 指的 ${declared} 不存在`); return }
    // 出處要是該領域的 spec / token / 規則文件:程式本身(scripts/ 底下任何一支,含這支自己)與鎖檔裡「剛好有這個數」不算出處
    //(2026-12-07 規格核對 gates N1:寫自己或 package-lock.json 就過)
    if (/^scripts\//.test(declared) || /(?:^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(declared)) {
      thresholdErrors.push(`${id}:@value-source 指的 ${declared} 是程式或鎖檔,不是出處 —— 指向寫著這個值的 spec / token / 規則文件`); return
    }
    if (!declaredLine || !squashSpace(quote)) {
      thresholdErrors.push(`${id}:@value-source 只寫了檔(${declared}),沒連那一句 —— 寫成 @value-source: ${declared}:<行> 「<該句逐字>」;只比「檔裡有這個數」時,規格改了那一句閘仍綠`); return
    }
    const count = squashSpace(text).split(squashSpace(quote)).length - 1
    if (count === 0) {
      const now = String(text).split('\n')[Number(declaredLine) - 1]
      thresholdErrors.push(`${id}:@value-source 那一句不在 ${declared} 裡了:「${quote}」—— 規格改了:照新那一句改閘的值,或更新出處(第 ${declaredLine} 行現在是「${String(now ?? '(超出檔尾)').trim().slice(0, 120)}」)`); return
    }
    if (count > 1) { thresholdErrors.push(`${id}:@value-source 那一句在 ${declared} 出現 ${count} 次,定位不到是哪一句 —— 引長一點`); return }
    if (!quoteHasValue(quote, value)) thresholdErrors.push(`${id}:@value-source 那一句裡沒有 ${value} 這個數:「${quote}」—— 程式的值 ≠ 出處那一句的值`)
  })
}

// 「刻意只手動跑」的理由帳(2026-09-27):孤兒不是只有「還沒接線」一種 —— 有的是給人看截圖的探針,CI 沒有斷言可判。
// 那種要**寫得出原因**(引得出同一件事的 CI 閘是哪一支、這支為什麼只能人看)才准留在 baseline 裡;沒寫的一律算「待接線或退役」。
// 重記(--update-baseline)時只保留仍是孤兒的條目;已接線的自動掉出。
const readManualOnly = (json) => {
  const entries = Object.entries(json.manualOnly ?? {})
  for (const [file, why] of entries) {
    if (typeof why !== 'string' || why.trim().length < 20) { console.error(`✗ baseline.manualOnly["${file}"] 的理由必須是一段引得出原因的文字(≥ 20 字),實得 ${JSON.stringify(why)}`); process.exit(2) }
  }
  return Object.fromEntries(entries)
}

if (UPDATE) {
  if (SELFTEST) instrumentFail('--selftest 與 --update-baseline 不能一起用(會把合成腳本寫進 baseline)')
  const previous = existsSync(BASELINE) ? readManualOnly(JSON.parse(read(BASELINE))) : {}
  const manualOnly = Object.fromEntries(Object.entries(previous).filter(([f]) => orphans.includes(f)))
  writeFileSync(BASELINE, JSON.stringify({
    note: '寫了閘就要有人跑它。orphans 記的是「目前沒有任何執行面會呼叫」的閘/測試腳本;nightlyOnly 記的是名字像閘(不含 test- 開頭)、只在夜間 harness / 只有 schedule 的 workflow 跑得到、PR 上沒有任何東西會因為它變紅的腳本(PR 會跑的腳本只在 assert / 資料 / 訊息裡提到它不算 PR 跑它,只認 spawn / exec / import 等執行形狀);elsewhereOnly 記的是只在技能文件 / 註解 / 腳本裡提到但不跑 / 發布或手動 workflow 被提到的。三份清單的數字都只准往下 —— 新增任一類都會讓 gate-reachability-invariant.mjs 變紅。清掉之後(接進 PR 執行面或退役)跑 --update-baseline 重記。manualOnly:刻意只手動跑的那幾支孤兒,每支都要寫得出原因(同一件事的 CI 閘是哪一支、為什麼只能人看);沒寫的算待接線或退役。',
    generatedBy: 'scripts/gate-reachability-invariant.mjs --update-baseline',
    count: orphans.length,
    orphans,
    manualOnly,
    nightlyOnlyCount: nightlyOnly.length,
    nightlyOnly,
    elsewhereOnlyCount: elsewhereOnly.length,
    elsewhereOnly,
    // BL-279 觸發模型的兩份凍結名單(同樣只准縮):清單裡 reason 與 trigger 暫時不相容的列 / 會擋卻還沒有 CI 那一份的 hook
    triggerDeviationsCount: defenseJudgement.deviations.length,
    triggerDeviations: defenseJudgement.deviations,
    hooksWithoutCiCopyCount: hooksWithoutCiCopy.length,
    hooksWithoutCiCopy,
    // BL-279 規格 (1):human / on-demand 列還沒有到期條件(humanDue)的(只准縮)
    humanRowsWithoutDueCount: humanRowsWithoutDue.length,
    humanRowsWithoutDue,
    // BL-279 第 6 點:寫死、寫不出出處的門檻(只准縮;補出處 = 在常數旁寫 @value-source: <檔>:<行> 「<該句逐字>」)。
    // 每筆「檔:常數=值」(scripts/lib 的檔前綴 lib/);值改了就不是這一筆 → 紅(BL-279 剩餘 (6))
    unsourcedThresholdsCount: unsourcedThresholds.length,
    unsourcedThresholds,
    // N3:標了 @value-role(不是判準)的常數「檔:常數=類別」—— 跟著原始碼重記,PR diff 看得到新增的標記;數量印在防線健康
    valueRolesCount: valueRoles.length,
    valueRoles,
  }, null, 2) + '\n')
  console.log(`baseline 已更新:${orphans.length} 支孤兒(其中 ${Object.keys(manualOnly).length} 支刻意只手動跑)、${nightlyOnly.length} 支只在夜間可達、${elsewhereOnly.length} 支只在其他非 PR 面被提到、${defenseJudgement.deviations.length} 列觸發暫時偏離、${hooksWithoutCiCopy.length} 支會擋的 hook 還沒有 CI 那一份、${unsourcedThresholds.length} 個寫死的門檻沒有出處 → ${BASELINE.replace(ROOT + '/', '')}`)
  if (thresholdErrors.length) console.log(`⚠️  門檻出處另有 ${thresholdErrors.length} 筆對不上(baseline 不收這類,照樣會紅)`)
  if (defenseJudgement.errors.length || hookCopyErrors.length) console.log(`⚠️  觸發模型另有 ${defenseJudgement.errors.length + hookCopyErrors.length} 筆清單錯誤(baseline 不收這類,照樣會紅):跑一次判定看明細`)
  process.exit(0)
}

if (!existsSync(BASELINE)) instrumentFail(`找不到 baseline(${BASELINE})—— 先跑 --update-baseline`)
const baseline = JSON.parse(read(BASELINE))
// 計數與清單必須一致:手改其中一個沒改另一個,棘輪比的就不是同一份東西
for (const [countKey, listKey] of [['count', 'orphans'], ['nightlyOnlyCount', 'nightlyOnly'], ['elsewhereOnlyCount', 'elsewhereOnly'], ['triggerDeviationsCount', 'triggerDeviations'], ['hooksWithoutCiCopyCount', 'hooksWithoutCiCopy'], ['humanRowsWithoutDueCount', 'humanRowsWithoutDue'], ['unsourcedThresholdsCount', 'unsourcedThresholds']]) {
  if (!Array.isArray(baseline[listKey]) || baseline[countKey] !== baseline[listKey].length) {
    instrumentFail(`baseline 的 ${countKey}(${JSON.stringify(baseline[countKey])})與 ${listKey} 的長度(${Array.isArray(baseline[listKey]) ? baseline[listKey].length : '不是陣列'})對不上 —— 跑 --update-baseline 重記`)
  }
}
const manualOnly = readManualOnly(baseline)
const diffAgainst = (current, recorded) => ({
  added: current.filter((f) => !recorded.includes(f)),
  fixed: recorded.filter((f) => !current.includes(f)),
})
const orphanDiff = diffAgainst(orphans, baseline.orphans)
const nightlyDiff = diffAgainst(nightlyOnly, baseline.nightlyOnly)
const elsewhereDiff = diffAgainst(elsewhereOnly, baseline.elsewhereOnly)
// 理由帳裡的檔已經有人呼叫了 → 帳過期(它不再是孤兒,理由也不該再掛著)
const staleManual = Object.keys(manualOnly).filter((f) => !orphans.includes(f))
const pending = orphans.filter((f) => !(f in manualOnly))
const tests = (list) => list.filter((f) => f.startsWith('test-')).length

console.log(`掃描 ${scripts.length} 支 scripts/*.mjs;寬口徑(CI workflow 直接或經 npm run / hooks / skills / infra / harness)可達 ${wide.reachable.size} 支;被執行面觸發到的 npm script ${wide.invocation.npmScripts.size} 條`)
console.log(`workflow 分 lane:PR ${Object.keys(workflowsIn('pr')).sort().join(' ')} | 只有排程 ${Object.keys(workflowsIn('scheduled')).sort().join(' ')} | 其他 ${Object.keys(workflowsIn('other')).length} 支`)
console.log(`名字像閘/測試的 ${gateLike.length} 支,分四類:`)
console.log(`  PR 可達:${byClass.pr.length} 支`)
console.log(`  只在夜間可達:${byClass.nightly.length} 支 —— 名字像閘的 ${nightlyOnly.length} 支棘輪(baseline ${baseline.nightlyOnlyCount});test- 開頭 ${tests(byClass.nightly)} 支逐支列在 failure-class-registry.json nightlyTests(對不上就紅)`)
for (const f of nightlyOnly) console.log(`    · scripts/${f}`)
console.log(`  只在其他非 PR 面被提到(技能文件 / 註解 / 發布或手動 workflow):${byClass.elsewhere.length} 支 —— 名字像閘的 ${elsewhereOnly.length} 支棘輪(baseline ${baseline.elsewhereOnlyCount});test- 開頭 ${tests(byClass.elsewhere)} 支(nightlyTests 只收只在夜間跑的;這一類出現 test- 要接上 PR 或夜間)`)
for (const f of elsewhereOnly) console.log(`    · scripts/${f}`)
console.log(`  沒人呼叫(孤兒):${orphans.length} 支(baseline ${baseline.count};其中刻意只手動跑、理由已記 ${Object.keys(manualOnly).length - staleManual.length} 支)`)
for (const [f, why] of Object.entries(manualOnly)) if (orphans.includes(f)) console.log(`    · 刻意只手動跑:scripts/${f} —— ${why}`)
for (const f of pending) console.log(`    · 待接線或退役:scripts/${f}`)
console.log(`  gate-meta runner(${GATE_META_RUNNER})可達(窄口徑只認執行形狀):PR ${pr.runnerReached ? '是' : '否'} / PR+夜間 ${nightly.runnerReached ? '是' : '否'} / 寬口徑 ${wide.runnerReached ? '是' : '否'}`)
if (!wide.runnerReached) console.log(`⚠️  ${GATE_META_RUNNER} 自己不可達 —— 它探索出來的 meta-test 一律照孤兒計`)

const reminders = [
  [orphanDiff.fixed, '孤兒已接好線或已退役'],
  [nightlyDiff.fixed, '只在夜間的已接進 PR 執行面(或已移走)'],
  [elsewhereDiff.fixed, '只在其他面的已接進執行面(或已移走)'],
]
for (const [list, what] of reminders) {
  if (list.length) console.log(`↓ ${what} ${list.length} 支:${list.slice(0, 8).join(', ')}${list.length > 8 ? ' …' : ''}\n   → 跑 --update-baseline 把它們從 baseline 移除,數字才會真的往下`)
}
for (const f of staleManual) console.log(`  ✗ manualOnly 記的 scripts/${f} 已有執行面呼叫,理由帳過期 —— 跑 --update-baseline 重記`)
for (const f of orphanDiff.added) console.log(`  ✗ 新增孤兒:scripts/${f} —— 沒有任何 CI workflow / npm script / hook 會呼叫它,它宣稱的保護不存在`)
for (const f of nightlyDiff.added) console.log(`  ✗ 新增只在夜間可達:scripts/${f} —— 只有夜間 harness / 排程 workflow 會跑它,PR 上沒有任何東西會因為它變紅;接進 PR 執行面(ci.yml 等),確定只能夜間跑就 --update-baseline 讓清單的差異出現在 PR diff 裡`)
for (const f of elsewhereDiff.added) console.log(`  ✗ 新增只在其他面被提到:scripts/${f} —— 只有技能文件 / 註解 / 發布或手動 workflow 提到它;接進 PR 執行面,確定不該在 PR 跑就 --update-baseline`)

// ── 觸發模型(BL-279)的判定結果 ──
const deviationDiff = ratchet(defenseJudgement.deviations, baseline.triggerDeviations)
const hookCopyDiff = ratchet(hooksWithoutCiCopy, baseline.hooksWithoutCiCopy)
const humanDueDiff = ratchet(humanRowsWithoutDue, baseline.humanRowsWithoutDue)
const defenseErrors = [...defenseJudgement.errors, ...hookCopyErrors, ...infraErrors]
console.log(`觸發模型(rule-placement.md「觸發層級」;清單 = failure-class-registry.json defenses ${defenseRows.length} 列):` +
  `實際 ${defenseInventory.length} 道防線;清單錯誤 ${defenseErrors.length} 筆;觸發暫時偏離 ${defenseJudgement.deviations.length} 列(baseline ${baseline.triggerDeviationsCount});` +
  `會擋的 hook 還沒有 CI 那一份 ${hooksWithoutCiCopy.length} 支(baseline ${baseline.hooksWithoutCiCopyCount};已宣告 CI 那一份 ${Object.keys(hookCiCopies).length} 支、動作 / 寫入當下守門 ${Object.keys(hookActionGuards).length} 支)`)
for (const error of defenseErrors) console.log(`  ✗ ${error}`)
for (const id of deviationDiff.added) console.log(`  ✗ 新增觸發偏離:${id} —— 先照決策表歸位;真的只能暫時偏離就 --update-baseline,讓名單的差異出現在 PR diff 裡`)
for (const hook of hookCopyDiff.added) console.log(`  ✗ 新增會擋卻沒有 CI 那一份的 hook:${hook} —— 寫進 failure-class-registry.json hookCiCopies(PR workflow 跑得到的同一件檢查)`)
if (deviationDiff.fixed.length) console.log(`↓ 觸發偏離已歸位 ${deviationDiff.fixed.length} 列:${deviationDiff.fixed.join(', ')}\n   → 跑 --update-baseline`)
if (hookCopyDiff.fixed.length) console.log(`↓ 已有 CI 那一份(或已宣告為動作 / 寫入當下守門)的 hook ${hookCopyDiff.fixed.length} 支:${hookCopyDiff.fixed.join(', ')}\n   → 跑 --update-baseline`)
console.log(`人為觸發的到期條件(humanDue):human / on-demand ${humanRowsWithoutDue.length + defenseRows.filter((row) => row?.humanDue && ['human', 'on-demand'].includes(row.trigger)).length} 列,已宣告 ${defenseRows.filter((row) => row?.humanDue).length} 列;還沒有 ${humanRowsWithoutDue.length} 列(baseline ${baseline.humanRowsWithoutDueCount});宣告錯誤 ${humanDueErrors.length} 筆`)
for (const error of humanDueErrors) console.log(`  ✗ ${error}`)
for (const id of humanDueDiff.added) console.log(`  ✗ 新增沒有到期條件的人為觸發列:${id} —— 寫 humanDue(什麼改動之後該由人看 + 出處那一句),或 --update-baseline 讓名單的差異出現在 PR diff 裡`)
if (humanDueDiff.fixed.length) console.log(`↓ 已宣告到期條件(或已移除)的人為觸發列 ${humanDueDiff.fixed.length} 列:${humanDueDiff.fixed.join(', ')}\n   → 跑 --update-baseline`)
// 名單只准縮:縮了沒重記也紅(與上面三份不同 —— 那三份縮了只提醒,這兩份是新的,一開始就照 audit-gate-meta-test-coverage 的嚴格版)
// 凍結名單每筆是「id=值」:同一個 id 值改了 → 「值改了」(不是新增也不是補了出處);舊格式(只記 id)= 量不到值,要重記
const recordedThresholds = [...(baseline.unsourcedThresholds ?? [])]
if (recordedThresholds.some((entry) => splitThresholdEntry(entry).value === null)) instrumentFail('baseline 的 unsourcedThresholds 有只記 id、沒記值的舊格式條目 —— 值放寬時比不出來;跑 --update-baseline 重記「id=值」')
// 對照組:凍結名單裡有一筆 25,原始碼改成 2500(值放寬)→ 必須指名「值改了」
if (SELFTEST) recordedThresholds.push(`${SYNTHETIC_HOOK_VAR}:SYNTHETIC_RELAXED_MAX=25`)
const recordedById = new Map(recordedThresholds.map((entry) => [splitThresholdEntry(entry).id, splitThresholdEntry(entry).value]))
const currentById = new Map(unsourcedThresholds.map((entry) => [splitThresholdEntry(entry).id, splitThresholdEntry(entry).value]))
const thresholdDiff = {
  changed: [...currentById].filter(([id, value]) => recordedById.has(id) && recordedById.get(id) !== value).map(([id, value]) => ({ id, from: recordedById.get(id), to: value })),
  added: unsourcedThresholds.filter((entry) => !recordedById.has(splitThresholdEntry(entry).id)),
  fixed: recordedThresholds.filter((entry) => !currentById.has(splitThresholdEntry(entry).id)),
}
console.log(`門檻出處:名字像閘的腳本(含 scripts/lib)裡寫死的門檻 ${thresholdCount} 個;沒有出處 ${unsourcedThresholds.length} 個(baseline ${baseline.unsourcedThresholdsCount});出處對不上 ${thresholdErrors.length} 個`)
for (const error of thresholdErrors) console.log(`  ✗ ${error}`)
for (const { id, from, to } of thresholdDiff.changed) console.log(`  ✗ 凍結名單裡沒有出處的門檻改了值:${id}(baseline ${from} → 現在 ${to})—— 凍結的是當初那個值;改值就要寫出處(@value-source: <檔>:<行> 「<寫著新值的那一句>」),或改回原值`)
for (const id of thresholdDiff.added) console.log(`  ✗ 新增沒有出處的門檻:${id} —— 在同一行或上 3 行寫 @value-source: <檔>:<行> 「<寫著這個值的那一句,逐字>」,或改成讀 spec / token`)
// N3:@value-role 標記清單跟著原始碼重記(新增 / 拿掉都要 --update-baseline,讓標記的增減出現在 PR diff;防線健康印的數量 = 這一份)
const recordedRoles = new Set(baseline.valueRoles ?? [])
const valueRoleDiff = { added: valueRoles.filter((entry) => !recordedRoles.has(entry)), removed: [...recordedRoles].filter((entry) => !valueRoles.includes(entry)) }
console.log(`門檻標了不是判準(@value-role):${valueRoles.length} 個(${VALUE_ROLE_KINDS.map((kind) => `${kind} ${valueRoles.filter((entry) => entry.endsWith(`=${kind}`)).length}`).join(' / ')};baseline ${baseline.valueRolesCount ?? 0})`)
for (const entry of valueRoleDiff.added) console.log(`  ✗ 新增 @value-role 標記:${entry} —— 確認它真的不是通過與否的判準,再 --update-baseline,讓標記出現在 PR diff 裡`)
for (const entry of valueRoleDiff.removed) console.log(`  ✗ baseline 記的 @value-role 標記已不在原始碼:${entry} —— 跑 --update-baseline`)
if (thresholdDiff.fixed.length) console.log(`↓ 已補出處(或已移除)的門檻 ${thresholdDiff.fixed.length} 個:${thresholdDiff.fixed.slice(0, 8).join(', ')}${thresholdDiff.fixed.length > 8 ? ' …' : ''}\n   → 跑 --update-baseline`)
const defenseRed = defenseErrors.length + deviationDiff.added.length + hookCopyDiff.added.length + deviationDiff.fixed.length + hookCopyDiff.fixed.length +
  thresholdErrors.length + thresholdDiff.changed.length + thresholdDiff.added.length + thresholdDiff.fixed.length + valueRoleDiff.added.length + valueRoleDiff.removed.length + humanDueErrors.length + humanDueDiff.added.length + humanDueDiff.fixed.length

const red = orphanDiff.added.length + nightlyDiff.added.length + elsewhereDiff.added.length + staleManual.length + defenseRed

if (SELFTEST) {
  // 逐支驗:落在哪一類 + 該紅的有沒有真的進到「新增」清單。
  // 期望值全部寫死、由合成情境決定(WP-18 反駁 #1):舊版配對那一格取自受測程式算出的 runnerReached,
  // runner 判錯時期望值跟著錯,selftest 永遠對得上 —— 那一格等於沒驗。
  const expected = {
    [SYNTHETIC]: 'orphan', [SYNTHETIC_PKG_ONLY]: 'orphan', [SYNTHETIC_COMMENT_ONLY]: 'orphan',
    [SYNTHETIC_VIA_NPM]: 'pr', [SYNTHETIC_PR_AND_HARNESS]: 'pr', [SYNTHETIC_PR_CALLER]: 'pr',
    [SYNTHETIC_RUNNER_EXEC]: 'pr', [SYNTHETIC_EXEC_PAIR_TEST]: 'pr', [SYNTHETIC_EXEC_PAIR_GATE]: 'pr', [SYNTHETIC_HOOK_VAR]: 'pr',
    [SYNTHETIC_HARNESS_ONLY]: 'nightly', [SYNTHETIC_SCHEDULED_ONLY]: 'nightly', [SYNTHETIC_ASSERT_ONLY]: 'nightly',
    [SYNTHETIC_RUNNER_TEXT]: 'nightly', [SYNTHETIC_PAIR_TEST]: 'nightly', [SYNTHETIC_PAIR_GATE]: 'nightly',
    [SYNTHETIC_DISPATCH_ONLY]: 'elsewhere', [SYNTHETIC_HOOK_COMMENT]: 'elsewhere',
  }
  if (Object.keys(expected).length !== SYNTHETICS.length) instrumentFail(`selftest 期望表 ${Object.keys(expected).length} 格、合成腳本 ${SYNTHETICS.length} 支,對不上`)
  const addedBy = { orphan: orphanDiff.added, nightly: nightlyDiff.added, elsewhere: elsewhereDiff.added, pr: [] }
  let ok = true
  for (const [f, want] of Object.entries(expected)) {
    const got = classOf(f)
    const mustBeAdded = want !== 'pr' && (want === 'orphan' || RATCHETED_GATE(f))
    const flagged = !mustBeAdded || addedBy[want].includes(f)
    const pass = got === want && flagged
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest ${f}:應為 ${want}、實得 ${got}${mustBeAdded ? `,${flagged ? '有' : '沒有'}讓判定變紅` : ''}`)
  }
  // 觸發模型的對照組(期望值寫死;兩面:該紅的要指名該處,該綠的不得出現在錯誤裡)
  const defenseExpected = [
    ['workflow:synthetic-nightly.yml', '算出來只能是 scheduled', true],
    ['workflow:synthetic-selftest.yml', '實際有、清單沒有', true],
    ['workflow:synthetic-ghost.yml', '清單有、實際沒有', true],
    ['workflow:synthetic-dispatch.yml', '', false],
    ['skill:synthetic-monthly-skill', '說明宣稱定期 / 自動', true],
    ['skill:synthetic-wired-skill', '', false],
    ['skill:synthetic-chain-broken', '沒有提到 synthetic-chain-broken', true],
    ['skill:synthetic-chain-ok', '', false],
    ['skill:synthetic-comment-only-skill', '算不到任何機械觸發', true],
    ['check:deep-audit/synthetic-nightly-check', 'PR workflow(不含 hook) 跑不到', true],
    ['check:deep-audit/synthetic-pr-check', '', false],
    ['check:deep-audit/synthetic-hook-only-check', 'PR workflow(不含 hook) 跑不到', true],
    ['check:deep-audit/synthetic-skill-only-check', '不得只住在技能裡', true],
    ['hookActionGuards.check_story_invariants.sh', '只掛在檔案寫入上', true],
    ['hookActionGuards.synthetic-unregistered-guard.sh', '不是已註冊的 hook', true],
    ['hookActionGuards.check_escape_marker_abuse.sh', '讀了寫入的內容', true],
    ['hookActionGuards.check_substantive_edit_approval_preflight.sh', 'approval-evidence.mjs', true],
    ['hookActionGuards.check_tabs_content_chrome_body_double_gap.sh', '只能掛在 PreToolUse', true],
    ['hookActionGuards.stop_self_audit.sh', '', false],
    ['workflow:synthetic-pr-sched.yml', '有 PR 事件、但不是 PR 必過的那支', true],
    ['check:deep-audit/synthetic-args-differ', 'PR workflow(不含 hook) 跑不到', true],
    ['check:deep-audit/synthetic-args-deviation', '', false],
    ['check:deep-audit/synthetic-args-alias', '', false],
    ['check:deep-audit/synthetic-healed-deviation', '已歸位', true],
    ['skill:synthetic-human-wrong-trigger', 'humanDue 只給人為觸發', true],
    ['skill:synthetic-requested-on-human', 'requested 只給 user 主動叫的服務', true],
    ['skill:synthetic-requested-ok', '', false],
    ['skill:synthetic-chained-ok', '', false],
    ['skill:synthetic-runby-ai-ok', '', false],
    ['skill:synthetic-runby-chained', 'runBy 只能是', true],
    ['skill:synthetic-multiline-skill', '說明宣稱定期 / 自動(monthly)', true],
    ['hookActionGuards.check_solo_workflow.sh', '', false],
    ['hookActionGuards.check_main_branch_workbench.sh', '', false],
    ['hook:check_item_list_gap.sh', '只能宣告 pr-ci', true],
    ['hook:check_solo_workflow.sh', '不得宣告 pr-ci', true],
    ['hook:synthetic-decision-hook.sh', '實際有、清單沒有', true],
    ['adapter:codex', '實際有、清單沒有', true],
    ['check:deep-audit/synthetic-moved-to-pr', '性質變了', true],
    ['check:deep-audit/synthetic-deviation-moved-to-pr', '性質變了', true],
    ['hook:check_layout_space_magic_numbers.sh', '', false],
    ['adapter:claude', '', false],
    ['husky:pre-commit', '', false],
  ]
  const thresholdExpected = [
    [`${SYNTHETIC_HOOK_VAR}:SYNTHETIC_GAP_MAX_PX`, thresholdDiff.added, '新增沒有出處'],
    [`${SYNTHETIC_VIA_NPM}:SYNTHETIC_GHOST_TOLERANCE_PX`, thresholdErrors, '不存在'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_WRONG_LIMIT`, thresholdErrors, '那一句裡沒有 987654321'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_STALE_RATIO`, thresholdErrors, '那一句不在 synthetic/value-source-spec.md 裡了'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_DUP_LIMIT`, thresholdErrors, '出現 2 次'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_FILE_ONLY_MAX`, thresholdErrors, '沒連那一句'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_STALE_STREAK`, thresholdErrors, '那一句不在 synthetic/value-source-spec.md 裡了'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_SELF_MAX`, thresholdErrors, '是程式或鎖檔'],
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_LOCK_MAX`, thresholdErrors, '是程式或鎖檔'],
  ]
  thresholdExpected.push([`lib/synthetic-lib-policy.mjs:SYNTHETIC_LIB_LIMIT=9`, thresholdDiff.added, '新增沒有出處(scripts/lib 也掃,名單記值)'])
  thresholdExpected.push([`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_BORROWER_RATIO=2`, thresholdDiff.added, '新增沒有出處(不得借上一個常數那一行的出處)'])
  for (const [id, list, phrase] of thresholdExpected) {
    const pass = list.some((entry) => entry.startsWith(id) && (list === thresholdDiff.added || entry.includes(phrase)))
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 門檻出處 ${id}:應紅(${phrase})`)
  }
  for (const [id, list, phrase] of [
    [`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_EMPTY_ROLE_PX`, thresholdErrors, '沒寫理由'],
    [`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_BAD_ROLE_MS`, thresholdErrors, '不認得'],
    [`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_ROLE_BORROWER_MS=41`, thresholdDiff.added, '新增沒有出處(不得借上一個常數的 @value-role)'],
  ]) {
    const pass = list.some((entry) => entry.startsWith(id) && (list === thresholdDiff.added || entry.includes(phrase)))
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest @value-role ${id}:應紅(${phrase})`)
  }
  for (const [id, kind] of [[`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_FIXTURE_PX`, 'fixture'], [`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_ROLE_LENDER_MS`, 'control-injection']]) {
    const pass = valueRoles.includes(`${id}=${kind}`) && valueRoleDiff.added.includes(`${id}=${kind}`)
      && !unsourcedThresholds.some((entry) => splitThresholdEntry(entry).id === id) && !thresholdErrors.some((entry) => entry.startsWith(`${id}:`))
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest @value-role ${id}:有類別有理由 → 不進凍結名單、記成 ${kind}(baseline 沒記 → 要 --update-baseline)`)
  }
  const plainId = `${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_PLAIN_STREAK`
  const plainPass = !unsourcedThresholds.some((entry) => entry.startsWith(`${plainId}=`)) && !thresholdErrors.some((entry) => entry.startsWith(`${plainId}:`))
  if (!plainPass) ok = false
  console.log(`  ${plainPass ? '✓' : '✗'} selftest 門檻出處 ${plainId}:名字不像門檻、沒寫出處 → 不進名單也不紅`)
  const relaxedId = `${SYNTHETIC_HOOK_VAR}:SYNTHETIC_RELAXED_MAX`
  const relaxedPass = thresholdDiff.changed.some((item) => item.id === relaxedId && item.from === '25' && item.to === '2500') && !thresholdDiff.added.some((entry) => entry.startsWith(`${relaxedId}=`))
  if (!relaxedPass) ok = false
  console.log(`  ${relaxedPass ? '✓' : '✗'} selftest 門檻出處 ${relaxedId}:凍結名單記 25、原始碼放寬成 2500,應紅(值改了,不是新增)`)
  for (const okId of [`${SYNTHETIC_PAIR_GATE}:SYNTHETIC_OK_RATIO`, `${SYNTHETIC_PAIR_GATE}:SYNTHETIC_LENDER_RATIO`, 'lib/synthetic-lib-sourced.mjs:SYNTHETIC_LIB_OK_RATIO', `${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_CJK_MAX`]) {
    const okPass = !unsourcedThresholds.some((entry) => splitThresholdEntry(entry).id === okId) && !thresholdErrors.some((entry) => entry.startsWith(okId))
    if (!okPass) ok = false
    console.log(`  ${okPass ? '✓' : '✗'} selftest 門檻出處 ${okId}:出處對得上,應綠`)
  }
  for (const [id, phrase, mustRed] of defenseExpected) {
    const hits = defenseErrors.filter((error) => error.startsWith(`${id}:`))
    const pass = mustRed ? hits.some((error) => error.includes(phrase)) : hits.length === 0
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 觸發模型 ${id}:${mustRed ? `應紅且指名「${phrase}」` : '應綠'}${pass ? '' : `,實得 ${hits.length ? hits.join(' | ') : '沒有錯誤'}`}`)
  }
  // 偏離名單與兩份凍結名單的「新增」(棘輪那一面)
  const listExpected = [
    ['check:deep-audit/synthetic-args-deviation', deviationDiff.added, '相容卻算不到接線的列 → 偏離名單'],
    ['synthetic-decision-hook.sh', hookCopyDiff.added, 'governance-decision 的 hook 沒有 CI 那一份 → 會擋 hook 名單'],
    ['skill:synthetic-human-nodue', humanDueDiff.added, '人為觸發列沒有 humanDue → 凍結名單'],
  ]
  for (const [id, list, what] of listExpected) {
    const pass = list.includes(id)
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 名單 ${id}:${what}`)
  }
  // G6 名單的兩面(期望值寫死):拿掉的那支真的只在夜間跑 → 紅「清單沒有」;不存在的那支 → 紅「已不是只在夜間跑」;沒人用的共用檔 → 紅
  const firstNightly = [...(registry.nightlyTests?.groups?.harness?.members ?? [])].length ? nightlyTestsActual.find((file) => !registry.nightlyTests.groups.harness.members.includes(file)) : null
  const infraExpected = [
    [`nightlyTests:scripts/${firstNightly}`, '清單沒有'],
    ['nightlyTests.groups.harness:scripts/test-synthetic-ghost-nightly.mjs', '已不是只在夜間跑'],
    [`hook 共用檔 ${HOOKS_REL}lib/_synthetic_orphan_shared.sh`, '沒有任何已註冊的 hook'],
    ['scripts/test-synthetic-elsewhere-only.mjs', '只在其他非 PR 面被提到'],
  ]
  for (const [prefix, phrase] of infraExpected) {
    const pass = Boolean(firstNightly) && infraErrors.some((error) => error.startsWith(prefix) && error.includes(phrase))
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 所有 infra ${prefix}:應紅(${phrase})`)
  }
  const realSharedRed = infraErrors.filter((error) => error.startsWith('hook 共用檔') && !error.includes('_synthetic_orphan_shared.sh'))
  if (realSharedRed.length) ok = false
  console.log(`  ${realSharedRed.length ? '✗' : '✓'} selftest 所有 infra:真的共用檔都有已註冊 hook 用到(應綠)${realSharedRed.length ? `,實得 ${realSharedRed.join(' | ')}` : ''}`)
  const humanExpected = [
    ['skill:synthetic-human-due', '', false],
    ['skill:synthetic-human-ghost-path', '不存在', true],
    ['skill:synthetic-human-bad-quote', '那一句不在', true],
    ['skill:synthetic-requested-ok', '', false],
    ['skill:synthetic-chained-ok', '', false],
    ['skill:synthetic-requested-foreign', '要是這一列自己的檔', true],
    ['skill:synthetic-chained-ghost', '不在清單裡', true],
    ['skill:synthetic-chained-no-mention', '沒有提到 /synthetic-human-due', true],
    ['skill:synthetic-chained-to-service', 'trigger 是 on-demand', true],
    ['skill:synthetic-runby-ai-ok', '', false],
    ['skill:synthetic-runby-foreign', '要是這一列自己的檔', true],
  ]
  for (const [id, phrase, mustRed] of humanExpected) {
    const hits = humanDueErrors.filter((error) => error.startsWith(`${id}:`))
    const pass = mustRed ? hits.some((error) => error.includes(phrase)) : hits.length === 0 && !humanRowsWithoutDue.includes(id)
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 人為觸發 ${id}:${mustRed ? `應紅且指名「${phrase}」` : '應綠'}${pass ? '' : `,實得 ${hits.join(' | ') || '沒有錯誤'}`}`)
  }
  if (ok && red > 0) { console.log(`\n✓ selftest:${SYNTHETICS.length} 支合成腳本各自落在該在的類、${defenseExpected.length} 列觸發模型對照組兩面都對,該紅的都讓判定變紅,量具會紅也會放行`); process.exit(0) }
  console.log('\n✗ selftest:有合成腳本落錯類(或判定沒變紅)—— 這支是假綠,不能當證據'); process.exit(1)
}
if (red) {
  console.log(`\n✗ ${orphanDiff.added.length} 支新增孤兒 / ${nightlyDiff.added.length} 支新增只在夜間 / ${elsewhereDiff.added.length} 支新增只在其他面 / ${staleManual.length} 筆 manualOnly 理由帳過期 / 觸發模型 ${defenseRed} 筆 —— 新寫的閘必須同時接進 PR 執行面;防線的觸發照 rule-placement.md「觸發層級」登記`)
  process.exit(1)
}
console.log(`\n✓ 沒有新增(孤兒 ${orphans.length}:待接線或退役 ${pending.length}、刻意只手動跑且理由已記 ${orphans.length - pending.length};只在夜間 ${nightlyOnly.length};只在其他 ${elsewhereOnly.length};數字只准往下)`)
process.exit(0)
