#!/usr/bin/env node
/**
 * @takes-over governance/backlog/README.md#規則 「**決策頁只從正本出題**:給 user 拍板的題目一律取自 `node scripts/generators/backlog.mjs --decisions`(未結、沒卡住、沒有 `userHold` 的 `user-decision` 與 `askUser`)。研究中冒出的新題先登記成 `askUser`(或 user 有原話時 `user-decision`)再出題;做完、不做、暫緩的進不了這份清單。」
 * @takes-over governance/backlog/README.md#規則 「加新項、補一則原話:`node scripts/generators/backlog.mjs --scaffold BL-xxx` 印出逐字句子(已有的列保留狀態)。派工單只寫 BL 編號並附 `node scripts/generators/backlog.mjs --brief BL-xxx` 的輸出**全文**(任何一類都印得出;每一類都印該項的 user 原話 —— 工程 / 下游回報項有 `source` 也印 —— 最後印 `goal-coverage.json` `goals[]` 裡合理 / 部分合理、沒被取代的每一句目標原話,user 2026-12-15「此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話」),不另寫規格摘要、不指定只看其中幾列 —— 這包只負責其中幾列時另寫一行「負責第 N 列」,規格仍是全文(錨:BL-502,派工單只給第 20–21 列,實作者看不到 source[6])。」
 * @takes-over packages/design-system/ds-canonical/skills/ensure-canonical/SKILL.md#Phase 0 「**user 原話逐字**(引出處:對話日期 / 待辦 `source`);規則以原話為準。原話已在待辦正本 → 直接用該項的逐句覆蓋表(`node scripts/generators/backlog.mjs --brief BL-xxx`);還沒進正本 → 先照 `governance/backlog/README.md` 第 11 條登記,再往下走。」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md#整理 goals 「**重複 → 併成一列**:兩列意思相同(一列的逐字片段包含另一列,或只差語氣詞)→ 留一列,另一列的出處掛進 `alsoFrom`(`same` 寫兩句為什麼是同一件事)。」
 * @implements packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md#整理 goals 「**推翻或收窄 → 取代**:新的一句推翻或收窄舊的一句 → 舊的那一列加 `supersededBy: { goal, date, how: 推翻 | 收窄 }`(date = 新那一句的原話日期),出處留著;還有塊引它就紅。」
 * @implements governance/backlog/README.md#規則 「**決策頁只從正本出題**:給 user 拍板的題目一律取自 `node scripts/generators/backlog.mjs --decisions`(未結、沒卡住、沒有 `userHold` 的 `user-decision` 與 `askUser`)。」
 * @implements governance/backlog/README.md#規則 「做完、不做、暫緩的進不了這份清單」
 * @implements governance/backlog/README.md#規則 「加新項、補一則原話:`node scripts/generators/backlog.mjs --scaffold BL-xxx` 印出逐字句子(已有的列保留狀態)。」
 * @implements governance/backlog/README.md#規則 「(任何一類都印得出;每一類都印該項的 user 原話 —— 工程 / 下游回報項有 `source` 也印 —— 最後印 `goal-coverage.json` `goals[]` 裡合理 / 部分合理、沒被取代的每一句目標原話,user 2026-12-15「此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話」),」
 * @implements packages/design-system/ds-canonical/skills/ensure-canonical/SKILL.md#Phase 0 「原話已在待辦正本 → 直接用該項的逐句覆蓋表(`node scripts/generators/backlog.mjs --brief BL-xxx`)」
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「待辦正本 `done` 且 `doneRef` 是版號的項,帳本那一版要有條目」
 * @implements AGENTS.md#自主執行 canonical 「③ user 明確要求(附原話 檔:行)」
 * @implements AGENTS.md#自主執行 canonical 「只開工 ① user/產品看得到的錯 ② CI 紅或弄壞已做好的 ③ user 明確要求(附原話 檔:行);其餘記一行進追蹤」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「協調者寫回 `review`(`governance/backlog/README.md` 第 11 條)」
 * @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 看的待辦視圖
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 看的待辦視圖 「給 user 看的待辦視圖只列 user 交代過要做的與要 user 拍板的,照建議順序排;AI 自己處理的只印一行總數,user 說先不用管的不列進表格、只在最後一行列編號。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 看的待辦視圖 「不用術語;檔名、指令、查證版本只放最後的出處摺疊段,待辦編號只當每一項的名字,放在「編號」欄與「先不用管」那一行。」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 看的待辦視圖 「表格裡「這件事」「為什麼排這裡」「暫停理由」照抄待辦正本裡 AI 寫的欄位」
 * @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 看的待辦視圖 「DS repo 專用:這一頁(`governance/backlog/user-view.md`)由 `scripts/generators/backlog.mjs --generate` 從待辦正本產生、不手改,寫死的字由 `--check` 擋」
 * @gate-contract
 *   保證: 待辦正本 governance/backlog/items.json 欄位合 schema、同一根因 / 同一句原話只有一項、user 的時機保留寫成 userHold、
 *         待辦只住這裡(單一住處)、做完的對到變更帳本、給 user 的視圖是最新的;user 類待辦的原話每一句逐字、照順序列在逐句覆蓋表,
 *         已落地的列錨點真的在 repo 追蹤的檔裡、去處接得住,做完的項每一句都落地或有去處而且有核對判定「做到」(README 第 8 / 10 / 11 條);
 *         目標缺口表(goal-coverage.json)塊的原話片段逐字出自目標原話、每個缺口指向存在且未結的待辦、現有手段的 檔:行 在(README「四個檔」);
 *         user 類項上的判定(decisions)每筆點名該項每一則原話、相關 / 衝突的片段逐字、衝突交到還沒拍板的 user 題,evidence 的判定字樣指到判定紀錄(README 第 12 條);
 *         正本裡宣稱是原話的字逐字在 source,2026-12-15 之後登記的原話那幾列覆蓋表理由逐字引一段原話(README 第 11 條「原話進正本」;BL-314);
 *         新登記的工程 / 下游回報項,標只記錄的不能做完;標 ① 的寫出哪個產品、哪則範例看得到或規格哪一句寫了(那一句要真的在),做完的 ② 寫依據、③ 有這一項自己的原話(AGENTS.md「分診與預算」)
 *   紅: --selftest 對真實正本與合成正本每一種壞法各弄壞一次(拿掉原話 / doneRef / 證據、id 重複、同句兩項、少一句、併句、換字、
 *       落地檔不在或在 tmp/、錨點不在、做完卻有未落地 / 待合回 / 缺判定、分段漏字、去處不存在或 dropped、帳本漏登、
 *       判定少點一則 / 重複 / 片段換字 / 衝突去處已拍板、evidence 判定字樣沒指到紀錄、宣稱的原話換字、新登記原話那列理由沒引或引錯原話、只記錄卻做完、標 ① 沒寫在哪裡看得到、標 ① 指的規格句子不在、② 做完沒寫依據、③ 做完沒有原話…),每一種都必須紅並指名該項;
 *       真實正本拿掉某項覆蓋表最後一列、拿掉做完項一列的判定,必須指名該項;BL-011 的判定只點 source[7](錨例)必須紅並點名 source[6]
 *   綠: 真實正本原樣、合成的合格樣本(含進行中的待合回 / 未落地、分段每段都有去處、歷史項沒有表)必須綠;判定只讀 repo 檔案與 git ls-files,
 *       不看時間與網路,重跑結果相同
 */
// backlog.mjs —— 待辦正本(governance/backlog/items.json)的驗證、單一住處防線、給 user 的視圖產生器。
//
// 為什麼(2026-11-28):repo 沒有「待辦唯一住處」的規定也沒有檢查,每批工作在 git 不追蹤的 tmp/ 交接夾
// 自開清單,repo 內另有規劃文件、m22 / dim74 清單、規格裡的「待 user 決定」段;換交接夾時沒有搬遷核對,
// 「表格一次到位升級」(舊 A101 → BL-011)兩度遺失。規則與 user 原話錨:governance/backlog/README.md。
//
// 用法(由 scripts/data/governance-build-graph.json 的 backlog stage 呼叫):
//   node scripts/generators/backlog.mjs --generate   驗證正本 → 寫 governance/backlog/user-view.md
//   node scripts/generators/backlog.mjs --check      驗證正本 + 單一住處防線 + 視圖是否最新 + 目標缺口表(governance:check)
//   node scripts/generators/backlog.mjs --selftest   對照組:真實內容要綠、每一種弄壞都要紅
//   node scripts/generators/backlog.mjs --scaffold BL-xxx   印出該項「原話逐句覆蓋」的列(切句照 splitSentences;已有的列保留狀態)
//   node scripts/generators/backlog.mjs --brief BL-xxx [BL-yyy …]   印出派工 / 核對用的規格基準:user 類 = 原話逐字 + 逐句覆蓋表(+ 判定紀錄,不是基準);其餘 = 該項全文(派工單引這份全文,不另寫規格摘要、不指定只看幾列)
// 有 verifyCmd 的項可由 scripts/tools/verify-backlog.mjs 直接重跑(OPEN / RESOLVED)。

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import Ajv2020 from 'ajv/dist/2020.js'
import { runClosedGit } from '../lib/closed-tool-execution.mjs'
import { halfWidthPunctuation, hasWords, orderedPartsLeftover, splitSentences, wordsOf } from '../lib/sentence-segments.mjs'
import { backlogMentions, compareVersions, LEDGER_REPO_PATH, ledgerSections } from '../../packages/design-system/tools/changes/ledger.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { locateQuote, parseAnchoredRef, verifyAnchoredRef } from '../lib/anchored-ref.mjs'
import { coverageTakerProblems, ownQuoteCheck, versionNumber } from '../lib/schedule-deferral.mjs'
import { NOT_FOLLOWUP_PREFIX, FOLLOWUP_MARKER, SOURCE_PROVENANCE_LABEL, followupCandidates, sourceProvenance, unnamedFollowupMarks } from '../lib/user-prompt-quotes.mjs'
import { REVIEW_PAGE_JARGON } from '../../packages/design-system/ds-canonical/hooks/lib/review-page-guard.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const ITEMS_PATH = 'governance/backlog/items.json'
export const VIEW_PATH = 'governance/backlog/user-view.md'
export const SCHEMA_PATH = 'infra/governance/schemas/backlog.schema.json'
const VERSION_REF = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/
const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
const USER_KINDS = new Set(['user-directed', 'user-decision'])

// 檔名像待辦清單、但已改成歷史 reference(內容指向 BL 編號)或本身是工具的已提交檔。新增一筆要寫理由。
export const ALLOWED_LIST_FILES = new Map([
  ['governance/planning/m22-citation-backlog.md', '歷史優先序快照;未結的驗證債已搬到 BL-025'],
  ['.claude/logs/dim74-overlay-backlog.md', '2026-07-16 重掃紀錄;未結的 7 檔已搬到 BL-026'],
  ['infra/governance/schemas/backlog.schema.json', '正本自己的欄位規格,不是另開的清單'],
])
// 規格裡含「待決 / 待定」字樣、但不是未決事項的句子(歷史敘述或禁令)。以「路徑 + 句中片段」精確比對。
export const SPEC_PENDING_ALLOWLIST = [
  { path: 'packages/design-system/src/tokens/color/color.spec.md', includes: '又把它列成待決事項', reason: '禁令:不得再把已定案的對比列成待決' },
  { path: 'packages/design-system/src/components/Chart/chart.spec.md', includes: '列為待決,user 沒有回覆這一題', reason: '歷史敘述:AI 推導已定案並標【AI 推導】' },
  { path: 'packages/design-system/src/tokens/token-system.spec.md', includes: '列為待決,user 沒有回覆這一題', reason: '歷史敘述:AI 推導已定案並標【AI 推導】' },
]

const LIST_NAME_RE = /(?:^|[-_. ])(?:todos?|tracker|open-items|backlog)(?:[-_. ]|$)|待辦/i
const LIST_EXT_RE = /\.(?:md|json|jsonl|txt|csv|ya?ml|html)$/i
const SPEC_PENDING_RE = /待\s*user\s*(?:決定|拍板)|待決|待定(?!義)/
const CODE_EXT_RE = /\.(?:[cm]?[jt]sx?|sh|py|css)$/
const CODE_MARKER_RE = /(?:^|\s)(?:\/\/+|#+|\/?\*+|<!--)\s*(?:TODO|FIXME)\b/
const BL_REF_RE = /BL-\d{3,}/g
/** 正本還沒用到的編號:現有最大號往後數第 n 個。自測要「不存在的待辦」或要往真實正本加一個合成項,一律用這支;
 *  寫死號碼的話,正本長到那一號那天就撞上真的項(第 999 號撞過:「指向不存在的編號」那一題從此抓不到)。 */
export const unusedBacklogId = (items, n = 1) => `BL-${Math.max(...items.map(item => Number(item.id.slice(3)))) + n}`
const OPEN_ROW_STATUS_RE = /^(?:\*\*)?\s*(?:待做|待決|待查|待篩|待辦|未開始|研究中|進行中|待\s*user|open\b|todo\b)/i

function fail(errors, message) { errors.push(message) }

// ── user 的時機保留必須寫成 userHold 欄位(2026-12-04,0.1.0-beta.160 誤收 BL-011)────────────────────────────
// 範圍篩選只看 userHold 欄位;BL-011 的「user 說開始才開始」只寫在 source 原話與一行 evidence,沒有 userHold → 被當成可做、做了 3 小時
//(M37:拿欄位代替「user 有沒有說開始」這個性質)。這一道讓「原話 / evidence 寫了時機保留、卻沒有 userHold、之後也沒有 user 說開始」的未結項紅。
// 用詞照實際原話(不寬到把 AI 寫的條件當成 user 保留 —— suggestion 一律不看,例 BL-067「有產品要用徽章時再做」是 AI 的條件):
//   原話:BL-011 2026-09-05「…等到目前的問題都修正完成之後才會開始考慮升級方案的進行」、2026-11-17「…所以現在還不是時機吧？等你把所有該做的任務都做完再說吧？」、
//        2026-12-04「…如果還要很久就暫緩」;BL-010 2026-11-26「先不決定,之後再說」。
//   evidence(AI 記下的 user 時機):BL-011「時機照 user 定(其他任務都做完之後),目前未開工」。
export const USER_TIMING_HOLD_QUOTE_RE = /不是時機|(?:之後|以後)才(?:會)?(?:開始|考慮)|(?:之後|以後|做完|完成)再說|(?:就|先)暫緩/
export const USER_TIMING_HOLD_EVIDENCE_RE = /時機照\s*user\s*定|user\s*說開始才開始|等\s*user\s*說開始/
// user 說開始(要比最後一句保留晚):「可以開始」「現在開始」「開始做吧」「開工」「順便開始」。同一句裡也有保留字樣的不算(「之後才會開始考慮」)。
// 「順便開始」:2026-12-13 BL-011 user 原話「可以照這個順序然後順便開始表格的那個待辦（升級研究）…」—— 用詞清單是 AI 列的,
// user 實際說開始的字樣不在清單裡就會把已放行的項判成仍暫緩(M37:清單代替「user 有沒有說開始」),照實際原話補。
export const USER_START_QUOTE_RE = /(?:可以|現在|那就|就|順便)開始(?:做|吧|了)?|開始做吧|開工/

/**
 * 純函式:一個待辦項是不是「user 的時機保留只寫在文字裡、沒有 userHold 欄位」。
 * 回傳 null(不是)或 { where, text }(命中的那一句:source 原話帶日期,evidence 帶序號)。
 * 只判未結項;有 userHold 的不判;最後一句保留原話之後有 user 說開始的原話 → 不是(user 已經放行)。
 */
export function timingHoldWithoutUserHold(item) {
  if (!OPEN_STATUSES.has(item.status) || item.userHold) return null
  const sources = item.source || []
  const holds = sources.filter(source => USER_TIMING_HOLD_QUOTE_RE.test(source.quote))
  const lastHoldDate = holds.map(source => source.date).sort().at(-1) ?? ''
  const started = sources.some(source => source.date > lastHoldDate && USER_START_QUOTE_RE.test(source.quote) && !USER_TIMING_HOLD_QUOTE_RE.test(source.quote))
  if (started) return null
  const clip = (text, match) => text.slice(Math.max(0, match.index - 16), match.index + match[0].length + 8)
  for (const source of holds) {
    const match = USER_TIMING_HOLD_QUOTE_RE.exec(source.quote)
    return { where: `source ${source.date} 原話`, text: clip(source.quote, match) }
  }
  const evidence = item.evidence || []
  for (let index = 0; index < evidence.length; index += 1) {
    const match = USER_TIMING_HOLD_EVIDENCE_RE.exec(evidence[index])
    if (match) return { where: `evidence[${index}]`, text: clip(evidence[index], match) }
  }
  return null
}

// ── 原話逐句覆蓋(README 第 11 條;BL-314,2026-12-07)──────────────────────────────────────────────────────
// 起因:BL-279 的原話「同一項領域的檢查等內容是否都要確保有足夠SSOT?這樣所有檢查等才能最新？」被 AI 的設計草稿縮成
// 「門檻數字讀 spec / token」,規格核對又拿 AI 的對照表當基準,縮窄一路沒人抓到(user 2026-12-07:「所以可能是AI沒有強調到SSOT?」)。
// 這一道讓 user 類待辦的原話每一句都逐字列進表、各自對到落地處或寫明去處;做完的每一句都要有落地處與核對判定。
//
// 切句(splitSentences)與分段驗法住 scripts/lib/sentence-segments.mjs(與 @takes-over 逐句覆蓋同一支,BL-328);這裡原樣轉出給既有呼叫端。
export { splitSentences }

/** 一項的原話應有的列(source 序號 + 逐字句子),照原話順序。 */
export function expectedCoverageRows(item) {
  return (item.source || []).flatMap((source, index) => splitSentences(source.quote).map(sentence => ({ source: index, sentence })))
}

// 本規則從這一版起生效:更早做完的 user 類項(doneRef 是更早的版號)是歷史,不回頭補表。
export const COVERAGE_FROM_VERSION = '0.1.0-beta.161'
// doneRef 寫 commit(不是版號)的歷史項:版號比不出先後,逐項列出、附理由;只收本規則生效前就做完的,新項不得加進來。
export const HISTORICAL_COMMIT_DONE = new Map([
  ['BL-001', 'doneRef 3f49fd18 是分支 commit(squash 合併後 main 查不到),原話 2026-11-27 / 28,早於本規則'],
])
const LANDING_AT_RE = /^([^\s:]+):(\d+)(?:[–-](\d+))?$/
export const PACKAGE_JSON_PATH = 'packages/design-system/package.json'
/** 這一版的版號(套件 package.json 的 version);textOf(path) → 文字或 null。讀不到 → null。 */
export function currentVersionOf(textOf) {
  try {
    const version = JSON.parse(textOf(PACKAGE_JSON_PATH) ?? 'null')?.version
    return VERSION_REF.test(version ?? '') ? version : null
  } catch { return null }
}

// 工程項 / 下游回報項帶 user 原話(source)的,也逐句列表(BL-314 G-02,0.1.0-beta.168):原話記在 AI 自己發現的項時一樣是 user 說的話,
// 不因為登記在工程項就不逐句對。已結的不追溯:這一版(含)以前做完的不補表;0.1.0-beta.169 起做完的要有表,有表的照驗。
export const COVERAGE_SOURCED_FROM_VERSION = '0.1.0-beta.169'
// 新規則對既有資料分兩段生效(BL-314 G-02 / G-27 / G-28、BL-720 (2),0.1.0-beta.168 quote 包):既有未結項要補的表、since、接手、追問確認
// 由同一次合回的草稿補齊 —— 待辦正本只交草稿(work-process「合回點」),規則所在的提交過 --check 時正本還沒補,所以:
//   這一版:原話登記日在 QUOTE_RULES_LANDED 之後的(規則上線後才登記的)照擋;之前登記的只由排程閘(schedule-deferral-gate,CI)全量列出、
//   接手那一題在閘紅(BL-720 (2) 的全量那一道);
//   COVERAGE_SOURCED_FROM_VERSION 起:全部照擋(套件版號升到 169 的那個提交就驗 —— 草稿沒補齊,那一刻就紅)。
// @value-source: governance/backlog/README.md 「規則上線(2026-12-19)之後登記的原話照擋」
export const QUOTE_RULES_LANDED = '2026-12-19'
/** 這一題現在擋不擋:原話登記日(date,YYYY-MM-DD…)在 QUOTE_RULES_LANDED 之後,或這一版(version)已到 COVERAGE_SOURCED_FROM_VERSION。 */
export const quoteRuleEnforced = (date, version) => String(date ?? '').slice(0, 10) > QUOTE_RULES_LANDED || (VERSION_REF.test(version ?? '') && compareVersions(version, COVERAGE_SOURCED_FROM_VERSION) >= 0)
/**
 * 這一項要不要有覆蓋表、要多齊:
 *   'none'   沒有原話的非 user 類;或本規則生效前做完的歷史項;或 user 說不做的(dropped + userHold)
 *   'closed' done、或沒有 userHold 的 dropped(AI 收掉 user 交代的項,每一句都要交代去處)—— 每一句都要落地或有去處,而且每一列有核對判定「做到」
 *   'open'   open / in-progress / blocked —— 表要在、句子要齊;已落地的列要驗得過、待合回不得跨過發布點、未落地要指名接手
 * 非 user 類(工程 / 下游回報)帶 source 的:未結 → 'open';已結 → 有表或 doneRef ≥ COVERAGE_SOURCED_FROM_VERSION 才 'closed'(不追溯)。
 */
export function coverageRequirement(item) {
  if (!USER_KINDS.has(item.kind)) {
    if (!(item.source || []).length || item.userHold) return 'none'
    if (OPEN_STATUSES.has(item.status)) return 'open'
    if (item.quoteCoverage) return 'closed'
    if (item.status === 'done' && VERSION_REF.test(item.doneRef ?? '') && compareVersions(item.doneRef, COVERAGE_SOURCED_FROM_VERSION) >= 0) return 'closed'
    return 'none'
  }
  if (item.status === 'dropped') return item.userHold ? 'none' : 'closed'
  if (item.status !== 'done') return 'open'
  if (VERSION_REF.test(item.doneRef ?? '')) return compareVersions(item.doneRef, COVERAGE_FROM_VERSION) < 0 ? 'none' : 'closed'
  return HISTORICAL_COMMIT_DONE.has(item.id) ? 'none' : 'closed'
}

/**
 * 原話逐句覆蓋的問題清單(空 = 符合)。
 * files:Map<repo 相對路徑, () => 檔案文字>(只收 git 追蹤或未忽略的檔;tmp/ 交接夾不算落地處)。
 */
export function quoteCoverageProblems(doc, files) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  const textCache = new Map()
  const textOf = (path) => {
    if (!files.has(path)) return null
    if (!textCache.has(path)) textCache.set(path, files.get(path)())
    return textCache.get(path)
  }
  // 這一版 = 套件 package.json 的版號(合回工具 merge-point 傳進來的 files 也有這個檔,所以 --check-draft / --apply 與 --check 同一套);讀不到 = null,
  // 待合回的逾期與接手的「這一版」兩題就量不到(照實不判,不當作通過的證據 —— --check 的 files 一定有它)
  const version = currentVersionOf(textOf)
  const current = versionNumber(version)
  errors.push(...triageSpecProblems(doc, textOf))
  for (const item of doc.items) {
    const requirement = coverageRequirement(item)
    const rows = item.quoteCoverage
    if (!rows) {
      // 非 user 類沒表:規則上線後登記的原話、或 169 起才擋(上面分段生效);user 類照舊
      const sourcedLate = (item.source || []).some(source => quoteRuleEnforced(source.date, version))
      if (requirement !== 'none' && (USER_KINDS.has(item.kind) || sourcedLate || quoteRuleEnforced(null, version))) fail(errors, `${item.id}: 缺 quoteCoverage(原話逐句覆蓋,README 第 11 條)—— 跑 node scripts/generators/backlog.mjs --scaffold ${item.id} 取得逐字句子,每一句對到落地處(檔:行 + 錨點)或寫明去處`)
      continue
    }
    const expected = expectedCoverageRows(item)
    const length = Math.max(expected.length, rows.length)
    let sentencesMatch = true
    for (let index = 0; index < length; index += 1) {
      const want = expected[index]
      const got = rows[index]
      if (want && got && want.source === got.source && want.sentence === got.sentence) continue
      sentencesMatch = false
      if (!got) fail(errors, `${item.id}: 原話 source[${want.source}] 的「${want.sentence}」沒有列進 quoteCoverage(第 ${index + 1} 列起缺)`)
      else if (!want) fail(errors, `${item.id}: quoteCoverage 第 ${index + 1} 列「${got.sentence}」不是原話的句子(多出來的列)`)
      else fail(errors, `${item.id}: quoteCoverage 第 ${index + 1} 列應為 source[${want.source}]「${want.sentence}」,實際 source[${got.source}]「${got.sentence}」—— 句子要逐字、照順序,不得合併、拆開或換字(切句規則見 scripts/generators/backlog.mjs splitSentences)`)
      break
    }
    if (!sentencesMatch) continue
    // 覆蓋表理由逐字引原話(BL-314 規格核對 2026-12-15 M2):原話登記日在 QUOTE_CLAIM_AFTER 之後的列 —— 舊列不追溯;
    // 合回工具另對「這次草稿動到的列」跑同一支(merge-point.mjs)
    const freshRows = rows.map((_, index) => index).filter(index => (item.source?.[rows[index].source]?.date ?? '') > QUOTE_CLAIM_AFTER)
    for (const message of coverageReasonProblems(item, freshRows)) fail(errors, message)
    // 一個單位 = 一列,或 split 列裡的一段:已落地要驗得過、去處要接得住;做完的項不准有待合回 / 未落地
    // 錨點 = 檔 + 逐字句,恰好一次(scripts/lib/anchored-ref.mjs,唯一定位法;行號只是提示、不比)。舊錨點同句多處的過渡(BL-546)已收:
    // 2026-12-16 讀數 24 處逐處換成唯一的句子後,LANDED_UNIQUE_BASE 分支拿掉,全部照唯一判
    const checkUnit = (unit, at, sourceDate) => {
      if (unit.state === 'landed') {
        for (const landing of unit.landed) {
          const match = LANDING_AT_RE.exec(landing.at)
          if (!match) { fail(errors, `${at} 落地處「${landing.at}」格式要是 檔:行 或 檔:行–行`); continue }
          const [, path, first, last] = match
          const text = textOf(path)
          if (text === null) { fail(errors, `${at} 落地處 ${path} 不在 repo 追蹤的檔裡(交接夾 tmp/ 不算落地處)`); continue }
          const anchored = verifyAnchoredRef({ path, hint: [Number(first), Number(last ?? first)], quote: landing.anchor }, textOf)
          if (anchored.ok) continue
          if (anchored.count > 1) fail(errors, `${at} 錨點「${landing.anchor}」${anchored.problem}`)
          else fail(errors, `${at} 錨點「${landing.anchor}」不在 ${path} 裡 —— 落地的內容被改掉或刪掉了,重新對到落地處(實作者搬到別的檔:草稿寫新落地處後跑 node scripts/gates/static/merge-point.mjs --apply-landing <草稿>,只套 at / anchor)`)
        }
      } else if (unit.state === 'out-of-scope') {
        const target = items.get(unit.to)
        if (!target) fail(errors, `${at} 去處 ${unit.to} 不存在`)
        else if (unit.to === item.id) fail(errors, `${at} 去處不能是自己`)
        else if (target.status === 'dropped') fail(errors, `${at} 去處 ${unit.to} 已 dropped —— 這一句就沒有任何地方接住`)
      } else if (requirement === 'closed') {
        fail(errors, `${at} 狀態「${unit.state}」—— ${item.status} 的項每一句(與 split 的每一段)都要已落地(landed)或寫明去處(out-of-scope);「待合回」與「未落地」只准出現在未結項`)
      } else if (unit.state === 'pending-merge' && OPEN_STATUSES.has(item.status) && quoteRuleEnforced(sourceDate, version)) {
        // 待合回不得跨過發布點(BL-314 G-27):since = 哪一版開始待合回;比這一版舊 = 那一版已經發布、合回後沒人回頭翻
        if (!unit.since) fail(errors, `${at} 待合回沒寫 since(哪一版開始待合回)—— 寫這一版${version ? ` ${version}` : ''},跨過發布點還是待合回就紅`)
        else if (version && compareVersions(unit.since, version) < 0) fail(errors, `${at} 待合回從 ${unit.since} 起、已跨過發布點(這一版 ${version})—— 合回了就改已落地(檔:行 + 錨點),沒合回就改未落地並指名接手(BL-### 或 pkg/b${current ?? '<這一版>'}-<包名>)`)
      } else if (unit.state === 'open' && OPEN_STATUSES.has(item.status) && !item.userHold && quoteRuleEnforced(sourceDate, version)) {
        // 未落地要有人接(BL-720 (2);M7「接手不取代」):判法住 schedule-deferral.mjs coverageTakerProblems(release:status 同一支)
        for (const problem of coverageTakerProblems(unit, item, { byId: items, current }).problems) fail(errors, `${at} 未落地:${problem} —— 「核對時再找 / 之後開項 / 合回時協調者可補」不算接手(要做的句子不准降成待查)`)
      }
    }
    rows.forEach((row, index) => {
      const at = `${item.id}: quoteCoverage 第 ${index + 1} 列「${row.sentence.length > 24 ? `${row.sentence.slice(0, 24)}…` : row.sentence}」`
      if (row.state === 'split') {
        // 一句裡有好幾個要求、各自落在不同地方:每一段逐字、照順序、不重疊,段與段之間只准剩標點與空白(沒有任何一段要求被丟掉)
        const { misplaced, leftover } = orderedPartsLeftover(row.sentence, row.parts.map(part => part.text))
        if (misplaced !== null) { fail(errors, `${at} 分段「${misplaced}」不是這一句在上一段之後的逐字片段(要逐字、照順序、不重疊)`); return }
        if (hasWords(leftover)) fail(errors, `${at} 分段沒蓋到「${wordsOf(leftover)}」—— 一句裡每一段要求都要在某一段裡(段與段之間只准剩標點與空白)`)
        row.parts.forEach((part, partIndex) => checkUnit(part, `${at} 第 ${partIndex + 1} 段「${part.text.length > 16 ? `${part.text.slice(0, 16)}…` : part.text}」`, item.source?.[row.source]?.date))
      } else checkUnit(row, at, item.source?.[row.source]?.date)
      if (requirement === 'closed' && row.review?.verdict !== '做到') {
        fail(errors, `${at} 沒有核對判定「做到」(review)—— ${item.status} 的項每一句都要經規格核對逐列判定(rules/work-process.md 第 2 點:核對報告第一張表 = 本表逐列判定)`)
      }
    })
  }
  // README「user 追問才查出」(BL-314 G-28):既有未結項也要補判,跟逐句覆蓋同一層 —— 要舊資料一起補(草稿交),
  // 所以 --check(CI)與合回工具 merge-point(它對本函式套用前後比)判,--generate 不判(產生 user-view 不靠它)
  errors.push(...followupProblems(doc, { version }))
  return errors
}

