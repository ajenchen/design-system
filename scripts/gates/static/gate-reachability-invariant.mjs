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
 *   - distribute-column-widths、pagination 兩支也是同一種病。
 *
 * 量法:把「執行面」當根(`.github/workflows/**`、`ds-canonical/hooks/**`、
 * `ds-canonical/skills/**`、`infra/governance/{test,lib}/**`、harness inventory),遞移展開它們提到的
 * `scripts/*.mjs`,算不出來的就是孤兒。名字像閘/測試(`invariant|probe|audit|check|test-|verify-|gate`)、或住 `scripts/gates/` 的才進判定 ——
 * (住 scripts/gates/ 的 2026-12-23 補進來:measure-action-dividers 名字不像閘、只在每週排程跑,合併前沒有任何東西會紅,舊篩選看不到它)
 * (`verify-` 開頭 2026-12-11 補進來,BL-377:verify-consumer-css-entry 沒有任何 workflow 呼叫、在 HEAD 上紅也沒人知道,舊篩選看不到它)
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
 *             `text('scripts/tools/run-gate-meta-tests.mjs')`)不算有人跑它,所以 PR 一輪探索者不可達,配對與它們跑到的閘歸夜間。
 *   只在其他  只有寬口徑(下一行)才搆得到:技能文件的散文、hook / 腳本的註解、腳本裡**提到但不跑**的地方
 *             (assert 的期望值、複製清單、說明字串)、發布或手動觸發的 workflow。
 *   孤兒      連寬口徑都搆不到。寬口徑 = 2026-09-27 起的原量法(全部 workflow + hooks + skills + infra + harness,原文不剔註解)。
 * 兩輪窄口徑裡,**程式碼文字只認執行形狀**(2026-11-18,WP-18 反駁 #2;形狀定義的唯一住處是
 * lib/workflow-invocation-surface.mjs 的 execShapedText):腳本原文遞移展開、hook 的 .sh / .mjs、infra 的 .mjs 都先濾成
 * 「spawn / exec / fork / import 的引數(跨行)、流進這些引數的常數、shell 的 node / npm 指令行與它用到的變數」再比對。
 * 註解、assert、夾具資料、訊息裡出現的檔名一律不算有人跑。改這條之前,PR 一輪只剔註解 ——
 * test-run-deterministic-deep-audit.mjs:80 一行 `assert.deepEqual(… ['node', 'scripts/gates/static/repository-hygiene-invariant.mjs', …])`
 * 就讓那支只在夜間跑的閘被算成 PR 可達、不在棘輪裡;同形的漏網 2026-11-18 量到 10 支(逐支見 commit)。
 * workflow 與 npm script 是指令面,原文提到即算(PR workflow 每一行提到腳本的都帶 `node`,2026-11-18 實查)。
 * 另外,`test-<stem>.mjs` 可達且原文提到 `<stem>.mjs` 時,`<stem>.mjs` 算被它跑到(gate-meta 配對的定義):測試檔經
 * `runGateSelftestMeta(…)` 這個 helper 跑閘(lib/gate-selftest-meta.mjs#runGateSelftestMeta spawnSync 它的引數),helper 呼叫本身不是執行形狀。
 * 沒有另寫測試檔的閘,探索清單列的就是閘自己(執行器經共用跑法的指令跑它),用不到這一條。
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
 * 因此鎖 baseline(`scripts/data/gate-reachability-baseline.json`):**新增孤兒 = 紅**,既有孤兒清掉會提醒更新
 * baseline。數字只准往下,不准往上。要合法新增一支閘,就得同時把它接進某個執行面。
 * 「只在夜間」與「只在其他」兩類同樣棘輪,但只鎖**名字像閘、不是 test- 開頭**的那些:
 * test- 開頭的是測試,整套刻意不進 PR 閘(governance-harnesses.yml 檔頭「deliberately kept out of the PR gate」),
 * 配對 meta-test 的紅面在 PR 還是夜間跑,歸 audit-gate-meta-test-coverage 那一層管(D10-03),這裡只印數字、不重複鎖。
 *
 * @gate-contract
 *   保證: 名字像閘/測試、或住 scripts/gates/ 的腳本,真的有執行面(CI workflow 直接或經 npm run / hook / skill / harness)會呼叫它;
 *        而且名字像閘(不是 test- 開頭)、或住 scripts/gates/ 的,要嘛在 PR 執行面以**執行形狀**跑得到(直接,或經 PR 會跑的腳本 spawn / exec / import 它;
 *        近似的方向與邊界見上方「已知近似」),要嘛記在 baseline 的「只在夜間」或「只在其他」清單裡(數字只准往下);
 *        註冊成 test: / check: 的 npm script,每一支都有 workflow 跑到(lib/workflow-invocation-surface.mjs#unreachedNpmChecks)
 *   紅: 新增一支沒有任何人呼叫的閘(或把某支從 CI 拿掉、只剩 package.json 那條 script)→ 指名它並紅;
 *       把一支閘從 PR 執行面拿掉、只剩夜間 harness / 排程 workflow 跑它 → 指名它「新增只在夜間可達」並紅;
 *       PR 會跑的腳本只在 assert / 資料 / 訊息裡提到它,不會讓它算成 PR 可達;
 *       一支 test: / check: 的 npm script 沒有任何 workflow 跑到(名字是別支的前綴、只在註解、只跑了別的旗標都不算)→ 指名它
 *   綠: 沒有新增時必須綠;selftest 每次注入 18 支合成腳本,期望類別全部由合成情境寫死(不從受測程式算出的值推回來):
 *       無人提到 / 只在 package.json / 只在 workflow 註解 → 孤兒;PR workflow 經 npm run / PR workflow 加 harness /
 *       PR 腳本用常數 + 跨行 spawnSync 跑的探索者 B 與它的配對(配對測試只用 helper 呼叫)/ hook 先放變數再 node "$VAR" / PR caller 本身 → PR;
 *       只在 harness / 只在排程 workflow / 探索者 A(排程 workflow 點名,PR 腳本只讀它原文)與它的配對 /
 *       PR 腳本只在 assert、夾具 package.json、console 訊息提到(另在 harness)→ 夜間;
 *       只在手動 workflow / 只在 hook 的註解、echo 字串、夾具寫檔 → 其他。
 *       每一支都必須落在它該在的那一類、而且該紅的那幾支要真的讓判定變紅,任一支落錯就是量具壞了
 *
 * **規則出處(@implements,2026-12-07)**:同一份防線清單再加一問「它實作哪條 canonical 規則」—— 宣告、逐字比對、只改引文的判法
 * 住 lib/implements-trace.mjs 檔頭;規則住 rule-placement.md「觸發層級」落地「規則出處」。選這支而不另開閘:它已經是「防線清單 ↔ 實際」
 * 的唯一判定者(清單列、會擋的 hook、閘腳本三種對象都在這裡算出來),門檻出處(@value-source)也住這裡,規則出處是同一族。
 *   紅: 宣告的段落找不到 / 引文不在那一段 / value: 常數的值不在引文裡 /
 *       PR 改到的規則段(加、改、刪一句)還有實作沒跟上、也沒在 textOnlyRules 記一次 rest 判定(訊息列出這一段的全部實作)/
 *       規則檔(lib RULE_FILES)有一段沒有實作也沒列 textOnlyRules / textOnlyRules 那段改過了 /
 *       @takes-over 指到的段有一句(或一句裡的一段要求)沒有 @implements 引文也沒有 textOnlyRules quote(不吃 ruleCoveragePending 豁免)/
 *       規則句寫「由 `scripts/x.mjs` 產生」而 x 沒有 @takes-over 指回那一段(絆線)/
 *       防線沒有宣告 / 會判對錯的閘沒有宣告(沒有名單可以進;說不出「不對」的是工具,不算);CI 找不到合併基底 = 量具失效
 *   綠: selftest 注入合成 canonical 與合成程式,逐字對得上 / 改引文那句 / 改、加、刪同段另一句 / value 漂移 / 反方向 /
 *       實作跟上與沒跟上 / 名單進出,期望值寫死,兩面都驗;另拿真檔 defense-health.mjs 驗「連續 2 次」改成 3 必紅;
 *       接手不取代:合成一段三句(引文 / AI 仍要做 / 兩者皆無)→ 紅且指名第三句、補上 → 綠;一句兩個要求只引後半 → 紅且指名前半;
 *       段在 ruleCoveragePending 名單上照樣判;絆線:規則句「由 scripts/x.mjs 產生」x 沒宣告 → 紅、宣告了 → 綠
 *
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「確定性的檢查不得只住在「要人或門檻叫才跑」的技能裡 → 進 PR CI 或發版步驟」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M7 「該段的每一句(一句有幾個要求就分段)只能是兩種:**機器擋**(有 `@implements` 引到那一段字)或 **AI 仍要做**(列進 `failure-class-registry.json` `textOnlyRules`,理由寫明 AI 在產出的哪一區做);兩種都不是 → 紅」
 * @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M7 「機械面 = `scripts/gates/static/gate-reachability-invariant.mjs`」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「「誰呼叫它(grep CI)」」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「hook 不是信任邊界:會擋的 hook 裡的確定性檢查,一律要有 CI 那一份」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「→ PR CI 紅並列出同一段的所有實作;要變綠:同一個 PR 改判定或配對測試,或整段記一次判定(同上)」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「兩者皆無 → 紅」
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「門檻出處:閘的門檻 / 數值讀該領域 spec / token,或在常數旁(同一行或上 3 行)寫 `@value-source: <檔> 「<該句逐字>」`(行號可省;出處是待辦正本這類會長的檔時**必須省**,錨點是「檔 + 那一句恰好一次」;gate-reachability 讀得到的檔裡,owner-claims C6 不掃該行,範圍外的檔 C6 照舊判行號,範圍住 `scripts/lib/value-source-scope.mjs`)(連那一句一起記:機器驗那一句逐字(去空白比)在檔裡恰好一次、句子裡有這個值 —— 規格改了那一句就紅並指名常數,照新那一句改閘或更新出處;行號就算寫了也只供人定位、不比;句子的意思仍由審查讀;名字不像門檻、但寫了出處的常數也照樣驗);範圍 = 名字像閘的 `scripts/*.mjs` + `scripts/lib` 每一支;出處宣告不得借上一個常數那一行的;寫不出出處的既有門檻在 `scripts/data/gate-reachability-baseline.json` 的 `unsourcedThresholds` 只准縮,每筆記「id=值」(值改了就不是凍結的那一筆,照樣紅)—— 寫不出真出處就不編(M36)」
 *
 * 用法:
 *   node scripts/gates/static/gate-reachability-invariant.mjs              判定
 *   node scripts/gates/static/gate-reachability-invariant.mjs --update-baseline   接好線之後重記
 *   node scripts/gates/static/gate-reachability-invariant.mjs --selftest    對照組(注入合成腳本,逐支驗它落在哪一類)
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname, resolve, relative } from 'node:path'
import { tmpdir } from 'node:os'
import yaml from 'js-yaml'
import { fileURLToPath } from 'node:url'
import { parseWorkflowSemantics } from '../../../infra/governance/lib/workflow-trust.mjs'
import { discoverGateMetaTestPairs, gateBaselineCommands } from '../../lib/gate-meta-test-inventory.mjs'
import { scriptPathsByName } from '../../lib/script-placement.mjs'
import {
  execShapedText,
  executableLanguageOf,
  readWorkflowSources,
  readWorkspaceScripts,
  resolveWorkflowInvocationSurface,
  stripCodeCommentLines,
  unreachedNpmChecks,
  workflowRunText,
} from '../../lib/workflow-invocation-surface.mjs'
import { VALUE_ROLE_KINDS } from '../../lib/defense-health.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { GATE_LIKE, GATE_SCRIPT_LIKE } from '../../lib/value-source-scope.mjs'
import { FROZEN_LIST_DUE_KEY, FROZEN_LIST_SOURCES_KEY, GENERIC_READER, frozenListFiles, frozenListUnits, adjacentConstUnits, judgeFrozenLists, locateList, mentionsShrinkOnly, phraseScanFiles, readerCallsFrozenListDue, siblingUnits, splitListId } from '../../lib/frozen-list-due.mjs'
import { HUMAN_DUE_CHAIN_PARENT_TRIGGERS, annotationFlowProblems, defenseRowOwnFile, isCompatible, judgeDefenses, mentionsSkill, ratchet, skillClaims, skillDescription, stripCommentOnlyLines } from '../../lib/defense-trigger-model.mjs'
import { REGISTRY_FILE, changedRuleUnits, extraDeclaredUnits, judgeChangedRules, judgeSectionText, judgedUnits, logicOf, namedWithoutDeclaring, markdownRange, pendingUnitCounts, ruleUnits, saysWrong, textOnlyFragments, textOnlyRest, unguardedSentences, quoteHasValue, discoverRuleFiles, declarationHome, declarationsAt, generatorTripwires, tripwireFiles, hashSection, kindOf, markdownSection, parseImplements, parseTakesOver, quoteInSection, ownSection, sectionOf, takeOverCoverage, vanishedRules, verifyDeclarations } from '../../lib/implements-trace.mjs'
import { spawnSync } from 'node:child_process'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { createGitPathReader } from '../../lib/git-path-at-rev.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
// selftest 的合成出處檔(@value-source 的句子對照組;只在 --selftest 填)
const syntheticSourceTexts = {}
const UPDATE = process.argv.includes('--update-baseline')
const BASELINE = join(ROOT, 'scripts', 'data', 'gate-reachability-baseline.json')
// 棘輪「只在夜間 / 只在其他」兩類的對象:名字像閘、不是測試(理由見檔頭)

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
const SYNTHETIC_PLACED = 'synthetic-measure-lines.mjs'                      // 名字不像閘、但住 scripts/gates/browser/,只在 harness → 夜間(照樣要紅)
const SYNTHETICS = [SYNTHETIC_PLACED, SYNTHETIC, SYNTHETIC_PKG_ONLY, SYNTHETIC_COMMENT_ONLY, SYNTHETIC_VIA_NPM, SYNTHETIC_PR_AND_HARNESS,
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
    'name: synthetic', 'on:', '  pull_request:', `# node scripts/${SYNTHETIC_COMMENT_ONLY}`, '# npm run test:synthetic-comment-only', 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    '      - run: npm run test:synthetic-via-npm', `      - run: node scripts/${SYNTHETIC_PR_AND_HARNESS}`,
    `      - run: node scripts/${SYNTHETIC_PR_CALLER}`, '',
  ].join('\n')
  packageScripts['test:synthetic-via-npm'] = `node scripts/${SYNTHETIC_VIA_NPM} && node scripts/${SYNTHETIC_VIA_NPM} --selftest`
  // 註冊成 test: / check: 就要有人跑(期望值在檔尾):名字是上一支的前綴、只在 workflow 註解、同一支檔多一個沒人帶的旗標 → 紅;
  // PR workflow 直接跑同一條、每一條子指令都有人跑的別名 → 綠
  packageScripts['test:synthetic-via'] = `node scripts/${SYNTHETIC_PKG_ONLY} --prefix`
  packageScripts['test:synthetic-comment-only'] = `node scripts/${SYNTHETIC_COMMENT_ONLY}`
  packageScripts['check:synthetic-other-flag'] = `node scripts/${SYNTHETIC_PR_AND_HARNESS} --nobody-runs-this`
  packageScripts['check:synthetic-direct'] = `node scripts/${SYNTHETIC_PR_AND_HARNESS}`
  packageScripts['check:synthetic-alias'] = 'npm run test:synthetic-via-npm && npm run check:synthetic-direct'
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
  // pr-note(只讀、只寫註記的 PR 流程):一支合格、三支各破一個條件,加一支跟著第三支跑的下游
  const note = (title, permission, job) => [
    `name: ${title}`, 'on:', '  pull_request:', 'permissions:', `  contents: ${permission}`, 'jobs:', '  x:', `    name: ${job}`, '    runs-on: ubuntu-24.04', '    steps:', '      - run: echo synthetic', '',
  ].join('\n')
  workflows['synthetic-note.yml'] = note('synthetic note', 'read', 'synthetic note')
  workflows['synthetic-note-required.yml'] = note('synthetic note required', 'read', 'Verify consumer')
  workflows['synthetic-note-write.yml'] = note('synthetic note write', 'write', 'synthetic note write')
  workflows['synthetic-note-followed.yml'] = note('synthetic note followed', 'read', 'synthetic note followed')
  workflows['synthetic-note-follower.yml'] = [
    'name: synthetic follower', 'on:', '  workflow_run:', '    workflows: [synthetic note followed]', 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:', '      - run: echo synthetic', '',
  ].join('\n')
  // 只能手動觸發的 workflow:不擋 PR、也不是排程 → 其他
  workflows['synthetic-dispatch.yml'] = [
    'name: synthetic dispatch', 'on:', '  workflow_dispatch:', 'jobs:', '  x:', '    runs-on: ubuntu-24.04', '    steps:',
    `      - run: node scripts/${SYNTHETIC_DISPATCH_ONLY}`, '',
  ].join('\n')
  // harness inventory 片段:一支只在這裡、一支同時也在 PR workflow、一支 PR caller 只在 assert / 資料裡提到
  harnessSurfaces.push({ path: 'synthetic-harness-inventory.json', text: JSON.stringify({ suites: [{ members: [`scripts/gates/browser/${SYNTHETIC_PLACED}`, `scripts/${SYNTHETIC_HARNESS_ONLY}`, `scripts/${SYNTHETIC_PR_AND_HARNESS}`, `scripts/${SYNTHETIC_ASSERT_ONLY}`] }] }) })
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
// 腳本身分 = 檔名(scripts/ 第一層與分類子資料夾;同名不准重複由 script-placement-invariant 守);路徑用 pathOf 查
const scriptPathOf = scriptPathsByName(ROOT)
const pathOf = (f) => scriptPathOf.get(f) ?? `scripts/${f}`
const SCRIPT_REL = /^scripts\/(?:(?:gates|tools|generators|data|tests)(?:\/[a-z]+)*\/)?([^/\s]+\.mjs)$/
const scripts = [...scriptPathOf.keys()].filter((f) => f.endsWith('.mjs')).sort()
// 量具自己不當「呼叫者」:它的原始碼提到 baseline 裡每一支孤兒的檔名(還有對照組的合成名),
// 不排除的話它一被接進 CI,就會把所有它列出來的孤兒都「變成可達」——量具把自己量綠。
// 2026-09-18 實測:接進 CI 後對照組立刻假綠,就是這個自我參照。
const source = Object.fromEntries(scripts.filter((f) => f !== SELF).map((f) => [f, read(join(ROOT, pathOf(f)))]))
// 門檻出處另掃 scripts/lib 每一支(閘的判準常住在 lib 的 policy 模組裡;BL-279 剩餘 (2),0.1.0-beta.161 trig2c)—— 只給門檻那一段讀,不當呼叫者
const libSource = Object.fromEntries(readdirSync(join(ROOT, 'scripts/lib')).filter((f) => f.endsWith('.mjs')).map((f) => [f, read(join(ROOT, 'scripts/lib', f))]))
// gate-meta pair 是**動態探索**出來的:run-gate-meta-tests.mjs 跑 discoverGateMetaTestPairs 配得到的每一支
//(同名測試、同族測試帶跑、閘自己處理 --selftest),沒有任何地方會字面提到它們的檔名。
// 只看「有沒有被字面提到」會把這些全判成孤兒 —— 那是拿「被提到」當「會被跑」的替身,
// 跟這支閘自己要守的病同一種(2026-09-21:41 支新 meta-test 全被誤判成孤兒)。
// 用同一支探索實作,不另寫一份規則(M17:同公式不得有第二個住所)。
const GATE_META_RUNNER = 'run-gate-meta-tests.mjs'
const pairs = discoverGateMetaTestPairs(ROOT)
// 動態探索的執行者 → 它會跑的檔:探索者本身在某一輪可達,它探索出來的檔就在那一輪可達
const discoveredBy = new Map([[GATE_META_RUNNER, [...new Set(pairs.map(({ file }) => file))]]])
// test-<stem>.mjs → <stem>.mjs:meta-test 跑它的閘(多半經 runGateSelftestMeta helper,不是執行形狀,所以另立一條)
// 一支測試可以跑同一族的幾支閘,所以是「測試 → 閘名清單」
const pairGatesOf = new Map()
for (const { file, stem } of pairs) pairGatesOf.set(file, [...(pairGatesOf.get(file) ?? []), `${stem}.mjs`])
if (SELFTEST) {
  scriptPathOf.set(SYNTHETIC_PLACED, `scripts/gates/browser/${SYNTHETIC_PLACED}`)
  for (const f of SYNTHETICS) { scripts.push(f); source[f] = `// 合成腳本 ${f}:只給對照組用\n${f === SYNTHETIC_PKG_ONLY ? '// throw 只寫在註解裡、只正常結束:是工具\nconsole.log(1)\nprocess.exit(0)\n' : 'process.exit(1)\n'}` }
  // 探索者 A 的配對測試真的在跑它的閘(執行形狀);B 的配對測試只用 helper 呼叫(只有 test-<stem> 規則搆得到)
  source[SYNTHETIC_PAIR_TEST] = `spawnSync(process.execPath, ['scripts/${SYNTHETIC_PAIR_GATE}'])\n`
  source[SYNTHETIC_EXEC_PAIR_TEST] = `runGateSelftestMeta('scripts/${SYNTHETIC_EXEC_PAIR_GATE}')\n`
  discoveredBy.set(SYNTHETIC_RUNNER_TEXT, [SYNTHETIC_PAIR_TEST])
  discoveredBy.set(SYNTHETIC_RUNNER_EXEC, [SYNTHETIC_EXEC_PAIR_TEST])
  pairGatesOf.set(SYNTHETIC_PAIR_TEST, [SYNTHETIC_PAIR_GATE])
  pairGatesOf.set(SYNTHETIC_EXEC_PAIR_TEST, [SYNTHETIC_EXEC_PAIR_GATE])
  // PR caller:前四行只「提到」(assert 期望值 / 夾具 package.json / 訊息 / 讀原文,形狀照抄真實的
  // test-run-deterministic-deep-audit.mjs:80 與 check-provider-neutral-ssot-residue.mjs#metaRunner),後面才真的跑探索者 B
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
    for (const [test, gates] of pairGatesOf) if (reachable.has(test)) for (const gate of gates) if (strippedSource[test]?.includes(gate)) add(gate)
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
// 檢查 = 住 scripts/gates/ 的(放哪一夾由執行面算、放錯就紅,script-placement-invariant.mjs)+ 名字像閘的(不含 test-)
const looksLikeCheck = (f) => pathOf(f).startsWith('scripts/gates/') || GATE_SCRIPT_LIKE(f)
const gateLike = scripts.filter((f) => GATE_LIKE.test(f) || looksLikeCheck(f)).sort()
const byClass = { pr: [], nightly: [], elsewhere: [], orphan: [] }
for (const f of gateLike) byClass[classOf(f)].push(f)
const orphans = byClass.orphan
const nightlyOnly = byClass.nightly.filter(looksLikeCheck)
const elsewhereOnly = byClass.elsewhere.filter(looksLikeCheck)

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
  const graph = JSON.parse(read(join(ROOT, 'scripts/data/governance-build-graph.json')) || '{}')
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
} catch { instrumentFail('讀不出 scripts/data/governance-build-graph.json —— 資料驅動的執行計畫量不到,不猜') }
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
  const script = SCRIPT_REL.exec(text)?.[1]
  if (script) return scripts.includes(script) ? lanesOf((round) => round.reachable.has(script)) : null
  const npm = /^npm:(.+)$/.exec(text)?.[1]
  if (npm) return lanesOf((round) => round.invocation.npmScripts.has(npm))
  const file = text.split(/\s+/)[0]
  if (file.includes('/') && !existsSync(join(ROOT, file))) return null
  return lanesOf((round) => round.invocation.corpus.includes(text))
}
const probeOf = (argv) => {
  if (argv[0] === 'node' && SCRIPT_REL.test(argv[1] ?? '')) return argv[1]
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
try { plan = JSON.parse(read(join(ROOT, 'scripts/data/deep-audit-deterministic-plan.json'))) } catch (error) { instrumentFail(`讀不出 deep-audit-deterministic-plan.json(${error.message})`) }
// 帶 `--` 參數的計畫指令(node scripts/x.mjs --a --b=1):腳本被跑到還不夠,該輪語料裡要有一行(`\` 續行接起來)同時寫著腳本與每個參數 ——
// 2026-12-07 規格核對:`visual-audit.mjs --scope=all --matrix=theme-density` 被 PR 的 `--scope=changed` 冒充成 PR 可達。
// `npm run <別名> -- <參數>` 先把別名換回 package.json 裡的指令再比(`npm run a11y:check -- --gate` = `node scripts/gates/browser/audit-a11y.mjs --gate`)。
const roundLines = {}
const expandNpmAlias = (line) => line.replace(/npm run(?: --silent)? ([\w:.-]+)(?: --(?=\s|$))?/g, (whole, alias) => (typeof packageScripts[alias] === 'string' ? packageScripts[alias] : whole))
const linesOfRound = (lane) => (roundLines[lane] ??= String(ROUNDS[lane].invocation.corpus ?? '').replace(/\\\r?\n[ \t]*/g, ' ').split('\n').map(expandNpmAlias))
// 手寫反例以參數陣列跑現況。限可達的配對檢查，且整條參數與待驗命令相同。
const exactBaselines = new Map()
const hasPairedBaseline = (lane, argv) => {
  if (!exactBaselines.has(lane)) {
    const commands = [...ROUNDS[lane].reachable].filter((file) => pathOf(file).startsWith('scripts/tests/gates/'))
      .flatMap((file) => gateBaselineCommands(strippedSource[file] ?? ''))
    exactBaselines.set(lane, new Set(commands.map((args) => JSON.stringify(['node', ...args]))))
  }
  return exactBaselines.get(lane).has(JSON.stringify(argv))
}
const commandLanes = (argv) => {
  const probe = probeOf(argv)
  const base = reachOf(probe)
  const flags = argv.slice(2).filter((token) => token.startsWith('--'))
  if (!base || argv[0] !== 'node' || probe !== argv[1] || !flags.length) return base
  return Object.fromEntries(Object.entries(base).map(([lane, reached]) => [lane, reached && (hasPairedBaseline(lane, argv) || linesOfRound(lane).some((line) => line.includes(argv[1]) && flags.every((flag) => line.includes(flag))))]))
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
triggerSurfaces.set(pathOf(RELEASE_ORCHESTRATOR), stripCommentOnlyLines(source[RELEASE_ORCHESTRATOR] ?? ''))
const DEFENSE_HEALTH_LIB = 'scripts/lib/defense-health.mjs'
if (!existsSync(join(ROOT, DEFENSE_HEALTH_LIB))) instrumentFail(`找不到 ${DEFENSE_HEALTH_LIB}(release:status 防線健康的判定模組)`)
if (!(source[RELEASE_ORCHESTRATOR] ?? '').match(/from '(?:\.\/|(?:\.\.\/)+)lib\/defense-health\.mjs'/)) instrumentFail(`${RELEASE_ORCHESTRATOR} 沒有 import ${DEFENSE_HEALTH_LIB} —— 它提出的觸發不會被印出來,不能算觸發`)
triggerSurfaces.set(DEFENSE_HEALTH_LIB, stripCommentOnlyLines(read(join(ROOT, DEFENSE_HEALTH_LIB))))
// 出貨給產品的 hook(2026-12-19 BL-714 (a)):fork manifest 在任一事件登記的 hook 檔,在產品端由 product launcher 依事件機械觸發
//(Stop 擋 / 注入),與本 repo 已註冊的 hook 同一種觸發面(rule-placement.md T5「Stop 擋」)。只認 manifest 登記的檔 —— 出貨了但沒登記的不會被叫到。
const FORK_MANIFEST = 'packages/design-system/ds-canonical/fork/manifest.json'
let forkHookContracts = null
try { forkHookContracts = JSON.parse(read(join(ROOT, FORK_MANIFEST))).hooks } catch { forkHookContracts = null }
if (!forkHookContracts || typeof forkHookContracts !== 'object') instrumentFail(`讀不出 ${FORK_MANIFEST} 的 hooks(出貨 hook 的觸發面)`)
for (const descriptors of Object.values(forkHookContracts ?? {})) for (const descriptor of Array.isArray(descriptors) ? descriptors : []) {
  const forkHookPath = `packages/design-system/ds-canonical/fork/${descriptor?.file ?? ''}`
  if (typeof descriptor?.file === 'string' && !triggerSurfaces.has(forkHookPath)) triggerSurfaces.set(forkHookPath, stripCommentOnlyLines(read(join(ROOT, forkHookPath))))
}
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
  // 不帶行號的錨點(待辦正本這類每版都長的檔):句子在 → 綠(SYNTHETIC_NOLINE_OK);句子不在 → 紅且不帶「第 N 行」(SYNTHETIC_NOLINE_STALE)
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC} 「格線寬 2。」\nconst SYNTHETIC_NOLINE_OK = 2\n`
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC} 「對參考建置的比值門檻 1.25,底下的跑間雜訊另量。」\nconst SYNTHETIC_NOLINE_STALE = 1.25\n`
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:4 「一格最多兩顆」\nconst SYNTHETIC_CJK_MAX = 2\n`
  // 名字不像門檻(沒有 MAX / LIMIT…)但寫了出處 → 照樣驗那一句(句子改了照樣紅);沒寫出處 → 不算門檻、不進名單
  source[SYNTHETIC_EXEC_PAIR_GATE] += `// @value-source: ${SYN_SPEC}:1 「對參考建置的比值門檻 1.25,底下的跑間雜訊另量。」\nconst SYNTHETIC_STALE_STREAK = 1.25\nconst SYNTHETIC_PLAIN_STREAK = 7\n`
  // 出處指向程式自己 / 鎖檔(裡面剛好有這個數)→ 不算出處
  source[SYNTHETIC_EXEC_PAIR_GATE] += '// @value-source: scripts/gates/static/gate-reachability-invariant.mjs:1 「SYNTHETIC_SELF_MAX = 987654321」\nconst SYNTHETIC_SELF_MAX = 987654321\n' // 存在、而且裡面真有這個數(就是這一行)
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
    ...['', '-required', '-write', '-followed'].map((s) => row(`workflow:synthetic-note${s}.yml`, 'pr-note', 'T4')),
    row('workflow:synthetic-note-follower.yml', 'release', 'T2'),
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
// pr-note 的三個條件:每支 PR workflow 各判一次(清單宣告 pr-note 才用得到)
const annotationFlows = (() => {
  const docs = Object.fromEntries(Object.entries(workflows).map(([name, text]) => { try { return [name, yaml.load(text)] } catch { return [name, undefined] } }))
  const github = JSON.parse(read(join(ROOT, 'infra/governance/desired/github.json')))
  const requiredContexts = [...JSON.stringify(github).matchAll(/"context":"([^"]+)"/g)].map((match) => match[1])
  if (!requiredContexts.length) instrumentFail('desired/github.json 讀不到任何必過檢查名稱')
  const code = Object.fromEntries(scripts.filter((f) => !/^test-|\.test\.mjs$/.test(f) && f !== SELF && scriptPathOf.has(f)).map((f) => [f, stripCommentOnlyLines(read(join(ROOT, scriptPathOf.get(f))))]))
  return Object.fromEntries(Object.keys(workflows).filter((name) => lanes[name] === 'pr').map((name) => [name, annotationFlowProblems(name, { docs, requiredContexts, ciWorkflow: requiredPrWorkflows[0], code })]))
})()
const defenseJudgement = judgeDefenses({
  rows: defenseRows, inventory: defenseInventory, workflowEvents, skills: skillsWiring, checks, reachOf, requiredPrWorkflows, annotationFlows,
  knowledgePruneTriggered: (skillsWiring['knowledge-prune']?.triggers.length ?? 0) > 0,
  hooks: hookFacts,
})
// 會擋的 hook(outputMode blocking / governance-context-or-block)裡的確定性檢查要有 CI 那一份(rule-placement.md 觸發層級補充 2)。
// 宣告住 registry.hookCiCopies(hook → 守同一件事的 CI 指令);機器驗那條指令真的在 PR workflow 跑。還沒有的在凍結名單,只准縮。
// 會擋的輸出模式:blocking / governance-context-or-block(exit 2)與 governance-decision(Stop 回 decision: block,讓回合不結束;
// 2026-12-07 規格核對:原本漏了這一種,stop_self_audit.sh 不在任何一份名單)。與 scripts/tools/audit-coverage-matrix.mjs 的可擋模式同一組。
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
// 註冊成 test: / check: 就是宣告「這要被跑」。錨:check:bundle-size、check:naming-structure 只有 npm script、沒有 workflow 叫,各從 2026-07-14、2026-08-05 起是紅的,到 2026-09-21 才有人看見
for (const name of unreachedNpmChecks({ packageScripts, workspaceScripts, runText: Object.values(workflows).map(workflowRunText).join('\n') })) {
  infraErrors.push(`npm script ${name}:沒有任何 workflow 跑到它(要有人 npm run 這個完整的名字,或它的每一條指令都有人跑)—— 接進 .github/workflows,或拿掉這條 script`)
}
for (const path of orphanSharedHookFiles) infraErrors.push(`hook 共用檔 ${path}:沒有任何已註冊的 hook 遞移用到它(共用檔算在用它的 hook 底下;沒人用 = 孤兒,接上或退役)`)
for (const path of unregisteredTopLevel) infraErrors.push(`hook ${path}:在 hooks 頂層、沒有註冊、也不是 _ 開頭的共用檔 —— 註冊它(並在清單加 hook: 列)或移走`)
// 只在夜間的 test- 腳本逐支列(原本只印數):每支歸一個 via —— harness(夜間 harness inventory 點名)/ gate-meta(run-gate-meta-tests.mjs 探索到的配對,
// 那支執行器 PR 不可達)/ scheduled-workflow(其餘:排程 workflow 跑到);清單 nightlyTests.groups.<via>.members 要與算出來的逐支相同。
const harnessText = harnessSurfaces.filter((surface) => !surface.path.startsWith('synthetic-')).map((surface) => surface.text).join('\n')
const pairFiles = new Set(pairs.map(({ file }) => file))
const nightlyTestVia = (file) => (harnessText.includes(pathOf(file)) ? 'harness' : pairFiles.has(file) ? 'gate-meta' : 'scheduled-workflow')
// 只在其他非 PR 面被提到的 test-(技能文件 / 註解 / 發布或手動 workflow):沒有任何逐列清單收它 → 紅(現況 0 支;要嘛接 PR、要嘛進夜間)
const elsewhereTests = [...byClass.elsewhere.filter((file) => file.startsWith('test-') && !SYNTHETICS.includes(file)), ...(SELFTEST ? ['test-synthetic-elsewhere-only.mjs'] : [])]
for (const file of elsewhereTests) infraErrors.push(`${pathOf(file)}:test- 腳本只在其他非 PR 面被提到(技能文件 / 註解 / 發布或手動 workflow),沒有逐列清單收它 —— 接上 PR(ci.yml)或夜間(harness inventory 會把它列進 nightlyTests)`)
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
// ── 凍結名單的登記與讀者(G5;BL-279「凍結名單被當成終點」;判定 = lib/frozen-list-due.mjs)──
// 應有集合兩條路:① git 追蹤的 *baseline* / *waiver* / *allowlist* / *exemption(s)* JSON 的每個頂層欄位,每一份都要在 registry frozenListDue 宣告;
// ② 寫了「只准縮 / 棘輪」的每一支程式 / JSON 都要交代(住著已宣告的名單,或 registry frozenListSources 寫 lists / why)。
// 讀者「真的讀」:通用讀者 defense-health.mjs 要有一行把 frozenListDueFindings 的結果接進防線健康(只有函式定義不算);
// 其他讀者的程式碼(去掉註解行)要寫到那個檔名。每份 shrink-only 都要量得到長度(讀者逐份印長度)。
const frozenUnits = []
for (const file of frozenListFiles(gitFiles)) {
  let json
  try { json = JSON.parse(readFileSync(join(ROOT, file), 'utf8')) } catch (error) { instrumentFail(`讀不出凍結名單檔 ${file}(${error.message})`) }
  frozenUnits.push(...frozenListUnits(file, json))
}
if (!frozenUnits.length) instrumentFail('一份凍結名單都沒找到 —— 檔名規則或 git ls-files 壞了(沒量到 ≠ 沒有名單)')
const frozenDeclared = structuredClone(registry[FROZEN_LIST_DUE_KEY] ?? {})
const frozenSources = structuredClone(registry[FROZEN_LIST_SOURCES_KEY] ?? {})
const frozenSynthetic = new Map()
const frozenTextCache = new Map()
const frozenText = (file) => {
  if (frozenSynthetic.has(file)) return frozenSynthetic.get(file)
  if (!frozenTextCache.has(file)) {
    let text = null
    if (gitFiles.includes(file)) { try { text = readFileSync(join(ROOT, file), 'utf8') } catch { text = null } }
    frozenTextCache.set(file, text)
  }
  return frozenTextCache.get(file)
}
const frozenPhraseFiles = phraseScanFiles(gitFiles).filter((file) => mentionsShrinkOnly(frozenText(file)))
if (!frozenPhraseFiles.length) instrumentFail('一支寫了「只准縮 / 棘輪」的檔都沒找到 —— 掃描或 git ls-files 壞了(沒量到 ≠ 沒有名單)')
// ③ 已交代的檔裡多一份:「只准縮」那行之後的全大寫常數、已宣告 JSON 點路徑的兄弟欄位
for (const id of [...frozenPhraseFiles.flatMap((file) => adjacentConstUnits(file, frozenText(file))), ...siblingUnits(Object.keys(frozenDeclared), frozenText)]) if (!frozenUnits.includes(id)) frozenUnits.push(id)
if (SELFTEST) {
  // ② 對照組:新檔裡寫了「只准縮」的程式碼常數、沒有交代 → 紅;交代了、宣告了、量得到 → 綠;量不到長度 → 紅;
  // frozenListSources 交代的檔已經沒寫那個性質 → 紅
  frozenSynthetic.set('scripts/synthetic-shrink-const.mjs', "// 這份名單只准縮\nconst LEGACY = ['a', 'b']\n")
  frozenSynthetic.set('scripts/synthetic-shrink-declared.mjs', "// 只准縮\nconst PENDING = new Set([\n  'x',\n  'y',\n])\nconst COUNT = countIt()\n")
  frozenPhraseFiles.push('scripts/synthetic-shrink-const.mjs', 'scripts/synthetic-shrink-declared.mjs')
  // ③ 對照組:已交代的檔裡,「只准縮」那行下面多一個全大寫常數 → 那一份要宣告(沒宣告 → 紅)
  frozenSynthetic.set('scripts/synthetic-shrink-declared.mjs', frozenSynthetic.get('scripts/synthetic-shrink-declared.mjs') + "// 這份也只准縮\nconst SECOND_DEBT = ['z']\n")
  for (const id of adjacentConstUnits('scripts/synthetic-shrink-declared.mjs', frozenSynthetic.get('scripts/synthetic-shrink-declared.mjs'))) frozenUnits.push(id)
  frozenSources['scripts/synthetic-shrink-gone.mjs'] = { why: '合成:這支已經沒寫只准縮' }
  const reader = { path: GENERIC_READER, does: '合成:印長度與到期日,過期停' }
  frozenDeclared['scripts/synthetic-shrink-declared.mjs#PENDING'] = { kind: 'shrink-only', expires: new Date().toISOString().slice(0, 10), why: '合成:程式碼常數的名單', reader }
  frozenDeclared['scripts/synthetic-shrink-declared.mjs#COUNT'] = { kind: 'shrink-only', expires: new Date().toISOString().slice(0, 10), why: '合成:數不出筆數的名單', reader }
  // G5 對照組(期望值寫死):實際多一份沒宣告 → 紅;宣告了、實際沒有 → 紅;shrink-only 沒寫理由 / 讀者沒讀它 / 到期超過 90 天 → 各紅;沒寫到期日、
  // record 有理由 → 綠
  frozenUnits.push('scripts/synthetic-frozen-baseline.json#undeclared', 'scripts/synthetic-frozen-baseline.json#noWhy', 'scripts/synthetic-frozen-baseline.json#undated', 'scripts/synthetic-frozen-baseline.json#deafReader', 'scripts/synthetic-frozen-baseline.json#far', 'scripts/synthetic-frozen-baseline.json#record')
  Object.assign(frozenDeclared, {
    'scripts/synthetic-frozen-baseline.json#ghost': { kind: 'record', why: '合成:實際已經沒有這一份' },
    'scripts/synthetic-frozen-baseline.json#noWhy': { kind: 'shrink-only', reader },
    'scripts/synthetic-frozen-baseline.json#undated': { kind: 'shrink-only', why: '合成:只准縮、不訂期限的名單', reader },
    'scripts/synthetic-frozen-baseline.json#deafReader': { kind: 'shrink-only', expires: new Date().toISOString().slice(0, 10), why: '合成:讀者沒有讀它', reader: { path: 'scripts/data/gate-reachability-baseline.json', does: '合成:這個檔沒寫到合成名單的檔名' } },
    'scripts/synthetic-frozen-baseline.json#far': { kind: 'shrink-only', expires: '2099-01-01', why: '合成:到期日離今天太遠的一份名單', reader },
    'scripts/synthetic-frozen-baseline.json#record': { kind: 'record', why: '合成:量測紀錄,不是名單' },
  })
}
const frozenReaderReads = (id, reader) => {
  if (!gitFiles.includes(reader.path)) return false
  const code = stripCommentOnlyLines(readFileSync(join(ROOT, reader.path), 'utf8'))
  if (reader.path === GENERIC_READER) return readerCallsFrozenListDue(code)
  return code.includes(id.split('#')[0].split('/').pop())
}
const frozenJudgement = judgeFrozenLists({ units: frozenUnits, declared: frozenDeclared, sources: frozenSources, phraseFiles: frozenPhraseFiles,
  locate: (id) => (id.startsWith('scripts/synthetic-frozen-baseline.json#') ? (frozenUnits.includes(id) ? { found: true, length: 1 } : { found: false, length: null }) : locateList(id, frozenText(splitListId(id).file))),
  today: new Date().toISOString().slice(0, 10), readerReads: frozenReaderReads })
for (const error of frozenJudgement.errors) infraErrors.push(`凍結名單 ${error}`)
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
// `@value-source: <檔> 「<該句逐字>」`(連「那一句」一起記;下方 VALUE_SOURCE 段);讀 spec / token 拿值的不是字面值,本來就不在這裡。
// 寫不出出處的既有門檻進凍結名單 unsourcedThresholds,只准縮 —— 寫不出真出處就不編(M36)。
// 範圍(0.1.0-beta.161 trig2c,BL-279 剩餘 (2)(6)):名字像閘的 scripts/*.mjs + scripts/lib 每一支(id 前綴 lib/);
// 凍結名單記「id=值」(等號右邊整個算式,空白壓成一格)—— 已列的門檻改了值(例 25 → 2500)就不是當初凍結的那一個,照樣紅。
const THRESHOLD_NAME = /(?:^|_)(?:MAX|MIN|LIMIT|BUDGET|THRESHOLD|TOLERANCE|CAP|EPS|EPSILON|MARGIN|RATIO|PCT|PERCENT|PX|MS|SECONDS|MINUTES|DAYS)(?:_|$)/
const THRESHOLD_LINE = /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*(-?\d[\d_]*(?:\.\d+)?)\b/
// 等號右邊整個算式(去掉行尾註解與分號,空白壓成一格):凍結名單記的「值」
const thresholdExpression = (line) => maskComments(line, { kind: 'ts' }).replace(/^[^=]*=\s*/, '').trimEnd().replace(/\s*;\s*$/, '').replace(/\s+/g, ' ').trim()
// 凍結名單一筆 = 「id=值」;id 本身不含 =
const splitThresholdEntry = (entry) => { const at = String(entry).indexOf('='); return at < 0 ? { id: String(entry), value: null } : { id: entry.slice(0, at), value: entry.slice(at + 1) } }
// @value-source 連「那一句」一起記(0.1.0-beta.161 trig2c 價值閘 ③;user 2026-12-07「我改過原則或工作規範等SSOT,相關的檢查應該也都應該要同步資訊不能用舊的去檢查吧？」):
//   寫法 `@value-source: <檔> 「<該句逐字>」`(行號可省 —— 出處是會長的檔(待辦正本)時**必須省**:行號每版位移,錨點是「檔 + 那一句恰好一次」,不是行號;`@value-source:` 那一行 owner-claims C6 整條不掃)。機器驗:(1) 檔存在、不是程式 / 鎖檔;(2) 該句逐字(去掉空白比,換行不算)在檔裡**恰好一次**;
//   (3) 該句裡有這個值(獨立數字;0–10 的整數也認中文數字,例「一格最多兩顆」)。句子改了(例規格把 1.25 改成 1.35)→ (2) 紅並指名常數:
//   照新那一句改閘的值,或更新出處。行號就算寫了也只供人定位、閘不比(規格上方增刪行不該讓閘紅)。只寫檔名的舊寫法 → 紅:
//   「檔裡剛好有這個數」不等於規則寫著這個值(規格核對實測:同檔 1.25 出現 5 次,改掉出處那一句閘仍綠;42 個出處只有 7 個的值在檔裡只出現一次)。
//   分工(合回時注意):`@implements`(scripts/lib/implements-trace.mjs)綁「防線實作哪條 canonical 規則」的逐字引文(改到就要判),
//   只收 canonical 檔;本標記綁「門檻的值寫在哪一句」,出處可以是實測紀錄 / schema / token 檔。兩邊的「去空白逐字比」同義;
//   獨立數字判定只有一支:lib/implements-trace.mjs 的 quoteHasValue(本標記與 `@implements` 的 value: 同一支,單位字可以緊接在數字後)。
const VALUE_SOURCE = /@value-source:\s*([^\s(),;:「]+)(?::(\d+))?\s*(?:「(.*)」)?/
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
  ...scripts.filter(GATE_SCRIPT_LIKE).sort().map((f) => [f, source[f]]),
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
    if (!squashSpace(quote)) {
      thresholdErrors.push(`${id}:@value-source 只寫了檔(${declared}),沒連那一句 —— 寫成 @value-source: ${declared} 「<該句逐字>」(行號可省,也不比);只比「檔裡有這個數」時,規格改了那一句閘仍綠`); return
    }
    const count = squashSpace(text).split(squashSpace(quote)).length - 1
    if (count === 0) {
      const now = declaredLine ? String(text).split('\n')[Number(declaredLine) - 1] : null
      thresholdErrors.push(`${id}:@value-source 那一句不在 ${declared} 裡了:「${quote}」—— 規格改了:照新那一句改閘的值,或更新出處${declaredLine ? `(第 ${declaredLine} 行現在是「${String(now ?? '(超出檔尾)').trim().slice(0, 120)}」)` : ''}`); return
    }
    if (count > 1) { thresholdErrors.push(`${id}:@value-source 那一句在 ${declared} 出現 ${count} 次,定位不到是哪一句 —— 引長一點`); return }
    if (!quoteHasValue(quote, value)) thresholdErrors.push(`${id}:@value-source 那一句裡沒有 ${value} 這個數:「${quote}」—— 程式的值 ≠ 出處那一句的值`)
  })
}

