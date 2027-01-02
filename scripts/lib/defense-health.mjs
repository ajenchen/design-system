// 防線健康(BL-279 第 5 點):`npm run release:status` / release:auto 每輪印的那一段 —— 防線有沒有在該出手的時候出手、
// 出手了有沒有成功、紅的是真紅還是假紅、哪些從來沒抓到過東西、哪些 AI 技能到期了、哪些人為觸發的列該由人看了。
// 規則(觸發層級 T1–T6、「連續 2 次排程沒綠」)唯一住處 = packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md
// 「觸發層級」一節;本檔只把它算出來。讀不到一律標「量不到」,不當成 0、不當成綠(M37 第八種形狀:沒觀察到 ≠ 沒發生)。
//
// 本檔分兩層:純函式(判定,test-defense-health.mjs 用判定表測)與 readDefenseHealth(讀 GitHub / git / 本機,注入式)。
// 只讀:每一個 GitHub 請求都是 GET。誰印:scripts/tools/release-orchestrator.mjs printReport;誰擋:release:auto 合併前 ——
// 每一種發現(排程升級、從沒成功過、量不到、假紅、零捕獲退場候選、檢查總量變多、技能到期、該由人看、凍結名單變長、合回點超預算 / 必修數連續上升 /
// CI 第一次讀回連續沒綠、每個合回點有沒有紀錄、CI 時間餘裕)都要有一項未結待辦的 evidence 有一條整條等於它的鍵,否則不合併
// (BL-313 閉合;點名 = openItemsNaming;判定 = defenseFindings + defenseMergeStop,
// 停點登記在 infra/governance/release-workflow.json 合併那一步的 stops)。規則正本仍是 rule-placement.md「觸發層級」。
// 例外(BL-719):每版目標覆蓋核對那一段(目標缺口表讀不到、這一版沒核對、合回點紀錄對不到核對那一包、基準不是最終 head、逐句判定沒達標、缺口接手項沒做完)
// 出的每一項發現點名不能放行(untrackable)—— work-process.md「合回點」寫的是「… → `release:auto` 合併前停,點名不放行」,
// 而未結待辦是 AI 寫得出來的,點名就放行等於 AI 自己替「目標沒達標」背書;只有重做核對、把接手項做完、或寫上 user 原話同意延後才解。
// 例外(BL-862):AI 推的、看得到、還沒給使用者看過的畫面決定(derivedShownList)不是 0 → 同樣點名不能放行,鍵 defense-health/derived-shown/<版號>。
//   規格新寫的「AI 推導」「AI 判斷」對不到登記(unregisteredDerivations)也一樣,鍵 defense-health/derived-lines/<版號>。
//
// 合回點紀錄的 M37 三問(classifyMergePoints / mergePointCovers;2026-12-07 再驗 B):
// (1) 要保證的性質(work-process.md「合回點」逐字):「每個合回點記一次實測」。一個合回點 = 協調者「合回 → 推送 → 讀回 CI」一次:
//     一次可以合回好幾包;CI 紅修正後再推仍是同一個合回點(輪數記在 ci.rounds)。merge commit 不是合回點。
// (2) 實際拿來判的值:ledger 一筆 = 一個合回點,帶 head(推到 PR、CI 讀回的那個 commit)與 covers(上一筆之後到 head 為止,這條分支上
//     合回別的分支的 merge commit;寫入者 scripts/tools/agent-token-readback.mjs --record 從 git 算,不由人填)。讀者驗:這條分支
//     (origin/main..HEAD、trackFrom 之後、第二個 parent 不在 origin/main 上)每一個合回 merge commit 恰好落在一筆的 covers 裡、
//     每一筆至少涵蓋一個、同一個 merge commit 不記兩次;分支上有合回時這一版至少一筆。趨勢一筆算一點 = 一個合回點。
// (3) 兩者何時分開:(a) 兩個合回點只記成一筆(推兩次、讀兩次 CI、只記最後一次)—— git 看不出推過幾次,讀者抓不到;
//     (b) 非 merge 合回且沒寫 Merge-Package 尾行 —— 分支上沒有東西可對,讀者看不到那個合回點;
//     (c) head 記了但沒推、CI 沒讀它 —— 讀者不讀 GitHub,ci.runId 只驗是數字。三種都要協調者照 work-process 記才成立。
//     缺紀錄的發現鍵帶讀數(最新一個沒被涵蓋的 merge commit / 這一版版號 / 讀不到時帶 HEAD):點名一次之後再缺,讀數就變、再停一次。
//
// 每版目標覆蓋核對綁最終 head、目標達標才放行的 M37 三問(BL-719 (1)(2);readGoalReviewBase / goalReviewVerdicts / goalGapHandover):
// (1) 要保證的性質(BL-719 source[0] 逐字):「請務必確保任務完成後，我原話的所有目標都會達標」。拆成兩件:
//     (a) 這一版最後那次覆蓋核對看過這一版每一包的成果 —— 核對的基準 commit 包含這一版每一個包的合回 merge commit(協調者記帳與核對自己那一輪除外);
//     (b) goals 裡每一句現行目標(合理 / 部分合理、沒被取代)在那次核對判「滿足」,判部分 / 違反的指到這一版已 done、或 user 原話同意延後而且登記在缺口表的項;
//         目標缺口表每一列的接手項這一版 done,或帶 user 原話同意延後。
// (2) 實際拿來判的值:(a) review.base(40 碼,核對者寫)→ git:是 commit、是 HEAD 的祖先、`rev-list --merges <base>..HEAD` 裡第二個 parent
//     不在 origin/main 上的 merge commit 全部是「核對自己那一輪」(被合進來那一側 `M^1...M^2` 只改了 goal-coverage.json);協調者記帳是一般 commit,
//     不在 --merges 裡,所以不用另列。(b) review.verdicts 每一列的 verdict 字樣 + 指到的項在 HEAD 的待辦正本 status / doneRef(done 且 doneRef 等於這一版版號;沒做完的走下面缺口接手項同一支延後判法);
//     gaps[].backlog 每一項在 HEAD 的 status / doneRef,沒做完的照 scripts/lib/schedule-deferral.mjs deferrals 判延後:把它當成原本排這一版,
//     問它現在排的版本有沒有合格延後理由(判法整支重用,不另寫);三種合格理由裡只收「user 原話」那一種(GOAL_GAP_DEFERRAL —— 依賴 / human-only
//     是排程理由,不是 user 同意這一版目標不達標;BL-719 suggestion (2)「寫明 user 原話同意延後的出處」)。
// (3) 兩者何時分開:(a) review.base 是核對者自己寫的 —— 寫成最終 head 卻沒在那裡重拆,機器看不出(合回點紀錄 goal-review 那一包只證明這一版跑過核對,不證明是哪一次、看的是哪個 head);
//     (b) 成果不經 merge commit 進來(cherry-pick、協調者把別包的改動做成一般 commit)—— base 之後的一般 commit 一律當成記帳,看不到(0.1.0-beta.168 的核對
//     本身就是 cherry-pick 進來的 960804887);整合鏈重建過(同內容、不同 commit)會反過來:核對其實看過、ancestry 說沒看過 → 紅,解法照樣是在最終 head 重做;
//     (c) 基準之後只改 goal-coverage.json 的合回(例:別包改缺口列)會被當成核對自己那一輪;(d)「滿足」是核對者的判斷,機器只看字樣,不驗它真的滿足;
//     (e) done 是正本的 status / doneRef 字樣,不驗那項真的做完(那是規格核對與 CI 的事);(f) 延後用的原話只驗「逐字出現在正本 source / 記憶檔標明
//     user 原話的引號 / DEFER_TRANSCRIPT_FILES」(同 schedule-deferral.mjs),不驗那句話當初是在同意這一項延後。
// 鍵(都點名不能放行,見上方「例外(BL-719)」):defense-health/goal-review/stale-<版號>(基準沒寫 / 不是 commit / 不在 HEAD 歷史上 / 之後還有合回)、
// goal-review/verdicts-<版號>(沒有逐句判定 = 舊格式,或格式不對)、goal-review/unmet-<版號>/<G#>(那一句沒判、或判部分 / 違反而指到的項不是這一版 done、也沒有 user 原話延後)、
// goal-review/gap-<版號>/<G-##>(那一列有接手項沒做完也沒有 user 原話延後)、unmeasured/goal-review-base|goal-review-verdicts|goal-review-gaps/<版號>(量不到)。
// 舊紀錄(review 沒有 base / verdicts 兩欄,infra/governance/schemas/goal-coverage.schema.json 收,但兩欄要嘛都寫、要嘛都不寫)照上面判 stale 與 verdicts,不冒充新格式。
//
// 規則出處(段落改一字 → 紅,lib/implements-trace.mjs)。值綁句子:有 @value-source 的常數(下方 DEFENSE_ESCALATE_NON_GREEN_STREAK /
// SCAN_SIMILAR_BUGS_FIX_COMMITS)不再寫 value:,一個常數一種標記;SHOULD_FIRE_MIN 是別名、@value-source 掃不到,留 value:
// @takes-over packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md#整理 goals
// @implements governance/backlog/README.md#怎麼加一項 「發布當天收到的:`source` 的 `ref` 寫得出時刻(例 `2026-12-30T07:10Z`)就跟發布時刻比,分到前後兩版(`itemReceivedAt`);只有日期的算當天發布的那一版。」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md#整理 goals 「觸發:`release:status`「防線健康」列出 `defense-health/skill-due/knowledge-prune/goals-<句數>`(`governance/backlog/goal-coverage.json` 現行目標句超過 `goalLimit`)。目標句是 user 的長期目標原話,**不刪**;整理只有三種動作(前兩種由 `scripts/generators/backlog.mjs` goalRowProblems 把關):」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md#整理 goals 「整理完仍超過上限才調高 `goalLimit`;調高與拿掉任何一列都會被防線健康點名(`goal-limit-raised` / `goal-removed`),要有未結項寫理由。」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#When to run 「**這一版有 user 拍板而改過的規格、規則、範例或檢查** → 推最後一輪前跑 D1、D4,只看那些改動」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#When to run 「沒有這一行,或之後又有帶原話的項做完,防線健康就列 `defense-health/skill-due/knowledge-prune/release-<版號>`,合併前停」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/phase5-report-template.md#prune commit 訊息 「防線健康拿那個 commit 當時的待辦正本比:它還看不到的項,之後做完照樣點名」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**連續 2 次排程沒綠**」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「連續 3 次排程沒綠起,點名還要對得上最近一次紅在哪」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**只列、不停的只有兩個**:`a11y-and-size.yml` 的 `Platform-dependent browser checks` 與 `Windows browser checks`」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「該出手 ≥ 2、成功 0 又沒有未結待辦點名 → 與 T3 同一個合併前停點」 value:SHOULD_FIRE_MIN
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M10 「batch-end(session ≥2 fix commits)跑一次 `/scan-similar-bugs`」
// 檢查的帳(BL-338;規劃 2.C;BL-341 步驟 C2):
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「判回覆文字的檢查只改說法的比例過半(樣本至少 10 次;這一版不滿 10 次就往前逐版加總到滿 10 次再判,讀數照實印在防線健康)」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「只改說法的比例超過 10%(同一個樣本下限)」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「有出手、連續 2 版零真擋」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「佔比超過 `ledger.json` `caps` 的上限」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「下列各算一項發現,沒有未結待辦點名 → 與 T3 同一個合併前停點」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「這一版「不是 user 點名的治理」佔比超過 `ledger.json` `caps` 的上限」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「舊版的帳不再點名它」
// BL-706:同一份對話紀錄記了好幾筆的讀數只算一次(countLedgerReadings);判不出是哪一份紀錄的帶值讀數記量不到,不當成 0
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#檢查的帳 「由 `scripts/tools/agent-token-readback.mjs --record` 與 `scripts/lib/defense-health.mjs` 算,不由人填;讀不到 = 量不到,不當成 0」
// @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「交件夾 `tmp/merge<版>/<包>/` 放草稿、`<包>-handin.md`、核對報告 `<包>-review.md`」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「核對在最後一包合回後做;沒有這一版的紀錄、基準漏看任一包、有一句目標沒達標、或缺口接手項這一版沒 done 也沒有 user 原話同意延後 → `release:auto` 合併前停,點名不放行(判定與鍵:`scripts/lib/defense-health.mjs` 檔頭)」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「還沒給使用者看過的不是 0 → `release:auto` 合併前停,點名不放行」
// 說好的時間快到或過了的提醒(G-09;promiseReadings notice、formatPromiseNotice):
// @implements packages/design-system/ds-canonical/rules/work-process.md#說好的時間 「離說好的時間不到 20 分或已經過了、還沒做完」
// @implements packages/design-system/ds-canonical/rules/work-process.md#說好的時間 「`npm run release:status` 與合回點記帳時會提醒」

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

import { expectedCiJobNames } from './ci-full-suite.mjs'
import { hasParallelMarker } from './ci-parallel-lines.mjs'
import { registeredHookNames } from './hook-fire-observability.mjs'
import { candidateMutantSources, ciJobKeys, ciStepRoles, formatOverlapLines, jobFamily, measureOverlap, scheduledRunsToRead, STEP_SEPARATOR, zeroCatchSteps } from './defense-overlap.mjs'
import { failureClassFindings, formatFailureClassCoverageLines, readFailureClassCoverage as readFailureClassCoverageAt } from './failure-class-coverage.mjs'
import { formatConsumerLedgerLines, readConsumerLedger as readConsumerLedgerAt } from './consumer-exemptions.mjs'
import { FROZEN_LIST_DUE_KEY, judgeDue, locateList, splitListId, listAmount } from './frozen-list-due.mjs'
import { parseNameStatusZ, splitNulPaths } from './git-nul-paths.mjs'
import { createGitPathReader } from './git-path-at-rev.mjs'
import { isNarrowStep, PLACE_LABEL, PLACEMENT_BLIND, placementFindings } from './check-placement.mjs'
import { discoverRuleFiles, ruleUnits } from './implements-trace.mjs'
import { countTiming, TIMING_RECORD_DIR, TIMING_VERSION, timingConcerns, timingWatched } from './timing-table.mjs'
import { USER_ITEM_KINDS, corpusTextsFrom, deferrals, reasonOf, scheduledVersionLabel, versionNumber } from './schedule-deferral.mjs'
// release-orchestrator.mjs 從這裡一併匯入(不在它檔頭另加一行:那支檔被其他檔以行號引用,加行會讓引用移位)
export { readFailureClassCoverage } from './failure-class-coverage.mjs'
export { parseCandidateRecord } from './consumer-exemptions.mjs'

/** 排程連續幾次沒綠就升級成必處理。@value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md:151 「**連續 2 次排程沒綠**(一次可能是偶發,兩次就不是)」 */
export const DEFENSE_ESCALATE_NON_GREEN_STREAK = 2
/** 一週以上才跑一次的排程,幾次沒綠就升級。@value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md 「一週以上才跑一次的排程,1 次沒綠就算」 */
export const DEFENSE_ESCALATE_WEEKLY_STREAK = 1
/** 排程連續幾次沒綠起,只點名那支 workflow 不夠,要點名「最近一次」紅在哪(scheduleCauses)。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md 「連續 3 次排程沒綠起,點名還要對得上最近一次紅在哪」
export const DEFENSE_CAUSE_NON_GREEN_STREAK = 3
/**
 * 紅了只列出、不擋合併的排程 job(workflow 檔 → GitHub 顯示的 job 名,去掉矩陣格名):每天在 GitHub 的 Mac 與 Windows 上跑的那兩個。
 * 它們的紅也不算進同一支其他 job 的連續次數;其他 job 照舊會停。名字跟 workflow 對不上 → ci-workflow-scope.test.mjs 紅。
 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md 「**只列、不停的只有兩個**:`a11y-and-size.yml` 的 `Platform-dependent browser checks` 與 `Windows browser checks`」
export const SCHEDULE_NOTICE_ONLY_JOBS = Object.freeze({ 'a11y-and-size.yml': Object.freeze(['Platform-dependent browser checks', 'Windows browser checks']) })
const noticeOnly = (file, job) => Object.hasOwn(SCHEDULE_NOTICE_ONLY_JOBS, file) && SCHEDULE_NOTICE_ONLY_JOBS[file].includes(jobFamily(job?.name))
/** 說好的時間剩不到幾分鐘、還沒做完,就提醒先告訴使用者(promiseReadings notice)。@value-source: packages/design-system/ds-canonical/rules/work-process.md 「離說好的時間不到 20 分」 */
export const PROMISE_NOTICE_MINUTES = 20
/** 分支上幾個修正 commit 沒做相似 bug 掃描就列出 /scan-similar-bugs。@value-source: packages/design-system/ds-canonical/rules/meta-patterns.md:33 「batch-end(session ≥2 fix commits)跑一次 `/scan-similar-bugs`」 */
export const SCAN_SIMILAR_BUGS_FIX_COMMITS = 2
/** 深度稽核多久沒跑就列出(AGENTS.md 稽核表 Tier 3「超過 90 天沒跑」與技能那一句同一個數;改值時兩處與這裡一起改)。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md:27 「最後一次證據驗齊超過 90 天」
export const DEEP_AUDIT_DUE_DAYS = 90
/** /governance-health 多久沒跑就列出(技能「When to run」第一條的月度 check 寫成 > 30 天;改值改技能那一句,這裡跟著)。 */
// @value-source: packages/design-system/ds-canonical/skills/governance-health/SKILL.md:15 「本機上次執行紀錄 > 30 天(或從沒記過)就列 `🔔 /governance-health:到期`」
export const GOVERNANCE_HEALTH_DUE_DAYS = 30
/** 技能執行紀錄的住處(Git 擁有的 runtime evidence 根底下;不跟 clone 走,每個 clone / worktree 的 git 目錄各自一份 —— 新 clone 沒有紀錄 = 到期)。 */
export const SKILL_RUN_RELATIVE_DIR = 'skill-runs'
/** workflow_run 類防線「該出手 ≥ 這個次數、成功 0 次」就紅(BL-280:儀器失效重跑近 100 次 0 成功,沒人看見)。與排程升級同一個 2。 */
export const SHOULD_FIRE_MIN = DEFENSE_ESCALATE_NON_GREEN_STREAK
/** 判回覆文字的結束前檢查:樣本至少幾次才判「只改說法過半」(未滿 = 樣本不足,只印不判)。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md:179 「只改說法的比例過半(樣本至少 10 次;」(那一節:檢查的帳)
export const STOP_REWORD_SAMPLE_MIN = 10
/** 判回覆文字的結束前檢查:只改說法超過這個百分比就印「建議改判或降成提醒」(只印,不進合併前停點;過半照舊點名、停)。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md 「只改說法的比例超過 10%(同一個樣本下限)」
export const STOP_REWORD_NOTICE_PERCENT = 10
/** 有出手、連續幾版零真擋就點名(結束前檢查每一支;規格核對整體)。 */
// @value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md:179 「有出手、連續 2 版零真擋」(那一節:檢查的帳)
export const ZERO_TRUE_BLOCK_VERSIONS = 2
/** 排程 workflow 看最近幾次排程 run(檢查重疊的排程那一份)。 */
export const CI_HISTORY_WINDOW = 50
/**
 * 零捕獲、假紅與檢查重疊看的 PR CI 窗 = 最近幾個 PR(head_branch)的全部 run(BL-482 (4):原本 50 次 run = 1 個 PR 43 小時)。
 * 退不退場交給 /knowledge-prune 判;有候選而沒有未結待辦點名它的鍵 → 合併前停(defenseFindings,BL-313)。
 */
// @value-source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md:25 「最近 3 個 PR 的 CI 裡一次都沒擋過」
export const ZERO_CATCH_WINDOW_PRS = 3
/** 零捕獲:一步在窗內失敗或被取代的 run 裡至少跑完幾次才判得了;不到 = 量不到、不列候選(沒觀察到 ≠ 沒發生,M37 第八種形狀)。 */
// @value-source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md:25 「至少跑完 3 次」
export const ZERO_CATCH_MIN_OPPORTUNITIES = 3
/** PR CI 清單最多讀幾頁(每頁 100 次 run;讀滿還湊不到 ZERO_CATCH_WINDOW_PRS 個 PR 就用讀到的那幾個,窗照實印)。 */
export const CI_HISTORY_PAGES = 3

/**
 * 每個 head_sha 那一版的 workflow(BL-482 (1)):先本機 git show,沒有再 contents API(一次一批);讀不懂 / 讀不到 → 那個 sha 記 null。
 * git(args) → { ok, stdout };githubBatch 同 readDefenseHealth。
 */
export function readCiDocsAtSha({ shas, git, githubBatch, repository, file }) {
  const load = (text) => { try { const doc = createRequire(join(REPO_ROOT, 'package.json'))('js-yaml').load(String(text ?? '')); return doc?.jobs ? doc : null } catch { return null } }
  const docs = new Map()
  const missing = []
  for (const sha of shas) {
    const shown = /^[0-9a-f]{40}$/.test(sha) ? git(['show', `${sha}:.github/workflows/${file}`]) : null
    const doc = shown?.ok ? load(shown.stdout) : null
    if (doc) docs.set(sha, doc)
    else missing.push(sha)
  }
  if (missing.length) {
    const responses = githubBatch(missing.map((sha) => `repos/${repository}/contents/.github/workflows/${encodeURIComponent(file)}?ref=${sha}`))
    missing.forEach((sha, index) => {
      const body = responses[index]?.ok ? parseJson(responses[index]) : null
      docs.set(sha, body?.encoding === 'base64' && typeof body.content === 'string' ? load(Buffer.from(body.content, 'base64').toString('utf8')) : null)
    })
  }
  return docs
}

/** PR CI 清單(新到舊)→ 最近 prs 個 PR(head_branch 第一次出現的順序)的全部 run。純函式。 */
export function windowByPrs(runs, prs) {
  const branches = []
  for (const run of runs || []) if (!branches.includes(run.head_branch) && branches.length < prs) branches.push(run.head_branch)
  return { runs: (runs || []).filter((run) => branches.includes(run.head_branch)), prs: branches.length }
}

const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
const UNMEASURED_MONITOR_KINDS = new Set(['query-failed', 'unproven-empty', 'meta-unreadable', 'due-unknown'])
const lower = (value) => String(value ?? '').toLowerCase()

/**
 * 未結待辦裡有點名 needle 的(整筆 JSON 文字包含它)。純函式。只剩舊的顯示用;合併前停不看它 —— 文字裡出現 ≠ 有人在處理
 *(敘述、否定句、前綴相撞都會被算成點名,2026-12-07 cost 規格核對必修 2)。停不停看 openItemsNaming。
 */
export function openItemsMentioning(backlogItems, needle) {
  if (!Array.isArray(backlogItems) || !needle) return []
  return backlogItems.filter((item) => OPEN_STATUSES.has(item?.status) && JSON.stringify(item).includes(needle)).map((item) => item.id)
}

/**
 * 點名(BL-313 閉合):未結待辦(open / in-progress / blocked)的 evidence 裡有一條**整條**(去頭尾空白)等於鍵。純函式。
 * 不認子字串、不認前綴、不認 title / 敘述裡提到:寫鍵的那一條就是「我在處理這一項」的宣告,別的句子提到它不算。
 * 價值閘只記(valueGate recordOnly)的項不算(BL-421 (7)):只記 = 判了不修,拿它點名等於把到期發現永久停放
 *(錨:0.1.0-beta.161 BL-327 以只記項點名四個到期技能,合併照過、技能照樣沒跑)。
 */
export function openItemsNaming(backlogItems, key) {
  if (!Array.isArray(backlogItems) || !key) return []
  return backlogItems.filter((item) => OPEN_STATUSES.has(item?.status) && item.valueGate !== 'recordOnly' && Array.isArray(item.evidence) && item.evidence.some((entry) => typeof entry === 'string' && entry.trim() === key)).map((item) => item.id)
}

/**
 * 排程最近一次紅在哪(純函式;T3)。monitor = readScheduledMonitors 的一筆(failedJobs = 最近一次跑完的那次裡沒成功的 job)。
 * 回傳鍵尾清單 ['<job 名>/<第一個沒過的步驟>'];沒成功的 job 每個各一條,被取消的也列:job 跑到逾時,GitHub 給的結論就是 cancelled,
 * 分不出「逾時」與「連帶取消」時當成紅(分片都設 fail-fast: false,一片失敗不會連帶取消別片)。
 * M37 三問:(1) 要保證:有人知道並在處理最近這一次的紅。(2) 拿來判:job 名 + 步驟名。(3) 會分開:同一步裡換了另一支檢查紅,鍵一樣 ——
 * 看不出來(步驟以下要讀 log);所以大包的 job 依分片名分開列,不合成一族。讀不到 job 明細 → ['unreadable'](量不到不當成有人接手);
 * 沒有任何 job 跑起來 → ['no-job']。不用 run 編號當鍵:每晚都會變,同一個紅因每晚要重點名、合併前永遠追不上。
 */
export function scheduleCauses(monitor) {
  if (!Array.isArray(monitor?.failedJobs)) return ['unreadable']
  if (!monitor.failedJobs.length) return ['no-job']
  return [...new Set(monitor.failedJobs.map((job) => `${job?.name || '?'}/${job?.failedStep || '沒有步驟'}`))].sort()
}

/**
 * 把「只列、不停」的 job 從連續次數裡分出來(純函式)。monitor.redRuns = 最近連續沒綠的那幾次,新到舊,每一格是那一次沒成功的 job(讀不到 = null)。
 * 回傳 { gating: 其他 job 的那一份監看, notices: 這幾個 job 各自連續幾次沒綠(沒有的不列) }。
 * 讀不到 job、或一個 job 都沒跑起來的那一次,分不出是誰紅 → 照舊算其他 job 沒綠(沒觀察到 ≠ 只有它紅)。
 */
export function splitNoticeOnly(monitor) {
  if (!Object.hasOwn(SCHEDULE_NOTICE_ONLY_JOBS, monitor.file) || !monitor.redRuns?.length) return { gating: monitor, notices: [] }
  const until = (stop) => { const at = monitor.redRuns.findIndex(stop); return at < 0 ? monitor.redRuns.length : at }
  const others = until((jobs) => jobs?.length && jobs.every((job) => noticeOnly(monitor.file, job)))
  const [latest] = monitor.redRuns
  return {
    gating: {
      ...monitor, nonGreenStreak: others, nonGreenStreakIsLowerBound: others === monitor.redRuns.length && (monitor.nonGreenStreakIsLowerBound || monitor.nonGreenStreak > others),
      failedJobs: latest?.length ? latest.filter((job) => !noticeOnly(monitor.file, job)) : latest,
    },
    notices: SCHEDULE_NOTICE_ONLY_JOBS[monitor.file].map((name) => {
      const isOwn = (job) => jobFamily(job?.name) === name, streak = until((jobs) => !jobs?.some(isOwn))
      return { file: monitor.file, job: name, streak, lowerBound: streak === monitor.redRuns.length && monitor.nonGreenStreak > streak, causes: streak ? scheduleCauses({ failedJobs: latest.filter(isOwn) }) : [], url: monitor.url || null }
    }).filter((item) => item.streak),
  }
}

/**
 * 排程升級(T3):連續沒綠 ≥ 2 次(一週以上才跑一次的 ≥ 1 次)→ 必處理。這裡的 trackedBy(提到 workflow 檔名的未結待辦)只是舊的顯示欄位,
 * readDefenseHealth 最後會改成停點的判法:未結待辦的 evidence 有一條整條等於 `defense-health/schedule/<檔名>` 才算有人在處理
 *(openItemsNaming;只寫檔名、寫在 title 或敘述裡都不算),否則 release:auto 合併前停。
 * 連續 ≥ 3 次另外列最近一次的紅因(causes);每個紅因各要有未結待辦點名,見 scheduleCauses。
 * 只有「只列、不停」的 job 紅 → 不升級,放進 notices(同一個門檻),防線健康照印一行,並印出接手的待辦:evidence 有一條整條等於
 * `defense-health/schedule-cause/<檔名>/<紅因>` 的未結項。這一行不擋合併,所以只記錄的項也列(openItemsNaming 不收它);同一步裡換了另一格紅,鍵一樣,看不出來。
 * monitors = release-orchestrator readScheduledMonitors 的 monitors 值(每支 { file, name, verdict, kind, nonGreenStreak, nonGreenStreakIsLowerBound })。
 * backlogItems = null 代表讀不到待辦 —— 升級照列,這裡不說沒人處理;是否停由 defenseFindings / defenseMergeStop 判(讀不到 = 停,BL-313)。
 */
export function escalateScheduledMonitors({ monitors, backlogItems }) {
  const escalated = []
  const unmeasured = []
  const notices = []
  for (const raw of Object.values(monitors || {})) {
    if (!raw?.file) continue
    if (UNMEASURED_MONITOR_KINDS.has(raw.kind)) { unmeasured.push({ file: raw.file, reason: raw.detail || raw.kind }); continue }
    const threshold = raw.weekly ? DEFENSE_ESCALATE_WEEKLY_STREAK : DEFENSE_ESCALATE_NON_GREEN_STREAK
    const { gating: monitor, notices: own } = splitNoticeOnly(raw)
    notices.push(...own.filter((item) => item.streak >= threshold).map((item) => ({ ...item, takers: Array.isArray(backlogItems) ? item.causes.map((cause) => backlogItems.filter((row) => OPEN_STATUSES.has(row?.status) && row.evidence?.some?.((entry) => entry === `${FINDING_KEY_PREFIX}schedule-cause/${item.file}/${cause}`)).map((row) => `${row.id} ${row.title}`)) : null })))
    if (!(Number.isInteger(monitor.nonGreenStreak) && monitor.nonGreenStreak >= threshold)) continue
    const trackedBy = backlogItems ? openItemsMentioning(backlogItems, monitor.file) : null
    escalated.push({ file: monitor.file, name: monitor.name || monitor.file, streak: monitor.nonGreenStreak, lowerBound: Boolean(monitor.nonGreenStreakIsLowerBound), causes: monitor.nonGreenStreak >= DEFENSE_CAUSE_NON_GREEN_STREAK ? scheduleCauses(monitor) : [], trackedBy })
  }
  return { escalated, unmeasured, notices, blocking: escalated.filter((item) => Array.isArray(item.trackedBy) && !item.trackedBy.length).map((item) => item.file) }
}

/**
 * 該出手 vs 成功(workflow_run 類防線,BL-280 是第一個實例):每一次 run 都是「被觸發」,run 的結論 skipped = job 的 if 判定這次不該出手;
 * 其餘(success / failure / cancelled / timed_out …)= 該出手了。該出手 ≥ SHOULD_FIRE_MIN 而成功 0 次 = 這道防線從沒成功過。
 * runs = null 代表讀不到。回傳 verdict:never-succeeded / ok / idle(這段期間沒有該出手的)/ unmeasured。
 */
export function classifyShouldFire({ file, runs, min = SHOULD_FIRE_MIN }) {
  if (!Array.isArray(runs)) return { file, verdict: 'unmeasured', shouldFire: null, success: null }
  const completed = runs.filter((run) => lower(run?.status) === 'completed')
  // 0 筆 ≠ 沒發生(M37 第八種形狀):被跟的 workflow 每跑完一次它就該被觸發一次;0 筆可能是從沒被觸發(workflows: 名字寫錯),
  // 也可能是查詢沒拿到資料 —— 兩種都不能讀成「不需要出手」
  if (!completed.length) return { file, verdict: 'unmeasured', shouldFire: null, success: null, seen: 0, reason: '最近 0 次觸發 —— 證明不了它有被觸發,也證明不了查詢拿得到資料' }
  const shouldFire = completed.filter((run) => lower(run.conclusion) !== 'skipped')
  const success = shouldFire.filter((run) => lower(run.conclusion) === 'success').length
  const verdict = !shouldFire.length ? 'idle' : success === 0 && shouldFire.length >= min ? 'never-succeeded' : 'ok'
  return { file, verdict, shouldFire: shouldFire.length, success, seen: completed.length }
}

/**
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「鍵只寫是哪一種發現,會漂的讀數放明細(點名不因讀數變動而失效);凍結名單長度、檢查總量例外,讀數留在鍵裡:名單只准縮、總量變多要重判,再變一次就再停一次。」
 * 鍵的寫法:defense-health/<種類>/<對象>(與 cost 包 FINDING_KEY_PREFIX 同一格式)。鍵只表示「是哪一種發現」,
 * 會隨 CI 讀數漂的數字放 detail(BL-348,2026-12-08:ci-headroom/<job 數> 在 161 收尾 22 → 18 → 19 每變一次就要重點名;
 * zero-catch/<候選數> 同族)。凍結名單變長 list-growth/<名單>/<長度> 的長度刻意留在鍵裡:名單只准縮,已點名的長度再變長是新的違反,要重新點名;同一個長度第二次出現也是(listGrowthKey)。
 */
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url))

export const FROZEN_LIST_DUE_KEY_PREFIX = 'defense-health/frozen-list-due/'
/**
 * 凍結名單到期(G5;BL-279「凍結名單被當成終點」):failure-class-registry.json frozenListDue 裡 shrink-only 的每一份,過了到期日 → 一項發現,
 * 鍵 = defense-health/frozen-list-due/<檔>#<欄位>;沒有未結待辦的 evidence 有一條整條等於鍵 → 合併前停。
 * 這裡是各份名單的通用讀者(宣告與「讀者真的讀」的驗法 = lib/frozen-list-due.mjs + gate-reachability-invariant.mjs)。
 * registry 讀不到 = null → defenseFindings 記成量不到 defense-health/unmeasured/frozen-list-due。
 * 每一份的長度:readText(檔) 讀那個檔、lib/frozen-list-due.mjs locateList 數筆數 → lists[{ id, expires, length }](release:status 逐份印);
 * 量不到(length null)的列進 unmeasured → 一項量不到的發現(不當 0)。純函式(讀檔由呼叫端注入);today = YYYY-MM-DD。
 */
export function frozenListDueFindings({ registry, today, backlogItems, readText = () => null }) {
  if (!registry || typeof registry !== 'object') return null
  const declared = registry[FROZEN_LIST_DUE_KEY] ?? {}
  const ids = Object.keys(declared).filter((id) => declared[id]?.kind === 'shrink-only').sort()
  const { expired } = judgeDue({ ids, due: declared, today })
  const texts = new Map()
  const textOf = (file) => { if (!texts.has(file)) { let text = null; try { text = readText(file) } catch { text = null } texts.set(file, text ?? null) } return texts.get(file) }
  const lists = ids.map((id) => ({ id, expires: declared[id]?.expires ?? null, length: locateList(id, textOf(splitListId(id).file)).length }))
  return { total: ids.length, lists, unmeasured: lists.filter((item) => item.length === null).map((item) => item.id), expired: expired.map(({ id, expires }) => {
    const key = `${FROZEN_LIST_DUE_KEY_PREFIX}${id}`
    return { id, expires, key, reader: declared[id]?.reader?.path ?? null, trackedBy: backlogItems ? openItemsNaming(backlogItems, key) : null }
  }) }
}

/** 合併前停點在 release-workflow.json 合併那一步登記的名字(stops)。 */
export const DEFENSE_MERGE_STOP = 'defense-escalation-untracked'

/** 發現的鍵的前綴:未結待辦寫進這個鍵(整段逐字)= 有人在處理那一項發現。鍵逐字比對,不認近似字(避免「整筆文字碰巧提到檔名就算處理中」)。 */
export const FINDING_KEY_PREFIX = 'defense-health/'
/** 合回點紀錄(寫入者 = scripts/tools/agent-token-readback.mjs --record,協調者合回步驟補必修數與 CI 第一次讀回)。 */
export const MERGE_POINT_LEDGER = 'governance/merge-points/ledger.json'
/** 目標缺口表(BL-341 規劃 2.0;規則與驗法 = governance/backlog/README.md「四個檔」、scripts/generators/backlog.mjs goalCoverageProblems)。 */
export const GOAL_COVERAGE_FILE = 'governance/backlog/goal-coverage.json'
/**
 * 凍結名單(只准縮),整檔每個欄位都比的兩個檔(其餘每一份由 declaredListGrowth 照登記比)。這裡比 origin/main 那一份,名單變長 = 一項發現:gate-reachability baseline(scripts/gates/static/gate-reachability-invariant.mjs 寫);
 * 目標缺口表(缺口數只准縮、新增要點名 → 鍵 defense-health/list-growth/gaps/<數>;它的每個頂層欄位都會被數,新增一塊 blocks 也算變長)。
 */
export const FROZEN_LIST_FILES = ['scripts/data/gate-reachability-baseline.json', GOAL_COVERAGE_FILE]
/**
 * 其餘每一份只准縮的名單(純函式):registry frozenListDue 裡 kind = shrink-only、又不在 FROZEN_LIST_FILES 那兩個檔的每一份,跟 origin/main 比長度,
 * 變長 = 一項發現(鍵 defense-health/list-growth/<檔>#<欄位>/<現在的數>)。所以新登記一份名單就自動進比對,不必再改這裡。
 * readBase(檔) → { state: 'read' | 'absent' | 'unreadable', text };absent(origin/main 沒有這個檔)與那一份在 origin/main 還沒有 = 從 0 算。
 * 比的是裡面總共幾筆(frozen-list-due.mjs listAmount):同一個檔多了幾筆、鍵沒變多也算變長;一檔多、另一檔少會互抵,那一半由各名單自己的閘逐筆擋。讀不到或數不出來 = 量不到,不當成沒變長。
 */
export function declaredListGrowth({ registry, readBase, readText }) {
  const declared = registry?.[FROZEN_LIST_DUE_KEY]
  if (!declared) return { ok: false, file: '其餘只准縮的名單', reason: '讀不到 failure-class-registry.json frozenListDue', grew: [] }
  const ids = Object.keys(declared).filter((id) => declared[id]?.kind === 'shrink-only' && !FROZEN_LIST_FILES.includes(splitListId(id).file)).sort()
  const grew = []
  const blind = []
  for (const id of ids) {
    const { file, key } = splitListId(id)
    let base
    let head
    try { base = readBase(file); head = locateList(id, readText(file)) } catch { blind.push(id); continue }
    const was = base.state === 'absent' ? { found: false, length: null } : base.state === 'read' ? locateList(id, base.text) : null
    const before = was && (was.found ? was.amount ?? was.length : 0)
    const now = head.amount ?? head.length
    if (before === null || now === null) blind.push(id)
    else if (now > before) grew.push({ file, list: `${file}#${key}`, before, now })
  }
  return { ok: blind.length === 0, file: `其餘只准縮的名單 ${ids.length} 份`, total: ids.length, reason: blind.length ? `量不到這幾份有沒有變長:${blind.join('、')}` : undefined, grew }
}
/**
 * 凍結名單裡不算「只准縮」的欄位:goal-coverage.json 的 goals(user 的長期目標句會增加;管它的是 goalLimit 上限 + 取代不刪除,
 * 見 goalsHealth —— 超過上限 → /knowledge-prune 整理 goals 到期、拿掉一列 / 調高上限 → 要點名)。
 */
export const FROZEN_LIST_EXEMPT = { [GOAL_COVERAGE_FILE]: ['goals'] }

/**
 * 這一版的次數(純函式;G-22;只印不擋):CI 輪數與退回重做各量到幾筆、量不到幾筆 —— 量不到的另外數,不當成 0 或 1 輪。
 * rounds:read = 自己算出來的(green 到綠 / notGreen 範圍收了仍未綠),earlier = 同一批合回在那之前就讀回過的輪數合計(earlierBlind = 沒讀這一欄的筆數);
 * hand = 只有手填的數;returns:一包一個合回點算一包次。寫入者與欄位的意思 → scripts/tools/agent-token-readback.mjs 檔頭「CI 到綠的輪數」「退回重做幾次」。
 */
export function mergePointCounts(merges, version = null) {
  const rows = (merges ?? []).filter((merge) => !version || merge?.version === version)
  const inState = (state) => rows.filter((merge) => merge.ci?.roundsRead?.state === state)
  const read = inState('measured')
  const hand = rows.filter((merge) => !['measured', 'pending', 'cancelled'].includes(merge.ci?.roundsRead?.state) && Number.isInteger(merge.ci?.rounds))
  const total = (list, pick) => list.reduce((sum, item) => sum + pick(item), 0)
  const withEarlier = rows.filter((merge) => Array.isArray(merge.ci?.roundsRead?.earlier))
  const packages = rows.flatMap((merge) => merge.packages ?? [])
  const returned = packages.filter((pkg) => Number.isInteger(pkg?.returns))
  return {
    version, merges: rows.length,
    rounds: { read: read.length, sum: total(read, (merge) => merge.ci.rounds), green: read.filter((merge) => merge.ci.roundsRead.green).length, notGreen: read.filter((merge) => !merge.ci.roundsRead.green).length,
      earlier: total(withEarlier, (merge) => total(merge.ci.roundsRead.earlier, (run) => run.attempts)), earlierBlind: read.length + inState('cancelled').length - withEarlier.filter((merge) => ['measured', 'cancelled'].includes(merge.ci.roundsRead.state)).length,
      hand: hand.length, handSum: total(hand, (merge) => merge.ci.rounds), cancelled: inState('cancelled').length, pending: inState('pending').length,
      unmeasured: rows.length - read.length - hand.length - inState('cancelled').length - inState('pending').length },
    returns: { packages: returned.length, sum: total(returned, (pkg) => pkg.returns), unmeasured: packages.length - returned.length },
  }
}
/** mergePointCounts 印成一行(release:status 合回點趨勢的下一行)。 */
export function formatMergePointCounts(counts) {
  if (!counts) return []
  const { rounds: r, returns } = counts
  const rounds = `自己算出來 ${r.read} 筆共 ${r.sum} 輪(到綠 ${r.green} 筆、範圍收了仍未綠 ${r.notGreen} 筆)、同一批合回在那之前另讀回 ${r.earlier} 輪${r.earlierBlind ? `(${r.earlierBlind} 筆沒讀這一欄)` : ''}、只有手填 ${r.hand} 筆共 ${r.handSum} 輪、被下一次推送取消 ${r.cancelled} 筆、還沒收 ${r.pending} 筆、量不到 ${r.unmeasured} 筆`
  return [`      次數(${counts.version ?? '全部版本'},${counts.merges} 個合回點):CI 輪數 ${rounds};退回重做:${returns.packages ? `${returns.packages} 包次量到、共 ${returns.sum} 次` : '量不到(沒有一包記過)'}、量不到 ${returns.unmeasured} 包次`]
}

/**
 * 合回點趨勢(純函式;BL-313)。ledger = governance/merge-points/ledger.json 解析後的物件,讀不到 = null。
 * 發現:最新一個合回點有包超預算 → over-budget;有包預算或花費讀不到 → unmeasured;各合回點必修數合計最近 3 點連續上升
 * → required-fixes-rising;CI 第一次讀回連續 DEFENSE_ESCALATE_NON_GREEN_STREAK 次沒綠 → ci-first-red(與排程升級同一個「連續 2 次」,
 * 出處 rule-placement.md T3;「3 點 = 連續上升兩次」是同一個 2 的 AI 換算)。分支上有合回而 0 筆 = 量不到;分支上沒有合回 = 沒有要記的(不拆包的版)。
 * 一筆 = 一個合回點(檔頭「合回點紀錄的 M37 三問」);branchMerges = branchIntegrations 的結果(讀不到 = null);head = HEAD 的 sha。
 * 缺紀錄時回 reading(鍵 defense-health/unmeasured/merge-points/<reading> 的讀數):最新一個沒被涵蓋的 merge commit、這一版版號、
 * 讀不到時帶 HEAD —— 點名一次之後再缺,讀數就變、再停一次(2026-12-07 再驗 B:不帶讀數的鍵點一次就永遠不停)。
 */
export function classifyMergePoints(ledger, { streak = DEFENSE_ESCALATE_NON_GREEN_STREAK, version = null, branchMerges = null, head = null } = {}) {
  const atHead = head ? `@${String(head).slice(0, 12)}` : ''
  if (!ledger || typeof ledger !== 'object' || !Array.isArray(ledger.merges)) return { ok: false, reason: `讀不到 ${MERGE_POINT_LEDGER}`, reading: `ledger-unreadable${atHead}`, findings: [], trend: [] }
  // 每個合回點都要有一筆(「ledger 不是空的」≠「這個合回點有記」;「merge commit 有一筆」≠「合回點有一筆」,M37):
  // 這條分支上每一個合回 merge commit 恰好落在一筆的 covers 裡;每一筆至少涵蓋一個;讀不到分支 = 量不到。分支上有合回時這一版至少一筆。
  const gaps = []
  const readings = []
  const owner = new Map()
  ledger.merges.forEach((entry, index) => {
    const covers = Array.isArray(entry?.covers) ? entry.covers : []
    if (!covers.length) { gaps.push(`第 ${index + 1} 筆「${entry?.id ?? '?'}」沒有涵蓋任何合回 merge commit(一筆 = 一個合回點)`); readings.push(`no-covers-${index + 1}`) }
    for (const sha of covers) {
      if (owner.has(sha)) { gaps.push(`${String(sha).slice(0, 8)} 同時記在第 ${owner.get(sha) + 1} 筆與第 ${index + 1} 筆(同一個合回點記了兩次)`); readings.push(`twice-${String(sha).slice(0, 12)}`) }
      else owner.set(sha, index)
    }
  })
  if (branchMerges === null) { gaps.push('讀不到這條分支的合回 merge commit,證明不了每個合回點都有紀錄'); readings.push(`branch-unreadable${atHead}`) }
  else {
    const uncovered = branchMerges.filter((merge) => !owner.has(merge.sha))
    if (uncovered.length) {
      const shown = uncovered.slice(-5).map((merge) => `${merge.sha.slice(0, 8)}「${String(merge.subject || '').slice(0, 40)}」`).join('、')
      gaps.push(`${uncovered.length} 個合回 merge commit 不在任何一筆的涵蓋範圍${uncovered.length > 5 ? '(列最新 5 個)' : ''}:${shown} —— 合回、推送、讀回 CI 之後沒記`)
      readings.push(uncovered[uncovered.length - 1].sha.slice(0, 12))
    }
  }
  // 「這一版至少一筆」只在分支上有合回 merge commit 時才要求(2026-12-07 再驗 2 B)。M37 三問:
  // (1) 要保證的性質:這一版的每個合回點都有一筆;(2) 拿來判的值:分支上有合回 merge commit 時,這一版至少一筆;
  // (3) 何時分開:不拆包的版本來就沒有合回點(work-process.md「適用」),寫入者也記不進去(covers 空不寫)—— 若照樣要求一筆,
  // 這一版會永遠停在這一格;反過來,合回不用 merge commit 又沒有尾行的那種(檔頭 (3)(b))在 0 個 merge commit 時就少了這一道後備,讀者抓不到。
  // 0 筆的 ledger 同理:分支上沒有合回 = 沒有要記的,不算缺;有合回而沒記,由上面「不在任何一筆的涵蓋範圍」指名。
  const hasMerges = Array.isArray(branchMerges) && branchMerges.length > 0
  if (hasMerges && version && !ledger.merges.some((merge) => merge?.version === version)) { gaps.push(`這一版 ${version} 沒有任何合回點紀錄`); readings.push(`version-${version}`) }
  if (!ledger.merges.length && gaps.length) gaps.unshift(`${MERGE_POINT_LEDGER} 0 筆`)
  // 漏記仍是缺測，但不能讓已有的讀數、預算與重跑次數在 release:status 消失。
  const partial = gaps.length ? { ok: false, reason: `${gaps.join(';')}(work-process.md「合回點」:每個合回點記一次)`, reading: readings.join('+') } : null
  if (partial && (!ledger.merges.length || ledger.merges.some((merge) => !merge || !Array.isArray(merge.packages)))) return { ...partial, findings: [], trend: [] }
  if (!ledger.merges.length) return { ok: true, findings: [], trend: [] }
  const sumOf = (merge, pick) => { const values = (merge.packages || []).map(pick); return values.every(Number.isFinite) ? values.reduce((a, b) => a + b, 0) : null }
  const trend = ledger.merges.map((merge) => ({
    id: merge.id, at: merge.at,
    fresh: sumOf(merge, (pkg) => (pkg.tokens ? pkg.tokens.input + pkg.tokens.output + pkg.tokens.cacheWrite : NaN)),
    total: sumOf(merge, (pkg) => (pkg.tokens ? pkg.tokens.input + pkg.tokens.output + pkg.tokens.cacheRead + pkg.tokens.cacheWrite : NaN)),
    requiredFixes: sumOf(merge, (pkg) => (Number.isInteger(pkg.requiredFixes) ? pkg.requiredFixes : NaN)),
    ciRoundsState: merge.ci?.roundsRead?.state ?? null, ciGreen: merge.ci?.roundsRead?.green ?? null,
    ciFirst: merge.ci?.firstReadback ?? null, runId: merge.ci?.runId ?? null, ciRounds: Number.isInteger(merge.ci?.rounds) ? merge.ci.rounds : null,
    // 0.1.0-beta.167(S5):合回後那一輪 CI 的機器分鐘與兩邊都跑的 job 的差(agent-token-readback readMergePointCiCost;舊紀錄沒有 = null)
    ciMachine: Number.isFinite(merge.ciCost?.after?.machineMinutes) ? merge.ciCost.after.machineMinutes : null,
    ciSameJobsDelta: expandCiCost(merge.ciCost, ledger.merges)?.delta?.sameJobsDelta ?? null,
    // 4.2「浪費的分類」:新處理的 token 裡產品類(寫過預覽看得見的檔)的比例 —— 只是讀數,沒有目標值,不是發現
    productShare: (() => { const split = sumOf(merge, (pkg) => (pkg.split ? pkg.split.product : NaN)); const all = sumOf(merge, (pkg) => (pkg.split ? pkg.split.product + pkg.split.tool + pkg.split.readOnly : NaN)); return Number.isFinite(split) && all > 0 ? Math.round((split / all) * 1000) / 10 : null })(),
  }))
  const latest = ledger.merges[ledger.merges.length - 1]
  const findings = []
  const over = (latest.packages || []).filter((pkg) => Array.isArray(pkg.over) && pkg.over.length)
  if (over.length) findings.push({ kind: 'merge-point', key: `${FINDING_KEY_PREFIX}merge-point/over-budget`, detail: `合回點「${latest.id}」超預算:${over.map((pkg) => `${pkg.name}(${pkg.over.join('、')})`).join('、')}` })
  const blind = (latest.packages || []).filter((pkg) => !pkg.tokens || (Array.isArray(pkg.unmeasured) && pkg.unmeasured.length) || !Number.isInteger(pkg.requiredFixes))
  if (blind.length) findings.push({ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/merge-point`, detail: `合回點「${latest.id}」量不到:${latest.unmeasured?.transcript ? `沒有對話紀錄(${latest.unmeasured.transcript});` : ''}${blind.map((pkg) => `${pkg.name}(${[...(pkg.unmeasured || []), ...(pkg.tokens ? [] : ['tokens']), ...(Number.isInteger(pkg.requiredFixes) ? [] : [`requiredFixes${pkg.requiredFixesUnmeasured ? `:${pkg.requiredFixesUnmeasured}` : ''}`])].join('、')})`).join('、')}` })
  const lastFixes = trend.slice(-(streak + 1)).map((point) => point.requiredFixes)
  if (lastFixes.length === streak + 1 && lastFixes.every(Number.isFinite) && lastFixes.every((value, index) => index === 0 || value > lastFixes[index - 1])) {
    findings.push({ kind: 'merge-point', key: `${FINDING_KEY_PREFIX}merge-point/required-fixes-rising`, detail: `必修數最近 ${streak + 1} 個合回點連續上升:${lastFixes.join(' → ')}` })
  }
  const lastCi = trend.slice(-streak).map((point) => point.ciFirst)
  if (lastCi.length === streak && lastCi.every((value) => value !== 'success')) {
    findings.push({ kind: 'merge-point', key: `${FINDING_KEY_PREFIX}merge-point/ci-first-red`, detail: `CI 第一次讀回連續 ${streak} 個合回點沒綠:${lastCi.join(' → ')}` })
  }
  // 本機 / GitHub 分工(0.1.0-beta.167;判準與門檻住 lib/check-placement.mjs):每個合回點用最新實測重算,換邊的那幾步列成一項
  //(鍵 defense-health/check-placement/<合回點代號>;只列出,規則文字由下一版照實測落地);有可讀回的 CI 但秒數判不了 → 另列一項量不到
  //(defense-health/check-placement/unmeasured;只看秒數的步驟那段時間留本機,規格核對必修 5);從判不了變判得了的那一點是初次量測,只印不列
  const placement = placementFindings(ledger.merges)
  findings.push(...placement.findings)
  // 缺口之間不一定連續，候選趨勢僅供診斷，不當成已連續超標而另外阻擋。
  return { ...(partial ? { ...partial, partialFindings: findings, findings: [] } : { ok: true, findings }), trend: trend.slice(-5), counts: mergePointCounts(ledger.merges, version), placement: { latest: placement.latest, changes: placement.changes, firstMeasured: placement.firstMeasured, ciReadable: placement.now.ciReadable, threshold: placement.now.threshold?.seconds ?? null, local: placement.now.local.size, blind: placement.now.blind.map((code) => PLACEMENT_BLIND[code]?.label ?? code) } }
}

/**
 * 新的一個合回點涵蓋哪些 merge commit(純函式;寫入者用)。reachable = branchMergeCommits(git, trackFrom, head) 的結果
 *(head 之前、這條分支上的合回 merge commit);已經在前面任何一筆 covers 裡的不算。空陣列 = 這個 head 沒有帶進新的合回,
 * 不是新的合回點(CI 紅修正再推是同一個合回點,輪數用 --ci-rounds)。reachable = null(讀不到)→ null。
 */
export function mergePointCovers(ledger, reachable) {
  if (!Array.isArray(reachable)) return null
  const covered = new Set((ledger?.merges || []).flatMap((entry) => (Array.isArray(entry?.covers) ? entry.covers : [])))
  return reachable.map((merge) => merge.sha).filter((sha) => !covered.has(sha))
}

/**
 * 凍結名單變長(純函式)。base / head = 同一份名單檔在 origin/main 與這條分支的解析結果(讀不到 = null)。
 * 每個陣列欄位比長度、物件欄位比裡面總共幾筆;head 比 base 多 = 一項發現(名單「只准縮」由閘守新增,但同一個 PR 一起改名單檔就過得了閘 ——
 * 2026-12-07 目標覆蓋核對 G5:門檻名單 137 → 163、trace 新增兩份,沒有任何讀者)。
 */
export function frozenListGrowth({ file, base, head, baseAbsent = false }) {
  // baseAbsent = origin/main 讀得到、但還沒有這個檔(這條分支新加的名單檔):每一份從 0 算,不是「讀不到」(讀不到才是量不到)
  if (baseAbsent) base = {}
  if (!base || !head || typeof base !== 'object' || typeof head !== 'object') return { ok: false, file, reason: `讀不到 ${file} 在 origin/main 或這條分支的內容`, grew: [] }
  // 目標缺口表的物件欄位(review)是一筆紀錄,數欄位;其餘數裡面總共幾筆(每檔幾段那種名單,同一個檔變多也看得到)
  const size = (value) => (!value || typeof value !== 'object' ? null : file === GOAL_COVERAGE_FILE && !Array.isArray(value) ? Object.keys(value).length : listAmount(value))
  const grew = []
  for (const [name, value] of Object.entries(head)) {
    if ((FROZEN_LIST_EXEMPT[file] ?? []).includes(name)) continue
    // 名單換過形狀(原本列檔名、現在每檔記幾段):兩邊單位不同,改比有幾項
    const reshaped = base[name] && typeof base[name] === 'object' && Array.isArray(base[name]) !== Array.isArray(value)
    const measure = reshaped ? (list) => (list && typeof list === 'object' ? Object.keys(list).length : null) : size
    const now = measure(value)
    if (now === null) continue
    const before = measure(base[name]) ?? 0
    if (now > before) grew.push({ file, list: name, before, now })
  }
  // file 一併回傳:release:status 那一行印檔名(162 開工前印成「凍結名單 undefined」,BL-341 規劃 E7 末行)
  return { ok: true, file, newOnBranch: Boolean(baseAbsent), grew }
}

/**
 * 目標缺口表的讀數(純函式;BL-341 規劃 2.0)。head / base = 這條分支與 origin/main 的 goal-coverage.json 解析結果(讀不到 = null);
 * baseState = 'read' | 'absent'(origin/main 還沒有這個檔 = 0 個)| 'unreadable';version = 這一版版號(package.json)。
 * 缺口變多由凍結名單那一道(FROZEN_LIST_FILES)出發現;這裡出「這一版沒有覆蓋核對紀錄」(review.version ≠ 版號)與 release:status 那一行的讀數。
 * BL-719(檔頭「每版目標覆蓋核對綁最終 head」三問):reviewBase = readGoalReviewBase 的讀數(只在 review 是這一版時讀;沒傳 = 不判);
 * backlogItems = 待辦正本 items(讀不到 = null → 量不到;沒傳 = 不判);deferralCorpus = 延後原話的額外語料(readDeferralCorpus;讀不到 = null → 缺口那一項量不到)。
 */
export function goalCoverageHealth({ head, base = null, baseState = 'read', version = null, ledger = undefined, reviewBase = undefined, backlogItems = undefined, deferralCorpus = [] }) {
  if (!head || typeof head !== 'object' || !Array.isArray(head.gaps)) return { ok: false, reason: `讀不到 ${GOAL_COVERAGE_FILE}(或沒有 gaps 陣列)—— 不當成沒有缺口` }
  const goals = goalsHealth({ head, base, baseState })
  const blocks = Array.isArray(head.blocks) ? head.blocks : []
  const top = [...blocks].filter((block) => Number.isInteger(block?.rank)).sort((a, b) => a.rank - b.rank)[0] ?? null
  const baseGaps = baseState === 'absent' ? 0 : Array.isArray(base?.gaps) ? base.gaps.length : null
  const reviewVersion = typeof head.review?.version === 'string' ? head.review.version : null
  const reviewHere = Boolean(version) && reviewVersion === version
  return {
    ok: true, gaps: head.gaps.length, baseGaps, baseState: baseGaps === null ? 'unreadable' : baseState,
    top: top ? { id: top.id, plain: top.plain ?? top.id, gaps: head.gaps.filter((gap) => gap?.block === top.id).length } : null,
    reviewVersion, reviewModel: typeof head.review?.model === 'string' ? head.review.model : null,
    version, reviewDue: version ? reviewVersion !== version : null,
    // 核對真的跑過(規劃 2.0「檢查」第 4 列):review 欄是自己填的,合回點紀錄裡要有這一版包名 goal-review 的那一包。
    // 不再比模型(BL-753 ①:原本比 reviewerModel,那是 AI 在 work-process v12 寫死的指定,user 原話只是「你可以評估」;v24 改成「由沒參與這一版規劃的模型做」)
    reviewerRun: ledger === undefined ? undefined : goalReviewRun(ledger, version),
    // BL-719 (1):核對的基準要包含這一版每一包的合回 merge commit(review 不是這一版 → 由 version- 那一項管,這裡不判)
    reviewBase: reviewHere ? reviewBase : undefined,
    // BL-719 (2):逐句判定(review 是這一版才判)與缺口接手項(有版號就判 —— 缺口是 HEAD 的現況,跟核對做了沒無關)
    verdicts: reviewHere && backlogItems !== undefined ? goalReviewVerdicts({ head, version, backlogItems, corpusTexts: deferralCorpus }) : undefined,
    gapHandover: version && backlogItems !== undefined ? goalGapHandover({ head, version, backlogItems, corpusTexts: deferralCorpus }) : undefined,
    goals,
  }
}

/** 現行目標句:判合理 / 部分合理、沒被取代(goalsHealth 與 BL-719 逐句判定共用)。 */
const isActiveGoal = (goal) => Boolean(goal) && goal.verdict !== '不合理' && !goal.supersededBy

/** review.verdicts 每一列的判定只收這三種(infra/governance/schemas/goal-coverage.schema.json goalVerdict 同一組)。 */
export const GOAL_REVIEW_VERDICTS = Object.freeze(['滿足', '部分', '違反'])
/**
 * 缺口接手項的延後只收 schedule-deferral.mjs 三種合格理由裡的這一種(reasonOf 的 kind 寫法同那支:「user 原話」或「user原話」)。
 * 依賴 / human-only 是排程理由,不是 user 同意這一版目標不達標(BL-719 suggestion (2)「寫明 user 原話同意延後的出處」)。
 */
export const GOAL_GAP_DEFERRAL = /^user ?原話$/

/**
 * 核對基準的讀數(git;BL-719 (1))。base = goal-coverage.json review.base;tip 預設 HEAD。回:
 *   { ok: false, reason }                         git 讀不到(量不到,不當成新鮮)
 *   { ok: true, state: 'missing' }                review 沒有 base(舊格式)
 *   { ok: true, state: 'malformed', base }        不是 40 碼小寫十六進位
 *   { ok: true, state: 'unknown-commit', base }   這份 repo 沒有這個 commit
 *   { ok: true, state: 'not-ancestor', base }     不在 tip 的歷史上(核對的不是這條分支)
 *   { ok: true, state: 'checked', base, outstanding, own }
 * outstanding = base..tip 裡第二個 parent 不在 origin/main 上的 merge commit(同 branchMergeCommits 的合回判法;新到舊),扣掉 own;
 * own = 核對自己那一輪:被合進來那一側(`M^1...M^2`)只改了目標缺口表。協調者記帳是一般 commit,不在 --merges 裡。
 * 側邊改了哪些檔讀不到 → 不算 own(寧可多停)。每筆 { sha, subject }。
 */
export function readGoalReviewBase(git, base, tip = 'HEAD') {
  if (base === undefined || base === null) return { ok: true, state: 'missing' }
  if (typeof base !== 'string' || !/^[0-9a-f]{40}$/.test(base)) return { ok: true, state: 'malformed', base: String(base) }
  const head = git(['rev-parse', '--verify', `${tip}^{commit}`])
  if (!head?.ok || !String(head.stdout).trim()) return { ok: false, reason: `git rev-parse ${tip} 失敗` }
  const type = git(['cat-file', '-t', base])
  if (!type?.ok || String(type.stdout).trim() !== 'commit') return { ok: true, state: 'unknown-commit', base }
  // 兩個 commit 都確定存在,--is-ancestor 不成功 = 不是祖先
  if (!git(['merge-base', '--is-ancestor', base, tip])?.ok) return { ok: true, state: 'not-ancestor', base }
  const list = git(['rev-list', '--merges', '--parents', `${base}..${tip}`])
  if (!list?.ok) return { ok: false, reason: `git rev-list --merges ${base.slice(0, 12)}..${tip} 失敗` }
  const outstanding = []
  const own = []
  for (const line of String(list.stdout).split('\n').filter(Boolean)) {
    const [sha, first, second] = line.trim().split(/\s+/)
    if (!second) continue
    if (git(['merge-base', '--is-ancestor', second, 'origin/main'])?.ok) continue
    const subject = git(['log', '-1', '--format=%s', sha])
    const entry = { sha, subject: subject?.ok ? String(subject.stdout).trim() : '' }
    const side = git(['diff', '--name-only', '-z', `${first}...${second}`])
    const files = side?.ok ? splitNulPaths(side.stdout) : null
    if (files?.length && files.every((file) => file === GOAL_COVERAGE_FILE)) own.push(entry)
    else outstanding.push(entry)
  }
  return { ok: true, state: 'checked', base, outstanding, own }
}

/** 一項在 HEAD 正本的狀態(給發現的 detail 看;純函式)。 */
function describeItem(byId, id) {
  const item = byId.get(id)
  if (!item) return `${id}(正本沒有)`
  const scheduled = scheduledVersionLabel(item)
  return `${id}(${item.status}${item.doneRef ? ` ${item.doneRef}` : ''}${item.status !== 'done' && item.status !== 'dropped' ? `,${scheduled ? `排 ${scheduled}` : '沒排版本'}` : ''})`
}

/**
 * 最後那次核對的逐句判定(純函式;BL-719 (2) 前半)。head = goal-coverage.json;backlogItems = HEAD 的待辦正本 items(讀不到 = null)。
 * 回 { ok: true, format: 'old', active }(review 沒有 verdicts = 舊格式,證明不了每句都判過)
 *  | { ok: true, format: 'new', active, counts, unmet: [{ goal, verdict, reason }], malformed: [字串] }
 *  | { ok: false, reason }(新格式但待辦讀不到,判不了指到的項做完沒)。
 * 每句現行目標(isActiveGoal)恰好一列;「滿足」過;「部分 / 違反」要有 items 且每一項這一版做完(done、doneRef 等於這一版版號),或 user 原話同意延後
 * 而且登記在缺口表(gaps[].backlog)裡 —— 判法跟 goalGapHandover 同一支(handoverStates);其餘(沒判、判兩次、判了不是現行的句、判定不是三種之一)進 unmet / malformed。
 * 判定照實寫「部分」:延後放行不把它算成「滿足」(counts 照實,deferred 另列)。
 */
export function goalReviewVerdicts({ head, version, backlogItems, corpusTexts = [] }) {
  const active = (Array.isArray(head?.goals) ? head.goals : []).filter(isActiveGoal).map((goal) => goal.id)
  const verdicts = head?.review?.verdicts
  if (verdicts === undefined) return { ok: true, format: 'old', active: active.length }
  if (!Array.isArray(verdicts)) return { ok: true, format: 'new', active: active.length, counts: {}, unmet: [], malformed: ['review.verdicts 不是陣列'] }
  if (!Array.isArray(backlogItems)) return { ok: false, reason: '待辦正本讀不到,判不了判部分 / 違反的句指到的項這一版做完沒' }
  const byId = new Map(backlogItems.map((item) => [item?.id, item]))
  const doneHere = (id) => byId.get(id)?.status === 'done' && byId.get(id).doneRef === version
  // 缺口表登記過的項才問延後:沒登記成缺口的延後,目標缺口那一行看不到
  const gapIds = new Set((Array.isArray(head?.gaps) ? head.gaps : []).flatMap((gap) => (Array.isArray(gap?.backlog) ? gap.backlog : [])))
  const handover = versionNumber(version) === null || !Array.isArray(corpusTexts) ? new Map() : handoverStates({ head, version, backlogItems, corpusTexts, ids: gapIds })
  const deferredHere = (id) => handover.get(id)?.deferred === true
  const malformed = []
  const byGoal = new Map()
  for (const entry of verdicts) {
    const id = entry?.goal
    if (!active.includes(id)) malformed.push(`${id ?? '(沒寫 goal)'} 不是現行目標句(goals 裡沒有、判不合理或已被取代)`)
    else if (byGoal.has(id)) malformed.push(`${id} 判了兩次`)
    else byGoal.set(id, entry)
  }
  const counts = Object.fromEntries(GOAL_REVIEW_VERDICTS.map((verdict) => [verdict, 0]))
  const unmet = []
  const deferred = new Set()
  for (const id of active) {
    const entry = byGoal.get(id)
    if (!entry) { unmet.push({ goal: id, verdict: null, reason: '最後那次核對沒有判這一句(goals 新加的句也要重判)' }); continue }
    if (!GOAL_REVIEW_VERDICTS.includes(entry.verdict)) { unmet.push({ goal: id, verdict: entry.verdict ?? null, reason: `判定「${entry.verdict}」不是${GOAL_REVIEW_VERDICTS.join(' / ')}之一` }); continue }
    counts[entry.verdict]++
    if (entry.verdict === '滿足') continue
    const items = Array.isArray(entry.items) ? entry.items : []
    const notDone = items.filter((itemId) => !doneHere(itemId) && !deferredHere(itemId))
    if (!items.length) unmet.push({ goal: id, verdict: entry.verdict, reason: `判${entry.verdict},沒有指到這一版已 done 的項` })
    else if (notDone.length) unmet.push({ goal: id, verdict: entry.verdict, reason: `判${entry.verdict},指到的 ${notDone.map((itemId) => describeItem(byId, itemId)).join('、')} 不是這一版(${version})done,也沒有 user 原話同意延後` })
    else for (const itemId of items) if (!doneHere(itemId)) deferred.add(itemId)
  }
  return { ok: true, format: 'new', active: active.length, counts, unmet, malformed, deferred: [...deferred].sort() }
}

/**
 * 一組待辦項這一版的交代(純函式;缺口接手項與逐句判定共用同一支):Map(id → { done: true } | { deferred: true } | { state: 字串 })。
 * 延後 = 把它當成原本排這一版,問 schedule-deferral.mjs deferrals 它現在排的版本有沒有合格理由,再只收 GOAL_GAP_DEFERRAL(user 原話)。
 */
function handoverStates({ head, version, backlogItems, corpusTexts, ids }) {
  const byId = new Map(backlogItems.map((item) => [item?.id, item]))
  const before = { items: backlogItems.map((item) => (ids.has(item?.id) ? { ...item, orderReason: `排 ${version}` } : item)) }
  const rows = new Map(deferrals({ before, after: { items: backlogItems }, coverage: head, corpusTexts }).filter((row) => ids.has(row.id)).map((row) => [row.id, row]))
  const stateOf = (id) => {
    const item = byId.get(id)
    if (!item) return { state: '正本沒有這一項' }
    if (item.status === 'done' && item.doneRef === version) return { done: true }
    if (item.status === 'done' || item.status === 'dropped') return { state: `${item.status}${item.doneRef ? ` ${item.doneRef}` : ''},不是這一版做完` }
    const label = scheduledVersionLabel(item)
    const where = `${item.status},${label ? `排 ${label}` : '沒排版本'}`
    const row = rows.get(id)
    if (!row) return { state: `${where},這一版還沒做完` }
    if (row.problems.length) return { state: `${where},延後理由不合格:${row.problems.join(';')}` }
    const kind = reasonOf(item)?.kind ?? ''
    if (!GOAL_GAP_DEFERRAL.test(kind)) return { state: `${where},延後理由是「${kind}」—— 缺口接手項只收 user 原話同意延後` }
    return { deferred: true }
  }
  return new Map([...ids].map((id) => [id, stateOf(id)]))
}

/**
 * 目標缺口表每一列的接手項(純函式;BL-719 (2) 後半)。每一項要嘛 done 且 doneRef 等於這一版版號,要嘛帶 user 原話同意延後:
 * 延後的判法整支重用 schedule-deferral.mjs deferrals —— 把接手項當成「原本排這一版」(before 的 orderReason 換成「排 <版號>」),
 * 它現在排的版本(更後面或沒排)要有合格的「延後理由(…):…」;合格之後再看種類只收 GOAL_GAP_DEFERRAL(user 原話)。
 * 還排這一版(或更早)、沒做完 = 這一版還沒做完。corpusTexts = 原話的額外語料(正本 source 由 deferrals 自己收);null = 讀不到 → 量不到。
 * 回 { ok: true, gaps, deferred: [id], open: [{ gap, block, problems: [{ id, state }] }] } | { ok: false, reason }。
 */
export function goalGapHandover({ head, version, backlogItems, corpusTexts = [] }) {
  if (!Array.isArray(backlogItems)) return { ok: false, reason: '待辦正本讀不到,判不了缺口接手項做完沒' }
  if (versionNumber(version) === null) return { ok: false, reason: `版號 ${version} 不是 0.1.0-beta.<N>,判不了排程(schedule-deferral.mjs scheduledVersion 只讀這種寫法)` }
  if (!Array.isArray(corpusTexts)) return { ok: false, reason: '延後原話的語料(記憶檔標明 user 原話的引號片段)讀不到,判不了延後理由的原話是不是真的' }
  const gaps = Array.isArray(head?.gaps) ? head.gaps : []
  const ids = new Set(gaps.flatMap((gap) => (Array.isArray(gap?.backlog) ? gap.backlog : [])))
  const states = handoverStates({ head, version, backlogItems, corpusTexts, ids })
  const deferred = new Set()
  const open = []
  for (const gap of gaps) {
    const problems = []
    for (const id of Array.isArray(gap?.backlog) ? gap.backlog : []) {
      const state = states.get(id)
      if (state.deferred) deferred.add(id)
      else if (!state.done) problems.push({ id, state: state.state })
    }
    if (problems.length) open.push({ gap: gap?.id ?? '?', block: gap?.block ?? null, problems })
  }
  return { ok: true, gaps: gaps.length, deferred: [...deferred].sort(), open }
}

/**
 * 延後原話的額外語料(BL-719;同 schedule-deferral-gate.mjs 的語料:governance/memory 裡標明是 user 原話那幾行的引號片段 + DEFER_TRANSCRIPT_FILES;
 * 正本 source 由 deferrals 從 before 自己收)。git ls-files 失敗 → 丟錯(呼叫端記量不到)。
 */
export function readDeferralCorpus(root = REPO_ROOT) {
  const listed = spawnSync('git', ['ls-files', '-z', 'governance/memory'], { cwd: root, encoding: 'utf8' })
  if (listed.status !== 0) throw new Error(`git ls-files governance/memory 失敗:${String(listed.stderr || '').trim()}`)
  const files = new Map(splitNulPaths(listed.stdout).map((path) => [path, () => readFileSync(join(root, path), 'utf8')]))
  return corpusTextsFrom({ files, readFile: (path) => readFileSync(path, 'utf8') })
}

/** release:status 目標缺口那一行底下的讀數(BL-719;純函式):基準、逐句判定、缺口接手項。三樣都沒讀(沒傳)→ null(不印)。 */
export function goalReviewBindingText(goal) {
  if (!goal?.ok || (goal.reviewBase === undefined && goal.verdicts === undefined && goal.gapHandover === undefined)) return null
  const parts = []
  let red = false
  const base = goal.reviewBase
  if (base !== undefined) {
    const short = String(base?.base ?? '').slice(0, 12)
    const text = !base?.ok ? `量不到(${base?.reason ?? '沒有讀回'})`
      : base.state === 'missing' ? '沒寫(舊格式)'
        : base.state === 'checked' ? `${short}${base.outstanding.length ? `,之後又合進 ${base.outstanding.length} 個合回` : ',之後沒有別包合回'}${base.own.length ? `(核對自己那一輪 ${base.own.length} 個)` : ''}`
          : `${short || base.base}(${{ malformed: '不是 40 碼', 'unknown-commit': '找不到這個 commit', 'not-ancestor': '不在這條分支上' }[base.state] ?? base.state})`
    red ||= !(base?.ok && base.state === 'checked' && !base.outstanding.length)
    parts.push(`基準 ${text}`)
  }
  const verdicts = goal.verdicts
  if (verdicts !== undefined) {
    const text = !verdicts?.ok ? `量不到(${verdicts?.reason ?? '沒有讀回'})`
      : verdicts.format === 'old' ? '沒有(舊格式)'
        : `${GOAL_REVIEW_VERDICTS.map((verdict) => `${verdict} ${verdicts.counts?.[verdict] ?? 0}`).join(' / ')},沒達標 ${verdicts.unmet.length} 句${verdicts.deferred?.length ? `(user 原話同意延後 ${verdicts.deferred.join('、')})` : ''}${verdicts.malformed.length ? `,格式不對 ${verdicts.malformed.length} 處` : ''}`
    red ||= !(verdicts?.ok && verdicts.format === 'new' && !verdicts.unmet.length && !verdicts.malformed.length)
    parts.push(`逐句判定 ${text}`)
  }
  const handover = goal.gapHandover
  if (handover !== undefined) {
    const text = !handover?.ok ? `量不到(${handover?.reason ?? '沒有讀回'})` : `${handover.gaps} 列裡 ${handover.open.length} 列有接手項沒做完也沒有 user 原話延後${handover.deferred.length ? `(user 原話延後 ${handover.deferred.length} 項)` : ''}`
    red ||= !(handover?.ok && !handover.open.length)
    parts.push(`缺口接手 ${text}`)
  }
  return `   ${red ? '🔴' : 'ⓘ'} 每版覆蓋核對綁最終 head、目標達標(BL-719):${parts.join(';')}${red ? ' —— release:auto 不合併,點名不能放行' : ''}`
}

/**
 * 目標句(goals[])自己整理的讀數(純函式;2026-12-15)。合理 / 部分合理、沒被取代的句數超過 goalLimit → /knowledge-prune「整理 goals」到期;
 * 跟 origin/main 比:拿掉了一列(該用 supersededBy 取代,不刪)→ goal-removed;上限調高 → goal-limit-raised(要點名理由)。base 讀不到 = 這兩項量不到。
 */
export function goalsHealth({ head, base = null, baseState = 'read' }) {
  if (!Array.isArray(head?.goals)) return { ok: false, reason: `${GOAL_COVERAGE_FILE} 沒有 goals 陣列` }
  const active = head.goals.filter(isActiveGoal).length
  const limit = Number.isInteger(head.goalLimit) ? head.goalLimit : null
  const baseGoals = baseState === 'absent' ? [] : Array.isArray(base?.goals) ? base.goals : base && typeof base === 'object' ? [] : null
  const headIds = new Set(head.goals.map((goal) => goal?.id))
  return {
    ok: true, active, total: head.goals.length, limit, over: limit === null ? null : active > limit,
    removed: baseGoals === null ? null : baseGoals.map((goal) => goal?.id).filter((id) => id && !headIds.has(id)),
    limitRaised: baseGoals === null || !Number.isInteger(base?.goalLimit) || limit === null || limit <= base.goalLimit ? null : { before: base.goalLimit, now: limit },
  }
}

/**
 * 推的決定只存了個數的包(basis.c > 0 而沒有 basis.derived),分兩種(純函式;G-33,下面兩個讀者共用):
 *   unmeasured = 查過、補不回來,理由寫在 basis.derivedUnmeasured;unnamed = 還沒記的(空白理由也算沒記)。兩種都是量不到是哪幾個,不當成 0。
 */
const countOnlyPackages = (packages) => {
  const rows = packages.filter((row) => row.basis?.c > 0 && !row.basis.derived)
    .map((row) => ({ pkg: row.pkg, count: row.basis.c, reason: String(row.basis.derivedUnmeasured ?? '').trim() }))
  return { unnamed: rows.filter((row) => !row.reason).map((row) => row.pkg), unmeasured: rows.filter((row) => row.reason) }
}
/** 查過補不回來的那幾包 → 一段字(純函式;沒有 = 空字串):幾包幾個、理由各幾包。 */
const lostText = (unmeasured) => {
  if (!unmeasured.length) return ''
  const reasons = Object.entries(Object.groupBy(unmeasured, (row) => row.reason)).map(([reason, rows]) => `${reason}:${rows.map((row) => row.pkg).join('、')}`)
  return `${unmeasured.length} 包共 ${unmeasured.reduce((sum, row) => sum + row.count, 0)} 個查過、補不回來是哪幾個(${reasons.join(';')})`
}

/**
 * 包 × 目標表每包一列的讀數(純函式;寫入者 merge-point.mjs --apply;只印、不進 findings —— 交件與合回已經擋,這裡是合回後看得到):
 *   goals(BL-707):判部分 / 違反的列,接手項還沒結的逐目標列出;指到正本沒有的號 = 對不回;undated = 逐包累加之前寫的舊列,時間量不到;
 *   stateCompare(BL-708):改到預覽看得見的檔卻沒交收據的包;要不要交、或差異幾處讀不到的包;
 *   overreach(BL-752):規格核對判做多的包與報告;沒有那一欄或寫明量不到的包。量不到都不當成 0。
 */
const alignmentRows = (packages, byId) => {
  const names = (test) => packages.filter(test).map((row) => row.pkg)
  const gaps = packages.flatMap((row) => Object.entries(row.goals ?? {}).filter(([, verdict]) => verdict === '部分' || verdict === '違反')
    .map(([goal, verdict]) => ({ goal, verdict, pkg: row.pkg, item: row.items?.[goal] ?? null, status: byId ? byId.get(row.items?.[goal])?.status ?? null : undefined })))
  return {
    undated: names((row) => !row.at),
    // AI 自己推導的設計決定是哪幾個(G-33;basis.derived;只有個數的舊列 = 量不到是哪幾個)
    derived: { decisions: packages.flatMap((row) => (row.basis?.derived ?? []).map((one) => ({ pkg: row.pkg, ...one, status: byId?.get(one.item)?.status ?? null }))), ...countOnlyPackages(packages) },
    goalGaps: { total: gaps.length, open: gaps.filter((gap) => gap.status && gap.status !== 'done' && gap.status !== 'dropped'), unresolved: byId ? gaps.filter((gap) => gap.status === null) : null },
    stateCompare: {
      missing: names(({ stateCompare: x }) => x?.required === true && !x.submitted),
      unmeasured: names(({ stateCompare: x }) => !x || x.required === null || x.receipts?.some((receipt) => receipt.diffs === null)),
      unexplained: packages.filter(({ stateCompare: x }) => x?.receipts?.some((receipt) => receipt.unexplained > 0)).map((row) => row.pkg),
    },
    overreach: {
      found: packages.filter((row) => row.review?.overreach > 0).map((row) => ({ pkg: row.pkg, count: row.review.overreach, where: row.review.where ?? null })),
      noReport: names((row) => row.review?.reports === 0),
      unmeasured: names((row) => row.review?.reports !== 0 && !Number.isInteger(row.review?.overreach)),
    },
  }
}

/**
 * AI 推的、使用者看得到、還沒給他看過的畫面決定(純函式;BL-862)。寫入者 merge-point.mjs --apply;讀者:release:status 與下面的合併前停點。
 * 來源只有合回點帳本這一版每包那一列:basis.derived(那一包交件時自己寫的,含 shown)+ derivedShown(之後的包補登或改寫)。不讀回覆文字。
 * 同一件 = 包名 + 決定逐字相同;改寫一律蓋過原本那一句(原包重套不會把看過的變回還沒),多次改寫取合回時間晚的(同一包重套時留下來的列各帶自己的 at,merge-point carriedShown)。
 * M37 三問:(1) 要保證「改到畫面的推導,使用者都看過」;(2) 實際判的是 shown 開頭那幾個字;(3) 兩者會分開:把看得到的寫成「看不到」、
 * 推的決定沒列進 basis —— 兩種都靠獨立核對逐列判 basis 與 derivedShown(work-process.md「每一包」第 2 點),機器看不出;
 * 看過之後那個畫面又改了,清單不會自己變回還沒 —— 改的那一包要在 derivedShown 再寫一列「還沒」。
 * 回 { notYet: 還沒, unstated: 沒寫或寫法不認得(不當成看不到), seen, hidden(件數), unnamed / unmeasured: 只存個數、認不出是哪一個的舊包(countOnlyPackages:沒記的 / 查過補不回來的) }。
 */
export function derivedShownList(packages) {
  const rows = new Map()
  const set = (pkg, one) => { const key = JSON.stringify([pkg, one.decision]); rows.set(key, { ...rows.get(key), pkg, ...one }) }
  for (const row of packages) for (const { decision, item = null, shown = null } of row.basis?.derived ?? []) set(row.pkg, { decision, item, shown })
  const updates = packages.flatMap((row) => (row.derivedShown ?? []).map((one) => ({ pkg: row.pkg, at: row.at ?? '', ...one })))
  // 改寫成「看過」要帶使用者原話;沒帶 = 沒寫,不算清掉
  for (const { pkg, decision, shown = null, item, quote } of updates.sort((a, b) => a.at.localeCompare(b.at))) set(pkg, { decision, shown: /^看過/.test(shown ?? '') && !quote ? null : shown, ...(item ? { item } : {}) })
  const all = [...rows.values()].map((row) => { const [, state = null, why = null] = /^(看不到|看過|還沒)[:\uFF1A]\s*(\S.*)$/su.exec(row.shown ?? '') ?? []; return { ...row, state, why } })
  const of = (state) => all.filter((row) => row.state === state)
  return { notYet: of('還沒'), unstated: of(null), seen: of('看過').length, hidden: of('看不到').length, ...countOnlyPackages(packages) }
}

/**
 * 起算點:只算這個提交之後新寫的推導。之前寫的由人逐句對、對出來沒給使用者看過的補登在 derivedShown;這支看不到它們,補登要先進或同一批進。
 * 它不在這條分支上、或已經併進 main 時不用它,從跟 main 分開的地方算起。
 */
const DERIVED_LINES_FROM = 'eeda86b8efd9648b803abfc76d7ba5edfd94e87e'
/** 規格這一版新增的行(`git diff -U0`);讀不到 = null。`fork/` 是產生檔,同一句不列兩次。 */
export function readDerivedLinesDiff(git) {
  const within = (tip) => git(['merge-base', '--is-ancestor', DERIVED_LINES_FROM, tip])?.ok
  const range = within('HEAD') && !within('origin/main') ? [DERIVED_LINES_FROM, 'HEAD'] : ['origin/main...HEAD']
  const diff = git(['-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', ...range, '--', 'packages/design-system/*.md', ':!packages/design-system/ds-canonical/fork/'])
  return diff?.ok ? String(diff.stdout) : null
}
/**
 * 一行裡每個「AI 推導」「AI 判斷」標記管哪一句(純函式):`【…】`、`(…)`、半形括號都算,標記裡前後可以有別的字。
 * 一句 = 上一個句號、表格的直線或上一個標記之後,到標記為止;標記後面同一句剩下的字也收進 end。
 * 標記前面幾乎沒有字:寫在條目開頭 → 連後面那句一起算;自己佔表格一格 → 連前面幾格一起算。text = 拿來比「原本就有」的字。
 */
function derivedSentences(line) {
  const short = (text) => text.replace(/[^\p{L}\p{N}]/gu, '').length < 6
  const marks = [...line.matchAll(/[【((][^】))]*AI(?:推導|判斷)[^】))]*[】))]/gu)].map((mark) => ({ from: mark.index, to: mark.index + mark[0].length }))
  return marks.map(({ from, to }, i) => {
    const floor = marks[i - 1]?.to ?? 0
    const lead = line.slice(floor, from)
    const cut = Math.max(lead.lastIndexOf('。', lead.length - 2), lead.lastIndexOf('|')) + 1
    const stop = line.slice(to).search(/[。|]/u)
    const tail = stop < 0 ? line.length : to + stop
    const end = marks[i + 1]?.from < tail ? to : tail
    const bare = short(lead.slice(cut))
    const start = bare && short(line.slice(to, end)) ? floor : floor + cut
    return { start, end, text: line.slice(start, bare ? end : to) }
  })
}
/**
 * 規格新寫的「AI 推導」「AI 判斷」,帳本這一版對不到登記的(純函式)。登記 = 任何一包 derivedShown 的 ref 寫那一句的錨點(檔 「逐字句」)。
 * 逐句看:引文要有 6 個字落在那一句裡才算,太短會碰巧對到別句;同一句原本就有、只是同一行別處改了字 → 不算新的。diff 讀不到 = null。
 * 為什麼(2026-12-28):合回時每一包都重抄同樣幾件舊決定,規格新推的一件都沒登記,清單照樣印「0 件」。
 */
export function unregisteredDerivations(diffText, packages) {
  if (diffText === null) return null
  const squash = (text) => text.replace(/\s+/g, '')
  const refs = [...new Set(packages.flatMap((row) => (row.derivedShown ?? []).flatMap((one) => (one.ref ? [one.ref] : []))))]
  // 引文裡可能還有「」,每一個收尾都試,對到最長的那一句
  const quotesIn = (ref, file, line) => ref.split(file).slice(1).map((rest) => {
    const body = /^(?::\d+(?:[–-]\d+)?)?\s*「([\s\S]*)/u.exec(rest)?.[1] ?? ''
    return [...body.matchAll(/」/gu)].map((end) => squash(body.slice(0, end.index))).findLast((quote) => quote.length >= 6 && line.includes(quote))
  }).filter(Boolean)
  const within = (line, quote, { start, end }) => {
    for (let at = line.indexOf(quote); at >= 0; at = line.indexOf(quote, at + 1)) if (Math.min(at + quote.length, end) - Math.max(at, start) >= 6) return true
    return false
  }
  let file = ''
  const old = new Set()
  const added = []
  for (const text of diffText.split('\n')) {
    if (/^\+\+\+ |^--- /u.test(text)) { if (text.startsWith('+++ ')) file = text.slice(6) }
    else if (text.startsWith('-')) for (const sentence of derivedSentences(squash(text.slice(1)))) old.add(sentence.text)
    else if (text.startsWith('+')) added.push({ file, line: squash(text.slice(1)) })
  }
  return added.flatMap(({ file: at, line }) => {
    const fresh = derivedSentences(line).filter((sentence) => !old.has(sentence.text))
    const quotes = fresh.length ? refs.flatMap((ref) => quotesIn(ref, at, line)) : []
    return fresh.filter((sentence) => !quotes.some((quote) => within(line, quote, sentence))).map((sentence) => ({ file: at, text: sentence.text }))
  })
}
/** 規格新寫、沒登記的那幾行(純函式):逐句列與怎麼清;null = 讀不到;0 句 = 不印。 */
export function unregisteredLines(unregistered = []) {
  if (unregistered === null) return ['   🚫 規格新寫的「AI 推導」「AI 判斷」讀不到,不知道有沒有漏登 —— 現在不能發版']
  return !unregistered.length ? [] : [
    `   🚫 規格新寫的「AI 推導」「AI 判斷」,沒有登記使用者看過沒有:${unregistered.length} 句 —— 現在不能發版`,
    ...unregistered.map((row) => `      - ${row.file}:${row.text.slice(-90)}`),
    `      怎麼清:在下一份交件草稿的 derivedShown 各寫一列,ref 寫那一句的錨點(檔 「逐字句」,6 個字以上;句子太短就連標記一起引),shown 照實寫「還沒 / 看過 / 看不到」。`,
  ]
}

/** derivedShownList → release:status 與合回時印的行(純函式):幾件、哪幾件、停在哪、怎麼清。 */
export function derivedShownLines({ notYet, unstated, seen, hidden, unnamed, unmeasured = [] }) {
  const old = unnamed.length ? `;另有 ${unnamed.length} 個舊包只存了個數,認不出是哪幾個` : ''
  const lost = unmeasured.length ? `;另有 ${lostText(unmeasured)},裡面有沒有還沒看過的畫面量不到` : ''
  const cleared = `看過 ${seen} 件、畫面看不出來 ${hidden} 件${old}${lost}`
  if (!notYet.length && !unstated.length) return [`   ⓘ AI 推的畫面,還沒給使用者看過:0 件(只算登記過的;${cleared})`]
  const line = (row, i, text) => `      ${i + 1}. ${row.decision} —— ${text}(包 ${row.pkg}${row.item ? `,${row.item}` : ''})`
  return [
    `   🚫 AI 推的畫面,還沒給使用者看過:${notYet.length} 件${unstated.length ? `,另有 ${unstated.length} 件沒寫看不看得到` : ''} —— 現在不能發版(${cleared})`,
    ...notYet.map((row, i) => line(row, i, row.why)),
    ...unstated.map((row, i) => line(row, notYet.length + i, '沒寫使用者看不看得到')),
    '      停在哪:合併前。release:auto 不會合併,也就不會發版;寫待辦點名不算數。',
    '      怎麼清:把那一件改前改後的圖放進檢視頁「要你看」,給使用者看。他回了,在下一份交件草稿的 derivedShown 照抄那一件的包名與決定,寫「看過:哪一次、哪張圖」和他的原話,合回後就少一件。已經改回上一版、或畫面真的看不出來的,寫「看不到:為什麼」,ref 帶改回去的 commit 或正本的錨點句,一件寫一句。',
  ]
}
/** 沒清完那一項發現的結尾:停下時印的處理方式是「修好或點名」,這一項點名不算。 */
export const DERIVED_SHOWN_LOCKED = '(點名不能放行,BL-862:只有給使用者看過、或把畫面改回去才解)'

/**
 * 每版目標覆蓋核對(C)題的讀數(純函式;holistic §5「防線健康」):goalLink 判 none 的比例與最常見的理由(待辦正本)、
 * 這一版合回點的包 × 目標表(合回點紀錄 alignments,merge-point --apply 寫)裡 basis 判 c 的數量、consumerImpact 量不到的包。
 * backlogItems 讀不到 = goalLink 量不到;ledger 讀不到 / 這一版沒有表 = 表量不到(版上有合回點才算缺)。
 */
export function alignmentReadings({ ledger, version, backlogItems, derivedDiff = '' }) {
  const linked = Array.isArray(backlogItems) ? backlogItems.filter((item) => item?.goalLink !== undefined) : null
  const none = linked ? linked.filter((item) => item.goalLink && typeof item.goalLink.none === 'string') : null
  const reasons = new Map()
  for (const item of none ?? []) reasons.set(item.goalLink.none, (reasons.get(item.goalLink.none) ?? 0) + 1)
  const table = Array.isArray(ledger?.alignments) ? ledger.alignments.filter((entry) => entry?.version === version).at(-1) ?? null : null
  const mergedThisVersion = Array.isArray(ledger?.merges) ? ledger.merges.some((merge) => merge?.version === version) : null
  return {
    version,
    goalLink: linked ? { total: linked.length, none: none.length, topReasons: [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 3) } : null,
    table: table ? {
      packages: table.packages?.length ?? 0,
      basisC: (table.packages ?? []).reduce((sum, pkg) => sum + (pkg?.basis?.c ?? 0), 0),
      consumerUnmeasured: (table.packages ?? []).filter((pkg) => pkg?.consumerImpact?.unmeasured).map((pkg) => pkg.pkg),
      conflicts: table.conflicts?.length ?? 0,
      shown: derivedShownList(table.packages ?? []),
      rows: alignmentRows(table.packages ?? [], Array.isArray(backlogItems) ? new Map(backlogItems.map((item) => [item.id, item])) : null),
    } : null,
    // 這一版還沒有合回過任何一包也照算:沒有表 = 一句都沒登記
    unregistered: unregisteredDerivations(derivedDiff, table?.packages ?? []),
    tableMissing: !table && (ledger === null || ledger === undefined ? null : mergedThisVersion),
  }
}

/** alignmentRows → release:status 的行(純函式):有要看的才印 ⚠️;量不到的包照列,不說成沒有。 */
export function alignmentRowLines({ undated, goalGaps, stateCompare, overreach, derived = { decisions: [], unnamed: [], unmeasured: [] } }) {
  const list = (pkgs) => (pkgs.length ? `${pkgs.length} 包(${pkgs.join('、')})` : '0 包')
  const byGoal = Object.entries(Object.groupBy(goalGaps.open, (gap) => gap.goal)).sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1)))
    .map(([goal, gaps]) => `${goal}:${[...new Set(gaps.map((gap) => gap.item))].join('、')}`)
  const open = goalGaps.unresolved === null ? '待辦正本讀不到,接手項結了沒判不了' : `接手項還沒結 ${goalGaps.open.length} 列${byGoal.length ? `(${byGoal.join(';')})` : ''}${goalGaps.unresolved.length ? `;對不回正本 ${goalGaps.unresolved.length} 列(${goalGaps.unresolved.map((gap) => `${gap.pkg} ${gap.goal} ${gap.item ?? '沒寫'}`).join('、')})` : ''}`
  const needsLook = stateCompare.missing.length || stateCompare.unexplained.length
  return [
    `   ${goalGaps.unresolved?.length ? '⚠️' : 'ⓘ'} 包 × 目標表:判部分 / 違反 ${goalGaps.total} 列,${open}${undated.length ? `;沒記時間(舊列)${list(undated)}` : ''}`,
    `   ${needsLook ? '⚠️' : 'ⓘ'} 逐狀態對照收據:改到畫面卻沒交 ${list(stateCompare.missing)}${stateCompare.unexplained.length ? `、有差異沒說明 ${list(stateCompare.unexplained)}` : ''}、量不到 ${list(stateCompare.unmeasured)}`,
    `   ${overreach.found.length ? '⚠️' : 'ⓘ'} 規格核對判做多:${overreach.found.length ? overreach.found.map((row) => `${row.pkg} ${row.count} 處${row.where ? `(${row.where.join('、')})` : '(帳本沒記報告檔名)'}`).join('、') : '沒有讀到'}、量不到 ${list(overreach.unmeasured)}、沒有核對報告 ${overreach.noReport.length} 包`,
    `   ⓘ AI 推導的設計決定 ${derived.decisions.length} 個有記是哪一個${derived.decisions.length ? `(${derived.decisions.map((one) => `${one.pkg}「${one.decision.slice(0, 30)}」→${one.item ?? '沒指項'}${one.status ? ` ${one.status}` : ''}`).join('、')})` : ''}、只存個數的舊列 ${list(derived.unnamed)}${derived.unmeasured?.length ? `、${lostText(derived.unmeasured)}` : ''}`,
  ]
}

/** 寫入前 hook 擋下帳每一列的欄位(寫入者 = agent-token-readback.mjs;擋下 = 後五種相加)。 */
const PRE_TOOL_STOP_FIELDS = Object.freeze(['blocks', 'retried', 'switched', 'acted', 'rewordOnly', 'noReply', 'fresh'])
/** 「同一件事再送」的細分(寫入者 PRETOOL_RETRY_FIELDS;舊筆沒有 = 量不到):照改 / 只換寫法 / 讀不到兩份內容。 */
const PRE_TOOL_RETRY_FIELDS = Object.freeze(['fixed', 'reworded', 'unread'])
const PRE_TOOL_JUDGE_FIELDS = Object.freeze(['warranted', 'unwarranted'])
/**
 * 寫入前 hook 擋下帳的讀數(純函式;BL-501;只印,名單交 /knowledge-prune D2):每支擋了幾次、擋下後那一步做了什麼。
 * 重複記的同一份對話紀錄照 countLedgerReadings 只算一次;窗不明的那幾筆不加、只數筆數。這幾版裡有一段沒讀到(空檔,或整筆沒有對話紀錄)→ floor 列出來,
 * 次數只是下限(跟 versionStops 同一套判斷;BL-338)。
 * 判法:擋下後全都只回文字或沒回覆 = 'words'(沒有換到動作,判改判或降成提醒);過半是同一件事再送一次 = 'retried'(交付物有沒有變看 fixed / reworded);其餘 = 'acted'。
 * 誤擋只有下限:reworded = 再送時剝掉註解、空白、引號後內容沒變(只換寫法就放行 = 誤擋或繞過);改了內容的那幾次該不該擋,帳本不知道。沒有擋下紀錄 ≠ 沒擋過;guards(沒有 CI 那一份的動作守門)零紀錄不得當退場理由。
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#D2 — Dead & stale 「**寫入前 hook 先讀 `release:status` 防線健康「寫入前 hook 擋下帳」那一行**(DS repo 專用;從合回點紀錄算,不靠遙測):全都只回文字的 → 判改判或降成提醒;過半是同一件事再送的 → 逐次讀是修好重送還是誤擋;沒有擋下紀錄的不等於沒擋過,其中沒有 CI 那一份的動作守門不得據以退場」
 * registered = PreToolUse 登記的 hook 名(帶 .sh);guards = failure-class-registry hookActionGuards 的鍵。讀不到 → null。
 */
export function preToolStopReading({ merges, registered, guards }) {
  if (!Array.isArray(merges) || !Array.isArray(registered) || !Array.isArray(guards)) return null
  const readings = countLedgerReadings(merges)
  const tableOf = (reading) => (reading.kind === 'coordinator' ? merges[reading.merge]?.coordinator : merges[reading.merge]?.packages?.[reading.pkg])?.preToolStops
  const withTable = readings.filter((reading) => tableOf(reading) && typeof tableOf(reading) === 'object')
  if (!withTable.length) return { versions: [], rows: [], skipped: 0, floor: [], silent: { guards: [], others: [] }, notRun: { calls: 0, measured: 0, unmeasured: 0 } }
  const rows = new Map()
  const add = (table, sign) => {
    for (const [hook, row] of Object.entries(table ?? {})) {
      if (!rows.has(hook)) rows.set(hook, Object.fromEntries([...PRE_TOOL_STOP_FIELDS, ...PRE_TOOL_RETRY_FIELDS, ...PRE_TOOL_JUDGE_FIELDS].map((field) => [field, 0])))
      for (const field of [...PRE_TOOL_STOP_FIELDS, ...PRE_TOOL_RETRY_FIELDS, ...PRE_TOOL_JUDGE_FIELDS]) rows.get(hook)[field] += sign * (Number.isFinite(row?.[field]) ? row[field] : 0)
    }
  }
  const usable = withTable.filter((reading) => !reading.unclear)
  for (const reading of usable) { add(tableOf(reading), 1); for (const k of reading.minus) add(tableOf(readings[k]), -1) }
  // 沒啟動幾次(BL-894):同一套去重;某一筆量不到(沒有這一欄或 null)照數「量不到幾筆」,不當成 0
  const notRunAt = (reading) => (reading.kind === 'coordinator' ? merges[reading.merge]?.coordinator : merges[reading.merge]?.packages?.[reading.pkg])?.preToolNotRun
  const notRun = { calls: 0, measured: 0, unmeasured: 0 }
  for (const reading of usable) {
    const parts = [notRunAt(reading), ...reading.minus.map((k) => notRunAt(readings[k]))]
    if (parts.every((value) => Number.isInteger(value))) { notRun.measured += 1; notRun.calls += parts[0] - parts.slice(1).reduce((sum, value) => sum + value, 0) } else notRun.unmeasured += 1
  }
  const versions = [...new Set(withTable.map((reading) => reading.version))]
  const floor = [...readings.filter((reading) => versions.includes(reading.version) && reading.gap).map((reading) => merges[reading.merge].id), ...merges.filter((merge) => versions.includes(merge?.version) && merge.unmeasured?.transcript).map((merge) => merge.id)]
  const bare = (hook) => hook.replace(/\.(?:sh|mjs|js|py)$/, '')
  const verdictOf = (row) => (row.rewordOnly + row.noReply >= row.blocks ? 'words' : row.retried * 2 > row.blocks ? 'retried' : 'acted')
  const seen = [...rows].filter(([, row]) => row.blocks > 0).map(([hook, row]) => ({ hook, ...row, verdict: verdictOf(row), guard: guards.map(bare).includes(hook) })).sort((x, y) => y.blocks - x.blocks)
  const silent = registered.filter((hook) => !seen.some((row) => row.hook === bare(hook)))
  return {
    versions, rows: seen, skipped: withTable.length - usable.length, floor: [...new Set(floor)], notRun,
    silent: { guards: silent.filter((hook) => guards.includes(hook)).map(bare), others: silent.filter((hook) => !guards.includes(hook)).map(bare) },
  }
}
/** preToolStopReading → release:status 那一行(純函式)。 */
export function formatPreToolStopLine(reading) {
  if (!reading) return '   ⚠️ 寫入前 hook 擋下帳:量不到(合回點紀錄、hook 登記或動作守門名單讀不到)'
  if (!reading.versions.length) return '   ⚠️ 寫入前 hook 擋下帳:量不到(合回點紀錄沒有任何一筆帶 preToolStops)'
  const label = { words: '沒有換到動作 → 判改判或降成提醒', retried: '過半是同一件事再送一次 → 逐次讀', acted: '換到了動作' }
  const rows = reading.rows.map((row) => `${row.hook} ${row.blocks} 次(改做別的 ${row.acted}、換工具 ${row.switched}、同一件事再送 ${row.retried}${row.retried ? `〔照改 ${row.fixed}、只換寫法 ${row.reworded}、量不到 ${row.retried - row.fixed - row.reworded}〕` : ''}、只回文字或沒回覆 ${row.rewordOnly + row.noReply};該擋 ${row.warranted}、不該擋 ${row.unwarranted}(含繞過,分不出)、量不到 ${row.blocks - row.warranted - row.unwarranted};${label[row.verdict]})`)
  return `   ${reading.rows.some((row) => row.verdict !== 'acted') ? '⚠️' : 'ⓘ'} 寫入前 hook 擋下帳(${reading.versions.join('、')},交 /knowledge-prune D2):${rows.length ? rows.join(';') : '記到 0 次擋下'}`
    + `;沒有擋下紀錄(≠ 沒擋過)—— 動作守門 ${reading.silent.guards.length} 支(沒有 CI 那一份,不得據以退場)${reading.silent.guards.length ? `:${reading.silent.guards.join('、')}` : ''},另 ${reading.silent.others.length} 支(會擋的由 CI 重播同一支)${reading.skipped ? `;${reading.skipped} 筆窗不明沒加` : ''}${reading.floor.length ? `;次數是下限:合回點 ${reading.floor.join('、')} 有一段沒讀到` : ''};沒啟動 ${reading.notRun?.measured ? `${reading.notRun.calls} 次(${reading.notRun.measured} 筆讀得到${reading.notRun.unmeasured ? `、${reading.notRun.unmeasured} 筆量不到` : ''})` : '量不到'}`
}

/** 包名 goal-review 的每版覆蓋核對,在合回點紀錄裡讀到的模型(純函式)。ledger 讀不到 = null;這一版沒有那一包 = { found: false }。 */
export const GOAL_REVIEW_PACKAGE = 'goal-review'
/** 這一包只讀到核對那一支、實作花費沒讀到(純函式;分類裡的「產品類 0」因此不算數)。每版目標覆蓋核對那一包本來就只有核對者,不算沒讀到。 */
export const implementUnread = (pkg) => pkg?.roles?.implement === 0 && pkg.name !== GOAL_REVIEW_PACKAGE
/** 每版目標覆蓋核對那一段的發現 detail 結尾(BL-719):release:auto 停下時印的處理方式是「修好或點名」,這一段點名不算。 */
export const GOAL_REVIEW_LOCKED = '(點名不能放行,BL-719:只有重做核對、把接手項做完或寫上 user 原話同意延後才解)'
export function goalReviewRun(ledger, version) {
  if (!ledger || !Array.isArray(ledger.merges)) return null
  const packages = ledger.merges.filter((merge) => merge?.version === version).flatMap((merge) => (merge.packages || []).filter((pkg) => pkg?.name === GOAL_REVIEW_PACKAGE))
  if (!packages.length) return { found: false, models: [] }
  const models = [...new Set(packages.flatMap((pkg) => (Array.isArray(pkg.models) ? pkg.models : [])))].sort()
  return { found: true, models, measured: packages.every((pkg) => Array.isArray(pkg.models) && pkg.models.length) }
}

/** 擋下帳每一列的欄位(寫入者 = agent-token-readback.mjs summarizeStops)。 */
export const STOP_FIELDS = Object.freeze(['blocks', 'amended', 'acted', 'rewordOnly', 'noReply', 'fresh'])

/** 識別後面帶的時間段(agent-token-readback.mjs windowedId 寫的 `<識別>#<起>..<迄>`,空的 = 沒給)→ { base, own: true, since, end };沒帶 = { base, own: false }。 */
export function idWindow(id) {
  const found = /^(.+)#([^#]*?)\.\.([^#]*)$/u.exec(String(id))
  return found ? { base: found[1], own: true, since: found[2] || null, end: found[3] || null } : { base: String(id), own: false }
}
/** 兩段時間沒有重疊(頭尾相接也算沒有;端點判不出來 = NaN → 當成有重疊,不猜)。 */
export const spansApart = (a, b) => a.to <= b.from || b.to <= a.from
const spanMs = (at) => (typeof at === 'string' ? Date.parse(at) : Number.NaN)
/** 一筆讀數裡每個識別各蓋哪一段:自己帶的照自己的,沒帶的照那一筆合回點的窗(since 為 null = 從頭)。 */
export const spansOf = (ids, since, end) => ids.map((id) => {
  const window = idWindow(id)
  const from = window.own ? window.since : since
  return { base: window.base, own: window.own, from: from === null ? Number.NEGATIVE_INFINITY : spanMs(from), to: spanMs(window.own ? window.end ?? end : end) }
})

/**
 * 同一份對話紀錄的讀數不重複相加(純函式;BL-706;花費與擋下數共用這一支判斷,呼叫端:versionStops、governanceShare、checkLedger 的規格核對花費)。
 * 合回點紀錄每一筆的協調者讀數是 agent-token-readback.mjs --record 從主 session 的對話紀錄讀的,每包讀數是那幾支代理的紀錄;沒帶 --since 時
 * 是「從那份紀錄開頭累計到記帳當下」。同一份紀錄記了好幾筆再逐筆相加 = 重複算(0.1.0-beta.168 三個協調者工作階段記了 36 筆,
 * [M10] 印成擋 26 次、實際 6 次;舊判法花費遇重疊取最大一筆、擋下數逐筆相加,兩段判法不一致就是這個洞)。
 * M37 三問:(1) 要保證的性質:每一份紀錄的每一則回覆、每一次擋下在全部帳裡恰好算一次,算在記到它的那一版。
 * (2) 拿來判的值:每筆讀數的紀錄識別(協調者 = coordinator.session,主 session 的 id;每包 = agents,代理 id;識別有交集 = 同一份紀錄)
 *     與時間窗(coordinator.since 到 coordinator.until,沒有 until = 記帳時間 at;包跟同一筆協調者的窗,沒有協調者 = 窗不明)。
 * (3) 兩者何時分開:識別記錯(寫入者是工具、舊紀錄由 agent-token-readback.mjs --fill-sessions 從對話紀錄重算比對,不由人填)、
 *     兩次記帳之間紀錄被改寫 —— 本函式不處理;窗交錯、窗不明、前後兩筆之間有空檔(那一段沒被任何一筆讀到)—— 都標量不到,不當成 0;
 *     已知限制:since 只寫到秒、跟前一筆窗尾同一秒時算接上(下面判法第 3 種),同一秒內真的交錯也會被當成接上。
 * 判法(照記帳順序,跨版一起排;後一筆 r 與還在算的前一筆 p 識別有交集時):
 *   r 的窗包住 p(r.since 為空,或不晚於 p.since;而且 p 的識別都在 r 裡)→ p 被 r 取代,r 只算多出來的那段(值 = r − p);
 *     同一個工作階段因此等於取最後一筆、各工作階段再相加 —— 不是「全版取最大一筆」(那是下限,會把真的過半藏起來,M37 第八種形狀);
 *   r.since 等於 p 的窗尾;或 r.since 只寫到秒(沒有小數秒)、跟 p 的窗尾同一秒 → 接上,不重疊的增量,照加。實測(合回點紀錄):since 有的只寫到秒
 *     (b162-mp4、mp6、167-mp2 是前一筆的 at 去掉毫秒),有的帶毫秒(b162-mp3、167-mp3 等於前一筆的 at);只寫到秒的那三處重疊段都不到 1 秒,
 *     讀原始紀錄沒有回覆也沒有擋下(167-mp1 → mp2 那段有一行 queue-operation),所以同一秒算接上;since 帶小數秒的照毫秒比,早一毫秒就是交錯;
 *   r.since 之前那一刻沒有任何一筆讀到 → 空檔(例:162 mp10 的 until 16:01:00Z、mp11 的 since 17:52:14Z)→ gap = 理由:那一版每一支擋下帳與花費都量不到
 *    (空檔裡擋過哪一支、花了多少都沒看到,r 自己那一欄是 0 也不算數)。比的是「起點不晚於 r.since、而且沒被 r 包住」的前幾筆裡窗尾最晚的那一筆:
 *     被 r 包住的不能拿來比(它的窗尾在 r 裡面,拿它比就看不到 r 前面的空檔),起點比 r 還晚的也不能(它沒讀到 r 前面那一刻)(BL-338);
 *   協調者的 r 帶 since、前面卻沒有任何一筆讀過這份紀錄 → 開頭那一段沒讀到,也是空檔(BL-338)。真的從頭讀起的,寫入者把 since 記成空
 *    (agent-token-readback.mjs wholeSince);只查協調者:每包的窗是協調者的,帶 since 不代表那支代理更早就開始。
 *     已知限制:代理在 since 之前就開始、更早的合回點又沒記到它 → 它開頭那一段沒讀到,帳本沒有欄位看得出來;
 *   識別自己帶時間段的(idWindow;做那一包的、核對的那一台只算一段時間)→ 照那一段比,不用合回點的窗:每一段都不重疊 = 各算各的(中間沒人讀到的
 *     時間是別的工作,不算空檔);p 的每一段都被 r 同一支的某一段包住 = p 被 r 取代;只重疊一部分 = r 量不到;
 *   其餘(窗交錯、識別只有一部分在 r 裡、窗不明)→ r 量不到。判不出是哪一份紀錄的讀數(協調者沒有 session、包沒有 agents)也量不到。
 * 量不到(unclear / gap)的讀數之後被同一版的一筆包住 → 解除(那一版的合計 = 包住它的那一筆,重複的部分在減的時候扣回;包住它的那一筆沒蓋滿空檔
 * 的話,剩下的那一段由它自己的 gap 標);被別版包住 → 包住它的那一筆也量不到(值裡混了別版的那一段);一直沒被包住 → 留著。
 * 窗交錯(unclear)只在它真的帶值時才讓讀數量不到(那一欄是 0 → 不論怎麼重疊都是 0);空檔(gap)不看 r 帶不帶值(versionStops / governanceShare 判)。
 * 回傳每筆讀數 { merge, pkg, kind, version, ids, since, end, minus: [被它取代的讀數序號], unclear: 理由 | null, gap: 理由 | null };值 = 自己的值 − minus 各筆的值。
 */
export function countLedgerReadings(merges) {
  const readings = []
  ;(Array.isArray(merges) ? merges : []).forEach((merge, m) => {
    const coordinator = merge?.coordinator
    const since = coordinator ? coordinator.since ?? null : undefined
    const end = coordinator?.until ?? merge?.at ?? null
    if (coordinator) readings.push({ merge: m, pkg: null, kind: 'coordinator', version: merge?.version ?? null, ids: typeof coordinator.session === 'string' && coordinator.session ? [`session:${coordinator.session}`] : [], since, end })
    ;(merge?.packages || []).forEach((pkg, p) => readings.push({ merge: m, pkg: p, kind: 'package', version: merge?.version ?? null, ids: Array.isArray(pkg?.agents) ? [...new Set(pkg.agents.filter((id) => typeof id === 'string' && id).map((id) => `agent:${id}`))] : [], since, end }))
  })
  const ms = (at) => (typeof at === 'string' ? Date.parse(at) : Number.NaN)
  const within = (p, r) => p.ids.every((id) => r.ids.includes(id)) && ms(r.end) >= ms(p.end)
  // since 只寫到秒 = 時分秒後面沒有小數(合回點紀錄兩種都有,見上方判法第 3 種的實測)
  const secondsOnly = (at) => !/T\d{2}:\d{2}:\d{2}[.,]\d/u.test(at)
  const relation = (p, r) => {
    const pairs = p.spans.flatMap((a) => r.spans.filter((b) => b.base === a.base).map((b) => [a, b]))
    if (pairs.some(([a, b]) => a.own || b.own)) {
      if (pairs.every(([a, b]) => spansApart(a, b))) return 'apart'
      return p.spans.every((a) => r.spans.some((b) => b.base === a.base && b.from <= a.from && b.to >= a.to)) ? 'contains' : 'overlap'
    }
    if (r.since === null) return within(p, r) ? 'contains' : 'overlap'
    if (typeof r.since !== 'string' || !Number.isFinite(ms(r.since))) return 'overlap'
    const since = ms(r.since)
    const end = ms(p.end)
    // 接上:跟窗尾同一刻;since 只寫到秒時,跟窗尾同一秒也算(那三處實測不到 1 秒、沒有回覆也沒有擋下)。帶小數秒的照毫秒比 —— 早 800 毫秒就是交錯
    if (since === end || (secondsOnly(r.since) && since === Math.floor(end / 1000) * 1000)) return 'after'
    if (since > end) return 'gap'
    return typeof p.since === 'string' && since <= ms(p.since) && within(p, r) ? 'contains' : 'overlap'
  }
  for (const reading of readings) Object.defineProperty(reading, 'spans', { value: spansOf(reading.ids, reading.since, reading.end) })
  const live = []
  const nameOf = (p) => merges[p.merge]?.id ?? `第 ${p.merge + 1} 筆`
  readings.forEach((r, index) => {
    r.minus = []
    r.gap = null
    r.unclear = !r.ids.length ? '判不出是哪一份對話紀錄(協調者沒有 session、包沒有 agents)' : !Number.isFinite(ms(r.end)) ? '讀不到時間窗尾(until / at)' : null
    if (r.ids.length && Number.isFinite(ms(r.end))) {
      // r.since 之前那一刻有沒有人讀到:起點不晚於 r.since、沒被 r 包住的前幾筆裡窗尾最晚的那一筆(跟更早的增量比本來就在它們後面;跟它交錯就是交錯,不是空檔)
      let latest = null
      const startOf = (p) => (typeof p.since === 'string' && Number.isFinite(ms(p.since)) ? ms(p.since) : Number.NEGATIVE_INFINITY)
      for (const k of [...live]) {
        const p = readings[k]
        if (!p.spans.some((a) => r.spans.some((b) => b.base === a.base))) continue
        const rel = relation(p, r)
        if (rel === 'apart') continue
        if (rel !== 'contains' && !(startOf(p) > ms(r.since)) && (!latest || ms(p.end) > ms(latest.p.end))) latest = { p, rel }
        if (rel === 'after' || rel === 'gap') continue
        if (rel === 'overlap') { r.unclear ??= `與同一份紀錄的前一筆(合回點 ${nameOf(p)})時間窗交錯或窗不明`; continue }
        r.minus.push(k)
        live.splice(live.indexOf(k), 1)
        if ((p.unclear || p.gap) && p.version === r.version) { p.unclear = null; p.gap = null }
        else if (p.unclear || p.gap) r.unclear ??= `包住別版量不到的讀數(${p.version} 合回點 ${nameOf(p)}:${p.gap ?? p.unclear})`
      }
      if (latest?.rel === 'gap') r.gap = `同一份紀錄 ${latest.p.end} 到 ${r.since} 沒被任何一筆讀到(合回點 ${nameOf(latest.p)} 的窗尾到 ${nameOf(r)} 的 since 之間有空檔)`
      else if (!latest && r.kind === 'coordinator' && typeof r.since === 'string') r.gap = `同一份紀錄 ${r.since} 之前那一段沒被任何一筆讀到(合回點 ${nameOf(r)} 從中途讀起,前面沒有別筆讀過)`
    }
    live.push(index)
  })
  return readings
}

/** 讀數的擋下帳(協調者那一份或那一包的 stops;沒有 = undefined)。 */
const readingStops = (merges, reading) => (reading.kind === 'coordinator' ? merges[reading.merge]?.coordinator?.stops : merges[reading.merge]?.packages?.[reading.pkg]?.stops)

/** 本 repo 掛在 .claude/settings.json 的 hook 入口。 */
export const REPO_HOOK_ENTRY = 'run-provider-hook.mjs'
/** 工作階段的起點有沒有掛本 repo 的 hook(I/O):起點資料夾自己的 .claude/settings.json 裡有本 repo 的入口。資料夾已不在 = null(量不到)。 */
export function startLoadsHooks(cwd) {
  if (typeof cwd !== 'string' || !existsSync(cwd)) return null
  try { return readFileSync(join(cwd, '.claude/settings.json'), 'utf8').includes(REPO_HOOK_ENTRY) } catch { return false }
}
/** 工作階段起點 = 紀錄裡第一個 cwd(I/O;讀不到 = null)。 */
export function sessionStartFolder(sessionFile) {
  try {
    for (const line of readFileSync(sessionFile, 'utf8').split('\n')) if (line.includes('"cwd"')) { const cwd = JSON.parse(line).cwd; if (cwd) return cwd }
  } catch { /* 讀不到 = 量不到 */ }
  return null
}
/** 這個工作階段的主紀錄(I/O):~/.claude/projects/<起點>/<CLAUDE_CODE_SESSION_ID>.jsonl;沒有 = null。 */
export function currentSessionFile({ env = process.env, home = homedir() } = {}) {
  const id = String(env.CLAUDE_CODE_SESSION_ID ?? '')
  const root = join(home, '.claude/projects')
  if (!/^[0-9A-Za-z][\w.-]*$/.test(id) || !existsSync(root)) return null
  return readdirSync(root).map((name) => join(root, name, `${id}.jsonl`)).find((file) => existsSync(file)) ?? null
}
/** 載入判定(純函式):結束前檢查跑過(認得出本 repo 的那一支,或擋下帶本 repo 的 [stop:<id>] 標籤)= loaded;起點沒掛 = absent;起點有掛但還沒看到它跑、或起點讀不到 = unknown(量不到)。 */
export const hookLoadState = ({ start = null, stopRuns = 0 } = {}) => (stopRuns > 0 ? 'loaded' : start === false ? 'absent' : 'unknown')
/**
 * 合回點那一筆的主 session 有沒有載入本 repo 的 hook(純函式;G-05)。多 repo 的雲端工作階段開在各 checkout 的上一層,不讀各 repo 的 hook ——
 * 那一段的擋下 0 次是「沒有東西會擋」,不是「沒犯」。讀 contextCost.hookLoad(寫入者 agent-token-readback.mjs)。
 * 沒有這一欄的舊筆只在四個條件都成立時推定沒載入:有工具呼叫、hook 注入 0 字、除 SessionStart 外沒有任何 hook 延遲、擋下帳是空的;其餘 = unknown。
 */
export function hookLoadOf(merge) {
  const cost = merge?.contextCost
  if (!cost) return 'unknown'
  if (cost.hookLoad) return hookLoadState(cost.hookLoad)
  const others = Object.keys(cost.hookLatency?.byEvent ?? {}).filter((event) => !event.startsWith('SessionStart'))
  return cost.toolCalls > 0 && cost.hookContext?.chars === 0 && !others.length && !Object.keys(merge.coordinator?.stops ?? {}).length ? 'absent' : 'unknown'
}
/** 這一版沒載入 hook 的合回點 → release:status 那一行(純函式;沒有 = 不印)。 */
export function formatHookLoadLines(merges, version) {
  const absent = (merges ?? []).filter((merge) => merge?.version === version && hookLoadOf(merge) === 'absent').map((merge) => merge.id)
  return absent.length ? [`   ⚠️ 沒載入 hook 的合回點 ${absent.length} 筆(${absent.length > 2 ? `${absent[0]} … ${absent.at(-1)}` : absent.join('、')}):那幾段的「擋下 0 次」是沒有 hook 在跑,不是沒犯;要有 hook,用只接這一個 repo、不在 project 裡的新工作階段開工`] : []
}
/** 現在這個工作階段有沒有載入 hook(I/O;找不到紀錄 = null)。 */
export function readSessionHookLoad(options = {}) {
  const file = currentSessionFile(options)
  if (!file) return null
  const stopRuns = readFileSync(file, 'utf8').split('\n').filter((line) => line.includes('"stop_hook_summary"') && line.includes(REPO_HOOK_ENTRY)).length
  return { state: hookLoadState({ start: startLoadsHooks(sessionStartFolder(file)), stopRuns }), stopRuns }
}

/**
 * 一版的擋下帳(純函式;BL-706)。readings = countLedgerReadings(merges);這一版每筆加自己的擋下帳、減掉被它取代的那幾筆。
 * 回 null(這一版沒有任何一筆有擋下帳 = C1 之前的紀錄)或 { 檢查 id: { blocks, amended, acted, rewordOnly, noReply, fresh, unmeasured? } }:
 * 量不到的讀數(unclear)在哪幾支擋過(blocks > 0),那幾支就帶 unmeasured = 理由(值不可信,不當成 0、也不當成沒過半)。
 * 這一版有一筆讀數前面有空檔(gap)→ 每一列都帶 unmeasured,表本身也帶不列舉的 unmeasured = 理由:空檔裡擋過的那一支可能根本不在表上,
 * pooledStopReadings 往回加到這一版、碰到表上沒有的那一支也要停(沒觀察到 ≠ 沒發生,M37 第八種形狀)。
 * 這一版有一筆整筆沒有對話紀錄(unmeasured.transcript;BL-773)、或那個工作階段沒載入 hook(hookLoadOf)→ 同上。
 */
export function versionStops(merges, readings, version) {
  const own = readings.filter((reading) => reading.version === version)
  if (!own.some((reading) => { const table = readingStops(merges, reading); return table && typeof table === 'object' })) return null
  const out = {}
  const rowOf = (id) => out[id] ?? (out[id] = Object.fromEntries(STOP_FIELDS.map((field) => [field, 0])))
  const add = (table, sign) => {
    for (const [id, row] of Object.entries(table || {})) {
      const into = rowOf(id)
      for (const field of STOP_FIELDS) into[field] += sign * (Number.isFinite(row?.[field]) ? row[field] : 0)
    }
  }
  for (const reading of own) {
    add(readingStops(merges, reading), 1)
    for (const k of reading.minus) add(readingStops(merges, readings[k]), -1)
  }
  for (const reading of own.filter((item) => item.unclear)) {
    for (const [id, row] of Object.entries(readingStops(merges, reading) || {})) if ((Number.isFinite(row?.blocks) ? row.blocks : 0) > 0) rowOf(id).unmeasured ??= reading.unclear
  }
  // 整筆沒有對話紀錄(BL-773 --no-transcript)的合回點:那一段擋過什麼沒看到,跟空檔同一種量不到
  const blind = merges.find((merge) => merge?.version === version && merge.unmeasured?.transcript)
  const unhooked = merges.find((merge) => merge?.version === version && hookLoadOf(merge) === 'absent')
  const gap = own.find((item) => item.gap)?.gap ?? (blind ? `合回點 ${blind.id} 沒有對話紀錄(${blind.unmeasured.transcript})` : unhooked ? `合回點 ${unhooked.id} 的工作階段沒載入 hook` : undefined)
  if (gap) {
    for (const row of Object.values(out)) row.unmeasured ??= gap
    Object.defineProperty(out, 'unmeasured', { value: gap, enumerable: false })
  }
  return out
}

/**
 * 檢查的帳(純函式;BL-338、規劃 2.C;規則唯一住處 = rule-placement.md「檢查的帳」)。ledger = 合回點紀錄;version = 這一版;
 * backlogItems = 待辦正本 items(分「user 點名的治理」用;讀不到 = null);stopChecks = failure-class-registry.json stopChecks(誰判交付物、誰判回覆文字;
 * 沒登記的不當成判交付物)。回傳 { ok, versions, stops, untagged, reviews, skills, share, findings }。三種發現 + 量不到:
 *   - 判回覆文字的檢查(stopChecks[id].judges 不是 deliverable)這一版擋下 ≥ STOP_REWORD_SAMPLE_MIN 次而且只改說法過半 → stop-reword/<id>
 *   - 有出手、連續 ZERO_TRUE_BLOCK_VERSIONS 版零真擋(結束前檢查:每版都擋過、每次擋下後都只有文字;規格核對:每版都有核對、必修合計 0)→ zero-true-block/<id>
 *   - 這一版「其餘」佔比超過 caps(這一版的計畫,沒有就用 default)→ governance-share/<版號>;沒計畫也沒預設、或佔比算不出 → unmeasured/governance-share/<版號>
 *   - 擋下沒有標籤 → unmeasured/stop-untagged(量不到是哪一支)
 * 治理佔比:這一版各筆的新處理 token 分三份 —— 產品類(每包 split.product)/ user 點名的治理(那一包的 backlog 有 user 類項或 valueGate ①②③ 的項)/
 * 其餘(別的包、讀不到 BL 的包、協調者)。同一份對話紀錄記了好幾筆的,花費與擋下數都照 countLedgerReadings 只算一次(BL-706);
 * 派給協調者的代理花費不在紀錄裡 —— 讓「其餘」偏低,照實寫在 detail。
 */
export function checkLedger({ ledger, version, backlogItems = null, stopChecks = null }) {
  if (!ledger || !Array.isArray(ledger.merges)) return { ok: false, reason: `讀不到 ${MERGE_POINT_LEDGER}`, findings: [{ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/check-ledger`, detail: `檢查的帳:讀不到 ${MERGE_POINT_LEDGER}` }] }
  const versions = [...new Set(ledger.merges.map((merge) => merge?.version).filter(Boolean))]
  const byVersion = (v) => ledger.merges.filter((merge) => merge?.version === v)
  // 擋下數與花費共用同一支判斷(BL-706):同一份對話紀錄記了好幾筆只算一次
  const readings = countLedgerReadings(ledger.merges)
  const stopsOf = (v) => versionStops(ledger.merges, readings, v)
  // 規格核對 = rules/work-process.md「每一包」第 2 點的每包審查;每版一次的目標覆蓋核對(包名 GOAL_REVIEW_PACKAGE)「不是第 7 點說的
  // 每包審查輪數」(同檔「合回點」),它的派工也寫「你是…核對者」、roles.review 會是 1 —— 算進來會把「這一版只記到覆蓋核對那一包」
  // 讀成「規格核對有做、必修 0」(0.1.0-beta.163 / 164 兩版各只有它一包,連兩版零真擋的發現因此是假的;164 覆蓋核對 749f4083 指出)。
  // 同一包同一批代理在後面的合回點再記一次(0.1.0-beta.168 mp1 / mp4 的 apt 等,BL-706 同族):核對包數只數這一版最後那一筆,
  // 核對花費照 countLedgerReadings 減掉被取代的那一筆;必修數是協調者每個合回點各自判的,照舊逐筆加。
  const reviewsOf = (v) => {
    const pkgOf = (k) => ledger.merges[readings[k].merge]?.packages?.[readings[k].pkg]
    const own = readings.map((_, k) => k).filter((k) => readings[k].version === v && readings[k].kind === 'package' && pkgOf(k)?.name !== GOAL_REVIEW_PACKAGE)
    const superseded = new Set(own.flatMap((k) => readings[k].minus))
    // 有核對報告、花費沒帶(reviewUnmeasured;BL-279 G-14)= 核對過、花多少量不到:算進包數,花費另列幾包,不當成 0
    const costUnread = (k) => Boolean(pkgOf(k)?.reviewUnmeasured)
    const isReviewed = (k) => (pkgOf(k)?.roles?.review ?? 0) > 0 || costUnread(k)
    const live = own.filter((k) => isReviewed(k) && !superseded.has(k))
    const reviewed = own.filter(isReviewed).map(pkgOf)
    const reviewFresh = (k) => pkgOf(k)?.perRole?.review?.fresh ?? 0
    return {
      packages: own.length,
      reviewed: live.length,
      costUnread: live.filter(costUnread).length,
      requiredFixes: reviewed.every((pkg) => Number.isInteger(pkg.requiredFixes)) ? reviewed.reduce((sum, pkg) => sum + pkg.requiredFixes, 0) : null,
      fresh: (live.length > 0 && live.every(costUnread)) || own.some((k) => readings[k].gap || (readings[k].unclear && reviewFresh(k) > 0)) ? null : own.reduce((sum, k) => sum + reviewFresh(k) - readings[k].minus.reduce((minus, j) => minus + reviewFresh(j), 0), 0),
    }
  }
  const findings = []
  const current = version && versions.includes(version) ? version : null
  const stops = current ? stopsOf(current) : null
  const judgesOf = (id) => stopChecks?.[id]?.judges ?? null
  // 已退場(stopChecks[id].retiredIn = 從哪一版起不再擋下,例:降成提醒)→ 舊版的擋下帳不再點名它;沒登記的照判回覆文字算(fail-closed)
  const retiredIn = (id) => (typeof stopChecks?.[id]?.retiredIn === 'string' ? stopChecks[id].retiredIn : null)
  const untagged = stops?.untagged?.blocks ?? 0
  if (untagged) findings.push({ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/stop-untagged`, detail: `這一版結束前檢查擋下 ${untagged} 次沒有 [stop:<id>] 標籤 —— 量不到是哪一支(規劃 2.B 第 1 點:每次擋下帶標籤)` })
  const pooled = pooledStopReadings({ versions: current ? versions.slice(0, versions.indexOf(current) + 1) : versions, stopsOf, judgesOf, retiredIn })
  for (const reading of pooled) {
    if (reading.retiredIn) continue
    // 加到滿 10 次之前碰到量不到的那一版(BL-706:同一份紀錄的讀數判不出怎麼去重)→ 量不到,不當成樣本不足、也不當成沒過半
    if (reading.unmeasured) { findings.push({ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/stop-reword/${reading.id}`, detail: `結束前檢查 [${reading.id}] 只改說法的比例量不到:${reading.unmeasured.version} 的擋下帳 ${reading.unmeasured.reason}(${reading.versions.length ? `${reading.span} 擋 ${reading.blocks} 次之後就加不下去` : '從最新一版起就加不下去'})` }); continue }
    if (!reading.enough) continue
    // 過半 = 只改說法的次數 × 2 > 擋下次數(剛好一半不算)
    if (reading.rewordOnly * 2 > reading.blocks) {
      findings.push({ kind: 'stop-reword', key: `${FINDING_KEY_PREFIX}stop-reword/${reading.id}`, detail: `結束前檢查 [${reading.id}](${judgesOf(reading.id) ?? '沒有登記 judges'})${reading.span} 擋 ${reading.blocks} 次、只改說法 ${reading.rewordOnly} 次(${reading.percent}%,過半)—— 三選一:改成查交付物、放寬、移除` })
    }
  }
  // 連續 N 版零真擋:取到這一版為止最後 N 版;每一版都要讀得到、都有出手、真擋都是 0
  const window = current ? versions.slice(0, versions.indexOf(current) + 1).slice(-ZERO_TRUE_BLOCK_VERSIONS) : []
  if (window.length === ZERO_TRUE_BLOCK_VERSIONS) {
    const tables = window.map(stopsOf)
    if (tables.every(Boolean)) {
      for (const id of Object.keys(tables[tables.length - 1])) {
        if (id === 'untagged' || retiredIn(id)) continue
        // 量不到的那一列(BL-706)不判:值不可信,不能據以說零真擋
        if (tables.every((table) => table[id]?.blocks > 0 && !table[id].unmeasured && table[id].amended + table[id].acted === 0)) {
          findings.push({ kind: 'zero-true-block', key: `${FINDING_KEY_PREFIX}zero-true-block/${id}`, detail: `結束前檢查 [${id}] 連續 ${ZERO_TRUE_BLOCK_VERSIONS} 版有出手、零真擋(${window.map((v, index) => `${v} 擋 ${tables[index][id].blocks} 次`).join(';')})` })
        }
      }
    }
    const reviews = window.map(reviewsOf)
    if (reviews.every((item) => item.reviewed > 0 && item.requiredFixes === 0)) {
      findings.push({ kind: 'zero-true-block', key: `${FINDING_KEY_PREFIX}zero-true-block/spec-review`, detail: `規格核對連續 ${ZERO_TRUE_BLOCK_VERSIONS} 版有核對、必修合計 0(${window.map((v, index) => `${v} 核對 ${reviews[index].reviewed} 包`).join(';')})` })
    }
  }
  // 治理佔比
  const share = governanceShare({ merges: ledger.merges, version: current, backlogItems, readings })
  const caps = ledger.caps
  const plan = version ? caps?.versions?.[version] ?? null : null
  const limit = Number.isFinite(plan?.otherSharePercent) ? { percent: plan.otherSharePercent, from: `caps.versions["${version}"]` }
    : Number.isFinite(caps?.default?.otherSharePercent) ? { percent: caps.default.otherSharePercent, from: 'caps.default' } : null
  const shareKey = `${FINDING_KEY_PREFIX}governance-share/${version ?? 'unknown'}`
  const shareUnmeasured = `${FINDING_KEY_PREFIX}unmeasured/governance-share/${version ?? 'unknown'}`
  if (!version) findings.push({ kind: 'unmeasured', key: shareUnmeasured, detail: '治理佔比:這一版的版號讀不到' })
  else if (!share.ok) findings.push({ kind: 'unmeasured', key: shareUnmeasured, detail: `治理佔比量不到:${share.reason}` })
  else if (!limit) findings.push({ kind: 'unmeasured', key: shareUnmeasured, detail: `治理佔比 ${share.comparedPercent}%,但 ${MERGE_POINT_LEDGER} caps 沒有這一版的計畫值、也沒有預設上限 —— 量不到,不當成沒超${plan?.reason ? `(計畫寫:${plan.reason})` : ''}` })
  else if (share.comparedPercent > limit.percent) findings.push({ kind: 'governance-share', key: shareKey, detail: `這一版「不是 user 點名的治理」佔 ${share.comparedPercent}%${share.coordinatorLed ? '(主體由協調者自己做,協調者那一份分不出、沒算進來)' : ''},超過 ${limit.from} 的 ${limit.percent}%` })
  return {
    ok: true, version: current, versions, stops, pooled, untagged, stopChecksRead: Boolean(stopChecks),
    reviews: current ? reviewsOf(current) : null,
    skills: current ? versionSkills(byVersion(current)) : null,
    share, limit, plan, findings,
  }
}

/** 樣本夠、只改說法超過 STOP_REWORD_NOTICE_PERCENT(剛好等於不算;比原始次數,不比四捨五入後的百分比)、沒過半也沒退場 = 只印的提醒。 */
export const overNotice = (reading) => Boolean(reading?.enough && !reading.retiredIn && reading.rewordOnly * 100 > reading.blocks * STOP_REWORD_NOTICE_PERCENT && reading.rewordOnly * 2 <= reading.blocks)

/**
 * 判回覆文字的結束前檢查的讀數(純函式;rule-placement.md「檢查的帳」;BL-338,0.1.0-beta.167 holistic-review-167 S13)。versions = 由舊到新、到這一版為止
 *(這一版還沒有合回點紀錄 → 紀錄裡全部);從最新一版往前逐版加總,加到擋下 ≥ STOP_REWORD_SAMPLE_MIN 次為止 —— 單版樣本常年不滿 10 次,
 * 只看這一版的話這條規則永遠「樣本不足不判」(0.1.0-beta.162–165 的 M13 每版 2–7 次,連四版沒判;holistic-review-167 S13)。
 * 判交付物的不算;沒有擋下帳的版(C1 之前)跳過、不當成 0。加到滿之前碰到那一支量不到的一版(versionStops 那一列或整張表的 unmeasured,BL-706)→ 停在那裡、
 * unmeasured = { version, reason }(不當成樣本不足、也不當成沒過半;checkLedger 列一項量不到)。
 * 回傳每支 { id, versions, span, blocks, rewordOnly, percent, enough, retiredIn, unmeasured }。
 */
export function pooledStopReadings({ versions, stopsOf, judgesOf = () => null, retiredIn = () => null }) {
  const tables = [...versions].reverse().map((v) => [v, stopsOf(v)]).filter(([, table]) => table && typeof table === 'object')
  const ids = [...new Set(tables.flatMap(([, table]) => Object.keys(table)))].filter((id) => id !== 'untagged' && judgesOf(id) !== 'deliverable').sort()
  return ids.map((id) => {
    const used = []
    let blocks = 0
    let rewordOnly = 0
    let unmeasured = null
    for (const [v, table] of tables) {
      if (blocks >= STOP_REWORD_SAMPLE_MIN) break
      // 表上沒有這一支:那一版沒擋過它 —— 除非那一版有一段沒讀到(versionStops 的表本身帶 unmeasured)
      const row = table[id] ?? (table.unmeasured ? { unmeasured: table.unmeasured } : null)
      if (!row) continue
      if (row.unmeasured) { unmeasured = { version: v, reason: row.unmeasured }; break }
      used.push(v)
      blocks += Number.isFinite(row.blocks) ? row.blocks : 0
      rewordOnly += Number.isFinite(row.rewordOnly) ? row.rewordOnly : 0
    }
    const short = (v) => String(v).replace(/^0\.1\.0-beta\./u, '')
    const oldest = used[used.length - 1]
    const span = !used.length ? '紀錄裡沒有' : used.length === 1 ? `${used[0]} 這一版` : `${oldest} 到 ${short(used[0])} 共 ${used.length} 版合計`
    return { id, versions: used.reverse(), span, blocks, rewordOnly, percent: blocks ? Math.round((rewordOnly / blocks) * 100) : null, enough: !unmeasured && blocks >= STOP_REWORD_SAMPLE_MIN, retiredIn: retiredIn(id), unmeasured }
  })
}

/**
 * 一版的技能執行(純函式;BL-706 同族)。每筆合回點的 skills 是 --record 從整個時間窗讀的,同一份紀錄記好幾筆時同一次執行會重複出現 ——
 * 同一支技能、同一個開始時間(at)= 同一次執行,取最後記到的那一筆(它的花費是最新的累計)。
 */
export function uniqueSkillRuns(merges) {
  const runs = new Map()
  for (const merge of merges || []) for (const run of merge?.skills || []) runs.set(`${run?.skill}\u0000${run?.at}`, run)
  return [...runs.values()]
}

export function versionSkills(merges) {
  return uniqueSkillRuns(merges).reduce((sum, run) => ({ runs: sum.runs + 1, fresh: sum.fresh + (Number.isFinite(run?.fresh) ? run.fresh : 0) }), { runs: 0, fresh: 0 })
}

/**
 * 治理佔比(純函式;規劃 2.C「治理佔比怎麼算」)。merges = 合回點紀錄(可以是全部;version = 要算的那一版,省略 = 最後一筆的版);
 * readings = countLedgerReadings(merges)(省略就自己算);backlogItems = 待辦正本 items。
 * 每包:產品類 = split.product;其餘新處理 token 算「user 點名的治理」(backlog 有 user 類項或 valueGate ①②③)或「其餘」;協調者算「其餘」。
 * 這一版的包只有每版目標覆蓋核對(GOAL_REVIEW_PACKAGE)= 主體是協調者自己做的(hotfix;0.1.0-beta.163 / 164 / 166 三版都是):協調者那一份混著主體,
 * 分不出多少是治理 → coordinatorLed,跟上限比的是扣掉協調者的 comparedPercent,協調者另外印(BL-338;有別的包時協調者照算「其餘」)。
 * 同一份對話紀錄記了好幾筆:每筆只算比被它取代的那幾筆多出來的部分(countLedgerReadings;同一個工作階段 = 取最後一筆,各工作階段相加,BL-706)。
 * 讀不到(包沒有 split / backlog 欄、待辦讀不到、這一版 0 筆、帶值的讀數判不出怎麼去重、讀數前面有沒讀到的空檔)→ ok:false,不當成 0。
 */
export function governanceShare({ merges, backlogItems, version = undefined, readings = null }) {
  const all = Array.isArray(merges) ? merges : []
  const target = version === undefined ? all[all.length - 1]?.version : version
  const own = all.filter((merge) => merge?.version === target)
  if (!own.length) return { ok: false, reason: '這一版還沒有任何合回點紀錄' }
  if (!Array.isArray(backlogItems)) return { ok: false, reason: '待辦正本讀不到,分不出 user 點名的治理' }
  const counted = readings ?? countLedgerReadings(all)
  const items = new Map(backlogItems.map((item) => [item?.id, item]))
  const userNamed = (id) => { const item = items.get(id); return Boolean(item) && (['user-directed', 'user-decision'].includes(item.kind) || ['①', '②', '③'].includes(item.valueGate)) }
  const blind = []
  const noted = new Map()
  let product = 0
  let named = 0
  let other = 0
  let coordinatorFresh = 0
  const pkgOf = (reading) => all[reading.merge]?.packages?.[reading.pkg]
  const splitOf = (reading) => { const split = pkgOf(reading)?.split; return split && [split.product, split.tool, split.readOnly].every(Number.isFinite) ? split : null }
  const freshOf = (tokens) => (tokens && [tokens.input, tokens.output, tokens.cacheWrite].every(Number.isFinite) ? tokens.input + tokens.output + tokens.cacheWrite : null)
  const ownReadings = counted.filter((reading) => reading.version === target)
  for (const reading of ownReadings.filter((item) => item.kind === 'package')) {
    const pkg = pkgOf(reading)
    const split = splitOf(reading)
    // 帳本寫了補不回的理由(--usage-unmeasured;沒有花費,或只讀到核對者):同一個理由併成一句,仍是量不到
    if (pkg?.usageUnmeasured) { noted.set(pkg.usageUnmeasured, [...(noted.get(pkg.usageUnmeasured) ?? []), pkg.name]); continue }
    if (reading.gap) { blind.push(`${pkg?.name}(${reading.gap})`); continue }
    if (implementUnread(pkg)) { blind.push(`${pkg.name}(實作花費沒讀到)`); continue }
    if (!split) { blind.push(`${pkg?.name}(花費分類)`); continue }
    if (!Array.isArray(pkg.backlog)) { blind.push(`${pkg.name}(沒有 BL 編號欄,C1 之前的紀錄)`); continue }
    const minus = reading.minus.map((k) => splitOf(counted[k]))
    if (minus.some((item) => !item)) { blind.push(`${pkg.name}(被它取代的前一筆沒有花費分類)`); continue }
    if (reading.unclear && split.product + split.tool + split.readOnly > 0) { blind.push(`${pkg.name}(${reading.unclear})`); continue }
    const inc = (field) => split[field] - minus.reduce((sum, item) => sum + item[field], 0)
    product += inc('product')
    if (pkg.backlog.some(userNamed)) named += inc('tool') + inc('readOnly')
    else other += inc('tool') + inc('readOnly')
  }
  const coordinatorReadings = ownReadings.filter((item) => item.kind === 'coordinator')
  if (coordinatorReadings.length !== own.length || coordinatorReadings.some((reading) => freshOf(all[reading.merge].coordinator.tokens) === null)) blind.push('協調者(有一筆沒有讀回)')
  else for (const reading of coordinatorReadings) {
    const fresh = freshOf(all[reading.merge].coordinator.tokens)
    if (reading.gap) { blind.push(`協調者 ${all[reading.merge].id ?? `第 ${reading.merge + 1} 筆`}(${reading.gap})`); continue }
    if (reading.unclear && fresh > 0) { blind.push(`協調者 ${all[reading.merge].id ?? `第 ${reading.merge + 1} 筆`}(${reading.unclear})`); continue }
    const minus = reading.minus.map((k) => freshOf(all[counted[k].merge]?.coordinator?.tokens))
    if (minus.some((value) => value === null)) { blind.push(`協調者 ${all[reading.merge].id ?? `第 ${reading.merge + 1} 筆`}(被它取代的前一筆沒有讀回)`); continue }
    coordinatorFresh += fresh - minus.reduce((sum, value) => sum + value, 0)
  }
  for (const [reason, names] of noted) blind.push(`${names.length} 包次(${names.slice(0, 2).join('、')}${names.length > 2 ? ' 等' : ''}):${reason}`)
  if (blind.length) return { ok: false, reason: `量不到:${blind.join('、')}` }
  other += coordinatorFresh
  const total = product + named + other
  if (!total) return { ok: false, reason: '這一版的新處理 token 合計 0 —— 證明不了讀得到花費' }
  const pct = (value) => Math.round((value / total) * 1000) / 10
  const sessions = new Set(coordinatorReadings.flatMap((reading) => reading.ids)).size
  const superseded = coordinatorReadings.reduce((sum, reading) => sum + reading.minus.length, 0)
  const coordinatorLed = own.every((merge) => (merge.packages ?? []).every((pkg) => pkg?.name === GOAL_REVIEW_PACKAGE))
  return { ok: true, total, product, named, other, coordinatorFresh, coordinatorLed, productPercent: pct(product), namedPercent: pct(named), otherPercent: pct(other), comparedPercent: pct(coordinatorLed ? other - coordinatorFresh : other), coordinatorSessions: sessions, coordinatorSuperseded: superseded, coordinatorAgents: own.reduce((sum, merge) => sum + (merge.coordinatorAgents?.length ?? 0), 0) }
}

/**
 * 防線健康的每一項發現 → { kind, key, detail, trackedBy }(純函式;BL-313 閉合)。trackedBy = 未結待辦的 evidence 裡有一條整條等於鍵的
 * id 陣列(openItemsNaming;舊的「提到檔名 / job 名就算」已撤,2026-12-07);待辦讀不到 = null。defenseMergeStop 依它判停。
 * 鍵的寫法:defense-health/<種類>/<對象>。零捕獲與 CI 時間餘裕的鍵不帶數字(會隨 CI 讀數漂,放 detail;BL-348);
 * 凍結名單 /<名單>/<長度>、合回點缺紀錄 /<classifyMergePoints 的 reading> 的讀數留在鍵裡:讀數一變,舊的點名就對不上、再停一次 ——
 * 這就是點名的到期(2026-12-07 規格核對非必修 1)。
 */
/**
 * 凍結名單變長的鍵。同一個長度 origin/main 的待辦早就點名過(以前長到這個數、縮回去、這次又長到同一個數)→ 鍵多帶這一版的版號,
 * 舊的點名對不上,要重新點名(G-26:167 以前同一個數第二次出現會被舊點名蓋掉)。
 */
const BACKLOG_ITEMS_FILE = 'governance/backlog/items.json'
export function listGrowthKey({ list, now }, { baseItems = [], version = null } = {}) {
  const key = `${FINDING_KEY_PREFIX}list-growth/${list}/${now}`
  const named = (baseItems ?? []).some((item) => (item?.evidence ?? []).some((line) => typeof line === 'string' && line.trim() === key))
  return named ? `${key}/${version ?? 'again'}` : key
}

export function defenseFindings(health, backlogItems) {
  const findings = []
  // untrackable(BL-719,只給每版目標覆蓋核對那一段):點名不能放行 —— trackedBy 固定是空陣列(待辦讀不到照舊是 null)
  const push = (kind, key, detail, legacyNeedle = null, untrackable = false) => findings.push({ kind, key, detail, legacyNeedle, ...(untrackable ? { untrackable: true } : {}) })
  const U = (subject) => `${FINDING_KEY_PREFIX}unmeasured/${subject}`
  if (!health || typeof health !== 'object') { push('unmeasured', U('all'), '防線健康整段沒有讀回') }
  else {
    if (health.error) push('unmeasured', U('all'), health.error)
    const schedules = health.schedules
    if (!schedules) push('unmeasured', U('schedules'), '排程監看沒有讀回')
    else {
      for (const item of schedules.escalated || []) push('schedule-escalated', `${FINDING_KEY_PREFIX}schedule/${item.file}`, `排程 ${item.file} 連續${item.lowerBound ? '至少' : ''} ${item.streak} 次沒綠`, item.file)
      for (const item of schedules.escalated || []) for (const cause of item.causes || []) push('schedule-cause', `${FINDING_KEY_PREFIX}schedule-cause/${item.file}/${cause}`, `排程 ${item.file} 連續${item.lowerBound ? '至少' : ''} ${item.streak} 次沒綠,最近一次${cause === 'unreadable' ? '紅在哪讀不到' : cause === 'no-job' ? '沒有任何 job 跑起來' : `紅在 ${cause}`}`)
      for (const item of schedules.unmeasured || []) push('unmeasured', U(item.file), `排程 ${item.file}:${item.reason}`)
    }
    for (const item of health.shouldFire || []) {
      if (item.verdict === 'never-succeeded') push('never-succeeded', `${FINDING_KEY_PREFIX}never-succeeded/${item.file}`, `${item.file} 該出手 ${item.shouldFire} 次、成功 0 次`, item.file)
      else if (item.verdict === 'unmeasured') push('unmeasured', U(item.file), `${item.file} 該出手 vs 成功:${item.reason || '讀不到'}`)
    }
    if (!health.falseReds?.ok) push('unmeasured', U('false-reds'), `假紅:${health.falseReds?.reason || '沒有讀回'}`)
    else for (const family of health.falseReds.families || []) push('false-red', `${FINDING_KEY_PREFIX}false-red/${jobFamily(family.job)}`, `假紅 ${family.job}:${family.count} 次`, jobFamily(family.job))
    if (!health.zeroCatch?.ok) push('unmeasured', U('zero-catch'), `零捕獲:${health.zeroCatch?.reason || '沒有讀回'}`)
    else if (health.zeroCatch.candidates?.length) push('zero-catch', `${FINDING_KEY_PREFIX}zero-catch`, `零捕獲退場候選 ${health.zeroCatch.candidates.length} 步(交 /knowledge-prune 判)`)
    // 檢查重疊(BL-420):候選一個 A 一項(鍵 = A 的步驟鍵,讀數放 detail,同 BL-348);量不到同樣要點名;排程有幾支讀不到另一項量不到
    const overlap = health.overlap
    if (overlap !== undefined) {
      if (overlap?.state !== 'measured') push('unmeasured', U('overlap'), `檢查重疊:${overlap?.reason || '沒有讀回'}`)
      else {
        const byA = new Map()
        for (const pair of overlap.candidates || []) byA.set(pair.a, [...(byA.get(pair.a) || []), pair])
        for (const [a, pairs] of byA) push('overlap', `${FINDING_KEY_PREFIX}overlap/${a}`, `檢查重疊候選:${a} 新抓到時 ${pairs.map((pair) => `${pair.b}(a=${pair.together} b=${pair.onlyA} c=${pair.onlyB} 看不到=${pair.blind})`).join('、')} 也新抓到,A 從沒單獨紅過 —— 交 /knowledge-prune D1 檢查版判合併或退場(突變確認:${pairs[0].mutantSource?.state === 'importable' ? '可跨跑' : '量不到'})`)
        if (overlap.scheduledUnread?.length) push('unmeasured', U('overlap/scheduled'), `檢查重疊的排程讀不到:${overlap.scheduledUnread.join('、')}`)
      }
    }
    // 這一版的知識整理(BL-1573):鍵帶版號,跟「整理 goals」「180 天全盤」是不同的到期原因
    const releasePrune = health.releasePrune
    if (releasePrune?.state === 'due') push('skill-due', `${FINDING_KEY_PREFIX}skill-due/knowledge-prune/release-${health.releasePruneVersion}`, `/knowledge-prune 該跑(推最後一輪前):${releasePrune.reason}`)
    else if (releasePrune?.state === 'unmeasured') push('unmeasured', U('knowledge-prune/release'), `/knowledge-prune(推最後一輪前):${releasePrune.reason}`)
    for (const item of health.aiSkills || []) {
      const skill = String(item.skill).replace(/^\//, '')
      if (item.state === 'due') push('skill-due', `${FINDING_KEY_PREFIX}skill-due/${skill}`, `/${skill} 到期:${item.reason}`)
      else if (item.state === 'unmeasured') push('unmeasured', U(skill), `/${skill}:${item.reason}`)
    }
    if (!Array.isArray(health.humanReviews)) push('unmeasured', U('human-reviews'), '人為觸發(該由人看)沒有讀回')
    for (const item of health.humanReviews || []) {
      // AI 執行的列(chained / runBy 'ai')不叫「該由人看」(trig2c N5);鍵用 skill-due,一樣要執行紀錄或未結待辦點名
      if (item.state === 'due' && (item.chainedTo || item.runBy === 'ai')) push('skill-due', `${FINDING_KEY_PREFIX}skill-due/${item.skill}`, `/${item.skill} 該跑(AI 執行${item.chainedTo ? `;跟著 /${item.chainedTo}` : ''}):${item.reason}`)
      else if (item.state === 'due') push('human-due', `${FINDING_KEY_PREFIX}human-due/${item.skill}`, `/${item.skill} 該由人看:${item.reason}`)
      else if (item.state === 'unmeasured') push('unmeasured', U(`human/${item.skill}`), `/${item.skill}:${item.reason}`)
    }
    const lists = health.frozenLists
    if (!Array.isArray(lists)) push('unmeasured', U('frozen-lists'), '凍結名單沒有讀回')
    for (const list of lists || []) {
      if (!list.ok) push('unmeasured', U('frozen-lists'), list.reason)
      for (const item of list.grew || []) push('list-growth', listGrowthKey(item, health.listNamings), `凍結名單 ${item.file} 的 ${item.list} 變長:${item.before} → ${item.now}`)
    }
    // 目標缺口表(BL-341 規劃 2.0):讀不到 = 量不到;這一版沒有覆蓋核對紀錄 → goal-review/version-<版號>(版號讀不到 = 量不到,不當成有做)
    // BL-719:這一段每一項都點名不能放行(檔頭「例外(BL-719)」);基準 / 逐句判定 / 缺口接手項三種新發現的鍵見檔頭「每版目標覆蓋核對綁最終 head」
    const goal = health.goalCoverage
    if (goal !== undefined) {
      const G = (kind, key, detail) => push(kind, key, `${detail}${GOAL_REVIEW_LOCKED}`, null, true)
      const P = `${FINDING_KEY_PREFIX}goal-review/`
      if (!goal?.ok) G('unmeasured', U('goal-coverage'), `目標缺口表:${goal?.reason || '沒有讀回'}`)
      else if (!goal.version) G('unmeasured', U('goal-review'), '這一版的版號讀不到,判不了每版覆蓋核對做了沒(不當成有做)')
      else {
        const v = goal.version
        if (goal.reviewDue) G('goal-review', `${P}version-${v}`, `目標缺口表最近一次覆蓋核對是 ${goal.reviewVersion ?? '(沒有)'},這一版 ${v} 還沒做 —— 推最後一輪前派一位沒參與這一版規劃的模型跑,包名 goal-review,結果寫回 review 與 gaps`)
        else {
          if (goal.reviewerRun !== undefined) {
            // 核對跑過的證據(BL-341 規劃 2.0 第 4 列;C2):review 欄是自己填的,要對得到合回點紀錄裡那一包;模型不比(BL-753 ①)
            const run = goal.reviewerRun
            if (!run) G('unmeasured', U(`goal-review-model/${v}`), `每版覆蓋核對跑過的證據:讀不到 ${MERGE_POINT_LEDGER}`)
            else if (!run.found) G('unmeasured', U(`goal-review-model/${v}`), `每版覆蓋核對跑過的證據:${MERGE_POINT_LEDGER} 這一版沒有包名 ${GOAL_REVIEW_PACKAGE} 的一包(核對跑完照合回點記一筆,--packages 帶 ${GOAL_REVIEW_PACKAGE})—— review 欄是自己填的,證明不了核對真的跑過`)
          }
          // BL-719 (1):核對的基準要包含這一版每一包的合回 merge commit
          const reviewBase = goal.reviewBase
          if (reviewBase !== undefined) {
            const redo = '最後一包合回後由一位沒參與這一版規劃的模型在最終 head 重做,review.base 寫那個 commit 的 40 碼'
            const short = String(reviewBase?.base ?? '').slice(0, 12)
            if (!reviewBase?.ok) G('unmeasured', U(`goal-review-base/${v}`), `每版覆蓋核對的基準:${reviewBase?.reason || '沒有讀回'} —— 證明不了核對看過最終 head`)
            else if (reviewBase.state === 'missing') G('goal-review', `${P}stale-${v}`, `每版覆蓋核對沒有寫基準 commit(review.base)—— 舊格式的紀錄證明不了核對看過最後一包合回後的 head;${redo}`)
            else if (reviewBase.state === 'malformed') G('goal-review', `${P}stale-${v}`, `每版覆蓋核對的基準「${reviewBase.base}」不是 40 碼 commit;${redo}`)
            else if (reviewBase.state === 'unknown-commit') G('goal-review', `${P}stale-${v}`, `每版覆蓋核對的基準 ${short} 在這份 repo 找不到;${redo}`)
            else if (reviewBase.state === 'not-ancestor') G('goal-review', `${P}stale-${v}`, `每版覆蓋核對的基準 ${short} 不在這條分支的歷史上(核對的不是這一條);${redo}`)
            else if (reviewBase.outstanding?.length) {
              const shown = reviewBase.outstanding.slice(0, 3).map((entry) => `${entry.sha.slice(0, 9)} ${entry.subject}`.trim()).join('、')
              G('goal-review', `${P}stale-${v}`, `每版覆蓋核對的基準 ${short} 之後又合進 ${reviewBase.outstanding.length} 個合回 merge commit(最新:${shown}${reviewBase.outstanding.length > 3 ? ' …' : ''})—— 核對沒看過它們;${redo}`)
            }
          }
          // BL-719 (2) 前半:每句現行目標在最後那次核對判「滿足」,判部分 / 違反的指到這一版已 done 的項
          const verdicts = goal.verdicts
          if (verdicts !== undefined) {
            if (!verdicts?.ok) G('unmeasured', U(`goal-review-verdicts/${v}`), `每版覆蓋核對的逐句判定:${verdicts?.reason || '沒有讀回'}`)
            else if (verdicts.format === 'old') G('goal-review', `${P}verdicts-${v}`, `每版覆蓋核對沒有逐句判定(review.verdicts)—— 舊格式,證明不了 ${verdicts.active} 句現行目標都判過、都達標;重做時每句寫一列 { goal, verdict, items }`)
            else {
              if (verdicts.malformed?.length) G('goal-review', `${P}verdicts-${v}`, `逐句判定格式不對:${verdicts.malformed.join(';')}`)
              for (const row of verdicts.unmet || []) G('goal-review', `${P}unmet-${v}/${row.goal}`, `目標 ${row.goal}:${row.reason} —— 這一句沒達標就不合併(做完指到的項,或重做核對)`)
            }
          }
        }
        // BL-719 (2) 後半:缺口表每一列的接手項這一版 done,或 user 原話同意延後(缺口是 HEAD 的現況,不論核對做了沒都判)
        const handover = goal.gapHandover
        if (handover !== undefined) {
          if (!handover?.ok) G('unmeasured', U(`goal-review-gaps/${v}`), `缺口接手項:${handover?.reason || '沒有讀回'}`)
          else for (const row of handover.open || []) G('goal-review', `${P}gap-${v}/${row.gap}`, `缺口 ${row.gap}${row.block ? `(${row.block})` : ''}的接手項沒有這一版做完、也沒有 user 原話同意延後:${row.problems.map((problem) => `${problem.id} ${problem.state}`).join(';')}`)
        }
      }
    }
    // 目標句自己整理(2026-12-15):超過上限 → /knowledge-prune 整理 goals 到期;拿掉一列 / 調高上限 → 要點名
    const goals = goal?.ok ? goal.goals : undefined
    if (goals !== undefined) {
      if (!goals?.ok) push('unmeasured', U('goals'), `目標句:${goals?.reason || '沒有讀回'}`)
      else {
        if (goals.over) push('skill-due', `${FINDING_KEY_PREFIX}skill-due/knowledge-prune/goals-${goals.active}`, `/knowledge-prune 該跑(整理 goals):現行 ${goals.active} 句超過上限 ${goals.limit}(重複的併、推翻或收窄的標 supersededBy,兩兩相容寫進 review.answers.D)`)
        for (const id of goals.removed ?? []) push('goal-removed', `${FINDING_KEY_PREFIX}goal-removed/${id}`, `目標句 ${id} 從 goals 拿掉了 —— 不刪,被新的一句推翻或收窄就標 supersededBy`)
        if (goals.limitRaised) push('goal-limit-raised', `${FINDING_KEY_PREFIX}goal-limit-raised/${goals.limitRaised.now}`, `goalLimit 從 ${goals.limitRaised.before} 調高到 ${goals.limitRaised.now} —— 先整理 goals(/knowledge-prune),真的要調高要點名理由`)
      }
    }
    // 每版目標覆蓋核對(C)題的讀數(holistic §5):包 × 目標表這一版有合回點卻沒有 → 量不到;有包的使用端欄量不到 → 點名
    const align = health.alignment
    if (align !== undefined) {
      const version = align.version
      if (align.tableMissing === null) push('unmeasured', U(`alignments/${version ?? 'unknown'}`), `包 × 目標表:讀不到 ${MERGE_POINT_LEDGER}`)
      else if (align.tableMissing) push('unmeasured', U(`alignments/${version}`), `包 × 目標表:這一版有合回點,${MERGE_POINT_LEDGER} 卻沒有 alignments(merge-point --apply 寫)`)
      if (align.table?.consumerUnmeasured?.length) push('consumer-impact-unmeasured', `${FINDING_KEY_PREFIX}consumer-impact-unmeasured/${version}`, `使用端欄量不到 ${align.table.consumerUnmeasured.length} 包(${align.table.consumerUnmeasured.join('、')};收據豁免,改到哪些檔量不到)`)
      // BL-862:鍵不帶件數 —— 點名本來就不算,件數變了也不用換鍵
      const waiting = align.table ? align.table.shown.notYet.length + align.table.shown.unstated.length : 0
      const { unregistered = [] } = align
      if (unregistered === null) push('unmeasured', U(`derived-lines/${version}`), '規格新寫的 AI 推導讀不到(git diff),不知道有沒有漏登')
      else if (unregistered.length) push('derived-shown', `${FINDING_KEY_PREFIX}derived-lines/${version}`, `規格新寫的 AI 推導 ${unregistered.length} 句沒有登記使用者看過沒有(逐句與怎麼清見上面那幾行)${DERIVED_SHOWN_LOCKED}`, null, true)
      if (waiting) push('derived-shown', `${FINDING_KEY_PREFIX}derived-shown/${version}`, `AI 推的畫面還沒給使用者看過 ${waiting} 件(逐件與怎麼清見上面「AI 推的畫面」那幾行)${DERIVED_SHOWN_LOCKED}`, null, true)
    }
    // 檢查的帳(BL-338;C2):三種發現 + 量不到
    if (health.checkLedger !== undefined) for (const item of health.checkLedger?.findings || [{ kind: 'unmeasured', key: U('check-ledger'), detail: '檢查的帳沒有讀回' }]) push(item.kind, item.key, item.detail)
    const merges = health.mergePoints
    if (!merges?.ok) push('unmeasured', U(`merge-points/${merges?.reading || 'unread'}`), merges?.reason || '合回點紀錄沒有讀回')
    for (const item of merges?.findings || []) push(item.kind, item.key, item.detail)
    if (health.frozenListDue !== undefined) {
      if (!health.frozenListDue) push('unmeasured', U('frozen-list-due'), '凍結名單的到期宣告(failure-class-registry.json frozenListDue)沒有讀回')
      else {
        for (const item of health.frozenListDue.expired) push('frozen-list-due', item.key, `凍結名單 ${item.id} 到期日 ${item.expires} 已過(還沒清完也沒寫新理由延期)`)
        if (health.frozenListDue.unmeasured?.length) push('unmeasured', U('frozen-list-length'), `凍結名單量不到長度:${health.frozenListDue.unmeasured.join('、')}`)
      }
    }
    // 失效類別 × 儀器(G8):protected 類沒有會紅的防線、或整張表讀不到(鍵 = lib/failure-class-coverage.mjs failureClassFindings)
    if (health.failureClasses !== undefined) for (const item of failureClassFindings(health.failureClasses)) push(item.kind, item.key, item.detail)
    if (health.checkTotal !== undefined) for (const item of checkTotalFindings(health.checkTotal)) push(item.kind, item.key, item.detail)
    if (health.protections !== undefined) for (const item of protectionFindings(health.protections)) push(item.kind, item.key, item.detail)
    for (const item of governanceCostFindings(health)) push(item.kind, item.key, item.detail)
    const headroom = health.ciHeadroom
    if (headroom !== undefined) {
      if (!headroom?.ok) push('unmeasured', U('ci-headroom'), `CI 時間餘裕:${headroom?.reason || '沒有讀回'}`)
      else {
        const names = [...new Set([...(headroom.near || []).map((job) => job.name), ...(headroom.trend?.flagged || []).map((job) => job.name)])]
        if (names.length) push('ci-headroom', `${FINDING_KEY_PREFIX}ci-headroom`, `CI 時間餘裕 ${names.length} 個 job 逼近或會碰到 timeout(例 ${names.slice(0, 3).join('、')})`)
      }
    }
  }
  const seen = new Set()
  return findings.filter((item) => (seen.has(item.key) ? false : seen.add(item.key))).map(({ legacyNeedle, ...item }) => ({
    ...item,
    trackedBy: Array.isArray(backlogItems) ? (item.untrackable ? [] : openItemsNaming(backlogItems, item.key).sort()) : null,
  }))
}

/**
 * 合併前要不要停(rule-placement.md「觸發層級」:T3「升級成必處理」+ 防線健康的每一種發現都要有人點名;BL-279 (5) / BL-313):
 * health.findings(defenseFindings 的結果)裡任何一項沒有未結待辦點名(trackedBy 是空陣列)→ 停並列出鍵;待辦讀不到(trackedBy null)
 * 也停 —— 證明不了有人在處理,不放行(2026-12-07 起;之前「量不到不停」讓量不到、假紅、零捕獲、技能到期、該由人看全部只印)。
 * 沒有 findings 欄位(舊形狀的呼叫)= 防線健康沒有完整讀回 → 停。純函式;release-orchestrator 合併前呼叫它,判定表在 test-defense-health.mjs。
 * 回傳的 workflows / schedules / neverSucceeded 是給人看的舊欄位(排程與 workflow_run 兩種),findings 是全部未點名的發現。
 */
export function defenseMergeStop(health) {
  if (!health || typeof health !== 'object' || !Array.isArray(health.findings)) {
    const reason = health?.error || '防線健康沒有完整讀回(沒有 findings)'
    return { stop: true, workflows: [], schedules: [], neverSucceeded: [], findings: [{ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/all`, detail: reason, trackedBy: null }] }
  }
  const untracked = health.findings.filter((item) => !(Array.isArray(item.trackedBy) && item.trackedBy.length))
  const fileOf = (item) => item.key.slice(item.key.indexOf('/', FINDING_KEY_PREFIX.length) + 1)
  const schedules = untracked.filter((item) => item.kind === 'schedule-escalated').map(fileOf).sort()
  const neverSucceeded = untracked.filter((item) => item.kind === 'never-succeeded').map(fileOf).sort()
  return { stop: untracked.length > 0, workflows: [...new Set([...schedules, ...neverSucceeded])].sort(), schedules, neverSucceeded, findings: untracked }
}

/** 合回點紀錄;讀不到 = null。 */
export function readMergePointLedger(root) {
  try { return JSON.parse(readFileSync(join(root, MERGE_POINT_LEDGER), 'utf8')) } catch { return null }
}

/**
 * 假紅按病根歸族(BL-276):同一個 run 重跑後綠了 = 前一次失敗的 job 是假紅(同一份內容、沒改東西就過)。
 * 族 = job 名;trackedBy(提到那個 job 名的未結待辦)只是顯示欄位,readDefenseHealth 最後改成停點的判法:evidence 有一條整條等於
 * defense-health/false-red/<job 名> 才算有人在處理(openItemsNaming),沒有 = 未歸族(要開一項或併入既有一族)。
 * attempts = [{ runId, attempt, url, failedJobs: [名] }]。純函式。
 */
export function groupFalseReds({ attempts, backlogItems }) {
  const families = new Map()
  for (const attempt of attempts || []) {
    for (const job of new Set(attempt.failedJobs || [])) {
      const family = families.get(job) || { job, count: 0, runs: [] }
      family.count += 1
      family.runs.push({ runId: attempt.runId, attempt: attempt.attempt, url: attempt.url || null })
      families.set(job, family)
    }
  }
  return [...families.values()]
    .map((family) => ({ ...family, trackedBy: backlogItems ? openItemsMentioning(backlogItems, jobFamily(family.job)) : null }))
    .sort((a, b) => b.count - a.count || a.job.localeCompare(b.job))
}

/**
 * 修正 commit:標題任一處有英文 fix 這個字(fix / fixes / fixed / fix: / fix(…))或中文「修」。純函式。
 * 本 repo 的標題慣例是「BL-編號:…」開頭(例「BL-279:本機照 CI 跑抓到的四紅修掉」「cui 規格核對必修 3 條」),
 * 只認開頭的舊寫法在現行標題下 0 命中(2026-12-07 規格核對:eae977678..HEAD 68 個 commit 命中 0、含「修」18 個)。
 * 寧可多列:多認一個 = 多一次提醒,少認 = 這道防線永遠不出手。
 */
export const isFixCommit = (subject) => /(?:^|[^a-z])fix(?:e[sd])?(?![a-z])|修/i.test(String(subject ?? ''))
/** 「這條分支做過相似 bug 掃描」的紀錄 = commit 訊息裡獨立一行 `Similar-Bugs-Scan: <範圍與結果>`(不認提到技能名的子字串)。純函式。 */
export const SIMILAR_BUGS_SCAN_TRAILER = 'Similar-Bugs-Scan'
export const recordsSimilarBugsScan = (message) => new RegExp(String.raw`^${SIMILAR_BUGS_SCAN_TRAILER}:[ \t]*\S`, 'm').test(String(message ?? ''))

/** 「這一版的知識整理(D1、D4)做過」的紀錄 = 這條分支 commit 訊息裡獨立一行 `Prune-Release: <版號>`(寫法住 knowledge-prune 的 phase5-report-template.md「prune commit 訊息」)。純函式。 */
export const PRUNE_RELEASE_TRAILER = 'Prune-Release'
export const recordsReleasePrune = (message, version) => String(message ?? '').split('\n').some((line) => new RegExp(String.raw`^${PRUNE_RELEASE_TRAILER}:[ \t]*(\S+)[ \t]*$`).exec(line)?.[1] === version)
/** 這一版做完、有使用者原話的項(要整理的清單):done、doneRef 是這一版或排在這一版(合回途中 doneRef 還是 commit),而且 source 有 quote。純函式。 */
export const releaseQuotedDone = (items, version) => items
  .filter((item) => item?.status === 'done' && (item.doneRef === version || (!/^\d+\.\d+\.\d+/.test(String(item.doneRef ?? '')) && scheduledVersionLabel(item) === version)) && (Array.isArray(item.source) ? item.source : [item.source]).some((entry) => String(entry?.quote ?? '').trim()))
  .map((item) => item.id).sort()
/**
 * 推最後一輪前的知識整理做了沒(BL-1573)。不只看有沒有那一行:整理那個 commit 當時的待辦正本裡還沒做完的項,整理看不到它,之後做完的照列。
 * log = `git log --format=%H%x1f%B%x1e origin/main..HEAD` 的輸出(null = 讀不到);itemsAt(sha) = 那個 commit 的 items 陣列,讀不到回 null。
 * 回 { state: 'ok' | 'due' | 'unmeasured', reason };讀不到一律 unmeasured,不當成做過。純函式。
 */
export function releasePruneDue({ version, backlogItems, log, itemsAt }) {
  const skill = '/knowledge-prune'
  const blind = (reason) => ({ skill, state: 'unmeasured', reason: `${reason} —— 判不了這一版的知識整理做了沒,不當成做過` })
  if (!version) return blind('這一版的版號讀不到')
  if (!Array.isArray(backlogItems)) return blind('待辦正本讀不到')
  const wanted = releaseQuotedDone(backlogItems, version)
  if (!wanted.length) return { skill, state: 'ok', reason: `${version} 還沒有做完而且有使用者原話的項` }
  if (typeof log !== 'string') return blind('這條分支相對 origin/main 的 commit 讀不到')
  const runs = log.split('\x1e').map((chunk) => chunk.trim().split('\x1f')).filter(([, message]) => recordsReleasePrune(message, version)).map(([sha]) => sha)
  const seen = new Set()
  for (const sha of runs) {
    const then = itemsAt(sha)
    if (!Array.isArray(then)) return blind(`整理那個 commit ${sha.slice(0, 9)} 的待辦正本讀不到`)
    for (const id of releaseQuotedDone(then, version)) seen.add(id)
  }
  const missed = wanted.filter((id) => !seen.has(id))
  if (!missed.length) return { skill, state: 'ok', reason: `${version} 的 ${wanted.length} 項都整理過(${runs.map((sha) => sha.slice(0, 9)).join('、')})` }
  return { skill, state: 'due', reason: `${version} 做完、有使用者原話的 ${missed.length} 項還沒做知識整理(D1、D4):${missed.join('、')};做完在收尾的 prune commit 訊息加一行 ${PRUNE_RELEASE_TRAILER}: ${version}` }
}

/**
 * 到期的 T5 技能:觸發是機械條件(rule-placement.md 觸發層級 T5),由這裡提出。
 * branchCommits = null → 量不到(讀不到 origin/main..HEAD);deepAuditLastAt = null → 量不到(本機沒有 deep audit 證據)。
 */
export function dueAiSkills({ branchCommits, deepAuditLastAt, governanceHealthLastRun = { state: 'unreadable', reason: '沒有讀' }, now = new Date() }) {
  const out = []
  if (!Array.isArray(branchCommits)) {
    out.push({ skill: '/scan-similar-bugs', state: 'unmeasured', reason: '讀不到這條分支相對 origin/main 的 commit' })
  } else {
    const fixes = branchCommits.filter((commit) => isFixCommit(commit.subject))
    const scanned = branchCommits.some((commit) => recordsSimilarBugsScan(commit.body))
    const due = fixes.length >= SCAN_SIMILAR_BUGS_FIX_COMMITS && !scanned
    out.push({
      skill: '/scan-similar-bugs', state: due ? 'due' : 'ok',
      reason: `這條分支 ${fixes.length} 個修正 commit${scanned ? `,已有一個 commit 記錄相似 bug 掃描(${SIMILAR_BUGS_SCAN_TRAILER}: 一行)` : `,沒有 commit 記錄相似 bug 掃描(掃完在 commit 訊息加一行 ${SIMILAR_BUGS_SCAN_TRAILER}: <範圍與結果>)`}`,
    })
  }
  if (!(deepAuditLastAt instanceof Date) || Number.isNaN(deepAuditLastAt.getTime())) {
    out.push({ skill: '/design-system-audit', state: 'unmeasured', reason: '本機沒有 deep audit 證據(證據住 <git 目錄>/governance-runtime/evidence/deep-audit,不跟 clone 走)—— 讀不到不代表最近跑過' })
  } else {
    const days = Math.floor((now.getTime() - deepAuditLastAt.getTime()) / 86400000)
    out.push({ skill: '/design-system-audit', state: days > DEEP_AUDIT_DUE_DAYS ? 'due' : 'ok', reason: `最後一次 deep audit 證據在 ${days} 天前(超過 ${DEEP_AUDIT_DUE_DAYS} 天列出;AGENTS.md 稽核表 Tier 3)` })
  }
  // /governance-health(月度):紀錄由該技能 Phase 5 寫(recordSkillRun)。本機一次紀錄都沒有 = 到期(紀錄的讀法讀得到、裡面是空的,
  // 不是「讀不到」—— 技能從沒在這台機器跑過,該提出);紀錄壞了 / 讀檔出錯 = 量不到,不當成最近跑過、也不當成到期。
  const health = governanceHealthLastRun
  if (health?.state === 'none') {
    out.push({ skill: '/governance-health', state: 'due', reason: `本機沒有任何一次執行紀錄(跑完照技能 Phase 5 記一筆;每 ${GOVERNANCE_HEALTH_DUE_DAYS} 天列一次)` })
  } else if (health?.state === 'read' && health.at instanceof Date && !Number.isNaN(health.at.getTime())) {
    const days = Math.floor((now.getTime() - health.at.getTime()) / 86400000)
    out.push({ skill: '/governance-health', state: days > GOVERNANCE_HEALTH_DUE_DAYS ? 'due' : 'ok', reason: `上次執行紀錄在 ${days} 天前(超過 ${GOVERNANCE_HEALTH_DUE_DAYS} 天列出;技能「月度 check」)` })
  } else {
    out.push({ skill: '/governance-health', state: 'unmeasured', reason: `讀不到執行紀錄(${health?.reason || '格式不對'})—— 不當成最近跑過` })
  }
  return out
}

/**
 * 人為觸發(T1 / on-demand)的「該由人看」(BL-279 規格 (1):需要人看了,由機器偵測並提出)。一個通用判定涵蓋所有宣告了到期條件的列:
 * 清單列的 `humanDue` = { when: 'added' | 'changed', paths: [路徑前綴…], endsWith?: [副檔名…], newFolder?: true, source: { file, quote } }(出處 = 寫著「什麼時候該跑」的那一句)。
 * `newFolder` = 新增的檔所在資料夾在 origin/main 還沒有才算(新元件算、把既有規格拆成兩檔不算;BL-460);folderOnMain(資料夾) → true / false,讀不到回 null = 照算(不當成舊資料夾)。
 * 證據 = 這條分支(origin/main..HEAD)碰到那些路徑的 commit(added 只算新增的檔)vs 那支技能最後一次執行紀錄(lastSkillRun;
 * 跑完 `node scripts/lib/defense-health.mjs --record-run=<技能名>`)。
 *   有碰到、而且碰到之後沒有執行紀錄 → due(印「👀 該由人看」;看不看、怎麼看是人的判斷,但這一項發現要有未結待辦點名或執行紀錄,
 *   否則 release:auto 合併前停 —— defenseFindings / defenseMergeStop,BL-313)
 *   chained 列(AI 執行、被 parent 串起來的稽核)的結果帶 chainedTo = parent 技能名,印的時候併進 parent 那一行寫「連帶該跑」,
 *   不另印「該由人看」(user 2026-12-07「確保不需要我看的就不要給我看」;0.1.0-beta.161 trig2c 規格核對 N5)
 *   chained 與 runBy 'ai' 的 due 進 defenseFindings 的鍵是 skill-due/<名>(AI 執行,不叫「該由人看」);同樣沒有執行紀錄又沒有未結待辦點名 → 合併前停。
 *   有碰到、執行紀錄晚於最後一個碰到的 commit → ok;沒碰到 → 不列
 *   分支讀不到 / 紀錄壞了 → unmeasured(量不到,不當成沒到期)
 * rows = 帶 humanDue 的清單列;branchChanges = [{ at: Date, files: [{ status, path }] }] 或 null;lastRun(skill) → lastSkillRun 的回傳。純函式。
 */
export function dueHumanReviews({ rows = [], branchChanges, lastRun, folderOnMain = () => null }) {
  const out = []
  for (const row of rows) {
    const own = row?.humanDue
    // chained:沿用 parent 的路徑條件、比自己的執行紀錄(parent 是機械觸發 / 不在 rows 裡 = 跟著 parent 跑,這裡不另提);
    // requested:只在 user 要求時跑,沒有檔案改動可比 → 不提(gate-reachability 驗它只給 on-demand / service)
    const parent = own?.when === 'chained' ? rows.find((candidate) => candidate?.id === own.parent) : null
    const due = parent ? { ...parent.humanDue, source: own.source } : own
    if (!due || !Array.isArray(due.paths)) continue
    const skill = String(row.id).replace(/^[a-z-]+:/, '')
    const chained = parent ? { chainedTo: String(parent.id).replace(/^[a-z-]+:/, '') } : own?.runBy === 'ai' ? { runBy: 'ai' } : {}
    const where = `${due.source?.file}「${due.source?.quote}」${parent ? `(跟著 ${parent.id} 的條件)` : ''}`
    if (!Array.isArray(branchChanges)) { out.push({ id: row.id, skill, ...chained, state: 'unmeasured', reason: '讀不到這條分支的改動(git log origin/main..HEAD)—— 不當成沒碰到', files: [] }); continue }
    const touches = (file) => (due.when === 'added' ? file.status === 'A' : true)
      && due.paths.some((prefix) => file.path === prefix || file.path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
      && (!Array.isArray(due.endsWith) || due.endsWith.some((suffix) => file.path.endsWith(suffix)))
      && !(due.newFolder === true && folderOnMain(file.path.slice(0, file.path.lastIndexOf('/'))) === true)
    const hits = branchChanges.map((commit) => ({ at: commit.at, files: commit.files.filter(touches) })).filter((commit) => commit.files.length)
    if (!hits.length) continue
    const latest = hits.reduce((max, commit) => (commit.at > max ? commit.at : max), hits[0].at)
    const files = [...new Set(hits.flatMap((commit) => commit.files.map((file) => file.path)))].sort()
    let record
    try { record = lastRun(skill) } catch (error) { record = { state: 'unreadable', reason: error.message } }
    const sample = `${files.slice(0, 3).join('、')}${files.length > 3 ? ` 等 ${files.length} 個檔` : ''}`
    if (record?.state === 'read' && record.at instanceof Date && !Number.isNaN(record.at.getTime())) {
      out.push({ id: row.id, skill, ...chained, state: record.at >= latest ? 'ok' : 'due', files, reason: record.at >= latest ? `上次執行紀錄晚於這條分支最後一次碰到 ${sample}` : `這條分支在上次執行紀錄之後又${due.when === 'added' ? '新增' : '改'}了 ${sample}(出處 ${where})` })
    } else if (record?.state === 'none') {
      out.push({ id: row.id, skill, ...chained, state: 'due', files, reason: `這條分支${due.when === 'added' ? '新增' : '改'}了 ${sample},本機沒有執行紀錄(出處 ${where})` })
    } else {
      out.push({ id: row.id, skill, ...chained, state: 'unmeasured', files, reason: `讀不到執行紀錄(${record?.reason || '格式不對'})—— 不當成看過了` })
    }
  }
  return out
}

/**
 * 門檻名單(gate-reachability baseline;BL-279 第 6 點)的摘要:沒有出處的門檻幾個、標了不是判準(@value-role)的幾個、各類幾個。
 * 標記數印在防線健康(0.1.0-beta.161 trig2c 規格核對 N3:逐行 escape 的數量要看得到,才看得出有沒有被拿來躲判準)。
 * 讀不到 / 格式不對 → unreadable(量不到,不當成 0)。root = repo 根目錄。
 */
export const VALUE_ROLE_KINDS = ['fixture', 'control-injection', 'output-cap']
export function readThresholdLedger(root) {
  let baseline
  try { baseline = JSON.parse(readFileSync(join(root, 'scripts', 'data', 'gate-reachability-baseline.json'), 'utf8')) } catch (error) { return { state: 'unreadable', reason: `讀不到 scripts/data/gate-reachability-baseline.json(${error.message})` } }
  const unsourced = baseline?.unsourcedThresholds
  const roles = baseline?.valueRoles
  if (!Array.isArray(unsourced) || !Array.isArray(roles)) return { state: 'unreadable', reason: 'baseline 沒有 unsourcedThresholds / valueRoles 陣列' }
  const byKind = Object.fromEntries(VALUE_ROLE_KINDS.map((kind) => [kind, roles.filter((entry) => String(entry).endsWith(`=${kind}`)).length]))
  return { state: 'read', unsourced: unsourced.length, roles: roles.length, byKind }
}

/** git log -z --format=%x1e%cI --name-status 的輸出 → [{ at, files: [{ status, path }] }];讀不出時間或檔案欄位的 commit 讓整份變 null(量不到)。純函式。 */
export function parseBranchChanges(stdout) {
  const commits = []
  for (const chunk of String(stdout ?? '').split('\x1e').map((part) => part.trim()).filter(Boolean)) {
    const [head] = chunk.split('\0', 1)
    const at = new Date(head.trim())
    if (Number.isNaN(at.getTime())) return null
    try { commits.push({ at, files: parseNameStatusZ(chunk.slice(head.length)) }) } catch { return null }
  }
  return commits
}

/** 技能執行紀錄的檔案路徑(不檢查存在)。gitDirectory = `git rev-parse --absolute-git-dir`。 */
export function skillRunFile(gitDirectory, skill) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(skill))) throw new Error(`技能名不合法:${skill}`)
  return join(gitDirectory, 'governance-runtime', 'evidence', SKILL_RUN_RELATIVE_DIR, `${skill}.json`)
}

/** 讀技能的上次執行紀錄 → { state: 'read', at } / { state: 'none' }(沒有紀錄)/ { state: 'unreadable', reason }。 */
export function lastSkillRun(gitDirectory, skill) {
  let file
  try { file = skillRunFile(gitDirectory, skill) } catch (error) { return { state: 'unreadable', reason: error.message } }
  if (!existsSync(file)) return { state: 'none' }
  try {
    const record = JSON.parse(readFileSync(file, 'utf8'))
    const at = new Date(record?.at)
    if (record?.skill !== skill || Number.isNaN(at.getTime())) return { state: 'unreadable', reason: `${file} 欄位不對` }
    return { state: 'read', at }
  } catch (error) {
    return { state: 'unreadable', reason: `${file}:${error.message}` }
  }
}


/**
 * remote 網址 → 「主機/擁有者/repo」(小寫、去 .git、去帳密);認不得 = null。https / ssh / scp 式三種寫法同一個結果。
 * 給 lastSkillRunAcross 的呼叫端驗「另一份 git 目錄是同一個 repo」用(BL-479)。
 */
export function remoteRepositoryKey(url) {
  const text = String(url ?? '').trim()
  const match = text.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i)
  return match ? `${match[1]}/${match[2]}/${match[3]}`.toLowerCase() : null
}

/**
 * 技能紀錄可能記在另一份 checkout(BL-479:session 專案跑 /canonical-reviewer、/governance-health,發版在乾淨副本跑,
 * 副本的 git 目錄沒有那兩份紀錄 → 防線健康誤判到期、合併前停)。results = [{ gitDirectory, result: lastSkillRun 的回傳 }]。
 * 有讀到的取 at 最新的一筆並寫明來自哪份(from);一份都沒讀到時,有讀不到的回讀不到(不當成「沒有紀錄」),否則 none。
 * 到期與否照舊由呼叫端拿 at 對週期判 —— 這裡只多看幾份,不放寬時間窗;哪幾份算數由呼叫端決定(只收同一個 repo 的,見 remoteRepositoryKey)。純函式。
 */
export function newestSkillRun(results) {
  const read = results.filter((item) => item?.result?.state === 'read' && item.result.at instanceof Date && !Number.isNaN(item.result.at.getTime()))
  if (read.length) {
    const best = read.reduce((a, b) => (b.result.at.getTime() > a.result.at.getTime() ? b : a))
    return { ...best.result, from: best.gitDirectory }
  }
  const unreadable = results.find((item) => item?.result?.state === 'unreadable')
  return unreadable ? unreadable.result : { state: 'none' }
}

/** 依序讀每份 git 目錄的技能紀錄再交給 newestSkillRun;空值略過、重複的目錄只讀一次。read 可注入(測試用)。 */
export function lastSkillRunAcross(gitDirectories, skill, { read = lastSkillRun } = {}) {
  const unique = [...new Set(gitDirectories.filter(Boolean))]
  if (!unique.length) return { state: 'unreadable', reason: '沒有可讀的 git 目錄' }
  return newestSkillRun(unique.map((gitDirectory) => ({ gitDirectory, result: read(gitDirectory, skill) })))
}

/** 資訊架構(BL-315)發現鍵的種類段:defense-health/<種類>/<對象>。 */
export const REPOSITORY_IA_DISCOVERY_KIND = 'repository-ia'

/**
 * 跑 repository-hygiene-invariant 的 --json 拿資訊架構數量(只讀;0.1.0-beta.161 派工第 4 點要把數量印在 release:status 防線健康,不是 BL-315 原文)。
 * 讀不到 / 不是 JSON / 沒有 informationArchitecture 段 = { error },不當成 0。spawn 可注入(測試用)。
 */
export function readRepositoryIaViaGate(root, { spawn = spawnSync } = {}) {
  const run = spawn(process.execPath, ['--', 'scripts/gates/static/repository-hygiene-invariant.mjs', '--profile=authority', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120_000 })
  let parsed = null
  try { parsed = JSON.parse(run?.stdout ?? '') } catch { parsed = null }
  const ia = parsed?.informationArchitecture
  if (!ia || typeof ia !== 'object') return { error: `跑 repository-hygiene-invariant --json 沒有拿到資訊架構段(exit ${run?.status ?? '?'}${run?.stderr ? `:${String(run.stderr).trim().split('\n')[0]}` : ''})` }
  const violations = Array.isArray(parsed.violations) ? parsed.violations : []
  return { ...ia, violations: violations.length, discoveries: repositoryIaDiscoveries(violations, ia) }
}

/** 違規與快到期 → 發現鍵(defense-health/repository-ia/<規則>:<對象>)。純函式。 */
export function repositoryIaDiscoveries(violations, ia) {
  const keys = (violations || []).map((violation) => `defense-health/${REPOSITORY_IA_DISCOVERY_KIND}/${violation.rule}:${violation.path}`)
  for (const item of ia?.lists?.dueSoon || []) keys.push(`defense-health/${REPOSITORY_IA_DISCOVERY_KIND}/due-soon:${item.id}`)
  return [...new Set(keys)]
}

/** 資訊架構那一段(純函式);ia = readRepositoryIaViaGate 的回傳。 */
export function formatRepositoryIaLines(ia) {
  if (!ia) return []
  if (ia.error) return [`   ⚠️ 資訊架構(BL-315):量不到(${ia.error})`]
  const mark = ia.violations ? '🔴' : ia.dueSoon ? '🔔' : 'ⓘ'
  const lines = [`   ${mark} 資訊架構(BL-315):charter ${ia.areas} 區、未分類 ${ia.unclassified};孤兒 ${ia.orphans}(已登記到期日 ${ia.orphansListed});混住 ${ia.mixed}(已登記 ${ia.mixedListed});${ia.crowded === undefined ? "" : `擠成一層 ${ia.crowded};`}` +
    `重複群組 ${ia.duplicateGroups}(已宣告 ${ia.declaredDuplicateGroups});工作樹未追蹤 ${ia.untracked};過期 ${ia.expired}、30 天內到期 ${ia.dueSoon}${ia.nearestExpiry ? `(最近 ${ia.nearestExpiry})` : ''}` +
    (ia.violations ? ` —— ${ia.violations} 條違規,PR CI 會紅(node scripts/gates/static/repository-hygiene-invariant.mjs --check --list)` : '')]
  const discoveries = Array.isArray(ia.discoveries) ? ia.discoveries : []
  for (const key of discoveries.slice(0, 8)) lines.push(`      ${key}`)
  if (discoveries.length > 8) lines.push(`      …另 ${discoveries.length - 8} 個(--json 看全部)`)
  return lines
}

/** 檢查的帳那幾行(純函式;規則 = rule-placement.md「檢查的帳」)。 */
export function formatCheckLedgerLines(account, health = {}) {
  if (account === undefined) return []
  if (!account?.ok) return [`   ⚠️ 檢查的帳:量不到(${account?.reason || '沒有讀回'})`]
  const n = (value) => (Number.isFinite(value) ? value.toLocaleString('en-US') : '量不到')
  const lines = [`   ⓘ 檢查的帳(規則 = rule-placement.md「檢查的帳」;這一版 ${account.version ?? '還沒有合回點紀錄'};讀不到 = 量不到,不當成 0):`]
  const stops = account.stops
  if (!stops) lines.push('      結束前檢查:量不到(這一版的合回點紀錄沒有擋下帳 —— C1 之前的紀錄,或還沒記)')
  else {
    const rows = Object.entries(stops).filter(([id]) => id !== 'untagged').sort((a, b) => b[1].blocks - a[1].blocks)
    lines.push(`      結束前檢查:${stops.unmeasured ? `每一支都量不到(${stops.unmeasured})` : rows.length ? rows.map(([id, row]) => `[${id}] ${row.unmeasured ? `量不到(${row.unmeasured})` : `擋 ${row.blocks} 次(只改說法 ${row.rewordOnly}、補了東西 ${row.amended}、別的工具 ${row.acted}、沒回覆 ${row.noReply};花費 ${n(row.fresh)})`}`).join('、') : '這一版沒有擋下'}${account.untagged ? `;沒有標籤 ${account.untagged} 次(量不到是哪一支)` : ''}${account.stopChecksRead ? '' : ';stopChecks 讀不到(誰判回覆文字量不到,一律照判回覆文字算)'}`)
  }
  // 判回覆文字的那幾支:這一版不滿 10 次就往前逐版加總到滿(pooledStopReadings);這行就是「只改說法過半就點名」實際拿來判的讀數
  const pooled = Array.isArray(account.pooled) ? account.pooled : []
  if (pooled.length) {
    const verdict = (reading) => (reading.retiredIn ? `已在 ${reading.retiredIn} 退場(不再擋下),不判`
      : reading.unmeasured ? `${reading.unmeasured.version} 的擋下帳量不到(${reading.unmeasured.reason}),加不下去 → 列一項量不到`
      : !reading.enough ? `紀錄全加起來仍不滿 ${STOP_REWORD_SAMPLE_MIN} 次,不判`
        : reading.rewordOnly * 2 > reading.blocks ? '過半 → 點名'
          : overNotice(reading) ? `沒過半,但超過 ${STOP_REWORD_NOTICE_PERCENT}% → 建議改判或降成提醒(只印,不擋發版)` : `沒超過 ${STOP_REWORD_NOTICE_PERCENT}%`)
    lines.push(`      判回覆文字的檢查只改說法的比例(樣本不滿 ${STOP_REWORD_SAMPLE_MIN} 次往前逐版加):${pooled.map((reading) => `[${reading.id}] ${reading.unmeasured && !reading.versions.length ? '' : `${reading.span} 擋 ${reading.blocks}、只改說法 ${reading.rewordOnly}${reading.percent === null ? '' : `(${reading.percent}%)`}—— `}${verdict(reading)}`).join(';')}`)
  }
  const reviews = account.reviews
  if (reviews) lines.push(`      規格核對:核對 ${reviews.reviewed} 包、必修合計 ${n(reviews.requiredFixes)}、核對花費 ${n(reviews.fresh)} 新處理 token${reviews.costUnread ? `(另有 ${reviews.costUnread} 包的報告沒帶花費,沒算進來)` : ''}`)
  const zero = health?.zeroCatch
  const falseReds = health?.falseReds
  lines.push(`      PR CI 的步驟:${zero?.ok ? `最近 ${zero.prs} 個 PR 的 ${zero.window} 次 PR CI 有 ${zero.failedRuns} 次失敗、${zero.cancelledRuns} 次被取代,擋過 ${zero.caught} 步、零捕獲候選 ${zero.candidates.length} 步、量不到 ${zero.unmeasured?.length ?? 0} 步` : '真擋量不到'};${falseReds?.ok ? `重跑才綠 ${falseReds.families.length} 族` : '誤擋量不到'};每個 job 的機器分鐘、排隊、離最長路徑見 CI 各檢查的成本`)
  // BL-526 suggestion 2:每版目標覆蓋核對 (C)「治理佔了多少」把等 CI 與等 hook 的時間算進來(token 佔比只是其中一份)
  lines.push(`      治理的時間:${governanceTimeText(health)}`)
  lines.push(`      AI 跑的技能:${account.skills ? `這一版 ${account.skills.runs} 次執行、花費 ${n(account.skills.fresh)}` : '花費量不到'};真擋量不到(發現數沒有機器讀得到的格式)`)
  const share = account.share
  const plan = account.plan
  const planText = plan ? `;版預算 總量 ${n(plan.freshTokens)}、其餘佔比 ${plan.otherSharePercent === null ? '量不到' : `${plan.otherSharePercent}%`}` : ';caps 沒有這一版的版預算'
  if (!share?.ok) lines.push(`      治理佔比:量不到(${share?.reason || '沒有讀回'})${planText}`)
  else lines.push(`      治理佔比:產品類 ${share.productPercent}%、user 點名的治理 ${share.namedPercent}%、其餘 ${share.otherPercent}%${share.coordinatorLed ? `(主體由協調者自己做 → 跟上限比的是扣掉協調者的 ${share.comparedPercent}%)` : ''}(含協調者 ${n(share.coordinatorFresh)}${share.coordinatorSuperseded ? `;協調者 ${share.coordinatorSessions} 個工作階段,同一份紀錄的累計讀數只算最後一筆(取代 ${share.coordinatorSuperseded} 筆)` : ''}${share.coordinatorAgents ? `;派給協調者的 ${share.coordinatorAgents} 支代理不在紀錄裡,其餘偏低` : ''});總量 ${n(share.total)}${planText}${account.limit ? `;上限 ${account.limit.percent}%(${account.limit.from})` : ''}`)
  return lines
}

/** 印給人看的幾行(純函式)。 */
/**
 * GitHub 端保護設定(ruleset、必過檢查、Actions 權限)跟登記的不同 / 讀不到 → 發現(純函式;讀回 = release-orchestrator readBranchProtections,判定 = check-branch-protection.mjs)。
 * protections = { repository, ok: true | false | null, failures?, reason? }[];null = 讀不到,不當成沒問題。讀不到的併成一把鍵(同一個憑證 / 同一層代理擋下的是同一件事)。
 */
export function protectionFindings(protections) {
  const rows = Array.isArray(protections) ? protections : []
  const unread = rows.filter((row) => row.ok === null)
  return [
    ...rows.filter((row) => row.ok === false).map((row) => ({ kind: 'protection', key: `${FINDING_KEY_PREFIX}protection/${row.repository}`, detail: `${row.repository} 的 GitHub 端保護設定跟登記的不同:${row.failures.slice(0, 3).join(';')}${row.failures.length > 3 ? `(共 ${row.failures.length} 處)` : ''}` })),
    ...(unread.length || !rows.length ? [{ kind: 'unmeasured', key: `${FINDING_KEY_PREFIX}unmeasured/protection`, detail: `GitHub 端保護設定讀不到:${unread.map((row) => `${row.repository}(${row.reason})`).join('、') || '沒有讀回任何 repo'}` }] : []),
  ]
}
function formatProtectionLines(protections) {
  if (protections === undefined) return []
  const found = protectionFindings(protections)
  if (!found.length) return [`   ⓘ GitHub 端保護設定:${protections.length} 個 repo 都跟登記的相同`]
  return found.map((item) => `   ${item.kind === 'unmeasured' ? '⚠️ 量不到' : '🔴'} ${item.detail}`)
}

export function formatDefenseHealthLines(health) {
  const lines = ['   防線健康(規則 = rule-placement.md「觸發層級」;讀不到標「量不到」,不當成 0)', ...formatVersionProgressLines(health?.progress)]
  const schedule = health?.schedules
  if (!schedule) lines.push('   ⚠️ 排程升級:量不到(排程監看沒有讀回)')
  else {
    if (!schedule.escalated.length) lines.push(`   ⓘ 排程升級:沒有連續 ${DEFENSE_ESCALATE_NON_GREEN_STREAK} 次以上沒綠的排程(一週以上才跑一次的,${DEFENSE_ESCALATE_WEEKLY_STREAK} 次就算)`)
    for (const item of schedule.escalated) {
      const tracked = !Array.isArray(item.trackedBy) ? '待辦讀不到,量不到有沒有人在處理'
        : item.trackedBy.length ? `處理中:${item.trackedBy.join('、')}` : '沒有任何未結待辦點名它 —— release:auto 不合併,在未結待辦的 evidence 寫一條整條等於它的鍵(見下方)或修好'
      lines.push(`   ${item.trackedBy && !item.trackedBy.length ? '🚫' : '🔴'} 排程 ${item.file} 連續${item.lowerBound ? '至少' : ''} ${item.streak} 次沒綠(必處理):${tracked}`)
    }
    for (const item of schedule.notices || []) lines.push(`   🔴 排程 ${item.file} 的 ${item.job} 連續${item.lowerBound ? '至少' : ''} ${item.streak} 次沒綠(只列出,不擋合併):最近一次紅在 ${item.causes.map((cause, index) => `${cause}(${!item.takers ? '待辦讀不到' : item.takers[index].length ? `接手:${item.takers[index].join('、')}` : '還沒有待辦接手'})`).join('、')}${item.url ? `;${item.url}` : ''}`)
    for (const item of schedule.unmeasured) lines.push(`   ⚠️ 排程 ${item.file}:量不到(${item.reason})`)
  }
  for (const item of health?.shouldFire || []) {
    if (item.verdict === 'unmeasured') lines.push(`   ⚠️ ${item.file} 該出手 vs 成功:量不到(${item.reason || '讀不到 run 清單'})`)
    else if (item.verdict === 'never-succeeded') {
      const tracked = item.trackedBy === null || item.trackedBy === undefined ? '待辦讀不到,量不到有沒有人在處理'
        : item.trackedBy.length ? `處理中:${item.trackedBy.join('、')}` : '沒有任何未結待辦點名它 —— release:auto 不合併,在未結待辦的 evidence 寫一條整條等於它的鍵(見下方)或修好'
      lines.push(`   ${Array.isArray(item.trackedBy) && !item.trackedBy.length ? '🚫' : '🔴'} ${item.file} 該出手 ${item.shouldFire} 次、成功 0 次(最近 ${item.seen} 次觸發)—— 這道防線從沒成功過(必處理):${tracked}`)
    }
    else if (item.verdict === 'idle') lines.push(`   ⓘ ${item.file}:最近 ${item.seen} 次觸發都不需要出手`)
    else lines.push(`   ⓘ ${item.file} 該出手 ${item.shouldFire} 次、成功 ${item.success} 次`)
  }
  const falseReds = health?.falseReds
  if (!falseReds?.ok) lines.push(`   ⚠️ 假紅(重跑才綠):量不到(${falseReds?.reason || '沒有讀回'})`)
  else if (!falseReds.families.length) lines.push(`   ⓘ 假紅:最近 ${falseReds.window} 次綠的 PR CI 裡沒有重跑才綠的`)
  else {
    lines.push(`   ⚠️ 假紅(同一份內容重跑才綠;最近 ${falseReds.window} 次綠的 PR CI)按 job 歸族:`)
    for (const family of falseReds.families) {
      lines.push(`      ${family.job}:${family.count} 次 —— ${!Array.isArray(family.trackedBy) ? '待辦讀不到' : family.trackedBy.length ? `歸 ${family.trackedBy.join('、')}` : '未歸族(開一項待辦或併入既有一族)'}`)
    }
  }
  const zero = health?.zeroCatch
  if (!zero?.ok) lines.push(`   ⚠️ 零捕獲退場候選:量不到(${zero?.reason || '沒有讀回'})`)
  else {
    lines.push(`   ⓘ 零捕獲退場候選(最近 ${zero.prs} 個 PR 的 ${zero.window} 次 PR CI 有 ${zero.failedRuns} 次失敗、${zero.cancelledRuns} 次被取代;下列步驟在這些 run 裡跑完至少 ${zero.minOpportunities} 次、一次都沒擋過;退不退場交 /knowledge-prune 判,有候選而沒有未結待辦點名 → 合併前停):${zero.candidates.length} 步${zero.prerequisites ? `(不算 ${zero.prerequisites} 個建置前提步驟)` : ''}` +
      (zero.candidates.length ? `:${zero.candidates.join('、')}` : '')) // 全部列:每一步都要判、記一列,只列前幾個就判不全
    if (zero.unmeasured?.length) lines.push(`   ⚠️ 零捕獲量不到(跑完不到 ${zero.minOpportunities} 次,沒觀察到 ≠ 沒擋過,不列候選):${zero.unmeasured.length} 步,例 ${zero.unmeasured.slice(0, 4).map((row) => `${row.key}(${row.opportunities} 次)`).join('、')}${zero.unmeasured.length > 4 ? ' …' : ''}`)
  }
  if (health?.overlap !== undefined) {
    const [head, ...rest] = formatOverlapLines(health.overlap)
    lines.push(`   ${health.overlap?.state !== 'measured' ? '⚠️' : health.overlap.candidates?.length ? '🔴' : 'ⓘ'} ${head}(候選交 /knowledge-prune D1 檢查版判;有候選或量不到而沒有未結待辦點名 → 合併前停)`, ...rest.map((line) => `     ${line.trim()}`))
  }
  lines.push(...formatCheckTotalLines(health?.checkTotal))
  for (const item of [...(health?.releasePrune ? [health.releasePrune] : []), ...(health?.aiSkills || [])]) {
    const mark = item.state === 'due' ? '🔔' : item.state === 'unmeasured' ? '⚠️' : 'ⓘ'
    lines.push(`   ${mark} ${item.skill}:${item.state === 'due' ? '到期 —— 這一批收尾前跑一次。' : item.state === 'unmeasured' ? '量不到 —— ' : ''}${item.reason}`)
  }
  const ledger = health?.thresholds
  if (ledger?.state === 'read') lines.push(`   ⓘ 門檻出處:沒有出處的 ${ledger.unsourced} 個(凍結名單,只准縮);標了不是判準(@value-role)的 ${ledger.roles} 個(${VALUE_ROLE_KINDS.map((kind) => `${kind} ${ledger.byKind?.[kind] ?? 0}`).join(' / ')})`)
  else if (ledger) lines.push(`   ⚠️ 門檻出處:量不到(${ledger.reason || '沒有讀回'})`)
  lines.push(...formatRepositoryIaLines(health?.repositoryIa))
  const human = health?.humanReviews
  if (!Array.isArray(human)) lines.push('   ⚠️ 人為觸發(該由人看):量不到(沒有讀回)')
  else if (!human.length) lines.push(`   ⓘ 人為觸發(該由人看):宣告了到期條件的 ${health.humanRowsDeclared ?? '?'} 列,這條分支都沒碰到`)
  // chained 列是 AI 執行的稽核:併進 parent 那一行寫「連帶該跑」,不另印「該由人看」(N5);parent 不在這份結果裡時自己一行、字樣仍是「該跑」
  const parents = new Set((human || []).filter((item) => !item.chainedTo && item.runBy !== 'ai').map((item) => item.skill))
  const followers = (parent) => (human || []).filter((item) => item.chainedTo === parent && item.state !== 'ok')
  const followText = (items) => items.map((item) => `/${item.skill}${item.state === 'unmeasured' ? '(紀錄量不到)' : ''}`).join('、')
  for (const item of human || []) {
    if (item.chainedTo && parents.has(item.chainedTo)) continue
    if (item.runBy === 'ai') {
      // 路徑條件成立、由 AI 跑的列(humanDue.runBy = 'ai'):印「該跑」,不印「該由人看」
      if (item.state === 'ok') { lines.push(`   ⓘ /${item.skill}:${item.reason}`); continue }
      lines.push(`   ${item.state === 'due' ? '🔧' : '⚠️'} /${item.skill}:${item.state === 'due' ? `該跑(AI 執行)—— ${item.reason};跑完 node scripts/lib/defense-health.mjs --record-run=${item.skill}` : `量不到 —— ${item.reason}`}`)
      continue
    }
    if (item.chainedTo) {
      if (item.state === 'ok') continue
      lines.push(`   ${item.state === 'due' ? '🔧' : '⚠️'} /${item.skill}:${item.state === 'due' ? `該跑(AI 執行;跟著 /${item.chainedTo})—— ${item.reason};跑完 node scripts/lib/defense-health.mjs --record-run=${item.skill}` : `量不到 —— ${item.reason}`}`)
      continue
    }
    const mark = item.state === 'due' ? '👀' : item.state === 'unmeasured' ? '⚠️' : 'ⓘ'
    const chain = followers(item.skill)
    const tail = chain.length ? `;連帶該跑(AI 執行,不需人看,跑完各記 --record-run=<名>):${followText(chain)}` : ''
    lines.push(`   ${mark} /${item.skill}:${item.state === 'due' ? `該由人看 —— ${item.reason};看完 node scripts/lib/defense-health.mjs --record-run=${item.skill}` : item.state === 'unmeasured' ? `量不到 —— ${item.reason}` : item.reason}${tail}`)
  }
  for (const list of health?.frozenLists || []) {
    if (!list.ok) lines.push(`   ⚠️ 凍結名單:量不到(${list.reason})`)
    else if (!list.grew.length) lines.push(`   ⓘ 凍結名單 ${list.file}:沒有一份比 origin/main 長`)
    else if (list.newOnBranch) lines.push(`   ⓘ 凍結名單 ${list.file}:origin/main 還沒有這個檔,每一份從 0 算`)
    for (const item of list.grew || []) lines.push(`   🔴 凍結名單 ${item.file} 的 ${item.list}:${item.before} → ${item.now}(變長)`)
  }
  const goal = health?.goalCoverage
  if (goal !== undefined) {
    if (!goal?.ok) lines.push(`   ⚠️ 目標缺口:量不到(${goal?.reason || '沒有讀回'})`)
    else {
      const baseText = goal.baseState === 'absent' ? 'origin/main 還沒有這張表,算 0 個' : goal.baseGaps === null ? 'origin/main 量不到' : `origin/main ${goal.baseGaps} 個`
      const grew = Number.isInteger(goal.baseGaps) && goal.gaps > goal.baseGaps
      lines.push(`   ${grew || goal.reviewDue !== false ? '🔴' : 'ⓘ'} 目標缺口:${goal.gaps} 個(${baseText});最大的一塊:${goal.top ? `${goal.top.plain}(${goal.top.gaps} 個缺口)` : '量不到'};` +
        `每版覆蓋核對:${goal.reviewVersion ?? '沒有紀錄'}${goal.reviewModel ? `(${goal.reviewModel})` : ''}${goal.reviewDue ? ` —— 這一版 ${goal.version} 還沒做` : goal.reviewDue === null ? ' —— 版號讀不到,判不了' : ''}${grew ? ' —— 缺口變多,要點名(只准縮)' : ''}`)
      const binding = goalReviewBindingText(goal)
      if (binding) lines.push(binding)
    }
  }
  const goals = goal?.ok ? goal.goals : undefined
  if (goals?.ok) lines.push(`   ${goals.over || goals.removed?.length || goals.limitRaised ? '🔴' : 'ⓘ'} 目標句:現行 ${goals.active} 句 / 上限 ${goals.limit ?? '沒寫'}(共 ${goals.total} 列,含被取代與判不合理)${goals.over ? ' —— 超過上限,/knowledge-prune 整理 goals' : ''}${goals.removed?.length ? ` —— 拿掉了 ${goals.removed.join('、')}(要用 supersededBy)` : ''}${goals.limitRaised ? ` —— 上限 ${goals.limitRaised.before} → ${goals.limitRaised.now}` : ''}${goals.removed === null ? ' —— origin/main 讀不到,判不了有沒有拿掉一列(凍結名單那一道已點名量不到)' : ''}`)
  const align = health?.alignment
  if (align) {
    const link = align.goalLink ? `goalLink 判 none ${align.goalLink.none}/${align.goalLink.total}${align.goalLink.topReasons.length ? `(最常見:${align.goalLink.topReasons.map(([reason, count]) => `「${reason.slice(0, 24)}」×${count}`).join('、')})` : ''}` : 'goalLink 量不到'
    const tbl = align.table ? `包 × 目標表 ${align.table.packages} 包:basis 判 c ${align.table.basisC} 個、使用端欄量不到 ${align.table.consumerUnmeasured.length} 包、同目標不同項 ${align.table.conflicts} 個` : align.tableMissing ? '包 × 目標表:這一版有合回點卻沒有' : align.tableMissing === null ? '包 × 目標表量不到' : '包 × 目標表:這一版還沒有合回點'
    lines.push(`   ${align.tableMissing !== false || align.table?.consumerUnmeasured?.length ? '⚠️' : 'ⓘ'} 每版目標覆蓋核對(C)讀數:${link};${tbl}`)
    if (align.table) lines.push(...alignmentRowLines(align.table.rows), ...derivedShownLines(align.table.shown))
    lines.push(...unregisteredLines(align.unregistered))
  }
  if (health && 'preToolStops' in health) lines.push(formatPreToolStopLine(health.preToolStops), ...(health.hookLoadLines ?? []))
  const merges = health?.mergePoints
  if (!merges?.ok) lines.push(`   ⚠️ 合回點趨勢:量不到(${merges?.reason || '沒有讀回'})`)
  if (merges?.ok || merges?.trend?.length) {
    const rounds = (p) => p.ciRounds === null ? (p.ciRoundsState === 'pending' ? '(尚未結束)' : p.ciRoundsState === 'cancelled' ? '(被下一次推送取消)' : '(輪數量不到)')
      : `(${p.ciRounds} 輪${p.ciRoundsState === 'measured' ? p.ciGreen ? '到綠' : '仍未綠' : '，未核實終態'})`
    if (!merges.ok) lines.push(`   ⚠️ 僅列已記錄的合回點，區間不完整${merges.partialFindings?.length ? '。觀察到 ' + merges.partialFindings.map((f) => f.key).join('、') : ''}`)
    const fmt = (value) => (Number.isFinite(value) ? value.toLocaleString('en-US') : '量不到')
    lines.push(`   ⓘ 合回點趨勢(${MERGE_POINT_LEDGER},最近 ${merges.trend.length} 個;token = 新處理的 / 四項合計):` +
      merges.trend.map((point) => `${point.id} ${fmt(point.fresh)} / ${fmt(point.total)}、產品類 ${point.productShare === null ? '量不到' : `${point.productShare}%`}、必修 ${fmt(point.requiredFixes)}、CI 首讀 ${point.ciFirst ?? '量不到'}${rounds(point)}${point.ciMachine === null ? '' : `、CI 機器 ${point.ciMachine} 分${point.ciSameJobsDelta === null ? '' : `(同 job 比合回前 ${point.ciSameJobsDelta >= 0 ? '+' : ''}${point.ciSameJobsDelta})`}`}`).join(' → '), ...formatMergePointCounts(merges.counts))
  }
  const place = merges?.placement
  if (place) {
    lines.push(`   ${place.changes.length || place.blind?.length ? '🔴' : 'ⓘ'} 本機 / GitHub 分工(lib/check-placement.mjs):${place.ciReadable ? `門檻 ${place.threshold ?? '量不到'} 秒、有本機實測的 ${place.local} 步` : '帳本沒有可讀回的 CI → 全部本機'}` +
      (place.blind?.length ? `;秒數判不了(${place.blind.join('、')})→ 只看秒數的步驟留本機、列一項量不到` : '') +
      (place.changes.length ? `;合回點「${place.latest}」改判 ${place.changes.length} 項:${place.changes.slice(0, 5).map((c) => `${c.key}(${PLACE_LABEL[c.from]}→${PLACE_LABEL[c.to]})`).join('、')}${place.changes.length > 5 ? ' …' : ''}` : '') +
      (place.firstMeasured?.length ? `;合回點「${place.latest}」初次量測 ${place.firstMeasured.length} 項(秒數判不了 → 判得了,不是換邊、不列發現):${place.firstMeasured.slice(0, 5).map((c) => `${c.key}(${PLACE_LABEL[c.from]}→${PLACE_LABEL[c.to]})`).join('、')}${place.firstMeasured.length > 5 ? ' …' : ''}` : ''))
  }
  lines.push(...formatCheckLedgerLines(health?.checkLedger, health))
  lines.push(...formatAdapterFailureLines(health?.adapterFailures), ...formatConsumerReportLines(health?.consumerReports), ...formatUserFollowupLines(health?.userFollowups))
  lines.push(...formatContextCostLines(health?.contextCost), ...formatMainFolderLagLines(health?.mainFolderLag), ...formatTimingTableLines(health?.timingTable))
  lines.push(...formatCiCostLines(health?.ciCost), ...formatPrCiCostLines(health?.ciCostPr), ...formatVerdictLines(health?.verdicts), ...formatHookLatencyLines(health?.hookLatency), ...formatHookDebtLines(health?.hookDebt), ...formatHandinLines(health?.handins), ...formatCiRedUnreadLines(health?.ciRedUnread))
  const findings = Array.isArray(health?.findings) ? health.findings : null
  if (!findings) lines.push('   🚫 發現清單:沒有讀回 —— release:auto 不合併(證明不了每一項發現都有人點名)')
  else {
    const untracked = findings.filter((item) => !(Array.isArray(item.trackedBy) && item.trackedBy.length))
    const tracked = findings.length - untracked.length
    const unseen = untracked.some((item) => item.kind === 'derived-shown')
    const locked = untracked.filter((item) => item.untrackable && item.kind !== 'derived-shown').length
    lines.push(`   ${untracked.length ? '🚫' : 'ⓘ'} 發現 ${findings.length} 項:有未結待辦點名 ${tracked} 項、沒有 ${untracked.length} 項${untracked.length ? ' —— release:auto 不合併;修好,或在 governance/backlog/items.json 未結項的 evidence 加一條整條等於下列鍵的字串(寫在 title / 敘述裡、只寫檔名都不算)' : ''}${locked ? `;其中 ${locked} 項是每版目標覆蓋核對,點名不能放行,只能修好(BL-719)` : ''}${unseen ? ';AI 推的畫面還沒給使用者看過那一項,點名也不能放行(BL-862)' : ''}`)
    for (const item of untracked) lines.push(`      ${item.key}:${item.detail}${item.trackedBy === null ? '(待辦讀不到)' : ''}`)
  }

  const frozenDue = health?.frozenListDue
  if (frozenDue === null) lines.push('   🚫 凍結名單到期:量不到(failure-class-registry.json frozenListDue 讀不到;鍵 defense-health/unmeasured/frozen-list-due)')
  else if (frozenDue) lines.push(`   ${frozenDue.expired.length ? '🚫' : 'ⓘ'} 凍結名單到期:只准縮的名單 ${frozenDue.total} 份、寫了到期日 ${frozenDue.lists.filter((item) => item.expires).length} 份,過期 ${frozenDue.expired.length} 份(宣告 = failure-class-registry.json frozenListDue;過期又沒人點名 → release:auto 不合併)`)
  // 逐份印長度與到期日(讀者說明寫的那件事;只准縮 = 這個數字只該變小,變長由上面「凍結名單」那幾行比 origin/main 擋)
  for (const item of frozenDue?.lists || []) lines.push(`      · ${item.id}:${item.length === null ? '長度量不到' : `${item.length} 筆`}${item.expires ? `,到期 ${item.expires}` : ''}`)
  for (const item of frozenDue?.expired || []) lines.push(`      🚫 ${item.key}:到期日 ${item.expires} 已過${item.trackedBy?.length ? `,處理中:${item.trackedBy.join('、')}` : ''}`)
  // 品質 = 失效類別 × 抓它的儀器 × 紅燈證明(G8;算法 = lib/failure-class-coverage.mjs,readDefenseHealth 在算 findings 之前讀進 health.failureClasses)
  lines.push(...formatFailureClassCoverageLines(health?.failureClasses), ...formatProtectionLines(health?.protections))
  // 出貨檢查在產品端擋了幾次 / 誤擋(豁免)幾次 / 漏了幾次 / 耗時對上限(BL-711;沒收到產品收據印「沒收到」,不印 0)
  lines.push(...formatConsumerLedgerLines(health?.consumerLedger))
  return lines
}

const parseJson = (response) => { try { return JSON.parse(response.text) } catch { return null } }

/** jobs API 一頁最多 100 筆(per_page 上限)。網址都帶 per_page=100;補讀頁照網址上的 per_page 算頁數(沒寫就用這個數)。 */
const JOBS_API_PAGE = 100
/**
 * 再讀那一次改用的每頁筆數(BL-531)。實測 2026-12-15:main run 49376821584(0.1.0-beta.164 第 2 次嘗試)的
 * jobs?filter=latest&per_page=100 連讀都回 HTTP 5xx「Server Error」,per_page=50 讀得到(50 / 101)—— 一頁 100 個帶 steps 的 job
 * 回應太大時 GitHub 端會固定失敗,同一個網址重讀幾次都一樣,換小一點的頁才讀得到。
 */
const JOBS_API_RETRY_PAGE = 50
const perPageOf = (path) => Number(/[?&]per_page=(\d+)/.exec(path)?.[1]) || JOBS_API_PAGE
/**
 * 一批 jobs 網址讀全(BL-499 之後 CI 一輪 101 個 job:只讀第一頁會永遠判「不完整」,零捕獲 / 檢查重疊 / 假紅跟著量不到)。
 * 第一批讀回後,total_count 比讀到的多的那幾筆補讀第 2.. 頁(一次並行),合成一份放回原位;補讀任一頁讀不到或不是 jobs 陣列 →
 * 原樣回第一頁,呼叫端照 total_count 判不完整(讀不到 ≠ 讀全了)。合併依 job id 去重。回與 paths 同序的 { ok, code, text }。
 * BL-531:讀完之後仍讀不到(HTTP 不是 2xx)或不完整的那幾筆,整筆(含翻頁)再讀一次 —— 0.1.0-beta.164 #198 那一輪的
 * defense-health/unmeasured/overlap 是當下某幾筆讀取失敗(隔天以同一窗、同一批 run 重讀全部讀全:不是翻頁、不是第 2 次嘗試、
 * 也不是還在跑),當時 curlGitHubParallel 只重試連線層失敗(HTTP 0),HTTP 403 / 5xx 一次就定論(0.1.0-beta.167 起它照 GitHub 官方做法:
 * 限流的 403 / 429 照 retry-after 或至少等一分鐘、5xx 1 / 4 / 9 秒退避,同一個網址再讀;權限 403 不再讀)。這裡的再讀另外改用小一點的頁(JOBS_API_RETRY_PAGE:實測有 run 的 per_page=100 固定回 5xx、
 * per_page=50 讀得到 —— 同一個網址再讀不會好),也接「讀到了但不完整」。再讀仍不行 → 照實回,由 jobListProblem 指名。
 */
export function readJobPages(paths, githubBatch, { retries = 1 } = {}) {
  let results = readJobPagesOnce(paths, githubBatch)
  for (let round = 0; round < retries; round += 1) {
    const again = paths.map((_, index) => index).filter((index) => jobListProblem(results[index]) !== null)
    if (!again.length) break
    // 再讀改用小一點的頁(一頁 100 個 job 的回應在 GitHub 端可能固定 5xx,見 JOBS_API_RETRY_PAGE)
    const reread = readJobPagesOnce(again.map((index) => (/[?&]per_page=\d+/.test(paths[index]) ? paths[index].replace(/([?&]per_page=)\d+/, `$1${JOBS_API_RETRY_PAGE}`) : `${paths[index]}${paths[index].includes('?') ? '&' : '?'}per_page=${JOBS_API_RETRY_PAGE}`)), githubBatch)
    results = results.map((response, index) => {
      const at = again.indexOf(index)
      return at >= 0 && jobListProblem(reread[at]) === null ? reread[at] : response
    })
  }
  return results
}

function readJobPagesOnce(paths, githubBatch) {
  const first = githubBatch(paths)
  const follow = paths.map((path, index) => {
    const body = first[index]?.ok ? parseJson(first[index]) : null
    if (!Array.isArray(body?.jobs) || !Number.isInteger(body.total_count) || body.total_count <= body.jobs.length) return []
    return Array.from({ length: Math.ceil(body.total_count / perPageOf(path)) - 1 }, (_, page) => `${path}&page=${page + 2}`)
  })
  if (!follow.some((pages) => pages.length)) return first
  const extra = githubBatch(follow.flat())
  let cursor = 0
  return first.map((response, index) => {
    const pages = extra.slice(cursor, cursor + follow[index].length).map((page) => (page?.ok ? parseJson(page) : null))
    cursor += follow[index].length
    if (!pages.length || pages.some((page) => !Array.isArray(page?.jobs))) return response
    // 依 job id 去重:補讀頁回成同一頁(或讀的當下名單在動)時,重複的筆數不能把「不完整」湊成「讀全了」
    const body = parseJson(response)
    const seen = new Set()
    const jobs = [...body.jobs, ...pages.flatMap((page) => page.jobs)].filter((job) => { const key = job?.id ?? JSON.stringify(job); if (seen.has(key)) return false; seen.add(key); return true })
    return { ...response, text: JSON.stringify({ ...body, jobs }) }
  })
}

/**
 * 一筆 job 清單讀回有什麼問題(純函式;BL-531)。null = 讀全了;否則回一句指名原因的字:HTTP 幾 / 不是 job 清單 / run_id 對不上 /
 * 「讀到 n / 總數(缺 k 個 job)」/「k 個 job 還沒跑完」(清單裡的 run 已是 completed,job 卻還沒結束 = 讀的當下那一輪又動了)。
 * runId 給了才比 run_id。讀不到與不完整分開講:#198 那一次只寫「讀不到或不完整」,事後分不出是哪一種。
 */
export function jobListProblem(response, runId = null) {
  if (!response?.ok) return response?.timedOut ? '時限內沒讀到' : `HTTP ${response?.code ?? '?'}`
  const body = parseJson(response)
  if (!Array.isArray(body?.jobs)) return '回應不是 job 清單'
  if (runId !== null && !body.jobs.every((job) => String(job.run_id) === String(runId))) return 'job 的 run_id 對不上'
  if (Number.isInteger(body.total_count) && body.total_count > body.jobs.length) return `讀到 ${body.jobs.length} / ${body.total_count}(缺 ${body.total_count - body.jobs.length} 個 job)`
  const running = body.jobs.filter((job) => job?.status !== undefined && lower(job.status) !== 'completed').length
  if (running) return `${running} 個 job 還沒跑完`
  return null
}

/**
 * 推送前預看(BL-1513):把還沒跑完的那幾輪、和這一推要開的那一輪,先當成已經跑完,排進最近的 PR CI 清單,最舊的照樣被擠出去。
 * 只換讀回的清單,判定一行都不改 —— 讀的窗只有最近幾百次,每跑完一輪就移一格,沒動程式也可能多冒一個要點名的重疊候選。
 *   live      還沒跑完的 run(GitHub 的 run 物件):當成被這一推取代;已經紅的步驟照算,還沒跑到的不猜(取代之後也不會有結果)
 *   upcoming  這一推要開的那一輪:當成全綠(紅了本來就要再推,那一推會重判)。「這條分支最新一輪」那份清單(readCiRedUnread)也排進去,
 *             只限同一條分支:上一輪紅、修好要推,推上去最新一輪就換掉,不排進去會擋住唯一清得掉它的那一推
 * 回傳形狀同 githubBatch。
 */
export function batchWithPendingRounds(githubBatch, { live = [], upcoming }) {
  const LIST = /\/runs\?event=pull_request&status=completed&per_page=(\d+)&page=(\d+)$/
  const LATEST = /\/runs\?branch=([^&]+)&per_page=(\d+)$/
  const pending = [upcoming, ...live.map((run) => ({ ...run, status: 'completed', conclusion: 'cancelled' }))]
  const ids = new Set(live.map((run) => String(run.id)))
  const pushedOut = new Map([[0, pending]]) // 第 n 頁擠到下一頁的
  const settle = (job) => (lower(job?.status) === 'completed' ? job
    : { ...job, status: 'completed', conclusion: (job?.steps ?? []).some((step) => lower(step?.conclusion) === 'failure') ? 'failure' : 'cancelled' })
  return (paths) => githubBatch(paths).map((response, index) => {
    const body = response?.ok ? parseJson(response) : null
    const page = LIST.exec(paths[index])
    if (page && Array.isArray(body?.workflow_runs)) {
      const size = Number(page[1])
      const all = [...(pushedOut.get(Number(page[2]) - 1) ?? []), ...body.workflow_runs.filter((run) => !ids.has(String(run.id)))]
      pushedOut.set(Number(page[2]), all.slice(size))
      return { ...response, text: JSON.stringify({ ...body, workflow_runs: all.slice(0, size) }) }
    }
    const latest = LATEST.exec(paths[index])
    if (latest && Array.isArray(body?.workflow_runs) && decodeURIComponent(latest[1]) === upcoming.head_branch) {
      return { ...response, text: JSON.stringify({ ...body, workflow_runs: [upcoming, ...body.workflow_runs].slice(0, Number(latest[2])) }) }
    }
    const jobsOf = /\/actions\/runs\/(\d+)\/jobs\?/.exec(paths[index])
    if (jobsOf && ids.has(jobsOf[1]) && Array.isArray(body?.jobs)) return { ...response, text: JSON.stringify({ ...body, jobs: body.jobs.map(settle) }) }
    return response
  })
}

/** 讀不到的 job 清單 → 指名哪一輪、缺什麼(純函式;零捕獲 / 檢查重疊 / 假紅的量不到理由共用)。problems = [{ runId, problem }]。 */
export function describeUnreadJobLists(problems, what) {
  const shown = problems.slice(0, 5).map((item) => `run ${item.runId} ${item.problem}`).join('、')
  return `${problems.length} 次${what}的 job 清單讀不到或不完整:${shown}${problems.length > 5 ? ` …另 ${problems.length - 5} 次` : ''}(同一輪下次讀全就自動消掉,不留發現)`
}
/** .github/workflows/<檔> 解析後(js-yaml 延遲載入:沒 npm ci 時只讓檢查重疊量不到,不讓整支載入失敗)。 */
const readWorkflowYaml = (file) => createRequire(join(REPO_ROOT, 'package.json'))('js-yaml').load(readFileSync(join(REPO_ROOT, '.github', 'workflows', file), 'utf8'))

/**
 * 檢查重疊的讀數(BL-420;判定 = defense-overlap.mjs measureOverlap,這裡只組歷史與 workflow)。零捕獲量不到 → 交 ok: false(理由照抄,
 * 由 measureOverlap 回量不到);PR CI 的 workflow 讀不懂 = 量不到;排程那一支清單或 workflow 讀不到 → 那一支不算,記在 scheduledUnread
 *(defenseFindings 另出一項量不到)。候選附突變確認的第一步(stepMutantSource 靜態判;交叉跑本身不在 release:status 裡跑)。
 */
function readOverlap({ historyError, history, scheduleFiles, ciWorkflowFile, readWorkflowDoc, measure, readRepoText }) {
  if (!history) return measure({ history: { ok: false, reason: `零捕獲那一份讀法量不到:${historyError || '沒有讀回'}` }, doc: null })
  const docOf = (file) => { try { return readWorkflowDoc(file) ?? null } catch { return null } }
  const ciDoc = docOf(ciWorkflowFile)
  if (!ciDoc?.jobs) return { state: 'unmeasured', reason: `讀不懂 .github/workflows/${ciWorkflowFile}(js-yaml 沒裝或檔案讀不到),分不出彙整與環境準備`, candidates: [] }
  const docs = [ciDoc]
  const runs = [...history.ciRuns]
  const scheduledUnread = []
  for (const { file, runs: picked } of history.scheduled) {
    const doc = picked ? docOf(file) : null
    if (!picked || !doc?.jobs) { scheduledUnread.push(file); continue }
    docs.push(doc)
    runs.push(...picked)
  }
  const { roles, ...result } = measure({ history: { ok: true, window: history.ciRuns.length, runs, jobsByRun: history.jobsByRun }, doc: docs })
  const scheduled = scheduleFiles ? scheduleFiles.filter((file) => !scheduledUnread.includes(file)) : null
  if (result.state !== 'measured') return { ...result, scheduled, scheduledUnread }
  let packageScripts = {}
  try { packageScripts = JSON.parse(readRepoText('package.json')).scripts || {} } catch { packageScripts = {} }
  const readScript = (path) => { try { return readRepoText(path) } catch { return null } }
  return { ...result, scheduled, scheduledUnread, candidates: candidateMutantSources({ ...result, roles }, { packageScripts, readScript }) }
}

/**
 * 讀防線健康。全部注入:githubBatch(paths) → 與 paths 同序的 { ok, code, text };git(args) → { ok, stdout };
 * readBacklog() → items 陣列或 null;deepAuditLastAt() → Date 或 null;workflowRunFiles = on: workflow_run 的 workflow 檔名。
 * 篩選寫在網址上 ≠ 回來的就是那種東西(GitHub 對不認得的參數靜默忽略):每一筆都拿自己的欄位對一次篩選,對不上 = 量不到。
 */
export function readDefenseHealth({ repository, monitors, ciWorkflowFile = 'ci.yml', workflowRunFiles = [], githubBatch, git, readBacklog, deepAuditLastAt, governanceHealthLastRun = () => ({ state: 'unreadable', reason: '沒有注入讀法' }), humanRows = [], skillLastRun = () => ({ state: 'unreadable', reason: '沒有注入讀法' }), readMergeLedger = () => null, readFrozenList = () => null, readHookRegistrations = () => JSON.parse(readFileSync(join(REPO_ROOT, 'packages/design-system/ds-canonical/hooks/registrations.json'), 'utf8')), readFailureRegistry = () => JSON.parse(readFileSync(join(REPO_ROOT, 'packages/design-system/ds-canonical/references/failure-class-registry.json'), 'utf8')), readProtections = null, ciHeadroom, version = null, thresholdLedger = () => ({ state: 'unreadable', reason: '沒有注入讀法' }), readRepositoryIa = () => ({ error: '沒有注入讀法' }), readImplementsDebt = () => JSON.parse(readFileSync(join(REPO_ROOT, 'scripts', 'data', 'gate-reachability-baseline.json'), 'utf8')), readRepoText = (path) => readFileSync(join(REPO_ROOT, path), 'utf8'), readFailureClasses = () => readFailureClassCoverageAt(REPO_ROOT), readConsumerLedger = () => readConsumerLedgerAt(REPO_ROOT), readAdapterFailures, readMainFolder = null, readTimingTables = null, readWorkflowDoc = readWorkflowYaml, measureStepOverlap = measureOverlap, readCiDocsAt = null, readHookLatencyReading = null, readHookDebt = () => JSON.parse(readFileSync(join(REPO_ROOT, HOOK_REPLAY_BASELINE_FILE), 'utf8')), readHandins = null, readVerdicts = () => JSON.parse(readFileSync(join(REPO_ROOT, DEFENSE_VERDICTS_FILE), 'utf8')), componentNames = () => readdirSync(join(REPO_ROOT, 'packages/design-system/src/components'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name), readGoalDeferralCorpus = () => readDeferralCorpus(REPO_ROOT), now = new Date() }) {
  const backlogItems = (() => { try { return readBacklog() } catch { return null } })()
  const health = { schedules: monitors ? escalateScheduledMonitors({ monitors, backlogItems }) : null, shouldFire: [], falseReds: null, zeroCatch: null, aiSkills: [] }
  const base = `repos/${repository}/actions/workflows`
  // 檢查重疊(BL-420)的排程那一份:排程監看列出的每一支 workflow(monitors 讀不到 = 排程不量,scheduled 記 null)
  const scheduleFiles = monitors ? [...new Set(Object.values(monitors).map((monitor) => monitor?.file).filter(Boolean))].sort() : null
  // 合併後在 main 上補跑的(monitor.standIn,release-orchestrator listScheduledWorkflows)跟排程跑同一份 workflow,一起算(BL-746)
  const standInFiles = (scheduleFiles || []).filter((file) => Object.values(monitors).some((monitor) => monitor?.file === file && monitor.standIn))
  const first = githubBatch([
    ...workflowRunFiles.map((file) => `${base}/${encodeURIComponent(file)}/runs?event=workflow_run&status=completed&per_page=100`),
    `${base}/${encodeURIComponent(ciWorkflowFile)}/runs?event=pull_request&status=completed&per_page=100&page=1`,
    ...(scheduleFiles || []).map((file) => `${base}/${encodeURIComponent(file)}/runs?event=schedule&status=completed&per_page=${CI_HISTORY_WINDOW}`),
    ...standInFiles.map((file) => `${base}/${encodeURIComponent(file)}/runs?event=repository_dispatch&branch=main&status=completed&per_page=${CI_HISTORY_WINDOW}`),
  ])
  // 0 筆 ≠ 沒跑過(同 PR CI):排程清單 0 筆或篩選沒生效 = 那一支讀不到
  const scheduleLists = (scheduleFiles || []).map((file, index) => {
    const listOf = (response, event) => {
      const body = response?.ok ? parseJson(response) : null
      return Array.isArray(body?.workflow_runs) && body.workflow_runs.every((run) => run.event === event && lower(run.status) === 'completed' && (event === 'schedule' || run.head_branch === 'main')) ? body.workflow_runs : null
    }
    const cron = listOf(first[workflowRunFiles.length + 1 + index], 'schedule')
    // 補跑 0 筆是常態(沒人按過);讀不到則整支算讀不到,不拿少一塊的歷史當全份
    const standIn = standInFiles.includes(file) ? listOf(first[workflowRunFiles.length + 1 + scheduleFiles.length + standInFiles.indexOf(file)], 'repository_dispatch') : []
    const runs = cron?.length && standIn ? [...cron, ...standIn] : null
    return { file, picked: runs ? scheduledRunsToRead(runs) : null }
  })
  let overlapHistory = null
  let overlapHistoryError = null
  workflowRunFiles.forEach((file, index) => {
    const body = first[index]?.ok ? parseJson(first[index]) : null
    const runs = Array.isArray(body?.workflow_runs) && body.workflow_runs.every((run) => run.event === 'workflow_run' && lower(run.status) === 'completed') ? body.workflow_runs : null
    const verdict = classifyShouldFire({ file, runs })
    const trackedBy = verdict.verdict === 'never-succeeded' ? (backlogItems ? openItemsMentioning(backlogItems, file) : null) : undefined
    health.shouldFire.push({ ...verdict, trackedBy, reason: runs ? verdict.reason : `HTTP ${first[index]?.code ?? '?'} 或篩選沒生效` })
  })
  const pageRuns = (response) => {
    const body = response?.ok ? parseJson(response) : null
    return Array.isArray(body?.workflow_runs) && body.workflow_runs.every((run) => run.event === 'pull_request' && lower(run.status) === 'completed') ? body.workflow_runs : null
  }
  const ciResponse = first[workflowRunFiles.length]
  let listed = pageRuns(ciResponse)
  // 窗以 PR 數定(BL-482 (4)):這一頁滿了、還湊不到 ZERO_CATCH_WINDOW_PRS 個 PR → 讀下一頁(最多 CI_HISTORY_PAGES 頁);下一頁讀不到 = 整份量不到
  for (let page = 2; listed && listed.length === (page - 1) * 100 && windowByPrs(listed, ZERO_CATCH_WINDOW_PRS + 1).prs <= ZERO_CATCH_WINDOW_PRS && page <= CI_HISTORY_PAGES; page += 1) {
    const more = pageRuns(githubBatch([`${base}/${encodeURIComponent(ciWorkflowFile)}/runs?event=pull_request&status=completed&per_page=100&page=${page}`])[0])
    listed = more ? [...listed, ...more] : null
  }
  const windowed = listed ? windowByPrs(listed, ZERO_CATCH_WINDOW_PRS) : null
  const ciRuns = windowed ? windowed.runs : null
  if (!ciRuns) {
    const reason = `讀不到最近的 PR CI(HTTP ${ciResponse?.code ?? '?'} 或篩選沒生效)`
    health.falseReds = { ok: false, reason }
    health.zeroCatch = { ok: false, reason }
    overlapHistoryError = reason
  } else if (!ciRuns.length) {
    const reason = 'PR CI 查詢回 0 筆 —— 證明不了查詢拿得到資料,不讀成「沒有假紅 / 沒有失敗」'
    health.falseReds = { ok: false, reason }
    health.zeroCatch = { ok: false, reason }
    overlapHistoryError = reason
  } else {
    const rerunGreen = ciRuns.filter((run) => lower(run.conclusion) === 'success' && Number(run.run_attempt) >= 2)
    // 失敗 + 被取代(取消)的 run 都讀 job 清單(BL-482 (5):取消的 run 裡 job 自己跑完才紅的也是真擋;連帶紅由 stepOutcomes 排除)
    const failed = ciRuns.filter((run) => ['failure', 'cancelled'].includes(lower(run.conclusion)))
    const paths = [
      ...rerunGreen.map((run) => `repos/${repository}/actions/runs/${run.id}/attempts/${Number(run.run_attempt) - 1}/jobs?per_page=100`),
      ...failed.map((run) => `repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`),
      ...scheduleLists.flatMap((entry) => entry.picked?.fetch || []).map((run) => `repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`),
    ]
    const second = readJobPages(paths, githubBatch)
    // 補讀頁、再讀一次之後仍讀不到或少於 total_count = 照實講(指名哪一輪、缺什麼;BL-531),不當成讀全了
    const problems = new Map()
    const jobsOf = (index, runId) => {
      const problem = jobListProblem(second[index], runId)
      if (problem) { problems.set(index, { runId, problem }); return null }
      return parseJson(second[index]).jobs
    }
    const failedNames = (jobs) => jobs.filter((job) => ['failure', 'timed_out'].includes(lower(job.conclusion))).map((job) => job.name)
    const attempts = []
    const rerunProblems = []
    rerunGreen.forEach((run, index) => {
      const jobs = jobsOf(index, run.id)
      if (!jobs) { rerunProblems.push(problems.get(index)); return }
      attempts.push({ runId: run.id, attempt: Number(run.run_attempt) - 1, url: run.html_url || null, failedJobs: failedNames(jobs) })
    })
    const greens = ciRuns.filter((run) => lower(run.conclusion) === 'success').length
    health.falseReds = rerunProblems.length
      ? { ok: false, reason: describeUnreadJobLists(rerunProblems, '重跑的前一次') }
      : { ok: true, window: greens, families: groupFalseReds({ attempts, backlogItems }) }
    const failedProblems = []
    // 檢查重疊(BL-420)讀同一份 job 清單(job 物件帶 steps),不另寫讀法
    const jobsByRun = new Map()
    failed.forEach((run, offset) => {
      const jobs = jobsOf(rerunGreen.length + offset, run.id)
      if (!jobs) { failedProblems.push(problems.get(rerunGreen.length + offset)); return }
      jobsByRun.set(String(run.id), jobs)
    })
    const failedUnreadable = failedProblems.length
    const failedReason = failedUnreadable ? describeUnreadJobLists(failedProblems, '失敗或被取代') : null
    const zeroWindow = { window: ciRuns.length, prs: windowed.prs, failedRuns: failed.filter((run) => lower(run.conclusion) === 'failure').length, cancelledRuns: failed.filter((run) => lower(run.conclusion) === 'cancelled').length }
    if (failedUnreadable) health.zeroCatch = { ok: false, reason: failedReason }
    else {
      // 每次 run 依它的 head_sha 讀那一版 ci.yml(BL-482 (1)):先本機 git,沒有再 contents API;讀不到 = 量不到(zeroCatchSteps 回 ok: false)
      let currentDoc = null
      try { currentDoc = readWorkflowDoc(ciWorkflowFile) ?? null } catch { currentDoc = null }
      const shas = [...new Set(failed.map((run) => String(run.head_sha)))]
      let docsBySha
      try { docsBySha = readCiDocsAt ? readCiDocsAt(shas) : readCiDocsAtSha({ shas, git, githubBatch, repository, file: ciWorkflowFile }) } catch { docsBySha = new Map() }
      const verdict = zeroCatchSteps({ runs: failed, jobsByRun, docsBySha, currentDoc, minOpportunities: ZERO_CATCH_MIN_OPPORTUNITIES })
      health.zeroCatch = verdict.ok ? { ...verdict, ...zeroWindow, minOpportunities: ZERO_CATCH_MIN_OPPORTUNITIES } : { ok: false, reason: verdict.reason }
    }
    let offset = rerunGreen.length + failed.length
    const scheduled = scheduleLists.map(({ file, picked }) => {
      if (!picked) return { file, runs: null }
      // 「只列、不停」的那個 job 也不進重疊:同一支檢查在兩台上一起紅,會變成候選、擋合併
      for (const run of picked.fetch) { const jobs = jobsOf(offset, run.id); offset += 1; if (jobs) jobsByRun.set(String(run.id), jobs.filter((job) => !noticeOnly(file, job))) }
      return { file, runs: picked.keep }
    })
    // 重疊讀同一窗(被取代的 run 裡 job 自己跑完才紅的也算一次抓到,判法同 stepOutcomes)
    if (failedUnreadable) overlapHistoryError = failedReason
    else overlapHistory = { ciRuns, jobsByRun, scheduled }
  }
  health.overlap = readOverlap({ historyError: overlapHistoryError, history: overlapHistory, scheduleFiles, ciWorkflowFile, readWorkflowDoc, measure: measureStepOverlap, readRepoText })
  let branchCommits = null
  const log = git(['log', '--format=%s%x1f%b%x1e', 'origin/main..HEAD'])
  if (log?.ok) branchCommits = String(log.stdout).split('\x1e').map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => { const [subject, body] = chunk.split('\x1f'); return { subject, body } })
  {
    const full = git(['log', '--format=%H%x1f%B%x1e', 'origin/main..HEAD'])
    const itemsAt = (sha) => { const shown = git(['show', `${sha}:${BACKLOG_ITEMS_FILE}`]); try { return shown?.ok ? JSON.parse(shown.stdout).items ?? null : null } catch { return null } }
    health.releasePruneVersion = version
    health.releasePrune = releasePruneDue({ version, backlogItems, log: full?.ok ? String(full.stdout) : null, itemsAt })
  }
  let lastAudit = null
  try { lastAudit = deepAuditLastAt() } catch { lastAudit = null }
  let healthRun
  try { healthRun = governanceHealthLastRun() } catch (error) { healthRun = { state: 'unreadable', reason: error.message } }
  health.aiSkills = dueAiSkills({ branchCommits, deepAuditLastAt: lastAudit, governanceHealthLastRun: healthRun, now })
  const changes = git(['log', '-z', '--format=%x1e%cI', '--name-status', 'origin/main..HEAD'])
  health.humanRowsDeclared = humanRows.length
  health.humanReviews = dueHumanReviews({ rows: humanRows, branchChanges: changes?.ok ? parseBranchChanges(changes.stdout) : null, lastRun: skillLastRun, folderOnMain: (dir) => { const listed = git(['ls-tree', '-d', '-z', '--name-only', 'origin/main', '--', dir]); return listed?.ok ? splitNulPaths(listed.stdout)[0] === dir : null } })
  try { health.thresholds = thresholdLedger() } catch (error) { health.thresholds = { state: 'unreadable', reason: error.message } }
  // 只印不擋的三個讀數(BL-337 / BL-350 / BL-341 G-13;不進 findings,見 summarizeAdapterFailures 上方說明)
  if (readAdapterFailures) { try { health.adapterFailures = readAdapterFailures() } catch (error) { health.adapterFailures = { state: 'unreadable', reason: error.message } } }
  // BL-500:主資料夾落後 origin/main(沒注入 = 用同一個 git 讀,主資料夾 = GOVERNANCE_RELEASE_CONSENT_DIR 指的那份或這一份;只印不擋)
  try { health.mainFolderLag = readMainFolder ? readMainFolder() : readMainFolderLag({ git, now }) } catch (error) { health.mainFolderLag = { state: 'unreadable', reason: error.message } }
  const tagList = git(['for-each-ref', '--format=%(refname:short)%09%(creatordate:short)%09%(creatordate:iso-strict)', 'refs/tags/v*'])
  const tagDates = tagList?.ok ? parseReleaseTagDates(tagList.stdout) : null
  // 表格反應快慢的整張表跟上這一版沒有(注入才讀;只印不擋)
  if (readTimingTables) { try { health.timingTable = timingTableHealth({ git, version, tags: tagDates, records: readTimingTables() }) } catch (error) { health.timingTable = { state: 'unreadable', reason: error instanceof Error ? error.message : String(error) } } }
  let components = []
  try { components = componentNames() } catch { components = [] }
  health.consumerReports = consumerReportTrend({ items: backlogItems, tags: tagDates, version, components })
  health.userFollowups = userFollowupCount({ items: backlogItems, tags: tagDates, version })
  // 凍結名單:這條分支那一份 vs origin/main 那一份(讀不到 = 量不到)。origin/main 那一份跟著改名走(lib/git-path-at-rev.mjs):
  // BL-315 把 gate-reachability-baseline.json 從 scripts/ 搬進 scripts/data/,用新路徑讀不到就被當成「這條分支新加的名單檔」從 0 算,
  // 每一筆都算變長(M37:搬走了 ≠ 新增)。只有 origin/main 是 commit、改名表裡沒有、ls-tree 也沒有這個檔才是 absent(從 0 算);
  // 其餘 git 失敗都是 unreadable(量不到),不當成 0
  const pairs = new Map()
  const basePaths = createGitPathReader({ git })
  const listPair = (file) => {
    if (pairs.has(file)) return pairs.get(file)
    let base = null
    let baseState = 'unreadable'
    let baseText = null
    let shown
    try { shown = basePaths.readAt('origin/main', file) } catch { shown = undefined }
    if (shown === null) baseState = 'absent'
    else if (shown) { baseText = shown.text; try { base = JSON.parse(shown.text); baseState = 'read' } catch { base = null } }
    let head = null
    if (file.endsWith('.json')) { try { head = readFrozenList(file) } catch { head = null } }
    const pair = { base, head, baseState, baseText }
    pairs.set(file, pair)
    return pair
  }
  health.frozenLists = FROZEN_LIST_FILES.map((file) => { const { base, head, baseState } = listPair(file); return frozenListGrowth({ file, base, head, baseAbsent: baseState === 'absent' }) })
  let ledger = null
  try { ledger = readMergeLedger() } catch { ledger = null }
  // BL-500:context 成本(合回點紀錄的 contextCost;這一版最後一筆對上一版最後一筆;只印不擋)
  health.contextCost = contextCostTrend(ledger, version)
  {
    const { base, head, baseState } = listPair(GOAL_COVERAGE_FILE)
    // BL-719:核對是這一版的才讀基準(git);缺口接手項的延後原話語料讀不到 = null → 那一項量不到(不當成沒有原話)
    let reviewBase
    if (version && head?.review?.version === version) { try { reviewBase = readGoalReviewBase(git, head.review.base) } catch (error) { reviewBase = { ok: false, reason: error instanceof Error ? error.message : String(error) } } }
    let deferralCorpus = null
    try { deferralCorpus = readGoalDeferralCorpus() } catch { deferralCorpus = null }
    health.goalCoverage = goalCoverageHealth({ head, base, baseState, version, ledger, reviewBase, backlogItems, deferralCorpus })
  }
  health.alignment = alignmentReadings({ ledger, version, backlogItems, derivedDiff: readDerivedLinesDiff(git) })
  const headSha = git(['rev-parse', 'HEAD'])
  health.mergePoints = classifyMergePoints(ledger, { version, branchMerges: branchIntegrations(git, ledger?.trackFrom ?? null), head: headSha?.ok ? headSha.stdout.trim() || null : null })
  if (ciHeadroom !== undefined) health.ciHeadroom = ciHeadroom
  if (readProtections) { try { health.protections = readProtections() } catch (error) { health.protections = [{ repository: '全部', ok: null, reason: error instanceof Error ? error.message : String(error) }] } }
  let failureRegistry = null
  try { failureRegistry = readFailureRegistry() } catch { failureRegistry = null }
  // BL-501:寫入前 hook 擋下帳(登記名單與動作守門名單讀不到 = 量不到)
  {
    let registrations = null
    try { registrations = readHookRegistrations() } catch { registrations = null }
    health.preToolStops = preToolStopReading({ merges: ledger?.merges, registered: registrations && registeredHookNames(registrations, 'PreToolUse'), guards: failureRegistry?.hookActionGuards && Object.keys(failureRegistry.hookActionGuards) })
  }
  health.frozenLists.push(declaredListGrowth({ registry: failureRegistry, readText: readRepoText, readBase: (file) => { const { baseState, baseText } = listPair(file); return { state: baseText === null ? (baseState === 'absent' ? 'absent' : 'unreadable') : 'read', text: baseText } } }))
  if (health.frozenLists.some((list) => list.grew?.length)) {
    const { base, baseState } = listPair(BACKLOG_ITEMS_FILE)
    if (baseState === 'unreadable') health.frozenLists.push({ ok: false, reason: `origin/main 的 ${BACKLOG_ITEMS_FILE} 讀不到 —— 證明不了名單變長的點名是不是這一次的` })
    health.listNamings = { baseItems: Array.isArray(base) ? base : base?.items ?? [], version }
  }
  health.frozenListDue = frozenListDueFindings({ registry: failureRegistry, today: now.toISOString().slice(0, 10), backlogItems, readText: readRepoText })
  // 檢查的帳(BL-338;C2):合回點紀錄 + 待辦正本 + stopChecks(failure-class-registry.json;stop 包同版加)
  health.checkLedger = ledger ? checkLedger({ ledger, version, backlogItems, stopChecks: failureRegistry?.stopChecks ?? null }) : { ok: false, reason: `讀不到 ${MERGE_POINT_LEDGER}` }
  // 失效類別 × 儀器(G8)要在算 findings 之前讀進來,停點(defenseMergeStop 只讀 health.findings)才收得到
  try { health.failureClasses = readFailureClasses() } catch (error) { health.failureClasses = { error: error instanceof Error ? error.message : String(error) } }
  try { health.consumerLedger = readConsumerLedger() } catch (error) { health.consumerLedger = { error: error instanceof Error ? error.message : String(error) } }
  health.checkTotal = readCheckTotal({ git, tags: tagDates, ciWorkflowFile })
  // BL-526 ①:CI 各檢查的成本(main 最近幾輪跑完的 CI;擋下次數 = 上面零捕獲那一份,同一次讀回)
  try { health.ciCost = readCiCost({ repository, ciWorkflowFile, githubBatch, git, catches: health.zeroCatch, readCiDocsAt }) } catch (error) { health.ciCost = { ok: false, reason: error instanceof Error ? error.message : String(error) } }
  try { health.ciCostPr = readPrCiCost({ repository, ciWorkflowFile, githubBatch, git, main: health.ciCost, readCiDocsAt }) } catch (error) { health.ciCostPr = { ok: false, reason: error instanceof Error ? error.message : String(error) } }
  // S4(BL-490 (1)):/knowledge-prune 判過「留」、被判的那一段定義也沒變的候選不再列(零捕獲 / 檢查重疊 / CI 貴又零捕獲;判定紀錄 DEFENSE_VERDICTS_FILE)
  {
    let record = null
    let recordError = null
    try { record = readVerdicts() } catch (error) { recordError = error instanceof Error ? error.message : String(error) }
    let headDoc = null
    try { headDoc = readWorkflowDoc(ciWorkflowFile) ?? null } catch { headDoc = null }
    Object.assign(health, applyDefenseVerdicts({ zeroCatch: health.zeroCatch, overlap: health.overlap, ciCost: health.ciCost }, { record, recordError, doc: headDoc }))
  }
  // BL-526 ②:hook 延遲(本機對話紀錄;注入才讀 —— release-orchestrator 注入,單元測試不碰本機紀錄)
  if (readHookLatencyReading) { try { health.hookLatency = readHookLatencyReading() } catch (error) { health.hookLatency = { ok: false, reason: error instanceof Error ? error.message : String(error) } } }
  // BL-497 (1):寫入當下不再唸的既有違規,每支 hook 還剩幾筆(只印不擋)
  try { health.hookDebt = hookDebtCounts(readHookDebt()) } catch (error) { health.hookDebt = { ok: false, reason: error instanceof Error ? error.message : String(error) } }
  // BL-744:交件了沒派規格核對的包(注入才讀:交件夾不進版控,只在協調者那台機器上)
  if (readHandins) { try { health.handins = handinsAwaitingReview({ folders: readHandins(), ledger, version }) } catch (error) { health.handins = { ok: false, reason: error instanceof Error ? error.message : String(error) } } }
  // BL-538:這條分支最新一次推送的 CI 有沒有人讀到終局
  let gatingNames = null
  try { gatingNames = expectedCiJobNames(readWorkflowDoc(ciWorkflowFile) ?? null).gating ?? null } catch { gatingNames = null }
  try { health.ciRedUnread = readCiRedUnread({ repository, ciWorkflowFile, githubBatch, git, ledger, gatingNames }) } catch (error) { health.ciRedUnread = { state: 'unreadable', reason: error instanceof Error ? error.message : String(error) } }
  // G-09:這一版走到哪(只印不擋;上一版 = 版號比這一版小的最新 tag)
  {
    const previous = tagDates?.filter((tag) => !version || compareVersions(tag.version, version) < 0).at(-1) ?? null
    const at = previous ? git(['log', '-1', '--format=%cI', `v${previous.version}`]) : null
    health.progress = versionProgress({ version, backlogItems, ledger, releasedAt: at?.ok ? String(at.stdout).trim() : null, spans: version ? readReleaseCadence({ git, tags: tagDates, version }) : null, handins: health.handins, ciRedUnread: health.ciRedUnread, now })
    health.hookLoadLines = formatHookLoadLines(ledger?.merges, version)
  }
  health.findings = defenseFindings(health, backlogItems)
  // 顯示用的舊欄位跟停點同一個判法(避免「處理中:BL-x」與停點列出同一項並存)
  const trackedOf = (key) => health.findings.find((item) => item.key === key)?.trackedBy ?? (Array.isArray(backlogItems) ? [] : null)
  for (const item of health.schedules?.escalated || []) item.trackedBy = trackedOf(`${FINDING_KEY_PREFIX}schedule/${item.file}`)
  for (const item of health.shouldFire || []) if (item.verdict === 'never-succeeded') item.trackedBy = trackedOf(`${FINDING_KEY_PREFIX}never-succeeded/${item.file}`)
  for (const family of health.falseReds?.families || []) family.trackedBy = trackedOf(`${FINDING_KEY_PREFIX}false-red/${jobFamily(family.job)}`)
  try { health.repositoryIa = readRepositoryIa() } catch (error) { health.repositoryIa = { error: error instanceof Error ? error.message : String(error) } }
  return health
}

/**
 * 這條分支上合回別的分支的 merge commit(origin/main..<tip> 裡第二個 parent 不在 origin/main 上的;依時間由舊到新)。
 * trackFrom = ledger 的起算點:它和它之前的 merge 不算(ledger 建立前的合回點沒有辦法記)。git 失敗 = null(量不到)。
 * 讀者用 tip = HEAD;寫入者(agent-token-readback.mjs --record)用 tip = 這個合回點推到 PR 的 head,再交給 mergePointCovers。
 */
export function branchMergeCommits(git, trackFrom = null, tip = 'HEAD') {
  return branchCommitRows(git, trackFrom, tip, [])
}

function branchCommitRows(git, trackFrom, tip, trailers) {
  // 範圍內的 commit 一次讀完。第二個 parent 一定可由 tip 到達，故其不在範圍內恰好表示已在 main。
  // trackFrom 另算，不能先排除舊 commit，否則舊包合回時會誤判已在 main。
  const list = git(['rev-list', '--reverse', '--no-commit-header', '--format=%H%x00%P%x00%s', `origin/main..${tip}`])
  if (!list?.ok) return null
  const rows = list.stdout.split('\n').filter(Boolean).map((line) => line.split('\x00'))
  if (rows.some(([sha, parents, subject]) => !/^[0-9a-f]{40}$/.test(sha) || parents === undefined || subject === undefined)) return null
  const branch = new Set(rows.map(([sha]) => sha))
  let tracked = null
  if (trackFrom) {
    const active = git(['rev-list', '--merges', `origin/main..${tip}`, `^${trackFrom}`])
    if (!active?.ok) return null
    tracked = new Set(active.stdout.split('\n'))
  }
  // 依 git 原順序插入非 merge 的合回，確保缺測鍵永遠取最後一個漏記的 commit。
  const bySha = new Map(trailers.map((row) => [row.sha, row]))
  if (trailers.some(({ sha }) => !branch.has(sha))) return null
  const out = []
  for (const [sha, parents, subject] of rows) {
    if (bySha.has(sha)) out.push(bySha.get(sha))
    else if ((!tracked || tracked.has(sha)) && branch.has(parents.split(' ')[1])) out.push({ sha, subject: subject.trim() })
  }
  return out
}

/**
 * 不經 merge commit 的合回(直接帶入、套補丁、cherry-pick;G-31)在 commit 訊息裡獨立一行 `Merge-Package: <包名>`
 *(寫法同 Similar-Bugs-Scan:行首、冒號後接包名;一個 commit 合回幾包就寫幾行)。純函式:訊息 → 包名陣列(去重、照出現順序);
 * 包名形狀同 --packages(英數開頭、只含英數 . _ -),不合的那一行不算。
 */
export const MERGE_PACKAGE_TRAILER = 'Merge-Package'
const MERGE_PACKAGE_LINE_RE = new RegExp(String.raw`^${MERGE_PACKAGE_TRAILER}:[ \t]*([A-Za-z0-9][\w.-]*)[ \t]*$`, 'gm')
export function packageTrailersOf(message) {
  return [...new Set([...String(message ?? '').matchAll(MERGE_PACKAGE_LINE_RE)].map((match) => match[1]))]
}

/**
 * 這條分支上帶包名尾行的合回 commit(origin/main..<tip> 第一父鏈上的非 merge commit、訊息有 `Merge-Package:` 行的;由舊到新)。
 * 只看第一父鏈:包分支自己的 commit 經 merge commit 合回時已由那個 merge commit 涵蓋(branchMergeCommits),不重算。
 * trackFrom 和它之前的不算(同 branchMergeCommits)。git 失敗 = null(量不到)。回 [{ sha, subject, packages }]。
 */
export function packageTrailerCommits(git, trackFrom = null, tip = 'HEAD') {
  const range = [`origin/main..${tip}`, ...(trackFrom ? [`^${trackFrom}`] : [])]
  const log = git(['log', '--no-merges', '--first-parent', '--reverse', '--format=%H%x00%s%x00%B%x1e', ...range])
  if (!log?.ok) return null
  const out = []
  for (const record of log.stdout.split('\x1e')) {
    const [sha, subject, body] = record.replace(/^\n+/, '').split('\x00')
    if (!/^[0-9a-f]{40}$/.test(sha ?? '')) continue
    const packages = packageTrailersOf(body)
    if (packages.length) out.push({ sha, subject: subject ?? '', packages })
  }
  return out
}

// 與 --record 共用兩種合回來源，任一讀不到都不得當成沒合回。
export function branchIntegrations(git, trackFrom = null, tip = 'HEAD') {
  const trailers = packageTrailerCommits(git, trackFrom, tip)
  return trailers && branchCommitRows(git, trackFrom, tip, trailers)
}

/**
 * 這條分支最後一次推上去的 commit(BL-773;合回當下擋漏記用)。= tip 的第一父鏈(origin/main..tip,新到舊)上,第一個被
 * refs/remotes/<remote>/*(main、HEAD 除外)指到的 commit。只認第一父鏈:合進來的包分支(另一條 remote ref,如 pkg/b168-devmode)
 * 在第二父鏈上,它推過不等於這條分支推過;`refs/remotes/<非 origin>`(本機取來的包 bundle、別的副本)不是推到 GitHub 的,不認。
 * 回 { ok: true, sha, refs }(推過)/ { ok: true, sha: null, refs: [] }(第一父鏈上沒有任何 remote ref = 還沒推過)/ { ok: false, reason }(git 讀不到,
 * 或 remote 指到本機路徑)。
 * M37 三問:(1) 要的性質 = 「這個合回點之前、已經推上去讀過 CI 的合回點」;(2) 拿來判的值 = 本機 remote-tracking ref 在第一父鏈上的位置;
 * (3) 何時分開:(a) 別的副本推的、本機沒 fetch → ref 停在舊的位置,少判(不會誤擋);(b) 推了但 CI 還沒讀完 → 判成已推送,要等第一次讀回、記完再套
 *(work-process.md「合回點」那一輪 CI 讀完才推下一包;記帳要 CI 結論,agent-token-readback.mjs --ci-first);(c) 這個副本是從另一份本機副本 clone 的
 *(origin = 本機路徑,0.1.0-beta.168 各包副本都是)→ refs/remotes/origin/* 是那份副本當時的分支、不是推上去的,判成量不到(不讀成推過、也不讀成沒推)。
 * remote 網址只判形狀、不印(可能帶憑證)。
 */
export function isLocalRemoteUrl(url) {
  return /^(\/|\.{1,2}\/|file:\/\/|[A-Za-z]:[\\/])/.test(String(url ?? '').trim())
}
export function pushedMergeTip(git, { remote = 'origin', tip = 'HEAD' } = {}) {
  const url = git(['remote', 'get-url', remote])
  if (!url?.ok) return { ok: false, reason: `讀不到 remote「${remote}」的網址(git remote get-url 失敗;沒有這個 remote 就判不了推過沒)` }
  if (isLocalRemoteUrl(url.stdout)) return { ok: false, reason: `remote「${remote}」指到本機路徑(這個副本是從另一份副本 clone 的),refs/remotes/${remote}/* 不代表推上去過 —— 在推送用的那一份整合副本跑` }
  const chain = git(['rev-list', '--first-parent', `${remote}/main..${tip}`])
  if (!chain?.ok) return { ok: false, reason: `讀不到 ${remote}/main..${tip} 的第一父鏈(git rev-list 失敗)` }
  const refs = git(['for-each-ref', '--format=%(objectname) %(refname)', `refs/remotes/${remote}/`])
  if (!refs?.ok) return { ok: false, reason: `讀不到 refs/remotes/${remote}/(git for-each-ref 失敗)` }
  const byCommit = new Map()
  for (const line of refs.stdout.split('\n').filter(Boolean)) {
    const [sha, ref] = line.trim().split(/\s+/)
    if (!sha || !ref || ref === `refs/remotes/${remote}/HEAD` || ref === `refs/remotes/${remote}/main`) continue
    byCommit.set(sha, [...(byCommit.get(sha) ?? []), ref])
  }
  for (const sha of chain.stdout.split('\n').map((line) => line.trim()).filter(Boolean)) {
    if (byCommit.has(sha)) return { ok: true, sha, refs: byCommit.get(sha) }
  }
  return { ok: true, sha: null, refs: [] }
}

/**
 * 合回當下擋漏記(BL-773;寫入者之外唯一的即時讀者,呼叫端 scripts/gates/static/merge-point.mjs --apply):已經推上去的合回 merge commit
 * 每一個都要在合回點帳本某一筆的 covers 裡 —— 判法就是 classifyMergePoints(release:status 防線健康那一支),只把範圍從 HEAD 換成
 * 上一次推送的 commit(pushedMergeTip):這一輪新合、還沒推的 merge commit 還沒讀 CI、記不了,不算漏。
 * 為什麼一定要在這裡擋、不能等 release:status:--record 一次把 head 之前所有沒涵蓋的 merge commit 收進同一筆(mergePointCovers),
 * 漏記一個合回點之後下一次記帳就把兩個合回點併成一筆(檔頭 M37 三問 (3)(a)),事後讀者再也看不出漏過 —— 只有下一個合回點開始前看得到。
 * 回 { ok, pushed, merges, reason?, reading?, instrument? }:instrument = 量不到(git / 帳本讀不到),呼叫端照儀器失效處理,不當成通過。
 */
export function pushedMergePointGap({ ledger, git, version = null, tip = 'HEAD', remote = 'origin' }) {
  const pushed = pushedMergeTip(git, { remote, tip })
  if (!pushed.ok) return { ok: false, instrument: true, pushed, merges: null, reason: pushed.reason }
  if (!pushed.sha) return { ok: true, pushed, merges: [] }
  const merges = branchIntegrations(git, ledger?.trackFrom ?? null, pushed.sha)
  const verdict = classifyMergePoints(ledger, { version, branchMerges: merges, head: pushed.sha })
  if (verdict.ok) return { ok: true, pushed, merges }
  return { ok: false, instrument: merges === null || !Array.isArray(ledger?.merges), pushed, merges, reason: verdict.reason, reading: verdict.reading }
}

/** 「這一輪深度稽核的證據齊了」的紀錄名(skill-runs/ 底下;寫入端 = scripts/tools/verify-deep-audit-coverage.mjs,只在 coverageStatus = complete 時寫) */
export const DEEP_AUDIT_COMPLETE_RECORD = 'deep-audit-complete'

/**
 * 最近一次**證據齊全**的 deep audit 是什麼時候;沒有 = null(量不到)。
 * 讀驗證器判過「齊」才寫的那一筆,不看證據資料夾裡檔案的時間:開了頭沒做完、只放一份不完整的紀錄,檔案時間一樣是新的(BL-1048)。
 * gitDirectory 必須是寫入端用的同一個(--absolute-git-dir,不是 --git-common-dir:linked worktree 兩者不同)。
 */
export function newestDeepAuditEvidence(gitDirectory) {
  const record = lastSkillRun(gitDirectory, DEEP_AUDIT_COMPLETE_RECORD)
  return record.state === 'read' ? record.at : null
}

/**
 * 同族於 lastSkillRunAcross(BL-479):deep audit 證據也可能記在發版同意指向的那份 checkout。各份取最新,都沒有 = null(量不到)。
 * 哪幾份算數由呼叫端決定(release-orchestrator.mjs skillRunGitDirectories:同一個 repo 才收)。read 可注入(測試用)。
 */
export function newestDeepAuditEvidenceAcross(gitDirectories, { read = newestDeepAuditEvidence } = {}) {
  let newest = null
  for (const gitDirectory of new Set(gitDirectories.filter(Boolean))) {
    const at = read(gitDirectory)
    if (at instanceof Date && !Number.isNaN(at.getTime()) && (!newest || at > newest)) newest = at
  }
  return newest
}

// ── 只印不擋的三個讀數(BL-337 / BL-350 / BL-341 G-13)────────────────────────────────────────────
// 都是「先量」:rule-placement.md「檢查的帳」沒列成發現的,只印在防線健康、不進 findings(不進合併前停點);讀不到 = 量不到。

/** BL-337:hook 入口一般模式放行的紀錄目錄(寫入端 = scripts/run-provider-hook.mjs recordAdapterFailure;兩邊的目錄名由 plugin-hook-runtime.test.mjs「BL-337」對)。 */
export const ADAPTER_FAILURE_DIR = 'adapter-failures'

/**
 * 入口出錯 / hook 降級的帳(純函式)。records = 每行一筆 { at, kind: 'entry-error' | 'hook-degraded', cause, event, reason }。
 * 回 { state: 'read', total, entryErrors, degraded, firstAt, lastAt, causes: [[cause, n]…] }。
 * 不切「近 N 天」:沒有任何規則寫過那個天數(gate-reachability 擋沒有出處的門檻),所以照實數全部紀錄、附最早 / 最近時間。
 */
export function summarizeAdapterFailures(records) {
  const rows = (records || []).filter((row) => row && typeof row.at === 'string' && Number.isFinite(Date.parse(row.at)))
  const causes = new Map()
  for (const row of rows) {
    const key = `${row.kind === 'hook-degraded' ? '降級 ' : ''}${row.cause || '(沒寫原因)'}`
    causes.set(key, (causes.get(key) ?? 0) + 1)
  }
  const sorted = rows.map((row) => row.at).sort()
  return {
    state: 'read', total: rows.length, firstAt: sorted[0] ?? null, lastAt: sorted[sorted.length - 1] ?? null,
    entryErrors: rows.filter((row) => row.kind !== 'hook-degraded').length, degraded: rows.filter((row) => row.kind === 'hook-degraded').length,
    causes: [...causes].sort((a, b) => b[1] - a[1]),
  }
}

/**
 * 讀 <git 共用目錄>/governance-runtime/adapter-failures/*.jsonl(寫入端用同一個 clone 的共用 git 目錄,各 worktree 寫同一處)。
 * 目錄不存在 = absent(這份 clone 沒有紀錄 —— 不等於沒出錯:紀錄從 0.1.0-beta.162 起才有,而且只記在 session 專案那一份 clone)。
 */
export function readAdapterFailureLog(gitCommonDir) {
  if (!gitCommonDir) return { state: 'unreadable', reason: 'git rev-parse --git-common-dir 失敗' }
  const directory = join(gitCommonDir, 'governance-runtime', ADAPTER_FAILURE_DIR)
  if (!existsSync(directory)) return { state: 'absent', directory }
  const records = []
  let bad = 0
  for (const name of readdirSync(directory).filter((file) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(file))) {
    for (const line of readFileSync(join(directory, name), 'utf8').split('\n')) {
      if (!line.trim()) continue
      try { records.push(JSON.parse(line)) } catch { bad += 1 }
    }
  }
  return { ...summarizeAdapterFailures(records), directory, bad }
}

export function formatAdapterFailureLines(log) {
  if (log === undefined) return []
  if (!log || log.state === 'unreadable') return [`   ⚠️ hook 入口出錯 / 降級(一般模式放行,檢查等於沒做):量不到(${log?.reason || '沒有讀回'})`]
  if (log.state === 'absent') return [`   ⓘ hook 入口出錯 / 降級:這份 clone 沒有紀錄(${log.directory};紀錄從 0.1.0-beta.162 起、只寫在 session 專案那一份 clone —— 沒紀錄 ≠ 沒出錯)`]
  const top = log.causes.slice(0, 3).map(([cause, n]) => `${cause} ${n} 次`).join('、')
  return [`   ${log.total ? '⚠️' : 'ⓘ'} hook 入口出錯 / 降級(一般模式放行,檢查等於沒做):共 ${log.total} 次(入口出錯 ${log.entryErrors}、單支降級 ${log.degraded})${top ? `;最多:${top}` : ''};最早 ${log.firstAt ?? '—'}、最近 ${log.lastAt ?? '—'}${log.bad ? `;${log.bad} 行讀不懂` : ''}(${log.directory})`]
}

/** 版號 → 可比的數字陣列(0.1.0-beta.161 → [0,1,0,161])。 */
const versionKey = (version) => String(version).replace(/^v/, '').split(/[.-]/).map((part) => (/^\d+$/.test(part) ? Number(part) : part)).filter((part) => typeof part === 'number')
const compareVersions = (a, b) => { const x = versionKey(a); const y = versionKey(b); for (let i = 0; i < Math.max(x.length, y.length); i += 1) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d } return 0 }

// ── 只印不擋的讀數(續):context 成本、主資料夾落後 origin/main(BL-500)──────────────────────────────────
// 同上一段:先量、不進 findings(不進合併前停點);讀不到 = 量不到。比上一版漲多少才列候選、候選交誰,判定住
// packages/design-system/ds-canonical/skills/governance-health/SKILL.md Phase 2「2e」,本檔只算數字。

/** 合回點一筆的 contextCost(寫入者 scripts/tools/agent-token-readback.mjs --record;定義見該檔 summarizeContextCost)→ 印用的讀數。純函式。 */
function contextReadings(merge) {
  const cost = merge.contextCost
  const percent = (part) => (cost.contextTokens ? Math.round((part / cost.contextTokens) * 1000) / 10 : null)
  return {
    id: merge.id, version: merge.version, calls: cost.calls,
    fixedLoadTokens: cost.fixedLoad?.estTokens ?? null, over300kPercent: percent(cost.over300kTokens), subagentPercent: percent(cost.subagentContextTokens),
    hookChars: cost.hookContext?.chars ?? null, hookP90Ms: cost.hookLatency?.p90Ms ?? null, hookSampled: cost.hookLatency?.calls ?? 0, toolCalls: cost.toolCalls ?? null,
  }
}

/**
 * context 成本趨勢(純函式):這一版(version;沒給 = ledger 裡最新的版)最後一筆有 contextCost 的合回點,對上一版(版號比它小的最新一版)最後一筆。
 * 沒有 contextCost 的筆略過 —— 0.1.0-beta.163 之前的合回點都沒有這一欄,記成量不到、不當成 0。
 */
export function contextCostTrend(ledger, version = null) {
  if (!ledger || !Array.isArray(ledger.merges)) return { ok: false, reason: `讀不到 ${MERGE_POINT_LEDGER}` }
  const rows = ledger.merges.filter((merge) => merge?.contextCost && typeof merge.version === 'string')
  const target = version ?? rows.map((merge) => merge.version).sort(compareVersions).at(-1) ?? null
  const current = rows.filter((merge) => merge.version === target).at(-1) ?? null
  const earlier = rows.filter((merge) => target && compareVersions(merge.version, target) < 0)
  const previousVersion = earlier.map((merge) => merge.version).sort(compareVersions).at(-1) ?? null
  const previous = earlier.filter((merge) => merge.version === previousVersion).at(-1) ?? null
  return { ok: true, version: target, current: current ? contextReadings(current) : null, previous: previous ? contextReadings(previous) : null }
}

export function formatContextCostLines(trend) {
  if (trend === undefined) return []
  if (!trend?.ok) return [`   ⚠️ context 成本:量不到(${trend?.reason || '沒有讀回'})`]
  if (!trend.current) return [`   ⚠️ context 成本:量不到 —— ${trend.version ?? '這一版'} 還沒有記了 contextCost 的合回點(寫入者 agent-token-readback.mjs --record;0.1.0-beta.163 前的紀錄沒有這一欄)`]
  const { current, previous } = trend
  const n = (value) => (value === null || value === undefined ? '量不到' : Number(value).toLocaleString('en-US'))
  const change = (field, unit = '') => {
    if (!previous || previous[field] === null || current[field] === null) return ''
    const delta = previous[field] ? Math.round(((current[field] - previous[field]) / previous[field]) * 100) : null
    return `(上一版 ${n(previous[field])}${unit}${delta === null ? '' : `,${delta >= 0 ? '+' : ''}${delta}%`})`
  }
  return [
    `   ⓘ context 成本(合回點 ${current.id},${current.version};${previous ? `對上一版 ${previous.version} 的 ${previous.id}` : '上一版沒有記 contextCost,比不了'};比上一版漲多少列候選由 /governance-health 判):`,
    `      固定載入約 ${n(current.fixedLoadTokens)} token${change('fixedLoadTokens')}、超過 30 萬的 context ${n(current.over300kPercent)}%${change('over300kPercent', '%')}、子代理佔 ${n(current.subagentPercent)}%${change('subagentPercent', '%')}、` +
      `hook 注入 ${n(current.hookChars)} 字${change('hookChars')}、hook 延遲 p90 ${n(current.hookP90Ms)} ms${change('hookP90Ms')}(樣本 ${n(current.hookSampled)} 次 / 工具呼叫 ${n(current.toolCalls)} 次:沒有輸出的 hook 不留紀錄)`,
  ]
}

/**
 * 主資料夾落後 origin/main(純函式)。主資料夾 = session 開在的那一份 checkout(它的 hook 跑的是它自己檢出的程式;2026-12-07–13 舊版入口洪水的根因)。
 * missing = origin/main 有、主資料夾 HEAD 沒有的 commit(由舊到新,{ sha, at });落後天數 = 最舊那一個到現在幾天。null = 量不到。
 */
export function mainFolderLag({ folder = null, head = null, missing = null, originMain = null, via = null, now = new Date() } = {}) {
  if (!head) return { state: 'unreadable', folder, reason: '讀不到主資料夾 HEAD' }
  if (!Array.isArray(missing)) return { state: 'unreadable', folder, head, reason: `讀不到 ${head.slice(0, 9)}..origin/main` }
  if (!missing.length) return { state: 'read', folder, head, originMain, via, behind: 0, days: 0 }
  const oldestAt = missing[0].at
  const days = Math.floor(((now.getTime() - Date.parse(oldestAt)) / 86_400_000) * 10) / 10
  return { state: 'read', folder, head, originMain, via, behind: missing.length, days: Number.isFinite(days) ? days : null, oldestAt }
}

/**
 * 從 git 讀主資料夾落後(注入 git 與 env;git(args, cwd?) → { ok, stdout })。主資料夾 = GOVERNANCE_RELEASE_CONSENT_DIR 指向的那一份
 *(發版同意收據目錄往上兩層是它的 git 目錄,同 release-orchestrator.mjs skillRunGitDirectories);沒設 = 這一份就是主資料夾。
 * 比的是這一份的 origin/main(release:status 剛讀過的那一份);主資料夾的 HEAD 這裡沒有這個物件時,改用主資料夾自己的 origin/main(via 記下來)。
 */
/** session 專案那一份(主資料夾)的 git 目錄:GOVERNANCE_RELEASE_CONSENT_DIR 往上兩層(同 release-orchestrator skillRunGitDirectories);沒設 = null(這一份就是主資料夾)。 */
export function mainFolderGitDir(env = process.env) {
  return env.GOVERNANCE_RELEASE_CONSENT_DIR ? resolve(env.GOVERNANCE_RELEASE_CONSENT_DIR, '..', '..') : null
}

/**
 * hook 入口出錯 / 降級的紀錄要讀哪一份 git 目錄(BL-500):寫入端 run-provider-hook.mjs recordAdapterFailure 寫在 hook 跑的那一份
 *(session 專案 = 主資料夾)。release:status 在副本跑時(設了 GOVERNANCE_RELEASE_CONSENT_DIR)讀主資料夾,否則讀這一份 —— 改前副本永遠讀到「沒有紀錄」。
 */
export function adapterFailureGitDir(gitCommonDir, env = process.env) {
  return mainFolderGitDir(env) ?? gitCommonDir
}

export function readMainFolderLag({ env = process.env, git, now = new Date() }) {
  const gitDir = mainFolderGitDir(env)
  const folder = gitDir ? dirname(gitDir) : REPO_ROOT.replace(/\/$/, '')
  const inMain = (args) => git(gitDir ? ['--git-dir', gitDir, ...args] : args)
  const headRead = inMain(['rev-parse', 'HEAD'])
  const head = headRead?.ok ? headRead.stdout.trim() || null : null
  if (!head) return mainFolderLag({ folder, now })
  const here = git(['cat-file', '-e', `${head}^{commit}`])?.ok
  const run = here ? git : inMain
  const originRead = run(['rev-parse', 'origin/main'])
  const log = run(['log', '--reverse', '--format=%H%x09%cI', `${head}..origin/main`])
  const missing = log?.ok ? log.stdout.split('\n').filter(Boolean).map((line) => { const [sha, at] = line.split('\t'); return { sha, at } }) : null
  return mainFolderLag({ folder, head, missing, originMain: originRead?.ok ? originRead.stdout.trim() : null, via: here ? 'this-checkout' : 'main-folder-origin', now })
}

export function formatMainFolderLagLines(lag) {
  if (lag === undefined) return []
  if (!lag || lag.state !== 'read') return [`   ⚠️ 主資料夾落後 origin/main:量不到(${lag?.reason || '沒有讀回'}${lag?.folder ? `;${lag.folder}` : ''})`]
  const where = `HEAD ${lag.head.slice(0, 9)}、origin/main ${lag.originMain ? lag.originMain.slice(0, 9) : '量不到'}${lag.via === 'main-folder-origin' ? '(主資料夾自己的 origin/main,可能沒 fetch)' : ''};${lag.folder}`
  if (!lag.behind) return [`   ⓘ 主資料夾落後 origin/main:0 天(${where})`]
  return [`   ⚠️ 主資料夾落後 origin/main:${lag.behind} 個 commit,最舊一個 ${lag.days ?? '量不到'} 天前(${lag.oldestAt})—— session 的 hook 跑的是主資料夾檢出的舊程式(${where})`]
}

/**
 * 表格反應快慢的整張表(state-compare.mjs --timing 量完寫的執行紀錄)有沒有跟上這一版。只列出、不擋合併,不進 findings。
 * 要保證的性質:這一版改過的表格與共用浮層,量過一張「上一個發布版 → 現在」的整張表。拿來判的是兩份建置的 commit 跟發布版 tag、跟 HEAD
 * 之間那些檔有沒有不同(不是版號字樣,也不是量的日期):起點的那些檔要跟 tag 一樣,修後的要跟 HEAD 一樣。量的工具也要是現在這一版(判法變了,舊紀錄的判定不算數)。
 * 紀錄跟工作樹走(在哪一份工作樹量就寫在那一份的 git 目錄),所以連同同一個 repo 的其他工作樹一起讀。
 */
export function readTimingRecords(gitDirectories, { fs = { existsSync, readdirSync, readFileSync } } = {}) {
  const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
  const roots = new Set(gitDirectories.filter(Boolean).flatMap((dir) => {
    const common = basename(dirname(dir)) === 'worktrees' ? dirname(dirname(dir)) : dir
    return [dir, common, ...list(join(common, 'worktrees')).map((name) => join(common, 'worktrees', name))]
  }))
  return [...roots].map((root) => join(root, 'governance-runtime', 'evidence', TIMING_RECORD_DIR)).flatMap((dir) => list(dir).filter((name) => name.endsWith('.json')).flatMap((name) => {
    try { return [JSON.parse(fs.readFileSync(join(dir, name), 'utf8'))] } catch { return [] }
  }))
}
export function timingTableHealth({ git, version = null, tags = null, records = null }) {
  const previous = tags?.filter((tag) => !version || compareVersions(tag.version, version) < 0).at(-1)
  if (!previous) return { state: 'unreadable', reason: '找不到上一個發布版的 tag' }
  const released = `v${previous.version}`
  const moved = (from, to) => { const diff = git(['diff', '--name-only', '-z', from, to, '--', 'packages/design-system/src']); return diff?.ok ? splitNulPaths(diff.stdout).filter(timingWatched) : null }
  const touched = moved(released, 'HEAD')
  if (!touched) return { state: 'unreadable', released, reason: `讀不到 ${released} 到現在改了哪些檔` }
  if (!touched.length) return { state: 'idle', released }
  if (!records) return { state: 'unreadable', released, reason: '讀不到執行紀錄' }
  const short = (side) => `${side.version ?? '版號不明'}(${side.commit.slice(0, 9)})`, few = (files) => `${files.slice(0, 2).join('、')}${files.length > 2 ? ` 等 ${files.length} 支` : ''}`
  const whole = records.filter((r) => r?.whole === true && r.base?.commit && r.head?.commit && Array.isArray(r.cells)).sort((a, b) => String(b.at).localeCompare(String(a.at)))
  let why = null
  for (const record of whole) {
    const { base, head } = record, from = moved(released, base.commit), since = moved(head.commit, 'HEAD')
    const off = record.version !== TIMING_VERSION ? `舊版工具量的(第 ${record.version ?? '?'} 版,現在是第 ${TIMING_VERSION} 版)` : base.dirty?.length || head.dirty?.length ? '量的建置帶著沒提交的改動' : !from || !since ? '量的那一版 commit 不在這個 repo' : from.length ? '起點不是上一個發布版' : since.length ? `量完之後又改了 ${few(since)}` : null
    if (!off) return { state: 'covered', released, at: record.at, between: `${short(base)} → ${short(head)}`, count: countTiming(record.cells) }
    why ??= `最後一張完整的表(${String(record.at).slice(0, 10)},${short(base)} → ${short(head)}):${off}`
  }
  return { state: 'due', released, touched, files: few(touched), reason: why ?? '還沒有一張完整的表' }
}
export function formatTimingTableLines(table) {
  if (table === undefined) return []
  if (table?.state === 'idle') return [`   ⓘ 表格反應快慢:${table.released} 之後沒改到表格與共用浮層,不用量`]
  if (table?.state === 'covered') return [`   ⓘ 表格反應快慢:這一版量過(${String(table.at).slice(0, 10)},${table.between});${[`沒變慢 ${table.count.ok.length} / ${table.count.cells} 格`, ...timingConcerns(table.count)].join(';')}`]
  if (table?.state !== 'due') return [`   ⚠️ 表格反應快慢:量不到這一版量過沒有(${table?.reason || '沒有讀回'})`]
  return [`   🔔 表格反應快慢:該量 —— ${table.released} 之後改了 ${table.files};${table.reason}(只列出,不擋合併)。跑(約半小時,別同時跑別的重工作):`,
    `      node scripts/tools/state-compare.mjs --timing --base=<${table.released} 建的 storybook-static> --head=<現在這一版建的 storybook-static>`]
}

/** `git for-each-ref --format=%(refname:short)%09%(creatordate:short)%09%(creatordate:iso-strict) refs/tags/v*` 的輸出 → [{ version, date, at }](依版號排序;at = 發布時刻的毫秒數,沒有第三欄就不帶)。 */
export function parseReleaseTagDates(stdout) {
  return String(stdout || '').split('\n').map((line) => line.trim().split('\t')).filter(([tag, date]) => /^v\d/.test(tag || '') && /^\d{4}-\d{2}-\d{2}$/.test(date || ''))
    .map(([tag, date, at]) => ({ version: tag.slice(1), date, ...(Number.isFinite(Date.parse(at || '')) ? { at: Date.parse(at) } : {}) })).sort((a, b) => compareVersions(a.version, b.version))
}

/**
 * 某天(或某一刻)收到的事算哪一版:第一個在那之後發布的版;比最新 tag 還晚 = 這一版(current,還沒發)。
 * 帶時刻(ISO)而且 tag 也有時刻 → 比時刻,發布當天前後收到的分到兩版;只有日期 → 第一個發布日 ≥ 那天的版,發布當天收到的算那一版(近似)。
 * 錨例:0.1.0-beta.168 在 2026-12-30 下午發布、隔天就發 0.1.0-beta.169,只比日期時 12-30 收到的全算進 168,169 印成 0 項。
 */
export function versionOfDate(date, tags, current) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(date || ''))) return null
  const moment = /T\d{2}:\d{2}/.test(String(date)) ? Date.parse(date) : NaN
  if (Number.isFinite(moment) && tags.every((tag) => tag.at !== undefined)) return tags.find((tag) => tag.at >= moment)?.version ?? current ?? null
  const day = String(date).slice(0, 10)
  return tags.find((tag) => tag.date >= day)?.version ?? current ?? null
}

/**
 * 日期落在資料夾名裡 = 那是建資料夾那天,不是收到那天(162 規格核對必修 1:備份資料夾 `work-2026-11-25-backup/` 讓 15 筆下游回報被算成
 * 2026-11-25)。判法:日期前後連著的「路徑字元」那一串裡,日期後面還有 `/`(下面還有一層),或日期在 `/` 之後那一段、而那一段沒有副檔名
 * (看不出是檔案就當資料夾)。檔名裡的日期照算:下游原文存檔 `consumer-feedback/2026-12-02-workspace-158-prep-questions.md` 的日期
 * 就是收到那天的紀錄(BL-202:連檔名一起排除會跳到第二次回報的 12-06,錯一版)。時間戳(`2026-12-01T01:30`)、區間(`2026-11-26~12-06`)照算。
 */
const PATH_CHAR = /[\w.\-/~@+]/
function isFolderDate(text, start, end) {
  let from = start
  let to = end
  while (from > 0 && PATH_CHAR.test(text[from - 1])) from -= 1
  while (to < text.length && PATH_CHAR.test(text[to])) to += 1
  if (text.slice(end, to).includes('/')) return true
  return text.slice(from, start).includes('/') && !/\.[A-Za-z][A-Za-z0-9]{0,5}$/.test(text.slice(from, to).replace(/\.+$/, ''))
}

/**
 * 這筆待辦是哪天收到的(規則 = governance/backlog/README.md「user 追問才查出」那段):source[].date 最早的一天優先;
 * 沒有 source 才依序取 evidence 第一個完整日期(YYYY-MM-DD),資料夾名裡的不算(isFolderDate)。都沒有 = null(分不了版,不猜)。
 */
export function itemReceivedOn(item) {
  const dates = (item?.source || []).map((entry) => String(entry?.date || '').slice(0, 10)).filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort()
  if (dates.length) return dates[0]
  for (const entry of item?.evidence || []) {
    const text = typeof entry === 'string' ? entry : JSON.stringify(entry)
    for (const match of text.matchAll(/20\d{2}-\d{2}-\d{2}/g)) if (!isFolderDate(text, match.index, match.index + match[0].length)) return match[0]
  }
  return null
}

/**
 * 分版用的收到時間:最早那天的 source,ref 寫得出同一天的時刻(ISO、Z)就回時刻(好幾則取最早的),寫不出就回那一天(itemReceivedOn)。
 * 只認跟 date 同一天的:ref 裡常順便提到別則的時間。evidence 的日期沒有時刻可讀,照舊只用日期。
 */
export function itemReceivedAt(item) {
  const day = itemReceivedOn(item)
  if (!day) return null
  const moments = (item.source || []).filter((entry) => String(entry?.date || '').slice(0, 10) === day)
    .map((entry) => String(entry.ref || '').match(new RegExp(`${day}T\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?Z`))?.[0]).filter((moment) => Number.isFinite(Date.parse(moment)))
  return moments.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? day
}

const CLOSED_STATUSES = new Set(['done', 'dropped'])
const lastVersions = (tags, current, count) => [...new Set([...tags.map((tag) => tag.version), ...(current ? [current] : [])])].sort(compareVersions).slice(-count)

/**
 * BL-350:下游產品回報(kind consumer-report)每版新收 / 做完 / 仍未結,與同一個元件(或同一個 rootCause)第二次回來(純函式)。
 * 新收 = 收到那天(itemReceivedOn)對到的版;做完 = doneRef 是版號的那一版(doneRef 是 commit 的記「版號讀不到」);仍未結 = 那一版新收、現在還沒 done / dropped。
 * components = 設計系統元件名(packages/design-system/src/components 的資料夾名);標題裡以整字出現就算那個元件。
 * installBroken(BL-518)= 「下游裝不起來 / 升不上去」這一類單獨計數:不分 kind(DS 自己先查到的、user 交代的 hotfix 都算),evidence 有一條整條等於
 * INSTALL_BROKEN_MARKER 的就算;一筆標記都沒有 = 量不到,不印成 0。
 */
export const INSTALL_BROKEN_MARKER = 'failure-class/downstream-install-upgrade-broken'
export function consumerReportTrend({ items, tags, version, components = [], recent = 3 }) {
  if (!Array.isArray(items)) return { ok: false, reason: '待辦正本讀不到' }
  if (!Array.isArray(tags) || !tags.length) return { ok: false, reason: '讀不到發布 tag 的日期(git for-each-ref refs/tags/v*),分不了版' }
  const reports = items.filter((item) => item?.kind === 'consumer-report')
  if (!reports.length) return { ok: false, reason: '待辦正本裡 0 筆 consumer-report —— 證明不了讀得到' }
  const versions = lastVersions(tags, version, recent)
  const rows = versions.map((v) => {
    const received = reports.filter((item) => versionOfDate(itemReceivedAt(item), tags, version) === v)
    return { version: v, received: received.length, done: reports.filter((item) => item.status === 'done' && item.doneRef === v).length, stillOpen: received.filter((item) => !CLOSED_STATUSES.has(item.status)).map((item) => item.id) }
  })
  const undated = reports.filter((item) => !itemReceivedOn(item)).map((item) => item.id)
  const doneWithoutVersion = reports.filter((item) => item.status === 'done' && !/^\d+\.\d+\.\d+/.test(String(item.doneRef || ''))).map((item) => item.id)
  const groups = new Map()
  const add = (key, item) => { const list = groups.get(key) ?? []; list.push(item); groups.set(key, list) }
  for (const item of reports) {
    const title = String(item.title || '')
    for (const name of components) if (new RegExp(`(^|[^A-Za-z0-9])${name}([^A-Za-z0-9]|$)`).test(title)) add(`元件 ${name}`, item)
    if (item.rootCause) add(`根因 ${item.rootCause}`, item)
  }
  const recentSet = new Set(versions)
  const recurring = [...groups].filter(([, list]) => list.length >= 2 && list.some((item) => recentSet.has(versionOfDate(itemReceivedAt(item), tags, version))))
    .map(([subject, list]) => ({ subject, ids: list.map((item) => item.id), count: list.length })).sort((a, b) => b.count - a.count)
  const broken = items.filter((item) => (item?.evidence || []).includes(INSTALL_BROKEN_MARKER))
  const installBroken = broken.length ? {
    total: broken.length, open: broken.filter((item) => !CLOSED_STATUSES.has(item.status)).map((item) => item.id),
    rows: versions.map((v) => ({ version: v, ids: broken.filter((item) => versionOfDate(itemReceivedAt(item), tags, version) === v).map((item) => item.id) })),
  } : null
  return { ok: true, total: reports.length, installBroken, open: reports.filter((item) => !CLOSED_STATUSES.has(item.status)).map((item) => item.id), rows, recurring, undated, doneWithoutVersion }
}

export function formatConsumerReportLines(trend) {
  if (trend === undefined) return []
  if (!trend?.ok) return [`   ⚠️ 下游回報趨勢(consumer-report):量不到(${trend?.reason || '沒有讀回'})`]
  const lines = [`   ⓘ 下游回報趨勢(consumer-report 共 ${trend.total} 筆,現在未結 ${trend.open.length}${trend.open.length ? `:${trend.open.join('、')}` : ''};只印不擋):` +
    trend.rows.map((row) => `${row.version} 新收 ${row.received} / 做完 ${row.done} / 仍未結 ${row.stillOpen.length}`).join(' → ')]
  if (trend.recurring.length) lines.push(`      同一個元件或根因第二次回來(最近 ${trend.rows.length} 版有新收的):${trend.recurring.slice(0, 6).map((group) => `${group.subject} ${group.count} 次(${group.ids.join('、')})`).join(';')}${trend.recurring.length > 6 ? ' …' : ''}`)
  if (trend.doneWithoutVersion.length) lines.push(`      做完但 doneRef 不是版號(分不了版):${trend.doneWithoutVersion.join('、')}`)
  if (trend.undated.length) lines.push(`      收到那天分不了版(沒有 source 日期,evidence 也沒有完整日期;資料夾名裡的不算),不在上面任何一版的新收裡:${trend.undated.join('、')}`)
  const broken = trend.installBroken
  lines.push(broken ? `      下游裝不起來 / 升不上去(共 ${broken.total} 筆、未結 ${broken.open.length}${broken.open.length ? `:${broken.open.join('、')}` : ''};不分誰先發現):${broken.rows.map((row) => `${row.version} ${row.ids.length} 件${row.ids.length ? `(${row.ids.join('、')})` : ''}`).join(' → ')}`
    : `      下游裝不起來 / 升不上去:量不到(沒有任何一項的 evidence 有整條「${INSTALL_BROKEN_MARKER}」)`)
  return lines
}

/** BL-341 G-13:「user 追問才查出」的待辦在 evidence 加一條整條等於這個鍵(governance/backlog/README.md 規則)。 */
export const USER_FOLLOWUP_MARKER = 'found-by/user-followup'

/** 每版幾項是 user 追問才查出(純函式;版 = 收到那天對到的版,同 consumerReportTrend)。 */
export function userFollowupCount({ items, tags, version, recent = 3 }) {
  if (!Array.isArray(items)) return { ok: false, reason: '待辦正本讀不到' }
  if (!Array.isArray(tags) || !tags.length) return { ok: false, reason: '讀不到發布 tag 的日期(git for-each-ref refs/tags/v*),分不了版' }
  const marked = items.filter((item) => (item?.evidence || []).includes(USER_FOLLOWUP_MARKER))
  const versions = lastVersions(tags, version, recent)
  return {
    ok: true, total: marked.length,
    rows: versions.map((v) => ({ version: v, ids: marked.filter((item) => versionOfDate(itemReceivedAt(item), tags, version) === v).map((item) => item.id) })),
    undated: marked.filter((item) => !itemReceivedOn(item)).map((item) => item.id),
  }
}

export function formatUserFollowupLines(count) {
  if (count === undefined) return []
  if (!count?.ok) return [`   ⚠️ user 追問才查出:量不到(${count?.reason || '沒有讀回'})`]
  return [`   ⓘ user 追問才查出(待辦 evidence 有一條整條等於 ${USER_FOLLOWUP_MARKER};共 ${count.total} 項;只印不擋):` +
    count.rows.map((row) => `${row.version} ${row.ids.length} 項${row.ids.length ? `(${row.ids.join('、')})` : ''}`).join(' → ') +
    (count.undated.length ? `;分不了版 ${count.undated.join('、')}` : '')]
}

// ── 檢查的總量(BL-440;目標缺口表 sustainable 塊的組成 sus-checks「看的是檢查、規則、例外名單的總量會不會只增不減」)──────────
// 數法照 goal-coverage.json sus-checks 的兩條 measure:scripts 下的 .mjs 支數(含子資料夾;`git ls-tree -r --name-only <rev> scripts`
// 數 .mjs 結尾)、ci.yml 頂層 job 數(js-yaml 解析後 jobs 的 key 數)。兩邊同一種數法、都讀 git 物件:現在 = HEAD,上一個發布點 =
// 規則的總量(rule-sections)= 規則檔的段數,跟規則出處的反方向同一種數法(lib/implements-trace.mjs discoverRuleFiles + ruleUnits),一樣兩邊讀 git 物件。
// 版號最大的 v* tag(release:auto 從 protected main 發布時打的那一個)—— 不讀工作樹(還沒 commit 的改動不算進這一版)。
// 變多就是一項發現,鍵 defense-health/check-total/<對象>/<現在的數>:帶讀數,數字一變舊的點名就對不上、再停一次(同凍結名單 list-growth)。
// 讀不到(沒有 tag、ls-tree 失敗或數到 0、ci.yml 解析不出 jobs)= 量不到,同樣要點名,不當成沒變多(M37 第八種形狀)。
/** 比上一個發布點多幾個就列一項發現(knowledge-prune 的預算慣例:hook 數比上次 prune 收尾時多就響,session_start Check 7)。 */
// @value-source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md:26 「多 1 個就列」
export const CHECK_TOTAL_GROWTH_MIN = 1
/** 量哪幾樣(id 進鍵;plain 印在防線健康)。 */
export const CHECK_TOTAL_SUBJECTS = [
  { id: 'scripts-mjs', plain: 'scripts 下的 .mjs 支數(含子資料夾)' },
  { id: 'ci-jobs', plain: 'ci.yml 頂層 job 數' },
  { id: 'rule-sections', plain: '規則檔的段數', todo: '交 /knowledge-prune 判新加的能不能併進既有的、或有沒有舊的該退場' },
]
/** `git ls-tree -r --name-only -z <rev> -- scripts` 的輸出 → .mjs 支數;0 支 = 證明不了讀得到,回 null(臨時查詢回 0 筆先證明拿得到資料,M32)。 */
export function countScriptsMjs(stdout) {
  const count = splitNulPaths(stdout).filter((path) => path.endsWith('.mjs')).length
  return count > 0 ? count : null
}
/**
 * 某個 rev 的規則檔段數:檔名讀 ls-tree、全文一次讀回(`git grep -z -n ''` = 每一行),段的算法 = ruleUnits(規則出處反方向那一份)。
 * 讀不到、0 段、或讀回的檔不到樹上規則檔的全部 = null(量不到,不當成變少)。
 */
export function countRuleSections(git, rev) {
  const DS = 'packages/design-system'
  const tree = git(['ls-tree', '-r', '--name-only', '-z', rev, '--', 'AGENTS.md', `${DS}/ds-canonical/rules`, `${DS}/ds-canonical/references`, `${DS}/ds-canonical/skills`, `${DS}/src`])
  if (!tree?.ok) return null
  const names = splitNulPaths(tree.stdout)
  const inTree = new Set(names)
  const files = discoverRuleFiles('', (dir) => names.filter((name) => name.startsWith(`${dir}/`)).map((name) => name.slice(dir.length + 1))).filter((entry) => inTree.has(entry.file))
  if (!files.length) return null
  const shown = git(['grep', '-z', '-n', '--no-color', '--full-name', '-e', '', rev, '--', ...new Set(files.map((entry) => `:(literal)${entry.file}`))])
  if (!shown?.ok) return null
  const texts = new Map()
  for (const line of String(shown.stdout ?? '').split('\n')) {
    const [name, , ...rest] = line.split('\0')
    if (!rest.length) continue
    const file = name.slice(rev.length + 1)
    if (!texts.has(file)) texts.set(file, [])
    texts.get(file).push(rest.join('\0'))
  }
  if (files.some((entry) => !texts.has(entry.file))) return null
  return ruleUnits(files, (file) => texts.get(file).join('\n'), new Set()).units.length || null
}
/** 解析後的 workflow → 頂層 job 數;沒有 jobs 物件或 0 個 = null(量不到)。 */
export function countCiJobs(doc) {
  const jobs = doc && typeof doc === 'object' ? doc.jobs : null
  const count = jobs && typeof jobs === 'object' && !Array.isArray(jobs) ? Object.keys(jobs).length : 0
  return count > 0 ? count : null
}

/**
 * 檢查的總量跟上一個發布點比(純函式)。baseRef = 上一個發布點的 tag(讀不到 = null);base / head = { <對象 id>: 數 | null }。
 * 回 { ok, baseRef, min, items: [{ id, plain, base, now, grew }] };grew = null 表示那一樣量不到。
 */
export function checkTotalGrowth({ baseRef, base, head, min = CHECK_TOTAL_GROWTH_MIN }) {
  if (!baseRef) return { ok: false, reason: '讀不到上一個發布點(沒有 v* tag)—— 不當成沒變多' }
  return {
    ok: true, baseRef, min,
    items: CHECK_TOTAL_SUBJECTS.map(({ id, plain, todo }) => {
      const before = Number.isInteger(base?.[id]) ? base[id] : null
      const now = Number.isInteger(head?.[id]) ? head[id] : null
      return { id, plain, ...(todo ? { todo } : {}), base: before, now, grew: before === null || now === null ? null : now - before >= min }
    }),
  }
}

/** 檢查的總量 → 防線健康的發現(純函式;defenseFindings 接)。 */
export function checkTotalFindings(total) {
  const U = (subject) => `${FINDING_KEY_PREFIX}unmeasured/${subject}`
  if (!total?.ok) return [{ kind: 'unmeasured', key: U('check-total'), detail: `檢查的總量:${total?.reason || '沒有讀回'}` }]
  const out = []
  for (const item of total.items) {
    if (item.grew === null) out.push({ kind: 'unmeasured', key: U(`check-total/${item.id}`), detail: `檢查的總量 ${item.plain}:量不到(${total.baseRef} ${item.base ?? '讀不到'}、現在 ${item.now ?? '讀不到'})` })
    else if (item.grew) out.push({ kind: 'check-total', key: `${FINDING_KEY_PREFIX}check-total/${item.id}/${item.now}`, detail: `檢查的總量 ${item.plain}:${total.baseRef} ${item.base} → 現在 ${item.now}(多 ${item.now - item.base})—— ${item.todo ?? '交 /knowledge-prune 判新加的有沒有既有的可併或該退場(D1「檢查版」)'}` })
  }
  return out
}

/** 防線健康那一行(沒讀 = 不印)。 */
export function formatCheckTotalLines(total) {
  if (total === undefined) return []
  if (!total?.ok) return [`   ⚠️ 檢查的總量:量不到(${total?.reason || '沒有讀回'})`]
  const grew = total.items.some((item) => item.grew)
  const blind = total.items.some((item) => item.grew === null)
  const text = total.items.map((item) => `${item.plain} ${item.base ?? '量不到'} → ${item.now ?? '量不到'}${item.grew === null ? '' : `(${item.now - item.base >= 0 ? '+' : ''}${item.now - item.base})`}`).join('、')
  return [`   ${grew ? '🔴' : blind ? '⚠️' : 'ⓘ'} 檢查的總量(比上一個發布點 ${total.baseRef};多 ${total.min} 個就列,交 /knowledge-prune 判可併或退場;變多或量不到而沒有未結待辦點名 → 合併前停):${text}`]
}

/**
 * 讀檢查的總量(注入 git;tags = parseReleaseTagDates 的結果,依版號排序,最後一個 = 上一個發布點)。
 * loadYaml 延遲載入 js-yaml(沒 npm ci 時只讓這一項量不到,不讓整支載入失敗 —— 同 readWorkflowYaml)。
 */
export function readCheckTotal({ git, tags, ciWorkflowFile = 'ci.yml', loadYaml = (text) => createRequire(join(REPO_ROOT, 'package.json'))('js-yaml').load(text) }) {
  const latest = Array.isArray(tags) && tags.length ? tags[tags.length - 1].version : null
  const baseRef = latest ? `v${latest}` : null
  const measure = (rev) => {
    const tree = git(['ls-tree', '-r', '--name-only', '-z', rev, '--', 'scripts'])
    const shown = git(['show', `${rev}:.github/workflows/${ciWorkflowFile}`])
    let jobs = null
    if (shown?.ok) { try { jobs = countCiJobs(loadYaml(String(shown.stdout ?? ''))) } catch { jobs = null } }
    return { 'scripts-mjs': tree?.ok ? countScriptsMjs(tree.stdout) : null, 'ci-jobs': jobs, 'rule-sections': countRuleSections(git, rev) }
  }
  return checkTotalGrowth({ baseRef, base: baseRef ? measure(baseRef) : null, head: measure('HEAD') })
}

// ── 治理開銷的定期讀數(BL-526)與推送後的 CI 讀到終局(BL-538)────────────────────────────────────────────
// 三個讀數,都是防線健康的一項發現(沒有未結待辦點名 → 合併前停,同 BL-313);讀不到 = 量不到,同樣要點名(M37 第八種形狀)。
//   ① CI 各檢查的成本(ciJobCost):main 最近幾輪跑完的 CI(合併前全套同一組 job)每個 job 的機器分鐘、排隊、離最長路徑多遠,
//      對上零捕獲那一窗(最近 3 個 PR)每個 job 擋下真問題幾次。貴又零捕獲 → 到期,交 /knowledge-prune D6 判(退場 / 合併 / 改每晚跑;
//      判定為必要的只准加速、不准降級 —— 規則住 knowledge-prune SKILL.md D6,本檔只算數)。排序以牆鐘影響為主、機器分鐘為輔:
//      repo 公開、雲端機器分鐘不收費,真正的成本是 user 與代理等 CI 的牆鐘(BL-526 suggestion 7)。
//   ② hook 延遲(hookLatencyReading):本機對話紀錄的 durationMs 依群組算 p50 / p90,對基準;基準與門檻只住 HOOK_LATENCY_BASELINE_FILE。
//   ③ 推送後的 CI 讀到終局(ciRedUnread):這條分支最新一次推送的 CI 已終局、紅,而 HEAD 還是那個 commit、合回點紀錄也沒有讀回它 → 指名紅的 job。
// 每版目標覆蓋核對(work-process.md「合回點」(C)「治理佔了多少」)讀 ① ② 兩行。

/**
 * main 最近幾輪綠的 CI 拿來量成本(一輪的排隊時間受當下機器數影響,取幾輪的中位數)。AI 推導的觀察窗,不是通過與否的判準:
 * 到期與否看零捕獲與「貴」(中位數以上),不看這個數;3 輪 = 一版的發版合併加前兩版,與零捕獲的 3 個 PR 窗同一個量級。
 */
export const CI_COST_MAIN_RUNS = 3
/**
 * 正在做的這個 PR 也讀最近幾輪(BL-526;只讀 main 時,一版做到一半變慢要等合併後才看得到)。AI 推導:跟 main 取一樣多輪。
 * 拿其中最慢的那一輪比,不取中位數:草稿 PR 的一輪會依改動少跑,幾輪少跑的就把完整那一輪蓋掉,最後要合併時跑的還是完整的。
 */
export const CI_COST_PR_RUNS = CI_COST_MAIN_RUNS
/**
 * 這個 PR 的一輪比 main 長到幾倍才列到期。AI 推導,不是 user 定的值:main 上相鄰兩版的一輪差不到一成
 *(ci.yml「verify-browser-datatable」註記 run 51877931432 = 34.8 分,之後的 main 中位數 36.2 分),1.5 倍不會是機器忙閒造成的。
 */
// @value-source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md 「這個 PR 最慢的一輪到 main 的 1.5 倍就列」
export const CI_COST_PR_RATIO = 1.5
const median = (values) => { const sorted = values.filter(Number.isFinite).sort((a, b) => a - b); if (!sorted.length) return null; const mid = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2 }
const minutesBetween = (from, to) => (to - from) / 60000

/**
 * CI 各檢查的成本(純函式;BL-526 suggestion 5–7)。runs = main 最近幾輪跑完的 CI:[{ id, headSha, jobs: GitHub jobs[], doc: 那一版 ci.yml }];
 * catches = 零捕獲那一份讀回(zeroCatchSteps 的結果,帶 rows = 每一步的擋下 / 跑完次數);minOpportunities = 零捕獲的「至少跑完幾次」。
 * 每個 ci.yml job 鍵(matrix 各格合成一個)一列:
 *   machineMinutes = 各格(開始 → 結束)相加,幾輪取中位數;queueMinutes = 各格(建立 → 開始)取最大(這個 job 最晚開始的那一格);
 *   finishMinutes = 最晚結束那一格離那一輪開始幾分;slackMinutes = 離最長路徑多遠(那一輪最晚結束的檢查 job − 這個 job 最晚結束的那一格;0 = 就是它);
 *   criticalRuns = 幾輪裡它是最晚結束的檢查 job(最長單項決定牆鐘下限);caught / opportunities = 零捕獲那一窗它各步加總的擋下次數 / 最多跑完幾次;
 *   minutesPerCatch = 機器分鐘 ÷ 擋下次數(0 次 = null,沒擋過)。彙整與路由 job(ciStepRoles skipJobKeys)不列。
 * 到期(due)= 零捕獲(擋下 0 次、跑完至少 minOpportunities 次)而且貴(機器分鐘在所有 job 的中位數以上)。便宜的、有擋過的、
 * 跑完不夠次數判不了的(量不到)都不列到期。中位數是 AI 推導的切法:不寫死分鐘數,job 變多變少都跟著走。
 * 排序 = 牆鐘影響為主(離最長路徑近的在前 → 排隊久的在前)、機器分鐘為輔。讀不到 → { ok: false, reason }(不當成沒有貴的)。
 */
export function ciJobCost({ runs, catches, minOpportunities = ZERO_CATCH_MIN_OPPORTUNITIES, whose = 'main' }) {
  // 擋下次數量不到(零捕獲那一份 ok: false)時成本照算、每一列的擋下記「量不到」、不列到期 —— 量不到已由 unmeasured/zero-catch 點名,這裡不重複
  const catchesUnmeasured = catches?.ok && Array.isArray(catches.rows) ? null : (catches?.reason || '零捕獲那一份沒有每一步的次數')
  const usable = (runs || []).filter((run) => Array.isArray(run?.jobs) && run.jobs.length && run.doc?.jobs)
  if (!usable.length) return { ok: false, reason: `${whose} 最近跑完的 CI 一輪都讀不到(job 清單或那一版 ci.yml)—— 不當成沒有貴的檢查` }
  const perKey = new Map()
  const summaries = []
  for (const run of usable) {
    const keyOf = ciJobKeys(run.doc)
    const roles = ciStepRoles(run.doc)
    const cells = run.jobs.map((job) => ({ name: job.name, key: keyOf(job.name), created: Date.parse(job.created_at || ''), started: Date.parse(job.started_at || ''), completed: Date.parse(job.completed_at || ''), conclusion: lower(job.conclusion) }))
      .filter((cell) => cell.conclusion !== 'skipped' && Number.isFinite(cell.started) && Number.isFinite(cell.completed) && cell.completed >= cell.started)
    if (!cells.length) continue
    const start = Math.min(...cells.map((cell) => (Number.isFinite(cell.created) ? Math.min(cell.created, cell.started) : cell.started)))
    const end = Math.max(...cells.map((cell) => cell.completed))
    const checks = cells.filter((cell) => cell.key && !roles.skipJobKeys.has(cell.key))
    const checksEnd = checks.length ? Math.max(...checks.map((cell) => cell.completed)) : end
    const lastKey = checks.find((cell) => cell.completed === checksEnd)?.key ?? null
    let running = 0
    let peak = 0
    for (const [, delta] of cells.flatMap((cell) => [[cell.started, 1], [cell.completed, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) { running += delta; peak = Math.max(peak, running) }
    const longest = cells.reduce((best, cell) => (cell.completed - cell.started > best.ms ? { ms: cell.completed - cell.started, name: cell.name } : best), { ms: -1, name: null })
    summaries.push({ id: run.id, headSha: run.headSha ?? null, jobs: cells.length, wallMinutes: minutesBetween(start, end), machineMinutes: cells.reduce((sum, cell) => sum + minutesBetween(cell.started, cell.completed), 0), peakParallel: peak, longest: { name: longest.name, minutes: minutesBetween(0, longest.ms) }, unresolved: cells.filter((cell) => !cell.key).map((cell) => cell.name) })
    const byKey = new Map()
    for (const cell of checks) byKey.set(cell.key, [...(byKey.get(cell.key) || []), cell])
    for (const [key, list] of byKey) {
      const entry = perKey.get(key) ?? { key, samples: [] }
      const lastEnd = Math.max(...list.map((cell) => cell.completed))
      entry.samples.push({
        cells: list.length,
        machine: list.reduce((sum, cell) => sum + minutesBetween(cell.started, cell.completed), 0),
        queue: Math.max(...list.map((cell) => (Number.isFinite(cell.created) ? minutesBetween(cell.created, cell.started) : 0))),
        finish: minutesBetween(start, lastEnd), slack: minutesBetween(lastEnd, checksEnd), critical: key === lastKey,
        longestCell: Math.max(...list.map((cell) => minutesBetween(cell.started, cell.completed))),
      })
      perKey.set(key, entry)
    }
  }
  if (!summaries.length) return { ok: false, reason: `${whose} 最近跑完的 CI 沒有一個 job 有起訖時間 —— 量了 0 個,不當成沒有貴的` }
  const caughtOf = new Map()
  for (const row of catchesUnmeasured ? [] : catches.rows) {
    const at = String(row.key).indexOf(STEP_SEPARATOR)
    const key = at < 0 ? String(row.key) : String(row.key).slice(0, at)
    const tally = caughtOf.get(key) ?? { caught: 0, opportunities: 0 }
    tally.caught += Number(row.caught) || 0
    tally.opportunities = Math.max(tally.opportunities, Number(row.opportunities) || 0)
    caughtOf.set(key, tally)
  }
  const rows = [...perKey.values()].map(({ key, samples }) => {
    const tally = caughtOf.get(key) ?? null
    const machineMinutes = median(samples.map((item) => item.machine))
    return {
      key, runs: samples.length, cells: Math.max(...samples.map((item) => item.cells)), machineMinutes,
      queueMinutes: median(samples.map((item) => item.queue)), finishMinutes: median(samples.map((item) => item.finish)),
      slackMinutes: median(samples.map((item) => item.slack)), longestCellMinutes: median(samples.map((item) => item.longestCell)),
      criticalRuns: samples.filter((item) => item.critical).length,
      caught: tally ? tally.caught : null, opportunities: tally ? tally.opportunities : null,
      minutesPerCatch: tally && tally.caught ? machineMinutes / tally.caught : null,
    }
  })
  const cut = median(rows.map((row) => row.machineMinutes))
  for (const row of rows) {
    row.expensive = row.machineMinutes >= cut
    row.state = row.caught === null ? 'unmeasured' : row.caught > 0 ? 'catches' : row.opportunities >= minOpportunities ? 'zero-catch' : 'unmeasured'
    row.due = row.state === 'zero-catch' && row.expensive
  }
  rows.sort((a, b) => a.slackMinutes - b.slackMinutes || b.queueMinutes - a.queueMinutes || b.machineMinutes - a.machineMinutes || a.key.localeCompare(b.key))
  return {
    ok: true, runs: summaries, medianMachineMinutes: cut, minOpportunities, catchesUnmeasured, rows, due: rows.filter((row) => row.due),
    wallMinutes: median(summaries.map((run) => run.wallMinutes)), machineMinutes: median(summaries.map((run) => run.machineMinutes)), peakParallel: Math.max(...summaries.map((run) => run.peakParallel)),
  }
}

/**
 * 這個 PR 最近幾輪比 main 慢多少(純函式)。main = readCiCost 的結果(幾輪中位數);rounds = 這個 PR 每一輪各自的 ciJobCost,拿最慢的那一輪比。
 * grew = 兩邊都有的 job 機器分鐘多最多的在前,另記幾格、最久那一格;onlyPr = main 那幾輪沒有的 job。牆鐘或機器分鐘任一個到 ratio 倍 → over。
 * 任一邊讀不到 → ok: false(不當成沒變慢);main 那一邊讀不到已由 unmeasured/ci-cost 點名(mainUnread),不再出一項發現。
 */
export function ciCostAgainstMain(main, rounds, ratio = CI_COST_PR_RATIO) {
  if (!main?.ok) return { ok: false, mainUnread: true, reason: `main 那一邊量不到(${main?.reason || '沒有讀回'}),沒有東西可以比` }
  if (!(main.wallMinutes > 0) || !(main.machineMinutes > 0)) return { ok: false, reason: 'main 那一邊的時間是 0,比不出倍數' }
  const unread = rounds.find((round) => !round.ok)
  if (unread || !rounds.length) return { ok: false, reason: unread?.reason || '這個 PR 的 CI 沒有讀回' }
  const ratios = (round) => [round.wallMinutes / main.wallMinutes, round.machineMinutes / main.machineMinutes]
  const pr = rounds.reduce((worst, round) => (Math.max(...ratios(round)) > Math.max(...ratios(worst)) ? round : worst))
  const [wallRatio, machineRatio] = ratios(pr)
  const mainOf = new Map(main.rows.map((row) => [row.key, row]))
  const rows = pr.rows.map((row) => ({ key: row.key, cells: row.cells, machineMinutes: row.machineMinutes, longestCellMinutes: row.longestCellMinutes, main: mainOf.get(row.key) ?? null }))
  return {
    ok: true, ratio, over: Math.max(wallRatio, machineRatio) >= ratio, wallRatio, machineRatio, runId: pr.runs[0].id, rounds: rounds.length,
    wallMinutes: pr.wallMinutes, machineMinutes: pr.machineMinutes, mainWallMinutes: main.wallMinutes, mainMachineMinutes: main.machineMinutes,
    grew: rows.filter((row) => row.main && row.machineMinutes > row.main.machineMinutes).map((row) => ({ ...row, delta: row.machineMinutes - row.main.machineMinutes })).sort((a, b) => b.delta - a.delta || a.key.localeCompare(b.key)),
    onlyPr: rows.filter((row) => !row.main).sort((a, b) => b.machineMinutes - a.machineMinutes),
  }
}

/**
 * 讀這條分支的 PR 最近幾輪跑完的 CI(I/O),跟 main 比。紅的也算 —— 做到一半的版本多半是紅的,只拿綠的就永遠讀不到;
 * 被取消的不算(時間是被切斷的)。不在分支上、在 main 上、這條分支沒有 PR 的 CI → null(沒有東西要比,不出發現)。
 */
export function readPrCiCost({ repository, ciWorkflowFile = 'ci.yml', githubBatch, git, main, readCiDocsAt = null }) {
  const read = git(['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch = read?.ok ? String(read.stdout).trim() : ''
  if (!branch || branch === 'HEAD' || branch === 'main') return null
  const response = githubBatch([`repos/${repository}/actions/workflows/${encodeURIComponent(ciWorkflowFile)}/runs?branch=${encodeURIComponent(branch)}&event=pull_request&status=completed&per_page=20`])[0]
  const listed = response?.ok ? parseJson(response)?.workflow_runs : null
  if (!Array.isArray(listed)) return { ok: false, reason: `讀不到 ${branch} 的 PR CI(HTTP ${response?.code ?? '?'})` }
  if (!listed.every((run) => run.event === 'pull_request' && run.head_branch === branch && lower(run.status) === 'completed')) return { ok: false, reason: `${branch} 的 PR CI 查詢回了別的 run(篩選沒生效)` }
  if (!listed.length) return null
  const picked = listed.filter((run) => ['success', 'failure'].includes(lower(run.conclusion))).slice(0, CI_COST_PR_RUNS)
  if (!picked.length) return { ok: false, reason: `${branch} 最近 ${listed.length} 輪 PR CI 都沒跑完 —— 拿不到完整一輪的時間` }
  const runs = readRunsForCost({ picked, label: ' PR CI ', repository, ciWorkflowFile, githubBatch, git, readCiDocsAt })
  return runs.ok ? ciCostAgainstMain(main, runs.runs.map((run) => ciJobCost({ runs: [run], catches: null, whose: `這個 PR(run ${run.id})` }))) : runs
}

/** 挑好的幾輪 → 逐輪讀 job 與那一版 ci.yml,成 ciJobCost 收的形狀(I/O) */
function readRunsForCost({ picked, label, repository, ciWorkflowFile, githubBatch, git, readCiDocsAt }) {
  const pages = readJobPages(picked.map((run) => `repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`), githubBatch)
  const unread = []
  const jobsOf = picked.map((run, index) => { const problem = jobListProblem(pages[index], run.id); if (problem) unread.push({ runId: run.id, problem }); return problem ? null : parseJson(pages[index]).jobs })
  if (unread.length) return { ok: false, reason: describeUnreadJobLists(unread, label) }
  const shas = [...new Set(picked.map((run) => String(run.head_sha)))]
  let docs
  try { docs = readCiDocsAt ? readCiDocsAt(shas) : readCiDocsAtSha({ shas, git, githubBatch, repository, file: ciWorkflowFile }) } catch { docs = new Map() }
  const noDoc = picked.filter((run) => !docs.get(String(run.head_sha))?.jobs)
  if (noDoc.length) return { ok: false, reason: `${label.trim()} ${noDoc.map((run) => `run ${run.id}`).join('、')} 那一版 ci.yml 讀不到,job 鍵還原不了` }
  return { ok: true, runs: picked.map((run, index) => ({ id: run.id, headSha: run.head_sha, jobs: jobsOf[index], doc: docs.get(String(run.head_sha)) })) }
}

/** 讀 main 最近幾輪跑完的 CI 量成本(I/O;githubBatch / git 注入)。擋下次數 = 同一次讀回的零捕獲那一份(catches)。 */
export function readCiCost({ repository, ciWorkflowFile = 'ci.yml', githubBatch, git, catches, readCiDocsAt = null }) {
  const response = githubBatch([`repos/${repository}/actions/workflows/${encodeURIComponent(ciWorkflowFile)}/runs?branch=main&event=push&status=completed&per_page=20`])[0]
  const body = response?.ok ? parseJson(response) : null
  const listed = Array.isArray(body?.workflow_runs) && body.workflow_runs.length && body.workflow_runs.every((run) => run.event === 'push' && run.head_branch === 'main' && lower(run.status) === 'completed') ? body.workflow_runs : null
  if (!listed) return { ok: false, reason: `讀不到 main 最近跑完的 CI(HTTP ${response?.code ?? '?'}、0 筆或篩選沒生效)` }
  // 只拿綠的那幾輪量:紅的那一輪有 job 提早停或沒跑,時間不代表這個 job 平常要多久
  const picked = listed.filter((run) => lower(run.conclusion) === 'success').slice(0, CI_COST_MAIN_RUNS)
  if (!picked.length) return { ok: false, reason: `main 最近 ${listed.length} 輪跑完的 CI 沒有一輪綠 —— 拿不到完整一輪的時間` }
  const runs = readRunsForCost({ picked, label: ' main CI ', repository, ciWorkflowFile, githubBatch, git, readCiDocsAt })
  return runs.ok ? ciJobCost({ runs: runs.runs, catches }) : runs
}

/**
 * 合回點的 CI 成本(0.1.0-beta.167 S5;work-process.md「合回點」每個合回點記一次實測 —— 寫入者 scripts/tools/agent-token-readback.mjs --record,
 * 讀者 classifyMergePoints 的趨勢與各包規劃):這個合回點讀回的那一輪 CI(--ci-run)每個 job 的機器分鐘。跟 readCiCost 同一支 ciJobCost 算
 *(job 鍵、matrix 各格合成一個、略過 skipped 與彙整 job 都同一套),只是那一輪是這條分支的 PR CI、不是 main;擋下次數不讀(catches null)。
 * I/O(githubBatch / git 注入)。回 { ok: true, cost(ciJobCost 的結果), headSha, attempt(GitHub run_attempt;只重跑紅的那一次 ≥ 2,讀不到 = null),
 * jobs(GitHub jobs[],本機對 CI 秒數用), doc } 或 { ok: false, reason }。
 */
export function readRunJobCost({ repository, runId, githubBatch, git, ciWorkflowFile = 'ci.yml', readCiDocsAt = null }) {
  if (!/^\d+$/.test(String(runId ?? ''))) return { ok: false, reason: `run id「${runId ?? ''}」不是數字` }
  const runResponse = githubBatch([`repos/${repository}/actions/runs/${runId}`])[0]
  const run = runResponse?.ok ? parseJson(runResponse) : null
  if (!run || String(run.id) !== String(runId)) return { ok: false, reason: `讀不到 run ${runId}(HTTP ${runResponse?.code ?? '?'})` }
  if (lower(run.status) !== 'completed') return { ok: false, reason: `run ${runId} 還沒跑完(${run.status ?? '?'})—— 跑完才有每個 job 的起訖時間` }
  const page = readJobPages([`repos/${repository}/actions/runs/${runId}/jobs?filter=latest&per_page=100`], githubBatch)[0]
  const problem = jobListProblem(page, runId)
  if (problem) return { ok: false, reason: describeUnreadJobLists([{ runId, problem }], ' 合回點 CI ') }
  const jobs = parseJson(page).jobs
  const sha = String(run.head_sha ?? '')
  let docs
  try { docs = readCiDocsAt ? readCiDocsAt([sha]) : readCiDocsAtSha({ shas: [sha], git, githubBatch, repository, file: ciWorkflowFile }) } catch { docs = new Map() }
  const doc = docs.get(sha)
  if (!doc?.jobs) return { ok: false, reason: `run ${runId} 那一版(${sha.slice(0, 12) || '?'})的 ${ciWorkflowFile} 讀不到,job 鍵還原不了` }
  const cost = ciJobCost({ runs: [{ id: run.id, headSha: sha, jobs, doc }], catches: null })
  return cost.ok ? { ok: true, cost, headSha: sha, attempt: Number.isInteger(run.run_attempt) ? run.run_attempt : null, jobs, doc } : { ok: false, reason: cost.reason }
}

const roundMinutes = (value) => (Number.isFinite(value) ? Math.round(value * 100) / 100 : null)

/**
 * ciJobCost 的結果 → 合回點紀錄裡的一份讀數(純函式):各 job 鍵的機器分鐘(rows,不含彙整與路由 job)、整輪牆鐘與機器分鐘(含彙整 job;
 * 幾輪 = 各取中位數,同 ciJobCost)。basis = 'merge-point-run'(這個合回點讀回的那一輪)/ 'main-median'(main 最近綠的幾輪中位數)。量不到 → null。
 */
export function ciCostSnapshot(cost, { basis, runIds = [] } = {}) {
  if (!cost?.ok || !Array.isArray(cost.rows)) return null
  const ids = runIds.length ? runIds : (cost.runs || []).map((run) => run.id)
  return {
    basis, runIds: ids.map(String), wallMinutes: roundMinutes(cost.wallMinutes), machineMinutes: roundMinutes(cost.machineMinutes),
    jobs: Object.fromEntries([...cost.rows].sort((a, b) => a.key.localeCompare(b.key)).map((row) => [row.key, roundMinutes(row.machineMinutes)])),
  }
}

/**
 * 合回前後每個 job 的機器分鐘(純函式)。before / after = ciCostSnapshot 的形狀。一邊沒跑的 job(草稿 PR 依改動選 job,合回前後跑的那一組
 * 不一定相同)delta 記 null、另計 onlyBefore / onlyAfter —— 這時整輪合計的差混了「跑了哪些 job」,只看兩邊都跑的 job 那幾列(sameJobs*)。
 * 排序 = |delta| 大到小,null 在後。任一邊 null → null(量不到,不當成沒變)。
 */
export function ciCostDelta(before, after) {
  if (!before?.jobs || !after?.jobs) return null
  const keys = [...new Set([...Object.keys(before.jobs), ...Object.keys(after.jobs)])]
  const jobs = keys.map((key) => {
    const from = Number.isFinite(before.jobs[key]) ? before.jobs[key] : null
    const to = Number.isFinite(after.jobs[key]) ? after.jobs[key] : null
    return { key, before: from, after: to, delta: from === null || to === null ? null : roundMinutes(to - from) }
  }).sort((a, b) => (a.delta === null) - (b.delta === null) || Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0) || a.key.localeCompare(b.key))
  const both = jobs.filter((row) => row.delta !== null)
  const sum = (pick) => roundMinutes(both.reduce((total, row) => total + pick(row), 0))
  return {
    sameJobs: both.length, sameJobsBefore: sum((row) => row.before), sameJobsAfter: sum((row) => row.after), sameJobsDelta: sum((row) => row.delta),
    onlyBefore: jobs.filter((row) => row.after === null).map((row) => row.key), onlyAfter: jobs.filter((row) => row.before === null).map((row) => row.key),
    wallMinutes: Number.isFinite(before.wallMinutes) && Number.isFinite(after.wallMinutes) ? roundMinutes(after.wallMinutes - before.wallMinutes) : null,
    jobs,
  }
}

/**
 * 合回點帳本的 ciCost:能從別筆算回來的不存第二份(純函式;2026-12-22,BL-808)。
 *   before = 上一個合回點那一筆的 after → 只存 { basis, from };delta = before / after 每個 job 的差 → 不存。
 * expandCiCost 讀:補回兩者;from 指的那一筆不在 → before / delta 都 null(量不到,不當成沒變)。
 * compactCiCost 寫:補得回一字不差才省,補不回(main 中位數、帳本對不上)就整份留著。
 */
export function expandCiCost(cost, merges) {
  if (!cost || typeof cost !== 'object') return cost ?? null
  let before = cost.before ?? null
  if (before?.basis === 'previous-merge-point' && !before.jobs) {
    const source = (merges || []).find((merge) => merge?.id === before.from)?.ciCost?.after
    before = source ? { ...source, basis: before.basis, from: before.from } : null
    if (before) delete before.attempt
  }
  return { ...cost, before, delta: cost.delta === undefined ? ciCostDelta(before, cost.after ?? null) : cost.delta }
}

export function compactCiCost(cost, merges) {
  if (!cost || typeof cost !== 'object') return cost
  const { delta, ...rest } = cost
  const short = cost.before?.basis === 'previous-merge-point' ? { ...rest, before: { basis: cost.before.basis, from: cost.before.from } } : rest
  for (const candidate of [short, rest]) if (isDeepStrictEqual(expandCiCost(candidate, merges), expandCiCost(cost, merges))) return candidate
  return cost
}

/**
 * 本機與 CI 同一步的秒數(純函式;0.1.0-beta.167 S5「本機和 CI 的牆鐘比較」)。stepSeconds = 本機檢查收據的 stepSeconds
 *(ci-steps-for-changes --run;SKIP 不列);jobs = 那一輪 CI 的 GitHub jobs[](帶 steps[]);doc = 那一版 ci.yml。配對鍵 = job 鍵 + 步驟名。
 * CI 那一步 matrix 各格相加、記格數:分片的 job 本機一次跑全部(對的是相加);不是分片的 matrix 相加會高估 CI,看 cells。
 * CI 那一步 skipped 或沒有起訖時間不算;本機只跑窄版的那幾筆也不算(不是同一件事)。只比兩邊都有的步;一邊才有的只記數量。ratio = 本機秒數 ÷ CI 秒數(兩邊都有的那幾步合計)。
 */
export function localVsCiSteps({ stepSeconds, jobs, doc, top = 10 }) {
  if (!Array.isArray(stepSeconds)) return null
  const keyOf = ciJobKeys(doc)
  if (!keyOf || !Array.isArray(jobs)) return null
  const pair = (job, step) => `${job}${STEP_SEPARATOR}${step}`
  const ci = new Map()
  for (const job of jobs) {
    const key = keyOf(job.name)
    if (!key) continue
    for (const step of job.steps || []) {
      const started = Date.parse(step.started_at || '')
      const completed = Date.parse(step.completed_at || '')
      if (lower(step.conclusion) === 'skipped' || !Number.isFinite(started) || !Number.isFinite(completed) || completed < started) continue
      const id = pair(key, step.name)
      const tally = ci.get(id) ?? { seconds: 0, cells: 0 }
      tally.seconds += (completed - started) / 1000
      tally.cells += 1
      ci.set(id, tally)
    }
  }
  const local = new Map()
  for (const row of stepSeconds) if (Number.isFinite(row?.seconds) && !isNarrowStep(row)) local.set(pair(row.job, row.step), (local.get(pair(row.job, row.step)) ?? 0) + row.seconds)
  const steps = [...local].filter(([id]) => ci.has(id)).map(([id, seconds]) => {
    const at = id.indexOf(STEP_SEPARATOR)
    return { job: id.slice(0, at), step: id.slice(at + STEP_SEPARATOR.length), local: Math.round(seconds * 10) / 10, ci: Math.round(ci.get(id).seconds * 10) / 10, cells: ci.get(id).cells }
  }).sort((a, b) => b.ci - a.ci || a.job.localeCompare(b.job) || a.step.localeCompare(b.step))
  const localSeconds = Math.round(steps.reduce((sum, row) => sum + row.local, 0) * 10) / 10
  const ciSeconds = Math.round(steps.reduce((sum, row) => sum + row.ci, 0) * 10) / 10
  return {
    matched: steps.length, localSeconds, ciSeconds, ratio: ciSeconds > 0 ? Math.round((localSeconds / ciSeconds) * 100) / 100 : null,
    onlyLocal: [...local.keys()].filter((id) => !ci.has(id)).length, onlyCi: [...ci.keys()].filter((id) => !local.has(id)).length,
    localTotalSeconds: Math.round(stepSeconds.reduce((sum, row) => sum + (Number.isFinite(row?.seconds) ? row.seconds : 0), 0) * 10) / 10,
    steps: steps.slice(0, top),
  }
}

/**
 * 判定紀錄(S4;BL-490 (1)):/knowledge-prune 判完一個候選記一列,防線健康只把**沒判過**、或**判過之後被判的那一段定義變了**的
 * 列成發現(仿 skillLastRun:判完有地方記,判定一直有效到被判的東西變了)。三種候選,鍵與發現的鍵同一個字串:
 *   ci-cost   —— 貴又零捕獲的 CI job(ciJobCost due;鍵 = ci.yml 的 job 鍵;定義 = 那個 job 整段:名字、matrix、每一步);
 *   zero-catch —— 零捕獲退場候選的步驟(zeroCatchSteps candidates;鍵 = job 鍵 › 步驟名;定義 = 那一步整段:run / uses / with / env / if);
 *   overlap   —— 檢查重疊的候選 A 步驟(overlapVerdict candidates 的 a;鍵 = job 顯示名去後綴 › 步驟名,同 defense-health/overlap/<鍵>;定義同上)。
 * 一列 = { kind, key, verdict: keep / merge / retire / move(放錯時機)/ remind(降成提醒), reason, window: { prs, runs }(判定時的窗), commit(判定時 HEAD,40 碼),
 *   fingerprint(判定時那一段定義的雜湊前 16 碼,verdictFingerprint;run 的整行註解與空行不算), at }。
 * @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「零捕獲、檢查重疊、貴又零捕獲判「留」記進 `governance/defense-verdicts/verdicts.json`,被判的那一段沒變就不再列。」
 * 寫入者只有 `node scripts/lib/defense-health.mjs --record-verdict=<ci-cost|zero-catch|overlap> --key=<鍵> --verdict=<keep|merge|retire|move|remind> --reason=<理由> --prs=<n> --runs=<n>`
 *(commit 與 fingerprint 由程式算,不手填;定義在現在的 ci.yml 找不到 → 不寫)。寫入時同一個鍵的舊列拿掉(舊判定在 git 歷史);
 * 兩條分支各記一列合在一起時最後一列算。只有 keep 會讓候選不再列:
 * 其他四種判了要做,那一段還在且沒變 = 還沒做,照列。紀錄讀不到或形狀錯、現在的 ci.yml 讀不到 → 一列都不拿掉(讀不到 ≠ 都判過)。
 */
export const DEFENSE_VERDICTS_FILE = 'governance/defense-verdicts/verdicts.json'
export const DEFENSE_VERDICT_KINDS = ['ci-cost', 'zero-catch', 'overlap']
export const DEFENSE_VERDICT_VALUES = ['keep', 'merge', 'retire', 'move', 'remind']

const canonicalJson = (value) => (Array.isArray(value) ? `[${value.map(canonicalJson).join(',')}]`
  : value && typeof value === 'object' ? `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
    : JSON.stringify(value ?? null))
const shortHash = (value) => createHash('sha256').update(canonicalJson(value)).digest('hex').slice(0, 16)

/**
 * 掃完一行 shell 之後還開著的那幾層(最後一個 = 現在在哪一層):`"`、`'`、`$'` 是引號,`(` 是括號或 `$(…)`(裡面又是指令,# 照舊是註解)。
 * 行尾註解不看(裡面的撇號不是引號)。
 */
function openShellLayers(line, open) {
  const layers = [...open]
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const layer = layers.at(-1)
    if (char === '\\' && layer !== "'") i += 1
    else if (layer === "'" || layer === "$'") { if (char === "'") layers.pop() }
    else if (char === '"') { if (layer === '"') layers.pop(); else layers.push('"') }
    else if (char === '$' && line[i + 1] === '(') { layers.push('('); i += 1 }
    else if (layer === '"') continue
    else if (char === "'") layers.push(line[i - 1] === '$' ? "$'" : "'")
    else if (char === '(') layers.push('(')
    else if (char === ')') { if (layer === '(') layers.pop() }
    else if (char === '#' && (i === 0 || /[\s;&|()]/.test(line[i - 1]))) break
  }
  return layers
}

/**
 * 一步的定義裡會影響執行的部分(純函式):run 的空行與整行註解不算 —— 只改說明不是「定義變了」,不必重判。
 * 跨行引號裡的行照原文(BL-941:裡面以 # 開頭的一行、空行與縮排都是資料)。
 * run 裡有 here-document(`<<`)→ 照原文:裡面以 # 開頭的一行可能是資料,認不準就當成變了(多判一次,不會少判)。
 */
function stepDefinition(step, isNote = (line) => line.startsWith('#')) {
  if (typeof step?.run !== 'string' || step.run.includes('<<')) return step
  let layers = []
  const kept = []
  for (const raw of step.run.split('\n')) {
    const quoted = layers.length > 0 && layers.at(-1) !== '('
    const line = quoted ? raw : raw.trim()
    if (!quoted && (!line || isNote(line))) continue
    kept.push(line)
    layers = openShellLayers(line, layers)
  }
  return { ...step, run: kept.join('\n') }
}
/** CI 成本判的是時間:`# ci-parallel: <N>`(同時跑幾支,程式讀的標記)也算定義。擋什麼不因它改變,所以步驟的定義不算它。 */
const costStepDefinition = (step) => stepDefinition(step, (line) => line.startsWith('#') && !hasParallelMarker(line))

/** 一個 CI job 在 ci.yml(已 parse)的整段定義 → 雜湊前 16 碼(純函式;鍵順序、run 裡的註解不影響)。job 不在 → null。 */
export function ciJobFingerprint(doc, key) {
  const job = doc?.jobs?.[key]
  if (!job || typeof job !== 'object') return null
  return shortHash(Array.isArray(job.steps) ? { ...job, steps: job.steps.map(costStepDefinition) } : job)
}

/** 步驟鍵(job 鍵或 job 顯示名去後綴 › 步驟名)→ 現在 ci.yml 裡那一步(純函式)。對不到 → null。 */
function stepOfKey(doc, key) {
  const jobs = doc?.jobs && typeof doc.jobs === 'object' ? doc.jobs : null
  if (!jobs) return null
  const keyOf = ciJobKeys(doc)
  for (let at = key.indexOf(STEP_SEPARATOR); at >= 0; at = key.indexOf(STEP_SEPARATOR, at + 1)) {
    const jobPart = key.slice(0, at)
    const stepName = key.slice(at + STEP_SEPARATOR.length)
    const jobKey = Object.hasOwn(jobs, jobPart) ? jobPart : keyOf?.(jobPart)
    const step = jobKey && Array.isArray(jobs[jobKey]?.steps) ? jobs[jobKey].steps.find((item) => item?.name === stepName) : null
    if (step) return { jobKey, step }
    // 重疊的鍵已去掉分片 / 格名後綴(jobFamily),分片寫在 name 樣板裡的 job(例:`X(${{ matrix.shard }})`)要用同一支函式去掉再比;
    // 同一族有兩個以上 job 都有這一步 → 認不出是哪一個,不猜。
    const family = Object.entries(jobs).filter(([jobName, job]) => jobFamily(String(job?.name ?? jobName).replace(/\$\{\{[\s\S]*?\}\}/g, '1/1')) === jobPart)
      .map(([jobName, job]) => ({ jobKey: jobName, step: Array.isArray(job?.steps) ? job.steps.find((item) => item?.name === stepName) : null })).filter((hit) => hit.step)
    if (family.length === 1) return family[0]
  }
  return null
}

/** 判定那一段定義的雜湊(純函式):ci-cost = 整個 job;zero-catch / overlap = 那一步(連同它屬於哪個 job 鍵)。對不到 → null。 */
export function verdictFingerprint(kind, doc, key) {
  if (kind === 'ci-cost') return ciJobFingerprint(doc, key)
  const found = stepOfKey(doc, String(key ?? ''))
  return found ? shortHash({ job: found.jobKey, step: stepDefinition(found.step) }) : null
}

/** 判定紀錄的形狀問題(純函式;寫入前與讀者共用)。空陣列 = 對。 */
export function verdictRecordProblems(record) {
  if (!record || typeof record !== 'object' || record.schemaVersion !== 1 || !Array.isArray(record.verdicts)) return ['不是 { schemaVersion: 1, verdicts: [] }']
  const errors = []
  record.verdicts.forEach((row, index) => {
    const where = `verdicts[${index}]`
    if (!DEFENSE_VERDICT_KINDS.includes(row?.kind)) errors.push(`${where}.kind 要是 ${DEFENSE_VERDICT_KINDS.join(' / ')}`)
    if (typeof row?.key !== 'string' || !row.key) errors.push(`${where}.key 要是非空字串(與發現的鍵同一個字串)`)
    if (!DEFENSE_VERDICT_VALUES.includes(row?.verdict)) errors.push(`${where}.verdict 要是 ${DEFENSE_VERDICT_VALUES.join(' / ')}`)
    if (typeof row?.reason !== 'string' || !row.reason.trim()) errors.push(`${where}.reason 要寫理由`)
    if (!(Number.isInteger(row?.window?.prs) && row.window.prs >= 0 && Number.isInteger(row?.window?.runs) && row.window.runs >= 0)) errors.push(`${where}.window 要是 { prs, runs }(判定時的窗)`)
    if (!/^[0-9a-f]{40}$/.test(String(row?.commit ?? ''))) errors.push(`${where}.commit 要是 40 碼(判定時 HEAD)`)
    if (!/^[0-9a-f]{16}$/.test(String(row?.fingerprint ?? ''))) errors.push(`${where}.fingerprint 要是 16 碼(verdictFingerprint)`)
    if (Number.isNaN(Date.parse(row?.at))) errors.push(`${where}.at 不是時間`)
  })
  return errors
}

/**
 * 一批候選鍵 × 判定紀錄(純函式):due = 還要列的(沒判過 / 判過但定義變了 / 判 merge、retire 還沒做);judged = 判 keep 且定義沒變的
 *(帶那一列);stale = 判過但還要列的那幾個為什麼。紀錄或 ci.yml 讀不到 → ok: false、全部照列。
 */
export function judgeByVerdicts(keys, { kind, record, recordError = null, doc }) {
  const all = [...keys]
  const problems = recordError ? [recordError] : verdictRecordProblems(record)
  if (problems.length) return { ok: false, reason: `${DEFENSE_VERDICTS_FILE} 讀不到或形狀錯:${problems.slice(0, 3).join(';')}`, due: all, judged: [], stale: {} }
  if (!doc?.jobs) return { ok: false, reason: '現在的 ci.yml 讀不到,判不了被判的定義有沒有變', due: all, judged: [], stale: {} }
  const latest = new Map()
  for (const row of record.verdicts) if (row.kind === kind) latest.set(row.key, row)
  const due = []
  const judged = []
  const stale = {}
  for (const key of all) {
    const verdict = latest.get(key)
    if (!verdict) { due.push(key); continue }
    const now = verdictFingerprint(kind, doc, key)
    if (verdict.verdict === 'keep' && now === verdict.fingerprint) { judged.push({ key, verdict }); continue }
    due.push(key)
    stale[key] = verdict.verdict !== 'keep' ? `判了 ${verdict.verdict},還在${now === verdict.fingerprint ? '、定義沒變(還沒做)' : ''}` : '定義在判定之後變了'
  }
  return { ok: true, due, judged, stale }
}

/**
 * 三種候選套判定紀錄(純函式;readDefenseHealth 在算發現之前呼叫)。回 { zeroCatch, overlap, ciCost, verdicts }:
 * 判過 keep 且定義沒變的從 candidates / due 拿掉、記進 verdicts.judged[kind];其餘原樣(ciCost.due 的列帶 staleVerdict 說明)。
 * 量不到的那一份(ok: false / 不是 measured)不動。
 */
export function applyDefenseVerdicts({ zeroCatch, overlap, ciCost }, { record, recordError = null, doc }) {
  const verdicts = { ok: true, reason: null, judged: {}, stale: {} }
  const take = (kind, keys) => {
    const result = judgeByVerdicts(keys, { kind, record, recordError, doc })
    if (!result.ok) { verdicts.ok = false; verdicts.reason = result.reason }
    if (result.judged.length) verdicts.judged[kind] = result.judged
    if (Object.keys(result.stale).length) verdicts.stale[kind] = result.stale
    return result
  }
  const out = { zeroCatch, overlap, ciCost, verdicts }
  if (zeroCatch?.ok && Array.isArray(zeroCatch.candidates)) out.zeroCatch = { ...zeroCatch, candidates: take('zero-catch', zeroCatch.candidates).due }
  if (overlap?.state === 'measured' && Array.isArray(overlap.candidates)) {
    const keep = new Set(take('overlap', [...new Set(overlap.candidates.map((pair) => pair.a))]).due)
    out.overlap = { ...overlap, candidates: overlap.candidates.filter((pair) => keep.has(pair.a)) }
  }
  if (ciCost?.ok && Array.isArray(ciCost.due)) {
    const result = take('ci-cost', ciCost.due.map((row) => row.key))
    const keep = new Set(result.due)
    out.ciCost = { ...ciCost, due: ciCost.due.filter((row) => keep.has(row.key)).map((row) => (result.stale[row.key] ? { ...row, staleVerdict: result.stale[row.key] } : row)) }
  }
  return out
}

/** 判定紀錄那一行(release:status 防線健康;純函式)。 */
export function formatVerdictLines(verdicts) {
  if (!verdicts) return []
  if (!verdicts.ok) return [`   ⚠️ 判定紀錄(BL-490 (1)):量不到(${verdicts.reason})—— 零捕獲 / 檢查重疊 / CI 貴又零捕獲的候選照全部列`]
  const label = { 'ci-cost': 'CI 貴又零捕獲', 'zero-catch': '零捕獲', overlap: '檢查重疊' }
  const judged = Object.entries(verdicts.judged).map(([kind, rows]) => `${label[kind]} ${rows.length} 個(${rows.slice(0, 3).map((row) => row.key).join('、')}${rows.length > 3 ? ' …' : ''})`)
  const stale = Object.entries(verdicts.stale).map(([kind, rows]) => `${label[kind]} ${Object.keys(rows).length} 個(${Object.entries(rows).slice(0, 3).map(([key, why]) => `${key}:${why}`).join('、')})`)
  return [`   ⓘ 判定紀錄(BL-490 (1),${DEFENSE_VERDICTS_FILE}):判過留下、定義沒變而不再列 —— ${judged.length ? judged.join(';') : '0 個'}${stale.length ? `;判過但照列 —— ${stale.join(';')}` : ''};判完記一列:node scripts/lib/defense-health.mjs --record-verdict=<ci-cost|zero-catch|overlap> --key=<鍵> --verdict=<keep|merge|retire|move|remind> --reason=<理由> --prs=<n> --runs=<n>(DS repo 專用)`]
}

/** 記一列判定(CLI --record-verdict 用;I/O)。回寫入的那一列。 */
export function recordDefenseVerdict({ repoRoot, kind, key, verdict, reason, prs, runs, git, readDoc, now = new Date() }) {
  if (!DEFENSE_VERDICT_KINDS.includes(kind)) throw new Error(`--record-verdict 要是 ${DEFENSE_VERDICT_KINDS.join(' / ')}`)
  const head = git(['rev-parse', 'HEAD'])
  const commit = head?.ok ? head.stdout.trim() : ''
  const fingerprint = verdictFingerprint(kind, readDoc(), key)
  if (!fingerprint) throw new Error(`現在的 ci.yml 找不到「${key}」(${kind === 'ci-cost' ? 'job 鍵' : 'job › 步驟'})—— 判定要記在現在還在的那一段上`)
  const file = join(repoRoot, DEFENSE_VERDICTS_FILE)
  const record = JSON.parse(readFileSync(file, 'utf8'))
  const row = { kind, key, verdict, reason: String(reason ?? '').trim(), window: { prs: Number(prs), runs: Number(runs) }, commit, fingerprint, at: now.toISOString() }
  const next = { ...record, verdicts: [...(record.verdicts || []).filter((item) => item?.kind !== kind || item?.key !== key), row] }
  const errors = verdictRecordProblems(next)
  if (errors.length) throw new Error(`判定紀錄不寫:${errors.join(';')}`)
  writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
  return row
}

/**
 * 三個讀數 → 防線健康的發現(純函式;defenseFindings 收,沒有未結待辦點名 → 合併前停)。欄位沒有(沒讀)= 不出發現;讀了量不到 = unmeasured。
 *   ci-cost-pr:這個 PR 的一輪比 main 長到 CI_COST_PR_RATIO 倍以上(ciCostAgainstMain;鍵不帶數字);
 *   ci-cost:貴又零捕獲(ciJobCost due;一個鍵、明細列 job,同 zero-catch —— 判「留」之後怎麼記是 BL-490 的結構缺口,不另開鍵);hook-latency/<群組>:比基準慢 regressionRatio 倍以上;hook-latency 樣本不足的群組 = unmeasured/hook-latency/<群組>;
 *   ci-red-unread/<run id>:這條分支最新一次推送的 CI 紅了沒人讀(ciRedUnread)。鍵不帶讀數(BL-348:帶數字的鍵每次讀數一變就要重登記)。
 */
export function governanceCostFindings(health) {
  const out = []
  const U = (suffix) => `${FINDING_KEY_PREFIX}unmeasured/${suffix}`
  const cost = health?.ciCost
  if (cost !== undefined) {
    if (!cost?.ok) out.push({ kind: 'unmeasured', key: U('ci-cost'), detail: `CI 各檢查的成本:${cost?.reason || '沒有讀回'}` })
    else if (cost.due.length) out.push({ kind: 'ci-cost', key: `${FINDING_KEY_PREFIX}ci-cost`, detail: `CI 貴又零捕獲 ${cost.due.length} 個 job(交 /knowledge-prune D6 判;依牆鐘影響):${cost.due.map((row) => `${row.key} 機器 ${row.machineMinutes.toFixed(1)} 分 / 離最長路徑 ${row.slackMinutes.toFixed(1)} 分`).join('、')}` })
  }
  const pr = health?.ciCostPr
  if (pr) {
    if (!pr.ok) { if (!pr.mainUnread) out.push({ kind: 'unmeasured', key: U('ci-cost-pr'), detail: `這個 PR 的 CI 比 main 慢多少:${pr.reason}` }) }
    else if (pr.over) out.push({ kind: 'ci-cost-pr', key: `${FINDING_KEY_PREFIX}ci-cost-pr`, detail: prCostText(pr) })
  }
  const hooks = health?.hookLatency
  if (hooks !== undefined) {
    if (!hooks?.ok) out.push({ kind: 'unmeasured', key: U('hook-latency'), detail: `hook 延遲:儀器量不到(${hooks?.reason || '沒有讀回'})` })
    else {
      for (const row of hooks.regressed) out.push({ kind: 'hook-latency', key: `${FINDING_KEY_PREFIX}hook-latency/${row.group}`, detail: `${row.group} p50 ${Math.round(row.p50)} / p90 ${Math.round(row.p90)} ms,基準 ${row.base.p50Ms} / ${row.base.p90Ms} 的 ${hooks.ratio} 倍以上(${row.n} 次)` })
      for (const row of hooks.unmeasured) out.push({ kind: 'unmeasured', key: U(`hook-latency/${row.group}`), detail: `hook 延遲 ${row.group}:窗內 ${row.n} 次,不到 ${hooks.minSamples} 次 —— 儀器量不到,不當成沒變慢` })
    }
  }
  const red = health?.ciRedUnread
  if (red !== undefined) {
    if (red?.state === 'unreadable') out.push({ kind: 'unmeasured', key: U('ci-red-unread'), detail: `推送後的 CI 讀到終局:${red.reason}` })
    else if (red?.state === 'red-unread') out.push({ kind: 'ci-red-unread', key: red.key, detail: `${red.branch ?? ''} run ${red.run.id}(${String(red.run.headSha).slice(0, 8)})${red.run.conclusion},紅的 job:${Array.isArray(red.failedJobs) ? red.failedJobs.join('、') || '(清單裡沒有紅的 job)' : `讀不到(${red.jobsProblem ?? '?'})`}` })
  }
  return out
}

/** 「治理的時間」一句(純函式;檢查的帳 (C) 讀):等 CI 的牆鐘與機器分鐘、等 Stop hook 的 p50 / p90。讀不到的照實寫量不到。 */
export function governanceTimeText(health) {
  const cost = health?.ciCost
  const hooks = health?.hookLatency
  const m = (value) => (Number.isFinite(value) ? value.toFixed(1) : '量不到')
  const ci = cost === undefined ? 'CI 沒讀' : cost?.ok ? `一輪 CI 牆鐘 ${m(cost.wallMinutes)} 分、機器 ${m(cost.machineMinutes)} 分(main 最近 ${cost.runs.length} 輪中位數),貴又零捕獲 ${cost.catchesUnmeasured ? '量不到' : `${cost.due.length} 個 job`}` : `CI 量不到(${cost?.reason || '沒有讀回'})`
  const stop = hooks?.ok ? hooks.rows.find((row) => row.group === 'Stop') : null
  const hook = hooks === undefined ? 'hook 延遲沒讀' : !hooks?.ok ? 'hook 延遲儀器量不到' : stop && stop.state !== 'unmeasured' ? `每次 Stop 等 hook p50 ${Math.round(stop.p50).toLocaleString('en-US')} / p90 ${Math.round(stop.p90).toLocaleString('en-US')} ms(${stop.n} 次${hooks.incompleteStops ? `,另 ${hooks.incompleteStops} 次量不到` : ''})` : 'Stop 等待樣本不足、量不到'
  return `${ci};${hook}`
}

/** 這個 PR 的一輪比 main 長多少、長在哪幾格(純函式;發現的明細與防線健康那一行共用) */
function prCostText(pr) {
  const m = (value) => value.toFixed(1)
  const shape = (row) => `${row.cells} 格、最久一格 ${m(row.longestCellMinutes)} 分`
  return `這個 PR 最近 ${pr.rounds} 輪最慢的一輪(run ${pr.runId})牆鐘 ${m(pr.wallMinutes)} 分,main ${m(pr.mainWallMinutes)} 分 = ${pr.wallRatio.toFixed(2)} 倍;機器 ${m(pr.machineMinutes)} 分,main ${m(pr.mainMachineMinutes)} 分 = ${pr.machineRatio.toFixed(2)} 倍(${pr.ratio} 倍列到期)。變長最多:` +
    (pr.grew.slice(0, 5).map((row) => `${row.key} 多 ${m(row.delta)} 分(main ${shape(row.main)} → 這個 PR ${shape(row)})`).join('、') || '沒有') +
    (pr.onlyPr.length ? `;main 沒有的:${pr.onlyPr.slice(0, 5).map((row) => `${row.key} ${m(row.machineMinutes)} 分`).join('、')}` : '')
}
export function formatPrCiCostLines(pr) {
  if (!pr) return []
  return pr.ok ? [`   ${pr.over ? '🔴' : 'ⓘ'} ${prCostText(pr)}`] : [`   ⚠️ 這個 PR 的 CI 比 main 慢多少(BL-526):量不到(${pr.reason})`]
}

/** CI 成本那幾行(純函式)。 */
export function formatCiCostLines(cost) {
  if (cost === undefined) return []
  if (!cost?.ok) return [`   ⚠️ CI 各檢查的成本(BL-526):量不到(${cost?.reason || '沒有讀回'})`]
  const m = (value) => (Number.isFinite(value) ? value.toFixed(1) : '量不到')
  const runs = cost.runs.map((run) => `run ${run.id}`).join('、')
  const lines = [`   ${cost.due.length ? '🔴' : 'ⓘ'} CI 各檢查的成本(BL-526;main 最近 ${cost.runs.length} 輪跑完的 CI:${runs};每版目標覆蓋核對 (C)「治理佔了多少」讀這一行):` +
    `牆鐘 ${m(cost.wallMinutes)} 分、機器分鐘合計 ${m(cost.machineMinutes)} 分(並行跑,最多同時 ${cost.peakParallel} 個 job;中位數);擋下次數 = 零捕獲那一窗;` +
    (cost.catchesUnmeasured ? `擋下次數量不到(${cost.catchesUnmeasured}),貴又零捕獲判不了` : `貴又零捕獲(機器分鐘在中位數 ${m(cost.medianMachineMinutes)} 分以上、擋下 0 次、跑完至少 ${cost.minOpportunities} 次)${cost.due.length} 個 job`) +
    (cost.due.length ? ' —— 交 /knowledge-prune D6 判:退場、合併,或改每晚跑(只限判定不必擋合併的,漏網代價:最晚隔天才知道);判定必要的只准加速、不准降級(D6)' : '')]
  lines.push('      依牆鐘影響排序(離最長路徑近 → 排隊久 → 機器分鐘多):' + cost.rows.slice(0, 8).map((row) => `${row.key}${row.cells > 1 ? `(${row.cells} 格)` : ''} 機器 ${m(row.machineMinutes)} / 排隊 ${m(row.queueMinutes)} / 離最長路徑 ${m(row.slackMinutes)} 分${row.criticalRuns ? `(${row.criticalRuns} 輪是最長)` : ''} / 擋下 ${row.caught ?? '量不到'}${row.due ? ' 到期' : ''}`).join(';'))
  for (const row of cost.due.slice(0, 8)) lines.push(`      🔴 ${row.key}${row.staleVerdict ? `(判過:${row.staleVerdict})` : ''}:機器 ${m(row.machineMinutes)} 分 / 排隊 ${m(row.queueMinutes)} 分 / 離最長路徑 ${m(row.slackMinutes)} 分;最近 ${ZERO_CATCH_WINDOW_PRS} 個 PR 跑完 ${row.opportunities} 次、擋下 0 次`)
  return lines
}

/** hook 延遲的基準與門檻(只住這一個檔;BL-526「門檻與基準住同一處,不散寫」)。 */
export const HOOK_LATENCY_BASELINE_FILE = 'scripts/data/hook-latency-baseline.json'

/**
 * 對話紀錄(Claude Code 的 .jsonl 全文)→ hook 延遲樣本(純函式)。只解析含標記的那幾行(整份 100MB 級,不逐行 JSON.parse)。
 *   Stop(整個事件等多久)= stop_hook_summary 每一組 `command hook N` 的 durationMs 取最大(各組並行;callback 不算)——
 *     每次 Stop 都記,沒有選擇偏差;但有一組沒記 durationMs(實測:那一組有出聲時常缺)就不知道這次等多久 → 記進 incompleteStops,不當成短;
 *   `Stop command hook N` = 那一組自己;其他事件 = hook_* 附件帶 durationMs 的(group = `<hookName> <command>`;Stop 的附件不收,summary 已記):只有出聲的那幾次有紀錄
 *     (BL-498 量測第 1 節),是有選擇偏差的下限,照實標 biased。入口 fail-open / 找不到模組的不算 hook 延遲。
 * isSidechain 的 Stop 記成 SubagentStop。from / to = 毫秒時間戳(含 from、不含 to)。
 */
export function hookLatencySamplesFromText(text, { from = -Infinity, to = Infinity } = {}) {
  const samples = []
  let incompleteStops = 0
  const source = String(text ?? '')
  for (const marker of ['"stop_hook_summary"', '"durationMs"']) {
    let at = source.indexOf(marker)
    let lastLine = -1
    while (at >= 0) {
      const lineStart = source.lastIndexOf('\n', at) + 1
      let lineEnd = source.indexOf('\n', at)
      if (lineEnd < 0) lineEnd = source.length
      if (lineStart !== lastLine) {
        lastLine = lineStart
        let record = null
        try { record = JSON.parse(source.slice(lineStart, lineEnd)) } catch { record = null }
        const when = Date.parse(record?.timestamp || '')
        if (record && when >= from && when < to) {
          if (marker === '"stop_hook_summary"' && record.subtype === 'stop_hook_summary') {
            const event = record.isSidechain ? 'SubagentStop' : 'Stop'
            const commands = (record.hookInfos || []).filter((info) => /^command hook\b/.test(String(info?.command)))
            for (const info of commands) if (Number.isFinite(info.durationMs)) samples.push({ group: `${event} ${info.command}`, ms: info.durationMs, biased: false })
            if (commands.length && commands.every((info) => Number.isFinite(info.durationMs))) samples.push({ group: event, ms: Math.max(...commands.map((info) => info.durationMs)), biased: false })
            else if (commands.length) incompleteStops += 1
          } else if (marker === '"durationMs"' && record.attachment && Number.isFinite(record.attachment.durationMs) && typeof record.attachment.hookName === 'string' && !/^(?:Subagent)?Stop\b/.test(record.attachment.hookName)) {
            // Stop / SubagentStop 的附件不收:同一次已由 stop_hook_summary 記過(沒有偏差),再收一次 = 同一筆算兩次
            const attachment = record.attachment
            const said = `${attachment.stdout ?? ''}${attachment.stderr ?? ''}${typeof attachment.content === 'string' ? attachment.content : ''}`
            if (!/fail-open|Cannot find module/.test(said)) samples.push({ group: `${attachment.hookName} ${/^command hook\b/.test(String(attachment.command)) ? attachment.command : 'command hook'}`, ms: attachment.durationMs, biased: true })
          }
        }
      }
      at = source.indexOf(marker, lineEnd)
    }
  }
  return { samples, incompleteStops }
}

const percentileOf = (values, p) => { const sorted = [...values].sort((a, b) => a - b); return sorted.length ? sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] : null }

/**
 * hook 延遲對基準(純函式;BL-526 suggestion 1、3、4)。baseline = HOOK_LATENCY_BASELINE_FILE 解析後({ regressionRatio, minSamples, groups: { <群組>: { p50Ms, p90Ms } } });
 * samples = hookLatencySamplesFromText 的 samples(可多份合併)。基準裡的每一組:
 *   樣本 < minSamples → 量不到(樣本太少,不當成沒變慢);p50 或 p90 超過基準 × regressionRatio → regressed(到期);其餘 ok。
 * 基準外的群組只列讀數(沒有基準可比)。整段:基準讀不到 / 沒有任何樣本(本機沒有對話紀錄)→ { ok: false }(儀器量不到)。
 */
export function hookLatencyReading({ baseline, samples, incompleteStops = 0, window = null }) {
  if (!baseline || typeof baseline !== 'object' || !baseline.groups || !Number.isFinite(baseline.regressionRatio) || !Number.isInteger(baseline.minSamples)) return { ok: false, reason: `讀不到 ${HOOK_LATENCY_BASELINE_FILE}(或缺 regressionRatio / minSamples / groups)—— 儀器量不到,不當成沒變慢` }
  if (!Array.isArray(samples) || !samples.length) return { ok: false, reason: `窗內沒有任何 hook 延遲紀錄${window ? `(${window})` : ''}—— 本機沒有對話紀錄或這個 provider 的格式沒接;儀器量不到,不當成沒變慢` }
  const byGroup = new Map()
  for (const sample of samples) byGroup.set(sample.group, [...(byGroup.get(sample.group) || []), sample])
  const rows = Object.entries(baseline.groups).map(([group, base]) => {
    const list = (byGroup.get(group) || []).map((sample) => sample.ms)
    const p50 = percentileOf(list, 0.5)
    const p90 = percentileOf(list, 0.9)
    const limit50 = base.p50Ms * baseline.regressionRatio
    const limit90 = base.p90Ms * baseline.regressionRatio
    const state = list.length < baseline.minSamples ? 'unmeasured' : p50 > limit50 || p90 > limit90 ? 'regressed' : 'ok'
    return { group, n: list.length, p50, p90, base, state, biased: Boolean(base.biased) }
  })
  const others = [...byGroup.keys()].filter((group) => !(group in baseline.groups)).sort((a, b) => byGroup.get(b).length - byGroup.get(a).length)
    .map((group) => { const list = byGroup.get(group); return { group, n: list.length, p50: percentileOf(list.map((s) => s.ms), 0.5), p90: percentileOf(list.map((s) => s.ms), 0.9), biased: list.some((s) => s.biased) } })
  return { ok: true, ratio: baseline.regressionRatio, minSamples: baseline.minSamples, window, incompleteStops, rows, others, regressed: rows.filter((row) => row.state === 'regressed'), unmeasured: rows.filter((row) => row.state === 'unmeasured') }
}

/** Claude Code 的專案紀錄資料夾:~/.claude/projects/<資料夾路徑每個非英數字換成 -> (實測:主資料夾的「我的雲端硬碟」6 字 + 兩個 / = 8 個 -)。 */
export function claudeProjectTranscriptDir(folder, home = homedir()) {
  return join(home, '.claude', 'projects', String(folder).replace(/\/+$/, '').replace(/[^A-Za-z0-9]/g, '-'))
}

/**
 * 讀本機對話紀錄算 hook 延遲(I/O;fs 可注入)。folders = 跑 hook 的那幾份 checkout(主資料夾 = session 開在的那一份;副本沒有自己的 session 就沒有紀錄);
 * 窗 = 最近 baseline.windowDays 天,但不早於 baseline.measuredFrom(hook 程式換版之前的紀錄不拿來跟新基準比)。只讀窗內有改過的 .jsonl(含子代理)。
 */
export function readHookLatency({ folders, readBaseline, now = new Date(), home = homedir(), fs = { existsSync, readdirSync, readFileSync, statSync } }) {
  let baseline = null
  try { baseline = readBaseline() } catch { baseline = null }
  const fromTimes = [now.getTime() - (Number(baseline?.windowDays) || 0) * 86_400_000, Date.parse(baseline?.measuredFrom || '')].filter(Number.isFinite)
  const from = fromTimes.length ? Math.max(...fromTimes) : now.getTime()
  const dirs = [...new Set((folders || []).filter(Boolean).map((folder) => claudeProjectTranscriptDir(folder, home)))].filter((dir) => fs.existsSync(dir))
  const window = `${new Date(from).toISOString().slice(0, 16)}Z 起;${dirs.length ? dirs.join('、') : '找不到對話紀錄資料夾'}`
  const samples = []
  let incompleteStops = 0
  const walk = (dir, depth) => {
    for (const name of fs.readdirSync(dir)) {
      const path = join(dir, name)
      const stat = fs.statSync(path)
      if (stat.isDirectory()) { if (depth < 3) walk(path, depth + 1) } else if (name.endsWith('.jsonl') && stat.mtimeMs >= from) {
        const read = hookLatencySamplesFromText(fs.readFileSync(path, 'utf8'), { from, to: now.getTime() })
        samples.push(...read.samples)
        incompleteStops += read.incompleteStops
      }
    }
  }
  for (const dir of dirs) walk(dir, 0)
  return hookLatencyReading({ baseline, samples, incompleteStops, window })
}

/** release:status 的讀法:主資料夾(GOVERNANCE_RELEASE_CONSENT_DIR 往上兩層的 git 目錄所在,同 readMainFolderLag)與這一份 checkout 的對話紀錄,基準讀 HOOK_LATENCY_BASELINE_FILE。 */
export function readLocalHookLatency({ env = process.env, now = new Date(), readLedger = () => JSON.parse(readFileSync(join(REPO_ROOT, MERGE_POINT_LEDGER), 'utf8')) } = {}) {
  const gitDir = mainFolderGitDir(env)
  const reading = readHookLatency({ folders: [gitDir ? dirname(gitDir) : null, REPO_ROOT], readBaseline: () => JSON.parse(readFileSync(join(REPO_ROOT, HOOK_LATENCY_BASELINE_FILE), 'utf8')), now })
  let ledger = null
  if (!reading.ok) { try { ledger = ledgerHookLatency(readLedger()) } catch { ledger = null } }
  return { ...reading, ...(ledger ? { ledger } : {}), session: readSessionHookLoad({ env }) }
}

/**
 * 這台量不到 hook 延遲時的後備(純函式):合回點帳本裡每個事件最近一次記到的 contextCost.hookLatency(記帳那台量的)。都沒記過 = null。
 * 只補讀數,不拿去比基準:帳本只含有出聲的那幾次、樣本也少,所以整段仍是 ok: false,「儀器量不到」的發現照列。
 */
export function ledgerHookLatency(ledger) {
  const latest = new Map()
  for (const merge of ledger?.merges ?? []) for (const [event, row] of Object.entries(merge?.contextCost?.hookLatency?.byEvent ?? {})) latest.set(event, { event, n: row.calls, p50: row.p50Ms, p90: row.p90Ms, from: merge.id, at: merge.at })
  return latest.size ? [...latest.values()] : null
}

export function formatHookLatencyLines(reading) {
  if (reading === undefined) return []
  const session = reading?.session === undefined ? [] : [{ loaded: `   ⓘ 這個工作階段有載入本 repo 的 hook(結束前檢查跑過 ${reading.session?.stopRuns} 次)`, absent: '   ⚠️ 這個工作階段沒載入本 repo 的 hook(起點資料夾沒有掛):下面的擋下、延遲讀數不含這一段;要有 hook,用只接這一個 repo、不在 project 裡的新工作階段開工' }[reading.session?.state]
    ?? `   ⚠️ 這個工作階段有沒有載入 hook:量不到(${reading.session ? '起點有掛或讀不到,還沒看到結束前檢查跑過' : '找不到這個工作階段的對話紀錄'})`]
  const n = (value) => (Number.isFinite(value) ? Math.round(value).toLocaleString('en-US') : '量不到')
  if (!reading?.ok) return [...session, `   ⚠️ hook 延遲(BL-526):儀器量不到(${reading?.reason || '沒有讀回'})`,
    ...(reading?.ledger ? [`      改列合回點帳本的讀數(來源 = ${MERGE_POINT_LEDGER},記帳那台量的,只含有出聲的;不比基準):${reading.ledger.map((row) => `${row.event} p50 ${n(row.p50)} / p90 ${n(row.p90)} ms(${row.n} 次,${row.from})`).join(';')}`] : [])]
  const mark = reading.regressed.length ? '🔴' : reading.unmeasured.length ? '⚠️' : 'ⓘ'
  const lines = [...session, `   ${mark} hook 延遲(BL-526;基準與門檻 = ${HOOK_LATENCY_BASELINE_FILE}:比基準慢 ${reading.ratio} 倍以上列到期、樣本不到 ${reading.minSamples} 次量不到;窗 ${reading.window};每版目標覆蓋核對 (C)「治理佔了多少」讀這一行):` +
    reading.rows.map((row) => `${row.group} p50 ${n(row.p50)} / p90 ${n(row.p90)} ms(基準 ${n(row.base.p50Ms)} / ${n(row.base.p90Ms)};${row.n} 次${row.biased ? ',只含有出聲的' : ''})${row.state === 'regressed' ? ' 變慢' : row.state === 'unmeasured' ? ' 樣本不足、量不到' : ''}`).join(';') +
    (reading.incompleteStops ? `;另 ${reading.incompleteStops} 次 Stop 有一組沒記 durationMs(等多久量不到,不當成短)` : '')]
  if (reading.others.length) lines.push(`      沒有基準的群組(只列讀數):${reading.others.slice(0, 6).map((row) => `${row.group} p50 ${n(row.p50)} / p90 ${n(row.p90)}(${row.n} 次${row.biased ? ',有出聲的' : ''})`).join(';')}`)
  return lines
}

/**
 * 推送後的 CI 讀到終局(純函式;BL-538,照 work-process.md「合回點」的「推送 → 讀回 CI」)。
 * runs = 這條分支的 CI run(GitHub 回的 workflow_runs,新到舊;同一輪重跑是同一個 id);headSha = 本機 HEAD;
 * ledger = 合回點紀錄(ci.runId 等於那一輪 = 已讀回);failedJobs = 那一輪紅的 job 名(讀不到 = null)。
 * 要保證的性質是「最新一次推送的 CI 終局有人讀過」,能證明讀過的只有兩種:又推了新的 commit(最新一輪換成它的,舊的紅被取代)、
 * 或合回點紀錄記了那一輪。本機 HEAD 往前走了(例如協調者接著合回別包、還沒推)不算讀過 —— 165 那兩次紅就是這樣放了 2 到 19 小時(M37)。
 * 回 state:none(這條分支沒有推送過的 CI)/ running(還沒終局,不列)/ green / cancelled(被取消、沒有結論,不列)/
 *   read-back(合回點紀錄記了那一輪)/ red-unread(列出、指名 job;localAhead = 本機 HEAD 已不是那個 commit,一併講)。
 * 點名鍵 = defense-health/ci-red-unread/<run id>:讀過、決定先不修的,在處理它的未結待辦 evidence 寫這一條 —— 那就是讀回紀錄。
 */

/** CI 靜態重播的既有違規名單(hook-ci-replay-invariant.mjs 的基準;cells 的鍵 = `hook\t事件\t檔`)。 */
export const HOOK_REPLAY_BASELINE_FILE = 'scripts/data/hook-ci-replay-baseline.json'
/** 名單依 hook 分組數筆數(多到少)。名單形狀不對 = 量不到,不當成 0。 */
export function hookDebtCounts(baseline) {
  const cells = baseline?.cells
  if (!cells || typeof cells !== 'object' || Array.isArray(cells)) return { ok: false, reason: `${HOOK_REPLAY_BASELINE_FILE} 沒有 cells` }
  const counts = new Map()
  for (const key of Object.keys(cells)) counts.set(key.split('\t')[0], (counts.get(key.split('\t')[0]) ?? 0) + 1)
  return { ok: true, total: Object.keys(cells).length, hooks: [...counts].map(([hook, count]) => ({ hook, count })).sort((a, b) => b.count - a.count || a.hook.localeCompare(b.hook)) }
}
export function formatHookDebtLines(debt) {
  if (!debt) return []
  if (!debt.ok) return [`   ⚠️ hook 既有違規:量不到(${debt.reason})`]
  if (!debt.total) return ['   ⓘ hook 既有違規:0 筆']
  return [`   ⓘ hook 既有違規(寫入當下不唸、CI 只擋新的;${HOOK_REPLAY_BASELINE_FILE}):${debt.total} 筆 —— ${debt.hooks.map((item) => `${item.hook} ${item.count}`).join('、')}`]
}

/**
 * 已交件、沒派規格核對的包(BL-744;work-process.md「每一包」第 2 點每包都要核對)。交件夾 = `tmp/merge<版>/<包>/`(不進版控):
 * 有草稿 `*.json`(manifest 不算)與交件報告 `*handin*.md` = 已交件;有 `*review*` = 核對過或正在核對;這一版合回點帳本已有這一包 = 已合回,不列。
 * 交件時間 = 草稿與交件報告最後改動的那一刻(檔案時間,不是誰說的)。folders 讀不到 → 呼叫端丟錯 = 量不到。一個交件夾都沒看到也印量不到。
 */
export function handinsAwaitingReview({ folders, ledger = null, version = null }) {
  // 一個交件夾都沒看到 ≠ 沒有包在等(各包用分開的副本做時,git worktree list 看不到那些副本)→ 印量不到(M37 第八種形狀)
  if (!folders.length) return { ok: false, reason: '看得到的工作樹裡一個交件夾都沒有;各包若在分開的副本裡做,這裡看不到,要到各副本的 tmp/merge<版>/ 看' }
  const merged = new Set((ledger?.merges ?? []).filter((merge) => !version || merge.version === version).flatMap((merge) => (merge.packages ?? []).map((item) => item.name)))
  const waiting = []
  for (const { name, files } of folders) {
    const drafts = files.filter((file) => file.name.endsWith('.json') && file.name !== 'manifest.json' && !/review/i.test(file.name))
    const reports = files.filter((file) => /handin[^/]*\.md$/i.test(file.name))
    if (!drafts.length || !reports.length || merged.has(name) || files.some((file) => /review/i.test(file.name))) continue
    waiting.push({ name, handedInAt: new Date(Math.max(...[...drafts, ...reports].map((file) => file.mtimeMs))).toISOString() })
  }
  return { ok: true, waiting: waiting.sort((a, b) => a.handedInAt.localeCompare(b.handedInAt)) }
}
/**
 * 交付節奏的 git 讀數(git 注入;BL-313):tags = 由舊到新的 { version }。current / previous 各讀「再上一版標籤..這一版(沒標籤 = HEAD)」的 commit 數
 * (含合併 / 不含合併)與兩端時間。整段每一筆都是「…(#PR)」= 合進主線時壓過,數字比不了分支上的 commit → squashed。讀不到的欄是 null + reason,不當 0。
 */
export function readReleaseCadence({ git, tags, version }) {
  const out = (args) => { const read = git(args); return read?.ok ? String(read.stdout).trim() : null }
  const known = (Array.isArray(tags) ? tags : []).map((tag) => tag.version)
  const older = known.filter((name) => compareVersions(name, version) < 0).sort(compareVersions)
  const time = (name) => (name ? out(['log', '-1', '--format=%cI', `v${name}`]) : null)
  const span = (name, from, to) => {
    if (!from) return { version: name, from: null, since: null, until: null, commits: null, noMerges: null, reason: '讀不到前一版的標籤,淺複製或沒抓標籤' }
    const range = `v${from}..${to}`
    const [commits, noMerges] = [[], ['--no-merges']].map((flags) => { const text = out(['rev-list', '--count', ...flags, range]); return /^\d+$/.test(text ?? '') ? Number(text) : null })
    const subjects = commits > 0 && commits <= 50 ? out(['log', '--format=%s', range])?.split('\n') ?? [] : []
    const squashed = subjects.length > 0 && subjects.every((subject) => /\(#\d+\)$/.test(subject))
    return { version: name, from, since: time(from), until: to === 'HEAD' ? null : time(name), commits, noMerges, squashed, ...(commits === null ? { reason: `git 讀不到 ${range}` } : {}) }
  }
  const [before, last] = older.slice(-2).length === 2 ? older.slice(-2) : [null, older.at(-1) ?? null]
  return { current: span(version, last, known.includes(version) ? `v${version}` : 'HEAD'), previous: last ? span(last, before, `v${last}`) : null }
}
/** 一版的交付節奏(純函式;BL-313;只印不擋、不設門檻):span = readReleaseCadence 的一格。沒發布的算到 now。綠的比例 = success ÷(success + failure),取消另列。 */
export function releaseCadence({ span, version, backlogItems, ledger, now = new Date() }) {
  const DAY = 86_400_000
  const end = span?.until ? Date.parse(span.until) : now.getTime()
  const since = Date.parse(span?.since ?? '')
  const reads = ledger.merges.filter((merge) => merge?.version === version).map((merge) => merge.ci?.firstReadback ?? null)
  const count = (value) => reads.filter((read) => read === value).length
  const [green, red] = [count('success'), count('failure')]
  const shipped = backlogItems.filter((item) => item?.status === 'done' && item.doneRef === version && USER_ITEM_KINDS.has(item.kind))
  const lead = shipped.map((item) => ({ id: item.id, on: itemReceivedOn(item) })).filter((item) => item.on)
    .map((item) => ({ id: item.id, days: Math.max(0, Math.floor((end - Date.parse(item.on)) / DAY)) })).sort((a, b) => b.days - a.days)
  return {
    version, released: Boolean(span?.until), commits: span?.commits ?? null, noMerges: span?.noMerges ?? null, squashed: Boolean(span?.squashed), reason: span?.reason ?? null,
    days: Number.isFinite(since) ? Math.round((end - since) / DAY * 10) / 10 : null,
    firstRead: { green, judged: green + red, percent: green + red ? Math.round(green / (green + red) * 100) : null, cancelled: count('cancelled'), unread: reads.length - green - red - count('cancelled') },
    lead: { items: lead.length, medianDays: median(lead.map((item) => item.days)), longest: lead[0] ?? null, undated: shipped.length - lead.length },
  }
}
export function formatReleaseCadenceLines(cadence) {
  if (!cadence) return []
  const { current, previous } = cadence
  const commits = (row) => (!row ? '沒有紀錄' : row.commits === null ? `量不到(${row.reason ?? '沒有讀回'})` : row.squashed ? `比不了(合進主線時壓成 ${row.commits} 筆)` : `${row.commits} 個(扣掉合併 ${row.noMerges ?? '量不到'})`)
  const days = (row) => (!row ? '沒有紀錄' : row.days === null ? `量不到(${row.reason ?? '讀不到標籤時間'})` : `${row.days} 天`)
  const green = (row) => (!row || (!row.firstRead.judged && !row.firstRead.cancelled && !row.firstRead.unread) ? '沒有紀錄' : `${row.firstRead.judged ? `${row.firstRead.green} ÷ ${row.firstRead.judged} = ${row.firstRead.percent}%` : '量不到(沒有讀到綠或紅)'}${row.firstRead.cancelled ? `,另取消 ${row.firstRead.cancelled}` : ''}${row.firstRead.unread ? `,沒讀回 ${row.firstRead.unread}` : ''}`)
  const lead = (row) => (!row || !(row.lead.items + row.lead.undated) ? '沒有紀錄' : row.lead.items ? `中位 ${row.lead.medianDays} 天、最久 ${row.lead.longest.id} ${row.lead.longest.days} 天${row.lead.undated ? `(另 ${row.lead.undated} 項日期量不到)` : ''}` : '量不到(都沒有收到的日期)')
  const last = previous ? `上一版 ${previous.version}` : '上一版'
  return [
    `      交付節奏:累積 commit ${commits(current)},${last} ${commits(previous)};距前一版 ${days(current)}${current.released ? '' : '(還沒發布,算到現在)'},${last} ${days(previous)}`,
    `      CI 第一次讀回就綠 ${green(current)},${last} ${green(previous)};使用者交代、已做完的項從登記到發布${current.released ? '' : '(還沒發布,算到現在)'}:${lead(current)},${last} ${lead(previous)}`,
  ]
}
/**
 * 有沒有趕上說好的時間(純函式;G-09;只印不擋)。promises = 合回點帳本 promises(寫入者與形狀 → scripts/tools/agent-token-readback.mjs 檔頭「說好的時間」)。
 * 每一筆照它自己的 due.to 判;同一件事改過期的,真的做完的時間寫在最後一筆,前面每一筆都用它判 —— 改期不會讓舊的那次變成沒說過。
 * 做完:不晚於 due.to = 趕上,晚了記差幾分鐘;沒做完:還沒過 due.to = 還沒到,過了 = 晚了(算到現在、done: false)。
 * notice = 現在就該告訴使用者的:還沒做完、離說好的時間不到 PROMISE_NOTICE_MINUTES 分或已經過了。同一件事只看最後說的那個時間 ——
 * 記了改期 = 已經說過新的時間,舊的那次照樣算晚、不再提醒。過了時間、帳本沒記做完 = 不知道做完沒有(可能只是沒人記),提醒先要求補做完的時間,不說成「還沒做完」。
 * 這一版一筆都沒有 → null(讀者印量不到,不當成趕上)。
 */
export function promiseReadings({ promises, version, now = new Date() }) {
  const rows = (Array.isArray(promises) ? promises : []).filter((row) => row?.version === version)
  if (!rows.length) return null
  const judged = rows.map((row) => {
    const last = rows.findLast((item) => item.id === row.id)
    const doneAt = last.doneAt ?? null
    const over = (doneAt ? Date.parse(doneAt) : now.getTime()) - Date.parse(row.due.to)
    const minutes = Math.round(over / 60_000)
    return { id: row.id, what: row.what, to: row.due.to, done: Boolean(doneAt), minutes, state: minutes > 0 ? 'late' : doneAt ? 'kept' : 'waiting', notify: row === last && !doneAt && over > -PROMISE_NOTICE_MINUTES * 60_000 }
  })
  const late = judged.filter((row) => row.state === 'late').sort((a, b) => b.minutes - a.minutes)
  return {
    total: rows.length, moved: rows.length - new Set(rows.map((row) => row.id)).size, kept: judged.filter((row) => row.state === 'kept').length, waiting: judged.filter((row) => row.state === 'waiting').length, late,
    notice: judged.filter((row) => row.notify).map(({ id, what, to, minutes }) => ({ id, version, what, to, minutes })),
  }
}
const minutesText = (minutes) => (minutes < 60 ? `${minutes} 分` : `${Math.round(minutes / 6) / 10} 小時`)
/** 該告訴使用者的那幾行(release:status「這一版走到哪」與 --record 記帳後印同一份);沒有要提醒的 = 空的。 */
export function formatPromiseNotice(readings) {
  return (readings?.notice ?? []).map((row) => `   🔔 說好的時間${row.minutes > 0 ? `已經過了 ${minutesText(row.minutes)},帳本沒記做完` : `只剩 ${minutesText(-row.minutes)},還沒做完`}:「${row.what}」(說好 ${row.to})—— ${row.minutes > 0 ? `已經做完就補做完的時間(node scripts/tools/agent-token-readback.mjs --promise=${row.id} --version=${row.version} --done-at=<真的做完的 UTC 時間>);還沒做完,` : ''}協調者先告訴使用者新的時間與原因,記成改期(node scripts/tools/agent-token-readback.mjs --promise=${row.id} … --reason=<為什麼改>),再從加人、並行、換順序選;先不做哪幾項只能由使用者決定(work-process.md「說好的時間」)`)
}
function formatPromiseLine(readings) {
  if (!readings) return '      說好的時間:量不到(這一版沒有紀錄)'
  const { late } = readings
  return `      說好的時間:說好 ${readings.total} 次(其中改期 ${readings.moved} 次)、趕上 ${readings.kept} 次、晚了 ${late.length} 次${late.length ? `(${late.map((row) => `${row.what} 晚 ${minutesText(row.minutes)}${row.done ? '' : ',帳本沒記做完'}`).join('、')})` : ''}、還沒到 ${readings.waiting} 次`
}
/**
 * 這一版走到哪(純函式;G-09;只印不擋)。全部從既有資料算,不多要人填:releasedAt = 上一版 tag 的時間;待辦正本(排這一版的 = scheduledVersionLabel、
 * 做完的 = doneRef);合回點帳本;health.handins / ciRedUnread。四段:等使用者 = 未結又要 user 決定的;等實作 = 其餘未結;
 * 等核對 = 交件沒派核對 + 每包最後一次合回沒有核對結果;等 CI = 最後一筆合回點那一輪還沒跑完,或這條分支最新一次推送還在跑。卡在哪 = 實作 → 核對 → CI → 使用者
 * 第一個不是 0 的(後段等前段)。推估 = 未結 ÷(這一版做完的 ÷ 天數):照過去速度外推,不含等 CI 與等使用者,不是承諾。
 */
export function versionProgress({ version, backlogItems, ledger, releasedAt, spans = null, handins = null, ciRedUnread: ci = null, now = new Date() }) {
  if (!version || !Array.isArray(backlogItems) || !Array.isArray(ledger?.merges)) return { ok: false, reason: '待辦正本、合回點帳本或版號讀不到' }
  const DAY = 86_400_000
  const round = (value) => Math.round(value * 10) / 10
  const since = Date.parse(releasedAt ?? '')
  const days = Number.isFinite(since) ? round((now.getTime() - since) / DAY) : null
  const open = backlogItems.filter((item) => OPEN_STATUSES.has(item?.status) && scheduledVersionLabel(item) === version)
  const user = open.filter((item) => item.askUser === true || item.kind === 'user-decision')
  const asked = open.map((item) => ({ id: item.id, on: itemReceivedOn(item) })).filter((item) => item.on).map((item) => ({ ...item, days: Math.floor((now.getTime() - Date.parse(item.on)) / DAY) })).sort((a, b) => b.days - a.days)
  const merges = ledger.merges.filter((merge) => merge?.version === version)
  const last = new Map()
  for (const merge of merges) for (const pkg of merge.packages ?? []) last.set(pkg.name, { name: pkg.name, reviewed: Number.isInteger(pkg.requiredFixes), wall: pkg.wallMinutes ?? last.get(pkg.name)?.wall ?? null })
  const packages = [...last.values()]
  const ciPending = merges.at(-1)?.ci?.roundsRead?.state === 'pending' && !['green', 'read-back', 'red-unread', 'advisory-red'].includes(ci?.state)
  const stages = { implement: open.length - user.length, review: packages.filter((pkg) => !pkg.reviewed).length + (handins?.ok ? handins.waiting.length : 0), ci: ci?.state === 'running' || ciPending ? 1 : 0, user: user.length }
  const timed = packages.filter((pkg) => Number.isFinite(pkg.wall)).sort((a, b) => b.wall - a.wall)
  const ciRows = merges.filter((merge) => Number.isInteger(merge.ci?.rounds) && Number.isFinite(merge.ciCost?.after?.wallMinutes))
  const done = backlogItems.filter((item) => item?.status === 'done' && item.doneRef === version).length
  const perDay = days > 0 && done ? done / days : null
  return {
    ok: true, version, days, open: open.length, done, stages, at: ['implement', 'review', 'ci', 'user'].find((key) => stages[key]) ?? null, userItems: user.map((item) => item.id),
    asked: { medianDays: median(asked.map((item) => item.days)), oldest: asked[0] ?? null, undated: open.length - asked.length },
    slowest: timed.slice(0, 3).map((pkg) => ({ name: pkg.name, hours: round(pkg.wall / 60) })), untimed: packages.length - timed.length,
    ci: { merges: merges.length, waitHours: ciRows.length ? round(ciRows.reduce((sum, merge) => sum + merge.ci.rounds * merge.ciCost.after.wallMinutes, 0) / 60) : null, cancelled: merges.filter((merge) => merge.ci?.roundsRead?.state === 'cancelled').length, unmeasured: merges.filter((merge) => !ciRows.includes(merge) && merge.ci?.roundsRead?.state !== 'cancelled').length },
    etaDays: perDay && open.length ? round(open.length / perDay) : null,
    promises: promiseReadings({ promises: ledger.promises, version, now }),
    cadence: spans ? { current: releaseCadence({ span: spans.current, version, backlogItems, ledger, now }), previous: spans.previous ? releaseCadence({ span: spans.previous, version: spans.previous.version, backlogItems, ledger, now }) : null } : null,
  }
}
export function formatVersionProgressLines(progress) {
  if (progress === undefined) return []
  if (!progress?.ok) return [`   ⚠️ 這一版走到哪:量不到(${progress?.reason || '沒有讀回'})`]
  const n = (value, unit = '') => (Number.isFinite(value) ? `${value}${unit}` : '量不到')
  const label = { implement: '等實作', review: '等核對', ci: '等 CI', user: '等使用者' }
  const { stages, asked, ci } = progress
  return [
    `   ⓘ 這一版走到哪(${progress.version}):上一版發布後第 ${n(progress.days)} 天,做完 ${progress.done} 項、還有 ${progress.open} 項;現在卡在${progress.at ? label[progress.at] : '沒有未結的,可以收尾'}(等實作 ${stages.implement} 項、等核對 ${stages.review} 包、等 CI ${stages.ci} 輪、等使用者 ${stages.user} 項${progress.userItems.length ? `:${progress.userItems.join('、')}` : ''})`,
    `      未結的從提出到現在:中位 ${n(asked.medianDays, ' 天')}${asked.oldest ? `、最久 ${asked.oldest.id} ${asked.oldest.days} 天` : ''}${asked.undated ? `、提出日期量不到 ${asked.undated} 項` : ''};最久的三包(含暫停):${progress.slowest.length ? progress.slowest.map((pkg) => `${pkg.name} ${pkg.hours} 小時`).join('、') : '量不到'}${progress.untimed ? `(另 ${progress.untimed} 包沒有時間,可能更久)` : ''}`,
    `      為什麼久:合回 ${ci.merges} 次、等 CI 合計至少 ${n(ci.waitHours, ' 小時')}(沒加的:整輪被下一次推送取消 ${ci.cancelled} 次、量不到 ${ci.unmeasured} 次);照這一版到現在的速度,未結的還要約 ${progress.open ? n(progress.etaDays, ' 天') : '0 天'}(推估,不含等 CI 與等使用者)`,
    formatPromiseLine(progress.promises),
    ...formatPromiseNotice(progress.promises),
    ...formatReleaseCadenceLines(progress.cadence),
  ]
}
/** 每個工作樹的 tmp/merge<版>/<包>/ 底下有哪些檔(只看一層;沒有 tmp/merge* = 空清單)。 */
export function readHandinFolders(roots) {
  const folders = []
  for (const root of roots) {
    const tmp = join(root, 'tmp')
    for (const batch of existsSync(tmp) ? readdirSync(tmp, { withFileTypes: true }) : []) {
      if (!batch.isDirectory() || !/^merge[0-9]+$/.test(batch.name)) continue
      for (const pack of readdirSync(join(tmp, batch.name), { withFileTypes: true })) {
        if (!pack.isDirectory()) continue
        const folder = join(tmp, batch.name, pack.name)
        folders.push({ name: pack.name, files: readdirSync(folder, { withFileTypes: true }).filter((file) => file.isFile()).map((file) => ({ name: file.name, mtimeMs: statSync(join(folder, file.name)).mtimeMs })) })
      }
    }
  }
  return folders
}
export function formatHandinLines(handins) {
  if (!handins) return []
  if (!handins.ok) return [`   ⚠️ 已交件沒派規格核對:量不到(${handins.reason})`]
  if (!handins.waiting.length) return []
  return [`   🔔 已交件、還沒派規格核對的包 ${handins.waiting.length} 個(work-process.md「每一包」第 2 點;交件夾 tmp/merge<版>/<包>/):${handins.waiting.map((item) => `${item.name}(${item.handedInAt} 交件)`).join('、')}`]
}

/**
 * 紅的 job 是不是全在放行要看的那一組以外(純函式;0.1.0-beta.167 合回點)。放行要看的那一組 = expectedCiJobNames 的 gating,與合併前全套判定
 * (ci-full-suite.mjs runIsFullSuiteGreen:放行要看的那一組以外的 job「要跑過,結論不擋」)同一份名單。只有提示性 job 紅時,
 * 讀回它不改變能不能合併;照 red-unread 點名卻會自鎖:要記讀回就得推新 commit,新的一輪同一支提示性 job 又紅、換一個 run id。
 * 名單讀不到(null)、紅的清單讀不到或空的 → false(照舊從嚴點名)。
 */
export function onlyAdvisoryRed(failedJobs, gatingNames) {
  if (!Array.isArray(failedJobs) || !failedJobs.length || !Array.isArray(gatingNames) || !gatingNames.length) return false
  const gating = new Set(gatingNames)
  return failedJobs.every((name) => !gating.has(name))
}
export const CI_RED_CONCLUSIONS = ['failure', 'timed_out', 'startup_failure']
export function ciRedUnread({ runs, headSha = null, ledger = null, failedJobs = null }) {
  const latest = Array.isArray(runs) ? runs[0] ?? null : null
  if (!latest) return { state: 'none' }
  const run = { id: latest.id, headSha: latest.head_sha, attempt: latest.run_attempt ?? null, url: latest.html_url ?? null, status: lower(latest.status), conclusion: lower(latest.conclusion), event: latest.event ?? null, updatedAt: latest.updated_at ?? null }
  if (run.status !== 'completed') return { state: 'running', run }
  if (!CI_RED_CONCLUSIONS.includes(run.conclusion)) return { state: run.conclusion === 'cancelled' ? 'cancelled' : 'green', run }
  const readBack = Array.isArray(ledger?.merges) && ledger.merges.some((merge) => merge?.ci?.runId !== undefined && merge?.ci?.runId !== null && String(merge.ci.runId) === String(run.id))
  if (readBack) return { state: 'read-back', run }
  return { state: 'red-unread', run, failedJobs, localAhead: Boolean(headSha && headSha !== run.headSha), key: `${FINDING_KEY_PREFIX}ci-red-unread/${run.id}` }
}

/** 讀這條分支最新一次推送的 CI(I/O;githubBatch / git 注入)。不在分支上 = skipped;查詢讀不到或篩選沒生效 = unreadable(量不到)。 */
export function readCiRedUnread({ repository, ciWorkflowFile = 'ci.yml', githubBatch, git, ledger = null, gatingNames = null }) {
  const branchRead = git(['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch = branchRead?.ok ? String(branchRead.stdout).trim() : ''
  if (!branch || branch === 'HEAD') return { state: 'skipped', reason: '不在分支上(detached HEAD 或 git 讀不到)—— 沒有「這條分支最新一次推送」可讀' }
  const headRead = git(['rev-parse', 'HEAD'])
  const headSha = headRead?.ok ? String(headRead.stdout).trim() || null : null
  const response = githubBatch([`repos/${repository}/actions/workflows/${encodeURIComponent(ciWorkflowFile)}/runs?branch=${encodeURIComponent(branch)}&per_page=10`])[0]
  const body = response?.ok ? parseJson(response) : null
  if (!Array.isArray(body?.workflow_runs)) return { state: 'unreadable', reason: `讀不到 ${branch} 的 CI(HTTP ${response?.code ?? '?'})` }
  if (!body.workflow_runs.every((run) => run.head_branch === branch)) return { state: 'unreadable', reason: `${branch} 的 CI 查詢回了別條分支的 run(篩選沒生效)` }
  const runs = [...body.workflow_runs].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  const verdict = ciRedUnread({ runs, headSha, ledger })
  if (verdict.state !== 'red-unread') return { ...verdict, branch }
  const jobs = readJobPages([`repos/${repository}/actions/runs/${verdict.run.id}/jobs?filter=latest&per_page=100`], githubBatch)[0]
  const problem = jobListProblem(jobs, verdict.run.id)
  const failedJobs = problem ? null : parseJson(jobs).jobs.filter((job) => ['failure', 'timed_out'].includes(lower(job.conclusion))).map((job) => job.name)
  // 放行要看的那一組是本機 HEAD 的 ci.yml 展開的;那一輪不是本機 HEAD 的 commit 時名單可能不同 → 照舊點名
  if (!problem && !verdict.localAhead && onlyAdvisoryRed(failedJobs, gatingNames)) return { ...verdict, state: 'advisory-red', branch, failedJobs, jobsProblem: null }
  return { ...verdict, branch, failedJobs, jobsProblem: problem }
}

export function formatCiRedUnreadLines(readout) {
  if (readout === undefined) return []
  if (!readout || readout.state === 'unreadable') return [`   ⚠️ 推送後的 CI 讀到終局(BL-538):量不到(${readout?.reason || '沒有讀回'})`]
  const run = readout.run
  const where = run ? `run ${run.id}(${String(run.headSha).slice(0, 8)}${run.attempt > 1 ? `,第 ${run.attempt} 次` : ''})` : ''
  if (readout.state === 'red-unread') {
    const jobs = Array.isArray(readout.failedJobs) ? (readout.failedJobs.length ? readout.failedJobs.join('、') : '(job 清單裡沒有紅的 job)') : 'job 清單讀不到'
    return [`   🔴 推送後的 CI 讀到終局(BL-538):${readout.branch ?? '這條分支'} 最新一次推送的 ${where} 已終局、${run.conclusion},之後沒有再推、合回點紀錄也沒有讀回它${readout.localAhead ? '(本機 HEAD 已往前走,但還沒推)' : ''} —— 紅的 job:${jobs};${run.url ?? ''}`,
      `      處理:修好推新 commit;或讀完記進合回點紀錄(agent-token-readback.mjs --record=<合回點代號> … --ci-run=${run.id} --ci-first=${run.conclusion});或先不修就在處理它的未結待辦 evidence 寫 ${readout.key}。交件只附 run id、不等 CI 的,由收件的協調者讀到終局`]
  }
  const text = { none: `${readout.branch ?? '這條分支'} 在 GitHub 上沒有 CI 紀錄(沒推過)`, running: `${where} 還沒終局`, green: `${where} ${run?.conclusion}`, cancelled: `${where} 被取消(沒有結論)`, 'advisory-red': `${where} ${run?.conclusion},紅的只有放行要看的那一組以外的提示性 job(${(readout.failedJobs ?? []).join('、')}),結論不擋合併、不點名`, 'read-back': `${where} ${run?.conclusion},合回點紀錄已讀回`, skipped: readout.reason }[readout.state] ?? readout.state
  return [`   ⓘ 推送後的 CI 讀到終局(BL-538):${text}`]
}

/** governance/backlog/items.json 的 items。讀不到 = null。 */
export function readBacklogItems(root) {
  try { return JSON.parse(readFileSync(join(root, 'governance/backlog/items.json'), 'utf8')).items ?? null } catch { return null }
}

/**
 * 寫技能的執行紀錄(技能跑完那一步呼叫:/governance-health 的 Phase 5、深度稽核證據驗齊的那一次)。路徑經 governance-runtime-evidence 的
 * 安全解析(只准寫在真實 Git 目錄的 governance-runtime/evidence 底下,拒絕 symlink / hard link)。回傳寫入的檔案路徑。
 */
export async function recordSkillRun({ repoRoot, skill, now = new Date() }) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(skill))) throw new Error(`技能名不合法:${skill}`)
  const { ensureRuntimeEvidenceRoot, prepareRuntimeEvidenceFile } = await import('./governance-runtime-evidence.mjs')
  ensureRuntimeEvidenceRoot({ repoRoot })
  const file = prepareRuntimeEvidenceFile({ repoRoot, relativePath: `${SKILL_RUN_RELATIVE_DIR}/${skill}.json` })
  writeFileSync(file, `${JSON.stringify({ skill, at: now.toISOString() })}\n`, { mode: 0o600 })
  return file
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) {
  const argv = process.argv.slice(2)
  const value = (name) => argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
  if (value('record-verdict') !== undefined) {
    try {
      const row = recordDefenseVerdict({
        repoRoot: process.cwd(), kind: value('record-verdict'), key: value('key'), verdict: value('verdict'), reason: value('reason'), prs: value('prs'), runs: value('runs'),
        git: (args) => { const result = spawnSync('git', args, { encoding: 'utf8' }); return { ok: result.status === 0, stdout: result.stdout || '' } },
        readDoc: () => readWorkflowYaml('ci.yml'),
      })
      console.log(`✓ 已記判定:${row.kind} ${row.key} = ${row.verdict}(定義雜湊 ${row.fingerprint},判定時 HEAD ${row.commit.slice(0, 8)})→ ${DEFENSE_VERDICTS_FILE}`)
      process.exit(0)
    } catch (error) { console.error(`✗ ${error.message}`); process.exit(1) }
  }
  const flag = argv.find((arg) => arg.startsWith('--record-run='))
  if (!flag) { console.error('用法:node scripts/lib/defense-health.mjs --record-run=<技能名>(例:governance-health)|--record-verdict=<ci-cost|zero-catch|overlap> --key=<鍵> --verdict=<keep|merge|retire|move|remind> --reason=<理由> --prs=<n> --runs=<n>'); process.exit(2) }
  recordSkillRun({ repoRoot: process.cwd(), skill: flag.slice('--record-run='.length) })
    .then((file) => console.log(`✓ 已記錄執行:${file}`))
    .catch((error) => { console.error(`✗ 記錄失敗:${error.message}`); process.exit(1) })
}