// ── 標 ③ 的項要有這一項自己的 user 原話(BL-782 (2);AGENTS.md「分診與預算」「③ user 明確要求(附原話 檔:行)」;README 第 4 條)──
// 起因:2026-12-20 協調者全掃,0.1.0-beta.168 未結 110 項裡 44 項標 user 明確要求、卻找不到 user 針對該項的原話(35 項只在 orderReason
// 引一般目標句,6 項一句都沒有);沒有機器查,一般目標句就撐得起任何一項 ③,分診形同虛設(user:「為何可以正事不做跑去幹一些無關緊要的事情」)。
// 「這一項自己的原話」(判交付物 = 正本欄位,不判回覆用字):
//   (a) 這一項自己的 source 有一則不是「目標句的抄本」—— 同一句原話只能對應一項(README 第 2 條),登記在哪一項就是 user 對哪一項說的;
//       抄本 = 那則原話(去空白後至少 8 字)逐字等於、或是 goal-coverage.json 某一列目標句(text 或 alsoFrom 的 text)的一段,而那一列的
//       from / alsoFrom 沒有指到這一則;
//   (b) 或(只限 engineering / consumer-report)別項的逐句覆蓋表有一列(或 split 的一段)在理由 / planned / 去處點名本項,而那一列的原話
//       不是收進 goals 的長期目標。轉交其他項時以 to 為準，理由中提到的相關項不等於接手。
//   只在 orderReason / evidence 引別項的目標句(例:「請務必確保任務完成後，我原話的所有目標都會達標」)= 兩種都不是 → 紅。
// 分兩段生效:編號大於 OWN_QUOTE_AFTER_ID 的(規則上線後才登記的)照擋;COVERAGE_SOURCED_FROM_VERSION 起全擋 —— 上線時既有 37 項
// 由協調者在後續合回點照分診重判(BL-782 evidence)。merge-point 套草稿時傳 all(只擋套用後才冒出的,草稿把舊項改成 ③ 卻沒原話也擋)。
// 抓不到(照實寫):登記進 source 的原話是不是真的在講這一項、覆蓋表理由點名本項對不對,由規格核對看;(b) 未指定去處的自由文字仍須逐句核對。
// 起始號 = 規則上線時正本最大號(同 GOAL_LINK_AFTER 的寫法)。
// @value-source: governance/backlog/README.md 「編號大於 BL-796 的」
export const OWN_QUOTE_AFTER_ID = 796
const idNumber = (id) => Number(String(id).slice(3))
export function ownQuoteProblems({ doc, coverage, version = null, all = false }) {
  const errors = []
  const hasOwnQuote = ownQuoteCheck(doc, coverage)
  const allFrom = VERSION_REF.test(version ?? '') && compareVersions(version, COVERAGE_SOURCED_FROM_VERSION) >= 0
  for (const item of doc.items) {
    const userKind = USER_KINDS.has(item.kind)
    // 做完的只判新登記、標 ③ 的:不然「只記錄」改標 ③ 就能結案(TRIAGE_DONE_AFTER_ID)
    if (!OPEN_STATUSES.has(item.status) && !(item.status === 'done' && !userKind && idNumber(item.id) > TRIAGE_DONE_AFTER_ID)) continue
    if (!userKind && item.valueGate !== '③') continue
    if (!all && !allFrom && !(idNumber(item.id) > OWN_QUOTE_AFTER_ID)) continue
    if (hasOwnQuote(item)) continue
    const what = userKind ? `${item.kind} 的 source 每一則都是別項登記的目標句抄本` : '標 ③(user 明確要求)卻沒有這一項自己的 user 原話(source 沒有、也沒有別項的逐句覆蓋表點名本項接手一句不是目標句的原話)'
    fail(errors, `${item.id}: ${what} —— 只引一般目標句不算(BL-782 (2);AGENTS.md「分診與預算」③ 要附原話)。把 user 針對這一項說的原話登記進 source,或照分診重判:① 看得到的錯 / ② CI 紅或弄壞既有就改那一種並寫依據,都不是就改 recordOnly 移出(延後理由(分診不符),scripts/lib/schedule-deferral.mjs)`)
  }
  return errors
}

// ── 只記錄的項不准做完(AGENTS.md「分診與預算」;2026-12-27)──────────────────────────────────────────────────
// 起因:規則寫「其餘記一行進追蹤」,合回工具只看新開的未結項(newItemTriageProblem),做完的那一邊沒人對 —— 標 recordOnly 的照樣做完。
// 改標也要有依據,免得換一個字就放行:① 在 orderReason 分診依據(同一個寫法「①:<依據>」)開頭寫哪個產品、哪則範例看得到,或規格哪一句寫了;
// 正常用法規格寫了,產品沒用到也要修(user 12-27),所以三種都收。規格那一種引一句,由 triageSpecProblems 去那個檔逐字對,不是寫什麼都過。
// ② 做完時要有「②:<依據>」;③ 做完時照樣要有這一項自己的原話(ownQuoteProblems)。
// 抓不到(照實寫):寫的地方是不是真的看得到、② 的依據對不對,由規格核對看。
// 起始號 = 規則上線時正本最大號(同 GOAL_LINK_AFTER 的寫法):之前做完的已經做完,回頭改標籤不會少做任何一件。
export const TRIAGE_DONE_AFTER_ID = 1438
const BROKE_RE = /②\s*[:\uFF1A]\s*\S.{3,}/u
const SEEN_AT_RE = /①\s*[:\uFF1A]\s*(?:產品|範例)「[^」]{2,}」/u
const SPEC_AT_RE = /①\s*[:\uFF1A]\s*規格\s*([^\s「]+)\s*「([^「」]{8,})」/u
// 拿手機當理由的工程項要寫桌機哪個寬度會遇到(ds-canonical/rules/ui-development.md「以桌機為準,不為手機另做」)。起因:規則 2026-12-23 就有,
// 之後照樣有「手機寬(390)」的項排進版本、拍手機寬的圖給 user 看;派工照這裡的標題與排序理由,所以在這裡擋。③ 有他自己的原話,不擋。
// 抓不到(照實寫):只寫「窄視窗」沒講寬度的、寫了桌機寬度但其實沒量過的,由規格核對看。起始號 = 規則上線時正本最大號。
// @implements packages/design-system/ds-canonical/rules/ui-development.md#以桌機為準,不為手機另做 「只有比 500 窄才會壞的,不列待辦、不為它改」
export const DESKTOP_REASON_AFTER_ID = 1482
const PHONE_RE = /手機|觸控(?!板)|行動裝置|(?<![\d.,-])(?:360|375|390|393|412|414)(?=\s*(?:px|寬|[)×)]))/u
const DESKTOP_AT_RE = /桌機[^。;;]{0,20}?(?<!\d)(?:[5-9]\d{2}|[1-4]\d{3})(?!\d)/u
const SPEC_FILE_RE = /\.spec\.md$|^packages\/design-system\/ds-canonical\/(?:rules|references)\/.+\.md$/
export function triageDoneProblems(doc) {
  const errors = []
  for (const item of doc.items) {
    if (USER_KINDS.has(item.kind) || item.status === 'dropped' || !(idNumber(item.id) > TRIAGE_DONE_AFTER_ID)) continue
    const why = `${item.title}\n${item.orderReason ?? ''}`
    if (['①', '②'].includes(item.valueGate) && idNumber(item.id) > DESKTOP_REASON_AFTER_ID && PHONE_RE.test(why) && !DESKTOP_AT_RE.test(why)) fail(errors, `${item.id}: 標題或排序理由拿手機當理由,沒寫桌機哪個寬度會遇到 —— DS 以桌機為準,不為手機另做。桌機縮窄(500 以上)也遇得到,就寫「桌機 <寬度> 寬…」;只有手機遇得到就不排`)
    if (item.valueGate === 'recordOnly' && item.status === 'done') fail(errors, `${item.id}: valueGate 是 recordOnly(只記錄)卻標 done —— 只記錄的這一版不做(AGENTS.md「分診與預算」)。真的該做就先改標 ① 看得到的錯(orderReason 寫「①:產品「…」」、「①:範例「…」」或「①:規格 <檔:行>「…」」)/ ② CI 紅或弄壞既有(寫「②:<依據>」)/ ③ user 要求(原話登記進 source)再結案;都不是就不做,留著未結`)
    if (item.valueGate === '①' && ![SEEN_AT_RE, SPEC_AT_RE].some((re) => re.test(item.orderReason ?? ''))) fail(errors, `${item.id}: 標 ① 看得到的錯,orderReason 卻沒寫在哪裡看得到 —— 寫「①:產品「<哪個產品的哪一頁>」…」、「①:範例「<哪個元件的哪一則>」…」,產品還沒用到就寫「①:規格 <檔:行>「<那一句,至少 8 個字>」…」;三種都指不出來才不是 ①,改標 ② / ③ 或 recordOnly`)
    if (item.valueGate === '②' && item.status === 'done' && !BROKE_RE.test(item.orderReason ?? '')) fail(errors, `${item.id}: 標 ② CI 紅或弄壞既有,做完了 orderReason 卻沒寫依據 —— 寫「②:<哪一輪 CI 紅,或哪個版本好、哪個版本壞>」;寫不出來就不是 ②`)
  }
  return errors
}
/** 標 ① 引規格的那一句真的在:檔是規格或共同規則、句子逐字在而且只有一處(anchored-ref.mjs;行號只是提示)。quoteCoverageProblems 叫它(--check 與合回工具都走) */
function triageSpecProblems(doc, textOf) {
  const errors = []
  for (const item of doc.items) {
    if (USER_KINDS.has(item.kind) || item.status === 'dropped' || !(idNumber(item.id) > TRIAGE_DONE_AFTER_ID) || item.valueGate !== '①' || SEEN_AT_RE.test(item.orderReason ?? '')) continue
    const [, at, quote] = SPEC_AT_RE.exec(item.orderReason ?? '') ?? []
    if (!at) continue // 沒寫的由 triageDoneProblems 擋
    const ref = parseAnchoredRef(`${at} 「${quote}」`)
    if (!ref || !SPEC_FILE_RE.test(ref.path)) { fail(errors, `${item.id}: 標 ① 引的「${at}」不是規格檔 —— 要是 *.spec.md 或 ds-canonical 的 rules、references,寫 repo 裡的完整路徑`); continue }
    const found = verifyAnchoredRef(ref, textOf)
    if (!found.ok) fail(errors, `${item.id}: 標 ① 引的規格對不到:${found.problem}`)
  }
  return errors
}

// ── 判定逐則點名原話(README 第 12 條;BL-502,2026-12-14)──────────────────────────────────────────────────
// 起因:協調者在 BL-011 上一天三個判定(Tab 順序、表格結構採甲、BL-483 的 Space 時機)都沒有逐則對該項全部原話 ——
// 結構採甲只引了實作者的量測,漏了 source[6]「標竿訂好之後就是直接照著跑」;判定只寫在 evidence 的散文裡,沒有任何機器看得到漏了哪一則。
// 這一道讓判定寫成 decisions 的一筆、點名本項每一則 source(相關 / 無關 / 衝突),少一則就紅;user 補了一則新原話,每筆判定都要補判那一則。
// 機器只擋下限:判得對不對(相關判成無關、怎麼守寫得空泛)靠規格核對逐列看。
// evidence 裡寫了協調者判定字樣、卻沒指到判定紀錄 → 紅(只看規則上線之後的條目;字樣清單取自正本實際用過的寫法,
// 換個說法寫就抓不到 —— 這是交付物(正本)上的字面代理,README 第 12 條「靠人」那一句照實寫)。
export const DECISION_MARKER_RE = /協調者(?:自己)?(?:的)?(?:判定|決定|拍板|裁示)|協調者答|(?:判定|決定)\(協調者/
const DECISION_REF_RE = /判定紀錄\s*((?:D\d+\s*[、,和與及]?\s*)+)/g
// @value-source: governance/backlog/README.md:41 「2026-12-14 之後(2026-12-15 起)」
export const DECISION_MARKER_AFTER = '2026-12-14'
const clip = (text, length = 24) => (text.length > length ? `${text.slice(0, length)}…` : text)

/**
 * 判定紀錄的問題清單(純函式;空 = 符合)。只讀正本本身,不讀檔。
 * markerAfter:evidence 判定字樣只看日期在這一天之後的條目(條目裡第一個 YYYY-MM-DD;沒寫日期的照看)。
 */
export function decisionProblems(doc, { markerAfter = DECISION_MARKER_AFTER } = {}) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  for (const item of doc.items) {
    const decisionIds = new Set()
    for (const decision of item.decisions || []) {
      const at = `${item.id}: 判定 ${decision.id}「${clip(decision.topic)}」`
      if (decisionIds.has(decision.id)) fail(errors, `${at} 的 id 重複`)
      decisionIds.add(decision.id)
      const named = new Map()
      for (const check of decision.sourceChecks) {
        const other = check.item !== undefined
        const where = other ? `${check.item} source[${check.source}]` : `source[${check.source}]`
        if (other && check.item === item.id) { fail(errors, `${at} 的 ${where} 寫了 item = 自己 —— 本項的原話不寫 item`); continue }
        const target = other ? items.get(check.item) : item
        if (!target) { fail(errors, `${at} 判了 ${where},${check.item} 不在正本`); continue }
        const quote = target.source?.[check.source]?.quote
        if (typeof quote !== 'string') { fail(errors, `${at} 判了 ${where},這一則原話不存在`); continue }
        if (!other) named.set(check.source, (named.get(check.source) ?? 0) + 1)
        if (check.quote !== undefined && !halfWidthPunctuation(quote).includes(halfWidthPunctuation(check.quote))) {
          fail(errors, `${at} 對 ${where} 引的「${clip(check.quote, 30)}」不是那一則原話的逐字片段 —— 相關 / 衝突要引原話本身(不改字、不意譯),證明判的是那一則`)
        }
        if (check.verdict === '衝突') {
          const to = items.get(check.to)
          if (!to) fail(errors, `${at} 對 ${where} 判衝突,交 user 的去處 ${check.to} 不在正本`)
          else if (to.kind !== 'user-decision' && to.askUser !== true) fail(errors, `${at} 對 ${where} 判衝突,去處 ${check.to} 是 ${to.kind}、不是交 user 的項(user-decision 或 askUser)`)
          else if (!OPEN_STATUSES.has(to.status)) fail(errors, `${at} 對 ${where} 判衝突,去處 ${check.to} 已 ${to.status} —— user 拍板了就照答覆把這一則改判「相關」、寫怎麼守;不做了就重判`)
        }
      }
      const missing = (item.source || []).map((_, index) => index).filter(index => !named.has(index))
      if (missing.length) {
        fail(errors, `${at} 沒有判 ${missing.map(index => `source[${index}]`).join('、')} —— 每筆判定要點名本項每一則原話(相關:引逐字片段 + 怎麼守;無關:寫理由;衝突:引片段 + 交 user 的去處);user 補了新原話,每筆判定都要補判那一則(README 第 12 條)`)
      }
      const repeated = [...named].filter(([, count]) => count > 1).map(([index]) => `source[${index}]`)
      if (repeated.length) fail(errors, `${at} 重複判了 ${repeated.join('、')} —— 一則一列`)
      for (const ref of decision.refs || []) if (!items.has(ref)) fail(errors, `${at} 的 refs 指向不存在的 ${ref}`)
    }
    if (!USER_KINDS.has(item.kind)) continue
    ;(item.evidence || []).map(halfWidthPunctuation).forEach((entry, index) => {
      // 指到的判定紀錄一律要在(不論日期);判定字樣沒指到紀錄只看上線之後的條目
      const refs = [...entry.matchAll(DECISION_REF_RE)].flatMap(match => match[1].match(/D\d+/g))
      for (const ref of refs) if (!decisionIds.has(ref)) fail(errors, `${item.id}: evidence[${index}] 指的判定紀錄 ${ref} 不在本項 decisions`)
      const marker = DECISION_MARKER_RE.exec(entry)
      if (!marker || refs.length) return
      const date = /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0]
      if (date && date <= markerAfter) return
      fail(errors, `${item.id}: evidence[${index}] 寫了「…${entry.slice(Math.max(0, marker.index - 8), marker.index + marker[0].length + 12)}…」,卻沒指到判定紀錄 —— user 類項上的判定寫成 decisions 的一筆(點名每一則 source),evidence 寫「判定紀錄 D<n>」指過去(README 第 12 條)`)
    })
  }
  return errors
}

// ── 正本裡宣稱是原話的字要逐字在 source(README 第 11 條「原話進正本」;BL-314 (1),2026-12-15)──────────────────────────
// 起因:user 說的話有沒有逐字進 source 只靠登記的人;AI 的整理(標題、建議、排序理由、覆蓋表理由、證據)會把原話寫成摘要,
// 再寫一句「原話「…」」或「「…」在 BL-xxx source」,讀的人就把摘要當原話(2026-12-15 BL-540 把原話改寫成相反的意思,source[2])。
// 這一道只看交付物(正本)本身,判兩種寫法:
//   (a)「「X」在 BL-xxx source[n]」:X 要逐字在那一項的 source[n](沒寫 [n] = 那一項任一則 source / userHold);不分日期、不分狀態;
//   (b)「原話「X」」(原話後面只准接「是 / 為」、一段括號註記(例「原話(逐字,問句):」)、冒號):X 要逐字在正本任一項的
//       source / userHold / parts.userQuote —— 原話先登記進某一項的 source 再引。
//       範圍:未結項的 title / suggestion / orderReason / 覆蓋表 reason 與沒寫日期的 evidence,以及任何一項 evidence 裡日期在
//       QUOTE_CLAIM_AFTER 之後的條目(條目裡第一個 YYYY-MM-DD)。舊條目不追溯:上線時正本裡這種寫法有 60 筆左右引的是沒登記的話(多半是工程項
//       evidence 裡的 user / 擁有者原話),逐筆補登要對對話紀錄,交給登記工具(merge-point.mjs --apply 對本機對話紀錄)往後擋。
// 逐字 = 拿掉空白(⏎ 也算空白)、全形與半形標點換成同一種(halfWidthPunctuation,BL-831)後相同;引文裡的刪節號(… / ...)是「中間省略」:各段依序都在同一則原話裡才算。
// 靠人的(README 第 11 條照實寫):不寫「原話」、不寫「在 BL-xxx source」的轉述或摘要抓不到;引得對、意思被改反(斷章)抓不到。
// @value-source: governance/backlog/README.md:34 「2026-12-15 之後(2026-12-16 起)」
export const QUOTE_CLAIM_AFTER = '2026-12-15'
const QUOTE_FRAGMENT_RE = /「([^「」]{2,})」/g
// 下面兩個樣式只寫半形標點:quoteClaimProblems 先把整段換成半形再判(2026-12-22 前字元類別寫了兩次半形,全形的「原話：「…」」整個漏判)
const QUOTE_CLAIM_TARGET_RE = /^[^「」。;\n]{0,8}?在\s*(BL-\d{3,})\s*(?:的\s*)?source(?:\[(\d+)\])?/
const ORIGINAL_MARKER_RE = /原話(?:是|為)?(?:\([^「」()\n]{0,16}\))?\s*:?\s*$/u
const squash = (text) => halfWidthPunctuation(text).replace(/⏎/g, '').replace(/\s+/gu, '')
/** 引文(可含刪節號)逐字在 texts 某一則裡:各段依序出現在同一則。 */
export function fragmentInQuotes(fragment, texts) {
  const pieces = squash(fragment).split(/…+|\.{3,}/u).filter(Boolean)
  if (!pieces.length) return true
  return texts.some((text) => {
    const hay = squash(text)
    let at = 0
    for (const piece of pieces) {
      const found = hay.indexOf(piece, at)
      if (found < 0) return false
      at = found + piece.length
    }
    return true
  })
}
const quotesOfItem = (item) => [...(item.source || []).map(source => source.quote), ...(item.userHold ? [item.userHold.quote] : []), ...(item.parts || []).filter(part => part.userQuote).map(part => part.userQuote)]

/**
 * 覆蓋表理由逐字引原話(README 第 11 條;BL-314 evidence「至少:覆蓋表每列理由逐字引一段原話,規格核對逐列對原話判,不對摘要判」)。
 * 指定的列(與 split 的每一段)要有 reason,而且 reason 裡至少一段「…」是那一列 source[n] 原話的逐字子字串(拿掉空白、標點換成同一種寬度後比,不收刪節號)。
 * 機器只擋「理由沒有錨在原話上」;理由跟原話意思相反判不了(BL-540 那一型),靠規格核對逐列對原話判。純函式,回傳訊息清單。
 */
export function coverageReasonProblems(item, rowIndexes, where = item.id) {
  const errors = []
  for (const index of rowIndexes) {
    const row = item.quoteCoverage?.[index]
    if (!row) continue
    const quote = item.source?.[row.source]?.quote ?? ''
    const units = row.state === 'split' ? (row.parts || []).map((part, partIndex) => ({ unit: part, label: `第 ${index + 1} 列第 ${partIndex + 1} 段` })) : [{ unit: row, label: `第 ${index + 1} 列` }]
    for (const { unit, label } of units) {
      const fragments = [...String(unit.reason ?? '').matchAll(QUOTE_FRAGMENT_RE)].map(match => match[1])
      if (fragments.some(fragment => squash(quote).includes(squash(fragment)))) continue
      fail(errors, `${where}: quoteCoverage ${label}的 reason ${unit.reason ? '沒有任何一段「…」是' : '沒寫(要引一段'} source[${row.source}] 原話的逐字片段${unit.reason ? '' : ')'} —— 理由先引這一列對到的那段原話(「…」逐字、不刪節),再寫怎麼做到;核對逐列對原話判,不對摘要判(README 第 11 條;BL-314)`)
    }
  }
  return errors
}

// ── user 追問才查出:機器預判、AI 確認(README「user 追問才查出」;BL-314 G-28)─────────────────────────────
// 預判 = user-prompt-quotes.mjs followupCandidates(收到那天的原話、或指名本項的非任務標記,句型像追問);
// 每一個預判到的項要有 AI 的確認(evidence:整條 FOLLOWUP_MARKER = 是;NOT_FOLLOWUP_PREFIX + 理由 = 不是),沒確認 → 紅。
// 理由沒指名任何一項的非任務標記(user-prompt-quotes.mjs unnamedFollowupMarks):確認寫在某一項 evidence、指名 nonTaskPrompts[N],沒確認 → 紅(G-28 後半)。
// 看哪些項:未結的,與 COVERAGE_SOURCED_FROM_VERSION 起做完的(已結的不追溯,同 G-02)。
const judgesFollowup = (item) => OPEN_STATUSES.has(item.status) || (item.status === 'done' && VERSION_REF.test(item.doneRef ?? '') && compareVersions(item.doneRef, COVERAGE_SOURCED_FROM_VERSION) >= 0)
/** 預判到卻沒確認的項(純函式;空 = 符合)。 */
export function followupProblems(doc, { version = COVERAGE_SOURCED_FROM_VERSION } = {}) {
  const errors = []
  for (const candidate of followupCandidates(doc, { include: judgesFollowup })) {
    if (candidate.judgement) continue
    // 分段生效(QUOTE_RULES_LANDED 那一段):收到那天 / 非任務標記的日期在規則上線之後,或 169 起才擋;不傳 version = 全部擋(純函式預設)
    if (!candidate.quotes.some(quote => quoteRuleEnforced(quote.date, version))) continue
    const said = candidate.quotes.map(quote => `${quote.from}「${clip(quote.quote.replace(/\n/g, '⏎'), 40)}」`).join('、')
    fail(errors, `${candidate.id}: ${said} 句型像 user 追問(機器預判),還沒確認 —— 是 user 追問 / 糾正後才查出的:evidence 加一條整條等於 ${FOLLOWUP_MARKER};不是:evidence 加「${NOT_FOLLOWUP_PREFIX}<理由>」(README「user 追問才查出」)`)
  }
  // 理由沒指名任何一項的非任務標記(G-28 後半):確認寫在某一項 evidence、指名是哪一則;日期 = 標記的 at(沒寫 = 規則上線前,169 起照擋)
  for (const mark of unnamedFollowupMarks(doc)) {
    if (mark.judgement || !quoteRuleEnforced(mark.date, version)) continue
    fail(errors, `${mark.from}: 「${clip(String(mark.quote).replace(/\n/g, '⏎'), 40)}」句型像 user 追問(機器預判)、理由沒指名任何一項,還沒確認 —— 在處理它的那一項 evidence 加一條「${NOT_FOLLOWUP_PREFIX}${mark.from} <理由>」(不是追問,或追問沒查出要追的事)或「${FOLLOWUP_MARKER}:${mark.from} <查出什麼、落在哪>」(是 user 追問 / 糾正才查出的)(README「user 追問才查出」)`)
  }
  return errors
}

// ── 原話出處照實(BL-314 G-28):規則上線(QUOTE_RULES_LANDED)之後登記的 source,ref 要讀得出出處種類 ───────────────────
// (2026-12-15 到規則上線之間登記的 131 則交件時逐則量過:本機 103、轉述 14、下游資料 12、雲端 2,讀不出 0 —— 不另擋)
// 種類由 ref 讀(user-prompt-quotes.mjs sourceProvenance:轉述 / 下游資料 / 本機 session / 雲端 session);讀不出 = 看不出是誰在哪裡說的 → 紅。
// 轉述的 --brief 照實印「未逐字驗」(轉述有沒有走樣,這個 repo 沒有東西能對)。
export function sourceProvenanceProblems(doc, { after = QUOTE_RULES_LANDED } = {}) {
  const errors = []
  for (const item of doc.items) {
    for (const [index, source] of (item.source || []).entries()) {
      if ((source.date ?? '') <= after || sourceProvenance(source.ref) !== 'unanchored') continue
      fail(errors, `${item.id}: source[${index}] 的 ref「${clip(source.ref, 40)}」${SOURCE_PROVENANCE_LABEL.unanchored} —— user 在本機 session 說的寫 session 編號(8 碼起頭);轉述的寫「轉述」與轉述來源;下游的資料寫「下游資料」`)
    }
  }
  return errors
}

