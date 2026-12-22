/**
 * 逐句與分段 —— 唯一實作(純函式、零 import)。
 *
 * 呼叫端:scripts/generators/backlog.mjs(user 原話逐句覆蓋表 quoteCoverage 的切句與 split 分段,governance/backlog/README.md 第 11 條)、
 *        scripts/lib/implements-trace.mjs(`@takes-over` 指到的規則段逐句覆蓋,meta-patterns M7 子規則「接手不取代」,BL-328)。
 * 本檔的 splitSentences 原住 84eb821f:scripts/generators/backlog.mjs:110–145(0.1.0-beta.161),逐字搬來共用;分段驗法(「段與段之間只准剩標點與空白」)
 * 原寫在 backlog.mjs quoteCoverageProblems 裡,抽成 orderedPartsLeftover。兩邊同一支,不另留一份(BL-341 規劃 2.A「檢查」)。
 */

// 切句規則 = Unicode UAX #29「Sentence Boundaries」的子集(https://www.unicode.org/reports/tr29/#Sentence_Boundaries):
//   STerm(句末問號 / 驚嘆號 / 句號,全形與半形)之後斷,緊接的 STerm 與 Close(右引號 / 右括號)併進同一句(SB9–SB11);
//   段落分隔之後斷(SB4;待辦原話裡換行寫成「⏎」,見 README 錨);ATerm(半形句點)不斷 —— 版號 0.1.0、縮寫會被誤斷。
//   其餘(逗號、頓號、空白)不斷:user 用空白隔開的兩段話算同一句,AI 不得自行拆或併。
//   唯一偏離 UAX #29 的一處:只有標點、沒有任何文字的片段(例:記錄時標示刪節的「…」)併進前一句,不自成一列。
const SENTENCE_TERMINATORS = new Set(['。', '！', '？', '!', '?', '｡', '‼', '⁇', '⁈', '⁉'])
const SENTENCE_CLOSERS = new Set(['」', '』', '）', ')', ']', '】', '〕', '》', '〉', '"', "'", '”', '’'])
const PARAGRAPH_SEPARATORS = new Set(['\n', '\r', '⏎', ' '])

/** 純函式:把一則原話切成句子(逐字子字串,只去掉句子前後的空白與段落分隔符)。 */
export function splitSentences(quote) {
  const sentences = []
  const chars = [...quote]
  let current = ''
  let previousEndedAtTerminator = false
  // atTerminator:這一段是在句末符號後斷的(下一段緊接在它後面,中間沒有被丟掉的段落分隔符,才能逐字接回前一句)
  const push = (atTerminator) => {
    const raw = current
    const text = raw.trim()
    current = ''
    if (text && !/[\p{L}\p{N}]/u.test(text) && sentences.length && previousEndedAtTerminator) sentences[sentences.length - 1] += raw.trimEnd()
    else if (text) sentences.push(text)
    previousEndedAtTerminator = atTerminator
  }
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index]
    if (PARAGRAPH_SEPARATORS.has(char)) { push(false); continue }
    current += char
    if (!SENTENCE_TERMINATORS.has(char)) continue
    while (index + 1 < chars.length && (SENTENCE_TERMINATORS.has(chars[index + 1]) || SENTENCE_CLOSERS.has(chars[index + 1]))) current += chars[++index]
    push(true)
  }
  push(false)
  return sentences
}

/**
 * 比對前把全形標點換成半形(Unicode 相容分解;只動 U+FF01–U+FF65 裡的標點與符號,全形字母、數字與其他字不動)。一個字換一個字、長度不變,
 * 換完的位置就是原文的位置。同一句話 user 打全形、AI 引半形(或反過來)是同一句,不該因為標點寬度判成對不上(BL-831)。
 * 只給「引文跟登記好的原話比」用;原話登記進正本時照舊一字不差(user-prompt-quotes.mjs quoteKey 不換)。
 */
export const halfWidthPunctuation = (text) => String(text ?? '').replace(/[\uFF01-\uFF65]/gu, (char) => (/[\p{P}\p{S}]/u.test(char) ? char.normalize('NFKC') : char))

