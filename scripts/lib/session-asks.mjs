#!/usr/bin/env node
/**
 * 使用者對任何一台說的每一則,都要對到待辦並追到收尾(BL-839)。
 * 多台同時工作時,使用者可能直接對某一台說話;那一台的對話紀錄不在合回的那台,合回工具原本只收一句「不在本機」的理由。
 *
 *   node scripts/lib/session-asks.mjs --out=<user-asks.json> [--session=<編號 8 碼>] [--transcript=<對話紀錄.jsonl>] [--comments=<留言檔.md>]
 *     在那一台跑:列出使用者親手送的每一則,寫成清點檔。重跑保留已補的欄位(舊的清點格式也讀得進來);
 *     舊檔有、這次讀不到的列照留並標 unread,點名第幾則。還有要補或要確認的 → exit 1。
 *     沒給 --session / --transcript:取這台最近有動靜的那一份。印出還沒對到待辦的是第幾則;人只補這幾則。
 *     --comments:使用者也會在成品頁、決策頁上留言,那些字不在對話紀錄裡。讀到留言的那一台(通常是協調者)逐字存進私人資料夾的留言檔,
 *     每一則 = 一行「## <送出時間>」標題(前後可以有別的字),底下第一段「> 」引用 = 逐字原話;清點時帶上,每一則就是一列(comment = 來源:留言),照樣要對到待辦、進總帳。
 *   node scripts/lib/session-asks.mjs --before-asking=<BL-###,…> <清點檔…>
 *     把題目交給使用者之前跑:題目對到的待辦,清點裡使用者已經說過話(不是純問句)→ 指名那幾則並停(exit 1)。
 *     清點不完整也停:有一則沒對到待辦(短句與「可以」也算)、紀錄在這台而檔案少一則。別台的檔印出清點到幾點,出題前先請它重跑。
 *     那一句真的沒答到這一題,才在那一則寫 stillAsk(為什麼)。決策頁由 user-review-page.mjs --page --asks= 走同一支判定。
 *   node scripts/lib/session-asks.mjs --ledger=<總帳.md> <名稱>=<清點檔> …
 *     收尾總帳:每一則 → 待辦 → 做完 / 誰在做 / 等使用者 / 已回答 → 證據;對不上的列在最前面,也印出來(exit 1)。含原話,只放私人資料夾。
 *     有問句的那一則對到待辦,不算回過他:另列「有問句,還沒回他」(exit 1)。整則都是問句 → 回了標 answered: true;
 *     問句夾著要求或答覆 → 寫 replied(什麼時候、在哪裡回的),不標 answered:標了,--before-asking 就看不到他那一則裡的答覆。
 *   node scripts/lib/session-asks.mjs --selftest
 *
 * @gate-contract
 *   保證: manifest.sessions 有兩台以上時,紀錄不在合回這台的每一台都附清點檔(sessions[].asks),檔裡每一則都對到正本真的有的待辦、
 *         或標了「問句已回答」;送出了卻沒進到對話的每一則都寫了怎麼補看到。紀錄就在這台的,直接從紀錄量漏接的訊息(有沒有登記由
 *         merge-point 的 sessionPromptProblems 逐則比,不重複判)。只有一台工作 → 整段略過。
 *   紅: 沒附檔、形狀不對、檔案是別台的、一則沒對到也沒標、寫的待辦不存在、送出了卻沒進到對話 → 各自紅;
 *       訊息只印台、第幾則、時間與待辦編號,**不印原話**(合回紀錄會進公開 repo)。
 *       --before-asking:題目在清點裡已有答覆 → 紅,印台、第幾則、時間(判的是題目的待辦編號,不讀回覆用字);
 *       --ledger:沒對到待辦、沒有狀態、做完卻沒證據、有問句卻沒標 answered 或 replied → 逐列列出並紅。
 *   綠: 全部對到,或只有一台;題目沒人答過、只反問過、或寫了 stillAsk。純確認詞(「繼續」「可以」)不用對。
 *   對照組: --selftest 每一種壞法各造一份必紅、正常的一份必綠;約 1 秒,不開瀏覽器。
 *   不涵蓋: 沒對到這一題的待辦編號、卻其實答了它的那一句(對錯編號要人看);沒有問號、也沒有「嗎 / 麼 / 呢」的問句(「哪幾項還沒做完」);留言有沒有全部存進留言檔(工具讀不到成品頁,靠讀留言的那一台);清點檔是不是真的從那一台的紀錄產出(合回這台讀不到別台的紀錄);待辦做完了沒(只印出還沒收尾的,紅不紅由待辦正本與發版檢查判)。
 *
 * 「誰說的」的判定只有一份:scripts/lib/user-prompt-quotes.mjs(排除通知、別台轉來的、代理、壓縮摘要)。這裡只多讀排隊紀錄
 *(queue-operation 的 enqueue):送出的時間,以及送出後有沒有進到對話。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import { isDirectRun } from './direct-run.mjs'
import { QUOTE_MIN_CHARS, findSessionTranscripts, humanPromptsOfTranscript, isAcknowledgementOnly, quoteKey, transcriptRoots } from './user-prompt-quotes.mjs'
import { loadConsentPolicy, userVoiceOfPrompt } from './release-consent-language.mjs'
import { hasAnswerClause, hasQuestionClause } from './user-verbatim.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const ASKS_SCHEMA_PATH = 'scripts/schemas/user-asks.schema.json'

const textOf = (content) => (typeof content === 'string' ? content
  : Array.isArray(content) && !content.some((b) => b?.type === 'tool_result') ? content.filter((b) => b?.type === 'text').map((b) => b.text).join('\n') : '')

/** 進到對話的一則:排隊的那段字是不是它。整則或完整一行相等(幾則排隊的可能併成一則);夠長的才認「含這段字」——「可以」會是很多則的一部分(QUOTE_MIN_CHARS 同一條理由)。 */
const arrivalOf = (raw) => {
  const whole = quoteKey(raw)
  const parts = new Set([whole, ...raw.split('\n').map(quoteKey)])
  return (key) => parts.has(key) || (key.length >= QUOTE_MIN_CHARS && whole.includes(key))
}