/** 正本裡宣稱是原話的字(上面 (a)(b))的問題清單(純函式;空 = 符合)。 */
export function quoteClaimProblems(doc, { after = QUOTE_CLAIM_AFTER } = {}) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  const allQuotes = doc.items.flatMap(quotesOfItem)
  for (const item of doc.items) {
    const open = OPEN_STATUSES.has(item.status)
    const fields = [['title', item.title], ['suggestion', item.suggestion], ['orderReason', item.orderReason]]
      .filter(([, text]) => text).map(([where, text]) => ({ where, text, original: open }))
    ;(item.quoteCoverage || []).forEach((row, index) => {
      if (row.reason) fields.push({ where: `quoteCoverage 第 ${index + 1} 列 reason`, text: row.reason, original: open })
      ;(row.parts || []).forEach((part, partIndex) => { if (part.reason) fields.push({ where: `quoteCoverage 第 ${index + 1} 列第 ${partIndex + 1} 段 reason`, text: part.reason, original: open }) })
    })
    ;(item.evidence || []).forEach((entry, index) => {
      const date = /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0]
      fields.push({ where: `evidence[${index}]`, text: entry, original: date ? date > after : open })
    })
    for (const { where, text: raw, original } of fields) {
      const text = halfWidthPunctuation(raw)
      for (const match of text.matchAll(QUOTE_FRAGMENT_RE)) {
        const fragment = raw.slice(match.index + 1, match.index + match[0].length - 1) // 訊息照原文印(換寬度不改長度)
        const claim = QUOTE_CLAIM_TARGET_RE.exec(text.slice(match.index + match[0].length))
        if (claim) {
          const target = items.get(claim[1])
          const pool = !target ? [] : claim[2] !== undefined ? [target.source?.[Number(claim[2])]?.quote].filter(Boolean) : quotesOfItem(target)
          if (!target) fail(errors, `${item.id}: ${where} 說「${clip(fragment, 30)}」在 ${claim[1]} source,${claim[1]} 不在正本`)
          else if (!fragmentInQuotes(fragment, pool)) fail(errors, `${item.id}: ${where} 說「${clip(fragment, 30)}」在 ${claim[0].trim().replace(/^.*?在\s*/u, '')},那裡沒有這段字(逐字比,刪節號 = 中間省略)—— 改成原話本身,或改寫成不是引文的說法(README 第 11 條;BL-314)`)
          continue
        }
        if (!original || !ORIGINAL_MARKER_RE.test(text.slice(Math.max(0, match.index - 20), match.index))) continue
        if (!fragmentInQuotes(fragment, allQuotes)) fail(errors, `${item.id}: ${where} 寫「原話「${clip(fragment, 30)}」」,這段字不在正本任何一項的 source / userHold —— user 的原話先逐字登記進某一項的 source(合回時 merge-point.mjs 對本機對話紀錄)再引;不是原話就別寫成「原話「…」」(README 第 11 條;BL-314)`)
      }
    }
  }
  return errors
}

// 出處裡一則訊息的完整時刻(有日期、有 Z)。沒寫日期或不是 UTC 的(「17:04Z 左右」「13:40 台灣時間」)當作沒寫。
const QUOTE_TIME_RE = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?=Z)/g
const quoteTimes = (ref) => String(ref ?? '').match(QUOTE_TIME_RE) ?? []
// 同一天、同字的兩則是不是同一次說的:只有兩邊都寫了時刻、而且一個都對不上,才算兩次;有一邊沒寫就分不出,照舊當同一句。
// 時刻精細不同(01:55:49 與 01:55:49.120)算同一刻。
const sameUtterance = (left, right) => !left.length || !right.length || left.some(a => right.some(b => a.startsWith(b) || b.startsWith(a)))

/** --scaffold:照原話重算句子,已有同一句(同 source、同字)的列保留原狀態,其餘新列標 open。 */
export function scaffoldCoverage(item) {
  const existing = new Map((item.quoteCoverage || []).map(row => [`${row.source}|${row.sentence}`, row]))
  return expectedCoverageRows(item).map(row => existing.get(`${row.source}|${row.sentence}`) ?? { ...row, state: 'open' })
}

const COVERAGE_STATE_LABEL = { landed: '已落地', 'out-of-scope': '不在本項', 'pending-merge': '待合回', open: '還沒對到落地處', split: '分段' }

// 每一種狀態都印理由(待合回的理由常寫著「哪一段沒有包處理」,不印就會在合回時被當成整句已落地)
const describeUnit = (unit) => {
  const where = unit.state === 'landed' ? unit.landed.map(landing => `${landing.at}「${landing.anchor}」`).join('、')
    : unit.state === 'out-of-scope' ? `→ ${unit.to}`
      : unit.state === 'pending-merge' ? `(預定)${(unit.planned || []).join('、')}` : ''
  return [where, unit.reason].filter(Boolean).join(':')
}

// 一次指令是一份派工資料。每項仍印原話、證據與逐句表，共同目標只在整份最後印一次。
function renderBriefBatch(items, goals) {
  return items.map((item, index) => renderBrief(item, { goals: index === items.length - 1 ? goals : null })).join('\n')
}

/**
 * --brief:派工 / 核對用的規格基準(markdown)。user 類 = 原話逐字 + 逐句覆蓋表(核對者把判定欄填上,就是核對報告的第一張表);
 * engineering / consumer-report = 該項全文(source 原話 / title / suggestion / evidence / parts 逐字),派工單只引編號 + 這份,不另寫摘要。
 * goals(選填,= goal-coverage.json goals 裡合理 / 部分合理、沒被取代的每一句):每一份 brief 都在最後印出 —— user 2026-12-15「此外，如果我的原話合理，
 * 確保所有任務的目標都有涵括我的原話」(BL-314 source[1]):任務的規格就是這份輸出(work-process 第 1 點),所以 user 的原話要在這份裡,
 * 不靠派工單另抄(166 之前由協調者手抄在交接夾的派工守則,CI 看不到)。
 */
export function renderBrief(item, { goals = null } = {}) {
  const goalLines = goals?.length ? [
    `### 所有任務共同的目標原話(${GOAL_COVERAGE_PATH} goals 裡合理、沒被取代的 ${goals.length} 句;每個任務的目標都包含它們)`,
    '',
    '交件草稿的 goalAlignment 每一句一列:goal(句子編號)、verdict(滿足 / 部分 / 違反 / 不適用)、ref(錨點「檔 「逐字句」」或一句理由;不適用寫為什麼碰不到這一句),判部分 / 違反另寫 item(由哪一項接,BL-### 或草稿的 BL-NEW-n);merge-point --check-draft 缺一句就紅。',
    '',
    ...goals.map(goal => `- ${goal.id}(${goal.from},${goal.verdict}):「${goal.text}」${goal.scope ? `—— 合理的範圍:${goal.scope}` : ''}`),
    '',
  ] : []
  // 不是本機 session 的原話照實標出處種類(轉述 / 雲端 / 下游資料:未逐字驗;BL-314 G-28)
  const provenanceNote = (ref) => { const kind = sourceProvenance(ref); return kind === 'local' ? '' : `【${SOURCE_PROVENANCE_LABEL[kind]}】` }
  const sources = (item.source || []).map((source, index) => `- source[${index}](${source.date},${source.ref})${provenanceNote(source.ref)}:「${source.quote}」`)
  const coverageTable = () => [
    '| # | 出處 | 原話(逐字) | 狀態 | 落地處 / 去處 | 核對判定 | 檔:行 |',
    '|---|---|---|---|---|---|---|',
    ...scaffoldCoverage(item).map((row, index) => {
      const where = row.state === 'split'
        ? row.parts.map(part => `「${part.text}」${COVERAGE_STATE_LABEL[part.state]} ${describeUnit(part)}`).join(';')
        : describeUnit(row)
      return `| ${index + 1} | source[${row.source}] | ${escapeCell(row.sentence)} | ${COVERAGE_STATE_LABEL[row.state]} | ${escapeCell(where)} | ${row.review ? escapeCell(`${row.review.verdict}(${row.review.by})`) : ''} | |`
    }),
  ]
  if (!USER_KINDS.has(item.kind)) {
    // 帶原話的工程 / 下游回報項也印逐句覆蓋表(BL-314 G-02):原話逐字 + 逐句表是基準的一部分,title / suggestion 是 AI 的整理
    const tabled = item.quoteCoverage || coverageRequirement(item) !== 'none'
    return [
      `## ${item.id}(${item.kind},${item.status})`,
      '',
      '規格基準 = 本項全文(逐字取自 governance/backlog/items.json);派工摘要不是基準(rules/work-process.md 第 1 點)。',
      ...(sources.length ? ['', 'user 原話(逐字;目標要涵括它,不以下面 AI 寫的 title / suggestion 為準):', ...sources] : []),
      '',
      `- title:${item.title}`,
      ...(item.suggestion ? [`- suggestion:${item.suggestion}`] : []),
      ...(item.evidence || []).map((entry, index) => `- evidence[${index}]:${entry}`),
      ...(item.parts || []).map(part => `- parts(${part.oldId}):${part.text}${part.userQuote ? `(user:「${part.userQuote}」)` : ''}`),
      '',
      ...(tabled ? ['user 原話逐句覆蓋表(原話每一句都要落地、寫去處或指名接手;核對者逐列判定 —— governance/backlog/README.md 第 11 條):', '', ...coverageTable(), ''] : []),
      ...goalLines,
    ].join('\n')
  }
  return [
    `## ${item.id}(${item.kind},${item.status})`,
    '',
    '規格基準 = 下面的原話逐字 + 逐句覆蓋表;title / suggestion / 派工摘要都是 AI 的整理,不是基準(rules/work-process.md 第 1、2 點;governance/backlog/README.md 第 11 條)。',
    '',
    ...sources,
    '',
    ...coverageTable(),
    '',
    ...renderDecisions(item),
    ...goalLines,
  ].join('\n')
}

/** --brief 用的目標原話(goal-coverage.json goal 指的那一則);讀不到 → null(brief 照印,不印目標段;--check 另驗目標缺口表)。 */
/** --brief 與草稿 goalAlignment 要逐句對到的目標句:goals 裡合理 / 部分合理、沒被取代的(goalIsActive)。讀不到或一句都沒有回 null(量不到)。 */
export function briefGoals(coverage) {
  const goals = (Array.isArray(coverage?.goals) ? coverage.goals : []).filter(goalIsActive)
    .map(goal => ({ id: goal.id, from: goal.from, verdict: goal.verdict, text: goal.text, ...(goal.scope ? { scope: goal.scope } : {}) }))
  return goals.length ? goals : null
}

/** --brief 的判定紀錄段(README 第 12 條):AI 的判定,不是規格基準;印出來讓實作與核對看得到每一則原話怎麼被判。 */
function renderDecisions(item) {
  if (!item.decisions?.length) return []
  return [
    '### 判定紀錄(協調者的判定,不是規格基準;每筆點名上面每一則原話 —— README 第 12 條)',
    '',
    ...item.decisions.flatMap(decision => [
      `- ${decision.id}(${decision.date},${decision.by})${decision.topic} → ${decision.decision}${decision.refs ? `(相關:${decision.refs.join('、')})` : ''}`,
      '',
      '  | 原話 | 判 | 逐字片段 | 怎麼守 / 理由 / 去處 |',
      '  |---|---|---|---|',
      ...decision.sourceChecks.map(check => `  | ${check.item ? `${check.item} ` : ''}source[${check.source}] | ${check.verdict} | ${check.quote ? escapeCell(`「${check.quote}」`) : ''} | ${escapeCell([check.how, check.reason, check.to ? `交 user → ${check.to}` : ''].filter(Boolean).join(';'))} |`),
      '',
    ]),
  ]
}

// 合回草稿前後都要驗正本。每種選項只保留上一份 schema 的編譯器，文件與錯誤一律重算。
// 複製 schema 後再編譯，呼叫端即使在原物件上改規格也會失效。編譯失敗不取代前一份。
function validatorFor(options) {
  let previous, validate
  return (schema) => {
    if (!validate || !isDeepStrictEqual(previous, schema)) {
      const snapshot = structuredClone(schema)
      validate = new Ajv2020(options).compile(snapshot)
      previous = snapshot
    }
    return validate
  }
}
// strictRequired 關掉:schema 的 if / then / not 子句只寫 required(欄位定義在上層 properties)。
const backlogValidator = validatorFor({ allErrors: true, strict: true, strictRequired: false })
const coverageValidator = validatorFor({ allErrors: true, strict: true })

export function validateBacklog(doc, schema) {
  const errors = []
  const validate = backlogValidator(schema)
  if (!validate(doc)) {
    for (const error of validate.errors || []) fail(errors, `schema ${error.instancePath || '/'} ${error.message}`)
    return errors
  }
  const ids = new Set()
  const oldIds = new Map()
  const openRoots = new Map()
  const openQuotes = new Map()
  const orders = new Map()
  // README 第 8 條補強(2026-12-01):user 說過「不用管 / 已定案、不要再來」的根因(帶 userHold 的項,含已 dropped 的)不得換一個編號重開。
  // 錨:類別色實心底前景(綠色配白是基準,user 2026-11-26 定)被以 WCAG 3:1 為由重新列成決策題,user:「我他媽不是已經說過 tag 那題了嗎？…你他媽不要再來給我亂」。
  const heldRoots = new Map(doc.items.filter(item => item.userHold).map(item => [item.rootCause, item.id]))
  for (const item of doc.items) {
    if (ids.has(item.id)) fail(errors, `${item.id}: id 重複`)
    ids.add(item.id)
    for (const old of item.oldIds) {
      if (oldIds.has(old)) fail(errors, `${item.id}: 舊編號 ${old} 已在 ${oldIds.get(old)}(同一件事只能一項)`)
      oldIds.set(old, item.id)
    }
    if (!OPEN_STATUSES.has(item.status)) continue
    const timingHold = timingHoldWithoutUserHold(item)
    if (timingHold) fail(errors, `${item.id}: ${timingHold.where}寫了 user 的時機保留「…${timingHold.text}…」,卻沒有 userHold 欄位、之後也沒有 user 說開始的原話 —— 範圍篩選只看 userHold,這一項會被當成可做(2026-12-04 BL-011 誤收);補 userHold(status 改 blocked、寫 blockedReason),或在 source 附上 user 說開始的原話`)
    if (!item.userHold && heldRoots.has(item.rootCause)) fail(errors, `${item.id}: rootCause「${item.rootCause}」是 user 說過不用管 / 已定案的事(${heldRoots.get(item.rootCause)} 的 userHold)—— 不得另開一項重提,user 自己提起才重啟`)
    if (openRoots.has(item.rootCause)) fail(errors, `${item.id}: rootCause「${item.rootCause}」與未結項 ${openRoots.get(item.rootCause)} 重複 —— 同根因要合成一項`)
    openRoots.set(item.rootCause, item.id)
    for (const source of item.source || []) {
      // 同一句話 = 同一天、同字,而且出處寫的時刻分不開。只比字會把不同天的短句(例:11-28 與 12-01 各一句「照你建議」)誤判成同一句(2026-12-01);
      // 只比日期與字,會把同一天回在不同題目的「可以」誤判成同一句(2026-12-30,BL-1512)
      const key = `${source.date}|${source.quote.replace(/\s+/g, '')}`
      const times = quoteTimes(source.ref)
      const seen = openQuotes.get(key) ?? []
      const twin = seen.find(other => sameUtterance(other.times, times))
      if (twin) fail(errors, `${item.id}: 原話「${source.quote.slice(0, 24)}…」已在未結項 ${twin.id} —— 同一句話只能對應一項;真的是另外一次說的,兩邊的 ref 都寫那一則訊息的完整時刻(例 2026-12-30T01:55:49Z)`)
      openQuotes.set(key, [...seen, { id: item.id, times }])
    }
    if (USER_KINDS.has(item.kind)) {
      if (orders.has(item.order)) fail(errors, `${item.id}: order ${item.order} 與 ${orders.get(item.order)} 重複`)
      orders.set(item.order, item.id)
    }
  }
  // README 第 12 條:判定逐則點名原話(只讀正本,所以跟著 validateBacklog 走 —— --generate、--check 與合回工具 merge-point 同一套)
  errors.push(...decisionProblems(doc))
  // README 第 11 條「原話進正本」那一面(BL-314 (1)):正本裡宣稱是 user 原話的字,要逐字在某一項的 source(合回工具同一套)
  errors.push(...quoteClaimProblems(doc))
  // README 第 11 條「原話出處照實」(BL-314 G-28;只看 QUOTE_RULES_LANDED 之後登記的,只讀正本,合回工具同一套)
  errors.push(...sourceProvenanceProblems(doc))
  errors.push(...triageDoneProblems(doc))
  return errors
}

/**
 * README 第 10 條:做完的對到變更帳本(packages/design-system/ds-changes.json 的 backlog;讀法 = ledger.mjs backlogMentions)。
 *   正 → 帳:done 且 doneRef 是版號 → 那一版的條目(或補登它的勘誤)寫到它,或那一版或之後的 noVisibleChange 寫到它。
 *   帳 → 正:帳本寫到的編號存在、是 done(下游會照它拿掉暫時做法,未結的不准寫);doneRef 是版號時版本對得上。
 * 起因(2026-12-01,BL-066):帳本整份只出現一次待辦編號,下游的「等上游」列與暫時做法對不到「這一版修好了」,151 / 153 修好的到 157 才發現。
 */
export function ledgerBacklogProblems(doc, ledger) {
  const errors = []
  let mentions
  let newest
  try {
    mentions = backlogMentions(ledger)
    newest = ledgerSections(ledger).at(-1)?.[0]
  } catch (error) { return [`${LEDGER_REPO_PATH}: ${error.message}`] }
  const items = new Map(doc.items.map(item => [item.id, item]))
  for (const m of mentions) {
    const where = `${LEDGER_REPO_PATH} releases["${m.section}"] ${m.via === 'noVisibleChange' ? 'noVisibleChange' : m.via === 'errata' ? `errata(supersedes ${m.entry})` : m.entry}`
    const item = items.get(m.id)
    if (!item) { fail(errors, `${where}: backlog 指向不存在的 ${m.id}`); continue }
    if (item.status !== 'done') { fail(errors, `${where}: 寫 ${m.id} 已解掉,但正本是 ${item.status} —— backlog 只寫做完的編號(做一部分的不寫;已登記解掉的不改回未結,回歸另開新項)`); continue }
    if (!VERSION_REF.test(item.doneRef)) continue
    if (m.via === 'noVisibleChange') {
      if (compareVersions(item.doneRef, m.section) > 0) fail(errors, `${where}: ${m.id} 的 doneRef ${item.doneRef} 比這一節新 —— 寫在做完那一版或之後的節`)
    } else if (m.resolvedIn !== item.doneRef) {
      fail(errors, `${where}: ${m.id} 的 doneRef 是 ${item.doneRef},這一條在 ${m.resolvedIn} —— 只在做完那一版的條目寫(更早的條目漏寫用下一版的勘誤補登)`)
    }
  }
  for (const item of doc.items) {
    if (item.status !== 'done' || !VERSION_REF.test(item.doneRef ?? '')) continue
    if (newest && compareVersions(item.doneRef, newest) > 0) { fail(errors, `${item.id}: doneRef ${item.doneRef} 比帳本最新一節 ${newest} 還新`); continue }
    const covered = mentions.some(m => m.id === item.id && (m.via === 'noVisibleChange' ? compareVersions(item.doneRef, m.section) <= 0 : m.resolvedIn === item.doneRef))
    if (!covered) {
      fail(errors, `${item.id}: done(doneRef ${item.doneRef}),但 ${LEDGER_REPO_PATH} 沒有寫到它 —— 在 releases["${item.doneRef}"] 解掉它的條目加 backlog: ["${item.id}"](那一節已發布 → 在最新一節加 errata { supersedes: <條目 id>, backlog: ["${item.id}"] });沒有畫面 / API 變化 → noVisibleChange 寫 { backlog: ["${item.id}"], reason }`)
    }
  }
  return errors
}

// ── 目標缺口表(README「四個檔」goal-coverage.json;BL-341 規劃 2.0,2026-12-08)────────────────────────────
// 起因:161 的治理配套由下往上一件件補,不合理處都要 user 追問才查出(BL-341 evidence[2]);由上往下的拆解只是一份報告,下一版沒有任何東西讀它。
// 這一道讓那張表住在待辦旁邊、跟正本一起驗:塊的原話片段逐字出自目標原話(goal 指的那一項 source)、每個缺口指向存在且未結的待辦
//(補上了就刪缺口,沒補上就換去處)、現有手段的 檔:行 真的在。缺口數只准縮 = scripts/lib/defense-health.mjs FROZEN_LIST_FILES(release:status)。
export const GOAL_COVERAGE_PATH = 'governance/backlog/goal-coverage.json'
export const GOAL_COVERAGE_SCHEMA_PATH = 'infra/governance/schemas/goal-coverage.schema.json'
const MEANS_REF_RE = /^([^\s:]+):(\d+)$/
const SOURCE_FROM_RE = /^(BL-\d{3,}) source\[(\d+)\]$/
/** 目標原話覆蓋時不必有塊接的連接詞(BL-421 (6)「標點、連接詞除外」;單字比對)。 */
export const GOAL_CONNECTORS = ['且', '並']
/** goalLink 必填的類別與起始號(BL-421 (2):舊項不追溯,規則上線時正本最大號 BL-438)。 */
const GOAL_LINK_KINDS = new Set(['engineering', 'consumer-report'])
// @value-source: governance/backlog/README.md:19 「編號大於 BL-438 的」
export const GOAL_LINK_AFTER = 438

/**
 * 引文的出處(from):`檔:行` = quote 逐字在那個檔(repo 追蹤的檔;行號只是提示,移了不紅。同一句在檔裡不只一處時,才要靠行號指名);`BL-xxx source[n]` = quote 逐字在那則 user 原話。沒問題回 null。
 * 組成(components)與目標句(goals 的 from / alsoFrom)共用。
 */
function quoteFromProblem(from, quote, { files, items }) {
  const source = SOURCE_FROM_RE.exec(from ?? '')
  if (source) {
    const text = items.get(source[1])?.source?.[Number(source[2])]?.quote
    if (typeof text !== 'string') return `的出處 ${from} 不存在`
    return text.includes(quote) ? null : `的「${quote}」不是 ${from} 的逐字片段`
  }
  const match = MEANS_REF_RE.exec(from ?? '')
  if (!match) return `的出處「${from}」要是 檔:行 或 BL-xxx source[n]`
  const [, path, line] = match
  if (!files.has(path)) return `的出處 ${path} 不在 repo 追蹤的檔裡`
  const text = files.get(path)()
  if (text.split('\n')[Number(line) - 1]?.includes(quote)) return null
  const anchored = verifyAnchoredRef({ path, hint: [Number(line), Number(line)], quote }, () => text)
  if (!anchored.ok) return `的${anchored.problem}(要逐字取自出處:規劃的量法句、規則句或 user 原話)`
  return text.includes(quote) ? null : `的「${quote}」跟 ${path} 的原文只差空白或換行,要逐字`
}
const componentFromProblem = (component, context) => quoteFromProblem(component.from, component.quote, context)

/** 依據(basis)一條:`檔:行`(檔在 repo、行號在檔內)、`BL-xxx source[n]`(存在)或一手來源網址。沒問題回 null。 */
function basisProblem(ref, { files, items }) {
  if (/^https:\/\/\S+$/.test(ref)) return null
  const source = SOURCE_FROM_RE.exec(ref)
  if (source) return typeof items.get(source[1])?.source?.[Number(source[2])]?.quote === 'string' ? null : `依據 ${ref} 不存在`
  // 檔內依據一律寫錨點(檔 + 逐字句;scripts/lib/anchored-ref.mjs):只寫 檔:行,行號位移後會指到別句還是綠
  const parsed = parseAnchoredRef(ref)
  if (!parsed || parsed.quote == null) return `依據「${ref}」要是 檔 「逐字句」(行號提示可省)、BL-xxx source[n] 或 https 網址 —— 只寫 檔:行,行號位移後會指到別句`
  const anchored = verifyAnchoredRef(parsed, (path) => (files.has(path) ? files.get(path)() : null))
  return anchored.ok ? null : `依據 ${anchored.problem}`
}

/** 目標句(goals 一列)要不要塊接:合理 / 部分合理、而且沒被取代。純函式。 */
export const goalIsActive = (goal) => Boolean(goal) && goal.verdict !== '不合理' && !goal.supersededBy

/**
 * frame 的問題(純函式;null = 符合)。frame 是原話覆蓋的第三種除外(前兩種是標點、連接詞),只准是
 * 目標句(goals 那一列的 text)開頭到第一段塊引文之前那一段(去掉尾端標點、空白與連接詞)—— 放寬成整句或任何更長的片段,
 * 「原話每一段都要有塊接」就整條失效(0.1.0-beta.162 goalgap 規格核對第 4 段第 1 點)。
 */
export function goalFrameProblem(target, frame, blockQuotes) {
  if (frame == null) return null
  const starts = blockQuotes.filter((quote) => typeof quote === 'string' && quote).map((quote) => target.indexOf(quote)).filter((at) => at >= 0)
  let head = target.slice(0, starts.length ? Math.min(...starts) : 0)
  while (head && (/[\s\p{P}]/u.test(head.at(-1)) || GOAL_CONNECTORS.includes(head.at(-1)))) head = head.slice(0, -1)
  if (frame === head) return null
  return head
    ? `frame「${frame}」只准是目標句開頭到第一段塊引文之前那一段「${head}」—— 多出來的字要由某一塊的 quotes 接`
    : `frame「${frame}」不准寫:目標句開頭就是塊引文,沒有主幹那一段`
}

/**
 * 目標句裡沒有被任何片段蓋到的段落(純函式;BL-421 (6))。target = goals 那一列的 text(逐字取自出處,量哪一段寫在 text,不再猜「」);
 * 標點、空白與 GOAL_CONNECTORS 不算。回傳沒蓋到的段落(照順序)。
 */
export function uncoveredGoalText(target, fragments) {
  const covered = new Array(target.length).fill(false)
  for (const fragment of fragments) {
    if (typeof fragment !== 'string' || !fragment) continue
    for (let at = target.indexOf(fragment); at >= 0; at = target.indexOf(fragment, at + 1)) covered.fill(true, at, at + fragment.length)
  }
  const out = []
  let run = ''
  for (let index = 0; index < target.length; index += 1) {
    const char = target[index]
    if (covered[index] || /[\s\p{P}]/u.test(char) || GOAL_CONNECTORS.includes(char)) { if (run) out.push(run); run = '' } else run += char
  }
  if (run) out.push(run)
  return out
}

/**
 * goals 每一列自己的問題(寫進 errors),回傳 Map<id, 列>。純函式。規則(README「四個檔」goal-coverage.json 那一列):
 *   - text 逐字取自 from(alsoFrom 同);判定只有 合理 / 部分合理 / 不合理,每一句都寫獨立理由(不合理的更要寫:留在檔裡,不准默默刪)與依據
 *   - 部分合理寫合理的範圍(scope);不量的片段(excluded)只准部分合理寫、要逐字在 text
 *   - 不重複:第一列以外每一列寫最接近的既有句(排在它前面的某一列)與差在哪;兩列的句子相同或一句包含另一句 → 紅(意思相同就併進 alsoFrom)
 *   - 取代不刪:supersededBy 指到另一列、日期 = 取代它的那句原話的日期(出處是待辦正本時)、不早於被取代的那一句、不繞圈
 */
function goalRowProblems({ coverage, items, files, errors, at }) {
  const goals = new Map()
  const rows = Array.isArray(coverage.goals) ? coverage.goals : []
  if (!rows.length) fail(errors, `${at}: 沒有 goals —— 目標原話一句一列,至少一列`)
  const sourceDate = (from) => { const match = SOURCE_FROM_RE.exec(from ?? ''); return match ? items.get(match[1])?.source?.[Number(match[2])]?.date ?? null : null }
  const squash = (value) => String(value ?? '').replace(/\s+/g, '')
  rows.forEach((goal, index) => {
    const where = `${at}: 目標句 ${goal.id}`
    if (goals.has(goal.id)) fail(errors, `${where} 的 id 重複`)
    const fromProblem = quoteFromProblem(goal.from, goal.text, { files, items })
    if (fromProblem) fail(errors, `${where} ${fromProblem}`)
    for (const entry of goal.alsoFrom || []) {
      const problem = quoteFromProblem(entry.from, entry.text, { files, items })
      if (problem) fail(errors, `${where} 的 alsoFrom ${problem}`)
      if (!String(entry.same ?? '').trim()) fail(errors, `${where} 的 alsoFrom ${entry.from} 沒寫為什麼跟這一列意思相同(same)`)
    }
    if (!String(goal.reason ?? '').trim()) fail(errors, `${where} 判「${goal.verdict}」沒寫理由 —— ${goal.verdict === '不合理' ? '不合理的句子留在檔裡、寫明為什麼不合理,不准默默刪' : '每一句都寫獨立的合理性理由'}`)
    if (!Array.isArray(goal.basis) || !goal.basis.length) fail(errors, `${where} 沒寫依據(basis)`)
    for (const ref of goal.basis || []) { const problem = basisProblem(ref, { files, items }); if (problem) fail(errors, `${where} 的${problem}`) }
    if (goal.verdict === '部分合理' && !String(goal.scope ?? '').trim()) fail(errors, `${where} 判部分合理,沒寫合理的範圍(scope)`)
    if (goal.verdict !== '部分合理' && (goal.scope || goal.excluded)) fail(errors, `${where} 判「${goal.verdict}」卻寫了 scope / excluded —— 只有部分合理才寫合理的範圍與不量的片段`)
    for (const part of goal.excluded || []) if (typeof goal.text === 'string' && !goal.text.includes(part.text)) fail(errors, `${where} 的 excluded「${part.text}」不是 text 的逐字片段`)
    // 不重複:新一列要寫最接近的既有句與差在哪
    if (index > 0) {
      const earlier = rows.slice(0, index).map((row) => row.id)
      if (!goal.nearest) fail(errors, `${where} 沒寫最接近的既有句(nearest)—— 新句進 goals 前先比對既有各列:意思相同就併進那一列的 alsoFrom(多掛一個出處),不同就寫最接近的是哪一列、差在哪`)
      else if (goal.nearest.goal === goal.id || !earlier.includes(goal.nearest.goal)) fail(errors, `${where} 的 nearest「${goal.nearest.goal}」要是排在它前面的某一列(既有句)`)
      else if (!String(goal.nearest.diff ?? '').trim()) fail(errors, `${where} 的 nearest 沒寫差在哪(diff)`)
    }
    goals.set(goal.id, goal)
  })
  // 兩列的句子(含 alsoFrom)相同或一句包含另一句 = 同一句開了兩列
  const texts = rows.flatMap((goal) => [goal.text, ...(goal.alsoFrom || []).map((entry) => entry.text)].map((text) => ({ id: goal.id, text: squash(text) })))
  const reported = new Set()
  for (const left of texts) {
    for (const right of texts) {
      if (left.id >= right.id || !left.text || !right.text || !(left.text.includes(right.text) || right.text.includes(left.text))) continue
      const key = `${left.id}|${right.id}`
      if (reported.has(key)) continue
      reported.add(key)
      fail(errors, `${at}: 目標句 ${left.id} 與 ${right.id} 有同一句(或一句包含另一句)—— 意思相同就併成一列、多掛一個出處(alsoFrom),不另開`)
    }
  }
  // 取代不刪
  for (const goal of goals.values()) {
    const by = goal.supersededBy
    if (!by) continue
    const where = `${at}: 目標句 ${goal.id} 的 supersededBy`
    const next = goals.get(by.goal)
    if (!next || next.id === goal.id) { fail(errors, `${where} 指的 ${by.goal} 不是另一列目標句`); continue }
    const nextDate = sourceDate(next.from)
    if (nextDate && by.date !== nextDate) fail(errors, `${where} 的日期 ${by.date} 不是取代它的那句原話(${next.from})的日期 ${nextDate}`)
    const ownDate = sourceDate(goal.from)
    if (nextDate && ownDate && nextDate < ownDate) fail(errors, `${where}:取代它的 ${next.id}(${nextDate})比它(${ownDate})舊 —— 只有較新的原話能推翻或收窄較舊的`)
    const seen = new Set([goal.id])
    for (let step = next; step?.supersededBy; step = goals.get(step.supersededBy.goal)) {
      if (seen.has(step.id)) { fail(errors, `${where} 繞圈(${[...seen].join(' → ')})`); break }
      seen.add(step.id)
    }
  }
  return goals
}

