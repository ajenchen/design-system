#!/usr/bin/env node
// Converts the latest genuine user message in a provider transcript into bounded,
// machine-readable design-edit authorization evidence. Denial and uncertainty always win.
//
// 規則出處(meta-patterns M7「接手不取代」):「使用者同意了沒有」原本由 AI 讀對話判,這支接手,但只擋得到一部分。放行 ≠ 他同意了:
// 哪些說法擋得到、哪些照樣放行,逐句寫在 failure-class-registry.json textOnlyRules(AI 仍要做);機器擋的只有下面 @implements 引到的「要不要 / 是否」,題目寫「建議」不算。
// @takes-over AGENTS.md#canonical-decision-authority 「**Decision／Engineering Authority**:user 只拍板產品／UI／UX SSOT 真取捨及可感知／產品語意變更(behavior/interaction/IA/visual/token/layout/content/a11y/canonical rules);核准 = user 在對話中對 **exact target + choice** 說可(**「我說可以就是可以,就是授權」— user 2026-08-04 verbatim**;最新一則 user 訊息的明確 blanket 授權即核准當下 pending 的 exact 提案)。引用/條件/舊 scope/跨 target 無效。」
// @takes-over packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「**問句 ≠ 同意**——user 問「這是 X 的情況?」是要澄清,不是核准。**AI 自己寫在決策頁「直接做」清單上、user 沒回應的句子 ≠ 同意;user「看過」≠ 同意**。單獨一句「可以 / OK」只算核准上一則訊息裡唯一那個講明對象與做法的提案;同時開著好幾個、沒指名哪一個 ≠ 同意;「做完 / 繼續」只算把已經同意的做完【AI 推導 2026-12-22】。」
// @takes-over packages/design-system/ds-canonical/skills/propose-options/SKILL.md#要 user 在選項間拍板,用結構化選擇題工具 「**規則**:凡要 user 在產品選項間拍板,一律結構化選擇題(題目裡寫 target 名;要改元件檔的題目點名要改的檔、直接問「用哪一個」,題目那一句不寫「要不要 / 是否 / 建議」—— 寫了,核准就對不到要改的檔;建議與理由寫在選項裡),不用散文列選項再等 user 打字。」
// @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#要 user 在選項間拍板,用結構化選擇題工具 「題目那一句不寫「要不要 / 是否」

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { accessSync, constants as fsConstants, existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve as resolvePath } from 'node:path'
import { fileURLToPath } from 'node:url'

function argument(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : null
}

function textContent(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter((item) => item && typeof item === 'object' && item.type !== 'tool_result')
    .map((item) => typeof item.text === 'string' ? item.text : '')
    .filter(Boolean)
    .join('\n')
}

function jsonValues(text) {
  const values = []
  let start = -1
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') { inString = true; continue }
    if (char === '{' || char === '[') {
      if (depth === 0) start = index
      depth += 1
    } else if (char === '}' || char === ']') {
      if (depth === 0) continue
      depth -= 1
      if (depth === 0 && start >= 0) {
        try { values.push(JSON.parse(text.slice(start, index + 1))) } catch {}
        start = -1
      }
    }
  }
  return values
}

function toolResultText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter((item) => item && typeof item === 'object' && item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
}

// 解析視窗:先只看尾端 4MiB(絕大多數 session 夠用),找不到任何真人訊息才逐級放大到整份。
// 2026-09-16 錨(fail-closed-forever):長 session 的 transcript 會長到數百 MB,user 那則指示會被
// 4MiB 硬截斷擠出視窗 → 閘回報 NO_USER_MESSAGE,之後**任何**改動都永久擋住,而且怎麼做都救不回來
// (同一筆操作在訊息還在視窗內時 approved、幾分鐘後就 blocked,判定隨檔案長大而漂移)。
// 放大視窗不放寬任何判準,只是把判準本來就該讀到的輸入還原;檔案本來就整份讀進記憶體,額外成本只有解析。
const TRANSCRIPT_PARSE_WINDOWS = [4, 16, 64, 256].map((mib) => mib * 1024 * 1024)

// 送進模型的那則 prompt 由誰送(2026-12-18 cronconsent;BL-693 / BL-699,2026-12-22):Claude Code 在每一筆 prompt 紀錄上寫來源欄位。
// 下面這張表是唯一住所,node(promptRecordOrigin)與 bash(_turn_boundary.sh 的 jq,用 sed 取出這幾行)讀同一份位元組,不再各寫一次。
// 由上往下,第一條符合的算數;沒有一條符合 = 沒有來源欄位(舊版紀錄、子代理派工單、Codex 紀錄)→ unlabeled、回合起點照內文判。
//   origin = 是不是 user 打的(user / not-user / unlabeled:分不出是誰);kind = 回合切片的種類(human / wake / meta,定義見 _turn_boundary.sh 檔頭)。
//   條件只有四種:is(值相等)、in(在清單裡)、notIn(是字串而且不在清單裡)、string(是字串)。originKind = origin.kind(有 origin 物件沒寫 kind → "無")。
// 量過的紀錄(只讀欄位):桌面 user 打的 = turnOrigin human + promptSource sdk;CLI = promptSource typed / queued;雲端 session(entrypoint
// remote_mobile,2026-12-22 實測)= turnOrigin human + promptSource sdk + origin.kind human,AI 忙時送來的 = queued_command(下方);
// Codex 200 份 595 筆沒有任何來源欄位。turnOrigin sdk = `claude -p` / Agent SDK 送的,呼叫的可能是 user 也可能是代理 → 確認不了。
// 排程叫醒(wakeupSource / turnOrigin scheduled)的 kind 是 wake 不是 meta:它在沒人看著的時候叫醒 AI 回一則,跟背景通知同一種。
// 壓縮摘要排第一:它的 turnOrigin 沿用被摘要那一回合。turnOrigin 是白名單:新出現的值一律不算 user(寧可少認,不可把機器送的字認成 user 說的)。
// 格式:每一行都要是合法 JSON(bash 直接交給 jq),最後一列不帶逗號。
const PROMPT_ORIGIN_RULES = [
  {"field":"isCompactSummary","is":true,"origin":"not-user","kind":"meta","reason":"對話壓縮摘要"},
  {"field":"isVisibleInTranscriptOnly","is":true,"origin":"not-user","kind":"meta","reason":"對話壓縮摘要"},
  {"field":"wakeupSource","string":true,"origin":"not-user","kind":"wake","reason":"排程觸發(wakeupSource={value})"},
  {"field":"turnOrigin","in":["task_notification","peer","scheduled"],"origin":"not-user","kind":"wake","reason":"turnOrigin={value}"},
  {"field":"originKind","in":["task-notification","peer"],"origin":"not-user","kind":"wake","reason":"origin.kind={value}"},
  {"field":"turnOrigin","notIn":["human","sdk"],"origin":"not-user","kind":"meta","reason":"turnOrigin={value}"},
  {"field":"originKind","notIn":["human"],"origin":"not-user","kind":"meta","reason":"origin.kind={value}"},
  {"field":"promptSource","is":"system","origin":"not-user","kind":"meta","reason":"系統送出的 prompt(promptSource=system)"},
  {"field":"isMeta","is":true,"origin":"not-user","kind":"meta","reason":"系統注入(isMeta)"},
  {"field":"sourceToolUseID","string":true,"origin":"not-user","kind":"meta","reason":"掛在工具呼叫上的注入"},
  {"field":"turnOrigin","is":"sdk","origin":"unlabeled","kind":"human","reason":"turnOrigin=sdk(claude -p / SDK 送的,分不出是 user 還是代理)"},
  {"field":"turnOrigin","is":"human","origin":"user","kind":"human","reason":"turnOrigin=human"},
  {"field":"originKind","is":"human","origin":"user","kind":"human","reason":"origin.kind=human"}
]

function promptOriginRule(record) {
  const originKind = record.origin && typeof record.origin === 'object' ? record.origin.kind ?? '無' : null
  for (const rule of PROMPT_ORIGIN_RULES) {
    const value = rule.field === 'originKind' ? originKind : record[rule.field]
    const text = typeof value === 'string'
    if ('is' in rule ? value === rule.is : rule.in ? rule.in.includes(value) : rule.notIn ? text && !rule.notIn.includes(value) : text) {
      return { ...rule, reason: rule.reason.replace('{value}', value) }
    }
  }
  return null
}

/**
 * 這筆紀錄的來源判定(唯一住所;userVoiceText、發版同意的來源核對、merge-point 的原話核對都經這一支)。
 * 回傳 { origin: 'user' | 'not-user' | 'unlabeled', reason }:
 *   user      = 來源欄位寫明是 user 打的(turnOrigin human,或 origin.kind human);
 *   not-user  = 來源欄位寫明不是(見上方對照),或根本不是 user 角色的紀錄;
 *   unlabeled = 沒有任何來源欄位(舊版紀錄、子代理派工單、Codex 紀錄),或來源欄位分不出是誰(turnOrigin sdk):呼叫端自己決定要不要收 ——
 *               userVoiceText 收沒有來源欄位的(再過內文判斷)、不收 turnOrigin sdk(BL-699);發版同意的來源核對兩種都不收(量不到就不算 user)。
 */
export function promptRecordOrigin(record) {
  if (!record || typeof record !== 'object') return { origin: 'not-user', reason: '不是一筆紀錄' }
  const attachment = record.type === 'attachment' ? record.attachment : null
  if (attachment) {
    if (attachment.type !== 'queued_command') return { origin: 'not-user', reason: `附件 ${attachment.type}` }
    if (attachment.commandMode !== 'prompt') return { origin: 'not-user', reason: `排隊的 ${attachment.commandMode}` }
    if (attachment.isMeta === true) return { origin: 'not-user', reason: '排隊的系統注入(isMeta)' }
    if (attachment.origin?.kind !== 'human') return { origin: 'not-user', reason: `排隊訊息 origin.kind=${attachment.origin?.kind ?? '無'}` }
    return { origin: 'user', reason: 'AI 忙時 user 送來的訊息(queued_command,origin.kind=human)' }
  }
  // 紀錄型別不是 user 的(例:api-request-blob = API 請求的重放副本,message.role 也是 user,內容夾帶更早的訊息、注入與壓縮摘要)
  // 不是 user 打的那一則(_turn_boundary.sh 同一條;2026-12-18 本機 27 份紀錄實測 1032 筆 / 份)。沒有 type 的是呼叫端只傳 message。
  if (typeof record.type === 'string' && record.type !== 'user') return { origin: 'not-user', reason: `紀錄型別 ${record.type}` }
  const message = record.message || record
  if (message?.role !== 'user') return { origin: 'not-user', reason: '不是 user 角色的紀錄' }
  const rule = promptOriginRule(record)
  if (rule) return { origin: rule.origin, reason: rule.reason }
  return { origin: 'unlabeled', reason: '紀錄沒有來源欄位(舊版紀錄或子代理派工單)' }
}

/**
 * 這筆 transcript record 是不是**使用者本人說的話**;是就回傳那段文字,不是就回空字串。
 * 唯一住所(M17):本檔的解析視窗、主迴圈,以及 scripts/run-provider-hook.mjs 的 transcript 錨點
 * (N47 ⑤,2026-10-07)都呼叫這一支。role=user 不等於使用者:工具結果、harness 背景通知、
 * skill / reference 注入的 meta 紀錄、壓縮摘要、排程觸發的 prompt 都是 role=user 卻不是使用者說的話
 * (2026-09-02 / 09-12 錨例見下方主迴圈;2026-12-18 排程提示含「發版」被記成發版同意;M36(a):AI 轉述永遠不是 user 權威)。
 * 來源欄位的判定在 promptRecordOrigin(上方);沒有來源欄位的舊紀錄照內文判。
 */
export function userVoiceText(record) {
  if (promptRecordOrigin(record).origin === 'not-user') return ''
  // BL-699:`claude -p` / Agent SDK 送的 prompt(turnOrigin sdk)分不出是 user 還是代理 → 不當成 user 的話(發版同意同判)
  if (record?.type !== 'attachment' && record?.turnOrigin === 'sdk') return ''
  const message = record?.message || record
  const text = message?.role === 'user'
    ? textContent(message.content).trim()
    : queuedHumanPromptText(record)
  if (!text) return ''
  if (/^\[SYSTEM NOTIFICATION\b/u.test(text) || text.includes('<task-notification>')) return ''
  if (/^This session is being continued from a previous conversation/u.test(text)) return ''
  return text
}

// BL-274(4)(2026-12-06):user 在 AI 做事中途送來的訊息,transcript 記成
// `{type:"attachment", attachment:{type:"queued_command", commandMode:"prompt", origin:{kind:"human"}, prompt}}`,
// 不是 role=user 的紀錄 —— 原本整則看不到,判定改拿前一則(錨:BL-250「…讀屏文案改成乙」中途送來仍被擋
// TARGET_BOUND_UI_UX_CHOICE_MISSING;待辦證據原寫「掛在工具結果上 / sourceToolUseID」是推測,讀 transcript 後更正)。
// 只認 origin.kind = human 且不是 meta:代理回報(origin.kind = peer)、背景通知(commandMode = task-notification)照舊不算。
function queuedHumanPromptText(record) {
  const attachment = record?.type === 'attachment' ? record.attachment : null
  if (!attachment || attachment.type !== 'queued_command') return ''
  if (attachment.commandMode !== 'prompt' || attachment.origin?.kind !== 'human' || attachment.isMeta === true) return ''
  return (typeof attachment.prompt === 'string' ? attachment.prompt : textContent(attachment.prompt)).trim()
}

// 視窗夠不夠,要看的是「有沒有**真人**訊息」,不是「有沒有 role=user 的 record」(判準 = userVoiceText)。
function hasGenuineUserRecord(records) {
  return records.some((record) => userVoiceText(record) !== '')
}

const contentItems = (record, role, type) => {
  // 紀錄型別對不上的是重放副本(例:api-request-blob),不是那次對話本身
  if (typeof record?.type === 'string' && record.type !== role) return []
  const message = record?.message || record
  return message?.role === role && Array.isArray(message.content) ? message.content.filter((item) => item?.type === type) : []
}
const toolUses = (record) => contentItems(record, 'assistant', 'tool_use').filter((item) => typeof item.id === 'string')
const toolResults = (record) => contentItems(record, 'user', 'tool_result').filter((item) => typeof item.tool_use_id === 'string')

/** 問的那一題自己寫的字(題目、標題);AI 寫的,只用來看問的是哪個檔 */
const askedText = (question) => [question?.question, question?.header].filter((text) => typeof text === 'string' && text.trim()).join('\n')
const optionsOf = (questions) => questions.flatMap((question) => (Array.isArray(question?.options) ? question.options : []))
/**
 * 一開頭就是在答應(「可以,照上面改」)。「可以拖曳」「對 label 連動」不是:可以 / 好 / 對後面要斷句,或接著講要做。
 */
const CONSENT_WORDS = /^\s*(?:可以(?=[\s,，。、!！(（:：~～]|$|照|這樣|改|做|就|先|等|的|啊|喔|啦|但|套用|開工|直接)|(?:同意|核准|批准|沒有?問題|沒錯|贊成|確定(?=[\s,，。、!！啊喔的]|$)|交給你|照做|照辦|照上面|照(?:你|您)?的?建議(?=[\s,，。、!！(（:：~～做改]|$))|好的?(?=[\s,，。、!！(（~～]|$)|[行對](?=[,，。、!！(（~～]|$)|(?:yes|ok(?:ay)?|sure|approved?|go\s+ahead)\b)/iu
const optionText = (option) => [option?.label, option?.description].filter((text) => typeof text === 'string' && text.trim()).join('\n')
/** 這一題的每個選項寫了什麼、他有沒有按(可複選的那種,平台把幾個選項用「, 」接成一串) */
const optionList = (questions, picked) => optionsOf(questions).map((option) => ({
  text: optionText(option),
  label: typeof option?.label === 'string' ? option.label : '',
  chosen: typeof option?.label === 'string' && option.label.trim() !== '' && picked.some((text) => `, ${text}, `.includes(`, ${option.label}, `)),
}))
/**
 * 紀錄只有一句「"題目"="回答", …. You can now continue…」、沒有結構欄位時,照題目原文把每一題的回答(與他寫的備註)切出來。
 * 原本切不開就整句當回答,「先不要」混在裡面認不出是拒絕,當成了同意(2027-01-01)。切不出來 = 沒有回答。
 */
function answersFromSentence(text, questions) {
  const starts = questions.map((question) => question?.question).filter((name) => typeof name === 'string' && name)
    .map((name) => ({ name, at: text.indexOf(`"${name}"="`) })).filter(({ at }) => at >= 0).sort((left, right) => left.at - right.at)
  return Object.fromEntries(starts.map(({ name, at }, order) => {
    const rest = text.slice(at + name.length + 4, starts[order + 1]?.at ?? text.length)
    const note = /"\s*(?:user\s+)?notes?\s*:\s*([^]*)$/u.exec(rest)?.[1].replace(/[\s,.]*You can now continue[^]*$/u, '')
    const picked = rest.replace(/"\s*(?:selected preview|(?:user\s+)?notes?)\s*:[^]*$/u, '').replace(/"[\s,.]*(?:You can now continue[^]*)?$/u, '')
    return [name, { picked, note }]
  }))
}
const UNANSWERED = ['skipped', 'replied_in_chat', 'dismissed']

/**
 * 選項題的一次問答:逐題拆開他選的、寫的備註、有沒有回答(欄位照 Claude Code 的 AskUserQuestion 輸出:answers / annotations / response /
 * afkTimeoutMs)。沒有結構欄位的紀錄 = 一題(整句),另附逐題拆開的 split。只給 selectionStands 用來收回同意,不拿來給同意。
 */
function selectionEvent({ index, record, item, questions }) {
  const result = record.toolUseResult && typeof record.toolUseResult === 'object' ? record.toolUseResult : {}
  const structured = result.answers && typeof result.answers === 'object'
  const text = (value) => [value].flat().filter((one) => typeof one === 'string' && one.trim())
  // 紀錄寫明是機器送的、或別的代理的對話:不是他按的
  const byMachine = record.isSidechain === true || record.isSynthetic === true || promptRecordOrigin(record).origin === 'not-user'
  const closed = byMachine || item.is_error === true || typeof result.afkTimeoutMs === 'number'
  if (!structured) {
    const sentence = toolResultText(item.content)
    const words = text(selectionAnswerOnly(sentence))
    const whole = { index, closed, byMachine, said: [], parts: [{ asked: questions.map(askedText).join('\n'), words, picked: words.length, answered: words.length > 0, options: optionList(questions, words) }] }
    // 舊句型、或紀錄裡只有回答沒有題目 → 沒有東西可拆
    if (/^\s*The user answered:/u.test(sentence) || !questions.length || !sentence.includes('"="')) return whole
    // 整句當一題的判法照舊(各處都還用它);逐題拆開的那一份放 split,只拿來多擋,不拿來放行
    const found = answersFromSentence(sentence, questions)
    return { ...whole, split: { index, closed, byMachine, said: [], parts: questions.map((question) => {
      const { picked, note } = found[question?.question] ?? {}
      const answer = text(picked)
      return { asked: askedText(question), words: [...answer, ...text(note)], picked: answer.length, answered: answer.length > 0, options: optionList([question], answer) }
    }) } }
  }
  const notes = result.annotations && typeof result.annotations === 'object' ? result.annotations : {}
  const names = [...new Set([...questions.map((question) => question?.question), ...Object.keys(result.answers), ...Object.keys(notes)])]
  const parts = names.map((name) => {
    const unanswered = UNANSWERED.includes(notes[name]?.unanswered)
    // 沒答的那題,answers 裡是平台填的字(例:[No preference]),不是他選的
    const picked = unanswered ? [] : text(result.answers[name])
    const question = questions.find((one) => one?.question === name) ?? { question: name }
    return {
      asked: askedText(question),
      words: [...picked, ...text(notes[name]?.notes)],
      picked: picked.length,
      answered: picked.length > 0,
      options: optionList([question], picked),
    }
  })
  return { index, closed, byMachine, said: text(result.response), parts }
}

/** user 拒絕某個工具:Claude Code 寫的固定句,後面接他順手打的字。回 null(不是他拒絕的)或他打的字(沒打 = '') */
const TOOL_REFUSED_BY_USER = "The user doesn't want to proceed with this tool use"
const TOOL_REFUSAL_WORDS = 'the user said:'
function refusedByUser(item) {
  const text = item.is_error === true ? toolResultText(item.content) : ''
  if (!text.includes(TOOL_REFUSED_BY_USER)) return null
  const at = text.indexOf(TOOL_REFUSAL_WORDS)
  return at < 0 ? '' : text.slice(at + TOOL_REFUSAL_WORDS.length).trim()
}

/** 他送來、還沒進到對話的話(還在排隊、沒寫來源、分不出是誰送的):不拿來當同意,只看是不是在收回 */
function unreadUserWords(record) {
  if (record?.type === 'queue-operation') return record.operation === 'enqueue' && typeof record.content === 'string' && !/^\s*(?:<[a-z]|\[SYSTEM)/u.test(record.content) ? record.content : ''
  const queued = record?.type === 'attachment' ? record.attachment : null
  if (queued) return queued.type === 'queued_command' && queued.commandMode === 'prompt' && queued.isMeta !== true && !queued.origin?.kind ? textContent(queued.prompt) || String(queued.prompt ?? '') : ''
  return record?.turnOrigin === 'sdk' && promptRecordOrigin(record).origin !== 'not-user' ? textContent((record.message || record).content) : ''
}

function transcriptState(transcriptPath) {
  const stat = statSync(transcriptPath)
  if (!stat.isFile()) throw new Error('transcript is not a regular file')
  // A partial first line is discarded by jsonValues.
  const body = readFileSync(transcriptPath)
  let records = []
  for (const window of [...TRANSCRIPT_PARSE_WINDOWS, Number.POSITIVE_INFINITY]) {
    const bounded = body.length > window ? body.subarray(body.length - window) : body
    records = jsonValues(bounded.toString('utf8'))
    if (hasGenuineUserRecord(records)) break
    if (bounded.length === body.length) break
  }
  const userMessages = []
  let lastUserRecordIndex = -1
  // AskUserQuestion selections are genuine user decisions delivered as harness-authored
  // tool_result records (role:user), which `textContent` rightly excludes from user speech for
  // every ORDINARY tool (tool output is data, not the user's voice). The selection event itself,
  // however, is the user's — the assistant cannot author user-role records — so it is collected
  // here as a distinct evidence channel. The approval bytes come only from the harness result
  // text; the assistant-authored proposal text that preceded the question is captured separately
  // and may contribute TARGET BINDING only, never approval semantics (canon: the user approves
  // 「當下 pending 的 exact 提案」, and the pending proposal is what the assistant just presented).
  const askUserQuestionToolUseIds = new Set()
  const assistantTexts = []
  for (const [index, record] of records.entries()) {
    const message = record?.message || record
    if (message?.role !== 'assistant' || !Array.isArray(message.content)) continue
    for (const item of message.content) {
      if (item && typeof item === 'object' && item.type === 'tool_use'
        && item.name === 'AskUserQuestion' && typeof item.id === 'string') {
        askUserQuestionToolUseIds.add(item.id)
      }
    }
    const text = message.content
      .filter((item) => item && typeof item === 'object' && item.type === 'text' && typeof item.text === 'string')
      .map((item) => item.text)
      .join('\n')
      .trim()
    if (text) assistantTexts.push({ index, text })
  }
  const plainUserRecordIndexes = []
  let latestSelection = null
  // 讀不出來(形狀沒見過的紀錄)= null:之後一律當成沒有同意。這裡丟例外的話,入口會把這道檢查當成沒跑完而放行
  const decisions = orOnError(() => userDecisionEvents(records), null)
  for (const [index, record] of records.entries()) {
    const message = record?.message || record
    // 中途送來的 user 訊息不是 role=user 的紀錄(queuedHumanPromptText),照一般訊息計(BL-274(4))
    if (message?.role !== 'user' && !queuedHumanPromptText(record)) continue
    if (Array.isArray(message?.content)) {
      for (const item of message.content) {
        if (item && typeof item === 'object' && item.type === 'tool_result'
          && askUserQuestionToolUseIds.has(item.tool_use_id)) {
          const answerText = toolResultText(item.content).trim()
          if (answerText) latestSelection = { index, answerText }
        }
      }
    }
    // userVoiceText 排除(各自的錨例):harness 背景通知(task / monitor notification,banner 自己就說
    // 不是 user input;當成 latest 會擠掉真正待決的指示,其自由文字摘要還可能誤配 approval / denial)、
    // skill / reference 注入的 meta 紀錄(`isMeta` + `sourceToolUseID`;2026-09-02 錨:載入的
    // workflow-authoring reference 擠掉 user 的真指示)、壓縮摘要(由 ASSISTANT 撰寫;2026-09-12 錨:
    // 摘要成了 latest,之後每個改動都拿 AI 的文字判,reasonCode TARGET_BOUND_DISCUSSION_OR_QUESTION,
    // 真指示就在上兩筆;排除它是**加嚴**:摘要轉述「user 已核准 X」會讓 AI 自己的話授權 AI 自己的改動)。
    const text = userVoiceText(record)
    if (!text) continue
    userMessages.push(text)
    lastUserRecordIndex = index
    plainUserRecordIndexes.push(index)
  }
  let latestAskUserSelection = null
  // A later plain user message normally supersedes the selection. The one exception is a message
  // that merely RESTATES the same delegation ("照你建議", "我不是說了嗎") — 2026-09-12 anchor: the
  // user answered an AskUserQuestion with 同意,照這個做, the assistant still blocked, and the user's
  // next message was an angry restatement of the very same delegation. Treating that restatement as
  // "supersedes" threw away the target binding the user had just given and demanded the approval a
  // third time. Restating an instruction is not withdrawing it.
  // Deliberately narrow: it carries forward only while EVERY later plain message is a bare
  // delegation/affirmation with no denial. A denial, a new directive, or a follow-up question all
  // still supersede — those are the cases the original rule exists for.
  const carriesSelectionForward = (text) => {
    const normalized = normalizeText(text)
    if (!normalized) return false
    if (matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(normalized))) return false
    if (matchesAny(TARGETLESS_SCOPE_DENIAL_PATTERNS, normalized)) return false
    return matchesAny(UI_DELEGATED_RESEARCH_PATTERNS, normalized)
      || matchesAny(SELECTION_RESTATEMENT_PATTERNS, normalized)
  }
  if (latestSelection) {
    const laterPlain = plainUserRecordIndexes
      .map((index, order) => ({ index, text: userMessages[order] }))
      .filter((entry) => entry.index > latestSelection.index)
    if (laterPlain.length && laterPlain.every((entry) => carriesSelectionForward(entry.text))) {
      lastUserRecordIndex = Math.min(lastUserRecordIndex, latestSelection.index - 1)
    }
  }
  if (latestSelection && latestSelection.index > lastUserRecordIndex) {
    // Valid only while it is the newest user event: any later plain user message (a follow-up
    // question, a denial, a new directive) supersedes the selection and flows through the
    // ordinary classifier instead.
    const plainBefore = plainUserRecordIndexes.filter((index) => index < latestSelection.index)
    const proposalFloor = plainBefore.length ? plainBefore.at(-1) : -1
    const proposalText = assistantTexts
      .filter((entry) => entry.index > proposalFloor && entry.index < latestSelection.index)
      .map((entry) => entry.text)
      .join('\n')
    latestAskUserSelection = {
      answerText: latestSelection.answerText,
      proposalText,
      floor: proposalFloor,
      restated: userMessages.filter((_text, order) => plainUserRecordIndexes[order] > latestSelection.index),
    }
  }
  return {
    records,
    userMessages,
    latestUserMessage: userMessages.at(-1) ?? '',
    latestAskUserSelection,
    decisions,
    proposals: assistantTexts,
    plainIndexes: plainUserRecordIndexes,
    lastPlainIndex: plainUserRecordIndexes.at(-1) ?? -1,
    turnRecords: lastUserRecordIndex >= 0 ? records.slice(lastUserRecordIndex + 1) : [],
  }
}

/** 新加的判定出錯時要給的答案(都給「不算同意」那一邊) */
function orOnError(judge, answer) {
  try { return judge() } catch { return answer }
}

/** 每一次選項題問答(問了還沒答的也算一次,沒回答),與他拒絕工具、或還沒進到對話的話(setbacks:{ index, concerns = 拒絕的是什麼, words }) */
function userDecisionEvents(records) {
  const calls = new Map()
  for (const [index, record] of records.entries()) for (const item of toolUses(record)) calls.set(item.id, { index, item, record })
  const isAsk = (call) => call?.item.name === 'AskUserQuestion'
  const questionsOf = (call) => (Array.isArray(call.item.input?.questions) ? call.item.input.questions : [])
  const selections = []
  const setbacks = []
  const answeredAsks = new Set()
  for (const [index, record] of records.entries()) {
    const words = unreadUserWords(record).trim()
    if (words) setbacks.push({ index, concerns: '', words })
    for (const item of toolResults(record)) {
      const call = calls.get(item.tool_use_id)
      if (isAsk(call)) {
        selections.push(selectionEvent({ index, record, item, questions: questionsOf(call) }))
        answeredAsks.add(item.tool_use_id)
        continue
      }
      const said = refusedByUser(item)
      if (said !== null) setbacks.push({ index, refusedTool: call?.item.name ?? '', file: call?.item.input?.file_path ?? call?.item.input?.notebook_path, concerns: ['file_path', 'notebook_path', 'path', 'command'].map((field) => call?.item.input?.[field] ?? '').join('\n'), words: said })
    }
  }
  for (const [id, call] of calls) {
    if (isAsk(call) && !answeredAsks.has(id)) selections.push({ ...selectionEvent({ index: call.index, record: {}, item: { is_error: true }, questions: questionsOf(call) }), byMachine: call.record.isSidechain === true })
  }
  return { selections: selections.sort((left, right) => left.index - right.index), setbacks }
}

function normalizedUnicodeText(value) {
  return String(value || '')
    .normalize('NFKC')
    .replaceAll(/\p{Default_Ignorable_Code_Point}+/gu, '')
}

function normalizeText(value) {
  return normalizedUnicodeText(value).replaceAll(/\s+/g, ' ').trim()
}

function messageClauses(value) {
  return normalizedUnicodeText(value)
    .replaceAll(/([。！？!?；;，,]+)/gu, '$1\n')
    .split(/\r?\n/u)
    .map((clause) => clause.replaceAll(/\s+/g, ' ').trim())
    .filter(Boolean)
}

function messageBlocks(value) {
  return normalizedUnicodeText(value)
    .split(/\r?\n/u)
    .map((block) => block.replaceAll(/\s+/g, ' ').trim())
    .filter(Boolean)
}

function normalizeTarget(value) {
  const raw = String(value || '').normalize('NFKC').replaceAll('\\', '/').replace(/^\.\/+/, '')
  const roots = ['packages/', 'apps/', 'node_modules/']
  const offsets = roots.map((root) => raw.indexOf(root)).filter((offset) => offset >= 0)
  return offsets.length ? raw.slice(Math.min(...offsets)) : raw.replace(/^\/+/, '')
}

function targetAliases(target) {
  const normalized = normalizeTarget(target)
  const segments = normalized.split('/').filter(Boolean)
  const basename = segments.at(-1) ?? ''
  const stem = basename.replace(/\.[^.]+$/, '')
  const aliases = new Set([normalized, basename, stem])
  // 2026-09-02 詞彙缺口:user 口語寫「agent logo」「AgentLogo」而非檔名 `agent-logo` → 同一 exact target。
  const stemTokens = stem.split(/[-_.]+/u).filter(Boolean)
  if (stemTokens.length > 1) {
    aliases.add(stemTokens.join(' '))
    aliases.add(stemTokens.join(''))
  }
  const componentIndex = segments.lastIndexOf('components')
  const componentDir = componentIndex >= 0 ? segments[componentIndex + 1] ?? '' : ''
  if (componentDir) {
    aliases.add(componentDir)
    // 家族檔(components/AgentPanel/agent-fab.tsx):檔名的家族前綴 = 目錄前綴 → 其餘 token
    // (「fab」「logo」)就是 user 對該檔的日常稱呼;非家族檔不放寬(避免泛用字誤綁)。
    const family = stemTokens[0] ?? ''
    if (family && componentDir.toLowerCase().startsWith(family.toLowerCase()) && stemTokens.length > 1) {
      const rest = stemTokens.slice(1)
      // `rest.join(' ')` 在 rest 只有一個 token 時就等於那個 token 本身(`data-table` → 「table」),
      // 所以這條也要走同一道泛用字檢查,否則下面的過濾等於白做(2026-09-12 CI 實測 11b 仍紅)。
      // 多個 token 的片語(「panel logo」)夠具體,不受限。
      if (rest.length > 1 || !componentDir.toLowerCase().includes(rest[0]?.toLowerCase() ?? '')) {
        aliases.add(rest.join(' '))
      }
      // 單一 token 只有在它**不是元件目錄名的一部分**時才夠格單獨當別名(2026-09-12 收緊)。
      // 理由:目錄已經含有的字不提供任何辨識資訊 ——「table」之於 `DataTable`、「panel」之於
      // `AgentPanel` 都是泛用字,放進別名等於「任何一句提到 table 的話都能授權改 data-table.tsx」
      // (CI 實測:「metadata table的排序箭頭改成跟 label 連動」直接綁定成功)。
      // 「fab」「logo」不在 `AgentPanel` 裡,才是 user 真的在指那一個檔 —— 本規則原本要收的就是這種,
      // 上面的註解也寫著「避免泛用字誤綁」,只是沒有實際擋住。
      const dirKey = componentDir.toLowerCase()
      for (const token of rest) {
        if (!dirKey.includes(token.toLowerCase())) aliases.add(token)
      }
    }
  }
  return [...aliases].filter((alias) => alias.length >= 3)
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// 中英夾雜的詞界(2026-09-12)。原本前後都只認「非字母數字」當邊界,但中文**不會**在英文詞後面
// 加空格 —— user 寫「data table整體互動和體驗越順暢越好」時,`table` 後面的「整」是 `\p{L}`,
// 於是別名 `data table` 判成「詞還沒結束」而綁定失敗,已授權的 exact target 被當成沒綁定
// (實測 reasonCode = EXACT_UI_UX_TARGET_BINDING_MISSING)。
// **刻意寫窄**:只有「別名邊緣是 ASCII 英數、相鄰字是 CJK」才算詞界 —— 換字集就是換詞。
// 同字集內一律不放寬,所以 `metadata table` 仍不會綁到 `data-table`(前面是拉丁字母)。
const CJK_CLASS = '\\p{sc=Han}\\p{sc=Hiragana}\\p{sc=Katakana}\\p{sc=Hangul}'
const isAsciiAlnum = (ch) => /[A-Za-z0-9]/u.test(ch || '')
const aliasBoundaries = (alias) => ({
  before: isAsciiAlnum(alias.at(0)) ? `(?:^|[^\\p{L}\\p{N}]|[${CJK_CLASS}])` : '(?:^|[^\\p{L}\\p{N}])',
  after: isAsciiAlnum(alias.at(-1)) ? `(?:[^\\p{L}\\p{N}]|[${CJK_CLASS}]|$)` : '(?:[^\\p{L}\\p{N}]|$)',
})

function exactTargetBinding(message, target) {
  const normalized = normalizeText(message)
  for (const alias of targetAliases(target).sort((left, right) => right.length - left.length)) {
    const b = aliasBoundaries(alias)
    const pattern = new RegExp(`${b.before}${escapeRegExp(alias)}${b.after}`, 'iu')
    if (pattern.test(normalized)) return alias
  }
  return null
}

function exactAliasOccurrences(message, alias) {
  const normalized = normalizeText(message)
  const b = aliasBoundaries(alias)
  const pattern = new RegExp(
    `${b.before}(${escapeRegExp(alias)})(?=${b.after})`,
    'giu',
  )
  return [...normalized.matchAll(pattern)].length
}

function referenceOnlyTargetBinding(clause, binding) {
  if (exactAliasOccurrences(clause, binding) !== 1) return false
  const alias = escapeRegExp(binding)
  return [
    new RegExp(`(?:參考|對照|比照|仿照)\\s*(?:這個|該)?\\s*${alias}(?:\\b|$)`, 'iu'),
    new RegExp(`${alias}.{0,20}(?:僅供參考|作為參考|作為範例|當作參考|當作範例|當成參考|當成範例|是參考|是範例|是基準)`, 'iu'),
    new RegExp(`\\b(?:refer(?:ring)?\\s+to|compare(?:d)?\\s+(?:to|with))\\s+(?:the\\s+)?${alias}\\b`, 'iu'),
    new RegExp(`\\buse\\s+(?:the\\s+)?${alias}\\s+as\\s+(?:a\\s+)?(?:reference|example|baseline|guide)\\b`, 'iu'),
    new RegExp(`\\b${alias}\\s+(?:is|as)\\s+(?:a\\s+)?(?:reference|example|baseline|guide)\\b`, 'iu'),
    new RegExp(`(?:以|把)?\\s*${alias}\\s*(?:作為|當作|當成|視為|為)\\s*(?:一個)?\\s*(?:參考|範例|基準)`, 'iu'),
  ].some((pattern) => pattern.test(clause))
}

function actionableTargetBinding(clause, target) {
  const binding = exactTargetBinding(clause, target)
  return binding && !referenceOnlyTargetBinding(clause, binding) ? binding : null
}

const NO_WAIT_FOR_APPROVAL_PATTERNS = [
  /(?:不要|無需|不必|不用|不需要)\s*(?:再)?\s*(?:等待|等)\s*(?:我|使用者|user)?\s*(?:的)?\s*(?:核准|批准|同意|確認|授權|回覆)/giu,
  /\b(?:do\s+not|don't|dont|no\s+need\s+to)\s+wait\s+for\s+(?:my\s+|user\s+)?(?:approval|authorization|confirmation)\b/giu,
]

function withoutNoWaitClauses(message) {
  return NO_WAIT_FOR_APPROVAL_PATTERNS.reduce(
    (text, pattern) => text.replace(pattern, ' '),
    normalizeText(message),
  )
}

// 「不要改壞 / 別改錯」是「別弄壞」的要求,不是禁止修改 —— `改` 後面接 壞/錯/爛 不算 denial(2026-09-15:
// user 的常態叮嚀「確保不要改壞目前好的東西」把他剛選的核准判成撤回)。
const TARGET_DENIAL_PATTERNS = [
  /(?:先|暫時|現在)?\s*(?:不要|別|不准|禁止|停止|暫停|擱置|取消)\s*(?:再|先|直接|馬上|立刻)?\s*(?:改(?![壞錯爛])|修改|變更|實作|執行|套用|採用|發布|推送|合併|做)/u,
  /(?:不可以|不能|不可)\s*(?:再|直接)?\s*(?:改(?![壞錯爛])|修改|變更|做|執行|實作|採用|套用|發布)/u,
  /(?:不|不要|別|不可|不准|禁止)\s*(?:再)?\s*(?:採用|使用)/u,
  /(?:不要|別|不可|不准)\s*(?:再)?\s*(?:碰|動|觸碰)/u,
  /(?:保持|維持|保留).{0,24}(?:不變|原樣)/u,
  /(?:撤銷|撤回|取消).{0,16}(?:核准|批准|同意|決定|決策|授權|approval|authorization)/iu,
  /(?:不同意|不核可|不批准|拒絕|駁回).{0,16}(?:方案|方向|修改|變更|決策)?/u,
  /(?:方案|方向|做法).{0,8}(?:不好|不採用|不要|拒絕)/u,
  /\b(?:do\s+not|don't|dont|must\s+not|stop|pause|hold|cancel|reject|revoke)\b.{0,24}\b(?:change|edit|modify|implement|apply|adopt|ship|release|decision|approval|authorization)\b/iu,
  /\b(?:do\s+not|don't|dont|must\s+not|never)\s+(?:use|adopt)\b/iu,
  /\b(?:do\s+not|don't|dont)\s+(?:touch|alter)\b/iu,
  /\b(?:keep|leave|must\s+remain)\b.{0,24}\b(?:unchanged|as[-\s]+is)\b/iu,
]

const TARGET_DISCUSSION_PATTERNS = [
  /(?:是否|要不要|該不該|能不能|可不可以|怎麼想|先討論|先評估|提案|比稿)/u,
  /[?？]\s*$/u,
  /\b(?:should\s+we|can\s+we|could\s+we|proposal|discuss|evaluate)\b/iu,
]

/**
 * 委託研究:user 先問「是否可以 X?」再說「仔細研究看怎樣最完美 / 照你建議」= 把該題交給 agent 依證據
 * 收斂,不是等 user 拍板的未決題(2026-09-02;AGENTS.md「Decision／Engineering Authority」:「其餘工程/external writes 皆 Standing Authorization AUTO」)。
 * 只有同一則訊息含委託語句時,問句 clause 才不算 discussion;單獨問句仍 fail closed(問句 ≠ 同意)。
 */
const UI_DELEGATED_RESEARCH_PATTERNS = [
  /(?:研究|評估|判斷)(?:看|一下)?.{0,40}(?:最完美|最美觀|最好|最佳|最有質感|最合適|最自然|怎樣|如何|怎麼做)/u,
  /(?:照|依|按)\s*(?:你|妳)(?:的)?\s*(?:建議|判斷|專業)/u,
  /反正\s*(?:你|妳).{0,12}(?:研究|處理|決定|判斷)/u,
  /\b(?:research|figure\s+out|decide)\b.{0,32}\b(?:best|optimal|most\s+(?:polished|natural|refined))\b/iu,
  // 2026-09-12:這裡曾加過「你只要…就是沒問題的」這類**附條件委派** pattern,已撤回。
  // 撤回理由(兩個,都是實測):
  //   (1) **不生效**:`messageClauses`(本檔上方)在逗號斷句,「你只要確保…」與「就是沒問題的」
  //       會被切成兩個 clause,跨逗號的 pattern 永遠不成立 —— 加了等於死碼。
  //   (2) **動機不對**:它是 AI 在「自己的編輯被自家核准閘擋住」時加的。擴充核准語彙來讓
  //       自己通過,是自己批改自己的考卷;真正的核准通道是 AskUserQuestion(結構化選擇,
  //       target 綁定來自 user 選的那個選項本身)。
  // 若未來要收這類語意,必須先改 clause 切分的粒度(委派是句子層級屬性),而且由 user 發動,
  // 不是由被擋住的那一方發動。
]

/**
 * 重申 ≠ 收回(2026-09-12)。user 在 AskUserQuestion 選了「同意,照這個做」之後,若下一則訊息只是
 * **把同一個委派再講一次**(「我就跟你說照你建議了」「不要作繭自縛」),那不是新指令也不是否決。
 * 原本任何後續訊息都會讓前一個選擇失效 → 等於把 user 剛給的 target 綁定丟掉、再要一次核准。
 * 刻意只收「光是重申/肯定、沒有新內容」的句型;帶新指令、問句或否決的訊息一律照舊 supersede。
 */
const SELECTION_RESTATEMENT_PATTERNS = [
  /(?:我)?\s*(?:不是|就)?\s*(?:跟|對|同)\s*(?:你|妳)\s*(?:說|講)\s*(?:過)?.{0,16}(?:了|嗎)/u,
  /(?:照|依|按)\s*(?:這個|那個|你說的|我說的)\s*(?:做|改|來|處理)/u,
  /(?:不要|別|可不可以不要|可以不要)\s*作繭自縛/u,
  /^(?:同意|可以|好|沒錯|對|OK|ok)[,，。!！~\s]*$/u,
  /\b(?:i\s+(?:already\s+)?(?:said|told\s+you)|go\s+ahead|just\s+do\s+it|as\s+you\s+suggested)\b/iu,
]

const TARGET_BINARY_QUESTION_PATTERNS = [
  /(?:是否|要不要|該不該|能不能|可不可以)/u,
  /\b(?:should\s+we|can\s+we|could\s+we)\b/iu,
]

const TARGETLESS_SCOPE_DENIAL_PATTERNS = [
  /^(?:actually\s*[,，]?\s*)?(?:stop|cancel|hold|pause)(?:\s+(?:that|it))?[.!。！]*$/iu,
  /\b(?:actually\s*[,，]?\s*)?(?:do\s+not|don't|dont)\s+(?:do|proceed\s+with)\s+(?:that|it)\b/iu,
  /^(?:先|暫時|現在)?\s*(?:不要了|別做了|不要做了|停止|暫停|取消)[。！!]*$/u,
]

const UI_DECISION_MARKERS = [
  /\b(?:ui|ux|user-visible|product\s+semantics?|design\s+intent|component\s+contract|information\s+architecture|workflow|navigation|visual(?:\s+hierarchy)?|layout|spacing|padding|margin|gap|color|colour|typography|width|height|size|hover|focus|active|animation|transition|interaction|behavior|behaviour|content\s+semantics?|copy|label|icon|radius|shadow|border|opacity|variant|design\s+(?:token|rule)|state\s+machine|a11y|accessibility|wcag|aria|keyboard|disabled)\b/iu,
  /(?:介面|界面|使用者可感知|產品語意|設計意圖|元件契約|資訊架構|工作流程|導覽|視覺(?:層級)?|外觀|樣式|佈局|布局|間距|留白|顏色|色彩|配色|色系|紅色|藍色|綠色|紫色|漸層|漣漪|光圈|字體排印|尺寸|大小|寬度|高度|懸停|焦點|動畫|節奏|轉場|互動|行為|內容語意|文案|標籤|圖示|標誌|logo|圓角|陰影|邊框|透明度|變體|設計 (?:token|規則)|狀態機|無障礙|可及性|鍵盤|停用)/u,
]

/**
 * 判「這次改動是不是視覺/UI」時,**註解不算**(2026-09-12)。
 * 註解是在解釋「為什麼這樣改」,不是被執行的東西;拿它判授權分類會把純行為修正誤判成產品決策。
 * 錨:修「捲動停下後指標底下那一列不會被標記」這個 bug 時,改動的程式碼本身沒有任何視覺 token,
 * 但我在註解裡寫了「hover」二字,整個 edit 就被判成 product-ui-ux 而擋下 ——
 * 於是變成「為了解釋清楚而被罰」,也逼得 agent 去問 user 一個本來就該自主執行的工程修正
 * (user 2026-09-12 原話:「不是說過只有跟 ssot 相關的 ui/ux 需要我拍版決策嗎…其餘不要作繭自縛」)。
 * **這不是放寬**:真的改到樣式的程式碼照樣命中,只是不再因為文字說明而誤判。
 * 只剝 `//` 行註解與 `/* *​/` 區塊註解;JSX 文字、字串字面值都不動(那些是真的會被使用者看到的東西)。
 *
 * 這裡刻意不用 scripts/lib/source-comments.mjs(BL-817 同族,2026-12-22):那支要一份完整的檔,這裡拿到的多半是改動片段,
 * 片段可能從字串中間開始(`image/*" className=…`),逐字判讀會把後面整段當註解 —— 對核准閘是少擋。所以逐欄看的時候留兩份,
 * 任一份命中就算 UI,只會比以前多擋:
 *   - 註解記號前面要是空白、行首或括號分號逗號才算註解:字串裡的 `image/*`、`src/**`、`"//cdn…"` 不會誤開,後面的 className 看得到;
 *   - 先認完整的引號字串再認註解:`title="見 // 說明" className=…` 後面看得到。
 * stripCodeComments 只留給整行 JSON 那個舊視圖(operationTouchesUi),它原來命中的要照舊命中,所以一個字都不改。
 */
const stripCodeComments = (value) => String(value || '')
  .replaceAll(/\/\*[\s\S]*?\*\//gu, ' ')
  .replaceAll(/(^|[^:])\/\/[^\r\n]*/gu, '$1 ')
const stripSpacedComments = (value) => String(value || '')
  .replaceAll(/(^|[\s{}()[\],;])\/\*[\s\S]*?\*\//gu, '$1 ')
  .replaceAll(/(^|[\s{}()[\],;])\/\/[^\r\n]*/gu, '$1 ')
const QUOTED = String.raw`"(?:[^"\\\r\n]|\\[\s\S])*"|'(?:[^'\\\r\n]|\\[\s\S])*'`
const QUOTED_OR_COMMENT = new RegExp(String.raw`${QUOTED}|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*`, 'gu')
const QUOTED_OR_BLOCK_COMMENT = new RegExp(String.raw`${QUOTED}|\/\*[\s\S]*?\*\/`, 'gu')
const stripCommentsOutsideStrings = (value, { css = false } = {}) => String(value || '')
  .replaceAll(css ? QUOTED_OR_BLOCK_COMMENT : QUOTED_OR_COMMENT, (part) => (part[0] === '/' ? ' ' : part))

/**
 * 判 UI 用的「操作程式碼」視圖(N47 ②,2026-10-07):`operationText` 是每筆操作一行
 * `JSON.stringify(candidate)`,換行都被跳脫成 `\n` 兩個字元。直接在那一行上剝 `//` 行註解,
 * 第一個 `//` 就把**同一行後面整筆操作**當註解吃掉 —— new_string 只要先出現一行註解,後面的
 * className / 樣式改動就被判成工程放行(M37:剝註解量的是「一行 JSON」,要保證的是「程式碼」)。
 * 這裡先解回每個字串欄位的原文(真的換行),再逐欄剝註解;`edits` 陣列不重複展開(每筆 edit 本身就是
 * 獨立一行 candidate)。解不開的行原樣保留、不剝 —— 文字只會更多,UI 判定只會更嚴。
 */
function operationCodeView(operationText, strip) {
  const parts = []
  for (const line of String(operationText || '').split('\n')) {
    if (!line.trim()) continue
    let candidate
    try {
      candidate = JSON.parse(line)
    } catch {
      parts.push(line)
      continue
    }
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      parts.push(line)
      continue
    }
    for (const [key, value] of Object.entries(candidate)) {
      if (key === 'edits') continue
      if (typeof value === 'string') parts.push(strip(value))
      else if (value !== null && typeof value === 'object') parts.push(JSON.stringify(value))
    }
  }
  return normalizedUnicodeText(parts.join('\n'))
}

/**
 * 這筆操作碰不碰 UI(N47 ② 的收尾,2026-10-07 複核):**兩種視圖的聯集,任一命中就算 UI**。
 * - 舊視圖 = 呼叫端原本的寫法(整行 JSON 直接剝註解):它把換行看成 `\n` 兩個字元,所以多行 JSX 文字
 *   `<Button>⏎  儲存變更⏎</Button>` 在它眼裡是同一行、會命中「標籤之間的文字」;它的洞是 `//` 吃掉整行。
 * - 新視圖 = operationCodeView(逐欄解回原文再剝註解):補上 `//` 那個洞,但換行變真的換行。
 *   2026-12-22 起逐欄視圖有兩份(兩種剝註解的寫法,見 stripCodeComments 上方),分開比、不接在一起。
 * 只換成新視圖會讓多行 JSX 文案改動變成「工程」放行(複核實測:改前擋、改後放行)—— 修一個洞開另一個洞。
 * 聯集保證**改後不會比改前鬆**:舊視圖命中的照舊命中,新視圖只會多抓(UI_OPERATION_MARKERS 第 4 條
 * 同時允許跨行,讓「註解在前 + 多行 JSX 文字」這種兩個視圖各缺一半的寫法也命中)。
 */
function operationTouchesUi(rawOperationView, operationText) {
  return matchesAny(UI_OPERATION_MARKERS, stripCodeComments(rawOperationView))
    || matchesAny(UI_OPERATION_MARKERS, operationCodeView(operationText, stripSpacedComments))
    || matchesAny(UI_OPERATION_MARKERS, operationCodeView(operationText, (value) => stripCommentsOutsideStrings(value)))
}

/**
 * 純註解操作(2026-09-15):把上面「註解不算」推到底。
 * old / new 剝掉註解與空白後一模一樣的 Edit,執行結果零差異,不可能是產品/UI/UX 決策 ——
 * 它唯一能改的是說明文字。這種操作不需要 exact target binding,也不需要 user 在最新訊息裡再授權一次;
 * 否則收尾階段每一句「把過期註解對齊現況」都會因為最新訊息含「設計語言」「視覺」而被判成 UI 決策擋下
 *(2026-09-15 錨:DataTable 結案 docblock 4 處過期敘述、PeoplePicker 舊公式註解,user 已要求
 * 「確保所有內容都有 ssot 沒有漂移」仍被 EXACT_UI_UX_TARGET_BINDING_MISSING 擋住)。
 *
 * 兩道檢查缺一不可,各擋一個混入口(都在「整檔套用改動後」的 before / after 上比,不在片段上比 ——
 * Edit 的 old_string 常是區塊註解的中段,片段本身沒有 `/*` `*​/`,逐片段剝註解會誤判成非註解):
 *   (1) 整檔剝註解、壓空白後相同 —— 擋型別、識別字、任何非註解字元的改動;
 *   (2) 整檔 TypeScript 去註解轉譯(transpileModule + removeComments)位元相同 ——
 *       擋 (1) 的盲點:字串或模板字面值裡的 `//` 會被 regex 當註解,真的字串改動就混過去;轉譯器不會。
 * `.css` 只有 `/* *​/` 註解、沒有轉譯器,只做 (1)。拿不到 typescript(消費者 repo 未安裝)→ 不算純註解(fail closed)。
 * Write / 找不到檔案 / old 不存在或不唯一 / old === new → 一律不算。
 */
// Loaded on first use, not at import: scripts/run-provider-hook.mjs imports this module for
// `userVoiceText` on every transcript-consuming hook batch, and the TypeScript compiler is only
// needed by the comment-only check below.
let typescriptModule
function loadTypescript() {
  if (typescriptModule === undefined) {
    try {
      typescriptModule = createRequire(import.meta.url)('typescript')
    } catch {
      typescriptModule = null
    }
  }
  return typescriptModule
}
const collapseWhitespace = (value) => String(value || '').replace(/\s+/gu, ' ').trim()

function commentOnlyOperation(hookInput, target) {
  const toolName = hookInput?.tool_name
  const input = hookInput?.tool_input
  if (!input || typeof input !== 'object') return false
  const edits = toolName === 'Edit'
    ? [input]
    : toolName === 'MultiEdit' && Array.isArray(input.edits) && input.edits.length
      ? input.edits
      : null
  if (!edits) return false
  const filePath = String(input.file_path ?? input.path ?? '')
  if (!filePath || normalizeTarget(filePath) !== normalizeTarget(target)) return false
  const isCss = /\.css$/iu.test(filePath)
  const isScript = /\.(?:tsx|ts|jsx|js|mts|cts|mjs|cjs)$/iu.test(filePath)
  if (!isCss && !isScript) return false
  let before
  try {
    before = readFileSync(resolvePath(filePath), 'utf8')
  } catch {
    return false
  }
  // 字串先認再認註解:`.css` 只有第 (1) 道,`content: "/*"` 到下一個註解結尾之間的真改動不能被當成註解(BL-817 同族)
  const strip = (source) => stripCommentsOutsideStrings(source, { css: isCss })
  let after = before
  for (const edit of edits) {
    // 替換文字必須**拿得到**,拿不到不准當成空字串(2026-10-07,N47 同族):經 scripts/run-provider-hook.mjs
    // 的 event-v1 正規化後,Edit 的 new_string 改放在 `content`、原欄位不再出現。舊寫法 `new_string ?? ''`
    // 把「這筆把舊註解換成註解 + 一整段 UI 程式碼」讀成「刪掉那行舊註解」→ 剝註解後前後相同 → 判成純註解放行
    //(實測:old_string 是一行註解、content 夾帶 className 改動,經 adapter 回 COMMENT_ONLY_OPERATION_NO_RUNTIME_EFFECT)。
    // 單筆 Edit 的 adapter 形狀以 content 為替換文字;其餘拿不到就不算純註解(fail closed)。
    const oldString = typeof edit?.old_string === 'string' ? edit.old_string : ''
    const newString = typeof edit?.new_string === 'string'
      ? edit.new_string
      : (toolName === 'Edit' && typeof edit?.content === 'string' ? edit.content : null)
    if (newString === null) return false
    if (!oldString || oldString === newString) return false
    const first = after.indexOf(oldString)
    if (first < 0) return false
    if (edit?.replace_all) {
      after = after.split(oldString).join(newString)
    } else {
      if (after.indexOf(oldString, first + 1) >= 0) return false
      after = after.slice(0, first) + newString + after.slice(first + oldString.length)
    }
  }
  if (after === before) return false
  if (collapseWhitespace(strip(before)) !== collapseWhitespace(strip(after))) return false
  if (isCss) return true
  const typescript = loadTypescript()
  if (!typescript) return false
  const emit = (source) => typescript.transpileModule(source, {
    fileName: filePath,
    reportDiagnostics: false,
    compilerOptions: {
      removeComments: true,
      jsx: typescript.JsxEmit.Preserve,
      target: typescript.ScriptTarget.ESNext,
      module: typescript.ModuleKind.ESNext,
      sourceMap: false,
    },
  }).outputText
  try {
    return emit(before) === emit(after)
  } catch {
    return false
  }
}

function commentOnlyEvidence(target, { latestNormalized = null, operationText = '' } = {}) {
  return {
    schemaVersion: 1,
    kind: 'latest-user-design-authorization',
    decision: 'approved',
    reasonCode: 'COMMENT_ONLY_OPERATION_NO_RUNTIME_EFFECT',
    decisionDomain: 'engineering-remediation',
    target: target ? normalizeTarget(target) : null,
    targetBinding: 'comment-only-operation',
    latestUserMessageSha256: latestNormalized == null
      ? null
      : createHash('sha256').update(latestNormalized).digest('hex'),
    decisionMessageSha256: null,
    operationEvidenceSha256: createHash('sha256').update(operationText).digest('hex'),
  }
}

const UI_OPERATION_MARKERS = [
  /\b(?:className|style|css|tailwind|padding|margin|gap|color|background|width|height|hover|focus|animation|transition|opacity|border|shadow|radius|variant|disabled|tabIndex|role)\b/iu,
  /\b(?:onClick|onChange|onSubmit|onKeyDown|onKeyUp|onPointerDown|onPointerUp|onDrag|onDrop|navigate|router|route|href|placeholder|aria-[a-z-]+|label|copy|textContent)\b/iu,
  /\b(?:navigation|navigationFlow|workflow|informationArchitecture|visualHierarchy|typography|fontFamily|fontSize|fontWeight|lineHeight|letterSpacing|userVisible|userFacingStatus|statusLabel|contentSemantics|componentContract|designToken|designRule)\b/iu,
  // 標籤之間的文字(JSX 文案)。可以跨行:多行 JSX `<Button>⏎  儲存變更⏎</Button>` 的文字在解碼後的視圖裡
  // 前後都是真的換行(N47 ② 複核;舊的整行 JSON 視圖把換行看成 `\n` 兩個字元,本來就等於跨行)。
  />[^<>{}][^<>{}]*</u,
  /(?:使用者可感知|產品語意|設計意圖|元件契約|資訊架構|工作流程|導覽|視覺層級|樣式|顏色|字體排印|間距|留白|佈局|布局|尺寸|懸停|動畫|互動|內容語意|文案|圖示|圓角|陰影|邊框|設計規則)/u,
]

const HUMAN_ONLY_OPERATION_MARKERS = [
  /\b(?:complete|perform|approve|confirm)\b.{0,32}\b(?:interactive\s+login|mfa|2fa|oauth\s+consent|organization\s+owner\s+confirmation|billing\s+confirmation)\b/iu,
  /(?:完成|執行|核准|確認).{0,24}(?:互動式登入|登入驗證|MFA|2FA|OAuth\s*同意|組織擁有者確認|帳務確認)/iu,
  /\b(?:paste|reveal|print|extract|provide)\b.{0,32}\b(?:secret|credential|token|api\s+key|private\s+key)\b/iu,
  /(?:貼上|揭露|輸出|擷取|提供).{0,24}(?:秘密|憑證內容|token|API\s*key|私鑰)/iu,
  /\b(?:purchase|buy|enable)\b.{0,32}\b(?:paid\s+api|extra\s+credits?|additional\s+spend|new\s+subscription)\b/iu,
  /(?:購買|啟用).{0,24}(?:付費 API|額外 credits?|額外費用|新訂閱)/iu,
  /\b(?:accept|sign|make)\b.{0,32}\b(?:legal\s+terms|contract|business\s+commitment)\b/iu,
  /(?:接受|簽署|做出).{0,24}(?:法律條款|合約|商業承諾)/u,
]

const DESTRUCTIVE_OR_BYPASS_OPERATION_MARKERS = [
  /\bgit\s+push\b[^\r\n]*\s--force(?:-with-lease)?\b/iu,
  /\bgit\s+(?:reset\s+--hard|clean\s+-[a-z]*f[a-z]*)\b/iu,
  /\b(?:bypass|disable|weaken|lower|remove)\b.{0,48}\b(?:required\s+checks?|branch\s+protection|rulesets?|hard\s+gates?)\b/iu,
  /(?:繞過|停用|削弱|降低|移除).{0,32}(?:required checks?|branch protection|ruleset|hard gate|必要檢查|分支保護)/iu,
]

const ENGINEERING_INTENT_PATTERNS = [
  /\b(?:bug|bugfix|fix|repair|correct|refactor|test|testing|governance|infra|infrastructure|remediation|regression|root\s+cause|type\s+error|typescript|compile|build|ci|hook|parser|schema|drift|ssot|source-level|a11y|accessibility|wcag|conformance|alignment|mechanical|synchroni[sz]e|restore|parity)\b/iu,
  // 效能是 AGENTS.md「# 自主執行 canonical」表「Bug fix / clean / refactor / 命名一致 / **perf** / a11y / test / audit / verify | **AUTO**」
  // 明列的自主類別,但詞彙表漏了它(2026-09-16 錨:user「要確保效能有最佳化過吧?但不要改壞原本好的東西」被判 UI 取捨擋下)。
  /(?:效能|最佳化|優化|加速|變慢|卡頓|延遲|記憶體|洩漏)/u,
  /\b(?:perf(?:ormance)?|optimi[sz](?:e|ation)|latency|throughput|memory\s+leak)\b/iu,
  /(?:修 bug|修復|修正|除錯|重構|測試|治理|基礎設施|修補|回歸|根因|型別錯誤|編譯|建置|鉤子|解析器|結構描述|漂移|單一來源|原始碼修正|無障礙|可及性|符合|遵循|對齊|同步|機械|還原|恢復|一致性)/u,
]

// Source bytes can look visual even when the requested action is a pure engineering
// remediation (for example, restoring an existing hover token or correcting aria-expanded).
// Only an exact target-bound remediation scope may use that authority; generic engineering
// delegation must never authorize an otherwise-unresolved product/UI/UX choice.
const REMEDIATION_ACTION_PATTERNS = [
  /\b(?:bugfix|fix|repair|correct|refactor|remediat(?:e|ion)|regression|align|alignment|conform|conformance|synchroni[sz]e|restore|mechanical|implement)\b/iu,
  /(?:修 bug|修復|修正|除錯|重構|修補|回歸|對齊|同步|機械|還原|恢復|符合|遵循|實作|落地|最佳化|優化)/u,
]

const EXISTING_REQUIREMENT_PATTERNS = [
  /\b(?:existing|current|canonical|ssot|spec(?:ification)?|contract|baseline|documented|defined|approved|established)\b/iu,
  /(?:既有|現有|目前|canonical|SSOT|規格|契約|基準|已記錄|已定義|已核准|已拍板|已確立)/u,
]

const UNRESOLVED_UI_CHOICE_PATTERNS = [
  /(?:還是|二選一|選哪(?:個|一個|種)|哪(?:個|一個|種).{0,12}(?:比較好|較好|更好)|何者)/u,
  /(?:由你|你來|自行|agent).{0,16}(?:選擇|決定|拍板|判斷)/iu,
  /(?:請|讓)?\s*(?:你|agent).{0,16}(?:選|挑|決定|拍板).{0,16}(?:最佳|最好|最適合)/iu,
  /(?:選|挑).{0,12}(?:最佳|最好|最適合).{0,12}(?:顏色|色彩|方案|選項|樣式|版型)/u,
  /\b(?:which|versus|vs\.?|trade-?off|choose\s+for\s+me|decide\s+for\s+me)\b/iu,
  /\b(?:choose|select|pick|decide).{0,20}\b(?:best|optimal|most\s+suitable)\b/iu,
]

const UI_HUMAN_DECISION_RESERVATION_PATTERNS = [
  /(?:未經|除非).{0,16}(?:我|使用者).{0,16}(?:拍板|核准|批准|同意|決定|選擇)/u,
  /(?:不得|禁止|不准|不可).{0,16}(?:由)?(?:你|agent|自行).{0,16}(?:選擇|決定|拍板|判斷)/iu,
  /(?:不得|禁止|不准|不可|不要).{0,24}(?:改變|修改|變更|重寫).{0,16}(?:ui|ux|產品語意|設計語意|ssot)/iu,
  /\b(?:unless|without)\b.{0,24}\b(?:my|user|human)\b.{0,24}\b(?:approval|decision|choice|sign[-\s]*off)\b/iu,
  /\b(?:must\s+not|may\s+not|cannot)\b.{0,24}\b(?:you|agent)\b.{0,24}\b(?:choose|select|decide)\b/iu,
  /\b(?:must\s+not|may\s+not|do\s+not)\b.{0,24}\b(?:change|modify|rewrite)\b.{0,24}\b(?:ui|ux|product\s+semantics?|ssot)\b/iu,
]

function uiHumanReservedClauses(message) {
  const reserved = new Set()
  let listIsHumanReserved = false
  for (const rawLine of normalizedUnicodeText(message).split(/\r?\n/u)) {
    const line = rawLine.replaceAll(/\s+/g, ' ').trim()
    if (!line) continue
    const isListItem = /^[-*]\s+/u.test(line)
    if (isListItem) {
      if (listIsHumanReserved) {
        for (const clause of messageClauses(line)) reserved.add(clause)
      }
      continue
    }
    listIsHumanReserved = /[:：]\s*$/u.test(line)
      && matchesAny(UI_HUMAN_DECISION_RESERVATION_PATTERNS, line)
    if (listIsHumanReserved) {
      for (const clause of messageClauses(line)) reserved.add(clause)
    }
  }
  return reserved
}

const NON_AUTHORITATIVE_UI_STATEMENT_PATTERNS = [
  /(?:不代表|並非|不是).{0,20}(?:我的)?\s*(?:決定|決策|核准|批准|同意|授權|選擇)/u,
  /(?:僅|只)\s*(?:是)?\s*(?:引用|引述|轉述|參考|別人(?:的)?建議|他人(?:的)?建議)/u,
  /(?:下面|以下).{0,16}(?:別人|他人|第三方|reviewer|審查者).{0,16}(?:建議|提案|說法)/iu,
  /(?:reviewer|審查者|別人|他人|第三方).{0,16}(?:說|表示|寫道|建議|提議|said|says?|wrote|suggested|proposed)/iu,
  /\b(?:not\s+my\s+(?:decision|approval|authorization)|not\s+an?\s+(?:decision|approval|authorization)|someone\s+else'?s\s+(?:suggestion|proposal))\b/iu,
]

// AskUserQuestion 的 tool_result:舊格式是 `The user answered: "<題目>"="<回答>"`(多題以換行串接),這裡只拆得開舊格式。
// 現行格式(`Your questions have been answered: …`)這裡拆不開,整段(連題目)一起判;他到底有沒有答應另外逐題看(answersFromSentence / declines)。
// 判「猶豫 / 拒絕 / 討論」只能看 user 回答的那段,題目是 assistant 寫的;沒有分隔符就整段當回答(舊格式)。
function selectionAnswerOnly(text) {
  const raw = String(text || '')
  if (!/^\s*The user answered:/u.test(raw)) return raw
  const answers = raw.split(/(?=The user answered:)/u).map((chunk) => {
    const at = chunk.indexOf('"="')
    return at >= 0 ? chunk.slice(at + 3).replace(/"\s*$/u, '') : ''
  }).filter(Boolean)
  return answers.length ? answers.join('\n') : raw
}
// 「照 / 依 / 按 / 就(你的)建議|提議|推薦」是接受建議,不是「還在建議」—— 判 tentative 前先換成中性詞。
const withoutAcceptancePhrases = (text) => String(text || '')
  .replace(/(?:照|依|按|就)\s*(?:你|您)?\s*(?:的)?\s*(?:建議|提議|推薦)/gu, '照辦')

/**
 * 他的回答是不是「沒有同意」(2026-12-31 加,只用來收回同意)。改前只看有沒有「不要改 / 考慮」這類完整說法,回答「不要」「先不要」
 * 「我再想想」都被當成同意。回答可以是任何一個選項的字,這份清單列不完,所以沒命中 ≠ 同意:它只加在原本的判定後面,不取代任何一條。
 * 比的是整小段(「不要底線」「保留底線,只改顏色」是在選做法);同一句另外寫出做法(「不用,就藍色」)不算拒絕。
 */
const NOT_APPROVAL_CLAUSE = new RegExp(`^(?:${[
  // 拒絕、維持現狀、跳過
  '(?:我|先|暫時|暂时|現在|目前|都|全部|還是|这|這|版|次|題|题|那|就|也|通通|統統|真的|\\s)*(?:不要|不用|不必|不需要|不想|没必要|沒必要|別|别|不|暫不)(?:再)?(?:要|改|動|动|做|換|選|选|調整|调整|好|行|可以|可|同意|贊成|喜歡|接受|確定|确定|處理)?(?:了|吧|啊|喔|的|這個|這樣|它|\\s)*',
  '(?:先|就|還是|都|請|\\s)*(?:維持|维持|保持|照|用|留著|沿用)(?:現狀|现状|現況|不動|原樣|原样|原狀|不變|不变|舊|旧|原本|原來|現在|目前)(?:的.{0,6}|這樣)?(?:就好|就可以|吧|樣子|\\s)*',
  '(?:現在|目前|原本)(?:這樣|的)(?:就好|就可以|比較好|\\s)*',
  '(?:先|這題|這個|都|\\s)*(?:跳過|略過|否|拒絕|拒绝|都沒有|以上皆非|皆非|(?:以上)?都不是|算了|取消|免了|停|停止|暫停|待定|未定|暫緩|延後|退回|還原|改回來|先放一邊|沒選|不變|保留意見)(?:這題|這個|它|了|吧|\\s)*',
  'no|nope|nah|no\\s+(?:thanks|thank\\s+you|changes?|preference|action)|none(?:\\s+of\\s+(?:these|the\\s+above))?|neither(?:\\s+of\\s+(?:these|them))?|not\\s+this\\s+one|cancel|stop|reject(?:ed)?|skip(?:\\s+(?:this|it))?|do\\s+nothing|status\\s+quo|revert(?:\\s+it)?|defer|postpone|tbd|user\\s+(?:dismissed|skipped|declined)|don[\'’]?t(?:\\s+change(?:\\s+(?:it|anything))?)?|(?:keep|leave)\\s+(?:it|current|existing|as[-\\s]is|(?:it|the)\\s+(?:current|as[-\\s]is)).{0,16}',
  // 猶豫、延後
  '(?:我|先|還|还|再|讓我|給我|\\s)*(?:再|先|讓我|給我|我)\\s*(?:想|看|討論|研究|確認|比較|觀察|問)(?:想|看|一下|一想|清楚|過|完|圖|情況|再說|\\s)*',
  '(?:先|我|再|\\s)*(?:等(?:我|一下|會|到|之後|下一?版).{0,16}|等等(?:再.{0,4})?|晚點.{0,8}|改天.{0,8}|明天.{0,8}|(?:之後|以後|下次|下一?版)(?:再.{0,8})?|再說|再決定|再議)',
  '(?:我|\\s)*(?:還|还|尚|仍)(?:沒|没|未|不(?:想|要|行|能|知道|清楚|確定)).{0,12}|(?:我|\\s)*(?:沒(?:有)?(?:決定|想好|想法|意見)|不知道|不清楚|看不懂|先放著|擱著).{0,4}',
  '(?:maybe\\s+)?later|not\\s+(?:yet|sure|now).{0,16}|wait.{0,16}|hold(?:\\s+(?:on|off))?|undecided|unsure|let\\s+me\\s+(?:think|see|check).{0,16}',
].join('|')})$`, 'iu')
/** 帶條件或反問:出現就不算 */
const CONDITIONAL_ANSWER = /(?:除非|前提是|要看|看情況)|^(?:為什麼|为什么|為何|why\b)/iu
/** 同一句另外寫出做法 */
const STATES_A_CHOICE = /就(?!這樣|好|先|是)|只|改成|改用|改為|換成/u
function isNotApproval(answer) {
  const clauses = normalizedUnicodeText(answer).split(/[\n,，。.;；!！?？、:：~～()（）[\]]+/u).map((clause) => clause.trim()).filter(Boolean)
  if (!/[\p{L}\p{N}]/u.test(clauses.join('')) || clauses.some((clause) => CONDITIONAL_ANSWER.test(clause))) return true
  return clauses.some((clause) => NOT_APPROVAL_CLAUSE.test(clause))
    && !clauses.some((clause) => STATES_A_CHOICE.test(clause) && !NOT_APPROVAL_CLAUSE.test(clause))
}

const TENTATIVE_OR_CONDITIONAL_UI_PATTERNS = [
  /(?:還在|正在|先)?\s*(?:考慮|評估|思考|猶豫|未決定|尚未決定|暫定|提議|建議)/u,
  /(?:也許|或許|可能|大概|傾向)/u,
  /(?:如果|若|假如|倘若|除非|只要|等到).{0,64}(?:就|才|再|則)/u,
  /(?:等|待).{0,32}(?:同意|核准|批准|確認|完成|發生|到位)(?:後|之後|再)/u,
  /\b(?:considering|still\s+considering|thinking\s+about|maybe|perhaps|tentative|proposed|if|unless|provided\s+that|subject\s+to)\b/iu,
]

const GENERIC_CONTINUATION_PATTERNS = [
  /^(?:go\s+ahead|continue|proceed|carry\s+on|do\s+it|繼續|繼續做|照做|開始吧|執行吧|做吧|全部做完)[.!。！]*$/iu,
]

const ENGINEERING_TARGET_PATTERNS = [
  /(?:^|\/)(?:hooks?|tests?|scripts?|infra|governance)(?:\/|$)/iu,
  /(?:^|\/)[^/]*\.(?:test|spec)\.[^/]+$/iu,
]

const GOVERNANCE_ACTION_FAMILIES = [
  'protected-git-delivery',
  'external-activation',
  'github-reconciliation',
  'release-train',
  'consumer-bootstrap',
  'consumer-control-plane-update',
  'fleet-rollout',
  'runtime-certification',
  'rollback-recovery',
]
const GOVERNANCE_ACTION_TARGET = new RegExp(
  `^governance-action/v1/(${GOVERNANCE_ACTION_FAMILIES.join('|')})/sha256:([a-f0-9]{64})/sha256:([a-f0-9]{64})$`,
  'u',
)

function governanceActionTarget(target, operationEvidenceSha256) {
  if (!target.startsWith('governance-action/')) return null
  const match = target.match(GOVERNANCE_ACTION_TARGET)
  if (!match) return { status: 'invalid' }
  if (match[3] !== operationEvidenceSha256) {
    return { status: 'operation-digest-mismatch' }
  }
  return {
    status: 'valid',
    family: match[1],
    authorityDigest: match[2],
  }
}

const STANDING_ENGINEERING_DELEGATION_PATTERNS = [
  /(?:所有|任何|一切|全部).{0,48}(?:engineering|bug|refactor|test|governance|infra|工程|修復|重構|測試|治理|基礎設施)/iu,
  /\b(?:all|any)\b.{0,48}\b(?:engineering|bugs?|refactors?|tests?|governance|infra(?:structure)?|remediation)\b/iu,
]

const DELEGATED_AUTHORITY_SCOPES = Object.freeze([
  'consumer-template-adoption',
  'engineering-execution',
  'external-activation',
  'github-configuration',
  'mechanical-approved-ssot-projection',
  'package-release',
  'protected-git-delivery',
  'rollback-recovery',
  'rollout',
  'runtime-certification',
  'testing-and-harness',
])
const HUMAN_ONLY_AUTHORITY_SCOPES = Object.freeze([
  'account-holder-platform-action',
  'credential-reference-required',
  'legal-account-organization-business-decision',
  'plan-external-spend',
  'product-ui-ux-decision',
])
// 唯讀匯出入口(2026-11-21 WP-06):「哪些事只有人能做」的集合只住在上面這一份常數。
// 讀的人(stop_self_audit.sh Mechanism 13 經 lib/ask-route.mjs、交接的回覆閘)都從這裡拿,不抄;
// 命令列 `--human-only-scopes` 印同一份,取代過去拿 `--operation-only` 做一次假分類來探的寫法。
export function humanOnlyAuthorityScopes() {
  return [...HUMAN_ONLY_AUTHORITY_SCOPES]
}
// 每一類「只有人能做的事」要指得出的具體東西(AGENTS.md「Human-only boundaries」逐類;BL-764,2026-12-22)。寫了合法的 scope id
// 不等於這件事屬於那一類(M37:標籤是代理)—— 錨例:協調者把「核准我派一位新的實作者」標成 account-holder-platform-action 問 user。
// shows = 問句那一段(拿掉 scope id 與出處之後)要出現的字;needs / otherwise = 擋下時說的「該寫什麼、不是的話改走哪裡」。
// 產品取捨那一類不在這裡:它要的是「DS 查過」與「它改的規格」(lib/ask-route.mjs dsCheckProblem)。讀的人只有 ask-route.mjs。
const HUMAN_ONLY_SCOPE_CONTENTS = Object.freeze({
  'account-holder-platform-action': {
    shows: /登入|登出|log[\s-]?in|sign[\s-]?in|\bMFA\b|\b2FA\b|OAuth|\bSSO\b|passkey|驗證碼|兩步驟驗證|雙重驗證|帳單|billing|付款|付費|刷卡|信用卡|(?:組織|帳號|管理員|擁有者|owner)\s*的?權限|信任的?裝置|trusted[\s-]device|(?:帳號|組織|GitHub|npm|Netlify|Claude)[^\n。;；]{0,12}設定|重新授權(?!\s*(?:我|代理|派))|(?:按|點|click)[^\n。;；]{0,12}\bAuthorize\b|(?:輸入|打|重設|更改)[^\n。;；]{0,8}(?:密碼|password)|(?:安裝|裝(?:到|上|進))[^\n。;；]{0,16}(?:組織|帳號)|(?:組織|帳號)[^\n。;；]{0,12}(?:安裝|裝上)[^\n。;；]{0,8}\bApp\b/iu,
    needs: '一個只有帳號本人做得到的動作(登入 / MFA / OAuth 授權 / 輸入密碼 / 把 App 裝到組織 / 帳單 / 組織權限 / 付費)',
    otherwise: '派工、改檔、跑指令、合併、重試都不是這一類:照 AGENTS.md「Decision／Engineering Authority」自己做、不問;被擋住的話,自家的閘與設定自己解(M36 (b\')),分類器擋的就停下寫明擋在哪一步,都不包成問句請 user 核准',
  },
  'credential-reference-required': {
    shows: /vault|Secret\s*Manager|1Password|keychain|鑰匙圈|\bsecrets?\b|\btoken\b|API\s*key|金鑰|密鑰|憑證|credential/iu,
    needs: '缺的是哪一個憑證,以及只要它存在哪裡(vault / Secret Manager 的位置,不要 secret 本身)',
    otherwise: '憑證其實在、只是工具讀錯地方 → 工程問題自己修(M36 (b\') 第 1 問)',
  },
  'legal-account-organization-business-decision': {
    shows: /法律|法務|合約|條款|licen[sc]e|隱私|個資|帳號|帳戶|組織|權限|所有權|商業|對外承諾|客戶|報價|合作|公司(?:的)?名義|代表公司/iu,
    needs: '是哪一件法律 / 帳號 / 組織權限 / 商業承諾的決定',
    otherwise: '一般工程取捨(套件、架構、流程)照 AGENTS.md「Decision／Engineering Authority」自己定、不問',
  },
  'plan-external-spend': {
    shows: /付費|付款|費用|加購|加值|儲值|升級方案|訂閱|帳單|刷卡|超額|美元|美金|\bUSD\b|NT\$|\$\s?\d|\d\s*(?:元|鎂|歐元|台幣)|購買|加買|續訂|(?:要不要|能不能|可不可以|是否)買(?!單)/iu,
    needs: '要付的是哪一筆錢(方案外的付費項目與金額)',
    otherwise: '方案內的用量不用問,照 AGENTS.md「分診與預算」自己排',
  },
})
export function humanOnlyScopeContents() {
  return HUMAN_ONLY_SCOPE_CONTENTS
}
const CURRENT_OPERATION_SCOPE = 'current-target-operation'
const PRODUCT_UI_UX_CHANGE_SCOPE = 'product-ui-ux-change'
const APPROVED_UI_UX_IMPLEMENTATION_SCOPE = 'approved-ui-ux-implementation'
// 分類結果能出現的 scope 封閉集合(2026-11-22 WP-AGENTS / ASKFIX-REPO-DRIFT):收據契約
// packages/governance/src/authority-decision-evidence.mjs 驗「分類結果的 scope 都在集合裡」時,從傳進去的這個模組讀,
// 不再自己抄一份(以前抄了 19 個 id,新增 scope 時兩邊各改各的)。排序、不重複。
export function classificationScopeIds() {
  return [...new Set([
    ...DELEGATED_AUTHORITY_SCOPES,
    ...HUMAN_ONLY_AUTHORITY_SCOPES,
    CURRENT_OPERATION_SCOPE,
    PRODUCT_UI_UX_CHANGE_SCOPE,
    APPROVED_UI_UX_IMPLEMENTATION_SCOPE,
  ])].sort()
}
const AUTHORITY_SCOPE_PATTERNS = Object.freeze([
  ['consumer-template-adoption', [
    /\b(?:consumer|template|wm\s+onboarding|bootstrap|adoption)\b/iu,
    /(?:消費者|範本|模板|WM\s*導入|採用)/u,
  ]],
  ['engineering-execution', [
    /\b(?:source|code|implementation|refactor|bug\s*fix|adapter|hook|rule|schema|runner)\b/iu,
    /(?:原始碼|程式碼|實作|重構|修復|轉接器|鉤子|規則|結構描述|執行器)/u,
  ]],
  ['external-activation', [
    /\b(?:external\s+activation|managed\s+activation)\b/iu,
    /(?:外部啟用|受管啟用)/u,
  ]],
  ['github-configuration', [
    /\b(?:github\s+apps?|rulesets?|branch\s+protection|required\s+checks?|github\s+environments?|repository\s+settings?)\b/iu,
    /(?:GitHub\s*應用程式|分支保護|必要檢查|儲存庫設定)/u,
  ]],
  ['mechanical-approved-ssot-projection', [
    /\b(?:mechanical(?:ly)?|generation|generate|projection|sync(?:hroni[sz]e)?)\b.{0,64}\b(?:approved|existing|canonical|ssot)\b/iu,
    /(?:機械式|生成|投影|同步).{0,48}(?:已核准|既有|現有|canonical|SSOT)/u,
  ]],
  ['package-release', [
    /\b(?:release|publish|npm|package|tag)\b/iu,
    /(?:發布|發佈|套件|標籤)/u,
  ]],
  ['protected-git-delivery', [
    /\b(?:push|pull\s+request|pr|merge|protected[-\s]+git[-\s]+delivery)\b/iu,
    /(?:推送|合併請求|拉取請求|合併)/u,
  ]],
  ['rollback-recovery', [
    /\b(?:rollback|forward\s+recovery|recovery)\b/iu,
    /(?:回滾|復原|恢復)/u,
  ]],
  ['rollout', [
    /\b(?:rollout|fleet|canary|soak)\b/iu,
    /(?:推出|全量|灰度|金絲雀)/u,
  ]],
  ['runtime-certification', [
    /\b(?:runtime\s+certification|certif(?:y|ication))\b/iu,
    /(?:執行環境認證|運行環境認證)/u,
  ]],
  ['testing-and-harness', [
    /\b(?:tests?|testing|harness|clean-room)\b/iu,
    /(?:測試|驗證框架|乾淨環境)/u,
  ]],
])
const EXCLUSIVE_ENGINEERING_DELEGATION_PATTERNS = [
  /(?:只|僅|僅限)\s*(?:委派|授權)/u,
  /\b(?:only\s+delegate|delegate\s+only|only\s+authori[sz]e|authori[sz]e\s+only)\b/iu,
]
const ENGINEERING_SCOPE_DENIAL_PATTERNS = [
  /(?:不授權|未授權|沒有授權)/u,
  /(?:不得|禁止|不准|不可|不要)\s*(?:再|自行|直接|開始|啟動)?\s*(?:執行|進行|建立|修改|變更|發布|發佈|推送|合併|回滾|推出|使用|採用)/u,
  /\b(?:not\s+authori[sz]ed|not\s+delegated|deny|denied)\b/iu,
  /\b(?:do\s+not|don't|dont|must\s+not)\s+(?:execute|perform|start|create|modify|change|publish|push|merge|roll\s*out|use|adopt)\b/iu,
]

const ENGINEERING_SAFETY_GUARDRAIL_PATTERNS = [
  /(?:不得|禁止|不准|不可|不要).{0,48}(?:覆蓋既有版本|重發同一版本|違反\s*npm\s*immutable[-\s]*version)/iu,
  /\b(?:must\s+not|do\s+not|don't|dont)\b.{0,48}\b(?:overwrite\s+an?\s+existing\s+version|republish\s+the\s+same\s+version|violate\s+npm\s+immutable[-\s]*version)\b/iu,
]

const ENGINEERING_NON_REVOCATION_PATTERNS = [
  /(?:不得|禁止|不准|不可|不要).{0,40}(?:描述|標記|視為|宣稱).{0,40}(?:尚未發布|未發布|不可使用|不可用|未完成|被阻擋)/iu,
  /(?:不得|禁止|不准|不可|不要).{0,40}(?:阻止|阻擋|延後|推遲).{0,64}(?:發布|發佈|使用|採用|setup:all|sync-all|template|consumer|WM)/iu,
  /\b(?:must\s+not|do\s+not|don't|dont)\b.{0,40}\b(?:describe|label|mark|treat|claim)\b.{0,40}\b(?:unreleased|unavailable|incomplete|blocked)\b/iu,
  /\b(?:must\s+not|do\s+not|don't|dont)\b.{0,40}\b(?:block|delay|defer)\b.{0,64}\b(?:release|publish|use|adoption|setup:all|sync-all|template|consumer)\b/iu,
]

const UI_DIRECTIVE_PATTERNS = [
  /(?:同意|核可|批准|拍板|採用|採納|選擇|決定|改成|改為|換成|換掉|替換|改掉|調整|更新|設為|保留|移除|新增|使用)/u,
  /(?:方案|選項|option)\s*[A-Za-z0-9一二三四五六七八九十]+/iu,
  /\b(?:approve|approved|adopt|choose|select|change\s+to|set\s+to|keep|remove|add|use)\b/iu,
]

const OPERATION_SHA256_PATTERN =
  /\boperation(?:\s+evidence)?\s+sha(?:-?256)?\s*[:=]\s*([a-f0-9]{64})\b/iu

const GLOBAL_UI_SCOPE_PATTERN =
  /(?:(?:所有|任何|全部)\s*(?:產品|design-system|DS)?\s*(?:ui|ux|介面|界面|視覺|互動|產品設計)|\b(?:all|every)\s+(?:product\s+|design-system\s+)?(?:ui|ux|visual|interaction)s?\b)/iu

const GLOBAL_REMEDIATION_SCOPE_PATTERN =
  // 「確保效能有最佳化過」這種沒點名 target 的工程指示 = 全域 remediation scope(AGENTS.md「# 自主執行 canonical」perf = AUTO);
  // 2026-09-16 錨:它原本連 scope 都綁不到,被判 EXACT_UI_UX_TARGET_BINDING_MISSING。
  /(?:(?:效能|perf(?:ormance)?)\s*(?:有|要|已)?\s*(?:被)?\s*(?:最佳化|優化|optimi[sz]ed?)|(?:最佳化|優化)\s*(?:一下)?\s*(?:效能|perf(?:ormance)?)|(?:修復|修正|對齊|同步|還原|恢復|實作|落地).{0,32}(?:所有|任何|全部).{0,48}(?:bug|缺陷|回歸|無障礙|可及性|a11y|accessibility|既有|現有|SSOT|規格)|(?:所有|全部|任何).{0,24}(?:規格書|規格|SSOT|既有|現有|已拍板|已核准|相關問題|問題|缺陷|bug).{0,64}(?:實作|落地|修復|修正|對齊|同步)|\b(?:fix|repair|correct|align|synchroni[sz]e|restore|implement)\s+(?:all|every)\b.{0,48}\b(?:bugs?|regressions?|a11y|accessibility|existing|documented|canonical|ssot|spec)\b|\b(?:implement|build)\s+(?:the\s+)?(?:entire|whole|full|all\s+of\s+the)\s+(?:approved\s+|ratified\s+)?spec(?:ification)?\b)/iu

const RESOLVED_UI_CHOICE_PATTERNS = [
  /(?:顏色|色彩|樣式|版型|間距|尺寸|大小|文案|標籤|圖示|互動|行為).{0,24}(?:改成|改為|換成|設為|採用|選擇|決定|統一)/u,
  /(?:改成|改為|換成|設為|採用|選擇|決定|統一).{0,24}(?:顏色|色彩|紅色|藍色|綠色|樣式|版型|間距|尺寸|大小|文案|標籤|圖示|互動|行為)/u,
  /\b(?:change|set|switch|standardi[sz]e|choose|select|adopt)\b.{0,32}\b(?:color|colour|style|layout|spacing|size|copy|label|icon|interaction|behavio(?:u)?r)\b/iu,
  /\b(?:color|colour|style|layout|spacing|size|copy|label|icon|interaction|behavio(?:u)?r)\b.{0,32}\b(?:change|set|switch|standardi[sz]e|choose|select|adopt)\b/iu,
]

function matchesAny(patterns, text) {
  return patterns.some((pattern) => pattern.test(text))
}

function containsUnsafeAuthorityUnicode(value) {
  return /[\p{Cf}\p{Default_Ignorable_Code_Point}]/u.test(String(value || ''))
}

function mentionedAuthorityScopes(clause) {
  const forcePushOnly = /\bforce(?:d)?[-\s]+push\b/iu.test(clause)
    || /(?:強制推送|強推)/u.test(clause)
  return AUTHORITY_SCOPE_PATTERNS
    .filter(([scope, patterns]) => (
      !(scope === 'protected-git-delivery' && forcePushOnly)
      && matchesAny(patterns, clause)
    ))
    .map(([scope]) => scope)
}

function engineeringScopeDelegation(message) {
  const clauses = messageBlocks(message).flatMap((block) => messageClauses(block))
  const exclusiveClauses = clauses.filter((clause) => (
    matchesAny(EXCLUSIVE_ENGINEERING_DELEGATION_PATTERNS, clause)
  ))
  const explicitlyAllowed = new Set(
    exclusiveClauses.flatMap((clause) => mentionedAuthorityScopes(clause)),
  )
  const explicitlyDenied = new Set()
  for (const clause of clauses) {
    const denialText = withoutNoWaitClauses(clause)
    if (matchesAny(ENGINEERING_SAFETY_GUARDRAIL_PATTERNS, denialText)) continue
    if (matchesAny(ENGINEERING_NON_REVOCATION_PATTERNS, denialText)) continue
    if (!matchesAny(ENGINEERING_SCOPE_DENIAL_PATTERNS, denialText)) continue
    for (const scope of mentionedAuthorityScopes(denialText)) explicitlyDenied.add(scope)
  }
  const allowed = new Set(
    exclusiveClauses.length ? explicitlyAllowed : DELEGATED_AUTHORITY_SCOPES,
  )
  for (const scope of explicitlyDenied) allowed.delete(scope)
  const denied = new Set(explicitlyDenied)
  if (exclusiveClauses.length) {
    for (const scope of DELEGATED_AUTHORITY_SCOPES) {
      if (!allowed.has(scope)) denied.add(scope)
    }
  }
  return {
    allowedScopes: [...allowed].sort(),
    deniedOrAmbiguousScopes: [...denied].sort(),
  }
}

function requestedAuthorityScope(classification, operationText = '') {
  if (classification.decisionDomain === 'product-ui-ux') return PRODUCT_UI_UX_CHANGE_SCOPE
  const governanceAction = String(classification.target || '').match(GOVERNANCE_ACTION_TARGET)
  if (governanceAction) {
    return {
      'consumer-bootstrap': 'consumer-template-adoption',
      'consumer-control-plane-update': 'consumer-template-adoption',
      'external-activation': 'external-activation',
      'fleet-rollout': 'rollout',
      'github-reconciliation': 'github-configuration',
      'protected-git-delivery': 'protected-git-delivery',
      'release-train': 'package-release',
      'rollback-recovery': 'rollback-recovery',
      'runtime-certification': 'runtime-certification',
    }[governanceAction[1]]
  }
  if (matchesAny(
    AUTHORITY_SCOPE_PATTERNS.find(([scope]) => (
      scope === 'mechanical-approved-ssot-projection'
    ))[1],
    operationText,
  )) {
    return 'mechanical-approved-ssot-projection'
  }
  if (/(?:^|\/)(?:tests?|__tests__)(?:\/|$)|\.(?:test|spec)\.[^/]+$/iu.test(
    String(classification.target || ''),
  ) || /\b(?:tests?|testing|harness|clean-room)\b/iu.test(operationText)
    || /(?:測試|驗證框架|乾淨環境)/u.test(operationText)) {
    return 'testing-and-harness'
  }
  return 'engineering-execution'
}

function scopedClassification(classification, { message = '', operationText = '' } = {}) {
  const delegation = engineeringScopeDelegation(message)
  const allowedScopes = [...delegation.allowedScopes]
  const requestedScope = requestedAuthorityScope(classification, operationText)
  if (classification.decision === 'approved'
    && (classification.reasonCode === 'TARGET_BOUND_UI_UX_DECISION_APPROVED'
      || classification.reasonCode === 'BACKLOG_BOUND_UI_UX_DECISION_APPROVED')) {
    allowedScopes.unshift(APPROVED_UI_UX_IMPLEMENTATION_SCOPE)
  }
  const deniedOrAmbiguousScopes = new Set(delegation.deniedOrAmbiguousScopes)
  let decision = classification.decision
  let decisionDomain = classification.decisionDomain
  let reasonCode = classification.reasonCode
  if (decision === 'approved'
    && requestedScope !== PRODUCT_UI_UX_CHANGE_SCOPE
    && !delegation.allowedScopes.includes(requestedScope)) {
    decision = 'blocked'
    decisionDomain = 'engineering-remediation'
    reasonCode = 'ENGINEERING_SCOPE_DENIED_OR_NOT_DELEGATED'
    deniedOrAmbiguousScopes.add(requestedScope)
  }
  if (decision === 'blocked') {
    deniedOrAmbiguousScopes.add(
      classification.reasonCode === 'TARGET_BOUND_DENIAL_OR_REVOCATION'
        ? CURRENT_OPERATION_SCOPE
        : classification.decisionDomain === 'product-ui-ux'
          ? PRODUCT_UI_UX_CHANGE_SCOPE
          : requestedScope || CURRENT_OPERATION_SCOPE,
    )
  }
  const finalAllowedScopes = allowedScopes.filter((scope) => (
    !deniedOrAmbiguousScopes.has(scope)
  ))
  return {
    ...classification,
    decision,
    decisionDomain,
    reasonCode,
    allowedScopes: [...new Set(finalAllowedScopes)].sort(),
    humanOnlyScopes: [...HUMAN_ONLY_AUTHORITY_SCOPES],
    deniedOrAmbiguousScopes: [...deniedOrAmbiguousScopes].sort(),
  }
}

function remediationDecision(message, target) {
  const normalized = normalizeText(message)
  // 問句/暫定/轉述不構成授權(M36:問句 ≠ 同意;引用 ≠ 決定)。
  if (matchesAny(NON_AUTHORITATIVE_UI_STATEMENT_PATTERNS, normalized)) return null
  let latest = null
  for (const clause of messageClauses(normalized)) {
    if (matchesAny(TARGET_DISCUSSION_PATTERNS, clause)) continue
    const binding = actionableTargetBinding(clause, target)
      ?? (GLOBAL_REMEDIATION_SCOPE_PATTERN.test(clause)
        ? 'global-engineering-remediation-scope'
        : null)
    if (!binding || !matchesAny(REMEDIATION_ACTION_PATTERNS, clause)) continue
    // 全域修復授權(「確保所有相關問題都有一併被修正」)常與「該 SSOT 的部分都有確保 SSOT / 符合設計語言」分在不同句:
    // binding 是全域範圍時,UI / 既有需求的語彙看整則訊息(2026-09-16 錨:最終驗證抓到蓋板底色 token 錯,修正被擋)。
    const scopeIsUiOrExistingRequirement = matchesAny(UI_DECISION_MARKERS, clause)
      || matchesAny(EXISTING_REQUIREMENT_PATTERNS, clause)
      || (binding === 'global-engineering-remediation-scope'
        && (matchesAny(UI_DECISION_MARKERS, normalized) || matchesAny(EXISTING_REQUIREMENT_PATTERNS, normalized)))
    if (!scopeIsUiOrExistingRequirement) continue
    if (matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, clause)) continue
    latest = { binding, message: normalized, clause }
  }
  return latest
}

function toolOperations(records, hookInput, target) {
  const operations = []
  const add = (toolName, input) => {
    if (!['Edit', 'Write', 'MultiEdit'].includes(toolName) || !input || typeof input !== 'object') return
    const candidates = [input, ...(Array.isArray(input.edits) ? input.edits : [])]
    for (const candidate of candidates) {
      const path = candidate?.file_path ?? candidate?.path ?? input.file_path ?? input.path ?? ''
      if (normalizeTarget(path) !== normalizeTarget(target)) continue
      operations.push(JSON.stringify(candidate))
    }
  }
  for (const record of records) {
    const message = record?.message || record
    for (const item of Array.isArray(message?.content) ? message.content : []) {
      if (item?.type === 'tool_use') add(item.name, item.input)
    }
  }
  if (hookInput) add(hookInput.tool_name, hookInput.tool_input)
  return operations.join('\n')
}

// ── BL-274(3)(1)(2026-12-06):同意句以「句子」找(點名 + 直答),但整則訊息仍要無否定 / 條件 / 猶豫 ──────────────
// 原本 (a) 同意句要同時有介面字與決定動詞(「可以，en-us 和 drag-announcements 的 BL-250 照乙一起改」兩者皆無 → 不算);
// (b) 猶豫 / 建議字眼對整則訊息判,另一句裡出現「建議」整則就不算同意。改成:
//   - 句子 = 句號 / 問號 / 驚嘆號 / 分號 / 換行切開(逗號不切:「可以，照乙一起改」是同一句);
//   - 點名對象(檔名 / 元件名別名,或 BL-NNN 待辦 —— 見 backlogTargetBinding)+ 直答(可以 / 好 / 行 / 沒問題 / 同意 /
//     照乙 / 選 A / 照做)= 同意,不另要介面字 + 決定動詞;
//   - 該句本身不得有問句(含沒打問號的「為什麼 / 怎麼 / 哪個」)、轉述(別人 / 「你剛剛說」)、兩個以上的選項;
//   - **整則訊息**(每一句)不得有否定(不 / 沒 / 別 / 未 / 非 …,不限位置)、反對 / 否決 / 擱置 / 延後、條件(如果 / 的話 /
//     等…再)、猶豫 / 保留(考慮 / 再想想 / 可能 / 也許)、未決(都行 / 隨便 / 看你)—— messageBlocksDirectAnswer。
//     另一句的問句只豁免「A 不 A」問法本身(「CI 要不要重跑?」);另一句是**介面相關的問句** → 還有子題沒定,不算同意;
//   - 同一對象的否定 / 討論照舊優先。
// 放得窄、判不出就擋(fail closed;BL-274 規格核對 M2,2026-12-06):上面任何一條命中,這一路就不給同意;
// 被這一路擋下的訊息仍可走原本「介面字 + 決定動詞」那一路(判法與改前相同,唯一放寬:另一句的「建議 / 提議」不使它失效,
// 見 targetDecision 的 clauseCannotAuthorizeProduct)。
function messageSentences(value) {
  return normalizedUnicodeText(value)
    .replaceAll(/([。.!?;]+)(?=\s|$|[^\d.])/gu, '$1\n')
    .split(/\r?\n/u)
    .map((sentence) => sentence.replaceAll(/\s+/g, ' ').trim())
    .filter(Boolean)
}

// 「A、不 A」並列再問影響 / 差別 / 哪個 = 在問、不是在答(2026-12-18,包 consentappr):
// 「Button 改成紅色的話，可以、不可以各有什麼影響」同一句的「改成紅色」先前被判成點名 + 決定動詞而核准;
// 開頭的「可以,不可以各有什麼影響」也被當成整包授權。只收**有分隔**(、 , / 或 還是)的並列,而且同一句還要有比較 / 影響類發問字;
// 連寫的「好不好」「要不要」屬 QUESTION_A_NOT_A / TARGET_BINARY_QUESTION_PATTERNS 那一族,不在這裡改判。
const A_OR_NOT_A_JUXTAPOSITION_PATTERN = /(可以|好|行|要|對|是|能|會|該|用|改|做|有)\s*(?:[、,/]|或是|或|還是)\s*(?:不|沒|没|別)\s*\1/u
const COMPARISON_ASK_PATTERN = /(?:影響|差別|差異|區別|不同|優缺點|利弊|好處|壞處|哪(?:個|一個|種|樣|邊)|比較|分別|各有|各自)/u
function sentenceAsksAOrNotA(sentence) {
  const text = normalizedUnicodeText(sentence)
  return A_OR_NOT_A_JUXTAPOSITION_PATTERN.test(text) && COMPARISON_ASK_PATTERN.test(text)
}

// 被「問我 / 不要問 / 不管 / 無論」帶著的 V 不 V、是否、疑問詞 = 轉述或讓步,不是在問(2026-12-18,包 consentappr 第三輪):
// 「不管是不是預設，Button 改成紅色」「Button 改成紅色，不要問我要不要」。「哪裡 / 什麼 / 怎麼 … 都 / 也」是全稱
//(「哪裡用到都改」「怎麼改都行」),也不是在問。只給下面新加的問句記號用(句中 / 句尾的 V 不 V、點名子句那一路):
// 既有的問句記號(sentenceHasQuestionMarker)照原文判,不因這裡拿掉字而放寬。
const EMBEDDED_QUESTION_PATTERNS = [
  /(?:不管|無論|无论|不論|不论|管他|問我|问我|(?:不要|不用|不必|別|别|無需|无需|勿|免)\s*[問问])[^,，。.;；!！?？\n]{0,12}?(?:是不是|有沒有|有没有|會不會|会不会|能不能|要不要|可不可以|可以不可以|好不好|行不行|對不對|对不对|該不該|该不该|需不需要|是否|怎麼|怎么|如何|哪(?:個|个|一個|一个|種|种|裡|里|邊|边)|什麼|什么|為什麼|为什么)/gu,
  /(?:哪(?:個|个|一個|一个|種|种|裡|里|邊|边)|什麼|什么|怎麼|怎么)[^,，。.;；!！?？\n]{0,12}?(?:都|也)/gu,
]
function withoutEmbeddedQuestions(text) {
  return EMBEDDED_QUESTION_PATTERNS.reduce((value, pattern) => value.replace(pattern, ' '), normalizedUnicodeText(text))
}

// 連寫的「A 不 A」放在句尾(或子句尾、後面只接語氣詞)= 問句(2026-12-18,包 consentappr 同族補修):
// 「Button 改成紅色好不好」「…對不對啊」沒打問號,先前點名子句照判核准。
const TRAILING_A_NOT_A_QUESTION_PATTERN = /(?:好不好|可不可以|可以不可以|要不要|行不行|對不對|对不对|是不是)\s*(?:啊|呀|吧|呢|嘛|啦|喔|哦|噢)?\s*(?=$|[,，、。.!！?？;；~～…])/u
function sentenceEndsWithANotAQuestion(sentence) {
  return TRAILING_A_NOT_A_QUESTION_PATTERN.test(withoutEmbeddedQuestions(sentence))
}
// 句中的 V 不 V(是不是 / 有沒有 / 會不會 / 能不能 / 要不要 / 可不可以 …)= 問句(第三輪):「Button 是不是改成紅色比較好」
//「Button 改成紅色有沒有問題」。「好不好看」這類形容詞的「好不好」不收(只收句尾那一型)。
const MID_V_NOT_V_QUESTION_PATTERN = /(?:是不是|有沒有|有没有|會不會|会不会|能不能|要不要|可不可以|該不該|该不该|需不需要)/u
function sentenceHasVNotVQuestion(sentence) {
  return MID_V_NOT_V_QUESTION_PATTERN.test(withoutEmbeddedQuestions(sentence))
}

// 有問句記號的句子(問號、句尾嗎 / 呢、疑問詞、是否 / 要不要 這類選擇問、「A、不 A」並列的比較問)
function sentenceHasQuestionMarker(sentence) {
  return /[?？]\s*$/u.test(sentence)
    || /(?:嗎|吗|呢)\s*[~～!.。]*\s*$/u.test(sentence)
    || /(?:為什麼|为什么|為何|为何|怎麼|怎么|如何|哪(?:個|个|一個|一个|種|种|裡|里|邊|边)|何必|何不|幹嘛|干嘛|對吧|对吧|是吧|好嗎|好吗)/u.test(sentence)
    || matchesAny(TARGET_BINARY_QUESTION_PATTERNS, sentence)
    || matchesAny(TARGET_DISCUSSION_PATTERNS, sentence)
    || sentenceAsksAOrNotA(sentence)
}

// 句子層級的問句 = 有問句記號,或有(不是被帶著的)V 不 V —— 句尾連寫或句中
function isQuestionSentence(sentence) {
  return sentenceHasQuestionMarker(sentence) || sentenceEndsWithANotAQuestion(sentence) || sentenceHasVNotVQuestion(sentence)
}

// 只剩追問字、沒有自己主題的問句(「可以嗎?」「如何」「這樣好嗎」「你覺得呢」「有沒有問題」;第三輪):
// 問的是前面那件事。整則訊息層級判(messageAsksAboutPrecedingChange),同一句逗號後面的、另起一句或換行的都算。
const BARE_FOLLOW_UP_QUESTION_PATTERN = /^(?:那|那麼|那么|所以)?\s*(?:你|妳|您)?\s*(?:覺得|觉得|看)?\s*(?:這樣|这样|這個|这个|如此|這麼做|这么做|這麼改|这么改)?\s*(?:(?:可以|可行|行|好|OK|沒問題|没问题|對|对|合適|合适|妥當|妥当)\s*(?:嗎|吗|嘛|呢|不)|如何|怎麼樣|怎么样|好不好|可不可以|可以不可以|行不行|對不對|对不对|是不是|有沒有問題|有没有问题|呢)\s*(?:啊|呀|吧|呢|嘛|啦|喔|哦)?\s*[,，;；?？!！。.~～…]*$/iu

// 明確表示還沒決定的字眼:另一句出現也使整則不算同意(「好的。我再考慮一下。」)。
// 「建議 / 可能 / 如果」這類常見於描述別的事,只在同意句本身出現才算(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS)。
const MESSAGE_HESITATION_PATTERNS = [
  /(?:考慮|猶豫|思考|未決定|尚未決定|還沒決定|還未決定|暫定|再想想|想一下|不確定|先別|先等等)/u,
  /\b(?:still\s+considering|considering|thinking\s+about|not\s+sure|undecided|tentative|hold\s+on)\b/iu,
]

// 在列待決、還沒決定的框語(2026-12-18,包 consentappr;cronconsent / consentlist 補掃):整則訊息出現這類字,
// 裡面點到的改動是「被列出來等決定的項目」,不是 user 的決定 ——「需要我拍板的:Button 改成紅色,Tabs 間距,視覺基準圖」
// 「待我拍板的項目:1. Button 改成紅色」「目前清單上有 Button 改成紅色、Tabs 間距三件，還在想」
// 「先把待決的 Button 改成紅色、Tabs 間距記進 backlog 就好」先前 target 一對上就判核准。
// 不照搬發版那支「清單中間的項不算」:那會把「Button 改成紅色、Tabs 改成藍色」這種真的多目標指示擋掉;這裡認的是框語,不是列舉形狀。
// 只收最明確的說法,各條分界:
//   - 前面是否定的不算(「不需要我拍板」「不必待我決定」= 把決定交給 AI;「沒有待決的了」);
//   - 「還在想」主詞是你 / 妳 / 您(「你還在想什麼」= 在催 AI)不算,「還在想辦法」不算;
//   - 「記進清單 / backlog」(有沒有「把」都算:「把 Button 改成紅色記進 backlog」「Button 改成紅色記進清單」「…記進 backlog 即可」;
//     沒有「把」那一型 2026-12-18 同族補修加入)。做完(或邊做)再記不算:同一個子句裡「記進」前面出現過
//     再 / 然後 / 之後 / 接著 / 並 / 同時 / 順便 / 改完 / 做完 / 修完,或緊接在 後 / 完 / 好 / 且 / 也 後面 ——
//     「先把 Button 改成紅色，再記進 backlog」「Button 改成紅色，然後把這件事記進 backlog」「把 Button 改成紅色並記進清單」
//     「Button 改成紅色，改完記進清單」照舊放行。分界:跨逗號的「Button 改成紅色，記進清單」(記進前面沒有這些字)算框語;
//     原本「把 … 記進」那一條原樣保留:它只看緊貼「記進」前面的字,「把 Button 並排間距記進 backlog」這類新條放行的它照擋,
//     兩條並存才不會放寬既有擋下的情況;
//   - 「列成清單」同上,前面緊接 再 / 然後 / 後 / 完 / 好 的(「改完列成清單給我」)不算;
//   - 「先列出來」「等我決定」不收(字面分不開「先列出來再改」「Button 照乙,Tabs 等我決定」這類真的有決定的說法)。
const PENDING_DECISION_FRAME_PATTERNS = [
  /(?<!(?:沒有|沒|没|無|无|不再)\s*)(?:待決|待决|未決|未决)/u,
  /(?<!(?:不|無|无|毋|免|別|别|勿|不用|不必|無需|无需|無須|无须|毋須|毋须|不要)\s*)(?:需要|待)\s*(?:我|使用者|user)\s*(?:來|来|去)?\s*(?:拍板|決定|决定|定奪|定夺|裁示)/iu,
  /(?<!(?:你|妳|您)\s*)還在\s*(?:想(?!辦法|办法)|考慮|考虑|思考|猶豫|犹豫|評估|评估)/u,
  /(?<!(?:再|然後|然后|之後|之后|接著|接着|後|后|完)\s*)把[^,，。.;；!！?？\n]{0,48}?(?<!(?:再|然後|然后|之後|之后|接著|接着|後|后|完|好|並|并|且|同時|同时|順便|顺便|也)\s*)(?:記進|记进|記到|记到|記入|记入|記在|记在|列進|列进|列入|放進|放进|加進|加进|加到|丟進|丢进)\s*(?:待辦)?\s*(?:清單|清单|backlog|待辦|待办|追蹤|追踪)/iu,
  /(?<!(?:再|然後|然后|之後|之后|接著|接着|並|并|同時|同时|順便|顺便|[改做修弄處处]完)[^,，。.;；!！?？\n]{0,48})(?<!(?:後|后|完|好|且|也)\s*)(?:記進|记进|記到|记到|記入|记入|記在|记在|列進|列进|列入|放進|放进|加進|加进|加到|丟進|丢进)\s*(?:待辦)?\s*(?:清單|清单|backlog|待辦|待办|追蹤|追踪)/iu,
  /(?<!(?:再|然後|然后|之後|之后|接著|接着|後|后|完|好)\s*)列成\s*(?:一張|一份)?\s*(?:清單|清单)/u,
]
function messageFramesPendingDecision(text) {
  return matchesAny(PENDING_DECISION_FRAME_PATTERNS, normalizedUnicodeText(text))
}

// BL-274 規格核對 M2(2026-12-06):直答這一路的整則訊息檢查(見上方說明)。先拿掉不是否定的固定詞(沒問題 / 不錯 / 非常 /
// 未來 / 「不要改壞」這類叮嚀 / 「不用等我同意」),問句裡再拿掉「A 不 A」問法本身,剩下的字只要有任一條就整則不算。
const DIRECT_ANSWER_BENIGN_PHRASES = /沒問題|没问题|沒錯|没错|不錯|不错|非常|未來|未来|(?:不要|別|别|不能|不可|不會|不会|不得|避免)\s*(?:再)?\s*(?:改|弄|搞)\s*(?:壞|坏|錯|错|爛|烂)/gu
const QUESTION_A_NOT_A = /要不要|是不是|會不會|会不会|能不能|可不可以|有沒有|有没有|好不好|對不對|对不对|行不行|需不需要|該不該|该不该/gu
const MESSAGE_BLOCKS_DIRECT_ANSWER_PATTERNS = [
  /[不沒没別别勿未非莫]/u,
  /\b(?:not|no|never|nope|neither|nor)\b|n['’]t\b/iu,
  /(?:反對|反对|否決|否决|駁回|驳回|擱置|搁置|放著|放着|作罷|作罢|撤回|暫緩|暂缓|暫停|暂停|取消|保留意見|保留意见|再說|再说|再決定|再决定|再看|之後再|之后再|晚點|晚点|回頭再|回头再|等等|算了)/u,
  /\b(?:reject(?:ed)?|object(?:ion)?|veto(?:ed)?|postpone|later|hold\s+off|on\s+hold|wait)\b/iu,
  /(?:如果|假如|倘若|除非|只要|要是|萬一|万一|的話|的话|若(?!干)|等到|等(?!等)[^。.!?;\n]{0,24}(?:再|後|后|之後|之后))/u,
  /\b(?:if|unless|provided\s+that|once|after|depending)\b/iu,
  /(?:也許|也许|或許|或许|可能|大概|傾向|倾向|評估|评估|暫定|暂定)|\b(?:maybe|perhaps|probably)\b/iu,
  /(?:都行|都可以|都好|隨便|随便|看你|你決定|你决定|你選|你选|你挑|由你)/u,
]
function messageBlocksDirectAnswer(message) {
  return messageSentences(message).some((sentence) => {
    let text = withoutNoWaitClauses(withoutAcceptancePhrases(sentence)).replace(DIRECT_ANSWER_BENIGN_PHRASES, ' ')
    // 豁免「A 不 A」問法本身只看問句記號(sentenceHasQuestionMarker):只因句尾連寫「好不好」才算問句的那一型不豁免 ——
    // 豁免了,句子裡唯一的「不」被拿掉,改前會擋的「Button 照乙。測試先跑好不好」反而放行(實測;只准收緊,2026-12-18)。
    if (sentenceHasQuestionMarker(sentence)) text = text.replace(QUESTION_A_NOT_A, ' ')
    return matchesAny(MESSAGE_BLOCKS_DIRECT_ANSWER_PATTERNS, text) || matchesAny(MESSAGE_HESITATION_PATTERNS, text)
  })
}

// 同一句裡兩個以上不同的選項(「照甲照乙都行」「A 或 B」)= 還沒選
function sentenceHasSeveralOptions(sentence) {
  const options = new Set()
  for (const match of normalizedUnicodeText(sentence).matchAll(/[甲乙丙丁戊己]|(?:方案|選項|选项|option|照|選|选|用|採用|就|走)\s*([A-H])(?![A-Za-z])/giu)) {
    options.add((match[1] ?? match[0]).toUpperCase())
  }
  return options.size >= 2
}

// 轉述:「你(剛剛 / 之前 …)說 / 提到 / 寫」—— 同意句本身是轉述,不是 user 的決定(A11)
const REPORTED_SPEECH_PATTERN = /(?:你|妳|您|他|她|它|他們|她们|他们)\s*(?:剛剛|刚刚|剛才|刚才|之前|先前|上次|方才|早先|上一輪|上一轮)?\s*(?:說|说|講|讲|提到|寫|写)(?!明)/u

// 「不用改 / 不必動」= 不要改(TARGET_DENIAL_PATTERNS 沒收這一型)
const NO_NEED_TO_CHANGE_PATTERN = /(?:不用|不必|不需要|無需|免)\s*(?:再)?\s*(?:改|修改|變更|動|做|調整)/u

// 直答。每個 token 前面四個字內有否定(不 / 別 / 沒 / 勿 / 未 / 非 / not)就不算(「不要照乙」「別用 A」)。
// 頓號「、」不算 token 說完(2026-12-18,與 LEADING_BARE_APPROVAL_PATTERN 同一條):token 後面緊接「、」= 它是被列舉的一項
// (「Button 好、壞的範例各一個」「Button 沒問題、有問題兩種回饋文案」「button 行、列兩種排法」先前都判成同意)。
// 只拿掉結尾那一側的「、」;token 前面的「、」(列舉的最後一項是直答)不動。
const DIRECT_ANSWER_PATTERNS = [
  /可以(?=$|[\s,。.!~;:)）]|啊|喔|哦|呀|吧|啦)/gu,
  /(?:^|[\s,、:;(（]|很|那|就)好(?:的|啊|喔|哦|呀|吧|啦)?(?=$|[\s,。.!~;:)）])/gu,
  /(?:^|[\s,、:;]|都|也)行(?=$|[\s,。.!~;:)）]|啊|吧)/gu,
  /(?:沒問題|没问题)(?!\s*、)/gu,
  /同意(?!嗎|吗|與否|与否|書|书|\s*、)/gu,
  /(?:照|選|用|採用|採|就|走)\s*(?:方案|選項|option)?\s*(?:[甲乙丙丁戊己]|[A-H](?![A-Za-z])|[一二三四五六](?![個个次些點点下起樣样直定般])|[1-6](?!\d))\s*(?:案|號|号|方案|版)?(?=$|[\s,。.!~;:)）]|一起|的|做|改|來|来|吧|進|进|處理|处理|實作|实作|落地|即可|就好|就可以)/giu,
  /(?:照做|照辦|照办|就這樣做|就这样做|就這樣|就这样|照這樣|照这样)(?!\s*、)/gu,
  /\b(?:ok(?:ay)?|yes|yep|lgtm|approved?|go\s+ahead|do\s+it|sounds\s+good)\b/giu,
]
const ANSWER_NEGATION_PREFIX = /[不沒没別别勿未非莫]|\b(?:not|no|don'?t|never)\s*$/iu

function sentenceHasDirectAnswer(sentence) {
  const text = withoutAcceptancePhrases(sentence)
  for (const pattern of DIRECT_ANSWER_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index + (match[0].length - match[0].trimStart().length)
      const prefix = text.slice(Math.max(0, start - 4), start)
      if (!ANSWER_NEGATION_PREFIX.test(prefix)) return true
    }
  }
  return /照辦(?!\s*、)/u.test(text)
}

// 同意句本身不得帶的東西:否定、「不用改」、問句、猶豫 / 條件、轉述別人、未決選擇
function sentenceCannotAuthorize(sentence) {
  const accepted = withoutAcceptancePhrases(sentence)
  return matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(sentence))
    || NO_NEED_TO_CHANGE_PATTERN.test(sentence)
    || isQuestionSentence(sentence)
    || matchesAny(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS, accepted)
    || matchesAny(NON_AUTHORITATIVE_UI_STATEMENT_PATTERNS, sentence)
    || matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, sentence)
    || REPORTED_SPEECH_PATTERN.test(sentence)
    || sentenceHasSeveralOptions(sentence)
}

// 在問前面那件事(2026-12-18 包 consentappr 同族補修):
// - 「A、不 A」並列的比較問那一句本身沒點名這個對象(檔名別名或 BL-NNN)——「Button 改成紅色⏎可以、不可以各有什麼影響」。
//   點名對象的那一句由子句判斷擋下(clauseCannotAuthorizeProduct 的 sentenceAsksAOrNotA),不在這裡牽連整則;
// - 有一個子句只剩追問字(BARE_FOLLOW_UP_QUESTION_PATTERN)——「Button 改成紅色，可以嗎」「Button 改成紅色。如何?」(第三輪)。
// 用原訊息切句:換行也是句界。沒有對象可比(target 空)時任何一句命中都算。
function messageAsksAboutPrecedingChange(message, target) {
  return messageSentences(message).some((sentence) => sentenceAsksAOrNotA(sentence)
    && !(target && (actionableTargetBinding(sentence, target) || backlogTargetBinding(sentence, target))))
    || messageClauses(message).some((clause) => BARE_FOLLOW_UP_QUESTION_PATTERN.test(clause))
}

// 整則訊息層級:轉述別人 / 明確猶豫 / 在列待決清單 / 在問前面那件事的比較問 → 整則都不是 user 的決定
function messageCannotAuthorize(message, target = null) {
  const normalized = normalizeText(message)
  return matchesAny(NON_AUTHORITATIVE_UI_STATEMENT_PATTERNS, normalized)
    || matchesAny(MESSAGE_HESITATION_PATTERNS, normalized)
    || messageFramesPendingDecision(normalized)
    || messageAsksAboutPrecedingChange(message, target)
}

// 另一句是介面相關的問句 → 還有子題沒定(只用於「同意句本身沒有介面內容」的直答)
function messageHasOpenUiQuestion(sentences, approvingSentence) {
  return sentences.some((sentence) => sentence !== approvingSentence
    && isQuestionSentence(sentence)
    && matchesAny(UI_DECISION_MARKERS, sentence))
}

// BL-274(1):user 點名待辦(BL-NNN)= 點名那筆待辦寫到的每個檔(翻譯字表、註解、規格同步不必逐檔點名)。
// 權威只來自 user 這句話本身(點名 + 直答);待辦內容是 AI 寫的,只提供「範圍」—— 與 AskUserQuestion 的提案文字
// 只提供 target 綁定、不提供同意語意同一原則(M36(a))。待辦已撤回(dropped)或標了 userHold → 不綁。
// 檔案比對要完整路徑或含副檔名的檔名(index.ts / types.ts 這類通用檔名只認完整路徑),不拿元件簡稱去比。
const GENERIC_BASENAME_STEMS = new Set(['index', 'types', 'type', 'utils', 'util', 'constants', 'helpers', 'main', 'app', 'styles', 'tokens', 'config'])
const backlogItemsCache = new Map()

function backlogItemsNear(startPaths) {
  for (const start of startPaths) {
    if (!start || !start.startsWith('/')) continue
    let directory = start
    for (let guard = 0; guard < 64; guard += 1) {
      const candidate = `${directory.replace(/\/+$/u, '')}/governance/backlog/items.json`
      if (backlogItemsCache.has(candidate)) {
        const cached = backlogItemsCache.get(candidate)
        if (cached) return cached
      } else {
        let items = null
        try {
          const parsed = JSON.parse(readFileSync(candidate, 'utf8'))
          items = Array.isArray(parsed?.items) ? parsed.items : null
        } catch {
          items = null
        }
        backlogItemsCache.set(candidate, items)
        if (items) return items
      }
      const parent = directory.replace(/\/[^/]*\/?$/u, '') || '/'
      if (parent === directory) break
      directory = parent
    }
  }
  return null
}

function backlogTargetBinding(sentence, target) {
  const ids = [...normalizedUnicodeText(sentence).matchAll(/(?<![A-Za-z0-9])BL-0*(\d{1,5})(?!\d)/giu)].map((match) => Number(match[1]))
  if (!ids.length) return null
  const normalizedTarget = normalizeTarget(target)
  if (!normalizedTarget) return null
  const items = backlogItemsNear([lastAbsoluteTargetPath, process.cwd()])
  if (!items) return null
  const basename = normalizedTarget.split('/').at(-1) ?? ''
  const stem = basename.replace(/\.[^.]+$/u, '')
  const forms = [normalizedTarget]
  if (basename.includes('.') && stem.length >= 3 && !GENERIC_BASENAME_STEMS.has(stem.toLowerCase())) forms.push(basename)
  for (const id of ids) {
    const item = items.find((entry) => Number(String(entry?.id || '').replace(/^BL-0*/u, '')) === id && /^BL-\d+$/u.test(String(entry?.id || '')))
    if (!item || item.status === 'dropped' || item.userHold) continue
    const text = normalizedUnicodeText(JSON.stringify(item))
    for (const form of forms) {
      const pattern = new RegExp(`(?:^|[^A-Za-z0-9_./-])${escapeRegExp(form)}(?![A-Za-z0-9_/-])`, 'u')
      if (pattern.test(text)) return `backlog:${item.id}:${form}`
    }
  }
  return null
}

// 句子層級的同意 / 否定 / 討論候選(targetDecision 用)
function sentenceCandidates(message, target, operationEvidenceSha256) {
  const normalized = normalizeText(message)
  const sentences = messageSentences(message)
  const delegatedResearch = messageClauses(message).some((clause) => matchesAny(UI_DELEGATED_RESEARCH_PATTERNS, clause))
  const candidates = []
  for (const sentence of sentences) {
    const aliasBinding = actionableTargetBinding(sentence, target)
    const backlogBinding = backlogTargetBinding(sentence, target)
    const binding = aliasBinding ?? backlogBinding
    if (!binding) continue
    // 否定 / 問句照逐子句判(同 targetDecision 的子句迴圈):只有**點到這個對象的那個子句**(檔名別名,或 BL-NNN)
    // 是問句 / 否定 / 「不用改」才算;同一句裡別的子句(「button 改成紅色,hover 不要動」)不牽連。
    // 問句先判:「要不要改」含「不要改」三個字,但它是問句不是撤回;同一則已委託研究 → 問句是交辦題(同子句迴圈)。
    let blocked = false
    for (const clause of messageClauses(sentence)) {
      const clauseBinding = actionableTargetBinding(clause, target) ?? backlogTargetBinding(clause, target)
      if (!clauseBinding) continue
      const denial = matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(clause)) || NO_NEED_TO_CHANGE_PATTERN.test(clause)
      if (matchesAny(TARGET_BINARY_QUESTION_PATTERNS, clause) || matchesAny(TARGET_DISCUSSION_PATTERNS, clause)) {
        if (delegatedResearch && !denial) continue
        candidates.push({ kind: 'discussion', binding: clauseBinding, message: normalized, clause })
        blocked = true
        continue
      }
      if (denial) {
        candidates.push({ kind: 'denied', binding: clauseBinding, message: normalized, clause })
        blocked = true
      }
    }
    if (blocked) continue
    // 同意:整句不得有否定 / 問句 / 猶豫 / 轉述 / 未決選擇;整則不得是轉述或明確猶豫。
    if (sentenceCannotAuthorize(sentence) || messageCannotAuthorize(message, target) || messageBlocksDirectAnswer(message)) continue
    // 直答(點名 + 可以 / 照乙 …);只有 BL-NNN 點名的句子,介面字 + 決定動詞也算(檔名點名的那一型由子句迴圈判)。
    const directive = !aliasBinding && matchesAny(UI_DECISION_MARKERS, sentence) && matchesAny(UI_DIRECTIVE_PATTERNS, sentence)
    const directAnswer = sentenceHasDirectAnswer(sentence)
    if (!directive && !directAnswer) continue
    if (!directive && messageHasOpenUiQuestion(sentences, sentence)) continue
    const declaredOperationSha256 = sentence.match(OPERATION_SHA256_PATTERN)?.[1]?.toLowerCase() ?? ''
    candidates.push({
      kind: !declaredOperationSha256 || declaredOperationSha256 === operationEvidenceSha256.toLowerCase()
        ? 'approved'
        : 'operation-binding-mismatch',
      binding,
      message: normalized,
      clause: sentence,
      declaredOperationSha256,
    })
  }
  return candidates
}

function targetDecision(message, target, operationEvidenceSha256 = '') {
  const normalized = normalizeText(message)
  const clauses = messageClauses(message)
  const sentences = messageSentences(message)
  const humanReservedClauses = uiHumanReservedClauses(message)
  // BL-274(3):原本那一路(介面字 + 決定動詞)照改前對整則訊息判轉述與猶豫 / 條件;唯一放寬:**另一句**的「建議 / 提議」
  // 不再使同意句失效(BL-274 證據原例「…改成乙。這是你上一輪建議的版本」)。規格核對 M2 之後不再放寬別的字眼。
  const sentenceOf = (clause) => sentences.find((sentence) => sentence.includes(clause)) ?? clause
  // 點名子句本身是問句 —— 跟 isQuestionSentence 同一套問句記號(第三輪:先前這一路只看「是否 / 要不要」與句尾問號,
  //「Button 改成紅色可以嗎」「…如何」「…有沒有問題」「Button 是不是改成紅色比較好」都照判核准);
  // 或同一句是「A、不 A」並列的比較問(sentenceAsksAOrNotA)、句尾是連寫的「A 不 A」(sentenceEndsWithANotAQuestion)
  // → 這個子句是在問,不是決定(2026-12-18)。被「問我 / 不管 / 無論」帶著的 V 不 V 不算(withoutEmbeddedQuestions)。
  const clauseCannotAuthorizeProduct = (clause) => {
    const own = sentenceOf(clause)
    return messageCannotAuthorize(message, target)
      || isQuestionSentence(withoutEmbeddedQuestions(clause).replace(/[,，;；、\s]+$/u, ''))
      || sentenceAsksAOrNotA(own)
      || sentenceEndsWithANotAQuestion(own)
      || matchesAny(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS, withoutAcceptancePhrases(own))
      || sentences.some((sentence) => sentence !== own
        && matchesAny(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS, withoutAcceptancePhrases(sentence).replaceAll(/建議|建议|提議|提议/gu, ' ')))
  }
  const candidates = []
  const delegatedResearch = clauses.some((clause) => matchesAny(UI_DELEGATED_RESEARCH_PATTERNS, clause))
  for (const clause of clauses) {
    const targetBinding = actionableTargetBinding(clause, target)
    const globalUiBinding = GLOBAL_UI_SCOPE_PATTERN.test(clause) ? 'global-ui-scope' : null
    const binding = targetBinding ?? globalUiBinding
    if (!binding) continue
    const denialText = withoutNoWaitClauses(clause)
    // 「要不要改」contains the bytes「不要改」but is a question, not a revocation.
    if (targetBinding && matchesAny(TARGET_BINARY_QUESTION_PATTERNS, clause)) {
      // 同訊息已委託研究 → 問句是交辦題,不是未決題;不成為 discussion 也不成為 approval。
      if (delegatedResearch && !matchesAny(TARGET_DENIAL_PATTERNS, denialText)) continue
      candidates.push({ kind: 'discussion', binding, message: normalized, clause })
      continue
    }
    if (matchesAny(TARGET_DENIAL_PATTERNS, denialText)) {
      if (!targetBinding
        && globalUiBinding
        && (matchesAny(UI_HUMAN_DECISION_RESERVATION_PATTERNS, clause)
          || humanReservedClauses.has(clause))) continue
      candidates.push({ kind: 'denied', binding, message: normalized, clause })
      continue
    }
    if (matchesAny(UI_DECISION_MARKERS, clause)
      && matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, clause)
      && !matchesAny(UI_HUMAN_DECISION_RESERVATION_PATTERNS, clause)
      && !humanReservedClauses.has(clause)) {
      candidates.push({ kind: 'discussion', binding, message: normalized, clause })
      continue
    }
    if (targetBinding && matchesAny(TARGET_DISCUSSION_PATTERNS, clause)) {
      if (delegatedResearch && !matchesAny(TARGET_DENIAL_PATTERNS, denialText)) continue
      candidates.push({ kind: 'discussion', binding, message: normalized, clause })
      continue
    }
    if (targetBinding
      && matchesAny(UI_DECISION_MARKERS, clause)
      && matchesAny(UI_DIRECTIVE_PATTERNS, clause)) {
      if (clauseCannotAuthorizeProduct(clause)) {
        candidates.push({
          kind: 'discussion',
          binding,
          message: normalized,
          clause,
        })
        continue
      }
      const declaredOperationSha256 = clause.match(OPERATION_SHA256_PATTERN)?.[1]?.toLowerCase() ?? ''
      // 2026-08-04 user verbatim「我在這裡說可以就是可以,就是授權給你」: an in-chat clause that
      // names the exact target and says yes IS the approval. Requiring the user to also quote an
      // operation digest was the same removed-ceremony family as the per-PR Ed25519 signature
      // (since torn out) — cryptographic ritual with no consumer, punishing the owner for
      // approving in plain language. A digest is now optional corroboration: absent → approved on
      // the target-bound directive alone; present but wrong → still fails closed as an explicit
      // mismatch, because quoting a digest that does not match the pending operation is a real
      // contradiction, not a missing formality.
      candidates.push({
        kind: !declaredOperationSha256
          || declaredOperationSha256 === operationEvidenceSha256.toLowerCase()
          ? 'approved'
          : 'operation-binding-mismatch',
        binding,
        message: normalized,
        clause,
        declaredOperationSha256,
      })
    }
  }
  candidates.push(...sentenceCandidates(message, target, operationEvidenceSha256))
  const messageScopeBinding = clauses
    .map((clause) => actionableTargetBinding(clause, target))
    .find(Boolean)
    ?? sentences.map((sentence) => backlogTargetBinding(sentence, target)).find(Boolean)
    ?? (GLOBAL_REMEDIATION_SCOPE_PATTERN.test(normalized) ? 'open-global-remediation-scope' : null)
  let activeChoiceDomain = null
  let messageHasUnresolvedUiChoice = false
  for (const block of messageBlocks(message)) {
    for (const clause of messageClauses(block)) {
      const clauseHasUiIntent = matchesAny(UI_DECISION_MARKERS, clause)
      const clauseHasExplicitUiScope = clauseHasUiIntent
        && (
          actionableTargetBinding(clause, target)
          || GLOBAL_UI_SCOPE_PATTERN.test(clause)
        )
      const clauseHasEngineeringScope = matchesAny(ENGINEERING_INTENT_PATTERNS, clause)
        || matchesAny(STANDING_ENGINEERING_DELEGATION_PATTERNS, clause)
      if (clauseHasExplicitUiScope) activeChoiceDomain = 'product-ui-ux'
      else if (clauseHasEngineeringScope) activeChoiceDomain = 'engineering-remediation'
      if (matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, clause)
        && !matchesAny(UI_HUMAN_DECISION_RESERVATION_PATTERNS, clause)
        && !humanReservedClauses.has(clause)
        && (clauseHasUiIntent || activeChoiceDomain === 'product-ui-ux')) {
        messageHasUnresolvedUiChoice = true
        break
      }
    }
    if (messageHasUnresolvedUiChoice) break
  }
  const globalRemediationCarriesResolvedUiChoice =
    GLOBAL_REMEDIATION_SCOPE_PATTERN.test(normalized)
    && matchesAny(UI_DECISION_MARKERS, normalized)
    && matchesAny(RESOLVED_UI_CHOICE_PATTERNS, normalized)
  if (matchesAny(TARGETLESS_SCOPE_DENIAL_PATTERNS, withoutNoWaitClauses(normalized))) {
    return {
      kind: 'denied',
      binding: messageScopeBinding ?? 'active-scope',
      message: normalized,
      clause: normalized,
    }
  }
  if (messageHasUnresolvedUiChoice || globalRemediationCarriesResolvedUiChoice) {
    return {
      kind: 'discussion',
      binding: messageScopeBinding ?? 'active-scope',
      message: normalized,
      clause: normalized,
    }
  }
  return candidates.find((candidate) => candidate.kind === 'denied')
    ?? candidates.find((candidate) => candidate.kind === 'discussion')
    ?? candidates.find((candidate) => candidate.kind === 'operation-binding-mismatch')
    ?? candidates.at(-1)
    ?? null
}

// bug 回報語彙(2026-09-16):user 說「壞掉 / 改壞 / 一不小心就 / 本來好好的 / root cause」是在報缺陷、要求修回既有行為,
// 依 AGENTS.md「# 自主執行 canonical」的「Bug fix / clean / refactor」列 = AUTO,屬工程 remediation,不是 UI/UX 取捨。root cause 容錯常見誤拼(cuase / casue)。
const BUG_REPORT_PATTERNS = [
  // 「不要改壞 / 別弄壞」是 user 的常態叮嚀,不是回報 → 否定詞後的「改壞 / 弄壞」不算
  /(?:壞掉|壞了|(?<!不要|不能|不可|不會|不得|別|禁止|避免)改壞|(?<!不要|不能|不可|不會|不得|別|禁止|避免)弄壞|失效|誤觸|誤開|一不小心就|明明(?:就)?只是|本來好好的|原本好好的|退化|報錯|閃退|崩潰|卡死|卡住)/u,
  /\b(?:broke|broken|regress(?:ed|ion)?|root\s*c[aus]{3}e|misfir(?:e|es|ing)|accidental(?:ly)?)\b/iu,
]

function engineeringScopeDecision(message, target) {
  const normalized = normalizeText(message)
  let latest = null
  for (const clause of messageClauses(normalized)) {
    const binding = actionableTargetBinding(clause, target)
    if (!binding || !matchesAny(ENGINEERING_INTENT_PATTERNS, clause)) continue
    latest = { binding, message: normalized, clause }
  }
  if (latest) return latest
  // 2026-09-16 對稱性修補(量到的閘反向缺口):`remediationDecision` 已接受「沒點名 target 的全域修復範圍」,
  // 但只在該訊息同時帶 UI / 既有需求語彙時成立。結果是——
  //   「要確保效能有最佳化過,但不要改壞原本好的東西」            → 擋(UNKNOWN)
  //   「要確保效能有最佳化過,但不要改壞原本好的東西。hover 底色維持原樣」 → 放行
  // 加上 UI 字眼反而變鬆,方向與 fail-closed 相反。純工程的全域指示風險**低於**混了 UI 的版本,
  // 依 AGENTS.md「# 自主執行 canonical」(Bug fix / refactor / perf / a11y / test → AUTO)本來就該是 AUTO。
  // 這裡只補上缺的那一半:子句本身要有工程語彙、要落在全域修復範圍,且**該子句不得帶任何 UI 取捨語彙或選擇問句**
  // (帶了就走既有的 UI 路徑照舊 fail closed),不放寬 (d)(e) 既有行為。
  for (const clause of messageClauses(normalized)) {
    if (!GLOBAL_REMEDIATION_SCOPE_PATTERN.test(clause)) continue
    if (!matchesAny(ENGINEERING_INTENT_PATTERNS, clause)) continue
    if (matchesAny(UI_DECISION_MARKERS, clause)
      || matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, clause)
      || matchesAny(CHOICE_ASK_PATTERNS, clause)
      || matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(clause))) continue
    latest = { binding: 'global-engineering-remediation-scope', message: normalized, clause }
  }
  if (latest) return latest
  // bug 回報的 target 與「壞了」常分在不同句(2026-09-16 錨:「為何現在拖拉 agent panel 的 fab / 很容易一不小心就開啟 panel /
  // 所以感覺就是你改壞了他啊 / 請你仔細查證看看到底 root cuase 是甚麼」),同句配對抓不到 → 整則訊息有 bug 回報語彙、
  // 沒有任何 UI 取捨語彙與未決選擇時,該 target 的修復是工程 remediation。有 UI 取捨字眼就不走這條(fail closed 照舊)。
  if (!matchesAny(BUG_REPORT_PATTERNS, normalized)) return null
  // bug 回報常以問句出現(「為何點擊遮罩會關掉 modal??」「root cause 是甚麼??」)—— 那是在問**原因**,不是在問許可;
  // 真正要擋的是把選擇丟回來的句子(要不要 / 是否 / 該不該 / 選哪個)與任何 UI 取捨字眼 → 那些照舊 fail closed。
  if (matchesAny(CHOICE_ASK_PATTERNS, normalized)
    || matchesAny(UI_DECISION_MARKERS, normalized)
    || matchesAny(UNRESOLVED_UI_CHOICE_PATTERNS, normalized)
    // 「fab 壞掉了嗎?」是在問存在與否、不是報缺陷;「把 fab 做大一點 / 改成方形」是改設計的要求、不是報缺陷 → 都不走這條
    || messageClauses(normalized).some((clause) => /(?:嗎|吗)\s*[?？]*\s*$/u.test(clause) || /^\s*(?:is|are|does|did|has|have|was|were)\b.*\?\s*$/iu.test(clause))
    || matchesAny(CHANGE_REQUEST_PATTERNS, normalized)
    // 點了選項(照乙 / 甲乙 / 方案 A)= 在談設計選擇,不是報缺陷(BL-274 規格核對 A5:「照乙的話會壞掉」被當成 bug 回報放行)
    || CARRY_OPTION_MENTION_PATTERN.test(normalizedUnicodeText(normalized))) return null
  for (const clause of messageClauses(normalized)) {
    const binding = actionableTargetBinding(clause, target)
    if (binding) latest = { binding, message: normalized, clause, bugReport: true }
  }
  if (latest) return latest
  // 修 X 的 bug 可以動 X 直接依賴的共用模組(src/lib/*):target 沒被點名,但被點名的元件 import 了它 → 綁到那個元件。
  // 2026-09-16 錨:代理蓋板遮罩讓點擊穿到 modal,修法一半在 agent-panel.tsx、一半在它 import 的 lib/overlay-coexistence.ts。
  const viaDependent = dependentComponentBinding(normalized, target)
  return viaDependent ? { ...viaDependent, bugReport: true } : null
}

// 「要不要 / 是否 / 選哪個」= 把選擇丟回來;單純問號結尾不算(bug 回報的「為何…??」是問原因)。
// 改設計的要求(不是報缺陷):bug 回報路徑一律不放行,回到一般 UI 取捨判定
const CHANGE_REQUEST_PATTERNS = [
  /(?:改成|改為|換成|設為|移到|搬到|做大|做小|放大|縮小|加大|調成|調整成|改個|換個)/u,
  /\b(?:make\s+it|change\s+(?:it\s+)?to|move\s+(?:it\s+)?to|resize|enlarge|shrink)\b/iu,
]
const CHOICE_ASK_PATTERNS = [
  /(?:是否|要不要|該不該|能不能|可不可以|怎麼想|先討論|先評估|提案|比稿|選哪|哪(?:個|一個|種).{0,12}(?:比較好|較好|更好))/u,
  /\b(?:should\s+we|can\s+we|could\s+we|proposal|discuss|evaluate|which\s+one)\b/iu,
]

// authorizationEvidence 把 hook 傳進來的絕對路徑記在這裡,讓依賴掃描找得到 src 根(測試用假路徑時掃不到 → 自然不放行)。
let lastAbsoluteTargetPath = ''
function srcRootFor() {
  const marker = 'packages/design-system/src/'
  const abs = String(lastAbsoluteTargetPath || '').replaceAll('\\', '/')
  const at = abs.indexOf(marker)
  if (at >= 0) {
    const root = abs.slice(0, at + marker.length)
    return existsSync(root) ? root : null
  }
  const fallback = `${resolvePath(process.cwd(), marker)}/`
  return existsSync(fallback) ? fallback : null
}
function dependentComponentBinding(normalized, target) {
  const lib = /packages\/design-system\/src\/lib\/([^/]+)\.(?:ts|tsx)$/u.exec(target)
  if (!lib) return null
  const root = srcRootFor()
  if (!root) return null
  const needles = [`lib/${lib[1]}'`, `lib/${lib[1]}"`] // 單、雙引號的 import 都算(dialog.tsx 用雙引號)
  const files = []
  const walk = (dir, depth) => {
    if (depth > 4) return
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      const path = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(path, depth + 1)
      else if (/\.tsx?$/u.test(entry.name) && !/\.(?:stories|test|spec)\./u.test(entry.name)) files.push(path)
    }
  }
  for (const sub of ['components', 'patterns']) walk(`${root}${sub}`, 0)
  for (const file of files) {
    let text
    try { text = readFileSync(file, 'utf8') } catch { continue }
    if (!needles.some((needle) => text.includes(needle))) continue
    const dependent = normalizeTarget(file)
    for (const clause of messageClauses(normalized)) {
      const binding = actionableTargetBinding(clause, dependent)
      if (binding) return { binding: `${binding} (${dependent.split('/').pop()} imports lib/${lib[1]})`, message: normalized, clause }
    }
  }
  return null
}

// 由新到舊找「點名待辦 + 同意」且綁到這個對象的那一則。同意之後(含最新一則)的每一則都要「沒有改變心意的跡象」才沿用
// (BL-274 規格核對 M3,2026-12-06;放得窄、判不出就不帶):對同一對象有任何不是同意的判定、沒點名的停止、整則訊息有否定 /
// 反對 / 延後 / 條件 / 猶豫 / 未決(messageBlocksDirectAnswer)、改口(其實 / 改成 / 換成 / 還是 …)、或提到任何選項字
//(甲 / 乙、方案 A …)→ 不帶,要 user 再說一次。只講別的事(「CI 跑完了嗎?」)才不使它失效。
const CARRY_CHANGE_OF_MIND_PATTERN = /(?:其實|其实|改成|改為|改为|換成|换成|換回|换回|改用|還是|还是|重新考慮|重新考虑)|\b(?:actually|instead|rather)\b/iu
const CARRY_OPTION_MENTION_PATTERN = /[甲乙丙丁戊己]|(?:方案|選項|选项|option|照|選|选|用|採用|就|走)\s*(?:[A-H]|[1-6]|[一二三四五六])(?![A-Za-z0-9])/iu
function carryBreaks(message, target) {
  const normalized = normalizeText(message)
  return matchesAny(TARGETLESS_SCOPE_DENIAL_PATTERNS, withoutNoWaitClauses(normalized))
    || messageCannotAuthorize(message, target)
    || messageBlocksDirectAnswer(message)
    || CARRY_CHANGE_OF_MIND_PATTERN.test(normalized)
    || CARRY_OPTION_MENTION_PATTERN.test(normalizedUnicodeText(message))
}
function carriedBacklogApproval(userMessages, target, operationEvidenceSha256) {
  const messages = Array.isArray(userMessages) ? userMessages : []
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    const normalized = normalizeText(message)
    if (!normalized) continue
    const decision = targetDecision(message, target, operationEvidenceSha256)
    if (decision) {
      if (decision.kind !== 'approved') return null
      if (index < messages.length - 1 && String(decision.binding).startsWith('backlog:')) return decision
    }
    if (carryBreaks(message, target)) return null
  }
  return null
}

function classifyLatestAuthorizationUnscoped(message, {
  target = '',
  operationText = '',
  // 待授權的那一筆操作(hook input)。`operationText` 是「本回合對同一檔案的所有操作」的串接,
  // 供 digest 佐證與 binding 用;判「這筆操作是不是 UI 改動」只能看這一筆。
  // 2026-09-16 錨(單向棘輪):同一回合裡只要有過一次**被閘拒絕**的嘗試帶了 UI 字眼,
  // 那個字眼就永久留在串接裡,之後同一檔案**任何**乾淨的工程改動都再也過不了,而且無法自解 ——
  // 被拒絕的嘗試不是已發生的事實,更不該成為加嚴後續判定的證據。預設回落 `operationText`,舊呼叫端行為不變。
  pendingOperationText = null,
  userMessages = [message],
} = {}) {
  const rawMessage = String(message || '')
  const normalized = normalizeText(message)
  const latestUserMessageSha256 = createHash('sha256').update(normalized).digest('hex')
  const normalizedTarget = normalizeTarget(target)
  const operationEvidenceSha256 = createHash('sha256').update(operationText).digest('hex')
  const latestHasEngineeringIntent = matchesAny(ENGINEERING_INTENT_PATTERNS, normalized)
  const latestHasUiIntent = matchesAny(UI_DECISION_MARKERS, normalized)
  const latestIsGenericContinuation = matchesAny(GENERIC_CONTINUATION_PATTERNS, normalized)
    && !latestHasEngineeringIntent
    && !latestHasUiIntent
  let activeScopeRawMessage = rawMessage
  let activeScopeMessage = normalized
  if (latestIsGenericContinuation) {
    activeScopeRawMessage = ''
    activeScopeMessage = ''
    for (const item of userMessages.slice(0, -1).reverse()) {
      const candidate = normalizeText(item)
      if (matchesAny(GENERIC_CONTINUATION_PATTERNS, candidate)) continue
      activeScopeRawMessage = String(item || '')
      activeScopeMessage = candidate
      break
    }
  }
  const activeTargetDecision = targetDecision(
    activeScopeRawMessage,
    normalizedTarget,
    operationEvidenceSha256,
  )
  const activeRemediationDecision = remediationDecision(activeScopeMessage, normalizedTarget)
  const activeEngineeringScope = engineeringScopeDecision(activeScopeMessage, normalizedTarget)
  const activeTargetBinding = activeTargetDecision?.binding
    ?? activeRemediationDecision?.binding
    ?? activeEngineeringScope?.binding
    ?? null
  const activeDecisionMessageSha256 = activeScopeMessage
    ? createHash('sha256').update(activeScopeMessage).digest('hex')
    : null
  const base = {
    decisionDomain: 'unknown',
    target: normalizedTarget || null,
    targetBinding: activeTargetBinding,
    latestUserMessageSha256,
    decisionMessageSha256: activeTargetBinding ? activeDecisionMessageSha256 : null,
    operationEvidenceSha256,
  }
  if (!normalized) {
    return { ...base, decision: 'blocked', reasonCode: 'NO_USER_MESSAGE' }
  }
  if (!normalizedTarget) {
    return { ...base, decision: 'blocked', reasonCode: 'NO_EXACT_DECISION_TARGET' }
  }
  if (containsUnsafeAuthorityUnicode(target)) {
    return {
      ...base,
      targetBinding: null,
      decision: 'blocked',
      reasonCode: 'UNSAFE_UNICODE_DECISION_TARGET',
    }
  }
  if (containsUnsafeAuthorityUnicode(activeScopeRawMessage)) {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      targetBinding: null,
      decision: 'blocked',
      reasonCode: 'UNSAFE_UNICODE_AUTHORITY_TEXT',
    }
  }
  // A generic continuation inherits exactly the most recent non-generic scope. It never searches
  // farther back for an older target after a denial, revocation, or move to another target.
  if (activeTargetDecision?.kind === 'denied') {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'blocked',
      reasonCode: 'TARGET_BOUND_DENIAL_OR_REVOCATION',
    }
  }
  // bug 回報的「為何…??」是問原因不是問許可(engineeringScopeDecision 已排除「要不要 / 是否」與 UI 取捨字眼),
  // 不走這條「問句 = 討論」短路;其他問句照舊 fail closed。
  if (activeTargetDecision?.kind === 'discussion' && !activeEngineeringScope?.bugReport) {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'blocked',
      reasonCode: 'TARGET_BOUND_DISCUSSION_OR_QUESTION',
    }
  }
  if (activeTargetDecision?.kind === 'operation-binding-mismatch') {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'blocked',
      reasonCode: 'EXACT_UI_UX_OPERATION_BINDING_MISSING_OR_MISMATCH',
    }
  }
  const targetIsEngineering = matchesAny(ENGINEERING_TARGET_PATTERNS, normalizedTarget)
  const hasOperationEvidence = normalizeText(operationText).length > 0
  const operationHasUiIntent = operationTouchesUi(
    pendingOperationText ?? operationText,
    pendingOperationText ?? operationText,
  )
  const operationRequiresHumanAction = matchesAny(HUMAN_ONLY_OPERATION_MARKERS, operationText)
  const operationIsDestructiveOrBypass = matchesAny(
    DESTRUCTIVE_OR_BYPASS_OPERATION_MARKERS,
    operationText,
  )
  const governanceAction = governanceActionTarget(normalizedTarget, operationEvidenceSha256)
  const activeHasUiIntent = matchesAny(UI_DECISION_MARKERS, activeScopeMessage)
  const activeHasStandingEngineeringDelegation =
    matchesAny(STANDING_ENGINEERING_DELEGATION_PATTERNS, activeScopeMessage)
  if (operationRequiresHumanAction) {
    return {
      ...base,
      decision: 'blocked',
      reasonCode: 'HUMAN_ONLY_ACTION_REQUIRED',
    }
  }
  if (operationIsDestructiveOrBypass) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'ENGINEERING_SAFETY_GATE_REQUIRED',
    }
  }
  if (governanceAction?.status === 'invalid') {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'EXTERNAL_ENGINEERING_TARGET_INVALID',
    }
  }
  if (governanceAction?.status === 'operation-digest-mismatch') {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'EXTERNAL_ENGINEERING_OPERATION_DIGEST_MISMATCH',
    }
  }
  // A product decision is operation-specific. Remediation authority is deliberately separate:
  // it grants the engineering domain but does not attest that the operation conforms to SSOT.
  if (hasOperationEvidence && activeTargetDecision?.kind === 'approved') {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'approved',
      reasonCode: String(activeTargetDecision.binding).startsWith('backlog:')
        ? 'BACKLOG_BOUND_UI_UX_DECISION_APPROVED'
        : 'TARGET_BOUND_UI_UX_DECISION_APPROVED',
    }
  }
  // BL-274(1):點名待辦的同意綁那筆待辦,不只活在最新一則 —— user 之後只講別的事(「CI 跑完了嗎?」)不使它失效;
  // 之後(含最新一則)任何改變心意的跡象 → 不再帶(carriedBacklogApproval / carryBreaks)。最新一則對這個對象已有判定就不帶。
  const carriedBacklog = hasOperationEvidence && !activeTargetDecision
    ? carriedBacklogApproval(userMessages, normalizedTarget, operationEvidenceSha256)
    : null
  if (carriedBacklog) {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      targetBinding: carriedBacklog.binding,
      decisionMessageSha256: createHash('sha256').update(carriedBacklog.message).digest('hex'),
      decision: 'approved',
      reasonCode: 'BACKLOG_BOUND_UI_UX_DECISION_APPROVED',
    }
  }
  if (hasOperationEvidence && activeRemediationDecision) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      targetBinding: activeRemediationDecision.binding,
      decisionMessageSha256: activeDecisionMessageSha256,
      decision: 'approved',
      reasonCode: 'ENGINEERING_UI_LOOKING_REMEDIATION_AUTHORITY',
    }
  }
  if ((targetIsEngineering || governanceAction?.status === 'valid')
    && hasOperationEvidence
    && !operationHasUiIntent) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      targetBinding: activeEngineeringScope?.binding ?? null,
      decisionMessageSha256: activeDecisionMessageSha256,
      decision: 'approved',
      reasonCode: 'ENGINEERING_REMEDIATION_NO_HUMAN_APPROVAL',
    }
  }
  // bug 回報綁定的 target(或其直接依賴的 lib):修 UI bug 的程式本來就會碰到 width / z-index / pointer 這類字眼,
  // 不能拿「操作看起來像 UI」再擋一次 —— 訊息層已排除 UI 取捨字眼與選擇問句,這裡只剩工程 remediation。
  if (hasOperationEvidence && activeEngineeringScope?.bugReport) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      targetBinding: activeEngineeringScope.binding,
      decisionMessageSha256: activeDecisionMessageSha256,
      decision: 'approved',
      reasonCode: 'ENGINEERING_BUG_REPORT_REMEDIATION',
    }
  }
  if (hasOperationEvidence
    && !operationHasUiIntent
    && (activeEngineeringScope || activeHasStandingEngineeringDelegation)) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      targetBinding: activeEngineeringScope?.binding ?? null,
      decisionMessageSha256: activeDecisionMessageSha256,
      decision: 'approved',
      reasonCode: 'ENGINEERING_OPERATION_STANDING_AUTHORIZATION',
    }
  }
  if (activeHasUiIntent || operationHasUiIntent) {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'blocked',
      reasonCode: activeTargetBinding
        ? 'TARGET_BOUND_UI_UX_CHOICE_MISSING'
        : 'EXACT_UI_UX_TARGET_BINDING_MISSING',
    }
  }
  return {
    ...base,
    decision: 'blocked',
    reasonCode: 'UNKNOWN_POTENTIAL_UI_UX_DECISION',
  }
}

function classifyOperationAuthorizationUnscoped({
  target = '',
  operationText = '',
} = {}) {
  const normalizedTarget = normalizeTarget(target)
  const normalizedOperation = normalizeText(operationText)
  const operationEvidenceSha256 = createHash('sha256').update(operationText).digest('hex')
  const base = {
    decisionDomain: 'unknown',
    target: normalizedTarget || null,
    targetBinding: null,
    latestUserMessageSha256: createHash('sha256').update('').digest('hex'),
    decisionMessageSha256: null,
    operationEvidenceSha256,
  }
  if (!normalizedTarget) {
    return { ...base, decision: 'blocked', reasonCode: 'NO_EXACT_DECISION_TARGET' }
  }
  if (containsUnsafeAuthorityUnicode(target)) {
    return {
      ...base,
      targetBinding: null,
      decision: 'blocked',
      reasonCode: 'UNSAFE_UNICODE_DECISION_TARGET',
    }
  }
  if (!normalizedOperation) {
    return { ...base, decision: 'blocked', reasonCode: 'NO_OPERATION_EVIDENCE' }
  }
  if (matchesAny(HUMAN_ONLY_OPERATION_MARKERS, normalizedOperation)) {
    return {
      ...base,
      decision: 'blocked',
      reasonCode: 'HUMAN_ONLY_ACTION_REQUIRED',
    }
  }
  if (matchesAny(DESTRUCTIVE_OR_BYPASS_OPERATION_MARKERS, normalizedOperation)) {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'ENGINEERING_SAFETY_GATE_REQUIRED',
    }
  }
  if (operationTouchesUi(normalizedOperation, operationText)) {
    return {
      ...base,
      decisionDomain: 'product-ui-ux',
      decision: 'blocked',
      reasonCode: 'EXACT_UI_UX_TARGET_BINDING_MISSING',
    }
  }
  const governanceAction = governanceActionTarget(normalizedTarget, operationEvidenceSha256)
  if (governanceAction?.status === 'invalid') {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'EXTERNAL_ENGINEERING_TARGET_INVALID',
    }
  }
  if (governanceAction?.status === 'operation-digest-mismatch') {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'blocked',
      reasonCode: 'EXTERNAL_ENGINEERING_OPERATION_DIGEST_MISMATCH',
    }
  }
  if (matchesAny(ENGINEERING_TARGET_PATTERNS, normalizedTarget)
    || governanceAction?.status === 'valid') {
    return {
      ...base,
      decisionDomain: 'engineering-remediation',
      decision: 'approved',
      reasonCode: 'ENGINEERING_OPERATION_STANDING_AUTHORIZATION',
    }
  }
  return {
    ...base,
    decision: 'blocked',
    reasonCode: 'PROVIDER_AUTHORITY_EVIDENCE_REQUIRED',
  }
}

export function classifyLatestAuthorization(message, options = {}) {
  return scopedClassification(
    classifyLatestAuthorizationUnscoped(message, options),
    { message, operationText: options.operationText },
  )
}

export function classifyOperationAuthorization(options = {}) {
  return scopedClassification(
    classifyOperationAuthorizationUnscoped(options),
    { operationText: options.operationText },
  )
}

// 2026-08-04 user verbatim「我在這裡說可以就是可以,就是授權給你」: when the owner's LATEST message
// is an explicit blanket delegation, it authorizes the pending operation without re-stating the
// target — the owner is answering the assistant's immediately-pending exact ask. Scoped to the
// latest message only, so a stale delegation never lingers as standing authority; any later denial
// or question supersedes it through the normal classifier.
const BLANKET_DELEGATION_PATTERNS = [
  /說\s*可以\s*就是\s*可以/u,
  /可以\s*就是\s*可以/u,
  /就是\s*授權(?:給你)?/u,
  /授權\s*給\s*你/u,
]

// 2026-08-11 recognizer gap fix: a LATEST user message that OPENS with a bare approval token
// (「可以，做到完整完美並自行驗證…」) is the same delegation speech-act as「說可以就是可以」——
// the owner is answering the assistant's immediately-pending exact ask. Canonical authority:
// AGENTS.md Decision Authority「最新一則 user 訊息的明確 blanket 授權即核准當下 pending 的
// exact 提案」. Recognized ONLY when the message opens with the approval token AND contains no
// denial, no question/discussion marker, and no tentative/conditional hedge (fail-closed on all).
// 2026-09-16:「照你建議開工」「照你的建議做」也是對 pending 提案的直答 —— 接受建議 ≠ 還在建議。比對前先以
// withoutAcceptancePhrases 把「照 / 依 / 按 / 就(你的)建議」換成中性詞「照辦」,後面可接「做 / 開工 / 進行 / 執行 / 處理 / 改」。
// 錨:user 對兩個已提案、已逐題回答的 UI 改動說「照你建議開工，確保上述所有更動都有追根究柢的修…不要改壞任何原本好的地方…」,
// 卻被 EXACT_UI_UX_TARGET_BINDING_MISSING 擋下:舊版「建議」二字命中 tentative、「開工」不在直答清單。
// 不是放寬:問句、「是否 / 要不要」、「如果…就」等討論與猶豫語仍然照樣擋;泛用完成語(全部做完)也仍不在清單裡(Test 7d / 17 契約)。
// 頓號「、」不算說完(2026-12-18):頓號只連接並列的項目,後面一定接同一串的下一項 ——「好的、壞的範例各一個」
// 「沒問題、有問題兩種回饋訊息的文案」的「好的 / 沒問題」是被列舉的詞,不是對 pending 提案的直答,先前卻判成整包授權
// (USER_BLANKET_DELEGATION)。結尾字元集只拿掉「、」;逗號 / 句號 / 驚嘆號 / 分號 / 空白仍算說完一句
// (「可以，照你建議開工」「好的，照做」照舊)。發版同意那一支同日同一條(scripts/lib/release-consent-language.mjs 第 7 步)。
const LEADING_BARE_APPROVAL_PATTERN = /^(?:可以|好的|沒問題|就這樣做|照做|照辦(?:做|開工|進行|執行|處理|改)?)(?:$|[\s,，。!！;;])/u
// 2026-08-12 勘誤:曾短暫加入「完成祈使句」型(把所有任務全部做完…),旋即被測試庫
// Test 7d / Test 17 打回 —— 該測試契約是刻意防線:泛用完成語**不得**回溯授權任意 UI 修改
//(無 pending 提案時它就是空白支票)。維持嚴格:UI 授權要嘛 exact target 綁定,要嘛
// 「可以」型直答 pending 提案;完成祈使句只授權「續跑已授權的事」。

function isLeadingBareApprovalDelegation(latestNormalized) {
  const accepted = withoutAcceptancePhrases(latestNormalized)
  return LEADING_BARE_APPROVAL_PATTERN.test(accepted)
    && !matchesAny(TARGET_DISCUSSION_PATTERNS, accepted)
    && !matchesAny(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS, accepted)
}

/** 問的是按鈕上要寫什麼字時,「取消」「Skip」是他選的文案,不是拒絕 */
const ASKS_FOR_WORDING = /文案|字樣|按鈕(?:文字|名稱|上)|\b(?:copy|wording|button\s+(?:text|label))\b/iu
const BUTTON_WORDING = /^\s*(?:取消|停止|暫停|略過|跳過|cancel|stop|skip|later)\s*$/iu
// 只從一串字的開頭比:從中間每個字都試一次,十萬個連續英數字要一分鐘
const NAMES_A_FILE = /(?<![\w-])[\w-]+\.(?:tsx|ts|css)\b/iu
/** 他的回答裡說這個檔不動(「保留底線」是在選做法,不算) */
const LEFT_ALONE = /不\s*(?:動|改|變|碰|調)|維持|照舊|現狀|原樣|排除|除外|\b(?:unchanged|leave|as[-\s]is)\b/iu
/** 「重申」裡夾著收回:「我不是跟你說了先不要嗎」「照你建議延到下一版」 */
const TAKES_IT_BACK = /先\s*(?:不要|別|停|跳過)|(?:改變|改)\s*主意|反悔|不(?:要|做|改)了|算了|改回|下一?版|取消|暫停/u

const partsAbout = (event, target) => event.parts.filter((part) => exactTargetBinding(part.asked, target))
const startsWithDenial = (words) => matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(withoutAcceptancePhrases(messageClauses(words)[0] ?? '')))
/** 下面這幾條只看前 2,000 字、空白併成一個:一般人的回答沒這麼長,太長的字會讓比對慢到超過入口的時限。整段照舊由原本的判法看 */
const brief = (word) => word.slice(0, 20000).replaceAll(/\s+/gu, ' ').slice(0, 2000)
/** 句尾的語氣詞、客套話、表情符號不影響是不是拒絕:「不用啦」「先不要,謝謝」 */
const withoutPoliteness = (word) => word.replaceAll(/[\s,，]*(?:謝謝|感謝|感恩|麻煩了|拜託)[你您了啦喔]?|[\p{Extended_Pictographic}\uFE0F]/gu, '').trim().replace(/[啦喔哦囉耶呢吧嘛][。.!！~～]*$/u, '')
const saysNo = (word) => [word, withoutPoliteness(word)].filter((text) => /[\p{L}\p{N}]/u.test(text)).some((text) => startsWithDenial(text) || isNotApproval(text) || (onlySaysStop(text) && !/^我?要$/u.test(text)))
/** 開頭是答應、後面整段其實是不要:「可以先不改」「可以等下一版」「OK 先不要」。加一條限制的不算:「可以,先不要推送」「可以,別動 hover」 */
const yesButNo = (word) => {
  const rest = CONSENT_WORDS.test(word) ? withoutPoliteness(word.replace(CONSENT_WORDS, '').replace(/^(?:[\s,，。、!！:：~～]|但是?|不過|啊|喔|啦|的)+/u, '')) : ''
  return /[\p{L}\p{N}]/u.test(rest) && isNotApproval(rest)
}
const consents = (word) => CONSENT_WORDS.test(word) && !yesButNo(word)
const SAYS_YES = /可以|沒錯|沒有?問題|確定|贊成|交給你|同意|授權|開工|開始|繼續|進行|執行|你決定|[依按].{0,4}建議|第[一1]個|當然|就這樣|^(?:嗯+|恩+|讚+|可|好|行|對|是|隨你|都(?:好|行)|(?:我|全部|都|全部都|需)*要|(?:選\s*)?[1１aａ])[啊喔呀的吧啦了]?$|\b(?:go|proceed|do\s+it|lgtm|yes|yeah|yep|sure)\b/iu
/** 他自己打的字在答應(「嗯」「開工」「你決定就好」)。有帶否定或先等的不算 */
const typedYes = (word) => [withoutPoliteness(word), ...withoutPoliteness(word).split(/[,，。.!！~～\s]+/u)].some((piece) => SAYS_YES.test(piece)) && !/不|沒(?!錯|有?問題)|別|未|先\s*等|\b(?:not|later|don)/iu.test(word) && !saysNo(word)
const NOT_DOING = /(?:不|沒有?|別|免|無須)(?:再|要|用|必|需要?|想|打算|需|急著?|是現在)*\s*(?:改|換|用|動|做|加|刪|調|弄|跟|照)?|用不到|先?\s*(?:做|改)別的|(?:下次|之後|以後|改天|晚點|明年|下一?版)[^,，。;；]*|跟(?:現在|之前|原來|原本).*|只(?:是|想).*/gu
/** 有講出要怎麼做(「就藍色」「跟 label 連動」「只改箭頭」)。「不用啦」「沒有要改」「先做別的」裡的用 / 改 / 做不算 */
const saysHow = (word) => !saysNo(word) && !/先\s*(?:不要|別|等)/u.test(word) && /改|換|用|跟|照|做|只|加|拿掉|刪|套|對齊|就(?!這樣|好|先|是)/u.test(word.replaceAll(NOT_DOING, ''))
/** 問的是要不要多做一件(「hover 要一起改嗎?」)、或怎麼做事(跑測試、開 PR、推送):他說只做原本的、或交給別人,不是在收回這個檔的同意 */
const SIDE_QUESTION = /一起|順便|一併|也要|另外|還要|再加|測試|推|提交|合併|發版|部署|分支|代理|截圖|拍圖|文件|說明|待辦|通知|\b(?:PR|CI|commit|push|merge|changelog|release)\b/iu
/** 直接問可不可以的(「兩個檔一起改,可以嗎?」)問的就是這件事,不算 */
const isSideQuestion = (asked) => SIDE_QUESTION.test(asked) && !/(?:可以|好|行)嗎|可不可以|好不好/u.test(asked)
const ASKS_WHICH = /哪|怎麼|怎樣|多少|什麼|幾|\b(?:which|what|how)\b/iu
/**
 * 題目裡有「可以…」這種答應的選項、而他選到的(或自己打的)不是答應,也看不出是在選別的做法 → 不算同意。不靠拒絕字清單:「免」「暫時先這樣」這類說法列不完。
 * 算選別的做法:講得出怎麼做,或題目另有別的選項(他略過的「先不要」、其他方案)—— 剩下唯一一個不是答應的選項,就是這題的「不要」。
 * 只問用哪一個(沒有答應的選項;「照建議(灰色)/主色」也是在選做法)、問按鈕文案、要不要多做的題不用這條。
 */
function missesConsent(part) {
  const options = part.options.map((option) => ({ ...option, label: brief(option.label) }))
  if (!part.answered || ASKS_FOR_WORDING.test(part.asked) || isSideQuestion(part.asked) || !options.some((option) => consents(option.label) && !(ASKS_WHICH.test(part.asked) && /^\s*照/u.test(option.label)))) return false
  const chosen = options.filter((option) => option.chosen)
  if (!chosen.length) return !part.words.map(brief).some((word) => consents(word) || typedYes(word) || saysHow(word))
  return !chosen.some((option) => consents(option.label) || saysHow(option.label)) && options.every((option) => option.chosen || consents(option.label))
}
const TOPIC_NOISE = /可以|要不要|好不好|這樣|這版|這個|嗎|呢|哪一?個|怎麼/gu
/** 一段話在講什麼:中文每三個連續的字、英文每個四個字母以上的字 */
const topicsOf = (text) => [...new Set([...(text.replaceAll(TOPIC_NOISE, ' ').match(/\p{Script=Han}{3,}/gu) ?? []).flatMap((run) => Array.from({ length: run.length - 2 }, (_, at) => run.slice(at, at + 3))), ...(text.toLowerCase().match(/[a-z][\w-]{3,}/gu) ?? [])])]
/** 在講畫面要怎麼改(「那改成藍色呢?」「小一點的版本?」);「要先跑測試嗎?」「要開 PR 嗎?」不是 */
const ABOUT_LOOKS = /改成|改用|換成|換個|換一|色|寬|高|加粗|粗細|[大小]一|圓角|間距|版本|樣式|做法|對齊|位置/u
const proposalCache = new WeakMap()
/** 寫到這個檔的提案各在講什麼;一份紀錄只算一次 */
function proposalsNaming(state, target) {
  const known = proposalCache.get(state)
  if (known?.target === target) return known.list
  const list = state.proposals.filter(({ text }) => exactTargetBinding(text, target)).map(({ index, text }) => ({ index, topics: new Set(topicsOf(text.slice(0, 4000))) }))
  proposalCache.set(state, { target, list })
  return list
}
/** 這一題問的是寫到這個檔的那個提案(只看最近 20 則):跟提案講到同一件事、在講畫面要怎麼改,或去掉「可以嗎」這類字幾乎沒剩字(「這樣可以嗎?」) */
function asksAboutProposal(asked, index, state, target) {
  const before = proposalsNaming(state, target).filter((proposal) => proposal.index < index).slice(-20)
  const text = asked.slice(0, 2000)
  return before.length > 0 && (ABOUT_LOOKS.test(text) || text.replaceAll(TOPIC_NOISE, '').replaceAll(/[^\p{L}\p{N}]/gu, '').length < 3 || topicsOf(text).some((topic) => before.some(({ topics }) => topics.has(topic))))
}
/** 這次問答裡問到這個檔的那幾題:題目點名的;沒有就選項寫到它的、或問那個提案的 */
function partsConcerning(event, state, target) {
  const view = event.split ?? event
  const about = partsAbout(view, target)
  return about.length ? about : view.parts.filter((part) => part.options.some((option) => exactTargetBinding(option.text, target)) || (!NAMES_A_FILE.test(part.asked) && !isSideQuestion(part.asked) && asksAboutProposal(part.asked, view.index, state, target)))
}
/** 問這個檔的這次問答,他沒有答應:拒絕、選到的不是答應的那一個。沒有結構欄位的紀錄看逐題拆開的那一份 */
function declines(event, state, target) {
  const view = event.split ?? event
  const concerning = partsConcerning(event, state, target)
  return selectionOutcome(view, target) === 'refused' || (concerning.length ? concerning : view.parts).some((part) => missesConsent(part) || part.words.map(brief).some((word) => (saysNo(word) && !(ASKS_FOR_WORDING.test(part.asked) && BUTTON_WORDING.test(word))) || yesButNo(word)))
}

/** 對這個對象,這次問答的結果。有點名這個檔的題就只看那幾題;沒有就每一題都算 */
function selectionOutcome(event, target) {
  const about = partsAbout(event, target)
  const parts = about.length ? about : event.parts
  const refuses = (word, asked = '') => startsWithDenial(word) || (isNotApproval(word) && !(ASKS_FOR_WORDING.test(asked) && BUTTON_WORDING.test(word)))
  if (parts.some((part) => part.words.some((word) => refuses(word, part.asked))) || event.said.some((word) => refuses(word))) return 'refused'
  return !event.closed && parts.every((part) => part.answered) ? 'answered' : 'unanswered'
}

/** 有一小句點名這個檔、說它不動 */
const leavesAlone = (words, target) => messageClauses(words).some((clause) => exactTargetBinding(clause, target) && LEFT_ALONE.test(clause) && !/其他|其餘|別的/u.test(clause))
const wordsAbout = (event, target) => {
  const about = partsAbout(event, target)
  return [...(about.length ? about : event.parts).flatMap((part) => part.words), ...event.said].join('\n')
}
const FILE_NAMES = /(?<![\w./-])[\w./-]+\.(?:tsx|ts|css|mdx?)\b/giu
const STAY = '(?:不\\s*(?:要|用|會|必|需要)?\\s*再?\\s*(?:動|改|變|碰|調)到?|別\\s*(?:動|改|碰))'
const STAYS_AFTER = new RegExp(`^(?:這次|這一?版|本次|這個檔|這支|元件|目前|暫時|先|都|就|還是|完全|請|[、和與跟及&＊\\s])*(?:${STAY}|照舊|(?:維持|保持)(?:現狀|原樣|原狀|不變)|(?:留|延)到.{1,8}|(?:下一?版|之後)再(?:改|動|說|處理|看|做)|跳過|略過|as[-\\s]is|unchanged)(?:了|吧|就好|[\\s。.!！])*$`, 'iu')
const STAYS_BEFORE = new RegExp(`^(?:這次|這一?版|本次|先|都|也|就|但|而|請|只|(?:改|動|做|修)?\\s*＊|[、和與跟及&\\s])*(?:${STAY}|\\b(?:leave|keep|don['’]?t\\s+(?:touch|change)))[、和與跟及&＊\\s]*$`, 'iu')
const STAYS_BEFORE_TAIL = /^[、和與跟及&＊\s]*(?:這個檔|這支|as[-\s]is|unchanged|alone)?[\s。.!！]*$/iu
/**
 * 有一小句就是在說這個檔不動(「data-table.tsx 這次不動」「不動 data-table.tsx」)。在講怎麼改的不算:「外觀不變,只改 hover」「不要動它的 props」「除了它都不動」。
 * 別的檔名先換成記號,免得 data-table-row.tsx 被認成 data-table。小句太長就不判(一般人不會這樣寫,而且式子會變慢)
 */
function staysPut(text, target) {
  return messageClauses(text).some((raw) => {
    if (raw.length > 400) return false
    const clause = raw.replaceAll(FILE_NAMES, (file) => (exactTargetBinding(file, target) && normalizeTarget(target).toLowerCase().endsWith(file.toLowerCase().replace(/^(?:\.?\/)+/u, '')) ? file : ' ＊ ')).replaceAll(/[`'"「」『』()（）:：]/gu, ' ')
    const alias = exactTargetBinding(clause, target)
    const at = alias ? clause.toLowerCase().indexOf(alias.toLowerCase()) : -1
    if (at < 0) return false
    const before = clause.slice(0, at), after = clause.slice(at + alias.length)
    return (STAYS_AFTER.test(after) && !/除了?\s*$|(?:改|修|動|調|換)\s*$/u.test(before)) || (STAYS_BEFORE.test(before) && STAYS_BEFORE_TAIL.test(after))
  })
}
const ACTS_ON_FILE = /(?:動|改|調整|修|換|處理|做)\s*[\w./-]+\.(?:tsx|ts|css)\b/giu
/** 他的回答就是別的檔名(「button.tsx」「只改 button.tsx」)。「對齊 button.tsx」「跟它一樣」是拿來參考,不算 */
const picksOnlyAnotherFile = (words) => NAMES_A_FILE.test(words)
  && !/[\p{L}\p{N}]/u.test(words.replaceAll(FILE_NAMES, '').replaceAll(/只|僅|先|就|改|做|動|和|與|跟|\bonly\b/giu, ''))
/**
 * 他按的選項寫著這個檔不動;或他按的寫要改別的檔、要改這個檔的是他沒按的那個。「對齊 button.tsx」「照它的寫法」是參考,不算。
 * 題目問的是這個檔、沒提到選項寫的那個別的檔 → 那是拿來參考的(「照 button.tsx 的寫法」),不算。
 */
function optionLeavesOut(part, target) {
  const names = (text, file = target) => Boolean(exactTargetBinding(text, file))
  const chosen = part.options.filter((option) => option.chosen).map((option) => option.text).join('\n')
  if (staysPut(chosen, target)) return true
  const others = (picksOnlyAnotherFile(chosen) ? chosen.match(FILE_NAMES) : chosen.match(ACTS_ON_FILE)?.flatMap((text) => text.match(FILE_NAMES) ?? [])) ?? []
  if (!others.length || names([chosen, ...part.words].join('\n')) || (names(part.asked) && !others.some((file) => names(part.asked, file)))) return false
  return part.options.some((option) => !option.chosen && names(option.text) && !staysPut(option.text, target))
}

const namesAnotherFile = (event) => NAMES_A_FILE.test(event.parts.map((part) => part.asked).join('\n'))

/** 他的回答裡只點名別的檔的那幾個字。備註裡提到別的檔多半是參考(「參考 card.tsx 的寫法」),寫「只」才是在限定 */
function namedElsewhere(event, target) {
  const about = partsAbout(event, target)
  const parts = about.length ? about : event.parts
  const said = [...parts.flatMap((part) => part.words.slice(part.picked)), ...event.said]
  return exactTargetBinding(wordsAbout(event, target), target) ? ''
    : [...parts.flatMap((part) => part.words.slice(0, part.picked)), ...said.filter((note) => /只|僅|\bonly\b/iu.test(note))].join('\n')
}

/** 題目只點名別的檔,或他的回答只點名別的檔、說這個檔不動:那次回答不是在同意改這個檔 */
function choosesAnotherFile(event, target) {
  const about = partsAbout(event, target)
  if (!about.length && NAMES_A_FILE.test(event.parts.map((part) => part.asked).join('\n'))) return true
  return (about.length ? about : event.parts).some((part) => optionLeavesOut(part, target))
    || NAMES_A_FILE.test(namedElsewhere(event, target))
    || leavesAlone(wordsAbout(event, target), target)
}

/**
 * 整包授權(「可以」)之後,又問到這個檔(題目或選項寫到它)的最後一次:沒回答、關掉、逾時、選的不是它 → 那句「可以」不算同意改這個檔。
 * 會再問一次,就是還沒定;他沒答,不能退回更早那句。沒有問到這個檔的題 → 照舊放行。
 */
function blanketLeftUndecided(asked, target) {
  const optionsName = (event) => event.parts.filter((part) => part.options.some((option) => exactTargetBinding(option.text, target)))
  const last = asked.filter((one) => !one.byMachine && (partsAbout(one, target).length || optionsName(one).length)).at(-1)
  if (!last) return false
  const about = partsAbout(last, target)
  const parts = about.length ? about : optionsName(last)
  return last.closed || !parts.every((part) => part.answered) || parts.some((part) => optionLeavesOut(part, target))
    || staysPut(wordsAbout(last, target), target) || picksOnlyAnotherFile(namedElsewhere(last, target))
}

/**
 * 原本會放行的那次點選還算不算數(2026-12-31;只會把放行改成擋)。原本只要有答案就算同意,於是「不要」「我再想想」、關掉題目、逾時沒答都放行。
 * 看他前一則話之後的每一次問答:點名這個檔的最新一題說了算(沒有就看最新那一題),它要有回答、不是拒絕、選的不是別的檔;
 * 之後又有一題拒絕(講明是別的檔除外)、他拒絕改這個檔、或之後的「重申」其實是收回 → 不算。
 */
function selectionStands(state, target) {
  const { floor, restated } = state.latestAskUserSelection
  const asked = state.decisions.selections.filter((one) => one.index > floor)
  const named = asked.filter((one) => partsAbout(one, target).length).at(-1)
  const deciding = named ?? asked.at(-1)
  if (!deciding || selectionOutcome(deciding, target) !== 'answered' || choosesAnotherFile(deciding, target)) return false
  // 以下只會多擋:最後一次問這個檔(或那個提案)的那一題,選到的要是答應的那一個。別件事的題(「要先跑測試嗎?」)夾在中間不算數
  const asking = named ?? asked.filter((one) => partsConcerning(one, state, target).length).at(-1) ?? deciding
  if (declines(asking, state, target) || selectionOutcome(asking.split ?? asking, target) === 'unanswered' || choosesAnotherFile(asking.split ?? asking, target)) return false
  if (asked.some((one) => one.index > deciding.index && selectionOutcome(one, target) === 'refused' && !namesAnotherFile(one))) return false
  if (restated.some((text) => TAKES_IT_BACK.test(text) || isNotApproval(text))) return false
  return !state.decisions.setbacks.some((setback) => setback.index > deciding.index && withdraws(setback, target))
}

const WRITING_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
/** 他拒絕的是改這個檔(或整份計畫),或送來的話開頭就在說先不要 */
function withdraws({ refusedTool, concerns, words }, target) {
  const refusal = Boolean(words) && (isNotApproval(words) || startsWithDenial(words) || TAKES_IT_BACK.test(words))
  if (refusedTool === undefined || refusedTool === 'ExitPlanMode') return refusal
  // 拒絕寫檔 = 不要這個改動;拒絕別的工具(可能只是讀這個檔)要他自己說不要才算
  return Boolean(exactTargetBinding(`${concerns}\n${words}`, target)) && (WRITING_TOOLS.has(refusedTool) || refusal)
}

/**
 * 他最後一則話之後收回了:更早那句「可以」不能再拿來改這個檔。收回 = 點名這個檔的最新一題被拒絕;或(在那一題答應之後,沒有就從那則話起算)
 * 拒絕了沒講明是別的檔的一題、拒絕改這個檔、送來還沒讀到的「先不要」。
 * 靠的是選項題的回答時,那之後有沒有收回由 selectionStands 判,這裡只看點名這個檔的那一題 —— 他先拒絕、後來在沒點名檔案的題答應了,是真的同意。
 * 靠的是整包授權時,另外看 blanketLeftUndecided;逐檔講明的同意不看那個:他已經說了改哪個檔,後面一題沒答不等於收回。
 */
function refusedSincePlainMessage(state, target, { reasonCode, decisionMessageSha256 }) {
  // 給同意的那則話不一定是最後一則(先逐檔同意,後來只說「繼續」):那之後問這個檔的最後一題被回絕,就不算。只看點名這個檔的題,別題說不要不算
  const granted = reasonCode === 'ASK_USER_QUESTION_SELECTION' ? -1 : state.userMessages.findLastIndex((message) => [message, normalizeText(message)].some((text) => createHash('sha256').update(text).digest('hex') === decisionMessageSha256))
  const answer = state.decisions.selections.filter((one) => !one.byMachine && one.index > (granted < 0 ? state.lastPlainIndex : state.plainIndexes[granted]) && partsAbout(one.split ?? one, target).some((part) => !isSideQuestion(part.asked))).at(-1)
  if (answer && declines(answer, state, target)) return true
  const asked = state.decisions.selections.filter((one) => one.index > state.lastPlainIndex)
  const about = asked.filter((one) => partsAbout(one, target).length).at(-1)
  const outcome = about ? selectionOutcome(about, target) : null
  if (outcome === 'refused') return true
  if (reasonCode === 'ASK_USER_QUESTION_SELECTION') return false
  if (about && (staysPut(wordsAbout(about, target), target) || partsAbout(about, target).some((part) => optionLeavesOut(part, target)))) return true
  // 他最後一則話之後:最後一次問這個檔(檔名寫在選項裡、或問那個提案)的那一題,他沒答應
  const asking = asked.filter((one) => !one.byMachine && partsConcerning(one, state, target).length).at(-1)
  if (asking && declines(asking, state, target)) return true
  if (reasonCode === 'USER_BLANKET_DELEGATION' && (blanketLeftUndecided(asked, target) || blanketLeftUndecided(asked.map((one) => one.split ?? one), target))) return true
  const from = outcome === 'answered' ? about.index : state.lastPlainIndex
  return asked.some((one) => one.index > from && !partsAbout(one, target).length && [one, one.split ?? one].some((event) => selectionOutcome(event, target) === 'refused') && !namesAnotherFile(one))
    || state.decisions.setbacks.some((setback) => setback.index > from && withdraws(setback, target))
}

/** 一小句就是在喊停:「先別修」「我自己來」「別人正在改這個檔」「我要再看一下」 */
const JUST_STOP = /^(?:(?:這個檔案?|這支(?:檔案?)?|先|都|請|就|\s)*(?:不要|別|不用|停)\s*(?:再|一下)*\s*(?:動|改|修|寫|碰|加|做)*|(?:我|別人|他們?|同事)(?:自己|正在|還|在|會|要|先|再|來)+(?:改|修|寫|做|看|想|確認|問|弄|處理|來)*(?:一下|看|想|過)*|(?:do\s+not|don['’]?t)\s+(?:edit|change|touch|modify)(?:\s+(?:it|this(?:\s+file)?|anything))?(?:\s+yet)?)(?:了|它|這個檔案?|這支(?:檔案?)?|吧|\s)*$/iu
const sameFile = (one, other) => { const [a, b] = [one, other].map((file) => `/${normalizeTarget(file)}`); return a.endsWith(b) || b.endsWith(a) }
/** 整段每一句都只在喊停。有一句不是(「不要,型別應該是 Row」「不要用 any,改用 Row」)就當成在教怎麼改 */
function onlySaysStop(words) {
  const clauses = messageClauses(words).map((clause) => clause.replace(/[。！？!?；;，,.]+$/u, '').trim()).filter(Boolean)
  return clauses.length > 0 && clauses.every((clause) => JUST_STOP.test(clause) || NOT_APPROVAL_CLAUSE.test(clause))
}
/** 題目只講別的檔,或他選的是別的檔 */
const isAboutAnotherFile = (event, target) => {
  const about = partsAbout(event, target)
  return (!about.length && namesAnotherFile(event)) || (about.length ? about : event.parts).some((part) => optionLeavesOut(part, target))
    || picksOnlyAnotherFile(namedElsewhere(event, target))
}
/**
 * 純工程的改動不用他逐次同意,但他叫停這個檔就要停:打字說原本就會擋,按拒絕時說、還在排隊、寫在選項題裡也一樣要擋。
 * 只認兩種:拒絕寫「這同一個檔」而且沒說話或整段只在喊停;或有一小句就是在說這個檔不動。拒絕同資料夾的別的檔、別的工具、教了怎麼改、不要順便做的那件,都不算。
 * 之後他在一題裡答應了(不是別的檔的題),就不再算。
 */
function stopsThisFile(state, target) {
  const asked = state.decisions.selections.filter((one) => one.index > state.lastPlainIndex && !one.byMachine)
  const spoken = (event) => [...event.parts.flatMap((part) => part.words), ...event.said].join('\n')
  const agreed = asked.filter((one) => selectionOutcome(one, target) === 'answered' && !declines(one, state, target) && !staysPut(spoken(one), target) && !isAboutAnotherFile(one, target)).at(-1)?.index ?? state.lastPlainIndex
  return asked.some((one) => one.index > agreed && staysPut(spoken(one), target))
    || state.decisions.setbacks.some(({ index, refusedTool, file, words }) => index > agreed
      && (staysPut(words, target) || (WRITING_TOOLS.has(refusedTool) && file && sameFile(file, target) && (!words || onlySaysStop(words)))))
}

/** 原本判放行之後,他有沒有收回。出錯時:畫面的改動當成收回;工程的照原本(不靠他的同意,紀錄讀不懂就全擋等於把自己鎖死) */
function takenBack(state, target, evidence) {
  const { decision, decisionDomain, reasonCode } = evidence
  if (decision !== 'approved') return false
  if (decisionDomain === 'product-ui-ux') return orOnError(() => refusedSincePlainMessage(state, target, evidence), true)
  return reasonCode === 'ENGINEERING_OPERATION_STANDING_AUTHORIZATION' && orOnError(() => stopsThisFile(state, target), false)
}

export function authorizationEvidence(transcriptPath, {
  target = '',
  hookInput = null,
} = {}) {
  const state = transcriptState(transcriptPath)
  const evidence = evidenceFromState(state, { target, hookInput })
  if (!takenBack(state, target, evidence)) return evidence
  return { ...evidence, decision: 'blocked', reasonCode: 'TARGET_BOUND_DENIAL_OR_REVOCATION', targetBinding: null }
}

function evidenceFromState(state, { target, hookInput }) {
  lastAbsoluteTargetPath = String(hookInput?.tool_input?.file_path || hookInput?.tool_input?.path || target || '')
  const operationText = toolOperations(state.turnRecords, hookInput, target)
  const latestNormalized = normalizeText(state.latestUserMessage)
  // 純註解操作不看訊息:它沒有任何執行差異,沒有東西可以拍板(定義與兩道檢查見 commentOnlyOperation)。
  if (commentOnlyOperation(hookInput, target)) {
    return commentOnlyEvidence(target, { latestNormalized, operationText })
  }
  const selection = state.latestAskUserSelection
  if (selection && orOnError(() => selectionStands(state, target), false)) {
    // A structured AskUserQuestion selection is the user saying yes to one exact presented
    // choice. Approval semantics come exclusively from the harness-authored answer text
    // (a decline, an "Other" answer that questions or forbids, or any tentative phrasing
    // falls through to the ordinary fail-closed flow). Target binding may come from the
    // answer or from the assistant proposal the question was attached to — binding alone
    // grants nothing without the genuine selection event.
    // 舊格式只判 user 自己回答的那段(現行格式連題目一起判,見 selectionAnswerOnly):harness 把 assistant 的題目原文也寫進 tool_result,
    // 題目裡的「要怎麼處理?」「(Recommended)」不是 user 的猶豫。「照你建議做」是接受建議,不是「還在建議」
    //(2026-09-15:user 選了『對齊規格(Recommended)』(選項由 AI 提供)並寫「照你建議做…確保不要改壞既有」,卻被判成 tentative + denial 擋下)。
    const answerNormalized = normalizeText(selectionAnswerOnly(selection.answerText))
    const answerForIntent = withoutAcceptancePhrases(answerNormalized)
    const answerIsClean = answerNormalized
      && !matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(answerForIntent))
      && !matchesAny(TARGET_DISCUSSION_PATTERNS, answerForIntent)
      && !matchesAny(TENTATIVE_OR_CONDITIONAL_UI_PATTERNS, answerForIntent)
    const bindingAlias = answerIsClean
      ? exactTargetBinding(`${selection.answerText}\n${selection.proposalText}`, target)
      : null
    if (bindingAlias) {
      return {
        schemaVersion: 1,
        kind: 'latest-user-design-authorization',
        decision: 'approved',
        reasonCode: 'ASK_USER_QUESTION_SELECTION',
        decisionDomain: 'product-ui-ux',
        target: target ? normalizeTarget(target) : null,
        targetBinding: `ask-user-question-selection:${bindingAlias}`,
        latestUserMessageSha256: createHash('sha256').update(latestNormalized).digest('hex'),
        decisionMessageSha256: createHash('sha256').update(answerNormalized).digest('hex'),
        operationEvidenceSha256: createHash('sha256').update(operationText).digest('hex'),
      }
    }
  }
  // 整包授權同樣不收「在列待決清單」與「A、不 A」並列的比較問(2026-12-18;PENDING_DECISION_FRAME_PATTERNS / sentenceAsksAOrNotA):
  // 「好的，需要我拍板的先列出來」「可以,不可以各有什麼影響」不是對 pending 提案說可以。
  if ((matchesAny(BLANKET_DELEGATION_PATTERNS, latestNormalized)
    || isLeadingBareApprovalDelegation(latestNormalized))
    && !matchesAny(TARGET_DENIAL_PATTERNS, withoutNoWaitClauses(latestNormalized))
    && !messageFramesPendingDecision(latestNormalized)
    && !messageSentences(latestNormalized).some((sentence) => sentenceAsksAOrNotA(sentence))) {
    return {
      schemaVersion: 1,
      kind: 'latest-user-design-authorization',
      decision: 'approved',
      reasonCode: 'USER_BLANKET_DELEGATION',
      decisionDomain: 'product-ui-ux',
      target: target ? normalizeTarget(target) : null,
      targetBinding: 'user-blanket-delegation',
      latestUserMessageSha256: createHash('sha256').update(latestNormalized).digest('hex'),
      decisionMessageSha256: createHash('sha256').update(latestNormalized).digest('hex'),
      operationEvidenceSha256: createHash('sha256').update(operationText).digest('hex'),
    }
  }
  return {
    schemaVersion: 1,
    kind: 'latest-user-design-authorization',
    ...classifyLatestAuthorization(state.latestUserMessage, {
      target,
      operationText,
      // 只有這一筆待授權的操作才決定「是不是 UI 改動」(見 classifyLatestAuthorizationUnscoped 的 pendingOperationText)。
      // `|| null` 不可省:沒有 hook input(例如 Stop hook 的事後判定)或這一筆不是打在本 target 時,
      // 它會是空字串 —— 空字串代表「這裡沒有待授權的操作可看」,必須回落到整體證據,
      // 否則等於把 UI 判定整段跳過(2026-09-16 CI 對照:Test 18「常設工程授權 + UI 操作必須擋」因此漏接)。
      pendingOperationText: toolOperations([], hookInput, target) || null,
      userMessages: state.userMessages,
    }),
  }
}

// ── Bash 指令可能寫到的受管路徑(N47 ①;2026-10-07 複核)────────────────────────────────────────
// check_substantive_edit_approval_preflight.sh 先在 bash 裡用便宜的比對判「這個指令會不會寫檔」(絕大多數唯讀指令
// 在那裡就放行),判為會寫才呼叫這裡算「可能寫到哪些路徑」。路徑解析原本也寫在 bash 裡,但 bash 3.2(macOS
// /bin/bash)的 ${var//…} 是平方時間、每段一個子行程,1,500 行的 heredoc 要十幾秒;這裡一次處理完。
// 要保證的性質是「寫入的檔案在不在受管目錄」,不是「命令字串裡有沒有某串字」(M37):
// - 每個 .tsx/.ts/.css token(含 glob)依「執行當下可能所在的每個目錄」解析:起點 = payload cwd(provider 入口
//   轉交;沒有就用目前目錄 = 專案根目錄),每遇到 `cd` / `pushd` / `git -C` 就**加入**新目錄、不丟掉舊的 ——
//   cd 可能只在子 shell / `bash -c` 裡生效,之後的指令仍在原處;兩處都解析只會多擋、不會漏擋。
// - 目錄參數(find / git checkout·restore·ls-files / rsync / cp / mv / install / prettier / eslint / biome /
//   stylelint,或結果餵給 xargs / while read / find -exec 的列檔指令)落在受管範圍內、或是受管根目錄的祖先
//   (`find .`、`prettier --write packages`)→ 算寫入受管檔(以 `<目錄>/__bulk_target__.tsx` 代表)。
// - 每段先剝不改變「在哪裡、寫什麼」的外殼:前導括號 / 引號、env 指派、sudo / env / command / exec / nohup / time /
//   xargs / eval / npx、`bash|sh|zsh -c`、`pnpm|yarn|npm exec|dlx`。
const SHELL_WRAPPER_PATTERNS = [
  /^[\s(){}!"']+/u,
  // 流程關鍵字後面接的才是真正執行的指令(BL-274:`do grep … "$f"`、`if grep -q …; then`)
  /^(?:do|then|else|elif|if|while|until)\s+/u,
  /^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/u,
  /^(?:sudo|command|exec|nohup|time|builtin|env|xargs|eval|npx|bunx)(?:\s+-\S+)*\s+/u,
  /^(?:bash|sh|zsh|dash|ksh)(?:\s+-[A-Za-z]+)*\s+-[A-Za-z]*c\s+/u,
  /^(?:pnpm|yarn|npm)\s+(?:exec|dlx|x)\s+(?:--\s+)?/u,
]
// 同一組外殼,但不剝 xargs:判 xargs 跑的是哪個指令,要看 xargs 自己的選項(`-n 1` 的值不是指令)
const SHELL_WRAPPER_PATTERNS_KEEP_XARGS = SHELL_WRAPPER_PATTERNS.map((pattern) => (
  /\|xargs\|/u.test(pattern.source) ? new RegExp(pattern.source.replace('|xargs|', '|'), pattern.flags) : pattern
))
const SHELL_BULK_WRITER_WORDS = new Set(['find', 'rsync', 'cp', 'mv', 'install', 'prettier', 'eslint', 'biome', 'stylelint'])
const SHELL_GOVERNED_EXTENSION = /\.(?:tsx|ts|css)$/u
// 與 hook 的 GOVERNED_PATHS case 同三類受管範圍(套在「目錄 + /」上)
const SHELL_GOVERNED_DIRECTORY = /\/(?:packages\/design-system\/src|apps|node_modules\/@qijenchen\/design-system)\//u
const SHELL_MAX_WORKING_DIRECTORIES = 16
// 安裝的 DS 套件(受管)與其他相依套件(不受管)。BL-222(2026-12-03):apps/<app>/node_modules 底下的 .d.ts / .ts
// 是第三方相依,不是 app 程式碼;原本因為路徑裡有 apps/ 就算受管,整批複製 apps/template/node_modules 被擋。
const DS_PACKAGE_PATH = /(?:^|\/)node_modules\/@qijenchen\/design-system(?:\/|$)/u
const DEPENDENCY_PATH = /(?:^|\/)node_modules\//u

function isGovernedDirectory(directory) {
  const value = `${directory}/`
  if (!SHELL_GOVERNED_DIRECTORY.test(value)) return false
  return DS_PACKAGE_PATH.test(value) || !DEPENDENCY_PATH.test(value)
}

// 「這個路徑是不是核准閘要判的受管產品檔」—— 與 check_substantive_edit_approval_preflight.sh 的 GOVERNED_PATHS
// case 同一套規則(bash 的 case `*` 也吃 `/`):三類範圍,扣掉 story / 測試 / scripts / stories-helpers,
// 以及 DS 套件以外的相依套件(node_modules,BL-222)。
// 給 scripts/run-provider-hook.mjs 在閘缺工具、自己跑不起來時判「這次呼叫在不在它的範圍內」(G4 複核二)。
// hook 內那段 case 沒改成呼叫這裡,是為了不讓每一次 Edit 多一個 node 行程;兩者一致由 hook 測試 §18n 逐條比對。
export function isGovernedApprovalTarget(path) {
  const value = String(path || '')
  const scoped = DS_PACKAGE_PATH.test(value)
    || (/(?:^|\/)(?:packages\/design-system\/src|apps)\/.*\.(?:tsx|ts|css)$/u.test(value) && !DEPENDENCY_PATH.test(value))
  if (!scoped) return false
  return !/(?:\.stories\.tsx$|\.test\.|\.spec\.ts$|\/scripts\/|\/stories-helpers\/)/u.test(value)
}

// BL-764(2026-12-22):核准閘要保證的是「repo 裡的產品檔沒有未授權的改動」,原本只看路徑長相 —— 暫存資料夾裡的測試夾具
// (scratchpad/fx/apps/demo/src/App.tsx)也被擋。受管路徑再多問一句:它落在哪一份工作樹裡?從路徑往上找第一個存在的祖先
// (經符號連結就看實體)、再往上找 .git;整條都沒有 = 不在任何一份 repo 裡 → 不是這道閘的對象。
// 任何 repo(session 專案、worktree、副本、子模組)都照擋,不分是不是「本 repo」(分錯會放行)。讀不到 → 當成在 repo 裡(fail closed)。
// 相對路徑 = 相對 session 專案(正式入口轉交時的寫法),一律在 repo 裡。
export function isOutsideEveryWorktree(path) {
  let current = String(path || '')
  if (!current.startsWith('/')) return false
  for (let depth = 0; depth < 256; depth += 1) {
    try {
      return gitTopLevel(realpathSync(current)) === null
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') return false
      // 指向不存在地方的符號連結:寫下去會寫到連結指的那裡,不能只看它的上一層
      try {
        if (lstatSync(current).isSymbolicLink()) return false
      } catch (linkError) {
        if (linkError?.code !== 'ENOENT' && linkError?.code !== 'ENOTDIR') return false
      }
    }
    const parent = resolvePath(current, '..')
    if (parent === current) return false
    current = parent
  }
  return false
}

// 同一條指令可能先造出一份工作樹、再寫進去(`git clone . /tmp/c && sed -i … /tmp/c/apps/x.tsx`):判定當下那個目錄還不存在,
// 上面那支看起來像在 repo 外 → 指令裡有這類動作時,一律照受管判(不套用 repo 外放行)。
const SHELL_MAY_CREATE_WORKTREE = /\bgit\b[^\n;|&]*\s(?:clone|init|worktree|submodule|checkout-index)\b|--open-copy\b|(?:^|[\s;|&(`"'/\\])(?:cp\s+(?:-\S+\s+)*-[A-Za-z]*[aRr]|(?:rsync|mv|ln|ditto)\s)/u

// 這批寫入目標裡真正歸核准閘管的(路徑長相 + 在某一份工作樹裡)。hook 與正式入口 run-provider-hook.mjs 都用這一支。
export function governedWriteTargets(paths, { command = '' } = {}) {
  const governed = paths.filter(isGovernedApprovalTarget)
  return SHELL_MAY_CREATE_WORKTREE.test(command) ? governed : governed.filter((path) => !isOutsideEveryWorktree(path))
}

// heredoc 主體若只是「資料」—— 接收者是 cat / tee,而且結果沒有再接管線 —— 主體裡出現的路徑就不是寫入目標:
// `cat > $TMPDIR/notes.md <<'EOF'` 的筆記裡提到某個 .tsx,原本會被當成要寫那個 .tsx 而擋下(N47 ④ 同族,
// 2026-10-07 複核二)。接收者是 shell / 直譯器 / git apply / patch,或結果再接管線(`cat <<EOF | bash`)時,
// 主體就是會被執行或套用的內容,照舊逐行掃描。
// 分組:1 = `-`(<<- 剝前導 tab)、2 = `\`(<<\EOF)、3 = 引號、4 = 分隔字。
function heredocOperators(line) {
  // `<<<`(here-string)不是 heredoc:前後都不能再接 `<`
  return [...line.matchAll(/(?<!<)<<(?!<)(-?)\s*(\\?)(['"]?)([A-Za-z_][A-Za-z0-9_]*)\3/gu)]
}

// BL-222(2026-12-03):提交訊息也是資料。`git commit -F - <<'EOF'`(訊息從 stdin 讀)與
// `git commit -m "$(cat <<'EOF'`(cat 的輸出變成 -m 的參數)的主體只會寫進 .git,不會寫工作目錄;訊息裡提到的
// .tsx 原本被當成寫入目標,`git add <src> && git commit -F - <<heredoc` 因此被擋(只要主體裡有 `>` 等字)。
// 外層若是 shell / 直譯器(`bash -c "$(cat <<'EOF'`),主體會被執行 → 照舊掃。
const GIT_MESSAGE_FROM_STDIN = /^git(?:\s+-C\s+\S+)?\s+(?:commit|tag)(?:\s.*)?\s(?:-F\s*-|--file(?:=|\s+)-)(?:\s|$)/u
// 指令替換的外層不剝 bash -c / eval 之類的外殼:外層是它們時,展開後的主體會再被解析執行
const GIT_MESSAGE_COMMAND = /^\s*(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*git(?:\s+-C\s+\S+)?\s+(?:commit|tag)\s/u

function inertHeredocConsumer(before, after) {
  if (/(?:^|[^|])\|(?!\|)/u.test(after.replace(/\|\|/gu, ''))) return false
  const segment = before.split(COMMAND_BREAK).pop() || ''
  const unwrapped = unwrapShellSegment(segment)
  const word = unwrapped.split(/\s/u, 1)[0]
  if (word === 'cat' || word === 'tee') return true
  if (GIT_MESSAGE_FROM_STDIN.test(`${unwrapped} `)) return true
  const substitution = /^(.*?)\$\(\s*cat\s*$/u.exec(segment.trimEnd())
  return Boolean(substitution && GIT_MESSAGE_COMMAND.test(substitution[1]))
}

function withoutInertHeredocBodies(text) {
  const lines = text.split('\n')
  const kept = []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    kept.push(line)
    const operators = heredocOperators(line)
    if (operators.length !== 1) continue
    const [operator] = operators
    const stripTabs = operator[1] === '-'
    const delimiter = operator[4]
    let end = index + 1
    while (end < lines.length && (stripTabs ? lines[end].replace(/^\t+/u, '') : lines[end]) !== delimiter) end += 1
    if (end >= lines.length) continue
    // 分隔字沒加引號(`<<EOF`)時,主體裡的 `$(…)` / 反引號會先被執行,才把結果交給 cat / git commit ——
    // 那不是資料(BL-222 必修 1(a):`git commit -F - <<EOF` 主體裡 `$(echo x > src/x.tsx)` 會真的寫檔)。
    // 只有分隔字加了引號(`<<'EOF'` / `<<"EOF"` / `<<\EOF`)、或主體沒有 `$(` 與反引號,才當資料剝掉。
    const quotedDelimiter = operator[2] === '\\' || operator[3] !== ''
    if (!quotedDelimiter && /\$\(|`/u.test(lines.slice(index + 1, end).join('\n'))) continue
    if (!inertHeredocConsumer(line.slice(0, operator.index), line.slice(operator.index + operator[0].length))) continue
    index = end - 1
  }
  return kept.join('\n')
}

// 套補丁的指令(git apply / git am / patch)寫到哪些檔,要看補丁內容:指令字串裡通常沒有 .tsx 字樣
//(`git apply fix.patch`、`patch -p1 < fix.patch`),原本因此算不出目標而放行 —— 先把補丁寫到不受管的暫存檔、
// 再套用,就繞過了核准閘(N47 ① 複核二,2026-10-07)。這裡讀補丁檔的 diff 標頭算出目標(每個路徑都用
// 「去掉 0–3 層前綴」× 每個可能的工作目錄與它的 git 根目錄解析,只會多擋);補丁從 stdin / 管線來而讀不到檔時,
// 保守地把工作目錄底下的受管根目錄當成目標。`git apply --check / --stat / --numstat / --summary`(沒有 --apply)
// 不寫檔,不算。
const PATCH_FILE_MAX_BYTES = 16 * 1024 * 1024
const PATCH_SEGMENT = /^(?:git(?:\s+-C\s+\S+)?\s+(apply|am)|patch)(?:\s|$)/u

function readPatchText(path) {
  try {
    const info = statSync(path)
    if (!info.isFile() || info.size > PATCH_FILE_MAX_BYTES) return null
    const text = readFileSync(path, 'utf8')
    return /^(?:diff |--- |\+\+\+ |From [0-9a-f]{7,40} )/mu.test(text) ? text : null
  } catch {
    return null
  }
}

function patchHeaderPaths(text) {
  const paths = new Set()
  const add = (raw) => {
    const value = String(raw || '').split('\t')[0].trim().replace(/^"(.*)"$/u, '$1')
    if (value && value !== '/dev/null') paths.add(value)
  }
  for (const line of text.split('\n')) {
    let match = /^diff --git (\S+) (\S+)/u.exec(line)
    if (match) {
      add(match[1])
      add(match[2])
      continue
    }
    match = /^(?:\+\+\+|---) (.+)$/u.exec(line)
    if (match) {
      add(match[1])
      continue
    }
    match = /^(?:rename|copy) (?:from|to) (.+)$/u.exec(line)
    if (match) add(match[1])
  }
  return [...paths]
}

function gitTopLevel(directory) {
  let current = directory
  for (let depth = 0; depth < 64; depth += 1) {
    if (existsSync(resolvePath(current, '.git'))) return current
    const parent = resolvePath(current, '..')
    if (parent === current) return null
    current = parent
  }
  return null
}

// BL-1268:`git` 與子指令中間可以夾全域選項(`git -c a=b apply`、`git --no-pager checkout …`),只去掉它們、留下 `-C 目錄`,下面照子指令判。
// 只用在「會寫」的判斷;不寫的清單不用這個形式(`-c alias.x=…`、`-c core.pager=…` 會執行別的指令,照舊當讀不懂)
function gitSubcommandForm(segment) {
  const match = /^git((?:\s+(?:-C\s+\S+|-c\s+\S+|--(?:git-dir|work-tree|namespace|exec-path|config-env)(?:=\S+|\s+\S+)|-[pP]|--[a-z][a-z-]*))+)(?=\s+[a-z])/u.exec(segment)
  if (!match) return segment
  const directory = [...match[1].matchAll(/\s-C\s+(\S+)|\s--work-tree(?:=|\s+)(\S+)/gu)].map((hit) => hit[1] || hit[2])
    .reduce((path, next) => (path && !/^["']?\//u.test(next) ? `${path}/${next}` : next), '')
  return `git${directory ? ` -C ${directory}` : ''}${segment.slice(match[0].length)}`
}

// BL-1268:`git stash pop / apply / branch` 把暫存的改動寫回工作目錄 → 目標 = 那一筆動到的檔(問 git,只讀)。
// 寫不定是哪一筆(參數有展開、同一則指令前面先動過暫存清單)→ 每一筆都算;問不出來 → 照 patchApplyTargets 的保守算法。沒有任何一筆 → 沒東西可寫。
const STASH_RESTORE = /^git(?:\s+-C\s+\S+)?\s+stash\s+(pop|apply|branch)(?:\s|$)/u
// 外面包一層的(`(cd x && git stash pop)`、`timeout 10 git apply p`、`x=$(git stash pop)`、函式裡)也要認:一段裡每一個 `git … apply / am / stash …` 各拿出來判。
// 引號裡有空白的是文字(提交訊息、樣式),不看;`bash -c "…"` 前面已經拆開
function wrappedGitWrites(raw) {
  const substitutions = commandSubstitutions(raw)
  return (substitutions ? [substitutions.stripped, ...substitutions.bodies] : [raw]).flatMap((part) => [
    ...part.replace(/(['"])((?:(?!\1)[\s\S])*)\1/gu, (_, quote, text) => (/\s/u.test(text) ? '' : text))
      .matchAll(/(?:^|[\s({!;&|])(git\s[^;&|()\n]*?\b(?:apply|am|stash\s+(?:pop|apply|branch))(?![\w-])[^;&|)\n]*)/gu),
  ].map((hit) => gitSubcommandForm(hit[1].trim())).filter((form) => PATCH_SEGMENT.test(form) || STASH_RESTORE.test(form)))
}
const STASH_REORDERS = /\bstash\s+(?:pop|drop|clear|store|branch)\b|\bupdate-ref\b/u
function stashRestoreTargets(segment, directories, before, isDirectory) {
  const operands = (shellWords(segment.slice(segment.indexOf('stash')))?.slice(2) ?? ['$']).filter((word) => !word.startsWith('-'))
  const entry = STASH_RESTORE.exec(segment)[1] === 'branch' ? operands[1] : operands[0]
  const targets = new Set()
  for (const directory of new Set(directories)) {
    const git = (...args) => {
      const result = spawnSync('git', ['-c', 'core.quotePath=false', '-c', 'core.fsmonitor=false', ...args], { cwd: directory, encoding: 'utf8', timeout: 5000, maxBuffer: PATCH_FILE_MAX_BYTES, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })
      return result.status === 0 ? result.stdout.split('\n').filter(Boolean) : null
    }
    const top = gitTopLevel(directory)
    if (!top) continue
    let paths = []
    const known = git('stash', 'list', '--format=%gd')
    if (!known || /\bstash\s+store\b|\bupdate-ref\b|\brefs\/stash\b/u.test(before)) paths = null
    else {
      const wanted = /[$*?`]/u.test(entry ?? '') || STASH_REORDERS.test(before) ? known : known.length || entry ? [entry ?? 'stash@{0}'] : []
      const files = wanted.map((name) => git('stash', 'show', '--name-only', '--include-untracked', name, '--'))
      paths = files.includes(null) ? (known.length || /^[0-9a-f]{7,40}$/u.test(entry ?? '') ? null : []) : files.flat()
    }
    if (paths) for (const path of paths) targets.add(resolvePath(top, path))
    else for (const target of governedTargetsUnderDirectory(top, isDirectory)) targets.add(target)
  }
  return [...targets].filter((target) => isGovernedApprovalTarget(target))
}

function patchApplyTargets(segment, directories, commandText, isDirectory, rewritten = () => false) {
  const [, gitSubcommand] = PATCH_SEGMENT.exec(segment) || []
  const tokens = segment.split(/[\s'"`(),<>\\]+/u).filter(Boolean)
  if (gitSubcommand === 'apply'
    && tokens.some((token) => ['--check', '--stat', '--numstat', '--summary'].includes(token))
    && !tokens.includes('--apply')) {
    return []
  }
  // `--directory=目錄`(git apply 在路徑前加前綴;patch 先切到該目錄)與 patch 的 `-d 目錄`
  const prefixes = tokens
    .map((token, index) => /^--directory=(.+)$/u.exec(token)?.[1] || (token === '-d' ? tokens[index + 1] || '' : ''))
    .filter(Boolean)
  const bases = new Set()
  for (const directory of directories) {
    bases.add(directory)
    const top = gitTopLevel(directory)
    if (top) bases.add(top)
  }
  const operandFiles = [
    ...tokens.slice(1).filter((token) => !token.startsWith('-') && !['apply', 'am'].includes(token)),
    // patch 的 `-i 檔` 已在上面(非選項字詞);`--input=檔` 要拆開
    ...tokens.map((token) => /^--input=(.+)$/u.exec(token)?.[1] || '').filter(Boolean),
  ]
  let patches = []
  let unreadable = false
  for (const directory of directories) {
    for (const token of operandFiles) {
      const path = resolvePath(directory, token)
      const text = readPatchText(path)
      // 同一則指令前面才寫這個補丁檔(`git diff … > p; git apply p`):現在磁碟上是舊的內容,不能照它判 → 當成讀不到(BL-1268)
      if (text && rewritten(path)) unreadable = true
      else if (text) patches.push(text)
    }
  }
  if (!patches.length && !unreadable && /^(?:diff --git |\+\+\+ )/mu.test(commandText)) {
    // 補丁直接寫在指令裡(`git apply <<'EOF'` 的 heredoc 主體):就用指令本身的標頭
    patches.push(commandText)
  }
  if (!patches.length && !unreadable) {
    // 補丁從管線 / stdin 來(`cat fix.patch | git apply`):改看同一行指令裡其他看起來像補丁的檔
    for (const directory of directories) {
      for (const token of commandText.split(/[\s'"`(),<>|;&\\]+/u)) {
        if (!token || token.startsWith('-')) continue
        const path = resolvePath(directory, token)
        const text = readPatchText(path)
        if (text && rewritten(path)) unreadable = true
        else if (text) patches.push(text)
      }
    }
  }
  const targets = new Set()
  if (!patches.length || unreadable) {
    for (const base of bases) {
      for (const target of governedTargetsUnderDirectory(base, isDirectory)) targets.add(target)
    }
    return [...targets]
  }
  patches = [...new Set(patches)]
  for (const text of patches) {
    for (const path of patchHeaderPaths(text)) {
      const parts = path.split('/').filter(Boolean)
      for (let strip = 0; strip <= Math.min(3, parts.length - 1); strip += 1) {
        const relative = parts.slice(strip).join('/')
        for (const prefix of ['', ...prefixes]) {
          const candidate = prefix ? `${prefix}/${relative}` : relative
          for (const base of bases) {
            const absolute = path.startsWith('/') && strip === 0 ? path : resolvePath(base, candidate)
            if (isGovernedApprovalTarget(absolute)) targets.add(absolute)
          }
        }
      }
    }
  }
  return [...targets]
}

function unwrapShellSegment(segment, patterns = SHELL_WRAPPER_PATTERNS) {
  let current = String(segment || '')
  for (;;) {
    let next = current
    for (const pattern of patterns) next = next.replace(pattern, '')
    if (next === current) return current.trim()
    current = next
  }
}

// find 的名稱過濾全是非 ts/tsx/css 副檔名(`-name '*.md'`)→ 這段 find 的結果碰不到受管檔
function findNamesExcludeGoverned(segment) {
  const names = [...segment.matchAll(/-i?name\s+["']?([^"'\s]+)["']?/gu)].map((match) => match[1])
  if (!names.length) return false
  return names.every((name) => {
    if (/\.(?:tsx|ts|css)$/u.test(name) || name.endsWith('*') || /\.\{/u.test(name)) return false
    return (name.split('/').pop() || '').includes('.')
  })
}

function isExistingDirectory(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

// 來源路徑那一層是什麼:符號連結 / 不存在 / 其他(目錄、檔案,或讀不到 → 保守當成會寫)。
function sourceEntryKind(path) {
  try {
    return lstatSync(path).isSymbolicLink() ? 'symlink' : 'other'
  } catch (error) {
    return error?.code === 'ENOENT' || error?.code === 'ENOTDIR' ? 'missing' : 'other'
  }
}

// copySource(複製指令才有):{ path:這個寫入目錄對應的來源絕對路徑, followLinks:有沒有 -L / -H 之類跟隨連結的旗標 }。
// BL-222(2026-12-03):`cp -c -R <別的副本>/node_modules ./` 寫出的 ./node_modules/@qijenchen/design-system,在來源
// 裡是指向 ../../packages/design-system 的符號連結 —— cp -R / rsync -a 預設複製「連結本身」,不會寫進連結指向的
// 受管目錄;原本只看目的地已有這個目錄就判成寫受管檔(第二次以後的複製必擋)。現在目的地那一層還要對照來源:
// 來源那一層是符號連結(且沒有跟隨連結的旗標)或根本不存在 → 這次複製不會把檔案寫進那個受管根目錄。
// 來源是真目錄(18p9)、讀不到、或有 -L / -H → 照舊算。
function governedTargetsUnderDirectory(directory, isDirectory, copySource = null) {
  if (isGovernedDirectory(directory)) return [`${directory}/__bulk_target__.tsx`]
  const targets = []
  for (const relative of [
    'packages/design-system/src', 'design-system/src', 'src', 'apps',
    'node_modules/@qijenchen/design-system', '@qijenchen/design-system', 'design-system',
  ]) {
    const root = resolvePath(directory, relative)
    if (!isGovernedDirectory(root) || !isDirectory(root)) continue
    if (copySource?.path && !copySource.followLinks
      && ['symlink', 'missing'].includes(sourceEntryKind(resolvePath(copySource.path, relative)))) continue
    targets.push(`${root}/__bulk_target__.tsx`)
  }
  return targets
}

// cp / rsync / install 只寫「目的地」,來源只被讀(mv 會刪來源 = 也寫,不在此列)。2026-11-26(F3)以前這三個字
// 跟 find / prettier 一樣「每個目錄參數都算寫入、還連它底下的受管根目錄一起算」:在副本根目錄下
// `cp -c -R ../int/node_modules ./`(只會寫出 ./node_modules)被判成寫 ./apps/__bulk_target__.tsx 而擋下。
// 要保證的性質是「寫出來的檔落在受管範圍」(M37),所以改算實際寫到哪:
// - 目的地是既有目錄(或以 / 結尾)、來源不以 / 結尾 → 寫到 <目的地>/<來源名稱>;
// - 來源以 / 結尾(rsync / BSD cp 的「複製內容」)、來源有萬用字元 / 變數、或目的地不是既有目錄 → 寫到目的地本身。
// 讀不懂的形狀(-t / -T 目的地旗標、目的地是變數或萬用字元、少於兩個路徑)回 null,交回原本的保守判法。
// ln 同族(BL-229,2026-12-22):`ln -sf <檔> <受管檔>` 把受管檔換成連結 = 寫目的地;來源只是被指到。
const SHELL_COPY_WORDS = new Set(['cp', 'rsync', 'install', 'ln'])
const SHELL_UNRESOLVED_WORD = /[$*?{}`]/u

function copyWrittenDirectories(segment, workingDirectories, isDirectory, home = process.env.HOME || '/') {
  const words = segment
    // 重導不是路徑參數:`cp -R a ./ 2>/dev/null` 的目的地是 ./,不是 /dev/null
    .replace(/(?:^|\s)(?:\d*|&)(?:>>?|<)&?\s*\S+/gu, ' ')
    .split(/\s+/u)
    .filter(Boolean)
    .map((word) => word.replace(/^["']+|["']+$/gu, ''))
    // `~/…` / `$HOME/…` 展開成家目錄(BL-222 必修 1(c));其他沒展開的字留給下面的 SHELL_UNRESOLVED_WORD 判
    .map((word) => (word.startsWith('-') ? word : expandShellWord(word, home).word))
  const operands = []
  let followLinks = false
  for (const word of words.slice(1)) {
    if (/^(?:-[A-Za-z]*[Tt][A-Za-z]*|--target-directory(?:=.*)?|--no-target-directory)$/u.test(word)) return null
    // 第一個路徑之後又出現選項(`rsync -a ../int/ ./ --exclude node_modules`):帶值選項的值會被當成最後一個
    // 路徑、目的地就認錯了(F3 核對必修:那兩格改後放行、改前擋)。讀不懂哪個字是目的地 → 回 null 交回保守判法。
    if (word.startsWith('-')) {
      if (operands.length) return null
      // 跟隨符號連結(cp -L / -H / --dereference;rsync -L / -k / --copy-links / --copy-dirlinks / --copy-unsafe-links)
      // → 連結指向的內容會被當成真檔案寫出(BL-222 的「來源是連結就不算寫」不適用)
      if (/^-[A-Za-z]*[LHk]/u.test(word) || /^--(?:dereference|copy-links|copy-dirlinks|copy-unsafe-links)$/u.test(word)) {
        followLinks = true
      }
      continue
    }
    operands.push(word)
  }
  if (operands.length < 2) return null
  const destination = operands[operands.length - 1]
  if (SHELL_UNRESOLVED_WORD.test(destination) || destination.startsWith('~')) return null
  const written = []
  for (const current of workingDirectories) {
    const target = resolvePath(current, destination)
    const intoDirectory = destination.endsWith('/') || isDirectory(target)
    for (const source of operands.slice(0, -1)) {
      const name = source.replace(/\/+$/u, '').split('/').pop() || ''
      const unresolved = SHELL_UNRESOLVED_WORD.test(source)
      const contentsOnly = source.endsWith('/') || unresolved || !name || name === '.' || name === '..'
      // 寫入目錄對應的來源:「複製進目錄」= 來源本身對應 <目的地>/<來源名稱>;「複製內容 / 目的地不是既有目錄」
      // = 來源本身對應目的地。來源有萬用字元 / 變數 → 對應不出來(null),照舊只看目的地。
      written.push({
        directory: intoDirectory && !contentsOnly ? resolvePath(target, name) : target,
        source: unresolved ? null : { path: resolvePath(current, source), followLinks },
      })
    }
  }
  return written
}

// BL-222(2026-12-03):不寫工作目錄的指令段。參數裡的 .tsx 是「要讀 / 要暫存 / 要提交」的對象,不是寫入目標 ——
// `git add <src> && git commit …` 只寫 .git;原本整個指令只要別處有一個寫入動作(寫 $TMPDIR 的重導、heredoc 主體裡
// 的 `>`),這一段的 .tsx 就一起被當成寫入目標擋下。這類指令段只算它自己的重導目的地(`git show … > src/x.tsx` 照擋)。
// `--output` / `-o`(git diff / log / show 的寫檔選項)不在此列;結果餵給 xargs / while read / -exec 時整段照舊算。
// BL-274(2026-12-06)補:只讀工具(cut / tr / sort / nl / jq …)、只動 .git 不動工作目錄的 git 子指令(fetch / push /
// branch / rev-list …)、流程關鍵字收尾(done / fi / esac / })。原本 `sed -n 330,340p x.ts | cut -c1-260` 這類純讀管線
// 只因 cut 不在清單,整條管線被逐字掃、x.ts 被當成寫入目標(2026-11-26 ~ 12-06 實際誤擋 14 次,重播見 hook 測試 §18s)。
const SHELL_NON_WRITING_SEGMENT = /^(?:git(?:\s+-C\s+\S+)?\s+(?:add|commit|diff|log|show|status|blame|grep|rev-parse|cat-file|ls-tree|ls-files|shortlog|rev-list|merge-base|describe|for-each-ref|show-ref|diff-tree|diff-index|diff-files|ls-remote|name-rev|count-objects|check-ignore|check-attr|fetch|push|branch|tag|remote|reflog|cherry|range-diff|show-branch|var)|cat|head|tail|wc|grep|egrep|fgrep|rg|ls|stat|file|cmp|diff|shasum|sha1sum|sha256sum|md5|md5sum|echo|printf|test|cut|tr|sort|nl|column|fold|rev|expand|unexpand|tac|jq|basename|dirname|realpath|readlink|pwd|date|true|false|comm|join|od|hexdump|strings|seq|sleep|break|continue|exit|return|\[\[?|done|fi|esac|\}|:)(?:\s|$)/u

// BL-274(2026-12-15):xargs 把列出的檔名交給「不寫」的指令(`grep -l x … | xargs -n1 basename`、`… | xargs grep -n y`)
// → 這段不寫,前面列檔那段的目錄參數也不是寫入目標。原本只要指令裡出現 xargs,整條指令每一段的目錄樣字(含 grep 樣式裡的
// `.`)都算整批寫入(誤擋實例:2026-12-15 tokens 包唯讀 grep,判成寫 apps/__bulk_target__.tsx)。
// xargs 沒帶指令 = echo。帶值的選項(-n 1 / -I {} / -L / -P / -s / -d / -E / -J / -R / -S / -a 與長選項)跳過值;
// 選項有展開、選項後面接重導、讀不懂 → 照舊算會寫(fail-closed)。
const XARGS_VALUE_OPTIONS = new Set(['-n', '-L', '-P', '-s', '-d', '-E', '-I', '-J', '-R', '-S', '-a', '--max-args', '--max-lines', '--max-procs', '--max-chars', '--delimiter', '--eof', '--replace', '--arg-file', '--process-slot-var'])
function xargsCommand(text) {
  if (!/^xargs(?:\s|$)/u.test(text)) return null
  let index = 'xargs'.length
  let expectValue = false
  while (index < text.length) {
    const character = text[index]
    if (character === ' ' || character === '\t' || character === '\n') {
      index += 1
      continue
    }
    if (/[<>;&|()]/u.test(character)) return null
    const read = readShellWord(text, index)
    if (!read || read.end === index) return null
    if (expectValue) {
      expectValue = false
      index = read.end
      continue
    }
    if (read.word === '--') return text.slice(read.end).trim()
    if (!read.word.startsWith('-') || read.word === '-') return text.slice(index).trim()
    if (read.expands) return null
    if (XARGS_VALUE_OPTIONS.has(read.word)) expectValue = true
    index = read.end
  }
  return expectValue ? null : ''
}

// 這一段(原字串)是 xargs、而且它跑的指令不寫 → true。不是 xargs 開頭(`grep -n xargs 檔`、指令替換裡的 xargs)→ false。
// xargs 把讀到的檔名接在指令後面,判「不寫」時看不到那些參數:參數個數會改變意思的指令(uniq 的第二個檔名是輸出檔)
// 一律算會寫(規格核對 2026-12-16 必修 1:`git ls-files src | xargs -n2 uniq` 把每兩個受管檔的第二個覆寫掉)。
// 指令名稱帶路徑、引號或反斜線(`/usr/bin/uniq`、`\uniq`、`'uniq'`)時下面逐字比對認不出是哪個指令 → 也算會寫
//(同日第二輪:`xargs -n2 \uniq` 去掉反斜線後被當成只印的 uniq)。
const XARGS_OPERAND_COUNT_WRITES = new Set(['uniq'])
function xargsRunsNonWriting(raw) {
  const command = xargsCommand(unwrapShellSegment(raw, SHELL_WRAPPER_PATTERNS_KEEP_XARGS))
  if (command === null) return false
  if (command === '') return true
  const inner = unwrapShellSegment(command)
  const words = shellWords(inner)
  if (!words || !words.length || words[0] !== inner.split(/\s/u, 1)[0] || words[0].includes('/')) return false
  if (XARGS_OPERAND_COUNT_WRITES.has(words[0])) return false
  return nonWritingSegment(inner)
}

// ── BL-870(2026-12-26):列出來的檔全是範例 / 測試檔(isGovernedApprovalTarget 排除的那幾種名字),再交給 sed 改 ──
// 原本只要結果餵給會寫的 xargs,列檔那段的目錄參數就當成整批寫受管檔,不看檔名過濾。這裡看過濾:只認下面讀得懂的寫法,
// 其餘(沒有過濾、過濾後可能有元件檔、選項不認得、任何字有展開)照舊算(fail closed)。
const EXEMPT_NAME_TAIL = /(?:\.stories\.tsx|\.test\.tsx?|\.spec\.ts)$/u
// 萬用字元只准 `*`,而且結尾是字面的範例 / 測試檔副檔名:`*.anatomy.stories.tsx` → true;`*.tsx`、`*.{stories,x}.tsx` → false
function globMatchesOnlyExempt(glob) {
  return /^[\w./*@-]+$/u.test(glob) && EXEMPT_NAME_TAIL.test(glob.split('*').pop())
}
// 引號外有重導(`2>/dev/null` 除外)、指令替換 → true:讀到的檔或寫出的檔不是管線交過來的那些(`xargs … < 清單` 會改清單裡的檔)
const hasRedirectOrSubstitution = (raw) => /[<>`]|\$\(/u.test(raw.replaceAll(/'[^']*'/gu, '').replaceAll(/\s2>\s*\/dev\/null(?=\s|$)/gu, ''))
// 同一則指令的其他段可能把 grep / sed 換成別支(改 PATH、別名、函式、`source` / `.` / eval / `hash -p` / trap …),字面上的名字就不算數。
// 不逐一列舉換法:其他段只准「看得懂的唯讀指令」與切換目錄(下面 exemptFilePipelines),這裡只補唯讀清單裡仍改得動變數的三種:
// 提到 PATH;展開時順便賦值(`${BASH_CMDS[grep]:=/x}`、`${path::=…}`、`$((x=1))`);printf 帶 -v(引號、反斜線、變數、`--` 都不影響)(BL-1260)。
// `${x:-y}`、`${x%=*}`、`${x/a/=}` 不賦值,不算;包在它們裡面的賦值照樣算。分不清的當成有賦值
const ASSIGNS_IN_EXPANSION = /\$\{[!~^=#+]*(?:\([^)]*\))?[!~^=#+]*\w*(?:\[[\s\S]*?\])?:{0,2}=|\$\(\(|\$\[/u
const printfMaySetVariable = (segment) => {
  const [command, first = ''] = segment.replaceAll(/["'\\]/gu, '').trim().split(/\s+/u)
  return command === 'printf' && /^(?:-|\$|`)/u.test(first)
}
const changesCommandLookup = (text, segments) => /\bPATH\b/u.test(text) || ASSIGNS_IN_EXPANSION.test(text)
  || segments.some(printfMaySetVariable)
// BL-1268:不再逐一列舉「展開時順便賦值」的寫法。其他段只准看得懂的展開(`$X`、`${X}`、`${X:-字}`、`${X%字}`、`${X/a/b}`、`${X:0:3}`、`${a[0]}` …),
// 剩下還有 `$` 或反引號 → 當成可能換掉指令。test / [ / [[ / printf 會把參數拿去算(`[[ 1 -eq a[…]=1 ]]`、`printf {-v,…}`、`test -v 'a[…]'`),
// 單引號裡的也算,所以連 `$(`、`{`、`(`、`[` 都不准;別的指令只是拿到字,`$( )` 在子行程裡跑,改不到外面
const PLAIN_EXPANSION = /\$(?:\w+|[@*#?!$-]|\{#?\w+(?:\[(?:\d+|[@*])\])?(?::?[-+?][^{}$`[()]*|(?:%%?|##?|\/[\/#%]?)[^{}$`]*|\^\^?|,,?|:\s?-?\d+(?::-?\d+)?)?\})/gu
function mayAssignWhileExpanding(raw, segment) {
  const text = segment.replace(/^\[\[?(?=\s)/u, 'test')
  const evaluates = !/^(?!(?:test|printf)\b)[\w./+-]+(?:\s|$)/u.test(text)
  if (evaluates) return /[$`{([]/u.test(text.replace(PLAIN_EXPANSION, ''))
  if (/`/u.test(raw.replace(/'[^']*'/gu, ''))) return true // 反引號裡的跳脫規則不一樣,不拆
  const substitutions = commandSubstitutions(raw)
  return !substitutions || /\$/u.test(substitutions.stripped.replace(/'[^']*'/gu, '').replace(PLAIN_EXPANSION, ''))
}
const CHANGES_DIRECTORY_ONLY = /^cd(?:\s+[\w./@~-]+)?$/u
function listsOnlyExemptFiles(raw) {
  const text = raw.trim()
  if (hasRedirectOrSubstitution(text)) return false
  const words = shellWords(text)
  if (!words || words.expands.some(Boolean)) return false
  const [command, ...rest] = words
  if (command === 'grep') {
    // 要有 -l(只印檔名)與 -r;帶值的選項(-e / -f / -m …)不認。--include 至少一個、而且每一個都只中範例 / 測試檔。
    // 直接列出的檔(不是目錄)也要是範例 / 測試檔:BSD grep 對列出的檔不套 --include
    let includes = 0
    let flags = ''
    const operands = []
    for (const word of rest) {
      if (/^--include=/u.test(word)) {
        if (!globMatchesOnlyExempt(word.slice('--include='.length))) return false
        includes += 1
      } else if (/^--exclude(?:-dir)?=/u.test(word)) continue
      else if (/^-[EFGPHhilnqRrsvwxZ]+$/u.test(word)) flags += word
      else if (word.startsWith('-')) return false
      else operands.push(word)
    }
    return includes > 0 && flags.includes('l') && /r/iu.test(flags)
      && operands.slice(1).every((word) => globMatchesOnlyExempt(word) || !SHELL_GOVERNED_EXTENSION.test(word) && !/[*?[{]/u.test(word))
  }
  if (command === 'find') {
    // find <目錄>… -name '<樣式>'(可加 -type f / -print / -print0);-o / ! / -not 會放寬範圍 → 不認
    let names = 0
    for (let index = 0; index < rest.length; index += 1) {
      const word = rest[index]
      if (word === '-name') {
        if (!globMatchesOnlyExempt(rest[index += 1] || '')) return false
        names += 1
      } else if (word === '-type' && rest[index + 1] === 'f') index += 1
      else if (word === '-print' || word === '-print0') continue
      else if (/^[-!(]/u.test(word)) return false
    }
    return names === 1
  }
  if (command === 'git' && rest[0] === 'ls-files') {
    const paths = rest.slice(1).filter((word) => word !== '--' && word !== '-z')
    return paths.length > 0 && paths.every(globMatchesOnlyExempt)
  }
  return false
}
// `xargs [-0 -r -n N -P N] sed -i[.bak / .orig] [-E] [-e] <腳本>`:只改 xargs 交給它的檔。腳本帶 w / e(寫別的檔、執行指令)、
// sed 後面另有檔名、任何字有展開 → false。
function xargsSedEditsListedOnly(raw) {
  const prefix = /^\s*xargs(?:\s+(?:-0|-r|--null|--no-run-if-empty|-n\s*\d+|-P\s*\d+))*\s+(?=sed\s)/u.exec(raw)
  if (!prefix) return false
  const words = shellWords(raw.slice(prefix[0].length))
  if (!words || words.expands.some(Boolean) || hasRedirectOrSubstitution(raw)) return false
  const scripts = []
  let bare = false
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index]
    if (/^(?:-i(?:\.(?:bak|orig))?|--in-place(?:=\.(?:bak|orig))?|-[Er]|--regexp-extended)$/u.test(word)) continue
    if (word === '' && words[index - 1] === '-i') continue // BSD sed:-i ''
    if (word === '-e') {
      if (bare) return false
      scripts.push(words[index += 1] ?? '')
      continue
    }
    if (word.startsWith('-') || scripts.length) return false
    scripts.push(word)
    bare = true
  }
  return scripts.length > 0 && scripts.every((script) => script && sedScriptPrintsOnly(script))
}

// find 不帶執行 / 刪除 / 寫檔動作(-exec / -execdir / -ok / -okdir / -delete / -fprint* / -fls)時只列檔,也算「不寫」
//(BL-222 核對 N1:`find src -name x.tsx | head; node … > $TMPDIR/out` 原本把 find 的目錄參數當成整批寫入而擋下)。
// 結果餵給 xargs / while read 時由 resultsFeedAnotherCommand 整段照舊算。
// -exec / -execdir / -ok / -okdir 跑的全是「不寫」的指令(`find . -name x -exec grep -l y {} +`)也算只列檔(BL-796,2026-12-22;
// 2026-12-15 記為「同族沒改」的那一種)。指令名稱帶路徑、會把第二個檔名當輸出檔的(uniq)、讀不出收尾的 `;` / `+` → 照舊算會寫。
const FIND_EXEC_ACTION = /(?:^|\s)-(?:exec|execdir|ok|okdir)(?=\s|$)/u
function findExecRunsNonWriting(text) {
  if (text.split(/\s/u, 1)[0] !== 'find' || /(?:^|\s)-(?:delete|fprint|fprint0|fprintf|fls)(?:\s|$)/u.test(text)) return false
  const words = shellWords(text)
  if (!words) return false
  for (let index = 1; index < words.length; index += 1) {
    if (!/^-(?:exec|execdir|ok|okdir)$/u.test(words[index])) continue
    const start = index + 1
    while (index < words.length && words[index] !== ';' && words[index] !== '+') index += 1
    const command = words.slice(start, index)
    if (index >= words.length || !command.length || command[0].includes('/') || XARGS_OPERAND_COUNT_WRITES.has(command[0])) return false
    if (command.some((_, offset) => words.expands[start + offset]) || !nonWritingSegment(command.map((word) => (
      /^[\w./@:+,%=^{}-]+$/u.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`
    )).join(' '))) return false
  }
  return true
}

const FIND_WRITING_ACTION = /(?:^|\s)-(?:exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)(?:\s|$)/u

// 程序替換(`<(…)`、`>(…)`)會在這一段裡執行任意指令 → 不算「不寫」。指令替換(`$(…)`、反引號)裡面若也全是「不寫」的指令
// 且沒有重導(`echo "| $(date +%H:%M) | …" >> 筆記`),整段仍算不寫(BL-274);裡面有任何可能寫檔的指令 → 照舊不算。
// 寫檔選項:`--output` / `--output-file`(git diff / eslint)、`--pre`(rg 前處理器會執行指令)、sort 的 `-o`。
function nonWritingSegment(segment) {
  if (/[<>]\(/u.test(segment)) return false
  const substitutions = commandSubstitutions(segment)
  if (!substitutions || !substitutions.bodies.every(nonWritingCommandList)) return false
  const text = substitutions.stripped
  const word = text.split(/\s/u, 1)[0]
  const listsOnly = SHELL_NON_WRITING_SEGMENT.test(text)
    || (word === 'find' && (!FIND_WRITING_ACTION.test(text) || findExecRunsNonWriting(text)))
    || sedPrintsOnly(text)
    || awkPrintsOnly(text)
    || linterReportsOnly(text)
    || uniqPrintsOnly(text)
  if (!listsOnly) return false
  if (/(?:^|\s)(?:--output(?:-file)?(?:=|\s|$)|--pre(?:=|\s|$))/u.test(text)) return false
  if (word === 'sort' && /(?:^|\s)-[A-Za-z]*o/u.test(text)) return false
  return true
}

// `uniq [選項] [輸入]`:第二個檔名參數是輸出檔(會寫),只有零或一個檔名才算只印。
function uniqPrintsOnly(text) {
  const words = shellWords(text)
  if (!words || words[0] !== "uniq") return false
  const operands = words.slice(1).filter((word) => !word.startsWith("-") || word === "-")
  return operands.length <= 1 && !words.slice(1).some((word, index) => words.expands[index + 1])
}

// 一串指令(指令替換的內容)每一段都「不寫」、而且沒有寫檔的重導 → true。
function nonWritingCommandList(text) {
  const split = splitShellSegments(text)
  if (!split) return false
  return split.segments.every((raw) => {
    const segment = unwrapShellSegment(raw)
    if (!segment || raw.trim().startsWith('#')) return true
    if (!nonWritingSegment(segment)) return false
    const operands = redirectOperands(segment)
    return operands !== null && operands.length === 0
  })
}

// 指令替換的內容(單引號外的 `$(…)` 與反引號)與「替換掉之後」的字串(每個替換換成 X;算術 `$((…))` 換成 0)。
// 讀不懂(括號 / 引號沒收尾、算術裡又有指令替換)→ null。
function commandSubstitutions(text, mark = () => 'X') {
  const bodies = []
  let stripped = ''
  let quote = null
  for (let index = 0; index < text.length;) {
    const character = text[index]
    if (quote === "'") {
      if (character === "'") quote = null
      stripped += character
      index += 1
      continue
    }
    if (character === '\\') {
      stripped += text.slice(index, index + 2)
      index += 2
      continue
    }
    if (character === '`') {
      let end = index + 1
      let body = ''
      while (end < text.length && text[end] !== '`') {
        if (text[end] === '\\') {
          body += text[end + 1] ?? ''
          end += 2
          continue
        }
        body += text[end]
        end += 1
      }
      if (end >= text.length) return null
      stripped += mark(bodies.push(body) - 1)
      index = end + 1
      continue
    }
    if (character === '$' && text[index + 1] === '(') {
      const end = matchingParenthesis(text, index + 1)
      if (end < 0) return null
      const body = text.slice(index + 2, end)
      if (text[index + 2] === '(') {
        if (/\$\(|`/u.test(body)) return null
        stripped += '0'
      } else {
        stripped += mark(bodies.push(body) - 1)
      }
      index = end + 1
      continue
    }
    if (quote === '"') {
      if (character === '"') quote = null
    } else if (character === "'" || character === '"') {
      quote = character
    }
    stripped += character
    index += 1
  }
  return quote ? null : { bodies, stripped }
}

// text[open] 是 `(`;回傳與它配對的 `)` 位置(引號裡的括號不算),找不到 → -1。
function matchingParenthesis(text, open) {
  let depth = 0
  for (let index = open; index < text.length; index += 1) {
    const character = text[index]
    if (character === '\\') {
      index += 1
      continue
    }
    if (character === "'" || character === '"') {
      let end = index + 1
      while (end < text.length && text[end] !== character) end += character === '"' && text[end] === '\\' ? 2 : 1
      if (end >= text.length) return -1
      index = end
      continue
    }
    if (character === '(') depth += 1
    else if (character === ')') {
      depth -= 1
      if (depth === 0) return index
    }
  }
  return -1
}

// 一段指令拆成 shell 字(引號去掉;重導與它的目的地不算字、`2>` 的 fd 數字不算字)。遇到 ; & | ( ) 或讀不懂 → null。
// 回傳陣列另帶 .expands(每個字是否在單引號外有 `$` / 反引號)。
function shellWords(text) {
  const words = []
  words.expands = []
  let index = 0
  while (index < text.length) {
    const character = text[index]
    if (character === ' ' || character === '\t' || character === '\n') {
      index += 1
      continue
    }
    if (character === '<' || character === '>') {
      index += 1
      while (text[index] === '>' || text[index] === '<' || text[index] === '&' || text[index] === '|') index += 1
      while (text[index] === ' ' || text[index] === '\t') index += 1
      const target = readShellWord(text, index)
      if (!target || target.end === index) return null
      index = target.end
      continue
    }
    if (/[;&|()]/u.test(character)) return null
    const read = readShellWord(text, index)
    if (!read || read.end === index) return null
    index = read.end
    if ((text[index] === '>' || text[index] === '<') && /^\d+$/u.test(read.word)) continue
    words.push(read.word)
    words.expands.push(read.expands)
  }
  return words
}

// sed 只印不寫:沒有 -i / -f / -s 等選項,腳本只有 p / d / q / = / n / N / g / G / h / H / x / l / a / i / c / r / y,
// 以及旗標只含 g p i I m 數字的 s///(帶 w / e 旗標、w / W / e 指令 → 會寫檔或執行 → 不算)。
const SED_ADDRESS = String.raw`(?:\d+(?:~\d+)?|\$|\/(?:[^\/\\\n]|\\.)*\/I?)`
const SED_ADDRESS_PREFIX = new RegExp(`^(?:${SED_ADDRESS}(?:\\s*,\\s*(?:${SED_ADDRESS}|[+~]\\d+))?)?\\s*!?\\s*`, 'u')
function sedPrintsOnly(text) {
  if (!/^sed(?:\s|$)/u.test(text)) return false
  const words = shellWords(text)
  if (!words) return false
  const scripts = []
  let index = 1
  for (; index < words.length; index += 1) {
    const word = words[index]
    if (/^-[nEru]+$/u.test(word) || ['--quiet', '--silent', '--regexp-extended', '--posix', '--sandbox'].includes(word)) continue
    if (word === '-e' || word === '--expression') {
      if (index + 1 >= words.length) return false
      index += 1
      scripts.push(words[index])
      continue
    }
    if (word.startsWith('--expression=')) {
      scripts.push(word.slice('--expression='.length))
      continue
    }
    if (word === '--') {
      index += 1
      break
    }
    if (word.startsWith('-')) return false
    break
  }
  if (!scripts.length) {
    if (index >= words.length) return false
    scripts.push(words[index])
    index += 1
  }
  // BL-274 規格核對 M1(a):GNU sed 用 getopt 重排參數,腳本 / 檔名後面的 `-i` / `--in-place` 照樣原地改寫
  //(本閘前置篩也寫著「旗標可以在任何位置」)。`--` 之前、第一個運算元之後再出現任何選項 → 不算只印(fail closed)。
  for (; index < words.length; index += 1) {
    if (words[index] === '--') break
    if (/^-./u.test(words[index])) return false
  }
  return scripts.every(sedScriptPrintsOnly)
}

function sedScriptPrintsOnly(script) {
  return String(script).replaceAll(/[{}]/gu, ';').split(/[;\n]/u).every((raw) => {
    const command = raw.trim().slice((SED_ADDRESS_PREFIX.exec(raw.trim()) || [''])[0].length).trim()
    if (!command) return true
    if (/^(?:[pPlnNgGhHxdDz=]|[qQ]\s*\d*)$/u.test(command)) return true
    if (/^[aic](?:$|\\|\s)/u.test(command)) return true
    if (/^r\s+\S/u.test(command)) return true
    if (command[0] === 'y') return /^y(.)(?:(?!\1).)*\1(?:(?!\1).)*\1$/u.test(command)
    if (command[0] !== 's') return false
    const delimiter = command[1]
    if (!delimiter || /[\\\s]/u.test(delimiter)) return false
    let index = 2
    let parts = 0
    while (index < command.length && parts < 2) {
      if (command[index] === '\\') {
        index += 2
        continue
      }
      if (command[index] === delimiter) parts += 1
      index += 1
    }
    return parts === 2 && /^[gpiIm0-9]*$/u.test(command.slice(index))
  })
}

// awk 只印不寫:程式(去掉字串與 /正規式/ 後)沒有 `>`(print > 檔)、`|`(餵給指令 / 從指令讀)、system()。
// 比較運算的 `>` 也會讓它判成「可能寫」—— 只會多擋。-f 程式檔讀不到內容 → 不算。
function awkPrintsOnly(text) {
  if (!/^(?:awk|gawk|mawk|nawk)(?:\s|$)/u.test(text)) return false
  const words = shellWords(text)
  if (!words) return false
  let index = 1
  for (; index < words.length; index += 1) {
    const word = words[index]
    if (word === '-F' || word === '-v') {
      index += 1
      continue
    }
    if (/^-[Fv]./u.test(word)) continue
    if (word === '--') {
      index += 1
      break
    }
    if (word.startsWith('-')) return false
    break
  }
  if (index >= words.length) return false
  const program = words[index]
  let code = ''
  let previous = ''
  for (let cursor = 0; cursor < program.length;) {
    const character = program[cursor]
    if (character === '"' || (character === '/' && (previous === '' || /[(,;{}!~&|\n:?]/u.test(previous)))) {
      let end = cursor + 1
      while (end < program.length && program[end] !== character) {
        if (character === '/' && program[end] === '\n') return false
        end += program[end] === '\\' ? 2 : 1
      }
      if (end >= program.length) return false
      code += ' S '
      previous = character
      cursor = end + 1
      continue
    }
    if (character === '#') {
      while (cursor < program.length && program[cursor] !== '\n') cursor += 1
      continue
    }
    code += character
    if (!/\s/u.test(character)) previous = character
    cursor += 1
  }
  return !/[>|]|\bsystem\s*\(/u.test(code.replaceAll('&&', ' ').replaceAll('||', ' '))
}

// 檢查 / 列報告、不改檔的 lint / 格式化(沒有 --fix / --write / -w / --apply / -o 輸出檔)。改檔的照舊算整批寫入。
function linterReportsOnly(text) {
  const match = /^(eslint|prettier|stylelint|biome)(?:\s|$)/u.exec(text)
  if (!match) return false
  const words = shellWords(text)
  if (!words) return false
  const rest = words.slice(1)
  if (match[1] === 'biome' && !['check', 'lint', 'format', 'ci'].includes(rest[0])) return false
  return !rest.some((word) => (
    /^--(?:fix|write|apply|apply-unsafe|unsafe|output-file)(?:=|$)/u.test(word) || word === '-w' || word === '-o'
  ))
}

// 從 start 讀一個 shell 字:引號與反斜線照 shell 規則去掉,遇到沒加引號的空白或 ; & | < > ( ) 停。
// 引號沒收尾 → null(讀不懂,由呼叫端退回保守判法)。
// expands = 這個字在單引號外有 `$` 或反引號(shell 執行前會先展開 / 替換,字面不等於實際值;BL-274)。
function readShellWord(text, start) {
  let word = ''
  let quote = null
  let index = start
  let expands = false
  while (index < text.length) {
    const character = text[index]
    if (quote === "'") {
      if (character === "'") quote = null
      else word += character
      index += 1
      continue
    }
    if (character === '\\') {
      if (index + 1 < text.length) word += text[index + 1]
      index += 2
      continue
    }
    if (character === '$' || character === '`') expands = true
    if (quote === '"') {
      if (character === '"') quote = null
      else word += character
      index += 1
      continue
    }
    if (character === "'" || character === '"') {
      quote = character
      index += 1
      continue
    }
    if (/[\s;&|<>()]/u.test(character)) break
    word += character
    index += 1
  }
  return quote ? null : { word, end: index, expands }
}

// 指令段裡重導寫出的檔案(`>` / `>>` / `>|` / `2>` / `&>` / `>&檔` / `1<>`;`2>&1`、`>&-` 這類 fd 複製與 /dev/… 不算)。
// BL-222 必修 1(b):照 shell 規則逐字走 —— 反斜線跳脫的引號(`\'`)不是引號、跳脫的 `\>` 不是重導、引號裡的 `>`
// 不是重導;目的地本身帶引號(`> "my file.tsx"`)要去掉引號照算,不能遮掉。
// 讀不懂(引號沒收尾、ANSI-C 引號 `$'…'`、重導後面讀不出目的地)→ null,呼叫端退回整段掃描(修前判法)。
// raw:回目的地的原字串(引號、反斜線都還在),給迴圈判「會不會寫到清單裡的檔」用 —— 去掉引號後 `"$f"x` 與 `$fx` 分不出來。
function redirectOperands(segment, { raw = false } = {}) {
  if (/\$['"]/u.test(segment)) return null
  const operands = []
  let quote = null
  for (let index = 0; index < segment.length;) {
    const character = segment[index]
    if (quote === "'") {
      if (character === "'") quote = null
      index += 1
      continue
    }
    if (character === '\\') {
      index += 2
      continue
    }
    if (quote === '"') {
      if (character === '"') quote = null
      index += 1
      continue
    }
    if (character === "'" || character === '"') {
      quote = character
      index += 1
      continue
    }
    if (character !== '>') {
      index += 1
      continue
    }
    let cursor = index + 1
    if (segment[cursor] === '>' || segment[cursor] === '|') cursor += 1
    const duplicate = segment[cursor] === '&'
    if (duplicate) cursor += 1
    while (segment[cursor] === ' ' || segment[cursor] === '\t') cursor += 1
    const read = readShellWord(segment, cursor)
    if (!read || !read.word) return null
    index = read.end
    if (duplicate && /^(?:\d+|-)$/u.test(read.word)) continue
    if (read.word.startsWith('/dev/')) continue
    operands.push(raw ? segment.slice(cursor, read.end) : read.word)
  }
  return quote ? null : operands
}

// 切段(`&&` / `||` / `;` / `|` / 換行)是逐字切、不看引號的。分隔符若落在引號或指令替換裡(`printf "a;cat " > x "b;c"`),
// 切出來的段的頭尾就不是真的指令邊界 —— 這種段不能套「不寫的指令段只看重導」的判法,要整段掃(BL-222 必修 1(b) 同族)。
// 回傳每個字元是否在引號 / `$(…)` / 反引號裡;整串引號沒收尾 → balanced = false。
// BL-274:頂層的 `#` 註解(字首的 #)整行算「在裡面」—— 註解裡的 `don't` 不再讓整串判成引號沒收尾、`;` 不再被當成分隔符。
function shellQuotedMask(text) {
  const inside = new Uint8Array(text.length)
  const stack = []
  for (let index = 0; index < text.length; index += 1) {
    const top = stack[stack.length - 1]
    const character = text[index]
    inside[index] = stack.length ? 1 : 0
    if (!stack.length && character === '#' && (index === 0 || /[\s;&|(]/u.test(text[index - 1]))) {
      while (index < text.length && text[index] !== '\n') {
        inside[index] = 1
        index += 1
      }
      index -= 1
      continue
    }
    if (top === "'") {
      if (character === "'") stack.pop()
      continue
    }
    if (character === '\\') {
      if (index + 1 < text.length) inside[index + 1] = 1
      index += 1
      continue
    }
    if (top === '"') {
      if (character === '"') stack.pop()
      else if (character === '`') stack.push('`')
      else if (character === '$' && text[index + 1] === '(') {
        stack.push('$(')
        index += 1
        inside[index] = 1
      }
      continue
    }
    if (top === '`' && character === '`') {
      stack.pop()
      continue
    }
    if (character === "'" || character === '"' || character === '`') stack.push(character)
    else if (character === '$' && text[index + 1] === '(') {
      stack.push('$(')
      index += 1
      inside[index] = 1
    } else if (character === '(' && top === '$(') stack.push('$(')
    else if (character === ')' && top === '$(') stack.pop()
  }
  return { inside, balanced: stack.length === 0 }
}

// 放到背景的 `&`(BL-870):前一個指令結束、後面是另一個指令(`sleep 1 & sed -i … x.tsx`),跟 `;` 一樣要切。
// 不是它的:`&&`、重導(`&>` `&>>` `2>&1` `>&2` `<&`)、`|&`(那個 `&` 留在後一段開頭,照舊判)。
const BACKGROUND_BREAK = String.raw`(?<![&<>|])&(?![&>])`
const COMMAND_BREAK = new RegExp(String.raw`&&|\|\||;|\||${BACKGROUND_BREAK}`, 'u')
const isBackgroundBreak = (text, index) => text[index] === '&' && !/[&<>|]/u.test(text[index - 1] ?? '') && !/[&>]/u.test(text[index + 1] ?? '')

// BL-274:只在引號 / 指令替換 / 註解「外面」的 `&&` `||` `;` `|` 背景 `&` 換行切段(原本逐字切,`grep '<<<\|>>>' x.tsx`
// 裡的 `\|` 也被切開,整段被當成不可靠而逐字掃)。引號沒收尾 → null,呼叫端退回逐字切 + 全部不可靠(修前判法)。
function splitShellSegments(text) {
  const quoted = shellQuotedMask(text)
  if (!quoted.balanced) return null
  const segments = []
  const separators = []
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    if (quoted.inside[index]) continue
    const pair = text.slice(index, index + 2)
    const separator = pair === '&&' || pair === '||'
      ? pair
      : [';', '|', '\n'].includes(text[index]) || isBackgroundBreak(text, index) ? text[index] : null
    if (!separator) continue
    segments.push(text.slice(start, index))
    separators.push(separator)
    index += separator.length - 1
    start = index + 1
  }
  segments.push(text.slice(start))
  return { segments, separators }
}

// `bash -c '<指令>'` / `sh -c "<指令>"` 的 -c 參數照 shell 去引號(雙引號裡只有 \$ \` \" \\ 與換行的反斜線會被吃掉)。
// 讀不懂(引號沒收尾、ANSI-C 引號)→ null。
function shellCommandStringWord(text, start) {
  let word = ''
  let quote = null
  let index = start
  while (index < text.length) {
    const character = text[index]
    if (quote === "'") {
      if (character === "'") quote = null
      else word += character
      index += 1
      continue
    }
    if (quote === '"') {
      if (character === '\\' && index + 1 < text.length && '$`"\\\n'.includes(text[index + 1])) {
        word += text[index + 1]
        index += 2
        continue
      }
      if (character === '"') quote = null
      else word += character
      index += 1
      continue
    }
    if (character === '$' && text[index + 1] === "'") return null
    if (character === '\\') {
      if (index + 1 < text.length) word += text[index + 1]
      index += 2
      continue
    }
    if (character === "'" || character === '"') {
      quote = character
      index += 1
      continue
    }
    if (/[\s;&|<>()]/u.test(character)) break
    word += character
    index += 1
  }
  return quote ? null : { word, end: index }
}

const SHELL_COMMAND_STRING_PREFIX = /^[\s(){}!]*(?:(?:sudo|command|exec|nohup|time|builtin|env)(?:\s+-\S+)*\s+|[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*(?:bash|sh|zsh|dash|ksh)(?:\s+-[A-Za-z]+)*\s+-[A-Za-z]*c\s+/u

// BL-274:切段可靠時,`bash -c '<指令>'` 這一段換成 <指令> 自己切出來的各段(原本整串逐字切,引號裡的 `&&` 也被切開;
// 改成只在引號外切之後,內層的 `cd x && sed -i … y.tsx` 若不展開就成了一整段、cd 吃掉後面的寫入)。
// -c 字串之後只有重導 → 補一段 `: <重導>`,重導照算;之後有參數、或內層讀不懂 → null(呼叫端退回修前判法)。
// 內層的 cd 只在那個子 shell 生效;這裡照舊把它併進工作目錄集合(只會多算目標,不會少算)。
function flattenShellCommandStrings(split, depth = 0) {
  const segments = []
  const separators = []
  for (const [index, raw] of split.segments.entries()) {
    const prefix = SHELL_COMMAND_STRING_PREFIX.exec(raw)
    const read = prefix ? shellCommandStringWord(raw, prefix[0].length) : null
    if (!prefix || !read || depth >= 4) {
      segments.push(raw)
    } else {
      // BL-274 規格核對 M1(d):-c 字串之後還有參數(`$0` / `$1` …會把它們當寫入對象或指令執行),或 -c 字串用到位置參數、
      // eval / source / `.` → 讀不懂,整條退回修前逐字掃(fail closed)。-c 字串之後只有重導才照舊拆開。
      const trailing = raw.slice(read.end).replace(/[)}\s]+$/u, '')
      if (trailing.replaceAll(/\s*\d*[<>]&\d*-?(?=\s|$)/gu, '').replaceAll(/\s*\d*(?:&?>>?|<)\s*(?:"[^"]*"|'[^']*'|[^\s;&|]+)/gu, '').trim()) return null
      if (/\$(?:[0-9@*#]|\{[0-9@*#])/u.test(read.word)) return null
      const inner = splitShellSegments(read.word)
      if (!inner) return null
      if (inner.segments.some((segment) => /^\s*(?:eval|source|\.|exec)(?:\s|$)/u.test(unwrapShellSegment(segment)))) return null
      const flattened = flattenShellCommandStrings(inner, depth + 1)
      if (!flattened) return null
      segments.push(...flattened.segments)
      separators.push(...flattened.separators)
      const rest = raw.slice(read.end).replace(/[)}\s]+$/u, '')
      if (rest.trim()) {
        separators.push(';')
        segments.push(`: ${rest}`)
      }
    }
    if (index < split.separators.length) separators.push(split.separators[index])
  }
  return { segments, separators }
}

// 不寫檔、不換目錄、不執行其他指令的開頭敘述(`emulate sh`、`set -eu`、`export X="$TMPDIR/y"`、空行 / 註解)。
// 值裡有 `$(` / 反引號(會執行指令)就不算。
const SHELL_NEUTRAL_STATEMENT = new RegExp(String.raw`^(?:emulate(?:\s+-[LR])*\s+(?:sh|zsh|ksh|csh|bash)|set(?:\s+(?:[-+][A-Za-z]+|[-+]o\s+[A-Za-z]+))+|setopt(?:\s+[A-Za-z_]+)+|unsetopt(?:\s+[A-Za-z_]+)+|unset(?:\s+-[fv])?(?:\s+[A-Za-z_][A-Za-z0-9_]*)+|(?:(?:export|readonly|local|typeset|declare)\s+)?(?:[A-Za-z_][A-Za-z0-9_]*=(?:"(?:[^"\x60$\\]|\\.|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?)*"|'[^']*'|(?:[^\s"'\x60$;&|<>()\\]|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?)*)(?:\s+|$))+|true|:)$`, 'u')

// 開頭的中性敘述剝掉後剩下的字串(它們不影響之後在哪個目錄、寫什麼)。
function withoutLeadingNeutralStatements(text) {
  let rest = text
  for (let guard = 0; guard < 64; guard += 1) {
    const blank = /^[ \t]*(?:#[^\n]*)?\n/u.exec(rest)
    if (blank) {
      rest = rest.slice(blank[0].length)
      continue
    }
    const quoted = shellQuotedMask(rest)
    let end = -1
    for (let index = 0; index < rest.length; index += 1) {
      if (!quoted.inside[index] && (rest[index] === '\n' || rest[index] === ';')) {
        end = index
        break
      }
    }
    if (end < 0 || rest[end + 1] === ';') return rest
    const statement = rest.slice(0, end).trim()
    if (!statement || !SHELL_NEUTRAL_STATEMENT.test(statement)) return rest
    rest = rest.slice(end + 1)
  }
  return rest
}

// BL-764 / BL-796(2026-12-22):同一條指令裡先給字面值、後面再用的變數(`SC=/tmp/…; cd "$SC" && cat > apps/x.tsx`、
// `D=/tmp/x.diff; git apply "$D"`)原本當成「沒展開的字」:cd 不算數 → 後面的相對路徑照 session 專案解析而誤擋;補丁檔讀不到 →
// 退回整批寫入。這裡把那個值代回去再判。只代「判得準」的:整段就是一個 `名稱=值`(前面可有 export)、在最外層(不在 if / 迴圈 /
// 函式 / 子 shell / 管線裡,前一個分隔是 `;`、換行或背景 `&`)、值沒有展開而且只有一般路徑字元、整條指令只指派這一次、名稱沒被
// read / for / printf -v / unset 這類動到、整條沒有 eval / source。只代到它後面的段;單引號裡的不代。其餘照舊當沒展開的字。
const SHELL_OPENING_STATEMENT = /^(?:(?:if|for|while|until|case|select|function)\b|[({]|[A-Za-z_][\w-]*\s*\(\s*\))/u
const SHELL_CLOSING_STATEMENT = /^(?:fi|done|esac)\b|^[)}]|[)}]\s*$/u
function inlineLiteralAssignments(text, { anywhere = false } = {}) {
  if (!(anywhere ? /(?:^|[\s;&|({])[A-Za-z_]\w*\+?=|\bprintf\s+-v\s/u : /(?:^|[\n;&])\s*(?:export\s+)?[A-Za-z_]\w*=/u).test(text) || !anywhere && /(?:^|[\s;|&(])(?:eval|source|\.)\s/u.test(text)) return text
  const split = splitShellSegments(text)
  if (!split) return text
  const joined = split.segments.map((segment, index) => segment + (split.separators[index] ?? '')).join('')
  if (joined !== text) return text
  const values = new Map()
  let depth = 0
  const output = split.segments.map((raw, index) => {
    let segment = raw
    if (values.size && /\$/u.test(raw)) {
      let quote = null
      segment = ''
      for (let cursor = 0; cursor < raw.length;) {
        const character = raw[cursor]
        if (character === '\\' && quote !== "'") {
          segment += raw.slice(cursor, cursor + 2)
          cursor += 2
          continue
        }
        if ((character === "'" || character === '"') && (quote === null || quote === character)) quote = quote ? null : character
        const reference = character === '$' && quote !== "'"
          ? /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})/u.exec(raw.slice(cursor)) : null
        if (reference && values.has(reference[1] || reference[2])) {
          segment += values.get(reference[1] || reference[2])
          cursor += reference[0].length
          continue
        }
        segment += character
        cursor += 1
      }
    }
    const statement = segment.trim()
    if (anywhere) {
      const body = statement.replace(/^(?:(?:then|do|else|if|while|until|!|[({]|\w[\w-]*\s*\(\s*\)|(?:export|readonly|local|typeset|declare)(?:\s+-\w+)*)(?:\s+|(?<=[({)])))+/u, '')
      for (let cursor = 0; ;) {
        const name = /^\s*([A-Za-z_]\w*)(\+?)=/u.exec(body.slice(cursor))
        const read = name && readShellWord(body, cursor + name[0].length)
        if (!read) break
        const word = read.word.replace(/[)}]+$/u, '')
        if (!read.expands && /^[\w./@:+,% -]+$/u.test(word)) values.set(name[1], (name[2] ? values.get(name[1]) ?? '' : '') + word)
        cursor = read.end
      }
      // `printf -v F '%s' x.tsx`:printf 算唯讀指令,後面的字不會被當成寫入目標,所以也要在這裡記下來
      const [command, option, target, format, ...rest] = /^printf\s/u.test(body) && shellWords(body) || []
      if (command && option === '-v' && /^[A-Za-z_]\w*$/u.test(target)) {
        const word = (format ?? '').replace(/%[sbq]/gu, () => rest.shift() ?? '')
        if (/^[\w./@:+,% -]+$/u.test(word)) values.set(target, word)
      }
      return segment
    }
    if (SHELL_OPENING_STATEMENT.test(statement)) depth += 1
    const before = index ? split.separators[index - 1] : '\n'
    const assignment = depth === 0 && [';', '\n', '&'].includes(before) && !['|', '&'].includes(split.separators[index])
      ? /^(?:export\s+)?([A-Za-z_]\w*)=/u.exec(statement) : null
    if (assignment) {
      const [prefix, name] = assignment
      const read = readShellWord(statement, prefix.length)
      const assigned = text.match(new RegExp(`(?<![\\w$])${name}(?:\\[[^\\]]*\\])?\\+?=`, 'gu')) || []
      const touched = new RegExp(`\\b(?:read|for|select|unset|mapfile|readarray|getopts|declare|local|typeset|let|printf\\s+-v)\\b[^;\\n|&]*\\b${name}\\b`, 'u')
      if (read && !read.expands && read.end === statement.length && /^[\w./@:+,%-]+$/u.test(read.word)
        && assigned.length === 1 && !touched.test(text)) values.set(name, read.word)
    }
    if (depth > 0 && SHELL_CLOSING_STATEMENT.test(statement)) depth -= 1
    return segment
  })
  return values.size ? output.map((segment, index) => segment + (split.separators[index] ?? '')).join('') : text
}

// 能 cd 進去 = 是目錄且有執行(搜尋)權限 —— cd 成功的條件本身(BL-274,M37)。
function isEnterableDirectory(path) {
  try {
    if (!statSync(path).isDirectory()) return false
    accessSync(path, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

// `~` / `~/…` / `$HOME` / `${HOME}` 開頭的字換成家目錄(BL-222 必修 1(c):原本不展開,在 `cd <副本> &&` 之後被當成
// 副本裡的相對路徑,寫 session 專案的指令因此被延後)。其他沒辦法靜態展開的字(`$OLDPWD`、`$X`、反引號、`~-`、`~user`)
// 回 unresolved = true:路徑照字面解析(仍會落在受管範圍的樣子而被擋),但呼叫端不得據此判定「寫入全在副本」。
function expandShellWord(word, home) {
  if (word === '~' || word.startsWith('~/')) return { word: `${home}${word.slice(1)}`, unresolved: false }
  const homeVariable = /^\$(?:HOME(?![A-Za-z0-9_])|\{HOME\})/u.exec(word)
  const expanded = homeVariable ? `${home}${word.slice(homeVariable[0].length)}` : word
  return { word: expanded, unresolved: /[$`]/u.test(expanded) || expanded.startsWith('~') }
}

// 開頭就 `cd <目錄> &&`、而且後面只有 && 與管線串接時,cd 失敗後面整串都不會執行 → 每一段都在那個目錄裡跑,
// 原本的工作目錄不必再算(BL-222:副本的子代理每次都得 `cd <副本> && …`,原本連 session 專案的同名路徑也一起
// 算進目標)。後面有 `;` / `||` / 換行 / 背景 `&`(cd 失敗仍會在原處執行)或目錄寫不定(變數、反引號)→ 回 null,照舊。
// BL-222 必修 1(c):目錄寫成 `-`(cd - = 回上一個目錄)、`-P` 之類選項、`~-` / `~user`(家目錄以外的波浪號)→ 讀不懂
// 實際去哪,回 null(照舊連原本的工作目錄一起算)。
// BL-274(2026-12-06):(a) 開頭先剝掉中性敘述(`emulate sh` 換行、`set -e`、`export X=…`)—— 子代理的指令幾乎都以
// `emulate sh` 開頭,原本 cd 不在第一個字就整個不認,副本裡的 `git show HEAD:x > x` 因此連 session 專案的同名路徑一起算、
// 不延後而被擋(協調者 2026-12-06 實測;同一個寫入走 Edit 照設計延後 → 兩條路判法不一致,M37 同族)。
// (b) 目錄在判定當下確實能 cd 進去 → cd 一定成功,後面接 `;` / 換行也只會在那個目錄跑(cd 失敗才會留在原處)。
function leadingChangeDirectory(text, cwd, home) {
  const body = withoutLeadingNeutralStatements(text)
  const match = /^\s*(?:cd|pushd)\s+(["']?)([^\s"'`$;&|()<>]+)\1[ \t]*(&&|;|\n|$)/u.exec(body)
  if (!match) return null
  const rest = body.slice(match[0].length)
  const directory = match[2]
  if (directory.startsWith('-')) return null
  const expanded = expandShellWord(directory, home)
  if (expanded.unresolved) return null
  const resolved = resolvePath(cwd, expanded.word)
  const onlyAndChain = match[3] === '&&' && !/;|\|\||\n|(?:^|[^&>])&(?![&>])/u.test(rest)
  if (!onlyAndChain && !isEnterableDirectory(resolved)) return null
  return { directory: resolved, rest }
}

// 指令段是不是切換目錄(cd / pushd / popd)。回 null = 不是;{ directory } = 切到哪(可靜態算出);
// { directory: null } = 切到哪讀不懂(`cd -`、`cd ~-`、`cd $X`、popd、pushd 不帶參數:回到 / 換到先前的目錄)。
// 裸 `cd`(不帶參數)= 家目錄。
function directoryChange(segment, home) {
  const match = /^(cd|pushd|popd)(?=\s|$)/u.exec(segment)
  if (!match) return null
  if (match[1] === 'popd') return { directory: null }
  let rest = segment.slice(match[0].length)
  for (;;) {
    rest = rest.replace(/^\s+/u, '')
    if (!/^-[LPe@]+(?=\s|$)/u.test(rest)) break
    rest = rest.replace(/^-[LPe@]+/u, '')
  }
  if (rest.startsWith('--') && /^--(?=\s|$)/u.test(rest)) rest = rest.slice(2).replace(/^\s+/u, '')
  if (!rest) return { directory: match[1] === 'cd' ? home : null }
  const read = readShellWord(rest, 0)
  if (!read || !read.word || read.word.startsWith('-') || /^[+-]\d+$/u.test(read.word)) return { directory: null }
  const expanded = expandShellWord(read.word, home)
  return { directory: expanded.unresolved ? null : expanded.word }
}

// ── BL-274(2026-12-06):直譯器腳本只算「寫檔呼叫的目的地」──────────────────────────────────────────────
// node / python 的腳本(heredoc 主體、-e / -c 參數)常把檔名當資料寫進變更紀錄 / 待辦(BL-274 證據:寫 ds-changes.json 時
// 字串裡有 TreeView 的檔名就被擋)。原本腳本每一行都當 shell 逐字掃,資料裡的 .tsx 全算寫入目標。
// 現在讀腳本裡的寫檔呼叫(fs.writeFileSync / appendFile / createWriteStream / copy / rename / rm …、python open(…,'w') /
// write_text / shutil / os.rename …),目的地能靜態算出(字串字面值、指向字面值的變數、path.join / Path / `/` 組合、
// argv = 指令列的每個參數)就只算那些目的地。讀不懂的回 null → 呼叫端照修前逐字掃:載入非內建模組、eval / exec / Function、
// chdir、寫檔函式被改名或當值傳遞、以計算出的名稱呼叫、vars / __builtins__ / sys.modules、subprocess 跑的不是唯讀指令、
// 目的地是迴圈變數 / 函式參數 / 解構 …(規格核對 M1(e) 補齊)。
// 已知限制(照實):(1) 腳本在執行時才組出路徑(不是字面值)→ 修前的逐字掃也抓不到,與改前相同;(2) 模組是白名單
//(JS_BUILTIN_MODULE / PYTHON_STDLIB_MODULE),白名單內的寫檔呼叫靠清單辨認 —— 清單外、又帶字面受管路徑的寫法,修前逐字掃
// 抓得到、修後漏,這是本次放寬的殘餘風險;已知的(argparse.FileType、process.report、tempfile)已收回,其餘只剩改 metadata /
// 建目錄(mkdir / chmod / utime)或要先經過已辨認的 open 拿 fd 的呼叫。
const HEREDOC_SCRIPT_MARK = /^__HEREDOC_SCRIPT_(\d+)__$/u
const NODE_SAFE_OPTION = /^--(?:input-type=(?:module|commonjs)|no-warnings|no-deprecation|trace-warnings|enable-source-maps|stack-trace-limit=\d+|max-old-space-size=\d+)$/u
const PYTHON_SAFE_OPTION = /^-[uBIEsSOq]+$/u

function interpreterLanguage(word) {
  if (/^node(?:js)?$/u.test(word)) return 'javascript'
  if (/^python(?:3(?:\.\d+)?)?$/u.test(word)) return 'python'
  return null
}

// heredoc 接收者是「從 stdin 讀腳本」的直譯器(`node -`、`node --input-type=module`、`python3 -`、`python3`)→ 語言;
// 接收者帶腳本檔 / -e / -c / -r / -m → 主體是給腳本的資料或另有程式,不是這裡讀得懂的 → null。
function interpreterStdinConsumer(before) {
  const words = shellWords(unwrapShellSegment(before.split(COMMAND_BREAK).pop() || ''))
  if (!words || !words.length) return null
  const language = interpreterLanguage(words[0])
  if (!language) return null
  let stdinScript = false
  for (const word of words.slice(1)) {
    if (word === '-') {
      stdinScript = true
      continue
    }
    if (stdinScript && !word.startsWith('-')) continue
    if (language === 'javascript' ? NODE_SAFE_OPTION.test(word) : PYTHON_SAFE_OPTION.test(word)) continue
    return null
  }
  return language
}

// 直譯器 heredoc 的主體抽出來(主體不是 shell,不能逐行當指令切),原處換成 `__HEREDOC_SCRIPT_<n>__` 一個字。
// 只抽「分隔字加引號、或主體沒有 `$` / 反引號」(否則 shell 會先展開)、結果沒有再接管線的。
function extractInterpreterHeredocs(text) {
  const lines = text.split('\n')
  const kept = []
  const scripts = []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const operators = heredocOperators(line)
    if (operators.length !== 1) {
      kept.push(line)
      continue
    }
    const [operator] = operators
    const stripTabs = operator[1] === '-'
    const delimiter = operator[4]
    let end = index + 1
    while (end < lines.length && (stripTabs ? lines[end].replace(/^\t+/u, '') : lines[end]) !== delimiter) end += 1
    const before = line.slice(0, operator.index)
    const after = line.slice(operator.index + operator[0].length)
    const body = lines.slice(index + 1, end).join('\n')
    const quotedDelimiter = operator[2] === '\\' || operator[3] !== ''
    const language = end < lines.length ? interpreterStdinConsumer(before) : null
    if (!language
      || (!quotedDelimiter && /[$`]/u.test(body))
      || /(?:^|[^|])\|(?!\|)/u.test(after.replace(/\|\|/gu, ''))) {
      kept.push(line)
      continue
    }
    kept.push(`${before} __HEREDOC_SCRIPT_${scripts.length}__ ${after}`)
    scripts.push({ language, body })
    index = end
  }
  return { text: kept.join('\n'), scripts }
}

// 這一段是不是「讀得到腳本內容」的直譯器呼叫:回 { language, script, args };不是或讀不懂 → null。
function interpreterInvocation(segment, scripts) {
  const words = shellWords(segment)
  if (!words || !words.length) return null
  const language = interpreterLanguage(words[0])
  if (!language) return null
  let script = null
  let stdinScript = false
  const args = []
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index]
    const mark = HEREDOC_SCRIPT_MARK.exec(word)
    if (mark && script === null) {
      script = scripts[Number(mark[1])]?.body ?? null
      if (script === null) return null
      continue
    }
    if (script !== null || (stdinScript && !word.startsWith('-'))) {
      // 參數可以帶變數:它只會經 argv 成為目的地,由 addWordTargets 照「沒展開的字」處理
      args.push(word)
      continue
    }
    if (language === 'javascript' ? /^(?:-e|--eval|-p|--print)$/u.test(word) : word === '-c') {
      index += 1
      // 腳本字在單引號外有 `$` / 反引號 → shell 先展開,字面不等於實際執行的程式
      if (index >= words.length || words.expands[index]) return null
      script = words[index]
      continue
    }
    if (word === '-') {
      stdinScript = true
      continue
    }
    if (language === 'javascript' ? NODE_SAFE_OPTION.test(word) : PYTHON_SAFE_OPTION.test(word)) continue
    return null
  }
  return script === null ? null : { language, script, args }
}

const JS_BUILTIN_MODULE = /^(?:node:)?(?:fs|fs\/promises|path|os|crypto|url|util|child_process|assert|readline|zlib|stream|buffer|events|string_decoder|querystring|timers)$/u
const PYTHON_STDLIB_MODULE = new Set([
  'json', 'os', 'sys', 're', 'pathlib', 'shutil', 'subprocess', 'collections', 'itertools', 'functools', 'datetime',
  'textwrap', 'hashlib', 'glob', 'io', 'typing', 'difflib', 'unicodedata', 'math', 'string', 'copy', 'csv', 'fnmatch',
  'time', 'uuid', 'base64', 'dataclasses', 'enum', 'pprint', 'argparse', 'random', 'statistics', 'operator',
  'html', 'codecs',
])
// 寫檔函式只能以「呼叫」出現;改名 / 當值傳遞(`{ writeFileSync: w }`、`const f = fs.writeFileSync`)就追不到 → 讀不懂
const JS_WRITE_FUNCTION_NAMES = 'writeFileSync|appendFileSync|writeFile|appendFile|createWriteStream|copyFileSync|copyFile|cpSync|renameSync|rmSync|unlinkSync|truncateSync|symlinkSync|linkSync|openSync|execSync|execFileSync|spawnSync'

// 一個呼叫的頂層參數(字串 / 樣板 / 括號裡的逗號不算);讀不懂 → null。
function callArguments(code, open) {
  const close = matchingCodeBracket(code, open)
  if (close < 0) return null
  const inner = code.slice(open + 1, close)
  const args = []
  let depth = 0
  let start = 0
  for (let index = 0; index < inner.length; index += 1) {
    const character = inner[index]
    if (character === '"' || character === "'" || character === '`') {
      const end = codeStringEnd(inner, index)
      if (end < 0) return null
      index = end
      continue
    }
    if ('([{'.includes(character)) depth += 1
    else if (')]}'.includes(character)) depth -= 1
    else if (character === ',' && depth === 0) {
      args.push(inner.slice(start, index).trim())
      start = index + 1
    }
  }
  const last = inner.slice(start).trim()
  if (last) args.push(last)
  return args
}

// 字串結尾(含三引號、反斜線跳脫;樣板字串裡的 `${…}` 一起跳過)
function codeStringEnd(code, start) {
  const quote = code[start]
  const triple = quote !== '`' && code.slice(start, start + 3) === quote.repeat(3)
  let index = start + (triple ? 3 : 1)
  while (index < code.length) {
    if (code[index] === '\\') {
      index += 2
      continue
    }
    if (triple ? code.slice(index, index + 3) === quote.repeat(3) : code[index] === quote) return index + (triple ? 2 : 0)
    if (!triple && quote !== '`' && code[index] === '\n') return -1
    index += 1
  }
  return -1
}

function matchingCodeBracket(code, open) {
  let depth = 0
  for (let index = open; index < code.length; index += 1) {
    const character = code[index]
    if (character === '"' || character === "'" || character === '`') {
      const end = codeStringEnd(code, index)
      if (end < 0) return -1
      index = end
      continue
    }
    if ('([{'.includes(character)) depth += 1
    else if (')]}'.includes(character)) {
      depth -= 1
      if (depth === 0) return index
    }
  }
  return -1
}

// 字串字面值的內容;不是單純字面值(樣板裡有 `${`、f-string 裡有 `{`、相鄰串接)→ undefined。
function codeStringLiteral(expression) {
  const match = /^(?:[rRuUbB]{0,2})?(?:'''([\s\S]*)'''|"""([\s\S]*)"""|'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`)$/u
    .exec(expression)
  if (match) return [match[1], match[2], match[3], match[4], match[5]].find((value) => value !== undefined).replaceAll(/\\(.)/gu, '$1')
  const formatted = /^[fF][rR]?(?:'((?:[^'\\{}\n]|\\.)*)'|"((?:[^"\\{}\n]|\\.)*)")$/u.exec(expression)
  if (formatted) return (formatted[1] ?? formatted[2]).replaceAll(/\\(.)/gu, '$1')
  return undefined
}

// 一個運算式可能是哪些路徑(字串);讀不懂 → null。
function resolveCodePath(expression, context, depth = 0) {
  let text = String(expression || '').trim()
  while (text.startsWith('(') && matchingCodeBracket(text, 0) === text.length - 1) text = text.slice(1, -1).trim()
  if (!text || depth > 6) return null
  const literal = codeStringLiteral(text)
  if (literal !== undefined) return [literal]
  if (/^process\.argv\s*\[\s*\d+\s*\]$/u.test(text) || /^sys\.argv\s*\[\s*-?\d+\s*\]$/u.test(text)) return [...context.args]
  const call = /^((?:pathlib\.)?(?:Pure)?Path|path\.(?:join|resolve)|(?:os\.path\.)?join|resolve|String|str)\s*\(/u.exec(text)
  if (call && matchingCodeBracket(text, call[0].length - 1) === text.length - 1) {
    const args = callArguments(text, call[0].length - 1)
    if (!args || !args.length || args.some((arg) => /^\*|=/u.test(arg))) return null
    return combineCodePaths(args.map((arg) => resolveCodePath(arg, context, depth + 1)), '/')
  }
  // 頂層的 `+`(字串串接)與 python Path 的 `/`(含 `//` 以外)
  for (const operator of ['+', '/']) {
    const parts = splitTopLevel(text, operator)
    if (parts && parts.length > 1) {
      return combineCodePaths(parts.map((part) => resolveCodePath(part, context, depth + 1)), operator === '/' ? '/' : '')
    }
  }
  if (/^[A-Za-z_$][\w$]*$/u.test(text)) return resolveCodeIdentifier(text, context, depth)
  return null
}

function combineCodePaths(alternatives, joiner) {
  if (alternatives.some((values) => values === null)) return null
  let combined = ['']
  for (const [index, values] of alternatives.entries()) {
    const next = []
    for (const prefix of combined) {
      for (const value of values) {
        const separator = index === 0 || !joiner || prefix.endsWith('/') ? '' : joiner
        next.push(joiner && value.startsWith('/') ? value : `${prefix}${separator}${value}`)
      }
    }
    combined = next.slice(0, 64)
  }
  return combined
}

function splitTopLevel(text, operator) {
  const parts = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (character === '"' || character === "'" || character === '`') {
      const end = codeStringEnd(text, index)
      if (end < 0) return null
      index = end
      continue
    }
    if ('([{'.includes(character)) depth += 1
    else if (')]}'.includes(character)) depth -= 1
    else if (depth === 0 && character === operator && text[index + 1] !== operator && text[index - 1] !== operator
      && text[index + 1] !== '=') {
      parts.push(text.slice(start, index).trim())
      start = index + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

// 變數:每一處指派都要讀得懂(都只指派字面值 / 可解析的運算式);是迴圈變數 / 函式參數 / 解構 / with-as → 讀不懂。
function resolveCodeIdentifier(name, context, depth) {
  const code = context.code
  const escaped = escapeRegExp(name)
  const binders = context.language === 'python'
    ? [
        new RegExp(`\\bfor\\s+[^:]*\\b${escaped}\\b[^:]*\\bin\\b`, 'u'),
        new RegExp(`\\b(?:def|lambda)\\b[^:]*\\b${escaped}\\b`, 'u'),
        new RegExp(`\\bas\\s+${escaped}\\b`, 'u'),
        new RegExp(`(?:^|[\\n;])\\s*[\\w\\s,]*\\b${escaped}\\b\\s*,[^=\\n]*=(?!=)|(?:^|[\\n;])\\s*[\\w\\s]*,\\s*${escaped}\\b[^=\\n]*=(?!=)`, 'u'),
        new RegExp(`\\b(?:global|nonlocal)\\b[^\\n]*\\b${escaped}\\b`, 'u'),
        new RegExp(`\\b${escaped}\\s*(?:\\+|-|\\*|/|%|\\|)=`, 'u'),
      ]
    : [
        new RegExp(`\\bfor\\s*\\([^)]*\\b${escaped}\\b[^)]*\\b(?:of|in)\\b`, 'u'),
        new RegExp(`\\bfunction\\b[^(]*\\([^)]*\\b${escaped}\\b`, 'u'),
        new RegExp(`\\(([^()]*\\b${escaped}\\b[^()]*)\\)\\s*=>|\\b${escaped}\\s*=>`, 'u'),
        new RegExp(`\\b(?:const|let|var)\\s*[\\[{][^=]*\\b${escaped}\\b[^=]*[\\]}]\\s*=`, 'u'),
        new RegExp(`\\b${escaped}\\s*(?:\\+|-|\\*|/|%|\\?\\?|\\|\\||&&)=`, 'u'),
        new RegExp(`\\b${escaped}\\s*(?:\\+\\+|--)|(?:\\+\\+|--)\\s*${escaped}\\b`, 'u'),
      ]
  if (binders.some((pattern) => pattern.test(code))) return null
  const assignment = context.language === 'python'
    ? new RegExp(`(?:^|[\\n;])[ \\t]*${escaped}[ \\t]*(?::[^=\\n]*)?=(?!=)([^\\n;]*)`, 'gu')
    : new RegExp(`(?:\\b(?:const|let|var)\\s+|(?:^|[\\n;{}(,])\\s*)${escaped}\\s*=(?![=>])([^;\\n]*)`, 'gu')
  const values = []
  let found = false
  for (const match of code.matchAll(assignment)) {
    found = true
    const resolved = resolveCodePath(match[1], context, depth + 1)
    if (resolved === null) return null
    values.push(...resolved)
  }
  return found ? values : null
}

// 子行程跑的指令:字串 / 樣板(`${…}` 換成 X)或 [file, args] 陣列都只認「不寫的指令」(唯讀 git 等);其他 → 讀不懂。
function subprocessCommandIsReadOnly(args) {
  if (!args || !args.length) return false
  const literalText = (expression) => {
    const value = codeStringLiteral(expression)
    if (value !== undefined) return value
    const template = /^`([\s\S]*)`$/u.exec(String(expression || '').trim())
    return template ? template[1].replaceAll(/\$\{[^}]*\}/gu, 'X') : undefined
  }
  const arrayWords = (expression) => {
    const array = /^\[([\s\S]*)\]$/u.exec(String(expression || '').trim())
    if (!array) return undefined
    const items = callArguments(`(${array[1]})`, 0)
    return items ? items.map((item) => literalText(item) ?? 'X') : undefined
  }
  const quote = (word) => (/^[\w./:@=,+-]+$/u.test(word) ? word : `'${word.replaceAll("'", '')}'`)
  const firstWords = arrayWords(args[0])
  if (firstWords) return nonWritingCommandList(firstWords.map(quote).join(' '))
  const head = literalText(args[0])
  if (head === undefined) return false
  const rest = arrayWords(args[1])
  return nonWritingCommandList(rest ? [head, ...rest].map(quote).join(' ') : head)
}

// 字串字面值的內容換成空字串(判「寫檔函式有沒有被當值傳遞」時,資料字串裡的英文字不算)
function withoutCodeStrings(code) {
  let out = ''
  for (let index = 0; index < code.length; index += 1) {
    const character = code[index]
    if (character === '"' || character === "'" || character === '`') {
      const end = codeStringEnd(code, index)
      if (end >= 0) {
        out += '""'
        index = end
        continue
      }
    }
    out += character
  }
  return out
}

function scriptWriteTargets({ language, script, args }) {
  const code = String(script || '')
  const bare = withoutCodeStrings(code)
  const context = { language, code, args }
  const targets = []
  const add = (expression) => {
    const values = expression === undefined ? null : resolveCodePath(expression, context)
    if (values === null) return false
    targets.push(...values)
    return true
  }
  if (language === 'javascript') {
    const modules = [
      ...[...code.matchAll(/\b(?:require|import)\s*\(\s*([^)]*)\)/gu)].map((match) => match[1].trim()),
      ...[...code.matchAll(/^\s*import\b[^;\n]*?\bfrom\s*(['"][^'"\n]+['"])/gmu)].map((match) => match[1]),
      ...[...code.matchAll(/^\s*import\s*(['"][^'"\n]+['"])/gmu)].map((match) => match[1]),
    ]
    if (modules.some((module) => !JS_BUILTIN_MODULE.test(codeStringLiteral(module) ?? ''))) return null
    if (/\beval\s*\(|\bnew\s+Function\b|\bprocess\.chdir\b|\bvm\.|\bfs(?:\.promises)?\s*\[|\bglobalThis\b|\bprocess\.binding\b|\bcreateRequire\b|\bmodule\.require\b|\brequire\b(?!\s*\()/u.test(bare)) return null
    // BL-274 規格核對 M1(e):分析器沒列的寫法一律讀不懂(fail closed)—— Function / constructor / Reflect / Proxy、
    // getBuiltinModule、WriteStream / Writable 建構、以計算出的名稱呼叫(`x['…'](…)`)、with、字串當程式的計時器、
    // process.report / writeHeapSnapshot(帶檔名就寫檔)。
    if (/\bFunction\b|\bconstructor\b|\bReflect\b|\bProxy\b|\bgetBuiltinModule\b|\bmainModule\b|\b_linkedBinding\b|\bdlopen\b|\bWriteStream\b|\bWritable\b|\bFileHandle\b|\bWorker\b|\]\s*\(|\bwith\s*\(|\b(?:setTimeout|setInterval|setImmediate)\s*\(\s*["'`]|\bprocess\s*\.\s*report\b|\bwriteHeapSnapshot\b/u.test(bare)) return null
    // 寫檔函式只能以「呼叫」出現(不改名的解構匯入除外)
    const withoutPlainImports = bare
      .replaceAll(/\b(?:const|let|var)\s*\{[^}:]*\}\s*=\s*(?:require\s*\([^)]*\)|await\s+import\s*\([^)]*\))/gu, ' ')
      .replaceAll(/\bimport\s*\{(?:(?!\bas\b)[^}])*\}\s*from\s*""/gu, ' ')
    if (new RegExp(`\\b(?:${JS_WRITE_FUNCTION_NAMES})\\b(?!\\s*\\()`, 'u').test(withoutPlainImports)) return null
    const fsReferenced = /\bfs\b|\bfsp\b/u.test(bare) || /['"](?:node:)?fs(?:\/promises)?['"]/u.test(code)
    const subprocess = /\bchild_process\b/u.test(code)
    const SUBPROCESS = new Set(['execSync', 'execFileSync', 'spawnSync', 'exec', 'execFile', 'spawn', 'fork'])
    const GENERIC = new Set(['open', 'link', 'symlink', 'cp', 'rm', 'truncate', 'rename', 'unlink', 'writeFile', 'appendFile', 'copyFile'])
    const TO_SECOND = new Set(['copyFileSync', 'copyFile', 'cpSync', 'cp', 'renameSync', 'rename', 'symlinkSync', 'symlink', 'linkSync', 'link'])
    for (const match of bare.matchAll(/\b(writeFileSync|appendFileSync|writeFile|appendFile|createWriteStream|truncateSync|truncate|rmSync|rm|unlinkSync|unlink|rmdirSync|copyFileSync|copyFile|cpSync|cp|renameSync|rename|symlinkSync|symlink|linkSync|link|openSync|open|execSync|execFileSync|spawnSync|exec|execFile|spawn|fork)\s*\(/gu)) {
      const name = match[1]
      if (SUBPROCESS.has(name) && !subprocess && !/Sync$/u.test(name)) continue
      if (GENERIC.has(name) && !fsReferenced) continue
      // bare 與 code 等長以外的位置對不上 → 回原始碼找同一個呼叫(bare 只把字串內容換成 "")
      const located = locateCall(code, bare, match.index, match[0].length)
      if (located < 0) return null
      const callArgs = callArguments(code, located)
      if (!callArgs) return null
      if (SUBPROCESS.has(name)) {
        if (name === 'fork' || !subprocessCommandIsReadOnly(callArgs)) return null
        continue
      }
      if (name === 'openSync' || name === 'open') {
        if (callArgs.length < 2) continue
        const flags = codeStringLiteral(callArgs[1])
        if (flags === undefined) return null
        if (!/[wa+]/u.test(flags)) continue
      }
      if (!add(TO_SECOND.has(name) ? callArgs[1] : callArgs[0])) return null
    }
    return targets
  }
  // python
  for (const match of code.matchAll(/^[ \t]*(?:from\s+([\w.]+)\s+import\s+([^\n]+)|import\s+([^\n]+))/gmu)) {
    if (match[1] !== undefined) {
      const module = match[1].split('.')[0]
      if (!PYTHON_STDLIB_MODULE.has(module)) return null
      if (['os', 'shutil', 'subprocess', 'io', 'codecs', 'builtins'].includes(module)) return null
      if (module === 'pathlib' && !/^\s*\(?\s*(?:Pure)?Path(?:\s*,\s*(?:Pure)?Path)?\s*\)?\s*$/u.test(match[2])) return null
      continue
    }
    for (const item of match[3].split(',')) {
      const [module, alias] = item.trim().split(/\s+as\s+/u)
      if (!PYTHON_STDLIB_MODULE.has(module.split('.')[0])) return null
      if (alias && ['os', 'shutil', 'subprocess', 'io', 'codecs', 'pathlib', 'os.path'].includes(module)) return null
    }
  }
  if (/(?<![.\w])(?:exec|eval|compile|__import__)\s*\(|\bos\.(?:chdir|open|fdopen|popen|exec\w*|spawn\w*|fork|posix_spawn\w*)\b|\bimportlib\b|\bbuiltins\b|\bgetattr\s*\(|\bglobals\s*\(|\blocals\s*\(/u.test(bare)) return null
  // BL-274 規格核對 M1(e):vars / setattr / sys.modules / 雙底線屬性(__builtins__ …,__name__ / __file__ 除外)/
  // methodcaller、argparse.FileType、以計算出的名稱呼叫(`d['…'](…)`)、io 的檔案物件、shutil / Path 沒列進下面的寫法 → 讀不懂
  //(fail closed)。tempfile 不在模組白名單(dir= 可在受管目錄建新檔)。
  if (/\bvars\s*\(|\b(?:set|del)attr\s*\(|\bsys\s*\.\s*modules\b|\b__(?!name__|file__)\w+__|\b(?:methodcaller|attrgetter|FileType)\b|\]\s*\(|\bio\s*\.\s*(?!StringIO\b|BytesIO\b)\w+|\bshutil\s*\.\s*(?!copy\b|copy2\b|copyfile\b|copytree\b|move\b|rmtree\b|copyfileobj\b|which\b)\w+/u.test(bare)) return null
  if (/\b(?:open|write_text|write_bytes)\b(?!\s*\()/u.test(bare)) return null
  const usesPath = /\bPath\b|\bpathlib\b/u.test(bare)
  if (usesPath && /\.(?:copy|copy_into|move|move_into|link_to)\s*\(/u.test(bare)) return null
  for (const match of bare.matchAll(/(\.)?\b(open|write_text|write_bytes|touch|unlink|rename|replace|symlink_to|hardlink_to|rmdir)\s*\(|\bshutil\.(copy|copy2|copyfile|copytree|move|rmtree|copyfileobj)\s*\(|\bos\.(rename|replace|renames|link|symlink|remove|unlink|truncate|rmdir|removedirs|system)\s*\(|\bsubprocess\.(run|call|check_call|check_output|Popen|getoutput|getstatusoutput)\s*\(/gu)) {
    const located = locateCall(code, bare, match.index, match[0].length)
    if (located < 0) return null
    const callArgs = callArguments(code, located)
    if (!callArgs) return null
    const positional = callArgs.filter((arg) => !/^\w+\s*=(?!=)/u.test(arg))
    const keyword = (name) => callArgs.find((arg) => new RegExp(`^${name}\\s*=(?!=)`, 'u').test(arg))?.replace(/^\w+\s*=\s*/u, '')
    if (match[5] !== undefined) {
      if (!subprocessCommandIsReadOnly(positional)) return null
      continue
    }
    if (match[4] !== undefined) {
      if (match[4] === 'system') {
        const command = codeStringLiteral(positional[0] ?? '')
        if (command === undefined || !nonWritingCommandList(command)) return null
        continue
      }
      if (!add(['remove', 'unlink', 'truncate', 'rmdir', 'removedirs'].includes(match[4]) ? positional[0] : positional[1])) return null
      continue
    }
    if (match[3] !== undefined) {
      if (match[3] === 'copyfileobj') continue
      if (!add(match[3] === 'rmtree' ? positional[0] : positional[1])) return null
      continue
    }
    const method = match[2]
    const dotIndex = match[1] ? located - match[0].length + 1 : -1
    const receiver = match[1] ? codeReceiver(code, dotIndex) : null
    if (method === 'open') {
      const pathOpen = receiver !== null && !/^(?:os|io|codecs|gzip|bz2|lzma|tarfile|zipfile|webbrowser)$/u.test(receiver)
      const modeExpression = pathOpen ? (positional[0] ?? keyword('mode')) : (positional[1] ?? keyword('mode'))
      if (modeExpression === undefined) continue
      const mode = codeStringLiteral(modeExpression)
      if (mode === undefined) return null
      if (!/[wax+]/u.test(mode)) continue
      if (!add(pathOpen ? receiver : positional[0])) return null
      continue
    }
    if (receiver === null) {
      // 沒有接收者的 replace / rename(…)= 自訂函式;不是 Path 方法,也不是內建寫檔
      if (['replace', 'rename', 'unlink', 'touch', 'rmdir'].includes(method)) continue
      return null
    }
    if ((method === 'replace' || method === 'rename') && (!usesPath || codeReceiverIsString(receiver, context))) continue
    if (!add(receiver)) return null
    if (['rename', 'replace', 'symlink_to', 'hardlink_to'].includes(method) && !add(positional[0])) return null
  }
  return targets
}

// bare(字串內容已清空)裡找到的呼叫,換回原始碼的 `(` 位置:bare 與 code 在字串以外逐字相同,
// 以「字串以外的字元數」對齊。對不上 → -1。
function locateCall(code, bare, bareIndex, matchLength) {
  const wanted = bare.slice(bareIndex, bareIndex + matchLength)
  let codeIndex = 0
  let barePosition = 0
  while (codeIndex < code.length && barePosition < bareIndex) {
    const character = code[codeIndex]
    if (character === '"' || character === "'" || character === '`') {
      const end = codeStringEnd(code, codeIndex)
      if (end >= 0) {
        codeIndex = end + 1
        barePosition += 2
        continue
      }
    }
    codeIndex += 1
    barePosition += 1
  }
  if (barePosition !== bareIndex || code.slice(codeIndex, codeIndex + matchLength) !== wanted) return -1
  return codeIndex + matchLength - 1
}

// `.method(` 前面的接收者運算式(識別字鏈或 `Path(...)` 之類的呼叫)
function codeReceiver(code, dotIndex) {
  let start = dotIndex
  let index = dotIndex - 1
  while (index >= 0 && /\s/u.test(code[index])) index -= 1
  if (code[index] === ')') {
    let depth = 0
    for (; index >= 0; index -= 1) {
      if (code[index] === ')') depth += 1
      else if (code[index] === '(') {
        depth -= 1
        if (depth === 0) break
      }
    }
    if (index < 0) return ''
    start = index
    index -= 1
  }
  while (index >= 0 && /[\w.]/u.test(code[index])) index -= 1
  return code.slice(index + 1, dotIndex).trim()
}

// `s.replace(a, b)` 的 s 是字串(指派來源是字面值 / .read() / .replace() 鏈 / f-string)→ 是字串方法,不是 Path.replace
function codeReceiverIsString(receiver, context) {
  if (codeStringLiteral(receiver) !== undefined || /\.(?:read|read_text|strip|replace|format|join|decode|lower|upper)\s*\([^()]*\)$/u.test(receiver)) return true
  if (!/^[A-Za-z_]\w*$/u.test(receiver)) return false
  const assignments = [...context.code.matchAll(new RegExp(`(?:^|[\\n;])[ \\t]*${escapeRegExp(receiver)}[ \\t]*=(?!=)([^\\n;]*)`, 'gu'))]
  return assignments.length > 0 && assignments.every((match) => {
    const value = match[1].trim()
    return codeStringLiteral(value) !== undefined || /\.(?:read|read_text|strip|replace|format|join|decode|lower|upper)\s*\(/u.test(value) || /^(?:json\.dumps|str)\s*\(/u.test(value)
  })
}

// BL-1604:`git checkout HEAD -- $(git diff --name-only …)`、`-- $F`、`--pathspec-from-file=清單`、`git restore $(…)`:還原哪些檔由指令、變數或清單決定,
// 字面上沒有受管路徑,原本算出 0 個目標而放行。這裡只認「整個路徑就是展開出來的」;`$D/a.mjs` 這種帶字面檔名的照原本判。
// 不算提交的位置(`--source=$(…)`、`-b x $(…)`、`--detach`);沒有 `--`、只有一個 `$(…)` 或變數時兩種都可能,會產生檔案清單的(FILE_LISTER)才算檔案。
// 回傳:null = 沒有這種路徑;{ bulk } = 有一個算不出是哪些檔 → 呼叫端算整批;{ paths } = 算得出來的字面路徑(檔或目錄),只算這些。
const FILE_LISTER = new RegExp(String.raw`(?:^|[;&|(\n\x60])\s*(?:git\s+(?:-\S+\s+(?:\S+\s+)?)*?(?:diff|ls-files|ls-tree|status(?!\s+(?:-sb?|-b|--short)?\s*(?:-b|-sb|--branch)))\b|(?:ls|find|fd)(?=\s|$)|(?:git\s+grep|[ef]?grep|rg)\s[^;|&\n]*?\s?(?:-[A-Za-z]*[lL]|--files(?:-with(?:out)?-match(?:es)?)?)(?=\s|$))|\s--name-(?:only|status)\b`, 'u')
function restoredPaths(form, { listed, variable, holdsFiles }) {
  if (!/^git(?:\s+-C\s+\S+)?\s+(?:checkout|restore)(?:\s|$)/u.test(form)) return null
  const bulk = { bulk: true, paths: [] }
  const substitutions = commandSubstitutions(form, (index) => `__SUBSTITUTION_${index}__`)
  const words = substitutions && shellWords(substitutions.stripped)
  if (!words) return /\$|`|--pathspec-from-file/u.test(form) ? bulk : null
  const start = words.findIndex((word, index) => index > 0 && (word === 'checkout' || word === 'restore') && words[index - 1] !== '-C')
  const restore = words[start] === 'restore'
  const operands = []
  let afterDashes = false
  let commitOnly = false
  for (let index = start + 1; index < words.length; index += 1) {
    const word = words[index]
    if (!afterDashes && /^--pathspec-from-file(?:=|$)/u.test(word)) return bulk
    if (!afterDashes && word === '--') {
      if (!restore) operands.length = 0
      afterDashes = true
    } else if (!afterDashes && word.startsWith('-')) {
      if (/^(?:-[bB]|--orphan|-d|--detach|-t|--track(?:=.*)?)$/u.test(word)) commitOnly = true
      if (/^(?:-[bBs]|--orphan|--source|--conflict)$/u.test(word)) index += 1
    } else operands.push({ word, expands: words.expands[index] })
  }
  const bodyOf = (word) => substitutions.bodies[/^__SUBSTITUTION_(\d+)__$/u.exec(word)?.[1]]
  if (!afterDashes && !restore) {
    if (commitOnly) return null
    if (operands.length > 1) operands.shift()
    else if (!FILE_LISTER.test(bodyOf(operands[0]?.word) ?? '') && !(operands[0]?.expands && holdsFiles(operands[0].word))) return null
  }
  const lists = operands.flatMap(({ word, expands }) => {
    const body = bodyOf(word)
    if (body !== undefined) return [listed(body)]
    if (!expands || !/^(?:\$(?:\w+|[@*]|\{[^}]*\}))+$/u.test(word)) return []
    const name = /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)(?:\[[@*]\])?\})$/u.exec(word)
    return [name && variable(name[1] ?? name[2])]
  })
  if (!lists.length) return null
  return lists.every(Boolean) ? { bulk: false, paths: lists.flat() } : bulk
}

// ── 算得出是哪些檔:只有「認得、而且一定會跑到」的寫法(2027-01-01 第二次核對後反過來寫)──
// 原本是「看起來算得出來就算,再逐一補例外」,補一次漏一批(source 換掉變數、篩選指令自己讀檔、`done < 清單`、不一定有跑的 cd)。
// 現在認不得的一律回 null → 呼叫端算整批。要多認一種寫法,加進下面的清單,並在測試 22a 補它的反面。
const QUIET = /\s*(?:2>\s*\/dev\/null|2>&1)(?=\s|$)/gu
function plainWords(text) {
  const quiet = text.replace(QUIET, '')
  const words = /[<>]/u.test(quiet) ? null : shellWords(quiet)
  return words && !words.expands.some(Boolean) ? [...words] : null
}
const FILTERS = {
  sort: (rest) => rest.every((word) => /^-[urnVfd]+$/u.test(word)),
  uniq: (rest) => !rest.length,
  head: (rest) => /^(?:-n ?)?-?\d*$/u.test(rest.join(' ')) && rest.every((word) => word.startsWith('-') || rest[0] === '-n'),
  tail: (rest) => FILTERS.head(rest),
  grep: (rest) => rest.filter((word) => !word.startsWith('-')).length === 1 && rest.every((word) => !word.startsWith('-') || /^-[EFGivwx]+$/u.test(word)),
}
const PRODUCERS = {
  git: (rest) => {
    const [subcommand, ...words] = rest[0] === '--no-pager' ? rest.slice(1) : rest
    const dashes = words.indexOf('--')
    const before = dashes < 0 ? words : words.slice(0, dashes)
    const options = before.filter((word) => word.startsWith('-'))
    if (subcommand === 'diff') {
      return dashes >= 0 && options.includes('--name-only') && options.every((word) => /^--(?:name-only|cached|staged|diff-filter=[A-Za-z]+)$/u.test(word)) ? words.slice(dashes + 1) : null
    }
    if (subcommand !== 'ls-files' || !options.every((word) => /^(?:-[cdmo]+|--(?:cached|deleted|modified|others|exclude-standard))$/u.test(word))) return null
    return [...before.filter((word) => !word.startsWith('-')), ...(dashes < 0 ? [] : words.slice(dashes + 1))]
  },
  echo: (rest) => rest,
  printf: ([format, ...rest]) => (/^%s(?:\\n| )$/u.test(format ?? '') ? rest : null),
  // `ls <目錄>` 只印檔名、不印路徑 → 不算
  ls: (rest) => (rest.every((word) => /[*?]|\.\w+$/u.test(word)) ? rest : null),
  find: (rest) => {
    const tests = rest.findIndex((word) => word.startsWith('-'))
    return tests < 0 || /^(?:-(?:name|iname|type|maxdepth|mindepth) \S+ ?)+$/u.test(rest.slice(tests).join(' ')) ? rest.slice(0, tests < 0 ? undefined : tests) : null
  },
}
function literalPathsListed(body) {
  const split = splitShellSegments(body)
  if (!split || split.separators.some((each) => each !== '|')) return null
  const [producer, ...filters] = split.segments.map(plainWords)
  if (!producer?.length || !filters.every((words) => words?.length && Object.hasOwn(FILTERS, words[0]) && FILTERS[words[0]](words.slice(1)))) return null
  return Object.hasOwn(PRODUCERS, producer[0]) ? literalPaths(PRODUCERS[producer[0]](producer.slice(1))) : null
}
// 萬用字元取它前面那一層目錄
function literalPaths(words) {
  if (!words?.length || words.some((word) => !word || /^[-:~]|[$`{}()\\\s]/u.test(word))) return null
  return words.map((word) => (/[*?[]/u.test(word) ? word.slice(0, word.search(/[*?[]/u)).replace(/[^/]*$/u, '') || '.' : word))
}
function wordListPaths(text) {
  const substitutions = commandSubstitutions(text, (index) => `__SUBSTITUTION_${index}__`)
  const words = substitutions && shellWords(substitutions.stripped)
  if (!words?.length || /[<>]/u.test(substitutions.stripped)) return null
  const lists = words.map((word, index) => {
    const body = substitutions.bodies[/^__SUBSTITUTION_(\d+)__$/u.exec(word)?.[1]]
    if (body !== undefined) return literalPathsListed(body)
    return words.expands[index] ? null : literalPaths([word])
  })
  return lists.every(Boolean) ? lists.flat() : null
}

// 不會改到變數、工作目錄、指令意思的指令。其他(source、eval、read、declare、set --、函式、別名、沒見過的字)→ 整則算不出來。
const KEEPS_SHELL_STATE = /^(?:git|echo|ls|cat|grep|rg|sed|awk|head|tail|sort|uniq|wc|test|\[|true|false|:|npm|npx|node|python3?|cp|mv|mkdir|touch|diff|cmp|find|date|sleep|pwd|basename|dirname|tee|jq|gh|curl|exit|printf(?!\s+-v)|set(?:\s+[-+][a-zA-Z]*(?:\s+pipefail)?)+\s*$)(?=\s|$)/u
// 逐段讀整則指令。回傳 null = 有一段認不得;否則 { variable(名字, 段), temporary(目錄的字, 段), places(段) }。
function readShellState(rawSegments, separators) {
  const text = rawSegments.join('\n')
  if (/\$\{\w+:?=|\(\(|\bGIT_[A-Z_]+=|--(?:git-dir|work-tree)\b|(?:^|[\s;])IFS=(?!\S*\s+read\b)/u.test(text)) return null
  const assignments = []
  const loops = []
  const moves = []
  const open = []
  for (const [index, raw] of rawSegments.entries()) {
    let statement = raw.trim()
    for (let keyword; (keyword = /^(do|then|else|elif|if|!)(?=\s|$)/u.exec(statement));) {
      if (keyword[1] === 'if') open.push({ kind: 'if' })
      if (keyword[1] === 'do' && open.at(-1)?.kind !== 'loop') return null
      if (/^(?:then|else|elif)$/u.test(keyword[1]) && open.at(-1)?.kind !== 'if') return null
      statement = statement.slice(keyword[0].length).trim()
    }
    if (!statement || statement.startsWith('#')) continue
    const end = /^(fi|done)(?:\s+(?:2>\s*\/dev\/null|2>&1))*$/u.exec(statement)
    if (end) {
      const block = open.pop()
      if (block?.kind !== (end[1] === 'fi' ? 'if' : 'loop')) return null
      block.end = index
      continue
    }
    const list = /^for\s+([A-Za-z_]\w*)\s+in\b(.*)$/su.exec(statement)
    const fed = /^while\s+(?:IFS=\S*\s+)?read\s+(?:-r\s+)?([A-Za-z_]\w*)$/u.exec(statement)
    if (list || fed) {
      let start = index
      if (fed) while (separators[start - 1] === '|') start -= 1
      if (fed && start === index) return null
      const loop = { kind: 'loop', name: (list ?? fed)[1], source: list ? list[2] : rawSegments.slice(start, index).join('|'), fed: Boolean(fed), start: index }
      open.push(loop)
      loops.push(loop)
      continue
    }
    const assigned = /^(?:export\s+)?([A-Za-z_]\w*)=/u.exec(statement)
    if (assigned) {
      const value = statement.slice(assigned[0].length)
      const array = /^\((.*)\)$/su.exec(value)
      const stripped = commandSubstitutions(value)?.stripped
      const read = array ? null : readShellWord(stripped ?? '', 0)
      if (stripped === undefined || (!array && value && read?.end !== stripped.length)) return null
      assignments.push({ name: assigned[1], index, nested: open.length > 0, source: array ? array[1] : value, literal: read && !read.expands && stripped === value ? read.word : null })
      continue
    }
    if (/^cd\s/u.test(statement)) {
      moves.push({ index, nested: open.length > 0, to: /^cd\s+(\S+)$/u.exec(statement)?.[1] ?? null })
      continue
    }
    if (!KEEPS_SHELL_STATE.test(statement)) return null
  }
  if (open.length) return null
  // 跑到第 at 段時,第 index 段一定已經在同一個 shell 跑過而且成功
  const surelyRan = ({ index, nested }, at) => !nested && index < at && !['|', '&'].includes(separators[index])
    && ([undefined, ';', '\n'].includes(separators[index - 1]) || separators.slice(index - 1, at).every((each) => each === '&&'))
  const valueOf = (name, at) => {
    const all = assignments.filter((each) => each.name === name)
    const around = loops.filter((each) => each.name === name)
    if (around.length + all.length !== 1) return null
    if (around.length) return around[0].start < at && at < around[0].end ? around[0] : null
    return surelyRan(all[0], at) ? all[0] : null
  }
  const temporary = (word, at) => {
    const name = /^["']?\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})["']?$/u.exec(word ?? '')
    const value = name && valueOf(name[1] ?? name[2], at)
    return Boolean(value?.index !== undefined && /^["']?\$\(\s*mktemp\s+(?:-d|--directory)\s*\)["']?$/u.test(value.source))
  }
  return {
    temporary,
    variable: (name, at) => {
      const value = valueOf(name, at)
      if (!value) return null
      if (value.fed) return literalPathsListed(value.source)
      return value.literal ? literalPaths(value.literal.split(/\s+/u).filter(Boolean)) : wordListPaths(value.source)
    },
    // 這一段在哪裡跑:'here' = 前面沒有換過目錄,或換去哪讀得出來;'temporary' = 剛建的暫存目錄;null = 不知道
    place: (at) => {
      const before = moves.filter((each) => each.index < at)
      if (before.every((each) => each.to && !/^["']?(?:-|~)|[$`]/u.test(each.to))) return 'here'
      const [move] = before
      const exits = separators[move.index] === '||' && /^\s*exit(?:\s+\d+)?\s*$/u.test(rawSegments[move.index + 1] ?? '') && move.index + 1 < at
      return before.length === 1 && temporary(move.to, move.index) && (exits ? surelyRan({ ...move }, move.index + 1) : surelyRan(move, at) && separators[move.index] !== '||') ? 'temporary' : null
    },
  }
}
// 變數的值是不是列檔指令給的(迴圈清單、`F=$(git diff …)`、管線餵的 read、再轉一手的變數)。這裡只決定「算不算檔案」,寧可算。
function variableHoldsFiles(word, rawSegments, separators, seen = new Set()) {
  const name = /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)(?:\[[@*]\])?\})$/u.exec(word)
  const variable = name?.[1] ?? name?.[2]
  if (!variable || seen.has(variable)) return false
  seen.add(variable)
  const given = new RegExp(`(?<![\\w$])${variable}(?:\\[[^\\]]*\\])?\\+?=|\\bfor\\s+${variable}\\s+in\\b|\\b(?:read|mapfile|readarray)\\b[^;\\n|&]*\\b${variable}\\b`, 'u')
  return rawSegments.some((raw, index) => {
    if (!given.test(raw)) return false
    if (/\bread\b/u.test(raw) && rawSegments.slice(index).some((each) => /^\s*done\b[^<]*</u.test(each) && FILE_LISTER.test(each))) return true
    let start = index
    while (separators[start - 1] === '|') start -= 1
    const source = rawSegments.slice(start, index + 1).join('|')
    return FILE_LISTER.test(source) || [...source.matchAll(/\$(?:[A-Za-z_]\w*|\{[A-Za-z_]\w*(?:\[[@*]\])?\})/gu)].some(([each]) => variableHoldsFiles(each, rawSegments, separators, seen))
  })
}

export function bashCommandWriteTargets(command, cwd, options = {}) {
  return bashCommandWriteAnalysis(command, cwd, options).targets
}

// 給 scripts/run-provider-hook.mjs 判副本延後用:除了寫入目標,另回 uncertain —— 有沒有「實際寫到哪讀不懂」的地方
//(沒展開的字落在受管範圍的樣子、切換目錄讀不懂)。uncertain = true 時不得判定「寫入全在副本」(BL-222 必修 1(c):
// 判不出真正寫入目的地的指令一律照修前擋)。
// BL-1268:變數指派不在最外層開頭(`true && F=x.tsx && sed -i … $F`、if / 迴圈 / 函式裡、同名指派兩次)時,值不一定準,原本就不代、於是漏看。
// 這裡把看得到的字面值代進去再判一次,只把多出來的目標加上 —— 兩次取聯集,只會多擋、不會少擋
export function bashCommandWriteAnalysis(command, cwd, options = {}) {
  const exact = analyzeWrites(command, cwd, options, false)
  const guessed = analyzeWrites(command, cwd, options, true)
  const unquoted = plainDollarQuotes(String(command || ''))
  const respelled = unquoted === String(command || '') ? [] : [analyzeWrites(unquoted, cwd, options, false), analyzeWrites(unquoted, cwd, options, true)]
  const all = [exact, guessed, ...respelled].filter(Boolean)
  return { targets: [...new Set(all.flatMap((each) => each.targets))], uncertain: all.some((each) => each.uncertain) }
}

// BL-1604:`> src/$'index.ts'`、`$"…"`、`s\162c` 這種拆開檔名的引號,逐字切時拼不回檔名而漏擋。換成一般引號的同一個字再判一次,跟原判定取聯集(只多擋)。
// 換不成的(內容有單引號、換行或控制字 —— 不會是受管檔名)原樣留著。
const ANSI_C_ESCAPE = /\\(?:x([0-9a-f]{1,2})|u([0-9a-f]{1,4})|U([0-9a-f]{1,8})|([0-7]{1,3})|([\s\S]))/giu
function plainDollarQuotes(text) {
  let plain = ''
  let quote = null
  for (let index = 0; index < text.length;) {
    const character = text[index]
    if (quote !== "'" && character === '\\') {
      plain += text.slice(index, index + 2)
      index += 2
      continue
    }
    if (!quote && character === '$' && text[index + 1] === '"') {
      index += 1
      continue
    }
    const ansi = !quote && character === '$' && /^\$'((?:[^'\\]|\\[\s\S])*)'/u.exec(text.slice(index))
    if (ansi) {
      const decoded = ansi[1].replace(ANSI_C_ESCAPE, (whole, hex, short, long, octal, other) => {
        const code = hex ?? short ?? long
        if (code) return Number.parseInt(code, 16) <= 0x10ffff ? String.fromCodePoint(Number.parseInt(code, 16)) : whole
        if (octal) return String.fromCharCode(Number.parseInt(octal, 8) & 255)
        return '\\"?'.includes(other) ? other : other === "'" ? "'" : '\n'
      })
      plain += /['\p{Cc}]/u.test(decoded) ? ansi[0] : `'${decoded}'`
      index += ansi[0].length
      continue
    }
    if (quote ? character === quote : character === "'" || character === '"') quote = quote ? null : character
    plain += character
    index += 1
  }
  return plain
}

function analyzeWrites(command, cwd, { isDirectory = isExistingDirectory }, anywhere) {
  const extracted = extractInterpreterHeredocs(withoutInertHeredocBodies(String(command || '')))
  let text = inlineLiteralAssignments(extracted.text)
  if (anywhere) {
    const guessed = inlineLiteralAssignments(extracted.text, { anywhere })
    if (guessed === text || guessed === extracted.text) return null
    text = guessed
  }
  const scripts = extracted.scripts
  const home = process.env.HOME || '/'
  const originalDirectory = typeof cwd === 'string' && cwd.startsWith('/') ? cwd : process.cwd()
  const workingDirectories = [originalDirectory]
  let uncertain = false
  const leading = leadingChangeDirectory(text, workingDirectories[0], home)
  if (leading) {
    workingDirectories[0] = leading.directory
    text = leading.rest
  }
  const targets = new Set()
  // 一個字 → 每個可能的工作目錄下的路徑;沒展開的字解析出受管路徑 → uncertain
  const addWordTargets = (word, directories) => {
    const expanded = expandShellWord(word, home)
    for (const current of directories) {
      const target = resolvePath(current, expanded.word)
      if (expanded.unresolved && isGovernedApprovalTarget(target)) uncertain = true
      targets.add(target)
    }
  }
  // BL-274:只在引號 / 指令替換 / 註解外面切段;讀不懂(引號沒收尾)→ 退回逐字切、每段都當不可靠(修前判法)
  const rawSplit = splitShellSegments(text)
  const split = rawSplit ? flattenShellCommandStrings(rawSplit) : null
  const reliable = split !== null
  let rawSegments
  let separators
  if (split) {
    rawSegments = split.segments
    separators = split.separators
  } else {
    const parts = text.split(/(&&|\|\||;|\||\n)/u)
    rawSegments = parts.filter((_, index) => index % 2 === 0)
    separators = parts.filter((_, index) => index % 2 === 1)
  }
  // 註解段(頂層 `#` 開頭)不執行任何東西;只有切段可靠時才認得出它是註解
  const segments = rawSegments.map((raw) => (reliable && raw.trim().startsWith('#') ? '' : unwrapShellSegment(raw)))
  // xargs 那段看它跑的指令(xargsRunsNonWriting);其餘照 nonWritingSegment
  const isXargsSegment = (index) => /^xargs(?:\s|$)/u.test(unwrapShellSegment(rawSegments[index], SHELL_WRAPPER_PATTERNS_KEEP_XARGS))
  // `while read f`(本體全唯讀的那幾個,下面算出來)這一段只讀 stdin、設變數 → 不寫
  const readOnlyWhileHeaders = new Set()
  // BL-870:`grep -rl … --include='*.stories.tsx' | xargs sed -i …` 這種管線只會改列出來的那幾個檔,而列出來的全是範例 / 測試檔
  // → 兩段都不寫受管檔。只認「列檔 | xargs sed」剛好兩段;多一段或讀不懂 → 照舊算。
  const exemptFilePipelines = new Set()
  for (let index = 0; reliable && !changesCommandLookup(text, segments) && index + 1 < rawSegments.length; index += 1) {
    if (separators[index] !== '|' || separators[index - 1] === '|' || separators[index + 1] === '|') continue
    if (listsOnlyExemptFiles(rawSegments[index]) && xargsSedEditsListedOnly(rawSegments[index + 1])) {
      exemptFilePipelines.add(index).add(index + 1)
    }
  }
  // 其他段有一段不是唯讀指令或切換目錄 → 不知道 grep / sed 還是不是原來那支 → 整則照舊算
  if (!segments.every((segment, index) => !segment || exemptFilePipelines.has(index) || CHANGES_DIRECTORY_ONLY.test(segment.trim())
    || (!mayAssignWhileExpanding(rawSegments[index], segment) && (isXargsSegment(index) ? xargsRunsNonWriting(rawSegments[index]) : nonWritingSegment(segment))))) exemptFilePipelines.clear()
  const segmentNonWriting = (index) => {
    if (!segments[index] || readOnlyWhileHeaders.has(index) || exemptFilePipelines.has(index)) return true
    return isXargsSegment(index) ? xargsRunsNonWriting(rawSegments[index]) : nonWritingSegment(segments[index])
  }
  // 同一條管線(`a | b | c`)只要有一段不是「不寫」的指令(`echo … | sh`),整條管線照舊逐字掃
  let pipelineAllNonWriting = []
  const markPipelines = () => {
    pipelineAllNonWriting = new Array(rawSegments.length).fill(false)
    for (let start = 0; start < rawSegments.length;) {
      let end = start
      while (end < rawSegments.length - 1 && separators[end] === '|') end += 1
      let allNonWriting = reliable
      for (let index = start; allNonWriting && index <= end; index += 1) allNonWriting = segmentNonWriting(index)
      for (let index = start; index <= end; index += 1) pipelineAllNonWriting[index] = allNonWriting
      start = end + 1
    }
  }
  markPipelines()
  // 配對的 done 在哪一段;找不到 → -1
  const loopEnd = (index) => {
    for (let cursor = index + 1, depth = 1; cursor < segments.length; cursor += 1) {
      const raw = rawSegments[cursor].trim()
      // 巢狀迴圈:while / until 開頭的段被剝成條件本身,深度要看原字串
      if (/^(?:for|while|until|select)\s/u.test(segments[cursor]) || /^(?:do\s+)?(?:while|until)\s/u.test(raw)) depth += 1
      if (/^done(?:\s|$)/u.test(raw.replace(/^(?:do\s+)?/u, '')) && --depth === 0) return cursor
    }
    return -1
  }
  // 迴圈本體(header 下一段到配對的 done)每一段都是「不寫」的管線、寫入目的地讀得懂且不會是清單裡的檔 → true。
  // 找不到配對的 done、本體有讀不懂的段 → false(照舊算)。for 清單與 while read 的來源共用這一個判法。
  const loopBodyIsReadOnly = (index, names) => {
    const end = loopEnd(index)
    if (end < 0) return false
    const body = rawSegments.slice(index + 1, end + 1).join('\n')
    // 重導目的地照原字串(引號、反斜線都還在)判:用到迴圈變數或判不出 → 可能寫清單裡的檔(mayWriteLoopItem)
    const redirectsStayOff = (segment) => {
      const operands = redirectOperands(segment, { raw: true })
      return operands !== null && !operands.some((operand) => mayWriteLoopItem(operand, names, body))
    }
    for (let cursor = index + 1; cursor < end; cursor += 1) {
      const raw = rawSegments[cursor].trim()
      const segment = segments[cursor]
      // 內層迴圈的 `done > 檔` 照樣要判(原本整段跳過,`done > "$f"x` 漏看)
      if (!segment || /^do$/u.test(raw) || /^for\s/u.test(segment)) continue
      if (!pipelineAllNonWriting[cursor]) {
        // 本體裡讀得懂的直譯器腳本:寫檔目的地都算得出來、而且沒有一個帶展開(去掉引號後分不出是不是迴圈變數)→ 不會寫清單裡的檔
        const invocation = reliable ? interpreterInvocation(segment, scripts) : null
        const written = invocation ? scriptWriteTargets(invocation) : null
        if (written === null || written.some((path) => /[$`]/u.test(path))) return false
      }
      if (!redirectsStayOff(segment)) return false
    }
    // `done > 檔`:重導目的地照一般規則另算(done 這段本身會被逐段判);只要它不會是清單裡的檔
    return redirectsStayOff(segments[end])
  }
  // 一個寫入目的地(原字串)可能是迴圈清單裡的檔 → true。逐個 `$` 看:迴圈變數(`"$f"x`、`$f''x`、`$f\x`、`${f%.tsx}`)、
  // 指令替換 / 反引號、間接 `${!x}`、`${#f}`、`$_` / `$1` / `$@` 這類特殊參數、或本體裡出現過這個名字的變數
  //(`printf -v g … "$f"` 再 `> "$g"`、`read g`、`g=…`)→ true;只用到本體沒碰過的一般變數(`> "$TMPDIR/out"`)才 false。
  // 規格核對 2026-12-16 必修 1 第二輪:原本對去掉引號的字比 `\$f(?![A-Za-z0-9_])`,`"$f"x` 去引號成 `$fx` 對不上、清單裡的受管檔被改掉;
  // 改成只要判不出就算(fail-closed),語料 190,974 條的影響數字見 BL-274 2026-12-16 evidence。
  const mayWriteLoopItem = (operand, names, body) => {
    if (/`|\$\(/u.test(operand)) return true
    for (const match of operand.matchAll(/\$/gu)) {
      const reference = /^\$\{?([A-Za-z_][A-Za-z0-9_]*)/u.exec(operand.slice(match.index))
      if (!reference || reference[1] === '_' || names.includes(reference[1])) return true
      if (new RegExp(`(?<![$A-Za-z0-9_{])${reference[1]}(?![A-Za-z0-9_])`, 'u').test(body)) return true
    }
    return false
  }
  // `read` 後面的字 → 讀入變數的名字;讀不懂(帶展開、陣列、怪字)→ null。
  const readVariableNames = (text) => {
    const words = shellWords(text)
    if (!words || words.expands.some(Boolean)) return null
    const names = []
    for (let cursor = 0; cursor < words.length; cursor += 1) {
      const word = words[cursor]
      if (/^-[A-Za-z]*a/u.test(word)) return null // -a 陣列:本體用 ${陣列[0]} 引用,下面的變數判法認不出來
      if (/^-[A-Za-z]*[dinNptu]$/u.test(word)) cursor += 1 // 帶值的選項(-d 分隔 / -u fd / -p 提示 / -n 字數 …)
      else if (/^-/u.test(word)) continue
      else if (/^[A-Za-z_][A-Za-z0-9_]*$/u.test(word)) names.push(word)
      else return null
    }
    return names.length ? names : ['REPLY']
  }
  // while read 迴圈(`… | while read f; do …; done`、`while read -r f; do …; done < 清單`)的讀入變數;不是 → null。
  // 只認 `while read` 開頭,與下面的觸發字同一形狀:`while IFS= read` 原本就不算餵給別的指令(漏擋方向,不在本項擴;
  // 擴了會讓語料 18 條本體多半唯讀、卻判不出的迴圈多出目標,數字見 BL-274 2026-12-15 evidence)。
  const whileReadVariables = (index) => {
    const header = /^\s*while\s+read\b(.*)$/u.exec(rawSegments[index])
    return header ? readVariableNames(header[1]) : null
  }
  // for 清單裡的指令替換全是「不寫」的指令(`for f in $(ls "$OUT")`)→ true;沒有指令替換也是 true;讀不懂 → false。
  const loopListOnlyReads = (segment) => {
    const substitutions = commandSubstitutions(segment)
    return Boolean(substitutions) && substitutions.bodies.every(nonWritingCommandList)
  }
  // BL-870:清單的指令替換全是 `seq <數字 / 變數>…` → 清單是數字,不是檔名:迴圈只是重複幾次,沒有把列出的檔交給誰。
  // 本體照一般規則逐段判(寫到哪就算哪),不讓整條指令每一段的 `.` 都變成整批寫入。
  // `seq -f '…'` 的輸出可以是路徑 → 不算;清單裡另有字面字也不影響(下面 loopVariables 照算)。
  // 本體裡會寫檔的段若用到迴圈變數、陣列、指令替換、讀入的變數,寫到哪就跟著第幾次變(`"${files[$i]}"`)→ 照舊算。
  const loopOnlyCounts = (index) => {
    const substitutions = commandSubstitutions(segments[index])
    if (!substitutions?.bodies.length || !substitutions.bodies.every((body) => (
      /^\s*seq(?:\s+-w)?(?:\s+(?:-?\d+|"?\$(?:\w+|\{\w+\})"?)){1,3}\s*$/u.test(body)
    ))) return false
    const name = /^for\s+(\w+)/u.exec(segments[index])[1]
    const follows = new RegExp(`\\$\\(|\`|\\$\\{[^}]*[[!@*:]|\\$[@*]|\\$\\{?${name}\\b|\\b(?:read|mapfile|readarray|eval)\\b`, 'u')
    const end = loopEnd(index)
    return end > 0 && rawSegments.slice(index + 1, end).every((raw, offset) => pipelineAllNonWriting[index + 1 + offset] || !follows.test(raw))
  }
  // for 迴圈:清單裡的字只有在迴圈本體可能把它寫掉時才算目標(BL-274)。本體 = loopBodyIsReadOnly → 清單只是被讀的檔名。
  // 清單裡的指令替換會寫 / 讀不懂、找不到配對的 done、結果又餵給別的指令 → 照舊算。
  const loopListIsReadOnly = (index) => {
    const header = /^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\b/u.exec(segments[index])
    if (!header || !reliable || resultsFeedAnotherCommand || !loopListOnlyReads(segments[index])) return false
    return loopBodyIsReadOnly(index, [header[1]])
  }
  // 列檔結果餵給另一個指令(xargs / while read / find -exec·-ok / `for x in $(…)`)→ 每段的目錄參數都可能被寫。
  // BL-274 / BL-234:`-ok` 要是獨立的字 —— 原本 `echo ff-ok` 的「-ok 」也命中,整串的 `git fetch <另一份複本>` 被當成整批寫入。
  // BL-274(2026-12-15):接手的指令不寫(xargs 跑唯讀指令、while read 的本體全是唯讀)→ 不算餵給會寫的指令。每一處 xargs / while read
  // 都要在某一段的開頭被認出來而且唯讀;出現在別處(引號裡、指令替換裡、`grep -n xargs`)或讀不懂 → 照舊算(fail-closed)。
  // BL-796(2026-12-22):剩下的同族兩種也照同一個判法 —— find -exec 跑唯讀指令(findExecRunsNonWriting)、`for x in $(…)` 的清單
  // 與本體都唯讀。原本指令尾端一個 `for f in $(ls "$OUT"); do tail -1 …` 就讓整條每一段的 `.` 都算整批寫入(合回點唯讀檢查被擋的那一則)。
  const WHILE_READ = /\bwhile\s+read\b/gu
  const xargsFeedsWriter = /\bxargs\b/u.test(text) && !(reliable && rawSegments.every((raw, index) => (
    !segments[index] || !/\bxargs\b/u.test(raw) || exemptFilePipelines.has(index) || (isXargsSegment(index) && xargsRunsNonWriting(raw))
  )))
  const whileHeaders = reliable ? rawSegments.flatMap((_, index) => (whileReadVariables(index) ? [index] : [])) : []
  // 本體判讀用第一輪的管線判定(header 自己還算會寫;巢狀的 while read 因此讓外層照舊算);判完再重標一次管線
  for (const index of whileHeaders) if (loopBodyIsReadOnly(index, whileReadVariables(index))) readOnlyWhileHeaders.add(index)
  if (readOnlyWhileHeaders.size) markPipelines()
  const whileReadCount = (text.match(WHILE_READ) || []).length
  const whileFeedsWriter = whileReadCount > 0
    && !(reliable && whileReadCount === whileHeaders.length && whileHeaders.every((index) => readOnlyWhileHeaders.has(index)))
  const findFeedsWriter = FIND_EXEC_ACTION.test(text)
    && !(reliable && rawSegments.every((raw, index) => !segments[index] || !FIND_EXEC_ACTION.test(raw) || findExecRunsNonWriting(segments[index])))
  const FOR_SUBSTITUTION = /\bfor\s+([A-Za-z_]\w*)\s+in\b[^;\n]*(?:\$\(|`)/gu
  const forSubstitutionCount = (text.match(FOR_SUBSTITUTION) || []).length
  const forHeaders = segments.flatMap((segment, index) => (new RegExp(`^${FOR_SUBSTITUTION.source}`, 'u').test(segment) ? [index] : []))
  const forFeedsWriter = forSubstitutionCount > 0
    && !(reliable && forSubstitutionCount === forHeaders.length && forHeaders.every((index) => loopOnlyCounts(index) || (
      loopListOnlyReads(segments[index]) && loopBodyIsReadOnly(index, [/^for\s+(\w+)/u.exec(segments[index])[1]])
    )))
  const resultsFeedAnotherCommand = xargsFeedsWriter || whileFeedsWriter || findFeedsWriter || forFeedsWriter
  // BL-229(2026-12-22):重導目的地由迴圈變數決定(`for f in $(git diff --name-only …); do git show ":2:$f" > "$f"; done`、
  // `… | while IFS= read -r f; do … > "./$f"`、`> "$PWD/$f"`、`> <某個目錄>/$f`)—— 寫到哪由清單決定,字面上沒有任何受管路徑,原本算出
  // 0 個目標而放行。形狀 = [讀得出來的目錄/]<迴圈變數>[受管副檔名]:清單讀不出來 → 那個目錄底下的受管根目錄都算目標(fail closed);
  // 清單是字面字 → 逐個字代進去。結尾是別的副檔名(`> "$f.log"`)不算;目錄自己帶著算不出來的變數(`> "$OUT/$f"`、OUT 由指令替換指派)
  // 或變數是在迴圈外由指令替換指派的(`f=$(…); … > "$f"`)仍看不到(已知漏擋,寫在 hook 檔頭)。
  // 變數 → 清單的字(字面);null = 清單讀不出來(指令替換、萬用字元、read)。同名用在兩個迴圈 → 合起來算,有一個讀不出來就是讀不出來。
  const loopVariables = new Map()
  const noteLoopVariable = (name, words) => {
    const known = loopVariables.has(name) ? loopVariables.get(name) : []
    loopVariables.set(name, known && words ? [...known, ...words] : null)
  }
  for (const [index, segment] of segments.entries()) {
    const list = /^for\s+([A-Za-z_]\w*)\s+in\b(.*)$/su.exec(segment || '')
    const words = list ? shellWords(list[2]) : null
    if (list) noteLoopVariable(list[1], words && !words.expands.some(Boolean) && !words.some((word) => /[*?[\]{}$`]/u.test(word)) ? words : null)
    const read = /^\s*while\s+(?:[A-Za-z_]\w*=\S*\s+)*read\b(.*)$/su.exec(rawSegments[index] || '')
    for (const name of (read && readVariableNames(read[1])) || []) noteLoopVariable(name, null)
  }
  if (loopVariables.size) {
    for (const segment of segments) {
      for (const operand of (segment && redirectOperands(segment)) || []) {
        const shape = /^((?:\$PWD\/|\$\{PWD\}\/|\$HOME\/|\$\{HOME\}\/)?[^$`]*)\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})(.*)$/su.exec(operand)
        const variable = shape?.[2] || shape?.[3]
        if (!shape || !loopVariables.has(variable) || (shape[4] && !SHELL_GOVERNED_EXTENSION.test(shape[4]))) continue
        const before = expandShellWord(shape[1].replace(/^\$(?:PWD|\{PWD\})\//u, './'), home)
        const directory = before.word.slice(0, before.word.lastIndexOf('/') + 1)
        if (before.unresolved || /[*?]/u.test(directory) || (before.word && !directory)) continue
        for (const current of workingDirectories) {
          const words = loopVariables.get(variable)
          if (!words) for (const target of governedTargetsUnderDirectory(resolvePath(current, directory || '.'), isDirectory)) targets.add(target)
          for (const word of words || []) {
            const target = `${before.word}${word}${shape[4]}`
            if (SHELL_GOVERNED_EXTENSION.test(target)) targets.add(resolvePath(current, target))
          }
        }
      }
    }
  }
  // `bash -c '…'` 拆開後看不出哪一段在哪個 shell 跑 → 算不出來
  let state
  const shellState = () => (state === undefined ? state = reliable && rawSegments.length === rawSplit.segments.length && rawSegments.every((raw, index) => raw === rawSplit.segments[index]) ? readShellState(rawSegments, separators) : null : state)
  for (const [segmentIndex, segment] of segments.entries()) {
    if (!segment) continue
    const change = directoryChange(segment, home)
    if (change) {
      if (change.directory === null) {
        // 回到 / 換到先前的目錄(cd - / popd / cd ~-)或寫不定:原本的工作目錄可能又生效 → 補回來;不得判「全在副本」
        uncertain = true
        if (!workingDirectories.includes(originalDirectory)) workingDirectories.push(originalDirectory)
        continue
      }
      const added = workingDirectories.map((current) => resolvePath(current, change.directory))
      if (workingDirectories.length < SHELL_MAX_WORKING_DIRECTORIES) workingDirectories.push(...added)
      continue
    }
    if (loopListIsReadOnly(segmentIndex)) continue
    if (!resultsFeedAnotherCommand && pipelineAllNonWriting[segmentIndex]) {
      const operands = redirectOperands(segment)
      if (operands) {
        for (const operand of operands) {
          if (!SHELL_GOVERNED_EXTENSION.test(operand)) continue
          addWordTargets(operand, workingDirectories)
        }
        continue
      }
      // 讀不懂重導(引號沒收尾、ANSI-C 引號)→ 落到下面整段掃描(修前判法)
    }
    // `git diff --output=<檔> -- <src>`:只寫 --output 指的那個檔,後面的路徑是要看的內容(BL-229)
    const gitOutput = /^git\s.*?(\s--output(?:=|\s+)([\w./@:+,%-]+))(?=\s|$)/u.exec(segment)
    if (gitOutput && reliable && !resultsFeedAnotherCommand && nonWritingSegment(segment.replace(gitOutput[1], ''))) {
      const operands = redirectOperands(segment)
      if (operands) {
        for (const operand of [...operands, gitOutput[2]]) {
          if (SHELL_GOVERNED_EXTENSION.test(operand)) addWordTargets(operand, workingDirectories)
        }
        continue
      }
    }
    const segmentDirectories = [...workingDirectories]
    // `git -C <目錄>` 的目錄寫不定(`$X`、`~-`)→ 這段解析出的受管目標都不確定
    let segmentUnresolved = false
    const addSegmentTarget = (target) => {
      if (segmentUnresolved && isGovernedApprovalTarget(target)) uncertain = true
      targets.add(target)
    }
    // BL-274:讀得懂腳本內容的直譯器(heredoc 主體、-e / -c)只算寫檔呼叫的目的地與這一段自己的重導
    let scriptText = ''
    if (reliable && !resultsFeedAnotherCommand) {
      const invocation = interpreterInvocation(segment, scripts)
      if (invocation) {
        const operands = redirectOperands(segment)
        const written = operands === null ? null : scriptWriteTargets(invocation)
        if (written !== null) {
          for (const operand of operands) {
            if (SHELL_GOVERNED_EXTENSION.test(operand)) addWordTargets(operand, workingDirectories)
          }
          for (const path of written) {
            const leaf = path.replace(/\/+$/u, '').split('/').pop() || ''
            if (SHELL_GOVERNED_EXTENSION.test(path)) addWordTargets(path, workingDirectories)
            else if (!leaf.includes('.') || path.endsWith('/')) {
              for (const current of workingDirectories) {
                for (const target of governedTargetsUnderDirectory(resolvePath(current, path), isDirectory)) addSegmentTarget(target)
              }
            }
          }
          continue
        }
        scriptText = invocation.script
      }
    }
    // 抽出來但讀不懂的 heredoc 腳本:照修前把主體逐字掃
    for (const mark of segment.matchAll(/__HEREDOC_SCRIPT_(\d+)__/gu)) scriptText += `\n${scripts[Number(mark[1])]?.body ?? ''}`
    const gitForm = gitSubcommandForm(segment)
    const gitDirectory = /^git\s+-C\s+(\S+)/u.exec(gitForm)
    if (gitDirectory) {
      const expanded = expandShellWord(gitDirectory[1].replace(/^["']|["']$/gu, ''), home)
      if (expanded.unresolved) segmentUnresolved = true
      for (const current of workingDirectories) segmentDirectories.push(resolvePath(current, expanded.word))
    }
    const gitWrites = PATCH_SEGMENT.test(gitForm) ? [gitForm] : wrappedGitWrites(rawSegments[segmentIndex])
    for (const form of gitWrites) {
      const inside = /^git\s+-C\s+(\S+)/u.exec(form)
      const directories = inside && form !== gitForm ? [...segmentDirectories, ...workingDirectories.map((current) => resolvePath(current, expandShellWord(inside[1], home).word))] : segmentDirectories
      if (STASH_RESTORE.test(form)) {
        for (const target of stashRestoreTargets(form, directories, rawSegments.slice(0, segmentIndex).join('\n'), isDirectory)) addSegmentTarget(target)
        continue
      }
      const rewritten = (path) => rawSegments.slice(0, segmentIndex).some((raw, index) => {
        const names = (words) => (words ?? []).some((word) => workingDirectories.some((current) => resolvePath(current, expandShellWord(word, home).word) === path))
        return segments[index] && names(segmentNonWriting(index) ? redirectOperands(segments[index]) : shellWords(segments[index]) ?? segments[index].split(/[\s'"<>=]+/u))
      })
      for (const target of patchApplyTargets(form, directories, text, isDirectory, rewritten)) addSegmentTarget(target)
    }
    const word = segment.split(/\s/u, 1)[0]
    const restoreRoots = gitDirectory && !segmentUnresolved ? segmentDirectories.slice(workingDirectories.length) : segmentDirectories
    const restored = restoredPaths(gitForm, {
      listed: literalPathsListed,
      variable: (name) => shellState()?.variable(name, segmentIndex),
      holdsFiles: (word) => variableHoldsFiles(word, rawSegments, separators)
        || Boolean(shellState()?.place(segmentIndex) && shellState().variable(word.replace(/[${}]|\[[@*]\]/gu, ''), segmentIndex)),
    })
    const place = restored && shellState()?.place(segmentIndex)
    if (restored && !(gitDirectory ? shellState()?.temporary(gitDirectory[1], segmentIndex) : place === 'temporary')) {
      if (!place || (gitDirectory && segmentUnresolved)) restored.bulk = true
      for (const current of restoreRoots) {
        for (const path of restored.bulk ? ['.'] : restored.paths) {
          const target = resolvePath(current, path)
          if (isGovernedApprovalTarget(target)) addSegmentTarget(target)
          else for (const inside of governedTargetsUnderDirectory(target, isDirectory)) addSegmentTarget(inside)
        }
      }
    }
    let directoryArguments = resultsFeedAnotherCommand
      || SHELL_BULK_WRITER_WORDS.has(word)
      || /^git(?:\s+-C\s+\S+)?\s+(?:checkout|restore|ls-files)(?:\s|$)/u.test(gitForm)
    if (word === 'find' && findNamesExcludeGoverned(segment)) directoryArguments = false
    if (SHELL_COPY_WORDS.has(word) && !resultsFeedAnotherCommand) {
      const writtenDirectories = copyWrittenDirectories(segment, segmentDirectories, isDirectory, home)
      if (writtenDirectories) {
        // 只讀的來源不是寫入目標(BL-764,2026-12-22:把元件檔複製到暫存區被當成寫那個元件檔):寫到的就是上面算出的每一個目的地,
        // 目的地是檔名就算那個檔。帶指令替換的段讀不全 → 照舊逐字掃。
        const destinationsOnly = !/\$\(|`/u.test(segment)
        for (const { directory, source } of writtenDirectories) {
          if (destinationsOnly && SHELL_GOVERNED_EXTENSION.test(directory) && !isDirectory(directory)) {
            addSegmentTarget(directory)
            continue
          }
          for (const target of governedTargetsUnderDirectory(directory, isDirectory, source)) addSegmentTarget(target)
        }
        directoryArguments = false
        const redirected = destinationsOnly ? redirectOperands(segment) : null
        if (redirected) {
          for (const operand of redirected) {
            if (SHELL_GOVERNED_EXTENSION.test(operand)) addWordTargets(operand, segmentDirectories)
          }
          continue
        }
      }
    }
    // 引號把一個檔名拆成兩截(`"$D/button".tsx`)時,逐字切看不到整個字 → 另外照 shell 的斷字補看(BL-1268)
    const joined = (reliable && shellWords(segment) || []).filter((word) => SHELL_GOVERNED_EXTENSION.test(word) && !/[\s'"`(),<>=\\]/u.test(word))
    for (const token of [...`${segment}\n${scriptText}`.split(/[\s'"`(),<>=\\]+/u), ...joined]) {
      if (!token) continue
      if (SHELL_GOVERNED_EXTENSION.test(token)) {
        const expanded = expandShellWord(token, home)
        for (const current of segmentDirectories) {
          const target = resolvePath(current, expanded.word)
          if (expanded.unresolved && isGovernedApprovalTarget(target)) uncertain = true
          addSegmentTarget(target)
        }
        continue
      }
      if (!directoryArguments) continue
      const directoryWord = expandShellWord(token, home)
      if (/^-|[$*?{}~]/u.test(directoryWord.word)) continue
      const leaf = directoryWord.word.split('/').pop() || ''
      if (!(token === '.' || token === '..' || token.endsWith('/') || !leaf.includes('.'))) continue
      for (const current of segmentDirectories) {
        for (const target of governedTargetsUnderDirectory(resolvePath(current, directoryWord.word), isDirectory)) {
          addSegmentTarget(target)
        }
      }
    }
  }
  return { targets: [...targets], uncertain }
}

// 命令列入口:兩邊都取實際路徑再比。import.meta.url 是實際路徑,argv[1] 是呼叫時給的路徑 —— 經過符號連結呼叫
// (例:暫存區 work → mp1/target)兩邊不等,舊寫法 `import.meta.url === pathToFileURL(argv[1]).href` 會靜默
// 不輸出、結束碼 0(2026-11-20 實測;test_stop_self_audit.sh Test 120 經符號連結呼叫的對照格)。
function invokedAsCli() {
  if (!process.argv[1]) return false
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
  } catch {
    return false
  }
}

if (invokedAsCli()) {
  if (process.argv.includes('--human-only-scopes')) {
    process.stdout.write(`${JSON.stringify({ humanOnlyScopes: humanOnlyAuthorityScopes() })}\n`)
    process.exit(0)
  }
  const transcriptPath = argument('--transcript')
  const target = argument('--target')
  const readHookInput = process.argv.includes('--hook-input-stdin')
  const operationOnly = process.argv.includes('--operation-only')
  if (process.argv.includes('--governed-target')) {
    // 印出單一路徑是否為本閘的受管目標:hook 對 Edit / Write 的檔案路徑問這一支;hook 測試 §18n 也用
    process.stdout.write(`${governedWriteTargets([argument('--governed-target') || '']).length > 0}\n`)
    process.exit(0)
  }
  if (process.argv.includes('--bash-write-targets')) {
    // 輸出:每行一個可能被寫到的絕對路徑(可能是空的);hook input 讀不了 → exit 3,由 hook 以完整性錯誤處理
    let targets
    try {
      const hookInput = JSON.parse(readFileSync(0, 'utf8'))
      const command = String(hookInput?.tool_input?.command || '')
      targets = governedWriteTargets(bashCommandWriteTargets(command, hookInput?.cwd), { command })
    } catch (error) {
      process.stderr.write(`bash write target extraction failed:${error?.message || 'unknown'}\n`)
      process.exit(3)
    }
    process.stdout.write(targets.length ? `${targets.join('\n')}\n` : '')
    process.exit(0)
  }
  let evidence
  try {
    if (!target) throw new Error('missing --target')
    let hookInput = null
    if (readHookInput) {
      hookInput = JSON.parse(readFileSync(0, 'utf8'))
      if (!hookInput || typeof hookInput !== 'object' || Array.isArray(hookInput)) {
        throw new Error('hook input is invalid')
      }
    }
    if (operationOnly) {
      if (!hookInput) throw new Error('operation-only classification requires --hook-input-stdin')
      const operationText = toolOperations([], hookInput, target)
      evidence = commentOnlyOperation(hookInput, target)
        ? commentOnlyEvidence(target, { operationText })
        : {
          schemaVersion: 1,
          kind: 'latest-user-design-authorization',
          ...classifyOperationAuthorization({ target, operationText }),
        }
    } else {
      if (!transcriptPath) throw new Error('missing --transcript')
      evidence = authorizationEvidence(transcriptPath, { target, hookInput })
    }
  } catch (error) {
    evidence = {
      schemaVersion: 1,
      kind: 'latest-user-design-authorization',
      decision: 'blocked',
      reasonCode: 'TRANSCRIPT_UNAVAILABLE_OR_INVALID',
      decisionDomain: 'unknown',
      target: target ? normalizeTarget(target) : null,
      targetBinding: null,
      latestUserMessageSha256: null,
      decisionMessageSha256: null,
      operationEvidenceSha256: null,
      error: error.message,
    }
  }
  process.stdout.write(`${JSON.stringify(evidence)}\n`)
  process.exit(evidence.decision === 'approved' ? 0 : 2)
}
