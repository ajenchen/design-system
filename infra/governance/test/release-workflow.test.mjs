import assert from 'node:assert/strict'
import { RELEASE_SOURCE_PREFIX } from '../../../scripts/tools/release-source-coverage.mjs'
import { createHash } from 'node:crypto'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { inspect } from 'node:util'
import Ajv2020 from 'ajv/dist/2020.js'
import yaml from 'yaml'
import {
  flushReportHealth,
  reportHealthWaits,
  authorizeDeepAuditPublish,
  buildFiveStepStatus,
  SESSION_FOLDER_PLATFORM_LOCKED,
  readSessionFolderState,
  sessionFolderSyncPlan,
  sessionFolderSyncVerdict,
  syncSessionFolder,
  buildConsumerDispatch,
  buildBranchPushArgs,
  buildPublishedTemplatePullRequestCreateArgs,
  buildConsumerPullRequestCreateArgs,
  buildPublishMutationPlan,
  mainReleaseContentVersusTag,
  RECOVER_DISPATCH_EVENT,
  RECOVER_WORKFLOW_FILE,
  releaseContentDigest,
  filterOutPublishWorkflowRuns,
  guardingCiRuns,
  rollupRowIsRed,
  lifecycleChainReachesAConsumer,
  rollupRowIsAborted,
  classifyReleaseLookup,
  countsAsPublishedFromState,
  classifyScheduledMonitorRun,
  classifyScheduledMonitor,
  cronAddedOnDefaultBranch,
  curlGitHub,
  curlGitHubParallel,
  withGitHubReadBudget,
  gitHubRetryDelayMs,
  describeAge,
  formatScheduledMonitorLines,
  listScheduledWorkflows,
  nextCronFire,
  readScheduledMonitors,
  scheduleOverdue,
  scheduledMonitorsForReport,
  buildPullRequestLookupArgs,
  buildPullRequestCreateArgs,
  matchesConsumerPullRequest,
  selectPublishRun,
  automationBranchNamespace,
  dispatchBaselineRunId,
  isRunDispatchedAfter,
  readLatestRun,
  waitForRun,
  validateConsumerCheckProvenance,
  consentCoversHead,
  consumerStepAction,
  consumerOwnedStepAction,
  consumerOwnedUpgradeState,
  consumerOwnedFollowUp,
  summarizeConsumerOwnedUpgrades,
  formatConsumerOwnedUpgradeLines,
  consumerMergeMode,
  CONSUMER_OWNED_FOLLOW_UP_MS,
  consumerBlocksRelease,
  selectReleaseConsumers,
  nextConsumerVersion,
  productContentDigest,
  productChangeSinceBaseline,
  publishedBaselineRef,
  listReleaseTags,
  PRODUCT_VISIBLE,
  consentReleaseLedger,
  recordConsentRelease,
  writeReleaseConsent,
  releaseIncidentFromEnv,
  validateReleaseWorkflow,
  classifyVersionBump,
  CI_TIMEOUT_HEADROOM_THRESHOLD,
  ciJobTimeouts,
  ciTimeoutHeadroomForReport,
  classifyCiDurationTrend,
  classifyCiTimeoutHeadroom,
  formatCiTimeoutHeadroomLines,
  readCiTimeoutHeadroom,
  prHeadMerged,
  readVersionBump,
  versionBumpMessage,
  ACTIONS_RERUN_TOKEN_PATH,
  MAIN_CI_FAN_IN_STEP,
  MAIN_CI_ARTIFACT_TRANSFER_STEPS,
  MAIN_CI_INSTALL_STEP,
  decideMainCiRerun,
  mainCiJobLacksVerdict,
  planProtectedMainCiRerun,
  planPullRequestCiRerun,
  instrumentFailAwkProgram,
  logShowsOnlyInstrumentFail,
  mixedRedLogCandidates,
  CI_INSTRUMENT_RERUN_WORKFLOW_FILE,
  INSTRUMENT_RERUN_GRACE_MS,
  INSTRUMENT_RERUN_MAX_WAIT_MS,
  INSTRUMENT_RERUN_SKEW_MS,
  instrumentRerunPending,
  mainCiRerunInFlight,
  mainCiRerunPressable,
  protectedMainCiRows,
  shimCheckRows,
  readActionsRerunToken,
  GH_READ_ATTEMPTS,
  GH_READ_WAIT_MS,
  GH_SHIM_JSON_FIELDS,
  classifyPullRequestLookup,
  classifyReleaseViewRead,
  classifyRunListRead,
  classifyTagRefRead,
  ghShim,
  GITHUB_SQUASH_DEFAULT_COMMIT_CAP,
  SQUASH_MESSAGE_MAX_BYTES,
  withoutSkipMarkers,
  localCommitMessages,
  localCommitShas,
  npmChannelLagForReport,
  npmChannelLagLines,
  requiredWatchVerdict,
  lookupBranchPullRequest,
  publishInputsUnreadableMessage,
  pullRequestUnreadableMessage,
  releasePullRequestAction,
  mergedBranchHeadVerdict,
  mergedBranchNewCommitsMessage,
  retryUnreadable,
  selectPublishedConsumerRun,
} from '../../../scripts/tools/release-orchestrator.mjs'
import { MAIN_CI_FULL_SUITE_STEP, fullSuiteStepStatus, mainCiJobIsFanIn, mainCiWaitVerdict, readBaseCiEvidence, releaseMainCiRedVerdict, readFullSuiteState, readPreMergeSelection } from '../../../scripts/tools/release-orchestrator.mjs'
import { FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME, GITHUB_JOB_NAME_MAX_BYTES, JOBS_PER_PAGE, baseEvidenceVerdict, classifyFullSuite, expectedCiJobNames, fullSuiteNameExpression, readRunJobs, runIsFullSuiteGreen, skippableJobs } from '../../../scripts/lib/ci-full-suite.mjs'
import { escalateScheduledMonitors } from '../../../scripts/lib/defense-health.mjs'
import { scopeCondition as ciScopeCondition } from '../../../scripts/gates/static/ci-steps-for-changes.mjs'
import { loadGovernanceBuildGraph } from '../../../scripts/gates/static/governance-build-graph.mjs'
import {
  PRODUCT_CANDIDATE_MERGE_STOP,
  formatProductCandidateLines,
  formatReleaseNotesLengthLine,
  releaseNotesLengthState,
  normalizeSha512,
  parseCandidateFlags,
  productAwaitingForVersion,
  productCandidateCoverage,
  productCandidateReceiptProblems,
  readProductCandidateReceipts,
  writeProductCandidateReceipt,
} from '../../../scripts/tools/release-orchestrator.mjs'
import { MODE_IDS } from '../../../scripts/lib/registry-install-verification.mjs'
import { ranWherePermissionBitsBind } from '../../../scripts/lib/permission-bits.mjs'
import { productAwaitingProblems } from '../../../packages/design-system/tools/changes/ledger.mjs'

const GOVERNANCE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = resolve(GOVERNANCE_ROOT, '../..')
// BL-542 第 1 點:readback 完成另要 session 專案資料夾已同步;發布完成的夾具一律帶「已同步」(沒帶 = 讀不到 = 不算完成)
const SYNCED_SESSION_FOLDER = Object.freeze({ plan: Object.freeze({ action: 'none', reason: 'synced', locked: [] }) })
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const workflow = readJson(resolve(GOVERNANCE_ROOT, 'release-workflow.json'))
const schema = readJson(resolve(GOVERNANCE_ROOT, 'schemas/release-workflow.schema.json'))

// 對過對話紀錄、是 user 打的(consentProvenanceGate 認的那一種)—— 只驗綁定 / 記帳的格子用
const VERIFIED_CONSENT = Object.freeze({ source: 'hook-user-prompt', promptProvenance: Object.freeze({ status: 'user', reason: '測試夾具:對過紀錄' }) })

test('canonical release workflow validates and exposes exactly five AUTO steps', () => {
  const ajv = new Ajv2020({ allErrors: true, strict: true })
  const validate = ajv.compile(schema)
  assert.equal(validate(workflow), true, ajv.errorsText(validate.errors))
  assert.equal(validateReleaseWorkflow(workflow), workflow)
  assert.deepEqual(workflow.steps.map(step => step.id), ['pr-checks', 'merge', 'publish', 'readback', 'consumer'])
  assert.ok(workflow.steps.every(step => step.authority === 'AUTO'))
  // 2026-11-28 R100:合併前就判版號有沒有升(release-orchestrator.mjs classifyVersionBump;beta.152 到 publish 才判 stale-version 的錨)
  assert.deepEqual(workflow.steps[0].completion, ['required-ci-check-green', 'exact-head-full-ci-green', 'conversation-resolved', 'version-bumped-before-merge'])
  // 2026-09-02 user directive:合併前必有 user 對當前 PR head 的發版同意 receipt(預覽 → user 說「發版」→ 才合併)。
  assert.equal(workflow.steps[1].gate, 'user-release-consent')
  assert.equal(workflow.steps.filter(step => 'gate' in step).length, 1, 'only the merge step carries the human consent gate')
  assert.equal(workflow.releaseConsent.required, true)
  assert.equal(workflow.releaseConsent.gateBefore, 'merge')
  // 宣告值不做同義反覆斷言 —— 那只是把 JSON 抄一遍,SSOT 與實作漂移時照樣全綠
  //(2026-09-20 稽核實證:宣告 pull-request-head-sha、實作已換成內容指紋,三個互斥斷言同時綠)。
  // 改成:**宣告的語意必須與實作的行為一致**,漂移就紅。
  assert.equal(workflow.releaseConsent.binding, 'approved-preview-content-digest')
  // 夾具 = 對過紀錄、是 user 打的收據(0.1.0-beta.168 包 consentrel ⑤ 起沒有核對結果的收據一律不覆蓋;本段只驗綁定)
  const probe = { schemaVersion: 3, quote: '發版', productDigest: 'a'.repeat(64), branch: 'claude/當初那條', ...VERIFIED_CONSENT }
  assert.equal(consentCoversHead({ receipt: probe, branch: 'claude/另一條', headSha: 'f'.repeat(40), currentProductDigest: 'a'.repeat(64) }).ok,
    true, '宣告綁內容 → 實作就不得看分支')
  assert.equal(consentCoversHead({ receipt: probe, branch: 'claude/當初那條', headSha: 'f'.repeat(40), currentProductDigest: 'b'.repeat(64) }).ok,
    false, '宣告綁內容 → 內容變了就必須失效')
  assert.ok(workflow.releaseConsent.consentPhrases.includes('發版'))
})

test('decision authority has one ASK class, and its human-only list is exactly the one in AGENTS.md', () => {
  // 正本 = AGENTS.md#canonical-decision-authority「Human-only boundaries」那一句,JSON 是給發版流程讀的抄本(BL-940:抄本少了七項沒人知道)。
  // 逐項照那一句的順序對:那一句多一項、少一項、換順序,或 JSON 自己多寫一項,都要紅。
  // 句尾「以及上述產品決策」不進這份名單,它就是 ask 那一類。
  const sentence = /\*\*Human-only boundaries\*\*:僅 (.+?),以及上述產品決策。/u.exec(readFileSync(resolve(ROOT, 'AGENTS.md'), 'utf8'))?.[1]
  assert.ok(sentence, 'AGENTS.md 找不到「Human-only boundaries」那一句(改了寫法就把這裡一起改)')
  const idOf = {
    login: 'login',
    MFA: 'mfa',
    OAuth: 'oauth',
    owner: 'owner',
    billing: 'billing',
    '缺 credential reference': 'credential-reference',
    'plan 外付費': 'plan-external-spend',
    法律: 'legal',
    帳號: 'account',
    組織權限: 'organization-permission',
    商業承諾: 'business-commitment',
  }
  assert.deepEqual(workflow.decisionAuthority, {
    engineering: 'AUTO',
    ask: 'unresolved-product-ui-ux-ssot-choice',
    humanOnly: sentence.replace(/\([^)]*\)/gu, '').split(/[/／、]/u).map(word => idOf[word] ?? `AGENTS.md 的「${word}」在發版流程檔沒有對應`),
    resumeAfterHumanAction: 'AUTO',
  })
})

test('deep audit validates one candidate branch and permits only one final publish without incident evidence', () => {
  assert.deepEqual(authorizeDeepAuditPublish(workflow, { completedFinalReleases: 0 }), {
    authorization: 'final-release',
    releaseNumber: 1,
  })
  assert.throws(
    () => authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1 }),
    /requires incident evidence/,
  )
  const incident = {
    incidentId: 'SEC-2026-0082',
    failureClass: 'security-incident',
    publishedVersion: '1.2.3-beta.4',
    evidenceRef: 'github://ajenchen/design-system/security/SEC-2026-0082',
  }
  assert.deepEqual(authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1, incident }), {
    authorization: 'incident-release',
    incidentId: 'SEC-2026-0082',
  })
  assert.throws(
    () => authorizeDeepAuditPublish(workflow, {
      completedFinalReleases: 1,
      incident,
      priorAdditionalReleaseIncidentIds: ['SEC-2026-0082'],
    }),
    /already authorized/,
  )
  assert.throws(
    () => authorizeDeepAuditPublish(workflow, {
      completedFinalReleases: 1,
      incident: { ...incident, failureClass: 'ordinary-remediation' },
    }),
    /failureClass is not eligible/,
  )
})

test('legacy ceremonies cannot enter the standard release blocking graph', () => {
  const expected = new Map([
    ['candidate-freeze', 'retired'],
    ['external-activation', 'retired'],
    ['model-certification', 'non-blocking'],
    ['offline-signatures', 'retired'],
    ['72h-soak', 'retired'],
    ['fleet-promotion', 'retired'],
  ])
  assert.deepEqual(new Map(workflow.legacyMechanisms.map(item => [item.id, item.standardRelease])), expected)
  const blockingGraph = JSON.stringify(workflow.steps)
  for (const legacyId of expected.keys()) assert.equal(blockingGraph.includes(legacyId), false, `${legacyId} leaked into the five-step graph`)
  assert.doesNotMatch(blockingGraph, /preflight|attestation|candidate|signature|soak|promotion/i)
})

test('live readbacks alone support safe resume without local candidate receipts', () => {
  // 「發布完成」的真實形狀:tag 指向 protected main 的 head。原本這個 fixture 兩個欄位
  // 都沒給,於是它也能代表「版號沒 bump、tag 是別份內容的」那個假綠狀態 —— fixture
  // 不真實,判定表就測不到要測的事。
  const published = {
    onProtectedMain: true,
    pullRequest: null,
    releaseCommitSha: 'a'.repeat(40),
    tagCommitSha: 'a'.repeat(40),
    protectedMainSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' },
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    publishedConsumer: { databaseId: 7, status: 'completed', conclusion: 'success' },
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: true, checkReadback: { trusted: true } })),
  }
  const complete = buildFiveStepStatus(workflow, published)
  assert.deepEqual(complete.map(step => step.status), ['complete', 'complete', 'complete', 'complete', 'complete'])

  // 對照組(2026-09-21 beta.140 錨,M37 第十種形狀):同一份 observation,只把 protected main
  // 往前挪一個 commit —— 也就是「這個版號早就發布過,而 main 上有它不包含的內容」。
  // 修之前這裡五步全綠、release:auto exit 0,實際一個位元都沒發出去。
  const staleVersion = buildFiveStepStatus(workflow, { ...published, protectedMainSha: 'b'.repeat(40) })
  assert.deepEqual(
    staleVersion.map(step => step.status),
    ['complete', 'complete', 'stale-version', 'blocked', 'blocked'],
    '版號沒 bump 時 publish 必須紅,且不得讓 readback 因為「舊版號在 npm 上讀得到」跟著變綠',
  )
  // 另一面:tag 還沒建(版號剛 bump、還沒發)→ 不是 stale,是還沒做,要 ready 讓 runner 去發。
  const notYetPublished = buildFiveStepStatus(workflow, {
    ...published,
    tagCommitSha: null,
    release: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
  })
  assert.equal(notYetPublished[2].status, 'ready', '版號已 bump 但還沒發 → ready,不可誤判成 stale-version')

  // BL-474(0.1.0-beta.162 錨):main 走過 tag、但 main 要出貨的內容就是 tag 那一份(中間只改發版工具)→ 不是 stale-version,
  // 讀回與 consumer 照常走;出貨內容不同 → 照舊 stale-version;算不出指紋 → unreadable(不得當成相同,也不得報「版號沒升」)。
  const movedMain = { ...published, protectedMainSha: 'b'.repeat(40) }
  assert.deepEqual(buildFiveStepStatus(workflow, { ...movedMain, mainReleaseContent: 'same' }).map(step => step.status),
    ['complete', 'complete', 'complete', 'complete', 'complete'], 'main 只多了不出貨的改動 → 這個版號發布的就是 main 要出貨的內容')
  assert.deepEqual(buildFiveStepStatus(workflow, { ...movedMain, mainReleaseContent: 'different' }).map(step => step.status),
    ['complete', 'complete', 'stale-version', 'blocked', 'blocked'])
  assert.deepEqual(buildFiveStepStatus(workflow, { ...movedMain, mainReleaseContent: 'unreadable' }).map(step => step.status).slice(2, 4),
    ['unreadable', 'blocked'])
  // GitHub Release 還沒補建(npm 已發):出貨內容相同 → ready(runner 派 Recover),讀回擋著
  const recoverPending = buildFiveStepStatus(workflow, { ...movedMain, mainReleaseContent: 'same', release: null })
  assert.deepEqual(recoverPending.map(step => step.status).slice(2, 4), ['ready', 'blocked'])
  assert.equal(mainReleaseContentVersusTag({ tagDigest: 'x', mainDigest: 'x' }), 'same')
  assert.equal(mainReleaseContentVersusTag({ tagDigest: 'x', mainDigest: 'y' }), 'different')
  assert.equal(mainReleaseContentVersusTag({ tagDigest: 'x', mainDigest: null }), 'unreadable')
  assert.equal(mainReleaseContentVersusTag({}), 'unreadable')

  const beforeMergeObservation = {
    onProtectedMain: false,
    // headSha 是必要欄位,不是裝飾:pr-checks / merge 都要求「PR 帶的正是現在這個 head」。
    // 原本 fixture 沒給,於是它同時也代表「PR 講的是別份內容」那個假綠狀態。
    headSha: 'a'.repeat(40),
    // 2026-11-28 R100:合併前要讀得到「版號已升」,否則 pr-checks 是 version-unverified(讀不到 ≠ 通過)
    versionBump: classifyVersionBump({ version: '1.2.4', publishedState: false }),
    pullRequest: {
      state: 'OPEN',
      headRefOid: 'a'.repeat(40),
      requiredChecks: [{ bucket: 'pass', state: 'SUCCESS' }],
      statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'FAILURE' }],
    },
    release: null,
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  }
  const awaitingConsent = buildFiveStepStatus(workflow, { ...beforeMergeObservation, releaseConsent: null })
  assert.deepEqual(
    awaitingConsent.map(step => step.status),
    ['complete', 'awaiting-consent', 'pending', 'blocked', 'blocked'],
    'green required checks alone must stop at the preview stage until the user says 發版 for this PR head',
  )
  const beforeMerge = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  assert.deepEqual(
    beforeMerge.map(step => step.status),
    ['complete', 'pending', 'pending', 'blocked', 'blocked'],
    'only required checks gate the five-step release; optional statuses cannot block it',
  )

  // 對照組(2026-09-21 錨,M37 第十一種形狀):PR 已合併,然後在**同一條分支**上又疊了一個
  // commit。修之前 pr-checks 讀那個已合併 PR 的綠燈報 complete、merge 讀 state==='MERGED'
  // 也報 complete —— 於是 publish 在 main 的舊 head 上建了錯 tag。
  const mergedThenMoreCommits = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    headSha: 'c'.repeat(40),
    pullRequest: { ...beforeMergeObservation.pullRequest, state: 'MERGED' },
    releaseConsent: { headSha: 'c'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  // BL-530(2026-12-15):這一格原本是 stale-head(runner 推分支並另開 PR);0.1.0-beta.164 的 #198 證明那是同 chat 多 PR,
  // 改成自己的狀態 merged-new-commits(runner 停下、不推不開)。merge 不得報 complete 這一半不變。
  assert.deepEqual(
    mergedThenMoreCommits.map(step => step.status),
    ['merged-new-commits', 'pending', 'pending', 'blocked', 'blocked'],
    '已合併的 PR 帶的是別份內容 → pr-checks 必須 merged-new-commits(不推、不開新 PR),merge 不得報 complete',
  )
  // 另一面:同一個已合併的 PR,head 就是現在這個 head → 這份內容確實在 main 上,merge 該 complete。
  const properlyMerged = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    pullRequest: { ...beforeMergeObservation.pullRequest, state: 'MERGED' },
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  assert.equal(properlyMerged[1].status, 'complete', 'PR head 等於現在的 head → merge 真的完成了')

  // 對照組(2026-09-21 第七個位置,就在修前六個的那次跑裡發作):PR 與 main 衝突時
  // GitHub 建不出合併 ref,pull_request 的 CI 一次都不會觸發 → 必過項永遠是空清單 →
  // `checkRollupStatus([])` 回 'pending' → runner 每兩秒重試、永不收斂。實測空轉十幾分鐘。
  // 「還沒有結果」與「結構上不會有結果」必須分成兩種狀態。
  const conflicting = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    pullRequest: { ...beforeMergeObservation.pullRequest, requiredChecks: [], mergeable: 'CONFLICTING' },
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  assert.equal(conflicting[0].status, 'conflicting', '衝突時必須是自己的狀態,不得混進「還在跑」')
  // 另一面 1:同樣零筆必過項,但**沒有**衝突 → 那才是真的「還在跑」,不可誤報衝突
  const genuinelyPending = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    pullRequest: { ...beforeMergeObservation.pullRequest, requiredChecks: [], mergeable: 'MERGEABLE' },
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  assert.equal(genuinelyPending[0].status, 'pending', '零筆但沒衝突 = 真的還在跑')
  // 另一面 2:衝突但必過項**已經紅** → 要報 failed(真警報優先,不得被衝突狀態蓋掉)
  const conflictingAndRed = buildFiveStepStatus(workflow, {
    ...beforeMergeObservation,
    pullRequest: {
      ...beforeMergeObservation.pullRequest,
      requiredChecks: [{ bucket: 'fail', state: 'FAILURE' }],
      mergeable: 'CONFLICTING',
    },
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  })
  assert.equal(conflictingAndRed[0].status, 'failed', '真的紅燈不得被衝突狀態蓋掉')

  const retryAfterFailure = buildFiveStepStatus(workflow, {
    onProtectedMain: true,
    pullRequest: null,
    release: null,
    publishRun: { status: 'completed', conclusion: 'failure' },
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  })
  assert.equal(retryAfterFailure[2].status, 'ready', 'a failed attempt must remain automatically retryable')

  const draft = buildFiveStepStatus(workflow, {
    onProtectedMain: true,
    pullRequest: null,
    releaseCommitSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: true, isImmutable: false, publishedAt: null },
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: true })),
  })
  assert.deepEqual(draft.map(step => step.status), ['complete', 'complete', 'ready', 'blocked', 'blocked'])
})

test('BL-220:readback 缺「npm 上這一版的全新專案檢查」證據 = 未完成;紅了 = failed(fail closed),不得宣稱完成', async () => {
  const orchestrator = await import('../../../scripts/tools/release-orchestrator.mjs')
  // user 2026-12-04:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」
  const readbackStep = workflow.steps.find(step => step.id === 'readback')
  assert.ok(readbackStep.completion.includes('npm-exact-version-fresh-consumer'), 'readback 的完成條件必須含發布後的全新專案檢查')
  const { file, runNamePrefix } = workflow.automation.publishedConsumerWorkflow
  const workflowSource = readFileSync(resolve(ROOT, '.github/workflows', file), 'utf8')
  assert.match(workflowSource, /^run-name: Verify published consumer \$\{\{ inputs\.version \|\| github\.event\.client_payload\.version \|\| 'newest \(scheduled\)' \}\}$/m,
    'workflow 的 run-name 必須是 runNamePrefix + 版號,orchestrator 才認得出哪一次是這一版的')
  assert.equal(runNamePrefix, 'Verify published consumer ')
  assert.match(workflowSource, new RegExp(`types: \\[${orchestrator.PUBLISHED_CONSUMER_DISPATCH_EVENT}\\]`), 'orchestrator 派的 repository_dispatch 事件必須接得到')
  assert.match(workflowSource, /verify-fresh-consumer-from-packed-release\.mjs --published="\$REQUESTED_VERSION"/, 'workflow 必須跑同一支腳本的 --published 模式')
  assert.match(workflowSource, /schedule:\n\s+- cron: /, '每天排程對最新發布版跑')
  assert.match(workflowSource, /if: failure\(\) && github\.event_name == 'schedule'[\s\S]*issues: write[\s\S]*gh issue create/, '排程紅了要開 issue')

  const base = {
    onProtectedMain: true,
    pullRequest: null,
    releaseCommitSha: 'a'.repeat(40),
    tagCommitSha: 'a'.repeat(40),
    protectedMainSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' },
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: true, checkReadback: { trusted: true } })),
  }
  const statuses = (publishedConsumer) => buildFiveStepStatus(workflow, { ...base, publishedConsumer }).map(step => step.status)
  // 綠面:那一次 run completed + success → readback 與 consumer 完成
  assert.deepEqual(statuses({ databaseId: 9, status: 'completed', conclusion: 'success' }), ['complete', 'complete', 'complete', 'complete', 'complete'])
  // 紅面:證據缺(沒派)/ 在跑 → pending;紅了 → failed;下游一律 blocked —— 修前這三格都是 complete(只看 npm 讀得到)
  assert.deepEqual(statuses(null), ['complete', 'complete', 'complete', 'pending', 'blocked'])
  assert.deepEqual(statuses({ databaseId: 9, status: 'in_progress', conclusion: '' }), ['complete', 'complete', 'complete', 'pending', 'blocked'])
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'startup_failure', '']) {
    assert.deepEqual(statuses({ databaseId: 9, status: 'completed', conclusion }), ['complete', 'complete', 'complete', 'failed', 'blocked'], `conclusion=${conclusion || '(空)'}`)
  }
  // npm 還讀不到 exact 版號時,舊的紅 run 不判 failed(先等 npm 讀回)
  assert.equal(buildFiveStepStatus(workflow, { ...base, npmPackages: base.npmPackages.map(item => ({ ...item, exactVersion: false })), publishedConsumer: { status: 'completed', conclusion: 'failure' } })[3].status, 'pending')

  // 哪一次 run 算這一版的:run-name 恰為 prefix+版號、派工事件、protected main;取最新一次
  const pick = (rows) => orchestrator.selectPublishedConsumerRun(rows, { version: '1.2.3', runNamePrefix, defaultBranch: 'main' })
  const row = (over) => ({ databaseId: 1, displayTitle: 'Verify published consumer 1.2.3', event: 'repository_dispatch', headBranch: 'main', status: 'completed', conclusion: 'success', ...over })
  assert.equal(pick([row({})]).databaseId, 1)
  assert.equal(pick([row({ displayTitle: 'Verify published consumer 1.2.30' })]), null, '別的版號(前綴相同)不算')
  assert.equal(pick([row({ displayTitle: 'Verify published consumer newest (scheduled)', event: 'schedule' })]), null, '排程那種不綁版號,不算')
  assert.equal(pick([row({ headBranch: 'feature' })]), null, '不是 protected main 上的 workflow 檔,不算')
  assert.equal(pick([row({ event: 'push' })]), null)
  assert.equal(pick([row({ databaseId: 1, conclusion: 'failure' }), row({ databaseId: 2, event: 'workflow_dispatch' })]).databaseId, 2, '重派之後取最新一次')
  assert.equal(pick(null), null)

  // 派工的形狀:repository_dispatch(與發布派工同一種憑證能力)、只收 exact 版號
  const dispatch = orchestrator.buildPublishedConsumerDispatch(workflow, '1.2.3-beta.4')
  assert.deepEqual(dispatch.args, ['api', '--method', 'POST', `repos/${workflow.automation.repository}/dispatches`, '--input', '-'])
  assert.deepEqual(JSON.parse(dispatch.input), { event_type: 'verify-published-consumer', client_payload: { version: '1.2.3-beta.4' } })
  assert.throws(() => orchestrator.buildPublishedConsumerDispatch(workflow, '^1.2.3'), /exact version/)

  // 設定層:拿掉完成條件或執行面宣告 → validateReleaseWorkflow 擋(兩面)
  const withoutCondition = structuredClone(workflow)
  withoutCondition.steps.find(step => step.id === 'readback').completion = ['github-release-readback', 'github-release-immutable', 'npm-exact-version-readback']
  assert.throws(() => validateReleaseWorkflow(withoutCondition), /npm-exact-version-fresh-consumer/)
  const withoutWorkflow = structuredClone(workflow)
  delete withoutWorkflow.automation.publishedConsumerWorkflow
  assert.throws(() => validateReleaseWorkflow(withoutWorkflow), /publishedConsumerWorkflow/)

  // runner 真的消費判定:failed → 丟錯印原因;沒有 run → 派工
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const readbackBlock = src.slice(src.indexOf("if (incomplete.id === 'readback')"), src.indexOf('const desired = readJson(GITHUB_DESIRED_PATH)', src.indexOf("if (incomplete.id === 'readback')")))
  assert.match(readbackBlock, /invariant\(incomplete\.status !== 'failed', publishedConsumerFailureMessage\(workflow, observation\)\)/)
  assert.match(readbackBlock, /buildPublishedConsumerDispatch\(workflow, observation\.version\)/)
  assert.match(orchestrator.publishedConsumerFailureMessage(workflow, { ...base, version: '1.2.3', repository: 'ajenchen/design-system', publishedConsumer: { url: 'https://example.invalid/run/9' } }),
    /readback 未完成[\s\S]*https:\/\/example\.invalid\/run\/9[\s\S]*not-propagated[\s\S]*broken/)

  // 執行面(scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --published)的判定:「還沒傳播到」與「裝了但壞」分清楚
  const verifier = await import('../../../scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs')
  const targets = ['@qijenchen/design-system@1.2.3', '@qijenchen/governance@1.2.3']
  assert.equal(verifier.classifyNpmFetchFailure('npm error code ETARGET\nnpm error notarget No matching version found for @qijenchen/design-system@1.2.3.', targets), 'not-propagated')
  assert.equal(verifier.classifyNpmFetchFailure("npm error code E404\nnpm error 404 '@qijenchen/governance@1.2.3' could not be found", targets), 'not-propagated')
  assert.equal(verifier.classifyNpmFetchFailure('npm error code ETARGET\nNo matching version found for @tanstack/virtual-core@3.19.17.', targets), 'other',
    '別的套件 ETARGET(2026-12-03 上游空窗)是下游當下真的裝不起來,不是我們這一版還沒傳播到')
  assert.equal(verifier.classifyNpmFetchFailure('npm error code EINTEGRITY @qijenchen/design-system@1.2.3', targets), 'other')
  assert.equal(verifier.isNetworkFailure('❌ provider-neutral governance setup failed:getaddrinfo ENOTFOUND registry.npmjs.org\n❌ complete workspace setup failed:GOV-WORKSPACE-SETUP-002:role-specific governance setup failed:Command failed'), true,
    '2026-12-04 本機沙箱實測的輸出:連不上網路 = 儀器失效,不是壞')
  assert.equal(verifier.isNetworkFailure('blocked:not-in-allowlist:https://github.com/advisories/GHSA-xm6h-2993-3ch9(high <8.0.0)'), false)
  // 每日排程對「最新發布的那一版」:latest / beta 通道較新者(BL-508 之前預發布只掛 beta:2026-12-04 實測 latest=0.1.0-beta.96、beta=0.1.0-beta.159;之後 beta 由發布後另移,沒跟上時落後)
  assert.equal(verifier.newestFromDistTags('{"latest":"0.1.0-beta.96","beta":"0.1.0-beta.159"}'), '0.1.0-beta.159')
  assert.equal(verifier.newestFromDistTags('{"latest":"0.1.0-beta.167","beta":"0.1.0-beta.166"}'), '0.1.0-beta.167')
  assert.equal(verifier.newestFromDistTags('{"latest":"1.0.0","beta":"1.0.0-beta.3"}'), '1.0.0')
  assert.equal(verifier.newestFromDistTags('{"latest":"^1"}'), null)
  assert.equal(verifier.newestFromDistTags('not json'), null)
  // 對照組 (a)(0.1.0-beta.166 以前發布後讀回另跑的 (f);0.1.0-beta.167 起只留共用驗證那一支,BL-559):拿現在放行的豁免列(exposure-0、有原話且還沒到期的 accepted-risk);到期 / 沒原話的本來就擋,不算;
  // 拿掉之後原始碼少的正好是那幾列。日期相對「現在」推導(M37 第九形:寫死的 2026-12-04 / 2026-12-16 會讓下面「本 commit 的副本」
  // 那格量的是過去某天、不是發布後對照組 (f) 真正會用的今天);下一行守住夾具時間窗與時鐘的關係。
  const dayOffset = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const today = dayOffset(0)
  const [future, past] = [dayOffset(12), dayOffset(-3)]
  assert.ok(past < today && today < future && Math.abs(Date.parse(`${today}T12:00:00Z`) - Date.now()) <= 43_200_000, '夾具時間窗必須相對現在:past < today < future、today 是今天')
  const quote = '確保不影響下游安裝就照你建議'
  const rows = verifier.selectAdvisoryControlRows([
    { source: 1, url: 'https://github.com/advisories/GHSA-aaaa', disposition: 'accepted-risk', expiresOn: future, userQuote: quote },
    { source: 2, url: 'https://github.com/advisories/GHSA-bbbb', disposition: 'accepted-risk', expiresOn: past, userQuote: quote },
    { source: 3, url: 'https://github.com/advisories/GHSA-cccc', disposition: 'exposure-0' },
    { source: 4, url: 'https://github.com/advisories/GHSA-dddd', disposition: 'accepted-risk', expiresOn: future, userQuote: '' },
    { source: 5, url: 'https://github.com/advisories/GHSA-eeee', disposition: 'unknown' },
  ], today)
  assert.deepEqual(rows.map(row => row.source), [1, 3])
  // 0.1.0-beta.160 規格核對第二輪 N13:accepted-risk 全部到期改判 exposure-0(或修補層升版後移出)那天,副本一列 accepted-risk 都沒有。
  // 以前對照組 (f) 就做不出來 → 儀器失效 → readback 永遠 failed、每日排程永遠紅(擋住的是發版,不是壞掉的套件)。
  const afterExpiry = verifier.selectAdvisoryControlRows([
    { source: 2, url: 'https://github.com/advisories/GHSA-bbbb', disposition: 'accepted-risk', expiresOn: today, userQuote: quote },
    { source: 3, url: 'https://github.com/advisories/GHSA-cccc', disposition: 'exposure-0' },
  ], dayOffset(1))
  assert.deepEqual(afterExpiry.map(row => row.source), [3], 'accepted-risk 全部到期、只剩 exposure-0 時,對照組 (f) 仍做得出來')
  assert.deepEqual(verifier.selectAdvisoryControlRows([], today), [], '一列豁免都沒有 = 做不出來(呼叫端以儀器失效報)')
  const libText = readFileSync(resolve(ROOT, 'scripts/lib/governance-dependency-bootstrap.mjs'), 'utf8')
  const lib = await import('../../../scripts/lib/governance-dependency-bootstrap.mjs')
  const live = verifier.selectAdvisoryControlRows(lib.TAR_ADVISORY_DISPOSITIONS, today)
  assert.ok(live.length > 0, '本 commit 的消費端副本有放行中的豁免列(沒有就做不出對照組 (f),腳本以儀器失效報)')
  const stripped = verifier.withoutDispositionRows(libText, live)
  for (const row of live) assert.ok(libText.includes(`url: '${row.url}'`) && !stripped.includes(`url: '${row.url}'`), row.url)
  assert.equal(libText.split('Object.freeze({ source: ').length - stripped.split('Object.freeze({ source: ').length, live.length, '只拿掉那幾列,不動別的')
  assert.throws(() => verifier.withoutDispositionRows(libText, [{ source: 9, url: 'https://github.com/advisories/GHSA-none' }]), /找不到那一列的寫法/)
})

test('BL-197:發布前的下游升級實證裝的是本 commit 打包的候選(--upgrade-dry-run),合併前必跑', async () => {
  const verifier = await import('../../../scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs')
  // base = npm 上比候選舊的最新一版(升級逐版);候選已在 npm 上(main 發布後重跑)也只取更舊的那一版
  const published = JSON.stringify(['0.1.0-beta.96', '0.1.0-beta.158', '0.1.0-beta.159', '0.1.0-beta.160'])
  assert.equal(verifier.previousPublishedVersion(published, '0.1.0-beta.160'), '0.1.0-beta.159')
  assert.equal(verifier.previousPublishedVersion(published, '0.1.0-beta.161'), '0.1.0-beta.160')
  assert.equal(verifier.previousPublishedVersion(JSON.stringify(['0.1.0-beta.9', '0.1.0-beta.10']), '0.1.0-beta.11'), '0.1.0-beta.10', '預發布號逐段比數字,不是字串比')
  assert.equal(verifier.previousPublishedVersion(JSON.stringify(['0.1.0-beta.160']), '0.1.0-beta.160'), null, '沒有更舊的 = 沒有 base(呼叫端以儀器失效報)')
  assert.equal(verifier.previousPublishedVersion('"0.1.0-beta.1"', '0.1.0-beta.2'), '0.1.0-beta.1', 'npm view 只有一版時輸出字串')
  assert.equal(verifier.previousPublishedVersion('not json', '0.1.0-beta.2'), null)
  // 退出升級鏈的 0.1.0-beta.164(WITHDRAWN_RELEASES):165 的升級回合 base 是它綁的 163,不是 npm 上較新的 164;對照組 164 自己的 base 照舊是 163
  const withdrawnChain = JSON.stringify(['0.1.0-beta.162', '0.1.0-beta.163', '0.1.0-beta.164', '0.1.0-beta.165'])
  assert.equal(verifier.previousPublishedVersion(withdrawnChain, '0.1.0-beta.165'), '0.1.0-beta.163', '跳過退出的 164')
  assert.equal(verifier.previousPublishedVersion(withdrawnChain, '0.1.0-beta.164'), '0.1.0-beta.163')
  assert.equal(verifier.previousPublishedVersion(withdrawnChain, '0.1.0-beta.166'), '0.1.0-beta.165')
  // 結論必須證明裝進去的是本 commit 打包的位元組:integrity 是 npm 上同版號那一份(或任何別的位元組)= 不算數
  const packed = [
    { name: '@qijenchen/design-system', version: '0.1.0-beta.160', integrity: 'sha512-packedDS' },
    { name: '@qijenchen/storybook-config', version: '0.1.0-beta.160', integrity: 'sha512-packedSB' },
    { name: '@qijenchen/governance', version: '0.1.0-beta.160', integrity: 'sha512-packedGOV' },
  ]
  const result = {
    dryRun: 'dependency-audit',
    baseFindings: 2, candidateFindings: 1, candidateCritical: 0,
    version: '0.1.0-beta.160',
    packages: [
      { name: '@qijenchen/design-system', version: '0.1.0-beta.160', integrity: 'sha512-packedDS' },
      { name: '@qijenchen/storybook-config', version: '0.1.0-beta.160', integrity: 'sha512-packedSB' },
    ],
  }
  const context = { candidate: '0.1.0-beta.160', packed }
  assert.deepEqual(verifier.upgradeDryRunProblems(result, context), [])
  const check = (patch) => verifier.upgradeDryRunProblems({ ...result, ...patch }, context)
  assert.deepEqual(check({ baseFindings: 0, candidateFindings: 0 }), [])
  assert.match(check({ candidateCritical: 1 }).join(), /候選 critical 1/)
  for (const patch of [{ baseFindings: null }, { candidateFindings: -1 }, { candidateCritical: undefined },
    { candidateCritical: '0' }, { candidateCritical: 0.5 }, { candidateCritical: 2 }]) {
    assert.match(check(patch).join(), /計數/)
  }
  assert.match(check({ packages: {} }).join(), /重建鎖檔沒有/)
  assert.match(check({ packages: [...result.packages, result.packages[0]] }).join(), /重複列出/)
  const registryBytes = { ...result, packages: [{ ...result.packages[0], integrity: 'sha512-registryDS' }, result.packages[1]] }
  assert.match(verifier.upgradeDryRunProblems(registryBytes, context).join('\n'), /@qijenchen\/design-system.*不是本 commit 打包的位元組/)
  assert.match(verifier.upgradeDryRunProblems({ ...result, dryRun: undefined }, context).join('\n'), /沒有停在差集那一步/)
  assert.match(verifier.upgradeDryRunProblems({ ...result, version: '0.1.0-beta.159' }, context).join('\n'), /目標版號/)
  assert.match(verifier.upgradeDryRunProblems({ ...result, packages: [result.packages[0]] }, context).join('\n'), /沒有 @qijenchen\/storybook-config/)
  assert.deepEqual(verifier.upgradeDryRunProblems(null, context), ['升級 dry-run 沒有回傳結論'])

  // 誰呼叫它:合併前必過的 verify-fresh-consumer job(接在 verify fan-in)。0.1.0-beta.164(BL-514 / BL-516)起是共用安裝驗證的 matrix:
  // 每種模式 × 全新 / 升級 各一格、各自一個 check run,每格的結束碼就是共用驗證的結束碼(set -euo pipefail、呼叫是最後一行),
  // fail-fast 關 —— 任何一個模式的任何一回合紅,那一格紅、fan-in 紅;升級回合(交易本身)每個模式都跑。
  const ci = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8')
  const job = ci.slice(ci.indexOf('\n  verify-fresh-consumer:\n'), ci.indexOf('\n  hooks-linux:\n'))
  const { MODE_IDS, ROUNDS } = await import('../../../scripts/lib/registry-install-verification.mjs')
  const rawJob = yaml.parse(ci).jobs['verify-fresh-consumer']
  assert.deepEqual(rawJob.strategy, { 'fail-fast': false, matrix: { mode: [...MODE_IDS], round: [...ROUNDS] } }, '每個模式都要有全新與升級兩格')
  assert.ok(ROUNDS.includes('upgrade'))
  const mainStep = rawJob.steps.find((step) => /registry-install-runner\.mjs --candidate=/.test(step.run ?? ''))
  assert.ok(mainStep, '主步驟要呼叫共用驗證')
  assert.deepEqual(mainStep.env, { MODE: '${{ matrix.mode }}', ROUND: '${{ matrix.round }}' })
  const lines = mainStep.run.trim().split('\n').map((line) => line.trim())
  assert.equal(lines[0], 'set -euo pipefail')
  assert.equal(lines.at(-1), 'node scripts/lib/registry-install-runner.mjs --candidate="$candidates" --mode="$MODE" --round="$ROUND"', '共用驗證的結束碼就是這一格的結論(最後一行、沒有 || 吞掉)')
  assert.doesNotMatch(mainStep.run, /\|\|/, '主步驟不得以 || 吞掉任何結束碼')
  assert.ok(job.includes('needs: pack-release-candidate'))

  // 交易本身停在哪:差集裁決與鎖檔精確安裝之後、出處驗證之前;正式升級(sync-all)從不帶這個參數
  const transaction = readFileSync(resolve(ROOT, 'scripts/verify-upgrade-evidence.mjs'), 'utf8')
  const differential = transaction.indexOf('assertNoIntroducedAuditFindings(diffAuditFindings(baseVulnerabilityAudit.findings, candidateVulnerabilityAudit.findings')
  const exactPackages = transaction.indexOf('const packages = exactInstalledUpgradePackages(sandbox, expectedVersion, trustPolicy, registryPolicy)', differential)
  const stop = transaction.indexOf('if (stopAfterDependencyAudit) {', exactPackages)
  // 出處驗證有兩條車道(BL-516):宣告 closedNetwork 走 npm registry 簽章,其餘走 GitHub Release + Sigstore;兩條都必須在 dry-run 返回之後
  const provenance = transaction.indexOf('const provenance = closedNetwork', exactPackages)
  const npmLane = transaction.indexOf('? await verifyNpmRegistryRelease({', provenance)
  const githubLane = transaction.indexOf(': await verifyUpgradeProvenance({', provenance)
  assert.ok(differential > 0 && differential < exactPackages && exactPackages < stop && stop < provenance && provenance < npmLane && provenance < githubLane, 'dry-run 必須在差集與鎖檔精確安裝之後、出處驗證(兩條車道)之前返回')
  assert.doesNotMatch(readFileSync(resolve(ROOT, 'scripts/sync-all.mjs'), 'utf8'), /stopAfterDependencyAudit/, '正式升級不得走 dry-run')
})

test('R100:版號沒升在合併前(pr-checks)就擋,與 release-self-audit 共用同一支判定', () => {
  // 2026-11-28 錨:PR #176(beta.152 內容)合併後 main CI 綠,release:auto 到 publish 才判 stale-version ——
  // package.json 仍是 0.1.0-beta.151(= 已發布的 tag)。pr-checks / merge 都沒擋,多開 PR #178 升版號,152 晚約一小時。
  const T = 'd'.repeat(40)
  const HEAD_DIGEST = '1'.repeat(64)
  const TAG_DIGEST = '2'.repeat(64)
  // 判定表(純函式)
  const notBumped = classifyVersionBump({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: T, headDigest: HEAD_DIGEST, tagDigest: TAG_DIGEST })
  assert.deepEqual([notBumped.status, notBumped.reason], ['unresolved', 'not-bumped'], '產品變了 + 版號沒升 → 未解')
  assert.match(versionBumpMessage(notBumped), /packages\/design-system\/package\.json/, '訊息要寫怎麼升')
  assert.match(versionBumpMessage(notBumped), /node scripts\/generators\/sync-version-to-all-manifests\.mjs/, '訊息要寫同步指令')
  const bumped = classifyVersionBump({ version: '0.1.0-beta.152', publishedState: false, headDigest: HEAD_DIGEST })
  assert.deepEqual([bumped.status, bumped.reason], ['ok', 'version-unpublished'], '產品變了 + 版號升了 → 通過')
  const governanceOnly = classifyVersionBump({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: T, headDigest: HEAD_DIGEST, tagDigest: HEAD_DIGEST })
  assert.deepEqual([governanceOnly.status, governanceOnly.reason], ['ok', 'product-unchanged'], '只改治理、版號沒升 → 通過')
  const unreadable = classifyVersionBump({ version: '0.1.0-beta.151', publishedState: null, headDigest: HEAD_DIGEST })
  assert.deepEqual([unreadable.status, unreadable.reason], ['unresolved', 'release-unreadable'], '讀不到 release → 未解(不是通過)')
  const noTagCommit = classifyVersionBump({ version: '0.1.0-beta.151', publishedState: true, tagCommitSha: null, headDigest: HEAD_DIGEST, tagDigest: null })
  assert.deepEqual([noTagCommit.status, noTagCommit.reason], ['unresolved', 'digest-unavailable'], '讀不到 tag 的 commit / 指紋 → 未解')
  assert.equal(classifyVersionBump({ version: null, publishedState: false }).status, 'unresolved', '讀不到版號 → 未解')

  // 讀回接線:只在「已發布」時才讀 tag 的 commit;兩邊指紋都用同一支 digest
  const calls = []
  const wired = readVersionBump({
    repository: 'acme/ds', version: '0.1.0-beta.151', headSha: 'a'.repeat(40),
    readPublishedState: (repository, tag) => { calls.push(['release', repository, tag]); return true },
    readTagCommit: (repository, tag) => { calls.push(['tag', repository, tag]); return T },
    digest: (ref) => (ref === T ? TAG_DIGEST : HEAD_DIGEST),
  })
  assert.deepEqual(calls, [['release', 'acme/ds', 'v0.1.0-beta.151'], ['tag', 'acme/ds', 'v0.1.0-beta.151']])
  assert.equal(wired.reason, 'not-bumped')
  const unpublishedCalls = []
  readVersionBump({
    repository: 'acme/ds', version: '0.1.0-beta.152', headSha: 'a'.repeat(40),
    readPublishedState: () => false, readTagCommit: () => { unpublishedCalls.push('tag'); return T }, digest: () => HEAD_DIGEST,
  })
  assert.deepEqual(unpublishedCalls, [], '還沒發布就不必讀 tag')

  // 五步狀態:合併前 fail-fast
  const before = {
    onProtectedMain: false,
    headSha: 'a'.repeat(40),
    pullRequest: { state: 'OPEN', headRefOid: 'a'.repeat(40), requiredChecks: [{ bucket: 'pass', state: 'SUCCESS' }] },
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
    release: null, publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  }
  const prStatus = versionBump => buildFiveStepStatus(workflow, { ...before, versionBump })[0].status
  assert.equal(prStatus(notBumped), 'version-not-bumped', 'beta.152 那一格:CI 綠也要在合併前擋')
  assert.equal(prStatus(bumped), 'complete', '另一面:版號升了 → 照 CI 判')
  assert.equal(prStatus(governanceOnly), 'complete', '只改治理 → 照 CI 判')
  assert.equal(prStatus(unreadable), 'version-unverified', '讀不到 → 不得當成通過')
  assert.equal(prStatus(undefined), 'version-unverified', '觀察裡沒有版號讀回(拿掉新判定的讀回)→ 不得當成通過')
  // CI 還在跑也一樣先擋(fail-fast,不等 CI 跑完)
  assert.equal(buildFiveStepStatus(workflow, { ...before, versionBump: notBumped, pullRequest: { ...before.pullRequest, requiredChecks: [] } })[0].status,
    'version-not-bumped')
  // 合併後(在 protected main 上)不在這裡判,交給 publish 的 stale-version
  assert.equal(buildFiveStepStatus(workflow, { ...before, onProtectedMain: true, versionBump: null })[0].status, 'complete')
  // 合併後本機仍在 PR 分支(本 repo 主資料夾在 PR 分支上跑 release:auto):發布後 tag 指向 main 上的 squash commit、
  // 本機沒 fetch → 指紋讀不到(digest-unavailable)。2026-11-28 規格核對必修:原本這一格在 readback / consumer 之前
  // 誤丟「合併前版號檢查沒過」。兩面只差 PR 的 state。
  const postMergeUnreadable = classifyVersionBump({ version: '0.1.0-beta.153', publishedState: true, tagCommitSha: T, headDigest: HEAD_DIGEST, tagDigest: null })
  assert.equal(postMergeUnreadable.reason, 'digest-unavailable')
  const merged = { ...before, pullRequest: { ...before.pullRequest, state: 'MERGED' } }
  assert.equal(buildFiveStepStatus(workflow, { ...merged, versionBump: postMergeUnreadable })[0].status, 'complete',
    'PR 已 MERGED 且 head 相同 = 合併後,不在 pr-checks 判版號')
  assert.equal(buildFiveStepStatus(workflow, { ...before, versionBump: postMergeUnreadable })[0].status, 'version-unverified',
    '另一面:同樣讀回、PR 還 OPEN = 合併前,讀不到照擋')
  // MERGED 的 PR 帶的是別份內容(之後又疊 commit)= 不是「合併後」(不得報 complete);BL-530 起先講「這條分支已經合併了」
  //(merged-new-commits,runner 停下不推不開),版號那一格不再搶在前面 —— 那幾個 commit 屬於下一版。
  assert.equal(buildFiveStepStatus(workflow, { ...merged, headSha: 'c'.repeat(40), versionBump: postMergeUnreadable })[0].status, 'merged-new-commits',
    'MERGED 的 PR 帶的是別份內容(之後又疊 commit)= 不是合併後,也不推不開(BL-530)')
  assert.equal(prHeadMerged({ pullRequest: merged.pullRequest, headSha: 'a'.repeat(40) }), true)
  assert.equal(prHeadMerged({ pullRequest: before.pullRequest, headSha: 'a'.repeat(40) }), false)
  assert.equal(prHeadMerged({ pullRequest: null, headSha: 'a'.repeat(40) }), false)

  // runner 與讀回的接線
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const prBlock = src.slice(src.indexOf("if (incomplete.id === 'pr-checks')"), src.indexOf("if (incomplete.id === 'merge')"))
  assert.ok(prBlock.indexOf("incomplete.status !== 'version-not-bumped'") >= 0
    && prBlock.indexOf("incomplete.status !== 'version-not-bumped'") < prBlock.indexOf("if (pullRequestAction === 'open')"),
  'runner 在推分支 / 開 PR 之前就要因版號沒升丟錯')
  assert.match(prBlock, /versionBumpMessage\(observation\.versionBump/, '丟錯訊息用共用的那一句')
  const collect = src.slice(src.indexOf('export function collectLiveObservation('), src.indexOf('export function productChangeSinceBaseline('))
  assert.match(collect, /readVersionBump\(\{ repository, version, headSha \}\)/, '讀回用共用的 readVersionBump')
  assert.match(collect, /onProtectedMain \|\| headContentOnMain \|\| prHeadMerged\(\{ pullRequest, headSha \}\)\s*\?\s*null/,
    '讀回也只在真的合併前才做(在 protected main 上、內容已是 main 的內容、或 PR 已 MERGED 就不讀),與五步狀態用同一支 prHeadMerged')
  const audit = readFileSync(resolve(ROOT, 'scripts/tools/release-self-audit.mjs'), 'utf8')
  assert.match(audit, /readVersionBump\(\{ repository: workflow\.automation\.repository, version: packageVersion\(workflow\), headSha \}\)/,
    'release-self-audit 的 version-bump 用同一支讀回,不另寫判法')
})

test('R97 CI 時間餘裕(只講不擋):matrix 每格分開算、≥ 門檻才列、讀不到印讀不到', () => {
  // 2026-11-28 錨:beta.152 發布兩次停在 CI 瀏覽器 job 撞 timeout-minutes 25(escape-and-focus (0/2) 25.2 分、layout spacing 25 分),
  // 兩個 job 早就長期貼在上限(21–24.5 分),卻沒有任何機械預警。
  assert.equal(CI_TIMEOUT_HEADROOM_THRESHOLD, 0.8, '門檻是具名常數 0.8')
  const ciJobs = ciJobTimeouts({
    jobs: {
      'verify-browser-escape-focus-control': { name: 'Verify browser(escape and focus contract control group)', 'timeout-minutes': 25, strategy: { matrix: { shard: ['0/2', '1/2'] } } },
      'verify-browser-layout': { name: 'Verify browser(layout spacing and density gates)', 'timeout-minutes': 25 },
      'verify-browser-overlay': { name: 'Verify browser(overlay + theme gates)', 'timeout-minutes': 25 },
      'verify-static': { name: 'Verify static(tsc + tests + build)', 'timeout-minutes': 15 },
      'expr-timeout': { name: 'Expr timeout', 'timeout-minutes': '${{ matrix.minutes }}' },
      'no-timeout': { name: 'No timeout' },
      'templated': { name: 'Shard ${{ matrix.shard }} gate', 'timeout-minutes': 10 },
    },
  })
  assert.deepEqual(ciJobs.find(job => job.key === 'expr-timeout').timeoutMinutes, null, '運算式上限 = 讀不到')
  assert.equal(ciJobs.find(job => job.key === 'no-timeout').timeoutMinutes, 360, '沒寫 = GitHub 預設 360')
  const at = minutes => ({ startedAt: '2026-11-28T00:00:00Z', completedAt: new Date(Date.parse('2026-11-28T00:00:00Z') + minutes * 60000).toISOString(), conclusion: 'success' })
  const runJobs = [
    { name: 'Verify browser(escape and focus contract control group) (0/2)', ...at(25.2), conclusion: 'cancelled' },
    { name: 'Verify browser(escape and focus contract control group) (1/2)', ...at(10) },
    { name: 'Verify browser(layout spacing and density gates)', ...at(20) },
    { name: 'Verify browser(overlay + theme gates)', ...at(19.9) },
    { name: 'Verify static(tsc + tests + build)', ...at(6) },
    { name: 'Expr timeout', ...at(5) },
    { name: 'Shard 2 gate', ...at(9) },
    { name: 'Not in ci.yml', ...at(3) },
    { name: 'Skipped job', startedAt: null, completedAt: null, conclusion: 'skipped' },
    { name: 'Still running', startedAt: '2026-11-28T00:00:00Z', completedAt: null, conclusion: null },
  ]
  const verdict = classifyCiTimeoutHeadroom({ runJobs, ciJobs })
  assert.deepEqual(verdict.near.map(item => [item.name, item.limit, Math.round(item.ratio * 100)]), [
    ['Verify browser(escape and focus contract control group) (0/2)', 25, 101],
    ['Shard 2 gate', 10, 90],
    ['Verify browser(layout spacing and density gates)', 25, 80],
  ], '≥ 80% 才列、由高到低;matrix 的 (1/2) 只有 40% 不列(每格分開算);79.6% 的 overlay 不列;運算式樣板的名字也對得到')
  assert.deepEqual(verdict.unmatched.map(item => item.name), ['Expr timeout', 'Not in ci.yml'], '上限讀不到 / 對不到 ci.yml 的照實列出')
  assert.deepEqual(verdict.unmeasured, ['Still running'], '沒有結束時間的照實列出;skipped 不算')
  assert.equal(verdict.measured, 6)

  // 格式:≥ 門檻那幾行 + 處理方式;讀不到印讀不到(不得印成沒有問題)
  const lines = formatCiTimeoutHeadroomLines({ ok: true, run: { id: 1, headSha: '66c5139c'.padEnd(40, '0'), url: 'https://example.invalid/run/1' }, ...verdict })
  assert.match(lines.join('\n'), /3 個 job 逼近上限 —— 處理:照既有做法拆平行\(matrix 分片\),不調高 timeout-minutes/)
  assert.match(lines.join('\n'), /Verify browser\(escape and focus contract control group\) \(0\/2\):25\.2 分 \/ 上限 25 分\(101%\)/)
  assert.doesNotMatch(lines.join('\n'), /\(1\/2\):/, '40% 那一格不列')
  const quiet = formatCiTimeoutHeadroomLines({ ok: true, run: { id: 2 }, ...classifyCiTimeoutHeadroom({ runJobs: [{ name: 'Verify static(tsc + tests + build)', ...at(6) }], ciJobs }) })
  assert.match(quiet.join('\n'), /量了 1 個 job,沒有一個用到上限的 80% 以上/)
  // R105 ①(BL-035):一個 job 都沒量到(全部 skipped)不得印成「沒有一個用到上限」
  const none = formatCiTimeoutHeadroomLines({ ok: true, run: { id: 3 }, ...classifyCiTimeoutHeadroom({ runJobs: [{ name: 'Verify static(tsc + tests + build)', conclusion: 'skipped' }], ciJobs }) })
  assert.match(none.join('\n'), /⚠️ run 3:量了 0 個 job\(全部略過或沒有起訖時間\)—— 沒量到不代表沒有 job 逼近上限/)
  assert.doesNotMatch(none.join('\n'), /沒有一個用到上限/, '量了 0 個不得印成沒有問題')
  const unreadable = formatCiTimeoutHeadroomLines({ ok: false, reason: '讀不到 main 的 ci.yml run(HTTP 0)' })
  assert.match(unreadable.join('\n'), /⚠️ 讀不到:讀不到 main 的 ci\.yml run\(HTTP 0\) —— 讀不到不代表沒有 job 逼近上限/)
  assert.doesNotMatch(unreadable.join('\n'), /沒有一個用到上限/, '讀不到不得印成沒有問題')

  // 讀回接線(假 GitHub):最新一輪跑完的 run → 那一輪 commit 的 ci.yml → 全部 job(分頁);任一讀不到 → ok:false
  const yamlText = 'jobs:\n  layout:\n    name: Verify browser(layout spacing and density gates)\n    timeout-minutes: 25\n'
  const fake = (overrides = {}) => (path) => {
    if (overrides[path.split('?')[0]]) return overrides[path.split('?')[0]]
    if (path.includes('/actions/workflows/')) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [{ id: 9, head_sha: 'e'.repeat(40), html_url: 'u', conclusion: 'success' }] }) }
    if (path.includes('/contents/')) return { ok: true, code: 200, text: JSON.stringify({ encoding: 'base64', content: Buffer.from(yamlText).toString('base64') }) }
    if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ total_count: 1, jobs: [{ name: 'Verify browser(layout spacing and density gates)', started_at: '2026-11-28T00:00:00Z', completed_at: '2026-11-28T00:24:30Z', conclusion: 'success' }] }) }
    return { ok: false, code: 404, text: '' }
  }
  const parseYaml = text => ({ jobs: { layout: { name: 'Verify browser(layout spacing and density gates)', 'timeout-minutes': text.includes('25') ? 25 : 1 } } })
  const read = readCiTimeoutHeadroom('acme/ds', { github: fake(), parseYaml, workflow })
  assert.equal(read.ok, true)
  assert.deepEqual(read.near.map(item => [item.name, Math.round(item.ratio * 100)]), [['Verify browser(layout spacing and density gates)', 98]])
  const noJobs = readCiTimeoutHeadroom('acme/ds', { github: fake({ 'repos/acme/ds/actions/runs/9/jobs': { ok: false, code: 502, text: '' } }), parseYaml, workflow })
  assert.equal(noJobs.ok, false, 'job 清單讀不到 → 讀不到,不是沒有問題')
  const noYaml = readCiTimeoutHeadroom('acme/ds', { github: fake({ 'repos/acme/ds/contents/.github/workflows/ci.yml': { ok: false, code: 404, text: '' } }), parseYaml, workflow })
  assert.equal(noYaml.ok, false, '那一輪的 ci.yml 讀不到 → 讀不到')
  // 多輪耗時趨勢(BL-279 (c)):只有一輪讀得到 → 量不到(不得印成沒有趨勢問題)
  assert.match(formatCiTimeoutHeadroomLines(read).join('\n'), /⚠️ 多輪耗時趨勢量不到/)
  assert.doesNotMatch(formatCiTimeoutHeadroomLines(read).join('\n'), /沒有照斜率/, '一輪看不出趨勢,不得印成沒有問題')

  // 報告入口:丟錯也只變成一行讀不到,不擋
  const thrown = ciTimeoutHeadroomForReport('acme/never-cached', { read: () => { throw new Error('boom') } })
  assert.equal(thrown.ok, false)
  assert.match(thrown.reason, /boom/)

  // 接線:printReport 印這一段;不進五步判定、runner 不因它丟錯
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /ciTimeoutHeadroomForReport\(observation\.repository\)/)
  assert.match(reportBlock, /formatCiTimeoutHeadroomLines\(ciHeadroom\)/)
  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.doesNotMatch(statusBlock, /ciHeadroom|CiTimeoutHeadroom/, 'CI 時間餘裕不得進五步判定(只講不擋)')
  const runnerBlock = src.slice(src.indexOf('export function executeAutomaticRelease('), src.indexOf('function main('))
  assert.doesNotMatch(runnerBlock, /invariant\([^\n]*(ciHeadroom|CiTimeoutHeadroom)/, 'runner 不得因它丟錯')
})

test('CI 多輪耗時趨勢(BL-279 (c)):曾 ≥ 80% 或照斜率會在觀察窗內碰到上限的列出;持平 / 下降不列;讀不完整的那一輪不當成一個點', () => {
  const ciJobs = [
    { key: 'layout', name: 'Verify browser(layout spacing and density gates)', timeoutMinutes: 25 },
    { key: 'static', name: 'Verify static(tsc + tests + build)', timeoutMinutes: 15 },
    { key: 'overlay', name: 'Verify browser(overlay + theme gates)', timeoutMinutes: 20 },
  ]
  const job = (name, minutes) => ({ name, startedAt: '2026-11-28T00:00:00Z', completedAt: new Date(Date.parse('2026-11-28T00:00:00Z') + minutes * 60000).toISOString(), conclusion: 'success' })
  // 由新到舊:layout 一路變慢(12.5 → 17.5 分,50% → 70%,未到 80% 但照斜率 4 輪內碰到 25 分);static 持平 6 分;overlay 有一輪 17 分(85%)
  const minutesOldToNew = { layout: [12.5, 14, 15, 16, 17.5], static: [6, 6, 6, 6, 6], overlay: [10, 17, 10, 10, 10] }
  const history = [0, 1, 2, 3, 4].map(index => ({
    runId: 100 + index,
    runJobs: [
      job('Verify browser(layout spacing and density gates)', minutesOldToNew.layout[index]),
      job('Verify static(tsc + tests + build)', minutesOldToNew.static[index]),
      job('Verify browser(overlay + theme gates)', minutesOldToNew.overlay[index]),
    ],
  })).reverse()
  const trend = classifyCiDurationTrend({ history, ciJobs })
  assert.equal(trend.measuredRuns, 5)
  assert.deepEqual(trend.flagged.map(item => item.name), ['Verify browser(overlay + theme gates)', 'Verify browser(layout spacing and density gates)'])
  const layout = trend.flagged.find(item => item.name.startsWith('Verify browser(layout'))
  assert.equal(layout.crossed, 0)
  assert.ok(layout.projectedRuns > 0 && layout.projectedRuns <= 10, `layout 照斜率應在 10 輪內碰到上限(得到 ${layout.projectedRuns})`)
  assert.deepEqual(layout.ratios.map(ratio => Math.round(ratio * 100)), [50, 56, 60, 64, 70], '序列由舊到新')
  assert.ok(!trend.flagged.some(item => item.name.startsWith('Verify static')), '持平 40% 不列')
  // 對照組:把 layout 的序列倒過來(一路變快)→ 不列;只剩 2 個點 → 不外推
  const falling = classifyCiDurationTrend({ history: [...history].reverse(), ciJobs })
  assert.ok(!falling.flagged.some(item => item.name.startsWith('Verify browser(layout')), '一路變快不列')
  const twoPoints = classifyCiDurationTrend({ history: history.slice(0, 2), ciJobs })
  assert.equal(twoPoints.flagged.find(item => item.name.startsWith('Verify browser(layout'))?.projectedRuns ?? null, null, '少於 3 個點不外推')
  // 格式:列出序列與外推;沒有被列的 → 印「沒有」,但前提是量得到 ≥ 2 輪
  const lines = formatCiTimeoutHeadroomLines({ ok: true, run: { id: 104 }, ...classifyCiTimeoutHeadroom({ runJobs: history[0].runJobs, ciJobs }), trend: { requestedRuns: 5, ...trend } }).join('\n')
  assert.match(lines, /⚠️ 多輪耗時趨勢\(main 最近 5 輪,以目前 ci\.yml 上限算\):2 個 job/)
  assert.match(lines, /Verify browser\(layout spacing and density gates\):50% → 56% → 60% → 64% → 70%\(0 輪 ≥ 80%;照斜率約再 \d+ 輪碰到上限\)/)
  const flat = classifyCiDurationTrend({ history: history.map(run => ({ ...run, runJobs: run.runJobs.filter(item => item.name.startsWith('Verify static')) })), ciJobs })
  const flatLines = formatCiTimeoutHeadroomLines({ ok: true, run: { id: 104 }, measured: 1, near: [], trend: { requestedRuns: 5, ...flat } }).join('\n')
  assert.match(flatLines, /ⓘ 多輪耗時趨勢\(main 最近 5 輪,以目前 ci\.yml 上限算\):1 個 job 沒有一輪 ≥ 80%/)

  // 讀回接線:其餘幾輪用 githubBatch 並行讀;某一輪 job 清單不完整 → 整輪丟掉(不拿半份當點)
  const runsList = history.map(run => ({ id: run.runId, head_sha: String(run.runId).padEnd(40, 'a'), html_url: 'u', conclusion: 'success' }))
  const yamlText = 'jobs: {}'
  const jobsBody = run => ({ total_count: run.runJobs.length, jobs: run.runJobs.map(item => ({ name: item.name, started_at: item.startedAt, completed_at: item.completedAt, conclusion: item.conclusion })) })
  const github = (path) => {
    if (path.includes('/actions/workflows/')) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: runsList }) }
    if (path.includes('/contents/')) return { ok: true, code: 200, text: JSON.stringify({ encoding: 'base64', content: Buffer.from(yamlText).toString('base64') }) }
    if (path.includes('/actions/runs/104/jobs')) return { ok: true, code: 200, text: JSON.stringify(jobsBody(history[0])) }
    return { ok: false, code: 404, text: '' }
  }
  const batchPaths = []
  const githubBatch = paths => paths.map(path => {
    batchPaths.push(path)
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)[1])
    const run = history.find(item => item.runId === id)
    if (id === 101) return { ok: true, code: 200, text: JSON.stringify({ total_count: 9, jobs: jobsBody(run).jobs }) }
    return { ok: true, code: 200, text: JSON.stringify(jobsBody(run)) }
  })
  const parseYaml = () => ({ jobs: Object.fromEntries(ciJobs.map(item => [item.key, { name: item.name, 'timeout-minutes': item.timeoutMinutes }])) })
  const read = readCiTimeoutHeadroom('acme/ds', { github, githubBatch, parseYaml, workflow: { automation: { ciWorkflow: { file: 'ci.yml' }, defaultBranch: 'main' } } })
  assert.equal(read.ok, true)
  assert.deepEqual(batchPaths.slice(0, 4).map(path => /runs\/(\d+)/.exec(path)[1]), ['103', '102', '101', '100'], '最新一輪以外的幾輪一次並行讀')
  // BL-531:讀完仍不完整的那一輪(只有 101)整筆再讀一次、改每頁 50 筆(readJobPages);讀全的那幾輪不重讀
  assert.deepEqual(batchPaths.slice(4), ['repos/acme/ds/actions/runs/101/jobs?per_page=50'], '只重讀不完整的 run 101 一次')
  assert.equal(read.trend.requestedRuns, 5)
  assert.equal(read.trend.measuredRuns, 4, 'job 清單不完整的 run 101 整輪丟掉')
  // 超過 100 個 job 的那一輪(BL-499 之後每輪 101 個):第 1 頁之外並行補讀第 2 頁,讀全就留下;第 2 頁讀不到 → 整輪丟掉
  const pagedPaths = []
  const pagedBatch = (failPage2) => paths => paths.map(path => {
    pagedPaths.push(path)
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)[1])
    const body = jobsBody(history.find(item => item.runId === id))
    if (id === 101) return { ok: true, code: 200, text: JSON.stringify({ total_count: 9, jobs: body.jobs }) }
    if (id !== 102) return { ok: true, code: 200, text: JSON.stringify(body) }
    const at = body.jobs[0]
    if (/&page=2$/.test(path)) return failPage2 ? { ok: false, code: 502, text: '' } : { ok: true, code: 200, text: JSON.stringify({ total_count: 101, jobs: [{ name: 'Verify browser(page two)', started_at: at.started_at, completed_at: at.completed_at, conclusion: 'success' }] }) }
    const filler = Array.from({ length: 100 - body.jobs.length }, (_, i) => ({ name: `Filler ${i}`, started_at: at.started_at, completed_at: at.completed_at, conclusion: 'success' }))
    return { ok: true, code: 200, text: JSON.stringify({ total_count: 101, jobs: [...body.jobs, ...filler] }) }
  })
  const paged = readCiTimeoutHeadroom('acme/ds', { github, githubBatch: pagedBatch(false), parseYaml, workflow: { automation: { ciWorkflow: { file: 'ci.yml' }, defaultBranch: 'main' } } })
  assert.ok(pagedPaths.some(path => /runs\/102\/jobs\?per_page=100&page=2$/.test(path)), 'run 102 有補讀第 2 頁')
  assert.equal(paged.trend.measuredRuns, 4, 'run 102 讀全(101 筆)留下;run 101 仍不完整丟掉')
  const pagedFail = readCiTimeoutHeadroom('acme/ds', { github, githubBatch: pagedBatch(true), parseYaml, workflow: { automation: { ciWorkflow: { file: 'ci.yml' }, defaultBranch: 'main' } } })
  assert.equal(pagedFail.trend.measuredRuns, 3, '第 2 頁讀不到 → run 102 不完整、整輪丟掉')
})

test('npm beta 標籤沒跟上(0.1.0-beta.167):readback 這裡指名、附恢復方法,只講不擋;讀不到講讀不到', () => {
  const packages = ['@qijenchen/design-system', '@qijenchen/governance', '@qijenchen/storybook-config']
  const tags = (beta) => Object.fromEntries(packages.map(name => [name, { latest: '0.1.0-beta.167', beta }]))
  // 跟上了 → 不印
  assert.deepEqual(npmChannelLagLines({ version: '0.1.0-beta.167', packages, distTags: tags('0.1.0-beta.167') }), [])
  // 一包沒跟上(發布身分的 dist-tag 失敗):⚠️ 行指名「beta 標籤沒跟上」、講明版號已發布,子行列那一包與恢復方法
  const lagging = { ...tags('0.1.0-beta.167'), '@qijenchen/storybook-config': { latest: '0.1.0-beta.167', beta: '0.1.0-beta.166' } }
  const lines = npmChannelLagLines({ version: '0.1.0-beta.167', packages, distTags: lagging })
  assert.match(lines[0], /^   ⚠️ GOV-NPM-CHANNEL-LAG:npm beta 標籤沒跟上 0\.1\.0-beta\.167。0\.1\.0-beta\.167 本身已發布、npm latest 已指向它 —— 不是發布失敗/)
  assert.ok(lines.slice(1).every(line => line.startsWith('      ')), '子行縮排比 ⚠️ 行深(release:status 摘要模式跟著印)')
  assert.ok(lines.includes('        @qijenchen/storybook-config:beta = 0.1.0-beta.166,應為 0.1.0-beta.167'))
  assert.ok(lines.some(line => /恢復方法/.test(line)) && lines.some(line => /Allow npm dist-tag/.test(line)))
  assert.equal(lines.some(line => /@qijenchen\/design-system:beta/.test(line)), false, '只列沒跟上的那一包')
  // 讀不到 ≠ 沒跟上:照樣講,說讀不到
  const unreadable = npmChannelLagLines({ version: '0.1.0-beta.167', packages, distTags: { ...tags('0.1.0-beta.167'), '@qijenchen/governance': { error: 'curl exit 28' } } })
  assert.match(unreadable[0], /讀不到 npm beta 標籤,無法確認它有沒有跟上 0\.1\.0-beta\.167\(讀不到 ≠ 沒跟上\):@qijenchen\/governance:curl exit 28/)
  // 報告入口:讀 registry 丟錯也只變成一行量不到
  const thrown = npmChannelLagForReport('0.1.0-beta.167', packages, { read: () => { throw new Error('boom') } })
  assert.deepEqual(thrown, ['   ⚠️ npm beta 標籤有沒有跟上 0.1.0-beta.167:量不到(boom)'])
  assert.deepEqual(npmChannelLagForReport('0.1.0-beta.167', packages, { read: name => tags('0.1.0-beta.167')[name] }), [])
  // 接線:printReport 發布了才讀、印這一段;不進五步判定、runner 不因它丟錯
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /report\.npmChannelLag = observation\.release \? npmChannelLagForReport\(observation\.version, workflow\.automation\.packages\) : \[\]/)
  assert.match(reportBlock, /for \(const line of report\.npmChannelLag\) print\(line\)/)
  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.doesNotMatch(statusBlock, /npmChannelLag|ChannelLag/, 'beta 標籤不得進五步判定(只講不擋)')
  const runnerBlock = src.slice(src.indexOf('export function executeAutomaticRelease('), src.indexOf('function main('))
  assert.doesNotMatch(runnerBlock, /npmChannelLag|ChannelLag/, 'runner 不得因它停或丟錯')
  // 依據:readback / consumer 的完成條件沒有任何 dist-tag 條件(改了這裡要重新判斷「只講不擋」是否還成立)
  const workflowJson = JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/release-workflow.json'), 'utf8'))
  for (const id of ['publish', 'readback', 'consumer']) {
    assert.equal(workflowJson.steps.find(step => step.id === id).completion.some(item => /tag|channel/i.test(item)), false, `${id} 的完成條件出現標籤類條件`)
  }
})

test('防線健康(BL-279):printReport 每輪印;排程升級沒人處理只在 release:auto 合併前擋;讀防線健康丟錯只變成一行量不到', async () => {
  const { defenseHealthForReport } = await import('../../../scripts/tools/release-orchestrator.mjs')
  const thrown = defenseHealthForReport('acme/never-cached', { listing: { ok: true }, monitors: {} }, { read: () => { throw new Error('boom') } })
  assert.match(thrown.error, /boom/)
  assert.equal(thrown.schedules, null, '丟錯 = 量不到,不是「沒有升級」')
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /defenseHealthForReport\(observation\.repository, monitors, \{ ciHeadroom, version: observation\.version \}\)/, 'CI 時間餘裕交給防線健康(BL-313:每一項發現都要有人點名)')
  assert.match(reportBlock, /formatDefenseHealthLines\(defenseHealth\)/)
  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.doesNotMatch(statusBlock, /defenseHealth/, '防線健康不進五步判定(只有 runner 合併前那一道)')
  const runnerBlock = src.slice(src.indexOf('export function executeAutomaticRelease('), src.indexOf('function main('))
  const mergeBlock = runnerBlock.slice(runnerBlock.indexOf("if (incomplete.id === 'merge')"), runnerBlock.indexOf("'pr', 'merge'"))
  // 2026-12-07(規格核對 gates#5 / gates#8):合併前停點改由純函式 defenseMergeStop 判(排程連紅 + 從沒成功過,都要沒人點名),
  // 而且只在 release-workflow.json 合併那一步登記了這個停點時才擋(判定表在 scripts/tests/lib/test-defense-health.mjs)
  assert.match(mergeBlock, /stops\?\.includes\(DEFENSE_MERGE_STOP\)/, '合併前必須讀機器正本登記的停點')
  assert.match(mergeBlock, /defenseMergeStop\(report\.defenseHealth\)/, '合併前必須呼叫 defenseMergeStop')
  assert.match(mergeBlock, /DEFENSE_ESCALATION_UNTRACKED/)
  // BL-279 (8)(2026-12-07 規格核對再驗 D6):只比對上面三串字時,把 `if (mergeStop.stop) {` 改成 `if (false) {` 測試照樣綠。
  // 釘住行為本身:stop 為真 → 印 DEFENSE_ESCALATION_UNTRACKED 並 return report(不往下走到同意 / 合併),而且這一段在同意判定之前。
  const stopAt = mergeBlock.indexOf('if (mergeStop.stop) {')
  assert.ok(stopAt >= 0, '合併前停點必須是 if (mergeStop.stop) { … }(條件寫死成別的 = 停點失效)')
  const stopBody = mergeBlock.slice(stopAt, mergeBlock.indexOf('\n      }\n', stopAt) + 8)
  assert.match(stopBody, /^if \(mergeStop\.stop\) \{\n\s+console\.log\(JSON\.stringify\(\{\n\s+status: 'DEFENSE_ESCALATION_UNTRACKED',[\s\S]*\n\s+return report\n\s+\}$/, 'stop 為真時要印 DEFENSE_ESCALATION_UNTRACKED 並 return report')
  assert.ok(stopAt < mergeBlock.indexOf("incomplete.status === 'awaiting-consent'"), '停點要在發版同意判定之前(同意不能蓋過沒人處理的紅燈)')
  assert.deepEqual(workflow.steps.find((step) => step.id === 'merge').stops, ['defense-escalation-untracked', 'product-verification-missing', 'public-text-unscanned'])
  // 公開前的禁用字檢查:沒掃過的 head 停在 PUBLIC_TEXT_UNSCANNED 並 return,而且這一段在真的合併之前
  const unscanned = mergeBlock.indexOf("if (scan.state !== 'pass') {")
  assert.match(mergeBlock.slice(unscanned), /^if \(scan\.state !== 'pass'\) \{\n\s+console\.log\(JSON\.stringify\(\{\n\s+status: 'PUBLIC_TEXT_UNSCANNED',[\s\S]*?return report\n/)
  assert.ok(unscanned > 0, 'mergeBlock 到真的合併那一行為止,在裡面就是在合併之前')
})

test('consumer completion requires an Actions-bound producer matching the release target', () => {
  const target = workflow.automation.consumers[1]
  const pullRequest = { headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40) }
  const integration = { id: 15368, slug: 'github-actions' }
  const checkRun = {
    name: 'Verify consumer',
    head_sha: pullRequest.headRefOid,
    status: 'completed',
    conclusion: 'success',
    app: integration,
  }
  const workflowRun = {
    path: '.github/workflows/audit.yml',
    event: 'pull_request',
    head_sha: pullRequest.headRefOid,
    status: 'completed',
    conclusion: 'success',
  }
  assert.equal(validateConsumerCheckProvenance(target, pullRequest, checkRun, workflowRun, integration), true)
  assert.equal(validateConsumerCheckProvenance(target, pullRequest, checkRun, { ...workflowRun, event: 'repository_dispatch' }, integration), false)
  assert.equal(validateConsumerCheckProvenance(target, pullRequest, checkRun, { ...workflowRun, head_sha: pullRequest.baseRefOid }, integration), false)
  // 其他條件各弄錯一個也不認(原本只有上面兩格,把名字 / 結論 / 檔案的條件拿掉測試照樣綠)
  for (const [why, check, run] of [
    ['check 的名字不是必過的那一個(workflow 叫 Audit ≠ check 叫 Audit)', { name: 'Audit' }, {}],
    ['check 自己是紅的', { conclusion: 'failure' }, {}],
    ['check 還沒跑完', { status: 'in_progress', conclusion: null }, {}],
    ['check 綁在別的 commit', { head_sha: pullRequest.baseRefOid }, {}],
    ['check 是別的 App 發的', { app: { id: 1, slug: 'other-app' } }, {}],
    ['別的 workflow 檔產生的', {}, { path: '.github/workflows/other.yml' }],
    ['那一輪 workflow 是紅的', {}, { conclusion: 'failure' }],
    ['那一輪 workflow 還沒跑完', {}, { status: 'in_progress', conclusion: null }],
  ]) assert.equal(validateConsumerCheckProvenance(target, pullRequest, { ...checkRun, ...check }, { ...workflowRun, ...run }, integration), false, `不該認:${why}`)
})

test('合併 consumer 的 PR 之前:必過項紅就停、沒有結果就等、出處不對就停,而且只合讀到的那個 head', () => {
  const start = ORCHESTRATOR_SOURCE.indexOf('const checks = checkRollupStatus(chainPullRequest.requiredChecks)')
  assert.ok(start > 0, '合併 consumer PR 那一段要用 checkRollupStatus 判必過項(零筆 = pending,不是全綠)')
  const block = ORCHESTRATOR_SOURCE.slice(start, ORCHESTRATOR_SOURCE.indexOf('\n      } else {', start))
  const order = [
    [/invariant\(checks !== 'failed', /, '必過項紅 → 停'],
    [/if \(checks === 'pending'\) \{\n[^\n]+\n\s+continue\n/, '還沒有結果 → 等,不往下合'],
    [/invariant\(\n\s+chainCheck\?\.trusted === true,/, '出處不對 → 停'],
    [/'pr', 'merge', [^\n]+\n\s+'--squash', '--delete-branch', '--match-head-commit', chainPullRequest\.headRefOid,/, '合併要綁讀到的那個 head'],
  ].map(([pattern, why]) => { const at = block.search(pattern); assert.ok(at > 0, why); return at })
  assert.deepEqual(order, [...order].sort((left, right) => left - right), '停與等都要在合併之前')
})

test('consumer PR matching rejects a release identity copied onto the wrong branch or base', () => {
  const target = workflow.automation.consumers[1]
  const version = '1.2.3-beta.4'
  const releaseCommit = 'c'.repeat(40)
  const row = {
    state: 'OPEN',
    headRefName: `automation/design-system-${version}`,
    baseRefName: 'main',
    title: `chore(ds): sync v${version}`,
    body: `Version ${version}; commit ${releaseCommit}`,
  }
  assert.equal(matchesConsumerPullRequest(target, row, version, releaseCommit), true)
  assert.equal(matchesConsumerPullRequest(target, { ...row, headRefName: 'attacker/copied-receipt' }, version, releaseCommit), false)
  assert.equal(matchesConsumerPullRequest(target, { ...row, baseRefName: 'preview' }, version, releaseCommit), false)
})

test('orchestrator builds protected-main tag and repository-dispatch commands without workflow_dispatch', () => {
  const protectedMainSha = 'a'.repeat(40)
  const plan = buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha, versionAtReleaseCommit: '1.2.3' })
  const { operations } = plan
  assert.equal(plan.releaseCommitSha, protectedMainSha)
  assert.deepEqual(operations.map(operation => operation.args), [
    ['api', '--method', 'POST', 'repos/ajenchen/design-system/git/refs', '--input', '-'],
    ['api', '--method', 'POST', 'repos/ajenchen/design-system/dispatches', '--input', '-'],
  ])
  assert.deepEqual(JSON.parse(operations[0].input), { ref: 'refs/tags/v1.2.3', sha: protectedMainSha })
  assert.deepEqual(JSON.parse(operations[1].input), {
    event_type: 'stage-protected-release',
    client_payload: { tag: 'v1.2.3' },
  })
  assert.equal(operations.flatMap(operation => operation.args).includes('workflow'), false)

  const resumed = buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha, existingTagSha: protectedMainSha, versionAtReleaseCommit: '1.2.3' })
  assert.equal(resumed.operations.length, 1, 'an exact existing tag must be reused rather than recreated')
  // BL-474:main 已走過 tag —— Release 的 bind 步要求 tag 等於 main head,重派 Release 必敗(0.1.0-beta.162 的情況)。
  // 出貨內容相同 → 派 Release Recover(從 protected main 跑),tag commit 不換;不同 / 讀不到 / 沒量 → 不派、丟錯。
  const advancedMain = buildPublishMutationPlan(workflow, {
    tag: 'v1.2.3', protectedMainSha: 'b'.repeat(40), existingTagSha: protectedMainSha, versionAtReleaseCommit: '1.2.3', mainReleaseContent: 'same',
  })
  assert.equal(advancedMain.releaseCommitSha, protectedMainSha, 'a later main advance must not replace the immutable tag commit')
  assert.equal(advancedMain.operations.length, 1)
  assert.deepEqual(advancedMain.operations[0].args, ['api', '--method', 'POST', 'repos/ajenchen/design-system/dispatches', '--input', '-'])
  assert.deepEqual(JSON.parse(advancedMain.operations[0].input), { event_type: RECOVER_DISPATCH_EVENT, client_payload: { tag: 'v1.2.3' } })
  assert.equal(advancedMain.watchWorkflowFile, RECOVER_WORKFLOW_FILE)
  assert.equal(advancedMain.watchSha, 'b'.repeat(40), 'Recover 跑在 protected main 上,等它的 run 要用 main 的 sha')
  assert.equal(plan.watchWorkflowFile, workflow.automation.publishWorkflow.file)
  assert.equal(plan.watchSha, protectedMainSha)
  for (const mainReleaseContent of ['different', 'unreadable', null]) {
    assert.throws(() => buildPublishMutationPlan(workflow, {
      tag: 'v1.2.3', protectedMainSha: 'b'.repeat(40), existingTagSha: protectedMainSha, versionAtReleaseCommit: '1.2.3', mainReleaseContent,
    }), mainReleaseContent === 'different' ? /版號沒升/ : /讀不到不等於相同/)
  }
  // 常數對得上 Recover workflow 本身(檔名、repository_dispatch 的 type)
  const recover = readFileSync(resolve(ROOT, '.github/workflows', RECOVER_WORKFLOW_FILE), 'utf8')
  assert.match(recover, new RegExp(`types: \\[${RECOVER_DISPATCH_EVENT}\\]`))
})

test('BL-474: real tags — shipped-content digest of v0.1.0-beta.162 differs from beta.161 and is stable', () => {
  const tagCommit = (version) => {
    const read = spawnSync('git', ['rev-parse', `refs/tags/v${version}^{commit}`], { cwd: ROOT, encoding: 'utf8' })
    assert.equal(read.status, 0, `本機讀不到 tag v${version}(CI 的 verify-static 是 fetch-depth: 0;本機先 git fetch origin --tags)`)
    return read.stdout.trim()
  }
  const b162 = releaseContentDigest(tagCommit('0.1.0-beta.162'))
  const b161 = releaseContentDigest(tagCommit('0.1.0-beta.161'))
  assert.equal(mainReleaseContentVersusTag({ tagDigest: b162, mainDigest: releaseContentDigest(tagCommit('0.1.0-beta.162')) }), 'same')
  assert.equal(mainReleaseContentVersusTag({ tagDigest: b162, mainDigest: b161 }), 'different', '真的換了出貨內容 → 必須判不同')
})

test('publish run selection ignores workflow_dispatch and stale-head failures', () => {
  const protectedMainSha = 'a'.repeat(40)
  const current = { databaseId: 3, event: 'repository_dispatch', headSha: protectedMainSha, conclusion: 'success' }
  assert.equal(selectPublishRun([
    { databaseId: 1, event: 'repository_dispatch', headSha: 'b'.repeat(40), conclusion: 'failure' },
    { databaseId: 2, event: 'workflow_dispatch', headSha: protectedMainSha, conclusion: 'failure' },
    current,
  ], protectedMainSha), current)
})

test('BL-487:派送前記下同 workflow、同 sha 最新那一輪,只認比它新的 —— 判定表 + 序列(同 sha 已有一輪失敗 → 重派 → 必須等到新的那一輪)', () => {
  // 判定表:看到的這一輪是不是這次派出去的
  const table = [
    { run: null, baseline: null, expected: false, why: '還沒看到任何 run → 等' },
    { run: { databaseId: 5 }, baseline: null, expected: true, why: '派送前確定沒有 run → 看到的就是' },
    { run: { databaseId: 100 }, baseline: 100, expected: false, why: '就是派送前那一輪 → 等' },
    { run: { databaseId: 99 }, baseline: 100, expected: false, why: '比派送前那一輪還舊 → 等' },
    { run: { databaseId: 101 }, baseline: 100, expected: true, why: '比派送前那一輪新 → 是' },
    { run: { databaseId: '101' }, baseline: 100, expected: true, why: 'gh 回字串 id 也照數值比' },
    { run: { databaseId: 'abc' }, baseline: null, expected: false, why: 'id 不是正整數 → 不認' },
  ]
  for (const row of table) assert.equal(isRunDispatchedAfter(row.run, row.baseline), row.expected, row.why)
  // 基準是誰算的:readLatestRun(同一支讀法)的回傳 → 讀到有 / 讀到沒有 / 讀不到
  const target = { workflowFile: RECOVER_WORKFLOW_FILE, sha: 'b'.repeat(40) }
  assert.equal(dispatchBaselineRunId({ state: 'read', run: null }, target), null)
  assert.equal(dispatchBaselineRunId({ state: 'read', run: { databaseId: 49088835108 } }, target), 49088835108)
  assert.throws(() => dispatchBaselineRunId({ state: 'unreadable', detail: 'HTTP 502' }, target), /讀不到.*不派/)
  assert.throws(() => dispatchBaselineRunId({ state: 'read', run: { databaseId: 'x' } }, target), /不是正整數/)
  assert.throws(() => waitForRun('ajenchen/design-system', RECOVER_WORKFLOW_FILE, target.sha, undefined, { read: () => ({ ok: true, stdout: '[]' }), pause: () => {} }), /基準 run id/)

  // 序列(0.1.0-beta.162 第 14 輪的實況):main sha 上已有一輪失敗的 Recover → 派送前讀基準 → 重派 → 新的那一輪兩次輪詢後才出現
  const sha = target.sha
  const failedOld = { databaseId: 49088835108, status: 'completed', conclusion: 'failure', headSha: sha, event: 'repository_dispatch' }
  const fresh = { databaseId: 49089485210, status: 'queued', conclusion: '', headSha: sha, event: 'repository_dispatch' }
  const timeline = [[failedOld], [failedOld], [failedOld], [fresh, failedOld]] // 第 0 次 = 派送前讀基準
  const replay = () => {
    let reads = 0
    return { read: () => ({ ok: true, stdout: JSON.stringify(timeline[Math.min(reads++, timeline.length - 1)]) }), reads: () => reads }
  }
  const live = replay()
  const baseline = dispatchBaselineRunId(readLatestRun('ajenchen/design-system', RECOVER_WORKFLOW_FILE, sha, { read: live.read }), target)
  assert.equal(baseline, failedOld.databaseId, '基準 = 派送前同 sha 最新那一輪(上一輪失敗的 Recover)')
  const pauses = []
  const watched = waitForRun('ajenchen/design-system', RECOVER_WORKFLOW_FILE, sha, baseline, { read: live.read, pause: ms => pauses.push(ms) })
  assert.equal(watched.databaseId, fresh.databaseId, '必須等到這次派出去的那一輪,不得拿上一輪失敗的')
  assert.equal(pauses.length, 2, '新的一輪出現前每一次都看到舊的那一輪 → 照等')
  // 對照組:舊寫法(Recover 那條不傳基準 = null)在同一個序列,第一次輪詢就把上一輪失敗的當成剛派出去的
  const legacy = replay()
  legacy.read()
  assert.equal(waitForRun('ajenchen/design-system', RECOVER_WORKFLOW_FILE, sha, null, { read: legacy.read, pause: () => {} }).databaseId, failedOld.databaseId)
  // 新的一輪一直沒出現 → 時限內丟錯(可安全重跑),不把舊的那一輪當成新的
  assert.throws(() => waitForRun('ajenchen/design-system', RECOVER_WORKFLOW_FILE, sha, baseline, {
    read: () => ({ ok: true, stdout: JSON.stringify([failedOld]) }), pause: () => {}, attempts: 3,
  }), /no release-recover\.yml run newer than 49088835108/)

  // 呼叫端真的消費同一組函式:Release 與 Recover 同一個做法、派送前讀基準,不再以 watchWorkflowFile === publishWorkflow.file 分流
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.ok(!/watchWorkflowFile === workflow\.automation\.publishWorkflow\.file/.test(publishBlock), 'publish 段不得再依 workflow 分流基準')
  assert.ok(!/previousRunId/.test(publishBlock), '不得再用觀測時的 publishRun 當基準(只有 Release 那條有)')
  const baselineAt = publishBlock.indexOf('dispatchBaselineRunId(')
  const dispatchAt = publishBlock.indexOf('for (const operation of publishPlan.operations)')
  assert.ok(baselineAt > 0 && dispatchAt > baselineAt, '基準必須在派送前讀')
  assert.match(publishBlock, /readLatestRun\(observation\.repository, publishPlan\.watchWorkflowFile, publishPlan\.watchSha\)/, '基準讀的是要等的那支 workflow、那個 sha')
  assert.match(publishBlock, /waitForRun\(observation\.repository, publishPlan\.watchWorkflowFile, publishPlan\.watchSha, baselineRunId\)/)
})

test('BL-486:release-source/ 是自動化分支 —— 登記在機器正本、與 release.yml 對得上、不推不開 PR、分支清理排除', () => {
  const entry = automationBranchNamespace(workflow, `${RELEASE_SOURCE_PREFIX}v1.2.3`)
  assert.ok(entry, 'release-workflow.json 要登記 release-source/')
  assert.equal(entry.chatWorkingBranch, false)
  assert.equal(entry.cleanup, 'excluded')
  assert.equal(entry.createdBy, `.github/workflows/${workflow.automation.publishWorkflow.file}`)
  assert.match(entry.reason, /1 chat = 1 working branch \+ 1 PR/, '說明要寫明它不算進 1 chat = 1 branch')
  assert.equal(automationBranchNamespace(workflow, 'pkg/b163-eng1'), null)
  assert.equal(automationBranchNamespace(workflow, 'feature/release-source/x'), null, '只認開頭')
  // 使用者 2026-12-30 定:GitHub 上不加保護規則;desired 裡不准有套在這個命名空間的
  const desired = JSON.parse(readFileSync(resolve(ROOT, 'infra/governance/desired/github.json'), 'utf8'))
  assert.ok(!desired.profiles['design-system-authority'].rulesets.some(item => item.conditions.ref_name.include.some(ref => ref.startsWith(`refs/heads/${entry.prefix}`))), 'desired 不准有 release-source 的規則集')
  const release = readFileSync(resolve(ROOT, entry.createdBy), 'utf8')
  assert.match(release, new RegExp(`ref="heads/${entry.prefix.replace('/', '\\/')}\\$RELEASE_TAG"`), 'release.yml 建的分支名要在登記的命名空間裡')
  // 驗證層:沒登記 → validateReleaseWorkflow 擋
  const unregistered = structuredClone(workflow)
  unregistered.automation.automationBranchNamespaces = []
  assert.throws(() => validateReleaseWorkflow(unregistered), /must register release-source\//)
  // 不推、不開 PR(合併的 --delete-branch 只刪 PR head,PR 開不出來就刪不到它)
  assert.throws(() => buildBranchPushArgs(workflow, 'release-source/v1.2.3'), /automation branch/)
  assert.throws(() => buildPullRequestCreateArgs(workflow, 'release-source/v1.2.3'), /automation branch/)
  // 分支清理(scripts/tools/branch-cleanup.mjs):release-source 指向 tag commit、必為 main 祖先,照「已合併」判準會被刪 —— 必須跳過,且不需要憑證
  const repo = mkdtempSync(join(tmpdir(), 'branch-cleanup-'))
  const home = mkdtempSync(join(tmpdir(), 'branch-cleanup-home-'))
  try {
    const env = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' }
    const git = args => assert.equal(spawnSync('git', args, { cwd: repo, env }).status, 0, `git ${args.join(' ')}`)
    git(['init', '-q', '-b', 'main'])
    git(['commit', '-q', '--allow-empty', '-m', 'tag commit'])
    git(['branch', 'release-source/v1.2.3'])
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD'])
    // 以字面路徑啟動(harness 來源政策:node 的腳本參數必須是字面字串,infra/governance/lib/harness-source-inventory.mjs nodePreScriptArgvState)
    const cleanup = spawnSync(process.execPath, ['scripts/tools/branch-cleanup.mjs', 'ajenchen/design-system', repo, 'release-source/v1.2.3'], { cwd: ROOT, env, encoding: 'utf8' })
    assert.equal(cleanup.status, 0, cleanup.stdout + cleanup.stderr)
    assert.match(cleanup.stdout, /skip\(自動化分支 release-source\/\*/)
    assert.equal(spawnSync('git', ['rev-parse', '--verify', 'refs/heads/release-source/v1.2.3'], { cwd: repo, env }).status, 0, '分支還在')
  } finally {
    rmSync(repo, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  }
})

test('orchestrator creates a missing branch PR automatically', () => {
  assert.deepEqual(buildBranchPushArgs(workflow, 'agent/release-ssot'), [
    'push', '--set-upstream', 'origin', 'HEAD:refs/heads/agent/release-ssot',
  ])
  assert.deepEqual(buildPullRequestCreateArgs(workflow, 'agent/release-ssot'), [
    'pr', 'create', '--repo', 'ajenchen/design-system', '--base', 'main', '--head', 'agent/release-ssot', '--fill', '--draft',
  ])
  assert.throws(() => buildPullRequestCreateArgs(workflow, 'main'), /working branch/)
  assert.throws(() => buildBranchPushArgs(workflow, 'main'), /working branch/)
  assert.throws(() => buildBranchPushArgs(workflow, '--force'), /invalid release branch/)
  const lookup = buildPullRequestLookupArgs('ajenchen/design-system', 'agent/release-ssot')
  assert.deepEqual(lookup.allStates.slice(0, 8), [
    'pr', 'list', '--repo', 'ajenchen/design-system', '--state', 'all', '--head', 'agent/release-ssot',
  ], 'merged PR lookup must survive remote branch deletion')
})

test('consumer dispatches exact release identity and requires a protected-main PR', () => {
  const template = workflow.automation.consumers[0]
  assert.equal(template.delivery, 'release-published-pr')
  assert.equal('dispatchEvent' in template, false, 'release-published template mirror must not receive a duplicate repository dispatch')

  const target = workflow.automation.consumers[1]
  const operation = buildConsumerDispatch(target, {
    version: '1.2.3',
    tag: 'v1.2.3',
    commit: 'c'.repeat(40),
  })
  assert.deepEqual(operation.args, ['api', '--method', 'POST', 'repos/ajenchen/workspace/dispatches', '--input', '-'])
  assert.deepEqual(JSON.parse(operation.input), {
    event_type: 'design-system-published',
    client_payload: { version: '1.2.3', tag: 'v1.2.3', commit: 'c'.repeat(40) },
  })
  assert.equal(target.delivery, 'repository-dispatch-pr')
  assert.throws(() => buildConsumerDispatch({ ...target, delivery: 'direct-main' }, {
    version: '1.2.3', tag: 'v1.2.3', commit: 'c'.repeat(40),
  }), /not repository-dispatch driven/)

  const publishedTemplate = buildPublishedTemplatePullRequestCreateArgs(template, {
    version: '1.2.3-beta.4',
    commit: 'd'.repeat(40),
  })
  assert.equal(publishedTemplate.branch, 'automation/release-v1.2.3-beta.4')
  assert.deepEqual(publishedTemplate.args, [
    'pr', 'create', '--repo', 'ajenchen/ds-product-template',
    '--head', 'automation/release-v1.2.3-beta.4', '--base', 'main',
    '--title', 'chore: mirror design system v1.2.3-beta.4',
    '--body', `Generated from published design-system release v1.2.3-beta.4 at ${'d'.repeat(40)}.`,
  ])
})

test('public commands and cross-agent instructions expose only the canonical release entrypoints', () => {
  const scripts = readJson(resolve(ROOT, 'package.json')).scripts
  const orchestrator = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.equal(scripts['release:auto'], 'node scripts/tools/release-orchestrator.mjs auto')
  assert.equal(scripts['release:status'], 'node scripts/tools/release-orchestrator.mjs status')
  assert.match(orchestrator, /maxBuffer:\s*16 \* 1024 \* 1024/, 'long-running gh watch output must not exhaust the default child-process buffer')
  assert.match(orchestrator, /no \(\?:required \)\?checks reported/i, 'a newly created PR without attached checks must remain pending')
  assert.match(orchestrator, /requiredChecks\.length === 0/, 'release:auto must retry while GitHub attaches required checks')
  assert.match(orchestrator, /buildBranchPushArgs/, 'release:auto must publish the exact local branch before creating or advancing its PR')
  for (const retired of ['release:preflight', 'release:stage-recover', 'release:approve', 'release:promote', 'release:reject-stage', 'release:finalize-verify']) {
    assert.equal(retired in scripts, false, `${retired} remains a public release path`)
  }

  const agents = readFileSync(resolve(ROOT, 'AGENTS.md'), 'utf8')
  const claude = readFileSync(resolve(ROOT, 'CLAUDE.md'), 'utf8')
  const runbook = readFileSync(resolve(ROOT, 'docs/npm-native-staged-release.md'), 'utf8')
  const productAgentSource = readFileSync(resolve(ROOT, 'scripts/fork-role-sources/AGENTS.product.md'), 'utf8')
  const generatedForkAgent = readFileSync(resolve(ROOT, 'packages/design-system/ds-canonical/fork/AGENTS.md'), 'utf8')
  const generatedTemplateAgent = readFileSync(resolve(ROOT, 'template/ds-product-template/AGENTS.md'), 'utf8')
  for (const text of [agents, runbook]) assert.match(text, /pr-checks.*merge.*publish.*readback.*consumer/s)
  assert.match(agents, /infra\/governance\/release-workflow\.json/)
  assert.match(claude, /^@AGENTS\.md\n/)
  assert.match(claude, /infra\/governance\/release-workflow\.json/)
  assert.match(productAgentSource, /infra\/governance\/release-workflow\.json/)
  assert.match(productAgentSource, /pr-checks.*merge.*publish.*readback.*consumer/s)
  for (const generated of [generatedForkAgent, generatedTemplateAgent]) {
    assert.match(generated, /infra\/governance\/release-workflow\.json/)
    assert.match(generated, /pr-checks.*merge.*publish.*readback.*consumer/s)
    assert.match(generated, /Deep Audit.*single branch|Deep Audit.*單一 branch/s)
    assert.match(generated, /publish.*iteration\/test loop/s)
  }
})

test('manifest and build graph bind the canonical source, orchestrator, schema, tests, and product projections', () => {
  const manifest = readJson(resolve(ROOT, 'packages/governance/canonical/manifest.json'))
  const paths = new Set(manifest.sources.map(source => source.path))
  for (const path of [
    '.github/workflows/release.yml',
    'infra/governance/release-workflow.json',
    'infra/governance/schemas/release-workflow.schema.json',
    'infra/governance/test/release-workflow.test.mjs',
    'scripts/tools/release-orchestrator.mjs',
    'scripts/tools/release-npm-publish.mjs',
    'scripts/tools/release-npm-readback.mjs',
    'scripts/tools/release-github-release.mjs',
  ]) assert.equal(paths.has(path), true, `${path} is missing from the canonical release manifest`)
  assert.equal(paths.has('.github/workflows/release-finalize.yml'), false, 'retired finalizer workflow remains in the canonical release manifest')

  const graph = loadGovernanceBuildGraph()
  const forkSources = new Set(graph.stages.find(stage => stage.id === 'fork-template').sources)
  assert.equal(forkSources.has('infra/governance/release-workflow.json'), true)
  assert.equal(forkSources.has('infra/governance/schemas/release-workflow.schema.json'), true)
  const controlPlaneSources = new Set(graph.stages.find(stage => stage.id === 'control-plane').sources)
  for (const path of [
    '.github/workflows/release.yml',
    'infra/governance/release-workflow.json',
    'infra/governance/schemas/release-workflow.schema.json',
    'infra/governance/test/release-workflow.test.mjs',
    'scripts/tools/release-orchestrator.mjs',
    'scripts/tools/release-npm-publish.mjs',
    'scripts/tools/release-npm-readback.mjs',
    'scripts/tools/release-github-release.mjs',
  ]) assert.equal(controlPlaneSources.has(path), true, `${path} is missing from the control-plane graph`)
  assert.equal(controlPlaneSources.has('.github/workflows/release-finalize.yml'), false, 'retired finalizer workflow remains in the control-plane graph')
})

test('release consent is bound to the working branch, not to a single commit', () => {
  // 2026-09-20 錨例:receipt 原本以 <headSha>.json 命名,發版必經的版號 bump 就讓它失效,
  // user 為同一份工作說了六次「發版」。改綁分支(= 該 PR,預覽連結本來就是每個 PR 一條)。
  // 夾具 = 對過紀錄、是 user 打的收據(0.1.0-beta.168 包 consentrel ⑤ 起沒有核對結果的收據一律不覆蓋;本段只驗綁定)
  const receipt = { schemaVersion: 2, branch: 'claude/x', consentedHeadSha: 'a'.repeat(40), quote: '發版', ...VERIFIED_CONSENT }
  const other = 'b'.repeat(40)

  // 放行:同分支、head 沒變 / 只動了不進 bundle 的東西(版號、腳本、治理)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/x', headSha: 'a'.repeat(40) }).ok, true)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/x', headSha: other, productFilesChanged: false }).ok, true)

  // 仍然擋:同意之後預覽看得見的東西又變了 → 要重新確認(user 同意的是他看過的那個畫面)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/x', headSha: other, productFilesChanged: true }).ok, false)
  // 仍然擋:換一條分支 = 換一份工作(2026-09-02 事故就是這格)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/y', headSha: 'a'.repeat(40) }).ok, false)
  // 仍然擋:沒有 receipt / 缺 user 逐字原話
  assert.equal(consentCoversHead({ receipt: null, branch: 'claude/x', headSha: other }).ok, false)
  assert.equal(consentCoversHead({ receipt: { ...receipt, quote: '   ' }, branch: 'claude/x', headSha: 'a'.repeat(40) }).ok, false)

  // 舊格式(綁 commit)仍相容,但只認它自己那一個 commit
  const legacy = { schemaVersion: 1, headSha: 'a'.repeat(40), branch: 'claude/x', quote: '發版', ...VERIFIED_CONSENT }
  assert.equal(consentCoversHead({ receipt: legacy, branch: 'claude/x', headSha: 'a'.repeat(40) }).ok, true)
  assert.equal(consentCoversHead({ receipt: legacy, branch: 'claude/x', headSha: other }).ok, false)
})

test('consumer sync PRs are opened by the orchestrator, and every one it opens is recognizable', () => {
  // 2026-09-20:GitHub 不讓自家 GITHUB_TOKEN 開出來的 PR 觸發 workflow,所以
  // repository-dispatch consumer 的 audit.yml 永遠停在 action_required,而出處判定要求必過
  // check 綁在 PR head 上產生 —— 結構上湊不齊,beta.135/136/137/138 每次都要人工把 PR 關掉再開。
  // 旁邊的 published-template 三次都沒卡,差別只有「PR 由 orchestrator 用 canonical token 開」。
  const commit = 'e'.repeat(40)
  const version = '9.9.9-beta.1'
  for (const target of workflow.automation.consumers) {
    const op = buildConsumerPullRequestCreateArgs(target, { version, commit })
    const title = op.args[op.args.indexOf('--title') + 1]
    const body = op.args[op.args.indexOf('--body') + 1]
    const row = { state: 'OPEN', headRefName: op.branch, baseRefName: target.defaultBranch, title, body }
    // 開了卻認不出來 = 等於沒開(下一輪會再開一個,或永遠等不到)
    assert.equal(matchesConsumerPullRequest(target, row, version, commit), true, `${target.repository}: 自己開的 PR 認不出來`)
    // 身分綁定仍然嚴格:版號、commit、關閉狀態任一不符都不得誤認
    assert.equal(matchesConsumerPullRequest(target, row, '0.0.0', commit), false)
    assert.equal(matchesConsumerPullRequest(target, row, version, 'f'.repeat(40)), false)
    assert.equal(matchesConsumerPullRequest(target, { ...row, state: 'CLOSED' }, version, commit), false)
    assert.equal(matchesConsumerPullRequest(target, { ...row, baseRefName: 'other' }, version, commit), false)
  }
  // 既有薄包裝的語意不變:只接 published-template
  const dispatchTarget = workflow.automation.consumers.find(c => c.delivery === 'repository-dispatch-pr')
  assert.throws(() => buildPublishedTemplatePullRequestCreateArgs(dispatchTarget, { version, commit }),
    /not published-template driven/)
  // 壞輸入仍 fail closed
  assert.throws(() => buildConsumerPullRequestCreateArgs(dispatchTarget, { version, commit: 'nope' }), /release commit/)
  assert.throws(() => buildConsumerPullRequestCreateArgs(dispatchTarget, { version: 'nope', commit }), /version/)
})

test('consumer 沒有 PR 時的下一步:「已派工」與「已開 PR」是兩件事', () => {
  // ── 真正的回歸:beta.139 那條**序列** ───────────────────────────────────
  // 靜態幾格全對也可能漏掉這個 bug —— 它只在「派工之後分支才出現」這個順序上發作。
  const wm = { delivery: 'repository-dispatch-pr' }
  let dispatched = false
  let opened = false

  // 第 1 圈:sync workflow 還沒把分支推上來 → 派工
  let a = consumerStepAction({ ...wm, branchExists: false, dispatched, pullRequestOpened: opened })
  assert.equal(a, 'dispatch')
  dispatched = true

  // 第 2 圈:分支還在路上 → 等,但**不可以**重派(重派會重跑一次 sync workflow)
  a = consumerStepAction({ ...wm, branchExists: false, dispatched, pullRequestOpened: opened })
  assert.equal(a, 'wait')

  // 第 3 圈:分支出現了 → **必須開 PR**。
  // 這一格就是 2026-09-20 的 bug:舊版用同一個旗標擋,這裡會回 'wait' 而永遠開不出 PR,
  // 空轉到 45 分鐘逾時,work-management 停在前一版。
  a = consumerStepAction({ ...wm, branchExists: true, dispatched, pullRequestOpened: opened })
  assert.equal(a, 'create-pr', '派工之後分支才出現 —— 這一圈必須開 PR,不能被「已派工」擋住')
  opened = true

  // 第 4 圈:已經開過了 → 不重複開
  a = consumerStepAction({ ...wm, branchExists: true, dispatched, pullRequestOpened: opened })
  assert.equal(a, 'wait')

  // ── template:分支由上游 release 事件推上來,這裡只等不派工 ──
  const tpl = { delivery: 'release-published-pr' }
  assert.equal(consumerStepAction({ ...tpl, branchExists: false }), 'wait')
  assert.equal(consumerStepAction({ ...tpl, branchExists: false, dispatched: true }), 'wait', 'template 永遠不派工')
  assert.equal(consumerStepAction({ ...tpl, branchExists: true }), 'create-pr')
  assert.equal(consumerStepAction({ ...tpl, branchExists: true, pullRequestOpened: true }), 'wait')
})

test('呼叫端真的用 consumerStepAction,而且兩個旗標沒有被合回一個', () => {
  // 純函式測得再漂亮,呼叫端沒用到就是兩份平行實作 —— 這正是 2026-09-20 學到的那條
  //(判定表全綠、餵它的值卻是另一段程式算的)。
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.match(src, /const action = consumerStepAction\(/, 'executeAutomaticRelease 必須用這支純函式決定下一步')
  assert.match(src, /const dispatchedConsumers = new Set\(\)/)
  assert.match(src, /const openedConsumerPullRequests = new Set\(\)/, '兩件事要兩個集合')
  // 開 PR 之後只能加進 openedConsumerPullRequests;把 repo 加進 dispatchedConsumers 就是舊 bug 復活
  const block = src.slice(src.indexOf('const action = consumerStepAction('))
  const createBranch = block.slice(block.indexOf("if (action === 'create-pr')"), block.indexOf("else if (action === 'dispatch')"))
  assert.doesNotMatch(createBranch, /dispatchedConsumers\.add/, '開 PR 不得標記成「已派工」')
})

test('on-request 的 consumer:第五步不讀、不派工、不算完成條件;template 照做(機制保留,現行設定沒有 consumer 使用)', async () => {
  // 這個機制是為 work-management 加的(user 2026-11-05 原話:「以後WM的升級都不要自動做除非我有特別要求」)。
  // 該 repo 已於 2026-11-25 退場(user 原話:「work-management 那個 repo不要了可以刪掉了」),現行設定裡沒有任何
  // on-request 的 consumer —— 所以機制用一筆合成的 on-request consumer 驗;設定是唯一的開關(`upgrade`),
  // orchestrator 只消費它,不在程式裡另寫 repo 名單。
  const orchestrator = await import('../../../scripts/tools/release-orchestrator.mjs')
  const template = workflow.automation.consumers.find(target => target.repository === 'ajenchen/ds-product-template')
  assert.deepEqual(workflow.automation.consumers.filter(target => target.upgrade === 'on-request'), [],
    '現行設定沒有 on-request 的 consumer;之後若有,這支測試要改回直接用真實設定驗')
  assert.equal(workflow.automation.consumers.some(target => target.repository === 'ajenchen/work-management'), false,
    'work-management 已退場,不得留在發版設定裡')
  assert.notEqual(template?.upgrade, 'on-request', 'template 照舊自動升級')
  const onRequest = { ...template, repository: 'acme/on-request-product', upgrade: 'on-request', dispatchEvent: 'design-system-published', delivery: 'repository-dispatch-pr' }
  const consumers = [template, onRequest]
  const consumerStep = workflow.steps.find(step => step.id === 'consumer')
  assert.deepEqual(consumerStep.completion, ['template-main-exact-version', 'actions-bound-consumer-check-provenance'], '第五步的完成條件只有 template')

  assert.equal(typeof orchestrator.selectReleaseConsumers, 'function', 'orchestrator 必須有一支挑「這一輪要升級哪些 consumer」的純函式')
  // 沒要求 → 只有 template
  const auto = orchestrator.selectReleaseConsumers(consumers, [])
  assert.deepEqual(auto.map(target => target.repository), ['ajenchen/ds-product-template'])
  // user 明確要求 → on-request 的才加進來(要求只認 repository 全名)
  const requested = orchestrator.selectReleaseConsumers(consumers, ['acme/on-request-product'])
  assert.deepEqual(requested.map(target => target.repository).sort(), ['acme/on-request-product', 'ajenchen/ds-product-template'])
  assert.deepEqual(orchestrator.requestedConsumersFromEnv({}), [])
  assert.deepEqual(orchestrator.requestedConsumersFromEnv({ RELEASE_REQUESTED_CONSUMERS: ' acme/on-request-product , ' }), ['acme/on-request-product'])

  // 第五步的狀態只看這一輪要升級的 consumer:template 完成 → complete,on-request 的沒被讀也不卡
  const observation = {
    onProtectedMain: true,
    pullRequest: null,
    releaseCommitSha: 'a'.repeat(40),
    tagCommitSha: 'a'.repeat(40),
    protectedMainSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' },
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    publishedConsumer: { databaseId: 7, status: 'completed', conclusion: 'success' },
    consumers: auto.map(target => ({ ...target, exactVersion: true, checkReadback: { trusted: true } })),
  }
  assert.equal(buildFiveStepStatus(workflow, observation).at(-1).status, 'complete')
  // 對照組:同一份 observation 但把沒升級的 on-request consumer 放回去 = 修前的行為 → 第五步卡 pending
  const before = { ...observation, consumers: [...observation.consumers, { ...onRequest, exactVersion: false, checkReadback: { trusted: false } }] }
  assert.equal(buildFiveStepStatus(workflow, before).at(-1).status, 'pending')

  // 呼叫端真的消費這支純函式(否則判定表全綠、實際仍去讀 / 派工沒被要求的 consumer)
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const collect = src.slice(src.indexOf('export function collectLiveObservation('), src.indexOf('return {', src.indexOf('export function collectLiveObservation(')))
  assert.match(collect, /selectReleaseConsumers\(consumers, requestedConsumersFromEnv\(\)\)/, 'collectLiveObservation 必須先挑這一輪的 consumer')
  assert.doesNotMatch(collect, /\bconsumers\.map\(/, '不得直接對設定裡全部 consumer 做讀回')
})

test('產品 canary(merge: consumer-owned):發版自動開升級 PR,但它不是第五步的完成條件 —— 沒合併、檢查紅,發版照樣完成', async () => {
  // user 2026-11-25 原話:「此外，設計系統 repo 要把 canary 換成 ajenchen/workspace，換過來之後，設計系統出新版時，
  // 這個 repo 也會自動收到升級 PR。」「只開 PR、不等合併」這個區分是 AI 的工程判斷(依據 AGENTS.md
  // 「Decision／Engineering Authority」:preview-canary 是附加 assurance,不得進入標準五步的 blocking graph)。
  const selection = await import('../../../scripts/lib/release-consumer-selection.mjs')
  const template = workflow.automation.consumers.find(target => target.repository === 'ajenchen/ds-product-template')
  const canary = workflow.automation.consumers.find(target => target.repository === 'ajenchen/workspace')

  // 設定:canary 每次發版都被選中(automatic)、走 repository dispatch、合併歸它自己;template 照舊
  assert.equal(canary?.upgrade, 'automatic', '產品 canary 每次發版都要自動收到升級 PR,不是 on-request')
  assert.equal(canary.merge, 'consumer-owned')
  assert.equal(canary.delivery, 'repository-dispatch-pr', '產品 repo 不能走 template 那條整包鏡像覆寫的路')
  assert.equal(canary.dispatchEvent, 'design-system-published')
  assert.equal('merge' in template, false, 'template 省略 merge = automatic:照舊由 orchestrator 合併並讀回')
  assert.deepEqual(selectReleaseConsumers(workflow.automation.consumers, []).map(target => target.repository),
    ['ajenchen/ds-product-template', 'ajenchen/workspace'], '兩個都被選中:template 要合併,canary 要開 PR')
  assert.deepEqual(workflow.automation.consumers.map(target => [target.repository, selection.consumerBlocksRelease(target)]),
    [['ajenchen/ds-product-template', true], ['ajenchen/workspace', false]])

  // 判定表:省略 = automatic = 算完成條件;consumer-owned = 不算
  assert.equal(selection.consumerMergeMode({ repository: 'acme/omitted' }), 'automatic')
  assert.equal(selection.consumerBlocksRelease({ repository: 'acme/omitted' }), true)
  assert.equal(selection.consumerBlocksRelease({ repository: 'acme/explicit', merge: 'automatic' }), true)
  assert.equal(selection.consumerBlocksRelease({ repository: 'acme/canary', merge: 'consumer-owned' }), false)
  assert.equal(consumerBlocksRelease, selection.consumerBlocksRelease, 'orchestrator 只能 re-export 共用那一支')

  // 第五步:template 已合併並讀回;canary 什麼都還沒發生(沒 PR、沒合併、檢查讀不到)→ 發版仍完成
  const done = { exactVersion: true, checkReadback: { trusted: true } }
  const observation = (consumers) => ({
    onProtectedMain: true,
    pullRequest: null,
    releaseCommitSha: 'a'.repeat(40),
    tagCommitSha: 'a'.repeat(40),
    protectedMainSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' },
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    publishedConsumer: { databaseId: 7, status: 'completed', conclusion: 'success' },
    consumers,
  })
  const canaryStates = {
    '還沒有 PR': { exactVersion: false, pullRequest: null, checkReadback: { trusted: false } },
    'PR 開著、必過檢查紅': { exactVersion: false, pullRequest: { state: 'OPEN', url: 'https://github.com/ajenchen/workspace/pull/9', requiredChecks: [{ bucket: 'fail', name: 'Verify consumer' }] }, checkReadback: { trusted: false } },
    'PR 開著、還沒合併': { exactVersion: false, pullRequest: { state: 'OPEN', url: 'https://github.com/ajenchen/workspace/pull/9', requiredChecks: [{ bucket: 'pass' }] }, checkReadback: { trusted: true } },
    '讀不到它': { exactVersion: false, pullRequest: null, checkReadback: { trusted: false }, readError: 'HTTP 403' },
  }
  for (const [label, state] of Object.entries(canaryStates)) {
    const consumers = [{ ...template, ...done }, { ...canary, ...state }]
    assert.equal(buildFiveStepStatus(workflow, observation(consumers)).at(-1).status, 'complete', `canary ${label}:發版仍完成`)
    // 對照組(弄壞判斷式):同一份讀回,但把 canary 當成一般 consumer(拿掉 merge)= 沒有這個區分時的行為 → 卡 pending
    const withoutDistinction = [{ ...template, ...done }, { ...canary, ...state, merge: undefined }]
    assert.equal(buildFiveStepStatus(workflow, observation(withoutDistinction)).at(-1).status, 'pending', `對照組 ${label}:沒有這個區分就會卡住發版`)
  }
  // 反方向也要守住:canary 自己升好了,不能讓還沒合併的 template 被當成完成
  assert.equal(buildFiveStepStatus(workflow, observation([
    { ...template, exactVersion: false, checkReadback: { trusted: false } }, { ...canary, ...done },
  ])).at(-1).status, 'pending', 'template 仍是完成條件')

  // 設定層:不得把每個 consumer 都標成 consumer-owned(完成條件會變成空集合、零筆證據報完成)
  const everyoneOwnsMerge = structuredClone(workflow)
  for (const target of everyoneOwnsMerge.automation.consumers) target.merge = 'consumer-owned'
  assert.throws(() => validateReleaseWorkflow(everyoneOwnsMerge), /at least one automatically upgraded consumer must be a completion condition/)
  const unknownMerge = structuredClone(workflow)
  unknownMerge.automation.consumers[1].merge = 'whenever'
  assert.throws(() => validateReleaseWorkflow(unknownMerge), /merge must be automatic or consumer-owned/)

  // schema 與程式同一組值
  const schema = readJson(resolve(GOVERNANCE_ROOT, 'schemas/release-workflow.schema.json'))
  assert.deepEqual(schema.$defs.consumerMerge.enum, ['automatic', 'consumer-owned'])
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema)
  assert.equal(validate(workflow), true, JSON.stringify(validate.errors))
  assert.equal(validate(unknownMerge), false, 'schema 也要擋未知的 merge 值')
})

test('產品 canary 的下一步判定表:派工 → 等分支 → 開 PR → 到此為止;沒有「合併」這個輸出', () => {
  const canary = { delivery: 'repository-dispatch-pr' }
  // 序列(跟一般 consumer 同一條:派工之後分支才出現)
  assert.equal(consumerOwnedStepAction({ ...canary, branchExists: false }), 'dispatch')
  assert.equal(consumerOwnedStepAction({ ...canary, branchExists: false, dispatched: true }), 'wait', '已派工、分支還沒上來:等,不重派')
  assert.equal(consumerOwnedStepAction({ ...canary, branchExists: true, dispatched: true }), 'create-pr')
  assert.equal(consumerOwnedStepAction({ ...canary, branchExists: true, dispatched: true, pullRequestOpened: true }), 'wait')
  // PR 一旦存在就沒有事要做 —— 不論開著、已被它自己合併;它的 main 已是這一版也一樣
  assert.equal(consumerOwnedStepAction({ ...canary, hasPullRequest: true, branchExists: true }), 'settled')
  assert.equal(consumerOwnedStepAction({ ...canary, exactVersion: true }), 'settled')
  // 窮舉:任何輸入組合都不會回「合併」
  const outputs = new Set()
  for (const exactVersion of [false, true]) for (const hasPullRequest of [false, true]) for (const branchExists of [false, true])
    for (const dispatched of [false, true]) for (const pullRequestOpened of [false, true]) for (const delivery of ['repository-dispatch-pr', 'release-published-pr']) {
      outputs.add(consumerOwnedStepAction({ exactVersion, hasPullRequest, branchExists, dispatched, pullRequestOpened, delivery }))
    }
  assert.deepEqual([...outputs].sort(), ['create-pr', 'dispatch', 'settled', 'wait'])

  // 現況(回報用)
  assert.equal(consumerOwnedUpgradeState({ exactVersion: true }), 'up-to-date')
  assert.equal(consumerOwnedUpgradeState({ pullRequest: { state: 'MERGED' } }), 'merged')
  assert.equal(consumerOwnedUpgradeState({ pullRequest: { state: 'OPEN' } }), 'pull-request-open')
  assert.equal(consumerOwnedUpgradeState({}), 'awaiting-pull-request')
  assert.equal(consumerOwnedUpgradeState({ readError: 'HTTP 403', pullRequest: { state: 'OPEN' } }), 'unreadable', '讀不到不得看起來像有結果')
  const summary = summarizeConsumerOwnedUpgrades({
    version: '1.2.3',
    consumers: [
      { repository: 'ajenchen/ds-product-template', exactVersion: false },
      { repository: 'ajenchen/workspace', merge: 'consumer-owned', upgradeVersion: '1.2.2', pullRequest: { state: 'OPEN', url: 'https://github.com/ajenchen/workspace/pull/9', requiredChecks: [{ bucket: 'fail', name: 'Verify consumer' }] } },
    ],
  })
  assert.deepEqual(summary, [{ repository: 'ajenchen/workspace', version: '1.2.2', state: 'pull-request-open', pullRequest: 'https://github.com/ajenchen/workspace/pull/9', checks: 'failed' }],
    '只列 consumer-owned 的;版本是它接得上的那一版;檢查紅照實講')
  const [line] = formatConsumerOwnedUpgradeLines(summary)
  assert.match(line, /ajenchen\/workspace/)
  assert.match(line, /https:\/\/github\.com\/ajenchen\/workspace\/pull\/9/)
  assert.match(line, /failed/)

  // BL-533 C S5:手上是退出升級鏈的版本(upgradeBlocked)→ 現況 blocked,summary 帶出那筆登記,release:status 印 ⚠️(不是告知用的 ⓘ)
  const entry = { version: '0.1.0-beta.164', previous: '0.1.0-beta.163', stopsWith: 'x', reason: 'y' }
  assert.equal(consumerOwnedUpgradeState({ upgradeBlocked: entry }), 'blocked')
  assert.equal(consumerOwnedUpgradeState({ exactVersion: true, upgradeBlocked: entry }), 'up-to-date', '已經是這一版就不算擋')
  const blockedSummary = summarizeConsumerOwnedUpgrades({ version: '0.1.0-beta.166', consumers: [{ repository: 'ajenchen/workspace', merge: 'consumer-owned', upgradeVersion: '0.1.0-beta.165', upgradeBlocked: entry }] })
  assert.deepEqual(blockedSummary, [{ repository: 'ajenchen/workspace', version: '0.1.0-beta.165', state: 'blocked', pullRequest: null, checks: null, blocked: entry }])
  const [blockedLine] = formatConsumerOwnedUpgradeLines(blockedSummary)
  assert.match(blockedLine, /^\s+⚠️ ajenchen\/workspace/, '接不上要用要處理的標記,不是 ⓘ')
  assert.match(blockedLine, /0\.1\.0-beta\.164 was withdrawn from the upgrade chain/)
  assert.match(blockedLine, /不派工、不開 PR、不擋發版/)
})

test('BL-533 C S1:orchestrator 自動合併的 consumer 只准是範本鏡像(release-published-pr);跑升級交易的只能 consumer-owned', () => {
  // 現行設定過得了
  assert.equal(validateReleaseWorkflow(workflow), workflow)
  for (const target of workflow.automation.consumers) {
    assert.ok(consumerMergeMode(target) !== 'automatic' || target.delivery === 'release-published-pr', `${target.repository}`)
  }
  // 兩面:把 workspace(repository-dispatch-pr)改成 automatic(拿掉 merge)→ 擋;範本鏡像改成 consumer-owned → 照過
  const automaticUpgrade = structuredClone(workflow)
  const workspace = automaticUpgrade.automation.consumers.find(target => target.delivery !== 'release-published-pr')
  assert.ok(workspace, '夾具:現行設定要有一個跑升級交易的 consumer')
  delete workspace.merge
  assert.throws(() => validateReleaseWorkflow(automaticUpgrade), /merge automatic.*release-published-pr.*C S1/)
  // 對照組:同一個 consumer 寫明 merge: consumer-owned(現行設定)→ 過;寫明 merge: automatic → 照樣擋(不是只看欄位在不在)
  workspace.merge = 'consumer-owned'
  assert.doesNotThrow(() => validateReleaseWorkflow(automaticUpgrade))
  workspace.merge = 'automatic'
  assert.throws(() => validateReleaseWorkflow(automaticUpgrade), /C S1/)
})

test('五步完成之後為產品 canary 多看幾圈:有期限、--no-wait 不等、失敗不重試,而且永遠不讓發版失敗', () => {
  const t0 = 1_000_000
  const deadline = t0 + CONSUMER_OWNED_FOLLOW_UP_MS
  for (const [label, input, expected] of [
    ['沒有這類 consumer', { outcomes: [], now: t0, deadline }, 'return'],
    ['都沒事了', { outcomes: ['settled'], now: t0, deadline }, 'return'],
    ['剛派工 / 剛開 PR:馬上再讀一次,讓回報帶到結果', { outcomes: ['acted'], now: t0, deadline }, 'observe'],
    ['已派工、分支還沒上來:期限內等', { outcomes: ['waiting'], now: t0, deadline }, 'wait'],
    ['期限到:收工', { outcomes: ['waiting'], now: deadline, deadline }, 'return'],
    ['期限到(剛動作完也一樣)', { outcomes: ['acted'], now: deadline + 1, deadline }, 'return'],
    ['--no-wait:不等', { outcomes: ['waiting'], now: t0, deadline, noWait: true }, 'return'],
    ['--no-wait:剛動作完也不多看', { outcomes: ['acted'], now: t0, deadline, noWait: true }, 'return'],
    ['讀不到 / 動作失敗:不重試', { outcomes: ['failed'], now: t0, deadline }, 'return'],
    ['一個失敗、一個還在等:繼續等那一個', { outcomes: ['failed', 'waiting'], now: t0, deadline }, 'wait'],
    ['期限沒給:不等(不得變成無限等)', { outcomes: ['waiting'], now: t0 }, 'return'],
  ]) assert.equal(consumerOwnedFollowUp(input), expected, label)
  assert.ok(CONSUMER_OWNED_FOLLOW_UP_MS > 0 && CONSUMER_OWNED_FOLLOW_UP_MS < 45 * 60 * 1000, '多看的時間必須遠小於整條流程的期限')

  // 呼叫端真的消費這些純函式,而且這條路沒有合併、沒有因為它丟錯的出口
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const advance = src.slice(src.indexOf('function advanceConsumerOwnedUpgrades('), src.indexOf('export function executeAutomaticRelease('))
  assert.match(advance, /const step = consumerOwnedStepAction\(/, '下一步由純函式決定')
  assert.doesNotMatch(advance, /'pr', 'merge'/, '產品 canary 的 PR 永遠不由這裡合併')
  assert.doesNotMatch(advance, /invariant\(/, '它的任何狀態都不得讓發版丟錯')
  assert.match(advance, /if \(error instanceof HumanBoundaryError\) throw error/, '只有登入類邊界往上丟')
  const runner = src.slice(src.indexOf('export function executeAutomaticRelease('))
  assert.match(runner, /const next = consumerOwnedFollowUp\(\{/, '五步完成之後由純函式決定要不要多看')
  assert.match(runner, /consumerOwnedFollowUpDeadline \?\?= Math\.min\(Date\.now\(\) \+ CONSUMER_OWNED_FOLLOW_UP_MS, deadline\)/, '多看的期限不得超過整條流程的期限')
  assert.match(runner, /invariant\(noWait \|\| consumerOwnedFollowUpDeadline !== null \|\| Date\.now\(\) <= deadline,/, '五步完成之後不得再丟「沒收斂」')
  assert.match(runner, /for \(const target of observation\.consumers\.filter\(consumerBlocksRelease\)\.filter\(/, '合併 / 丟錯那條路只走完成條件內的 consumer')
  const status = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function collectLiveObservation('))
  assert.match(status, /observation\.consumers\.filter\(consumerBlocksRelease\)\s*\.every\(/, '第五步的狀態只看完成條件內的 consumer')
  const collect = src.slice(src.indexOf('export function collectLiveObservation('), src.indexOf('export function productChangeSinceBaseline('))
  assert.match(collect, /if \(consumerBlocksRelease\(target\) \|\| error instanceof HumanBoundaryError\) throw error/, '讀不到產品 canary 不得讓整份讀回丟錯')
})

test('consumer 選法判定表(scripts/lib/release-consumer-selection.mjs 唯一實作):automatic / on-request 沒要求 / on-request 有要求 / 省略欄位', async () => {
  // on-request 的由來:user 2026-11-05 原話「以後WM的升級都不要自動做除非我有特別要求」(work-management 已於 2026-11-25 退場)。
  // orchestrator 第五步與深度稽核 dim 64/66 證據必須是同一支 —— 兩處各寫一份,
  // 就會出現「發版沒升它、稽核卻要它的證據」→ 下一個 AI 為了讓它綠而去升不該升的 consumer。
  const selection = await import('../../../scripts/lib/release-consumer-selection.mjs')
  const orchestrator = await import('../../../scripts/tools/release-orchestrator.mjs')
  assert.equal(orchestrator.selectReleaseConsumers, selection.selectReleaseConsumers, 'orchestrator 只能 re-export 共用那一支')
  assert.equal(orchestrator.requestedConsumersFromEnv, selection.requestedConsumersFromEnv, 'orchestrator 只能 re-export 共用那一支')
  const orchestratorSource = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.doesNotMatch(orchestratorSource, /export function (selectReleaseConsumers|requestedConsumersFromEnv)\b/, 'orchestrator 不得另寫一份')

  const automatic = { repository: 'acme/automatic', upgrade: 'automatic' }
  const onRequest = { repository: 'acme/on-request', upgrade: 'on-request' }
  const omitted = { repository: 'acme/omitted' }
  const consumers = [automatic, onRequest, omitted]
  const pick = (requested) => selection.selectReleaseConsumers(consumers, requested).map(target => target.repository)
  for (const [label, requested, expected] of [
    ['沒有任何要求:automatic 與省略欄位(= automatic)照升,on-request 不碰', [], ['acme/automatic', 'acme/omitted']],
    ['要求 on-request 全名:加進來', ['acme/on-request'], ['acme/automatic', 'acme/on-request', 'acme/omitted']],
    ['要求 automatic 的名字:不影響', ['acme/automatic'], ['acme/automatic', 'acme/omitted']],
  ]) assert.deepEqual(pick(requested), expected, label)
  // 名字對不上(簡稱 / 打錯 / 不存在)→ 丟錯並點名,不得靜默當成「沒要求」
  for (const [label, requested] of [
    ['簡稱', ['on-request']],
    ['不存在的 repository', ['acme/unknown']],
    ['一對一錯:錯的那個也要擋', ['acme/on-request', 'acme/typo']],
  ]) assert.throws(() => pick(requested), new RegExp(`unknown consumer repositories: ${requested.filter(name => !consumers.some(t => t.repository === name)).join(', ')}`), label)
  assert.equal(selection.consumerUpgradeMode(omitted), 'automatic', '省略 upgrade = automatic')
  assert.equal(selection.consumerUpgradeMode(onRequest), 'on-request')
  assert.deepEqual(selection.selectReleaseConsumers(undefined, undefined), [])

  assert.equal(selection.RELEASE_REQUESTED_CONSUMERS_ENV, 'RELEASE_REQUESTED_CONSUMERS')
  for (const [raw, expected] of [
    [undefined, []],
    ['', []],
    [' , ,', []],
    ['acme/on-request', ['acme/on-request']],
    [' acme/on-request , acme/other ,', ['acme/on-request', 'acme/other']],
  ]) assert.deepEqual(selection.requestedConsumersFromEnv(raw === undefined ? {} : { RELEASE_REQUESTED_CONSUMERS: raw }), expected, `RELEASE_REQUESTED_CONSUMERS=${raw}`)
})

test('發版同意綁「使用者看過的產品內容」,不綁 commit 也不綁分支', () => {
  const digest = productContentDigest('HEAD')
  assert.match(digest || '', /^[0-9a-f]{64}$/, '產品內容指紋必須算得出來')
  assert.notEqual(digest, createHash('sha256').update('').digest('hex'),
    '空集合的指紋在任何兩次比較都會「相符」= 假性通過,不得當成有效指紋')

  // receipt **必須帶 branch**(真實 receipt 一定有,它是出處紀錄):少了它,
  // 「改回分支要相符」這種回歸就碰不到判定式,測試會假綠。2026-09-20 第一版就漏了這個。
  // 夾具 = 對過紀錄、是 user 打的收據(0.1.0-beta.168 包 consentrel ⑤ 起沒有核對結果的收據一律不覆蓋;本段只驗綁定)
  const receipt = { schemaVersion: 3, quote: '發版', productDigest: digest, branch: 'claude/同意當下那條分支', ...VERIFIED_CONSENT }
  // 這一格就是 2026-09-20 第二次修正的重點:換了分支、換了 commit,同意仍然成立。
  for (const branch of ['claude/a', 'claude/完全不同的分支', 'main', undefined]) {
    assert.equal(
      consentCoversHead({ receipt, branch, headSha: 'f'.repeat(40), currentProductDigest: digest }).ok,
      true,
      `分支「${branch}」不該影響同意是否成立 —— 分支是我切工作的單位,不是 user 授權的單位`,
    )
  }
  // 安全面(2026-09-02 事故那一格)完全保留:user 看過的東西變了、又沒有「之後逐項看過」的檢視頁判定 → 要重新確認
  // (有判定的那一面:scripts/tests/test-release-consent.mjs 第 12 段,BL-458)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/a', headSha: 'f'.repeat(40), currentProductDigest: '0'.repeat(64) }).ok, false)
  assert.equal(consentCoversHead({ receipt, branch: 'claude/a', headSha: 'f'.repeat(40), currentProductDigest: null }).ok, false, '算不出指紋要保守視為不覆蓋')
  assert.equal(consentCoversHead({ receipt: { ...receipt, productDigest: null }, currentProductDigest: digest }).ok, false)
  assert.equal(consentCoversHead({ receipt: { ...receipt, quote: '   ' }, currentProductDigest: digest }).ok, false, '仍然需要 user 逐字原話')
})

test('一份授權只發一次 final release —— 而且執行面真的呼叫那支閘', () => {
  // 第一次:放行
  assert.equal(authorizeDeepAuditPublish(workflow, { completedFinalReleases: 0 }).authorization, 'final-release')
  // 第二次沒有 incident 證據:擋住(2026-09-19/20 同一份工作連發五版的那個缺口)
  assert.throws(() => authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1 }), /additional/i)
  // 第二次有完整 incident 證據:放行
  const ok = authorizeDeepAuditPublish(workflow, {
    completedFinalReleases: 1,
    incident: { incidentId: 'INC-1', failureClass: 'post-publish-blocker', publishedVersion: '0.1.0-beta.139', evidenceRef: 'ref-1' },
    priorAdditionalReleaseIncidentIds: [],
  })
  assert.equal(ok.authorization, 'incident-release')

  // incident 只認明確傳入的環境變數,絕不推測
  assert.equal(releaseIncidentFromEnv({}), null)
  assert.equal(releaseIncidentFromEnv({ RELEASE_ADDITIONAL_INCIDENT: 'not json' }), null)
  assert.deepEqual(releaseIncidentFromEnv({ RELEASE_ADDITIONAL_INCIDENT: '{"incidentId":"X"}' }), { incidentId: 'X' })

  // **執行面必須真的呼叫它** —— 這條閘在 2026-09-20 之前定義好、測試好,卻從沒被發版流程呼叫過,
  // 所以 canonical 的「最多一次」等於不存在。這個斷言就是防它再變回孤兒。
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /authorizeDeepAuditPublish\(/, 'publish 步驟必須呼叫 authorizeDeepAuditPublish,否則「一份授權一次發布」只是紙上的字')
  assert.match(publishBlock, /consentReleaseLedger\(\)/, 'publish 前必須讀同一份授權底下已發的版本帳本')
  assert.match(src, /recordConsentRelease\(observation\.version\)/, 'publish 之後必須記帳,否則帳本永遠是空的 = 閘永遠不會紅')
})

test('發版時必須講出「這一版不會改變畫面」—— 而且執行面真的用到它', () => {
  // 2026-09-20 實測:beta.136/137/138/139/140 五版的預覽內容指紋完全相同,零 UI 變動。
  // 擋下來是錯的(治理語料確實有變),但不講出來也是錯的。
  assert.equal(productChangeSinceBaseline('99c38394a2', '54da256e81'), 'none', '兩個沒動產品的 commit → none')
  assert.equal(productChangeSinceBaseline('68d9dfdc^', '68d9dfdc'), 'changed', '動過產品的 commit → changed')
  assert.equal(productChangeSinceBaseline(null, 'HEAD'), null, '缺前一版就不猜')
  assert.equal(productChangeSinceBaseline('HEAD', null), null)

  // 寫了卻沒人呼叫 = 等於沒寫(今天抓了一整天的那條)
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /productChangeSinceBaseline\(/, 'printReport 必須呼叫它')
  assert.match(reportBlock, /不會改變任何畫面/, '而且必須真的印出來給人看')

  // 2026-09-21:餵給它的「上一版」是誰算的?——之前答案是 `observation.release?.targetCommitish`,
  // 而那支 `gh release view` 的 --json 欄位清單裡根本沒有 targetCommitish,所以它恆為 undefined、
  // productChange 恆為 null、那句話從寫下來到今天一次都沒印出來過。純函式的參數邊界又一次是盲點。
  assert.doesNotMatch(reportBlock, /targetCommitish/,
    '不得再從 gh release view 的 targetCommitish 取上一版 —— 那個欄位根本沒被要求回傳')
  assert.match(reportBlock, /publishedBaselineRef\(observation\.tag, listReleaseTags\(\),/, '必須實際解析出要比較的基準 ref')
  // JSON key 必須跟著語意走(2026-09-22 稽核):函式改名 publishedBaselineRef 之後,機器可讀輸出的欄位
  // 若還叫 previousReleaseRef,版號沒 bump 時它裝的其實是當前這一版,名稱與語意相反。
  assert.match(reportBlock, /report\.publishedBaselineRef = baselineRef/, 'JSON 欄位名必須是 publishedBaselineRef')
  assert.doesNotMatch(src, /previousReleaseRef/, '舊欄位名不得殘留(全 repo 零讀取端,改名零風險)')
  assert.match(reportBlock, /releasePublishedState\(observation\.repository, tag\) === true/,
    '基準必須是真的發布過的那一版 —— 建了 tag 但發布失敗的不算')
  assert.match(reportBlock, /無法判斷這一版會不會改變畫面/,
    '「量不到」必須印成跟「量到沒變」不一樣的話,否則沉默無法區分')

  const releaseViewFields = src.match(/'release', 'view'[^\]]*\]/u)?.[0] ?? ''
  assert.ok(releaseViewFields, '找不到 gh release view 的欄位清單')
  assert.doesNotMatch(releaseViewFields, /targetCommitish/,
    '若哪天真的要用 targetCommitish,必須先把它加進 --json 欄位 —— 這條就是在鎖那個接縫')
})

test('要比的基準是「線上目前那一份」,不是「上一個 tag」——版號沒 bump 時這兩件事會分開', () => {
  const tags = ['v0.1.0-beta.140', 'v0.1.0-beta.139', 'v0.1.0-beta.138']
  // 版號已 bump、tag 還沒建(release:status 平常走的路)→ 基準 = 線上最新那個
  assert.equal(publishedBaselineRef('v0.1.0-beta.141', tags), 'v0.1.0-beta.140')
  // 版號沒 bump:currentTag 自己就是線上最新那一份,基準必須是它自己。
  // 2026-09-21 錨:原本回 tags[index + 1] = beta.139,於是把 beta.140 自己的改動
  // 也算進差異裡,對一份零 UI 變動的工作印出「這一版會改變畫面」——與事實相反。
  assert.equal(publishedBaselineRef('v0.1.0-beta.140', tags), 'v0.1.0-beta.140')
  assert.equal(publishedBaselineRef('v0.1.0-beta.139', tags), 'v0.1.0-beta.139')
  // 完全沒有 tag 時不得亂猜
  assert.equal(publishedBaselineRef('v0.1.0-beta.1', []), null)

  // 「tag 存在」≠「那一版發布過」(2026-09-21 真的留下一個這樣的 tag:建了、發布失敗、
  // 沒有 release、npm 上沒有東西)。拿它當基準就是拿從來沒出貨的東西當「線上目前那一份」。
  const released = new Set(['v0.1.0-beta.139', 'v0.1.0-beta.138'])
  assert.equal(
    publishedBaselineRef('v0.1.0-beta.142', tags, tag => released.has(tag)),
    'v0.1.0-beta.139',
    '最新的 tag 沒有 release → 要往下找到第一個真的發布過的',
  )
  // 另一面:最新的 tag 真的發布過,就必須用它,不可無故往下跳
  assert.equal(
    publishedBaselineRef('v0.1.0-beta.142', tags, tag => tag === 'v0.1.0-beta.140' || released.has(tag)),
    'v0.1.0-beta.140',
  )
  // 一個都沒發布過 → 不猜
  assert.equal(publishedBaselineRef('v0.1.0-beta.142', tags, () => false), null)

  // 真實資料:用**指名的那一對** tag,不是「最新兩個」——
  // 2026-09-21 CI 實證:原本寫 `real[1] → real[0]` 並斷言 none,而那句話講的是 2026-09-20
  // 量過的 beta.139 → beta.140。之後多了一個 beta.141 的 tag,`real[0]/real[1]` 就換成了
  // 別的一對(而那一對確實有畫面變動)→ 測試在**零程式改動**下變紅。這正是 M37 第九種形狀
  // 的同族:「最新兩個 tag」是代理,「當初量過的那一對」才是要斷言的事。
  // 本機當時還沒 fetch 到那個新 tag 所以綠、CI 抓 tag 所以紅 —— 環境依賴的另一種形狀。
  const real = listReleaseTags()
  assert.ok(real.length >= 2, `本地至少要有兩個版本 tag 才驗得了(實際 ${real.length})`)
  assert.equal(publishedBaselineRef(real[0], real), real[0], '最新 tag 已存在 → 基準是它自己')
  const MEASURED_PAIR = ['v0.1.0-beta.139', 'v0.1.0-beta.140']
  const missing = MEASURED_PAIR.filter((tag) => !real.includes(tag))
  // 找不到那兩個 tag = 量具拿不到資料,必須以儀器失效的名義紅,不得默默跳過(M32:回 0 筆先證明拿得到資料)
  assert.deepEqual(missing, [], `驗不了零畫面變動:本地缺 tag ${missing.join(' / ')}(先 git fetch --tags)`)
  assert.equal(productChangeSinceBaseline(...MEASURED_PAIR), 'none',
    `${MEASURED_PAIR[0]} → ${MEASURED_PAIR[1]} 應為零畫面變動(2026-09-20 實測的就是這一對)`)
})

test('「讀不到 release」不得當成「那一版沒發出去」—— 一份發版授權不能被讀取失敗弄丟或憑空復活', () => {
  // 2026-09-21 實測:帳本寫著 beta.141,而線上既沒有 release、npm 上也沒有東西(發布被中斷)。
  // 照帳本算 → 一次失敗的嘗試燒掉一份授權,使用者得再說一次「發版」(2026-09-20 要修的那件事);
  // 但「查不到」就當成沒發 → 同一份授權可以發第二次。所以必須三值,而且讀不到要 fail closed。
  assert.equal(classifyReleaseLookup({ ok: true, code: 200, text: JSON.stringify({ draft: false, published_at: '2026-09-21T00:00:00Z' }) }), true)
  assert.equal(classifyReleaseLookup({ ok: false, code: 404, text: '{}' }), false, '明確 404 = 那次真的沒發出去')
  assert.equal(classifyReleaseLookup({ ok: true, code: 200, text: JSON.stringify({ draft: true }) }), false, 'draft 不算發布')
  // 以下每一種都是「讀不到」,一律 null,呼叫端當成已消耗
  assert.equal(classifyReleaseLookup({ ok: false, code: 0, text: '' }), null, '連線層失敗')
  assert.equal(classifyReleaseLookup({ ok: false, code: 403, text: '{}' }), null, '權限不足')
  assert.equal(classifyReleaseLookup({ ok: false, code: 500, text: '{}' }), null, '伺服器錯誤')
  assert.equal(classifyReleaseLookup({ ok: true, code: 200, text: '不是 JSON' }), null, '回應壞掉')
  assert.equal(classifyReleaseLookup({ ok: true, code: 200, text: JSON.stringify({ draft: false }) }), null, '沒有 published_at')

  // 呼叫端的方向必須是 fail closed:算「消耗掉一次」時 null 要算進去(不是排除)。
  // 2026-09-22 稽核:這一段先前只有原始碼 regex,沒有行為測試真的餵過 null。改成純函式判定表。
  assert.equal(countsAsPublishedFromState(true), true, '真的發出去了 → 算')
  assert.equal(countsAsPublishedFromState(false), false, '明確 404 → 不算(那次沒發成,授權還能續)')
  assert.equal(countsAsPublishedFromState(null), true, '讀不到 → **算**(保守,不讓同一份授權發第二次)')
  assert.equal(countsAsPublishedFromState(undefined), true, '沒有狀態也當讀不到')
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.match(src, /function releaseCountsAsPublished\([\s\S]{0,200}countsAsPublishedFromState\(releasePublishedState\(/,
    '線上版本必須經由同一支純函式,不得另寫一份方向')
  // 而「要比的基準」方向相反:那裡只有**確定有** release 才能當基準
  assert.match(src, /releasePublishedState\(observation\.repository, tag\) === true/,
    '基準必須是確定發布過的那一版,讀不到不得充當基準')
  // 兩個消費點都必須真的接上,否則上面整張表是紙上的
  // 同意閘那一側:相依必須**可注入**(否則那一格永遠只測得到一個方向 = M32 參數邊界盲點),
  // 而且**預設要走線上**(否則預設值就是另一個代理)。
  // (BL-458 之後同一個參數物件多了 reviewLookup / gaps 兩個可注入相依;releaseLookup 仍要是可注入、預設 null)
  assert.match(src, /readReleaseConsent\(\{ branch, headSha, releaseLookup = null[,} ]/,
    '同意閘必須把「那一版發出去了嗎」做成可注入的相依')
  // 注入點回三值狀態;預設走線上;fail-closed 的組合在函式內部經同一支純函式(2026-09-22 稽核後的形狀)
  assert.match(src, /const lookupState = releaseLookup\s*\n\s*\|\| \(version => releasePublishedState\(releaseRepository\(\), `v\$\{version\}`\)\)/,
    '預設必須走線上實況,不得只在測試裡才對帳')
  assert.match(src, /const countsAsPublished = \(version\) => countsAsPublishedFromState\(lookupState\(version\)\)/,
    '「讀不到 → 算已消耗」的方向必須經由同一支純函式,注入點不得自己決定方向')
  assert.match(src, /const spent = \(receipt\.authorizationId[\s\S]{0,300}\.filter\(version => countsAsPublished\(version\)\)/,
    '帳本的每一筆都要經過那支判定,不得直接用帳本')
  assert.match(src, /const alreadyReleased = consentReleaseLedger\(\)[\s\S]{0,300}releaseCountsAsPublished\(/,
    'publish 的帳本也必須對線上實況')
})

test('tag 名稱不得與它指向的內容不符 —— 而且那個版號是向 GitHub 讀來的,不是本地工作區', () => {
  // 2026-09-21 實測的直接災因:上游兩步誤判成已合併之後,這裡在 main 的舊 head 上建了
  // `v0.1.0-beta.141` 的 tag,而那個 commit 的 package.json 寫的是 `0.1.0-beta.140`。
  // GitHub 不會幫你檢查 tag 名稱與內容的關係,Release workflow 要跑到一半才炸。
  const protectedMainSha = 'a'.repeat(40)
  assert.throws(
    () => buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha, versionAtReleaseCommit: '1.2.2' }),
    /tag 名稱與它指向的內容不符/,
    '版號不符必須擋在建 tag 之前',
  )
  // 「讀不到」不得當成「相符」(M37 第八種形狀)
  assert.throws(
    () => buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha }),
    /requires the version actually present/,
  )
  assert.throws(
    () => buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha, versionAtReleaseCommit: null }),
    /requires the version actually present/,
  )
  // 相符的一面必須通得過,否則上面三條只是把閘焊死
  assert.equal(
    buildPublishMutationPlan(workflow, { tag: 'v1.2.3', protectedMainSha, versionAtReleaseCommit: '1.2.3' }).releaseCommitSha,
    protectedMainSha,
  )

  // 參數邊界(M37 的盲點):那個版號是誰算的?必須是向 GitHub 讀該 commit 的 manifest,
  // 不能改回讀本地 package.json —— 本地講的是「我想發哪一版」,不是「那個 commit 裡是哪一版」。
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /packageVersionAtCommit\(observation\.repository, releaseCommitSha\)/,
    'publish 必須讀「要打 tag 的那個 commit」上的版號')
  assert.match(publishBlock, /versionAtReleaseCommit,/, '而且必須把它餵進 buildPublishMutationPlan')
  const atCommit = src.slice(src.indexOf('function packageVersionAtCommit('), src.indexOf('function checkRollupStatus('))
  assert.match(atCommit, /repos\/\$\{repository\}\/contents\//, '必須向 GitHub 讀那個 ref 的 manifest')
  assert.doesNotMatch(atCommit, /readJson\(resolve\(ROOT/, '不得退回讀本地工作區的 package.json')
})

test('incident release 也要合併得進去 —— 授權存在卻接不上執行面等於沒有', () => {
  // 2026-09-21 缺口:canonical 允許「綁定已發布版本的 post-publish blocker」在同一份同意下
  // 再發一次,而那條授權原本只接在 publish。結果 beta.142 發出去卻沒有 consumer 裝得上,
  // 修好的 beta.143 **合併不進 main** —— 要救火反而得再去要一次同意。
  const base = {
    onProtectedMain: false,
    headSha: 'a'.repeat(40),
    pullRequest: { state: 'OPEN', headRefOid: 'a'.repeat(40), requiredChecks: [{ bucket: 'pass', state: 'SUCCESS' }] },
    release: null, publishRun: null, releaseConsent: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  }
  const incident = {
    incidentId: 'DS-2026-0921-consumer-upgrade-blocked',
    failureClass: 'post-publish-blocker',
    publishedVersion: '0.1.0-beta.142',
    evidenceRef: 'github://ajenchen/work-management/actions/runs/35614784123',
  }
  const withIncident = { ...process.env, RELEASE_ADDITIONAL_INCIDENT: JSON.stringify(incident) }
  // 這支測試不改 process.env(會污染其他測試),改直接驗 authorizeDeepAuditPublish 的判定 +
  // 來源斷言鎖住「merge 這一步真的接上了同一支驗證」。
  assert.deepEqual(
    authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1, incident }),
    { authorization: 'incident-release', incidentId: incident.incidentId },
  )
  // 另一面:欄位不全 / failureClass 不在白名單 / evidenceRef 等於 incidentId,都不得取得授權
  // 每一格都鎖住**為什麼**不成立,否則任何原因的 throw 都算過(2026-09-22 稽核)
  for (const [bad, why] of [
    [{ ...incident, failureClass: 'ordinary-remediation' }, /failureClass is not eligible/],
    [{ ...incident, evidenceRef: incident.incidentId }, /evidenceRef must be a separate/],
    [{ incidentId: incident.incidentId, failureClass: 'post-publish-blocker', publishedVersion: '0.1.0-beta.142' }, /exact required fields/],
  ]) {
    assert.throws(() => authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1, incident: bad }), why)
  }
  assert.ok(withIncident.RELEASE_ADDITIONAL_INCIDENT, 'incident 由 RELEASE_ADDITIONAL_INCIDENT 這個 JSON 傳入')

  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.match(statusBlock, /const incidentAuthorization = /, 'merge 的同意判定必須看得到 incident 授權')
  assert.match(statusBlock, /authorizeDeepAuditPublish\(workflow, \{ completedFinalReleases: 1, incident/,
    '而且必須走與 publish **同一支**驗證,不得另寫一份較寬的')
  assert.match(statusBlock, /\|\| Boolean\(incidentAuthorization\)/, 'consentOk 必須真的消費它')
})

test('發布前必須確認「宣告的前一版是某個 consumer 手上真的那一版」', () => {
  // 2026-09-21 真實事故:beta.141 bump 了卻沒發成,beta.142 的鏈宣告「前一版是 beta.141」。
  // WM 裝的是 beta.140 → GOV-UPGRADE-007 → beta.142 發出去了卻沒有 consumer 裝得上,
  // 而且要等到發布完、第 5 步失敗才看得見。發布前就量得到,所以就在發布前量。
  const wm = (v) => ({ repository: 'ajenchen/work-management', version: v })
  const tpl = (v) => ({ repository: 'ajenchen/ds-product-template', version: v })

  // 事故當時那一格:宣告 141,兩個 consumer 都在 140 → 必須紅
  assert.equal(lifecycleChainReachesAConsumer({
    declaredPreviousVersion: '0.1.0-beta.141', installedVersions: [wm('0.1.0-beta.140'), tpl('0.1.0-beta.140')],
  }).ok, false, '沒有任何 consumer 裝著宣告的那一版 → 擋')

  // 復原那一格:宣告 140,WM 在 140、template 在 142 → 必須綠
  //(**這一格是第一版的閘會誤擋的**:它拿「線上最新已發布 = 142」當基準,
  //  而 142 正是那個沒人裝得上的版本 —— 同一條 M37 又一次。)
  assert.equal(lifecycleChainReachesAConsumer({
    declaredPreviousVersion: '0.1.0-beta.140', installedVersions: [wm('0.1.0-beta.140'), tpl('0.1.0-beta.142')],
  }).ok, true, '有 consumer 裝著宣告的那一版 → 放行')

  // 正常情況:大家都在同一版
  assert.equal(lifecycleChainReachesAConsumer({
    declaredPreviousVersion: '0.1.0-beta.142', installedVersions: [wm('0.1.0-beta.142'), tpl('0.1.0-beta.142')],
  }).ok, true)

  // 讀不到不得當成相符(M37 第八種形狀)
  assert.equal(lifecycleChainReachesAConsumer({ declaredPreviousVersion: null, installedVersions: [wm('0.1.0-beta.140')] }).ok, null)
  assert.equal(lifecycleChainReachesAConsumer({ declaredPreviousVersion: '0.1.0-beta.140', installedVersions: [] }).ok, null)
  assert.equal(lifecycleChainReachesAConsumer({ declaredPreviousVersion: '0.1.0-beta.140', installedVersions: [wm(null)] }).ok, null)

  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /lifecycleChainReachesAConsumer\(/, '發布步驟必須真的呼叫它')
  assert.match(publishBlock, /installedConsumerVersion\(target\)/, '而且量的必須是 consumer 實際安裝的版本')
  assert.match(publishBlock, /chain\.ok !== false/, '接不上必須擋')
  assert.match(publishBlock, /chain\.ok !== null/, '讀不到也必須擋')
  assert.match(publishBlock, /--last-published/, '訊息必須給出可執行的修法')
  // 宣告值必須從 consumer 升級交易真正比對的那個欄位來(#147 有、#148 改寫時漏掉,2026-09-22 稽核抓回)
  const declared = src.slice(src.indexOf('function declaredPreviousReleaseVersion('), src.indexOf('function releaseRepository('))
  assert.match(declared, /ds-canonical\/fork\/manifest\.json/, '必須讀 fork corpus manifest')
  assert.match(declared, /providerLifecycle\?\.immutableHead\?\.releaseVersion/, '必須讀 immutableHead.releaseVersion')
  assert.doesNotMatch(publishBlock, /lastPublishedVersion/,
    '不得退回拿「線上最新已發布版」當 consumer 手上那一版 —— 發布了卻沒人裝得上時兩者會分開')
  // 安裝版本必須從 consumer 的 lock 讀,不是猜
  const installed = src.slice(src.indexOf('function installedConsumerVersion('), src.indexOf('function consumerPackageReadback('))
  assert.match(installed, /readConsumerLock\(target\)/, '必須讀 consumer 的 lock')
  assert.match(installed, /node_modules\/@qijenchen\/design-system/, '讀的必須是實際安裝的那個條目')
})

test('排程監看的紅燈要有觀眾 —— 單次跑的三值判定;讀不到 / 還在跑不得講成綠或紅', () => {
  // 2026-09-22 實證:visual-regression.yml 從 8/12 起連紅六週(runner 映像 20260720 → 20260810 → 20260907,
  // 字型漂移、baseline 停在 7/28),沒有任何人看見 —— 它只排程、不進 PR。紅燈沒有觀眾等於沒有燈。
  assert.deepEqual(classifyScheduledMonitorRun({ status: 'completed', conclusion: 'success', created_at: '2026-08-05T03:23:00Z' }),
    { verdict: 'green', detail: '2026-08-05 綠' })
  assert.equal(classifyScheduledMonitorRun({ status: 'completed', conclusion: 'failure', created_at: '2026-09-16T03:23:00Z' }).verdict, 'red')
  assert.equal(classifyScheduledMonitorRun({ status: 'completed', conclusion: 'timed_out', created_at: '2026-09-16T03:23:00Z' }).verdict, 'red')
  // 讀不到 / 還在跑 → unknown,不得講成綠也不得講成紅(M37 第八種形狀)
  assert.equal(classifyScheduledMonitorRun(null).verdict, 'unknown')
  assert.equal(classifyScheduledMonitorRun({ status: 'in_progress', conclusion: null, created_at: '2026-09-22T03:23:00Z' }).verdict, 'unknown')
  assert.equal(classifyScheduledMonitorRun({ status: 'completed', conclusion: 'neutral' }).verdict, 'unknown')
})

test('排程監看清單從 .github/workflows 機械列出(不手列),量具讀不到時講「不完整」而不是「沒有排程」', () => {
  // 2026-10-14(待辦總帳 SM9):release:status 原本只讀手寫的 visual-regression.yml 一支,其餘排程監看沒有任何執行面讀 ——
  // All-Harness 連 63 晚、a11y 69 次、bundle 41 天紅,沒有人看見。手寫清單本身是代理(M37)。
  // ① 真實目錄:清單必須等於「原文宣告 schedule: 的那幾支」(另一條獨立的讀法;兩面對照)
  const workflowsDir = resolve(ROOT, '.github/workflows')
  const listing = listScheduledWorkflows()
  assert.equal(listing.ok, true, listing.reason)
  const declared = readdirSync(workflowsDir).filter(file => /\.ya?ml$/.test(file))
    .filter(file => /^[ \t]*schedule[ \t]*:/m.test(readFileSync(join(workflowsDir, file), 'utf8'))).sort()
  assert.ok(declared.length >= 2, '對照組:原文掃描本身要看得到排程 workflow,否則下一行的相等毫無意義')
  assert.deepEqual(listing.workflows.map(item => item.file), declared)
  assert.equal(listing.scanned, readdirSync(workflowsDir).filter(file => /\.ya?ml$/.test(file)).length)
  for (const item of listing.workflows) {
    assert.ok(item.crons.length > 0 && item.name, `${item.file} 要有 cron 與名稱`)
    // 逾期判定要能算:每一條真實的 cron 都必須算得出下一次觸發,否則「逾期」對它永遠是 null(零訊號)
    for (const cron of item.crons) assert.ok(nextCronFire(cron, '2026-10-14T00:00:00Z'), `${item.file} 的 cron「${cron}」算不出下一次觸發`)
  }

  // ② fixture:判定表
  const dir = mkdtempSync(join(tmpdir(), 'scheduled-workflows-'))
  try {
    const write = (name, text) => writeFileSync(join(dir, name), text)
    assert.equal(listScheduledWorkflows({ dir }).ok, false, '0 個 workflow 檔 = 量具沒讀到東西,不是沒有排程')
    assert.equal(listScheduledWorkflows({ dir: join(dir, 'missing') }).ok, false, '讀不到目錄 = 量具失效')
    write('nightly.yml', "name: Nightly suite\non:\n  workflow_dispatch:\n  schedule:\n    - cron: '0 3 * * *'\n    - cron: '30 15 * * 5'\njobs: {}\n")
    write('pr.yaml', 'name: PR\non: [push, pull_request]\njobs: {}\n')
    write('push.yml', 'on:\n  push:\n    branches: [main]\njobs: {}\n')
    write('unnamed.yml', "on:\n  schedule:\n    - cron: '17 6 * * 1'   # 每週一\njobs: {}\n")
    write('notes.txt', "cron: '* * * * *'\n")
    const good = listScheduledWorkflows({ dir })
    assert.equal(good.ok, true, good.reason)
    assert.equal(good.scanned, 4, '只算 .yml / .yaml')
    assert.deepEqual(good.workflows, [
      { file: 'nightly.yml', name: 'Nightly suite', crons: ['0 3 * * *', '30 15 * * 5'] },
      { file: 'unnamed.yml', name: 'unnamed.yml', crons: ['17 6 * * 1'] },
    ])
    // 解析不了的那支有沒有排程無從得知:整份標不完整並指名,解析得了的照樣列出
    write('broken.yml', 'on: [push\njobs: {}\n')
    const broken = listScheduledWorkflows({ dir })
    assert.equal(broken.ok, false)
    assert.match(broken.reason, /broken\.yml/)
    assert.deepEqual(broken.workflows.map(item => item.file), ['nightly.yml', 'unnamed.yml'])
    rmSync(join(dir, 'broken.yml'))
    // 原文有 cron: 卻解析出 0 條排程(寫錯位置)= 解析結果與原文對不上
    write('misplaced.yml', "on:\n  push:\n    cron: '0 0 * * *'\njobs: {}\n")
    const misplaced = listScheduledWorkflows({ dir })
    assert.equal(misplaced.ok, false)
    assert.match(misplaced.reason, /misplaced\.yml.*cron/)
    rmSync(join(dir, 'misplaced.yml'))
    // 解析器丟錯(例如沒裝 js-yaml)→ 每一支都判斷不了,不得回「0 支排程、一切正常」
    const noParser = listScheduledWorkflows({ dir, parseYaml: () => { throw new Error('Cannot find module js-yaml') } })
    assert.equal(noParser.ok, false)
    assert.equal(noParser.workflows.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('cron 下一次觸發(UTC):每天 / 每週 / 每月 / 間隔 / 日與星期「任一符合」;不支援的寫法回 null 不猜', () => {
  const at = (cron, after) => nextCronFire(cron, after)?.toISOString() ?? null
  // 真實資料:a11y-and-size.yml 10-14 那次 07:00:56 才跑(cron 02:00,晚了 5 小時)→ 下一次是隔天 02:00
  assert.equal(at('0 2 * * *', '2026-10-14T07:00:56Z'), '2026-10-15T02:00:00.000Z')
  // visual-regression.yml 週三 08:49 才跑 → 下週三 03:23
  assert.equal(at('23 3 * * 3', '2026-10-14T08:49:41Z'), '2026-10-21T03:23:00.000Z')
  assert.equal(at('17 6 * * 1', '2026-10-12T15:40:57Z'), '2026-10-19T06:17:00.000Z')
  assert.equal(at('17 6 * * 1', '2026-10-12T06:16:00Z'), '2026-10-12T06:17:00.000Z', '同一天還沒到就是同一天')
  assert.equal(at('17 6 * * 1', '2026-10-12T06:17:00Z'), '2026-10-19T06:17:00.000Z', '嚴格晚於 after')
  assert.equal(at('*/15 * * * *', '2026-10-14T12:07:30Z'), '2026-10-14T12:15:00.000Z')
  assert.equal(at('0 0 1 * *', '2026-10-14T00:00:00Z'), '2026-11-01T00:00:00.000Z')
  assert.equal(at('0 0 31 * *', '2026-11-01T00:00:00Z'), '2026-12-31T00:00:00.000Z', '11 月沒有 31 號')
  assert.equal(at('0 0 13 * 5', '2026-10-01T00:00:00Z'), '2026-10-02T00:00:00.000Z', '日與星期都限定 = 任一符合(10-02 是星期五)')
  assert.equal(at('0 0 * * 7', '2026-10-14T00:00:00Z'), '2026-10-18T00:00:00.000Z', '星期 7 = 星期日')
  assert.equal(at('0 9-17/4 * * 1-5', '2026-10-17T00:00:00Z'), '2026-10-19T09:00:00.000Z', '範圍 + 間隔;週六跳到週一')
  for (const bad of ['@daily', '0 2 * *', '61 * * * *', '0 2 * * MON', '', null]) {
    assert.equal(nextCronFire(bad, '2026-10-14T00:00:00Z'), null, `「${bad}」要回 null`)
  }
  assert.equal(nextCronFire('0 2 * * *', 'not a date'), null)
  // 逾期:多條 cron 取最早;任一條算不出就不判(不猜)
  const now = new Date('2026-10-14T10:00:00Z')
  assert.equal(scheduleOverdue(['0 2 * * *'], '2026-10-13T07:00:00Z', now).overdue, false, '隔天 02:00 該跑、寬限一天內')
  assert.equal(scheduleOverdue(['0 2 * * *'], '2026-10-12T07:00:00Z', now).overdue, true, '10-13 02:00 該跑,超過一天沒跑')
  assert.equal(scheduleOverdue(['23 3 * * 3', '0 2 * * *'], '2026-10-01T09:00:00Z', now).nextDue.toISOString(), '2026-10-02T02:00:00.000Z')
  assert.deepEqual(scheduleOverdue(['0 2 * * *', '@weekly'], '2026-10-01T09:00:00Z', now), { nextDue: null, overdue: null })
  assert.deepEqual(scheduleOverdue([], '2026-10-01T09:00:00Z', now), { nextDue: null, overdue: null })
  assert.equal(describeAge('2026-10-14T09:58:00Z', now), '2 分鐘前')
  assert.equal(describeAge('2026-10-13T07:00:00Z', now), '27 小時前')
  assert.equal(describeAge('2026-08-05T03:02:47Z', now), '70 天前')
  assert.equal(describeAge(undefined, now), '時間不明')
})

/** 排程 run fixture:形狀照 GitHub `GET /repos/{o}/{r}/actions/workflows/{file}/runs` 的 workflow_runs[](只留判定用到的欄位)。 */
const scheduledRun = (id, createdAt, conclusion = 'failure', status = 'completed') => ({
  id, status, conclusion: status === 'completed' ? conclusion : null, event: 'schedule', run_attempt: 1, created_at: createdAt,
  run_started_at: createdAt, head_sha: 'ec7466f5536b12e85ea712a5afe71e24d2d15b77', html_url: `https://github.com/o/r/actions/runs/${id}`,
})
const MONITOR_NOW = new Date('2026-10-14T10:00:00Z')
const DAILY = { file: 'nightly.yml', name: 'Nightly', crons: ['0 2 * * *'] }

test('排程監看判定表 —— 「0 筆」永遠不是綠也不是紅;先證明查詢拿得到資料,再講是哪一種沒有', () => {
  const classify = input => classifyScheduledMonitor({ workflow: DAILY, now: MONITOR_NOW, ...input })
  const empty = { ok: true, totalCount: 0, runs: [] }
  const zeroCases = {
    'unproven-empty': { runs: empty, queryProven: false },
    'meta-unreadable': { runs: empty, queryProven: true, meta: { code: 0 } },
    'not-registered': { runs: empty, queryProven: true, meta: { code: 404 } },
    disabled: { runs: empty, queryProven: true, meta: { code: 200, state: 'disabled_inactivity', created_at: '2026-05-25T02:50:27Z' } },
    'not-yet-due': { runs: empty, queryProven: true, meta: { code: 200, state: 'active', created_at: '2026-10-14T08:00:00Z' }, cronAdded: { '0 2 * * *': '2026-10-14T07:00:00Z' } },
    'never-ran': { runs: empty, queryProven: true, meta: { code: 200, state: 'active', created_at: '2026-09-01T00:00:00Z' }, cronAdded: { '0 2 * * *': '2026-08-01T10:04:46Z' } },
    'due-unknown': { runs: empty, queryProven: true, meta: { code: 200, state: 'active', created_at: '2026-09-01T00:00:00Z' }, cronAdded: { '0 2 * * *': null } },
    'not-on-default-branch': { runs: empty, queryProven: true, meta: { code: 200, state: 'active', created_at: '2026-04-26T03:55:00Z' }, cronAdded: { '0 2 * * *': false } },
  }
  for (const [kind, input] of Object.entries(zeroCases)) {
    const out = classify(input)
    assert.equal(out.kind, kind, `${kind}: ${out.detail}`)
    assert.equal(out.verdict, 'unknown', `0 筆(${kind})不得講成綠或紅`)
  }
  assert.match(classify(zeroCases['unproven-empty']).detail, /證明不了查詢拿得到資料/, '查詢沒被證明過,不得讀成「沒跑過」')
  assert.doesNotMatch(classify(zeroCases['unproven-empty']).detail, /從沒|沒跑過」?$/)
  assert.match(classify(zeroCases.disabled).detail, /disabled_inactivity/)
  assert.match(classify(zeroCases['not-yet-due']).detail, /2026-10-15 02:00 UTC/)
  assert.match(classify(zeroCases['never-ran']).detail, /2026-09-01 02:00 UTC.*0 次排程 run/)
  // 第一次該跑從「註冊」與「cron 加進預設分支」較晚的那一刻起算,不拿註冊時間代替(05-25 就註冊、08-01 才加 cron 的真實情形)
  const lateCron = { runs: empty, queryProven: true, meta: { code: 200, state: 'active', created_at: '2026-05-25T14:47:42.000+08:00' } }
  const lateCronNeverRan = classify({ ...lateCron, cronAdded: { '0 2 * * *': '2026-08-01T18:04:46+08:00' } })
  assert.equal(lateCronNeverRan.kind, 'never-ran')
  assert.equal(lateCronNeverRan.nextDue, '2026-08-02T02:00:00.000Z', '從 cron 加上的那一刻起算,不是 05-26')
  const lateCronJustAdded = classify({ ...lateCron, cronAdded: { '0 2 * * *': '2026-10-14T03:00:00Z' } })
  assert.equal(lateCronJustAdded.kind, 'not-yet-due', '註冊很久了、cron 今天才加上 = 還沒到第一次排程,不是「該跑卻沒跑」')
  for (const added of [undefined, {}, { '0 2 * * *': null }, { '0 2 * * *': 'not a date' }]) {
    const out = classify({ ...lateCron, cronAdded: added })
    assert.equal(out.kind, 'due-unknown', `cron 何時加上讀不到(${JSON.stringify(added)})不得退回拿註冊時間起算`)
    assert.match(out.detail, /workflow 註冊於 2026-05-25 06:47 UTC.*排程何時加進預設分支未知/)
    assert.doesNotMatch(out.detail, /第一次排程應在/)
  }
  assert.equal(classify({ ...lateCron, workflow: { ...DAILY, crons: ['@daily'] }, cronAdded: { '@daily': '2026-08-01T00:00:00Z' } }).kind, 'due-unknown',
    'cron 寫法算不出應跑時間也是未知')
  // 預設分支上從沒有這條 cron(本地有、還沒合併)= GitHub 不會排程:講明,不講「未知」也不講「該跑卻沒跑」
  assert.match(classify(zeroCases['not-on-default-branch']).detail, /cron 0 2 \* \* \* 不在預設分支上/)
  // 兩條 cron 只有一條在預設分支上:只拿那一條推「該跑」,另一條註明不算
  const mixed = classify({ ...lateCron, workflow: { ...DAILY, crons: ['0 2 * * *', '0 9 * * *'] }, cronAdded: { '0 2 * * *': '2026-08-01T18:04:46+08:00', '0 9 * * *': false } })
  assert.equal(mixed.kind, 'never-ran')
  assert.equal(mixed.nextDue, '2026-08-02T02:00:00.000Z')
  assert.match(mixed.detail, /另有 0 9 \* \* \* 不在預設分支上,不算/)
  // 查詢本身失敗 → query-failed;404 而且查詢已被證明、workflow 也 404 → 沒註冊
  assert.equal(classify({ runs: { ok: false, code: 500 } }).kind, 'query-failed')
  assert.match(classify({ runs: { ok: false, code: 500 } }).detail, /HTTP 500.*讀不到 ≠ 綠/)
  assert.equal(classify({ runs: { ok: false, code: 404 }, queryProven: true, meta: { code: 404 } }).kind, 'not-registered')
  assert.equal(classify({ runs: { ok: false, code: 404 }, queryProven: false, meta: { code: 404 } }).kind, 'query-failed',
    '查詢沒被證明過,404 可能是 token / repo 錯,不得斷言「沒註冊」')
  assert.equal(classify({ runs: undefined }).verdict, 'unknown')

  // 綠:最新跑完那次是綠、沒逾期
  const green = classify({ runs: { ok: true, totalCount: 40, runs: [scheduledRun(9, '2026-10-14T07:00:00Z', 'success')] } })
  assert.equal(green.verdict, 'green')
  assert.equal(green.kind, 'latest')
  assert.match(green.detail, /^2026-10-14 綠\(3 小時前\)$/)
  assert.equal(green.url, 'https://github.com/o/r/actions/runs/9')
  assert.equal(green.failedJobs, null, '綠的不讀 job')

  // 紅,最近幾次裡就看得到最後一次綠 → 確數
  const recentGreen = classify({ runs: { ok: true, totalCount: 40, runs: [
    scheduledRun(9, '2026-10-14T07:00:00Z'), scheduledRun(8, '2026-10-13T07:00:00Z', 'cancelled'),
    scheduledRun(7, '2026-10-12T07:00:00Z', 'success'), scheduledRun(6, '2026-10-11T07:00:00Z'),
  ] }, jobs: [
    { name: 'Monitor a11y drift', conclusion: 'failure', html_url: 'https://github.com/o/r/actions/runs/9/job/1',
      steps: [{ name: 'Checkout', conclusion: 'success' }, { name: 'Run npm run --silent setup:dependencies', conclusion: 'failure' }] },
    { name: 'Monitor bundle size drift', conclusion: 'success', steps: [] },
    { name: 'Rebake gate', conclusion: 'skipped', steps: [] },
  ] })
  assert.equal(recentGreen.verdict, 'red')
  // 一支 workflow 跑兩個 job:「最後一次綠 / 連幾次」是整支的(10-14 實數:a11y-and-size 整支最後全綠 08-05、之後 70 次,
  // bundle 自己最後綠 09-02、之後 42 次)—— 字樣必須講明是整支,並把這次綠的那個 job 也列出來
  assert.match(recentGreen.detail, /整支\(2 個 job 全綠\)最後一次 2026-10-12,之後連 2 次沒全綠\(次數算整支 workflow,不是各 job 自己的/)
  assert.doesNotMatch(recentGreen.detail, /;最後一次綠/)
  assert.deepEqual(recentGreen.jobs.map(job => `${job.name}:${job.conclusion}`), ['Monitor a11y drift:failure', 'Monitor bundle size drift:success'],
    '這次跑了的 job 全列(略過的不算),綠的也要在')
  const recentGreenLines = formatScheduledMonitorLines({ listing: { ok: true, reason: null, scanned: 1, count: 1 }, monitors: { 'a.yml': { file: 'a.yml', name: 'A', crons: [], ...recentGreen } } }).join('\n')
  assert.match(recentGreenLines, /✗ Monitor a11y drift:failure,擋在「Run npm run --silent setup:dependencies」/)
  assert.match(recentGreenLines, /✓ Monitor bundle size drift:success/, '紅的 run 裡綠的 job 要印出來,不得讓人從「沒列出」去猜')
  // 只跑了一個 job(其餘略過)= 單一 job 的字樣
  const oneJob = classify({ runs: { ok: true, totalCount: 40, runs: [scheduledRun(9, '2026-10-14T07:00:00Z'), scheduledRun(7, '2026-10-12T07:00:00Z', 'success')] },
    jobs: [{ name: 'Monitor a11y drift', conclusion: 'failure', steps: [] }, { name: 'Rebake gate', conclusion: 'skipped', steps: [] }] })
  assert.match(oneJob.detail, /;最後一次綠 2026-10-12,之後連 1 次沒綠$/)
  assert.equal(recentGreen.nonGreenStreak, 2)
  assert.equal(recentGreen.nonGreenStreakIsLowerBound, false)
  assert.deepEqual(recentGreen.failedJobs, [{ name: 'Monitor a11y drift', conclusion: 'failure',
    url: 'https://github.com/o/r/actions/runs/9/job/1', failedStep: 'Run npm run --silent setup:dependencies' }],
  '只列沒綠的 job(略過 / 綠的不列),並指出擋在哪一步')

  // 紅,最近幾次沒綠:最後一次綠與連續次數由另外兩條查詢回答;兩面對得上才講確數
  const fiveRed = { ok: true, totalCount: 142, runs: [1, 2, 3, 4, 5].map(n => scheduledRun(100 - n, `2026-10-${String(15 - n).padStart(2, '0')}T07:00:00Z`)) }
  const oldGreen = { ok: true, totalCount: 35, run: scheduledRun(30971099005, '2026-08-05T03:02:47Z', 'success'), proven: true }
  const exact = classify({ runs: fiveRed, greens: oldGreen, streak: { ok: true, totalCount: 70 }, jobs: [] })
  assert.match(exact.detail, /最後一次綠 2026-08-05,之後連 70 次沒綠/)
  assert.equal(exact.nonGreenStreak, 70)
  assert.equal(exact.lastGreen.id, 30971099005)
  const contradicts = classify({ runs: fiveRed, greens: oldGreen, streak: { ok: true, totalCount: 3 }, jobs: [] })
  assert.match(contradicts.detail, /之後至少 5 次沒綠\(連續次數與最近幾次對不上\)/, '查到的次數少於已經看到的沒綠次數 = 查詢不可信,只講至少')
  assert.equal(contradicts.nonGreenStreakIsLowerBound, true)
  const noStreak = classify({ runs: fiveRed, greens: oldGreen, streak: { ok: false }, jobs: [] })
  assert.match(noStreak.detail, /之後至少 5 次沒綠\(連續次數讀不到\)/)
  // 「綠過沒有」查詢回 0 筆:這一輪同一個篩選對別支拿到過資料才講「全部沒綠」,否則只講最近幾次
  const neverGreenProven = classify({ runs: fiveRed, greens: { ok: true, totalCount: 0, run: null, proven: true }, jobs: [] })
  assert.match(neverGreenProven.detail, /全部 142 次排程沒有一次綠/)
  assert.equal(neverGreenProven.nonGreenStreakIsLowerBound, false)
  const neverGreenUnproven = classify({ runs: fiveRed, greens: { ok: true, totalCount: 0, run: null, proven: false }, jobs: [] })
  assert.match(neverGreenUnproven.detail, /最近 5 次排程沒有一次綠\(「綠過沒有」的查詢回 0 筆,但這一輪沒有任何一支證明它拿得到資料/)
  assert.equal(neverGreenUnproven.nonGreenStreakIsLowerBound, true)
  assert.match(classify({ runs: fiveRed, greens: { ok: false }, jobs: [] }).detail, /最近 5 次排程沒有一次綠\(更早的讀不到\)/)
  // 全部都讀到了(筆數 = total_count)就不必問別的查詢
  const sawAll = classify({ runs: { ok: true, totalCount: 2, runs: [scheduledRun(2, '2026-10-14T07:00:00Z'), scheduledRun(1, '2026-10-13T07:00:00Z')] }, jobs: [] })
  assert.match(sawAll.detail, /全部 2 次排程沒有一次綠/)
  assert.match(classify({ runs: fiveRed, greens: oldGreen, streak: { ok: true, totalCount: 70 }, jobs: null }).detail, /讀不到 job 明細/)

  // 最新那次還在跑:講前一次跑完的結論,並註明還在跑;只有還在跑的 → unknown
  const running = classify({ runs: { ok: true, totalCount: 3, runs: [scheduledRun(3, '2026-10-14T09:00:00Z', null, 'in_progress'),
    scheduledRun(2, '2026-10-13T07:00:00Z', 'success'), scheduledRun(1, '2026-10-12T07:00:00Z')] } })
  assert.equal(running.verdict, 'green')
  assert.match(running.detail, /2026-10-14 那次還在跑/)
  assert.equal(running.inProgress.id, 3)
  const onlyRunning = classify({ runs: { ok: true, totalCount: 1, runs: [scheduledRun(3, '2026-10-14T09:00:00Z', null, 'queued')] } })
  assert.equal(onlyRunning.kind, 'running-only')
  assert.equal(onlyRunning.verdict, 'unknown')

  // 逾期:舊的綠不是現在的綠(→ unknown);紅照樣紅,但註明可能已不是現況
  const staleGreen = classify({ runs: { ok: true, totalCount: 9, runs: [scheduledRun(9, '2026-10-01T07:00:00Z', 'success')] },
    meta: { code: 200, state: 'disabled_inactivity' } })
  assert.equal(staleGreen.kind, 'stale')
  assert.equal(staleGreen.verdict, 'unknown')
  assert.match(staleGreen.detail, /排程應在 2026-10-02 02:00 UTC 再跑,超過一天還沒有新的排程 run\(workflow state=disabled_inactivity\)/)
  const staleRed = classify({ runs: { ok: true, totalCount: 1, runs: [scheduledRun(9, '2026-10-01T07:00:00Z')] }, jobs: [] })
  assert.equal(staleRed.kind, 'stale')
  assert.equal(staleRed.verdict, 'red')
})

/** 假 GitHub:依路徑回 fixture,並記下每一個被問的路徑(只會收到路徑 —— 讀取端沒有任何寫入的管道)。 */
function fakeGitHub(routes) {
  const calls = []
  const github = path => {
    calls.push(path)
    for (const [pattern, respond] of routes) {
      const match = pattern.exec(path)
      if (match) {
        const out = typeof respond === 'function' ? respond(match) : respond
        return out.code ? out : { ok: true, code: 200, text: JSON.stringify(out) }
      }
    }
    return { ok: false, code: 404, text: '{"message":"Not Found"}' }
  }
  return { github, calls }
}
const runsBody = (runs, totalCount = runs.length) => ({ total_count: totalCount, workflow_runs: runs })
const WEEKLY = { file: 'weekly.yml', name: 'Weekly', crons: ['23 3 * * 3'] }
const FRESH = { file: 'fresh.yml', name: 'Fresh', crons: ['41 3 * * 4'] }
const LISTING = { ok: true, reason: null, scanned: 9, workflows: [DAILY, WEEKLY, FRESH] }
/** 0 筆那幾支要讀「cron 何時加進預設分支」(本地 git);讀取端的測試一律注入,不碰真的 repo。 */
const CRON_ADDED = workflow => Object.fromEntries(workflow.crons.map(cron => [cron, '2026-09-01T00:00:00Z']))

test('讀全部排程監看:只讀、兩批平行;0 筆靠「同一條查詢對別支拿到過資料」或 repo 層對照組證明', () => {
  const recent = /^repos\/o\/r\/actions\/workflows\/([^/]+)\/runs\?event=schedule&per_page=5$/
  const greens = /^repos\/o\/r\/actions\/workflows\/([^/]+)\/runs\?event=schedule&status=success&per_page=1$/
  const streak = /^repos\/o\/r\/actions\/workflows\/([^/]+)\/runs\?event=schedule&status=completed&created=%3E([^&]+)&per_page=1$/
  const jobs = /^repos\/o\/r\/actions\/runs\/(\d+)\/jobs\?filter=latest&per_page=50$/
  const meta = /^repos\/o\/r\/actions\/workflows\/([^/?]+)$/
  const control = /^repos\/o\/r\/actions\/runs\?event=schedule&per_page=1$/
  const dailyRuns = [5, 4, 3, 2, 1].map(n => scheduledRun(200 + n, `2026-10-${String(9 + n).padStart(2, '0')}T07:00:00Z`))

  // ① 有兩支拿到資料 → 第三支的 0 筆已被證明是真的 0 筆,不必打對照組
  {
    const { github, calls } = fakeGitHub([
      [recent, m => (m[1] === 'nightly.yml' ? runsBody(dailyRuns, 142) : m[1] === 'weekly.yml'
        ? runsBody([scheduledRun(301, '2026-10-14T08:49:41Z', 'success')], 11) : runsBody([], 0))],
      [greens, m => (m[1] === 'nightly.yml' ? runsBody([scheduledRun(30971099005, '2026-08-05T03:02:47Z', 'success')], 35)
        : m[1] === 'weekly.yml' ? runsBody([scheduledRun(301, '2026-10-14T08:49:41Z', 'success')], 1) : runsBody([], 0))],
      [streak, m => (m[1] === 'nightly.yml' && decodeURIComponent(m[2]) === '2026-08-05T03:02:47Z' ? runsBody([], 70) : { ok: false, code: 422 })],
      [jobs, m => ({ total_count: 1, jobs: [{ name: `job of ${m[1]}`, run_id: Number(m[1]), run_attempt: 1, conclusion: 'failure', steps: [{ name: 'Install', conclusion: 'failure' }] }] })],
      [meta, m => (m[1] === 'fresh.yml' ? { state: 'active', created_at: '2026-09-01T00:00:00Z' } : { ok: false, code: 500 })],
    ])
    const asked = []
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: workflow => { asked.push(workflow.file); return CRON_ADDED(workflow) } })
    assert.deepEqual(asked, ['fresh.yml'], '「cron 何時加進預設分支」只在 0 筆時才讀')
    assert.deepEqual(Object.keys(readout.monitors), ['nightly.yml', 'weekly.yml', 'fresh.yml'], '清單上的每一支都要有結論')
    assert.equal(readout.monitors['nightly.yml'].verdict, 'red')
    assert.match(readout.monitors['nightly.yml'].detail, /最後一次綠 2026-08-05,之後連 70 次沒綠/)
    assert.deepEqual(readout.monitors['nightly.yml'].failedJobs.map(job => job.failedStep), ['Install'])
    assert.equal(readout.monitors['weekly.yml'].verdict, 'green')
    assert.equal(readout.monitors['fresh.yml'].kind, 'never-ran')
    assert.equal(readout.monitors['fresh.yml'].verdict, 'unknown')
    assert.equal(readout.control, null)
    assert.ok(!calls.some(path => control.test(path)), '已被別支證明的查詢不必再打對照組')
    assert.ok(calls.every(path => path.startsWith('repos/o/r/actions/')), '只讀 Actions API')
    assert.equal(calls.filter(path => jobs.test(path)).length, 1, 'job 明細只讀不是綠的那一支')
    assert.ok(calls.filter(path => /\/workflows\/[^/]+\/runs\?/.test(path)).every(path => path.includes('event=schedule')),
      '每一條 run 查詢都只取排程那幾次(visual-regression.yml 也接 push / dispatch)')
  }

  // ② 每一支都 0 筆,repo 層對照組拿得到 → 已證明,逐支講是哪一種沒有
  {
    const { github, calls } = fakeGitHub([
      [recent, runsBody([], 0)],
      [greens, runsBody([], 0)],
      [control, runsBody([scheduledRun(1, '2026-10-14T07:00:00Z')], 500)],
      [meta, m => (m[1] === 'nightly.yml' ? { ok: false, code: 404, text: '{}' }
        : m[1] === 'weekly.yml' ? { state: 'disabled_inactivity', created_at: '2026-05-25T00:00:00Z' }
          : { state: 'active', created_at: '2026-10-14T08:00:00Z' })],
    ])
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: workflow => ({ [workflow.crons[0]]: '2026-10-14T08:00:00Z' }) })
    assert.deepEqual(readout.control, { code: 200, found: 1 })
    assert.equal(calls.filter(path => control.test(path)).length, 1, '對照組只打一次')
    assert.deepEqual(Object.values(readout.monitors).map(item => item.kind), ['not-registered', 'disabled', 'not-yet-due'])
    assert.ok(Object.values(readout.monitors).every(item => item.verdict === 'unknown'))
  }

  // ③ 每一支都 0 筆,對照組也 0 筆(例如篩選參數壞了)→ 證明不了,全部講量具失效,不得講「沒跑過」
  for (const controlResponse of [runsBody([], 0), { ok: false, code: 502 }]) {
    const { github } = fakeGitHub([[recent, runsBody([], 0)], [greens, runsBody([], 0)], [control, controlResponse],
      [meta, { state: 'active', created_at: '2026-09-01T00:00:00Z' }]])
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.deepEqual(Object.values(readout.monitors).map(item => item.kind), ['unproven-empty', 'unproven-empty', 'unproven-empty'])
  }

  // ④ API 全壞 / 傳輸丟錯 / 不知道 repo:每一支都是 query-failed,不丟錯(只講不擋)
  {
    const { github } = fakeGitHub([[/./, { ok: false, code: 503, text: '' }]])
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.deepEqual(Object.values(readout.monitors).map(item => item.kind), ['query-failed', 'query-failed', 'query-failed'])
    assert.equal(readout.transientFailures, 6, '503 是暫時性失敗,要數出來(快取據此不存)')
    const thrown = readScheduledMonitors('o/r', { githubBatch: () => { throw new Error('curl 不見了') }, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.ok(Object.values(thrown.monitors).every(item => item.kind === 'query-failed' && /curl 不見了/.test(item.detail)))
    const noRepo = readScheduledMonitors(null, { github: () => assert.fail('不知道 repo 就不得發請求'), listing: LISTING })
    assert.ok(Object.values(noRepo.monitors).every(item => item.verdict === 'unknown'))
  }

  // ⑤ 兩批:第一批每支 2 個查詢,第二批依第一批而定;批次介面收到的路徑與單筆介面相同
  {
    const batches = []
    const { github } = fakeGitHub([[recent, runsBody(dailyRuns, 142)], [greens, runsBody([], 0)], [jobs, { jobs: [] }]])
    readScheduledMonitors('o/r', { githubBatch: paths => { batches.push(paths); return paths.map(github) }, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.equal(batches.length, 2)
    assert.equal(batches[0].length, LISTING.workflows.length * 2)
  }

  // ⑤' 合併後在 main 上補跑(repository_dispatch)跟下一次 cron 等價(BL-746):補跑綠 → 歸零;補跑紅 → 照加;分支 push 的綠、讀不到的補跑都不算
  {
    const standInPath = /^repos\/o\/r\/actions\/workflows\/([^/]+)\/runs\?event=repository_dispatch&branch=main&per_page=5$/
    const standInRun = (id, at, conclusion, extra = {}) => ({ ...scheduledRun(id, at, conclusion), event: 'repository_dispatch', head_branch: 'main', ...extra })
    const listing = { ...LISTING, workflows: [{ ...DAILY, standIn: true }, WEEKLY] }
    const readNightly = (standIn, streakTotal = 70) => {
      const { github, calls } = fakeGitHub([[recent, runsBody(dailyRuns, 142)], [standInPath, standIn],
        [greens, runsBody([scheduledRun(41, '2026-08-05T03:02:47Z', 'success')], 35)], [streak, runsBody([], streakTotal)], [jobs, { jobs: [] }]])
      const out = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing, cronAdded: CRON_ADDED })
      assert.equal(calls.filter(path => standInPath.test(path)).length, 1, '只問收得到補跑的那一支')
      return out.monitors['nightly.yml']
    }
    assert.equal(readNightly(runsBody([], 0)).nonGreenStreak, 70, '對照組:沒有補跑 = 修前的讀數')
    const green = readNightly(runsBody([standInRun(900, '2026-10-14T09:30:00Z', 'success')]))
    assert.equal(green.verdict, 'green')
    assert.match(green.detail, /main 上補跑的/)
    const red = readNightly(runsBody([standInRun(900, '2026-10-14T09:30:00Z', 'failure')]))
    assert.equal(red.nonGreenStreak, 71, '補跑紅也是 main 上的一次沒綠')
    const before = readNightly(runsBody([standInRun(901, '2026-10-12T09:30:00Z', 'success')]))
    assert.equal(before.nonGreenStreak, 2, '補跑綠之後的排程又紅兩次 → 從補跑那次起算')
    for (const bad of [runsBody([standInRun(902, '2026-10-14T09:30:00Z', 'success', { event: 'push' })]), runsBody([standInRun(903, '2026-10-14T09:30:00Z', 'success', { head_branch: 'pkg/x' })]), { ok: false, code: 502, text: '{}' }]) {
      assert.equal(readNightly(bad).nonGreenStreak, 70, '不是 main 上的補跑、或讀不到 → 照修前')
    }
    // cron 停了(該跑沒跑)時,補跑的綠不能證明 cron 還活著
    const stopped = fakeGitHub([[recent, runsBody([scheduledRun(1, '2026-10-01T07:00:00Z', 'success')], 40)], [standInPath, runsBody([standInRun(900, '2026-10-14T09:30:00Z', 'success')])],
      [greens, runsBody([scheduledRun(1, '2026-10-01T07:00:00Z', 'success')], 1)], [meta, { state: 'disabled_inactivity', created_at: '2026-05-25T00:00:00Z' }]])
    assert.equal(readScheduledMonitors('o/r', { github: stopped.github, now: MONITOR_NOW, listing, cronAdded: CRON_ADDED }).monitors['nightly.yml'].kind, 'stale')
  }

  // ⑤'' 有「只列、不停」job 的那一支:連續沒綠的每一次都讀 job,最後接到合併前停 —— Mac 連紅 → 不停;別的 job 連紅 → 停;前一次的 job 讀不到 → 停
  {
    const own = { ...DAILY, file: 'a11y-and-size.yml' }
    const reds = [scheduledRun(205, '2026-10-14T07:00:00Z'), scheduledRun(204, '2026-10-13T07:00:00Z'), scheduledRun(203, '2026-10-12T07:00:00Z', 'success'), scheduledRun(202, '2026-10-11T07:00:00Z')]
    const read = failing => {
      const { github, calls } = fakeGitHub([[recent, runsBody(reds, 142)], [greens, runsBody([reds[2]], 35)],
        [jobs, m => (failing[m[1]] === undefined ? { ok: false, code: 404, text: '{}' } : { jobs: ['Platform-dependent browser checks (desktop)', 'Platform-dependent browser checks (iphone)', 'Monitor bundle size drift'].map(name => ({ name, run_id: Number(m[1]), run_attempt: 1, conclusion: failing[m[1]].includes(name) ? 'failure' : 'success', steps: [] })) })]])
      const out = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: { ...LISTING, workflows: [own] }, cronAdded: CRON_ADDED })
      assert.deepEqual(calls.filter(path => jobs.test(path)).map(path => jobs.exec(path)[1]), ['205', '204'], '讀到最後一次綠為止,更早的不讀')
      return escalateScheduledMonitors({ monitors: out.monitors, backlogItems: [] })
    }
    const mac = ['Platform-dependent browser checks (iphone)'], size = ['Monitor bundle size drift']
    const macRed = read({ 205: mac, 204: mac })
    assert.deepEqual([macRed.blocking, macRed.notices.map(item => item.streak)], [[], [2]])
    assert.deepEqual(read({ 205: size, 204: size }).blocking, ['a11y-and-size.yml'])
    assert.deepEqual(read({ 205: [...size, ...mac], 204: mac }).blocking, [])
    assert.deepEqual(read({ 205: size }).blocking, ['a11y-and-size.yml'])
  }

  // ⑥ 「綠過沒有」對每一支都回 0 筆:讀取端不得自己認定「已證明」—— 只講最近幾次,不講「全部 N 次」
  //   (判定表只驗了 classify 收到 proven 之後怎麼講;這裡驗 proven 是讀取端照實算出來的,M32 參數邊界)
  {
    const { github } = fakeGitHub([[recent, runsBody(dailyRuns, 142)], [greens, runsBody([], 0)], [jobs, { jobs: [] }]])
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    for (const item of Object.values(readout.monitors)) {
      assert.equal(item.nonGreenStreakIsLowerBound, true, `${item.file}:沒有任何一支證明「綠過沒有」拿得到資料,只能講至少`)
      assert.doesNotMatch(item.detail, /全部 \d+ 次/)
    }
    // 對照組:同一輪有一支回了 1 筆綠 = 已證明,另外兩支的 0 筆才講「全部沒綠」
    const proven = fakeGitHub([[recent, runsBody(dailyRuns, 142)],
      [greens, m => (m[1] === 'weekly.yml' ? runsBody([scheduledRun(301, '2026-10-07T08:49:41Z', 'success')], 1) : runsBody([], 0))],
      [streak, runsBody([], 3)], [jobs, { jobs: [] }]])
    const provenOut = readScheduledMonitors('o/r', { github: proven.github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.match(provenOut.monitors['nightly.yml'].detail, /全部 142 次排程沒有一次綠/)
    assert.equal(provenOut.monitors['nightly.yml'].nonGreenStreakIsLowerBound, false)
  }

  // ⑦ 篩選寫在網址上 ≠ 回來的就是那種東西(GitHub 對拼錯 / 不認得的查詢參數靜默忽略):每一筆都拿它自己的欄位對
  {
    const pushGreen = { ...scheduledRun(9, '2026-10-14T09:00:00Z', 'success'), event: 'push' }
    const freshRuns = [5, 4, 3, 2, 1].map(n => scheduledRun(400 + n, `2026-10-${String(9 + n).padStart(2, '0')}T07:00:00Z`))
    const { github } = fakeGitHub([
      [recent, m => runsBody(m[1] === 'nightly.yml' ? [pushGreen, ...dailyRuns] : m[1] === 'fresh.yml' ? freshRuns : dailyRuns, 142)],
      [greens, m => runsBody(m[1] === 'weekly.yml' ? [scheduledRun(42, '2026-09-01T07:00:00Z', 'failure')] : [scheduledRun(41, '2026-08-05T03:02:47Z', 'success')], 35)],
      // fresh.yml 的「之後跑完幾次」回了一筆還在跑的 → status=completed 沒生效
      [streak, m => (m[1] === 'fresh.yml' ? runsBody([scheduledRun(77, '2026-10-14T07:00:00Z', null, 'in_progress')], 9) : runsBody([], 70))],
      // weekly.yml 最新那次(205)的 job 清單回的是別次 run 的 job → 不是這一次的明細
      [jobs, m => ({ jobs: [{ name: `job of ${m[1]}`, run_id: m[1] === '205' ? 999 : Number(m[1]), run_attempt: 1, conclusion: 'failure', steps: [] }] })],
    ])
    const readout = readScheduledMonitors('o/r', { github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    const nightly = readout.monitors['nightly.yml']
    assert.notEqual(nightly.verdict, 'green', 'push 的綠不是排程的綠')
    assert.equal(nightly.kind, 'query-failed')
    assert.match(nightly.detail, /篩選沒生效:回了 1 筆不符\(event=schedule\)的 run/)
    const weekly = readout.monitors['weekly.yml']
    assert.equal(weekly.lastGreen, null, '不是綠的 run 不得當「最後一次綠」')
    assert.equal(weekly.nonGreenStreakIsLowerBound, true)
    assert.match(weekly.detail, /更早的讀不到/)
    const fresh = readout.monitors['fresh.yml']
    assert.equal(fresh.lastGreen.id, 41)
    assert.match(fresh.detail, /之後至少 5 次沒綠\(連續次數讀不到\)/, '「之後跑完幾次」回了沒跑完的 run = 篩選沒生效,不得拿它的 total_count 當確數')
    // job 明細:不屬於這一次 run 的 = 讀不到,不得拿來講「擋在哪一步」
    assert.equal(weekly.failedJobs, null)
    assert.match(weekly.detail, /讀不到 job 明細/)
    assert.deepEqual(fresh.failedJobs.map(job => job.name), ['job of 405'], '屬於這一次 run 的 job 照常列出(對照組)')
    // 「之後跑完幾次」回了比最後一次綠還早的 run = created 篩選沒生效;job 是較早那一輪(run_attempt 對不上)= filter=latest 沒生效
    const older = fakeGitHub([[recent, runsBody(dailyRuns, 142)],
      [greens, runsBody([scheduledRun(41, '2026-08-05T03:02:47Z', 'success')], 35)],
      [streak, runsBody([scheduledRun(40, '2026-08-01T03:00:00Z')], 74)],
      [jobs, m => ({ jobs: [{ name: `job of ${m[1]}`, run_id: Number(m[1]), run_attempt: 2, conclusion: 'failure', steps: [] }] })]])
    const olderOut = readScheduledMonitors('o/r', { github: older.github, now: MONITOR_NOW, listing: { ...LISTING, workflows: [DAILY] }, cronAdded: CRON_ADDED })
    assert.match(olderOut.monitors['nightly.yml'].detail, /之後至少 5 次沒綠\(連續次數讀不到\)/)
    assert.match(olderOut.monitors['nightly.yml'].detail, /讀不到 job 明細/)
    // 對照組也要對:repo 層回了一筆 push 的 run 不算「證明拿得到資料」
    const control = /^repos\/o\/r\/actions\/runs\?event=schedule&per_page=1$/
    const fakeControl = fakeGitHub([[recent, runsBody([], 0)], [greens, runsBody([], 0)],
      [control, runsBody([{ ...scheduledRun(1, '2026-10-14T07:00:00Z'), event: 'push' }], 500)],
      [meta, { state: 'active', created_at: '2026-09-01T00:00:00Z' }]])
    const controlOut = readScheduledMonitors('o/r', { github: fakeControl.github, now: MONITOR_NOW, listing: LISTING, cronAdded: CRON_ADDED })
    assert.deepEqual(Object.values(controlOut.monitors).map(item => item.kind), ['unproven-empty', 'unproven-empty', 'unproven-empty'])
    assert.equal(controlOut.control.found, null)
    assert.match(controlOut.control.error, /篩選沒生效/)
  }
})

test('排程監看只講不擋:讀取丟錯變成一行量具失效;同一行程 10 分鐘內重用;印出結論、多久以前、擋在哪一步與連結', () => {
  let reads = 0
  const read = () => { reads += 1; return { listing: { ok: true, reason: null, scanned: 1, count: 0 }, control: null, monitors: {} } }
  const first = scheduledMonitorsForReport('cache/test-a', { read, nowMs: 1_000_000 })
  assert.equal(scheduledMonitorsForReport('cache/test-a', { read, nowMs: 1_000_000 + 9 * 60_000 }), first)
  assert.equal(reads, 1, '10 分鐘內不重打')
  scheduledMonitorsForReport('cache/test-a', { read, nowMs: 1_000_000 + 11 * 60_000 })
  assert.equal(reads, 2, '超過 10 分鐘重讀')
  const failed = scheduledMonitorsForReport('cache/test-b', { read: () => { throw new Error('boom') }, nowMs: 5 })
  assert.equal(failed.listing.ok, false)
  assert.match(failed.listing.reason, /boom/)
  scheduledMonitorsForReport('cache/test-b', { read, nowMs: 6 })
  assert.equal(reads, 3, '丟錯的那次不快取')
  // 不完整的結果也不快取:否則一次斷網會讓接下來 10 分鐘每一輪都印同一份「讀不到」
  const incomplete = {
    清單不完整: { listing: { ok: false, reason: 'x', scanned: 0, count: 0 }, control: null, monitors: {} },
    暫時性失敗: { listing: { ok: true, reason: null, scanned: 1, count: 1 }, control: null, monitors: {}, transientFailures: 2 },
    查詢失敗: { listing: { ok: true, reason: null, scanned: 1, count: 1 }, control: null, monitors: { 'a.yml': { kind: 'query-failed' } } },
    證明不了: { listing: { ok: true, reason: null, scanned: 1, count: 1 }, control: null, monitors: { 'a.yml': { kind: 'unproven-empty' } } },
    讀不到狀態: { listing: { ok: true, reason: null, scanned: 1, count: 1 }, control: null, monitors: { 'a.yml': { kind: 'meta-unreadable' } } },
  }
  for (const [label, readout] of Object.entries(incomplete)) {
    let calls = 0
    const readBad = () => { calls += 1; return readout }
    scheduledMonitorsForReport(`cache/${label}`, { read: readBad, nowMs: 100 })
    scheduledMonitorsForReport(`cache/${label}`, { read: readBad, nowMs: 101 })
    assert.equal(calls, 2, `${label}的結果不得快取`)
  }
  let cleanCalls = 0
  const readClean = () => { cleanCalls += 1; return { listing: { ok: true, reason: null, scanned: 1, count: 1 }, control: null, transientFailures: 0, monitors: { 'a.yml': { kind: 'latest' } } } }
  scheduledMonitorsForReport('cache/clean', { read: readClean, nowMs: 100 })
  scheduledMonitorsForReport('cache/clean', { read: readClean, nowMs: 101 })
  assert.equal(cleanCalls, 1, '對照組:完整的結果照常快取')

  const lines = formatScheduledMonitorLines({
    listing: { ok: true, reason: null, scanned: 14, count: 3 },
    monitors: {
      'a.yml': { file: 'a.yml', name: 'A', crons: ['0 2 * * *'], verdict: 'red', detail: '2026-10-14 failure(3 小時前);最後一次綠 2026-08-05,之後連 70 次沒綠',
        url: 'https://github.com/o/r/actions/runs/1', failedJobs: [{ name: 'Monitor a11y drift', conclusion: 'failure', failedStep: 'Install' }] },
      'b.yml': { file: 'b.yml', name: 'B', crons: ['23 3 * * 3'], verdict: 'green', detail: '2026-10-14 綠(1 小時前)', url: 'https://github.com/o/r/actions/runs/2' },
      'c.yml': { file: 'c.yml', name: 'C', crons: ['41 3 * * 4'], verdict: 'unknown', detail: '排程 run 查詢回 0 筆…', url: null },
    },
  }).join('\n')
  assert.match(lines, /共 3 支\):🔴 1 紅 · ⚠️ 1 不明 · ⓘ 1 綠/)
  assert.match(lines, /🔴 A\(a\.yml,cron 0 2 \* \* \* UTC\):2026-10-14 failure\(3 小時前\);最後一次綠 2026-08-05,之後連 70 次沒綠/)
  assert.match(lines, /✗ Monitor a11y drift:failure,擋在「Install」/)
  assert.match(lines, /https:\/\/github\.com\/o\/r\/actions\/runs\/1/)
  assert.match(lines, /ⓘ B/)
  assert.match(lines, /⚠️ C/)
  assert.match(formatScheduledMonitorLines({ listing: { ok: false, reason: '讀不到 workflow 目錄(ENOENT)', scanned: 0, count: 0 }, monitors: {} }).join('\n'),
    /監看清單不完整\(量具\):讀不到 workflow 目錄/)
  assert.match(formatScheduledMonitorLines({ listing: { ok: true, reason: null, scanned: 3, count: 0 }, monitors: {} }).join('\n'),
    /掃了 3 支 workflow,沒有任何一支宣告 schedule/)
  assert.match(formatScheduledMonitorLines(undefined).join('\n'), /監看清單不完整/)

  // 執行面:printReport 真的讀全部、真的印;清單不得手寫檔名;不進五步判定,runner 不因它丟錯
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /const monitors = scheduledMonitorsForReport\(observation\.repository\)/, 'printReport 必須去讀全部排程監看')
  assert.match(reportBlock, /formatScheduledMonitorLines\(monitors\)/, '而且必須印給人看')
  assert.doesNotMatch(reportBlock, /['"`][\w.-]+\.ya?ml['"`]/, 'printReport 不得手寫 workflow 檔名(清單由 listScheduledWorkflows 機械列出)')
  const reader = src.slice(src.indexOf('export function readScheduledMonitors('), src.indexOf('let scheduledMonitorCache'))
  assert.match(reader, /found = listing \?\? listScheduledWorkflows\(\)/, '預設清單來自 workflow 檔')
  assert.match(reader, /cronAdded = cronAddedOnDefaultBranch \}/, '0 筆時「第一次該跑」預設從預設分支的 git 歷史起算(不是註冊時間)')
  assert.match(reader, /: curlGitHubParallel\)/, '預設傳輸是有假伺服器測試的平行版')
  assert.doesNotMatch(reader, /curlGitHub\('(POST|PUT|PATCH|DELETE)'/, '只讀')
  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.doesNotMatch(statusBlock, /visual-regression|ScheduledMonitor|scheduledMonitor/, '排程監看不得進五步判定(canonical:preview/canary/監看一律 non-blocking)')
  const runnerBlock = src.slice(src.indexOf('export function executeAutomaticRelease('), src.indexOf('function main('))
  assert.doesNotMatch(runnerBlock, /invariant\([^\n]*(visualMonitor|ScheduledMonitor|scheduledMonitor|monitors)/, 'runner 不得因監看結論丟錯')
})

test('curlGitHubParallel:回傳與 paths 同序(完成順序與送出順序不同也一樣)、狀態碼對得上;連線層失敗逐一重打、HTTP 錯照 GitHub 官方做法再讀(限流看 retry-after 或至少一分鐘、5xx 分開退避),整批失敗只探一次', async () => {
  // 假伺服器必須在另一個行程(spawnSync 跑 curl 時本行程的事件迴圈整個停住);以字面路徑啟動(harness 來源政策)。
  // NO_PROXY:curl 直連 127.0.0.1,不經開發機上的代理
  const server = spawn(process.execPath, ['infra/governance/test/fixtures/fake-github-parallel-server.mjs'], { cwd: ROOT, stdio: ['pipe', 'pipe', 'inherit'] })
  const savedProxy = { NO_PROXY: process.env.NO_PROXY, no_proxy: process.env.no_proxy }
  process.env.NO_PROXY = '127.0.0.1,localhost'
  process.env.no_proxy = '127.0.0.1,localhost'
  try {
    const port = await new Promise((resolvePort, reject) => {
      let buffered = ''
      server.once('error', reject)
      server.once('exit', code => reject(new Error(`假伺服器提前結束(exit ${code})`)))
      server.stdout.on('data', chunk => {
        buffered += chunk
        if (buffered.includes('\n')) resolvePort(Number(buffered.split('\n')[0]))
      })
    })
    const base = `http://127.0.0.1:${port}`
    const retried = []
    const retry = path => { retried.push(path); return { code: 203, ok: true, text: JSON.stringify({ path: 'retried' }) } }
    const paths = [`${base}/slow/600/first`, `${base}/runs?event=schedule&per_page=5`, `${base}/status/500/third`,
      `${base}/drop/fourth`, `${base}/status/404/fifth`, `${base}/sixth`]
    let waits = []
    const out = curlGitHubParallel(paths, { token: 'fixture-token', retry, wait: ms => { waits.push(ms) } })
    assert.equal(out.length, paths.length)
    assert.deepEqual(out.map(response => JSON.parse(response.text).path),
      ['/slow/600/first', '/runs?event=schedule&per_page=5', '/status/500/third', 'retried', '/status/404/fifth', '/sixth'],
      '第 i 個回應必須是第 i 個路徑的(最慢的那個送第一、回最後)')
    assert.deepEqual(out.map(response => response.code), [200, 200, 500, 203, 404, 200], '狀態碼逐一對上;404 這類不會自己好的照實回,不重打;一直 500 再讀 3 次仍 500 → 照實回')
    assert.deepEqual(out.map(response => response.ok), [true, true, false, true, false, true])
    assert.deepEqual(retried, [`${base}/drop/fourth`], '連線層失敗(HTTP 0)逐一重打;5xx 由本函式自己再讀,不走 retry')
    assert.deepEqual(waits, [1000, 4000, 9000], '5xx 照 octokit plugin-retry:再讀 3 次,第 n 次前等 n² 秒')
    assert.equal(JSON.parse(out[0].text).authorization, 'Bearer fixture-token')

    // 0.1.0-beta.167(S11):HTTP 錯真的再打假伺服器,照 GitHub 官方做法:次級限流有 retry-after 照它等、沒有至少等一分鐘、
    // 沒有限流訊號的 403(權限)與主要額度用完(remaining 0,要等到整點重置)不再送;5xx 1 / 4 / 9 秒退避、最多 3 次。
    // 對照組:改前(遇 403 / 429 / 5xx 一律等 3 秒再讀一次)這一段紅 —— 權限 403 被再讀、等待時間不對。
    waits = []
    retried.length = 0
    const transient = curlGitHubParallel([`${base}/limited/7/runs`, `${base}/limited/none/schedules`, `${base}/flaky/403/denied`, `${base}/flaky/502/contents`,
      `${base}/primary/core`, `${base}/status/404/gone`, `${base}/status/503/down`], { token: 'x', retry, wait: ms => { waits.push(ms) } })
    assert.deepEqual(transient.map(response => [response.code, response.ok]), [[200, true], [200, true], [403, false], [200, true], [403, false], [404, false], [503, false]],
      '次級限流(有 / 沒有 retry-after)與暫時性 502 再讀就讀到;權限 403、主要額度用完、404 照實回;一直 503 再讀 3 次仍照實回')
    assert.deepEqual(transient.map(response => JSON.parse(response.text).path), ['/limited/7/runs', '/limited/none/schedules', '/flaky/403/denied', '/flaky/502/contents', '/primary/core', '/status/404/gone', '/status/503/down'])
    assert.deepEqual(retried, [], 'HTTP 有回碼的再讀走本函式自己的 curl(帶標頭),不走 retry')
    assert.deepEqual(waits, [60000, 4000, 9000], '第一輪等最長的那個(沒有 retry-after 的限流 ≥ 一分鐘;retry-after 7 秒、502 1 秒都被涵蓋),之後只剩 503 照 4 / 9 秒')
    // 判定表(純函式):第 attempt 次再讀前等幾毫秒,null = 不再讀
    const table = [
      [{ code: 403, retryAfter: '30' }, 0, 30000], [{ code: 403, retryAfter: '30' }, 1, 60000], [{ code: 403, retryAfter: '30' }, 2, null],
      [{ code: 403 }, 0, null], [{ code: 403, text: 'You have exceeded a secondary rate limit' }, 0, 60000], [{ code: 403, text: 'secondary rate limit' }, 1, 120000],
      [{ code: 429 }, 0, 60000], [{ code: 403, remaining: '0' }, 0, null], [{ code: 429, remaining: '0', retryAfter: '5' }, 0, 5000], [{ code: 403, retryAfter: 'soon' }, 0, null],
      [{ code: 500 }, 0, 1000], [{ code: 502 }, 1, 4000], [{ code: 503 }, 2, 9000], [{ code: 599 }, 3, null],
      [{ code: 0 }, 0, null], [{ code: 200 }, 0, null], [{ code: 304 }, 0, null], [{ code: 401 }, 0, null], [{ code: 404 }, 0, null], [{ code: 422 }, 0, null], [{ code: 600 }, 0, null],
    ].filter(([input, attempt, want]) => gitHubRetryDelayMs(input, attempt) !== want)
    assert.deepEqual(table, [], '判定表不符')

    // curlGitHub 的請求本文走標準輸入:放命令列參數時,Linux 單一參數超過 131,072 位元組(macOS 全部合計約 1 MB)就丟 spawnSync curl E2BIG,合併那一步失敗
    const body = JSON.stringify({ commit_message: '合併說明'.repeat(250_000) })
    const sent = curlGitHub('PUT', `${base}/received/merge`, { token: 'x', body })
    const received = JSON.parse(sent.text)
    assert.deepEqual([sent.code, received.method, received.contentType, received.bytes, received.sha256],
      [200, 'PUT', 'application/json', Buffer.byteLength(body), createHash('sha256').update(body).digest('hex')], '3 MB 的本文一個位元組都不少')
    assert.equal(JSON.parse(curlGitHub('GET', `${base}/received/read`, { token: 'x' }).text).bytes, 0, '沒有本文的請求不送本文')

    // curlGitHub:唯讀的 GET 遇 5xx 再讀(GitHub 當下慢,不是讀不到);會改東西的不重送(伺服器可能已經做完),4xx 照實回
    const single = (method, path, from = base) => { const waited = []; const response = curlGitHub(method, `${from}${path}`, { token: 'x', body: method === 'GET' ? null : '{}', wait: ms => { waited.push(ms) } }); return [response.code, waited] }
    assert.deepEqual(single('GET', '/flaky/502/jobs'), [200, [1000]], '第一次 502、再讀就讀到')
    assert.deepEqual(single('GET', '/status/503/down'), [503, [1000, 4000, 9000]], '一直 503 → 再讀 3 次仍照實回')
    assert.deepEqual(single('GET', '/status/404/gone'), [404, []], '4xx 不再讀')
    for (const method of ['PUT', 'POST', 'PATCH']) {
      assert.deepEqual(single(method, `/flaky/502/${method}`), [502, []], `${method} 收到 502 不重送`)
      assert.deepEqual(single('GET', `/flaky/502/${method}`), [200, []], '伺服器只收過那一次')
    }
    // 沒有回應碼:GET 再讀;會改東西的分兩種 —— 伺服器收完才斷線(合併可能已經成功)不重送,根本沒送出去(連不上 / TLS 交握沒完成)才重試
    assert.deepEqual(single('GET', '/lost/read'), [200, [3000]], 'GET 斷線再讀就讀到')
    for (const method of ['PUT', 'POST', 'PATCH', 'DELETE']) {
      assert.deepEqual(single(method, `/lost/${method}`), [0, []], `${method} 送出後斷線不重送`)
      assert.equal(JSON.parse(curlGitHub('GET', `${base}/lost/${method}`, { token: 'x' }).text).times, 2, `伺服器只收過一次 ${method}(加這次查詢 = 2)`)
      assert.deepEqual(single(method, '/refused', 'http://127.0.0.1:1'), [0, [3000, 3000]], `${method} 連不上:還沒送出去,重試兩次`)
      assert.deepEqual(single(method, '/no-tls', base.replace('http:', 'https:')), [0, [3000, 3000]], `${method} TLS 交握沒完成:還沒送出去,重試兩次`)
    }

    // 有時限的讀(withGitHubReadBudget):先印一行;時間到 → 讀到的照回,沒讀到的回 timedOut(不是 ok),不再等、不再重打;時限外照舊
    const noted = []
    const began = Date.now()
    const timed = withGitHubReadBudget('測試', () => [
      ...curlGitHubParallel([`${base}/in-time`, `${base}/slow/8000/late`], { token: 'x' }),
      curlGitHub('GET', `${base}/after`, { token: 'x' }), curlGitHubParallel([`${base}/after-too`], { token: 'x' })[0],
    ], { ms: 1500, store: { get: () => null, set() {}, prune() {} }, print: line => noted.push(line) })
    assert.ok(Date.now() - began < 5000, `時限 1.5 秒,用了 ${Date.now() - began} 毫秒`)
    assert.deepEqual(timed.map(response => [response.ok, response.timedOut === true]), [[true, false], [false, true], [false, true], [false, true]])
    assert.match(noted[0], /^⏳ 測試:讀 GitHub/)
    assert.match(noted.at(-1), /還有 3 個請求沒讀到/)
    // 只收到半份內容(curl 照樣印 200)→ 讀不到,單發與平行都一樣
    const half = withGitHubReadBudget('測試', () => [curlGitHub('GET', `${base}/trickle/one`, { token: 'x' })], { ms: 1200, store: { get: () => null, set() {}, prune() {} }, print: () => {} })
    const halves = withGitHubReadBudget('測試', () => curlGitHubParallel([`${base}/whole`, `${base}/trickle/a`], { token: 'x' }), { ms: 1200, store: { get: () => null, set() {}, prune() {} }, print: () => {} })
    assert.deepEqual([...half, ...halves].map(response => [response.ok, response.timedOut === true]), [[false, true], [true, false], [false, true]])
    // 沒有時限也一樣:每次都傳到一半就斷 → 再讀兩次仍斷,回讀不到
    const cutWaits = []
    const cut = curlGitHub('GET', `${base}/cut/one`, { token: 'x', wait: ms => { cutWaits.push(ms) } })
    assert.deepEqual([cut.ok, cut.code, cutWaits], [false, 0, [3000, 3000]])
    assert.equal(curlGitHubParallel([`${base}/whole`, `${base}/cut/two`], { token: 'x', retry: path => curlGitHub('GET', path, { token: 'x', wait: () => {} }) })[1].ok, false)
    assert.equal(curlGitHub('GET', `${base}/outside`, { token: 'x' }).ok, true, '那一段結束就沒有時限了')
    waits = []
    curlGitHubParallel([`${base}/status/502/jobs`], { token: 'x', wait: ms => { waits.push(ms) }, serverErrorRetries: 0 })
    assert.deepEqual(waits, [], 'job 清單的 5xx 不重讀同一個網址(換小一點的頁由 settledReads 做)')

    // 整批都在連線層失敗(斷網 / 代理拒絕):只探第一個一次,探不通就整批照實回 0 —— 不逐一重打(每個約 6 秒,N 個就是一分多鐘)
    retried.length = 0
    const dead = curlGitHubParallel([`${base}/drop/a`, `${base}/drop/b`, `${base}/drop/c`], { token: 'x', retry: path => { retried.push(path); return { code: 0, ok: false, text: '' } } })
    assert.deepEqual(retried, [`${base}/drop/a`])
    assert.deepEqual(dead.map(response => [response.code, response.ok]), [[0, false], [0, false], [0, false]])
    // 對照組:探得通(暫時性)→ 其餘照常逐一重打,探到的那一個不打第二次
    retried.length = 0
    const flaky = curlGitHubParallel([`${base}/drop/a`, `${base}/drop/b`], { token: 'x', retry })
    assert.deepEqual(retried, [`${base}/drop/a`, `${base}/drop/b`])
    assert.deepEqual(flaky.map(response => response.code), [203, 203])
  } finally {
    for (const [key, value] of Object.entries(savedProxy)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    server.stdin.end()
    server.kill()
  }
})

test('cron 何時加進預設分支:走預設分支的 first-parent 歷史、用同一個 YAML 讀法確認;讀不到一律 null,不拿註冊時間代替', () => {
  // 真實情形:visual-regression / composition-fidelity 05-25 / 05-27 註冊,cron 08-01(8c595fcf #24)才加上
  const dir = mkdtempSync(join(tmpdir(), 'cron-added-'))
  const env = {
    ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(dir, 'gitconfig'),
    GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  }
  const repo = join(dir, 'repo')
  const git = (args, date = null) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', env: date ? { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : env }).trim()
  const executor = cwd => args => {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8', env })
    return { ok: result.status === 0, stdout: `${result.stdout}`.trim() }
  }
  const file = '.github/workflows/nightly.yml'
  const commit = (text, date, message) => {
    writeFileSync(join(repo, file), text)
    git(['add', '-A'])
    git(['commit', '-q', '-m', message], date)
  }
  try {
    mkdirSync(join(repo, '.github/workflows'), { recursive: true })
    git(['init', '-q', '-b', 'main'])
    // 05-25 建立,只在註解提到那條 cron:-S 會中,但 on.schedule 裡沒有 —— 必須靠 YAML 讀法排除
    commit("name: Nightly\non:\n  push:\n# 之後改成每天 '0 2 * * *' 跑\njobs: {}\n", '2026-05-25T14:00:00Z', 'add workflow')
    // 07-30 在支線加 cron,08-01 才 merge 進 main:落地時間是 merge 那一刻(--first-parent),不是支線 commit 的時間
    git(['checkout', '-q', '-b', 'side'])
    commit("name: Nightly\non:\n  push:\n  schedule:\n    - cron: '0 2 * * *'\n    - cron: '30 2 * * *'\njobs: {}\n", '2026-07-30T00:00:00Z', 'add cron on side')
    git(['checkout', '-q', 'main'])
    git(['merge', '-q', '--no-ff', '-m', 'merge side', 'side'], '2026-08-01T10:04:46Z')
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD'])
    const nightly = { file: 'nightly.yml', crons: ['0 2 * * *', '30 2 * * *', '45 9 * * *'] }
    const added = cronAddedOnDefaultBranch(nightly, { defaultBranch: 'main', git: executor(repo) })
    assert.deepEqual(Object.keys(added), nightly.crons)
    assert.equal(Date.parse(added['0 2 * * *']), Date.parse('2026-08-01T10:04:46Z'), `註解裡的同一串字不算、支線 commit 的時間不算:${added['0 2 * * *']}`)
    assert.equal(Date.parse(added['30 2 * * *']), Date.parse('2026-08-01T10:04:46Z'))
    assert.equal(added['45 9 * * *'], false, '歷史讀得到、預設分支上從沒有這條 cron = false(不是「未知」)')
    // 某個版本讀不出來(git show 失敗)就不得講「預設分支上沒有」:回 null
    const flaky = executor(repo)
    const noShow = cronAddedOnDefaultBranch(nightly, { defaultBranch: 'main', git: args => (args[0] === 'show' ? { ok: false, stdout: '' } : flaky(args)) })
    assert.deepEqual(noShow, { '0 2 * * *': null, '30 2 * * *': null, '45 9 * * *': false }, '-S 找不到任何 commit 的那條照樣是 false')

    // 讀不到的每一種都回 null(呼叫端講「何時加上未知」):淺 clone(最舊那筆只是截斷點)、沒有 origin/<預設分支>、不知道預設分支、git 丟錯
    const shallow = join(dir, 'shallow')
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${repo}`, shallow], { encoding: 'utf8', env })
    const allNull = Object.fromEntries(nightly.crons.map(cron => [cron, null]))
    assert.deepEqual(cronAddedOnDefaultBranch(nightly, { defaultBranch: 'main', git: executor(shallow) }), allNull, '淺 clone')
    assert.ok(executor(shallow)(['rev-parse', '--verify', 'refs/remotes/origin/main']).ok, '對照組:淺 clone 確實有 origin/main,是因為「淺」才回 null')
    git(['update-ref', '-d', 'refs/remotes/origin/main'])
    assert.deepEqual(cronAddedOnDefaultBranch(nightly, { defaultBranch: 'main', git: executor(repo) }), allNull, '沒有 origin/main')
    assert.deepEqual(cronAddedOnDefaultBranch(nightly, { defaultBranch: null, git: executor(repo) }), allNull, '不知道預設分支')
    assert.deepEqual(cronAddedOnDefaultBranch(nightly, { defaultBranch: 'main', git: () => { throw new Error('git 不見了') } }), allNull, 'git 丟錯')
    // 預設分支名取自 canonical(release-workflow.json),不寫死
    const asked = []
    cronAddedOnDefaultBranch(nightly, { git: args => { asked.push(args.join(' ')); return { ok: true, stdout: 'false' } } })
    assert.ok(asked.includes(`rev-parse --verify --quiet refs/remotes/origin/${workflow.automation.defaultBranch}^{commit}`), asked.join('\n'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('「被取消 / 逾時」不是「失敗」—— 兩者都擋發布,但講錯原因會把人送去修不存在的問題', () => {
  // 2026-09-21 實測:main 的 CI 有一個瀏覽器 job 跑 15.2 分撞到 15 分的 timeout-minutes,
  // GitHub 回 `cancelled`;13 個 job 全綠。閘印的卻是「CI 是紅的…先修 main 再發」,
  // 而且「紅的項目」一個都篩不出來 —— 因為報告端自己寫了一份比判定端更窄的條件。
  // 兩份平行實作必然漂移,而漂移的那一次正是最需要線索的那一次。
  const red = [
    { bucket: 'fail' }, { state: 'FAILURE' }, { state: 'error' },
    { conclusion: 'failure' }, { conclusion: 'cancelled' }, { conclusion: 'timed_out' },
    { conclusion: 'action_required' }, { conclusion: 'startup_failure' }, { bucket: 'cancel' },
  ]
  for (const row of red) assert.equal(rollupRowIsRed(row), true, `應判為紅:${JSON.stringify(row)}`)
  // 另一面:綠的、跳過的、還在跑的都不是紅 —— 否則閘會指控不存在的問題
  for (const row of [{ bucket: 'pass' }, { bucket: 'skipping' }, { state: 'SUCCESS' }, { conclusion: 'success' }, { conclusion: 'neutral' }, { conclusion: 'skipped' }, { bucket: 'pending' }, {}]) {
    assert.equal(rollupRowIsRed(row), false, `不該判為紅:${JSON.stringify(row)}`)
  }
  // 「沒有裁決」的子集:被取消 / 逾時
  for (const row of [{ bucket: 'cancel' }, { conclusion: 'cancelled' }, { conclusion: 'timed_out' }]) {
    assert.equal(rollupRowIsAborted(row), true, `應判為沒有裁決:${JSON.stringify(row)}`)
  }
  for (const row of [{ bucket: 'fail' }, { conclusion: 'failure' }, { state: 'error' }, { conclusion: 'startup_failure' }]) {
    assert.equal(rollupRowIsAborted(row), false, `真失敗不得被當成沒有裁決:${JSON.stringify(row)}`)
  }

  // 報告端與判定端必須用**同一個**述詞,不得再各寫一份
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /mainRows\.filter\(rollupRowIsRed\)/, '報告端必須用判定端同一個述詞篩紅的項目')
  assert.match(publishBlock, /redRows\.every\(rollupRowIsAborted\)/, '必須分辨「全部都是被取消/逾時」= 沒有裁決')
  assert.match(publishBlock, /沒有裁決/, '訊息必須講出是「沒有裁決」而不是「壞了」')
  assert.match(publishBlock, /重跑那一輪 CI/, '而且要講出正解是重新取得裁決,不是去修 main')
  const rollupStart = src.indexOf('function checkRollupStatus(')
  const rollupFn = src.slice(rollupStart, src.indexOf('export function selectPublishRun(', rollupStart))
  // 切片非空本身要先成立 —— 邊界寫錯會切出空字串,而空字串配 assert.match 只會給一句
  // 看不出原因的失敗(這一格本身在 2026-09-21 就這樣自摔過一次:packageVersion 在檔案裡
  // 出現在 checkRollupStatus **之前**,indexOf 回的位置比起點小,切出空的)。
  assert.ok(rollupFn.length > 100, `切不出 checkRollupStatus 的本體(長度 ${rollupFn.length})—— 斷言的邊界寫錯了,不是程式壞了`)
  assert.match(rollupFn, /rollup\.some\(rollupRowIsRed\)/, 'checkRollupStatus 也必須用同一支,不得留下第二份實作')
})

test('發布這一步看的是「守護 main 的 CI」,不含發布流程自己派出的那一輪', () => {
  // 2026-09-21 實測:一次失敗的發布,它的 check-run 就掛在同一個 main commit 上,
  // 於是這道閘讀到 failed 並印出「protected main 的 CI 是紅的」——而 main 的 CI 其實是
  // success,紅的是發布流程自己。後果有兩層:(1) 一次失敗就讓 main 永久紅、之後再也
  // 發不出去(自鎖);(2) 它指控了一個不存在的問題,比沉默更貴。
  const runs = [
    { name: 'CI', path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success' },
    { name: 'Release', path: '.github/workflows/release.yml', status: 'completed', conclusion: 'failure' },
    { name: 'Deploy Storybook', path: '.github/workflows/deploy-storybook.yml', status: 'completed', conclusion: 'success' },
  ]
  const guarding = filterOutPublishWorkflowRuns(runs, workflow.automation.publishWorkflow.file)
  assert.deepEqual(guarding.map(run => run.name), ['CI', 'Deploy Storybook'],
    '發布流程自己的 run 必須被排除,否則失敗一次就自鎖')
  // 另一面:守護 main 的 CI 真的紅時,必須留在集合裡讓閘紅 —— 不可連真警報一起濾掉
  const ciRed = filterOutPublishWorkflowRuns(
    [{ name: 'CI', path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'failure' }],
    workflow.automation.publishWorkflow.file,
  )
  assert.deepEqual(ciRed.map(run => run.name), ['CI'], '真正的 CI 紅燈不得被濾掉')

  // 2026-09-22 第二次修:只排除發布流程自己還不夠 —— 下游 Deploy Storybook / canary 是 workflow_run
  // 觸發、在 CI 綠之後才跑,閘在 CI 早已綠時仍多等二十幾分鐘;下游若卡住就永遠等。
  // 「該 sha 上所有 run 都完成」是「守護 main 的 CI 通過」的代理;改成指名 canonical 宣告的那一支。
  assert.equal(workflow.automation.ciWorkflow.file, 'ci.yml', 'canonical 必須宣告守護 main 的那一支 workflow')
  const mixed = [
    { name: 'CI', path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success' },
    { name: 'Deploy Storybook', path: '.github/workflows/deploy-storybook.yml', status: 'in_progress', conclusion: null },
    { name: 'Release', path: '.github/workflows/release.yml', status: 'completed', conclusion: 'failure' },
  ]
  assert.deepEqual(guardingCiRuns(mixed, workflow.automation.ciWorkflow.file).map(run => run.name), ['CI'],
    '只看守護 main 的那一支;下游還在跑、發布流程自己失敗,都不得影響')
  assert.deepEqual(guardingCiRuns(mixed, 'nope.yml'), [], '找不到守護 workflow 時回空,呼叫端當「讀不到」fail closed')
  {
    const src2 = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
    const start = src2.indexOf('function protectedMainCiRows(')
    const rowsFn = src2.slice(start, src2.indexOf('\n}\n', start) + 3)
    assert.ok(rowsFn.length > 100, '切不出 protectedMainCiRows 本體 —— 斷言邊界錯,不是程式壞')
    assert.match(rowsFn, /guardingCiRuns\(runs, ciWorkflowFile\)/, 'protectedMainCiRows 必須用指名的守護 workflow')
    assert.match(rowsFn, /workflow\.automation\.ciWorkflow\.file/, '而且檔名來自 canonical 宣告,不寫死')
  }

  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  // runner 必須真的在衝突時丟錯,否則狀態表多一格而空轉照舊
  const prBlock = src.slice(src.indexOf("if (incomplete.id === 'pr-checks')"), src.indexOf("if (incomplete.id === 'merge')"))
  assert.match(prBlock, /incomplete\.status !== 'conflicting'/, 'runner 必須在衝突時 fail closed,不得繼續每兩秒重試')
  assert.match(prBlock, /git merge origin\//, '訊息必須給出不需要 force 的解法')

  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /protectedMainCiRows\(workflow, observation\.repository, observation\.protectedMainSha\)/,
    'publish 必須用排除過發布流程的那份 row,不得直接用該 commit 上所有 check-run')
  assert.match(publishBlock, /紅的項目/, '閘紅的時候必須講出是哪一項紅,否則又是指控不存在的問題')

  // 帳本只能算**真的發出去**的版本:一次被中斷或失敗的嘗試不得燒掉一份發版同意
  //(2026-09-21 實測:帳本寫了 beta.141,而線上既沒有 release、npm 也沒有)。
  assert.match(publishBlock, /\.filter\(v => releaseCountsAsPublished\(observation\.repository, `v\$\{v\}`\)\)/,
    '帳本的每一筆必須對線上實況,否則失敗的嘗試會讓使用者被迫再說一次「發版」')
})

test('版號沒 bump 不得報五步完成 —— 而且那兩個 sha 真的是 collectLiveObservation 算出來的', () => {
  // 2026-09-21 實測(M37 第十種形狀):merge 把 4 個 commit 併進 protected main,版號沒 bump,
  // 於是 observation.tag 指向這次工作之前就發布好的 v0.1.0-beta.140 —— publish/readback/consumer
  // 三步全報 complete、release:auto exit 0,npm 上卻還是 9/20 那一版。判定表在上面那支測試,
  // 這裡鎖的是**參數邊界**:判定所需的兩個值,在正式流程裡確實有人算、也確實被消費。
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const observeBlock = src.slice(src.indexOf('export function collectLiveObservation('), src.indexOf('export function publishedBaselineRef('))
  assert.match(observeBlock, /tagCommitSha,/, 'observation 必須帶 tagCommitSha,否則判定式永遠拿到 undefined = 恆判 stale')
  assert.match(observeBlock, /protectedMainSha: main\?\.sha \|\| null/, 'observation 必須帶 protected main 的 head')

  const statusBlock = src.slice(src.indexOf('export function buildFiveStepStatus('), src.indexOf('export function listReleaseTags('))
  assert.match(statusBlock, /observation\.tagCommitSha === observation\.protectedMainSha/,
    'publish 必須直接比「tag 指向的 commit」與「protected main 的 head」,不得只看版號字串有沒有對應的 release')
  assert.doesNotMatch(statusBlock, /const readback = publishedRelease/,
    'readback 不得回頭讀 publishedRelease —— 那會讓假綠在步驟之間傳染')

  const publishBlock = src.slice(src.indexOf("if (incomplete.id === 'publish')"), src.indexOf("if (incomplete.id === 'readback')"))
  assert.match(publishBlock, /incomplete\.status !== 'stale-version'/,
    'runner 必須在 stale-version 丟錯 fail closed,不能只是狀態表上紅一格然後照樣往下跑')
})

test('發布授權與記帳是**行為**,不是字串比對 —— 一行 false 就關掉而測試全綠是不行的', () => {
  // 2026-09-21 對抗稽核:先前只有 assert.match(src, /authorizeDeepAuditPublish\(/),
  // 把呼叫包成 `false && authorizeDeepAuditPublish(...)` 照樣綠;recordConsentRelease
  // 包成 `if (false)` 也照樣綠 —— 帳本永遠空,上一條閘就永遠沒機會紅。改成在沙箱真的讀寫。
  //
  // **不使用動態 import**:治理 harness runner 禁止動態載入,而收據目錄已改成每次讀環境變數
  //(consentDir()),所以設好 env 直接呼叫既有匯出即可。
  const sandbox = mkdtempSync(join(tmpdir(), 'publish-authz-'))
  const previous = process.env.GOVERNANCE_RELEASE_CONSENT_DIR
  process.env.GOVERNANCE_RELEASE_CONSENT_DIR = resolve(sandbox, 'consent')
  mkdirSync(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, { recursive: true })
  try {
    const head = execFileSync('git', ['rev-parse', 'HEAD^{commit}'], { cwd: ROOT, encoding: 'utf8' }).trim()
    // 0.1.0-beta.168 包 consentrel ⑤:手動落地要對過對話紀錄 —— 這裡只要「有一份同意」,注入「對過了、是 user 打的」
    const receipt = writeReleaseConsent({ headSha: head, branch: 'claude/authz', quote: '發版', source: 'test',
      prompt: { promptId: 'authz-prompt-0001', sessionId: 'authz-session-0001' }, provenanceLookup: () => ({ status: 'user', reason: '測試注入:對話紀錄那一則是 user 打的' }), withdrawalLookup: () => null, contentLookup: () => null })
    assert.deepEqual(consentReleaseLedger(receipt.authorizationId), [])
    assert.equal(authorizeDeepAuditPublish(workflow, { completedFinalReleases: 0 }).authorization, 'final-release')

    recordConsentRelease('0.1.0-beta.996', receipt.authorizationId)
    assert.deepEqual(consentReleaseLedger(receipt.authorizationId), ['0.1.0-beta.996'],
      'recordConsentRelease 必須真的留下紀錄,否則「一份授權一次發布」永遠沒機會紅')

    assert.throws(() => authorizeDeepAuditPublish(workflow, { completedFinalReleases: 1 }), /incident/i)
  } finally {
    if (previous === undefined) delete process.env.GOVERNANCE_RELEASE_CONSENT_DIR
    else process.env.GOVERNANCE_RELEASE_CONSENT_DIR = previous
    rmSync(sandbox, { recursive: true, force: true })
  }
})

test('預覽可見集合不得退回 2026-09-20 修掉的破口', () => {
  // 那次的破口:集合只算 packages/<pkg>/src,漏掉 .storybook/ 與 apps/**/*.stories.tsx,
  // 於是改了畫面卻不重新確認。**驗行為不驗字串** —— 我第一版比對原始碼裡的 `.storybook`,
  // 而程式寫的是跳脫過的 `\.storybook`,當場自己紅(2026-09-21)。
  const hit = (path) => PRODUCT_VISIBLE.some((re) => re.test(path))
  for (const p of [
    'packages/design-system/src/components/Button/button.tsx',
    'packages/design-system/src/tokens/semantic.css',
    'packages/design-system/src/components/Button/button.stories.mdx',
    '.storybook/preview.ts',
    '.storybook/theme.css',
    'apps/work/src/pages/work-items/work-items.stories.tsx',
    // 2026-09-27(C6):storybook-config 沒有 src/,preview / preset / addon 直接住在套件根
    'packages/storybook-config/preview.tsx',
    'packages/storybook-config/addons-preset.ts',
    'packages/storybook-config/addons/ds-devmode/preview.ts',
    'packages/storybook-config/addons/ds-devmode/preset.ts',
  ]) assert.ok(hit(p), `${p} 是預覽看得見的,漏掉就是 2026-09-20 那個破口`)
  for (const p of [
    'packages/design-system/package.json',
    'scripts/tools/release-orchestrator.mjs',
    'AGENTS.md',
    '.github/workflows/ci.yml',
    'packages/storybook-config/package.json',
    'packages/storybook-config/tsconfig.json',
    'packages/storybook-config/dist/preview.js',
  ]) assert.equal(hit(p), false, `${p} 不進 bundle,不該讓 user 重新確認`)
})

test('consumer 鏈:少跳一版時先派手上那一版的下一版,不是目前這一版(2026-09-30 WM 145 vs beta.147)', () => {
  const tags = ['v0.1.0-beta.147', 'v0.1.0-beta.146', 'v0.1.0-beta.145', 'v0.1.0-beta.144']
  assert.equal(nextConsumerVersion('0.1.0-beta.145', tags, '0.1.0-beta.147'), '0.1.0-beta.146', 'WM 停在 145 → 先派 146')
  assert.equal(nextConsumerVersion('0.1.0-beta.146', tags, '0.1.0-beta.147'), '0.1.0-beta.147', '146 的下一版就是目前這一版')
  assert.equal(nextConsumerVersion('0.1.0-beta.146', tags.slice(1), '0.1.0-beta.147'), '0.1.0-beta.147', '本地 tag 還沒 fetch 到 147 → 退回目前這一版')
  assert.equal(nextConsumerVersion(null, tags, '0.1.0-beta.147'), '0.1.0-beta.147', 'installed 讀不到 → 維持舊行為,不多假設')
  assert.equal(nextConsumerVersion('0.1.0-beta.999', tags, '0.1.0-beta.147'), '0.1.0-beta.147', '不在鏈上 → 目前這一版')
  assert.equal(nextConsumerVersion('0.1.0-beta.147', tags, '0.1.0-beta.147'), '0.1.0-beta.147', '已是最新 → 目前這一版')
})


test('BL-121 main CI rerun: only no-verdict runs, once, only with the dedicated rerun token', () => {
  // 憑證檔兩面:文字編輯器存檔的尾端換行要可用;空檔 / 只有空白 / 不存在 = 沒有憑證
  const dir = mkdtempSync(join(tmpdir(), 'bl121-token-'))
  try {
    const withNewline = join(dir, 'with-newline'); writeFileSync(withNewline, 'github_pat_abc\n')
    const empty = join(dir, 'empty'); writeFileSync(empty, '')
    const blank = join(dir, 'blank'); writeFileSync(blank, ' \n\t\n')
    assert.equal(readActionsRerunToken({ path: withNewline }), 'github_pat_abc', '尾端換行去掉後可用')
    assert.equal(readActionsRerunToken({ path: empty }), null, '空檔不可用')
    assert.equal(readActionsRerunToken({ path: blank }), null, '只有空白不可用')
    assert.equal(readActionsRerunToken({ path: join(dir, 'missing') }), null, '不存在不可用')
  } finally { rmSync(dir, { recursive: true, force: true }) }
  assert.match(ACTIONS_RERUN_TOKEN_PATH, /\.config\/qijenchen-governance\/github-actions-rerun-token\.txt$/)

  // 步驟名由 ci.yml 釘住:改名會讓判定永遠讀不到安裝步驟 / fan-in,這裡先紅
  const ci = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8')
  assert.ok(ci.includes(`- name: ${MAIN_CI_INSTALL_STEP}`))
  for (const name of MAIN_CI_ARTIFACT_TRANSFER_STEPS) assert.ok(ci.includes(`- name: ${name}`), `BL-499:共用建置的上傳 / 下載步驟名由 ci.yml 釘住(${name})`)
  assert.ok(ci.includes(`- name: ${MAIN_CI_FAN_IN_STEP}`))
  assert.ok(ci.includes(`- name: ${MAIN_CI_FULL_SUITE_STEP}`), 'BL-340 選項 B:Full suite 的判定步驟名由 ci.yml 釘住')

  const step = (name, conclusion = 'success') => ({ name, conclusion })
  const setup = [step('Set up job'), step('Run actions/checkout@v4'), step('Run actions/setup-node@v4')]
  const installDied = { name: 'Verify browser (agent) (a)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP, 'failure'), step('Build publishable libraries and declarations', 'skipped')] }
  const gateRed = { name: 'Verify static', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('TypeScript project check', 'failure')] }
  const cancelled = { name: 'Verify browser (footer gutter) (b)', conclusion: 'cancelled', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Overlay footer gutter (browser)', 'cancelled')] }
  const fanIn = { name: 'Verify(tsc + tests + compile + build)', conclusion: 'failure', steps: [step('Set up job'), step(MAIN_CI_FAN_IN_STEP, 'failure')] }
  const noInstallStep = { name: 'hooks-linux', conclusion: 'failure', steps: [step('Set up job'), step('Assert hook interpreters are present', 'failure')] }
  const green = { name: 'Verify browser (cursor)', conclusion: 'success', steps: [] }
  // BL-340 選項 B:Full suite 也是 fan-in(只彙整上游);只有它和 Verify 紅、上游帶「沒有裁決」→ 照樣重跑
  const fullSuiteFanIn = { name: FULL_SUITE_CHECK_NAME, conclusion: 'failure', steps: [step('Set up job'), step(MAIN_CI_FULL_SUITE_STEP, 'failure')] }
  assert.equal(mainCiJobIsFanIn(fullSuiteFanIn), true)
  assert.equal(mainCiJobIsFanIn({ ...fullSuiteFanIn, steps: [step('Set up job'), step('Checkout reviewed source', 'failure')] }), false, '簽出就紅 = 不是 fan-in 的衍生紅')
  assert.equal(mainCiJobLacksVerdict(installDied), true)
  assert.equal(mainCiJobLacksVerdict(cancelled), true)
  assert.equal(mainCiJobLacksVerdict(gateRed), false, '安裝之後的閘紅了 = 有裁決')
  assert.equal(mainCiJobLacksVerdict(noInstallStep), false, '找不到安裝步驟就證明不了沒有裁決')
  // BL-499:共用建置 artifact 的上傳 / 下載是網路讀寫、還沒有閘跑 → 沒有裁決;還原(新鮮度 / 逐檔核對)紅、建置本身紅 = 有裁決
  const [UPLOAD_STEP, DOWNLOAD_STEP] = MAIN_CI_ARTIFACT_TRANSFER_STEPS
  const downloadDied = { name: 'Verify browser (cursor)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step(DOWNLOAD_STEP, 'failure'), step('Restore the shared browser build', 'skipped')] }
  const uploadDied = { name: 'Build browser artifact', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Build the Storybook the browser gates load'), step(UPLOAD_STEP, 'failure')] }
  const restoreRed = { name: 'Verify browser (cursor)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step(DOWNLOAD_STEP), step('Restore the shared browser build', 'failure')] }
  const buildRed = { name: 'Build browser artifact', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Build the Storybook the browser gates load', 'failure'), step(UPLOAD_STEP, 'skipped')] }
  assert.equal(mainCiJobLacksVerdict(downloadDied), true, 'BL-499:下載共用建置失敗 = 沒有裁決')
  assert.equal(mainCiJobLacksVerdict(uploadDied), true, 'BL-499:建置成功、上傳失敗 = 沒有裁決')
  assert.equal(mainCiJobLacksVerdict(restoreRed), false, 'BL-499:還原時新鮮度 / 逐檔核對紅 = 有裁決')
  assert.equal(mainCiJobLacksVerdict(buildRed), false, 'BL-499:建置本身紅 = 有裁決')
  assert.equal(mainCiJobLacksVerdict({ ...downloadDied, steps: [...setup, step(MAIN_CI_INSTALL_STEP), step(DOWNLOAD_STEP), step('Restore the shared browser build'), step('Agent panel (browser)', 'failure')] }), false, 'BL-499:下載之後的閘紅 = 有裁決')
  // 建置 job 上傳失敗 → 下游瀏覽器 job skipped(不算紅)、兩個 fan-in 紅:重跑(rerun-failed-jobs 連依賴它的 job 一起重跑)
  assert.deepEqual(decideMainCiRerun({ runAttempt: 1, jobs: [uploadDied, { name: 'Verify browser (cursor)', conclusion: 'skipped', steps: [] }, fanIn, fullSuiteFanIn, green], tokenAvailable: true }).reason, 'rerun')
  assert.deepEqual(decideMainCiRerun({ runAttempt: 1, jobs: [buildRed, fanIn, fullSuiteFanIn, green], tokenAvailable: true }).reason, 'has-verdict')
  const table = [
    [{ runAttempt: 1, jobs: [installDied, fanIn, green], tokenAvailable: true }, true, 'rerun'],
    [{ runAttempt: 1, jobs: [cancelled, fanIn, green], tokenAvailable: true }, true, 'rerun'],
    [{ runAttempt: 1, jobs: [installDied, fanIn, fullSuiteFanIn, green], tokenAvailable: true }, true, 'rerun'],
    [{ runAttempt: 1, jobs: [fanIn, fullSuiteFanIn, green], tokenAvailable: true }, false, 'has-verdict'],
    [{ runAttempt: 1, jobs: [installDied, gateRed, fanIn], tokenAvailable: true }, false, 'has-verdict'],
    [{ runAttempt: 1, jobs: [noInstallStep, fanIn], tokenAvailable: true }, false, 'has-verdict'],
    [{ runAttempt: 1, jobs: [fanIn, green], tokenAvailable: true }, false, 'has-verdict'],
    [{ runAttempt: 2, jobs: [installDied, fanIn], tokenAvailable: true }, false, 'already-rerun'],
    [{ runAttempt: 1, jobs: [installDied, fanIn], tokenAvailable: false }, false, 'no-token'],
    [{ runAttempt: 1, jobs: [green], tokenAvailable: true }, false, 'no-red-jobs'],
  ]
  for (const [input, rerun, reason] of table) {
    const got = decideMainCiRerun(input)
    assert.equal(got.rerun, rerun, reason)
    assert.equal(got.reason, reason)
  }

  // 規劃端(假 GitHub):有憑證 → 只送一次 rerun-failed-jobs、帶的是重跑憑證;沒有憑證 → 不送、note 指名那個檔
  const workflow = { automation: { ciWorkflow: { file: 'ci.yml' } } }
  // 照真實 API 的形狀:run 帶 status / updated_at;GET runs/77 回單一 run;ci-instrument-rerun 的執行紀錄(BL-528)預設「完成後它已判完、沒按」
  const CI_DONE_AT = '2026-12-15T04:10:00Z'
  const ciRun77 = (runAttempt = 1) => ({ id: 77, path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'failure', run_attempt: runAttempt, updated_at: CI_DONE_AT })
  const instrumentDecided = [{ id: 501, status: 'completed', conclusion: 'success', created_at: '2026-12-15T04:10:05Z' }]
  const fake = (jobs, runAttempt = 1, { instrumentRuns = instrumentDecided, latest = () => ciRun77(runAttempt) } = {}) => {
    const calls = []
    const curl = (method, path, options = {}) => {
      calls.push({ method, path, token: options.token ?? null })
      if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ jobs }) }
      if (method === 'POST') return { ok: true, code: 201, text: '' }
      if (path.includes('/workflows/ci-instrument-rerun.yml/runs')) return instrumentRuns === null ? { ok: false, code: 502, text: '' } : { ok: true, code: 200, text: JSON.stringify({ workflow_runs: instrumentRuns }) }
      if (/\/actions\/runs\/77$/.test(path)) { const run = latest(); return run ? { ok: true, code: 200, text: JSON.stringify(run) } : { ok: false, code: 502, text: '' } }
      return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [ciRun77(runAttempt), { id: 78, path: '.github/workflows/release.yml', status: 'completed', conclusion: 'failure', run_attempt: 1 }] }) }
    }
    return { curl, calls }
  }
  const withToken = fake([installDied, fanIn])
  const requested = new Set()
  const first = planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: withToken.curl, readToken: () => 'github_pat_abc', requested })
  assert.equal(first.rerun, true)
  const posts = withToken.calls.filter(call => call.method === 'POST')
  assert.deepEqual(posts, [{ method: 'POST', path: 'repos/ajenchen/design-system/actions/runs/77/rerun-failed-jobs', token: 'github_pat_abc' }])
  const again = planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: withToken.curl, readToken: () => 'github_pat_abc', requested })
  assert.equal(again.rerun, true)
  assert.equal(withToken.calls.filter(call => call.method === 'POST').length, 1, 'API 還顯示舊的那一次時不重送')
  const noToken = fake([installDied, fanIn])
  const stop = planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: noToken.curl, readToken: () => null, requested: new Set() })
  assert.equal(stop.rerun, false)
  assert.match(stop.note, /github-actions-rerun-token/)
  assert.equal(noToken.calls.filter(call => call.method === 'POST').length, 0)
  const realRed = fake([gateRed, fanIn])
  assert.deepEqual(planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: realRed.curl, readToken: () => 'github_pat_abc', requested: new Set() }), { rerun: false, note: null })
  assert.equal(realRed.calls.filter(call => call.method === 'POST').length, 0)
  // job 清單超過 100 筆(BL-499 之後 CI 一輪 101 個):第 2 頁讀不到 = 清單不完整 → 不重跑(只讀第 1 頁會漏掉第 101 個以後的紅)
  const truncated = (() => {
    const calls = []
    const curl = (method, path, options = {}) => {
      calls.push({ method, path, token: options.token ?? null })
      if (path.includes('/jobs') && path.endsWith('&page=2')) return { ok: false, code: 502, text: '' }
      if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ total_count: 101, jobs: [installDied, fanIn] }) }
      if (method === 'POST') return { ok: true, code: 201, text: '' }
      return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [ciRun77()] }) }
    }
    return { curl, calls }
  })()
  const cut = planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: truncated.curl, readToken: () => 'github_pat_abc', requested: new Set() })
  assert.equal(cut.rerun, false, 'job 清單不完整 → 不自動重跑')
  assert.match(cut.note, /完整 job 清單/)
  assert.equal(truncated.calls.filter(call => call.method === 'POST').length, 0)
  // 第 2 頁讀得到:裡面有裁決的紅 → 不重跑;對照:第 2 頁只是另一個安裝失敗 → 照樣重跑(BL-522 補審 (a))
  const twoPages = (secondPage) => {
    const base = fake([])
    const curl = (method, path, options = {}) => (path.includes('/jobs?')
      ? { ok: true, code: 200, text: JSON.stringify({ total_count: 3, jobs: path.endsWith('&page=2') ? [secondPage] : [installDied, fanIn] }) }
      : base.curl(method, path, options))
    return { curl, calls: base.calls }
  }
  const redOnPageTwo = twoPages(gateRed)
  assert.deepEqual(planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: redOnPageTwo.curl, readToken: () => 'github_pat_abc', requested: new Set() }), { rerun: false, note: null })
  assert.equal(redOnPageTwo.calls.filter(call => call.method === 'POST').length, 0, '第 2 頁有真的紅 → 不送重跑')
  const installOnPageTwo = twoPages(installDied)
  assert.equal(planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: installOnPageTwo.curl, readToken: () => 'github_pat_abc', requested: new Set() }).rerun, true, '對照:第 2 頁也只是安裝失敗 → 重跑')

  // 憑證值不出現在任何輸出 / 錯誤訊息:被拒(403)的 note、送不出去(curl 例外帶 spawnargs)的例外,兩面
  const secret = 'github_pat_SECRET_VALUE_123'
  const rejected = fake([installDied, fanIn])
  const rejectingCurl = (method, path, options) => (method === 'POST' ? { ok: false, code: 403, text: '{"message":"Resource not accessible"}' } : rejected.curl(method, path, options))
  const denied = planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: rejectingCurl, readToken: () => secret, requested: new Set() })
  assert.equal(denied.rerun, false)
  assert.match(denied.note, /HTTP 403/)
  assert.ok(!denied.note.includes(secret), 'note 不含憑證值')
  const throwingCurl = (method, path, options) => {
    if (method !== 'POST') return rejected.curl(method, path, options)
    const error = new Error(`spawnSync curl ETIMEDOUT Authorization: Bearer ${options.token}`)
    error.code = 'ETIMEDOUT'; error.spawnargs = ['-H', `Authorization: Bearer ${options.token}`]
    throw error
  }
  let thrown = null
  try { planProtectedMainCiRerun(workflow, 'ajenchen/design-system', 'a'.repeat(40), { curl: throwingCurl, readToken: () => secret, requested: new Set() }) } catch (error) { thrown = error }
  assert.ok(thrown, '送不出去要丟錯')
  assert.match(thrown.message, /ETIMEDOUT/)
  assert.ok(!JSON.stringify({ message: thrown.message, ...thrown, cause: String(thrown.cause ?? '') }).includes(secret), '例外的訊息與屬性都不含憑證值')
  assert.ok(!inspect(thrown).includes(secret), 'console.error 印出來也不含')

  // 呼叫端真的在兩道「停下」之前先問重跑(不是平行實作)
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const planAt = src.indexOf('const rerunPlan = planProtectedMainCiRerun(workflow, observation.repository, observation.protectedMainSha)')
  const abortedAt = src.indexOf('const allAborted = redRows.length > 0')
  assert.ok(planAt > 0 && abortedAt > planAt)
})

// ─────────────────────────────────────────────────────────────────────────────
// BL-281(2026-12-06,0.1.0-beta.160 發版途中兩個發版程式 bug;M37 第八形「沒讀到 ≠ 沒有」)
//   (a) 讀 PR 失敗被當成「沒有 PR」→ 重推分支、開出第二個 PR #188
//   (b) gh-shim 的 run list 少 displayTitle / headBranch → 發布後檢查早已 success,readback 空等 45 分
// 兩處都是「單元測試餵真 gh 的完整欄位所以綠」:這裡一律經過 ghShim 本身(假 GitHub 回應,REST 欄位名 2026-12-06 以本 repo 實際回應核對)。
// ─────────────────────────────────────────────────────────────────────────────

const BL281_REPO = 'acme/ds'
const restRun = (over = {}) => ({
  id: 47616202208, name: 'Verify published consumer', display_title: 'Verify published consumer 0.1.0-beta.160',
  head_branch: 'main', head_sha: 'e'.repeat(40), event: 'repository_dispatch', status: 'completed', conclusion: 'success',
  run_number: 12, run_attempt: 1, run_started_at: '2026-12-06T06:00:00Z', created_at: '2026-12-06T06:00:00Z',
  updated_at: '2026-12-06T06:05:00Z', html_url: 'https://github.com/acme/ds/actions/runs/47616202208', workflow_id: 99, ...over,
})
const restPull = (over = {}) => ({
  number: 187, state: 'closed', title: 'chore(ds): sync v0.1.0-beta.160', body: `Version 0.1.0-beta.160 at ${'c'.repeat(40)}`,
  html_url: 'https://github.com/acme/ds/pull/187', head: { ref: 'pkg/b160', sha: 'a'.repeat(40) }, base: { ref: 'main', sha: 'b'.repeat(40) },
  merged_at: '2026-12-06T05:15:34Z', merge_commit_sha: 'c'.repeat(40), draft: false, created_at: '2026-12-05T00:00:00Z',
  closed_at: '2026-12-06T05:15:34Z', ...over,
})
const openPull = (over = {}) => restPull({ state: 'open', merged_at: null, merge_commit_sha: null, closed_at: null, ...over })
const restRelease = {
  id: 1, tag_name: 'v0.1.0-beta.160', name: 'v0.1.0-beta.160', draft: false, prerelease: true, immutable: true,
  published_at: '2026-12-06T06:05:16Z', created_at: '2026-12-06T06:00:00Z', html_url: 'https://github.com/acme/ds/releases/tag/v0.1.0-beta.160', target_commitish: 'main',
}

/** 假 GitHub:routes = [[正則, 回應]];回應是數字 = 那個 HTTP 失敗碼,函式 = 依呼叫次數決定。沒對到 = 404。 */
function fakeGitHubRest(routes) {
  const calls = []
  const transport = (method, path) => {
    calls.push(`${method} ${path}`)
    for (const [pattern, reply] of routes) {
      if (!pattern.test(path)) continue
      const value = typeof reply === 'function' ? reply(calls.filter(call => pattern.test(call)).length) : reply
      if (typeof value === 'number') return { code: value, ok: false, text: JSON.stringify({ message: `HTTP ${value}` }) }
      return { code: 200, ok: true, text: JSON.stringify(value) }
    }
    return { code: 404, ok: false, text: '{"message":"Not Found"}' }
  }
  return { transport, calls, read: (args, options = {}) => ghShim(args, { ...options, transport }) }
}

/** orchestrator 原始碼裡每個 gh `--json` 呼叫點 → { shape, fields }。認不出形狀或欄位的呼叫點留 null,由測試指名(新增呼叫點不會被漏掉)。 */
function ghJsonCallSites(source) {
  const sites = []
  const pattern = /'--json',\s*(?:'([^']+)'|(\w+))/g
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) {
    const before = source.slice(Math.max(0, match.index - 400), match.index)
    const shapes = [...before.matchAll(/\[\s*'(run|pr|release)',\s*'(list|view|checks)'/g)]
    const shape = shapes.length ? `${shapes.at(-1)[1]} ${shapes.at(-1)[2]}` : null
    let fields = match[1] ?? null
    if (match[2] === 'fields') fields = buildPullRequestLookupArgs(BL281_REPO, 'x').view.at(-1) // buildPullRequestLookupArgs 的那兩個(view / allStates 同一組)
    sites.push({ at: source.slice(0, match.index).split('\n').length, shape, fields })
  }
  return sites
}
const ORCHESTRATOR_SOURCE = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
const GH_JSON_SITES = ghJsonCallSites(ORCHESTRATOR_SOURCE)

function shimArgsFor(shape, fields) {
  const [command, sub] = shape.split(' ')
  const positional = shape === 'pr view' ? ['pkg/b160'] : shape === 'pr checks' ? ['187'] : shape === 'release view' ? ['v0.1.0-beta.160'] : []
  return [command, sub, ...positional, '--repo', BL281_REPO, ...(shape === 'run list' ? ['--workflow', 'verify-published-consumer.yml'] : []), '--json', fields]
}
const contractGitHub = () => fakeGitHubRest([
  [/\/actions\/workflows\/[^/]+\/runs/, { workflow_runs: [restRun()] }],
  [/\/pulls\?state=open&head=/, [openPull()]],
  [/\/pulls\/187$/, { ...openPull(), mergeable: true, mergeable_state: 'clean', merged: false }],
  [/\/pulls\?state=all/, [restPull()]],
  [/\/releases\/tags\//, restRelease],
  [/\/check-runs/, { check_runs: [{ name: 'Verify static', status: 'completed', conclusion: 'success', app: { name: 'GitHub Actions' } }] }],
])
/** 每個呼叫點經 shim 回來的每一列,必須恰好有呼叫端要的那幾欄、而且每欄都有值(假回應每一欄都給了)。回 [缺口]。 */
function shimContractGaps(jsonFields = GH_SHIM_JSON_FIELDS) {
  const gaps = []
  for (const site of GH_JSON_SITES) {
    const fields = site.fields.split(',')
    let rows
    try {
      const out = ghShim(shimArgsFor(site.shape, site.fields), { transport: contractGitHub().transport, jsonFields })
      rows = [JSON.parse(out.stdout)].flat()
    } catch (error) {
      gaps.push({ line: site.at, shape: site.shape, error: error.message })
      continue
    }
    if (!rows.length) gaps.push({ line: site.at, shape: site.shape, error: 'shim 沒有回任何一列' })
    for (const row of rows) {
      const keys = Object.keys(row).sort()
      if (JSON.stringify(keys) !== JSON.stringify([...fields].sort())) gaps.push({ line: site.at, shape: site.shape, keys })
      for (const field of fields) if (row[field] === null || row[field] === undefined) gaps.push({ line: site.at, shape: site.shape, field })
    }
  }
  return gaps
}

test('BL-528:main CI 的重跑與 ci-instrument-rerun 對齊 —— 同一輪只按一次、誰先按都算,另一邊讀到已重跑就等結果', () => {
  // 那支 workflow 真的存在、收 CI 的 workflow_run、而且收 main push 那一輪(release:auto 才有東西可等)
  const instrumentSource = readFileSync(resolve(ROOT, `.github/workflows/${CI_INSTRUMENT_RERUN_WORKFLOW_FILE}`), 'utf8')
  assert.match(instrumentSource, /workflow_run:\s*\n\s*workflows: \[CI\]/)
  assert.ok(instrumentSource.includes("github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main'"), 'ci-instrument-rerun 要收 main push 那一輪')

  // ① 按之前再讀一次:只有「第 1 次、已完成」才准按(與 workflow 的 "1 completed" 同一條)
  for (const [run, expected] of [
    [{ run_attempt: 1, status: 'completed' }, true],
    [{ run_attempt: 2, status: 'queued' }, false],
    [{ run_attempt: 2, status: 'completed' }, false],
    [{ run_attempt: 1, status: 'in_progress' }, false],
    [null, false],
  ]) assert.equal(mainCiRerunPressable(run), expected, `pressable ${JSON.stringify(run)}`)
  // ② 已被重跑、還沒跑完 → 等(誰按的都算)
  assert.equal(mainCiRerunInFlight([{ id: 1, run_attempt: 1, status: 'completed' }]), null)
  assert.equal(mainCiRerunInFlight([{ id: 1, run_attempt: 2, status: 'in_progress' }])?.id, 1)
  assert.equal(mainCiRerunInFlight([{ id: 1, run_attempt: 2, status: 'completed' }]), null, '第 2 次跑完了 = 有結果,不再等')

  // ③ instrumentRerunPending 判定表(時間從那一輪完成起算;nowMs 注入)
  const doneAt = Date.parse('2026-12-15T04:10:00Z')
  const ciRun = (over = {}) => ({ id: 77, run_attempt: 1, status: 'completed', conclusion: 'failure', updated_at: '2026-12-15T04:10:00Z', ...over })
  const inst = (createdOffsetMs, status) => ({ id: 500 + createdOffsetMs, status, created_at: new Date(doneAt + createdOffsetMs).toISOString() })
  for (const [label, input, expected] of [
    ['它還在判', { ciRun: ciRun(), instrumentRuns: [inst(5_000, 'in_progress')], nowMs: doneAt + 30_000 }, { wait: true, reason: 'deciding' }],
    ['它還在排隊', { ciRun: ciRun(), instrumentRuns: [inst(5_000, 'queued')], nowMs: doneAt + 30_000 }, { wait: true, reason: 'deciding' }],
    ['它還沒開始(寬限內)', { ciRun: ciRun(), instrumentRuns: [], nowMs: doneAt + INSTRUMENT_RERUN_GRACE_MS - 1 }, { wait: true, reason: 'not-started' }],
    ['它還沒開始(過了寬限)', { ciRun: ciRun(), instrumentRuns: [], nowMs: doneAt + INSTRUMENT_RERUN_GRACE_MS }, { wait: false, reason: 'decided' }],
    ['它判完了', { ciRun: ciRun(), instrumentRuns: [inst(5_000, 'completed')], nowMs: doneAt + 60_000 }, { wait: false, reason: 'decided' }],
    ['完成之前的舊執行不算', { ciRun: ciRun(), instrumentRuns: [inst(-INSTRUMENT_RERUN_SKEW_MS - 1, 'in_progress')], nowMs: doneAt + INSTRUMENT_RERUN_GRACE_MS }, { wait: false, reason: 'decided' }],
    ['時鐘差內的算', { ciRun: ciRun(), instrumentRuns: [inst(-INSTRUMENT_RERUN_SKEW_MS + 1, 'in_progress')], nowMs: doneAt + 30_000 }, { wait: true, reason: 'deciding' }],
    ['卡住超過上限', { ciRun: ciRun(), instrumentRuns: [inst(5_000, 'queued')], nowMs: doneAt + INSTRUMENT_RERUN_MAX_WAIT_MS }, { wait: false, reason: 'timed-out' }],
    ['讀不到它的執行紀錄', { ciRun: ciRun(), instrumentRuns: null, nowMs: doneAt + 30_000 }, { wait: false, reason: 'unreadable' }],
    ['第 2 次嘗試(它不收)', { ciRun: ciRun({ run_attempt: 2 }), instrumentRuns: [inst(5_000, 'in_progress')], nowMs: doneAt + 30_000 }, { wait: false, reason: 'not-applicable' }],
    ['被取消(它不收)', { ciRun: ciRun({ conclusion: 'cancelled' }), instrumentRuns: [inst(5_000, 'in_progress')], nowMs: doneAt + 30_000 }, { wait: false, reason: 'not-applicable' }],
  ]) assert.deepEqual(instrumentRerunPending(input), expected, label)

  // ④ 規劃端整條(假 GitHub,照真實 API 形狀):每一種「另一邊按了 / 還在判」都 wait、0 次 POST;判完沒按 → 照紅停
  const workflow = { automation: { ciWorkflow: { file: 'ci.yml' } } }
  const step = (name, conclusion = 'success') => ({ name, conclusion })
  const setup = [step('Set up job'), step('Run actions/checkout@v4'), step('Run actions/setup-node@v4')]
  const instrumentRed = { name: 'Verify registry install(http-closed, fresh)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Shared install verification (http-closed, fresh)', 'failure')] }
  const installDied = { name: 'Verify browser (agent) (a)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP, 'failure')] }
  const fanIn = { name: 'Verify(tsc + tests + compile + build)', conclusion: 'failure', steps: [step('Set up job'), step(MAIN_CI_FAN_IN_STEP, 'failure')] }
  const github = ({ listed = ciRun(), jobs = [instrumentRed, fanIn], instrumentRuns = [inst(5_000, 'completed')], latest = ciRun() } = {}) => {
    const calls = []
    const curl = (method, path, options = {}) => {
      calls.push({ method, path })
      if (method === 'POST') return { ok: true, code: 201, text: '' }
      if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ jobs }) }
      if (path.includes(`/workflows/${CI_INSTRUMENT_RERUN_WORKFLOW_FILE}/runs`)) return instrumentRuns === null ? { ok: false, code: 502, text: '' } : { ok: true, code: 200, text: JSON.stringify({ workflow_runs: instrumentRuns }) }
      if (/\/actions\/runs\/77$/.test(path)) return latest ? { ok: true, code: 200, text: JSON.stringify(latest) } : { ok: false, code: 502, text: '' }
      return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [{ ...listed, path: '.github/workflows/ci.yml' }] }) }
    }
    return { curl, calls }
  }
  const plan = (g, { token = 'github_pat_abc', nowMs = doneAt + 60_000 } = {}) => planProtectedMainCiRerun(workflow, 'o/r', 'a'.repeat(40), { curl: g.curl, readToken: () => token, requested: new Set(), now: () => nowMs })
  const posts = (g) => g.calls.filter(call => call.method === 'POST').length
  for (const [label, g, opts, expectWait] of [
    ['workflow 先按了(列表上已是第 2 次、還在跑)', github({ listed: ciRun({ run_attempt: 2, status: 'in_progress', conclusion: null }) }), {}, true],
    ['有裁決的紅、ci-instrument-rerun 還在判', github({ instrumentRuns: [inst(5_000, 'in_progress')] }), {}, true],
    ['有裁決的紅、ci-instrument-rerun 還沒開始', github({ instrumentRuns: [] }), { nowMs: doneAt + 30_000 }, true],
    ['有裁決的紅、它判完而且按了(再讀一次已是第 2 次)', github({ latest: ciRun({ run_attempt: 2, status: 'queued', conclusion: null }) }), {}, true],
    ['沒有裁決、按之前另一邊剛按了', github({ jobs: [installDied, fanIn], latest: ciRun({ run_attempt: 2, status: 'queued', conclusion: null }) }), {}, true],
    ['有裁決的紅、它判完沒按 → 照紅停', github(), {}, false],
    ['有裁決的紅、它卡住超過上限 → 照紅停', github({ instrumentRuns: [inst(5_000, 'queued')] }), { nowMs: doneAt + INSTRUMENT_RERUN_MAX_WAIT_MS }, false],
  ]) {
    const result = plan(g, opts)
    assert.equal(Boolean(result.wait), expectWait, `${label}:wait 應為 ${expectWait}(${result.note})`)
    assert.equal(result.rerun, false, `${label}:這裡不按`)
    assert.equal(posts(g), 0, `${label}:不送 rerun-failed-jobs`)
  }
  // 讀不到那支 workflow 的紀錄 → 照紅停,note 講讀不到;按之前再讀一次讀不到 → 不按
  const unreadable = plan(github({ instrumentRuns: null }))
  assert.equal(Boolean(unreadable.wait), false)
  assert.match(unreadable.note, /讀不到 ci-instrument-rerun\.yml 的執行紀錄/)
  const noReread = github({ jobs: [installDied, fanIn], latest: null })
  const noRereadPlan = plan(noReread)
  assert.equal(noRereadPlan.rerun, false)
  assert.match(noRereadPlan.note, /再讀一次 CI 執行 77 讀不到/)
  assert.equal(posts(noReread), 0, '按之前讀不到現況 = 不按(與 workflow 的 set -e 同一條)')
  // 沒有裁決、沒人按過 → 這裡按一次(行為不變)
  const pressHere = github({ jobs: [installDied, fanIn] })
  assert.equal(plan(pressHere).rerun, true)
  assert.equal(posts(pressHere), 1)

  // ⑤ runner 消費 wait:讀到 wait 就等一下回頭重讀,不往下走到「CI 是紅的」那道 invariant
  const source = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const at = source.indexOf('const rerunPlan = planProtectedMainCiRerun(workflow, observation.repository, observation.protectedMainSha)')
  assert.ok(at > 0, '找不到 runner 呼叫 planProtectedMainCiRerun 的那一行')
  const after = source.slice(at, at + 600)
  assert.match(after, /if \(rerunPlan\.rerun \|\| rerunPlan\.wait\) \{\s*\n\s*if \(noWait\) return report\s*\n\s*sleep\(15_000\)\s*\n\s*continue/, 'runner 讀到 wait 要等一下、回頭重讀')
})

test('BL-585:PR 階段 exact head 的 CI 紅 —— 沒有裁決、第 1 次就用重跑憑證重跑並等;有裁決的紅照停;只看這個 head 的最新一輪', () => {
  const workflow = { automation: { ciWorkflow: { file: 'ci.yml' } } }
  const head = 'b'.repeat(40)
  const step = (name, conclusion = 'success') => ({ name, conclusion })
  const setup = [step('Set up job'), step('Run actions/checkout@v4'), step('Run actions/setup-node@v4')]
  const installDied = { name: 'Verify static (b)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP, 'failure')] }
  const timedOut = { name: 'Verify static (b)', conclusion: 'timed_out', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Static gates (b)', 'cancelled')] }
  const gateRed = { name: 'Verify static', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('TypeScript project check', 'failure')] }
  const fanIn = { name: 'Verify(tsc + tests + compile + build)', conclusion: 'failure', steps: [step('Set up job'), step(MAIN_CI_FAN_IN_STEP, 'failure')] }
  const doneAt = '2026-12-16T03:20:00Z'
  const prRun = (over = {}) => ({ id: 90, path: '.github/workflows/ci.yml', event: 'pull_request', head_sha: head, status: 'completed', conclusion: 'failure', run_attempt: 1, created_at: '2026-12-16T03:00:00Z', updated_at: doneAt, ...over })
  // 照真實 API 的形狀;ci-instrument-rerun 的執行紀錄預設「完成後它已判完、沒按」
  const github = ({ listed = [prRun()], jobs = [installDied, fanIn], latest = prRun(), instrumentRuns = [{ id: 600, status: 'completed', conclusion: 'success', created_at: '2026-12-16T03:20:05Z' }] } = {}) => {
    const calls = []
    const curl = (method, path, options = {}) => {
      calls.push({ method, path, token: options.token ?? null })
      if (method === 'POST') return { ok: true, code: 201, text: '' }
      if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ total_count: jobs.length, jobs }) }
      if (path.includes(`/workflows/${CI_INSTRUMENT_RERUN_WORKFLOW_FILE}/runs`)) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: instrumentRuns }) }
      if (/\/actions\/runs\/\d+$/.test(path)) return { ok: true, code: 200, text: JSON.stringify(latest) }
      return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: listed }) }
    }
    return { curl, calls }
  }
  const plan = (g, { token = 'github_pat_rerun' } = {}) => planPullRequestCiRerun(workflow, 'o/r', head, { curl: g.curl, readToken: () => token, requested: new Set(), now: () => Date.parse(doneAt) + 5 * 60_000 })
  const posts = (g) => g.calls.filter(call => call.method === 'POST')

  // ① 沒有裁決(安裝失敗 / 逾時)、第 1 次 → 用重跑憑證送一次 rerun-failed-jobs、等;查詢只要這個 head 的 pull_request 那幾輪
  for (const [label, jobs] of [['安裝失敗', [installDied, fanIn]], ['逾時(PR #199 run 49703544070 那一型)', [timedOut, fanIn]]]) {
    const g = github({ jobs })
    const result = plan(g)
    assert.equal(result.rerun, true, `${label}:${result.note}`)
    assert.deepEqual(posts(g), [{ method: 'POST', path: 'repos/o/r/actions/runs/90/rerun-failed-jobs', token: 'github_pat_rerun' }], `${label}:只送一次、帶的是重跑憑證`)
    assert.ok(g.calls[0].path.includes(`head_sha=${head}&event=pull_request`), '只讀這個 PR head 的 pull_request 那幾輪')
    assert.match(result.note, /PR head/)
  }
  // ② 有裁決的紅(閘真的紅了)、ci-instrument-rerun 判完沒按 → 照停,0 次 POST
  const verdict = github({ jobs: [gateRed, fanIn] })
  assert.deepEqual(plan(verdict), { rerun: false, note: null })
  assert.equal(posts(verdict).length, 0)
  // 有裁決的紅、ci-instrument-rerun 還在判(它也收 pull_request 那一輪)→ 等,不按
  const deciding = github({ jobs: [gateRed, fanIn], instrumentRuns: [{ id: 601, status: 'in_progress', created_at: '2026-12-16T03:20:05Z' }] })
  assert.equal(plan(deciding).wait, true)
  assert.equal(posts(deciding).length, 0)
  // ③ 沒有重跑憑證 → 不送,note 指名那個檔(不提它 = 協調者拿錯 token 的根因)
  const noToken = github()
  const stop = planPullRequestCiRerun(workflow, 'o/r', head, { curl: noToken.curl, readToken: () => null, requested: new Set() })
  assert.equal(stop.rerun, false)
  assert.match(stop.note, /github-actions-rerun-token/)
  assert.equal(posts(noToken).length, 0)
  // ④ 已重跑過(第 2 次)仍沒有裁決 → 不再按
  const again = github({ listed: [prRun({ run_attempt: 2 })], latest: prRun({ run_attempt: 2 }) })
  assert.equal(plan(again).rerun, false)
  assert.match(plan(again).note, /已經重跑過/)
  assert.equal(posts(again).length, 0)
  // ⑤ 同一個 head 好幾輪:只看最新一輪 —— 最新一輪還在跑 → 等;最新一輪綠(紅的必過項來自被取消的舊一輪)→ 不重跑;別的 head / push 事件的不算
  const olderCancelled = prRun({ id: 80, conclusion: 'cancelled', created_at: '2026-12-16T02:00:00Z' })
  const running = github({ listed: [olderCancelled, prRun({ id: 91, status: 'in_progress', conclusion: null, created_at: '2026-12-16T03:30:00Z' })] })
  const runningPlan = plan(running)
  assert.equal(runningPlan.wait, true, runningPlan.note)
  assert.equal(posts(running).length, 0)
  const greenLatest = github({ listed: [olderCancelled, prRun({ id: 92, conclusion: 'success', created_at: '2026-12-16T03:30:00Z' })] })
  const greenPlan = plan(greenLatest)
  assert.equal(greenPlan.rerun, false)
  assert.match(greenPlan.note, /不是紅的/)
  assert.equal(posts(greenLatest).length, 0)
  const foreign = github({ listed: [prRun({ id: 93, head_sha: 'c'.repeat(40), created_at: '2026-12-16T04:00:00Z' }), prRun({ id: 94, event: 'push', created_at: '2026-12-16T04:00:00Z' })] })
  const foreignPlan = plan(foreign)
  assert.equal(foreignPlan.rerun, false)
  assert.match(foreignPlan.note, /讀不到任何一輪/)
  assert.equal(posts(foreign).length, 0)

  // ⑥ runner 真的消費它:pr-checks 紅時先問重跑(rerun / wait → 等一下回頭重讀),之後才停在「has failed checks」;不是平行實作
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const at = src.indexOf('const rerunPlan = planPullRequestCiRerun(workflow, observation.repository, observation.headSha)')
  const stopAt = src.indexOf('has failed checks${rerunPlan.note')
  assert.ok(at > 0 && stopAt > at, 'pr-checks 紅時要先呼叫 planPullRequestCiRerun,再停')
  assert.match(src.slice(at, at + 500), /if \(rerunPlan\.rerun \|\| rerunPlan\.wait\) \{\s*\n\s*if \(noWait\) return report\s*\n\s*sleep\(15_000\)\s*\n\s*continue/, 'runner 讀到 rerun / wait 要等一下、回頭重讀')
  assert.doesNotMatch(src, /invariant\(incomplete\.status !== 'failed', `PR #/, '對照:舊寫法(紅就直接停、不問重跑)不得回流')
})

test('混合紅(0.1.0-beta.168):一格儀器失效 + 一格逾時 —— 儀器失效那一格的日誌照 ci-instrument-rerun 同一段 awk 判,全是儀器失效才用重跑憑證重跑一次', () => {
  // ① 判定用的 awk 就是 workflow「判」那一步 bash 寫出的 failing-steps.awk(YAML 解析出 run 字串、取 heredoc),不是另寫一份
  const wfText = readFileSync(resolve(ROOT, '.github/workflows', CI_INSTRUMENT_RERUN_WORKFLOW_FILE), 'utf8')
  const judge = yaml.parse(wfText).jobs.decide.steps.find(step => step.id === 'judge').run
  const heredoc = judge.slice(judge.indexOf(`<<'AWK'\n`) + `<<'AWK'\n`.length, judge.indexOf('\nAWK\n') + 1)
  const program = instrumentFailAwkProgram()
  assert.ok(heredoc.includes('INSTRUMENT-FAIL') && heredoc.includes('SELFTEST-STALE'), '對照組前提:YAML 那一段真的取到判定')
  assert.equal(program, heredoc, '取出的 awk 與 bash 寫出的 failing-steps.awk 逐字相同')
  assert.equal(instrumentFailAwkProgram({ text: wfText.replace("<<'AWK'", "<<'EOF'") }), null, '標記改了 → 取不到(呼叫端當有裁決),不猜')

  // ② 日誌判定兩面(GitHub Actions 日誌的形狀:時間戳 + ##[group] 回顯 + ##[error] 結束碼)
  const ts = '2026-12-16T03:10:00.0000000Z'
  const failingStep = (body) => [`${ts} ##[group]Run node scripts/lib/registry-install-runner.mjs --isolation-self-check --mode=http-closed`, `${ts} echo "✗ INSTRUMENT-FAIL 只是回顯"`, `${ts} ##[endgroup]`, ...body.map(line => `${ts} ${line}`), `${ts} ##[error]Process completed with exit code 2.`].join('\n') + '\n'
  const instrumentLog = failingStep(['✗ INSTRUMENT-FAIL 隔離自檢量不到:容器裡的 DNS 沒回應'])
  assert.equal(logShowsOnlyInstrumentFail(instrumentLog), true, '失敗步驟自己的輸出印了 INSTRUMENT-FAIL → 儀器失效')
  assert.equal(logShowsOnlyInstrumentFail(failingStep(['✗ 安裝後 vite build 失敗'])), false, '失敗步驟沒印(回顯裡的字不算)→ 有裁決')
  assert.equal(logShowsOnlyInstrumentFail(failingStep(['✓ 對照組:拿掉 registry → INSTRUMENT-FAIL exit 2', '✗ 隔離自檢紅'])), false, '只在通過行提到 → 有裁決')
  assert.equal(logShowsOnlyInstrumentFail(failingStep(['✗ INSTRUMENT-FAIL SELFTEST-STALE 突變錨點對不上'])), false, 'SELFTEST-STALE → 每次都紅,不重跑')
  assert.equal(logShowsOnlyInstrumentFail(''), false, '0 位元組 → 判不了')

  // ③ 判定表:混合紅只在「儀器失效那幾格也標了、而且至少一格步驟就看得出沒裁決」時重跑
  const step = (name, conclusion = 'success') => ({ name, conclusion })
  const setup = [step('Set up job'), step('Run actions/checkout@v4'), step('Run actions/setup-node@v4')]
  const instrumentJob = { id: 501, name: 'Verify fresh consumer (http-closed)', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Isolation self-check', 'failure')] }
  const timedOut = { id: 502, name: 'Verify static (b)', conclusion: 'timed_out', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('Static gates (b)', 'cancelled')] }
  const gateRed = { id: 503, name: 'Verify static', conclusion: 'failure', steps: [...setup, step(MAIN_CI_INSTALL_STEP), step('TypeScript project check', 'failure')] }
  const fanIn = { id: 504, name: 'Verify(tsc + tests + compile + build)', conclusion: 'failure', steps: [step('Set up job'), step(MAIN_CI_FAN_IN_STEP, 'failure')] }
  const decide = (jobs, marked) => decideMainCiRerun({ runAttempt: 1, jobs, tokenAvailable: true, instrumentOnlyJobIds: marked ? new Set(marked) : null }).reason
  for (const [label, jobs, marked, want] of [
    ['PR #199 那一型(儀器失效 + 逾時),儀器失效那一格標了', [instrumentJob, timedOut, fanIn], [501], 'rerun'],
    ['同一型但沒有日誌判定(舊行為)', [instrumentJob, timedOut, fanIn], null, 'has-verdict'],
    ['儀器失效 + 真的紅 + 逾時,只有儀器失效那一格標了', [instrumentJob, gateRed, timedOut, fanIn], [501], 'has-verdict'],
    ['全是儀器失效、沒有逾時 → 交給 ci-instrument-rerun', [instrumentJob, fanIn], [501], 'has-verdict'],
    ['標的是別格的 id → 儀器失效那一格仍算有裁決', [instrumentJob, timedOut, fanIn], [999], 'has-verdict']
  ]) assert.equal(decide(jobs, marked), want, label)
  assert.deepEqual(mixedRedLogCandidates([instrumentJob, timedOut, fanIn]).map(job => job.id), [501], '只讀照步驟有裁決的 failure 那幾格')
  assert.deepEqual(mixedRedLogCandidates([instrumentJob, fanIn]), [], '沒有任何一格步驟看得出沒裁決 → 不讀(那是 ci-instrument-rerun 的事)')

  // ④ 接線(PR 階段,同一支 planCiRerun、同一把重跑憑證):只送一次 rerun-failed-jobs;日誌沒印 / 讀不到 / 另有真的紅 → 0 次
  const workflow = { automation: { ciWorkflow: { file: 'ci.yml' } } }
  const head = 'd'.repeat(40)
  const doneAt = '2026-12-16T03:20:00Z'
  const prRun = { id: 95, path: '.github/workflows/ci.yml', event: 'pull_request', head_sha: head, status: 'completed', conclusion: 'failure', run_attempt: 1, created_at: '2026-12-16T03:00:00Z', updated_at: doneAt }
  const github = ({ jobs, logs }) => {
    const calls = []
    const curl = (method, path, options = {}) => {
      calls.push({ method, path, token: options.token ?? null, follow: options.follow ?? false })
      if (method === 'POST') return { ok: true, code: 201, text: '' }
      const log = /\/actions\/jobs\/(\d+)\/logs$/.exec(path)
      if (log) return logs[log[1]] === undefined ? { ok: false, code: 404, text: '' } : { ok: true, code: 200, text: logs[log[1]] }
      if (path.includes('/jobs')) return { ok: true, code: 200, text: JSON.stringify({ total_count: jobs.length, jobs }) }
      if (path.includes(`/workflows/${CI_INSTRUMENT_RERUN_WORKFLOW_FILE}/runs`)) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [{ id: 700, status: 'completed', conclusion: 'success', created_at: '2026-12-16T03:20:05Z' }] }) }
      if (/\/actions\/runs\/\d+$/.test(path)) return { ok: true, code: 200, text: JSON.stringify(prRun) }
      return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [prRun] }) }
    }
    return { curl, calls }
  }
  const plan = (g) => planPullRequestCiRerun(workflow, 'o/r', head, { curl: g.curl, readToken: () => 'github_pat_rerun', requested: new Set(), now: () => Date.parse(doneAt) + 5 * 60_000 })
  const posts = (g) => g.calls.filter(call => call.method === 'POST')
  const mixed = github({ jobs: [instrumentJob, timedOut, fanIn], logs: { 501: instrumentLog } })
  const mixedPlan = plan(mixed)
  assert.equal(mixedPlan.rerun, true, mixedPlan.note)
  assert.deepEqual(posts(mixed), [{ method: 'POST', path: 'repos/o/r/actions/runs/95/rerun-failed-jobs', token: 'github_pat_rerun', follow: false }], '只送一次、帶的是重跑憑證(BL-585 同一把)')
  assert.deepEqual(mixed.calls.filter(call => call.path.endsWith('/logs')).map(call => [call.path, call.follow, call.token]), [['repos/o/r/actions/jobs/501/logs', true, null]], '只讀儀器失效那一格的日誌、跟著 302 走、用讀的 token(不是重跑憑證)')
  assert.match(mixedPlan.note, /INSTRUMENT-FAIL/)
  for (const [label, g] of [
    ['日誌沒印 INSTRUMENT-FAIL', github({ jobs: [instrumentJob, timedOut, fanIn], logs: { 501: failingStep(['✗ 安裝後 vite build 失敗']) } })],
    ['日誌讀不到(404)', github({ jobs: [instrumentJob, timedOut, fanIn], logs: {} })],
    ['另有一格真的紅', github({ jobs: [instrumentJob, gateRed, timedOut, fanIn], logs: { 501: instrumentLog, 503: failingStep(['✗ TS2322']) } })],
    ['job id 不是數字', github({ jobs: [{ ...instrumentJob, id: 'x' }, timedOut, fanIn], logs: {} })]
  ]) {
    const result = plan(g)
    assert.equal(result.rerun, false, `${label}:${result.note}`)
    assert.equal(posts(g).length, 0, `${label}:0 次 POST`)
  }
})

test('BL-542 第 1 點:發布之後把 session 專案資料夾同步到發布的 commit(兩樹更新);沒同步 = readback 沒完成,同步不了 = 紅', () => {
  // ③ 的「平台鎖」靠權限位元造;root 會略過權限位元 → 整則改在拿掉那項能力的子行程裡跑(判定同一份,不略過)
  if (ranWherePermissionBitsBind(import.meta.url, '^BL-542 第 1 點')) return
  // ① 判定表(純函式)
  const S = { publishedSha: 'p'.repeat(40), head: 'h'.repeat(40), headContainsPublished: false, dirtyLines: 0, publishedPresent: true, localMain: 'm'.repeat(40), localMainIsAncestor: true, changes: [] }
  for (const [label, over, action, reason] of [
    ['已同步(HEAD 含發布的 commit、乾淨)', { headContainsPublished: true }, 'none', 'synced'],
    ['落後、乾淨', {}, 'sync', 'behind'],
    ['有沒提交的改動', { dirtyLines: 2 }, 'blocked', 'dirty'],
    ['已同步但有改動', { headContainsPublished: true, dirtyLines: 1 }, 'blocked', 'dirty'],
    ['發布的 commit 不在主資料夾', { publishedPresent: false }, 'fetch', 'missing-object'],
    ['本機 main 有發布的 commit 沒有的 commit', { localMainIsAncestor: false }, 'blocked', 'main-diverged'],
    ['沒有本機 main(照建)', { localMain: null, localMainIsAncestor: null }, 'sync', 'behind'],
    ['被鎖的路徑在新版被刪', { changes: [{ path: '.claude/skills/x/SKILL.md', kind: 'delete', writable: false }] }, 'blocked', 'locked-delete'],
    ['讀不到 HEAD', { head: null }, 'unreadable', 'unreadable'],
    ['讀不到改動', { dirtyLines: null }, 'unreadable', 'unreadable'],
  ]) {
    const plan = sessionFolderSyncPlan({ ...S, ...over })
    assert.deepEqual([plan.action, plan.reason], [action, reason], label)
  }
  // 被鎖 = 量到寫不進(writable false);新檔量不了(null)→ 落在平台保護路徑底下才算鎖;.claude/rules、.claude/references 照寫
  const lockedOf = (changes) => sessionFolderSyncPlan({ ...S, changes }).locked
  assert.deepEqual(lockedOf([
    { path: '.claude/skills/a/SKILL.md', kind: 'modify', writable: false },
    { path: '.claude/skills/b/SKILL.md', kind: 'add', writable: null },
    { path: '.claude/settings.json', kind: 'add', writable: null },
    { path: '.claude/rules/r.md', kind: 'add', writable: null },
    { path: '.claude/references/x.json', kind: 'modify', writable: true },
    { path: 'src/x.ts', kind: 'modify', writable: true },
  ]), ['.claude/skills/a/SKILL.md', '.claude/skills/b/SKILL.md', '.claude/settings.json'])
  assert.ok(!SESSION_FOLDER_PLATFORM_LOCKED.some(prefix => prefix.startsWith('.claude/rules') || prefix.startsWith('.claude/references')), '.claude/rules、.claude/references 不在平台保護清單')
  assert.deepEqual(['none', 'sync', 'fetch', 'blocked', 'unreadable'].map(action => sessionFolderSyncVerdict({ action })), ['synced', 'behind', 'behind', 'blocked', 'unreadable'])

  // ② readback 那一格:同步 → complete;落後 → session-folder-behind;同步不了 → session-folder-blocked;沒讀到 → 不算完成(workflow = 檔頭讀的正本)
  const published = {
    branch: 'main', headSha: 'a'.repeat(40), version: '1.2.3', tag: 'v1.2.3', pullRequest: null, onProtectedMain: true,
    releaseCommitSha: 'a'.repeat(40), tagCommitSha: 'a'.repeat(40), protectedMainSha: 'a'.repeat(40),
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' }, publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    publishedConsumer: { databaseId: 7, status: 'completed', conclusion: 'success' }, publishedConsumerReadState: 'read',
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: true, checkReadback: { trusted: true } })),
  }
  const readbackOf = (sessionFolder) => buildFiveStepStatus(workflow, { ...published, sessionFolder }).map(step => step.status).slice(3)
  assert.deepEqual(readbackOf({ plan: { action: 'none' } }), ['complete', 'complete'])
  assert.deepEqual(readbackOf({ plan: { action: 'sync' } }), ['session-folder-behind', 'blocked'])
  assert.deepEqual(readbackOf({ plan: { action: 'blocked', reason: 'dirty' } }), ['session-folder-blocked', 'blocked'])
  assert.deepEqual(readbackOf(undefined), ['session-folder-unreadable', 'blocked'], '沒量到 ≠ 已同步')
  // 設定層:readback 的完成條件含 session-project-folder-synced(拿掉 → validateReleaseWorkflow 擋)
  assert.ok(workflow.steps.find(step => step.id === 'readback').completion.includes('session-project-folder-synced'))
  const withoutSync = structuredClone(workflow)
  withoutSync.steps.find(step => step.id === 'readback').completion = withoutSync.steps.find(step => step.id === 'readback').completion.filter(item => item !== 'session-project-folder-synced')
  assert.throws(() => validateReleaseWorkflow(withoutSync), /session-project-folder-synced/)

  // ③ 兩面實跑(暫存 git repo,不碰真的主資料夾):主資料夾停在舊版 → 同步;同步後 → 不點名。
  //   「平台鎖」用 chmod 造:.claude/skills 目錄 0555、檔 0444(刪、改、新增都寫不進 —— 跟 Claude Code 沙箱擋下的效果一樣)
  const base = mkdtempSync(join(tmpdir(), 'bl542-'))
  const env = { ...process.env, GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' }
  const g = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
  const write = (root, path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text) }
  const unlock = (root) => { for (const path of ['.claude/skills/a/SKILL.md', '.claude/skills/a', '.claude/skills']) { try { chmodSync(join(root, path), path.endsWith('.md') ? 0o644 : 0o755) } catch {} } }
  const lock = (root) => { chmodSync(join(root, '.claude/skills/a/SKILL.md'), 0o444); chmodSync(join(root, '.claude/skills/a'), 0o555); chmodSync(join(root, '.claude/skills'), 0o555) }
  const sessions = []
  try {
    const src = join(base, 'src')
    mkdirSync(src)
    g(src, 'init', '-q', '-b', 'main')
    for (const [path, text] of Object.entries({ 'src/x.txt': 'v1\n', '.claude/rules/r.md': 'rule v1\n', '.claude/skills/a/SKILL.md': 'skill v1\n', '.claude/references/old.json': '{}\n', 'docs/gone.md': 'gone\n', 'docs/keep.md': 'keep\n' })) write(src, path, text)
    g(src, 'add', '-A'); g(src, 'commit', '-q', '-m', 'c1')
    const c1 = g(src, 'rev-parse', 'HEAD')
    const newSession = (name) => {
      const folder = join(base, name)
      g(base, 'clone', '-q', src, folder)
      g(folder, 'switch', '-q', '-c', 'pkg/b1')  // session 停在工作分支(與 c1 同一個 commit)
      sessions.push(folder)
      return folder
    }
    const session = newSession('session')
    const control = newSession('control')
    const dirty = newSession('dirty')
    // 發布的那一版 c2:改三個檔(含被鎖的 skill)、被鎖的目錄多一個新檔、刪兩個沒被鎖的檔
    write(src, 'src/x.txt', 'v2\n'); write(src, '.claude/rules/r.md', 'rule v2\n'); write(src, '.claude/skills/a/SKILL.md', 'skill v2\n'); write(src, '.claude/skills/b/SKILL.md', 'new skill\n')
    g(src, 'rm', '-q', 'docs/gone.md', '.claude/references/old.json')
    g(src, 'add', '-A'); g(src, 'commit', '-q', '-m', 'c2')
    const c2 = g(src, 'rev-parse', 'HEAD')
    for (const folder of [session, control, dirty]) lock(folder)

    // release:status 那一份(只讀,不取物件):發布的 commit 不在主資料夾 → behind,readback 點名
    const statusRead = readSessionFolderState({ folder: session, publishedSha: c2 })
    assert.equal(statusRead.plan.action, 'fetch')
    assert.equal(sessionFolderSyncVerdict(statusRead.plan), 'behind')
    assert.deepEqual(readbackOf(statusRead), ['session-folder-behind', 'blocked'], '主資料夾停在舊版 → readback 點名')
    assert.throws(() => g(session, 'cat-file', '-e', `${c2}^{commit}`), undefined, 'release:status 只讀:沒有取物件')

    // 同步(release:auto)
    const { before, after, readTreeError } = syncSessionFolder({ folder: session, publishedSha: c2, fetchFrom: src })
    assert.equal(before.plan.action, 'sync')
    assert.deepEqual(before.plan.locked.sort(), ['.claude/skills/a/SKILL.md', '.claude/skills/b/SKILL.md'], '被鎖的 = 量到寫不進的 + 平台保護路徑下的新檔')
    assert.equal(readTreeError, null)
    assert.equal(after.plan.action, 'none', `同步後讀回:${JSON.stringify(after.plan)}`)
    assert.equal(g(session, 'rev-parse', 'HEAD'), c2, 'HEAD = 發布的 commit')
    assert.equal(g(session, 'symbolic-ref', 'HEAD'), 'refs/heads/main', '回到 main')
    assert.equal(g(session, 'status', '--porcelain=v1', '--untracked-files=no'), '', 'git status 0 行')
    assert.equal(g(session, 'rev-parse', 'pkg/b1'), c1, '工作分支的 ref 不動')
    assert.equal(readFileSync(join(session, 'src/x.txt'), 'utf8'), 'v2\n')
    assert.equal(readFileSync(join(session, '.claude/rules/r.md'), 'utf8'), 'rule v2\n', '.claude/rules 照寫')
    assert.equal(existsSync(join(session, 'docs/gone.md')), false, '新樹沒有的檔由 git 刪')
    assert.equal(existsSync(join(session, '.claude/references/old.json')), false, '.claude/references 照寫(含刪)')
    assert.equal(readFileSync(join(session, '.claude/skills/a/SKILL.md'), 'utf8'), 'skill v1\n', '被鎖的檔不寫(工作樹仍是舊內容)')
    assert.match(g(session, 'ls-files', '-v', '.claude/skills'), /^S \.claude\/skills\/a\/SKILL\.md$/m, '被鎖的檔標 skip-worktree')
    assert.equal(g(session, 'rev-parse', ':.claude/skills/b/SKILL.md'), g(session, 'rev-parse', `${c2}:.claude/skills/b/SKILL.md`), '被鎖目錄的新檔:index = 目標')
    // 同步後 → 不點名(再讀一次是 none,readback complete)
    const again = readSessionFolderState({ folder: session, publishedSha: c2 })
    assert.equal(again.plan.action, 'none')
    assert.deepEqual(readbackOf(again), ['complete', 'complete'], '同步後 readback 不點名')
    assert.equal(syncSessionFolder({ folder: session, publishedSha: c2 }).before.plan.action, 'none', '已同步 → 不動')

    // 對照組:不把被鎖的檔當鎖(量到可寫)→ 兩樹更新寫不進被鎖的目錄,失敗、讀回不是 none(證明是「先改 index + skip-worktree」那一步在起作用)
    const controlRun = syncSessionFolder({ folder: control, publishedSha: c2, fetchFrom: src, probe: () => true })
    assert.notEqual(controlRun.after.plan.action, 'none', '對照組:不處理鎖 → 同步不了')
    assert.ok(controlRun.readTreeError, '對照組:read-tree 失敗')
    assert.equal(g(control, 'symbolic-ref', 'HEAD'), 'refs/heads/pkg/b1', '對照組:read-tree 失敗就不切 HEAD')

    // 主資料夾有沒提交的改動 → 不蓋掉,blocked(release:status 紅)
    unlock(dirty); writeFileSync(join(dirty, 'docs/keep.md'), 'local edit\n'); lock(dirty)
    const dirtyRun = syncSessionFolder({ folder: dirty, publishedSha: c2, fetchFrom: src })
    assert.equal(dirtyRun.after.plan.action, 'blocked')
    assert.equal(dirtyRun.after.plan.reason, 'dirty')
    assert.equal(readFileSync(join(dirty, 'docs/keep.md'), 'utf8'), 'local edit\n', '沒提交的改動沒被蓋掉')
    assert.deepEqual(readbackOf(dirtyRun.after), ['session-folder-blocked', 'blocked'])
  } finally {
    for (const folder of sessions) unlock(folder)
    rmSync(base, { recursive: true, force: true })
  }

  // ④ runner 消費:readback 剩 session-folder-* → behind 才同步、同步後讀回不是 none 就 fail closed;其餘 fail closed
  const source = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const at = source.indexOf("if (incomplete.id === 'readback' && incomplete.status.startsWith('session-folder-'))")
  assert.ok(at > 0, '找不到 runner 處理 session-folder-* 的那一段')
  const runnerBlock = source.slice(at, source.indexOf('continue', at))
  assert.match(runnerBlock, /invariant\(incomplete\.status === 'session-folder-behind'/)
  assert.match(runnerBlock, /syncSessionFolder\(\{ \.\.\.location, publishedSha: observation\.tagCommitSha/)
  assert.match(runnerBlock, /invariant\(after\.plan\.action === 'none'/)
  assert.ok(at < source.indexOf("if (incomplete.id === 'readback') {"), '在一般 readback 處理之前')
  assert.match(source, /sessionFolder: release && tagCommitSha \? readSessionFolderState\(\{ \.\.\.sessionFolderLocation\(\), publishedSha: tagCommitSha \}\) : null/, 'collectLiveObservation 讀主資料夾(只讀)')
})

test('BL-281 (b) gh-shim 契約:原始碼裡每個 --json 呼叫點要的每一欄,shim 都回得出來(缺一欄就紅)', () => {
  // 呼叫點從原始碼機械列出,不手寫清單 —— 新增呼叫點自動進來;認不出形狀或欄位就紅(不靜默跳過)
  assert.ok(GH_JSON_SITES.length >= 7, `--json 呼叫點至少 7 個(PR view / list、consumer PR list、PR checks、release view、兩個 run list),實際 ${GH_JSON_SITES.length}`)
  for (const site of GH_JSON_SITES) {
    assert.ok(site.shape && site.fields, `第 ${site.at} 行的 --json 呼叫點認不出形狀或欄位 —— 改成字面值,或讓本測試認得它`)
    assert.ok(Object.hasOwn(GH_SHIM_JSON_FIELDS, site.shape), `第 ${site.at} 行是 ${site.shape},gh-shim 沒有這種形狀`)
  }
  assert.deepEqual([...new Set(GH_JSON_SITES.map(site => site.shape))].sort(), ['pr checks', 'pr list', 'pr view', 'release view', 'run list'],
    '同族一併查:shim 會回 JSON 的五種形狀都有呼叫點走過契約')
  assert.deepEqual(shimContractGaps(), [], '每個呼叫點要的每一欄都在、都有值')

  // 對照組 1:拿掉一欄(= 160 的 shim 少 displayTitle)→ shim 丟錯且指名那一欄;契約測試指名那個呼叫點
  const { displayTitle: _dropped, ...runListWithout } = GH_SHIM_JSON_FIELDS['run list']
  const without = { ...GH_SHIM_JSON_FIELDS, 'run list': runListWithout }
  const gapsWithout = shimContractGaps(without)
  assert.equal(gapsWithout.length, 1, `拿掉 displayTitle 只該紅一個呼叫點(發布後檢查那個),實際 ${JSON.stringify(gapsWithout)}`)
  assert.match(gapsWithout[0].error, /displayTitle[\s\S]*run list/)
  // 對照組 2:欄位在、但取錯 REST 欄位名 → 值是 null → 契約紅(不只看鍵在不在)
  const wrongKey = { ...GH_SHIM_JSON_FIELDS, 'run list': { ...GH_SHIM_JSON_FIELDS['run list'], headBranch: run => run.head_ref } }
  assert.deepEqual(shimContractGaps(wrongKey).map(gap => gap.field), ['headBranch'])
  // 對照組 3:只回要的欄位(與真 gh 同形)—— 多回的欄位不得混進來讓呼叫端讀到沒要的東西
  const narrow = JSON.parse(ghShim(['run', 'list', '--repo', BL281_REPO, '--workflow', 'x.yml', '--json', 'databaseId'], { transport: contractGitHub().transport }).stdout)
  assert.deepEqual(narrow, [{ databaseId: 47616202208 }])
  // 要了表上沒有的欄位 → 丟錯(不被 allowFailure 吞成「讀不到」)
  assert.throws(() => ghShim(['run', 'list', '--repo', BL281_REPO, '--workflow', 'x.yml', '--json', 'databaseId,noSuchField'], { allowFailure: true, transport: contractGitHub().transport }), /noSuchField/)
})

test('BL-281 (b) 160 錨例:發布後檢查的 run 經 shim 讀得到 —— 修前那組欄位讀不到(readback 空等 45 分)', () => {
  const site = GH_JSON_SITES.find(item => item.shape === 'run list' && item.fields.includes('displayTitle'))
  assert.ok(site, '發布後檢查那個 run list 呼叫點要 displayTitle')
  const github = fakeGitHubRest([[/\/actions\/workflows\/verify-published-consumer\.yml\/runs/, { workflow_runs: [restRun({ id: 47616202001, display_title: 'Verify published consumer 0.1.0-beta.159' }), restRun()] }]])
  const rows = JSON.parse(ghShim(['run', 'list', '--repo', BL281_REPO, '--workflow', 'verify-published-consumer.yml', '--limit', '30', '--json', site.fields], { transport: github.transport }).stdout)
  const pick = list => selectPublishedConsumerRun(list, { version: '0.1.0-beta.160', runNamePrefix: workflow.automation.publishedConsumerWorkflow.runNamePrefix, defaultBranch: 'main' })
  assert.equal(pick(rows)?.databaseId, 47616202208, '修後:shim 的列帶 displayTitle / headBranch,選得到那一次 run')
  // 修前的 shim 只對應這 7 欄(release-orchestrator.mjs 0.1.0-beta.160 :878-888)—— 同一份回應,選不到 → missing → readback 永遠 pending
  const preFix = rows.map(({ databaseId, status, conclusion, headSha, event, createdAt, url }) => ({ databaseId, status, conclusion, headSha, event, createdAt, url }))
  assert.equal(pick(preFix), null, '對照組:修前那組欄位,同一份 run 清單選不到(重現 160)')
})

test('BL-281 (a) PR 讀回三態:只有兩個查詢都明確說沒有才是「沒有」;讀不到有限次重試後回 unreadable', () => {
  const pr = { number: 187, state: 'OPEN', headRefOid: 'a'.repeat(40) }
  const ok = value => ({ ok: true, stdout: JSON.stringify(value), stderr: '' })
  const fail = stderr => ({ ok: false, stdout: '', stderr })
  const realGhNone = fail('no pull requests found for branch "pkg/b160"') // 真 gh 的原句
  assert.equal(classifyPullRequestLookup({ view: ok(pr) }).state, 'found')
  assert.equal(classifyPullRequestLookup({ view: realGhNone, list: ok([]) }).state, 'none')
  assert.equal(classifyPullRequestLookup({ view: realGhNone, list: ok([{ ...pr, state: 'MERGED' }]) }).pullRequest.state, 'MERGED')
  // 讀不到的各種樣子 —— 修前這幾格全部回 null = 「沒有 PR」→ 推分支、開 PR
  for (const [label, input] of [
    ['兩個都 HTTP 502', { view: fail('HTTP 502'), list: fail('HTTP 502') }],
    ['view 說沒有、list 讀不到', { view: realGhNone, list: fail('HTTP 0') }],
    ['view 讀不到、list 空(只有一邊說沒有)', { view: fail('HTTP 500'), list: ok([]) }],
    ['view 回的不是 JSON', { view: { ok: true, stdout: '<html>', stderr: '' } }],
    ['list 回的不是陣列', { view: realGhNone, list: ok({ message: 'rate limited' }) }],
    ['view 說沒有、但沒查 list', { view: realGhNone }],
  ]) {
    const result = classifyPullRequestLookup(input)
    assert.equal(result.state, 'unreadable', label)
    assert.ok(result.detail, `${label}:要說明讀不到的是哪一個查詢`)
  }

  // 經 shim 本身(與真 gh 是兩份平行實作,這裡驗的是 shim 的字句與分類器對得上)
  const shimLookup = (routes, retry = {}) => {
    const github = fakeGitHubRest(routes)
    const waits = []
    return { result: lookupBranchPullRequest(BL281_REPO, 'pkg/b160', { read: github.read, wait: ms => waits.push(ms), ...retry }), waits, calls: github.calls }
  }
  const none = shimLookup([[/\/pulls\?state=open/, []], [/\/pulls\?state=all/, []]])
  assert.deepEqual([none.result.state, none.result.attempts, none.waits.length], ['none', 1, 0], 'shim 的「沒有」句子被認成確定沒有,不重試')
  const merged = shimLookup([[/\/pulls\?state=open/, []], [/\/pulls\?state=all/, [restPull()]]])
  assert.deepEqual([merged.result.state, merged.result.pullRequest.state, merged.result.pullRequest.number], ['found', 'MERGED', 187])
  const down = shimLookup([[/\/pulls/, 502]])
  assert.equal(down.result.state, 'unreadable', '160 那一圈:兩個查詢都失敗')
  assert.equal(down.result.attempts, GH_READ_ATTEMPTS, '有限次重試')
  assert.deepEqual(down.waits, Array(GH_READ_ATTEMPTS - 1).fill(GH_READ_WAIT_MS))
  assert.match(down.result.detail, /HTTP 502/)
  assert.ok(down.calls.every(call => call.startsWith('GET ')), '讀 PR 的過程只有 GET,沒有任何寫入')
  const detailDown = shimLookup([[/\/pulls\?state=open/, [openPull()]], [/\/pulls\/187$/, 503]])
  assert.equal(detailDown.result.state, 'unreadable', '同族:PR 詳情讀不到不得當成 mergeable UNKNOWN')
  const flaky = shimLookup([[/\/pulls\?state=open/, count => (count < 3 ? 502 : [openPull()])], [/\/pulls\/187$/, { ...openPull(), mergeable: true, mergeable_state: 'clean' }], [/\/pulls\?state=all/, 502]])
  assert.deepEqual([flaky.result.state, flaky.result.attempts], ['found', 3], '暫時讀不到:重試後讀到就照常')
  assert.equal(retryUnreadable(() => ({ state: 'unreadable' }), { attempts: 1, wait: () => assert.fail('attempts 1 不等') }).attempts, 1)
})

test('BL-281 (a) 五步狀態與 runner:讀不到 PR → fail closed(不推、不開);內容已在 main 上 → 以 main 讀回判完成', () => {
  const head = 'a'.repeat(40)
  const base = {
    onProtectedMain: false,
    branch: 'pkg/b160',
    headSha: head,
    versionBump: classifyVersionBump({ version: '1.2.4', publishedState: false }),
    releaseConsent: null,
    release: null,
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  }
  const statuses = over => buildFiveStepStatus(workflow, { ...base, ...over }).map(step => step.status)
  // 160 那一圈(#187 已合併、遠端分支已刪、讀 PR 失敗):修前 = blocked → runner 推分支 + pr create --fill → #188
  const unreadable = { pullRequest: null, pullRequestLookup: 'unreadable', pullRequestLookupAttempts: 3, pullRequestLookupDetail: 'pr view:HTTP 502' }
  assert.equal(statuses(unreadable)[0], 'pr-unreadable', '讀不到 ≠ 沒有')
  assert.equal(releasePullRequestAction({ ...base, ...unreadable }), 'fail-closed')
  assert.equal(statuses({ ...unreadable, versionBump: classifyVersionBump({ version: '1.2.4', publishedState: true, tagCommitSha: 'f'.repeat(40), headDigest: 'x', tagDigest: 'x' }) })[0], 'pr-unreadable',
    '讀不到 PR 時不得改報「版號沒升」(沒有 PR 就不知道是不是已合併)')
  assert.equal(statuses({ pullRequest: null })[0], 'pr-unreadable', '觀察裡沒有 PR 讀回 = 讀不到,不是沒有')
  assert.equal(releasePullRequestAction({ pullRequest: null }), 'fail-closed')
  // 另一面:確定沒有(兩個查詢都說沒有)→ blocked → 推分支、開 PR(新分支第一次跑的正常路徑)
  assert.equal(statuses({ pullRequest: null, pullRequestLookup: 'none' })[0], 'blocked')
  assert.equal(releasePullRequestAction({ pullRequest: null, pullRequestLookup: 'none' }), 'open')
  assert.equal(releasePullRequestAction({ pullRequest: { number: 1 }, pullRequestLookup: 'unreadable' }), 'existing')
  // 內容已在 main 上(head 的 tree = main 的 tree):pr-checks / merge 以 main 讀回判完成,讀不讀得到 PR 都一樣
  assert.deepEqual(statuses({ ...unreadable, headContentOnMain: true }).slice(0, 3), ['complete', 'complete', 'ready'])
  // 160 實況的另一個樣子:list --state all 先回的是後來被關掉的 #188(同一個 head、沒合併)—— 內容在 main 上就不看它
  const closedDuplicate = { pullRequest: { number: 188, state: 'CLOSED', headRefOid: head, requiredChecks: [{ bucket: 'fail', state: 'FAILURE' }] }, pullRequestLookup: 'found' }
  assert.equal(statuses(closedDuplicate)[0], 'failed', '對照:內容不在 main 上時,照舊讀那個 PR 的檢查')
  assert.deepEqual(statuses({ ...closedDuplicate, headContentOnMain: true }).slice(0, 2), ['complete', 'complete'])
  // 合併後又疊 commit(既有 M37 第十種錨):內容不在 main 上 → 不得報完成;BL-530 起是 merged-new-commits(不推、不開新 PR)
  const mergedOther = { pullRequest: { number: 144, state: 'MERGED', headRefOid: 'd'.repeat(40), requiredChecks: [] }, pullRequestLookup: 'found' }
  assert.equal(statuses(mergedOther)[0], 'merged-new-commits')
  assert.equal(statuses({ ...mergedOther, headContentOnMain: false })[1], 'awaiting-consent')
  assert.match(pullRequestUnreadableMessage({ ...base, ...unreadable }), /讀不到 pkg\/b160 的 PR[\s\S]*3 次[\s\S]*HTTP 502[\s\S]*不推分支、不開 PR/)

  // runner 真的消費判定:pr-checks 那一段先問 releasePullRequestAction、讀不到就丟錯,才可能推分支 / 開 PR;舊的 `if (!observation.pullRequest)` 不得回來
  const prBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'pr-checks')"), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'merge')"))
  const guardAt = prBlock.indexOf('pullRequestUnreadableMessage(observation)')
  const firstPush = prBlock.indexOf('buildBranchPushArgs(')
  assert.ok(prBlock.includes('releasePullRequestAction(observation)') && guardAt > 0 && guardAt < firstPush, '讀不到 PR 的那一道在任何推分支之前')
  assert.ok(!prBlock.includes('if (!observation.pullRequest)'), '修前那一行(沒有 PR 物件就推、開)不得回來')
  const collect = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf('export function collectLiveObservation('), ORCHESTRATOR_SOURCE.indexOf('export function productChangeSinceBaseline('))
  assert.match(collect, /lookupBranchPullRequest\(repository, branch\)/, '讀回用三態的那一支')
  assert.match(collect, /pullRequestLookup: pullRequestLookup\.state/)
  assert.match(collect, /headTree === mainTree/, '以 main 讀回判完成:直接量 tree')
  assert.ok(!/ghJson\(lookup\.(view|allStates)/.test(ORCHESTRATOR_SOURCE), '修前的 ghJson(allowFailure) 讀 PR 不得回來')
})

test('BL-530:PR 已合併的分支又多了 commit → 不推、不開新 PR、停下並指名;已合併而內容就是 main 的那一份 → 照舊判完成', () => {
  const merged = 'd'.repeat(40)
  const extra = 'e'.repeat(40)
  const pr = { number: 197, state: 'MERGED', headRefOid: merged, requiredChecks: [] }
  // 判定表(三格 + 邊):已合併 + 有新 commit / 已合併 + 沒新 commit(PR head = HEAD、tree = main、在 main 上)/ 沒合併
  const table = [
    [{ pullRequest: pr, headSha: extra }, 'merged-new-commits', '164 的 #198:已合併、HEAD 多了沒推的 commit'],
    [{ pullRequest: pr, headSha: merged }, 'merged-at-head', 'PR 帶的正是這個 HEAD'],
    [{ pullRequest: pr, headSha: extra, headContentOnMain: true }, 'merged-at-head', 'HEAD 的 tree = main 的 tree(squash 之後本機留在分支上)'],
    [{ pullRequest: pr, headSha: extra, onProtectedMain: true }, 'merged-at-head', '已經 git switch main'],
    [{ pullRequest: { ...pr, state: 'OPEN' }, headSha: extra }, 'not-merged', '開著的 PR:推分支更新 head'],
    [{ pullRequest: { ...pr, state: 'CLOSED' }, headSha: extra }, 'not-merged', '沒合併就關掉:內容沒進 main'],
    [{ pullRequest: null, headSha: extra }, 'not-merged', '沒有 PR'],
    [{}, 'not-merged', '空觀察'],
  ]
  for (const [input, expected, why] of table) assert.equal(mergedBranchHeadVerdict(input), expected, why)

  // 五步狀態:merged-new-commits 是 pr-checks 自己的狀態,壓過版號判讀(那幾個 commit 屬於下一版);merge 不得報 complete
  const base = {
    onProtectedMain: false, branch: 'pkg/hotfix-164', headSha: extra, pullRequestLookup: 'found',
    versionBump: classifyVersionBump({ version: '1.2.4', publishedState: false }),
    releaseConsent: null, release: null, publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
  }
  const statuses = over => buildFiveStepStatus(workflow, { ...base, ...over }).map(step => step.status)
  assert.deepEqual(statuses({ pullRequest: pr }).slice(0, 2), ['merged-new-commits', 'awaiting-consent'])
  assert.equal(statuses({ pullRequest: pr, versionBump: classifyVersionBump({ version: '1.2.4', publishedState: true, tagCommitSha: 'f'.repeat(40), headDigest: 'x', tagDigest: 'x' }) })[0],
    'merged-new-commits', '版號沒升也先講「這條分支已經合併了」')
  assert.deepEqual(statuses({ pullRequest: { ...pr, requiredChecks: [{ bucket: 'pass', state: 'SUCCESS' }] }, headSha: merged }).slice(0, 2), ['complete', 'complete'], '已合併 + 沒新 commit → 照舊判完成')
  assert.deepEqual(statuses({ pullRequest: pr, headContentOnMain: true }).slice(0, 2), ['complete', 'complete'], '內容就是 main 的那一份 → 照舊判完成')
  assert.equal(statuses({ pullRequest: { ...pr, state: 'OPEN' } })[0], 'stale-head', '對照:開著的 PR 照舊推分支更新 head')
  assert.equal(statuses({ pullRequest: { ...pr, state: 'CLOSED' } })[0], 'stale-head', '對照:沒合併就關掉的照舊另開 PR')

  // 停下的訊息:指名 PR、分支、多出來的 commit,與兩種處理
  const message = mergedBranchNewCommitsMessage({ ...base, pullRequest: pr, commitsAfterMergedHead: ['d02a4894 BL-511 修', '94e5eb09 假鏡像紀錄改在回應送出前寫'] })
  assert.match(message, /pkg\/hotfix-164 的 PR #197 已經合併/)
  assert.match(message, /d02a4894[\s\S]*94e5eb09/)
  assert.match(message, /不推、不開新 PR[\s\S]*同 chat 多 branch 或多 PR/)
  assert.match(message, /git switch -c <下一版分支> origin\/main[\s\S]*git switch main && git pull --ff-only/)
  assert.match(mergedBranchNewCommitsMessage({ ...base, pullRequest: pr }), /列不出 commit 清單[\s\S]*git log --oneline dddddddddddd\.\.HEAD/)

  // runner 只消費判定:pr-checks 那一段在任何推分支 / 開 PR 之前先問 mergedBranchHeadVerdict,是 merged-new-commits 就丟錯(exit 1)
  const prBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'pr-checks')"), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'merge')"))
  const guardAt = prBlock.indexOf("invariant(mergedBranchHeadVerdict(observation) !== 'merged-new-commits', mergedBranchNewCommitsMessage(observation))")
  assert.ok(guardAt > 0, 'pr-checks 那一段要有 BL-530 那一道')
  for (const mutation of ['buildBranchPushArgs(', 'buildPullRequestCreateArgs(']) {
    assert.ok(guardAt < prBlock.indexOf(mutation), `BL-530 那一道要在第一個 ${mutation} 之前`)
  }
  const collect = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf('export function collectLiveObservation('), ORCHESTRATOR_SOURCE.indexOf('export function productChangeSinceBaseline('))
  assert.match(collect, /mergedBranchHeadVerdict\(\{ pullRequest, headSha, onProtectedMain, headContentOnMain \}\)/, '讀回用同一支判定列出多出來的 commit')
  assert.match(collect, /commitsAfterMergedHead,/)
})

test('BL-281 同族:發布(release / tag / 發布 run)與發布後檢查的 run 清單讀不到 → unreadable,runner 不建 tag、不派工', () => {
  const ok = value => ({ ok: true, stdout: JSON.stringify(value), stderr: '' })
  const fail = stderr => ({ ok: false, stdout: '', stderr })
  assert.deepEqual(classifyRunListRead(ok([])), { state: 'read', rows: [] }, '空陣列 = 讀到了、確定沒有 run')
  for (const input of [fail('HTTP 502'), { ok: true, stdout: '', stderr: '' }, ok({})]) assert.equal(classifyRunListRead(input).state, 'unreadable')
  assert.equal(classifyReleaseViewRead(ok({ tagName: 'v1.2.3' })).state, 'found')
  assert.equal(classifyReleaseViewRead(fail('HTTP 404')).state, 'none', 'shim 的 404')
  assert.equal(classifyReleaseViewRead(fail('release not found')).state, 'none', '真 gh 的 404')
  for (const input of [fail('HTTP 502'), fail(''), ok([])]) assert.equal(classifyReleaseViewRead(input).state, 'unreadable')
  assert.equal(classifyTagRefRead(ok({ object: { sha: 'a'.repeat(40) } })).sha, 'a'.repeat(40))
  assert.equal(classifyTagRefRead(fail('HTTP 404')).state, 'none')
  assert.equal(classifyTagRefRead(fail('gh: Not Found (HTTP 404)')).state, 'none')
  for (const input of [fail('HTTP 500'), ok({ object: {} })]) assert.equal(classifyTagRefRead(input).state, 'unreadable')
  // 經 shim:release view 的 404 / 502 各自分得開
  const releaseArgs = ['release', 'view', 'v1.2.3', '--repo', BL281_REPO, '--json', 'tagName,isDraft,isImmutable,isPrerelease,publishedAt,url']
  assert.equal(classifyReleaseViewRead(fakeGitHubRest([]).read(releaseArgs, { allowFailure: true })).state, 'none')
  assert.equal(classifyReleaseViewRead(fakeGitHubRest([[/\/releases\//, 502]]).read(releaseArgs, { allowFailure: true })).state, 'unreadable')
  assert.equal(classifyTagRefRead(fakeGitHubRest([]).read(['api', `repos/${BL281_REPO}/git/ref/tags/v1.2.3`], { allowFailure: true })).state, 'none')

  const main = 'a'.repeat(40)
  const published = {
    onProtectedMain: true, pullRequest: null, version: '1.2.3', tag: 'v1.2.3', repository: BL281_REPO,
    releaseCommitSha: main, tagCommitSha: main, protectedMainSha: main,
    release: { tagName: 'v1.2.3', isDraft: false, isImmutable: true, publishedAt: '2026-08-01T00:00:00Z' },
    releaseReadState: 'found', tagReadState: 'found', publishRun: null, publishRunReadState: 'read',
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })),
    sessionFolder: SYNCED_SESSION_FOLDER,
    publishedConsumer: null, publishedConsumerReadState: 'read',
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: true, checkReadback: { trusted: true } })),
  }
  const step = (over, index) => buildFiveStepStatus(workflow, { ...published, ...over })[index].status
  const notYet = { release: null, releaseReadState: 'none', tagCommitSha: null, tagReadState: 'none' }
  assert.equal(step(notYet, 2), 'ready', '確定沒發、讀得到 → ready(runner 去發)')
  // 修前:release view 讀不到 = null = 「還沒發」→ ready → 對已發布的版號再派一次發布
  assert.equal(step({ ...notYet, releaseReadState: 'unreadable' }, 2), 'unreadable')
  // 修前:tag 讀不到 = null → 已發布的 release 被判成 stale-version(錯誤訊息叫人去 bump 版號)
  assert.equal(step({ tagCommitSha: null, tagReadState: 'unreadable' }, 2), 'unreadable')
  assert.equal(step({ tagCommitSha: null, tagReadState: 'none' }, 2), 'stale-version', '對照:tag 確定沒有時才輪得到 stale-version 的判斷')
  // 修前:發布 run 讀不到 = null → 分不出「在跑」→ ready → 再派一次
  assert.equal(step({ ...notYet, publishRunReadState: 'unreadable' }, 2), 'unreadable')
  assert.equal(step({ publishRunReadState: 'unreadable' }, 2), 'complete', '已發布(release + tag 都讀到且是 main 的)時,發布 run 讀不讀得到不影響')
  // 發布後檢查的 run 清單:讀不到 → unreadable(修前 = missing → 重派);讀到、確定沒有 → pending(runner 派工)
  assert.equal(step({ publishedConsumerReadState: 'unreadable' }, 3), 'unreadable')
  assert.equal(step({ publishedConsumerReadState: 'read' }, 3), 'pending')
  assert.equal(step({ publishedConsumerReadState: 'read', publishedConsumer: { databaseId: 9, status: 'completed', conclusion: 'success' } }, 3), 'complete')
  assert.match(publishInputsUnreadableMessage({ ...published, releaseReadState: 'unreadable', publishReadDetail: 'release view:HTTP 502' }), /讀不到 GitHub Release v1\.2\.3[\s\S]*HTTP 502[\s\S]*不建 tag、不派發布/)

  // runner 真的消費:publish 那一段在建 tag / 派發布之前先擋 unreadable;readback 那一段在派工之前先擋,派工只在讀到了才做
  const publishBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'publish')"), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'readback')"))
  assert.ok(publishBlock.indexOf("incomplete.status !== 'unreadable'") > 0
    && publishBlock.indexOf("incomplete.status !== 'unreadable'") < publishBlock.indexOf('buildPublishMutationPlan('), 'publish:讀不到的那一道在建 tag / 派發布之前')
  const readbackBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'readback')"), ORCHESTRATOR_SOURCE.indexOf('const desired = readJson(GITHUB_DESIRED_PATH)', ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'readback')")))
  assert.ok(readbackBlock.indexOf("incomplete.status !== 'unreadable'") > 0
    && readbackBlock.indexOf("incomplete.status !== 'unreadable'") < readbackBlock.indexOf('buildPublishedConsumerDispatch('), 'readback:讀不到的那一道在派工之前')
  assert.match(readbackBlock, /observation\.publishedConsumerReadState === 'read'/, '派工條件要「讀到了、確定沒有」')
  const collect = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf('export function collectLiveObservation('), ORCHESTRATOR_SOURCE.indexOf('export function productChangeSinceBaseline('))
  for (const field of ['releaseReadState', 'tagReadState', 'publishRunReadState', 'publishedConsumerReadState']) {
    assert.match(collect, new RegExp(`${field}:`), `讀回必須寫 ${field}(五步狀態對缺欄位照舊當讀到了,所以讀回不得漏寫)`)
  }
})

test('BL-281 同族:shim 的 pr checks 403 退路 —— 某一輪的 jobs 讀不到,整份就是讀不到(不得只剩讀到的那幾個綠燈)', () => {
  const routes = jobsTwo => [
    [/\/pulls\/187$/, openPull()],
    [/\/check-runs/, 403],
    [/\/actions\/runs\?head_sha=/, { workflow_runs: [{ id: 1, name: 'CI' }, { id: 2, name: 'Consumer' }] }],
    [/\/actions\/runs\/1\/jobs/, { jobs: [{ name: 'Verify static', status: 'completed', conclusion: 'success' }] }],
    [/\/actions\/runs\/2\/jobs/, jobsTwo],
  ]
  const args = ['pr', 'checks', '187', '--repo', BL281_REPO, '--json', 'bucket,name,state,workflow']
  const partial = fakeGitHubRest(routes(502)).read(args, { allowFailure: true })
  assert.equal(partial.ok, false, '修前:回 ok + 只剩 Verify static 一列綠')
  const whole = fakeGitHubRest(routes({ jobs: [{ name: 'Verify consumer', status: 'completed', conclusion: 'failure' }] })).read(args, { allowFailure: true })
  assert.deepEqual(JSON.parse(whole.stdout).map(row => `${row.name}:${row.bucket}`), ['Verify static:pass', 'Verify consumer:fail'], '對照:讀齊了,紅的那一列在')
})

test('BL-474 同族:shim 的 pr checks 跟真 gh 一樣,同名只看最新一輪(PR 194:被取代的那一輪不得把必過項讀成紅)', async () => {
  const { latestCheckRows } = await import('../../../scripts/tools/release-orchestrator.mjs')
  const head = 'd'.repeat(40)
  const verify = 'Verify(tsc + tests + compile + build)'
  const checkRun = (conclusion, suite, startedAt) => ({ name: verify, status: 'completed', conclusion, started_at: startedAt, check_suite: { id: suite }, app: { name: 'GitHub Actions', slug: 'github-actions' } })
  // 2026-12-13 PR 194 head 53d8ffdae 實況:依改動那一輪(49078004943)被 concurrency 取消 → Verify 以紅收尾;
  // 全套那一輪(49078016717)較晚開始、92 個 job 全綠。真 gh pr checks --required 讀到 1 列綠,修前 shim 讀到一綠一紅。
  const superseded = [checkRun('failure', 1, '2026-12-13T06:40:00Z'), checkRun('success', 2, '2026-12-13T06:44:00Z')]
  const runs = { total_count: 2, workflow_runs: [
    { id: 49078004943, name: 'CI', event: 'pull_request', check_suite_id: 1 },
    { id: 49078016717, name: 'CI', event: 'pull_request', check_suite_id: 2 },
  ] }
  const routes = (checkRuns, runsReply = runs) => [
    [/\/pulls\/194$/, { number: 194, head: { sha: head }, base: { ref: 'main' } }],
    [/\/rules\/branches\/main$/, [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: verify }] } }]],
    [/\/check-runs/, { total_count: checkRuns.length, check_runs: checkRuns }],
    [/\/actions\/runs\?head_sha=/, runsReply],
  ]
  const args = ['pr', 'checks', '194', '--repo', 'o/r', '--required', '--json', 'bucket,name,state,workflow']
  const read = (checkRuns, runsReply) => fakeGitHubRest(routes(checkRuns, runsReply)).read(args, { allowFailure: true })
  const buckets = out => JSON.parse(out.stdout).map(row => row.bucket).sort()
  assert.deepEqual(buckets(read(superseded)), ['pass'], '同一個 workflow / 事件的同名列只看最新那一輪')
  const watch = fakeGitHubRest(routes(superseded)).read(['pr', 'checks', '194', '--repo', 'o/r', '--required', '--watch', '--interval', '10'])
  assert.equal(watch.ok, true, '--watch 也不得因被取代的那一輪丟紅')
  // ci.yml 設了 run-name(BL-1506)→ GitHub 的 name 每一輪不同,同一支 workflow 靠 workflow_id 認;沒有 id 時靠 path
  const named = (more) => ({ total_count: 2, workflow_runs: [{ name: `PR #194 草稿 ${'a'.repeat(40)}`, event: 'pull_request', check_suite_id: 1, ...more }, { name: `PR #194 合併前 ${'b'.repeat(40)}`, event: 'pull_request', check_suite_id: 2, ...more }] })
  assert.deepEqual(buckets(read(superseded, named({ workflow_id: 5 }))), ['pass'], 'run 名稱不同、同一支 workflow:照樣只看最新那一輪')
  assert.deepEqual(buckets(read(superseded, named({ path: '.github/workflows/ci.yml' }))), ['pass'])
  assert.deepEqual(buckets(read(superseded, named({}))), ['fail', 'pass'], '對照組:只剩名字可認 → 去不掉,兩列都留')
  // 去重是「看最新」,不是「挑綠的」:新的那一輪紅 → 照樣紅
  assert.deepEqual(buckets(read([checkRun('success', 1, '2026-12-13T06:40:00Z'), checkRun('failure', 2, '2026-12-13T06:44:00Z')])), ['fail'])
  // 不同 workflow 的同名 job 不合併(真 gh 的鍵含 workflow 名):較舊的那個紅照樣看得到
  const twoWorkflows = { total_count: 2, workflow_runs: [{ name: 'Consumer', event: 'pull_request', check_suite_id: 1 }, { name: 'CI', event: 'pull_request', check_suite_id: 2 }] }
  assert.deepEqual(buckets(read(superseded, twoWorkflows)), ['fail', 'pass'])
  // workflow runs 讀不到 / 讀不齊 = 整份讀不到(不得退回只用名字去重而藏掉紅燈)
  assert.equal(read(superseded, 502).ok, false)
  assert.equal(read(superseded, { ...runs, total_count: 3 }).ok, false)
  // 沒有同名列就不多打一次 API(一般情況成本不變)
  const single = fakeGitHubRest(routes([checkRun('success', 2, '2026-12-13T06:44:00Z')]))
  assert.deepEqual(buckets(single.read(args)), ['pass'])
  assert.equal(single.calls.filter(call => /actions\/runs\?head_sha=/.test(call)).length, 0)
  // 403 退路(由 jobs 推導)同一條規則
  const viaJobs = fakeGitHubRest([
    ...routes([]).filter(([pattern]) => !/check-runs|head_sha/.test(pattern.source)),
    [/\/check-runs/, 403],
    [/\/actions\/runs\?head_sha=/, { workflow_runs: [{ id: 1, name: 'PR #194 草稿', workflow_id: 5, event: 'pull_request' }, { id: 2, name: 'PR #194 合併前', workflow_id: 5, event: 'pull_request' }] }],
    [/\/actions\/runs\/1\/jobs/, { jobs: [{ name: verify, status: 'completed', conclusion: 'failure', started_at: '2026-12-13T06:40:00Z' }] }],
    [/\/actions\/runs\/2\/jobs/, { jobs: [{ name: verify, status: 'completed', conclusion: 'success', started_at: '2026-12-13T06:44:00Z' }] }],
  ]).read(args)
  assert.deepEqual(buckets(viaJobs), ['pass'])
  // 純函式:保留原順序、每個鍵只剩最新(沒有開始時間的當最舊;同時間取先出現的)
  const pick = items => latestCheckRows(items).map(item => item.v)
  assert.deepEqual(pick([{ key: 'a', startedAt: '2026-01-01T00:00:00Z', v: 1 }, { key: 'b', v: 2 }, { key: 'a', startedAt: '2026-01-02T00:00:00Z', v: 3 }]), [2, 3])
  assert.deepEqual(pick([{ key: 'a', v: 1 }, { key: 'a', startedAt: '2026-01-01T00:00:00Z', v: 2 }]), [2])
  assert.deepEqual(pick([{ key: 'a', startedAt: '2026-01-01T00:00:00Z', v: 1 }, { key: 'a', startedAt: '2026-01-01T00:00:00Z', v: 2 }]), [1])
})

// ── BL-340(2026-12-09):合併前 exact head 一定要有一次全套 CI 綠(pr-checks 完成條件 exact-head-full-ci-green)──────────────
// PR CI 依改動選 job 之後(草稿 PR),必過的 Verify 在「依改動略過」時也是綠的 —— 「Verify 綠」≠「全套綠」。
// 判法只看 check-run / job 的 head_sha 與實際 job 集合(M37:不用名字存在、不用 MERGED、不用 rollup 代替)。
test('BL-340 合併前 exact head 全套綠:job 名展開、全套判定、五步狀態、觸發全套(草稿 → 正式)', () => {
  const ciDoc = yaml.parse(readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8'))
  // (1) 名字展開:對真的 ci.yml 展開,比對 2026-12-08 全套 run 48017343495 讀回的 87 個 job 名(GET jobs;本次新增的 ci-scope 是第 88 個;2026-12-13 Verify static 拆 a / b 兩格,多一個)
  const expected = expectedCiJobNames(ciDoc)
  assert.equal(expected.why, null)
  // 分片的 job:片數照 ci.yml 當下寫的取最後一片(寫死「(2/3)」時,2026-12-22 夜間測試拆成 5 片就紅在這裡,跟展開對不對無關)
  const lastShard = (name) => {
    const { strategy } = Object.values(ciDoc.jobs).find((job) => job.name?.startsWith(name)) ?? {}
    assert.ok(strategy?.matrix?.shard?.length > 1, `ci.yml 找不到分片的「${name}」`)
    return `(${strategy.matrix.shard.at(-1)})`
  }
  for (const name of ['Verify static(tsc + tests + build) (a)', 'Verify static(tsc + tests + build) (b)', 'Verify browser(DataTable pixel gates) (a)', `Verify browser(DataTable pixel baseline gate) ${lastShard('Verify browser(DataTable pixel baseline gate)')}`, `Hook CI replay${lastShard('Hook CI replay')}`, `Nightly harness tests touched by this change${lastShard('Nightly harness tests touched by this change')}`, 'Verify(tsc + tests + compile + build)', 'CI scope(依改動選 job)', 'Verify authority candidate without credentials']) {
    assert.ok(expected.names.includes(name), `展開的 job 名要有「${name}」`)
  }
  assert.equal(new Set(expected.names).size, expected.names.length, 'job 名不得重複')
  // 對照組:展不開的形狀一律回 null(讀不懂 ≠ 沒有要求)
  const one = (job) => expectedCiJobNames({ jobs: { a: job } })
  assert.deepEqual(one({ name: 'A', strategy: { matrix: { x: [1, 2], y: ['p'] } } }).names, ['A (1, p)', 'A (2, p)'])
  assert.deepEqual(one({ name: 'A(${{ matrix.x }})', strategy: { matrix: { x: ['0/2', '1/2'] } } }).names, ['A(0/2)', 'A(1/2)'])
  assert.equal(one({ name: 'A', strategy: { matrix: { include: [{ x: 1 }] } } }).names, null, 'include → 展不開')
  assert.equal(one({ name: 'A ${{ github.sha }}' }).names, null, '名字有 matrix 以外的運算式 → 展不開')
  assert.equal(one({ name: 'A', if: "github.ref == 'refs/heads/main'" }).names, null, '判不出會不會跑的 if → 展不開')
  // GitHub 截短超長的 job 名(0.1.0-beta.164 實測 100 bytes → 97 bytes +「...」):展開後超過上限 → 展不開並指名,不默默判成「這一輪少了 job」;
  // 剛好上限照常;以 UTF-8 bytes 算(中文一字 3 bytes)
  const fill = (bytes) => 'A'.repeat(bytes - Buffer.byteLength(' (x)'))
  assert.equal(one({ name: fill(GITHUB_JOB_NAME_MAX_BYTES + 1), strategy: { matrix: { m: ['x'] } } }).reason, 'job-name-too-long', 'matrix 展開後超過上限 → 展不開')
  assert.deepEqual(one({ name: fill(GITHUB_JOB_NAME_MAX_BYTES), strategy: { matrix: { m: ['x'] } } }).names, [`${fill(GITHUB_JOB_NAME_MAX_BYTES)} (x)`], '剛好上限 → 照常')
  assert.equal(one({ name: '驗'.repeat(33) }).names, null, '中文 33 字 = 99 bytes → 展不開')
  assert.deepEqual(one({ name: '驗'.repeat(32) }).names, ['驗'.repeat(32)], '中文 32 字 = 96 bytes → 照常')
  assert.deepEqual(expectedCiJobNames({ jobs: { 'verify-x': { name: 'X', needs: 'ci-scope', if: ciScopeCondition('verify-x') } } }).names, ['X'], '依改動選的 if 算會跑(全套時)')
  assert.equal(expectedCiJobNames({ jobs: { 'verify-x': { name: 'X', if: ciScopeCondition('verify-y') } } }).names, null, 'if 點名的是別的 job → 展不開')

  // (2) 全套判定(純函式)
  const head = 'c'.repeat(40)
  const names = ['S', 'B (a)', 'V']
  const job = (name, over = {}) => ({ name, head_sha: head, status: 'completed', conclusion: 'success', ...over })
  const ciRun = (id, over = {}) => ({ id, path: '.github/workflows/ci.yml', event: 'pull_request', head_sha: head, status: 'completed', conclusion: 'success', created_at: `2026-12-09T0${id}:00:00Z`, ...over })
  const judge = (runs, jobsByRun) => classifyFullSuite({ headSha: head, runs, jobsByRun, expectedNames: names, ciWorkflowFile: 'ci.yml' })
  const full = names.map((n) => job(n))
  assert.equal(judge([ciRun(1)], { 1: full }).status, 'green')
  const selective = [job('S'), job('B (a)', { conclusion: 'skipped' }), job('V')]
  assert.equal(judge([ciRun(1)], { 1: selective }).status, 'missing', '依改動略過的綠(有 skipped)不是全套 —— Verify 綠也一樣')
  assert.match(judge([ciRun(1)], { 1: selective }).detail, /依改動略過 = 不是全套/)
  assert.equal(judge([ciRun(1)], { 1: [job('S'), job('V')] }).status, 'missing', '少了 ci.yml 展開的 job(名字對不上)= 不是全套')
  assert.equal(judge([ciRun(1)], { 1: [...full.slice(0, 2), job('V', { head_sha: 'd'.repeat(40) })] }).status, 'missing', 'job 的 head_sha 不是這個 head = 不算')
  assert.equal(judge([ciRun(1, { head_sha: 'd'.repeat(40) })], { 1: full }).status, 'missing', 'run 的 head_sha 不是這個 head = 不算(只有別的 head 的全套綠)')
  assert.equal(judge([ciRun(1, { event: 'push' })], { 1: full }).status, 'missing', '只認 pull_request 的 run')
  assert.equal(judge([ciRun(1, { path: '.github/workflows/visual.yml' })], { 1: full }).status, 'missing', '只認 ci.yml')
  assert.equal(judge([ciRun(1), ciRun(2, { status: 'in_progress', conclusion: null })], { 1: selective }).status, 'running')
  assert.equal(judge([ciRun(1), ciRun(2, { status: 'in_progress', conclusion: null })], { 1: full }).status, 'green', '已有全套綠就不等新的')
  const gatingRed = [job('S', { conclusion: 'failure' }), job('B (a)'), job('V', { conclusion: 'failure' })]
  assert.equal(judge([ciRun(1), ciRun(2, { conclusion: 'failure' })], { 1: selective, 2: gatingRed }).status, 'red', '最新完成的 run 裡放行要看的那一組有紅 = 紅')
  assert.equal(judge([ciRun(1), ciRun(2, { conclusion: 'failure' })], { 1: selective }).status, 'unreadable', '最新完成的 run 沒讀 jobs = 判不了(不猜紅、也不猜綠)')
  // B6 第 3 點:「依改動 run 較新、全套 run 較舊而且紅」→ 不得綠
  assert.equal(judge([ciRun(1, { conclusion: 'failure' }), ciRun(2)], { 1: gatingRed, 2: selective }).status, 'missing', '較舊的全套紅、較新的依改動綠 → 不是綠(要再觸發全套)')
  assert.notEqual(judge([ciRun(1, { conclusion: 'failure' }), ciRun(2)], { 1: gatingRed, 2: selective }).status, 'green')
  assert.equal(judge([ciRun(1, { conclusion: 'cancelled' })], {}).status, 'missing', '被取消 = 沒有,要觸發')
  assert.equal(judge([], {}).status, 'missing')
  assert.equal(judge([ciRun(1)], { 1: null }).status, 'unreadable', 'jobs 讀不到 ≠ 綠')
  assert.equal(classifyFullSuite({ headSha: head, runs: null, expectedNames: names, ciWorkflowFile: 'ci.yml' }).status, 'unreadable')
  assert.equal(classifyFullSuite({ headSha: head, runs: [], expectedNames: null, ciWorkflowFile: 'ci.yml' }).status, 'unreadable')
  assert.equal(runIsFullSuiteGreen({ run: ciRun(1), jobs: full, headSha: head, expectedNames: names }).full, true)

  // (2之二) R1(規格核對 2026-12-09):「全套」= 每個 job 都在、都跑了;「綠」= 放行要看的那一組(verify、full-suite 與它們 needs 的閉包)全 success。
  // 提示性的 verify-authority-candidate 刻意不進 fan-in(ci.yml 該 job 檔頭),它紅不擋。真實形狀 = 0.1.0-beta.161 實際合併的 head c7c5bf05
  //(run 47834495417:Verify 與上游全 success、只有 authority candidate failure、run 結論 failure)。
  const r1Doc = { jobs: {
    'ci-scope': { name: 'S' },
    b: { name: 'B', needs: 'ci-scope', strategy: { matrix: { x: ['a'] } } },
    verify: { name: 'V', needs: ['ci-scope', 'b'], if: 'always()' },
    'full-suite': { name: fullSuiteNameExpression(), needs: ['verify', 'ci-scope', 'b'], if: 'always()' },
    'verify-authority-candidate': { name: 'A' },
  } }
  const r1 = expectedCiJobNames(r1Doc)
  assert.deepEqual(r1.names, ['S', 'B (a)', 'V', FULL_SUITE_CHECK_NAME, 'A'], '名字運算式逐字等於 fullSuiteNameExpression() → 展開成全套那個名字')
  assert.deepEqual([...r1.gating].sort(), ['B (a)', FULL_SUITE_CHECK_NAME, 'S', 'V'].sort(), '放行要看的那一組 = verify / full-suite 與 needs 的閉包;A 不在裡面')
  const r1Judge = (runs, jobsByRun, gatingNames = r1.gating) => classifyFullSuite({ headSha: head, runs, jobsByRun, expectedNames: r1.names, gatingNames, ciWorkflowFile: 'ci.yml' })
  const r1Real = [job('S'), job('B (a)'), job('V'), job(FULL_SUITE_CHECK_NAME), job('A', { conclusion: 'failure' })]
  const r1Green = r1Judge([ciRun(1, { conclusion: 'failure' })], { 1: r1Real })
  assert.equal(r1Green.status, 'green', `R1 真實形狀(只有提示性 job 紅、run 結論 failure)→ 綠:${r1Green.detail}`)
  assert.match(r1Green.detail, /放行要看的那一組以外的 1 個 job 跑了沒綠\(A=failure\),不擋/)
  assert.equal(r1Judge([ciRun(1)], { 1: [job('S'), job('B (a)'), job('V'), job(FULL_SUITE_CHECK_NAME), job('A', { conclusion: 'skipped' })] }).status, 'missing', 'R1:authority candidate skipped = 沒跑 = 不是全套')
  assert.equal(r1Judge([ciRun(1)], { 1: [job('S'), job('B (a)'), job('V'), job(FULL_SUITE_CHECK_NAME), job('A', { conclusion: 'cancelled' })] }).status, 'missing', '提示性 job 被取消 = 沒跑完 = 不是全套')
  assert.equal(r1Judge([ciRun(1)], { 1: [job('S'), job('B (a)'), job('V'), job(FULL_SUITE_CHECK_NAME)] }).status, 'missing', '提示性 job 缺席 = 少了 = 不是全套')
  assert.equal(r1Judge([ciRun(1, { conclusion: 'failure' })], { 1: [job('S'), job('B (a)', { conclusion: 'failure' }), job('V', { conclusion: 'failure' }), job(FULL_SUITE_CHECK_NAME, { conclusion: 'failure' }), job('A')] }).status, 'red', '放行要看的那一組紅 = 紅')
  // 對照組(弄壞一次):把 authority candidate 放回必綠那一組 → 同一份真實形狀判不綠,而且指名它
  const r1Broken = r1Judge([ciRun(1, { conclusion: 'failure' })], { 1: r1Real }, [...r1.gating, 'A'])
  assert.equal(r1Broken.status, 'red', '對照組:A 進必綠那一組 → 判紅(= 規格核對 R1 指的 c7c5bf05 自鎖)')
  assert.match(r1Broken.detail, /例「A」=failure/, '對照組:判定指名紅的是 A')

  // (2之三) 選項 B 的讀回核對:全套那個名字的 Full suite 綠了,那一輪就必須是全套 —— 依改動那一輪(有 skipped)出現全套那個名字的綠 = 名字分流壞了 → red
  const splitBroken = r1Judge([ciRun(1)], { 1: [job('S'), job('B (a)', { conclusion: 'skipped' }), job('V'), job(FULL_SUITE_CHECK_NAME), job('A')] })
  assert.equal(splitBroken.status, 'red')
  assert.match(splitBroken.detail, /名字分流壞了/)
  assert.equal(r1Judge([ciRun(1)], { 1: [job('S'), job('B (a)', { conclusion: 'skipped' }), job('V'), job(FULL_SUITE_SELECTIVE_NAME), job('A')] }).status, 'missing', '依改動那一輪叫依改動那個名字 → 照常 missing(觸發全套)')

  // (3) 讀回(注入假 GitHub):翻頁讀 jobs;run 清單讀不到 = unreadable
  const pages = { 1: { total_count: 3, jobs: full.slice(0, 2) }, 2: { total_count: 3, jobs: full.slice(2) } }
  const calls = []
  const transport = (method, path) => {
    calls.push(`${method} ${path}`)
    if (path.startsWith('repos/o/r/actions/runs?')) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [ciRun(7)] }) }
    const m = /runs\/7\/jobs\?filter=latest&per_page=\d+&page=(\d)/.exec(path)
    return m ? { ok: true, code: 200, text: JSON.stringify(pages[m[1]]) } : { ok: false, code: 404, text: '' }
  }
  const smallCi = 'jobs:\n  s:\n    name: S\n  b:\n    name: B\n    strategy:\n      matrix:\n        x: [a]\n  v:\n    name: V\n'
  const read = (over = {}) => readFullSuiteState('o/r', head, 'ci.yml', { transport, readCiWorkflow: () => ({ ok: true, stdout: smallCi }), parseYaml: (t) => yaml.parse(t), ...over })
  assert.equal(read().status, 'green')
  assert.ok(calls.includes(`GET repos/o/r/actions/runs?head_sha=${head}&event=pull_request&per_page=100`), '用 head_sha 查 run')
  assert.ok(calls.some((c) => c.endsWith(`jobs?filter=latest&per_page=${JOBS_PER_PAGE}&page=2`)), 'jobs 要翻頁讀完')
  assert.equal(read({ transport: () => ({ ok: false, code: 502, text: '' }) }).status, 'unreadable')
  assert.equal(read({ readCiWorkflow: () => ({ ok: false, stdout: '' }) }).status, 'unreadable', '本機讀不到這個 head 的 ci.yml = 讀不到')
  // 預設讀法(不注入 readCiWorkflow)用 release-workflow.json 真的那個值,讀這個 repo 自己 HEAD 的 ci.yml:值只寫檔名,要接 .github/workflows/。
  // 對照:接回舊寫法 git show <sha>:ci.yml → 停在「本機讀不到」,走不到讀 run 清單那一步(2026-12-10 合回點 2,release:status pr-checks 一直 full-suite-unreadable)
  const realHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
  const viaDefault = readFullSuiteState('o/r', realHead, workflow.automation.ciWorkflow.file, { transport: () => ({ ok: false, code: 502, text: '' }) })
  assert.match(viaDefault.detail, /HTTP 502/, `預設讀法要讀得到 HEAD 的 ${workflow.automation.ciWorkflow.file}(走到讀 run 清單那一步才停):${viaDefault.detail}`)

  // (4) 五步狀態:必過項綠、但 exact head 沒有全套綠 → pr-checks 停在 full-suite-missing(runner 不會走到 merge)
  const pr = (over = {}) => ({ number: 190, state: 'OPEN', headRefOid: head, isDraft: true, requiredChecks: [{ bucket: 'pass', state: 'SUCCESS', name: 'Verify(tsc + tests + compile + build)' }], ...over })
  const obs = (over = {}) => ({
    onProtectedMain: false, branch: 'pkg/b162', headSha: head,
    versionBump: { status: 'ok' }, releaseConsent: { consentedHeadSha: head }, release: null, publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
    pullRequest: pr(), pullRequestLookup: 'found', ...over,
  })
  const first = (o) => buildFiveStepStatus(workflow, o).find((step) => step.status !== 'complete')
  assert.deepEqual(first(obs({ fullSuite: { status: 'missing' } })), { id: 'pr-checks', authority: 'AUTO', status: 'full-suite-missing' }, '有發版同意也不合併:exact head 沒有全套綠')
  assert.equal(first(obs({ fullSuite: { status: 'green' } })).id, 'merge', '全套綠 → 走到 merge')
  assert.equal(first(obs({ fullSuite: { status: 'red' } })).status, 'full-suite-red')
  assert.equal(first(obs({ fullSuite: { status: 'unreadable' } })).status, 'full-suite-unreadable')
  assert.equal(first(obs({ fullSuite: { status: 'running' } })).status, 'full-suite-missing', '草稿上在跑的是依改動選的 run → 直接轉正式')
  assert.equal(first(obs({ pullRequest: pr({ isDraft: false }), fullSuite: { status: 'running' } })).status, 'full-suite-running', '正式 PR:必過項綠(先前依改動的)也要等全套')
  assert.equal(first(obs({ pullRequest: pr({ requiredChecks: [{ bucket: 'fail', state: 'FAILURE' }] }), fullSuite: { status: 'missing' } })).status, 'failed', '必過項紅先講紅')
  assert.equal(first(obs({ fullSuite: { status: 'not-needed' } })).id, 'merge')
  assert.equal(fullSuiteStepStatus('complete', undefined), 'complete', '舊 fixture 沒有這一欄 = 不判(真的讀回一律寫這一欄)')
  assert.equal(fullSuiteStepStatus('conflicting', { status: 'missing' }), 'conflicting')
  assert.equal(fullSuiteStepStatus('pending', { status: 'running' }, { isDraft: false }), 'pending')
  // 觸發全套時同一 head 上依改動那一輪被 concurrency 取消、它的 Verify 以紅收尾 → rollup failed;正式 PR 上全套那一輪在跑 → 等,不當紅了停
  assert.equal(fullSuiteStepStatus('failed', { status: 'running' }, { isDraft: false }), 'full-suite-running')
  assert.equal(first(obs({ pullRequest: pr({ isDraft: false, requiredChecks: [{ bucket: 'fail', state: 'FAILURE', name: 'Verify(tsc + tests + compile + build)' }] }), fullSuite: { status: 'running' } })).status, 'full-suite-running')
  assert.equal(fullSuiteStepStatus('failed', { status: 'running' }, { isDraft: true }), 'failed', '草稿上紅了照停(沒有觸發全套)')
  assert.equal(fullSuiteStepStatus('failed', { status: 'missing' }, { isDraft: false }), 'failed', '沒有在跑的全套 → 紅了照停')
  // B6 第 3 點:選項 B 的 Full suite 那一格(release:auto 看它,GitHub 上不是必過)在五步狀態上的三種樣子
  const fullSuiteRow = (bucket, state) => ({ bucket, state, name: FULL_SUITE_CHECK_NAME })
  const verifyPass = { bucket: 'pass', state: 'SUCCESS', name: 'Verify(tsc + tests + compile + build)' }
  assert.equal(first(obs({ pullRequest: pr({ requiredChecks: [verifyPass, fullSuiteRow('pending', 'expected')] }), fullSuite: { status: 'missing' } })).status, 'full-suite-missing', '草稿:Full suite 那一格缺席(expected)→ 觸發全套,不是 failed')
  assert.equal(first(obs({ pullRequest: pr({ isDraft: false, requiredChecks: [verifyPass, fullSuiteRow('pending', 'pending')] }), fullSuite: { status: 'running' } })).status, 'pending', '正式 + Full suite pending → 等(pending:runner 走 gh pr checks --required --watch,有時限)')
  assert.equal(first(obs({ pullRequest: pr({ isDraft: false, requiredChecks: [verifyPass, fullSuiteRow('fail', 'FAILURE')] }), fullSuite: { status: 'red' } })).status, 'failed', 'Full suite 那一格紅 → 紅(放行要看的項紅,先講紅)')
  assert.equal(fullSuiteStepStatus('complete', { status: 'red' }), 'full-suite-red')

  // (5) runner 真的消費判定:紅 / 讀不到 → 丟錯;沒有 → 草稿 gh pr ready、正式先 --undo 再 ready(每個 head 一次)
  const prBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'pr-checks')"), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'merge')"))
  assert.match(prBlock, /invariant\(incomplete\.status !== 'full-suite-red'/)
  assert.match(prBlock, /invariant\(incomplete\.status !== 'full-suite-unreadable'/)
  assert.match(prBlock, /fullSuiteTriggered\.has\(observation\.headSha\)[\s\S]*'pr', 'ready', number, '--repo', observation\.repository, '--undo'[\s\S]*'pr', 'ready', number, '--repo', observation\.repository\]/)
  assert.match(ORCHESTRATOR_SOURCE, /const fullSuite = pullRequest && pullRequest\.state === 'OPEN' && pullRequest\.headRefOid === headSha/, 'collectLiveObservation 一律寫 fullSuite')
  assert.ok(buildPullRequestLookupArgs('o/r', 'b').view.at(-1).split(',').includes('isDraft'), 'PR 讀回要有 isDraft')

  // (6) gh-shim 的 pr ready:草稿 → markPullRequestReadyForReview;--undo → convertPullRequestToDraft;已是目標狀態不動;讀回對不上 = 失敗
  const shimFor = (draft, nowDraft = !draft) => {
    const sent = []
    const t = (method, path, opts = {}) => {
      sent.push({ method, path, body: opts.body ? JSON.parse(opts.body) : null })
      if (method === 'GET') return { ok: true, code: 200, text: JSON.stringify({ number: 5, draft, node_id: 'PR_x' }) }
      const mutation = /mutation\(\$id:ID!\)\{(\w+)/.exec(JSON.parse(opts.body).query)[1]
      return { ok: true, code: 200, text: JSON.stringify({ data: { [mutation]: { pullRequest: { isDraft: nowDraft } } } }) }
    }
    return { sent, t }
  }
  const ready = shimFor(true)
  assert.equal(ghShim(['pr', 'ready', '5', '--repo', 'o/r'], { transport: ready.t }).ok, true)
  assert.match(ready.sent[1].body.query, /markPullRequestReadyForReview/)
  const undo = shimFor(false)
  assert.equal(ghShim(['pr', 'ready', '5', '--repo', 'o/r', '--undo'], { transport: undo.t }).ok, true)
  assert.match(undo.sent[1].body.query, /convertPullRequestToDraft/)
  const noop = shimFor(false)
  assert.equal(ghShim(['pr', 'ready', '5', '--repo', 'o/r'], { transport: noop.t }).ok, true)
  assert.equal(noop.sent.length, 1, '已經是正式就不送 mutation')
  const stuck = shimFor(true, true)
  assert.throws(() => ghShim(['pr', 'ready', '5', '--repo', 'o/r'], { transport: stuck.t }), /mark draft PR ready failed/)
  // (6b) BL-471:gh-shim pr merge —— commit 數超過 GitHub squash 預設說明的上限(250)才明寫說明;串不齊就不合併(不送 PUT)
  const headSha = 'a'.repeat(40)
  const mergeFor = (commits, draft = false, setting = undefined, title = '0.1.0-beta.999') => {
    const sent = []
    const t = (method, path, opts = {}) => {
      sent.push({ method, path, body: opts.body ? JSON.parse(opts.body) : null })
      if (method === 'GET' && path === 'repos/o/r') return { ok: true, code: 200, text: JSON.stringify({ squash_merge_commit_message: setting }) }
      if (method === 'GET') return { ok: true, code: 200, text: JSON.stringify({ number: 5, title, draft, node_id: 'PR_x', commits, base: { sha: 'b'.repeat(40) }, head: { sha: headSha, ref: 'pkg/x' } }) }
      if (path === 'graphql') return { ok: true, code: 200, text: JSON.stringify({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } }) }
      return { ok: true, code: 200, text: '{}' }
    }
    return { sent, t }
  }
  const mergeArgs = ['pr', 'merge', '5', '--repo', 'o/r', '--squash', '--match-head-commit', headSha]
  for (const [why, commits, setting, read] of [
    ['沒超過上限', GITHUB_SQUASH_DEFAULT_COMMIT_CAP, undefined, { ok: true, messages: ['第 1 個'] }],
    ['本機讀不到(別的 repo 的 PR)', 2, 'COMMIT_MESSAGES', { ok: false, reason: '別的 repo' }],
    ['設定是 COMMIT_MESSAGES(BL-476)', 2, 'COMMIT_MESSAGES', { ok: true, messages: ['第 1 個', '第 2 個'] }],
  ]) {
    const small = mergeFor(commits, false, setting), printed = [], write = process.stderr.write
    process.stderr.write = (text) => { printed.push(String(text)); return true }
    try { assert.equal(ghShim(mergeArgs, { transport: small.t, readCommitMessages: () => read }).ok, true, why) } finally { process.stderr.write = write }
    // BL-1075:讀不到說明就看不出有沒有「跳過」字樣,照 GitHub 預設合併時要印出來;讀得到的不印
    assert.deepEqual(printed.filter((line) => line.startsWith('沒檢查「跳過 CI / 部署」的字樣:讀不到 commit 說明(別的 repo)')).length, read.ok ? 0 : 1, `${why}:印出來的是 ${JSON.stringify(printed)}`)
    assert.deepEqual(small.sent.at(-1).body, { merge_method: 'squash', sha: headSha }, `${why}:照 GitHub 預設,不帶說明欄位`)
  }
  // 說明裡有「跳過 CI / 部署」的字樣:GitHub 會原樣帶進主線,主線 CI 或正式站部署就整次跳過 → 沒超過上限也自己串、拿掉字樣
  const marked = mergeFor(2, false, 'COMMIT_MESSAGES')
  assert.equal(ghShim(mergeArgs, { transport: marked.t, readCommitMessages: () => ({ ok: true, messages: ['改一個字 [skip netlify]\n\n內文', '第 2 個\n\nskip-checks: true'] }) }).ok, true)
  assert.equal(marked.sent.at(-1).body.commit_message, '* 改一個字\n\n內文\n\n* 第 2 個', '其餘逐字不變')
  // BL-1075:說明都乾淨、只有 PR 標題帶字樣 → 一樣自己串;說明讀不到(別的 repo)時至少把標題清掉,說明照 GitHub 預設,仍印沒檢查
  const titled = mergeFor(2, false, 'COMMIT_MESSAGES', '改一個字 [skip netlify]')
  assert.equal(ghShim(mergeArgs, { transport: titled.t, readCommitMessages: () => ({ ok: true, messages: ['第 1 個', '第 2 個'] }) }).ok, true)
  assert.deepEqual(titled.sent.at(-1).body, { merge_method: 'squash', sha: headSha, commit_title: '改一個字 (#5)', commit_message: '* 第 1 個\n\n* 第 2 個' }, '只有標題帶字樣:標題清掉、說明逐則照列')
  const titledElsewhere = mergeFor(2, false, 'COMMIT_MESSAGES', '改一個字 [skip netlify]'), said = [], stderrWrite = process.stderr.write
  process.stderr.write = (text) => { said.push(String(text)); return true }
  try { assert.equal(ghShim(mergeArgs, { transport: titledElsewhere.t, readCommitMessages: () => ({ ok: false, reason: '別的 repo' }) }).ok, true) } finally { process.stderr.write = stderrWrite }
  assert.deepEqual(titledElsewhere.sent.at(-1).body, { merge_method: 'squash', sha: headSha, commit_title: '改一個字 (#5)' }, '說明讀不到:只清標題')
  assert.equal(said.filter((line) => line.startsWith('沒檢查「跳過 CI / 部署」的字樣')).length, 1, `說明沒檢查要印出來:${JSON.stringify(said)}`)
  for (const marker of ['skip ci', 'ci skip', 'no ci', 'skip actions', 'actions skip', 'skip netlify', 'Skip CI']) assert.equal(withoutSkipMarkers(`前 [${marker}] 後`), '前 後', marker)
  assert.equal(withoutSkipMarkers('文件寫 skip ci 與 [skip this] 不動'), '文件寫 skip ci 與 [skip this] 不動')
  // BL-476:沒超過上限但 repo 的 squash 說明設定被改掉 → 自己串(只剩標題的話 main 上的勘誤行會不見)
  const changed = mergeFor(2, false, 'BLANK')
  assert.equal(ghShim(mergeArgs, { transport: changed.t, readCommitMessages: () => ({ ok: true, messages: ['第 1 個', '第 2 個'] }) }).ok, true)
  assert.equal(changed.sent.at(-1).body.commit_message, '* 第 1 個\n\n* 第 2 個', '設定被改掉:每個 commit 的說明都明寫')
  const total = GITHUB_SQUASH_DEFAULT_COMMIT_CAP + 1
  const messages = Array.from({ length: total }, (_, index) => `第 ${index + 1} 個 commit\n\n夾具 BL-9${index}`)
  const big = mergeFor(total)
  let readWith = null
  assert.equal(ghShim(mergeArgs, { transport: big.t, readCommitMessages: (range) => { readWith = range; return { ok: true, messages } } }).ok, true)
  assert.deepEqual(readWith, { baseSha: 'b'.repeat(40), headSha, repository: 'o/r' }, '讀的是 PR base..合併的那個 head,並帶 PR 所在的 repo')
  assert.equal(big.sent[1].body.commit_title, '0.1.0-beta.999 (#5)')
  assert.equal(big.sent[1].body.commit_message, messages.map((message) => `* ${message}`).join('\n\n'), '每個 commit 都在、由舊到新、格式同 GitHub')
  assert.match(big.sent[1].body.commit_message, /^\* 第 1 個 commit\n\n夾具 BL-90\n\n\* 第 2 個/, '最舊的那個(GitHub 預設會丟掉的)在最前面')
  // 串起來超過上限:只留筆數、讀回逐則說明的指令,與主線還要讀的行(執行紀錄清單每一筆都帶整份說明);剛好等於上限仍逐則列
  const prune = `prune(knowledge-prune L1 BL-9${7}): 收乾淨 [skip netlify]\n\n內文\n\nPrune-Items: L1-A1 L1-A2\nPhase0-After: 1/2/3/4\nPrune-Scope: full\n\nCo-Authored-By: t`
  const sized = (bytes) => { const rest = [prune, ...messages.slice(2)]; const used = Buffer.byteLength(['', ...rest].map((message) => `* ${withoutSkipMarkers(message)}`).join('\n\n')); return ['x'.repeat(bytes - used), ...rest] }
  const messageOf = (list) => { const merge = mergeFor(total); assert.equal(ghShim(mergeArgs, { transport: merge.t, readCommitMessages: () => ({ ok: true, messages: list }) }).ok, true); return merge.sent[1].body.commit_message }
  assert.equal(Buffer.byteLength(messageOf(sized(SQUASH_MESSAGE_MAX_BYTES))), SQUASH_MESSAGE_MAX_BYTES, '剛好等於上限:逐則列')
  assert.equal(messageOf(sized(SQUASH_MESSAGE_MAX_BYTES + 1)), [
    `這個 PR 有 ${total} 個 commit,說明合計 ${SQUASH_MESSAGE_MAX_BYTES + 1} 位元組,超過合併說明的上限 ${SQUASH_MESSAGE_MAX_BYTES} 位元組,這裡不逐則列。`,
    `逐則說明:git fetch origin refs/pull/5/head && git log --reverse ${'b'.repeat(40)}..${headSha}`,
    '',
    // 開工作階段的檢查到主線上找這兩種行(標題行 + 記號行);不帶待辦編號 → main 上的回寫檢查沒有對象
    '* prune(knowledge-prune L1): 收乾淨', 'Prune-Items: L1-A1 L1-A2', 'Phase0-After: 1/2/3/4', 'Prune-Scope: full',
  ].join('\n'), '超過上限:只留出處與主線還要讀的行')
  // BL-1075:主線還要讀的行自己就超過上限 → 只留最近一次知識整理;後面一般 commit 照抄的 Phase0-After 不算整理。再超過 → 不合併、印大小
  const pruned = (name, items) => `prune(knowledge-prune): ${name}\n\nPrune-Items: ${items}\nPhase0-After: 1/2/3/4`
  const tooMany = [...messages.slice(3), pruned('較早', 'y'.repeat(SQUASH_MESSAGE_MAX_BYTES)), pruned('最近', 'L1-A1'), 'docs(stories): 照抄\n\nPhase0-After: 9/9/9/9']
  const latestOnly = messageOf(tooMany)
  assert.ok(latestOnly.endsWith(`..${headSha}\n\n* prune(knowledge-prune): 最近\nPrune-Items: L1-A1\nPhase0-After: 1/2/3/4`), `只留最近一次整理:${latestOnly.slice(0, 400)}`)
  assert.match(latestOnly, new RegExp(`^這個 PR 有 ${total} 個 commit`), '出處照留')
  // BL-1510:更早那一次全盤整理也留(算 180 天只認 Prune-Scope: full);中間的局部整理照樣不留,更舊的全盤也不留
  const fullPrune = (name) => `${pruned(name, 'L1-A1')}\nPrune-Scope: full`
  const keepsFull = messageOf([...messages.slice(5), fullPrune('更舊的全盤'), fullPrune('全盤'), pruned('局部', 'y'.repeat(SQUASH_MESSAGE_MAX_BYTES)), pruned('最近', 'L1-A2'), 'docs(stories): 照抄'])
  assert.deepEqual(keepsFull.match(/^\* .*/gm), ['* prune(knowledge-prune): 全盤', '* prune(knowledge-prune): 最近'], `全盤與最近各一:${keepsFull.slice(0, 400)}`)
  assert.match(keepsFull, /^Prune-Scope: full$/m)
  const tooBig = mergeFor(total, true)
  assert.throws(() => ghShim(mergeArgs, { transport: tooBig.t, readCommitMessages: () => ({ ok: true, messages: [...messages.slice(1), pruned('最近', 'y'.repeat(SQUASH_MESSAGE_MAX_BYTES))] }) }),
    (error) => { const size = Number(error.message.match(/還有 (\d+) 位元組,超過上限 250000 位元組 —— 不合併/)?.[1]); return size > SQUASH_MESSAGE_MAX_BYTES && size < SQUASH_MESSAGE_MAX_BYTES + 1000 }, '只留最近一次還超過:不合併,印出那一份的大小')
  assert.deepEqual(tooBig.sent.map((call) => call.method), ['GET'], '太大的草稿 PR:只讀、不轉正式、不合併')
  const short = mergeFor(total)
  assert.throws(() => ghShim(mergeArgs, { transport: short.t, readCommitMessages: () => ({ ok: true, messages: messages.slice(1) }) }), /對不上 —— 不合併/)
  assert.equal(short.sent.length, 1, '串不齊:不送合併')
  const unreadable = mergeFor(total)
  assert.throws(() => ghShim(mergeArgs, { transport: unreadable.t, readCommitMessages: () => ({ ok: false, reason: 'fatal: bad object' }) }), /讀不到:fatal: bad object;或把 PR 拆到 250 個 commit 以下/)
  assert.equal(unreadable.sent.length, 1, '讀不到:不送合併')
  const noCount = mergeFor(undefined)
  assert.throws(() => ghShim(mergeArgs, { transport: noCount.t }), /讀不到 PR 的 commit 數/)
  assert.equal(noCount.sent.length, 1, '讀不到 commit 數:不送合併')
  // PR 192 規格核對非必修 ⑤:串不齊時 PR 原封不動 —— 草稿 PR 不先轉正式(squash 說明檢查排在任何改動之前)
  const draftShort = mergeFor(total, true)
  assert.throws(() => ghShim(mergeArgs, { transport: draftShort.t, readCommitMessages: () => ({ ok: true, messages: messages.slice(1) }) }), /對不上 —— 不合併/)
  assert.deepEqual(draftShort.sent.map((call) => call.method), ['GET'], '串不齊的草稿 PR:只讀、不轉正式、不合併')
  const draftOk = mergeFor(total, true)
  assert.equal(ghShim(mergeArgs, { transport: draftOk.t, readCommitMessages: () => ({ ok: true, messages }) }).ok, true)
  assert.deepEqual(draftOk.sent.map((call) => `${call.method} ${call.path}`), ['GET repos/o/r/pulls/5', 'POST graphql', 'PUT repos/o/r/pulls/5/merge'], '串得齊的草稿 PR:先讀、再轉正式、最後合併')
  // PR 192 規格核對非必修 ③ ⑥:localCommitMessages 用真的 git 跑 —— 範圍(不含 base)、多行說明不被切開、由舊到新;別的 repo 不叫人 fetch
  {
    const repo = mkdtempSync(join(tmpdir(), 'squash-messages-'))
    try {
      const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } }).trim()
      git('init', '-q', '-b', 'main')
      const commit = (message) => { git('commit', '-q', '--allow-empty', '-m', message); return git('rev-parse', 'HEAD') }
      // 合成編號用組字串拼(寫死會被待辦正本的單一住處防線當成「指向不存在的待辦」)
      const fixtureId = ['BL', '901'].join('-')
      const base = commit('base:不在範圍裡')
      commit(`第一個\n\n第二段 ${fixtureId}`)
      commit('第二個')
      const head = commit('第三個\n\n多行\n說明')
      const read = localCommitMessages({ baseSha: base, headSha: head, repository: 'o/r', cwd: repo, localRepository: 'o/r' })
      assert.deepEqual(read, { ok: true, messages: [`第一個\n\n第二段 ${fixtureId}`, '第二個', '第三個\n\n多行\n說明'] }, '只收 base 之後的、由舊到新、多行說明整則保留')
      assert.deepEqual(localCommitShas({ baseSha: base, headSha: head, repository: 'o/r', cwd: repo, localRepository: 'o/r' }), { ok: true, shas: [head, git('rev-parse', 'HEAD~1'), git('rev-parse', 'HEAD~2')] }, '編號:只收 base 之後的、由新到舊')
      const missing = localCommitMessages({ baseSha: 'c'.repeat(40), headSha: head, cwd: repo, localRepository: 'o/r' })
      assert.equal(missing.ok, false)
      assert.match(missing.reason, /先 git fetch 再重跑/, '同一個 repo 缺 commit:叫人 fetch')
      const other = localCommitMessages({ baseSha: base, headSha: head, repository: 'o/template', cwd: repo, localRepository: 'o/r' })
      assert.equal(other.ok, false)
      assert.match(other.reason, /這個 PR 在 o\/template,本機這份 git 是 o\/r 的 clone/)
      assert.doesNotMatch(other.reason, /先 git fetch/, '別的 repo:fetch 補不到,不叫人 fetch')
      assert.deepEqual(localCommitMessages({ baseSha: 'short', headSha: head, cwd: repo }), { ok: false, reason: `base / head 不是 40 碼 commit(short / ${head})` })
    } finally { rmSync(repo, { recursive: true, force: true }) }
  }
  // (7) BL-340 選項 B(M37:缺席 ≠ 通過):gh-shim pr checks --required —— ruleset 要的 context 在這個 head 上沒有 check-run → 補一列 expected / pending
  const checksFor = (checkRuns, contexts = ['Verify(tsc + tests + compile + build)', FULL_SUITE_CHECK_NAME]) => fakeGitHubRest([
    [/\/pulls\/190$/, { number: 190, head: { sha: head }, base: { ref: 'main' } }],
    [/\/rules\/branches\/main$/, [{ type: 'pull_request' }, { type: 'required_status_checks', parameters: { required_status_checks: contexts.map((context) => ({ context, integration_id: 15368 })) } }]],
    [/\/commits\/c{40}\/check-runs/, { check_runs: checkRuns }],
  ])
  const run = (name, status, conclusion) => ({ name, status, conclusion, app: { name: 'GitHub Actions' } })
  const selectiveRuns = [run('Verify(tsc + tests + compile + build)', 'completed', 'success'), run(FULL_SUITE_SELECTIVE_NAME, 'completed', 'success'), run('Verify static(tsc + tests + build)', 'completed', 'success')]
  const draftRows = JSON.parse(checksFor(selectiveRuns).read(['pr', 'checks', '190', '--repo', 'o/r', '--required', '--json', 'bucket,name,state,workflow']).stdout)
  assert.deepEqual(draftRows.map((row) => `${row.name}:${row.bucket}:${row.state}`), ['Verify(tsc + tests + compile + build):pass:success', `${FULL_SUITE_CHECK_NAME}:pending:expected`], '草稿依改動那一輪:Full suite 那一格補成 expected,依改動的名字不列')
  assert.equal(buildFiveStepStatus(workflow, obs({ pullRequest: pr({ requiredChecks: draftRows }), fullSuite: { status: 'missing' } })).find((step) => step.status !== 'complete').status, 'full-suite-missing', '讀回接到五步狀態:草稿 → 觸發全套')
  const fullRows = JSON.parse(checksFor([...selectiveRuns.slice(0, 1), run(FULL_SUITE_CHECK_NAME, 'completed', 'success')]).read(['pr', 'checks', '190', '--repo', 'o/r', '--required', '--json', 'bucket,name,state,workflow']).stdout)
  assert.deepEqual(fullRows.map((row) => `${row.name}:${row.bucket}`), ['Verify(tsc + tests + compile + build):pass', `${FULL_SUITE_CHECK_NAME}:pass`])
  const beforeRuleset = JSON.parse(checksFor(selectiveRuns, ['Verify(tsc + tests + compile + build)']).read(['pr', 'checks', '190', '--repo', 'o/r', '--required', '--json', 'bucket,name,state,workflow']).stdout)
  assert.deepEqual(beforeRuleset.map((row) => row.name), ['Verify(tsc + tests + compile + build)'], 'GitHub 必過清單沒有 Full suite 時不憑空補列')
  // 對照組:修前只過濾、不補缺席的必過項 —— 同一份草稿讀回只剩 Verify 綠,rollup 讀成 complete
  assert.equal(buildFiveStepStatus(workflow, obs({ pullRequest: pr({ requiredChecks: draftRows.filter((row) => row.state !== 'expected') }), fullSuite: { status: 'green' } })).find((step) => step.status !== 'complete').id, 'merge', '對照組:缺席的必過項不補列,只剩 Verify 綠就走到 merge')
  // (8) BL-478:pr checks --required --watch —— 紅 / 取消的必過列在這個 head 還有 run 在跑時不判紅(被取代那一輪留下的)
  const verifyName = 'Verify(tsc + tests + compile + build)'
  const row = (name, bucket) => ({ name, bucket })
  assert.deepEqual(requiredWatchVerdict([]), { state: 'pending' }, '一列都沒有 → 等')
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'pass'), row(FULL_SUITE_CHECK_NAME, 'pending')]), { state: 'pending' })
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'pass'), row(FULL_SUITE_CHECK_NAME, 'skipping')]), { state: 'ok' })
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'cancel'), row(FULL_SUITE_CHECK_NAME, 'skipping')], { runInProgress: true }), { state: 'pending', superseded: [verifyName] }, '取消 + 還有 run 在跑 → 等')
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'fail')], { runInProgress: true }), { state: 'pending', superseded: [verifyName] }, '被取消那一輪的 Verify(always())以紅收尾 + 還有 run 在跑 → 等')
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'cancel')], { runInProgress: false }), { state: 'failed', failed: [verifyName], runInProgressUnreadable: false }, '沒有 run 在跑 → 取消照紅')
  assert.deepEqual(requiredWatchVerdict([row(verifyName, 'fail')], { runInProgress: null }), { state: 'failed', failed: [verifyName], runInProgressUnreadable: true }, '讀不到 ≠ 沒有在跑:照紅停並註明')
  const watchFor = ({ checkRuns, runs }) => fakeGitHubRest([
    [/\/pulls\/190$/, { number: 190, head: { sha: head }, base: { ref: 'main' } }],
    [/\/rules\/branches\/main$/, [{ type: 'required_status_checks', parameters: { required_status_checks: [verifyName, FULL_SUITE_CHECK_NAME].map((context) => ({ context, integration_id: 15368 })) } }]],
    [/\/commits\/c{40}\/check-runs/, (count) => ({ check_runs: checkRuns(count) })],
    [/\/actions\/runs\?head_sha=c{40}/, (count) => runs(count)],
  ])
  const watchArgs = ['pr', 'checks', '190', '--repo', 'o/r', '--required', '--watch', '--interval', '10']
  {
    // PR 193 重演:第一次讀到的是被取消那一輪的 Verify + 草稿那一輪略過的 Full suite;全套那一輪在跑 → 等一次 → 全綠
    const waits = []
    const replay = watchFor({
      checkRuns: (count) => count === 1
        ? [run(verifyName, 'completed', 'cancelled'), run(FULL_SUITE_CHECK_NAME, 'completed', 'skipped')]
        : [run(verifyName, 'completed', 'success'), run(FULL_SUITE_CHECK_NAME, 'completed', 'success')],
      runs: () => ({ workflow_runs: [{ head_sha: head, status: 'in_progress' }, { head_sha: head, status: 'completed', conclusion: 'cancelled' }] }),
    })
    assert.deepEqual(replay.read(watchArgs, { wait: (ms) => waits.push(ms) }), { ok: true, stdout: '', stderr: '' }, 'PR 193 重演:取消的那一列不判紅,等到全套那一輪的結果')
    assert.deepEqual(waits, [15000])
  }
  {
    const realRed = watchFor({ checkRuns: () => [run(verifyName, 'completed', 'failure'), run(FULL_SUITE_CHECK_NAME, 'completed', 'failure')], runs: () => ({ workflow_runs: [{ head_sha: head, status: 'completed', conclusion: 'failure' }] }) })
    assert.throws(() => realRed.read(watchArgs, { wait: () => assert.fail('沒有 run 在跑就不該等') }), /required checks failed: Verify\(tsc \+ tests \+ compile \+ build\),Full suite/, '沒有 run 在跑的紅照樣停')
    const unreadable = watchFor({ checkRuns: () => [run(verifyName, 'completed', 'cancelled'), run(FULL_SUITE_CHECK_NAME, 'completed', 'skipped')], runs: () => 502 })
    assert.throws(() => unreadable.read(watchArgs, { wait: () => assert.fail('讀不到就不該等') }), /讀不到這個 head 還有沒有在跑的 run,照紅停/)
    const green = watchFor({ checkRuns: () => [run(verifyName, 'completed', 'success'), run(FULL_SUITE_CHECK_NAME, 'completed', 'success')], runs: () => assert.fail('全綠不必讀 run 清單') })
    assert.deepEqual(green.read(watchArgs, { wait: () => assert.fail('全綠不該等') }), { ok: true, stdout: '', stderr: '' })
  }
  // 開 PR 帶 --draft → shim 送 draft: true
  const created = []
  ghShim(['pr', 'create', '--repo', 'o/r', '--base', 'main', '--head', 'b', '--title', 't', '--body', 'x', '--draft'], { transport: (method, path, opts) => { created.push(JSON.parse(opts.body)); return { ok: true, code: 201, text: JSON.stringify({ html_url: 'u' }) } } })
  assert.equal(created[0].draft, true)
})

test('BL-288 第 5 步讀不到 ≠ 沒有:consumer 升級 PR / 升級分支三態、main CI 等待、shim check-runs 翻頁、同分支 PR 挑已合併那筆', async () => {
  const {
    buildConsumerPullRequestListArgs, classifyBranchRead, classifyConsumerPullRequestRead, pickBranchPullRequest,
    readConsumerAutomationBranch, readConsumerPullRequest, shimCheckRows,
  } = await import('../../../scripts/tools/release-orchestrator.mjs')
  const ok = value => ({ ok: true, stdout: JSON.stringify(value), stderr: '' })
  const fail = stderr => ({ ok: false, stdout: '', stderr })
  const template = workflow.automation.consumers.find(target => target.repository === 'ajenchen/ds-product-template')
  const canary = workflow.automation.consumers.find(target => !consumerBlocksRelease(target))
  const version = '0.1.0-beta.162'
  const commit = 'c'.repeat(40)
  const listArgs = buildConsumerPullRequestListArgs(template, version)
  const branch = listArgs[listArgs.indexOf('--head') + 1]
  assert.ok(branch && branch.includes(version), '只列升級分支的 PR(--head),不再列整個 repo 最近 100 個')
  const row = { number: 9, title: `chore: mirror design system v${version}`, body: `from ${commit}`, state: 'OPEN', headRefName: branch, headRefOid: 'd'.repeat(40), baseRefName: template.defaultBranch }
  const matches = item => matchesConsumerPullRequest(template, item, version, commit)

  // (1) 升級 PR 讀回三態 —— 修前讀不到回 null = 「沒有」→ 開 PR(同 head 重開 GitHub 回 422)
  assert.equal(classifyConsumerPullRequestRead(ok([row]), matches).state, 'found')
  assert.equal(classifyConsumerPullRequestRead(ok([]), matches).state, 'none', '讀到空清單 = 確定沒有')
  assert.equal(classifyConsumerPullRequestRead(ok([{ ...row, state: 'CLOSED' }]), matches).state, 'none', '關掉的不算')
  for (const [label, result] of [['HTTP 502', fail('HTTP 502')], ['回的不是陣列', ok({ message: 'rate limited' })], ['不是 JSON', { ok: true, stdout: '<html>', stderr: '' }]]) {
    const read = classifyConsumerPullRequestRead(result, matches)
    assert.equal(read.state, 'unreadable', label)
    assert.ok(read.detail, `${label}:要說明讀不到什麼`)
  }
  const prDown = fakeGitHubRest([[/\/pulls\?state=all/, 502]])
  const waits = []
  const prRead = readConsumerPullRequest(template, version, commit, { read: prDown.read, wait: ms => waits.push(ms) })
  assert.deepEqual([prRead.state, prRead.attempts, waits.length], ['unreadable', GH_READ_ATTEMPTS, GH_READ_ATTEMPTS - 1], '經 shim:讀不到有限次重試後回 unreadable')
  assert.ok(prDown.calls.every(call => call.startsWith('GET ') && call.includes(`head=${template.repository.split('/')[0]}:${encodeURIComponent(branch)}`)), '只有 GET,且帶 head 篩選')
  const prRest = { ...openPull({ number: 9, title: row.title, body: row.body, head: { ref: branch, sha: row.headRefOid }, base: { ref: template.defaultBranch, sha: 'b'.repeat(40) } }) }
  assert.equal(readConsumerPullRequest(template, version, commit, { read: fakeGitHubRest([[/\/pulls\?state=all/, [prRest]]]).read }).pullRequest.number, 9)
  assert.equal(readConsumerPullRequest(template, version, commit, { read: fakeGitHubRest([[/\/pulls\?state=all/, []]]).read }).state, 'none')

  // (2) 升級分支三態 —— 修前讀不到 = false = 「還沒上來」→ 重派工
  assert.equal(classifyBranchRead(ok({ name: branch })).state, 'found')
  assert.equal(classifyBranchRead(fail('HTTP 404')).state, 'none', 'shim 的 404')
  assert.equal(classifyBranchRead(fail('gh: Branch not found (HTTP 404)')).state, 'none', '真 gh 的 404')
  assert.equal(classifyBranchRead(fail('HTTP 502')).state, 'unreadable')
  assert.equal(classifyBranchRead(ok({ message: 'x' })).state, 'unreadable', '回的不是分支')
  assert.deepEqual([readConsumerAutomationBranch(canary, version, { read: fakeGitHubRest([]).read }).state], ['none'], '經 shim:404 = 確定沒有,不重試')
  const branchDown = readConsumerAutomationBranch(canary, version, { read: fakeGitHubRest([[/\/branches\//, 503]]).read, wait: () => {} })
  assert.deepEqual([branchDown.state, branchDown.attempts], ['unreadable', GH_READ_ATTEMPTS])

  // (3) 判定表:讀不到 → fail-closed(修前同樣輸入回 dispatch / create-pr)
  assert.equal(consumerStepAction({ delivery: 'repository-dispatch-pr', branchExists: false, branchUnreadable: true }), 'fail-closed')
  assert.equal(consumerStepAction({ delivery: 'release-published-pr', branchExists: false, branchUnreadable: true }), 'fail-closed')
  assert.equal(consumerStepAction({ delivery: 'repository-dispatch-pr', branchExists: false }), 'dispatch', '對照組:確定沒有才派工')
  assert.equal(consumerOwnedStepAction({ delivery: 'repository-dispatch-pr', pullRequestUnreadable: true, branchExists: false }), 'fail-closed')
  assert.equal(consumerOwnedStepAction({ delivery: 'repository-dispatch-pr', pullRequestUnreadable: true, hasPullRequest: true }), 'settled', '讀到 PR 就照舊 settled')
  assert.equal(consumerOwnedUpgradeState({ pullRequestReadState: 'unreadable' }), 'unreadable')
  const fiveStep = over => buildFiveStepStatus(workflow, {
    onProtectedMain: true, branch: 'main', headSha: 'a'.repeat(40), versionBump: null, releaseConsent: null,
    release: { tagName: `v${version}`, isImmutable: true, isDraft: false, publishedAt: "2026-12-11T00:00:00Z" }, tagCommitSha: commit, protectedMainSha: commit, releaseCommitSha: commit,
    publishRun: null, publishedConsumer: { status: 'completed', conclusion: 'success' }, publishedConsumerReadState: 'read',
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: true })), sessionFolder: SYNCED_SESSION_FOLDER, ...over,
  }).find(step => step.id === 'consumer').status
  const blocked = workflow.automation.consumers.map(target => ({ ...target, exactVersion: false, pullRequest: null, pullRequestReadState: consumerBlocksRelease(target) ? 'unreadable' : 'none' }))
  assert.equal(fiveStep({ consumers: blocked }), 'unreadable', '第 5 步讀不到升級 PR 照實報 unreadable,不報 pending')
  assert.equal(fiveStep({ consumers: blocked.map(target => ({ ...target, pullRequestReadState: 'none' })) }), 'pending', '對照組:確定沒有 → pending')

  // (4) 呼叫端真的用三態(兩份平行實作 = 沒修)
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.doesNotMatch(src, /consumerAutomationBranchExists/, '舊的二態讀法不得留著')
  assert.doesNotMatch(src, /\['pr', 'checks', '--repo'/, 'pr checks 一定要帶 PR 編號(shim 把 args[2] 當 PR 號)')
  assert.match(src, /invariant\(action !== 'fail-closed'/, '完成條件內的 consumer:讀不到分支 → fail closed')
  assert.match(src, /invariant\(chainLookup\.state !== 'unreadable'/, '完成條件內的 consumer:讀不到升級 PR → fail closed')
  assert.match(src, /if \(step === 'fail-closed'\) \{/, 'consumer-owned:讀不到 → 記 failed,不開不派')

  // (5) shim check-runs 翻頁:101 個 check、第 101 個紅 —— 修前只讀第一頁 = 100 個綠
  const page = n => Array.from({ length: n }, (_, index) => ({ name: `job ${index}`, status: 'completed', conclusion: 'success', app: { name: 'GitHub Actions' } }))
  const pages = [[/check-runs\?per_page=100&page=1$/, { total_count: 101, check_runs: page(100) }], [/check-runs\?per_page=100&page=2$/, { total_count: 101, check_runs: [{ name: 'job 100', status: 'completed', conclusion: 'failure', app: { name: 'GitHub Actions' } }] }]]
  const rows = shimCheckRows('o/r', 'a'.repeat(40), fakeGitHubRest(pages).transport)
  assert.equal(rows.length, 101)
  assert.equal(rows.filter(item => item.bucket === 'fail').length, 1, '第二頁的紅看得到')
  assert.equal(shimCheckRows('o/r', 'a'.repeat(40), fakeGitHubRest([pages[0], [/page=2$/, 502]]).transport), null, '任一頁讀不到 = 整份讀不到')
  assert.equal(shimCheckRows('o/r', 'a'.repeat(40), fakeGitHubRest([[/page=1$/, { total_count: 3, check_runs: page(3) }]]).transport).length, 3, '不滿一頁不多讀')

  // (6) 同分支 PR:[#188 關閉未合併(新), #187 已合併(舊)] → 挑 #187(0.1.0-beta.161 rel 規格核對 N2)
  const closed188 = { number: 188, state: 'CLOSED', headRefOid: 'a'.repeat(40) }
  const merged187 = { number: 187, state: 'MERGED', headRefOid: 'a'.repeat(40) }
  assert.equal(pickBranchPullRequest([closed188, merged187]).number, 187)
  assert.equal(pickBranchPullRequest([closed188, merged187, { number: 190, state: 'OPEN' }]).number, 190, '開著的優先')
  assert.equal(pickBranchPullRequest([closed188]).number, 188, '只有關掉的就是它')
  assert.equal(classifyPullRequestLookup({ view: fail('no pull requests found for branch "pkg/b160"'), list: ok([closed188, merged187]) }).pullRequest.number, 187)
  assert.ok(buildPullRequestLookupArgs('o/r', 'pkg/b160').allStates.includes('100'), '全取,不再 --limit 1')
  const viaShim = lookupBranchPullRequest(BL281_REPO, 'pkg/b160', { read: fakeGitHubRest([[/\/pulls\?state=open/, []], [/\/pulls\?state=all/, [restPull({ number: 188, merged_at: null, merge_commit_sha: null }), restPull()]]]).read })
  assert.deepEqual([viaShim.state, viaShim.pullRequest.number, viaShim.pullRequest.state], ['found', 187, 'MERGED'], '經 shim:160 實況挑到已合併的 #187')
})

/**
 * 假 GitHub 的 `…/jobs`:照網址的 per_page / page 切;一頁要超過 50 筆就回 502(2026-12-24 run 51165835121,111 個 job:每頁 100 筆固定 502、
 * 50 筆以下讀得到)。total = null:回應不帶 total_count。
 */
function jobsPageReply(jobs, path, { failPage = null, total = jobs.length } = {}) {
  const query = new URLSearchParams(path.split('?')[1] ?? '')
  const size = Number(query.get('per_page') ?? 30)
  const page = Number(query.get('page') ?? 1)
  if (size > 50 || page === failPage) return { ok: false, code: 502, text: '' }
  return { ok: true, code: 200, text: JSON.stringify({ ...(total === null ? {} : { total_count: total }), jobs: jobs.slice((page - 1) * size, page * size) }) }
}

test('readRunJobs:逐頁讀到 total_count(CI 一輪一百多個 job);一頁只拿 JOBS_PER_PAGE 筆(100 筆時 GitHub 固定回 502);任一頁讀不到或讀完仍不足 → null', () => {
  const numbered = (count) => Array.from({ length: count }, (_, i) => ({ id: i, name: `Job ${i}` }))
  const jobs = numbered(111)
  const jobsPath = 'repos/o/r/actions/runs/7/jobs'
  const asked = []
  const request = (options) => (path) => { asked.push(path); return jobsPageReply(jobs, path, options) }
  assert.deepEqual(readRunJobs(request(), jobsPath), jobs, '111 個 job 一個不少、照順序')
  assert.deepEqual(asked, Array.from({ length: Math.ceil(111 / JOBS_PER_PAGE) }, (_, i) => `${jobsPath}?per_page=${JOBS_PER_PAGE}&page=${i + 1}`))
  assert.ok(JOBS_PER_PAGE < 30, '實測一頁 30 筆 4 次有 1 次 502、50 筆貼著 GitHub 的 10 秒時限')
  asked.length = 0
  assert.equal(readRunJobs(request(), `${jobsPath}?filter=latest`).length, 111)
  assert.equal(asked[0], `${jobsPath}?filter=latest&per_page=${JOBS_PER_PAGE}&page=1`)
  assert.equal(readRunJobs(request({ failPage: 2 }), jobsPath), null, '中間一頁讀不到 → null,不拿前面幾頁當全份')
  assert.equal(readRunJobs(request({ failPage: Math.ceil(111 / JOBS_PER_PAGE) }), jobsPath), null, '最後一頁讀不到 → null')
  assert.equal(readRunJobs(request({ total: 112 }), jobsPath), null, '讀到空的一頁、仍少於 total_count → null')
  assert.equal(readRunJobs(() => ({ ok: true, code: 200, text: '<html>' }), jobsPath), null, '不是 JSON → null')
  // BL-522 補審 (b):沒有 total_count → 讀到不滿一頁的那一頁;剛好整頁 → 再問一頁(空的才算讀全)
  assert.equal(readRunJobs(request({ total: null }), jobsPath).length, 111, '沒有 total_count:最後一頁不滿 = 讀全')
  const exact = numbered(JOBS_PER_PAGE * 2)
  assert.equal(readRunJobs((path) => jobsPageReply(exact, path, { total: null }), jobsPath).length, exact.length, '沒有 total_count、剛好兩整頁 → 第 3 頁是空的,讀全了')
  // 頁數上限:預設夠讀 500 個 job;上限內讀不全 → null
  const many = numbered(500)
  assert.equal(readRunJobs((path) => jobsPageReply(many, path), jobsPath).length, 500, '500 個 job 也讀得全')
  assert.equal(readRunJobs((path) => jobsPageReply(many, path), jobsPath, { maxPages: 2 }), null, '頁數上限內讀不全 → null')
  assert.throws(() => readRunJobs(request(), `${jobsPath}?per_page=100`), /不要帶 per_page/, '一頁幾筆只由這裡決定')
})

test('讀 `…/jobs` 的地方:一輪 111 個 job、GitHub 一頁超過 50 筆就 502 時都讀得全;最後一頁讀不到 → 各自照舊停', async () => {
  const sha = 'b'.repeat(40)
  const job = (name, over = {}) => ({ name, run_id: 5, head_sha: sha, status: 'completed', conclusion: 'success', started_at: '2026-12-24T00:00:00Z', completed_at: '2026-12-24T00:05:00Z', ...over })
  const cells = Array.from({ length: 108 }, (_, i) => `B (${i + 1})`)
  const green = ['S', ...cells, 'V', 'Tail'].map((name) => job(name))
  assert.equal(green.length, 111)
  const lastRed = [...green.slice(0, -1), job('Tail', { conclusion: 'failure' })]
  const lastPage = Math.ceil(111 / JOBS_PER_PAGE)
  const ciYaml = `jobs:\n  s:\n    name: S\n  b:\n    name: B\n    strategy:\n      matrix:\n        x: [${cells.map((_, i) => i + 1).join(', ')}]\n  tail:\n    name: Tail\n  verify:\n    name: V\n    needs: [s, b, tail]\n    if: always()\n`
  const run = (event, jobs = green) => ({ id: 5, name: 'CI', path: '.github/workflows/ci.yml', event, head_sha: sha, status: 'completed', conclusion: jobs.some(item => item.conclusion === 'failure') ? 'failure' : 'success', created_at: '2026-12-24T00:00:00Z', check_suite_id: 1 })
  const transport = (jobs, event, options) => (method, path) => {
    if (path.includes('/check-runs')) return { ok: false, code: 403, text: '' }
    if (path.includes('/jobs')) return jobsPageReply(jobs, path, options)
    if (path.includes('/contents/')) return { ok: true, code: 200, text: JSON.stringify({ encoding: 'base64', content: Buffer.from(ciYaml).toString('base64') }) }
    return { ok: true, code: 200, text: JSON.stringify({ total_count: 1, workflow_runs: [run(event, jobs)] }) }
  }

  // PR 的必過項(check-runs 403 的退路)
  const rows = shimCheckRows('o/r', sha, transport(lastRed, 'pull_request'))
  assert.equal(rows.length, 111)
  assert.deepEqual(rows.filter(row => row.bucket === 'fail').map(row => row.name), ['Tail'], '最後一頁的紅 job 有列出來,而且只有它是紅的')
  assert.equal(shimCheckRows('o/r', sha, transport(lastRed, 'pull_request', { failPage: lastPage })), null, '最後一頁讀不到 → 整份讀不到(fail closed)')

  // 合併前全套
  const fullSuite = (jobs, options) => readFullSuiteState('o/r', sha, 'ci.yml', { transport: transport(jobs, 'pull_request', options), readCiWorkflow: () => ({ ok: true, stdout: ciYaml }), parseYaml: (text) => yaml.parse(text) }).status
  assert.equal(fullSuite(green), 'green')
  assert.equal(fullSuite(lastRed), 'red', '最後一頁那個 job 紅 → 不是綠')
  assert.equal(fullSuite(green, { failPage: lastPage }), 'unreadable')

  // 比較基準 main 那一輪
  const base = (options) => readBaseCiEvidence('o/r', sha, 'ci.yml', { transport: transport(green, 'push', options) })
  assert.deepEqual([base().status, base().jobs.length], ['read', 111])
  assert.equal(base({ failPage: lastPage }).status, 'unreadable')

  // CI 時間餘裕(release:status 那一段)
  const headroom = (options) => readCiTimeoutHeadroom('o/r', { github: (path) => transport(green, 'push', options)('GET', path), parseYaml: (text) => yaml.parse(text), workflow })
  assert.deepEqual([headroom().ok, headroom().totalJobs], [true, 111])
  assert.match(headroom({ failPage: lastPage }).reason, /job 清單讀不到或不完整\(最後一頁 HTTP 502\)/)

  // 主線自動重跑的規劃:唯一沒裁決的紅在最後一頁
  const installDied = job('Tail', { conclusion: 'failure', steps: [{ name: 'Set up job', conclusion: 'success' }, { name: MAIN_CI_INSTALL_STEP, conclusion: 'failure' }] })
  const plan = (options) => planProtectedMainCiRerun(workflow, 'o/r', sha, {
    curl: (method, path) => (path.includes('/jobs') ? jobsPageReply([...green.slice(0, -1), installDied], path, options)
      : { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [{ ...run('push', [installDied]), run_attempt: 1, updated_at: '2026-12-24T00:06:00Z' }] }) }),
    readToken: () => null, requested: new Set(),
  }).note
  assert.match(plan(), /沒有重跑憑證/, '讀全了:認出是安裝那一步失敗,只差憑證')
  assert.match(plan({ failPage: lastPage }), /讀不到 CI 執行 5 的完整 job 清單/)

  // 其餘的地方(產品 PR 的出處、排程監看、深度稽核、重跑用的 workflow):網址一頁不得超過 50 筆;readJobPages 自己會換小頁再讀
  for (const file of ['scripts/tools/release-orchestrator.mjs', 'scripts/lib/ci-full-suite.mjs', 'scripts/lib/deep-audit-ci-attestation.mjs', '.github/workflows/ci-instrument-rerun.yml']) {
    const tooBig = readFileSync(resolve(ROOT, file), 'utf8').split('\n').filter(line => !line.includes('readJobPages(') && Number(/\/jobs\?[^`'"]*per_page=(\d+)/.exec(line)?.[1] ?? 0) > 50)
    assert.deepEqual(tooBig, [], `${file} 讀 job 清單一頁超過 50 筆`)
  }
})

test('main 那個 commit 的 CI:清單新到舊、一直被掛上排程與 workflow_run 的 run,ci.yml 掉到第 50 筆以後也讀得到(只列守護 main 的那一支)', () => {
  const sha = 'a'.repeat(40)
  // 2026-12-24 實測:beta.167 的 main commit 隔天 ci.yml 那一輪排第 429
  const attached = Array.from({ length: 428 }, (_, i) => ({ id: 9000 - i, name: 'Other', path: `.github/workflows/${i % 2 ? 'ci-instrument-rerun' : 'focus-deep-gates'}.yml`, event: i % 2 ? 'workflow_run' : 'schedule', head_sha: sha, status: 'completed', conclusion: 'success' }))
  const ci = (over = {}) => ({ id: 7, name: 'CI', path: '.github/workflows/ci.yml', event: 'push', head_sha: sha, status: 'completed', conclusion: 'success', run_attempt: 1, updated_at: '2026-12-24T00:06:00Z', ...over })
  const listing = (runs) => (method, path) => {
    const [resource, search = ''] = path.split('?')
    const query = new URLSearchParams(search)
    const file = /\/actions\/workflows\/([^/]+)\/runs$/.exec(resource)?.[1]
    if (!file && !resource.endsWith('/actions/runs')) return { ok: false, code: 404, text: '' }
    const matched = runs.filter(run => run.head_sha === query.get('head_sha') && (!file || run.path.endsWith(`/${file}`)) && (!query.get('event') || run.event === query.get('event')))
    return { ok: true, code: 200, text: JSON.stringify({ total_count: matched.length, workflow_runs: matched.slice(0, Number(query.get('per_page') ?? 30)) }) }
  }
  const buckets = (runs) => protectedMainCiRows(workflow, 'o/r', sha, { transport: listing(runs) })?.map(row => row.bucket) ?? null
  assert.deepEqual(buckets([...attached, ci()]), ['pass'])
  assert.deepEqual(buckets([...attached, ci({ conclusion: 'failure' })]), ['fail'], '紅的照樣讀得到')
  assert.deepEqual(buckets([...attached, ci({ status: 'in_progress', conclusion: null })]), ['pending'], '還在跑的照樣讀得到')
  assert.deepEqual(buckets([...attached, ci({ id: 8, event: 'workflow_dispatch', conclusion: 'failure' }), ci()]), ['fail', 'pass'], '判綠的條件不變:那一支在這個 commit 上的每一輪都算(手動觸發的也是)')
  assert.equal(buckets(attached), null, '真的沒有那一輪 → 讀不到,照舊停')
  const note = (runs) => planProtectedMainCiRerun(workflow, 'o/r', sha, {
    curl: (method, path) => (path.includes('/jobs') ? { ok: true, code: 200, text: JSON.stringify({ total_count: 1, jobs: [{ name: 'Verify static', conclusion: 'failure', steps: [{ name: 'Set up job', conclusion: 'success' }, { name: MAIN_CI_INSTALL_STEP, conclusion: 'failure' }] }] }) } : listing(runs)(method, path)),
    readToken: () => null, requested: new Set(),
  }).note
  assert.match(note([...attached, ci({ conclusion: 'failure' })]), /沒有重跑憑證/, '自動重跑的規劃也認得到那一輪')
})

// ── BL-578(0.1.0-beta.167):合併前那一輪相對 main 依改動 + 合併後「同一棵樹已驗過」就不等 main CI ──────────────
// user 2026-12-15:「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」(BL-574 source[1]);hotfix 166 實測見 mainCiWaitVerdict 檔頭。
test('BL-578 合併前那一輪:略過的只准是選法點名的、而且在 main 上那一輪綠(等價證據要量)', () => {
  const head = 'c'.repeat(40)
  const baseSha = 'b'.repeat(40)
  const doc = { jobs: {
    'ci-scope': { name: 'S' },
    p: { name: 'P', needs: 'ci-scope', if: ciScopeCondition('p'), strategy: { matrix: { part: ['a', 'b'] } } },
    q: { name: 'Q', needs: 'ci-scope', if: ciScopeCondition('q') },
    verify: { name: 'V', needs: ['ci-scope', 'p', 'q'], if: 'always()' },
    'full-suite': { name: fullSuiteNameExpression(), needs: ['verify', 'ci-scope', 'p', 'q'], if: 'always()' },
  } }
  const expected = expectedCiJobNames(doc)
  assert.deepEqual(expected.jobs.p, { names: ['P (a)', 'P (b)'], skippedName: 'P' }, '整個被 if 略過的 matrix job 在 GitHub 上叫原名(run 49488141664 的 27 個 skipped 都是這形狀)')
  assert.equal(skippableJobs(expected, ['zzz']), null, '點名的鍵不在 ci.yml → 讀不出')
  assert.equal(skippableJobs({ jobs: { x: { names: ['X'], skippedName: null } } }, ['x']), null, '被略過時叫什麼量不到(名字有運算式)→ 讀不出')
  const skippable = skippableJobs(expected, ['p'])
  const job = (name, over = {}) => ({ name, head_sha: head, status: 'completed', conclusion: 'success', ...over })
  const ciRun = (id, over = {}) => ({ id, path: '.github/workflows/ci.yml', event: 'pull_request', head_sha: head, status: 'completed', conclusion: 'success', created_at: `2026-12-15T0${id}:00:00Z`, ...over })
  const preRun = [job('S'), job('P', { conclusion: 'skipped' }), job('Q'), job('V'), job(FULL_SUITE_CHECK_NAME)]
  const fullRun = [job('S'), job('P (a)'), job('P (b)'), job('Q'), job('V'), job(FULL_SUITE_CHECK_NAME)]
  const baseGreen = { status: 'read', sha: baseSha, runId: 99, jobs: [{ name: 'P (a)', status: 'completed', conclusion: 'success' }, { name: 'P (b)', status: 'completed', conclusion: 'success' }] }
  const judge = (jobs, { sk = skippable, base = baseGreen, runs = [ciRun(1)] } = {}) => classifyFullSuite({ headSha: head, runs, jobsByRun: { 1: jobs, 2: fullRun }, expectedNames: expected.names, gatingNames: expected.gating, ciWorkflowFile: 'ci.yml', skippable: sk, base })
  const green = judge(preRun)
  assert.equal(green.status, 'green', green.detail)
  assert.deepEqual(green.skippedKeys, ['p'])
  assert.match(green.detail, /依改動略過 1 個 job\(例 p\),它們在比較基準 main bbbbbbbbbbbb 那一輪\(run 99\)都 success/)
  // 兩面:該跑的照跑、該紅的照紅
  assert.equal(judge(preRun, { sk: null }).status, 'red', '選法說要全套(skippable = null),那一輪卻略過、還出現全套那個名字的綠 → 紅(名字分流或選法壞了)')
  assert.equal(judge([job('S'), job('P (a)'), job('P (b)'), job('Q', { conclusion: 'skipped' }), job('V'), job(FULL_SUITE_SELECTIVE_NAME)]).status, 'missing', '略過了選法要跑的 q(依改動那個名字那一輪)→ 不是合併前那一輪要的')
  assert.match(judge([job('S'), job('P (a)'), job('P (b)'), job('Q', { conclusion: 'skipped' }), job('V'), job(FULL_SUITE_CHECK_NAME)]).detail, /相對 main 的改動要它跑/, '略過了選法要跑的 job 卻出現全套那個名字 → 紅並指名')
  assert.equal(judge([job('S'), job('P', { conclusion: 'skipped' }), job('Q', { conclusion: 'failure' }), job('V', { conclusion: 'failure' }), job(FULL_SUITE_CHECK_NAME, { conclusion: 'failure' })], { runs: [ciRun(1, { conclusion: 'failure' })] }).status, 'red', '要跑的紅 = 紅')
  const baseRed = judge(preRun, { base: { ...baseGreen, jobs: [{ name: 'P (a)', status: 'completed', conclusion: 'success' }, { name: 'P (b)', status: 'completed', conclusion: 'failure' }] } })
  assert.equal(baseRed.status, 'red', '略過的 job 在 main 上那一輪紅 → 沒有等價證據,紅')
  assert.match(baseRed.detail, /「P \(b\)」在比較基準 main bbbbbbbbbbbb 那一輪\(run 99\)是 completed\/failure/)
  assert.equal(judge(preRun, { base: { ...baseGreen, jobs: [{ name: 'P (a)', status: 'completed', conclusion: 'success' }] } }).status, 'red', '略過的 job 在 main 上那一輪缺席 → 紅')
  assert.equal(judge(preRun, { base: { status: 'running', sha: baseSha, runId: 98 } }).status, 'running', 'main 上那一輪還在跑 → 等它')
  assert.equal(judge(preRun, { base: { status: 'unreadable', sha: baseSha, detail: 'HTTP 502' } }).status, 'unreadable', 'main 上那一輪讀不到 → 讀不到(不猜綠)')
  assert.equal(judge(preRun, { base: null }).status, 'unreadable', '沒讀 main 上那一輪 → 讀不到')
  assert.equal(judge(preRun, { base: { status: 'running', sha: baseSha, runId: 98 }, runs: [ciRun(1), ciRun(2)] }).status, 'green', '更新的那一輪是真的全套 → 不需要 main 的證據')
  assert.equal(judge(fullRun).status, 'green', '全套那一輪(沒有略過)照舊綠')
  assert.equal(baseEvidenceVerdict({ skippable, skippedKeys: [], base: null }), null, '沒有略過就不需要證據')

  // readFullSuiteState:給了 mainSha 才照選法;選法讀不出 / mode 怪 → unreadable;mode = full → 照舊要全套(最嚴)
  const smallCi = yaml.stringify(doc)
  const transport = (method, path) => {
    if (path.startsWith('repos/o/r/actions/runs?')) return { ok: true, code: 200, text: JSON.stringify({ workflow_runs: [ciRun(1)] }) }
    if (/runs\/1\/jobs/.test(path)) return { ok: true, code: 200, text: JSON.stringify({ total_count: preRun.length, jobs: preRun }) }
    return { ok: false, code: 404, text: '' }
  }
  const read = (over = {}) => readFullSuiteState('o/r', head, 'ci.yml', { transport, readCiWorkflow: () => ({ ok: true, stdout: smallCi }), parseYaml: (t) => yaml.parse(t), mainSha: baseSha, selectPreMerge: () => ({ ok: true, mode: 'pre-merge', skip: { p: '改到的檔都不在它讀的範圍' }, baseSha }), readBase: () => baseGreen, ...over })
  assert.equal(read().status, 'green', read().detail)
  assert.equal(read({ selectPreMerge: () => ({ ok: true, mode: 'full', skip: {}, baseSha }) }).status, 'red', '選法說全套,那一輪卻略過還出現全套那個名字的綠 → 紅(兩邊的選法對不上)')
  assert.equal(read({ selectPreMerge: () => ({ ok: false, detail: '本機 HEAD 不是這個 head' }) }).status, 'unreadable', '選法讀不出 → 讀不到(不放行)')
  assert.equal(read({ selectPreMerge: () => ({ ok: true, mode: 'selective', skip: {}, baseSha }) }).status, 'unreadable', 'mode 不是 full / pre-merge → 讀不到')
  assert.equal(read({ selectPreMerge: () => ({ ok: true, mode: 'pre-merge', skip: { zzz: 'x' }, baseSha }) }).status, 'unreadable', '點名的 job 對不上名字 → 讀不到')
  assert.equal(read({ mainSha: null }).status, 'red', '沒給 mainSha = 照舊要全套(略過 + 全套那個名字 = 紅)')

  // readPreMergeSelection:本機 HEAD / 未提交 / 共同祖先 / 輸出讀不懂 → 讀不出;正常 → 照選法的 mode 與 skip
  const gitOk = (args) => ({ ok: true, stdout: args[0] === 'rev-parse' ? head : args[0] === 'merge-base' ? baseSha : '', stderr: '' })
  const scopeOut = (body) => () => ({ ok: true, stdout: JSON.stringify(body), stderr: '' })
  const sel = readPreMergeSelection(head, 'm'.repeat(40), { git: gitOk, scope: scopeOut({ mode: 'pre-merge', skip: { p: 'x' } }) })
  assert.deepEqual(sel, { ok: true, mode: 'pre-merge', skip: { p: 'x' }, baseSha, detail: null })
  let scopeArgs = null
  readPreMergeSelection(head, 'm'.repeat(40), { git: gitOk, scope: (args) => { scopeArgs = args; return { ok: true, stdout: '{"mode":"full","skip":{}}', stderr: '' } } })
  assert.deepEqual(scopeArgs, ['--scope', '--pre-merge', `--base=${baseSha}`, `--head=${head}`, '--json'], '選法只有一份:ci-steps-for-changes --scope --pre-merge,基準 = 共同祖先')
  assert.match(readPreMergeSelection(head, 'm'.repeat(40), { git: (a) => (a[0] === 'rev-parse' ? { ok: true, stdout: 'd'.repeat(40), stderr: '' } : gitOk(a)), scope: scopeOut({}) }).detail, /不是 cccccccccccc/)
  assert.match(readPreMergeSelection(head, 'm'.repeat(40), { git: (a) => (a[0] === 'diff' ? { ok: false, stdout: '', stderr: '' } : gitOk(a)), scope: scopeOut({}) }).detail, /未提交的改動/)
  assert.match(readPreMergeSelection(head, 'm'.repeat(40), { git: (a) => (a[0] === 'merge-base' ? { ok: false, stdout: '', stderr: 'fatal: bad object' } : gitOk(a)), scope: scopeOut({}) }).detail, /git fetch origin 之後重跑/)
  assert.equal(readPreMergeSelection(head, 'm'.repeat(40), { git: gitOk, scope: () => ({ ok: false, stdout: '', stderr: 'boom' }) }).ok, false, '選法跑失敗 → 讀不出')
  assert.equal(readPreMergeSelection(head, 'm'.repeat(40), { git: gitOk, scope: scopeOut({ mode: 'pre-merge', skip: [] }) }).ok, false, 'skip 不是物件 → 讀不出')

  // readBaseCiEvidence:只認 push 的 ci.yml、取最新那一筆;沒有 / 讀不到 → unreadable;在跑 → running
  const baseTransport = (runs, jobs = []) => (method, path) => path.includes('/jobs?') ? { ok: true, code: 200, text: JSON.stringify({ total_count: jobs.length, jobs }) } : { ok: true, code: 200, text: JSON.stringify({ workflow_runs: runs }) }
  const mainRun = (id, over = {}) => ({ id, path: '.github/workflows/ci.yml', event: 'push', head_sha: baseSha, status: 'completed', conclusion: 'success', created_at: `2026-12-15T0${id}:00:00Z`, ...over })
  assert.deepEqual(readBaseCiEvidence('o/r', baseSha, 'ci.yml', { transport: baseTransport([mainRun(1), mainRun(2)], [{ name: 'P (a)' }]) }), { status: 'read', sha: baseSha, runId: 2, jobs: [{ name: 'P (a)' }], detail: null })
  assert.equal(readBaseCiEvidence('o/r', baseSha, 'ci.yml', { transport: baseTransport([mainRun(1, { status: 'in_progress' })]) }).status, 'running')
  assert.equal(readBaseCiEvidence('o/r', baseSha, 'ci.yml', { transport: baseTransport([mainRun(1, { path: '.github/workflows/release.yml' })]) }).status, 'unreadable', '只有發布流程的 run → 沒有守護 main 的證據')
  assert.equal(readBaseCiEvidence('o/r', baseSha, 'ci.yml', { transport: () => ({ ok: false, code: 502, text: '' }) }).status, 'unreadable')
  assert.equal(readBaseCiEvidence('o/r', 'short', 'ci.yml', { transport: baseTransport([]) }).status, 'unreadable')
})

test('BL-578 合併後不等 main CI:只有「main 的樹 = PR head 的樹、head 含合併前的 main、合併前那一輪綠」才不等;發布後讀回 main 那一輪', () => {
  const tree = 'a'.repeat(40)
  const base = { mainSha: 'd'.repeat(40), mainTree: tree, mainParentSha: '3'.repeat(40), headSha: 'c'.repeat(40), headTree: tree, headContainsMainParent: true, preMerge: { status: 'green', detail: 'run 7:全套' } }
  assert.equal(mainCiWaitVerdict(base).wait, false, mainCiWaitVerdict(base).reason)
  assert.match(mainCiWaitVerdict(base).reason, /逐位元等於 PR head cccccccccccc 的 tree/)
  // 兩面:任一項不成立 → 照舊等
  const waits = [
    ['樹差一個字元', { headTree: `${'a'.repeat(39)}b` }],
    ['main 的 tree 讀不到', { mainTree: null }],
    ['head 的 tree 讀不到', { headTree: '' }],
    ['head 不含合併前的 main', { headContainsMainParent: false }],
    ['合併前的 main 讀不到', { mainParentSha: null }],
    ['合併前那一輪不是綠(只有依改動 / 沒有)', { preMerge: { status: 'missing', detail: '依改動略過 = 不是全套' } }],
    ['合併前那一輪紅', { preMerge: { status: 'red', detail: 'x' } }],
    ['合併前那一輪還在跑', { preMerge: { status: 'running', detail: 'x' } }],
    ['合併前那一輪讀不到', { preMerge: { status: 'unreadable', detail: 'x' } }],
    ['沒讀合併前那一輪', { preMerge: null }],
  ]
  for (const [why, over] of waits) assert.equal(mainCiWaitVerdict({ ...base, ...over }).wait, true, `${why} → 等`)
  // runner 真的消費判定:pending 時先問 mainCiWaitVerdict,不等才往下發布;發布後五步完成那一道讀回 main 那一輪(在跑 → 等、紅 → 重跑或停、讀不到 → 停)
  const publishBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'publish')"), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'readback' && incomplete.status.startsWith('session-folder-'))"))
  assert.match(publishBlock, /const mainCiWait = mainRollup === 'pending' \? readMainCiWait\(workflow, observation\) : null\n\s+if \(mainCiWait && !mainCiWait\.wait\) \{[\s\S]*?\} else if \(mainRollup === 'pending'\) \{[\s\S]*?sleep\(15_000\)\n\s+continue/)
  const doneBlock = ORCHESTRATOR_SOURCE.slice(ORCHESTRATOR_SOURCE.indexOf('if (!incomplete) {'), ORCHESTRATOR_SOURCE.indexOf("if (incomplete.id === 'pr-checks')"))
  assert.match(doneBlock, /const releaseMainCi = observation\.releaseMainCi[\s\S]*invariant\(releaseMainCi !== 'unreadable'[\s\S]*planProtectedMainCiRerun\(workflow, observation\.repository, sha\)[\s\S]*releaseMainCiRedVerdict\(protectedMainCiRows\(workflow, observation\.repository, sha\)[\s\S]*if \(verdict\.kind === 'incident'\) throw new Error\(verdict\.message\)[\s\S]*sleep\(15_000\)\n\s+continue/)
  // 必修 3 兩面:被取消 / 逾時 = 沒有裁決,不開 incident;有一列真的失敗 → incident;讀不到 → unreadable
  const row = (name, conclusion, bucket = conclusion === 'success' ? 'pass' : conclusion === 'cancelled' ? 'cancel' : 'fail') => ({ name, conclusion, bucket, state: 'COMPLETED' })
  assert.equal(releaseMainCiRedVerdict([row('Verify', 'success'), row('DataTable', 'cancelled')], { tag: 'v1', sha: 'a'.repeat(40) }).kind, 'no-verdict', '取消 → 沒有裁決')
  assert.equal(releaseMainCiRedVerdict([row('DataTable', 'timed_out', 'fail')]).kind, 'no-verdict', '逾時 → 沒有裁決')
  assert.doesNotMatch(releaseMainCiRedVerdict([row('DataTable', 'cancelled')]).message, /incident 處理/)
  assert.equal(releaseMainCiRedVerdict([row('DataTable', 'cancelled'), row('Verify', 'failure')]).kind, 'incident', '取消 + 一列真紅 → incident')
  assert.equal(releaseMainCiRedVerdict([row('Verify', 'failure')]).kind, 'incident', '真紅 → incident')
  assert.equal(releaseMainCiRedVerdict(null).kind, 'unreadable', '讀不到 → 停')
  assert.equal(releaseMainCiRedVerdict([]).kind, 'incident', '紅卻一列紅都讀不出 → 照紅處理(不當成沒有裁決)')
  assert.match(ORCHESTRATOR_SOURCE, /const releaseMainCiRows = release && releaseCommitSha \? protectedMainCiRows\(workflow, repository, releaseCommitSha\) : undefined/, 'collectLiveObservation 已發布就讀發布那個 commit 的 main CI')
  assert.match(ORCHESTRATOR_SOURCE, /readFullSuiteState\(repository, headSha, workflow\.automation\.ciWorkflow\.file, \{ mainSha: main\?\.sha \?\? null \}\)/, 'pr-checks 的合併前判定照相對 main 的選法')
})

// ── BL-837(2026-12-22):發版說明太長,release:status 要先講(建 Release 失敗時 npm 已經發布)
test('BL-837:發版說明放不放得進 GitHub Release —— 放得下印字數,縮到底還太長印 🔴,帳本讀不到不當成放得下', () => {
  const V = '9.9.10'
  const ledgerOf = (count, note) => ({ releases: { [V]: {
    changes: [], updated: Array.from({ length: count }, (_, i) => ({ id: `${V}/u${i}`, target: 'Bar', note, spec: 'src/x.spec.md「a」', paths: ['packages/design-system/src/components/Bar/bar.css'] })),
  } } })
  const fits = releaseNotesLengthState({ ledger: ledgerOf(3, '底色改了。'), version: V })
  assert.equal(fits.state, 'fits')
  assert.match(formatReleaseNotesLengthLine(fits)[0], /ⓘ 發版說明:\d+ 字元\(上限 \d+\)/)
  const long = releaseNotesLengthState({ ledger: ledgerOf(900, `${'畫面說明'.repeat(40)}。`), version: V })
  assert.equal(long.state, 'too-long')
  assert.match(formatReleaseNotesLengthLine(long)[0], /🔴 發版說明:發版說明太長/)
  const unreadable = releaseNotesLengthState({ ledger: null, version: V })
  assert.equal(unreadable.state, 'unreadable')
  assert.match(formatReleaseNotesLengthLine(unreadable)[0], /🔴 發版說明:讀不到/)
  assert.deepEqual(formatReleaseNotesLengthLine(null), [])
  const src = readFileSync(join(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  assert.match(src.slice(src.indexOf('function printReport(')), /formatReleaseNotesLengthLine\(report\.releaseNotesLength\)/, 'release:status 要印出來')
})

// ── BL-545(2026-12-16):產品在等的版本,發布前先給候選版、產品跑過才發 ───────────────────────────────────────────────
// 擁有者原話與分界在 release-workflow.json productCandidateVerification;判定 = productAwaitingForVersion + productCandidateCoverage(純函式)。
test('BL-545:這一版有沒有產品在等 —— 讀帳本明寫的 productAwaiting;產品回報只逼人寫明,不當成「有在等」', () => {
  const V = '9.9.9'
  const items = [{ id: 'BL-001', kind: 'consumer-report' }, { id: 'BL-002', kind: 'engineering' }, { id: 'BL-003', kind: 'user' }]
  const ledger = (section) => ({ releases: { '9.9.8': { changes: [] }, [V]: { changes: [], ...section } } })
  const state = (section, readItems = items) => productAwaitingForVersion({ ledger: ledger(section), version: V, items: readItems })
  const awaited = state({ productAwaiting: [{ repository: 'ajenchen/workspace', ref: 'TT 2026-12-15 交接第 1 點', waitsFor: ['BL-003'] }] })
  assert.equal(awaited.state, 'awaited', awaited.reason)
  assert.deepEqual(awaited.consumers.map((item) => item.repository), ['ajenchen/workspace'])
  // 有在等的不是產品回報(擁有者直接要的,kind = user)→ 照樣有在等(推的會漏這一格)
  assert.equal(state({ noVisibleChange: [{ backlog: ['BL-003'], reason: '只改內部工具。' }], productAwaiting: [{ repository: 'ajenchen/workspace', ref: 'x' }] }).state, 'awaited')
  assert.equal(state({ productAwaiting: [{ none: '產品已自己繞過,下一次才用得到。' }], updated: [{ backlog: ['BL-001'] }] }).state, 'declared-none', '明寫沒有 → 不要求,即使登記了產品回報')
  assert.equal(state({ updated: [{ backlog: ['BL-002'] }] }).state, 'not-awaited', '沒寫、也沒有產品回報 → 不要求')
  assert.equal(state({}).state, 'not-awaited', '沒有任何待辦編號 → 不要求')
  const undeclared = state({ updated: [{ backlog: ['BL-002', 'BL-001'] }] })
  assert.equal(undeclared.state, 'undeclared', '登記了產品回報卻沒寫 → 停下要人寫明(沒寫 ≠ 沒有)')
  assert.deepEqual(undeclared.consumerReports, ['BL-001'])
  assert.equal(state({ errata: [{ supersedes: '9.9.8/Foo', backlog: ['BL-001'] }] }).state, 'not-awaited', 'errata 補登的是更早那一節,不算這一版的產品回報')
  assert.equal(state({ updated: [{ backlog: ['BL-001'] }] }, null).state, 'unreadable', '待辦正本讀不到 → 判不出,停(讀不到 ≠ 沒有)')
  assert.equal(productAwaitingForVersion({ ledger: null, version: V, items }).state, 'unreadable')
  assert.equal(productAwaitingForVersion({ ledger: ledger({}), version: '9.9.10', items }).state, 'not-awaited', '這一版還沒有節 = 沒寫、也沒有編號')
  for (const [label, list] of [
    ['空陣列', []], ['不是陣列', { repository: 'a/b', ref: 'x' }], ['none 與有在等混寫', [{ none: '理由' }, { repository: 'a/b', ref: 'x' }]],
    ['none 空理由', [{ none: '  ' }]], ['repository 不是 owner/repo', [{ repository: 'workspace', ref: 'x' }]], ['缺 ref', [{ repository: 'a/b' }]],
    ['重複的產品', [{ repository: 'a/b', ref: 'x' }, { repository: 'a/b', ref: 'y' }]], ['多出欄位', [{ repository: 'a/b', ref: 'x', merge: true }]],
    ['waitsFor 不是待辦編號', [{ repository: 'a/b', ref: 'x', waitsFor: ['TASK-1'] }]],
  ]) {
    assert.ok(productAwaitingProblems(list, 'productAwaiting').length > 0, `形狀錯要紅:${label}`)
    assert.equal(state({ productAwaiting: list }).state, 'invalid', `形狀錯 → invalid(停):${label}`)
  }
  assert.deepEqual(productAwaitingProblems([{ repository: 'ajenchen/workspace', ref: 'x', waitsFor: ['BL-541'] }], 'p'), [])
  assert.deepEqual(productAwaitingProblems([{ none: '理由。' }], 'p'), [])
  // 真帳本:每一節的 productAwaiting(有寫的)形狀都對(帳本形狀閘 ledgerShapeProblems 也驗同一支)
  const real = readJson(resolve(ROOT, 'packages/design-system/ds-changes.json'))
  for (const [version, section] of Object.entries(real.releases)) {
    if (section.productAwaiting !== undefined) assert.deepEqual(productAwaitingProblems(section.productAwaiting, version), [], version)
  }
})

test('BL-545:四個對照組 —— 產品在等 + 沒收據停 / 收據對得上過 / 收據綁別的內容停 / 沒產品在等不要求(真 tag 的出貨內容指紋)', () => {
  const tagCommit = (version) => {
    const read = spawnSync('git', ['rev-parse', `refs/tags/v${version}^{commit}`], { cwd: ROOT, encoding: 'utf8' })
    assert.equal(read.status, 0, `本機讀不到 tag v${version}(CI 的 verify-static 是 fetch-depth: 0;本機先 git fetch origin --tags)`)
    return read.stdout.trim()
  }
  const older = tagCommit('0.1.0-beta.161')
  const newer = tagCommit('0.1.0-beta.162')
  const newerDigest = releaseContentDigest(newer)
  assert.match(newerDigest || '', /^[0-9a-f]{64}$/, '量具拿得到資料(M32):真 tag 的出貨內容指紋算得出來')
  const consumer = 'ajenchen/workspace'
  const awaiting = { state: 'awaited', consumers: [{ repository: consumer, ref: 'TT 2026-12-15 交接第 1 點' }], reason: '寫了在等' }
  const policy = workflow.productCandidateVerification
  const ciRun = (headSha) => ({ id: 49481062699, path: `.github/workflows/${workflow.automation.ciWorkflow.file}`, event: 'pull_request', head_sha: headSha, html_url: 'https://github.com/ajenchen/design-system/actions/runs/49481062699' })
  const artifacts = { artifacts: [{ id: 1, name: policy.candidateArtifact, expired: false, digest: 'sha256:' + 'e'.repeat(64) }] }
  const sha512 = ['ceb1c378' + '0'.repeat(115) + 'abe99']
  const pass = Object.fromEntries(MODE_IDS.map((mode) => [mode, 'pass']))
  const dir = mkdtempSync(join(tmpdir(), 'bl545-'))
  const previous = process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
  process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = dir
  try {
    // (1) 產品在等 + 沒有收據 → 停
    const none = productCandidateCoverage({ awaiting, receipts: readProductCandidateReceipts(workflow), currentDigest: newerDigest })
    assert.equal(none.stop, true)
    assert.match(none.reason, /沒有候選驗證收據/)
    // (2) 收據綁的候選就是要發的內容 → 過(走真的寫入 → 讀回)
    writeProductCandidateReceipt({ workflow, version: '0.1.0-beta.162', consumer, ciRun: ciRun(newer), artifacts, sha512, results: pass, ref: 'workspace PR 留言' })
    const matched = productCandidateCoverage({ awaiting, receipts: readProductCandidateReceipts(workflow), currentDigest: newerDigest })
    assert.equal(matched.stop, false, matched.reason)
    assert.equal(matched.state, 'verified')
    // (3) 收據綁的是別的內容(候選之後又改了會出貨的檔)→ 停,指名要重給候選
    writeProductCandidateReceipt({ workflow, version: '0.1.0-beta.162', consumer, ciRun: ciRun(older), artifacts, sha512, results: pass, ref: 'workspace PR 留言' })
    const stale = productCandidateCoverage({ awaiting, receipts: readProductCandidateReceipts(workflow), currentDigest: newerDigest })
    assert.equal(stale.stop, true)
    assert.match(stale.reason, /與要發的內容不同/)
    // (4) 沒有產品在等 → 不要求(收據有沒有都不看)
    for (const quiet of [{ state: 'not-awaited', reason: 'x' }, { state: 'declared-none', reason: 'y' }]) {
      const verdict = productCandidateCoverage({ awaiting: quiet, receipts: [], currentDigest: null })
      assert.deepEqual([verdict.required, verdict.stop], [false, false], quiet.state)
    }
    for (const blocked of ['undeclared', 'invalid', 'unreadable']) {
      assert.equal(productCandidateCoverage({ awaiting: { state: blocked, reason: blocked } }).stop, true, `${blocked} → 停`)
    }
  } finally {
    if (previous === undefined) delete process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
    else process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = previous
    rmSync(dir, { recursive: true, force: true })
  }
  // 收據本身的每一種缺:任何一格沒過 / 缺格 / 退場的格 / 算法換了 / 算不出要發的內容 → 停
  const good = { schemaVersion: 1, consumer, candidate: { runId: 1, headSha: 'a'.repeat(40), artifact: 'release-candidate', sha512, releaseContentDigest: 'd'.repeat(64), releaseContentDigestAlgorithm: 'npm-files-or-preview-v1' }, results: pass, ref: 'x' }
  assert.deepEqual(productCandidateReceiptProblems(good, { currentDigest: 'd'.repeat(64) }), [])
  const broken = (patch, current = 'd'.repeat(64)) => productCandidateReceiptProblems(structuredClone({ ...good, ...patch(structuredClone(good)) }), { currentDigest: current })
  assert.ok(broken((r) => ({ results: { ...r.results, [MODE_IDS[0]]: 'fail' } })).some((p) => p.includes('沒過')))
  assert.ok(broken((r) => ({ results: { [MODE_IDS[0]]: 'pass' } })).some((p) => p.includes(`缺 ${MODE_IDS[1]}`)))
  assert.ok(broken((r) => ({ results: { ...r.results, 'https-auth': 'pass' } })).some((p) => p.includes('不是現行的驗證格')))
  assert.ok(broken((r) => ({ candidate: { ...r.candidate, releaseContentDigestAlgorithm: 'old' } })).some((p) => p.includes('算法')))
  assert.ok(broken(() => ({}), null).some((p) => p.includes('算不出')))
  assert.ok(broken((r) => ({ candidate: { ...r.candidate, sha512: [] } })).some((p) => p.includes('sha512')))
  assert.ok(broken(() => ({ ref: '' })).some((p) => p.includes('出處')))
})

test('BL-545:release:candidate 寫收據前驗候選來源;參數形狀;sha512 收 npm integrity', () => {
  const policy = workflow.productCandidateVerification
  const base = {
    workflow, version: '9.9.9', consumer: 'ajenchen/workspace', ref: 'x', sha512: ['a'.repeat(128)],
    results: Object.fromEntries(MODE_IDS.map((mode) => [mode, 'pass'])),
    ciRun: { id: 7, path: `.github/workflows/${workflow.automation.ciWorkflow.file}`, event: 'pull_request', head_sha: 'b'.repeat(40) },
    artifacts: { artifacts: [{ name: policy.candidateArtifact, expired: false }] },
    digestFor: () => 'c'.repeat(64),
  }
  const dir = mkdtempSync(join(tmpdir(), 'bl545-write-'))
  const previous = process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
  process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = dir
  try {
    for (const [label, patch, message] of [
      ['不是 CI workflow 的 run', { ciRun: { ...base.ciRun, path: '.github/workflows/release.yml' } }, /不是 \.github\/workflows\//],
      ['不是 PR 那一輪', { ciRun: { ...base.ciRun, event: 'push' } }, /pull_request/],
      ['沒有 release-candidate', { artifacts: { artifacts: [] } }, /沒有名為 release-candidate/],
      ['artifact 過期', { artifacts: { artifacts: [{ name: policy.candidateArtifact, expired: true }] } }, /已過期/],
      ['退場的格', { results: { 'https-auth': 'pass', 'http-closed': 'pass' } }, /退場的驗證格,改寫成 https-open/],
      ['缺格', { results: { 'http-closed': 'pass' } }, /缺 https-open/],
      ['結果不是 pass/fail', { results: { 'https-open': 'ok', 'http-closed': 'pass' } }, /只有 pass \/ fail/],
      ['沒出處', { ref: ' ' }, /--ref/],
      ['sha512 壞', { sha512: ['abc'] }, /--sha512/],
      ['consumer 不是 owner/repo', { consumer: 'workspace' }, /--consumer/],
      ['算不出候選的出貨內容指紋', { digestFor: () => null }, /算不出候選 commit/],
    ]) assert.throws(() => writeProductCandidateReceipt({ ...base, ...patch }), message, label)
    assert.deepEqual(readdirSync(dir), [], '驗不過的一份都不寫')
    const fail = writeProductCandidateReceipt({ ...base, results: { 'https-open': 'pass', 'http-closed': 'fail' } })
    assert.equal(fail.results['http-closed'], 'fail', '沒過照實記')
    assert.equal(productCandidateCoverage({ awaiting: { state: 'awaited', consumers: [{ repository: 'ajenchen/workspace', ref: 'x' }] }, receipts: readProductCandidateReceipts(workflow), currentDigest: 'c'.repeat(64) }).stop, true, '記了沒過 → 合併前照樣擋')
  } finally {
    if (previous === undefined) delete process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
    else process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = previous
    rmSync(dir, { recursive: true, force: true })
  }
  // 0.1.0-beta.166 在 npm 上的 integrity(實測)→ 十六進位前後段對得上量到的 07a9195c…1600b
  const hex = normalizeSha512('sha512-B6kZXPo8YRac3J0ROqZDpSS/Rt3EWme7ofmmP3ifKP0L0QWy8liGXzcSARJrb4x3PJvVazfh864eXeHJDRFgCw==')
  assert.ok(hex?.startsWith('07a9195c') && hex.endsWith('1600b') && hex.length === 128, hex)
  assert.equal(normalizeSha512('A'.repeat(128)), 'a'.repeat(128))
  assert.equal(normalizeSha512('sha256-abc'), null)
  const parsed = parseCandidateFlags(['--run', '49481062699', '--sha512', 'a'.repeat(128), '--result', 'https-open=pass', '--result', 'http-closed=fail', '--ref', 'PR 留言', '--consumer', 'ajenchen/workspace'])
  assert.deepEqual(parsed, { command: 'candidate', runId: 49481062699, sha512: ['a'.repeat(128)], results: { 'https-open': 'pass', 'http-closed': 'fail' }, ref: 'PR 留言', consumer: 'ajenchen/workspace' })
  assert.throws(() => parseCandidateFlags(['--sha512', 'x']), /--run/)
  assert.throws(() => parseCandidateFlags(['--run', 'abc']), /要是數字/)
  assert.throws(() => parseCandidateFlags(['--run', '1', '--result', 'https-open=pass', '--result', 'https-open=fail']), /給了兩次/)
  assert.throws(() => parseCandidateFlags(['--run', '1', '--artifact', 'x']), /不認得/)
  // 候選的 artifact 名與 CI 打包那一步上傳的名字對得上(改一邊另一邊要跟著改)
  const ci = yaml.parse(readFileSync(resolve(ROOT, '.github/workflows', workflow.automation.ciWorkflow.file), 'utf8'))
  const upload = ci.jobs['pack-release-candidate'].steps.find((step) => `${step.uses || ''}`.startsWith('actions/upload-artifact@'))
  assert.equal(upload?.with?.name, policy.candidateArtifact)
  assert.ok(Object.values(ci.on ?? {}).length && Object.hasOwn(ci.on, policy.candidateEvent), `CI workflow 要在 ${policy.candidateEvent} 跑(候選取 PR 那一輪)`)
  assert.equal(policy.receiptDir.startsWith('.git/governance-runtime/'), true)
  assert.equal(policy.resultModes, 'scripts/lib/registry-install-verification.mjs#MODE_IDS')
})

test('BL-545:只是合併那一步的停點 —— 同意之後才判;停點拿掉就不擋;runner 停在 AWAITING_PRODUCT_CANDIDATE_VERIFICATION 不合併', () => {
  const observation = {
    repository: workflow.automation.repository,
    branch: 'codex/release-gates',
    version: '1.2.4',
    headSha: 'a'.repeat(40),
    versionBump: classifyVersionBump({ version: '1.2.4', publishedState: false }),
    pullRequest: { state: 'OPEN', headRefOid: 'a'.repeat(40), requiredChecks: [{ bucket: 'pass', state: 'SUCCESS' }], statusCheckRollup: [] },
    release: null,
    publishRun: null,
    npmPackages: workflow.automation.packages.map(name => ({ name, exactVersion: false })),
    consumers: workflow.automation.consumers.map(target => ({ ...target, exactVersion: false })),
    releaseConsent: { headSha: 'a'.repeat(40), quote: '發版', source: 'user-prompt-hook' },
  }
  const merge = (patch, flow = workflow) => buildFiveStepStatus(flow, { ...observation, ...patch }).find(step => step.id === 'merge').status
  assert.equal(merge({ productCandidate: { required: true, stop: true } }), 'awaiting-product-verification')
  assert.equal(merge({ productCandidate: { required: true, stop: false } }), 'pending')
  assert.equal(merge({ productCandidate: { required: false, stop: false } }), 'pending', '沒有產品在等 → 不擋')
  assert.equal(merge({ productCandidate: null }), 'pending')
  assert.equal(merge({ releaseConsent: null, productCandidate: { required: true, stop: true } }), 'awaiting-consent', '同意先判(user 的閘在前)')
  const withoutStop = structuredClone(workflow)
  withoutStop.steps.find(step => step.id === 'merge').stops = ['defense-escalation-untracked']
  assert.equal(merge({ productCandidate: { required: true, stop: true } }, withoutStop), 'pending', '機器正本沒登記這個停點 → 不擋')
  assert.equal(PRODUCT_CANDIDATE_MERGE_STOP, 'product-verification-missing')
  // 設定層:登記了停點卻沒寫齊設定 → validateReleaseWorkflow 擋(兩面)
  const withoutPolicy = structuredClone(workflow)
  withoutPolicy.productCandidateVerification.binding = 'tarball-sha512'
  assert.throws(() => validateReleaseWorkflow(withoutPolicy), /productCandidateVerification/)
  assert.equal(validateReleaseWorkflow(structuredClone(workflow)).productCandidateVerification.mergeStop, PRODUCT_CANDIDATE_MERGE_STOP)
  // runner:awaiting-product-verification → 印單行代號並 return report,在 gh pr merge 之前
  const src = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
  const runnerBlock = src.slice(src.indexOf('export function executeAutomaticRelease('), src.indexOf('function main('))
  const mergeBlock = runnerBlock.slice(runnerBlock.indexOf("if (incomplete.id === 'merge')"), runnerBlock.indexOf("'pr', 'merge'"))
  const stopAt = mergeBlock.indexOf("if (incomplete.status === 'awaiting-product-verification') {")
  assert.ok(stopAt >= 0, '合併前要有 awaiting-product-verification 的停點')
  const stopBody = mergeBlock.slice(stopAt, mergeBlock.indexOf('\n      }\n', stopAt) + 8)
  assert.match(stopBody, /status: 'AWAITING_PRODUCT_CANDIDATE_VERIFICATION'[\s\S]*\n\s+return report\n\s+\}$/, '停點要印 AWAITING_PRODUCT_CANDIDATE_VERIFICATION 並 return report(不往下合併)')
  const reportBlock = src.slice(src.indexOf('function printReport('), src.indexOf('function waitForRun('))
  assert.match(reportBlock, /report\.productCandidate = observation\.productCandidate \?\? null/)
  assert.match(reportBlock, /formatProductCandidateLines\(observation\.productCandidate\)/)
  const observeBlock = src.slice(src.indexOf('export function collectLiveObservation('), src.indexOf('function printReport('))
  assert.match(observeBlock, /readProductCandidateState\(workflow, \{ version, headSha: pullRequest\?\.headRefOid \|\| headSha \}\)/, '判定綁要發的那一版(PR head)')
  // release:status 印的行:不要求 = ⓘ;過 = ✓;缺 = 🔔 + 怎麼補;沒寫明 / 形狀錯 / 讀不到 = 🔴
  assert.match(formatProductCandidateLines({ required: false, reason: 'x' })[0], /ⓘ 產品候選驗證:不要求/)
  assert.match(formatProductCandidateLines({ required: true, stop: false, state: 'verified', reason: 'ok' })[0], /✓ 產品候選驗證/)
  const missing = formatProductCandidateLines({ required: true, stop: true, state: 'unverified', consumers: [{ repository: 'ajenchen/workspace', ref: 'x', problems: ['沒有候選驗證收據'] }] })
  assert.match(missing[0], /🔔/)
  assert.ok(missing.some(line => line.includes('npm run release:candidate') && MODE_IDS.every(mode => line.includes(`${mode}=pass`))))
  assert.match(formatProductCandidateLines({ required: true, stop: true, state: 'undeclared', consumerReports: ['BL-541'], reason: 'r' }).join('\n'), /🔴[\s\S]*productAwaiting[\s\S]*"BL-541"/)
  assert.match(formatProductCandidateLines({ required: true, stop: true, state: 'unreadable', reason: '讀不到' })[0], /🔴/)
  const scripts = readJson(resolve(ROOT, 'package.json')).scripts
  assert.equal(scripts['release:candidate'], 'node scripts/tools/release-orchestrator.mjs candidate')
})

test('G-30 (2):release:candidate --record 讀產品自己的執行紀錄;沒附照實記成手打,release:status 印「沒收到」', () => {
  const policy = workflow.productCandidateVerification
  const rows = MODE_IDS.flatMap((mode) => ['fresh', 'upgrade'].map((round) => ({ cell: `${mode}/${round}`, result: 'green', failures: 0, checks: 3 })))
  const record = (list) => `✓ 全過\nREGISTRY-INSTALL-RESULT ${JSON.stringify(list)}\n`
  const base = {
    workflow, version: '9.9.9', consumer: 'ajenchen/workspace', ref: 'PR 留言', sha512: ['a'.repeat(128)],
    ciRun: { id: 7, path: `.github/workflows/${workflow.automation.ciWorkflow.file}`, event: 'pull_request', head_sha: 'b'.repeat(40) },
    artifacts: { artifacts: [{ name: policy.candidateArtifact, expired: false }] },
    digestFor: () => 'c'.repeat(64),
  }
  const dir = mkdtempSync(join(tmpdir(), 'g30-record-'))
  const previous = process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
  process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = dir
  try {
    for (const [label, patch, message] of [
      ['紀錄讀不懂', { records: ['沒有那一行'] }, /--record 產品的執行紀錄讀不懂/],
      ['紀錄裡有 skipped', { records: [record(rows.map((row, index) => (index === 1 ? { ...row, result: 'skipped', why: '--first-release' } : row)))] }, /沒量到的格/],
      ['儀器失效', { records: [record([{ cell: 'all', result: 'instrument', why: '缺 --candidate' }])] }, /沒量到的格[\s\S]*儀器失效/],
      ['手打的 --result 與紀錄不一致', { records: [record(rows)], results: { [MODE_IDS[0]]: 'fail' } }, /與產品的執行紀錄\(pass\)不一致/],
    ]) assert.throws(() => writeProductCandidateReceipt({ ...base, ...patch }), message, label)
    assert.deepEqual(readdirSync(dir), [], '收不下的一份都不寫')
    const fromRecord = writeProductCandidateReceipt({ ...base, records: [record(rows)] })
    assert.equal(fromRecord.source, 'product-record')
    assert.deepEqual(fromRecord.results, Object.fromEntries(MODE_IDS.map((mode) => [mode, 'pass'])), '結果由紀錄現算,不用手打 --result')
    assert.equal(fromRecord.record.sha256[0], createHash('sha256').update(record(rows)).digest('hex'), '收據綁紀錄原文的 sha256')
    const red = writeProductCandidateReceipt({ ...base, records: [record(rows.map((row) => (row.cell === `${MODE_IDS[1]}/upgrade` ? { ...row, result: 'red' } : row)))] })
    assert.equal(red.results[MODE_IDS[1]], 'fail', '紀錄裡紅照實記 fail')
    const typed = writeProductCandidateReceipt({ ...base, results: Object.fromEntries(MODE_IDS.map((mode) => [mode, 'pass'])) })
    assert.equal(typed.source, 'manual-agent', '對照組:沒附紀錄 = 照回報手打')
    assert.equal(typed.record, undefined)
    const awaiting = { state: 'awaited', consumers: [{ repository: 'ajenchen/workspace', ref: 'x' }] }
    const coverTyped = productCandidateCoverage({ awaiting, receipts: [typed], currentDigest: 'c'.repeat(64) })
    assert.equal(coverTyped.stop, false, '沒附紀錄照舊不擋合併(計畫:通道、解析、「沒收到」照實印先交)')
    assert.equal(coverTyped.consumers[0].productRecord, 'not-received')
    const linesTyped = formatProductCandidateLines(coverTyped).join('\n')
    assert.match(linesTyped, /產品自己的執行紀錄:沒收到/)
    const coverRecord = productCandidateCoverage({ awaiting, receipts: [fromRecord], currentDigest: 'c'.repeat(64) })
    assert.equal(coverRecord.consumers[0].productRecord, 'received')
    assert.doesNotMatch(formatProductCandidateLines(coverRecord).join('\n'), /沒收到/, '對照組:附了紀錄就不印沒收到')
    const none = formatProductCandidateLines(productCandidateCoverage({ awaiting, receipts: [], currentDigest: 'c'.repeat(64) })).join('\n')
    assert.match(none, /--record <產品附回的 verify-registry-install 輸出檔>/, '要附什麼的那一行先叫產品附執行紀錄')
  } finally {
    if (previous === undefined) delete process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR
    else process.env.GOVERNANCE_PRODUCT_CANDIDATE_DIR = previous
    rmSync(dir, { recursive: true, force: true })
  }
  assert.deepEqual(parseCandidateFlags(['--run', '1', '--record', 'a.log', '--record', 'b.log']).records, ['a.log', 'b.log'])
  assert.equal(Object.hasOwn(parseCandidateFlags(['--run', '1']), 'records'), false, '沒給 --record 就沒有這個鍵')
})

// ── 已合併:先發布、先送到 consumer,再讀報表裡讀 GitHub 最多的那一段 ────────────────────────────────────────────
// 真的把 release:auto 跑到底(--no-wait),只換掉 curl:PATH 最前面放一支假的,不連網路,每個請求依序記一行。
// 在 temp 裡的複本跑(HEAD + 工作樹現在的發版工具),不寫這個 repo 的帳本或同意收據。
const FAKE_CURL = `#!/usr/bin/env node
const { appendFileSync, writeFileSync, readFileSync } = require('node:fs')
const scene = JSON.parse(readFileSync(process.env.FAKE_SCENE, 'utf8'))
const args = process.argv.slice(2)
const after = flag => args[args.indexOf(flag) + 1]
const method = args.includes('-X') ? after('-X') : 'GET'
const urls = args.filter(arg => /^https?:/.test(arg)).map(url => url.replace('https://api.github.com/', ''))
appendFileSync(process.env.FAKE_LOG, urls.map(url => method + ' ' + url + '\\n').join(''))
const pull = { number: 7, state: scene.merged ? 'closed' : 'open', merged: scene.merged, merged_at: scene.merged ? '2026-12-30T00:00:00Z' : null, draft: scene.draft === true,
  mergeable: true, mergeable_state: 'clean', html_url: '', title: 'x', body: '', commits: 1, head: { sha: scene.head, ref: 'claude/x' }, base: { ref: 'main', sha: scene.main } }
const run = { id: 5, name: 'CI', path: '.github/workflows/ci.yml', head_sha: scene.head, head_branch: 'claude/x', event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 1, created_at: '2026-12-30T00:00:00Z' }
const template = 'ajenchen/ds-product-template'
const consumerPull = { number: 9, commits: 1, state: 'open', merged_at: null, draft: false, html_url: '', title: 'chore: mirror design system v' + scene.version, body: 'at ' + scene.main,
  head: { sha: 'e'.repeat(40), ref: 'automation/release-v' + scene.version }, base: { ref: 'main', sha: 'd'.repeat(40) } }
const consumerRun = { id: 6, name: 'Audit', path: scene.templateWorkflow, head_sha: 'e'.repeat(40), event: 'pull_request', status: 'completed', conclusion: scene.templateChecks }
const freshRun = scene.freshConsumer === 'none' || scene.freshConsumer === 'unreadable' ? [] : [{ id: 8, display_title: 'Verify published consumer ' + scene.version, event: 'repository_dispatch',
  head_branch: 'main', head_sha: scene.main, html_url: '', created_at: '2026-12-30T00:00:00Z', status: scene.freshConsumer === 'running' ? 'in_progress' : 'completed', conclusion: scene.freshConsumer === 'running' ? null : scene.freshConsumer }]
const answer = url => {
  if (url.includes('registry.npmjs.org')) return [200, { version: scene.npm ? scene.version : 'x' }]
  if (method !== 'GET') return [201, { merged: true, sha: 'c'.repeat(40) }]
  if (scene.released && url.includes('design-system/releases/tags/v' + scene.version)) return [200, { tag_name: 'v' + scene.version, draft: false, immutable: true, prerelease: true, published_at: '2026-12-30T00:00:00Z', html_url: '' }]
  if (scene.released && url.includes('design-system/git/ref/tags/')) return [200, { object: { type: 'commit', sha: scene.main } }]
  if (url.includes('/workflows/verify-published-consumer.yml/runs')) return scene.freshConsumer === 'unreadable' ? [400, {}] : [200, { workflow_runs: freshRun }]
  if (scene.released && url.includes('ajenchen/workspace/pulls?')) return [200, []]
  if (scene.released && url.includes(template)) {
    if (url.includes('/pulls?')) return [200, [consumerPull]]
    if (url.includes('/pulls/9/commits')) return [200, [{ sha: 'e'.repeat(40), commit: { message: 'x' } }]]
    if (url.includes('/pulls/9')) return [200, consumerPull]
    if (url.includes('/rules/branches/')) return [200, [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'Verify consumer' }] } }]]
    if (url.includes('/check-runs')) return [200, { total_count: 1, check_runs: [{ id: 61, name: 'Verify consumer', head_sha: 'e'.repeat(40), status: 'completed', conclusion: scene.templateChecks,
      details_url: 'https://github.com/' + template + '/actions/runs/6/job/1', app: { id: scene.integration.id, slug: scene.integration.slug, name: 'GitHub Actions' } }] }]
    if (url.includes('/actions/runs/6')) return [200, consumerRun]
  }
  if (url.includes('/commits/main')) return [200, { sha: scene.main, commit: { tree: { sha: scene.mainTree } }, parents: [] }]
  if (url.includes('design-system/pulls?')) return [200, [pull]]
  if (url.includes('design-system/pulls/7')) return [200, pull]
  if (url.includes('/rules/branches/')) return [200, [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'Verify' }] } }]]
  if (url.includes('/check-runs')) return [200, { total_count: 1, check_runs: [{ name: 'Verify', status: 'completed', conclusion: scene.checks, app: { name: 'GitHub Actions' } }] }]
  if (url.includes('/releases/tags/v' + scene.version)) return [404, { message: 'Not Found' }]
  if (url.includes('/releases/tags/')) return [200, { tag_name: 'x', draft: false, immutable: true }]
  if (url.includes('/git/ref/tags/')) return [404, { message: 'Not Found' }]
  if (url.includes('immutable-releases')) return [200, { enabled: true }]
  if (url.endsWith('/actions/workflows/ci.yml/runs?event=pull_request&per_page=100')) return [200, { workflow_runs: [] }]
  if (url.includes('/actions/workflows/release.yml/runs')) return [200, { workflow_runs: [] }]
  if (url.includes('/actions/workflows/ci.yml/runs?head_sha=')) return scene.mainCi === 'unreadable' ? [404, {}] : [200, { workflow_runs: [{ ...run, event: 'push', head_branch: 'main', conclusion: scene.mainCi }] }]
  if (/actions\\/runs\\?head_sha=/.test(url)) return [200, scene.fullSuiteMissing ? { total_count: 0, workflow_runs: [] } : { total_count: 1, workflow_runs: [run] }]
  if (url.includes('/actions/runs/5/jobs')) {
    const page = Number(/[?&]page=(\\d+)/.exec(url)?.[1] || 1), size = Number(/per_page=(\\d+)/.exec(url)?.[1] || 30)
    return [200, { total_count: scene.jobs.length, jobs: scene.jobs.slice((page - 1) * size, page * size).map((name, index) => ({ id: page * 1000 + index, run_id: 5, run_attempt: 1, head_sha: scene.head, name, status: 'completed', conclusion: 'success', steps: [] })) }]
  }
  if (url.includes('/contents/package-lock.json')) return [200, { packages: { 'node_modules/@qijenchen/design-system': { version: scene.previous } } }]
  if (/contents\\/packages\\/[a-z-]+\\/package\\.json/.test(url)) return [200, { encoding: 'base64', content: Buffer.from(JSON.stringify({ version: scene.version })).toString('base64') }]
  if (/^repos\\/[^/]+\\/[^/?]+$/.test(url)) return [200, { full_name: url.slice(6) }]
  return [404, { message: 'Not Found' }]
}
if (args.includes('--parallel')) {
  const files = args.flatMap((arg, index) => (arg === '-o' ? [args[index + 1]] : []))
  urls.forEach((url, index) => { const [code, body] = answer(url); writeFileSync(files[index], JSON.stringify(body)); process.stdout.write(index + ' ' + code + ' |5000\\n') })
} else {
  const [code, body] = answer(urls[0])
  process.stdout.write(JSON.stringify(body) + (args.includes('-w') ? after('-w').replaceAll('\\\\n', '\\n').replace('%{http_code}', code) : ''))
}
`
const ORCHESTRATOR = 'scripts/tools/release-orchestrator.mjs'
const PUSH_CHECK_FILES = ['scripts/tools/public-push-check.mjs', 'scripts/tools/release-self-audit.mjs', 'scripts/lib/defense-health.mjs', 'scripts/lib/settled-github-reads.mjs', 'scripts/lib/check-placement.mjs']
const isWrite = line => !line.startsWith('GET ')
const isReportHealth = line => /event=schedule|event=workflow_run/.test(line)

/**
 * 每一份都改的:假 GitHub 沒答的查詢 = 讀不到,發版工具照規則隔 5 秒再讀,這裡只把那 5 秒縮成 1 毫秒(每份省 10 秒空等)。
 * 讀幾次、讀不到停在哪都不變;真的等多久由 retryUnreadable 那一條測試守。
 */
const NO_IDLE = ['export const GH_READ_WAIT_MS = 5000\n', 'export const GH_READ_WAIT_MS = 1\n']
/**
 * 兩段跟「先做哪一步、停在哪」無關、每份答案又都一樣的本機計算,只留 REAL 那幾個情境的原樣那一份照跑真的,其餘換成固定答案:
 *   - 掃整個 repo 的資訊架構(約 4 秒)→ 讀不到(照舊是一項沒人點名的發現,停點照停)
 *   - 合併前那一輪要跑哪些 job(約 9 秒;main 就是這個 head,沒有改動)→ 一個都不准略過(比真的那份嚴:每個 job 都要有綠)
 */
const FIXED = [
  ['      readRepositoryIa: () => readRepositoryIaViaGate(ROOT),\n', "      readRepositoryIa: () => ({ error: '測試沒有掃' }),\n"],
  ["scope = (args) => run(process.execPath, ['scripts/gates/static/ci-steps-for-changes.mjs', ...args], { allowFailure: true })", `scope = () => ({ ok: true, stdout: '{"mode":"pre-merge","skip":{}}', stderr: '' })`],
]
const REAL = new Set(['merged', 'json', 'stopped', 'pushReady', 'notify'])

const FIRST_RED_CALL = "['scripts/gates/static/ci-steps-for-changes.mjs', '--merge-point', '--cheap-static', '--run']"
const FIRST_RED_FAKE = `['-e', "require('node:fs').appendFileSync(process.env.FAKE_LOG, 'FIRST-RED\\\\n')"]`

/** 一個情境 = 一份複本。edits = [[原文, 換成], …] 改複本裡的發版工具(原文必須剛好出現一次);回 { code, out, requests }。 */
async function playRelease(base, name, scene, edits = []) {
  const dir = join(base, name)
  const repo = join(dir, 'repo')
  mkdirSync(join(dir, 'bin'), { recursive: true })
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  // 物件借用 ROOT 的(--shared),不各帶一整包;而且關掉 git 的自動整理 —— 包數超過 50 時,複本裡一次 commit 就會在背景重打整庫
  //(每份吃 1.8 GB、測試結束也不停,六份同時跑把 16 GB 用滿)
  const shallow = execFileSync('git', ['-C', ROOT, 'rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() === 'true'
  execFileSync('git', ['clone', '-q', '--no-tags', '--shared', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', ROOT, repo], { stdio: ['ignore', 'ignore', 'pipe'] })
  git('checkout', '-q', '-B', 'claude/x')
  symlinkSync(join(ROOT, 'node_modules'), join(repo, 'node_modules'))
  let source = readFileSync(resolve(ROOT, ORCHESTRATOR), 'utf8')
  for (const [from, to] of edits) {
    assert.equal(source.split(from).length, 2, `${name}:要改的那一段在發版工具裡必須剛好出現一次:${from}`)
    source = source.replace(from, () => to)
  }
  writeFileSync(join(repo, ORCHESTRATOR), source)
  // 推送前那一支與它讀的兩支也用工作樹現在的
  for (const file of PUSH_CHECK_FILES) writeFileSync(join(repo, file), readFileSync(resolve(ROOT, file), 'utf8'))
  // 草稿那一推會先跑首輪紅過的那幾支(好幾分鐘,會建置):這裡只看有沒有走到那一步,換成記一筆就過;真的那一份由 test-ci-steps-for-changes.mjs 守
  if (scene.push && scene.draft) {
    const check = readFileSync(join(repo, PUSH_CHECK_FILES[0]), 'utf8')
    assert.equal(check.split(FIRST_RED_CALL).length, 2, `${name}:推送前那一支叫先跑名單的那一行必須剛好出現一次`)
    writeFileSync(join(repo, PUSH_CHECK_FILES[0]), check.replace(FIRST_RED_CALL, () => FIRST_RED_FAKE))
  }
  git('add', ORCHESTRATOR, ...PUSH_CHECK_FILES)
  git('commit', '-q', '--allow-empty', '-m', 'test')
  // 名單開跑前會抓主線;來源的本機分支叫什麼不一定(CI 是合併用的 ref),改成抓這份複本自己的前一個 commit
  if (scene.push && scene.draft) { git('branch', '-f', 'main', 'HEAD~1'); git('remote', 'set-url', 'origin', repo) }
  const head = git('rev-parse', 'HEAD')
  const { version } = JSON.parse(readFileSync(join(repo, 'packages/design-system/package.json'), 'utf8'))
  const jobs = expectedCiJobNames(yaml.parse(readFileSync(join(repo, '.github/workflows/ci.yml'), 'utf8'))).names
  writeFileSync(join(dir, 'scene.json'), JSON.stringify({
    checks: 'success', mainCi: 'success', released: false, npm: true, freshConsumer: 'none', templateChecks: 'success', templateWorkflow: '.github/workflows/audit.yml',
    integration: JSON.parse(readFileSync(join(repo, 'infra/governance/desired/github.json'), 'utf8')).integrations.githubActions, head, main: head, mainTree: scene.merged ? git('rev-parse', 'HEAD^{tree}') : 'f'.repeat(40),
    version, previous: JSON.parse(readFileSync(join(repo, 'packages/design-system/ds-canonical/fork/manifest.json'), 'utf8')).providerLifecycle.immutableHead.releaseVersion, jobs: [...jobs], ...scene,
  }))
  writeFileSync(join(dir, 'bin/curl'), FAKE_CURL)
  chmodSync(join(dir, 'bin/curl'), 0o755)
  writeFileSync(join(dir, 'log'), '')
  // scene.push:改跑推送前那一支(git 餵給 pre-push 的那一行照樣從 stdin 進來);gh 換成一叫就失敗的,禁用字那一段不會真的連出去
  writeFileSync(join(dir, 'bin/gh'), '#!/bin/sh\nexit 1\n')
  chmodSync(join(dir, 'bin/gh'), 0o755)
  const options = {
    cwd: repo,
    env: { PATH: `${join(dir, 'bin')}:${process.env.PATH}`, HOME: dir, GH_TOKEN: 'fake', FAKE_SCENE: join(dir, 'scene.json'), FAKE_LOG: join(dir, 'log'), GOVERNANCE_RELEASE_CONSENT_DIR: join(repo, '.git/governance/release-consent') },
    stdio: ['pipe', 'pipe', 'pipe'],
  }
  // 兩個 spawn 各自寫死腳本路徑:argv 先算成變數,harness 盤點就審不到它跑哪一支
  const child = scene.push
    ? spawn(process.execPath, ['scripts/tools/public-push-check.mjs', '--remote=origin', '--url=https://github.com/ajenchen/design-system.git'], options)
    : spawn(process.execPath, [ORCHESTRATOR, 'auto', '--no-wait', ...(scene.json ? ['--json'] : [])], options)
  child.stdin.on('error', () => {}).end(scene.push ? `refs/heads/claude/x ${head} refs/heads/claude/x ${'0'.repeat(40)}\n` : '')
  let out = ''
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', chunk => { out += chunk })
  const code = await new Promise((done, fail) => { child.on('error', fail); child.on('close', done) })
  // 複本裡只該有剛才那一筆的散物件;出現整包 = 複製了整庫,或背景整理跑起來了。原庫是淺簽出時 git 借不了物件(只複製那一層),不看
  if (!shallow) assert.deepEqual(readdirSync(join(repo, '.git/objects/pack')), [], `${name}:複本裡不該有整包的 git 物件`)
  return { code, out, requests: readFileSync(join(dir, 'log'), 'utf8').split('\n').filter(Boolean) }
}

const writesOf = play => play.requests.filter(isWrite)
/** 四個一批跑。expected = null:要沒有問題;expected 是正規式(弄壞的那幾份):問題裡要有它。 */
async function runPlays(items) {
  const base = mkdtempSync(join(tmpdir(), 'release-publish-first-'))
  const queue = items.map((item, index) => ({ expected: null, ...item, name: `${index}-${item.kind}` }))
  const failures = []
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const play = await playRelease(base, item.name, item.scene, [NO_IDLE, ...(item.expected === null && REAL.has(item.kind) ? [] : FIXED), ...(item.edits ?? [])])
      const problems = item.expect(play)
      if (item.expected === null && problems.length) failures.push(`${item.name}:${problems.join(';')}\n${play.out.slice(-1500)}`)
      if (item.expected && !problems.some(problem => item.expected.test(problem))) failures.push(`${item.name} 弄壞了沒有紅在該紅的地方(${item.expected}):${problems.join(';') || '沒有問題'}\n${play.out.slice(-1500)}`)
    }
  }
  try {
    await Promise.all(Array.from({ length: 4 }, worker))
    assert.deepEqual(failures, [])
  } finally { rmSync(base, { recursive: true, force: true }) }
}

/** 每個情境該有的樣子;回問題清單(空 = 對)。弄壞的那幾份拿同一支判,必須有問題。 */
const EXPECT = {
  // 已合併:建標籤、派 Release 兩個寫入都在那一段的第一個讀取之前;那一段照樣讀、照樣印
  merged: play => [
    ...(writesOf(play).length === 2 && /git\/refs$/.test(writesOf(play)[0]) && /dispatches$/.test(writesOf(play)[1]) ? [] : [`寫入不是「建標籤、派 Release」:${writesOf(play).join(' / ')}`]),
    ...(play.requests.some(isReportHealth) ? [] : ['報表那一段沒有讀']),
    ...(play.requests.findLastIndex(isWrite) < play.requests.findIndex(isReportHealth) ? [] : ['報表那一段排在派出前面']),
    ...(/防線健康\(規則/.test(play.out) ? [] : ['防線健康沒有印']),
  ],
  // --json 是一次印完整的一份:那一段的三格照舊在裡面,不延後
  json: play => ['scheduledMonitors', 'ciTimeoutHeadroom', 'defenseHealth'].filter(key => !play.out.includes(`\n  "${key}": `)).map(key => `--json 少了 ${key}`),
  // 必過項是紅的、還沒合併:什麼都不寫
  unmerged: play => [
    ...(writesOf(play).length ? [`還沒合併卻寫了:${writesOf(play).join(' / ')}`] : []),
    ...(/pr-checks\s+failed/.test(play.out) ? [] : ['沒有走到「檢查是紅的」']),
  ],
  // 檢查綠了、停點沒清:停在防線健康,什麼都不寫
  stopped: play => [
    ...(writesOf(play).length ? [`停點沒清卻寫了:${writesOf(play).join(' / ')}`] : []),
    ...(play.out.includes('"status": "DEFENSE_ESCALATION_UNTRACKED"') ? [] : ['沒有停在防線健康']),
    ...(play.requests.some(isReportHealth) ? [] : ['合併前沒有讀那一段']),
  ],
  // 還沒跑過整輪(草稿)、停點沒清:不轉正式、不開整輪(BL-1513)
  notStarted: play => [
    ...(writesOf(play).length ? [`停點沒清卻開了整輪:${writesOf(play).join(' / ')}`] : []),
    ...(play.out.includes('"status": "FULL_SUITE_NOT_STARTED"') ? [] : ['沒有在開整輪之前停下']),
  ],
  // 對照組:停點清了 → 照舊去轉正式、觸發整輪(假的 GitHub 不會真的轉,只看有沒有走到)
  started: play => (writesOf(play).length ? [] : ['停點清了卻沒有去開整輪']),
  // 推送前:PR 已是正式、停點沒清 → 不推,還沒走到禁用字掃描(BL-1513)
  pushReady: play => [
    ...(play.code === 1 ? [] : [`結束碼 ${play.code}`]),
    ...(/✗ 開整輪之前:PR 已經是正式[\s\S]*(?:沒人點名|讀不到\(不是不合格\)) defense-health\//.test(play.out) ? [] : ['沒有在推送前停下、點名停在哪']),
    ...(play.out.includes('公開前的禁用字檢查') ? ['停下之後還去掃描'] : []),
    ...(play.out.startsWith('⏳ 推送之前先看合併會不會停') ? [] : ['開始讀的時候沒有印在做什麼']),
  ],
  // 對照組:草稿 → 不判停點,也不多讀那一段;首輪紅過的那幾支先跑一次(BL-1021),過了照舊走到禁用字掃描(這裡的 gh 一定失敗)
  pushDraft: play => [
    ...(/✗ 開整輪之前|合併會停的事都清了/.test(play.out) ? ['草稿也判了停點'] : []),
    ...(play.requests.filter(line => line === 'FIRST-RED').length === 1 && play.out.includes('✓ 開整輪之前:首輪紅過的那幾支過了') ? [] : ['草稿沒有先跑首輪紅過的那幾支(或跑了不只一次)']),
    ...(play.requests.some(isReportHealth) ? ['草稿也去讀了那一段'] : []),
    ...(/✗ 公開前的禁用字檢查:連不到/.test(play.out) ? [] : ['沒有走到禁用字掃描']),
  ],
  // 停點清了、沒有同意:停在等同意,什麼都不寫
  unconsented: play => [
    ...(writesOf(play).length ? [`沒有同意卻寫了:${writesOf(play).join(' / ')}`] : []),
    ...(play.out.includes('"status": "AWAITING_USER_RELEASE_CONSENT"') ? [] : ['沒有停在等同意']),
  ],
  // 已合併、讀不到 main 那一輪檢查:照舊停下,不派;報表那一段照樣補印
  mainUnreadable: play => [
    ...(writesOf(play).length ? [`讀不到 main 的檢查卻寫了:${writesOf(play).join(' / ')}`] : []),
    ...(play.code !== 0 && /讀不到 protected main/.test(play.out) ? [] : ['沒有因為讀不到 main 的檢查停下']),
    ...(/防線健康\(規則/.test(play.out) ? [] : ['停下時防線健康沒有印']),
  ],
}

test('已合併、只差發布:先派 Release 再讀報表那一段;還沒合併、停點沒清、沒有同意、main 讀不到都不派', async () => {
  const cleared = ['? defenseMergeStop(report.defenseHealth) : { stop: false, workflows: [] }', '? { stop: false, workflows: [] } : { stop: false, workflows: [] }']
  const open = { merged: false }
  const draft = { merged: false, draft: true, fullSuiteMissing: true }
  const earlyCleared = ['    ? defenseMergeStop(health) : { stop: false, findings: [] }', '    ? { stop: false, findings: [] } : { stop: false, findings: [] }']
  const plays = [
    ['merged', { merged: true }],
    ['json', { merged: true, json: true }],
    ['unmerged', { ...open, checks: 'failure' }],
    ['stopped', open],
    ['notStarted', draft],
    ['started', draft, [earlyCleared]],
    ['pushReady', { ...open, push: true }],
    ['pushDraft', { ...open, draft: true, push: true }],
    ['unconsented', open, [cleared]],
    ['mainUnreadable', { merged: true, mainCi: 'unreadable' }],
  ]
  // 弄壞的:每一份都要讓同一支判定紅,而且紅在 expected 那一項
  const broken = [
    ['merged', { merged: true }, [["=== 'complete')\n}\n\n/** 讀那一段", "=== 'never')\n}\n\n/** 讀那一段"]], /排在派出前面/],
    ['merged', { merged: true }, [['  if (!pending.report) return\n', '  return\n']], /防線健康沒有印/],
    ['json', { merged: true, json: true }, [['const later = deferHealth && !json && ', 'const later = deferHealth && ']], /少了 defenseHealth/],
    ['unmerged', { ...open, checks: 'failure' }, [["const incomplete = report.steps.find(step => step.status !== 'complete')\n    if (!incomplete) {", "const incomplete = { id: 'publish', status: 'ready' }\n    if (!incomplete) {"]], /還沒合併卻寫了/],
    ['stopped', open, [['      if (mergeStop.stop) {', '      if (false) {']], /沒有停在防線健康/],
    ['notStarted', draft, [['        if (early.stop) {', '        if (false) {']], /卻開了整輪|沒有在開整輪之前停下/],
    ['unconsented', open, [cleared, ["      if (incomplete.status === 'awaiting-consent') {", '      if (false) {']], /沒有停在等同意/],
    ['mainUnreadable', { merged: true, mainCi: 'unreadable' }, [['      if (mainRows === null) {', '      if (false) {']], /沒有因為讀不到 main 的檢查停下/],
  ]
  await runPlays([
    ...plays.map(([kind, scene, edits]) => ({ kind, scene, edits, expect: EXPECT[kind] })),
    ...broken.map(([kind, scene, edits, expected]) => ({ kind, scene, edits, expected, expect: EXPECT[kind] })),
  ])
})

/** 第四、五步。送到 consumer = 對兩個 consumer repo 的寫入(派工、合併);設計系統自己的那一個寫入是派「發布後全新專案檢查」。 */
const consumerWrites = play => writesOf(play).filter(line => !line.includes('ajenchen/design-system/'))
const beforeHealth = play => (play.requests.findLastIndex(isWrite) < play.requests.findIndex(isReportHealth) ? [] : ['報表那一段排在動作前面'])
const quiet = (play, stopped) => [
  ...(consumerWrites(play).length ? [`不該送卻送了:${consumerWrites(play).join(' / ')}`] : []),
  ...(stopped.test(play.out) ? [] : [`沒有停在該停的地方(${stopped})`]),
]
const released = { merged: true, released: true }
// 只看「有沒有送」的情境不補印那一段(每份省約 10 秒的本機計算);排在後面、照樣印由 merged / notify 兩個情境驗
const NO_HEALTH = ['  pending.report = null\n  pending.printed = true\n', '  return\n']
const NOTIFY = {
  // npm 到齊、還沒派全新專案檢查:只派那個檢查,不送 consumer
  verify: { scene: released, expect: play => [
    ...quiet(play, /已派發布後的全新專案檢查/), ...beforeHealth(play),
    ...(writesOf(play).length === 1 ? [] : [`寫入不是只有派檢查:${writesOf(play).join(' / ')}`]),
  ] },
  // 讀回全過:派產品庫、合範本庫的 PR(連分支一起刪),都在那一段的第一個讀取之前
  notify: { scene: { ...released, freshConsumer: 'success' }, expect: play => [
    ...(writesOf(play).length === 3 && /workspace\/dispatches$/.test(writesOf(play)[0]) && /ds-product-template\/pulls\/9\/merge$/.test(writesOf(play)[1]) && /^DELETE .*automation%2Frelease-v/.test(writesOf(play)[2]) ? [] : [`寫入不是「派產品庫、合範本庫」:${writesOf(play).join(' / ')}`]),
    ...beforeHealth(play),
    ...(/防線健康\(規則/.test(play.out) ? [] : ['防線健康沒有印']),
  ] },
  npmMissing: { scene: { ...released, npm: false, freshConsumer: 'success' }, expect: play => quiet(play, /readback\s+pending/) },
  freshRed: { scene: { ...released, freshConsumer: 'failure' }, expect: play => quiet(play, /停下:readback 未完成/) },
  freshRunning: { scene: { ...released, freshConsumer: 'running' }, expect: play => quiet(play, /readback\s+pending/) },
  freshUnreadable: { scene: { ...released, freshConsumer: 'unreadable' }, expect: play => quiet(play, /readback\s+unreadable/) },
  // 範本庫的 PR 紅、或綠的那一輪不是該跑的 workflow:不合併(產品庫照派,它自己決定合不合)
  templateRed: { scene: { ...released, freshConsumer: 'success', templateChecks: 'failure' }, expect: play => [
    ...(play.requests.some(line => /\/merge$/.test(line)) ? ['範本庫的 PR 被合了'] : []), ...(/停下:consumer PR failed checks/.test(play.out) ? [] : ['沒有停在檢查是紅的']),
  ] },
  templateUntrusted: { scene: { ...released, freshConsumer: 'success', templateWorkflow: '.github/workflows/other.yml' }, expect: play => [
    ...(play.requests.some(line => /\/merge$/.test(line)) ? ['範本庫的 PR 被合了'] : []), ...(/停下:consumer PR check provenance differs/.test(play.out) ? [] : ['沒有停在出處不對']),
  ] },
}

test('已發布:先派檢查、先送到 consumer 再讀報表那一段;npm 沒到齊、檢查紅 / 在跑 / 讀不到、範本庫的 PR 紅或出處不對都不送', async () => {
  const readbackOpen = ["freshConsumer === 'passed'\n", "freshConsumer !== 'missing'\n"]
  await runPlays([
    ...Object.entries(NOTIFY).map(([kind, { scene, expect }]) => ({ kind, scene, expect, edits: ['notify', 'verify'].includes(kind) ? [] : [NO_HEALTH] })),
    ...[
      ['notify', [["=== 'complete')\n}\n\n/** 讀那一段", "=== 'never')\n}\n\n/** 讀那一段"]], /排在動作前面/],
      ['npmMissing', [['const npmExact = observation.npmPackages.every(item => item.exactVersion)', 'const npmExact = true']], /不該送卻送了/],
      ['freshRed', [readbackOpen], /不該送卻送了/],
      ['freshRunning', [readbackOpen], /不該送卻送了/],
      ['freshUnreadable', [readbackOpen], /不該送卻送了/],
      ['templateRed', [["invariant(checks !== 'failed', `consumer PR", "invariant(true, `consumer PR"]], /沒有停在檢查是紅的/],
      ['templateUntrusted', [['          chainCheck?.trusted === true,\n          `consumer PR check', '          true,\n          `consumer PR check']], /範本庫的 PR 被合了/],
    ].map(([kind, edits, expected]) => ({ kind, scene: NOTIFY[kind].scene, expect: NOTIFY[kind].expect, edits: kind === 'notify' ? edits : [...edits, NO_HEALTH], expected })),
  ])
})

test('報表那一段什麼時候延後:只有 pr-checks 與 merge 都完成;補印只印一次,印不出來只留一行', () => {
  const steps = (...status) => ['pr-checks', 'merge', 'publish', 'readback', 'consumer'].map((id, index) => ({ id, status: status[index] }))
  assert.equal(reportHealthWaits(steps('complete', 'complete', 'ready', 'blocked', 'blocked')), true)
  assert.equal(reportHealthWaits(steps('pending', 'pending', 'ready', 'blocked', 'blocked')), false, '還沒合併')
  assert.equal(reportHealthWaits(steps('complete', 'awaiting-consent', 'ready', 'blocked', 'blocked')), false, '還沒合併(等同意)')
  assert.equal(reportHealthWaits(steps('complete', 'complete', 'complete', 'pending', 'blocked')), true, '已發布')
  assert.equal(reportHealthWaits(steps('complete', 'complete', 'complete', 'complete', 'complete')), true, '五步都完成:還要送產品庫,照樣排後面')
  assert.equal(reportHealthWaits(steps('failed', 'complete', 'ready', 'blocked', 'blocked')), false, '檢查沒過')
  assert.equal(reportHealthWaits(undefined), false, '沒有步驟')
  const lines = []
  const pending = { report: { steps: [] }, observation: {} }
  const deps = { attach: report => { report.defenseHealth = 'x' }, format: () => ['甲', '乙'], log: line => lines.push(line) }
  const { report } = pending
  flushReportHealth(pending, deps)
  flushReportHealth(pending, deps)
  assert.deepEqual(lines, ['甲', '乙'])
  assert.equal(report.defenseHealth, 'x', '補讀的結果要放回同一份報表')
  const failed = []
  flushReportHealth({ report: {}, observation: {} }, { attach: () => { throw new Error('boom') }, log: line => failed.push(line) })
  assert.equal(failed.length, 1)
  assert.match(failed[0], /不影響已經做完的動作.*boom/)
})
