#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 只有三種新圖會被寫進 curated/,而且 sha256 都與核准清單寫的那張完全相同:
 *        (1) user 逐張說了「可以改」的那張;
 *        (2) 一則已拍板的 UI/UX 決定(待辦項 done、user 原話逐字在該項 source)造成的那張 —— 審核包歸因裡它的變動
 *            只來自訊息列了該項編號的 commit,拍照區間裡也沒有別的 commit 改過決定畫面的檔(BL-310);
 *        (3) 歸因逐像素證出「元件那一塊沒變、只有說明字那一塊變」的那張(BL-1033)—— 不用 user 看,證不出來的走 (1) 或 (2)。
 *        沒被核准的、核准的不是這張的、審核後已提交基準或「拍的那棵樹的預覽內容」又變了的、歸因原因沒查出來的 —— 一張都不動
 *   紅: scripts/tests/tools/test-apply-approved-baselines.mjs 在隔離的 git 夾具裡逐面驗:不認得的檔名 / after sha256 對不上 / 審核包裡的圖被換過 /
 *       審核後已提交基準又變了 / 核准沒有變動的圖 / 原話是問句、否定或沒有「可以改」/ 時間沒有時區或在未來 / suspicious 沒寫原因 /
 *       拍完之後預覽看得見的檔又改了(已提交或工作區)/ 重複條目 / 一批裡混一筆壞的;決定路另驗:區間裡混一個沒列編號、改了決定畫面
 *       的檔的 commit(歸因範圍內或外)/ 依賴版本變了 / 待辦項不是 done / 原話不在 source(含只在 evidence 引號裡)/ 原話是問句 /
 *       參考重拍 → 新圖 逐像素沒變 / 已提交基準
 *       落後參考樹 / 歸因與本機 git 或 manifest 對不上;說明字那一路另驗:歸因說元件變了 / 沒有這一欄(舊版歸因、沒量到)/
 *       報告與 manifest 對不上 / 已提交基準落後參考樹 / 歸因判 suspicious / captionOnly 不是 true / 跟另外兩種混寫
 *       → 全部拒絕(exit 1)、指名是哪一張哪一條,且 curated/ 一個位元組都不動
 *   綠: 合格核准只換被核准的那幾張、寫完逐張讀回 sha256 相等、未核准的圖位元組不變;--dry-run 什麼都不寫;
 *       決定路只由那則決定的 commit 改出來的圖照樣套用(版號升級只動 workspace 版號的鎖檔不算依賴變動),收據記決定出處;
 *       說明字那一路只換證得出的那張,收據記每一塊元件移了多少、哪幾段說明字變了;
 *       判定只比 sha256 與 git 樹,不碰網路、不依機器速度,重跑結果相同(meta-test 的「合格 → 只換兩張」面)
 *
 * @implements AGENTS.md#自主執行 canonical 「**Visual baseline**:user 對 exact image set／UI／UX 語意說「可以改」即拍板;Agent 自動 apply/generate/test/commit/PR/CI/merge,禁再核准或簽章。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「已拍板決定造成、歸因只來自該決定 commit 的圖,AI 依決定自動套用,不放進審核頁」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「只有說明字變的圖,逐像素確認元件本身沒變就不出題,比圖工具要一句「可以改」也一樣」
 * 把核准過的重拍圖套進 curated 基準(2026-10-14,待辦總帳 R3;2026-12-07 BL-310 加「已拍板決定」那一路;BL-1033 加「只有說明字變」那一路)。
 *
 * AGENTS.md「Visual baseline」:user 對 exact image set／UI／UX 語意說「可以改」即拍板,agent 自動套用,禁再要求核准或簽章。
 * 所以這支不是另一道人關,而是保證「套進去的就是核准的那張」—— 核准綁**圖的內容**(sha256),
 * 不綁 run、不綁 commit:同一張圖換一次 run 重拍、位元組相同,核准仍然成立;位元組變了就不是核准的那張。
 * 「UI／UX 語意」那一半就是第二種核准:user 已拍板的 UI/UX 決定造成的圖,AI 依決定套用,不再送 user 逐張看
 *(packages/design-system/ds-canonical/skills/propose-options/SKILL.md「給 user 的決策頁」第 5 點);但只有證得出
 * 「這張的變動只來自那則決定」才走這一路,證不出來的照舊逐張給 user(見下方「已拍板決定」的條件)。
 * (packages/design-system/tools/visual-baseline/ 是另一條路:要求已啟用的 ed25519 簽章審查政策,只在 user 明確要求
 *  獨立加密審查時才用 —— infra/governance/visual-baseline-review-policy.json 目前 not-activated,標準流程不走它。)
 *
 * 輸入:
 *   --package <dir>    Visual Regression 上傳的 artifact `visual-baselines-recaptured` 解壓後的目錄
 *                      (版面見 scripts/gates/static/visual-baseline-review-package.mjs 檔頭;manifest.json 在根目錄)
 *   --approvals <file> 核准清單(JSON):
 *     { "schemaVersion": 1, "kind": "visual-baseline-approvals", "approvals": [
 *       { "file": "rating-in-field.png",
 *         "reviewedAfterSha256": "<user 看到的新圖 sha256,取自 manifest / 確認頁>",
 *         "reviewedBeforeSha256": "<同頁顯示的舊圖 sha256;新增場景為 null>",
 *         "userVerbatim": "<user 原話,逐字,不刪語氣詞(M36)>",
 *         "approvedAt": "2026-10-14T21:40:00+08:00",
 *         "attributionCause": "<只有歸因判 suspicious / unmapped 時必填:查出來的原因與 commit>" },
 *       { "file": "dropdownmenu-basic.png",                       ← 第二種:綁一則已拍板的 UI/UX 決定(沒有 userVerbatim / approvedAt)
 *         "reviewedAfterSha256": "<審核包這張的 afterSha256>",
 *         "reviewedBeforeSha256": "<審核包這張的 beforeSha256;新增場景為 null>",
 *         "decision": { "backlogId": "BL-270", "userVerbatim": "<user 拍板那句,逐字,與待辦項 source[].quote 裡的一字不差>" } },
 *       { "file": "combobox-searchable.png",                      ← 第三種:只有說明字變(沒有 userVerbatim / approvedAt / decision)
 *         "reviewedAfterSha256": "<審核包這張的 afterSha256>",
 *         "reviewedBeforeSha256": "<審核包這張的 beforeSha256>",
 *         "captionOnly": true } ] }
 *   --dry-run          只驗證、印出會換哪幾張,不寫任何檔
 *
 * 「已拍板決定」那一路(BL-310)多驗三件事,任一不過 → 拒絕並指名原因,那張照舊要 user 逐張說「可以改」:
 *   (a) 決定在案:git HEAD 的 governance/backlog/items.json 裡該項 status = done;原話逐字是該項 source[].quote 的一個完整子句
 *      (前後是標點或頭尾,不收半句 —— 「不可以改」不能截成「可以改」)。只認 source:evidence 是 AI 寫的查證紀錄,裡面的引號
 *       可能是決策頁文字、AI 推導或 user 否決的提案,一律不算原話。原話或它所在的那則 source 是問句不算(M36:問句 ≠ 同意)
 *   (b) 這張的變動只來自那則決定:審核包 attribution/report.json(visual-baseline-diff-report.mjs 的輸出)這一列必須與 manifest 相同、
 *       與本機 git 在同一區間(歸因參考 commit..拍照 commit)算出的 commit 相同;歸因判 identical / within-budget /
 *       approved-change-candidate(identical 只是感知門檻 0.1 下 0 個像素,肉眼看不出的決定改動 —— 例如 BL-270 線粗 —— 就落在這格;
 *       new-scenario 沒有參考可比,其餘量不到或原因不明);參考重拍 → 新圖 逐像素(門檻 0)至少變了一個像素(歸因列 exactChangedPixels,
 *       而且歸因比的新圖就是審核包這張新圖:像素指紋 newRgbaSha256 = changes/<主檔名>/after.png);
 *       已提交基準(審核包 changes/<主檔名>/before.png)與參考重拍逐像素相同(像素指紋 = 歸因列 oldRgbaSha256)—— 不同代表已提交
 *       基準本身落後參考樹(門檻下的落後也算),那一段不是這個決定造成的;
 *       區間裡改到這張歸因範圍(元件目錄 + 共用層 SHARED_LAYER_DIRS)內決定畫面的檔的 commit 全部列了該項編號,而且至少一個
 *   (c) 歸因範圍外也沒有別的決定畫面的檔參與:區間裡沒有任何沒列該項編號的 commit 改過 PRODUCT_VISIBLE 的檔、vite 設定或
 *       第三方依賴版本(package-lock.json 的 node_modules/ 條目;只改 workspace 自己版號的升版 commit 不算)。歸因報告沒有逐張的
 *       依賴圖,範圍外的改動證不出「沒碰到這張」,一律當成可能碰到(寧可多給 user 看,不可少給)。
 *   commit 的檔案清單用 git log --cc(合併 commit 只算解衝突時多改的檔;其餘由被合進來的那些 commit 各自負責)。
 *
 * 「只有說明字變」那一路(BL-1033):證明由歸因那一步算好、寫在這一列的 captionOnly(怎麼算 = lib/caption-only-change.mjs:
 *   每一塊元件的框逐像素相同、說明字以外的地方逐像素相同,移動也只由說明字解釋;規格表的內距或說明文字推動元件時,
 *   換回上一版的這兩樣再拍要跟上一版逐像素相同、元件沒被連帶改到 = lib/example-align.mjs proveSwapped)。這裡驗它講的就是這兩張圖:
 *   歸因列與 manifest 相同、歸因比的新圖 = 審核包的新圖、參考重拍 = 已提交基準(都比像素指紋)、歸因判定同決定路收的那三種,
 *   而且 captionOnly.proven === true。任一不過 → 拒絕並寫原因,那張照舊要 user 逐張說「可以改」。這一路不看也不需要 user 原話。
 *   舊圖早就跟不上(差異低於門檻、沒人換)的也走這一路:重拍請求檔的 reference_ref 指到那張舊圖當時的版本,參考重拍就等於
 *   已提交基準,證的正是「舊圖 → 新圖」。範例自己變了的證不出來,照規則放上給 user 看的頁。
 *
 * 拒絕的條件(任一筆不合格 → 整批不寫,印出全部問題):
 *   · 檔名不在審核包、或狀態不是 changed / added(沒有變動就沒有東西可核准)、或同一張出現兩次
 *   · reviewedAfterSha256 ≠ manifest 的 afterSha256,或審核包裡的 new/ 與 changes/ 那張位元組對不上 manifest(包被換過)
 *   · reviewedBeforeSha256 ≠ manifest 的 beforeSha256,或 repo 裡現在的基準 ≠ 那張(審核之後基準被改過,user 看的前後對照已失效)
 *   · 逐張原話那一路:userVerbatim 沒有一處肯定的「可以改」(問句「可以改嗎?」、否定「不可以改」不算 —— M36:問句 ≠ 同意);
 *     一句話核准多張、否定其他張時,只要有一處肯定即可,哪張對哪句是呼叫端的責任,原話整句留在收據裡備查
 *   · 逐張原話那一路:approvedAt 不是帶時區的 ISO,或在未來
 *   · 逐張原話那一路:歸因判 suspicious / unmapped 卻沒有 attributionCause;判 dimension-mismatch / missing-new(量不到)一律拒絕
 *   · 已拍板決定那一路:上面 (a)(b)(c) 任一不過
 *   · 說明字那一路:歸因沒證出「只有說明字變」、或證的不是這兩張圖
 *   · 拍照那個 commit 到現在的 HEAD(與工作區)之間,決定畫面的檔有變 —— 這批圖已經不代表現在的產品,要重拍:
 *     預覽看得見的檔(release-orchestrator.mjs 的 PRODUCT_VISIBLE)、scripts/data/visual-assertions.json、package-lock.json
 *     (playwright / pngjs / pixelmatch / axe 與整個建置的依賴版本),以及截圖程式本身 —— scripts/gates/browser/visual-audit.mjs 與它
 *     遞移 import 的每一支 scripts/lib/*.mjs(從拍照那個 commit 的原始碼機械算出,不手抄;見 captureProgramClosure)
 *
 * 套用後:逐張讀回 sha256;收據寫到 .git/governance-runtime/evidence/visual/baseline-apply/(含原話、時間、前後 sha256、來源 run;
 * 決定路另記決定出處:待辦項編號、原話與它在該項的位置、改出這張的 commit 清單;說明字那一路另記每一塊元件的框與移動量、
 * 變了的說明字框)。
 * 收據與 CLI 把這次沒套用的可核准圖分兩類:repo 裡現在的基準已經就是那張新圖 → 「已套用」(先前那次套用的);其餘 → 「未核准」。
 * 不 commit、不 push —— 那是呼叫端的事。
 *
 * 用法:node scripts/tools/apply-approved-baselines.mjs --package <dir> --approvals <file> [--dry-run]
 */