/**
 * 目標缺口表的問題清單(空 = 符合)。純函式。coverage = goal-coverage.json 解析後;doc = 待辦正本;
 * files = Map<repo 相對路徑, () => 檔案文字>(同 quoteCoverageProblems);schema 給了就先驗欄位(欄位錯就不往下判)。
 */
export function goalCoverageProblems({ coverage, doc, files, schema = null }) {
  const errors = []
  const at = GOAL_COVERAGE_PATH
  if (schema) {
    const validate = coverageValidator(schema)
    if (!validate(coverage)) {
      for (const error of validate.errors || []) fail(errors, `${at}: schema ${error.instancePath || '/'} ${error.message}`)
      return errors
    }
  }
  const items = new Map(doc.items.map(item => [item.id, item]))
  const goals = goalRowProblems({ coverage, items, files, errors, at })
  const gapById = new Map((coverage.gaps || []).map((gap) => [gap.id, gap]))
  const gapIds = new Set()
  const blockIds = new Set()
  const ranks = new Map()
  const components = new Map()
  // 手段的引用 = 錨點(檔 + 逐字句,恰好一次;scripts/lib/anchored-ref.mjs)。過渡(自己會關):整張表還沒有任何一條錨點時,舊的純 檔:行
  // 照舊驗行號在檔內;合回點套了遷移草稿(merge-point meansRefReplace)、表裡出現第一條錨點起,純 檔:行 → 紅
  const anchoredMeans = (coverage.blocks || []).some(block => (block.components || []).some(component => (component.means || []).some(mean => parseAnchoredRef(mean.ref)?.quote != null)))
  const meansProblem = (where, mean) => {
    const parsed = parseAnchoredRef(mean.ref)
    if (!parsed || (!parsed.hint && parsed.quote == null)) return `${where}的手段「${mean.what}」ref「${mean.ref}」要是 檔 「逐字句」(行號提示可省)`
    if (!files.has(parsed.path)) return `${where}的手段「${mean.what}」指的 ${parsed.path} 不在 repo 追蹤的檔裡`
    if (parsed.quote == null) {
      if (anchoredMeans) return `${where}的手段「${mean.what}」ref ${mean.ref} 沒有錨點句子 —— 這張表已換成錨點引用,寫成 ${parsed.path} 「<該句逐字>」(只寫行號,位移後會指到別句)`
      const lineCount = files.get(parsed.path)().split('\n').length
      return parsed.hint[0] < 1 || parsed.hint[1] > lineCount ? `${where}的手段「${mean.what}」指的 ${mean.ref} 超出檔案行數(${lineCount} 行)` : null
    }
    const anchored = verifyAnchoredRef(parsed, (path) => (files.has(path) ? files.get(path)() : null))
    return anchored.ok ? null : `${where}的手段「${mean.what}」${anchored.problem}`
  }
  for (const block of coverage.blocks || []) {
    if (blockIds.has(block.id)) fail(errors, `${at}: 塊 ${block.id} 重複`)
    blockIds.add(block.id)
    if (ranks.has(block.rank)) fail(errors, `${at}: 塊 ${block.id} 與 ${ranks.get(block.rank)} 同一個 rank ${block.rank}(最缺的那一塊要唯一)`)
    ranks.set(block.rank, block.id)
    // 塊引文寫明出自哪一句(goal);那一句要在 goals、要合理或部分合理、沒被取代,引文逐字在那一句裡、不在它標了不量的片段裡
    for (const quote of block.quotes || []) {
      const goal = goals.get(quote.goal)
      const where = `${at}: 塊 ${block.id} 的 quotes「${quote.text}」(${quote.goal})`
      if (!goal) { fail(errors, `${where} 指的目標句不在 goals`); continue }
      if (goal.supersededBy) fail(errors, `${where}:${goal.id} 已被 ${goal.supersededBy.goal} 取代(${goal.supersededBy.date} ${goal.supersededBy.how})—— 被取代的句子不准還有塊引它,改引取代它的那一句`)
      else if (goal.verdict === '不合理') fail(errors, `${where}:${goal.id} 判不合理,不量 —— 塊不准引它`)
      if (!goal.text.includes(quote.text)) fail(errors, `${where} 不是 ${goal.id} 的逐字片段 —— 目標句逐字取自 ${goal.from},這裡只能引它的逐字片段(不改字、不意譯)`)
      else if ((goal.excluded || []).some((part) => part.text.includes(quote.text))) fail(errors, `${where} 落在 ${goal.id} 標了不量的片段裡(excluded)—— 不合理的那一段不量`)
    }
    // 組成(BL-421 (1)):這一塊要量的每一樣,逐字取自出處(規劃 / 規則的那一行,或 user 原話);每一樣要嘛有現有手段、要嘛有缺口列
    for (const component of block.components || []) {
      const where = `${at}: 塊 ${block.id} 組成 ${component.id}「${component.plain}」`
      if (components.has(component.id)) fail(errors, `${where} 的 id 與塊 ${components.get(component.id).block} 重複`)
      components.set(component.id, { block: block.id, component })
      const fromProblem = componentFromProblem(component, { files, items })
      if (fromProblem) fail(errors, `${where} ${fromProblem}`)
      for (const mean of component.means || []) { const problem = meansProblem(where, mean); if (problem) fail(errors, problem) }
      if (!component.means?.length && !component.gaps?.length) {
        fail(errors, `${where} 沒有現有手段、也沒有缺口列 —— 這一樣掉了:有在做的寫手段(檔:行),沒有的在 gaps 開一列指到接手的未結待辦,再寫進這個組成的 gaps`)
      }
      for (const gapId of component.gaps || []) if (!gapById.has(gapId)) fail(errors, `${where} 指的缺口 ${gapId} 不在 gaps`)
    }
  }
  // 每一句合理、沒被取代的目標,每一段都要有塊接(BL-421 (6) 逐句化):引那一句的塊引文 + 那一句的 frame + 部分合理標了不量的片段
  // 合起來蓋滿那一句,標點與連接詞(GOAL_CONNECTORS)除外;frame 只准是開頭到第一段塊引文之前那一段(goalFrameProblem),
  // 不符就不算它蓋到的字 —— 寫寬了照樣列出沒有塊接的段落。被取代的、不合理的不要求(出處與理由留在 goals)
  for (const goal of goals.values()) {
    if (!goalIsActive(goal)) continue
    const blockQuotes = (coverage.blocks || []).flatMap((block) => (block.quotes || []).filter((quote) => quote.goal === goal.id).map((quote) => quote.text))
    const frameProblem = goalFrameProblem(goal.text, goal.frame, blockQuotes)
    if (frameProblem) fail(errors, `${at}: ${goal.id} 的 ${frameProblem}`)
    const uncovered = uncoveredGoalText(goal.text, [frameProblem ? null : goal.frame, ...(goal.excluded || []).map((part) => part.text), ...blockQuotes])
    if (uncovered.length) fail(errors, `${at}: 目標句 ${goal.id}(${goal.from})有 ${uncovered.length} 段沒有任何一塊接:「${uncovered.join('」「')}」—— 把它併進某一塊的 quotes(逐字、寫 goal: ${goal.id}),或開一塊;合理的原話每一段都要有人量`)
  }
  // 待辦正本裡 user 原話的長期目標判定(source[].goal / nonTaskPrompts[].goal;merge-point --apply 逐則要求判):
  // 判成某一句目標(字串)→ 那一列的 from 或 alsoFrom 要列這一則;非任務的話不會是目標句的出處(要先登記進某一項的 source)
  for (const item of doc.items) {
    (item.source || []).forEach((source, index) => {
      const ids = typeof source.goal === 'string' ? [source.goal] : Array.isArray(source.goal) ? source.goal : []
      const ref = `${item.id} source[${index}]`
      for (const id of ids) {
        const goal = goals.get(id)
        if (!goal) fail(errors, `${ref}: 判成長期目標 ${id},但 ${at} 的 goals 沒有這一列`)
        else if (goal.from !== ref && !(goal.alsoFrom || []).some((entry) => entry.from === ref)) fail(errors, `${ref}: 判成長期目標 ${id},但 ${at} 那一列的 from / alsoFrom 沒有列這一則 —— 意思相同就掛進 alsoFrom,不同就另開一列寫 nearest`)
      }
    })
  }
  for (const mark of doc.nonTaskPrompts || []) {
    if (typeof mark.goal === 'string' || Array.isArray(mark.goal)) fail(errors, `nonTaskPrompts(${mark.session}「${String(mark.quote).slice(0, 30)}」): 判成長期目標 ${mark.goal},但標成非任務 —— 長期目標要登記進某一項的 source 再進 goals`)
  }
  for (const gap of coverage.gaps || []) {
    if (gapIds.has(gap.id)) fail(errors, `${at}: 缺口 ${gap.id} 重複`)
    gapIds.add(gap.id)
    if (!blockIds.has(gap.block)) fail(errors, `${at}: 缺口 ${gap.id} 的 block「${gap.block}」不是任何一塊`)
    else if (![...components.values()].some((entry) => entry.block === gap.block && (entry.component.gaps || []).includes(gap.id))) {
      fail(errors, `${at}: 缺口 ${gap.id} 沒有掛在塊 ${gap.block} 的任何一個組成上 —— 每個缺口是某一樣量不到,寫進那個組成的 gaps`)
    }
    if (!Array.isArray(gap.backlog) || !gap.backlog.length) { fail(errors, `${at}: 缺口 ${gap.id} 沒有寫待辦編號 —— 每個缺口要有一項未結待辦接手(沒有就先在正本開一項)`); continue }
    for (const id of gap.backlog) {
      if (/^BL-NEW-\d+$/.test(id)) { fail(errors, `${at}: 缺口 ${gap.id} 指向佔號 ${id} —— 還沒取號:共用檔草稿套進正本後換成正式編號`); continue }
      const item = items.get(id)
      if (!item) fail(errors, `${at}: 缺口 ${gap.id} 指向不存在的 ${id}`)
      else if (!OPEN_STATUSES.has(item.status)) fail(errors, `${at}: 缺口 ${gap.id} 指向 ${id},它已 ${item.status} —— 缺口補上了就刪掉這一列(缺口只准縮);沒補上就換成接手它的未結項`)
    }
  }
  // 新登記的待辦要對到目標(BL-421 (2);README 第 4 條):編號大於 GOAL_LINK_AFTER 的 engineering / consumer-report 項寫 goalLink;
  // 對到的組成沒有任何現有手段(= 目標缺口)時,未結項不得只記,而且要在那個組成的缺口列裡
  for (const item of doc.items) {
    const number = Number(/^BL-(\d+)$/.exec(item.id)?.[1])
    const link = item.goalLink
    if (!link) {
      if (GOAL_LINK_KINDS.has(item.kind) && number > GOAL_LINK_AFTER) fail(errors, `${item.id}: 編號大於 BL-${GOAL_LINK_AFTER} 的 ${item.kind} 項要寫 goalLink —— 它對到 ${at} 哪一塊的哪個組成({ block, component }),對不到寫 { none: 理由 }`)
      continue
    }
    if (typeof link.none === 'string') continue
    const entry = components.get(link.component)
    if (!entry || entry.block !== link.block) { fail(errors, `${item.id}: goalLink 指的 ${link.block} / ${link.component} 不在 ${at}`); continue }
    if (!OPEN_STATUSES.has(item.status) || entry.component.means?.length) continue
    if (item.valueGate === 'recordOnly') fail(errors, `${item.id}: 對到的組成 ${link.component}「${entry.component.plain}」沒有任何現有手段(= 目標缺口),不得標 recordOnly —— 改價值閘或排進版次`)
    if (!(entry.component.gaps || []).some((gapId) => gapById.get(gapId)?.backlog?.includes(item.id))) {
      fail(errors, `${item.id}: 對到的組成 ${link.component}「${entry.component.plain}」沒有任何現有手段(= 目標缺口),要進缺口表 —— 在它的缺口列(${(entry.component.gaps || []).join('、') || '還沒有,開一列'})的 backlog 加 ${item.id}`)
    }
  }
  return errors
}

const escapeCell = (value) => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ')
const STATUS_LABEL = { open: '未開始', 'in-progress': '進行中', blocked: '暫停', done: '完成', dropped: '不做' }

/**
 * 現在可以拿去問 user 的題目(README 第 9 條:決策頁只從這份出題)。
 * 只收「未結、沒卡住、user 沒明示暫緩」的 user-decision 與 AI 判定要問的 askUser;做完的、不做的、userHold 的一律不出題。
 */
export function decisionCandidates(doc) {
  return doc.items.filter(item => (item.status === 'open' || item.status === 'in-progress')
    && !item.userHold && (item.kind === 'user-decision' || item.askUser === true))
}

// 給 user 看的待辦視圖的出處摺疊段(BL-328 parts 3):檔名、指令、每項上次查證的版本(commit)只放這一段;
// 表格與最後兩行是給人讀的字,本函式寫死的部分由 userViewFixedTextProblems 擋工程字(--check)。
export const USER_VIEW_SOURCE_START = '<details><summary>出處(檔名與每一項上次查證的版本)</summary>'
export const USER_VIEW_SOURCE_END = '</details>'

