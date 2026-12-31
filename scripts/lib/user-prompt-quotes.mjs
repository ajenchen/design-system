// user-prompt-quotes.mjs —— 登記進待辦正本的 user 原話,拿本機對話紀錄逐字對(BL-314 (1)「原話進正本」;governance/backlog/README.md 第 11 條)。
// @takes-over governance/backlog/README.md#怎麼加一項 「**user 追問才查出的,加一條標記**(目標缺口 G-13,BL-341):這一項是 user 追問、糾正之後才查出來的(不是 AI 自己先發現的),`evidence` 加一條整條等於 `found-by/user-followup` 的字串(寫在敘述裡不算)。機器先預判、AI 確認(G-28,`scripts/generators/backlog.mjs` `followupProblems`,`governance:check` 與合回工具同一套):收到那天的原話、或理由指名這一項的非任務標記(`nonTaskPrompts`),句型像追問(`scripts/lib/user-prompt-quotes.mjs` `looksLikeFollowup`:為何 / root cause / 你確定 / 漏掉 / 又要我 / 耳提面命…)的未結項,`evidence` 要有上面那條標記(是)或一條 `found-by/not-user-followup:<理由>`(不是;理由至少 4 個字),兩條都沒有 → 紅;已結的不追溯(`0.1.0-beta.169` 起做完的照判)。**理由沒指名任何一項的非任務標記也要確認**(G-28 後半:標了之後要有東西再讀它;`scripts/lib/user-prompt-quotes.mjs` `unnamedFollowupMarks`):句型像追問的,在處理它的那一項 `evidence` 加一條 `found-by/not-user-followup:nonTaskPrompts[N] <理由>`(不是追問,或追問沒查出要追的事)或 `found-by/user-followup:nonTaskPrompts[N] <查出什麼、落在哪>`(是),沒有 → 紅;這兩種是那一則標記的確認,不算寫它那一項自己的確認;標記的日期 = `at`(沒寫當成規則上線前,分兩段生效同上)。靠人:換個說法追問、句型沒抓到的(漏判)與 AI 判「不是」判得對不對(靠核對者)。`npm run release:status` 防線健康的「user 追問才查出」一行照這個標記與收到那天分版數,只印不擋;收到那天 = `source` 最早的日期,沒有 `source` 才依序取 `evidence` 第一個完整日期 —— 資料夾名裡的不算(備份資料夾 `work-2026-11-25-backup/` 的 2026-11-25 是建資料夾那天),檔名裡的照算(下游原文存檔 `consumer-feedback/2026-12-05-….md` 的日期就是收到那天),都沒有 = 分不了版、照實印。算法 = `scripts/lib/defense-health.mjs` `userFollowupCount` / `itemReceivedOn`(下游回報趨勢的「新收」同一個判法)。」
// @implements governance/backlog/README.md#怎麼加一項 「機器先預判、AI 確認(G-28,`scripts/generators/backlog.mjs` `followupProblems`,`governance:check` 與合回工具同一套):收到那天的原話、或理由指名這一項的非任務標記(`nonTaskPrompts`),句型像追問(`scripts/lib/user-prompt-quotes.mjs` `looksLikeFollowup`:為何 / root cause / 你確定 / 漏掉 / 又要我 / 耳提面命…)的未結項,`evidence` 要有上面那條標記(是)或一條 `found-by/not-user-followup:<理由>`(不是;理由至少 4 個字),兩條都沒有 → 紅;已結的不追溯(`0.1.0-beta.169` 起做完的照判)。**理由沒指名任何一項的非任務標記也要確認**(G-28 後半:標了之後要有東西再讀它;`scripts/lib/user-prompt-quotes.mjs` `unnamedFollowupMarks`):句型像追問的,在處理它的那一項 `evidence` 加一條 `found-by/not-user-followup:nonTaskPrompts[N] <理由>`(不是追問,或追問沒查出要追的事)或 `found-by/user-followup:nonTaskPrompts[N] <查出什麼、落在哪>`(是),沒有 → 紅;這兩種是那一則標記的確認,不算寫它那一項自己的確認;標記的日期 = `at`(沒寫當成規則上線前,分兩段生效同上)。」
// @implements governance/backlog/README.md#怎麼加一項 「`npm run release:status` 防線健康的「user 追問才查出」一行照這個標記與收到那天分版數,只印不擋;收到那天 = `source` 最早的日期,沒有 `source` 才依序取 `evidence` 第一個完整日期 —— 資料夾名裡的不算(備份資料夾 `work-2026-11-25-backup/` 的 2026-11-25 是建資料夾那天),檔名裡的照算(下游原文存檔 `consumer-feedback/2026-12-05-….md` 的日期就是收到那天),都沒有 = 分不了版、照實印。算法 = `scripts/lib/defense-health.mjs` `userFollowupCount` / `itemReceivedOn`(下游回報趨勢的「新收」同一個判法)。」
//
// 為什麼:user 說的話要逐字進 `source`,之前只靠登記的人(README 第 11 條「靠人」那一句)。AI 會把原話整理成摘要再登記
//(BL-314 source[0]「接著AI把他整理進去了待辦」),2026-12-15 又在 BL-540 把原話改寫成相反的意思(BL-540 source[2])。
// user 2026-12-15:「此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話」—— 原話先要逐字進正本,任務的目標才涵括得到。
//
// 判什麼(M37 三問):要保證的性質 = 「這段字是 user 自己打的、一字不差」。拿來判的值 = 本機對話紀錄裡 **user 本人送出的訊息**
// 有沒有逐字含這段字。兩者分開的情形與處理:
//   - 對話紀錄不在本機(雲端 session、別台電腦、下游 session 轉述)→ 量不到(unmeasured),不當成對過、也不當成錯;
//     呼叫端(merge-point --apply)要協調者寫理由才放行,照印出來(M37 第八種形狀:沒看到 ≠ 沒發生)。
//   - 對話紀錄裡有這段字、但出現在 AI 的回覆、工具輸出、子代理派工單、hook 回饋或背景通知 → 不算(那些不是 user 打的字);
//     出現在別的 session / 代理轉進來的訊息 → 「轉述」(relayed):跟轉述一字不差,但不證明 user 這樣說過,登記時 ref 要寫明是轉述。
//     user 訊息只認 approval-evidence.mjs 的 userVoiceText(發版同意與核准閘同一支,M17):role=user 的文字訊息(不是 isMeta、不是工具結果、
//     來源欄位不是排程 / 代理 / 背景通知 / 宿主合成 —— 判定在同一檔的 promptRecordOrigin,2026-12-18 排程提示含「發版」事故後補),
//     加上 AI 忙時 user 送來、記成 type attachment / queued_command(commandMode prompt、origin.kind human)的那一則(BL-274(4);
//     0.1.0-beta.167 ad1ba21e 有 5 則,原本整則讀不到);另外不是 isSidechain(子代理紀錄裡的「user」是協調者的派工單)、不是 isCompactSummary(壓縮摘要)、
//     整則是文字(不是 tool_result)、有 origin 時 origin.kind = human;再經 release-consent-language.mjs 的 userVoiceOfPrompt 剝掉通知 / 跨 session 訊息框
//    (框的清單住 infra/governance/release-workflow.json nonUserFrames / nonUserPreambles,與發版同意同一份)。
//   - 逐字 = 拿掉空白之後子字串相同(⏎ 是正本寫換行的記號,也當空白)。標點、全半形、語氣詞都要一樣;刪節號不當萬用字元
//    (原話不准刪節,刪節過的就不是逐字)。不到 QUOTE_MIN_CHARS 字的原話要整則訊息相等(短句會是很多則長訊息的子字串)。
// 另一半(unjudgedPrompts,檔尾):user 說過、卻沒登記進任何一項也沒標非任務的訊息,逐則列出 —— 見檔尾說明。
//
// 找對話紀錄:呼叫端給的檔(--transcript=),加上 ref 裡寫的 session 編號(8 碼十六進位起頭)在本機對話紀錄資料夾找得到的那一份
//(Claude Code:~/.claude/projects/<專案>/<session>.jsonl,只看最上層、不看 subagents/)。其他 provider 的紀錄格式不同,
// 要接就在 humanPromptsOfTranscript 加它的讀法、在 transcriptRoots 加它的資料夾;沒接之前它的原話一律是「量不到」。
// 只讀本機、不上傳、不在 CI 跑(CI 沒有對話紀錄)。

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { PASTED_CONTENT, classifyConsentPrompt, holdIn, loadConsentPolicy, oneLine, releaseHoldIn, retractionIn, userVoiceOfPrompt } from './release-consent-language.mjs'
import { promptRecordOrigin, userVoiceText } from '../../packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs'

/** 比對用:⏎ 與所有空白拿掉。 */
export const quoteKey = (text) => String(text ?? '').replace(/⏎/g, '').replace(/\s+/gu, '')
/**
 * 短於這個字數(拿掉空白後)的原話,要整則訊息相等才算對到;未登記清單也只列不短於這個字數的 user 訊息。
 * 理由:「照你建議」「可以」這種短句會是很多則訊息的子字串,拿子字串比會把「另一則長訊息裡剛好有這幾個字」當成對過;
 * 未登記清單若連「好」「繼續」都列,協調者要逐則判的量會被淹掉(BL-314 規格核對 2026-12-15 M1 / 順手項)。
 */
// @value-source: governance/backlog/README.md 「拿掉空白後不到 8 字的與純確認詞不列」
export const QUOTE_MIN_CHARS = 8

/** 列清單常切在這個字數;0.1.0-beta.168 有 29 則登記的原話剛好這麼長、話沒講完(G-28)。 */
const QUOTE_CUT_CHARS = 60
/**
 * 登記的原話是不是被切斷(純函式;merge-point 草稿檢查與合回共用,只判這次新加的):剛好 QUOTE_CUT_CHARS 字而且沒停在句尾,或再接一個刪節號 → 回紅字,否則 null。
 * 原話本來就這麼長:出處或理由寫「整則 60 字」就收。
 */
