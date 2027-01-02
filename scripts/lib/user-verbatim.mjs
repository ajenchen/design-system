/**
 * user 原話在待辦正本裡的定位與問句判定 —— 唯一實作。
 *
 * 短句(「可以」「先照舊」)要附原題與編號的判法也只住這裡:scripts/lib/schedule-deferral.mjs(延後理由)、
 *        scripts/gates/browser/layout-body-edges-invariant.mjs(例外登記)。
 * 呼叫端:scripts/gates/static/user-review-page.mjs(檢視頁 decided 排除理由、卡片依據)、
 *        scripts/tools/apply-approved-baselines.mjs(基準圖核准綁已拍板決定,BL-310)、scripts/lib/session-asks.mjs(逐子句判問句)。
 * 判定表:scripts/tests/tools/test-apply-approved-baselines.mjs「決定路判定表」。
 * M36:問句 ≠ 同意;引文要逐字、完整子句,半句或 AI 轉述不算。
 */
export const QUESTION_MARKS = ['?', '？', '嗎', '吗', '麼', '么', '呢']

/** 子句邊界:標點、空白、引號、括號。原話必須是一個(或數個)完整子句,不收半句。 */
const CLAUSE_EDGE = /[\s,，。.;；:：!！?？、「」『』()（）]/u
function clauseMatches(text, needle) {
  const found = []
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const before = i === 0 ? '' : text[i - 1]
    const after = text[i + needle.length] ?? ''
    const startOk = before === '' || CLAUSE_EDGE.test(before) || CLAUSE_EDGE.test(needle[0])
    const endOk = after === '' || CLAUSE_EDGE.test(after) || CLAUSE_EDGE.test(needle[needle.length - 1])
    if (startOk && endOk) found.push(i)
  }
  return found
}

/** 原話所在的那一句(到句末標點為止,含問號):「…就沒問題,對吧？」裡的「…就沒問題」整句是在問,不算拍板。 */
const SENTENCE_TERMINATOR = /[。！!？?\n]/u
function sentenceAround(text, start, end) {
  let from = start
  while (from > 0 && !SENTENCE_TERMINATOR.test(text[from - 1])) from -= 1
  let to = end
  while (to < text.length && !SENTENCE_TERMINATOR.test(text[to])) to += 1
  return text.slice(from, Math.min(text.length, to + 1))
}

/**
 * 原話在不在待辦項的紀錄裡(BL-310 (a)):只認該項 source 陣列 —— 待辦正本記 user 逐字原話的欄位
 *(governance/backlog/README.md 第 3 條:source = 逐字原話 + 日期 + 出處)。原話必須是某一則 source[].quote 的完整子句
 *(前後是標點或頭尾,不收半句 ——「不可以改」不能截成「可以改」),而且它所在的那一句不是問句(「…就沒問題,對吧？」裡的
 * 「…就沒問題」不算拍板,M36;同一句先問後答,答的那一次算)。evidence 是 AI 寫的查證紀錄,裡面的引號可能是決策頁的 AI 文字、
 * AI 推導或 user 否決的提案(規格核對 BL-015 evidence 真例),一律不算 user 原話。
 * 回傳 { ok, where, index }(where = 'source[0].quote',index = source 的第幾則);不在案回 { ok: false, reason }。
 */
export function verbatimOnRecord(item, verbatim) {
  if (typeof verbatim !== 'string' || !verbatim.trim()) return { ok: false, reason: '原話是空的' }
  const sources = Array.isArray(item?.source) ? item.source : []
  let questionAt = null
  for (const [index, source] of sources.entries()) {
    if (typeof source?.quote !== 'string') continue
    for (const at of clauseMatches(source.quote, verbatim)) {
      if (!isQuestion(sentenceAround(source.quote, at, at + verbatim.length))) return { ok: true, where: `source[${index}].quote`, index }
      questionAt ??= index
    }
  }
  if (questionAt !== null) return { ok: false, reason: `原話在 source[${questionAt}].quote 裡所在的那一句是問句,不算拍板(M36:問句 ≠ 同意)` }
  return { ok: false, reason: '原話不在該項 source[].quote 裡(只認 source 的逐字原話、完整子句;evidence 的引文、半句、AI 轉述都不算)' }
}

/** 決定那句是不是問句(與「可以改」那一路同一份問句標記;寧可錯擋,錯擋只是改回逐張給 user 看)。 */
export function isQuestion(verbatim) {
  return QUESTION_MARKS.some((mark) => verbatim.includes(mark))
}

/** 整則不全是問句(逐個子句判,句末與逗號、分號後斷):「可以照你建議，但是…吧？」有答到,「這樣可以嗎？」沒有。 */
export function hasAnswerClause(quote) {
  return clausesOf(quote).some((clause) => !isQuestion(clause))
}
/** 整則裡有問句(同一種切法,任何一個子句是問句就算):「標題改成粗體。另外側欄為什麼會閃？」有。 */
export function hasQuestionClause(quote) {
  return clausesOf(quote).some(isQuestion)
}
const clausesOf = (quote) => String(quote).split(/(?<=[，,；;。！!？?\n])/u).filter((clause) => clause.trim())

const squash = (text) => String(text ?? '').replace(/\s+/g, '').replace(/⏎/g, '')
/** 原話(去空白)少於這個字數 = 短句,單看字對不出是在答哪一題,要附原題與留言編號才收。 */
export const SHORT_QUOTE_CHARS = 6
export const isShortQuote = (quote) => squash(quote).length < SHORT_QUOTE_CHARS
const QUESTION_RE = /原題[:\uFF1A]\s*「([^」]+)」/
const MESSAGE_ID_RE = /(?:留言串|留言|訊息|thread)\s*([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/i
/** 出處裡的原題全文與留言 / 訊息編號(少一個 → null)。 */
export function questionOf(text) {
  const question = squash(QUESTION_RE.exec(text ?? '')?.[1])
  const id = MESSAGE_ID_RE.exec(text ?? '')?.[1]?.toLowerCase()
  return question.length >= SHORT_QUOTE_CHARS && id ? { question, id } : null
}
/** 短句的出處有沒有附原題與編號:沒有 → 一則問題;不是短句、或附了 → null。 */
export const shortQuoteRefProblem = (quote, ref) => (!isShortQuote(quote) || questionOf(ref) ? null
  : `原話「${quote}」不到 ${SHORT_QUOTE_CHARS} 個字,看不出在答哪一題:出處要附「原題:「<原題全文>」」與「留言串 / 留言 / 訊息 <編號>」`)