import { readFileSync, realpathSync, writeFileSync, existsSync } from 'node:fs'
import { join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { runClosedGit } from '../../packages/governance/src/closed-tool-execution.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../lib/git-output-cap.mjs'
import { prepareVisualBaselineFile, resolveVisualBaselinePath } from '../lib/governance-visual-baselines.mjs'
import { prepareRuntimeEvidenceFile } from '../lib/governance-runtime-evidence.mjs'
import { QUESTION_MARKS, isQuestion, verbatimOnRecord } from '../lib/user-verbatim.mjs'
import { PRODUCT_VISIBLE } from './release-orchestrator.mjs'
import { SHARED_LAYER_DIRS, rgbaDigest } from '../gates/static/visual-baseline-diff-report.mjs'
import {
  APPROVABLE_STATUSES,
  BLOCKING_VERDICTS,
  NEEDS_CAUSE_VERDICTS,
  REVIEW_PACKAGE_KIND,
  REVIEW_PACKAGE_SCHEMA_VERSION,
  reviewStem,
  sha256,
} from '../gates/static/visual-baseline-review-package.mjs'

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)))
export const APPROVALS_KIND = 'visual-baseline-approvals'
export const APPROVAL_PHRASE = '可以改' // AGENTS.md「Visual baseline」與待辦總帳 R3 的拍板用語,不另訂
const ENTRY_REQUIRED = Object.freeze(['approvedAt', 'file', 'reviewedAfterSha256', 'reviewedBeforeSha256', 'userVerbatim'])
const ENTRY_OPTIONAL = Object.freeze(['attributionCause'])
/** 第二種核准(BL-310):綁一則已拍板的 UI/UX 決定。帶 decision 欄的條目一律照這一份驗,不收 userVerbatim / approvedAt / attributionCause。 */
const DECISION_ENTRY_REQUIRED = Object.freeze(['decision', 'file', 'reviewedAfterSha256', 'reviewedBeforeSha256'])
const DECISION_REQUIRED = Object.freeze(['backlogId', 'userVerbatim'])
/** 第三種(BL-1033):歸因證出只有說明字變。帶 captionOnly 欄的條目一律照這一份驗,不收 userVerbatim / approvedAt / attributionCause / decision。 */
const CAPTION_ENTRY_REQUIRED = Object.freeze(['captionOnly', 'file', 'reviewedAfterSha256', 'reviewedBeforeSha256'])
/** 決定在案的正本:讀 git HEAD 那一版(已提交的紀錄),不讀工作區。 */
export const BACKLOG_PATH = 'governance/backlog/items.json'
const BACKLOG_ID = /^BL-\d+$/
/**
 * 決定路收這三種歸因:identical(感知門檻 0.1 下 0 個像素 —— 不等於逐像素相同;BL-270 線粗這類肉眼看不出的改動實測落在這一格)、
 * within-budget(門檻內)、approved-change-candidate(超過門檻、元件有 commit)。「逐像素有沒有變」另由歸因列的
 * exactChangedPixels(門檻 0)判,不看這個分類。new-scenario 沒有參考可比;BLOCKING_VERDICTS 是量不到或原因不明 —— 都要 user 看。
 */