export function cutQuoteProblem(quote, note = '') {
  const text = String(quote ?? '')
  const body = text.replace(/(?:…+|\.{3})$/u, '')
  const lengths = [body.length, [...body].length]
  if (!lengths.includes(QUOTE_CUT_CHARS)) return null
  if (body === text && /[。！？!?.」』”"'）)]\s*$/u.test(body)) return null
  if (String(note ?? '').includes(`整則 ${QUOTE_CUT_CHARS} 字`)) return null
  return `原話剛好存到 ${QUOTE_CUT_CHARS} 字、沒停在句尾,看起來被切斷 —— 回對話紀錄取全文;原話真的就這麼長,出處或理由寫「整則 ${QUOTE_CUT_CHARS} 字」`
}
const keyMatches = (promptKey, key) => (key.length >= QUOTE_MIN_CHARS ? promptKey.includes(key) : promptKey === key)

const hasToolResult = (content) => Array.isArray(content) && content.some((block) => block?.type === 'tool_result')
/** 訊息內容的文字(字串 = 一則文字;陣列只取文字塊)。 */
const plainText = (content) => (typeof content === 'string' ? content
  : Array.isArray(content) ? content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n') : '')

/** ref 裡的 session 編號(8 碼十六進位起頭,後面可接完整 UUID)。commit 短碼也長這樣 —— 只有本機真的找得到那份紀錄才算數。 */
export function sessionIdsOfRef(ref) {
  return [...new Set([...String(ref ?? '').matchAll(/(?<![0-9a-f])([0-9a-f]{8})(?:-[0-9a-f]{4}){0,3}(?:-[0-9a-f]{12})?(?![0-9a-f])/giu)].map((m) => m[1].toLowerCase()))]
}

// ── 原話出處的種類(BL-314 G-28,0.1.0-beta.168)──────────────────────────────────────────────────────
// source 的 ref 是唯一記出處的欄位(草稿只准改 ref 的字,不准加欄位),種類由 ref 讀出、不另加欄位:
//   relayed 轉述:ref 寫「轉述」(合回工具 quoteProvenanceProblems 認的同一個字)—— 原話不在這個 repo 的對話紀錄,轉述有沒有走樣沒有東西能對;
//   data 下游資料:ref 寫「下游資料 / 非 user / 不是 user 原話 / 資料、不是」—— 不是 user 說的話;
//   local 本機 session:ref 有 8 碼 session 編號(sessionIdsOfRef)—— 合回時對得到逐字;
//   cloud 雲端 session:ref 只有 session_0… —— 本機對話紀錄對不到;
//   unanchored:以上都不是 —— 看不出是誰在哪裡說的。
// 判的順序 = 上面的順序(ref 同時寫了轉述與本機 session 編號 → 轉述:那個 session 收到的是轉進來的訊息,不是 user 親口)。
export const SOURCE_PROVENANCE_LABEL = Object.freeze({
  local: '本機 session',
  relayed: '轉述:原話不在本 repo 的對話紀錄,未逐字驗',
  data: '下游資料:不是 user 原話',
  cloud: '雲端 session:本機對話紀錄對不到,未逐字驗',
  unanchored: '看不出出處:沒有 session 編號,也沒寫轉述 / 下游資料',
})
const DOWNSTREAM_DATA_RE = /下游資料|非\s*user|不是\s*user\s*原話|資料、不是|[(（]轉述,資料[)）]/
const CLOUD_SESSION_RE = /session_0[0-9A-Za-z]{20,}/
/** 一則 source 的出處種類(SOURCE_PROVENANCE_LABEL 的鍵)。 */
export function sourceProvenance(ref) {
  const text = String(ref ?? '')
  if (/轉述/.test(text)) return 'relayed'
  if (DOWNSTREAM_DATA_RE.test(text)) return 'data'
  if (sessionIdsOfRef(text).length) return 'local'
  if (CLOUD_SESSION_RE.test(text)) return 'cloud'
  return 'unanchored'
}

// ── user 追問的預判(BL-314 G-28;governance/backlog/README.md「user 追問才查出」)─────────────────────────
// 起因:release:status「user 追問才查出」只認手加的 evidence 標記,166–168 三版都印 0 項;追問後才登記根因的(BL-664、BL-668)
// 與追問本身開的項(BL-720)都沒標。機器只做預判(句型),每一個預判到的未結項由 AI 確認寫進 evidence:
//   是 → 整條等於 FOLLOWUP_MARKER;不是 → NOT_FOLLOWUP_PREFIX + 理由。兩條都沒有 → backlog.mjs followupProblems 紅。
// 預判的對象是 user 的輸入(原話),不是 AI 回覆的字(M37 第十三種形狀管的是後者);句型漏抓的(換個說法追問)照實記在 README 靠人那一句。
export const FOLLOWUP_MARKER = 'found-by/user-followup' // 與 scripts/lib/defense-health.mjs USER_FOLLOWUP_MARKER 同值(backlog.mjs selftest 對照兩份)
export const NOT_FOLLOWUP_PREFIX = 'found-by/not-user-followup:'
const FOLLOWUP_RE = /為何|為什麼|為啥|怎麼又|又要我|還要我|要我(?:講|問|提醒|質問|說|催)才|root ?cause|你確定|遺漏|漏掉|漏了|才發現|耳提面命|不是說過|不是有說過|又在|又去|又犯|又沒/i
/** 這句話的句型像不像 user 追問 / 質問(預判;要 AI 確認)。 */
export const looksLikeFollowup = (text) => FOLLOWUP_RE.test(String(text ?? ''))
// @value-source: governance/backlog/README.md 「理由至少 4 個字」
const NOT_FOLLOWUP_MIN = 4
// 非任務標記的確認寫在某一項 evidence、指名是哪一則(unnamedFollowupMarks):`<前綴>nonTaskPrompts[N] <理由>`;
// 指名只認緊接前綴的那一串(可連寫幾則:nonTaskPrompts[32]、nonTaskPrompts[33]),理由裡順帶提到的別則不算確認它。
const MARK_LEAD_RE = /^\s*((?:nonTaskPrompts\[\d+\][、,\s]*)+)/
const FOLLOWUP_MARK_PREFIX = `${FOLLOWUP_MARKER}:`
/** 一條 evidence 若是非任務標記的確認:回 { judgement, indexes, rest };不是 → null。 */
function markConfirmation(line) {
  if (typeof line !== 'string') return null
  const prefix = [NOT_FOLLOWUP_PREFIX, FOLLOWUP_MARK_PREFIX].find((p) => line.startsWith(p))
  const lead = prefix ? MARK_LEAD_RE.exec(line.slice(prefix.length)) : null
  if (!lead) return null
  return { judgement: prefix === NOT_FOLLOWUP_PREFIX ? 'not' : 'followup', indexes: [...lead[1].matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])), rest: line.slice(prefix.length + lead[0].length).trim() }
}
/** 一項的確認結果:'followup' / 'not' / null(還沒確認)。指名非任務標記的那種確認是那一則標記的,不算這一項自己的。 */
export function followupJudgement(item) {
  const evidence = item?.evidence ?? []
  if (evidence.includes(FOLLOWUP_MARKER)) return 'followup'
  if (evidence.some((e) => typeof e === 'string' && e.startsWith(NOT_FOLLOWUP_PREFIX) && !markConfirmation(e) && e.slice(NOT_FOLLOWUP_PREFIX.length).trim().length >= NOT_FOLLOWUP_MIN)) return 'not'
  return null
}
/**
 * 句型像追問、理由卻沒指名任何一項(BL-###)的非任務標記(G-28 後半:「標了之後沒有東西再讀它」)。指名項的那種由 followupCandidates
 * 掛到那一項、由那一項確認;沒指名的,AI 的確認寫成某一項 evidence 的一條,指名是哪一則:
 *   不是追問、或追問沒查出要追的事 → `found-by/not-user-followup:nonTaskPrompts[N] <理由>`;
 *   是 user 追問 / 糾正才查出的 → `found-by/user-followup:nonTaskPrompts[N] <查出什麼、落在哪>`(理由都至少 NOT_FOLLOWUP_MIN 字,不含那個指名)。
 * 回 [{ index, from, quote, date, judgement, by }](judgement = 'followup' / 'not' / null;by = 寫確認的那一項)。
 */
export function unnamedFollowupMarks(doc) {
  const confirmed = new Map()
  for (const item of doc.items ?? []) {
    for (const line of item.evidence ?? []) {
      const c = markConfirmation(line)
      if (!c || c.rest.length < NOT_FOLLOWUP_MIN) continue
      for (const index of c.indexes) if (!confirmed.has(index)) confirmed.set(index, { judgement: c.judgement, by: item.id })
    }
  }
  const out = []
  for (const [index, mark] of (doc.nonTaskPrompts ?? []).entries()) {
    if (!looksLikeFollowup(mark.quote) || /BL-\d{3,}/.test(String(mark.reason ?? ''))) continue
    const hit = confirmed.get(index)
    out.push({ index, from: `nonTaskPrompts[${index}]`, quote: mark.quote, date: String(mark.at ?? '').slice(0, 10), judgement: hit?.judgement ?? null, by: hit?.by ?? null })
  }
  return out
}
/**
 * 預判到的項(純函式;只讀正本):每一項收到那天的原話(source 最早日期的每一則)句型像追問,或非任務標記(nonTaskPrompts)
 * 句型像追問而且理由指名這一項(BL-###)。include(item) 決定看哪些項(預設全部)。
 * 回 [{ id, status, quotes: [{ from, quote, date }], judgement }](date = 那則的 YYYY-MM-DD,分段生效用)(readers 印「user 追問才查出」與還沒確認的件數用同一份)。
 */
export function followupCandidates(doc, { include = () => true } = {}) {
  const out = []
  const viaNonTask = new Map()
  for (const [index, mark] of (doc.nonTaskPrompts ?? []).entries()) {
    if (!looksLikeFollowup(mark.quote)) continue
    for (const id of new Set(String(mark.reason ?? '').match(/BL-\d{3,}/g) ?? [])) {
      if (!viaNonTask.has(id)) viaNonTask.set(id, [])
      viaNonTask.get(id).push({ from: `nonTaskPrompts[${index}]`, quote: mark.quote, date: String(mark.at ?? '').slice(0, 10) })
    }
  }
  for (const item of doc.items ?? []) {
    if (!include(item)) continue
    const sources = item.source ?? []
    const first = sources.map((s) => s.date).filter(Boolean).sort()[0]
    const quotes = sources.flatMap((s, index) => (s.date === first && looksLikeFollowup(s.quote) ? [{ from: `source[${index}]`, quote: s.quote, date: s.date }] : []))
    quotes.push(...(viaNonTask.get(item.id) ?? []))
    if (quotes.length) out.push({ id: item.id, status: item.status, quotes, judgement: followupJudgement(item) })
  }
  return out
}

/** 本機對話紀錄的資料夾(Claude Code)。GOVERNANCE_TRANSCRIPT_ROOTS(冒號分隔)可換成別的資料夾(selftest 用)。 */
export function transcriptRoots(env = process.env) {
  if (env.GOVERNANCE_TRANSCRIPT_ROOTS) return env.GOVERNANCE_TRANSCRIPT_ROOTS.split(':').filter(Boolean)
  return [join(homedir(), '.claude', 'projects')]
}

/** ref 寫的 session 在本機找得到的紀錄檔(每個專案資料夾最上層的 <session>.jsonl;子代理紀錄不收)。 */
export function findSessionTranscripts(sessionIds, roots = transcriptRoots()) {
  const found = []
  if (!sessionIds.length) return found
  for (const root of roots) {
    let projects = []
    try { projects = readdirSync(root) } catch { continue }
    for (const project of projects) {
      const dir = join(root, project)
      let names = []
      try { if (!statSync(dir).isDirectory()) continue; names = readdirSync(dir) } catch { continue }
      for (const name of names) {
        if (!name.endsWith('.jsonl')) continue
        if (sessionIds.some((id) => name.toLowerCase().startsWith(id))) found.push(join(dir, name))
      }
    }
  }
  return found
}

/**
 * 一份對話紀錄裡送進這個 session 的訊息(Claude Code 格式;每一行一筆 JSON),分兩種:
 *   kind 'user'    = user 本人送出的(剝掉通知 / 跨 session 訊息框之後的字);
 *   kind 'relayed' = 別的 session / 代理轉進來的(origin.kind = peer 的訊息,或 user 訊息裡被剝掉的框)—— 裡面的「原話」是轉述,
 *                    逐字對得到也只證明「跟轉述一字不差」,不證明 user 這樣說過(BL-541:repo 擁有者在產品 session 說的話經跨 session 訊息轉來)。
 * 回傳 [{ at, kind, text }]。
 */
export function humanPromptsOfTranscript(text, policy = loadConsentPolicy()) {
  const prompts = []
  // 含 tool_result 的整則不收(工具結果不是 user 打的字);其餘只取文字塊 —— 圖片 + 文字的訊息照收文字(0.1.0-beta.167 第二輪核對:
  // 原本要求每一塊都是文字,user 貼圖附一段話的訊息整則讀不到,本機 30 則)。字串 = 一則文字
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    // isCompactSummary:對話壓縮後的摘要以 user 身分寫進紀錄,是 AI 寫的、只給紀錄看 —— 不是 user 打的字,也不是轉述(摘要裡重述的原話不算對過)
    if (entry.isSidechain || entry.isCompactSummary) continue
    // AI 忙時送進來的訊息記成 attachment / queued_command(判定住 userVoiceText;這裡只分出轉述)
    const queued = entry.type === 'attachment' && entry.attachment?.type === 'queued_command' && entry.attachment.commandMode === 'prompt' ? entry.attachment : null
    if (entry.type !== 'user' && !queued) continue
    const at = entry.timestamp ?? ''
    const origin = queued ? queued.origin : entry.origin
    const content = queued ? queued.prompt : entry.message?.content
    if (hasToolResult(content)) continue
    const raw = plainText(content)
    if (!raw.trim()) continue
    // 別的 session / 代理轉進來的(origin peer):不論是 role=user 還是排隊進來的,都只算轉述
    if (origin?.kind === 'peer') { prompts.push({ at, kind: 'relayed', text: raw }); continue }
    if (entry.type === 'user' && entry.origin && entry.origin.kind !== 'human') continue
    const said = userVoiceText(entry)
    if (!said) continue
    const voice = userVoiceOfPrompt(said, policy)
    if (voice) prompts.push({ at, kind: 'user', text: voice })
    if (voice !== said.trim()) prompts.push({ at, kind: 'relayed', text: said })
  }
  return prompts
}

