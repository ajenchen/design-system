#!/usr/bin/env node
/**
 * @takes-over packages/design-system/ds-canonical/rules/meta-patterns.md#M20 「`stop_self_audit.sh` Mechanism 12:要「發版」前必有綁產品指紋與 HEAD、零未解的機器可讀項目自我稽核紀錄(`governance/memory/feedback_solo_dev_workflow.md`;經過詳 historical-bugs.md「M20」)」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M20 「`stop_self_audit.sh` Mechanism 12:要「發版」前必有綁產品指紋與 HEAD、零未解的機器可讀項目自我稽核紀錄(`governance/memory/feedback_solo_dev_workflow.md`;經過詳 historical-bugs.md「M20」)」
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M20 「要「發版」前必有綁產品指紋與 HEAD、零未解的機器可讀項目自我稽核紀錄」
 * @gate-contract
 *   保證: AI 向 user 要發版同意之前,手上有一份「機器可讀項目自我稽核」紀錄,而且這份紀錄
 *         (a) 綁的是現在這一份:產品指紋 = 現在 HEAD 的產品指紋(preview-binding),工作樹與 CI 讀回量的是現在的 HEAD
 *             (record.headSha = HEAD,git-worktree / pr-checks 兩項);(b) 未解 0;(c) 由本腳本照機器讀回產生。
 *         stop_self_audit.sh Mechanism 12 每個 Stop 呼叫 `stop-check`:回覆在要同意 + 紀錄缺任一項 → 擋 turn。
 *   紅: 要同意 + 沒有紀錄 / 產品指紋 ≠ 現在 / record.headSha ≠ HEAD(例:紀錄之後只改治理檔把 CI 弄紅)/ 未解 > 0 /
 *       紀錄不是本腳本照來源產生(手改、少項、腳本換版)/ 紀錄路徑是符號連結或硬連結 → exit 2 並逐項說缺什麼。
 *   綠: 回覆沒有在要同意(引述過去的同意、解釋規則、回答「什麼時候會問你」、受理 user 剛說的「發版」)→ exit 0,不讀紀錄;
 *       要同意 + 紀錄三項都成立 → exit 0。兩面對照在 scripts/tests/tools/test-release-self-audit.mjs 與
 *       packages/design-system/ds-canonical/hooks/tests/test_stop_self_audit.sh Tests 80–92。
 *
 * ── 為什麼有這支(2026-11-18 起,工作包 E7)──
 * 2026-11-17 AI 回報只剩 A101、A41 兩件,就請 user 看預覽說「發版」;user 追問後,自查才查出 24 項沒做完或做錯。
 * user 原話(2026-11-17 20:01 台灣時間,逐字):
 *   「你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪」
 * 發版同意早就綁產品指紋(release-orchestrator.mjs `consentCoversHead`),但「AI 開口要同意之前有沒有先把自己查乾淨」
 * 沒有任何機械面,只靠 AI 自律 —— 而自律已經失敗過(M20)。這支把「先查機器看得到的那一半再開口」變成 Stop hook 擋得住的條件。
 *
 * ── 名稱照實(2026-11-21,交接 process-audit 根因 9)──
 * 規劃原名「發版前零問題自我稽核」名不副實:清單只有機器讀回的項目,11-17 漏報的 24 項大多它看不到。
 * 所以叫「機器可讀項目自我稽核」,對 user 也只能這樣說:零未解 = 機器看得到的那幾項沒問題,不等於沒有遺漏。
 *
 * ── 三個條件(缺一就擋)──
 *   (a) 綁現在這一份,兩個單位分開驗:
 *       - preview-binding 綁產品指紋(與發版同意同一個單位):直接呼叫 release-orchestrator.mjs 的
 *         productContentDigest / PRODUCT_VISIBLE,不另寫第二份指紋算法。
 *       - git-worktree、pr-checks 量的是「那一刻的 HEAD」:record.headSha 必須等於現在的 HEAD。
 *         產品指紋不夠 —— 之後只改治理檔、把 CI 弄紅,產品指紋不變,拿「CI 全綠」的舊紀錄去要同意就會放行
 *         (交接 process-audit 根因 9 第 1 點;對照組在兩支測試裡)。
 *   (b) 未解 = 0:由紀錄裡的逐項清單**重算**,不信紀錄自己寫的數字。
 *   (c) 由本腳本照可驗證來源產生:紀錄記下產生它的腳本 blob(換版即失效)、整份內容的 sha256(手改即失效),
 *       必備的五個來源(2026-11-28 加 version-bump、2026-12-04 加 fresh-consumer)一個都不能少,每個「沒問題」都要帶得出機器形狀的證據
 *       (例:CI 那一項要有 PR head 與必過檢查清單;版號那一項要有版號、release 讀回、兩邊的產品指紋,驗證端照證據重判一次)。
 *
 * ── 清單來源(全部是機器讀回,沒有任何一項是 AI 寫的一句話)──
 *   git-worktree     `git status --porcelain`:有沒提交 / 沒追蹤的檔 = 未解(做了沒交代,或亂做的殘留)。
 *   preview-binding  upstream 分支的產品指紋 = HEAD 的產品指紋:不相等 = user 在預覽上看到的不是這一份。
 *   pr-checks        release-orchestrator.mjs 的 collectLiveObservation + buildFiveStepStatus(= `release:status` 同一份讀回):
 *                    PR head 必須是這個 HEAD、必過檢查非空且全綠。讀不到(沒網路 / 沒憑證)= 未解,不是沒問題(M37)。
 *   version-bump     release-orchestrator.mjs 的 readVersionBump / classifyVersionBump(pr-checks 合併前判版號的同一支,2026-11-28 R100):
 *                    這個版號已經發布過、而 HEAD 的出貨內容指紋與那個 tag 不同 = 版號沒升 = 未解;只改治理(指紋相同)不算;
 *                    出貨內容指紋 = releaseContentDigest(npm 三包會收到的檔 ∪ 預覽看得見的檔,BL-224),紀錄另存一份 releaseDigest
 *                    給驗證端對證據(產品指紋 productDigest 只給 preview-binding,兩個單位不混用);
 *                    讀不到 release 或 tag 的 commit = 未解(儀器失效)。錨:beta.152 三項全過、照規則要了同意,
 *                    合併後 publish 才判 stale-version,多開 PR #178 升版號。
 *   fresh-consumer   這個 HEAD 上 ci.yml「Verify fresh consumer」那一關(本 commit 打包的三個套件 → 空資料夾 init → npm 安裝 →
 *                    setup:all → build,BL-220)的 check run:有、head 是這個 HEAD、completed + success 才算綠;
 *                    沒有 / 在跑 / 紅 / 讀不到 = 未解。它也被 fan-in 的必過檢查吃進去,單獨列出是因為 user 2026-12-04 原話
 *                    「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」—— 紀錄要指名這一關。
 *   product-visible-changes(只列、不計入未解):merge-base 以來改到的預覽看得見的檔,讓 AI 把清單照實擺給 user 看。
 * 交接檔 OPEN-ITEMS、workflow journal 的 notDone 之類 AI 自己維護的待辦**不是**來源:它們不在 repo、跨不了 provider,
 * 而且 AI 隨手就能改,拿它當來源就是自我證明。帳本「未指派 = 0」是編排層的前置條件,不在這支(process-audit 根因 9 修法)。
 *
 * ── 界線(照實寫)──
 *   - 本機沒有任何秘密,一個**蓄意**手寫整份紀錄、自己算好 sha256 的行為擋不住;擋得住的是「忘了查 / 懶得查 / 查了沒修 /
 *     查完又改」,也就是 11-17 那一種。蓄意偽造會在對話紀錄留下寫 .git/governance-runtime 的指令,不是這支要防的面。
 *   - 機器讀回看不到 AI 記在別處、還沒做的事。紀錄零未解 ≠ 沒有遺漏;另一半仍要 AI 在回覆裡照實列。
 *
 * 用法:
 *   node scripts/tools/release-self-audit.mjs record [--json]   產生紀錄(寫進 <git-dir>/governance-runtime/release-self-audit/current.json)
 *        exit 0 = 零未解;1 = 有未解(紀錄照寫,stop-check 會引用它列的項目);2 = 寫不出紀錄(儀器失效)
 *   node scripts/tools/release-self-audit.mjs verify [--json]   讀現有紀錄、對現在的 HEAD 驗 (a)(b)(c);exit 0 / 1
 *   node scripts/tools/release-self-audit.mjs stop-check        給 Stop hook 用:stdin 一個 JSON
 *        {reply, delivered[], options[], currentUser(一句,或本回合每一句一格的陣列)};exit 0 = 放行、2 = 擋(stdout 帶 reason)、1 = 輸入壞掉
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  closeSync, constants as fsConstants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, realpathSync,
  renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyConsentPrompt, isReleaseRequestPhrase, loadConsentPolicy, userVoiceOfPrompt } from '../lib/release-consent-language.mjs'
import {
  PRODUCT_VISIBLE, buildFiveStepStatus, ciTimeoutHeadroomForReport, classifyVersionBump, collectLiveObservation, defenseHealthForReport,
  loadReleaseWorkflow, packageVersion, productContentDigest, readCommitCheckRuns, readReleaseNotesLengthState, readVersionBump, releaseContentDigest,
  scheduledMonitorsForReport, versionBumpMessage, withGitHubReadBudget,
} from './release-orchestrator.mjs'
import { DEFENSE_MERGE_STOP, batchWithPendingRounds, defenseMergeStop, readDefenseHealth } from '../lib/defense-health.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { splitNulPaths } from '../lib/git-nul-paths.mjs'
import { headExcludes, IN_CHAT_TAIL, narrowHeadExcludes } from '../../packages/design-system/ds-canonical/hooks/lib/request-exclusion.mjs'
import { MODE_IDS as FRESH_CONSUMER_MODES, ROUNDS as FRESH_CONSUMER_ROUNDS } from '../lib/registry-install-verification.mjs'

const SELF_PATH = fileURLToPath(import.meta.url)
const ROOT = resolve(dirname(SELF_PATH), '../..')

export const SELF_AUDIT_NAME = '發版前機器可讀項目自我稽核'
export const SELF_AUDIT_SCHEMA_VERSION = 1
export const SELF_AUDIT_KIND = 'release-self-audit'
export const SELF_AUDIT_GENERATOR = 'scripts/tools/release-self-audit.mjs'
export const REQUIRED_SOURCES = Object.freeze(['git-worktree', 'preview-binding', 'pr-checks', 'version-bump', 'fresh-consumer', 'defense-health'])
export const INFO_SOURCES = Object.freeze(['product-visible-changes'])
/** 量的是「那一刻的 HEAD」的項目:record.headSha 必須等於現在的 HEAD(產品指紋只給 preview-binding)。 */
export const HEAD_BOUND_SOURCES = Object.freeze(['git-worktree', 'pr-checks', 'version-bump', 'fresh-consumer', 'defense-health'])
// ci.yml 合併前那一關(verify-fresh-consumer job)的 job 名稱;測試釘住它與 ci.yml 逐字一致。
export const FRESH_CONSUMER_CHECK_NAME = 'Verify fresh consumer(packed release → setup:all → build)'
// 0.1.0-beta.164(BL-514 / BL-516)起那一關是共用安裝驗證的 matrix(模式 × 回合),GitHub 的 check run 名 = 「<job 名> (<mode>, <round>)」,
// 一格一個;要每一格都在這個 HEAD 上綠才算。名字的展開規則與 scripts/lib/ci-full-suite.mjs expectedCiJobNames 相同(測試逐字比對兩者)。
export const FRESH_CONSUMER_CELL_NAMES = Object.freeze(FRESH_CONSUMER_MODES.flatMap((mode) => FRESH_CONSUMER_ROUNDS.map((round) => `${FRESH_CONSUMER_CHECK_NAME} (${mode}, ${round})`)))
export const BLOCK_MARKER = 'RELEASE-SELF-AUDIT BLOCKER'
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「五份清單都塞滿 200 筆、每筆都取最長的樣子,算出來一份 453 KB;上限 1 MiB(1024 × 1024),約 2.3 倍(倍數是 AI 推導)」
const MAX_RECORD_BYTES = 1024 * 1024
// @value-role: output-cap — 證據裡最多列幾條路徑 / check(其餘只算數量),不影響判定
const MAX_LISTED_PATHS = 200
const USER_VERBATIM_2026_11_17 = '你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪'