// ── 規則出處(`@implements`;rule-placement.md「觸發層級」落地「規則出處」;判定表住 lib/implements-trace.mjs)──
// 每道防線(清單每一列、會擋的 hook、名字像閘的腳本)宣告它實作哪條 canonical 規則 + 逐字引文;引文對不上目前的 canonical → 紅,
// 列出同一段的所有實作。防線或閘沒有宣告 → 紅,沒有名單可以進(2026-12-22 舊閘清空)。
const planCommands = Object.fromEntries((plan.commands ?? []).map((command) => [command.id, command.argv ?? []]))
const readRepoText = (path) => (existsSync(join(ROOT, path)) ? read(join(ROOT, path)) : null)
const traceCanonicalOverride = new Map() // selftest 注入的合成 canonical 原文
const readCanonical = (path) => (traceCanonicalOverride.has(path) ? traceCanonicalOverride.get(path) : readRepoText(path))
const tracePrograms = []        // { program, decls }
const implementsMissing = []    // 清單列 / 會擋的 hook 沒有宣告
const gatesWithoutImplements = [] // 住 scripts/gates/ 或名字像閘、會判對錯卻沒宣告
const traceSeen = new Set()
const addProgram = (program, parsed, text = '') => { if (!traceSeen.has(program)) { traceSeen.add(program); tracePrograms.push({ program, text, ...parsed }) } }
const sourceOf = (f) => (f === SELF ? read(join(ROOT, pathOf(SELF))) : source[f] ?? '')
const traceRowText = new Map()  // 清單列 id → 宣告原文(selftest 也走這裡)
const TRACE_RULES = 'packages/design-system/ds-canonical/rules/synthetic-trace.md'
const TRACE_RULES_TEXT = '# 合成規則\n\n## 第一條(確定性檢查)\n\n確定性檢查一律進 PR 必過,不得只住在技能裡。連續 2 次排程沒綠就升級。照 T3 升級的另一句。\n\n### 第一條之細則\n\n上層有宣告,這段是說明。\n\n## 第二條\n\n引文對不上目前的規則就紅,並列出同一段的所有實作。\n' +
  '\n## 第三條\n\n沒有人實作、也沒列只有文字的一條規則。\n\n## 第四條\n\n只有文字的一條規則,後來改了一個字。\n\n## 第五條\n\n只有文字、也照實列了只有文字的一條規則。\n\n### 第五條之一\n\n上層列了只有文字,底下新增的這一段沒有任何一種。\n'