/**
 * 一批要登記的原話,逐則對對話紀錄。
 * quotes:[{ label, quote, ref }];transcripts:呼叫端給的紀錄檔;roots:找 ref 裡 session 的資料夾。
 * 回傳 { verified: [{ label, file, at }], relayed: [{ label, file, at }], missing: [{ label, files }], unmeasured: [{ label, why }], read: [檔], unreadable: [{ file, error }] }:
 *   verified   = 某一則 user 本人送出的訊息逐字含這段字;
 *   relayed    = user 本人的訊息裡沒有,轉進來的訊息(跨 session / 代理)逐字含這段字 → 跟轉述一字不差,登記時 ref 要寫明是轉述;
 *   missing    = ref 指名的 session 紀錄讀得到、裡面沒有任何一則訊息逐字含這段字 → 不是逐字(或不是 user 說的);
 *   unmeasured = 給的紀錄裡都沒有,ref 也沒有指到本機找得到的紀錄 → 量不到(不是通過)。
 */
export function verifyQuotesAgainstTranscripts(quotes, { transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const cache = new Map()
  const unreadable = []
  const promptsOf = (file) => {
    if (!cache.has(file)) {
      try { cache.set(file, humanPromptsOfTranscript(readFileSync(file, 'utf8'), policy).map((p) => ({ ...p, key: quoteKey(p.text) }))) } catch (error) {
        cache.set(file, null)
        unreadable.push({ file, error: error.message })
      }
    }
    return cache.get(file)
  }
  const result = { verified: [], relayed: [], missing: [], unmeasured: [], read: [], unreadable }
  for (const { label, quote, ref } of quotes) {
    const key = quoteKey(quote)
    const named = findSessionTranscripts(sessionIdsOfRef(ref), roots)
    const files = [...new Set([...named, ...transcripts])].filter((file) => existsSync(file))
    const hitOf = (kind) => {
      for (const file of files) {
        const prompt = key && promptsOf(file)?.find((p) => p.kind === kind && keyMatches(p.key, key))
        if (prompt) return { file, at: prompt.at }
      }
      return null
    }
    const own = hitOf('user')
    const relay = own ? null : hitOf('relayed')
    const readable = files.filter((file) => promptsOf(file))
    for (const file of readable) if (!result.read.includes(file)) result.read.push(file)
    if (own) result.verified.push({ label, ...own })
    else if (relay) result.relayed.push({ label, ...relay })
    else if (named.some((file) => promptsOf(file))) result.missing.push({ label, files: named.filter((file) => promptsOf(file)) })
    else result.unmeasured.push({ label, why: readable.length ? `給的對話紀錄(${readable.length} 份)裡沒有,ref 也沒寫本機找得到的 session 編號` : 'ref 沒寫本機找得到的 session 編號,也沒給 --transcript' })
  }
  return result
}

// ── 沒登記的 user 訊息(BL-314 第 3 列「確保所有任務的目標都有涵括我的原話」;規格核對 2026-12-15 M1)──────────────────
// 只驗「已登記的要逐字」擋不到「user 說過、跟任務有關的話根本沒進任何一項」。這一支把 user 本人送出的每一則訊息,
// 對正本全部 source / userHold / parts.userQuote 與「非任務」標記(items.json 的 nonTaskPrompts:session、原句、理由):
//   登記過 / 標過非任務 = coveringRegistrations 對得到(同一條規則):
//     登記寫了時間(ref 裡的 ISO 時間 / 標記的 at),而且那個時間的訊息真的含那句 → 只蓋那一則,不蓋同一個 session 裡剛好帶同幾個字的別則;
//     沒寫時間、或那個時間找不到對得上的訊息 → 退回字面比:整則相等、訊息整則在登記句裡,或登記的幾句合起來不短於訊息的一半
//     (原話不短於 QUOTE_MIN_CHARS 才拿子字串比)。錨:2026-12-20 登記過的「root cause?」讓後面兩則長訊息都算登記過(BL-774)。
//   兩者都不是、拿掉空白後不短於 QUOTE_MIN_CHARS、也不是純確認詞(release-workflow.json courtesyTails 與標點組成)→ 未判。
// 判「跟任務有沒有關」是協調者的事:未判的一律列出,登記進某一項的 source,或標非任務並寫理由,不判不收(merge-point --apply)。
// 只看 kind 'user'(轉進來的訊息不是 user 在這個 session 說的,由登記那一關的「轉述」規則管)。

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?/g
/** 正本裡每一筆已登記的原話(source / userHold / parts.userQuote)與非任務標記:{ key, times, judged(判過是不是長期目標), where }。 */
export function promptRegistrations(doc) {
  const rows = []
  const add = (quote, when, judged, where) => { const key = quoteKey(quote); if (key) rows.push({ key, times: String(when ?? '').match(ISO_TIME) ?? [], judged, where }) }
  for (const item of doc.items || []) {
    ;(item.source || []).forEach((source, index) => add(source.quote, source.ref, 'goal' in source, `${item.id} source[${index}]`))
    if (item.userHold) add(item.userHold.quote, item.userHold.ref, 'goal' in item.userHold, `${item.id} userHold`)
    for (const part of item.parts || []) if (part.userQuote) add(part.userQuote, null, false, `${item.id} parts`)
  }
  for (const mark of doc.nonTaskPrompts || []) add(mark.quote, mark.at, 'goal' in mark, 'nonTaskPrompts')
  return rows
}

const mutual = (promptKey, key) => keyMatches(promptKey, key) || (promptKey.length >= QUOTE_MIN_CHARS && key.includes(promptKey))
const saidAt = (prompt, row) => row.times.some((time) => String(prompt.at ?? '').startsWith(time))

/** 一批 user 訊息對登記:回傳 (prompt) → 蓋得到它的登記(空 = 沒登記)。規則見上面「登記過」。純函式。 */
export function coveringRegistrations(prompts, registrations) {
  const users = prompts.filter((prompt) => prompt.kind === 'user').map((prompt) => ({ at: prompt.at, key: quoteKey(prompt.text) }))
  const pinned = new Set(registrations.filter((row) => row.times.length && users.some((prompt) => saidAt(prompt, row) && mutual(prompt.key, row.key))))
  return (prompt) => {
    const key = quoteKey(prompt.text)
    const near = registrations.filter((row) => mutual(key, row.key) && (!pinned.has(row) || saidAt(prompt, row) || row.key === key))
    if (near.some((row) => pinned.has(row) || row.key.includes(key))) return near
    const said = new Uint8Array(key.length)
    for (const row of near) for (let at = key.indexOf(row.key); at >= 0; at = key.indexOf(row.key, at + 1)) said.fill(1, at, at + row.key.length)
    return said.reduce((sum, hit) => sum + hit, 0) * 2 >= key.length ? near : []
  }
}

/** 純確認詞:拿掉 courtesyTails 裡的詞、標點與空白之後什麼都不剩。 */
export function isAcknowledgementOnly(text, policy = loadConsentPolicy()) {
  let rest = String(text ?? '').toLowerCase()
  for (const word of [...policy.courtesyTails].sort((a, b) => b.length - a.length)) rest = rest.split(word.toLowerCase()).join('')
  return rest.replace(/[\s\p{P}\p{S}]/gu, '') === ''
}

/**
 * 一批 user 訊息(humanPromptsOfTranscript 的結果)裡,沒登記、也沒標非任務的那幾則。
 * 回傳 [{ at, text }](照訊息順序;同一則字重複送兩次只列一次)。
 */
export function unjudgedPrompts(prompts, doc, policy = loadConsentPolicy()) {
  const covering = coveringRegistrations(prompts, promptRegistrations(doc))
  const seen = new Set()
  const out = []
  for (const prompt of prompts) {
    if (prompt.kind !== 'user') continue
    const key = quoteKey(prompt.text)
    if (key.length < QUOTE_MIN_CHARS || seen.has(key) || isAcknowledgementOnly(prompt.text, policy)) continue
    seen.add(key)
    if (covering(prompt).length) continue
    out.push({ at: prompt.at, text: prompt.text })
  }
  return out
}

// ── 每則也要判過是不是長期目標(2026-12-15 user「確保最佳實務且目標囊括我所有原話的目標，如果我原話合理的話」)─────────────
// 登記了(unjudgedPrompts 不列)還不夠:對到的登記(source / userHold / nonTaskPrompts)至少一筆要寫 goal
//("goal-<n>" = 收進 governance/backlog/goal-coverage.json goals 那一列;false = 不是長期目標;{ notTaken } = 是目標的話、但不收的理由)。
// parts.userQuote 是舊項合併時帶進來的字串,不能寫 goal —— 只對到它的那則照樣列出(要另在 source / nonTaskPrompts 判)。

/**
 * 一批 user 訊息裡,登記了、但對到的登記都沒判是不是長期目標的那幾則。沒登記的不在這裡(unjudgedPrompts 列)。
 * 回傳 [{ at, text, matches: ['BL-xxx source[n]' | 'BL-xxx userHold' | 'BL-xxx parts' | 'nonTaskPrompts'] }]。
 */
export function goalUnjudgedPrompts(prompts, doc, policy = loadConsentPolicy()) {
  const covering = coveringRegistrations(prompts, promptRegistrations(doc))
  const seen = new Set()
  const out = []
  for (const prompt of prompts) {
    if (prompt.kind !== 'user') continue
    const key = quoteKey(prompt.text)
    if (key.length < QUOTE_MIN_CHARS || seen.has(key) || isAcknowledgementOnly(prompt.text, policy)) continue
    seen.add(key)
    const matches = covering(prompt)
    if (!matches.length || matches.some((entry) => entry.judged)) continue
    out.push({ at: prompt.at, text: prompt.text, matches: [...new Set(matches.map((entry) => entry.where))] })
  }
  return out
}

// ── 發版同意的來源核對(2026-12-18 排程提示含「發版」被記成發版同意;M37:UserPromptSubmit 的 prompt ≠ user 打的字)──────────
// UserPromptSubmit 不只在 user 打字時觸發:排程(CronCreate / /loop)、背景代理回報、別的 session 傳來的訊息都會觸發,
// 而 hook 的 stdin 沒有任何來源欄位(code.claude.com/docs/en/hooks.md「UserPromptSubmit」;2.1.347 實測 stdin 只有
// session_id / transcript_path / cwd / prompt_id / permission_mode / hook_event_name / prompt)。來源只寫在對話紀錄那一筆上,
// 而那一筆在 hook 跑的當下**還沒寫進檔**(同一份實測:第一則時檔案不存在,第二則時只有排隊紀錄、沒有那一筆;hook 擋得下
// prompt,所以 harness 等 hook 跑完才寫)。所以判定分兩段:hook 當下記下 prompt_id 與 session_id,讀同意的時候(release:auto /
// status)再用這一支找那一筆、照 promptRecordOrigin 判。找不到 / 讀不到 → 不算 user(fail closed),由呼叫端說出原因。

const REFERENCE_ID = /^[A-Za-z0-9_-]{8,128}$/
/** prompt_id / session_id 都是對話紀錄認得的編號形狀嗎(consentPromptProvenance 收得下才算;撤回要不要留紀錄等核對也照這個判)。 */
export const isPromptReference = ({ promptId, sessionId } = {}) => REFERENCE_ID.test(String(promptId ?? '')) && REFERENCE_ID.test(String(sessionId ?? ''))

/**
 * 一則 prompt 在對話紀錄裡的那一筆(Claude Code 紀錄的 promptId;hook stdin 叫 prompt_id)。同一個 promptId 也掛在那一回合的
 * 工具結果與注入上 —— 取 turnPromptId 也等於它的那一筆(prompt 本身),沒有就取檔案順序第一筆不是工具結果的 role=user 紀錄。純函式。
 */
export function promptRecordOfTranscript(text, promptId) {
  if (!REFERENCE_ID.test(String(promptId ?? ''))) return null
  let first = null
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{') || !line.includes(promptId)) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (entry?.promptId !== promptId || entry.type !== 'user' || entry.message?.role !== 'user') continue
    const content = entry.message.content
    if (Array.isArray(content) && content.some((block) => block?.type === 'tool_result')) continue
    if (entry.turnPromptId === promptId) return entry
    first ??= entry
  }
  return first
}

/** 不會再變的判定(那一筆就是不是 user 打的 / 沒有來源欄位 / 字對不上):讀同意的一方可以把這份收據丟掉。 */
export const SETTLED_NOT_USER = Object.freeze(['not-user', 'unlabeled', 'mismatch'])

// ── AI 忙時 user 送來的訊息(2026-12-18 規格核對 r1 必修 1)──────────────────────────────────────────────────────────
// AI 跑工具時 user 送出的訊息先排隊,下一個工具結果時被吸收進**正在跑的那一回合**:紀錄裡只有一筆 attachment / queued_command
// (origin.kind human、humanTurn,沒有 promptId),不會有 type:user 那一筆;UserPromptSubmit 照樣觸發。
// 實測(2026-12-18,本機 claude -p --input-format stream-json + 本機假 API,第一則讓 AI 跑 8 秒的 sleep,期間送第二則「第二則 發版」):
//   - hook stdin 的 prompt = 那則排隊訊息的字、prompt_id = **正在跑的那一回合**的 promptId(兩次 hook 收到同一個 prompt_id);
//   - hook 跑的當下,紀錄裡只有排隊那一筆 queue-operation enqueue,queued_command 那一筆與工具結果都還沒寫;
//   - 寫進去以後,queued_command 那一筆排在同一回合(同一個 promptId)的工具結果之後;timestamp = 排入時間(不是被吸收的時間)。
// 真實桌面紀錄同一個形狀:ad1ba21e 第 28136 行工具結果(promptId 93d2ad6f…)→ 第 28138 行 queued_command「發版後通知ＴＴ版更並發版」
// → 第 28140 行 hook 輸出;03705210 第 12102 行同型。所以:hook 給的 prompt_id 那一筆(回合開頭)字對不上時,改找同一回合裡
// 字相同的 queued_command(編號對得上);紀錄裡根本沒有那個編號(其他版本 / 入口給的編號不是回合的)才退到「字相同 + 排入時間
// 在收據記下前 CONSENT_QUEUED_WINDOW_MS 內」。判來源照舊交給 promptRecordOrigin 的 attachment 分支(origin.kind human 才是 user)。
// 窗:排隊訊息要等手上的工具跑完才被吸收;Claude Code 的 Bash 工具前景指令 timeout 上限 600000 ms(10 分鐘,工具說明),
// 背景指令當下就回;再留 5 分鐘餘裕。
// @value-source: infra/governance/release-workflow.json 「排隊訊息對不上回合編號時,依原話找的窗是收據記下前 15 分鐘」
export const CONSENT_QUEUED_WINDOW_MS = 15 * 60 * 1000
// 紀錄時間與收據時間的時鐘 / 寫入順序誤差(紀錄那一筆可能比 hook 記下收據晚寫幾毫秒到幾秒)
// @value-source: infra/governance/release-workflow.json 「紀錄時間最多可以晚於收據記下時間 60 秒」
export const CONSENT_RECORD_SKEW_MS = 60 * 1000

const TOP_LEVEL_PROMPT_ID = /"promptId":"([^"\\]+)"/

