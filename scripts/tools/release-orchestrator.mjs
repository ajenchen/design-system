#!/usr/bin/env node
// @takes-over packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「帳本 `packages/design-system/ds-changes.json` 這一版的節寫了 `productAwaiting`(誰在等、依據)→ 合併前把這個 head 的 PR CI 打包的候選(artifact `release-candidate`)給那個產品,產品照它發版要跑的檢查跑過、回報每一格結果,以 `npm run release:candidate` 記成收據(`.git/governance-runtime/product-candidate/`;綁候選 commit 的出貨內容指紋,sha512 照記不當綁定鍵);缺收據、有一格沒過、或驗過的不是要發的內容 → `release:auto` 停在 `AWAITING_PRODUCT_CANDIDATE_VERIFICATION`,不合併不發布。這一節登記了產品回報的待辦卻沒寫 `productAwaiting` → 停下要人寫明有在等或 `none` 加理由。擁有者明確要求的附加驗證,不是第六步:沒有產品在等的版本不擋任何事(分界、綁定理由與擁有者原話見 `infra/governance/release-workflow.json` 的 `productCandidateVerification`)。」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「帳本 `packages/design-system/ds-changes.json` 這一版的節寫了 `productAwaiting`(誰在等、依據)」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「以 `npm run release:candidate` 記成收據(`.git/governance-runtime/product-candidate/`;綁候選 commit 的出貨內容指紋,sha512 照記不當綁定鍵);缺收據、有一格沒過、或驗過的不是要發的內容 → `release:auto` 停在 `AWAITING_PRODUCT_CANDIDATE_VERIFICATION`,不合併不發布。這一節登記了產品回報的待辦卻沒寫 `productAwaiting` → 停下要人寫明有在等或 `none` 加理由。擁有者明確要求的附加驗證,不是第六步:沒有產品在等的版本不擋任何事(分界、綁定理由與擁有者原話見 `infra/governance/release-workflow.json` 的 `productCandidateVerification`)。」
// @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「`release:auto` 只合併掃過而且過了的 head,缺就停在 `PUBLIC_TEXT_UNSCANNED`」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「缺 receipt → `release:auto` **停在預覽階段**印 `AWAITING_USER_RELEASE_CONSENT`,不合併不發布」
// @implements infra/governance/release-workflow.json#steps.id=readback.completion 「session-project-folder-synced」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「缺收據、有一格沒過、或驗過的不是要發的內容 → `release:auto` 停在 `AWAITING_PRODUCT_CANDIDATE_VERIFICATION`,不合併不發布」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「這一節登記了產品回報的待辦卻沒寫 `productAwaiting` → 停下要人寫明有在等或 `none` 加理由」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「發布後 session 專案資料夾以兩樹更新同步到發布的 commit(`session-project-folder-synced`);同步不了 `release:status` 紅,也不算完成」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「講的是發版 → 那份同意不算,請他再說一次;判不出講哪件 → 先停並列出原文」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「合併前最後一次讀不到對話紀錄也停」
// @implements infra/governance/release-workflow.json#productCandidateVerification 「ledger-product-awaiting」
// @implements infra/governance/release-workflow.json#steps.id=merge 「product-verification-missing」
// @implements infra/governance/release-workflow.json#steps.id=merge 「public-text-unscanned」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「與發版同意」
// @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「沒清完,`release:auto` 不開整輪」
import { spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { classifyConsentPrompt, loadConsentPolicy, userVoiceOfPrompt } from '../lib/release-consent-language.mjs'
import { SETTLED_NOT_USER, consentHoldsToRule, consentPromptProvenance, consentSessionProvenance, consentWithdrawnAfter, holdRulingWritten, isPromptReference, legacyConsentProvenance, messagesAfterConsent } from '../lib/user-prompt-quotes.mjs'
import { nextConsumerVersion, withdrawnRelease, withdrawnReleaseMessage } from '../lib/consumer-control-plane-policy.mjs'
import { consumerBlocksRelease, consumerMergeMode, requestedConsumersFromEnv, selectReleaseConsumers } from '../lib/release-consumer-selection.mjs'
import { mayContainTestOnlyStory, readerVisibleParserAvailable, readerVisibleStorySource } from '../lib/reader-visible-story.mjs'
import { readReuseEvidence, readReusePlan } from '../lib/ci-round-reuse-github.mjs'
import { classifyFullSuite, expectedCiJobNames, readBaseCiEvidence as readBaseCiEvidenceVia, readRunJobs, runIsFullSuiteGreen, skippableJobs } from '../lib/ci-full-suite.mjs'
import { fullOutputRequested, summarizeReleaseReport, writeFullOutput } from '../lib/output-summary.mjs'
import { DEFENSE_MERGE_STOP, SCHEDULE_NOTICE_ONLY_JOBS, adapterFailureGitDir, defenseMergeStop, mainFolderGitDir, formatDefenseHealthLines, lastSkillRunAcross, newestDeepAuditEvidenceAcross, remoteRepositoryKey, readAdapterFailureLog, readBacklogItems, readDefenseHealth, readLocalHookLatency, readTimingRecords, readMergePointLedger, readRepositoryIaViaGate, readThresholdLedger, readFailureClassCoverage, readHandinFolders, readJobPages, parseCandidateRecord } from '../lib/defense-health.mjs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun } from '../lib/direct-run.mjs'
import { observeBranchProtectionPolicy } from './check-branch-protection.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../lib/git-output-cap.mjs'
import { spawnGitRunner } from '../lib/git-path-at-rev.mjs'
import { settledReadStore, settledReads } from '../lib/settled-github-reads.mjs'
import { RELEASE_SOURCE_PREFIX } from './release-source-coverage.mjs'
import { describeReleaseChannelLag, readReleaseChannelLag, releaseFollowTags, releaseNpmDistTag } from './release-npm-lib.mjs'
import { scheduleDeferralStatus } from '../gates/static/schedule-deferral-gate.mjs'
import { SCHEDULED_RUN_WORKFLOWS } from '../gates/static/scheduled-run-request.mjs'
import { MODE_IDS, RETIRED_MODE_IDS } from '../lib/registry-install-verification.mjs'
import { PUBLIC_REPOSITORY, SCAN_RUNS_API, headVerdict } from './public-push-check.mjs'
import { RELEASE_NOTES_MAX_CHARS, STORY_MOVES_REPO_PATH, productAwaitingProblems, releaseNotesLengthProblem, renderReleaseNotes } from '../../packages/design-system/tools/changes/ledger.mjs'
// npm `files` 的出貨判定住 scripts/lib/npm-shipped-paths.mjs(純函式;夾具那一支也用,不必 import 本主程式),這裡原名轉出
import { npmFilesPatternRegExp, npmShippedPathMatcher } from '../lib/npm-shipped-paths.mjs'
export { npmFilesPatternRegExp, npmShippedPathMatcher }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const WORKFLOW_PATH = resolve(ROOT, 'infra/governance/release-workflow.json')
const GITHUB_DESIRED_PATH = resolve(ROOT, 'infra/governance/desired/github.json')
/** user 發版同意 receipt(2026-09-02 user directive:預覽 → user 確認說「發版」→ 才合併/發布)。 */
// 收據目錄可由環境變數導向:測試必須寫到自己的沙箱,不得碰到真實工作區的同意收據。
// 2026-09-20 實證:hook 測試的 `mktemp -d` 在沙箱失敗回空 → `cd ""` 留在真 repo →
// 測試把 user 真正的同意收據覆寫/刪除了三次。守衛加在測試端,這個 override 是第二道。
/**
 * 收據目錄**每次讀環境變數**,不在模組載入時定案。
 * 先前用 `const` 在載入時定案,於是測試要換沙箱就得動態 `import()` —— 而治理 harness runner
 * 明文禁止動態載入(2026-09-21:我自己的測試因此把整個 harness runner 擋住)。
 * 讀取端本來就該尊重當下的環境,這也比較正確。
 */
const consentDir = () => (process.env.GOVERNANCE_RELEASE_CONSENT_DIR
  ? resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR)
  : gitOwnedPath(ROOT, '.git/governance-runtime/release-consent'))

/**
 * `.git/…` 這種收據路徑實際在哪(BL-765,2026-12-22)。git worktree 裡 `.git` 是一個檔(內容 `gitdir: <真的 git 目錄>`),不是資料夾:
 * 直接接在 ROOT 後面 mkdir 會 ENOTDIR —— user 在 worktree 說「發版」就記不下來。`.git` 是檔 → 換成它指的那個目錄
 *(= `git rev-parse --absolute-git-dir`,與 governance-runtime-evidence.mjs 同一個位置);一般 clone 照舊。
 */
export function gitOwnedPath(root, path) {
  const dotGit = resolve(root, '.git')
  const inside = String(path).replace(/^\.git\//u, '')
  if (inside === path || !lstatSync(dotGit, { throwIfNoEntry: false })?.isFile()) return resolve(root, path)
  const pointer = /^gitdir:\s*(.+?)\s*$/mu.exec(readFileSync(dotGit, 'utf8'))?.[1]
  invariant(pointer, `RELEASE_GIT_DIRECTORY_UNREADABLE:${dotGit} 沒有 gitdir 那一行`)
  return resolve(root, pointer, inside)
}

/**
 * 2026-09-20:同意改綁**分支**(= 該 PR),不再綁單一 commit。
 *
 * 為什麼改:receipt 原本以 `<headSha>.json` 命名、按當前 commit 查,於是**任何新 commit 都讓它失效**——
 * 而發版流程必然會產生新 commit(版號 bump 是必要步驟,CI 紅了修一次又一版)。結果 2026-09-19 那次
 * user 為同一份工作說了六次「發版」,每次都照做,每次又被我自己的機制作廢。user 原話:
 * 「我他媽已經說發版一百次了,你他媽到底是要我說幾次?」——**那不是 user 沒授權,是機制設計錯了**。
 *
 * 綁分支才對得上 user 實際看的東西:預覽連結是 `deploy-preview-<PR>--…`,**本來就是每個 PR 一條**,
 * 而 canonical 是 1 chat = 1 branch = 1 PR(M28)。user 看的是那條預覽、同意的是那份工作。
 *
 * 2026-09-02 那道防線**完整保留**,而且多了一層:
 *   - 換分支(= 換一份工作)→ 沒有 receipt → 照樣停在 `AWAITING_USER_RELEASE_CONSENT`。那次事故就是這格。
 *   - 同意之後**預覽看得見的東西又變了**(`packages/<pkg>/src/**` 的 ts/tsx/js/jsx/css)→ 視為失效,要重新同意。
 *     user 同意的是他看過的那個畫面;畫面變了就不算他看過。
 *   - 只有版號、腳本、CI、治理文件變動 → 不重問(那些不進 bundle,預覽長得一模一樣)。
 *   - 合併前仍然必須 required CI 全綠(pr-checks 步驟),所以「後來推壞」由 CI 擋,不是靠再問 user 一次。
 *   - 否定詞(不要發版/先不要)仍然刪 receipt;仍然要 user 逐字原話。
 *   - main 上不直接落地 current.json:只記「待綁定」(pending.json,本身不覆蓋任何內容),release:auto 讀到唯一 PR 時
 *     綁到**同意當下那條預覽顯示的那一版**(BL-228,見 writePendingReleaseConsent);那時這份工作還沒有成功的預覽
 *     → 綁說話當下 main 的內容(BL-458 規格核對必修 2)。
 */
const consentFileName = (branch) => `branch__${String(branch).replace(/[^A-Za-z0-9._-]/g, '_')}.json`

/**
 * 純函式:這份 receipt 能不能覆蓋當前 head。抽出來讓判定表可以驗,不必碰檔案系統。
 * v3 內容變了的那一格交給 consentReviewCoverage(reviewSinceConsent = reviewSinceConsent() 的結果;BL-458)。
 */
export function consentCoversHead({ receipt, branch, headSha, productFilesChanged = false, currentProductDigest = null, reviewSinceConsent = null } = {}) {
  if (!receipt) return { ok: false, reason: '沒有發版同意 receipt' }
  if (typeof receipt.quote !== 'string' || !receipt.quote.trim()) return { ok: false, reason: 'receipt 缺 user 逐字原話' }
  // 讀取端重判原話(與落地 writeReleaseConsent、待綁定 bindPendingReleaseConsent 同一支判準;BL-458 規格核對必修 3):
  // 收據是磁碟上的檔,判準只認 user 的字、不認檔案存在。判準修過之後(例 BL-455 把「還要多久才能發版」改判問句),
  // 修之前誤記的收據不得繼續覆蓋 —— 不重判的話,舊判準寫下的檔會一直替 user 同意下去。
  const said = classifyConsentPrompt(userVoiceOfPrompt(receipt.quote))
  if (said.verdict !== 'consent') {
    return { ok: false, reason: `收據的原話「${receipt.quote.trim().slice(0, 60)}」照現行判準不構成發版同意(判為 ${said.verdict}:${said.reason})—— 不覆蓋;要發版請直接說「發版」` }
  }
  // 2026-12-18(排程提示含「發版」被 hook 記成同意):hook 記的收據要對過對話紀錄、確認那一則是 user 本人打的字才算(consentProvenanceGate)。
  const provenance = consentProvenanceGate(receipt)
  if (!provenance.ok) return provenance
  // schemaVersion 3(2026-09-20 第二次修正):綁**使用者看過的產品內容**,不綁 commit、不綁分支。
  if (receipt.schemaVersion === 3) {
    if (!receipt.productDigest) return { ok: false, reason: 'v3 receipt 缺產品內容指紋' }
    if (!currentProductDigest) return { ok: false, reason: '算不出當前產品內容指紋(保守視為不覆蓋)' }
    return receipt.productDigest === currentProductDigest
      ? { ok: true, reason: '使用者看過的產品內容未變(跨分支、跨 commit 都算數)' }
      : consentReviewCoverage(reviewSinceConsent)
  }
  // 舊格式(綁 commit)仍然認,但只認它自己那一個 commit。
  if (receipt.schemaVersion === 1 && !receipt.consentedHeadSha) {
    return receipt.headSha === headSha
      ? { ok: true, reason: '舊格式 receipt(綁 commit)且 head 未變' }
      : { ok: false, reason: '舊格式 receipt(綁 commit),head 已變' }
  }
  if (!branch || receipt.branch !== branch) return { ok: false, reason: `receipt 屬於分支「${receipt.branch}」,當前是「${branch}」` }
  if (receipt.consentedHeadSha === headSha) return { ok: true, reason: 'head 與同意當下相同' }
  if (productFilesChanged) {
    return { ok: false, reason: '同意之後預覽看得見的內容又變了(packages/<pkg>/src 的 ts/tsx/js/jsx/css),需要重新確認' }
  }
  return { ok: true, reason: '同分支;同意之後只動了不進 bundle 的東西(版號 / 腳本 / 治理),預覽未變' }
}

/**
 * ── 同意之後內容變了:從同意那一版起算成品頁,0 項才不用重新確認(BL-458,2026-12-12 第三次修正)──────────────────────
 * user 2026-12-12 逐字:「有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版」
 * 「但我事先說好且最終也確認沒有任何要待我確認的圖，那要可以直接發吧？」「發版閘改成我原話預期的樣子」。
 * 原話說的「成品頁」就是成品頁那一支(scripts/gates/static/user-review-page.mjs)算出來的頁:候選扣掉帳本既有的排除理由,
 * 剩下的才上頁 —— 那些排除理由本來就決定成品頁上不上,user 一直照這個在看頁。所以這裡不另寫第二份「看過沒」的判斷,
 * 而是用同一支算「同意那一版 → 現在」的成品頁(base = 同意那一版,排除理由的比對對象也是它):
 *   decided       = user 之後看過成品的 seen 原話,日期晚於改到該檔的最後一個 commit;
 *   spec-restored / docs-only / text-only 照該支的驗法;
 *   imperceptible = 同機量測裡要有同意那一版的建置才算;平常沒有這份量測 → 那一項上頁(沒有量測 → 上頁)。
 * 「同意那一版」= receipt.consentedHeadSha:說「發版」當下那條預覽顯示的 commit;在 main 上說、那時這份工作還沒有成功的預覽
 * → 說話當下 main 的內容(bindPendingReleaseConsent)。
 * 改前:產品內容指紋一變就整份失效(M37 代理:「指紋變了」≠「頁上有東西」)。改後:指紋相同照舊;不同時判那一頁:
 * 本函式只判那支算完的結果(純函式,判定表在 scripts/tests/test-release-consent.mjs 第 12 段 12a):
 *   - 沒算 / 算不出(整支沒跑完、git 讀不到 commit、輸出壞了;沒有同機量測不在這格 —— 那只讓 imperceptible 那一項上頁)→ 不覆蓋
 *   - 「要你看」非 0 → 不覆蓋,逐項列名字
 *   - 「你答過、但還沒看過成品」(已定案、下一版做)非 0 → 不覆蓋:那一項 user 答過問題,但沒看過改動後的畫面
 *   - 「要你決定」非 0 → 不覆蓋。把決策題算進這道閘本身就比 user 原話(只講圖)嚴 —— **AI 推導**,不是 user 原話;
 *     理由:成品頁本來就把待決題一起放上去給 user 答。
 *     算哪些題(BL-540 第 3 點,**發版閘的工程判斷,AI 定案,不是 user 的要求**):目標是這一版的 + 沒標目標版本的;目標是別版的不算
 *    (user-review-page.mjs decisionsByVersion → --json 的 decisions;目標版本 = 這一版帳本條目 reviewPage asked 指到 → 這一版,
 *     其餘照待辦那一項排程欄的「排 版號」,scripts/lib/schedule-deferral.mjs scheduledVersionLabel;標題寫的版號不算)。
 *     理由:(1) 同意綁的是 user 看過的產品內容(packages/design-system/ds-canonical/skills/standard-release/SKILL.md 1.5),
 *     別版的題還沒做進這一版,答不答都不改這一版出去的內容;(2) 別版的題照它那一版的時程問 —— 167 的 BL-507 有 user 原話
 *     「167的問題在167那邊研究查證並最佳化到極致再來問我」,算進 165 的閘等於逼 user 提早答;(3) 沒標目標版本的不知道屬哪一版,
 *     量不到不當成別版 → 照舊擋(M37);排程欄補上「排 版號」才放行。改前(到 0.1.0-beta.165)算的是整份待辦正本,165 的閘因此算進 BL-507。
 *   - 三類都是 0 → 覆蓋
 * 「一份同意 = 一次 final release」不在這裡判,照舊由 readReleaseConsent 對線上實況算(覆蓋了也一樣擋)。
 */
export function consentReviewCoverage(review) {
  const changed = '預覽看得見的內容在你說「發版」之後變了'
  if (!review || typeof review !== 'object') {
    return { ok: false, reason: `${changed},而且沒有算出從同意那一版起算的成品頁 —— 算不出不當成 0 項,需要重新確認` }
  }
  if (typeof review.problem === 'string' && review.problem.trim()) {
    return { ok: false, reason: `${changed},算不出同意當下那一版之後的成品頁候選(${review.problem})—— 算不出不當成看過,需要重新確認` }
  }
  const lists = [review.look, review.decide, review.settled]
  if (!lists.every((list) => Array.isArray(list) && list.every((name) => typeof name === 'string' && name.trim()))) {
    return { ok: false, reason: `${changed},檢視頁判定的結果形狀不對(要有 look / decide / settled 三份名字清單)—— 需要重新確認` }
  }
  const [look, decide, settled] = lists
  if (look.length || decide.length || settled.length) {
    const parts = []
    if (look.length) parts.push(`要你看 ${look.length} 項:${look.join('、')}`)
    if (decide.length) parts.push(`要你決定 ${decide.length} 項:${decide.join('、')}`)
    if (settled.length) parts.push(`你答過、但還沒看過成品 ${settled.length} 項:${settled.join('、')}`)
    return { ok: false, reason: `${changed},其中還有你沒確認過的 —— ${parts.join(';')}`, pending: { look, decide, settled } }
  }
  return { ok: true, reason: `${changed},但從同意那一版起算的成品頁是 0 項:每一處改動都有機器驗得過的排除理由(你看過成品 / 量得出肉眼看不出 / 照舊規則修回 / 只改說明或註解),要你看 0 項、要你決定 0 項` }
}

/** 檢視頁判定(同一支算法)與它讀同機量測的預設位置:`--measure --out=<git 共用目錄>/governance-runtime/review-page/same-machine`。 */
const REVIEW_PAGE_SCRIPT = resolve(ROOT, 'scripts/gates/static/user-review-page.mjs')
export const REVIEW_SAME_MACHINE_RELATIVE = 'governance-runtime/review-page/same-machine'
function reviewSameMachineDir() {
  if (process.env.GOVERNANCE_REVIEW_SAME_MACHINE_DIR) return resolve(process.env.GOVERNANCE_REVIEW_SAME_MACHINE_DIR)
  const gitCommon = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { allowFailure: true })
  return gitCommon.ok && gitCommon.stdout.trim() ? join(gitCommon.stdout.trim(), REVIEW_SAME_MACHINE_RELATIVE) : null
}

/**
 * 跑檢視頁判定 `user-review-page.mjs --json --base=<同意當下那一版> --head=<現在>`(子行程:那支 import 本檔的 PRODUCT_VISIBLE,
 * 靜態 import 回去會成環;子行程也保證是同一支 CLI 的同一份判定,不是複製的邏輯)。回 { look, decide, settled }(名字清單)或 { problem }。
 * 同機量測目錄存在才帶 --same-machine;不存在 → imperceptible 驗不過、那一項上頁(量不到不當成看不出)。
 */
export function reviewSinceConsent({ from, to }) {
  if (!/^[a-f0-9]{40}$/.test(from || '')) return { problem: '收據沒有同意當下那一版的 commit(consentedHeadSha)' }
  for (const [label, ref] of [['同意當下那一版', from], ['現在那一版', to]]) {
    const exists = run('git', ['cat-file', '-e', `${ref}^{commit}`], { allowFailure: true })
    if (!exists.ok) return { problem: `git 讀不到${label}的 commit ${String(ref).slice(0, 12)}(本機沒有這顆物件,先 git fetch)` }
  }
  const sameMachine = reviewSameMachineDir()
  const args = [REVIEW_PAGE_SCRIPT, '--json', `--base=${from}`, `--head=${to}`]
  if (sameMachine && existsSync(sameMachine)) args.push(`--same-machine=${sameMachine}`)
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 10 * 60 * 1000 })
  if (result.error || result.status !== 0) {
    const detail = `${result.error?.message ?? ''}${result.stderr ?? ''}`.split('\n').map((line) => line.trim()).filter((line) => line && !/^ERROR: failed to copy trust settings/.test(line)).pop() ?? ''
    return { problem: `檢視頁判定沒跑完(exit ${result.status ?? 'none'}${detail ? `:${detail.slice(0, 200)}` : ''})` }
  }
  let parsed
  try { parsed = JSON.parse(result.stdout) } catch { return { problem: '檢視頁判定的輸出不是 JSON' } }
  if (!Array.isArray(parsed?.items) || !Array.isArray(parsed?.decisions) || !Array.isArray(parsed?.settled)) return { problem: '檢視頁判定的輸出缺 items / decisions / settled' }
  const titled = (id) => (parsed.titles?.[id] ? `${id}「${parsed.titles[id]}」` : id)
  return {
    from, to, sameMachine: Boolean(sameMachine && existsSync(sameMachine)),
    // 名字 = 項目(待辦編號 / 帳本條目 / 候選)+ 涵蓋的候選 + 第一個沒過的理由(讓下一步知道是缺確認、缺量測還是缺登記)
    look: parsed.items.map((item) => {
      const where = item.candidates?.length && !(item.candidates.length === 1 && item.candidates[0] === item.id) ? `(${item.candidates.join('、')})` : ''
      const why = typeof item.reasons?.[0] === 'string' ? `:${item.reasons[0].slice(0, 120)}` : ''
      return `${item.id}${where}${why}`
    }),
    decide: parsed.decisions.map(titled),
    settled: parsed.settled.map(titled),
  }
}

/**
 * 「預覽看得見」的檔案集合:真的會進 Storybook 預覽、使用者在預覽站看得到的那些。
 *
 * 集合本身也曾是代理(M37):原本只寫 `packages/<pkg>/src`,漏掉 `.storybook/`(preview 設定、
 * 佈景、decorator —— 改了畫面一定變)與 `apps/**` 的 stories(`.storybook/main.ts` 的 `stories` 欄位
 * `stories: [...sharedStoryGlobs, '../apps/**\/*.stories.@(tsx|mdx)']` 明確把它們納入)。
 * 漏掉就會出現「畫面明明變了卻不重問」—— 那是 2026-09-02 事故那一格的破口。
 * test-only 範例不算預覽看得見的內容(BL-097):集合以檔案為單位,story 檔再由下面的 productContentDigest
 *(`reader-visible-stories-v1`)剝掉標 `tags: ['test-only']` 的量測範例;skills/standard-release/SKILL.md 1.5 說的「可見集合」是這兩層合起來。
 */
export const PRODUCT_VISIBLE = [
  /^packages\/[^/]+\/src\/.*\.(tsx?|jsx?|css|mdx)$/,
  /^\.storybook\/.*\.(tsx?|jsx?|css|mdx)$/,
  /^apps\/.*\.stories\.(tsx?|mdx)$/,
  // 2026-09-27(待辦總帳 C6):`packages/storybook-config` 沒有 src/ 目錄 —— preview.tsx(decorator / 佈景 /
  // 全域參數)、addons-preset.ts 與 addons/ds-devmode/**(preset / preview / manager)直接住在套件根,
  // `.storybook/main.ts` 與 `.storybook/preview.tsx` 都是從 `@qijenchen/storybook-config/{preset,preview}`
  // 匯入的;改了它們預覽一定變,第一條 `packages/<pkg>/src` 卻抓不到 —— 跟 2026-09-20 漏 `.storybook/`
  // 是同一種破口。dist/ 與 node_modules/ 是建置產物,不算。
  /^packages\/storybook-config\/(?!dist\/|node_modules\/).*\.(tsx?|jsx?|cjs|css|mdx)$/,
]

/**
 * 使用者看到的**產品內容**指紋(不是 commit,不是分支)。
 *
 * 2026-09-20 第二次修正的核心。第一次我把同意從「綁 commit」改成「綁分支」——
 * 然後立刻開了新分支,又跟使用者要一次同意。**根因不是綁什麼,是我拿自己切工作的單位
 * (commit → 分支 → 下一條分支)當成使用者的授權單位**,每切一次就憑空生出一道新的核准要求。
 * 使用者原話:「你他媽我從頭到尾就這樣要求,也沒有新增任何設計需求?你他媽到底是要我說發版說到何時?」
 *
 * 使用者實際授權的是「我看過的這份產品可以發」。所以綁那個:把預覽看得見的檔案內容做成指紋。
 * 內容一樣 → 他看過的東西沒變 → 同意仍然成立,**不管我在哪條分支、疊了幾個 commit**。
 * 內容變了 → 變了的那幾處他沒看過 → 要重新確認(2026-09-02 那次事故要保護的正是這個性質);2026-12-12 第三次修正(BL-458):
 * 從同意那一版起算的成品頁(扣掉帳本既有的排除理由)要你看、要你決定都是 0 項才不用重新確認,判定 = consentReviewCoverage。
 *
 * 用 blob sha 而不是逐檔讀內容:git 已經算好了,428 個檔約 30ms。
 *
 * **story 檔只算讀者看得到的部分**(BL-097,2026-12-03,algorithm `reader-visible-stories-v1`):
 * 標 `tags: ['test-only']` 的量測範例不在預覽站側欄、也不進 Autodocs(packages/storybook-config/preview.tsx#sharedParameters、
 * addons/ds-devmode/manager.tsx:23),只給閘直接開網址量。改它不改變 user 看到的東西,不該讓同意失效
 *(2026-11-30 PR #182 實例;user 逐字:「但是那個東西按照工作流程你本來就不會給我看吧？因為那個判斷不是要給我看的？」)。
 * 檔裡有 test-only story 的,改算 scripts/lib/reader-visible-story.mjs 剝掉 test-only story 與只被它們用到的
 * 場景函式 / import 之後的原始碼;沒有的照舊用 blob sha(逐位元與改前相同)。整檔都是 test-only(meta 標)→ 不算。
 * `readerVisibleStories: false` = 改前的算法(blob-v1),只給改前落地、沒有 productDigestAlgorithm 的收據比對用。
 */
export const PRODUCT_DIGEST_ALGORITHM = 'reader-visible-stories-v1'
const STORY_FILE = /\.stories\.(tsx?|jsx?)$/

export function productContentDigest(ref = 'HEAD', { readerVisibleStories = true } = {}) {
  const listed = run('git', ['ls-tree', '-r', '-z', ref], { allowFailure: true })
  if (!listed.ok || typeof listed.stdout !== 'string') return null
  const entries = []
  for (const line of listed.stdout.split('\0')) { // -z:中文檔名原樣輸出;不加的話外面多一層引號,路徑一條都對不上
    // `<mode> blob <sha>\t<path>`
    const tab = line.indexOf('\t')
    if (tab < 0) continue
    const path = line.slice(tab + 1)
    if (!PRODUCT_VISIBLE.some((re) => re.test(path))) continue
    const sha = line.slice(0, tab).split(/\s+/)[2]
    if (!sha) continue
    entries.push({ sha, path })
  }
  let stories = new Map()
  if (readerVisibleStories) {
    stories = readGitBlobs([...new Set(entries.filter(({ path }) => STORY_FILE.test(path)).map(({ sha }) => sha))])
    if (!stories) return null
    // 解析器載不到就算不出「讀者看得到的部分」—— 回 null(算不出指紋),不默默退回整檔 blob(兩台機器會算出不同指紋)。
    if ([...stories.values()].some(mayContainTestOnlyStory) && !readerVisibleParserAvailable()) return null
  }
  const rows = []
  for (const { sha, path } of entries) {
    const text = stories.get(sha)
    if (text !== undefined && mayContainTestOnlyStory(text)) {
      const visible = readerVisibleStorySource(text, path)
      if (visible?.hidden) continue
      if (visible) {
        rows.push(`${createHash('sha256').update(visible.source).digest('hex')} ${path}#reader-visible`)
        continue
      }
    }
    rows.push(`${sha} ${path}`)
  }
  // 空集合不得當成有效指紋 —— 空字串的 sha256 在任何兩次比較都會「相符」,
  // 那是假性通過(2026-09-20 我第一版的 pathspec glob 沒命中,對照組因此兩邊都空而假性相符)。
  if (rows.length === 0) return null
  return createHash('sha256').update(rows.sort().join('\n')).digest('hex')
}

/** 一次讀多個 blob(`git cat-file --batch`);讀不到任何一個 → null。 */
function readGitBlobs(shas) {
  const blobs = new Map()
  if (shas.length === 0) return blobs
  const result = spawnSync('git', ['cat-file', '--batch'], {
    cwd: ROOT, input: `${shas.join('\n')}\n`, maxBuffer: GIT_OUTPUT_MAX_BYTES, stdio: ['pipe', 'pipe', 'pipe'],
  })
  if (result.error || result.status !== 0 || !Buffer.isBuffer(result.stdout)) return null
  const out = result.stdout
  let offset = 0
  for (const sha of shas) {
    const newline = out.indexOf(0x0a, offset)
    if (newline < 0) return null
    const [gotSha, type, size] = out.subarray(offset, newline).toString('utf8').split(' ')
    if (gotSha !== sha || type !== 'blob' || !/^\d+$/.test(size || '')) return null
    const start = newline + 1
    const end = start + Number(size)
    if (end > out.length) return null
    blobs.set(sha, out.subarray(start, end).toString('utf8'))
    offset = end + 1
  }
  return blobs
}

/**
 * **出貨內容**指紋(BL-224,2026-12-05)—— 版號檢查(readVersionBump / classifyVersionBump)專用,**不是**發版同意的單位。
 *
 * 版號檢查要保證的性質:「這次要發的內容,用的是一個還沒發布過的版號」。「要發的內容」= npm 三包會收到的檔
 *(infra/governance/release-workflow.json automation.packages,各包 package.json 的 `files`)。原本拿 productContentDigest
 *(預覽看得見的檔)代替它 —— 兩者在「只改出貨、預覽看不見的檔」時分開:spec.md、ds-canonical/**、ds-changes.json、tools/**、
 * product-template/**、@qijenchen/governance 的 bin / canonical / src 都隨 npm 出貨,卻不在 PRODUCT_VISIBLE 裡,
 * 於是只改它們、版號沒升 → 判「只改治理,不必升版號」放行合併,合併後 publish 才判 stale-version(M37:代理量)。
 *
 * 集合 = PRODUCT_VISIBLE ∪ 各包 `files` 選中的檔(git 樹上的;dist/ 是建置產物、不在樹上,它的輸入 —— DS 的 src、
 * storybook-config 的原始碼 —— 已由上面兩者涵蓋)。保留 PRODUCT_VISIBLE 是為了**不比改前寬鬆**:預覽看得見的檔改了照樣要升版號;
 * 也因此逐檔用 blob sha、不剝 test-only story(DS src 的 story 檔本來就隨 npm 出貨)。結果比改前的指紋細:這個指紋相同 ⇒ 改前的也相同。
 * 各包的 `files` 從**同一個 ref** 讀:那一版的出貨清單描述那一版。任一包的 package.json 讀不到、`files` 寫法超出 npmShippedPathMatcher(scripts/lib/npm-shipped-paths.mjs)的判讀範圍 → null
 *(算不出指紋 = digest-unavailable,不當成相同)。
 */
export const RELEASE_CONTENT_DIGEST_ALGORITHM = 'npm-files-or-preview-v1'
const PACKAGE_MANIFEST_PATH = /^packages\/[^/]+\/package\.json$/
let releasePackageNamesCache = null
function releasePackageNames() {
  if (!releasePackageNamesCache) releasePackageNamesCache = Object.freeze([...(loadReleaseWorkflow().automation?.packages ?? [])])
  return releasePackageNamesCache
}

export function releaseContentDigest(ref = 'HEAD', { packageNames = releasePackageNames() } = {}) {
  if (!Array.isArray(packageNames) || packageNames.length === 0) return null
  const listed = run('git', ['ls-tree', '-r', '-z', ref], { allowFailure: true })
  if (!listed.ok || typeof listed.stdout !== 'string') return null
  const entries = []
  for (const line of listed.stdout.split('\0')) { // -z:中文檔名原樣輸出;不加的話外面多一層引號,路徑一條都對不上
    const tab = line.indexOf('\t')
    if (tab < 0) continue
    const [, type, sha] = line.slice(0, tab).split(/\s+/)
    if (type === 'blob' && sha) entries.push({ sha, path: line.slice(tab + 1) })
  }
  const manifests = entries.filter(({ path }) => PACKAGE_MANIFEST_PATH.test(path))
  const manifestBlobs = readGitBlobs([...new Set(manifests.map(({ sha }) => sha))])
  if (!manifestBlobs) return null
  const shippers = []
  for (const { sha, path } of manifests) {
    let manifest
    try { manifest = JSON.parse(manifestBlobs.get(sha)) } catch { return null }
    if (!packageNames.includes(manifest?.name)) continue
    const ships = npmShippedPathMatcher(manifest.files)
    if (!ships) return null
    shippers.push({ prefix: `${dirname(path)}/`, ships })
  }
  // 每一包都要找得到(找不到 = 讀錯了樹或清單,不是「那包沒改」)
  if (shippers.length !== new Set(packageNames).size) return null
  const rows = []
  for (const { sha, path } of entries) {
    const shipped = shippers.some(({ prefix, ships }) => path.startsWith(prefix) && ships(path.slice(prefix.length)))
    if (shipped || PRODUCT_VISIBLE.some((re) => re.test(path))) rows.push(`${sha} ${path}`)
  }
  if (rows.length === 0) return null
  return createHash('sha256').update(`${RELEASE_CONTENT_DIGEST_ALGORITHM}\n${rows.sort().join('\n')}`).digest('hex')
}

/** 兩個 commit 之間有沒有動到「預覽看得見」的檔。讀不到 git → true(保守:當成變了,要求重新同意)。 */
export function productVisibleFilesChanged(fromSha, toSha) {
  if (!fromSha || !toSha || fromSha === toSha) return false
  // `run()` 回的是 { ok, stdout, stderr },**沒有 `status`** —— 先前寫成 `diff.status !== 0`,
  // `undefined !== 0` 恆為真,於是這支從第一天起永遠回「變了」,整個「同分支不必重講」形同虛設。
  // 2026-09-20 實測:同意落地後只 bump 版號(零個 packages/<pkg>/src 檔),仍被判要重新同意。
  const diff = run('git', ['diff', '--name-only', '-z', `${fromSha}...${toSha}`], { allowFailure: true })
  if (!diff.ok || typeof diff.stdout !== 'string') return true
  return diff.stdout.split('\0').some((f) => PRODUCT_VISIBLE.some((re) => re.test(f)))
}

/** v3 同意只有一份「當前有效」,因為使用者一次授權一份工作。撤回 = 刪掉它。 */
const CURRENT_CONSENT_FILE = 'current.json'

export function readReleaseConsent({ branch, headSha, releaseLookup = null, reviewLookup = null, gaps = null, provenanceFor = receiptPromptProvenance } = {}) {
  // 2026-12-18:暫存的同意(settleConsentCandidates)在這裡只判不寫 —— release:status 唯讀;真的轉正 / 丟掉由 release:auto 每一輪開頭做
  //(executeAutomaticRelease)。判定結果照實說出來(stderr,理由同下方 verdicts),也進 gaps。
  const settled = settleConsentCandidates({ provenanceFor, dryRun: true })
  const settledLines = describeSettledConsent(settled)
  for (const line of settledLines) console.error(`   (${line})`)
  // 「這份授權已經完成過一次發布嗎」是要保證的性質,而它只能由**線上有沒有那個 release**
  // 回答。把那個查詢做成可注入的相依:預設走線上,測試才餵得出三面對照組
  //(有 release → 授權用掉了;明確沒有 → 那次被中斷,同一份授權還能續;**讀不到 → 保守當用掉**)。
  // 注入點回的是**三值狀態**(true / false / null),fail-closed 的組合留在這裡
  //(countsAsPublishedFromState)—— 2026-09-22 稽核抓到前一版的注入點回 boolean,
  // 「讀不到」那一面在測試裡根本表達不出來,第三面與第一面是同一格。
  const lookupState = releaseLookup
    || (version => releasePublishedState(releaseRepository(), `v${version}`))
  const countsAsPublished = (version) => countsAsPublishedFromState(lookupState(version))
  const verdicts = []
  // v3 優先:綁產品內容,跨分支成立
  const currentFile = resolve(consentDir(), CURRENT_CONSENT_FILE)
  if (existsSync(currentFile) && !settled.retracted.some((item) => item.target === 'current')) {
    try {
      const receipt = JSON.parse(readFileSync(currentFile, 'utf8'))
      // 判定吃的是**遠端 PR head**,本機不一定有那顆物件(沒 fetch 過就 ls-tree 失敗)。
      // 退回本機 HEAD 是安全的:真的分叉時,merge 那一步的 exact-head CAS 會擋下來,
      // 不該在這裡用「本機沒這顆 commit」誤判成「user 的同意失效」而叫他再講一次。
      // 收據用哪一版算法算指紋,就用同一版重算(BL-097 之前落地的收據沒有 productDigestAlgorithm = 整檔 blob 算法)。
      const options = { readerVisibleStories: receipt.productDigestAlgorithm === PRODUCT_DIGEST_ALGORITHM }
      let digestRef = headSha || 'HEAD'
      let digest = productContentDigest(digestRef, options)
      if (!digest && digestRef !== 'HEAD') { digestRef = 'HEAD'; digest = productContentDigest('HEAD', options) }
      // BL-458:內容變了才算「同意當下那一版 → 現在」的成品頁候選(檢視頁同一支算法;判定 = consentReviewCoverage)
      const review = receipt.schemaVersion === 3 && receipt.productDigest && digest && receipt.productDigest !== digest
        ? (reviewLookup || reviewSinceConsent)({ from: receipt.consentedHeadSha, to: digestRef })
        : null
      const verdict = consentCoversHead({ receipt, branch, headSha, currentProductDigest: digest, reviewSinceConsent: review })
      // **用過的授權不能再覆蓋新工作**(2026-09-21 稽核:磁碟上那份同意已經用於 beta.140,
      // 卻仍讓後續完全不同的工作直接合併,等於「一份同意一次發布」只擋 publish、不擋 merge)。
      // 舊收據(2026-09-21 之前)沒有 authorizationId,帳本存在收據自己的 `releases` 欄位。
      // 遷移:那些版本仍算已消耗,不能因為換了記帳方式就憑空復活一份用過的同意。
      // 「記了帳」不等於「真的發出去了」(2026-09-21 實測:帳本寫著 beta.141,而線上
      // 既沒有 release、npm 上也沒有東西 —— 那次發布被中斷了)。若照帳本算,一次失敗的
      // 嘗試就燒掉一份發版授權、使用者得再說一次「發版」,正是 2026-09-20 要修掉的那件事。
      // 所以每一筆都拿去對線上實況,只有真的存在 release 的才算消耗掉一次。
      const spent = (receipt.authorizationId
        ? consentReleaseLedger(receipt.authorizationId)
        : (Array.isArray(receipt.releases) ? receipt.releases : []))
        .filter(version => countsAsPublished(version))
      if (verdict.ok && spent.length) {
        verdicts.push(`這份同意已經用在 ${spent.join(' / ')} 上了;要再發一次請重新看過預覽後說「發版」`)
      } else if (verdict.ok) {
        return { ...receipt, coverage: verdict.reason }
      } else {
        verdicts.push(verdict.reason)
      }
    } catch { /* 壞檔視同沒有 */ }
  }
  if (branch) {
    const file = resolve(consentDir(), consentFileName(branch))
    if (existsSync(file)) {
      try {
        const receipt = JSON.parse(readFileSync(file, 'utf8'))
        const changed = productVisibleFilesChanged(receipt?.consentedHeadSha, headSha)
        const verdict = consentCoversHead({ receipt, branch, headSha, productFilesChanged: changed })
        if (verdict.ok) return { ...receipt, coverage: verdict.reason }
        verdicts.push(oldLocationReason(file, receipt) ?? verdict.reason)
      } catch { /* 壞檔視同沒有 */ }
    }
  }
  // 舊格式相容:`<headSha>.json`
  if (/^[a-f0-9]{40}$/.test(headSha || '')) {
    const legacy = resolve(consentDir(), `${headSha}.json`)
    if (existsSync(legacy)) {
      try {
        const receipt = JSON.parse(readFileSync(legacy, 'utf8'))
        if (consentCoversHead({ receipt, branch, headSha }).ok) return { ...receipt, coverage: '舊格式 receipt' }
        const reason = oldLocationReason(legacy, receipt)
        if (reason) verdicts.push(reason)
      } catch { /* 同上 */ }
    }
  }
  // 走 stderr,不是 stdout:`release:status --json` 的 stdout 是**機器介面**,
  // 混一行人話進去整份 JSON 就不可解析了。2026-09-21 實測代價:我掛的第 5 步監看
  // 因此 30 分鐘零事件 —— 而「零事件」看起來跟「沒有變化」一模一樣,正是本輪一直在修的
  // 那件事(沒觀察到 ≠ 沒發生)。人看得到的診斷照樣印,只是換條管線。
  const pending = readPendingReleaseConsent()
  if (pending) {
    verdicts.push(`有一份在 main 上記下、還沒綁定的同意(${pending.recordedAt});release:auto 讀到這份工作唯一的 PR 時,會綁到你說「發版」當下那條預覽顯示的那一版(那時還沒有預覽 → 說話當下 main 的內容)`)
  }
  if (verdicts.length) console.error(`   (發版同意不適用:${verdicts.join(';')})`)
  if (Array.isArray(gaps)) gaps.push(...verdicts, ...settledLines)
  return null
}

/**
 * 舊位置的收據(branch__<分支>.json、<headSha>.json)沒對過來源時的訊息(0.1.0-beta.168 包 consentrel,協調者追加 2):照實說。
 * consentProvenanceGate 對舊版 hook 收據說「release:auto 每一輪開頭拿原話…對一次」,但 settleConsentCandidates 只核對 current.json /
 * pending.json,舊位置的收據永遠不會被對 —— 那句話用在這裡不實。判定不變(照舊不算),只改說法;來源對過的收據回 null(照原本的理由)。
 */
function oldLocationReason(file, receipt) {
  if (consentProvenanceGate(receipt).ok) return null
  return `舊位置的收據(${basename(file)})不會再被核對來源(release:auto 只核對 current.json / pending.json),不算數。${manualConsentLandingHint(receipt)}`
}

/**
 * 同意收據的**出處**。
 *
 * `hook-user-prompt` = UserPromptSubmit hook 攔到的、user 當場打進對話的那一句;
 * `manual-agent`     = agent 自己跑 `npm run release:consent -- --quote "<user 原話>" --session-id <session 編號>` 落地的(⑤ 起也要對過紀錄)。
 *
 * **2026-09-21 分開的理由**:兩條路以前都寫死 `manual`,收據上看不出是哪一條 ——
 * 而這兩條的可信度天差地遠:前者是 user 真的打了那些字,後者是 agent **宣稱** user 說過。
 * M36(a) 管的正是這件事(「禁把自己的推論寫成 user 的決定」),但收據本身沒有記下這個差別,
 * 於是 14 筆收據裡有 10 筆是 agent 寫的,而磁碟上看起來跟 user 親手打的一模一樣。
 * 判準兩條路共用(同一支 classifyConsentPrompt),分開的只是**出處紀錄**。
 */
export const CONSENT_SOURCES = Object.freeze(['hook-user-prompt', 'manual-agent'])

/** 未指明一律降級成可信度較低的那一種 —— 不得把 agent 落地冒充成 user 親手打的。 */
export function consentSource(source) {
  return CONSENT_SOURCES.includes(source) ? source : 'manual-agent'
}

/**
 * ── 發版同意的來源核對(2026-12-18;M37:UserPromptSubmit 的 prompt ≠ user 打的字)──────────────────────────────────────
 * 事故:協調者用排程(CronCreate)設定巡檢,提示文字的清單裡有「發版」兩字;排程觸發時 UserPromptSubmit hook 照樣跑,
 * 把排程提示當成 user 說的話,記下一份待綁定同意(source hook-user-prompt)。hook 的 stdin 沒有來源欄位;來源只寫在對話紀錄
 * prompt_id 那一筆上,而那一筆在 hook 當下還沒寫進檔(實測與判定:scripts/lib/user-prompt-quotes.mjs consentPromptProvenance)。所以:
 *   - hook 記同意時帶 prompt_id / session_id(scripts/run-provider-hook.mjs 轉交)。當下就對得到那一筆 → 照判定直接記或拒;
 *     對不到(平常就是這樣)→ 只寫暫存(candidates/<prompt_id>.json),**不碰 current.json / pending.json**:
 *     暫存蓋不掉 user 已經記下的同意(排程整晚每小時觸發也一樣)。
 *   - release:auto 每一輪開頭跑 settleConsentCandidates:那一筆寫進紀錄了 → 是 user 打的才轉正,不是(排程 / 代理 / 系統)→ 丟掉並說原因;
 *     還對不到 / 讀不到紀錄 → 留著、不算數、說原因。release:status(唯讀)只判不寫(dryRun),一樣說出來。
 *   - hook 記的收據沒有對過(promptProvenance 不是 user)→ consentCoversHead / bindPendingReleaseConsent 不認(fail closed)。
 *   - 舊版 hook(0.1.0-beta.167 以前)寫的收據沒有 prompt_id(規格核對 r1 必修 4:這一版的同意仍由主 repo 的舊 hook 記):
 *     settleConsentCandidates 拿原話 + 記下時間對一次本機紀錄(legacyConsentProvenance)—— 對到 user 打的 → 在收據補上「對過」;
 *     對到排程 / 代理 → 丟掉並說原因;對不到 → 不算,拒收訊息指向協調者可代跑的手動落地(帶編號),**不叫 user 再說一次**。
 *   - agent 手動落地(manual-agent;沒寫 / 寫錯出處也降級成這一種)也要對過紀錄(0.1.0-beta.168 包 consentrel ⑤,BL-466;改前不帶編號就照記,
 *     agent 拿排程提示裡的「發版」跑一次,收據跟 user 說的一樣算數):一律要 --session-id(沒有 → 不記,RELEASE_CONSENT_NO_SESSION 說要加哪個參數、
 *     去哪讀,不叫 user 再說一次);帶 --prompt-id → 同一支 consentPromptProvenance 精確比對(照舊;對到的那一則整則也要是發版同意,
 *     numberedConsentChecks ①;之後 user 沒有再說撤回,同一支 ②);只帶 session → consentSessionProvenance
 *     在那個 session 的紀錄裡依原話找 user 打的那一則(AI 忙時送來的也算;user 那一則整則要是發版同意、之後沒再撤回)。
 *     對到 user → 記並寫明對過;不是 user / 撤回在後 → 不記(NOT_USER);找不到 / 量不到 → 不記(NOT_FOUND,手動落地不寫暫存)。
 *     讀的那一側(consentProvenanceGate)同樣要「對過、是 user」,手動落地沒有核對結果的舊收據不再放行。
 *   - 帶 prompt_id 對到 user 那一則之後的兩道(整則要是同意、之後沒有再撤回;numberedConsentChecks)不看出處標籤(BL-466):
 *     --source 是 CLI 參數、誰都能寫 hook-user-prompt,hook 記的一樣套;source 只留作記錄。
 * 撤回(不要發版)當下生效、不等核對(撤回是保守方向;等核對才生效 = 讀不到紀錄時「不要發版」沒生效),但**確定不是 user 打的就還原**
 * (0.1.0-beta.168 包 consentrel ③):hook 一樣當下讀不到那一則的來源,排程 / 代理 / 別的 session 的提示含「不要自己發版」時,
 * 改前當場刪掉 user 已記下的同意,user 得再說一次「發版」。現在 hook 把 prompt_id / session_id / 原話交給 withdraw:
 *   - 有編號 → current.json / pending.json 不直接刪,搬到 withdrawn/<prompt_id>.json(讀同意只讀 current / pending / candidates,搬走 = 當場生效);
 *     candidates 與舊位置檔(branch__ / <headSha>.json)照舊刪。沒有編號(舊版 hook、手動跑 withdraw)→ 照舊直接刪。
 *   - settleConsentCandidates 每一輪先結算撤回(同一支 consentPromptProvenance,recordedAt = 撤回時間):
 *     not-user(確定是排程 / 代理 / 系統送的)→ 還原(磁碟上已有比撤回時間新的同意就不蓋;之後還有一筆成立或還沒定的撤回也不還原 ——
 *     user 自己後來說的「不要發版」要贏);user → 撤回成立;其他(分不出是誰、字對不上、還沒寫進紀錄、量不到)→ 撤回照舊有效、留著,
 *     超過 CONSENT_CANDIDATE_MAX_WAIT_MS 仍未定 → 撤回成立。只有 not-user 會還原,其餘都偏保守。
 */
export const CONSENT_CANDIDATE_DIR = 'candidates'
// 暫存最多等多久:那一則被別的 UserPromptSubmit hook 擋下時根本不會寫進紀錄,暫存會永遠「還沒對過」、每次讀同意都重讀整份紀錄
export const CONSENT_CANDIDATE_MAX_WAIT_MS = 24 * 60 * 60 * 1000
const candidateDir = () => resolve(consentDir(), CONSENT_CANDIDATE_DIR)
/** 撤回紀錄(③):hook 判撤回時搬走的 current / pending 原內容,等核對來源。 */
export const WITHDRAWN_CONSENT_DIR = 'withdrawn'
const withdrawnDir = () => resolve(consentDir(), WITHDRAWN_CONSENT_DIR)
/** 撤回紀錄檔(檔名排序);讀不懂的照樣列出(record = null),結算時清掉。 */
function withdrawnRecordFiles() {
  const dir = withdrawnDir()
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((name) => name.endsWith('.json')).sort().map((name) => {
    const file = resolve(dir, name)
    try { return { file, record: JSON.parse(readFileSync(file, 'utf8')) } } catch { return { file, record: null } }
  })
}
const restorableFiles = (record) => Object.entries(record?.files && typeof record.files === 'object' ? record.files : {})
  .filter(([target, content]) => ['current', 'pending'].includes(target) && content && typeof content === 'object')

/** 舊版 hook(0.1.0-beta.167 以前)寫的收據:hook 記的、沒有 prompt_id、還沒補上「對過」。 */
export function isLegacyHookReceipt(receipt) {
  return consentSource(receipt?.source) === 'hook-user-prompt' && !receipt?.prompt && receipt?.promptProvenance?.status !== 'user'
}

/** 收據對不上紀錄時給協調者的下一步:代跑手動落地(同一個來源核對,帶那一則的編號),不叫 user 再說一次。 */
export function manualConsentLandingHint(receipt) {
  const quote = String(receipt?.quote ?? '').trim().replace(/"/g, '\\"')
  return `不用請 user 再說一次:協調者在這一版的簽出代跑 npm run release:consent -- --quote "${quote}" --prompt-id <那一則的 promptId> --session-id <session 編號>`
    + '(同一個來源核對,對到 user 打的那一則才記;編號從本機對話紀錄讀;AI 忙時送來的那一則沒有自己的 promptId,帶吸收它的那一回合的 —— 紀錄裡它前面最近一筆帶 promptId 的)'
    + `;${SESSION_ID_WHERE}不知道 promptId 可只帶 --session-id,會在那個 session 的紀錄裡依原話找 user 打的那一則`
}
/** session 編號去哪讀(手動落地的拒收訊息與下一步共用)。 */
const SESSION_ID_WHERE = 'session 編號 = user 說這句話的那個 session 的對話紀錄檔名(Claude Code:~/.claude/projects/<專案資料夾>/<session 編號>.jsonl;hook 收到的 session_id 也是它;Claude Code 的 Bash 指令可直接讀環境變數 CLAUDE_CODE_SESSION_ID,值就是這個編號,子代理讀到的是母 session 的、也就是 user 說話的那一份);'

/** 純函式(只看收據欄位):收據要有「對過紀錄、是 user 打的」才算 —— hook 記的與 agent 手動落地都一樣(⑤ 起手動落地不再豁免)。 */
export function consentProvenanceGate(receipt) {
  if (receipt?.promptProvenance?.status === 'user') return { ok: true, reason: receipt.promptProvenance.reason || '對過對話紀錄:是 user 打的字' }
  if (receipt?.promptProvenance?.status === 'withdrawn') return { ok: false, reason: `這份同意之後被收回了:${receipt.promptProvenance.reason} —— 不覆蓋` }
  if (consentSource(receipt?.source) !== 'hook-user-prompt') {
    return { ok: false, reason: `這份收據是 agent 手動落地的(manual-agent),沒有對過對話紀錄確認是你本人打的字(${receipt?.promptProvenance?.reason || '沒有核對結果;0.1.0-beta.168 起手動落地也要核對'})—— 不覆蓋。${manualConsentLandingHint(receipt)}` }
  }
  if (isLegacyHookReceipt(receipt)) {
    return { ok: false, reason: `這份收據是舊版 hook(0.1.0-beta.167 以前)記的,沒記下是哪一則訊息;release:auto 每一輪開頭拿原話與記下時間對一次本機對話紀錄,還沒對到是你打的那一則 —— 不覆蓋。${manualConsentLandingHint(receipt)}` }
  }
  return { ok: false, reason: `這份收據是 hook 記的,但沒有對過對話紀錄確認是你本人打的字(${receipt?.promptProvenance?.reason || '沒有核對結果'})—— 不覆蓋。${manualConsentLandingHint(receipt)}` }
}

/** 拿收據記下的 prompt_id / session_id 對對話紀錄(預設找本機紀錄;測試注入 lookup)。回 consentPromptProvenance 的結果。 */
export function receiptPromptProvenance(receipt, { transcripts = [], lookup = consentPromptProvenance } = {}) {
  return lookup({ promptId: receipt?.prompt?.promptId, sessionId: receipt?.prompt?.sessionId, quote: receipt?.quote, recordedAt: receipt?.recordedAt, transcripts })
}

/** 舊版 hook 收據對本機紀錄(預設;測試注入)。 */
export function legacyReceiptProvenance(receipt) {
  return legacyConsentProvenance({ quote: receipt?.quote, recordedAt: receipt?.recordedAt })
}

const promptReference = (prompt) => (prompt ? { promptId: String(prompt.promptId ?? ''), sessionId: String(prompt.sessionId ?? '') } : null)

/**
 * 記同意的共用判定:核對是 user → write;對不到 → candidate(只有帶 prompt_id 的才有暫存);不是 user / 沒有編號 → throw(呼叫端照訊息出聲)。
 * 手動落地(⑤):沒有 session 編號 → NO_SESSION;只帶 session → sessionLookup(consentSessionProvenance)依原話找,對不到就不記、不寫暫存。
 */
function provenanceDecision(receipt, { transcripts, provenanceLookup, sessionLookup = consentSessionProvenance, withdrawalLookup = consentWithdrawnAfter, contentLookup = consentSaidBeforeContent }) {
  const manual = consentSource(receipt.source) !== 'hook-user-prompt'
  if (manual) {
    const sessionId = String(receipt.prompt?.sessionId ?? '')
    invariant(/^[A-Za-z0-9_-]{8,128}$/.test(sessionId),
      `RELEASE_CONSENT_NO_SESSION:手動落地要帶 --session-id <user 說這句話的那個 session 編號> —— 不記錄。${SESSION_ID_WHERE}`
      + '帶上後會在那個 session 的紀錄裡依原話找 user 打的那一則(AI 忙時送來的也算),是 user 打的才記;知道那一則的 promptId 可再加 --prompt-id 精確比對。不用請 user 再說一次。')
    if (!receipt.prompt.promptId) {
      const found = sessionLookup({ sessionId, quote: receipt.quote, recordedAt: receipt.recordedAt, transcripts })
      if (found.status === 'user') {
        receipt.prompt = { promptId: String(found.promptId ?? ''), sessionId }
        const stale = contentLookup(receipt, found.at)
        invariant(!stale, `RELEASE_CONSENT_STALE:${found.reason};但${stale?.reason} —— 不記錄`)
        return { action: 'write', promptProvenance: verifiedUserProvenance(found) }
      }
      invariant(!SETTLED_REFUSED.includes(found.status), `RELEASE_CONSENT_NOT_USER:${found.reason} —— 不記錄為同意`)
      invariant(false, `RELEASE_CONSENT_NOT_FOUND:${found.reason} —— 不記錄。原話要逐字取自 user 那一則(可只取一段);或改帶 --prompt-id <那一則的 promptId> 精確比對`)
    }
  }
  const provenance = numberedConsentChecks(receipt, receiptPromptProvenance(receipt, { transcripts, lookup: provenanceLookup }), { transcripts, withdrawalLookup, contentLookup })
  if (provenance.status === 'user') return { action: 'write', promptProvenance: verifiedUserProvenance(provenance) }
  invariant(provenance.status !== 'stale', `RELEASE_CONSENT_STALE:${provenance.reason} —— 不記錄`)
  invariant(provenance.status !== 'no-reference', `RELEASE_CONSENT_NO_REFERENCE:${provenance.reason} —— 不記錄`)
  invariant(!SETTLED_REFUSED.includes(provenance.status), `RELEASE_CONSENT_NOT_USER:${provenance.reason} —— 其中的發版字眼不記錄為同意`)
  return { action: 'candidate', provenance }
}

/** 對過紀錄的結果寫進收據;at = 那一則在紀錄裡的時間(待綁定拿它找「說話當下那條預覽」)。 */
const verifiedUserProvenance = ({ reason, at }) => ({ status: 'user', reason, ...(at ? { at } : {}), verifiedAt: new Date().toISOString() })

/**
 * ③ 那一則是看過這份內容之後說的嗎(BL-698,2026-12-22)。收據綁的是落地當下的產品內容,那一句話可能更早:agent 手動落地拿很久以前那一句
 * 「發版」,或 AI 忙時 user 送來「發版」、輪到 hook 記下時 AI 已經又改了產品 —— 兩種都會把舊話綁到 user 沒看過的新內容。
 * 判法只比內容,不看出處標籤,也不看「記下的時間離說話多近」(兩個都是代理:標籤誰都能填,幾分鐘內照樣可以改完畫面,M37):
 *   說話當下(這條線上時間不晚於那一則的最後一個 commit)就是要綁的那個 commit → 收;不是 → 兩邊算產品內容指紋,相同照收(之後只動了
 *   預覽看不見的東西),不同 → stale;有一邊算不出來 → unmeasured(不放行)。
 * 沒有要綁的 commit(main 上的待綁定沒記到 mainHeadSha)→ 這裡沒有東西可比,由 bindPendingReleaseConsent 綁說話當下那條預覽,沒有預覽就不綁。
 */
export function consentSaidBeforeContent(receipt, saidAt, { digestFor = productContentDigest, commitAt = lastCommitBefore } = {}) {
  const headSha = receipt?.consentedHeadSha || receipt?.mainHeadSha
  if (!headSha) return null
  const said = Date.parse(String(saidAt ?? ''))
  if (!Number.isFinite(said)) return { status: 'unmeasured', reason: '對到的那一則沒有時間,排不出說話之後畫面有沒有變' }
  const seen = commitAt(headSha, new Date(said).toISOString())
  if (seen === headSha) return null
  const [before, now] = [seen ? digestFor(seen) : null, digestFor(headSha)]
  if (!before || !now) return { status: 'unmeasured', reason: `算不出 ${new Date(said).toISOString()} 說話當下的產品內容` }
  return before === now ? null : {
    status: 'stale',
    reason: `那一則是 ${new Date(said).toISOString()} 說的,之後產品內容又變了(當時 ${seen.slice(0, 9)}、現在 ${String(headSha).slice(0, 9)})—— 那句話沒看過現在的預覽,要 user 看過新的預覽之後再說「發版」`,
  }
}

/** 這條線上時間不晚於 at 的最後一個 commit(沒有 / 讀不到 → null)。 */
function lastCommitBefore(headSha, at) {
  const listed = run('git', ['rev-list', '-1', '--first-parent', `--before=${at}`, headSha], { allowFailure: true })
  const sha = listed.ok ? String(listed.stdout).trim() : ''
  return /^[a-f0-9]{40}$/.test(sha) ? sha : null
}

/** 不會再變、讀同意的一方可以丟掉的判定:不是 user 打的三種(SETTLED_NOT_USER),加上「對到了,但之後 user 說了撤回」與「說話之後內容又變了」。 */
const SETTLED_REFUSED = Object.freeze([...SETTLED_NOT_USER, 'withdrawn', 'stale'])

/**
 * 帶 prompt_id 的落地對到 user 打的那一則之後的三道檢查(只帶 session 那條路做同樣三道:①② 在 consentSessionProvenance、③ 在 provenanceDecision)。
 * **不看出處標籤**(BL-466):收據的 source 是 release:consent 的 --source 參數,hook 自己也是用 CLI 帶 --source hook-user-prompt 呼叫,
 * 標籤分不出真假 —— 改前 hook 出處不套這兩道,agent 帶 --source hook-user-prompt 加 user 說「不要發版」那一則的 prompt_id 落地「發版」就照記。
 * 現在所有帶編號的落地都套;source 只留作記錄。hook 的原話就是整則、記下當下還沒有下一則,兩道對 hook 的結果相同
 *(0.1.0-beta.168 包 consentrel 實測:本機 27 份對話紀錄裡 hook 會判成同意的 user 訊息 13 則(不重複),整則重判 0 則改判;
 * 以「記下時間 = 那一則的時間」查之後撤回 25 次 0 次擋下)。
 *   ① 那一則整則要判得出是發版同意(⑤ 同族):consentPromptProvenance 認「user 打的那一則含這段字」—— hook 的原話就是整則,這樣夠;
 *      手動落地的原話是 agent 取的,可能只取到一段:user 打「不要發版」、agent 帶那一則的 prompt_id 落地「發版」,改前照記(2026-12-18 實測)。
 *      與 hook 同一支 classifyConsentPrompt;判不出 → mismatch(不記、暫存丟掉)。沒有 voice(測試注入、舊版回傳)不套。
 *   ② 那之後 user 沒有再說撤回(取捨 4 同族;與只帶 session 那條路同一支 laterUserWithdrawal,經 consentWithdrawnAfter):
 *      改前帶 --prompt-id 指向 user 早先那一則「發版」,之後 user 說過「不要發版」也照記。撤回在後 → withdrawn(不記、暫存丟掉);
 *      量不到(那一則沒有時間、讀不到紀錄)→ unmeasured(不記;落地當下寫暫存,release:auto 再對)。排程 / 代理送的撤回不算。
 *   ③ 那一則說完之後產品內容沒有再變(BL-698,consentSaidBeforeContent)—— hook 當場記的也套:AI 忙時送來的話,輪到 hook 時產品可能已經又改了。
 */
function numberedConsentChecks(receipt, provenance, { transcripts = [], withdrawalLookup = consentWithdrawnAfter, contentLookup = consentSaidBeforeContent } = {}) {
  if (provenance?.status !== 'user') return provenance
  if (typeof provenance.voice === 'string') {
    const whole = classifyConsentPrompt(userVoiceOfPrompt(provenance.voice)).verdict
    if (whole !== 'consent') return { ...provenance, status: 'mismatch', reason: `${provenance.reason};但那一則整則不是發版同意(判為 ${whole}),原話只取到其中一段${provenance.mergedHint ?? ''}` }
  }
  const later = withdrawalLookup({ sessionId: receipt?.prompt?.sessionId, at: provenance.at, recordedAt: receipt?.recordedAt, transcripts })
  const problem = later ?? contentLookup(receipt, provenance.at)
  return problem ? { ...provenance, status: problem.status, reason: `${provenance.reason};但${problem.reason}` } : provenance
}

function writeConsentCandidate(target, receipt, provenance) {
  mkdirSync(candidateDir(), { recursive: true })
  const candidate = { schemaVersion: 1, target, receipt, waitingSince: new Date().toISOString(), lastCheck: provenance }
  writeFileSync(resolve(candidateDir(), `${receipt.prompt.promptId}.json`), `${JSON.stringify(candidate, null, 2)}\n`)
  return candidate
}

/** current.json / pending.json 裡比 recordedAt 新的那一份的檔名(沒有 → null):較新的同意在,舊暫存不轉正、不蓋過它。 */
function newerConsentOnDisk(recordedAt) {
  for (const name of [CURRENT_CONSENT_FILE, PENDING_CONSENT_FILE]) {
    const file = resolve(consentDir(), name)
    if (!existsSync(file)) continue
    try {
      const at = JSON.parse(readFileSync(file, 'utf8')).recordedAt
      if (typeof at === 'string' && at > String(recordedAt ?? '')) return name
    } catch { /* 壞檔視同沒有 */ }
  }
  return null
}

/**
 * 撤回結算(③;settleConsentCandidates 第一段)。依撤回時間由舊到新,每一筆拿 prompt_id / session_id / 原話 / 撤回時間
 * 走 provenanceFor(預設 receiptPromptProvenance → consentPromptProvenance,與同意的暫存同一支)判:
 *   user     → 撤回成立:刪撤回紀錄、不還原;
 *   not-user → 還原 files 裡的 current / pending,除非 (a) 之後還有一筆成立的撤回(user 打的、或等超過時限的)→ 撤回成立;
 *              (b) 之後還有一筆還沒定的撤回 → 先不還原、留著;(c) 磁碟上已有比撤回時間新的同意 → 不蓋、刪紀錄;
 *   其他     → 留著(撤回照舊有效);等超過 CONSENT_CANDIDATE_MAX_WAIT_MS → 撤回成立。
 * dryRun 只回報不寫。結果放進 outcome.restored / withdrawn / withdrawalsWaiting(各為 [{ record, reason, nothing? }])。
 */
function settleWithdrawals({ provenanceFor, dryRun, now, outcome, remove }) {
  const judged = []
  for (const { file, record } of withdrawnRecordFiles()) {
    if (!record || !record.prompt || typeof record.withdrawnAt !== 'string') { remove(file); continue }
    const provenance = provenanceFor({ prompt: record.prompt, quote: record.quote, recordedAt: record.withdrawnAt })
    const waited = now - Date.parse(record.withdrawnAt)
    let kind = 'waiting'
    let reason = provenance.reason
    if (provenance.status === 'user') kind = 'stands'
    else if (provenance.status === 'not-user') kind = 'restore'
    else if (!(waited <= CONSENT_CANDIDATE_MAX_WAIT_MS)) { kind = 'stands'; reason = `等了超過 24 小時仍確認不了是誰送的(${provenance.reason}),撤回成立` }
    judged.push({ file, record, kind, reason })
  }
  judged.sort((a, b) => String(a.record.withdrawnAt).localeCompare(String(b.record.withdrawnAt)))
  for (const [index, item] of judged.entries()) {
    const { file, record } = item
    if (item.kind === 'stands') { remove(file); outcome.withdrawn.push({ record, reason: item.reason }); continue }
    if (item.kind === 'waiting') { outcome.withdrawalsWaiting.push({ record, reason: item.reason }); continue }
    const later = judged.slice(index + 1)
    const laterStands = later.find((one) => one.kind === 'stands')
    if (laterStands) {
      remove(file)
      outcome.withdrawn.push({ record, reason: `這一則不是你打的(${item.reason}),但之後的「不要發版」${quoteOf(laterStands.record)} 撤回成立,所以不還原` })
      continue
    }
    const laterWaiting = later.find((one) => one.kind === 'waiting')
    if (laterWaiting) {
      outcome.withdrawalsWaiting.push({ record, reason: `這一則不是你打的(${item.reason}),但之後的「不要發版」${quoteOf(laterWaiting.record)} 還沒對過紀錄,先不還原` })
      continue
    }
    const files = restorableFiles(record)
    if (!files.length) { remove(file); outcome.restored.push({ record, reason: item.reason, nothing: true }); continue }
    const newer = newerConsentOnDisk(record.withdrawnAt)
    if (newer) {
      remove(file)
      outcome.withdrawn.push({ record, reason: `這一則不是你打的(${item.reason}),但之後已有較新的同意(${newer}),不蓋過它` })
      continue
    }
    if (!dryRun) {
      mkdirSync(consentDir(), { recursive: true })
      for (const [target, content] of files) {
        writeFileSync(resolve(consentDir(), target === 'current' ? CURRENT_CONSENT_FILE : PENDING_CONSENT_FILE), `${JSON.stringify(content, null, 2)}\n`)
      }
    }
    remove(file)
    outcome.restored.push({ record, reason: item.reason })
  }
}
const quoteOf = (receipt) => `「${String(receipt?.quote ?? '').trim().slice(0, 40)}」`

const holdQuery = (receipt, now) => ({ sessionId: receipt.prompt?.sessionId ?? receipt.promptProvenance.sessionId, at: receipt.promptProvenance.at ?? receipt.recordedAt, recordedAt: new Date(now).toISOString(), rulings: receipt.holdRulings })
const holdStopReason = (open) => `有 ${open.length} 句帶暫停 / 猶豫的詞、工具判不出是不是在講發版,先停。協調者逐句讀:是在講發版 → 問 user、請 user 再說一次「發版」;不是 → 跑 node scripts/tools/release-orchestrator.mjs consent-rule --quote-stdin --reason "為什麼講的不是發版" --by "誰判的"(整則原話從標準輸入給)。\n${open.map((item) => `     ${item.at}「${item.text}」(命中「${item.cue}」)`).join('\n')}`

/** 協調者的那一行:只收目前停著的那幾句(整則原話相等),記進收據(誰判的、判哪一句、為什麼)。明確收回發版的不在停著的清單裡,寫不進去。 */
export function writeHoldRuling({ quote, reason, by, holdsFor = consentHoldsToRule, now = Date.now() }) {
  invariant(holdRulingWritten({ reason, by: 'x' }), `consent-rule 要寫 --reason "為什麼講的不是發版"(至少 ${loadConsentPolicy().holdRulingReasonMinCharacters} 個字;標點、空白、看不見的字元不算)`)
  invariant(holdRulingWritten({ reason, by }), 'consent-rule 要寫 --by "誰判的"(標點、空白、看不見的字元不算)')
  const key = (text) => String(text ?? '').replace(/\s+/gu, '')
  const written = []
  for (const name of [CURRENT_CONSENT_FILE, PENDING_CONSENT_FILE]) {
    const file = resolve(consentDir(), name)
    if (!existsSync(file)) continue
    const receipt = JSON.parse(readFileSync(file, 'utf8'))
    if (receipt?.promptProvenance?.status !== 'user') continue
    const hit = holdsFor(holdQuery(receipt, now)).find((item) => key(item.text) === key(quote))
    if (!hit) continue
    const ruling = { quote: hit.text, at: hit.at, cue: hit.cue, reason: String(reason).trim(), by: String(by).trim(), ruledAt: new Date(now).toISOString() }
    writeFileSync(file, `${JSON.stringify({ ...receipt, holdRulings: [...(receipt.holdRulings ?? []), ruling] }, null, 2)}\n`)
    written.push(ruling)
  }
  invariant(written.length, 'consent-rule:停著的清單裡沒有這一句(要整則原話;明確收回發版的不能用這個放行)')
  return written[0]
}

/**
 * 記下的同意到合併前都要再看一次:那一則說完到現在,同一個 session 裡 user 又說了收回的話(含送出了還沒進到對話的)→ 那份同意不算、
 * 說出是哪一則、請 user 再說一次。hook 只認得帶「發版」的撤回,「先不要」「算了」靠這裡。讀不到紀錄 → 平常照舊(這裡只多擋);合併前最後那一次(stopOnUnmeasured)讀不到就停(BL-1577)。
 * 收據標成 withdrawn、不刪:「一份同意一次發布」的帳(consentReleaseLedger)靠收據裡的授權編號,合併後才說「等一下」時刪掉就對不到帳。
 */
function markRetractedConsent({ withdrawalFor, holdsFor = consentHoldsToRule, now, outcome, dryRun, stopOnUnmeasured = false }) {
  for (const [target, name] of [['current', CURRENT_CONSENT_FILE], ['pending', PENDING_CONSENT_FILE]]) {
    const file = resolve(consentDir(), name)
    if (!existsSync(file)) continue
    let receipt
    try { receipt = JSON.parse(readFileSync(file, 'utf8')) } catch { continue }
    if (receipt?.promptProvenance?.status !== 'user') continue
    const later = withdrawalFor({ sessionId: receipt.prompt?.sessionId ?? receipt.promptProvenance.sessionId, at: receipt.promptProvenance.at ?? receipt.recordedAt, recordedAt: new Date(now).toISOString() })
    // 合併前最後那一次:讀不到紀錄 = 判不出 user 之後有沒有收回 → 停(BL-1577);不改收據,讀得到了照原樣判
    if (stopOnUnmeasured && later?.status === 'unmeasured') { outcome.retracted.push({ target, receipt, reason: later.reason, unmeasured: true }); continue }
    if (later?.status !== 'withdrawn') {
      // 第二級:講別件事或判不出的停頓詞 → 先停、列原文;收據不改,協調者逐句寫明(consent-rule)後同一份同意照用
      const open = holdsFor(holdQuery(receipt, now))
      if (open.length) outcome.retracted.push({ target, receipt, unruled: true, reason: holdStopReason(open) })
      continue
    }
    // 還在排隊的看不出是誰送的:這一輪先不算、不標記,進到對話後再定(排程送的不算 user 收回)
    if (!dryRun && !later.undelivered) writeFileSync(file, `${JSON.stringify({ ...receipt, promptProvenance: { ...receipt.promptProvenance, status: 'withdrawn', reason: later.reason } }, null, 2)}\n`)
    outcome.retracted.push({ target, receipt, reason: later.reason })
  }
}

/**
 * 暫存轉正(讀同意的地方先跑):依 recordedAt 由舊到新,逐份對對話紀錄 ——
 *   user → 轉正成它原本要寫的那一份(current.json:同 writeReleaseConsent,連帶清掉較舊的 pending.json;pending.json:同 writePendingReleaseConsent),
 *          除非磁碟上已有較新的同意(那份較新,不蓋);
 *   不是 user / 沒有編號 / 原話照現行判準不構成同意 → 丟掉;
 *   還對不到 / 讀不到紀錄 → 留著(不算數);留超過 CONSENT_CANDIDATE_MAX_WAIT_MS 仍對不到 → 丟掉並說原因。
 * 回傳 { promoted, dropped, waiting }(各為 [{ target, receipt, reason }]),呼叫端照實說出來。provenanceFor 測試注入。
 * dryRun = 只判不寫(release:status 唯讀,standard-release SKILL「公開入口」):轉正與丟掉都只回報,由 release:auto 真的做。
 */
export function settleConsentCandidates({ provenanceFor = receiptPromptProvenance, legacyFor = legacyReceiptProvenance, withdrawalFor = consentWithdrawnAfter, holdsFor = consentHoldsToRule, contentFor = consentSaidBeforeContent, dryRun = false, now = Date.now() , stopOnUnmeasured = false } = {}) {
  const outcome = { promoted: [], dropped: [], waiting: [], restored: [], withdrawn: [], withdrawalsWaiting: [], retracted: [], dryRun }
  const remove = (file) => { if (!dryRun) rmSync(file, { force: true }) }
  // 撤回先結算(③):還原的檔要在下面舊格式核對與暫存轉正之前回到磁碟(暫存轉正要比較磁碟上較新的那份)
  settleWithdrawals({ provenanceFor, dryRun, now, outcome, remove })
  // 舊版 hook 寫的 current.json / pending.json(規格核對 r1 必修 4):先對一次紀錄,再處理暫存(暫存轉正要比較磁碟上較新的那份)
  for (const [target, name] of [['current', CURRENT_CONSENT_FILE], ['pending', PENDING_CONSENT_FILE]]) {
    const file = resolve(consentDir(), name)
    if (!existsSync(file)) continue
    let receipt
    try { receipt = JSON.parse(readFileSync(file, 'utf8')) } catch { continue }
    if (!isLegacyHookReceipt(receipt)) continue
    if (classifyConsentPrompt(userVoiceOfPrompt(String(receipt.quote || ''))).verdict !== 'consent') continue
    const matched = legacyFor(receipt)
    // 對到 user 打的那一則,還要說話之後內容沒再變(③;BL-698 同族:改前只憑「記下時間離那一則 15 分鐘內」就補上對過)
    const problem = matched.status === 'user' ? contentFor(receipt, matched.at) : null
    const provenance = problem ? { ...matched, status: problem.status, reason: `${matched.reason};但${problem.reason}` } : matched
    if (provenance.status === 'user') {
      const promptProvenance = { status: 'user', reason: provenance.reason, verifiedAt: new Date(now).toISOString(), matchedBy: 'quote-and-time',
        ...(provenance.sessionId ? { sessionId: provenance.sessionId } : {}), ...(provenance.promptId ? { promptId: provenance.promptId } : {}), ...(provenance.at ? { at: provenance.at } : {}) }
      const upgraded = { ...receipt, promptProvenance }
      if (!dryRun) writeFileSync(file, `${JSON.stringify(upgraded, null, 2)}\n`)
      outcome.promoted.push({ target, receipt: upgraded, reason: provenance.reason, legacy: true })
    } else if (SETTLED_REFUSED.includes(provenance.status)) {
      remove(file)
      outcome.dropped.push({ target, receipt, reason: provenance.reason, legacy: true })
    } else {
      outcome.waiting.push({ target, receipt, reason: `${provenance.reason};${manualConsentLandingHint(receipt)}`, legacy: true })
    }
  }
  markRetractedConsent({ withdrawalFor, holdsFor, now, outcome, dryRun, stopOnUnmeasured })
  const dir = candidateDir()
  if (!existsSync(dir)) return outcome
  const entries = []
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue
    const file = resolve(dir, name)
    try {
      entries.push({ file, candidate: JSON.parse(readFileSync(file, 'utf8')) })
    } catch {
      remove(file)
    }
  }
  entries.sort((a, b) => String(a.candidate?.receipt?.recordedAt ?? '').localeCompare(String(b.candidate?.receipt?.recordedAt ?? '')))
  for (const { file, candidate } of entries) {
    const target = candidate?.target
    const receipt = candidate?.receipt
    if (!receipt || !['current', 'pending'].includes(target)) { remove(file); continue }
    const said = classifyConsentPrompt(userVoiceOfPrompt(String(receipt.quote || '')))
    if (said.verdict !== 'consent') {
      remove(file)
      outcome.dropped.push({ target, receipt, reason: `原話照現行判準不構成發版同意(判為 ${said.verdict})` })
      continue
    }
    const provenance = numberedConsentChecks(receipt, provenanceFor(receipt), { withdrawalLookup: withdrawalFor, contentLookup: contentFor })
    if (provenance.status === 'user') {
      const promoted = { ...receipt, promptProvenance: verifiedUserProvenance(provenance) }
      const newer = newerConsentOnDisk(receipt.recordedAt)
      if (newer) {
        outcome.dropped.push({ target, receipt, reason: `之後已有較新的同意(${newer}),這份不再轉正` })
      } else if (dryRun) {
        outcome.promoted.push({ target, receipt: promoted, reason: provenance.reason })
      } else {
        mkdirSync(consentDir(), { recursive: true })
        writeFileSync(resolve(consentDir(), target === 'current' ? CURRENT_CONSENT_FILE : PENDING_CONSENT_FILE), `${JSON.stringify(promoted, null, 2)}\n`)
        if (target === 'current') rmSync(resolve(consentDir(), PENDING_CONSENT_FILE), { force: true })
        outcome.promoted.push({ target, receipt: promoted, reason: provenance.reason })
      }
      remove(file)
      continue
    }
    if (provenance.status === 'no-reference' || SETTLED_REFUSED.includes(provenance.status)) {
      remove(file)
      outcome.dropped.push({ target, receipt, reason: provenance.reason })
      continue
    }
    const waited = now - Date.parse(String(receipt.recordedAt ?? ''))
    if (!(waited <= CONSENT_CANDIDATE_MAX_WAIT_MS)) {
      remove(file)
      outcome.dropped.push({ target, receipt, reason: `等了超過 24 小時仍對不到(${provenance.reason});那則訊息可能沒送出(例:被別的 hook 擋下)` })
      continue
    }
    outcome.waiting.push({ target, receipt, reason: provenance.reason })
  }
  return outcome
}

/** settleConsentCandidates 的結果寫成給人看的行(release:status / release:auto 的 stderr 與 gaps)。純函式。 */
export function describeSettledConsent(outcome) {
  const quote = quoteOf
  const kind = (legacy) => (legacy ? '舊版 hook 記的' : '暫存的')
  return [
    ...(outcome.restored ?? []).map(({ record, reason, nothing }) => (nothing
      ? `排程 / 代理送來的「不要發版」${quote(record)} 不算你撤回(${reason});那時沒有記下的同意,沒有要還原的`
      : outcome.dryRun
        ? `排程 / 代理送來的「不要發版」${quote(record)} 不算你撤回(${reason});release:auto 下一次跑時還原你之前的同意,在那之前同意不算`
        : `排程 / 代理送來的「不要發版」${quote(record)} 不算你撤回,已還原你之前的同意(${reason})`)),
    ...(outcome.withdrawn ?? []).map(({ record, reason }) => `「不要發版」${quote(record)} 撤回成立(${reason})`),
    ...(outcome.withdrawalsWaiting ?? []).map(({ record, reason }) => `「不要發版」${quote(record)} 還沒確認是不是你打的,撤回照舊有效:${reason}`),
    ...(outcome.retracted ?? []).map(({ receipt, reason, unruled, unmeasured }) => `發版同意 ${quote(receipt)} ${unruled || unmeasured ? '先停' : '不算了'}:${reason}`),
    ...outcome.promoted.map(({ receipt, reason, legacy }) => (outcome.dryRun
      ? `${kind(legacy)}發版同意 ${quote(receipt)} 已對過對話紀錄、是你打的(${reason});release:auto 下一次跑時正式記下,在那之前不算同意`
      : `${legacy ? '舊版 hook 記的' : ''}發版同意 ${quote(receipt)} 已對過對話紀錄、正式記下(${reason})`)),
    ...outcome.dropped.map(({ receipt, reason, legacy }) => `${kind(legacy)}發版字眼 ${quote(receipt)} ${outcome.dryRun ? '不算同意(release:auto 會丟掉)' : '已丟掉、不算同意'}:${reason}`),
    ...outcome.waiting.map(({ receipt, reason, legacy }) => `${kind(legacy)}發版字眼 ${quote(receipt)} 還沒對過對話紀錄、不算同意:${reason}`),
  ]
}

/**
 * 合併前給人讀的清單:記下的那份同意之後,user 還說了 N 則、逐則原文。只列、不判斷也不擋(收回的意思字詞列不完);量不到照實說。
 * 沒有對過的同意 → 空陣列。messagesFor 測試注入。
 */
export function describeMessagesAfterConsent({ messagesFor = messagesAfterConsent } = {}) {
  const file = resolve(consentDir(), CURRENT_CONSENT_FILE)
  if (!existsSync(file)) return []
  let receipt
  try { receipt = JSON.parse(readFileSync(file, 'utf8')) } catch { return [] }
  if (receipt?.promptProvenance?.status !== 'user') return []
  const found = messagesFor({ sessionId: receipt.prompt?.sessionId ?? receipt.promptProvenance.sessionId, at: receipt.promptProvenance.at ?? receipt.recordedAt })
  if (found.status !== 'read') return [`同意之後 user 還說了什麼:讀不到(${found.reason})—— 合併前請自己把對話讀一遍`]
  const who = { user: '', unlabeled: '[紀錄看不出是不是 user 打的]', answer: '[選項題的回答]', refusal: '[拒絕某個動作時說的]', beside: '[夾在工具結果後面]', queued: '[還在排隊,AI 還沒讀到]' }
  return [
    `發版同意 ${quoteOf(receipt)} 之後,user 還說了 ${found.items.length} 則(只列這個對話;工具不判斷,請讀意思,像是收回或拿不準就別合併、問 user):`,
    ...found.items.map((item, index) => `  ${index + 1}. ${item.at} ${who[item.kind]}${item.merged ? '[兩則以上併成一則,分段讀]' : ''}\n     ${item.text.trim().split('\n').join('\n     ')}`),
    ...(found.others ? [`  另有 ${found.others} 則是排程 / 代理 / 系統送的,沒列`] : []),
    ...(found.unreadable ? [`  對話紀錄有 ${found.unreadable} 行讀不懂,可能漏列`] : []),
  ]
}

export function writeReleaseConsent({ headSha, branch, quote, source, prompt = null, transcripts = [], provenanceLookup = consentPromptProvenance, withdrawalLookup = consentWithdrawnAfter, contentLookup = consentSaidBeforeContent }) {
  invariant(/^[a-f0-9]{40}$/.test(headSha || ''), 'release consent needs the exact 40-char head sha')
  invariant(typeof quote === 'string' && quote.trim().length > 0, 'release consent needs the user\'s verbatim quote')
  // agent 手動落地必須套用**與 hook 完全相同**的判準。先前這條路一條檢查都沒有,而磁碟上
  // 14 筆收據有 10 筆走這條 —— 等於 canonical 那句「問句／否定不算同意」只在另一條路上存在,
  // agent 可以自我認證(2026-09-20 對抗性稽核 blocker)。
  // BL-014:原話先剝掉代理 / 背景通知的框(與 hook 同一支 userVoiceOfPrompt);整段都是框 → 判 none,不落地。
  const verdict = classifyConsentPrompt(userVoiceOfPrompt(quote))
  invariant(verdict.verdict === 'consent',
    `這段原話不構成發版同意(判為 ${verdict.verdict}:${verdict.reason})—— 判準 SSOT 在 infra/governance/release-workflow.json,hook 與手動落地共用同一份`)
  // branch 在 v3 只是**出處紀錄**,不參與判定 —— 硬性要求它非空是 v2 的殘留,
  // 而 CI 是 detached HEAD(`git branch --show-current` 回空字串),於是落地當場 throw、
  // 收據寫不出來。本機永遠在一條有名字的分支上,所以這個壞法在本機永遠測不到
  //(2026-09-20:hooks-linux 六格紅,本機 12/12 綠)。
  // 「不在 main 上記錄同意」這條防線保留:知道分支時才檢查,不知道就不假裝知道。
  invariant(branch === null || branch === undefined || typeof branch === 'string', 'release consent branch must be a string when known')
  invariant(branch !== 'main', 'release consent is never recorded on main')
  mkdirSync(consentDir(), { recursive: true })
  const productDigest = productContentDigest(headSha)
  invariant(Boolean(productDigest), '算不出「預覽看得見」的產品內容指紋 —— 沒有它就無法把同意綁在使用者真正看過的東西上')
  // 每一次落地 = 一次新的授權行為 → 鑄新的 authorizationId,帳本從空開始。
  // 不從原話、不從產品內容推導(那兩版都錯過,見 consentReleaseLedger 的說明)。
  const quoteSha256 = createHash('sha256').update(quote.trim()).digest('hex')
  const authorizationId = randomUUID()
  const receipt = {
    schemaVersion: 3,
    // 綁定對象:使用者看過並認可的**產品內容**。branch / consentedHeadSha 只是出處紀錄,不參與判定。
    productDigest,
    productDigestAlgorithm: PRODUCT_DIGEST_ALGORITHM,
    authorizationId,
    detachedHead: !branch || !String(branch).trim() || undefined,
    branch: branch && String(branch).trim() ? branch : null,
    consentedHeadSha: headSha,
    quote: quote.trim(),
    quoteSha256,
    source: consentSource(source),
    ...(prompt ? { prompt: promptReference(prompt) } : {}),
    recordedAt: new Date().toISOString(),
  }
  // 2026-12-18:hook 記的要對過對話紀錄(provenanceDecision);對不到只寫暫存、不碰 current.json(暫存蓋不掉已記下的同意)
  const decision = provenanceDecision(receipt, { transcripts, provenanceLookup, withdrawalLookup, contentLookup })
  if (decision.action === 'candidate') {
    return { candidate: true, target: 'current', provenance: decision.provenance, ...writeConsentCandidate('current', receipt, decision.provenance).receipt }
  }
  if (decision.promptProvenance) receipt.promptProvenance = decision.promptProvenance
  writeFileSync(resolve(consentDir(), CURRENT_CONSENT_FILE), `${JSON.stringify(receipt, null, 2)}\n`)
  // 在工作分支上直接落地 = 新的一次授權;先前在 main 上記的待綁定(BL-228)由這份取代,不再留著等綁。
  rmSync(resolve(consentDir(), PENDING_CONSENT_FILE), { force: true })
  return receipt
}

/**
 * BL-228(2026-12-06):session 專案停在 main、工作在暫存副本 —— user 在 main 上說「發版」時,這裡不知道他看的是
 * 哪一條預覽,所以只記「待綁定」(pending.json),**不寫 current.json**:待綁定本身不覆蓋任何內容(readReleaseConsent
 * 不認它),release:auto 讀到這份工作唯一的 PR 時才綁(bindPendingReleaseConsent)。綁的仍是產品內容指紋,而且是
 * **同意當下那條預覽實際顯示的那一版** —— 該 PR 的 deploy-preview 成功狀態裡,時間不晚於 recordedAt 的最新一筆。
 * 不綁「綁定當下的 PR head」:同意之後又推了預覽看得見的改動,綁 head 就是把 user 沒看過的內容記成他同意的
 *(2026-09-02 事故那一格);綁同意當下那一版,之後內容變了由 consentCoversHead 判(BL-458:從那一版起算的成品頁 0 項才不用再說)。
 * 同意當下這份工作還沒有成功的預覽(user 在 main 上事先說「發版」)→ 綁說話當下 main 的內容(mainHeadSha;BL-458 規格核對必修 2):
 * 改前這一格永遠綁不上,事先同意等於無效;改後之後的改動照樣從那一版起算成品頁,一項沒確認就停。
 * 判準(問句 / 否定 / 條件不算同意)與 writeReleaseConsent 同一支;授權 id 在這裡鑄,綁定後沿用(一份同意一次發布)。
 */
export const PENDING_CONSENT_FILE = 'pending.json'

export function writePendingReleaseConsent({ quote, source, mainHeadSha = null, prompt = null, transcripts = [], provenanceLookup = consentPromptProvenance, withdrawalLookup = consentWithdrawnAfter, contentLookup = consentSaidBeforeContent } = {}) {
  invariant(typeof quote === 'string' && quote.trim().length > 0, 'release consent needs the user\'s verbatim quote')
  const verdict = classifyConsentPrompt(userVoiceOfPrompt(quote))
  invariant(verdict.verdict === 'consent',
    `這段原話不構成發版同意(判為 ${verdict.verdict}:${verdict.reason})—— 判準 SSOT 在 infra/governance/release-workflow.json,hook 與手動落地共用同一份`)
  mkdirSync(consentDir(), { recursive: true })
  const pending = {
    schemaVersion: 3,
    binding: 'pending',
    authorizationId: randomUUID(),
    recordedOnBranch: 'main',
    mainHeadSha: /^[a-f0-9]{40}$/.test(mainHeadSha || '') ? mainHeadSha : null,
    quote: quote.trim(),
    quoteSha256: createHash('sha256').update(quote.trim()).digest('hex'),
    source: consentSource(source),
    ...(prompt ? { prompt: promptReference(prompt) } : {}),
    recordedAt: new Date().toISOString(),
  }
  // 2026-12-18:同 writeReleaseConsent —— hook 記的要對過對話紀錄;對不到只寫暫存、不碰 pending.json
  const decision = provenanceDecision(pending, { transcripts, provenanceLookup, withdrawalLookup, contentLookup })
  if (decision.action === 'candidate') {
    return { candidate: true, target: 'pending', provenance: decision.provenance, ...writeConsentCandidate('pending', pending, decision.provenance).receipt }
  }
  if (decision.promptProvenance) pending.promptProvenance = decision.promptProvenance
  writeFileSync(resolve(consentDir(), PENDING_CONSENT_FILE), `${JSON.stringify(pending, null, 2)}\n`)
  return pending
}

export function readPendingReleaseConsent() {
  const file = resolve(consentDir(), PENDING_CONSENT_FILE)
  if (!existsSync(file)) return null
  try {
    const pending = JSON.parse(readFileSync(file, 'utf8'))
    return pending && pending.binding === 'pending' ? pending : null
  } catch { return null }
}

const withoutTrailingSlash = (url) => String(url || '').replace(/\/+$/, '')

/**
 * 純函式:user 說「發版」那一刻,這個 PR 的預覽顯示的是哪一個 commit。
 * statuses = [{ sha, context, state, created_at, target_url }](commit status 歷史,每筆附它所屬的 commit)。
 * 同一個 commit 也可能是**別的 PR** 的預覽(2026-12-06 實測:#187 的 head 同時掛著 deploy-preview-188 的成功狀態),
 * 所以除了 context 還要比預覽網址;只認 success,時間晚於同意的不算(那一版 user 還看不到)。
 */
export function consentedPreviewCommit({ statuses, recordedAt, pullRequestNumber, preview } = {}) {
  const at = Date.parse(recordedAt)
  if (!Number.isFinite(at)) return { sha: null, reason: '待綁定收據的時間讀不懂' }
  if (!preview?.statusContextPattern || !preview?.pullRequestPattern || !preview?.site) {
    return { sha: null, reason: 'release-workflow.json 的 automation.preview 缺預覽狀態設定' }
  }
  if (!Number.isInteger(pullRequestNumber)) return { sha: null, reason: '沒有這份工作的 PR 編號' }
  const context = preview.statusContextPattern.replace('{site}', preview.site)
  const url = withoutTrailingSlash(preview.pullRequestPattern.replace('{number}', String(pullRequestNumber)).replace('{site}', preview.site))
  let best = null
  for (const status of Array.isArray(statuses) ? statuses : []) {
    if (status?.context !== context || status?.state !== 'success') continue
    if (withoutTrailingSlash(status.target_url) !== url) continue
    if (!/^[a-f0-9]{40}$/.test(status.sha || '')) continue
    const time = Date.parse(status.created_at)
    if (!Number.isFinite(time) || time > at) continue
    if (!best || time > best.time) best = { sha: status.sha, time }
  }
  return best
    ? { sha: best.sha, previewAt: new Date(best.time).toISOString() }
    : { sha: null, noPreviewBeforeConsent: true, reason: `PR #${pullRequestNumber} 在你說「發版」(${recordedAt})之前沒有成功的預覽 —— 那時看不到這份工作` }
}

/** 說話當下 = 對過紀錄的那一則的時間(手動落地的記下時間可能晚很多,BL-698);沒有就用記下時間。兩者取早的 */
const consentSaidAt = (pending) => Date.parse(pending.promptProvenance?.at) < Date.parse(pending.recordedAt) ? pending.promptProvenance.at : pending.recordedAt

/** 純函式:把待綁定收據綁成 current.json 的內容。回 { bound, receipt | reason }。 */
export function bindPendingReleaseConsent({ pending, pullRequest, branch = null, statuses, preview, digestFor = productContentDigest, now = new Date() } = {}) {
  if (!pending || pending.binding !== 'pending') return { bound: false, reason: '沒有待綁定的同意' }
  // 綁定前重判一次原話:pending.json 是磁碟上的檔,判準只認 user 的字,不認檔案存在。
  const verdict = classifyConsentPrompt(userVoiceOfPrompt(String(pending.quote || '')))
  if (verdict.verdict !== 'consent') return { bound: false, reason: `待綁定收據的原話不構成發版同意(判為 ${verdict.verdict})` }
  // 2026-12-18:hook 記的待綁定要對過對話紀錄、是 user 本人打的字才綁(事故那一份就是排程提示被記成待綁定)
  const provenance = consentProvenanceGate(pending)
  if (!provenance.ok) return { bound: false, reason: provenance.reason }
  if (!pullRequest?.number || pullRequest.state !== 'OPEN') return { bound: false, reason: '讀不到這份工作唯一的開啟中 PR' }
  let selection = consentedPreviewCommit({ statuses, recordedAt: consentSaidAt(pending), pullRequestNumber: pullRequest.number, preview })
  let consentBase = 'preview'
  // BL-458 規格核對必修 2:user 在 main 上事先說「發版」、那時這份工作還沒有成功的預覽 → 綁說話當下 main 的內容
  // (待綁定收據落地時記下的 mainHeadSha)。改前這一格回「不綁」,事先同意永遠綁不上;改後同意那一版 = 那時 main 的內容,
  // 之後的改動照樣由 consentCoversHead → consentReviewCoverage 從那一版起算成品頁(同一支判定,不另開放行路)。
  // 只有「說話前沒有成功的預覽」這一格改綁;預覽設定缺、時間讀不懂、沒有 PR 編號照舊不綁。
  if (!selection.sha && selection.noPreviewBeforeConsent) {
    if (!/^[a-f0-9]{40}$/.test(pending.mainHeadSha || '')) {
      return { bound: false, reason: `${selection.reason};待綁定收據也沒記下說話當下 main 的 commit(mainHeadSha)—— 不綁` }
    }
    selection = { sha: pending.mainHeadSha, previewAt: null }
    consentBase = 'main-head-no-preview'
  }
  if (!selection.sha) return { bound: false, reason: `${selection.reason} —— 不綁` }
  const productDigest = digestFor(selection.sha)
  if (!productDigest) return { bound: false, reason: `算不出 ${selection.sha} 的產品內容指紋(本機沒有這個 commit?)—— 不綁` }
  return {
    bound: true,
    receipt: {
      schemaVersion: 3,
      productDigest,
      productDigestAlgorithm: PRODUCT_DIGEST_ALGORITHM,
      authorizationId: pending.authorizationId,
      branch: branch && String(branch).trim() ? branch : null,
      consentedHeadSha: selection.sha,
      quote: pending.quote,
      quoteSha256: pending.quoteSha256,
      source: consentSource(pending.source),
      ...(pending.prompt ? { prompt: pending.prompt } : {}),
      ...(pending.promptProvenance ? { promptProvenance: pending.promptProvenance } : {}),
      recordedAt: pending.recordedAt,
      binding: 'pending-bound',
      recordedOnBranch: pending.recordedOnBranch || 'main',
      boundPullRequest: pullRequest.number,
      // 同意那一版從哪裡來:preview = 說話當下那條預覽顯示的 commit;main-head-no-preview = 那時還沒有預覽,說話當下 main 的內容
      consentBase,
      previewStatusAt: selection.previewAt,
      boundAt: now.toISOString(),
    },
  }
}

/** 綁定結果落地:寫 current.json、刪 pending.json(綁過的不再等)。 */
export function applyBoundReleaseConsent(receipt) {
  invariant(receipt?.binding === 'pending-bound' && /^[0-9a-f]{64}$/.test(receipt.productDigest || ''), 'only a bound pending consent can be applied')
  mkdirSync(consentDir(), { recursive: true })
  writeFileSync(resolve(consentDir(), CURRENT_CONSENT_FILE), `${JSON.stringify(receipt, null, 2)}\n`)
  rmSync(resolve(consentDir(), PENDING_CONSENT_FILE), { force: true })
  return receipt
}

/**
 * 讀這個 PR 的 commit 的狀態歷史(綁定才需要;status 唯讀報告不呼叫)。讀不到 → throw,由呼叫端當成綁不上。
 * GitHub 列 PR 的 commit 只給最早的 250 個(https://docs.github.com/en/rest/pulls/pulls#list-commits-on-a-pull-request);
 * 超過的改用本機 git 列,從最新的往回讀,讀到使用者說話當下的那一版(`found`)就停 —— 只看最早的 250 個會綁到使用者沒在看的舊版(BL-1075)。
 */
export function pullRequestPreviewStatuses({ repository, number, found, readJson = path => ghJson(['api', path]), readShas = localCommitShas }) {
  const pull = readJson(`repos/${repository}/pulls/${number}`), total = Number(pull?.commits)
  invariant(Number.isInteger(total), `cannot read the commit count of ${repository}#${number}`)
  const overCap = total > GITHUB_SQUASH_DEFAULT_COMMIT_CAP
  let commits = []
  if (overCap) {
    const read = readShas({ baseSha: pull.base?.sha, headSha: pull.head?.sha, repository })
    invariant(read.ok, `PR 有 ${total} 個 commit,GitHub 只列得出最早的 ${GITHUB_SQUASH_DEFAULT_COMMIT_CAP} 個,要用本機 git 列,但讀不到:${read.reason}`)
    invariant(read.shas.length === total, `本機列出 ${read.shas.length} 個 commit,PR 有 ${total} 個,對不上`)
    commits = read.shas
  } else for (let page = 1; page <= 3; page += 1) {
    const rows = readJson(`repos/${repository}/pulls/${number}/commits?per_page=100&page=${page}`)
    invariant(Array.isArray(rows), `cannot read commits of ${repository}#${number}`)
    commits.push(...rows.map(row => row?.sha).filter(Boolean))
    if (rows.length < 100) break
  }
  const statuses = []
  for (const sha of commits) {
    const rows = readJson(`repos/${repository}/commits/${sha}/statuses?per_page=100`)
    invariant(Array.isArray(rows), `cannot read commit statuses of ${sha}`)
    for (const row of rows) statuses.push({ sha, context: row?.context, state: row?.state, created_at: row?.created_at, target_url: row?.target_url })
    if (overCap && found(statuses)) break
  }
  return statuses
}

function bindPendingConsentForObservation(workflow, observation) {
  const pending = readPendingReleaseConsent()
  if (!pending) return { bound: false, reason: '沒有待綁定的同意' }
  let statuses
  try {
    const number = observation.pullRequest?.number
    statuses = pullRequestPreviewStatuses({
      repository: observation.repository, number,
      found: rows => consentedPreviewCommit({ statuses: rows, recordedAt: consentSaidAt(pending), pullRequestNumber: number, preview: workflow.automation?.preview }).sha,
    })
  } catch (error) {
    if (error instanceof HumanBoundaryError) throw error
    return { bound: false, reason: `讀不到 PR 的預覽狀態(${error instanceof Error ? error.message : error})—— 不綁` }
  }
  const outcome = bindPendingReleaseConsent({
    pending, pullRequest: observation.pullRequest, branch: observation.branch, statuses, preview: workflow.automation?.preview,
  })
  if (outcome.bound) applyBoundReleaseConsent(outcome.receipt)
  return outcome
}

/**
 * 同一份授權底下已經發出去的版本清單。
 *
 * 2026-09-20 user 質問:「你他媽真的確認過是有必要發那麼多次?」—— 沒有。同一份工作在 28 小時內
 * 發了 beta.135/136/137/138/139 五個版本,每發一次就要 user 重講一次「發版」。
 * canonical 早就寫了「禁止把 immutable publish 當 iteration/test loop,每次 audit 最多一次 final release」,
 * `authorizeDeepAuditPublish()` 也寫好了、連測試都有 —— **但整個發版流程從來沒有呼叫它**。
 * 規則存在、函式存在、測試存在、執行面零呼叫,正是失敗索引那條「寫了閘卻沒有任何執行面呼叫它」。
 *
 * 現在接上:帳本記在同意 receipt 裡(同意 = 一份授權 = 一次 final release)。
 * 第二次要發必須有 incident 證據,否則 fail closed 並要求把修正**批次做完再發一次**。
 */
export const RELEASED_LOG = 'released.jsonl'

/**
 * 這一份授權底下已經發出去的版本。
 *
 * **授權身分不能從內容推導**(2026-09-21,對抗稽核抓到,而且已經上膛):
 * 我第一版綁 productDigest(治理工作不動產品內容 → 永遠不歸零),
 * 第二版改綁**原話的 sha256** —— 而 user 說的就是 canonical 規定的那兩個字「發版」,
 * 磁碟上已經有 **5 份**原話是「發版」的收據,雜湊完全相同。
 * 也就是說他下一次說「發版」,帳本不會歸零,publish 會被我自己請來的閘擋死 ——
 * **正是他連兩天在罵的那件事,而且是我修這個 bug 時自己造出來的第三個代理。**
 *
 * 現在:授權身分是**落地當下鑄造的 `authorizationId`**(randomUUID),跟文字、跟產品內容都無關。
 * 帳本存在收據**之外**的 append-only 檔,以 authorizationId 對照 —— 重寫收據不會清掉別人的帳。
 */
export function consentReleaseLedger(authorizationId = currentAuthorizationId()) {
  if (!authorizationId) return []
  const file = resolve(consentDir(), RELEASED_LOG)
  if (!existsSync(file)) return []
  const out = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try {
      const row = JSON.parse(line)
      if (row.authorizationId === authorizationId && row.version) out.push(row.version)
    } catch { /* 壞行跳過;append-only 檔不因一行壞掉就整份作廢 */ }
  }
  return [...new Set(out)]
}

/** 當前收據的授權 id(沒有收據就沒有授權)。 */
export function currentAuthorizationId() {
  const file = resolve(consentDir(), CURRENT_CONSENT_FILE)
  if (!existsSync(file)) return null
  try { return JSON.parse(readFileSync(file, 'utf8')).authorizationId || null } catch { return null }
}

export function recordConsentRelease(version, authorizationId = currentAuthorizationId()) {
  if (!authorizationId || !version) return
  mkdirSync(consentDir(), { recursive: true })
  appendFileSync(resolve(consentDir(), RELEASED_LOG),
    `${JSON.stringify({ authorizationId, version, at: new Date().toISOString() })}\n`)
}

/** 撤回:使用者說「不要發版 / 先不要」。刪掉當前那份就好,不必知道分支。 */
/**
 * 撤回必須刪掉**讀取端會認的每一份**收據,不是只刪當前那份。
 * 2026-09-20 稽核實證:只刪 current.json 時,readReleaseConsent 仍會 fallback 讀
 * `branch__<分支>.json` 與舊格式 `<headSha>.json` —— 印了「已撤回」但同意其實還在,
 * user 說「不要發版」等於沒說。這是**我當天自己改出來的破口**。
 * 讀取端會認的每一份照樣當場失效;帶 prompt(prompt_id / session_id)時 current / pending 改搬到撤回紀錄、等核對來源(③,見 CONSENT_CANDIDATE_DIR 上方說明)。
 * 回傳:有沒有撤掉任何一份(含還沒結算、可能被還原的撤回紀錄 —— 這次的撤回會擋住它們)。
 */
export function withdrawReleaseConsent({ branch, headSha, prompt = null, quote = null, now = new Date() } = {}) {
  // 待綁定(BL-228)也是讀取端會認的一份:不刪,release:auto 之後照樣綁上去 = 「不要發版」沒生效。
  const current = [['current', resolve(consentDir(), CURRENT_CONSENT_FILE)], ['pending', resolve(consentDir(), PENDING_CONSENT_FILE)]]
  const targets = []
  if (branch) targets.push(resolve(consentDir(), consentFileName(branch)))
  if (/^[a-f0-9]{40}$/.test(headSha || '')) targets.push(resolve(consentDir(), `${headSha}.json`))
  let removed = 0
  // ③(0.1.0-beta.168 包 consentrel):有這一則的編號 → current / pending 搬到撤回紀錄(當場生效),settleConsentCandidates 核對來源;
  // 確定是排程 / 代理送的才還原。沒有編號 → 照舊直接刪。之前還沒結算、搬走過同意的撤回紀錄也要擋住(user 這次說的「不要發版」要贏)。
  const reference = promptReference(prompt)
  const keep = Boolean(reference) && isPromptReference(reference)
  const files = {}
  for (const [target, file] of current) {
    if (!existsSync(file)) continue
    if (keep) { try { files[target] = JSON.parse(readFileSync(file, 'utf8')) } catch { /* 壞檔視同沒有,不留 */ } }
    removed += 1
  }
  const unsettled = keep ? withdrawnRecordFiles().filter(({ record }) => restorableFiles(record).length).length : 0
  if (keep && (Object.keys(files).length || unsettled)) {
    mkdirSync(withdrawnDir(), { recursive: true })
    const record = { schemaVersion: 1, prompt: reference, quote: String(quote ?? '').trim(), withdrawnAt: now.toISOString(), files }
    // 同一回合吸收的排隊訊息共用回合的 prompt_id:檔名撞到就加序號,不蓋掉前一筆
    let name = `${reference.promptId}.json`
    for (let n = 2; existsSync(resolve(withdrawnDir(), name)); n += 1) name = `${reference.promptId}--${n}.json`
    writeFileSync(resolve(withdrawnDir(), name), `${JSON.stringify(record, null, 2)}\n`)
  }
  removed += unsettled
  for (const [, file] of current) rmSync(file, { force: true })
  for (const file of targets) {
    if (!existsSync(file)) continue
    rmSync(file, { force: true })
    removed += 1
  }
  // 暫存(2026-12-18)也是之後會轉正的一份:不刪,撤回之前說的「發版」在對過紀錄後照樣轉正 = 「不要發版」沒生效。
  if (existsSync(candidateDir())) {
    removed += readdirSync(candidateDir()).filter((name) => name.endsWith('.json')).length
    rmSync(candidateDir(), { recursive: true, force: true })
  }
  return removed > 0
}

/**
 * ── 產品候選驗證(BL-545;2026-12-16)────────────────────────────────────────────────────────────────────────────────
 * 擁有者要求(TT 轉述,原話在 infra/governance/release-workflow.json productCandidateVerification.ownerRequest):
 * 「之後凡是產品在等的設計系統版本,都一樣:發布前先給候選版,產品照它要用的方式跑過最後那一步(發版要跑的檢查),過了才發。」
 *
 * (1)「這一版有沒有產品在等」讀**明寫的那一句**:帳本這一版的節 productAwaiting(誰在等、依據哪一項待辦 / 哪句原話;
 *     形狀 = packages/design-system/tools/changes/ledger.mjs productAwaitingProblems)。不從「這一節登記了產品回報(consumer-report)的編號」推:
 *     M37 三問 ——要保證的是「產品要拿這一版去跑它的發版」;產品回報只是「產品回報過 DS 的問題、這一版修了」。兩者會分開:
 *     產品回報已自己繞過、不等這一版(0.1.0-beta.165 的 TanStack 升級,workspace#121 手動還原後已合併,codemod 的修正 BL-543 對它是下一次才用得到);
 *     產品在等的不是回報類待辦(擁有者在 DS session 直接要的功能,kind = user)—— 後者若用推的會漏,正是 0.1.0-beta.166 那一型事故。
 *     產品回報只當**逼人寫明的觸發**:節裡有回報類編號、卻沒寫 productAwaiting → undeclared(停下要人寫明有在等,或 none 加理由);
 *     沒寫不等於沒有(M37 第八種形狀)。
 * (2) 證據 = 候選(PR CI run id、artifact、tarball sha512)+ 產品回報的每一格結果(scripts/lib/registry-install-verification.mjs MODE_IDS)。
 *     綁定鍵 = 候選 commit 的出貨內容指紋(releaseContentDigest),不綁 sha512 —— 理由與實測(0.1.0-beta.166 候選 ≠ 發布的 tarball)在
 *     release-workflow.json productCandidateVerification.bindingRationale。sha512 照記、不當綁定鍵。
 * (3) 只在合併那一步的停點(release-workflow.json steps merge.stops 有 product-verification-missing)時擋;沒有產品在等的版本不擋任何事。
 */
export const PRODUCT_CANDIDATE_MERGE_STOP = 'product-verification-missing'
export const PRODUCT_CANDIDATE_RECEIPT_SCHEMA = 1
const CONSUMER_REPORT_KIND = 'consumer-report'
const LEDGER_FILE = 'packages/design-system/ds-changes.json'
const BACKLOG_FILE = 'governance/backlog/items.json'

/** 收據目錄:測試以環境變數導向沙箱(同 consentDir 的理由:不得碰到真實工作區的收據)。 */
const productCandidateDir = (workflow = null) => (process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
  ? resolve(process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR)
  : gitOwnedPath(ROOT, workflow?.productCandidateVerification?.receiptDir || '.git/governance-runtime/product-candidate'))
const productCandidateFileName = (repository) => `consumer__${String(repository).replace(/[^A-Za-z0-9._-]/g, '_')}.json`

/**
 * 純函式:這一版有沒有產品在等。ledger = 帳本(讀不到 = null),version = 這一版,items = 待辦正本 items(讀不到 = null)。
 * 回 { state, consumers, consumerReports, reason }:
 *   awaited       有在等(consumers = productAwaiting 的有在等條目)→ 要候選驗證
 *   declared-none 明寫沒有([{ none }])→ 不要求
 *   not-awaited   沒寫,而且這一節的條目(errata 除外:那是補登更早的節)沒有登記產品回報的編號 → 不要求
 *   undeclared    沒寫,但登記了產品回報的編號 → 停下要人寫明
 *   invalid       productAwaiting 形狀不對 → 停
 *   unreadable    帳本讀不到;或要判產品回報時待辦正本讀不到 → 停(讀不到 ≠ 沒有)
 */
export function productAwaitingForVersion({ ledger, version, items = null } = {}) {
  if (!ledger || typeof ledger !== 'object' || !ledger.releases || typeof ledger.releases !== 'object') {
    return { state: 'unreadable', consumers: [], consumerReports: [], reason: `讀不到 ${LEDGER_FILE}` }
  }
  const section = ledger.releases[version]
  if (section && section.productAwaiting !== undefined) {
    const problems = productAwaitingProblems(section.productAwaiting, `releases["${version}"].productAwaiting`)
    if (problems.length) return { state: 'invalid', consumers: [], consumerReports: [], reason: problems.join(';') }
    const consumers = section.productAwaiting.filter((entry) => typeof entry.none !== 'string')
    return consumers.length
      ? { state: 'awaited', consumers, consumerReports: [], reason: `${LEDGER_FILE} releases["${version}"].productAwaiting 寫了 ${consumers.map((entry) => entry.repository).join(' / ')} 在等這一版` }
      : { state: 'declared-none', consumers: [], consumerReports: [], reason: `${LEDGER_FILE} releases["${version}"].productAwaiting 明寫沒有產品在等:${section.productAwaiting[0].none}` }
  }
  const ids = [...new Set(['changes', 'added', 'updated', 'noVisibleChange']
    .flatMap((kind) => (Array.isArray(section?.[kind]) ? section[kind] : []))
    .flatMap((entry) => (Array.isArray(entry?.backlog) ? entry.backlog : [])))]
  if (!ids.length) return { state: 'not-awaited', consumers: [], consumerReports: [], reason: `releases["${version}"] 沒寫 productAwaiting,也沒有登記任何待辦編號` }
  if (!Array.isArray(items)) return { state: 'unreadable', consumers: [], consumerReports: [], reason: `讀不到 ${BACKLOG_FILE},判不出這一節登記的 ${ids.join(' / ')} 是不是產品回報` }
  const kinds = new Map(items.map((item) => [item?.id, item?.kind]))
  const consumerReports = ids.filter((id) => kinds.get(id) === CONSUMER_REPORT_KIND)
  return consumerReports.length
    ? { state: 'undeclared', consumers: [], consumerReports, reason: `releases["${version}"] 登記了產品回報 ${consumerReports.join(' / ')},卻沒寫 productAwaiting(有沒有產品在等這一版)` }
    : { state: 'not-awaited', consumers: [], consumerReports: [], reason: `releases["${version}"] 沒寫 productAwaiting,登記的待辦也沒有產品回報` }
}

const HEX40 = /^[a-f0-9]{40}$/
const HEX64 = /^[a-f0-9]{64}$/
const HEX128 = /^[a-f0-9]{128}$/

/** 一份收據對「要發的內容」的問題(空 = 覆蓋)。純函式。 */
export function productCandidateReceiptProblems(receipt, { currentDigest = null, modeIds = MODE_IDS, digestAlgorithm = RELEASE_CONTENT_DIGEST_ALGORITHM } = {}) {
  if (!receipt || typeof receipt !== 'object') return ['沒有候選驗證收據']
  const problems = []
  const candidate = receipt.candidate ?? {}
  if (receipt.schemaVersion !== PRODUCT_CANDIDATE_RECEIPT_SCHEMA) problems.push(`收據 schemaVersion ${receipt.schemaVersion} 不是 ${PRODUCT_CANDIDATE_RECEIPT_SCHEMA}`)
  if (!Number.isSafeInteger(candidate.runId) || candidate.runId <= 0) problems.push('收據缺候選的 PR CI run id')
  if (!HEX40.test(candidate.headSha || '')) problems.push('收據缺候選的 commit(40 碼)')
  if (typeof candidate.artifact !== 'string' || !candidate.artifact.trim()) problems.push('收據缺候選的 artifact 名')
  if (!Array.isArray(candidate.sha512) || !candidate.sha512.length || !candidate.sha512.every((value) => HEX128.test(value))) problems.push('收據缺產品裝的 tarball sha512(128 碼十六進位)')
  if (typeof receipt.ref !== 'string' || !receipt.ref.trim()) problems.push('收據缺產品回報的出處(ref)')
  const results = receipt.results && typeof receipt.results === 'object' ? receipt.results : {}
  for (const mode of modeIds) {
    if (!Object.hasOwn(results, mode)) problems.push(`缺 ${mode} 那一格的結果`)
    else if (results[mode] !== 'pass') problems.push(`${mode} 那一格沒過(${results[mode]})`)
  }
  for (const mode of Object.keys(results)) if (!modeIds.includes(mode)) problems.push(`收據的 ${mode} 不是現行的驗證格(${modeIds.join(' / ')})`)
  if (candidate.releaseContentDigestAlgorithm !== digestAlgorithm) problems.push(`收據的出貨內容指紋算法 ${candidate.releaseContentDigestAlgorithm} ≠ 現行 ${digestAlgorithm},要重新記錄`)
  else if (!HEX64.test(candidate.releaseContentDigest || '')) problems.push('收據缺候選的出貨內容指紋')
  else if (!currentDigest) problems.push('算不出要發的那一版的出貨內容指紋(保守視為不覆蓋;先 git fetch 這條分支)')
  else if (candidate.releaseContentDigest !== currentDigest) {
    problems.push(`產品驗過的候選(commit ${String(candidate.headSha).slice(0, 12)})與要發的內容不同 —— 候選之後又改了會出貨的檔,要把新的候選再給產品驗`)
  }
  return problems
}

/**
 * 純函式:合併前產品候選驗證的判定。awaiting = productAwaitingForVersion 的結果;receipts = 讀到的收據;currentDigest = 要發的那一版
 * (PR head)的 releaseContentDigest。回 { required, stop, state, reason, consumers: [{ repository, ref, problems }] }。
 */
export function productCandidateCoverage({ awaiting, receipts = [], currentDigest = null, modeIds = MODE_IDS, digestAlgorithm = RELEASE_CONTENT_DIGEST_ALGORITHM } = {}) {
  const state = awaiting?.state ?? 'unreadable'
  if (state === 'not-awaited' || state === 'declared-none') return { required: false, stop: false, state, reason: awaiting.reason, consumers: [] }
  if (state !== 'awaited') return { required: true, stop: true, state, reason: awaiting?.reason ?? '判不出這一版有沒有產品在等', consumerReports: awaiting?.consumerReports ?? [], consumers: [] }
  const consumers = awaiting.consumers.map((entry) => {
    const receipt = (Array.isArray(receipts) ? receipts : []).find((item) => item?.consumer === entry.repository) ?? null
    // 產品自己的執行紀錄(G-30 (2)):收據有附 = 'received';結果照回報手打的舊收據 = 'not-received'(照實印,不擋合併);沒有收據 = null
    const productRecord = receipt ? (receipt.source === 'product-record' ? 'received' : 'not-received') : null
    return { repository: entry.repository, ref: entry.ref, waitsFor: entry.waitsFor ?? [], receipt, productRecord, problems: productCandidateReceiptProblems(receipt, { currentDigest, modeIds, digestAlgorithm }) }
  })
  const stop = consumers.some((item) => item.problems.length > 0)
  const typed = consumers.filter((item) => item.productRecord === 'not-received').map((item) => item.repository)
  return {
    required: true,
    stop,
    state: stop ? 'unverified' : 'verified',
    reason: stop
      ? consumers.filter((item) => item.problems.length).map((item) => `${item.repository}:${item.problems.join(';')}`).join(' / ')
      : `${consumers.map((item) => item.repository).join(' / ')} 驗過的候選就是要發的內容,每一格都 pass${typed.length ? `(${typed.join(' / ')} 產品自己的執行紀錄:沒收到,結果照回報手打)` : ''}`,
    consumers,
  }
}

/** 讀收據目錄裡的每一份(壞檔視同沒有)。 */
export function readProductCandidateReceipts(workflow = null) {
  const dir = productCandidateDir(workflow)
  if (!existsSync(dir)) return []
  const receipts = []
  for (const name of readdirSync(dir).filter((file) => /^consumer__.+\.json$/.test(file)).sort()) {
    try { receipts.push(JSON.parse(readFileSync(resolve(dir, name), 'utf8'))) } catch { /* 壞檔視同沒有 */ }
  }
  return receipts
}

/** `--sha512` 收十六進位 128 碼,或 npm 的 integrity(sha512-<base64>);一律存成小寫十六進位。 */
export function normalizeSha512(value) {
  const text = String(value ?? '').trim()
  if (HEX128.test(text.toLowerCase())) return text.toLowerCase()
  const integrity = /^sha512-([A-Za-z0-9+/]+={0,2})$/.exec(text)
  if (integrity) {
    const hex = Buffer.from(integrity[1], 'base64').toString('hex')
    if (HEX128.test(hex)) return hex
  }
  return null
}

/**
 * 寫一份候選驗證收據(`npm run release:candidate`)。run / artifacts = GitHub 讀回的 run 與它的 artifact 清單(識別字串從來源取,不手打;M32)。
 * 驗:run 是本 repo CI workflow 的 pull_request run、artifact 在而且沒過期、每一格都有結果、ref 有寫、本機算得出候選 commit 的出貨內容指紋。
 * 結果可以是 fail(照實記,合併前照樣擋);要過合併前那一道,每一格都要 pass。
 * records = 產品自己的候選驗證執行紀錄原文(--record 讀的檔;G-30 (2),parseCandidateRecord 解析):有附 → 每一格的結果由紀錄現算,
 * 同時給了 --result 就要一致,紀錄裡沒量到(skipped / 儀器失效 / 缺回合)的格不收;收據記 source: 'product-record' 與紀錄原文的 sha256。
 * 沒附 → 照舊 source: 'manual-agent'(結果照回報手打),release:status 照實印「產品自己的執行紀錄:沒收到」。
 */
export function writeProductCandidateReceipt({
  workflow, version, consumer, ciRun, artifacts, sha512 = [], results = {}, ref, records = null,
  digestFor = releaseContentDigest, modeIds = MODE_IDS, now = new Date(),
} = {}) {
  const policy = workflow?.productCandidateVerification
  invariant(policy, 'release-workflow.json 沒有 productCandidateVerification')
  invariant(typeof consumer === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(consumer), `--consumer 要寫成 <owner>/<repo>(在等這一版的產品;實得 ${consumer})`)
  invariant(typeof ref === 'string' && ref.trim(), '--ref 要寫產品回報的出處(哪一則訊息 / PR 留言),收據不收沒出處的結果')
  const ciPath = `.github/workflows/${workflow.automation.ciWorkflow.file}`
  invariant(ciRun && Number.isSafeInteger(ciRun.id) && ciRun.id > 0, '讀不到候選那一輪 run(--run 要是 PR CI 的 run id)')
  invariant(ciRun.path === ciPath, `run ${ciRun.id} 是 ${ciRun.path},不是 ${ciPath} —— 候選要取 PR CI 打包的那一份`)
  invariant(ciRun.event === policy.candidateEvent, `run ${ciRun.id} 的事件是 ${ciRun.event},候選要取 ${policy.candidateEvent} 那一輪(PR CI)`)
  invariant(HEX40.test(ciRun.head_sha || ''), `run ${ciRun.id} 讀不到 head_sha`)
  const artifact = (artifacts?.artifacts ?? []).find((item) => item?.name === policy.candidateArtifact)
  invariant(artifact, `run ${ciRun.id} 沒有名為 ${policy.candidateArtifact} 的 artifact(CI 的 pack-release-candidate 沒跑完或沒上傳)`)
  invariant(artifact.expired !== true, `run ${ciRun.id} 的 ${policy.candidateArtifact} 已過期,要重跑 CI 打新的候選`)
  const sums = sha512.map(normalizeSha512)
  invariant(sums.length > 0 && sums.every(Boolean), '--sha512 至少一個,每個要是 128 碼十六進位或 sha512-<base64>(產品裝的那個 tarball)')
  const normalized = {}
  for (const [mode, verdict] of Object.entries(results)) {
    const replacement = RETIRED_MODE_IDS[mode]
    invariant(modeIds.includes(mode), replacement
      ? `--result ${mode} 是退場的驗證格,改寫成 ${replacement}`
      : `--result ${mode} 不是現行的驗證格(${modeIds.join(' / ')})`)
    invariant(verdict === 'pass' || verdict === 'fail', `--result ${mode}=${verdict}:結果只有 pass / fail`)
    normalized[mode] = verdict
  }
  const record = records === null ? null : parseCandidateRecord(records, { modeIds })
  if (record) {
    invariant(record.problems.length === 0, `--record 產品的執行紀錄讀不懂,不收:${record.problems.join(';')}`)
    invariant(record.missing.length === 0, `--record 產品的執行紀錄裡有沒量到的格(不算通過,也不收):${record.missing.map((item) => item.why).join(';')}`)
    for (const [mode, verdict] of Object.entries(normalized)) {
      invariant(verdict === record.results[mode], `--result ${mode}=${verdict} 與產品的執行紀錄(${record.results[mode]})不一致,不收 —— 以紀錄為準,或拿掉 --result`)
    }
    Object.assign(normalized, record.results)
  }
  const missing = modeIds.filter((mode) => !Object.hasOwn(normalized, mode))
  invariant(missing.length === 0, `缺 ${missing.join(' / ')} 的結果(--result <格>=pass|fail;產品要跑的格 = scripts/lib/registry-install-verification.mjs MODE_IDS)`)
  const digest = digestFor(ciRun.head_sha)
  invariant(HEX64.test(digest || ''), `本機算不出候選 commit ${ciRun.head_sha.slice(0, 12)} 的出貨內容指紋 —— 先 git fetch 那條分支再記`)
  const receipt = {
    schemaVersion: PRODUCT_CANDIDATE_RECEIPT_SCHEMA,
    version: version ?? null,
    consumer,
    candidate: {
      runId: ciRun.id,
      runUrl: typeof ciRun.html_url === 'string' ? ciRun.html_url : null,
      headSha: ciRun.head_sha,
      artifact: artifact.name,
      artifactId: Number.isSafeInteger(artifact.id) ? artifact.id : null,
      artifactDigest: typeof artifact.digest === 'string' ? artifact.digest : null,
      sha512: sums,
      releaseContentDigest: digest,
      releaseContentDigestAlgorithm: RELEASE_CONTENT_DIGEST_ALGORITHM,
    },
    results: normalized,
    ref: ref.trim(),
    source: record ? 'product-record' : 'manual-agent',
    ...(record ? { record: { sha256: record.sha256, rows: record.rows } } : {}),
    recordedAt: now.toISOString(),
  }
  const dir = productCandidateDir(workflow)
  mkdirSync(dir, { recursive: true })
  writeFileSync(resolve(dir, productCandidateFileName(consumer)), `${JSON.stringify(receipt, null, 2)}\n`)
  return receipt
}

/** 讀 <ref> 上那個檔的 JSON(讀不到 = null)。判定綁要發的那一版,不讀工作樹。 */
function gitShowJson(ref, path) {
  const shown = run('git', ['show', `${ref}:${path}`], { allowFailure: true })
  if (!shown.ok || typeof shown.stdout !== 'string') return null
  try { return JSON.parse(shown.stdout) } catch { return null }
}

/** 讀回:要發的那一版(PR head,本機沒有就退回 HEAD)的帳本與待辦正本 → 有沒有產品在等 → 收據覆不覆蓋。 */
export function readProductCandidateState(workflow, { version, headSha }) {
  let ref = HEX40.test(headSha || '') ? headSha : 'HEAD'
  let ledger = gitShowJson(ref, LEDGER_FILE)
  if (!ledger && ref !== 'HEAD') { ref = 'HEAD'; ledger = gitShowJson(ref, LEDGER_FILE) }
  const items = gitShowJson(ref, BACKLOG_FILE)?.items ?? null
  const awaiting = productAwaitingForVersion({ ledger, version, items })
  const currentDigest = awaiting.state === 'awaited' ? releaseContentDigest(ref) : null
  return { ...productCandidateCoverage({ awaiting, receipts: awaiting.state === 'awaited' ? readProductCandidateReceipts(workflow) : [], currentDigest }), version, ref }
}

/**
 * 發版說明放不放得進 GitHub Release(純函式;2026-12-22,BL-837:0.1.0-beta.168 的說明一度 132,026 字元,建 Release 要到 npm 發布之後才失敗)。
 * 判定 = 帳本 lib 的 releaseNotesLengthProblem,PR CI 的 release-notes-coverage 用同一支。ledger 讀不到 = unreadable,不當成放得下。
 */
export function releaseNotesLengthState({ ledger, storyMoves = null, version } = {}) {
  if (!ledger?.releases) return { state: 'unreadable', length: null, max: RELEASE_NOTES_MAX_CHARS, reason: `讀不到 ${LEDGER_FILE}` }
  try {
    const text = renderReleaseNotes(ledger, version, { storyMoves })
    const reason = releaseNotesLengthProblem(text)
    return { state: reason ? 'too-long' : 'fits', length: text.length, max: RELEASE_NOTES_MAX_CHARS, reason }
  } catch (error) {
    return { state: 'unreadable', length: null, max: RELEASE_NOTES_MAX_CHARS, reason: String(error?.message || error).slice(0, 200) }
  }
}
export function readReleaseNotesLengthState({ version, headSha }) {
  let ref = HEX40.test(headSha || '') ? headSha : 'HEAD'
  let ledger = gitShowJson(ref, LEDGER_FILE)
  if (!ledger && ref !== 'HEAD') { ref = 'HEAD'; ledger = gitShowJson(ref, LEDGER_FILE) }
  return { ...releaseNotesLengthState({ ledger, storyMoves: gitShowJson(ref, STORY_MOVES_REPO_PATH), version }), version, ref }
}
export function formatReleaseNotesLengthLine(state) {
  if (!state) return []
  if (state.state === 'fits') return [`   ⓘ 發版說明:${state.length} 字元(上限 ${state.max})`]
  return [`   🔴 發版說明:${state.reason}`]
}

/** release:status / AWAITING_PRODUCT_CANDIDATE_VERIFICATION 印的那幾行(純函式)。 */
export function formatProductCandidateLines(state, { modeIds = MODE_IDS } = {}) {
  if (!state) return []
  const how = `npm run release:candidate -- --run <PR CI run id> --sha512 <產品裝的 tgz sha512> --record <產品附回的 verify-registry-install 輸出檔> --ref "<產品回報的出處>"(產品沒附輸出才改用 ${modeIds.map((mode) => `--result ${mode}=pass`).join(' ')},收據會記成照回報手打)`
  const recordLines = (state.consumers ?? []).filter((item) => item.productRecord === 'not-received')
    .map((item) => `      ⓘ ${item.repository}:產品自己的執行紀錄:沒收到(結果照回報手打;產品附回 verify-registry-install 的輸出後用 --record 重記)`)
  if (!state.required) return [`   ⓘ 產品候選驗證:不要求(${state.reason})`]
  if (state.state === 'undeclared') {
    return [`   🔴 產品候選驗證:${state.reason}`,
      `      處理:在帳本這一節寫 productAwaiting —— 有產品在等:[{ "repository": "<owner/repo>", "ref": "<依據>", "waitsFor": [${(state.consumerReports ?? []).map((id) => `"${id}"`).join(', ')}] }];沒有:[{ "none": "<理由>" }](協調者草稿 dsChanges 的 section productAwaiting)`]
  }
  if (state.state !== 'verified' && state.state !== 'unverified') return [`   🔴 產品候選驗證:${state.reason}`]
  if (!state.stop) return [`   ✓ 產品候選驗證:${state.reason}`, ...recordLines]
  return [`   🔔 產品候選驗證(擁有者要求:產品在等的版本,發布前先給候選版,產品跑過它發版要跑的檢查才發):`,
    ...state.consumers.filter((item) => item.problems.length).map((item) => `      ${item.repository}(依據 ${item.ref}):${item.problems.join(';')}`),
    ...recordLines,
    `      要附:候選 PR CI run id、artifact(release-candidate)、產品裝的 tarball sha512、產品自己的執行紀錄(每一格 ${modeIds.join(' / ')} 的結果)→ ${how}`]
}

export function previewUrls(workflow, observation) {
  const preview = workflow.automation?.preview
  if (!preview) return []
  const urls = []
  if (observation.pullRequest?.number) {
    urls.push(preview.pullRequestPattern.replace('{number}', String(observation.pullRequest.number)).replace('{site}', preview.site))
  }
  if (observation.branch) {
    const slug = observation.branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    urls.push(preview.branchPattern.replace('{branchSlug}', slug).replace('{site}', preview.site))
  }
  return urls
}
const PACKAGE_PATHS = Object.freeze({
  '@qijenchen/design-system': 'packages/design-system/package.json',
  '@qijenchen/governance': 'packages/governance/package.json',
  '@qijenchen/storybook-config': 'packages/storybook-config/package.json',
})
const SUCCESS_CONCLUSIONS = new Set(['success', 'neutral', 'skipped'])
const PENDING_STATUSES = new Set(['queued', 'in_progress', 'pending', 'requested', 'waiting'])

export class HumanBoundaryError extends Error {
  constructor(boundary, message) {
    super(message)
    this.name = 'HumanBoundaryError'
    this.boundary = boundary
  }
}

function invariant(condition, message) {
  if (!condition) throw new Error(message)
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function validateReleaseWorkflow(workflow) {
  invariant(workflow?.schemaVersion === 1, 'release workflow schemaVersion must be 1')
  invariant(workflow.profile === 'PRODUCTION_GRADE_SINGLE_OWNER_SMALL_TEAM', 'release workflow must use the standard small-team profile')
  invariant(workflow.decisionAuthority?.engineering === 'AUTO', 'release engineering authority must be AUTO')
  invariant(workflow.decisionAuthority?.ask === 'unresolved-product-ui-ux-ssot-choice', 'only unresolved product/UI/UX SSOT choices may ASK')
  // 釘選 infra/governance/release-workflow.json 的 decisionAuthority.humanOnly(正本 = AGENTS.md「Human-only boundaries」那一句,該檔是抄本;改那一句時三處一起改)
  invariant(
    JSON.stringify(workflow.decisionAuthority?.humanOnly) === JSON.stringify([
      'login', 'mfa', 'oauth', 'owner', 'billing', 'credential-reference', 'plan-external-spend',
      'legal', 'account', 'organization-permission', 'business-commitment',
    ]),
    'human-only boundaries must be exactly the list in AGENTS.md「Human-only boundaries」',
  )
  invariant(workflow.decisionAuthority?.resumeAfterHumanAction === 'AUTO', 'release must resume automatically after a human-only action')
  invariant(workflow.deepAuditReleasePolicy?.iterationBoundary === 'one-branch-one-pr-candidate-validation', 'deep audit must finish candidate validation on one branch and PR')
  invariant(workflow.deepAuditReleasePolicy?.publishAsIterationLoop === false, 'deep audit must never publish as an iteration or test loop')
  invariant(workflow.deepAuditReleasePolicy?.maximumFinalReleasesPerAudit === 1, 'deep audit permits at most one final release')
  invariant(
    workflow.deepAuditReleasePolicy?.additionalReleaseCondition === 'separately-evidenced-post-publish-blocker-or-security-incident',
    'an additional deep-audit release requires a separately evidenced post-publish blocker or security incident',
  )
  invariant(
    JSON.stringify(workflow.deepAuditReleasePolicy?.allowedAdditionalReleaseFailureClasses) === JSON.stringify(['post-publish-blocker', 'security-incident']),
    'deep-audit additional release failure classes are closed',
  )
  invariant(
    JSON.stringify(workflow.deepAuditReleasePolicy?.requiredIncidentFields) === JSON.stringify(['incidentId', 'failureClass', 'publishedVersion', 'evidenceRef']),
    'deep-audit additional releases must bind exact incident evidence fields',
  )
  invariant(
    JSON.stringify(workflow.steps?.map(step => step.id)) === JSON.stringify(['pr-checks', 'merge', 'publish', 'readback', 'consumer']),
    'release workflow must contain exactly the canonical five steps in order',
  )
  invariant(workflow.steps.every(step => step.authority === 'AUTO'), 'every release step must be AUTO')
  // BL-220:readback 的完成條件含發布後的全新專案檢查,執行面必須宣告(否則 readback 永遠 pending,或被誤刪成沒有這一條)。
  invariant(
    workflow.steps.find(step => step.id === 'readback')?.completion?.includes('npm-exact-version-fresh-consumer')
      && /^[A-Za-z0-9._-]+\.ya?ml$/.test(workflow.automation?.publishedConsumerWorkflow?.file || '')
      && typeof workflow.automation?.publishedConsumerWorkflow?.runNamePrefix === 'string'
      && workflow.automation.publishedConsumerWorkflow.runNamePrefix.length > 0,
    'readback must require npm-exact-version-fresh-consumer with a declared publishedConsumerWorkflow',
  )
  // BL-533 C S1:orchestrator 自動合併的 consumer(merge 省略 = automatic)只准是範本鏡像(delivery release-published-pr)。
  // 跑升級交易的 consumer 手上若是退出升級鏈的版本,第 5 步會每一輪都停(withdrawnInstalledRelease 只放行鏡像)——
  // 這種 consumer 只能是 merge: consumer-owned(只開 PR、不擋發版)。
  for (const target of workflow.automation?.consumers ?? []) {
    invariant(consumerMergeMode(target) !== 'automatic' || target.delivery === 'release-published-pr',
      `consumer ${target.repository}:merge automatic(orchestrator 合併)只准用在 delivery release-published-pr(範本鏡像);跑升級交易的 consumer 要設 merge: consumer-owned(BL-533 C S1)`)
  }
  // BL-542 第 1 點:readback 的完成條件含 session 專案資料夾已同步到發布的 commit(執行面是 sessionFolderSyncPlan + syncSessionFolder)
  invariant(
    workflow.steps.find(step => step.id === 'readback')?.completion?.includes('session-project-folder-synced'),
    'readback must require session-project-folder-synced(the session project folder is synced to the published commit)',
  )
  // BL-340:pr-checks 的完成條件含 exact head 過「合併前全套」(怎樣算過只住 scripts/lib/ci-full-suite.mjs,本檔不重述;PR CI 依改動選 job 之後,「必過的 Verify 綠」不再等於全套);執行面是 fullSuiteStepStatus
  invariant(
    workflow.steps.find(step => step.id === 'pr-checks')?.completion?.includes('exact-head-full-ci-green'),
    'pr-checks must require exact-head-full-ci-green(merge needs the exact PR head to pass the pre-merge full suite as judged by scripts/lib/ci-full-suite.mjs)',
  )
  invariant(workflow.legacyMechanisms.every(item => item.standardRelease === 'non-blocking' || item.standardRelease === 'retired'), 'legacy mechanisms must not block standard release')
  // BL-545:產品候選驗證只是合併那一步的停點(不新增步驟、不改完成條件);登記了停點就要有完整設定,而且只在帳本寫了有產品在等時生效
  if (workflow.steps.find(step => step.id === 'merge')?.stops?.includes(PRODUCT_CANDIDATE_MERGE_STOP)) {
    const policy = workflow.productCandidateVerification
    invariant(policy?.gateBefore === 'merge' && policy.mergeStop === PRODUCT_CANDIDATE_MERGE_STOP && policy.activation === 'ledger-product-awaiting'
      && policy.binding === 'candidate-release-content-digest' && /^\.git\/governance-runtime\/[A-Za-z0-9._-]+$/.test(policy.receiptDir || '')
      && typeof policy.candidateArtifact === 'string' && policy.candidateArtifact.length > 0,
    'merge.stops 登記了 product-verification-missing,productCandidateVerification 要寫齊(合併前、只在帳本寫了有產品在等時生效、綁候選的出貨內容指紋、收據在 .git/governance-runtime/ 底下)')
  }
  // BL-486:release-source/ 是 Release 發版當下建的自動化分支(Recover 補建 Release 靠它);沒登記 = 清理流程與 PR 守衛都看不到它
  invariant(
    (workflow.automation?.automationBranchNamespaces ?? []).some(item => item.prefix === RELEASE_SOURCE_PREFIX
      && item.createdBy === `.github/workflows/${workflow.automation.publishWorkflow?.file}` && item.chatWorkingBranch === false && item.cleanup === 'excluded'),
    `automation.automationBranchNamespaces must register ${RELEASE_SOURCE_PREFIX} as a non-chat branch created by the publish workflow and excluded from cleanup`,
  )
  for (const target of workflow.automation?.consumers ?? []) {
    const check = target.requiredCheck
    invariant(check?.context === 'Verify consumer', `consumer ${target.repository} must require Verify consumer`)
    invariant(check.integration === 'githubActions', `consumer ${target.repository} must use GitHub Actions verification`)
    invariant(/^\.github\/workflows\/.+\.ya?ml$/.test(check.producerWorkflow || ''), `consumer ${target.repository} verification workflow is invalid`)
    invariant(['pull_request', 'repository_dispatch'].includes(check.producerEvent), `consumer ${target.repository} verification event is invalid`)
    invariant(['pull-request-head', 'pull-request-base'].includes(check.producerHead), `consumer ${target.repository} verification head binding is invalid`)
    invariant([undefined, 'automatic', 'on-request'].includes(target.upgrade), `consumer ${target.repository} upgrade must be automatic or on-request`)
    invariant([undefined, 'automatic', 'consumer-owned'].includes(target.merge), `consumer ${target.repository} merge must be automatic or consumer-owned`)
  }
  // 第五步的完成條件只算「合併由 orchestrator 負責」的 consumer。一個都沒有的話,`[].every()` 恆真,
  // 第五步會在零筆證據下報 complete(零筆不得當全綠,M37 第八種形狀)—— 設定層就擋掉。
  invariant(
    (workflow.automation?.consumers ?? []).some(target => consumerBlocksRelease(target) && target.upgrade !== 'on-request'),
    'at least one automatically upgraded consumer must be a completion condition of the consumer step',
  )
  return workflow
}

/**
 * 這一輪第五步要升級哪些 consumer、哪些算完成條件:唯一實作在 `scripts/lib/release-consumer-selection.mjs`
 * (on-request 的由來與 merge: consumer-owned 的依據都寫在那一支的檔頭)。這裡只 re-export,
 * 深度稽核的 dim 64/66 證據也 import 同一支 —— 兩處各寫一份就會一邊不升、另一邊卻要它的證據。
 */
export { selectReleaseConsumers, requestedConsumersFromEnv, consumerBlocksRelease, consumerMergeMode }

/**
 * 額外一次 release 的 incident 證據來源。刻意只認明確傳入的環境變數,不做任何推測 ——
 * 「想再發一次」必須是一個有 incident ID、failure class、已發版本與 evidence ref 的具體決定。
 */
export function releaseIncidentFromEnv(env = process.env) {
  const raw = env.RELEASE_ADDITIONAL_INCIDENT
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

export function authorizeDeepAuditPublish(workflow, {
  completedFinalReleases,
  incident = null,
  priorAdditionalReleaseIncidentIds = [],
}) {
  validateReleaseWorkflow(workflow)
  invariant(Number.isInteger(completedFinalReleases) && completedFinalReleases >= 0 && completedFinalReleases <= 1, 'completed deep-audit final releases must be 0 or 1')
  invariant(Array.isArray(priorAdditionalReleaseIncidentIds) && priorAdditionalReleaseIncidentIds.every(value => typeof value === 'string' && value.length > 0), 'prior deep-audit incident IDs are invalid')
  if (completedFinalReleases === 0) {
    invariant(incident === null, 'the one final deep-audit release must not masquerade as an incident release')
    return Object.freeze({ authorization: 'final-release', releaseNumber: 1 })
  }

  invariant(incident && typeof incident === 'object' && !Array.isArray(incident), 'an additional deep-audit release requires incident evidence')
  const required = workflow.deepAuditReleasePolicy.requiredIncidentFields
  invariant(Object.keys(incident).length === required.length && required.every(field => Object.hasOwn(incident, field)), 'incident evidence must contain only the exact required fields')
  invariant(typeof incident.incidentId === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{2,127}$/.test(incident.incidentId), 'incidentId is invalid')
  invariant(!priorAdditionalReleaseIncidentIds.includes(incident.incidentId), 'incidentId already authorized an additional release')
  invariant(workflow.deepAuditReleasePolicy.allowedAdditionalReleaseFailureClasses.includes(incident.failureClass), 'incident failureClass is not eligible for an additional release')
  invariant(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(incident.publishedVersion), 'incident publishedVersion must be exact semver')
  invariant(typeof incident.evidenceRef === 'string' && incident.evidenceRef.length > 0 && incident.evidenceRef !== incident.incidentId, 'incident evidenceRef must be a separate non-empty reference')
  return Object.freeze({ authorization: 'incident-release', incidentId: incident.incidentId })
}

export function loadReleaseWorkflow(path = WORKFLOW_PATH) {
  return validateReleaseWorkflow(readJson(path))
}

/**
 * release:auto 宣告「45 分鐘不收斂就停」,但那行檢查只在**外層**迴圈。
 * gh shim 的 `run watch` 與 `pr checks --watch` 各有一個沒有期限的 for(;;) —— 只要那邊卡住,
 * 就再也回不到外層那行,宣告的逾時等於不存在(2026-09-20 稽核 major)。
 * 期限改成模組層共用,兩個內層迴圈一起看。
 */
let releaseDeadline = null
const deadlineExceeded = () => releaseDeadline !== null && Date.now() > releaseDeadline

function run(command, args, { allowFailure = false, input, env } = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    input,
    env: env || process.env,
    // git 經這裡讀帳本 / 待辦正本(gitShowJson)、ls-tree -r(約 600 KB)、ci.yml:上限走共用的 GIT_OUTPUT_MAX_BYTES ——
    // 待辦正本 2026-12-02 → 12-17 從 0.58 MB 長到 3.47 MB,固定 16 MiB 撐不了幾個月(0.1.0-beta.168 enobufs 包);其餘指令(gh / npm / curl)維持 16 MiB
    maxBuffer: command === 'git' ? GIT_OUTPUT_MAX_BYTES : 16 * 1024 * 1024,
    shell: false,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  if (result.error) throw result.error
  if (result.status !== 0 && !allowFailure) {
    const detail = `${result.stderr || result.stdout}`.trim()
    if (/authentication|not logged|login|oauth|token.*required|HTTP 401/i.test(detail)) {
      // 邊界名取自 release-workflow.json decisionAuthority.humanOnly
      throw new HumanBoundaryError('login/oauth/credential-reference', detail || `${command} authentication is required`)
    }
    if (/two.factor|2fa|mfa/i.test(detail)) {
      throw new HumanBoundaryError('mfa', detail)
    }
    throw new Error(`${command} ${args.join(' ')} failed${detail ? `: ${detail}` : ''}`)
  }
  return { ok: result.status === 0, stdout: result.stdout.trim(), stderr: result.stderr.trim() }
}

// 2026-08-11 anti-self-lock fix:gh 憑證來源接上專案 canonical credential reference
//(~/.config/qijenchen-governance/github-token,與 git push / PR / merge 同一條已驗證通道)。
// gh 自己存的 OAuth token 過期不該擋住流程——憑證存在,只是 gh 讀錯地方。
// 環境已有 GH_TOKEN/GITHUB_TOKEN 時尊重之;credential 檔不存在則維持原行為(fail-closed 到
// login 邊界)。此為 credential reference 消費,非 secret 落地:token 只進子行程環境。
const GOVERNANCE_TOKEN_PATH = join(homedir(), '.config', 'qijenchen-governance', 'github-token')
function governanceGhEnv() {
  if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN) return process.env
  try {
    const token = readFileSync(GOVERNANCE_TOKEN_PATH, 'utf8').trim()
    if (token) return { ...process.env, GH_TOKEN: token }
  } catch { /* 無 credential 檔 → 原行為 */ }
  return process.env
}

// 2026-08-11 anti-self-lock fix(user directive):gh 的 Go TLS 在 sandbox 內不信代理憑證,
// 但 curl 可通(同 token 已實測 merge PR)。以下 shim 把 orchestrator 用到的八種 gh 形狀
// 翻譯成 GitHub REST + curl;未涵蓋的形狀 fallback 原 gh(會顯性 TLS 失敗,不靜默)。
function governanceGitHubToken() {
  let token = ''
  try { token = readFileSync(GOVERNANCE_TOKEN_PATH, 'utf8').trim() } catch { /* fallthrough */ }
  return token || process.env.GH_TOKEN || process.env.GITHUB_TOKEN || ''
}
/**
 * 一段讀 GitHub 的工作(防線健康、推送前預看、合併前停點)的總時限:時間到就照實回「讀不到」(timedOut,不是 ok),由各自的判定照「讀不到 ≠ 沒事」擋下。
 * 0.1.0-beta.169:curl 沒有時限、每個 5xx 各重試好幾次,推送前那一支卡超過 8 分鐘、一個字都不印。
 *   - 送出第一個請求之前先印一行在做什麼(stderr;release:auto 每輪都會進來,十分鐘內讀過、一個請求都不用送的那幾輪不印);結束時指名讀不到的是哪幾輪、有幾個請求沒讀到
 *   - 跑完的那幾輪讀過就沿用(settled-github-reads.mjs);時間到之前讀到的都已存下,再跑一次從那裡接著讀
 *   - job 清單只用前面一部分時間,剩下的留給後面的段落(保護設定、這條分支的 CI)
 * 巢狀呼叫沿用外層那一段(同一個時限、同一份「讀不到」的紀錄)。只管 GET;會改東西的請求不看它。
 */
export const GITHUB_READ_BUDGET_MS = 4 * 60 * 1000
const GITHUB_JOB_READ_SHARE = 0.65
let gitHubReads = null
const readTimedOut = () => ({ code: 0, ok: false, text: '', timedOut: true })
export function withGitHubReadBudget(what, fn, { ms = GITHUB_READ_BUDGET_MS, now = Date.now, store = settledReadStore(settledReadsDirectory()), print = line => console.error(line), fetch = curlGitHubParallel } = {}) {
  if (gitHubReads) return fn()
  const minutes = Math.round(ms / 6000) / 10
  const started = now()
  const budget = { deadline: started + ms, missed: 0, now }
  budget.jobDeadline = started + ms * GITHUB_JOB_READ_SHARE
  let announced = false
  budget.announce = () => { if (!announced) print(`⏳ ${what}:讀 GitHub 上最近的檢查紀錄(最多 ${minutes} 分鐘)`); announced = true }
  const settled = settledReads((paths, options = {}) => { budget.announce(); return fetch(paths, options.jobs ? { deadline: budget.jobDeadline, serverErrorRetries: 0 } : {}) }, { store, note: line => print(`   ${line}`) })
  budget.batch = settled.read
  gitHubReads = budget
  try { return fn() } finally {
    gitHubReads = null
    const unread = settled.unread()
    if (unread.length) print(`   讀不到 ${unread.length} 輪(讀不到不等於沒事,照樣擋):${unread.map(item => `${item.runId}(${item.problem})`).join('、')}`)
    if (budget.missed) print(`   ${minutes} 分鐘到了,還有 ${budget.missed} 個請求沒讀到;讀到的都存下了,再跑一次會從那裡接著讀`)
  }
}
/** 讀過的紀錄放哪:發版在乾淨副本跑時跟 session 專案共用同一份(同一個 repo 才算;同 skillRunGitDirectories),不進版控 */
function settledReadsDirectory() {
  const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' })
  const own = common.status === 0 && common.stdout.trim() ? common.stdout.trim() : gitOwnedPath(ROOT, '.git/')
  return join(skillRunGitDirectories(own).at(-1), 'governance-runtime', 'settled-github-reads')
}
/** 給 githubBatch 用:在上面那一段裡就走沿用 + 時限,不在就照舊直接讀 */
const gitHubReadBatch = paths => (gitHubReads ? gitHubReads.batch(paths) : curlGitHubParallel(paths))
/** 這個請求還有多少時間(毫秒);沒有時限 → null */
const readTimeLeft = (deadline = null) => {
  const limits = [deadline, gitHubReads?.deadline].filter(Number.isFinite)
  return limits.length ? Math.min(...limits) - (gitHubReads?.now ?? Date.now)() : null
}
const missedRead = () => { if (gitHubReads) gitHubReads.missed += 1; return readTimedOut() }
/** 單一請求最多幾秒(GitHub 自己的上限是 10 秒回 502;連線卡死時不陪它等) */
const GITHUB_REQUEST_MAX_SECONDS = 30
// rounds = 這一批要排幾輪(平行上限以外的在排隊;--max-time 從每個請求自己開始算):平分剩下的時間,讓 curl 自己準時收尾、印得出每一個的狀態碼
const curlTimeArgs = (left, rounds = 1) => (left === null ? [] : ['--connect-timeout', '10', '--max-time', String(Math.max(1, Math.min(GITHUB_REQUEST_MAX_SECONDS, Math.round(left / 1000 / rounds))))])

const gitHubApiUrl = path => (/^https?:/.test(path) ? path : `https://api.github.com/${path.replace(/^\//, '')}`)
const gitHubBaseHeaders = token => ['-H', `Authorization: Bearer ${token}`,
  '-H', 'Accept: application/vnd.github+json', '-H', 'User-Agent: release-orchestrator']

// 請求還沒送出去的 curl 結束碼:5、6 代理 / 主機名稱解不開,7 連不上,35 TLS 交握沒完成(https://curl.se/docs/manpage.html「EXIT CODES」)
const CURL_EXIT_NOT_SENT = new Set([5, 6, 7, 35])
// 請求本文走標準輸入,不放命令列參數:Linux 單一參數上限 131,072 位元組(MAX_ARG_STRLEN)、macOS 全部參數合計約 1 MB,
// 合併時自己串的 squash 說明(squashMessageFor)會超過 → spawn E2BIG,合併那一步失敗(與 BL-474 的 GitHub Release 說明同因)。
// 唯讀的 GET 遇到 5xx 照 gitHubRetryDelayMs 再讀(1、4、9 秒):讀一次就定論會把「GitHub 當下慢」當成讀不到,停在合併或發布之前。
// 會改東西的(PUT / POST / PATCH / DELETE)收到 5xx、或送出後斷線都不重送:伺服器可能已經做完,照實回碼,由下一輪讀回狀態判;
// 只有 curl 說請求還沒送出去(CURL_EXIT_NOT_SENT)才重試。`wait(ms)` 可注入(測試不真的睡)。
export function curlGitHub(method, path, { headers = [], body = null, token = null, follow = false, wait = ms => sleep(ms) } = {}) {
  if (method === 'GET') gitHubReads?.announce()
  const url = gitHubApiUrl(path)
  // follow:job 日誌回 302 轉到儲存主機;curl -L 換主機時不帶自訂的 Authorization 過去(7.58 起;ci-instrument-rerun.yml「讀」同一條)
  const args = ['-sS', ...(follow ? ['-L'] : []), '-X', method, ...gitHubBaseHeaders(token || governanceGitHubToken()),
    '-w', '\n__HTTP_STATUS__:%{http_code}']
  for (const header of headers) args.push('-H', header)
  if (body !== null) args.push('-H', 'Content-Type: application/json', '--data-binary', '@-')
  args.push(url)
  for (let attempt = 0; ; attempt += 1) {
    const left = method === 'GET' ? readTimeLeft() : null
    if (left !== null && left <= 0) return missedRead()
    const result = spawnSync('curl', [...curlTimeArgs(left), ...args], { encoding: 'utf8', input: body ?? '', maxBuffer: (follow ? 128 : 16) * 1024 * 1024 })
    if (result.error) throw result.error
    const raw = `${result.stdout}`
    const marker = raw.lastIndexOf('__HTTP_STATUS__:')
    // 讀到一半就斷(時限到、連線斷)時 curl 照樣印 200:結束碼不是 0 的 GET 不算有回應,不把半份內容當成讀到
    const code = marker >= 0 && !(method === 'GET' && result.status !== 0) ? Number(raw.slice(marker + 16).trim()) : 0
    const text = marker >= 0 ? raw.slice(0, marker).replace(/\n$/, '') : raw
    // 瞬時網路抖動(HTTP 0 = curl 連線層失敗)重試兩次再定論,避免長輪詢被單次抖動打斷
    if (code === 0 && attempt < 2 && (method === 'GET' || CURL_EXIT_NOT_SENT.has(result.status))) {
      if (left !== null && left <= 3000) return missedRead()
      wait(3000)
      continue
    }
    const delay = method === 'GET' && code >= 500 ? gitHubRetryDelayMs({ code }, attempt) : null
    if (delay !== null && (left === null || left > delay)) { wait(delay); continue }
    return { code, ok: code >= 200 && code < 300, text }
  }
}
/**
 * 一次平行送多個**唯讀 GET**(同一支 curl 的 `--parallel`),回傳與 paths 同序、形狀同 curlGitHub。
 * 只給「彼此獨立、全部只讀」的查詢用(排程監看)。為什麼:逐一打 6 支監看實測 27 秒(每次 0.7–2.4 秒);
 * 同樣 12 個查詢平行一批 2.8 秒。每個回應寫進自己的暫存檔,以 `%{urlnum}` 對回第幾個(curl 印 -w 的順序是
 * **完成順序**,不是送出順序);連線層失敗(HTTP 0)或對不回的那幾個,`retry` 逐一再打(預設 curlGitHub,自己有重試)。
 * 整批都是 0(斷網 / 代理拒絕 / curl 太舊不認 `--parallel`)時只拿第一個探一次:探得通就照常逐一重打,
 * 探不通就整批照實回 0 —— 不逐一重打每一個(12 個 × 每個約 6 秒重試 = 一條只講不擋的監看讓 status 多卡一分多鐘)。
 * `token` / `retry` 可注入,給測試用假伺服器驗「回傳順序 = paths 順序」。
 * 讀到 HTTP 錯時照 GitHub 官方做法再讀(0.1.0-beta.167;release:status 讀 run 清單、排程、contents 原本遇到 403 / 5xx 一次就定論成讀不到):
 *   - 403 / 429 是限流才再讀(有 retry-after,或內文寫 rate limit;429 一律算限流);沒有這些訊號的 403 是權限,不再讀
 *    (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api「Exceeding the rate limit」;
 *     https://github.com/octokit/plugin-retry.js 預設也不重試 403)。
 *   - 有 retry-after → 等那麼多秒;沒有 → 至少等一分鐘;一直失敗 → 指數加長(retry-after 或 60 秒 × 2^已重試次數),最多再讀
 *     GITHUB_RATE_LIMIT_RETRIES 次(https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api
 *    「Handle rate limit errors appropriately」;https://github.com/octokit/plugin-throttling.js 沒有 retry-after 時預設也等 60 秒)。
 *   - x-ratelimit-remaining 是 0(主要額度用完):官方要等到 x-ratelimit-reset(最長一小時)才能再送;讀狀態不等這麼久,照實回碼
 *    (不再送就不違反官方)。
 *   - 5xx 分開處理:照 octokit plugin-retry 的預設,最多再讀 GITHUB_SERVER_ERROR_RETRIES 次、第 n 次前等 n² 秒
 *    (https://github.com/octokit/plugin-retry.js src/error-request.ts 的 retryAfter = (retryCount + 1)²)。
 *   - 再讀一律一個一個送(官方:避開次級限流要「serially instead of concurrently」);第一批平行上限 12,遠低於官方寫的同時 100 個。
 *   - `serverErrorRetries`:5xx 最多再讀幾次(預設照上面);job 清單給 0 —— 一頁太大的 5xx 重讀同一個網址不會好,由 settledReads 換小一點的頁。
 *   - `deadline`(毫秒時刻)或 withGitHubReadBudget 的時限:有時限就分批送(每批 GITHUB_TIMED_BATCH 個),時間到還沒讀到的回 timedOut
 *    (code 0、ok false),已讀到的照常回。
 *   同一輪要再讀的幾個合起來等一次(取最長的那個等待,每個都不短於自己的下限)。再讀仍不行 → 回最後那一次的 HTTP 碼
 *  (呼叫端照實記量不到、指名碼),不讀成綠。`wait(ms)` 可注入(測試記下每一輪等多久、不真的睡)。
 */
export const GITHUB_RATE_LIMIT_RETRIES = 2
export const GITHUB_SERVER_ERROR_RETRIES = 3
/** 第 attempt 次再讀之前要等幾毫秒;null = 不再讀(純函式,判定表見 release-workflow.test.mjs)。 */
export function gitHubRetryDelayMs({ code, retryAfter = null, remaining = null, text = '' }, attempt) {
  if (code === 403 || code === 429) {
    if (attempt >= GITHUB_RATE_LIMIT_RETRIES) return null
    const after = /^\d+$/.test(String(retryAfter ?? '').trim()) ? Number(String(retryAfter).trim()) : null
    if (after !== null) return after * 1000 * 2 ** attempt
    if (String(remaining ?? '').trim() === '0') return null
    if (code === 429 || /rate limit/i.test(String(text))) return 60_000 * 2 ** attempt
    return null
  }
  if (code >= 500 && code <= 599) return attempt < GITHUB_SERVER_ERROR_RETRIES ? 1000 * (attempt + 1) ** 2 : null
  return null
}
const GITHUB_PARALLEL_MAX = 12
const GITHUB_TIMED_BATCH = 4 * GITHUB_PARALLEL_MAX
export function curlGitHubParallel(paths, { token = null, retry = path => curlGitHub('GET', path), wait = ms => sleep(ms), deadline = null, serverErrorRetries = GITHUB_SERVER_ERROR_RETRIES } = {}) {
  if (!paths.length) return []
  gitHubReads?.announce()
  // 剩不到一分鐘就一批只送不必排隊的那麼多
  const batchSize = (readTimeLeft(deadline) ?? 0) > 60_000 ? GITHUB_TIMED_BATCH : GITHUB_PARALLEL_MAX
  if (readTimeLeft(deadline) !== null && paths.length > batchSize) {
    const options = { token, retry, wait, deadline, serverErrorRetries }
    return [...curlGitHubParallel(paths.slice(0, batchSize), options), ...curlGitHubParallel(paths.slice(batchSize), options)]
  }
  if ((readTimeLeft(deadline) ?? 1) <= 0) return paths.map(() => missedRead())
  let dir
  try { dir = mkdtempSync(join(tmpdir(), 'release-monitors-')) } catch { return paths.map(path => retry(path)) }
  try {
    // 一批讀:回 Map<paths 的索引, { code, retryAfter, remaining }>(curl 印 -w 的順序是完成順序,以 %{urlnum} 對回)
    const readBatch = (indexes, parallelMax) => {
      const left = readTimeLeft(deadline)
      const args = [...curlTimeArgs(left, Math.ceil(indexes.length / parallelMax)), '-sS', '--parallel', '--parallel-max', String(parallelMax), ...gitHubBaseHeaders(token ?? governanceGitHubToken()),
        '-w', '%{urlnum} %{http_code} %header{retry-after}|%header{x-ratelimit-remaining}|%{exitcode}\n']
      for (const index of indexes) args.push('-o', join(dir, `${index}.json`), gitHubApiUrl(paths[index]))
      const result = spawnSync('curl', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...(left === null ? {} : { timeout: Math.max(0, Math.ceil(left)) + 2000 }) })
      if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error
      const meta = new Map()
      for (const line of `${result.stdout}`.split('\n')) {
        const match = /^(\d+) (\d{3})(?: ([^|]*)\|([^|]*)(?:\|(\d+))?)?$/.exec(line.trim())
        if (match && indexes[Number(match[1])] !== undefined) meta.set(indexes[Number(match[1])], { code: Number(match[5] ?? 0) === 0 ? Number(match[2]) : 0, retryAfter: match[3]?.trim() || null, remaining: match[4]?.trim() || null })
      }
      return meta
    }
    const readBody = index => { try { return readFileSync(join(dir, `${index}.json`), 'utf8') } catch { return null } }
    const first = readBatch(paths.map((_, index) => index), GITHUB_PARALLEL_MAX)
    const timeUp = () => (readTimeLeft(deadline) ?? 1) <= 0
    const settled = new Map()
    if (timeUp()) paths.forEach((_, index) => { if (!first.get(index)?.code) settled.set(index, missedRead()) })
    if (!settled.size && paths.every((_, index) => !first.get(index)?.code)) {
      const probe = retry(paths[0])
      if (!probe?.code) return paths.map((_, index) => (index === 0 && probe ? probe : { code: 0, ok: false, text: '' }))
      settled.set(0, probe)
    }
    const headers = new Map()
    const responses = paths.map((path, index) => {
      if (settled.has(index)) return settled.get(index)
      const code = first.get(index)?.code || 0
      if (code === 0) return timeUp() ? missedRead() : retry(path)
      const text = readBody(index)
      if (text === null) return retry(path)
      headers.set(index, first.get(index))
      return { code, ok: code >= 200 && code < 300, text }
    })
    const attempts = new Map()
    for (;;) {
      const due = []
      responses.forEach((response, index) => {
        if (!response || response.ok) return
        if (response.code >= 500 && (attempts.get(index) ?? 0) >= serverErrorRetries) return
        const delay = gitHubRetryDelayMs({ code: response.code, ...(headers.get(index) ?? {}), text: response.text }, attempts.get(index) ?? 0)
        if (delay !== null) due.push({ index, delay })
      })
      if (!due.length) return responses
      const pause = Math.max(...due.map(item => item.delay))
      // 等不到下一次就結束:照實回最後那一次的碼,不把時間等光
      if ((readTimeLeft(deadline) ?? Infinity) <= pause) return responses
      wait(pause)
      const indexes = due.map(item => item.index)
      for (const index of indexes) attempts.set(index, (attempts.get(index) ?? 0) + 1)
      const again = readBatch(indexes, 1)
      for (const index of indexes) {
        const code = again.get(index)?.code || 0
        const text = code ? readBody(index) : null
        if (text === null) { responses[index] = timeUp() ? missedRead() : retry(paths[index]); headers.delete(index); continue }
        responses[index] = { code, ok: code >= 200 && code < 300, text }
        headers.set(index, again.get(index))
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
function shimDone(response, { allowFailure, label, mapText = null }) {
  if (!response.ok) {
    if (allowFailure) return { ok: false, stdout: '', stderr: `HTTP ${response.code}` }
    // 邊界名取自 release-workflow.json decisionAuthority.humanOnly
    if (response.code === 401) throw new HumanBoundaryError('login/oauth/credential-reference', `HTTP 401 for ${label}`)
    throw new Error(`${label} failed: HTTP ${response.code}: ${response.text.slice(0, 300)}`)
  }
  return { ok: true, stdout: mapText === null ? response.text : mapText, stderr: '' }
}
/**
 * gh-shim 每種 `--json` 形狀的欄位對照:gh 的欄位名 → 從 GitHub REST 回應取值(BL-281 (b),2026-12-06)。
 *
 * shim 與真 gh 是**兩份平行實作**。真 gh 的 `--json a,b,c` 只回那幾欄;shim 以前回一組寫死的欄位,呼叫端要的欄位
 * shim 沒對應時讀到 undefined、零報錯。0.1.0-beta.160 實例:`run list` 少 displayTitle / headBranch →
 * selectPublishedConsumerRun 永遠 null → 發布後檢查 run 47616202208 早已 success,readback 仍空等 45 分逾時。
 * 單元測試餵的是真 gh 的完整欄位,所以一直綠。
 *
 * 現在:呼叫端要了表上沒有的欄位 → 丟錯(程式寫錯,不是 allowFailure 會吞掉的讀取失敗);回傳只含要的那幾欄(與真 gh 同形)。
 * 契約測試(infra/governance/test/release-workflow.test.mjs「gh-shim 契約」)從原始碼列出每個 --json 呼叫點,
 * 以 REST 形狀的假回應逐欄驗 shim 真的回得出來;拿掉任一欄就紅。REST 欄位名 2026-12-06 以本 repo 實際回應核對過。
 * 取值函式收的參數:run list / pr checks / release view = 那一筆 REST 物件;pr view / pr list = { pull, detail }
 *(detail = /pulls/<n> 的完整回應,只有 pr view 有;list 的列沒有 mergeable)。
 */
const pullState = ({ pull, detail }) => (pull.merged_at || detail?.merged ? 'MERGED' : `${pull.state || ''}`.toUpperCase())
const pullMergeable = ({ pull, detail }) => {
  const value = detail?.mergeable ?? pull.mergeable
  return value === true ? 'MERGEABLE' : value === false ? 'CONFLICTING' : 'UNKNOWN'
}
const GH_SHIM_PULL_FIELDS = Object.freeze({
  number: ({ pull }) => pull.number,
  state: pullState,
  mergeStateStatus: ({ pull, detail }) => `${detail?.mergeable_state || pull.mergeable_state || ''}`.toUpperCase(),
  mergeable: pullMergeable,
  headRefOid: ({ pull }) => pull.head?.sha,
  baseRefOid: ({ pull }) => pull.base?.sha,
  url: ({ pull }) => pull.html_url,
  title: ({ pull }) => pull.title,
  body: ({ pull }) => pull.body,
  headRefName: ({ pull }) => pull.head?.ref,
  baseRefName: ({ pull }) => pull.base?.ref,
  mergeCommit: ({ pull }) => (pull.merge_commit_sha ? { oid: pull.merge_commit_sha } : null),
  isDraft: ({ pull }) => pull.draft === true,
  createdAt: ({ pull }) => pull.created_at,
  mergedAt: ({ pull }) => pull.merged_at,
  closedAt: ({ pull }) => pull.closed_at,
})
export const GH_SHIM_JSON_FIELDS = Object.freeze({
  'run list': Object.freeze({
    attempt: (run) => run.run_attempt,
    conclusion: (run) => run.conclusion,
    createdAt: (run) => run.created_at,
    databaseId: (run) => run.id,
    displayTitle: (run) => run.display_title,
    event: (run) => run.event,
    headBranch: (run) => run.head_branch,
    headSha: (run) => run.head_sha,
    name: (run) => run.name,
    number: (run) => run.run_number,
    startedAt: (run) => run.run_started_at,
    status: (run) => run.status,
    updatedAt: (run) => run.updated_at,
    url: (run) => run.html_url,
    workflowDatabaseId: (run) => run.workflow_id,
    workflowName: (run) => run.name,
  }),
  'pr view': GH_SHIM_PULL_FIELDS,
  'pr list': GH_SHIM_PULL_FIELDS,
  'release view': Object.freeze({
    createdAt: (release) => release.created_at,
    databaseId: (release) => release.id,
    isDraft: (release) => release.draft,
    isImmutable: (release) => Boolean(release.immutable),
    isPrerelease: (release) => release.prerelease,
    name: (release) => release.name,
    publishedAt: (release) => release.published_at,
    tagName: (release) => release.tag_name,
    targetCommitish: (release) => release.target_commitish,
    url: (release) => release.html_url,
  }),
  // shimRowFromStatus 已經是 gh 的欄位名;這張表只負責「要的欄位必須存在」。
  'pr checks': Object.freeze({
    bucket: (row) => row.bucket,
    name: (row) => row.name,
    state: (row) => row.state,
    workflow: (row) => row.workflow,
  }),
})

/**
 * 依 `--json` 要的欄位做投影器。沒有 `--json` = 表上全部欄位(呼叫端都有帶;保留給除錯)。
 * 要了表上沒有的欄位 → 丟錯指名哪一欄、哪一種形狀;值是 undefined 的一律寫成 null(鍵一定在,與真 gh 同:要的欄位一定出現)。
 */
export function ghShimJsonProjector(args, shape, { label = `gh-shim ${shape}`, jsonFields = GH_SHIM_JSON_FIELDS } = {}) {
  const table = jsonFields[shape]
  if (!table) throw new Error(`${label}: gh-shim 沒有「${shape}」這種形狀的欄位對照`)
  const requested = flagValue(args, '--json')
  const fields = requested ? requested.split(',').map(field => field.trim()).filter(Boolean) : Object.keys(table)
  const missing = fields.filter(field => !Object.hasOwn(table, field))
  if (missing.length) {
    throw new Error(`${label}: --json 要的 ${missing.join(', ')} 在 gh-shim「${shape}」沒有對應 —— shim 與真 gh 是兩份平行實作,` +
      `缺欄位會讓呼叫端靜默讀到 undefined(BL-281;0.1.0-beta.160 readback 空等 45 分)。在 GH_SHIM_JSON_FIELDS 補上這一欄。`)
  }
  return source => Object.fromEntries(fields.map(field => [field, table[field](source) ?? null]))
}
function shimRowFromStatus(status, conclusionRaw, name, workflow) {
  const done = status === 'completed'
  const conclusion = `${conclusionRaw || ''}`
  const bucket = !done ? 'pending'
    : conclusion === 'success' ? 'pass'
    : ['neutral', 'skipped'].includes(conclusion) ? 'skipping'
    : conclusion === 'cancelled' ? 'cancel' : 'fail'
  return { bucket, name, state: done ? conclusion : 'pending', workflow }
}
/**
 * BL-478(2026-12-13):`pr checks --required --watch` 什麼時候下判定(純函式,判定表在 release-workflow.test.mjs)。
 *   有列還沒完成(含 ruleset 要、這個 head 還沒有 check-run 的 expected 列)→ pending;全部 pass / skipping → ok;
 *   有 fail / cancel 的列:這個 head 上還有 run 在跑(runInProgress === true)→ pending —— 那一列可能是被取代那一輪留下的;
 *   沒有在跑 → failed;讀不到(null)→ failed 並註明讀不到(照紅停,不放行)。
 * 起因:PR 193 release:auto 觸發全套(草稿 → 正式)後,concurrency 取消了依改動那一輪,它的 Verify 以取消收尾、在全套那一輪的
 * Verify 出現之前一直是這個 head 上最新的一列;舊寫法一看到 cancel 就判紅,release:auto exit 1(M37 第八種形狀:取消 = 沒有裁決)。
 */
export function requiredWatchVerdict(watched, { runInProgress } = {}) {
  if (!watched.length || watched.some(row => row.bucket === 'pending')) return { state: 'pending' }
  const failed = watched.filter(row => row.bucket === 'fail' || row.bucket === 'cancel')
  if (!failed.length) return { state: 'ok' }
  if (runInProgress === true) return { state: 'pending', superseded: failed.map(row => row.name) }
  return { state: 'failed', failed: failed.map(row => row.name), runInProgressUnreadable: runInProgress === null }
}

/** 這個 head 上還有沒有 run 沒跑完(任何 workflow);讀不到 = null(呼叫端不得當成「沒有」)。只看第一頁 100 筆:清單新到舊,在跑的在前。 */
export function headHasRunInProgress(repository, headSha, transport = curlGitHub) {
  const response = transport('GET', `repos/${repository}/actions/runs?head_sha=${headSha}&per_page=100`)
  if (!response.ok) return null
  try {
    const runs = JSON.parse(response.text).workflow_runs
    if (!Array.isArray(runs)) return null
    return runs.some(run => run?.head_sha === headSha && run?.status !== 'completed')
  } catch {
    return null
  }
}

/**
 * 同一個「名稱 / workflow / 事件」只留開始時間最新的那一列 —— 與真 gh 的 pr checks 同一條規則
 *(cli/cli v2.105.0 pkg/cmd/pr/checks/aggregate.go#L96-L119 eliminateDuplicates:依 startedAt 由新到舊、
 * 鍵 = Name/Workflow.Name/Event)。shim 與真 gh 是兩份平行實作(BL-281 同族),少了這一步就把被取代的那一輪也算進來。
 * 2026-12-13 錨(BL-474,PR 194 head 53d8ffdae):release:auto 草稿 → 正式時,同一個 head 上依改動那一輪被 concurrency
 * 取消、它的必過項 Verify(tsc + tests + compile + build)以紅收尾;全套那一輪 92 個 job 全綠,真 gh 讀到必過 1 列綠,
 * shim 兩輪都讀(一綠一紅)→ pr-checks failed。
 * 輸入每項 { key, startedAt, ... };回傳保留原順序、每個 key 只剩最新那一項(同時間取先出現的)。
 */
export function latestCheckRows(items) {
  const startedAt = item => Date.parse(item.startedAt || '') || 0
  const winner = new Map()
  for (const item of items) {
    const current = winner.get(item.key)
    if (!current || startedAt(item) > startedAt(current)) winner.set(item.key, item)
  }
  return items.filter(item => winner.get(item.key) === item)
}
export function shimCheckRows(repository, headSha, transport = curlGitHub) {
  const response = transport('GET', `repos/${repository}/commits/${headSha}/check-runs?per_page=100&page=1`)
  if (response.ok) {
    // BL-288:一頁最多 100 筆;以前只讀第一頁 —— 超過 100 個 check 時後面的被截掉,讀到的那幾個綠就被讀成全綠。
    // 逐頁讀到 total_count(或某頁不滿 100);任一頁讀不到 = 整份讀不到(null,交給呼叫端 fail closed)。
    const runs = []
    let body = JSON.parse(response.text)
    for (let page = 1; ; page += 1) {
      if (!Array.isArray(body.check_runs)) return null
      const batch = body.check_runs
      runs.push(...batch)
      const total = Number.isInteger(body.total_count) ? body.total_count : null
      if (total !== null && runs.length >= total) break
      if (batch.length < 100) {
        if (total !== null) return null // 不滿一頁卻比總數少 = 沒讀齊,不是只有這些
        break
      }
      const next = transport('GET', `repos/${repository}/commits/${headSha}/check-runs?per_page=100&page=${page + 1}`)
      if (!next.ok) return null
      body = JSON.parse(next.text)
    }
    // 同名不只一列時才需要知道每一列屬於哪個 workflow / 事件(check-run 本身只帶 check_suite.id):
    // 用這個 head 的 workflow runs 對 check_suite_id。讀不到或讀不齊 = 整份讀不到(null),不得退回只用名字去重而藏掉紅燈。
    const suiteRun = new Map()
    if (new Set(runs.map(item => item.name)).size !== runs.length) {
      const runsResponse = transport('GET', `repos/${repository}/actions/runs?head_sha=${headSha}&per_page=100`)
      if (!runsResponse.ok) return null
      const listed = JSON.parse(runsResponse.text)
      const workflowRuns = listed.workflow_runs || []
      if (Number.isInteger(listed.total_count) && workflowRuns.length < listed.total_count) return null
      for (const run of workflowRuns) suiteRun.set(run.check_suite_id, run)
    }
    return latestCheckRows(runs.map(item => {
      const run = suiteRun.get(item.check_suite?.id)
      const source = run ? `${workflowKeyOf(run)}/${run.event}` : `${item.app?.slug || item.app?.name || ''}/`
      return { item, startedAt: item.started_at, key: `${item.name}/${source}` }
    })).map(({ item }) => shimRowFromStatus(item.status, item.conclusion, item.name, item.app?.name || ''))
  }
  // 2026-08-12 fallback:fine-grained token 的 Checks 讀取權可能只涵蓋部分 repo(403),
  // 但 Actions 讀取權可用 — required check(如 WM 的「Verify consumer」)本就是 Actions job,
  // 由 runs?head_sha → jobs 推導同一份列表,語意等價。
  if (response.code !== 403) return null
  const runsResponse = transport('GET', `repos/${repository}/actions/runs?head_sha=${headSha}&per_page=100`)
  if (!runsResponse.ok) return null
  const listedRuns = JSON.parse(runsResponse.text)
  // 讀不齊 = 讀不到:以前只讀 20 輪也不看總數,排在後面那一輪的 check 會從清單消失
  if (!Array.isArray(listedRuns.workflow_runs) || listedRuns.workflow_runs.length < (listedRuns.total_count ?? 0)) return null
  const rows = []
  for (const run of listedRuns.workflow_runs) {
    const runJobs = readRunJobs((path) => transport('GET', path), `repos/${repository}/actions/runs/${run.id}/jobs`)
    // BL-281 同族(2026-12-06):以前讀不到某一輪的 jobs 就 `continue` —— 那一輪的 check 從清單消失,
    // 「剩下的都綠」就被讀成全綠(讀不到 ≠ 沒有)。整份讀不齊 = 讀不到,交給呼叫端 fail closed。
    // 每一頁都要讀(readRunJobs):只讀第一頁時,後面的 job 一樣會從清單消失。
    if (!runJobs) return null
    for (const job of runJobs) {
      rows.push({ job, run, startedAt: job.started_at, key: `${job.name}/${workflowKeyOf(run)}/${run.event}` })
    }
  }
  return latestCheckRows(rows).map(({ job, run }) => shimRowFromStatus(job.status, job.conclusion, job.name, run.name || ''))
}
/** 哪一支 workflow:run.name 不能用 —— ci.yml 設了 run-name 之後它每一輪都不同,被取代的那一輪就去不掉(BL-474 又回來) */
const workflowKeyOf = (run) => run.workflow_id ?? run.path ?? run.name
function flagValue(args, flag) {
  const index = args.indexOf(flag)
  return index >= 0 ? args[index + 1] : null
}
/**
 * BL-471:GitHub 的 squash 預設說明(COMMIT_MESSAGES)只收最新的 250 個 commit。
 * 錨:0.1.0-beta.162(PR 190,824 個 commit)合併後,squash 說明從第 575 個 commit 才開始收,
 * 勘誤行指名的 746e135f 是第 470 個 → scripts/gates/static/backlog-reconcile.mjs 的 squash 型勘誤在 main 上判 E2,
 * protected main 紅、發布被擋。該檢查的前提是「squash 說明 = PR 每個 commit 的說明串起來」(該檔檔頭判定段「squash 型」),
 * 所以超過上限時改由本機 git 串出全部說明、合併時明寫;格式照 GitHub(「* 」+ 每個 commit 的說明,由舊到新)。
 * 沒超過就不帶欄位(行為與 GitHub 預設相同);超過卻串不齊(本機缺 commit、數量對不上)→ 不合併(M37:說明齊全要直接驗)。
 * 串出來太大 → 只留出處與主線還要讀的行(SQUASH_MESSAGE_MAX_BYTES);「跳過 CI / 部署」的字樣不帶進主線(withoutSkipMarkers)。
 */
export const GITHUB_SQUASH_DEFAULT_COMMIT_CAP = 250

/**
 * 自己串的說明最多幾位元組。超過就不逐則列,只留三樣:筆數、讀回逐則說明的指令(refs/pull/<號>/head 在分支刪掉後仍讀得到)、主線還要讀的行(LINES_READ_ON_MAIN)。
 * 這樣還超過 → 主線還要讀的行只留最近一次知識整理的(PRUNE_RECORD);再超過 → 不合併,印出大小。
 * 為什麼要上限:GitHub 列執行紀錄時每一筆都帶整份說明(head_commit.message)。0.1.0-beta.168 有三千多個 commit、串起來 2.4 MB,
 * 主線那一頁只要 7 筆就超過 curlGitHub 的 16 MiB → 讀不到主線 CI,發布停住。
 * 250,000:主線一頁最多讀 50 筆(protectedMainCiRows、planCiRerun),50 份仍在 16 MiB 內;也低於自己串、送過、讀回齊全的最大一次(PR 199,299,693)。
 */
export const SQUASH_MESSAGE_MAX_BYTES = 250_000
/**
 * 不逐則列時仍要留的行,連同那個 commit 的標題行:開工作階段的檢查到主線上找最近一次知識整理,讀它的基準、算距上次全盤幾天
 *(session_start_governance_check.sh last_prune_commit:同一則說明裡要有整理的標題行與 Phase0-After)。不留就退回上一版的基準,之後每次開工都誤報。
 */
const LINES_READ_ON_MAIN = /^(?:Phase0-After|Prune-Items|Prune-Scope|Prune-Priority):/
/** 一則知識整理:標題行 + 量過的 Phase0-After,判法同 session_start_governance_check.sh last_prune_commit(這裡的標題行已經帶「* 」) */
const PRUNE_RECORD = /^\* (?:prune(?:\([^)]*\))?!?:|[A-Za-z]+\([^)]*knowledge-prune[^)]*\)!?:)[^\n]*\n(?:[^\n]*\n)*?Phase0-After:[ \t]*[0-9]/

/**
 * 看到就整次不跑的字樣:分支上的 commit 為了省部署會寫;串進主線的說明,主線的 CI 或正式站的部署就整次跳過,而且沒有任何地方變紅。
 * 出處:https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs(五種字樣與 skip-checks 尾行)、
 * https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/「Skip a deploy」(分支與正式部署:寫在說明的任何地方都算)。
 */
export function withoutSkipMarkers(text) {
  return `${text}`
    .replace(/[ \t]*\[(?:skip ci|ci skip|no ci|skip actions|actions skip|skip netlify)\]/gi, '')
    .replace(/^skip-checks:[ \t]*true[ \t]*$\n?/gim, '')
}

export function squashMessageFor(pull, headSha, readCommitMessages, repository = null, setting = undefined) {
  const total = Number(pull?.commits)
  if (!Number.isInteger(total) || total < 0) return { ok: false, reason: `讀不到 PR 的 commit 數(pull.commits = ${pull?.commits}),不知道 GitHub 的 squash 說明收不收得齊 —— 不合併` }
  const overCap = total > GITHUB_SQUASH_DEFAULT_COMMIT_CAP
  const read = readCommitMessages({ baseSha: pull?.base?.sha, headSha, repository })
  const title = withoutSkipMarkers(`${pull.title} (#${pull.number})`)
  const titleSkips = title !== `${pull.title} (#${pull.number})`
  const skips = titleSkips || (read.ok && read.messages.some((message) => withoutSkipMarkers(message) !== message))
  // 標題帶著字樣、說明讀不到(別的 repo 的 PR):標題照樣清,說明照 GitHub 預設
  if (!overCap && titleSkips && !read.ok && (!setting || setting === 'COMMIT_MESSAGES')) return { ok: true, fields: { commit_title: title }, unchecked: read.reason }
  // 沒超過上限也只有 repo 設定是 COMMIT_MESSAGES 時 GitHub 才會串;設定被改成別的(BLANK / PR_BODY)就自己串(BL-476)。設定讀不到(沒有權限)= 照 GitHub 預設。
  // 標題或說明裡有「跳過」的字樣也自己串(GitHub 會原樣帶進主線);本機讀不到說明(別的 repo 的 PR)就照 GitHub 預設
  if (!overCap && !skips && (!setting || setting === 'COMMIT_MESSAGES')) return { ok: true, fields: {}, ...(read.ok ? {} : { unchecked: read.reason }) }
  const why = overCap ? `超過 GitHub squash 說明的 ${GITHUB_SQUASH_DEFAULT_COMMIT_CAP} 個上限`
    : skips ? 'PR 標題或 commit 說明帶著「跳過 CI / 部署」的字樣' : `repo 的 squash 說明設定是 ${setting}、不是 COMMIT_MESSAGES`
  if (!read.ok) return { ok: false, reason: `PR 有 ${total} 個 commit,${why},要用本機 git 串出完整說明,但讀不到:${read.reason}${overCap ? `;或把 PR 拆到 ${GITHUB_SQUASH_DEFAULT_COMMIT_CAP} 個 commit 以下` : ''} —— 不合併` }
  if (read.messages.length !== total) return { ok: false, reason: `本機串出 ${read.messages.length} 則 commit 說明,PR 有 ${total} 個 commit,對不上 —— 不合併` }
  const messages = read.messages.map((message) => withoutSkipMarkers(message).trimEnd())
  const every = messages.map((message) => `* ${message}`).join('\n\n')
  const bytes = Buffer.byteLength(every)
  // 待辦編號一律拿掉:勘誤行沒有跟著留,留下編號會被 main 上的待辦回寫檢查當成指錯(0.1.0-beta.162 的 main 就是這樣紅的)
  const readOnMain = messages.flatMap((message) => {
    const [subject, ...lines] = message.split('\n')
    const kept = lines.filter((line) => LINES_READ_ON_MAIN.test(line))
    return kept.length ? [[`* ${subject}`, ...kept].join('\n').replace(/[ \t]*\bBL-\d+/g, '')] : []
  })
  const brief = (records) => [
    `這個 PR 有 ${total} 個 commit,說明合計 ${bytes} 位元組,超過合併說明的上限 ${SQUASH_MESSAGE_MAX_BYTES} 位元組,這裡不逐則列。\n逐則說明:git fetch origin refs/pull/${pull.number}/head && git log --reverse ${pull?.base?.sha}..${headSha}`,
    ...records,
  ].join('\n\n')
  const fits = (text) => Buffer.byteLength(text) <= SQUASH_MESSAGE_MAX_BYTES
  // 由長到短,放得下就用:逐則列 → 主線還要讀的行全留 → 只留最近一次知識整理,加最近一次全盤的(算 180 天只認全盤;messages 由舊到新)
  const prunes = readOnMain.filter((record) => PRUNE_RECORD.test(record))
  const lastFull = prunes.findLast((record) => /^Prune-Scope:[ \t]*full[ \t]*$/m.test(record))
  const latest = brief(prunes.filter((record) => record === lastFull || record === prunes.at(-1)))
  const message = [every, brief(readOnMain), latest].find(fits)
  if (message === undefined) return { ok: false, reason: `PR 有 ${total} 個 commit,合併說明只留最近一次知識整理還有 ${Buffer.byteLength(latest)} 位元組,超過上限 ${SQUASH_MESSAGE_MAX_BYTES} 位元組 —— 不合併` }
  return { ok: true, fields: { commit_title: title, commit_message: message } }
}

/**
 * 本機 git 讀 base..head 每個 commit 的完整說明,由舊到新。
 * repository = PR 所在的 repo:本機這份 git 只有 canonical 目標 repo(releaseRepository)的 commit ——
 * 下游範本 / workspace 的鏈式 PR 也走 gh-shim pr merge,它們的 commit 本機 git 讀不到,git fetch 也補不到,
 * 所以先比 repo、直接說清楚,不叫人去 fetch(2026-12-13 PR 192 規格核對非必修 ⑥)。
 */
export function localCommitMessages(range) {
  const read = localCommitLog(['--reverse', '--format=%B%x00'], range)
  return read.ok ? { ok: true, messages: read.text.split('\0').map((message) => message.trim()).filter(Boolean) } : read
}

/** 本機 git 列 base..head 的 commit 編號,由新到舊;讀不到的理由同上 */
export function localCommitShas(range) {
  const read = localCommitLog(['--format=%H'], range)
  return read.ok ? { ok: true, shas: read.text.split('\n').filter(Boolean) } : read
}

function localCommitLog(args, { baseSha, headSha, repository = null, cwd = ROOT, localRepository = releaseRepository() }) {
  if (!/^[0-9a-f]{40}$/.test(String(baseSha)) || !/^[0-9a-f]{40}$/.test(String(headSha))) return { ok: false, reason: `base / head 不是 40 碼 commit(${baseSha} / ${headSha})` }
  if (repository && localRepository && repository.toLowerCase() !== localRepository.toLowerCase()) {
    return { ok: false, reason: `這個 PR 在 ${repository},本機這份 git 是 ${localRepository} 的 clone,讀不到別的 repo 的 commit(git fetch 也補不到);要在 ${repository} 的 clone 裡跑` }
  }
  const result = spawnSync('git', ['log', ...args, `${baseSha}..${headSha}`], { cwd, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
  if (result.status !== 0) return { ok: false, reason: `${(result.stderr || `git log 結束碼 ${result.status}`).trim().split('\n')[0]}(本機缺這段 commit:先 git fetch 再重跑)` }
  return { ok: true, text: result.stdout }
}

/**
 * gh → GitHub REST 的翻譯層(只涵蓋 orchestrator 用到的形狀;其餘回 null 交給真 gh)。
 * `transport` / `jsonFields` / `readCommitMessages` / `wait` 只給測試注入(假 GitHub 回應、拿掉欄位的對照組、假的本機 commit 說明、不真的睡);
 * 正式路徑一律 curlGitHub + GH_SHIM_JSON_FIELDS + localCommitMessages(pr merge 超過 GitHub squash 說明上限時用,見上方 BL-471 段)。
 */
export function ghShim(args, { allowFailure = false, input = null, transport = curlGitHub, jsonFields = GH_SHIM_JSON_FIELDS, readCommitMessages = localCommitMessages, wait = sleep } = {}) {
  const label = `gh-shim ${args.join(' ')}`.slice(0, 120)
  if (args[0] === 'api') {
    let method = 'GET'; const headers = []; const fields = {}; let endpoint = null; let useStdin = false
    for (let index = 1; index < args.length; index += 1) {
      const arg = args[index]
      if (arg === '--method') { method = args[++index] }
      else if (arg === '-H') { headers.push(args[++index]) }
      else if (arg === '-f' || arg === '-F') { const [key, ...rest] = args[++index].split('='); fields[key] = rest.join('=') }
      else if (arg === '--input') { useStdin = args[++index] === '-' }
      else if (!endpoint) endpoint = arg
    }
    if (!endpoint) return null
    const hasFields = Object.keys(fields).length > 0
    const body = useStdin ? (input ?? '') : hasFields ? JSON.stringify(fields) : null
    if (body !== null && method === 'GET') method = 'POST'
    const response = transport(method, endpoint, { headers, body })
    return shimDone(response, { allowFailure, label })
  }
  if (args[0] === 'release' && args[1] === 'view') {
    const repository = flagValue(args, '--repo')
    const project = ghShimJsonProjector(args, 'release view', { label, jsonFields })
    const response = transport('GET', `repos/${repository}/releases/tags/${encodeURIComponent(args[2])}`)
    if (!response.ok) return shimDone(response, { allowFailure, label })
    return { ok: true, stdout: JSON.stringify(project(JSON.parse(response.text))), stderr: '' }
  }
  if (args[0] === 'run' && args[1] === 'list') {
    const repository = flagValue(args, '--repo')
    const workflowFile = flagValue(args, '--workflow')
    const limit = flagValue(args, '--limit') || '20'
    const project = ghShimJsonProjector(args, 'run list', { label, jsonFields })
    const response = transport('GET', `repos/${repository}/actions/workflows/${encodeURIComponent(workflowFile)}/runs?per_page=${limit}`)
    if (!response.ok) return shimDone(response, { allowFailure, label })
    const rows = (JSON.parse(response.text).workflow_runs || []).map(project)
    return { ok: true, stdout: JSON.stringify(rows), stderr: '' }
  }
  if (args[0] === 'run' && args[1] === 'watch') {
    const repository = flagValue(args, '--repo')
    for (;;) {
      const response = transport('GET', `repos/${repository}/actions/runs/${args[2]}`)
      if (!response.ok) return shimDone(response, { allowFailure, label })
      if (deadlineExceeded()) throw new Error(`${label}: 等待 workflow run 超過 release:auto 的時限;live state 保留,可直接重跑`)
      const runState = JSON.parse(response.text)
      if (runState.status === 'completed') {
        if (runState.conclusion === 'success') return { ok: true, stdout: '', stderr: '' }
        if (allowFailure) return { ok: false, stdout: '', stderr: `conclusion ${runState.conclusion}` }
        throw new Error(`${label}: run concluded ${runState.conclusion}`)
      }
      sleep(15000)
    }
  }
  if (args[0] === 'pr' && (args[1] === 'view' || args[1] === 'list')) {
    const repository = flagValue(args, '--repo')
    const owner = repository.split('/')[0]
    const project = ghShimJsonProjector(args, `pr ${args[1]}`, { label, jsonFields })
    if (args[1] === 'view') {
      const branch = args.slice(2).find(arg => !arg.startsWith('--') && arg !== repository && !arg.includes(','))
      const listResponse = transport('GET', `repos/${repository}/pulls?state=open&head=${owner}:${encodeURIComponent(branch)}&per_page=1`)
      if (!listResponse.ok) return shimDone(listResponse, { allowFailure, label })
      const rows = JSON.parse(listResponse.text)
      // 與真 gh 同一句(gh:「no pull requests found for branch "<branch>"」);classifyPullRequestLookup 只把這一句認成「確定沒有」。
      if (!rows.length) return { ok: false, stdout: '', stderr: `no pull requests found for branch "${branch}"` }
      const detailResponse = transport('GET', `repos/${repository}/pulls/${rows[0].number}`)
      // BL-281 同族:詳情讀不到以前當成 null,mergeable 就變成 UNKNOWN(「GitHub 還在算」)—— 讀不到不是那個意思。
      if (!detailResponse.ok) return shimDone(detailResponse, { allowFailure, label })
      return { ok: true, stdout: JSON.stringify(project({ pull: rows[0], detail: JSON.parse(detailResponse.text) })), stderr: '' }
    }
    const head = flagValue(args, '--head')
    const limit = flagValue(args, '--limit') || '100'
    const query = `state=all&per_page=${limit}${head ? `&head=${owner}:${encodeURIComponent(head)}` : ''}`
    const response = transport('GET', `repos/${repository}/pulls?${query}`)
    if (!response.ok) return shimDone(response, { allowFailure, label })
    return { ok: true, stdout: JSON.stringify(JSON.parse(response.text).map(pull => project({ pull, detail: null }))), stderr: '' }
  }
  if (args[0] === 'pr' && args[1] === 'checks') {
    const repository = flagValue(args, '--repo')
    const project = ghShimJsonProjector(args, 'pr checks', { label, jsonFields })
    const prResponse = transport('GET', `repos/${repository}/pulls/${args[2]}`)
    if (!prResponse.ok) return shimDone(prResponse, { allowFailure, label })
    const pull = JSON.parse(prResponse.text)
    const headSha = pull.head.sha
    // --required 過濾:merge 的權威 = base branch ruleset 的 required_status_checks
    //(2026-09-02 修:原實作把「所有 check」都當 required,較 GitHub 權威更嚴 —— 當非必要
    // check 因 base 自身時效性腐化(如 protected-base 安裝被新資安公告擊穿)紅燈時,會把
    // canonical five-step 卡死在一個 GitHub 本就不要求的 check 上。rules API 讀不到時
    // 退回全數視為 required(fail-closed 保守向)。)
    let requiredContexts = null
    if (args.includes('--required')) {
      const baseBranch = pull.base?.ref || 'main'
      const rulesResponse = transport('GET', `repos/${repository}/rules/branches/${encodeURIComponent(baseBranch)}`)
      if (rulesResponse.ok) {
        try {
          const contexts = JSON.parse(rulesResponse.text)
            .filter(rule => rule.type === 'required_status_checks')
            .flatMap(rule => rule.parameters?.required_status_checks || [])
            .map(check => check.context)
            .filter(Boolean)
          if (contexts.length) requiredContexts = new Set(contexts)
        } catch { /* 保守向:解析失敗 → 全數視為 required */ }
      }
    }
    // BL-340 選項 B(M37:缺席 ≠ 通過):放行要看的 context 在這個 head 上還沒有任何 check-run(例:草稿依改動那一輪不產生
    // 「Full suite(合併前 exact head 全套)」、全套那一輪的它還沒開始跑;GitHub 上必過的只有 Verify)→ 補一列 expected / pending,跟 GitHub 網頁的「Expected」同義。
    // 原本只過濾,缺席的必過項直接從清單消失,剩下的 Verify 綠就被讀成 complete。
    const filterRequired = rows => {
      if (!requiredContexts) return rows
      const present = rows.filter(row => requiredContexts.has(row.name))
      const seen = new Set(present.map(row => row.name))
      return [...present, ...[...requiredContexts].filter(name => !seen.has(name)).map(name => ({ bucket: 'pending', name, state: 'expected', workflow: '' }))]
    }
    if (args.includes('--watch')) {
      for (;;) {
        if (deadlineExceeded()) throw new Error(`${label}: 等待必過 check 超過 release:auto 的時限;live state 保留,可直接重跑`)
        const rows = shimCheckRows(repository, headSha, transport)
        if (rows === null) return shimDone({ ok: false, code: 0, text: '' }, { allowFailure, label })
        const watched = filterRequired(rows)
        let verdict = requiredWatchVerdict(watched)
        // BL-478:紅 / 取消的必過列可能是被取代那一輪留下的(觸發全套時 concurrency 取消依改動那一輪),只有紅的時候才多讀一次
        if (verdict.state === 'failed') verdict = requiredWatchVerdict(watched, { runInProgress: headHasRunInProgress(repository, headSha, transport) })
        if (verdict.state === 'ok') return { ok: true, stdout: '', stderr: '' }
        if (verdict.state === 'failed') {
          if (allowFailure) return { ok: false, stdout: '', stderr: verdict.failed.join(',') }
          throw new Error(`${label}: required checks failed: ${verdict.failed.join(',')}${verdict.runInProgressUnreadable ? '(讀不到這個 head 還有沒有在跑的 run,照紅停;GitHub API 恢復後重跑)' : ''}`)
        }
        wait(15000)
      }
    }
    const rows = shimCheckRows(repository, headSha, transport)
    if (rows === null) return shimDone({ ok: false, code: 0, text: '' }, { allowFailure, label })
    const filtered = filterRequired(rows)
    return { ok: true, stdout: filtered.length ? JSON.stringify(filtered.map(project)) : '', stderr: '' }
  }
  if (args[0] === 'pr' && args[1] === 'create') {
    const repository = flagValue(args, '--repo')
    const base = flagValue(args, '--base')
    const head = flagValue(args, '--head')
    // --fill = 取最近一筆 commit 的標題/本文;顯式 --title/--body 優先
    const title = flagValue(args, '--title') || run('git', ['log', '-1', '--pretty=%s']).stdout
    const bodyText = flagValue(args, '--body') ?? run('git', ['log', '-1', '--pretty=%b']).stdout
    const response = transport('POST', `repos/${repository}/pulls`,
      { body: JSON.stringify({ title, head, base, body: bodyText, ...(args.includes('--draft') ? { draft: true } : {}) }) })
    if (!response.ok) {
      // 冪等:同 head 的 open PR 已存在(422)= 目標狀態已達成,回傳既有 PR(gh pr create 同語意)
      if (response.code === 422 && response.text.includes('already exists')) {
        const owner = repository.split('/')[0]
        const existing = transport('GET', `repos/${repository}/pulls?state=open&head=${owner}:${encodeURIComponent(head)}&per_page=1`)
        if (existing.ok) {
          const rows = JSON.parse(existing.text)
          if (rows.length) return { ok: true, stdout: rows[0].html_url, stderr: '' }
        }
      }
      return shimDone(response, { allowFailure, label })
    }
    return { ok: true, stdout: JSON.parse(response.text).html_url, stderr: '' }
  }
  // BL-340:合併前 exact head 沒有合併前那一輪綠時,release:auto 用「草稿 → 正式」觸發 ci.yml 的 ready_for_review(正式 PR = 合併前那一輪:
  // 0.1.0-beta.167 起相對 main 依改動選 job,CI 設定改了 / 分類不到 → 全套;scripts/gates/static/ci-steps-for-changes.mjs ciScopeInputs)。
  // `gh pr ready <n> [--undo]`:已經是目標狀態就不動(冪等);轉完讀回 isDraft 對不上 = 失敗。
  if (args[0] === 'pr' && args[1] === 'ready') {
    const repository = flagValue(args, '--repo')
    const prResponse = transport('GET', `repos/${repository}/pulls/${args[2]}`)
    if (!prResponse.ok) return shimDone(prResponse, { allowFailure, label })
    const pull = JSON.parse(prResponse.text)
    const toDraft = args.includes('--undo')
    if (pull.draft === toDraft) return { ok: true, stdout: '', stderr: '' }
    const changed = setPullRequestDraft(transport, pull, toDraft)
    return changed.ok ? { ok: true, stdout: '', stderr: '' } : shimDone(changed, { allowFailure, label })
  }
  if (args[0] === 'pr' && args[1] === 'merge') {
    const repository = flagValue(args, '--repo')
    const matchHead = flagValue(args, '--match-head-commit')
    const prResponse = transport('GET', `repos/${repository}/pulls/${args[2]}`)
    if (!prResponse.ok) return shimDone(prResponse, { allowFailure, label })
    const pull = JSON.parse(prResponse.text)
    // BL-471:超過 GitHub 預設 squash 說明收得下的 commit 數 → 用本機 git 串出每一個 commit 的說明明寫;串不齊就不合併。
    // 排在任何改動 PR 的動作(草稿轉正式)之前:串不齊時 PR 原封不動(2026-12-13 PR 192 規格核對非必修 ⑤)。
    // PR 的讀回不帶 repo 的 squash 說明設定,要另讀 repo(BL-476);超過上限本來就自己串,不用讀
    const repo = Number(pull.commits) <= GITHUB_SQUASH_DEFAULT_COMMIT_CAP ? transport('GET', `repos/${repository}`) : null
    const setting = repo?.ok ? JSON.parse(repo.text).squash_merge_commit_message : undefined
    if (repo && !setting) process.stderr.write(`讀不到 ${repository} 的合併說明設定,當成 GitHub 預設(帶全部 commit 說明)合併;合併後讀回說明有沒有齊\n`)
    const squash = squashMessageFor(pull, matchHead || pull.head?.sha, readCommitMessages, repository, setting)
    if (!squash.ok) throw new Error(`${label}: ${squash.reason}`)
    // 讀不到說明就照 GitHub 預設合併,帶著「跳過」字樣也看不出來 → 照實印出來(BL-1075)
    if (squash.unchecked) process.stderr.write(`沒檢查「跳過 CI / 部署」的字樣:讀不到 commit 說明(${squash.unchecked})。照 GitHub 預設合併;說明裡有這種字樣的話,主線的 CI 或部署會整次不跑\n`)
    // 草稿 PR 是 pr-checks 步驟的常態(canonical:建立／更新唯一 PR **draft**,user 看過預覽說「發版」才合併),
    // 所以合併前先轉正式。REST 沒有這個端點,只有 GraphQL mutation(gh pr ready 走的也是它)。
    // 2026-09-16 錨:user 說「發版」、receipt 已落地,merge 卻被 HTTP 405「Pull Request is still a draft」擋住。
    if (pull.draft) {
      const ready = setPullRequestDraft(transport, pull, false)
      if (!ready.ok) return shimDone(ready, { allowFailure, label })
    }
    const merge = transport('PUT', `repos/${repository}/pulls/${args[2]}/merge`,
      { body: JSON.stringify({ merge_method: 'squash', ...(matchHead ? { sha: matchHead } : {}), ...squash.fields }) })
    if (!merge.ok) return shimDone(merge, { allowFailure, label })
    if (args.includes('--delete-branch')) {
      transport('DELETE', `repos/${repository}/git/refs/heads/${encodeURIComponent(pull.head.ref)}`)
    }
    return { ok: true, stdout: '', stderr: '' }
  }
  return null
}

/** PR 草稿 ⇄ 正式:REST 沒有端點,只有 GraphQL mutation(gh pr ready 走的也是它);讀回 isDraft 對得上才算成功 */
function setPullRequestDraft(transport, pull, draft) {
  const mutation = draft ? 'convertPullRequestToDraft' : 'markPullRequestReadyForReview'
  const response = transport('POST', 'graphql', { body: JSON.stringify({
    query: `mutation($id:ID!){${mutation}(input:{pullRequestId:$id}){pullRequest{isDraft}}}`,
    variables: { id: pull.node_id },
  }) })
  let body = null
  try { body = response.ok ? JSON.parse(response.text) : null } catch { body = null }
  const nowDraft = body?.data?.[mutation]?.pullRequest?.isDraft
  if (!response.ok || body?.errors || nowDraft !== draft) {
    return { code: response.code, ok: false, text: `${draft ? 'convert PR to draft' : 'mark draft PR ready'} failed: ${response.text}` }
  }
  return { ok: true, code: response.code, text: '' }
}

function gh(args, options = {}) {
  const shimmed = ghShim(args, options)
  if (shimmed) return shimmed
  return run('gh', args, { ...options, env: governanceGhEnv() })
}

function ghJson(args, { allowFailure = false, input } = {}) {
  const result = gh(args, { allowFailure, input })
  if (!result.ok || result.stdout === '') return null
  try {
    return JSON.parse(result.stdout)
  } catch {
    throw new Error(`gh returned non-JSON output for ${args.join(' ')}`)
  }
}

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds)
}

export function packageVersion(workflow) {
  const versions = workflow.automation.packages.map(name => {
    const path = PACKAGE_PATHS[name]
    invariant(path, `no local manifest is registered for ${name}`)
    return readJson(resolve(ROOT, path)).version
  })
  invariant(versions.every(version => version === versions[0]), `release package versions differ: ${versions.join(', ')}`)
  invariant(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(versions[0]), `invalid release version: ${versions[0]}`)
  return versions[0]
}

/**
 * 保護 protected main 的那一輪 check,**排除發布流程自己派出的 run**。
 *
 * 判定所需的性質是「合併之後那份程式碼通過了守護 main 的 CI」。若直接拿該 commit 上
 * 所有 check-run,發布流程自己的 run 也在裡面:一次失敗的發布就讓 main 永久紅、
 * 之後再也發不出去,而且錯誤訊息會指向「main 的 CI」這個不存在的問題。
 *
 * 以 workflow 的檔名(canonical 宣告的 `publishWorkflow.file`)識別自己,不用名稱猜。
 * 讀不到 Actions 就回 null —— 「讀不到」不得當成「通過」(M37 第八種形狀)。
 */
export function filterOutPublishWorkflowRuns(runs, publishWorkflowFile) {
  return runs.filter((run) => {
    const path = `${run.path || ''}`
    if (path && (path === publishWorkflowFile || path.endsWith(`/${publishWorkflowFile}`))) return false
    return true
  })
}

/**
 * 只留下**守護 main 的那一支** workflow(canonical 宣告的 `automation.ciWorkflow.file`)。
 *
 * 2026-09-22 第二次修:前一版只排除「發布流程自己」,於是 main 那個 sha 上的每一支 workflow
 * 都被當成要等的 CI —— 下游的 Deploy Storybook / packaging canary 是 `workflow_run` 觸發、
 * 在 CI 綠**之後**才開始跑,閘因此在 CI 早已綠的情況下多等了二十幾分鐘,若下游卡住就永遠等。
 * 「該 sha 上所有 run 都完成」是「守護 main 的 CI 通過」的代理;直接指名那一支。
 */
export function guardingCiRuns(runs, ciWorkflowFile) {
  return runs.filter((run) => {
    const path = `${run.path || ''}`
    return path === ciWorkflowFile || path.endsWith(`/${ciWorkflowFile}`)
  })
}

/**
 * BL-340:這個 PR head 有沒有一次「全套」CI 綠(判法只有一份:scripts/lib/ci-full-suite.mjs classifyFullSuite)。
 * 讀:這個 head 的 ci.yml(展開應有的 job 名與放行要看的那一組)、GET actions/runs?head_sha=…&event=pull_request、
 * 完成而且沒被取消的 run 由新到舊逐一讀 jobs(filter=latest,翻完頁;最多 5 輪,讀到全套綠就停)——
 * 不再只讀「run 結論 success」的(R1:提示性的 verify-authority-candidate 紅會讓 run 結論 failure,但它不在放行要看的那一組)。
 * 讀不到任何一樣 = unreadable(不當成綠、也不當成沒有)。transport / readCiWorkflow 只給測試注入。
 */
export function readFullSuiteState(repository, headSha, ciWorkflowFile, {
  // BL-578 附加(0.1.0-beta.167):給了 mainSha 才照「相對 main 的改動」判(合併前那一輪);沒給 = 照舊要全套(最嚴)
  mainSha = null,
  selectPreMerge = (head, main) => readPreMergeSelection(head, main),
  readBase = (sha) => readBaseCiEvidence(repository, sha, ciWorkflowFile, { transport }),
  readReuse = (options) => readReuseState({ repository, ciWorkflowFile, transport, ...options }),
  transport = curlGitHub,
  // release-workflow.json 的 automation.ciWorkflow.file 只寫檔名(ci.yml),本機讀要接 .github/workflows/(同檔 `cronAddedOnDefaultBranch` 的寫法)。
  // 2026-12-10(0.1.0-beta.162 合回點 2):原本 git show <sha>:ci.yml 永遠讀不到,release:status 的 pr-checks 一直停在 full-suite-unreadable
  readCiWorkflow = (sha) => run('git', ['show', `${sha}:.github/workflows/${ciWorkflowFile}`], { allowFailure: true }),
  parseYaml = (text) => loadWorkflowYamlParser()(text),
} = {}) {
  const unreadable = (detail) => ({ status: 'unreadable', runId: null, detail })
  const source = readCiWorkflow(headSha)
  if (!source?.ok || !source.stdout) return unreadable(`本機讀不到 ${headSha.slice(0, 12)} 的 ${ciWorkflowFile}(git fetch 之後重跑)`)
  let expected
  try { expected = expectedCiJobNames(parseYaml(source.stdout)) } catch (error) { return unreadable(`${ciWorkflowFile} 解析失敗:${error.message}`) }
  if (!expected.names) return unreadable(`展不開 ${ciWorkflowFile} 的 job 名:${expected.why}`)
  // 合併前那一輪可以不跑哪些 job:同一份選法(ci-steps-for-changes.mjs --scope --pre-merge)對「這個 head 相對 main 的改動」重算一次,
  // 不信那一輪自己報的(M37:判定直接比「改到的檔 → 需要的 job」集合,不拿 job 名字或數量當全套的代理)。讀不出 → unreadable(不猜)
  let skippable = null
  let base = null
  if (mainSha) {
    const selection = selectPreMerge(headSha, mainSha)
    if (!selection?.ok) return unreadable(`判不出這個 head 相對 main 要跑哪些 job(${selection?.detail ?? '沒有結果'})`)
    if (selection.mode === 'pre-merge') {
      skippable = skippableJobs(expected, Object.keys(selection.skip ?? {}))
      if (!skippable) return unreadable(`選法點名略過的 job 在 ${ciWorkflowFile} 對不上名字(${Object.keys(selection.skip ?? {}).slice(0, 3).join(', ')})`)
      base = readBase(selection.baseSha)
    } else if (selection.mode !== 'full') return unreadable(`選法回的 mode「${selection.mode}」不是 full / pre-merge`)
  }
  const response = transport('GET', `repos/${repository}/actions/runs?head_sha=${headSha}&event=pull_request&per_page=100`)
  if (!response.ok) return unreadable(`讀不到這個 head 的 run 清單(HTTP ${response.code})`)
  let runs
  try { runs = JSON.parse(response.text).workflow_runs } catch { return unreadable('run 清單不是 JSON') }
  if (!Array.isArray(runs)) return unreadable('run 清單沒有 workflow_runs')
  const jobsByRun = {}
  const reuseByRun = {}
  const finished = guardingCiRuns(runs, ciWorkflowFile)
    .filter((r) => r.head_sha === headSha && r.event === 'pull_request' && r.status === 'completed' && r.conclusion !== 'cancelled')
    .sort((a, b) => `${b.created_at}`.localeCompare(`${a.created_at}`) || (b.id ?? 0) - (a.id ?? 0))
    .slice(0, 5)
  for (const candidate of finished) {
    const jobs = readRunJobs((path) => transport('GET', path), `repos/${repository}/actions/runs/${candidate.id}/jobs?filter=latest`)
    jobsByRun[candidate.id] = jobs
    // 略過了「相對 main 要跑」的 job:只可能是沿用同一個 PR 更早一輪(BL-1506)→ 自己重算、讀回。沒給 mainSha(要真的全套)→ 不准沿用
    const reused = mainSha && jobs ? Object.keys(expected.jobs).filter((key) => !Object.hasOwn(skippable?.byKey ?? {}, key) && jobs.some((j) => j?.conclusion === 'skipped' && j?.name === expected.jobs[key].skippedName)) : []
    if (reused.length) {
      const byKey = skippableJobs(expected, reused)?.byKey
      if (byKey) reuseByRun[candidate.id] = { byKey, ...readReuse({ runId: candidate.id, names: Object.fromEntries(Object.entries(byKey).map(([key, entry]) => [key, entry.names])) }) }
    }
    if (jobs && runIsFullSuiteGreen({ run: candidate, jobs, headSha, expectedNames: expected.names, gatingNames: expected.gating, skippable: reuseByRun[candidate.id] ? { byKey: { ...reuseByRun[candidate.id].byKey, ...skippable?.byKey } } : skippable }).full && (reuseByRun[candidate.id]?.status ?? 'green') === 'green') break
  }
  return classifyFullSuite({ headSha, runs, jobsByRun, expectedNames: expected.names, gatingNames: expected.gating, ciWorkflowFile, skippable, base, reuseByRun })
}

/**
 * BL-1506(user 2026-12-30 同意):那一輪略過的這些 job(names)是不是真的可以沿用同一個 PR 更早一輪、而且那一輪逐格綠。
 * 不信那一輪自己報的:從 GitHub 找更早的輪、在本機比內容重算(與 ci-scope 同一支 readReusePlan),再逐格讀回(readReuseEvidence)。
 * 比內容要本機 HEAD = 這個 head 而且沒有未提交的改動(readPreMergeSelection 已先擋)。回 { status: 'green' | 'running' | 'red', detail }。
 */
export function readReuseState({ repository, ciWorkflowFile, runId, names, transport, compare = compareRounds }) {
  const { plan } = readReusePlan({ repository, workflowFile: ciWorkflowFile, runId, names, transport, compare })
  const missing = Object.keys(names).filter((key) => !plan.reuse[key])
  if (missing.length) return { status: 'red', detail: `run ${runId} 略過 ${missing.length} 個 job(例 ${missing[0]}),卻不能沿用更早一輪:${plan.run[missing[0]] ?? plan.why}` }
  const verdict = readReuseEvidence({ repository, runId, reuse: plan.reuse, names, transport })
  const from = [...new Set(Object.values(plan.reuse).map((x) => x.runId))].join('、')
  return { status: verdict.status, detail: verdict.ok ? `沿用 run ${from}` : `run ${runId} 沿用的 run ${from}:${verdict.problems[0] ?? '還沒跑完'}` }
}
/** 本機比兩次「併進 main 之後」的內容(scripts/lib/ci-round-reuse.mjs 的指令;不 import 選法,理由同 readPreMergeSelection)。讀不到 → null */
function compareRounds(old, base) {
  const out = run(process.execPath, ['scripts/tools/ci-round-compare.mjs', `--old=${old}`, `--base=${base}`, '--json'], { allowFailure: true })
  try { const parsed = out.ok ? JSON.parse(out.stdout) : null; return parsed?.compared && parsed.selection ? parsed : null } catch { return null }
}

/**
 * BL-578 附加:這個 head 相對 main 的改動,合併前那一輪要跑哪些 job(選法只有一份:ci-steps-for-changes.mjs --scope --pre-merge;
 * 不 import —— 那支載入時讀 package.json,發版自我稽核的假專案沒有,見 scripts/lib/ci-job-names.mjs 檔頭)。
 * 比較基準 = git merge-base <main> <head>(本機;這個 PR 在 main 上的全部改動,同 CI 正式 PR 那一輪的 diff(main, 合併 commit))。
 * 選法讀工作樹的 ci.yml 與腳本:本機 HEAD 不是這個 head、或追蹤中的檔有未提交改動 → 讀不出(不拿別份內容判)。
 * 回 { ok, mode, skip, baseSha, detail }。
 */
export function readPreMergeSelection(headSha, mainSha, { git = (args) => run('git', args, { allowFailure: true }), scope = (args) => run(process.execPath, ['scripts/gates/static/ci-steps-for-changes.mjs', ...args], { allowFailure: true }) } = {}) {
  const fail = (detail) => ({ ok: false, mode: null, skip: null, baseSha: null, detail })
  const head = git(['rev-parse', 'HEAD^{commit}'])
  if (!head.ok || head.stdout !== headSha) return fail(`本機 HEAD(${head.stdout.slice(0, 12) || '讀不到'})不是 ${String(headSha).slice(0, 12)} —— 選法讀工作樹,換到那個 head 再跑`)
  if (!git(['diff', '--quiet', 'HEAD']).ok) return fail('追蹤中的檔有未提交的改動 —— 選法讀工作樹,提交或收起後再跑')
  const mergeBase = git(['merge-base', String(mainSha), headSha])
  if (!mergeBase.ok || !/^[0-9a-f]{40}$/.test(mergeBase.stdout)) return fail(`本機算不出 main ${String(mainSha).slice(0, 12)} 與 head 的共同祖先(git fetch origin 之後重跑):${mergeBase.stderr.slice(0, 160)}`)
  const out = scope(['--scope', '--pre-merge', `--base=${mergeBase.stdout}`, `--head=${headSha}`, '--json'])
  let parsed = null
  try { parsed = out.ok ? JSON.parse(out.stdout) : null } catch { parsed = null }
  if (!parsed || typeof parsed.mode !== 'string' || !parsed.skip || typeof parsed.skip !== 'object' || Array.isArray(parsed.skip)) return fail(`ci-steps-for-changes --scope --pre-merge 讀不出結果:${(out.stderr || out.stdout).slice(0, 200)}`)
  return { ok: true, mode: parsed.mode, skip: parsed.skip, baseSha: mergeBase.stdout, detail: null }
}

/**
 * BL-578 附加:比較基準那個 main commit 上守護 main 的那一輪 CI —— 讀法只有一份(scripts/lib/ci-full-suite.mjs readBaseCiEvidence,
 * CI 的 full-suite job 也呼叫它;規格核對必修 1),這裡只補 release:auto 的傳輸(curlGitHub)。
 */
export function readBaseCiEvidence(repository, sha, ciWorkflowFile, { transport = curlGitHub } = {}) {
  return readBaseCiEvidenceVia(repository, sha, ciWorkflowFile, { transport })
}

/**
 * 一個 commit 上某一支 workflow 的 run 清單。只列那一支,不列「這個 commit 的全部 run 再挑」:main 的 commit 會一直被掛上排程、workflow_run、
 * repository_dispatch 的 run(清單新到舊),約一天後 ci.yml 那一輪就掉到第 50 筆以後(2026-12-24 實測排第 429),讀成「沒有」→
 * 隔天續跑發版停在發布之前。
 */
const workflowRunsOfCommit = (repository, workflowFile, sha) => `repos/${repository}/actions/workflows/${encodeURIComponent(workflowFile)}/runs?head_sha=${sha}`

export function protectedMainCiRows(workflow, repository, sha, { transport = curlGitHub } = {}) {
  const ciWorkflowFile = workflow.automation.ciWorkflow.file
  const response = transport('GET', `${workflowRunsOfCommit(repository, ciWorkflowFile, sha)}&per_page=50`)
  if (!response.ok) return null
  let runs
  try { runs = JSON.parse(response.text).workflow_runs || [] } catch { return null }
  const guarding = guardingCiRuns(runs, ciWorkflowFile)
  if (guarding.length === 0) return null
  return guarding.map(run => shimRowFromStatus(run.status, run.conclusion, run.name || run.path || '(unnamed)', run.path || ''))
}

/**
 * BL-121(2026-12-04):protected main 那一輪 CI **沒有裁決**時自動重跑一次。
 *
 * 起因:0.1.0-beta.157、159 兩次,main CI 某個 job 在任何閘跑之前就死在「Install locked dependencies once」
 *(npm ci 連線閒置逾時)或被取消;發版用的 token 沒有 actions:write,release:auto 只能停下等 user 手動按 Re-run。
 * 做法(user 2026-12-04 選「我現在建」最小權限憑證,經協調者轉達):只讀一個專用的 credential reference ——
 * `~/.config/qijenchen-governance/github-actions-rerun-token.txt`(fine-grained、只開這個 repo 的 Actions: Read and write;
 * user 建檔時就是這個檔名,只認這一個、不設第二個候選路徑)。
 * 讀檔去掉頭尾空白(文字編輯器存檔常多一個換行);檔不存在或去空白後是空的 = 沒有憑證 → 照原本的做法停下回報、不重跑。
 * 發版用的 github-token 一律不拿來重跑(它本來就沒有這個權限,也不該為了這件事把它放大)。
 * 憑證值不得出現在任何輸出、log、錯誤訊息:note 只帶 HTTP 狀態碼與檔案路徑;送出失敗的例外改丟一個不含原例外
 *(spawnSync 的例外帶 spawnargs = 含 Authorization 標頭)的新 Error。
 *
 * 只在**每個紅的 job 都沒有裁決**時重跑:被取消 / 逾時,或失敗的步驟全落在安裝那一步(含)之前,或是共用建置 artifact 的
 * 上傳 / 下載那一步(BL-499,0.1.0-beta.164:同安裝一族,是 artifact 服務的網路讀寫、還沒有任何閘跑;還原那一步的
 * STALE-BUILD / INSTRUMENT-FAIL 是裁決,不在此列);任何閘步驟紅 → 那是真的紅,照舊停。同一輪 run_attempt > 1(已重跑過,不論誰按的)→ 不再重跑。判定只吃 GitHub 回的 jobs,抽成純函式。
 */
export const ACTIONS_RERUN_TOKEN_PATH = join(homedir(), '.config', 'qijenchen-governance', 'github-actions-rerun-token.txt')
export const MAIN_CI_INSTALL_STEP = 'Install locked dependencies once'
// BL-499:建置 job 上傳、瀏覽器 job 下載共用建置的兩步(步驟名由 release-workflow.test.mjs 對 ci.yml 釘住,改名會紅)
export const MAIN_CI_ARTIFACT_TRANSFER_STEPS = Object.freeze(['Upload the shared browser build artifact', 'Download the shared browser build artifact'])
// fan-in job(required check「Verify」)只檢查上游的結果:上游沒有裁決時它跟著紅,本身不是裁決;
// rerun-failed-jobs 會連它一起重跑。兩個步驟名都由 release-workflow.test.mjs 對 ci.yml 釘住,改名會紅。
export const MAIN_CI_FAN_IN_STEP = 'Every verify job must have succeeded'
// 「Full suite」那一格(GitHub 上不是必過檢查,release:auto 照它判)也是 fan-in(needs = verify 的全部上游 + verify);上游沒有裁決時它跟著紅,同一類
export const MAIN_CI_FULL_SUITE_STEP = 'Every job of the full suite must have succeeded'
const MAIN_CI_FAN_IN_STEPS = new Set([MAIN_CI_FAN_IN_STEP, MAIN_CI_FULL_SUITE_STEP])
const REQUESTED_CI_RERUNS = new Set() // main 與 PR 兩段共用(run id 不重複)

/** 讀一輪 CI 的現況(run_attempt / status / conclusion);讀不到或不是 JSON → null(呼叫端照「沒讀到」處理,不當成可按)。 */
function readMainCiRun(curl, repository, runId) {
  const response = curl('GET', `repos/${repository}/actions/runs/${runId}`)
  if (!response?.ok) return null
  try { return JSON.parse(response.text) } catch { return null }
}

export function readActionsRerunToken({ path = ACTIONS_RERUN_TOKEN_PATH, readFile = readFileSync } = {}) {
  let raw
  try { raw = readFile(path, 'utf8') } catch { return null }
  const token = String(raw ?? '').trim()
  return token || null
}

/** 這個紅的 job 有沒有裁決:被取消 / 逾時 = 沒有;失敗而且每個失敗的步驟都在安裝那一步(含)之前、或是共用建置的上傳 / 下載 = 沒有;其餘 = 有。 */
export function mainCiJobLacksVerdict(job = {}) {
  const conclusion = `${job.conclusion || ''}`.toLowerCase()
  if (['cancelled', 'timed_out'].includes(conclusion)) return true
  if (conclusion !== 'failure') return false
  const steps = Array.isArray(job.steps) ? job.steps : []
  const installIndex = steps.findIndex(step => step?.name === MAIN_CI_INSTALL_STEP)
  if (installIndex < 0) return false
  const failed = steps.map((step, index) => ({ step, index }))
    .filter(({ step }) => ['failure', 'timed_out'].includes(`${step?.conclusion || ''}`.toLowerCase()))
  return failed.length > 0 && failed.every(({ step, index }) => index <= installIndex || MAIN_CI_ARTIFACT_TRANSFER_STEPS.includes(step?.name))
}

/**
 * 回 `{ rerun, reason, redJobs }`。reason:
 *   'rerun'         每個紅的 job 都沒有裁決、第一輪、有憑證 → 重跑失敗的 job
 *   'has-verdict'   至少一個紅的 job 是閘真的紅了 → 照舊停(先修 main)
 *   'already-rerun' 這一輪已經重跑過(run_attempt > 1)→ 停
 *   'no-token'      沒有裁決但沒有重跑憑證 → 照舊停,回報要的是哪個檔
 *   'no-red-jobs'   讀到的 jobs 裡沒有紅的(rollup 與 jobs 對不上)→ 停,不猜
 */
export function mainCiJobIsFanIn(job = {}) {
  if (`${job.conclusion || ''}`.toLowerCase() !== 'failure') return false
  const failed = (Array.isArray(job.steps) ? job.steps : [])
    .filter(step => ['failure', 'timed_out'].includes(`${step?.conclusion || ''}`.toLowerCase()))
  return failed.length > 0 && failed.every(step => MAIN_CI_FAN_IN_STEPS.has(step?.name))
}

export function decideMainCiRerun({ runAttempt = 1, jobs = [], tokenAvailable = false, instrumentOnlyJobIds = null } = {}) {
  const redJobs = jobs.filter(job => ['failure', 'cancelled', 'timed_out'].includes(`${job?.conclusion || ''}`.toLowerCase()))
  if (redJobs.length === 0) return { rerun: false, reason: 'no-red-jobs', redJobs }
  const upstream = redJobs.filter(job => !mainCiJobIsFanIn(job))
  // 混合紅(0.1.0-beta.168):instrumentOnlyJobIds = 日誌照 ci-instrument-rerun 同一段判定、每個失敗步驟都印了 INSTRUMENT-FAIL 的那幾格,也算沒有裁決;
  // 但至少要有一格是步驟就看得出沒裁決的(逾時 / 取消 / 安裝失敗)—— 全是儀器失效交給 ci-instrument-rerun 按(同一輪只按一次,BL-528)
  const instrumentOnly = job => Boolean(instrumentOnlyJobIds?.has(job?.id)) && `${job?.conclusion || ''}`.toLowerCase() === 'failure'
  // 只有 fan-in 紅、上游沒有一個紅 → 解釋不了,當成有裁決照舊停
  if (upstream.length === 0 || !upstream.every(job => mainCiJobLacksVerdict(job) || instrumentOnly(job)) || !upstream.some(mainCiJobLacksVerdict)) {
    return { rerun: false, reason: 'has-verdict', redJobs }
  }
  if (Number(runAttempt) > 1) return { rerun: false, reason: 'already-rerun', redJobs }
  if (!tokenAvailable) return { rerun: false, reason: 'no-token', redJobs }
  return { rerun: true, reason: 'rerun', redJobs }
}

/**
 * BL-528(2026-12-15):release:auto 與 .github/workflows/ci-instrument-rerun.yml 對齊 —— 同一輪只按一次重跑,誰先按都算,
 * 另一邊讀到已重跑就等結果。那支 workflow 收 main push 那一輪的 INSTRUMENT-FAIL(判定在它自己的「判」那一步,這裡不另寫一份);
 * 這裡只決定 release:auto 該不該先等:
 *   mainCiRerunPressable(run)      按之前再讀一次:只有「第 1 次、已完成」才准按(兩邊同一條;workflow 那邊是 "1 completed")
 *   mainCiRerunInFlight(runs)      有一輪已被重跑、還沒跑完(第 2 次以後、未完成)→ 等結果(誰按的都算)
 *   instrumentRerunPending(…)      第 1 次、結論 failure、已完成的那一輪,ci-instrument-rerun 對它的判定還沒下完 → 先等,
 *                                  不搶先照紅停(它可能是儀器失效、那支 workflow 正要按)。判定表:
 *     不是「第 1 次、failure、已完成」                         → 不等(not-applicable;那支 workflow 不收)
 *     讀不到那支 workflow 的執行紀錄(null)                  → 不等(unreadable;照舊停,note 寫讀不到)
 *     那一輪完成後已過 INSTRUMENT_RERUN_MAX_WAIT_MS           → 不等(timed-out;decide 10 分 + rerun 5 分的逾時加排隊)
 *     完成之後(含 INSTRUMENT_RERUN_SKEW_MS 時鐘差)有那支的執行還沒完成 → 等(deciding)
 *     完成之後還沒有任何一次那支的執行,且未滿 INSTRUMENT_RERUN_GRACE_MS → 等(not-started;workflow_run 事件還沒送到)
 *     其餘                                                      → 不等(decided;它判完了,沒按就是有裁決的紅)
 * 時間一律從那一輪的 updated_at(完成時刻)起算;nowMs 由呼叫端給(測試注入),不在函式裡讀時鐘。
 */
export const CI_INSTRUMENT_RERUN_WORKFLOW_FILE = 'ci-instrument-rerun.yml'
export const INSTRUMENT_RERUN_GRACE_MS = 2 * 60_000
export const INSTRUMENT_RERUN_MAX_WAIT_MS = 20 * 60_000
export const INSTRUMENT_RERUN_SKEW_MS = 60_000

export function mainCiRerunPressable(run) {
  return Number(run?.run_attempt) === 1 && `${run?.status || ''}` === 'completed'
}

export function mainCiRerunInFlight(runs = []) {
  return runs.find(run => Number(run?.run_attempt) > 1 && `${run?.status || ''}` !== 'completed') ?? null
}

export function instrumentRerunPending({ ciRun, instrumentRuns, nowMs } = {}) {
  if (!mainCiRerunPressable(ciRun) || `${ciRun?.conclusion || ''}`.toLowerCase() !== 'failure') return { wait: false, reason: 'not-applicable' }
  if (!Array.isArray(instrumentRuns)) return { wait: false, reason: 'unreadable' }
  const completedAt = Date.parse(ciRun.updated_at)
  if (!Number.isFinite(completedAt) || !Number.isFinite(nowMs)) return { wait: false, reason: 'unreadable' }
  if (nowMs - completedAt >= INSTRUMENT_RERUN_MAX_WAIT_MS) return { wait: false, reason: 'timed-out' }
  const after = instrumentRuns.filter(run => Date.parse(run?.created_at) >= completedAt - INSTRUMENT_RERUN_SKEW_MS)
  if (after.some(run => `${run?.status || ''}` !== 'completed')) return { wait: true, reason: 'deciding' }
  if (after.length === 0 && nowMs - completedAt < INSTRUMENT_RERUN_GRACE_MS) return { wait: true, reason: 'not-started' }
  return { wait: false, reason: 'decided' }
}

/**
 * 混合紅(0.1.0-beta.168;PR #199 run 49703544070 那一型):一格「儀器失效」(失敗步驟全印 INSTRUMENT-FAIL、步驟在安裝之後)+ 一格沒裁決
 *(逾時 / 取消 / 安裝失敗)。ci-instrument-rerun 要每個紅 job 都是儀器失效才按(逾時那一格擋下它),decideMainCiRerun 只看步驟、把儀器失效那一格
 * 當有裁決 → 兩邊都不按、照紅停。這裡補上:只讀「結論 failure、不是 fan-in、照步驟有裁決」的那幾格日誌(同 ci-instrument-rerun「讀」只讀失敗 job),
 * 用 ci-instrument-rerun.yml「判」那一步的同一段 awk 判(執行時從 workflow 檔取出,不另寫一份),全是儀器失效才算沒有裁決。
 *   instrumentFailAwkProgram()        取出那段 awk(YAML 區塊的縮排去掉,等於 bash 寫出的 failing-steps.awk);取不到 → null(呼叫端當有裁決)
 *   logShowsOnlyInstrumentFail(log)   那段 awk 對這份日誌 exit 0 = 每個失敗步驟都印了 INSTRUMENT-FAIL;0 位元組 / awk 跑不起來 → false(判不了,同 workflow)
 *   mixedRedLogCandidates(jobs)       要讀日誌的那幾格;沒有任何一格步驟就看得出沒裁決 → [](全是儀器失效是 ci-instrument-rerun 的事)
 */
export function instrumentFailAwkProgram({ text = null, readFile = readFileSync } = {}) {
  let source = text
  if (source === null) { try { source = readFile(resolve(ROOT, '.github/workflows', CI_INSTRUMENT_RERUN_WORKFLOW_FILE), 'utf8') } catch { return null } }
  const lines = `${source}`.split('\n')
  const start = lines.findIndex(line => /cat > "\$work\/failing-steps\.awk" <<'AWK'\s*$/.test(line))
  const end = start < 0 ? -1 : lines.findIndex((line, index) => index > start && line.trim() === 'AWK')
  if (start < 0 || end < 0) return null
  const body = lines.slice(start + 1, end)
  const indent = Math.min(...body.filter(line => line.trim()).map(line => line.match(/^ */)[0].length))
  if (!Number.isFinite(indent)) return null
  return `${body.map(line => line.slice(indent)).join('\n')}\n`
}

export function logShowsOnlyInstrumentFail(logText, { program = instrumentFailAwkProgram(), awk = 'awk' } = {}) {
  if (!program || !logText) return false
  let dir = null
  try {
    dir = mkdtempSync(join(tmpdir(), 'instrument-fail-'))
    writeFileSync(join(dir, 'failing-steps.awk'), program)
    writeFileSync(join(dir, 'job.log'), logText)
    return spawnSync(awk, ['-f', join(dir, 'failing-steps.awk'), join(dir, 'job.log')], { encoding: 'utf8' }).status === 0
  } catch { return false } finally { if (dir) rmSync(dir, { recursive: true, force: true }) }
}

export function mixedRedLogCandidates(jobs = []) {
  const upstream = jobs.filter(job => ['failure', 'cancelled', 'timed_out'].includes(`${job?.conclusion || ''}`.toLowerCase()) && !mainCiJobIsFanIn(job))
  if (!upstream.some(mainCiJobLacksVerdict)) return []
  return upstream.filter(job => !mainCiJobLacksVerdict(job) && `${job.conclusion}`.toLowerCase() === 'failure')
}

/**
 * 讀 protected main 那一輪 CI 的 jobs、照 decideMainCiRerun 決定,要重跑就用專用憑證送 rerun-failed-jobs。
 * 回 `{ rerun: boolean, wait?: boolean, note: string|null }`;rerun 或 wait 為真 = 呼叫端等一下回頭重讀,
 * 否則 note 給呼叫端在照舊停下之前印出來。curl / readToken / now 可注入(測試用)。
 * BL-528:讀到已被重跑(不論誰按的)→ wait;有裁決的紅先等 ci-instrument-rerun 判完(instrumentRerunPending);按之前再讀一次 run。
 */
export function planProtectedMainCiRerun(workflow, repository, sha, options = {}) {
  return planCiRerun(workflow, repository, sha, { ...options, stage: 'main' })
}

/**
 * BL-585(2026-12-16):PR 階段(pr-checks)exact head 的 CI 紅,也照同一套判:紅的 job 全沒有裁決(decideMainCiRerun)、
 * 第 1 次 → 用同一把重跑憑證(ACTIONS_RERUN_TOKEN_PATH)送 rerun-failed-jobs 並等;有裁決的紅先等 ci-instrument-rerun 判完
 *(它也收 pull_request 那一輪的 INSTRUMENT-FAIL,BL-528 同一條協調),判完沒按就照紅停。
 * 起因:PR #199(run 49703544070)紅在安裝 / 逾時一類,release:auto 只印「has failed checks」就停、不重跑也不提重跑憑證;
 * 協調者拿發版用的 github-token 打 rerun-failed-jobs 被 403,又請 user 去 GitHub 改 token 權限 —— 重跑憑證(user 2026-12-04 建)早就在。
 * 與 main 那段只差在挑哪一輪:同一個 PR head 上可以有好幾輪(依改動那一輪、轉正式觸發的全套那一輪、被 concurrency 取消的),
 * 只看這個 head、pull_request 事件的最新一輪 —— 還在跑 → 等它;不是紅的 → 紅的必過項來自別輪,不重跑(照紅停)。
 */
export function planPullRequestCiRerun(workflow, repository, headSha, options = {}) {
  return planCiRerun(workflow, repository, headSha, { ...options, stage: 'pull-request' })
}

function planCiRerun(workflow, repository, sha, { stage, curl = curlGitHub, readToken = readActionsRerunToken, requested = REQUESTED_CI_RERUNS, now = Date.now } = {}) {
  const short = String(sha).slice(0, 12)
  const pullRequest = stage === 'pull-request'
  const where = pullRequest ? `PR head(${short})` : `protected main(${short})`
  const runsResponse = curl('GET', `${workflowRunsOfCommit(repository, workflow.automation.ciWorkflow.file, sha)}${pullRequest ? '&event=pull_request' : ''}&per_page=50`)
  if (!runsResponse.ok) return { rerun: false, note: `讀不到 ${where}的 CI 執行紀錄,不自動重跑` }
  let runs
  try { runs = JSON.parse(runsResponse.text).workflow_runs || [] } catch { return { rerun: false, note: `${where}的 CI 執行紀錄不是 JSON,不自動重跑` } }
  const guarding = guardingCiRuns(runs, workflow.automation.ciWorkflow.file)
    .filter(run => !pullRequest || (run.head_sha === sha && run.event === 'pull_request'))
  // BL-528:已經被重跑、還在跑(不論是這裡還是 ci-instrument-rerun 按的)→ 等結果,不再按、也不照紅停
  const inFlight = mainCiRerunInFlight(guarding)
  if (inFlight) return { rerun: false, wait: true, note: `CI 執行 ${inFlight.id} 已被重跑(第 ${inFlight.run_attempt} 次,誰按的都算),等結果` }
  const isRed = run => ['failure', 'cancelled', 'timed_out'].includes(`${run.conclusion || ''}`.toLowerCase())
  let run
  if (pullRequest) {
    run = [...guarding].sort((a, b) => `${b.created_at || ''}`.localeCompare(`${a.created_at || ''}`) || (Number(b.id) || 0) - (Number(a.id) || 0))[0]
    if (!run) return { rerun: false, note: `${where}讀不到任何一輪 ${workflow.automation.ciWorkflow.file}(pull_request),不自動重跑` }
    if (`${run.status || ''}` !== 'completed') return { rerun: false, wait: true, note: `${where}最新一輪 CI(執行 ${run.id})還在跑,等它的結果` }
    if (!isRed(run)) return { rerun: false, note: `${where}最新一輪 CI(執行 ${run.id})不是紅的,紅的必過項來自別輪,不自動重跑` }
  } else {
    const red = guarding.filter(isRed)
    if (red.length !== 1) return { rerun: false, note: `${where}紅的 CI 執行有 ${red.length} 輪,認不出唯一的一輪,不自動重跑` }
    run = red[0]
  }
  // 剛送出的重跑在 API 上可能還顯示舊的那一次(run_attempt 仍是 1)→ 不重送第二次,回頭等它開始
  if (requested.has(run.id)) return { rerun: true, note: `CI 執行 ${run.id} 的重跑已送出,等它開始` }
  // 讀全每一頁(readRunJobs):只讀第一頁時,後面有裁決的紅 job 看不到,會被誤判成「只有安裝失敗」而自動重跑
  const jobs = readRunJobs((path) => curl('GET', path), `repos/${repository}/actions/runs/${run.id}/jobs`)
  if (!jobs) return { rerun: false, note: `讀不到 CI 執行 ${run.id} 的完整 job 清單(讀不到、不是 JSON 或少於 total_count),不自動重跑` }
  const token = readToken()
  let decision = decideMainCiRerun({ runAttempt: run.run_attempt, jobs, tokenAvailable: Boolean(token) })
  // 混合紅(0.1.0-beta.168):有一格步驟就看得出沒裁決、其餘照步驟有裁決的 → 讀那幾格的日誌,全是儀器失效才當沒有裁決;
  // 讀不到 / job id 不是數字 / 有一格不是 → 照舊(有裁決,先等 ci-instrument-rerun 判完再照紅停)
  let mixedNote = ''
  const candidates = decision.reason === 'has-verdict' ? mixedRedLogCandidates(jobs) : []
  if (candidates.length) {
    const program = instrumentFailAwkProgram()
    const marked = new Set()
    for (const job of candidates) {
      if (!/^\d+$/.test(String(job.id ?? ''))) break
      const log = curl('GET', `repos/${repository}/actions/jobs/${job.id}/logs`, { follow: true })
      if (!log?.ok || !logShowsOnlyInstrumentFail(log.text, { program })) break
      marked.add(job.id)
    }
    if (marked.size === candidates.length) {
      decision = decideMainCiRerun({ runAttempt: run.run_attempt, jobs, tokenAvailable: Boolean(token), instrumentOnlyJobIds: marked })
      mixedNote = `;其中 ${candidates.map(job => job.name).filter(Boolean).join(' / ') || '(讀不出名稱)'} 每個失敗步驟都印了 INSTRUMENT-FAIL(${CI_INSTRUMENT_RERUN_WORKFLOW_FILE} 同一段判定;同一輪還有逾時 / 取消 / 安裝失敗,它不會按)`
    }
  }
  const names = decision.redJobs.filter(job => !mainCiJobIsFanIn(job)).map(job => job.name).filter(Boolean).join(' / ') || '(讀不出名稱)'
  if (decision.reason === 'no-token') {
    return { rerun: false, note: `這一輪沒有裁決(${names}:安裝階段失敗或被取消 / 逾時),但沒有重跑憑證 —— 找不到或是空的:${ACTIONS_RERUN_TOKEN_PATH}(只開 Actions: Read and write 的 fine-grained token),不自動重跑` }
  }
  if (decision.reason === 'already-rerun') {
    return { rerun: false, note: `這一輪已經重跑過(第 ${run.run_attempt} 次)仍沒有裁決(${names}),不再自動重跑` }
  }
  // BL-528:有裁決的紅 —— ci-instrument-rerun 可能判它是儀器失效、正要按(main push 那一輪它也收)。它判完之前不照紅停;
  // 它判完了再讀一次這一輪:已經不是「第 1 次、已完成」= 它按了 → 等結果
  if (decision.reason === 'has-verdict') {
    const instrument = curl('GET', `repos/${repository}/actions/workflows/${CI_INSTRUMENT_RERUN_WORKFLOW_FILE}/runs?event=workflow_run&per_page=30`)
    let instrumentRuns = null
    if (instrument.ok) { try { instrumentRuns = JSON.parse(instrument.text).workflow_runs ?? null } catch { instrumentRuns = null } }
    const pending = instrumentRerunPending({ ciRun: run, instrumentRuns, nowMs: now() })
    if (pending.wait) return { rerun: false, wait: true, note: `CI 執行 ${run.id} 有裁決的紅(${names}),先等 ${CI_INSTRUMENT_RERUN_WORKFLOW_FILE} 對這一輪下判定(${pending.reason === 'deciding' ? '它還在判' : '它還沒開始'};是儀器失效它會重跑一次)` }
    if (pending.reason === 'decided') {
      // 它判完了:按了的話這一輪已是第 2 次 → 等結果;讀不到就照紅停(不因為讀不到而一直等)
      const after = readMainCiRun(curl, repository, run.id)
      if (after && Number(after.run_attempt) > 1) return { rerun: false, wait: true, note: `CI 執行 ${run.id} 已被 ${CI_INSTRUMENT_RERUN_WORKFLOW_FILE} 重跑(第 ${after.run_attempt} 次),等結果` }
    }
    if (pending.reason === 'unreadable') return { rerun: false, note: `讀不到 ${CI_INSTRUMENT_RERUN_WORKFLOW_FILE} 的執行紀錄,不知道它會不會重跑這一輪 —— 照紅停` }
  }
  if (!decision.rerun) return { rerun: false, note: null }
  // 按之前再讀一次(與 ci-instrument-rerun 的 rerun job 同一條):已經不是「第 1 次、已完成」= 另一邊按了 → 不按,等結果
  const latest = readMainCiRun(curl, repository, run.id)
  if (!latest) return { rerun: false, note: `按重跑之前再讀一次 CI 執行 ${run.id} 讀不到,不自動重跑` }
  if (!mainCiRerunPressable(latest)) return { rerun: false, wait: true, note: `CI 執行 ${run.id} 已被另一邊重跑(現在第 ${latest.run_attempt} 次、${latest.status}),不再按,等結果` }
  let response
  try {
    response = curl('POST', `repos/${repository}/actions/runs/${run.id}/rerun-failed-jobs`, { token })
  } catch (error) {
    // 不帶原例外(cause / spawnargs 會連 Authorization 標頭一起印出);只留錯誤碼,再保險遮掉憑證值
    const code = String(error?.code || 'unknown').split(token).join('[redacted]')
    throw new Error(`重跑請求送不出去(${code}),CI 執行 ${run.id} 沒有重跑`)
  }
  if (!response.ok) {
    return { rerun: false, note: `重跑請求被拒(HTTP ${response.code}):${ACTIONS_RERUN_TOKEN_PATH} 這把憑證要能對 ${repository} 開 Actions: Read and write` }
  }
  requested.add(run.id)
  return { rerun: true, note: `${where}那一輪沒有裁決(${names}${mixedNote}),已用重跑憑證重跑失敗的 job 一次(CI 執行 ${run.id})` }
}

/**
 * 這個 tag 在線上是否真的有一個已發布(非 draft)的 release。
 *
 * 三值:`true` 有、`false` 明確沒有(404)、`null` **讀不到**。
 * 「讀不到」必須與「沒有」分開(M37 第八種形狀):這支的用途是判斷一份發版授權
 * 有沒有被消耗掉,讀不到就當成「沒消耗」會讓同一份授權發第二次;所以呼叫端一律
 * 把 `null` 當成已消耗(fail closed),只有明確的 404 才算那次嘗試沒發出去。
 */
export function classifyReleaseLookup({ ok, code, text }) {
  if (!ok) return code === 404 ? false : null
  try {
    const payload = JSON.parse(text)
    if (payload.draft === true) return false
    return Boolean(payload.published_at) ? true : null
  } catch { return null }
}

export function releasePublishedState(repository, tag) {
  if (!repository) return null
  return classifyReleaseLookup(curlGitHub('GET', `repos/${repository}/releases/tags/${encodeURIComponent(tag)}`))
}

/**
 * 三值 → 「這一版算不算消耗掉一次發布」。純函式,方向是 fail closed:
 *   true  → 算(真的發出去了)
 *   false → 不算(明確 404,那次嘗試沒發成,同一份授權還能續)
 *   null  → **算**(讀不到 ≠ 沒發;讀不到就當沒發會讓同一份授權發第二次)
 * 抽成純函式是因為 2026-09-22 稽核抓到:這個 null→算 的方向先前只有原始碼 regex 在看,
 * 沒有任何行為測試真的餵過 null(所有注入的 lookup 都只回 boolean)。
 */
export function countsAsPublishedFromState(state) {
  return state !== false
}

/** 這一版算不算消耗掉一次發布(有 release,或讀不到 → 都算)。 */
export function releaseCountsAsPublished(repository, tag) {
  return countsAsPublishedFromState(releasePublishedState(repository, tag))
}

/**
 * BL-474:protected main 已經走過這個版號的 tag 時,main 上要出貨的內容是不是**就是** tag 那一份。
 * 錨:0.1.0-beta.162 npm 三包已發布、GitHub Release 那一步因說明超過單一參數上限失敗(run 49067202105);
 * 修發版工具的 PR 合併後 main 走過 tag,只比 commit 的 stale-version 會把它判成「版號沒升」—— 補建與讀回都停住。
 * 要保證的性質是「protected main 上要出貨的內容已經以這個版號發布」,量它的尺與 classifyVersionBump 同一把
 *(releaseContentDigest:npm 三包會收到的檔 ∪ 預覽看得見的檔),不另立判法:
 *   'same'       → main 要出貨的就是 tag 那一份(中間只改了發版工具 / 治理)
 *   'different'  → 出貨內容變了,版號沒升(照舊 stale-version)
 *   'unreadable' → 任一邊算不出指紋(讀不到 ≠ 一樣,M37 第八種形狀)
 */
export function mainReleaseContentVersusTag({ tagDigest = null, mainDigest = null } = {}) {
  if (!tagDigest || !mainDigest) return 'unreadable'
  return tagDigest === mainDigest ? 'same' : 'different'
}

// Release Recover(.github/workflows/release-recover.yml)的派工事件與檔名:tag 已存在、main 已走過它、出貨內容相同,
// Release workflow 的 bind 步會拒絕(tag 必須等於 main head),只能由 Recover 從 protected main 補建 GitHub Release。
export const RECOVER_WORKFLOW_FILE = 'release-recover.yml'

/** 分支名屬於哪個自動化分支命名空間(純函式;不屬於 → null)。自動化分支不是 chat 開的工作分支:不推、不開 PR、不清理。 */
export function automationBranchNamespace(workflow, branch) {
  return (workflow?.automation?.automationBranchNamespaces ?? []).find(item => `${branch}`.startsWith(item.prefix)) ?? null
}
export const RECOVER_DISPATCH_EVENT = 'recover-published-release'

/**
 * 版號有沒有升 —— **合併之前**就判(2026-11-28 R100,beta.152 錨)。
 *
 * 錨:PR #176(beta.152 的內容)與 #177 合併後 main CI 綠,release:auto 卻到 publish 才判 stale-version ——
 * packages/design-system/package.json 仍是 0.1.0-beta.151(= 已發布的 tag)。發版前機器可讀項目自我稽核三項全過、
 * pr-checks / merge 也都沒擋,協調者照規則向 user 要了同意,結果得再開 PR #178 升版號,152 晚約一小時。
 * publish 那一格(buildFiveStepStatus 的 staleVersion)判的是同一件事,只是在合併**之後**;這裡把它提前到合併前,
 * 來源同一份:這個版號的 GitHub Release(releasePublishedState,三值)+ 這個 tag 指向的 commit。
 *
 * 錨:2026-06-08 user 質問「ds push main → template 自動同步」—— 改了出貨內容卻沒升版,產品端重裝到的還是同一版。
 * 要保證的性質:「這次要發的內容,用的是一個還沒發布過的版號」。判法:
 *   這個版號**還沒有** release(明確 404)                    → ok(版號已升,或首發)
 *   讀不到 release(非 404 的失敗)                           → unresolved(儀器失效;讀不到 ≠ 沒發過,M37 第八種形狀)
 *   已經有 release,HEAD 與該 tag 的出貨內容指紋相同(只改治理)   → ok
 *   已經有 release,出貨內容指紋不同                              → unresolved(要先升版號)
 *   已經有 release,但讀不到 tag 的 commit 或任一邊的指紋         → unresolved(儀器失效;本機沒有那個 commit 就先 git fetch --tags)
 * 指紋 = releaseContentDigest(npm 三包會收到的檔 ∪ 預覽看得見的檔,BL-224);2026-12-05 之前用 productContentDigest(只有預覽看得見的檔),
 * 只改 spec.md / ds-canonical / ds-changes.json / tools 這類出貨檔、版號沒升時誤判「只改治理」放行。
 * reason 代碼 `product-unchanged` 沿用(證據與測試讀它),意思是「出貨內容沒變」。
 * 純函式;release-self-audit.mjs 的 version-bump 項目與 pr-checks 共用這一支,不另寫第二份判法。
 */
export function classifyVersionBump({ version, publishedState, tagCommitSha = null, headDigest = null, tagDigest = null } = {}) {
  const tag = `v${version}`
  const evidence = {
    version: version ?? null,
    tag,
    publishedState: publishedState === true || publishedState === false ? publishedState : null,
    tagCommitSha: tagCommitSha || null,
    headDigest: headDigest || null,
    tagDigest: tagDigest || null,
  }
  if (!version) return { ...evidence, status: 'unresolved', reason: 'version-unreadable' }
  if (publishedState === false) return { ...evidence, status: 'ok', reason: 'version-unpublished' }
  if (publishedState !== true) return { ...evidence, status: 'unresolved', reason: 'release-unreadable' }
  if (!tagCommitSha || !headDigest || !tagDigest) return { ...evidence, status: 'unresolved', reason: 'digest-unavailable' }
  if (headDigest === tagDigest) return { ...evidence, status: 'ok', reason: 'product-unchanged' }
  return { ...evidence, status: 'unresolved', reason: 'not-bumped' }
}

const VERSION_BUMP_HOWTO = '改 packages/design-system/package.json 的 version(例:beta.151 → beta.152)後跑 ' +
  'node scripts/generators/sync-version-to-all-manifests.mjs,與內容放在同一個 PR'

/** classifyVersionBump 結果的一句話(release-self-audit 的 detail 與 runner 丟錯共用)。 */
export function versionBumpMessage(verdict = {}) {
  const tag = verdict.tag || '(讀不到版號)'
  switch (verdict.reason) {
    case 'version-unpublished': return `${tag} 還沒有發布過,版號已升`
    case 'product-unchanged': return `${tag} 已發布,但 HEAD 與它的出貨內容指紋相同(npm 三包會收到的檔與預覽看得見的檔都沒改,只改治理),不必升版號`
    case 'not-bumped': return `${tag} 早就發布過,而 HEAD 的出貨內容(npm 三包會收到的檔或預覽看得見的檔)與它不同 —— 版號沒升。要先升版號:${VERSION_BUMP_HOWTO}`
    case 'digest-unavailable': return `${tag} 已發布,但算不出它或 HEAD 的出貨內容指紋(本機可能沒有那個 tag 的 commit:先 git fetch origin --tags)—— 讀不到不等於沒問題`
    case 'release-unreadable': return `讀不到 ${tag} 有沒有發布過(GitHub 讀不到)—— 讀不到不等於沒發過`
    default: return '讀不到 packages/design-system/package.json 的版號'
  }
}

/** 這個版本 tag 指向的 commit(40 碼);讀不到回 null。 */
function releaseTagCommit(repository, tag) {
  if (!repository) return null
  const response = curlGitHub('GET', `repos/${repository}/git/ref/tags/${encodeURIComponent(tag)}`)
  if (!response.ok) return null
  try {
    const sha = JSON.parse(response.text)?.object?.sha
    return /^[0-9a-f]{40}$/.test(sha || '') ? sha : null
  } catch { return null }
}

/**
 * 這個 head 的 PR 是否已經合併(= 不再是「合併前」)。版號判定只在合併前做,讀回與五步狀態共用這一支。
 * 與 merge 那一步的 mergedThisHead 同一個性質:state 是 MERGED,而且 PR 帶的正是現在這個 head。
 */
export function prHeadMerged({ pullRequest, headSha } = {}) {
  return Boolean(pullRequest && pullRequest.state === 'MERGED' && headSha && pullRequest.headRefOid === headSha)
}

/**
 * BL-530:這條分支的 PR 已經合併之後,本機 HEAD 還能不能推、能不能另開 PR(純函式;判定表在 release-workflow.test.mjs「BL-530」)。
 * 0.1.0-beta.164 事故:#197 已合併,本機分支 pkg/hotfix-164 又多了兩個沒推的 commit,續跑 release:auto → 推上去並自動開了 #198
 *(違 AGENTS.md「# Git / release canonical」禁止:同 chat 多 branch 或多 PR)。
 *   not-merged         —— 沒有 PR、PR 開著、或沒合併就關掉:照既有路徑(推分支更新 head / 開 PR)
 *   merged-at-head     —— 已合併,而且現在這份內容就是 main 讀回的那一份(在 protected main 上、HEAD 的 tree = main 的 tree,
 *                         或 PR 帶的正是這個 HEAD,與 prHeadMerged 同一個性質)→ 照現行判完成
 *   merged-new-commits —— 已合併,HEAD 卻多了不在 main 上的 commit → 不推、不開 PR,停下並印出怎麼處理(mergedBranchNewCommitsMessage)
 * pickBranchPullRequest 挑 PR 時開著的優先,所以「已合併」只在這條分支沒有開著的 PR 時成立。
 */
export function mergedBranchHeadVerdict({ pullRequest, headSha, onProtectedMain = false, headContentOnMain = false } = {}) {
  if (pullRequest?.state !== 'MERGED') return 'not-merged'
  if (onProtectedMain === true || headContentOnMain === true || prHeadMerged({ pullRequest, headSha })) return 'merged-at-head'
  return 'merged-new-commits'
}

/** merged-new-commits 時 release:auto 停下印的訊息:指名 PR、分支、多出來的 commit,與兩種處理(帶到下一版分支 / 回 main)。 */
export function mergedBranchNewCommitsMessage(observation = {}) {
  const pull = observation.pullRequest ?? {}
  const prHead = String(pull.headRefOid ?? '')
  const commits = Array.isArray(observation.commitsAfterMergedHead) ? observation.commitsAfterMergedHead : []
  const listed = commits.length ? `:${commits.slice(0, 20).join(';')}${commits.length > 20 ? `;…共 ${commits.length} 個` : ''}` : '(列不出 commit 清單,用下面的 git log 看)'
  return `分支 ${observation.branch} 的 PR #${pull.number} 已經合併(合併的是 ${prHead.slice(0, 12)}),` +
    `本機 HEAD ${String(observation.headSha ?? '').slice(0, 12)} 又多了不在 main 上的 commit${listed} —— ` +
    '不推、不開新 PR(AGENTS.md「# Git / release canonical」禁止:同 chat 多 branch 或多 PR;BL-530)。' +
    `怎麼處理:這些 commit 要進下一版 → 帶到下一版的工作分支(git fetch origin && git switch -c <下一版分支> origin/main && git cherry-pick ${prHead.slice(0, 12)}..${String(observation.headSha ?? 'HEAD').slice(0, 12)});` +
    '不要了或已經在別處 → git switch main && git pull --ff-only。' +
    `看清單:git log --oneline ${prHead.slice(0, 12)}..HEAD。`
}

/** 讀回 + 判定;讀取方式可注入(測試用合成讀回)。 */
export function readVersionBump({
  repository, version, headSha,
  readPublishedState = releasePublishedState, readTagCommit = releaseTagCommit, digest = releaseContentDigest,
} = {}) {
  const tag = `v${version}`
  const publishedState = version ? readPublishedState(repository, tag) : null
  const tagCommitSha = publishedState === true ? readTagCommit(repository, tag) : null
  return classifyVersionBump({
    version,
    publishedState,
    tagCommitSha,
    headDigest: headSha ? digest(headSha) : null,
    tagDigest: tagCommitSha ? digest(tagCommitSha) : null,
  })
}

/**
 * 要發布的這一版,其 provider lifecycle 宣告的前一版,**是不是某個 consumer 手上真的那一版**。
 *
 * 2026-09-21 事故:beta.141 bump 了卻沒發成,beta.142 的鏈因此宣告「前一版是 beta.141」。
 * WM 裝的是 beta.140,升級交易比對 `incoming.immutableHeadSnapshot` 與
 * `installed.currentSnapshot`,不相等 → GOV-UPGRADE-007 → **beta.142 發出去了,
 * 卻沒有任何 consumer 裝得上**,而且要等到發布完、第 5 步失敗才看得見。
 *
 * **這支的第一版自己也踩了同一條**(同日,當天就被自己擋下來):它拿「線上最新已發布版」
 * 當成「consumer 手上那一版」。兩者在「發布了卻沒人裝得上」時分開 —— 正是這次事故本身,
 * 於是修好的 beta.143(宣告前一版 = beta.140 = WM 真的裝著的那一版)反而被擋住。
 * 現在直接量那個性質:宣告的前一版必須**存在於 consumer 實際安裝的版本集合**裡。
 *
 * 三值:`true` 至少有一個 consumer 接得上;`false` 一個都接不上;`null` 讀不到
 *(讀不到 ≠ 相符)。
 */
export function lifecycleChainReachesAConsumer({ declaredPreviousVersion, installedVersions }) {
  const known = (Array.isArray(installedVersions) ? installedVersions : [])
    .filter((item) => item && typeof item.version === 'string' && item.version)
  if (!declaredPreviousVersion || !known.length) {
    return { ok: null, declaredPreviousVersion: declaredPreviousVersion || null, installed: known }
  }
  const reachable = known.filter((item) => item.version === declaredPreviousVersion)
  return { ok: reachable.length > 0, declaredPreviousVersion, installed: known, reachable }
}

/** fork corpus manifest 宣告的前一版(consumer 升級交易實際比對的那個欄位的版號)。 */
function declaredPreviousReleaseVersion() {
  try {
    const manifest = readJson(resolve(ROOT, 'packages/design-system/ds-canonical/fork/manifest.json'))
    return manifest?.providerLifecycle?.immutableHead?.releaseVersion || null
  } catch { return null }
}

/**
 * 排程型監看**某一次跑**的結論,三值:'green' / 'red' / 'unknown'(classifyScheduledMonitor 用它判最新跑完的那一次)。
 * 單次紅只講、不擋(preview / canary 依 canonical 一律 non-blocking);排程連續 2 次沒綠又沒有未結待辦點名 → release:auto 合併前停
 *(防線健康 defenseMergeStop,rule-placement.md「觸發層級」T3)。它存在的理由是
 * 2026-09-22 抓到視覺回歸週跑**連紅六週沒人看見**(只排程、不進 PR)—— 紅燈沒有觀眾等於沒有燈。
 * 「讀不到」與「紅」分開講(M37 第八種形狀)。
 */
export function classifyScheduledMonitorRun(run) {
  if (!run || typeof run !== 'object') return { verdict: 'unknown', detail: '讀不到任何一次跑' }
  const status = `${run.status || ''}`.toLowerCase()
  const conclusion = `${run.conclusion || ''}`.toLowerCase()
  const when = typeof run.created_at === 'string' ? run.created_at.slice(0, 10) : '?'
  if (status !== 'completed') return { verdict: 'unknown', detail: `${when} 還在跑(${status || '?'})` }
  if (conclusion === 'success') return { verdict: 'green', detail: `${when} 綠` }
  if (['failure', 'timed_out', 'cancelled', 'startup_failure', 'action_required'].includes(conclusion)) {
    return { verdict: 'red', detail: `${when} ${conclusion}` }
  }
  return { verdict: 'unknown', detail: `${when} ${conclusion || '?'}` }
}

// ── 排程監看:全部讀;單次紅只講不擋(待辦總帳 SM9,2026-10-14)—— 連續 2 次沒綠又沒有未結待辦點名 → 防線健康升級、合併前停(BL-279 T3,defenseMergeStop)──
//
// 原本只讀 visual-regression.yml 一支(檔名手寫在 printReport 裡),其餘排程監看的結論沒有任何執行面讀:
// 2026-10-14 盤點時 All-Harness 已連 63 晚紅、a11y 69 次排程沒有一次綠、bundle 連 41 天紅,沒有一個人看見
// —— 與 #144「夜間閘紅了 41 晚沒人看見」同一種病。手寫清單本身就是代理(「記得的那幾支」≠「有排程的那幾支」,
// M37):新增一支排程 workflow 就會靜默漏讀。現在清單從 .github/workflows 機械列出,每一支都讀、都印。

/**
 * 每支監看讀最近幾次排程 run:夠看到「最新一次還在跑時,前一次跑完的結論」。不一次讀幾十筆 —— 每筆 run 約 24 KB,
 * 30 筆一支就 700 KB、2–4 秒;「最後一次綠」與「之後連幾次沒綠」改用 GitHub 的 status / created 篩選直接問。
 */
const MONITOR_RECENT_RUNS = 5
/**
 * 排程逾期的寬限。GitHub 的排程本來就會延後(本 repo 實測:`0 2 * * *` 那支在 07:00–08:51 UTC 才跑,晚 5–7 小時),
 * 負載高時也可能整次丟掉;寬限給一天,超過才說「該跑的那次沒跑」。
 */
const MONITOR_OVERDUE_GRACE_MS = 24 * 60 * 60 * 1000
/** release:auto 每輪都印報告;監看一天才變一次,同一個行程 10 分鐘內重用,不每輪重打 API。 */
const MONITOR_CACHE_TTL_MS = 10 * 60 * 1000

function loadWorkflowYamlParser() {
  // 延遲載入:這支模組也是發版同意 hook(consent 子命令)的入口,不得因為還沒 npm ci 就整支載入失敗。
  return createRequire(resolve(ROOT, 'package.json'))('js-yaml').load
}

/** 一份已解析的 workflow 宣告的排程(`on.schedule[].cron`);清單與「cron 何時加進預設分支」共用同一個讀法。 */
function scheduleCronsOf(doc) {
  const triggers = doc && typeof doc === 'object' ? doc.on : null
  const schedule = triggers && typeof triggers === 'object' && !Array.isArray(triggers) ? triggers.schedule : null
  return (Array.isArray(schedule) ? schedule : [])
    .map(entry => (entry && typeof entry.cron === 'string' ? entry.cron.trim() : ''))
    .filter(Boolean)
}

/**
 * 排程監看清單:**從 workflow 檔機械列出**宣告了 `on.schedule` 的那幾支,不手列。
 *
 * 量具自己也要能紅(M32「儀器要先有對照組」),讀不到不得講成「沒有排程」:
 *   - 讀不到目錄、0 個 workflow 檔、載入不了 YAML 解析器 → 儀器失效,0 支。
 *   - 任一檔讀不到 / YAML 解析不了 → 那一支有沒有排程無從得知:整份清單標「不完整」並指名,解析得了的照樣列出。
 *   - 原文有 `cron:` 卻解析出 0 條排程(例如 cron 寫在 schedule 以外的位置)→ 解析結果與原文對不上,同上。
 * 回 `{ ok, reason, scanned, workflows: [{ file, name, crons }] }`。
 */
export function listScheduledWorkflows({ dir = resolve(ROOT, '.github/workflows'), parseYaml = null } = {}) {
  let files
  try {
    files = readdirSync(dir).filter(name => /\.ya?ml$/.test(name)).sort()
  } catch (error) {
    return { ok: false, reason: `讀不到 workflow 目錄(${error.code || error.message})`, scanned: 0, workflows: [] }
  }
  if (!files.length) {
    return { ok: false, reason: 'workflow 目錄裡 0 個 .yml —— 量具沒讀到東西,不是沒有排程', scanned: 0, workflows: [] }
  }
  let parse = parseYaml
  if (!parse) {
    try { parse = loadWorkflowYamlParser() } catch (error) {
      return { ok: false, reason: `載入不了 YAML 解析器 js-yaml(${error.code || error.message};先 npm ci)`, scanned: files.length, workflows: [] }
    }
  }
  const workflows = []
  const undecidable = []
  for (const file of files) {
    let text
    let doc
    try { text = readFileSync(join(dir, file), 'utf8') } catch (error) {
      undecidable.push(`${file}(讀不到:${error.code || error.message})`)
      continue
    }
    try { doc = parse(text) } catch (error) {
      undecidable.push(`${file}(YAML 解析不了:${`${error.message}`.split('\n')[0]})`)
      continue
    }
    const crons = scheduleCronsOf(doc)
    if (!crons.length) {
      if (/^[ \t]*-?[ \t]*cron[ \t]*:/m.test(text)) undecidable.push(`${file}(原文有 cron: 卻解析出 0 條排程)`)
      continue
    }
    workflows.push({ file, name: typeof doc.name === 'string' && doc.name.trim() ? doc.name.trim() : file, crons, ...(SCHEDULED_RUN_WORKFLOWS.includes(file) ? { standIn: true } : {}) })
  }
  return {
    ok: undecidable.length === 0,
    reason: undecidable.length ? `${undecidable.length} 支 workflow 判斷不了有沒有排程:${undecidable.join(';')}` : null,
    scanned: files.length,
    workflows,
  }
}

const CRON_FIELD_BOUNDS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]]

function parseCronField(field, [min, max]) {
  const values = new Set()
  for (const part of field.split(',')) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part)
    if (!match) return null
    const step = match[2] === undefined ? 1 : Number(match[2])
    let low = min
    let high = max
    if (match[1] !== '*') {
      const [from, to] = match[1].split('-').map(Number)
      low = from
      high = to === undefined ? (match[2] === undefined ? from : max) : to
    }
    if (!(step >= 1 && low >= min && high <= max && low <= high)) return null
    for (let value = low; value <= high; value += step) values.add(value)
  }
  return values
}

/** 每一條 cron 前後兩次都隔一週以上、而且只有一條;算不出 → false(照平常的次數判) */
export function runsWeeklyOrLess(crons) {
  if (crons.length !== 1) return false
  const first = nextCronFire(crons[0], new Date())
  const second = first && nextCronFire(crons[0], first)
  return Boolean(second) && second - first >= 7 * 24 * 60 * 60 * 1000
}

/**
 * 一條 cron(POSIX 五欄、UTC —— GitHub Actions schedule 的語法)在 `after` 之後的下一次觸發時間。
 * 只支援數字、`*`、範圍、清單、間隔;其餘寫法(名稱、`@daily` 等)回 null,呼叫端一律講「算不出」,不猜。
 * 日與星期兩欄都有限定時是「任一符合」(Vixie cron:欄位以 `*` 開頭才算沒限定);星期 7 = 星期日。
 */
export function nextCronFire(expression, after) {
  const fields = `${expression || ''}`.trim().split(/\s+/)
  const start = after instanceof Date ? after.getTime() : Date.parse(after)
  if (fields.length !== 5 || !Number.isFinite(start)) return null
  const sets = fields.map((field, index) => parseCronField(field, CRON_FIELD_BOUNDS[index]))
  if (sets.some(set => !set)) return null
  const [minutes, hours, daysOfMonth, months, daysOfWeek] = sets
  if (daysOfWeek.has(7)) daysOfWeek.add(0)
  const dayOfMonthLimited = !fields[2].startsWith('*')
  const dayOfWeekLimited = !fields[4].startsWith('*')
  const sortedHours = [...hours].sort((a, b) => a - b)
  const sortedMinutes = [...minutes].sort((a, b) => a - b)
  const from = Math.floor(start / 60000) * 60000 + 60000 // 嚴格晚於 after,以分鐘為單位
  const first = new Date(from)
  for (let offset = 0; offset < 400; offset += 1) {
    const day = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate() + offset))
    if (!months.has(day.getUTCMonth() + 1)) continue
    const dayOfMonthHit = daysOfMonth.has(day.getUTCDate())
    const dayOfWeekHit = daysOfWeek.has(day.getUTCDay())
    if (!(dayOfMonthLimited && dayOfWeekLimited ? dayOfMonthHit || dayOfWeekHit : dayOfMonthHit && dayOfWeekHit)) continue
    for (const hour of sortedHours) {
      for (const minute of sortedMinutes) {
        const at = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute)
        if (at >= from) return new Date(at)
      }
    }
  }
  return null
}

const toEpochMs = value => (value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value))

/**
 * 從某個時間點(最新一次排程 run 的建立時間,或這條排程開始生效的時間)推「下一次該跑」,超過寬限還沒跑 = 逾期。
 * 逾期代表手上那個結論可能已不是現況(排程被停用、被 GitHub 丟掉)—— 舊的綠不得印成現在的綠(M37)。
 * `since` 可以是一個時間,或 `cron => 時間`(每條 cron 生效的時間不同時)。
 * 多條 cron 取最早那一次;任一條算不出就整個回 `{ nextDue: null, overdue: null }`,不猜。
 */
export function scheduleOverdue(crons, since, now = new Date()) {
  const list = Array.isArray(crons) ? crons : []
  const sinceOf = typeof since === 'function' ? since : () => since
  const dues = list.map(cron => nextCronFire(cron, sinceOf(cron)))
  if (!list.length || dues.some(due => !due)) return { nextDue: null, overdue: null }
  const nextDue = new Date(Math.min(...dues.map(due => due.getTime())))
  return { nextDue, overdue: toEpochMs(now) - nextDue.getTime() > MONITOR_OVERDUE_GRACE_MS }
}

/** 「多久以前」:< 1 小時講分鐘、< 48 小時講小時,其餘講天。 */
export function describeAge(iso, now = new Date()) {
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return '時間不明'
  const minutes = Math.max(0, Math.floor((toEpochMs(now) - at) / 60000))
  if (minutes < 60) return `${minutes} 分鐘前`
  const hours = Math.floor(minutes / 60)
  return hours < 48 ? `${hours} 小時前` : `${Math.floor(hours / 24)} 天前`
}

/**
 * 每條 cron **加進預設分支**的時間(GitHub 只照預設分支上的 workflow 檔排程)。0 筆排程 run 時用它推「第一次該跑」——
 * 不拿 workflow 在 GitHub 的註冊時間(`created_at`)代替:visual-regression / composition-fidelity 05-25 / 05-27 就註冊了,
 * cron 是 08-01(`8c595fcf` #24)才加上,拿註冊時間會把「還沒到第一次排程」講成「該跑卻沒跑」(M37)。
 *
 * 讀法:`git log --first-parent -S<cron> origin/<預設分支> -- <workflow 檔>`(--first-parent = 落到預設分支的那個 commit,
 * squash 或 merge 都是落地時間),由舊到新逐一用**同一個 YAML 讀法**確認 cron 真的在 `on.schedule` 裡(-S 只比字串:
 * 註解、或 `30 2 * * *` 裡的 `0 2 * * *` 都會中),第一個確認到的 commit 時間就是答案。
 * 回 `{ [cron]: ISO 時間 | false | null }`:
 *   ISO 時間  加進預設分支的那一刻
 *   false     歷史讀得到,而且預設分支上**從沒有**這條 cron(本地簽出有、還沒合併進去 —— GitHub 不會照它排程)
 *   null      讀不到(不知道預設分支、沒有 origin/<預設分支>、淺 clone —— 最舊那筆只是截斷點、git 失敗、某個版本讀不出來),
 *             呼叫端講「何時加上未知」,不猜
 */
export function cronAddedOnDefaultBranch(workflow, { defaultBranch, git = args => run('git', args, { allowFailure: true }), parseYaml = null } = {}) {
  const crons = Array.isArray(workflow?.crons) ? workflow.crons : []
  const answer = Object.fromEntries(crons.map(cron => [cron, null]))
  try {
    const branch = defaultBranch === undefined ? loadReleaseWorkflow().automation.defaultBranch : defaultBranch
    if (!branch || !workflow?.file) return answer
    if (git(['rev-parse', '--is-shallow-repository']).stdout !== 'false') return answer
    const ref = `refs/remotes/origin/${branch}`
    if (!git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).ok) return answer
    const parse = parseYaml || loadWorkflowYamlParser()
    const path = `.github/workflows/${workflow.file}`
    for (const cron of crons) {
      const listed = git(['log', '--first-parent', '--reverse', '--format=%H %cI', `-S${cron}`, ref, '--', path])
      if (!listed.ok) continue
      let unreadable = false
      for (const line of listed.stdout.split('\n')) {
        const [sha, at] = line.trim().split(' ')
        if (!sha || !at) continue
        const shown = git(['show', `${sha}:${path}`])
        let doc
        try {
          if (!shown.ok) throw new Error('git show')
          doc = parse(shown.stdout)
        } catch {
          unreadable = true // 這個版本讀不出來:之後就算沒找到,也不得講「預設分支上沒有」
          continue
        }
        if (scheduleCronsOf(doc).includes(cron)) {
          answer[cron] = at
          break
        }
      }
      if (answer[cron] === null && !unreadable) answer[cron] = false
    }
  } catch { /* 讀不到 = 未知,回目前為止的答案(其餘是 null) */ }
  return answer
}

const formatUtc = date => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
const runDay = run => (typeof run?.created_at === 'string' ? run.created_at.slice(0, 10) : '?')
const lower = value => `${value || ''}`.toLowerCase()

function summarizeMonitorRun(run, now) {
  return {
    id: run.id ?? null, url: run.html_url || null, status: run.status || null, conclusion: run.conclusion || null,
    headSha: run.head_sha || null, createdAt: run.created_at || null, age: describeAge(run.run_started_at || run.created_at, now),
  }
}

/**
 * 一支排程監看的判定。純函式:所有外部讀取由呼叫端(readScheduledMonitors)注入,判定表可以直接驗。
 *
 *   workflow     { file, name, crons }(listScheduledWorkflows 的一項)
 *   runs         最近幾次排程 run(`event=schedule`):{ ok: true, totalCount, runs: [新 → 舊] } 或 { ok: false, code, error }
 *   queryProven  同一條查詢這一輪**證明過拿得到資料**嗎(別支監看回了 ≥ 1 筆,或 repo 層對照組回了 ≥ 1 筆)
 *   greens       「最後一次綠」(`event=schedule&status=success`):{ ok: true, totalCount, run, proven } 或 { ok: false };
 *                proven = 這一輪同一個篩選對某一支回過 ≥ 1 筆
 *   streak       最後一次綠之後跑完的排程有幾次(`status=completed&created=>…`):{ ok: true, totalCount } 或 { ok: false }
 *   meta         workflow 本身:{ code, state, created_at };只在 0 筆 / 404 / 逾期時才讀
 *   cronAdded    每條 cron 加進預設分支的時間 `{ [cron]: ISO | false | null }`(cronAddedOnDefaultBranch);只在 0 筆時才讀
 *   jobs         最新跑完那次的 job 清單;只在不是綠時才讀,讀不到 = null
 *   earlierJobs  最新那次之前、連續沒綠的那幾次各自的 job 清單(新 → 舊);只給有「只列、不停」job 的那一支(SCHEDULE_NOTICE_ONLY_JOBS)讀
 *   沒讀的一律 undefined。
 *
 * 一支 workflow 掛好幾個監看 job 時(a11y-and-size:a11y 與 bundle),run 的結論是「任一個 job 沒綠,整支就沒綠」——
 * 「最後一次綠 / 之後連幾次」是**整支**的數字,不是每個 job 的(10-14 實數:整支最後全綠 08-05、之後 70 次;
 * bundle 自己最後綠 09-02、之後 42 次)。所以超過一個 job 時字樣講明「整支」,並把這次綠的 job 也列出來(`jobs`),
 * 不讓人從「沒列出」去猜。
 *
 * verdict 三值沿用 classifyScheduledMonitorRun。**「0 筆」永遠不是綠也不是紅**(M37 第八種形狀:沒觀察到 ≠ 沒發生):
 * 先問查詢有沒有能力看到,再問 workflow 在不在、有沒有被停用、是不是還沒到第一次排程時間,講出是哪一種。
 * 「連幾次沒綠」也一樣:只有查得到、而且與最近幾次對得上才講確數,否則講「至少」。
 */
export function classifyScheduledMonitor({ workflow, runs, queryProven = null, greens, streak, meta, cronAdded, jobs, earlierJobs, now = new Date() } = {}) {
  const crons = Array.isArray(workflow?.crons) ? workflow.crons : []
  const base = {
    verdict: 'unknown', kind: null, detail: '', url: null, latest: null, inProgress: null, lastGreen: null,
    nonGreenStreak: null, nonGreenStreakIsLowerBound: false, nextDue: null, overdue: null, failedJobs: null, jobs: null,
    weekly: runsWeeklyOrLess(crons),
  }
  const metaReadable = meta && (meta.code === 404 || (meta.code >= 200 && meta.code < 300))
  const notRegistered = 'GitHub 上沒有這支 workflow(本地有;排程只在預設分支生效,可能還沒合併進去)'
  if (!runs || runs.ok !== true || !Array.isArray(runs.runs)) {
    const code = runs?.code ?? 0
    if (code === 404 && queryProven === true && meta?.code === 404) return { ...base, kind: 'not-registered', detail: notRegistered }
    return {
      ...base, kind: 'query-failed',
      detail: `排程 run 查詢失敗(${[code ? `HTTP ${code}` : '', runs?.error || ''].filter(Boolean).join(';') || '連線失敗'})—— 讀不到 ≠ 綠`,
    }
  }
  const list = runs.runs.filter(item => item && typeof item === 'object')
  if (!list.length) {
    if (queryProven !== true) {
      return {
        ...base, kind: 'unproven-empty',
        detail: '排程 run 查詢回 0 筆,而這一輪同一條查詢對任何一支都沒拿到資料(repo 層對照組也沒有)—— 證明不了查詢拿得到資料,不得讀成「沒跑過」(量具失效)',
      }
    }
    if (!metaReadable) {
      return { ...base, kind: 'meta-unreadable', detail: `0 次排程 run(查詢已證明拿得到資料),但讀不到 workflow 狀態(${meta?.code ? `HTTP ${meta.code}` : '連線失敗'})` }
    }
    if (meta.code === 404) return { ...base, kind: 'not-registered', detail: notRegistered }
    if (meta.state !== 'active') return { ...base, kind: 'disabled', detail: `排程被停用(workflow state=${meta.state || '?'}),0 次排程 run` }
    // 第一次該跑 = 每條 cron 從「workflow 註冊」與「這條 cron 加進預設分支」兩者較晚的那一刻起算(cronAddedOnDefaultBranch 的理由)
    const registeredAt = toEpochMs(meta.created_at)
    const registered = Number.isFinite(registeredAt) ? `workflow 註冊於 ${formatUtc(new Date(registeredAt))}` : 'workflow 註冊時間讀不到'
    const startOf = cron => new Date(Math.max(registeredAt, toEpochMs(cronAdded?.[cron])))
    // 預設分支上從沒有的 cron(本地有、還沒合併進去)GitHub 不會照它排程,不算進「該跑」
    const offBranch = crons.filter(cron => cronAdded?.[cron] === false)
    const onBranch = crons.filter(cron => cronAdded?.[cron] !== false)
    if (crons.length && !onBranch.length) {
      return {
        ...base, kind: 'not-on-default-branch',
        detail: `已註冊(active),0 次排程 run;cron ${offBranch.join(' / ')} 不在預設分支上(本地簽出有、預設分支沒有 —— GitHub 只照預設分支排程,還沒合併進去就不會跑)`,
      }
    }
    const offNote = offBranch.length ? `(另有 ${offBranch.join(' / ')} 不在預設分支上,不算)` : ''
    if (!onBranch.length || onBranch.some(cron => !Number.isFinite(startOf(cron).getTime()))) {
      return {
        ...base, kind: 'due-unknown',
        detail: `已註冊(active;${registered}),0 次排程 run;排程何時加進預設分支未知(讀不到預設分支的歷史),分不出是「還沒到第一次排程」還是「該跑卻沒跑」${offNote}`,
      }
    }
    const first = scheduleOverdue(onBranch, startOf, now)
    if (!first.nextDue) {
      return { ...base, kind: 'due-unknown', detail: `已註冊(active;${registered}),0 次排程 run;cron 寫法算不出應跑時間${offNote}` }
    }
    const nextDue = first.nextDue.toISOString()
    if (first.overdue === false) {
      return { ...base, kind: 'not-yet-due', nextDue, overdue: false, detail: `已註冊(active),還沒到第一次排程(預計 ${formatUtc(first.nextDue)} 之後;GitHub 常延後數小時)${offNote}` }
    }
    return {
      ...base, kind: 'never-ran', nextDue, overdue: first.overdue,
      detail: `已註冊(active),第一次排程應在 ${formatUtc(first.nextDue)},至今 0 次排程 run —— 沒觀察到 ≠ 沒問題${offNote}`,
    }
  }

  const completed = list.filter(item => lower(item.status) === 'completed')
  const newest = list[0]
  const inProgress = lower(newest.status) === 'completed' ? null : newest
  const timing = scheduleOverdue(crons, newestCronRun(list).created_at, now)
  const shared = {
    nextDue: timing.nextDue ? timing.nextDue.toISOString() : null,
    overdue: timing.overdue,
    inProgress: inProgress ? summarizeMonitorRun(inProgress, now) : null,
  }
  const latest = completed[0]
  if (!latest) {
    return {
      ...base, ...shared, kind: 'running-only', url: newest.html_url || null,
      detail: `${runDay(newest)} 那次還在跑(${newest.status || '?'});讀到的 ${list.length} 次排程裡沒有跑完的`,
    }
  }
  const outcome = classifyScheduledMonitorRun(latest)
  let detail = `${outcome.detail}(${describeAge(latest.run_started_at || latest.created_at, now)}${isStandInRun(latest) ? ',main 上補跑的' : ''})`
  let lastGreen = null
  let nonGreenStreak = null
  let lowerBound = false
  // 這次實際跑了的 job(去掉略過的);超過一個時,「最後一次綠 / 連幾次」是整支的數字,字樣要講明
  const ranJobs = outcome.verdict !== 'green' && Array.isArray(jobs) ? jobs.filter(job => job && lower(job.conclusion) !== 'skipped') : null
  const whole = Boolean(ranJobs && ranJobs.length > 1)
  const green = whole ? '全綠' : '綠'
  const lastGreenLabel = whole ? `整支(${ranJobs.length} 個 job 全綠)最後一次` : '最後一次綠'
  if (outcome.verdict !== 'green') {
    const pageGreen = completed.findIndex(item => lower(item.conclusion) === 'success')
    const sawAll = Number.isInteger(runs.totalCount) && list.length >= runs.totalCount
    const completedTotal = Number.isInteger(runs.totalCount) ? runs.totalCount - (list.length - completed.length) : null
    const seen = completed.length // 最近這幾次裡跑完的,全部沒綠
    if (pageGreen >= 0) {
      lastGreen = completed[pageGreen]
      nonGreenStreak = pageGreen
      detail += `;${lastGreenLabel} ${runDay(lastGreen)},之後連 ${pageGreen} 次沒${green}`
    } else if (sawAll) {
      nonGreenStreak = seen
      detail += `;全部 ${seen} 次排程沒有一次${green}`
    } else if (greens?.ok === true && greens.run) {
      lastGreen = greens.run
      // 確數要兩面對得上:查到的次數不得少於最近幾次裡已經看到的沒綠次數,否則講「至少」
      if (streak?.ok === true && Number.isInteger(streak.totalCount) && streak.totalCount >= seen) {
        nonGreenStreak = streak.totalCount
        detail += `;${lastGreenLabel} ${runDay(lastGreen)},之後連 ${streak.totalCount} 次沒${green}`
      } else {
        nonGreenStreak = seen
        lowerBound = true
        detail += `;${lastGreenLabel} ${runDay(lastGreen)},之後至少 ${seen} 次沒${green}(${streak?.ok === true ? '連續次數與最近幾次對不上' : '連續次數讀不到'})`
      }
    } else if (greens?.ok === true && !greens.run && greens.proven === true && completedTotal !== null) {
      nonGreenStreak = completedTotal
      detail += `;全部 ${completedTotal} 次排程沒有一次${green}`
    } else {
      nonGreenStreak = seen
      lowerBound = true
      detail += greens?.ok === true
        ? `;最近 ${seen} 次排程沒有一次${green}(「綠過沒有」的查詢回 0 筆,但這一輪沒有任何一支證明它拿得到資料,更早的不下結論)`
        : `;最近 ${seen} 次排程沒有一次${green}(更早的讀不到)`
    }
    if (whole) detail += '(次數算整支 workflow,不是各 job 自己的;這次各 job 的結論列在下面)'
  }
  if (inProgress) detail += `;${runDay(inProgress)} 那次還在跑`
  let verdict = outcome.verdict
  let kind = 'latest'
  if (!inProgress && timing.overdue === true) {
    kind = 'stale'
    if (verdict === 'green') verdict = 'unknown' // 舊的綠不是現在的綠;紅照樣是紅(還是沒人證明它好了)
    detail += `;排程應在 ${formatUtc(timing.nextDue)} 再跑,超過一天還沒有新的排程 run` +
      `${meta?.state ? `(workflow state=${meta.state})` : ''} —— 這個結論可能已不是現況`
  }
  const failedOf = list => (Array.isArray(list) ? list
    .filter(job => job && !['success', 'skipped'].includes(lower(job.conclusion)))
    .map(job => ({
      name: job.name || '?', conclusion: job.conclusion || job.status || '?', url: job.html_url || null,
      failedStep: (job.steps || []).find(step => ['failure', 'cancelled', 'timed_out'].includes(lower(step?.conclusion)))?.name || null,
    })) : null)
  const failedJobs = failedOf(ranJobs)
  if (!ranJobs && outcome.verdict !== 'green' && jobs === null) detail += ';讀不到 job 明細'
  return {
    ...base, ...shared, verdict, kind, detail, url: latest.html_url || null,
    latest: summarizeMonitorRun(latest, now),
    lastGreen: lastGreen ? summarizeMonitorRun(lastGreen, now) : null,
    nonGreenStreak, nonGreenStreakIsLowerBound: lowerBound,
    failedJobs, ...(earlierJobs ? { redRuns: [failedJobs, ...earlierJobs.map(failedOf)] } : {}),
    jobs: ranJobs ? ranJobs.map(job => ({ name: job.name || '?', conclusion: job.conclusion || job.status || '?', url: job.html_url || null })) : null,
  }
}

const ISO_SECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
/** 補跑 = 合併後以 repository_dispatch 在 main 上跑同一支 workflow(scheduled-run-request.mjs SCHEDULED_RUN_WORKFLOWS;listing 的 standIn) */
const isStandInRun = run => lower(run?.event) === 'repository_dispatch'
/** 「排程有沒有照時間跑」只看 cron 自己觸發的那幾次:補跑證明內容是好的,不證明 cron 還活著 */
const newestCronRun = list => list.find(run => !isStandInRun(run)) ?? list[0]

/**
 * 補跑併進排程的清單(純函式;BL-746)。性質:「main 上這支檢查最近一次是不是綠、之後連幾次沒綠」—— 補跑跑的是預設分支同一份 workflow
 * 與它的 HEAD,跟下一次 cron 等價,不必等 cron 才歸零;分支 push 觸發的不是 main,不收(查詢只問 repository_dispatch + branch=main)。
 * 排程一次都沒有、或補跑讀不到 → 原樣(0 筆的判法只看 cron)。補跑只收「比讀到的最舊一次排程還新」的:更舊的那段排程沒讀到,併進去會少數。
 */
export function withStandInRuns({ runs, greens }, standIn) {
  if (!runs?.ok || !runs.runs.length || !standIn?.ok || !standIn.runs.length) return { runs, greens, standInAfter: () => 0 }
  const at = run => toEpochMs(run?.created_at)
  const sawAll = Number.isInteger(runs.totalCount) && runs.runs.length >= runs.totalCount
  const oldest = sawAll ? -Infinity : Math.min(...runs.runs.map(at))
  const merged = [...runs.runs, ...standIn.runs.filter(run => at(run) > oldest)].sort((a, b) => at(b) - at(a))
  const green = standIn.runs.find(run => lower(run.conclusion) === 'success') ?? null
  const complete = Number.isInteger(standIn.totalCount) && standIn.runs.length >= standIn.totalCount
  return {
    runs: { ...runs, runs: merged, totalCount: Number.isInteger(runs.totalCount) && Number.isInteger(standIn.totalCount) ? runs.totalCount + standIn.totalCount : null },
    greens: greens?.ok && green && !(at(greens.run) >= at(green)) ? { ...greens, run: green } : greens,
    // 某個時間之後跑完的補跑有幾次;這一頁蓋不到那麼早 → null(次數講「至少」)
    standInAfter: since => (complete || standIn.runs.some(run => at(run) <= toEpochMs(since))
      ? standIn.runs.filter(run => at(run) > toEpochMs(since) && lower(run.status) === 'completed').length : null),
  }
}

/** 讀不到是因為傳輸 / 伺服器暫時性問題(斷線、5xx、限流、回應不是 JSON)—— 這種結果不得進快取。 */
const transientFailure = response => !response.ok && (response.code === 0 || response.code === 403 || response.code === 408 ||
  response.code === 429 || response.code >= 500 || response.error === '回應不是 JSON')

/**
 * 讀全部排程監看。**只讀**:每一個請求都是 GET。分兩批、每批平行送(`githubBatch(paths)` 回與 paths 同序的
 * `{ ok, code, text }`;預設 curlGitHubParallel)。測試可只注入單筆的 `github(path)`。
 *   第一批(每支 2 個):最近 5 次排程 run;最後一次綠(status=success 的第 1 筆)。收得到補跑的(standIn)多一個:main 上最近 5 次補跑(withStandInRuns)。
 *   第二批(依第一批而定):不是綠 → 那次的 job 清單(有「只列、不停」job 的那一支,連續沒綠的每一次都讀);最近 5 次沒綠又查得到最後一次綠 → 之後跑完幾次;
 *     0 筆 / 404 / 逾期 → workflow 狀態;這一輪沒有任何一支拿到資料 → repo 層對照組(同一個 event=schedule 篩選)。
 *   0 筆的那幾支另讀本地 git:每條 cron 何時加進預設分支(`cronAdded`,預設 cronAddedOnDefaultBranch)。
 *
 * **篩選寫在網址上 ≠ 回來的就是那種東西**(M37):GitHub 對拼錯 / 不認得的查詢參數是**靜默忽略**,照樣回 200。
 * 所以每一條查詢回來的每一筆,都拿它自己的欄位對一次網址上的篩選(event / status / conclusion / created / 哪一次跑的 job),
 * 任何一筆對不上 = 篩選沒生效 = 這條查詢「讀不到」—— 不是綠、不是紅,也不是 0 筆。(篩選沒生效只會讓結果變**多**,
 * 所以它不影響「0 筆」的證明:沒套上篩選還是 0 筆,套上了一樣是 0 筆。)
 * 回傳另帶 `transientFailures`:這一輪因傳輸 / 伺服器暫時性問題沒讀到的請求數(scheduledMonitorsForReport 據此不快取)。
 */
export function readScheduledMonitors(repository, { github = null, githubBatch = null, now = new Date(), listing = null, cronAdded = cronAddedOnDefaultBranch } = {}) {
  const found = listing ?? listScheduledWorkflows()
  const readout = {
    listing: { ok: found.ok, reason: found.reason, scanned: found.scanned, count: found.workflows.length },
    control: null,
    monitors: {},
    transientFailures: 0,
  }
  const record = (workflow, verdict) => {
    readout.monitors[workflow.file] = { file: workflow.file, name: workflow.name, crons: workflow.crons, ...(workflow.standIn ? { standIn: true } : {}), ...verdict }
  }
  if (!repository) {
    for (const workflow of found.workflows) {
      record(workflow, classifyScheduledMonitor({ workflow, runs: { ok: false, code: 0, error: '不知道目標 repo(release-workflow.json 讀不到)' }, now }))
    }
    return readout
  }
  const batch = githubBatch ?? (github ? paths => paths.map(path => github(path)) : curlGitHubParallel)
  const parse = response => {
    if (!response?.ok) return { ok: false, code: response?.code ?? 0, body: null, error: response?.error || null }
    try { return { ok: true, code: response.code, body: JSON.parse(response.text) } } catch {
      return { ok: false, code: response.code, body: null, error: '回應不是 JSON' }
    }
  }
  const fetchAll = paths => {
    if (!paths.length) return []
    let responses
    try { responses = batch(paths) } catch (error) {
      responses = paths.map(() => ({ ok: false, code: 0, error: `傳輸丟錯:${error?.message || error}` }))
    }
    const parsed = paths.map((_, index) => parse(responses?.[index]))
    readout.transientFailures += parsed.filter(transientFailure).length
    return parsed
  }
  // 一條 run 清單查詢的回應:每一筆都要符合網址上的篩選(event 一律有;其餘依查詢而定)
  const runList = (response, { event = 'schedule', branch = null, status = null, conclusion = null, createdAfter = null } = {}) => {
    if (!response.ok) return { ok: false, code: response.code, error: response.error || null }
    const runs = response.body?.workflow_runs
    if (!Array.isArray(runs)) return { ok: false, code: response.code, error: '回應裡沒有 workflow_runs' }
    const after = createdAfter === null ? null : toEpochMs(createdAfter)
    const off = runs.filter(run => !run || typeof run !== 'object' || lower(run.event) !== event
      || (branch !== null && run.head_branch !== branch)
      || (status !== null && lower(run.status) !== status)
      || (conclusion !== null && lower(run.conclusion) !== conclusion)
      || (after !== null && !(toEpochMs(run.created_at) > after)))
    if (off.length) {
      const wanted = [`event=${event}`, branch && `branch=${branch}`, status && `status=${status}`, conclusion && `conclusion=${conclusion}`, createdAfter && `created>${createdAfter}`].filter(Boolean).join('、')
      return { ok: false, code: response.code, error: `篩選沒生效:回了 ${off.length} 筆不符(${wanted})的 run` }
    }
    return { ok: true, totalCount: response.body.total_count, runs }
  }
  const workflowPath = file => `repos/${repository}/actions/workflows/${encodeURIComponent(file)}`
  const scheduled = file => `${workflowPath(file)}/runs?event=schedule`

  // 第一批。只取排程那幾次(event=schedule):visual-regression.yml 也接 PR 分支的重拍請求(push)與 dispatch,
  // 「這支 workflow 最新的一次」不等於「排程監看最新的一次」(M37)。
  const standIns = found.workflows.filter(workflow => workflow.standIn)
  const first = fetchAll([...found.workflows.flatMap(workflow => [
    `${scheduled(workflow.file)}&per_page=${MONITOR_RECENT_RUNS}`,
    `${scheduled(workflow.file)}&status=success&per_page=1`,
  ]), ...standIns.map(workflow => `${workflowPath(workflow.file)}/runs?event=repository_dispatch&branch=main&per_page=${MONITOR_RECENT_RUNS}`)])
  const observed = found.workflows.map((workflow, index) => {
    const runs = runList(first[index * 2])
    const greensList = runList(first[index * 2 + 1], { conclusion: 'success' })
    const greens = greensList.ok ? { ok: true, totalCount: greensList.totalCount, run: greensList.runs[0] || null } : { ok: false }
    return { workflow, runs, greens }
  })
  let queryProven = observed.some(item => item.runs.ok && item.runs.runs.length > 0)
  const greensProven = observed.some(item => item.greens.ok && item.greens.run)
  standIns.forEach((workflow, index) => {
    const item = observed.find(entry => entry.workflow === workflow)
    Object.assign(item, withStandInRuns(item, runList(first[found.workflows.length * 2 + index], { event: 'repository_dispatch', branch: 'main' })))
  })

  // 第二批
  const plan = []
  const ask = (path, use) => plan.push({ path, use })
  const needsProof = observed.some(item => (item.runs.ok && !item.runs.runs.length) || item.runs.code === 404)
  if (!queryProven && needsProof) {
    // 對照組(M32「回 0 筆先證明它拿得到資料」):同一個 event=schedule 篩選換成 repo 層 —— repo 只要有過任何排程 run 就必須拿得到。
    ask(`repos/${repository}/actions/runs?event=schedule&per_page=1`, response => {
      const control = runList(response)
      readout.control = { code: response.code, found: control.ok ? control.runs.length : null, ...(control.ok ? {} : { error: control.error }) }
      queryProven = control.ok && control.runs.length > 0
    })
  }
  for (const item of observed) {
    const { workflow, runs, greens } = item
    item.greens = { ...greens, proven: greensProven }
    const list = runs.ok ? runs.runs : []
    const newest = list[0] || null
    const completed = list.filter(run => lower(run.status) === 'completed')
    const latest = completed[0] || null
    const stale = Boolean(newest && lower(newest.status) === 'completed'
      && scheduleOverdue(workflow.crons, newestCronRun(list).created_at, now).overdue === true)
    if ((runs.ok && !newest) || runs.code === 404 || stale) {
      ask(workflowPath(workflow.file), response => {
        item.meta = { code: response.code, state: response.body?.state ?? null, created_at: response.body?.created_at ?? null }
      })
    }
    if (runs.ok && !newest) {
      try { item.cronAdded = cronAdded(workflow) } catch { item.cronAdded = null }
    }
    if (latest && lower(latest.conclusion) !== 'success') {
      const readJobs = (run, use) => {
        use(null)
        if (!/^\d+$/.test(`${run.id}`)) return
        // job 也要對:每一個都屬於這一次 run(`filter=latest` 沒生效時會混進較早那一輪的 job)
        const attempt = Number.isInteger(run.run_attempt) ? run.run_attempt : null
        ask(`repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=50`, response => {
          const jobs = response.ok && Array.isArray(response.body?.jobs) ? response.body.jobs : null
          // 只讀第 1 頁(排程 workflow 最多約 20 個 job):total_count 比讀到的多 = 不完整,照讀不到處理,不拿半份當全份
          const complete = jobs && (!Number.isInteger(response.body?.total_count) || jobs.length >= response.body.total_count)
          use(complete && jobs.every(job => job && job.run_id === run.id && (attempt === null || job.run_attempt === attempt)) ? jobs : null)
        })
      }
      readJobs(latest, jobs => { item.jobs = jobs })
      if (Object.hasOwn(SCHEDULE_NOTICE_ONLY_JOBS, workflow.file)) {
        const green = completed.findIndex(run => lower(run.conclusion) === 'success')
        item.earlierJobs = []
        completed.slice(1, green < 0 ? undefined : green).forEach((run, index) => readJobs(run, jobs => { item.earlierJobs[index] = jobs }))
      }
      const sawAll = Number.isInteger(runs.totalCount) && list.length >= runs.totalCount
      const pageGreen = completed.some(run => lower(run.conclusion) === 'success')
      const since = greens.ok ? greens.run?.created_at : null
      if (!pageGreen && !sawAll && typeof since === 'string' && ISO_SECOND.test(since)) {
        ask(`${scheduled(workflow.file)}&status=completed&created=${encodeURIComponent(`>${since}`)}&per_page=1`, response => {
          const after = runList(response, { status: 'completed', createdAfter: since })
          const standIn = item.standInAfter ? item.standInAfter(since) : 0
          item.streak = after.ok && Number.isInteger(after.totalCount) && standIn !== null ? { ok: true, totalCount: after.totalCount + standIn } : { ok: false }
        })
      }
    }
  }
  const second = fetchAll(plan.map(step => step.path))
  plan.forEach((step, index) => step.use(second[index]))

  for (const { workflow, runs, greens, streak, meta, cronAdded: added, jobs, earlierJobs } of observed) {
    record(workflow, classifyScheduledMonitor({ workflow, runs, queryProven, greens, streak, meta, cronAdded: added, jobs, earlierJobs, now }))
  }
  return readout
}

let scheduledMonitorCache = null

/**
 * printReport 用的入口:讀監看的任何失敗都只變成一行儀器失效,不得讓 status / auto 丟錯(讀不到在防線健康是一項「量不到」的發現,
 * 沒有未結待辦點名就合併前停 —— BL-313)。
 * 同一個行程 10 分鐘內重用上一次的結果(release:auto 每輪都印報告)。**不完整的結果不快取**:丟錯、清單不完整、
 * 這一輪有請求因傳輸 / 伺服器暫時性問題沒讀到、或任何一支是「查詢失敗 / 證明不了 / 讀不到 workflow 狀態」——
 * 否則一次斷網會讓接下來 10 分鐘每一輪都印同一份「讀不到」。
 */
export function scheduledMonitorsForReport(repository, { read = readScheduledMonitors, nowMs = Date.now() } = {}) {
  if (scheduledMonitorCache && scheduledMonitorCache.repository === repository && nowMs - scheduledMonitorCache.at < MONITOR_CACHE_TTL_MS) {
    return scheduledMonitorCache.readout
  }
  try {
    const readout = read(repository)
    const complete = readout?.listing?.ok === true && !(readout.transientFailures > 0)
      && !Object.values(readout.monitors || {}).some(item => ['query-failed', 'unproven-empty', 'meta-unreadable'].includes(item?.kind))
    scheduledMonitorCache = complete ? { repository, at: nowMs, readout } : null
    return readout
  } catch (error) {
    return {
      listing: { ok: false, reason: `讀排程監看時丟錯:${error instanceof Error ? error.message : error}`, scanned: 0, count: 0 },
      control: null,
      monitors: {},
    }
  }
}

/**
 * 排程監看印給人看的幾行(純函式)。每支一行結論 + 多久以前;不是綠的逐一列出這次跑了的 job —— 沒綠的(✗)擋在哪一步,
 * 綠的(✓)也列(一支 workflow 掛好幾個 job 時,整支紅不代表每個 job 都紅,不得讓人從「沒列出」去猜),再附 run 連結。
 */
export function formatScheduledMonitorLines(readout) {
  const listing = readout?.listing || { ok: false, reason: '沒有讀到監看結果', scanned: 0, count: 0 }
  const monitors = Object.values(readout?.monitors || {})
  const tally = { green: 0, red: 0, unknown: 0 }
  for (const item of monitors) tally[Object.hasOwn(tally, item.verdict) ? item.verdict : 'unknown'] += 1
  const lines = [`   排程監看(紅一次不擋,一週以上才跑一次的除外;連續 2 次沒綠又沒有未結待辦點名 → release:auto 合併前停,見下方防線健康;清單由 .github/workflows 裡宣告 schedule 的 workflow 機械列出,共 ${monitors.length} 支):` +
    `🔴 ${tally.red} 紅 · ⚠️ ${tally.unknown} 不明 · ⓘ ${tally.green} 綠`]
  if (!listing.ok) lines.push(`   ⚠️ 監看清單不完整(量具):${listing.reason}`)
  else if (!monitors.length) lines.push(`   ⓘ 掃了 ${listing.scanned} 支 workflow,沒有任何一支宣告 schedule(原文也沒有 cron:)`)
  for (const item of monitors) {
    const mark = item.verdict === 'green' ? 'ⓘ' : item.verdict === 'red' ? '🔴' : '⚠️'
    lines.push(`   ${mark} ${item.name}(${item.file},cron ${(item.crons || []).join(' / ')} UTC):${item.detail}`)
    for (const job of item.failedJobs || []) {
      lines.push(`        ✗ ${job.name}:${job.conclusion}${job.failedStep ? `,擋在「${job.failedStep}」` : ''}`)
    }
    for (const job of (item.jobs || []).filter(job => lower(job.conclusion) === 'success')) lines.push(`        ✓ ${job.name}:success`)
    if (item.url) lines.push(`        ${item.url}`)
  }
  return lines
}

// ─────────────────────────────────────────────────────────────────────────────
// CI 時間餘裕(2026-11-28 R97 根層;列出的 job 是防線健康的一項發現,沒有未結待辦的 evidence 有一條整條等於 defense-health/ci-headroom 就合併前停,BL-313;鍵不帶 job 數,數字在 detail,BL-348)
// ─────────────────────────────────────────────────────────────────────────────
// 錨:0.1.0-beta.152 發布兩次停住,都是 CI 瀏覽器 job 撞 timeout-minutes 25 被取消(escape-and-focus (0/2) 在 main 66c5139c
// 25.2 分;layout spacing and density 在 PR #178 25 分)。兩個 job 早就長期貼在上限(21–24.5 分),同族還有 layout body edges (1/2)
// 21.8、overlay + theme 21.8;早上看到 87% 卻只記追蹤 —— 逼近上限沒有任何機械預警。這一段讀 protected main 最新一輪(跑完的)
// CI 每個 job 的實際時長(matrix 每格各算),對照**那一輪 commit 的** ci.yml 裡該 job 的 timeout-minutes,列出用到門檻以上的。
// 處理方式只有一種:照既有做法拆平行(matrix 分片),不調高上限。讀不到 = 印「讀不到」,不得印成沒有問題(M37 第八種形狀)。

/** 用到上限的幾成就列出來(具名常數;改門檻只改這裡)。 */
export const CI_TIMEOUT_HEADROOM_THRESHOLD = 0.8
/** job 沒寫 timeout-minutes 時 GitHub Actions 的預設上限(分鐘)。 */
export const GITHUB_DEFAULT_JOB_TIMEOUT_MINUTES = 360
const CI_HEADROOM_REMEDY = '照既有做法拆平行(matrix 分片),不調高 timeout-minutes'

/** ci.yml(已解析)每個 job 的顯示名樣板與上限;timeout-minutes 不是正數(例如寫成運算式)→ null = 讀不到上限。純函式。 */
export function ciJobTimeouts(doc) {
  const jobs = doc && typeof doc === 'object' && doc.jobs && typeof doc.jobs === 'object' ? doc.jobs : {}
  return Object.entries(jobs).map(([key, job]) => {
    const raw = job && typeof job === 'object' ? job['timeout-minutes'] : undefined
    const timeoutMinutes = raw === undefined
      ? GITHUB_DEFAULT_JOB_TIMEOUT_MINUTES
      : (typeof raw === 'number' && raw > 0 ? raw : null)
    return { key, name: typeof job?.name === 'string' && job.name ? job.name : key, timeoutMinutes }
  })
}

const escapeRegExpText = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** GitHub 給 run 裡的 job 取的名字:顯示名(運算式換成實際值),matrix 且名字沒用到 matrix 時再接「 (值, 值)」。 */
function ciJobNameMatcher(template) {
  const pattern = template.split(/\$\{\{[^}]*\}\}/).map(escapeRegExpText).join('.+?')
  return new RegExp(`^${pattern}(?: \\(.*\\))?$`)
}

/**
 * 判定(純函式):runJobs = 那一輪 CI 的 job(含 matrix 每格,各自一筆:{ name, startedAt, completedAt, conclusion });
 * ciJobs = ciJobTimeouts 的輸出。每一筆各自算「實際分鐘 / 該 job 的上限」,≥ threshold 就列進 near(由高到低)。
 * 對不到 ci.yml 的 job 或上限讀不到 → unmatched;沒有開始 / 結束時間(還沒跑完、讀不到)→ unmeasured。skipped 不算。
 */
export function classifyCiTimeoutHeadroom({ runJobs = [], ciJobs = [], threshold = CI_TIMEOUT_HEADROOM_THRESHOLD } = {}) {
  const owners = ciJobs.map(job => ({
    ...job,
    matcher: ciJobNameMatcher(job.name),
    literalLength: job.name.replace(/\$\{\{[^}]*\}\}/g, '').length,
  }))
  const near = []
  const unmatched = []
  const unmeasured = []
  let measured = 0
  for (const job of runJobs) {
    if (lower(job?.conclusion) === 'skipped') continue
    const start = Date.parse(job?.startedAt || '')
    const end = Date.parse(job?.completedAt || '')
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) { unmeasured.push(job?.name || '(沒有名字)'); continue }
    const minutes = (end - start) / 60000
    const owner = owners.filter(item => item.matcher.test(job.name || '')).sort((a, b) => b.literalLength - a.literalLength)[0]
    if (!owner || owner.timeoutMinutes === null) { unmatched.push({ name: job.name, minutes }); continue }
    measured += 1
    const ratio = minutes / owner.timeoutMinutes
    if (ratio >= threshold) near.push({ name: job.name, key: owner.key, minutes, limit: owner.timeoutMinutes, ratio })
  }
  near.sort((a, b) => b.ratio - a.ratio)
  return { threshold, measured, near, unmatched, unmeasured }
}

/**
 * 多輪耗時趨勢看 main 最近幾輪跑完的 CI(BL-279 (c))。這是觀察窗,不是門檻:AI 推導(一輪 PR 合併約一輪 main CI,
 * 10 輪約一到兩週的合併量);判「會不會碰到上限」用的仍是同一份 timeout-minutes 與 CI_TIMEOUT_HEADROOM_THRESHOLD。列出的 job 交防線健康(BL-313)。
 */
export const CI_DURATION_TREND_RUNS = 10

/**
 * 多輪耗時趨勢(純函式)。history = 由新到舊的 [{ runId, headSha, runJobs }](runJobs 形狀同 classifyCiTimeoutHeadroom);
 * ciJobs = **目前** ci.yml 的上限(會不會碰到的是現在的上限)。每個 job 名(matrix 每格分開)排出由舊到新的「實際 / 上限」序列:
 *   crossed = 窗內幾輪 ≥ threshold;projectedRuns = 至少 3 個點時以最小平方法的斜率外推,還要幾輪碰到上限(斜率 ≤ 0 → null)。
 * 列出(flagged):crossed ≥ 1,或 projectedRuns ≤ 觀察窗輪數(照現在的速度,下一個同樣長的窗內就會碰到)。
 * 能讀的輪數 < 2 → measuredRuns 照實回,呼叫端印「量不到」(一輪看不出趨勢)。
 */
export function classifyCiDurationTrend({ history = [], ciJobs = [], threshold = CI_TIMEOUT_HEADROOM_THRESHOLD, window = CI_DURATION_TREND_RUNS } = {}) {
  const ordered = [...history].reverse()
  const series = new Map()
  ordered.forEach((run, index) => {
    const verdict = classifyCiTimeoutHeadroom({ runJobs: run.runJobs || [], ciJobs, threshold: 0 })
    for (const item of verdict.near) {
      if (!series.has(item.name)) series.set(item.name, { name: item.name, limit: item.limit, points: [] })
      series.get(item.name).points.push({ index, ratio: item.ratio, minutes: item.minutes, runId: run.runId })
    }
  })
  const flagged = []
  for (const entry of series.values()) {
    const points = entry.points
    const crossed = points.filter(point => point.ratio >= threshold).length
    let projectedRuns = null
    if (points.length >= 3) {
      const meanX = points.reduce((sum, point) => sum + point.index, 0) / points.length
      const meanY = points.reduce((sum, point) => sum + point.ratio, 0) / points.length
      const sxx = points.reduce((sum, point) => sum + (point.index - meanX) ** 2, 0)
      const slope = sxx > 0 ? points.reduce((sum, point) => sum + (point.index - meanX) * (point.ratio - meanY), 0) / sxx : 0
      const latest = points.at(-1).ratio
      if (slope > 0) projectedRuns = latest >= 1 ? 0 : (1 - latest) / slope
    }
    if (crossed > 0 || (projectedRuns !== null && projectedRuns <= window)) {
      flagged.push({ name: entry.name, limit: entry.limit, ratios: points.map(point => point.ratio), crossed, projectedRuns })
    }
  }
  flagged.sort((a, b) => b.crossed - a.crossed || (a.projectedRuns ?? Infinity) - (b.projectedRuns ?? Infinity) || b.ratios.at(-1) - a.ratios.at(-1))
  return { threshold, window, measuredRuns: ordered.filter(run => (run.runJobs || []).length).length, jobsTracked: series.size, flagged }
}

/** 讀回:protected main 最新一輪**跑完的** CI run、它的全部 job、那一輪 commit 的 ci.yml。任一讀不到 → { ok: false, reason }。
 * 另讀最近 CI_DURATION_TREND_RUNS 輪的 job 給 trend(讀不到的那幾輪只少一個點,不讓整段讀不到;trend 自己判量不到)。 */
export function readCiTimeoutHeadroom(repository, {
  github = path => curlGitHub('GET', path), githubBatch = null, parseYaml = null, workflow = null,
} = {}) {
  const automation = (workflow || loadReleaseWorkflow()).automation
  const file = automation.ciWorkflow.file
  const branch = automation.defaultBranch
  if (!repository) return { ok: false, reason: '沒有目標 repo' }
  const json = (response) => { try { return JSON.parse(response.text) } catch { return null } }
  const runs = github(`repos/${repository}/actions/workflows/${encodeURIComponent(file)}/runs?branch=${encodeURIComponent(branch)}&status=completed&per_page=${CI_DURATION_TREND_RUNS}`)
  const recentRuns = runs.ok ? (json(runs)?.workflow_runs || []) : []
  const run = recentRuns[0] || null
  if (!runs.ok) return { ok: false, reason: `讀不到 ${branch} 的 ${file} run(HTTP ${runs.code})` }
  if (!run?.id) return { ok: false, reason: `${branch} 上找不到跑完的 ${file} run` }
  const runInfo = { id: run.id, headSha: run.head_sha || null, url: run.html_url || null, conclusion: run.conclusion || null }
  const contents = github(`repos/${repository}/contents/.github/workflows/${encodeURIComponent(file)}?ref=${runInfo.headSha}`)
  const payload = contents.ok ? json(contents) : null
  if (!payload || payload.encoding !== 'base64' || typeof payload.content !== 'string') {
    return { ok: false, run: runInfo, reason: `讀不到那一輪 commit 的 .github/workflows/${file}(HTTP ${contents.code})` }
  }
  let ciJobs
  try {
    ciJobs = ciJobTimeouts((parseYaml || loadWorkflowYamlParser())(Buffer.from(payload.content, 'base64').toString('utf8')))
  } catch (error) {
    return { ok: false, run: runInfo, reason: `解析 ${file} 失敗:${error instanceof Error ? error.message : error}` }
  }
  if (!ciJobs.length) return { ok: false, run: runInfo, reason: `${file} 解析出來沒有任何 job(量具失效)` }
  let lastCode = 0
  const jobs = readRunJobs((path) => { const response = github(path); lastCode = response.code; return response }, `repos/${repository}/actions/runs/${run.id}/jobs`)
  if (!jobs?.length) return { ok: false, run: runInfo, reason: `run ${run.id} 的 job 清單讀不到或不完整(最後一頁 HTTP ${lastCode})` }
  const runJobs = jobs.map(job => ({ name: job.name, startedAt: job.started_at, completedAt: job.completed_at, conclusion: job.conclusion }))
  // 趨勢:其餘幾輪的 job 一次並行讀(第 1 頁並行,超過 100 個 job 的那幾輪再一次並行補讀其餘頁 —— readJobPages;
  // BL-499 之後每輪 101 個 job,只讀第 1 頁會把每一輪都判不完整、趨勢只剩 1 個點;補讀仍不完整的那一輪整輪丟掉、不拿半份當一個點)
  const older = recentRuns.slice(1).filter(item => item?.id)
  const batch = githubBatch || (paths => paths.map(path => github(path)))
  const responses = older.length ? readJobPages(older.map(item => `repos/${repository}/actions/runs/${item.id}/jobs?per_page=100`), batch) : []
  const history = [{ runId: run.id, headSha: runInfo.headSha, runJobs }]
  older.forEach((item, index) => {
    const body = responses[index]?.ok ? json(responses[index]) : null
    if (!body || !Array.isArray(body.jobs) || (Number.isInteger(body.total_count) && body.jobs.length < body.total_count)) return
    history.push({ runId: item.id, headSha: item.head_sha || null, runJobs: body.jobs.map(job => ({ name: job.name, startedAt: job.started_at, completedAt: job.completed_at, conclusion: job.conclusion })) })
  })
  const trend = { requestedRuns: recentRuns.length, ...classifyCiDurationTrend({ history, ciJobs }) }
  return { ok: true, run: runInfo, totalJobs: runJobs.length, ...classifyCiTimeoutHeadroom({ runJobs, ciJobs }), trend }
}

let ciHeadroomCache = null
/** printReport 用的入口:任何失敗都變成一行「讀不到」(不丟錯;防線健康把它當一項量不到的發現)。完整讀回 10 分鐘內重用(release:auto 每輪都印)。 */
export function ciTimeoutHeadroomForReport(repository, { read = repo => readCiTimeoutHeadroom(repo, { github: path => (gitHubReads ? gitHubReads.batch([path])[0] : curlGitHub('GET', path)), githubBatch: gitHubReadBatch }), nowMs = Date.now() } = {}) {
  if (ciHeadroomCache && ciHeadroomCache.repository === repository && nowMs - ciHeadroomCache.at < MONITOR_CACHE_TTL_MS) {
    return ciHeadroomCache.readout
  }
  try {
    const readout = read(repository)
    ciHeadroomCache = readout?.ok === true ? { repository, at: nowMs, readout } : null
    return readout
  } catch (error) {
    return { ok: false, reason: `讀 CI 時間餘裕時丟錯:${error instanceof Error ? error.message : error}` }
  }
}

/** CI 時間餘裕印給人看的幾行(純函式)。 */
export function formatCiTimeoutHeadroomLines(readout) {
  const percent = ratio => `${Math.round(ratio * 100)}%`
  const threshold = readout?.threshold ?? CI_TIMEOUT_HEADROOM_THRESHOLD
  const head = `   CI 時間餘裕(列出的 job 要有未結待辦的 evidence 寫一條整條等於 defense-health/ci-headroom 的鍵(不帶 job 數,BL-348),否則 release:auto 合併前停,見下方防線健康;protected main 最新一輪跑完的 CI,每個 job 含 matrix 每格,用到 timeout-minutes 的 ${percent(threshold)} 以上就列)`
  if (!readout?.ok) {
    return [head, `   ⚠️ 讀不到:${readout?.reason || '沒有讀回'} —— 讀不到不代表沒有 job 逼近上限`]
  }
  const run = readout.run?.headSha ? `run ${readout.run.id}(${String(readout.run.headSha).slice(0, 8)})` : `run ${readout.run?.id}`
  const lines = [head]
  if (!readout.near.length && !(readout.measured > 0)) {
    // 2026-12-03(BL-035 舊編號 R105 ①,M37 第八種形狀):一個 job 都沒量到(全部 skipped / 沒有起訖時間)≠ 沒有 job 逼近上限
    lines.push(`   ⚠️ ${run}:量了 0 個 job(全部略過或沒有起訖時間)—— 沒量到不代表沒有 job 逼近上限`)
  } else if (!readout.near.length) {
    lines.push(`   ⓘ ${run}:量了 ${readout.measured} 個 job,沒有一個用到上限的 ${percent(threshold)} 以上`)
  } else {
    lines.push(`   ⚠️ ${run}:${readout.near.length} 個 job 逼近上限 —— 處理:${CI_HEADROOM_REMEDY}`)
    for (const item of readout.near) {
      lines.push(`      ${item.name}:${item.minutes.toFixed(1)} 分 / 上限 ${item.limit} 分(${percent(item.ratio)})`)
    }
  }
  for (const item of readout.unmatched || []) {
    lines.push(`   ⚠️ ${item.name}:${item.minutes.toFixed(1)} 分,對不到 ci.yml 的 timeout-minutes(上限讀不到)`)
  }
  if ((readout.unmeasured || []).length) {
    lines.push(`   ⚠️ ${readout.unmeasured.length} 個 job 讀不到開始 / 結束時間:${readout.unmeasured.slice(0, 5).join('、')}`)
  }
  const trend = readout.trend
  if (!trend || !(trend.measuredRuns >= 2)) {
    lines.push(`   ⚠️ 多輪耗時趨勢量不到:main 最近 ${trend?.requestedRuns ?? '?'} 輪跑完的 CI 只讀得到 ${trend?.measuredRuns ?? 0} 輪完整的 job 清單(一輪看不出趨勢)`)
  } else if (!trend.flagged.length) {
    lines.push(`   ⓘ 多輪耗時趨勢(main 最近 ${trend.measuredRuns} 輪,以目前 ci.yml 上限算):${trend.jobsTracked} 個 job 沒有一輪 ≥ ${percent(threshold)},也沒有照斜率會在 ${trend.window} 輪內碰到上限的`)
  } else {
    lines.push(`   ⚠️ 多輪耗時趨勢(main 最近 ${trend.measuredRuns} 輪,以目前 ci.yml 上限算):${trend.flagged.length} 個 job 曾 ≥ ${percent(threshold)} 或照斜率會在 ${trend.window} 輪內碰到上限 —— 處理同上`)
    for (const item of trend.flagged.slice(0, 8)) {
      const projection = item.projectedRuns === null ? '' : `;照斜率約再 ${Math.max(0, Math.ceil(item.projectedRuns))} 輪碰到上限`
      lines.push(`      ${item.name}:${item.ratios.map(percent).join(' → ')}(${item.crossed} 輪 ≥ ${percent(threshold)}${projection})`)
    }
    if (trend.flagged.length > 8) lines.push(`      …另 ${trend.flagged.length - 8} 個`)
  }
  if (readout.run?.url) lines.push(`      ${readout.run.url}`)
  return lines
}

/** canonical 宣告的目標 repo;讀不到就回 null,呼叫端一律 fail closed。 */
function releaseRepository() {
  try { return loadReleaseWorkflow().automation.repository } catch { return null }
}

/**
 * 某個 commit 上**實際**的發布版號(向 GitHub 讀那個 commit 的 manifest,不看本地工作區)。
 *
 * 本地的 package.json 是「我想發哪一版」;這支讀的是「那個 commit 裡寫的是哪一版」。
 * 兩者在「bump 還沒併進 main」時分開,而那正是 2026-09-21 建出錯 tag 的直接原因。
 * 三個包必須一致,不然 readback 的 exact version 語意本身就不成立。
 */
function packageVersionAtCommit(repository, sha) {
  const versions = []
  for (const path of Object.values(PACKAGE_PATHS)) {
    const response = curlGitHub('GET', `repos/${repository}/contents/${path}?ref=${sha}`)
    if (!response.ok) return null
    try {
      const payload = JSON.parse(response.text)
      if (payload.encoding !== 'base64' || typeof payload.content !== 'string') return null
      versions.push(JSON.parse(Buffer.from(payload.content, 'base64').toString('utf8')).version)
    } catch { return null }
  }
  if (!versions.length || versions.some(version => version !== versions[0])) return null
  return typeof versions[0] === 'string' ? versions[0] : null
}

/**
 * 這一列算不算「紅」。**判定與報告必須用同一個述詞**:2026-09-21 實測,報告端自己寫了一份
 * 較窄的條件(只看 bucket==='fail' 與 state 是 error/failure),於是 main 上那個 `cancelled`
 * 的 job 讓 rollup 判 failed、報告端卻一個都篩不出來,印成「紅的項目:(讀不出名稱)」——
 * 兩份平行實作必然漂移,而漂移的那一次就是最需要線索的那一次。
 */
export function rollupRowIsRed(item = {}) {
  const bucket = `${item.bucket || ''}`.toLowerCase()
  const state = `${item.state || ''}`.toLowerCase()
  const conclusion = `${item.conclusion || ''}`.toLowerCase()
  return bucket === 'fail' || bucket === 'cancel'
    || ['error', 'failure'].includes(state)
    || ['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure'].includes(conclusion)
}

/**
 * 發布後讀回 main 那一輪是紅的、而且不重跑也不等(planProtectedMainCiRerun 兩者皆否)時怎麼辦(純函式;BL-578 規格核對必修 3)。
 * rows = protectedMainCiRows 的結果(null = 讀不到)。分法與發布前那一段相同(rollupRowIsRed / rollupRowIsAborted):
 *   讀不到 → unreadable(停,沒有通過的證據不等於通過);紅的每一列都是被取消 / 逾時 → no-verdict(那一輪沒有裁決,main 沒有壞,
 *   不開 incident:印原因、重讀 —— ci.yml 的 cancel-in-progress 讓 main 前進一個 commit 就會取消發布那一輪);
 *   其餘(有任何一列真的失敗)→ incident(發布前沒等它,紅在這裡代表兩邊的結果不一致)。
 */
export function releaseMainCiRedVerdict(rows, { tag = '(版號)', sha = '' } = {}) {
  const at = `已發布的 ${tag}(${String(sha).slice(0, 12)})`
  if (!Array.isArray(rows)) return { kind: 'unreadable', message: `讀不到${at}在 protected main 那一輪 CI 的 job 清單 —— 沒有通過的證據不等於通過;GitHub API 恢復後重跑 release:auto` }
  const red = rows.filter(rollupRowIsRed)
  const names = red.map(row => row.name).filter(Boolean).join(' / ') || '(讀不出名稱)'
  if (red.length > 0 && red.every(rollupRowIsAborted)) {
    return { kind: 'no-verdict', message: `${at}在 protected main 那一輪 CI **沒有裁決**(被取消或逾時,不是失敗):${names}。不是 incident —— 要的是讓它重新取得裁決(重跑那一輪,需要 actions:write);重讀中` }
  }
  return { kind: 'incident', message: `${at}在 protected main 那一輪 CI 是紅的(${names})—— 發布前沒等它,因為同一棵樹已在 PR head 驗過;` +
    `紅在這裡代表兩邊的結果不一致,照 incident 處理:先查清紅的原因(儀器 / 環境 / 真的壞),真的壞就修好發下一版(帶 incident 證據,GOVERNANCE_RELEASE_INCIDENT)` }
}

/** 這一列是「被取消 / 逾時」而不是「真的失敗」—— 前者代表**沒有裁決**,不是被測物壞了。 */
export function rollupRowIsAborted(item = {}) {
  const bucket = `${item.bucket || ''}`.toLowerCase()
  const conclusion = `${item.conclusion || ''}`.toLowerCase()
  return bucket === 'cancel' || ['cancelled', 'timed_out'].includes(conclusion)
}

function checkRollupStatus(rollup = []) {
  if (rollup.length === 0) return 'pending'
  if (rollup.some(rollupRowIsRed)) return 'failed'
  if (rollup.some(item => {
    const bucket = `${item.bucket || ''}`.toLowerCase()
    const state = `${item.state || ''}`.toLowerCase()
    return bucket === 'pending' || ['expected', 'pending'].includes(state)
      || PENDING_STATUSES.has(`${item.status || ''}`.toLowerCase())
  })) return 'pending'
  return rollup.every(item => {
    const bucket = `${item.bucket || ''}`.toLowerCase()
    const state = `${item.state || ''}`.toLowerCase()
    return bucket === 'pass' || bucket === 'skipping' || state === 'success'
      || SUCCESS_CONCLUSIONS.has(`${item.conclusion || ''}`.toLowerCase())
  }) ? 'complete' : 'pending'
}

export function selectPublishRun(rows, protectedMainSha) {
  return Array.isArray(rows)
    ? rows.find(row => row.event === 'repository_dispatch' && row.headSha === protectedMainSha) || null
    : null
}

// ── 發布後的全新專案檢查(BL-220,2026-12-04 user:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」)──
// readback 的完成條件 npm-exact-version-fresh-consumer:npm 上這一版在空資料夾 init → npm 安裝 → setup:all → build 通過。
// 執行面 = release-workflow.json automation.publishedConsumerWorkflow(.github/workflows/verify-published-consumer.yml 的 verify job:
// 先 scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --published 等傳播,再 scripts/lib/registry-install-runner.mjs
// --published 建全新專案;0.1.0-beta.167 起只建這一支,BL-559);這裡只派工與讀回結論(整個 run 的結論),不在本機重做。

const PUBLISHED_CONSUMER_EVENTS = Object.freeze(['repository_dispatch', 'workflow_dispatch'])
export const PUBLISHED_CONSUMER_DISPATCH_EVENT = 'verify-published-consumer'

/**
 * 哪一次 run 算「這一版的」檢查:run-name 恰為「<runNamePrefix><版號>」、由派工觸發(排程那種對的是「最新發布版」,不綁版號)、
 * 跑的是 protected main 上的 workflow 檔。取最新一次 —— 傳播沒到而紅的那次,重派之後由新的一次取代。
 */
export function selectPublishedConsumerRun(rows, { version, runNamePrefix, defaultBranch }) {
  if (!Array.isArray(rows)) return null
  const title = `${runNamePrefix}${version}`
  return rows
    .filter(row => row?.displayTitle === title && PUBLISHED_CONSUMER_EVENTS.includes(row.event) && row.headBranch === defaultBranch)
    .sort((left, right) => Number(right.databaseId) - Number(left.databaseId))[0] ?? null
}

/** 那一次 run 的結論:missing(還沒派)/ pending(在跑)/ passed / failed。只有 completed + success 才算過。 */
export function publishedConsumerVerdict(run) {
  if (!run) return 'missing'
  if (`${run.status}`.toLowerCase() !== 'completed') return 'pending'
  return `${run.conclusion}`.toLowerCase() === 'success' ? 'passed' : 'failed'
}

export function buildPublishedConsumerDispatch(workflow, version) {
  invariant(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(`${version}`), `published-consumer dispatch needs an exact version: ${version}`)
  return {
    args: ['api', '--method', 'POST', `repos/${workflow.automation.repository}/dispatches`, '--input', '-'],
    input: `${JSON.stringify({ event_type: PUBLISHED_CONSUMER_DISPATCH_EVENT, client_payload: { version } })}\n`,
  }
}

export function publishedConsumerFailureMessage(workflow, observation) {
  const run = observation.publishedConsumer
  const file = workflow.automation.publishedConsumerWorkflow.file
  return `readback 未完成:npm 上的 ${observation.version} 從空資料夾建全新專案沒過(${run?.url || file})。` +
    `run 摘要會寫是哪一種:not-propagated = npm 在等待期限內一直讀不到這一版(不是壞掉,重派即可);` +
    `broken = 讀得到、裝了但 setup:all / build 失敗或對照組沒紅 —— 下游照 README 建專案會停在同一步,修好後走 incident 版;` +
    `instrument = 檢查本身沒跑完。重派:gh workflow run ${file} --repo ${observation.repository} --ref ${workflow.automation.defaultBranch} -f version=${observation.version},` +
    `跑完再 npm run release:auto(讀最新一次)。`
}

/**
 * 某個 commit 上指定名字的 check run(GitHub Checks API,只取最新一次)。release-self-audit.mjs 的 fresh-consumer 項目讀它;
 * 讀不到回 null(呼叫端判未解,不當成沒問題)。
 */
export function readCommitCheckRuns({ repository, headSha, name }) {
  invariant(/^[0-9a-f]{40,64}$/.test(`${headSha}`), `check-run readback needs a full commit sha: ${headSha}`)
  const body = ghJson(['api', `repos/${repository}/commits/${headSha}/check-runs?check_name=${encodeURIComponent(name)}&filter=latest&per_page=100`], { allowFailure: true })
  if (!body || !Array.isArray(body.check_runs)) return null
  return body.check_runs.map(run => ({
    id: run.id ?? null, name: run.name ?? null, headSha: run.head_sha ?? null, status: run.status ?? null,
    conclusion: run.conclusion ?? null, url: run.html_url ?? null,
  }))
}

// ── 讀回分三態:讀到 / 確定沒有 / 讀不到(BL-281,2026-12-06,M37 第八形「沒觀察到 ≠ 沒發生」)──
// `ghJson(…, { allowFailure: true })` 把「查詢失敗」與「查到沒有」都回成 null;下游再把 null 當成「沒有」去做寫入動作。
// 0.1.0-beta.160 實例:#187 已合併後,某一圈讀 PR 的兩個查詢都失敗 → 當成「這條分支沒有 PR」→ 重推分支、`pr create --fill`
// 開出 #188(tree = main,被 ruleset 擋,rc=1)。凡是「讀不到就會去推、開 PR、派工、建 tag」的讀回,一律走下面這幾支:
// 讀不到 → 有限次重試 → 仍讀不到就 fail closed(不做那個寫入)。只讀不寫的讀回(檢查監看、consumer 出處)照舊回 null = 未解。
export const GH_READ_ATTEMPTS = 3
export const GH_READ_WAIT_MS = 5000

function parseGhJson(result) {
  try { return JSON.parse(result.stdout) } catch { return undefined }
}
const ghFailureDetail = (what, result) => `${what}:${`${result?.stderr || ''}`.trim() || (result?.ok ? '回的不是預期的 JSON' : '失敗(沒有訊息)')}`.slice(0, 240)

/** 有限次重試:`attempt()` 回 `{ state, … }`;state 不是 'unreadable' 就回;試滿仍讀不到就回最後一次。回傳多一欄 attempts。 */
export function retryUnreadable(attempt, { attempts = GH_READ_ATTEMPTS, waitMs = GH_READ_WAIT_MS, wait = sleep } = {}) {
  for (let index = 1; ; index += 1) {
    const result = attempt(index)
    if (result.state !== 'unreadable' || index >= attempts) return { ...result, attempts: index }
    wait(waitMs)
  }
}

/** `gh run list --json …` 的回傳 → `{ state: 'read', rows }`(空陣列 = 讀到了、確定沒有 run)或 `{ state: 'unreadable', detail }`。 */
export function classifyRunListRead(result) {
  if (!result?.ok) return { state: 'unreadable', detail: ghFailureDetail('run list', result) }
  const rows = parseGhJson(result)
  return Array.isArray(rows) ? { state: 'read', rows } : { state: 'unreadable', detail: ghFailureDetail('run list', { ok: true }) }
}

/** `gh release view <tag> --json …` → found / none(只有 404 才是確定沒有)/ unreadable。 */
export function classifyReleaseViewRead(result) {
  if (result?.ok) {
    const release = parseGhJson(result)
    return release && typeof release === 'object' && !Array.isArray(release) && typeof release.tagName === 'string'
      ? { state: 'found', release }
      : { state: 'unreadable', detail: ghFailureDetail('release view', { ok: true }) }
  }
  // shim 回「HTTP 404」;真 gh 回「release not found」
  if (/\bHTTP 404\b|release not found/i.test(`${result?.stderr || ''}`)) return { state: 'none' }
  return { state: 'unreadable', detail: ghFailureDetail('release view', result) }
}

/** `gh api repos/<r>/git/ref/tags/<tag>` → found(帶 object.sha)/ none(404)/ unreadable。 */
export function classifyTagRefRead(result) {
  if (result?.ok) {
    const sha = parseGhJson(result)?.object?.sha
    return typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha)
      ? { state: 'found', sha }
      : { state: 'unreadable', detail: ghFailureDetail('tag ref', { ok: true }) }
  }
  if (/\bHTTP 404\b|Not Found/i.test(`${result?.stderr || ''}`)) return { state: 'none' }
  return { state: 'unreadable', detail: ghFailureDetail('tag ref', result) }
}

function readPublishedConsumerRun(workflow, version, { read = gh, ...retry } = {}) {
  const { repository, defaultBranch, publishedConsumerWorkflow } = workflow.automation
  const args = [
    'run', 'list', '--repo', repository, '--workflow', publishedConsumerWorkflow.file, '--limit', '30',
    '--json', 'databaseId,status,conclusion,headSha,headBranch,event,displayTitle,createdAt,url',
  ]
  const result = retryUnreadable(() => classifyRunListRead(read(args, { allowFailure: true })), retry)
  return result.state === 'read'
    ? { state: 'read', run: selectPublishedConsumerRun(result.rows, { version, runNamePrefix: publishedConsumerWorkflow.runNamePrefix, defaultBranch }), attempts: result.attempts }
    : result
}

export function readLatestRun(repository, workflowFile, protectedMainSha, { read = gh, ...retry } = {}) {
  const args = [
    'run', 'list', '--repo', repository, '--workflow', workflowFile, '--limit', '20',
    '--json', 'databaseId,status,conclusion,headSha,event,createdAt,url',
  ]
  const result = retryUnreadable(() => classifyRunListRead(read(args, { allowFailure: true })), retry)
  return result.state === 'read' ? { state: 'read', run: selectPublishRun(result.rows, protectedMainSha), attempts: result.attempts } : result
}

export function buildPullRequestLookupArgs(repository, branch) {
  // isDraft(BL-340):合併前 exact head 沒有全套綠(或等價證據)時,草稿直接轉正式、正式的先轉回草稿再轉正式(都觸發 ready_for_review 的合併前那一輪)
  const fields = 'number,state,mergeStateStatus,mergeable,headRefOid,baseRefOid,url,isDraft'
  return {
    view: ['pr', 'view', '--repo', repository, branch, '--json', fields],
    // BL-288(0.1.0-beta.161 rel 規格核對 N2):以前 --limit 1 只取最新一筆 —— 同 head 的已關閉重複 PR(160 的 #188)會蓋住已合併那筆(#187)。
    // 全取,由 pickBranchPullRequest 挑。
    allStates: ['pr', 'list', '--repo', repository, '--state', 'all', '--head', branch, '--limit', '100', '--json', fields],
  }
}

/**
 * 同一條分支有好幾個 PR 時挑哪一個(純函式;rows = GitHub 的順序,新的在前):開著的 > 已合併的 > 其餘(都取最新)。
 * 沒合併就關掉的 PR 不帶任何內容進 main,不得蓋住同分支已合併的那一筆(160:[#188 關閉未合併, #187 已合併])。
 */
export function pickBranchPullRequest(rows) {
  if (!Array.isArray(rows) || !rows.length) return null
  return rows.find(row => row?.state === 'OPEN') || rows.find(row => row?.state === 'MERGED') || rows[0]
}

/**
 * 這條分支的 PR 讀回是哪一種(純函式;view / list = gh(…, { allowFailure: true }) 的回傳,list 可省略 = 沒查)。
 *   found      —— view 或 list 讀到一個 PR
 *   none       —— **兩邊都明確說沒有**:view 回「no pull requests found」(真 gh 與 shim 同一句),list 回空陣列
 *   unreadable —— 其餘:HTTP 失敗、回的不是 JSON、只有一邊說沒有
 * 只有 none 會讓 runner 推分支、開 PR(releasePullRequestAction)。
 */
export function classifyPullRequestLookup({ view, list = null }) {
  const isPullRequest = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Number.isInteger(value.number)
  if (view?.ok) {
    const pullRequest = parseGhJson(view)
    return isPullRequest(pullRequest) ? { state: 'found', pullRequest } : { state: 'unreadable', detail: ghFailureDetail('pr view', { ok: true }) }
  }
  const viewSaysNone = Boolean(view) && /no pull requests found/i.test(`${view.stderr || ''}`)
  if (!list) return { state: 'unreadable', detail: viewSaysNone ? 'pr view 說沒有 open PR,但沒有查 pr list --state all' : ghFailureDetail('pr view', view) }
  if (!list.ok) return { state: 'unreadable', detail: ghFailureDetail('pr list --state all', list) }
  const rows = parseGhJson(list)
  if (!Array.isArray(rows)) return { state: 'unreadable', detail: ghFailureDetail('pr list --state all', { ok: true }) }
  if (rows.length) {
    const picked = pickBranchPullRequest(rows)
    return isPullRequest(picked) ? { state: 'found', pullRequest: picked } : { state: 'unreadable', detail: 'pr list --state all 挑出的那一列不是一個 PR' }
  }
  return viewSaysNone ? { state: 'none' } : { state: 'unreadable', detail: `pr list --state all 是空的,但 ${ghFailureDetail('pr view', view)}` }
}

/** 讀這條分支的 PR:分類見 classifyPullRequestLookup;讀不到就重試(retryUnreadable),試滿仍讀不到回 unreadable。`read` 只給測試注入。 */
export function lookupBranchPullRequest(repository, branch, { read = gh, ...retry } = {}) {
  const lookup = buildPullRequestLookupArgs(repository, branch)
  return retryUnreadable(() => {
    const view = read(lookup.view, { allowFailure: true })
    return view.ok ? classifyPullRequestLookup({ view }) : classifyPullRequestLookup({ view, list: read(lookup.allStates, { allowFailure: true }) })
  }, retry)
}

/**
 * pr-checks 這一步、手上沒有 PR 時 runner 該做什麼(純函式;判定表在 release-workflow.test.mjs)。
 *   existing    —— 有 PR:走既有的 stale-head / 等 CI 路徑
 *   open        —— 確定沒有 PR(pullRequestLookup === 'none'):推分支、開 PR
 *   fail-closed —— 讀不到,或觀察裡根本沒有這項讀回:不推、不開,丟錯
 */
export function releasePullRequestAction(observation) {
  if (observation?.pullRequest) return 'existing'
  return observation?.pullRequestLookup === 'none' ? 'open' : 'fail-closed'
}

export function pullRequestUnreadableMessage(observation) {
  return `讀不到 ${observation.branch} 的 PR(試了 ${observation.pullRequestLookupAttempts ?? '?'} 次;${observation.pullRequestLookupDetail || '觀察裡沒有 PR 讀回'})—— ` +
    '讀不到 ≠ 沒有:不推分支、不開 PR(BL-281;0.1.0-beta.160 的 #188 就是把讀不到當成沒有而重開的)。' +
    '這個 head 的內容也不在 protected main 上(tree 與 main 不同),不能以 main 讀回判完成。GitHub API 恢復後重跑 npm run release:auto(安全,live state 保留)。'
}

export function publishInputsUnreadableMessage(observation) {
  const parts = [
    observation.releaseReadState === 'unreadable' ? `GitHub Release ${observation.tag}` : null,
    observation.tagReadState === 'unreadable' ? `tag ${observation.tag}` : null,
    observation.publishRunReadState === 'unreadable' ? '發布 workflow 的 run' : null,
  ].filter(Boolean)
  return `讀不到 ${parts.join('、') || '發布狀態'}(${observation.publishReadDetail || '沒有細節'})—— 讀不到 ≠ 還沒發:不建 tag、不派發布(BL-281 同族)。` +
    'GitHub API 恢復後重跑 npm run release:auto(安全,live state 保留)。'
}

export function publishedConsumerUnreadableMessage(workflow, observation) {
  return `讀不到 ${workflow.automation.publishedConsumerWorkflow.file} 的 run 清單(${observation.publishedConsumerReadDetail || '沒有細節'})—— ` +
    `讀不到 ≠ 還沒派:不重派發布後的全新專案檢查(BL-281 同族;0.1.0-beta.160 是另一種讀錯 —— 欄位缺,readback 空等 45 分)。` +
    'GitHub API 恢復後重跑 npm run release:auto(安全,讀最新一次)。'
}

function requiredPullRequestChecks(repository, number) {
  const result = gh([
    'pr', 'checks', `${number}`, '--repo', repository, '--required',
    '--json', 'bucket,name,state,workflow',
  ], { allowFailure: true })
  if (result.stdout === '') {
    if (!result.ok && !/no (?:required )?checks reported/i.test(result.stderr)) {
      throw new Error(`cannot read required checks for ${repository}#${number}: ${result.stderr}`)
    }
    return []
  }
  try {
    const rows = JSON.parse(result.stdout)
    return Array.isArray(rows) ? rows : []
  } catch {
    throw new Error(`required check readback for ${repository}#${number} was not JSON`)
  }
}

function withRequiredChecks(repository, pullRequest) {
  return { ...pullRequest, requiredChecks: requiredPullRequestChecks(repository, pullRequest.number) }
}

/**
 * 沒有 PR 的 consumer,這一圈該做什麼。抽成純函式,讓「已派工 / 已開 PR」這組狀態機可以用判定表驗。
 *
 * **為什麼抽出來**(2026-09-20,beta.139 實測):原本只有一個 `dispatchedConsumers` 集合,
 * 而 WM 那一支在**派工之後也把自己加進去**。於是:
 *   第 1 圈 分支還沒被 sync workflow 推上來 → 派工 → 標記「已處理」
 *   第 2 圈起 `!dispatchedConsumers.has(...)` = false → 整段跳過
 *   → 分支後來出現了也**永遠不會開 PR**,空轉到 45 分鐘逾時,WM 停在前一版
 * 根因是**一個旗標同時代表兩件事**:「已派工」被當成「已處理完」。但派工的目的正是讓分支
 * 稍後出現,所以「該開 PR」必然發生在「已派工」之後 —— 用同一個旗標擋,等於把正確路徑鎖死。
 *
 * 兩件事各自一個旗標:`dispatched` 只擋重複派工(重派會重跑 sync workflow),
 * `pullRequestOpened` 只擋重複開 PR。
 */
/**
 * consumer 手上那一版之後、鏈上的**下一版**:第五步該派給它的版本。
 *
 * 2026-09-30 事故:beta.146 的 WM 同步失敗(新增檔案),WM 停在 145;beta.147 發布後第五步照舊派 147,
 * WM 的升級交易比對 `incoming.immutableHeadSnapshot`(147 宣告的前一版 = 146)與它手上的 currentSnapshot(145)
 * → GOV-UPGRADE-007,而且**每次重派都一樣**。原本這一步只認「目前這一版」,consumer 少跳一版就永遠接不上,
 * 只能靠人手動派中間那一版 —— 自家工具的缺陷丟回 user(M36(b)),當晚 user 兩次反問「作繭自縛?」。
 * 現在直接量要保證的性質(M37):要派的是「installed 在 tag 順序上的下一個」,不是「線上最新」。
 * installed 讀不到、不在鏈上、或已是清單最後一個 → 退回目前這一版(維持舊行為,不多做假設)。
 * 純函式,判定表在 infra/governance/test/release-workflow.test.mjs。
 * 2026-12-03(BL-209):本體搬到隨套件出貨的 scripts/lib/consumer-control-plane-policy.mjs,consumer 的 sync-all 跳版時
 * 用同一支指名下一版;這裡只轉出口,呼叫端與判定表不變。
 */
export { nextConsumerVersion }

export function consumerStepAction({ delivery, branchExists, branchUnreadable = false, dispatched = false, pullRequestOpened = false } = {}) {
  // BL-288:讀不到分支 ≠ 分支還沒上來 —— 不開 PR、不派工
  if (branchUnreadable) return 'fail-closed'
  if (branchExists) return pullRequestOpened ? 'wait' : 'create-pr'
  if (delivery === 'repository-dispatch-pr') return dispatched ? 'wait' : 'dispatch'
  return 'wait' // release-published-pr:分支由上游 release 事件推上來,這裡只能等
}

// ── `merge: consumer-owned` 的 consumer(產品 canary)────────────────────────────────────────
//
// 2026-11-25:產品 canary 從 work-management 換成 ajenchen/workspace,而且要「發版時自動收到升級 PR」。
// 原本的模型只有一種完成條件:orchestrator 把升級 PR 合併、讀回 protected main —— 套在 canary 上就等於
// 設計系統的發版要等別的產品把 PR 合掉,它的檢查紅了發版也跟著紅。canonical 明文不准(AGENTS.md
// 「Decision／Engineering Authority」:preview-canary 是附加 assurance,不得進入標準五步的 blocking graph)。
// 所以多一個區分(設定欄位 `merge`,判定在 scripts/lib/release-consumer-selection.mjs):這類 consumer
// **只開 PR、讀回連結與檢查狀態,到此為止**。下面幾支純函式是它的判定表,呼叫端在 executeAutomaticRelease。
// 這個區分是 AI 的工程判斷,不是 user 逐字指定的。

/**
 * `merge: consumer-owned` 的 consumer 這一圈該做什麼。跟 consumerStepAction 同一張表,只多一格:
 * 它的 main 已經是這一版、或升級 PR 已經存在(開著、已被它自己合併、檢查紅或綠都一樣)→ 'settled'。
 * **這張表沒有「合併」這個輸出** —— 合不合由 consumer 自己決定。
 */
export function consumerOwnedStepAction({ exactVersion = false, hasPullRequest = false, pullRequestUnreadable = false, ...rest } = {}) {
  if (exactVersion || hasPullRequest) return 'settled'
  // BL-288:升級 PR 讀不到 ≠ 沒有 PR —— 不開、不派
  if (pullRequestUnreadable) return 'fail-closed'
  return consumerStepAction(rest)
}

/** `merge: consumer-owned` 的 consumer 這一版升級的現況(給回報用,只講不擋)。 */
export function consumerOwnedUpgradeState(item = {}) {
  if (item.readError || item.pullRequestReadState === 'unreadable') return 'unreadable'
  if (item.exactVersion) return 'up-to-date'
  // BL-533 C S5:手上是退出升級鏈的版本 → 不派工、不開 PR(advanceConsumerOwnedUpgrades),release:status 要講出來
  if (item.upgradeBlocked) return 'blocked'
  if (item.pullRequest?.state === 'MERGED') return 'merged'
  if (item.pullRequest) return 'pull-request-open'
  return 'awaiting-pull-request'
}

/** 五步都完成之後,為 `merge: consumer-owned` 的 consumer 最多再看多久(分支要等它自己的接收 workflow 推上來)。 */
export const CONSUMER_OWNED_FOLLOW_UP_MS = 5 * 60 * 1000

/**
 * 五步都完成之後,還要不要為這類 consumer 多看一圈。
 * outcomes = 這一圈每個這類 consumer 的結果:'settled' 沒事了 / 'acted' 剛派工或剛開 PR /
 * 'waiting' 已派工、分支還沒上來 / 'failed' 這一圈讀不到或動作失敗。
 * 回傳 'return'(收工、照實回報)/ 'observe'(馬上再讀一次,讓回報帶到剛開出的 PR)/ 'wait'(期限內,等一下再看)。
 * 期限到、`--no-wait`、或只剩失敗(同一個失敗重試沒有意義)→ 一律 'return':設計系統的發版已經完成,
 * 不為它空轉到逾時,更不為它丟錯。
 */
export function consumerOwnedFollowUp({ outcomes = [], noWait = false, now, deadline } = {}) {
  if (noWait || !(now < deadline)) return 'return'
  if (outcomes.includes('acted')) return 'observe'
  if (outcomes.includes('waiting')) return 'wait'
  return 'return'
}

/** 回報用:這類 consumer 的升級 PR 現況(版本、連結、必過檢查)。只講不擋。 */
export function summarizeConsumerOwnedUpgrades(observation = {}) {
  return (observation.consumers ?? []).filter(target => !consumerBlocksRelease(target)).map(target => ({
    repository: target.repository,
    version: target.upgradeVersion ?? observation.version ?? null,
    state: consumerOwnedUpgradeState(target),
    pullRequest: target.pullRequest?.url ?? null,
    checks: target.pullRequest ? checkRollupStatus(target.pullRequest.requiredChecks ?? []) : null,
    ...(target.readError ? { readError: target.readError } : {}),
    ...(target.upgradeBlocked ? { blocked: target.upgradeBlocked } : {}),
  }))
}

const CONSUMER_OWNED_STATE_TEXT = Object.freeze({
  'up-to-date': '它的 main 已經是這一版',
  merged: '升級 PR 已由它自己合併',
  'pull-request-open': '升級 PR 已開出,合不合由它決定',
  'awaiting-pull-request': '升級 PR 還沒開出(它的接收 workflow 還沒把分支推上來;重跑 npm run release:auto 會接著開)',
  unreadable: '讀不到它的狀態',
  blocked: '手上是退出升級鏈的版本,接不上下一版 —— 不派工、不開 PR、不擋發版',
})

export function formatConsumerOwnedUpgradeLines(upgrades = []) {
  return upgrades.map(item => {
    const version = item.version ? ` ${item.version}` : ''
    const link = item.pullRequest ? ` ${item.pullRequest}` : ''
    const checks = item.checks ? `;必過檢查 ${item.checks}` : ''
    const error = item.readError ? `(${item.readError})` : ''
    // BL-533 C S5:接不上(手上是退出版本)用 ⚠️ 標成要處理的,不跟其他只是告知的 ⓘ 行同一個記號
    if (item.state === 'blocked' && item.blocked) return `   ⚠️ ${item.repository}(合併由它自己決定,不算發版完成條件)${version}:${CONSUMER_OWNED_STATE_TEXT.blocked}。${withdrawnReleaseMessage(item.blocked, item.version)}`
    return `   ⓘ ${item.repository}(合併由它自己決定,不算發版完成條件)${version}:${CONSUMER_OWNED_STATE_TEXT[item.state] ?? item.state}${link}${checks}${error}`
  })
}

/**
 * npm 的 beta 標籤有沒有跟上這一版(0.1.0-beta.167 起試用版用 latest 發布,發布器另把 beta 移過來;
 * scripts/tools/release-npm-lib.mjs「通道標籤跟上」)。
 * 只講不擋(與 consumer-owned 升級、排程監看、CI 時間餘裕同一種):release-workflow.json 的 readback 完成條件
 * npm-exact-version-readback 只認 exact 版號、consumer 一律釘 exact 版號(CONTRIBUTING.md「受治理 consumer」),
 * beta 沒跟上不影響任何一步 —— 但版號已發布、只有標籤沒跟上這件事要在 readback 這裡指名,附恢復方法。
 * 判定與說明只住 release-npm-lib.mjs(readReleaseChannelLag / describeReleaseChannelLag);這裡只把 registry 讀回的 dist-tags 交給它。
 * distTags = { [套件]: { latest, beta, … } };讀不到的套件 = { error: '<原因>' }(讀不到 ≠ 沒跟上,照樣講)。
 */
export function npmChannelLagLines({ version, packages, distTags }) {
  const targetTag = releaseNpmDistTag(version)
  const followTags = releaseFollowTags(version, targetTag).filter(tag => tag !== targetTag)
  if (!followTags.length) return []
  const unreadable = packages.filter(name => !distTags?.[name] || typeof distTags[name] !== 'object' || distTags[name].error)
  const messages = unreadable.length
    ? followTags.map(tag => describeReleaseChannelLag({
      targetVersion: version,
      targetTag,
      tag,
      unreadable: unreadable.map(name => `${name}:${distTags?.[name]?.error || '沒有讀回'}`).join(';'),
    }))
    : readReleaseChannelLag({
      npmCli: null,
      ordered: packages.map(name => ({ name })),
      targetVersion: version,
      targetTag,
      readTags: (_cli, items, tag) => Object.fromEntries(items.map(({ name }) => [name, typeof distTags[name][tag] === 'string' ? distTags[name][tag] : null])),
    }).map(({ tag, lagging }) => describeReleaseChannelLag({ targetVersion: version, targetTag, tag, lagging }))
  return messages.flatMap(message => message.split('\n').map((line, index) => (index === 0 ? `   ⚠️ ${line}` : `      ${line}`)))
}

// registry 的 dist-tags 端點(npm CLI 在沙箱連不出去,與 npmPackageReadback 同一條 curl 傳輸)
function npmDistTagsReadback(name) {
  const result = spawnSync('curl', ['-sS', '--max-time', '30', `https://registry.npmjs.org/-/package/${name.replace('/', '%2F')}/dist-tags`],
    { encoding: 'utf8', maxBuffer: 1024 * 1024 })
  if (result.error || result.status !== 0 || !result.stdout) return { error: `curl exit ${result.status ?? result.error?.code ?? 'unknown'}` }
  try {
    const tags = JSON.parse(result.stdout)
    if (!tags || typeof tags !== 'object' || Array.isArray(tags) || 'error' in tags) return { error: `registry 回覆不是 dist-tags:${result.stdout.slice(0, 200)}` }
    return tags
  } catch {
    return { error: 'registry 回覆不是 JSON' }
  }
}

// 報告入口:讀 registry 丟錯也只變成一行量不到,不擋(呼叫端只在這一版已發布時讀)
export function npmChannelLagForReport(version, packages, { read = npmDistTagsReadback } = {}) {
  try {
    return npmChannelLagLines({ version, packages, distTags: Object.fromEntries(packages.map(name => [name, read(name)])) })
  } catch (error) {
    return [`   ⚠️ npm beta 標籤有沒有跟上 ${version}:量不到(${error?.message || error})`]
  }
}

function expectedConsumerBranch(target, version) {
  if (target.delivery === 'release-published-pr') return `automation/release-v${version}`
  if (target.delivery === 'repository-dispatch-pr') return `automation/design-system-${version}`
  throw new Error(`consumer ${target.repository} delivery has no deterministic branch identity`)
}

export function matchesConsumerPullRequest(target, row, version, releaseCommit) {
  if (!row || row.state === 'CLOSED') return false
  const binding = `${row.title}\n${row.body || ''}`
  return row.headRefName === expectedConsumerBranch(target, version)
    && row.baseRefName === target.defaultBranch
    && binding.includes(version)
    && binding.includes(releaseCommit)
}

export function buildConsumerPullRequestListArgs(target, version) {
  // --head:只列升級分支的 PR(以前列整個 repo 最近 100 個,PR 多了相符的那筆會被擠出清單 = 讀成沒有)
  return [
    'pr', 'list', '--repo', target.repository, '--state', 'all', '--head', expectedConsumerBranch(target, version), '--limit', '100',
    '--json', 'number,title,body,state,headRefName,headRefOid,baseRefName,baseRefOid,mergeCommit,url',
  ]
}

/**
 * BL-288:consumer 升級 PR 讀回三態(BL-281 同一套寫法;純函式,`result` = gh(…, { allowFailure: true }) 的回傳)。
 *   found      —— 讀到清單,有一筆相符(matches)
 *   none       —— 讀到清單(陣列),確定沒有相符的
 *   unreadable —— HTTP 失敗、回的不是陣列
 * 以前讀不到回 null = 「沒有」→ runner 開 PR(GitHub 對同一個 head 重開回 422)或重派工。只有 none 准開 / 派。
 */
export function classifyConsumerPullRequestRead(result, matches) {
  if (!result?.ok) return { state: 'unreadable', detail: ghFailureDetail('consumer pr list', result) }
  const rows = parseGhJson(result)
  if (!Array.isArray(rows)) return { state: 'unreadable', detail: ghFailureDetail('consumer pr list', { ok: true }) }
  const found = rows.find(row => matches(row)) || null
  return found ? { state: 'found', pullRequest: found } : { state: 'none' }
}

/** 讀 consumer 的升級 PR:分類見 classifyConsumerPullRequestRead;讀不到有限次重試(retryUnreadable)。`read` 只給測試注入。 */
export function readConsumerPullRequest(target, version, releaseCommit, { read = gh, ...retry } = {}) {
  return retryUnreadable(() => classifyConsumerPullRequestRead(
    read(buildConsumerPullRequestListArgs(target, version), { allowFailure: true }),
    row => matchesConsumerPullRequest(target, row, version, releaseCommit),
  ), retry)
}

function matchingConsumerPullRequest(target, version, releaseCommit) {
  const lookup = readConsumerPullRequest(target, version, releaseCommit)
  return lookup.state === 'found' ? { ...lookup, pullRequest: withRequiredChecks(target.repository, lookup.pullRequest) } : lookup
}

export function consumerReadUnreadableMessage(target, what, lookup) {
  return `讀不到 consumer ${target.repository} 的${what}(試了 ${lookup?.attempts ?? '?'} 次;${lookup?.detail || '沒有說明'})—— ` +
    '讀不到 ≠ 沒有:不開 PR、不派工(BL-288;GitHub 對同一個 head 重開 PR 會回 422,重派會重跑一次接收 workflow)。GitHub API 恢復後重跑 npm run release:auto(安全,live state 保留)。'
}

function normalizeWorkflowPath(path) {
  return `${path || ''}`.replace(/@[^@]+$/, '')
}

export function validateConsumerCheckProvenance(target, pullRequest, checkRun, workflowRun, integration) {
  const expected = target?.requiredCheck
  if (!expected || !pullRequest || !checkRun || !workflowRun || !integration) return false
  const expectedWorkflowHead = expected.producerHead === 'pull-request-base'
    ? pullRequest.baseRefOid
    : pullRequest.headRefOid
  return checkRun.name === expected.context
    && checkRun.head_sha === pullRequest.headRefOid
    && checkRun.app?.id === integration.id
    && checkRun.app?.slug === integration.slug
    && checkRun.status === 'completed'
    && checkRun.conclusion === 'success'
    && normalizeWorkflowPath(workflowRun.path) === expected.producerWorkflow
    && workflowRun.event === expected.producerEvent
    && workflowRun.head_sha === expectedWorkflowHead
    && workflowRun.status === 'completed'
    && workflowRun.conclusion === 'success'
}

function consumerCheckReadback(target, pullRequest, desired) {
  if (!pullRequest) return { trusted: false, reason: 'release-bound consumer PR is unavailable' }
  const expected = target.requiredCheck
  const integration = desired.integrations?.[expected.integration]
  if (!integration) return { trusted: false, reason: `integration ${expected.integration} is unavailable` }
  const response = ghJson([
    'api', `repos/${target.repository}/commits/${pullRequest.headRefOid}/check-runs?per_page=100`,
    '-H', 'Accept: application/vnd.github+json',
  ], { allowFailure: true })
  const candidates = Array.isArray(response?.check_runs)
    ? response.check_runs.filter(run => run.name === expected.context).sort((left, right) => right.id - left.id)
    : []
  for (const checkRun of candidates) {
    const match = `${checkRun.details_url || ''}`.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/runs\/([1-9][0-9]*)(?:\/.*)?$/)
    if (!match) continue
    const workflowRun = ghJson(['api', `repos/${target.repository}/actions/runs/${match[1]}`], { allowFailure: true })
    if (validateConsumerCheckProvenance(target, pullRequest, checkRun, workflowRun, integration)) {
      return { trusted: true, checkRunId: checkRun.id, workflowRunId: workflowRun.id }
    }
  }
  // 2026-08-12 等強度後備:fine-grained token 對部分 repo 無 Checks 讀取權(check-runs 403),
  // 但 Actions 讀取權可用。同一條出處鏈(producerWorkflow 檔案 + producerEvent + exact head
  // + run/job completed success + job 名 = required context)直接由 Actions API 驗證 —— 見證
  // 端點不同,驗的性質相同;Actions run 本身即 github-actions integration 的產物。任一條件
  // 不符仍 fail-closed。
  const actionRuns = ghJson(['api', `repos/${target.repository}/actions/runs?head_sha=${pullRequest.headRefOid}&per_page=20`], { allowFailure: true })
  for (const workflowRun of actionRuns?.workflow_runs || []) {
    if (normalizeWorkflowPath(workflowRun.path) !== expected.producerWorkflow) continue
    if (workflowRun.event !== expected.producerEvent) continue
    if (workflowRun.head_sha !== pullRequest.headRefOid) continue
    if (workflowRun.status !== 'completed' || workflowRun.conclusion !== 'success') continue
    // 2026-09-19:出處以「**哪個 run** 產生了它」為準,不再要求 job 名稱等於 check 名稱。
    //
    // 原本這裡找的是「一個名字剛好等於 required context 的 job」。那是個代理條件,成立只因為
    // consumer 的 audit job 當時直接以必過 check 之名現身 —— 而那正是 WM 那邊的 bug:
    // 同一個名字有兩個生產者(audit job 本體,以及 sync workflow 用 API 補發的同名 check-run),
    // bot 開的 PR 上 audit 被 GitHub 擋住(自家 GITHUB_TOKEN 開的 PR 不給跑 workflow),
    // **卡住的那筆就是必過項本身**。WM 於 #85 把 job 改名為 `Audit`、跑完才補發必過 check,
    // 這裡的 job-name 代理就再也對不上 —— 代理條件斷了,真正的出處鏈其實沒斷。
    //
    // 出處強度不變:workflow 檔路徑、觸發事件、**exact PR head**、run 成功,四條一條沒少,
    // 全部仍 fail-closed。少掉的只有「job 要叫什麼名字」這個與出處無關的巧合。
    // (能讀 check-runs 時仍走上面的主路徑,那裡連 check-run 的 name / app / 結論都驗。)
    const jobs = readRunJobs(path => {
      const body = ghJson(['api', path], { allowFailure: true })
      return { ok: body !== null, text: JSON.stringify(body) }
    }, `repos/${target.repository}/actions/runs/${workflowRun.id}/jobs`)
    const job = (jobs || []).find(item => item.status === 'completed' && item.conclusion === 'success')
    if (job) return { trusted: true, checkRunId: job.id, workflowRunId: workflowRun.id }
  }
  return { trusted: false, reason: `${expected.context} is not bound to ${expected.producerWorkflow} ${expected.producerEvent}` }
}

function ensureImmutableReleases(repository) {
  const endpoint = `repos/${repository}/immutable-releases`
  let state = ghJson(['api', endpoint], { allowFailure: true })
  if (state?.enabled !== true) {
    gh(['api', '--method', 'PUT', endpoint])
    state = ghJson(['api', endpoint])
  }
  invariant(state?.enabled === true, `repository ${repository} immutable releases could not be enabled`)
}

/**
 * 2026-09-20:consumer PR 一律由 orchestrator 用 canonical credential 開,不再由 consumer 的
 * workflow 自己開。
 *
 * 為什麼:GitHub 不讓自家 `GITHUB_TOKEN` 開出來的 PR 觸發 workflow(防遞迴),所以
 * `repository-dispatch-pr` 這條路上,consumer 的 `audit.yml` 永遠停在 `action_required`,
 * 而出處判定要求必過 check 綁在 **PR head** 上產生(`requiredCheck.producerHead`)——
 * 結構上永遠湊不齊,每次發版都要人工把 PR 關掉再開一次才過得去(beta.135/136/137/138 各一次)。
 *
 * 旁邊的 `release-published-pr`(template)三次都沒卡過,差別只有一個:**PR 是 orchestrator
 * 用 canonical token 開的**,所以 author 是真人身分,workflow 正常跑。把 WM 併到同一條路。
 *
 * 冪等:已有相符 PR 就不再開(consumer workflow 若尚未移除自己的開 PR 步驟也不會衝突),
 * 所以兩個 repo 的改動誰先上線都安全。
 */
export function buildConsumerPullRequestCreateArgs(target, { version, commit }) {
  invariant(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version), `invalid consumer sync version: ${version}`)
  invariant(/^[a-f0-9]{40}$/.test(commit), `invalid consumer sync release commit: ${commit}`)
  const tag = `v${version}`
  const branch = expectedConsumerBranch(target, version)
  // title + body 必須同時含 version 與 release commit —— `matchesConsumerPullRequest` 以此綁定身分。
  const [title, body] = target.delivery === 'release-published-pr'
    ? [`chore: mirror design system ${tag}`, `Generated from published design-system release ${tag} at ${commit}.`]
    : [`chore(ds): sync ${tag}`, `Automated exact design-system release sync.\n\n- Version: \`${version}\`\n- Tag: \`${tag}\`\n- Commit: \`${commit}\``]
  return {
    branch,
    args: [
      'pr', 'create', '--repo', target.repository,
      '--head', branch, '--base', target.defaultBranch,
      '--title', title,
      '--body', body,
    ],
  }
}

/** 既有外部契約(測試與 invariant 都引它);語意 = 只給 published-template 這條路的薄包裝。 */
export function buildPublishedTemplatePullRequestCreateArgs(target, options) {
  invariant(target.delivery === 'release-published-pr', `consumer ${target.repository} is not published-template driven`)
  return buildConsumerPullRequestCreateArgs(target, options)
}

/** 鏈上中間版本的 release commit:本地 tag 優先(clone 有 tag),沒有就問 API(annotated tag 要再解一層)。 */
function releaseCommitForTag(repository, tag) {
  const local = run('git', ['rev-parse', '--verify', `${tag}^{commit}`], { allowFailure: true })
  const localSha = local.ok ? String(local.stdout || '').trim() : ''
  if (/^[a-f0-9]{40}$/.test(localSha)) return localSha
  const ref = ghJson(['api', `repos/${repository}/git/ref/tags/${encodeURIComponent(tag)}`], { allowFailure: true })
  let sha = ref?.object?.sha || null
  if (sha && ref?.object?.type === 'tag') {
    const annotated = ghJson(['api', `repos/${repository}/git/tags/${sha}`], { allowFailure: true })
    sha = annotated?.object?.sha || null
  }
  invariant(sha && /^[a-f0-9]{40}$/.test(sha), `找不到 ${tag} 指向的 release commit(本地與 API 都讀不到)—— 中間版本無法派給 consumer`)
  return sha
}

/** BL-288:`gh api repos/<r>/branches/<b>` → found / none(只有 404 才是確定沒有)/ unreadable。以前讀不到 = false = 「分支還沒上來」→ 重派工。 */
export function classifyBranchRead(result) {
  if (result?.ok) {
    const branch = parseGhJson(result)
    return branch && typeof branch === 'object' && typeof branch.name === 'string'
      ? { state: 'found' }
      : { state: 'unreadable', detail: ghFailureDetail('branch', { ok: true }) }
  }
  if (/\bHTTP 404\b|Branch not found|Not Found/i.test(`${result?.stderr || ''}`)) return { state: 'none' }
  return { state: 'unreadable', detail: ghFailureDetail('branch', result) }
}

export function readConsumerAutomationBranch(target, version, { read = gh, ...retry } = {}) {
  const branch = expectedConsumerBranch(target, version)
  return retryUnreadable(() => classifyBranchRead(read(['api', `repos/${target.repository}/branches/${encodeURIComponent(branch)}`], { allowFailure: true })), retry)
}

function readConsumerLock(target) {
  const result = gh([
    'api', `repos/${target.repository}/contents/${target.readbackPath}?ref=${encodeURIComponent(target.defaultBranch)}`,
    '-H', 'Accept: application/vnd.github.raw+json',
  ], { allowFailure: true })
  if (!result.ok || result.stdout === '') return null
  try {
    return JSON.parse(result.stdout)
  } catch {
    return null
  }
}

/** consumer 目前實際安裝的 DS 版本(讀它 main 上的 lock,不是猜、也不是拿線上最新版代替)。 */
function installedConsumerVersion(target) {
  const lock = readConsumerLock(target)
  const entry = lock?.packages?.['node_modules/@qijenchen/design-system']
  return typeof entry?.version === 'string' ? entry.version : null
}

function consumerPackageReadback(target, version) {
  const lock = readConsumerLock(target)
  const packages = lock?.packages
  if (!packages || typeof packages !== 'object') return false
  return target.packages.every(name => packages[`node_modules/${name}`]?.version === version)
}

function npmPackageReadback(name, version) {
  // 2026-08-11 anti-self-lock fix:npm CLI 的網路路徑在 sandbox 內不通,registry 的 HTTPS
  // 由 curl 直讀可通(同 M36(b') 第三問:傳輸不通 → 換已驗證等價傳輸,不是邊界)。
  const encoded = name.replace('/', '%2F')
  const result = spawnSync('curl', ['-sS', `https://registry.npmjs.org/${encoded}/${encodeURIComponent(version)}`],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  if (result.error || result.status !== 0 || !result.stdout) return false
  try {
    return JSON.parse(result.stdout).version === version
  } catch {
    return false
  }
}

/**
 * pr-checks 疊上「exact head 過合併前全套」(BL-340;完成條件 exact-head-full-ci-green;怎樣算過只住 scripts/lib/ci-full-suite.mjs,fullSuite = 它的 classifyFullSuite 讀回)。純函式,判定表在 release-workflow.test.mjs。
 *   rollup 不是 complete / pending(紅、衝突…)→ 照 rollup;fullSuite 缺(舊 fixture)或 not-needed / green → 照 rollup。
 *   missing,或草稿 PR 上的 running(草稿的 run 依改動選,等它沒用)→ full-suite-missing:runner 轉正式觸發全套。
 *   running(正式 PR)→ rollup complete 時 full-suite-running(必過項可能是先前那次依改動的綠,不能拿來合併);pending 照等。
 *   red → full-suite-red;unreadable → full-suite-unreadable(讀不到 ≠ 綠)。
 *   rollup failed + 正式 PR 上 exact head 有一輪在跑 → full-suite-running(觸發全套取消掉的那一輪留下的紅列,見函式內註解)。
 */
export function fullSuiteStepStatus(rollup, fullSuite, { isDraft = false } = {}) {
  const status = fullSuite?.status
  // 觸發全套(草稿 → 正式)時,同一個 head 上還在跑的依改動那一輪被 concurrency 取消,它的 Verify(always())以紅收尾,
  // 在全套那一輪的必過 job 開始之前一直是這個 head 上最新的那一列 → rollup 'failed'。正式 PR 上 exact head 有一輪還在跑
  // 就等它(不合併、也不當紅了停);那一輪跑完,必過列換成它的結果,紅了照樣停。
  if (rollup === 'failed' && status === 'running' && !isDraft) return 'full-suite-running'
  if (rollup !== 'complete' && rollup !== 'pending') return rollup
  if (status === undefined || status === 'not-needed' || status === 'green') return rollup
  if (status === 'missing' || (status === 'running' && isDraft)) return 'full-suite-missing'
  if (status === 'running') return rollup === 'complete' ? 'full-suite-running' : rollup
  if (status === 'red') return 'full-suite-red'
  return 'full-suite-unreadable'
}

/**
 * BL-542 第 1 點(2026-12-15):發版第 4 步讀回完成後,把 session 專案資料夾(主資料夾 —— hook / 記憶 / 規則都從這裡載入)
 * 同步到剛發布的那個 commit;讀回 HEAD = 發布的 commit(或更新)、`git status --untracked-files=no` 0 行才算 readback 完成
 *(release-workflow.json readback 的 session-project-folder-synced)。同步不了 → readback 停在 session-folder-blocked,release:status 紅、不算發版完成。
 * 錨:12-15 協調者的主資料夾一直停在 908917564(163 之前),已出貨的 BL-515 三處在它自己的 session 都沒生效。
 *
 * 主資料夾 = GOVERNANCE_RELEASE_CONSENT_DIR 往上兩層那一份(defense-health.mjs mainFolderGitDir;副本裡跑 release:auto 時帶),
 * 沒設 = 這一份就是主資料夾。做法 = governance/memory/reference_auto_mode_sandbox_boundaries.md 第一節的兩樹更新:
 *   被平台鎖的路徑(寫不進)先只改 index(update-index --cacheinfo 目標 blob)再 --skip-worktree →
 *   git read-tree -m -u HEAD <發布的 commit>(只寫有變的檔、新樹沒有的檔由 git 刪;被鎖路徑 index 已等於目標所以不碰)→
 *   update-ref refs/heads/main(只准快轉)→ symbolic-ref HEAD refs/heads/main;之後工作樹內容已等於 index 的 skip-worktree 標記清掉。
 * 「被鎖」直接量:工作樹裡有的檔用 r+ 開一次(不寫入;EPERM / EACCES = 鎖)。新樹才有的檔量不了,落在
 * SESSION_FOLDER_PLATFORM_LOCKED 底下就當鎖(平台保護的專案路徑,記憶第一節;.claude/rules、.claude/references 不在內,照寫)。
 * 判定只有一份:sessionFolderSyncPlan(純函式,判定表在 release-workflow.test.mjs「BL-542」);讀(readSessionFolderState)
 * 與做(syncSessionFolder)只消費它。release:status 只讀不寫(發布的 commit 不在主資料夾 → behind,不 fetch)。
 */
export const SESSION_FOLDER_PLATFORM_LOCKED = Object.freeze(['.claude/settings.json', '.claude/settings.local.json', '.claude/skills/', '.claude/hooks/'])

export function sessionFolderPathPlatformLocked(path) {
  return SESSION_FOLDER_PLATFORM_LOCKED.some(prefix => (prefix.endsWith('/') ? `${path}`.startsWith(prefix) : `${path}` === prefix))
}

/**
 * 判定表(state 由 readSessionFolderState 讀;任何一欄讀不到 = null):
 *   publishedSha / head / dirtyLines 讀不到                       → unreadable
 *   HEAD 已含發布的 commit、tracked 改動 0 行                      → none(synced)
 *   tracked 改動 > 0                                              → blocked(dirty:主資料夾有沒提交的改動,不蓋掉)
 *   發布的 commit 不在主資料夾                                     → fetch(要先取物件才判得了)
 *   本機 main 有發布的 commit 沒有的 commit                        → blocked(main-diverged:只准快轉)
 *   被鎖的路徑在新樹被刪                                           → blocked(locked-delete:兩樹更新刪不了被鎖的檔)
 *   其餘                                                           → sync(locked = 寫不進的路徑)
 */
export function sessionFolderSyncPlan(state = {}) {
  const { publishedSha, head, headContainsPublished, dirtyLines, publishedPresent, localMain, localMainIsAncestor, changes } = state
  if (!publishedSha || !head || !Number.isInteger(dirtyLines)) return { action: 'unreadable', reason: 'unreadable', locked: [] }
  if (headContainsPublished === true && dirtyLines === 0) return { action: 'none', reason: 'synced', locked: [] }
  if (dirtyLines > 0) return { action: 'blocked', reason: 'dirty', locked: [] }
  if (publishedPresent !== true) return { action: 'fetch', reason: 'missing-object', locked: [] }
  if (localMain && localMainIsAncestor !== true) return { action: 'blocked', reason: 'main-diverged', locked: [] }
  if (!Array.isArray(changes)) return { action: 'unreadable', reason: 'unreadable', locked: [] }
  const locked = changes.filter(change => change.writable === false || (change.writable == null && sessionFolderPathPlatformLocked(change.path)))
  if (locked.some(change => change.kind === 'delete')) return { action: 'blocked', reason: 'locked-delete', locked: locked.map(change => change.path) }
  return { action: 'sync', reason: 'behind', locked: locked.map(change => change.path) }
}

/** readback 的那一格:none → synced;sync / fetch → behind(runner 同步);blocked → blocked;其餘 → unreadable。 */
export function sessionFolderSyncVerdict(plan) {
  if (plan?.action === 'none') return 'synced'
  if (plan?.action === 'sync' || plan?.action === 'fetch') return 'behind'
  if (plan?.action === 'blocked') return 'blocked'
  return 'unreadable'
}

export function sessionFolderSyncMessage(sessionFolder = {}) {
  const where = sessionFolder.folder || '(主資料夾)'
  const published = String(sessionFolder.publishedSha || '').slice(0, 12)
  const why = {
    dirty: `主資料夾有 ${sessionFolder.dirtyLines} 行沒提交的改動(git status --untracked-files=no),不蓋掉 —— 先提交或移走,再跑 npm run release:auto`,
    'main-diverged': `主資料夾的本機 main(${String(sessionFolder.localMain || '').slice(0, 12)})有發布的 commit 沒有的 commit,只准快轉 —— 先把那幾個 commit 搬到分支,再跑 npm run release:auto`,
    'locked-delete': `被平台鎖的路徑在新版被刪(${(sessionFolder.locked || []).join('、')}),兩樹更新刪不了 —— 在沒被鎖的環境刪掉後再跑 npm run release:auto`,
    unreadable: '讀不到主資料夾的 HEAD / 改動 / 發布的 commit',
  }[sessionFolder.reason] || sessionFolder.reason || '原因不明'
  return `readback 未完成:session 專案資料夾 ${where} 沒同步到發布的 ${published}(BL-542)—— ${why}`
}

function gitIn(folder, gitDir = null) {
  return (args, options = {}) => {
    const result = spawnSync('git', [...(gitDir ? ['--git-dir', gitDir, '--work-tree', folder] : ['-C', folder]), ...args], { encoding: 'utf8', input: options.input, maxBuffer: 64 * 1024 * 1024 })
    return { ok: result.status === 0, stdout: `${result.stdout || ''}`, stderr: `${result.stderr || ''}` }
  }
}

/** 工作樹裡那個檔寫不寫得進:r+ 開一次(不寫入)。不存在 → null(量不了)。 */
export function probeSessionFolderWritable(folder) {
  return (path) => {
    try { closeSync(openSync(join(folder, path), 'r+')); return true } catch (error) {
      if (error?.code === 'EPERM' || error?.code === 'EACCES') return false
      return null
    }
  }
}

/** 主資料夾在哪:{ folder, gitDir }。GOVERNANCE_RELEASE_CONSENT_DIR 沒設 = 這一份(git rev-parse --show-toplevel)。 */
export function sessionFolderLocation(env = process.env) {
  const gitDir = mainFolderGitDir(env)
  if (gitDir) return { folder: dirname(gitDir), gitDir }
  const top = run('git', ['rev-parse', '--show-toplevel'], { allowFailure: true })
  return { folder: top.ok ? top.stdout.trim() : null, gitDir: null }
}

/** 讀主資料夾的狀態(只讀;fetchFrom 有給而且發布的 commit 不在 → 先從那一份取物件)。回 { ...state, folder, plan }。 */
export function readSessionFolderState({ folder, gitDir = null, publishedSha, git = gitIn(folder, gitDir), probe = probeSessionFolderWritable(folder), fetchFrom = null } = {}) {
  const base = { folder, publishedSha: publishedSha || null }
  if (!folder || !publishedSha) return { ...base, plan: sessionFolderSyncPlan({}) }
  const headRead = git(['rev-parse', '--verify', '-q', 'HEAD^{commit}'])
  const head = headRead.ok ? headRead.stdout.trim() : null
  const statusRead = git(['status', '--porcelain=v1', '--untracked-files=no'])
  const dirtyLines = statusRead.ok ? statusRead.stdout.split('\n').filter(Boolean).length : null
  let publishedPresent = git(['cat-file', '-e', `${publishedSha}^{commit}`]).ok
  if (!publishedPresent && fetchFrom) {
    git(['fetch', '--quiet', '--no-tags', fetchFrom, publishedSha])
    publishedPresent = git(['cat-file', '-e', `${publishedSha}^{commit}`]).ok
  }
  const headContainsPublished = publishedPresent && head ? git(['merge-base', '--is-ancestor', publishedSha, head]).ok : false
  const mainRead = git(['rev-parse', '--verify', '-q', 'refs/heads/main^{commit}'])
  const localMain = mainRead.ok ? mainRead.stdout.trim() : null
  const localMainIsAncestor = localMain && publishedPresent ? git(['merge-base', '--is-ancestor', localMain, publishedSha]).ok : null
  let changes = null
  if (publishedPresent && head) {
    const diff = git(['diff', '--name-status', '--no-renames', '-z', head, publishedSha])
    if (diff.ok) {
      const parts = diff.stdout.split('\0').filter(part => part !== '')
      changes = []
      for (let at = 0; at + 1 < parts.length; at += 2) {
        const kind = parts[at].startsWith('A') ? 'add' : parts[at].startsWith('D') ? 'delete' : 'modify'
        const path = parts[at + 1]
        changes.push({ path, kind, writable: kind === 'add' ? null : probe(path) })
      }
    }
  }
  const state = { ...base, head, headContainsPublished, dirtyLines, publishedPresent, localMain, localMainIsAncestor, changes }
  return { ...state, plan: sessionFolderSyncPlan(state) }
}

/**
 * 做(runner 呼叫):讀狀態(必要時從 fetchFrom 取物件)→ 照 plan 做兩樹更新 → 讀回。回 { before, after }:after.plan 是 none 才算同步完成。
 * plan 不是 sync 就不動(none = 已同步;blocked / unreadable = 照實回,呼叫端 fail closed)。
 */
export function syncSessionFolder({ folder, gitDir = null, publishedSha, fetchFrom = null, git = gitIn(folder, gitDir), probe = probeSessionFolderWritable(folder) } = {}) {
  const before = readSessionFolderState({ folder, gitDir, publishedSha, git, probe, fetchFrom })
  if (before.plan.action !== 'sync') return { before, after: before }
  for (const path of before.plan.locked) {
    const entry = git(['ls-tree', '-z', publishedSha, '--', path]).stdout.split('\0')[0] || ''
    const match = /^(\d+) blob ([0-9a-f]+)\t/.exec(entry)
    if (!match) continue
    git(['update-index', '--add', '--cacheinfo', `${match[1]},${match[2]},${path}`])
    git(['update-index', '--skip-worktree', '--', path])
  }
  const readTree = git(['read-tree', '-m', '-u', 'HEAD', publishedSha])
  if (readTree.ok) {
    git(['update-ref', '-m', 'release:auto 同步 session 專案資料夾到發布的 commit(BL-542)', 'refs/heads/main', publishedSha])
    git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
    // 被鎖的檔工作樹若已與新版相同(例:新版沒改它),清掉標記;仍不同的保留(工作樹是舊內容,靠標記藏住)
    const flagged = git(['ls-files', '-v', '-z']).stdout.split('\0').filter(line => line.startsWith('S ')).map(line => line.slice(2))
    for (const path of flagged) {
      const onDisk = git(['hash-object', '--', path])
      const staged = git(['rev-parse', `:${path}`])
      if (onDisk.ok && staged.ok && onDisk.stdout.trim() === staged.stdout.trim()) git(['update-index', '--no-skip-worktree', '--', path])
    }
  }
  const after = readSessionFolderState({ folder, gitDir, publishedSha, git, probe })
  return { before, after, readTreeError: readTree.ok ? null : readTree.stderr.trim() }
}

export function buildFiveStepStatus(workflow, observation) {
  validateReleaseWorkflow(workflow)
  // 2026-09-21 M37 第十種形狀・位置 #2:**「這條分支的工作已經在 main 上」被當成「這條分支有一個
  // MERGED 的 PR」**;同一根的另一半是「這個 head 的 CI 綠了」被當成「這條分支的 PR 綠了」。
  //
  // 錨(同日實測,而且是在修位置 #1 的同一次跑裡發作的):PR #144 合併之後,我在**同一條
  // 分支**上再推一個版號 bump commit(d06b09e4)。`currentPullRequest` 找到的還是 #144
  //(headRefOid=d7569f3f、state=MERGED),於是 pr-checks 讀**別份內容**的綠燈報 complete、
  // merge 讀「有一個 MERGED 的 PR」報 complete —— 兩步全綠,而 d06b09e4 從來沒進 main。
  // 接著 publish 就在 main 的舊 head 上建了 v0.1.0-beta.141 的 tag(那個 commit 的
  // package.json 還寫著 beta.140),Release workflow 當然失敗。
  //
  // 要保證的性質:**現在這個 head 的內容,已經通過 CI / 已經在 protected main 上**。
  // 實際量到的值:「這條分支存在一個 PR」/「那個 PR 的狀態是 MERGED」。
  // 兩者何時分開:**PR 合併後又在同一條分支上疊 commit 的時候**。
  // 改成直接量那個性質:PR 的 head 必須等於現在的 head,否則那個 PR 講的是別份內容。
  const pullRequestCoversHead = Boolean(
    observation.pullRequest && observation.pullRequest.headRefOid === observation.headSha,
  )
  // BL-281(2026-12-06):「現在這份內容已在 protected main 上」的第二種直接量法 —— 這個 head 的 tree 就是 main 的 tree
  //(collectLiveObservation 的 headContentOnMain)。PR 合併、遠端分支已刪之後本機仍在那條分支上就是這樣;
  // 這時 pr-checks / merge 以 main 讀回判完成,不看 PR 讀不讀得到。
  const contentOnMain = observation.onProtectedMain || observation.headContentOnMain === true
  // 沒有 PR 時分兩種:確定沒有(pullRequestLookup === 'none')= blocked(runner 推分支、開 PR);
  // 讀不到、或觀察裡沒有這項讀回 = pr-unreadable(runner fail closed,見 releasePullRequestAction)。
  // BL-530:已合併的 PR、HEAD 又多了不在 main 上的 commit → 自己的狀態(runner 不推、不開 PR);判定只有 mergedBranchHeadVerdict 一份。
  const mergedVerdict = mergedBranchHeadVerdict(observation)
  const prChecks = contentOnMain
    ? 'complete'
    : mergedVerdict === 'merged-new-commits'
      ? 'merged-new-commits'
      : pullRequestCoversHead
        ? checkRollupStatus(observation.pullRequest.requiredChecks)
        : observation.pullRequest
          // PR 存在但講的是別份內容:OPEN 就推分支更新 head;沒合併就關掉的另開一個 PR(已合併的走上面 merged-new-commits,不推不開)。
          ? 'stale-head'
          : observation.pullRequestLookup === 'none' ? 'blocked' : 'pr-unreadable'
  // 2026-09-21 M37 第七個位置(就在修前六個的那次跑裡發作):**「必過項還在跑」被當成
  // 「CI 真的會跑」**。PR 與 main 衝突時(`mergeable === 'CONFLICTING'`,GitHub 的
  // `mergeable_state: dirty`)GitHub **建不出合併 ref**,`pull_request` 的 workflow
  // 一次都不會觸發 —— 於是必過項永遠是空清單,`checkRollupStatus([])` 回 'pending'
  //(那個方向是對的:零筆不得當全綠),runner 就在 `requiredChecks.length === 0` 那格
  // 每兩秒重試,**永遠不會收斂**。實測空轉了十幾分鐘才發現 CI 從來沒跑過。
  // 資料一直都在 observation 裡(第 540 行就在算 mergeable),只是沒有人看它。
  // 「還沒有結果」與「結構上不會有結果」必須是兩種狀態。
  const conflicting = observation.pullRequest?.mergeable === 'CONFLICTING'
  const prChecksConflict = prChecks === 'pending' && conflicting ? 'conflicting' : prChecks
  // BL-340:「必過的 Verify 綠」≠「全套綠」(草稿 PR 的 CI 依改動略過瀏覽器 job,Verify 照樣綠)。合併前 exact head 要過合併前全套(怎樣算過只住 scripts/lib/ci-full-suite.mjs)。
  const prChecksRollup = pullRequestCoversHead && !contentOnMain
    ? fullSuiteStepStatus(prChecksConflict, observation.fullSuite, { isDraft: observation.pullRequest?.isDraft === true })
    : prChecksConflict
  // 2026-11-28 R100:版號有沒有升在**合併前**就判,fail-fast(不等 CI 跑完、不等合併後的 publish 才判 stale-version)。
  // 判法只有一份:classifyVersionBump(collectLiveObservation 讀回、release-self-audit 共用)。
  // 讀不到(versionBump 缺或 unresolved 但不是 not-bumped)= version-unverified,也不得當成通過(M37 第八種形狀)。
  // 只有**真的合併前**才判:在 protected main 上,或這個 head 的 PR 已經 MERGED(合併後本機仍在 PR 分支 —— 本 repo 主資料夾
  // 就是在 PR 分支上跑 release:auto)都跳過,交給 publish 的 stale-version。2026-11-28 規格核對必修:發布後 tag 指向 main 上的
  // squash commit、本機沒 fetch → 指紋讀不到 → 原本在 readback / consumer 之前誤丟「合併前版號檢查沒過」。
  const versionBumpStatus = contentOnMain || prHeadMerged(observation) || observation.versionBump?.status === 'ok'
    ? null
    : observation.versionBump?.reason === 'not-bumped' ? 'version-not-bumped' : 'version-unverified'
  // 讀不到 PR 時版號判讀也不可信(沒有 PR 就不知道是不是已合併;160 的 #188 情境下會誤報「版號沒升」),由 pr-unreadable 優先講。
  // BL-530:PR 已合併、HEAD 多了 commit 時,該講的是「這條分支已經合併了」,不是版號(那幾個 commit 屬於下一版)。
  const prChecksResolved = prChecksRollup === 'pr-unreadable' || prChecksRollup === 'merged-new-commits' ? prChecksRollup : versionBumpStatus ?? prChecksRollup
  // 2026-09-02 user directive:合併前必須有 user 對「當前 PR head」的發版同意 receipt;沒有 → 停在預覽階段。
  const consentRequired = workflow.releaseConsent?.required !== false
  // **incident release 也要能合併進去**(2026-09-21 缺口):canonical 允許「綁定已發布版本的
  // post-publish blocker / security incident」在同一份同意下再發一次,而那條授權原本只接在
  // publish(authorizeDeepAuditPublish)。結果就是:beta.142 發出去卻沒有 consumer 裝得上,
  // 修好的 beta.143 **合併不進 main** —— 閘說「這份同意已經用在 beta.142 上了」,
  // 於是要救火反而得再去要一次同意。授權存在卻接不上執行面 = 那條授權等於不存在。
  // 這裡不是放寬:incident 走的是與 publish **同一支**驗證(欄位精確、failureClass 在白名單、
  // publishedVersion 是 exact semver、evidenceRef 必須是另一個非空引用),驗不過就當沒有。
  const incidentAuthorization = (() => {
    const incident = releaseIncidentFromEnv()
    if (!incident) return null
    try {
      return authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1, incident, priorAdditionalReleaseIncidentIds: [] })
    } catch { return null }
  })()
  const consentOk = !consentRequired || Boolean(observation.releaseConsent) || Boolean(incidentAuthorization)
  // merge 同理:MERGED 只有在那個 PR 帶的正是現在這個 head 時才代表「這份內容在 main 上」。
  const mergedThisHead = observation.pullRequest?.state === 'MERGED' && pullRequestCoversHead
  // BL-545:產品在等這一版 → 合併前要有那個產品對候選版的驗證收據(判定 = productCandidateCoverage,讀回寫在 observation.productCandidate)。
  // 只在 release-workflow.json 合併那一步登記了這個停點時擋;觀察裡沒有這一欄(舊 fixture)= 不擋 —— 真的讀回一律由 collectLiveObservation 寫。
  const candidateStop = Boolean(workflow.steps.find(step => step.id === 'merge')?.stops?.includes(PRODUCT_CANDIDATE_MERGE_STOP)
    && observation.productCandidate?.stop === true)
  const merge = contentOnMain || mergedThisHead
    ? 'complete'
    : !consentOk ? 'awaiting-consent' : candidateStop ? 'awaiting-product-verification' : 'pending'
  const publishedRelease = Boolean(
    observation.release
      && !observation.release.isDraft
      && observation.release.isImmutable === true
      && observation.release.publishedAt
      && /^[a-f0-9]{40}$/.test(observation.releaseCommitSha || ''),
  )
  const mutablePublishedRelease = Boolean(
    observation.release
      && !observation.release.isDraft
      && observation.release.publishedAt
      && observation.release.isImmutable !== true,
  )
  // 2026-09-21 M37 第十種形狀・位置 #1:**「這個版號發布過」被當成「protected main 上這份內容已發布」**。
  //
  // 錨(同日、本機實證):merge 這一步把 4 個新 commit 併進 protected main,但版號沒 bump,
  // 於是 `observation.tag` 指向的是**這次工作之前**就發布好的 v0.1.0-beta.140 ——
  // release 存在、不是 draft、immutable、有 40 碼 sha,`publishedRelease` 為真,
  // publish / readback / consumer 三步全報 complete,`npm run release:auto` exit 0
  // 印出五步完成,而實際上**一個位元都沒有發出去**:npm 上還是 9/20 發的 beta.140,
  // GitHub 最新 release 也還是它。假綠的代價正是這輪一直在修的那件事。
  //
  // 要保證的性質:「protected main 上這份內容,已經以這個版號發布出去了」。
  // 實際量到的值:「這個版號字串有一個對應的 GitHub Release」。
  // 兩者何時分開:**版號沒 bump 的時候** —— 那個 release 是別份內容的。
  // 改成直接量那個性質:已發布的 tag 必須**指向 protected main 的 head**。
  //
  // 這裡不能退回 'ready',否則 runner 會去重發一個 immutable 版號、撞供應鏈閘;
  // 也不能沿用 'awaiting-consent' 那種 exit 0 的等待狀態 —— 那是「等人」,
  // 這是「工程上做錯了,要先 bump」,必須 fail closed(runner 丟錯 → exit 1)。
  const releaseIsOfProtectedMain = Boolean(
    observation.tagCommitSha
      && observation.protectedMainSha
      && observation.tagCommitSha === observation.protectedMainSha,
  )
  // BL-474:main 走過 tag、但出貨內容就是 tag 那一份(mainReleaseContentVersusTag 'same')→ 不是 stale-version;
  // 欄位缺(舊 fixture、main 就是 tag)= 照舊只比 commit;讀不到 → unreadable(不建 tag、不派發布)。
  const mainShipsTagContent = !releaseIsOfProtectedMain && observation.mainReleaseContent === 'same'
  const mainContentUnreadable = !releaseIsOfProtectedMain && observation.mainReleaseContent === 'unreadable'
  const staleVersion = publishedRelease && !releaseIsOfProtectedMain && !mainShipsTagContent && !mainContentUnreadable
  // BL-281 同族(2026-12-06):release / tag 讀不到時,上面兩個判斷(已發布?是不是 main 的?)都不成立;
  // 發布 run 讀不到時分不出「在跑」與「該發」。這三種都是 'unreadable':runner 不建 tag、不派發布(讀不到 ≠ 還沒發)。
  // 欄位缺(舊 fixture、手寫觀察)照舊當成讀到了 —— 真的讀回一律由 collectLiveObservation 寫這三欄。
  const releaseInputsUnreadable = observation.releaseReadState === 'unreadable' || observation.tagReadState === 'unreadable'
    || mainContentUnreadable
  const publish = mutablePublishedRelease
    ? 'failed'
    : releaseInputsUnreadable
    ? 'unreadable'
    : staleVersion
    ? 'stale-version'
    : publishedRelease
    ? 'complete'
    : observation.publishRunReadState === 'unreadable' && merge === 'complete'
    ? 'unreadable'
    : observation.publishRun && PENDING_STATUSES.has(`${observation.publishRun.status}`.toLowerCase())
      ? 'running'
      : merge === 'complete' ? 'ready' : 'pending'
  // readback 以 `publish === 'complete'` 為前提,不可回頭讀 `publishedRelease`:
  // stale-version 時 publishedRelease 仍為真、npm 上那個舊版號也確實讀得回來,
  // 於是 readback 會跟著報 complete —— 假綠在步驟之間傳染,正是 beta.140 那次
  // 三步同時變綠的機制。下游一律只看上游的**結論**,不重算上游的原始觀察量。
  // 2026-12-04(BL-220):readback 另要 npm 上這一版在空資料夾建全新專案通過(npm-exact-version-fresh-consumer)。
  // 證據缺(沒派、在跑)= pending;那一次紅了 = failed(runner fail closed 印原因),不得宣稱完成。
  const npmExact = observation.npmPackages.every(item => item.exactVersion)
  // run 清單讀不到 ≠ 還沒派(BL-281 同族):'unreadable',runner 不重派、fail closed。
  const freshConsumer = observation.publishedConsumerReadState === 'unreadable' ? 'unreadable' : publishedConsumerVerdict(observation.publishedConsumer)
  // BL-542 第 1 點:readback 另要 session 專案資料夾已同步到發布的 commit(session-project-folder-synced)。
  // 讀不到(含 observation 沒這一欄)不算同步 —— 沒量到 ≠ 已同步(M37 第八種形狀)。
  const sessionFolder = sessionFolderSyncVerdict(observation.sessionFolder?.plan)
  const readback = publish === 'complete' && npmExact && freshConsumer === 'passed'
    ? sessionFolder === 'synced' ? 'complete' : `session-folder-${sessionFolder}`
    : publish === 'complete'
      ? npmExact && freshConsumer === 'failed' ? 'failed'
        : npmExact && freshConsumer === 'unreadable' ? 'unreadable' : 'pending'
      : 'blocked'
  // 完成條件只算「合併由 orchestrator 負責」的 consumer(consumerBlocksRelease)。`merge: consumer-owned`
  // 的 consumer(產品 canary)只開升級 PR、讀回狀態:它沒合併、它的檢查紅,都不讓這一步停在 pending。
  const consumer = readback === 'complete'
    ? observation.consumers.filter(consumerBlocksRelease)
      .every(item => item.exactVersion && item.checkReadback?.trusted === true) ? 'complete'
      // BL-288:升級 PR 讀不到 ≠ 還沒開 —— 照實報 unreadable(runner 在第 5 步 fail closed,不開不派)
      : observation.consumers.filter(consumerBlocksRelease)
        .some(item => !item.exactVersion && item.pullRequestReadState === 'unreadable') ? 'unreadable' : 'pending'
    : 'blocked'
  return [
    { id: 'pr-checks', authority: 'AUTO', status: prChecksResolved },
    { id: 'merge', authority: 'AUTO', status: merge },
    { id: 'publish', authority: 'AUTO', status: publish },
    { id: 'readback', authority: 'AUTO', status: readback },
    { id: 'consumer', authority: 'AUTO', status: consumer },
  ]
}

/**
 * consumer 手上那一版擋不擋它的升級(純函式):手上是退出升級鏈的版本(WITHDRAWN_RELEASES)→ 回那筆登記,跑升級交易的 consumer
 * 接不上下一版(下一版綁的不是它)。範本鏡像(delivery release-published-pr)例外回 null:它不跑升級交易,鏡像 PR 是整份覆寫
 *(.github/workflows/mirror-to-published-template.yml 的 rsync --delete),手上是哪一版都接得上。
 * 這條放行綁在兩個事實上(BL-533 C S3 / C S1;scripts/tests/test-skipped-release-upgrade.mjs 斷言):鏡像 workflow 真的是 rsync --delete
 * 整份覆寫;而且 release-published-pr 是唯一能由 orchestrator 自動合併(merge 省略 = automatic)的 delivery(validateReleaseWorkflow 擋)——
 * 否則跑升級交易的 automatic consumer 落在退出版本時,第 5 步每一輪都會停在這裡。
 */
export function withdrawnInstalledRelease(installed, delivery) {
  return delivery === 'release-published-pr' ? null : withdrawnRelease(installed)
}

/**
 * `merge: consumer-owned` 的 consumer 現在該收哪一版:它手上那一版在 tag 順序上的下一版(跳過退出升級鏈的版本;讀不到就退回目前這一版)。
 * 它手上正好是退出升級鏈的版本(consumer-control-plane-policy.mjs WITHDRAWN_RELEASES)→ 帶 blocked,呼叫端不派工。
 * 第三個參數只給測試注入讀法(手上那一版 / tag 清單 / tag 的 commit;BL-533 upcompat N1:接線用行為驗,不比原始碼字串)。
 */
export function consumerOwnedUpgradeTarget(target, { repository, version, releaseCommitSha }, { installedVersion = installedConsumerVersion, releaseTags = listReleaseTags, commitForTag = releaseCommitForTag } = {}) {
  const installed = installedVersion(target)
  const next = nextConsumerVersion(installed, releaseTags(), version)
  const blocked = withdrawnInstalledRelease(installed, target.delivery)
  const upgrade = next === version
    ? { version, commit: releaseCommitSha }
    : { version: next, commit: commitForTag(repository, `v${next}`) }
  return blocked ? { ...upgrade, blocked } : upgrade
}

export function collectLiveObservation(workflow = loadReleaseWorkflow()) {
  const desired = readJson(GITHUB_DESIRED_PATH)
  const { repository, defaultBranch, publishWorkflow, packages, consumers } = workflow.automation
  // 2026-08-11 anti-self-lock fix(user directive「把過度設計的機制清理乾淨」):
  // 憑證體檢改 target-bound。原本的 `gh auth status` 戳帳號級端點,repo-scoped
  // fine-grained token 會被誤判 invalid(同顆 token 對 repo API 完全可用,實測可
  // merge PR),orchestrator 卻因此把「憑證存在但體檢方式錯」誤判成 HUMAN_ONLY
  // login 邊界。改驗「能否讀取目標 repo」= 本流程真正需要的能力;真 401 仍會被
  // run() 分類為 login 邊界 fail-closed。
  gh(['api', `repos/${repository}`])
  const branch = run('git', ['branch', '--show-current']).stdout
  const headSha = run('git', ['rev-parse', 'HEAD^{commit}']).stdout
  const main = ghJson(['api', `repos/${repository}/commits/${defaultBranch}`])
  const version = packageVersion(workflow)
  const tag = `v${version}`
  const onProtectedMain = branch === defaultBranch && headSha === main?.sha
  // BL-281:這個 head 的內容是不是**已經就是** protected main 的內容(tree 相同)。PR 已合併、遠端分支已刪之後,
  // 本機留在那條分支上跑 release:auto 的常態就是這樣(160:本機 head 33d605ca 的 tree 2b3f82da = main eae97767 的 tree)。
  // 那時 pr-checks / merge 以 main 讀回判完成,不靠讀 PR —— 也就不會因為讀不到 PR 而重推分支、重開 PR。
  const headTree = run('git', ['rev-parse', 'HEAD^{tree}']).stdout
  const mainTree = main?.commit?.tree?.sha
  const headContentOnMain = typeof mainTree === 'string' && /^[a-f0-9]{40}$/.test(mainTree) && headTree === mainTree
  const pullRequestLookup = branch === defaultBranch ? { state: 'none', attempts: 0 } : lookupBranchPullRequest(repository, branch)
  const pullRequest = pullRequestLookup.state === 'found' ? withRequiredChecks(repository, pullRequestLookup.pullRequest) : null
  // BL-530:PR 已合併、HEAD 又多了 commit 時,把多出來的那幾個列出來(停下的訊息要指名;讀不到就是空清單,訊息改指 git log)
  const commitsAfterMergedHead = mergedBranchHeadVerdict({ pullRequest, headSha, onProtectedMain, headContentOnMain }) === 'merged-new-commits'
    ? run('git', ['log', '--format=%h %s', `${pullRequest.headRefOid}..${headSha}`], { allowFailure: true }).stdout.split('\n').map(line => line.trim()).filter(Boolean)
    : []
  // BL-340:合併前 exact head 要有一次合併前那一輪綠(0.1.0-beta.167 起給 mainSha = 相對 main 依改動判)。只有「開著、講的正是這個 head、內容還不在 main 上」的 PR 才讀;其餘寫 not-needed(欄位一律寫,缺 = 舊 fixture)
  const fullSuite = pullRequest && pullRequest.state === 'OPEN' && pullRequest.headRefOid === headSha && !onProtectedMain && !headContentOnMain
    ? readFullSuiteState(repository, headSha, workflow.automation.ciWorkflow.file, { mainSha: main?.sha ?? null })
    : { status: 'not-needed', runId: null, detail: null }
  // 合併前判版號有沒有升(R100;合併後 —— 在 protected main 上、內容已是 main 的內容,或這個 head 的 PR 已 MERGED —— 由 publish 的 stale-version 管,這裡不重讀)
  const versionBump = onProtectedMain || headContentOnMain || prHeadMerged({ pullRequest, headSha })
    ? null
    : readVersionBump({ repository, version, headSha })
  // 發布這一步的三個輸入:讀不到 ≠ 沒有(BL-281 同族)—— 讀不到時 publish 是 'unreadable',runner 不建 tag、不派發布。
  const tagRead = retryUnreadable(() => classifyTagRefRead(gh(['api', `repos/${repository}/git/ref/tags/${encodeURIComponent(tag)}`], { allowFailure: true })))
  const tagCommitSha = tagRead.state === 'found' ? tagRead.sha : null
  // BL-474:main 已走過 tag 時,比兩邊的出貨內容指紋(main 用它的 tree;本機沒有那些物件 → unreadable)
  const mainReleaseContent = tagCommitSha && main?.sha && tagCommitSha !== main.sha
    ? mainReleaseContentVersusTag({
      tagDigest: releaseContentDigest(tagCommitSha),
      mainDigest: typeof mainTree === 'string' && /^[a-f0-9]{40}$/.test(mainTree) ? releaseContentDigest(mainTree) : null,
    })
    : null
  const releaseCommitSha = tagCommitSha || main?.sha || null
  const releaseRead = retryUnreadable(() => classifyReleaseViewRead(gh(['release', 'view', tag, '--repo', repository, '--json', 'tagName,isDraft,isImmutable,isPrerelease,publishedAt,url'], { allowFailure: true })))
  const release = releaseRead.state === 'found' ? releaseRead.release : null
  const publishRunRead = readLatestRun(repository, publishWorkflow.file, releaseCommitSha)
  const publishedConsumerRead = release ? readPublishedConsumerRun(workflow, version) : null
  // BL-578:發布不再一律等 main 那一輪 CI(見 publish 那一段 mainCiWaitVerdict),那一輪改在發布之後讀回 —— 已發布就讀發布那個 commit 的(complete / pending / failed / unreadable)
  const releaseMainCiRows = release && releaseCommitSha ? protectedMainCiRows(workflow, repository, releaseCommitSha) : undefined
  const releaseMainCi = releaseMainCiRows === undefined ? null : releaseMainCiRows === null ? 'unreadable' : checkRollupStatus(releaseMainCiRows)
  // 只讀回這一輪要升級的 consumer:`upgrade: on-request` 的沒被要求就不讀、不派工、不算完成條件
  const releaseConsumers = selectReleaseConsumers(consumers, requestedConsumersFromEnv())
  const consumerObservations = releaseConsumers.map(target => {
    try {
      const exactVersion = release ? consumerPackageReadback(target, version) : false
      // `merge: consumer-owned` 的 consumer 讀回的是「它接得上的那一版」的升級 PR(它手上那一版的下一版,
      // 見 nextConsumerVersion):合併由它自己決定,它落後時要它先收的是鏈上中間那一版,不是線上最新。
      const upgrade = release && !consumerBlocksRelease(target) && !exactVersion
        ? consumerOwnedUpgradeTarget(target, { repository, version, releaseCommitSha })
        : { version, commit: releaseCommitSha }
      const targetLookup = release ? matchingConsumerPullRequest(target, upgrade.version, upgrade.commit) : null
      const targetPullRequest = targetLookup?.state === 'found' ? targetLookup.pullRequest : null
      return {
        ...target,
        exactVersion,
        pullRequest: targetPullRequest,
        // BL-288:讀不到 ≠ 沒有(found / none / unreadable;沒讀 = null)
        pullRequestReadState: targetLookup?.state ?? null,
        pullRequestReadDetail: targetLookup?.state === 'unreadable' ? consumerReadUnreadableMessage(target, '升級 PR', targetLookup) : null,
        checkReadback: release ? consumerCheckReadback(target, targetPullRequest, desired) : { trusted: false, reason: 'release is unavailable' },
        ...(consumerBlocksRelease(target) ? {} : { upgradeVersion: upgrade.version, upgradeCommit: upgrade.commit, upgradeBlocked: upgrade.blocked ?? null }),
      }
    } catch (error) {
      // `merge: consumer-owned` 的 consumer 不是完成條件:讀不到它(權限、它那邊的設定)只能照實記成讀不到,
      // 不得讓整份讀回丟錯而擋住設計系統自己的發版。登入類邊界與完成條件內的 consumer 照舊往上丟。
      if (consumerBlocksRelease(target) || error instanceof HumanBoundaryError) throw error
      return {
        ...target,
        exactVersion: false,
        pullRequest: null,
        checkReadback: { trusted: false, reason: 'consumer readback failed' },
        readError: error instanceof Error ? error.message : String(error),
      }
    }
  })
  const releaseConsentGaps = []
  return {
    repository,
    branch,
    headSha,
    protectedMainSha: main?.sha || null,
    // BL-578:main 的 tree 與第一個 parent(合併前的 main)—— 判「main 的內容 = 某個 PR head 已驗過的內容」用
    protectedMainTree: typeof mainTree === 'string' && /^[a-f0-9]{40}$/.test(mainTree) ? mainTree : null,
    protectedMainParentSha: typeof main?.parents?.[0]?.sha === 'string' ? main.parents[0].sha : null,
    releaseMainCi,
    onProtectedMain,
    version,
    tag,
    versionBump,
    headContentOnMain,
    pullRequest,
    pullRequestLookup: pullRequestLookup.state,
    pullRequestLookupDetail: pullRequestLookup.detail ?? null,
    pullRequestLookupAttempts: pullRequestLookup.attempts,
    commitsAfterMergedHead,
    fullSuite,
    releaseConsent: readReleaseConsent({ branch, headSha: pullRequest?.headRefOid || headSha, gaps: releaseConsentGaps }),
    // BL-458:同意為什麼不覆蓋(還沒確認過的項目逐項列名字;AWAITING_USER_RELEASE_CONSENT 帶出去)
    releaseConsentGaps,
    // BL-545:這一版有沒有產品在等、候選驗證收據覆不覆蓋要發的內容(合併後不讀)
    productCandidate: onProtectedMain || headContentOnMain || prHeadMerged({ pullRequest, headSha })
      ? null
      : readProductCandidateState(workflow, { version, headSha: pullRequest?.headRefOid || headSha }),
    releaseNotesLength: readReleaseNotesLengthState({ version, headSha: pullRequest?.headRefOid || headSha }),
    tagCommitSha,
    tagReadState: tagRead.state,
    mainReleaseContent,
    releaseCommitSha,
    release,
    releaseReadState: releaseRead.state,
    publishRun: publishRunRead.state === 'read' ? publishRunRead.run : null,
    publishRunReadState: publishRunRead.state,
    publishReadDetail: [tagRead.detail, releaseRead.detail, publishRunRead.detail,
      mainReleaseContent === 'unreadable' ? `main 已走過 ${tag},但算不出 main 或 tag 的出貨內容指紋(本機先 git fetch origin main --tags)` : null,
    ].filter(Boolean).join(';') || null,
    npmPackages: packages.map(name => ({ name, exactVersion: release ? npmPackageReadback(name, version) : false })),
    // BL-542 第 1 點:發布之後才讀(只讀;發布的 commit 不在主資料夾 = behind,runner 同步時才取物件)
    sessionFolder: release && tagCommitSha ? readSessionFolderState({ ...sessionFolderLocation(), publishedSha: tagCommitSha }) : null,
    publishedConsumer: publishedConsumerRead?.state === 'read' ? publishedConsumerRead.run : null,
    publishedConsumerReadState: publishedConsumerRead?.state ?? null,
    publishedConsumerReadDetail: publishedConsumerRead?.detail ?? null,
    consumers: consumerObservations,
    // 本輪沒碰的 on-request consumer(要升級時:RELEASE_REQUESTED_CONSUMERS=<repository> npm run release:auto)
    onRequestConsumersSkipped: consumers.filter(target => !releaseConsumers.includes(target)).map(target => target.repository),
  }
}

/**
 * 這一版跟上一個已發布版本比,**使用者看得見的東西有沒有變**。
 *
 * 2026-09-20 實測:beta.136 / 137 / 138 / 139 / 140 五個版本的預覽內容指紋**完全相同** ——
 * 五版零 UI 變動,全是治理與腳本。user 原話:「你他媽真的確認過是有必要發那麼多次?」
 * 擋下來是錯的(套件裡的治理語料確實有變、consumer 真的會收到),但**不講出來也是錯的**:
 * 發版時就該明說這一版不會改變任何畫面,讓人自己判斷還要不要發。
 */
export function productChangeSinceBaseline(baselineCommit, headSha) {
  if (!baselineCommit || !headSha) return null
  const before = productContentDigest(baselineCommit)
  const after = productContentDigest(headSha)
  if (!before || !after) return null
  return before === after ? 'none' : 'changed'
}

/** 版本 tag 由新到舊(`v0.1.0-beta.140`、`v0.1.0-beta.139`…)。 */
export function listReleaseTags() {
  const listed = run('git', ['tag', '--list', 'v*', '--sort=-version:refname'], { allowFailure: true })
  if (!listed.ok || typeof listed.stdout !== 'string') return []
  return listed.stdout.split('\n').map((line) => line.trim()).filter(Boolean)
}

/**
 * 要比的基準:線上目前已發布的那一份的 ref。
 *
 * **2026-09-21 修**:原本讀 `observation.release.targetCommitish` —— 但 `gh release view` 的
 * `--json` 欄位清單裡**根本沒有 targetCommitish**,所以它恆為 undefined,
 * `productChange` 恆為 null,那句「這一版不會改變任何畫面」從寫下來到現在**一次都沒印出來過**。
 * 而它要講的正是 beta.136–140 五版零 UI 變動那件事。
 * 另一半錯誤是**比錯對象**:`release view <當前 tag>` 拿到的是這一版自己,不是上一版。
 *
 * 現在改讀本地 tag。
 *
 * **2026-09-21 第二次修(同一天,同一條 M37)**:「上一個 tag」被當成「線上目前是哪一份」。
 * 這兩件事在 `currentTag` **已經發布過**的時候分開:版號沒 bump 時 currentTag 就是
 * 線上最新那一版,取它的下一個(beta.139)會把 **beta.140 自己的改動**也算進差異裡,
 * 於是印出與事實相反的結論 —— 實測那次明明零 UI 變動,卻印「這一版會改變畫面」。
 *
 * 要比的基準永遠是**線上目前已發布的最新那一份**:
 *   - currentTag 不在 tag 清單 → 還沒發布(版號已 bump 的正常情況)→ 基準 = 最新的**已發布**版。
 *   - currentTag 已在 tag 清單 → 它自己就是線上最新那一份 → 基準 = 它自己。
 *
 * **2026-09-21 第三次修(同一條 M37,第三個位置)**:「tag 存在」被當成「那一版發布過」。
 * 這兩件事在「建了 tag 但發布失敗／被中斷」時分開 —— 當天就真的留下一個
 * `v0.1.0-beta.141` 的 tag(指向的 commit 版號還是 beta.140、沒有 release、npm 上沒有東西),
 * 拿它當基準就是拿一份從來沒出貨的東西當「線上目前那一份」。
 * `hasRelease` 由呼叫端注入(預設向 GitHub 讀),從新到舊找到第一個真的有 release 的為止。
 */
export function publishedBaselineRef(currentTag, tags = listReleaseTags(), hasRelease = null) {
  if (!tags.length) return null
  if (tags.includes(currentTag)) return currentTag
  if (!hasRelease) return tags[0]
  return tags.find(tag => hasRelease(tag)) ?? null
}

// ─────────────────────────────────────────────────────────────────────────────
// 防線健康(BL-279 第 5 點;規則 = rule-placement.md「觸發層級」,判定 = scripts/lib/defense-health.mjs)
// ─────────────────────────────────────────────────────────────────────────────
// 每輪都印:排程連續 2 次沒綠的升級(沒有未結待辦點名它 → release:auto 不合併)、workflow_run 類防線該出手 vs 成功(BL-280)、
// 假紅按 job 歸族(BL-276)、零捕獲退場候選(交 /knowledge-prune)、到期的 T5 技能(/scan-similar-bugs、/design-system-audit)。

/** 宣告 `on: workflow_run` 的 workflow 檔(機械列出;讀不到 / 解析不了的不列,由 gate-reachability 的清單比對抓「實際有、清單沒有」)。 */
export function listWorkflowRunWorkflows({ dir = resolve(ROOT, '.github/workflows'), parseYaml = null } = {}) {
  const parse = parseYaml || loadWorkflowYamlParser()
  return readdirSync(dir).filter(name => /\.ya?ml$/.test(name)).sort().filter(file => {
    try {
      const triggers = parse(readFileSync(join(dir, file), 'utf8'))?.on
      return Boolean(triggers && typeof triggers === 'object' && !Array.isArray(triggers) && Object.hasOwn(triggers, 'workflow_run'))
    } catch { return false }
  })
}

let defenseHealthCache = null
/** printReport 用的入口:讀不到的項目各自標「量不到」;整段丟錯也只變成一行。完整讀回 10 分鐘內重用。 */
/** failure-class-registry.json 裡宣告了 humanDue 的列;讀不到 = 丟錯(由 defenseHealthForReport 接成「讀防線健康時丟錯」,不當成 0 列)。 */
function readHumanDueRows() {
  const registry = JSON.parse(readFileSync(resolve(ROOT, 'packages/design-system/ds-canonical/references/failure-class-registry.json'), 'utf8'))
  if (!Array.isArray(registry?.defenses)) throw new Error('failure-class-registry.json 沒有 defenses')
  return registry.defenses.filter(row => row?.humanDue)
}

/**
 * 技能執行紀錄要讀哪幾份 git 目錄(BL-479):這份 checkout 的,加上 GOVERNANCE_RELEASE_CONSENT_DIR 指向的那一份 ——
 * 發版在乾淨副本跑、/canonical-reviewer 與 /governance-health 記在 session 專案,同一個開關也是發版同意(consentDir)與自我稽核紙條讀的位置。
 * 那份只在「讀得到 origin、而且與這份是同一個 repo」(remoteRepositoryKey 相等)時才算;不是任何地方有一份就算。
 * 收據目錄 = <repo>/.git/governance-runtime/release-consent,往上兩層就是那份的 git 目錄。git 可注入(測試用)。
 */
export function skillRunGitDirectories(absoluteGitDir, { env = process.env, git = args => spawnSync('git', args, { encoding: 'utf8' }) } = {}) {
  if (!absoluteGitDir) return []
  if (!env.GOVERNANCE_RELEASE_CONSENT_DIR) return [absoluteGitDir]
  const other = resolve(env.GOVERNANCE_RELEASE_CONSENT_DIR, '..', '..')
  const repositoryOf = gitDir => {
    const result = git(['--git-dir', gitDir, 'config', '--get', 'remote.origin.url'])
    return result?.status === 0 ? remoteRepositoryKey(result.stdout) : null
  }
  const ours = repositoryOf(absoluteGitDir)
  return ours && repositoryOf(other) === ours ? [absoluteGitDir, other] : [absoluteGitDir]
}

/**
 * GitHub 端保護設定的唯讀讀回:每個受管 repo 跟 infra/governance/desired/github.json 比(判定 = check-branch-protection.mjs observeBranchProtectionPolicy)。
 * 這裡只換傳輸:走本檔的 GET 與本機既有的憑證,不另建憑證。先兩批平行讀(固定的端點 → 每條 ruleset 的內容),判定逐支再問時從讀回的那份答。
 * 任何一支讀不到(沒有權限、代理擋、形狀不符)→ ok: null + 理由,防線健康列「量不到」。
 */
export function readBranchProtections({
  repositories = JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/inventory/managed-repos.json'), 'utf8')).repositories.map(repo => repo.github),
  integrations = Object.values(JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/desired/github.json'), 'utf8')).integrations).map(item => item.slug),
  batch = gitHubReadBatch,
  observe = observeBranchProtectionPolicy,
} = {}) {
  const got = new Map()
  const load = paths => { const missing = [...new Set(paths)].filter(path => !got.has(path)); if (missing.length) batch(missing).forEach((response, index) => got.set(missing[index], response)) }
  const rulesetPage = repo => `/repos/${repo}/rulesets?includes_parents=true&per_page=100&page=1`
  load([...integrations.map(slug => `/apps/${encodeURIComponent(slug)}`), ...repositories.flatMap(repo => [`/repos/${repo}`, `/repos/${repo}/actions/permissions/workflow`, rulesetPage(repo)])])
  load(repositories.flatMap(repo => {
    const page = got.get(rulesetPage(repo))
    try { return page?.ok ? JSON.parse(page.text).map(item => `/repos/${repo}/rulesets/${item.id}`) : [] } catch { return [] }
  }))
  const ghJson = args => {
    const path = args.at(-1)
    load([path])
    const response = got.get(path)
    if (!response?.ok) throw new Error(`${path} HTTP ${response?.code ?? 0}`)
    return JSON.parse(response.text)
  }
  return repositories.map(repository => {
    try {
      const verdict = observe({ repository, ghJson })
      return { repository, ok: verdict.ok, failures: verdict.failures }
    } catch (error) { return { repository, ok: null, reason: error instanceof Error ? error.message : String(error) } }
  })
}

export function defenseHealthForReport(repository, monitorsReadout, { read = readDefenseHealth, nowMs = Date.now(), ciHeadroom, version = null } = {}) {
  if (defenseHealthCache && defenseHealthCache.repository === repository && nowMs - defenseHealthCache.at < MONITOR_CACHE_TTL_MS) {
    return defenseHealthCache.readout
  }
  try {
    // deep audit 證據與技能執行紀錄的寫入端(governance-runtime-evidence)都用 --absolute-git-dir;讀同一個目錄,linked worktree 才不會讀錯地方
    const absoluteGitDir = (() => {
      const absolute = spawnSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: ROOT, encoding: 'utf8' })
      return absolute.status === 0 && absolute.stdout.trim() ? absolute.stdout.trim() : null
    })()
    // 技能紀錄與 deep audit 證據另讀發版同意指向的那份 checkout(同一個 repo 才算;BL-479)
    const skillDirectories = skillRunGitDirectories(absoluteGitDir)
    const readout = read({
      repository,
      monitors: monitorsReadout?.listing?.ok ? monitorsReadout.monitors : null,
      ciWorkflowFile: loadReleaseWorkflow().automation.ciWorkflow.file,
      workflowRunFiles: listWorkflowRunWorkflows(),
      githubBatch: gitHubReadBatch,
      // 防線健康用它讀 ci.yml(約 435 KB)、凍結名單(createGitPathReader)、分支的 log --name-status:共用執行器(緩衝上限 GIT_OUTPUT_MAX_BYTES;預設 1 MiB 會 ENOBUFS)
      git: spawnGitRunner(ROOT),
      readBacklog: () => readBacklogItems(ROOT),
      deepAuditLastAt: () => (absoluteGitDir ? newestDeepAuditEvidenceAcross(skillDirectories) : null),
      governanceHealthLastRun: () => (absoluteGitDir ? lastSkillRunAcross(skillDirectories, 'governance-health') : { state: 'unreadable', reason: 'git rev-parse --absolute-git-dir 失敗' }),
      // 人為觸發列的到期條件(清單 humanDue;BL-279 規格 (1)「需要人看由機器偵測提出」)
      humanRows: readHumanDueRows(),
      skillLastRun: skill => (absoluteGitDir ? lastSkillRunAcross(skillDirectories, skill) : { state: 'unreadable', reason: 'git rev-parse --absolute-git-dir 失敗' }),
      // BL-313:合回點趨勢(governance/merge-points/ledger.json)、凍結名單變長(比 origin/main)、CI 時間餘裕 —— 每一項發現都要有人點名
      readMergeLedger: () => readMergePointLedger(ROOT),
      readFrozenList: file => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8')),
      ciHeadroom,
      // GitHub 端保護設定(ruleset、必過檢查、Actions 權限)跟登記的比;不經 commit 也會被改,合併前讀一次
      readProtections: () => readBranchProtections(),
      // 每個合回點都要有一筆:這一版的版號 + 這條分支上的合回 merge commit(defense-health classifyMergePoints)
      version,
      // 門檻名單摘要(含 @value-role 標記數;gate-reachability baseline)
      thresholdLedger: () => readThresholdLedger(ROOT),
      // 資訊架構(BL-315):未分類 / 孤兒 / 混住 / 重複 / 未追蹤 / 到期的數量,讀法 = 跑 repository-hygiene-invariant --json
      readRepositoryIa: () => readRepositoryIaViaGate(ROOT),
      // 失效類別 × 儀器 × 紅燈證明(G8):本機讀 registry 與證明檔就算得出,不連網;readDefenseHealth 在算停點之前讀,發現才進得了合併前停點
      readFailureClasses: () => readFailureClassCoverage(ROOT),
      // BL-337:hook 入口一般模式放行的紀錄(寫入端 run-provider-hook.mjs recordAdapterFailure 寫在共用 git 目錄;只印不擋)
      readAdapterFailures: () => {
        const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' })
        return readAdapterFailureLog(adapterFailureGitDir(common.status === 0 ? common.stdout.trim() : null)) // BL-500:副本跑時讀主資料夾那一份
      },
      // BL-526:hook 延遲讀本機對話紀錄(主資料夾那一份;沒有紀錄 = 儀器量不到,照發現點名)
      readHookLatencyReading: () => readLocalHookLatency(), readTimingTables: () => readTimingRecords(skillDirectories), // 後者 = 表格反應快慢的整張表(只列出)
      // BL-744:每個工作樹的交件夾(tmp/merge<版>/<包>/)裡,已交件、還沒派規格核對的包
      readHandins: () => {
        const listed = run('git', ['worktree', 'list', '--porcelain'], { allowFailure: true })
        if (!listed.ok) throw new Error('git worktree list 失敗')
        return readHandinFolders(listed.stdout.split('\n').filter(line => line.startsWith('worktree ')).map(line => line.slice(9)))
      },
    })
    const complete = readout.falseReds?.ok && readout.zeroCatch?.ok && readout.shouldFire.every(item => item.verdict !== 'unmeasured')
    defenseHealthCache = complete ? { repository, at: nowMs, readout } : null
    return readout
  } catch (error) {
    return { error: `讀防線健康時丟錯:${error instanceof Error ? error.message : error}`, schedules: null, shouldFire: [], falseReds: null, zeroCatch: null, aiSkills: [] }
  }
}

function printReport(workflow, observation, json, { summarize = false, deferHealth = false } = {}) {
  // 還沒合併:release:status 就先列出同意之後 user 說的每一則 —— 合併指令前那次印完就合併,來不及讀
  if (observation.releaseConsent && !observation.release) for (const line of describeMessagesAfterConsent()) console.error(line)
  const report = {
    schemaVersion: 1,
    authority: workflow.decisionAuthority,
    release: { repository: observation.repository, version: observation.version, tag: observation.tag, commit: observation.releaseCommitSha },
    steps: buildFiveStepStatus(workflow, observation),
    legacyMechanisms: workflow.legacyMechanisms,
  }
  // 這一版會不會改變畫面 —— 講出來,不替 user 決定(見 productChangeSinceBaseline 的理由)。
  const baselineRef = publishedBaselineRef(observation.tag, listReleaseTags(),
    tag => releasePublishedState(observation.repository, tag) === true)
  // JSON key 跟著函式改名(2026-09-22 稽核):它裝的是「線上目前那一份」,版號沒 bump 時就是當前
  // 這一版,若沿用舊名(previous…)會讓機器可讀輸出的欄位名與實際語意相反。全 repo 零讀取端。
  report.publishedBaselineRef = baselineRef
  // BL-545:產品候選驗證(要附的證據、缺什麼;合併前由 release:auto 停在 AWAITING_PRODUCT_CANDIDATE_VERIFICATION)
  report.productCandidate = observation.productCandidate ?? null
  // 發版說明太長要在合併前就看得到(PR CI 的 release-notes-coverage 同一個判定);已經建好 Release 的版本不用再講
  report.releaseNotesLength = observation.release ? null : observation.releaseNotesLength ?? null
  report.productChange = productChangeSinceBaseline(baselineRef, observation.headSha)
  // `merge: consumer-owned` 的 consumer(產品 canary):不在上面五步的狀態裡,但要講出來 —— 只講不擋。
  report.consumerOwnedUpgrades = observation.release ? summarizeConsumerOwnedUpgrades(observation) : []
  // npm 的 beta 標籤沒跟上這一版:只講不擋(理由見 npmChannelLagLines)。發布了才讀。
  report.npmChannelLag = observation.release ? npmChannelLagForReport(observation.version, workflow.automation.packages) : []
  // 已合併:報表的這一段先不讀,動作做完才讀、才印(reportHealthWaits)
  const later = deferHealth && !json && reportHealthWaits(report.steps)
  const health = later ? null : attachReportHealth(report, observation)
  if (json) console.log(JSON.stringify(report, null, 2))
  else {
    const text = []
    const print = line => text.push(line)
    print(`${observation.repository} ${observation.tag}`)
    for (const step of report.steps) print(`${step.id.padEnd(10)} ${step.status} (${step.authority})`)
    // BL-530:分支的 PR 已合併、HEAD 又多了 commit → release:status 就講出來(release:auto 在這裡停下、不推不開)
    if (report.steps[0]?.status === 'merged-new-commits') print(`   🔴 ${mergedBranchNewCommitsMessage(observation)}`)
    for (const line of formatProductCandidateLines(observation.productCandidate)) print(line)
    for (const line of formatReleaseNotesLengthLine(report.releaseNotesLength)) print(line)
    // BL-542 第 1 點:session 專案資料夾沒同步到發布的 commit → 紅(behind 由 release:auto 同步;其餘要先處理)
    const readbackStatus = report.steps.find(step => step.id === 'readback')?.status || ''
    if (readbackStatus.startsWith('session-folder-')) {
      const folderState = observation.sessionFolder || {}
      print(`   🔴 ${readbackStatus === 'session-folder-behind'
        ? `session 專案資料夾 ${folderState.folder || ''} 停在 ${String(folderState.head || '').slice(0, 12)},還沒同步到發布的 ${String(folderState.publishedSha || '').slice(0, 12)} —— npm run release:auto 會用兩樹更新同步(BL-542)`
        : sessionFolderSyncMessage({ ...folderState, reason: folderState.plan?.reason, locked: folderState.plan?.locked })}`)
    }
    // BL-578:已發布那個 commit 上 main 那一輪 CI 的發布後讀回(綠不印)
    if (observation.releaseMainCi && observation.releaseMainCi !== 'complete') {
      print(`   ${observation.releaseMainCi === 'pending' ? '⏳' : '🔴'} 已發布的 ${observation.tag} 那個 commit 上 protected main 那一輪 CI:${observation.releaseMainCi}(發布後讀回;release:auto 等到綠才算這次發版完成,紅照 incident 處理)`)
    }
    if (report.productChange === 'none') {
      print(`   ⓘ 這一版**不會改變任何畫面**(預覽看得見的檔案與 ${baselineRef} 完全相同);變的是治理與腳本。`)
    } else if (report.productChange === 'changed') {
      print(`   ⓘ 這一版**會改變畫面**(預覽看得見的檔案與 ${baselineRef} 不同)。`)
    } else {
      // 「量不到」不得看起來像「量到沒變」——講清楚是哪一種,否則這行的沉默無法與「沒差異」區分。
      print(`   ⚠️ 無法判斷這一版會不會改變畫面(基準 ref=${baselineRef ?? '找不到'};本地可能沒有 tag,請先 git fetch --tags)。`)
    }
    for (const line of formatConsumerOwnedUpgradeLines(report.consumerOwnedUpgrades)) print(line)
    for (const line of report.npmChannelLag) print(line)
    if (!later) for (const line of reportHealthLines(health)) print(line)
    // BL-495:release:status 本機預設只印要處理的行(🔴 / 🚫 / ⚠️ / 🔔 / ✗ 與其子行、五步狀態),資訊行計數;全文寫進檔、印路徑。
    // CI 或 GOVERNANCE_FULL_OUTPUT=1 或 --full 照舊全文;release:auto 照舊全文(它的停點與待辦鍵都在同一份報告物件,不讀這段文字)。
    if (summarize) {
      const path = writeFullOutput(`${text.join('\n')}\n`, { name: 'release-status.txt' })
      const summary = summarizeReleaseReport(text)
      for (const line of summary.lines) console.log(line)
      console.log(`   ⓘ 另有 ${summary.info} 行資訊沒印(全文 ${summary.total} 行在 ${path};要直接看全文:npm run release:status -- --full)`)
    } else for (const line of text) console.log(line)
  }
  return report
}

/**
 * 報表裡讀 GitHub 最多的一段(排程監看、CI 時間餘裕、防線健康)要不要排到動作之後。純函式。
 * 只有內容已經在 protected main 上(pr-checks 與 merge 都 complete)才延後:這一段唯一會擋人的地方是合併那一步(defenseMergeStop),
 * 之後的發布、讀回、送到 consumer 一項都不讀它。還沒合併照舊先讀完才判 —— 延後了,合併那一步就沒有依據。
 * 0.1.0-beta.168:這一段照規模重放佔 600 次讀寫裡的 576 次。發布前讀一次、Release 跑完後(快取 10 分鐘已過)再讀一次,
 * 把 release:auto 的 45 分鐘用掉,範本庫的 PR 檢查綠了 15 分鐘沒有人合。
 */
export function reportHealthWaits(steps) {
  return ['pr-checks', 'merge'].every(id => steps?.find(step => step.id === id)?.status === 'complete')
}

/** 讀那一段,放進 report(--json 與合併前停點都讀 report 上的這幾格)。 */
function attachReportHealth(report, observation) {
  return withGitHubReadBudget('防線健康', () => readReportHealth(report, observation))
}
function readReportHealth(report, observation) {
  // 排程監看的最新結論:單次紅**只講不擋**(連續 2 次沒綠又沒人點名才由防線健康升級、合併前停,BL-279 T3),而且**全部**讀 —— 清單從 .github/workflows 機械列出(listScheduledWorkflows),
  // 不手寫檔名。視覺回歸週跑 2026-08-12 起連紅六週沒人看見之後只補了它一支,其餘六個排程 job 照樣沒有觀眾(SM9)。
  const monitors = scheduledMonitorsForReport(observation.repository)
  report.scheduledMonitors = monitors.monitors
  report.scheduledMonitorListing = { ...monitors.listing, control: monitors.control, transientFailures: monitors.transientFailures ?? null }
  // CI 時間餘裕(R97 根層;job 逼近 timeout-minutes 時先講出來,處理方式是拆平行、不調高上限)。列出的 job 是防線健康的一項發現(BL-313)
  const ciHeadroom = ciTimeoutHeadroomForReport(observation.repository)
  report.ciTimeoutHeadroom = ciHeadroom
  // 防線健康:每一項發現(排程升級、從沒成功過、量不到、假紅、零捕獲、技能到期、該由人看、凍結名單變長、合回點趨勢、CI 時間餘裕)
  // 沒有未結待辦點名它的鍵 → release:auto 合併前擋(見 executeAutomaticRelease 的 merge 段)
  const defenseHealth = defenseHealthForReport(observation.repository, monitors, { ciHeadroom, version: observation.version })
  report.defenseHealth = defenseHealth
  return { monitors, ciHeadroom, defenseHealth }
}

/** 那一段印成一行一行。 */
function reportHealthLines({ monitors, ciHeadroom, defenseHealth }) {
  const text = []
  const print = line => text.push(line)
  for (const line of formatScheduledMonitorLines(monitors)) print(line)
  for (const line of formatCiTimeoutHeadroomLines(ciHeadroom)) print(line)
  if (defenseHealth.error) print(`   ⚠️ 防線健康:量不到(${defenseHealth.error})`)
  for (const line of formatDefenseHealthLines(defenseHealth)) print(line)
  // 排程往後移(目標缺口 G5):相對 origin/main 往後移或被拿掉的項與理由是否合格,只印;擋的是合回點與 CI
  for (const line of scheduleDeferralStatus()) print(line)
  return text
}

/** 延後的那一段現在補讀、補印,每次執行只印一次。只講不擋:印不出來只留一行,不改已經做完的動作,也不蓋掉原本的錯。 */
export function flushReportHealth(pending, { attach = attachReportHealth, format = reportHealthLines, log = console.log } = {}) {
  if (!pending.report) return
  const { report, observation } = pending
  pending.report = null
  pending.printed = true
  try {
    for (const line of format(attach(report, observation))) log(line)
  } catch (error) {
    log(`   ⚠️ 延後的報表沒有印完(不影響已經做完的動作):${error instanceof Error ? error.message : error}`)
  }
}

/**
 * BL-487:派送前「該 workflow、該 sha」最新那一輪的 id(純函式;read = readLatestRun 的回傳)。
 *   讀到、有 run → 它的 id(正整數);讀到、沒有 run → null(確定沒有,之後看到的任何一輪都是派出去的);
 *   讀不到 → 丟錯、不派 —— 分不出哪一輪是派送前就有的(M37 第八種形狀:讀不到 ≠ 沒有)。
 */
export function dispatchBaselineRunId(read, { workflowFile, sha }) {
  invariant(read?.state === 'read',
    `派送前讀不到 ${workflowFile} 在 ${`${sha}`.slice(0, 12)} 上的 run 清單(${read?.detail || '沒有訊息'})—— ` +
    '分不出哪一輪是派送前就有的,不派;release:auto 可安全重跑')
  if (!read.run) return null
  const id = Number(read.run.databaseId)
  invariant(Number.isSafeInteger(id) && id > 0, `${workflowFile} 的 run id 不是正整數:${read.run.databaseId}`)
  return id
}

/**
 * BL-487:看到的這一輪是不是**這次派出去的**(純函式,判定表在 release-workflow.test.mjs)。
 *   沒看到 run → 否(再等);派送前沒有 run(baseline null)→ 是;id 比派送前最新那一輪大 → 是;等於或更小 → 否(派送前就有的)。
 * M37:「同 sha 的最新一輪」不是「這次派出去的那一輪」—— 0.1.0-beta.162 第 14 輪重派 Recover(run 49089485210)後,
 * 舊寫法(Recover 那條不傳 previousRunId)watch 到同一個 main sha 上一輪已失敗的 49088835108,立刻報 run concluded failure。
 */
export function isRunDispatchedAfter(run, baselineRunId) {
  if (!run) return false
  const id = Number(run.databaseId)
  if (!Number.isSafeInteger(id) || id <= 0) return false
  return baselineRunId === null || id > baselineRunId
}

/** 等這次派出去的那一輪出現(有上限的輪詢,30 次後丟錯)。read / pause 只給測試換。 */
export function waitForRun(repository, workflowFile, sha, baselineRunId, { read = gh, pause = sleep, attempts = 30 } = {}) {
  invariant(baselineRunId === null || (Number.isSafeInteger(baselineRunId) && baselineRunId > 0),
    `waitForRun 要派送前讀到的基準 run id(dispatchBaselineRunId),收到 ${baselineRunId}`)
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    // 這裡本身就是有上限的輪詢:讀不到與「還看不到」同樣再等一輪,不另重試
    const latest = readLatestRun(repository, workflowFile, sha, { read, attempts: 1 })
    const found = latest.state === 'read' ? latest.run : null
    if (isRunDispatchedAfter(found, baselineRunId)) return found
    pause(2000)
  }
  throw new Error(`dispatch was accepted but no ${workflowFile} run newer than ${baselineRunId ?? '(none)'} was observable; release:auto is safe to rerun`)
}

function watchRun(repository, run) {
  gh(['run', 'watch', `${run.databaseId}`, '--repo', repository, '--exit-status'])
}

export function buildConsumerDispatch(target, { version, tag, commit }) {
  invariant(target.delivery === 'repository-dispatch-pr', `consumer ${target.repository} is not repository-dispatch driven`)
  invariant(tag === `v${version}`, `consumer dispatch tag ${tag} does not match version ${version}`)
  invariant(/^[a-f0-9]{40}$/.test(commit), `invalid consumer release commit: ${commit}`)
  return {
    args: ['api', '--method', 'POST', `repos/${target.repository}/dispatches`, '--input', '-'],
    input: `${JSON.stringify({ event_type: target.dispatchEvent, client_payload: { version, tag, commit } })}\n`,
  }
}

function dispatchConsumer(target, release) {
  const operation = buildConsumerDispatch(target, release)
  gh(operation.args, { input: operation.input })
}

export function buildPullRequestCreateArgs(workflow, branch) {
  invariant(branch && branch !== workflow.automation.defaultBranch, 'a working branch is required to create a release PR')
  invariant(!automationBranchNamespace(workflow, branch), `${branch} is an automation branch (release-workflow.json automationBranchNamespaces), not a chat working branch`)
  return [
    'pr', 'create', '--repo', workflow.automation.repository,
    // BL-340:開成草稿 —— 草稿 PR 的 CI 依改動選 job;合併前 release:auto 轉正式觸發全套(exact-head-full-ci-green)
    '--base', workflow.automation.defaultBranch, '--head', branch, '--fill', '--draft',
  ]
}

export function buildBranchPushArgs(workflow, branch) {
  invariant(branch && branch !== workflow.automation.defaultBranch, 'a working branch is required to push a release PR')
  invariant(!automationBranchNamespace(workflow, branch), `${branch} is an automation branch (release-workflow.json automationBranchNamespaces), not a chat working branch`)
  invariant(/^(?![-/])(?!.*(?:\.\.|\/\/|@\{|\.lock(?:\/|$)))[A-Za-z0-9._/-]+(?<![/.])$/.test(branch), `invalid release branch:${branch}`)
  return ['push', '--set-upstream', 'origin', `HEAD:refs/heads/${branch}`]
}

export function buildPublishMutationPlan(workflow, {
  tag,
  protectedMainSha,
  existingTagSha = null,
  versionAtReleaseCommit,
  mainReleaseContent = null,
}) {
  validateReleaseWorkflow(workflow)
  invariant(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag), `invalid exact release tag: ${tag}`)
  invariant(/^[a-f0-9]{40}$/.test(protectedMainSha), `invalid protected main SHA: ${protectedMainSha}`)
  invariant(!existingTagSha || /^[a-f0-9]{40}$/.test(existingTagSha), `existing ${tag} has an invalid commit SHA`)
  const releaseCommitSha = existingTagSha || protectedMainSha
  // 2026-09-21 M37,同一根的第三個位置:**版號字串被當成「那個 commit 裡的東西」**。
  // 錨:上游兩步誤判成已合併之後,這裡在 main 的舊 head 上建了 `v0.1.0-beta.141` 的 tag ——
  // 而那個 commit 的 `packages/design-system/package.json` 寫的是 `0.1.0-beta.140`。
  // tag 名稱與它指向的內容無關,GitHub 不會幫你檢查,Release workflow 要跑到一半才炸。
  // 要保證的性質:這個 tag 指的那個 commit,**真的**帶著這個版號。直接量它:
  invariant(typeof versionAtReleaseCommit === 'string' && versionAtReleaseCommit,
    `publish plan requires the version actually present at ${releaseCommitSha.slice(0, 12)}`)
  invariant(`v${versionAtReleaseCommit}` === tag,
    `要打的 tag 是 ${tag},但 ${releaseCommitSha.slice(0, 12)} 上的版號是 ${versionAtReleaseCommit} —— ` +
    `tag 名稱與它指向的內容不符,不建 tag。版號 bump 必須先併進 protected main。`)
  // BL-474:tag 已存在但 main 已走過它 —— 重派 Release 一定在 bind 步被拒(tag 必須等於 main head)。
  // 出貨內容相同 → 派 Release Recover(從 protected main 跑,補建 GitHub Release);不同或讀不到 → 不派,版號要先升。
  if (existingTagSha && existingTagSha !== protectedMainSha) {
    invariant(mainReleaseContent === 'same',
      `${tag} 指向 ${existingTagSha.slice(0, 12)},protected main 已走到 ${protectedMainSha.slice(0, 12)},` +
      (mainReleaseContent === 'different'
        ? '而且 main 的出貨內容與 tag 那一份不同 —— 版號沒升,不重派 Release(bind 步會拒),先在內容 PR 裡升版號再發。'
        : '但算不出 main 或 tag 的出貨內容指紋(本機先 git fetch origin main --tags)—— 讀不到不等於相同,不派。'))
    return {
      releaseCommitSha,
      watchWorkflowFile: RECOVER_WORKFLOW_FILE,
      watchSha: protectedMainSha,
      operations: [{
        args: ['api', '--method', 'POST', `repos/${workflow.automation.repository}/dispatches`, '--input', '-'],
        input: `${JSON.stringify({ event_type: RECOVER_DISPATCH_EVENT, client_payload: { tag } })}\n`,
      }],
    }
  }
  const operations = []
  if (!existingTagSha) {
    operations.push({
      args: ['api', '--method', 'POST', `repos/${workflow.automation.repository}/git/refs`, '--input', '-'],
      input: `${JSON.stringify({ ref: `refs/tags/${tag}`, sha: protectedMainSha })}\n`,
    })
  }
  operations.push({
    args: ['api', '--method', 'POST', `repos/${workflow.automation.repository}/dispatches`, '--input', '-'],
    input: `${JSON.stringify({ event_type: workflow.automation.publishWorkflow.dispatchEvent, client_payload: { tag } })}\n`,
  })
  return { releaseCommitSha, watchWorkflowFile: workflow.automation.publishWorkflow.file, watchSha: releaseCommitSha, operations }
}

/**
 * `merge: consumer-owned` 的 consumer:派工 / 開升級 PR,**到此為止** —— 不合併、不等合併、它的檢查紅也不丟錯。
 * 每個 consumer 回一個結果給 consumerOwnedFollowUp。任何讀取或動作失敗都只印出來、記成 'failed',不往上丟
 *(它不是完成條件);登入類邊界例外,那是整條流程的事。判斷在 consumerOwnedStepAction(純函式),這裡只負責執行。
 */
function advanceConsumerOwnedUpgrades(observation, { dispatchedConsumers, openedConsumerPullRequests }) {
  return observation.consumers.filter(target => !consumerBlocksRelease(target)).map(target => {
    try {
      if (target.readError) return 'failed'
      // 手上是退出升級鏈的版本:下一版綁的不是它,派了也只會在 consumer 那邊紅在跳版(WITHDRAWN_RELEASES)→ 不派、不開 PR,照實說路在哪
      if (target.upgradeBlocked) {
        console.log(`   ⚠️ ${target.repository}:${withdrawnReleaseMessage(target.upgradeBlocked, observation.version)}(不派工、不擋發版)`)
        return 'failed'
      }
      const version = target.upgradeVersion ?? observation.version
      const commit = target.upgradeCommit ?? observation.releaseCommitSha
      const key = `${target.repository}@${version}`
      const hasPullRequest = Boolean(target.pullRequest)
      const pullRequestUnreadable = target.pullRequestReadState === 'unreadable'
      const branchRead = target.exactVersion || hasPullRequest || pullRequestUnreadable ? null : readConsumerAutomationBranch(target, version)
      const step = consumerOwnedStepAction({
        exactVersion: target.exactVersion,
        hasPullRequest,
        pullRequestUnreadable,
        delivery: target.delivery,
        branchExists: branchRead?.state === 'found',
        branchUnreadable: branchRead?.state === 'unreadable',
        dispatched: dispatchedConsumers.has(key),
        pullRequestOpened: openedConsumerPullRequests.has(key),
      })
      if (step === 'fail-closed') {
        console.log(`   ⚠️ ${pullRequestUnreadable ? target.pullRequestReadDetail : consumerReadUnreadableMessage(target, '升級分支', branchRead)}(不擋發版)`)
        return 'failed'
      }
      if (step === 'create-pr') {
        gh(buildConsumerPullRequestCreateArgs(target, { version, commit }).args)
        openedConsumerPullRequests.add(key)
        return 'acted'
      }
      if (step === 'dispatch') {
        dispatchConsumer(target, { version, tag: `v${version}`, commit })
        dispatchedConsumers.add(key)
        return 'acted'
      }
      return step === 'settled' ? 'settled' : 'waiting'
    } catch (error) {
      if (error instanceof HumanBoundaryError) throw error
      console.log(`   ⚠️ ${target.repository} 的升級 PR 這一圈沒處理成(不擋發版):${error instanceof Error ? error.message : error}`)
      return 'failed'
    }
  })
}

/**
 * BL-578(0.1.0-beta.167;2026-12-15 hotfix 166 實測:main d944c7ad 的 tree ae046c0a = PR #200 head a56957c1 的 tree,
 * 那個 head 的全套 run 49494370757 已綠,release:auto 仍等 main run 49500806794 約 35–40 分 —— 同一棵樹再驗一次,沒有新資訊):
 * 合併後要不要等 protected main 那一輪 CI 跑完才發布(純函式;判定表在 release-workflow.test.mjs「BL-578」)。
 *
 * 不等只有一種情形,四項全成立(M37:比的是「main 這棵樹已被驗過」這個性質本身,不是名字、MERGED 或時間):
 *   1. main 的 tree 與 PR head 的 tree 都是 40 碼,而且逐字相等(同一棵樹 = 逐位元同一份內容);
 *   2. PR head 含合併前的 main(main 的第一個 parent)—— 那一輪 pull_request CI 測的是「head 併進當時的 main」那個合併 commit,
 *      當時的 main 是合併前 main 的祖先、又被 head 含著,合併 commit 的樹才等於 head 的樹(不靠「分支要跟上 main」那條設定成立);
 *   3. 那個 head 的合併前那一輪是 green(readFullSuiteState,同 pr-checks 合併前的判定:全套,或相對 main 依改動 + 略過的 job 在 main 上綠)。
 * 其餘(讀不到、樹差一個位元組、不含、不是 green、紅、還在跑)→ 照舊等(fail closed 到現行做法)。
 * 不等的時候 main 那一輪照跑,發布之後讀回(executeAutomaticRelease 五步完成後那一道):紅了照現行規則(沒有裁決的重跑一次,其餘停下當 incident)。
 */
export function mainCiWaitVerdict({ mainSha, mainTree, mainParentSha, headSha, headTree, headContainsMainParent, preMerge }) {
  const oid = /^[0-9a-f]{40}$/
  const short = (value) => String(value ?? '').slice(0, 12)
  if (!oid.test(mainTree ?? '') || !oid.test(headTree ?? '')) return { wait: true, reason: `讀不到 main(${short(mainSha)})或 head(${short(headSha)})的 tree` }
  if (mainTree !== headTree) return { wait: true, reason: `main ${short(mainSha)} 的 tree ${mainTree} 與 head ${short(headSha)} 的 tree ${headTree} 不同(tree 印全碼:差一個字元也看得到)` }
  if (!oid.test(mainParentSha ?? '') || headContainsMainParent !== true) return { wait: true, reason: `head ${short(headSha)} 不含合併前的 main ${short(mainParentSha) || '(讀不到)'}(那一輪 PR CI 測的合併 commit 不一定是這棵樹)` }
  if (preMerge?.status !== 'green') return { wait: true, reason: `head ${short(headSha)} 沒有合併前那一輪綠(${preMerge?.status ?? '沒讀'}:${preMerge?.detail ?? ''})` }
  return { wait: false, reason: `main ${short(mainSha)} 的 tree 逐位元等於 PR head ${short(headSha)} 的 tree(${short(mainTree)}),那個 head 的合併前那一輪已綠(${preMerge.detail})` }
}

/** mainCiWaitVerdict 的讀回:本機算 head 的 tree、head 含不含合併前的 main;tree 相同而且含才讀合併前那一輪(省 API)。cache 每個 (main, head) 一次 */
const MAIN_CI_WAIT_CACHE = new Map()
function readMainCiWait(workflow, observation) {
  const key = `${observation.protectedMainSha}:${observation.headSha}`
  if (!MAIN_CI_WAIT_CACHE.has(key)) {
    const headTree = run('git', ['rev-parse', `${observation.headSha}^{tree}`], { allowFailure: true })
    const parent = observation.protectedMainParentSha
    const contains = /^[0-9a-f]{40}$/.test(parent ?? '') && run('git', ['merge-base', '--is-ancestor', parent, observation.headSha], { allowFailure: true }).ok
    const treeOk = headTree.ok && headTree.stdout === observation.protectedMainTree
    const preMerge = treeOk && contains
      ? readFullSuiteState(observation.repository, observation.headSha, workflow.automation.ciWorkflow.file, { mainSha: parent })
      : null
    MAIN_CI_WAIT_CACHE.set(key, mainCiWaitVerdict({
      mainSha: observation.protectedMainSha,
      mainTree: observation.protectedMainTree,
      mainParentSha: parent,
      headSha: observation.headSha,
      headTree: headTree.ok ? headTree.stdout : null,
      headContainsMainParent: contains,
      preMerge,
    }))
  }
  return MAIN_CI_WAIT_CACHE.get(key)
}

export function executeAutomaticRelease(options = {}) {
  const pendingHealth = { report: null, observation: null, printed: false }
  // 不論怎麼離開(做完、--no-wait 返回、停下丟錯),延後的那一段都會補印;停下時先講原因,不讓人等報表讀完才看到
  try {
    return runAutomaticRelease(options, pendingHealth)
  } catch (error) {
    if (pendingHealth.report) console.error(`停下:${error instanceof Error ? error.message : error}\n(接著補印報表,印完才結束)`)
    throw error
  } finally { flushReportHealth(pendingHealth) }
}

const DEFENSE_STOP_RESUME = '修好那一項,或在 governance/backlog/items.json 開一項(或在既有未結項)的 evidence 加一條「整條等於」上面 key 的字串(只寫 workflow 檔名 / job 名、寫在 title 或敘述裡、多一個字少一個字都不算;鍵帶讀數的,讀數變了要重寫)→ npm run release:auto'

/**
 * 開整輪之前先問「走到合併那一步會不會停在防線健康」(BL-1513;純函式)。判定就是合併那一步那一支 defenseMergeStop、同一份讀回,
 * 不另寫規則:合併前停點清不掉的 head 一定會被換掉,那一輪(約一小時)白跑。合併那一步照舊再判一次(整輪跑的期間讀數會變)。
 */
export function stopBeforeFullRound(workflow, health) {
  return workflow.steps.find(step => step.id === 'merge')?.stops?.includes(DEFENSE_MERGE_STOP)
    ? defenseMergeStop(health) : { stop: false, findings: [] }
}

function runAutomaticRelease({ json = false, noWait = false, maxWaitMs = 45 * 60 * 1000 }, pendingHealth) {
  const workflow = loadReleaseWorkflow()
  const deadline = Date.now() + maxWaitMs
  releaseDeadline = noWait ? null : deadline // 內層 watch 迴圈共用同一個期限
  const dispatchedConsumers = new Set()        // 只擋重複派工
  const dispatchedPublishedConsumers = new Set() // 發布後的全新專案檢查:每個版號只派一次(BL-220)
  const openedConsumerPullRequests = new Set() // 只擋重複開 PR —— 與上面是**兩件事**
  let consumerOwnedFollowUpDeadline = null     // 五步完成之後才設;設了就代表發版已完成,不再丟「沒收斂」
  let pendingConsentOutcome = null             // 待綁定的同意(BL-228)每次 release:auto 只試綁一次
  const fullSuiteTriggered = new Set()         // BL-340:每個 head 只觸發一次全套(草稿 → 正式);觸發後只等
  for (;;) {
    invariant(noWait || consumerOwnedFollowUpDeadline !== null || Date.now() <= deadline, 'release:auto did not converge within 45 minutes; live state is preserved and the command is safe to rerun')
    // 2026-12-18:hook 暫存的同意先對過對話紀錄 —— 是 user 打的才轉正(current.json / pending.json),排程 / 代理 / 系統送的丟掉,
    // 對不到的留著不算;每一筆都說出來。必須在讀觀察之前:這一輪的合併判定要讀到轉正後的那一份。
    for (const line of describeSettledConsent(settleConsentCandidates())) console.error(`   (${line})`)
    const observation = collectLiveObservation(workflow)
    const report = printReport(workflow, observation, json, { deferHealth: true })
    // 只留最新一份,不在動作之前補讀:派出 Release 之後補印(反正在等它跑),沒派過就等離開時才印
    pendingHealth.report = !json && !pendingHealth.printed && reportHealthWaits(report.steps) ? report : null
    pendingHealth.observation = observation
    const incomplete = report.steps.find(step => step.status !== 'complete')
    if (!incomplete) {
      // BL-578:發布那個 commit 上 main 那一輪 CI 在發布之後讀回(發布前若因「同一棵樹已在 PR head 驗過」沒等它)。
      // 綠 → 往下;還在跑 → 等(與發布、讀回、consumer 並行,不再排在發布前面);紅 → 沒有裁決的重跑一次(BL-121 / BL-528 同一套),其餘停下當 incident;讀不到 → 停。
      const releaseMainCi = observation.releaseMainCi
      if (releaseMainCi && releaseMainCi !== 'complete') {
        const sha = String(observation.tagCommitSha || observation.releaseCommitSha)
        invariant(releaseMainCi !== 'unreadable', `讀不到已發布的 ${observation.tag} 那個 commit(${sha.slice(0, 12)})上 protected main 那一輪 CI —— 沒有通過的證據不等於通過;GitHub API 恢復後重跑 release:auto`)
        if (releaseMainCi === 'failed') {
          const rerunPlan = planProtectedMainCiRerun(workflow, observation.repository, sha)
          if (rerunPlan.note) console.log(`   ${rerunPlan.rerun ? '🔁' : rerunPlan.wait ? '⏳' : 'ℹ️ '} ${rerunPlan.note}`)
          if (rerunPlan.rerun || rerunPlan.wait) {
            if (noWait) return report
            sleep(15_000)
            continue
          }
          // 規格核對必修 3:被取消 / 逾時 = 那一輪沒有裁決(發布前那一段同一個分法,rollupRowIsAborted),不是 incident —— 等它重新取得裁決、重讀
          const verdict = releaseMainCiRedVerdict(protectedMainCiRows(workflow, observation.repository, sha), { tag: observation.tag, sha })
          invariant(verdict.kind !== 'unreadable', verdict.message)
          if (verdict.kind === 'incident') throw new Error(verdict.message)
          console.log(`   ⏸ ${verdict.message}`)
          if (noWait) return report
          sleep(15_000)
          continue
        }
        if (noWait) return report
        console.log(`   發布後讀回 protected main 的 CI(${sha.slice(0, 12)}):還在跑,等它`)
        sleep(15_000)
        continue
      }
      // 五步完成 = 設計系統這次發版完成。`merge: consumer-owned` 的 consumer 不在完成條件裡;它的升級 PR 在這裡
      // 開出、讀回。分支還沒被它的接收 workflow 推上來時,在期限內多看幾圈;期限到就照實回報,仍以完成結束。
      consumerOwnedFollowUpDeadline ??= Math.min(Date.now() + CONSUMER_OWNED_FOLLOW_UP_MS, deadline)
      const next = consumerOwnedFollowUp({
        outcomes: advanceConsumerOwnedUpgrades(observation, { dispatchedConsumers, openedConsumerPullRequests }),
        noWait,
        now: Date.now(),
        deadline: consumerOwnedFollowUpDeadline,
      })
      if (next === 'return') return report
      if (next === 'wait') sleep(5000)
      continue
    }

    if (incomplete.id === 'pr-checks') {
      // BL-281:讀不到 PR ≠ 沒有 PR —— 不推分支、不開 PR(0.1.0-beta.160 的 #188)。判斷只有一份:releasePullRequestAction。
      const pullRequestAction = releasePullRequestAction(observation)
      invariant(incomplete.status !== 'pr-unreadable' && pullRequestAction !== 'fail-closed', pullRequestUnreadableMessage(observation))
      // BL-530:這條分支的 PR 已合併、HEAD 又多了不在 main 上的 commit → 不推、不開新 PR,停下(exit 1)並指名;判定 = mergedBranchHeadVerdict。
      invariant(mergedBranchHeadVerdict(observation) !== 'merged-new-commits', mergedBranchNewCommitsMessage(observation))
      // R100:版號沒升 / 讀不到版號狀態 → 合併前就停(exit 1),不推、不開 PR、不等 CI。
      invariant(incomplete.status !== 'version-not-bumped' && incomplete.status !== 'version-unverified',
        `合併前版號檢查沒過(${incomplete.status}):${versionBumpMessage(observation.versionBump ?? {})}`)
      if (pullRequestAction === 'open') {
        run('git', buildBranchPushArgs(workflow, observation.branch))
        gh(buildPullRequestCreateArgs(workflow, observation.branch))
        continue
      }
      invariant(incomplete.status !== 'conflicting',
        `PR #${observation.pullRequest.number} 與 ${workflow.automation.defaultBranch} 衝突(mergeable_state: dirty)—— ` +
        `GitHub 建不出合併 ref,pull_request 的 CI **一次都不會觸發**,必過項會永遠是空的。` +
        `這不是「還在跑」,是結構上不會有結果。常見成因:前一個 PR 是 squash 合併,` +
        `同一條分支上的原始 commit 與 main 的 squash commit 內容相同但歷史分岔。` +
        `解法(不需要 force,不會改寫遠端歷史):把 ${workflow.automation.defaultBranch} 併進這條分支 —— ` +
        `git fetch origin && git merge origin/${workflow.automation.defaultBranch}(衝突處取分支這側),然後 push。`)
      if (observation.pullRequest.headRefOid !== observation.headSha) {
        run('git', buildBranchPushArgs(workflow, observation.branch))
        // 推完 head 還是對不上,而那個 PR 沒合併就關掉了 → 它講的是別份內容、也沒進 main,
        // 再推也不會把它的 head 換過來,必須另開一個 PR 給現在這份內容。
        // 已合併的 PR 走不到這裡(上面 BL-530 那一道先停):合併後同一條分支又多了 commit,那些 commit 屬於下一版,
        // 自動另開 PR = 同 chat 多 PR(AGENTS.md「# Git / release canonical」禁止;0.1.0-beta.164 的 #198)。
        if (observation.pullRequest.state !== 'OPEN') {
          gh(buildPullRequestCreateArgs(workflow, observation.branch))
        }
        continue
      }
      if (incomplete.status === 'failed') {
        // BL-585:沒有裁決的紅(安裝失敗 / 取消 / 逾時;儀器失效由 ci-instrument-rerun 判)先用重跑憑證重跑一次、等結果;
        // 有裁決的紅、或重跑不了(沒憑證 / 已重跑過 / 被拒)才停 —— note 指名原因與憑證檔,協調者不自己按重跑、不拿發版用的 token 去按
        const rerunPlan = planPullRequestCiRerun(workflow, observation.repository, observation.headSha)
        if (rerunPlan.note) console.log(`   ${rerunPlan.rerun ? '🔁' : rerunPlan.wait ? '⏳' : 'ℹ️ '} ${rerunPlan.note}`)
        if (rerunPlan.rerun || rerunPlan.wait) {
          if (noWait) return report
          sleep(15_000)
          continue
        }
        invariant(false, `PR #${observation.pullRequest.number} has failed checks${rerunPlan.note ? `(${rerunPlan.note})` : '(有裁決的紅:閘真的紅了)'}; remediate the same PR and rerun release:auto`)
      }
      // BL-340:合併前 exact head 一定要過合併前全套(不是約定;怎樣算過只住 scripts/lib/ci-full-suite.mjs,這裡只照它的判定停或等)。紅 / 讀不到 → 停;沒有 → 轉正式觸發合併前那一輪(每個 head 每次 release:auto 一次)並等。
      invariant(incomplete.status !== 'full-suite-red', `PR #${observation.pullRequest.number} 的 head ${observation.headSha} 沒過合併前全套(判定 scripts/lib/ci-full-suite.mjs:${observation.fullSuite?.detail ?? ''})—— 不合併;照 detail 修好(紅在 head 就推上去,紅在 main 的等價證據就讓 main 那一輪重新取得裁決)再跑 release:auto`)
      invariant(incomplete.status !== 'full-suite-unreadable', `讀不到 PR #${observation.pullRequest.number} 的 head ${observation.headSha} 有沒有過合併前全套(判定 scripts/lib/ci-full-suite.mjs:${observation.fullSuite?.detail ?? ''})—— 讀不到 ≠ 綠,不合併;GitHub API 恢復後重跑 release:auto`)
      if (incomplete.status === 'full-suite-missing' && !fullSuiteTriggered.has(observation.headSha)) {
        const early = stopBeforeFullRound(workflow, report.defenseHealth)
        if (early.stop) {
          console.log(JSON.stringify({
            status: 'FULL_SUITE_NOT_STARTED', headSha: observation.headSha,
            why: '合併那一步會停在 DEFENSE_ESCALATION_UNTRACKED,補了就要換 head:先清掉再開整輪',
            findings: early.findings.map(item => ({ key: item.key, detail: item.detail })),
            resume: DEFENSE_STOP_RESUME,
          }, null, 2))
          return report
        }
        fullSuiteTriggered.add(observation.headSha)
        const number = `${observation.pullRequest.number}`
        // 正式 PR 先轉回草稿再轉正式:ready_for_review 只在「草稿 → 正式」那一下觸發(ci.yml on.pull_request.types)
        if (observation.pullRequest.isDraft !== true) gh(['pr', 'ready', number, '--repo', observation.repository, '--undo'])
        gh(['pr', 'ready', number, '--repo', observation.repository])
        console.log(JSON.stringify({ status: 'FULL_SUITE_TRIGGERED', pullRequest: observation.pullRequest.number, headSha: observation.headSha, why: observation.fullSuite?.detail ?? null }, null, 2))
      }
      if (noWait) return report
      if (incomplete.status === 'full-suite-missing' || incomplete.status === 'full-suite-running') {
        sleep(30000)
        continue
      }
      if (observation.pullRequest.requiredChecks.length === 0) {
        sleep(2000)
        continue
      }
      gh(['pr', 'checks', `${observation.pullRequest.number}`, '--repo', observation.repository, '--required', '--watch', '--interval', '10'])
      continue
    }

    if (incomplete.id === 'merge') {
      invariant(observation.pullRequest, 'merge readback is incomplete and no current-branch PR was found')
      // BL-279(rule-placement.md「觸發層級」T3 + 規格 (5))+ BL-313 閉合:防線健康的每一項發現(排程連續 2 次沒綠、workflow_run 類從沒成功過、
      // 量不到、假紅、零捕獲、技能到期、該由人看、凍結名單變長、合回點趨勢、CI 時間餘裕)沒有未結待辦點名它的鍵 = 沒人在處理 —— 不合併。
      // 停點登記在 release-workflow.json 合併那一步的 stops(機器正本);判定 = defenseMergeStop(純函式,判定表在 test-defense-health.mjs)。
      const mergeStop = workflow.steps.find(step => step.id === 'merge')?.stops?.includes(DEFENSE_MERGE_STOP)
        ? defenseMergeStop(report.defenseHealth) : { stop: false, workflows: [] }
      if (mergeStop.stop) {
        console.log(JSON.stringify({
          status: 'DEFENSE_ESCALATION_UNTRACKED',
          workflows: mergeStop.workflows,
          findings: mergeStop.findings.map(item => ({ key: item.key, detail: item.detail })),
          resume: DEFENSE_STOP_RESUME,
        }, null, 2))
        return report
      }
      if (incomplete.status === 'awaiting-consent') {
        // BL-228:user 在 main 上說的「發版」先記成待綁定;讀到這份工作唯一的 PR 後在這裡綁(綁上 → 重新讀回再判)。
        if (!pendingConsentOutcome && readPendingReleaseConsent()) {
          pendingConsentOutcome = bindPendingConsentForObservation(workflow, observation)
          if (pendingConsentOutcome.bound) {
            console.log(JSON.stringify({ status: 'RELEASE_CONSENT_BOUND', pullRequest: observation.pullRequest.number, previewCommit: pendingConsentOutcome.receipt.consentedHeadSha, consentBase: pendingConsentOutcome.receipt.consentBase, previewStatusAt: pendingConsentOutcome.receipt.previewStatusAt }, null, 2))
            continue
          }
        }
        // 預覽階段:PR + Netlify deploy preview 已就緒,等 user 看過後在對話說「發版」(hook 自動記 receipt,
        // 或 `npm run release:consent -- --quote "<user 原話>" --session-id <user 說這句話的 session 編號>`)。不合併、不發布。
        const urls = previewUrls(workflow, observation)
        console.log(JSON.stringify({
          status: 'AWAITING_USER_RELEASE_CONSENT',
          pullRequest: observation.pullRequest.url || `https://github.com/${observation.repository}/pull/${observation.pullRequest.number}`,
          headSha: observation.pullRequest.headRefOid,
          preview: urls,
          resume: 'user 在對話說「發版」→ receipt 自動落地 → npm run release:auto',
          // BL-458:已有同意、但同意之後的改動還有 user 沒確認過的 → 逐項列名字(給 user 看那幾項的成品,確認後記進待辦的 seen 就不用再說一次)
          ...(observation.releaseConsentGaps?.length ? { consentNotCovering: observation.releaseConsentGaps } : {}),
          ...(pendingConsentOutcome && !pendingConsentOutcome.bound ? { pendingConsentNotBound: pendingConsentOutcome.reason } : {}),
          // BL-545:產品在等這一版、候選驗證也還缺 → 一起講(同意之後照樣停在 AWAITING_PRODUCT_CANDIDATE_VERIFICATION)
          ...(observation.productCandidate?.stop ? { productCandidateVerification: observation.productCandidate.reason } : {}),
          // user 在 session 專案(停在 main)說的「發版」記在那份 repo 的 receipt 目錄;在暫存副本跑 release:auto 要讀得到它。
          consentDir: consentDir(),
          ifConsentWasGivenInAnotherCheckout: '同意記在別的資料夾(例:session 專案停在 main)時,以 GOVERNANCE_RELEASE_CONSENT_DIR=<那份 repo>/.git/governance-runtime/release-consent 重跑 release:auto;開口要同意前在副本跑 release-self-audit.mjs record 也帶同一個開關,session 專案的結束前檢查才讀得到副本的紀錄(BL-330);防線健康的技能執行紀錄(/canonical-reviewer、/governance-health)也會一併讀那份(同一個 repo 才算,BL-479)',
          // hook 是 write-time 加速器,不是信任邊界:它若因為環境問題整組跳過(stderr 會有一行
          // `GOVERNANCE_WARNING: hooks skipped (fail-open)`),user 明明說了「發版」卻不會有 receipt。
          // 那個方向是安全的(沒 receipt = 不合併不發布),但**沉默會讓人以為自己沒說**。
          // 這裡把兩件事接起來,免得下一個人從「我說了啊」查到「原來 hook 沒跑」要繞一大圈。
          ifYouAlreadySaidIt: '若你剛剛確實說了「發版」卻還是停在這裡,看上一則 stderr 有沒有 `GOVERNANCE_WARNING: hooks skipped (fail-open)` —— 那代表 hook 整組被跳過、同意沒落地;再說一次「發版」即可,或請 agent 跑 npm run release:consent -- --quote "<你的原話>" --session-id <你說這句話的那個 session 編號>(會在那個 session 的紀錄裡依原話找你打的那一則,是你打的才記)。',
        }, null, 2))
        return report
      }
      if (incomplete.status === 'awaiting-product-verification') {
        // BL-545:產品在等這一版 → 先把候選(PR CI 的 release-candidate)給產品,產品照它發版要跑的檢查跑過、回報每一格結果,記成收據才合併。不合併、不發布。
        console.log(JSON.stringify({
          status: 'AWAITING_PRODUCT_CANDIDATE_VERIFICATION',
          pullRequest: observation.pullRequest.url || `https://github.com/${observation.repository}/pull/${observation.pullRequest.number}`,
          headSha: observation.pullRequest.headRefOid,
          state: observation.productCandidate?.state ?? null,
          reason: observation.productCandidate?.reason ?? null,
          consumers: (observation.productCandidate?.consumers ?? []).map(item => ({ repository: item.repository, ref: item.ref, problems: item.problems })),
          resume: '把這個 head 的 PR CI 打包的 release-candidate 給在等的產品,產品跑過回報每一格結果後 npm run release:candidate -- --run <id> --sha512 <hex> --result <格>=pass … --ref "<出處>" → npm run release:auto',
          receiptDir: productCandidateDir(workflow),
        }, null, 2))
        return report
      }
      // 公開前的禁用字檢查:只合併掃過而且過了的 head(pre-push 掃的;有人跳過它、或從 fork 來 → 在這裡停下)。讀不到 = 不算過。
      if (workflow.steps.find(step => step.id === 'merge')?.stops?.includes('public-text-unscanned') && observation.repository === PUBLIC_REPOSITORY) {
        const head = observation.pullRequest.headRefOid
        const scan = headVerdict(ghJson(['api', SCAN_RUNS_API], { allowFailure: true })?.workflow_runs ?? [], head)
        if (scan.state !== 'pass') {
          console.log(JSON.stringify({
            status: 'PUBLIC_TEXT_UNSCANNED', headSha: head, state: scan.state, run: scan.run?.html_url ?? null,
            resume: `node scripts/tools/public-push-check.mjs --head=${head} → 過了再 npm run release:auto;沒過就改掉命中的地方重推`,
          }, null, 2))
          return report
        }
      }
      // 讀觀察到現在隔了一段時間:合併前最後再看一次 user 有沒有收回
      const lastLook = settleConsentCandidates({ stopOnUnmeasured: true })
      if (lastLook.retracted.length) {
        for (const line of describeSettledConsent(lastLook)) console.error(`   (${line})`)
        // 收回的那種收據已標掉,繞回去就停在等同意;讀不到、等協調者判的收據沒有改,繞回去會再走到這裡 → 直接停下回報
        if (lastLook.retracted.every((item) => item.unmeasured || item.unruled)) return report
        continue
      }
      for (const line of describeMessagesAfterConsent()) console.error(line)
      gh([
        'pr', 'merge', `${observation.pullRequest.number}`, '--repo', observation.repository,
        '--squash', '--delete-branch', '--match-head-commit', observation.pullRequest.headRefOid,
      ])
      continue
    }

    if (incomplete.id === 'publish') {
      invariant(incomplete.status !== 'failed', `published GitHub Release ${observation.tag} is not immutable`)
      // BL-281 同族:release / tag / 發布 run 讀不到 ≠ 還沒發 —— 不建 tag、不派發布。
      invariant(incomplete.status !== 'unreadable', publishInputsUnreadableMessage(observation))
      // **合併之後、發布之前,要看 protected main 那一輪 CI**(2026-09-21 對抗稽核 blocker)。
      // 2026-09-23:這段原本排在「版號沒 bump」那道之後 —— 只合併不發版的 PR(#152)走到這裡先被
      // 「沒有東西可發」擋掉 exit 1,main 那一輪 CI 紅了(上游 npm 發版讓供應鏈閘的字串釘死失效,
      // 17:16Z 起每一條 CI 全紅)整整六個多小時沒人讀到,直到下一件事撞上去。讀回 main 的 CI 不依賴
      // 有沒有版本要發,所以搬到前面:合併完就先把 main 那一輪看完,紅了就先講紅。
      // 先前整條五步從來不看它:PR 綠 → 合併 → 直接發布,而 main 上那一輪可能紅。
      // beta.140 就是這樣發出去的(main CI 當時是 failure),等於「protected main + required CI」
      // 這道保護在**發布這一步**形同不存在 —— 合併之後才是真正出貨的那份程式碼。
      // 這道閘要看的是「保護 main 的那輪 CI」,**不含發布流程自己**。
      // 2026-09-21 實測:上面那次誤判在 main 舊 head 上建了錯 tag、派了 Release workflow,
      // 那一輪當然 failure —— 而它的 check-run 就掛在同一個 main commit 上,於是這道閘
      // 讀到 failed,印出「protected main 的 CI 是紅的」。**main 的 CI 其實是 success**,
      // 紅的是發布流程自己。一次失敗的發布會讓 main 永久「紅」、之後再也發不出去(自鎖),
      // 而且它指控的是一個不存在的問題 —— 比沉默更貴(M32 第四問同族)。
      const mainRows = protectedMainCiRows(workflow, observation.repository, observation.protectedMainSha)
      if (mainRows === null) {
        throw new Error(`讀不到 protected main(${String(observation.protectedMainSha).slice(0, 12)})的 check 證據 —— 沒有通過的證據不等於通過,不發布`)
      }
      const mainRollup = checkRollupStatus(mainRows)
      // 「被取消 / 逾時」與「真的失敗」是兩件事:前者代表**那一輪沒有裁決**(job 撞到
      // timeout-minutes 時 GitHub 就是回 cancelled),被測物並沒有壞。兩者都必須擋住發布
      //(沒有通過的證據不等於通過),但**講錯原因會把人送去修一個不存在的問題** ——
      // 2026-09-21 實測:main 的 CI 有一個瀏覽器 job 跑 15.2 分撞到 15 分預算被取消,
      // 13 個 job 全綠,而閘印的是「CI 是紅的…先修 main 再發」。
      if (mainRollup === 'failed') {
        // BL-121:沒有裁決(安裝階段失敗 / 被取消 / 逾時)且有專用重跑憑證 → 重跑失敗的 job 一次、回頭等 CI;
        // 其餘照下面兩道停下(note 先講清楚為什麼沒重跑)。
        const rerunPlan = planProtectedMainCiRerun(workflow, observation.repository, observation.protectedMainSha)
        if (rerunPlan.note) console.log(`   ${rerunPlan.rerun ? '🔁' : rerunPlan.wait ? '⏳' : 'ℹ️ '} ${rerunPlan.note}`)
        // BL-528:wait = 另一邊(ci-instrument-rerun)已重跑或還在判這一輪 → 等結果,不照紅停
        if (rerunPlan.rerun || rerunPlan.wait) {
          if (noWait) return report
          sleep(15_000)
          continue
        }
      }
      const redRows = mainRows.filter(rollupRowIsRed)
      const allAborted = redRows.length > 0 && redRows.every(rollupRowIsAborted)
      const names = redRows.map(row => row.name).filter(Boolean).join(' / ') || '(讀不出名稱)'
      invariant(mainRollup !== 'failed' || !allAborted,
        `protected main(${String(observation.protectedMainSha).slice(0, 12)})那一輪 CI **沒有裁決**` +
        `(被取消或逾時,不是失敗):${names}。main 並沒有壞 —— 要的是讓它重新取得裁決:` +
        `重跑那一輪 CI(需要 actions:write),或讓 main 前進一個 commit 觸發新的一輪。`)
      invariant(mainRollup !== 'failed',
        `protected main(${String(observation.protectedMainSha).slice(0, 12)})的 CI 是紅的,不得發布 —— ` +
        `合併之後那一輪才是真正要出貨的那份程式碼。先修 main 再發。(紅的項目:${names})`)
      // BL-578:main 的樹 = 某個 PR head 已驗過的樹 → 不等(main 那一輪照跑,發布後讀回);其餘照舊等
      const mainCiWait = mainRollup === 'pending' ? readMainCiWait(workflow, observation) : null
      if (mainCiWait && !mainCiWait.wait) {
        console.log(`   不等 protected main 的 CI(${String(observation.protectedMainSha).slice(0, 12)}):${mainCiWait.reason};main 那一輪照跑,發布後讀回`)
      } else if (mainRollup === 'pending') {
        if (noWait) return report
        console.log(`   等 protected main 的 CI 跑完(${String(observation.protectedMainSha).slice(0, 12)})${mainCiWait ? `;不能跳過:${mainCiWait.reason}` : ''}`)
        // BL-288:以前這裡是沒帶 PR 編號的 `gh pr checks --watch` —— shim 把 --repo 當 PR 編號、立刻失敗被 allowFailure 吞掉,
        // 等於沒等、馬上回圈頂重讀(空轉打 API)。回圈頂的 protectedMainCiRows 重讀 main 的 CI 執行紀錄
        // (actions/runs?head_sha;刻意不用 check-runs —— 上方 2026-09-21 那段:main 的 check-runs 會掛著發布流程自己失敗的那一輪),
        // 這裡只要等一下。
        sleep(15_000)
        continue
      }
      // 版號沒 bump:這個版號早就發布過,而 protected main 上有它不包含的內容。
      // 不是「等人」也不是「等 CI」,是工程上少做了一步,所以丟錯 fail closed(exit 1),
      // 不進 publish、不重發 immutable 版號。(排在 main CI 讀回之後 —— 見上方 2026-09-23 註)
      invariant(incomplete.status !== 'stale-version',
        `${observation.tag} 早就發布過(tag 指向 ${String(observation.tagCommitSha).slice(0, 12)}),` +
        `而 protected main 已經走到 ${String(observation.protectedMainSha).slice(0, 12)} —— ` +
        `版號沒 bump,沒有東西可發(main 那一輪 CI ${mainRollup === 'complete' ? '已讀回:綠' : '還在跑(同一棵樹已在 PR head 驗過)'})。先在內容 PR 裡 bump 版號` +
        `(改 packages/design-system/package.json 後跑 node scripts/generators/sync-version-to-all-manifests.mjs),` +
        `合併進 main,再跑 npm run release:auto。`)
      // 一份授權 = 一次 final release。第二次必須有 incident 證據,否則停下來要求批次做完再發。
      // 這一行就是先前缺的「執行面呼叫」—— 沒有它,canonical 的「最多一次」只是紙上的字。
      // 帳本記的是「送出了 mutation」,不是「真的發出去了」——這兩件事在被中斷、
      // 或 Release workflow 失敗時分開(2026-09-21 實測:帳本寫了 beta.141,
      // 而 GitHub 上沒有那個 release、npm 上也沒有)。若照帳本算,一次失敗的嘗試就
      // 燒掉一份授權,使用者得再說一次「發版」—— 正是 2026-09-20 要修掉的那件事。
      // 所以這裡把帳本的每一筆拿去**對線上實況**,只有真的存在 release 的才算一次發布。
      const alreadyReleased = consentReleaseLedger()
        .filter(v => v !== observation.version)
        .filter(v => releaseCountsAsPublished(observation.repository, `v${v}`))
      if (alreadyReleased.length) {
        authorizeDeepAuditPublish(workflow, {
          completedFinalReleases: alreadyReleased.length,
          incident: releaseIncidentFromEnv(),
          priorAdditionalReleaseIncidentIds: [],
        })
      }
      if (incomplete.status === 'running') {
        if (noWait) return report
        watchRun(observation.repository, observation.publishRun)
        continue
      }
      // 發布前最後一道:這一版的 provider lifecycle 鏈,必須接得上**某個 consumer 實際裝著**的那一版
      //(不是「線上最新已發布」—— 那個版本可能正是沒人裝得上的那個,見 lifecycleChainReachesAConsumer)。
      // 接不上就等於發一個沒有 consumer 裝得上的版本(2026-09-21 beta.142 的實況),
      // 而版本一旦發出去就是 immutable —— 只能再發一版來救,代價是一個永久燒掉的版號。
      const chain = lifecycleChainReachesAConsumer({
        declaredPreviousVersion: declaredPreviousReleaseVersion(),
        installedVersions: observation.consumers.map(target => ({
          repository: target.repository,
          version: installedConsumerVersion(target),
        })),
      })
      const installedText = (chain.installed || []).map(item => `${item.repository}=${item.version}`).join(' / ') || '(讀不到)'
      invariant(chain.ok !== false,
        `要發的 ${observation.version} 宣告它的前一版是 ${chain.declaredPreviousVersion},` +
        `但沒有任何 consumer 裝著那一版(實際安裝:${installedText})—— 鏈接不上,` +
        `升級交易會比對 immutableHeadSnapshot 與它手上那一版的 currentSnapshot 而失敗。` +
        `修法:重跑版號同步並把「consumer 真正裝著的那一版」傳進去 —— ` +
        `node scripts/generators/sync-version-to-all-manifests.mjs --last-published <那個版本>,` +
        `它會丟掉沒發成的尾端快照;然後把改動併進 main 再發。`)
      invariant(chain.ok !== null,
        `讀不到「這一版宣告的前一版」或「consumer 實際安裝的版本」` +
        `(宣告=${chain.declaredPreviousVersion}、安裝=${installedText})—— ` +
        `沒有相符的證據不等於相符,不發布。`)
      ensureImmutableReleases(observation.repository)
      const releaseCommitSha = observation.tagCommitSha || observation.protectedMainSha
      const versionAtReleaseCommit = packageVersionAtCommit(observation.repository, releaseCommitSha)
      if (versionAtReleaseCommit === null) {
        // 讀不到 ≠ 相符(M37 第八種形狀:「沒觀察到」不得當成「沒發生」)。
        throw new Error(`讀不到 ${releaseCommitSha.slice(0, 12)} 上的發布版號 —— 沒有相符的證據不等於相符,不建 tag、不發布`)
      }
      const publishPlan = buildPublishMutationPlan(workflow, {
        tag: observation.tag,
        protectedMainSha: observation.protectedMainSha,
        existingTagSha: observation.tagCommitSha,
        versionAtReleaseCommit,
        mainReleaseContent: observation.mainReleaseContent ?? null,
      })
      // BL-487:派送前記下「該 workflow、該 sha」最新那一輪 —— Release 與 Recover 同一個做法(以前只有 Release 那條排除派送前就有的 run,
      // Recover 傳 null → 同一個 main sha 上一輪已失敗的 Recover 被當成剛派出去的那一輪)。--no-wait 不等,不需要基準。
      const baselineRunId = noWait ? null : dispatchBaselineRunId(
        readLatestRun(observation.repository, publishPlan.watchWorkflowFile, publishPlan.watchSha),
        { workflowFile: publishPlan.watchWorkflowFile, sha: publishPlan.watchSha },
      )
      for (const operation of publishPlan.operations) gh(operation.args, { input: operation.input })
      // mutation 一送出就記帳:帶 --no-wait 時下面的 watchRun 不會執行,若等到那之後才記,
      // 版本已經發出去但帳本永遠是空的 = 閘永遠不會紅(2026-09-20 稽核 blocker)。
      recordConsentRelease(observation.version)
      flushReportHealth(pendingHealth)
      if (noWait) return report
      watchRun(observation.repository, waitForRun(observation.repository, publishPlan.watchWorkflowFile, publishPlan.watchSha, baselineRunId))
      continue
    }

    if (incomplete.id === 'readback' && incomplete.status.startsWith('session-folder-')) {
      // BL-542 第 1 點:npm / 全新專案都讀回了,剩 session 專案資料夾 —— behind 就照兩樹更新同步、讀回;其餘 fail closed(不算發版完成)
      invariant(incomplete.status === 'session-folder-behind', sessionFolderSyncMessage({ ...observation.sessionFolder, reason: observation.sessionFolder?.plan?.reason, locked: observation.sessionFolder?.plan?.locked }))
      const location = sessionFolderLocation()
      const { after, readTreeError } = syncSessionFolder({ ...location, publishedSha: observation.tagCommitSha, fetchFrom: run('git', ['rev-parse', '--show-toplevel']).stdout.trim() })
      invariant(after.plan.action === 'none',
        readTreeError ? `${sessionFolderSyncMessage({ ...after, reason: 'read-tree 失敗' })}(${readTreeError})` : sessionFolderSyncMessage({ ...after, reason: after.plan.reason, locked: after.plan.locked }))
      console.log(`   已同步 session 專案資料夾 ${location.folder} 到發布的 ${String(observation.tagCommitSha).slice(0, 12)}(HEAD = 發布的 commit、git status 0 行;BL-542)`)
      continue
    }

    if (incomplete.id === 'readback') {
      // BL-220:npm 讀得到 exact 版號之後,派「發布後的全新專案檢查」(每個版號一次;紅了 fail closed,不自動重派 ——
      // 重派由人或 agent 照訊息做,讀回取最新一次)。
      invariant(incomplete.status !== 'failed', publishedConsumerFailureMessage(workflow, observation))
      // BL-281 同族:run 清單讀不到 ≠ 還沒派 —— 不重派。派工只在「讀到了、確定沒有這一版的 run」時。
      invariant(incomplete.status !== 'unreadable', publishedConsumerUnreadableMessage(workflow, observation))
      const run = observation.publishedConsumer
      if (observation.npmPackages.every(item => item.exactVersion) && !run && observation.publishedConsumerReadState === 'read'
        && !dispatchedPublishedConsumers.has(observation.version)) {
        const dispatch = buildPublishedConsumerDispatch(workflow, observation.version)
        gh(dispatch.args, { input: dispatch.input })
        dispatchedPublishedConsumers.add(observation.version)
        console.log(`   已派發布後的全新專案檢查:npm 上的 ${observation.version}(${workflow.automation.publishedConsumerWorkflow.file})`)
      }
      if (noWait) return report
      if (run && publishedConsumerVerdict(run) === 'pending') {
        gh(['run', 'watch', `${run.databaseId}`, '--repo', observation.repository, '--interval', '15'], { allowFailure: true })
      } else {
        sleep(5000)
      }
      continue
    }

    // 退出升級鏈的版本(WITHDRAWN_RELEASES)不再送到任何 consumer:不鏡像到範本、不派工。範本若已退回它的前一版,
    // 也不會在下一版發布前被重新鏡像回退出的那一版(下一版發布時,鏈直接從前一版走到下一版)。
    const withdrawnCurrent = withdrawnRelease(observation.version)
    invariant(!withdrawnCurrent, `${observation.version} 已退出升級鏈(${withdrawnCurrent?.reason}),第 5 步不再把它送到任何 consumer;下一版發布時直接送下一版`)
    const desired = readJson(GITHUB_DESIRED_PATH)
    const releaseTags = listReleaseTags()
    // `merge: consumer-owned` 的 consumer 先派工 / 開 PR:排在前面,不被下面 template 的檢查監看卡住,
    // 它的接收 workflow 才有時間把分支推上來。這一段不合併、不丟錯(見 advanceConsumerOwnedUpgrades)。
    advanceConsumerOwnedUpgrades(observation, { dispatchedConsumers, openedConsumerPullRequests })
    for (const target of observation.consumers.filter(consumerBlocksRelease).filter(item => !item.exactVersion || item.checkReadback?.trusted !== true)) {
      invariant(
        !(target.exactVersion && target.checkReadback?.trusted !== true),
        `consumer ${target.repository} has the exact package version but lacks trusted release-check provenance: ${target.checkReadback?.reason || 'unknown reason'}`,
      )
      // 鏈(2026-09-30):consumer 能接的只有「它手上那一版的下一版」。少跳一版就先派中間那一版,
      // 該版 PR 合併、lock 讀回之後下一輪自然走到目前這一版。判斷在 nextConsumerVersion(純函式)。
      const installed = installedConsumerVersion(target)
      const chainVersion = nextConsumerVersion(installed, releaseTags, observation.version)
      // 手上是退出升級鏈的版本:跑升級交易的 consumer 接不上下一版 → 停下說明(範本鏡像例外,見 withdrawnInstalledRelease)
      const withdrawnInstalled = withdrawnInstalledRelease(installed, target.delivery)
      invariant(!withdrawnInstalled, `consumer ${target.repository}:${withdrawnInstalled ? withdrawnReleaseMessage(withdrawnInstalled, observation.version) : ''}`)
      const chainIsCurrent = chainVersion === observation.version
      const chainCommit = chainIsCurrent ? observation.releaseCommitSha : releaseCommitForTag(observation.repository, `v${chainVersion}`)
      // BL-288:升級 PR 讀不到 ≠ 沒有 —— fail closed(不開 PR、不派工)
      const chainLookup = chainIsCurrent
        ? { state: target.pullRequestReadState ?? (target.pullRequest ? 'found' : 'none'), pullRequest: target.pullRequest, detail: target.pullRequestReadDetail }
        : matchingConsumerPullRequest(target, chainVersion, chainCommit)
      invariant(chainLookup.state !== 'unreadable', chainIsCurrent ? (chainLookup.detail || consumerReadUnreadableMessage(target, '升級 PR', chainLookup)) : consumerReadUnreadableMessage(target, '升級 PR', chainLookup))
      const chainPullRequest = chainLookup.state === 'found' ? chainLookup.pullRequest : null
      const chainCheck = chainIsCurrent ? target.checkReadback : consumerCheckReadback(target, chainPullRequest, desired)
      const chainKey = `${target.repository}@${chainVersion}`
      if (!chainIsCurrent) {
        console.log(`   consumer ${target.repository} 手上是 ${installed || '(讀不到)'},先派鏈上的下一版 ${chainVersion}(${observation.version} 宣告的前一版接不上它)`)
      }
      if (chainPullRequest) {
        if (chainPullRequest.state === 'MERGED') {
          invariant(
            chainCheck?.trusted === true,
            `merged consumer PR lacks trusted release-check provenance: ${chainPullRequest.url}: ${chainCheck?.reason || 'unknown reason'}`,
          )
          continue
        }
        const checks = checkRollupStatus(chainPullRequest.requiredChecks)
        invariant(checks !== 'failed', `consumer PR failed checks: ${chainPullRequest.url}`)
        if (checks === 'pending') {
          if (!noWait) gh(['pr', 'checks', `${chainPullRequest.number}`, '--repo', target.repository, '--required', '--watch', '--interval', '10'])
          continue
        }
        invariant(
          chainCheck?.trusted === true,
          `consumer PR check provenance differs from SSOT: ${chainPullRequest.url}: ${chainCheck?.reason || 'unknown reason'}`,
        )
        gh([
          'pr', 'merge', `${chainPullRequest.number}`, '--repo', target.repository,
          '--squash', '--delete-branch', '--match-head-commit', chainPullRequest.headRefOid,
        ])
      } else {
        // 分支還沒被 sync workflow 推上來 → 先派工;已經推上來但還沒有 PR → 由本地 canonical
        // credential 開 PR(見 buildConsumerPullRequestCreateArgs 的註解:consumer workflow 用
        // 自家 GITHUB_TOKEN 開的 PR,GitHub 不讓它的 workflow 跑,出處鏈結構上湊不齊)。
        // 判斷本身在 consumerStepAction(純函式,判定表驗得到);這裡只負責執行。
        const branchRead = readConsumerAutomationBranch(target, chainVersion)
        const action = consumerStepAction({
          delivery: target.delivery,
          branchExists: branchRead.state === 'found',
          branchUnreadable: branchRead.state === 'unreadable',
          dispatched: dispatchedConsumers.has(chainKey),
          pullRequestOpened: openedConsumerPullRequests.has(chainKey),
        })
        invariant(action !== 'fail-closed', consumerReadUnreadableMessage(target, '升級分支', branchRead))
        if (action === 'create-pr') {
          gh(buildConsumerPullRequestCreateArgs(target, {
            version: chainVersion,
            commit: chainCommit,
          }).args)
          openedConsumerPullRequests.add(chainKey)
        } else if (action === 'dispatch') {
          dispatchConsumer(target, {
            version: chainVersion,
            tag: `v${chainVersion}`,
            commit: chainCommit,
          })
          dispatchedConsumers.add(chainKey)
        }
      }
    }
    if (noWait) return report
    sleep(5000)
  }
}

/** user 那一句原話:`--quote "<原話>"`,或 `--quote-stdin` 從標準輸入讀(hook 用:一則貼了長內容的訊息放參數會超過單一字串上限 128 KiB,整支起不來) */
function quoteOption(flags) {
  if (flags.includes('--quote-stdin')) return readFileSync(0, 'utf8')
  const at = flags.indexOf('--quote')
  return at >= 0 ? flags[at + 1] : undefined
}
function parseCli(argv) {
  const [command, ...flags] = argv
  invariant(['auto', 'status', 'consent', 'consent-rule', 'withdraw', 'candidate'].includes(command), 'Usage: release-orchestrator.mjs <auto|status|consent --quote "<user verbatim>" --session-id <session> [--prompt-id <id>]|consent-rule --quote-stdin --reason <理由> --by <誰>|withdraw|candidate --run <id> --sha512 <hex> --result <格>=pass|fail … --ref "<出處>" [--consumer <owner/repo>]> [--json] [--no-wait] [--full]')
  if (command === 'candidate') return parseCandidateFlags(flags)
  if (command === 'consent') {
    const quote = quoteOption(flags)
    invariant(quote, 'consent needs --quote "<user verbatim>"')
    const branchIndex = flags.indexOf('--branch')
    const sourceIndex = flags.indexOf('--source')
    // 2026-12-18:--prompt-id / --session-id = 這一則在對話紀錄裡的編號(hook 從 stdin 轉交);--transcript = 當下可讀的紀錄(hook 的快照)
    const valueOf = (flag) => { const at = flags.indexOf(flag); return at >= 0 && flags[at + 1] && !flags[at + 1].startsWith('--') ? flags[at + 1] : undefined }
    const promptId = valueOf('--prompt-id')
    const sessionId = valueOf('--session-id')
    return {
      command,
      quote,
      branch: branchIndex >= 0 ? flags[branchIndex + 1] : undefined,
      source: sourceIndex >= 0 ? flags[sourceIndex + 1] : undefined,
      prompt: promptId || sessionId ? { promptId: promptId ?? '', sessionId: sessionId ?? '' } : null,
      transcripts: [valueOf('--transcript')].filter(Boolean),
    }
  }
  if (command === 'consent-rule') {
    const valueOf = (flag) => { const at = flags.indexOf(flag); return at >= 0 && flags[at + 1] && !flags[at + 1].startsWith('--') ? flags[at + 1] : undefined }
    return { command, quote: quoteOption(flags)?.trim(), reason: valueOf('--reason'), by: valueOf('--by') }
  }
  if (command === 'withdraw') {
    // ③:hook 轉交這一則的編號與原話(撤回先搬到撤回紀錄,確定不是 user 打的才由 release:auto 還原);沒帶 → 照舊直接刪
    const valueOf = (flag) => { const at = flags.indexOf(flag); return at >= 0 && flags[at + 1] && !flags[at + 1].startsWith('--') ? flags[at + 1] : undefined }
    const promptId = valueOf('--prompt-id')
    const sessionId = valueOf('--session-id')
    return { command, quote: (flags.includes('--quote-stdin') ? quoteOption(flags) : valueOf('--quote')) ?? null, prompt: promptId || sessionId ? { promptId: promptId ?? '', sessionId: sessionId ?? '' } : null }
  }
  invariant(flags.every(flag => flag === '--json' || flag === '--no-wait' || flag === '--full'), 'unsupported release orchestrator option')
  invariant(command === 'auto' || !flags.includes('--no-wait'), '--no-wait is only valid with auto')
  invariant(command === 'status' || !flags.includes('--full'), '--full is only valid with status')
  return { command, json: flags.includes('--json'), noWait: flags.includes('--no-wait'), full: flags.includes('--full') }
}

/** `candidate` 的參數(純函式):--run 一個、--sha512 可多個、--result <格>=<pass|fail> 可多個、--ref 一個、--consumer / --artifact 選填。 */
export function parseCandidateFlags(flags) {
  const options = { command: 'candidate', runId: null, sha512: [], results: {}, ref: null, consumer: null }
  for (let index = 0; index < flags.length; index += 1) {
    const flag = flags[index]
    const value = flags[index + 1]
    invariant(['--run', '--sha512', '--result', '--record', '--ref', '--consumer'].includes(flag), `candidate 不認得 ${flag}(只有 --run / --sha512 / --result / --record / --ref / --consumer)`)
    invariant(typeof value === 'string' && !value.startsWith('--'), `${flag} 後面要接值`)
    index += 1
    if (flag === '--run') { invariant(/^\d+$/.test(value), `--run 要是數字(PR CI 的 run id),實得 ${value}`); options.runId = Number(value) }
    else if (flag === '--sha512') options.sha512.push(value)
    else if (flag === '--result') {
      const match = /^([A-Za-z0-9._-]+)=(.+)$/.exec(value)
      invariant(match, `--result 要寫成 <格>=pass|fail,實得 ${value}`)
      invariant(!Object.hasOwn(options.results, match[1]), `--result ${match[1]} 給了兩次`)
      options.results[match[1]] = match[2]
    } else if (flag === '--record') (options.records ??= []).push(value)
    else if (flag === '--ref') options.ref = value
    else options.consumer = value
  }
  invariant(options.runId, 'candidate 要 --run <PR CI run id>')
  return options
}

/** `npm run release:candidate`:讀回 GitHub 上那一輪 run 與它的 artifact,寫收據。--consumer 省略 = 帳本這一版只有一個產品在等時就是它。 */
function recordProductCandidate(options) {
  const workflow = loadReleaseWorkflow()
  const { repository } = workflow.automation
  const version = packageVersion(workflow)
  let consumer = options.consumer
  if (!consumer) {
    const awaiting = productAwaitingForVersion({ ledger: gitShowJson('HEAD', LEDGER_FILE), version, items: gitShowJson('HEAD', BACKLOG_FILE)?.items ?? null })
    invariant(awaiting.state === 'awaited' && awaiting.consumers.length === 1,
      `--consumer 省略時,帳本這一版(${version})要恰好寫一個在等的產品(現在:${awaiting.state};${awaiting.reason})—— 請寫 --consumer <owner/repo>`)
    consumer = awaiting.consumers[0].repository
  }
  const ciRun = ghJson(['api', `repos/${repository}/actions/runs/${options.runId}`])
  const artifacts = ghJson(['api', `repos/${repository}/actions/runs/${options.runId}/artifacts?per_page=100`])
  // --record = 產品附回的 verify-registry-install 輸出檔(原樣;G-30 (2)),讀檔原文交給收據寫入端解析
  const records = options.records ? options.records.map((path) => {
    invariant(existsSync(path), `--record ${path} 不存在`)
    return readFileSync(path, 'utf8')
  }) : null
  const receipt = writeProductCandidateReceipt({ workflow, version, consumer, ciRun, artifacts, sha512: options.sha512, results: options.results, ref: options.ref, records })
  console.log(JSON.stringify({ status: 'PRODUCT_CANDIDATE_RECORDED', receiptDir: productCandidateDir(workflow), ...receipt }, null, 2))
}

function main() {
  try {
    const options = parseCli(process.argv.slice(2))
    if (options.command === 'candidate') {
      recordProductCandidate(options)
    } else if (options.command === 'status') {
      const workflow = loadReleaseWorkflow()
      printReport(workflow, collectLiveObservation(workflow), options.json, { summarize: !options.full && !fullOutputRequested() })
    } else if (options.command === 'consent-rule') {
      console.log(`HOLD_RULING_RECORDED:${JSON.stringify(writeHoldRuling(options))}`)
    } else if (options.command === 'withdraw') {
      const removed = withdrawReleaseConsent({
        branch: run('git', ['branch', '--show-current'], { allowFailure: true }).stdout,
        headSha: run('git', ['rev-parse', 'HEAD^{commit}'], { allowFailure: true }).stdout,
        prompt: options.prompt,
        quote: options.quote,
      })
      console.log(JSON.stringify({ status: removed ? 'RELEASE_CONSENT_WITHDRAWN' : 'NO_RELEASE_CONSENT' }, null, 2))
    } else if (options.command === 'consent') {
      // 呼叫端(hook)知道目標 repo 的分支就傳進來;沒傳才從本 repo 推,推不出來就是 detached,
      // 那不是錯誤 —— v3 的判定不看分支。
      const branch = options.branch ?? run('git', ['branch', '--show-current'], { allowFailure: true }).stdout
      const headSha = run('git', ['rev-parse', 'HEAD^{commit}']).stdout
      // 2026-12-18 來源核對:hook 給了當下的紀錄快照 → 只讀快照(hook 是同步的,不在 user 每次說「發版」時多讀整份即時紀錄;
      // 那一筆當下本來就還沒寫進檔,見 consentPromptProvenance);agent 手動帶 --prompt-id / --session-id → 找本機紀錄。
      const provenanceLookup = options.transcripts.length ? (query) => consentPromptProvenance({ ...query, roots: [] }) : consentPromptProvenance
      const withPrompt = { prompt: options.prompt, transcripts: options.transcripts, provenanceLookup }
      if (branch === 'main') {
        // BL-228:main 上不知道 user 看的是哪條預覽 → 記待綁定,release:auto 讀到唯一 PR 時才綁。
        const pending = writePendingReleaseConsent({ quote: options.quote, source: options.source, mainHeadSha: headSha, ...withPrompt })
        console.log(JSON.stringify({ status: pending.candidate ? 'RELEASE_CONSENT_CANDIDATE' : 'RELEASE_CONSENT_PENDING', consentDir: consentDir(), ...pending }, null, 2))
        return
      }
      const receipt = writeReleaseConsent({ headSha, branch, quote: options.quote, source: options.source, ...withPrompt })
      console.log(JSON.stringify({ status: receipt.candidate ? 'RELEASE_CONSENT_CANDIDATE' : 'RELEASE_CONSENT_RECORDED', consentDir: consentDir(), ...receipt }, null, 2))
    } else {
      executeAutomaticRelease(options)
    }
  } catch (error) {
    if (error instanceof HumanBoundaryError) {
      console.error(JSON.stringify({ status: 'HUMAN_ONLY', boundary: error.boundary, action: error.message, resume: 'npm run release:auto' }, null, 2))
      process.exitCode = 3
      return
    }
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}

if (isDirectRun(import.meta.url)) main()
