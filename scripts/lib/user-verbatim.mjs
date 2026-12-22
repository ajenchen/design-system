/**
 * user 原話在待辦正本裡的定位與問句判定 —— 唯一實作。
 *
 * 呼叫端:scripts/gates/static/user-review-page.mjs(檢視頁 decided 排除理由)、scripts/tools/apply-approved-baselines.mjs(基準圖核准綁已拍板決定,BL-310)。
 * 本檔的函式原住 apply-approved-baselines.mjs(bl310 包 d9fbe3ad:180–271),逐字搬來共用;那支改成從這裡 import / re-export,不另留一份。
 * M36:問句 ≠ 同意;引文要逐字、完整子句,半句或 AI 轉述不算。
 */
export const QUESTION_MARKS = ['?', '？', '嗎', '吗', '麼', '么', '呢']

/** 「…」引號裡的內容(可巢狀:外層與內層各算一段)。 */
export function quoteSpans(text) {
  const spans = []
  const open = []
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '「') open.push(i)
    else if (text[i] === '」' && open.length) spans.push({ start: open.pop() + 1, end: i })
  }
  return spans
}

/** 子句邊界:標點、空白、引號、括號。原話必須是一個(或數個)完整子句,不收半句。 */
const CLAUSE_EDGE = /[\s,，。.;；:：!！?？、「」『』()（）]/u
function clauseBoundedAt(text, needle) {
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const before = i === 0 ? '' : text[i - 1]
    const after = text[i + needle.length] ?? ''
    const startOk = before === '' || CLAUSE_EDGE.test(before) || CLAUSE_EDGE.test(needle[0])
    const endOk = after === '' || CLAUSE_EDGE.test(after) || CLAUSE_EDGE.test(needle[needle.length - 1])
    if (startOk && endOk) return i
  }
  return -1
}
export function clauseBounded(text, needle) {
  return clauseBoundedAt(text, needle) >= 0
}

/** evidence 裡的引號要是 user 說的:同一句裡、「 前面 40 個字內要有「user」(待辦正本記原話的寫法:「user 回「…」」「user 2026-12-06 00:12「…」」)。 */
const USER_MARK = /user/i
const SENTENCE_END = /[。;；\n]/u
export function userQuoteSpans(text) {
  return quoteSpans(text).filter(({ start }) => {
    const lead = text.slice(Math.max(0, start - 1 - 40), start - 1)
    const sameSentence = lead.split(SENTENCE_END).pop()
    return USER_MARK.test(sameSentence)
  }).map(({ start, end }) => text.slice(start, end))
}

/**
 * 原話在不在待辦項的紀錄裡(BL-310 (a)):逐字、完整子句,出現在 source[].quote(整段都是 user 原話)
 * 或 evidence 裡 user 的引號內。回傳 { ok, where, text, index }(where = 'source[0].quote' / 'evidence[1]';text = 找到它的那段原話)。
 */
export function verbatimOnRecord(item, verbatim) {
  if (typeof verbatim !== 'string' || !verbatim.trim()) return { ok: false, reason: '原話是空的' }
  const places = []
  ;(Array.isArray(item?.source) ? item.source : []).forEach((source, index) => {
    if (typeof source?.quote === 'string') places.push({ where: `source[${index}].quote`, kind: 'source', index, texts: [source.quote] })
  })
  ;(Array.isArray(item?.evidence) ? item.evidence : []).forEach((text, index) => {
    if (typeof text === 'string') places.push({ where: `evidence[${index}]`, kind: 'evidence', index, texts: userQuoteSpans(text) })
  })
  for (const place of places) {
    const text = place.texts.find((t) => clauseBounded(t, verbatim))
    if (text !== undefined) return { ok: true, where: place.where, kind: place.kind, index: place.index, text }
  }
  return { ok: false, reason: '原話不在該項的 source[].quote 或 evidence 的 user 引號裡(要逐字、完整子句;半句或 AI 轉述不算)' }
}

/** 決定那句是不是問句(與「可以改」那一路同一份問句標記;寧可錯擋,錯擋只是改回逐張給 user 看)。 */
export function isQuestion(verbatim) {
  return QUESTION_MARKS.some((mark) => verbatim.includes(mark))
}

/** 整則不全是問句(逐個子句判,句末與逗號、分號後斷):「可以照你建議，但是…吧？」有答到,「這樣可以嗎？」沒有。 */
export function hasAnswerClause(quote) {
  return String(quote).split(/(?<=[，,；;。！!？?\n])/u).some((clause) => clause.trim() && !isQuestion(clause))
}

/**
 * 引文在原話裡是不是問句的一部分:引文本身有問句標記,或原話裡緊接在引文後面、到句子結束前有問句標記
 *(「…的情境吧？你可以研究一下」截掉「？」引成「…的情境吧」仍是問句)。判定一律走 isQuestion。
 */
const QUESTION_TAIL_END = /[。.!！\n]/u
export function isQuestionInContext(text, verbatim) {
  if (isQuestion(verbatim)) return true
  const at = clauseBoundedAt(String(text ?? ''), verbatim)
  if (at < 0) return false
  const rest = String(text).slice(at + verbatim.length)
  const end = rest.search(QUESTION_TAIL_END)
  return isQuestion(end < 0 ? rest : rest.slice(0, end + 1))
}