/**
 * 紀錄裡每一筆排隊訊息(attachment / queued_command),附它被吸收進的那一回合(檔案順序上它之前最近一筆帶 promptId 的紀錄)。純函式。
 * 回傳 [{ entry, turn, at, text }]。
 */
export function queuedPromptsOfTranscript(text) {
  const out = []
  let turn = null
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue
    const hasPromptId = TOP_LEVEL_PROMPT_ID.test(line)
    if (!hasPromptId && !line.includes('"queued_command"')) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (typeof entry?.promptId === 'string') turn = entry.promptId
    const queued = entry?.type === 'attachment' && entry.attachment?.type === 'queued_command' ? entry.attachment : null
    if (queued) out.push({ entry, turn, at: queued.timestamp ?? entry.timestamp ?? '', text: plainText(queued.prompt) })
  }
  return out
}

/** promptId 那一回合之後,紀錄裡已經有下一回合(別的 promptId)了嗎 —— 有 = 那一回合吸收的排隊訊息都已寫進紀錄。純函式。 */
export function turnHasEnded(text, promptId) {
  let seen = false
  for (const line of String(text).split('\n')) {
    const match = line.startsWith('{') ? line.match(TOP_LEVEL_PROMPT_ID) : null
    if (!match) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (typeof entry?.promptId !== 'string') continue
    if (entry.promptId === promptId) seen = true
    else if (seen) return true
  }
  return false
}