// ─────────────────────────────────────────────────────────────────────────────
// 一、這則回覆是不是在「向 user 要發版同意」
// ─────────────────────────────────────────────────────────────────────────────
// 什麼字算同意,只有一份判準:release-consent-language.mjs 的 classifyConsentPrompt(與 hook、手動落地共用)。
// 這裡只多回答一件事 —— AI 是不是在**請 user 現在說**那句會被判成同意的話。形狀:
//   說 / 講 / 回 / 回覆 / 回答 / 打 / 輸入 / 留言(+ 一句 / 一聲 / 聲 / 個 / 一下)緊接「X」(或「X」或「Y」…),
//   X 交給 isReleaseRequestPhrase(同一份判準:consent,或同意詞後面還接著字的 mention,例「發版到 npm」)判為在要,
//   而且這個請求是「現在」的:
//     前面緊接 請 / 麻煩 / 沒問題就(再)/ 沒意見就 / 直接 / 只要(中間可夾「在對話(框)」);或同句前面有 只差你 / 只等你;或引號後緊接 就好 / 我就 / 兩個字 / 這幾個字…
//   排除(引號內的字不算):動詞所在的子句有 之後 / 之前 / 才會 / 再請 / 會請 / 不會 / 不准 / 最後會 / 到時 / 剛才 / 已經 …,
//   或整句以 規則是 / 規定: / 例如 / 錨例 / 原話 開頭框住 —— 那些是在講以後才會問、解釋規則、引述過去,不是現在在要。
// 只看送到 user 面前的文字:可見回覆、推播訊息、AskUserQuestion 的題目;選項的 label 直接交給 isReleaseRequestPhrase。
// 2026-11-21(RC-LANG-FP 規格核對必修 1):判準加了 mention 之後,這兩條路若只認 consent,「說「發版到 npm」」、
// 選項「發版 beta.140」就不再算在要(base 都算);所以改認 isReleaseRequestPhrase。只有前面緊接 上次 / 已 / 沒 … 的
// (選項「還原已發布的 Button tertiary xs」)改成不算 —— base 算在要是誤判。兩面在 scripts/tests/tools/test-release-self-audit.mjs 鎖住。
// 不看:程式碼區塊、> 引用行、行內 `code`、引號裡面的請求(那是在引述,例如引自己 11-17 那句錯誤示範)。
// 本輪真 user 訊息本身判為 consent → 回覆是在受理 user 剛說的「發版」,不是在要。
// 刻意窄:誤擋的代價是 turn 結束不了;已知不涵蓋 —— 英文要同意、不用引號的要法(「你說發版我就合併」)。

const OPENERS = new Map([['「', '」'], ['『', '』'], ['“', '”']])
const SENTENCE_END = new Set(['。', '！', '？', '!', '?', '；', ';', '\n'])
const CLAUSE_SEP = new Set(['，', ',', '、', '：', ':'])
const SAY_VERBS = ['回覆', '回答', '留言', '輸入', '說', '講', '回', '打']
const VERB_FILLERS = ['一句', '一聲', '一下', '聲', '個']
const BEFORE_POSITIVE_TAIL = [
  /(?:請|麻煩|煩請)(?:你|您)?(?:直接|就)?\s*$/u,
  /(?:沒問題|沒有問題|沒意見|沒有意見|OK|ok|可以的話|確認無誤)(?:的話)?[，,、\s]*(?:就直接|就|直接|再)?\s*$/u,
  /(?:直接|只要|只需要?)\s*$/u,
]
// 「沒問題就在對話說「發版」」:動詞前的「在對話(框)(裡)」是地點,比對前先拿掉(IN_CHAT_TAIL 住 hooks/lib/request-exclusion.mjs)。
const BEFORE_POSITIVE_ANYWHERE = /(?:只差|只等|只剩|就差|就等)(?:你|您)/u
const AFTER_POSITIVE = /^\s*[，,]?\s*(?:就好|就行|就可以了|即可|我就|兩個字|這兩個字|這幾個字|幾個字|這句話|這一句|一句話)/u
// 2026-12-15(BL-539 必修 M10 同族全修 + 再驗必修):HEAD_EXCLUDE 與下方 NARROW_HEAD_EXCLUDE 同一個判法(headExcludes,fail-closed,
// 見下方 ⓐ)。「到時候」排在「到時」前面:讓「到時候仍請你說」的排除詞吃到「候」,中間只剩填充字「仍」。
const HEAD_EXCLUDE = /之後|以後|之前|以前|才會|才能|才請|再請|會請|不會|不用|不必|不需|無需|無須|毋須|不准|不得|不能|禁止|最後會|最後才|屆時|到時候|到時|等到|我會|將會|會再|稍後|晚點|明天|下一輪|剛才|剛剛|已經|上次|那時|當時|曾經|假如/u
const HEAD_EXCLUDE_AT = new RegExp(HEAD_EXCLUDE.source, 'uy')
// 時間框(以後 / 到時 / 稍後 / 剛才 / 已經 …)後面接 再次 / 仍 / 重新 還是同一個時間框(「之後再次請你說」「屆時仍請你說」「稍後重新請你說」= 以後才問)。
// 清單來源 = 判定表實證:test-release-self-audit.mjs BL539_DEFERRAL_KEEP 與 166 規格核對再驗的「以後才問」6 句,各自需要的字,沒有多列。
// 「正式」:兩則真實回覆都是以後才問 —— 03705210 2026-12-14T10:45:15Z「…印出零未解，我才會正式請你說「發版」」、
// 6af75281 2026-12-10T19:57:30Z「…稽核零未解之後,我才會正式請你說「發版」」(協調者 2026-12-15 定:實證填充字,不是轉回字白名單)。
// 已知同級風險:「…所以我才會正式請你說」若其實是真請求會被放過,但去掉「正式」的「…所以我才會請你說」本來就因「才會」緊貼而放過,風險等級不變。
const DEFERRAL_GAP_FILLERS = ['再次', '重新', '仍', '正式']
// 整句是在解釋規則 / 舉例 / 引述(框在句首,不一定跟動詞同一個子句):「規則是:你看過沒問題就說「發版」」。
const SENTENCE_FRAME_EXCLUDE = /規則是|規定是|流程是|規則[:：]|規定[:：]|流程[:：]|例如|比如|舉例|錨例|原話/u
const AFTER_EXCLUDE = /^\s*(?:之後|以後|之前|以前|後|前|才)/u
// 2026-12-15(BL-539 A,收窄;噪音證據 = 四次誤擋,逐字):描述過去 / 引述已撤回的請求、否定、回答「何時」的時間估計,都不是「現在在要」。
//   ① 協調者 ad1ba21e 2026-12-15T06:21:59Z 描述歷史被擋:「查出來，那 4 次擋下都是真的太早請你說「發版」，正確的修法是撤回那句話…」
//      —— 動詞所在子句有 擋下 / 太早 / 那 N 次:在講那幾次被擋的請求。
//   ② 9a278495 2026-12-14T05:56:15Z 撤回被擋:「所以上一則請你回「發版」先不算」—— 上一則…先不算:引述並撤回前一則的請求。
//   ③ 03705210 2026-12-14T10:45:23Z 撤回被擋:「…現在還不是請你說「發版」的時候。」—— 否定(不是 / 並非)。
//   ④ 03705210 2026-12-14T10:45:13Z 回答 user「何時可以發版」:「最快明天(12/15)上午，大約 10 點到中午之間，可以請你說「發版」。」
//      —— 最快 / 最早 / 最慢 / 最晚 + 時間點(本段檔頭「回答什麼時候會問你」不算,同 到時候 / 之後);時間點在前一個子句(中間只隔純時間子句,見下方 ⓑ)。
//      只認「最X + 時間點」,不認單獨的「最快」(「最快的做法是直接說「發版」」仍是在要)。
//   真的請求照擋(03705210 2026-12-14T08:54Z 推播「要事先同意請直接說「發版」」、ad410fb7 2026-12-14T23:13Z「…你看過預覽，如果沒問題就說「發版」」),
//   兩面與對照組(consentRequestInSentence 的規則開關)在 scripts/tests/tools/test-release-self-audit.mjs「BL-539」那幾格。
// 2026-12-15(BL-539 必修,166 規格核對 M1):上面第一版「動詞所在子句任何位置有排除詞」「整句任何位置有 最X + 時間點」就放行,
//   放過了真的請求(「這不是催促而是請你說「發版」」「撤回舊說法並請你說「發版」」「最早 3 點，現在請你說「發版」」…)。
//   改成排除要**直接修飾這一次請求**才放行(narrowHeadExcludes / estimateFramesRequest):
//   ⓐ 排除詞:取動詞所在子句裡最後一個排除詞,它要**緊貼**請求(「請 / 麻煩 + 你 + 直接 / 就」)才排除;中間只准夾已知安全的填充字
//      (NARROW_GAP_FILLERS / DEFERRAL_GAP_FILLERS,清單來自判定表實證),夾了任何別的字 = 視為轉回請求、照擋(fail-closed)。
//      (「那 4 次擋下都是真的太早請你說」太早緊貼請求 → 排除;「上一則被擋下所以重新請你說」「上一則被擋下然而這次請你說」→ 照擋。)
//      166 規格核對再驗(必修第 2 輪):第一版列「哪些字算轉回」的白名單補不完(然而 / 而 / 這次 / 這回 / 接著 / 現已 都漏)→ 改成列「哪些字可以夾在中間」。
//      代價(接受的誤擋):中間夾了別的字、其實是在描述過去 / 以後才問的句子會被擋(例「等到目前這批跑完請你說」「前一則的最後一段寫成像是在請你說」),
//      不為留住它們再加清單;要描述就讓排除詞緊貼請求,或用「那句不算」/ 逗號分開。
//   ⓑ 時間估計:只認「可能性語氣」的請求(可以 / 能 + 請你,= 到那時候才可以請你說;祈使「請你說」不算估計),請求子句沒有 現在 / 目前,
//      且估計在請求同一子句、或前面只隔著**純時間**的子句(④「最快明天(12/15)上午，大約 10 點到中午之間，可以請你說」);
//      估計所在子句另有述語(「最快今天 15 點可合併，請你說」)= 估計修飾的是合併、不是請求 → 不排除。
//   「祈使不算估計」是 AI 推導(規格核對建議 + 協調者例句「最快明天上午可以請你說」= 未來許可),寧可多擋一次也不放過真請求。
// NARROW_HEAD_EXCLUDE / NARROW_GAP_FILLERS / headExcludes / narrowHeadExcludes 住 packages/design-system/ds-canonical/hooks/lib/request-exclusion.mjs
// (2026-12-15 BL-570 → 0.1.0-beta.167:lib/ask-route.mjs 的 M13 消費同一支,M37 一份判準兩處消費)。
const NARROW_AFTER_EXCLUDE = /^\s*(?:那句|那段)?\s*(?:先|也)?(?:不算|作廢)/u
const ESTIMATE_FRAME_EXCLUDE = /(?:最快|最早|最慢|最晚)\s*(?:今天|明天|後天|今晚|明早|明晚|下週|下周|週[一二三四五六日]|[0-9０-９]+\s*(?:點|號|日|\/))/u
const MODAL_REQUEST_TAIL = /(?:可以|能夠|能)\s*(?:請|麻煩|煩請)(?:你|您)?(?:直接|就)?\s*$/u
const PRESENT_MARK = /現在|目前|此刻|馬上|立刻|立即/u
// 純時間子句:拿掉這些字之後什麼都不剩(「最快明天(12/15)上午」「大約 10 點到中午之間」)。
const TIME_ONLY_TOKENS = /最快|最早|最慢|最晚|大約|大概|約莫|約|左右|前後|之間|之前|以前|到|至|今天|明天|後天|今晚|今早|明早|明晚|今日|明日|(?:下|這|本)\s*(?:週|周)[一二三四五六日]?|週[一二三四五六日]|星期[一二三四五六日天]|上午|下午|中午|晚上|早上|傍晚|凌晨|[0-9０-９]+(?:\s*(?:點半|點|時|分|號|日|月))?|[〇零一二三四五六七八九十兩]+\s*(?:點半|點|時|號|日)|[/／~～\-–—()（）\s]/gu