/** 「有沒有要求」的判準:只剩標點與空白(沒有任何字母 / 數字)= 沒有要求被丟掉(README 第 11 條「段與段之間只准剩標點與空白」)。 */
export const hasWords = (text) => /[\p{L}\p{N}]/u.test(String(text ?? ''))
/** 沒蓋到的字,只留字母數字、以空白隔開(錯誤訊息指名用)。 */
export const wordsOf = (text) => String(text ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/**
 * 分段驗法(照順序):每一段逐字、照順序、不重疊地在句子裡;回傳第一個找不到的段(misplaced)與段以外剩下的字(leftover,原樣)。
 * leftover 有字(hasWords)= 一句裡有一段要求沒被任何一段蓋到。
 * @param {string} sentence
 * @param {string[]} parts
 * @returns {{ misplaced: string|null, leftover: string }}
 */
export function orderedPartsLeftover(sentence, parts) {
  let cursor = 0
  let leftover = ''
  for (const part of parts) {
    const position = sentence.indexOf(part, cursor)
    if (position < 0) return { misplaced: part, leftover: '' }
    leftover += sentence.slice(cursor, position)
    cursor = position + part.length
  }
  return { misplaced: null, leftover: leftover + sentence.slice(cursor) }
}

/**
 * 分段驗法(不照順序;給「多條引文合起來蓋一段規則」用):fragments 各自在 text 裡找(空白不計、可重疊、每處出現都算),
 * 再照 splitSentences 切句,回傳每一句沒被任何片段蓋到的字。片段可以跨句(一條引文蓋兩句的尾與頭)。
 * markdown 記號不算要求:標題行整行(標題 = 宣告指到的段名;標題裡的要求要在正文重述,正文才是逐句判的對象)、
 * 段落標記行整行(`<!-- 名:start -->` / `<!-- 名:end -->`:宣告用標記名定位時圈住那一段的兩行)、
 * 清單編號 / 項目符號、行首的粗體標籤(`**規則**:` 這種 ≤ 8 字的欄名)。
 * @param {string} text
 * @param {string[]} fragments
 * @returns {{ sentence: string, uncovered: string }[]}  uncovered = 沒蓋到、有字的部分(wordsOf;多段以「 … 」隔開);全蓋到的句子不回傳
 */
export function uncoveredSentences(text, fragments) {
  const raw = String(text ?? '')
  const ignored = new Array(raw.length).fill(false)
  // markdown 記號(逐行):標題行整行、段落標記行整行(`<!-- 名:start -->` / `<!-- 名:end -->`,宣告的段落定位用,BL-328)、
  // 清單編號、項目符號、行首粗體標籤
  let offset = 0
  for (const line of raw.split('\n')) {
    const mark = /^\s*#{1,6}\s/.test(line) || /^\s*<!--\s*[^\s>]+:(?:start|end)\s*-->\s*$/.test(line) ? [line] : /^(\s*(?:\d+\.\s+|[-*+]\s+)?)(\*\*[^*\n]{1,8}\*\*\s*[:\uFF1A]\s*)?/.exec(line)
    const length = mark ? mark[0].length : 0
    for (let k = 0; k < length; k += 1) ignored[offset + k] = true
    offset += line.length + 1
  }
  // 空白不計:去掉空白的字串 + 對回原文位置
  const positions = []
  let squashed = ''
  for (let i = 0; i < raw.length; i += 1) if (!/\s/.test(raw[i])) { positions.push(i); squashed += raw[i] }
  const covered = new Array(raw.length).fill(false)
  for (const fragment of fragments) {
    const want = String(fragment ?? '').replace(/\s+/g, '')
    if (!want) continue
    for (let at = squashed.indexOf(want); at >= 0; at = squashed.indexOf(want, at + 1)) {
      for (let k = at; k < at + want.length; k += 1) covered[positions[k]] = true
    }
  }
  const out = []
  let cursor = 0
  for (const sentence of splitSentences(raw)) {
    const start = raw.indexOf(sentence, cursor)
    if (start < 0) continue
    cursor = start + sentence.length
    const runs = []
    let run = ''
    for (let i = start; i < start + sentence.length; i += 1) {
      if (covered[i] || ignored[i]) { if (hasWords(run)) runs.push(wordsOf(run)); run = ''; continue }
      run += raw[i]
    }
    if (hasWords(run)) runs.push(wordsOf(run))
    if (runs.length) out.push({ sentence, uncovered: runs.join(' … ') })
  }
  return out
}
