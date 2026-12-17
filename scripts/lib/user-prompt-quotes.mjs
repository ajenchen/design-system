// user-prompt-quotes.mjs —— 登記進待辦正本的 user 原話,拿本機對話紀錄逐字對(BL-314 (1)「原話進正本」;governance/backlog/README.md 第 11 條)。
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
import { loadConsentPolicy, userVoiceOfPrompt } from './release-consent-language.mjs'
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
const keyMatches = (promptKey, key) => (key.length >= QUOTE_MIN_CHARS ? promptKey.includes(key) : promptKey === key)

/** ref 裡的 session 編號(8 碼十六進位起頭,後面可接完整 UUID)。commit 短碼也長這樣 —— 只有本機真的找得到那份紀錄才算數。 */
export function sessionIdsOfRef(ref) {
  return [...new Set([...String(ref ?? '').matchAll(/(?<![0-9a-f])([0-9a-f]{8})(?:-[0-9a-f]{4}){0,3}(?:-[0-9a-f]{12})?(?![0-9a-f])/giu)].map((m) => m[1].toLowerCase()))]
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
  const hasToolResult = (content) => Array.isArray(content) && content.some((block) => block?.type === 'tool_result')
  const plainText = (content) => (typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n') : '')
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
//   登記過 = 訊息與某一則原話互相包含(原話不短於 QUOTE_MIN_CHARS 才拿子字串比,更短的要整則相等);
//   標過非任務 = 訊息與某一筆標記的原句互相包含(同一條規則);
//   兩者都不是、拿掉空白後不短於 QUOTE_MIN_CHARS、也不是純確認詞(release-workflow.json courtesyTails 與標點組成)→ 未判。
// 判「跟任務有沒有關」是協調者的事:未判的一律列出,登記進某一項的 source,或標非任務並寫理由,不判不收(merge-point --apply)。
// 只看 kind 'user'(轉進來的訊息不是 user 在這個 session 說的,由登記那一關的「轉述」規則管)。

/** 正本裡已登記的原話(source / userHold / parts.userQuote)與非任務標記的比對鍵。 */
export function judgedPromptKeys(doc) {
  const registered = []
  for (const item of doc.items || []) {
    for (const source of item.source || []) registered.push(quoteKey(source.quote))
    if (item.userHold) registered.push(quoteKey(item.userHold.quote))
    for (const part of item.parts || []) if (part.userQuote) registered.push(quoteKey(part.userQuote))
  }
  const nonTask = (doc.nonTaskPrompts || []).map((mark) => quoteKey(mark.quote))
  return { registered: registered.filter(Boolean), nonTask: nonTask.filter(Boolean) }
}

const mutual = (promptKey, key) => keyMatches(promptKey, key) || (promptKey.length >= QUOTE_MIN_CHARS && key.includes(promptKey))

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
  const { registered, nonTask } = judgedPromptKeys(doc)
  const seen = new Set()
  const out = []
  for (const prompt of prompts) {
    if (prompt.kind !== 'user') continue
    const key = quoteKey(prompt.text)
    if (key.length < QUOTE_MIN_CHARS || seen.has(key) || isAcknowledgementOnly(prompt.text, policy)) continue
    seen.add(key)
    if (registered.some((k) => mutual(key, k)) || nonTask.some((k) => mutual(key, k))) continue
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
  const registrations = []
  for (const item of doc.items || []) {
    ;(item.source || []).forEach((source, index) => registrations.push({ key: quoteKey(source.quote), judged: 'goal' in source, where: `${item.id} source[${index}]` }))
    if (item.userHold) registrations.push({ key: quoteKey(item.userHold.quote), judged: 'goal' in item.userHold, where: `${item.id} userHold` })
    for (const part of item.parts || []) if (part.userQuote) registrations.push({ key: quoteKey(part.userQuote), judged: false, where: `${item.id} parts` })
  }
  for (const mark of doc.nonTaskPrompts || []) registrations.push({ key: quoteKey(mark.quote), judged: 'goal' in mark, where: 'nonTaskPrompts' })
  const seen = new Set()
  const out = []
  for (const prompt of prompts) {
    if (prompt.kind !== 'user') continue
    const key = quoteKey(prompt.text)
    if (key.length < QUOTE_MIN_CHARS || seen.has(key) || isAcknowledgementOnly(prompt.text, policy)) continue
    seen.add(key)
    const matches = registrations.filter((entry) => entry.key && mutual(key, entry.key))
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

/**
 * 這則發版同意的原話是不是 user 本人打的字。回傳 { status, reason, file?, at? }:
 *   user         = 對話紀錄裡 prompt_id 那一筆的來源欄位寫明是 user 打的,而且字含這段原話;
 *   not-user     = 那一筆是排程 / 代理 / 背景通知 / 系統送的(promptRecordOrigin);
 *   unlabeled    = 那一筆沒有來源欄位 —— 確認不了,不算;
 *   mismatch     = 那一筆的字不含這段原話;
 *   not-found    = 讀得到這個 session 的紀錄,但還沒有那一筆(hook 當下就是這樣,見上方);
 *   unmeasured   = 找不到這個 session 的紀錄(雲端 session、別台電腦)—— 量不到,不是通過;
 *   no-reference = 沒有 prompt_id / session_id(舊版 hook、沒轉交這兩個欄位的入口)。
 * 只有 user 算數;其餘一律不算(fail closed),呼叫端照 reason 說出來。
 * transcripts = 呼叫端另外給的紀錄檔(hook 當下的快照);roots = 找 session 紀錄的資料夾(transcriptRoots)。
 */
export function consentPromptProvenance({ promptId, sessionId, quote, transcripts = [], roots = transcriptRoots() } = {}) {
  if (!REFERENCE_ID.test(String(promptId ?? '')) || !REFERENCE_ID.test(String(sessionId ?? ''))) {
    return { status: 'no-reference', reason: '收據沒有記下是哪一則訊息(prompt_id / session_id),確認不了是不是 user 本人打的字' }
  }
  const files = [...new Set([...transcripts.filter(Boolean), ...findSessionTranscripts([String(sessionId).toLowerCase()], roots)])]
    .filter((file) => existsSync(file))
  let read = 0
  for (const file of files) {
    let text
    try { text = readFileSync(file, 'utf8'); read += 1 } catch { continue }
    const record = promptRecordOfTranscript(text, promptId)
    if (!record) continue
    const at = record.timestamp ?? ''
    const { origin, reason } = promptRecordOrigin(record)
    if (origin === 'unlabeled') return { status: 'unlabeled', reason: `對話紀錄裡 prompt_id ${promptId} 那一則沒有來源欄位,確認不了是 user 打的字`, file, at }
    if (origin !== 'user') return { status: 'not-user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則的來源是「${reason}」`, file, at }
    const said = userVoiceText(record)
    if (!said) return { status: 'not-user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則的內文是通知 / 摘要`, file, at }
    const key = quoteKey(quote)
    if (!key || !quoteKey(said).includes(key)) return { status: 'mismatch', reason: `對話紀錄裡 prompt_id ${promptId} 那一則的字不含收據的原話`, file, at }
    return { status: 'user', reason: `對話紀錄裡 prompt_id ${promptId} 那一則是 user 打的字(${reason})`, file, at }
  }
  return read
    ? { status: 'not-found', reason: `session ${sessionId} 的對話紀錄裡還沒有 prompt_id ${promptId} 那一則` }
    : { status: 'unmeasured', reason: `本機找不到 session ${sessionId} 的對話紀錄(量不到,不算通過)` }
}