/**
 * 一份對話紀錄裡使用者親手送的每一則 → [{ sentAt, at, quote }](照送出時間;at null = 送出了卻沒進到對話)。純函式。
 * 進到對話 = 排隊那一筆之後,有任何一則送進對話的訊息就是它(開場派工以別的來源記進紀錄,也算進到了,但不算使用者說的)。
 * 送出時間 = 排隊那一筆的時間;一筆只配一則,同一段字排了幾次拿最近的一次;沒排隊的就是進到對話的時間。
 * 先後照檔案裡的順序,不比時間:AI 忙時送的,進到對話那一筆的時間常比排隊那一筆早 1–3 毫秒(2026-12-24 一份紀錄量到 253 則裡 79 則)。
 */
export function asksOfTranscript(text) {
  const policy = loadConsentPolicy()
  const rows = []
  const queued = []
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue
    let entry
    try { entry = JSON.parse(line) } catch { continue }
    if (entry.isSidechain || entry.isCompactSummary) continue
    if (entry.type === 'queue-operation' && entry.operation === 'enqueue') {
      const said = userVoiceOfPrompt(textOf(entry.content), policy)
      if (said) queued.push({ at: entry.timestamp ?? '', quote: said, key: quoteKey(said) })
      continue
    }
    const raw = entry.type === 'user' ? textOf(entry.message?.content) : entry.type === 'attachment' && entry.attachment?.type === 'queued_command' ? textOf(entry.attachment.prompt) : ''
    if (raw) {
      const isIt = arrivalOf(raw)
      for (const q of queued) if (isIt(q.key)) q.arrived = true
    }
    for (const p of humanPromptsOfTranscript(line, policy)) {
      if (p.kind !== 'user') continue
      const isIt = arrivalOf(p.text)
      const mine = new Map(queued.filter((q) => !q.used && isIt(q.key)).map((q) => [q.key, q]))
      for (const q of mine.values()) q.used = true
      rows.push({ sentAt: [...mine.values()].map((q) => q.at).sort().at(-1) ?? p.at, at: p.at, quote: p.text })
    }
  }
  for (const q of queued) if (!q.arrived) rows.push({ sentAt: q.at, at: null, quote: q.quote })
  return rows.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
}

/** 留言檔 → 跟對話同一種列,多一個 comment(來源)。標題底下沒有引用原話就丟錯:漏抄不是沒說過。 */
export function asksOfComments(text, name) {
  return String(text).split(/^## /m).slice(1).map((block, i) => {
    const [head, ...body] = block.split('\n')
    const sentAt = /\d{4}-\d\d-\d\dT[\d:.]+Z/.exec(head)?.[0]
    const start = body.findIndex((l) => l.startsWith('>'))
    const rest = start < 0 ? [] : body.slice(start)
    const end = rest.findIndex((l) => !l.startsWith('>'))
    const quote = (end < 0 ? rest : rest.slice(0, end)).map((l) => l.replace(/^> ?/, '')).join('\n').trim()
    if (!sentAt || !quote) throw new Error(`${name} 第 ${i + 1} 則留言沒有${sentAt ? '「> 」引用的原話' : '送出時間(標題寫 ## 2026-01-01T00:00:00Z)'}`)
    return { sentAt, at: sentAt, quote, comment: `${name} 第 ${i + 1} 則` }
  })
}

/** 一段字裡的待辦編號:BL-###、<包名>:BL-NEW-<n>、別的 repo 的編號(例 UP-78)。 */
const BACKLOG_IDS = /(?<![\w-])(?:[\w-]+:BL-NEW-\d+|[A-Z]{2,6}-\d+)/g
const elsewhere = (id) => !/BL-/.test(id)

const sameSecond = (a, b) => Boolean(a && b) && String(a).slice(0, 19) === String(b).slice(0, 19)
/**
 * 已補過的欄位搬到新清點(同一則 = 同一段字 + 同一秒;時間對不到才只看字)。old 可以是舊格式(backlog 字串、state: 'answered')。
 * 舊檔有、這次讀不到的列照留,標 unread: true 要人確認 —— 換了一份紀錄、容器重開時,默默拿掉就是漏掉使用者說過的話。
 */
export function carryOver(rows, old) {
  const olds = (Array.isArray(old) ? old : old?.asks ?? []).filter((o) => o && typeof o.quote === 'string')
  const used = new Set()
  const fill = (row, hit) => {
    const ids = [...new Set([hit.backlog ?? []].flat().flatMap((id) => String(id).match(BACKLOG_IDS) ?? []))]
    const kept = Object.fromEntries(['stillAsk', 'replied', 'owner', 'evidence'].filter((k) => typeof hit[k] === 'string' && hit[k].trim()).map((k) => [k, hit[k]]))
    return { ...row, ...(ids.length ? { backlog: ids } : {}), ...(hit.answered === true || hit.state === 'answered' ? { answered: true } : {}), ...(['done', 'doing', 'waiting-owner'].includes(hit.state) ? { state: hit.state } : {}), ...kept, ...(row.at === null && hit.caughtUp ? { caughtUp: hit.caughtUp } : {}) }
  }
  const fresh = rows.map((row) => {
    const same = olds.filter((o) => !used.has(o) && quoteKey(o.quote) === quoteKey(row.quote) && Boolean(o.comment) === Boolean(row.comment))
    const hit = same.find((o) => sameSecond(o.sentAt, row.sentAt) || sameSecond(o.at, row.at)) ?? (same.length === 1 ? same[0] : null)
    if (!hit) return row
    used.add(hit)
    return fill(row, hit)
  })
  const left = olds.filter((o) => !used.has(o)).map((o) => ({ ...fill({ sentAt: o.sentAt ?? o.at ?? '時間不明(舊檔沒寫)', at: o.at ?? null, quote: o.quote }, o), ...(o.comment ? { comment: o.comment } : { unread: typeof o.unread === 'string' ? o.unread : true }) }))
  return [...fresh, ...left].sort((a, b) => a.sentAt.localeCompare(b.sentAt))
}