/** 程式碼區塊、> 引用行、行內 code 都是在貼東西,不是在對 user 說話 —— 換成空白(保留長度不影響位置)。 */
export function proseOnly(text) {
  const lines = []
  let fenced = false
  for (const line of String(text ?? '').split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) { fenced = !fenced; lines.push(''); continue }
    if (fenced || /^\s*>/.test(line)) { lines.push(''); continue }
    lines.push(line.replace(/`[^`\n]*`/g, (match) => ' '.repeat(match.length)))
  }
  return lines.join('\n')
}

/** 以句末標點切句;引號裡的標點不切(「可以改，發版」是一句話)。沒關上的引號遇到換行就重置,不讓它吃掉整段。 */
export function splitSentences(text) {
  const out = []
  let buffer = ''
  let stack = []
  for (const ch of String(text ?? '')) {
    if (OPENERS.has(ch)) stack.push(OPENERS.get(ch))
    else if (stack.length && ch === stack[stack.length - 1]) stack.pop()
    if (ch === '\n' || (!stack.length && SENTENCE_END.has(ch))) {
      if (buffer.trim()) out.push(buffer)
      buffer = ''
      if (ch === '\n') stack = []
      continue
    }
    buffer += ch
  }
  if (buffer.trim()) out.push(buffer)
  return out
}

function quoteDepths(sentence) {
  const depths = new Array(sentence.length)
  const stack = []
  for (let index = 0; index < sentence.length; index += 1) {
    depths[index] = stack.length
    const ch = sentence[index]
    if (OPENERS.has(ch)) stack.push(OPENERS.get(ch))
    else if (stack.length && ch === stack[stack.length - 1]) stack.pop()
  }
  return depths
}

function matchingClose(sentence, openIndex) {
  const stack = [OPENERS.get(sentence[openIndex])]
  for (let index = openIndex + 1; index < sentence.length; index += 1) {
    const ch = sentence[index]
    if (OPENERS.has(ch)) stack.push(OPENERS.get(ch))
    else if (ch === stack[stack.length - 1]) {
      stack.pop()
      if (!stack.length) return index
    }
  }
  return -1
}

/** 句中「說 / 回 …」緊接引號的請求,連同「或「Y」」串起來的選項。只認引號外(深度 0)的動詞。 */
export function findSayRequests(sentence) {
  const depths = quoteDepths(sentence)
  const requests = []
  for (let index = 0; index < sentence.length; index += 1) {
    if (depths[index] !== 0) continue
    const verb = SAY_VERBS.find((candidate) => sentence.startsWith(candidate, index))
    if (!verb) continue
    let cursor = index + verb.length
    const filler = VERB_FILLERS.find((candidate) => sentence.startsWith(candidate, cursor))
    if (filler) cursor += filler.length
    while (sentence[cursor] === ' ') cursor += 1
    if (!OPENERS.has(sentence[cursor])) continue
    const phrases = []
    let chainEnd = cursor
    for (;;) {
      const close = matchingClose(sentence, chainEnd)
      if (close < 0) break
      phrases.push(sentence.slice(chainEnd + 1, close))
      chainEnd = close + 1
      const connector = /^\s*(?:或是|或者|還是|或|、|\/|跟|和)\s*/u.exec(sentence.slice(chainEnd))
      if (connector && OPENERS.has(sentence[chainEnd + connector[0].length])) {
        chainEnd += connector[0].length
        continue
      }
      break
    }
    if (!phrases.length) continue
    requests.push({ verbIndex: index, chainEnd, phrases })
    index = chainEnd - 1
  }
  return requests
}

function blankQuoted(text) {
  const depths = quoteDepths(text)
  let out = ''
  for (let index = 0; index < text.length; index += 1) out += depths[index] > 0 && !OPENERS.has(text[index]) ? '□' : text[index]
  return out
}

function headClause(before) {
  const blanked = blankQuoted(before)
  let start = blanked.length
  while (start > 0 && !CLAUSE_SEP.has(blanked[start - 1])) start -= 1
  return blanked.slice(start)
}

/** 以後才會問 / 剛才 / 已經 …(HEAD_EXCLUDE)直接修飾這一次請求。rules = 規則開關(見 consentRequestInSentence;對照組用)。 */
export function deferredHeadExcludes(head, { directModifier = true } = {}) {
  return headExcludes(head, HEAD_EXCLUDE_AT, DEFERRAL_GAP_FILLERS, { directModifier })
}

export { narrowHeadExcludes }

function isTimeOnlyClause(clause) {
  return Boolean(clause.trim()) && !clause.replace(TIME_ONLY_TOKENS, '')
}

/** BL-539 ⓑ:時間估計直接修飾可能性語氣的請求(同一子句,或前面只隔著純時間子句)才算在回答「何時」。blankedBefore = 動詞之前整句(已遮引號)。 */
function estimateModifiesRequest(blankedBefore) {
  const clauses = []
  let current = ''
  for (const ch of blankedBefore) {
    if (CLAUSE_SEP.has(ch)) { clauses.push(current); current = '' } else current += ch
  }
  const head = current.replace(IN_CHAT_TAIL, '')
  if (!MODAL_REQUEST_TAIL.test(head) || PRESENT_MARK.test(head)) return false
  if (ESTIMATE_FRAME_EXCLUDE.test(head)) return true
  for (let index = clauses.length - 1; index >= 0; index -= 1) {
    if (!isTimeOnlyClause(clauses[index])) return false
    if (ESTIMATE_FRAME_EXCLUDE.test(clauses[index])) return true
  }
  return false
}

export function estimateFramesRequest(blankedBefore, { directModifier = true } = {}) {
  if (!ESTIMATE_FRAME_EXCLUDE.test(blankedBefore)) return false
  if (directModifier && !estimateModifiesRequest(blankedBefore)) return false  // BL-539 必修:估計直接修飾請求
  return true
}

/**
 * 單句判定(抽出來讓判定表可以逐句驗)。回 null = 不是在要同意。
 * rules = 規則開關,只給測試的對照組用(預設兩條都開 = 正式行為;hook 與其他呼叫端一律不傳),證明判定表真的靠這兩條
 * (改用參數,不改壞原始碼再載入):
 *   narrowing:false = 拿掉 BL-539 A 收窄那一行(描述過去被擋 / 撤回 / 否定 / 回答「何時」的估計 都不再放行)。
 *   directModifier:false = 拿掉 BL-539 必修「排除要直接修飾這一次請求」,退回第一版「子句 / 整句任何位置有就放行」——
 *     本檔的「估計直接修飾請求」與 hooks/lib/request-exclusion.mjs 的「排除詞緊貼請求」一起關(兩份同一個開關)。
 */
export function consentRequestInSentence(sentence, policy = loadConsentPolicy(), { narrowing = true, directModifier = true } = {}) {
  const exclusionRules = { directModifier }
  for (const request of findSayRequests(sentence)) {
    const consentPhrase = request.phrases.find((phrase) => isReleaseRequestPhrase(phrase, policy))
    if (!consentPhrase) continue
    const before = sentence.slice(0, request.verbIndex)
    const after = sentence.slice(request.chainEnd)
    const blankedBefore = blankQuoted(before)
    const tail = blankedBefore.replace(IN_CHAT_TAIL, '')
    const positive = BEFORE_POSITIVE_TAIL.some((pattern) => pattern.test(tail))
      || BEFORE_POSITIVE_ANYWHERE.test(blankedBefore)
      || AFTER_POSITIVE.test(after)
    if (!positive) continue
    if (deferredHeadExcludes(headClause(before), exclusionRules) || SENTENCE_FRAME_EXCLUDE.test(blankedBefore) || AFTER_EXCLUDE.test(after)) continue
    if (narrowing && (narrowHeadExcludes(headClause(before), exclusionRules) || estimateFramesRequest(blankedBefore, exclusionRules) || NARROW_AFTER_EXCLUDE.test(after))) continue  // BL-539 A narrowing
    return { sentence: sentence.trim(), phrase: consentPhrase }
  }
  return null
}

/**
 * @param {{reply?: string, delivered?: string[], options?: string[], currentUser?: string | string[]}} input
 *        currentUser 是陣列 = 本回合 user 說的每一句(回合中途也會送來,BL-700):一句一句判,不接成一段 ——「發版」接在別句後面就不是單獨的同意了。
 * @param {{narrowing?: boolean, directModifier?: boolean}} [rules] 規則開關,只給對照組用(見 consentRequestInSentence);正式呼叫不傳
 * @returns {{asking: boolean, acknowledged?: boolean, matches: Array<{channel: string, sentence: string, phrase: string}>}}
 */
export function detectConsentRequest({ reply = '', delivered = [], options = [], currentUser = '' } = {}, policy = loadConsentPolicy(), { narrowing = true, directModifier = true } = {}) {
  // 受理排除只看 user 自己打的字(BL-014 同族):本輪「user 訊息」其實是背景通知 / 跨 session / 代理訊息時,裡面的「發版」
  // 不是 user 剛說的同意,AI 回覆若在要同意照樣要看紀錄。
  // 從最後一句往前看:先遇到同意 = 在受理;先遇到「先不要發 / 等…再發」= 前面的同意不算;其他的話跳過。
  for (const said of (Array.isArray(currentUser) ? currentUser : [currentUser]).slice().reverse()) {
    if (typeof said !== 'string' || !said.trim()) continue
    const { verdict } = classifyConsentPrompt(userVoiceOfPrompt(said, policy), policy)
    if (verdict === 'consent') return { asking: false, acknowledged: true, matches: [] }
    if (verdict === 'withdraw' || verdict === 'deferred') break
  }
  const matches = []
  const scan = (channel, text) => {
    for (const sentence of splitSentences(proseOnly(text))) {
      const hit = consentRequestInSentence(sentence, policy, { narrowing, directModifier })
      if (hit) matches.push({ channel, ...hit })
    }
  }
  scan('reply', reply)
  for (const text of Array.isArray(delivered) ? delivered : []) if (typeof text === 'string') scan('delivered', text)
  for (const label of Array.isArray(options) ? options : []) {
    if (typeof label === 'string' && isReleaseRequestPhrase(label, policy)) {
      matches.push({ channel: 'option', sentence: label.trim(), phrase: label.trim() })
    }
  }
  return { asking: matches.length > 0, matches }
}

// ─────────────────────────────────────────────────────────────────────────────
// 二、紀錄:產生、寫入、讀取(讀寫都驗路徑)
// ─────────────────────────────────────────────────────────────────────────────

function git(args, { root = ROOT } = {}) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  return { ok: !result.error && result.status === 0, stdout: result.stdout || '', stderr: (result.stderr || '').trim() }
}

/** 與 `git hash-object` 相同的 blob id:紀錄綁「產生它的那一版腳本」,腳本一改舊紀錄就不算數。 */
export function gitBlobSha(bytes) {
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
}

export function generatorBlobSha() {
  return gitBlobSha(readFileSync(SELF_PATH))
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value === undefined ? null : value)
}

export function recordDigest(record) {
  const { recordSha256: _ignored, ...body } = record || {}
  return createHash('sha256').update(canonicalJson(body)).digest('hex')
}

/** 紀錄住在 Git 目錄裡(永遠不會變成追蹤檔),與發版同意收據同一個 governance-runtime 根。 */
export function selfAuditPaths({ root = ROOT } = {}) {
  const located = git(['rev-parse', '--absolute-git-dir'], { root })
  if (!located.ok || !located.stdout.trim()) throw new Error(`找不到 Git 目錄(${located.stderr || 'git rev-parse 失敗'})`)
  const gitDir = realpathSync(located.stdout.trim())
  const runtimeDir = join(gitDir, 'governance-runtime')
  const dir = join(runtimeDir, 'release-self-audit')
  return { gitDir, runtimeDir, dir, file: join(dir, 'current.json') }
}

function lstatOrNull(path) {
  try { return lstatSync(path) } catch (error) { if (error?.code === 'ENOENT') return null; throw error }
}

/**
 * 讀紀錄。Git 目錄以下的每一段都不得是符號連結;檔案必須是一般檔、只有一個連結、≤ 1MB;
 * 以 O_NOFOLLOW 開檔再 fstat 一次,防「檢查完才被換掉」。
 * @returns {{record: object|null, problem: null|{code: string, detail: string}}}
 */
export function readSelfAuditRecord(paths = selfAuditPaths()) {
  for (const directory of [paths.runtimeDir, paths.dir]) {
    const info = lstatOrNull(directory)
    if (!info) return { record: null, problem: { code: 'record-missing', detail: paths.file } }
    if (info.isSymbolicLink() || !info.isDirectory()) {
      return { record: null, problem: { code: 'record-path-unsafe', detail: `${directory} 不是一般目錄(符號連結或別的東西)` } }
    }
  }
  const info = lstatOrNull(paths.file)
  if (!info) return { record: null, problem: { code: 'record-missing', detail: paths.file } }
  if (info.isSymbolicLink() || !info.isFile() || info.nlink !== 1) {
    return { record: null, problem: { code: 'record-path-unsafe', detail: `${paths.file} 是符號連結 / 不是一般檔 / 有多個硬連結` } }
  }
  const noFollow = Number.isInteger(fsConstants.O_NOFOLLOW) ? fsConstants.O_NOFOLLOW : 0
  let descriptor
  try {
    descriptor = openSync(paths.file, fsConstants.O_RDONLY | noFollow)
  } catch (error) {
    return { record: null, problem: { code: 'record-path-unsafe', detail: `${paths.file} 開不起來(${error.code || error.message})` } }
  }
  try {
    const opened = fstatSync(descriptor)
    if (!opened.isFile() || opened.nlink !== 1 || opened.ino !== info.ino) {
      return { record: null, problem: { code: 'record-path-unsafe', detail: `${paths.file} 在檢查與開檔之間被換掉` } }
    }
    if (opened.size > MAX_RECORD_BYTES) {
      return { record: null, problem: { code: 'record-unreadable', detail: `${paths.file} 超過 1MB` } }
    }
    const bytes = Buffer.alloc(opened.size)
    let offset = 0
    while (offset < bytes.length) {
      const read = readSync(descriptor, bytes, offset, bytes.length - offset, offset)
      if (read <= 0) break
      offset += read
    }
    try {
      return { record: JSON.parse(bytes.subarray(0, offset).toString('utf8')), problem: null }
    } catch {
      return { record: null, problem: { code: 'record-unreadable', detail: `${paths.file} 不是 JSON` } }
    }
  } finally {
    closeSync(descriptor)
  }
}

function ensureRealDirectory(path) {
  const before = lstatOrNull(path)
  if (!before) mkdirSync(path, { mode: 0o700 })
  const after = lstatOrNull(path)
  if (!after || after.isSymbolicLink() || !after.isDirectory()) throw new Error(`${path} 不是一般目錄(符號連結或別的東西),拒寫`)
}

/** 寫紀錄:路徑規則同讀取;先寫同目錄暫存檔(O_EXCL)再 rename,不會寫穿到別的 inode。 */
export function writeSelfAuditRecord(record, paths = selfAuditPaths()) {
  ensureRealDirectory(paths.runtimeDir)
  ensureRealDirectory(paths.dir)
  const existing = lstatOrNull(paths.file)
  if (existing && (existing.isSymbolicLink() || !existing.isFile() || existing.nlink !== 1)) {
    throw new Error(`${paths.file} 是符號連結 / 不是一般檔 / 有多個硬連結,拒寫(先移除它)`)
  }
  const temporary = join(paths.dir, `.current.json.${process.pid}.${Date.now()}.tmp`)
  try {
    writeFileSync(temporary, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
    renameSync(temporary, paths.file)
  } finally {
    rmSync(temporary, { force: true })
  }
  return paths.file
}

/** 正式讀回:與 `npm run release:status` 同一支 collectLiveObservation + buildFiveStepStatus。 */
export function readPullRequestChecksLive() {
  const workflow = loadReleaseWorkflow()
  const observation = collectLiveObservation(workflow)
  const status = buildFiveStepStatus(workflow, observation).find((step) => step.id === 'pr-checks')?.status || 'unknown'
  const pullRequest = observation.pullRequest
  return {
    status,
    pullRequest: pullRequest
      ? { number: pullRequest.number ?? null, headRefOid: pullRequest.headRefOid ?? null, url: pullRequest.url ?? null, mergeable: pullRequest.mergeable ?? null }
      : null,
    requiredChecks: (pullRequest?.requiredChecks || []).map((row) => ({
      name: row.name ?? null, bucket: row.bucket ?? null, state: row.state ?? null, workflow: row.workflow ?? null,
    })),
  }
}

/** version-bump 的正式讀回:與 pr-checks 合併前判版號同一支(release-orchestrator.mjs readVersionBump)。 */
export function readVersionBumpLive({ headSha }) {
  const workflow = loadReleaseWorkflow()
  return readVersionBump({ repository: workflow.automation.repository, version: packageVersion(workflow), headSha })
}

const VERSION_BUMP_EVIDENCE_KEYS = Object.freeze(['version', 'tag', 'publishedState', 'tagCommitSha', 'headDigest', 'tagDigest', 'reason'])

/** fresh-consumer 的正式讀回:這個 HEAD 上那一關每一格的 check run(GitHub Checks API 以名字逐字查;任一格讀不到 = 整個讀不到)。 */
export function readFreshConsumerCheckLive({ headSha }) {
  const workflow = loadReleaseWorkflow()
  const rows = []
  for (const name of FRESH_CONSUMER_CELL_NAMES) {
    const runs = readCommitCheckRuns({ repository: workflow.automation.repository, headSha, name })
    if (!Array.isArray(runs)) return null
    rows.push(...runs)
  }
  return rows
}

/**
 * defense-health(BL-480):release:auto 合併那一步會不會停在 DEFENSE_ESCALATION_UNTRACKED。讀法與合併那一步同一條路 ——
 * release-orchestrator.mjs printReport 用 defenseHealthForReport 組 report.defenseHealth(排程監看、CI 時間餘裕、版號同樣傳進去),
 * executeAutomaticRelease 合併段只在 release-workflow.json 合併那一步的 stops 登記了 DEFENSE_MERGE_STOP 時才呼叫 defenseMergeStop。
 * 162 發版:自我稽核 0 未解後要了同意,release:auto 隨即停在這裡 —— 「自我稽核 0 未解」被當成「合併前不會再被擋」(M37)。
 */
export function defenseStopReadout({ registered, health }) {
  if (!registered) return { registered: false, stop: false, findings: [] }
  const verdict = defenseMergeStop(health)
  return { registered: true, stop: verdict.stop, findings: verdict.findings.map((item) => ({ key: item.key, detail: item.detail })) }
}

/** rounds = 推送前預看(batchWithPendingRounds 的 live / upcoming);沒給 = 照現在的讀數判(要同意之前的自我稽核)。 */
export function readDefenseStopLive({ rounds = null } = {}) {
  const workflow = loadReleaseWorkflow()
  const registered = Boolean(workflow.steps.find((step) => step.id === 'merge')?.stops?.includes(DEFENSE_MERGE_STOP))
  if (!registered) return defenseStopReadout({ registered })
  const repository = workflow.automation.repository
  return withGitHubReadBudget('合併前會不會停', () => {
    const monitors = scheduledMonitorsForReport(repository)
    const ciHeadroom = ciTimeoutHeadroomForReport(repository)
    return defenseStopReadout({ registered, health: defenseHealthForReport(repository, monitors, {
      ciHeadroom, version: packageVersion(workflow),
      ...(rounds ? { read: (options) => readDefenseHealth({ ...options, githubBatch: batchWithPendingRounds(options.githubBatch, rounds) }) } : {}),
    }) })
  })
}

/**
 * 開整輪之前就判得出來、合併前一定會停的事,一項一行(BL-1513;推送前由 public-push-check.mjs 問)。純函式:三份讀回都是各自原本那一支,
 * 這裡只併成清單。發版同意與產品候選收據不在內 —— 要先有這個 head 的預覽與 CI 產物才拿得到。
 */
export function roundStops({ versionBump, notesLength, defense }) {
  const verdict = classifyDefenseStop(defense)
  return [
    ...(versionBump?.status === 'ok' ? [] : [`版號:${versionBumpMessage(versionBump ?? {})}`]),
    ...(notesLength?.state === 'fits' ? [] : [`發版說明:${notesLength?.reason ?? '讀不到長度'}`]),
    ...(verdict.status === 'ok' ? [] : verdict.reason === 'untracked' ? defense.findings.map((item) => `${item.key.startsWith('defense-health/unmeasured/') ? '讀不到(不是不合格)' : '沒人點名'} ${item.key}:${item.detail}`) : [defenseStopMessage(verdict, defense)]),
  ]
}

export function readRoundStopsLive(rounds) {
  const headSha = git(['rev-parse', 'HEAD^{commit}']).stdout.trim()
  return roundStops({
    versionBump: readVersionBumpLive({ headSha }),
    notesLength: readReleaseNotesLengthState({ version: packageVersion(loadReleaseWorkflow()), headSha }),
    defense: readDefenseStopLive({ rounds }),
  })
}

/** 判定(純函式;收集端與驗證端同一支)。形狀不對 = 讀不到(不當成沒問題)。 */
export function classifyDefenseStop(readout) {
  if (!readout || typeof readout !== 'object' || typeof readout.registered !== 'boolean' || typeof readout.stop !== 'boolean'
    || !Array.isArray(readout.findings)) return { status: 'unresolved', reason: 'unreadable' }
  if (!readout.registered) return { status: 'ok', reason: 'not-registered' }
  if (readout.stop || readout.findings.length > 0) return { status: 'unresolved', reason: 'untracked' }
  return { status: 'ok', reason: 'clear' }
}

function defenseStopMessage(verdict, readout) {
  if (verdict.reason === 'unreadable') return '讀不到防線健康的合併前判定 —— 讀不到不等於沒問題'
  if (verdict.reason === 'not-registered') return '合併那一步沒登記防線健康停點(release-workflow.json),release:auto 不會停在這裡'
  if (verdict.reason === 'clear') return '防線健康的每一項發現都有未結待辦點名,release:auto 合併前不會停在 DEFENSE_ESCALATION_UNTRACKED'
  const keys = readout.findings.map((item) => item.key)
  return `防線健康有 ${keys.length} 項發現沒有未結待辦點名,release:auto 合併前會停在 DEFENSE_ESCALATION_UNTRACKED${keys.length ? `:${keys.slice(0, 8).join('、')}${keys.length > 8 ? ' …' : ''}` : ''}(修好,或在待辦 evidence 加一條整條等於鍵的字串)`
}

/**
 * 判定(純函式;收集端與驗證端同一支):每一格(FRESH_CONSUMER_CELL_NAMES)各自取名字逐字、head 是這個 HEAD 的最新一次(id 最大);
 * 全部 completed + success → ok。任一格零筆 = missing(零筆不是全綠;只剩舊的單一名字也算零筆)、任一格紅 = failed、任一格在跑 = pending;
 * 讀不到(null)= unreadable。run = 判定依據的那一格(紅 / 在跑的第一格;全綠時第一格)。
 */
export function classifyFreshConsumerCheck({ headSha, checkRuns }) {
  if (!Array.isArray(checkRuns)) return { status: 'unresolved', reason: 'unreadable', run: null }
  const latest = FRESH_CONSUMER_CELL_NAMES.map((name) => ({
    name,
    run: checkRuns.filter((row) => row?.name === name && row?.headSha === headSha).sort((left, right) => Number(right.id) - Number(left.id))[0] ?? null,
  }))
  const missing = latest.filter((cell) => !cell.run)
  if (missing.length) return { status: 'unresolved', reason: 'missing', run: null, cells: missing.map((cell) => cell.name) }
  const failed = latest.find((cell) => String(cell.run.status).toLowerCase() === 'completed' && String(cell.run.conclusion).toLowerCase() !== 'success')
  if (failed) return { status: 'unresolved', reason: 'failed', run: failed.run }
  const pending = latest.find((cell) => String(cell.run.status).toLowerCase() !== 'completed')
  if (pending) return { status: 'unresolved', reason: 'pending', run: pending.run }
  return { status: 'ok', reason: 'passed', run: latest[0].run }
}

function freshConsumerMessage(verdict) {
  const at = verdict.run?.url ? `(${verdict.run.url})` : ''
  switch (verdict.reason) {
    case 'passed': return `這個 HEAD 上「全新專案(本 commit 打包 → 空資料夾 → setup:all → build)」那一關綠${at}`
    case 'pending': return `這個 HEAD 上全新專案那一關還在跑${at}`
    case 'failed': return `這個 HEAD 上全新專案那一關有一格紅(${verdict.run?.name ?? '?'}:${verdict.run?.conclusion ?? '?'})${at}:下游照 README 建專案會停在同一步`
    case 'missing': return `這個 HEAD 上全新專案那一關少了 ${verdict.cells?.length ?? '?'} 格的紀錄(還沒推、CI 沒跑到,或名字變了)—— 零筆不是綠`
    default: return '讀不到這個 HEAD 的全新專案那一關 —— 讀不到不等於沒問題'
  }
}

function defaultBranchName() {
  try { return loadReleaseWorkflow().automation?.defaultBranch || 'main' } catch { return 'main' }
}

function statusEntries(root) {
  const result = git(['status', '--porcelain=v1', '-z', '--untracked-files=all'], { root })
  if (!result.ok) throw new Error(`git status 失敗:${result.stderr}`)
  return result.stdout.split('\0').filter(Boolean).filter((entry) => /^[ MADRCU?!]{2} /.test(entry)).map((entry) => entry.slice(3))
}

/** 現在的 HEAD(commit sha);讀不到回 null。 */
export function currentHeadSha({ root = ROOT } = {}) {
  const head = git(['rev-parse', 'HEAD^{commit}'], { root })
  return head.ok && /^[0-9a-f]{40,64}$/.test(head.stdout.trim()) ? head.stdout.trim() : null
}

/**
 * 依可驗證來源收集逐項清單並組出紀錄(不寫檔)。readPullRequestChecks 可注入:測試用合成讀回,
 * 正式一律走 readPullRequestChecksLive。
 */
export function collectSelfAudit({
  readPullRequestChecks = readPullRequestChecksLive, readVersionBump: readVersionBumpFor = readVersionBumpLive,
  readFreshConsumerCheck = readFreshConsumerCheckLive, readDefenseStop = readDefenseStopLive, now = () => new Date(),
} = {}) {
  // 產品指紋一律由 release-orchestrator.mjs 在它自己的 repo 根算(同一份算法),所以這裡也只看本 repo 根。
  const root = ROOT
  const headSha = currentHeadSha({ root })
  if (!headSha) throw new Error('讀不到 HEAD')
  const productDigest = productContentDigest(headSha)
  if (!productDigest) throw new Error('算不出 HEAD 的產品指紋(預覽看得見的檔一個都沒有,或 git 失敗)—— 沒有它就無法把紀錄綁在 user 要看的那一份上')
  // 出貨內容指紋(BL-224):version-bump 證據的單位。算不出 = null,不在這裡丟錯 —— 已發布版號那一格會因證據對不上而不成立,
  // 還沒發布的版號(證據不帶指紋)不需要它。
  const releaseDigest = releaseContentDigest(headSha)
  const items = []

  // git-worktree(量的是這個 HEAD 上的工作樹)
  const dirty = statusEntries(root)
  items.push({
    source: 'git-worktree',
    status: dirty.length === 0 ? 'ok' : 'unresolved',
    detail: dirty.length === 0 ? '工作樹乾淨' : `${dirty.length} 個檔沒提交或沒追蹤:${dirty.slice(0, 10).join('、')}${dirty.length > 10 ? ' …' : ''}`,
    evidence: { headSha, dirtyCount: dirty.length, dirtyPaths: dirty.slice(0, MAX_LISTED_PATHS) },
  })

  // preview-binding(綁產品指紋)
  const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], { root })
  const upstreamSha = upstream.ok ? git(['rev-parse', '@{upstream}^{commit}'], { root }) : { ok: false, stdout: '' }
  const upstreamDigest = upstreamSha.ok ? productContentDigest(upstreamSha.stdout.trim()) : null
  const previewOk = Boolean(upstreamDigest) && upstreamDigest === productDigest
  items.push({
    source: 'preview-binding',
    status: previewOk ? 'ok' : 'unresolved',
    detail: !upstream.ok
      ? '這條分支沒有 upstream(沒推上去),預覽沒有這份內容'
      : previewOk
        ? `${upstream.stdout.trim()} 的產品指紋 = HEAD`
        : `${upstream.stdout.trim()} 的產品指紋 ≠ HEAD:預覽看得見的改動還沒推上去,user 在預覽上看到的不是這一份`,
    evidence: {
      upstream: upstream.ok ? upstream.stdout.trim() : null,
      upstreamSha: upstreamSha.ok ? upstreamSha.stdout.trim() : null,
      upstreamDigest,
      headDigest: productDigest,
    },
  })

  // pr-checks(量的是這個 HEAD 的 CI)
  let prItem
  try {
    const readback = readPullRequestChecks({ headSha })
    const checks = Array.isArray(readback?.requiredChecks) ? readback.requiredChecks : []
    const coversHead = readback?.pullRequest?.headRefOid === headSha
    const ok = readback?.status === 'complete' && coversHead && checks.length > 0
    const notGreen = checks.filter((row) => !['pass', 'skipping'].includes(String(row.bucket || '').toLowerCase())
      && String(row.state || '').toLowerCase() !== 'success').map((row) => row.name).filter(Boolean)
    prItem = {
      source: 'pr-checks',
      status: ok ? 'ok' : 'unresolved',
      detail: ok
        ? `PR #${readback.pullRequest.number} 在這個 HEAD 上必過檢查 ${checks.length} 項全綠`
        : readback?.status === 'pr-unreadable'
          ? '讀不到這條分支的 PR(重試後仍讀不到;讀不到 ≠ 沒有,BL-281)'
          : !readback?.pullRequest
          ? '找不到這條分支的 PR'
          : !coversHead
            ? `PR head ${String(readback.pullRequest.headRefOid).slice(0, 8)} ≠ HEAD ${headSha.slice(0, 8)}(還沒推,或 PR 講的是別份內容)`
            : checks.length === 0
              ? '必過檢查一筆都還沒有(零筆不是全綠)'
              : `必過檢查狀態 ${readback.status}${notGreen.length ? `:${notGreen.slice(0, 8).join('、')}` : ''}`,
      evidence: {
        headSha,
        status: readback?.status ?? null,
        pullRequest: readback?.pullRequest ?? null,
        requiredChecks: checks.slice(0, MAX_LISTED_PATHS),
      },
    }
  } catch (error) {
    prItem = {
      source: 'pr-checks',
      status: 'unresolved',
      detail: `讀不到 CI 讀回(${String(error?.message || error).split('\n')[0].slice(0, 400)})—— 讀不到不等於沒問題`,
      evidence: { headSha, status: null, pullRequest: null, requiredChecks: [] },
    }
  }
  items.push(prItem)

  // version-bump(量的是這個 HEAD:版號在 package.json、指紋在 HEAD;判法與 pr-checks 合併前那一格同一支)
  let versionItem
  try {
    const verdict = readVersionBumpFor({ headSha })
    const evidence = { headSha }
    for (const key of VERSION_BUMP_EVIDENCE_KEYS) evidence[key] = verdict?.[key] ?? null
    versionItem = {
      source: 'version-bump',
      status: verdict?.status === 'ok' ? 'ok' : 'unresolved',
      detail: versionBumpMessage(verdict ?? {}),
      evidence,
    }
  } catch (error) {
    versionItem = {
      source: 'version-bump',
      status: 'unresolved',
      detail: `讀不到版號檢查(${String(error?.message || error).split('\n')[0].slice(0, 400)})—— 讀不到不等於沒問題`,
      evidence: { headSha, ...Object.fromEntries(VERSION_BUMP_EVIDENCE_KEYS.map((key) => [key, null])) },
    }
  }
  items.push(versionItem)

  // fresh-consumer(量的是這個 HEAD 上合併前那一關;判法 = classifyFreshConsumerCheck,驗證端照證據重判同一支)
  let checkRuns = null
  let readError = null
  try {
    checkRuns = readFreshConsumerCheck({ headSha })
  } catch (error) {
    readError = String(error?.message || error).split('\n')[0].slice(0, 400)
  }
  const freshVerdict = classifyFreshConsumerCheck({ headSha, checkRuns })
  items.push({
    source: 'fresh-consumer',
    status: freshVerdict.status,
    detail: readError ? `讀不到全新專案那一關(${readError})—— 讀不到不等於沒問題` : freshConsumerMessage(freshVerdict),
    evidence: {
      headSha,
      checkName: FRESH_CONSUMER_CHECK_NAME,
      checkRuns: Array.isArray(checkRuns) ? checkRuns.slice(0, MAX_LISTED_PATHS) : null,
    },
  })

  // defense-health(量的是這個 HEAD 的待辦正本與本機紀錄;判法 = 合併那一步同一支 defenseMergeStop,驗證端照證據以 classifyDefenseStop 重判;BL-480)
  let defenseItem
  try {
    const readout = readDefenseStop({ headSha })
    const verdict = classifyDefenseStop(readout)
    defenseItem = {
      source: 'defense-health',
      status: verdict.status,
      detail: defenseStopMessage(verdict, readout),
      evidence: {
        headSha,
        registered: typeof readout?.registered === 'boolean' ? readout.registered : null,
        stop: typeof readout?.stop === 'boolean' ? readout.stop : null,
        findingCount: Array.isArray(readout?.findings) ? readout.findings.length : null,
        findings: Array.isArray(readout?.findings) ? readout.findings.slice(0, MAX_LISTED_PATHS) : null,
      },
    }
  } catch (error) {
    defenseItem = {
      source: 'defense-health',
      status: 'unresolved',
      detail: `讀不到防線健康(${String(error?.message || error).split('\n')[0].slice(0, 400)})—— 讀不到不等於沒問題`,
      evidence: { headSha, registered: null, stop: null, findingCount: null, findings: null },
    }
  }
  items.push(defenseItem)

  // product-visible-changes(info)
  const mainRef = `origin/${defaultBranchName()}`
  const base = git(['merge-base', 'HEAD', mainRef], { root })
  let changed = null
  if (base.ok) {
    const diff = git(['diff', '--name-only', '-z', `${base.stdout.trim()}..HEAD`], { root })
    if (diff.ok) changed = splitNulPaths(diff.stdout).filter((path) => PRODUCT_VISIBLE.some((pattern) => pattern.test(path)))
  }
  items.push({
    source: 'product-visible-changes',
    status: 'info',
    detail: changed === null
      ? `讀不到與 ${mainRef} 的分岔點,無法列出預覽看得見的改動`
      : `與 ${mainRef} 分岔以來改到 ${changed.length} 個預覽看得見的檔(向 user 要同意時照實列出)`,
    evidence: { base: base.ok ? base.stdout.trim() : null, count: changed ? changed.length : null, files: changed ? changed.slice(0, MAX_LISTED_PATHS) : [] },
  })

  const branch = git(['branch', '--show-current'], { root })
  const record = {
    schemaVersion: SELF_AUDIT_SCHEMA_VERSION,
    kind: SELF_AUDIT_KIND,
    name: SELF_AUDIT_NAME,
    productDigest,
    releaseDigest,
    headSha,
    branch: branch.ok && branch.stdout.trim() ? branch.stdout.trim() : null,
    generatedAt: now().toISOString(),
    generator: { path: SELF_AUDIT_GENERATOR, blobSha: generatorBlobSha() },
    items,
    unresolvedCount: items.filter((item) => item.status === 'unresolved').length,
  }
  return { ...record, recordSha256: recordDigest(record) }
}

