#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「PR 預算裝不下(太慢 / 太貴)才改排程跑同一份」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#說好的時間 「最後候選只重跑受影響的」
 * @gate-contract
 *   保證: 夜間 Governance harnesses 才跑、ci.yml 沒有任何一步點名的 harness 測試裡,import 閉包或它自己寫名字跑的腳本(spawnedScripts)
 *        碰到這次改動的每一支,都在 PR 上用夜間同一套環境(與夜間執行器同一支 prepareIsolatedHarnessEnvironment:拿掉憑證、隔離 HOME / TMP、帶入外層驗過的 Playwright 瀏覽器快取、
 *        GOVERNANCE_HARNESS_ACTIVE=1,suite 成員另帶 SUITE_ACTIVE)跑過一次 —— 只限候選:逐支執行的 suite 成員、direct、core lane 單支預算
 *        放得進 PR 的 meta-test。其餘夜間才跑、ci.yml 沒點名的每一支都在留夜間清單(nightlyOnlyRemainder):NIGHTLY_ONLY 逐支附理由的那幾支
 *        (名字在 fast deterministic scope 禁列、或要已裝的 provider CLI)、core lane 單支預算超過 lane 預設的、瀏覽器 lane(browser-*,
 *        storybook: lane-build)的全部成員(理由由 inventory 算出;PR 這一格不建 Storybook);ci.yml 已經把它的現況與自測都跑過的除外(ranInCi)。留夜間的被改動碰到 → PR 不跑它,只在第 0 格
 *        印 ::warning 指名(PR 看得到「這次的改動要等夜間才知道」,BL-743),結束碼不變。新成員:suite / direct / core lane 的預設是候選,
 *        瀏覽器 lane 的預設在留夜間清單;兩份都不收的只有整包執行的 suite(canonical-hook-behavioral = run-all.sh,hook 測試 PR 在 hooks job 依改動跑)。
 *   紅: 挑到的任一支 exit 非 0 / 逾時(單支上限照 inventory)→ 印 ::error 指名那一支並 exit 1;拿不到改動範圍(沒有 origin/main 等)→ exit 2,
 *        不當成「沒改到東西」;job 宣告 GOVERNANCE_BROWSER_REQUIRED=1 卻解析不到 lock 對得上的瀏覽器快取 → exit 2。對照組(scripts/tests/gates/static/test-ci-steps-for-changes.mjs (五)):改到候選閉包裡的模組 → 挑到它(真 repo 逐支驗,
 *        另有只認測試檔本身的寫法挑不到的對照);161 讀回紅的那幾支各自是候選或在 NIGHTLY_ONLY;改到瀏覽器 lane 成員的閉包 → 留夜間清單點名它
 *        (對照組:修前的留夜間清單不收瀏覽器 lane、點名不到;改閉包外的檔不點名);把禁列名字的成員從 NIGHTLY_ONLY 拿掉
 *        → 指名它並紅(2026-12-08 實測 exit 1);BL-743 的兩個實例:只改 hooks/tests/run-all.sh → 挑中 test-hook-test-fixture-guard-invariant
 *        (38c6e99db 那一型;修前候選不收它、閉包也不含 run-all.sh),只改 build-fork-governance.mjs → 留夜間清單點名 test-governance-build-graph(51e41e6eb 那一型)。
 *   綠: 挑到的每一支都綠(或這次改動沒碰到任何候選的閉包 → 印「挑到 0 支」綠);對照組:只改閉包外的檔 → 不挑、留夜間清單不點名;
 *        NIGHTLY_ONLY 沒有過期項、每支都附理由。每支自己的判定照它自己的測試,本檔只彙總結束碼。
 *
 * PR 依改到的檔,跑「只在夜間跑」的 harness 測試(BL-291,2026-12-08,0.1.0-beta.162)。
 *
 * 為什麼:夜間 Governance harnesses(.github/workflows/governance-harnesses.yml)跑 harness-source-inventory.json 登錄的全部測試,
 * 其中有一批 ci.yml 沒有任何一步呼叫 —— 手抄清單 / 夾具 / 釘住清單一過期,要等合併後的夜間才紅(0.1.0-beta.161 讀回 run 47644066896:
 * non-meta 5 支 + core lane 的 test-governance-build-graph 1 支,觸發全是 0.1.0-beta.160 的改動 eae97767)。
 * 全部搬進 PR 太慢;這支只挑「改到的檔落在它的 import 閉包裡」的那幾支,在 PR 上用夜間同一套環境跑。
 *
 * 候選(nightlyHarnessCandidates,純函式):
 *   - harness-source-inventory.json suites 裡 execution.kind = members 的成員(canonical-hook-behavioral 是整包 run-all.sh,hook 測試 PR 已在 hooks job 跑)
 *   - direct 的單支
 *   - pairedMeta core lane(= 不建 Storybook 的 lane,storybook: absent:core 與從它拆出來平行跑的 core-2 起那幾段)裡的 meta-test:audit-gate-meta-test-coverage.baseline.json nightlyOnlyPairs 點名的,
 *     加上單支預算不超過 lane 預設(memberTimeoutMs;沒有 memberTimeoutOverrides 量過比預設慢)的每一支(BL-743,0.1.0-beta.168)。
 *     以前只收 nightlyOnlyPairs(閘自己的紅面只在排程跑的那一類):閘的 --selftest 在 PR 跑,不等於它的配對 meta-test 在 PR 跑 ——
 *     38c6e99db 改 run-all.sh 讓 test-hook-test-fixture-guard-invariant B1 紅,PR 全綠、夜間才看到。單支預算超過預設的照
 *     rule-placement.md「PR 預算裝不下(太慢 / 太貴)才改排程跑同一份」留夜間(nightlyOnlyRemainder 算出理由)。
 *   減掉 ci.yml 任何一行指令(npm 別名展開後)已經點名的 —— 那些 PR 本來就每次跑;再減掉 NIGHTLY_ONLY(逐支附理由留夜間)。
 *   core lane 的成員可以是閘自己(沒有另寫測試檔,經共用跑法 scripts/lib/gate-selftest-meta.mjs 跑現況與對照組):它的檔名在 ci.yml 出現
 *   多半只是跑現況,所以「已經點名」只認共用跑法的指令點名它,或現況與 --selftest 兩行 ci.yml 都有(ranInCi;2027-01-02:以前這種在 PR 再跑一次,
 *   同一支閘的同一個紅印在兩個 job)。測試檔整支只是替幾支閘呼叫共用跑法的,照它跑的那幾支閘判。
 * 挑選(selectNightlyHarness,純函式):改到的檔在候選的 import 閉包裡(scripts/gates/static/ci-steps-for-changes.mjs 的 importClosure,
 *   同一份掃描器;含測試檔本身;候選是閘自己時 = 那支閘的檔 + 共用跑法的閉包,memberClosure),或是候選自己原始碼寫名字跑的腳本
 *  (spawnedScripts:字串字面寫的 .sh / .mjs / .py … 對到的已追蹤檔;
 *   BL-743,test-hook-test-fixture-guard-invariant 以 join(repo, TESTS, 'run-all.sh') 跑 run-all.sh)。不認一般路徑字面:路徑字面讓每個版本都會改的帳本(items.json /
 *   ds-changes.json / package.json)把候選幾乎全選進來(2026-12-08 回放 main 最近 25 個 commit:路徑字面版每次 49–88 支、
 *   import 閉包版 0–70 支);161 讀回的 6 支在觸發它們的 eae97767 上 import 閉包版全部選中。
 *   BL-743 回放(2026-12-19,0.1.0-beta.168 整合分支 2f991b841..2bd587149 的 489 個非合併 commit,逐 commit 用它自己的改動):
 *   修前候選 85 支,每個 commit 挑到中位數 0、九成位數 5、最多 36 支;修後候選 131 支,中位數 0、九成位數 5、最多 79 支,
 *   留夜間被碰到而印提醒的 commit 69 個;38c6e99db 修前挑 0 支、修後挑中 fixture-guard,51e41e6eb 修後點名 test-governance-build-graph。
 *   已知漏的方向(仍要等夜間、PR 也不點名):只改資料檔(JSON)而測試是靠路徑讀它、測試用變數組出檔名才跑的腳本、
 *   以 `../` 開頭的相對路徑字面讀到的檔(spawnedScripts 只認完整路徑或檔名;例 test-audit-a11y.mjs 讀 '../../../gates/browser/audit-a11y.mjs')。
 *   留夜間的(NIGHTLY_ONLY、core lane 單支預算超過的、瀏覽器 lane 成員)用同一個挑法判有沒有被碰到,碰到只印 ::warning
 *   (nightlyOnlyRemainder + selectNightlyHarness)。瀏覽器 lane 回放(2026-12-20 規格核對,同一段 489 個 commit):96 個 commit 碰到
 *   瀏覽器 lane 成員至少一支,每個 commit 碰到的支數中位數 0、九成位數 1、最多 114 —— 只多印提醒,PR 跑的支數不變。
 * 改到的檔:PR = 與 origin/main 的合併基底到 HEAD(ci-steps-for-changes 的 changedFiles);HEAD 就在 origin/main 上(push 到 main)
 *   = HEAD^..HEAD;--base=<ref> / --files=a,b 覆寫。拿不到 origin/main = 量具失效(exit 2),不當成「沒改到東西」。
 * 執行:逐支循序(夜間也是循序;有些測試會在 repo 裡寫暫存檔,並行會互相干擾)、環境照夜間(prepareNightlyHarnessEnvironment →
 *   夜間執行器同一支 prepareIsolatedHarnessEnvironment:拿掉憑證、隔離 HOME / TMP、帶入外層驗過的 Playwright 瀏覽器快取、
 *   GOVERNANCE_HARNESS_ACTIVE=1,suite 成員另帶 GOVERNANCE_HARNESS_SUITE_ACTIVE=1 —— 161 的 harness-runner.test
 *   就是只在這個環境下才紅)、單支上限照 inventory(suite 的 memberTimeoutMs、core lane 的單支預算);收尾也照夜間執行器:整個行程群組收掉、
 *   隔離 HOME 用補權限的刪法,清不掉記那一支 FAIL(runNightlyHarnessMember)。
 *   紅:印 ::error 註解(哪一支 + 輸出最後 40 行)並 exit 1;量具出錯 exit 2。
 *
 * 用法:node scripts/gates/static/run-nightly-harness-for-changes.mjs [--base=<ref> | --files=a,b] [--shard=k/n] [--max-seconds=n] [--list] [--all]
 *       node scripts/gates/static/run-nightly-harness-for-changes.mjs --record=<CI 記錄檔>,<另一份>
 *   --shard=k/n 只跑分到第 k 格的(CI matrix 分格;每格各自挑同一份、照同一份秒數平分,聯集 = 全部挑到的)。秒數 = scripts/data/nightly-harness-seconds.json
 *     (CI 記錄讀回,重的先放、放進目前最輕的那一格;沒有紀錄的當 UNRECORDED_SECONDS)。以前照檔名輪流發,重的全落在同一格,那一格撞到 job 上限被取消(2026-12-28)。
 *   --max-seconds=n 只跑秒數檔記著不超過 n 秒的(推送前先跑用,BL-1021);比它久的、沒有紀錄的不跑並點名支數 —— 那幾支交 CI,不是過了
 *   --record 把 CI 記錄裡「OK [i/n] 路徑(幾秒…)」那幾行寫進秒數檔:同一支有好幾份記錄時取最久的,已經不是候選的拿掉;不跑測試
 *   --list 只列挑到哪幾支與理由,不跑;另列夜間整套哪幾段要重跑、哪幾段可以引用上一輪(nightlyPartsToRerun);--all 不看改動、候選全跑(量時間用,不給 CI 用)
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { changedFiles, ciSteps, footprint, footprintHit, GLOBAL, importClosure, PRODUCT_INPUTS, scannableSource } from './ci-steps-for-changes.mjs'
import { gateMetaLaneMemberBudgets, gateMetaMemberArgs, gateMetaMemberReported, isGateMember } from '../../lib/gate-meta-test-inventory.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { GATE_META_ENTRYPOINT, SELFTEST_BASELINE_MARK, gateMetaCommandTargets } from '../../lib/script-placement.mjs'
import { describeEscaped, runChild } from '../../lib/member-process.mjs'
import { spreadBySeconds } from '../../lib/spread-by-seconds.mjs'
import { summarizeOutput } from '../../lib/failure-lines.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
export const INVENTORY = 'infra/governance/providers/harness-source-inventory.json'
export const COVERAGE_BASELINE = 'scripts/data/audit-gate-meta-test-coverage.baseline.json'
const CI_WORKFLOW = '.github/workflows/ci.yml'
export const SECONDS = 'scripts/data/nightly-harness-seconds.json'
/** 還沒有 CI 秒數的一支先當這麼久:2026-12-28 讀回的兩輪裡,除了最久的那一支,每一支都比它短 */
export const UNRECORDED_SECONDS = 135
const TAIL_LINES = 40