/** 整則只是要它接著做的詞:沒有新要求,不用對待辦。謝謝那一類照 isAcknowledgementOnly。 */
const GO_ON = new Set(['繼續', '請繼續', '收到', '了解', '嗯'])
/** 同意的詞:沒有新要求,但可能正是某一題的答覆 —— 出題前要看它答的是哪一題。 */
const ASSENT = new Set(['好', '好的', '可以', 'ok', '對', '是', '同意'])
const bare = (quote) => quoteKey(quote).toLowerCase().replace(/[\p{P}\p{S}]/gu, '')
const asksNothing = (quote) => isAcknowledgementOnly(quote) || GO_ON.has(bare(quote)) || ASSENT.has(bare(quote))
/** 還沒對到的那幾則(從 1 起)。只有純確認詞不用對;「改成 8px」這種短句有內容,照樣要對。 */
const unmapped = (asks) => asks.map((a, i) => [a, i + 1]).filter(([a]) => !a.backlog?.length && a.answered !== true && !asksNothing(a.quote)).map(([, n]) => n)

const CLOSED = new Set(['done', 'dropped'])
let validator
function askFileShapeProblems(raw) {
  validator ??= new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(join(ROOT, ASKS_SCHEMA_PATH), 'utf8')))
  return validator(raw) ? [] : validator.errors.slice(0, 5).map((e) => `清點檔 ${e.instancePath || '(最上層)'} ${e.keyword === 'additionalProperties' ? `不認得的欄位「${e.params.additionalProperty}」` : e.message}—— 形狀見 ${ASKS_SCHEMA_PATH},重跑 scripts/lib/session-asks.mjs --out=<同一個檔> 會轉成現行格式`)
}
/**
 * 一份清點檔的問題(空 = 過)。訊息不含原話。
 * statusOf(id) → 那個待辦編號的狀態;不存在回 null(含這次合回剛取號的 <包名>:BL-NEW-<n>)。
 */
export function askFileProblems(raw, { session, statusOf }) {
  const shape = askFileShapeProblems(raw)
  if (shape.length) return shape
  const problems = []
  if (!raw.session.toLowerCase().startsWith(session)) problems.push(`附的清點檔是 ${raw.session.slice(0, 8)} 那一台的,不是這一台`)
  for (const n of unmapped(raw.asks)) problems.push(`使用者第 ${n} 則(${raw.asks[n - 1].sentAt})沒對到待辦、也沒標「問句已回答」—— 補 backlog 或 answered: true`)
  raw.asks.forEach((a, i) => {
    for (const id of a.backlog ?? []) if (!elsewhere(id) && !statusOf(id)) problems.push(`使用者第 ${i + 1} 則(${a.sentAt})寫的 ${id} 不在待辦正本、也不是這次合回的新項`)
    if (a.unread === true) problems.push(`使用者第 ${i + 1} 則(${a.sentAt})在舊清點檔裡、那一台的紀錄這次讀不到 —— 確認後把 unread 改成一句怎麼確認的;不是使用者說的就刪掉整列`)
    if (a.at === null && !a.caughtUp) problems.push(`使用者第 ${i + 1} 則(${a.sentAt})送出了卻沒進到那一台的對話 —— 那一台重跑清點;還是沒進到就照做,並寫 caughtUp(什麼時候、怎麼補看到)`)
  })
  return problems
}

/**
 * manifest.sessions 一起判。sessions = ['<編號>' | { session, quotesUnverified?, asks? }];asks = 相對 manifestDir 的路徑。
 * 只有一台 → 整段略過。回 { problems, logs };訊息只有台、則數、時間與待辦編號。
 */
export function sessionAsksProblems(sessions, { manifestDir, statusOf, transcripts = [], roots = transcriptRoots() }) {
  if (sessions.length < 2) return { problems: [], logs: [] }
  const problems = []
  const logs = []
  for (const entry of sessions) {
    const id = (typeof entry === 'string' ? entry : entry.session).slice(0, 8).toLowerCase()
    const files = [...new Set([...findSessionTranscripts([id], roots), ...transcripts.filter((f) => basename(f).toLowerCase().startsWith(id))])]
    if (!entry.asks) {
      if (!files.length) {
        problems.push(`session ${id}:多台一起工作,這一台的對話紀錄不在這裡,要附它自己的清點檔 —— 在那一台跑 node scripts/lib/session-asks.mjs --out=user-asks.json,manifest.sessions 這一列寫 asks: "<路徑>"`)
        continue
      }
      const missing = files.flatMap((f) => asksOfTranscript(readFileSync(f, 'utf8'))).filter((a) => a.at === null)
      for (const a of missing) problems.push(`session ${id}:使用者 ${a.sentAt} 送出了一則,卻沒進到對話 —— 用 session-asks.mjs 產清點檔、照做並寫 caughtUp,再把檔案寫進這一列的 asks`)
      logs.push(`session ${id}:紀錄在這台,送出卻沒進到對話的 ${missing.length} 則`)
      continue
    }
    let raw
    try { raw = JSON.parse(readFileSync(resolve(manifestDir, entry.asks), 'utf8')) } catch { problems.push(`session ${id}:讀不到清點檔 ${basename(entry.asks)} —— 讀不到不是都對到了`); continue }
    const found = askFileProblems(raw, { session: id, statusOf })
    // 紀錄也在這台:檔案要跟紀錄一樣多,漏產的那幾則不能靠檔案蓋過去
    if (files.length && Array.isArray(raw.asks)) {
      for (const at of missingFromFile(raw, files)) found.push(`清點檔少了使用者 ${at} 那一則 —— 重跑清點`)
    }
    problems.push(...found.map((p) => `session ${id}:${p}`))
    if (Array.isArray(raw.asks)) {
      const ids = [...new Set(raw.asks.flatMap((a) => a?.backlog ?? []))]
      const open = ids.filter((item) => !elsewhere(item) && !CLOSED.has(statusOf(item)))
      logs.push(`session ${id}:使用者 ${raw.asks.length} 則,對到待辦 ${raw.asks.filter((a) => a?.backlog?.length).length} 則(${ids.join('、') || '無'};還沒收尾:${open.join('、') || '無'})、問句已回答 ${raw.asks.filter((a) => a?.answered).length} 則(第 ${raw.asks.flatMap((a, i) => (a?.answered ? [i + 1] : [])).join('、') || '無'} 則,看一眼是不是真的只是問句)`)
    }
  }
  return { problems, logs }
}