const withinWindow = (at, recorded, window) => {
  const time = Date.parse(String(at ?? ''))
  return Number.isFinite(time) && Number.isFinite(recorded) && time <= recorded + CONSENT_RECORD_SKEW_MS && recorded - time <= window
}

/**
 * 同一份紀錄裡,字與原話相同的排隊訊息的來源判定;沒有 → null。先比編號(被 prompt_id 那一回合吸收);
 * 紀錄裡根本沒有 prompt_id 那一回合時(allowWindow)才退到時間窗 —— 那一回合在紀錄裡,user 的話就只會在那一回合裡,
 * 不拿別的回合裡字相同的排隊訊息頂替。
 */
function queuedConsentProvenance(text, { promptId, key, recorded, allowWindow }) {
  const same = queuedPromptsOfTranscript(text).filter((item) => key && quoteKey(item.text) === key)
  const byNumber = same.filter((item) => item.turn === promptId)
  const pool = byNumber.length || !allowWindow ? byNumber : same.filter((item) => withinWindow(item.at, recorded, CONSENT_QUEUED_WINDOW_MS))
  if (!pool.length) return null
  const how = byNumber.length ? `被 prompt_id ${promptId} 那一回合吸收` : `原話相同、排入時間在收據記下前 ${CONSENT_QUEUED_WINDOW_MS / 60000} 分鐘內`
  const judged = pool.map((item) => ({ item, ...promptRecordOrigin(item.entry) }))
  const other = judged.find((one) => one.origin !== 'user')
  if (!other) return { status: 'user', reason: `AI 忙時你送來的訊息(${how};${judged[0].reason})`, at: judged[0].item.at, voice: judged[0].item.text }
  return { status: other.origin === 'unlabeled' ? 'unlabeled' : 'not-user', reason: `AI 忙時送來、${how}的那一則來源是「${other.reason}」`, at: other.item.at }
}

/**
 * 這則發版同意的原話是不是 user 本人打的字。回傳 { status, reason, file?, at? }:
 *   user         = 對話紀錄裡 prompt_id 那一筆的來源欄位寫明是 user 打的,而且字含這段原話(voice = 那一則 user 說的整則話,手動落地拿它判整則);或那一回合吸收的排隊訊息
 *                  (AI 忙時 user 送來的,見上方)字與原話相同、來源欄位寫明是 user 打的;
 *   not-user     = 那一筆(或那則排隊訊息)是排程 / 代理 / 背景通知 / 系統送的(promptRecordOrigin);
 *   unlabeled    = 那一筆沒有來源欄位或分不出是誰 —— 確認不了,不算;
 *   mismatch     = 那一回合已經結束,回合開頭與它吸收的排隊訊息都沒有這段原話;
 *   not-found    = 讀得到這個 session 的紀錄,但還沒有那一筆 / 那則排隊訊息(hook 當下就是這樣,見上方);
 *   unmeasured   = 找不到這個 session 的紀錄(雲端 session、別台電腦)—— 量不到,不是通過;
 *   no-reference = 沒有 prompt_id / session_id(舊版 hook、沒轉交這兩個欄位的入口)。
 * 只有 user 算數;其餘一律不算(fail closed),呼叫端照 reason 說出來。
 * 回合開頭那一筆字對不上時不拒(那一筆是回合的開頭,可能是排程 / 別的 session 開的回合;user 的話在排隊訊息裡),改找排隊訊息;
 * 開頭只是「含」原話、來源又不是 user 的也一樣(規格核對 r2 必修 1:那種回合開頭常提到發版),只有整則等於原話才照開頭的來源判。
 * recordedAt = 收據記下的時間(排隊訊息對不上編號時的時間窗);transcripts = 呼叫端另外給的紀錄檔(hook 當下的快照);
 * roots = 找 session 紀錄的資料夾(transcriptRoots)。
 */