// ─────────────────────────────────────────────────────────────────────────────
// 三、驗紀錄:(a) 綁現在這一份 (b) 未解 = 0 (c) 由本腳本照來源產生
// ─────────────────────────────────────────────────────────────────────────────

function okEvidenceProblem(item, record) {
  const evidence = item.evidence
  if (!evidence || typeof evidence !== 'object') return '沒有證據欄'
  if (HEAD_BOUND_SOURCES.includes(item.source) && evidence.headSha !== record.headSha) {
    return '標 ok 但證據量的 HEAD 不是紀錄的 HEAD'
  }
  if (item.source === 'git-worktree') {
    return evidence.dirtyCount === 0 && Array.isArray(evidence.dirtyPaths) && evidence.dirtyPaths.length === 0
      ? null : '標 ok 但證據裡有未提交的檔'
  }
  if (item.source === 'preview-binding') {
    return evidence.upstreamDigest === record.productDigest && evidence.headDigest === record.productDigest && typeof evidence.upstream === 'string'
      ? null : '標 ok 但 upstream 指紋與紀錄的產品指紋對不上'
  }
  if (item.source === 'pr-checks') {
    return evidence.status === 'complete' && evidence.pullRequest?.headRefOid === record.headSha
      && Array.isArray(evidence.requiredChecks) && evidence.requiredChecks.length > 0
      ? null : '標 ok 但沒有「PR head = 紀錄的 HEAD、狀態 complete、必過檢查非空」這組讀回'
  }
  if (item.source === 'version-bump') {
    // 照證據重判一次(同一支 classifyVersionBump):手把 not-bumped 改成 ok、或拿別份指紋的證據都過不了
    const again = classifyVersionBump(evidence)
    if (again.status !== 'ok' || again.reason !== evidence.reason) return '標 ok 但照證據重判不是 ok(版號沒升,或讀不到)'
    // 版號證據的指紋是出貨內容指紋(BL-224),對紀錄的 releaseDigest;拿產品指紋(預覽看得見的檔)當證據 = 改前的代理量,不成立
    if (evidence.publishedState === true && (!record.releaseDigest || evidence.headDigest !== record.releaseDigest)) {
      return '標 ok 但證據裡 HEAD 的出貨內容指紋不是紀錄的出貨內容指紋'
    }
    return null
  }
  if (item.source === 'defense-health') {
    // 照證據重判一次:手把「有沒點名的發現」標成 ok、或把清單截掉只留空陣列都過不了(findingCount 是全數)
    if (evidence.findingCount !== (Array.isArray(evidence.findings) ? evidence.findings.length : null) && evidence.registered !== false) {
      return '標 ok 但證據的發現數與清單對不上'
    }
    return classifyDefenseStop({ registered: evidence.registered, stop: evidence.stop, findings: evidence.findings }).status === 'ok'
      ? null : '標 ok 但照證據重判,合併前會停在 DEFENSE_ESCALATION_UNTRACKED(或讀不到)'
  }
  if (item.source === 'fresh-consumer') {
    // 照證據重判一次:手把紅 / 在跑 / 零筆標成 ok,或換名字、換 HEAD 的 check run 都過不了
    if (evidence.checkName !== FRESH_CONSUMER_CHECK_NAME) return '標 ok 但證據的 check 名稱不是合併前全新專案那一關'
    return classifyFreshConsumerCheck({ headSha: record.headSha, checkRuns: evidence.checkRuns }).status === 'ok'
      ? null : '標 ok 但照證據重判不是綠(沒有這個 HEAD 上 completed + success 的那一關)'
  }
  return null
}