/**
 * 題目交給使用者之前:ids 裡的每一題,清點有沒有使用者說過、而且不是純問句的話 → 一則一句(空 = 可以問)。
 * files = [{ name, asks }]。送出了還沒進到對話的也算 —— 漏看答案再問一次正是這樣發生的。
 */
export function alreadyAnswered(ids, files) {
  return ids.flatMap((id) => files.flatMap(({ name, asks }) => asks.flatMap((a, i) => (
    a.backlog?.includes(id) && a.answered !== true && !a.stillAsk && hasAnswerClause(a.quote)
      ? [`${id}:使用者已經對「${name}」說過(第 ${i + 1} 則,${a.sentAt}${a.at === null ? ',還沒進到對話' : ''})—— 照那一句做,不再問;那一句真的沒答到這一題,在那一則寫 stillAsk(為什麼)`] : []))))
}

/** 紀錄就在這台的:清點檔少了哪幾則(檔案產生之後又說的、漏產的)→ 各台送出時間。紀錄不在這台 → 空(比不到,由 generatedAt 給人看)。 */
function missingFromFile(raw, files) {
  // 一則對一則:同一句話(「可以」「照你建議」)再說一次是新的一則。先對同一秒的,剩下的才只看字
  const left = raw.asks.filter((a) => !a?.comment) // 留言不在對話紀錄裡,不能拿去抵對話的一則
  const take = (match) => { const i = left.findIndex(match); if (i >= 0) left.splice(i, 1); return i >= 0 }
  return files.flatMap((f) => asksOfTranscript(readFileSync(f, 'utf8')))
    .filter((a) => !take((o) => quoteKey(o?.quote) === quoteKey(a.quote) && sameSecond(o.sentAt, a.sentAt)))
    .filter((a) => !take((o) => quoteKey(o?.quote) === quoteKey(a.quote)))
    .map((a) => a.sentAt)
}

/**
 * 可不可以把這幾題拿去問(空 = 可以)。除了「已經答過」,清點本身不完整也停:有一則沒對到待辦又沒標已回答
 *(「可以」「改成 8px」都可能就是答覆),或紀錄在這台、檔案卻少一則(過期)。
 */
export function beforeAskingProblems(ids, files, { roots = transcriptRoots() } = {}) {
  return [...alreadyAnswered(ids, files), ...files.flatMap(({ name, session, asks }) => [
    ...asks.flatMap((a, i) => (!a.backlog?.length && a.answered !== true && (!asksNothing(a.quote) || ASSENT.has(bare(a.quote)))
      ? [`「${name}」第 ${i + 1} 則(${a.sentAt})還不知道答的是哪一題 —— 補 backlog 或 answered: true 再出題`] : [])),
    ...missingFromFile({ asks }, findSessionTranscripts([session.slice(0, 8)], roots)).map((at) => `「${name}」的清點檔過期:少了使用者 ${at} 那一則 —— 重跑清點再出題`),
  ])]
}

/** 讀清點檔;讀不到或形狀不對就丟錯(沒讀到不是沒說過)。 */
export function readAskFiles(paths) {
  return paths.map((arg) => {
    const [, label, path] = /^(?:([^=/]+)=)?(.+)$/.exec(arg)
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    const shape = askFileShapeProblems(raw)
    if (shape.length) throw new Error(`${path}:${shape[0]}`)
    return { name: label ?? raw.session.slice(0, 8), session: raw.session, generatedAt: raw.generatedAt, asks: raw.asks }
  })
}

