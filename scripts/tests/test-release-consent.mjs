#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「缺 receipt → `release:auto` **停在預覽階段**印 `AWAITING_USER_RELEASE_CONSENT`,不合併不發布;問句／否定不算同意」
 * @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「內容沒變 → 換幾個 commit、幾條分支都算數;**預覽看得見的內容變了 → 從同意那版起算的成品頁(含待決題)0 項才免重新確認**」
 * @gate-contract
 *   保證: 發版同意閘真的會擋 —— 沒有有效同意時 merge 停在 awaiting-consent;而**有**同意時
 *         不會因為換了 commit 或換了分支就失效(那正是 user 被迫重講「發版」的原因)
 *   紅: 同意刪掉 / 換成別份產品內容 / 拿問句或否定去手動落地 → 必須被拒絕
 *   綠: 同一份產品內容的同意,在不同分支、不同 commit 上都必須成立;
 *       且本檔全程寫在沙箱,跑完要驗**真 repo 的同意收據一個位元都沒動**
 *   另驗(第 10 段,BL-224):版號檢查的出貨內容指紋 —— 只改 spec / ds-canonical / ds-changes / tools / governance 包 → 版號已發布沒升必紅
 *       (同一格改前的指紋判放行 = 對照組),只改 repo 治理 / scripts / files 排除的檔 → 綠;發版同意的產品指紋在出貨檔那幾格不變
 *   另驗(第 11 段,BL-228):main 上的同意只記待綁定、本身不覆蓋任何內容;綁到同意當下那條預覽顯示的那一版
 *       (對照組:不看同意時間的判法在同一 fixture 會選到 user 沒看過的那一版);撤回 / 直接落地都清掉待綁定;
 *       說話當下還沒有成功的預覽 → 綁說話當下 main 的內容(mainHeadSha;BL-458 規格核對必修 2,改前不綁)
 *   另驗(第 12 段,BL-458):內容變了 → 從同意那一版起算成品頁,0 項才覆蓋;讀取端重判收據原話(問句收據不覆蓋,規格核對必修 3)
 *
 * 2026-09-20 兩次改版:綁 commit → 綁分支 → 綁 **user 看過並認可的預覽內容**。
 * 前兩者都是 agent 切工作的單位,不是 user 授權的單位;改綁分支之後開一條新分支又要重講,
 * 問題只是換地方發作。理由與判準 SSOT 見 infra/governance/release-workflow.json。
 *
 * 本檔**絕不寫真實收據目錄**:先前版本在 finally 裡 rmSync 整個目錄,加上 hook 測試沒有
 * mktemp 守衛,一天之內把 user 真正的同意收據清掉三次。
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decisionCandidates, unusedBacklogId } from '../generators/backlog.mjs'
import { scheduledVersionLabel, versionNumber } from '../lib/schedule-deferral.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../lib/git-output-cap.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const REAL_DIR = resolve(ROOT, '.git/governance-runtime/release-consent')
const snapshotReal = () => (existsSync(REAL_DIR)
  ? readdirSync(REAL_DIR).sort().map(f => `${f}:${readFileSync(resolve(REAL_DIR, f), 'utf8').length}`).join('|')
  : '(不存在)')
const realBefore = snapshotReal()

// 沙箱:所有寫入導到這裡。必須在 import orchestrator **之前**設好 —— CONSENT_DIR 在模組載入時決定。
const SANDBOX = mkdtempSync(join(tmpdir(), 'release-consent-test-'))
process.env.GOVERNANCE_RELEASE_CONSENT_DIR = resolve(SANDBOX, 'consent')
mkdirSync(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, { recursive: true })
// 2026-12-18 來源核對:找 session 對話紀錄的資料夾也導進沙箱(不得讀到本機真的對話紀錄)
process.env.GOVERNANCE_TRANSCRIPT_ROOTS = resolve(SANDBOX, 'transcripts')
mkdirSync(resolve(SANDBOX, 'transcripts', 'proj'), { recursive: true })

const {
  buildFiveStepStatus, consentCoversHead, loadReleaseWorkflow, previewUrls, PRODUCT_DIGEST_ALGORITHM,
  productContentDigest, productVisibleFilesChanged, PRODUCT_VISIBLE, readReleaseConsent,
  consentReleaseLedger, recordConsentRelease, withdrawReleaseConsent, writeReleaseConsent: writeConsentReceipt,
  npmShippedPathMatcher, readVersionBump, releaseContentDigest,
  writePendingReleaseConsent: writePendingReceipt, readPendingReleaseConsent, consentedPreviewCommit, pullRequestPreviewStatuses, bindPendingReleaseConsent,
  applyBoundReleaseConsent, PENDING_CONSENT_FILE,
  settleConsentCandidates: settleCandidates, describeSettledConsent, describeMessagesAfterConsent, consentProvenanceGate, CONSENT_CANDIDATE_DIR, writeHoldRuling,
  consentSaidBeforeContent, gitOwnedPath,
} = await import('../tools/release-orchestrator.mjs')
// 「說話之後產品內容有沒有再變」(BL-698)看的是真的 commit 時間 —— 夾具的顏色不得取決於 HEAD 是哪天 commit 的,所以本檔一律注入「沒變」;
// 判定本身在 15m 用注入的時間線驗
const sameContent = () => null
const writeReleaseConsent = (input) => writeConsentReceipt({ contentLookup: sameContent, ...input })
const writePendingReleaseConsent = (input) => writePendingReceipt({ contentLookup: sameContent, ...input })
const settleConsentCandidates = (input) => settleCandidates({ contentFor: sameContent, ...input })
const { consentPromptProvenance, consentWithdrawnAfter, promptRecordOfTranscript } = await import('../lib/user-prompt-quotes.mjs')
const { authorizationEvidence, promptRecordOrigin, userVoiceText } = await import('../../packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs')
// hook 記的收據要對過對話紀錄(2026-12-18):以下沿用既有格子的 hook 落地,一律帶這一則的編號、注入「對過了、是 user 打的」
const PROMPT_REF = { promptId: 'test-prompt-0001', sessionId: 'test-session-0001' }
const userSaid = () => ({ status: 'user', reason: 'selftest:對話紀錄那一則是 user 打的', at: new Date().toISOString() })
// 帶編號的落地對到 user 那一則之後還要查「之後沒有再撤回」(取捨 4 同族):注入「對過了」的夾具沒有那一則的時間與紀錄,一併注入「之後沒有撤回」
const noLaterWithdrawal = () => null
// 0.1.0-beta.168 包 consentrel ⑤:手動落地也要對過對話紀錄(帶 prompt_id 或 session_id);夾具裡只為了「有一份同意」而落地的,一律帶這組(對到 user 打的那一則)
const TYPED = { prompt: PROMPT_REF, provenanceLookup: userSaid, withdrawalLookup: noLaterWithdrawal }
// 對照組量「拿掉某一條詞」時,停頓詞兩份清單一併關掉(BL-1577)
const NO_HOLD = { holdCues: [], releaseHoldCues: [] }
const { classifyConsentPrompt, holdIn, releaseHoldIn, isReleaseRequestPhrase, retractionIn, isQuestionText, loadConsentPolicy, userVoiceOfPrompt } = await import('../lib/release-consent-language.mjs')
const { readerVisibleStorySource } = await import('../lib/reader-visible-story.mjs')
// BL-458 第 12 段:版號照檢視頁同一支算(import 進來呼叫,不另開子行程 —— 子行程跑 node 會被 harness 來源盤點判成未審查的執行檔)
const { run: reviewPageRun } = await import('../gates/static/user-review-page.mjs')

const workflow = loadReleaseWorkflow()
const sha = 'f'.repeat(40)
const other = 'e'.repeat(40)
const CURRENT = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, 'current.json')
const base = {
  repository: 'ajenchen/design-system', branch: 'claude/x', headSha: sha, protectedMainSha: other, onProtectedMain: false,
  version: '0.1.0-beta.999', tag: 'v0.1.0-beta.999',
  pullRequest: { number: 999, state: 'OPEN', headRefOid: sha, requiredChecks: [{ state: 'SUCCESS', conclusion: 'SUCCESS', status: 'COMPLETED' }] },
  release: null, releaseCommitSha: null, publishRun: null, npmPackages: [], consumers: [],
}
const mergeStatus = over => buildFiveStepStatus(workflow, { ...base, ...over }).find(s => s.id === 'merge').status

