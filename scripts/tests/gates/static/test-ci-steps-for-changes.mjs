#!/usr/bin/env node
/**
 * scripts/gates/static/ci-steps-for-changes.mjs 的兩面對照(BL-237,2026-12-05)。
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
 *   保證: 候選 = inventory 逐支執行的 suite 成員 + direct + core lane 裡 nightlyOnlyPairs 點名的、或單支預算不超過 lane 預設的 meta-test
 *         (BL-743,0.1.0-beta.168),減掉 ci.yml(npm 別名展開後)已點名的;整包執行的 suite、需要建置的 lane、單支預算超過預設的不算
 *         (後兩者與 NIGHTLY_ONLY 列進留夜間清單,被碰到時 CLI 只在第 0 格印 ::warning;需要建置的 lane = 瀏覽器 lane 1–6,2026-12-20 規格核對補);改到的檔落在候選的 import 閉包(不只測試檔本身;
 *         import 字串的查詢字串先拿掉)或它寫名字跑的腳本(spawnedScripts)→ 挑中並寫明是哪個檔;
 *         ci-steps-for-changes 對 run-nightly-harness-for-changes 那一行改到任何檔都列;
 *         --list 另列夜間整套哪幾段要重跑(nightlyPartsToRerun,2026-12-24):產品檔、依賴、夜間自己的跑法改了 → 建 Storybook 的段全部要重跑
 *   紅: 上面任一格判錯 → 紅;真 repo:161 讀回的 5 支 non-meta + build-graph 必須都是候選,改它們 import 閉包裡的模組(不是測試檔本身)必須挑中;
 *       對照組:只認「測試檔本身」的挑法對同一組改動挑不到(證明是閉包在起作用);
 *       BL-743 兩個實例:只改 run-all.sh → 挑中 fixture-guard meta-test(對照組:它不在 nightlyOnlyPairs、只認 import 閉包挑不到);
 *       只改 build-fork-governance.mjs → 留夜間清單點名 test-governance-build-graph、CLI 印 ::warning(對照組:README.md 不點名);
 *       同 lane、同樣不在 nightlyOnlyPairs、只差單支預算超過預設的合成成員 → 不是候選、在留夜間清單;
 *       瀏覽器 lane 成員:改到它閉包裡的檔 → 留夜間清單點名它(合成 + 真 repo;對照組:修前的留夜間清單只算 NIGHTLY_ONLY 與 core 超預算,
 *       同一個改動點名不到;改閉包外的檔不點名;ci.yml 已點名的瀏覽器 lane 成員不列);
 *       只改 dialog.tsx、瀏覽器測試用路徑讀的夾具或清單、閘 import 的共用模組,卻把用到它的段列成可以引用(對照組:照 import 挑,同一個檔在那些段裡 0 支);
 *       子行程環境(0.1.0-beta.162 PR #190 eefd50dc 只 sanitize、隔離 HOME 後丟了 Playwright 快取):預設組法必須走夜間執行器那一份
 *       (外層明寫可疑 PLAYWRIGHT_BROWSERS_PATH → 同步擋下;只 sanitize 的組法會默默拿掉、擋不到),job 宣告 GOVERNANCE_BROWSER_REQUIRED=1
 *       卻解析不到快取 → 丟錯;夾具兩面對照(帶快取 / 只 sanitize)在 infra/governance/test/harness-runner.test.mjs;
 *       成員收尾(runNightlyHarnessMember):合成成員留背景孫行程 + 唯讀殘留在隔離 HOME → 孫行程收掉、HOME 刪掉;對照組不補權限的刪法 → 記 FAIL 不崩潰
 *   綠: 純讀 repo、不跑任何 harness 測試(只跑一支合成成員);本機約 1–2 秒
 *
 * (七)PR CI 依改動選 job(BL-340,2026-12-09)。錨:161 收尾只改待辦 JSON 的推送(1fc18be7、48a360de)也跑 89–90 個 job(產品類瀏覽器約 76 個、
 * 約 871 機器分鐘)。CI 端讀的是本檔同一份對照(selectJobs:readsOfLine / footprint / PRODUCT_INPUTS / GLOBAL 往上收成 job 層)。
 *   保證: 只改待辦 / 交接 / 說明文字 → 只跑治理類(可略過的瀏覽器 job 一個都不選);改產品原始碼或範例 → 選到瀏覽器 job、理由寫明產品原始碼;
 *         改 ci.yml 某個 job → 選到那個 job;改 ci.yml 的 jobs 以外 / ci-scope / verify、閘腳本共用 lib、選 job 的程式本身、lock → 受影響的全部或全套;
 *         分類不到的路徑 → 全套;fan-in:略過的必須正好是點名的而且是 skipped(印「依改動略過」),其餘必須 success;
 *         CI 輸入:非 PR / 正式 PR → 全套,草稿的每個 job 跟它自己上次 success 的狀態比(三份 diff 的聯集),沒有 → 跟 main 比;
 *         標記:success 的記這一輪、紅的拿掉、略過 / 取消的沿用
 *   紅: 上面任一格判錯 → 紅;對照組:修前的量法(scriptsOfCommand 一行找不到腳本 = 保守)對 DataTable 參考建置 / film 的 shell 行判成對不出
 *       —— 證明「只改待辦一個瀏覽器 job 都不選」是逐指令判讀在起作用,不是那些 job 本來就不會被選;合併前 exact head 全套綠的判定與
 *       release:auto 停 / 觸發在 infra/governance/test/release-workflow.test.mjs「BL-340」
 *   綠: 純讀 repo、git 以假的注入;本機約 3 秒
 *   保證(BL-499,0.1.0-beta.164): 瀏覽器 job 的 build:lib / Storybook 改在 build-browser-artifact 建一次、經 artifact 取回 ——
 *         改建置腳本(例 gen-build-info.mjs)或建置 job 的定義 → 每個吃共用建置的 job 都選到、理由指名它等的 job;本機前置照舊列
 *         build:lib / build-storybook(還原那一行不列);建置 job 紅 → 它自己紅、等它而被 skipped 的瀏覽器 job 在 fan-in 與全套都紅
 *   紅(BL-499): 對照組:同一份 ci.yml 把那些 job 的 needs 改回只等 ci-scope → 改建置腳本時大半選不到(2026-12-14 實跑 24 / 30 選不到)
 *
 * (八)--run 的 hook 測試只跑改到的那幾支(BL-527,0.1.0-beta.166)。錨:0.1.0-beta.164 兩位實作者等收據各 4–5 小時 —— --run 照 ci.yml 原文跑
 * npm run hooks:test 全套,跟 work-process.md「本機檢查」「只跑改到的那幾支(…;改到共用 lib 或 registrations.json 就跑引用它的),全套只在 CI」相反。
 *   保證: 一支 suite 要跑 ⇔ 它的引用閉包(程式碼行寫到的 hook 樹檔名 / 組出來的檔名 / hook 呼叫的 repo 腳本與其 import)含改到的檔;
 *         改一支 hook → 只跑引用它的;共用 lib → 每支 source 它的 hook 的測試;registrations.json 是葉、只跑讀它的;runner(run-all.sh)或它用的檔、
 *         挑的程式本身(ci-steps-for-changes.mjs 的 import 閉包,plan 加理由)→ 全套;沒跑的記成同一步的 SKIP;收據 hookSuites 必填、過草稿 schema
 *   紅: 上面任一格判錯 → 紅;對照組:同一句從註解改成程式碼就算引用、只看直接寫到的(不走閉包)改共用 lib 一支都選不到、
 *       不給 hookSelection(修前)= npm run hooks:test 全套、少了 hookSuites schema 拒收;
 *       突變(2026-12-15 實跑):註解不拿掉 / 閉包只走一層 / plan 不加理由 / runnerUnits 不換指令 / runner 閉包不算 / 資料檔也掃 → 各自紅
 *   綠: 合成檔案表 + 真 repo 唯讀,不跑任何 hook 測試;本機約 1 秒
 *
 * (九)pre-commit 交 PR CI 的檢查(BL-742,0.1.0-beta.168)。錨:.husky/pre-commit 改到 DataTable 三支核心檔就在本機跑整支
 * test:datatable-invariants —— 要跟上 HEAD 的 storybook 建置,每筆提交都要重建;work-process.md「本機檢查」要瀏覽器的交 PR CI。
 *   保證: precommitHandoffProblems(ci-steps-for-changes.mjs):PRECOMMIT_HANDOFFS 每一組,別名拆出的每一條指令都在 ci.yml 會在 pull_request
 *         上跑的步驟裡,而且只改任一支觸發檔(pre-commit 那一行 grep -E 樣式對到的已追蹤檔)時依改動選 job 會選中那個 job;
 *         pre-commit 不在本機跑別名或其中任一條(註解、echo / printf 的提醒文字不算)
 *   紅: ci.yml 拿掉其中一條 / 那個 job 只在 push 跑 / 只改某支觸發檔時不選它 / pre-commit 又在本機跑別名或其中一條 →
 *       各自指名那一條或那一行;觸發樣式對不到檔、或找不到那一行 → 紅(量具拿不到資料不算過)
 *   綠: 真 repo 三支觸發檔;別名五條裡要瀏覽器的三條在 verify-browser-datatable、不進瀏覽器的兩條在 verify-static(每個 PR 都跑);純讀 repo,本機約 5 秒
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// 一般 import:這支是 harness 測試套件成員,harness 來源清單禁止 createRequire(harness-source-inventory.mjs forbiddenOriginName)
import yaml from 'yaml'
import { addedFailureLines, CHEAP_NONE_RAN, NOT_WORTH, localFirstLines, localFirstOf, ARTIFACT_TRANSPORT, argProblems, buildReceipt, receiptPlacement, buildUpstreams, CHANGE_DRIVEN, ciSteps, lineCross, runsOnPullRequest, SHARED_DRAFT_INPUTS, stepPrep, WHOLE_TREE_PREP, directScriptsOf, envFactLabel, envPrereqNeeds, envPrereqSkip, probeLocalEnvironment, stderrOnlyTrustNoise, commandLines, footprint, footprintHit, globLiteralRegExp, plan, PREP, RECEIPT_TOOL, runnerUnits, runSummary, runUnits, treeFingerprint, acquireLock, HIGH_LOAD_FACTOR, HIGH_LOAD_TIMEOUT_LABEL, INSTRUMENT_TAIL, instrumentFailure, isHighLoad, timedOut, FOREIGN_TREE_PROGRAM, readsOfLine, mergePointPlan, MERGE_POINT_REASON, MERGE_POINT_TO_CI, PACKAGE_TO_CI, lineCrossKind, CROSS_KIND, MERGE_POINT_KINDS, ciOnlyEnvRefs, mergePointLinesOf, mergePointLineKey, mergePointPart, mergePointSteps, reapDeadTickets, baseRerunner, ticketOwnerAlive, ticketPid, isToolTicket, CHEAP_ONLY_WHY } from '../../../gates/static/ci-steps-for-changes.mjs'
import Ajv2020 from 'ajv/dist/2020.js'
import { classifyStep, GITHUB, LEDGER_FIELD, ledgerCiRound, LOCAL, localSamples, localSecondsProblems, measurementsOf, PLACEMENT_BLIND, PLACEMENT_LEDGER, PLACEMENT_UNMEASURED_KEY, placementCoverageProblems, placementFindings, receiptSeconds, stepKey, mergePointBudget, mergePointSelection, MERGE_POINT_BUDGET_MIN, MERGE_POINT_BUDGET_WINDOW, localFirstSelection, prepKey, timeVerdicts } from '../../../lib/check-placement.mjs'
import { draftShapeProblems, SHARED_DRAFT_FILES } from '../../../gates/static/merge-point.mjs'
import { ciCostSnapshot, ciJobCost, MERGE_POINT_LEDGER } from '../../../lib/defense-health.mjs'
import { PRECOMMIT_HANDOFFS, precommitHandoffProblems } from '../../../gates/static/ci-steps-for-changes.mjs'
import { codeLines, FOOTPRINT_REASON, HOOK_CLOSURE_REASON, HOOK_FULL_TO_CI, HOOK_RUNNER, HOOK_SELF_REASON, HOOK_SUITE_DIR, HOOK_SUITE_LINE, HOOK_TREE, hookClosureOf, isHookSuiteLine, localCommand, hookReferences, hookSuiteInputs, referenceClosure, selectHookSuites } from '../../../gates/static/ci-steps-for-changes.mjs'
import { browserFootprintHit, SPEC_FILE, specReadsOfSource, browserJobsToScope, ciScopeInputs, FAN_IN_JOB, fanInVerdict, FULL_SUITE_JOB, fullSuiteVerdict, importClosure, interpreterRoot, lineFacts, nodeTestGlobFiles, resolveExtensionless, nextScopeMarker, parseScopeMarker, PRODUCT_INPUTS, scopeCondition, scopeSelf, selfChanges, scannableSource, scriptsOfCommand, sourceAt, selectableJobs, selectForGroups, selectJobs, SCOPE_JOB, wholeRepoScan, workflowChanges, premergeBaseProblems, PRODUCT_TEMPLATE_SNAPSHOT, scopeReport, settleBaseEvidence, snapshotRegeneratedInWorktree, versionOnlyChange } from '../../../gates/static/ci-steps-for-changes.mjs'
import { shardCountFromWorkflow } from '../../../lib/ci-shard-count.mjs'
import { maskComments } from '../../../lib/source-comments.mjs'
import { isGateMember } from '../../../lib/gate-meta-test-inventory.mjs'
import { SELFTEST_BASELINE_MARK } from '../../../lib/script-placement.mjs'
import { runNodeWherePermissionBitsBind } from '../../../lib/permission-bits.mjs'
import { baseCandidates } from '../../../gates/static/story-layer-drift-invariant.mjs'
import { COVERAGE_BASELINE, coreLaneFitsPr, expandedCiCommandText, hitText, INVENTORY, memberClosure, NIGHTLY_ONLY, nightlyHarnessCandidates, nightlyHarnessShards, nightlyOnlyRemainder, nightlyParts, nightlyPartsToRerun, prepareNightlyHarnessEnvironment, ranInCi, recordSeconds, runNightlyHarnessMember, SECONDS, selectNightlyHarness, spawnedScripts, UNRECORDED_SECONDS, withinSeconds } from '../../../gates/static/run-nightly-harness-for-changes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')

// 本檔叫自己:只刪一棵樹、不補權限(「成員收尾」那格的對照組;要在權限位元擋得住的行程裡刪,所以另開一個 Node)。刪不掉就照樣丟錯、結束碼非 0
const REMOVE_WITHOUT_REPAIR = '--remove-tree-without-repair'
if (process.argv[2] === REMOVE_WITHOUT_REPAIR) {
  rmSync(process.argv[3], { recursive: true, force: true })
  process.exit(0)
}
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
const fp = footprint(new Set(['scripts/gates/static/add-reciprocal-pointers.mjs']))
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
const FONT_LINE = 'node scripts/gates/static/ci-install-cjk-font.mjs'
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
check('runnerUnits:env = CI=true + GITHUB_BASE_REF=main + job / 步驟 env 的字面值(`${{ … }}` 不帶)', () => {
  assert.deepEqual(units[4].env, { CI: 'true', GITHUB_BASE_REF: 'main', GOVERNANCE_BROWSER_REQUIRED: '1', DT_GAP: '130' })
  assert.equal(units[4].cwd, 'apps/template')
})
// 跟合併基底比的閘在本機要比到 PR 的基底(origin/main),不是 HEAD^:拿掉 GITHUB_BASE_REF 這一格就紅(兩面:CI=true 單獨 → HEAD^)
check('runnerUnits:env 讓跟合併基底比的閘照 PR 那一輪比 origin/main(不退回 HEAD^)', () => {
  assert.equal(baseCandidates([], units[4].env)[0], 'origin/main')
  assert.equal(baseCandidates([], { CI: 'true' })[0], 'HEAD^', '對照組:只有 CI=true 時退回 HEAD^(這一格要防的就是它)')
})
// 前一步只在 CI 沒跑、後一步讀它寫的 tmp/<名> → 後一步一起 SKIP(缺前置不是判定);別的 job、讀別的 tmp 照跑(兩面)
check('runnerUnits:讀到只在 CI 那一步產物的後一步一起 skip,同 job 其他步與別的 job 照跑', () => {
  const refJob = (name, commands, job = 'ref') => step(name, commands, { job })
  const chain = runnerUnits([
    refJob('建參考 Storybook', ['git worktree add tmp/ref-src "$REF_SHA"', 'node "$GITHUB_WORKSPACE/scripts/setup.mjs" --root=tmp/ref-src', 'mv tmp/ref-src/storybook-static tmp/ref-storybook']),
    refJob('比例閘', ['node scripts/gate.mjs --builds=main=tmp/ref-storybook,branch=storybook-static --json=tmp/gate/out.json']),
    refJob('同 job 不讀它', ['node scripts/other.mjs --out=tmp/other']),
    refJob('別的 job 讀同名路徑', ['node scripts/gate.mjs tmp/ref-storybook'], 'elsewhere'),
  ])
  assert.deepEqual(chain.map((u) => Boolean(u.skip)), [true, true, false, false])
  const blocked = [refJob('建參考', ['git worktree add tmp/ref-src "$REF_SHA"', 'node "$GITHUB_WORKSPACE/scripts/setup.mjs" --root=tmp/ref-src']), refJob('讀參考', ['node scripts/gate.mjs tmp/ref-src'])]
  const offline = runnerUnits(blocked, { measurements: { ciReadable: false } })
  assert.deepEqual(offline.map((u) => u.unmeasured), [true, true], '無 CI 時，必需的簽出與其下游都要列缺測')
  assert.ok(runnerUnits(blocked, { measurements: { ciReadable: true } }).every((u) => u.skip && !u.unmeasured), '有 CI 才能交接')
  assert.match(chain[1].skip, /讀 tmp\/ref-storybook,它由同一個 job 只在 CI 跑的前一步「建參考 Storybook」產出/)
})
// 本機 / GitHub 分工(0.1.0-beta.167;判準住 scripts/lib/check-placement.mjs,取代 v18 第一版寫死的交 CI 名單):判定表 + 對照組
// (協調者 2026-12-15 指定的五格 + 無 CI 一格;每格的對照組 = 只改一個輸入就翻邊)
const readRepoText = (f) => { try { return readFileSync(join(ROOT, f), 'utf8') } catch { return null } }
{
  // 合回點帳本一筆的 ciCost(LEDGER_FIELD;cost 包寫):CI 那一半 after = defense-health ciCostSnapshot 真的跑出來的輸出
  //(ciJobCost 一輪 → 快照,不手寫形狀;必修 1),本機那一半 local.seconds = 收據 stepSeconds 的步驟鍵秒數(localSamples)
  const T0 = Date.parse('2026-12-15T03:00:00Z')
  const at = (seconds) => new Date(T0 + seconds * 1000).toISOString()
  const ROUND_DOC = { jobs: { 'verify-static': { name: 'Verify static', steps: [{ name: 'x', run: 'true' }] }, 'hooks-linux': { name: 'Hooks', steps: [{ name: 'y', run: 'true' }] } } }
  const ci = (wallSeconds, { attempt = null, runId = 49488141664 } = {}) => {
    const jobs = [{ name: 'Verify static', created_at: at(0), started_at: at(30), completed_at: at(wallSeconds), conclusion: 'success' }, { name: 'Hooks', created_at: at(0), started_at: at(10), completed_at: at(wallSeconds / 2), conclusion: 'success' }]
    const after = ciCostSnapshot(ciJobCost({ runs: [{ id: runId, headSha: 'a'.repeat(40), jobs, doc: ROUND_DOC }], catches: null }), { basis: 'merge-point-run', runIds: [String(runId)] })
    return attempt ? { ...after, attempt } : after
  }
  const merge = (id, seconds, round = ci(1200)) => ({ id, [LEDGER_FIELD]: { after: round, before: null, delta: null, local: Object.keys(seconds).length ? { receipts: 1, heads: [null], seconds, vsCi: null } : null, unmeasured: [] } })
  const K = stepKey('verify-static', '只碰本包的快檢查')
  check('check-placement 判定表:快且只碰本包 → 本機;快但跨包 / 要瀏覽器 / 沒有實測 → GitHub;沒有可讀回的 CI → 全部本機', () => {
    const m = measurementsOf([merge('m1', { [K]: [30] })])
    assert.deepEqual([m.ciReadable, m.threshold.seconds], [true, 1200])
    assert.equal(classifyStep({ key: K }, m).place, LOCAL, '快(30 秒 ≤ 門檻 1200)且只碰本包 → 本機')
    assert.equal(classifyStep({ key: K, crossPackage: '掃整個 repo(x.mjs)' }, m).place, GITHUB, '同一步只多了跨包 → GitHub')
    assert.equal(classifyStep({ key: K, ciOnly: '要瀏覽器' }, m).place, GITHUB, '同一步只多了要瀏覽器 → GitHub')
    assert.equal(classifyStep({ key: stepKey('verify-static', '新加的步驟') }, m).place, GITHUB, '新步驟沒有實測 → GitHub(不會兩邊都不跑)')
    assert.equal(classifyStep({ key: K }, measurementsOf([merge('m1', { [K]: [1300] })])).place, GITHUB, '對照:同一步實測 1300 秒 > 門檻 1200 → GitHub')
    // 無 CI:帳本空、或有本機實測但沒有任何 CI 讀回 → 每一種輸入都本機(沒接 GitHub 的使用端也是這一格)
    const offline = measurementsOf([merge('m1', { [K]: [30] })], { noCi: true })
    assert.deepEqual([offline.ciReadable, offline.threshold, offline.local.get(K).seconds], [false, null, 30], '--no-ci 優先於帳本既有遠端讀數，保留本機讀數')
    for (const none of [offline, measurementsOf([]), measurementsOf([merge('m1', { [K]: [30] }, null)]), null]) {
      for (const input of [{ key: K }, { key: K, crossPackage: 'x' }, { key: K, ciOnly: 'y' }, { key: 'new' }]) assert.equal(classifyStep(input, none).place, LOCAL, `無 CI → 本機:${JSON.stringify(input)}`)
    }
    // 門檻只取合回後第一次跑的那一輪:只重跑紅的那一次不算;真實兩輪 1155 / 1270 秒 → 1212.6(快照記到 0.01 分 = 0.6 秒:1270 → 21.17 分 → 1270.2 秒;
    // attempt 沒記 = 帳本記的第一次讀回,也算)
    const rounds = [merge('a', {}, ci(1155, { attempt: 1 })), merge('b', {}, ci(1270)), merge('c', {}, ci(318, { attempt: 2 }))]
    assert.equal(measurementsOf(rounds, { window: 3 }).threshold.seconds, 1212.6)
    const onlyRerun = measurementsOf([merge('c', { [K]: [30] }, ci(318, { attempt: 2 }))])
    assert.deepEqual([onlyRerun.ciReadable, onlyRerun.threshold, onlyRerun.blind, classifyStep({ key: K }, onlyRerun).place], [true, null, ['threshold'], LOCAL], '有 CI 讀回但只有重跑紅的那一次 → 門檻量不到 → 秒數判不了 → 留本機(量不到不改判,M37 第八種形狀)')
    assert.equal(classifyStep({ key: K, crossPackage: 'x' }, onlyRerun).place, GITHUB, '判不了只管看秒數的步驟:跨包照樣交 GitHub')
    // 門檻的窗只算有合回後第一輪的合回點:後面接三個只有重跑那一輪的合回點,門檻仍是第一輪那一筆(不佔窗)
    const rerunsAfter = measurementsOf([merge('a', { [K]: [30] }, ci(1155, { attempt: 1 })), merge('b', {}, ci(318, { attempt: 2 })), merge('c', {}, ci(318, { attempt: 2 })), merge('d', {}, ci(318, { attempt: 2 }))])
    assert.deepEqual([rerunsAfter.threshold?.seconds, rerunsAfter.blind, classifyStep({ key: K }, rerunsAfter).place], [1155, [], LOCAL], '重跑那幾輪不把第一輪擠出門檻的窗')
  })
  check('check-placement 重判:實測變慢超過門檻 → 改判並列出;只慢一輪不翻;第一次有實測 → 從 GitHub 列成本機;沒有實測 → 沒有發現', () => {
    const steady = [merge('m1', { [K]: [100] }), merge('m2', { [K]: [110] }), merge('m3', { [K]: [2000] })]
    assert.deepEqual(placementFindings(steady.slice(0, 2)).changes, [])
    assert.deepEqual(placementFindings(steady).changes, [], '只慢一輪(中位數 110)不翻')
    const slowed = placementFindings([...steady, merge('m4', { [K]: [2100] })])
    assert.deepEqual(slowed.changes.map((c) => [c.key, c.from, c.to]), [[K, LOCAL, GITHUB]])
    assert.equal(slowed.findings[0].key, 'defense-health/check-placement/m4')
    assert.match(slowed.findings[0].detail, /本機 → GitHub\(本機 110 → 2000 秒;門檻 1200 → 1200 秒\)/)
    const K2 = stepKey('verify-static', '慢的那一步')
    const first = placementFindings([merge('m1', { [K]: [30], [K2]: [5000] })])
    assert.deepEqual(first.changes.map((c) => [c.key, c.from, c.to]), [[K2, LOCAL, GITHUB], ['沒有本機實測的步驟(整類)', LOCAL, GITHUB], ['要瀏覽器 / 只在 CI / 跨包的步驟(整類)', LOCAL, GITHUB]], '第一次有 CI 讀回:之前沒有 CI = 全部本機;快的留本機、慢的改 GitHub,沒有單步秒數的兩類也整類列出(改判清單不只看有本機秒數的步驟)')
    const added = placementFindings([merge('m1', { [K]: [30] }), merge('m2', { [K]: [30], [K2]: [10] })])
    assert.deepEqual(added.changes.map((c) => [c.key, c.from, c.to]), [[K2, GITHUB, LOCAL]], '有 CI 時新步驟沒有數字在 GitHub,第一次量到快 → 列成本機')
    assert.deepEqual(placementFindings([]).findings, [])
    // CI 讀回停了三個合回點 → 全部回到本機(列出)
    const lost = placementFindings([merge('m1', { [K]: [5000] }), merge('m2', { [K]: [5000] }, null), merge('m3', { [K]: [5000] }, null), merge('m4', { [K]: [5000] }, null)])
    assert.deepEqual(lost.changes.map((c) => [c.key, c.from, c.to]), [[K, GITHUB, LOCAL], ['沒有本機實測的步驟(整類)', GITHUB, LOCAL], ['要瀏覽器 / 只在 CI / 跨包的步驟(整類)', GITHUB, LOCAL]])
    assert.match(lost.findings[0].detail, /可讀回的 CI 有 → 沒有/)
  })
  check('check-placement 只記 CI 讀數的合回點(規格核對必修 5):本機那一半 0 樣本 → 只看秒數的步驟留本機並列量不到;本機樣本不被只有 CI 的合回點擠出窗、交 CI 的那一步沿用舊樣本;對照組照常判', () => {
    // 協調者的做法:每個合回點都用 --ci-run 記、沒帶 --receipts(ciCost.local = null)。真帳本現有各筆(去掉 ciCost = 這一版之前的形狀)+ 一筆只有 CI 讀數
    const real = JSON.parse(readFileSync(join(ROOT, PLACEMENT_LEDGER), 'utf8')).merges.map(({ [LEDGER_FIELD]: _cost, ...rest }) => rest)
    assert.ok(real.length > 0, '量具拿得到資料:真帳本有合回點')
    const ciOnly = merge('ci-only', {}, ci(1140))
    const beforeRec = measurementsOf(real)
    assert.deepEqual([beforeRec.ciReadable, classifyStep({ key: K }, beforeRec).place], [false, LOCAL], '記前:沒有可讀回的 CI → 本包快測本機')
    const afterRec = measurementsOf([...real, ciOnly])
    assert.deepEqual([afterRec.ciReadable, afterRec.threshold?.seconds, afterRec.local.size, afterRec.blind], [true, 1140, 0, ['local']], '記後:有 CI、門檻 1140、本機 0 樣本 → 秒數判不了')
    const verdict = classifyStep({ key: K }, afterRec)
    assert.equal(verdict.place, LOCAL, '本機那一半 0 樣本 → 同一步不改判 GitHub(不是「沒有本機實測秒數」)')
    assert.match(verdict.why, /秒數判不了\(本機那一半沒有實測\)/)
    assert.equal(classifyStep({ key: K, crossPackage: 'x' }, afterRec).place, GITHUB, '跨包不看秒數,照規則交 GitHub')
    const found = placementFindings([...real, ciOnly])
    assert.deepEqual(found.findings.map((f) => f.key), ['defense-health/check-placement/ci-only', PLACEMENT_UNMEASURED_KEY], '列得出來:整類換邊一項 + 量不到一項(不是 0 項)')
    assert.match(found.findings[1].detail, /本機那一半沒有實測.*補法:任一個合回點記帳時帶 --receipts=/)
    assert.deepEqual(found.changes.map((c) => [c.key, c.from, c.to]), [['要瀏覽器 / 只在 CI / 跨包的步驟(整類)', LOCAL, GITHUB]], '只看秒數的那一類沒換邊(仍本機),跨包那一類照規則換邊並列出')
    // 繼續逐點記:之後每個合回點都只有 CI 讀數 → 仍留本機、仍列量不到(不會因為記多了就靜默)
    const more = [...real, ciOnly, merge('ci-2', {}, ci(1200)), merge('ci-3', {}, ci(1180))]
    assert.equal(classifyStep({ key: K }, measurementsOf(more)).place, LOCAL)
    assert.deepEqual(placementFindings(more).findings.map((f) => f.key), [PLACEMENT_UNMEASURED_KEY])
    // 有一張收據之後:本機樣本的窗只算有那一步實測的合回點 —— 後面再記三筆只有 CI 的,樣本還在、照秒數判
    const K2 = stepKey('verify-static', '慢的那一步')
    const withReceipt = [...real, merge('r1', { [K]: [30], [K2]: [5000] }, ci(1140)), merge('c1', {}, ci(1200)), merge('c2', {}, ci(1180)), merge('c3', {}, ci(1160))]
    const healed = measurementsOf(withReceipt)
    assert.deepEqual([healed.blind, healed.local.get(K)?.from], [[], ['r1']], '三筆只有 CI 的合回點沒有把 r1 的樣本擠出窗')
    assert.equal(classifyStep({ key: K }, healed).place, LOCAL, '快的(30 秒 ≤ 門檻 1180)照秒數留本機')
    // 交 CI 的那一步(--package SKIP、之後的收據沒有它)沿用舊樣本照秒數判,不變成「沒有本機實測秒數」
    const slow = classifyStep({ key: K2 }, healed)
    assert.equal(slow.place, GITHUB)
    assert.match(slow.why, /^GitHub 先拿到裁決:本機 5000 秒\(1 個樣本中位數,合回點 r1\)/)
    assert.deepEqual(placementFindings(withReceipt).findings, [], '補上讀數後最新一筆只有 CI:沒有換邊、沒有量不到')
    // 初次量測(協調者 2026-12-16 定):從秒數判不了變判得了的那一點(帶 --receipts 記帳)不是換邊 —— 照印讀數、不列 <代號> 那一項
    const firstRec = placementFindings([...real, ciOnly, merge('r1', { [K]: [30], [K2]: [5000] }, ci(1140))])
    assert.deepEqual([firstRec.findings, firstRec.changes], [[], []], 'blind → 有樣本:不列發現(量不到那一項也消)')
    assert.deepEqual(firstRec.firstMeasured.map((c) => [c.key, c.from, c.to]), [[K2, LOCAL, GITHUB], ['沒有本機實測的步驟(整類)', LOCAL, GITHUB]], '讀數照印:慢的那一步與沒有實測那一類第一次量到 → GitHub')
    // 對照:有樣本之後再換邊仍列(r2 讓快的那一步中位數超過門檻)
    const movedLater = placementFindings([...real, ciOnly, merge('r1', { [K]: [30], [K2]: [5000] }, ci(1140)), merge('r2', { [K]: [5000] }, ci(1140))])
    assert.deepEqual([movedLater.findings.map((f) => f.key), movedLater.changes.map((c) => [c.key, c.from, c.to]), movedLater.firstMeasured], [['defense-health/check-placement/r2'], [[K, LOCAL, GITHUB]], []], '有樣本 → 換邊:照列')
    // 對照組:同一串改成每個合回點都帶收據(本機有樣本)→ 照秒數判、沒有量不到
    const control = [...real, merge('m1', { [K]: [30] }, ci(1140)), merge('m2', { [K]: [32] }, ci(1200))]
    assert.deepEqual([measurementsOf(control).blind, classifyStep({ key: K }, measurementsOf(control)).place], [[], LOCAL])
    assert.ok(!placementFindings(control).findings.some((f) => f.key === PLACEMENT_UNMEASURED_KEY), '對照:有本機樣本 → 不列量不到')
    assert.equal(classifyStep({ key: K }, measurementsOf([...real, merge('m1', { [K]: [5000] }, ci(1140))])).place, GITHUB, '對照:同一步實測 5000 秒 > 門檻 1140 → GitHub(判定真的看秒數)')
  })
  check('check-placement 實測來源:收據唯一的逐步秒數欄 stepSeconds → 帳本 ciCost.local.seconds;CI 那一輪讀同一筆 ciCost.after(ciCostSnapshot 的真實形狀);讀不到 = null(不當 0)', () => {
    // 收據:真的 buildReceipt 寫出來的 stepSeconds(拆成本包 / 跨包兩筆、hook 全套、SKIP、沒量到)
    const sha = 'c'.repeat(40)
    const results = [
      { index: 1, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'x(本包的 1 行)', ciStep: 'x', status: 'OK', seconds: 2.5 },
      { index: 2, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'x(跨包的 1 行)', ciStep: 'x', part: 'cross', status: 'FAIL', seconds: 4 },
      { index: 3, job: 'hooks-linux', jobName: 'Hooks', step: 'suite(全套 83 支)', ciStep: 'suite', part: 'full', status: 'OK', seconds: 1092.3 },
      { index: 4, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'y', ciStep: 'y', status: 'OK', seconds: 1 },
      { index: 5, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'y', ciStep: 'y', status: 'OK', seconds: 2 },
      { index: 6, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'z', ciStep: 'z', status: 'SKIP', skip: '只在 CI' },
      { index: 7, job: 'verify-static', jobName: 'Verify static(${{ x }})', step: 'w', ciStep: 'w', status: 'UNMEASURED', why: '缺前置', seconds: 9 },
    ]
    const receipt = buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results, exitCode: 1 })
    assert.equal(receipt.timings, undefined, '逐步秒數只有一欄(stepSeconds)')
    assert.deepEqual(receipt.stepSeconds.map((row) => [row.job, row.step, row.part ?? null, row.status]), [['verify-static', 'x', null, 'OK'], ['verify-static', 'x', 'cross', 'FAIL'], ['hooks-linux', 'suite', 'full', 'OK'], ['verify-static', 'y', null, 'OK'], ['verify-static', 'y', null, 'OK']], 'SKIP 與沒量到不列')
    assert.deepEqual(receiptSeconds(receipt), { 'verify-static › x': 2.5, 'verify-static › x(跨包)': 4, 'hooks-linux › suite(全套)': 1092.3, 'verify-static › y': 3 })
    assert.deepEqual(receiptSeconds({ localChecks: receipt }), receiptSeconds(receipt), '草稿(localChecks)同一份')
    assert.equal(receiptSeconds({ steps: 3 }), null, '舊收據沒有 stepSeconds → null')
    // CI 那一半:ciCostSnapshot 真的跑出來的輸出 { basis, runIds, wallMinutes, machineMinutes, jobs }(+ readMergePointCiCost 帶的 attempt)
    const after = ci(1200)
    assert.deepEqual(Object.keys(after).sort(), ['basis', 'jobs', 'machineMinutes', 'runIds', 'wallMinutes'], '量具:夾具就是 ciCostSnapshot 的形狀')
    assert.deepEqual(ledgerCiRound({ [LEDGER_FIELD]: { after } }), { runId: '49488141664', attempt: null, wallSeconds: 1200 })
    assert.deepEqual(ledgerCiRound({ [LEDGER_FIELD]: { after: ci(1200, { attempt: 2, runId: 7 }) } }), { runId: '7', attempt: 2, wallSeconds: 1200 })
    for (const bad of [{}, { after: null }, { after: { ...after, basis: 'previous-merge-point' } }, { after: { ...after, basis: 'main-median' } }, { after: { ...after, runIds: [] } }, { after: { ...after, runIds: ['1', '2'] } }, { after: { ...after, runIds: ['x'] } }, { after: { ...after, wallMinutes: 0 } }, { after: { ...after, wallMinutes: null } }, { after: { ...after, attempt: 0 } }, { after: { ...after, attempt: '1' } }]) {
      assert.equal(ledgerCiRound({ [LEDGER_FIELD]: bad }), null, JSON.stringify(bad).slice(0, 120))
    }
    assert.equal(ledgerCiRound({}), null, '舊的合回點沒有 CI 讀數 → null')
    assert.deepEqual(localSamples([{ 'A › x': 2.5 }, { 'A › x': 3.5, 'A › y': 1 }]), { 'A › x': [2.5, 3.5], 'A › y': [1] })
    assert.deepEqual(localSecondsProblems({ 'A › x': [2.5] }), [])
    assert.ok(localSecondsProblems({ 'A › x': [] }).length && localSecondsProblems(null).length)
    assert.deepEqual(measurementsOf([{ id: 'old', placement: { local: { [K]: [30] }, receipts: 1 } }]).local.size, 0, '舊的 placement 欄不讀(帳本的本機秒數只住 ciCost.local)')
  })
  check('check-placement 常數與正本同一份:合回點帳本路徑 = defense-health MERGE_POINT_LEDGER;共用檔 = merge-point SHARED_DRAFT_FILES', () => {
    assert.equal(PLACEMENT_LEDGER, MERGE_POINT_LEDGER)
    assert.deepEqual([...SHARED_DRAFT_INPUTS].sort(), [...SHARED_DRAFT_FILES].sort())
    assert.deepEqual([...WHOLE_TREE_PREP], ['npm run build-storybook'])
  })
  // runnerUnits:--package 照判定表;完整收據(不帶 --package)= 能跑的全部跑(v18 第一版寫死的交 CI 名單拿掉)
  check('runnerUnits --package:快且只碰本包的跑、慢的 / 沒實測 / 瀏覽器 / 整步跨包交 PR CI;沒有可讀回的 CI → 全部跑;完整收據全部跑', () => {
    const own = 'node scripts/gates/static/hover-instant-invariant.mjs --selftest'
    const shared = 'node scripts/gates/static/backlog-reconcile.mjs auto'
    assert.equal(lineCross(own, { commands: [own] }), null, '量具:這一行只碰本包')
    assert.match(lineCross(shared, { commands: [shared] }), /^讀共用檔 governance\/backlog\/items\.json/, '量具:這一行讀共用檔')
    const P = (name, part) => stepKey('probe', name, part)
    const meas = measurementsOf([merge('m', { [P('快的')]: [5], [P('慢的')]: [5000], [P('瀏覽器')]: [5], [P('整步跨包')]: [5], [P('拆開')]: [5] })])
    const picked = [step('快的', [own]), step('慢的', [own]), step('沒實測', [own]), step('瀏覽器', [own], { browser: true }), step('整步跨包', [own], { wholeReasons: ['共用設定改了(package-lock.json)'] }), step('拆開', [own, shared])]
    const u = runnerUnits(picked, { packageOnly: true, measurements: meas })
    assert.deepEqual(u.map((x) => [x.step, Boolean(x.skip)]), [['快的', false], ['慢的', true], ['沒實測', true], ['瀏覽器', true], ['整步跨包', true], ['拆開(本包的 1 行)', false], ['拆開(跨包的 1 行)', true]])
    assert.match(u[1].skip, /^交 PR CI\(--package\):GitHub 先拿到裁決:本機 5000 秒/)
    assert.deepEqual([u[5], u[6]].map((x) => stepKey(x.job, x.ciStep, x.part)), [P('拆開'), P('拆開', 'cross')], '本包的那筆用這一步的鍵(實測對得上),跨包的另一個鍵(part cross)')
    const noCi = runnerUnits(picked, { packageOnly: true, measurements: measurementsOf([]) })
    assert.ok(noCi.every((x) => !x.skip), '沒有可讀回的 CI → 全部本機(= 完整檢查)')
    const full = runnerUnits(picked)
    assert.ok(full.every((x) => !x.skip) && full.length === 7, '完整收據:能跑的全部跑,同樣拆成本包 / 跨包兩筆(逐步秒數對得上鍵)')
  })
  // 合回點(--merge-point,0.1.0-beta.168 mpstatic):改到的檔對不到的跨包連帶效應(行號位移 / 帳本少一筆 / 待辦沒回寫 / 兩包加起來超過行數上限)。
  // 規格核對必修 1 + 協調者 12-19 判定:只收「掃整個 repo / 讀共用檔」的行、一行一個單位;matrix / CI 專屬環境變數的行不收;沒有逐行樣本交 CI;
  // 整組預算 B = P × CI 中位數(check-placement mergePointBudget)
  const anchors = ['node scripts/gates/static/backlog-reconcile.mjs auto', 'npm run test:owner-claims', 'npm run test:public-surface',
    'node scripts/gates/static/schedule-deferral-gate.mjs --base=origin/main', 'node scripts/gates/static/governance-build-graph.mjs --check', 'npm run test:gate-reachability']
  const TREE = 'bash packages/design-system/ds-canonical/hooks/check_file_size_budget.sh --check-tree < /dev/null'
  const mpOpts = { readText: readRepoText, closureOf: (f) => footprint([f]).closure }
  const mpOld = plan([], steps)
  const mp = mergePointPlan(mpOld, steps, mpOpts)
  const collected = mp.picked.flatMap((s) => (s.mergePointLines ?? []).map((line) => ({ s, line, key: mergePointLineKey(s, line) })))
  check('合回點 --merge-point 收哪幾行:只收「掃整個 repo / 讀共用檔」(含 check_file_size_budget.sh --check-tree)、一行一個單位;matrix / CI 專屬環境變數、瀏覽器、對不出讀什麼的不收;對照:只看改到的檔挑不到', () => {
    const lines = (p) => p.picked.flatMap((s) => s.commands)
    // 0.1.0-beta.168 三個錨(2438fe472 R1 backlog-reconcile、5484a24c3 C6(b) owner-claims、5f2865fe1 帳本 3 筆發版說明涵蓋,現在由 test:public-surface 判)、協調者 12-19 實測必含的另三支、
    // 與 T3「兩包加起來超過檔案行數上限」的 --check-tree —— 清單照 lineCrossKind 算、不手寫,這裡只驗算出來的有包含它們
    for (const line of [...anchors, TREE]) {
      assert.ok(steps.some((s) => s.commands.includes(line)), `量具:真 ci.yml 有「${line}」`)
      assert.ok(!lines(mpOld).includes(line), `對照組:只看改到的檔(合回新產生的變動是空的)挑不到「${line}」`)
      assert.ok(collected.some((c) => c.line === line), `合回點收「${line}」`)
      assert.ok(mp.picked.find((x) => x.commands.includes(line)).reasons.some((r) => r.startsWith(MERGE_POINT_REASON)), `理由寫明輸入是全庫`)
    }
    for (const { s, line } of collected) assert.ok(MERGE_POINT_KINDS.includes(lineCrossKind(line, s, mpOpts)?.kind) && !s.browser && !ciOnlyEnvRefs(line, s).length, `收的每一行都是掃整個 repo / 讀共用檔、不在瀏覽器步驟、不引用 CI 專屬變數:${s.step} :: ${line}`)
    assert.deepEqual(mergePointPlan(mp, steps, mpOpts).picked.flatMap((s) => s.commands), lines(mp), '重算一次不再加(已挑到的行不重複)')
    // --check-tree:.sh 的 `git ls-files -z -- '*.md' > "$LIST"` 認成掃整個 repo(那一類檔)。對照組:改前只看 .mjs / .cjs / .js 的 whole(readsOfLine.whole)
    // 對這一行是空的 —— --check-tree 因此判不跨包、不在合回點清單(上一位實作者 75 行與規格核對 80 行的差在判法)
    const tree = steps.find((s) => s.commands.includes(TREE))
    assert.equal(lineCrossKind(TREE, tree, mpOpts)?.kind, CROSS_KIND.whole)
    assert.match(lineCross(TREE, tree, mpOpts), /check_file_size_budget\.sh 呼叫 git ls-files \*\.md/)
    assert.deepEqual(readsOfLine(TREE).whole, [], '對照組:只認 js 的 whole 判不到')
    assert.deepEqual(readsOfLine(TREE).enumerates.map((e) => e.file), ['packages/design-system/ds-canonical/hooks/check_file_size_budget.sh'])
    // 量具:shell 寫法 `git ls-files -z -- '*.md' > "$LIST"` 讀成「整個 repo 的 .md」(樣式,不是每一個檔)
    assert.deepEqual(wholeRepoScan(`git ls-files -z -- '*.md' > "$TREE_LIST"`), { all: false, patterns: ['*.md'] })
    // matrix / CI 專屬變數:Hook CI replay `--shard="$REPLAY_SHARD"`(REPLAY_SHARD: ${{ matrix.shard }})本機掃整棵樹 1197.8 秒,不是同一個檢查 → 不收
    const replay = steps.find((s) => s.commands.some((c) => c.includes('hook-ci-replay-invariant.mjs --shard=')))
    const replayLine = replay.commands.find((c) => c.includes('hook-ci-replay-invariant.mjs --shard='))
    assert.ok(lineCross(replayLine, replay, mpOpts), '量具:Hook CI replay 那一行是全庫行(不擋的話會收)')
    assert.ok(ciOnlyEnvRefs(replayLine, replay).includes('REPLAY_SHARD'))
    assert.ok(!collected.some((c) => c.line === replayLine), 'Hook CI replay 分片行不收')
    assert.deepEqual(ciOnlyEnvRefs('node a.mjs --x="$X" --y=${Y} --z=$Z', { env: { X: '${{ matrix.x }}', Y: 'literal' }, jobEnv: { Z: '${{ secrets.T }}' } }), ['X', 'Z'], '判定表:值是 ${{ }} 的變數 = 本機沒有值;字面值照帶')
    const shared = 'node scripts/gates/static/backlog-reconcile.mjs auto'
    assert.deepEqual(mergePointLinesOf(step('s', [shared, `${shared} --x="$X"`], { env: { X: '${{ matrix.x }}' } }), [shared, `${shared} --x="$X"`], mpOpts), [shared], '同一步:引用 matrix 變數的那一行不收、其餘照收')
    assert.deepEqual(mergePointLinesOf(step('s', [shared], { env: { NEEDS: '${{ toJSON(needs) }}' } }), [shared], mpOpts), [], 'env 只在 CI 有值(runnerUnits 整步 SKIP)→ 不收')
    assert.deepEqual(mergePointLinesOf(step('s', [shared], { browser: true }), [shared], mpOpts), [], '瀏覽器步驟不收')
    // 對不出讀什麼(tsc / vite …)、讀 Storybook 建置:不收(規格核對必修 1 第 1 點)
    for (const s of steps) for (const line of s.commands) {
      const kind = lineCrossKind(line, s, mpOpts)?.kind
      if (kind === CROSS_KIND.unknown || kind === CROSS_KIND.prep) assert.ok(!collected.some((c) => c.s.job === s.job && c.s.step === s.step && c.line === line), `${kind} 的行不收:${line}`)
    }
    // 一行一個單位:沒有逐行樣本 → 每一行都交 CI(合回點不套「判不了留本機」);鍵 = mergePointLineKey
    const blindMeas = measurementsOf([merge('m', {})])
    const units = runnerUnits(mp.picked, { ...mpOpts, mergePoint: true, measurements: blindMeas })
    for (const { s, line, key } of collected) {
      const u = units.find((x) => x.job === s.job && x.ciStep === s.step && x.part === mergePointPart(line))
      assert.ok(u, `一行一個單位:${line}`)
      assert.equal(stepKey(u.job, u.ciStep, u.part), key)
      assert.ok(u.skip?.startsWith(MERGE_POINT_TO_CI) && /沒有逐行本機樣本/.test(u.skip), `沒有逐行樣本 → 交 CI:${u.skip}`)
    }
    // 對照組:一般判序(classifyStep)對同一個鍵、同一份帳本判本機(2.5「判不了留本機」)—— 合回點交 CI 是 mergePointSelection 在起作用
    assert.equal(classifyStep({ key: collected[0].key }, blindMeas).place, LOCAL, '對照組:一般判序 2.5 會留本機')
    assert.ok(runnerUnits(mp.picked.filter((s) => !s.browser), { ...mpOpts, mergePoint: true, measurements: measurementsOf([]) }).every((u) => !u.skip?.startsWith('交 PR CI')), '沒有可讀回的 CI → 全部本機')
    // 參數
    assert.equal(argProblems(['--merge-point', '--run', '--base=HEAD']), null)
    assert.equal(argProblems(['--merge-point', '--base=HEAD', '--json']), null, '只列也收')
    assert.equal(argProblems(['--merge-point', '--run', '--ledger=x.json']), null)
    assert.equal(argProblems(['--files=a.json,b.mjs', '--merge-point', '--run', '--receipt=r.json']), null, '檔頭寫的合回點用法(--files + --receipt,不帶 --base)要收')
    assert.match(argProblems(['--files=a.json', '--run', '--receipt=r.json']), /要搭 --base/, '不是合回點的 --files + --receipt 照舊要 --base')
    assert.equal(argProblems(['--merge-point', '--run', '--measure-lines', '--base=HEAD']), null)
    assert.match(argProblems(['--merge-point', '--measure-lines']), /--measure-lines 只能跟 --merge-point --run/)
    assert.match(argProblems(['--package', '--run', '--measure-lines']), /--measure-lines 只能跟 --merge-point --run/)
    assert.match(argProblems(['--merge-point', '--package', '--run']), /擇一/)
    assert.match(argProblems(['--merge-point', '--scope']), /--merge-point 只用在/)
  })
  // 預算 B 的判定表:帳本一筆 = ci.firstFailures(agent-token-readback 寫)+ 合回後第一輪 CI 牆鐘(ciCost.after)
  const bm = (id, failures, wall = 1800) => ({ ...merge(id, {}, ci(wall)), ci: { runId: '1', firstReadback: failures === null ? 'success' : 'failure', ...(failures === undefined ? {} : { firstFailures: failures === 'unmeasured' ? { state: 'unmeasured', reason: 'x' } : { state: 'measured', attempt: 1, steps: failures ?? [] } }) } })
  const hitRow = { job: 'verify-static', jobName: 'Verify static', step: 'Focus and drag invariants (static)' }
  const missRow = { job: 'verify-browser-film', jobName: 'Film', step: 'Product film skill real capture (browser)' }
  check('合回點預算 B = P × CI 中位數(判定表):命中 = 首輪紅的步驟是合回點收行的那幾步;沒記這一欄 / 量不到不進分母;job 鍵對不回不算命中;樣本少於門檻 → 沒量到', () => {
    const coll = new Set([stepKey('verify-static', 'Focus and drag invariants (static)')])
    const ten = [bm('h1', [hitRow]), bm('h2', [hitRow, missRow]), ...Array.from({ length: 8 }, (_, i) => bm(`n${i}`, i % 2 ? [missRow] : null))]
    const b = mergePointBudget(ten, coll)
    assert.deepEqual([b.state, b.recorded, b.hits, b.p, b.ciMedianSeconds, b.budgetSeconds], ['measured', 10, ['h1', 'h2'], 0.2, 1800, 360], 'P = 2/10、中位數 1800 秒 → B = 360 秒')
    assert.match(b.why, /B = P 2\/10 × CI 中位數 1800 秒 = 360 秒/)
    // 對照:沒記這一欄(undefined)/ 量不到(unmeasured)的合回點不進分母 —— 不當成綠也不當成紅
    const noisy = [...ten, bm('old', undefined), bm('gone', 'unmeasured')]
    assert.deepEqual([mergePointBudget(noisy, coll).recorded, mergePointBudget(noisy, coll).budgetSeconds], [10, 360])
    // job 鍵對不回(null)不算命中
    assert.deepEqual(mergePointBudget([bm('k', [{ ...hitRow, job: null }]), ...ten.slice(1)], coll).hits, ['h2'])
    // 門檻:9 個 → 沒量到(B null);第 10 個進來 → 量得到
    const nine = mergePointBudget(ten.slice(1), coll)
    assert.deepEqual([nine.state, nine.budgetSeconds], ['unmeasured', null])
    assert.match(nine.why, /9 個,少於門檻 10 個/)
    assert.equal(MERGE_POINT_BUDGET_MIN, 10)
    // 窗:只取最近 MERGE_POINT_BUDGET_WINDOW 個有記這一欄的
    const many = [...Array.from({ length: MERGE_POINT_BUDGET_WINDOW }, (_, i) => bm(`old${i}`, [hitRow])), ...ten]
    assert.equal(mergePointBudget(many, coll).recorded, MERGE_POINT_BUDGET_WINDOW)
    // 中位數從帳本:牆鐘不同 → 取中位數;沒有任何一筆有第一輪 CI 牆鐘 → 沒量到
    assert.equal(mergePointBudget(ten.map((m, i) => (i < 5 ? bm(m.id, m.ci.firstFailures.steps, 600) : m)), coll).ciMedianSeconds, 1200)
    assert.equal(mergePointBudget(ten.map((m) => ({ ...m, [LEDGER_FIELD]: null })), coll).state, 'unmeasured')
  })
  check('每個合回點預期省下的 CI 秒數(判定表):saved 的 P 只算首輪紅的步驟(匯總 job 除外)全在收行的那幾步裡的合回點;只有匯總 job 紅不算;hitSteps = 那幾個合回點紅在哪幾步(匯總 job 不計)', () => {
    const coll = new Set([stepKey('verify-static', 'Focus and drag invariants (static)')])
    const agg = { job: 'verify', jobName: 'Verify', step: 'Every verify job must have succeeded' }
    const ten = [bm('s1', [hitRow, agg]), bm('s2', [hitRow]), bm('mix', [hitRow, missRow, agg]), ...Array.from({ length: 7 }, (_, i) => bm(`n${i}`, i % 2 ? [missRow] : null))]
    const cap = mergePointBudget(ten, coll, { saved: true })
    assert.deepEqual([cap.state, cap.hits, cap.p, cap.budgetSeconds], ['measured', ['s1', 's2'], 0.2, 360], 'P = 2/10(mix 還有別的紅,那一輪照樣要重跑,不算省下)× 1800 秒 = 360 秒')
    assert.match(cap.why, /每個合回點預期省下的 CI 秒數 = P 2\/10/)
    assert.deepEqual(mergePointBudget(ten, coll).hits, ['s1', 's2', 'mix'], '對照:不帶 saved(合回點預算 B)有一步命中就算')
    assert.deepEqual(mergePointBudget([bm('a', [agg]), ...ten.slice(1)], coll, { saved: true }).hits, ['s2'], '只有匯總 job 紅 → 不算省下')
    assert.deepEqual(cap.hitSteps, [[...coll], [...coll]], '匯總 job 不列')
    assert.equal(mergePointBudget(ten.slice(1), coll, { saved: true }).state, 'unmeasured', '樣本少於門檻 → 沒量到(同合回點預算)')
  })
  check('合回點逐行判(判定表):有樣本的照秒數由小到大累加 ≤ B 本機、其餘交 CI;沒樣本交 CI;B 沒量到 → 有樣本的不改判;量測模式全部本機;真 ci.yml:六個錨 + --check-tree 在本機那一側,其餘交 CI', () => {
    const L = (name) => ({ key: stepKey('probe', 's', `全庫行 ${name}`) })
    const meas = measurementsOf([merge('m', { [L('a').key]: [5], [L('b').key]: [100], [L('c').key]: [300], [L('d').key]: [40] })])
    const budget = { state: 'measured', budgetSeconds: 150, why: 'B = 150 秒' }
    const pick = (sel) => [...sel].map(([k, v]) => [k.replace(/^.*全庫行 /, '').replace(/\)$/, ''), v.place])
    assert.deepEqual(pick(mergePointSelection([L('a'), L('b'), L('c'), L('d'), L('e')], meas, budget)), [['a', LOCAL], ['b', LOCAL], ['c', GITHUB], ['d', LOCAL], ['e', GITHUB]], '5 + 40 + 100 = 145 ≤ 150 本機;300 超過;e 沒樣本 → CI')
    assert.match(mergePointSelection([L('c')], meas, budget).get(L('c').key).why, /超過合回點預算/)
    assert.match(mergePointSelection([L('e')], meas, budget).get(L('e').key).why, /沒有逐行本機樣本/)
    // 對照:預算小一點,同一份樣本換邊(判定真的看 B)
    assert.deepEqual(pick(mergePointSelection([L('a'), L('b'), L('d')], meas, { ...budget, budgetSeconds: 50 })), [['a', LOCAL], ['b', GITHUB], ['d', LOCAL]])
    // B 沒量到:有樣本的不改判(留本機),沒樣本的照樣交 CI
    assert.deepEqual(pick(mergePointSelection([L('c'), L('e')], meas, { state: 'unmeasured', why: '少於門檻' })), [['c', LOCAL], ['e', GITHUB]])
    // 量測模式:全部本機;沒有可讀回的 CI:全部本機
    assert.ok([...mergePointSelection([L('c'), L('e')], meas, budget, { measure: true }).values()].every((v) => v.place === LOCAL))
    assert.ok([...mergePointSelection([L('c'), L('e')], measurementsOf([]), budget).values()].every((v) => v.place === LOCAL))
    // 真 ci.yml:六個錨 + --check-tree 給規格核對量到的秒數,其餘每行給 500 秒;B 從帳本形狀算(P 1/10 × 1800 = 180 秒)
    const fast = Object.fromEntries([[anchors[0], 2.5], [anchors[1], 4.6], [anchors[2], 10.5], [anchors[3], 0.2], [anchors[4], 14.6], [anchors[5], 17.8], [TREE, 31]])
    const seconds = Object.fromEntries(collected.map(({ line, key }) => [key, [fast[line] ?? 500]]))
    const real = measurementsOf([merge('m', seconds)])
    const realBudget = mergePointBudget([bm('h', [hitRow]), ...Array.from({ length: 9 }, (_, i) => bm(`n${i}`, null))], mergePointSteps(mp.picked))
    assert.equal(realBudget.budgetSeconds, 180, '量具:Focus and drag 是收行的那幾步之一 → P 1/10')
    const sel = mergePointSelection(collected.map(({ key }) => ({ key })), real, realBudget)
    const units = runnerUnits(mp.picked, { ...mpOpts, mergePoint: true, measurements: real, mergePointPlacement: sel })
    const unitFor = (line) => units.find((u) => u.part === mergePointPart(line))
    for (const line of [...anchors, TREE]) assert.equal(unitFor(line)?.skip ?? null, null, `本機跑「${line}」`)
    for (const { line } of collected.filter((c) => !(c.line in fast))) assert.ok(unitFor(line)?.skip?.startsWith(MERGE_POINT_TO_CI), `其餘交 CI:${line}`)
    const localSeconds = collected.filter((c) => sel.get(c.key).place === LOCAL).reduce((sum, c) => sum + sel.get(c.key).seconds, 0)
    assert.ok(localSeconds <= realBudget.budgetSeconds, `本機逐行秒數合計 ${localSeconds} ≤ B ${realBudget.budgetSeconds}`)
    // Hook CI replay、Storybook(瀏覽器)行、dogfood、tsc 都不在本機:不收,或收了也交 CI
    const local = units.filter((u) => !u.skip).map((u) => u.script).join('\n')
    for (const re of [/hook-ci-replay-invariant\.mjs --shard/, /dogfood-prepublish-verify/, /\btsc\b/]) assert.ok(!re.test(local), `不在本機:${re}`)
    assert.ok(units.filter((u) => u.job.startsWith('verify-browser')).every((u) => u.skip), '瀏覽器 job 不在本機')
  })
  // 全庫靜態檢查哪幾支值得先在本機跑(check-placement localFirstSelection;work-process.md v33)
  const secondsRow = (seconds) => ({ id: 'local', [LEDGER_FIELD]: { after: { basis: 'merge-point-run', runIds: ['50393262551'], wallMinutes: 20.85, machineMinutes: 121.23, jobs: { 'verify-static': 12 } }, before: null, delta: null, local: { receipts: 1, heads: [null], seconds, vsCi: null }, unmeasured: [] } })
  const LIB = 'npm run build:lib', SB = 'npm run build-storybook'
  check('值得先在本機跑哪幾支(判定表):省下的 > 花的(含前置,同一種只算一次)才收;前置算進去就不划算的整組交 CI;省下的只認整步都能先跑的步驟;省多少 / 花多少沒量到 ≠ 不值得;沒有可讀回的 CI → 全部本機', () => {
    const A = stepKey('verify-static', 'A'), B = stepKey('verify-static', 'B')
    const L = (step, name, over = {}) => ({ key: `${step} › 全庫行 ${name}`, step, whole: true, prep: [], ...over })
    const cap = (hitSteps, ciMedianSeconds = 1000) => ({ state: 'measured', recorded: 10, hitSteps, ciMedianSeconds })
    const meas = (seconds) => measurementsOf([secondsRow(seconds)])
    const at = (sel) => [...sel.placement.values()].map((v) => v.place)
    const a1 = L(A, 'a1'), a2 = L(A, 'a2'), b = L(B, 'b')
    const sec = { [a1.key]: 20, [a2.key]: 30, [b.key]: 10 }
    const samples = Object.fromEntries(Object.entries({ ...sec, [prepKey(LIB)]: 28.7, [prepKey(SB)]: 76.5 }).map(([k, v]) => [k, [v]]))
    // A 紅過 1/10 → 省 100 秒 > 花 50 秒 → A 整步先跑;B 沒省到任何一輪 → 交 CI
    const yes = localFirstSelection([a1, a2, b], meas(samples), cap([[A]]))
    assert.deepEqual([yes.state, yes.savedSeconds, yes.costSeconds, yes.prepSeconds, at(yes)], ['worth', 100, 50, 0, [LOCAL, LOCAL, GITHUB]])
    // 對照:同一組,只多了要先建 build-storybook(76.5 秒)→ 花 126.5 秒 > 省 100 秒 → 一支都不收
    const built = [L(A, 'a1', { prep: [SB] }), L(A, 'a2', { prep: [SB] }), b]
    const no = localFirstSelection(built, meas(samples), cap([[A]]))
    assert.deepEqual([no.state, at(no)], ['none', [GITHUB, GITHUB, GITHUB]])
    // 同一種前置只算一次:省 200 秒 → 花 50 + 76.5(不是 +153)
    const twice = localFirstSelection(built, meas(samples), cap([[A], [A]]))
    assert.deepEqual([twice.state, twice.savedSeconds, twice.costSeconds, twice.prepSeconds], ['worth', 200, 126.5, 76.5])
    // 打平不收(只收「多過」):省 50 秒 = 花 50 秒
    assert.equal(localFirstSelection([a1, a2], meas(samples), cap([[A]], 500)).state, 'none')
    // 那一輪另有一步也紅 → 兩步都先跑才省得到;一步在本機跑不了 → 省不到
    const both = localFirstSelection([a1, a2, b], meas(samples), cap([[A, B]]))
    assert.deepEqual([both.state, both.costSeconds, at(both)], ['worth', 60, [LOCAL, LOCAL, LOCAL]])
    assert.equal(localFirstSelection([a1, a2], meas(samples), cap([[A, B]])).state, 'none')
    // 兩組各自都不划算、合起來共用一次前置才划算:各省 100 秒、各花 10~50 + 76.5 秒 → 合計省 200、花 136.5
    const shared = [L(A, 'a1', { prep: [SB] }), L(A, 'a2', { prep: [SB] }), L(B, 'b', { prep: [SB] })]
    const together = localFirstSelection(shared, meas({ ...samples, [b.key]: [40] }), cap([[A], [B]]))
    assert.deepEqual([together.state, together.savedSeconds, together.costSeconds], ['worth', 200, 166.5])
    // 整步只有一部分收得進來 → 紅的可能是沒收的那一行,不算省得到(168 兩個合回點紅在 test:a11y-corpus,先跑的是 check:llms-txt)
    assert.equal(localFirstSelection([L(A, 'a1', { whole: false })], meas(samples), cap([[A]])).state, 'none')
    // 沒量到 ≠ 不值得:行沒有秒數、前置沒有秒數、省多少量不到 → unmeasured,交 CI 並寫缺哪一個
    const { [a2.key]: _a2, ...noLine } = samples
    const { [prepKey(SB)]: _sb, ...noPrep } = samples
    const blindLine = localFirstSelection([a1, a2], meas(noLine), cap([[A]]))
    assert.deepEqual([blindLine.state, at(blindLine)], ['unmeasured', [GITHUB, GITHUB]])
    assert.ok(blindLine.why.includes(a2.key))
    assert.ok(localFirstSelection(built, meas(noPrep), cap([[A]])).why.includes(prepKey(SB)))
    assert.equal(localFirstSelection([a1], meas(samples), { state: 'unmeasured', why: '有記首輪紅步驟的合回點 0 個' }).state, 'unmeasured')
    assert.deepEqual([localFirstSelection([a1, b], measurementsOf([]), cap([[A]])).state, at(localFirstSelection([a1, b], measurementsOf([]), cap([[A]])))], ['no-ci', [LOCAL, LOCAL]])
  })
  check('前置建置的秒數:收據 prepRuns(建成功的)→ 帳本 ciCost.local.seconds 的 prepKey → 挑選時的花費;不當成檢查判本機 / GitHub', () => {
    const row = { job: 'verify-static', step: 's', status: 'OK', seconds: 3 }
    const out = receiptSeconds({ stepSeconds: [row], prepRuns: [{ command: LIB, status: 'OK', seconds: 28.7 }, { command: SB, status: 'FAIL', seconds: 5 }] })
    assert.deepEqual(out, { [stepKey('verify-static', 's')]: 3, [prepKey(LIB)]: 28.7 })
    assert.deepEqual(localSecondsProblems(localSamples([out])), [])
    const merges = [secondsRow({ [prepKey(LIB)]: [28.7] })]
    assert.equal(measurementsOf(merges).local.get(prepKey(LIB)).seconds, 28.7)
    assert.ok(![...timeVerdicts(measurementsOf(merges)).keys()].includes(prepKey(LIB)))
  })
  // 真 ci.yml:有哪一步每一行都收得進來;紅過那一步 → --package 與 --merge-point --cheap-static 都先跑它,其餘交 CI
  const realLines = localFirstLines(mp.picked, steps, mpOpts)
  const wholeSteps = [...new Set(realLines.filter((l) => l.whole).map((l) => l.step))]
  const redAt = (step, wall = 1956) => { const s = steps.find((x) => stepKey(x.job, x.step) === step); return [...Array.from({ length: 10 }, (_, i) => bm(`cap${i}`, i < 1 ? [{ job: s.job, jobName: s.job, step: s.step }, { job: 'verify', jobName: 'Verify', step: 'Every verify job must have succeeded' }] : [missRow], wall)), secondsRow(Object.fromEntries([...realLines.map((l) => [l.key, [2]]), [prepKey(LIB), [28.7]], [prepKey(SB), [76.5]]]))] }
  check('--merge-point --cheap-static 與 --package 用同一套挑法(真 ci.yml):整步收得進來的那一步紅過而且划算 → 兩種模式都先跑它;其餘(部分收的全庫行、改到的檔對應的檢查、hook replay、瀏覽器)交 CI;不划算 → 0 行', () => {
    assert.equal(realLines.length, collected.length, '收的行一行都沒漏')
    for (const l of realLines) { const s = steps.find((x) => stepKey(x.job, x.step) === l.step); assert.equal(l.whole, mergePointLinesOf(s, s.commands, mpOpts).length === s.commands.length, l.step) }
    const target = wholeSteps.find((k) => k.startsWith('container-closed-git › ')), partial = realLines.find((l) => !l.whole).step
    assert.ok(target, `量具:真 ci.yml 有整步收得進來的步驟(${wholeSteps.join('、')})`)
    const ledger = redAt(target), meas = measurementsOf(ledger)
    const sel = localFirstOf(realLines, meas, ledger)
    assert.deepEqual([sel.state, [...sel.placement].filter(([, v]) => v.place === LOCAL).map(([k]) => k)], ['worth', realLines.filter((l) => l.step === target).map((l) => l.key)])
    const own = step('改到的檔對應的檢查', ['node scripts/gates/static/hover-instant-invariant.mjs --selftest'])
    const units = runnerUnits([...mp.picked, own], { ...mpOpts, mergePoint: true, measurements: meas, mergePointPlacement: sel.placement, cheapOnly: true })
    assert.deepEqual([...new Set(units.filter((u) => !u.skip).map((u) => stepKey(u.job, u.ciStep)))], [target])
    assert.ok(units.find((u) => u.step === '改到的檔對應的檢查')?.skip?.includes(CHEAP_ONLY_WHY), '改到的檔對應的檢查交 CI')
    // 檢查一支都沒少:收的每一行都在單位裡(本機跑或標交 CI)
    for (const { line } of collected) assert.ok(units.some((u) => u.part === mergePointPart(line)), `還在:${line}`)
    // --package:同一份帳本、同一步 → 包收據本機跑那一步的全庫行;沒收的照舊交 PR CI
    const s = steps.find((x) => stepKey(x.job, x.step) === target)
    const pkgStep = { ...s, reasons: ['掃整個 repo'], wholeReasons: [] }
    const pkg = localFirstOf(localFirstLines([pkgStep], steps, mpOpts), meas, ledger)
    const pkgUnits = runnerUnits([pkgStep], { ...mpOpts, packageOnly: true, measurements: meas, cheapPlacement: pkg.placement })
    assert.ok(pkgUnits.length > 0 && pkgUnits.every((u) => !u.skip && stepKey(u.job, u.ciStep, u.part) === mergePointLineKey(s, u.script.trim())), '鍵 = 合回點逐行鍵')
    // 對照:只有一部分收得進來的步驟紅過 → 省不到 → 兩種模式都 0 行、包收據交 PR CI
    const ledger2 = redAt(partial), none = localFirstOf(realLines, measurementsOf(ledger2), ledger2)
    assert.deepEqual([none.state, [...none.placement.values()].filter((v) => v.place === LOCAL).length], ['none', 0])
    const p = steps.find((x) => stepKey(x.job, x.step) === partial), pStep = { ...p, reasons: ['x'], wholeReasons: [] }
    const pUnits = runnerUnits([pStep], { ...mpOpts, packageOnly: true, measurements: measurementsOf(ledger2), cheapPlacement: localFirstOf(localFirstLines([pStep], steps, mpOpts), measurementsOf(ledger2), ledger2).placement })
    assert.ok(pUnits.filter((u) => collected.some(({ line }) => u.script.split('\n').includes(line))).every((u) => u.skip?.startsWith(PACKAGE_TO_CI)))
    // 收據 placement 記省多少、花多少
    const placement = receiptPlacement({ ledger: 'governance/merge-points/ledger.json', measurements: meas, localFirst: sel, cheapOnly: true })
    assert.deepEqual([placement.localFirst, placement.cheapOnly], [{ state: 'worth', savedSeconds: 195.6, costSeconds: sel.costSeconds, prepSeconds: sel.prepSeconds }, true])
    assert.deepEqual(Object.keys(receiptPlacement({ ledger: 'x', measurements: meas })).sort(), ['basis', 'blind', 'ciReadable', 'ledger', 'thresholdSeconds'])
    // 參數
    assert.equal(argProblems(['--merge-point', '--run', '--cheap-static', '--base=HEAD']), null)
    assert.match(argProblems(['--merge-point', '--cheap-static']), /--cheap-static 只能跟 --merge-point --run/)
    assert.match(argProblems(['--package', '--run', '--cheap-static']), /--cheap-static 只能跟 --merge-point --run/)
    assert.match(argProblems(['--merge-point', '--run', '--cheap-static', '--measure-lines']), /擇一/)
  })
  check('--cheap-static 一條都沒跑到 → exit 2、印沒量到與取得樣本的指令;兩面:有一條跑到 → 0、有紅 → 1、一般 --merge-point 全部交 CI → 0', () => {
    const row = (status, index) => ({ index, jobName: 'j', step: `s${index}`, status, skip: status === 'SKIP' ? `${MERGE_POINT_TO_CI}沒有逐行本機樣本` : null, why: 'w', logPath: 'l' })
    const cheapRun = (...statuses) => runSummary(statuses.map((s, i) => row(s, i + 1)), { ciReadable: true, cheapOnly: true })
    const none = cheapRun('SKIP', 'SKIP')
    assert.equal(none.exitCode, 2, '全部 SKIP')
    assert.ok(none.lines.some((l) => l.includes(CHEAP_NONE_RAN)))
    for (const flag of ['--measure-lines', '--receipts=']) assert.ok(CHEAP_NONE_RAN.includes(flag), `寫出取得樣本的 ${flag}`)
    assert.equal(argProblems(['--merge-point', '--run', '--measure-lines', '--receipt=x', '--base=HEAD']), null, '提示的那組參數真的收')
    assert.equal(cheapRun().exitCode, 2, '0 步')
    assert.equal(cheapRun('UNMEASURED', 'SKIP').exitCode, 2, '只有沒量到也不算跑過')
    const one = cheapRun('OK', 'SKIP')
    assert.equal(one.exitCode, 0, '對照:有一條跑到')
    assert.ok(!one.lines.some((l) => l.includes(CHEAP_NONE_RAN)))
    assert.equal(cheapRun('FAIL', 'SKIP').exitCode, 1, '對照:有紅照樣 1')
    // 量得到、只是沒有一支划算 → 0 並印「不用先在本機跑」與理由;有沒量到的照樣 2
    const skipAll = runSummary([row('SKIP', 1)], { ciReadable: true, cheapOnly: true, notWorth: '花的不比省的少' })
    assert.deepEqual([skipAll.exitCode, skipAll.lines.some((l) => l.includes(`${NOT_WORTH}:花的不比省的少`)), skipAll.lines.some((l) => l.includes(CHEAP_NONE_RAN))], [0, true, false])
    assert.equal(runSummary([row('UNMEASURED', 1)], { ciReadable: true, cheapOnly: true, notWorth: 'x' }).exitCode, 2)
    assert.equal(runSummary([row('SKIP', 1)], { ciReadable: true }).exitCode, 0, '對照:一般 --merge-point 交 CI 不變')
  })
  check('重檢查排隊清死號(兩面):本工具取的號、號主 kill -0 回 ESRCH → 清;活著或 EPERM → 不清;號名沒有 pid → 判不了、不清;手寫號 pid 不在 → 只提醒一次、不清號不碰鎖;死號排第一而且鎖還是同一把 → 鎖一起還;鎖換過 / 死號不是第一 → 不碰鎖', () => {
    assert.deepEqual(['1797667877-tblb-39286', '3000-ci-steps-42', '1797669310-bl724', '0000000001-install'].map(ticketPid), [39286, 42, null, null])
    const err = (code) => () => { const e = new Error(code); e.code = code; throw e }
    assert.deepEqual([ticketOwnerAlive(1, { kill: () => {} }), ticketOwnerAlive(1, { kill: err('EPERM') }), ticketOwnerAlive(1, { kill: err('ESRCH') }), ticketOwnerAlive(1, { kill: err('EINVAL') })], [true, true, false, true], 'EPERM 算活著、只有 ESRCH 算死、判不了當活著')
    // 真的行程:自己活著;跑完結束的子行程 → ESRCH。子行程跑 `node --version`(印版號就結束),pid 取 spawnSync 回傳的 pid ——
    // 不用 `node -e`:夜間 harness 的原始碼清點(infra/governance/lib/harness-source-inventory.mjs)不准 Node 動態程式碼旗標
    const child = spawnSync(process.execPath, ['--version'], { encoding: 'utf8' })
    assert.equal(child.status, 0, `子行程 node --version 要跑完(結束碼 ${child.status})`)
    assert.ok(Number.isInteger(child.pid) && child.pid > 0, `spawnSync 回傳子行程 pid(實得 ${child.pid})`)
    assert.equal(ticketOwnerAlive(process.pid), true)
    assert.equal(ticketOwnerAlive(child.pid), false, `結束的子行程 ${child.pid} → ESRCH`)
    const fs = (names, lock = true) => {
      const dirs = new Set(names.map((n) => `/q/${n}`))
      let lockId = lock ? 'L1' : null
      return { dirs, io: { list: () => [...dirs].map((d) => d.slice(3)), rmdir: (d) => { if (d === '/lock') { if (!lockId) throw new Error('ENOENT'); lockId = null; return } if (!dirs.delete(d)) throw new Error('ENOENT') }, statLock: () => lockId, setLock: (v) => { lockId = v }, lock: () => lockId, print: () => {} } }
    }
    const dead = new Set([111])
    const alive = (p) => !dead.has(p)
    // 死號排第一、鎖還在(它拿的)→ 號與鎖都清
    let f = fs(['1000-ci-steps-111', '1001-ci-steps-222', '1002-ci-steps-42'])
    assert.deepEqual(reapDeadTickets('/q', '/lock', { ...f.io, alive, self: '1002-ci-steps-42' }), ['1000-ci-steps-111'])
    assert.deepEqual([[...f.dirs].sort(), f.io.lock()], [['/q/1001-ci-steps-222', '/q/1002-ci-steps-42'], null])
    // 對照:號主活著 → 號與鎖都不清
    f = fs(['1000-ci-steps-111', '1001-ci-steps-222'])
    assert.deepEqual(reapDeadTickets('/q', '/lock', { ...f.io, alive: () => true }), [])
    assert.deepEqual([f.dirs.size, f.io.lock()], [2, 'L1'])
    // 號名沒有 pid → 不清;死號不是第一 → 清號、不碰鎖
    f = fs(['1000-bl724', '1001-ci-steps-111'])
    assert.deepEqual(reapDeadTickets('/q', '/lock', { ...f.io, alive }), ['1001-ci-steps-111'])
    assert.deepEqual([[...f.dirs], f.io.lock()], [['/q/1000-bl724'], 'L1'])
    // 清號的同時鎖被換過(別人已經拿到新的一把)→ 不拆
    f = fs(['1000-ci-steps-111'])
    const io2 = { ...f.io, rmdir: (d) => { f.io.rmdir(d); if (d !== '/lock') f.io.setLock('L2') } }
    reapDeadTickets('/q', '/lock', { ...io2, alive })
    assert.equal(f.io.lock(), 'L2', '鎖換過 → 不拆')
    // wp21 核對必修 1(兩面):同樣是 pid 已結束 —— 工具號 → 清;手寫號(一次性 shell 的 $$,持號代理可能還在跑)→ 不清號、不碰鎖,只提醒一次
    assert.deepEqual(['3000-ci-steps-42', '1797669638-tbar-cal-44450', '1000-bl724'].map(isToolTicket), [true, false, false])
    // 一次性行程跑完就結束(等同手寫號那種一次性 shell 的 $$:pid 已不在);pid 取 spawnSync 回傳的 pid ——
    // 不用 `sh -c 'echo $$'`:夜間 harness 的原始碼清點(infra/governance/lib/harness-source-inventory.mjs)不准 shell 字串求值
    const shellPid = spawnSync(process.execPath, ['--version'], { encoding: 'utf8' }).pid
    assert.ok(Number.isInteger(shellPid) && shellPid > 0, `spawnSync 回傳一次性行程的 pid(實得 ${shellPid})`)
    assert.equal(ticketOwnerAlive(shellPid), false, `一次性行程 ${shellPid} 已結束(ESRCH)`)
    const realAlive = (p) => ticketOwnerAlive(p)
    const notes = []
    f = fs([`1000-tbar-cal-${shellPid}`, '1001-ci-steps-222'])
    const warned = new Set()
    const handIo = { ...f.io, print: (s) => notes.push(s), alive: (p) => (p === 222 ? true : realAlive(p)), warned }
    assert.deepEqual(reapDeadTickets('/q', '/lock', handIo), [], '手寫號 pid 不在 → 不清')
    assert.deepEqual([f.dirs.size, f.io.lock()], [2, 'L1'], '手寫號排第一拿著鎖 → 鎖不碰')
    reapDeadTickets('/q', '/lock', handIo)
    assert.equal(notes.length, 1, '同一張手寫號跨輪只提醒一次')
    assert.match(notes[0], /^NOTE 1000-tbar-cal-\d+:號主 pid \d+ 不在了,可能是手寫號用了臨時 shell 的 pid —— 不清號、不碰鎖/)
    f = fs([`1000-ci-steps-${shellPid}`, '1001-ci-steps-222'])
    assert.deepEqual(reapDeadTickets('/q', '/lock', { ...f.io, alive: (p) => (p === 222 ? true : realAlive(p)) }), [`1000-ci-steps-${shellPid}`], '對照:同一個已結束的 pid 換成工具號 → 清')
    assert.equal(f.io.lock(), null, '工具號排第一 → 它留下的鎖一起還')
    // acquireLock:死號排第一佔著鎖 → 清掉後不必等;對照:同一個號主活著 → 要等
    const lockRoot = join(mkdtempSync(join(tmpdir(), 'ci-steps-reap-test-')), 'lock-root2')
    const runAcquire = (aliveFn, held = '0000000001-ci-steps-111') => {
      const dirs = new Set(['/locks/receipt', `/locks/receipt.q/${held}`])
      const map = (d) => d.replace(lockRoot, '/locks')
      let slept = 0
      const release = acquireLock(lockRoot, 'receipt', {
        mkdir: (d) => { d = map(d); if (dirs.has(d)) { const e = new Error('EEXIST'); e.code = 'EEXIST'; throw e } dirs.add(d) },
        rmdir: (d) => { if (!dirs.delete(map(d))) throw new Error('ENOENT') },
        list: (d) => [...dirs].filter((x) => x.startsWith(`${map(d)}/`)).map((x) => x.slice(map(d).length + 1)),
        statLock: (d) => (dirs.has(map(d)) ? 'L1' : null), mtimeMs: () => 0, now: () => 5_000_000, print: () => {}, pid: 42, alive: aliveFn,
        sleep: () => { slept++; if (slept > 2) { dirs.delete('/locks/receipt'); dirs.delete(`/locks/receipt.q/${held}`) } },
      })
      release()
      return slept
    }
    assert.equal(runAcquire((p) => p !== 111), 0, '死號被清、它留下的鎖一起還 → 不必等')
    assert.equal(runAcquire(() => true), 3, '對照:號主活著(或 EPERM)→ 照排隊等它還')
    assert.equal(runAcquire((p) => p !== 111, '0000000001-tbar-cal-111'), 3, '手寫號 pid 不在、拿著鎖 → 不清、照排隊等它還(必修 1)')
  })
  // 閘:ci.yml 每一步都落在本機或 GitHub 其中一邊(兩邊都沒有 → 紅);真 ci.yml 全部步驟 + 合成的反例
  check('閘:真 ci.yml 每一步(--package、有可讀回的 CI、全部列入)都落在本機或 GitHub 其中一邊;反例:分到 GitHub 卻不在 PR 跑 / 分到本機卻跑不了 / 沒分類 → 紅', () => {
    const doc = yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
    const meas = measurementsOf([merge('m', Object.fromEntries(steps.map((s) => [stepKey(s.job, s.step), [1]])))])
    const rows = []
    for (const s of steps) {
      const units = runnerUnits([{ ...s, reasons: ['腳本本身或它 import 的 x'], wholeReasons: [] }], { packageOnly: true, measurements: meas, readText: readRepoText, closureOf: (f) => footprint([f]).closure })
      for (const u of units) rows.push({ key: `${u.jobName} › ${u.step}`, place: u.skip ? GITHUB : LOCAL, runnableLocally: !u.skip, githubRuns: runsOnPullRequest(doc, s), why: u.skip })
    }
    assert.ok(rows.length >= steps.length && steps.length > 100, `量具拿得到資料:${steps.length} 步`)
    assert.deepEqual(placementCoverageProblems(rows), [])
    assert.ok(rows.some((r) => r.place === LOCAL) && rows.some((r) => r.place === GITHUB), '兩邊都有步驟(判定真的在分)')
    const pushOnly = { on: { push: { branches: ['main'] }, pull_request: {} }, jobs: { nightly: { if: "github.event_name == 'push'" } } }
    assert.equal(runsOnPullRequest(pushOnly, { job: 'nightly', if: null }), false)
    assert.equal(runsOnPullRequest({ on: { push: {} }, jobs: { a: {} } }, { job: 'a', if: null }), false, '沒有 pull_request 觸發')
    assert.equal(runsOnPullRequest(doc, steps.find((s) => s.job === 'verify-authority-candidate')), true, "對照:if: github.event_name == 'pull_request' 在 PR 跑")
    const bad = placementCoverageProblems([{ key: 'a', place: GITHUB, githubRuns: false }, { key: 'b', place: LOCAL, runnableLocally: false, why: '含只在 CI 的行' }, { key: 'c', place: undefined }])
    assert.equal(bad.length, 3, bad.join('\n'))
  })
}
// BL-566(0.1.0-beta.167):前置照步驟算 —— 只有讀得到 Storybook 建置產出的行才把 build-storybook 列進前置(兩面:真 ci.yml)
check('stepPrep:真 ci.yml「Verify the shipped Storybook manifest」的清單比對那一行列 build-storybook;同 job 只碰靜態腳本的行不列', () => {
  const manifest = steps.find((s) => s.job === 'verify-static' && s.step === 'Verify the shipped Storybook manifest')
  const focus = steps.find((s) => s.job === 'verify-static' && s.step.startsWith('Focus and drag invariants'))
  const opts = { readText: readRepoText, closureOf: (f) => footprint([f]).closure }
  assert.ok(manifest?.prepEmbedded?.includes('npm run build-storybook'), '量具:那一步真的夾著 build-storybook')
  const diffLine = manifest.commands.find((c) => /ds-story-manifest\.json/.test(c))
  assert.ok(diffLine && stepPrep(manifest, { ...opts, commands: [diffLine] }).includes('npm run build-storybook'), '比對重生清單那一行要建置')
  const staticLine = focus.commands.find((c) => c === 'node scripts/gates/static/hover-instant-invariant.mjs --selftest')
  assert.ok(staticLine, '量具:Focus 那一步真的有這一行')
  assert.ok(!stepPrep(focus, { ...opts, commands: [staticLine] }).includes('npm run build-storybook'), '只碰靜態腳本的行不列 build-storybook')
  assert.ok(stepPrep(focus, { ...opts, commands: [staticLine] }).includes('npm run build:lib'), '整步都是準備的(build:lib)照舊每一行都列')
  assert.ok(stepPrep({ ...focus, prepFixed: undefined }, { ...opts, commands: [staticLine] }).includes('npm run build-storybook'), '對照:舊形狀(沒有 prepFixed)照舊全列')
})
// uses: 步驟簽出的資料夾(trusted / candidate)本機沒有 —— 讀它的步驟 SKIP;同 job 不讀它的照跑;真 ci.yml 解析得出來(兩面 + 量具)
check('runnerUnits:讀 uses: 簽出資料夾的步驟 SKIP,不讀的照跑;env 是 needs / runner.temp 的步驟 SKIP', () => {
  const co = [{ dir: 'trusted', by: 'Checkout protected base(actions/checkout@x,path: trusted)' }]
  const u = runnerUnits([
    step('讀 trusted', ['node trusted/scripts/install.mjs --candidate candidate'], { checkoutDirs: co }),
    step('不讀 trusted', ['node scripts/trustedness.mjs --mode=trusted-ish'], { checkoutDirs: co }),
    step('fan-in', ['node scripts/x.mjs --fan-in'], { env: { CI_NEEDS: '${{ toJSON(needs) }}' } }),
    step('runner.temp', ['npm run setup'], { env: { NPM_CONFIG_USERCONFIG: '${{ runner.temp }}/npmrc' } }),
    step('matrix 值照跑', ['true'], { env: { SHARD: '${{ matrix.shard }}' } }),
  ])
  assert.deepEqual(u.map((x) => Boolean(x.skip)), [true, false, true, true, false])
  assert.match(u[0].skip, /讀 trusted\/,它由同一個 job 的 uses: 步驟「Checkout protected base/)
  assert.match(u[2].skip, /env CI_NEEDS 是只在 CI 有的值/)
  const real = steps.filter((s) => s.job === 'verify-authority-candidate')
  assert.ok(real.length && real.every((s) => ['trusted', 'candidate'].every((d) => s.checkoutDirs.some((c) => c.dir === d))), '真 ci.yml:verify-authority-candidate 每一步都帶 trusted / candidate 兩個簽出資料夾')
})
check('runnerUnits:matrix 那一段照 localCommand 拿掉', () => {
  const u = runnerUnits([step('分片', ['node scripts/gates/browser/layout-body-edges-invariant.mjs --shard="$SHARD"'])])[0]
  assert.equal(u.script, 'node scripts/gates/browser/layout-body-edges-invariant.mjs\n')
})
// BL-639:hooks-linux 拆片後 ci.yml 原文是 `npm run hooks:test -- --shard="$SHARD"`;本機跑法 = 全套那一行,選「只跑改到的那幾支」也要認得它
check('hook 測試那一行:分片寫法照本機跑法認得(拿掉分片與它留下的 --);帶 suite 名的子集、別的指令、分片外還有參數的不算;對照組:舊比法(原文全等)認不得分片寫法', () => {
  const sharded = 'npm run hooks:test -- --shard="$SHARD"'
  assert.equal(localCommand(sharded), HOOK_SUITE_LINE)
  assert.equal(localCommand('npm run hooks:test -- --shard=${{ matrix.shard }}'), HOOK_SUITE_LINE)
  assert.ok(isHookSuiteLine(sharded) && isHookSuiteLine(HOOK_SUITE_LINE))
  for (const other of ['npm run hooks:test -- test_x.sh', 'npm run hooks:testx', 'node x.mjs --shard="$SHARD"', 'npm run hooks:test -- --shard="$SHARD" test_x.sh']) assert.equal(isHookSuiteLine(other), false, other)
  assert.equal(localCommand('node y.mjs --'), 'node y.mjs --', '沒有分片那一段的行原樣不動(行尾的 -- 不拿)')
  assert.equal([sharded].includes(HOOK_SUITE_LINE), false, '對照組:舊比法認不得分片寫法 —— 不改比法,hook 那一步本機會照原文跑全套、選測試失效')
  const u = runnerUnits([step('hook', [sharded])])[0]
  assert.equal(u.script, `${HOOK_SUITE_LINE}\n`, '不選測試時本機照全套跑(不分片)')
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
  const results = runUnits(units, { logDir, root: ROOT, print: (line) => printed.push(line), load: () => 0 })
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
  check('FAIL 那步另印失敗摘要(BL-495):第一行指向全文日誌;OK 那步不印摘要', () => {
    assert.ok(printed.some((l) => /│ ── .*全文 \d+ 行,在 /.test(l) && l.includes(results[0].logPath)), printed.join('\n'))
    assert.ok(!printed.some((l) => /│ ── .*全文/.test(l) && l.includes(results[2].logPath)), printed.join('\n'))
  })
  check('結尾摘要:fails = FAIL 步數、exit code 1、SKIP 逐步列出', () => {
    const { lines, exitCode } = runSummary(results)
    assert.match(lines[0], /^DONE fails=2 ok=3 skipped=1/)
    assert.equal(exitCode, 1)
    assert.ok(lines.some((l) => l.startsWith('  SKIP [4]')))
  })
  check('全部 OK / SKIP → exit code 0', () => assert.equal(runSummary(results.filter((r) => r.status !== 'FAIL')).exitCode, 0))
  // 全庫行讀整個 repo:整合分支基底本來就紅時,每一包的收據都會紅(BL-745;基底 b335bf353 的 audit-spec-deadlinks 帶 4 個死指標那一型)
  check('--package 的全庫行:基底也紅、這一包沒多出失敗 → 基底已紅、沿用(不算 fails,收據列 baseRed);多一條 / 基底綠 / 不是全庫行 → 照舊 FAIL', () => {
    const repo = mkdtempSync(join(logDir, 'base-red-'))
    const sh = (...args) => { const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b' } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim() }
    const commit = (body) => { writeFileSync(join(repo, 'links.txt'), body); sh('add', '-A'); sh('commit', '-q', '--no-verify', '--allow-empty', '-m', 'x'); return sh('rev-parse', 'HEAD') }
    sh('init', '-q')
    const clean = commit('')
    const red = commit('✗ a.md:12 死指標\n')
    const unit = (part) => ({ index: 1, job: 'j', jobName: 'J', step: '死指標', part, prep: [], script: 'cat links.txt; test ! -s links.txt\n', env: {} })
    const run = (base, body, part = '全庫行 1/1') => {
      commit(body)
      const rerunAtBase = baseRerunner(base, { root: repo, print: () => {} })
      try { return runUnits([unit(part)], { logDir: join(repo, '..', 'base-red-log'), root: repo, print: () => {}, load: () => 0, rerunAtBase }) } finally { rerunAtBase.close() }
    }
    const kept = run(red, '✗ a.md:14 死指標\n')
    assert.equal(kept[0].status, 'BASE_RED')
    const summary = runSummary(kept)
    assert.equal(summary.exitCode, 0)
    assert.ok(summary.lines.some((l) => l.includes('基底已紅、沿用 [1]')), summary.lines.join('\n'))
    const receipt = buildReceipt({ base: red, head: sh('rev-parse', 'HEAD'), dirty: false, files: 1, results: kept, exitCode: 0, mode: 'package' })
    assert.deepEqual([receipt.fails, receipt.baseRed], [0, ['[1] J › 死指標']])
    const schema = JSON.parse(readFileSync(join(ROOT, 'scripts/schemas/shared-drafts.schema.json'), 'utf8'))
    assert.ok(new Ajv2020({ strict: false }).compile({ ...schema.$defs.localChecks, $defs: schema.$defs })(receipt), '收據形狀跟草稿 schema 對不上')
    assert.equal(run(red, '✗ a.md:14 死指標\n✗ b.md:3 死指標\n')[0].status, 'FAIL', '這一包多弄紅一條竟然被基底的紅蓋掉')
    // 只有標題帶 ✗、逐筆違規是縮排不帶記號(owner-claims-invariant 那一型):多一筆要紅,只是行號或筆數動不紅
    const listed = commit('✗ 共 1 處\n  引用\n    a.md:12  指到空行\n')
    assert.equal(run(listed, '✗ 共 2 處\n  引用\n    a.md:12  指到空行\n    b.md:3  指到空行\n')[0].status, 'FAIL', '縮排明細多一筆竟然被基底的紅蓋掉')
    assert.equal(run(listed, '✗ 共 1 處\n  引用\n    a.md:14  指到空行\n')[0].status, 'BASE_RED', '同一筆只是行號動了')
    assert.equal(run(clean, '✗ a.md:12 死指標\n')[0].status, 'FAIL', '基底綠、這一包弄紅')
    assert.equal(run(red, '✗ a.md:12 死指標\n', 'cross')[0].status, 'FAIL', '改到的檔對應的檢查不問基底')
    assert.equal(sh('worktree', 'list').split('\n').length, 1, '基底 worktree 沒拆')
  })
  // 基底已紅不得蓋掉這一包新增的:待辦編號是身分、同形狀的行比數量;行號 / 筆數 / 暫存路徑不同照舊沿用
  check('addedFailureLines:另一個待辦編號、同一檔多一處 → 算這一包多出的;只有行號、筆數、暫存路徑不同 → 不算', () => {
    const red = '✗ BL-700 缺出處\n✗ a.mjs:12 死指標\n'
    assert.deepEqual(addedFailureLines('✗ BL-700 缺出處\n✗ BL-701 缺出處\n✗ a.mjs:12 死指標\n', red), ['✗ BL-701 缺出處'])
    assert.deepEqual(addedFailureLines('✗ BL-701 缺出處\n✗ a.mjs:12 死指標\n', red), ['✗ BL-701 缺出處'], '換成另一個編號也是新的')
    assert.deepEqual(addedFailureLines(`${red}✗ a.mjs:88 死指標\n`, red), ['✗ a.mjs:88 死指標'], '同一檔多一處,指名多的那一行')
    assert.deepEqual(addedFailureLines('✗ BL-700 缺出處\n✗ a.mjs:14 死指標\n', red), [], '行號位移')
    assert.deepEqual(addedFailureLines('✗ 共 3 筆 FAIL\n', '✗ 共 2 筆 FAIL\n'), [], '筆數')
    assert.deepEqual(addedFailureLines('✗ /work/repo/scripts/a.mjs:1 壞\n', '✗ /tmp/base-x/repo/scripts/a.mjs:9 壞\n'), [], '暫存路徑')
    assert.deepEqual(addedFailureLines('✗ a.mjs:12 死指標\n', red), [], '這一包修好一條')
  })
  // 收據要驗同一份內容(BL-575;0.1.0-beta.166 install 第五趟收據跑在正在改檔的工作樹上、後段約 80 分鐘作廢):
  // 跑到一半內容變了 → 剩下的步驟不跑(SKIP 寫理由)、changedMidRun 指名第幾步;內容沒變 → 每步照跑(兩面)
  check('runUnits:跑的期間工作樹內容變了 → 剩下的步驟不跑、指名第幾步;沒變 → 照跑', () => {
    const three = runnerUnits([step('一', ['true']), step('二', ['true']), step('三', ['true'])])
    let calls = 0
    const said = []
    const moved = runUnits(three, { logDir: join(logDir, 'moved'), root: ROOT, print: (l) => said.push(l), fingerprint: () => (++calls <= 2 ? 'A' : 'B'), load: () => 0 })
    assert.deepEqual(moved.map((r) => r.status), ['OK', 'OK', 'SKIP'])
    assert.equal(moved.changedMidRun, 2)
    assert.match(moved[2].skip, /工作樹在第 2 步跑完時跟開跑時不同/)
    assert.ok(said.some((l) => l.startsWith('STOP 工作樹在第 2 步')), said.join('\n'))
    assert.equal(runSummary(moved).exitCode, 1, '跑到一半內容變了 → 不算綠')
    const still = runUnits(three, { logDir: join(logDir, 'still'), root: ROOT, print: () => {}, fingerprint: () => 'A', load: () => 0 })
    assert.deepEqual(still.map((r) => r.status), ['OK', 'OK', 'OK'], '對照組:內容沒變 → 每步照跑')
    assert.equal(still.changedMidRun, null)
    assert.equal(runSummary(still).exitCode, 0)
    assert.match(treeFingerprint(ROOT), /^[0-9a-f]{40} [0-9a-f]{64}$/, '量具拿得到資料:真的讀到 HEAD 與未提交改動的雜湊')
  })
  // 規格核對 N2(0.1.0-beta.167):沒被忽略的未追蹤檔也算內容;.gitignore 忽略的、--log-dir 在工作樹裡的不算(兩面,在暫存 repo 裡造)
  check('treeFingerprint:新建 / 改 / 刪沒被忽略的未追蹤檔 → 變;忽略的檔、--log-dir 底下 → 不變', () => {
    const repo = mkdtempSync(join(tmpdir(), 'fp-'))
    try {
      const g = (...a) => { const r = spawnSync('git', a, { cwd: repo, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout }
      g('init', '-q'); g('config', 'user.email', 'probe@example.invalid'); g('config', 'user.name', 'probe')
      writeFileSync(join(repo, '.gitignore'), 'ignored/\n'); writeFileSync(join(repo, 'a.txt'), 'a\n')
      g('add', '.'); g('commit', '-qm', 'base')
      const base = treeFingerprint(repo)
      writeFileSync(join(repo, 'new.mjs'), 'x\n')
      const withNew = treeFingerprint(repo)
      assert.notEqual(withNew, base, '新建沒被忽略的未追蹤檔 → 變')
      writeFileSync(join(repo, 'new.mjs'), 'y\n')
      assert.notEqual(treeFingerprint(repo), withNew, '改未追蹤檔的內容 → 變')
      rmSync(join(repo, 'new.mjs'))
      assert.equal(treeFingerprint(repo), base, '刪掉 → 回到原值')
      for (const dir of ['ignored', 'logs']) mkdirSync(join(repo, dir), { recursive: true }) // 不起子程序:harness 來源清單只收審過的執行檔(mkdir 不在內)
      writeFileSync(join(repo, 'ignored', 'out.json'), '{}\n')
      assert.equal(treeFingerprint(repo), base, '.gitignore 忽略的 → 不變')
      writeFileSync(join(repo, 'logs', '001.log'), 'OK\n')
      assert.equal(treeFingerprint(repo, { exclude: [join(repo, 'logs')] }), base, '--log-dir 在工作樹裡 → 不變')
      assert.notEqual(treeFingerprint(repo), base, '對照組:不排除 logs/ → 變(排除真的有作用)')
    } finally { rmSync(repo, { recursive: true, force: true }) }
  })
  // BL-580(0.1.0-beta.167 placement):高負載記負載、逾時紅標「高負載逾時,低負載單格重跑再判」(照樣 FAIL、exit 1)
  check('runUnits:負載超過核心數 HIGH_LOAD_FACTOR 倍 → 每步記負載;高負載的逾時 = 沒量到(不算過也不算紅);低負載的逾時、高負載的非逾時紅 = 真紅;收據 unmeasuredSteps 帶理由、highLoad 列各步負載、形狀過 schema', () => {
    const mk = (i, script, extra = {}) => ({ index: i, job: 'j', jobName: 'J', step: `s${i}`, cwd: null, env: {}, prep: [], script, skip: null, ...extra })
    const three = [mk(1, 'echo "Error: spawnSync node ETIMEDOUT"; exit 1\n'), mk(2, 'echo fine\n'), mk(3, 'echo "AssertionError: expected 1 to equal 2"; exit 1\n')]
    const said = []
    const high = runUnits(three, { logDir: join(logDir, 'load-high'), root: ROOT, print: (l) => said.push(l), load: () => 20, cores: 8 })
    assert.deepEqual(high.map((r) => [r.status, r.why ?? null, r.load ?? null]), [['UNMEASURED', HIGH_LOAD_TIMEOUT_LABEL, [20, 20]], ['OK', null, [20, 20]], ['FAIL', null, [20, 20]]])
    assert.ok(said.some((l) => l.startsWith('沒量到 [1/3]') && l.includes(`【${HIGH_LOAD_TIMEOUT_LABEL}】`) && l.includes('負載 20→20 / 8 核')), said.join('\n'))
    assert.equal(runSummary(high, { ciReadable: true }).exitCode, 1, '第 3 步是真紅:照樣讓這張收據紅')
    assert.equal(runSummary(high.filter((r) => r.status !== 'FAIL'), { ciReadable: true }).exitCode, 0, '只有沒量到、有可讀回的 CI → 0(交 CI 量)')
    assert.equal(runSummary(high.filter((r) => r.status !== 'FAIL'), { ciReadable: false }).exitCode, 2, '對照:只有沒量到、讀不到 CI → 2(儀器失效,沒有人會量它)')
    assert.ok(runSummary(high, { ciReadable: false }).lines.some((l) => l.includes('沒量到 [1]') && l.includes('要人看')))
    const low = runUnits(three, { logDir: join(logDir, 'load-low'), root: ROOT, print: () => {}, load: () => 16, cores: 8 })
    assert.deepEqual(low.map((r) => [r.status, r.why ?? null, r.load ?? null]), [['FAIL', null, null], ['OK', null, null], ['FAIL', null, null]], '剛好 2 倍不算高負載;低負載的逾時 = 真紅')
    const sha = 'a'.repeat(40)
    const rHigh = buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results: high, exitCode: 1 })
    assert.deepEqual([rHigh.fails, rHigh.unmeasured, rHigh.failed.length], [1, 1, 1])
    assert.ok(rHigh.unmeasuredSteps[0].endsWith(`【${HIGH_LOAD_TIMEOUT_LABEL}】`), JSON.stringify(rHigh.unmeasuredSteps))
    assert.deepEqual(rHigh.highLoad.map((h) => [h.load, h.cores]), [[[20, 20], 8], [[20, 20], 8], [[20, 20], 8]])
    const rLow = buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results: low, exitCode: 1 })
    assert.equal(rLow.highLoad, undefined, '低負載不寫這一欄(舊收據形狀不變)')
    const schema = JSON.parse(readFileSync(join(ROOT, 'scripts/schemas/shared-drafts.schema.json'), 'utf8'))
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile({ ...schema, $ref: '#/$defs/localChecks', properties: undefined, additionalProperties: undefined, type: undefined })
    assert.ok(validate(rHigh), JSON.stringify(validate.errors))
    assert.ok(validate(rLow), JSON.stringify(validate.errors))
    assert.ok(!validate({ ...rHigh, highLoad: [{ step: 'x' }] }), '對照組:highLoad 少欄 → schema 拒收')
  })
  // holistic-review-167 C2:0.1.0-beta.167 cites 紅 5 格、codemod 紅 1 格的日誌原句(逐字取自 /private/tmp/claude/cites-rcpt 那一趟)→ 沒量到;真紅不被吃掉
  check('instrumentFailure 判定表:缺建置 / 本 repo 閘的 INSTRUMENT-FAIL / 沙箱 npm 快取 / 連不出去 / 瀏覽器起不來 → 沒量到;一般斷言、tsc 錯、通過行裡提到 INSTRUMENT-FAIL → 不是', () => {
    const yes = [
      '✗ MISSING-BUILD:找不到 /x/storybook-static/index.json —— 先跑 `npm run build-storybook`(缺前置,不是產品裁決)',
      '❌ packages/design-system/dist 不存在 — 先跑 npm run build:lib(本 gate 設計為 build 後執行)',
      'npm error path /Users/x/.npm/_cacache/tmp/***',
      'Error: getaddrinfo ENOTFOUND registry.npmjs.org',
      "browserType.launch: Executable doesn't exist at /x/chromium",
      '✗ INSTRUMENT-FAIL:讀不到 GitHub(HTTP 403)',
    ]
    for (const line of yes) assert.ok(instrumentFailure(1, `前面的輸出\n${line}\n`), line)
    const no = [
      'AssertionError: expected 1 to equal 2',
      "src/x.ts(3,1): error TS2304: Cannot find name 'y'.",
      '  ✓ 必過 check 指向不存在的 workflow → INSTRUMENT-FAIL exit 2(有無 --check 都一樣)\n✖ BL-457: ENOTEMPTY: directory not empty, rmdir',
    ]
    for (const log of no) assert.equal(instrumentFailure(1, log), null, log)
    assert.equal(instrumentFailure(1, 'Error: spawnSync node ETIMEDOUT', { highLoad: true }), HIGH_LOAD_TIMEOUT_LABEL)
    assert.equal(instrumentFailure(1, 'Error: spawnSync node ETIMEDOUT', { highLoad: false }), null, '低負載的逾時 = 真紅')
    // 同一份日誌還有別的紅行 = 有裁決,照紅(修前:有標記就整步記成沒量到,產品紅不算)
    const [marked, product] = ['✗ INSTRUMENT-FAIL story 開不起來', '✗ dialog @md 底 48,應 16']
    assert.equal(instrumentFailure(1, `${product}\n${marked}`), null, '先產品紅再沒量到')
    assert.equal(instrumentFailure(1, `${marked}\n${product}`), null, '先沒量到再產品紅')
    assert.equal(instrumentFailure(1, [product, ...Array(INSTRUMENT_TAIL + 5).fill('· 說明'), marked].join('\n')), null, '產品紅在最後 30 行之前也算')
    assert.ok(instrumentFailure(1, `▶ node a.mjs\n${product}\n⏱ 3 秒,結束碼 0:node a.mjs\n▶ node b.mjs\n${marked}\n⏱ 3 秒,結束碼 1:node b.mjs\n`), '過了的那一支印的對照組不算')
    assert.equal(instrumentFailure(1, `${product}\n✗ 逾時:600 秒內沒有結束`, { highLoad: true }), null, '高負載的逾時也不替產品紅作保')
    assert.equal(instrumentFailure(1, '✗ 逾時:600 秒內沒有結束', { highLoad: true }), HIGH_LOAD_TIMEOUT_LABEL)
    // 尾端才算:很早出現、後面又有真錯 INSTRUMENT_TAIL 行以上 → 不吃
    assert.equal(instrumentFailure(1, ['MISSING-BUILD 早期警告', ...Array.from({ length: INSTRUMENT_TAIL + 1 }, (_, i) => `AssertionError ${i}`)].join('\n')), null)
  })
  // BL-583:run-all.sh 建不出暫存區就整輪不跑(一支 suite 都沒跑)= 沒量到;一般 hook 測試失敗 = 真紅。
  // 「那一句是誰印的」一起測(M37):從 run-all.sh 原文取那兩行 echo 的字(TMPDIR_PROBE、SUITE_LOG_DIR),展開成實際會印的樣子再判
  check('instrumentFailure:hook 測試 run-all.sh 印「mktemp -d is unusable」(兩處)→ 沒量到;一般 hook 測試失敗的日誌 → 不是', () => {
    const runAll = readFileSync(join(ROOT, 'packages/design-system/ds-canonical/hooks/tests/run-all.sh'), 'utf8')
    const echoes = runAll.split('\n').filter((line) => /echo "❌ mktemp -d is unusable/.test(line))
    assert.equal(echoes.length, 2, `run-all.sh 該有兩處(暫存區試建、摘要日誌資料夾),實際 ${echoes.length} 處 —— 改了字樣,INSTRUMENT_SIGNATURE 要跟著改`)
    for (const echo of echoes) {
      const printed = echo.replace(/^\s*echo "/, '').replace(/" >&2\s*$/, '').replace('${TMPDIR:-unset}', '/tmp/claude-501')
      const log = ['> design-system@0.1.0 hooks:test', '> bash packages/design-system/ds-canonical/hooks/tests/run-all.sh test_x.sh', '✓ hook-test-fixture-guard-invariant:89 處 mktemp -d 全有防護', printed].join('\n')
      assert.match(instrumentFailure(1, log) ?? '', /^儀器量不到:❌ mktemp -d is unusable/, printed)
    }
    const realRed = [
      '▶ test_check_solo_workflow.sh',
      '  ✗ R2 direct push to main should be blocked (exit 0)',
      '❌ test_check_solo_workflow.sh failed',
      '',
      'Failed suites:',
      '  - test_check_solo_workflow.sh',
    ].join('\n')
    assert.equal(instrumentFailure(1, realRed), null, '一般 hook 測試失敗 = 真紅,不吃')
    assert.equal(instrumentFailure(1, '❌ hook tests refused:fix the unguarded mktemp -d listed above first'), null, '沒防護的 mktemp -d 是 hook 測試自己的錯(靜態閘紅),不是沙箱')
  })
  check('runUnits 前置:要前置的步驟前自己跑一次(整張收據共用);前置失敗 → 要它的步驟沒量到、不跑;不要前置的照跑;環境前提缺 → 沒量到', () => {
    const mk = (i, prep, extra = {}) => ({ index: i, job: 'j', jobName: 'J', step: `s${i}`, cwd: null, env: {}, prep, script: 'echo ran\n', skip: null, ...extra })
    const said = []
    const okPrep = runUnits([mk(1, ['true']), mk(2, ['true']), mk(3, [])], { logDir: join(logDir, 'prep-ok'), root: ROOT, print: (l) => said.push(l), autoPrep: ['true'], load: () => 0 })
    assert.equal(okPrep.prepRuns.length, 1, '兩步都要 build:lib → 只建一次')
    assert.deepEqual(okPrep.map((r) => r.status), ['OK', 'OK', 'OK'])
    const failDir = join(logDir, 'prep-fail')
    const failPrep = runUnits([mk(1, ['false-prep']), mk(2, [])], { logDir: failDir, root: ROOT, print: () => {}, autoPrep: ['false-prep'], load: () => 0 })
    assert.deepEqual(failPrep.map((r) => r.status), ['UNMEASURED', 'OK'], '前置失敗:要它的那一步沒量到,不要它的照跑')
    assert.match(failPrep[0].why, /^前置 false-prep 失敗/)
    assert.deepEqual(failPrep.prepRuns.map((r) => [r.command, r.status]), [['false-prep', 'FAIL']])
    const env = runUnits([mk(1, [], { skip: '缺 Playwright 快取,由 CI 判', unmeasured: true }), mk(2, [], { skip: '含只在 CI 的行' })], { logDir: join(logDir, 'prep-env'), root: ROOT, print: () => {}, load: () => 0 })
    assert.deepEqual(env.map((r) => r.status), ['UNMEASURED', 'SKIP'], '環境前提缺 = 沒量到;只在 CI 的行 = SKIP(設計上交 CI)')
    const sha = 'a'.repeat(40)
    const r = buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results: failPrep, exitCode: 0 })
    assert.deepEqual(r.prepRuns, [{ command: 'false-prep', status: 'FAIL', seconds: r.prepRuns[0].seconds }])
  })
  check('isHighLoad / timedOut 判定表:超過核心數 2 倍才算(等於不算、開始或結束任一取樣超過就算);逾時 = SIGTERM / SIGKILL 收掉或日誌寫 ETIMEDOUT / timed out / timeout of N / 逾時,一般斷言失敗不算', () => {
    assert.equal(HIGH_LOAD_FACTOR, 2)
    for (const [range, cores, want] of [[[16, 16], 8, false], [[16.1, 3], 8, true], [[3, 17], 8, true], [[40, 150], 8, true], [[0, 0], 8, false]]) assert.equal(isHighLoad(range, cores), want, JSON.stringify(range))
    for (const [exit, log, want] of [['signal:SIGTERM', '', true], ['signal:SIGKILL', '', true], [1, 'Error: spawnSync bash ETIMEDOUT', true], [1, 'test timed out after 30000ms', true], [1, 'Error: timeout of 2000ms exceeded', true], [1, '子行程逾時(1801 秒)', true], [1, 'AssertionError: expected 1', false], [1, 'timeout-handling test passed\nAssertionError', false], ['signal:SIGINT', '', false]]) assert.equal(timedOut(exit, log), want, `${exit} ${log}`)
  })
  check('acquireLock 排號:先拿號、號碼排第一而且拿到鎖才跑;排在別人後面就等(別人先還才輪到);超過 120 分只印、不拆;還 = 鎖與號都 rmdir(冪等)', () => {
    const dirs = new Set(['/locks/receipt', '/locks/receipt.q/0000000001-install'])
    const said = []
    let clock = 3_000_000
    let tries = 0
    const map = (d) => d.replace(join(logDir, 'lock-root'), '/locks')
    const io = {
      mkdir: (d) => { d = map(d); if (d === '/locks/receipt') tries++; if (dirs.has(d)) { const err = new Error('EEXIST'); err.code = 'EEXIST'; throw err } dirs.add(d) },
      rmdir: (d) => { if (!dirs.delete(map(d))) throw new Error('ENOENT') },
      list: (d) => [...dirs].filter((x) => x.startsWith(`${map(d)}/`)).map((x) => x.slice(map(d).length + 1)),
      mtimeMs: () => 3_000_000 - 119 * 60_000, now: () => clock, print: (l) => said.push(l), waitMs: 60_000, pid: 42,
      // 先到的那包(install)第 3 輪還鎖也還號 → 第 4 輪輪到
      sleep: (ms) => { clock += ms; if (clock >= 3_000_000 + 3 * 60_000) { dirs.delete('/locks/receipt'); dirs.delete('/locks/receipt.q/0000000001-install') } },
    }
    const release = acquireLock(join(logDir, 'lock-root'), 'receipt', io)
    assert.equal(tries, 1, '排在別人後面的那幾輪不去搶鎖(先到先拿);輪到才 mkdir 一次就拿到')
    assert.ok(said[0].startsWith('WAIT receipt 鎖排號 3000-ci-steps-42(排在 0000000001-install 之後'), said[0])
    assert.ok(said.some((l) => l.includes('超過 120 分沒還:不拆,回報協調者')), said.join('\n'))
    assert.ok(said.at(-1).startsWith('GOT  receipt 鎖(等了 3 分)'), said.at(-1))
    assert.ok(dirs.has('/locks/receipt') && dirs.has('/locks/receipt.q/3000-ci-steps-42'), '拿到 = 鎖在我手上、號還在')
    release(); release()
    assert.ok(!dirs.has('/locks/receipt') && !dirs.has('/locks/receipt.q/3000-ci-steps-42'), '還了鎖也還了號;第二次還不報錯')
    // 對照:沒人排、沒人拿 → 不等
    const free = new Set()
    const r2 = acquireLock(join(logDir, 'lock-root'), 'check', { mkdir: (d) => free.add(map(d)), rmdir: (d) => free.delete(map(d)), list: (d) => [...free].filter((x) => x.startsWith(`${map(d)}/`)).map((x) => x.slice(map(d).length + 1)), print: (l) => said.push(l), sleep: () => { throw new Error('不該等') } })
    assert.equal(free.size, 2); r2(); assert.equal(free.size, 0)
  })
  // BL-385(2):收據形狀 = 共用檔草稿 schema 的 $defs/localChecks(生產端與 merge-point 讀的是同一份形狀)
  check('收據:同一批結果 → fails / ok / skipped 與摘要一致,失敗與略過逐步列名;形狀過草稿 schema 的 localChecks', () => {
    const sha = 'a'.repeat(40)
    const r = buildReceipt({ base: sha, head: sha, dirty: false, files: 7, results, exitCode: runSummary(results).exitCode })
    assert.deepEqual([r.tool, r.fails, r.ok, r.skipped, r.steps, r.exitCode], [RECEIPT_TOOL, 2, 3, 1, 6, 1])
    assert.equal(r.failed.length, 2); assert.ok(r.failed[0].startsWith('[1] '), r.failed[0])
    assert.equal(r.skippedSteps.length, 1)
    // 0.1.0-beta.167(S5 + placement):唯一的逐步秒數欄(只列 OK / FAIL;步驟名用 ci.yml 原名、job 用 job 鍵),合回點紀錄拿它對 CI 同一步、判本機 / GitHub
    assert.equal(r.stepSeconds.length, 5)
    assert.ok(r.stepSeconds.every((row) => row.job && row.step && Number.isFinite(row.seconds) && ['OK', 'FAIL'].includes(row.status)), JSON.stringify(r.stepSeconds))
    assert.deepEqual(r.stepSeconds.map((row) => row.step), results.filter((x) => ['OK', 'FAIL'].includes(x.status)).map((x) => x.step))
    const schema = JSON.parse(readFileSync(join(ROOT, 'scripts/schemas/shared-drafts.schema.json'), 'utf8'))
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile({ ...schema, $ref: '#/$defs/localChecks', properties: undefined, additionalProperties: undefined, type: undefined })
    assert.ok(validate(r), JSON.stringify(validate.errors))
    // 對照組:少一欄 / 工具名不對 → schema 拒收(證明上一行的綠不是空驗)
    const { fails, ...noFails } = r
    assert.equal(validate(noFails), false, '少了 fails 仍過 schema —— 量具是空的')
    assert.equal(validate({ ...r, tool: 'my-own-runner' }), false, '工具名不對仍過 schema')
    assert.equal(validate({ ...r, stepSeconds: [{ job: 'lint', step: 'x', seconds: -1, status: 'OK' }] }), false, '負秒數仍過 schema')
    assert.equal(validate({ ...r, stepSeconds: [{ job: 'lint', step: 'x', seconds: 1, status: 'UNMEASURED' }] }), false, '沒量到的步驟進了秒數欄仍過 schema')
    assert.equal(validate({ ...r, stepSeconds: [{ job: 'lint', step: 'x', part: 'own', seconds: 1, status: 'OK' }] }), false, '不認得的 part 仍過 schema')
    // 規格核對必修 6:placement 用 --receipt 寫收據的同一個物件(receiptPlacement,含 blind)組收據 —— 判不了 / 判得了 / 沒有 CI 三種都要過
    // 草稿 schema,也要過 merge-point --check-draft 真的用的 draftShapeProblems;對照:多一個不認得的欄位、blind 值不認得 → 拒收
    const round = ciCostSnapshot(ciJobCost({ runs: [{ id: 1, headSha: sha, doc: { jobs: { a: { name: 'A' } } }, jobs: [{ name: 'A', created_at: '2026-12-15T03:00:00Z', started_at: '2026-12-15T03:00:00Z', completed_at: '2026-12-15T03:19:00Z', conclusion: 'success' }] }], catches: null }), { basis: 'merge-point-run', runIds: ['1'] })
    const local = { receipts: 1, heads: [sha], seconds: { [stepKey('a', 'x')]: [3] }, vsCi: null, unmeasured: [] }
    const placements = [measurementsOf([{ id: 'm', [LEDGER_FIELD]: { after: round } }]), measurementsOf([{ id: 'm', [LEDGER_FIELD]: { after: round, local } }]), measurementsOf([])].map((measurements) => receiptPlacement({ ledger: PLACEMENT_LEDGER, measurements }))
    assert.deepEqual(placements.map((p) => p.blind), [['local'], [], []], '量具:真的有一張是判不了(blind 非空)')
    for (const placement of placements) {
      const withPlacement = buildReceipt({ base: sha, head: sha, dirty: false, files: 7, results, exitCode: runSummary(results).exitCode, mode: 'package', placement })
      assert.ok(validate(withPlacement), JSON.stringify(validate.errors))
      assert.deepEqual(draftShapeProblems({ localChecks: withPlacement }, 'placement'), [], 'merge-point --check-draft 收這張收據')
    }
    assert.equal(validate({ ...r, placement: { ...placements[0], extra: 1 } }), false, 'placement 多一個不認得的欄位仍過 schema')
    assert.match(draftShapeProblems({ localChecks: { ...r, placement: { ...placements[0], extra: 1 } } }, 'placement').join('\n'), /localChecks\/placement:不認得的欄位「extra」/)
    assert.equal(validate({ ...r, placement: { ...placements[0], blind: ['sandbox'] } }), false, 'blind 值不認得仍過 schema')
    assert.deepEqual([...schema.$defs.localChecks.properties.placement.properties.blind.items.enum].sort(), Object.keys(PLACEMENT_BLIND).sort(), 'schema 的 blind 值 = check-placement PLACEMENT_BLIND 的鍵')
    assert.ok(validate({ ...r, stepSeconds: [{ job: 'lint', step: 'x', part: 'cross', seconds: 1, status: 'OK' }] }), '跨包那幾行(part cross)要收')
    assert.equal(validate({ ...r, timings: [] }), false, '第二個逐步秒數欄(timings)仍過 schema')
    const { stepSeconds, ...oldReceipt } = r
    assert.ok(validate(oldReceipt), '0.1.0-beta.167 之前的收據(沒有 stepSeconds)仍要收')
  })
  // 環境前提(BL-385(2) 追加):步驟需要的前提 × 這台機器的事實 → SKIP「由 CI 判」;前提成立照跑,真紅仍是 FAIL(兩面)
  // 特徵全文用片段拼:本檔自己不得含特徵全文(本檔被別的步驟跑到時,不能讓那一步被誤判成需要前提)
  const STDERR_ASSERT = ['assert.equal(r.std', "err, '')"].join('')
  const CA_READ = ["require('node:tls').getCA", "Certificates('system')"].join('')
  const SETUP_ON_TREE = ['await runGovernance', 'Setup({ root: process.cwd(), runner })'].join('')
  const SETUP_ON_TMP = ['await runGovernance', 'Setup({ root: tmpRoot, runner })'].join('')
  const NM_CHECK = ["throw new Error('preexisting node_modules ", "must be one real directory')"].join('')
  const PW_CHECK = ["if (env.GOVERNANCE_BROWSER_REQUIRED === '1' && !", 'isolation.playwrightRuntime) throw x'].join('')
  const files = {
    't/stderr-ca.mjs': STDERR_ASSERT, 'lib/ca.mjs': CA_READ,
    't/stderr-only.mjs': STDERR_ASSERT,
    't/ca-only.mjs': 'const x = 1',
    't/setup-tree.mjs': SETUP_ON_TREE, 't/setup-tmp.mjs': SETUP_ON_TMP, 'lib/setup.mjs': NM_CHECK,
    't/harness.mjs': PW_CHECK,
    'scripts/x-setup-tree.mjs': SETUP_ON_TREE,
  }
  const closures = { 't/stderr-ca.mjs': ['t/stderr-ca.mjs', 'lib/ca.mjs'], 't/stderr-only.mjs': ['t/stderr-only.mjs'], 't/ca-only.mjs': ['t/ca-only.mjs', 'lib/ca.mjs'],
    't/setup-tree.mjs': ['t/setup-tree.mjs', 'lib/setup.mjs'], 't/setup-tmp.mjs': ['t/setup-tmp.mjs', 'lib/setup.mjs'], 't/harness.mjs': ['t/harness.mjs'], 'scripts/x-setup-tree.mjs': ['scripts/x-setup-tree.mjs', 'lib/setup.mjs'] }
  const io = { readText: (f) => files[f] ?? '', closureOf: (f) => closures[f] ?? [f] }
  const keys = (scripts, browser = false) => envPrereqNeeds({ scripts, browser, ...io }).map((n) => n.key)
  check('envPrereqNeeds 判定表:(a) 斷言 stderr 為空且閉包讀系統憑證庫 / (b) 對工作樹本身跑 setup 且閉包有 node_modules 檢查 / (c) 必需瀏覽器 job 且閉包要 lock 的 Playwright;缺一半都不算', () => {
    assert.deepEqual(keys(['t/stderr-ca.mjs']), ['stderr-clean'])
    assert.deepEqual(keys(['t/stderr-only.mjs']), [], '只斷言 stderr 為空、不讀憑證庫 → 不受那一句污染,照跑')
    assert.deepEqual(keys(['t/ca-only.mjs']), [], '讀憑證庫但不斷言 stderr → 照跑')
    assert.deepEqual(keys(['t/setup-tree.mjs']), ['real-node-modules'])
    assert.deepEqual(keys(['t/setup-tmp.mjs']), [], '在臨時資料夾跑 setup → 不看工作樹的 node_modules,照跑')
    assert.deepEqual(keys(['t/harness.mjs'], true), ['playwright-lock-runtime'])
    assert.deepEqual(keys(['t/harness.mjs'], false), [], '不是必需瀏覽器的 job → 照跑')
  })
  check('stderrOnlyTrustNoise:只認那一句完整格式;空的、混了別的行、格式不同都不認', () => {
    const line = 'ERROR: failed to copy trust settings of system certificate-25291'
    assert.equal(stderrOnlyTrustNoise(`${line}\n${line}\n`), true)
    assert.equal(stderrOnlyTrustNoise(''), false)
    assert.equal(stderrOnlyTrustNoise(`${line}\nWarning: something else\n`), false)
    assert.equal(stderrOnlyTrustNoise('ERROR: failed to copy trust settings of system certificate\n'), false)
  })
  check('envPrereqSkip:前提不成立 → 理由寫缺什麼與「由 CI 判」;成立或沒量到 → null', () => {
    const needs = [{ key: 'real-node-modules', file: 't/setup-tree.mjs' }]
    assert.match(envPrereqSkip(needs, { 'real-node-modules': false }), /^環境前提不成立:工作樹的 node_modules 是捷徑.*t\/setup-tree\.mjs.*由 CI 判$/)
    assert.equal(envPrereqSkip(needs, { 'real-node-modules': true }), null)
    assert.equal(envPrereqSkip(needs, {}), null, '沒量到 ≠ 不成立:照跑')
  })
  {
    // M8:(c) 探針自己丟錯 = 沒量到 → 照跑不 SKIP(與 (b) 同一種處理);量到「沒有」才 SKIP。測真的 probeLocalEnvironment(值是誰算的一起測)
    const needsC = [{ key: 'playwright-lock-runtime', file: 't/harness.mjs' }]
    const thrown = await probeLocalEnvironment(ROOT, { loadPlaywrightRuntime: () => { throw new Error('探針壞了') } })
    const rejected = await probeLocalEnvironment(ROOT, { loadPlaywrightRuntime: async () => { throw new Error('探針壞了') } })
    const absent = await probeLocalEnvironment(ROOT, { loadPlaywrightRuntime: () => null })
    const present = await probeLocalEnvironment(ROOT, { loadPlaywrightRuntime: () => ({ executablePath: '/x' }) })
    check('probeLocalEnvironment (c):探針丟錯(同步或 reject)→ undefined、照跑不 SKIP、印「沒量到」;回 null → false、SKIP;回 runtime → true、照跑', () => {
      for (const facts of [thrown, rejected]) {
        assert.equal(facts['playwright-lock-runtime'], undefined, '探針丟錯不得記成「前提不成立」')
        assert.equal(envPrereqSkip(needsC, facts), null, '沒量到 → 照跑')
      }
      assert.match(envFactLabel(thrown['playwright-lock-runtime']), /^沒量到/)
      assert.equal(absent['playwright-lock-runtime'], false)
      assert.match(envPrereqSkip(needsC, absent) ?? '', /^環境前提不成立:.*由 CI 判$/, '對照組:量到沒有 → 仍 SKIP')
      assert.equal(present['playwright-lock-runtime'], true)
      assert.equal(envPrereqSkip(needsC, present), null)
    })
  }
  check('directScriptsOf:`node --test a b` 每一支都收、npm run 別名遞迴展開(真 package.json 的 test:setup-governance)', () => {
    assert.deepEqual(directScriptsOf(['node --test scripts/a.mjs scripts/b.mjs']), ['scripts/a.mjs', 'scripts/b.mjs'])
    assert.ok(directScriptsOf(['npm run --silent test:setup-governance']).includes('scripts/tests/test-setup-governance.mjs'), '量具拿得到資料:別名第二支也收')
  })
  {
    // 同一步、同一個會紅的指令:前提不成立 → SKIP;前提成立 → 照跑,真紅仍是 FAIL(SKIP 不吃掉真紅);不需要前提的步驟環境壞了也照跑
    const envStep = (name, commands) => step(name, commands, { scripts: [] })
    const picked2 = [envStep('需要 (b) 且會紅', ['node --test scripts/x-setup-tree.mjs || true', 'false']), envStep('不需要前提', ['true'])]
    const opts = (facts) => ({ envFacts: facts, ...io })
    const broken = runnerUnits(picked2, opts({ 'stderr-clean': false, 'real-node-modules': false, 'playwright-lock-runtime': false }))
    const fine = runnerUnits(picked2, opts({ 'stderr-clean': true, 'real-node-modules': true, 'playwright-lock-runtime': true }))
    check('runnerUnits:前提不成立 → SKIP 寫「環境前提不成立 … 由 CI 判」;不需要前提的步驟照跑', () => {
      assert.match(broken[0].skip ?? '', /^環境前提不成立:.*由 CI 判$/)
      assert.equal(broken[1].skip, null)
    })
    const ran = runUnits(fine, { logDir, root: ROOT, print: () => {}, load: () => 0 })
    check('runnerUnits + runUnits:前提成立 → 照跑,同一步的真紅仍是 FAIL', () => {
      assert.equal(fine[0].skip, null)
      assert.equal(ran[0].status, 'FAIL')
      assert.equal(ran[1].status, 'OK')
    })
  }
} finally {
  rmSync(logDir, { recursive: true, force: true })
}
// 參數:--run 與 --json 不並用;--job / --log-dir 只跟 --run;舊參數照舊
for (const [list, bad] of [
  [['--files=a', '--run', '--job=verify-static'], false],
  [['--run', '--log-dir=/tmp/x'], false],
  [['--run', '--lock-dir=/tmp/x'], false],
  [['--lock-dir=/tmp/x'], true],
  [['--run', '--json'], true],
  [['--job=verify-static'], true],
  [['--log-dir=/tmp/x'], true],
  [['--run', '--run'], true],
  [['--job', 'verify-static', '--run'], true],
  // BL-385(2):--receipt 只跟 --run、要搭 --base、不跟 --job(只跑幾個 job 不是整包)
  [['--base=abc', '--run', '--receipt=/tmp/r.json'], false],
  [['--run', '--receipt=/tmp/r.json'], true],
  [['--base=abc', '--receipt=/tmp/r.json'], true],
  [['--base=abc', '--run', '--job=verify-static', '--receipt=/tmp/r.json'], true],
  // relflow 合回後 FLAGS 兩邊都收:--package(只跟 --run)、--ledger(只跟 --package)、--pre-merge(只跟 --scope);拿掉任一個這幾格就紅
  [['--run', '--package'], false],
  [['--package'], true],
  [['--run', '--package', '--ledger=/tmp/l.json'], false],
  [['--run', '--no-ci'], false],
  [['--run', '--no-ci', '--merge-point', '--cheap-static'], false],
  [['--no-ci'], true],
  [['--no-ci', '--scope', '--ci'], true],
  [['--run', '--ledger=/tmp/l.json'], true],
  [['--scope', '--pre-merge'], false],
  [['--pre-merge'], true],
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
      { id: 'core', storybook: 'absent', memberTimeoutMs: 2000, memberTimeoutOverrides: [{ path: 'scripts/test-slow-gate.mjs', timeoutMs: 5000 }], members: ['scripts/test-night-gate.mjs', 'scripts/test-pr-gate.mjs', 'scripts/test-slow-gate.mjs'] },
      { id: 'browser-1', storybook: 'lane-build', memberTimeoutMs: 2000, memberTimeoutOverrides: [], members: ['scripts/test-browser-gate.mjs'] },
    ] },
  }
  const doc = { jobs: { j: { steps: [{ run: 'node scripts/test-in-pr.mjs\nnpm run --silent alias:x' }] } } }
  const text = expandedCiCommandText(doc, { 'alias:x': 'node scripts/test-via-alias.mjs' })
  const got = nightlyHarnessCandidates({ inventory, nightlyOnlyPairs: ['night-gate', 'browser-gate'], ciCommandText: text }).map((c) => `${c.path}@${c.part}`)
  check('候選:逐支 suite 成員 + direct + core lane 單支預算放得進 PR 的(含 nightlyOnly);整包 suite / 建置 lane / 單支預算超過 lane 預設 / PR 已點名(含 npm 別名)不算', () => assert.deepEqual(got, [
    'infra/governance/test/b.test.mjs@members-suite', 'scripts/test-a.mjs@members-suite', 'scripts/test-direct.mjs@direct', 'scripts/test-night-gate.mjs@gate-meta core', 'scripts/test-pr-gate.mjs@gate-meta core',
  ]))
  // 2027-01-02:同一支閘的現況與自測 PR 已經直接跑了,夜間那一格不再跑第二次(以前同一個紅印在兩個 job)
  check('兩面 PR 都直接跑了就不挑:現況行 + --selftest 行、或自測第一格就是現行原始碼;對照組:少任何一行、帶別的參數、後面接 | 或 ||、測試檔還驗別的 → 照挑', () => {
    const G = 'scripts/gates/static/x-invariant.mjs'
    const H = 'scripts/gates/static/y-invariant.mjs'
    const T = 'scripts/tests/gates/static/test-x-invariant.mjs'
    const shared = (...gates) => ['#!/usr/bin/env node', '// 說明', "import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'", '', ...gates.map((g) => `runGateSelftestMeta('${g}')`)].join('\n')
    const both = `npm run a node ${G} && node ${G} --selftest`
    const first = `${SELFTEST_BASELINE_MARK})`
    const picked = (ci, path, files = {}) => !ranInCi(ci, path, (p) => files[p] ?? '')
    assert.deepEqual([
      picked(both, G), picked(`node ${G} --selftest`, G, { [G]: first }), picked(both, T, { [T]: shared(G) }), picked(`${both}\nnode ${H} --selftest`, T, { [T]: shared(G, H), [H]: first }),
    ], [false, false, false, false], '兩面都有卻還挑')
    assert.deepEqual([
      picked(`node ${G}`, G), picked(`node ${G} --selftest`, G), picked(`node ${G} --quick && node ${G} --selftest`, G), picked(`node ${G} && node ${G} --selftest --only=a`, G),
      picked(`node ${G} || true\nnode ${G} --selftest`, G), picked(`node ${G}\nnode ${G} --selftest | tail -1`, G), picked(both, T, { [T]: shared(G, H) }), picked(both, T, { [T]: `${shared(G)}\nassert.ok(1)` }),
    ], Array(8).fill(true), '少一面卻不挑')
  })
  // BL-743(0.1.0-beta.168):core lane 不再只收 nightlyOnlyPairs —— 閘的紅面在 PR 跑(--selftest),它的配對 meta-test 仍只在夜間跑(38c6e99db)
  check('BL-743:單支預算超過 lane 預設的 core 成員留夜間(對照組:跟 test-pr-gate 同 lane、同樣不在 nightlyOnlyPairs,只差預算)—— 不是候選,在留夜間清單(nightlyOnlyRemainder)附由 inventory 算出的理由;NIGHTLY_ONLY 的照它自己的理由列', () => {
    assert.ok(!got.some((c) => c.startsWith('scripts/test-slow-gate.mjs')))
    const rest = nightlyOnlyRemainder({ inventory, nightlyOnlyPairs: ['night-gate', 'browser-gate'], ciCommandText: text, exclusions: [{ path: 'scripts/test-a.mjs', reason: '手寫理由' }] })
    assert.deepEqual(rest.map((r) => r.path), ['scripts/test-a.mjs', 'scripts/test-browser-gate.mjs', 'scripts/test-slow-gate.mjs'])
    assert.equal(rest[0].reason, '手寫理由')
    assert.match(rest[2].reason, /單支預算 5 秒超過預設 2 秒/)
    assert.ok(coreLaneFitsPr({ memberTimeoutMs: 2000 }, 2000) && !coreLaneFitsPr({ memberTimeoutMs: 2000 }, 2001), '界線:等於預設放得進,多 1 毫秒就放不進')
  })
  // 2026-12-24:core 拆成 core 與 core-2 起那幾段平行跑。拆出去的那幾支仍是不建 Storybook 的 lane:預算放得進 PR 的照樣是候選、放不進的理由照樣是預算
  check('core 拆成幾段:拆出去的 lane 照宣告的 storybook 認,不照名字 —— 預設預算的成員仍是候選、超過預設的留夜間且理由是預算;對照組:同一條 lane 宣告成 lane-build → 不是候選、理由是要先建 Storybook', () => {
    const lane = (storybook) => ({ id: 'core-2', storybook, memberTimeoutMs: 2000, memberTimeoutOverrides: [{ path: 'scripts/test-split-slow.mjs', timeoutMs: 5000 }], members: ['scripts/test-split-fast.mjs', 'scripts/test-split-slow.mjs'] })
    const of = (storybook) => {
      const args = { inventory: { suites: [], direct: [], pairedMeta: { lanes: [inventory.pairedMeta.lanes[0], lane(storybook)] } }, nightlyOnlyPairs: [], ciCommandText: '', exclusions: [] }
      return {
        picked: nightlyHarnessCandidates(args).filter((c) => c.path.includes('split')).map((c) => `${c.path}@${c.part}`),
        nightly: Object.fromEntries(nightlyOnlyRemainder(args).filter((r) => r.path.includes('split')).map((r) => [r.path, r.reason])),
      }
    }
    const split = of('absent')
    assert.deepEqual(split.picked, ['scripts/test-split-fast.mjs@gate-meta core-2'])
    assert.deepEqual(Object.keys(split.nightly), ['scripts/test-split-slow.mjs'])
    assert.match(split.nightly['scripts/test-split-slow.mjs'], /^core-2 lane 單支預算 5 秒超過預設 2 秒/)
    const built = of('lane-build')
    assert.deepEqual(built.picked, [])
    assert.deepEqual(Object.keys(built.nightly), ['scripts/test-split-fast.mjs', 'scripts/test-split-slow.mjs'])
    for (const reason of Object.values(built.nightly)) assert.match(reason, /^core-2 lane 成員\(storybook: lane-build\)/)
  })
  // 2026-12-20 規格核對必修 2:瀏覽器 lane 1–6 的 116 支 meta-test 以前 PR 不跑、被碰到也不提醒 —— 改成全部進留夜間清單,碰到就點名(PR 跑的支數不變)
  check('BL-743 判定表(瀏覽器 lane):成員不是候選、在留夜間清單附 lane 理由;改到它閉包裡的檔 → 點名;ci.yml 已點名的不列;對照組:修前的留夜間清單(只算 NIGHTLY_ONLY + core 超預算)點名不到、改閉包外的檔不點名', () => {
    const lanes = [inventory.pairedMeta.lanes[0], { id: 'browser-2', storybook: 'lane-build', memberTimeoutMs: 2000, memberTimeoutOverrides: [], members: ['scripts/test-browser-lane.mjs', 'scripts/test-browser-in-pr.mjs'] }]
    const inv = { ...inventory, pairedMeta: { lanes } }
    const ciText = `${text}\nnode scripts/test-browser-in-pr.mjs`
    const args = { inventory: inv, nightlyOnlyPairs: ['night-gate'], ciCommandText: ciText, exclusions: [] }
    const rest = nightlyOnlyRemainder(args)
    const lane = rest.find((r) => r.path === 'scripts/test-browser-lane.mjs')
    assert.match(lane?.reason ?? '', /^browser-2 lane 成員\(storybook: lane-build\)/, JSON.stringify(rest))
    assert.ok(!rest.some((r) => r.path === 'scripts/test-browser-in-pr.mjs'), 'ci.yml 已點名的瀏覽器 lane 成員不該列')
    assert.ok(!nightlyHarnessCandidates(args).some((c) => c.path === 'scripts/test-browser-lane.mjs'), '瀏覽器 lane 成員不該是候選(PR 不多跑)')
    const closureOf = (p) => (p === 'scripts/test-browser-lane.mjs' ? ['scripts/test-browser-lane.mjs', 'scripts/lib/browser-probe.mjs'] : [p])
    const spawnedOf = () => new Set()
    assert.deepEqual(selectNightlyHarness(['scripts/lib/browser-probe.mjs'], rest, { closureOf, spawnedOf }).map((p) => p.path), ['scripts/test-browser-lane.mjs'])
    assert.deepEqual(selectNightlyHarness(['README.md'], rest, { closureOf, spawnedOf }), [], '改閉包外的檔不該點名')
    const before = nightlyOnlyRemainder({ ...args, inventory: { ...inv, pairedMeta: { lanes: lanes.filter((l) => l.id === 'core') } } })
    assert.deepEqual(selectNightlyHarness(['scripts/lib/browser-probe.mjs'], before, { closureOf, spawnedOf }), [], '對照組(修前只算 core lane)竟然點名到')
  })
  check('BL-743:nightlyOnlyPairs 點名的不論預算都收(BL-291 原規則不變)', () => {
    const slowPair = { ...inventory, pairedMeta: { lanes: [{ ...inventory.pairedMeta.lanes[0], memberTimeoutOverrides: [{ path: 'scripts/test-night-gate.mjs', timeoutMs: 9000 }] }] } }
    assert.ok(nightlyHarnessCandidates({ inventory: slowPair, nightlyOnlyPairs: ['night-gate'], ciCommandText: text }).some((c) => c.path === 'scripts/test-night-gate.mjs' && c.timeoutMs === 9000))
  })
  check('排除清單:名單裡的拿掉;名單外的新成員預設是候選', () => {
    const withNew = { ...inventory, suites: [{ ...inventory.suites[0], members: [...inventory.suites[0].members, 'scripts/test-brand-new.mjs'] }, inventory.suites[1]] }
    const paths = nightlyHarnessCandidates({ inventory: withNew, nightlyOnlyPairs: ['night-gate'], ciCommandText: text, exclusions: [{ path: 'scripts/test-a.mjs', reason: 'x' }] }).map((c) => c.path)
    assert.ok(!paths.includes('scripts/test-a.mjs'), '名單裡的沒拿掉')
    assert.ok(paths.includes('scripts/test-brand-new.mjs'), '名單外的新成員沒成為候選')
  })
  // 成員是閘自己(沒有另寫測試檔,經共用跑法跑現況與對照組):它的檔名在 ci.yml 出現多半只是跑現況,不能當成「PR 已經跑過對照組」
  const OWN = 'scripts/gates/static/own-selftest-invariant.mjs'
  const SHARED = 'scripts/lib/gate-selftest-meta.mjs'
  check('成員是閘自己:ci.yml 只跑它的現況、只帶 --selftest、或共用跑法點名的是別支 → 照樣是候選(瀏覽器 lane:照樣留夜間);共用跑法點名它 → PR 已跑,都不列', () => {
    const lists = (id, ciCommandText) => {
      const args = { inventory: { suites: [], direct: [], pairedMeta: { lanes: [{ id, storybook: id === 'core' ? 'absent' : 'lane-build', memberTimeoutMs: 2000, memberTimeoutOverrides: [], members: [OWN] }] } }, nightlyOnlyPairs: [], ciCommandText, exclusions: [] }
      return [nightlyHarnessCandidates(args), nightlyOnlyRemainder(args)].map((list) => list.map((c) => c.path))
    }
    for (const line of ['', `node ${OWN}`, `node ${OWN} --selftest`, `node ${SHARED} scripts/gates/static/other-invariant.mjs`]) {
      assert.deepEqual(lists('core', line), [[OWN], []], line)
      assert.deepEqual(lists('browser-2', line), [[], [OWN]], line)
    }
    for (const id of ['core', 'browser-2']) assert.deepEqual(lists(id, `node ${SHARED} ${OWN}`), [[], []], id)
  })
  check('成員是閘自己:nightlyOnlyPairs 點名的不論預算都收(配對名對得到閘的檔名);沒點名又超過預設預算 → 留夜間', () => {
    const lane = { id: 'core', storybook: 'absent', memberTimeoutMs: 2000, memberTimeoutOverrides: [{ path: OWN, timeoutMs: 9000 }], members: [OWN] }
    const inv = { suites: [], direct: [], pairedMeta: { lanes: [lane] } }
    assert.deepEqual(nightlyHarnessCandidates({ inventory: inv, nightlyOnlyPairs: ['own-selftest-invariant'], ciCommandText: '' }).map((c) => [c.path, c.timeoutMs]), [[OWN, 9000]])
    assert.deepEqual(nightlyHarnessCandidates({ inventory: inv, nightlyOnlyPairs: [], ciCommandText: '' }), [])
    assert.deepEqual(nightlyOnlyRemainder({ inventory: inv, nightlyOnlyPairs: [], ciCommandText: '', exclusions: [] }).map((r) => r.path), [OWN])
  })
  const ownMember = await (async () => {
    const root = mkdtempSync(join(tmpdir(), 'nightly-gate-member-'))
    try {
      mkdirSync(join(root, 'scripts/lib'), { recursive: true })
      mkdirSync(join(root, 'scripts/gates/static'), { recursive: true })
      const run = (path) => runNightlyHarnessMember({ path, timeoutMs: 60_000, suiteMember: false }, { root, harnessEnv: (home) => ({ PATH: process.env.PATH, HOME: home }), removeHome: (home) => { rmSync(home, { recursive: true, force: true }); return { removed: true } } })
      writeFileSync(join(root, OWN), "throw new Error('閘要經共用跑法跑,不是直接跑')\n")
      writeFileSync(join(root, 'scripts/test-quiet.mjs'), '')
      writeFileSync(join(root, SHARED), "console.log('✓ 對照組被抓到:' + process.argv.slice(2).join(' '))\n")
      const ran = await run(OWN)
      writeFileSync(join(root, SHARED), '')
      return { ran, silent: await run(OWN), quiet: await run('scripts/test-quiet.mjs') }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })()
  check('成員是閘自己:經共用跑法跑;結束碼 0 但沒印出對照組的結果 → FAIL(全部閘走同一條指令,它默默不跑不能一起算通過);同樣沉默的測試檔照舊只看結束碼', () => {
    const { ran, silent, quiet } = ownMember
    assert.equal(ran.status, 'OK', ran.output)
    assert.equal(ran.output, `✓ 對照組被抓到:${OWN}\n`)
    assert.deepEqual([silent.status, silent.exit], ['FAIL', 0])
    assert.match(silent.output, /沒印出對照組的結果/)
    assert.equal(quiet.status, 'OK')
  })
  check('共用跑法的指令點名閘:宣告必需瀏覽器的那一行照閘讀的範圍選跑;沒宣告的那一行只看閘的檔本身', () => {
    const gate = 'scripts/gates/static/bulk-select-hint-invariant.mjs'
    const line = `node ${SHARED} ${gate}`
    const reads = [...footprint(new Set([gate])).paths].filter((path) => !footprint(new Set([SHARED])).paths.includes(path))
    assert.ok(reads.length > 0, '量具前提:這支閘讀得到共用跑法不讀的路徑')
    const required = readsOfLine(`env GOVERNANCE_BROWSER_REQUIRED=1 ${line}`)
    assert.ok(required.files.includes(gate) && reads.every((path) => required.fp.paths.includes(path)))
    const plain = readsOfLine(line)
    assert.ok(!plain.files.includes(gate) && !reads.some((path) => plain.fp.paths.includes(path)))
    assert.ok(footprintHit(gate, plain.fp), '改到閘的檔本身照樣選到')
  })
  const closures = { 'scripts/test-a.mjs': ['scripts/test-a.mjs', 'scripts/lib/a.mjs'], 'scripts/test-direct.mjs': ['scripts/test-direct.mjs'] }
  const cands = [{ path: 'scripts/test-a.mjs' }, { path: 'scripts/test-direct.mjs' }]
  const picked = selectNightlyHarness(['scripts/lib/a.mjs', 'README.md'], cands, { closureOf: (p) => closures[p] })
  check('挑選:改到閉包裡的模組 → 挑中、理由寫是哪個檔;閉包外 → 不挑', () => assert.deepEqual(picked.map((p) => [p.path, p.hits]), [['scripts/test-a.mjs', ['scripts/lib/a.mjs']]]))
  // BL-743:測試檔自己寫名字跑的腳本(spawn 而不 import)也算 —— test-hook-test-fixture-guard-invariant 以 join(repo, TESTS, 'run-all.sh') 跑 run-all.sh
  const SPAWN_SRC = "const TESTS = `${HOOKS}/tests`\nspawnSync('bash', [join(repo, TESTS, 'run-all.sh')])\nconst ledger = 'governance/backlog/items.json'\nexecFileSync('node', ['./scripts/tool.mjs'])\nconst self = 'scripts/test-a.mjs'\n"
  const TRACKED = ['hooks/tests/run-all.sh', 'scripts/tool.mjs', 'scripts/test-a.mjs', 'governance/backlog/items.json', 'other/run-all.sh.bak']
  check('spawnedScripts:字串寫的 .sh / .mjs 檔名或路徑 → 對到的已追蹤檔;非可執行檔(帳本 JSON)、自己、只是名字前綴的不算', () => assert.deepEqual(
    [...spawnedScripts('scripts/test-a.mjs', { readText: () => SPAWN_SRC, tracked: TRACKED })].sort(), ['hooks/tests/run-all.sh', 'scripts/tool.mjs'],
  ))
  check('spawnedScripts:讀不到原始碼 → 空集合(不丟錯)', () => assert.equal(spawnedScripts('x.mjs', { readText: () => null, tracked: TRACKED }).size, 0))
  const spawnedPick = selectNightlyHarness(['hooks/tests/run-all.sh'], cands, { closureOf: (p) => closures[p], spawnedOf: (p) => (p === 'scripts/test-a.mjs' ? new Set(['hooks/tests/run-all.sh']) : new Set()) })
  check('挑選:改到它寫名字跑的腳本 → 挑中,spawnedHits 與理由文字寫「寫名字跑的」;對照組只認 import 閉包 → 挑不到', () => {
    assert.deepEqual(spawnedPick.map((p) => [p.path, p.hits, p.spawnedHits]), [['scripts/test-a.mjs', ['hooks/tests/run-all.sh'], ['hooks/tests/run-all.sh']]])
    assert.equal(hitText(spawnedPick[0]), '改到它寫名字跑的 hooks/tests/run-all.sh')
    assert.deepEqual(selectNightlyHarness(['hooks/tests/run-all.sh'], cands, { closureOf: (p) => closures[p], spawnedOf: () => new Set() }), [])
  })
  // 真 repo:161 讀回的 6 支
  const realInventory = JSON.parse(readFileSync(join(ROOT, INVENTORY), 'utf8'))
  const realPairs = JSON.parse(readFileSync(join(ROOT, COVERAGE_BASELINE), 'utf8')).redSurface.nightlyOnlyPairs
  const realText = expandedCiCommandText(ciDoc, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts)
  const realCands = nightlyHarnessCandidates({ inventory: realInventory, nightlyOnlyPairs: realPairs, ciCommandText: realText })
  const READBACK = {
    'scripts/tests/test-future-provider-fork-surface.mjs': null,
    'scripts/tests/test-sync-version-safety.mjs': null,
    'infra/governance/test/harness-runner.test.mjs': 'infra/governance/lib/harness-runner.mjs',
    'infra/governance/test/provider-runtime-conformance.test.mjs': null,
    'scripts/tests/gates/static/test-governance-build-graph.mjs': null,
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
  // BL-743 兩個實例(協調者 wp21 派工單:只在夜間跑的 meta-test 紅了 PR CI 看不到)。量具前提先證明拿得到資料,再兩面判
  const FIXTURE_GUARD = 'scripts/tests/gates/static/test-hook-test-fixture-guard-invariant.mjs'
  const RUN_ALL = 'packages/design-system/ds-canonical/hooks/tests/run-all.sh'
  check(`BL-743 實例 38c6e99db 那一型:只改 ${RUN_ALL} → 挑中 ${FIXTURE_GUARD}(理由:寫名字跑的);對照組:修前候選不收它(不在 nightlyOnlyPairs)、只認 import 閉包也挑不到`, () => {
    assert.ok(!realPairs.includes('hook-test-fixture-guard-invariant'), '量具前提:它不在 nightlyOnlyPairs(修前的 core 候選只收這一類)')
    assert.ok(realCands.some((c) => c.path === FIXTURE_GUARD && c.part === 'gate-meta core'), `${FIXTURE_GUARD} 不是候選`)
    const hit = selectNightlyHarness([RUN_ALL], realCands).find((p) => p.path === FIXTURE_GUARD)
    assert.deepEqual(hit?.spawnedHits, [RUN_ALL], JSON.stringify(hit))
    assert.equal(importClosure(FIXTURE_GUARD).has(RUN_ALL), false, '量具前提:run-all.sh 不在它的 import 閉包(否則對照組證明不了什麼)')
    assert.equal(selectNightlyHarness([RUN_ALL], realCands, { spawnedOf: () => new Set() }).some((p) => p.path === FIXTURE_GUARD), false, '對照組(只認 import 閉包)竟然挑中')
  })
  const BUILD_GRAPH = 'scripts/tests/gates/static/test-governance-build-graph.mjs'
  const BUILD_FORK = 'scripts/generators/build-fork-governance.mjs'
  const realRemainder = nightlyOnlyRemainder({ inventory: realInventory, nightlyOnlyPairs: realPairs, ciCommandText: realText })
  check(`BL-743 實例 51e41e6eb 那一型:只改 ${BUILD_FORK} → ${BUILD_GRAPH} 在留夜間清單、被點名(CLI 印 ::warning);改閉包外的 README.md → 不點名`, () => {
    assert.ok(realRemainder.some((r) => r.path === BUILD_GRAPH && nightlyOnly.get(BUILD_GRAPH) === r.reason), `${BUILD_GRAPH} 不在留夜間清單或理由不是 NIGHTLY_ONLY 那一條`)
    assert.match(readFileSync(join(ROOT, BUILD_GRAPH), 'utf8'), /import\('\.\.\/\.\.\/\.\.\/generators\/build-fork-governance\.mjs\?/, '量具前提:它以帶查詢字串的 import() 載入 build-fork-governance(importClosure 要先拿掉查詢字串才找得到檔)')
    assert.ok(importClosure(BUILD_GRAPH).has(BUILD_FORK), `importClosure 沒把 ${BUILD_FORK} 收進 ${BUILD_GRAPH} 的閉包(查詢字串沒拿掉?)`)
    assert.ok(selectNightlyHarness([BUILD_FORK], realRemainder).some((p) => p.path === BUILD_GRAPH))
    assert.equal(selectNightlyHarness(['README.md'], realRemainder).length, 0)
  })
  check('BL-743:真 repo 的留夜間清單 = NIGHTLY_ONLY 全部 + core lane 單支預算超過預設的 + 瀏覽器 lane 全部成員(ci.yml 已點名的除外);都不是候選', () => {
    const core = realInventory.pairedMeta.lanes.filter((l) => l.storybook === 'absent')
    const slow = core.flatMap((lane) => lane.memberTimeoutOverrides.filter((o) => o.timeoutMs > lane.memberTimeoutMs && !realPairs.includes(o.path.split('/').at(-1).replace(/^test-|\.mjs$/g, '')))).map((o) => o.path)
    assert.ok(slow.length > 0, '量具前提:core lane 有單支預算超過預設的成員')
    const browser = realInventory.pairedMeta.lanes.filter((l) => l.storybook !== 'absent').flatMap((l) => l.members)
    assert.ok(browser.length > 100, `量具前提:瀏覽器 lane 成員拿得到資料(只有 ${browser.length} 支)`)
    const want = [...new Set([...NIGHTLY_ONLY.map((e) => e.path), ...slow, ...browser])].filter((p) => !ranInCi(realText, p)).sort()
    assert.deepEqual(realRemainder.map((r) => r.path), want)
    for (const r of realRemainder) assert.ok(!realCands.some((c) => c.path === r.path), `${r.path} 同時是候選`)
  })
  check('BL-743 真 repo(瀏覽器 lane):改到某支瀏覽器 lane meta-test 閉包裡的模組 → 留夜間清單點名它;對照組:修前的留夜間清單(拿掉瀏覽器 lane)同一個改動點名不到', () => {
    const lanes = realInventory.pairedMeta.lanes.filter((l) => l.storybook !== 'absent')
    const target = lanes.flatMap((l) => l.members).find((p) => realRemainder.some((r) => r.path === p) && [...memberClosure(p)].some((f) => f !== p))
    assert.ok(target, '量具前提:找得到閉包裡有別的檔、而且在留夜間清單的瀏覽器 lane 成員')
    const module = [...memberClosure(target)].filter((f) => f !== target).sort()[0]
    assert.ok(selectNightlyHarness([module], realRemainder).some((p) => p.path === target), `改 ${module} 沒點名 ${target}`)
    const before = nightlyOnlyRemainder({ inventory: { ...realInventory, pairedMeta: { ...realInventory.pairedMeta, lanes: realInventory.pairedMeta.lanes.filter((l) => l.storybook === 'absent') } }, nightlyOnlyPairs: realPairs, ciCommandText: realText })
    assert.equal(selectNightlyHarness([module], before).some((p) => p.path === target), false, '對照組(修前)竟然點名到')
  })
  check('真 repo(成員是閘自己):改到那支閘、或改到共用跑法 → 選中(core)/ 點名(瀏覽器 lane);對照組:改到閉包外的檔不選', () => {
    for (const [list, name] of [[realCands, '候選'], [realRemainder, '留夜間清單']]) {
      const own = list.filter((c) => isGateMember(c.path)).map((c) => c.path)
      assert.ok(own.length > 0, `量具前提:${name}裡有閘自己當成員的`)
      assert.deepEqual(selectNightlyHarness([own[0]], list).map((p) => p.path), [own[0]], name)
      const viaShared = selectNightlyHarness([SHARED], list).map((p) => p.path)
      assert.deepEqual(own.filter((path) => !viaShared.includes(path)), [], `${name}:改共用跑法沒選到全部閘成員`)
      assert.deepEqual(selectNightlyHarness(['README.md'], list).map((p) => p.path), [], name)
    }
  })
  // 2026-12-24:長檢查先用整合分支跑一輪、最後候選只補跑受影響的段(work-process.md「說好的時間」)—— 哪幾段受影響由 nightlyPartsToRerun 算
  {
    const parts = nightlyParts()
    const built = realInventory.pairedMeta.lanes.filter((l) => l.storybook === 'lane-build').map((l) => l.id)
    const rest = parts.filter((p) => !built.includes(p))
    const of = (...files) => { const { rerun, reuse } = nightlyPartsToRerun({ files, inventory: realInventory, parts }); return { rerun: rerun.map((r) => r.part), reuse } }
    check('哪幾段要重跑:改到產品檔(元件 / 規格 / 範例 / 樣式 / Storybook 設定 / app)→ 建 Storybook 的段全部列進去;對照組:照 import 挑,同一個元件檔在這些段裡一支都挑不到', () => {
      assert.ok(built.length >= 6 && rest.length >= 2, `量具前提:兩種段都有(${built.length} / ${rest.length})`)
      const dialog = 'packages/design-system/src/components/Dialog/dialog.tsx'
      const members = realInventory.pairedMeta.lanes.filter((l) => built.includes(l.id)).flatMap((l) => l.members.map((path) => ({ path })))
      assert.deepEqual(selectNightlyHarness([dialog], members), [])
      for (const file of [dialog, 'packages/design-system/src/components/Dialog/dialog.spec.md', 'packages/design-system/src/components/Dialog/dialog.stories.tsx', 'packages/design-system/src/tokens/color/semantic.css', 'packages/storybook-config/addons/ui-flow/scene.ts', 'apps/template/src/App.tsx', '.storybook/preview.tsx']) {
        assert.deepEqual(of(file), { rerun: parts, reuse: [] }, file)
      }
    })
    check('哪幾段要重跑:依賴、Node 版本、夜間自己的跑法改了 → 全部;只改待辦 → 建 Storybook 的段可以引用,掃整個 repo 的段照樣重跑;只改一支瀏覽器測試 → 只多它那一段與讀整個 scripts/ 的那一段;什麼都沒改 → 全部可引用', () => {
      for (const file of ['package-lock.json', '.node-version', 'scripts/tools/run-gate-meta-tests.mjs', INVENTORY, '.github/workflows/governance-harnesses.yml']) assert.deepEqual(of(file).reuse, [], file)
      // 記帳會改到的檔(待辦、目標表、合回點、升版說明、生成的帳、請求檔):一段都不能誤點,不然「只改紀錄可以引用」等於沒有
      for (const file of ['governance/backlog/items.json', 'governance/backlog/goal-coverage.json', 'governance/backlog/user-view.md', 'governance/merge-points/ledger.json', 'governance/generated/control-plane.json', 'governance/generated/PROVENANCE.md', 'governance/control-plane.lock.json', 'packages/design-system/ds-changes.json', '.github/scheduled-run-request-governance-harnesses.json', 'infra/governance/baseline/visual/rebake-request.json']) {
        assert.deepEqual(of(file), { rerun: rest, reuse: parts.filter((p) => built.includes(p)) }, file)
      }
      const lane = realInventory.pairedMeta.lanes.find((l) => l.storybook === 'lane-build')
      // overlay-story-contract 會讀 scripts/ 底下每一支 .mjs(對照「登記的是閘怎麼量」),所以改任何一支測試,它那一段也要重跑
      const readsScripts = realInventory.pairedMeta.lanes.find((l) => l.members.includes('scripts/gates/browser/overlay-story-contract-invariant.mjs')).id
      assert.deepEqual(of(lane.members[0]).rerun, parts.filter((p) => p === lane.id || p === readsScripts || rest.includes(p)))
      assert.deepEqual(of(), { rerun: [], reuse: parts })
    })
    check('哪幾段要重跑:瀏覽器測試用路徑讀的夾具與清單、閘 import 的共用模組改了 → 點名用到它的那一段;對照組:只看 import 挑,這三種都是 0 支', () => {
      const lanes = realInventory.pairedMeta.lanes.filter((l) => l.storybook === 'lane-build')
      const laneOf = (member) => { const lane = lanes.find((l) => l.members.includes(member)); assert.ok(lane, `量具前提:${member} 在建 Storybook 的段裡`); return lane }
      for (const [file, member] of [
        ['scripts/test-fixtures/dialog-width/fixture.tsx', 'scripts/gates/browser/dialog-width-invariant.mjs'],
        ['scripts/data/field-text-left-edge-inventory.json', 'scripts/gates/browser/field-text-left-edge-invariant.mjs'],
        ['scripts/lib/cjk-font-probe.mjs', null],
      ]) {
        const users = member ? [member] : lanes.flatMap((l) => l.members).filter((m) => /(?:\bfrom\s*|\bimport\s*\(\s*)['"][^'"]*\/cjk-font-probe\.mjs['"]/.test(readFileSync(join(ROOT, m), 'utf8')))
        assert.ok(users.length, `量具前提:有成員用到 ${file}`)
        for (const user of users) {
          assert.deepEqual(selectNightlyHarness([file], [{ path: user }]), [], `對照組:${file} × ${user}`)
          assert.ok(of(file).rerun.includes(laneOf(user).id), `${file} 沒點名 ${user} 那一段`)
        }
      }
      // 每一支瀏覽器測試自己的原始碼寫到的夾具與清單,逐個都要點名那一段(新加的也算)
      let seen = 0
      for (const lane of lanes) for (const member of lane.members) {
        for (const [, path] of readFileSync(join(ROOT, member), 'utf8').matchAll(/['"`](scripts\/(?:test-fixtures|data)\/[\w./-]+)['"`]/g)) {
          if (!existsSync(join(ROOT, path))) continue
          seen += 1
          assert.ok(of(path).rerun.includes(lane.id), `${path} 沒點名 ${member} 那一段(${lane.id})`)
        }
      }
      assert.ok(seen >= 9, `量具前提:掃到 ${seen} 處`)
    })
  }
  const cli = (args) => spawnSync(process.execPath, ['--', 'scripts/gates/static/run-nightly-harness-for-changes.mjs', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'true' } })
  check('BL-743 CLI:留夜間的被碰到 → 第 0 格印 ::warning 指名那一支(標題 BL-743)、結束碼 0;其他格不重複印;改閉包外的檔 → 不印', () => {
    const touched = cli([`--files=${BUILD_FORK}`, '--list', '--shard=0/3'])
    assert.equal(touched.status, 0, touched.stderr)
    assert.match(touched.stdout, new RegExp(`::warning file=${BUILD_GRAPH.replace(/[.]/g, '\\.')},title=夜間才跑的測試被這次改動碰到\\(BL-743\\)::`))
    const other = cli([`--files=${BUILD_FORK}`, '--list', '--shard=1/3'])
    assert.equal(other.status, 0, other.stderr)
    assert.doesNotMatch(other.stdout, /::warning/)
    const none = cli(['--files=README.md', '--list'])
    assert.equal(none.status, 0, none.stderr)
    assert.doesNotMatch(none.stdout, /::warning|留夜間/)
  })
  // 分格照 CI 量過的秒數平分:以前照檔名輪流發,重的全落在同一格,撞到 job 上限被取消,最後三支沒跑
  {
    const ciJob = ciDoc.jobs['verify-nightly-harness-for-changes']
    const cells = ciJob.strategy.matrix.shard.length
    const seconds = JSON.parse(readFileSync(join(ROOT, SECONDS), 'utf8')).seconds
    // 每格開跑前的準備(取碼、裝依賴、建 lib、裝 Chromium)約 4.5 分,量法見 ci.yml 那個 job 的註解;估時要留三成給機器變慢
    const PREP_SECONDS = 270
    const room = ciJob['timeout-minutes'] * 60 * 0.7 - PREP_SECONDS
    /** 不是剛好出現在一格裡的那幾支 */
    const notOnce = (all, shards) => all.filter((path) => shards.flat().filter((p) => p === path).length !== 1)
    const loadOf = (paths, secs) => paths.reduce((sum, path) => sum + (secs[path] ?? Infinity), 0)
    check('分格:每一格照 CLI 印的名單合起來 = 全部候選,每支剛好一次;對照組:少一支、同一支兩格都有 → 指名它', () => {
      const listed = (args) => { const r = cli(['--all', '--list', ...args]); assert.equal(r.status, 0, r.stderr); return r.stdout.split('\n').flatMap((l) => /^ {2}▸ (\S+?)〔/.exec(l)?.[1] ?? []) }
      const all = listed([]), shards = Array.from({ length: cells }, (_, k) => listed([`--shard=${k}/${cells}`]))
      assert.equal(all.length, realCands.length)
      assert.deepEqual(notOnce(all, shards), [])
      assert.ok(shards.every((shard) => shard.length), '有一格是空的')
      const { shardOf } = nightlyHarnessShards(realCands, cells, seconds)
      assert.deepEqual(shards, shards.map((_s, k) => realCands.filter((c) => shardOf.get(c) === k).map((c) => c.path)), 'CLI 跑的不是照秒數平分的那一份')
      const [first, ...rest] = shards
      assert.deepEqual(notOnce(all, [first.slice(1), ...rest]), [first[0]], '對照組:少一支')
      assert.deepEqual(notOnce(all, [first, [...rest[0], first[0]], ...rest.slice(1)]), [first[0]], '對照組:兩格都有')
    })
    check('分格:一次挑到全部候選,最重的一格加準備也在 job 上限的七成以內;對照組:照檔名輪流發、有一支自己就放不下 → 超過', () => {
      const { shardOf, load } = nightlyHarnessShards(realCands, cells, seconds)
      assert.equal(shardOf.size, realCands.length)
      assert.ok(Math.max(...load) <= room, `最重的一格約 ${Math.max(...load)} 秒,放得下的是 ${room} 秒 —— 加格數,或把最久的那一支變快`)
      const byTurn = Array.from({ length: cells }, (_, k) => loadOf(realCands.filter((_c, i) => i % cells === k).map((c) => c.path), Object.fromEntries(realCands.map((c) => [c.path, seconds[c.path] ?? 0]))))
      assert.ok(Math.max(...byTurn) > room, `對照組:照檔名輪流發最重的一格 ${Math.max(...byTurn)} 秒,竟然放得下`)
      const [longest] = Object.entries(seconds).sort((a, b) => b[1] - a[1])[0]
      assert.ok(Math.max(...nightlyHarnessShards(realCands, cells, { ...seconds, [longest]: room + 1 }).load) > room, `對照組:${longest} 一支就超過一格放得下的,竟然沒被抓到`)
    })
    check('分格:每格各自算,同一份候選與秒數得到同一個分法;沒有紀錄的當最久的那一批,不當 0 秒', () => {
      const of = (n) => [...nightlyHarnessShards(realCands, n, seconds).shardOf].map(([c, k]) => `${c.path}@${k}`)
      assert.deepEqual(of(cells), of(cells))
      const { load } = nightlyHarnessShards([{ path: 'new-a.mjs' }, { path: 'new-b.mjs' }, { path: 'light.mjs' }], 2, { 'light.mjs': 1 })
      assert.deepEqual(load, [UNRECORDED_SECONDS + 1, UNRECORDED_SECONDS])
    })
    check('--max-seconds:只收秒數檔記著不超過那個數的,比它久的與沒有紀錄的不收、支數印得出來;沒給 = 全收;寫壞的參數 → 2', () => {
      const three = [{ path: 'fast.mjs' }, { path: 'slow.mjs' }, { path: 'new.mjs' }]
      assert.deepEqual(withinSeconds(three, 10, { 'fast.mjs': 10, 'slow.mjs': 11 }), [three[0]])
      assert.deepEqual(withinSeconds(three, null, {}), three)
      const fast = realCands.filter((c) => seconds[c.path] <= 10)
      const r = cli(['--all', '--list', '--max-seconds=10'])
      assert.deepEqual([r.status, r.stdout.split('\n').flatMap((l) => /^ {2}▸ (\S+?)〔/.exec(l)?.[1] ?? [])], [0, fast.map((c) => c.path)])
      assert.ok(fast.length > 0 && fast.length < realCands.length && r.stdout.includes(`其餘 ${realCands.length - fast.length} 支交 CI`), r.stdout.split('\n')[0])
      for (const bad of ['--max-seconds=0', '--max-seconds=x', '--max-seconds=']) assert.equal(cli([bad, '--list']).status, 2, bad)
    })
    check('秒數檔:只有現在的候選,每支都是正數;--record 的讀法:同一支取最久的、沒過的不算、不是候選的拿掉、一行都沒有就丟錯', () => {
      const known = new Set(realCands.map((c) => c.path))
      assert.deepEqual(Object.entries(seconds).filter(([path, value]) => !known.has(path) || !(value > 0)), [], '過期或不是正數的;重跑 --record')
      const log = (n) => `2026-01-01T00:00:00Z OK   [1/3] a.mjs(${n}s,exit 0)\nFAIL [2/3] b.mjs(999s,exit 1)\nOK   [3/3] gone.mjs(5s,exit 0)`
      assert.deepEqual(recordSeconds([log(12.2), log(30.1), log(7)], { 'a.mjs': 80, 'b.mjs': 4, 'old.mjs': 9 }, [{ path: 'a.mjs' }, { path: 'b.mjs' }]), { 'a.mjs': 31, 'b.mjs': 4 })
      assert.throws(() => recordSeconds(['什麼都沒有'], {}, realCands), /沒有任何一行/)
    })
  }
  check('CLI --list 印哪幾段要重跑、哪幾段可以引用:只改待辦 → 瀏覽器段在可以引用那一行;改元件 → 在要重跑那一行、沒有可以引用的', () => {
    const line = (file, head) => { const r = cli([`--files=${file}`, '--list']); assert.equal(r.status, 0, r.stderr); return r.stdout.split('\n').filter((l) => l.startsWith(`  ${head}`)).join('\n') }
    assert.match(line('governance/backlog/items.json', '可以引用'), /browser-1/)
    assert.doesNotMatch(line('governance/backlog/items.json', '要重跑'), /browser-1/)
    assert.match(line('packages/design-system/src/components/Dialog/dialog.tsx', '要重跑'), /browser-1.*改到產品檔/)
    assert.equal(line('packages/design-system/src/components/Dialog/dialog.tsx', '可以引用'), '')
  })
  check('真 ci.yml:剛好一步跑 run-nightly-harness-for-changes,改到任何檔都列出它', () => {
    const real = plan(['README.md'], steps).picked.filter((s) => s.commands.some((c) => CHANGE_DRIVEN.some((re) => re.test(c))))
    assert.equal(real.length, 1, '真 ci.yml 應該剛好一步跑它')
    assert.equal(real[0].job, 'verify-nightly-harness-for-changes')
  })
  // 合成步驟兩面:改到任何檔都列、沒改到不列
  const fakeSteps = ciSteps({ jobs: { j: { steps: [{ name: 's', run: 'node scripts/gates/static/run-nightly-harness-for-changes.mjs --shard="$SHARD"' }] } } })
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
    const { removeTreeRepairingOwnerPermissions } = await import('../../../../infra/governance/lib/common.mjs')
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
    // 逾時的那支:中間一層(= 閘)開了自成一組的孫行程(= Playwright 的 Chromium),只砍成員自己的群組收不到它
    const escapeePid = join(probeDir, 'escapee.pid')
    const middle = join(probeDir, 'middle.mjs')
    const stuck = join(probeDir, 'member-stuck.mjs')
    writeFileSync(middle, [
      "import { spawn } from 'node:child_process'",
      "import { writeFileSync } from 'node:fs'",
      "const child = spawn(process.execPath, ['-e', 'for (;;) {}'], { stdio: 'ignore', detached: true })",
      `writeFileSync(${JSON.stringify(escapeePid)}, String(child.pid))`,
      'setInterval(() => {}, 1000)',
    ].join('\n'))
    writeFileSync(stuck, `import { spawnSync } from 'node:child_process'\nspawnSync(process.execPath, [${JSON.stringify(middle)}], { stdio: 'inherit' })`)
    const aliveNow = (pid) => /^[^Z\s]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim())
    let timedOut
    let escapeeAlive = null
    try {
      timedOut = await runNightlyHarnessMember({ path: stuck, timeoutMs: 1_500, suiteMember: false }, { harnessEnv, removeHome: removeTreeRepairingOwnerPermissions })
      const escapee = Number(readFileSync(escapeePid, 'utf8'))
      await new Promise((done) => setTimeout(done, 200))
      escapeeAlive = aliveNow(escapee)
      if (escapeeAlive) process.kill(escapee, 'SIGKILL')
      fixed = await runNightlyHarnessMember(member, { harnessEnv, removeHome: removeTreeRepairingOwnerPermissions })
      const grandchild = Number(readFileSync(pidFile, 'utf8'))
      await new Promise((done) => setTimeout(done, 200))
      // 已收掉、只等 1 號行程回收的殭屍(Z)也收得到 kill -0(雲端容器的 1 號行程約隔 1 秒以上才回收):看行程狀態,不看訊號送不送得到
      grandchildAlive = /^[^Z\s]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(grandchild)], { encoding: 'utf8' }).stdout.trim())
      if (grandchildAlive) process.kill(grandchild, 'SIGKILL')
      // 對照組:舊寫法的刪法(不補權限)→ 清不掉,但 runner 記成這一支 FAIL、不崩潰。
      // 刪在「權限位元擋得住」的行程裡做:root 會略過 0500,原本以 root 跑時這一格只能印沒量到
      plain = await runNightlyHarnessMember(member, { harnessEnv, removeHome: (home) => {
        const removal = runNodeWherePermissionBitsBind({ command: process.execPath, args: ['--', fileURLToPath(import.meta.url), REMOVE_WITHOUT_REPAIR, home] })
        if (removal.status !== 0) throw new Error(removal.stderr.trim())
        return { removed: true }
      } })
    } finally {
      for (const home of homes) removeTreeRepairingOwnerPermissions(home)
      rmSync(probeDir, { recursive: true, force: true })
    }
    check('逾時的成員:另開群組、吃滿 CPU 的孫行程(= 卡住的 Chromium)一起收掉,並印得出收了哪一組', () => {
      assert.deepEqual([timedOut.status, timedOut.timedOut], ['FAIL', true], timedOut.output)
      assert.equal(escapeeAlive, false, '另開群組的孫行程在成員逾時後還活著,後面的測試會被它拖慢')
      assert.equal(timedOut.escaped.groups.length, 1)
    })
    check('成員收尾照夜間執行器:乾淨結束後背景孫行程也收掉、唯讀殘留的隔離 HOME 補權限刪掉 → OK', () => {
      assert.equal(fixed.status, 'OK', fixed.output)
      assert.equal(grandchildAlive, false, '背景孫行程在成員結束後還活著(沒有整組收掉)')
      assert.deepEqual(homes.slice(0, 2).filter((home) => existsSync(home)), [], '隔離 HOME 沒刪掉')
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
  check('一格再切小片(# ci-shards: M)→ 格數 × M;同一個 job 兩步切法不同、M 寫錯 → 丟錯', () => {
    const line = (m) => `# ci-parallel: 2\n# ci-shards: ${m}\nnode scripts/g.mjs --selftest --shard="$SHARD"`
    assert.equal(shardCountFromWorkflow(wf(['0/5', '1/5', '2/5', '3/5', '4/5'], line(6)), 'scripts/g.mjs'), 30)
    assert.throws(() => shardCountFromWorkflow(wf(['0/2', '1/2'], line('兩片')), 'scripts/g.mjs'), /≥ 2 的整數/)
    const mixed = wf(['0/2', '1/2'], line(3)); mixed.jobs.a.steps.push({ run: 'node scripts/g.mjs --shard="$SHARD"' })
    assert.throws(() => shardCountFromWorkflow(mixed, 'scripts/g.mjs'), /小片數不同/)
  })
  check('找不到帶 --shard 的那一行 / 只在註解 / 兩個 job 切法不同 → 丟錯(不退回寫死的數字)', () => {
    assert.equal(shardCountFromWorkflow(wf([], 'node scripts/g.mjs --shard=0/2\nnode scripts/g.mjs --shard=1/2'), 'scripts/g.mjs'), 2)
    assert.throws(() => shardCountFromWorkflow(wf([], 'node scripts/g.mjs --shard=0/2'), 'scripts/g.mjs'), /應剛好是/)
    assert.throws(() => shardCountFromWorkflow(wf(['0/2', '1/2'], 'node scripts/g.mjs --selftest'), 'scripts/g.mjs'), /沒有任何一步/)
    assert.throws(() => shardCountFromWorkflow(wf(['0/2', '1/2'], 'node scripts/other.mjs --shard="$SHARD"'), 'scripts/g.mjs'), /沒有任何一步/)
    const two = wf(['0/2', '1/2']); two.jobs.b = { strategy: { matrix: { shard: ['0/3', '1/3', '2/3'] } }, steps: [{ run: 'node scripts/g.mjs --shard="$SHARD"' }] }
    assert.throws(() => shardCountFromWorkflow(two, 'scripts/g.mjs'), /切法不同/)
  })
  check('真 ci.yml:照片數判斷自己那一片的閘讀得到分母(4 / 14 / 14 / 20 / 30 / 4 / 2 / 2 / 4)', () => {
    assert.deepEqual(['calendar-month-invariant', 'data-table-click-outside-invariant', 'data-table-panel-reset-clear-invariant', 'escape-and-focus-contract-invariant', 'overlay-nested-dismiss-invariant', 'bulk-action-bar-overflow-invariant', 'datepicker-typeable-open', 'data-table-invariants', 'action-bar-toolbar-invariant']
      .map((g) => shardCountFromWorkflow(ciDoc, `scripts/gates/browser/${g}.mjs`)), [4, 14, 14, 20, 30, 4, 2, 2, 4])
  })
  // 夜間只跑一片的,其餘那幾片只有 PR 會跑;那一行不見了要在 PR 就紅,不是等夜間讀片數時才丟錯(BL-055)
  const shardedGates = () => [...new Set(['scripts/gates/browser', 'scripts/tests/gates/browser'].flatMap((dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.mjs')).flatMap((f) => {
    const src = maskComments(readFileSync(join(ROOT, dir, f), 'utf8'), { path: f })
    return [...src.matchAll(/\bciShardCount\(\s*(?:'([^']+)'|GATE)/g)].map((m) => m[1] ?? /const GATE = '([^']+)'/.exec(src)?.[1] ?? assert.fail(`${dir}/${f}:認不出它讀哪一支的片數`))
  })))].sort()
  check('每一支照片數跑的檢查,真 ci.yml 都有它那一行;拿掉任何一支的 → 丟錯', () => {
    const gates = shardedGates()
    assert.ok(gates.length >= 15, `只找到 ${gates.length} 支(判式沒走到)`)
    for (const gate of gates) {
      assert.ok(shardCountFromWorkflow(ciDoc, gate) >= 2, gate)
      const without = structuredClone(ciDoc)
      for (const job of Object.values(without.jobs)) for (const step of job.steps ?? []) if (step.run) step.run = step.run.split('\n').filter((line) => !line.includes(gate)).join('\n')
      assert.throws(() => shardCountFromWorkflow(without, gate), /沒有任何一步/, gate)
    }
  })
}

// (七)BL-340:PR CI 依改動選 job —— 同一份對照往上收成 job 層
{
  const ciDoc = yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
  const selectable = selectableJobs(ciDoc)
  const sel = (files, self = {}) => selectJobs({ files, doc: ciDoc, self })
  check('真 ci.yml:接在 ci-scope 上的 = 瀏覽器 job(自己依改動挑的除外),而且夠多(判式有走到)', () => {
    assert.deepEqual([...selectable].sort(), browserJobsToScope(ciDoc).sort())
    assert.ok(selectable.length >= 30, `只有 ${selectable.length} 個`)
    for (const job of selectable) assert.equal(ciDoc.jobs[job].if, scopeCondition(job))
  })
  check('只改待辦 / 交接 / 說明文字 → 依改動、可略過的瀏覽器 job 一個都不選、每個都寫明「依改動略過」的理由', () => {
    for (const files of [['governance/backlog/items.json'], ['governance/backlog/items.json', 'governance/backlog/user-view.md'], ['governance/merge-points/ledger.json'], ['AGENTS.md']]) {
      const r = sel(files)
      assert.equal(r.mode, 'selective', `${files}:${r.fullReasons.join(' / ')}`)
      assert.deepEqual(r.run, [], `${files} 選到了 ${r.run.join(', ')}:${JSON.stringify(r.reasons).slice(0, 300)}`)
      assert.deepEqual(Object.keys(r.skip).sort(), [...selectable].sort())
      assert.match(Object.values(r.skip)[0], /都不在這個 job 讀的範圍/)
    }
  })
  // 規則宣告與核對紀錄不算讀的路徑(0.1.0-beta.168):header-tabs-slot-invariants.mjs 的 @implements-reviewed 寫到待辦正本,只改待辦就選到兩個瀏覽器 job
  // (上一題紅)。同族前例 be077f407(說明字串);這裡管引文那一族:宣告那一行與縮排續行拿掉,其餘照收
  check('規則宣告與核對紀錄引到的路徑不算讀的(0.1.0-beta.168);對照組:同一個路徑寫在程式碼、一般註解、下一個標記照收', () => {
    const src = [
      '// @implements-reviewed 2026-12-18: 原話在 `governance/backlog/items.json` BL-651 的 evidence',
      "//   續行也引了 'scripts/data/quoted-in-review.json'",
      "// 一般註解寫到 'scripts/data/plain-comment.json'",
      ' * @implements docs/x.md#段 「見 `packages/design-system/src/quoted.spec.md`」 sha:000000000000',
      ' *   續行 `template/ds-product-template/quoted-continuation.md`',
      ' * @gate-contract',
      '# @implements packages/x.spec.md#段 「`apps/template/quoted-hash.tsx`」 sha:000000000000',
      "const p = 'governance/backlog/items.json'",
    ].join('\n')
    const kept = scannableSource(src)
    for (const gone of ['BL-651', 'quoted-in-review.json', 'quoted.spec.md', 'quoted-continuation.md', 'quoted-hash.tsx']) assert.ok(!kept.includes(gone), `${gone} 應該拿掉`)
    for (const stay of ["'scripts/data/plain-comment.json'", ' * @gate-contract', "const p = 'governance/backlog/items.json'"]) assert.ok(kept.includes(stay), `${stay} 應該留著`)
    assert.ok(src.includes('`governance/backlog/items.json`'), '對照組前提:原文真的在宣告裡寫了待辦正本')
  })
  // BL-340「閘的輸入縮到真的讀的」(0.1.0-beta.167):瀏覽器閘的輸入縮到它真的讀的 —— 治理文件(ds-canonical、變更帳本、provider-lifecycle 帳本、範本 package.json)
  // 修前選到 2–8 個瀏覽器 job,全是閘原文裡過寬的路徑字面(整個 packages / DS 套件 / template)或別棵樹的程式被算成候選的
  check('閘的輸入縮到真的讀的(BL-340):只改 ds-canonical 文件 / 變更帳本 / provider-lifecycle 帳本 / 範本 package.json → 瀏覽器 job 一個都不選;對照組:閘真的讀的檔照選、指名該選的 job', () => {
    for (const file of ['packages/design-system/ds-canonical/rules/work-process.md', 'packages/design-system/ds-canonical/references/ssot-consultation.md', 'packages/design-system/ds-canonical/fork/consumer/lock.json',
      'packages/design-system/ds-changes.json', 'packages/governance/canonical/provider-lifecycle.json', 'template/ds-product-template/package.json', 'template/ds-product-template/README.md']) {
      const r = sel([file])
      assert.equal(r.mode, 'selective', `${file}:${r.fullReasons.join(' / ')}`)
      assert.deepEqual(r.run, [], `${file} 選到了 ${r.run.join(', ')}:${JSON.stringify(r.reasons).slice(0, 300)}`)
    }
    const picks = (file) => sel([file]).run
    // 搬出來的分類表查法:import 它的兩支瀏覽器腳本所在的 job(token-twin-invariant 經 tag-field-vertical-inset、密度子樹對照)
    for (const job of ['verify-browser-field-dialog-steps', 'verify-browser-layout']) assert.ok(picks('scripts/lib/token-registry-lookup.mjs').includes(job), job)
    // form-gap-token-invariant 掃四個根底下的 .tsx(寫成 glob):範本裡的 .tsx 照選 verify-browser-overlay
    assert.deepEqual(picks('template/ds-product-template/src/app/page.tsx'), ['verify-browser-overlay'])
    // 會逐支讀 scripts 底下程式內容的三支(overlay 契約找 DialogContent 帶已移除的高度屬性、range-latest 的 lane 歸類、openStory 找寫基準圖的程式):改任一支 .mjs 照選
    assert.deepEqual(picks('scripts/tools/release-orchestrator.mjs').sort(), ['verify-browser-control-groups', 'verify-browser-field-dialog-steps', 'verify-browser-range-latest'])
    // DataTable 的閘本身(跑它的兩個 job)與參考建置用的候選程式(--root 那一行的 import 閉包;它在 build-reference-artifact,等它的 DataTable 兩個 job 都要選到)
    for (const job of ['verify-browser-datatable-pinned', 'verify-browser-datatable-dpr2']) assert.ok(picks('scripts/gates/browser/data-table-fast-scroll.mjs').includes(job), job)
    for (const job of ['verify-browser-datatable-pinned', 'verify-browser-datatable-baseline']) {
      assert.ok(sel(['infra/governance/lib/harness-registry.mjs']).reasons[job]?.some((w) => /腳本本身或它 import 的 infra\/governance\/lib\/harness-registry\.mjs/.test(w)), `${job}:--root 那一行的程式閉包照算`)
    }
  })
  check('閉包看不到、實際會讀的檔:程式開的另一支程式、相對自己位置讀的檔 → 選到那個 job;對照組:只走 import 閉包的量法漏掉它們', () => {
    const rows = [
      // runGateSelftestMeta 點名 scripts/tools/ 那一支:它 import 的、它寫到的資料檔
      ...['shifted-date', 'data-table-baseline-judge', 'visual-audit-annotations', 'visual-audit-exit-policy', 'git-path-at-rev', 'story-import-reach'].map((name) => [`scripts/lib/${name}.mjs`, 'verify-browser-datatable-baseline']),
      ['scripts/data/data-table-baseline-declared.json', 'verify-browser-datatable-baseline'],
      ['scripts/lib/data-table-visible-band.mjs', 'verify-browser-datatable-perception'], // spawnSync(process.execPath, ['scripts/gates/…'
      ['packages/design-system/ds-canonical/hooks/lib/_hook_integrity.sh', 'verify-browser-control-groups'], // resolve(dirname(fileURLToPath(import.meta.url)), '../../…')
    ]
    for (const [file, job] of rows) for (const draft of [true, false]) {
      const r = selectJobs({ files: [file], doc: ciDoc, draft })
      assert.ok(r.run.includes(job), `只改 ${file}(${draft ? '草稿' : '合併前依改動'})沒有選到 ${job}`)
    }
    // 對照組:同一支外殼只走 import 閉包 → 看不到被它開起來的那一支(修前的量法)
    for (const [shell, program] of [['scripts/tests/tools/test-data-table-baseline-invariant.mjs', 'scripts/lib/data-table-baseline-judge.mjs'], ['scripts/tests/tools/test-foreground-opaque-invariant.mjs', 'scripts/lib/token-registry-lookup.mjs']]) {
      assert.ok(!footprint([shell]).closure.includes(program), `${shell} 的 import 閉包已經有 ${program},對照組不再代表修前`)
      assert.ok(readsOfLine(`node ${shell}`).fp.closure.includes(program), `${shell} 開起來的那一支 import 的 ${program} 沒算進去`)
    }
  })
  check('刪掉或改名(點名它的檔沒跟著改)→ 選到的 job 不得比只改它少;對照組:只收存在的檔的閉包看不到它', () => {
    // 真的刪:工作樹的一份副本,檔從 git 清單與磁碟都拿掉,再用副本裡的選格工具選
    const copy = mkdtempSync(join(tmpdir(), 'ci-steps-gone-'))
    try {
      const inCopy = { cwd: copy, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }
      const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter((f) => f && existsSync(join(ROOT, f)))
      for (const f of files) { mkdirSync(dirname(join(copy, f)), { recursive: true }); cpSync(join(ROOT, f), join(copy, f), { verbatimSymlinks: true, recursive: true }) }
      symlinkSync(join(ROOT, 'node_modules'), join(copy, 'node_modules'))
      execFileSync('git', ['init', '-q'], { ...inCopy, shell: false })
      const gone = [
        ['scripts/lib/data-table-visible-band.mjs', 'verify-browser-datatable'], // import 的
        ['scripts/lib/data-table-baseline-judge.mjs', 'verify-browser-datatable-baseline'], // 被開起來的程式 import 的
        ['scripts/data/data-table-baseline-declared.json', 'verify-browser-datatable-baseline'], // 被開起來的程式寫到的資料檔
        ['packages/design-system/ds-canonical/hooks/lib/_hook_integrity.sh', 'verify-browser-control-groups'], // 相對自己位置讀的
      ]
      for (const [file, job] of gone) { rmSync(join(copy, file)); assert.ok(selectJobs({ files: [file], doc: ciDoc }).run.includes(job), `對照:只改 ${file} 沒有選到 ${job}`) }
      execFileSync('git', ['add', '-A'], { ...inCopy, shell: false })
      // 用副本裡那支工具自己的指令選(CI scope 走同一條)
      for (const [file] of gone) {
        const { run } = JSON.parse(execFileSync(process.execPath, ['scripts/gates/static/ci-steps-for-changes.mjs', '--scope', `--files=${file}`, '--json'], { ...inCopy, shell: false }))
        assert.deepEqual(selectJobs({ files: [file], doc: ciDoc }).run.filter((job) => !run.includes(job)), [], `刪掉 ${file} 之後少選了 job`)
      }
      assert.deepEqual([...importClosure('scripts/lib/刪掉了.mjs')], [], '閉包本身已經收不存在的檔,對照組不再代表修前')
    } finally { rmSync(copy, { recursive: true, force: true }) }
  })
  check('對照組:修前的量法(一行找不到腳本 = 保守)對參考建置 / film 的 shell 行判成對不出;逐指令判讀(lineFacts)判得出', () => {
    const lines = ['verify-browser-datatable-dpr2', 'verify-browser-film', 'build-reference-artifact'].flatMap((job) => ciDoc.jobs[job].steps.flatMap((step) => commandLines(step.run).map((line) => ({ job, line, functions: new Set([...String(step.run ?? '').matchAll(/(?:^|[\s;{(])([A-Za-z_][\w-]*)\s*\(\)\s*\{/gm)].map((m) => m[1])) }))))
      .filter(({ line }) => !PREP.some((re) => re.test(line)))
    const oldUnresolved = lines.filter(({ line }) => scriptsOfCommand(line).unresolved && !scriptsOfCommand(line).files.length)
    assert.ok(oldUnresolved.length >= 3, `修前量法判成對不出的行只有 ${oldUnresolved.length} 行 —— 對照組不再代表修前`)
    const stillUnknown = oldUnresolved.filter(({ line, functions }) => lineFacts(line, { functions }).unknown.length)
    assert.ok(stillUnknown.length < oldUnresolved.length, '逐指令判讀至少要判得出其中一部分')
  })
  check('改產品原始碼或範例 → 選到瀏覽器 job,理由寫明產品原始碼', () => {
    for (const file of ['packages/design-system/src/components/Button/Button.tsx', 'apps/template/src/App.stories.tsx', '.storybook/preview.tsx', 'packages/storybook-config/addons-preset.ts']) {
      assert.ok(PRODUCT_INPUTS.some((re) => re.test(file)), file)
      const r = sel([file])
      assert.equal(r.mode, 'selective')
      assert.deepEqual([...r.run].sort(), [...selectable].sort(), `${file}:每個瀏覽器 job 都掃建置出來的 story`)
      assert.match(r.reasons[r.run[0]].join(' '), /產品原始碼 \/ 建置設定改了/)
    }
    // 樣式外:DS 規則文件、變更帳本、自動產出的 llms.txt 不是產品建置輸入
    for (const file of ['packages/design-system/ds-canonical/rules/work-process.md', 'packages/design-system/ds-changes.json', 'packages/design-system/llms.txt']) assert.ok(!PRODUCT_INPUTS.some((re) => re.test(file)), file)
  })
  check('改閘腳本 → 選到跑它的那個 job、其他不選;改共用 lib → 直接 import 它的腳本所在的每個 job 都選到', () => {
    const r = sel(['scripts/gates/browser/escape-and-focus-contract-invariant.mjs'])
    assert.ok(r.run.includes('verify-browser-escape-focus-control'))
    assert.ok(!r.run.includes('verify-browser-film'), '別的 job 不因此選到')
    assert.ok(r.reasons['verify-browser-escape-focus-control'].some((w) => /腳本本身或它 import 的 scripts\/gates\/browser\/escape-and-focus-contract-invariant\.mjs/.test(w)))
    // 共用 lib:獨立量法 —— 哪些 job 的指令行呼叫的腳本原文 import 了它(只看直接 import),每一個都必須被選
    const lib = 'scripts/lib/data-table-visible-band.mjs'
    const direct = selectable.filter((job) => (ciDoc.jobs[job].steps ?? []).some((step) => [...String(step.run ?? '').matchAll(/node\s+(?:"?\$GITHUB_WORKSPACE\/)?(scripts\/[\w./-]+\.mjs)/g)]
      .some((m) => existsSync(join(ROOT, m[1])) && readFileSync(join(ROOT, m[1]), 'utf8').includes('data-table-visible-band'))))
    assert.ok(direct.length >= 2, `直接 import ${lib} 的 job 只有 ${direct.length} 個 —— 對照組沒走到`)
    const libRun = sel([lib]).run
    for (const job of direct) assert.ok(libRun.includes(job), `${job} 跑的腳本 import ${lib},卻沒被選`)
    assert.ok(libRun.length < selectable.length, '共用 lib 不是全套(只選受影響的)')
  })
  check('改 ci.yml 只動 uses: 步驟(簽出深度 / 下載產物路徑):CI 選到那個 job;本機計畫不因此列整個 job(兩面)', () => {
    const job = 'verify-browser-a11y'
    const mutated = structuredClone(ciDoc)
    const steps = mutated.jobs[job].steps
    const checkout = steps.find((s) => /^actions\/checkout@/.test(s.uses ?? ''))
    const download = steps.find((s) => /^actions\/download-artifact@/.test(s.uses ?? ''))
    assert.ok(checkout && download, '量具拿得到資料:那個 job 有簽出與下載產物兩步')
    checkout.with = { ...checkout.with, 'fetch-depth': 0 }
    download.with = { ...download.with, path: '${{ runner.temp }}/probe-path' }
    // CI:整個 job 定義比 → 選到
    const changes = workflowChanges(ciDoc, mutated)
    assert.deepEqual([...changes.jobs], [job])
    assert.ok(sel(['.github/workflows/ci.yml'], { workflowJobs: changes.jobs }).run.includes(job))
    // 本機:只比指令行與執行環境 → 不列(本機簽出永遠是完整歷史、瀏覽器照本機的裝,重跑量不到差別)
    const reader = (head) => (ref, path) => (path === '.github/workflows/ci.yml' ? yaml.stringify(ref === 'old' ? ciDoc : head) : null)
    const local = selfChanges(['.github/workflows/ci.yml'], { from: 'old', to: 'new', yaml, read: reader(mutated) })
    assert.deepEqual([[...local.changedJobs], [...local.changedLines]], [[], []])
    // 對照組:同一個 job 改執行環境(env)→ 本機也列整個 job(量具看得到改動)
    const envChanged = structuredClone(mutated); envChanged.jobs[job].env = { ...envChanged.jobs[job].env, PROBE: '1' }
    assert.deepEqual([...selfChanges(['.github/workflows/ci.yml'], { from: 'old', to: 'new', yaml, read: reader(envChanged) }).changedJobs], [job])
  })
  check('改 ci.yml:某個 job 的定義 → 選到那個 job;jobs 以外 / ci-scope / verify → 全套;沒有舊版可比 → 全套', () => {
    const mutated = structuredClone(ciDoc)
    mutated.jobs['verify-browser-film']['timeout-minutes'] = 24
    const changes = workflowChanges(ciDoc, mutated)
    assert.deepEqual([...changes.jobs], ['verify-browser-film'])
    assert.equal(changes.top, false)
    const r = sel(['.github/workflows/ci.yml'], { workflowJobs: changes.jobs })
    assert.equal(r.mode, 'selective')
    assert.ok(r.run.includes('verify-browser-film'))
    assert.ok(r.reasons['verify-browser-film'].includes('ci.yml 裡這個 job 的定義改了'))
    // 其他被選到的:它們的腳本自己讀 ci.yml(footprint 命中),不是因為定義改了;沒讀 ci.yml、定義沒改的都略過
    for (const job of r.run.filter((j) => j !== 'verify-browser-film')) {
      assert.ok(!r.reasons[job].includes('ci.yml 裡這個 job 的定義改了'), job)
      assert.ok(r.reasons[job].some((w) => w.startsWith('.github/workflows/ci.yml(')), `${job}:${r.reasons[job]}`)
    }
    assert.ok(r.run.length < selectable.length / 2, `改一個 job 的定義選到 ${r.run.length} 個`)
    const top = structuredClone(ciDoc); top.concurrency = { group: 'x' }
    assert.equal(sel(['.github/workflows/ci.yml'], { workflowTop: workflowChanges(ciDoc, top).top }).mode, 'full')
    for (const job of [SCOPE_JOB, 'verify', FULL_SUITE_JOB]) {
      const m = structuredClone(ciDoc); m.jobs[job]['timeout-minutes'] = 9
      assert.equal(sel(['.github/workflows/ci.yml'], { workflowJobs: workflowChanges(ciDoc, m).jobs }).mode, 'full', job)
    }
    const fake = { parse: (text) => yaml.parse(text) }
    assert.equal(scopeSelf(['.github/workflows/ci.yml'], [], { doc: ciDoc, yaml: fake }).workflowTop, true, '--files 沒有舊版可比 → 算 jobs 以外改了')
    const readOld = (ref, path) => (ref === 'old' && path === '.github/workflows/ci.yml' ? yaml.stringify(mutated) : null)
    assert.deepEqual([...scopeSelf(['.github/workflows/ci.yml'], ['old'], { doc: ciDoc, yaml: fake, read: readOld }).workflowJobs], ['verify-browser-film'])
    const pkgOld = { scripts: { a: '1', b: '2' }, devDependencies: { x: '1' } }
    const readPkg = (pkg) => (ref, path) => (path === 'package.json' ? JSON.stringify(ref === null ? pkg : pkgOld) : null)
    const aliasOnly = scopeSelf(['package.json'], ['old'], { doc: ciDoc, yaml: fake, read: readPkg({ ...pkgOld, scripts: { a: '1', b: '3' } }) })
    assert.deepEqual([[...aliasOnly.changedAliases], aliasOnly.pkgGlobal], [['b'], false])
    assert.equal(scopeSelf(['package.json'], ['old'], { doc: ciDoc, yaml: fake, read: readPkg({ ...pkgOld, devDependencies: { x: '2' } }) }).pkgGlobal, true)
    // 規格核對必修 2:根 package.json 的 version 不算 scripts 以外的改動(版號同步改的欄位);同時改依賴照舊算
    const bumpAndAlias = scopeSelf(['package.json'], ['old'], { doc: ciDoc, yaml: fake, read: (ref, path) => (path === 'package.json' ? JSON.stringify(ref === null ? { ...pkgOld, version: '2', scripts: { a: '1', b: '3' } } : { ...pkgOld, version: '1' }) : null) })
    assert.deepEqual([[...bumpAndAlias.changedAliases], bumpAndAlias.pkgGlobal], [['b'], false], '升版號 + 改一個 alias → 只算那個 alias')
    assert.equal(scopeSelf(['package.json'], ['old'], { doc: ciDoc, yaml: fake, read: (ref, path) => (path === 'package.json' ? JSON.stringify(ref === null ? { ...pkgOld, version: '2', devDependencies: { x: '2' } } : { ...pkgOld, version: '1' }) : null) }).pkgGlobal, true, '升版號 + 改依賴 → 照舊')
  })
  check('BL-680:殘留的打包檔(scripts/.gate-bundles/,.gitignore 忽略)不進「這支腳本讀哪些檔」;對照組:修前(不看 .gitignore)會讀進裡面的路徑字面', () => {
    const importer = readFileSync(join(ROOT, 'scripts/tests/test-agent-fab-drag-zones.mjs'), 'utf8')
    assert.match(importer, /\.\.\/\.gate-bundles\//, '量具前提:真的有測試 import 打包檔')
    const bundle = `scripts/.gate-bundles/closure-probe-${process.pid}.mjs`
    writeFileSync(join(ROOT, bundle), "export const snapshot = 'template/ds-product-template/package.json'\n")
    try {
      assert.equal(importClosure(bundle).size, 0)
      assert.deepEqual(footprint([bundle]).paths, [])
      assert.ok(importClosure(bundle, new Set(), () => false).has(bundle), '對照組失效:不看 .gitignore 也沒收進去')
    } finally { rmSync(join(ROOT, bundle), { force: true }) }
    assert.ok(importClosure('scripts/tests/test-agent-fab-drag-zones.mjs').has('scripts/tests/test-agent-fab-drag-zones.mjs'), '進版控的檔照收')
  })
  check('一份原始碼只讀一次、只剖一次;內容變了(大小一樣)、別棵樹的同名檔、刪掉 → 不沿用', () => {
    const trees = [mkdtempSync(join(tmpdir(), 'source-cache-')), mkdtempSync(join(tmpdir(), 'source-cache-'))]
    try {
      const [one, other] = trees.map((dir) => join(dir, 'x.mjs'))
      writeFileSync(one, 'old')
      writeFileSync(other, 'two')
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150) // 剛寫完的不留,等過了那段時間才留
      let parsed = 0
      const read = (path) => { const source = sourceAt(path); return source && source.as('probe', (text) => { parsed += 1; return text }) }
      assert.deepEqual([read(one), read(one), read(one), parsed], ['old', 'old', 'old', 1], '沒變的檔只剖一次')
      assert.equal(read(other), 'two', '別棵樹的同名檔')
      writeFileSync(one, 'new')
      assert.equal(read(one), 'new', '同大小、換內容')
      writeFileSync(one, 'NEW')
      assert.equal(read(one), 'NEW', '剛寫完馬上又寫一次,大小也一樣')
      rmSync(one)
      assert.deepEqual([sourceAt(one), sourceAt(trees[0])], [null, null], '刪掉的、資料夾')
    } finally { for (const dir of trees) rmSync(dir, { recursive: true, force: true }) }
  })
  check('分類不到的路徑 / 選 job 的程式本身 / lock → 全套(寧多勿少)', () => {
    const unknown = sel(['zzz-unclassified/new.txt'])
    assert.equal(unknown.mode, 'full')
    assert.deepEqual([...unknown.run].sort(), [...selectable].sort())
    assert.deepEqual(unknown.skip, {})
    assert.match(unknown.fullReasons.join(' '), /分類不到的路徑 1 個\(例 zzz-unclassified\/new\.txt\)/)
    assert.equal(sel(['governance/backlog/items.json', 'zzz-unclassified/new.txt']).mode, 'full', '混一個分類不到的也全套')
    assert.equal(sel(['scripts/gates/static/ci-steps-for-changes.mjs']).mode, 'full')
    assert.ok(importClosure('scripts/gates/static/ci-steps-for-changes.mjs').size >= 1)
    assert.equal(sel(['package-lock.json']).mode, 'full')
    assert.equal(sel(['package.json'], { pkgGlobal: true }).mode, 'full')
  })
  // BL-499(0.1.0-beta.164):瀏覽器 job 的建置改在 build-browser-artifact 做一次、經 artifact 取回。建置腳本只出現在那個 job,
  // 選 job 與本機前置都要沿 needs 走到它 —— 否則改建置腳本(gen-build-info 等)會略過每個吃那份建置的瀏覽器 job。
  const BUILD_JOB = 'build-browser-artifact'
  const consumers = Object.keys(ciDoc.jobs).filter((key) => buildUpstreams(ciDoc, ciDoc.jobs[key]).length)
  check('真 ci.yml(BL-499):還原共用建置的 job 都等 build-browser-artifact、都是可略過的瀏覽器 job;建置 job 自己沒有 needs / if、不裝瀏覽器', () => {
    assert.ok(consumers.length >= 29, `還原共用建置的 job 只有 ${consumers.length} 個 —— 量具沒拿到資料`)
    for (const key of consumers) {
      assert.deepEqual(buildUpstreams(ciDoc, ciDoc.jobs[key]), ['verify-browser-datatable-pinned', 'verify-browser-datatable-baseline'].includes(key) ? [BUILD_JOB, 'build-reference-artifact'] : [BUILD_JOB], key)
      assert.ok(selectable.includes(key), `${key} 不是可略過的瀏覽器 job`)
      // 候選自己的建置行(整行就是 npm run build:lib / build-storybook);參考(main)建置在 tmp/ref-src 裡 `(cd … && npm run build:lib …)`,不算
      assert.ok(!(ciDoc.jobs[key].steps ?? []).some((step) => commandLines(step.run).some((line) => /^npm run (build:lib|build-storybook)$/.test(line))), `${key} 還自己建置`)
    }
    const build = ciDoc.jobs[BUILD_JOB]
    assert.deepEqual([build.needs ?? null, build.if ?? null, build.env?.GOVERNANCE_BROWSER_REQUIRED ?? null], [null, null, null])
    assert.deepEqual(buildUpstreams(ciDoc, ciDoc.jobs.verify), [], 'fan-in 只等結果、不吃上游的建置')
  })
  check('本機前置(BL-499):吃共用建置的步驟,前置 = 建置 job 的 build:lib / build-storybook + 自己的 Chromium / 字型;artifact 打包 / 還原那兩行不列、也不進檢查指令', () => {
    const consumerSteps = ciSteps(ciDoc).filter((step) => consumers.includes(step.job))
    assert.ok(consumerSteps.length >= 30)
    for (const step of consumerSteps) {
      for (const line of ['npm run --silent setup:dependencies', 'npm run build:lib', 'npm run build-storybook']) assert.ok(step.prep.includes(line), `${step.job} › ${step.step} 前置缺 ${line}`)
      assert.ok(!step.prep.some((line) => ARTIFACT_TRANSPORT.test(line)), `${step.job}:還原那一行不該是本機前置`)
      assert.equal(step.buildsStorybook, true, step.job)
    }
    assert.ok(!ciSteps(ciDoc).some((step) => step.commands.some((line) => ARTIFACT_TRANSPORT.test(line))), '打包 / 還原是準備步驟,不是檢查')
    assert.ok(ciSteps(ciDoc, { keepPrep: true }).some((step) => step.job === BUILD_JOB && step.commands.includes('npm run build-storybook')), 'keepPrep(深度稽核作證)要看得到建置 job 跑 build-storybook')
  })
  check('選 job(BL-499):改建置腳本 / 建置 job 的定義 → 每個吃共用建置的 job 都選到,理由指名它等的 job;對照組:把 needs 拿掉 → 改建置腳本時大半選不到', () => {
    const script = 'scripts/gates/static/gen-build-info.mjs'
    const r = sel([script])
    assert.equal(r.mode, 'selective', r.fullReasons.join(' / '))
    for (const key of consumers) {
      assert.ok(r.run.includes(key), `${key} 沒被選:改 ${script}(Storybook 建置的最後一步)`)
      assert.ok(r.reasons[key].includes(`它等的 job ${BUILD_JOB} 的準備步驟的程式改了(${script})`), `${key}:${r.reasons[key]}`)
    }
    const mutated = structuredClone(ciDoc)
    mutated.jobs[BUILD_JOB].steps.push({ name: 'x', run: 'echo x' })
    const def = sel(['.github/workflows/ci.yml'], { workflowJobs: workflowChanges(ciDoc, mutated).jobs })
    assert.equal(def.mode, 'selective')
    for (const key of consumers) assert.ok(def.reasons[key]?.includes(`ci.yml 裡它等的 job ${BUILD_JOB} 的定義改了`), key)
    // 對照組:同一份 ci.yml,只把瀏覽器 job 的 needs 改回只等 ci-scope(= 修前的量法看不到上游)→ 大半的 job 對建置腳本的改動選不到
    //(還選得到的是自己另有理由的:閘腳本原文寫到 scripts/、會逐支讀 scripts 底下的程式。DataTable 三個 job 參考建置那一步在 tmp/ref-src 裡跑的是 main 的建置腳本,
    // BL-340「閘的輸入縮到真的讀的」 起不再算成這個 job 讀候選的 gen-build-info.mjs)
    const detached = structuredClone(ciDoc)
    for (const key of consumers) detached.jobs[key].needs = SCOPE_JOB
    const blind = selectJobs({ files: [script], doc: detached, self: {} })
    const lost = consumers.filter((key) => !blind.run.includes(key))
    assert.ok(lost.length >= consumers.length / 2, `拿掉 needs 只少選 ${lost.length} / ${consumers.length} 個 —— 對照組不再代表「看不到上游」`)
    for (const key of consumers.filter((k) => blind.run.includes(k))) assert.ok(!blind.reasons[key].some((w) => w.startsWith('它等的 job')), key)
  })
  check('fan-in / 全套判定(BL-499):build-browser-artifact 紅 → 它自己紅、等它的瀏覽器 job 被 GitHub 給 skipped 也是紅(不是依改動略過的綠)', () => {
    const needs = {
      [SCOPE_JOB]: { result: 'success', outputs: { mode: 'full', run: '["verify-browser-cursor","verify-browser-a11y"]', skip: '{}' } },
      [BUILD_JOB]: { result: 'failure', outputs: {} },
      'verify-browser-cursor': { result: 'skipped', outputs: {} },
      'verify-browser-a11y': { result: 'skipped', outputs: {} },
      'verify-static': { result: 'success', outputs: {} },
    }
    const fan = fanInVerdict(needs)
    assert.equal(fan.ok, false)
    assert.match(fan.problems.join(' / '), new RegExp(`${BUILD_JOB} 的結果是 failure`))
    assert.match(fan.problems.join(' / '), /verify-browser-cursor 的結果是 skipped/)
    // 草稿依改動那一輪也一樣:在要跑的清單裡卻 skipped = 紅
    const draft = fanInVerdict({ ...needs, [SCOPE_JOB]: { result: 'success', outputs: { mode: 'selective', run: '["verify-browser-cursor"]', skip: '{"verify-browser-a11y":"x"}' } } })
    assert.equal(draft.ok, false)
    assert.match(draft.problems.join(' / '), /verify-browser-cursor 的結果是 skipped/)
    const full = fullSuiteVerdict({ ...needs, [FAN_IN_JOB]: { result: 'failure', outputs: {} } })
    assert.equal(full.ok, false)
    assert.match(full.problems.join(' / '), new RegExp(`${BUILD_JOB} 的結果是 failure`))
    assert.match(full.problems.join(' / '), /verify-browser-a11y 的結果是 skipped/)
  })
  check('fan-in 判定:略過的必須正好是點名的而且是 skipped(印「依改動略過」),其餘必須 success;ci-scope 沒成功 / 輸出讀不懂 = 紅', () => {
    const needs = (over = {}, scope = {}) => ({
      [SCOPE_JOB]: { result: 'success', outputs: { run: '["b"]', skip: '{"c":"改到的 1 個檔都不在這個 job 讀的範圍"}', ...scope } },
      a: { result: 'success', outputs: {} }, b: { result: 'success', outputs: {} }, c: { result: 'skipped', outputs: {} }, ...over,
    })
    const ok = fanInVerdict(needs())
    assert.equal(ok.ok, true, ok.problems.join(' / '))
    assert.deepEqual(ok.skipped, ['c'])
    assert.ok(ok.lines.includes('c=skipped(依改動略過:改到的 1 個檔都不在這個 job 讀的範圍)'))
    const red = (n, re) => { const v = fanInVerdict(n); assert.equal(v.ok, false); assert.match(v.problems.join(' / '), re) }
    red(needs({ a: { result: 'skipped' } }), /a 的結果是 skipped/)
    red(needs({ b: { result: 'failure' } }), /b 的結果是 failure/)
    red(needs({ c: { result: 'success' } }), /c 在依改動略過的清單,結果卻是 success/)
    red(needs({ c: { result: 'failure' } }), /應該是 skipped/)
    red(needs({ [SCOPE_JOB]: { result: 'failure', outputs: {} } }), /ci-scope 的結果是 failure/)
    red(needs({}, { skip: 'not json' }), /輸出讀不懂/)
    red(needs({}, { run: '{}' }), /輸出讀不懂/)
    red(needs({}, { skip: '{"zzz":"x","c":"y"}' }), /略過清單點名 zzz,但它不是這個 fan-in 的上游/)
    red(needs({}, { run: '["b","c"]' }), /c 同時在要跑與略過的清單/)
    red(null, /讀不到 needs/)
    const { [SCOPE_JOB]: _scope, ...withoutScope } = needs()
    red(withoutScope, /needs 裡沒有 ci-scope/)
  })
  check('Full suite 那一格的判定(--full-suite,BL-340 選項 B):全套那一輪每個上游都 success、skip 空;selective 不判(exit 0);ci-scope 紅 / mode 空 = 紅', () => {
    const needs = (over = {}, scope = {}, result = 'success') => ({
      [SCOPE_JOB]: { result, outputs: { mode: 'full', run: '["b","c"]', skip: '{}', ...scope } },
      a: { result: 'success', outputs: {} }, b: { result: 'success', outputs: {} }, c: { result: 'success', outputs: {} }, [FAN_IN_JOB]: { result: 'success', outputs: {} }, ...over,
    })
    const ok = fullSuiteVerdict(needs())
    assert.equal(ok.ok, true, ok.problems.join(' / '))
    assert.equal(ok.mode, 'full')
    assert.deepEqual(ok.lines, ['a=success', 'b=success', 'c=success', `${FAN_IN_JOB}=success`])
    const red = (n, re) => { const v = fullSuiteVerdict(n); assert.equal(v.ok, false, `該紅:${re}`); assert.match(v.problems.join(' / '), re) }
    red(needs({}, { skip: '{"c":"依改動略過"}' }), /mode = full 卻點名略過 1 個 job\(例 c\)/)
    red(needs({ [FAN_IN_JOB]: { result: 'failure' } }), new RegExp(`${FAN_IN_JOB} 的結果是 failure`))
    red(needs({ b: { result: 'skipped' } }), /b 的結果是 skipped\(全套每一個都要 success;skipped = 這一輪沒跑它,不是全套\)/)
    red(needs({ b: { result: 'cancelled' } }), /b 的結果是 cancelled/)
    red(needs({}, { mode: '' }), /mode 是「」\(要 full 或 pre-merge\)/)
    red(needs({}, {}, 'failure'), /ci-scope 的結果是 failure/)
    red(needs({}, { skip: 'not json' }), /skip 讀不懂/)
    const { [FAN_IN_JOB]: _verify, ...withoutVerify } = needs()
    red(withoutVerify, /needs 裡沒有 verify/)
    const { [SCOPE_JOB]: _scope, ...withoutScope } = needs()
    red(withoutScope, /needs 裡沒有 ci-scope/)
    red(null, /讀不到 needs/)
    // selective(草稿依改動那一輪):這一輪這個 job 叫依改動那個名字,只印說明、exit 0(紅了會在每個草稿留紅 X、release:auto 看到紅會停)
    const selective = fullSuiteVerdict(needs({ c: { result: 'skipped' } }, { mode: 'selective', skip: '{"c":"x"}' }))
    assert.deepEqual([selective.mode, selective.ok, selective.problems], ['selective', true, []])
    assert.match(selective.lines[0], /不是全套/)
    // 對照組(fail closed):ci-scope 紅了,它的 outputs 寫 selective 也不採信 —— mode 當空字串、判紅(名字那一層同樣落到全套那個名字)
    const scopeRed = fullSuiteVerdict(needs({ c: { result: 'skipped' } }, { mode: 'selective', skip: '{"c":"x"}' }, 'failure'))
    assert.deepEqual([scopeRed.mode, scopeRed.ok], ['', false], 'ci-scope 沒成功時不信它的 mode')
    // CLI:讀 CI_NEEDS、印 ::notice / ::error、exit 0 / 1(ci.yml 的 full-suite job 原樣呼叫這一行)
    const cli = (value) => spawnSync(process.execPath, ['--', 'scripts/gates/static/ci-steps-for-changes.mjs', '--full-suite'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, CI_NEEDS: value, GITHUB_STEP_SUMMARY: '' } })
    const green = cli(JSON.stringify(needs()))
    assert.equal(green.status, 0, green.stdout + green.stderr)
    assert.match(green.stdout, /✓ Full suite:全套綠:4 個上游都 success/)
    // BL-578 附加(0.1.0-beta.167):合併前那一輪相對 main 依改動(mode = pre-merge)—— 名字是全套那一個,判:點名略過的正好 skipped、其餘(含 verify)success,
    // 而且略過的每個 job 在比較基準 main(verified-base)那一輪 push CI 都 success(規格核對必修 1:這個 job 自己讀,與 release:auto 同一支 baseEvidenceVerdict)
    const BASE = 'a1'.repeat(20)
    const pre = (over = {}, scope = {}) => needs(over, { mode: 'pre-merge', run: '["b"]', skip: '{"c":"改到的 1 個檔都不在這個 job 讀的範圍"}', 'verified-base': BASE, 'skip-names': '{"c":["C job (x)","C job (y)"]}', ...scope })
    const job = (name, conclusion = 'success', status = 'completed') => ({ name, status, conclusion })
    const base = (jobs = [job('C job (x)'), job('C job (y)'), job('B job')], over = {}) => ({ status: 'read', sha: BASE, runId: 7, jobs, detail: null, ...over })
    const preRed = (n, b, re) => { const v = fullSuiteVerdict(n, { base: b }); assert.equal(v.ok, false, `該紅:${re}`); assert.match(v.problems.join(' / '), re) }
    const preOk = fullSuiteVerdict(pre({ c: { result: 'skipped' } }), { base: base() })
    assert.deepEqual([preOk.mode, preOk.ok, preOk.problems], ['pre-merge', true, []])
    assert.ok(preOk.lines.some((l) => /^c=skipped\(相對 main 依改動略過:/.test(l)))
    assert.ok(preOk.lines.some((l) => /依改動略過的 1 個 job\(GitHub 上 2 個名字\)在 main a1a1a1a1a1a1 那一輪 push CI\(run 7\)都 success/.test(l)), preOk.lines.join(' / '))
    preRed(pre({ c: { result: 'success' } }), base(), /c 在依改動略過的清單,結果卻是 success\(應該是 skipped\)/)
    preRed(pre({ c: { result: 'skipped' }, b: { result: 'skipped' } }), base(), /b 的結果是 skipped\(相對 main 的改動要它跑,要 success\)/)
    preRed(pre({ c: { result: 'skipped' }, [FAN_IN_JOB]: { result: 'failure' } }), base(), new RegExp(`${FAN_IN_JOB} 的結果是 failure`))
    preRed(pre({ c: { result: 'skipped' } }, { skip: 'not json' }), base(), /skip 讀不懂/)
    preRed(pre({ c: { result: 'skipped' } }, { skip: '{"c":"x","zzz":"y"}' }), base(), /略過清單點名 zzz,但它不是可略過的上游/)
    preRed(pre({ c: { result: 'skipped' } }, { skip: `{"c":"x","${FAN_IN_JOB}":"y"}` }), base(), new RegExp(`略過清單點名 ${FAN_IN_JOB}`))
    // 必修 1 兩面:等價證據缺任何一塊 → 紅(fail closed);上面 preOk 是同一份輸入只差 base
    preRed(pre({ c: { result: 'skipped' } }), null, /讀到的 main CI 是 \(沒讀\)/)
    preRed(pre({ c: { result: 'skipped' } }), base(null, { status: 'unreadable', detail: 'HTTP 403' }), /讀不到比較基準 main a1a1a1a1a1a1 那一輪 CI\(HTTP 403\)/)
    preRed(pre({ c: { result: 'skipped' } }), base(null, { status: 'running' }), /還在跑/)
    preRed(pre({ c: { result: 'skipped' } }), base([job('C job (x)'), job('C job (y)', 'failure')]), /依改動略過的「C job \(y\)」在比較基準 main a1a1a1a1a1a1 那一輪\(run 7\)是 completed\/failure/)
    preRed(pre({ c: { result: 'skipped' } }), base([job('C job (x)'), job('C job (y)', 'cancelled')]), /completed\/cancelled/)
    preRed(pre({ c: { result: 'skipped' } }), base([job('C job (x)')]), /「C job \(y\)」.*缺席/)
    preRed(pre({ c: { result: 'skipped' } }), base(undefined, { sha: 'b2'.repeat(20) }), /讀到的 main CI 是 b2b2b2b2b2b2,不是選法比的 main a1a1a1a1a1a1/)
    preRed(pre({ c: { result: 'skipped' } }, { 'verified-base': '' }), base(), /沒有輸出比較基準\(verified-base「」\)/)
    preRed(pre({ c: { result: 'skipped' } }, { 'skip-names': '{}' }), base(), /skip-names 沒有「c」在 GitHub 上的名字/)
    preRed(pre({ c: { result: 'skipped' } }, { 'skip-names': '{"c":[]}' }), base(), /skip-names 沒有「c」/)
    preRed(pre({ c: { result: 'skipped' } }, { 'skip-names': 'not json' }), base(), /skip-names 沒有「c」/)
    assert.deepEqual(premergeBaseProblems({}, [], null), { problems: [], lines: [] }, '沒有略過的 → 不需要證據')
    const noSkip = fullSuiteVerdict(pre({ c: { result: 'success' } }, { skip: '{}', run: '["b","c"]' }))
    assert.equal(noSkip.ok, true, `合併前那一輪沒有略過任何 job → 不讀 main(${noSkip.problems.join(' / ')})`)
    // CLI:這個 job 沒有 GITHUB_TOKEN → 讀不到 → 紅(exit 1);讀得到的那一面在 CI 上量(GITHUB_TOKEN + actions: read),本機以真 API 兩面重放見證據檔 v17
    const preCli = spawnSync(process.execPath, ['--', 'scripts/gates/static/ci-steps-for-changes.mjs', '--full-suite'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, CI_NEEDS: JSON.stringify(pre({ c: { result: 'skipped' } })), GITHUB_STEP_SUMMARY: '', GITHUB_TOKEN: '' } })
    assert.equal(preCli.status, 1, preCli.stdout + preCli.stderr)
    assert.match(preCli.stdout, /::error title=Full suite::讀不到比較基準 main a1a1a1a1a1a1 那一輪 CI\(這個 job 沒有 GITHUB_TOKEN/)
    assert.equal(cli(JSON.stringify(pre({ c: { result: 'success' } }))).status, 1, '合併前那一輪:點名略過的卻跑了 = 紅(exit 1)')
    // 還在跑 → 重讀到期限;到期仍在跑照 running 回(判紅),跑完了回讀到的那一次
    {
      let t = 0
      const reads = [{ status: 'running', sha: BASE, runId: 7 }, { status: 'running', sha: BASE, runId: 7 }, base()]
      const settled = settleBaseEvidence(() => reads.shift(), { waitMs: 120_000, pollMs: 30_000, now: () => t, sleep: (ms) => { t += ms }, log: () => {} })
      assert.equal(settled.status, 'read', '跑完了 → 回讀到的那一次')
      assert.equal(t, 60_000, '重讀兩次')
      t = 0
      const stuck = settleBaseEvidence(() => ({ status: 'running', sha: BASE, runId: 7 }), { waitMs: 120_000, pollMs: 30_000, now: () => t, sleep: (ms) => { t += ms }, log: () => {} })
      assert.deepEqual([stuck.status, t], ['running', 120_000], '到期仍在跑 → running(最後一次重讀落在期限上,不睡過期限)')
      assert.equal(settleBaseEvidence(() => ({ status: 'unreadable' }), { waitMs: 0 }).status, 'unreadable', '讀不到不重讀(不是「還沒有裁決」)')
    }
    const sel = cli(JSON.stringify(needs({ c: { result: 'skipped' } }, { mode: 'selective', skip: '{"c":"x"}' })))
    assert.equal(sel.status, 0, sel.stdout + sel.stderr)
    assert.match(sel.stdout, /::notice title=依改動那一輪,不是全套::/)
    const bad = cli(JSON.stringify(needs({ b: { result: 'skipped' } })))
    assert.equal(bad.status, 1)
    assert.match(bad.stdout, /::error title=Full suite::b 的結果是 skipped/)
    assert.equal(cli('not json').status, 1, 'CI_NEEDS 讀不懂 = 紅')
  })
  check('CI 輸入:非 PR → 全套;正式 PR → 合併前那一輪只跟 main 比;草稿的每個 job 跟它自己上次 success 的狀態比(三份 diff 的聯集);沒有 / commit 不在 / 共同祖先不只一個 → 跟 main 比', () => {
    const H = (c) => c.repeat(40)
    // 一份 diff = 兩個檔,其中一個檔名有中文與空白(git 的 -z 輸出)
    const pairFiles = (a, b) => [`${a}..${b}.txt`, `文件/${a.slice(0, 1)} 到 ${b.slice(0, 1)}.md`]
    const fakeGit = ({ parents = [H('m'), H('b'), H('h')], mergeBase = {}, missing = new Set() } = {}) => (...args) => {
      if (args[0] === 'rev-list') return parents.join(' ')
      if (args[0] === 'merge-base') { if (args.slice(2).some((r) => missing.has(r))) throw new Error('bad object'); return mergeBase[`${args[2]}..${args[3]}`] ?? H('a') }
      if (args[0] === 'diff') { if (args.slice(4).some((r) => missing.has(r))) throw new Error('bad object'); assert.equal(args[2], '-z', '檔名一律 NUL 分隔(BL-832)'); return `${pairFiles(args[4], args[5]).join('\0')}\0` }
      throw new Error(args.join(' '))
    }
    const marker = (jobs) => JSON.stringify({ version: 2, jobs })
    const two = marker({ x: { head: H('1'), base: H('2'), run: 9 }, y: { head: H('1'), base: H('2'), run: 9 }, z: { head: H('7'), base: H('2'), run: 8 } })
    assert.match(ciScopeInputs({ event: 'push', draft: '', gitRun: fakeGit() }).full[0], /事件 push 一律跑全套/)
    const ready = ciScopeInputs({ event: 'pull_request', draft: 'false', markerText: two, gitRun: fakeGit() })
    // BL-578 附加(0.1.0-beta.167):正式 PR = 合併前那一輪,只跟 main 比(不看標記,即使標記裡有 job 的上次狀態)
    assert.deepEqual([ready.full, ready.premerge], [[], true])
    assert.deepEqual(ready.groups, [{ jobs: null, files: pairFiles(H('b'), 'HEAD'), oldRefs: [H('b')], basis: `main 最新 ${H('b').slice(0, 8)}(合併前:這個 PR 在 main 上的全部改動)` }], '正式 PR:只有跟 main 比的那一組')
    assert.deepEqual([ready.verified, Object.keys(ready.prior)], [{ head: H('h'), base: H('b') }, ['x', 'y', 'z']], '正式 PR 也帶前一份標記(合併前那一輪接著記)')
    assert.match(ciScopeInputs({ event: 'pull_request', draft: 'false', gitRun: fakeGit({ parents: [H('m'), H('b')] }) }).full[0], /不是 PR 的合併 commit/, '正式 PR 判不出改了什麼 → 全套(fail closed)')
    assert.match(ciScopeInputs({ event: 'pull_request', draft: 'true', gitRun: fakeGit({ parents: [H('m'), H('b')] }) }).full[0], /不是 PR 的合併 commit/)
    const noMarker = ciScopeInputs({ event: 'pull_request', draft: 'true', gitRun: fakeGit() })
    assert.deepEqual(noMarker.groups, [{ jobs: null, files: pairFiles(H('b'), 'HEAD'), oldRefs: [H('b')], basis: `main 最新 ${H('b').slice(0, 8)}(這個 PR 在 main 上的全部改動)` }])
    const grouped = ciScopeInputs({ event: 'pull_request', draft: 'true', markerText: two, gitRun: fakeGit({ mergeBase: { [`${H('2')}..${H('1')}`]: H('3'), [`${H('b')}..${H('h')}`]: H('4') } }) })
    assert.deepEqual(grouped.groups.map((g) => g.jobs), [['x', 'y'], ['z'], null], '同一個狀態的併成一組,其餘一組跟 main 比')
    assert.deepEqual(grouped.groups[0].files, [...pairFiles(H('1'), H('h')), ...pairFiles(H('2'), H('b')), ...pairFiles(H('3'), H('4'))].sort(), 'PR 端 / main 端 / 共同祖先三份 diff')
    assert.deepEqual(grouped.groups[0].oldRefs, [H('1'), H('2')])
    const gone = ciScopeInputs({ event: 'pull_request', draft: 'true', markerText: two, gitRun: fakeGit({ missing: new Set([H('1')]) }) })
    assert.deepEqual(gone.groups.map((g) => g.jobs), [['z'], null], 'force push 之後上次的 head 不在 → 那幾個 job 跟 main 比')
    const twoBases = (...args) => (args[0] === 'merge-base' ? `${H('5')}\n${H('6')}\n` : fakeGit()(...args))
    assert.deepEqual(ciScopeInputs({ event: 'pull_request', draft: 'true', markerText: two, gitRun: twoBases }).groups.map((g) => g.jobs), [null], '共同祖先不只一個 → 跟 main 比')
    for (const bad of ['not json', '{"head":"x","base":"y"}', 'null', marker({ x: { head: 'short', base: H('2') } })]) assert.deepEqual(parseScopeMarker(bad), {}, bad)
  })
  check('標記:這一輪 success 的記成這一輪的狀態;紅的拿掉;略過 / 取消的沿用前一筆;不是可略過的 job 不記', () => {
    const H = (c) => c.repeat(40)
    const prior = { a: { head: H('1'), base: H('2'), run: '1' }, b: { head: H('1'), base: H('2'), run: '1' }, c: { head: H('1'), base: H('2'), run: '1' }, d: { head: H('1'), base: H('2'), run: '1' } }
    const needs = { [SCOPE_JOB]: { result: 'success', outputs: { run: '["a","b","e"]', skip: '{"c":"r","d":"r"}' } }, a: { result: 'success' }, b: { result: 'failure' }, c: { result: 'skipped' }, d: { result: 'cancelled' }, e: { result: 'success' }, 'verify-static': { result: 'success' } }
    const next = nextScopeMarker({ prior, needs, verified: { head: H('c'), base: H('b') }, runId: 77 })
    assert.deepEqual(next, { version: 2, jobs: { a: { head: H('c'), base: H('b'), run: '77' }, e: { head: H('c'), base: H('b'), run: '77' }, c: prior.c, d: prior.d } })
    assert.deepEqual(parseScopeMarker(JSON.stringify(next)), next.jobs, '寫出去的讀得回來')
  })
  check('各組各自選、合成一份:跟上次 success 的狀態比只差待辦 → 略過;跟 main 比有產品原始碼 → 跑;理由寫明跟哪個狀態比', () => {
    const [first, second] = selectable
    const r = selectForGroups({ doc: ciDoc, groups: [
      { jobs: [first], files: ['governance/backlog/items.json'], oldRefs: [], basis: '上次 success 的狀態 S' },
      { jobs: null, files: ['packages/design-system/src/components/Button/Button.tsx'], oldRefs: [], basis: 'main 最新' },
    ] })
    assert.ok(!r.run.includes(first))
    assert.match(r.skip[first], /^跟上次 success 的狀態 S比,改到的 1 個檔都不在這個 job 讀的範圍/)
    assert.ok(r.run.includes(second))
    assert.equal(r.run.length, selectable.length - 1)
    assert.equal(r.mode, 'selective')
    const unknownInOne = selectForGroups({ doc: ciDoc, groups: [{ jobs: [first], files: ['zzz-unclassified/new.txt'], oldRefs: [], basis: 'S' }, { jobs: null, files: ['governance/backlog/items.json'], oldRefs: [], basis: 'main' }] })
    assert.deepEqual(unknownInOne.run, [first], '分類不到的路徑只出現在某一組 → 那一組全跑')
    assert.match(unknownInOne.fullReasons[0], /^跟S比:分類不到的路徑/)
    assert.equal(selectForGroups({ doc: ciDoc, groups: [], full: ['正式 PR'] }).mode, 'full')
  })
  check('合併前那一輪(premerge,BL-578 附加):只改治理文件 / 待辦 → 不要求瀏覽器 job;改 .tsx → 要求;改 CI 設定 → 全套;分類不到 → 全套;同一份改動草稿照舊 selective', () => {
    const pre = (files) => selectForGroups({ doc: ciDoc, premerge: true, groups: [{ jobs: null, files, oldRefs: [], basis: 'main 最新' }] })
    const docsOnly = pre(['governance/backlog/items.json', 'AGENTS.md', 'governance/memory/feedback_solo_dev_workflow.md'])
    assert.deepEqual([docsOnly.mode, docsOnly.run, Object.keys(docsOnly.skip).length], ['pre-merge', [], selectable.length], '只改治理文件 / 待辦:瀏覽器 job 一個都不要求')
    const tsx = pre(['packages/design-system/src/components/Button/button.tsx'])
    assert.deepEqual([tsx.mode, tsx.run.length], ['full', selectable.length], '改一支 .tsx:吃產品建置的瀏覽器 job 全要求')
    const gate = pre(['scripts/gates/browser/data-table-invariants.mjs'])
    assert.equal(gate.mode, 'pre-merge')
    assert.ok(gate.run.includes('verify-browser-datatable') && gate.run.length < selectable.length, `改一支 DataTable 瀏覽器閘:要求讀它的 job、不要求其餘(${gate.run.join(', ')})`)
    for (const wf of ['.github/workflows/ci.yml', '.github/workflows/verify-published-consumer.yml']) {
      const r = pre([wf])
      assert.equal(r.mode, 'full', `改 ${wf} → 全套`)
      assert.ok(r.fullReasons.some((x) => /CI 設定改了/.test(x)), r.fullReasons.join(' / '))
    }
    assert.equal(pre(['zzz-unclassified/new.txt']).mode, 'full', '分類不到 → 全套(選法讀不出 = fail closed)')
    // 規格核對必修 2:只升版號(版號同步那幾個欄位)不算任何 job 的輸入 —— 結構化比(兩邊解析、拿掉版號欄再比),其餘差異照舊
    {
      const lockOld = JSON.stringify({ name: 'r', version: '1.0.0-beta.1', lockfileVersion: 3, packages: { '': { name: 'r', version: '1.0.0-beta.1', workspaces: ['packages/*'] }, 'packages/ds': { name: '@x/ds', version: '1.0.0-beta.1' }, 'node_modules/@x/ds': { resolved: 'packages/ds', link: true }, 'node_modules/yaml': { version: '2.8.1', integrity: 'sha512-a' } } }, null, 2)
      const bump = (text, v, mutate = () => {}) => { const j = JSON.parse(text); j.version = v; for (const [k, e] of Object.entries(j.packages ?? {})) if (!k.includes('node_modules/') && e.version) e.version = v; mutate(j); return `${JSON.stringify(j, null, 2)}\n` }
      const lockNew = bump(lockOld, '1.0.0-beta.2')
      const pkgOld = JSON.stringify({ name: '@x/ds', version: '1.0.0-beta.1', dependencies: { yaml: '2.8.1' } }, null, 2)
      const pkgNew = bump(pkgOld, '1.0.0-beta.2')
      assert.equal(versionOnlyChange('package-lock.json', lockOld, lockNew), true, '鎖檔只升 root / workspace 版號')
      assert.equal(versionOnlyChange('packages/ds/package.json', pkgOld, pkgNew), true, 'package.json 只升 version')
      assert.equal(versionOnlyChange('.claude-plugin/marketplace.json', '{"metadata":{"version":"1"},"plugins":[{"name":"p","version":"1"}]}', '{"metadata":{"version":"2"},"plugins":[{"name":"p","version":"2"}]}'), true, '外掛清單每一層的 version')
      assert.equal(versionOnlyChange('package-lock.json', lockOld, bump(lockOld, '1.0.0-beta.2', (j) => { j.packages['node_modules/yaml'].version = '2.8.2' })), false, '升版號 + 改一個依賴版本 → 不是只改版號')
      assert.equal(versionOnlyChange('package-lock.json', lockOld, bump(lockOld, '1.0.0-beta.2', (j) => { j.packages['node_modules/yaml'].integrity = 'sha512-b' })), false, '依賴條目任何欄位變 → 不是只改版號')
      assert.equal(versionOnlyChange('packages/ds/package.json', pkgOld, bump(pkgOld, '1.0.0-beta.2', (j) => { j.dependencies.yaml = '2.8.2' })), false, 'package.json 升版號 + 改依賴 → 不是')
      assert.equal(versionOnlyChange('package-lock.json', lockOld, '{ not json'), false, '鎖檔解析失敗 → 照改到算')
      assert.equal(versionOnlyChange('package-lock.json', null, lockNew), false, '舊版讀不到 → 照改到算')
      assert.equal(versionOnlyChange('package-lock.json', lockOld, lockOld), false, '沒改不算(不在改動清單)')
      assert.equal(versionOnlyChange('scripts/x.json', '{"version":"1"}', '{"version":"2"}'), false, '版號同步以外的檔不認')
      const files = { 'package-lock.json': [lockOld, lockNew], 'packages/ds/package.json': [pkgOld, pkgNew] }
      const readFile = (over = {}) => (ref, path) => { const pair = over[path] ?? files[path]; return pair ? pair[ref === null ? 1 : 0] : null }
      const withRead = (paths, over) => selectForGroups({ doc: ciDoc, premerge: true, readFile: readFile(over), groups: [{ jobs: null, files: paths, oldRefs: ['BASE'], basis: 'main 最新' }] })
      const onlyVersion = withRead(Object.keys(files))
      assert.deepEqual([onlyVersion.mode, onlyVersion.run, onlyVersion.versionOnly], ['pre-merge', [], ['package-lock.json', 'packages/ds/package.json']], '只升版號 → 瀏覽器 job 一個都不要求')
      assert.match(Object.values(onlyVersion.skip)[0], /跟main 最新比,只改了版號同步的欄位\(2 個檔,例 package-lock\.json\),不算任何 job 的輸入/, '略過理由講真話(不是「跟上次驗過的狀態相比沒有改到任何檔」)')
      const depChange = withRead(Object.keys(files), { 'package-lock.json': [lockOld, bump(lockOld, '1.0.0-beta.2', (j) => { j.packages['node_modules/yaml'].version = '2.8.2' })] })
      assert.deepEqual([depChange.mode, depChange.run.length], ['full', selectable.length], '升版號 + 改一個依賴版本 → 全套')
      assert.ok(depChange.fullReasons.some((r) => /package-lock\.json/.test(r)), depChange.fullReasons.join(' / '))
      const broken = withRead(Object.keys(files), { 'package-lock.json': [lockOld, '{ not json'] })
      assert.deepEqual([broken.mode, broken.run.length], ['full', selectable.length], '鎖檔解析失敗 → 全套')
      const noOld = selectForGroups({ doc: ciDoc, premerge: true, readFile: readFile(), groups: [{ jobs: null, files: ['package-lock.json'], oldRefs: [], basis: '本機 --files' }] })
      assert.equal(noOld.mode, 'full', '沒有舊版可比 → 照改到算(全套)')
      const draft = selectForGroups({ doc: ciDoc, readFile: readFile(), groups: [{ jobs: null, files: Object.keys(files), oldRefs: ['BASE'], basis: 'main' }] })
      assert.deepEqual([draft.mode, draft.run], ['selective', []], '草稿那一輪同一條規則')
    }
    // BL-340「產品範本快照不算 job 輸入」(協調者升 ③):產品範本快照只是照這一版的來源重生(產生器 --check 一致)→ 不算任何 job 的輸入;有任何不是重生造成的差異 → 照舊(產品建置輸入 → 全套)
    {
      const snap = ['packages/design-system/product-template/manifest.json', `packages/design-system/product-template/blobs/${'ab'.repeat(32)}.blob`]
      assert.ok(snap.every((f) => PRODUCT_TEMPLATE_SNAPSHOT.test(f)) && !PRODUCT_TEMPLATE_SNAPSHOT.test('packages/design-system/product-template-x/a') && !PRODUCT_TEMPLATE_SNAPSHOT.test('template/ds-product-template/package.json'))
      let measured = 0
      const withSnap = (verdict, extra = []) => selectForGroups({ doc: ciDoc, premerge: true, readFile: () => null, snapshotRegenerated: () => { measured += 1; return verdict }, groups: [{ jobs: null, files: [...snap, ...extra], oldRefs: ['BASE'], basis: 'main 最新' }, { jobs: [selectable[0]], files: snap, oldRefs: ['BASE2'], basis: '另一組' }] })
      const regen = withSnap({ ok: true, why: null })
      assert.deepEqual([regen.mode, regen.run, regen.regenerated, regen.snapshotWhy], ['pre-merge', [], [...snap].sort(), null], '只重生快照 → 瀏覽器 job 一個都不要求')
      assert.equal(measured, 1, '快照只量一次(量的是這一版,跟哪一組比都一樣)')
      assert.match(Object.values(regen.skip).at(-1), /只重生了產品範本快照\(2 個檔\),不算任何 job 的輸入/)
      const edited = withSnap({ ok: false, why: '產生器 --check 沒說一致(exit 1):不同(內容):package.json' })
      assert.deepEqual([edited.mode, edited.run.length, edited.regenerated], ['full', selectable.length, []], '快照有不是重生造成的差異(手改一個檔)→ 全套')
      assert.match(edited.snapshotWhy, /不同\(內容\):package\.json/)
      assert.ok(scopeReport(edited).some((l) => /產品範本快照照算改到:產生器 --check 沒說一致/.test(l)))
      const unmeasured = selectForGroups({ doc: ciDoc, premerge: true, groups: [{ jobs: null, files: snap, oldRefs: ['BASE'], basis: 'main' }] })
      assert.equal(unmeasured.mode, 'full', '沒有量(預設)→ 照舊算改到')
      const tsx = selectForGroups({ doc: ciDoc, premerge: true, readFile: () => null, snapshotRegenerated: () => ({ ok: true, why: null }), groups: [{ jobs: null, files: [...snap, 'packages/design-system/src/components/Button/button.tsx'], oldRefs: ['BASE'], basis: 'main' }] })
      assert.deepEqual([tsx.mode, tsx.run.length], ['full', selectable.length], '快照只重生,但同一版改了 .tsx → 照 .tsx 選(全套)')
      // 量法本身:同一支產生器 --check;exit 0 而且有「一致」那一行才算;工作樹不是 --head → 不算
      const fake = (results) => (cmd, args) => results.shift() ?? { status: 99, stdout: '', stderr: `沒料到 ${cmd} ${args.join(' ')}` }
      assert.deepEqual(snapshotRegeneratedInWorktree({ run: fake([{ status: 0, stdout: '✓ product-template payload 與 buildPublishedTemplateMirror 輸出一致:346 檔 / 243 blob\n' }]) }), { ok: true, why: null })
      const drifted = snapshotRegeneratedInWorktree({ run: fake([{ status: 1, stdout: '', stderr: 'ERROR: failed to copy trust settings of system certificate-25291\n❌ product-template payload 與 buildPublishedTemplateMirror 的輸出不一致(1 項):\n  - 不同(內容):package.json' }]) })
      assert.equal(drifted.ok, false, '有漂移 → 不算')
      assert.match(drifted.why, /^產生器 --check 沒說一致\(exit 1\):❌ product-template payload 與 buildPublishedTemplateMirror 的輸出不一致\(1 項\): \/ - 不同\(內容\):package\.json$/, '理由講漂移本身,沙箱的憑證雜訊不算')
      assert.equal(snapshotRegeneratedInWorktree({ run: fake([{ status: 0, stdout: '' }]) }).ok, false, 'exit 0 但沒有「一致」那一行 → 不算(不拿 exit code 當代理)')
      assert.match(snapshotRegeneratedInWorktree({ nowRef: 'a'.repeat(40), run: fake([{ status: 1 }]) }).why, /工作樹不是 aaaaaaaaaaaa/)
      assert.equal(snapshotRegeneratedInWorktree({ nowRef: 'a'.repeat(40), run: fake([{ status: 0 }, { status: 0, stdout: '✓ product-template payload 與 buildPublishedTemplateMirror 輸出一致\n' }]) }).ok, true, '工作樹就是 --head → 照量')
    }
    // 對照組:同一份「只改 CI 設定以外的 workflow」草稿(premerge = false)照舊依改動 —— 全套是合併前那一輪才有的規則
    const draftWf = selectForGroups({ doc: ciDoc, groups: [{ jobs: null, files: ['.github/workflows/verify-published-consumer.yml'], oldRefs: [], basis: 'main 最新' }] })
    assert.notEqual(draftWf.mode, 'full', '草稿那一輪不套合併前的 CI 設定全套規則')
    assert.equal(selectForGroups({ doc: ciDoc, groups: [{ jobs: null, files: ['governance/backlog/items.json'], oldRefs: [], basis: 'main' }] }).mode, 'selective', '草稿依改動照舊叫 selective(依改動那個名字)')
    // CLI:--pre-merge 只跟 --scope、不跟 --ci
    const run = (...a) => spawnSync(process.execPath, ['--', 'scripts/gates/static/ci-steps-for-changes.mjs', ...a], { cwd: ROOT, encoding: 'utf8' })
    const cliPre = run('--scope', '--pre-merge', '--files=governance/backlog/items.json', '--json')
    assert.equal(cliPre.status, 0, cliPre.stderr)
    assert.equal(JSON.parse(cliPre.stdout).mode, 'pre-merge')
    assert.equal(run('--pre-merge', '--files=a').status, 2, '--pre-merge 只能跟 --scope')
    assert.equal(run('--scope', '--ci', '--pre-merge').status, 2, '--scope --ci 不收 --pre-merge')
  })
  check('逐指令判讀表(lineFacts):搬資料的指令不算對不出;跑程式的收檔;判不出的一律對不出', () => {
    const unknown = (line, opts) => lineFacts(line, opts).unknown.length > 0
    for (const line of ['mkdir -p tmp/x', '[ -L tmp/ref-src/node_modules ] && rm tmp/ref-src/node_modules', "trap 'rm -rf \"$tmp\"' EXIT", 'echo "x=$(date +%s)" >> "$GITHUB_OUTPUT"', "node -e 'process.exit(0)'", "python3 -c 'print(1)'", 'git worktree add tmp/ref-src HEAD^1', 'git diff --exit-code -- packages/design-system/ds-story-manifest.json', 'cd tmp/ref-src && npm run build-storybook', 'npx --no-install playwright install chromium']) {
      assert.ok(!unknown(line), `不該判成對不出:${line} → ${lineFacts(line).unknown}`)
    }
    for (const line of ['npx some-tool', "bash -c 'node scripts/x.mjs'", '"$@"', '$CMD --flag', 'git diff --exit-code', 'find . -name x -exec rm {} \;', 'some-unknown-binary --x', 'tsc -b']) {
      assert.ok(unknown(line), `該判成對不出:${line}`)
    }
    assert.ok(!unknown('run() { "$@"; }'), '函式本體跑呼叫端給的指令:呼叫端那一行另外判')
    assert.ok(!unknown('retry node scripts/x.mjs', { functions: new Set(['retry']) }), '同一步定義的函式')
    assert.deepEqual([...lineFacts('export OUT=$(node scripts/gates/static/ci-steps-for-changes.mjs --json)').files], ['scripts/gates/static/ci-steps-for-changes.mjs'], 'shell 結構行裡的腳本也收(修前整行跳過)')
    assert.deepEqual([...lineFacts("trap 'node scripts/gates/static/ci-steps-for-changes.mjs' EXIT").files], ['scripts/gates/static/ci-steps-for-changes.mjs'])
    assert.deepEqual([...lineFacts('cd tmp/ref-src && node "$GITHUB_WORKSPACE/scripts/gates/static/ci-steps-for-changes.mjs"').files], ['scripts/gates/static/ci-steps-for-changes.mjs'], 'cd 到 repo 外之後跑候選的腳本 = 還是候選的檔')
    assert.equal(lineFacts('cd tmp/ref-src && node scripts/gates/static/ci-steps-for-changes.mjs').files.size, 0, 'cd 到 repo 外之後的相對路徑讀的是另一棵樹')
    assert.ok(lineFacts('npm run build-storybook').aliases.has('build-storybook'))
    // 子殼層 / 群組裡的 cd 只到右括號為止;cd 回 $GITHUB_WORKSPACE = 回到 repo;cd - 回上一個位置(BL-340「閘的輸入縮到真的讀的」)
    assert.deepEqual([...lineFacts('(cd tmp/ref-src && node scripts/a.mjs) && node scripts/b.mjs').files], ['scripts/b.mjs'], '右括號之後回到 repo')
    assert.deepEqual([...lineFacts('(cd tmp/ref-src && node scripts/a.mjs) && node scripts/b.mjs').awayScripts], ['scripts/a.mjs'])
    assert.deepEqual([...lineFacts('f() { cd /tmp; }; node scripts/b.mjs').files], ['scripts/b.mjs'], '函式本體定義時不執行')
    assert.deepEqual([...lineFacts('cd tmp/ref-src && node scripts/a.mjs; cd "$GITHUB_WORKSPACE"; node scripts/b.mjs').files], ['scripts/b.mjs'])
    assert.deepEqual([...lineFacts('cd tmp/ref-src && node scripts/a.mjs; cd -; node scripts/b.mjs').files], ['scripts/b.mjs'])
    assert.deepEqual([...lineFacts('cd tmp/ref-src && npm run build:lib').awayAliases], ['build:lib'])
    assert.equal(interpreterRoot('packages/design-system/ds-canonical/skills/product-film/scripts/x.sh'), 'packages/design-system/ds-canonical/skills/product-film')
    assert.equal(interpreterRoot('scripts/lib/x.py'), 'scripts')
    assert.ok(lineFacts('bash packages/design-system/ds-canonical/skills/product-film/scripts/x.sh').paths.has('packages/design-system/ds-canonical/skills/product-film'))
    // BL-433:`node --test "<glob>"`(Node 21+ 自己展開)照 git 追蹤的檔展開成每一支測試檔 —— 修前整行判成對不出,任何改動都把這一步保守列出;
    // 展開不到任何檔、參數是變數 → 照舊對不出(保守)
    const pluginTests = lineFacts('node --test "packages/design-system/tools/eslint-plugin/tests/*.test.js"')
    assert.deepEqual(pluginTests.unknown, [], '樣式展開得到檔 = 判得出')
    assert.ok(pluginTests.files.has('packages/design-system/tools/eslint-plugin/tests/no-undefined-tailwind-utility.test.js'), '樣式裡的測試檔收進來')
    assert.ok(!pluginTests.files.has('packages/design-system/tools/eslint-plugin/tests/_rule-tester.js'), '樣式外的檔不收(由測試檔的 import 閉包收)')
    assert.ok(unknown('node --test "packages/design-system/tools/eslint-plugin/tests/*.nope.js"'), '展開不到任何檔 = 對不出')
    assert.ok(unknown('node --test "$DIR/*.test.js"'), '變數 = 對不出')
    assert.equal(nodeTestGlobFiles(['--test-reporter=spec']), null, '沒有檔案參數 = 對不出')
    assert.deepEqual(nodeTestGlobFiles(['a/*.test.js'], ['a/x.test.js', 'a/y.mjs', 'b/z.test.js']), null, '不是 repo 頂層路徑 = 對不出')
    // CommonJS 不寫副檔名的 require 照 Node 的順序補(修前閉包停在不存在的路徑:改規則檔列不出上面那一步)
    assert.equal(resolveExtensionless('packages/design-system/tools/eslint-plugin/rules/no-undefined-tailwind-utility'), 'packages/design-system/tools/eslint-plugin/rules/no-undefined-tailwind-utility.js')
    assert.equal(resolveExtensionless('packages/design-system/tools/eslint-plugin/package.json'), 'packages/design-system/tools/eslint-plugin/package.json', '寫了副檔名的照原字')
    assert.equal(resolveExtensionless('packages/design-system/tools/eslint-plugin/no-such-file'), 'packages/design-system/tools/eslint-plugin/no-such-file', '補不到就回原字')
    const pluginClosure = importClosure('packages/design-system/tools/eslint-plugin/tests/no-undefined-tailwind-utility.test.js')
    for (const f of ['packages/design-system/tools/eslint-plugin/rules/no-undefined-tailwind-utility.js', 'packages/design-system/tools/eslint-plugin/index.js', 'packages/design-system/tools/eslint-plugin/lib/ds-tailwind-utility.js', 'packages/design-system/tools/eslint-plugin/tests/_rule-tester.js']) {
      assert.ok(pluginClosure.has(f), `閉包收到 ${f}`)
    }
    assert.deepEqual(wholeRepoScan("git ls-files '*.css'"), { all: false, patterns: ['*.css'] }, "'*.css' 只是整個 repo 的 .css,不是每一個檔")
    assert.equal(wholeRepoScan("spawnSync('git', ['ls-files', '-z'])").all, true)
  })
  check('另一棵樹(BL-340):cd 到 repo 外之後跑的別名 / 腳本不從 legacy 收回;--root=tmp/… 裝別棵樹那一行只算程式閉包、不算它寫的路徑;createElement 的標籤名不是路徑', () => {
    const gen = 'scripts/gates/static/gen-llms-txt.mjs'
    // 修前 readsOfLine 併 legacy(scriptsOfCommand,不懂 cd)→ DataTable 參考建置那一行收進候選的建置腳本與它寫的 DS 套件根字面
    assert.ok(scriptsOfCommand('(cd tmp/ref-src && npm run build-storybook)').files.includes(gen), '對照組:legacy 自己照舊展開(拿掉的是合併,不是別名展開壞了)')
    const ref = readsOfLine('(cd tmp/ref-src && npm run build:lib && GITHUB_SHA="$REF_SHA" npm run build-storybook)')
    assert.deepEqual([ref.files, ref.aliases, ref.fp.paths], [[], [], []], '參考建置跑的是 main 的建置腳本')
    assert.ok(readsOfLine('npm run build-storybook').files.includes(gen), '對照組:在 repo 裡跑同一個別名照收')
    assert.ok(readsOfLine('(cd tmp/ref-src && npm run build-storybook) && npm run build-storybook').files.includes(gen), '同一行在 repo 裡也跑同名 → 照收')
    assert.ok(!readsOfLine(`cd tmp/ref-src && node ${gen}`).files.includes(gen), 'cd 出去之後的相對路徑腳本')
    assert.ok(readsOfLine(`cd tmp/ref-src && node "$GITHUB_WORKSPACE/${gen}"`).files.includes(gen), '對照組:cd 出去之後跑 $GITHUB_WORKSPACE 的 = 候選的檔')
    // 用候選的程式裝別棵樹(DataTable 參考建置、候選改了 lock 時):程式閉包照算,閉包寫的路徑(fork 鎖檔、範本鎖檔、整個 packages/governance)讀的是 --root 那棵樹
    const foreignLines = Object.values(ciDoc.jobs).flatMap((job) => (job.steps ?? []).flatMap((step) => commandLines(step.run))).filter((line) => FOREIGN_TREE_PROGRAM.test(line.trim()))
    assert.equal(foreignLines.length, 1, `真 ci.yml 逐字是這個形狀的行 = build-reference-artifact 一行(2026-12-23 前 DataTable 三個 job 各一行);實得 ${foreignLines.length}(形狀改了 → 這條紅,不是靜默變回全算)`)
    const foreign = readsOfLine(foreignLines[0])
    const own = readsOfLine('node scripts/gates/static/setup-authority-governance.mjs --dependencies-only')
    assert.ok(footprintHit('scripts/lib/npm-registry-mirror.mjs', foreign.fp) && footprintHit('infra/governance/lib/harness-registry.mjs', foreign.fp), '程式閉包照算')
    for (const file of ['packages/governance/canonical/provider-lifecycle.json', 'packages/design-system/ds-canonical/fork/consumer/lock.json', 'template/ds-product-template/governance/lock.json']) {
      assert.equal(footprintHit(file, foreign.fp), null, `${file}:--root 那一行不讀候選的`)
      assert.ok(footprintHit(file, own.fp), `對照組:同一支程式裝自己這棵樹(沒有 --root)→ ${file} 照算`)
    }
    assert.ok(!FOREIGN_TREE_PROGRAM.test('node "$GITHUB_WORKSPACE/scripts/gates/static/setup-authority-governance.mjs" --dependencies-only --root=packages/x'), '--root 指 repo 裡的路徑不算別棵樹')
    assert.ok(!FOREIGN_TREE_PROGRAM.test('node "$GITHUB_WORKSPACE/scripts/lib/ds-source-harness.mjs" --root=tmp/ref-src'), '別支程式的 --root 照一般規則')
    // createElement('template') 是 HTML 標籤名:agent-panel-reopen-state.mjs 原文仍有這一句(拿掉 → 這條紅,要換一個證據),footprint 不收 'template'
    const panel = 'scripts/gates/browser/agent-panel-reopen-state.mjs'
    assert.match(readFileSync(join(ROOT, panel), 'utf8'), /createElement\('template'\)/)
    const panelFp = footprint(new Set([panel]))
    assert.ok(!panelFp.paths.includes('template'), `${panel} 的 footprint 不該有 template`)
    assert.ok(panelFp.paths.includes('packages/design-system/src/components/AgentPanel/agent-panel.tsx'), '對照組:同檔真的路徑字面照收')
    // 單字當類別名稱用(`phase: 'template'`)不是路徑;掃描根清單裡的同一個單字、寫到底下某個檔的,照收(0.1.0-beta.168)
    const parser = 'scripts/lib/published-template-provider-surfaces.mjs'
    assert.match(readFileSync(join(ROOT, parser), 'utf8'), /phase: 'template'/, '證據:原文仍有這一句(拿掉 → 換一個證據)')
    assert.ok(!footprint(new Set([parser])).paths.includes('template'), `${parser} 的 footprint 不該有 template`)
    for (const reader of ['scripts/gates/static/categorical-color-invariants.mjs', 'scripts/verify-consumer-css-entry.mjs']) assert.ok(footprintHit('template/ds-product-template/package.json', footprint(new Set([reader]))), `對照組:${reader} 真的掃範本 → 照選`)
  })
  check('參數:--fan-in 不收別的;--scope 不跟 --run;--ci 只跟 --scope、不收 --files / --base / --head', () => {
    assert.equal(argProblems(['--scope', '--files=a']), null)
    assert.equal(argProblems(['--scope', '--ci']), null)
    assert.equal(argProblems(['--fan-in']), null)
    assert.match(argProblems(['--fan-in', '--json']), /--fan-in 不收別的參數/)
    assert.equal(argProblems(['--full-suite']), null)
    assert.match(argProblems(['--full-suite', '--fan-in']), /不收別的參數/)
    assert.match(argProblems(['--scope', '--run']), /--scope 不能跟 --run/)
    assert.match(argProblems(['--ci']), /--ci 只能跟 --scope/)
    assert.match(argProblems(['--scope', '--ci', '--files=a']), /不收 --files/)
  })
}

// (八)BL-527:--run 的 hook 測試只跑改到的檔引用的那幾支(work-process.md「本機檢查」),其餘記成同一步的 SKIP;挑的程式本身改了 → 全套
{
  const H = HOOK_TREE
  const T = HOOK_SUITE_DIR
  const fs = {
    [`${H}/check_a.sh`]: '#!/bin/bash\n. "$DIR/lib/_shared.sh"\n. "$DIR/_log.sh"\nnode "$ROOT/scripts/tool.mjs"\n',
    [`${H}/check_b.sh`]: '#!/bin/bash\n. "$DIR/lib/_shared.sh"\n',
    [`${H}/check_c.sh`]: '#!/bin/bash\nexit 0\n',
    [`${H}/check_d.sh`]: '#!/bin/bash\n# 寫法同 check_a.sh(註解點名不是呼叫)\nexit 0\n',
    [`${H}/_log.sh`]: '# 例如 check_c.sh 的 R1 狀態(註解)\nlog() { :; }\n',
    [`${H}/lib/_shared.sh`]: 'shared() { :; }\n',
    [`${H}/registrations.json`]: '{ "hooks": ["check_a.sh", "check_b.sh", "check_c.sh"] }\n',
    [`${T}/fixtures/x/case-1.jsonl`]: '{}\n', [`${T}/fixtures/x/case-2.jsonl`]: '{}\n',
    [`${T}/run-all.sh`]: '# test_check_c.sh 曾經卡住(註解)\nfor t in test_*.sh; do bash "$t"; done\nnode "$P/scripts/lib/summary.mjs"\n',
    [`${T}/test_check_a.sh`]: 'HOOK="$DIR/../check_a.sh"\n',
    [`${T}/test_check_b.sh`]: 'HOOK="$DIR/../check_b.sh"\n',
    [`${T}/test_check_c.sh`]: 'HOOK="$DIR/../check_c.sh"\n',
    [`${T}/test_check_d.sh`]: 'HOOK="$DIR/../check_d.sh"\n',
    [`${T}/test_registrations.sh`]: 'jq . "$DIR/../registrations.json"\n',
    [`${T}/test_fixture.sh`]: 'for _v in 1 2; do cat "$DIR/fixtures/x/case-$_v.jsonl"; done\n',
    'scripts/tool.mjs': "import { x } from './lib/dep.mjs'\n",
    'scripts/lib/dep.mjs': "// 見 scripts/other.mjs(註解)\nexport const x = 'check_c.sh'\n",
    'scripts/lib/summary.mjs': 'export const s = 1\n',
    'scripts/other.mjs': 'export const o = 1\n',
  }
  const closures = { 'scripts/tool.mjs': ['scripts/tool.mjs', 'scripts/lib/dep.mjs'] }
  const io = (overrides = {}) => {
    const text = { ...fs, ...overrides }
    const byName = new Map()
    for (const f of Object.keys(text).filter((f) => f.startsWith(`${H}/`))) { const n = f.split('/').pop(); byName.set(n, [...(byName.get(n) ?? []), f]) }
    const cache = new Map()
    const refsOf = (f) => { if (!cache.has(f)) cache.set(f, hookReferences(f, { readText: (x) => text[x] ?? '', byName, exists: (x) => x in text, closureOf: (x) => closures[x] ?? [x] })); return cache.get(f) }
    return { suites: Object.keys(text).filter((f) => f.startsWith(`${T}/test_`)).map((f) => f.split('/').pop()).sort(), refsOf }
  }
  const pick = (files, extra = {}, overrides = {}) => selectHookSuites({ files, ...io(overrides), ...extra })
  const ran = (sel) => sel.ran.map((r) => r.suite)
  check('selectHookSuites 判定表:改一支 hook → 只跑引用它的;共用 lib → 每支引用它的 hook 的測試;registrations.json → 引用它的;hook 叫的 repo 腳本與它 import 的 → 也算', () => {
    assert.deepEqual([pick([`${H}/check_a.sh`]).mode, ran(pick([`${H}/check_a.sh`]))], ['subset', ['test_check_a.sh']], '只跑它的測試(註解寫到 check_a.sh 的 check_d 不算)')
    assert.deepEqual(ran(pick([`${H}/lib/_shared.sh`])), ['test_check_a.sh', 'test_check_b.sh'])
    assert.deepEqual(ran(pick([`${H}/registrations.json`])), ['test_registrations.sh'], '登記表是葉:列了每支 hook 不算引用它們,改它只跑讀它的')
    assert.deepEqual(ran(pick(['scripts/lib/dep.mjs'])), ['test_check_a.sh'], 'check_a.sh → scripts/tool.mjs → import dep.mjs')
    assert.deepEqual(ran(pick([`${H}/check_c.sh`])), ['test_check_a.sh', 'test_check_c.sh'], 'dep.mjs 的程式碼寫到 check_c.sh(不是註解)→ 算引用')
    assert.deepEqual(ran(pick([`${T}/fixtures/x/case-2.jsonl`])), ['test_fixture.sh'], '組出來的檔名 case-$_v.jsonl 認得 case-2.jsonl')
    assert.deepEqual(ran(pick([`${T}/test_check_b.sh`])), ['test_check_b.sh'], '改到 suite 本身 → 跑它')
    const sel = pick([`${H}/lib/_shared.sh`, 'apps/x.tsx'])
    assert.deepEqual(sel.ran.map((r) => r.because), [[`${H}/lib/_shared.sh`], [`${H}/lib/_shared.sh`]], 'because 只寫引用到的那個檔')
    assert.deepEqual(sel.notRun, ['test_check_c.sh', 'test_check_d.sh', 'test_fixture.sh', 'test_registrations.sh'])
    assert.equal(sel.total, 6)
  })
  check('selectHookSuites:runner 或它用的檔改了 / 呼叫端給全套理由 → 全套;沒有任何一支引用 → none;只在註解裡寫到的不算', () => {
    for (const f of [`${T}/run-all.sh`, 'scripts/lib/summary.mjs']) {
      const sel = pick([f])
      assert.equal(sel.mode, 'full', f)
      assert.equal(sel.ran.length, 6)
      assert.match(sel.reason, /runner\(run-all\.sh\)或它用到的檔改了/)
    }
    assert.equal(pick([`${H}/check_c.sh`]).mode, 'subset', 'run-all.sh 註解寫到 test_check_c.sh 不讓 check_c 變全套')
    const full = pick([`${H}/check_a.sh`], { fullReasons: [`${HOOK_SELF_REASON}(scripts/gates/static/ci-steps-for-changes.mjs)`] })
    assert.deepEqual([full.mode, full.ran.length, full.notRun.length], ['full', 6, 0])
    const none = pick(['scripts/other.mjs', `${H}/check_d.sh`.replace('check_d', 'nope')])
    assert.deepEqual([none.mode, none.ran.length, none.notRun.length], ['none', 0, 6], 'scripts/other.mjs 只在 dep.mjs 的註解裡')
  })
  check('對照組:同一句從註解改成程式碼 → 就算引用(證明不選是因為拿掉註解,不是因為量具看不到那個檔)', () => {
    assert.deepEqual(ran(pick([`${H}/check_c.sh`], {}, { [`${H}/_log.sh`]: 'echo check_c.sh\nlog() { :; }\n' })), ['test_check_a.sh', 'test_check_c.sh'].sort())
    assert.deepEqual(ran(pick(['scripts/other.mjs'], {}, { [`${H}/check_d.sh`]: 'node "$ROOT/scripts/other.mjs"\n' })), ['test_check_d.sh'])
    assert.equal(codeLines('a.sh', '# x\necho y\n  # z'), 'echo y')
    assert.equal(codeLines('a.mjs', '// x\nconst y = 1\n/* a\n b */\n/** c\n * d */\nz()'), 'const y = 1\nz()')
    // 樣板字串裡以 // 或 * 開頭的行是程式(BL-817 同族:以前被當註解,那幾行寫到的引用看不到);行尾註解照舊留著(寧可多算引用)
    assert.equal(codeLines('a.mjs', 'const t = `\n// scripts/x.mjs\n * y\n`\nz() // 說明'), 'const t = `\n// scripts/x.mjs\n * y\n`\nz() // 說明')
  })
  check('對照組:只看直接寫到的(不走閉包)→ 改共用 lib 一支都選不到(證明選到是閉包在起作用)', () => {
    const { suites, refsOf } = io()
    const direct = suites.filter((s) => refsOf(`${T}/${s}`).has(`${H}/lib/_shared.sh`))
    assert.deepEqual(direct, [])
    assert.ok(referenceClosure(`${T}/test_check_a.sh`, refsOf).has(`${H}/lib/_shared.sh`))
  })

  // 真 repo:量具拿得到資料、一支 hook / 共用 lib / 登記表 / runner 四格
  const textCache = new Map()
  const readText = (f) => { if (!textCache.has(f)) { try { textCache.set(f, readFileSync(join(ROOT, f), 'utf8')) } catch { textCache.set(f, '') } } return textCache.get(f) }
  const real = (files) => selectHookSuites({ files, ...hookSuiteInputs(files, readText) })
  const realInputs = hookSuiteInputs([], readText)
  check('真 repo:suite 清單拿得到(> 50 支)、每支 hook 都有它自己的測試被選到', () => {
    assert.ok(realInputs.suites.length > 50, String(realInputs.suites.length))
    for (const name of ['check_bash_command_shape', 'check_story_invariants', 'check_solo_workflow']) {
      const sel = real([`${H}/${name}.sh`])
      assert.equal(sel.mode, 'subset', name)
      assert.ok(ran(sel).includes(`test_${name}.sh`), `${name}:${ran(sel).join(' ')}`)
      assert.ok(sel.ran.length < sel.total / 2, `${name} 選了 ${sel.ran.length} / ${sel.total}`)
    }
  })
  check('真 repo:改共用 lib(_stop_block.sh)→ 每支在程式碼裡 source 它的 hook,自己的測試都選到', () => {
    const lib = `${H}/lib/_stop_block.sh`
    const users = readFileSync(join(ROOT, H, 'registrations.json'), 'utf8') && realInputs.suites
      .map((s) => s.replace(/^test_/, ''))
      .filter((n) => existsSync(join(ROOT, H, n)) && codeLines(n, readText(`${H}/${n}`)).includes('_stop_block.sh'))
    assert.ok(users.length >= 2, `量具拿得到資料:source _stop_block.sh 的 hook ${users.join(' ')}`)
    const sel = real([lib])
    for (const n of users) assert.ok(ran(sel).includes(`test_${n}`), `test_${n} 沒選到`)
    assert.ok(sel.ran.every((r) => r.because.includes(lib)))
  })
  check('真 repo:改 registrations.json → 跑引用它的(含 test_registration_output_contracts.sh),不是全套;改 run-all.sh → 全套', () => {
    const reg = real([`${H}/registrations.json`])
    assert.equal(reg.mode, 'subset')
    assert.ok(ran(reg).includes('test_registration_output_contracts.sh'), ran(reg).join(' '))
    assert.equal(real([HOOK_RUNNER]).mode, 'full')
  })
  // 真 ci.yml:plan → runnerUnits 換指令;挑的程式本身改了 → 全套;修前(不給 hookSelection)= 照 CI 原文跑全套
  const hookStep = (picked) => picked.find((s) => s.commands.some(isHookSuiteLine))
  const unitsFor = (files, withSelection = true, extra = {}) => runnerUnits([hookStep(plan(files, steps).picked)].filter(Boolean), withSelection ? {
    hookSelection: (reasons) => selectHookSuites({ files, ...hookSuiteInputs(files, readText), fullReasons: reasons.filter((r) => !FOOTPRINT_REASON.test(r)) }), ...extra,
  } : {})
  check('真 ci.yml:改一支 hook → hook 那一步拆成「只跑引用它的」+「其餘 SKIP」,指令帶 suite 名;對照組:不給 hookSelection(修前)= npm run hooks:test 全套', () => {
    const f = `${H}/check_bash_command_shape.sh`
    assert.ok(steps.some((s) => s.commands.some(isHookSuiteLine)), '量具拿得到資料:真 ci.yml 有 npm run hooks:test 那一行')
    const u = unitsFor([f])
    assert.equal(u.length, 2)
    assert.match(u[0].script, /^npm run hooks:test -- test_check_bash_command_shape\.sh/)
    assert.equal(u[0].skip, null)
    assert.equal(u[0].hookSuites.mode, 'subset')
    assert.match(u[1].skip, /^本機沒跑:改到的檔沒有引用這 \d+ 支 hook 測試;照 work-process\.md「本機檢查」/)
    assert.deepEqual(u.map((x) => x.index), [1, 2])
    const offline = unitsFor([f], true, { packageOnly: true, measurements: measurementsOf([]) })
    assert.deepEqual([offline.length, offline[0].script, offline[0].skip, offline[0].hookSuites.mode], [1, `${HOOK_SUITE_LINE}\n`, null, 'full'], '沒有 CI 能跑剩餘 hooks → 同一入口本機全套')
    const before = unitsFor([f], false)
    assert.deepEqual([before.length, before[0].script], [1, `${HOOK_SUITE_LINE}\n`], '修前:照 ci.yml 原文跑全套')
  })
  check('真 ci.yml:改到挑的程式本身(ci-steps-for-changes.mjs)→ plan 列出 hook 那一步、要全套 → 完整收據本機照跑全套、--package(有可讀回的 CI)交 PR CI;只改 hook 樹外無關的檔 → 不列', () => {
    const self = 'scripts/gates/static/ci-steps-for-changes.mjs'
    const s = hookStep(plan([self], steps).picked)
    assert.ok(s && s.reasons.some((r) => r.startsWith(HOOK_SELF_REASON)), JSON.stringify(s?.reasons))
    const u = unitsFor([self])
    assert.deepEqual([u.length, u[0].script, u[0].hookSuites.mode], [1, `${HOOK_SUITE_LINE}\n`, 'full'])
    assert.equal(u[0].skip, null, '完整收據(退路):全套本機照跑')
    const pkg = unitsFor([self], true, { packageOnly: true, measurements: measurementsOf([{ id: 'm', [LEDGER_FIELD]: { after: ciCostSnapshot(ciJobCost({ runs: [{ id: 1, headSha: 'a'.repeat(40), doc: { jobs: { a: { name: 'A' } } }, jobs: [{ name: 'A', created_at: '2026-12-15T03:00:00Z', started_at: '2026-12-15T03:00:00Z', completed_at: '2026-12-15T03:20:00Z', conclusion: 'success' }] }], catches: null }), { basis: 'merge-point-run', runIds: ['1'] }) } }]) })
    assert.ok(pkg[0].skip?.includes(HOOK_FULL_TO_CI) && pkg[0].skip.includes(HOOK_SELF_REASON) && pkg[0].skip.includes('跨包'), `--package:全套 → 交 PR CI,理由寫明為何要全套:${pkg[0].skip}`)
    assert.equal(unitsFor([self], true, { packageOnly: true, measurements: measurementsOf([]) })[0].skip, null, '對照:沒有可讀回的 CI → 本機照跑全套')
    assert.equal(hookStep(plan(['packages/design-system/src/components/Button/button.tsx'], steps).picked), undefined)
    // 對照組:同一個檔,plan 不加那條理由時 hook 那一步不會被列(證明列入是這條理由造成的,不是 footprint 本來就含它)
    assert.ok(!plan([self], steps).picked.find((x) => x.commands.some(isHookSuiteLine)).reasons.some((r) => FOOTPRINT_REASON.test(r)))
  })
  // BL-557(cisteps 草稿;0.1.0-beta.167 placement):hook 呼叫的 repo 腳本單獨改了也列 hook 那一步,執行時只挑引用它的那幾支
  check('真 ci.yml:只改 hook 叫的 repo 腳本(provider-hook-output-transport.mjs)→ 列 hook 那一步、理由「hook 測試的引用閉包含 <檔>」、只跑引用它的那幾支;無關的 scripts 檔 → 不列;對照組:不給 inHookClosure(修前)→ 不列', () => {
    const f = 'scripts/lib/provider-hook-output-transport.mjs'
    const inHookClosure = hookClosureOf([f], readText)
    const s = hookStep(plan([f], steps, undefined, { inHookClosure }).picked)
    assert.ok(s, '列出 hook 那一步')
    assert.ok(s.reasons.includes(`${HOOK_CLOSURE_REASON}${f}`), JSON.stringify(s.reasons))
    assert.equal(hookStep(plan([f], steps).picked), undefined, '對照組:修前(只看 run-all.sh 的範圍)不列 —— 證明列入是這條理由造成的')
    const units = runnerUnits([s], { hookSelection: (reasons) => selectHookSuites({ files: [f], ...hookSuiteInputs([f], readText), fullReasons: reasons.filter((r) => !FOOTPRINT_REASON.test(r)) }) })
    assert.equal(units[0].hookSuites.mode, 'subset', '這條理由不逼全套(FOOTPRINT_REASON 認得它)')
    assert.ok(units[0].hookSuites.ran.length > 0 && units[0].hookSuites.ran.length < units[0].hookSuites.total, `只跑引用它的那幾支:${units[0].hookSuites.ran.length} / ${units[0].hookSuites.total}`)
    assert.ok(units[0].hookSuites.ran.every((r) => r.because.includes(f)))
    const other = 'scripts/gates/static/merge-point.mjs'
    assert.equal(hookClosureOf([other], readText)(other), false, `量具前提:${other} 不在任何一支 hook 測試的引用閉包`)
    assert.ok(!(hookStep(plan([other], steps, undefined, { inHookClosure: hookClosureOf([other], readText) }).picked)?.reasons ?? []).some((r) => r.startsWith(HOOK_CLOSURE_REASON)), '無關的 scripts 檔 → 不因這條理由列')
  })
  check('收據:hookSuites 寫明跑了哪幾支與各因哪個檔,沒跑的那幾支是 skippedSteps 的一筆;形狀過草稿 schema;少了 hookSuites → schema 拒收', () => {
    const u = unitsFor([`${H}/check_bash_command_shape.sh`])
    const results = [{ ...u[0], status: 'OK' }, { ...u[1], status: 'SKIP' }]
    const sha = 'b'.repeat(40)
    const r = buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results, exitCode: 0, mode: 'package', placement: receiptPlacement({ ledger: PLACEMENT_LEDGER, measurements: measurementsOf([]) }) })
    assert.equal(r.hookSuites.length, 1)
    assert.match(r.hookSuites[0].step, /^\[1\] .*Run the canonical hook test suite\(本機只跑改到的檔引用的 \d+ \/ \d+ 支\)$/)
    assert.deepEqual(r.hookSuites[0].ran[0], { suite: 'test_check_bash_command_shape.sh', because: [`${H}/check_bash_command_shape.sh`] })
    assert.equal(r.hookSuites[0].ran.length + r.hookSuites[0].notRun.length, r.hookSuites[0].total)
    assert.deepEqual([r.skipped, r.skippedSteps.length], [1, 1])
    assert.match(r.skippedSteps[0], /^\[2\] .*\(其餘 \d+ 支\)$/)
    const schema = JSON.parse(readFileSync(join(ROOT, 'scripts/schemas/shared-drafts.schema.json'), 'utf8'))
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile({ ...schema, $ref: '#/$defs/localChecks', properties: undefined, additionalProperties: undefined, type: undefined })
    assert.ok(validate(r), JSON.stringify(validate.errors))
    const { hookSuites, ...noHook } = r
    assert.equal(validate(noHook), false, '少了 hookSuites 仍過 schema')
    assert.deepEqual(buildReceipt({ base: sha, head: sha, dirty: false, files: 1, results: [], exitCode: 0 }).hookSuites, [], '沒有 hook 那一步 = 空陣列')
  })
}

// (九)BL-742:pre-commit 交給 PR CI 的那組檢查,一條都不能在 CI 消失;pre-commit 也不再在本機跑它(work-process.md「本機檢查」)
{
  const handoff = PRECOMMIT_HANDOFFS.find((h) => h.alias === 'test:datatable-invariants')
  const hookText = readFileSync(join(ROOT, handoff.hook), 'utf8')
  const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts
  const tracked = spawnSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout.split('\n').filter(Boolean)
  const real = precommitHandoffProblems({ handoff, hookText, scripts, doc: ciDoc, tracked })
  // 不進瀏覽器的兩條住 verify-static(2026-12-23 搬過去;那個 job 不依改動略過),其餘三條要瀏覽器,住 verify-browser-datatable
  const staticLines = ['node scripts/tests/test-distribute-column-widths.mjs', 'node scripts/gates/static/data-table-row-cache-deps-invariant.mjs']
  const browserLines = real.commands.map((c) => c.command).filter((command) => !staticLines.includes(command))
  const namesExactly = (problems, commands) => {
    assert.equal(problems.length, commands.length, JSON.stringify(problems))
    for (const command of commands) assert.ok(problems.some((p) => p.includes(`「${command}」`)), `沒有指名 ${command}`)
  }
  check('真 repo:pre-commit 交出去的每一條都在 PR CI、改到每一支觸發檔都選中那個 job;pre-commit 本機不跑(提醒文字裡寫到不算)', () => {
    assert.deepEqual(real.problems, [])
    assert.equal(real.files.length, 3, `量具前提:觸發檔應該是 DataTable 三支,拿到 ${JSON.stringify(real.files)}`)
    assert.equal(real.commands.length, scripts[handoff.alias].split('&&').length, '量具前提:別名拆出的指令數對不上')
    for (const { command, jobs } of real.commands) assert.deepEqual(jobs, [staticLines.includes(command) ? 'verify-static' : 'verify-browser-datatable'], `${command} 住錯 job`)
    assert.deepEqual([browserLines.length, real.commands.length], [3, 5], '量具前提:別名是三條要瀏覽器的加兩條不進瀏覽器的')
    assert.match(hookText, /npm run test:datatable-invariants/, '量具前提:提醒文字確實寫到別名(否則「echo 不算」這格沒驗到)')
  })
  // 對照組一:ci.yml 拿掉其中一條 → 指名那一條「在 CI 消失」
  const dropped = 'node scripts/gates/browser/data-table-scroll-cost.mjs'
  const withoutOne = structuredClone(ciDoc)
  for (const job of Object.values(withoutOne.jobs)) for (const step of job.steps ?? []) if (typeof step.run === 'string') step.run = step.run.split('\n').filter((l) => l.trim() !== dropped).join('\n')
  check(`對照組:ci.yml 拿掉「${dropped}」→ 指名它在 CI 消失`, () => {
    const r = precommitHandoffProblems({ handoff, hookText, scripts, doc: withoutOne, tracked })
    assert.equal(r.problems.length, 1, JSON.stringify(r.problems))
    assert.match(r.problems[0], /data-table-scroll-cost\.mjs」在 ci\.yml 沒有任何一步在 pull_request 上跑/)
  })
  // 對照組二:那個 job 改成只在 push 跑 → 同樣算消失(PR 上不跑)
  const pushOnly = structuredClone(ciDoc)
  pushOnly.jobs['verify-browser-datatable'].if = "github.event_name == 'push'"
  check('對照組:verify-browser-datatable / verify-static 只在 push 跑 → 住那個 job 的每一條都指名在 PR 上消失', () => {
    namesExactly(precommitHandoffProblems({ handoff, hookText, scripts, doc: pushOnly, tracked }).problems, browserLines)
    const staticPushOnly = structuredClone(ciDoc)
    staticPushOnly.jobs['verify-static'].if = "github.event_name == 'push'"
    namesExactly(precommitHandoffProblems({ handoff, hookText, scripts, doc: staticPushOnly, tracked }).problems, staticLines)
  })
  // 對照組三:依改動選 job 改 column-types.ts 時不選它 → 指名那支觸發檔
  check('對照組:只改 column-types.ts 時依改動選 job 不選 verify-browser-datatable → 住那裡的每一條都指名那支檔', () => {
    const selectFor = (file) => (file.endsWith('column-types.ts') ? { mode: 'selective', run: [] } : { mode: 'full', run: [] })
    const r = precommitHandoffProblems({ handoff, hookText, scripts, doc: ciDoc, tracked, selectFor })
    namesExactly(r.problems, browserLines)
    for (const p of r.problems) assert.match(p, /只改 packages\/design-system\/src\/components\/DataTable\/column-types\.ts 時依改動選 job 不選它/)
  })
  // 對照組四:pre-commit 回到修前那樣在本機跑別名(或直接跑其中一條)→ 指名那一行
  check('對照組:pre-commit 又在本機跑 npm run test:datatable-invariants / 其中一條指令 → 指名那一行;同一句只出現在 echo 或註解 → 不算', () => {
    const viaAlias = `${hookText}\nif [ -n "$CHANGED_DATATABLE" ]; then\n  if ! npm run test:datatable-invariants --silent; then exit 1; fi\nfi\n`
    const a = precommitHandoffProblems({ handoff, hookText: viaAlias, scripts, doc: ciDoc, tracked }).problems
    assert.equal(a.length, 1, JSON.stringify(a))
    assert.ok(a[0].includes('仍在本機跑 npm run test:datatable-invariants(「if ! npm run test:datatable-invariants --silent; then exit 1; fi」)'), a[0])
    const direct = precommitHandoffProblems({ handoff, hookText: `${hookText}\nnode scripts/gates/browser/data-table-invariants.mjs\n`, scripts, doc: ciDoc, tracked }).problems
    assert.match(direct.join('\n'), /仍在本機跑 node scripts\/gates\/browser\/data-table-invariants\.mjs/)
    const talk = precommitHandoffProblems({ handoff, hookText: `${hookText}\n# npm run test:datatable-invariants\necho "node scripts/gates/browser/data-table-invariants.mjs"\n`, scripts, doc: ciDoc, tracked }).problems
    assert.deepEqual(talk, [])
  })
  // 對照組五:觸發樣式對不到檔 / 找不到那一行 → 量具失效要紅,不是「沒東西要交」
  check('對照組:觸發樣式對不到任何已追蹤檔、或 pre-commit 找不到那一行 → 紅(量具拿不到資料不算過)', () => {
    const renamed = hookText.replace('data-table\\.tsx|cell-registry\\.tsx|column-types\\.ts', 'no-such-file\\.tsx')
    assert.notEqual(renamed, hookText, '量具前提:替換有作用')
    assert.match(precommitHandoffProblems({ handoff, hookText: renamed, scripts, doc: ciDoc, tracked }).problems.join('\n'), /對不到任何已追蹤檔/)
    assert.match(precommitHandoffProblems({ handoff, hookText: '#!/usr/bin/env sh\n', scripts, doc: ciDoc, tracked }).problems.join('\n'), /找不到 CHANGED_DATATABLE= 那一行/)
  })
}

// (十)規格檔只選到讀得到它的瀏覽器 job;推的對不對,拿真的跑起來讀了哪些檔核對
{
  const ciDoc = yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
  const SRC = 'packages/design-system/src'
  // 走真的入口(selectForGroups):草稿跟上次驗過的比、合併前跟 main 比
  const round = (file, premerge) => selectForGroups({ groups: [{ jobs: null, files: [file], oldRefs: [], basis: 'x' }], doc: ciDoc, premerge, readFile: () => null })
  const sel = (file) => round(file, false)
  check('合併前那一輪:只改一份規格檔,瀏覽器 job 照舊全選(推漏了要在合併前看得到);不指明是草稿的也照舊', () => {
    const file = `${SRC}/components/Button/button.spec.md`
    const browser = selectableJobs(ciDoc).filter((job) => ciDoc.jobs[job].env?.GOVERNANCE_BROWSER_REQUIRED === '1')
    assert.ok(browser.length > 20, `${browser.length}`)
    for (const run of [round(file, true).run, selectJobs({ files: [file], doc: ciDoc }).run]) assert.deepEqual(browser.filter((job) => !run.includes(job)), [])
    assert.ok(browser.some((job) => !sel(file).run.includes(job)), '草稿那一輪也全選 = 收窄沒生效')
  })
  check('草稿那一輪只改一份規格檔 → 依改動、大半瀏覽器 job 不選;真的讀它的那個 job 照選。對照組:同一個資料夾的 .tsx 照舊每個都選', () => {
    const all = selectableJobs(ciDoc).length
    for (const [file, reader] of [[`${SRC}/components/Button/button.spec.md`, 'verify-browser-footer-gutter'], [`${SRC}/tokens/radius/radius.spec.md`, 'verify-browser-doc-headings'], [`${SRC}/components/DataTable/data-table.spec.md`, 'verify-browser-datatable'], [`${SRC}/tokens/elevation/elevation.spec.md`, 'verify-browser-overlay-placement']]) {
      const r = sel(file)
      assert.equal(r.mode, 'selective', `${file}:${r.fullReasons.join(' / ')}`)
      assert.ok(r.run.includes(reader), `${file}:讀它的 ${reader} 沒選到`)
      assert.ok(r.run.length <= all / 2, `${file} 選到 ${r.run.length}/${all}:${r.run.join(', ')}`)
    }
    assert.equal(sel(`${SRC}/components/Button/button.tsx`).run.length, all)
    for (const file of [`${SRC}/components/Button/button.stories.tsx`, `${SRC}/components/Button/button.mdx`, `${SRC}/styles/base.css`]) assert.ok(PRODUCT_INPUTS.some((re) => re.test(file)), file)
  })
  check('沒有產品檔 import 規格檔(有的話建出來的 Storybook 會跟著變,規格檔就要算產品建置輸入)', () => {
    const hits = spawnSync('git', ['grep', '-nE', String.raw`(from|import|require|import\.meta\.glob)[ (]*\[?['"\x60][^'"\x60]*\.md(\?[^'"\x60]*)?['"\x60]`, '--', SRC, 'packages/storybook-config', 'apps', '.storybook', 'src', ':!*.md'], { cwd: ROOT, encoding: 'utf8' })
    assert.ok([0, 1].includes(hits.status), hits.stderr)
    assert.equal(hits.stdout, '')
  })
  check('推讀不讀得到:寫到檔名尾巴 = 那一份;檔名是算出來的、只寫副檔名、列資料夾沒寫收哪種檔 = 每一份;不相干的不算', () => {
    const any = (text) => Boolean(specReadsOfSource(text).any)
    assert.deepEqual(specReadsOfSource("read(`${DS}/tokens/x/x.spec.md`)").tails, ['tokens/x/x.spec.md'])
    assert.deepEqual(specReadsOfSource("join(DS, 'x.spec.md')"), { tails: ['x.spec.md'], any: null })
    for (const text of ['read(`${dir}/${name}.spec.md`)', "read(name + '.spec.md')", 'read(`${dir}/x-${kind}.spec.md`)', '/\\.spec\\.md$/.test(f)', "f.endsWith('.md')", 'for (const n of readdirSync(dir)) read(join(dir, n))', 'globSync(pattern).map(read)']) assert.ok(any(text), text)
    for (const text of ["readdirSync(dir).filter((f) => f.endsWith('.tsx'))", 'globSync(`${DS}/**/*.{ts,tsx}`)', 'const row = { ...T.md, x: 1 }', 'const px = ICON_SIZE.md']) assert.ok(!any(text), text)
  })
  // 追蹤:每一支瀏覽器檢查真的啟動一次(不准開瀏覽器,跑到要開的那一刻為止),記它與它開的 Node 子行程讀了哪些規格檔
  const work = mkdtempSync(join(tmpdir(), 'ci-spec-reads-'))
  try {
    const tracer = join(work, 'trace.mjs')
    writeFileSync(tracer, `import fs from 'node:fs'
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { fileURLToPath } from 'node:url'
const append = fs.appendFileSync
const note = (p) => { try { const s = p instanceof URL ? fileURLToPath(p) : String(p); if (s.endsWith('.spec.md')) append(process.env.SPEC_READS_OUT, s + '\\n') } catch {} }
for (const o of [fs, fs.promises]) for (const k of ['readFileSync', 'readFile', 'openSync', 'open', 'createReadStream', 'copyFileSync', 'copyFile']) { const f = o[k]; if (typeof f === 'function') o[k] = function (p, ...r) { note(p); return f.call(this, p, ...r) } }
for (const k of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) { const f = cp[k]; cp[k] = function (c, ...r) { if (/chrom|headless/i.test(String(c))) throw new Error('spec-reads: no browser'); return f.call(this, c, ...r) } }
syncBuiltinESMExports()
`)
    // 逐支啟動約 150 支:同時跑 4 支
    // 要追的腳本由固定的這支載入:開子行程的那一行寫得出跑的是誰(infra/governance/lib/harness-source-inventory.mjs 逐行審)
    const starter = join(work, 'start.mjs')
    writeFileSync(starter, "import { pathToFileURL } from 'node:url'\nimport { resolve } from 'node:path'\nprocess.argv.splice(1, 2, resolve(process.argv[2]))\nawait import(pathToFileURL(process.argv[1]))\n")
    const runTraced = (args, out) => new Promise((done) => {
      const child = spawn(process.execPath, ['--', starter, ...args], { cwd: ROOT, stdio: 'ignore', timeout: 20_000, killSignal: 'SIGKILL', env: { ...process.env, SPEC_READS_OUT: out, NODE_OPTIONS: `--import ${tracer}` } })
      child.on('error', (error) => done({ error, status: null }))
      child.on('close', (status, signal) => done({ status, signal }))
    })
    const eachOf = async (list, lanes, work) => {
      const queue = [...list.entries()], out = []
      await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) { const [i, one] = queue.shift(); out[i] = await work(one, i) } }))
      return out
    }
    const readsOf = async (args, out) => {
      writeFileSync(out, '')
      const r = await runTraced(args, out)
      assert.ok(!r.error && (r.status !== null || r.signal === 'SIGKILL'), `${args[0]} 沒跑起來:${r.error ?? r.signal}`)
      return [...new Set(readFileSync(out, 'utf8').split('\n').filter(Boolean).map((p) => resolve(ROOT, p).slice(ROOT.length + 1)))].filter((p) => SPEC_FILE.test(p))
    }
    const missed = (reads, hit) => reads.filter((file) => !hit(file))
    // 弄壞一次:檔名用拼接組出來的檢查,真的讀了檔;只認整條路徑的推法漏掉它(= 那個 job 不會被選到),現行推法不漏
    const FAKES = (() => {
      const head = `import { readFileSync, readdirSync } from 'node:fs'\nimport { join } from 'node:path'\nconst DS = 'packages/design-system/src'\n`
      return [['joined', "for (const n of ['button']) readFileSync(join(DS, 'components', 'Button', n + '.spec.md'))"], ['template', "const n = 'radius'\nreadFileSync(`${DS}/tokens/${n}/${n}.spec.md`)"], ['tail', "readFileSync(join(DS, 'tokens', 'radius', 'radius.spec.md'))"], ['folder', "const dir = join(DS, 'tokens', 'radius')\nfor (const n of readdirSync(dir)) readFileSync(join(dir, n))"]].map(([name, body]) => ({ name, text: `${head}${body}\n`, script: join(work, `${name}.mjs`) }))
    })()
    for (const { script, text } of FAKES) writeFileSync(script, text)
    const fakeReads = await eachOf(FAKES, 4, ({ name, script }) => readsOf([script], join(work, `${name}.out`)))
    check('弄壞:只認整條路徑的推法,對用拼接組路徑、列整個資料夾的檢查會漏 → 追蹤抓得到;現行推法不漏', () => {
      for (const [i, { name, text }] of FAKES.entries()) {
        const reads = fakeReads[i]
        assert.ok(reads.length > 0, `${name}:追蹤沒看到它讀規格檔(量具失效)`)
        const { tails, any } = specReadsOfSource(text)
        assert.deepEqual(missed(reads, (file) => text.includes(`'${file}'`)), reads, `${name}:只認整條路徑的推法應該漏掉`)
        assert.deepEqual(missed(reads, (file) => any || tails.some((tail) => file.endsWith(tail))), [], name)
      }
    })
    const gates = new Map()
    const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
    for (const job of selectableJobs(ciDoc)) for (const step of ciDoc.jobs[job].steps ?? []) for (const raw of commandLines(step.run)) {
      const line = raw.replace(/npm run (?:-s )?([\w:-]+)/g, (whole, name) => scripts[name] ?? whole)
      for (const m of line.matchAll(/node\s+(scripts\/gates\/browser\/[\w-]+\.mjs)([^;&|]*)/g)) {
        const selftest = /--selftest/.test(m[2])
        if (!gates.has(m[1]) || (gates.get(m[1]) && !selftest)) gates.set(m[1], selftest)
      }
    }
    const gateReads = await eachOf([...gates], 4, ([gate, selftest], i) => readsOf([gate, ...(selftest ? ['--selftest'] : [])], join(work, `gate-${i}.out`)))
    check('真的檢查:ci.yml 跑的每一支瀏覽器檢查,啟動到開瀏覽器前讀到的每一份規格檔,選 job 時都推得到', () => {
      assert.ok(gates.size >= 140, `只找到 ${gates.size} 支`)
      const problems = []
      const seen = new Set()
      let readers = 0
      for (const [i, gate] of [...gates.keys()].entries()) {
        const reads = gateReads[i]
        if (reads.length) readers += 1
        reads.forEach((file) => seen.add(file))
        const fp = footprint([gate])
        for (const file of missed(reads, (x) => browserFootprintHit(x, fp).why)) problems.push(`${gate} 讀了 ${file}`)
      }
      assert.ok(readers >= 5 && seen.size >= 5, `只有 ${readers} 支、${seen.size} 份規格檔被讀到 —— 追蹤可能失效`)
      assert.deepEqual(problems, [], '改這幾份規格時,讀它的檢查不會被選到')
    })
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

// BL-1021:首紅紀錄 → 推前先跑。紀錄裡的行要跟 ci.yml 原文一致;不看秒數都收、寫了 notFixed 的不收、實測不讀 Storybook 的不為它建;算法省不到時照樣放本機,而且不說「不值得」
{
  const { mergePointLinesOf, stepPrep, lineFingerprint, checkedFirstRed } = await import('../../../gates/static/ci-steps-for-changes.mjs')
  const { FIRST_RED_DATA, firstRedLines } = await import('../../../lib/check-placement.mjs')
  const { readFileSync } = await import('node:fs')
  const at = (p) => readFileSync(new URL(`../../../../${p}`, import.meta.url), 'utf8')
  const data = JSON.parse(at(FIRST_RED_DATA))
  const red = firstRedLines(data)
  const ci = at('.github/workflows/ci.yml').split('\n').map((l) => l.trim().replace(/^(- )?run: /, ''))
  assert.deepEqual([...red.keys()].filter((line) => !ci.includes(line)), [], 'ci.yml 找不到這幾行,推送前就少跑')
  // 沒寫 notFixed 的每一行都收、不多收;不寫死行數(名單一長就過期,2027-01-02)。對照組:少收一行、多收寫了 notFixed 的 → 指名它
  const due = [...new Set(data.reds.filter((r) => !r.notFixed).map((r) => r.line))]
  const onlyIn = (a, b) => a.filter((line) => !b.includes(line))
  const listGap = (got) => ({ missed: onlyIn(due, got), extra: onlyIn(got, due) })
  assert.ok(due.length > 0 && due.length < data.reds.length, `名單 ${data.reds.length} 筆,要收 ${due.length} 行(量具前提:兩種都有)`)
  assert.deepEqual(listGap([...red.keys()]), { missed: [], extra: [] }, '推送前先跑的名單對不上首紅紀錄')
  const declined = data.reds.find((r) => r.notFixed && !due.includes(r.line)).line
  assert.deepEqual(listGap([...due.slice(1), declined]), { missed: [due[0]], extra: [declined] }, '對照組:少收、多收各一行')
  assert.deepEqual([...firstRedLines({ reds: [{ line: 'a', localSeconds: 1 }, { line: 'b', localSeconds: 900, notFixed: '太久' }] }).keys()], ['a'], '寫了 notFixed 的不收')
  assert.ok(red.get('npm run test:public-surface').seconds > 60, '固定行不受單支秒數擋')
  const sb = { prep: ['npm run build:lib', 'npm run build-storybook'], prepFixed: [], prepEmbedded: ['npm run build:lib', 'npm run build-storybook'] }
  const reads = { closureOf: (f) => [f], readText: () => "'storybook-static'", firstRed: red }
  const unread = [...red].filter(([, row]) => row.noStorybook).map(([l]) => l)
  const measured = due.filter((line) => data.reds.filter((r) => !r.notFixed && r.line === line).every((r) => r.readsStorybook === false))
  assert.ok(measured.length > 0, '量具前提:名單上有實測不讀 Storybook 的行')
  assert.deepEqual(unread, [...red.keys()].filter((line) => measured.includes(line)), '實測不讀 Storybook 的行都要認得')
  assert.deepEqual(stepPrep(sb, { ...reads, commands: unread }), ['npm run build:lib'])
  assert.deepEqual(stepPrep(sb, { ...reads, commands: [...unread, 'node scripts/other.mjs'] }), sb.prep, '對照:混到沒實測過的行照舊建')
  // 指紋:腳本一改,「不讀 Storybook」就不算數
  const proven = 'node scripts/a.mjs'
  const src = (text) => ({ readText: () => text, scripts: {} })
  const row = new Map([[proven, { noStorybook: true, scriptHash: lineFingerprint(proven, src('old')) }]])
  assert.deepEqual([checkedFirstRed(row, src('old')).map.get(proven).noStorybook, checkedFirstRed(row, src('old')).stale.length], [true, 0])
  assert.deepEqual([checkedFirstRed(row, src('new')).map.get(proven).noStorybook, checkedFirstRed(row, src('new')).stale.length], [false, 1])
  const alias = (flags) => ({ readText: () => 'same', scripts: { x: `node scripts/a.mjs ${flags}` } })
  assert.notEqual(lineFingerprint('npm run x', alias('--check')), lineFingerprint('npm run x', alias('--selftest')), '別名只改參數也要換指紋')
  const { runSummary } = await import('../../../gates/static/ci-steps-for-changes.mjs')
  const miss = (mustMeasure) => runSummary([{ status: 'OK' }, { status: 'UNMEASURED', mustMeasure }], { ciReadable: true }).exitCode
  assert.deepEqual([miss(true), miss(false)], [2, 0], '首輪紅過的行沒量到就非 0;其餘沒量到照舊交 CI')
  const { spawnSync } = await import('node:child_process')
  const noBase = spawnSync(process.execPath, ['scripts/gates/static/ci-steps-for-changes.mjs', '--base=refs/heads/no-such-branch'], { cwd: new URL('../../../../', import.meta.url), encoding: 'utf8' })
  assert.equal(noBase.status, 2)
  assert.ok(noBase.stderr.includes('--unshallow') && !noBase.stderr.includes('    at '), '找不到基準要給補法、不印堆疊')
  const [line] = red.keys()
  const step = { job: 'verify-static', step: 'x', commands: [line], env: {} }
  assert.deepEqual(mergePointLinesOf(step, step.commands, { firstRed: red }), [line])
  const lines = [{ key: 'k1', step: 's', command: line, whole: true, prep: [] }, { key: 'k2', step: 's', command: 'node other.mjs', whole: true, prep: [] }]
  const cap = { state: 'measured', hitSteps: [], recorded: 10, ciMedianSeconds: 1000 }
  const picked = localFirstSelection(lines, { ciReadable: true, local: new Map() }, cap, red)
  assert.deepEqual([picked.state, picked.placement.get('k1').place, picked.placement.get('k2').place], ['worth', LOCAL, GITHUB])
  assert.equal(localFirstSelection(lines, { ciReadable: true, local: new Map() }, cap).state, 'none', '對照:沒有首紅紀錄照舊判不值得')
  // 本機只跑窄版的行:住在瀏覽器步驟、有 shell 結構、要分片變數都照收;自成一個單位、不建東西;同一步其餘的行照舊交 CI
  const { localFirstLines, runnerUnits } = await import('../../../gates/static/ci-steps-for-changes.mjs')
  const { existsSync } = await import('node:fs')
  const narrow = 'node scripts/a.mjs --shard="$SHARD"'
  const narrowed = firstRedLines({ reds: [{ line: narrow, localSeconds: 5, localCommand: 'node scripts/a.mjs --quick' }] })
  const wide = { job: 'verify-browser-x', step: 'y', browser: true, env: { SHARD: '${{ matrix.shard }}' }, prep: ['npm run build-storybook'], commands: ['set -e', narrow, 'node scripts/b.mjs'] }
  const kept = mergePointLinesOf(wide, wide.commands, { firstRed: narrowed })
  assert.deepEqual(kept, [narrow])
  assert.deepEqual(mergePointLinesOf(wide, wide.commands, { firstRed: firstRedLines({ reds: [{ line: narrow, localSeconds: 5 }] }) }), [], '對照:沒有窄版的瀏覽器行照舊不收')
  const chosen = [{ ...wide, mergePointLines: kept }]
  const [asked] = localFirstLines(chosen, [{ ...wide, commands: [narrow] }], { firstRed: narrowed })
  assert.deepEqual([asked.whole, asked.prep], [false, []], '窄版不算整步先跑得完,也不用前置')
  const place = localFirstSelection([asked], { ciReadable: true, local: new Map() }, cap, narrowed).placement
  const units = runnerUnits(chosen, { mergePoint: true, cheapOnly: true, measurements: { ciReadable: true, local: new Map() }, mergePointPlacement: place, firstRed: narrowed })
  assert.deepEqual(units.map((u) => [u.index, Boolean(u.skip), u.script]), [[1, false, 'node scripts/a.mjs --quick\n'], [2, true, 'node scripts/a.mjs\n'], [3, true, 'set -e\nnode scripts/b.mjs\n']])
  assert.deepEqual([units[0].prep, units[0].mustMeasure], [[], true])
  // 窄版要先建的寫在紀錄裡 → 掛在窄版那一格(執行器先建);整條那一格照舊不建。只准寫執行器自己會跑的前置
  const built = firstRedLines({ reds: [{ line: narrow, localSeconds: 5, localCommand: 'node scripts/a.mjs --quick', localPrep: ['npm run build:lib'] }] })
  assert.deepEqual(runnerUnits(chosen, { mergePoint: true, cheapOnly: true, measurements: { ciReadable: true, local: new Map() }, mergePointPlacement: place, firstRed: built }).slice(0, 2).map((u) => u.prep), [['npm run build:lib'], []])
  const { AUTO_PREP } = await import('../../../gates/static/ci-steps-for-changes.mjs')
  assert.deepEqual([red.get('npm run test:a11y-corpus').localPrep, [...red.values()].flatMap((r) => r.localPrep).filter((l) => !AUTO_PREP.includes(l))], [['npm run build:lib'], []])
  // 窄版過了不能讀成整條過了:名字寫明窄版、秒數記在自己的鍵,整條另列「交 PR CI」
  assert.ok(units[0].step.includes('(窄版):node scripts/a.mjs --quick') && units[0].part !== units[1].part && units[1].skip.includes('整條由 CI 判'))
  // 整行照跑的首紅行,住在有 shell 結構的步驟也收;同一步沒紅過的行不收
  const shelled = { job: 'verify-static', step: 'z', env: {}, commands: ['if true; then', 'node scripts/c.mjs', 'fi', 'node scripts/d.mjs'] }
  assert.deepEqual(mergePointLinesOf(shelled, shelled.commands, { firstRed: firstRedLines({ reds: [{ line: 'node scripts/c.mjs', localSeconds: 1 }] }) }), ['node scripts/c.mjs'])
  assert.deepEqual(mergePointLinesOf(shelled, shelled.commands, { firstRed: new Map() }), [])
  // 名單上的每一行,照真的 ci.yml 都收得到(落在有 tmp/ 交接、只在 CI 有的變數那種步驟會靜靜不收)
  const taken = new Set(steps.flatMap((s) => mergePointLinesOf(s, s.commands, { firstRed: red })).map((l) => l.trim()))
  assert.deepEqual([...red.keys()].filter((l) => !taken.has(l)), [], '名單上有、推送前卻收不到')
  for (const [, row] of red) for (const [, file] of (row.localCommand ?? '').matchAll(/node (\S+\.mjs)/g)) assert.ok(existsSync(new URL(`../../../../${file}`, import.meta.url)), `窄版指到不存在的檔:${file}`)
  passed += 1
}

console.log(`✓ ci-steps-for-changes:${passed} 格全過(樣式判讀 ${TABLE.length} 格、真腳本 footprint 與修前對照、真 ci.yml spec / 樣式外兩面、--run 執行器含舊寫法對照組、夜間 harness 依改動挑選、分片分母推導、CI 依改動選 job、fan-in 與 Full suite 那一格、hook 測試只跑改到的那幾支、pre-commit 交 CI 的那組不在 CI 消失)`)