export function renderUserView(doc) {
  // userHold(user 明示暫緩 / 不用管)不進表格,只在最後一行列編號 —— user 2026-12-01:「確保已經做完的或是我明示不用管的不要來擾亂」
  const held = doc.items.filter(item => item.userHold && OPEN_STATUSES.has(item.status))
  const userItems = doc.items.filter(item => USER_KINDS.has(item.kind) && OPEN_STATUSES.has(item.status) && !item.userHold)
    .sort((left, right) => left.order - right.order)
  // 一項只進一類(README 第 8 條):userHold 的只進最後一行,不算「AI 處理中」、也不算「卡在只有你能做的動作」
  // (2026-12-05 合回點 6:BL-245 engineering + blocked + userHold 曾被三處同時算到)
  const engineeringOpen = doc.items.filter(item => !USER_KINDS.has(item.kind) && OPEN_STATUSES.has(item.status) && !item.userHold)
  const askUser = engineeringOpen.filter(item => item.askUser).length
  const humanOnly = engineeringOpen.filter(item => item.status === 'blocked').length
  const done = doc.items.filter(item => item.status === 'done').length
  const dropped = doc.items.filter(item => item.status === 'dropped').length
  const rows = userItems.map((item) => {
    const latest = item.source[item.source.length - 1]
    const excerpt = latest.quote.length > 60 ? `${latest.quote.slice(0, 60)}…` : latest.quote
    const kind = item.kind === 'user-decision' ? '要你拍板' : '你交代的'
    // 查證版本(commit 編號)不放狀態欄,收進最後的出處段(BL-328 parts 3)
    const status = `${STATUS_LABEL[item.status]}${item.blockedReason ? `:${item.blockedReason}` : ''}`
    return `| ${item.order} | ${item.id} | ${kind} | ${escapeCell(item.title)} | 「${escapeCell(excerpt)}」(${latest.date}) | ${escapeCell(status)} | ${escapeCell(item.orderReason)} |`
  })
  // 出處段:同一個查證版本的項併成一句,照表格順序
  const verified = new Map()
  for (const item of userItems) verified.set(item.verifiedAt, [...(verified.get(item.verifiedAt) ?? []), item.id])
  return [
    `<!-- @generated by scripts/generators/backlog.mjs --generate from ${ITEMS_PATH}; DO NOT EDIT -->`,
    '# 待辦:給你看的那份',
    '',
    '這裡只列你交代過要做的與要你拍板的,照建議順序排;同一個根因只有一項。每次拿給你看之前先重新查證,已經解決的先改成完成。',
    '',
    '| 順序 | 編號 | 類別 | 這件事 | 你的原話(最近一則節錄) | 狀態 | 為什麼排這裡 |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    `AI 自己處理中 ${engineeringOpen.length} 項(不列明細,AI 判斷輕重後分批自動做)。其中 ${askUser} 項 AI 判定要你拍板、還沒正式問過你(題目備妥就送,問了才進上表);${humanOnly} 項卡在只有你能做的動作(需要時只問一個確切動作)。已完成 ${done} 項、不做 ${dropped} 項。`,
    ...(held.length ? ['', `你說先不用管的 ${held.length} 項(不列、不問,你提起時才拿出來):${held.map(item => item.id).join('、')}。`] : []),
    '',
    USER_VIEW_SOURCE_START,
    '',
    `- 這一頁由 \`scripts/generators/backlog.mjs --generate\` 從正本 \`${ITEMS_PATH}\` 產生,不手改;規則與錨見同資料夾 \`README.md\`。`,
    ...(verified.size ? [`- 每一項上次查證的版本(commit):${[...verified].map(([commit, ids]) => `\`${commit}\`:${ids.join('、')}`).join(';')}。`] : []),
    '',
    USER_VIEW_SOURCE_END,
    '',
  ].join('\n')
}

/**
 * 給 user 看的待辦視圖裡,本產生器寫死的字有沒有工程字(BL-328 parts 3;判定清單與檢視頁同一份 REVIEW_PAGE_JARGON)。
 * 做法:把正本裡 AI 寫的欄位(title / orderReason / blockedReason)與 user 原話換成佔位字再產生一次 —— 剩下的就是寫死的字;
 * 去掉第一行的產生記號(HTML 註解,畫面上看不到)與出處摺疊段(檔名、指令、查證版本唯一能放的地方)再判。
 * 待辦編號不判:它是每一項的名字,只出現在「編號」欄與「先不用管」那一行(前面都有中文說明)。
 * AI 寫的欄位不在這裡判(那是 AI 在正本裡寫的區塊);讀不到出處段 = 量具讀不到,照紅。
 * @param {object} doc 待辦正本
 * @param {(doc: object) => string} [render] selftest 注入弄壞的產生器
 * @returns {string[]}
 */
export function userViewFixedTextProblems(doc, render = renderUserView) {
  const placeholders = (item) => ({
    ...item,
    title: '〔AI 寫的這件事〕',
    orderReason: '〔AI 寫的排序理由〕',
    ...(item.blockedReason ? { blockedReason: '〔AI 寫的暫停理由〕' } : {}),
    ...(Array.isArray(item.source) ? { source: item.source.map(entry => ({ ...entry, quote: '〔你的原話〕' })) } : {}),
  })
  const view = render({ ...doc, items: doc.items.map(placeholders) })
  const start = view.indexOf(USER_VIEW_SOURCE_START)
  const end = start < 0 ? -1 : view.indexOf(USER_VIEW_SOURCE_END, start)
  if (start < 0 || end < 0) return [`${VIEW_PATH}:讀不到出處摺疊段(${USER_VIEW_SOURCE_START} … ${USER_VIEW_SOURCE_END})—— 檔名、指令、查證版本沒地方放,寫死的字量不到`]
  const text = `${view.slice(0, start)}\n${view.slice(end + USER_VIEW_SOURCE_END.length)}`
    .split('\n').filter(line => !line.startsWith('<!-- @generated')).join('\n')
  return REVIEW_PAGE_JARGON.filter(([, what]) => what !== '待辦編號').flatMap(([re, what]) => {
    const m = re.exec(text)
    if (!m) return []
    const around = text.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12).replace(/\s+/g, ' ').trim()
    return [`${VIEW_PATH}:產生器寫死的字有${what}「${m[0]}」(…${around}…)—— 給你看的字要白話;檔名、指令、查證版本收進最後的出處摺疊段(改 renderUserView)`]
  })
}

/**
 * 視圖最後兩行的歸類(selftest 用;給同一份正本改前 / 改後各算一次):`after` 比 `before` 多一項 userHold(原本是未結的 engineering)時,
 * 「AI 自己處理中」要少一項、「卡在只有你能做的動作」不變、編號列在「先不用管」那一行。回傳問題清單(空 = 符合)。
 */
export function userViewOneBucketProblems(before, after, heldId, render = renderUserView) {
  const counts = (doc) => {
    const view = render(doc)
    const m = view.match(/AI 自己處理中 (\d+) 項[^\n]*?;(\d+) 項卡在只有你能做的動作/)
    const heldLine = view.split('\n').find(line => line.startsWith('你說先不用管的')) ?? ''
    return m ? { engineering: Number(m[1]), humanOnly: Number(m[2]), held: heldLine.includes(heldId) } : null
  }
  const a = counts(before), b = counts(after)
  if (!a || !b) return ['視圖最後一行的格式讀不到(量具壞了)']
  const problems = []
  if (b.engineering !== a.engineering - 1) problems.push(`AI 自己處理中 ${a.engineering} → ${b.engineering}(該少 1)`)
  if (b.humanOnly !== a.humanOnly) problems.push(`卡在只有你能做的動作 ${a.humanOnly} → ${b.humanOnly}(該不變)`)
  if (!b.held) problems.push(`${heldId} 沒列在「先不用管」那一行`)
  return problems
}

function trackedFiles(root) {
  // 連「還沒 git add、沒被忽略」的新檔一起看:提交前跑 --check 就要抓得到,不能等提交後才紅(2026-11-28 規格核對必修 1)。
  const result = runClosedGit(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, maxOutputBytes: 16 * 1024 * 1024, timeoutMs: 30_000 })
  if (result.error || result.status !== 0) throw new Error(`git ls-files failed (${result.status ?? result.error?.message})`)
  return result.stdout.split('\0').filter(Boolean)
}

// 單一住處掃描會讀內容的檔:規格(.spec.md)與程式檔(CODE_EXT_RE),node_modules 除外。build graph 的 backlog 階段用同一個
// 判定宣告它的輸入(governance-build-graph.mjs 的 backlog-content-scan),暫存工作區才放得到這些檔(2026-12-15)。
export function backlogContentScanned(path) {
  if (path.startsWith('node_modules/') || path.includes('/node_modules/')) return false
  return path.endsWith('.spec.md') || CODE_EXT_RE.test(path)
}

// files:[{ path, text }],text 只在需要內容的檔才讀(呼叫端用 getter 延遲讀)。
export function scanSingleHome({ files, registry, knownIds }) {
  const errors = []
  for (const file of files) {
    const base = file.path.split('/').pop()
    if (LIST_EXT_RE.test(base) && LIST_NAME_RE.test(base.replace(LIST_EXT_RE, ''))
      && !file.path.startsWith('governance/backlog/') && !file.path.startsWith('governance/archive/')
      && !ALLOWED_LIST_FILES.has(file.path)) {
      fail(errors, `${file.path}: 檔名像待辦清單 —— 待辦只住 ${ITEMS_PATH}(歷史 reference 才進 scripts/generators/backlog.mjs 的允許清單)`)
    }
    if (!backlogContentScanned(file.path)) continue
    const isSpec = file.path.endsWith('.spec.md')
    const isCode = !isSpec
    const lines = file.text.split('\n')
    lines.forEach((line, index) => {
      const at = `${file.path}:${index + 1}`
      if (isSpec && SPEC_PENDING_RE.test(line) && !/BL-\d{3,}/.test(line)
        && !SPEC_PENDING_ALLOWLIST.some(entry => entry.path === file.path && line.includes(entry.includes))) {
        fail(errors, `${at}: 規格的「待 user 決定 / 待決 / 待定」必須帶 BL 編號(題目與狀態只住 ${ITEMS_PATH})`)
      }
      if (isCode && CODE_MARKER_RE.test(line) && !/BL-\d{3,}/.test(line)) {
        fail(errors, `${at}: 程式的 TODO / FIXME 註解必須帶 BL 編號(先在 ${ITEMS_PATH} 開一項)`)
      }
      for (const ref of line.match(BL_REF_RE) || []) {
        if (!knownIds.has(ref)) fail(errors, `${at}: 指向不存在的 ${ref}`)
      }
    })
  }
  for (const document of registry.documents) {
    if (document.status !== 'active' || !document.text) continue
    const openRows = document.text.split('\n').filter((line) => {
      if (!line.startsWith('|') || /^\|\s*-/.test(line)) return false
      const cells = line.split('|').map(cell => cell.trim()).filter(Boolean)
      return cells.length >= 2 && OPEN_ROW_STATUS_RE.test(cells[cells.length - 1])
    })
    if (openRows.length) fail(errors, `${document.path}: 登記為 active 的規劃文件含 ${openRows.length} 列未結表 —— 待辦只住 ${ITEMS_PATH},規劃文件只寫 BL 編號`)
  }
  return errors
}

function readJson(root, path) { return JSON.parse(readFileSync(resolve(root, path), 'utf8')) }

function repositorySnapshot(root) {
  const paths = trackedFiles(root)
  const files = paths
    .filter(path => !path.startsWith('node_modules/'))
    .map(path => ({
      path,
      get text() {
        // git 列出的檔讀不到 ≠ 裡面沒有待辦標記(M37):以前讀成空字串,暫存工作區少放一個檔就靜默放行(2026-12-15 規格核對必修)。
        try {
          return readFileSync(resolve(root, path), 'utf8')
        } catch (error) {
          throw new Error(`${path}: git 列出這個檔,卻讀不到(${error?.code ?? error?.message}) —— 刪掉的檔請連同刪除一起暫存;在治理重產的暫存工作區裡讀不到,代表 build graph 的 backlog 宣告漏了它`)
        }
      },
    }))
  const registryDoc = readJson(root, 'governance/planning/registry.json')
  const registry = {
    documents: registryDoc.documents.map(document => ({
      ...document,
      text: document.status === 'active' ? readFileSync(resolve(root, document.path), 'utf8') : '',
    })),
  }
  return { files, registry }
}

const fileReaders = (files) => new Map(files.map(file => [file.path, () => file.text]))

/**
 * 落地錨點的讀數(--check 印出;純函式):行號提示位移幾處(不紅;合回點由協調者 node scripts/lib/anchored-ref.mjs --fix governance/backlog/items.json 更新)。
 */
export function landedAnchorTransition(doc, files) {
  const textOf = (path) => (files.has(path) ? files.get(path)() : null)
  let moved = 0
  for (const item of doc.items) for (const row of item.quoteCoverage || []) for (const unit of row.state === 'split' ? row.parts : [row]) {
    if (unit.state !== 'landed') continue
    for (const landing of unit.landed) {
      const match = LANDING_AT_RE.exec(landing.at)
      if (!match) continue
      const anchored = verifyAnchoredRef({ path: match[1], hint: [Number(match[2]), Number(match[3] ?? match[2])], quote: landing.anchor }, textOf)
      if (anchored.ok && anchored.movedHint !== null) moved += 1
    }
  }
  return { moved }
}

export function checkRepository(root = ROOT, notes = null) {
  const doc = readJson(root, ITEMS_PATH)
  const schema = readJson(root, SCHEMA_PATH)
  const errors = validateBacklog(doc, schema)
  if (errors.length) return errors
  const { files, registry } = repositorySnapshot(root)
  errors.push(...scanSingleHome({ files, registry, knownIds: new Set(doc.items.map(item => item.id)) }))
  errors.push(...ledgerBacklogProblems(doc, readJson(root, LEDGER_REPO_PATH)))
  errors.push(...quoteCoverageProblems(doc, fileReaders(files)))
  if (notes) notes.landed = landedAnchorTransition(doc, fileReaders(files))
  let coverage = null
  try { coverage = readJson(root, GOAL_COVERAGE_PATH) } catch (error) { fail(errors, `${GOAL_COVERAGE_PATH} 讀不到:${error.message}`) }
  if (coverage) errors.push(...goalCoverageProblems({ coverage, doc, files: fileReaders(files), schema: readJson(root, GOAL_COVERAGE_SCHEMA_PATH) }))
  if (coverage) {
    const readers = fileReaders(files)
    errors.push(...ownQuoteProblems({ doc, coverage, version: currentVersionOf((path) => (readers.has(path) ? readers.get(path)() : null)) }))
  }
  let view = ''
  try { view = readFileSync(resolve(root, VIEW_PATH), 'utf8') } catch { /* 缺檔 = 過期 */ }
  if (view !== renderUserView(doc)) fail(errors, `${VIEW_PATH} 不是最新:跑 npm run governance:generate`)
  errors.push(...userViewFixedTextProblems(doc))
  return errors
}

function selftest(root = ROOT) {
  const doc = readJson(root, ITEMS_PATH)
  const schema = readJson(root, SCHEMA_PATH)
  const snapshot = repositorySnapshot(root)
  const materialized = snapshot.files.map(file => ({ path: file.path, text: (file.path.endsWith('.spec.md') || CODE_EXT_RE.test(file.path)) ? file.text : '' }))
  const knownIds = new Set(doc.items.map(item => item.id))
  const clone = () => JSON.parse(JSON.stringify(doc))
  const results = []
  // 弄壞的格只看「比原樣多出來的錯」:原樣若本來就紅,不能讓既有的錯冒充這一格抓到了。
  const baseline = new Set([
    ...validateBacklog(doc, schema),
    ...scanSingleHome({ files: materialized, registry: snapshot.registry, knownIds }),
  ])
  const expect = (label, allErrors, shouldFail) => {
    const errors = shouldFail === null ? allErrors : allErrors.filter(error => !baseline.has(error))
    const ok = shouldFail ? errors.length > 0 : errors.length === 0
    results.push(ok)
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} → ${errors.length ? `紅(${errors[0]})` : '綠'}`)
  }
  const firstOpen = (predicate) => doc.items.findIndex(item => OPEN_STATUSES.has(item.status) && predicate(item))
  expect('原樣:正本驗證', validateBacklog(doc, schema), null)
  const editedSchema = structuredClone(schema)
  editedSchema.properties.items.maxItems = 0
  expect('同一份正本，改 schema 上限立刻驗出', validateBacklog(doc, editedSchema), true)
  editedSchema.properties.items = structuredClone(schema.properties.items)
  expect('原物件還原 schema 不沿用前一次的錯誤', validateBacklog(doc, editedSchema), null)
  expect('原樣:單一住處防線', scanSingleHome({ files: materialized, registry: snapshot.registry, knownIds }), null)
  expect('原樣:視圖與正本一致', renderUserView(doc) === readFileSync(resolve(root, VIEW_PATH), 'utf8') ? [] : ['視圖過期'], null)
  let broken = clone(); delete broken.items[firstOpen(item => item.kind === 'user-directed')].source
  expect('弄壞:user-directed 拿掉原話', validateBacklog(broken, schema), true)
  broken = clone(); const doneIndex = broken.items.findIndex(item => item.status === 'done'); delete broken.items[doneIndex].doneRef
  expect('弄壞:done 拿掉 doneRef', validateBacklog(broken, schema), true)
  broken = clone(); delete broken.items[firstOpen(item => item.kind === 'engineering')].evidence
  expect('弄壞:未結項拿掉查證證據', validateBacklog(broken, schema), true)
  broken = clone(); delete broken.items[firstOpen(item => item.kind === 'engineering')].valueGate
  expect('弄壞:engineering 拿掉 valueGate', validateBacklog(broken, schema), true)
  broken = clone(); broken.items[1].id = broken.items[0].id
  expect('弄壞:id 重複', validateBacklog(broken, schema), true)
  broken = clone(); { const a = firstOpen(item => USER_KINDS.has(item.kind)); const b = doc.items.findIndex((item, index) => index > a && OPEN_STATUSES.has(item.status) && USER_KINDS.has(item.kind)); broken.items[b].source = [...broken.items[b].source, broken.items[a].source[0]] }
  expect('弄壞:同一句原話出現在兩個未結項', validateBacklog(broken, schema), true)
  // BL-1512:同一天、同字,靠出處的時刻分是不是同一次說的。[說明, 甲的 ref, 乙的 ref, 該不該紅]
  for (const [what, left, right, red] of [
    ['同一則訊息(時刻相同)', '對話 2026-12-30T01:55:49Z(整則)', '轉述,2026-12-30T01:55:49Z 的留言', true],
    ['同一則訊息,一邊多寫毫秒', '對話 2026-12-30T01:55:49Z', '對話 2026-12-30T01:55:49.120Z', true],
    ['一邊沒寫時刻(分不出)', '對話 2026-12-30T01:55:49Z', '對話(整則)', true],
    ['兩邊都沒寫時刻(照舊)', '對話(整則)', '轉述自留言', true],
    ['一邊的時刻只寫時分(當作沒寫)', '對話 2026-12-30T01:55:49Z', '對話 07:16Z 左右', true],
    ['不同時刻、不同題目', '對話 2026-12-30T01:55:49Z(回甲題)', '對話 2026-12-30T07:16:05Z(回乙題)', false],
  ]) {
    broken = clone()
    const [a, b] = broken.items.filter(item => OPEN_STATUSES.has(item.status) && item.kind === 'engineering')
    const said = '合成短句可以'
    a.source = [...(a.source ?? []), { date: '2026-12-30', quote: said, ref: left }]
    b.source = [...(b.source ?? []), { date: '2026-12-30', quote: said, ref: right }]
    expect(`${red ? '弄壞' : '對照'}:同一天同字登在兩項 —— ${what}`, validateBacklog(broken, schema).filter(message => message.includes('同一句話只能對應一項')), red)
  }
  broken = clone(); { const a = firstOpen(() => true); const b = doc.items.findIndex((item, index) => index > a && OPEN_STATUSES.has(item.status)); broken.items[b].rootCause = broken.items[a].rootCause }
  expect('弄壞:兩個未結項同一個 rootCause', validateBacklog(broken, schema), true)
  broken = clone(); { const index = firstOpen(item => item.kind === 'engineering' && !item.source); broken.items[index].kind = 'user-directed'; delete broken.items[index].valueGate; delete broken.items[index].suggestion; delete broken.items[index].askUser; broken.items[index].order = 99; broken.items[index].orderReason = '沒有原話的冒充' }
  expect('弄壞:沒有原話卻標 user-directed', validateBacklog(broken, schema), true)
  const scan = (extra, registry = snapshot.registry) => scanSingleHome({ files: [...materialized, ...extra], registry, knownIds })
  expect('弄壞:提交一份 tmp/notes/TRACKER.md', scan([{ path: 'tmp/notes/TRACKER.md', text: '' }]), true)
  expect('弄壞:提交一份 docs/MASTER-TODO.md', scan([{ path: 'docs/MASTER-TODO.md', text: '' }]), true)
  expect('弄壞:規格加一句沒帶編號的「待 user 決定」', scan([{ path: 'packages/design-system/src/components/X/x.spec.md', text: '- 鈕要不要停用,待 user 決定。' }]), true)
  expect('對照:同一句帶 BL 編號', scan([{ path: 'packages/design-system/src/components/X/x.spec.md', text: '- 鈕要不要停用,待 user 決定(BL-001)。' }]), false)
  // 夾具字串用拼接,免得本檔自己的原始碼被同一條規則掃到。
  const marker = ['//', 'TO' + 'DO'].join(' ')
  expect('弄壞:程式加註解標記沒帶編號', scan([{ path: 'packages/design-system/src/components/X/x.tsx', text: `const a = 1 ${marker}: 之後改` }]), true)
  expect('對照:註解標記帶 BL 編號', scan([{ path: 'packages/design-system/src/components/X/x.tsx', text: `const a = 1 ${marker}(BL-012): 之後改` }]), false)
  expect('弄壞:指向不存在的編號', scan([{ path: 'packages/design-system/src/components/X/x.tsx', text: `// 見 ${unusedBacklogId(doc.items)}` }]), true)
  expect('弄壞:active 規劃文件含未結表', scan([], { documents: [...snapshot.registry.documents, { path: 'governance/planning/x.md', status: 'active', text: '| id | 項目 | 狀態 |\n|---|---|---|\n| A1 | 某事 | 待做(工程) |' }] }), true)
  const staleView = renderUserView({ ...doc, items: doc.items.slice(1) })
  expect('弄壞:視圖過期(少一項)', staleView === renderUserView(doc) ? [] : ['視圖過期'], true)
  // 給 user 看的待辦視圖寫死的字(BL-328 parts 3):原樣綠;把舊版的正本路徑、狀態欄的查證 commit 放回去各紅一次並指名是哪一種;
  // 拿掉出處段 = 量具讀不到 → 紅;AI 寫的欄位帶檔名不算寫死的字(那一區由 AI 在正本寫)→ 綠
  expect('原樣:視圖寫死的字沒有工程字', userViewFixedTextProblems(doc), null)
  {
    const withPath = (d) => renderUserView(d).replace('這裡只列', `正本 \`${ITEMS_PATH}\`(規則與錨見同資料夾 \`README.md\`)。這裡只列`)
    const pathErrors = userViewFixedTextProblems(doc, withPath)
    expect('弄壞:寫死的字放回正本路徑', pathErrors.some(error => error.includes('檔案路徑')) ? pathErrors : [], true)
    const withCommit = (d) => renderUserView(d).replace(/\| (未開始|進行中|暫停) \|/, '| $1(查證 2f991b841) |')
    const commitErrors = userViewFixedTextProblems(doc, withCommit)
    expect('弄壞:狀態欄放回查證 commit', commitErrors.some(error => error.includes('commit 編號')) ? commitErrors : [], true)
    const noSource = (d) => renderUserView(d).replace(USER_VIEW_SOURCE_START, '')
    expect('弄壞:拿掉出處摺疊段(量具讀不到)', userViewFixedTextProblems(doc, noSource), true)
    const aiPath = clone(); const index = aiPath.items.findIndex(item => USER_KINDS.has(item.kind) && OPEN_STATUSES.has(item.status) && !item.userHold)
    if (index < 0) throw new Error('selftest 夾具:正本裡沒有任何未結、沒有 userHold 的 user 類項目')
    aiPath.items[index].title = `${aiPath.items[index].title}(scripts/x.mjs --flag、2f991b841)`
    expect('對照:AI 寫的欄位帶檔名不算寫死的字', userViewFixedTextProblems(aiPath), false)
  }
  // userHold(README 第 8 條):暫緩的項不得標未結待做、不得 askUser;視圖表格與決策題都不得出現它
  const heldSource = { date: '2026-12-01', quote: '先不用管', ref: 'selftest' }
  broken = clone(); { const index = firstOpen(item => item.kind === 'engineering' && item.status === 'open'); broken.items[index].userHold = heldSource }
  expect('弄壞:userHold 的項還標 open', validateBacklog(broken, schema), true)
  broken = clone(); { const index = firstOpen(item => item.kind === 'engineering' && item.status === 'open'); Object.assign(broken.items[index], { userHold: heldSource, status: 'blocked', blockedReason: 'user 暫緩', askUser: true }) }
  expect('弄壞:userHold 的項同時 askUser', validateBacklog(broken, schema), true)
  {
    // 夾具不靠「正本此刻剛好有一項開著的 user 類」(2026-12-05 全部結案或在做時 index = -1 → 整支 selftest 崩):未結(open / in-progress / blocked)且還沒 userHold 的都可以
    const held = clone(); const index = held.items.findIndex(item => USER_KINDS.has(item.kind) && !['done', 'dropped'].includes(item.status) && !item.userHold)
    if (index < 0) throw new Error('selftest 夾具:正本裡沒有任何未結、沒有 userHold 的 user 類項目')
    Object.assign(held.items[index], { userHold: heldSource, status: 'blocked', blockedReason: 'user 暫緩' })
    const heldId = held.items[index].id
    expect('對照:userHold 合法(blocked)', validateBacklog(held, schema), false)
    // 下面三格是「該綠」的回歸格:拿掉 renderUserView / decisionCandidates 裡的 userHold / status 過濾,它們就會紅
    expect('對照:userHold 的項不在視圖表格(只在最後一行列編號)', renderUserView(held).includes(`| ${heldId} |`) ? ['出現在表格'] : [], false)
    expect('對照:userHold 的項不進決策題', decisionCandidates(held).some(item => item.id === heldId) ? ['出現在決策題'] : [], false)
  }
  {
    // 一項只進一類(README 第 8 條;2026-12-05 BL-245):engineering 的項改成 userHold(blocked)→ 只進最後一行「先不用管」,
    // 「AI 自己處理中」少一項、「卡在只有你能做的動作」不變(修前兩個數字都把它算進去)
    const held = clone(); const index = firstOpen(item => item.kind === 'engineering' && item.status === 'open')
    Object.assign(held.items[index], { userHold: heldSource, status: 'blocked', blockedReason: 'user 暫緩' })
    expect('對照:engineering 的 userHold 項只進「先不用管」,不算 AI 處理中、不算卡在你能做的動作', userViewOneBucketProblems(doc, held, held.items[index].id), false)
  }
  {
    // user 說過不用管 / 已定案的根因(userHold,含 dropped)換一個編號重開 → 紅;只有那一項自己(dropped)→ 綠
    const reopened = clone(); const index = firstOpen(item => item.kind === 'engineering' && item.status === 'open'); const other = reopened.items.findIndex((item, i) => i !== index && item.kind === 'engineering' && item.status === 'open')
    Object.assign(reopened.items[index], { userHold: heldSource, status: 'dropped', droppedReason: 'user 已定案' })
    expect('對照:userHold 的項 dropped、沒有別項同根因', validateBacklog(reopened, schema), false)
    reopened.items[other].rootCause = reopened.items[index].rootCause
    expect('弄壞:user 說過不用管的根因換一個編號重開', validateBacklog(reopened, schema), true)
  }
  // user 的時機保留必須寫成 userHold(2026-12-04,BL-011 誤收):判定表(純函式)+ 真實正本上的兩面對照
  {
    const open = (over) => ({ id: 'BL-T', status: 'open', kind: 'engineering', evidence: [], ...over })
    const table = [
      ['原話「之後才會開始考慮」、沒有 userHold', open({ source: [{ date: '2026-09-05', quote: '等到目前的問題都修正完成之後才會開始考慮升級方案的進行' }] }), true],
      ['原話「還不是時機…做完再說」、沒有 userHold', open({ source: [{ date: '2026-11-17', quote: '所以現在還不是時機吧？等你把所有該做的任務都做完再說吧？' }] }), true],
      ['原話「如果還要很久就暫緩」、沒有 userHold', open({ source: [{ date: '2026-12-04', quote: '如果還要很久就暫緩' }] }), true],
      ['evidence「時機照 user 定」、沒有 userHold', open({ evidence: ['重核:時機照 user 定(其他任務都做完之後),目前未開工'] }), true],
      ['同一句原話、有 userHold(blocked)', open({ status: 'blocked', userHold: { date: '2026-12-04', quote: '就暫緩', ref: 'x' }, source: [{ date: '2026-11-17', quote: '現在還不是時機吧' }] }), false],
      ['保留之後 user 說「可以開始做了」', open({ source: [{ date: '2026-11-17', quote: '現在還不是時機吧' }, { date: '2026-12-05', quote: '可以開始做了' }] }), false],
      ['保留之後 user 說「順便開始表格的那個待辦」(2026-12-13 BL-011 實際原話)', open({ source: [{ date: '2026-11-17', quote: '現在還不是時機吧' }, { date: '2026-12-13', quote: '可以照這個順序然後順便開始表格的那個待辦（升級研究）' }] }), false],
      ['「可以開始」在保留之前(之後又保留)', open({ source: [{ date: '2026-11-01', quote: '可以開始' }, { date: '2026-11-17', quote: '現在還不是時機吧' }] }), true],
      ['只有 suggestion 寫 AI 的條件「有產品要用時再做」', open({ suggestion: '有產品要用徽章時再做', source: [{ date: '2026-11-20', quote: '徽章要支援數字' }] }), false],
      ['已做完的項(done)不判', open({ status: 'done', source: [{ date: '2026-11-17', quote: '現在還不是時機吧' }] }), false],
      ['「再說一次」不是時機保留', open({ source: [{ date: '2026-11-20', quote: '你再說一次這個按鈕為什麼是藍的' }] }), false],
    ]
    for (const [label, item, want] of table) {
      const got = Boolean(timingHoldWithoutUserHold(item))
      results.push(got === want)
      console.log(`${got === want ? 'PASS' : 'FAIL'}  時機保留判定表:${label} → ${got ? '紅' : '綠'}(應${want ? '紅' : '綠'})`)
    }
    // 真實正本:找原話 / evidence 有時機保留的未結項(BL-011),拿掉 userHold 與 user 說開始的原話 → 紅且點名它;帶上 userHold(現行正本有就用原本那份)→ 綠。
    // 說開始的原話一起拿掉:user 放行後(2026-12-13 BL-011)正本裡就沒有「保留中」的樣本了,不拿掉這個對照組會永遠找不到樣本
    const withoutStart = (item) => ({ ...item, userHold: undefined, source: (item.source || []).filter(source => !USER_START_QUOTE_RE.test(source.quote) || USER_TIMING_HOLD_QUOTE_RE.test(source.quote)) })
    const probe = doc.items.find(item => OPEN_STATUSES.has(item.status) && timingHoldWithoutUserHold(withoutStart(item)))
    if (!probe) { results.push(false); console.log('FAIL  時機保留真實對照:正本裡找不到原話寫了時機保留的未結項(儀器失效:沒有樣本)') } else {
      const named = (errors) => errors.filter(error => error.startsWith(`${probe.id}: `) && error.includes('userHold 欄位'))
      const unheld = clone(); { const target = unheld.items.find(item => item.id === probe.id); delete target.userHold; target.source = withoutStart(target).source }
      const held = clone(); Object.assign(held.items.find(item => item.id === probe.id), {
        status: 'blocked', blockedReason: probe.blockedReason ?? 'user 說開始才開始(對照組)',
        userHold: probe.userHold ?? { date: '2026-12-04', quote: '如果還要很久就暫緩', ref: '對照組' },
      })
      const redErrors = named(validateBacklog(unheld, schema))
      const greenErrors = named(validateBacklog(held, schema))
      results.push(redErrors.length === 1, greenErrors.length === 0)
      console.log(`${redErrors.length === 1 ? 'PASS' : 'FAIL'}  弄壞:${probe.id} 拿掉 userHold → ${redErrors.length ? `紅(${redErrors[0].slice(0, 90)}…)` : '綠'}`)
      console.log(`${greenErrors.length === 0 ? 'PASS' : 'FAIL'}  對照:${probe.id} 帶 userHold → ${greenErrors.length ? '紅' : '綠'}`)
    }
  }
  expect('對照:做完 / 不做的項不進決策題', decisionCandidates(doc).some(item => !OPEN_STATUSES.has(item.status)) ? ['做完的進了決策題'] : [], false)
  // README 第 10 條:做完的對到帳本(ledgerBacklogProblems)。帳本與正本都從真實檔複製後各弄壞一處。
  {
    const ledger = readJson(root, LEDGER_REPO_PATH)
    const cloneLedger = () => JSON.parse(JSON.stringify(ledger))
    const base = ledgerBacklogProblems(doc, ledger)
    const delta = errors => errors.filter(error => !base.includes(error))
    expect('原樣:正本 done 項 ↔ 帳本 backlog', base, null)
    const newest = ledgerSections(ledger).at(-1)[0]
    // 拿掉某一項在帳本裡的每一筆登記(條目 / 勘誤 / noVisibleChange 的 backlog;空了就整筆拿掉)
    const strip = (target, id) => {
      for (const section of Object.values(target.releases)) {
        for (const kind of ['changes', 'added', 'updated', 'errata', 'noVisibleChange']) {
          if (!Array.isArray(section[kind])) continue
          section[kind] = section[kind].flatMap((entry) => {
            if (!entry.backlog?.includes(id)) return [entry]
            const rest = entry.backlog.filter(x => x !== id)
            if (rest.length) return [{ ...entry, backlog: rest }]
            if (kind === 'errata' || kind === 'noVisibleChange') return []
            const { backlog: _dropped, ...without } = entry
            return [without]
          })
        }
      }
      return target
    }
    const olderDone = doc.items.find(item => item.status === 'done' && VERSION_REF.test(item.doneRef ?? '') && compareVersions(item.doneRef, newest) < 0)
    const olderEntry = Object.values(ledger.releases[olderDone.doneRef]).flatMap(list => Array.isArray(list) ? list : []).find(entry => typeof entry.id === 'string')
    expect(`弄壞:${olderDone.id}(done ${olderDone.doneRef})在帳本的登記全拿掉`, delta(ledgerBacklogProblems(doc, strip(cloneLedger(), olderDone.id))), true)
    {
      const fixed = strip(cloneLedger(), olderDone.id); fixed.releases[newest].errata = [...(fixed.releases[newest].errata ?? []), { supersedes: olderEntry.id, backlog: [olderDone.id] }]
      expect('對照:同一項改用最新一節的勘誤補登', delta(ledgerBacklogProblems(doc, fixed)), false)
    }
    {
      const quiet = strip(cloneLedger(), olderDone.id); quiet.releases[newest].noVisibleChange = [...(quiet.releases[newest].noVisibleChange ?? []), { backlog: [olderDone.id], reason: '對照組。' }]
      expect('對照:同一項改用最新一節 noVisibleChange 補登', delta(ledgerBacklogProblems(doc, quiet)), false)
    }
    {
      const earlier = ledgerSections(ledger).map(([v]) => v).filter(v => compareVersions(v, olderDone.doneRef) < 0).at(-1)
      const tooEarly = strip(cloneLedger(), olderDone.id); tooEarly.releases[earlier].noVisibleChange = [...(tooEarly.releases[earlier].noVisibleChange ?? []), { backlog: [olderDone.id], reason: '對照組。' }]
      expect('弄壞:noVisibleChange 寫在比 doneRef 舊的節', delta(ledgerBacklogProblems(doc, tooEarly)), true)
    }
    {
      const wrongVersion = cloneLedger(); const other = Object.entries(wrongVersion.releases).find(([v, s]) => v !== olderDone.doneRef && (s.updated ?? []).length)
      other[1].updated[0] = { ...other[1].updated[0], backlog: [...new Set([...(other[1].updated[0].backlog ?? []), olderDone.id])] }
      expect('弄壞:條目寫在跟 doneRef 不同的版本', delta(ledgerBacklogProblems(doc, wrongVersion)), true)
    }
    const openItem = doc.items.find(item => OPEN_STATUSES.has(item.status))
    const withOpen = cloneLedger(); withOpen.releases[newest].noVisibleChange = [...(withOpen.releases[newest].noVisibleChange ?? []), { backlog: [openItem.id], reason: '對照組。' }]
    expect('弄壞:帳本寫到未結項(做一部分)', delta(ledgerBacklogProblems(doc, withOpen)), true)
    const missingId = unusedBacklogId(doc.items)
    const withMissing = cloneLedger(); withMissing.releases[newest].noVisibleChange = [...(withMissing.releases[newest].noVisibleChange ?? []), { backlog: [missingId], reason: '對照組。' }]
    expect('弄壞:帳本寫到不存在的編號', delta(ledgerBacklogProblems(doc, withMissing)).filter(error => error.includes(`不存在的 ${missingId}`)), true)
    {
      const reopened = clone(); const item = reopened.items.find(x => x.id === olderDone.id); Object.assign(item, { status: 'open', verifiedAt: 'c706cbf7' }); delete item.doneRef
      expect('弄壞:帳本登記解掉的項在正本改回未結', delta(ledgerBacklogProblems(reopened, ledger)), true)
    }
  }
  // README 第 11 條:原話逐句覆蓋(BL-314)。切句判定表 + 合成正本兩面對照 + 真實正本兩面對照。
  {
    const splitTable = [
      ['兩個全形問號', '還有多少是類似情況？寫了一段期間會跑但沒人觸法根本就不跑？', ['還有多少是類似情況？', '寫了一段期間會跑但沒人觸法根本就不跑？']],
      ['半形句點不斷(版號)', '版號 0.1.0-beta.161 要做完。', ['版號 0.1.0-beta.161 要做完。']],
      ['半形問號、驚嘆號都斷', '要SSOT? 對! 好。', ['要SSOT?', '對!', '好。']],
      ['右引號併進前一句', '「確保這些嗎？」這題是否也要放在CI?', ['「確保這些嗎？」', '這題是否也要放在CI?']],
      ['連續句末符號算同一句', '真的嗎？！那就做', ['真的嗎？！', '那就做']],
      ['⏎(原訊息換行)斷', '先列進待辦⏎真的要我看的才給我看', ['先列進待辦', '真的要我看的才給我看']],
      ['逗號與空白不斷', '永遠符合目標 這些應該包括所有infra對吧，是嗎', ['永遠符合目標 這些應該包括所有infra對吧，是嗎']],
      ['只有刪節號的片段併進前一句(逐字含中間空白)', '…追上最新版本的 ag grid吧? …', ['…追上最新版本的 ag grid吧? …']],
    ]
    for (const [label, quote, want] of splitTable) {
      const got = splitSentences(quote)
      // 逐字:每一句都是原話的子字串,而且接起來只少了空白與段落分隔符(沒有丟字、沒有換字)
      const ok = JSON.stringify(got) === JSON.stringify(want) && got.every(sentence => quote.includes(sentence))
        && got.join('').replace(/\s/g, '') === quote.replace(/[\s⏎\u2029]/g, '')
      results.push(ok)
      console.log(`${ok ? 'PASS' : 'FAIL'}  切句判定表:${label} → ${JSON.stringify(got)}`)
    }
    // 合成編號用組字串拼(寫死會被本檔自己的單一住處防線當成「指向不存在的待辦」)
    const fakeId = (n) => ['BL', n].join('-')
    const files = new Map([['docs/rule.md', () => '第一行\n規則:每一句都要有落地處\n第三行'], ['docs/dup.md', () => '規則:重複句\n規則:重複句\n']])
    const quote = '第一句要做。第二句也要做？「第三句」嗎？」接著⏎換行後一句'
    const reviewed = { verdict: '做到', by: 'selftest(合成)' }
    const landedRows = splitSentences(quote).map(sentence => ({ source: 0, sentence, state: 'landed', landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }], review: reviewed }))
    const userItem = (over) => ({ id: fakeId('900'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-900', status: 'done', doneRef: COVERAGE_FROM_VERSION, order: 900, orderReason: '合成夾具', source: [{ date: '2026-12-07', quote, ref: 'selftest' }], quoteCoverage: landedRows, ...over })
    const other = { id: fakeId('901'), oldIds: [], title: '合成去處', kind: 'engineering', rootCause: 'selftest-root-901', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具' }
    const dropped = { id: fakeId('902'), oldIds: [], title: '合成已不做', kind: 'engineering', rootCause: 'selftest-root-902', status: 'dropped', droppedReason: '合成夾具', valueGate: 'recordOnly', suggestion: '合成夾具' }
    const covered = (item) => quoteCoverageProblems({ items: [item, other, dropped] }, files)
    const rowsWith = (index, over) => landedRows.map((row, i) => (i === index ? { ...over(row) } : row))
    expect('對照:做完、每一句都落地且核對「做到」', covered(userItem({})), false)
    expect('對照:合成項過得了 schema', validateBacklog({ ...doc, items: [...doc.items, userItem({})] }, schema).filter(error => error.includes('/items/')), false)
    expect('弄壞:少列一句', covered(userItem({ quoteCoverage: landedRows.slice(0, -1) })), true)
    expect('弄壞:兩句併成一列', covered(userItem({ quoteCoverage: [{ ...landedRows[0], sentence: landedRows[0].sentence + landedRows[1].sentence }, ...landedRows.slice(2)] })), true)
    expect('弄壞:句子換一個字', covered(userItem({ quoteCoverage: rowsWith(1, row => ({ ...row, sentence: row.sentence.replace('也', '都') })) })), true)
    expect('弄壞:原話新增一則、表沒跟上', covered(userItem({ source: [{ date: '2026-12-07', quote, ref: 'selftest' }, { date: '2026-12-08', quote: '再加一句。', ref: 'selftest' }] })), true)
    expect('弄壞:落地處的檔不存在(或在 tmp/ 交接夾)', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'tmp/notes/brief.md:2', anchor: '每一句都要有落地處' }] })) })), true)
    expect('弄壞:錨點不在落地檔裡', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:2', anchor: '規則被改掉了' }] })) })), true)
    // 錨點是句子、行號只是提示(scripts/lib/anchored-ref.mjs 唯一定位法):提示偏了不紅;句子多處 → 紅(不分新舊列;舊列過渡 BL-546 已收)
    expect('對照:落地行號提示超出檔案、句子在 → 不紅(提示不比;合回點 anchored-ref.mjs --fix 更新提示)', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:40', anchor: '每一句都要有落地處' }] })) })), false)
    const dupRows = rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/dup.md:1', anchor: '重複句' }] }))
    const oldDated = userItem({ quoteCoverage: dupRows })
    expect('弄壞:錨點在落地檔出現兩次 → 紅(不論原話登記日;BL-546 收掉舊錨點過渡)', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files).filter(error => error.includes('出現 2 次')), true)
    expect('弄壞:原話登記日早、錨點多處 → 照樣紅', quoteCoverageProblems({ items: [userItem({ source: [{ date: '2026-12-01', quote, ref: 'selftest' }], quoteCoverage: dupRows }), other, dropped] }, files).filter(error => error.includes('出現 2 次')), true)
    expect('讀數:只數行號提示位移(多處不再另算過渡)', JSON.stringify(landedAnchorTransition({ items: [oldDated] }, files)) === JSON.stringify({ moved: 0 }) ? [] : ['讀數不對'], false)
    expect('弄壞:做完的項有一句「未落地」', covered(userItem({ quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'open', review: reviewed })) })), true)
    expect('弄壞:做完的項有一句「待合回」', covered(userItem({ quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'pending-merge', planned: ['scripts/x.mjs'], review: reviewed })) })), true)
    // 待合回寫 since(G-27)、未落地指名接手(BL-720 (2))—— 兩條規則上線後的合格寫法;缺哪一個各自紅的格在下面 G-27 / BL-720 段
    expect('對照:進行中的項有「未落地」與「待合回」', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'pending-merge', planned: ['scripts/x.mjs'], since: '0.1.0-beta.168' })).map((row, i) => (i === 3 ? { source: row.source, sentence: row.sentence, state: 'open', reason: `接手 ${fakeId('900')}(本項)` } : row)) })), false)
    expect('弄壞:進行中的項「已落地」那列錨點對不上(已落地的部分必齊)', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:2', anchor: '不存在的錨點' }] })) })), true)
    expect('弄壞:做完的項有一句沒有核對判定', covered(userItem({ quoteCoverage: rowsWith(1, ({ review: _review, ...row }) => row) })), true)
    expect('弄壞:做完的項有一句核對判定「漏做」', covered(userItem({ quoteCoverage: rowsWith(1, row => ({ ...row, review: { verdict: '漏做', by: 'selftest' } })) })), true)
    const outOfScope = (to) => rowsWith(4, row => ({ source: row.source, sentence: row.sentence, state: 'out-of-scope', to, reason: '這一句屬另一個根因', review: reviewed }))
    expect('對照:不在本項範圍、去處存在', covered(userItem({ quoteCoverage: outOfScope(fakeId('901')) })), false)
    expect('弄壞:去處編號不存在', covered(userItem({ quoteCoverage: outOfScope(fakeId('999')) })), true)
    expect('弄壞:去處已 dropped', covered(userItem({ quoteCoverage: outOfScope(fakeId('902')) })), true)
    expect('弄壞:去處是自己', covered(userItem({ quoteCoverage: outOfScope(fakeId('900')) })), true)
    const bare = (over) => { const { quoteCoverage: _rows, ...item } = userItem(over); return item }
    expect('弄壞:未結的 user 類項沒有表', covered(bare({ status: 'open', doneRef: undefined })), true)
    expect(`弄壞:${COVERAGE_FROM_VERSION} 做完的 user 類項沒有表`, covered(bare({})), true)
    expect('對照:更早版本做完的歷史項沒有表', covered(bare({ doneRef: '0.1.0-beta.160' })), false)
    expect('弄壞:doneRef 是 commit、不在歷史名單、沒有表', covered(bare({ doneRef: 'abcdef1' })), true)
    expect('對照:doneRef 是 commit 的歷史項(HISTORICAL_COMMIT_DONE)沒有表', covered(bare({ id: [...HISTORICAL_COMMIT_DONE.keys()][0], doneRef: 'abcdef1' })), false)
    expect('弄壞:AI 收掉(dropped、沒有 userHold)的 user 類項沒有表', covered(bare({ status: 'dropped', doneRef: undefined, droppedReason: '合成夾具' })), true)
    expect('對照:user 說不做(dropped + userHold)的項沒有表', covered(bare({ status: 'dropped', doneRef: undefined, droppedReason: '合成夾具', userHold: { date: '2026-12-07', quote: '不用做', ref: 'selftest' } })), false)
    expect('弄壞:schema —「已落地」卻沒有落地處', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: rowsWith(0, ({ landed: _landed, ...row }) => row) })] }, schema), true)
    // 分段(split):一句裡有好幾個要求,各段各自落地 / 寫去處;段要逐字、照順序,段與段之間只准剩標點與空白
    const landedPart = (text) => ({ text, state: 'landed', landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }] })
    const awayPart = (text, to = fakeId('901')) => ({ text, state: 'out-of-scope', to, reason: '這一段屬另一個根因' })
    const splitRow = (parts, over = {}) => rowsWith(1, row => ({ source: row.source, sentence: row.sentence, state: 'split', parts, review: reviewed, ...over }))
    expect('對照:一句分兩段,一段落地、一段寫明去處', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')]) })), false)
    expect('對照:分段的列過得了 schema', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')]) })] }, schema).filter(error => error.includes('/items/')), false)
    expect('弄壞:分段漏了一段要求(段與段之間剩下字)', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('做')]) })), true)
    expect('弄壞:分段換了一個字', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('都要做')]) })), true)
    expect('弄壞:分段順序顛倒', covered(userItem({ quoteCoverage: splitRow([awayPart('也要做'), landedPart('第二句')]) })), true)
    expect('弄壞:分段的去處不存在', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做', fakeId('999'))]) })), true)
    expect('弄壞:做完的項有一段「待合回」', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), { text: '也要做', state: 'pending-merge', planned: ['scripts/x.mjs'] }]) })), true)
    expect('對照:進行中的項有一段「待合回」', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: splitRow([landedPart('第二句'), { text: '也要做', state: 'pending-merge', planned: ['scripts/x.mjs'], since: '0.1.0-beta.168' }]) })), false)
    expect('弄壞:schema — 分段的列又寫了整句的落地處', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')], { landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }] }) })] }, schema), true)
    // 覆蓋表理由逐字引原話(BL-314 規格核對 M2):2026-12-15 之後登記的原話,那幾列的 reason(split 每一段)要有一段「…」逐字在 source[n];舊列不追溯
    const fragOf = (sentence) => /[^「」\s]{2,}/.exec(sentence)[0]
    const quoted = landedRows.map(row => ({ ...row, reason: `照「${fragOf(row.sentence)}」做到` }))
    const fresh = (over) => userItem({ source: [{ date: '2026-12-16', quote, ref: 'selftest' }], ...over })
    expect('對照:12-15 之後登記的原話,每列理由引一段逐字原話', covered(fresh({ quoteCoverage: quoted })), false)
    expect('弄壞:12-15 之後登記的原話,列沒寫理由', covered(fresh({})), true)
    expect('弄壞:理由引的「」換一個字', covered(fresh({ quoteCoverage: quoted.map((row, i) => (i === 1 ? { ...row, reason: '照「第二句都要做」做到' } : row)) })), true)
    expect('弄壞:理由只引 AI 的摘要', covered(fresh({ quoteCoverage: quoted.map((row, i) => (i === 0 ? { ...row, reason: '照「每一句都落地」做到' } : row)) })), true)
    expect('對照:12-15 當天(含)以前登記的原話,列沒寫理由不追溯', covered(userItem({ source: [{ date: '2026-12-15', quote, ref: 'selftest' }] })), false)
    const freshSplit = (parts) => fresh({ quoteCoverage: quoted.map((row, i) => (i === 1 ? { source: row.source, sentence: row.sentence, state: 'split', parts, review: reviewed } : row)) })
    expect('對照:split 每一段的理由都引逐字原話', covered(freshSplit([{ ...landedPart('第二句'), reason: '「第二句」已落地' }, { ...awayPart('也要做'), reason: '「也要做」屬另一個根因' }])), false)
    expect('弄壞:split 有一段的理由沒引原話', covered(freshSplit([{ ...landedPart('第二句'), reason: '「第二句」已落地' }, { ...awayPart('也要做'), reason: '屬另一個根因' }])), true)
    // ── G-02(BL-314):帶原話的工程 / 下游回報項也要逐句表;已結的不追溯 ──
    const files168 = new Map([...files, [PACKAGE_JSON_PATH, () => '{ "version": "0.1.0-beta.168" }']])
    const engQuote = '這一句是工程項上的原話。'
    // 夾具的原話登記日在 QUOTE_RULES_LANDED 之後(規則上線後才登記 = 這一版就擋);分兩段生效的對照另寫在 G-27 之後
    const engItem = (over = {}) => ({ ...other, id: fakeId('903'), rootCause: 'selftest-root-903', source: [{ date: '2026-12-20', quote: engQuote, ref: 'session 93f21afb 夾具' }], ...over })
    const engRow = (reason, over = {}) => [{ source: 0, sentence: engQuote, state: 'open', reason, ...over }]
    const engCovered = (item, fileMap = files168) => quoteCoverageProblems({ items: [item, other, dropped] }, fileMap)
    expect('弄壞:工程項帶原話、未結、沒有逐句表(G-02)', engCovered(engItem()), true)
    expect('弄壞:下游回報項帶原話、未結、沒有逐句表(G-02)', engCovered(engItem({ kind: 'consumer-report' })), true)
    expect('對照:工程項帶原話、表裡未落地列指名本項接', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:接手 ${fakeId('903')}(本項)`) })), false)
    expect('對照:工程項沒有原話 → 不用表', engCovered({ ...other }), false)
    expect('對照:這一版(含)以前做完的工程項沒表 → 不追溯', engCovered(engItem({ status: 'done', doneRef: '0.1.0-beta.168' })), false)
    expect('弄壞:0.1.0-beta.169 起做完的工程項沒表', engCovered(engItem({ status: 'done', doneRef: COVERAGE_SOURCED_FROM_VERSION })), true)
    expect('弄壞:做完的工程項有表,列沒有核對判定「做到」(有表的照驗)', engCovered(engItem({ status: 'done', doneRef: '0.1.0-beta.168', quoteCoverage: [{ source: 0, sentence: engQuote, state: 'landed', landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }], reason: `「${engQuote}」已落地` }] })), true)
    expect('對照:工程項覆蓋表(--scaffold)產得出逐字句子', scaffoldCoverage(engItem()).length === 1 && scaffoldCoverage(engItem())[0].sentence === engQuote ? [] : ['scaffold 沒產出'], false)
    expect('對照:工程項 --brief 印逐句覆蓋表', renderBrief(engItem()).includes('| 1 | source[0] | 這一句是工程項上的原話。') ? [] : ['brief 沒印表'], false)
    // ── BL-720 (2):未落地列要指名接手(判法 = schedule-deferral.mjs coverageTakerProblems)──
    expect('弄壞:未落地列只寫「核對時再找」(沒有接手)', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:核對時再找`) })), true)
    expect('弄壞:未落地列寫「之後開項」(沒有接手)', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:之後開項`) })), true)
    expect('弄壞:未落地列的接手已 dropped', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:接手 ${fakeId('902')}`) })), true)
    expect('對照:未落地列接手另一項(該做、未結)', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:接手 ${fakeId('901')}`) })), false)
    expect('對照:未落地列接手這一版的包', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:pkg/b168-quote 接`) })), false)
    expect('弄壞:未落地列接手過去那一版的包', engCovered(engItem({ quoteCoverage: engRow(`「${engQuote}」:pkg/b167-quote 接`) })), true)
    expect('對照:user 叫暫緩的項(userHold)未落地列不判接手', engCovered(engItem({ kind: 'user-directed', valueGate: undefined, suggestion: undefined, order: 903, orderReason: '合成夾具', userHold: { date: '2026-12-01', quote: '這個先不用做', ref: 'selftest' }, quoteCoverage: engRow(`「${engQuote}」:暫緩中`) })), false)
    // ── G-27(BL-314):待合回不得跨過發布點 ──
    const pendingRow = (over) => engRow(`「${engQuote}」:合回後改落地`, { state: 'pending-merge', planned: ['docs/rule.md'], reason: `「${engQuote}」:pkg/b168-quote 做,合回後改落地`, ...over })
    expect('弄壞:待合回沒寫 since', engCovered(engItem({ quoteCoverage: pendingRow({}) })), true)
    expect('弄壞:待合回從 0.1.0-beta.167 起,這一版 0.1.0-beta.168(跨過發布點)', engCovered(engItem({ quoteCoverage: pendingRow({ since: '0.1.0-beta.167' }) })), true)
    expect('對照:待合回從這一版起', engCovered(engItem({ quoteCoverage: pendingRow({ since: '0.1.0-beta.168' }) })), false)
    expect('對照:讀不到這一版(files 沒有 package.json)→ 逾期不判(量不到,不是通過;--check 的 files 一定有)', engCovered(engItem({ quoteCoverage: pendingRow({ since: '0.1.0-beta.167' }) }), files), false)
    expect('對照:做完的項不准有待合回(既有 closed 規則照舊)', engCovered(engItem({ status: 'done', doneRef: '0.1.0-beta.168', quoteCoverage: pendingRow({ since: '0.1.0-beta.168' }) })), true)
    expect('對照:since 過得了 schema、只准跟著待合回', validateBacklog({ ...doc, items: [...doc.items, engItem({ quoteCoverage: pendingRow({ since: '0.1.0-beta.168' }) })] }, schema).filter(error => error.includes('/items/')), false)
    expect('弄壞:未落地列寫 since(schema 擋)', validateBacklog({ ...doc, items: [...doc.items, engItem({ quoteCoverage: engRow(`「${engQuote}」:接手 ${fakeId('901')}`, { since: '0.1.0-beta.168' }) })] }, schema).filter(error => error.includes('/items/')), true)
    expect('弄壞:since 不是版號(schema 擋;逾期比較才不會讀不出)', validateBacklog({ ...doc, items: [...doc.items, engItem({ quoteCoverage: pendingRow({ since: '下一版' }) })] }, schema).filter(error => error.includes('/items/')), true)
    // ── 分兩段生效(QUOTE_RULES_LANDED / COVERAGE_SOURCED_FROM_VERSION):規則上線當天(含)以前登記的,這一版不擋、169 起照擋 ──
    const files169 = new Map([...files, [PACKAGE_JSON_PATH, () => `{ "version": "${COVERAGE_SOURCED_FROM_VERSION}" }`]])
    const oldSource = [{ date: QUOTE_RULES_LANDED, quote: engQuote, ref: 'session 93f21afb 夾具' }]
    expect('對照(分段):規則上線當天(含)以前登記的原話、工程項沒表 → 這一版不擋(草稿補)', engCovered(engItem({ source: oldSource })), false)
    expect('弄壞(分段):同一項到 169 → 照擋', engCovered(engItem({ source: oldSource }), files169), true)
    expect('弄壞(分段):舊項補了一則規則上線後的原話 → 這一版就擋', engCovered(engItem({ source: [...oldSource, { date: '2026-12-20', quote: '新的一句。', ref: 'session 93f21afb 夾具' }] })), true)
    const oldTaker = engItem({ source: oldSource, quoteCoverage: engRow(`「${engQuote}」:核對時再找`) })
    expect('對照(分段):舊原話的未落地列沒人接 → 這一版不擋(排程閘全量列)', engCovered(oldTaker), false)
    expect('弄壞(分段):舊原話的未落地列沒人接 → 169 照擋', engCovered(oldTaker, files169).filter(error => error.includes('沒有指名接手')), true)
    const oldPending = engItem({ source: oldSource, quoteCoverage: pendingRow({}) })
    expect('對照(分段):舊原話的待合回沒寫 since → 這一版不擋', engCovered(oldPending), false)
    expect('弄壞(分段):舊原話的待合回沒寫 since → 169 照擋', engCovered(oldPending, files169).filter(error => error.includes('since')), true)
    // ── G-28(BL-314):user 追問 —— 機器預判、AI 確認 ──
    const followDoc = (over, extra = {}) => ({ items: [engItem({ source: [{ date: '2026-12-20', quote: '為何要我講才有？', ref: 'session 93f21afb 夾具' }], ...over }), other], ...extra })
    expect('弄壞:收到那天的原話像追問、未結、沒確認', followupProblems(followDoc({})), true)
    expect('對照:AI 確認是追問(evidence 整條 FOLLOWUP_MARKER)', followupProblems(followDoc({ evidence: ['合成夾具', FOLLOWUP_MARKER] })), false)
    expect('對照:AI 確認不是追問(NOT_FOLLOWUP_PREFIX + 理由)', followupProblems(followDoc({ evidence: [`${NOT_FOLLOWUP_PREFIX}問的是進度,本項是 AI 先開的`] })), false)
    const oldFollow = { items: [engItem({ source: [{ date: QUOTE_RULES_LANDED, quote: '為何要我講才有？', ref: 'session 93f21afb 夾具' }] }), other] }
    expect('對照(分段):規則上線當天(含)以前收到的追問、沒確認 → 這一版不擋', followupProblems(oldFollow, { version: '0.1.0-beta.168' }), false)
    expect('弄壞(分段):同一項到 169 → 照擋', followupProblems(oldFollow, { version: COVERAGE_SOURCED_FROM_VERSION }), true)
    expect('弄壞(分段):非任務標記在規則上線後、指名舊項 → 這一版就擋', followupProblems({ ...oldFollow, nonTaskPrompts: [{ session: '93f21afb', at: '2026-12-20T01:00:00Z', quote: '你確定有照規範嗎？root cause?', reason: `${fakeId('903')} 接`, goal: false }] }, { version: '0.1.0-beta.168' }), true)
    // 放哪一層:quoteCoverageProblems 收它(--check 與合回工具看得到),validateBacklog 不收(--generate 不因舊資料沒補判而擋)
    expect('對照:追問預判跟著 quoteCoverageProblems(合回工具 / --check 看得到)', quoteCoverageProblems(followDoc({ quoteCoverage: engRow(`「為何要我講才有」:接手 ${fakeId('900')}(本項)`, { sentence: '為何要我講才有？' }) }), files168).filter(error => error.includes('句型像 user 追問')), true)
    expect('對照:validateBacklog 不收追問預判(--generate 不擋)', validateBacklog({ ...doc, items: [...doc.items, followDoc({}).items[0]] }, schema).filter(error => error.includes('句型像 user 追問')), false)
    expect('弄壞:寫了「不是追問」但沒寫理由', followupProblems(followDoc({ evidence: [`${NOT_FOLLOWUP_PREFIX}無`] })), true)
    expect('弄壞:標記寫在敘述裡(不是整條)不算確認', followupProblems(followDoc({ evidence: [`2026-12-19:${FOLLOWUP_MARKER} 之後補`] })), true)
    expect('弄壞:非任務標記句型像追問、理由指名本項,本項沒確認', followupProblems({ items: [engItem({ source: [{ date: '2026-12-19', quote: '請把這個列進待辦', ref: 'session 93f21afb 夾具' }] }), other], nonTaskPrompts: [{ session: '93f21afb', quote: '你確定有照規範嗎？root cause?', reason: `根因記在 ${fakeId('903')}`, goal: false }] }), true)
    expect('對照:原話句型不像追問 → 不用確認', followupProblems({ items: [engItem({ source: [{ date: '2026-12-19', quote: '請把這個列進待辦', ref: 'session 93f21afb 夾具' }] }), other] }), false)
    // 理由沒指名任何一項的非任務標記(G-28 後半,M3 修正輪):確認寫在某一項 evidence、指名是哪一則
    const plainItem = engItem({ source: [{ date: '2026-12-19', quote: '請把這個列進待辦', ref: 'session 93f21afb 夾具' }] })
    const unnamed = (evidence, mark = {}) => ({ items: [{ ...plainItem, evidence: ['合成夾具', ...evidence] }, other], nonTaskPrompts: [{ session: '93f21afb', at: '2026-12-20T02:00:00Z', quote: '應該不用我再耳提面命了吧？', reason: '重申既有目標,不新增任務', goal: false, ...mark }] })
    expect('弄壞:非任務標記句型像追問、理由沒指名任何一項、沒有任何一項確認', followupProblems(unnamed([])).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('對照:某一項 evidence「不是」並指名 nonTaskPrompts[0]', followupProblems(unnamed([`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[0] 重申 G1,沒有新發現`])), false)
    expect('對照:某一項 evidence「是」並指名 nonTaskPrompts[0](寫查出什麼)', followupProblems(unnamed([`${FOLLOWUP_MARKER}:nonTaskPrompts[0] 查出排程漏洞,落在 ${fakeId('903')}`])), false)
    expect('弄壞:確認指名的是別一則(nonTaskPrompts[1])', followupProblems(unnamed([`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[1] 重申 G1,沒有新發現`])).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('弄壞:確認只寫指名、沒寫理由', followupProblems(unnamed([`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[0]`])).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('弄壞:指名寫在敘述裡(不是確認的前綴開頭)不算', followupProblems(unnamed([`2026-12-20 協調者:nonTaskPrompts[0] 不是追問,重申 G1`])).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('弄壞:標記的確認不算寫它那一項自己的確認(那一項收到那天的原話像追問)', followupProblems({ ...unnamed([`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[0] 重申 G1,沒有新發現`]), items: [{ ...engItem({ source: [{ date: '2026-12-20', quote: '為何要我講才有？', ref: 'session 93f21afb 夾具' }] }), evidence: [`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[0] 重申 G1,沒有新發現`] }, other] }).filter(error => error.startsWith(`${fakeId('903')}:`)), true)
    expect('弄壞:理由裡順帶提到這一則(不是緊接前綴的指名)不算確認它', followupProblems(unnamed([`${NOT_FOLLOWUP_PREFIX}nonTaskPrompts[1] 問進度;主因見 nonTaskPrompts[0]`])).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('對照:一條連寫兩則(nonTaskPrompts[1]、nonTaskPrompts[0])都算確認', followupProblems(unnamed([`${FOLLOWUP_MARKER}:nonTaskPrompts[1]、nonTaskPrompts[0] 同一主題的糾正,根因由既有規則管`])), false)
    expect('對照:項自己的「不是」理由裡提到某一則標記,仍算那一項自己的確認', followupProblems(followDoc({ evidence: [`${NOT_FOLLOWUP_PREFIX}問的是進度,同 nonTaskPrompts[3] 那則`] })), false)
    expect('對照:理由指名了項的標記走那一項的確認,不另要指名標記', followupProblems(unnamed([FOLLOWUP_MARKER], { reason: `根因記在 ${fakeId('903')}` })), false)
    expect('對照:標記句型不像追問 → 不用確認', followupProblems(unnamed([], { quote: '叫 tt 看我佇列訊息' })), false)
    expect('對照(分段):標記在規則上線當天(含)以前(或沒寫 at)、沒確認 → 這一版不擋', followupProblems(unnamed([], { at: undefined }), { version: '0.1.0-beta.168' }), false)
    expect('弄壞(分段):同一則到 169 → 照擋', followupProblems(unnamed([], { at: undefined }), { version: COVERAGE_SOURCED_FROM_VERSION }).filter(error => error.startsWith('nonTaskPrompts[0]:')), true)
    expect('對照:這一版(含)以前做完的不追溯', followupProblems(followDoc({ status: 'done', doneRef: '0.1.0-beta.168' })), false)
    expect('弄壞:0.1.0-beta.169 起做完的也要確認', followupProblems(followDoc({ status: 'done', doneRef: COVERAGE_SOURCED_FROM_VERSION })), true)
    {
      // 標記字串兩處同值(defense-health.mjs 的讀者數它;讀者改 import user-prompt-quotes.mjs 之前,這一格守兩份不分家)
      const healthText = readFileSync(resolve(root, 'scripts/lib/defense-health.mjs'), 'utf8')
      const healthMarker = /export const USER_FOLLOWUP_MARKER = '([^']+)'/.exec(healthText)?.[1]
      expect(`對照:追問標記與 defense-health.mjs 同值(${healthMarker ?? '讀不到'})`, healthMarker === FOLLOWUP_MARKER ? [] : [`defense-health.mjs USER_FOLLOWUP_MARKER「${healthMarker}」≠ ${FOLLOWUP_MARKER}`], false)
    }
    // ── G-28(BL-314):原話出處照實 ──
    const provDoc = (ref, date = '2026-12-20') => ({ items: [engItem({ source: [{ date, quote: engQuote, ref }] })] })
    expect('弄壞:新登記的原話 ref 看不出出處', sourceProvenanceProblems(provDoc('selftest')), true)
    expect('對照:本機 session 編號', sourceProvenanceProblems(provDoc('session 93f21afb 2026-12-19 user 訊息')), false)
    expect('對照:寫明轉述', sourceProvenanceProblems(provDoc('workspace session 轉述擁有者的要求')), false)
    expect('對照:雲端 session', sourceProvenanceProblems(provDoc('session_01S6d91L8yQgCXxpwMuz54dF 2026-12-19 回報')), false)
    expect('對照:寫明下游資料', sourceProvenanceProblems(provDoc('workspace 回報(下游資料,非 user 原話)')), false)
    expect('對照:規則上線當天(含)以前登記的不追溯', sourceProvenanceProblems(provDoc('selftest', QUOTE_RULES_LANDED)), false)
    expect('對照:轉述 + 本機 session 編號 → 判轉述(那個 session 收到的是轉進來的訊息)', sourceProvenance('cross-session 訊息轉述,收在 session 4bd070fa') === 'relayed' ? [] : ['沒判成轉述'], false)
    expect('對照:轉述的原話 --brief 照實印「未逐字驗」', renderBrief(engItem({ source: [{ date: '2026-12-19', quote: engQuote, ref: '產品 session 轉述擁有者要求' }] })).includes('未逐字驗') ? [] : ['brief 沒標轉述'], false)
    // 真實正本:拿掉某一項的最後一列 → 紅且點名它;做完的項把一列的核對判定拿掉 → 紅
    const repoFiles = fileReaders(snapshot.files)
    const realBase = quoteCoverageProblems(doc, repoFiles)
    expect('原樣:原話逐句覆蓋(真實正本)', realBase, null)
    const probe = doc.items.find(item => coverageRequirement(item) !== 'none' && item.quoteCoverage?.length)
    const closedProbe = doc.items.find(item => coverageRequirement(item) === 'closed' && item.quoteCoverage?.length)
    if (!probe || !closedProbe) { results.push(false); console.log('FAIL  原話逐句覆蓋真實對照:正本裡找不到有表的 user 類項(儀器失效:沒有樣本)') } else {
      const cut = clone(); cut.items.find(item => item.id === probe.id).quoteCoverage.pop()
      const cutErrors = quoteCoverageProblems(cut, repoFiles).filter(error => !realBase.includes(error))
      results.push(cutErrors.some(error => error.startsWith(`${probe.id}: `)))
      console.log(`${cutErrors.length ? 'PASS' : 'FAIL'}  弄壞:${probe.id} 拿掉最後一列 → ${cutErrors.length ? `紅(${cutErrors[0].slice(0, 80)}…)` : '綠'}`)
      const unreviewed = clone(); delete unreviewed.items.find(item => item.id === closedProbe.id).quoteCoverage[0].review
      const unreviewedErrors = quoteCoverageProblems(unreviewed, repoFiles).filter(error => !realBase.includes(error))
      results.push(unreviewedErrors.some(error => error.startsWith(`${closedProbe.id}: `)))
      console.log(`${unreviewedErrors.length ? 'PASS' : 'FAIL'}  弄壞:${closedProbe.id}(${closedProbe.status})第 1 列拿掉核對判定 → ${unreviewedErrors.length ? '紅' : '綠'}`)
    }
  }
  // 目標缺口表(BL-341 規劃 2.0「檢查」四格):原樣的錯當底(例:佔號還沒取號),每一格只看比原樣多出來的錯
  {
    const coverage = readJson(root, GOAL_COVERAGE_PATH)
    const goalSchema = readJson(root, GOAL_COVERAGE_SCHEMA_PATH)
    const repoFiles = fileReaders(snapshot.files)
    const judge = (table) => goalCoverageProblems({ coverage: table, doc, files: repoFiles, schema: goalSchema })
    const goalBase = judge(coverage)
    const goalDelta = (table) => judge(table).filter(error => !goalBase.includes(error))
    const cloneCoverage = () => JSON.parse(JSON.stringify(coverage))
    const only = (errors, needle) => errors.filter(error => error.includes(needle))
    const broken = cloneCoverage()
    broken.blocks[0].quotes[0].text = `${broken.blocks[0].quotes[0].text.slice(0, -1)}囗`
    expect(`弄壞:目標缺口表塊「${coverage.blocks[0].id}」的原話片段換一個字`, goalDelta(broken), true)
    const doneItem = doc.items.find(item => item.status === 'done')
    const toDone = cloneCoverage(); toDone.gaps[0].backlog = [doneItem.id]
    expect(`弄壞:缺口 ${coverage.gaps[0].id} 指向已做完的 ${doneItem.id}`, goalDelta(toDone), true)
    const bare = cloneCoverage(); delete bare.gaps[0].backlog
    expect(`弄壞:缺口 ${coverage.gaps[0].id} 沒寫待辦`, goalDelta(bare), true)
    const withMeans = (table) => table.blocks.flatMap(block => block.components).find(component => component.means?.length)
    const farLine = cloneCoverage(); withMeans(farLine).means[0].ref = `${withMeans(farLine).means[0].ref.split(':')[0]}:999999`
    expect('弄壞:現有手段的行號超出檔案', goalDelta(farLine), true)
    // 手段的引用 = 錨點(anchored-ref.mjs):句子在且唯一 → 綠(提示偏了也綠);句子不在 / 多處 → 紅;表裡有一條錨點後,純 檔:行 → 紅(過渡自己關)
    const allMeans = (table) => table.blocks.flatMap(block => block.components || []).flatMap(component => component.means || [])
    // @cite-fixture:行號故意偏(提示偏了仍綠的對照),不是真引用
    const readmeAnchor = 'governance/backlog/README.md:9 「待辦正本(整個 repo 唯一住處)」'
    const anchoredAll = cloneCoverage(); for (const mean of allMeans(anchoredAll)) mean.ref = readmeAnchor
    expect('對照:手段全部寫成錨點(句子在、唯一,行號提示偏了)', goalDelta(anchoredAll), false)
    const anchorGone = cloneCoverage(); for (const mean of allMeans(anchorGone)) mean.ref = readmeAnchor
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md 「待辦正本不存在的一句囗」'
    expect('弄壞:手段的錨點句子不在檔裡', goalDelta(anchorGone).filter(error => error.includes('句子不在')), true)
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md 「待辦」'
    expect('弄壞:手段的錨點句子在檔裡不只一處', goalDelta(anchorGone).filter(error => error.includes('出現')), true)
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md:1'
    expect('弄壞:表裡已有錨點引用,另一條還是純 檔:行', goalDelta(anchorGone).filter(error => error.includes('沒有錨點句子')), true)
    // 還原:同一份弄壞的表把四處改回原樣 → 沒有比原樣多出來的錯(判定只看內容、不記狀態)
    broken.blocks[0].quotes[0].text = coverage.blocks[0].quotes[0].text
    broken.gaps[0].backlog = [...coverage.gaps[0].backlog]
    withMeans(broken).means[0].ref = withMeans(coverage).means[0].ref
    expect('還原:四處改回原樣', goalDelta(broken), false)
    // BL-421 (1) 組成:拿掉「長久不變肥」的「檢查」組成的手段與缺口 → 紅(指名那一樣掉了);補回 → 綠
    const checksOf = (table) => table.blocks.find(block => block.id === 'sustainable')?.components.find(component => component.id === 'sus-checks')
    if (!checksOf(coverage)) expect('找不到 sustainable / sus-checks 組成(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const dropped = cloneCoverage(); delete checksOf(dropped).means; delete checksOf(dropped).gaps
      expect('弄壞:長久不變肥的「檢查」組成拿掉手段與缺口', only(goalDelta(dropped), '組成 sus-checks'), true)
      if (checksOf(coverage).means) checksOf(dropped).means = JSON.parse(JSON.stringify(checksOf(coverage).means))
      if (checksOf(coverage).gaps) checksOf(dropped).gaps = [...checksOf(coverage).gaps]
      expect('還原:「檢查」組成補回手段與缺口', goalDelta(dropped), false)
    }
    const misquote = cloneCoverage(); withMeans(misquote).quote = `${withMeans(misquote).quote}囗`
    expect('弄壞:組成的 quote 不在它出處的檔裡', only(goalDelta(misquote), '不在'), true)
    // 出處的行號只是提示:句子唯一 → 行號偏了也綠;同一句在檔裡好幾處 → 行號要對,偏了就紅
    const readme = 'governance/backlog/README.md'
    const readmeLines = repoFiles.get(readme)().split('\n')
    const fromTable = (quote, line) => { const table = cloneCoverage(); Object.assign(withMeans(table), { quote, from: `${readme}:${line}` }); return goalDelta(table) }
    const single = '待辦正本(整個 repo 唯一住處)'
    const singleLine = readmeLines.findIndex(row => row.includes(single)) + 1
    const twice = readmeLines.findIndex(row => row.includes('待辦')) + 1
    const without = readmeLines.findIndex(row => !row.includes('待辦')) + 1
    expect('對照:出處的行號偏了、句子在檔裡只有一處', fromTable(single, singleLine + 1), false)
    expect('對照:同一句有好幾處、行號指得到', fromTable('待辦', twice), false)
    expect('弄壞:同一句有好幾處、行號又沒指到', only(fromTable('待辦', without), '定位不到'), true)
    expect('弄壞:引文跟原文只差一個空白', only(fromTable(single.replace('(', ' ('), singleLine), '只差空白'), true)
    // BL-421 (6) 原話覆蓋(逐句):拿掉 speed 塊某一句的「如期」→ 紅、點名那一句且列出「如期」;補回 → 綠(受測物 = 真實資料裡接「如期」的那一句)
    const speedGoalId = coverage.blocks.flatMap(block => block.quotes || []).find(quote => quote.text === '如期')?.goal
    const isSpeed = (quote) => quote.goal === speedGoalId && quote.text === '如期'
    const speedOf = (table) => table.blocks.find(block => (block.quotes || []).some(isSpeed))
    const firstGoal = (coverage.goals || []).find(goal => goal.id === speedGoalId)
    const firstIndex = (coverage.goals || []).indexOf(firstGoal)
    if (!speedOf(coverage) || !firstGoal) expect('沒有任何一塊接「如期」(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const speedId = speedOf(coverage).id
      const uncovered = cloneCoverage(); const speedBlock = uncovered.blocks.find(block => block.id === speedId)
      speedBlock.quotes = speedBlock.quotes.filter(quote => !isSpeed(quote))
      expect(`弄壞:拿掉 ${speedGoalId}「如期」那一段 → 點名 ${speedGoalId}、列出沒蓋到的「如期」`, only(only(goalDelta(uncovered), `目標句 ${speedGoalId}(`), '「如期」'), true)
      speedBlock.quotes = JSON.parse(JSON.stringify(speedOf(coverage).quotes))
      expect('還原:補回「如期」', goalDelta(uncovered), false)
      // frame 只准開頭到第一段塊引文之前(goalFrameProblem):放寬成整句不得蓋掉沒有塊接的段落
      const sentence = firstGoal.text
      if (!firstGoal.frame || !sentence.startsWith(firstGoal.frame) || sentence === firstGoal.frame) expect(`${speedGoalId} 的 text / frame 讀不到(對照組的受測物不在)`, ['缺受測物'], false)
      else {
        const widened = cloneCoverage(); widened.goals[firstIndex].frame = sentence
        expect(`弄壞:${speedGoalId} frame 放寬成整句 → 紅(點名 frame)`, only(goalDelta(widened), `${speedGoalId} 的 frame`), true)
        widened.blocks.find(block => block.id === speedId).quotes = speedBlock.quotes.filter(quote => !isSpeed(quote))
        expect('弄壞:frame 整句、同時拿掉「如期」→ 仍列出「如期」', only(goalDelta(widened), '「如期」'), true)
        const longer = cloneCoverage(); longer.goals[firstIndex].frame = sentence.slice(0, firstGoal.frame.length + 1)
        expect('弄壞:frame 多吃第一段塊引文的一個字 → 紅', only(goalDelta(longer), `${speedGoalId} 的 frame`), true)
        widened.goals[firstIndex].frame = firstGoal.frame; widened.blocks.find(block => block.id === speedId).quotes = JSON.parse(JSON.stringify(speedOf(coverage).quotes))
        expect('還原:frame 與「如期」改回原樣', goalDelta(widened), false)
      }
    }
    // goals 逐句(2026-12-15 user「確保最佳實務且目標囊括我所有原話的目標，如果我原話合理的話」):每一句合理的原話都要被塊接住,
    // 拿掉一句的覆蓋 → 紅且點名那一句;補回 → 綠。受測物 = 第一句以外、有塊引文的現行目標句(真實資料,不合成)
    const active = (coverage.goals || []).filter(goal => goalIsActive(goal) && goal.id !== speedGoalId)
    const quotedOf = (table, id) => table.blocks.flatMap(block => (block.quotes || []).filter(quote => quote.goal === id))
    const probe = active.find(goal => goal.id !== coverage.goals[0].id && quotedOf(coverage, goal.id).length)
    if (!probe) expect('找不到「如期」那一句以外有塊引文的現行目標句(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const dropOne = cloneCoverage()
      for (const block of dropOne.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      expect(`弄壞:拿掉 ${probe.id} 的所有塊引文 → 紅且點名 ${probe.id}`, only(goalDelta(dropOne), `目標句 ${probe.id}(`), true)
      for (const [index, block] of dropOne.blocks.entries()) block.quotes = JSON.parse(JSON.stringify(coverage.blocks[index].quotes))
      expect(`還原:${probe.id} 的塊引文補回`, goalDelta(dropOne), false)
      // 塊引文寫錯出自哪一句(引到別一句沒有的字)→ 紅
      const probeQuote = quotedOf(coverage, probe.id)[0].text
      const other = (coverage.goals || []).find(goal => goalIsActive(goal) && goal.id !== probe.id && !goal.text.includes(probeQuote))
      const wrongGoal = cloneCoverage(); quotedOf(wrongGoal, probe.id)[0].goal = other.id
      expect(`弄壞:${probe.id} 的塊引文改標出自 ${other.id}(${other.id} 沒有那段字)`, only(goalDelta(wrongGoal), `不是 ${other.id} 的逐字片段`), true)
      // 依據寫錨點(anchored-ref.mjs):只寫 檔:行 → 紅;句子不在 → 紅;行號提示偏了 → 綠
      const basisWith = (ref) => { const table = cloneCoverage(); table.goals.find(goal => goal.id === probe.id).basis = [ref]; return table }
      expect(`弄壞:${probe.id} 的依據只寫 檔:行`, only(goalDelta(basisWith('governance/backlog/README.md:1')), '只寫 檔:行'), true)
      expect(`弄壞:${probe.id} 的依據錨點句子不在檔裡`, only(goalDelta(basisWith('governance/backlog/README.md 「待辦正本不存在的一句囗」')), '句子不在'), true)
      // @cite-fixture:行號故意偏(提示偏了仍綠的對照),不是真引用
      expect(`對照:${probe.id} 的依據寫錨點、行號提示偏了`, goalDelta(basisWith('governance/backlog/README.md:9 「待辦正本(整個 repo 唯一住處)」')), false)
      expect('弄壞:塊引文指到不存在的目標句', only(goalDelta((() => { const table = cloneCoverage(); quotedOf(table, probe.id)[0].goal = 'G999'; return table })()), '不在 goals'), true)
      // 不合理要寫理由(理由空白 → 紅;寫了 → 不合理的句子不必塊接,但塊也不准引它)
      const unreasonable = cloneCoverage(); const row = unreasonable.goals.find(goal => goal.id === probe.id)
      row.verdict = '不合理'; delete row.scope; delete row.excluded; row.reason = '    ' // 四個空白:過得了 schema 的 minLength 4,擋它的是逐列判定的 trim
      for (const block of unreasonable.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      expect(`弄壞:${probe.id} 判不合理、理由空白 → 紅`, only(goalDelta(unreasonable), '沒寫理由'), true)
      row.reason = '合成:這一句判不合理的理由'
      expect(`對照:${probe.id} 判不合理、寫了理由 → 不要求塊接、留在 goals`, goalDelta(unreasonable), false)
      for (const [index, block] of unreasonable.blocks.entries()) block.quotes = JSON.parse(JSON.stringify(coverage.blocks[index].quotes))
      expect(`弄壞:${probe.id} 判不合理,塊還引它 → 紅`, only(goalDelta(unreasonable), '判不合理,不量'), true)
      // 不重複:第一列以外沒寫最接近的既有句 → 紅;nearest 指到排在後面的列 → 紅;同一句開兩列 → 紅
      const noNearest = cloneCoverage(); delete noNearest.goals.find(goal => goal.id === probe.id).nearest
      expect(`弄壞:${probe.id} 沒寫最接近的既有句(nearest)`, only(goalDelta(noNearest), `目標句 ${probe.id} 沒寫最接近的既有句`), true)
      const forward = cloneCoverage(); forward.goals.find(goal => goal.id === probe.id).nearest.goal = forward.goals.at(-1).id === probe.id ? probe.id : forward.goals.at(-1).id
      expect(`弄壞:${probe.id} 的 nearest 指到排在它後面的列(或自己)`, only(goalDelta(forward), '要是排在它前面的某一列'), true)
      const dup = cloneCoverage(); const twin = JSON.parse(JSON.stringify(dup.goals.find(goal => goal.id === probe.id)))
      twin.id = 'G999'; twin.nearest = { goal: probe.id, diff: '合成:同一句' }; delete twin.supersededBy; dup.goals.push(twin)
      expect(`弄壞:${probe.id} 同一句開兩列 → 紅(要併成一列)`, only(goalDelta(dup), '有同一句'), true)
      // 取代不刪:被取代的句子不必塊接;塊還引被取代的句子 → 紅;取代日期對不上 → 紅
      const replaced = cloneCoverage(); const old = replaced.goals.find(goal => goal.id === probe.id)
      const newer = replaced.goals.find(goal => goal.id !== probe.id && goalIsActive(goal) && goal.id !== speedGoalId)
      const newerDate = (/^(BL-\d+) source\[(\d+)\]$/.exec(newer.from) || []).slice(1)
      const dateOf = newerDate.length ? doc.items.find(item => item.id === newerDate[0])?.source?.[Number(newerDate[1])]?.date : null
      old.supersededBy = { goal: newer.id, date: dateOf ?? '2026-12-15', how: '收窄' }
      expect(`弄壞:${probe.id} 已被 ${newer.id} 取代、塊還引它 → 紅`, only(goalDelta(replaced), '已被'), true)
      for (const block of replaced.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      const replacedErrors = goalDelta(replaced).filter(error => !error.includes('比它') )
      expect(`對照:${probe.id} 被取代、塊不再引它 → 不要求塊接(出處留在 goals)`, replacedErrors, false)
      if (dateOf) {
        old.supersededBy.date = '2000-01-01'
        expect(`弄壞:取代日期不是 ${newer.id} 那句原話的日期 → 紅`, only(goalDelta(replaced), '的日期'), true)
      }
      const looped = cloneCoverage(); const loopA = looped.goals.find(goal => goal.id === probe.id); const loopB = looped.goals.find(goal => goal.id === newer.id)
      loopA.supersededBy = { goal: newer.id, date: '2026-12-15', how: '推翻' }; loopB.supersededBy = { goal: probe.id, date: '2026-12-15', how: '推翻' }
      expect('弄壞:兩句互相取代(繞圈)→ 紅', only(goalDelta(looped), '繞圈'), true)
    }
    // 現行資料本身:被取代的每一列都沒有塊引它(0 列也成立 —— 0.1.0-beta.167 G18 改判部分合理後沒有被取代的列;規則本身由上面合成的
    // 「已被取代、塊還引它 → 紅」與對照組驗,不靠真實資料剛好有樣本)
    const realSuperseded = (coverage.goals || []).filter(goal => goal.supersededBy)
    expect(`原樣:真實 goals 被取代的列(${realSuperseded.length} 列)沒有塊引它`, realSuperseded.filter(goal => quotedOf(coverage, goal.id).length).map(goal => `${goal.id} 還有塊引它`), false)
    // 部分合理:沒寫合理範圍 → 紅
    const partial = (coverage.goals || []).find(goal => goal.verdict === '部分合理')
    if (!partial) expect('找不到部分合理的目標句(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const noScope = cloneCoverage(); delete noScope.goals.find(goal => goal.id === partial.id).scope
      expect(`弄壞:${partial.id} 判部分合理、沒寫合理範圍 → 紅`, only(goalDelta(noScope), '沒寫合理的範圍'), true)
    }
    // 每則原話的長期目標判定(source[].goal):判成某句卻沒掛進那一列的出處 → 紅;掛進 alsoFrom → 綠
    const judgedDoc = JSON.parse(JSON.stringify(doc))
    const stray = judgedDoc.items.find(item => item.source?.length && !(coverage.goals || []).some(goal => goal.from === `${item.id} source[0]` || (goal.alsoFrom || []).some(entry => entry.from === `${item.id} source[0]`)))
    stray.source[0].goal = coverage.goals[0].id
    const judgedErrors = (table) => goalCoverageProblems({ coverage: table, doc: judgedDoc, files: repoFiles, schema: goalSchema }).filter(error => !goalBase.includes(error))
    expect(`弄壞:${stray.id} source[0] 判成 ${coverage.goals[0].id}、那一列的出處沒列它 → 紅`, only(judgedErrors(coverage), `${stray.id} source[0]: 判成長期目標`), true)
    const listedGoal = cloneCoverage(); listedGoal.goals[0].alsoFrom = [...(listedGoal.goals[0].alsoFrom || []), { from: `${stray.id} source[0]`, text: stray.source[0].quote.slice(0, 8), same: '合成' }]
    expect(`還原:${stray.id} source[0] 掛進 ${coverage.goals[0].id} 的 alsoFrom`, judgedErrors(listedGoal).filter(error => error.includes('判成長期目標')), false)
    // BL-421 (2) 新待辦對到目標:合成一項編號大於 GOAL_LINK_AFTER 的 engineering(編號用組字串拼,理由同下方)
    const gapless = coverage.blocks.flatMap(block => block.components.map(component => ({ block: block.id, component }))).find(entry => !entry.component.means?.length)
    if (!gapless) expect('找不到沒有手段的組成(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const synthId = unusedBacklogId(doc.items)
      const withItem = (extra) => ({ ...doc, items: [...doc.items, { id: synthId, kind: 'engineering', status: 'open', valueGate: '③', title: '合成', ...extra }] })
      const judgeWith = (table, document) => goalCoverageProblems({ coverage: table, doc: document, files: repoFiles, schema: goalSchema }).filter(error => !goalBase.includes(error) && error.startsWith(`${synthId}: `))
      expect('弄壞:新登記的 engineering 項沒寫 goalLink', judgeWith(coverage, withItem({})), true)
      expect('對照:寫 goalLink { none: 理由 }', judgeWith(coverage, withItem({ goalLink: { none: '合成:對不到任何一塊' } })), false)
      const link = { block: gapless.block, component: gapless.component.id }
      expect(`弄壞:對到沒手段的組成 ${link.component} 卻標只記`, only(judgeWith(coverage, withItem({ goalLink: link, valueGate: 'recordOnly' })), 'recordOnly'), true)
      expect(`弄壞:對到沒手段的組成 ${link.component} 卻不在缺口表`, only(judgeWith(coverage, withItem({ goalLink: link })), '要進缺口表'), true)
      const listed = cloneCoverage(); const gapId = gapless.component.gaps[0]; listed.gaps.find(gap => gap.id === gapId).backlog.push(synthId)
      expect(`還原:合成項寫進缺口 ${gapId}、價值閘 ③`, judgeWith(listed, withItem({ goalLink: link })), false)
    }
  }
  // README 第 4 條「標 ③ 要有這一項自己的 user 原話」(BL-782 (2)):合成項兩面 + 真實正本兩面
  {
    const fakeId = (n) => ['BL', n].join('-')
    const goalText = '請務必確保任務完成後所有目標都會達標'
    const cov = { goals: [{ id: 'G1', from: `${fakeId('940')} source[0]`, text: goalText, alsoFrom: [{ from: `${fakeId('941')} source[0]`, text: '另一句長期目標也要一起達標', same: 'selftest' }] }] }
    const goalHolder = { id: fakeId('940'), oldIds: [], title: '合成目標出處', kind: 'user-directed', rootCause: 'selftest-root-940', status: 'open', order: 940, orderReason: '排 0.1.0-beta.168', source: [{ date: '2026-12-19', quote: goalText, ref: 'selftest', goal: 'G1' }] }
    const specific = { id: fakeId('942'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-942', status: 'open', order: 942, orderReason: '排 0.1.0-beta.168', source: [{ date: '2026-12-19', quote: '表格捲動不要比標竿慢', ref: 'selftest', goal: false }, { date: '2026-12-19', quote: '另一句長期目標也要一起達標', ref: 'selftest', goal: 'G1' }],
      quoteCoverage: [{ source: 0, sentence: '表格捲動不要比標竿慢', state: 'open', reason: `「表格捲動不要比標竿慢」:接手 ${fakeId('950')}` }, { source: 1, sentence: '另一句長期目標也要一起達標', state: 'open', reason: `「另一句長期目標也要一起達標」:接手 ${fakeId('951')}` }] }
    const eng = (id, over = {}) => ({ id: fakeId(id), oldIds: [], title: '合成工程項', kind: 'engineering', rootCause: `selftest-root-${id}`, status: 'open', valueGate: '③', suggestion: '合成夾具', orderReason: `排 0.1.0-beta.168(③:user「${goalText}」)`, ...over })
    const own = (items, opts = {}) => ownQuoteProblems({ doc: { items: [goalHolder, specific, ...items] }, coverage: cov, version: '0.1.0-beta.168', ...opts })
    expect('弄壞:③ 只在 orderReason 引目標句、沒有 source(BL-782 錨例的形狀)', own([eng('943')]), true)
    expect('對照:③ 自己的 source 有一則 user 針對這一項的原話', own([eng('943', { source: [{ date: '2026-12-20', quote: '這個閘要先修好再發版', ref: 'selftest' }] })]), false)
    expect('弄壞:③ 的 source 是目標句的抄本(那一列的 from / alsoFrom 沒指到這一則)', own([eng('943', { source: [{ date: '2026-12-20', quote: goalText, ref: 'selftest' }] })]), true)
    expect('對照:目標句的出處那一項自己(from 指到它)不算抄本', own([], { all: true }).filter((e) => e.startsWith(`${fakeId('940')}: `)), false)
    expect('對照:③ 沒有 source,但 user 項的逐句覆蓋表點名本項接手一句不是目標句的原話', own([eng('950')]), false)
    expect('弄壞:③ 沒有 source,點名本項的那一列原話是收進 goals 的長期目標(G<n>)', own([eng('951')]), true)
    // 直接測原話、轉交及分段，避免把只在理由中提及的編號當成目的地。
    const assigned = (quote, row = {}, id = '952') => {
      const holder = { ...specific, id: fakeId('949'), source: [{ quote }], quoteCoverage: [
        { source: 0, sentence: quote, state: 'open', reason: '接手 ' + fakeId('952'), ...row },
      ] }
      return own([holder, eng(id)]).filter(error => error.startsWith(fakeId(id) + ':'))
    }
    const request = '請先驗證鍵盤移動後焦點的位置'
    expect('弄壞:未標記的目標原句不能授權另一項', assigned(goalText), true)
    expect('弄壞:未標記的同義來源仍是目標', assigned(cov.goals[0].alsoFrom[0].text), true)
    const parts = [{ text: goalText, reason: '接手 ' + fakeId('952') }, { text: request, reason: '接手 ' + fakeId('953') }]
    const split = { state: 'split', parts }
    expect('弄壞:混合交辦中的目標段不能充當個別要求', assigned(goalText + request, split), true)
    expect('對照:混合交辦中的特定要求仍能轉交', assigned(goalText + request, split, '953'), false)
    const transfer = { state: 'out-of-scope', to: fakeId('953'), reason: '參照 ' + fakeId('952') }
    expect('弄壞:理由提及其他待辦也只轉交給指定項', assigned(request, transfer), true)
    expect('對照:保留明確指定的接手項', assigned(request, transfer, '953'), false)
    expect('弄壞:user 類的 source 每一則都是別項登記的目標句抄本', own([{ ...goalHolder, id: fakeId('945'), rootCause: 'selftest-root-945', source: [{ date: '2026-12-20', quote: goalText, ref: 'selftest' }] }]), true)
    expect('對照:recordOnly 沒有 source 不判', own([eng('943', { valueGate: 'recordOnly', orderReason: '排 0.1.0-beta.169' })]), false)
    expect('對照:已結的 ③ 不判', own([eng('943', { status: 'done', doneRef: '0.1.0-beta.168' })]), false)
    expect('對照:上線前就有的編號(≤ BL-796)這一版不擋(分兩段生效)', own([eng('700')]), false)
    expect('弄壞:上線前就有的編號,0.1.0-beta.169 起照擋', own([eng('700')], { version: '0.1.0-beta.169' }), true)
    expect('弄壞:上線前就有的編號,合回工具傳 all 照擋(只擋套用後才冒出的)', own([eng('700')], { all: true }), true)
    // 真實正本(同「時機保留對照組」的寫法):在複本上拿一筆真實未結的工程 / 下游回報項,自己造出違規(改成 ③、拿掉 source)→ 紅並點名;
    // 同一筆補上這一項自己的原話 → 綠。不依賴正本當下剛好有沒有原話的 ③(重判清乾淨之後這個對照組照樣有樣本)
    const realCov = readJson(root, GOAL_COVERAGE_PATH)
    const madeDirty = (id) => { const copy = clone(); const target = copy.items.find((item) => item.id === id); target.valueGate = '③'; delete target.source; return copy }
    const namedIn = (d, id) => ownQuoteProblems({ doc: d, coverage: realCov, all: true }).filter((e) => e.startsWith(`${id}: `))
    const candidates = doc.items.filter((item) => OPEN_STATUSES.has(item.status) && ['engineering', 'consumer-report'].includes(item.kind)).slice(0, 20)
    const realHit = candidates.find((item) => namedIn(madeDirty(item.id), item.id).length > 0)
    if (!realHit) { results.push(false); console.log('FAIL  標 ③ 要有原話真實對照:正本前 20 筆未結的工程 / 下游回報項改成 ③、拿掉 source 都沒紅(儀器失效:沒有樣本)') } else {
      expect(`弄壞:真實正本 ${realHit.id} 在複本上改成 ③、拿掉 source → 合回工具全擋並點名該項`, namedIn(madeDirty(realHit.id), realHit.id), true)
      const fixed = madeDirty(realHit.id); fixed.items.find((item) => item.id === realHit.id).source = [{ date: '2026-12-20', quote: 'selftest 這一項 user 自己說過的一句話', ref: 'selftest' }]
      expect(`對照:同一項(${realHit.id})補上這一項自己的原話 → 那一項不再紅`, namedIn(fixed, realHit.id), false)
    }
  }
  // 只記錄的項不准做完、標 ① 要寫在哪裡看得到:從真實正本拿一筆做完的工程項改成新編號,走 validateBacklog(--check 與合回工具同一支)
  {
    const sample = doc.items.filter((item) => item.kind === 'engineering' && item.status === 'done' && idNumber(item.id) <= TRIAGE_DONE_AFTER_ID).at(-1)
    const judge = (over) => { const copy = clone(); copy.items.push({ ...structuredClone(sample), id: unusedBacklogId(doc.items), oldIds: [], rootCause: 'selftest-triage-done', goalLink: { none: '合成夾具' }, ...over }); return validateBacklog(copy, schema) }
    const at = (basis) => ({ valueGate: '①', orderReason: `排 0.1.0-beta.168。${basis}` })
    expect('弄壞:新登記的項標只記錄卻做完', judge({ valueGate: 'recordOnly' }), true)
    expect('弄壞:下游回報項標只記錄卻做完', judge({ kind: 'consumer-report', valueGate: 'recordOnly' }), true)
    expect('弄壞:標 ① 只寫分診依據、沒寫在哪裡看得到', judge(at('①:捲動後把手留在別列')), true)
    expect('對照:標 ① 寫出哪則範例看得到', judge(at('①:範例「DataTable 列拖曳」捲動後把手留在別列')), false)
    expect('弄壞:拿手機寬當理由、沒寫桌機哪個寬度', judge({ ...at('①:範例「DataTable 篩選」填不了值'), title: '手機寬(390)時篩選面板填不了值' }), true)
    expect('對照:桌機縮窄也遇得到,寫了寬度', judge({ ...at('①:範例「DataTable 篩選」桌機縮到 500 寬填不了值'), title: '手機寬(390)時篩選面板填不了值' }), false)
    expect('對照:觸控板是電腦的,不算手機', judge({ ...at('①:範例「FileViewer 圖片」捏合放大不了'), title: '看檔時觸控板捏合放大不了' }), false)
    expect('對照:標 ① 寫出哪個產品看得到', judge(at('①:產品「workspace 議題清單」捲動後把手留在別列')), false)
    const cited = (basis, text = '# 規格\n\n- 換密度時停的位置當場重算。\n') => {
      const item = { ...structuredClone(sample), id: unusedBacklogId(doc.items), quoteCoverage: undefined, source: undefined, ...at(basis) }
      return [...triageDoneProblems({ items: [item] }), ...quoteCoverageProblems({ items: [item] }, new Map([['src/x.spec.md', () => text], ['src/x.tsx', () => text]]))]
    }
    expect('對照:標 ① 引規格一句,產品還沒用到也收(行號只是提示)', cited('①:規格 src/x.spec.md:9「換密度時停的位置當場重算」沒有重算'), false)
    expect('弄壞:標 ① 引的規格沒有那一句', cited('①:規格 src/x.spec.md:3「換密度時停的位置不必重算」沒有重算'), true)
    expect('弄壞:標 ① 引的規格檔不在', cited('①:規格 src/y.spec.md:3「換密度時停的位置當場重算」沒有重算'), true)
    expect('弄壞:標 ① 只寫規格 檔:行、沒引那一句', cited('①:規格 src/x.spec.md:3 沒有重算'), true)
    expect('弄壞:標 ① 引的不是規格檔', cited('①:規格 src/x.tsx:3「換密度時停的位置當場重算」沒有重算'), true)
    expect('弄壞:標 ② 做完、沒寫依據', judge({ valueGate: '②', orderReason: '排 0.1.0-beta.168' }), true)
    expect('對照:標 ② 做完、寫了依據', judge({ valueGate: '②', orderReason: '排 0.1.0-beta.168。②:0.1.0-beta.167 是好的' }), false)
    const own = (over) => { const copy = clone(); copy.items.push({ ...structuredClone(sample), id: unusedBacklogId(doc.items), oldIds: [], rootCause: 'selftest-triage-own', valueGate: '③', ...over }); return ownQuoteProblems({ doc: copy, coverage: readJson(root, GOAL_COVERAGE_PATH) }).filter((e) => e.startsWith(unusedBacklogId(doc.items))) }
    expect('弄壞:標 ③ 做完、沒有這一項自己的原話', own({ source: undefined }), true)
    expect('對照:標 ③ 做完、有這一項自己的原話', own({ source: [{ date: '2026-12-27', quote: '合成夾具:請把這一件做掉', ref: 'selftest' }] }), false)
    const old = clone(); old.items.find((item) => item.id === sample.id).valueGate = 'recordOnly'
    expect(`對照:上線前就有的編號(${sample.id})標只記錄、做完,不追溯`, validateBacklog(old, schema), false)
  }
  // README 第 11 條「原話進正本」(BL-314 (1)):正本裡宣稱是原話的字要逐字在 source。合成項兩面 + 真實正本兩面
  {
    const fakeId = (n) => ['BL', n].join('-')
    const said = '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話'
    const holder = { id: fakeId('920'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-920', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 920, orderReason: '合成夾具', source: [{ date: '2026-12-15', quote: said, ref: 'selftest' }] }
    const eng = (over) => ({ id: fakeId('921'), oldIds: [], title: '合成工程項', kind: 'engineering', rootCause: 'selftest-root-921', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具', ...over })
    const claims = (over) => quoteClaimProblems({ items: [holder, eng(over)] })
    expect('對照:「「X」在 BL-xxx source[0]」X 逐字在那一則', claims({ evidence: [`2026-12-16:「確保所有任務的目標都有涵括我的原話」在 ${fakeId('920')} source[0]`] }), false)
    expect('對照:引文帶刪節號,各段依序在同一則原話', claims({ evidence: [`2026-12-16:「此外，如果我的原話合理…都有涵括我的原話」在 ${fakeId('920')} source`] }), false)
    expect('弄壞:「「X」在 BL-xxx source」X 換一個字(涵括 → 包含)', claims({ evidence: [`2026-12-16:「確保所有任務的目標都有包含我的原話」在 ${fakeId('920')} source[0]`] }), true)
    expect('弄壞:刪節號前後兩段順序顛倒', claims({ evidence: [`2026-12-16:「都有涵括我的原話…此外，如果我的原話合理」在 ${fakeId('920')} source`] }), true)
    expect('弄壞:舊條目(日期在上線前)的「在 BL-xxx source」宣稱也照驗', claims({ evidence: [`2026-12-01:「捏造的一句話」在 ${fakeId('920')} source`] }), true)
    expect('對照:未結項 suggestion 寫「原話「X」」,X 逐字在某一項 source', claims({ suggestion: `照 user 原話「確保所有任務的目標都有涵括我的原話」做` }), false)
    expect('弄壞:未結項 suggestion 寫「原話「X」」,X 是 AI 的摘要', claims({ suggestion: `照 user 原話「每個任務都要寫進原話」做` }), true)
    expect('弄壞:上線後的 evidence 寫「原話(逐字):「X」」,X 不在任何 source', claims({ evidence: ['2026-12-16 原話(逐字):「沒登記過的一句話」'] }), true)
    // 標點的全形 / 半形是同一種(BL-831):原話是全形逗號,引文寫半形(與反過來)都對得上;「原話」後面的括號與冒號寫全形也要認得,不能整段漏判
    const halfSaid = said.replace(/\uFF0C/g, ',')
    expect('前提:那則原話帶全形逗號、換成半形後字串不同(不然下面兩面證明不了任何事)', said.includes('\uFF0C') && halfSaid !== said && said.length === halfWidthPunctuation(said).length ? [] : ['夾具沒有全形標點'], false)
    expect('對照:原話全形逗號、引文寫半形 → 同一句', claims({ evidence: [`2026-12-16:「${halfSaid}」在 ${fakeId('920')} source[0]`] }), false)
    expect('對照:原話半形逗號、引文寫全形 → 同一句', quoteClaimProblems({ items: [{ ...holder, source: [{ ...holder.source[0], quote: halfSaid }] }, eng({ evidence: [`2026-12-16:「${said}」在 ${fakeId('920')} source[0]`] })] }), false)
    expect('弄壞:逗號換成頓號(不是同一個標點的另一種寬度)', claims({ evidence: [`2026-12-16:「${said.replace(/\uFF0C/g, '\u3001')}」在 ${fakeId('920')} source[0]`] }), true)
    expect('弄壞:「原話（逐字）：「X」」括號與冒號都寫全形,X 不在任何 source', claims({ evidence: ['2026-12-16 原話\uFF08逐字\uFF09\uFF1A「沒登記過的一句話」'] }), true)
    expect('對照:同一個全形寫法,X 在某一項 source', claims({ evidence: [`2026-12-16 原話\uFF08逐字\uFF09\uFF1A「${halfSaid}」`] }), false)
    const reasonRow = (reason) => coverageReasonProblems({ ...holder, quoteCoverage: [{ source: 0, sentence: said, state: 'open', reason }] }, [0])
    expect('對照:覆蓋表理由引半形標點,原話是全形', reasonRow(`「${halfSaid}」:照做`), false)
    expect('弄壞:覆蓋表理由引的那段少一個字', reasonRow(`「${halfSaid.replace('合理', '合')}」:照做`), true)
    expect('對照:上線前的 evidence 寫「原話「X」」不追溯', claims({ evidence: ['2026-12-01 原話:「沒登記過的一句話」'] }), false)
    expect('對照:「原話」後面隔一段說明才接「」(不是引原話)不判', claims({ suggestion: '逐條找原話:找不到改標「AI 推導」' }), false)
    expect('對照:做完項沒寫日期的 evidence 不追溯', claims({ status: 'done', doneRef: COVERAGE_FROM_VERSION, verifiedAt: undefined, evidence: ['user 原話「沒登記過的一句話」'] }), false)
    // --brief:每一類都印 user 原話(工程項帶 source 的,之前只印 title / suggestion / evidence)、每一份都印目標原話(兩面)
    const goals = [{ id: 'G1', from: `${fakeId('920')} source[0]`, verdict: '合理', text: said }, { id: 'G2', from: 'selftest:1', verdict: '部分合理', text: '合成第二句', scope: '合成範圍' }]
    const engBrief = renderBrief(eng({ source: [{ date: '2026-12-15', quote: '工程項帶的一句原話', ref: 'selftest' }] }), { goals })
    expect('對照:工程項帶 source → --brief 逐字印出原話、也印目標原話', engBrief.includes(`source[0](2026-12-15,selftest)【${SOURCE_PROVENANCE_LABEL.unanchored}】:「工程項帶的一句原話」`) && engBrief.includes(`「${said}」`) ? [] : ['--brief 漏印原話或目標'], false)
    expect('對照:user 類 --brief 也印目標原話', renderBrief(holder, { goals }).includes('### 所有任務共同的目標原話') ? [] : ['user 類漏印目標'], false)
    const pair = [eng({}), holder]
    expect('對照:多項保留各項全文，共同目標只印一次', renderBriefBatch(pair, goals) === [renderBrief(pair[0]), renderBrief(holder, { goals })].join('\n') ? [] : ['有遺漏或重複'], false)
    expect('對照:單項與缺目標時維持原輸出', renderBriefBatch([holder], goals) === renderBrief(holder, { goals }) && renderBriefBatch(pair, null) === pair.map(item => renderBrief(item)).join('\n') ? [] : ['單項或缺目標的內容改變'], false)
    // brief 教的欄位名 = 交件草稿 schema 的欄位(0.1.0-beta.167 規格核對 M4:曾教 how / notApplicable,schema 收的是 goal / verdict / ref / item)
    const alignmentFields = (() => { try { return Object.keys(readJson(root, 'scripts/schemas/shared-drafts.schema.json').properties.goalAlignment.items.properties) } catch { return [] } })()
    const briefText = renderBrief(holder, { goals })
    expect('對照:--brief 教的 goalAlignment 欄位 = 交件草稿 schema 的每一個欄位(讀不到 schema = 紅)', alignmentFields.length && alignmentFields.every(field => briefText.includes(`${field}(`)) ? [] : [`brief 沒教到 ${alignmentFields.filter(field => !briefText.includes(`${field}(`)).join('、') || 'schema 讀不到'}`], false)
    expect('對照:--brief 不教 schema 沒有的欄位(曾教 how / notApplicable)', /\b(?:how|notApplicable)\(/.test(briefText) ? ['教了 schema 不收的欄位'] : [], false)
    expect('弄壞:不給目標 → 不印目標段(讀不到時 CLI 另印「量不到」)', renderBrief(eng({}), {}).includes('所有任務共同的目標原話') ? [] : ['沒給目標就不該有目標段'], true)
    expect('對照:每一句目標都印、部分合理的印合理範圍', renderBrief(holder, { goals }).includes('G2(selftest:1,部分合理):「合成第二句」—— 合理的範圍:合成範圍') ? [] : ['漏印第二句或範圍'], false)
    const realGoals = (() => { try { return briefGoals(readJson(root, GOAL_COVERAGE_PATH)) } catch { return null } })()
    expect('原樣:真實目標缺口表讀得到合理、沒被取代的目標句(--brief 才印得出來)', realGoals ? [] : ['讀不到 goals'], false)
    const realCoverage = readJson(root, GOAL_COVERAGE_PATH)
    // 被取代的不印:在真實表上合成一列被取代(不靠真實資料剛好有樣本)
    const supersededCoverage = JSON.parse(JSON.stringify(realCoverage))
    const [keep, gone] = (supersededCoverage.goals || []).filter(goalIsActive)
    if (gone) gone.supersededBy = { goal: keep.id, date: '2026-12-15', how: '收窄' }
    const printed = gone ? briefGoals(supersededCoverage) : null
    expect('對照:被取代的目標句不印(只印現行的)', printed && !printed.some(goal => goal.id === gone.id) && printed.some(goal => goal.id === keep.id) ? [] : ['真實表不到兩句現行目標,或被取代的被印出來了'], false)
    // 真實正本:原樣綠;把 BL-314 evidence 裡「在 BL-537 source」那一句的引文換一個字 → 紅並點名 BL-314
    expect('原樣:正本裡宣稱是原話的字', quoteClaimProblems(doc), false)
    const real = clone()
    const target = real.items.find(item => (item.evidence || []).some(entry => /」在 BL-\d{3,} source/.test(entry)))
    if (!target) { results.push(false); console.log('FAIL  原話宣稱真實樣本:正本裡找不到「…」在 BL-xxx source 的寫法(儀器失效:沒有樣本)') } else {
      target.evidence = target.evidence.map(entry => entry.replace(/「([^「」]{2,})」(在 BL-\d{3,} source)/, (_, text, tail) => `「${text.slice(0, -1)}嗎」${tail}`))
      const red = quoteClaimProblems(real)
      expect(`弄壞:真實正本 ${target.id} 的「…」在 BL-xxx source 引文改一個字`, red.filter(error => error.startsWith(`${target.id}:`)), true)
    }
  }
  // README 第 12 條:判定逐則點名原話(BL-502)。合成判定表 + 真實樣本(BL-011 的原話與 2026-12-14 的三條判定 evidence)兩面對照
  {
    const fakeId = (n) => ['BL', n].join('-')
    const judge = (items, options) => decisionProblems({ items }, options)
    const userQuotes = ['表格要照標竿跑。', '既有好的不要改壞。', '捲軸不要比標竿退步。']
    const userItem = (over = {}) => ({ id: fakeId('910'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-910', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 910, orderReason: '合成夾具', source: userQuotes.map((quote, index) => ({ date: '2026-12-14', quote, ref: `selftest ${index}` })), ...over })
    const askItem = { id: fakeId('911'), oldIds: [], title: '合成要 user 拍板', kind: 'user-decision', scope: 'product-ui-ux-decision', rootCause: 'selftest-root-911', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 911, orderReason: '合成夾具', source: [{ date: '2026-12-14', quote: '結構要選哪個你先列出來', ref: 'selftest' }] }
    const engItem = { id: fakeId('912'), oldIds: [], title: '合成工程項', kind: 'engineering', rootCause: 'selftest-root-912', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具' }
    const answered = { ...askItem, id: fakeId('913'), rootCause: 'selftest-root-913', status: 'done', doneRef: COVERAGE_FROM_VERSION, order: 913 }
    const checks = [
      { source: 0, verdict: '相關', quote: '照標竿跑', how: '結構照標竿' },
      { source: 1, verdict: '衝突', quote: '不要改壞', reason: '照標竿會讓快捲變慢,兩句相拉', to: fakeId('911') },
      { source: 2, verdict: '無關', reason: '這一題不碰捲軸' },
    ]
    const decision = (over = {}) => ({ id: 'D1', date: '2026-12-14', by: 'selftest', topic: '合成:表格結構', decision: '交 user 選', sourceChecks: checks, ...over })
    const withDecision = (over = {}, itemOver = {}) => [userItem({ decisions: [decision(over)], ...itemOver }), askItem, engItem, answered]
    const table = [
      ['每一則都點名(相關 / 衝突交 user / 無關)', withDecision(), false],
      ['少判一則(source[2])', withDecision({ sourceChecks: checks.slice(0, 2) }), true],
      ['同一則判兩次', withDecision({ sourceChecks: [...checks, { source: 2, verdict: '無關', reason: '再判一次' }] }), true],
      ['判了不存在的一則(source[5])', withDecision({ sourceChecks: [...checks, { source: 5, verdict: '無關', reason: '不存在' }] }), true],
      ['相關的片段不是原話逐字', withDecision({ sourceChecks: [{ ...checks[0], quote: '照著標竿跑' }, checks[1], checks[2]] }), true],
      ['相關的片段標點寫成全形、原話是半形(同一句)', withDecision({ sourceChecks: [{ source: 0, verdict: '相關', quote: '照標竿跑\uFF0C先列出來', how: '照做' }] }, { source: [{ date: '2026-12-14', quote: '照標竿跑,先列出來', ref: 'selftest' }] }), false],
      ['衝突的去處不存在', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('999') }, checks[2]] }), true],
      ['衝突的去處是工程項(不是交 user)', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('912') }, checks[2]] }), true],
      ['衝突的去處 user 已拍板(done),判定沒照答覆改', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('913') }, checks[2]] }), true],
      ['user 補了一則新原話,判定沒補判', withDecision({}, { source: [...userItem().source, { date: '2026-12-15', quote: '再補一句。', ref: 'selftest 3' }] }), true],
      ['別項的原話(item)逐字', withDecision({ sourceChecks: [...checks, { item: fakeId('911'), source: 0, verdict: '相關', quote: '先列出來', how: '列兩候選' }] }), false],
      ['別項的原話片段不是逐字', withDecision({ sourceChecks: [...checks, { item: fakeId('911'), source: 0, verdict: '相關', quote: '先選一個', how: '列兩候選' }] }), true],
      ['item 寫自己', withDecision({ sourceChecks: [...checks, { item: fakeId('910'), source: 0, verdict: '無關', reason: '寫錯 item' }] }), true],
      ['判定 id 重複', [userItem({ decisions: [decision(), decision({ topic: '合成:另一題' })] }), askItem, engItem, answered], true],
      ['refs 指向不存在的編號', withDecision({ refs: [fakeId('999')] }), true],
      ['evidence 寫「協調者判定」、日期在上線之後、沒指到判定紀錄', [userItem({ evidence: ['2026-12-15 規格核對:協調者判定:M1 保留舊順序'] }), askItem], true],
      ['同一條 evidence 指到存在的判定紀錄', withDecision({}, { evidence: ['2026-12-15 規格核對:協調者判定:M1 保留舊順序(判定紀錄 D1)'] }), false],
      ['evidence 指到不存在的判定紀錄', withDecision({}, { evidence: ['2026-12-15 協調者答對、走 B(判定紀錄 D1、D9)'] }), true],
      ['evidence 判定字樣、日期是上線那天或更早(不追溯)', [userItem({ evidence: [`${DECISION_MARKER_AFTER} 協調者判定:M1 保留舊順序`] }), askItem], false],
      ['上線那天以前的 evidence 指到不存在的判定紀錄(指了就要在)', withDecision({}, { evidence: [`${DECISION_MARKER_AFTER} 協調者判定(判定紀錄 D7):保留`] }), true],
      ['evidence 判定字樣、沒寫日期', [userItem({ evidence: ['協調者自己拍板:採甲'] }), askItem], true],
      ['工程項的 evidence 判定字樣(不判,依據的 user 原話記在那一項)', [engItem, { ...engItem, id: fakeId('914'), rootCause: 'selftest-root-914', evidence: ['2026-12-15 協調者判定:不改'] }], false],
    ]
    for (const [label, items, want] of table) {
      const errors = judge(items)
      const got = errors.length > 0
      results.push(got === want)
      console.log(`${got === want ? 'PASS' : 'FAIL'}  判定逐則點名判定表:${label} → ${got ? `紅(${errors[0].slice(0, 90)}…)` : '綠'}(應${want ? '紅' : '綠'})`)
    }
    const schemaItems = (items) => validateBacklog({ ...doc, items: [...doc.items, ...items] }, schema).filter(error => error.includes('/items/'))
    expect('對照:合成判定過得了 schema', schemaItems(withDecision()), false)
    expect('弄壞:schema —「相關」沒寫怎麼守', schemaItems(withDecision({ sourceChecks: [{ source: 0, verdict: '相關', quote: '照標竿跑' }, checks[1], checks[2]] })), true)
    expect('弄壞:schema —「無關」寫了交 user 的去處', schemaItems(withDecision({ sourceChecks: [checks[0], checks[1], { ...checks[2], to: fakeId('911') }] })), true)
    expect('弄壞:schema — 工程項寫 decisions(判定記在它依據的 user 類項)', schemaItems([askItem, { ...engItem, decisions: [decision()] }]), true)
    const brief = renderBrief(userItem({ decisions: [decision()] }))
    expect('對照:--brief 印出判定紀錄與每一則的判定', brief.includes('### 判定紀錄') && checks.every(check => brief.includes(`| source[${check.source}] | ${check.verdict} |`)) ? [] : ['--brief 沒印判定紀錄'], false)
    expect('對照:沒有判定的項 --brief 不印判定段', renderBrief(userItem()).includes('### 判定紀錄') ? ['多印了'] : [], false)
    // 真實樣本(BL-011,錨例):2026-12-13「採 F2」只依 source[7] 下判定、2026-12-14 規格核對「M2 採甲」沒引任何一則 → 只點 source[7] 的判定要紅、而且點名漏掉的 source[6]
    //(「標竿訂好之後就是直接照著跑」);每一則都點名 → 綠。原話與 evidence 都讀真實正本(項目不刪,只改狀態,README 第 5 條)
    const anchor = doc.items.find(item => item.id === 'BL-011')
    const anchorQuote = (index, length = 12) => anchor?.source?.[index]?.quote.replace(/^[…\s「」]+/, '').slice(0, length)
    if (!anchor || (anchor.source || []).length < 8) { results.push(false); console.log('FAIL  判定真實樣本:正本裡找不到 BL-011 或它的原話少於 8 則(儀器失效:沒有樣本)') } else {
      const realOther = doc.items.filter(item => item.id !== anchor.id)
      const onlySeven = { id: 'D1', date: '2026-12-14', by: 'selftest(錨例重現)', topic: 'F2 規格核對 M2:表格結構', decision: '採甲(保留面板結構)', sourceChecks: [{ source: 7, verdict: '相關', quote: anchorQuote(7), how: '只依這一則下判定(錨例)' }] }
      const redErrors = judge([{ ...anchor, decisions: [onlySeven] }, ...realOther]).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(redErrors.some(error => error.includes('source[6]')))
      console.log(`${redErrors.some(error => error.includes('source[6]')) ? 'PASS' : 'FAIL'}  弄壞:BL-011 判定只點 source[7](錨例)→ ${redErrors.length ? `紅、點名漏掉的 source[6](${redErrors[0].slice(0, 70)}…)` : '綠'}`)
      const allNamed = { ...onlySeven, sourceChecks: anchor.source.map((_, index) => ({ source: index, verdict: '相關', quote: anchorQuote(index), how: '合成:每一則都點名' })) }
      const greenErrors = judge([{ ...anchor, decisions: [allNamed] }, ...realOther]).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(greenErrors.length === 0)
      console.log(`${greenErrors.length === 0 ? 'PASS' : 'FAIL'}  對照:BL-011 判定點名全部 ${anchor.source.length} 則原話 → ${greenErrors.length ? `紅(${greenErrors[0]})` : '綠'}`)
      // 接線:同兩份文件改走 validateBacklog(--check / --generate / merge-point 走的那條),不直接呼叫 decisionProblems ——
      // validateBacklog 沒接上判定時,上面兩格照綠、這兩格紅(2026-12-14 規格核對:拿掉 validateBacklog 裡那一行 selftest 仍全綠)
      const withAnchor = (decisions) => ({ ...doc, items: doc.items.map(item => item.id === anchor.id ? { ...anchor, decisions } : item) })
      const wiredRed = validateBacklog(withAnchor([onlySeven]), schema).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(wiredRed.some(error => error.includes('source[6]')))
      console.log(`${wiredRed.some(error => error.includes('source[6]')) ? 'PASS' : 'FAIL'}  接線:validateBacklog 跑 BL-011 判定只點 source[7] → ${wiredRed.length ? `紅、點名 source[6](${wiredRed[0].slice(0, 60)}…)` : '綠(validateBacklog 沒接判定)'}`)
      // 正本的其他判定(D2…)照留:evidence 會指到它們,只換掉 D1 才是「比原樣不多任何一條錯」(e34fd632 套進 D2 / D3 之後只留 D1 = 假紅)
      expect('接線:validateBacklog 跑 BL-011 判定點名全部原話(比原樣不多任何一條錯)', validateBacklog(withAnchor([allNamed, ...(anchor.decisions || []).filter(item => item.id !== allNamed.id)]), schema), false)
      // evidence 的判定字樣:2026-12-14 那三條(F2 規格核對、更正、結構題併回)以「上線日 = 前一天」重判 —— 沒指到判定紀錄 → 每條都紅;指到 → 綠
      const strip = (entry) => entry.replace(/[(\uFF08]?判定紀錄\s*(?:D\d+\s*[、,\uFF0C和與及]?\s*)+[)\uFF09]?/g, '')
      const marked = (anchor.evidence || []).filter(entry => DECISION_MARKER_RE.test(entry) && /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0] === '2026-12-14')
      if (marked.length < 1) { results.push(false); console.log('FAIL  判定字樣真實樣本:BL-011 沒有 2026-12-14 寫了協調者判定字樣的 evidence(儀器失效:沒有樣本)') } else {
        const unreferenced = { ...anchor, decisions: [allNamed], evidence: marked.map(strip) }
        const markerRed = judge([unreferenced, ...realOther], { markerAfter: '2026-12-13' }).filter(error => /^BL-011: evidence\[\d+\]/.test(error))
        results.push(markerRed.length === marked.length)
        console.log(`${markerRed.length === marked.length ? 'PASS' : 'FAIL'}  弄壞:BL-011 的 ${marked.length} 條 2026-12-14 判定 evidence 不指判定紀錄(上線日當前一天)→ 紅 ${markerRed.length} 條`)
        const referenced = { ...unreferenced, evidence: marked.map(entry => `${strip(entry)}(判定紀錄 D1)`) }
        const markerGreen = judge([referenced, ...realOther], { markerAfter: '2026-12-13' }).filter(error => error.startsWith('BL-011: '))
        results.push(markerGreen.length === 0)
        console.log(`${markerGreen.length === 0 ? 'PASS' : 'FAIL'}  對照:同 ${marked.length} 條指到判定紀錄 D1 → ${markerGreen.length ? `紅(${markerGreen[0]})` : '綠'}`)
      }
    }
    // 真實正本上已登記的判定(有才驗):拿掉某筆的第一則本項點名 → 紅且點名該項
    const probe = doc.items.find(item => item.decisions?.some(entry => entry.sourceChecks.some(check => check.item === undefined)))
    if (!probe) console.log('SKIP  判定真實正本:正本還沒有任何判定紀錄(上面的合成與 BL-011 樣本照跑)')
    else {
      const realBase = decisionProblems(doc)
      expect('原樣:判定紀錄(真實正本)', realBase, null)
      const cut = clone(); const target = cut.items.find(item => item.id === probe.id).decisions.find(entry => entry.sourceChecks.some(check => check.item === undefined))
      target.sourceChecks.splice(target.sourceChecks.findIndex(check => check.item === undefined), 1)
      const cutErrors = decisionProblems(cut).filter(error => !realBase.includes(error))
      results.push(cutErrors.some(error => error.startsWith(`${probe.id}: 判定 ${target.id}`)))
      console.log(`${cutErrors.length ? 'PASS' : 'FAIL'}  弄壞:${probe.id} 判定 ${target.id} 拿掉一則點名 → ${cutErrors.length ? `紅(${cutErrors[0].slice(0, 80)}…)` : '綠'}`)
    }
  }
  const failed = results.filter(ok => !ok).length
  console.log(`\n═══ backlog selftest ${results.length - failed}/${results.length} PASS ═══`)
  return failed === 0
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const mode = process.argv[2]
  const rootArg = process.argv.indexOf('--root')
  const root = rootArg > 0 ? resolve(process.argv[rootArg + 1]) : ROOT
  try {
    if (mode === '--generate') {
      const doc = readJson(root, ITEMS_PATH)
      const errors = validateBacklog(doc, readJson(root, SCHEMA_PATH))
      if (errors.length) throw new Error(errors.join('\n  '))
      writeFileSync(resolve(root, VIEW_PATH), renderUserView(doc))
      console.log(`Backlog view generated: ${VIEW_PATH}`)
    } else if (mode === '--check') {
      const notes = {}
      const errors = checkRepository(root, notes)
      if (errors.length) throw new Error(`${errors.length} problem(s):\n  ${errors.join('\n  ')}`)
      console.log('Backlog PASS: 正本、單一住處、視圖皆一致')
      if (notes.landed) console.log(`  落地錨點(scripts/lib/anchored-ref.mjs):全部照唯一判;行號提示位移 ${notes.landed.moved} 處(不紅;合回點 node scripts/lib/anchored-ref.mjs --fix governance/backlog/items.json)`)
    } else if (mode === '--selftest') {
      if (!selftest(root)) process.exit(1)
    } else if (mode === '--scaffold' || mode === '--brief') {
      const doc = readJson(root, ITEMS_PATH)
      let goals = null
      if (mode === '--brief') {
        try { goals = briefGoals(readJson(root, GOAL_COVERAGE_PATH)) } catch { goals = null }
        if (!goals) console.error(`(讀不到 ${GOAL_COVERAGE_PATH} 的目標原話:這份 brief 沒有印「所有任務共同的目標原話」段 —— 量不到,不是沒有目標)`)
      }
      const ids = process.argv.slice(3).filter(arg => /^BL-\d{3,}$/.test(arg))
      if (!ids.length) throw new Error(`${mode} 要給至少一個 BL 編號`)
      const selected = ids.map(id => {
        const item = doc.items.find(entry => entry.id === id)
        if (!item) throw new Error(`${id} 不在 ${ITEMS_PATH}`)
        if (mode === '--scaffold' && !(item.source || []).length) throw new Error(`${id} 沒有 user 原話(source),沒有逐句覆蓋表可列(--brief 可以印它的全文)`)
        return item
      })
      if (mode === '--brief') console.log(renderBriefBatch(selected, goals))
      else for (const item of selected) console.log(JSON.stringify(scaffoldCoverage(item), null, 2))
    } else if (mode === '--decisions') {
      const doc = readJson(root, ITEMS_PATH)
      const errors = validateBacklog(doc, readJson(root, SCHEMA_PATH))
      if (errors.length) throw new Error(errors.join('\n  '))
      const list = decisionCandidates(doc)
      for (const item of list) console.log(`${item.id}\t${item.kind}${item.askUser ? '(askUser)' : ''}\t${item.title}`)
      console.log(`決策題候選 ${list.length} 項(README 第 9 條:決策頁只從這份出題;做完、不做、userHold 的不在內)`)
      // 出題前先對一次:下面這些是 user 說過不用管 / 已定案的事,新題目碰到同一件事就不要出(README 第 8 條)
      for (const item of doc.items.filter(entry => entry.userHold)) console.log(`不得再問\t${item.id}\t${item.rootCause}\t「${item.userHold.quote.slice(0, 40)}」`)
    } else {
      console.error('用法: node scripts/generators/backlog.mjs --generate|--check|--selftest|--decisions|--scaffold BL-xxx|--brief BL-xxx … [--root <dir>]')
      process.exit(2)
    }
  } catch (error) {
    console.error(`Backlog FAIL: ${error.message}`)
    process.exit(1)
  }
}