try {
  assert.equal(workflow.releaseConsent?.required, true)
  assert.equal(workflow.steps.find(s => s.id === 'merge').gate, 'user-release-consent')

  // 1. 沒有 receipt → 擋住(2026-09-02 事故那一格)
  assert.equal(mergeStatus({ releaseConsent: readReleaseConsent({ branch: 'claude/x', headSha: sha }) }), 'awaiting-consent')

  // 固定值,不取真實 repo 的當前分支 —— 那會讓測試的成敗取決於 checkout 狀態
  //(2026-09-20:收尾時切到 main,測試就撞上「不在 main 記錄同意」而紅)。
  // branch 在 v3 只是出處紀錄,測試要的只是「一個不是 main 的分支名」。
  const branch = 'claude/test-fixture-branch'
  const head = execFileSync('git', ['rev-parse', 'HEAD^{commit}'], { cwd: ROOT, encoding: 'utf8' }).trim()

  // 2. 手動落地必須套用與 hook 相同的判準 —— 問句與否定一律拒絕。
  //    先前這條路一條檢查都沒有,而磁碟上 14 筆收據有 10 筆走它 = agent 自我認證。
  for (const bad of ['要不要發版?', '現在可以發版嗎?', '先不要發版', '今天天氣不錯']) {
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: bad, source: 'test' }),
      /不構成發版同意/, `「${bad}」不得被手動落地成同意`)
  }

  // 3. user 明確表示早就同意過(帶問號)→ 必須受理。把它當問句丟掉正是他暴怒的原因。
  const receipt = writeReleaseConsent({ headSha: head, branch, quote: '我他媽到底要講幾次發版?', source: 'test', ...TYPED })
  assert.equal(receipt.schemaVersion, 3)
  assert.match(receipt.productDigest, /^[0-9a-f]{64}$/)
  // 帳本不再存在收據裡(2026-09-21 搬到收據外的 append-only 檔,以 authorizationId 對照),
  // 改驗「這份新授權底下還沒發過任何版本」。
  assert.match(receipt.authorizationId, /^[0-9a-f-]{36}$/)
  assert.deepEqual(consentReleaseLedger(receipt.authorizationId), [])

  // 3b. **detached HEAD**(CI 的常態)必須仍能落地 —— branch 在 v3 只是出處紀錄。
  //     2026-09-20:硬性要求 branch 非空是 v2 殘留,CI 上 `git branch --show-current` 回空字串,
  //     於是收據寫不出來、hooks-linux 六格紅,而本機永遠在一條有名字的分支上所以全綠。
  //     這一格就是「本機測不到的那一面」。
  for (const detached of ['', undefined, null]) {
    const r = writeReleaseConsent({ headSha: head, branch: detached, quote: '發版', source: 'test', ...TYPED })
    assert.equal(r.branch, null, 'detached 時 branch 記成 null,不假裝知道')
    assert.match(r.productDigest, /^[0-9a-f]{64}$/)
    assert.ok(readReleaseConsent({ branch: undefined, headSha: head }), 'detached 落地的同意必須讀得回來')
  }
  // 「不在 main 上記錄同意」這條防線仍在
  assert.throws(() => writeReleaseConsent({ headSha: head, branch: 'main', quote: '發版', source: 'test' }), /never recorded on main/)

  // 4. 同一份預覽內容:**換分支、換 commit 都仍然成立**(本次修正的重點)
  for (const b of ['claude/完全不同的分支', 'main', undefined]) {
    assert.ok(readReleaseConsent({ branch: b, headSha: head }), `分支「${b}」不該讓同意失效`)
  }
  assert.equal(mergeStatus({ releaseConsent: readReleaseConsent({ branch, headSha: head }) }), 'pending')

  // 5. 預覽內容變了、又沒有「之後逐項看過」的檢視頁判定 → 要重新確認(安全面;有判定的那一面在第 12 段,BL-458)
  assert.equal(consentCoversHead({ receipt, branch, headSha: head, currentProductDigest: '0'.repeat(64) }).ok, false)
  assert.equal(consentCoversHead({ receipt, branch, headSha: head, currentProductDigest: null }).ok, false, '算不出指紋要保守')

  // 5b. 「一份授權一次發布」的帳本,綁的是**落地當下鑄造的 authorizationId**,
  //     不是原話、也不是產品指紋。我前兩版都用代理,而且第二版**已經上膛**:
  //     user 說的就是 canonical 規定的那兩個字「發版」,磁碟上已有 5 份同雜湊的收據,
  //     他下一次說「發版」帳本不會歸零 → publish 被自己請來的閘擋死。
  //     fixture 就用那兩個字,兩面都要成立:
  const SAME = '發版'
  const first = writeReleaseConsent({ headSha: head, branch, quote: SAME, source: 'test', ...TYPED })
  assert.match(first.authorizationId, /^[0-9a-f-]{36}$/, '每次落地都要鑄一個與文字無關的授權 id')
  recordConsentRelease('0.1.0-beta.998')
  assert.deepEqual(consentReleaseLedger(first.authorizationId), ['0.1.0-beta.998'])
  const second = writeReleaseConsent({ headSha: head, branch, quote: SAME, source: 'test', ...TYPED })
  assert.notEqual(second.authorizationId, first.authorizationId, '再說一次就是新的一次授權')
  assert.deepEqual(consentReleaseLedger(second.authorizationId), [],
    '**同樣的兩個字「發版」,第二次必須歸零** —— 否則 user 會被自己請來的閘擋死')
  assert.deepEqual(consentReleaseLedger(first.authorizationId), ['0.1.0-beta.998'],
    '重寫收據不得清掉別人那份授權的帳')

  // 5c. 用過的授權不能再覆蓋新工作(先前只擋 publish、不擋 merge)。
  //
  //     **2026-09-21 修正語意**:「帳本有一行」不等於「那一版真的發出去了」。
  //     實測那天:帳本寫著 beta.141,而線上既沒有 release、npm 上也沒有東西 —— 發布被中斷。
  //     照帳本算 → 一次失敗的嘗試就燒掉一份授權,使用者得為同一份沒出貨的工作再說一次
  //     「發版」,正是 2026-09-20 要修掉的那件事。所以帳本的每一筆都要對線上實況。
  //     「不同的工作」那一面不靠帳本擋,靠產品指紋擋(上面 5. 已驗)。
  recordConsentRelease('0.1.0-beta.997', second.authorizationId)
  //     注入點回的是**三值狀態**(true / false / null),不是布林 —— 2026-09-22 稽核抓到前一版
  //     的第三面注入 `version => !/^0\.0\.0/.test(version)` 對 beta.997 回 true,跟第一面同一格,
  //     「讀不到」那一面根本沒被表達過。
  assert.equal(
    readReleaseConsent({ branch, headSha: head, releaseLookup: () => true }),
    null,
    '那一版真的發出去了 → 這份授權用掉了,不得再覆蓋後續工作',
  )
  const resumable = readReleaseConsent({ branch, headSha: head, releaseLookup: () => false })
  assert.ok(resumable, '那一版明確沒發出去(被中斷)→ 同一份授權必須還能續,不得逼使用者再說一次')
  assert.equal(resumable.authorizationId, second.authorizationId)
  // 「讀不到」不得當成「沒發出去」:方向必須 fail closed,否則同一份授權可以發第二次。
  assert.equal(
    readReleaseConsent({ branch, headSha: head, releaseLookup: () => null }),
    null,
    '查不到(null)就當成已發(保守)—— 這一面錯了會讓一份授權發兩次',
  )

  // 5d. 條件 / 延後的說法不是「現在就發」。最硬的一格:**SSOT 自己存的那句 user 原話**
  //     (2026-09-02 定義這道閘的句子)先前會被判成 consent 並寫出有效收據。
  for (const bad of ['等我看完預覽再發版', '等我確認過沒問題再發版', '如果 CI 全綠就發版', '明天再發版']) {
    assert.equal(classifyConsentPrompt(bad).verdict, 'deferred', `「${bad}」是條件句,不是現在就發`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: bad, source: 'test' }), /不構成發版同意/)
  }
  assert.equal(classifyConsentPrompt(workflow.releaseConsent.userVerbatim).verdict, 'deferred',
    'SSOT 自己的 userVerbatim 被判成 consent = 這道閘在自廢')

  // 5e. 「…做完了就發版」這一類 → **刻意不收進 conditionalMarkers,判 consent**(2026-11-18,規劃 ND1)。
  //     判 consent 的原因只是清單裡沒有它的字,判準不懂條件在誰身上(見 5f)。
  //     fixture 是磁碟上真實出現過的原話:2026-11-17 落地的發版同意收據(授權 ec9208b7)的 quote。
  //     理由與哪些是 AI 推導,寫在 release-consent-language.mjs 函式內第 4 步;保護靠產品指紋(上面 5.)
  //     而不是再問。這格擋的是「依稽核建議改判 → 改回來」的來回,要改判先改這格並寫出新證據。
  const AI_SIDE = '現在該做的任務都做完了就發版'
  assert.equal(classifyConsentPrompt(AI_SIDE).verdict, 'consent',
    `「${AI_SIDE}」不在 conditionalMarkers 裡(ND1 刻意不收),必須判 consent`)
  assert.equal(writeReleaseConsent({ headSha: head, branch, quote: AI_SIDE, source: 'manual-agent', ...TYPED }).quote, AI_SIDE,
    '手動落地(當初那份收據走的路)必須與 hook 同判')
  //     同一格的另一面:句型一樣是「…就發版」、但條件在 user 身上而且命中清單 → deferred(與 5d 同一份判準)。
  //     2026-11-21(工作包 E7,E1 驗證 minor):原本這裡用「等我看完預覽再發版」,和 5d 第一句一字不差,新增覆蓋是零;
  //     換成同句型的「我確認後就發版」,才對照得出「同一句型,條件換到 user 身上就改判」。
  const USER_SIDE_SAME_SHAPE = '我確認後就發版'
  assert.equal(classifyConsentPrompt(USER_SIDE_SAME_SHAPE).verdict, 'deferred',
    `「${USER_SIDE_SAME_SHAPE}」與 5e 同句型(…就發版),條件在 user 身上而且命中清單,不得被一起放寬`)
  //     會紅的對照組:判準若多一條「做完了就」,同一句必須改判 —— 證明這句真的走到條件那一步、
  //     這格量得到判準變動,不是恆綠。只在記憶體裡複製判準,不寫任何檔。
  const livePolicy = loadConsentPolicy()
  const tightened = { ...livePolicy, conditionalMarkers: [...livePolicy.conditionalMarkers, '做完了就'] }
  assert.equal(classifyConsentPrompt(AI_SIDE, tightened).verdict, 'deferred',
    '判準多一條「做完了就」卻沒改判 = 這格量不到判準變動,綠燈是零證據')

  // 5f. 第 4 步「邊界」段列的例句,逐句鎖住**現況**(2026-11-18 起;2026-11-21 工作包 E7 收緊兩面後改期望)。
  //     分界是「有沒有命中 conditionalMarkers 的字面」。這張表斷言的是現況:改了清單,這格會紅 ——
  //     意思是「同步改第 4 步邊界段與這張表」,不是「把清單改回去」(M32:文字宣稱 ≠ 程式真實)。
  const BOUNDARY = [
    // 2026-11-21 收緊:條件在 user 身上或在時間上 → deferred(原本 consent,hook 會寫出有效收據)
    ['改完給我看,我說可以再發版', 'deferred'],
    ['你部署好讓我看,沒問題就發版', 'deferred'],
    ['看完沒問題就發版', 'deferred'],
    ['我看一下沒問題就發版', 'deferred'],
    ['確認沒問題才發版', 'deferred'],
    ['晚點發版', 'deferred'],
    ['下午再發版', 'deferred'],
    ['過兩天發版', 'deferred'],
    // 2026-11-21 放寬:已經看過(「了」)不是條件 → consent(原本 deferred,user 得再講一次)
    ['我看過了,發版', 'consent'],
    ['我看完了，發版', 'consent'],
    // 收緊刻意不吃的已看過說法 → 仍是 consent(E1 驗證提醒:加「沒問題就」會把第一句誤擋)
    ['預覽我看了沒問題就發版', 'consent'],
    ['你給我看的那版沒問題，發版', 'consent'],
    ['我下午看過了，發版', 'consent'],
    ['我說可以就是可以，發版', 'consent'],
    // 這次不動的已知分界(理由在第 4 步邊界段)
    ['CI 綠了就發版', 'consent'], // 與 5d「如果 CI 全綠就發版」意思相同、判定相反
    ['先把剩下的做完再發版', 'deferred'],
    ['如果都做完了就發版', 'deferred'],
  ]
  for (const [text, now] of BOUNDARY) {
    assert.equal(classifyConsentPrompt(text).verdict, now,
      `「${text}」的判定與 release-consent-language.mjs 第 4 步邊界段寫的不同 —— 改了清單就要一起改那段與這張表`)
  }
  //     會紅的對照組(只在記憶體裡複製判準,不寫檔):每一條新補的詞拿掉,它負責的那一句必須改判回 consent ——
  //     證明這張表量得到每一條詞,不是其中一條就讓整張表恆綠;5e 那句在每一種拿掉的版本下都必須仍是 consent(ND1)。
  const withoutMarker = (marker) => ({ ...livePolicy, ...NO_HOLD, conditionalMarkers: livePolicy.conditionalMarkers.filter((item) => item !== marker) })
  const MARKER_ANCHORS = [
    ['給我看(?!的|過)', '改完給我看,發版'],
    ['讓我看(?!的|過)', '你部署好讓我看,沒問題就發版'],
    ['我說(可以|OK|ok|好)(再|才|之後|後|就發)', '改好我說可以再發版'],
    ['看(完|一下)(?!了).{0,4}(沒問題|沒有問題|OK|ok).{0,2}(就|再|才)', '看完沒問題就發版'],
    ['沒(有)?問題才', '確認沒問題才發版'],
    ['(下午|晚上|今晚|明早|晚點|晚一點|待會|稍後|等一下|改天|下週|下禮拜|過兩天|過幾天).{0,3}(發版|發布|發佈)', '晚點發版'],
  ]
  for (const [marker, anchor] of MARKER_ANCHORS) {
    assert.ok(livePolicy.conditionalMarkers.includes(marker), `清單裡沒有「${marker}」—— 這張對照表跟 release-workflow.json 漂移了`)
    assert.equal(classifyConsentPrompt(anchor).verdict, 'deferred', `「${anchor}」現在應判 deferred`)
    assert.equal(classifyConsentPrompt(anchor, withoutMarker(marker)).verdict, 'consent',
      `拿掉「${marker}」之後「${anchor}」沒有改判 = 這一條詞量不到,綠燈是零證據`)
    assert.equal(classifyConsentPrompt(AI_SIDE, withoutMarker(marker)).verdict, 'consent', '5e 那一類不得被任何一條詞牽動(ND1)')
  }
  //     「了」那一面的對照:換回沒有 (?!了) 的舊寫法,「我看過了,發版」必須改判回 deferred。
  const looseSeen = { ...livePolicy, ...NO_HOLD, conditionalMarkers: livePolicy.conditionalMarkers.map((item) => (item === '我看過(?!了)' ? '我看過' : item)) }
  assert.equal(classifyConsentPrompt('我看過了,發版', looseSeen).verdict, 'deferred',
    '換回舊的「我看過」卻沒改判 = 這格量不到「已看過」那一面')

  // 5g. 磁碟上 user 真的說過、與「要不要發版」同形狀的話(2026-09-27 到 11-20 的 session transcript,逐字;時間為 UTC)。
  //     2026-11-21 收緊兩面時,掃出的 17 則含發版 / 發布字樣的 user 訊息判定全部沒變;這 10 句逐句鎖住,
  //     之後再改清單,任何一句被改判都會紅(要改先拿新證據改這張表)。
  const REAL_USER = [
    ['2026-09-27T05:45:24Z(末句)', '我猜上述可能你都已經確認好了，總之確保確認好之後就發版', 'consent'],
    ['2026-09-30T00:27:02Z', '發版', 'consent'],
    ['2026-11-05T14:48:56Z', '到底為何會這麼久？以前都不需要這麼久啊\n而且我他媽因為額度的關係已經好幾個禮拜都沒有發版\n就是因為你消耗了超多token每次都沒有把事情做完就用光了\n到底是什麼毛病？', 'question'],
    ['2026-11-05T15:14:47Z', '所以確定這樣的流程修正之後真的有發版的可能？', 'question'],
    ['2026-11-06T11:18:41Z', '已經使用94%兩，可以發版嗎？', 'question'],
    ['2026-11-06T11:19:35Z', '已經用了94%還能發版完成的話就發版', 'consent'],
    ['2026-11-06T11:21:07Z', '所有下週該做的事情都有整理好？等發版完之後下週就能夠無縫接軌？', 'question'],
    ['2026-11-17T11:42:05Z', '現在該做的任務都做完了就發版', 'consent'],
    ['2026-11-19T00:44:45Z', '另外想確認，之前跟你提到的發版 release note的部分已經做了嗎？還是在待辦？', 'question'],
    ['2026-11-20T01:44:11Z', '大概還要多久才可以做完全部的東西並發版', 'deferred'],
  ]
  for (const [when, text, verdict] of REAL_USER) {
    assert.equal(classifyConsentPrompt(text).verdict, verdict, `user ${when} 的原話判定變了:「${text}」`)
  }

  // 5h. 不是同意的兩類(2026-11-21,工作包 RC-LANG-FP;E7 實作者回報、E7 審查實測,先前除「不要發版」外每一句都判 consent,
  //     hook 與手動落地都會寫出有效收據):(a) 只是提到發版 / 發布;(b) 否定 / 延後。
  //     (a) 的兩句是 user 真實原話全文(session 1920833e transcript 的 user 訊息,逐字;時間為 UTC),另附規格給的最小片段。
  const REAL_0926 = '確保所有包括自上次發版後的異動都是追根究柢的增刪改，該SSOT的部分都有確保SSOT,所有內容都有符合我們一致的設計語言且不違背世界級的設計，整個ds沒有漂移,確保所有相關問題都有一併被修正，然後確保沒有改壞任何原本好的地方，都有透過可驗證的方式自行驗證到完整完美，包括視覺稽查，確保所有都合乎我的要求'
  const REAL_1027 = '你繼續處理該處理的任務\n但總覺得關於Q4應該好像還是選‘乙：還原已發布的 Button tertiary xs（24、有框白底）。好處：長相、位置全部回到以前；跟同一列的 ⋯ 列操作同樣是 24。\'\n原因在於cell一般狀態hover時其實本來就跟field control hover時是不同的交互（一個是edit按鈕hover時才出現來確保好點擊，一個是edit按鈕本來就是常駐的），那應該也沒有必要要長得一樣吧,此外標頭用inline action是因為標頭的動作本來就比較次要，但是table body cell是主內容本來就可以比較強調其中的動作吧，而且也可以讓同一個row的action看起來都是視覺一致的'
  const NOT_CONSENT = [
    ['user 2026-09-26T15:06:17Z 全文', REAL_0926, 'mention'],
    ['user 2026-10-27T16:26:13Z 全文', REAL_1027, 'mention'],
    ['最小片段', '確保所有包括自上次發版後的異動', 'mention'],
    ['最小片段', '還原已發布的 Button tertiary xs', 'mention'],
    ['否定', '先不發版', 'withdraw'],
    ['否定', '這次不發版', 'withdraw'],
    ['延後', '延後發版', 'withdraw'],
    ['否定', '還不能發版', 'withdraw'],
    ['否定', '不要發版', 'withdraw'],
  ]
  for (const [label, text, verdict] of NOT_CONSENT) {
    assert.equal(classifyConsentPrompt(text).verdict, verdict, `${label}「${text.slice(0, 40)}」必須判 ${verdict},不得判成同意`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/,
      `${label}「${text.slice(0, 40)}」不得被手動落地成同意`)
  }
  //     另一面:對發版的明確同意照舊(5e、5f、5g 另有鎖;這裡補單獨一詞與 N1 預期回覆「可以改，發版」,全形 / 半形逗號各一)。
  for (const text of ['發版', '可以改，發版', '可以改,發版']) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」是明確同意,不得被這次的修正擋掉`)
  }
  //     否定句帶問號 → 判問句,不撤回(「還不能發版嗎？」是在催,不是在收回同意);A-不-A 照舊。
  for (const text of ['還不能發版嗎？', '為什麼不發版？', '需不需要發版？']) {
    assert.equal(classifyConsentPrompt(text).verdict, 'question', `「${text}」是問句,不得當成撤回`)
  }
  //     刻意保守、已知會擋到的(release-consent-language.mjs 第 7 步寫明):同意詞後面直接接受詞 → mention,hook 會出聲。
  assert.equal(classifyConsentPrompt('發版到 npm').verdict, 'mention')
  //     「發版 謝謝」「發版 OK」這類同意詞後面只接禮貌 / 附和詞的,2026-11-22 起判 consent(下方 5i)。

  //     句尾的引號 / 括號、刪節號、emoji、訊息最後的冒號都算句尾(RC-LANG-FP 規格核對必修 2)。
  //     hook 對 mention 印「若這是要我發版,直接說「發版」即可」;user 照著連引號打「發版」若仍判 mention,就永遠落不了地。
  //     這些 base f87872c8 都判 consent,第一版 RC-LANG-FP 誤改成 mention。
  const CLOSING_CONSENT = ['「發版」', '"發版"', '（發版）', '發版…', '發版🙏', 'OK，發版🚀', '可以改，發版🙏', '發版：']
  for (const text of CLOSING_CONSENT) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」是明確同意(收尾符號不是在接受詞),不得判成只是提到`)
  }
  //     另一面:收尾符號後面還接著字、或開括號接受詞,仍是只是提到。
  for (const text of ['「發版」流程', '發版（beta.140）', '發版：beta.140 已上線']) {
    assert.equal(classifyConsentPrompt(text).verdict, 'mention', `「${text}」後面還接著字,不是在指示現在發版`)
  }

  //     會紅的對照組(只在記憶體裡複製判準,不寫檔):
  //     (a) 兩份清單一起拿掉(句尾條件換成「什麼都算」、前綴換成永不命中)→ 提到的句子必須改判回 consent,
  //         證明擋下它們的是第 7 步、不是別的步驟;再逐條拿掉前綴、單獨放寬句尾條件,各自負責的那一句必須改判。
  const NEVER = '(?!)'
  const noMentionStep = { ...livePolicy, mentionPrefixes: [NEVER], directiveEndings: [''] }
  for (const [label, text, verdict] of NOT_CONSENT.filter(([, , v]) => v === 'mention')) {
    assert.equal(classifyConsentPrompt(text, noMentionStep).verdict, 'consent',
      `拿掉第 7 步的兩份清單後 ${label} 沒有改判回 consent = 這格量不到第 7 步`)
  }
  assert.equal(classifyConsentPrompt('發版流程太慢了', { ...livePolicy, directiveEndings: [''] }).verdict, 'consent',
    '句尾條件放寬成「什麼都算」卻沒改判 = directiveEndings 量不到')
  //     換回第一版 RC-LANG-FP 的句尾條件(只收句尾 / 標點 / 語助詞)→ 上面那幾句收尾符號的同意必須改判回 mention,
  //     證明讓它們成立的是這次放寬的收尾符號,不是別的步驟。
  const FIRST_ENDINGS = { ...livePolicy, directiveEndings: ['\\s*([吧啦了囉嘍喔哦唷呀啊咯～~]\\s*)*($|[，,。．.！!；;、\\n])'] }
  for (const text of CLOSING_CONSENT) {
    assert.equal(classifyConsentPrompt(text, FIRST_ENDINGS).verdict, 'mention', `換回第一版句尾條件後「${text}」沒有改判 = 這格量不到收尾符號`)
  }
  //     「沒說 / 誰叫你 / 你剛剛說」後面的發版(2026-12-22,b168 稽核實測):先前一律判 consent;清單各一條,拿掉就要改判。
  const saidPrefix = (head) => livePolicy.mentionPrefixes.find((item) => item.startsWith(head)) ?? head
  const PREFIX_ANCHORS = [
    ['(上|下|前|每)一?(次|回)', '上次發版。'],
    ['已經?', '已經發版了'],
    ['曾經?', '曾經發版。'],
    ['未', '尚未發布。'],
    ['沒有?', '還沒發版。'],
    ...['我沒說發版', '我沒說要發版', '我沒有說發版', '我沒同意發版', '我沒說可以發版', '我從來沒說過發版', '沒人說發版'].map((anchor) => [saidPrefix('沒(?:有)?人?'), anchor]),
    ...['我哪有說發版', '誰叫你發版', '誰說發版'].map((anchor) => [saidPrefix('(?:誰|哪有)'), anchor]),
    ...['你剛剛說發版', '他說發版'].map((anchor) => [saidPrefix('(?:你|他|她'), anchor]),
  ]
  //     另一面:自己說的、轉述之後真的下指示的,照舊是同意。
  for (const text of ['我說發版', '我早就說過發版', '你剛剛說發版，好，發版', '我說可以發版']) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」是明確同意`)
  }
  for (const [prefix, anchor] of PREFIX_ANCHORS) {
    assert.ok(livePolicy.mentionPrefixes.includes(prefix), `清單裡沒有「${prefix}」—— 這張對照表跟 release-workflow.json 漂移了`)
    assert.equal(classifyConsentPrompt(anchor).verdict, 'mention', `「${anchor}」現在應判 mention`)
    const without = { ...livePolicy, ...NO_HOLD, mentionPrefixes: livePolicy.mentionPrefixes.filter((item) => item !== prefix) }
    assert.equal(classifyConsentPrompt(anchor, without).verdict, 'consent', `拿掉「${prefix}」之後「${anchor}」沒有改判 = 這一條量不到`)
  }
  //     (b) 逐條拿掉新補的否定詞,它負責的那一句必須改判(前三條回到 consent;「發版延後」沒有句尾,回到 mention)。
  const DENIAL_ANCHORS = [
    ['(?<![發要能可該需准必])不(發版|發布|發佈)(?![^。！!\\n]*[?？嗎])', '這次不發版', 'consent'],
    ['(?<![發要能可該需准必])不(要先|能|可以|准|該|應該|需要|必)(發版|發布|發佈)(?![^。！!\\n]*[?？嗎])', '還不能發版', 'consent'],
    ['(延後|延遲|推遲|延期|暫緩|取消)(發版|發布|發佈)(?![^。！!\\n]*[?？嗎])', '延後發版', 'consent'],
    ['(發版|發布|發佈)(先|就|要)?(延後|延遲|推遲|延期|暫緩|取消)(?![^。！!\\n]*[?？嗎])', '發版延後', 'mention'],
  ]
  for (const [marker, anchor, fallback] of DENIAL_ANCHORS) {
    assert.ok(livePolicy.denialMarkers.includes(marker), `清單裡沒有「${marker}」—— 這張對照表跟 release-workflow.json 漂移了`)
    assert.equal(classifyConsentPrompt(anchor).verdict, 'withdraw', `「${anchor}」現在應判 withdraw`)
    // NO_HOLD:停頓詞清單也接得住其中幾句,開著就量不到這一條(BL-1577)
    const without = { ...livePolicy, ...NO_HOLD, denialMarkers: livePolicy.denialMarkers.filter((item) => item !== marker) }
    assert.equal(classifyConsentPrompt(anchor, without).verdict, fallback, `拿掉「${marker}」之後「${anchor}」沒有改判 = 這一條量不到`)
  }

  // 5l. 否定詞與「發版」中間夾了字(0.1.0-beta.168 包 consentrel ⑧):先前 denialMarkers 只認否定詞緊貼「發版」,
  //     「不要自己發版」「別再發版了」「沒叫你發版」都落到第 8 步判成同意 —— 排程提示「…不要自己發版…」會被 hook 記成發版同意。
  //     補兩條(release-workflow.json denialMarkers 最後兩條):否定詞(不要 / 不准 / 不能 / 不可以 / 不該 / 不應該 / 不需要 / 不用 / 不必 / 別 / 勿;
  //     先不要 / 還不要 / 先別 由前綴照常帶進來)與發版受詞中間只准夾**列舉出來的**副詞或代名詞(你 / 自己 / 擅自 / 急著 / 再 / 現在 / 直接 …),
  //     不是任意字;另一條是「沒(有)?人?(叫|要|請|讓)你…發版」。句尾有問號或「嗎」仍不算否定(沿用既有樣式的尾巴)。
  {
    const DENIAL_SPACED = ['(?:(?<![發要能可該需准必])不', '沒(有)?人?(叫|要|請|讓)你']
    const spacedMarkers = DENIAL_SPACED.map((head) => livePolicy.denialMarkers.find((item) => item.startsWith(head)))
    assert.ok(spacedMarkers.every(Boolean), `5l:release-workflow.json denialMarkers 找不到「否定詞…發版」那兩條(${spacedMarkers.map(String).join(' / ')})`)
    // NO_HOLD:停頓詞清單也接得住其中幾句,開著就量不到這一條(BL-1577)
    const withoutSpaced = { ...livePolicy, ...NO_HOLD, denialMarkers: livePolicy.denialMarkers.filter((item) => !spacedMarkers.includes(item)) }
    //   (a) 重現句(規格逐句):改前全部判 consent(withoutSpaced 那一欄就是改前的判準)
    const SPACED_DENIALS = [
      '不要自己發版', '先不要急著發版', '別自己發版', '不准擅自發版', '你不要自己發版，先問我', '別再發版了', '沒叫你發版',
      '排程巡檢:每小時看一次 CI,不要自己發版，需要擁有者決定的事只記進清單',
      // 同族、緊貼的:別 / 勿,與既有清單沒收的 不用(發布)/ 不可 / 不需 —— 改前同樣判 consent
      '別發版', '請勿發版', '不用發布', '不可發版', '不需發版',
    ]
    for (const text of SPACED_DENIALS) {
      assert.equal(classifyConsentPrompt(text).verdict, 'withdraw', `5l:「${text}」是明確的否定,必須判 withdraw`)
      assert.equal(classifyConsentPrompt(text, withoutSpaced).verdict, 'consent', `5l 對照組:拿掉那兩條後「${text}」沒有回到 consent = 這格量不到`)
      assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/, `5l:「${text}」不得被手動落地成同意`)
    }
    //   每一條各自量得到:只拿掉其中一條,它負責的那一句就回到 consent
    for (const [marker, anchor] of [[spacedMarkers[0], '不准擅自發版'], [spacedMarkers[1], '沒叫你發版']]) {
      // NO_HOLD:停頓詞清單也接得住其中幾句,開著就量不到這一條(BL-1577)
      const without = { ...livePolicy, ...NO_HOLD, denialMarkers: livePolicy.denialMarkers.filter((item) => item !== marker) }
      assert.equal(classifyConsentPrompt(anchor, without).verdict, 'consent', `5l 對照組:只拿掉「${marker.slice(0, 24)}…」之後「${anchor}」沒有回到 consent`)
    }
    //   (b) 改前改後同判(對照組不能變):同意 / 問句 / 緊貼的否定;夾的字不在清單裡的(問 / 急 / 等 / 忘了)不算否定
    for (const [text, verdict] of [
      ['發版', 'consent'], ['可以改，發版', 'consent'], ['要不要發版', 'question'], ['不要發版', 'withdraw'], ['發版吧,但不要發生問題', 'consent'],
      ['先不要管那個，發版', 'consent'], ['不要問我，自己發版', 'consent'], ['不要再問了，發版', 'consent'], ['不用急，發版', 'consent'], ['別忘了發版', 'consent'],
      ['你自己決定要不要發版', 'question'], ['不要自己發版嗎?', 'question'], ['沒問題，發版', 'consent'],
      // 「別」在複合詞裡(分別 / 特別)不是否定;「巴不得」的「不得」不在否定詞清單
      ['分別發版', 'consent'], ['巴不得馬上發版', 'consent'],
    ]) {
      assert.equal(classifyConsentPrompt(text).verdict, verdict, `5l:「${text}」必須判 ${verdict}`)
      assert.equal(classifyConsentPrompt(text, withoutSpaced).verdict, verdict, `5l:「${text}」改前改後同判`)
    }
    //   (c) 唯一改判的對照句:否定 + 條件 —— 改前第 4 步判 deferred,改後第 3 步判 withdraw(明確的否定要贏,同第 4 步註解「先不要發版,我再看看」)
    assert.equal(classifyConsentPrompt('不要自己發版，等我看完預覽', withoutSpaced).verdict, 'deferred', '5l:改前「不要自己發版，等我看完預覽」判 deferred')
    assert.equal(classifyConsentPrompt('不要自己發版，等我看完預覽').verdict, 'withdraw', '5l:改後判 withdraw(否定勝過條件)')
  }

  // 5i. 同意詞後面只接空白 / 標點 + 禮貌或附和詞,一路到訊息結尾 → consent(2026-11-22,工作包 N1-PREP;帳本 J-b989803a2d)。
  //     RC-LANG-FP 之後這幾句判 mention:hook 不落地、請 user 再說一次「發版」—— user 明說過不要一再要他說
  //     (governance/memory/feedback_solo_dev_workflow.md「Invariants」)。詞表住 release-workflow.json 的 courtesyTails,比對不分大小寫;
  //     只有同意詞後面整段到訊息結尾拿掉這些詞後只剩句尾(空白 / 標點 / 語助詞 / 收尾符號 / emoji)時才拿掉再比對
  //     (release-consent-language.mjs 第 7 步)。前三句是規格給的主線實測句。
  const COURTESY_CONSENT = [
    '可以改，發版 謝謝', '發版 謝謝', '發版 OK', '發版 ok', '發版謝謝', '發版 好的', '發版 好', '發版 Thanks!', '發版 thank you',
    '發版 thx', 'ship it thx', '發版 感謝', '發版 謝了', '發版 謝啦', '發版 謝謝你', '發版 謝謝您', '發版 OK 謝謝', '發版 👍 謝謝', '「發版」 謝謝',
  ]
  for (const text of COURTESY_CONSENT) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」同意詞後面只接禮貌 / 附和詞,是明確同意,不得判成只是提到`)
  }
  assert.equal(writeReleaseConsent({ headSha: head, branch, quote: '發版 謝謝', source: 'manual-agent', ...TYPED }).quote, '發版 謝謝',
    '手動落地必須與 hook 同判(同一支判準)')
  //     標點隔開的本來就判 consent(句尾是標點);同意詞後面接 emoji 本來就算句尾(directiveEndings),不靠詞表 —— 照舊。
  for (const text of ['可以改，發版', '可以改，發版，謝謝', '可以改，發版。謝謝', '發版！', '發版 👍']) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」是明確同意`)
  }
  //     另一面:同意詞後面接的不只是禮貌詞,或句子另有否定 / 條件 / 問句 / 前綴 → 照舊不是同意。
  const COURTESY_NOT_CONSENT = [
    ['發版 謝謝你們之前的幫忙,但先不要', 'mention'], // 「謝謝」後面還接著字,不是句尾
    //   禮貌詞後面隔標點再接字(N1-PREP 審查必修 1:第一版把同意詞後面整段的禮貌詞全部拿掉,這六句都被判成 consent、hook 會寫出收據)
    ['發版 謝謝，但先不要', 'mention'],
    ['發版 謝謝,但先不要', 'mention'],
    ['發版 好的，但先不要', 'mention'],
    ['發版 謝謝，先別', 'mention'],
    ['發版 謝謝，算了', 'mention'],
    ['發版 OK，開玩笑的', 'mention'],
    ['發版 好像有問題', 'mention'],
    ['發布好的版本', 'mention'],
    ['發版到 npm 謝謝', 'mention'], // 同意詞後面先接受詞(RC-LANG-FP 刻意保守那一類),禮貌詞不改變它
    ['上次發版 謝謝', 'mention'], // 前綴「上次」照舊
    ['上次發版後改了什麼', 'mention'],
    ['發版 謝謝，但先不要發版', 'withdraw'],
    ['發版 謝謝，等我看完再說', 'deferred'],
    ['發版 OK 了嗎', 'question'],
    ['先不發版', 'withdraw'],
    ['還不能發版嗎？', 'question'],
  ]
  for (const [text, verdict] of COURTESY_NOT_CONSENT) {
    assert.equal(classifyConsentPrompt(text).verdict, verdict, `「${text}」必須判 ${verdict}`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/,
      `「${text}」不得被手動落地成同意`)
  }
  //     這一類不只鎖字面例句:上面每一句只接禮貌詞的同意句,後面再接一段不是禮貌詞的尾巴(隔全形 / 半形標點或空白),
  //     判定都必須與「沒有詞表」時相同、而且不是 consent —— 禮貌詞只在一路到訊息結尾時才算句尾。
  const NOT_ONLY_COURTESY_TAILS = ['，但先不要', ',但先不要', '，先別', '，算了', '，開玩笑的', ' 但先不要']
  for (const text of COURTESY_CONSENT) {
    for (const tail of NOT_ONLY_COURTESY_TAILS) {
      const sentence = `${text}${tail}`
      const got = classifyConsentPrompt(sentence).verdict
      assert.notEqual(got, 'consent', `「${sentence}」禮貌詞後面還接著字,不得判成同意`)
      assert.equal(got, classifyConsentPrompt(sentence, { ...livePolicy, courtesyTails: [] }).verdict,
        `「${sentence}」的判定被 courtesyTails 牽動了 —— 禮貌詞後面還接著字時應與沒有詞表時同判`)
    }
  }
  //     會紅的對照組(只在記憶體裡複製判準,不寫檔):
  //     (a) 詞表清空 → 上面每一句改判回 mention,證明讓它們成立的是這份詞表、不是別的步驟;
  const noCourtesy = { ...livePolicy, courtesyTails: [] }
  for (const text of COURTESY_CONSENT) {
    assert.equal(classifyConsentPrompt(text, noCourtesy).verdict, 'mention', `清空 courtesyTails 後「${text}」沒有改判 = 這格量不到詞表`)
  }
  //     (b) 逐條拿掉詞,它負責的那一句必須改判回 mention(每一條都量得到,不是其中一條就讓整張表恆綠);
  const COURTESY_ANCHORS = [
    ['謝謝', '發版 謝謝'], ['謝謝你', '發版 謝謝你'], ['謝謝您', '發版 謝謝您'], ['感謝', '發版 感謝'], ['謝了', '發版 謝了'],
    ['謝啦', '發版 謝啦'], ['thanks', '發版 Thanks!'], ['thank you', '發版 thank you'], ['thx', 'ship it thx'], ['ok', '發版 OK'],
    ['好', '發版 好'], ['好的', '發版 好的'],
  ]
  for (const [word, anchor] of COURTESY_ANCHORS) {
    assert.ok(livePolicy.courtesyTails.includes(word), `清單裡沒有「${word}」—— 這張對照表跟 release-workflow.json 漂移了`)
    const without = { ...livePolicy, ...NO_HOLD, courtesyTails: livePolicy.courtesyTails.filter((item) => item !== word) }
    assert.equal(classifyConsentPrompt(anchor, without).verdict, 'mention', `拿掉「${word}」之後「${anchor}」沒有改判 = 這一條量不到`)
  }
  //     (c) RC-LANG-FP 與先前鎖住的每一句(只是提到 / 否定 / 延後 / 條件 / 問句 / user 原話)在有沒有詞表時判定逐句相同 ——
  //         詞表只會讓「同意詞後面到訊息結尾只剩禮貌詞與句尾」那一類從 mention 改成 consent,這張表裡的句子都不屬於那一類,
  //         逐句核對判定沒有被詞表牽動(禮貌詞後面還接著字的那一類由上面兩段鎖住)。
  const LOCKED_BEFORE = [
    ...NOT_CONSENT.map(([, text]) => text), ...BOUNDARY.map(([text]) => text), ...REAL_USER.map(([, text]) => text),
    '「發版」流程', '發版（beta.140）', '發版：beta.140 已上線', '發版到 npm', '還不能發版嗎？', '為什麼不發版？', '需不需要發版？',
    ...CLOSING_CONSENT, AI_SIDE, USER_SIDE_SAME_SHAPE, workflow.releaseConsent.userVerbatim,
  ]
  for (const text of LOCKED_BEFORE) {
    assert.equal(classifyConsentPrompt(text).verdict, classifyConsentPrompt(text, noCourtesy).verdict,
      `「${text.slice(0, 40)}」的判定被 courtesyTails 牽動了 —— 這次只該改「同意詞後面只接禮貌詞」那一類`)
  }

  // 5j. BL-455(2026-12-12):「發版是目的、不是指令」的說法與兩種沒問號 / 條件在 user 身上的說法,先前都判 consent、hook 寫出收據。
  //     前三句是 user 2026-12-12 的原話逐字(第一、二句的收據在磁碟上:main 資料夾與 ds162 的 pending.json;第三句取自協調者轉述的 user 原話)。
  const REAL_1212 = [
    ['照你建議，並確保所有待辦都有處理完，把該做或是現在可以做的待辦做一做準備發版', 'deferred'], // 「準備發版」= 發版是目的
    ['沒有我要確認的圖就可以發版', 'deferred'], // 條件在 user 身上(有圖就要先給 user 確認)
    ['還要多久才能發版', 'question'], // 沒有問號的問句
  ]
  //     規格(BL-455 suggestion)列的兩面例句,另加三種同類說法
  const PURPOSE_NOT_DIRECTIVE = [
    ['準備發版', 'deferred'],
    ['發版前先把待辦做完', 'deferred'],
    ['為了發版把待辦做完', 'deferred'],
    ['發版之前把 CI 修好，然後發版', 'deferred'],
    ['這些待辦都是為了發版', 'deferred'],
    ['沒有需要我看的就直接發版', 'deferred'],
    ['什麼時候發版', 'question'],
    // BL-458(2026-12-12)協調者給的條件句例:條件是「沒有圖要確認」,不是現在就發(與 BL-455 第二例同一句型、X 不帶「我」)
    ['沒有圖要確認就直接發版', 'deferred'],
    ['沒有要確認的圖就發版', 'deferred'],
  ]
  for (const [text, verdict] of [...REAL_1212, ...PURPOSE_NOT_DIRECTIVE]) {
    assert.equal(classifyConsentPrompt(text).verdict, verdict, `「${text}」必須判 ${verdict},不得判成同意`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'hook-user-prompt' }), /不構成發版同意/,
      `「${text}」不得落地成同意`)
  }
  //     另一面:明確同意照舊落地;新詞的窄化(前後字)不得吃到這幾句看過預覽之後的同意
  const STILL_CONSENT_1212 = [
    '發版', '可以發版了', '發版吧', '現在就可以發版了', '準備好了，發版',
    '發版前的預覽我看過了，發版', // 「發版前的」是修飾語,不是「發版之前要先做…」
    '上次發版前改的那些我看過了，發版', // 「上次」講的是別次
    '因為發版失敗了，重新發版', // 「因為」的「為」不是「為了」
  ]
  for (const text of STILL_CONSENT_1212) {
    assert.equal(classifyConsentPrompt(text).verdict, 'consent', `「${text}」是明確同意,不得被 BL-455 的新詞擋掉`)
  }
  //     BL-458(2026-12-12)user 三句原話逐字:是在改發版閘的規則,不是同意 —— 第一句是條件(有圖先給我、沒有圖要確認才發)、
  //     第二句是問句、第三句把發版當名詞。事先同意只認直接說「發版」(上面 STILL_CONSENT_1212 第一格)。
  const REAL_458 = [
    ['有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版', 'deferred'],
    ['但我事先說好且最終也確認沒有任何要待我確認的圖，那要可以直接發吧？', 'none'],
    ['發版閘改成我原話預期的樣子', 'mention'],
  ]
  for (const [text, verdict] of REAL_458) {
    assert.equal(classifyConsentPrompt(text).verdict, verdict, `BL-458 原話「${text.slice(0, 30)}」必須判 ${verdict}`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'hook-user-prompt' }), /不構成發版同意/,
      `BL-458 原話「${text.slice(0, 30)}」不得落地成同意`)
  }
  //     「沒有圖要確認」中間隔了字:第一版的窄寫法(「沒有」後面緊接「我要 / 要我…」)認不到 → 會紅的對照組
  const narrow455 = { ...loadConsentPolicy(), conditionalMarkers: loadConsentPolicy().conditionalMarkers.map((item) => (
    item.startsWith('沒有.{0,8}') ? '沒有(要我|需要我|我要|我需要|我得|讓我|給我).{0,12}就.{0,4}(發版|發布|發佈)' : item)) }
  assert.equal(classifyConsentPrompt('沒有圖要確認就直接發版', narrow455).verdict, 'consent', 'BL-458 對照:第一版窄寫法把「沒有圖要確認就直接發版」判成同意')
  assert.equal(classifyConsentPrompt('沒有我要確認的圖就可以發版', narrow455).verdict, 'deferred', 'BL-458 對照:兩版都認得 BL-455 第二例')
  //     會紅的對照組(只在記憶體裡複製判準,不寫檔):逐條拿掉新詞,它負責的那一句必須改判回 consent;5e 那一句(ND1)在每一種拿掉的版本下仍是 consent
  const NEW_CONDITIONAL_ANCHORS = [
    ['準備(要)?(發版|發布|發佈)', '準備發版'],
    ['(?<![次回])(發版|發布|發佈)(前|之前)(?![的端台])', '發版之前把 CI 修好，然後發版'],
    ['(?<![因認以作成行稱視])為(了)?(發版|發布|發佈)', '這些待辦都是為了發版'],
    ['沒有.{0,8}(要|待|需要|得|讓|給)(我)?(確認|看|決定|過目).{0,12}就.{0,4}(發版|發布|發佈)', '沒有我要確認的圖就可以發版'],
  ]
  for (const [marker, anchor] of NEW_CONDITIONAL_ANCHORS) {
    assert.ok(livePolicy.conditionalMarkers.includes(marker), `清單裡沒有「${marker}」—— 這張對照表跟 release-workflow.json 漂移了`)
    assert.equal(classifyConsentPrompt(anchor).verdict, 'deferred', `「${anchor}」現在應判 deferred`)
    assert.equal(classifyConsentPrompt(anchor, withoutMarker(marker)).verdict, 'consent',
      `拿掉「${marker}」之後「${anchor}」沒有改判 = 這一條詞量不到,綠燈是零證據`)
    assert.equal(classifyConsentPrompt(AI_SIDE, withoutMarker(marker)).verdict, 'consent', '5e 那一類不得被任何一條詞牽動(ND1)')
  }
  //     窄化那一面的對照:換回規格字面(沒有前後字)的寫法,上面三句看過預覽的同意必須改判 deferred —— 證明前後字真的在擋誤判
  const looseWords = { ...livePolicy, ...NO_HOLD, conditionalMarkers: livePolicy.conditionalMarkers.map((item) => ({
    '(?<![次回])(發版|發布|發佈)(前|之前)(?![的端台])': '(發版|發布|發佈)(前|之前)',
    '(?<![因認以作成行稱視])為(了)?(發版|發布|發佈)': '為(了)?(發版|發布|發佈)',
  })[item] ?? item) }
  for (const text of ['發版前的預覽我看過了，發版', '上次發版前改的那些我看過了，發版', '因為發版失敗了，重新發版']) {
    assert.equal(classifyConsentPrompt(text, looseWords).verdict, 'deferred', `換回沒有前後字的寫法後「${text}」沒有改判 = 窄化量不到`)
  }
  //     疑問詞:逐詞拿掉,它負責的那一句必須改判回 consent(第 6 步問句那一面量得到每一個詞)
  const NEW_QUESTION_ANCHORS = [
    ['多久', '還要多久才能發版'], ['什麼時候', '什麼時候發版'], ['何時', '何時發版'],
    ['幾時', '幾時發版'], ['怎麼', '怎麼發版'], ['為什麼', '為什麼發版'],
  ]
  for (const [word, anchor] of NEW_QUESTION_ANCHORS) {
    assert.ok(livePolicy.questionMarkers.includes(word), `questionMarkers 裡沒有「${word}」—— 這張對照表跟 release-workflow.json 漂移了`)
    assert.equal(classifyConsentPrompt(anchor).verdict, 'question', `「${anchor}」現在應判 question`)
    const without = { ...livePolicy, ...NO_HOLD, questionMarkers: livePolicy.questionMarkers.filter((item) => item !== word) }
    assert.equal(classifyConsentPrompt(anchor, without).verdict, 'consent', `拿掉「${word}」之後「${anchor}」沒有改判 = 這一個詞量不到`)
  }
  //     5f / 5g 鎖的句子(含 user 真實原話)判定不得被這次的新詞牽動:跟拿掉全部新詞的判準逐句比
  const before1212 = {
    ...livePolicy,
    conditionalMarkers: livePolicy.conditionalMarkers.filter((item) => !NEW_CONDITIONAL_ANCHORS.some(([marker]) => marker === item)),
    questionMarkers: livePolicy.questionMarkers.filter((item) => !NEW_QUESTION_ANCHORS.some(([word]) => word === item)),
  }
  for (const text of LOCKED_BEFORE) {
    assert.equal(classifyConsentPrompt(text).verdict, classifyConsentPrompt(text, before1212).verdict,
      `「${text.slice(0, 40)}」的判定被 BL-455 的新詞牽動了 —— 這次只該改「發版是目的 / 條件在 user 身上 / 沒問號的問句」那幾類`)
  }

  // 5k. 頓號「、」不算句尾(2026-12-18,包 consentlist;M37:有標點 ≠ 說完一句)。2026-12-18 02:42 協調者的排程提示
  //     「需要擁有者決定的事(BL-507 A/B、發版、…)」判 consent、hook 記成待綁定同意;user 自己打同一種列舉也判 consent。
  //     頓號只連接並列的項目,同意詞後面接「、」= 列舉還沒列完。判準:skills/standard-release/SKILL.md 1.5「user 看過預覽後在對話說「發版」」、
  //     「問句／否定不算同意」;release-workflow.json userVerbatim「主動說要發版」。
  {
    const INCIDENT = 'ds-168 協調者定時巡檢(擁有者睡覺中)。4. 需要擁有者決定的事(BL-507 A/B、發版、BL-634 的 4 張視覺基準圖)只記進「待擁有者」清單,不要停工'
    const LISTED = [
      ['user 會打的列舉(包 cronconsent 實測)', '需要我決定的事(BL-507 A/B、發版、4 張視覺基準圖)先列成清單'],
      ['冒號後列舉', '待你決定:BL-507、發版、視覺基準圖'],
      ['事故原文', INCIDENT],
      ['頓號接下一個動作,與既有「立刻發版並更新 Storybook」同判', '發版、更新 Storybook'],
    ]
    for (const [label, text] of LISTED) {
      assert.equal(classifyConsentPrompt(userVoiceOfPrompt(text)).verdict, 'mention', `5k:${label}「${text.slice(0, 40)}」是列舉裡提到,不是在說要發版`)
      assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/, `5k:${label} 不得被手動落地成同意`)
    }
    //     會紅的對照組(只在記憶體裡):判準換回本包之前的樣子(句尾條件含「、」、沒有列舉分隔)→ 上面四句改判 consent
    const withEnumComma = { ...livePolicy, ...NO_HOLD, directiveEndings: livePolicy.directiveEndings.map((item) => item.replace('；;\\n]', '；;、\\n]')) }
    assert.notDeepEqual(withEnumComma.directiveEndings, livePolicy.directiveEndings, '5k 對照組:換回含「、」的句尾條件(這一步沒換到 = 下面的對照組量不到)')
    const beforePackage = { ...withEnumComma, enumerationSeparators: [] }
    for (const [label, text] of LISTED) {
      assert.equal(classifyConsentPrompt(userVoiceOfPrompt(text), beforePackage).verdict, 'consent', `5k 對照組:本包之前的判準 ${label} 判 consent(改前的樣子)`)
    }
    //     「發版、更新 Storybook」前面不是分隔號,擋下它的只有拿掉「、」這一步
    assert.equal(classifyConsentPrompt('發版、更新 Storybook', withEnumComma).verdict, 'consent', '5k 對照組:只把「、」放回句尾條件 →「發版、更新 Storybook」改判 consent')

    // 5k'. 列舉的中間項不算指示(2026-12-18 包 consentlist 規格核對必修 1):逗號(半形 / 全形)、分號、冒號、開括號、換行、條列(- / 1. / •)
    //      列的清單,同意詞夾在中間(前後都緊接列舉分隔、後面還有下一項)→ mention。判準:release-workflow.json enumerationSeparators,
    //      由 release-consent-language.mjs consentPhraseUses 判。
    const SEPARATED = [
      ['半形逗號', '需要我決定的事(BL-507 A/B,發版,4 張視覺基準圖)先列成清單'],
      ['全形逗號', '需要我決定的事(BL-507 A/B，發版，4 張視覺基準圖)先列成清單'],
      ['冒號後逗號列舉', '待決:BL-507,發版,視覺基準圖'],
      ['分號', '需要我決定的事(BL-507 A/B；發版；4 張視覺基準圖)先列成清單'],
      ['冒號後第一項', '待決:發版,BL-507,視覺基準圖'],
      ['開括號後第一項', '需要我決定的事(發版,BL-507 A/B,4 張視覺基準圖)先列成清單'],
      ['- 條列', '需要我決定的事:\n- BL-507 A/B\n- 發版\n- 4 張視覺基準圖\n先列成清單'],
      ['1. 條列', '需要我決定的事:\n1. BL-507 A/B\n2. 發版\n3. 4 張視覺基準圖\n先列成清單'],
      ['• 條列', '需要我決定的事:\n• BL-507 A/B\n• 發版\n• 4 張視覺基準圖\n先列成清單'],
      ['單純換行', '需要我決定的事:\nBL-507 A/B\n發版\n4 張視覺基準圖\n先列成清單'],
    ]
    const noSeparators = { ...livePolicy, enumerationSeparators: [] }
    for (const [label, text] of SEPARATED) {
      assert.equal(classifyConsentPrompt(text).verdict, 'mention', `5k':${label}「${text.slice(0, 40).replace(/\n/g, '⏎')}」是列舉的中間項,不是在說要發版`)
      assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/, `5k':${label} 不得被手動落地成同意`)
      assert.equal(classifyConsentPrompt(text, noSeparators).verdict, 'consent', `5k' 對照組:沒有列舉分隔時 ${label} 判 consent(改前的樣子)`)
    }
    //      逐條拿掉:每一條列舉分隔都至少擋下一句(拿掉就有句子改判 consent),證明清單裡沒有量不到的條目
    for (const item of livePolicy.enumerationSeparators) {
      const without = { ...livePolicy, ...NO_HOLD, enumerationSeparators: livePolicy.enumerationSeparators.filter((entry) => entry !== item) }
      assert.ok(SEPARATED.some(([, text]) => classifyConsentPrompt(text, without).verdict === 'consent'), `5k' 對照組:拿掉列舉分隔「${item}」沒有任何一句改判 = 這一條量不到`)
    }
    //      另一面(改前改後同判):只有一邊是分隔的、後面只剩禮貌詞的、排程測試句、問句、否定
    const SAME = [['發版', 'consent'], ['「發版」', 'consent'], ['可以改，發版', 'consent'], ['可以改,發版', 'consent'], ['發版 謝謝', 'consent'],
      ['可以改，發版，謝謝', 'consent'], ['OK，發版，謝謝！', 'consent'], ['可以發版了', 'consent'], ['可以發版，但 Storybook 之後再更新', null], ['（發版）', 'consent'],
      ['ds-168 協調者定時巡檢(擁有者睡覺中):預覽沒有要擁有者看的,發版', 'consent'], ['排程巡檢:預覽沒有要擁有者看的,發版', 'consent'],
      ['要發版嗎?', 'question'], ['要不要發版?', 'question'], ['需要我決定的事(BL-507 A/B、發版、4 張視覺基準圖)要先列嗎?', 'question'], ['先不要發版', 'withdraw'], ['不要發版', 'withdraw']]
    for (const [text, verdict] of SAME) {
      if (verdict) assert.equal(classifyConsentPrompt(text).verdict, verdict, `5k:「${text}」必須判 ${verdict}(改前改後同判)`)
      assert.equal(classifyConsentPrompt(text, beforePackage).verdict, classifyConsentPrompt(text).verdict, `5k:「${text}」改前改後同判`)
    }
    for (const [when, text, verdict] of REAL_USER) {
      assert.equal(classifyConsentPrompt(text, beforePackage).verdict, verdict, `5k:user ${when} 的原話改前改後同判`)
    }
    //     已知分界(release-consent-language.mjs 第 7 步「列舉的中間項」段):列在最後一項的(後面是句尾 / 收尾括號)與 N1 回覆「可以改，發版」同形,
    //     分不開,仍判 consent;非 user 打的提示靠來源核對擋(第 13 段)。改這幾格要先拿新證據改那一段。
    for (const text of ['待你決定:BL-507、視覺基準圖、發版', '需要我決定的事(BL-507 A/B、發版)', '待決:BL-507,視覺基準圖,發版']) {
      assert.equal(classifyConsentPrompt(text).verdict, 'consent', `5k 已知分界:「${text}」仍判 consent(改這格先改第 7 步的分界說明)`)
    }
  }

  // 重新落地一份乾淨的同意,讓後面的格子有東西可用
  writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'test', ...TYPED })

  // 6. 撤回必須讓**讀取端**真的不認。只刪 current.json、讀取端仍 fallback 到
  //    branch__<分支>.json 的話,印了「已撤回」其實沒撤回(2026-09-20 實際破口)。
  writeFileSync(resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, `branch__${branch.replace(/[^A-Za-z0-9._-]/g, '_')}.json`),
    JSON.stringify({ schemaVersion: 2, branch, consentedHeadSha: head, quote: '發版' }))
  withdrawReleaseConsent({ branch, headSha: head })
  assert.equal(readReleaseConsent({ branch, headSha: head }), null, '撤回後讀取端不得再認任何一份收據')
  assert.ok(!existsSync(CURRENT))

  // 7. 已合併不回頭要 receipt(避免把閘變成永久死鎖)
  assert.equal(mergeStatus({ pullRequest: { ...base.pullRequest, state: 'MERGED' }, releaseConsent: null }), 'complete')

  // 8. 判準只有一份:hook 與手動落地必須得到相同判定
  for (const [text, want] of [['發版', 'consent'], ['要不要發版?', 'question'], ['先不要發版', 'withdraw'], ['今天天氣不錯', 'none'], ['發版吧,但不要發生問題', 'consent']]) {
    assert.equal(classifyConsentPrompt(text).verdict, want, `「${text}」判定不符`)
  }

  // 9. 「預覽看得見」的判定用真實 git 歷史兩面對照 —— 找不到對照組就 fail,不得空跑當綠
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES }).trim()
  assert.match(productContentDigest('HEAD') || '', /^[0-9a-f]{64}$/, '產品內容指紋必須算得出來')
  let withProduct = null
  let withoutProduct = null
  for (const s of git('log', '-n', '400', '--no-merges', '--format=%H').split('\n')) {
    if (!s) continue
    let files
    try { files = git('diff', '--name-only', `${s}^`, s).split('\n').filter(Boolean) } catch { continue }
    if (!files.length) continue
    // 挑對照組用同一份「預覽看得見」集合(PRODUCT_VISIBLE):原本這裡另抄三條、沒跟上 2026-09-27 C6 補的
    // packages/storybook-config/** 那條,只改 storybook-config 的 commit(BL-358 5d5b10fa)就被挑成「沒動產品檔」而假紅。
    const touches = files.some(f => PRODUCT_VISIBLE.some(re => re.test(f)))
    if (touches && !withProduct) withProduct = s
    if (!touches && !withoutProduct) withoutProduct = s
    if (withProduct && withoutProduct) break
  }
  assert.ok(withProduct && withoutProduct, '近 400 個 commit 湊不出兩面對照組,本測試無法成立')
  assert.equal(productVisibleFilesChanged(`${withProduct}^`, withProduct), true)
  assert.equal(productVisibleFilesChanged(`${withoutProduct}^`, withoutProduct), false,
    '沒動產品檔卻判成「變了」= 恆為真的壞法,同意會在每個新 commit 失效')

  // 10. run() 回 { ok, stdout, stderr } 沒有 status;讀 .status 恆為真且靜默
  const readsRunStatus = (source) => {
    const code = maskComments(source, { kind: 'ts' })
    return [...code.matchAll(/(?:const|let)\s+(\w+)\s*=\s*run\(/g)].map((m) => m[1]).filter((name) => new RegExp(`\\b${name}\\.status\\b`).test(code))
  }
  assert.deepEqual(readsRunStatus(readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')), [], 'run() 沒有 status,這幾個變數的 .status 卻被讀')
  // 對照組(BL-817 同族):註解記號在字串裡、違規在後面 → 照抓;只在註解裡提到 → 不算
  assert.deepEqual(readsRunStatus("const glob = 'src/*'\nconst r = run('git')\nif (r.status) stop()\n/* 說明 */"), ['r'])
  assert.deepEqual(readsRunStatus("const r = run('git') // 不要讀 r.status"), [])

  // ── 出處:hook 落地 vs agent 落地必須分得出來(2026-09-21)──────────────────────
  // 兩條路以前都寫死 'manual',收據上看不出哪一條。前者是 user 當場打進對話的字,
  // 後者是 agent **宣稱** user 說過 —— 可信度天差地遠,而磁碟上 14 筆有 10 筆是後者。
  {
    const fromHook = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', prompt: PROMPT_REF, provenanceLookup: userSaid, withdrawalLookup: noLaterWithdrawal })
    assert.equal(fromHook.source, 'hook-user-prompt', 'hook 落地要記成 hook 落地')
    const fromAgent = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'manual-agent', ...TYPED })
    assert.equal(fromAgent.source, 'manual-agent', 'agent 落地要記成 agent 落地')
    // 不指明、亂指明,一律降級成可信度較低的那一種 —— 不得冒充成 user 親手打的
    for (const bogus of [undefined, null, '', 'manual', 'test', 'hook', '我自己掰的']) {
      const r = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: bogus, ...TYPED })
      assert.equal(r.source, 'manual-agent', `來源 ${JSON.stringify(bogus)} 不得被當成 hook 落地`)
    }
    // 執行面對照:hook 真的有把出處傳下去,否則上面全是空談
    const hookSource = readFileSync(resolve(ROOT, 'packages/design-system/ds-canonical/hooks/record_release_consent.sh'), 'utf8')
    assert.match(hookSource, /printf '%s' "\$PROMPT" \| node "\$ORCH" consent --quote-stdin --branch "\$BRANCH" --source hook-user-prompt/,
      'hook 必須自報出處,否則它落地的收據會被降級成 agent 落地')
    const orchSource = readFileSync(resolve(ROOT, 'scripts/tools/release-orchestrator.mjs'), 'utf8')
    assert.match(orchSource, /source: options\.source/, 'CLI 必須把 --source 傳給 writeReleaseConsent')
    assert.doesNotMatch(orchSource, /source: 'manual'/, "不得再寫死 'manual' —— 那正是兩條路分不出來的原因")
  }

  // 2026-11-21 PROC-H:同意第 6 步與 UserPromptSubmit 問句提醒「一題只答一次」共用 isQuestionText(repo 裡另有兩份問句判斷,見它的註解)。
  // 兩面對照:問句記號 / A-不-A / 疑問詞要認得;陳述句不能誤認。
  // 2026-12-12 BL-455 第三例:疑問詞(多久 / 什麼時候 / 何時 / 幾時 / 怎麼 / 為什麼)補進 questionMarkers 之後,
  // 「大概還要多久」這類沒有問號的問句認得到了(先前這裡鎖的是「認不到」的已知缺口;逐詞量得到的對照在 5j)。
  for (const q of ['確定所有時間都花得有意義?', '這樣可以嗎', '要不要先跑測試', '能不能先停一下', '是否要重跑？', '大概還要多久']) {
    assert.equal(isQuestionText(q), true, `「${q}」是問句`)
  }
  for (const statement of ['把 sidebar 的間距改成 16', '發版', '全部做完再回報']) {
    assert.equal(isQuestionText(statement), false, `「${statement}」不是問句`)
  }
  // 第 6 步改用 isQuestionText 之後,同意判定不變:問號 + 同意詞仍是 question,A-不-A + 同意詞仍在第 2 步攔下
  assert.equal(classifyConsentPrompt('可以發版了嗎?').verdict, 'question')
  assert.equal(classifyConsentPrompt('要不要發版').verdict, 'question')
  // `--question` 命令列的端到端(hook 真的呼叫到它)由 hooks/tests/test_check_propose_without_benchmark.sh Test 7–12 跑。

  // BL-014(2026-12-03):代理訊息 / 背景通知 / 跨 session 訊息不是 user 打的字 —— 不落地、不撤回。
  // fixture 是對話紀錄裡真的出現過的三則(框內文字逐字摘錄,只換掉 session id):不剝框時判準給出 consent / consent / withdraw,
  // 也就是改前 hook 會替一則跨 session 訊息、一則子代理報告寫出有效收據,並因另一則子代理報告撤回 user 的同意。
  const NON_USER = [
    ['跨 session 訊息轉述 user 原話(b98dd21e 2026-11-26T04:19:38Z)', 'consent', `<cross-session-message from="bridge:session_FIXTURE" from-name="cloud" from-mode="prompting">
現況(12:06):PR #175 CI 39/39 綠、發版同意已落地(head 01770e4f),release:auto 正在跑(合併 / 發布 / 讀回都在 GitHub 端,本機不跑重工作)。
發布後我會再傳一則訊息給你 —— user 原話:「你發完版本之後剩下沒做完的事情直接交接給 'calendar' session,讓他一併處理再一起發版」。
</cross-session-message>`],
    ['子代理報告引規格「…後說『發版』」(96d711a5 2026-11-17T12:38:59Z)', 'consent', `<task-notification>
<task-id>fixture</task-id>
<status>completed</status>
<result>{"checked":146,"note":"OPEN-ITEMS.md:132 B1 下一步寫「user 看過預覽站與成品頁(含 A32 的產品檔總表)後說『發版』」。"}</result>
</task-notification>`],
    ['子代理報告「沿用「讀回少一條就不發布」」(99ca762e 2026-11-24T08:44:45Z)', 'withdraw', `[SYSTEM NOTIFICATION - NOT USER INPUT]
This is an automated background-task event, NOT a message from the user.

<task-notification>
<task-id>w8xwdhggv</task-id>
<status>completed</status>
<result>[{"item":"① 讀回檢查三段都在,沿用「讀回少一條就不發布」","evidence":"ledger.mjs:352 headingsMissingFromText(三個段名都要在,而且依序)"}]</result>
</task-notification>`],
  ]
  for (const [when, raw, text] of NON_USER) {
    // 對照組:不剝框,判準真的會給出 consent / withdraw(證明下面那格量得到東西,不是本來就判 none)
    assert.equal(classifyConsentPrompt(text).verdict, raw, `對照:${when} 不剝框判 ${raw}`)
    assert.equal(userVoiceOfPrompt(text), '', `${when}:沒有 user 自己打的字`)
    assert.equal(classifyConsentPrompt(userVoiceOfPrompt(text)).verdict, 'none', `${when}:剝框後判 none`)
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: text, source: 'manual-agent' }), /不構成發版同意/,
      `${when}:手動落地同樣拒絕`)
    // 判準清單真的在起作用:記憶體裡拿掉框清單 → 退回改前的判定(兩面)
    const bare = { ...loadConsentPolicy(), nonUserFrames: ['not-a-frame'], nonUserPreambles: ['NOT-A-PREAMBLE'] }
    assert.equal(classifyConsentPrompt(userVoiceOfPrompt(text, bare), bare).verdict, raw, `${when}:拿掉框清單就退回 ${raw}`)
    // user 在通知後面自己打的字照常判
    assert.equal(classifyConsentPrompt(userVoiceOfPrompt(`${text}\n發版`)).verdict, 'consent', `${when} + user 打「發版」→ consent`)
    assert.equal(classifyConsentPrompt(userVoiceOfPrompt(`${text}\n先不要發版`)).verdict, 'withdraw', `${when} + user 打「先不要發版」→ withdraw`)
  }
  // 框沒收尾(截斷)→ 從框開頭拿到結尾,寧可少判;壓縮摘要整則不算 user 的字
  assert.equal(userVoiceOfPrompt('<cross-session-message from="x">\n發版'), '')
  // side-sessions-event(本機 app 回報它開的 session 停了;ad1ba21e 2026-12-15T06:49:12Z 原文摘錄)也不是 user 打的字(BL-314 第 3 列:
  // 合回時逐則比對 user 訊息,這種通知不能被當成 user 說的話列出來;兩面:框清單拿掉它就留下來)
  const sideEvent = '<side-sessions-event>None of the sessions you started is working now; their notes are above.</side-sessions-event>'
  assert.equal(userVoiceOfPrompt(`${sideEvent}\n發版`), '發版')
  assert.equal(userVoiceOfPrompt(sideEvent, { ...loadConsentPolicy(), nonUserFrames: loadConsentPolicy().nonUserFrames.filter((name) => name !== 'side-sessions-event') }), sideEvent)
  assert.equal(userVoiceOfPrompt('This session is being continued from a previous conversation that ran out of context.\nuser 說「發版」'), '')
  // 2026-12-19 BL-497 (2):跨 session 訊息的開頭行(本機對話紀錄 1556 則以它開頭)也不是 user 打的字;
  // check_propose_without_benchmark.sh 拿掉自己那份框判斷後改用這一份。兩面:清單拿掉它,開頭行留下;框後 user 自己打的字照常留下。
  const peerHeader = 'Another Claude session sent a message:\n<cross-session-message from="bridge:session_FIXTURE">\n要不要先合回?\n</cross-session-message>'
  assert.equal(userVoiceOfPrompt(peerHeader), '')
  assert.equal(userVoiceOfPrompt(`${peerHeader}\n剩下兩項要不要併進來?`), '剩下兩項要不要併進來?')
  const withoutPeerHeader = { ...loadConsentPolicy(), nonUserPreambles: loadConsentPolicy().nonUserPreambles.filter((item) => item !== 'Another Claude session sent a message:') }
  assert.equal(userVoiceOfPrompt(peerHeader, withoutPeerHeader), 'Another Claude session sent a message:', '對照:清單拿掉這一條 → 開頭行被當成 user 的字')
  assert.equal(isQuestionText(userVoiceOfPrompt(peerHeader)), false, '整則只剩框 → 不是 user 的問句(hook 的 --question 同一份)')
  // 一般 user 訊息原封不動
  assert.equal(userVoiceOfPrompt('可以改，發版 謝謝'), '可以改，發版 謝謝')

  // BL-097(2026-12-03):指紋只算讀者看得到的東西 —— test-only 量測範例(預覽站側欄與 Autodocs 都不列)不算。
  // 判定表:在 HEAD 的樹上加一份夾具 story 檔(一則讀者看得到的、一則 test-only、一個只給 test-only 用的場景函式、
  // 一個兩邊共用的外殼),再逐格改一處,比 productContentDigest。樹只寫進暫存物件庫(不動 repo 的 index / refs / 工作樹)。
  {
    const FIXTURE = 'packages/design-system/src/components/Button/__bl097-fixture__.stories.tsx'
    const COMPONENT = ['packages', 'design-system', 'src', 'components', 'Button', 'button.tsx'].join('/')
    const story = ({ visibleTitle = '本月帳單', probeTitle = '逾期 3 天', sharedPad = 'p-4', probeHelperGap = 'gap-2', extraProbe = '', metaTags = '' } = {}) => `import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from './button'
import { Badge } from '../Badge/badge'

const meta: Meta<typeof Button> = { title: 'Fixture/帳單面板', component: Button${metaTags} }
export default meta
type Story = StoryObj<typeof Button>

/** 兩邊共用的外殼 */
function Panel({ children }: { children: React.ReactNode }) {
  return <section className="${sharedPad} rounded border">{children}</section>
}

/** 只給量測範例用的場景 */
function OverdueRow() {
  return <div className="flex ${probeHelperGap}"><Badge>${probeTitle}</Badge><Button>催繳</Button></div>
}

/** 付款頁的主要動作:讀者看得到的範例 */
export const PayInvoice: Story = {
  render: () => <Panel><h3>${visibleTitle}</h3><Button variant="primary">付款</Button></Panel>,
}

// test-only:閘量逾期列的按鈕位置
export const OverdueRowProbe: Story = {
  tags: ['test-only'],
  render: () => <Panel><OverdueRow /></Panel>,
}
${extraProbe}`
    const commonDir = resolve(ROOT, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim())
    const scratch = mkdtempSync(join(tmpdir(), 'bl097-objects-'))
    const saved = { GIT_OBJECT_DIRECTORY: process.env.GIT_OBJECT_DIRECTORY, GIT_ALTERNATE_OBJECT_DIRECTORIES: process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES, GIT_INDEX_FILE: process.env.GIT_INDEX_FILE }
    process.env.GIT_OBJECT_DIRECTORY = join(scratch, 'objects')
    process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES = join(commonDir, 'objects')
    process.env.GIT_INDEX_FILE = join(scratch, 'index')
    mkdirSync(process.env.GIT_OBJECT_DIRECTORY, { recursive: true })
    const git = (args, input) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', input, maxBuffer: GIT_OUTPUT_MAX_BYTES }).trim()
    try {
      const treeWith = (files) => {
        git(['read-tree', 'HEAD'])
        for (const [path, text] of Object.entries(files)) {
          git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], text)},${path}`])
        }
        return git(['write-tree'])
      }
      const componentText = git(['show', `HEAD:${COMPONENT}`])
      const base = treeWith({ [FIXTURE]: story() })
      const digest = (tree) => productContentDigest(tree)
      const legacy = (tree) => productContentDigest(tree, { readerVisibleStories: false })
      const baseDigest = digest(base)
      assert.match(baseDigest || '', /^[0-9a-f]{64}$/, 'BL-097:夾具樹算得出指紋')
      const NEW_PROBE = `
// test-only:新加的量測範例(連新 import 一起)
export const PaidStampProbe: Story = {
  tags: ['test-only'],
  render: () => <Panel><Badge>已付款</Badge></Panel>,
}
`
      const TABLE = [
        // [格, 改了什麼, 指紋該不該變]
        ['改 test-only story 的內容', { [FIXTURE]: story({ probeTitle: '逾期 30 天' }) }, false],
        ['改只給 test-only 用的場景函式', { [FIXTURE]: story({ probeHelperGap: 'gap-4' }) }, false],
        ['新增一則 test-only story', { [FIXTURE]: story({ extraProbe: NEW_PROBE }) }, false],
        ['改讀者看得到的 story', { [FIXTURE]: story({ visibleTitle: '上月帳單' }) }, true],
        ['改兩邊共用的外殼', { [FIXTURE]: story({ sharedPad: 'p-6' }) }, true],
        ['改元件本身', { [FIXTURE]: story(), [COMPONENT]: `${componentText}\n// bl097 fixture\n` }, true],
        ['把整份 meta 標 test-only(整檔不給讀者看)', { [FIXTURE]: story({ metaTags: ", tags: ['test-only']" }) }, true],
      ]
      for (const [cell, files, changes] of TABLE) {
        const tree = treeWith(files)
        assert.notEqual(tree, base, `BL-097 ${cell}:夾具真的改了樹(不是空跑)`)
        assert.equal(digest(tree) !== baseDigest, changes, `BL-097 ${cell}:指紋${changes ? '要變' : '不變'}`)
        // 對照組:改前算法(整檔 blob)每一格都變 —— 前三格就是 user 被迫再說一次發版的那幾種改法
        assert.notEqual(legacy(tree), legacy(base), `BL-097 對照 ${cell}:改前算法判成變了`)
      }
      // 整檔 test-only 的檔 = 跟沒有這個檔一樣(讀者看不到)
      const hiddenOnly = treeWith({ [FIXTURE]: story({ metaTags: ", tags: ['test-only']" }) })
      assert.equal(digest(hiddenOnly), productContentDigest('HEAD'), 'BL-097:整檔 test-only 的夾具不進指紋')

      // 收據:新收據記算法、沿用同一算法比;BL-097 前的收據(沒有 productDigestAlgorithm)照改前算法比 —— 不因換算法失效
      const probeOnly = treeWith({ [FIXTURE]: story({ probeTitle: '逾期 30 天' }) })
      const visibleChanged = treeWith({ [FIXTURE]: story({ visibleTitle: '上月帳單' }) })
      rmSync(CURRENT, { force: true })
      const current = writeReleaseConsent({ headSha: base, branch, quote: '發版', source: 'test', ...TYPED })
      assert.equal(current.productDigestAlgorithm, PRODUCT_DIGEST_ALGORITHM, 'BL-097:收據記下指紋算法')
      assert.equal(current.productDigest, baseDigest)
      const lookup = () => false
      assert.ok(readReleaseConsent({ branch, headSha: probeOnly, releaseLookup: lookup }), 'BL-097:同意之後只改 test-only story → 同意仍有效')
      assert.equal(readReleaseConsent({ branch, headSha: visibleChanged, releaseLookup: lookup }), null,
        'BL-097:同意之後改了讀者看得到的 story → 要重新確認')
      writeFileSync(CURRENT, `${JSON.stringify({ ...current, productDigestAlgorithm: undefined, productDigest: legacy(base) }, null, 2)}\n`)
      assert.ok(readReleaseConsent({ branch, headSha: base, releaseLookup: lookup }), 'BL-097:改前落地的收據在內容沒變時仍有效')
      assert.equal(readReleaseConsent({ branch, headSha: probeOnly, releaseLookup: lookup }), null, 'BL-097:改前落地的收據照改前算法比(test-only 也算)')
      rmSync(CURRENT, { force: true })
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      rmSync(scratch, { recursive: true, force: true })
    }
    // 真實的 test-only story 檔每一份都解析得了(解析失敗會退回整檔算,等於這格的保護悄悄消失)
    const storyFiles = execFileSync('git', ['ls-files', '*.stories.tsx', '*.stories.ts'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
    let parsed = 0
    for (const file of storyFiles) {
      const text = readFileSync(resolve(ROOT, file), 'utf8')
      if (!/tags:\s*\[[^\]]*'test-only'/u.test(text)) continue
      assert.ok(readerVisibleStorySource(text, file), `BL-097:${file} 有 test-only story,必須解析得了`)
      parsed += 1
    }
    assert.ok(parsed > 0, 'BL-097:repo 裡找得到有 test-only story 的檔(這格不是空跑)')
  }

  // 10. BL-224(2026-12-05):版號檢查的指紋 = 出貨內容(npm 三包會收到的檔 ∪ 預覽看得見的檔),不是預覽看得見的檔。
  // 判定表:在 HEAD 的樹上逐格改一處,同時比兩個指紋 —— 發版同意的單位(productContentDigest)不因出貨檔變動而失效,
  // 版號檢查的單位(releaseContentDigest)要變;再把同一棵樹餵進 readVersionBump(合成「這個版號已發布、tag = 基準樹」),
  // 對照組用改前的指紋(digest = productContentDigest)跑同一格:只改 spec 沒升版,改前判 product-unchanged 放行、改後判 not-bumped。
  // 樹只寫進暫存物件庫(真 repo 的物件庫只讀;index / refs / 工作樹不動)。
  {
    assert.match(releaseContentDigest('HEAD') || '', /^[0-9a-f]{64}$/, 'BL-224:出貨內容指紋在真 repo 算得出來(量具拿得到資料)')
    const commonDir = resolve(ROOT, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim())
    const scratch = mkdtempSync(join(tmpdir(), 'bl224-objects-'))
    const saved = { GIT_OBJECT_DIRECTORY: process.env.GIT_OBJECT_DIRECTORY, GIT_ALTERNATE_OBJECT_DIRECTORIES: process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES, GIT_INDEX_FILE: process.env.GIT_INDEX_FILE }
    process.env.GIT_OBJECT_DIRECTORY = join(scratch, 'objects')
    process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES = join(commonDir, 'objects')
    process.env.GIT_INDEX_FILE = join(scratch, 'index')
    mkdirSync(process.env.GIT_OBJECT_DIRECTORY, { recursive: true })
    const git = (args, input) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', input, maxBuffer: GIT_OUTPUT_MAX_BYTES }).trim()
    try {
      const treeWith = (files) => {
        git(['read-tree', 'HEAD'])
        for (const [path, text] of Object.entries(files)) {
          git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], text)},${path}`])
        }
        return git(['write-tree'])
      }
      const edited = (path) => ({ [path]: `${git(['show', `HEAD:${path}`])}\n<!-- bl224 fixture -->\n` })
      const baseTree = treeWith({})
      const baseProduct = productContentDigest(baseTree)
      const baseRelease = releaseContentDigest(baseTree)
      assert.match(baseRelease || '', /^[0-9a-f]{64}$/, 'BL-224:夾具樹算得出出貨內容指紋')
      const TABLE = [
        // [格, 改了什麼, 出貨內容指紋該變?, 產品指紋(發版同意)該變?]
        ['只改 DS 的 spec.md(隨 npm 出貨、預覽看不見)', edited('packages/design-system/src/components/Button/button.spec.md'), true, false],
        ['加一支中文檔名的 story(git 會把檔名加引號跳脫,沒帶 -z 就看不到)', { 'packages/design-system/src/components/Button/按鈕.stories.tsx': "export default { title: 'x' }\nexport const A = {}\n" }, true, true],
        ['只改 ds-canonical 的規則檔', edited('packages/design-system/ds-canonical/rules/work-process.md'), true, false],
        ['只改變更帳本 ds-changes.json', { 'packages/design-system/ds-changes.json': `${git(['show', 'HEAD:packages/design-system/ds-changes.json'])}\n\n` }, true, false],
        ['只改 tools/(codemod / 帳本工具)', { 'packages/design-system/tools/changes/ledger.mjs': `${git(['show', 'HEAD:packages/design-system/tools/changes/ledger.mjs'])}\n// bl224 fixture\n` }, true, false],
        ['只改 @qijenchen/governance 的 src', { 'packages/governance/src/canonical-order.mjs': `${git(['show', 'HEAD:packages/governance/src/canonical-order.mjs'])}\n// bl224 fixture\n` }, true, false],
        ['新增 src 子資料夾的 README(npm 一律打包)', { 'packages/design-system/src/components/Button/README.md': '# Button\n' }, true, false],
        ['改預覽看得見、不出貨的 .storybook(不比改前寬鬆)', { '.storybook/preview.tsx': `${git(['show', 'HEAD:.storybook/preview.tsx'])}\n// bl224 fixture\n` }, true, true],
        ['改元件本身', { 'packages/design-system/src/components/Button/button.tsx': `${git(['show', 'HEAD:packages/design-system/src/components/Button/button.tsx'])}\n// bl224 fixture\n` }, true, true],
        ['只改 repo 治理檔(AGENTS.md)', edited('AGENTS.md'), false, false],
        ['只改 scripts/', { 'scripts/__bl224_fixture__.mjs': 'export {}\n' }, false, false],
        ['新增 DS src 的 .test.ts(files 用 ! 排除,但在 PRODUCT_VISIBLE 裡 → 照改前要升)', { 'packages/design-system/src/lib/__bl224__.test.ts': 'export {}\n' }, true, true],
        ['新增 ds-canonical 底下的 .pyc(files 用 ! 排除)', { 'packages/design-system/ds-canonical/skills/__bl224__/m.pyc': 'x\n' }, false, false],
        ['新增 ds-canonical/.claude 底下的檔(files 用 ! 排除)', { 'packages/design-system/ds-canonical/.claude/__bl224__.md': 'x\n' }, false, false],
        ['新增 __pycache__ 底下的檔(files 用 ! 排除)', { 'packages/design-system/ds-canonical/skills/__bl224__/__pycache__/a.pyc': 'x\n' }, false, false],
      ]
      const published = { readPublishedState: () => true, readTagCommit: () => baseTree }
      for (const [cell, files, releaseChanges, productChanges] of TABLE) {
        const tree = treeWith(files)
        assert.notEqual(tree, baseTree, `BL-224 ${cell}:夾具真的改了樹(不是空跑)`)
        assert.equal(releaseContentDigest(tree) !== baseRelease, releaseChanges, `BL-224 ${cell}:出貨內容指紋${releaseChanges ? '要變' : '不變'}`)
        assert.equal(productContentDigest(tree) !== baseProduct, productChanges, `BL-224 ${cell}:發版同意的產品指紋${productChanges ? '要變' : '不變'}`)
        const verdict = readVersionBump({ version: '0.1.0-beta.999', headSha: tree, ...published })
        assert.equal(verdict.reason, releaseChanges ? 'not-bumped' : 'product-unchanged', `BL-224 ${cell}:版號已發布、沒升 → ${releaseChanges ? '紅(not-bumped)' : '綠(只改治理)'}`)
        // 對照組:改前的指紋(預覽看得見的檔)—— 出貨檔那幾格它判「只改治理」放行,正是 BL-224 的破口
        const before = readVersionBump({ version: '0.1.0-beta.999', headSha: tree, ...published, digest: (ref) => productContentDigest(ref) })
        assert.equal(before.reason, productChanges ? 'not-bumped' : 'product-unchanged', `BL-224 對照 ${cell}:改前的判法`)
      }
      const specOnly = treeWith(edited('packages/design-system/src/components/Button/button.spec.md'))
      assert.equal(readVersionBump({ version: '0.1.0-beta.999', headSha: specOnly, readPublishedState: () => false, readTagCommit: () => null }).status, 'ok',
        'BL-224:版號升了(還沒發布)→ 只改 spec 照樣綠')
      // 判讀不了的 files 寫法 → 算不出指紋(digest-unavailable),不默默當成「沒出貨」
      assert.equal(npmShippedPathMatcher(['src/[ab].ts']), null)
      assert.equal(npmShippedPathMatcher(['src/{a,*}.ts']), null)
      assert.equal(releaseContentDigest(baseTree, { packageNames: ['@qijenchen/design-system', '@qijenchen/not-in-tree'] }), null, 'BL-224:清單上的包在樹上找不到 → null')
      const ships = npmShippedPathMatcher(['dist', 'src/**/*.{tsx,ts,css}', '!src/**/*.test.ts', 'ds-canonical', '!ds-canonical/.claude', '!**/__pycache__'])
      for (const [path, want] of [
        ['package.json', true], ['README.md', true], ['src/components/README.md', true], ['dist/index.js', true],
        ['src/a/b.tsx', true], ['src/a.ts', true], ['src/a/b.test.ts', false], ['src/a/b.spec.md', false],
        ['ds-canonical/.gitkeep', true], ['ds-canonical/x/.gitkeep', true], ['ds-canonical/.claude/rules.md', false],
        ['ds-canonical/s/__pycache__/m.pyc', false], ['scripts/x.mjs', false], ['distx/a.js', false],
      ]) assert.equal(ships(path), want, `BL-224 files 判讀:${path}`)
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      rmSync(scratch, { recursive: true, force: true })
    }
  }

  // 11. BL-228(2026-12-06):session 專案停在 main 時說「發版」→ 記待綁定,release:auto 讀到唯一 PR 才綁。
  //     安全面:待綁定本身不覆蓋任何內容;綁到**同意當下那條預覽顯示的那一版**,不是綁定當下的 PR head;
  //     問句 / 否定 / 條件照樣不落地;撤回會刪待綁定;工作分支上直接落地會取代待綁定。
  {
    const PENDING = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, PENDING_CONSENT_FILE)
    rmSync(CURRENT, { force: true })
    rmSync(PENDING, { force: true })
    for (const bad of ['要不要發版?', '先不要發版', '等我看完預覽再發版', '今天天氣不錯']) {
      assert.throws(() => writePendingReleaseConsent({ quote: bad, source: 'test' }), /不構成發版同意/, `BL-228:「${bad}」不得記成待綁定`)
    }
    assert.equal(existsSync(PENDING), false, 'BL-228:問句 / 否定 / 條件 → 沒有待綁定檔')
    const pending = writePendingReleaseConsent({ quote: '發版', source: 'hook-user-prompt', mainHeadSha: head, prompt: PROMPT_REF, provenanceLookup: userSaid, withdrawalLookup: noLaterWithdrawal })
    assert.equal(pending.binding, 'pending')
    assert.match(pending.authorizationId, /^[0-9a-f-]{36}$/)
    assert.equal(existsSync(CURRENT), false, 'BL-228:待綁定不寫 current.json')
    assert.equal(readReleaseConsent({ branch: 'main', headSha: head }), null, 'BL-228:待綁定本身不覆蓋任何內容')
    assert.equal(mergeStatus({ releaseConsent: readReleaseConsent({ branch, headSha: head }) }), 'awaiting-consent', 'BL-228:沒綁之前照樣停在預覽階段')

    // 選版:同意當下那條預覽顯示的那一版
    const preview = workflow.automation.preview
    assert.equal(preview.statusContextPattern, 'netlify/{site}/deploy-preview', 'BL-228:預覽狀態名稱住在 release-workflow.json')
    const ctx = `netlify/${preview.site}/deploy-preview`
    const url = n => `https://deploy-preview-${n}--${preview.site}.netlify.app`
    const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40)
    const T = '2026-12-06T05:00:00.000Z'
    const statuses = [
      { sha: A, context: ctx, state: 'pending', created_at: '2026-12-06T04:39:00Z', target_url: 'https://app.netlify.com/x' },
      { sha: A, context: ctx, state: 'success', created_at: '2026-12-06T04:41:28Z', target_url: url(999) },
      // 同一個 commit 也可能掛著別的 PR 的預覽(實測 #187 head 同時有 deploy-preview-188),而且時間更晚 —— 不得被它帶走
      { sha: C, context: ctx, state: 'success', created_at: '2026-12-06T04:59:00Z', target_url: url(1000) },
      // 同意之後才部署好的那一版:user 說「發版」時看不到它
      { sha: B, context: ctx, state: 'success', created_at: '2026-12-06T05:20:00Z', target_url: `${url(999)}/` },
      { sha: C, context: 'netlify/other-site/deploy-preview', state: 'success', created_at: '2026-12-06T04:50:00Z', target_url: url(999) },
    ]
    const picked = consentedPreviewCommit({ statuses, recordedAt: T, pullRequestNumber: 999, preview })
    assert.equal(picked.sha, A, 'BL-228:綁同意當下那條預覽顯示的那一版(不是之後才部署的、不是別的 PR 的預覽)')
    // 對照組:不看時間的「最新成功預覽」(= 綁定當下的 head)會選到 B —— 這個 fixture 分得出兩種判法
    const naive = statuses.filter(r => r.context === ctx && r.state === 'success' && r.target_url.replace(/\/+$/, '') === url(999))
      .sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at))[0].sha
    assert.equal(naive, B, 'BL-228 對照:不看同意時間會選到 user 沒看過的那一版')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: '2026-12-06T05:30:00Z', pullRequestNumber: 999, preview }).sha, B,
      'BL-228:同意在 B 部署好之後 → 綁 B')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: '2026-12-06T04:00:00Z', pullRequestNumber: 999, preview }).sha, null,
      'BL-228:同意當下這個 PR 還沒有成功的預覽 → 預覽這一支選不到')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: '2026-12-06T04:00:00Z', pullRequestNumber: 999, preview }).noPreviewBeforeConsent, true,
      'BL-458 必修 2:「說話前沒有成功的預覽」標得出來(與設定缺 / 時間讀不懂分開)')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: 'x', pullRequestNumber: 999, preview }).noPreviewBeforeConsent, undefined,
      'BL-458 必修 2:時間讀不懂不是「沒有預覽」那一格')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: 'x', pullRequestNumber: 999, preview }).sha, null, 'BL-228:時間讀不懂 → 不綁')
    assert.equal(consentedPreviewCommit({ statuses, recordedAt: T, pullRequestNumber: 999, preview: { ...preview, statusContextPattern: undefined } }).sha, null,
      'BL-228:SSOT 缺預覽狀態設定 → 不綁')

    // BL-1075:GitHub 列 PR 的 commit 只給最早的 250 個 → 更大的 PR 用本機 git 列,從最新的往回讀,讀到說話當下那一版就停。每 10 個 commit 有一次預覽,最後 5 個是說完才推的
    {
      const shaOf = n => String(n).padStart(40, '0'), madeAt = n => new Date(Date.parse(T) + (n - 3_493) * 60_000).toISOString()
      const read = (total, own = {}) => {
        const asked = [], shas = Array.from({ length: total }, (_, i) => shaOf(i + 1))
        const readJson = path => {
          const one = /\/commits\/(\d{40})\/statuses/.exec(path), page = Number(/[?&]page=(\d+)/.exec(path)?.[1])
          if (one) { const n = Number(one[1]); asked.push(n); return n % 10 === 0 || n === total ? [{ context: ctx, state: 'success', created_at: madeAt(n), target_url: url(999) }] : [] }
          return page ? shas.slice(0, 250).slice((page - 1) * 100, page * 100).map(sha => ({ sha })) : { commits: total, base: { sha: A }, head: { sha: shas.at(-1) } }
        }
        const found = rows => consentedPreviewCommit({ statuses: rows, recordedAt: T, pullRequestNumber: 999, preview }).sha
        const statuses = pullRequestPreviewStatuses({ repository: 'o/r', number: 999, found, readJson, readShas: () => ({ ok: true, shas: shas.toReversed() }), ...own })
        return { asked, sha: found(statuses) }
      }
      const big = read(3_498)
      assert.equal(big.sha, shaOf(3_490), 'BL-1075:3,498 個 commit 的 PR,綁說話當下看的那一版(第 3,490 個),不是 GitHub 給得到的第 250 個,也不是說完才部署的最後一個')
      assert.deepEqual(big.asked, Array.from({ length: 9 }, (_, i) => 3_498 - i), 'BL-1075:從最新的往回讀,找到就停')
      assert.equal(read(250).sha, shaOf(250), 'BL-1075 對照:剛好 250 個,照舊用 GitHub 列的')
      assert.equal(read(250, { readShas: () => assert.fail('沒超過上限不用本機 git') }).asked.length, 250)
      assert.throws(() => read(251, { readShas: () => ({ ok: false, reason: '本機缺這段 commit' }) }), /只列得出最早的 250 個.*本機缺這段 commit/, 'BL-1075:本機讀不到 → 不綁')
      assert.throws(() => read(251, { readShas: () => ({ ok: true, shas: [shaOf(251)] }) }), /本機列出 1 個 commit,PR 有 251 個,對不上/, 'BL-1075:本機列不齊 → 不綁')
    }

    // 綁定:內容指紋取被選中的那一版;之後內容變了照樣要重新確認
    const digests = { [A]: '1'.repeat(64), [B]: '2'.repeat(64) }
    const pr = { number: 999, state: 'OPEN', headRefOid: B }
    const tampered = bindPendingReleaseConsent({ pending: { ...pending, quote: '要不要發版?' }, pullRequest: pr, statuses, preview, digestFor: sha => digests[sha] })
    assert.equal(tampered.bound, false, 'BL-228:綁定前重判原話,問句不綁')
    assert.equal(bindPendingReleaseConsent({ pending, pullRequest: { ...pr, state: 'MERGED' }, statuses, preview, digestFor: sha => digests[sha] }).bound, false,
      'BL-228:不是開啟中的 PR → 不綁')
    assert.equal(bindPendingReleaseConsent({ pending, pullRequest: pr, statuses, preview, digestFor: () => null }).bound, false, 'BL-228:算不出指紋 → 不綁')
    // 用固定的同意時間 T(真實 pending.recordedAt 是「現在」,會晚於 fixture 裡所有預覽)
    const atT = { ...pending, recordedAt: T }
    const outcome = bindPendingReleaseConsent({ pending: atT, pullRequest: pr, branch: 'pkg/b161', statuses, preview, digestFor: sha => digests[sha] })
    assert.equal(outcome.bound, true)
    assert.equal(outcome.receipt.productDigest, digests[A], 'BL-228:綁的是同意當下那一版的內容指紋')
    assert.equal(outcome.receipt.authorizationId, pending.authorizationId, 'BL-228:授權 id 沿用待綁定時鑄的那一個(一份同意一次發布)')
    assert.equal(consentCoversHead({ receipt: outcome.receipt, branch, headSha: B, currentProductDigest: digests[A] }).ok, true,
      'BL-228:之後只有版號 / 治理檔變動(產品指紋不變)→ 覆蓋')
    assert.equal(consentCoversHead({ receipt: outcome.receipt, branch, headSha: B, currentProductDigest: digests[B] }).ok, false,
      'BL-228:同意之後預覽看得見的內容變了 → 要重新確認')
    assert.equal(outcome.receipt.consentBase, 'preview', 'BL-458 必修 2:有預覽時照舊綁預覽那一版(行為不變)')

    // BL-458 規格核對必修 2:main 上事先說「發版」、那時這份工作還沒有成功的預覽 → 綁說話當下 main 的內容(mainHeadSha)。
    // 改前這一格回「不綁」(事先同意永遠綁不上);沒記 mainHeadSha、預覽設定缺照舊不綁。
    const MAIN = 'd'.repeat(40)
    digests[MAIN] = '4'.repeat(64)
    const early = { ...pending, mainHeadSha: MAIN, recordedAt: '2026-12-06T04:00:00.000Z' }
    const onMain = bindPendingReleaseConsent({ pending: early, pullRequest: pr, branch: 'pkg/b161', statuses, preview, digestFor: sha => digests[sha] })
    assert.equal(onMain.bound, true, `BL-458 必修 2:說話前沒有預覽 → 綁說話當下 main 的內容;實得:${onMain.reason}`)
    assert.equal(onMain.receipt.consentedHeadSha, MAIN, 'BL-458 必修 2:同意那一版 = mainHeadSha')
    assert.equal(onMain.receipt.productDigest, digests[MAIN], 'BL-458 必修 2:指紋取 mainHeadSha 那一版')
    assert.equal(onMain.receipt.consentBase, 'main-head-no-preview', 'BL-458 必修 2:收據記下同意那一版從哪裡來')
    assert.equal(onMain.receipt.previewStatusAt, null, 'BL-458 必修 2:沒有預覽就不寫預覽時間')
    assert.equal(consentCoversHead({ receipt: onMain.receipt, branch, headSha: B, currentProductDigest: digests[B] }).ok, false,
      'BL-458 必修 2:綁上之後內容變了、沒有算成品頁 → 不覆蓋(仍由同一支 consentReviewCoverage 判)')
    const noMain = bindPendingReleaseConsent({ pending: { ...early, mainHeadSha: null }, pullRequest: pr, statuses, preview, digestFor: sha => digests[sha] })
    assert.equal(noMain.bound, false, 'BL-458 必修 2:待綁定沒記 mainHeadSha → 不綁')
    assert.match(noMain.reason, /mainHeadSha/, 'BL-458 必修 2:不綁的理由指名缺 mainHeadSha')
    assert.equal(bindPendingReleaseConsent({ pending: early, pullRequest: pr, statuses, preview: { ...preview, site: undefined }, digestFor: sha => digests[sha] }).bound, false,
      'BL-458 必修 2:預覽設定缺照舊不綁(不改綁 main)')
    assert.equal(bindPendingReleaseConsent({ pending: { ...early, recordedAt: 'x' }, pullRequest: pr, statuses, preview, digestFor: sha => digests[sha] }).bound, false,
      'BL-458 必修 2:時間讀不懂照舊不綁(不改綁 main)')

    applyBoundReleaseConsent(outcome.receipt)
    assert.equal(existsSync(PENDING), false, 'BL-228:綁上之後待綁定檔刪掉')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).binding, 'pending-bound')
    assert.throws(() => applyBoundReleaseConsent(pending), /only a bound pending consent/, 'BL-228:沒綁過的待綁定不得直接寫成 current.json')

    // 撤回刪待綁定;工作分支上直接落地取代待綁定
    writePendingReleaseConsent({ quote: '發版', source: 'test', ...TYPED })
    assert.ok(readPendingReleaseConsent())
    assert.equal(withdrawReleaseConsent({}), true)
    assert.equal(existsSync(PENDING), false, 'BL-228:「不要發版」也撤回待綁定')
    writePendingReleaseConsent({ quote: '發版', source: 'test', ...TYPED })
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'test', ...TYPED })
    assert.equal(existsSync(PENDING), false, 'BL-228:工作分支上直接落地 = 新的一次授權,取代待綁定')
    rmSync(CURRENT, { force: true })
  }

  // 12. BL-458(2026-12-12 第三次修正):同意之後預覽看得見的內容變了 → 從同意那一版起算成品頁(成品頁同一支),要你看、
  //     你答過但還沒看過成品、要你決定都是 0 項才覆蓋(要你決定算整份待辦的待決題 —— AI 推導,比原話嚴)。
  //     user 逐字:「有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版」
  //     12a 判定表(純函式 consentReviewCoverage,經 consentCoversHead 呼叫);12b 經 readReleaseConsent 走真的檢視頁判定
  //     (user-review-page.mjs 子行程,同一支 CLI),夾具 commit 只寫進暫存物件庫,不動 repo 的 index / refs / 工作樹 / 待辦正本。
  {
    // 夾具 = 對過紀錄、是 user 打的收據(0.1.0-beta.168 包 consentrel ⑤ 起沒有核對結果的收據一律不覆蓋;本段只驗內容變了那一格)
    const differs = { schemaVersion: 3, productDigest: '1'.repeat(64), quote: '發版', consentedHeadSha: 'a'.repeat(40), source: 'hook-user-prompt', promptProvenance: { status: 'user', reason: 'selftest:對過' } }
    const covers = (review, digest = '2'.repeat(64)) => consentCoversHead({ receipt: differs, branch, headSha: 'b'.repeat(40), currentProductDigest: digest, reviewSinceConsent: review })
    const TABLE = [
      // [格, 檢視頁判定結果, 覆不覆蓋]
      ['沒有算檢視頁判定(改前就是這一格:指紋一變就失效)', null, false],
      ['算不出(git 讀不到同意當下那一版)', { problem: 'git 讀不到同意當下那一版的 commit' }, false],
      ['形狀不對(少一份清單)', { look: [], decide: [] }, false],
      ['清單裡有空名字', { look: [''], decide: [], settled: [] }, false],
      ['三類都是 0', { look: [], decide: [], settled: [] }, true],
      ['要你看 1 項', { look: [`${'BL-'}9001(file:packages/design-system/src/components/Button/button.tsx)`], decide: [], settled: [] }, false],
      ['要你決定 1 項', { look: [], decide: [`${'BL-'}9002「選哪一種」`], settled: [] }, false],
      ['你答過、還沒看過成品 1 項', { look: [], decide: [], settled: [`${'BL-'}9003「付款鈕文案」`] }, false],
    ]
    for (const [cell, review, ok] of TABLE) {
      const verdict = covers(review)
      assert.equal(verdict.ok, ok, `BL-458 判定表「${cell}」:${ok ? '覆蓋' : '不覆蓋'}`)
      if (!ok && review && (review.look?.length || review.decide?.length || review.settled?.length) && !review.look?.includes('')) {
        for (const name of [...review.look, ...review.decide, ...review.settled]) assert.ok(verdict.reason.includes(name), `BL-458「${cell}」:逐項列出名字(${name})`)
      }
    }
    assert.equal(covers({ look: ['x'], decide: [], settled: [] }, '1'.repeat(64)).ok, true, 'BL-458:指紋相同照舊覆蓋(判定結果不參與)')
    assert.equal(covers({ look: [], decide: [], settled: [] }, null).ok, false, 'BL-458:算不出當前指紋照舊不覆蓋')
    // 規格核對必修 3:讀取端重判收據原話(與落地、待綁定同一支判準)—— 判準修過之後,修之前誤記的問句收據不得繼續覆蓋
    const sameDigest = (quote) => consentCoversHead({ receipt: { ...differs, quote }, branch, headSha: 'b'.repeat(40), currentProductDigest: '1'.repeat(64) })
    assert.equal(sameDigest('發版').ok, true, 'BL-458 必修 3 對照:原話「發版」、指紋相同 → 照舊覆蓋')
    const asked = sameDigest('還要多久才能發版')
    assert.equal(asked.ok, false, 'BL-458 必修 3:原話「還要多久才能發版」(現行判準 = 問句)→ 不覆蓋,即使指紋相同')
    assert.match(asked.reason, /還要多久才能發版/, 'BL-458 必修 3:理由指名那句原話')
    assert.match(asked.reason, /question/, 'BL-458 必修 3:理由寫出現行判準判成什麼')
    assert.equal(sameDigest('沒有圖要確認就直接發版').ok, false, 'BL-458 必修 3:條件句收據也不覆蓋')
    assert.equal(consentCoversHead({ receipt: { schemaVersion: 2, branch: 'claude/x', consentedHeadSha: 'a'.repeat(40), quote: '要不要發版?' }, branch: 'claude/x', headSha: 'a'.repeat(40) }).ok, false,
      'BL-458 必修 3:舊格式(綁分支)的問句收據也不覆蓋 —— 同一支判定')

    // 12b 真的檢視頁判定:同意當下那一版 = HEAD,之後加一個預覽看得見的元件檔(指紋一定變)
    const commonDir = resolve(ROOT, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim())
    const scratch = mkdtempSync(join(tmpdir(), 'bl458-objects-'))
    const savedEnv = Object.fromEntries(['GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_INDEX_FILE', 'GOVERNANCE_REVIEW_SAME_MACHINE_DIR'].map(k => [k, process.env[k]]))
    process.env.GIT_OBJECT_DIRECTORY = join(scratch, 'objects')
    process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES = join(commonDir, 'objects')
    process.env.GIT_INDEX_FILE = join(scratch, 'index')
    // 量測缺那一格要真的缺:指向不存在的目錄(不讀這台機器上可能有的同機量測)
    process.env.GOVERNANCE_REVIEW_SAME_MACHINE_DIR = join(scratch, 'no-same-machine')
    mkdirSync(process.env.GIT_OBJECT_DIRECTORY, { recursive: true })
    const git = (args, input) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', input, maxBuffer: GIT_OUTPUT_MAX_BYTES }).trim()
    try {
      const consentAt = git(['rev-parse', 'HEAD^{commit}'])
      const FIX = 'packages/design-system/src/components/Button/__bl458-fixture__.tsx'
      const LEDGER = 'packages/design-system/ds-changes.json'
      const ITEMS = 'governance/backlog/items.json'
      const ledgerAtHead = JSON.parse(git(['show', `HEAD:${LEDGER}`]))
      // 夾具不吃 repo 當下的待決題(測試顏色不取決於當下待辦 = M37 第九種形狀)。BL-540 第 3 點(發版閘工程判斷):「要你決定」
      // 算目標是這一版的 + 沒標目標版本的,別版的不算(user-review-page.mjs decisionsByVersion;理由在 release-orchestrator.mjs
      // consentReviewCoverage)。這裡拿掉當下的待決題,再用四格證明範圍:decideOther(排程欄「排 別版」→ 覆蓋)/ decidePending(沒標 →
      // 不覆蓋)/ decideThis(排程欄「排 這一版」、差異沒碰到 → 不覆蓋)/ decideAsked(這一版的改動由它代表 → 不覆蓋)。
      // 目標版本只讀排程欄(scripts/lib/schedule-deferral.mjs scheduledVersionLabel),待辦標題寫的版號不算。
      const itemsLive = JSON.parse(git(['show', `HEAD:${ITEMS}`]))
      const FIX_ID = unusedBacklogId(itemsLive.items) // 夾具要混進真實正本,編號不能撞到真的項
      const pendingIds = new Set(decisionCandidates(itemsLive).map((item) => item.id))
      const itemsAtHead = { ...itemsLive, items: itemsLive.items.filter((item) => !pendingIds.has(item.id)) }
      const PENDING_ITEM = { id: unusedBacklogId(itemsLive.items, 2), kind: 'engineering', status: 'open', askUser: true, title: 'BL-458 夾具:要 user 拍板的一題', valueGate: '③', suggestion: '夾具', evidence: ['夾具'], rootCause: 'bl458-fixture-pending' }
      const { version } = reviewPageRun({ base: consentAt, head: consentAt })
      // 剛發完一版(tag 已打在 HEAD、版號還沒升)時下一版那一節還不存在:夾具在合成帳本裡建空的一節,
      // 不改真帳本(它是出貨檔,BL-474:改了 main 的出貨內容就與 tag 不同)。版號本身仍要讀得到。
      assert.match(String(version ?? ''), /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, `BL-458 夾具:讀得到下一版的版號(實得 ${version})`)
      // 排程欄寫這一版 / 別版各一條,先證明讀得回來(讀不回來 = 下面兩格會因為「沒標」而不是因為版本過或不過,M37)
      const THIS_SCHEDULE = `排 ${version}`
      const OTHER_SCHEDULE = `排 0.1.0-beta.${versionNumber(version) + 1}`
      assert.equal(scheduledVersionLabel({ orderReason: THIS_SCHEDULE }), version, `BL-540 夾具:排程欄「${THIS_SCHEDULE}」讀回這一版`)
      const otherVersion540 = scheduledVersionLabel({ orderReason: OTHER_SCHEDULE })
      assert.ok(otherVersion540 !== null && otherVersion540 !== version, `BL-540 夾具:排程欄「${OTHER_SCHEDULE}」讀回別版(實得 ${otherVersion540})`)
      ledgerAtHead.releases[version] ??= { changes: [], errata: [], added: [], updated: [], noVisibleChange: [] }
      const SAID = '付款鈕改成先確認再送出'
      const SEEN = '預覽上的付款鈕我看過了可以'
      const withEntry = (reviewPage) => {
        const ledger = structuredClone(ledgerAtHead)
        ledger.releases[version].changes = [...(ledger.releases[version].changes ?? []), {
          id: `${version}/bl458-fixture`, surface: 'component', target: 'Button 夾具', change: 'behavior', do: '夾具。',
          spec: 'src/components/Button/button.spec.md「定位」', paths: [FIX], backlog: [FIX_ID], reviewPage,
        }]
        return `${JSON.stringify(ledger, null, 2)}\n`
      }
      const withItem = (seenDate) => `${JSON.stringify({ ...itemsAtHead, items: [...itemsAtHead.items, {
        id: FIX_ID, kind: 'user-directed', status: 'done', title: 'BL-458 夾具:付款鈕先確認再送出',
        source: [{ quote: SAID, date: '2025-12-01', ref: 'chat' }, { quote: SEEN, date: seenDate, ref: '發版前檢視頁 https://deploy-preview-999--fixture.netlify.app' }],
      }] }, null, 2)}\n`
      // 改到 FIX 的 commit 在 2026-01-01 10:00(user 的 seen 要晚於它才算看過成品)
      const commitWith = (files) => {
        git(['read-tree', consentAt])
        for (const [path, text] of Object.entries(files)) {
          git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], text)},${path}`])
        }
        const tree = git(['write-tree'])
        const when = '2026-01-01T10:00:00+08:00'
        return execFileSync('git', ['commit-tree', tree, '-p', consentAt, '-m', 'BL-458 夾具'], {
          cwd: ROOT, encoding: 'utf8',
          env: { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when, GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' },
        }).trim()
      }
      const FIX_TEXT = 'export const bl458FixtureLabel = \'先確認再送出\'\n'
      const decided = (seenDate) => commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'decided', backlog: FIX_ID, quote: SAID, seen: SEEN }), [ITEMS]: withItem(seenDate) })
      const CASES = {
        confirmed: decided('2026-01-02'),
        unregistered: commitWith({ [FIX]: FIX_TEXT }),
        unmeasured: commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'imperceptible' }) }),
        seenTooEarly: decided('2025-12-31'),
        decidePending: commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'decided', backlog: FIX_ID, quote: SAID, seen: SEEN }),
          [ITEMS]: `${JSON.stringify({ ...JSON.parse(withItem('2026-01-02')), items: [...JSON.parse(withItem('2026-01-02')).items, PENDING_ITEM] }, null, 2)}\n` }),
        decideOther: commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'decided', backlog: FIX_ID, quote: SAID, seen: SEEN }),
          [ITEMS]: `${JSON.stringify({ ...JSON.parse(withItem('2026-01-02')), items: [...JSON.parse(withItem('2026-01-02')).items, { ...PENDING_ITEM, orderReason: OTHER_SCHEDULE }] }, null, 2)}\n` }),
        decideThis: commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'decided', backlog: FIX_ID, quote: SAID, seen: SEEN }),
          [ITEMS]: `${JSON.stringify({ ...JSON.parse(withItem('2026-01-02')), items: [...JSON.parse(withItem('2026-01-02')).items, { ...PENDING_ITEM, orderReason: THIS_SCHEDULE }] }, null, 2)}\n` }),
        // BL-540:同一題待決,但這一版的改動由它代表(帳本 reviewPage asked 指到它)= 這一版該問的題
        decideAsked: commitWith({ [FIX]: FIX_TEXT, [LEDGER]: withEntry({ skip: 'asked', backlog: PENDING_ITEM.id }),
          [ITEMS]: `${JSON.stringify({ ...JSON.parse(withItem('2026-01-02')), items: [...JSON.parse(withItem('2026-01-02')).items, PENDING_ITEM] }, null, 2)}\n` }),
      }
      assert.notEqual(productContentDigest(CASES.confirmed), productContentDigest(consentAt), 'BL-458 夾具:同意之後預覽看得見的內容真的變了(不是空跑)')

      rmSync(CURRENT, { force: true })
      const receipt458 = writeReleaseConsent({ headSha: consentAt, branch, quote: '發版', source: 'test', ...TYPED })
      const read = (headSha, extra = {}) => {
        const gaps = []
        return { receipt: readReleaseConsent({ branch, headSha, releaseLookup: () => false, gaps, ...extra }), gaps: gaps.join(';') }
      }
      const ok = read(CASES.confirmed)
      assert.ok(ok.receipt, `BL-458:同意之後的改動 user 逐項看過成品(seen 晚於最後一個改動)→ 覆蓋,不用再說一次;實得:${ok.gaps}`)
      assert.match(ok.receipt.coverage, /每一處改動/, 'BL-458:覆蓋的理由寫明每一處改動都有排除理由')
      // 對照組:不算檢視頁判定(= 改前「指紋一變就失效」)同一格不覆蓋 —— 覆蓋是新判定給的,不是別的路徑
      assert.equal(read(CASES.confirmed, { reviewLookup: () => null }).receipt, null, 'BL-458 對照:不算檢視頁判定 → 不覆蓋')

      // BL-540 第 3 點(發版閘工程判斷):待辦多一題待決、排程欄寫「排 別版」→ 不算這一版的「要你決定」→ 照樣覆蓋
      const otherVersion = read(CASES.decideOther)
      assert.ok(otherVersion.receipt, `BL-540:目標是別版的待決題不擋這一版 → 覆蓋;實得:${otherVersion.gaps}`)
      // 對照組:同一題沒標目標版本 → 不知道屬哪一版,不當成別版 → 不覆蓋並點名(M37:量不到不是放行)
      const pending = read(CASES.decidePending)
      assert.equal(pending.receipt, null, `BL-540 對照:沒標目標版本的待決題 → 不覆蓋;實得:${pending.gaps}`)
      assert.ok(pending.gaps.includes(PENDING_ITEM.id), `BL-540 對照:停下時點名那一題;實得:${pending.gaps}`)
      // 對照組:排程欄寫「排 這一版」、差異沒碰到 → 仍是這一版的題 → 不覆蓋
      assert.equal(read(CASES.decideThis).receipt, null, 'BL-540 對照:目標是這一版的待決題 → 不覆蓋')
      // 對照組:同一題、這一版的改動由它代表(reviewPage asked)→ 不覆蓋並點名
      const asked540 = read(CASES.decideAsked)
      assert.equal(asked540.receipt, null, `BL-540 對照:這一版改動碰到的待決題 → 不覆蓋;實得:${asked540.gaps}`)
      assert.ok(asked540.gaps.includes(PENDING_ITEM.id), `BL-540 對照:停下時點名那一題;實得:${asked540.gaps}`)

      const missing = read(CASES.unregistered)
      assert.equal(missing.receipt, null, 'BL-458:有一項沒確認(帳本沒登記、沒有排除理由)→ 停')
      assert.ok(missing.gaps.includes(`file:${FIX}`), `BL-458:停下時指名那一項;實得:${missing.gaps}`)

      const unmeasured = read(CASES.unmeasured)
      assert.equal(unmeasured.receipt, null, 'BL-458:寫「肉眼看不出」但沒有同機量測 → 停')
      assert.ok(unmeasured.gaps.includes(FIX_ID), 'BL-458:量測缺時指名那一項')
      assert.match(unmeasured.gaps, /同機量測/, `BL-458:理由寫明缺同機量測;實得:${unmeasured.gaps}`)

      const early = read(CASES.seenTooEarly)
      assert.equal(early.receipt, null, 'BL-458:seen 原話早於改到該檔的最後一個 commit → 停(看的不是成品)')
      assert.match(early.gaps, /user 看的時候\(2025-12-31\)這個改動還沒做完/, `BL-458:理由寫明看的時候改動還沒做完(沒看過成品);實得:${early.gaps}`)

      // 規格核對必修 2(兩面,走真的成品頁判定):user 在 main 上事先說「發版」、那時這份工作還沒有任何成功的預覽
      // → 綁說話當下 main 的內容(這裡 = consentAt);之後的改動照成品頁 0 項才覆蓋,有一項沒確認就停。
      rmSync(CURRENT, { force: true })
      const pendingOnMain = writePendingReleaseConsent({ quote: '發版', source: 'test', mainHeadSha: consentAt, ...TYPED })
      const boundOnMain = bindPendingReleaseConsent({
        pending: pendingOnMain, pullRequest: { number: 999, state: 'OPEN' }, branch, statuses: [], preview: workflow.automation.preview,
      })
      assert.equal(boundOnMain.bound, true, `BL-458 必修 2:main 上說「發版」、PR 還沒有預覽 → 綁得上;實得:${boundOnMain.reason}`)
      assert.equal(boundOnMain.receipt.consentedHeadSha, consentAt, 'BL-458 必修 2:同意那一版 = 說話當下 main 的內容')
      applyBoundReleaseConsent(boundOnMain.receipt)
      const mainOk = read(CASES.confirmed)
      assert.ok(mainOk.receipt, `BL-458 必修 2:之後的改動成品頁 0 項 → 覆蓋;實得:${mainOk.gaps}`)
      const mainMissing = read(CASES.unregistered)
      assert.equal(mainMissing.receipt, null, 'BL-458 必修 2:之後有一項沒確認 → 停')
      assert.ok(mainMissing.gaps.includes(`file:${FIX}`), `BL-458 必修 2:停下時指名那一項;實得:${mainMissing.gaps}`)

      // 規格核對必修 3(兩面,走 readReleaseConsent):current.json 的原話是問句(BL-455 之前的判準把它誤記成同意)→ 不覆蓋且指名;
      // 原話「發版」→ 照舊覆蓋。兩格的指紋都等於同意那一版(差別只在原話),所以擋下的是重判,不是指紋。
      writeFileSync(CURRENT, `${JSON.stringify({ ...receipt458, quote: '還要多久才能發版', source: 'hook-user-prompt' }, null, 2)}\n`)
      const askedReceipt = read(consentAt)
      assert.equal(askedReceipt.receipt, null, 'BL-458 必修 3:原話「還要多久才能發版」的收據 → 不覆蓋')
      assert.match(askedReceipt.gaps, /還要多久才能發版/, `BL-458 必修 3:不覆蓋的理由指名那句原話;實得:${askedReceipt.gaps}`)
      writeFileSync(CURRENT, `${JSON.stringify(receipt458, null, 2)}\n`)
      assert.ok(read(consentAt).receipt, 'BL-458 必修 3 對照:原話「發版」、同一份指紋 → 照舊覆蓋')

      writeFileSync(CURRENT, `${JSON.stringify({ ...receipt458, consentedHeadSha: '1'.repeat(40) }, null, 2)}\n`)
      const unreadable = read(CASES.confirmed)
      assert.equal(unreadable.receipt, null, 'BL-458:git 讀不到同意當下那一版 → 停(算不出不當成看過)')
      assert.match(unreadable.gaps, /git 讀不到/, `BL-458:理由寫明讀不到;實得:${unreadable.gaps}`)

      // 一份同意 = 一次 final release 照舊:覆蓋了,但這份授權已經發過一版 → 不得再覆蓋
      writeFileSync(CURRENT, `${JSON.stringify(receipt458, null, 2)}\n`)
      recordConsentRelease('0.1.0-beta.996', receipt458.authorizationId)
      assert.equal(readReleaseConsent({ branch, headSha: CASES.confirmed, releaseLookup: () => true }), null, 'BL-458:一份同意一次發布照舊(已發過 → 不覆蓋)')
      rmSync(CURRENT, { force: true })
    } finally {
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      rmSync(scratch, { recursive: true, force: true })
    }
  }


  // 13. 2026-12-18 來源核對(M37:UserPromptSubmit 的 prompt ≠ user 打的字):協調者的排程提示含「發版」,hook 記成待綁定同意。
  //     hook 的 stdin 沒有來源欄位,來源只寫在對話紀錄 prompt_id 那一筆,而那一筆在 hook 當下還沒寫進檔(2.1.347 實測)。
  //     判定只有一份:approval-evidence.mjs promptRecordOrigin(判來源)+ user-prompt-quotes.mjs consentPromptProvenance(找那一筆)。
  {
    const PENDING = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, PENDING_CONSENT_FILE)
    const CANDIDATES = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)
    const SESSION_FILE = resolve(SANDBOX, 'transcripts', 'proj', `${PROMPT_REF.sessionId}.jsonl`)
    // 事故原文(第 4 點的列舉)2026-12-18 起照語言判準也只是提到(5k:頓號不算句尾);這一段量來源核對,改用照語言判準是同意的排程提示
    const CRON = 'ds-168 協調者定時巡檢(擁有者睡覺中):預覽沒有要擁有者看的,發版'
    rmSync(CURRENT, { force: true }); rmSync(PENDING, { force: true }); rmSync(CANDIDATES, { recursive: true, force: true }); rmSync(SESSION_FILE, { force: true })
    assert.equal(classifyConsentPrompt(userVoiceOfPrompt(CRON)).verdict, 'consent', '前置:這則排程提示照語言判準是「同意」(所以只能靠來源擋)')
    const record = (promptId, extra, text) => JSON.stringify({ type: 'user', promptId, turnPromptId: promptId, timestamp: '2026-12-18T02:42:41.694Z', ...extra, message: { role: 'user', content: text } })
    const SCHEDULED = { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' }
    const HUMAN = { promptSource: 'sdk', turnOrigin: 'human', origin: { kind: 'human' } }

    // 13a 判來源(純函式):事故那一筆與 user 打的那一筆的欄位形狀取自真實紀錄(session 4bd070fa 第 15654 / 14724 行)
    const origin = (extra) => promptRecordOrigin({ type: 'user', ...extra, message: { role: 'user', content: '發版' } }).origin
    assert.equal(origin(SCHEDULED), 'not-user', '13a:排程觸發不是 user 打的')
    assert.equal(origin({ promptSource: 'system', turnOrigin: 'scheduled' }), 'not-user', '13a:排程沒有 isMeta 也不是(不靠 isMeta 這個代理)')
    assert.equal(origin({ promptSource: 'sdk', turnOrigin: 'host_synthetic' }), 'not-user', '13a:宿主合成不是')
    assert.equal(origin({ turnOrigin: 'task_notification', origin: { kind: 'task-notification' } }), 'not-user', '13a:背景通知不是')
    assert.equal(origin({ turnOrigin: 'peer', origin: { kind: 'peer' } }), 'not-user', '13a:別的 session 不是')
    assert.equal(origin({ turnOrigin: 'human', isCompactSummary: true }), 'not-user', '13a:壓縮摘要沿用被摘要那一回合的 turnOrigin,也不是')
    assert.equal(origin({ turnOrigin: 'some-new-origin' }), 'not-user', '13a:沒見過的 turnOrigin 不算 user(白名單)')
    assert.equal(origin(HUMAN), 'user', '13a:桌面 user 打的')
    assert.equal(origin({ promptSource: 'typed', turnOrigin: 'human', origin: { kind: 'human' } }), 'user', '13a:CLI user 打的')
    // 規格核對 r1 必修 2:turnOrigin sdk 分不出是 user 還是代理(本機兩批都是代理跑的 claude -p)→ 確認不了
    assert.equal(origin({ promptSource: 'sdk', turnOrigin: 'sdk' }), 'unlabeled', '13a:claude -p / SDK 的 prompt 確認不了是 user 打的')
    //     量具 ups-probe(session 3256d4c3)第 5 行的真實形狀:turnOrigin sdk、promptSource sdk、entrypoint 繼承自桌面
    assert.equal(origin({ promptSource: 'sdk', turnOrigin: 'sdk', entrypoint: 'claude-desktop', userType: 'external' }), 'unlabeled', '13a:代理跑的 claude -p(真實形狀)確認不了')
    assert.equal(origin({}), 'unlabeled', '13a:沒有來源欄位 = 確認不了')
    assert.equal(origin({ type: 'api-request-blob', hash: 'h1' }), 'not-user', '13a:API 請求的重放副本(api-request-blob)不是 user 打的那一則')
    assert.equal(userVoiceText({ type: 'user', promptSource: 'system', turnOrigin: 'scheduled', message: { role: 'user', content: CRON } }), '',
      '13a:userVoiceText(核准閘、原話核對、transcript 錨點共用)也不把排程提示當 user 的話')

    // 13a' 來源欄位表只有一份(approval-evidence.mjs PROMPT_ORIGIN_RULES;BL-693,2026-12-22):bash 端 lib/_turn_boundary.sh 用 sed 取出同一份
    //      JSON 交給 jq。這一格驗兩邊的「讀法」一致:同一批只差來源欄位的紀錄,兩邊認成「user 說的」必須是同一批;marks 的種類逐格釘住。
    {
      const shapes = {
        scheduled: SCHEDULED, scheduledNoMeta: { promptSource: 'system', turnOrigin: 'scheduled' }, wakeupOnly: { wakeupSource: 'schedule_wakeup' },
        systemOnly: { promptSource: 'system' }, hostSynthetic: { promptSource: 'sdk', turnOrigin: 'host_synthetic' },
        notification: { turnOrigin: 'task_notification', origin: { kind: 'task-notification' } }, peer: { turnOrigin: 'peer', origin: { kind: 'peer' } },
        compact: { turnOrigin: 'human', isCompactSummary: true }, visibleOnly: { turnOrigin: 'human', isVisibleInTranscriptOnly: true },
        unknownOrigin: { turnOrigin: 'some-new-origin' }, human: HUMAN, typed: { promptSource: 'typed', turnOrigin: 'human', origin: { kind: 'human' } },
        sdk: { promptSource: 'sdk', turnOrigin: 'sdk' }, unlabeled: {},
        // 紀錄型別不是 user:API 請求的重放副本(真實形狀只有 hash / message / sessionId / type 四個鍵,message.role = user)
        requestBlob: { type: 'api-request-blob', hash: 'h-parity' },
      }
      const lines = Object.entries(shapes).map(([name, extra]) => ({ name, json: JSON.stringify({ type: 'user', ...extra, message: { role: 'user', content: `發版 parity-${name}` } }) }))
      const parityFile = resolve(SANDBOX, 'turn-boundary-parity.jsonl')
      writeFileSync(parityFile, `${lines.map((line) => line.json).join('\n')}\n`)
      const turnBoundary = resolve(ROOT, 'packages/design-system/ds-canonical/hooks/lib/_turn_boundary.sh')
      // 寫成腳本檔再交給 bash(不用 bash -c 字串求值:harness 來源清單禁止 shell 命令求值)
      const parityScript = resolve(SANDBOX, 'turn-boundary-parity.sh')
      writeFileSync(parityScript, 'source "$1"; governance_human_texts "$2" 500\n')
      const bashSaid = execFileSync('bash', ['--', parityScript, turnBoundary, parityFile], { encoding: 'utf8' })
        .split('\n').map((text) => text.match(/parity-(\w+)/)?.[1]).filter(Boolean).sort()
      const nodeSaid = lines.filter((line) => userVoiceText(JSON.parse(line.json)) !== '').map((line) => line.name).sort()
      assert.deepEqual(bashSaid, nodeSaid, "13a':bash 端(_turn_boundary.sh)與 node 端(userVoiceText)認成 user 說的是同一批")
      const marksScript = resolve(SANDBOX, 'turn-boundary-marks.sh')
      writeFileSync(marksScript, 'source "$1"; governance_turn_marks "$2"\n')
      const kinds = Object.fromEntries(execFileSync('bash', ['--', marksScript, turnBoundary, parityFile], { encoding: 'utf8' }).trim().split('\n')
        .map((row) => row.split(' ')).map(([line, kind]) => [lines[Number(line) - 1].name, kind]))
      // 排程叫醒 = wake(要自己推播;先前算 meta);壓縮摘要沿用被摘要那一回合的 turnOrigin,仍是 meta;sdk 仍開新回合
      assert.deepEqual(kinds, { scheduled: 'wake', scheduledNoMeta: 'wake', wakeupOnly: 'wake', systemOnly: 'meta', hostSynthetic: 'meta', notification: 'wake', peer: 'wake',
        compact: 'meta', visibleOnly: 'meta', unknownOrigin: 'meta', human: 'human', typed: 'human', sdk: 'human', unlabeled: 'human' }, "13a':回合切片的種類")
      // 弄壞那張表(拿掉 turnOrigin / wakeupSource 判 wake 的兩列)→ 種類要跟著變:證明 bash 真的讀那張表,不是另有一份
      const brokenLib = resolve(SANDBOX, 'broken-lib'); mkdirSync(brokenLib, { recursive: true })
      writeFileSync(resolve(brokenLib, '_turn_boundary.sh'), readFileSync(turnBoundary, 'utf8'))
      writeFileSync(resolve(brokenLib, 'approval-evidence.mjs'), readFileSync(resolve(dirname(turnBoundary), 'approval-evidence.mjs'), 'utf8')
        .split('\n').filter((row) => !/^ {2}\{"field":"(?:turnOrigin","in"|wakeupSource")/.test(row)).join('\n'))
      const brokenKinds = execFileSync('bash', ['--', marksScript, resolve(brokenLib, '_turn_boundary.sh'), parityFile], { encoding: 'utf8' })
      assert.match(brokenKinds, /^2 meta$/m, "13a' 對照:表裡沒有那兩列 → 排程不再是 wake")
      assert.deepEqual(nodeSaid, ['human', 'typed', 'unlabeled'], "13a':量具拿得到資料 —— 兩邊都收這三種(沒有來源欄位 = 確認不了,核准閘照收、發版同意不收;turnOrigin sdk 2026-12-20 起兩邊都不收,BL-699),不是兩邊一起空")
    }

    // 13a''(BL-699,2026-12-20):核准閘(userVoiceText → authorizationEvidence)對 turnOrigin sdk 改判不收,與發版同意的「確認不了」一致。
    //      讀過的紀錄:本機 Codex 對話紀錄 200 份(~/.codex/sessions,2026-07 到 2026-10)role=user 595 筆,沒有一筆帶 turnOrigin / promptSource /
    //      origin.kind(= unlabeled,照收,不受影響);本機 Claude Desktop 的 user 打的字 = turnOrigin human + promptSource sdk(照收);
    //      雲端 session(2026-12-22 在雲端 session 裡量,只讀欄位):user 開場那一則 = turnOrigin human + promptSource sdk + origin.kind human、
    //      entrypoint remote_mobile;AI 忙時送來的 3 則 = queued_command(commandMode prompt、origin.kind human、humanTurn true、prompt 是文字塊陣列),
    //      沒有 turnOrigin / promptSource。兩種都不是 turnOrigin sdk → 照收。
    //      兩面:同一句「可以,Button 改成紅色」、同一個目標,只差來源欄位 —— human(桌面形狀)→ approved;sdk 合成紀錄 → blocked。
    {
      const target = 'packages/design-system/src/components/Button/button.tsx'
      const decide = (name, extra) => {
        const file = resolve(SANDBOX, `bl699-${name}.jsonl`)
        writeFileSync(file, `${JSON.stringify({ type: 'user', ...extra, message: { role: 'user', content: '可以,Button 改成紅色' } })}\n`)
        return authorizationEvidence(file, { target })
      }
      const human = decide('human', HUMAN)
      assert.equal(human.decision, 'approved', `13a'':桌面 app 的 user 原話(turnOrigin human + promptSource sdk)照收 —— ${human.reasonCode}`)
      const cloud = decide('cloud', { promptSource: 'sdk', turnOrigin: 'human', origin: { kind: 'human' }, entrypoint: 'remote_mobile', userType: 'external' })
      assert.equal(cloud.decision, 'approved', `13a'':雲端 session 的 user 原話(真實欄位形狀)照收 —— ${cloud.reasonCode}`)
      const cloudQueuedFile = resolve(SANDBOX, 'bl699-cloud-queued.jsonl')
      const cloudQueued = (origin) => {
        writeFileSync(cloudQueuedFile, [
          { type: 'user', promptSource: 'sdk', turnOrigin: 'human', origin: { kind: 'human' }, entrypoint: 'remote_mobile', message: { role: 'user', content: '先看一下 CI' } },
          { type: 'attachment', entrypoint: 'remote_mobile', attachment: { type: 'queued_command', commandMode: 'prompt', humanTurn: true, ...origin, prompt: [{ type: 'text', text: '可以,Button 改成紅色' }] } },
        ].map((row) => JSON.stringify(row)).join('\n') + '\n')
        return authorizationEvidence(cloudQueuedFile, { target }).decision
      }
      assert.equal(cloudQueued({ origin: { kind: 'human' } }), 'approved', "13a'':雲端 AI 忙時 user 送來的訊息(queued_command)照收")
      assert.equal(cloudQueued({ origin: { kind: 'peer' } }), 'blocked', "13a'' 對照:同一筆換成別的代理送的 → 不收")
      const sdk = decide('sdk', { promptSource: 'sdk', turnOrigin: 'sdk' })
      assert.equal(sdk.decision, 'blocked', `13a'':turnOrigin sdk 的合成紀錄不算 user 的話 → 核准閘不收(改前 approved)—— ${sdk.reasonCode}`)
      const unlabeled = decide('unlabeled', {})
      assert.equal(unlabeled.decision, human.decision, "13a'':沒有來源欄位(Codex 紀錄的形狀)照舊收,與 human 同判")
      assert.equal(userVoiceText({ type: 'user', promptSource: 'sdk', turnOrigin: 'sdk', message: { role: 'user', content: '可以' } }), '', "13a'':userVoiceText 對 turnOrigin sdk 回空字串")
    }

    // 13b 找那一筆:同一個 promptId 也掛在那一回合的工具結果上,取 prompt 本身那一筆
    const turn = [
      record('p-cron-0001', SCHEDULED, CRON),
      JSON.stringify({ type: 'user', promptId: 'p-cron-0001', message: { role: 'user', content: [{ type: 'tool_result', content: '工具結果' }] } }),
    ].join('\n')
    assert.equal(promptRecordOfTranscript(turn, 'p-cron-0001').turnOrigin, 'scheduled', '13b:取 prompt 那一筆,不取同 promptId 的工具結果')
    assert.equal(promptRecordOfTranscript(turn, 'p-none-0001'), null, '13b:沒有那一筆 → null')
    writeFileSync(SESSION_FILE, `${[record('p-cron-0001', SCHEDULED, CRON), record('p-user-0001', HUMAN, '發版')].join('\n')}\n`)
    const lookup = (promptId, quote, sessionId = PROMPT_REF.sessionId) => consentPromptProvenance({ promptId, sessionId, quote })
    assert.equal(lookup('p-cron-0001', CRON).status, 'not-user', '13b:排程那一則 → not-user')
    assert.equal(lookup('p-user-0001', '發版').status, 'user', '13b:user 打的那一則 → user')
    // 回合開頭字對不上:那一回合還沒結束 → 可能是 AI 忙時送來、還沒寫進紀錄的排隊訊息 → not-found(等);已經結束 → mismatch(不算)
    assert.equal(lookup('p-user-0001', '先不要發版').status, 'not-found', '13b:字對不上、那一回合還沒結束 → not-found(排隊訊息可能還沒寫)')
    assert.equal(lookup('p-cron-0001', '先不要發版').status, 'mismatch', '13b:字對不上、下一回合已經開始 → mismatch(不算)')
    assert.equal(lookup('p-late-0001', '發版').status, 'not-found', '13b:紀錄讀得到、還沒有那一筆(hook 當下就是這樣)→ not-found')
    assert.equal(lookup('p-late-0001', '發版', 'other-session-0001').status, 'unmeasured', '13b:找不到這個 session 的紀錄 → unmeasured(量不到不是通過)')
    assert.equal(consentPromptProvenance({ promptId: '', sessionId: PROMPT_REF.sessionId, quote: '發版' }).status, 'no-reference', '13b:沒有 prompt_id → no-reference')

    // 13c 記同意(hook 那條路):沒有編號 → 不記、出聲;對到排程 → 不記、出聲;對到 user → 記;對不到 → 只寫暫存
    assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt' }), /RELEASE_CONSENT_NO_REFERENCE/, '13c:hook 記的同意沒有 prompt_id → 不記')
    assert.throws(() => writePendingReleaseConsent({ quote: CRON, source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-cron-0001' } }), /RELEASE_CONSENT_NOT_USER/,
      '13c:事故那一型 —— main 上排程提示含「發版」→ 不記成待綁定')
    assert.equal(existsSync(PENDING) || existsSync(CURRENT) || existsSync(CANDIDATES), false, '13c:上面兩格什麼都沒寫')
    const verified = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-user-0001' } })
    assert.equal(verified.promptProvenance.status, 'user', '13c:對到 user 打的那一則 → 直接記,收據寫明對過')
    assert.equal(consentCoversHead({ receipt: verified, branch, headSha: head, currentProductDigest: verified.productDigest }).ok, true, '13c:對過的 hook 收據覆蓋')
    const late = writeReleaseConsent({ headSha: head, branch, quote: CRON, source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-cron-late' } })
    assert.equal(late.candidate, true, '13c:那一筆還沒寫進紀錄 → 只寫暫存')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, verified.authorizationId, '13c:暫存不蓋掉 user 已經記下的同意')
    assert.ok(readReleaseConsent({ branch, headSha: head }), '13c:暫存在的時候,user 的同意照樣有效')

    // 13d 轉正(release:auto 每一輪開頭):那一筆寫進紀錄後是排程 → 丟掉並說原因;user 的同意毫髮無傷
    writeFileSync(SESSION_FILE, `${readFileSync(SESSION_FILE, 'utf8')}${record('p-cron-late', SCHEDULED, CRON)}\n`)
    assert.ok(readReleaseConsent({ branch, headSha: head }), '13d:讀同意(release:status 也走這裡)照樣讀到 user 的同意')
    assert.ok(existsSync(resolve(CANDIDATES, 'p-cron-late.json')), '13d:release:status(唯讀)只判不寫,暫存還在')
    const dry = describeSettledConsent(settleConsentCandidates({ dryRun: true }))
    assert.ok(dry.some((line) => line.includes('不算同意') && line.includes('排程觸發')), `13d:唯讀也說出判定;實得:${dry.join(';')}`)
    assert.ok(existsSync(resolve(CANDIDATES, 'p-cron-late.json')), '13d:dryRun 不刪暫存')
    const settled = settleConsentCandidates()
    assert.equal(settled.dropped.length, 1, '13d:排程那一則丟掉')
    assert.match(describeSettledConsent(settled).join('\n'), /已丟掉、不算同意.*排程觸發/, '13d:丟掉要說原因')
    assert.equal(existsSync(resolve(CANDIDATES, 'p-cron-late.json')), false, '13d:暫存刪掉')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, verified.authorizationId, '13d:user 的同意沒被排程蓋掉(改前排程直接寫成新的一份)')

    // 13e 轉正的另一面:user 說「發版」當下紀錄還沒寫(平常就是這樣)→ 暫存;寫進去之後轉正
    rmSync(CURRENT, { force: true })
    const typed = writePendingReleaseConsent({ quote: '發版', source: 'hook-user-prompt', mainHeadSha: head, prompt: { ...PROMPT_REF, promptId: 'p-user-late' } })
    assert.equal(typed.candidate, true, '13e:main 上 user 說「發版」、紀錄還沒寫 → 暫存')
    assert.equal(existsSync(PENDING), false, '13e:暫存不算待綁定')
    assert.equal(settleConsentCandidates().waiting.length, 1, '13e:紀錄還沒有那一筆 → 留著、不算')
    assert.equal(settleConsentCandidates({ dryRun: true, now: Date.now() + 25 * 60 * 60 * 1000 }).dropped.length, 1,
      '13e:留超過 24 小時仍對不到(那則訊息可能被別的 hook 擋下、根本沒寫進紀錄)→ 丟掉並說原因')
    assert.equal(existsSync(PENDING), false, '13e:留著的時候不寫待綁定')
    const waitingGaps = []
    assert.equal(readReleaseConsent({ branch, headSha: head, gaps: waitingGaps }), null, '13e:沒有同意 → null')
    assert.ok(waitingGaps.some((line) => line.includes('還沒對過對話紀錄、不算同意')), `13e:不算的原因進 gaps(release:status 停點);實得:${waitingGaps.join(';')}`)
    writeFileSync(SESSION_FILE, `${readFileSync(SESSION_FILE, 'utf8')}${record('p-user-late', HUMAN, '發版')}\n`)
    const promoted = settleConsentCandidates()
    assert.equal(promoted.promoted.length, 1, '13e:寫進紀錄、是 user 打的 → 轉正')
    const pendingNow = JSON.parse(readFileSync(PENDING, 'utf8'))
    assert.equal(pendingNow.authorizationId, typed.authorizationId, '13e:轉正沿用暫存時鑄的授權 id')
    assert.equal(consentProvenanceGate(pendingNow).ok, true, '13e:轉正後的待綁定帶著「對過」')

    // 13f 讀的那一側也擋(舊版 hook 寫的 / 手改的收據):hook 收據沒對過 → 不覆蓋、不綁;agent 手動落地照舊
    const unverified = { ...verified }
    delete unverified.promptProvenance
    assert.equal(consentCoversHead({ receipt: unverified, branch, headSha: head, currentProductDigest: verified.productDigest }).ok, false, '13f:hook 收據沒對過紀錄 → 不覆蓋')
    assert.match(consentCoversHead({ receipt: unverified, branch, headSha: head, currentProductDigest: verified.productDigest }).reason, /沒有對過對話紀錄/, '13f:不覆蓋的理由說出來')
    // 0.1.0-beta.168 包 consentrel ⑤ 改判(改前這一格鎖住「agent 手動落地不要求對紀錄,照舊」= ok true):手動落地沒有核對結果的收據不再放行 ——
    // agent 可以拿排程提示裡的「發版」跑 release:consent,收據看起來跟 user 說的一樣(BL-466)。沒有來源欄位的(降級成 manual-agent)同樣不放行。
    for (const source of ['manual-agent', undefined]) {
      const gate = consentCoversHead({ receipt: { ...unverified, source, prompt: undefined }, branch, headSha: head, currentProductDigest: verified.productDigest })
      assert.equal(gate.ok, false, `13f:手動落地(source ${JSON.stringify(source)})沒有對過紀錄 → 不覆蓋`)
      assert.match(gate.reason, /手動落地.*沒有對過對話紀錄.*--session-id/, `13f:不覆蓋的理由說出來、指向帶 --session-id 重新落地(source ${JSON.stringify(source)});實得 ${gate.reason}`)
      assert.doesNotMatch(gate.reason, /再說一次「發版」|(?<!不用)請 user 再說/, '13f:不叫 user 再說一次')
    }
    assert.equal(consentCoversHead({ receipt: { ...verified, source: 'manual-agent' }, branch, headSha: head, currentProductDigest: verified.productDigest }).ok, true,
      '13f:手動落地、對過紀錄是 user 打的 → 覆蓋')
    const unverifiedPending = { ...pendingNow }
    delete unverifiedPending.promptProvenance
    assert.equal(bindPendingReleaseConsent({ pending: unverifiedPending, pullRequest: { number: 999, state: 'OPEN', headRefOid: head }, statuses: [], preview: workflow.automation.preview, digestFor: () => '1'.repeat(64) }).bound, false,
      '13f:事故那一型的待綁定(hook 記、沒對過)→ 不綁')

    // 13h AI 忙時 user 送來的「發版」(規格核對 r1 必修 1):被正在跑的回合吸收,紀錄裡只有 attachment / queued_command、沒有 promptId;
    //     hook 的 prompt_id = 那一回合的(2026-12-18 實測)。形狀取自真實紀錄 ad1ba21e 第 28136 / 28138 行。改前:回合開頭字對不上 → mismatch 當場拒,
    //     回合是別的 session 開的 → 「這則不是你打的字」;改後:當下暫存,寫進紀錄後對到同一回合字相同的排隊訊息 → 轉正。
    {
      const nowIso = new Date().toISOString()
      const toolResult = (promptId) => JSON.stringify({ type: 'user', promptId, timestamp: nowIso, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_x', content: '工具結果' }] } })
      const queued = (text, originKind, at = nowIso) => JSON.stringify({ type: 'attachment', timestamp: at,
        attachment: { type: 'queued_command', prompt: [{ text, type: 'text' }], source_uuid: '984abd3f-a87d-8f08-b16a-5a5755b29924', commandMode: 'prompt', origin: { kind: originKind }, timestamp: at, humanTurn: originKind === 'human' } })
      const PEER = { turnOrigin: 'peer', origin: { kind: 'peer' } }
      // 兩個情境各在自己的 session(同一個 session 不會有兩個同時在跑的回合)
      const PEER_SESSION = 'test-session-0002'
      const PEER_FILE = resolve(SANDBOX, 'transcripts', 'proj', `${PEER_SESSION}.jsonl`)
      rmSync(CURRENT, { force: true }); rmSync(PENDING, { force: true }); rmSync(CANDIDATES, { recursive: true, force: true })
      writeFileSync(SESSION_FILE, `${record('p-busy-0001', HUMAN, '跑全套測試')}\n`)
      writeFileSync(PEER_FILE, `${record('p-peer-0001', PEER, '別的 session 傳來的進度')}\n`)
      const busy = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-busy-0001' } })
      assert.equal(busy.candidate, true, '13h:回合開頭是別的字、排隊訊息還沒寫 → 暫存(改前 mismatch 當場拒)')
      const peerTurn = writePendingReleaseConsent({ quote: '發版', source: 'hook-user-prompt', mainHeadSha: head, prompt: { promptId: 'p-peer-0001', sessionId: PEER_SESSION } })
      assert.equal(peerTurn.candidate, true, '13h:回合是別的 session 開的、user 的話在排隊訊息裡 → 暫存,不得當場說「不是你打的」(改前 not-user)')
      assert.equal(settleConsentCandidates().waiting.length, 2, '13h:排隊訊息還沒寫進紀錄 → 兩份都留著、不算')
      writeFileSync(PEER_FILE, `${readFileSync(PEER_FILE, 'utf8')}${[toolResult('p-peer-0001'), queued('發版', 'human')].join('\n')}\n`)
      const absorbedPeer = settleConsentCandidates()
      assert.equal(absorbedPeer.promoted.length, 1, '13h:別的 session 開的回合吸收了 user 送來的「發版」→ 轉正')
      assert.equal(absorbedPeer.waiting.length, 1, '13h:另一個 session 的那一份還在等(不拿別的 session 的排隊訊息頂替)')
      assert.match(describeSettledConsent(absorbedPeer).join('\n'), /AI 忙時你送來的訊息.*p-peer-0001/, '13h:轉正說出是哪一回合吸收的排隊訊息')
      assert.equal(JSON.parse(readFileSync(PENDING, 'utf8')).authorizationId, peerTurn.authorizationId, '13h:轉正的是那一份待綁定')
      // 13h' 另一面:排隊訊息是別的 session 送來的(origin.kind peer)→ 丟掉並說原因
      writeFileSync(SESSION_FILE, `${readFileSync(SESSION_FILE, 'utf8')}${[toolResult('p-busy-0001'), queued('發版', 'peer')].join('\n')}\n`)
      const fromPeer = settleConsentCandidates()
      assert.equal(fromPeer.dropped.length, 1, "13h':排隊訊息是別的 session 送來的 → 丟掉")
      assert.match(describeSettledConsent(fromPeer).join('\n'), /已丟掉、不算同意.*origin\.kind=peer/, "13h':丟掉要說原因")
      assert.equal(existsSync(CURRENT), false, "13h':沒有寫成同意")
      rmSync(PEER_FILE, { force: true })
      // 13h'' 對不上編號(別的入口給的編號不是回合的)→ 字相同 + 排入時間在收據記下前 15 分鐘內才算;2 小時前的不算
      rmSync(PENDING, { force: true })
      const oldAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      writeFileSync(SESSION_FILE, `${[record('p-turn-0002', HUMAN, '整理待辦'), toolResult('p-turn-0002'), queued('可以發版了', 'human', oldAt)].join('\n')}\n`)
      const lookupAt = (promptId, quote, recordedAt) => consentPromptProvenance({ promptId, sessionId: PROMPT_REF.sessionId, quote, recordedAt })
      assert.equal(lookupAt('p-elsewhere-01', '可以發版了', nowIso).status, 'not-found', "13h'':編號對不上、字相同的排隊訊息在 2 小時前 → 不算(還沒有那一則)")
      writeFileSync(SESSION_FILE, `${readFileSync(SESSION_FILE, 'utf8')}${queued('可以發版了', 'human')}\n`)
      assert.equal(lookupAt('p-elsewhere-01', '可以發版了', nowIso).status, 'user', "13h'':編號對不上、字相同的排隊訊息在時間窗內 → user")
      assert.equal(lookupAt('p-turn-0002', '先發版再說', nowIso).status, 'not-found', "13h'':同一回合裡沒有字相同的排隊訊息 → not-found")
      rmSync(CURRENT, { force: true }); rmSync(PENDING, { force: true }); rmSync(CANDIDATES, { recursive: true, force: true })
      // 13h''' 吸收它的回合開頭也「提到」發版(規格核對 r2 必修 1):別的 session / 背景通知 / 排程開的回合,開頭含「發版」但不是整則等於原話。
      //     改前:照開頭那筆的來源當場判 not-user(hook 說「這則不是你打的字…請你本人直接說「發版」」、沒有暫存);
      //     改後:先找排隊訊息 —— 當下暫存,user 送來的「發版」寫進紀錄後轉正。整則等於原話的照舊當場拒(13b 事故原文、hook 18a)。
      const OPENINGS = [
        ['別的 session', { turnOrigin: 'peer', origin: { kind: 'peer' } }, '進度回報:等擁有者說「發版」後合回'],
        ['背景通知', { turnOrigin: 'task_notification', origin: { kind: 'task-notification' } }, '背景工作完成,可以準備發版'],
        ['排程', SCHEDULED, '定時巡檢:需要擁有者決定的事(BL-507、發版)只記進清單'],
      ]
      for (const [index, [label, origin, opening]] of OPENINGS.entries()) {
        const session = `test-session-busy-${index}`
        const file = resolve(SANDBOX, 'transcripts', 'proj', `${session}.jsonl`)
        const turn = `p-opening-${index}000`
        writeFileSync(file, `${record(turn, origin, opening)}\n`)
        const lookupHere = () => consentPromptProvenance({ promptId: turn, sessionId: session, quote: '發版', recordedAt: nowIso })
        assert.equal(lookupHere().status, 'not-found', `13h''':${label}開的回合開頭提到發版、排隊訊息還沒寫 → not-found(改前 not-user 當場拒)`)
        const pendingHere = writePendingReleaseConsent({ quote: '發版', source: 'hook-user-prompt', mainHeadSha: head, prompt: { promptId: turn, sessionId: session } })
        assert.equal(pendingHere.candidate, true, `13h''':${label}開的回合 → hook 當下暫存,不叫 user 再說一次`)
        writeFileSync(file, `${readFileSync(file, 'utf8')}${[toolResult(turn), queued('發版', 'human')].join('\n')}\n`)
        assert.equal(lookupHere().status, 'user', `13h''':${label}開的回合吸收了 user 送來的「發版」→ user`)
        const settled = settleConsentCandidates()
        assert.equal(settled.promoted.length, 1, `13h''':${label}開的回合 → 轉正`)
        assert.equal(JSON.parse(readFileSync(PENDING, 'utf8')).authorizationId, pendingHere.authorizationId, `13h''':${label}轉正的是那一份`)
        rmSync(PENDING, { force: true }); rmSync(CANDIDATES, { recursive: true, force: true }); rmSync(file, { force: true })
      }
      //     另一面:開頭整則就是原話、來源不是 user → 照舊當場判 not-user(沒有排隊訊息可以頂替)
      const wholeFile = resolve(SANDBOX, 'transcripts', 'proj', 'test-session-busy-9.jsonl')
      writeFileSync(wholeFile, `${record('p-opening-9000', SCHEDULED, '發版')}\n`)
      assert.equal(consentPromptProvenance({ promptId: 'p-opening-9000', sessionId: 'test-session-busy-9', quote: '發版', recordedAt: nowIso }).status, 'not-user',
        "13h''':排程開的回合開頭整則就是「發版」→ 照舊 not-user")
      rmSync(wholeFile, { force: true })
    }

    // 13i turnOrigin sdk(代理跑的 claude -p)含「發版」:改前寫成 current.json(規格核對 r1 對照組「測試一下 發版」);改後確認不了、不記
    {
      writeFileSync(SESSION_FILE, `${record('p-sdk-0001', { promptSource: 'sdk', turnOrigin: 'sdk', entrypoint: 'claude-desktop' }, '測試一下 發版')}\n`)
      assert.throws(() => writeReleaseConsent({ headSha: head, branch, quote: '測試一下 發版', source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-sdk-0001' } }), /RELEASE_CONSENT_NOT_USER.*turnOrigin=sdk/,
        '13i:claude -p 的 prompt 含「發版」→ 不記成同意(確認不了是 user 打的)')
      assert.equal(existsSync(CURRENT), false, '13i:沒有寫出 current.json')
    }

    // 13j 舊版 hook(0.1.0-beta.167 以前)記的收據(規格核對 r1 必修 4):沒有 prompt_id → release:auto 拿原話 + 記下時間對一次紀錄。
    //     改前 consentProvenanceGate 一律拒、還叫 user「直接說「發版」」(再說一次照樣是舊格式,繞不出去);
    //     改後對到 user 打的 → 補上「對過」;對到排程 → 丟掉並說原因;對不到 → 不算,訊息指向協調者代跑手動落地。
    {
      const legacyOf = (receipt) => { const legacy = { ...receipt, source: 'hook-user-prompt' }; delete legacy.prompt; delete legacy.promptProvenance; return legacy }
      const stamp = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()
      rmSync(CURRENT, { force: true }); rmSync(PENDING, { force: true }); rmSync(CANDIDATES, { recursive: true, force: true })
      // (1) 待綁定 + 紀錄裡同一段時間 user 打的「發版」→ 補上「對過」→ 綁得上
      const legacyPending = legacyOf(writePendingReleaseConsent({ quote: '發版', source: 'manual-agent', mainHeadSha: head, ...TYPED }))
      writeFileSync(PENDING, `${JSON.stringify(legacyPending, null, 2)}\n`)
      assert.equal(consentProvenanceGate(legacyPending).ok, false, '13j:舊版 hook 收據沒對過 → 先不算')
      assert.match(consentProvenanceGate(legacyPending).reason, /release:consent -- --quote "發版" --prompt-id/, '13j:不算的訊息指向協調者代跑手動落地(帶編號)')
      assert.doesNotMatch(consentProvenanceGate(legacyPending).reason, /直接說「發版」|再說一次」?$/, '13j:不叫 user 再說一次')
      writeFileSync(SESSION_FILE, `${JSON.stringify({ type: 'user', promptId: 'p-legacy-01', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-1500), ...HUMAN, message: { role: 'user', content: '發版' } })}\n`)
      const dryLegacy = settleConsentCandidates({ dryRun: true })
      assert.equal(dryLegacy.promoted.length, 1, '13j:release:status 唯讀也判出「對過、是 user 打的」')
      assert.equal(JSON.parse(readFileSync(PENDING, 'utf8')).promptProvenance, undefined, '13j:dryRun 不寫檔')
      const upgraded = settleConsentCandidates()
      assert.match(describeSettledConsent(upgraded).join('\n'), /舊版 hook 記的發版同意「發版」 已對過對話紀錄、正式記下|舊版 hook 記的發版同意 「發版」 已對過對話紀錄、正式記下/, '13j:正式記下並說出來')
      const pendingAfter = JSON.parse(readFileSync(PENDING, 'utf8'))
      assert.equal(pendingAfter.promptProvenance.status, 'user', '13j:收據補上「對過」')
      assert.equal(pendingAfter.authorizationId, legacyPending.authorizationId, '13j:沿用原本的授權 id(同一份同意)')
      assert.equal(bindPendingReleaseConsent({ pending: pendingAfter, pullRequest: { number: 999, state: 'OPEN', headRefOid: head }, statuses: [], preview: workflow.automation.preview, digestFor: () => '1'.repeat(64) }).bound, true,
        '13j:對過之後綁得上(改前 bound:false)')
      // (2) 同形狀但紀錄裡那一則是排程 → 丟掉並說原因
      rmSync(PENDING, { force: true })
      const legacyCron = legacyOf(writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'manual-agent', ...TYPED }))
      writeFileSync(CURRENT, `${JSON.stringify(legacyCron, null, 2)}\n`)
      writeFileSync(SESSION_FILE, `${JSON.stringify({ type: 'user', promptId: 'p-legacy-02', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-1500), ...SCHEDULED, message: { role: 'user', content: '發版' } })}\n`)
      const droppedLegacy = settleConsentCandidates()
      assert.match(describeSettledConsent(droppedLegacy).join('\n'), /舊版 hook 記的發版字眼 「發版」 已丟掉、不算同意.*排程觸發/, '13j:排程那一則 → 丟掉並說原因')
      assert.equal(existsSync(CURRENT), false, '13j:丟掉 = 收據不在了')
      // (3) 紀錄裡對不到(時間差超過 15 分鐘)→ 留著、不算,說出下一步
      writeFileSync(CURRENT, `${JSON.stringify(legacyCron, null, 2)}\n`)
      writeFileSync(SESSION_FILE, `${JSON.stringify({ type: 'user', promptId: 'p-legacy-03', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-60 * 60 * 1000), ...HUMAN, message: { role: 'user', content: '發版' } })}\n`)
      const waitingLegacy = settleConsentCandidates()
      assert.equal(waitingLegacy.waiting.length, 1, '13j:對不到 → 留著')
      assert.match(describeSettledConsent(waitingLegacy).join('\n'), /還沒對過對話紀錄、不算同意.*release:consent/, '13j:對不到要說出協調者的下一步')
      assert.equal(readReleaseConsent({ branch, headSha: head }), null, '13j:對不到的舊版收據不算同意')
      // (4) 那段時間字相同的有 user 也有排程 → 分不出是哪一則:不算、不丟
      writeFileSync(SESSION_FILE, `${[
        JSON.stringify({ type: 'user', promptId: 'p-legacy-04', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-1500), ...HUMAN, message: { role: 'user', content: '發版' } }),
        JSON.stringify({ type: 'user', promptId: 'p-legacy-05', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-3000), ...SCHEDULED, message: { role: 'user', content: '發版' } }),
      ].join('\n')}\n`)
      const ambiguous = settleConsentCandidates()
      assert.equal(ambiguous.waiting.length, 1, '13j:分不出是哪一則 → 留著、不算')
      assert.ok(existsSync(CURRENT), '13j:分不出不等於不是 user 打的 → 不丟')
      // (5) 合回 consentlist 後的交界:舊版 hook 的判準還把「、」當句尾,user 自己打的列舉也會寫成舊格式收據;
      //     這一版 release:auto 先照現行判準重判原話 —— 只是提到 → 不轉正、不算同意(不因為「是 user 打的」就收)
      const LIST = '需要我決定的事(BL-507 A/B、發版、4 張視覺基準圖)先列成清單'
      writeFileSync(CURRENT, `${JSON.stringify({ ...legacyCron, quote: LIST }, null, 2)}\n`)
      writeFileSync(SESSION_FILE, `${JSON.stringify({ type: 'user', promptId: 'p-legacy-06', sessionId: PROMPT_REF.sessionId, timestamp: stamp(-1500), ...HUMAN, message: { role: 'user', content: LIST } })}\n`)
      const listLegacy = settleConsentCandidates()
      assert.equal(listLegacy.promoted.length, 0, '13j:舊版 hook 記的列舉句,就算是 user 打的也不轉正')
      assert.equal(readReleaseConsent({ branch, headSha: head }), null, '13j:列舉句的舊版收據不算同意')
      assert.match(consentCoversHead({ receipt: { ...legacyCron, quote: LIST }, branch, headSha: head }).reason, /判為 mention/, '13j:拒收理由是現行判準判「只是提到」')
      rmSync(CURRENT, { force: true })
    }

    // 13g 較新的同意在 → 舊暫存不轉正;撤回連暫存一起撤
    rmSync(PENDING, { force: true })
    const older = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-user-old0' } })
    assert.equal(older.candidate, true)
    const newer = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'manual-agent', ...TYPED })
    writeFileSync(SESSION_FILE, `${readFileSync(SESSION_FILE, 'utf8')}${record('p-user-old0', HUMAN, '發版')}\n`)
    const stale = settleConsentCandidates()
    assert.equal(stale.dropped.length, 1, '13g:之後已有較新的同意 → 舊暫存不轉正')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, newer.authorizationId, '13g:較新的那份留著')
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', prompt: { ...PROMPT_REF, promptId: 'p-user-wd00' } })
    assert.equal(withdrawReleaseConsent({}), true)
    assert.equal(existsSync(CANDIDATES), false, '13g:「不要發版」連暫存一起撤(不然對過紀錄後照樣轉正)')
    rmSync(CURRENT, { force: true }); rmSync(PENDING, { force: true }); rmSync(SESSION_FILE, { force: true })
  }

  // 14. 撤回不核對來源(0.1.0-beta.168 包 consentrel ③):⑧ 之後排程提示裡的「不要自己發版」判撤回,hook 當下讀不到那一則的來源,
  //     改前當場刪掉 user 已記下的同意(user 得再說一次「發版」)。改後:有編號的撤回把 current / pending 搬到 withdrawn/<prompt_id>.json
  //     (當場生效),settleConsentCandidates 核對:not-user → 還原;user → 撤回成立;未定 → 撤回照舊有效,24 小時後成立。
  {
    const PENDING = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, PENDING_CONSENT_FILE)
    const WITHDRAWN = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, 'withdrawn')
    const clean = () => { for (const p of [CURRENT, PENDING, WITHDRAWN]) rmSync(p, { recursive: true, force: true }) }
    const said = (byPrompt) => (receipt) => byPrompt[receipt?.prompt?.promptId] ?? { status: 'not-found', reason: 'selftest:紀錄裡還沒有那一則' }
    const CRON_NO = '排程巡檢:每小時看一次 CI,不要自己發版，需要擁有者決定的事只記進清單'
    assert.equal(classifyConsentPrompt(CRON_NO).verdict, 'withdraw', '14 前置:排程提示「…不要自己發版…」判撤回(⑧)')
    const cronRef = { promptId: 'p-cron-wd-0001', sessionId: PROMPT_REF.sessionId }
    const userRef = { promptId: 'p-user-wd-0001', sessionId: PROMPT_REF.sessionId }

    // 14a 排程送的「不要自己發版」→ 當場生效;結算判 not-user → 還原(同一份授權)
    clean()
    const consent = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    assert.equal(withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO }), true, '14a:撤回回報有撤掉')
    assert.equal(existsSync(CURRENT), false, '14a:撤回當場生效(current.json 搬走)')
    assert.equal(readReleaseConsent({ branch, headSha: head, provenanceFor: said({}) }), null, '14a:未結算前同意不算')
    const kept = JSON.parse(readFileSync(resolve(WITHDRAWN, `${cronRef.promptId}.json`), 'utf8'))
    assert.deepEqual([kept.prompt, kept.quote, kept.files.current.authorizationId], [cronRef, CRON_NO, consent.authorizationId], '14a:撤回紀錄記下編號、原話與原本的同意')
    const cronSaid = said({ [cronRef.promptId]: { status: 'not-user', reason: '排程觸發(wakeupSource=schedule_wakeup)' } })
    const dryRestore = settleConsentCandidates({ provenanceFor: cronSaid, dryRun: true })
    assert.equal(dryRestore.restored.length, 1, '14a:唯讀也判出要還原')
    assert.equal(existsSync(CURRENT), false, '14a:dryRun 不寫')
    assert.match(describeSettledConsent(dryRestore).join('\n'), /不算你撤回.*release:auto 下一次跑時還原/, '14a:唯讀說出下一步')
    const restored = settleConsentCandidates({ provenanceFor: cronSaid })
    assert.match(describeSettledConsent(restored).join('\n'), /排程 \/ 代理送來的「不要發版」.*不算你撤回,已還原你之前的同意/, '14a:還原要說出來')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, consent.authorizationId, '14a:還原的是原本那一份同意')
    assert.equal(existsSync(resolve(WITHDRAWN, `${cronRef.promptId}.json`)), false, '14a:撤回紀錄刪掉')

    // 14b user 自己說「先不要發版」→ 結算判 user → 撤回成立,同意不回來
    const userSaidNo = said({ [userRef.promptId]: { status: 'user', reason: 'turnOrigin=human' } })
    withdrawReleaseConsent({ branch, headSha: head, prompt: userRef, quote: '先不要發版' })
    const stood = settleConsentCandidates({ provenanceFor: userSaidNo })
    assert.equal(stood.withdrawn.length, 1, '14b:user 打的撤回 → 成立')
    assert.match(describeSettledConsent(stood).join('\n'), /撤回成立/, '14b:說出撤回成立')
    assert.equal(existsSync(CURRENT), false, '14b:同意沒有回來')
    assert.equal(existsSync(WITHDRAWN) && readdirSync(WITHDRAWN).length, 0, '14b:撤回紀錄清掉')

    // 14c 撤回之後 user 又說「發版」(較新的同意)→ 排程那一筆就算判 not-user 也不蓋掉較新的
    clean()
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO, now: new Date(Date.now() - 60 * 1000) })
    const newer = writeReleaseConsent({ headSha: head, branch, quote: '可以發版了', source: 'hook-user-prompt', ...TYPED })
    const superseded = settleConsentCandidates({ provenanceFor: cronSaid })
    assert.equal(superseded.restored.length, 0, '14c:較新的同意在 → 不還原')
    assert.match(describeSettledConsent(superseded).join('\n'), /較新的同意/, '14c:說出不還原的原因')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, newer.authorizationId, '14c:較新的那份留著')

    // 14d 未定(紀錄裡還沒有那一則 / 分不出是誰)→ 同意仍不算、紀錄留著;24 小時後撤回成立
    clean()
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO })
    for (const status of ['not-found', 'unlabeled', 'mismatch', 'unmeasured']) {
      const pending = settleConsentCandidates({ provenanceFor: () => ({ status, reason: `selftest:${status}` }) })
      assert.deepEqual([pending.restored.length, pending.withdrawn.length, pending.withdrawalsWaiting.length], [0, 0, 1], `14d:${status} → 留著(不還原、不成立)`)
      assert.equal(existsSync(CURRENT), false, `14d:${status} → 同意仍不算`)
    }
    assert.match(describeSettledConsent(settleConsentCandidates({ provenanceFor: said({}), dryRun: true })).join('\n'), /撤回照舊有效/, '14d:說出撤回照舊有效')
    const late = settleConsentCandidates({ provenanceFor: said({}), now: Date.now() + 25 * 60 * 60 * 1000 })
    assert.equal(late.withdrawn.length, 1, '14d:超過 24 小時仍未定 → 撤回成立')
    assert.equal(existsSync(CURRENT), false, '14d:成立後同意不回來')
    assert.equal(readdirSync(WITHDRAWN).length, 0, '14d:撤回紀錄清掉')

    // 14e 沒有編號的撤回(舊版 hook、手動跑 withdraw)→ 照舊直接刪,不留撤回紀錄
    clean()
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    assert.equal(withdrawReleaseConsent({ branch, headSha: head }), true, '14e:沒有編號照舊撤回')
    assert.equal(existsSync(CURRENT) || existsSync(WITHDRAWN), false, '14e:直接刪、沒有撤回紀錄')

    // 14f 排程撤回之後 user 自己也說了「不要發版」(當時磁碟上已沒有同意)→ 排程那一筆判 not-user 也不還原(user 後來的撤回要贏)
    clean()
    const before14f = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO, now: new Date(Date.now() - 60 * 1000) })
    assert.equal(withdrawReleaseConsent({ branch, headSha: head, prompt: userRef, quote: '不要發版' }), true, '14f:user 的撤回擋住還沒結算的撤回紀錄 → 回報有撤掉')
    const bothSaid = said({ [cronRef.promptId]: { status: 'not-user', reason: '排程觸發' }, [userRef.promptId]: { status: 'user', reason: 'turnOrigin=human' } })
    assert.equal(settleConsentCandidates({ provenanceFor: said({ [cronRef.promptId]: { status: 'not-user', reason: '排程觸發' } }) }).restored.length, 0,
      '14f:user 那一筆還沒定 → 排程那一筆先不還原')
    const blocked = settleConsentCandidates({ provenanceFor: bothSaid })
    assert.equal(blocked.restored.length, 0, '14f:user 那一筆成立 → 排程那一筆不還原')
    assert.match(describeSettledConsent(blocked).join('\n'), /之後的「不要發版」「不要發版」 撤回成立/, '14f:說出不還原的原因')
    assert.equal(existsSync(CURRENT), false, `14f:user 撤回過的同意(${before14f.authorizationId.slice(0, 8)})不回來`)

    // 14g 同一回合吸收的兩則排隊訊息共用 prompt_id:撤回紀錄不互相蓋掉
    clean()
    writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO })
    writeReleaseConsent({ headSha: head, branch, quote: '可以發版了', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO })
    assert.deepEqual(readdirSync(WITHDRAWN).sort(), [`${cronRef.promptId}--2.json`, `${cronRef.promptId}.json`], '14g:同編號第二筆加序號')

    // 14h 經真的對話紀錄(consentPromptProvenance,不注入):那一則寫進紀錄是排程 → 還原
    clean()
    const SESSION14 = resolve(SANDBOX, 'transcripts', 'proj', `${PROMPT_REF.sessionId}.jsonl`)
    const real = writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'hook-user-prompt', ...TYPED })
    withdrawReleaseConsent({ branch, headSha: head, prompt: cronRef, quote: CRON_NO })
    assert.equal(settleConsentCandidates().withdrawalsWaiting.length, 1, '14h:紀錄還沒有那一則 → 留著')
    writeFileSync(SESSION14, `${JSON.stringify({ type: 'user', promptId: cronRef.promptId, turnPromptId: cronRef.promptId, timestamp: new Date().toISOString(),
      isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup', message: { role: 'user', content: CRON_NO } })}\n`)
    assert.equal(settleConsentCandidates().restored.length, 1, '14h:紀錄寫明是排程 → 還原')
    assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId, real.authorizationId, '14h:還原的是原本那一份')
    clean(); rmSync(SESSION14, { force: true })
  }

  // 15. 手動落地要核對來源(0.1.0-beta.168 包 consentrel ⑤;BL-466):改前 release:consent 不帶編號 = 不對紀錄就記,
  //     agent 拿排程提示裡的「發版」跑一次,收據跟 user 說的一樣算數。改後:一律要 --session-id;只帶 session 時在那個 session 的紀錄裡
  //     依原話找 user 打的那一則(AI 忙時送來的也算);沒有 session → 不記、說出要加哪個參數、去哪讀,不叫 user 再說一次。
  {
    const PENDING = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, PENDING_CONSENT_FILE)
    const clean = () => { for (const p of [CURRENT, PENDING, resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)]) rmSync(p, { recursive: true, force: true }) }
    const S15 = 'manual-session-0015'
    const FILE15 = resolve(SANDBOX, 'transcripts', 'proj', `${S15}.jsonl`)
    const ago = (ms) => new Date(Date.now() - ms).toISOString()
    const row = (entry) => JSON.stringify({ sessionId: S15, ...entry })
    const said = (promptId, text, ms, extra = { promptSource: 'sdk', turnOrigin: 'human', origin: { kind: 'human' } }) =>
      row({ type: 'user', promptId, turnPromptId: promptId, timestamp: ago(ms), ...extra, message: { role: 'user', content: text } })
    const CRON_EXTRA = { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' }
    const tool = (promptId, ms) => row({ type: 'user', promptId, timestamp: ago(ms), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_15', content: '工具結果' }] } })
    const queuedRow = (text, ms) => row({ type: 'attachment', timestamp: ago(ms),
      attachment: { type: 'queued_command', prompt: [{ text, type: 'text' }], commandMode: 'prompt', origin: { kind: 'human' }, timestamp: ago(ms), humanTurn: true } })
    const transcript = (...rows) => writeFileSync(FILE15, `${rows.join('\n')}\n`)
    const manual = (quote, prompt, extra = {}) => writeReleaseConsent({ headSha: head, branch, quote, source: 'manual-agent', prompt, ...extra })
    const CRON15 = 'ds-168 協調者定時巡檢(擁有者睡覺中):預覽沒有要擁有者看的,發版'

    // 15a 沒有 session 編號 → 不記,說出要加哪個參數、去哪讀,不叫 user 再說一次(source 不寫 / 寫錯也一樣:降級成 manual-agent)
    clean()
    for (const source of ['manual-agent', undefined, 'test']) {
      const err = (() => { try { writeReleaseConsent({ headSha: head, branch, quote: '發版', source }); return null } catch (e) { return e } })()
      assert.match(String(err?.message), /RELEASE_CONSENT_NO_SESSION/, `15a:手動落地(source ${JSON.stringify(source)})沒帶 session → 不記`)
      assert.match(err.message, /--session-id/, '15a:說出要加哪個參數')
      assert.match(err.message, /\.claude\/projects\/.*\.jsonl/, '15a:說出 session 編號去哪讀')
      assert.doesNotMatch(err.message, /(?<!不用)請 user 再說|再說一次「發版」/, '15a:不叫 user 再說一次')
    }
    assert.throws(() => writePendingReleaseConsent({ quote: '發版', source: 'manual-agent', mainHeadSha: head }), /RELEASE_CONSENT_NO_SESSION/, '15a:main 上的待綁定也一樣')
    assert.throws(() => manual('發版', { promptId: 'p-only-0015', sessionId: '' }), /RELEASE_CONSENT_NO_SESSION/, '15a:只帶 prompt_id、沒帶 session → 不記')
    assert.equal(existsSync(CURRENT) || existsSync(PENDING), false, '15a:什麼都沒寫')

    // 15b 原話取自排程提示(紀錄裡只有排程那一則含這段字)→ 拒(兩面之一)
    transcript(said('p-user-0015a', '先幫我看一下 CI', 30 * 60 * 1000), tool('p-user-0015a', 29 * 60 * 1000), said('p-cron-0015', CRON15, 60 * 1000, CRON_EXTRA))
    assert.throws(() => manual(CRON15, { promptId: '', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*排程/, '15b:原話取自排程提示 → 不記')
    assert.throws(() => manual('發版', { promptId: '', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER/, '15b:只取排程提示裡的「發版」兩字也一樣不記')
    assert.equal(existsSync(CURRENT), false, '15b:什麼都沒寫')

    // 15c 原話取自 user 打的那一則 → 收(兩面之二);收據記下對到的那一則編號
    transcript(said('p-cron-0015', CRON15, 40 * 60 * 1000, CRON_EXTRA), tool('p-cron-0015', 39 * 60 * 1000), said('p-user-0015c', '看過預覽了，可以改，發版', 2 * 60 * 1000))
    const typed15 = manual('可以改，發版', { promptId: '', sessionId: S15 })
    assert.equal(typed15.promptProvenance?.status, 'user', '15c:對到 user 打的那一則 → 記,收據寫明對過')
    assert.deepEqual(typed15.prompt, { promptId: 'p-user-0015c', sessionId: S15 }, '15c:收據記下對到的那一則編號')
    assert.equal(consentProvenanceGate(typed15).ok, true, '15c:讀的那一側認')
    assert.equal(manual('發版', { promptId: '', sessionId: S15 }).promptProvenance?.status, 'user', '15c:排程與 user 都含「發版」→ 以 user 打的那一則為準')

    // 15d AI 忙時 user 送來的那一則(只有 queued_command、沒有自己的 promptId)→ 收,編號記吸收它的那一回合
    clean()
    transcript(said('p-turn-0015d', '把那三個測試修一修', 5 * 60 * 1000), tool('p-turn-0015d', 4 * 60 * 1000), queuedRow('修完直接發版', 3 * 60 * 1000), tool('p-turn-0015d', 2 * 60 * 1000))
    const busy15 = manual('修完直接發版', { promptId: '', sessionId: S15 })
    assert.equal(busy15.promptProvenance?.status, 'user', '15d:AI 忙時你送來的那一則也算')
    assert.equal(busy15.prompt?.promptId, 'p-turn-0015d', '15d:編號記吸收它的那一回合')

    // 15e user 那一則含這段字、但整則不是同意(「不要發版」裡取「發版」兩字)→ 不記
    clean()
    transcript(said('p-user-0015e', '不要發版', 60 * 1000))
    assert.throws(() => manual('發版', { promptId: '', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*不是發版同意/, '15e:從「不要發版」取「發版」→ 不記')

    // 15f user 說了「發版」之後又說「先不要發版」→ 不記(後說的撤回要贏)
    transcript(said('p-user-0015f1', '發版', 10 * 60 * 1000), tool('p-user-0015f1', 9 * 60 * 1000), said('p-user-0015f2', '先不要發版', 60 * 1000))
    assert.throws(() => manual('發版', { promptId: '', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*撤回/, '15f:之後撤回過 → 不記')
    // 對照:排程送的「不要自己發版」不算 user 撤回
    transcript(said('p-user-0015f1', '發版', 10 * 60 * 1000), tool('p-user-0015f1', 9 * 60 * 1000), said('p-cron-0015f', '排程巡檢:每小時看一次 CI,不要自己發版', 60 * 1000, CRON_EXTRA))
    assert.equal(manual('發版', { promptId: '', sessionId: S15 }).promptProvenance?.status, 'user', '15f 對照:之後只有排程送的「不要自己發版」→ 照樣記')

    // 15g 找不到含這段字的那一則 / 本機沒有那個 session 的紀錄 → 不記,說原因(不寫暫存)
    clean()
    transcript(said('p-user-0015g', '先幫我看一下 CI', 60 * 1000))
    assert.throws(() => manual('發版', { promptId: '', sessionId: S15 }), /RELEASE_CONSENT_NOT_FOUND.*找不到/, '15g:紀錄裡沒有含這段字的那一則 → 不記')
    assert.throws(() => manual('發版', { promptId: '', sessionId: 'manual-session-none' }), /RELEASE_CONSENT_NOT_FOUND.*找不到 session/, '15g:本機沒有那個 session 的紀錄 → 不記')
    assert.equal(existsSync(CURRENT) || existsSync(resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)), false, '15g:不寫收據也不寫暫存')

    // 15h 帶 --prompt-id 的手動落地照舊精確比對(同一支 consentPromptProvenance):排程那一則 → 不記;user 那一則 → 記
    transcript(said('p-cron-0015h', CRON15, 5 * 60 * 1000, CRON_EXTRA), tool('p-cron-0015h', 4 * 60 * 1000), said('p-user-0015h', '發版', 60 * 1000))
    assert.throws(() => manual(CRON15, { promptId: 'p-cron-0015h', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER/, '15h:帶 prompt_id 指到排程那一則 → 不記')
    assert.equal(manual('發版', { promptId: 'p-user-0015h', sessionId: S15 }).promptProvenance?.status, 'user', '15h:帶 prompt_id 指到 user 那一則 → 記')

    // 15j(⑤ 同族)帶 --prompt-id 也不准只取一段:user 打「不要發版」、帶那一則的 prompt_id 落地「發版」→ 改前照記(2026-12-18 實測)
    clean()
    transcript(said('p-user-0015j1', '不要發版', 5 * 60 * 1000), tool('p-user-0015j1', 4 * 60 * 1000), said('p-user-0015j2', '看過了，可以改，發版', 60 * 1000))
    assert.throws(() => manual('發版', { promptId: 'p-user-0015j1', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*整則不是發版同意/, '15j:帶 prompt_id、從「不要發版」取「發版」→ 不記')
    assert.equal(existsSync(CURRENT) || existsSync(resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)), false, '15j:不寫收據也不寫暫存')
    assert.equal(manual('可以改，發版', { promptId: 'p-user-0015j2', sessionId: S15 }).promptProvenance?.status, 'user', '15j 對照:從整則是同意的那一則取一段 → 照記')
    // 暫存那條路也一樣:落地當下那一則還沒寫進紀錄 → 暫存;寫進去後整則不是同意 → 丟掉,不轉正
    clean()
    transcript(said('p-user-0015j1', '先幫我看一下 CI', 5 * 60 * 1000))
    assert.equal(manual('發版', { promptId: 'p-user-0015j3', sessionId: S15 }).candidate, true, '15j:那一則還沒寫進紀錄 → 暫存')
    transcript(said('p-user-0015j1', '先幫我看一下 CI', 5 * 60 * 1000), tool('p-user-0015j1', 4 * 60 * 1000), said('p-user-0015j3', '先不要發版', 60 * 1000))
    const settled15j = settleConsentCandidates()
    assert.deepEqual([settled15j.promoted.length, settled15j.dropped.length], [0, 1], '15j:寫進去後整則不是同意 → 暫存丟掉、不轉正')
    assert.match(describeSettledConsent(settled15j).join('\n'), /整則不是發版同意/, '15j:丟掉要說原因')
    assert.equal(existsSync(CURRENT), false, '15j:沒有轉正成收據')

    // 15k(取捨 4 同族)帶 --prompt-id 也要「之後 user 沒有再撤回」(與只帶 session 那條路同一支 laterUserWithdrawal):
    //     改前帶 prompt_id 指向 user 早先那一則「發版」,之後 user 說過「先不要發版」也照記
    clean()
    const CANDIDATES15 = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)
    transcript(said('p-user-0015k1', '發版', 10 * 60 * 1000), tool('p-user-0015k1', 9 * 60 * 1000), said('p-user-0015k2', '先不要發版', 60 * 1000))
    assert.throws(() => manual('發版', { promptId: 'p-user-0015k1', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*撤回在後/, '15k:帶 prompt_id 指向早先的「發版」、之後 user 撤回過 → 不記')
    assert.equal(existsSync(CURRENT) || existsSync(CANDIDATES15), false, '15k:不寫收據也不寫暫存')
    // 對照:之後只有排程送的「不要自己發版」→ 照記(排程送的撤回不算 user 撤回)
    transcript(said('p-user-0015k1', '發版', 10 * 60 * 1000), tool('p-user-0015k1', 9 * 60 * 1000), said('p-cron-0015k', '排程巡檢:每小時看一次 CI,不要自己發版', 60 * 1000, CRON_EXTRA))
    assert.equal(manual('發版', { promptId: 'p-user-0015k1', sessionId: S15 }).promptProvenance?.status, 'user', '15k 對照:之後只有排程送的「不要自己發版」→ 照記')
    // 暫存那條路也一樣:落地當下那一則還沒寫進紀錄 → 暫存;寫進去後 user 之後撤回過 → 丟掉,不轉正
    clean()
    transcript(said('p-user-0015k0', '先幫我看一下 CI', 20 * 60 * 1000))
    assert.equal(manual('發版', { promptId: 'p-user-0015k3', sessionId: S15 }).candidate, true, '15k:那一則還沒寫進紀錄 → 暫存')
    transcript(said('p-user-0015k0', '先幫我看一下 CI', 20 * 60 * 1000), tool('p-user-0015k0', 19 * 60 * 1000),
      said('p-user-0015k3', '發版', 10 * 60 * 1000), tool('p-user-0015k3', 9 * 60 * 1000), said('p-user-0015k4', '先不要發版', 5 * 60 * 1000))
    const settled15k = settleConsentCandidates()
    assert.deepEqual([settled15k.promoted.length, settled15k.dropped.length], [0, 1], '15k:寫進去後 user 之後撤回過 → 暫存丟掉、不轉正')
    assert.match(describeSettledConsent(settled15k).join('\n'), /撤回在後/, '15k:丟掉要說原因')
    assert.equal(existsSync(CURRENT), false, '15k:沒有轉正成收據')
    // 量不到不放行:那一則沒有時間、或讀不到這個 session 的紀錄 → unmeasured(沒看到不等於沒有撤回)
    assert.equal(consentWithdrawnAfter({ sessionId: S15, at: '' }).status, 'unmeasured', '15k:那一則沒有時間 → 量不到')
    assert.equal(consentWithdrawnAfter({ sessionId: 'manual-session-none', at: ago(60 * 1000) }).status, 'unmeasured', '15k:讀不到紀錄 → 量不到')
    assert.equal(consentWithdrawnAfter({ sessionId: S15, at: ago(30 * 60 * 1000) }).status, 'withdrawn', '15k:直接呼叫:之後 user 撤回過 → withdrawn')
    assert.equal(consentWithdrawnAfter({ sessionId: S15, at: ago(60 * 1000) }), null, '15k:直接呼叫:那之後沒有撤回 → null')

    // 15l(BL-466)判定不看出處標籤:release:consent 收 --source hook-user-prompt,hook 自己也是用 CLI 帶它呼叫,標籤分不出真假。
    //     改前 hook 出處不套「整則要是同意」與「之後沒有再撤回」—— agent 冒稱 hook 出處、帶 user 說「不要發版」那一則的 prompt_id 落地「發版」就照記
    const asHook = (quote, prompt) => writeReleaseConsent({ headSha: head, branch, quote, source: 'hook-user-prompt', prompt })
    clean()
    transcript(said('p-user-0015l1', '不要發版', 5 * 60 * 1000), tool('p-user-0015l1', 4 * 60 * 1000))
    assert.throws(() => asHook('發版', { promptId: 'p-user-0015l1', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*整則不是發版同意/, '15l:冒稱 hook 出處、指向「不要發版」那一則 → 不記')
    transcript(said('p-user-0015l2', '發版', 10 * 60 * 1000), tool('p-user-0015l2', 9 * 60 * 1000), said('p-user-0015l3', '先不要發版', 60 * 1000))
    assert.throws(() => asHook('發版', { promptId: 'p-user-0015l2', sessionId: S15 }), /RELEASE_CONSENT_NOT_USER.*撤回在後/, '15l:冒稱 hook 出處、指向早先的「發版」而之後 user 撤回過 → 不記')
    assert.equal(existsSync(CURRENT) || existsSync(CANDIDATES15), false, '15l:不寫收據也不寫暫存')
    // 對照(hook 正常路徑):原話就是 user 那一則整則、之後沒有撤回 → 照記,出處照記成 hook
    transcript(said('p-user-0015l4', '看過預覽了，可以改，發版', 60 * 1000))
    const realHook = asHook('看過預覽了，可以改，發版', { promptId: 'p-user-0015l4', sessionId: S15 })
    assert.deepEqual([realHook.source, realHook.promptProvenance?.status], ['hook-user-prompt', 'user'], '15l 對照:hook 正常路徑照記')

    // 15m(BL-698)手動落地對到的那一則,說話之後產品內容又變了 → 不記,說出要 user 看過新預覽再說;說話之後沒變(預覽之後說的)→ 收。
    //     判定用注入的時間線驗(old 9 點、new 11 點;內容指紋不同),不看真 repo 的 commit 時間
    const OLD = 'a'.repeat(40); const NEW = 'b'.repeat(40)
    const line = [{ sha: NEW, at: '2026-12-01T11:00:00Z' }, { sha: OLD, at: '2026-12-01T09:00:00Z' }]
    const timeline = { digestFor: (at) => ({ [OLD]: 'digest-old', [NEW]: 'digest-new' })[at] ?? null,
      commitAt: (_head, at) => line.find((one) => Date.parse(one.at) <= Date.parse(at))?.sha ?? null }
    const landed = (source, over = {}) => ({ source, consentedHeadSha: NEW, recordedAt: '2026-12-01T12:00:00Z', ...over })
    const judge = (receipt, at, deps = {}) => consentSaidBeforeContent(receipt, at, { ...timeline, ...deps })?.status ?? 'ok'
    assert.equal(judge(landed('manual-agent'), '2026-12-01T10:00:00Z'), 'stale', '15m:舊話(說完之後內容又變)→ stale')
    assert.equal(judge(landed('manual-agent'), '2026-12-01T11:30:00Z'), 'ok', '15m 對照:預覽內容最後一次變動之後說的 → 收')
    assert.equal(judge(landed('manual-agent'), '2026-12-01T10:00:00Z', { digestFor: () => 'same' }), 'ok', '15m 對照:之後只有預覽看不見的改動(指紋沒變)→ 收')
    assert.equal(judge(landed('manual-agent'), '2026-12-01T08:00:00Z'), 'unmeasured', '15m:說話當下這條線上沒有 commit → 量不到,不放行')
    assert.equal(judge(landed('manual-agent'), ''), 'unmeasured', '15m:那一則沒有時間 → 量不到')
    assert.equal(judge({ source: 'manual-agent', mainHeadSha: NEW, recordedAt: '2026-12-01T12:00:00Z' }, '2026-12-01T10:00:00Z'), 'stale', '15m:main 上的待綁定同一條')
    // 規格核對 r2 必修 1:出處標籤與「記下的時間離說話多近」都不得代替比內容。改前 hook 出處 + 15 分鐘內就不比,
    //     AI 忙時送來的「發版」輪到 hook 記下時產品已經又改了,照樣綁到 user 沒看過的那一版。兩種出處各兩面,記下時間都只差 5 分鐘:
    for (const source of ['hook-user-prompt', 'manual-agent']) {
      const soon = landed(source, { recordedAt: '2026-12-01T11:05:00Z' }) // 10:58 說、11:00 產品又改、11:05 記下
      assert.equal(judge(soon, '2026-12-01T10:58:00Z'), 'stale', `15m(${source}):說完到記下只隔幾分鐘,中間產品又改了 → 拒`)
      assert.equal(judge(soon, '2026-12-01T10:58:00Z', { digestFor: () => 'same' }), 'ok', `15m 對照(${source}):中間只改了預覽看不見的東西 → 收`)
      assert.equal(judge(soon, '2026-12-01T10:58:00Z', { digestFor: (at) => (at === OLD ? 'digest-old' : null) }), 'unmeasured', `15m(${source}):要綁的那一版算不出內容指紋 → 不放行`)
    }
    // 說話當下的 commit 就是要綁的那個 → 收,不必再算指紋(算不出也不誤擋)
    assert.equal(judge(landed('hook-user-prompt', { recordedAt: '2026-12-01T11:06:00Z' }), '2026-12-01T11:05:00Z', { digestFor: () => null }), 'ok', '15m 對照:說話當下的 commit 就是要綁的 → 收')
    // 舊版 hook 的收據(settleConsentCandidates 補上「對過」)同一條:對到 user 打的那一則、但說完之後產品又改了 → 丟掉;量不到 → 留著不算;沒變 → 補上
    for (const [status, expected] of [['stale', 'dropped'], ['unmeasured', 'waiting'], [null, 'promoted']]) {
      clean()
      transcript(said('p-user-0015m0', '發版', 60 * 1000))
      const legacyReceipt = { ...manual('發版', { promptId: 'p-user-0015m0', sessionId: S15 }), source: 'hook-user-prompt' }
      delete legacyReceipt.prompt; delete legacyReceipt.promptProvenance
      writeFileSync(CURRENT, `${JSON.stringify(legacyReceipt, null, 2)}\n`)
      const settledLegacy = settleConsentCandidates({ contentFor: () => (status ? { status, reason: `測試注入:${status}` } : null) })
      assert.deepEqual([settledLegacy.promoted.length, settledLegacy.dropped.length, settledLegacy.waiting.length].map((n, i) => (n ? ['promoted', 'dropped', 'waiting'][i] : null)).filter(Boolean), [expected],
        `15m:舊版 hook 的收據,說完之後的內容判定 ${status ?? '沒變'} → ${expected}`)
    }
    clean()
    transcript(said('p-user-0015m1', '發版', 10 * 60 * 1000), tool('p-user-0015m1', 60 * 1000))
    const changedAfter = () => ({ status: 'stale', reason: '之後產品內容又變了,要 user 看過新的預覽之後再說「發版」' })
    for (const reference of [{ sessionId: S15 }, { promptId: 'p-user-0015m1', sessionId: S15 }]) {
      assert.throws(() => manual('發版', reference, { contentLookup: changedAfter }), /RELEASE_CONSENT_STALE.*看過新的預覽/, '15m:兩種編號帶法都不記,並說出要做什麼')
      assert.equal(existsSync(CURRENT) || existsSync(CANDIDATES15), false, '15m:不寫收據也不寫暫存')
      assert.equal(typeof manual('發版', reference).promptProvenance?.at, 'string', '15m 對照:說話之後沒變 → 照記,收據留下那一則的時間')
      clean()
    }

    // 15n(BL-765)git worktree 的 .git 是一個檔:收據路徑換成它指的 git 目錄;一般 clone 照舊
    const tree = resolve(SANDBOX, 'worktree-15n'); const plain = resolve(SANDBOX, 'clone-15n')
    mkdirSync(tree, { recursive: true }); mkdirSync(resolve(plain, '.git'), { recursive: true })
    writeFileSync(resolve(tree, '.git'), 'gitdir: ../main-15n/.git/worktrees/one\n')
    assert.equal(gitOwnedPath(tree, '.git/governance-runtime/release-consent'), resolve(SANDBOX, 'main-15n/.git/worktrees/one/governance-runtime/release-consent'), '15n:worktree')
    assert.equal(gitOwnedPath(plain, '.git/governance-runtime/release-consent'), resolve(plain, '.git/governance-runtime/release-consent'), '15n 對照:一般 clone')
    assert.equal(gitOwnedPath(tree, 'elsewhere/x'), resolve(tree, 'elsewhere/x'), '15n:不在 .git 底下的路徑不動')

    // 15i(協調者追加 2)舊位置的收據(branch__<分支>.json / <headSha>.json)沒對過 → 訊息照實說「不會再被核對、不算數」,不說 release:auto 會去對
    clean()
    const legacyHook = { ...typed15, source: 'hook-user-prompt' }
    delete legacyHook.prompt; delete legacyHook.promptProvenance
    for (const name of [`branch__${branch.replace(/[^A-Za-z0-9._-]/g, '_')}.json`, `${head}.json`]) {
      writeFileSync(resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, name), `${JSON.stringify(legacyHook, null, 2)}\n`)
      const gaps15 = []
      assert.equal(readReleaseConsent({ branch, headSha: head, gaps: gaps15 }), null, `15i:${name} 沒對過 → 不算(行為不變)`)
      const line15 = gaps15.find((one) => one.includes(name)) ?? ''
      assert.match(line15, /舊位置的收據.*不會再被核對來源.*不算數.*release:consent/, `15i:${name} 的訊息照實說;實得 ${gaps15.join(';')}`)
      assert.doesNotMatch(gaps15.join('\n'), /release:auto 每一輪開頭拿原話/, `15i:${name} 不再宣稱 release:auto 會去對`)
      rmSync(resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, name), { force: true })
    }
    clean(); rmSync(FILE15, { force: true })
  }

  // 17. 單獨的收回(只收緊):同一則裡、或那一則之後到合併前的任何一則 user 訊息裡有「先不要」「算了」這種話 → 不算,說出是哪一則、請 user 再說一次
  {
    const PENDING = resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, PENDING_CONSENT_FILE)
    const clean = () => { for (const p of [CURRENT, PENDING, resolve(process.env.GOVERNANCE_RELEASE_CONSENT_DIR, CONSENT_CANDIDATE_DIR)]) rmSync(p, { recursive: true, force: true }) }
    // 17a 同一則裡
    for (const text of ['先不要\n發版', '取消\n發版', '發版\n先不要', '發版\n算了', '發版\n等一下', '發版，但先不要', '不要\n發版', '發版。我說錯了', '發版\n取消', '發版!先不要!', '發版\n先不要\u200b', '發版\n我還沒說', '發版\n等我一下', '發版\nwait', '發版。我開玩笑的', '發版\n我有說要發嗎']) {
      const got = classifyConsentPrompt(text)
      assert.notEqual(got.verdict, 'consent', `17a:${JSON.stringify(text)} → 不算`)
    }
    assert.match(classifyConsentPrompt('發版，但先不要').reason, /收回的意思「但先不要」.*再說一次「發版」/, '17a:說出是哪一段、請 user 再說一次')
    // 17a' 對照:正常的同意、字一樣但不是在收回發版的,照舊算
    for (const text of ['發版', '可以，發版', '可以改，發版', '發版 謝謝', '不要再問了,發版', '這題算了,發版', '取消那個改動,發版', '沒有要改的了,發版', '字體先不要動,直接發版', '我等一下要開會,先發版',
      '發版\n<pasted_content id="a1">\n先不要\n</pasted_content id="a1">']) {
      assert.equal(classifyConsentPrompt(text).verdict, 'consent', `17a':${JSON.stringify(text)} → 照舊算`)
    }
    // 17b 之後的訊息
    const S17 = 'retract-session-0017'
    const FILE17 = resolve(SANDBOX, 'transcripts', 'proj', `${S17}.jsonl`)
    const ago = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString()
    const row = (entry) => JSON.stringify({ sessionId: S17, ...entry })
    const said = (promptId, text, minutes, extra = { turnOrigin: 'human', origin: { kind: 'human' } }) => row({ type: 'user', promptId, turnPromptId: promptId, timestamp: ago(minutes), ...extra, message: { role: 'user', content: text } })
    const enqueue = (content, minutes) => row({ type: 'queue-operation', operation: 'enqueue', timestamp: ago(minutes), content })
    const write = (...rows) => writeFileSync(FILE17, `${rows.join('\n')}\n`)
    const land = () => writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'manual-agent', prompt: { promptId: 'p-yes-0017', sessionId: S17 }, contentLookup: () => null })
    const YES = said('p-yes-0017', '發版', 20)
    for (const [label, ...later] of [
      ['「先不要」', said('p-no-0017', '先不要', 10)], ['「算了」', said('p-no-0017', '算了', 10)], ['「我有叫你發嗎?」', said('p-no-0017', '我有叫你發嗎?', 10)], ['「要問一下老闆嗎?」', said('p-no-0017', '要問一下老闆嗎?', 10)], ['「等我看完」', said('p-no-0017', '等我看完', 10)], ['「等我看完再發版」', said('p-no-0017', '等我看完再發版', 10)],
      ['加條件「如果 CI 全綠就發版」', said('p-no-0017', '如果 CI 全綠就發版', 10)], ['隔幾句才說', said('p-mid-0017', 'Button 的圓角是多少?', 15), said('p-no-0017', '發版先暫停', 10)], ['送出了、還沒進到對話', enqueue('先不要', 10)],
    ]) {
      clean(); write(YES, ...later)
      assert.throws(land, /RELEASE_CONSENT_NOT_USER.*又說了「.+」.*再說一次「發版」/, `17b:落地前就說了${label} → 不記、說出是哪一則`)
      // 先記下、之後才說的:每一輪開頭與讀同意的地方都不再算
      clean(); write(YES); land(); assert.equal(existsSync(CURRENT), true, '17b:先記下')
      write(YES, ...later)
      const gaps = []
      assert.equal(readReleaseConsent({ branch, headSha: head, gaps }), null, `17b:記下之後說了${label} → 讀的時候就不算`)
      assert.match(gaps.join('\n'), /不算了:.*又說了「/, '17b:說出是哪一則')
      assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).promptProvenance.status, 'user', '17b:唯讀的那條路不改檔')
      const authorizationId = JSON.parse(readFileSync(CURRENT, 'utf8')).authorizationId
      assert.equal(settleConsentCandidates().retracted.length, 1, `17b:${label} → release:auto 每一輪開頭標成收回`)
      const marked = JSON.parse(readFileSync(CURRENT, 'utf8'))
      const queuedOnly = label.startsWith('送出了')
      assert.deepEqual([marked.promptProvenance.status, marked.authorizationId], [queuedOnly ? 'user' : 'withdrawn', authorizationId], `17b:${label} → 標成收回,授權編號留著(一份同意一次發布的帳靠它)`)
      const after = []
      assert.equal(readReleaseConsent({ branch, headSha: head, gaps: after }), null, `17b:${label} → 標了之後讀也不算`)
      assert.match(after.join('\n'), queuedOnly ? /還沒進到對話.*再說一次「發版」/ : /被收回了:.*再說一次「發版」/, '17b:標了之後照樣說原因')
      assert.doesNotMatch(after.join('\n'), /不用請 user 再說/, '17b:不叫人代跑落地')
    }
    // 17b' 對照:之後說的是別件事、不是 user 說的、或又說了一次「發版」→ 照舊算
    for (const [label, ...later] of [
      ['別件事', said('p-other-0017', '那條舊分支先不要刪', 10), said('p-other-0018', '等一下我要開會', 9), said('p-other-0019', '如果網頁高度在 640 以下,工具列會疊到內容嗎', 8)],
      ['排程送的', said('p-cron-0017', '先不要', 10, { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' })],
    ]) {
      clean(); write(YES); land(); write(YES, ...later)
      assert.equal(settleConsentCandidates().retracted.length, 0, `17b':${label} → 不動收據`)
      assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).promptProvenance.status, 'user', `17b':${label} → 收據沒動`)
    }
    clean(); write(said('p-first-0017', '發版', 30), said('p-no-0017', '先不要', 25), said('p-yes-0017', '改好了,發版', 20))
    assert.equal(land().promptProvenance?.status, 'user', "17b':先收回、後來又說「發版」→ 算")
    // 17b'' 排程送的「不要自己發版」先排隊、還沒進到對話 → 先停、不標記;進到對話後看得出是排程送的 → 又算
    {
      const text = '排程巡檢:每小時看一次 CI,不要自己發版'
      clean(); write(YES); land(); write(YES, enqueue(text, 10))
      assert.equal(settleConsentCandidates().retracted.length, 1, "17b'':還在排隊、不知道是誰送的 → 先停")
      write(YES, enqueue(text, 10), said('p-cron-0017', text, 9, { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' }))
      assert.equal(settleConsentCandidates().retracted.length, 0, "17b'':進到對話後是排程送的 → 不算收回")
      assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).promptProvenance.status, 'user', "17b'':同意還在")
      clean(); assert.equal(land().promptProvenance?.status, 'user', "17b'':落地也照記")
      // 分不出是誰送的 → 先停:對話那一則沒寫來源;user 後來只是貼上 / 引用同一句;同一句排了兩筆、只有排程那一筆進來
      const cron = said('p-cron-0017', '先不要', 9, { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' })
      for (const [label, ...rows] of [
        ['沒寫來源', enqueue('先不要', 10), row({ type: 'user', promptId: 'p-none-0017', timestamp: ago(9), message: { role: 'user', content: '先不要' } })],
        ['排隊訊息沒寫來源', enqueue('先不要', 10), row({ type: 'attachment', timestamp: ago(9), attachment: { type: 'queued_command', prompt: '先不要', commandMode: 'prompt', timestamp: ago(9) } })],
        ['貼上同一句', enqueue('先不要', 10), said('p-paste-0017', '<pasted_content id="a1">\n先不要\n</pasted_content id="a1">\n這句是誰說的?', 9)],
        ['引用同一句', enqueue('等我看完成品頁再說', 10), said('p-cite-0017', '「等我看完成品頁再說」這句在哪一頁?', 9)],
        ['排了兩筆', enqueue('先不要', 10), enqueue('先不要', 9.5), cron],
      ]) {
        clean(); write(YES); land(); write(YES, ...rows)
        assert.equal(settleConsentCandidates().retracted.length, 1, `17b'':${label} → 先停`)
      }
    }
    // 17c 同意排隊時送來的「先不要」(時間比同意進對話早、比同意送出晚)→ 不算
    clean(); write(enqueue('發版', 24), enqueue('先不要', 22), YES)
    assert.throws(land, /RELEASE_CONSENT_NOT_USER.*又說了「先不要」/, '17c:同意還在排隊時就收回 → 不記')
    write(enqueue('先不要', 24), enqueue('發版', 22), said('p-no-0017', '先不要', 21), YES)
    assert.equal(land().promptProvenance?.status, 'user', '17c 對照:「先不要」比「發版」先送出 → 算')
    // 17g 同一回合裡(AI 忙時送來,共用回合編號)發版 → 先不要 → 發版:照舊不算,寧可請 user 單獨再說一次;單獨再說的那一則算
    {
      const queued = (text, minutes) => row({ type: 'attachment', timestamp: ago(minutes), attachment: { type: 'queued_command', prompt: [{ text, type: 'text' }], commandMode: 'prompt', origin: { kind: 'human' }, timestamp: ago(minutes), humanTurn: true } })
      const busy = [said('p-yes-0017', '跑全套測試', 40), queued('發版', 30), queued('先不要', 20)]
      clean(); write(...busy); assert.throws(land, /RELEASE_CONSENT_NOT_USER.*又說了「先不要」/, '17g:最後一句是收回 → 不算')
      for (const back of ['先不要', '先不要發版']) {
        const again = [said('p-yes-0017', '跑全套測試', 40), queued('發版', 30), queued(back, 20), queued('發版', 10)]
        write(...again); clean(); assert.throws(land, /RELEASE_CONSENT_NOT_USER.*又說了「先不要.*再說一次「發版」/, `17g:發版 → ${back} → 發版 在同一回合 → 不算,請 user 再說一次`)
      }
      write(...busy, queued('發版', 10), said('p-new-0017', '發版', 5)); clean()
      assert.equal(writePendingReleaseConsent({ quote: '發版', source: 'hook-user-prompt', prompt: { promptId: 'p-new-0017', sessionId: S17 }, contentLookup: () => null }).promptProvenance?.status, 'user', '17g:之後單獨再說一次 → 算')
    }
    // 17h 字詞清單不會被一長串同樣的字卡住(轉折詞、句尾詞各重複 3000 次,後面接對不上的字):寫成「重複裡面又重複」會指數變慢
    {
      const policy = loadConsentPolicy()
      const words = [...policy.retractionLeads, ...policy.retractionTails].flatMap((item) => item.replace(/^\(\?:|\)\+$/g, '').split('|')).map((word) => word.replace(/(.)\?/gu, '$1').replace(/[+*]/g, ''))
      assert.ok(words.includes('嗯') && words.length > 30, '17h:字詞拆得出來')
      const started = Date.now()
      for (const word of words) for (const text of [`${word.repeat(3000)}甲`, `先不要${word.repeat(3000)}甲`]) retractionIn(text, policy)
      assert.ok(Date.now() - started < 5000, `17h:${words.length} 個詞各重複 3000 次要在 5 秒內;實得 ${Date.now() - started} 毫秒`)
    }
    // 17f 分幾次送出、被併成一則的(紀錄多一個 mergedSendUuids;形狀取自真的紀錄):判定不變、照舊不算,提示說清楚是併在一起的
    for (const [label, extra, hinted] of [['併在一起', { mergedSendUuids: ['00000000-0000-4000-8000-000000000001'] }, true], ['一次送出', {}, false]]) {
      for (const text of ['發版\nButton 的圓角是多少?', '發版\n我有叫你發嗎?']) {
        write(said('p-yes-0017', text, 20, { turnOrigin: 'human', origin: { kind: 'human' }, ...extra }))
        for (const promptId of ['', 'p-yes-0017']) {
          clean()
          const refusal = (() => { try { return writeReleaseConsent({ headSha: head, branch, quote: '發版', source: 'manual-agent', prompt: { promptId, sessionId: S17 }, contentLookup: () => null }) } catch (error) { return error } })()
          assert.match(String(refusal.message), /RELEASE_CONSENT_NOT_USER/, `17f:${label}(${promptId || '只帶 session'})→ 照舊不算`)
          assert.equal(/併在一起.*單獨再說一次「發版」/.test(refusal.message), hinted, `17f:${label}(${promptId || '只帶 session'})→ ${hinted ? '要' : '不要'}提示是併在一起的;實得 ${refusal.message}`)
        }
      }
    }
    // 17i 同意之後 user 說的每一則逐則列原文(給人讀,不判斷):問句形狀的收回、併成一則的、選項題的回答、還在排隊的都在;排程送的只給則數
    {
      clean(); write(YES); land()
      const list = () => describeMessagesAfterConsent().join('\n')
      assert.match(list(), /還說了 0 則/, '17i:之後沒說話 → 0 則')
      write(said('p-old-0017', '早一點說的話', 50), YES,
        said('p-ask-0017', '是不是太趕了?\n我再想想看', 15, { mergedSendUuids: ['00000000-0000-4000-8000-000000000001'] }),
        row({ type: 'user', timestamp: ago(12), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] }, toolUseResult: { answers: { '要現在發嗎?': '發' }, annotations: { '要現在發嗎?': { notes: '等我看完圖' } } } }),
        row({ type: 'user', timestamp: ago(11.5), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', is_error: true, content: "The user doesn't want to proceed with this tool use. To tell you how to proceed, the user said:\n這版先別動" }] }, toolUseResult: 'Error' }),
        said('p-cron-0018', '排程巡檢:看一次 CI', 11, { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled', wakeupSource: 'schedule_wakeup' }),
        enqueue('你以為我認真的嗎', 8), '{壞掉的一行')
      const text = list()
      assert.match(text, /還說了 4 則/, `17i:則數;實得 ${text}`)
      assert.match(text, /1\. .*併成一則.*\n\s+是不是太趕了\?\n\s+我再想想看\n\s+2\. .*選項題的回答.*\n\s+要現在發嗎\? → 發\(備註:等我看完圖\)\n\s+3\. .*拒絕某個動作時說的.*\n\s+這版先別動\n\s+4\. .*還在排隊.*\n\s+你以為我認真的嗎/, `17i:由舊到新、整則原文;實得 ${text}`)
      assert.ok(!text.includes('早一點說的話') && !text.includes('排程巡檢') && /另有 1 則是排程/.test(text) && /1 行讀不懂/.test(text), `17i:同意之前的不列、排程的只給則數、壞行照說;實得 ${text}`)
      // BL-1577 起:清單本身只列;裡面有暫停 / 猶豫的話(太趕、再想想、先別動)就另外由收回判定停下
      assert.equal(settleConsentCandidates({ dryRun: true }).retracted.length, 1, '17i:有猶豫的話 → 停')
      // 兩次送出併成一則、整則仍判同意:那一則自己要列並標併(拿掉 item.mergedHint 那個條件 → 0 則、這裡紅)
      clean(); write(row({ ...JSON.parse(YES), mergedSendUuids: ['00000000-0000-4000-8000-000000000001'], message: { role: 'user', content: '發版\n另外那個顏色改藍色' } })); land()
      assert.match(list(), /還說了 1 則[\s\S]*1\. .*併成一則.*\n\s+發版\n\s+另外那個顏色改藍色/, `17i:併進同意那一則的字要列出;實得 ${list()}`)
      clean(); write(YES); land()
      // BL-1577:同意之後任何一則有暫停 / 猶豫的意思 → 收回;接著做的話、只是題目裡帶這些字的不算
      const after = () => consentWithdrawnAfter({ sessionId: S17, at: JSON.parse(YES).timestamp })
      const tool = (content, extra = {}) => row({ type: 'user', timestamp: ago(9), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't9', content: 'ok', ...content }] }, ...extra })
      const pick = (question, answer) => tool({}, { toolUseResult: { answers: { [question]: answer } } })
      for (const [label, held, ...rows] of [
        ['先別急', true, said('p-h-0017', '先別急', 9)],
        ['別急著發', true, said('p-h-0017', '別急著發,我晚點看', 9)],
        ['先不急(還在排隊)', true, enqueue('先不急', 9)],
        ['選項題選了先不要', true, pick('要現在合併嗎?', '先不要')],
        ['拒絕動作時說的', true, tool({ is_error: true, content: "The user doesn't want to proceed with this tool use. To tell you how to proceed, the user said:\n這版先緩緩" })],
        ['講別件事:第一級不收回', false, said('p-h-0017', '那個圖示的顏色列成暫緩的項目就好', 9)],
        ['接著做不是收回', false, said('p-h-0017', '發版後就把範例站換成新版,換完再把另一個也發版', 9)],
        ['只是題目帶這些字', false, pick('要先別急、改天再合併嗎?', '照原定')],
        ['排程送的', false, said('p-h-0017', '先別急', 9, { isMeta: true, promptSource: 'system', turnOrigin: 'scheduled' })],
      ]) {
        write(YES, ...rows)
        const got = after()
        assert.equal(got?.status ?? null, held ? 'withdrawn' : null, `17j:${label};實得 ${JSON.stringify(got)}`)
      }
      // 第二級:講別件事或判不出 → 停在清單裡,協調者逐句寫明才放行;明確收回的寫不進去
      {
        const OTHER = '那個圖示的顏色列成暫緩的項目就好'
        // 同一則只建一次:said() 每次呼叫都重算時間,重建就變成另一則
        const FIRST = said('p-h-0017', OTHER, 9)
        write(YES); clean(); land(); write(YES, FIRST)
        const stopped = () => settleCandidates({ dryRun: true }).retracted
        assert.ok(stopped().length === 1 && stopped()[0].unruled && stopped()[0].reason.includes(OTHER), `17j:第二級先停並列原文;實得 ${JSON.stringify(stopped().map((one) => one.reason))}`)
        for (const reason of ['', '      ', '\u200b'.repeat(6), '。。。。。。', '\u3164'.repeat(6), '······~~~', '太短了吧']) {
          assert.throws(() => writeHoldRuling({ quote: OTHER, reason, by: '協調者' }), /--reason/, `17j:理由「${escape(reason)}」不能過`)
        }
        for (const by of ['', '  ', '\u200b\u200b', '——', '\u3164']) {
          assert.throws(() => writeHoldRuling({ quote: OTHER, reason: '講的是待辦要不要做,不是發版', by }), /--by/, `17j:判定人「${escape(by)}」不能過`)
        }
        assert.throws(() => writeHoldRuling({ quote: '暫緩', reason: '講的是待辦不是發版', by: '協調者' }), /沒有這一句/, '17j:要整則原話')
        const ruled = writeHoldRuling({ quote: OTHER, reason: '講的是待辦要不要做,不是發版', by: '協調者' })
        assert.equal(stopped().length, 0, '17j:寫明後放行')
        assert.deepEqual(JSON.parse(readFileSync(CURRENT, 'utf8')).holdRulings.map((one) => [one.quote, one.by, one.cue]), [[OTHER, '協調者', ruled.cue]], '17j:收據看得到誰判的、判哪一句')
        write(YES, FIRST, said('p-h2-0017', '匯出功能的命名暫緩', 8))
        assert.equal(stopped().length, 1, '17j:之後新的一句要另外判')
        // 同樣的字之後再說一次 = 另一句:只看原話不看時間的話,這裡會變 0 句(BL-1577 核對必修 1)
        write(YES, FIRST, said('p-h3-0017', OTHER, 8))
        assert.ok(stopped().length === 1 && stopped()[0].reason.startsWith('有 1 句'), `17j:同字、之後再說的一句要另外判;實得 ${JSON.stringify(stopped().map((one) => one.reason))}`)
        writeHoldRuling({ quote: OTHER, reason: '第二次講的也是那個圖示', by: '協調者' })
        assert.equal(stopped().length, 0, '17j:第二句也寫明後放行')
        // 收據裡手寫進去的空理由 / 空判定人,讀的那一側同一判法 → 照樣停
        {
          const kept = readFileSync(CURRENT, 'utf8')
          for (const blank of [{ reason: '\u200b'.repeat(6) }, { reason: '。。。。。。' }, { by: '\u200b' }]) {
            const receipt = JSON.parse(kept)
            writeFileSync(CURRENT, JSON.stringify({ ...receipt, holdRulings: receipt.holdRulings.map((one) => ({ ...one, ...blank })) }))
            assert.equal(stopped().length, 1, `17j:收據裡 ${escape(JSON.stringify(blank))} 不算寫過`)
          }
          writeFileSync(CURRENT, kept)
        }
        write(YES, said('p-h-0017', '先別急', 9))
        assert.throws(() => writeHoldRuling({ quote: '先別急', reason: '講的是別件事情', by: '協調者' }), /沒有這一句/, '17j:明確收回的不能用理由放行')
        clean()
        write(YES); land()
      }
      write(YES, said('p-h-0017', '先別急\n第二行也要列出來', 9))
      assert.match(after().reason, /先別急 ⏎ 第二行也要列出來/, '17j:停下來時列整則原文')
      // 子代理交回的報告:只給則數,不列成 user 的訊息
      write(YES, enqueue('<agent-message from="x">\n[Subagent hand-back] 先別急\n</agent-message>', 9))
      assert.match(list(), /還說了 0 則[\s\S]*另有 1 則是排程/, `17j:代理的框只給則數;實得 ${list()}`)
      assert.equal(after(), null, '17j:代理的話不算 user 收回')
      // 合併前最後那一次:讀不到紀錄 → 停;平常讀收據不因此停
      write(YES); clean(); land()
      const unreadable = () => ({ status: 'unmeasured', reason: 'selftest:讀不到' })
      assert.equal(settleCandidates({ withdrawalFor: unreadable, dryRun: true, holdsFor: () => [] }).retracted.length, 0, '17j:平常讀 → 照舊')
      assert.equal(settleCandidates({ withdrawalFor: unreadable, stopOnUnmeasured: true }).retracted.length, 1, '17j:合併前 → 停')
      assert.equal(JSON.parse(readFileSync(CURRENT, 'utf8')).promptProvenance.status, 'user', '17j:讀不到不改收據')
      const image = { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'x' } }
      const queuedImage = row({ type: 'queue-operation', operation: 'enqueue', timestamp: ago(10), sessionId: S17, content: [image] })
      for (const [label, count, expected, ...rows] of [
        ['只傳圖', 1, /\[圖片,要打開看\]/, said('p-img-0017', [image], 10)],
        ['只傳圖、還在排隊', 1, /還在排隊.*\n\s+\[圖片,要打開看\]/, queuedImage],
        ['只傳圖、排過隊已進來 → 只列一次', 1, /\[圖片,要打開看\]/, queuedImage, said('p-img-0017', [image], 9)],
        ['圖加字', 1, /你看這裡\n\s+\[圖片,要打開看\]/, said('p-img-0017', [image, { type: 'text', text: '你看這裡' }], 10)],
        ['夾在工具結果後面的字', 1, /夾在工具結果後面.*\n\s+順便說一下/, row({ type: 'user', timestamp: ago(10), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't3', content: 'ok' }, { type: 'text', text: '順便說一下' }] } })],
        ['沒見過的來源', 1, /看不出是不是 user 打的.*\n\s+別的頻道來的/, said('p-new-0017', '別的頻道來的', 10, { origin: { kind: 'channel' }, turnOrigin: 'channel' })],
        ['排隊的背景通知(進來時前面多一段系統說明)→ 不列、則數只算一次', 0, /另有 1 則是排程/, enqueue('<task-notification>\n<summary>跑完了</summary>\n</task-notification>', 10),
          said('p-task-0017', '[SYSTEM NOTIFICATION]\n<task-notification>\n<summary>跑完了</summary>\n</task-notification>', 9, { origin: { kind: 'task-notification' }, turnOrigin: 'task_notification' })],
        ['排隊的背景通知,框外有字 → 照列', 1, /還在排隊[\s\S]*先等等/, enqueue('<task-notification>\n<summary>跑完了</summary>\n</task-notification>\n先等等', 10)],
        ['時間壞掉', 0, /1 行讀不懂/, row({ ...JSON.parse(said('p-bad-0017', '時間壞掉的', 10)), timestamp: '??' })],
      ]) {
        write(YES, ...rows)
        const shown = list()
        assert.ok(shown.includes(`還說了 ${count} 則`) && expected.test(shown), `17i:${label};實得 ${shown}`)
      }
      rmSync(FILE17, { force: true }); assert.match(list(), /讀不到.*自己把對話讀一遍/, '17i:讀不到紀錄 → 照實說')
      clean(); assert.deepEqual(describeMessagesAfterConsent(), [], '17i:沒有同意 → 不印')
    }
    // 17k 同一則:發版後面接暫停 / 猶豫的話 → 不算同意;真的同意照舊
    {
      const live = loadConsentPolicy()
      for (const text of ['發版\n先別急', '發版\n先不急', '發版\n別急著發', '發版\n先不要', '發版\n等一下', '發版\n等一下再發', '發版，先不要合併', '發版\n我想一下', '發版\n先觀望', '發版\nplease wait', '發版\n先緩緩', '撤掉這次發版', '撤掉發版', '發版\n不要發這版', '發版\n這版先不要發', '發版\n取消這版', '發版\n中止這次發布', '發版\n撤掉', '發版\n撤掉吧', '發版\n不要這一版', '發版\n不要這版了', '停止發版', '終止發版', '取消剛剛的發版', '發版\n把這版撤掉', '發版撤掉', '發版\n這版不能發']) {
        assert.notEqual(classifyConsentPrompt(text).verdict, 'consent', `17k 第一級:「${text}」不得算同意`)
      }
      for (const text of ['發版\n那個圖示的顏色列成暫緩的項目就好', '可以發版，不過我有點不確定', '發版\n這樣會不會太趕']) {
        assert.ok(classifyConsentPrompt(text).verdict === 'consent' && holdIn(text, live) && !releaseHoldIn(text, live), `17k 第二級:「${text}」記下、合併前停下等判`)
      }
      // 明確不發的不能落到第二級(寫理由就放行);同字頭但講畫面的不算收回(BL-1577 核對必修 4)
      for (const text of ['不要發這版', '別發這個版本', '這版不發了', '撤掉這次發版', '不要這一版', '把這版撤掉', '停止發版', '撤掉']) assert.ok(releaseHoldIn(text, live), `17k:「${text}」是第一級`)
      for (const text of ['發版\n撤掉這版的按鈕樣式', '發版\n不要這版的陰影樣式', '發版\n撤掉側欄那條線', '發版\n停止播放的圖示改大', '發版\n這版不推薦用紅色', '發版\n這版不發現問題就好']) assert.equal(classifyConsentPrompt(text).verdict, 'consent', `17k:「${text}」講的是畫面,照舊`)
      assert.match(classifyConsentPrompt('發版\n先別急').reason, /原文:「發版 ⏎ 先別急」/, '17k:列原文')
      assert.equal(classifyConsentPrompt('發版\n先別急', { ...live, holdCues: [], releaseHoldCues: [] }).verdict, 'consent', '17k 對照組:拿掉清單 → 漏')
      for (const text of ['發版', '把剩下的測試補齊再發版', '說明寫完就發版', '可以改，發版', '不用急，發版', '170說明寫完就發版']) {
        assert.equal(classifyConsentPrompt(text).verdict, 'consent', `17k:「${text}」照舊算同意`)
      }
      const next = '發版後就把範例站換成新版,換完再把另一個也發版'
      assert.ok(!['withdraw', 'deferred'].includes(classifyConsentPrompt(next).verdict) && !retractionIn(next, live) && !holdIn(next, live), '17k:接著做、不是收回')
      assert.ok(isReleaseRequestPhrase('發版(先不急著合併)'), '17k:AI 那一側不因這份清單少擋')
    }
    // 17d 合併前最後再看一次(讀觀察到合併之間 user 可能又說了話)
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../tools/release-orchestrator.mjs'), 'utf8')
    const mergeAt = source.indexOf("'pr', 'merge', `${observation.pullRequest.number}`")
    assert.ok(mergeAt > 0 && /const lastLook = settleConsentCandidates\(\{ stopOnUnmeasured: true \}\)\s*if \(lastLook\.retracted\.length\)/.test(source.slice(mergeAt - 900, mergeAt)), '17d:合併指令前緊接著再看一次')
    assert.ok(source.slice(mergeAt - 120, mergeAt).includes('describeMessagesAfterConsent()'), '17d:合併指令前印出同意之後 user 說的每一則')
    // 17e 拿掉字詞清單 → 上面的例子會漏(清單真的在擋)
    assert.equal(classifyConsentPrompt('發版，但先不要', { ...loadConsentPolicy(), retractionPhrases: ['(?!)'] }).verdict, 'consent', '17e:沒有清單 → 漏')
    clean(); rmSync(FILE17, { force: true })
  }

  const urls = previewUrls(workflow, base)
  assert.ok(urls[0].includes('deploy-preview-999--ajenchen-design-system.netlify.app'))
  assert.ok(urls[1].includes('claude-x--ajenchen-design-system.netlify.app'))
  console.log('✅ test-release-consent PASS(同意綁預覽內容;手動落地套用同一判準;撤回真的撤回;全程沙箱)')
} finally {
  rmSync(SANDBOX, { recursive: true, force: true })
  // 對照組:本測試跑完,真實收據必須一個位元都沒動。
  assert.equal(snapshotReal(), realBefore, '本測試不得動到真實的發版同意收據')
}