/** ci.yml 每一行指令,npm 別名遞迴展開後接在後面(看得到別名實際跑哪支) */
export function expandedCiCommandText(doc, scripts) {
  const expand = (line, depth = 0) => line.replace(/\bnpm(?:\s+--?[\w-]+)*\s+run\s+(?:--silent\s+)?([\w:.-]+)/g, (match, alias) => (
    typeof scripts[alias] === 'string' && depth < 6 ? `${match} ${expand(scripts[alias], depth + 1)}` : match
  ))
  return ciSteps(doc, { keepPrep: true }).flatMap((step) => step.commands).map((line) => expand(line)).join('\n')
}

const mentionedIn = (text, path) => new RegExp(`(^|[\\s'"=])(?:\\./)?${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s'";]|$)`, 'm').test(text)
/**
 * 這支閘的兩面(現況綠、弄壞會紅)PR 都已經直接跑了:ci.yml 有一行不帶參數跑它、也有一行只帶 --selftest 跑它;
 * 或只跑 --selftest,而閘自己的自測第一格就是現行原始碼(印 SELFTEST_BASELINE_MARK)。帶別的參數、後面接「|」或「||」(結束碼不是它的)的不算。
 */
function bothFacesInCi(text, gate, readText) {
  const escaped = gate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const args = [...text.matchAll(new RegExp(`(?:^|\\s)node (?:\\./)?${escaped}([^\\n;&|]*)(\\|)?`, 'gm'))].filter((m) => !m[2]).map((m) => m[1].trim())
  return args.includes('--selftest') && (args.includes('') || readText(gate).includes(SELFTEST_BASELINE_MARK))
}
/** 測試檔整支只有共用跑法(除了 import 與不帶選項的 runGateSelftestMeta('<閘>') 沒有別的程式)→ 它跑的閘;還驗別的 → 空 */
function onlySharedRunner(source) {
  const lines = source.split('\n').map((line) => line.trim()).filter((line) => line && !/^(?:\/\/|#!|import )/.test(line))
  const gates = lines.map((line) => /^runGateSelftestMeta\('([^']+)'\);?$/.exec(line)?.[1])
  return gates.every(Boolean) ? gates : []
}
/** 讀不到那個檔 → 當成還驗別的,照挑 */
const repoText = (path) => { try { return readFileSync(join(ROOT, path), 'utf8') } catch { return '' } }
/**
 * ci.yml 的指令已經把這個成員跑過,再跑一次是同一件事:測試檔 = 點名它;閘自己 = 共用跑法的指令點名它(只跑現況不算);
 * 或它要跑的每一支閘,兩面 PR 都已經直接跑了(bothFacesInCi)。夜間不看這個判定,整份照跑。
 */
export function ranInCi(text, path, readText = repoText) {
  const own = isGateMember(path)
  if (own ? gateMetaCommandTargets(text).includes(path) : mentionedIn(text, path)) return true
  const gates = own ? [path] : onlySharedRunner(readText(path))
  return gates.length > 0 && gates.every((gate) => bothFacesInCi(text, gate, readText))
}

/**
 * 留在夜間、不進 PR 的成員(BL-291 協調者判定 (b),2026-12-08):PR 閘守 ci-workflow-scope.test.mjs「CI is the only PR/push gate and stays
 * within the fast deterministic scope」那條界線 —— 不裝 provider CLI(setup:provider-cli)、不跑名字在它禁列裡的那一類
 *(test-governance-build-graph / visual-audit / storybook-smoke-test …)。逐支寫理由;名單外的新成員預設是候選
 *(test-ci-steps-for-changes.mjs 驗:名單外的新成員會被挑、名單裡每一支都還是夜間成員、禁列名字的成員一定在名單裡)。
 */
export const NIGHTLY_ONLY = Object.freeze([
  { path: 'scripts/tests/gates/static/test-governance-build-graph.mjs', reason: '名字在 fast deterministic scope 禁列(test-governance-build-graph);它跑整條 governance build graph,PR 已由 verify-static 的 governance-build-graph.mjs --check 跑主判定' },
  { path: 'scripts/tests/test-governance-build-graph-transaction.mjs', reason: '名字在 fast deterministic scope 禁列(test-governance-build-graph 前綴)' },
  { path: 'scripts/tests/gates/browser/test-visual-audit.mjs', reason: '名字在 fast deterministic scope 禁列(visual-audit;PR 只准 --static --scope=changed 那一種形狀)' },
  { path: 'scripts/tests/lib/test-visual-audit-interaction.mjs', reason: '名字在 fast deterministic scope 禁列(visual-audit)' },
  { path: 'infra/governance/test/provider-runtime-conformance.test.mjs', reason: '要已安裝的 provider CLI toolchain(runRuntimeConformance → verifyProviderCliRuntimeForCertification;2026-12-08 本機沒裝時紅在 GOV-PROVIDER-CLI-TOOLCHAIN-001 provider CLI toolchain is not installed),PR 閘不裝 provider CLI' },
  { path: 'scripts/tests/test-review-capability-selection.mjs', reason: '要已裝的 provider CLI toolchain(:1066 → scripts/lib/model-evidence-plan.mjs buildExternalEntitlementReviewInvocation → setup-provider-cli-toolchain.mjs verifyProviderCliRuntimeForCertification;2026-12-08 規格核對在沒裝 toolchain 的環境實跑紅在 GOV-PROVIDER-CLI-TOOLCHAIN-001),PR 閘不裝 provider CLI' },
].map((entry) => Object.freeze(entry)))

/**
 * core lane 單支預算放得進 PR 的那一條線(BL-743):lane 預設單支預算(memberTimeoutMs)。memberTimeoutOverrides 比它大的,是量過比預設慢的,
 * 照 rule-placement.md「PR 預算裝不下(太慢 / 太貴)才改排程跑同一份」留夜間 —— 以前收進 PR 的 core 候選(nightlyOnlyPairs)每一支都在這條線內。
 */
export const coreLaneFitsPr = (lane, budgetMs) => budgetMs <= lane.memberTimeoutMs

/** 候選:夜間 harness 逐支跑、ci.yml 沒點名、不在 NIGHTLY_ONLY 的測試。回 [{ path, part, timeoutMs, suiteMember }](依 path 排序) */
export function nightlyHarnessCandidates({ inventory, nightlyOnlyPairs, ciCommandText, exclusions = NIGHTLY_ONLY, readText }) {
  const excluded = new Set(exclusions.map((entry) => entry.path))
  const out = new Map()
  for (const suite of inventory.suites ?? []) {
    if (suite.execution?.kind !== 'members') continue
    for (const path of suite.members) if (!out.has(path)) out.set(path, { path, part: suite.id, timeoutMs: suite.memberTimeoutMs, suiteMember: true })
  }
  for (const path of inventory.direct ?? []) if (!out.has(path)) out.set(path, { path, part: 'direct', timeoutMs: null, suiteMember: false })
  for (const c of coreLaneMembers(inventory, nightlyOnlyPairs)) if (c.fits && !out.has(c.path)) out.set(c.path, { path: c.path, part: `gate-meta ${c.lane.id}`, timeoutMs: c.budgetMs, suiteMember: false })
  return [...out.values()].filter((c) => !ranInCi(ciCommandText, c.path, readText) && !excluded.has(c.path)).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

/** core lane = 不建 Storybook 的每一條:認宣告的 storybook,不認名字 —— 名字會因為拆段變多(core、core-2 起那幾段),認名字會把拆出去的那幾支當成瀏覽器 lane */
const isCoreLane = (lane) => lane.storybook === 'absent'

/**
 * core lane 成員 → [{ path, budgetMs, fits, pair, lane }]:pair = nightlyOnlyPairs 點名(閘自己的紅面只在排程跑;不論預算都收,BL-291 原規則);
 * fits = 單支預算放得進 PR(coreLaneFitsPr)。配對 meta-test 住 scripts/tests/<受測閘的子資料夾>/(BL-315),stem 只對得到檔名 → 由 lane 成員的檔名找實際路徑
 *(成員是 test-<stem>.mjs,或閘自己 <stem>.mjs)
 */
function coreLaneMembers(inventory, nightlyOnlyPairs) {
  const pairNames = new Set(nightlyOnlyPairs.flatMap((stem) => [`test-${stem}.mjs`, `${stem}.mjs`]))
  return (inventory.pairedMeta?.lanes ?? []).filter(isCoreLane).flatMap((lane) => gateMetaLaneMemberBudgets(lane).map(({ path, budgetMs }) => {
    const pair = pairNames.has(path.split('/').at(-1))
    return { path, budgetMs, pair, lane, fits: pair || coreLaneFitsPr(lane, budgetMs) }
  }))
}

/**
 * 留夜間、PR 不跑的夜間成員(BL-743):NIGHTLY_ONLY(逐支手寫理由)+ core lane 單支預算超過 lane 預設的 + core 以外每條 lane 的成員
 *(瀏覽器 lane,storybook: lane-build;理由都由 inventory 算)。ci.yml 已點名的、與候選重複的不算(PR 本來就跑)。
 * 回 [{ path, reason }](依 path 排序);CLI 用 selectNightlyHarness 判有沒有被這次改動碰到,碰到印 ::warning。
 */
export function nightlyOnlyRemainder({ inventory, nightlyOnlyPairs, ciCommandText, exclusions = NIGHTLY_ONLY, readText }) {
  const coreMembers = coreLaneMembers(inventory, nightlyOnlyPairs)
  const members = new Set([...nightlyHarnessCandidates({ inventory, nightlyOnlyPairs, ciCommandText, exclusions: [], readText }).map((c) => c.path), ...coreMembers.map((c) => c.path)])
  const out = new Map()
  for (const { path, reason } of exclusions) if (members.has(path)) out.set(path, { path, reason })
  for (const c of coreMembers) {
    if (c.fits || out.has(c.path)) continue
    out.set(c.path, { path: c.path, reason: `${c.lane.id} lane 單支預算 ${c.budgetMs / 1000} 秒超過預設 ${c.lane.memberTimeoutMs / 1000} 秒(harness-source-inventory.json memberTimeoutOverrides),PR 分格裝不下,照 rule-placement.md「PR 預算裝不下(太慢 / 太貴)才改排程跑同一份」` })
  }
  // core 以外的 lane(瀏覽器 lane):夜間先建 Storybook 才跑,PR 這一格不建 —— 全部留夜間,被碰到時點名(2026-12-20 規格核對:116 支以前 PR 不跑、也不提醒)
  const candidatePaths = new Set(nightlyHarnessCandidates({ inventory, nightlyOnlyPairs, ciCommandText, exclusions, readText }).map((c) => c.path))
  for (const lane of inventory.pairedMeta?.lanes ?? []) {
    if (isCoreLane(lane)) continue
    for (const path of lane.members ?? []) {
      if (out.has(path) || candidatePaths.has(path)) continue
      out.set(path, { path, reason: `${lane.id} lane 成員(storybook: ${lane.storybook ?? '未宣告'}),夜間先建 Storybook 才跑;PR 這一格只收不需建置的 core lane,照 rule-placement.md「PR 預算裝不下(太慢 / 太貴)才改排程跑同一份」` })
    }
  }
  return [...out.values()].filter((c) => !ranInCi(ciCommandText, c.path, readText)).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

/** 字串字面寫的可執行檔名 / 路徑('run-all.sh'、'scripts/x.mjs'、`./y.sh`) */
const EXECUTABLE_LITERAL = /['"`]((?:\.\/)?[A-Za-z0-9_.@/-]*[A-Za-z0-9_@-]\.(?:sh|bash|py|mjs|cjs|js))['"`]/g
/**
 * 純函式:測試檔自己原始碼寫名字跑(或讀)的腳本(BL-743)→ 對到的已追蹤檔。字面含 / → 等於它、或以「/<字面>」結尾的已追蹤檔;
 * 只有檔名 → 同檔名的已追蹤檔(test-hook-test-fixture-guard-invariant 以 join(repo, TESTS, 'run-all.sh') 跑 hooks/tests/run-all.sh)。
 * 只看測試檔本身、不看它 import 的模組(模組裡寫到的腳本名多半是說明與報告文字;回放見檔頭);規則宣告與核對紀錄先拿掉(scannableSource)。
 */
export function spawnedScripts(path, { readText, tracked }) {
  const text = readText(path)
  if (typeof text !== 'string') return new Set()
  const out = new Set()
  for (const [, raw] of scannableSource(text).matchAll(EXECUTABLE_LITERAL)) {
    const lit = raw.replace(/^\.\//, '')
    for (const f of tracked) if (f === lit || f.endsWith(`/${lit}`)) out.add(f)
  }
  out.delete(path)
  return out
}

/**
 * 候選的 import 閉包(含自己)。候選是閘自己時 = 共用跑法的閉包 + 那支閘的檔:跑的程式是共用跑法,閘由它另開行程跑 ——
 * 跟測試檔叫閘一樣只認閘的檔本身,閘再 import 的模組不算。
 */
export const memberClosure = (path) => (isGateMember(path) ? new Set([...importClosure(GATE_META_ENTRYPOINT), path]) : importClosure(path))

/**
 * 挑選:改到的檔落在候選的 import 閉包(含自己)或它寫名字跑的腳本 → 選中,理由列出是哪幾個檔(hits;其中寫名字跑的另記 spawnedHits)。
 * closureOf 預設用 ci-steps-for-changes 的掃描器;spawnedOf 預設讀 repo(spawnedScripts + git ls-files)
 */
export function selectNightlyHarness(files, candidates, { closureOf = memberClosure, spawnedOf = defaultSpawnedOf } = {}) {
  const changed = new Set(files)
  const picked = []
  for (const candidate of candidates) {
    const viaClosure = [...closureOf(candidate.path)].filter((f) => changed.has(f))
    const spawnedHits = [...spawnedOf(candidate.path)].filter((f) => changed.has(f) && !viaClosure.includes(f)).sort()
    const hits = [...new Set([...viaClosure, ...spawnedHits])].sort()
    if (hits.length) picked.push({ ...candidate, hits, spawnedHits })
  }
  return picked
}

/** 夜間每一段怎麼跑的正本:改到 = 上一輪的結果是用別的跑法得到的 */
const LANE_RUNNER = 'scripts/tools/run-gate-meta-tests.mjs'
const NIGHTLY_WORKFLOW = '.github/workflows/governance-harnesses.yml'
/** 夜間整套有哪幾段:讀時限表的 matrix(infra/governance/test/harness-registry.test.mjs 保證跟登記表算出來的段一樣;照登記表重算一次要 15 秒) */
export const nightlyParts = () => {
  const { jobs } = createRequire(import.meta.url)('yaml').parse(readFileSync(join(ROOT, NIGHTLY_WORKFLOW), 'utf8'))
  const parts = Object.values(jobs).flatMap((job) => job.strategy?.matrix?.include ?? []).flatMap((row) => row.part ?? [])
  if (!parts.length) throw new Error(`${NIGHTLY_WORKFLOW} 的 matrix 讀不到任何一段`)
  return parts
}
const someFiles = (files) => `${files.slice(0, 3).join('、')}${files.length > 3 ? ` 等 ${files.length} 個` : ''}`
/**
 * 夜間整套哪幾段要重跑、哪幾段可以引用上一輪(BL-055,0.1.0-beta.168)。長檢查先用整合分支跑一輪之後,最後候選只補跑受影響的段,靠這支算:
 *   - 不建 Storybook 的段(core 與拆出來的、不屬於任何 lane 的 non-meta 兩段):掃整個 repo 或靠路徑讀檔,import 看不出來 → 有改動就重跑。
 *   - 建 Storybook 的段:改到產品建置輸入(PRODUCT_INPUTS)、鎖檔或 Node 版本(GLOBAL)、夜間自己的跑法 → 每一段都重跑:測試開的是建好的網頁,
 *     import 裡沒有元件(2026-12-24 核對:只改 dialog.tsx / data-table.tsx,上面照 import 挑的兩份清單都是 0 支)。
 *     都沒改到 → 改到的檔落在哪一段成員讀得到的範圍,那一段就重跑:成員與它 import 的每個檔、原始碼寫到的路徑與樣式(footprint,PR 挑步驟用的同一份)。
 *     照上面那兩份清單的挑法會漏兩種(2026-12-24 核對):用路徑讀的檔(夾具、清單檔),與閘自己 import 的共用模組(memberClosure 不收)。
 * 只回答「受不受這次改動影響」;能不能引用還要上一輪那一段真的綠。回 { rerun: [{ part, why }], reuse: [part] }
 */
export function nightlyPartsToRerun({ files, inventory, parts }) {
  const lanes = new Map((inventory.pairedMeta?.lanes ?? []).map((lane) => [lane.id, lane]))
  const product = files.filter((f) => PRODUCT_INPUTS.some((re) => re.test(f)))
  const runner = new Set([...memberClosure(LANE_RUNNER), INVENTORY, NIGHTLY_WORKFLOW])
  const shared = files.filter((f) => GLOBAL.some((re) => re.test(f)) || runner.has(f))
  const rerun = []
  const reuse = []
  for (const part of parts) {
    const lane = lanes.get(part)
    if (!files.length) reuse.push(part)
    else if (lane?.storybook !== 'lane-build') rerun.push({ part, why: '掃整個 repo 或靠路徑讀檔,看 import 判不出影響到誰' })
    else if (product.length) rerun.push({ part, why: `改到產品檔(${someFiles(product)}),測試開的是建好的網頁,看 import 判不出影響到誰` })
    else if (shared.length) rerun.push({ part, why: `改到依賴或夜間自己的跑法(${someFiles(shared)})` })
    else {
      const reads = footprint(lane.members)
      const hits = files.filter((f) => footprintHit(f, reads))
      if (hits.length) rerun.push({ part, why: `改到它的測試或測試讀的檔(${someFiles(hits)})` })
      else reuse.push(part)
    }
  }
  return { rerun, reuse }
}

let trackedCache = null
const spawnedCache = new Map()
function defaultSpawnedOf(path) {
  if (isGateMember(path)) return new Set() // 跑的是共用跑法那條指令,閘自己寫到的腳本名不是這條指令跑的
  if (!spawnedCache.has(path)) {
    trackedCache ??= splitNulPaths(execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
    const readText = (p) => { try { return readFileSync(join(ROOT, p), 'utf8') } catch { return null } }
    spawnedCache.set(path, spawnedScripts(path, { readText, tracked: trackedCache }))
  }
  return spawnedCache.get(path)
}

/** 一支被挑中(或留夜間被碰到)的理由文字 */
export const hitText = (p) => {
  const closure = p.hits.filter((f) => !(p.spawnedHits ?? []).includes(f))
  const parts = []
  if (closure.length) parts.push(`改到它 import 閉包裡的 ${closure.slice(0, 3).join('、')}${closure.length > 3 ? ` 等 ${closure.length} 個` : ''}`)
  if (p.spawnedHits?.length) parts.push(`改到它寫名字跑的 ${p.spawnedHits.slice(0, 3).join('、')}${p.spawnedHits.length > 3 ? ` 等 ${p.spawnedHits.length} 個` : ''}`)
  return parts.join(';')
}

/** --shard=k/n → { k, n };寫錯回 null(呼叫端報錯,不默默跑全部) */
export function parseShard(value) {
  const m = /^(\d+)\/(\d+)$/.exec(value ?? '')
  if (!m) return null
  const k = Number(m[1]), n = Number(m[2])
  return n >= 1 && k < n ? { k, n } : null
}

/** 挑到的每一支分到第幾格 → { shardOf: Map(候選 → 格號), load: 每格大約幾秒 };每一支剛好在一格裡 */
export function nightlyHarnessShards(picked, n, seconds) {
  const load = Array.from({ length: n }, () => 0)
  return { shardOf: spreadBySeconds(picked, (c) => seconds[c.path] ?? UNRECORDED_SECONDS, load), load }
}

/** 推送前先跑的那一份(純函式):秒數檔記著不超過 max 秒的才收;沒有紀錄的不收(不知道要多久)。max = null → 全收 */
export const withinSeconds = (picked, max, seconds) => (max === null ? picked : picked.filter((c) => seconds[c.path] <= max))

/** CI 記錄裡這支自己印的「OK   [3/20] 路徑(12.3s,exit 0)」→ 秒數檔的內容;沒過的、逾時的不算數 */
export function recordSeconds(logs, seconds, candidates) {
  const seen = {}
  for (const [, path, value] of logs.join('\n').matchAll(/\bOK +\[\d+\/\d+\] (\S+?)\(([\d.]+)s,exit 0\)/g)) seen[path] = Math.max(seen[path] ?? 0, Number(value))
  if (!Object.keys(seen).length) throw new Error('記錄裡沒有任何一行「OK [i/n] 路徑(幾秒,exit 0)」')
  const all = { ...seconds, ...seen }, known = new Set(candidates.map((c) => c.path))
  return Object.fromEntries(Object.keys(all).filter((path) => known.has(path)).sort().map((path) => [path, Math.max(1, Math.ceil(all[path]))]))
}

/** 改到的檔:--files / --base 覆寫;否則 PR = 合併基底..HEAD,HEAD 就在 origin/main 上 = HEAD^..HEAD */
export function changedFilesForRun({ files = null, base = null, git }) {
  if (files) return { files: changedFiles({ files }), range: '--files' }
  if (base) return { files: changedFiles({ base }), range: `${base}...HEAD` }
  const head = git('rev-parse', 'HEAD').trim()
  const mergeBase = git('merge-base', 'HEAD', 'origin/main').trim()
  if (mergeBase === head) return { files: changedFiles({ base: 'HEAD^' }), range: 'HEAD^...HEAD(HEAD 就在 origin/main 上)' }
  return { files: changedFiles({ base: mergeBase }), range: `${mergeBase.slice(0, 9)}(與 origin/main 的合併基底)...HEAD` }
}

/**
 * 子行程環境 = 夜間執行器同一份(infra/governance/lib/harness-runner.mjs prepareIsolatedHarnessEnvironment:拿掉憑證、隔離 HOME / TMP,
 * 再把外層驗過、lock 對得上的 Playwright 瀏覽器快取以 PLAYWRIGHT_BROWSERS_PATH 帶進去)。以前這裡只叫 sanitizeHarnessEnvironment,
 * 少了帶快取那一步:PR job 的 Chromium 裝在 ~/.cache/ms-playwright,隔離 HOME 後子行程看不到(夜間 setup:playwright 裝在 repo 內
 * node_modules/playwright-core/.local-browsers,不受 HOME 影響,所以夜間沒露出來);0.1.0-beta.162 PR #190 eefd50dc
 * harness-runner.test.mjs:616 紅。job 宣告必需瀏覽器(GOVERNANCE_BROWSER_REQUIRED=1)卻解析不到 → 丟錯(量具失效):子行程照夜間
 * 拿掉了這個旗標,找不到瀏覽器的成員會印 SKIPPED-ENV 當通過(M37)。prepare 只給測試注入。
 */
export async function prepareNightlyHarnessEnvironment({ environment = process.env, repoRoot = ROOT, prepare = null } = {}) {
  const prepareIsolated = prepare ?? (await import('../../../infra/governance/lib/harness-runner.mjs')).prepareIsolatedHarnessEnvironment
  const isolation = prepareIsolated(environment, { repoRoot })
  if (environment.GOVERNANCE_BROWSER_REQUIRED === '1' && !isolation.playwrightRuntime) {
    throw new Error('這個 job 宣告必需瀏覽器(GOVERNANCE_BROWSER_REQUIRED=1),卻解析不到 lock 對得上的 Playwright 瀏覽器快取(Chromium 與 headless shell 同一 revision、INSTALLATION_COMPLETE)—— 子行程會找不到瀏覽器')
  }
  return isolation
}

/**
 * 跑一支。跑與收尾用夜間那支也用的 runChild(lib/member-process.mjs):自成行程群組、結束或逾時後整組收掉,逾時還會先量出另開群組的子孫(Playwright 的
 * Chromium)一起收 —— 頁面卡在停不下來的迴圈時,Chromium 收不到「爸爸不在了」,會留著吃滿一顆核心、越吃越多記憶體,後面的測試跟著逾時(2026-12-26)。隔離 HOME 用 removeHome(= common.mjs
 * removeTreeRepairingOwnerPermissions,被砍的行程留下的唯讀目錄先補擁有者權限再刪)。清不掉 → 這支記 FAIL 並寫明,不讓整支 runner 崩潰
 *(0.1.0-beta.162 ciharness 本機實跑:test-consumer-governance 逾時被砍,closed hook 工具目錄留在隔離 HOME,舊寫法 rmSync 丟 ENOTEMPTY,
 * runner 當場崩潰、其後 27 支沒跑)。
 */
export async function runNightlyHarnessMember(candidate, { harnessEnv, removeHome, root = ROOT }) {
  const home = mkdtempSync(join(tmpdir(), 'nightly-harness-home-'))
  const env = harnessEnv(home)
  if (candidate.suiteMember) env.GOVERNANCE_HARNESS_SUITE_ACTIVE = '1'
  // 夜間 non-meta 那一格沒設、core lane 明文拿掉(run-gate-meta-tests.mjs:storybook 不是 lane-build 就 delete);PR job 層為了 ci-workflow-scope 宣告了,這裡照夜間拿掉
  delete env.GOVERNANCE_BROWSER_REQUIRED
  const argv = candidate.path.endsWith('.test.mjs') ? ['--test', candidate.path] : gateMetaMemberArgs(candidate.path)
  const r = await runChild(process.execPath, argv, { cwd: root, env, timeoutMs: candidate.timeoutMs })
  let cleanupError = null
  try {
    if (!removeHome(home).removed) cleanupError = `隔離 HOME 清不掉:${home}`
  } catch (error) {
    cleanupError = `隔離 HOME 清不掉:${home}:${error.message}`
  }
  const seconds = Number((r.durationMs / 1000).toFixed(1))
  const unreported = r.exitCode === 0 && !gateMetaMemberReported(candidate.path, r.tail) ? '結束碼 0,但沒印出對照組的結果 —— 共用跑法沒有真的跑,不算通過' : null
  const status = r.exitCode === 0 && !r.timedOut && !r.launchError && !cleanupError && !unreported ? 'OK' : 'FAIL'
  const output = `${r.tail}${[r.launchError?.message, cleanupError, unreported].filter(Boolean).map((line) => `\n${line}`).join('')}`
  return { status, seconds, timedOut: r.timedOut, exit: r.exitCode ?? `signal:${r.signal}`, output, cleanupError, escaped: r.escaped ?? null }
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const known = /^--(?:base|files|shard|record)=.+$|^--max-seconds=[1-9]\d*$|^--(?:list|all)$/
  const bad = args.find((a) => !known.test(a))
  if (bad) { console.error(`✗ run-nightly-harness-for-changes:不認得的參數「${bad}」(只收 --base=<ref> / --files=<a,b> / --shard=k/n / --max-seconds=<秒> / --record=<記錄檔> / --list / --all)`); process.exit(2) }
  const value = (name) => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
  const shard = value('--shard') === null ? { k: 0, n: 1 } : parseShard(value('--shard'))
  if (!shard) { console.error(`✗ run-nightly-harness-for-changes:--shard=${value('--shard')} 寫錯(要 k/n,0 ≤ k < n)`); process.exit(2) }
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  let candidates
  let remainder
  let range
  let seconds
  try {
    const require = createRequire(join(ROOT, 'package.json'))
    const doc = require('yaml').parse(readFileSync(join(ROOT, CI_WORKFLOW), 'utf8'))
    const scripts = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {}
    const inventory = JSON.parse(readFileSync(join(ROOT, INVENTORY), 'utf8'))
    const nightlyOnlyPairs = JSON.parse(readFileSync(join(ROOT, COVERAGE_BASELINE), 'utf8')).redSurface?.nightlyOnlyPairs
    if (!Array.isArray(nightlyOnlyPairs)) throw new Error(`${COVERAGE_BASELINE} 讀不到 redSurface.nightlyOnlyPairs`)
    const ciCommandText = expandedCiCommandText(doc, scripts)
    candidates = nightlyHarnessCandidates({ inventory, nightlyOnlyPairs, ciCommandText })
    remainder = nightlyOnlyRemainder({ inventory, nightlyOnlyPairs, ciCommandText })
    if (!candidates.length) throw new Error('候選 0 支 —— inventory 或 ci.yml 讀法壞了(夜間 harness 不可能每支都已在 PR)')
    const file = JSON.parse(readFileSync(join(ROOT, SECONDS), 'utf8'))
    seconds = file.seconds
    if (value('--record')) {
      seconds = recordSeconds(value('--record').split(',').map((log) => readFileSync(resolve(log), 'utf8')), seconds, candidates)
      writeFileSync(join(ROOT, SECONDS), `${JSON.stringify({ ...file, seconds }, null, 2)}\n`)
      console.log(`秒數檔 ${SECONDS}:候選 ${candidates.length} 支裡有紀錄的 ${Object.keys(seconds).length} 支`)
      process.exit(0)
    }
    range = args.includes('--all') ? null : changedFilesForRun({ files: value('--files'), base: value('--base'), git })
  } catch (error) {
    console.error(`✗ run-nightly-harness-for-changes 量具失效:${error.message.split('\n')[0]}(沒挑到不是沒事)`)
    process.exit(2)
  }
  const hit = range ? selectNightlyHarness(range.files, candidates) : candidates.map((c) => ({ ...c, hits: ['--all'] }))
  const max = value('--max-seconds') === null ? null : Number(value('--max-seconds'))
  const all = withinSeconds(hit, max, seconds)
  const { shardOf, load } = nightlyHarnessShards(all, shard.n, seconds)
  const picked = all.filter((c) => shardOf.get(c) === shard.k)
  console.log(`夜間才跑的 harness 測試候選 ${candidates.length} 支;${range ? `改到的檔 ${range.files.length} 個(${range.range})` : '--all'} → 挑到 ${hit.length} 支${max === null ? '' : `,記錄上 ${max} 秒內的 ${all.length} 支先跑、其餘 ${hit.length - all.length} 支交 CI`}${shard.n > 1 ? `,第 ${shard.k}/${shard.n} 格跑其中 ${picked.length} 支` : ''},大約 ${Math.round(load[shard.k])} 秒`)
  for (const p of picked) console.log(`  ▸ ${p.path}〔${p.part}〕${range ? hitText(p) : ''}`)
  // 留夜間的被這次改動碰到(BL-743):PR 不跑它,紅了只在夜間看得到 —— 在 PR 上點名(::warning,不改結束碼);分格時只在第 0 格印,不重複
  const untouched = range ? selectNightlyHarness(range.files, remainder) : []
  if (untouched.length && shard.k === 0) {
    console.log(`留夜間、PR 不跑的 ${remainder.length} 支裡,這次改動碰到 ${untouched.length} 支(結果要等夜間 Governance harnesses;本機可先跑):`)
    for (const p of untouched) {
      const reason = remainder.find((r) => r.path === p.path)?.reason ?? ''
      const command = `node ${gateMetaMemberArgs(p.path).join(' ')}`
      console.log(`  ◦ ${p.path}:${hitText(p)} —— 留夜間:${reason}(本機:${command})`)
      if (process.env.GITHUB_ACTIONS === 'true') {
        const body = `${hitText(p)}。它只在夜間 Governance harnesses 跑(${reason}),這次 PR 看不到它的結果;本機先跑:${command}`.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
        console.log(`::warning file=${p.path},title=夜間才跑的測試被這次改動碰到(BL-743)::${body}`)
      }
    }
  }
  if (args.includes('--list') && range) {
    const parts = nightlyParts()
    const { rerun, reuse } = nightlyPartsToRerun({ files: range.files, inventory: JSON.parse(readFileSync(join(ROOT, INVENTORY), 'utf8')), parts })
    console.log(`夜間整套 ${parts.length} 段:要重跑 ${rerun.length} 段、沒受影響 ${reuse.length} 段`)
    for (const why of new Set(rerun.map((r) => r.why))) console.log(`  要重跑 ${rerun.filter((r) => r.why === why).map((r) => r.part).join('、')}:${why}`)
    if (reuse.length) console.log(`  可以引用上一輪(那一段要真的綠):${reuse.join('、')}`)
  }
  if (args.includes('--list') || !picked.length) process.exit(0)
  let isolation
  try {
    isolation = await prepareNightlyHarnessEnvironment()
  } catch (error) {
    console.error(`✗ run-nightly-harness-for-changes 量具失效:${error.message.split('\n')[0]}(沒跑不是沒事)`)
    process.exit(2)
  }
  const runtime = isolation.playwrightRuntime
  console.log(runtime
    ? `Playwright 瀏覽器快取(照夜間帶進隔離 HOME):${runtime.canonicalRoot}(Chromium ${runtime.browserVersion},revision ${runtime.chromiumRevision})`
    : 'Playwright:解析不到 lock 對得上的瀏覽器快取,子行程不帶(沒宣告 GOVERNANCE_BROWSER_REQUIRED 才會走到這裡)')
  const harnessEnv = (home) => isolation.childEnvironment(home)
  const { removeTreeRepairingOwnerPermissions: removeHome } = await import('../../../infra/governance/lib/common.mjs')
  const started = Date.now()
  const failed = []
  for (const [index, candidate] of picked.entries()) {
    const r = await runNightlyHarnessMember(candidate, { harnessEnv, removeHome })
    console.log(`${r.status === 'OK' ? 'OK  ' : 'FAIL'} [${index + 1}/${picked.length}] ${candidate.path}(${r.seconds}s${r.timedOut ? `,超過單支上限 ${candidate.timeoutMs / 1000}s 被終止${describeEscaped(r.escaped)}` : `,exit ${r.exit}`})`)
    if (r.status !== 'OK') {
      failed.push(candidate.path)
      const shown = summarizeOutput(r.output.trimEnd(), { tailLines: TAIL_LINES }).lines // 每一條失敗行 + 最後幾行:錯誤在前、後面一長串提醒時也看得到
      for (const line of shown) console.log(`       │ ${line}`)
      if (process.env.GITHUB_ACTIONS === 'true') {
        const text = shown.join('\n')
        const body = (text.length > 3500 ? `${text.slice(0, 1700)}\n⋯\n${text.slice(-1700)}` : text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
        console.log(`::error file=${candidate.path},title=夜間 harness 測試在 PR 紅(BL-291)::${body}`)
      }
    }
  }
  console.log(`DONE fails=${failed.length} ok=${picked.length - failed.length}(共 ${picked.length} 支,${((Date.now() - started) / 1000).toFixed(1)}s)`)
  for (const f of failed) console.log(`  FAIL ${f}(本機重跑:node scripts/gates/static/run-nightly-harness-for-changes.mjs --files=${f})`)
  process.exitCode = failed.length ? 1 : 0
}