// 接手不取代(@takes-over)的合成規則檔:第一段三句(一句有引文、一句列 AI 仍要做、一句兩者皆無)、第二段一句兩個要求只引後半、
// 第三段明寫由合成產生器產生(有宣告 → 絆線不紅)、第四段明寫由另一支沒宣告的腳本產生(絆線紅)
const TAKE_RULES = 'packages/design-system/ds-canonical/rules/synthetic-takeover.md'
const TAKE_RULES_TEXT = '# 合成接手規則\n\n## 產出的寫法\n\n產出要放在新頁。產出要用白話寫。產出要附前後圖。\n\n## 兩個要求一句\n\n每一項帶脈絡,禁止只丟代號;每張圖附量到的數字。\n' +
  '\n## 技能明寫\n\n這種頁由 `node scripts/synthetic-takeover-generator.mjs --page` 產生骨架。\n\n## 另一支產生器\n\n那種頁由 `scripts/synthetic-takeover-undeclared.mjs` 產生。\n'
const TAKE_GENERATOR = 'scripts/synthetic-takeover-generator.mjs'
const TRIP_NOTES = 'packages/design-system/ds-canonical/references/synthetic-tripwire-notes.md'
const TRIP_MEMORY = 'governance/memory/synthetic_tripwire_memory.md'
const TAKE_GENERATOR_TEXT = () => [
  `// @takes-over ${TAKE_RULES}#產出的寫法`,
  `// @takes-over ${TAKE_RULES}#兩個要求一句`,
  `// @takes-over ${TAKE_RULES}#技能明寫`,
  traceDecl('產出的寫法', '產出要放在新頁。', TAKE_RULES),
  traceDecl('兩個要求一句', '禁止只丟代號;每張圖附量到的數字', TAKE_RULES),
  traceDecl('技能明寫', '這種頁由 `node scripts/synthetic-takeover-generator.mjs --page` 產生骨架。', TAKE_RULES),
  '',
].join('\n')
const traceDecl = (anchor, quote, file = TRACE_RULES, extra = '') => `// @implements ${file}#${anchor} 「${quote}」${extra}`
if (SELFTEST) {
  // 對照組(期望值由情境寫死):合成 canonical + 合成程式;另有一支指向真的 AGENTS.md(證明真檔那條路也通)
  traceCanonicalOverride.set(TRACE_RULES, TRACE_RULES_TEXT)
  const synthetic = {
    'scripts/synthetic-trace-ok.mjs': traceDecl('第一條', '確定性檢查一律進 PR 必過'),
    'scripts/synthetic-trace-ok-2.mjs': traceDecl('第一條', 'PR 必過,不得只住在技能裡。'),
    'scripts/synthetic-trace-typo.mjs': traceDecl('第一條', '確定性檢查一律進 PR 必過,不得只主在技能裡'),
    'scripts/synthetic-trace-noncanon.mjs': traceDecl('x', '確定性檢查一律進 PR 必過', 'scripts/gates/static/gate-reachability-invariant.mjs'),
    'scripts/synthetic-trace-noanchor.mjs': traceDecl('第九條', '確定性檢查一律進 PR 必過'),
    'scripts/synthetic-trace-wrongsection.mjs': traceDecl('第二條', '確定性檢查一律進 PR 必過'),
    'scripts/synthetic-trace-real.mjs': traceDecl('Git / release canonical', '**1 chat = 1 working branch + 1 PR**', 'AGENTS.md'),
    'scripts/synthetic-trace-string-only.mjs': `const example = '${traceDecl('第九條', '程式字串裡的範例不算宣告')}'`,
    'scripts/synthetic-trace-value-ok.mjs': `${traceDecl('第一條', '連續 2 次排程沒綠就升級', TRACE_RULES, ' value:SYNTHETIC_STREAK')}\nexport const SYNTHETIC_STREAK = 2\n`,
    'scripts/synthetic-trace-value-drift.mjs': `${traceDecl('第一條', '連續 2 次排程沒綠就升級', TRACE_RULES, ' value:SYNTHETIC_STREAK')}\nexport const SYNTHETIC_STREAK = 3\n`,
    // 引文裡的 3 只出現在代號「T3」裡,不是規則的值 —— 必須仍判「程式的值 ≠ 規則的值」(走一遍規則變更時抓到的假綠)
    'scripts/synthetic-trace-value-in-name.mjs': `${traceDecl('第一條', '照 T3 升級的另一句', TRACE_RULES, ' value:SYNTHETIC_STREAK')}\nexport const SYNTHETIC_STREAK = 3\n`,
  }
  for (const [program, text] of Object.entries(synthetic)) addProgram(program, parseImplements(text, 'js'), text)
  // 接手不取代(@takes-over)對照組:合成規則檔(也列進 ruleCoveragePending,證明被接手的段不吃豁免)+ 合成產生器
  traceCanonicalOverride.set(TAKE_RULES, TAKE_RULES_TEXT)
  // 絆線掃得比規則檔寬(BL-328 / G-29):references 底下不叫 *-rules.md 的筆記、記憶檔裡寫「由 scripts/x 產生」也要抓;記憶檔的要指明先搬進 canonical
  traceCanonicalOverride.set(TRIP_NOTES, '# 合成筆記\n\n## 發布說明\n\n發布說明由 `scripts/synthetic-takeover-undeclared.mjs` 從帳本產生。\n')
  traceCanonicalOverride.set(TRIP_MEMORY, '# 合成記憶\n\n這份清單由 scripts/synthetic-takeover-undeclared.mjs 產生,照本檔寫法。\n')
  addProgram(TAKE_GENERATOR, { ...parseImplements(TAKE_GENERATOR_TEXT(), 'js') }, TAKE_GENERATOR_TEXT())
  // 名字像閘的合成腳本:一支有宣告(不進名單)、其餘沒有(進名單的「新增」)
  source[SYNTHETIC_VIA_NPM] += `${traceDecl('第二條', '引文對不上目前的規則就紅')}\n`
  // 清單列:宣告住在列上(release-step / npm 建置類)—— 有宣告的一列不進名單、沒有的進
  const rowWith = defenseRows.find((row) => row.id === 'check:deep-audit/synthetic-args-alias')
  if (rowWith) rowWith.implements = [traceDecl('第二條', '並列出同一段的所有實作').replace(/^\/\/ /, '')]
  // 會擋的 hook:一支有宣告(合成原文)、synthetic-decision-hook.sh(上面註冊、檔案不存在)沒有
  registeredHooks.set('synthetic-traced-hook.sh', 'blocking')
  // lists 包新種類(必修:新加一列不宣告 → 紅):consumer 列宣告住列上,沒寫 → 進名單;寫了 → 不進;
  // hook: 列交給 hook 迴圈(同一支不推兩次)
  defenseRows.push({ id: 'consumer:synthetic-no-implements', trigger: 'release', reason: 'T2' })
  defenseRows.push({ id: 'consumer:synthetic-with-implements', trigger: 'release', reason: 'T2', implements: [traceDecl('第二條', '並列出同一段的所有實作').replace(/^\/\/ /, '')] })
  defenseRows.push({ id: 'hook:synthetic-traced-hook.sh', trigger: 'hook', reason: 'T1' })
  traceCanonicalOverride.set('packages/design-system/ds-canonical/hooks/synthetic-traced-hook.sh', `#!/bin/bash\n${traceDecl('第一條', '確定性檢查一律進 PR 必過').replace(/^\/\//, '#')}\n`)
}
for (const row of defenseRows) {
  // hook:<名> 列交給下面的 hook 迴圈(同一個 id 只判一次;登記了的 hook 在那裡照執行面判)
  if (row.id.startsWith('hook:') && registeredHooks.has(row.id.slice(5))) continue
  const home = declarationHome(row.id, { planCommands, packageScripts, readText: readRepoText })
  const parsed = home.kind === 'file' && /^scripts\/[^/]+\.mjs$/.test(home.path) && (home.path.slice(8) in source || home.path.slice(8) === SELF)
    ? parseImplements(sourceOf(home.path.slice(8)), 'js')
    : declarationsAt(home, { readText: readRepoText, row })
  const program = home.kind === 'row' ? `failure-class-registry.json ${row.id}` : home.kind === 'section' ? `${home.path}#${home.anchor}` : home.path
  if (home.kind === 'row') traceRowText.set(row.id, (row.implements ?? []).join('\n'))
  addProgram(program, parsed, home.kind === 'file' ? (/^scripts\/[^/]+\.mjs$/.test(home.path) ? sourceOf(home.path.slice(8)) : readRepoText(home.path) ?? '') : '')
  if (!parsed.decls.length) implementsMissing.push(row.id)
}
// hook 也照執行面:登記在 registrations.json 的每一支(會擋的、只提示的都算;提示文字一樣是規則的重述,規則改了它也要跟著變 —— 必修 2 / coverage 4.1 第 13 列)
const registeredHookNames = [...registeredHooks.keys()].sort()
const blockingHookCount = [...registeredHooks.values()].filter((mode) => BLOCKING_MODES.has(mode)).length
for (const hook of registeredHookNames) {
  const path = `${HOOKS_ROOT.replace(ROOT + '/', '')}/${hook}`
  const text = traceCanonicalOverride.has(path) ? traceCanonicalOverride.get(path) : readRepoText(path)
  const parsed = parseImplements(text ?? '', kindOf(path))
  addProgram(path, parsed, text ?? '')
  if (!parsed.decls.length) implementsMissing.push(`hook:${hook}`)
}
// 必須宣告的 = looksLikeCheck。其中說不出「不對」的是工具,不必宣告(lib saysWrong 看程式碼認,不是逐支寫豁免);產生器與測試也不必(寫了照樣驗)。
// 抄了規則的值的程式不另列名單:0.1.0-beta.168 拿掉手寫的 `copiedValues: previousBaseline.copiedValues ?? [],` —— 那 67 支都已宣告規則段,值由 @value-source / value: 綁住那一句。
const mustDeclareScript = (f) => looksLikeCheck(f) && saysWrong(sourceOf(f))
const toolsNotChecks = scripts.filter((f) => looksLikeCheck(f) && !mustDeclareScript(f)).sort()
for (const f of [...scripts.filter(mustDeclareScript), ...(mustDeclareScript(SELF) ? [SELF] : [])].sort()) {
  const parsed = parseImplements(sourceOf(f), 'js')
  addProgram(pathOf(f), parsed, sourceOf(f))
  if (!parsed.decls.length) gatesWithoutImplements.push(f)
}
// 不在三份名單裡、但寫了宣告的程式(非閘名的腳本、scripts/lib、其他 hook、workflow、技能):宣告了就照樣驗逐字
for (const f of scripts) addProgram(pathOf(f), parseImplements(sourceOf(f), 'js'), sourceOf(f))
for (const f of readdirSync(join(ROOT, 'scripts/lib')).filter((name) => name.endsWith('.mjs'))) addProgram(`scripts/lib/${f}`, parseImplements(read(join(ROOT, 'scripts/lib', f)), 'js'), read(join(ROOT, 'scripts/lib', f)))
// 出貨給使用端的指令(升版改寫器)也會接手規則寫的產出(BL-328)
for (const f of readdirSync(join(ROOT, 'packages/design-system/tools'), { recursive: true }).map(String).filter((name) => name.endsWith('.mjs'))) { const path = `packages/design-system/tools/${f.replaceAll('\\', '/')}`; addProgram(path, parseImplements(read(join(ROOT, path)), 'js'), read(join(ROOT, path))) }
for (const s of hookFiles) addProgram(s.path, parseImplements(s.text, kindOf(s.path)), s.text)
// 出貨 hook 的覆寫正本(REPLACE 類;fork corpus 那份是 build-fork-governance 由它產生的副本,不另讀):宣告了就照樣驗逐字(2026-12-19 BL-714 (a))
for (const f of readdirSync(join(ROOT, 'scripts/fork-hook-overrides')).filter((name) => /\.(sh|py|mjs)$/.test(name))) {
  const overridePath = `scripts/fork-hook-overrides/${f}`
  const overrideText = read(join(ROOT, overridePath))
  addProgram(overridePath, parseImplements(overrideText, kindOf(overridePath)), overrideText)
}
for (const name of Object.keys(workflows)) addProgram(`.github/workflows/${name}`, parseImplements(workflows[name], 'sh'))
for (const name of Object.keys(skillTexts)) addProgram(`${SKILLS_ROOT.replace(ROOT + '/', '')}/${name}/SKILL.md`, parseImplements(skillTexts[name], 'md'))
implementsMissing.sort()
const traceJudgement = verifyDeclarations(tracePrograms.filter((p) => p.decls.length), readCanonical)
const traceErrors = traceJudgement.errors.map((error) => error.message)
// (h)反方向:規則檔(lib RULE_FILES)每一段要嘛有宣告實作它,要嘛在 failure-class-registry.json textOnlyRules 明寫「只有文字、沒有機械面」+ 理由 + sha
const textOnlyRules = Array.isArray(registry.textOnlyRules) ? [...registry.textOnlyRules] : []
if (SELFTEST) {
  // 合成規則檔:第一、二條有宣告實作;第五條列 textOnly(sha 對)→ 不紅;第三條兩者皆無 → 紅;第四條 textOnly 的 sha 舊了 → 紅;
  // 第二條有實作卻也列 textOnly → 自相矛盾,紅
  textOnlyRules.push({ ref: `${TRACE_RULES}#第五條`, sha: hashSection(ownSection(traceCanonicalOverride.get(TRACE_RULES), TRACE_RULES, '第五條')), reason: '合成對照組:只有文字、沒有機械面的一條' })
  textOnlyRules.push({ ref: `${TRACE_RULES}#第二條`, sha: hashSection(ownSection(traceCanonicalOverride.get(TRACE_RULES), TRACE_RULES, '第二條')), reason: '合成對照組:明明有實作卻列成只有文字' })
  textOnlyRules.push({ ref: `${TRACE_RULES}#第四條`, sha: '000000000000', reason: '合成對照組:列的時候的雜湊已經舊了' })
  // rest(有宣告的段、引文以外只有文字):第一條有實作 → 合法;第五條沒有宣告 → 紅;rest 帶 quote → 紅
  textOnlyRules.push({ ref: `${TRACE_RULES}#第一條`, sha: hashSection(ownSection(traceCanonicalOverride.get(TRACE_RULES), TRACE_RULES, '第一條')), rest: true, reason: '合成對照組:引文以外整段只有文字' })
  textOnlyRules.push({ ref: `${TRACE_RULES}#第三條`, sha: hashSection(ownSection(traceCanonicalOverride.get(TRACE_RULES), TRACE_RULES, '第三條')), rest: true, reason: '合成對照組:沒有宣告卻寫 rest' })
  textOnlyRules.push({ ref: `${TRACE_RULES}#第一條之細則`, sha: hashSection(ownSection(traceCanonicalOverride.get(TRACE_RULES), TRACE_RULES, '第一條之細則')), rest: true, reason: '合成對照組:上層第一條有宣告,這段列 rest 合法' })
  // 接手不取代:同一段有 @implements 也有 AI 仍要做的一句(帶 quote)→ 不算自相矛盾;quote 不在段裡 → 紅
  textOnlyRules.push({ ref: `${TAKE_RULES}#產出的寫法`, quote: '產出要用白話寫。', reason: '合成對照組:AI 仍要做,在產出的說明區塊寫白話' })
  textOnlyRules.push({ ref: `${TAKE_RULES}#兩個要求一句`, sha: hashSection(ownSection(TAKE_RULES_TEXT, TAKE_RULES, '兩個要求一句')), quote: '每一項都要附影片', reason: '合成對照組:quote 不在這一段裡' })
}
const textOnlyErrors = []
for (const entry of textOnlyRules) {
  const ref = String(entry?.ref ?? '')
  const cut = ref.indexOf('#')
  const file = ref.slice(0, cut)
  const section = cut > 0 ? sectionOf(readCanonical(file), file, ref.slice(cut + 1)) : null
  if (section === null) { textOnlyErrors.push(`textOnlyRules ${ref}:找不到這一段`); continue }
  if (typeof entry.reason !== 'string' || entry.reason.trim().length < 10) textOnlyErrors.push(`textOnlyRules ${ref}:reason 要寫出為什麼這段只有文字、沒有機械面`)
  // 帶 quote = 被接手的段裡「AI 仍要做」的那一句(M7 子規則「接手不取代」):quote 要逐字在段裡;同段有宣告實作是常態(機器擋其他句),不算矛盾
  const implementersOf = () => [...traceJudgement.byRef].filter(([declRef]) => declRef.startsWith(`${file}#`) && sectionOf(readCanonical(file), file, declRef.slice(file.length + 1)) === section).flatMap(([, programs]) => programs)
  // rest 那一段被上層的宣告蓋到也算有實作(ruleUnits 的 by 同一個判法:上層宣告的段,底下每一段都是 implements)
  const enclosingImplementers = () => { const text = readCanonical(file); const me = markdownRange(text, ref.slice(cut + 1)); return !me || me.kind === 'row' ? [] : [...new Set([...traceJudgement.byRef].filter(([declRef]) => { if (!declRef.startsWith(`${file}#`)) return false; const range = markdownRange(text, declRef.slice(file.length + 1)); return Boolean(range) && range.kind !== 'row' && range.start <= me.start && me.end <= range.end }).flatMap(([, programs]) => programs))] }
  if ('rest' in entry) {
    // rest: true = 有宣告實作的這一段,引文以外的句子判過、不必另加檢查(rule-placement.md「規則出處的存量」);同段要真的有宣告,否則用一般的整段 textOnly
    if (entry.rest !== true || 'quote' in entry) textOnlyErrors.push(`textOnlyRules ${ref}:rest 只能寫 true,而且不和 quote 同一筆`)
    else if (!implementersOf().length && !enclosingImplementers().length) textOnlyErrors.push(`textOnlyRules ${ref}:rest 是「有宣告實作的段、引文以外判過」,這段沒有任何宣告 —— 整段只有文字就拿掉 rest`)
  } else if ('quote' in entry) {
    if (typeof entry.quote !== 'string' || !quoteInSection(section, entry.quote)) textOnlyErrors.push(`textOnlyRules ${ref}:quote「${String(entry.quote ?? '')}」不在這一段裡 —— AI 仍要做的那一句要逐字`)
  } else {
  // 同一段(段落文字相同,不論定位怎麼寫)已有宣告實作 → 自相矛盾
  const implementers = [...traceJudgement.byRef].filter(([declRef]) => declRef.startsWith(`${file}#`) && sectionOf(readCanonical(file), file, declRef.slice(file.length + 1)) === section).flatMap(([, programs]) => programs)
  if (implementers.length) textOnlyErrors.push(`textOnlyRules ${ref}:已有程式宣告實作這一段(${implementers.join('、')}),不是「只有文字」—— 拿掉這筆`)
  }
  const own = ownSection(readCanonical(file), file, ref.slice(cut + 1))
  // 帶 quote 的只綁那一句(上面已逐字比):同段別句改了由 (k) 判,不必把每一筆引文重蓋一次
  if (!('quote' in entry) && entry.sha !== hashSection(own)) textOnlyErrors.push(entry.rest === true
    ? `textOnlyRules ${ref}:這段改過了 —— 這一段的實作:${[...new Set([...implementersOf(), ...enclosingImplementers()])].join('、')};逐支看過再重判:node scripts/lib/implements-trace.mjs --judge='${ref}' --reason='…「改了的字」…'`
    : `textOnlyRules ${ref}:這段改過了 —— 重新判它是不是仍只有文字;仍是就 node scripts/lib/implements-trace.mjs --judge='${ref}' --reason='…',有了可判的條件就寫實作`)
}
// 規則檔 = RULE_FILES ∪ 目錄算出來的四族(rules / rules 正文 / SKILL / spec;lib discoverRuleFiles)。新增的檔自動進來;
// 既有、還沒逐段判完的檔列在 baseline ruleCoveragePending(值 = 還沒著落的段數,只准變少),名單外的檔照常判(必修 2)。
const SYNTHETIC_NEW_RULE_FILE = 'packages/design-system/ds-canonical/rules/synthetic-new-rule.md'
const SYNTHETIC_PENDING_RULE_FILE = 'packages/design-system/src/components/Synthetic/synthetic-pending.spec.md'
if (SELFTEST) {
  traceCanonicalOverride.set(SYNTHETIC_NEW_RULE_FILE, '# 新增的規則檔\n\n## 新規則\n\n新增一份規則檔,沒有人實作。\n')
  traceCanonicalOverride.set(SYNTHETIC_PENDING_RULE_FILE, '# 既有規格\n\n## 還沒判完的一段\n\n列在帶到期日名單裡的既有規格。\n')
}
// selftest 的目錄清單:rules 多一份新增規則檔、src 多一份待判 spec;references 多一份非 *-rules.md 的筆記、記憶多一份(只給絆線掃,BL-328 / G-29)
const ruleListFiles = SELFTEST
  ? (dir) => { const real = (() => { try { return readdirSync(join(ROOT, dir), { recursive: true }).map(String) } catch { return [] } })(); return dir.endsWith('/rules') ? [...real, 'synthetic-new-rule.md'] : dir === 'packages/design-system/src' ? [...real, 'components/Synthetic/synthetic-pending.spec.md'] : dir.endsWith('/ds-canonical/references') ? [...real, 'synthetic-tripwire-notes.md'] : dir === 'governance/memory' ? [...real, 'synthetic_tripwire_memory.md'] : real }
  : undefined