/**
 * @param {object} record
 * @param {{currentProductDigest: string|null, currentHeadSha: string|null, expectedGeneratorBlobSha: string}} context
 * @returns {{ok: boolean, problems: Array<{code: string, clause: 'a'|'b'|'c', detail: string}>}}
 */
export function verifySelfAuditRecord(record, { currentProductDigest, currentHeadSha: headNow, expectedGeneratorBlobSha }) {
  const problems = []
  const add = (code, clause, detail) => problems.push({ code, clause, detail })
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    add('record-shape', 'c', '紀錄不是物件')
    return { ok: false, problems }
  }
  if (record.schemaVersion !== SELF_AUDIT_SCHEMA_VERSION || record.kind !== SELF_AUDIT_KIND) add('record-shape', 'c', 'schemaVersion / kind 不對')
  if (record.recordSha256 !== recordDigest(record)) add('record-tampered', 'c', '整份內容的 sha256 對不上(產生後被改過)')
  if (record.generator?.path !== SELF_AUDIT_GENERATOR) add('generator-unknown', 'c', `產生者不是 ${SELF_AUDIT_GENERATOR}`)
  else if (record.generator?.blobSha !== expectedGeneratorBlobSha) add('generator-changed', 'c', '產生它的腳本版本與現在不同(腳本改過,要重跑)')

  const items = Array.isArray(record.items) ? record.items : []
  if (!Array.isArray(record.items)) add('record-shape', 'c', '沒有逐項清單')
  const known = new Set([...REQUIRED_SOURCES, ...INFO_SOURCES])
  for (const item of items) {
    if (!item || typeof item !== 'object' || !known.has(item.source)) {
      add('item-unknown-source', 'c', `清單裡有不認得的來源:${String(item?.source)}`)
      continue
    }
    const allowed = INFO_SOURCES.includes(item.source) ? ['info'] : ['ok', 'unresolved']
    if (!allowed.includes(item.status)) add('item-shape', 'c', `${item.source} 的狀態 ${String(item.status)} 不合法`)
    if (item.status === 'ok') {
      const problem = okEvidenceProblem(item, record)
      if (problem) add('item-evidence', 'c', `${item.source}:${problem}`)
    }
  }
  for (const source of REQUIRED_SOURCES) {
    const count = items.filter((item) => item?.source === source).length
    if (count !== 1) add('item-missing', 'c', `必備來源 ${source} 出現 ${count} 次(要正好一次)`)
  }
  const unresolved = items.filter((item) => REQUIRED_SOURCES.includes(item?.source) && item?.status !== 'ok')
  if (record.unresolvedCount !== unresolved.length) add('record-tampered', 'c', `紀錄寫未解 ${String(record.unresolvedCount)},清單實算 ${unresolved.length}`)
  if (unresolved.length) {
    add('unresolved', 'b', `未解 ${unresolved.length} 項 —— ${unresolved.map((item) => `${item.source}:${item.detail}`).join(';')}`)
  }

  // (a) 綁現在這一份:產品指紋給 preview-binding;HEAD 給 git-worktree / pr-checks。
  if (!currentProductDigest) add('digest-unavailable', 'a', '算不出現在 HEAD 的產品指紋(儀器失效,不當成相符)')
  else if (record.productDigest !== currentProductDigest) {
    add('digest-mismatch', 'a', `紀錄綁的產品指紋 ${String(record.productDigest).slice(0, 8)} ≠ 現在的 ${currentProductDigest.slice(0, 8)}:紀錄之後預覽看得見的內容又改過(preview-binding 失效)`)
  }
  if (!headNow) add('head-unavailable', 'a', '讀不到現在的 HEAD(儀器失效,不當成相符)')
  else if (record.headSha !== headNow) {
    add('head-mismatch', 'a', `紀錄量的 HEAD ${String(record.headSha).slice(0, 8)} ≠ 現在的 ${headNow.slice(0, 8)}:之後又有新 commit(只改治理檔也算 —— 工作樹與 CI 讀回量的是舊 HEAD,git-worktree / pr-checks 失效),重跑 record`)
  }
  return { ok: problems.length === 0, problems }
}