export const DECISION_VERDICTS = Object.freeze(['identical', 'within-budget', 'approved-change-candidate'])
const LOCKFILE = 'package-lock.json'
/**
 * 決定路的「決定畫面的檔」:PRODUCT_VISIBLE(SSOT)+ Storybook 建置時載入的 vite 設定(根目錄與套件的 vite.config.*,
 * PRODUCT_VISIBLE 沒涵蓋)。package-lock.json 另判(lockDependenciesChanged:只看第三方依賴條目)。
 * 不含 scripts/data/visual-assertions.json 與截圖程式:歸因那一步把今天的這兩份蓋進參考樹(visual-regression.yml「Recapture the
 * reference commit」),兩次重拍用同一份,它們的改動不會出現在「參考重拍 → 新圖」的差異裡;已提交基準與參考樹之間的落差另由
 * 「已提交基準與參考重拍逐像素相同」那一條擋。
 */
export const DECISION_WINDOW_INPUTS = Object.freeze([
  ...PRODUCT_VISIBLE,
  /^(?:packages\/[^/]+\/)?vite\.config\.[cm]?[jt]s$/,
])
const SHA256 = /^[0-9a-f]{64}$/
const FULL_SHA = /^[0-9a-f]{40}$/
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/
const FUTURE_TOLERANCE_MS = 10 * 60 * 1000
/**
 * 拍出來的圖由哪些檔決定(固定的那一半):預覽看得見的產品內容(SSOT = PRODUCT_VISIBLE)+ 場景清單 + 依賴版本
 *(package-lock.json:playwright / pngjs / pixelmatch / axe 與建置鏈)。渲染器本身由容器映像釘死(tag 等於 lock 的 playwright
 * 版本,ci-workflow-scope 斷言)。另一半 —— 截圖程式 —— 不是固定清單,見 captureProgramClosure。
 */