const discoveredRuleFiles = discoverRuleFiles(ROOT, ruleListFiles)
const ruleFiles = SELFTEST ? [...discoveredRuleFiles, { file: TRACE_RULES }, { file: TAKE_RULES }] : discoveredRuleFiles
// 接手不取代(M7 子規則;lib takeOverCoverage / generatorTripwires):@takes-over 指到的段逐句覆蓋 + 「由 scripts/x 產生」絆線。
// 不經 ruleCoveragePending 過濾(被接手的段不吃豁免)
const takers = tracePrograms.map((p) => ({ program: p.program, takes: parseTakesOver(p.text ?? '', kindOf(p.program.split('#')[0])) })).filter((t) => t.takes.length)
const takeOver = takeOverCoverage(takers, tracePrograms, textOnlyRules, readCanonical)
// 絆線掃的檔比規則檔寬(lib tripwireFiles:references 全部 .md、技能子資料夾、AGENTS.md、待辦 README、記憶檔;BL-328 / G-29)
const tripwireRuleFiles = SELFTEST ? [...tripwireFiles(ROOT, ruleListFiles), { file: TRACE_RULES }, { file: TAKE_RULES }] : tripwireFiles(ROOT)
const takeOverTripwires = generatorTripwires(tripwireRuleFiles, readCanonical, new Map(takers.map(({ program, takes }) => [program, takes])))
const takeOverTargets = new Set(takeOver.targets.map((t) => t.ref))
// 反方向的「只有文字」:帶 quote 的(一句的 AI 仍要做)只在被接手的段算數 —— 那裡每一句另有逐句覆蓋;別的段不能拿一句替整段作保
// 單位與著落只算一次(lib ruleUnits):反方向 (h)、改到就要判 (k)、半守句數與待判段數都讀這一份
const unitsJudged = ruleUnits(ruleFiles, readCanonical, new Set(traceJudgement.byRef.keys()), new Set(textOnlyRules.filter((entry) => (!('quote' in (entry ?? {})) && entry?.rest !== true) || takeOverTargets.has(String(entry?.ref ?? ''))).map((entry) => String(entry?.ref ?? ''))))
const coverageAll = { units: unitsJudged.units.map(({ ref, file, kind }) => ({ ref, file, kind })), uncovered: [...unitsJudged.missing, ...unitsJudged.units.filter((u) => !u.by).map((u) => u.ref)] }
const allDecls = tracePrograms.flatMap((p) => p.decls)
// 被接手的段(與它底下)由 (i) 逐句判全段,(k) 與半守句數不重複算
const takeOverRanges = takeOver.targets.filter((target) => !target.scope).map((target) => ({ file: target.file, range: markdownRange(readCanonical(target.file) ?? '', target.anchor) })).filter((x) => x.range)
const inTakeOver = (unit) => takeOverRanges.some(({ file, range }) => file === unit.file && range.start <= unit.start && unit.ownEnd <= range.end)
// 句子的著落(守 / 只有文字 / 整段判過):形狀都是 { file, anchor, quote }
const sentenceFragments = { decls: allDecls, textOnly: textOnlyFragments(textOnlyRules), rest: textOnlyRest(textOnlyRules) }
const unguarded = unguardedSentences({ units: unitsJudged.units, fragments: sentenceFragments, read: readCanonical, skip: inTakeOver })
const traceBaselineJson = existsSync(BASELINE) ? JSON.parse(read(BASELINE)) : {}
const ruleCoveragePendingListed = new Set([...Object.keys(traceBaselineJson.ruleCoveragePending ?? {}), ...(SELFTEST ? [SYNTHETIC_PENDING_RULE_FILE, TAKE_RULES] : [])])
const fileOfRef = (ref) => ref.slice(0, ref.indexOf('#'))
const uncoveredAll = [...new Set(coverageAll.uncovered)]
const coverage = { units: [...new Set(coverageAll.units)], uncovered: uncoveredAll.filter((ref) => !ruleCoveragePendingListed.has(fileOfRef(ref))) }
// 目前仍有沒著落段落的檔(--update-baseline 寫回;只會留下還沒判完的)
const ruleCoveragePending = [...new Set(uncoveredAll.map(fileOfRef))].filter((file) => !file.includes('/synthetic-')).sort()
const ruleCoverageNowClean = [...ruleCoveragePendingListed].filter((file) => !ruleCoveragePending.includes(file) && !file.includes('/Synthetic/'))
// 名單上每份檔還沒著落的段數(baseline ruleCoveragePending 的值,只准變少)
const pendingUnits = pendingUnitCounts(unitsJudged.units, ruleCoveragePendingListed)
// (k)改到就要判:規則段跟合併基底比(story-layer-drift-invariant.mjs 的 resolveBase,同一條規則不另寫)。
// CI 找不到 base = 量具失效(沒比到不是通過);本機找不到只印「量不到」,判定交給 CI。
const traceDiff = { status: 'skipped', changedRuleErrors: [], changedUnits: 0, vanished: [] }
if (!SELFTEST && !UPDATE) {
  const git = (args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { ok: r.status === 0, out: r.stdout ?? '', err: r.stderr ?? '' } }
  let mergeBase = null
  try {
    const { resolveBase } = await import('./story-layer-drift-invariant.mjs')
    mergeBase = resolveBase(ROOT, process.argv.slice(2), process.env).mergeBase
  } catch (error) {
    if (process.env.CI) instrumentFail(`規則出處的 PR 比對找不到合併基底(${String(error?.message ?? error).split('\n')[0]})—— 沒比到不是通過`)
    traceDiff.status = `量不到(${String(error?.message ?? error).split('\n')[0].slice(0, 120)})`
  }
  if (mergeBase) {
    const names = git(['diff', '--name-only', '-z', mergeBase])
    if (!names.ok) instrumentFail(`git diff --name-only ${mergeBase} 失敗:${names.err.trim().slice(0, 160)}`)
    const changedFiles = new Set(splitNulPaths(names.out))
    // 合併基底那一份跟著改名走(lib/git-path-at-rev.mjs):搬檔 PR 裡用新路徑讀不到(搬走了 ≠ 新增)。null 只在合併基底確定沒有這個檔;其餘讀不到 = 量具失效。
    const basePaths = createGitPathReader({ root: ROOT })
    const atBase = (path) => {
      try { return basePaths.readAt(mergeBase, path)?.text ?? null } catch (error) { return instrumentFail(`讀不到合併基底 ${mergeBase.slice(0, 9)} 的 ${path}:${String(error?.message ?? error).slice(0, 160)}`) }
    }
    // 每一支宣告過規則的程式:這個 PR 有沒有實質改到它的判定或配對測試(只動註解 / 空白 / 宣告不算,lib logicOf;把測試檔拿掉也不算重判過);
    // 合併基底有、這個 PR 拿掉的宣告也算進來(用刪宣告躲規則變更)
    const programs = tracePrograms.map(({ program, decls }) => {
      const row = program.startsWith('failure-class-registry.json ')
      const path = program.includes('#') ? program.slice(0, program.indexOf('#')) : program
      if (row || !changedFiles.has(path)) return { program, decls, touched: false }
      const sectionAnchor = program.includes('#') ? program.slice(program.indexOf('#') + 1) : null
      const pick = (text) => (text === null ? null : sectionAnchor ? markdownSection(text, sectionAnchor) ?? '' : text)
      const base = pick(atBase(path))
      const differs = (file, was, now) => was !== now && logicOf(was ?? '', kindOf(file)) !== logicOf(now ?? '', kindOf(file))
      const test = SCRIPT_REL.exec(path)?.[1]
      const hook = /hooks\/([^/]+)\.(?:sh|py)$/.exec(path)?.[1]
      const testPath = test ? (scriptPathOf.get(`test-${test}`) ?? `scripts/tests/${path.slice('scripts/'.length, -test.length)}test-${test}`) : hook ? `${HOOKS_ROOT.replace(ROOT + '/', '')}/tests/test_${hook}.sh` : null
      const touched = differs(path, base, pick(readRepoText(path))) || Boolean(testPath && changedFiles.has(testPath) && readRepoText(testPath) !== null && differs(testPath, atBase(testPath), readRepoText(testPath)))
      return { program, decls: [...decls, ...(base === null ? [] : parseImplements(base, kindOf(path)).decls)], touched }
    })
    // 規則 = rule-placement.md「規則出處的存量」;判定 = lib changedRuleUnits / judgeChangedRules
    const units = [...judgedUnits(unitsJudged), ...extraDeclaredUnits(ruleFiles, allDecls, readCanonical)]
    const { changed: changedUnits, vanished } = changedRuleUnits(units, (path) => atBase(path), changedFiles, readCanonical)
    traceDiff.changedUnits = changedUnits.length
    traceDiff.changedRuleErrors = judgeChangedRules({ changed: changedUnits, pendingFiles: ruleCoveragePendingListed, fragments: sentenceFragments, programs, read: readCanonical, skip: inTakeOver }).errors
    traceDiff.vanished = vanishedRules(vanished, programs, atBase)
    traceDiff.status = `合併基底 ${mergeBase.slice(0, 9)};改到 ${changedFiles.size} 個檔`
  }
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
  const previousBaseline = existsSync(BASELINE) ? JSON.parse(read(BASELINE)) : {}
  const previous = existsSync(BASELINE) ? readManualOnly(previousBaseline) : {}
  const manualOnly = Object.fromEntries(Object.entries(previous).filter(([f]) => orphans.includes(f)))
  writeFileSync(BASELINE, JSON.stringify({
    note: '寫了閘就要有人跑它。orphans 記的是「目前沒有任何執行面會呼叫」的閘/測試腳本;nightlyOnly 記的是名字像閘(不含 test- 開頭)或住 scripts/gates/、只在夜間 harness / 只有 schedule 的 workflow 跑得到、PR 上沒有任何東西會因為它變紅的腳本(PR 會跑的腳本只在 assert / 資料 / 訊息裡提到它不算 PR 跑它,只認 spawn / exec / import 等執行形狀);elsewhereOnly 記的是只在技能文件 / 註解 / 腳本裡提到但不跑 / 發布或手動 workflow 被提到的。三份清單的數字都只准往下 —— 新增任一類都會讓 gate-reachability-invariant.mjs 變紅。清掉之後(接進 PR 執行面或退役)跑 --update-baseline 重記。manualOnly:刻意只手動跑的那幾支孤兒,每支都要寫得出原因(同一件事的 CI 閘是哪一支、為什麼只能人看);沒寫的算待接線或退役。',
    generatedBy: 'scripts/gates/static/gate-reachability-invariant.mjs --update-baseline',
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
    // BL-279 第 6 點:寫死、寫不出出處的門檻(只准縮;補出處 = 在常數旁寫 @value-source: <檔> 「<該句逐字>」)。
    // 每筆「檔:常數=值」(scripts/lib 的檔前綴 lib/);值改了就不是這一筆 → 紅(BL-279 剩餘 (6))
    unsourcedThresholdsCount: unsourcedThresholds.length,
    unsourcedThresholds,
    // 反方向:既有規則檔還沒逐段判完的 → 還沒著落的段數(只准變少;新檔不准進來 —— 新檔一出現就照常判)
    ruleCoveragePendingCount: ruleCoveragePending.filter((file) => ruleCoveragePendingListed.has(file)).length,
    ruleCoveragePending: Object.fromEntries(ruleCoveragePending.filter((file) => ruleCoveragePendingListed.has(file)).map((file) => [file, pendingUnits[file] ?? 0])),
    // N3:標了 @value-role(不是判準)的常數「檔:常數=類別」—— 跟著原始碼重記,PR diff 看得到新增的標記;數量印在防線健康
    valueRolesCount: valueRoles.length,
    valueRoles,
  }, null, 2) + '\n')
  console.log(`baseline 已更新:${orphans.length} 支孤兒(其中 ${Object.keys(manualOnly).length} 支刻意只手動跑)、${nightlyOnly.length} 支只在夜間可達、${elsewhereOnly.length} 支只在其他非 PR 面被提到、${defenseJudgement.deviations.length} 列觸發暫時偏離、${hooksWithoutCiCopy.length} 支會擋的 hook 還沒有 CI 那一份、${unsourcedThresholds.length} 個寫死的門檻沒有出處、${implementsMissing.length} 道防線 / 會擋的 hook 與 ${gatesWithoutImplements.length} 支閘沒有規則出處 → ${BASELINE.replace(ROOT + '/', '')}`)
  if (thresholdErrors.length) console.log(`⚠️  門檻出處另有 ${thresholdErrors.length} 筆對不上(baseline 不收這類,照樣會紅)`)
  if (traceErrors.length) console.log(`⚠️  規則出處另有 ${traceErrors.length} 筆引文對不上(baseline 不收這類,照樣會紅)`)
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
console.log(`名字像閘/測試、或住 scripts/gates/ 的 ${gateLike.length} 支,分四類:`)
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
console.log(`凍結名單(只准縮的名單 / baseline / 豁免清單;G5):從 repo 算出 ${frozenUnits.length} 份(檔名、只准縮那行下的常數、點路徑的兄弟欄位)、寫了「只准縮 / 棘輪」的檔 ${frozenPhraseFiles.length} 支(交代在 frozenListSources ${Object.keys(frozenSources).length} 支),shrink-only ${frozenJudgement.shrinkOnly.length} 份要有理由與讀者;宣告錯誤 ${frozenJudgement.errors.length} 筆(宣告 = failure-class-registry.json frozenListDue)`)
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
for (const id of thresholdDiff.added) console.log(`  ✗ 新增沒有出處的門檻:${id} —— 在同一行或上 3 行寫 @value-source: <檔> 「<寫著這個值的那一句,逐字>」,或改成讀 spec / token`)
// N3:@value-role 標記清單跟著原始碼重記(新增 / 拿掉都要 --update-baseline,讓標記的增減出現在 PR diff;防線健康印的數量 = 這一份)
const recordedRoles = new Set(baseline.valueRoles ?? [])
const valueRoleDiff = { added: valueRoles.filter((entry) => !recordedRoles.has(entry)), removed: [...recordedRoles].filter((entry) => !valueRoles.includes(entry)) }
console.log(`門檻標了不是判準(@value-role):${valueRoles.length} 個(${VALUE_ROLE_KINDS.map((kind) => `${kind} ${valueRoles.filter((entry) => entry.endsWith(`=${kind}`)).length}`).join(' / ')};baseline ${baseline.valueRolesCount ?? 0})`)
for (const entry of valueRoleDiff.added) console.log(`  ✗ 新增 @value-role 標記:${entry} —— 確認它真的不是通過與否的判準,再 --update-baseline,讓標記出現在 PR diff 裡`)
for (const entry of valueRoleDiff.removed) console.log(`  ✗ baseline 記的 @value-role 標記已不在原始碼:${entry} —— 跑 --update-baseline`)
if (thresholdDiff.fixed.length) console.log(`↓ 已補出處(或已移除)的門檻 ${thresholdDiff.fixed.length} 個:${thresholdDiff.fixed.slice(0, 8).join(', ')}${thresholdDiff.fixed.length > 8 ? ' …' : ''}\n   → 跑 --update-baseline`)
// 規則出處(@implements)
console.log(`規則出處(@implements;rule-placement.md「觸發層級」落地「規則出處」):宣告 ${tracePrograms.reduce((n, p) => n + p.decls.length, 0)} 處、${traceJudgement.byRef.size} 段規則;引文對不上 ${traceErrors.length} 筆;` +
  `防線(清單每一列、登記的 hook)沒有宣告 ${implementsMissing.length} 道;閘沒有宣告 ${gatesWithoutImplements.length} 支;PR 比對:${traceDiff.status}`)
console.log(`  名字像閘或住 scripts/gates/、但程式裡沒有任何地方說得出「不對」的工具 ${toolsNotChecks.length} 支(不必宣告;lib saysWrong 看程式碼認):${toolsNotChecks.map(pathOf).join('、')}`)
for (const error of traceErrors) console.log(`  ✗ ${error}`)
for (const error of textOnlyErrors) console.log(`  ✗ ${error}`)
console.log(`  反方向:規則檔 ${ruleFiles.length} 份、${coverage.units.length} 段(標題自己的文字 + 每一列 M-rule);有實作或列「只有文字」${coverage.units.length - uncoveredAll.length} 段;還沒逐段判(在下一行名單內,沒有實作宣告)${uncoveredAll.length - coverage.uncovered.length} 段;textOnlyRules ${textOnlyRules.length} 筆`)
// ↑ 2026-12-07(0.1.0-beta.161):原本印 units − coverage.uncovered,而 coverage.uncovered 已濾掉名單內未判的檔(:1154),
//   於是 2262 段沒判過的也被印成「有實作」(M37:沒判 ≠ 有覆蓋)。改成兩個數分開印;判紅綠的邏輯沒變。
if (ruleCoverageNowClean.length) console.log(`↓ 反方向已判完、可移出 ruleCoveragePending 的規則檔 ${ruleCoverageNowClean.length} 份:${ruleCoverageNowClean.slice(0, 6).join(', ')}${ruleCoverageNowClean.length > 6 ? ' …' : ''} → 跑 --update-baseline`)
console.log(`  反方向名單:既有規則檔還沒逐段判完 ${[...ruleCoveragePendingListed].filter((f) => !f.includes('/Synthetic/')).length} 份、${Object.values(pendingUnits).reduce((a, b) => a + b, 0)} 段;名單外的檔(含新增)照常判`)
console.log(`  改到就要判:PR 改到的規則單位 ${traceDiff.changedUnits} 個(加、改、刪一句才算;搬位置不算);還沒判 / 還有實作沒跟上 ${traceDiff.changedRuleErrors.length} 筆${traceDiff.status === 'skipped' ? '(這次沒有和合併基底比)' : ''}`)
for (const error of traceDiff.changedRuleErrors) console.log(`  ✗ ${error}`)
if (traceDiff.vanished.length) console.log(`  整段拿掉或改寫到別處、原本有人實作的段 ${traceDiff.vanished.length} 個(上層沒有人宣告,掛不上去判;只列出來,不擋):`)
for (const { ref, lost, programs } of traceDiff.vanished) console.log(`  · ${ref}(${lost} 句哪裡都找不到;實作:${programs.join('、')})`)
const pendingUnitErrors = SELFTEST ? [] : [...ruleCoveragePendingListed].sort().flatMap((file) => {
  const recorded = baseline.ruleCoveragePending[file]
  const now = pendingUnits[file] ?? 0
  if (now > recorded) return [`${file}:還沒著落的段 ${recorded} → ${now}(變多;名單上的檔只准變少 —— 拿掉了誰的宣告或 textOnlyRules?補回,或判完那幾段)`]
  if (now < recorded) return [`${file}:還沒著落的段 ${recorded} → ${now}(變少)—— 跑 --update-baseline 記下來`]
  return []
})
const skillRuleFiles = new Set(ruleFiles.map((entry) => entry.file).filter((file) => /\/skills\/[^/]+\/SKILL\.md$/.test(file)))
const skillUnits = unitsJudged.units.filter((unit) => skillRuleFiles.has(unit.file))
const skillsDeclaring = Object.keys(skillTexts).filter((name) => parseImplements(skillTexts[name], 'md').decls.length).length
console.log(`  存量讀數:有實作宣告的段 ${unguarded.units} 段 ${unguarded.sentences} 句:引文守住 ${unguarded.guarded}、列只有文字 ${unguarded.textOnly}、沒人判過 ${unguarded.unjudged} 句、分在 ${unguarded.unjudgedUnits} 段;` +
  `技能 ${Object.keys(skillTexts).length} 支:宣告實作規則的 ${skillsDeclaring} 支、SKILL.md ${skillUnits.length} 段有著落 ${skillUnits.filter((u) => u.by).length} 段(${skillUnits.length ? Math.round(skillUnits.filter((u) => u.by).length / skillUnits.length * 100) : 0}%)`)
for (const error of pendingUnitErrors) console.log(`  ✗ ${error}`)
for (const ref of coverage.uncovered) console.log(`  ✗ 規則段落沒有任何實作、也沒列「只有文字、沒有機械面」:${ref} —— 寫實作並宣告 @implements,或在 failure-class-registry.json textOnlyRules 加 { ref, sha, reason }`)
console.log(`  接手不取代(@takes-over;meta-patterns M7 子規則):接手者 ${takers.length} 支、被接手的段 ${takeOver.targets.length} 段(${takeOver.targets.map((t) => t.ref.split('/').pop()).join('、') || '無'});沒有機器擋也沒列 AI 仍要做 ${takeOver.errors.length} 處;絆線(規則明寫由腳本產生、腳本沒宣告接手)${takeOverTripwires.length} 處`)
for (const error of [...takeOver.errors, ...takeOverTripwires]) console.log(`  ✗ ${error}`)
for (const id of SELFTEST ? [] : implementsMissing) console.log(`  ✗ 沒有規則出處的防線:${id} —— 在它的宣告處寫 @implements <canonical 檔>#<段> 「逐字引文」(寫不出規則依據 = 照 T6 退場或併入既有)`)
for (const f of gatesWithoutImplements) console.log(`  ✗ 沒有規則出處的閘:${pathOf(f)} —— 檔頭寫 @implements <canonical 檔>#<段> 「逐字引文」`)
const traceRed = traceErrors.length + traceDiff.changedRuleErrors.length + pendingUnitErrors.length + textOnlyErrors.length + coverage.uncovered.length + takeOver.errors.length + takeOverTripwires.length + implementsMissing.length + gatesWithoutImplements.length
const defenseRed = traceRed + defenseErrors.length + deviationDiff.added.length + hookCopyDiff.added.length + deviationDiff.fixed.length + hookCopyDiff.fixed.length +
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
    [SYNTHETIC_PLACED]: 'nightly', [SYNTHETIC_HARNESS_ONLY]: 'nightly', [SYNTHETIC_SCHEDULED_ONLY]: 'nightly', [SYNTHETIC_ASSERT_ONLY]: 'nightly',
    [SYNTHETIC_RUNNER_TEXT]: 'nightly', [SYNTHETIC_PAIR_TEST]: 'nightly', [SYNTHETIC_PAIR_GATE]: 'nightly',
    [SYNTHETIC_DISPATCH_ONLY]: 'elsewhere', [SYNTHETIC_HOOK_COMMENT]: 'elsewhere',
  }
  if (Object.keys(expected).length !== SYNTHETICS.length) instrumentFail(`selftest 期望表 ${Object.keys(expected).length} 格、合成腳本 ${SYNTHETICS.length} 支,對不上`)
  const addedBy = { orphan: orphanDiff.added, nightly: nightlyDiff.added, elsewhere: elsewhereDiff.added, pr: [] }
  let ok = true
  for (const [f, want] of Object.entries(expected)) {
    const got = classOf(f)
    const mustBeAdded = want !== 'pr' && (want === 'orphan' || looksLikeCheck(f))
    const flagged = addedBy[want].includes(f) === mustBeAdded // 不是檢查的(工具、測試)不得進清單
    const pass = got === want && flagged
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest ${f}:應為 ${want}、實得 ${got}${want === 'pr' ? '' : `,${addedBy[want].includes(f) ? '有' : '沒有'}讓判定變紅(應${mustBeAdded ? '有' : '沒有'})`}`)
  }
  // 觸發模型的對照組(期望值寫死;兩面:該紅的要指名該處,該綠的不得出現在錯誤裡)
  const defenseExpected = [
    ['workflow:synthetic-nightly.yml', '算出來只能是 scheduled', true],
    ['workflow:synthetic-selftest.yml', '實際有、清單沒有', true],
    ['workflow:synthetic-ghost.yml', '清單有、實際沒有', true],
    ['workflow:synthetic-dispatch.yml', '', false],
    ['workflow:synthetic-note.yml', '', false],
    ['workflow:synthetic-note-required.yml', '(1) 在必過清單上', true],
    ['workflow:synthetic-note-write.yml', '(2) 權限不是只讀', true],
    ['workflow:synthetic-note-followed.yml', '(3) 結論有人在讀', true],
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
    [`${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_NOLINE_STALE`, thresholdErrors, '那一句不在 synthetic/value-source-spec.md 裡了'],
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
  const nolineId = `${SYNTHETIC_EXEC_PAIR_GATE}:SYNTHETIC_NOLINE_OK`
  const nolinePass = !thresholdErrors.some((entry) => entry.startsWith(`${nolineId}:`)) && !unsourcedThresholds.some((entry) => entry.startsWith(`${nolineId}=`)) && !thresholdErrors.some((entry) => entry.includes('SYNTHETIC_NOLINE_STALE') && entry.includes('行現在是'))
  if (!nolinePass) ok = false
  console.log(`  ${nolinePass ? '✓' : '✗'} selftest 門檻出處 ${nolineId}:不帶行號、句子在 → 綠;句子不在 → 紅(上面那格)且訊息不報行號`)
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
    ...['test:synthetic-pkg-only', 'test:synthetic-via', 'test:synthetic-comment-only', 'check:synthetic-other-flag'].map((name) => [`npm script ${name}:`, '沒有任何 workflow 跑到它']),
    [`nightlyTests:scripts/${firstNightly}`, '清單沒有'],
    ['nightlyTests.groups.harness:scripts/test-synthetic-ghost-nightly.mjs', '已不是只在夜間跑'],
    [`hook 共用檔 ${HOOKS_REL}lib/_synthetic_orphan_shared.sh`, '沒有任何已註冊的 hook'],
    ['scripts/test-synthetic-elsewhere-only.mjs', '只在其他非 PR 面被提到'],
    ['凍結名單 scripts/synthetic-frozen-baseline.json#undeclared', '實際有、宣告沒有'],
    ['凍結名單 scripts/synthetic-frozen-baseline.json#ghost', '宣告有、實際沒有'],
    ['凍結名單 scripts/synthetic-frozen-baseline.json#noWhy', '要寫還清不掉的理由'],
    ['凍結名單 scripts/synthetic-frozen-baseline.json#deafReader', '沒有讀它'],
    ['凍結名單 scripts/synthetic-frozen-baseline.json#far', '超過 90 天'],
    ['凍結名單 scripts/synthetic-shrink-const.mjs', '沒有交代它的名單'],
    ['凍結名單 scripts/synthetic-shrink-declared.mjs#COUNT', '量不到長度'],
    ['凍結名單 scripts/synthetic-shrink-gone.mjs', '已經沒寫'],
    ['凍結名單 scripts/synthetic-shrink-declared.mjs#SECOND_DEBT', '實際有、宣告沒有'],
  ]
  for (const [prefix, phrase] of infraExpected) {
    const pass = Boolean(firstNightly) && infraErrors.some((error) => error.startsWith(prefix) && error.includes(phrase))
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 所有 infra ${prefix}:應紅(${phrase})`)
  }
  const npmExtra = infraErrors.filter((error) => error.startsWith('npm script ')).length - 4
  if (npmExtra !== 0) ok = false
  console.log(`  ${npmExtra === 0 ? '✓' : '✗'} selftest 所有 infra npm script:真的每一支、PR workflow 直接跑同一條的、子指令都有人跑的別名都綠(應綠)${npmExtra === 0 ? '' : `,實得多 ${npmExtra} 筆`}`)
  const recordRed = infraErrors.filter((error) => error.startsWith('凍結名單 scripts/synthetic-frozen-baseline.json#record') || error.startsWith('凍結名單 scripts/synthetic-frozen-baseline.json#undated'))
  const realFrozenRed = infraErrors.filter((error) => error.startsWith('凍結名單') && !error.includes('synthetic-frozen-baseline.json') && !error.includes('synthetic-shrink-'))
  const declaredConstRed = infraErrors.filter((error) => error.startsWith('凍結名單 scripts/synthetic-shrink-declared.mjs#PENDING') || error.startsWith('凍結名單 scripts/synthetic-shrink-declared.mjs:'))
  const pendingLength = locateList('scripts/synthetic-shrink-declared.mjs#PENDING', frozenSynthetic.get('scripts/synthetic-shrink-declared.mjs')).length
  if (pendingLength !== 2) declaredConstRed.push(`長度實得 ${pendingLength},應為 2`)
  if (recordRed.length || realFrozenRed.length || declaredConstRed.length) ok = false
  console.log(`  ${declaredConstRed.length ? '✗' : '✓'} selftest 凍結名單:程式碼常數的名單有宣告、量得到長度(2 筆)→ 綠(應綠)${declaredConstRed.length ? `,實得 ${declaredConstRed.join(' | ')}` : ''}`)
  // 通用讀者「真的讀」:真的 defense-health.mjs → 讀;把接進防線健康的那一行拿掉(只剩函式定義)→ 不讀
  const genericText = stripCommentOnlyLines(readFileSync(join(ROOT, GENERIC_READER), 'utf8'))
  const callStripped = genericText.replace(/\bfrozenListDue\s*=\s*frozenListDueFindings\s*\(/g, 'frozenListDue = (')
  const readerPass = readerCallsFrozenListDue(genericText) && !readerCallsFrozenListDue(callStripped) && /function\s+frozenListDueFindings\s*\(/.test(callStripped)
  if (!readerPass) ok = false
  console.log(`  ${readerPass ? '✓' : '✗'} selftest 凍結名單讀者:${GENERIC_READER} 真的把 frozenListDueFindings 接進防線健康 → 讀;拿掉那一行、只剩函式定義 → 不讀`)
  console.log(`  ${recordRed.length || realFrozenRed.length ? '✗' : '✓'} selftest 凍結名單:有理由的 record、沒寫到期日的只准縮名單與真的每一份宣告都綠(應綠)${recordRed.length || realFrozenRed.length ? `,實得 ${[...recordRed, ...realFrozenRed].join(' | ')}` : ''}`)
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
  // 規則出處(@implements)對照組:引文逐字 / 防線名單 / 改規則列出全部實作 / PR 裡只改引文
  const traceHits = (program) => traceErrors.filter((error) => error.startsWith(`${program}:`))
  const traceExpected = [
    ['scripts/synthetic-trace-ok.mjs', '', false],
    ['scripts/synthetic-trace-ok-2.mjs', '', false],
    ['scripts/synthetic-trace-real.mjs', '', false],
    ['scripts/synthetic-trace-typo.mjs', '不在', true],
    ['scripts/synthetic-trace-typo.mjs', 'synthetic-trace-ok.mjs、scripts/synthetic-trace-ok-2.mjs', true],
    ['scripts/synthetic-trace-noncanon.mjs', '不是 canonical 檔', true],
    ['scripts/synthetic-trace-noanchor.mjs', '找不到段落', true],
    ['scripts/synthetic-trace-wrongsection.mjs', '不在', true],
    ['scripts/synthetic-trace-value-ok.mjs', '', false],
    ['scripts/synthetic-trace-value-drift.mjs', '程式的值 ≠ 規則的值', true],
    ['scripts/synthetic-trace-value-in-name.mjs', '程式的值 ≠ 規則的值', true],
  ]
  for (const [program, phrase, mustRed] of traceExpected) {
    const hits = traceHits(program)
    const pass = mustRed ? hits.some((error) => error.includes(phrase)) : hits.length === 0
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 規則出處 ${program}:${mustRed ? `應紅且指名「${phrase}」` : '應綠'}${pass ? '' : `,實得 ${hits.join(' | ') || '沒有錯誤'}`}`)
  }
  const stringOnly = tracePrograms.find((p) => p.program === 'scripts/synthetic-trace-string-only.mjs')
  const stringPass = stringOnly && stringOnly.decls.length === 0
  if (!stringPass) ok = false
  console.log(`  ${stringPass ? '✓' : '✗'} selftest 規則出處:程式字串裡的範例不算宣告`)
  const listTrace = [
    [SYNTHETIC, gatesWithoutImplements, true, '名字像閘、會判對錯、沒有宣告 → 紅'],
    [SYNTHETIC_PKG_ONLY, gatesWithoutImplements, false, '名字像閘、但說不出「不對」的工具 → 不必宣告'],
    [SYNTHETIC_PKG_ONLY, toolsNotChecks, true, '那支工具印在工具那一行'],
    [SYNTHETIC_VIA_NPM, gatesWithoutImplements, false, '名字像閘、有宣告 → 不在名單'],
    ['check:deep-audit/synthetic-args-differ', implementsMissing, true, '清單列沒有宣告 → 在名單'],
    ['check:deep-audit/synthetic-args-alias', implementsMissing, false, '清單列自帶宣告 → 不在名單'],
    ['hook:synthetic-decision-hook.sh', implementsMissing, true, '會擋的 hook 沒有宣告 → 在名單'],
    ['hook:synthetic-traced-hook.sh', implementsMissing, false, '會擋的 hook 有宣告 → 不在名單'],
  ]
  // 說得出「不對」的寫法兩面都驗:換個寫法叫不出 process.exit 字樣,也不得變成工具
  for (const [source, isCheck] of [
    ...['process.exit(1)', 'process.exit(main())', "process['exit'](1)", 'process?.exit(1)', 'process.exit?.(1)', 'const { exit } = process; exit(1)', "import { exit } from 'node:process'", 'const bye = process.exit; bye(1)',
      'process.exitCode = bad', 'process.exitCode ||= 1', "process['exitCode'] = 1", 'Object.assign(process, { exitCode: 1 })', 'await Promise.reject(new Error(1))', "fail('x')", 'assertTree(1)', "import './lib/real-check.mjs'",
      "execFileSync('node', ['x'], { stdio: 'inherit' })"].map((line) => [`console.log(1)\n${line}\n`, true]),
    ["import { main } from './lib/real-check.mjs'\nawait main()\n", true],
    ['console.log(1)\nprocess.exit(0)\n', false], ['// throw、process.exit(1) 只在註解裡\nwriteFileSync(a, b)\nprocess.exitCode = 0\n', false],
  ]) {
    const pass = saysWrong(source) === isCheck
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 說得出「不對」:${JSON.stringify(source)} → ${isCheck ? '檢查' : '工具'}`)
  }
  // 檢查點名了一段卻沒宣告 → --judge 不准記成只有文字;宣告了、只寫檔名、只寫別段 → 不報
  const namedRef = 'packages/x/demo.spec.md#外殼 > 判斷標準(2026-12-01 起)'
  const namedPrograms = { bare: '// 規格:demo.spec.md「判斷標準」第 2 條', declared: `// @implements ${namedRef} 「一句」\n// demo.spec.md「判斷標準」`, fileOnly: '// 見 demo.spec.md', other: '// demo.spec.md「外觀」' }
  const named = namedWithoutDeclaring(namedRef, Object.entries(namedPrograms).map(([name, text]) => ({ program: `scripts/${name}.mjs`, text }))).map((hit) => `${hit.program}:${hit.line}`)
  if (named.join() !== 'scripts/bare.mjs:1') ok = false
  const short = namedWithoutDeclaring('packages/x/demo.spec.md#尺寸', [{ program: 'scripts/hit.mjs', text: '// demo.spec.md「尺寸」' }, { program: 'scripts/longer.mjs', text: '// demo.spec.md「尺寸表」' }]).map((hit) => hit.program).join()
  if (short !== 'scripts/hit.mjs') ok = false
  console.log(`  ${short === 'scripts/hit.mjs' ? '✓' : '✗'} selftest 兩個字的段名:整個段名一樣才算點名`)
  console.log(`  ${named.join() === 'scripts/bare.mjs:1' ? '✓' : '✗'} selftest 點名了一段卻沒宣告:只報沒宣告的那一支${named.join() === 'scripts/bare.mjs:1' ? '' : `,實得 ${named.join('、')}`}`)
  for (const [id, list, mustIn, what] of listTrace) {
    const pass = list.includes(id) === mustIn
    if (!pass) ok = false
    console.log(`  ${pass ? '✓' : '✗'} selftest 規則出處名單 ${id}:${what}`)
  }
  // 引文那一句改了 → 引它的 a / b 都紅、訊息列出全部;第二條的不受影響(同段別句改了由 (k) 判,在下面)
  const ruleDecls = [
    { program: 'a.mjs', decls: parseImplements(traceDecl('第一條', '確定性檢查一律進 PR 必過,不得只住在技能裡'), 'js').decls },
    { program: 'b.mjs', decls: parseImplements(traceDecl('第一條', 'PR 必過,不得只住在技能裡'), 'js').decls },
    { program: 'c.mjs', decls: parseImplements(traceDecl('第二條', '引文對不上目前的規則就紅'), 'js').decls },
  ]
  const quoteEdited = TRACE_RULES_TEXT.replace('確定性檢查一律進 PR 必過,不得只住在技能裡。', '確定性檢查一律進 PR 必過;技能只讀 CI 的結果。')
  const quoteErrors = verifyDeclarations(ruleDecls, (path) => (path === TRACE_RULES ? quoteEdited : null)).errors
  const quotePass = ['a.mjs', 'b.mjs'].every((name) => quoteErrors.some((e) => e.message.includes(name))) && !quoteErrors.some((e) => e.ref.endsWith('#第二條'))
  if (!quotePass) ok = false
  console.log(`  ${quotePass ? '✓' : '✗'} selftest 規則出處:第一條改了引文那一句 → 引它的 a / b 都紅;第二條不受影響${quotePass ? '' : `,實得 ${quoteErrors.map((e) => e.message).join(' | ')}`}`)
  // lists 包新種類兩面:沒宣告的 consumer 列 → 進名單(紅);有宣告的 → 不進;registered 的 hook: 列只由 hook 迴圈判、名單裡不重複;
  // declarationHome 把 hook / husky / check:gate 指到檔
  const homeOf = (id) => declarationHome(id, {})
  const listsPass = implementsMissing.includes('consumer:synthetic-no-implements') && !implementsMissing.includes('consumer:synthetic-with-implements') &&
    implementsMissing.filter((id) => id === 'hook:synthetic-traced-hook.sh').length === 0 &&
    homeOf('hook:check_x.sh').path === 'packages/design-system/ds-canonical/hooks/check_x.sh' && homeOf('husky:pre-commit').path === '.husky/pre-commit' &&
    homeOf('check:gate/header-tabs-slot-invariants').path === 'scripts/gates/browser/header-tabs-slot-invariants.mjs' && homeOf('protection:x').kind === 'row'
  if (!listsPass) ok = false
  console.log(`  ${listsPass ? '✓' : '✗'} selftest 規則出處(清單新種類):consumer 列沒宣告 → 進名單;有宣告 → 不進;hook: 列不重複推;hook / husky / check:gate 指到檔`)
  // G1 (d) 的對照組(真檔):rule-placement.md「連續 2 次排程沒綠」改成 3 → defense-health.mjs 的 value 宣告必紅;不改 → 綠
  const healthPath = 'scripts/lib/defense-health.mjs'
  const healthText = read(join(ROOT, healthPath))
  const healthDecls = parseImplements(healthText, 'js').decls
  const RP = 'packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md'
  const asIs = verifyDeclarations([{ program: healthPath, text: healthText, decls: healthDecls }], readCanonical).errors
  const bumped = verifyDeclarations([{ program: healthPath, text: healthText, decls: healthDecls }], (path) => (path === RP ? readCanonical(RP).replace('連續 2 次排程沒綠', '連續 3 次排程沒綠') : readCanonical(path))).errors
  const valuePass = healthDecls.some((d) => d.value) && asIs.length === 0 && bumped.some((e) => e.message.includes(healthPath))
  if (!valuePass) ok = false
  console.log(`  ${valuePass ? '✓' : '✗'} selftest 規則的值(真檔):rule-placement「連續 2 次」照舊 → 綠;改成 3 → ${healthPath} 紅${valuePass ? '' : `,實得 照舊 ${asIs.length} 筆 / 改 3 後 ${bumped.length} 筆`}`)
  // 反方向:第三條沒人實作也沒列只有文字 → 紅;第一條(有實作)/ 第二條(textOnly)不紅;第四條 textOnly 的 sha 舊了 → 紅
  const coveragePass = coverage.uncovered.includes(`${TRACE_RULES}#第三條`) && coverage.uncovered.includes(`${TRACE_RULES}#第五條之一`) && !coverage.uncovered.some((ref) => /#第[一二四五]條$/.test(ref) && ref.startsWith(TRACE_RULES)) &&
    textOnlyErrors.some((e) => e.includes('#第四條') && e.includes('改過了')) && textOnlyErrors.some((e) => e.includes('#第二條') && e.includes('不是「只有文字」')) &&
    !textOnlyErrors.some((e) => e.includes('#第五條')) && !textOnlyErrors.some((e) => e.includes('#第一條')) && textOnlyErrors.some((e) => e.includes('#第三條') && e.includes('沒有任何宣告'))
  if (!coveragePass) ok = false
  console.log(`  ${coveragePass ? '✓' : '✗'} selftest 反方向:沒實作也沒列只有文字的段 → 紅;有實作 / 照實列了的不紅;只有文字的段改過 → 紅;有實作卻列只有文字 → 紅;上層列了只有文字、底下新增一段 → 紅`)
  // 「檔名:行號」只換行號 = 同一段規則(行號由 owner-claims-invariant C6 守);換檔名、換沒有檔名的數字 = 規則改了
  const cited = hashSection('主人是 `button/button.tsx:87`,寬度 480。')
  const citePass = cited === hashSection('主人是 `button/button.tsx:85-90,102`,寬度 480。') && cited !== hashSection('主人是 `button/link.tsx:87`,寬度 480。') && cited !== hashSection('主人是 `button/button.tsx:87`,寬度 640。')
  if (!citePass) ok = false
  console.log(`  ${citePass ? '✓' : '✗'} selftest 行號引用:只換行號 → 同一段;換檔名 / 換別的數字 → 規則改了`)
  // 接手不取代(M7 子規則,BL-328):合成產生器接手 TAKE_RULES 三段;TAKE_RULES 也在 ruleCoveragePending 名單上(被接手的段不吃豁免)
  const takeErrs = takeOver.errors.filter((e) => e.includes(TAKE_RULES))
  const takeRedPass = takeErrs.some((e) => e.includes('#產出的寫法') && e.includes('「產出要附前後圖」')) &&
    !takeErrs.some((e) => e.includes('「產出要放在新頁」') || e.includes('「產出要用白話寫」')) &&
    takeErrs.some((e) => e.includes('#兩個要求一句') && e.includes('「每一項帶脈絡」')) && !takeErrs.some((e) => e.includes('「禁止只丟代號')) &&
    !takeErrs.some((e) => e.includes('#技能明寫')) && ruleCoveragePendingListed.has(TAKE_RULES) &&
    textOnlyErrors.some((e) => e.includes(`${TAKE_RULES}#兩個要求一句`) && e.includes('quote')) && !textOnlyErrors.some((e) => e.includes(`${TAKE_RULES}#產出的寫法`))
  // 補上 → 綠:第三句列 AI 仍要做、前半句補 @implements 引文;quote 不在段裡的那筆拿掉
  const fixedTake = takeOverCoverage(
    takers.filter((t) => t.program === TAKE_GENERATOR),
    [...tracePrograms, { program: 'scripts/synthetic-takeover-fix.mjs', decls: [{ file: TAKE_RULES, anchor: '兩個要求一句', quote: '每一項帶脈絡' }] }],
    [...textOnlyRules.filter((e) => !String(e?.ref ?? '').startsWith(`${TAKE_RULES}#兩個要求一句`)), { ref: `${TAKE_RULES}#產出的寫法`, quote: '產出要附前後圖。' }],
    readCanonical,
  )
  const takeGreenPass = fixedTake.errors.length === 0 && fixedTake.targets.length === 3
  const tripRedPass = takeOverTripwires.some((e) => e.includes('synthetic-takeover-undeclared.mjs') && e.includes(TAKE_RULES)) && !takeOverTripwires.some((e) => e.includes('synthetic-takeover-generator.mjs'))
  const tripFixed = generatorTripwires([{ file: TAKE_RULES }], readCanonical, new Map([...takers.map(({ program, takes }) => [program, takes]), ['scripts/synthetic-takeover-undeclared.mjs', [{ file: TAKE_RULES, anchor: '另一支產生器' }]]]))
  const tripGreenPass = tripFixed.length === 0
  // 絆線範圍:references 的筆記(非 *-rules.md)→ 紅且叫腳本宣告;記憶檔 → 紅且指明先搬進 canonical;兩份都不在規則檔清單(證明是 tripwireFiles 帶進來的)
  const tripWidePass = takeOverTripwires.some((e) => e.includes(`${TRIP_NOTES}:5`) && e.includes('沒有 @takes-over')) &&
    takeOverTripwires.some((e) => e.includes(`${TRIP_MEMORY}:3`) && e.includes('不是 canonical') && e.includes('先搬進 canonical')) &&
    !ruleFiles.some((entry) => entry.file === TRIP_NOTES || entry.file === TRIP_MEMORY)
  // 段落標記圈的段(`<!-- 名:start -->` / `<!-- 名:end -->`;BL-328 props-naming.md#release-notes):標記行本身不算要求,圈住的句照判、圈外的不判
  const MARK_RULES = 'packages/design-system/ds-canonical/rules/synthetic-takeover-marker.md'
  const markText = '# 合成標記段\n\n## 一大段\n\n不在圈裡的一句。\n<!-- 圈住:start -->\n圈住的第一句。圈住的第二句。\n<!-- 圈住:end -->\n'
  const markRead = (path) => (path === MARK_RULES ? markText : readCanonical(path))
  const markTakers = [{ program: 'scripts/synthetic-takeover-marker.mjs', takes: [{ file: MARK_RULES, anchor: '圈住', ref: `${MARK_RULES}#圈住`, line: 1 }] }]
  const markWith = (quote) => takeOverCoverage(markTakers, [{ program: 'scripts/synthetic-takeover-marker.mjs', decls: [{ file: MARK_RULES, anchor: '圈住', quote }] }], [], markRead).errors
  const markHalf = markWith('圈住的第一句。')
  const markFull = markWith('圈住的第一句。圈住的第二句。')
  const markPass = markFull.length === 0 && markHalf.length === 1 && markHalf[0].includes('圈住的第二句') && !markHalf.some((e) => e.includes('start') || e.includes('不在圈裡'))
  // 只接手一段裡的幾句(段後面接「原文」):圈住的句照判、沒圈的不判;只抄半句 → 紅
  const scopeRead = (path) => (path === MARK_RULES ? '# 合成\n\n## 一大段\n\n別人的第一句。1 要附圖,2 要附出處。別人的第三句。\n' : readCanonical(path))
  const scopeWith = (scope, quote) => takeOverCoverage([{ program: 'scripts/s.mjs', takes: parseTakesOver(`// @takes-over ${MARK_RULES}#一大段 「${scope}」`) }], [{ program: 'scripts/s.mjs', decls: [{ file: MARK_RULES, anchor: '一大段', quote }] }], [], scopeRead).errors
  const scopeFull = scopeWith('1 要附圖,2 要附出處。', '1 要附圖,2 要附出處')
  const scopeHalf = scopeWith('1 要附圖,2 要附出處。', '1 要附圖')
  const scopeCut = scopeWith('1 要附圖', '1 要附圖')
  const scopePass = scopeFull.length === 0 && scopeHalf.length === 1 && scopeHalf[0].includes('2 要附出處') && scopeCut.length === 1 && scopeCut[0].includes('半句')
  console.log(`  ${scopePass ? '✓' : '✗'} selftest 接手不取代(只圈幾句):圈住的句全引到 → 綠;漏引後半 → 紅且指名;圈的時候只抄半句 → 紅`)
  const takePass = takeRedPass && takeGreenPass && tripRedPass && tripGreenPass && markPass && tripWidePass && scopePass
  if (!takePass) ok = false
  console.log(`  ${tripWidePass ? '✓' : '✗'} selftest 接手不取代(絆線範圍):references 底下不叫 *-rules.md 的筆記寫「由 scripts/x 產生」→ 紅、要腳本宣告;記憶檔寫 → 紅、指明先搬進 canonical${tripWidePass ? '' : `(不對:${takeOverTripwires.filter((e) => e.includes('synthetic-tripwire') || e.includes('synthetic_tripwire')).join(' | ') || '兩份都沒被掃到'})`}`)
  console.log(`  ${markPass ? '✓' : '✗'} selftest 接手不取代(段落標記):圈住的兩句都引到 → 綠${markFull.length === 0 ? '' : `(不對:${markFull.join(' | ')})`};只引第一句 → 只指名第二句,標記行與圈外那句不算${markHalf.length === 1 && !markHalf.some((e) => e.includes('start') || e.includes('不在圈裡')) ? '' : `(不對:${markHalf.join(' | ')})`}`)
  console.log(`  ${takePass ? '✓' : '✗'} selftest 接手不取代:三句(引文 / AI 仍要做 / 兩者皆無)→ 紅且指名第三句${takeRedPass ? '' : '(紅面不對)'};補上 → 綠${takeGreenPass ? '' : `(綠面不對:${fixedTake.errors.join(' | ')})`};一句兩個要求只引後半 → 紅且指名前半;段在 ruleCoveragePending 名單上照樣判;quote 不在段裡 → 紅;絆線:沒宣告 → 紅${tripRedPass ? '' : '(不對)'}、宣告了 → 綠${tripGreenPass ? '' : `(不對:${tripFixed.join(' | ')})`}`)
  // 兩個集合由目錄算:新增的規則檔(合成 rules/synthetic-new-rule.md)自動進反方向 → 紅;列在名單的既有檔 → 不紅;
  // 住 scripts/gates/ 的、名字像閘的要宣告;產生器與測試不必
  const setsPass = discoveredRuleFiles.some((entry) => entry.file === SYNTHETIC_NEW_RULE_FILE) &&
    coverage.uncovered.includes(`${SYNTHETIC_NEW_RULE_FILE}#新規則`) && !coverage.uncovered.some((ref) => ref.startsWith(SYNTHETIC_PENDING_RULE_FILE)) &&
    uncoveredAll.some((ref) => ref.startsWith(SYNTHETIC_PENDING_RULE_FILE)) &&
    discoveredRuleFiles.some((entry) => /\/skills\/[^/]+\/SKILL\.md$/.test(entry.file)) && discoveredRuleFiles.some((entry) => entry.file.endsWith('.spec.md')) &&
    (!scripts.includes('data-table-fast-scroll.mjs') || (mustDeclareScript('data-table-fast-scroll.mjs') && !GATE_SCRIPT_LIKE('data-table-fast-scroll.mjs'))) &&
    (!scripts.includes('test-script-placement-invariant.mjs') || !mustDeclareScript('test-script-placement-invariant.mjs')) &&
    (!scripts.includes('build-fork-governance.mjs') || !mustDeclareScript('build-fork-governance.mjs')) &&
    mustDeclareScript(SYNTHETIC) && registeredHookNames.length > blockingHookCount
  if (!setsPass) ok = false
  console.log(`  ${setsPass ? '✓' : '✗'} selftest 必須宣告 / 規則檔兩個集合:新增 rules/*.md → 進反方向並紅;名單裡的既有檔 → 不紅;住 gates 夾、名字不像閘的腳本 → 要宣告;產生器與測試 → 不必;只提示的 hook 也要宣告`)
  // (k)改到就要判(lib changedRuleUnits + judgeChangedRules;期望值由合成情境寫死,兩面)
  const KL = 'packages/design-system/ds-canonical/rules/synthetic-kl.md'
  const klBase = '# 合成規則\n\n## 有實作的一段\n\n第一句有檢查在守。第二句只是說明。\n\n## 還沒判的一段\n\n原本的一句。另一句說明。\n\n## 沒改的一段\n\n沒改的一句。\n'
  const KL_REF = `${KL}#有實作的一段`
  const klDecl = { file: KL, anchor: '有實作的一段', quote: '第一句有檢查在守', ref: KL_REF }
  const KJ = 'infra/governance/synthetic-kl.json'
  const kjBase = JSON.stringify({ steps: [{ id: 'merge', done: ['合併前要有同意。', '合併後讀回。'], enforce: true, retries: 3 }, { id: 'publish', enforce: false }] })
  const KH = 'packages/design-system/ds-canonical/skills/synthetic-kl/references/historical-bugs.md'
  const kjWhole = { file: KJ, anchor: 'steps.id=merge', quote: '合併前要有同意。', ref: `${KJ}#steps.id=merge` }
  const kjDecl = { file: KJ, anchor: 'steps.id=merge.done', quote: '合併前要有同意。', ref: `${KJ}#steps.id=merge.done` }
  const klJudge = ({ head = klBase, base = klBase, json = kjBase, decls = [klDecl], textOnly = [], pending = [KL], touched = [], extra = [], history = '', baseHistory = '', registry = '' }) => {
    const read = (path) => (path === KL ? head : path === KJ ? json : path === KH ? `# 沿革\n\n${history}\n` : path === REGISTRY_FILE ? JSON.stringify({ textOnlyRules: [{ reason: registry }] }) : null)
    const all = [...decls, kjDecl]
    const units = judgedUnits(ruleUnits([{ file: KL }], read, new Set(all.map((d) => d.ref)), new Set(textOnly.filter((e) => !('quote' in e) && e.rest !== true).map((e) => e.ref))))
    const readBase = (path) => (path === KL ? base : path === KJ ? kjBase : path === KH ? `# 沿革\n\n${baseHistory}\n` : null)
    const { changed: changedUnits, vanished } = changedRuleUnits([...units, ...extraDeclaredUnits([{ file: KL }], all, read)], readBase, new Set([KL, KJ, KH, REGISTRY_FILE]), read)
    // 兩支實作 a / b 都宣告同一段;extra = 合併基底有、這個 PR 拿掉的宣告
    const programs = ['a.mjs', 'b.mjs'].map((program) => ({ program, decls: all, touched: touched.includes(program) })).concat(extra)
    return { changed: changedUnits.map(({ unit }) => unit.ref.split('#')[1]), vanished: vanishedRules(vanished, programs, readBase).map((row) => `${row.ref.split('#')[1]}:${row.lost}`), errors: judgeChangedRules({ changed: changedUnits, pendingFiles: new Set(pending), fragments: { decls: all, textOnly: textOnlyFragments(textOnly), rest: textOnlyRest(textOnly) }, programs, read }).errors }
  }
  const addThird = klBase.replace('第二句只是說明。', '第二句只是說明。第三句是新規定。')
  const dropSecond = klBase.replace('第二句只是說明。', '')
  const addPending = klBase.replace('原本的一句。', '原本的一句。新加的一句。')
  const both = ['a.mjs', 'b.mjs']
  const third = { ...klDecl, quote: '第三句是新規定' }
  const NEW_SECTION = `${klBase}\n## 新的一段\n\n新的規定要檢查。新的說明。\n`
  const NEW_REF = `${KL}#新的一段`
  const newDecl = { file: KL, anchor: '新的一段', quote: '新的規定要檢查', ref: NEW_REF }
  const TITLED = klBase.replace('有實作的一段', '列尾可以比 24 高')
  const RENAMED = addThird.replace('## 有實作的一段', '## 改名的一段')
  const rest = (reason, ref = KL_REF) => [{ ref, rest: true, reason }]
  const EMPTIED = klBase.replace('第一句有檢查在守。第二句只是說明。', '')
  const GONE = klBase.replace('## 有實作的一段\n\n第一句有檢查在守。第二句只是說明。\n\n', '')
  const droppedDecl = [{ program: 'dropped.mjs', decls: [klDecl], touched: false }]
  // 最上層標題自己沒有本文、宣告指在它:底下每一段都算有實作
  const topDecl = { file: KL, anchor: '合成規則', quote: '原本的一句', ref: `${KL}#合成規則` }
  const klCases = [
    ['同名標題的第二段:定位帶上層標題,判定記得進去', { head: `${klBase}\n## 甲\n\n### 規則\n\n甲的規則。\n\n## 乙\n\n### 規則\n\n乙的規則。\n`, textOnly: [{ ref: `${KL}#規則` }, { ref: `${KL}#乙 > 規則` }] }, ['規則', '乙 > 規則'], []],
    ['只改空白', { head: klBase.replace('第一句有檢查在守。', '第一句有檢查 在守。') }, [], []],
    ['只搬句子的位置', { head: klBase.replace('第一句有檢查在守。第二句只是說明。', '第二句只是說明。第一句有檢查在守。') }, [], []],
    ['有實作的段加一句,兩支都沒跟上', { head: addThird }, ['有實作的一段'], [KL_REF, 'a.mjs、b.mjs', '第三句是新規定']],
    ['同上、兩支都改了判定、有引文守新句', { head: addThird, decls: [klDecl, third], touched: both }, ['有實作的一段'], []],
    ['同上、兩支都改了判定、新句沒有引文', { head: addThird, touched: both }, ['有實作的一段'], ['沒有引文的新句子']],
    ['同上、只有一支改了判定', { head: addThird, decls: [klDecl, third], touched: ['a.mjs'] }, ['有實作的一段'], ['b.mjs']],
    ['同上、只補引文沒改判定', { head: addThird, decls: [klDecl, third] }, ['有實作的一段'], ['a.mjs、b.mjs']],
    ['同上、引文只蓋半句', { head: addThird, decls: [klDecl, { ...klDecl, quote: '第三句' }], touched: both }, ['有實作的一段'], ['沒有引文的新句子']],
    ['同上、新句列成只有文字', { head: addThird, textOnly: [{ ref: KL_REF, quote: '第三句是新規定。' }] }, ['有實作的一段'], []],
    ['同上、整段判過、理由沒引改了的字(第一次判也一樣)', { head: addThird, textOnly: rest('兩支都只看第一句,其餘是說明') }, ['有實作的一段'], ['沒有用「」引出']],
    ['同上、整段判過、引出改了的字', { head: addThird, textOnly: rest('兩支都只看第一句,「第三句是新規定」不歸它們判') }, ['有實作的一段'], []],
    ['同上、整段判過、只引兩版都有的字', { head: addThird, textOnly: rest('「第一句有檢查在守」沒變') }, ['有實作的一段'], ['沒有用「」引出']],
    ['同上、判定記在別段', { head: addThird, textOnly: rest('「第三句是新規定」不歸它們判', `${KL}#沒改的一段`) }, ['有實作的一段'], [KL_REF]],
    ['同上、判定記在上層段(只蓋那一段自己)', { head: addThird, textOnly: rest('「第三句是新規定」不歸它們判', `${KL}#合成規則`) }, ['有實作的一段'], [KL_REF]],
    ['有實作的段刪一句、沒跟上', { head: dropSecond }, ['有實作的一段'], ['少了「第二句只是說明', 'a.mjs、b.mjs']],
    ['有實作的段把一句搬到同一份檔的別段(在規則之間搬位置)', { head: dropSecond.replace('沒改的一句。', '沒改的一句。第二句只是說明。') }, [], []],
    ['有實作的段把一句搬進沿革檔(規則裡就沒有了)', { head: dropSecond, history: '第二句只是說明。' }, ['有實作的一段'], ['少了「第二句只是說明', 'a.mjs、b.mjs']],
    ['沿革檔的一句搬進有實作的段(= 新規定)', { head: addThird, baseHistory: '第三句是新規定。' }, ['有實作的一段'], ['多了「第三句是新規定', 'a.mjs、b.mjs']],
    ['全新的一段有實作、整段判過(沒有改前的字可引)', { head: NEW_SECTION, decls: [klDecl, newDecl], textOnly: rest('兩支只看新句的前半', NEW_REF) }, ['新的一段'], []],
    ['改名的段順手改一句、整段判過沒引改了的字', { head: RENAMED, decls: [{ ...klDecl, anchor: '改名的一段', ref: `${KL}#改名的一段` }], textOnly: rest('只是改名', `${KL}#改名的一段`) }, ['改名的一段'], ['沒有用「」引出']],
    ['有實作的段刪一句、兩支都改了判定(改過別的地方證明不了看過這一句)', { head: dropSecond, touched: both }, ['有實作的一段'], ['少了「第二句只是說明', '整句拿掉的一律整段判一次']],
    ['有實作的段刪一句、整段判過', { head: dropSecond, textOnly: rest('拿掉的「第二句只是說明」沒有人在查') }, ['有實作的一段'], []],
    ['有實作的段刪一句、那一句只剩在登記簿的理由裡(照樣是拿掉了)', { head: dropSecond, registry: '第二句只是說明。' }, ['有實作的一段'], ['少了「第二句只是說明', 'a.mjs、b.mjs']],
    ['句子只削掉前頭、剩下原樣留著(不是整句拿掉,引新字就算)', { base: klBase.replace('第一句', '舊稱;第一句'), head: klBase.replace('只是說明。', '只是說明,新稱照舊。'), textOnly: rest('「新稱照舊」只換了說法') }, ['有實作的一段'], []],
    ['有實作的段刪一句又加一句、理由只引新句', { head: dropSecond.replace('有檢查在守。', '有檢查在守。改由維護者決定要不要發佈新版本。'), textOnly: rest('「改由維護者決定要不要發佈新版本」不歸它們判') }, ['有實作的一段'], ['沒有用「」引出這次拿掉的字']],
    ['有實作的段改寫一句、兩支都改了判定', { head: klBase.replace('只是說明', '只是補充說明'), touched: both }, ['有實作的一段'], ['沒有引文的新句子']],
    ['有實作的段換掉一個字、理由引新字', { head: klBase.replace('只是說明', '只算說明'), textOnly: rest('「第二句只算說明」不歸它們判') }, ['有實作的一段'], []],
    ['有實作的段換掉一個字、兩支都改了判定', { head: klBase.replace('只是說明', '只算說明'), touched: both }, ['有實作的一段'], ['少了「第二句只是說明']],
    ['標題裡的規則改了數字、兩支都改了判定', { head: TITLED.replace('24', '36'), base: TITLED, decls: [{ ...klDecl, anchor: '列尾可以比 36 高', ref: `${KL}#列尾可以比 36 高` }], touched: both }, ['列尾可以比 36 高'], ['多了「列尾可以比 36 高」', '少了「列尾可以比 24 高」']],
    ['只改標題的階層', { head: klBase.replace('## 有實作的一段', '### 有實作的一段') }, [], []],
    ['有實作的段底下整個子段拿掉:掛到上層', { base: `${klBase.replace('\n\n## 還沒判', '\n\n### 子段\n\n子段的規定。\n\n## 還沒判')}` }, ['有實作的一段'], ['少了「子段的規定。」', 'a.mjs、b.mjs']],
    ['有實作的段本文清空、標題留著(整段的句子都少了)', { head: EMPTIED }, ['有實作的一段'], ['少了「第一句有檢查在守', 'a.mjs、b.mjs']],
    ['同上、整段判過、引出拿掉的字', { head: EMPTIED, textOnly: rest('「第一句有檢查在守」整段退場') }, ['有實作的一段'], []],
    ['整段拿掉、上層標題自己沒有本文(宣告指在上層那個標題)', { head: GONE, decls: [topDecl] }, ['合成規則'], ['少了「第一句有檢查在守', 'a.mjs、b.mjs']],
    ['整段拿掉、上層沒有人宣告、宣告也一起拿掉(只列出來)', { head: GONE, decls: [], extra: droppedDecl }, [], [], ['有實作的一段:2']],
    ['整段搬到同一份檔的別段(一句都沒少,不列)', { head: GONE.replace('沒改的一句。', '沒改的一句。第一句有檢查在守。第二句只是說明。'), decls: [], extra: droppedDecl }, [], []],
    ['規則改了的同時把宣告拿掉(判定沒動)', { head: addThird, decls: [klDecl, third], touched: both, extra: [{ program: 'dropped.mjs', decls: [klDecl], touched: false }] }, ['有實作的一段'], ['dropped.mjs']],
    ['名單上的檔、沒判的段加一句', { head: addPending }, ['還沒判的一段'], ['改到就要判']],
    ['名單上的檔、沒判的段刪一句', { head: klBase.replace('另一句說明。', '') }, ['還沒判的一段'], ['改到就要判']],
    ['同上、那段列只有文字', { head: addPending, textOnly: [{ ref: `${KL}#還沒判的一段` }] }, ['還沒判的一段'], []],
    ['名單外的檔、沒判的段改了(交給 (h),這裡不重複報)', { head: addPending, pending: [] }, ['還沒判的一段'], []],
    ['名單上的檔、新增一段', { head: `${klBase}\n## 新的一段\n\n新的規定。\n` }, ['新的一段'], ['改到就要判']],
    ['JSON contract 的段改一句', { json: kjBase.replace('合併後讀回。', '合併後讀回兩次。') }, ['steps.id=merge.done'], [kjDecl.ref, 'a.mjs、b.mjs', '多了「合併後讀回兩次。」']],
    ['JSON contract 的段改一個布林(別處也有同樣的值)', { json: kjBase.replace('"enforce":true', '"enforce":false'), decls: [klDecl, kjWhole] }, ['steps.id=merge'], [kjWhole.ref, 'a.mjs、b.mjs', '多了「enforce = false」', '少了「enforce = true」']],
    ['同上、整段判過、引出改了的值', { json: kjBase.replace('"enforce":true', '"enforce":false'), decls: [klDecl, kjWhole], textOnly: rest('「enforce = false」不歸它們判', kjWhole.ref) }, ['steps.id=merge'], []],
    ['JSON contract 的段改一個數字、兩支都改了判定', { json: kjBase.replace('"retries":3', '"retries":4'), decls: [klDecl, kjWhole], touched: both }, ['steps.id=merge'], ['少了「retries = 3」']],
    ['JSON contract 的陣列前面插一項(後面的不算改)', { json: kjBase.replace('["合併前', '["合併前先看 CI。","合併前'), textOnly: rest('「合併前先看 CI」不歸它們判', kjDecl.ref) }, ['steps.id=merge.done'], []],
    ['JSON contract 別的段改了', { json: kjBase.replace('"steps"', '"other":"別段的字。","steps"') }, [], []],
  ]
  let klPass = true
  for (const [label, input, wantChanged, wantPhrases, wantVanished = []] of klCases) {
    const got = klJudge(input)
    const pass = JSON.stringify(got.changed) === JSON.stringify(wantChanged) && JSON.stringify(got.vanished) === JSON.stringify(wantVanished) && got.errors.length === (wantPhrases.length ? 1 : 0) && wantPhrases.every((phrase) => got.errors[0].includes(phrase))
    if (!pass) { klPass = false; console.log(`    ✗ 「${label}」:改到 ${JSON.stringify(got.changed)}、紅 ${got.errors.length} 筆(應 ${JSON.stringify(wantChanged)}、${wantPhrases.length ? `一筆且含 ${wantPhrases.join(' / ')}` : '0 筆'})、整段拿掉 ${JSON.stringify(got.vanished)}${got.errors.length ? `:${got.errors.join(' | ')}` : ''}`) }
  }
  // 「有改判定」= 去掉註解、空白、宣告之後真的不同(只動這些不算跟上)
  const code = '// 說明\nconst LIMIT = 1 // 上限\n'
  const logicCases = [['多一行註解', `// 另一行\n${code}`, true], ['多一個空行', `\n${code}`, true], ['行尾註解改字', code.replace('上限', '上限改說法'), true], ['只改宣告', `${traceDecl('第一條', '確定性檢查')}\n${code}`, true], ['改一行判定', code.replace('= 1', '= 2'), false]]
  // 字串裡的「 // 」不是註解:它後面的判定改了要算改(BL-817 同族,以前從那裡切掉、看不到)
  if (logicOf("const SEP = ' // '; const LIMIT = 1", 'js') === logicOf("const SEP = ' // '; const LIMIT = 2", 'js')) { klPass = false; console.log('    ✗ 判定有沒有變「字串裡有兩條斜線、後面的值改了」:應有變') }
  for (const [label, head, same] of logicCases) if ((logicOf(code, 'js') === logicOf(head, 'js')) !== same) { klPass = false; console.log(`    ✗ 判定有沒有變「${label}」:應${same ? '沒變' : '有變'}`) }
  // 半守的句子數與待判段數:有實作的段兩句、引文蓋一句 → 沒判 1;第二句列 quote 或整段判過 → 0;名單上的檔還沒判的段 2
  const klUnits = ruleUnits([{ file: KL }], () => klBase, new Set([KL_REF]), new Set()).units
  const half = (textOnly) => { const r = unguardedSentences({ units: klUnits, fragments: { decls: [klDecl], textOnly: textOnlyFragments(textOnly), rest: textOnlyRest(textOnly) }, read: () => klBase }); return `${r.guarded}/${r.textOnly}/${r.unjudged}` }
  if (half([]) !== '1/0/1' || half([{ ref: KL_REF, quote: '第二句只是說明。' }]) !== '1/1/0' || half(rest('整段判過')) !== '1/1/0' || JSON.stringify(pendingUnitCounts(klUnits, new Set([KL]))) !== JSON.stringify({ [KL]: 2 })) { klPass = false; console.log(`    ✗ 半守(守 / 只有文字 / 沒判)/ 待判段數:實得 ${half([])}、${JSON.stringify(pendingUnitCounts(klUnits, new Set([KL])))}`) }
  // --judge 只動那一筆:新增放陣列開頭、同段再判就地換掉(標題只寫開頭也算同段)、帶 quote 的不動、別的行原樣
  const regText = '{\n "classes": [],\n "textOnlyRules": [\n  {"ref":"a.md#x","sha":"1","quote":"逐字 { 的一句","reason":"AI 仍要做"},\n  {\n   "ref": "a.md#y",\n   "sha": "2",\n   "reason": "只有文字"\n  }\n ],\n "z": 1\n}\n'
  const added = judgeSectionText(regText, { ref: 'a.md#x', reason: '整段判過', rest: true, sha: '9' })
  const replaced = judgeSectionText(added, { ref: 'a.md#y 全名', reason: '改了又判一次', rest: false, sha: '3', same: (other) => other.startsWith('a.md#y') })
  const judged = JSON.parse(replaced).textOnlyRules
  if (JSON.stringify(judged) !== JSON.stringify([{ ref: 'a.md#x', sha: '9', rest: true, reason: '整段判過' }, { ref: 'a.md#x', sha: '1', quote: '逐字 { 的一句', reason: 'AI 仍要做' }, { ref: 'a.md#y 全名', sha: '3', reason: '改了又判一次' }]) || !replaced.includes('{"ref":"a.md#x","sha":"1","quote":"逐字 { 的一句","reason":"AI 仍要做"}')) { klPass = false; console.log(`    ✗ --judge 寫進 textOnlyRules:實得 ${JSON.stringify(judged)}`) }
  let copied = ''
  try { judgeSectionText(added, { ref: 'a.md#x', reason: '整段判過', rest: true, sha: '8' }) } catch (error) { copied = String(error.message) }
  if (!copied.includes('理由卻照抄上次的') || judgeSectionText(added, { ref: 'a.md#x', reason: '整段判過', rest: true, sha: '9' }) !== added) { klPass = false; console.log(`    ✗ --judge 照抄舊理由:段落又改過 → 要拒絕(實得「${copied}」);沒改過再跑一次 → 原樣`) }
  if (!klPass) ok = false
  console.log(`  ${klPass ? '✓' : '✗'} selftest 改到就要判 ${klCases.length} 格 + 判定有沒有變 ${logicCases.length} 格:加 / 改 / 刪一句、本文清空、整段拿掉(上層標題沒有本文也掛得上)、改標題、改 JSON 的布林或數字 → 列出全部實作並紅;只多了句子而且實作都跟上、列只有文字、整段判過 → 綠;刪句只有整段判過而且引出拿掉的字才綠;--judge 照抄舊理由 → 拒絕;只補引文、只跟上一支、判定理由沒引改了的字、拿掉宣告、搬進沿革檔 → 紅;在規則之間搬位置 → 不算`)
  const wrongRef = '@implements 指的檔#那一段 「引文」'
  const checkFilesOf = (...files) => spawnSync(process.execPath, [join(ROOT, 'scripts/lib/implements-trace.mjs'), `--check-files=${files.join(',')}`], { encoding: 'utf8' })
  const quoted = mkdtempSync(join(tmpdir(), 'implements-check-'))
  writeFileSync(join(quoted, 'items.json'), JSON.stringify({ evidence: [wrongRef] }, null, 2))
  writeFileSync(join(quoted, 'tool.mjs'), `// ${wrongRef}\n`)
  const dataFile = checkFilesOf(relative(ROOT, join(quoted, 'items.json')))
  const program = checkFilesOf(relative(ROOT, join(quoted, 'items.json')), relative(ROOT, join(quoted, 'tool.mjs')))
  const checkPass = dataFile.status === 0 && dataFile.stdout.includes('資料檔') && program.status === 1 && program.stdout.includes('不是 canonical 檔')
  if (!checkPass) ok = false
  console.log(`  ${checkPass ? '✓' : '✗'} selftest --check-files:資料檔裡引到的宣告字樣 → 綠,同一句寫在程式註解 → 紅(實得 ${dataFile.status} / ${program.status})`)
  if (ok && red > 0) { console.log(`\n✓ selftest:${SYNTHETICS.length} 支合成腳本各自落在該在的類、${defenseExpected.length} 列觸發模型對照組兩面都對,該紅的都讓判定變紅,量具會紅也會放行`); process.exit(0) }
  console.log('\n✗ selftest:有合成腳本落錯類(或判定沒變紅)—— 這支是假綠,不能當證據'); process.exit(1)
}
if (red) {
  console.log(`\n✗ ${orphanDiff.added.length} 支新增孤兒 / ${nightlyDiff.added.length} 支新增只在夜間 / ${elsewhereDiff.added.length} 支新增只在其他面 / ${staleManual.length} 筆 manualOnly 理由帳過期 / 觸發模型 ${defenseRed} 筆 —— 新寫的閘必須同時接進 PR 執行面;防線的觸發照 rule-placement.md「觸發層級」登記`)
  process.exit(1)
}
console.log(`\n✓ 沒有新增(孤兒 ${orphans.length}:待接線或退役 ${pending.length}、刻意只手動跑且理由已記 ${orphans.length - pending.length};只在夜間 ${nightlyOnly.length};只在其他 ${elsewhereOnly.length};數字只准往下)`)
process.exit(0)