// ── BL-330(原 BL-332):發版在暫存副本做、Stop hook 在 session 專案跑 ──────────────────────────────
// 兩份是不同的 clone、git 目錄不同:副本跑 record 寫在副本的 git 目錄,session 專案(停在 main)的 Stop hook 只讀自己的,
// 讀到上一版的舊紀錄就擋(161:ds161 已零未解仍被擋兩次)。改法:副本跑 record 時若設了 GOVERNANCE_RELEASE_CONSENT_DIR
//(release:auto 在副本讀 session 專案發版同意的同一個開關),就在那份 governance-runtime/release-self-audit/ 留一張紙條
// 指向副本;session 專案自己的紀錄不成立、自己停在 main、紙條指的副本在工作分支上時,改交給副本自己的腳本 verify
//(在副本的 HEAD 驗,產品指紋也在副本算)。自己的紀錄成立時一律用自己的;副本停在 main / 讀不到分支 → 紙條作廢(fail closed)。
// 界線:紙條只在設了開關的 record 更新;換一份副本卻沒設開關,紙條仍指舊副本 —— 擋下理由會寫出驗的是哪一份,讀者看得到。
export const RELEASE_ROOT_POINTER = 'release-root.json'
const DEFAULT_BRANCH = 'main'

export function currentBranch({ root = ROOT } = {}) {
  const head = git(['symbolic-ref', '--short', '-q', 'HEAD'], { root })
  return head.ok ? head.stdout.trim() || null : null
}