const cell = (text) => String(text ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()
/** 收尾總帳 → { md, problems }。problems 不含原話。 */
export function ledgerOf(files, statusOf) {
  const problems = []
  const unanswered = []
  const wide = new Map()
  const count = { 做完: 0, 進行中: 0, 等使用者: 0, 已回答: 0, 確認詞: 0, 對不上: 0 }
  const sections = files.map(({ name, asks }) => {
    const rows = asks.map((a, i) => {
      const at = `${name} 第 ${i + 1} 則(${a.sentAt})`
      const ids = a.backlog ?? []
      const local = ids.filter((id) => !elsewhere(id))
      const open = local.filter((id) => !CLOSED.has(statusOf(id)))
      const needsNothing = a.answered || asksNothing(a.quote)
      if (a.unread === true) problems.push(`${at}:這次紀錄讀不到,還沒人確認`)
      for (const id of local) if (!statusOf(id)) problems.push(`${at}:${id} 不在待辦正本`)
      if (!ids.length && !needsNothing) problems.push(`${at}:沒對到待辦`)
      const kind = a.answered ? '已回答'
        : a.state === 'waiting-owner' ? '等使用者'
          : a.state === 'done' || (!a.state && ids.length && ids.length === local.length && !open.length) ? '做完'
            : a.state === 'doing' || open.length ? '進行中'
              : needsNothing ? '確認詞' : '對不上'
      if (kind === '對不上') problems.push(`${at}:沒有狀態`)
      if (kind === '做完' && !a.evidence && (open.length || !local.length)) problems.push(`${at}:寫做完,沒有證據`)
      if (kind === '做完') for (const id of open) wide.set(id, (wide.get(id) ?? 0) + 1)
      if ((kind === '做完' || kind === '進行中') && !a.replied && hasQuestionClause(a.quote)) unanswered.push(`${at}:有問句,對到 ${ids.join('、')},還沒標 answered 或 replied`)
      count[kind] += 1
      return `| ${a.sentAt.slice(5, 16).replace('T', ' ')} | ${a.comment ? '(留言)' : ''}${cell(a.quote)} | ${ids.map((id) => (open.includes(id) ? `${id}(未收尾)` : id)).join('、') || '—'} | ${kind === '進行中' ? `進行中:${cell(a.owner ?? name)}` : kind} | ${cell(a.evidence)} |`
    })
    return `## ${name}(${asks.length} 則)\n\n${rows.length ? `| 時間(UTC) | 原話 | 待辦 | 狀態 | 證據 |\n|---|---|---|---|---|\n${rows.join('\n')}` : '使用者沒有直接說話。'}`
  })
  const notes = [...wide].map(([id, n]) => `${id}:${n} 則寫做完,待辦正本還沒收尾`)
  const list = (title, lines) => `## ${title}\n\n${lines.length ? lines.map((l) => `- ${l}`).join('\n') : '沒有。'}`
  return { problems: [...problems, ...unanswered], notes, md: `# 使用者要求總帳\n\n由 scripts/lib/session-asks.mjs --ledger 產生,不手改。含原話,只放私人資料夾。\n合計:${Object.entries(count).map(([k, n]) => `${k} ${n}`).join('、')}\n\n${list('對不上的', problems)}\n\n${list('有問句,還沒回他', unanswered)}\n\n${list('這一則做完、待辦還沒收尾', notes)}\n\n${sections.join('\n\n')}\n` }
}

function latestTranscript(roots) {
  const files = []
  for (const root of roots) {
    let projects = []
    try { projects = readdirSync(root) } catch { continue }
    for (const p of projects) {
      try { for (const n of readdirSync(join(root, p))) if (/^[0-9a-f]{8}-.*\.jsonl$/i.test(n)) files.push(join(root, p, n)) } catch { /* 不是資料夾 */ }
    }
  }
  return files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null
}

function selftest() {
  let bad = 0
  const expect = (ok, name) => { if (!ok) bad += 1; console.log(`${ok ? '✓' : '✗'} ${name}`) }
  const dir = mkdtempSync(join(tmpdir(), 'session-asks-'))
  const line = (o) => JSON.stringify(o)
  const queue = (timestamp, content) => line({ type: 'queue-operation', operation: 'enqueue', timestamp, content })
  const user = (timestamp, content, kind = 'human') => line({ type: 'user', timestamp, origin: { kind }, message: { role: 'user', content } })
  const SAID = '表格往下捲的時候標題列不見了'
  const ASKED = '現在還剩哪幾件事沒做完?'
  const LOST = '匯出的檔名要帶日期'
  const ABSENT = `BL-${'9'.repeat(3)}` // 拼出來:寫成字面會被待辦引用檢查當成指向不存在的項
  const log = [
    queue('2026-01-01T01:00:00Z', '你負責修這三條,先讀交接說明'), user('2026-01-01T01:00:01Z', '你負責修這三條,先讀交接說明', 'task-notification'),
    queue('2026-01-01T02:00:00Z', SAID), user('2026-01-01T03:30:00Z', SAID),
    queue('2026-01-01T04:00:00Z', '<task-notification>背景工作做完</task-notification>'),
    user('2026-01-01T05:00:00Z', ASKED), user('2026-01-01T05:10:00Z', '繼續'),
    line({ type: 'user', timestamp: '2026-01-01T05:20:00Z', message: { role: 'user', content: [{ type: 'tool_result', content: LOST }] } }),
    queue('2026-01-01T06:00:00Z', LOST),
  ].join('\n')
  const rows = asksOfTranscript(log)
  expect(rows.length === 4 && rows[0].quote === SAID && rows[0].sentAt === '2026-01-01T02:00:00Z' && rows[0].at === '2026-01-01T03:30:00Z', '清點:送出與進到對話的時間分開記;開場派工與背景通知不列')
  expect(rows.filter((r) => r.at === null).map((r) => r.quote).join() === LOST, '清點:送出了卻沒進到對話的那一則列得出來(只出現在工具結果裡不算進到)')
  expect(asksOfTranscript(`${log}\n${user('2026-01-01T06:30:00Z', `${LOST}\n還有一件事`)}`).every((r) => r.at), '清點:幾則併成一則送進去 → 算進到')
  expect(asksOfTranscript(`${log}\n${user('2026-01-01T06:30:00Z', LOST)}\n${queue('2026-01-01T07:00:00Z', LOST)}`).filter((r) => r.at === null).length === 1, '清點:同一句再送一次而第二次沒進到 → 第二次照列')
  const midTurn = (timestamp, prompt) => line({ type: 'attachment', timestamp, attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind: 'human' }, prompt } })
  const times = (...lines) => asksOfTranscript(lines.join('\n')).map((r) => `${r.sentAt.slice(11, 23)}${r.at === null ? ' 沒進到' : ''}`).join()
  expect(times(queue('2026-01-01T01:00:00.000Z', '可以'), user('2026-01-01T01:00:01.000Z', '可以'), user('2026-01-01T09:00:00.000Z', '這樣可以,照做'), user('2026-01-01T10:00:00.000Z', '可以')) === '01:00:00.000,09:00:00.000,10:00:00.000', '清點:排隊過一則「可以」→ 只配那一則,後面含「可以」的、再說一次的都用自己的時間')
  expect(times(queue('2026-01-01T01:00:00.000Z', '可以'), user('2026-01-01T01:00:01.000Z', '可以'), queue('2026-01-01T09:00:00.002Z', '可以'), midTurn('2026-01-01T09:00:00.001Z', '可以')) === '01:00:00.000,09:00:00.002', '清點:AI 忙時送的,進到那一筆早 1 毫秒 → 照檔案先後配,不算沒進到')
  expect(times(queue('2026-01-01T01:00:00.000Z', '可以'), user('2026-01-01T09:00:00.000Z', '這樣可以,照做')) === '01:00:00.000 沒進到,09:00:00.000', '清點:短句沒進到,後面別則剛好含那兩個字 → 照列沒進到')
  expect(times(queue('2026-01-01T01:00:00.000Z', '可以'), queue('2026-01-01T01:05:00.000Z', LOST), user('2026-01-01T01:10:00.000Z', `可以\n${LOST}`), user('2026-01-01T09:00:00.000Z', '可以')) === '01:05:00.000,09:00:00.000', '清點:兩則併成一則 → 兩筆都用掉,之後同樣的字用自己的時間')
  expect(times(queue('2026-01-01T01:00:00.000Z', LOST), queue('2026-01-01T01:05:00.000Z', LOST), user('2026-01-01T01:10:00.000Z', LOST)) === '01:05:00.000', '清點:同一段字排了兩次、只進到一次 → 拿最近的那一次')
  const carried = carryOver(rows, [{ quote: SAID, sentAt: rows[0].sentAt, backlog: 'BL-101' }, { quote: ASKED, state: 'answered', backlog: 'none' }])
  expect(carried[0].backlog?.[0] === 'BL-101' && carried[1].answered && !carried[1].backlog, '清點:重跑保留已補的;舊格式轉得進來')

  const kept = carryOver([], [{ quote: SAID, sentAt: rows[0].sentAt, at: rows[0].at, backlog: 'BL-101', toolMissing: true }])
  expect(kept.length === 1 && kept[0].unread === true && kept[0].backlog[0] === 'BL-101', '清點:舊檔多一則、這次讀不到 → 還在,標成要人確認')
  expect(carryOver([], [{ ...kept[0], unread: '翻過畫面確認' }])[0].unread === '翻過畫面確認' && !('unread' in carryOver(rows, kept)[0]), '清點:確認過的保留那一句;之後又讀得到 → 標記拿掉')

  const NOTE = `# 留言\n\n## 6. 2026-01-01T07:00:00Z(舊頁,thread x)\n\n位置:第一張圖\n\n> 可以\n> ${LOST}\n\n協調者的解讀:照做\n> 這一段不是原話\n`
  const notes = asksOfComments(NOTE, 'page.md')
  expect(notes.length === 1 && notes[0].quote === `可以\n${LOST}` && notes[0].comment === 'page.md 第 1 則', '留言:只取標題底下第一段引用當原話,標明來源')
  expect((() => { try { asksOfComments('## 2026-01-01T07:00:00Z\n忘了抄', 'page.md'); return false } catch (e) { return e.message.includes('第 1 則') } })(), '留言:標題底下沒有原話 → 停,不當成沒說過')
  const noted = carryOver([], [{ ...notes[0], backlog: ['BL-101'] }])
  expect(noted.length === 1 && noted[0].comment && !('unread' in noted[0]) && noted[0].backlog[0] === 'BL-101', '留言:沒帶 --comments 重跑 → 照留,不當成讀不到的舊列')
  expect(ledgerOf([{ name: '甲', asks: notes }], () => null).problems.some((p) => p.includes('沒對到待辦')), '留言:沒對到待辦 → 總帳照樣列出來')
  const good = { version: 1, session: 'aaaaaaaa', generatedAt: '2026-01-01T08:00:00Z', asks: carried.map((r) => (r.at === null ? { ...r, backlog: ['ui:BL-NEW-1'], caughtUp: '2026-01-01 07:00 重跑清點時看到' } : r)) }
  const statusOf = (id) => ({ 'BL-101': 'done', 'ui:BL-NEW-1': 'open' })[id] ?? null
  const judge = (file, sessions = null) => {
    if (file) writeFileSync(join(dir, 'a.json'), JSON.stringify(file))
    return sessionAsksProblems(sessions ?? [{ session: 'aaaaaaaa', quotesUnverified: '紀錄在另一台', asks: 'a.json' }, { session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台', asks: 'b.json' }], { manifestDir: dir, statusOf, roots: [join(dir, 'roots')] })
  }
  writeFileSync(join(dir, 'b.json'), JSON.stringify({ version: 1, session: 'bbbbbbbb-0000', generatedAt: '2026-01-01T08:00:00Z', asks: [] }))
  const alter = (n, change) => ({ ...good, asks: good.asks.map((a, i) => (i === n ? change({ ...a }) : a)) })
  const without = (key) => (a) => { delete a[key]; return a }
  const ok = judge(good)
  expect(ok.problems.length === 0 && ok.logs.some((l) => l.includes('BL-101') && l.includes('還沒收尾:ui:BL-NEW-1')), `正常的一份 → 綠,並列出還沒收尾的(實得 ${ok.problems.join(';') || '0 項'})`)
  const reds = [
    ['一則沒對到也沒標', judge(alter(0, without('backlog'))), '第 1 則'],
    ['問句沒標已回答', judge(alter(1, without('answered'))), '第 2 則'],
    ['寫的待辦不存在', judge(alter(0, (a) => ({ ...a, backlog: [ABSENT] }))), ABSENT],
    ['送出了卻沒進到對話', judge(alter(3, without('caughtUp'))), '沒進到'],
    ['檔案是別台的', judge({ ...good, session: 'cccccccc' }), 'cccccccc'],
    ['短句有內容、沒對到', judge(alter(0, (a) => without('backlog')({ ...a, quote: '改成 8px' }))), '第 1 則'],
    ['舊列讀不到、還沒確認', judge(alter(0, (a) => ({ ...a, unread: true }))), '讀不到'],
    ['不認得的欄位', judge({ ...good, note: 'x' }), 'note'],
    ['讀不到檔', judge(null, [{ session: 'aaaaaaaa', asks: 'none.json' }, { session: 'bbbbbbbb', asks: 'b.json' }]), '讀不到'],
    ['兩台、一台沒附檔', judge(good, [{ session: 'aaaaaaaa', asks: 'a.json' }, { session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台' }]), 'bbbbbbbb'],
  ]
  for (const [name, r, word] of reds) expect(r.problems.length === 1 && r.problems[0].includes(word), `${name} → 只紅那一項(實得 ${r.problems.length} 項)`)
  expect(![ok, ...reds.map(([, r]) => r)].some((r) => [SAID, ASKED, LOST].some((q) => [...r.problems, ...r.logs].join('\n').includes(q))), '訊息裡沒有任何一句原話')
  expect(judge(null, [{ session: 'bbbbbbbb', quotesUnverified: '紀錄在另一台' }]).problems.length === 0, '只有一台 → 整段略過')
  // 紀錄就在這台
  const local = join(dir, 'aaaaaaaa-0000.jsonl'); writeFileSync(local, log)
  const here = (first) => sessionAsksProblems([first, { session: 'bbbbbbbb', asks: 'b.json' }], { manifestDir: dir, statusOf, roots: [], transcripts: [local] }).problems
  expect(here('aaaaaaaa').length === 1 && here('aaaaaaaa')[0].includes('沒進到'), '紀錄在這台、有一則漏接 → 不用附檔也紅')
  writeFileSync(join(dir, 'a.json'), JSON.stringify(good))
  expect(here({ session: 'aaaaaaaa', asks: 'a.json' }).length === 0, '紀錄在這台、附了補好的檔 → 綠')
  writeFileSync(join(dir, 'a.json'), JSON.stringify({ ...good, asks: good.asks.slice(1) }))
  expect(here({ session: 'aaaaaaaa', asks: 'a.json' }).some((p) => p.includes('少了')), '紀錄在這台、檔案少一則 → 紅')
  // 出題前:題目在清點裡已有答覆 → 指名那一則;只反問過、沒人說過、寫了 stillAsk → 放行
  const said = (row) => [{ name: '甲', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: null, quote: SAID, backlog: ['BL-101'], ...row }] }]
  const hits = alreadyAnswered(['BL-101'], said({}))
  expect(hits.length === 1 && hits[0].includes('甲') && hits[0].includes('第 1 則') && !hits[0].includes(SAID), '出題前:已有答覆(還沒進到對話的也算)→ 指名那一則,不印原話')
  expect([alreadyAnswered(['BL-102'], said({})), alreadyAnswered(['BL-101'], said({ quote: ASKED })), alreadyAnswered(['BL-101'], said({ stillAsk: '那一句說的是別的情境' }))].every((r) => r.length === 0), '出題前:別題的話、只反問過、寫了 stillAsk → 放行')
  expect(alreadyAnswered(['BL-101'], said({ quote: '都照你建議，這樣對嗎？' })).length === 1, '出題前:前半答了、後半反問 → 照算有答覆')
  const ready = (row, session = '12345678') => beforeAskingProblems(['BL-102'], said(row).map((f) => ({ ...f, session })), { roots: [join(dir, 'roots')] })
  expect(ready({}).length === 0 && ['按鈕改成藍色', '可以'].every((quote) => { const p = ready({ quote, backlog: undefined }); return p.length === 1 && p[0].includes('第 1 則') && !p[0].includes(quote) }) && ready({ quote: '謝謝', backlog: undefined }).length === 0, '出題前:有一則沒對到待辦(含短句與「可以」)→ 停並指名;都對到、只有道謝 → 放行')
  mkdirSync(join(dir, 'roots', 'p'), { recursive: true }); writeFileSync(join(dir, 'roots', 'p', '12345678-0000.jsonl'), user('2026-01-01T09:00:00Z', LOST))
  const late = ready({})
  writeFileSync(join(dir, 'roots', 'p', '12345678-0000.jsonl'), user('2026-01-01T02:00:00Z', SAID))
  expect(late.length === 1 && late[0].includes('過期') && late[0].includes('09:00') && ready({}).length === 0, '出題前:紀錄在這台、檔案少一則 → 停;一樣多 → 放行')
  writeFileSync(join(dir, 'roots', 'p', '12345678-0000.jsonl'), `${user('2026-01-01T02:00:00Z', SAID)}\n${user('2026-01-01T10:00:00Z', SAID)}`)
  const again = ready({})
  expect(again.length === 1 && again[0].includes('10:00'), '出題前:同一句話後來又說一次、檔案只有一則 → 停,指名後來那一則')
  const swap = missingFromFile({ asks: [{ sentAt: '2026-01-01T02:00:00Z', at: 'x', quote: SAID }, { sentAt: '2026-01-01T09:00:00Z', at: 'x', quote: SAID, comment: 'page.md 第 1 則' }] }, [join(dir, 'roots', 'p', '12345678-0000.jsonl')])
  expect(swap.length === 1 && swap[0].includes('10:00'), '留言跟對話說了同一句 → 留言不能抵掉對話少的那一則')
  // 總帳
  const book = ledgerOf([{ name: '甲', asks: [
    { sentAt: '2026-01-01T02:00:00Z', at: 'x', quote: SAID, backlog: ['BL-101'] }, { sentAt: '2026-01-01T03:00:00Z', at: 'x', quote: LOST, backlog: ['ui:BL-NEW-1'] },
    { sentAt: '2026-01-01T04:00:00Z', at: 'x', quote: ASKED, answered: true }, { sentAt: '2026-01-01T05:00:00Z', at: 'x', quote: LOST, backlog: ['UP-7'], state: 'waiting-owner' },
  ] }], statusOf)
  expect(book.problems.length === 0 && book.md.includes('做完 1、進行中 1、等使用者 1、已回答 1、確認詞 0、對不上 0') && book.md.includes('進行中:甲'), `總帳:每一則有待辦與狀態 → 沒有對不上的(實得 ${book.problems.join(';') || '0 項'})`)
  const gaps = ledgerOf([{ name: '乙', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: 'x', quote: SAID }, { sentAt: '2026-01-01T03:00:00Z', at: 'x', quote: LOST, backlog: ['UP-7'], state: 'done' }] }], statusOf).problems
  expect(['沒對到待辦', '沒有狀態', '沒有證據'].every((w) => gaps.some((p) => p.includes(w))) && gaps.length === 3, `總帳:沒對到、沒狀態、沒證據各列一筆(實得 ${gaps.length})`)
  const MIXED = '標題改成粗體。另外側欄為什麼會閃？'
  const listed = (quote, extra) => ledgerOf([{ name: '丁', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: 'x', quote, backlog: ['BL-101'], ...extra }] }], statusOf)
  expect([ASKED, MIXED].every((quote) => listed(quote).problems.length === 1 && listed(quote).md.includes('## 有問句,還沒回他\n\n- 丁 第 1 則')), '總帳:問句對到做完的待辦(整則是問句、夾著要求)→ 另列出來,不當成回過他')
  expect(!listed(SAID).problems.length && !listed(ASKED, { answered: true }).problems.length && !listed(ASKED, { state: 'waiting-owner' }).problems.length && !listed(MIXED, { replied: '01-01 在對話裡回了' }).problems.length, '總帳:沒有問句、標了已回答、在等使用者、寫了 replied → 不列')
  const repliedFile = { name: '丁', session: '12345678', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: '2026-01-01T02:00:00Z', quote: MIXED, backlog: ['BL-101'], replied: '01-01 在對話裡回了' }] }
  expect(alreadyAnswered(['BL-101'], [repliedFile]).length === 1, '出題前:夾著要求的那一則寫了 replied → 他的答覆照樣看得到,照停')
  expect(carryOver([{ sentAt: '2026-01-01T02:00:00Z', at: 'x', quote: MIXED }], repliedFile)[0].replied === '01-01 在對話裡回了', '清點:重跑保留 replied')
  const short = ledgerOf([{ name: '丙', asks: [{ sentAt: '2026-01-01T02:00:00Z', at: 'x', quote: '按鈕改成藍色' }, { sentAt: '2026-01-01T03:00:00Z', at: 'x', quote: '可以' }] }], statusOf)
  expect(short.problems.some((p) => p.includes('沒對到待辦')) && short.md.includes('已回答 0、確認詞 1、對不上 1'), '總帳:短句沒對到 → 對不上;「可以」另列確認詞,不寫已回答')
  console.log(bad ? `\n✗ session-asks selftest:${bad} 項不符` : '\n✅ session-asks selftest PASS')
  return bad ? 1 : 0
}