export function consentPromptProvenance({ promptId, sessionId, quote, recordedAt = null, transcripts = [], roots = transcriptRoots() } = {}) {
  if (!REFERENCE_ID.test(String(promptId ?? '')) || !REFERENCE_ID.test(String(sessionId ?? ''))) {
    return { status: 'no-reference', reason: '收據沒有記下是哪一則訊息(prompt_id / session_id),確認不了是不是 user 本人打的字' }
  }
  const files = [...new Set([...transcripts.filter(Boolean), ...findSessionTranscripts([String(sessionId).toLowerCase()], roots)])]
    .filter((file) => existsSync(file))
  const key = quoteKey(quote)
  const recorded = Date.parse(String(recordedAt ?? ''))
  let read = 0
  let openTurn = null
  let endedTurn = null
  for (const file of files) {
    let text
    try { text = readFileSync(file, 'utf8'); read += 1 } catch { continue }
    const record = promptRecordOfTranscript(text, promptId)
    // 回合開頭那一筆什麼時候能拿來下結論(規格核對 r2 必修 1):字**整則等於**原話(hook 的原話就是 stdin 整則 prompt;事故那則排程提示
    // 整則相等 → 照舊當場拒),或來源是 user 而且字含原話(貼圖附字等)。只是「含」原話、來源不是 user 的 —— 別的 session / 背景通知 /
    // 排程開的回合開頭也提到「發版」,user 的「發版」是 AI 忙時送來、被這一回合吸收的 —— 不下結論,往下找排隊訊息。
    const recordKey = record && key ? quoteKey(plainText(record.message?.content)) : ''
    const recordOrigin = record && key ? promptRecordOrigin(record) : null
    if (record && key && (recordKey === key || (recordOrigin.origin === 'user' && recordKey.includes(key)))) {
      const at = record.timestamp ?? ''
      const { origin, reason } = recordOrigin
      if (origin === 'unlabeled') return { status: 'unlabeled', reason: `對話紀錄裡 prompt_id ${promptId} 那一則確認不了是 user 打的字(${reason})`, file, at }
      if (origin !== 'user') return { status: 'not-user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則的來源是「${reason}」`, file, at }
      const said = userVoiceText(record)
      if (!said) return { status: 'not-user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則的內文是通知 / 摘要`, file, at }
      if (!quoteKey(said).includes(key)) return { status: 'mismatch', reason: `對話紀錄裡 prompt_id ${promptId} 那一則 user 說的話不含收據的原話(原話在轉述 / 通知框裡)`, file, at }
      return { status: 'user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則是 user 打的字(${reason})`, file, at, voice: said, mergedHint: mergedSendHint(record) }
    }
    const queued = queuedConsentProvenance(text, { promptId, key, recorded, allowWindow: !record })
    if (queued) return { ...queued, file }
    if (record) {
      if (turnHasEnded(text, promptId)) endedTurn ??= file
      else openTurn ??= file
    }
  }
  if (openTurn) return { status: 'not-found', reason: `prompt_id ${promptId} 那一回合的開頭不是這段原話;AI 忙時送來的訊息要等被回合吸收後才寫進紀錄,還沒有字相同的那一則`, file: openTurn }
  if (endedTurn) return { status: 'mismatch', reason: `prompt_id ${promptId} 那一回合已經結束,回合開頭與它吸收的排隊訊息都沒有這段原話`, file: endedTurn }
  return read
    ? { status: 'not-found', reason: `session ${sessionId} 的對話紀錄裡還沒有 prompt_id ${promptId} 那一則` }
    : { status: 'unmeasured', reason: `本機找不到 session ${sessionId} 的對話紀錄(量不到,不算通過)` }
}

// ── agent 手動落地只帶 session 編號(0.1.0-beta.168 包 consentrel ⑤;BL-466)──────────────────────────────────────────
// 改前 release:consent 不帶編號就不對紀錄、照記:agent 拿排程提示裡的「發版」跑一次,收據跟 user 說的一樣算數。改後手動落地一律要
// session 編號;不知道那一則的 prompt_id 時,在那個 session 的紀錄裡依原話找 user 打的那一則(AI 忙時送來的排隊訊息也算)。
// 比 legacyConsentProvenance(整份紀錄依原話 + 記下時間前 15 分鐘)窄:只看那一個 session,而且不靠時間窗 —— agent 落地常在 user 說完
// 好幾輪之後,時間窗會把真的那一則漏掉;也不靠「整則等於原話」—— user 那一則常是「看過預覽了，可以改，發版」,agent 取其中一段。
// 取一段就要防取錯段:user 那一則整則要判得出是發版同意(與 hook 同一支 classifyConsentPrompt;「不要發版」裡取「發版」兩字不算),
// 而且那之後 user 沒有再說撤回(排程 / 代理送的撤回不算,同包 ③)。

/**
 * 這一筆是 user 分幾次送出、被併在一起的(Claude Code 紀錄多一個 mergedSendUuids 欄位)→ 給人看的一句提示,否則空字串(BL-1042)。
 * 只改提示、不改判定:整則照舊判一次,不拆開救 —— 後面那句是不是在收回,字詞列不完,救錯一次就是沒同意就發版。
 */
export const mergedSendHint = (entry) => (Array.isArray(entry?.mergedSendUuids) && entry.mergedSendUuids.length
  ? ';這一則是兩則以上被併在一起送進來的,整則一起判 —— 請 user 單獨再說一次「發版」' : '')

/**
 * user 不是打在對話框、而是夾在工具結果裡的話:選項題的回答與選項旁自己打的備註(annotations 的 notes)、拒絕某個動作時順手打的字。
 * 夾在工具結果後面的字與圖。欄位照 Claude Code 的工具定義;錯誤訊息裡剛好有同一句英文的也會收(只列給人讀,寧可多列)。
 */
const REFUSAL_SAID = 'the user said:'
/** 一則裡不是文字的部分(手機傳的截圖常常只有圖):給人看的一句,沒有就空字串。 */
function attachedNote(content) {
  const others = Array.isArray(content) ? content.filter((block) => block?.type && !['text', 'tool_result'].includes(block.type)) : []
  return others.map((block) => (block.type === 'image' ? '[圖片,要打開看]' : `[附件 ${block.type},要打開看]`)).join('')
}

/** 紀錄寫明是排程 / 別台 / 背景通知 / 系統送的。沒見過的來源不算(列給人讀、排隊的不當成已送達);判得出是不是 user 仍只看 promptRecordOrigin。 */
const MACHINE_ORIGINS = ['task-notification', 'task_notification', 'peer', 'scheduled']
/** 整則從頭到尾就是背景通知的框(一個或連著幾個);框外有任何字就不算,照列。進到對話時前面會多一段系統說明,跟排隊那筆字不相等。 */
const ONLY_NOTIFICATION = /^\s*(?:<task-notification>(?:(?!<\/?task-notification>)[\s\S])*<\/task-notification>\s*)+$/u

function sentByMachine(entry) {
  const queued = entry.type === 'attachment' ? entry.attachment : null
  if (queued) return queued.isMeta === true || queued.commandMode === 'task-notification' || MACHINE_ORIGINS.includes(queued.origin?.kind)
  return entry.isCompactSummary === true || entry.isVisibleInTranscriptOnly === true || typeof entry.wakeupSource === 'string' || entry.isMeta === true
    || entry.promptSource === 'system' || typeof entry.sourceToolUseID === 'string' || [entry.turnOrigin, entry.origin?.kind].some((value) => MACHINE_ORIGINS.includes(value))
}

function saidInToolResult(entry) {
  const { answers = null, annotations = null } = entry.toolUseResult && typeof entry.toolUseResult === 'object' ? entry.toolUseResult : {}
  const questions = [...new Set([...Object.keys(answers ?? {}), ...Object.keys(annotations ?? {})])]
  const lines = questions.map((question) => {
    const notes = annotations?.[question]?.notes
    return `${question} → ${[answers?.[question] ?? '(沒選)'].flat().join('、')}${notes ? `(備註:${notes})` : ''}`
  })
  const refusals = entry.message.content.filter((block) => block?.type === 'tool_result' && block.is_error === true)
    .map((block) => plainText(block.content)).filter((text) => text.includes(REFUSAL_SAID))
    .map((text) => ({ kind: 'refusal', raw: text.slice(text.indexOf(REFUSAL_SAID) + REFUSAL_SAID.length).trim() }))
  const beside = sentByMachine(entry) ? '' : [plainText(entry.message.content), attachedNote(entry.message.content)].filter((text) => text.trim()).join('\n')
  // said = 這則裡 user 自己選的、打的(不含題目文字):之後有沒有收回只看這一段
  const picked = questions.flatMap((question) => [answers?.[question], annotations?.[question]?.notes].flat()).filter(Boolean).join('\n')
  return [...(lines.length ? [{ kind: 'answer', raw: lines.join('\n'), said: picked }] : []), ...refusals, ...(beside ? [{ kind: 'beside', raw: beside }] : [])]
}

/**
 * session 紀錄裡時間不晚於 until 的每一則訊息(prompt 本身與 AI 忙時送來的排隊訊息;子代理紀錄不收),附來源判定與 user 說的話
 *(voice,只有 user 打的才有)。回傳 { said(依時間由舊到新), read(讀到幾份紀錄), sent(每一次送出的排隊紀錄), waiting(其中還沒進到對話的) }。
 * 只帶 session 那條路(consentSessionProvenance)與帶編號落地的「之後沒有再撤回」(consentWithdrawnAfter)共用。
 */
function sessionMessages({ sessionId, until, transcripts, roots, policy, answers = null }) {
  const files = [...new Set([...transcripts.filter(Boolean), ...findSessionTranscripts([String(sessionId).toLowerCase()], roots)])].filter((file) => existsSync(file))
  const said = []
  const waiting = []
  let read = 0
  let unreadable = 0
  for (const file of files) {
    let text
    try { text = readFileSync(file, 'utf8'); read += 1 } catch { continue }
    let turn = null
    for (const line of text.split('\n')) {
      if (!line.startsWith('{')) continue
      let entry
      try { entry = JSON.parse(line) } catch { unreadable += 1; continue }
      if (typeof entry?.promptId === 'string') turn = entry.promptId
      if (entry?.isSidechain === true) continue
      if (answers && entry?.type === 'user' && hasToolResult(entry.message?.content)) {
        const time = Date.parse(String(entry.timestamp ?? ''))
        const items = saidInToolResult(entry)
        if (items.length && !Number.isFinite(time)) unreadable += 1
        if (time <= until) for (const item of items) answers.push({ at: entry.timestamp, time, ...item })
        continue
      }
      if (entry?.type === 'queue-operation' && entry.operation === 'enqueue') {
        const time = Date.parse(String(entry.timestamp ?? ''))
        if (!Number.isFinite(time)) unreadable += 1
        waiting.push({ at: entry.timestamp, time, voice: userVoiceOfPrompt(plainText(entry.content), policy), raw: plainText(entry.content), note: attachedNote(entry.content) })
        continue
      }
      const queued = entry?.type === 'attachment' && entry.attachment?.type === 'queued_command' ? entry.attachment : null
      let raw
      let at
      if (queued) { raw = plainText(queued.prompt); at = queued.timestamp ?? entry.timestamp }
      else if (entry?.type === 'user' && entry.message?.role === 'user' && !hasToolResult(entry.message.content)) { raw = plainText(entry.message.content); at = entry.timestamp }
      else continue
      const time = Date.parse(String(at ?? ''))
      if (!Number.isFinite(time)) unreadable += 1
      if (!Number.isFinite(time) || time > until) continue
      const { origin, reason } = promptRecordOrigin(entry)
      const voice = origin === 'user' ? userVoiceOfPrompt(userVoiceText(entry), policy) : ''
      // 紀錄有沒有寫明是誰送的(排隊訊息沒寫 origin 時,promptRecordOrigin 判 not-user —— 記同意時對,判「不是 user 收回的」時不夠)
      const known = origin === 'user' || sentByMachine(entry)
      const note = attachedNote(queued ? queued.prompt : entry.message.content)
      said.push({ file, at, time, origin, known, reason, raw, voice, note, mergedHint: mergedSendHint(entry), promptId: queued ? turn : (entry.promptId ?? turn) })
    }
  }
  said.sort((a, b) => a.time - b.time)
  // 已經進到對話的那些,來源看對話那一筆(排隊紀錄沒寫是誰送的);waiting 只留還沒進到對話的,sent = 全部(對送出時間用)。
  // 分不出就留在 waiting(先停、請 user 再說一次):沒寫來源的那一則不算已送達;user 那一則要是他自己打的字(貼上、引用同一句不算);
  // 排程 / 代理送的要整則相等,而且一則只抵一筆排隊(同一句排了兩筆,另一筆可能是 user 的)
  const used = new Set()
  const delivered = (row) => {
    const arrived = said.filter((item) => item.time >= row.time - 1000)
    if (!row.raw.trim()) return arrived.some((item) => item.origin === 'user' && !item.raw.trim() && item.note === row.note) // 只有圖的
    if (arrived.some((item) => item.origin === 'user' && arrivedIn(withoutPaste(item.voice), withoutPaste(row.voice)))) return true
    const other = arrived.find((item) => item.origin !== 'user' && item.known && !used.has(item) && quoteKey(item.raw) === quoteKey(row.raw))
    if (other) used.add(other)
    return Boolean(other)
  }
  return { said, read, unreadable, sent: waiting, waiting: waiting.filter((row) => !delivered(row)) }
}

/** 一則 user 訊息照發版同意判準的判定(記在那一則上,同一則不重判)。 */
const consentVerdictOf = (item, policy) => (item.verdict ??= classifyConsentPrompt(item.voice, policy).verdict)

const withoutPaste = (text) => String(text ?? '').replace(PASTED_CONTENT, '\n')

/** 排隊的那段字是不是已經在進到對話的這一則裡:整則相等,或是完整的一段(幾則併成一則,各佔幾行)。 */
function arrivedIn(said, sent) {
  const lines = (text) => `\n${String(text).split('\n').map(quoteKey).filter(Boolean).join('\n')}\n`
  return Boolean(quoteKey(sent)) && lines(said).includes(lines(sent))
}

/** 那一則送出的時間:同一句話最近一筆排隊紀錄(在它進對話前 CONSENT_QUEUED_WINDOW_MS 內、沒被更早的同一句用掉);沒有 → 它自己的時間。 */
function sentTimeOf(item, said, waiting) {
  const same = (other) => quoteKey(other.voice) === quoteKey(item.voice)
  const row = waiting.filter((one) => one.time <= item.time && item.time - one.time <= CONSENT_QUEUED_WINDOW_MS && same(one)
    && !said.some((other) => other !== item && other.time >= one.time && other.time < item.time && same(other))).at(-1)
  return row ? row.time : item.time
}

/**
 * 「之後 user 沒有再撤回」(純函式):said(sessionMessages 的結果)裡時間晚於 afterMs、user 打的、整則判為撤回或「等…再發版」的第一則;
 * 沒寫「發版」兩字的單獨收回(「先不要」「算了」「等我看完」,retractionIn)也算。waiting = 送出了、還沒進到對話的那些,也要看:
 * AI 忙著發版時 user 說的「先不要」只在這裡;那裡看不出是誰送的 → undelivered(先擋,進到對話後再照來源定)。沒有 → null。
 * 排程 / 代理 / 系統送的「不要發版」不算(那種撤回由同包 ③ 的撤回結算還原)。只帶 session 那條路與帶編號的落地共用這一支。
 */
export function laterUserWithdrawal(said, afterMs, policy = loadConsentPolicy(), { sent = [], waiting = [], answers = [] } = {}) {
  // 同意那一則可能排過隊:它送出之後、進對話之前送來的「先不要」,時間比 afterMs 早 —— 拿雙方的送出時間比(只多抓:時間晚於 afterMs 的一律算)
  const own = said.find((item) => item.time === afterMs && item.origin === 'user' && item.voice)
  const from = own ? sentTimeOf(own, said, sent) : afterMs
  const takesBack = (item) => item !== own && (item.time > afterMs || (item.sentTime ??= sentTimeOf(item, said, sent)) >= from) && Boolean(item.voice) && (['withdraw', 'deferred'].includes(consentVerdictOf(item, policy)) || Boolean(retractionIn(item.voice, policy)) || Boolean(releaseHoldIn(item.voice, policy)))
  // 選項題的回答與備註、拒絕動作時打的字、夾在工具結果後面的字也是 user 在同意之後說的(BL-1577)
  const aside = answers.filter((item) => item.time > from).map((item) => ({ at: item.at, time: item.time, voice: userVoiceOfPrompt(item.said ?? item.raw, policy) }))
    .find((item) => item.voice && (['withdraw', 'deferred'].includes(consentVerdictOf(item, policy)) || retractionIn(item.voice, policy) || releaseHoldIn(item.voice, policy)))
  const heard = said.find((item) => item.origin === 'user' && takesBack(item))
  if (heard && (!aside || heard.time <= aside.time)) return heard
  if (aside) return aside
  const queued = waiting.find((item) => item.time > from && takesBack(item))
  return queued ? { ...queued, undelivered: true } : null
}

const withdrawnLaterReason = (sessionId, at, later) => `session ${sessionId} 裡你 ${at} 說的那一則之後,${later.at} 又說了「${oneLine(later.voice)}」(撤回在後;${later.undelivered ? '還沒進到對話、還不知道是不是你打的,先停;是你打的又真的要發版' : '真的要發版'},請再說一次「發版」)`

/**
 * session 紀錄裡依原話找 user 打的那一則。回傳 { status, reason, file?, at?, promptId? }(promptId = 那一則的編號;排隊訊息 = 吸收它的那一回合):
 *   user         = 有 user 打的、整則是發版同意、含這段原話的那一則(取最近的),之後 user 沒有再說撤回;
 *   withdrawn    = 對到了,但那之後 user 說了撤回(laterUserWithdrawal);
 *   mismatch     = user 打的那一則含這段字,但整則不是發版同意(問句 / 否定 / 條件 / 只是提到);
 *   not-user / unlabeled = 只有排程 / 代理 / 系統送的(或分不出是誰的)那一則含這段字;
 *   not-found    = 讀得到紀錄,沒有任何一則含這段字;unmeasured = 本機找不到這個 session 的紀錄;no-reference = 沒有 session 編號或原話。
 * 只看收據記下時間(recordedAt,沒給 = 現在)加 CONSENT_RECORD_SKEW_MS 以前的紀錄。只有 user 算數。
 */
export function consentSessionProvenance({ sessionId, quote, recordedAt = null, transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const key = quoteKey(quote)
  if (!REFERENCE_ID.test(String(sessionId ?? '')) || !key) return { status: 'no-reference', reason: '沒有 session 編號或原話,找不了對話紀錄' }
  const recordedMs = Date.parse(String(recordedAt ?? ''))
  const until = (Number.isFinite(recordedMs) ? recordedMs : Date.now()) + CONSENT_RECORD_SKEW_MS
  const answers = []
  const { said, read, sent, waiting } = sessionMessages({ sessionId, until, transcripts, roots, policy, answers })
  if (!read) return { status: 'unmeasured', reason: `本機找不到 session ${sessionId} 的對話紀錄(量不到,不算通過)` }
  const users = said.filter((item) => item.origin === 'user' && item.voice && quoteKey(item.voice).includes(key))
  const consents = users.filter((item) => consentVerdictOf(item, policy) === 'consent')
  if (consents.length) {
    const best = consents[consents.length - 1]
    const later = laterUserWithdrawal(said, best.time, policy, { sent, waiting, answers })
    if (later) return { status: 'withdrawn', reason: withdrawnLaterReason(sessionId, best.at, later), file: best.file, at: best.at }
    return { status: 'user', reason: `session ${sessionId} 裡 ${best.at} 那一則是你打的字、整則是發版同意(${best.reason})`, file: best.file, at: best.at, promptId: best.promptId }
  }
  if (users.length) {
    const last = users[users.length - 1]
    return { status: 'mismatch', reason: `session ${sessionId} 裡你 ${last.at} 打的那一則含這段字,但整則不是發版同意(判為 ${consentVerdictOf(last, policy)})${last.mergedHint}`, file: last.file, at: last.at }
  }
  const others = said.filter((item) => item.origin !== 'user' && quoteKey(item.raw).includes(key))
  if (others.length) {
    const last = others[others.length - 1]
    return { status: last.origin === 'unlabeled' ? 'unlabeled' : 'not-user', reason: `session ${sessionId} 裡含這段字的只有 ${last.at} 那一則,來源是「${last.reason}」`, file: last.file, at: last.at }
  }
  return { status: 'not-found', reason: `session ${sessionId} 的對話紀錄裡找不到含這段原話的那一則` }
}

/**
 * 帶 prompt_id 的落地對到 user 打的那一則(at = 那一則在紀錄裡的時間)之後,同一個 session 到收據記下時間(recordedAt + CONSENT_RECORD_SKEW_MS)
 * 為止,user 有沒有再說撤回 —— 與只帶 session 那條路同一支 laterUserWithdrawal(0.1.0-beta.168 包 consentrel 取捨 4 同族:改前帶 --prompt-id
 * 指向 user 早先那一則「發版」,之後 user 說過「不要發版」也照記)。回傳:
 *   null                              = 讀得到紀錄、那之後 user 沒有再說撤回;
 *   { status: 'withdrawn', reason, at } = 撤回在後;
 *   { status: 'unmeasured', reason }    = 量不到(那一則沒有時間、沒有 session 編號、或讀不到這個 session 的紀錄)—— 沒看到不等於沒有撤回,不放行。
 */
export function consentWithdrawnAfter({ sessionId, at, recordedAt = null, transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const afterMs = Date.parse(String(at ?? ''))
  if (!REFERENCE_ID.test(String(sessionId ?? '')) || !Number.isFinite(afterMs)) {
    return { status: 'unmeasured', reason: '對到的那一則沒有時間(或沒有 session 編號),排不出之後 user 有沒有再說撤回' }
  }
  const recordedMs = Date.parse(String(recordedAt ?? ''))
  const until = (Number.isFinite(recordedMs) ? recordedMs : Date.now()) + CONSENT_RECORD_SKEW_MS
  const answers = []
  const { said, read, sent, waiting } = sessionMessages({ sessionId, until, transcripts, roots, policy, answers })
  if (!read) return { status: 'unmeasured', reason: `本機找不到 session ${sessionId} 的對話紀錄,確認不了之後 user 有沒有再說撤回` }
  const later = laterUserWithdrawal(said, afterMs, policy, { sent, waiting, answers })
  return later ? { status: 'withdrawn', reason: withdrawnLaterReason(sessionId, at, later), at: later.at, ...(later.undelivered ? { undelivered: true } : {}) } : null
}

/** 看得懂的字數:只數字母、文字、數字;空白、標點、符號、看不見的字元(零寬、填充字)都不算。 */
const legibleLength = (text) => (String(text ?? '').replace(/\p{Default_Ignorable_Code_Point}/gu, '').match(/[\p{L}\p{N}]/gu) ?? []).length
/** 一筆放行有沒有寫到能讀:理由至少 releaseConsent.holdRulingReasonMinCharacters 個字(release-workflow.json)、判定人至少 1 個字。寫收據(consent-rule)與讀收據共用這一支。 */
export const holdRulingWritten = (one, policy = loadConsentPolicy()) => legibleLength(one?.reason) >= policy.holdRulingReasonMinCharacters && legibleLength(one?.by) >= 1
const holdRulingKey = (at, quote) => `${Date.parse(String(at ?? ''))}|${quoteKey(quote)}`

/**
 * 第二級:同意那一則與之後 user 說的話裡,帶暫停 / 猶豫的詞、但不是明確收回發版的那些(講別件事或判不出)→ 協調者沒逐句寫明前不得合併。
 * rulings = 收據裡已寫的 [{ quote: 整則原話, at: 那一則的時間, reason, by }];時間與整則原話都相等才算寫過 —— 同樣的字之後再說一次是另一句,要另外判。讀不到紀錄由收回判定那一支回 unmeasured,這裡回空。
 * 回傳 [{ at, text, cue }](由舊到新)。明確收回的不在這裡(consentWithdrawnAfter),寫理由也放不過。
 */
export function consentHoldsToRule({ sessionId, at, recordedAt = null, rulings = [], transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const afterMs = Date.parse(String(at ?? ''))
  if (!REFERENCE_ID.test(String(sessionId ?? '')) || !Number.isFinite(afterMs)) return []
  const recordedMs = Date.parse(String(recordedAt ?? ''))
  const until = (Number.isFinite(recordedMs) ? recordedMs : Date.now()) + CONSENT_RECORD_SKEW_MS
  const answers = []
  const { said, read, sent, waiting } = sessionMessages({ sessionId, until, transcripts, roots, policy, answers })
  if (!read) return []
  const own = said.find((item) => item.time === afterMs && item.origin === 'user' && item.voice)
  const from = own ? sentTimeOf(own, said, sent) : afterMs
  const later = [
    ...said.filter((item) => item.origin === 'user' && (item === own || item.time > afterMs || sentTimeOf(item, said, sent) >= from)),
    ...waiting.filter((item) => item.time > from),
    ...answers.filter((item) => item.time > from).map((item) => ({ at: item.at, time: item.time, voice: userVoiceOfPrompt(item.said ?? item.raw, policy) })),
  ]
  const ruled = new Set((Array.isArray(rulings) ? rulings : []).filter((one) => holdRulingWritten(one, policy)).map((one) => holdRulingKey(one.at, one.quote)))
  return later.filter((item) => item.voice && holdIn(item.voice, policy) && !releaseHoldIn(item.voice, policy) && !ruled.has(holdRulingKey(item.at, item.voice)))
    .sort((a, b) => a.time - b.time).map((item) => ({ at: item.at, text: item.voice, cue: holdIn(item.voice, policy) }))
}

/**
 * 同意之後 user 還說了什麼,逐則原文(合併前印給人讀;只列、不判斷):字詞清單列不完,「是不是太趕了?」這種要人看意思。
 * 收 user 打的、紀錄沒寫是誰打的、選項題的回答與備註、拒絕動作時打的字、還在排隊的;排程 / 代理 / 系統送的只給則數。起點同 laterUserWithdrawal(同意的送出時間)。
 * 回傳 { status: 'read' | 'unmeasured', reason?, items: [{ at, time, text, kind, merged }], others, unreadable }(由舊到新)。
 */
export function messagesAfterConsent({ sessionId, at, until = Date.now(), transcripts = [], roots = transcriptRoots(), policy = loadConsentPolicy() } = {}) {
  const afterMs = Date.parse(String(at ?? ''))
  const none = { items: [], others: 0, unreadable: 0 }
  if (!REFERENCE_ID.test(String(sessionId ?? '')) || !Number.isFinite(afterMs)) return { ...none, status: 'unmeasured', reason: '同意的收據沒有時間或沒有 session 編號' }
  const answers = []
  const { said, read, unreadable, sent, waiting } = sessionMessages({ sessionId, until, transcripts, roots, policy, answers })
  if (!read) return { ...none, status: 'unmeasured', reason: `本機找不到 session ${sessionId} 的對話紀錄` }
  const own = said.find((item) => item.time === afterMs && item.origin === 'user' && item.voice)
  const from = own ? sentTimeOf(own, said, sent) : afterMs
  // 同意那一則是兩則以上併成的 → 它自己也列(標併):併在後面那幾句是同意之後送的,整則仍判同意時不列就看不到
  const later = said.filter((item) => (item !== own || item.mergedHint) && (item.time > afterMs || sentTimeOf(item, said, sent) >= from))
  const withNote = (item) => [item.raw, item.note].filter((text) => text?.trim()).join('\n')
  const listed = later.filter((item) => item.origin === 'user' || !item.known)
  const queued = waiting.filter((item) => item.time > from && item.time <= until)
  // 整則都是代理 / 子代理 / 背景通知的框、框外沒有字(BL-1577 (2))→ 只給則數
  const machineOnly = (item) => ONLY_NOTIFICATION.test(item.raw) || (Boolean(item.raw.trim()) && !userVoiceOfPrompt(item.raw, policy))
  const items = [
    ...listed.map((item) => ({ at: item.at, time: item.time, text: withNote(item), kind: item.origin === 'user' ? 'user' : 'unlabeled', merged: Boolean(item.mergedHint) })),
    ...answers.filter((item) => item.time > from).map((item) => ({ at: item.at, time: item.time, text: item.raw, kind: item.kind, merged: false })),
    ...queued.filter((item) => !machineOnly(item)).map((item) => ({ at: item.at, time: item.time, text: withNote(item), kind: 'queued', merged: false })),
  ].filter((item) => item.text.trim()).sort((a, b) => a.time - b.time)
  return { status: 'read', items, others: later.length - listed.length + queued.filter((item) => machineOnly(item) && !later.some((one) => quoteKey(one.raw).includes(quoteKey(item.raw)))).length, unreadable }
}

// ── 舊版 hook 記的收據(2026-12-18 規格核對 r1 必修 4)──────────────────────────────────────────────────────────────
// 0.1.0-beta.167 以前的 record_release_consent.sh 不轉交 prompt_id / session_id,收據只有原話(quote)與記下時間(recordedAt)。
// user 說「發版」時跑的是 session 所在 repo 的 hook,主 repo 停在已發布的上一版 → 這一版的同意仍由舊 hook 記成舊格式,
// 由這一版的 release:auto 讀(GOVERNANCE_RELEASE_CONSENT_DIR 指回主 repo 的同意資料夾)。不得要 user 重講:拿原話 + 記下時間
// 對本機紀錄核一次 —— 字與原話相同(拿掉空白後整則相等)、時間在記下前 CONSENT_QUEUED_WINDOW_MS 內(到記下後 CONSENT_RECORD_SKEW_MS)
// 的每一則(prompt 本身,或 AI 忙時送來的排隊訊息),照 promptRecordOrigin 判:
//   全部是 user 打的 → user(取時間最近那一則);全部不是 → 照最近那一則判(not-user / unlabeled,讀同意的一方可丟掉);
//   兩種都有 → ambiguous(分不出收據是哪一則:不算、不丟,改走手動落地帶編號)。
// 只看那段時間內有寫入的紀錄檔(檔案修改時間不早於窗的起點)。

/** 每個專案資料夾最上層、修改時間不早於 sinceMs 的紀錄檔(子代理紀錄不收)。 */
export function recentSessionTranscripts(roots = transcriptRoots(), sinceMs = 0) {
  const found = []
  for (const root of roots) {
    let projects = []
    try { projects = readdirSync(root) } catch { continue }
    for (const project of projects) {
      const dir = join(root, project)
      let names = []
      try { if (!statSync(dir).isDirectory()) continue; names = readdirSync(dir) } catch { continue }
      for (const name of names) {
        if (!name.endsWith('.jsonl')) continue
        const file = join(dir, name)
        try { if (statSync(file).mtimeMs >= sinceMs) found.push(file) } catch { /* 讀不到就略過 */ }
      }
    }
  }
  return found
}

export function legacyConsentProvenance({ quote, recordedAt, roots = transcriptRoots() } = {}) {
  const key = quoteKey(quote)
  const recorded = Date.parse(String(recordedAt ?? ''))
  if (!key || !Number.isFinite(recorded)) return { status: 'no-reference', reason: '舊版 hook 的收據沒有原話或記下時間,對不了對話紀錄' }
  // 先用原話裡最長、JSON 不會跳脫的一段篩行(紀錄一行一筆 JSON;中文與空白以外的字照原樣寫),再解析比對
  const segment = String(quote).trim().split(/[\s"\\\u0000-\u001f]+/u).sort((a, b) => b.length - a.length)[0] || ''
  const matches = []
  let read = 0
  for (const file of recentSessionTranscripts(roots, recorded - CONSENT_QUEUED_WINDOW_MS)) {
    let text
    try { text = readFileSync(file, 'utf8'); read += 1 } catch { continue }
    for (const line of text.split('\n')) {
      if (!line.startsWith('{') || (segment && !line.includes(segment))) continue
      let entry
      try { entry = JSON.parse(line) } catch { continue }
      const queued = entry?.type === 'attachment' && entry.attachment?.type === 'queued_command' ? entry.attachment : null
      let said
      let at
      if (queued) { said = plainText(queued.prompt); at = queued.timestamp ?? entry.timestamp }
      else if (entry?.type === 'user' && entry.message?.role === 'user' && !hasToolResult(entry.message.content)) { said = plainText(entry.message.content); at = entry.timestamp }
      else continue
      if (quoteKey(said) !== key || !withinWindow(at, recorded, CONSENT_QUEUED_WINDOW_MS)) continue
      matches.push({ entry, file, at, ...promptRecordOrigin(entry) })
    }
  }
  if (!read) return { status: 'unmeasured', reason: '本機找不到那段時間有寫入的對話紀錄(量不到,不算通過)' }
  if (!matches.length) {
    return { status: 'not-found', reason: `對話紀錄裡找不到字與原話相同、時間在收據記下(${recordedAt})前 ${CONSENT_QUEUED_WINDOW_MS / 60000} 分鐘內的那一則` }
  }
  const distance = (item) => Math.abs(Date.parse(String(item.at)) - recorded)
  matches.sort((a, b) => distance(a) - distance(b))
  const where = (item) => `session ${String(item.entry.sessionId ?? item.file).slice(0, 8)} ${item.at}`
  const users = matches.filter((item) => item.origin === 'user')
  const others = matches.filter((item) => item.origin !== 'user')
  if (!others.length) {
    const [best] = users
    return { status: 'user', reason: `舊版 hook 記的;對到 ${where(best)} 那一則是你打的字(${best.reason})`, file: best.file, at: best.at,
      sessionId: best.entry.sessionId ?? null, promptId: best.entry.promptId ?? null }
  }
  if (!users.length) {
    const [best] = others
    return { status: best.origin === 'unlabeled' ? 'unlabeled' : 'not-user', reason: `舊版 hook 記的;對到 ${where(best)} 那一則,來源是「${best.reason}」`, file: best.file, at: best.at }
  }
  return { status: 'ambiguous', reason: `舊版 hook 記的;那段時間字相同的有 ${users.length} 則是你打的、${others.length} 則不是(${others[0].reason}),分不出收據是哪一則` }
}