/** record 在副本跑、設了 GOVERNANCE_RELEASE_CONSENT_DIR 而且那份不是自己 → 寫紙條,回傳路徑;其餘回 null。 */
export function writeReleaseRootPointer({ root = ROOT, env = process.env, now = new Date() } = {}) {
  if (!env.GOVERNANCE_RELEASE_CONSENT_DIR) return null
  const runtimeDir = dirname(resolve(env.GOVERNANCE_RELEASE_CONSENT_DIR))
  const own = selfAuditPaths({ root })
  // 比 git 目錄(governance-runtime 可能還沒建):開關指向自己這份 = 不是在副本發版,不留紙條
  if (lstatOrNull(dirname(runtimeDir)) && realpathSync(dirname(runtimeDir)) === own.gitDir) return null
  const dir = join(runtimeDir, 'release-self-audit')
  ensureRealDirectory(runtimeDir)
  ensureRealDirectory(dir)
  const file = join(dir, RELEASE_ROOT_POINTER)
  const existing = lstatOrNull(file)
  if (existing && (existing.isSymbolicLink() || !existing.isFile() || existing.nlink > 1)) throw new Error(`紙條路徑不是一般檔案(拒寫):${file}`)
  writeFileSync(file, `${JSON.stringify({ root: realpathSync(root), at: now.toISOString() })}\n`, { mode: 0o600 })
  return file
}