if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const value = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
  if (args.includes('--selftest')) process.exit(selftest())
  const rest = args.filter((a) => !a.startsWith('--'))
  if (value('before-asking') || value('ledger')) {
    if (!rest.length) { console.error('✗ 沒給清點檔 —— 沒讀過不是沒說過'); process.exit(2) }
    let problems
    try {
      const files = readAskFiles(rest)
      if (value('before-asking')) {
        for (const f of files) console.log(`· 「${f.name}」清點到 ${f.generatedAt}`)
        problems = beforeAskingProblems(value('before-asking').split(','), files)
      }
      else {
        const items = new Map(JSON.parse(readFileSync(join(ROOT, 'governance/backlog/items.json'), 'utf8')).items.map((i) => [i.id, i.status]))
        const book = ledgerOf(files, (id) => items.get(id) ?? null)
        writeFileSync(value('ledger'), book.md)
        problems = book.problems
        for (const n of book.notes) console.log(`· ${n}`)
      }
    } catch (e) { console.error(`✗ 讀不到清點檔:${e.message}`); process.exit(2) }
    for (const p of problems) console.error(`✗ ${p}`)
    if (!problems.length) console.log(value('ledger') ? '✓ 每一則都有待辦與狀態' : '✓ 這幾題清點裡沒有答覆,可以問')
    process.exit(problems.length ? 1 : 0)
  }
  const out = value('out')
  if (!out) { console.error('用法:session-asks.mjs --out=<user-asks.json> [--session=<編號>] [--transcript=<對話紀錄.jsonl>] [--comments=<留言檔.md>] | --selftest'); process.exit(2) }
  const session = value('session')?.toLowerCase()
  const file = value('transcript') ?? (session ? findSessionTranscripts([session])[0] : latestTranscript(transcriptRoots()))
  if (!file || !existsSync(file)) { console.error('✗ 找不到對話紀錄 —— 沒清點過不是沒說過'); process.exit(1) }
  let comments = []
  try { comments = (value('comments')?.split(',') ?? []).flatMap((f) => asksOfComments(readFileSync(f, 'utf8'), basename(f))) } catch (e) { console.error(`✗ 讀不到留言檔:${e.message}`); process.exit(2) }
  const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null
  const asks = carryOver([...asksOfTranscript(readFileSync(file, 'utf8')), ...comments], old)
  writeFileSync(out, `${JSON.stringify({ version: 1, session: basename(file, '.jsonl'), generatedAt: new Date().toISOString(), asks }, null, 2)}\n`)
  const todo = unmapped(asks)
  const lost = asks.map((a, i) => (a.at === null && !a.caughtUp ? i + 1 : 0)).filter(Boolean)
  console.log(`使用者 ${asks.length} 則 → ${out}(含原話,只放私人交接資料夾)`)
  console.log(todo.length ? `還要補 backlog 或 answered: true:第 ${todo.join('、')} 則` : '讀到的每一則都對到了')
  const unread = asks.flatMap((a, i) => (a.unread === true ? [i + 1] : []))
  if (unread.length) console.log(`舊清點檔有、這次紀錄裡讀不到,照留著等人確認:第 ${unread.join('、')} 則`)
  if (lost.length) console.log(`送出了卻沒進到對話、要補做並寫 caughtUp:第 ${lost.join('、')} 則`)
  if (todo.length || unread.length || lost.length) process.exitCode = 1
}