export const CAPTURE_INPUTS = Object.freeze([
  ...PRODUCT_VISIBLE,
  /^scripts\/data\/visual-assertions\.json$/,
  /^package-lock\.json$/,
])
/** 截圖程式的進入點;它遞移 import 的 scripts/lib/*.mjs 全部算截圖程式。 */
export const CAPTURE_PROGRAM_ENTRY = 'scripts/gates/browser/visual-audit.mjs'
const CAPTURE_PROGRAM_LIB = /^scripts\/lib\/.+\.mjs$/
const RELATIVE_IMPORT = [
  /\bfrom\s*(['"])(\.\.?\/[^'"]+)\1/g, //          import … from './x' / export … from './x'(多行 import 的結尾也是這個形狀)
  /\bimport\s*\(\s*(['"])(\.\.?\/[^'"]+)\1\s*\)/g, // import('./x')
  /\bimport\s*(['"])(\.\.?\/[^'"]+)\1/g, //          import './x'(只為副作用)
]

/**
 * 截圖程式 = visual-audit.mjs + 它遞移 import 的每一支 scripts/lib/*.mjs,**從原始碼機械算出**,不手抄清單。
 * 2026-10-14 的教訓:手抄的清單只有 visual-audit.mjs 與 lib/visual-audit-*.mjs,漏了 lib/launch-browser.mjs(openStory:
 * 靜止格數、字型等待、滑鼠移開 —— 直接決定拍到什麼)、storybook-render-health / a11y-static-server 等,拍完改它們照樣放行。
 * 邊界:只沿著 scripts/lib/ 裡的檔往下走;scripts/lib/closed-tool-execution.mjs 轉出的 packages/governance(封閉 git 執行)
 * 不決定像素,不算。npm 依賴由 package-lock.json 涵蓋(CAPTURE_INPUTS)。
 * 註解裡的 from './x' 也會被算進去 —— 寧可多擋(要重拍),不可少擋。
 * readFile(path) → 檔案內容字串,或 null(該 commit 沒有這個檔)。回傳 { files, missing }(都已排序)。
 */
export function captureProgramClosure(readFile) {
  const files = new Set()
  const missing = new Set()
  const queue = [CAPTURE_PROGRAM_ENTRY]
  while (queue.length) {
    const path = queue.shift()
    if (files.has(path) || missing.has(path)) continue
    const text = readFile(path)
    if (typeof text !== 'string') { missing.add(path); continue }
    files.add(path)
    for (const pattern of RELATIVE_IMPORT) {
      for (const match of text.matchAll(pattern)) {
        const target = posix.normalize(posix.join(posix.dirname(path), match[2]))
        if (CAPTURE_PROGRAM_LIB.test(target)) queue.push(target)
      }
    }
  }
  return { files: [...files].sort(), missing: [...missing].sort() }
}
const NEGATIONS = ['不', '沒', '别', '別', '勿', '莫']
const CLAUSE_END = /[,，。.;；!！\n、]/u

export class ApprovalRefused extends Error {
  constructor(errors) {
    super(`✗ 不套用:${errors.length} 個問題(整批不寫,curated/ 沒有任何變動)\n${errors.map((e) => `  · ${e}`).join('\n')}`)
    this.errors = errors
  }
}

/**
 * 原話裡有沒有一處**肯定**的「可以改」:同一子句、前三個字內沒有否定詞(不可以改 / 可不可以改 / 我不覺得可以改;
 * 「不錯,可以改」的「不」在前一個子句,不算),
 * 而且同一子句裡、它後面沒有問句標記(可以改嗎?/ 可以改了吧?)。
 * 只做這一件事:哪一句對哪一張圖是呼叫端的責任,原話整句寫進收據備查。
 */
export function affirmativeApproval(verbatim) {
  if (typeof verbatim !== 'string' || !verbatim.trim()) return { ok: false, reason: '原話是空的' }
  if (!verbatim.includes(APPROVAL_PHRASE)) return { ok: false, reason: `原話裡沒有「${APPROVAL_PHRASE}」` }
  const reasons = []
  for (let index = verbatim.indexOf(APPROVAL_PHRASE); index >= 0; index = verbatim.indexOf(APPROVAL_PHRASE, index + 1)) {
    // 否定只看同一子句:「不錯,可以改」的「不」在前一個子句,不是在否定這一句
    const before = verbatim.slice(Math.max(0, index - 3), index).split(CLAUSE_END).pop()
    const after = verbatim.slice(index + APPROVAL_PHRASE.length)
    const clause = after.split(CLAUSE_END)[0]
    if (NEGATIONS.some((mark) => before.includes(mark))) { reasons.push(`「${before}${APPROVAL_PHRASE}」是否定或 A-不-A 問句`); continue }
    if (QUESTION_MARKS.some((mark) => clause.includes(mark))) { reasons.push(`「${APPROVAL_PHRASE}${clause}」是問句`); continue }
    return { ok: true, reason: '有一處肯定的「可以改」' }
  }
  return { ok: false, reason: `沒有一處肯定的「${APPROVAL_PHRASE}」(${reasons.join(';')})—— 問句與否定不算核准(M36)` }
}

/** commit 訊息有沒有列這個待辦編號(前面少一碼或後面多一碼的編號都不算)。 */
export function listsBacklogId(message, backlogId) {
  if (!BACKLOG_ID.test(backlogId)) return false
  return new RegExp(`(?<![A-Za-z0-9-])${backlogId}(?![0-9])`).test(String(message))
}

/**
 * 鎖檔裡第三方依賴的條目(key 含 node_modules/ 的:版本 / 來源 / 完整性 / link)。workspace 自己的條目("" 與 packages/<pkg>)
 * 不算 —— 升版 commit 只改它們的 version,裝出來的第三方程式碼一位元都沒變。解析不了 → null(呼叫端當成「變了」)。
 */
export function lockDependencyEntries(text) {
  let lock
  try { lock = JSON.parse(text) } catch { return null }
  const packages = lock && typeof lock.packages === 'object' && !Array.isArray(lock.packages) ? lock.packages : null
  if (!packages) return null
  const entries = {}
  for (const key of Object.keys(packages).sort()) {
    if (!key.includes('node_modules/')) continue
    const value = packages[key] || {}
    entries[key] = JSON.stringify([value.version ?? null, value.resolved ?? null, value.integrity ?? null, value.link ?? null])
  }
  return entries
}

// 會讀 HEAD 的待辦正本(長得快,2026-12-17 已 3.47 MB)、鎖檔與舊版檔案:緩衝上限走共用的 GIT_OUTPUT_MAX_BYTES(= 封閉 git 容許的最大值)
function git(repoRoot, args, { allowFailure = false, output = 'capture' } = {}) {
  const result = runClosedGit(args, { cwd: repoRoot, output, maxOutputBytes: GIT_OUTPUT_MAX_BYTES, timeoutMs: 30_000 })
  if (result.error) throw result.error
  if (result.status !== 0 && !allowFailure) throw new Error(`git ${args.join(' ')} 失敗(exit ${String(result.status)}):${String(result.stderr || '').trim().split('\n')[0]}`)
  return result
}

/**
 * 拍照那個 commit → 現在的 HEAD 與工作區,決定畫面的檔有沒有變。回傳變了的路徑(空 = 沒變);commit 不在本地 = 儀器問題。
 * 截圖程式的範圍從**拍照那個 commit** 的原始碼算(那一版才是拍照時真的載入的);之後若 visual-audit.mjs 多 import 一支新檔,
 * visual-audit.mjs 本身就變了,一樣會被擋。
 */
export function captureInputsChangedSince(repoRoot, commit) {
  const exists = git(repoRoot, ['cat-file', '-e', `${commit}^{commit}`], { allowFailure: true })
  if (exists.status !== 0) return { error: `拍照的 commit ${commit} 不在本地 repo(先 git fetch;讀不到不等於沒變)` }
  const program = captureProgramClosure((path) => {
    const shown = git(repoRoot, ['show', `${commit}:${path}`], { allowFailure: true })
    return shown.status === 0 ? String(shown.stdout) : null
  })
  if (program.missing.length) return { error: `拍照的 commit ${commit.slice(0, 12)} 裡,截圖程式 import 的檔讀不到:${program.missing.join(', ')}(判不了截圖程式有沒有變)` }
  const programFiles = new Set(program.files)
  const isCaptureInput = (path) => programFiles.has(path) || CAPTURE_INPUTS.some((re) => re.test(path))
  // -z:路徑含非 ASCII 時 git 預設會加引號跳脫("packages/…\346…"),^packages\/ 對不上 → 漏擋;-z 輸出原樣路徑(BL-310 同族)
  const committed = String(git(repoRoot, ['diff', '--name-only', '-z', '--no-renames', commit, 'HEAD', '--']).stdout).split('\0').filter(Boolean)
  const status = String(git(repoRoot, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames']).stdout)
  const dirty = status.split('\0').filter(Boolean).map((record) => record.slice(3))
  return { committed: committed.filter(isCaptureInput), dirty: [...new Set(dirty.filter(isCaptureInput))], programFiles: program.files }
}

/**
 * 區間 since..commit 的每個 commit:完整 SHA、父 commit、完整訊息(不只標題 —— 編號常寫在內文)、改了哪些檔。
 * -z 讓路徑原樣輸出;--cc 讓合併 commit 只列解衝突時多改的檔(其餘由被合進來的 commit 各自列)。不截斷。
 */
function windowCommits(repoRoot, since, commit) {
  const out = String(git(repoRoot, ['log', '-z', '--format=%x1e%H%x1f%P%x1f%B%x1f', '--name-only', '--no-renames', '--cc', `${since}..${commit}`]).stdout)
  return out.split('\x1e').filter(Boolean).map((record) => {
    const [sha, parents, message, rest = ''] = record.split('\x1f')
    const files = rest.split('\0').map((path) => path.replace(/^\n/, '')).filter(Boolean)
    return { sha, parents: parents.split(' ').filter(Boolean), message, subject: message.split('\n')[0], files }
  })
}

/** 這個 commit 有沒有改到第三方依賴版本(只比 node_modules/ 條目)。合併、讀不到、解析不了 → 當成有(寧可多擋)。 */
function lockDependenciesChanged(repoRoot, commit) {
  if (commit.parents.length !== 1) return true
  const read = (ref) => {
    const shown = git(repoRoot, ['show', `${ref}:${LOCKFILE}`], { allowFailure: true })
    return shown.status === 0 ? lockDependencyEntries(String(shown.stdout)) : null
  }
  const before = read(commit.parents[0])
  const after = read(commit.sha)
  if (!before || !after) return true
  return JSON.stringify(before) !== JSON.stringify(after)
}

/** 審核包的歸因報告(決定路與說明字那一路共用)。 */
function attributionContext(packageDir) {
  const context = { errors: [] }
  const reportPath = join(packageDir, 'attribution', 'report.json')
  if (!existsSync(reportPath)) context.errors.push('審核包沒有 attribution/report.json(歸因報告)—— 證不出這張為什麼變')
  else {
    try { context.report = JSON.parse(readFileSync(reportPath, 'utf8')) } catch (error) { context.errors.push(`審核包的 attribution/report.json 不是合法 JSON:${error.message}`) }
  }
  return context
}

/** 決定路共用的資料:審核包的歸因報告、HEAD 的待辦正本、區間內每個改到決定畫面的檔的 commit。只在有決定條目時讀一次。 */
function decisionContext(repoRoot, packageDir, manifest) {
  const context = attributionContext(packageDir)
  const sinceRef = context.report?.sinceRef
  if (context.report && !FULL_SHA.test(sinceRef || '')) context.errors.push(`歸因報告沒有完整 40 碼的參考 commit(sinceRef=${sinceRef})—— 區間不明`)
  else if (context.report && manifest.attribution?.sinceRef !== sinceRef) context.errors.push(`歸因報告的參考 commit ${String(sinceRef).slice(0, 12)} ≠ manifest 的 ${String(manifest.attribution?.sinceRef).slice(0, 12)}(審核包被換過)`)
  else if (context.report && git(repoRoot, ['cat-file', '-e', `${sinceRef}^{commit}`], { allowFailure: true }).status !== 0) context.errors.push(`歸因的參考 commit ${sinceRef} 不在本地 repo(先 git fetch --tags;讀不到不等於沒變)`)
  else if (context.report) {
    context.sinceRef = sinceRef
    context.commits = pictureCommits(repoRoot, sinceRef, manifest.source.commit)
  }
  const shown = git(repoRoot, ['show', `HEAD:${BACKLOG_PATH}`], { allowFailure: true })
  if (shown.status !== 0) context.errors.push(`git HEAD 沒有 ${BACKLOG_PATH}(決定在案要讀已提交的待辦正本)`)
  else {
    try {
      const parsed = JSON.parse(String(shown.stdout))
      context.items = new Map((Array.isArray(parsed?.items) ? parsed.items : []).map((item) => [item.id, item]))
    } catch (error) { context.errors.push(`${BACKLOG_PATH} 不是合法 JSON:${error.message}`) }
  }
  return context
}

/** 一段區間裡改到決定畫面的檔的 commit(每個帶 picture = 它改到的那幾個)。檢視頁產頁時也用這一支(user-review-page.mjs verifyDecided)。 */
export function pictureCommits(repoRoot, since, commit) {
  return windowCommits(repoRoot, since, commit).map((entry) => {
    const picture = entry.files.filter((path) => DECISION_WINDOW_INPUTS.some((re) => re.test(path)))
    if (entry.files.includes(LOCKFILE) && lockDependenciesChanged(repoRoot, entry)) picture.push(LOCKFILE)
    return { ...entry, picture }
  }).filter((entry) => entry.picture.length)
}

/**
 * 這張圖的變動是不是只來自那則決定(純函式)。componentDir = 這張圖的元件目錄(沒有 → null,只看共用層)。
 * 回 { decisionCommits, problems }:problems 空 = 證得出;套圖(checkDecisionEntry)與產頁(verifyDecided)同一支,兩邊不會一個放、一個擋。
 */
export function decisionScope({ commits, backlogId, componentDir = null }) {
  const inScope = (path) => (componentDir && path.startsWith(`${componentDir}/`)) || SHARED_LAYER_DIRS.some((dir) => path.startsWith(`${dir}/`))
  const decisionCommits = commits.filter((commit) => listsBacklogId(commit.message, backlogId))
  const others = commits.filter((commit) => !listsBacklogId(commit.message, backlogId))
  const problems = []
  if (!decisionCommits.some((commit) => commit.picture.some(inScope))) problems.push(`區間裡沒有列 ${backlogId} 的 commit 改到這張的歸因範圍(${[componentDir ?? '(無元件目錄)', ...SHARED_LAYER_DIRS].join(', ')})—— 證不出這張的變動是這個決定造成的`)
  const othersIn = others.filter((commit) => commit.picture.some(inScope))
  const othersOut = others.filter((commit) => !commit.picture.some(inScope))
  if (othersIn.length) problems.push(`這張的歸因範圍內還有沒列 ${backlogId} 的 commit 改了決定畫面的檔:${commitList(othersIn)}`)
  if (othersOut.length) problems.push(`區間裡還有沒列 ${backlogId} 的 commit 改了別的決定畫面的檔(歸因沒有逐張依賴圖,證不出沒碰到這張):${commitList(othersOut)}`)
  return { decisionCommits, problems }
}

const commitList = (commits) => commits.map((commit) => `${commit.sha.slice(0, 8)} 「${commit.subject}」(${commit.picture.join(', ')})`).join(';')

/**
 * 歸因報告裡這一張的列,先證它講的就是審核包這兩張圖(決定路與說明字那一路共用):
 * 與 manifest 相同、歸因判定在收的三種、參考重拍 → 新圖逐像素有變、歸因比的新圖 = after.png、已提交基準 before.png = 參考重拍。
 * 不過的每一條都呼叫 fail;回 { row, ok }(row 為 null = 後面沒得驗)。
 */
function attributionRowOf({ packageDir, image, context, fail }) {
  const row = (Array.isArray(context.report.scenarios) ? context.report.scenarios : []).find((candidate) => candidate?.file === image.file)
  if (!row) { fail('審核包的歸因報告(attribution/report.json)沒有這一張'); return { row: null, ok: false } }
  const mine = image.attribution || {}
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  if (!same(row.verdict, mine.verdict) || !same(row.pct, mine.pct) || !same(row.componentDir, mine.componentDir)
    || !same(row.exactChangedPixels, mine.exactChangedPixels) || !same(row.oldRgbaSha256, mine.oldRgbaSha256) || !same(row.newRgbaSha256, mine.newRgbaSha256)
    || !same(row.captionOnly, mine.captionOnly)
    || !same(row.componentCommits ?? [], mine.componentCommits) || !same(row.sharedLayerCommits ?? [], mine.sharedLayerCommits)) {
    fail('審核包的 attribution/report.json 與 manifest 這一張的歸因對不上(包被換過)')
    return { row: null, ok: false }
  }
  if (!DECISION_VERDICTS.includes(row.verdict)) {
    fail(`歸因判 ${row.verdict}:這一路只收 ${DECISION_VERDICTS.join(' / ')}(new-scenario 沒有參考可比;其餘量不到或原因不明)`)
    return { row: null, ok: false }
  }
  let ok = true
  // 逐像素有變:參考重拍 → 新圖 門檻 0 的變動像素數 > 0(identical 只代表感知門檻下 0,不代表沒變)
  if (!Number.isInteger(row.exactChangedPixels) || row.exactChangedPixels <= 0) {
    fail(`歸因列的逐像素變動數(參考重拍 → 新圖,門檻 0)是 ${JSON.stringify(row.exactChangedPixels ?? null)}:區間內的 commit 沒有改出任何像素(或舊版歸因沒有這一欄),證不出這張的變動是區間內的改動造成的`)
    ok = false
  }
  // 直接比像素指紋(M37:不拿感知差異% 當代理):
  //   歸因比的新圖 = 審核包的新圖(changes/<主檔名>/after.png,先驗它就是 manifest 的 afterSha256)—— 逐像素變動數才是這張的;
  //   已提交基準(changes/<主檔名>/before.png,先驗它就是 beforeSha256)= 參考重拍 —— 已提交基準沒落後參考樹
  const pictureDigest = (name, expected) => {
    const path = join(packageDir, 'changes', reviewStem(image.file), name)
    if (!existsSync(path)) return null
    const bytes = readFileSync(path)
    if (sha256(bytes) !== expected) return null
    try { return rgbaDigest(PNG.sync.read(bytes)) } catch { return null }
  }
  const freshDigest = pictureDigest('after.png', image.afterSha256)
  const committedDigest = pictureDigest('before.png', image.beforeSha256)
  if (!SHA256.test(row.newRgbaSha256 || '') || !freshDigest || freshDigest !== row.newRgbaSha256) {
    fail('歸因比的新圖不是審核包這張新圖(像素指紋 newRgbaSha256 缺或對不上):逐像素變動數講的不是這張')
    ok = false
  }
  if (!SHA256.test(row.oldRgbaSha256 || '')) {
    fail('歸因列沒有參考重拍圖的像素指紋 oldRgbaSha256(舊版歸因):比不了已提交基準有沒有落後參考樹')
    ok = false
  } else if (!committedDigest) {
    fail(`審核包缺 changes/${reviewStem(image.file)}/before.png 或它不是 manifest 的舊圖:比不了已提交基準有沒有落後參考樹`)
    ok = false
  } else if (committedDigest !== row.oldRgbaSha256) {
    fail('已提交基準與參考重拍不是逐像素相同:已提交基準本身落後參考樹,那一段不在這份歸因裡(門檻下的落後也算)。先把重拍請求檔的 reference_ref 指到這張舊圖當時的版本(git log -1 -- <這張圖>)再重拍;還是證不出來')
    ok = false
  }
  return { row, ok }
}

/** 說明字那一路的一張圖(BL-1033)。全過回傳收據要記的證明(每一塊元件的框與移動量、變了的說明字框)。 */
function checkCaptionEntry({ packageDir, label, entry, image, context, errors }) {
  const fail = (message) => errors.push(`${label}:${message} → 這張照舊要 user 逐張說「${APPROVAL_PHRASE}」`)
  if (entry.captionOnly !== true) { fail(`captionOnly 只收 true,得到 ${JSON.stringify(entry.captionOnly)}`); return null }
  if (context.errors.length) { for (const message of context.errors) fail(message); return null }
  const { row } = attributionRowOf({ packageDir, image, context, fail })
  if (!row) return null
  if (row.captionOnly?.proven !== true) {
    fail(`歸因沒有證出「只有說明字變」:${row.captionOnly?.reason ?? '沒有這一欄(舊版歸因)'}`)
    return null
  }
  if (!Array.isArray(row.captionOnly.blocks) || row.captionOnly.blocks.length === 0) { fail('歸因的說明字證明沒有列出任何一塊元件(0 塊不是「元件沒變」)'); return null }
  return row.captionOnly
}

/**
 * 決定路的一張圖(BL-310 (a)(b)(c))。不過的每一條都推進 errors、指名原因;全過回傳收據要記的決定出處。
 */
function checkDecisionEntry({ repoRoot, packageDir, label, entry, image, manifest, context, errors }) {
  const fail = (message) => errors.push(`${label}:${message} → 這張照舊要 user 逐張說「${APPROVAL_PHRASE}」`)
  if (!exactKeys(entry.decision, DECISION_REQUIRED, [], `${label} 的 decision`, errors)) return null
  const { backlogId, userVerbatim } = entry.decision
  if (typeof backlogId !== 'string' || !BACKLOG_ID.test(backlogId)) { fail(`decision.backlogId 必須是待辦編號(BL-數字),得到 ${JSON.stringify(backlogId)}`); return null }
  if (context.errors.length) { for (const message of context.errors) fail(message); return null }
  let ok = true
  // (a) 決定在案
  const item = context.items.get(backlogId)
  let where = null
  if (!item) { fail(`git HEAD 的待辦正本裡沒有 ${backlogId}`); ok = false }
  else {
    if (item.status !== 'done') { fail(`${backlogId} 狀態是 ${item.status},不是 done(決定還沒落地)`); ok = false }
    if (typeof userVerbatim !== 'string' || !userVerbatim.trim()) { fail('decision.userVerbatim 是空的'); ok = false }
    else if (isQuestion(userVerbatim)) { fail(`原話「${userVerbatim}」是問句,不算拍板(M36:問句 ≠ 同意)`); ok = false }
    else {
      const record = verbatimOnRecord(item, userVerbatim)
      if (!record.ok) { fail(`${backlogId}:${record.reason}`); ok = false }
      else where = record.where
    }
  }
  // (b) 這張的變動只來自那則決定:先證歸因列講的就是這兩張圖,再看區間裡是誰改的
  const { row, ok: pictured } = attributionRowOf({ packageDir, image, context, fail })
  if (!row) return null
  if (!pictured) ok = false
  const componentDir = row.componentDir ?? null
  if (componentDir !== null && (typeof componentDir !== 'string' || !/^(?:packages|apps)\/[^\0]+[^/]$/.test(componentDir) || componentDir.includes('..'))) {
    fail(`歸因的元件目錄不合格:${JSON.stringify(componentDir)}`)
    return null
  }
  // 歸因列的 commit(各最多 8 個,--oneline 短碼)必須是本機在同一區間、同一路徑算出的前幾個 —— 不一致 = 兩邊算的不是同一件事
  const recompute = (paths) => String(git(repoRoot, ['log', '--format=%H', `${context.sinceRef}..${manifest.source.commit}`, '--', ...paths]).stdout).split('\n').filter(Boolean)
  const agrees = (listed, local) => {
    const shown = local.slice(0, 8)
    return Array.isArray(listed) && listed.length === shown.length && listed.every((line, index) => {
      const abbrev = String(line).split(' ')[0]
      return /^[0-9a-f]{4,40}$/.test(abbrev) && shown[index].startsWith(abbrev)
    })
  }
  if ((componentDir && !agrees(row.componentCommits, recompute([componentDir]))) || !agrees(row.sharedLayerCommits, recompute(SHARED_LAYER_DIRS))) {
    fail(`歸因報告列的 commit 與本機 git 在 ${context.sinceRef.slice(0, 12)}..${manifest.source.commit.slice(0, 12)} 算出來的對不上(本機缺 commit 或歸因被改過)`)
    return null
  }
  const { decisionCommits, problems } = decisionScope({ commits: context.commits, backlogId, componentDir })
  for (const message of problems) { fail(message); ok = false }
  if (!ok) return null
  return {
    backlogId,
    userVerbatim,
    verbatimFoundIn: `${BACKLOG_PATH} ${backlogId}.${where}`,
    referenceCommit: context.sinceRef,
    commits: decisionCommits.map((commit) => ({ sha: commit.sha, subject: commit.subject, files: commit.picture })),
  }
}

function exactKeys(value, required, optional, label, errors) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) { errors.push(`${label} 必須是物件`); return false }
  const keys = Object.keys(value)
  const unknown = keys.filter((key) => !required.includes(key) && !optional.includes(key))
  const missing = required.filter((key) => !keys.includes(key))
  if (unknown.length) errors.push(`${label} 有不認得的欄位:${unknown.join(', ')}`)
  if (missing.length) errors.push(`${label} 缺欄位:${missing.join(', ')}`)
  return !unknown.length && !missing.length
}

function readJson(path, label) {
  if (!existsSync(path)) throw new ApprovalRefused([`${label} 不在:${path}`])
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch (error) { throw new ApprovalRefused([`${label} 不是合法 JSON:${error.message}`]) }
}

function currentBaselineSha(repoRoot, file) {
  const path = resolveVisualBaselinePath({ repoRoot, collection: 'curated', childPath: file })
  return existsSync(path) ? sha256(readFileSync(path)) : null
}

/** 全部驗完才決定;回傳要寫的計畫。任一問題 → ApprovalRefused(列出全部問題)。 */
export function planApprovedBaselines({ repoRoot, packageDir, approvals, now = new Date() }) {
  const errors = []
  const manifest = readJson(join(packageDir, 'manifest.json'), '審核包 manifest.json')
  if (manifest.kind !== REVIEW_PACKAGE_KIND || manifest.schemaVersion !== REVIEW_PACKAGE_SCHEMA_VERSION || !Array.isArray(manifest.images)) {
    throw new ApprovalRefused([`不是審核包的 manifest(kind=${manifest.kind} schemaVersion=${manifest.schemaVersion})`])
  }
  const commit = manifest.source?.commit
  if (!FULL_SHA.test(commit || '')) throw new ApprovalRefused([`manifest 沒有拍照 commit 的完整 40 碼 SHA(source.commit=${commit})`])
  const imagesByFile = new Map(manifest.images.map((image) => [image.file, image]))

  if (!exactKeys(approvals, ['approvals', 'kind', 'schemaVersion'], [], '核准清單', errors)) throw new ApprovalRefused(errors)
  if (approvals.kind !== APPROVALS_KIND || approvals.schemaVersion !== 1) errors.push(`核准清單 kind 必須是 ${APPROVALS_KIND}、schemaVersion 1`)
  if (!Array.isArray(approvals.approvals) || approvals.approvals.length === 0) {
    errors.push('核准清單是空的 —— 沒有任何一張被核准就沒有東西可套用(0 筆不是「全部通過」)')
    throw new ApprovalRefused(errors)
  }

  const plan = []
  const seen = new Set()
  let context = null // 決定路的共用資料:只在清單裡真的有決定條目時才讀(git log / 待辦正本)
  let captionContext = null // 說明字那一路只要歸因報告
  approvals.approvals.forEach((entry, index) => {
    const label = `第 ${index + 1} 筆(${entry?.file ?? '?'})`
    // 帶 decision 欄 = 第二種核准(已拍板決定,BL-310);兩種的欄位各自封閉,混用一律是不認得的欄位
    const byDecision = Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry) && Object.hasOwn(entry, 'decision')
    // 帶 captionOnly 欄 = 第三種(只有說明字變,BL-1033);兩個都帶 → 照決定路的欄位驗,captionOnly 就是不認得的欄位
    const byCaption = !byDecision && Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry) && Object.hasOwn(entry, 'captionOnly')
    const required = byDecision ? DECISION_ENTRY_REQUIRED : byCaption ? CAPTION_ENTRY_REQUIRED : ENTRY_REQUIRED
    if (!exactKeys(entry, required, byDecision || byCaption ? [] : ENTRY_OPTIONAL, label, errors)) return
    const { file } = entry
    if (seen.has(file)) { errors.push(`${label}:同一張圖出現兩次`); return }
    seen.add(file)
    const image = imagesByFile.get(file)
    if (!image) { errors.push(`${label}:審核包裡沒有這張圖(不認得的檔名一律拒絕)`); return }
    if (!APPROVABLE_STATUSES.includes(image.status)) { errors.push(`${label}:這張相對已提交基準是 ${image.status},沒有東西可核准`); return }
    if (!SHA256.test(entry.reviewedAfterSha256 || '')) { errors.push(`${label}:reviewedAfterSha256 必須是 64 碼 sha256`); return }
    if (entry.reviewedAfterSha256 !== image.afterSha256) {
      errors.push(`${label}:user 看到的新圖 ${entry.reviewedAfterSha256.slice(0, 12)}… ≠ 審核包這張 ${image.afterSha256.slice(0, 12)}…(核准綁的是 user 看到的那張)`)
      return
    }
    const expectedBefore = image.beforeSha256 ?? null
    if (entry.reviewedBeforeSha256 !== expectedBefore) {
      errors.push(`${label}:user 看到的舊圖 ${String(entry.reviewedBeforeSha256).slice(0, 12)} ≠ 審核包的舊圖 ${String(expectedBefore).slice(0, 12)}`)
      return
    }
    let decision = null
    let captionOnly = null
    if (byCaption) {
      captionContext ??= attributionContext(packageDir)
      captionOnly = checkCaptionEntry({ packageDir, label, entry, image, context: captionContext, errors })
    } else if (byDecision) {
      context ??= decisionContext(repoRoot, packageDir, manifest)
      decision = checkDecisionEntry({ repoRoot, packageDir, label, entry, image, manifest, context, errors })
    } else {
      const approval = affirmativeApproval(entry.userVerbatim)
      if (!approval.ok) errors.push(`${label}:${approval.reason}`)
      if (typeof entry.approvedAt !== 'string' || !ISO_WITH_ZONE.test(entry.approvedAt) || !Number.isFinite(Date.parse(entry.approvedAt))) {
        errors.push(`${label}:approvedAt 必須是帶時區的 ISO 時間`)
      } else if (Date.parse(entry.approvedAt) > now.getTime() + FUTURE_TOLERANCE_MS) {
        errors.push(`${label}:approvedAt ${entry.approvedAt} 在未來`)
      }
      const verdict = image.attribution?.verdict
      if (!verdict) errors.push(`${label}:審核包沒有這張的歸因結論`)
      else if (BLOCKING_VERDICTS.includes(verdict) && !NEEDS_CAUSE_VERDICTS.includes(verdict)) {
        errors.push(`${label}:歸因判 ${verdict}(量不到),不能接受 —— 先修儀器重拍`)
      } else if (NEEDS_CAUSE_VERDICTS.includes(verdict)) {
        const cause = entry.attributionCause
        if (typeof cause !== 'string' || cause.trim().length < 8) errors.push(`${label}:歸因判 ${verdict}(元件原始碼沒改卻變了 / 對不到元件),attributionCause 必須寫出查到的原因與 commit`)
      }
    }
    // 審核包本身:new/ 與 changes/ 那張必須就是 manifest 寫的那張(包在下載後被換過 → 拒絕)
    const newPath = join(packageDir, 'new', file)
    const afterPath = join(packageDir, 'changes', reviewStem(file), 'after.png')
    if (!existsSync(newPath) || !existsSync(afterPath)) { errors.push(`${label}:審核包缺 new/${file} 或 changes/${reviewStem(file)}/after.png`); return }
    const bytes = readFileSync(newPath)
    if (sha256(bytes) !== image.afterSha256 || sha256(readFileSync(afterPath)) !== image.afterSha256) {
      errors.push(`${label}:審核包裡的圖與 manifest 的 sha256 對不上(下載後被換過或損毀)`)
      return
    }
    try { PNG.sync.read(bytes) } catch (error) { errors.push(`${label}:新圖解不開(${error.message})`); return }
    // repo 裡現在的基準必須還是 user 看到的那張舊圖
    let current
    try { current = currentBaselineSha(repoRoot, file) } catch (error) { errors.push(`${label}:${error.message}`); return }
    if (current !== expectedBefore) {
      errors.push(current === image.afterSha256
        ? `${label}:這張已經套用過了(repo 裡現在的基準就是這張新圖),不用再核准`
        : `${label}:repo 裡現在的基準 ${String(current).slice(0, 12)} ≠ user 看到的舊圖 ${String(expectedBefore).slice(0, 12)}(審核之後被改過,前後對照已失效)`)
      return
    }
    plan.push({ file, bytes, image, entry, decision, captionOnly })
  })

  const changed = captureInputsChangedSince(repoRoot, commit)
  if (changed.error) errors.push(changed.error)
  else {
    if (changed.committed.length) errors.push(`拍照的 commit ${commit.slice(0, 12)} 之後,決定畫面的檔已提交了變動(這批圖不代表現在的產品,要重拍):${changed.committed.join(', ')}`)
    if (changed.dirty.length) errors.push(`工作區有未提交、會改變畫面的檔(先提交或還原再套用):${changed.dirty.join(', ')}`)
  }
  if (errors.length) throw new ApprovalRefused(errors)
  return { manifest, plan }
}

/**
 * 這次沒套用的可核准圖(changed / added)分兩類 —— 不能用「不在這次計畫裡」一概當成沒核准:
 *   alreadyApplied:repo 裡現在的基準已經就是審核包那張新圖(先前那次套用的)
 *   notApproved:   其餘(還是舊圖,或檔不在)—— 保持原樣,等 user
 */
export function classifyUnplanned({ repoRoot, manifest, plan }) {
  const planned = new Set(plan.map((item) => item.file))
  const alreadyApplied = []
  const notApproved = []
  for (const image of manifest.images) {
    if (!APPROVABLE_STATUSES.includes(image.status) || planned.has(image.file)) continue
    let current = null
    try { current = currentBaselineSha(repoRoot, image.file) } catch { current = null }
    ;(current === image.afterSha256 ? alreadyApplied : notApproved).push(image.file)
  }
  return { alreadyApplied, notApproved }
}

/** 這一張靠哪一種核准套用(收據與 visual-approved-baselines.mjs 共用)。 */
export const approvedByOf = ({ decision, captionOnly }) => decision ? 'decision' : captionOnly ? 'caption-only' : 'user-verbatim'

/** 驗完才寫;寫完逐張讀回。dryRun 只回傳計畫。 */
export function applyApprovedBaselines({ repoRoot = ROOT, packageDir, approvals, dryRun = false, now = new Date() }) {
  const { manifest, plan } = planApprovedBaselines({ repoRoot, packageDir, approvals, now })
  if (dryRun) return { dryRun: true, manifest, plan, receiptPath: null }
  const written = []
  for (const item of plan) {
    const target = prepareVisualBaselineFile({ repoRoot, collection: 'curated', childPath: item.file })
    writeFileSync(target, item.bytes)
    written.push({ item, target })
  }
  const mismatched = written.filter(({ item, target }) => sha256(readFileSync(target)) !== item.image.afterSha256).map(({ item }) => item.file)
  if (mismatched.length) throw new Error(`✗ 寫入後讀回的 sha256 不對:${mismatched.join(', ')}(用 git checkout -- 還原 curated/ 再查)`)
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  const receiptPath = prepareRuntimeEvidenceFile({ repoRoot, relativePath: `visual/baseline-apply/receipt-${stamp}.json` })
  const receipt = {
    schemaVersion: 1,
    kind: 'visual-baseline-apply-receipt',
    appliedAt: now.toISOString(),
    package: { manifestSha256: sha256(readFileSync(join(packageDir, 'manifest.json'))), source: manifest.source },
    applied: plan.map(({ file, image, entry, decision, captionOnly }) => ({
      file,
      beforeSha256: image.beforeSha256 ?? null,
      afterSha256: image.afterSha256,
      status: image.status,
      attributionVerdict: image.attribution?.verdict ?? null,
      attributionCause: entry.attributionCause ?? null,
      // approvedBy:user-verbatim = user 逐張說「可以改」;decision = 已拍板的 UI/UX 決定造成(BL-310),decision 欄記出處;
      // caption-only = 逐像素證出元件沒變、只有說明字變(BL-1033),captionOnly 欄記證明,沒有 user 原話
      approvedBy: approvedByOf({ decision, captionOnly }),
      userVerbatim: decision ? decision.userVerbatim : entry.userVerbatim ?? null,
      approvedAt: decision ? null : entry.approvedAt ?? null,
      decision,
      captionOnly,
    })),
    ...classifyUnplanned({ repoRoot, manifest, plan }),
  }
  writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`)
  return { dryRun: false, manifest, plan, receiptPath, receipt }
}

function main(argv) {
  const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null }
  const packageArg = valueOf('--package')
  const approvalsArg = valueOf('--approvals')
  if (!packageArg || !approvalsArg) { console.error('用法:--package <審核包目錄> --approvals <核准清單.json> [--dry-run]'); return 2 }
  const packageDir = resolve(packageArg)
  const approvals = readJson(resolve(approvalsArg), '核准清單')
  const result = applyApprovedBaselines({ repoRoot: ROOT, packageDir, approvals, dryRun: argv.includes('--dry-run') })
  const verb = result.dryRun ? '會換' : '已換'
  console.log(`✓ ${verb} ${result.plan.length} 張(拍照 commit ${result.manifest.source.commit.slice(0, 12)},run ${result.manifest.source.runId ?? '?'}):`)
  for (const { file, image, entry, decision, captionOnly } of result.plan) {
    const why = captionOnly
      ? `只有說明字${captionOnly.swapped ? '或規格表內距' : ''}變:${captionOnly.blocks.length} 塊元件逐像素沒變`
      : decision
      ? `已拍板決定 ${decision.backlogId}「${decision.userVerbatim}」(${decision.verbatimFoundIn};commit ${decision.commits.map((c) => c.sha.slice(0, 8)).join(' ')})`
      : `「${entry.userVerbatim}」${entry.approvedAt}`
    console.log(`  ${file}  ${String(image.beforeSha256 ?? '(新增)').slice(0, 12)} → ${image.afterSha256.slice(0, 12)}  ${why}`)
  }
  const { alreadyApplied, notApproved } = classifyUnplanned({ repoRoot: ROOT, manifest: result.manifest, plan: result.plan })
  if (alreadyApplied.length) console.log(`  先前已套用(repo 裡已是這張新圖):${alreadyApplied.join(', ')}`)
  if (notApproved.length) console.log(`  沒被核准、保持原樣:${notApproved.join(', ')}`)
  if (result.receiptPath) console.log(`  收據:${result.receiptPath}`)
  return 0
}

// 比 realpath 不比字面路徑:經 symlink 呼叫時字面不等,CLI 會靜默不跑、結束碼 0(假綠)
const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