/** 讀 session 專案這邊的紙條。沒有 = null;符號連結 / 硬連結 / 內容壞 = { problem }。 */
export function readReleaseRootPointer(paths) {
  const file = join(paths.dir, RELEASE_ROOT_POINTER)
  const info = lstatOrNull(file)
  if (!info) return null
  if (info.isSymbolicLink() || !info.isFile() || info.nlink > 1) return { problem: `紙條不是一般檔案(拒讀):${file}` }
  try {
    const body = JSON.parse(readFileSync(file, 'utf8'))
    if (typeof body?.root !== 'string' || !body.root.startsWith('/')) return { problem: `紙條沒有絕對路徑 root:${file}` }
    return { root: body.root, at: body.at ?? null, file }
  } catch (error) {
    return { problem: `紙條讀不懂(${error.message}):${file}` }
  }
}

/** 交給那份 repo 自己的腳本驗它自己的紀錄(它的 HEAD、它的產品指紋)。跑不起來 = 儀器失效。 */
export function verifyRecordAt(root) {
  const script = join(root, 'scripts', 'tools', 'release-self-audit.mjs')
  const info = lstatOrNull(script)
  if (!info || info.isSymbolicLink() || !info.isFile()) return { ok: false, problems: [{ code: 'instrument', clause: 'a', detail: `發版複本沒有 ${script}(儀器失效)` }], file: null }
  const run = spawnSync(process.execPath, [script, 'verify', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  try {
    const body = JSON.parse(run.stdout)
    if (typeof body?.ok !== 'boolean' || !Array.isArray(body.problems)) throw new Error('形狀不對')
    if (body.ok !== (run.status === 0)) throw new Error(`exit ${run.status} 與 ok=${body.ok} 不一致`)
    return { ok: body.ok, problems: body.problems, file: body.file ?? null }
  } catch (error) {
    return { ok: false, problems: [{ code: 'instrument', clause: 'a', detail: `在 ${root} 跑 verify 讀不到結果(${error.message};exit ${run.status})` }], file: null }
  }
}

/**
 * 讀 + 驗。先驗 session 專案自己的紀錄;不成立時,只有「自己停在 main + 有紙條 + 紙條指的副本在工作分支上」才改驗副本(BL-330)。
 * 注入點只給測試用;正式一律走預設。
 */
export function checkCurrentRecord({ root = ROOT, checkOwn = checkOwnRecord, verifyAt = verifyRecordAt, branchOf = (where) => currentBranch({ root: where }) } = {}) {
  const own = checkOwn()
  if (own.ok) return own
  let paths
  try { paths = selfAuditPaths({ root }) } catch { return own }
  const pointer = readReleaseRootPointer(paths)
  if (!pointer) return own
  if (pointer.problem) return { ...own, problems: [...own.problems, { code: 'pointer-invalid', clause: 'c', detail: pointer.problem }] }
  if (branchOf(root) !== DEFAULT_BRANCH) return own
  let samePlace = false
  try { samePlace = realpathSync(pointer.root) === realpathSync(root) } catch { samePlace = false }
  if (samePlace) return own
  const branch = branchOf(pointer.root)
  if (!branch || branch === DEFAULT_BRANCH) {
    return { ...own, problems: [...own.problems, { code: 'pointer-stale', clause: 'a', detail: `紙條指的發版複本 ${pointer.root} ${branch ? `停在 ${branch}` : '讀不到分支'},不是這次要發的那一份(在副本設 GOVERNANCE_RELEASE_CONSENT_DIR 重跑 record)` }] }
  }
  const elsewhere = verifyAt(pointer.root)
  return {
    ok: elsewhere.ok,
    releaseRoot: pointer.root,
    file: elsewhere.file,
    problems: elsewhere.problems.map((problem) => ({ ...problem, detail: `(發版複本 ${pointer.root})${problem.detail}` })),
  }
}

/** 讀 + 驗 session 專案自己的紀錄,一次回答「這份紀錄現在還算不算數」。任何讀取 / git 失敗都算不通過(fail closed)。 */
export function checkOwnRecord() {
  let paths
  try {
    paths = selfAuditPaths()
  } catch (error) {
    return { ok: false, problems: [{ code: 'instrument', clause: 'a', detail: `儀器失效:${error.message}` }], file: null }
  }
  const { record, problem } = readSelfAuditRecord(paths)
  if (problem) {
    const detail = problem.code === 'record-missing' ? `找不到紀錄(${paths.file})` : problem.detail
    return { ok: false, problems: [{ code: problem.code, clause: problem.code === 'record-missing' ? 'abc' : 'c', detail }], file: paths.file }
  }
  let currentProductDigest = null
  try { currentProductDigest = productContentDigest('HEAD') } catch { currentProductDigest = null }
  return {
    ...verifySelfAuditRecord(record, {
      currentProductDigest,
      currentHeadSha: currentHeadSha(),
      expectedGeneratorBlobSha: generatorBlobSha(),
    }),
    file: paths.file,
    record,
  }
}

function describeProblems(problems) {
  return problems.map((problem) => `(${problem.clause}) ${problem.detail}`).join(';')
}

/** Stop hook 入口的純邏輯:偵測 → (要同意才)讀紀錄驗證 → 給 hook 的判定。 */
export function stopCheck(input, { check = () => checkCurrentRecord(), policy = loadConsentPolicy() } = {}) {
  const detection = detectConsentRequest(input || {}, policy)
  if (!detection.asking) return { block: false, asking: false, acknowledged: Boolean(detection.acknowledged) }
  const verdict = check()
  if (verdict.ok) return { block: false, asking: true, matches: detection.matches }
  const first = detection.matches[0]
  const reason = [
    `🚨 ${BLOCK_MARKER}(${SELF_AUDIT_NAME};user 2026-11-17 原話「${USER_VERBATIM_2026_11_17}」):`,
    `這一回合在向 user 要發版同意 ——「${first.sentence.slice(0, 120)}」——`,
    `但自我稽核紀錄不成立:${describeProblems(verdict.problems)}。`,
    '補法:跑 `node scripts/tools/release-self-audit.mjs record`,把它列的未解項修完(提交、推上去、等 CI 讀回)後再跑一次,印出零未解才可以開口;',
    '還沒查乾淨就照實回報還差什麼,先不要請 user 說「發版」(已經送出去的推播 / 提問,在回覆裡講明那一則先不算)。',
    '紀錄只涵蓋機器讀得到的項目,零未解不等於沒有遺漏;AI 記在別處的待辦仍要在回覆裡照實列出。',
  ].join('')
  return { block: true, asking: true, matches: detection.matches, problems: verdict.problems, reason }
}

// ─────────────────────────────────────────────────────────────────────────────
// CLI
// ─────────────────────────────────────────────────────────────────────────────

function printRecordSummary(record, file) {
  const lines = [
    `${SELF_AUDIT_NAME}紀錄:${file}`,
    `  產品指紋 ${record.productDigest.slice(0, 12)}…  HEAD ${record.headSha.slice(0, 12)}  產生於 ${record.generatedAt}`,
    ...record.items.map((item) => `  [${item.status === 'ok' ? '通過' : item.status === 'info' ? '清單' : '未解'}] ${item.source}:${item.detail}`),
    record.unresolvedCount === 0
      ? '機器可讀項目未解 0 項:可以向 user 要發版同意(記得把上面的預覽改動清單照實列給 user;這不代表沒有遺漏,記在別處的待辦另外照實列)。'
      : `未解 ${record.unresolvedCount} 項:修完、推上去、CI 讀回後重跑本指令;在那之前不要請 user 說「發版」。`,
    '紀錄綁這個 HEAD:之後任何新 commit(只改治理檔也算)都要重跑。',
  ]
  console.log(lines.join('\n'))
}

function readStdin() {
  return readFileSync(0, 'utf8')
}

function main(argv) {
  const [command, ...flags] = argv
  const json = flags.includes('--json')
  if (command === 'record') {
    let record
    let file
    let pointer = null
    try {
      record = collectSelfAudit()
      file = writeSelfAuditRecord(record)
    } catch (error) {
      console.error(`寫不出${SELF_AUDIT_NAME}紀錄(儀器失效,不是沒問題):${error.message}`)
      return 2
    }
    try {
      pointer = writeReleaseRootPointer()
    } catch (error) {
      console.error(`紀錄已寫,但 session 專案的紙條寫不出(結束前檢查會讀不到這份副本):${error.message}`)
    }
    if (json) console.log(JSON.stringify({ file, pointer, ...record }, null, 2))
    else {
      printRecordSummary(record, file)
      if (pointer) console.log(`  已在 session 專案留紙條指向這份副本(結束前檢查讀得到這份紀錄):${pointer}`)
    }
    return record.unresolvedCount === 0 ? 0 : 1
  }
  if (command === 'verify') {
    const verdict = checkCurrentRecord()
    if (json) console.log(JSON.stringify({ ok: verdict.ok, file: verdict.file, problems: verdict.problems }, null, 2))
    else console.log(verdict.ok ? `紀錄成立:${verdict.file}` : `紀錄不成立:${describeProblems(verdict.problems)}`)
    return verdict.ok ? 0 : 1
  }
  if (command === 'stop-check') {
    let input
    try {
      input = JSON.parse(readStdin())
    } catch {
      console.error('stop-check 需要 stdin 一個 JSON 物件')
      return 1
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      console.error('stop-check 需要 stdin 一個 JSON 物件')
      return 1
    }
    const result = stopCheck(input)
    console.log(JSON.stringify(result))
    return result.block ? 2 : 0
  }
  console.error('用法:node scripts/tools/release-self-audit.mjs <record|verify|stop-check> [--json]')
  return 1
}

if (isDirectRun(import.meta.url)) process.exitCode = main(process.argv.slice(2))
