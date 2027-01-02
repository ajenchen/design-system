// schedule-deferral.mjs —— 「不把該做的往後排」的判定(純函式;BL-555,目標缺口 G5)。
//
// @implements AGENTS.md#自主執行 canonical 「**反 pattern**(禁):「省工」「下次再做」「下個 session」」
// @implements AGENTS.md#自主執行 canonical 「只開工 ① user/產品看得到的錯 ② CI 紅或弄壞已做好的 ③ user 明確要求(附原話 檔:行);其餘記一行進追蹤」
//
// @gate-contract
//   保證: 待辦正本(governance/backlog/items.json)裡某一項「預定版本」往後移、或從這一版拿掉(改成未排)時,
//         套用後的 orderReason 必須帶一條「延後理由」,而且理由是下列合格的之一:
//           (a) user 原話:逐字、附出處,逐字出現在套用前的正本 source / governance/memory/*.md 裡「標明是 user 原話的那一行」的引號片段
//               (userVerbatimQuotes;記憶檔其餘文字是 AI 寫的規則,不算 user 說過)/ 本 session 逐字稿(DEFER_TRANSCRIPT_FILES);
//           (b) 依賴:指名另一項尚未完成(不是 done / dropped)、不是自己的 BL 編號;
//           (c) human-only 邊界的 scope id(AGENTS.md#canonical-decision-authority 那一段的集合,見 HUMAN_ONLY_SCOPES);
//           (d) 分診不符(BL-782 (1)):照 AGENTS.md「分診與預算」判這一版不做 —— 理由逐條寫 ①②③ 為什麼都不符,這一項只能只記錄
//               (valueGate recordOnly)且沒有針對這一項的原話，user 交代 / 要 user 拍板的項不收(要 user 原話叫暫緩,寫 userHold)。
//           (e) 使用者暫緩:內容固定一句「沒有新事實」,而且這一項有合格的 userHold(userHoldProblems:原話在本項自己的 source,之後沒有更新的原話)。
//         (a) 與 (e) 的原話不到 SHORT_QUOTE_CHARS 個字時(「先照舊」這種),單看字對不出是在答哪一題 → 出處要附原題全文與留言 / 訊息編號,
//         而且跟本項自己 source 裡那一則的原題、編號相同(shortQuoteProblems);拿別題的短句來用 → 紅。
//         理由必須是這一次新寫的(跟套用前 orderReason 裡那一條逐字相同 = 舊理由,不算;只有 (e) 例外:他叫先不動,沒有新事實就沒有新理由可寫)。「AI 覺得之後再做」沒有對應格式,等於沒有理由。
//   根因(BL-782,2026-12-20 user「Root cause到底是什麼？」,協調者 08:22 查證):本檔原本往後移只收 (a)(b)(c),AGENTS.md「分診與預算」
//         卻規定只開工 ①②③、其餘記一行進追蹤 —— 兩條打架:照分診判「這一版不做」的項沒有合規的方法移出,只能硬做(0.1.0-beta.168
//         一版裡 44 項標 ③ 卻沒有 user 針對該項的原話)或硬套假理由(cdocs 包把 G16 那句原話擴大範圍、把同意下載當外部依賴)。(d) 補上這個出口;
//         另外三個破口:標 ③ 沒有機器查這一項自己有沒有原話(backlog.mjs ownQuoteProblems)、核對 / 實作途中新開的項預設排這一版
//         (merge-point.mjs newItemTriageProblem)、派工單沒帶共用規則(rules/work-process.md「派工單」,check_audit_sample_escape.sh 擋)。
//   判對象: 待辦正本的差異(交付物)。不讀回覆文字(M37 第十三種形狀)。
//   紅:   --selftest 造出無理由往後移、理由是假原話、理由指到已完成的項、不在集合的 scope、沿用舊理由、分診不符卻沒逐條寫 ①②③ /
//         價值閘不是 recordOnly / 是 user 類、短句沒附原題 / 拿別題的短句 / 沒有 userHold 卻寫使用者暫緩 —— 都必須紅並指名哪一項;合格的理由與「往前移 / 沒動 / 新項」必須綠。判定只讀傳進來的兩份正本,不看時間與網路。
//   預定版本 = orderReason 第一個「排 0.1.0-beta.<N>」(「原排 …」不算,「原排 166,改排 168」讀 168)(沿用既有欄位與既有寫法,不加欄位;沒有 = 未排)。
// 不改 merge-point.mjs:判定是這裡可 import 的純函式 deferralProblems,由 quotes 包在 merge-point --check-draft / --apply 接上(傳 version、corpusTexts 或 verifyQuote)。
// 預定版本的唯一讀法 = scheduledVersion;要拿它跟版號字串比的用 scheduledVersionLabel(版號字串只在這裡組)。
//   接上的讀者:user-review-page.mjs decisionVersion(決策題的目標版本)與「已定案、下一版做」那一行的預定版;
//   schedule-deferral-gate.mjs selftest 改真實正本的預定版本用 withScheduledVersion(只改 scheduledVersion 讀到的那一處)。
//   待辦標題的「目標 <版號>」不讀(2026-12-16 起;改前 user-review-page.mjs 另讀標題,同一個值兩種讀法)。
// 近親:G-32 / BL-537 管「版本計畫與實際版號對不對得上」(登記);本檔管「該不該排到後面」(理由)。
// 設計依據(BL-556,2026-12-20):三種合格理由逐句比對下面三份一手原文,沒有一句跟原文說法相反 → 閘不改,依據改成引文。
//   引文都是 WebFetch 實讀的原文,逐字照抄,範圍修飾語一起抄;原文怎麼對到本 repo 的人與待辦,每處都標「AI 推導」。
//   [S] Scrum Guide 2020 https://scrumguides.org/scrum-guide.html(Product Owner 那段):
//       「The Product Owner is also accountable for effective Product Backlog management, which includes:」其中一項「Ordering Product Backlog items; and,」;
//       「The Product Owner may do the above work or may delegate the responsibility to others.」「Regardless, the Product Owner remains accountable.」;
//       「For Product Owners to succeed, the entire organization must respect their decisions.」;
//       「Those wanting to change the Product Backlog can do so by trying to convince the Product Owner.」
//   [G] 英國政府 GovS 002 Project delivery,適用範圍「The standard sets expectations for the direction and management of portfolios, programmes,
//       and projects in government.」(https://www.gov.uk/government/publications/project-delivery-functional-standard);全文
//       https://projectdelivery.gov.uk/library-products/government-functional-standard-govs-002-project-delivery/ :
//       7.7「Change control ensures only beneficial or necessary changes to a baseline are implemented.」;7.7「Criteria should be defined to:」其中一項
//       「direct which individuals or groups have the authority to authorise changes (see 4.3)」;7.7「Change requests should be accepted, rejected or further direction given」;
//       7.2.4「Dependencies between activities and other work components (such as programmes and projects) should be defined.」;
//       7.2.5「Changes to a baselined plan shall be undertaken in a controlled way (see 7.7) and be traceable (see 7.8).」;
//       6.4.4「The senior responsible owner shall refer decisions above their delegated authority to the sponsoring body (see 4.4.7)」(這句後半段沒讀到)。
//   [N] NASA Systems Engineering Handbook 6.5 Configuration Management https://www.nasa.gov/reference/6-5-configuration-management/ :
//       6.5.1.1「Engineering change proposals: These are the requests for changes to the established baselines」;
//       6.5.1.2.3「internal NASA Configuration Control Board (CCB) system, which is chaired by someone with program/project change authority」;6.5.1.3 產出「change requests and their disposition and accompanying rationale」。
//   三種理由逐條比:
//     (a) user 原話:[S] 排序「Ordering Product Backlog items」歸 Product Owner,其他人要改 backlog 只能「trying to convince the Product Owner」;
//         [G] 7.7 改基準要由「the authority to authorise changes」的人核可;[N] NASA 內部的 CCB 由有「change authority」的人主持。三份都說改順序 / 改基準由有權的人決定 → 一致。
//         「user 對到 Product Owner / 有權核可的人」這一句是 AI 推導(依 AGENTS.md#canonical-decision-authority),原文沒有寫。
//         [S] 允許 Product Owner「delegate the responsibility to others」;本 repo 的 user 原話 G5「不要一直把該做的東西往後面的版本排」,
//         把它讀成「往後排不在交給 AI 的範圍內」也是 AI 推導。
//     (b) 依賴:[G] 7.2.4 依賴要「should be defined」,7.2.5 改已定案的計畫要「be traceable」;本閘要理由指名一項還沒完成的 BL-### → 一致(對應是 AI 推導)。
//         三份原文都沒說因依賴改期要另外經誰核可,也沒說不准 → 不相反。
//     (c) human-only:[G] 6.4.4 超出「their delegated authority」的決定要往上交;human-only scope 就是 AI 授權以外的那一類,本項只能等人 → 一致(對應是 AI 推導)。
//     另外,每次往後移都要新寫一條理由:[N] 每個 change request 都留「disposition and accompanying rationale」→ 一致(對應是 AI 推導)。
//   這次只比上面三種;「外部依賴」「發布後」兩種(BL-720 (1) 加的)不在這次比對裡。
//   沒讀到:PMBOK —— https://www.pmi.org/pmbok-guide-standards/lexicon 與 https://www.pmi.org/pmbok-guide-standards/foundational/pmbok 都回 403;
//     PRINCE2 官方 —— https://publications.axelos.com/PRINCE2Agile2016/content.aspx?page=pra_89&showNav=true&expandNav=true 與同站 page=pra_91
//     都解析不到網域(ENOTFOUND);搜尋結果裡的第三方抄本與 PDF 不是一手來源,沒讀。2026-12-15 讀過的 Wikipedia / Scrum.org 頁不是一手來源,不當依據。

// human-only scope id 不在這裡另列:唯一正本 = AGENTS.md#canonical-decision-authority 落成的 approval-evidence.mjs humanOnlyAuthorityScopes()
// (2026-12-16 合回點:原本這裡自編 5 個 id,其中 4 個不在正本裡,check-agents-bootstrap A8b 抓出,改成直接讀正本)。
import { humanOnlyAuthorityScopes } from '../../packages/design-system/ds-canonical/fork/launchers/approval-evidence.mjs'
import { QUOTE_MIN_CHARS } from './user-prompt-quotes.mjs'
import { SHORT_QUOTE_CHARS, isShortQuote, questionOf, shortQuoteRefProblem } from './user-verbatim.mjs'

export const HUMAN_ONLY_SCOPES = Object.freeze(humanOnlyAuthorityScopes())

const SCHEDULE_RE = /(?<!原)排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.(\d+)/
const MARK_RE = /延後理由[(（]([^)）]+)[)）][:\uFF1A]\s*([^\n]+)/

export function scheduledVersion(item) {
  const m = SCHEDULE_RE.exec(item?.orderReason ?? '')
  return m ? Number(m[1]) : null
}
/** 預定版本的版號字串(「0.1.0-beta.<N>」,與發版的版號同一個寫法);沒排 → null。 */
export function scheduledVersionLabel(item) {
  const n = scheduledVersion(item)
  return n === null ? null : `0.1.0-beta.${n}`
}
/** 把 orderReason 的預定版本改成 n:只改 scheduledVersion 讀到的那一處(「原排 …」不動);沒排 → 原樣。 */
export function withScheduledVersion(orderReason, n) {
  return String(orderReason ?? '').replace(SCHEDULE_RE, (whole, digits) => `${whole.slice(0, -digits.length)}${n}`)
}
export function versionNumber(version) {
  const m = /beta\.(\d+)/.exec(version ?? '')
  return m ? Number(m[1]) : null
}
/** human-only 理由要驗這一項自己:user 拍板類(kind user-decision + 同一 scope)、askUser、或 blocked 並寫了 blockedReason。 */
export const isHumanOnlyItem = (it, scope) => (it.kind === 'user-decision' && it.scope === scope) || it.askUser === true || (it.status === 'blocked' && !!it.blockedReason)
const isOpen = (it) => it && it.status !== 'done' && it.status !== 'dropped'
const squash = (s) => String(s).replace(/\s+/g, '').replace(/⏎/g, '')

export function reasonOf(item) {
  const m = MARK_RE.exec(item?.orderReason ?? '')
  return m ? { kind: m[1].trim(), body: m[2].trim(), text: m[0] } : null
}

// 延後理由的種類(判法只寫這一份,deferrals 與 scheduleRequirements 共用 reasonProblems):
//   user 原話 / 依賴 / human-only:往後移的合格理由(BL-555);
//   外部依賴 / 發布後:BL-720 (1) 加的兩種「沒排這一版」的例外,往後移也收(同一件事:不是 AI 想晚點做,是做不到)。
//   外部依賴 = 寫依賴誰與讀回方式(「<依賴誰>;讀回:<怎麼讀回>」);發布後 = 寫要等哪一版發布(0.1.0-beta.N,N ≥ 這一版),而且本項排在 N 之後。
//   分診不符(BL-782 (1)):只收往後移(不是下面「該做的項要排這一版」的例外 —— 分診不符的項只記錄,本來就不在那一題)。
//   使用者暫緩:只收往後移與新項沒排(「該做的項要排這一版」那一題本來就看 userHold 欄位)。
export const DEFERRAL_KINDS = Object.freeze(['user 原話', '依賴', 'human-only', '外部依賴', '發布後', '分診不符', '使用者暫緩'])
/** 「使用者暫緩」唯一收的內容。 */
export const USER_HOLD_BODY = '沒有新事實'
// AGENTS.md「分診與預算」的三種開工條件(① user / 產品看得到的錯、② CI 紅或弄壞已做好的、③ user 明確要求並附原話)
export const TRIAGE_GATES = Object.freeze(['①', '②', '③'])
export const USER_ITEM_KINDS = new Set(['user-directed', 'user-decision'])
// BL-720 (1):該做的項沒排這一版時收的例外(另加 userHold 欄位);依賴 / human-only 不是這一題的例外(依賴的那一項自己要排這一版)
export const SCHEDULE_EXCEPTION_KINDS = Object.freeze(['user 原話', '外部依賴', '發布後'])
const kindKey = (kind) => (/^user ?原話$/.test(kind) ? 'user 原話' : /^human-?only$/i.test(kind) ? 'human-only' : kind)
const VERSION_IN_TEXT_RE = /0\.1\.0-beta\.(\d+)/

const isGoalTagged = (source) => typeof source?.goal === 'string' || Array.isArray(source?.goal)
/** 同一份正本只建一次接手索引。③ 的來源與「分診不符」必須依同一份原話判斷。 */
export function ownQuoteCheck(doc, coverage) {
  const goals = Array.isArray(coverage?.goals) ? coverage.goals : []
  const goalRows = goals.map(goal => ({
    refs: new Set([goal.from, ...(goal.alsoFrom || []).map(also => also.from)]),
    texts: [goal.text, ...(goal.alsoFrom || []).map(also => also.text)].filter(Boolean).map(squash),
  }))
  // 只有原話的持有項可用自己的目標出處。轉交工作要有針對該工作的原話。
  // 太短的原話不比(governance/backlog/README.md「原話(去空白)少於 8 個字時不拿去比長期目標句」);字數跟對原話那支同一個 QUOTE_MIN_CHARS。
  const matchesGoal = (quote, ownerRef) => {
    const said = squash(quote)
    return said.length >= QUOTE_MIN_CHARS && goalRows.some(row => (!ownerRef || !row.refs.has(ownerRef)) && row.texts.some(text => text.includes(said)))
  }
  const specificTakers = new Set()
  for (const holder of doc.items) {
    for (const row of holder.quoteCoverage || []) {
      const source = holder.source?.[row.source]
      if (!source?.quote || isGoalTagged(source)) continue
      for (const unit of row.state === 'split' ? row.parts : [row]) {
        const text = unit.to ?? [unit.reason ?? '', ...(unit.planned || [])].join('\n')
        const ids = text.match(/BL-\d{3,}/g)
        if (!ids || matchesGoal(unit.text ?? row.sentence ?? source.quote)) continue
        for (const id of ids) if (id !== holder.id) specificTakers.add(id)
      }
    }
  }
  return item => (item.source || []).some((source, index) => !matchesGoal(source.quote, `${item.id} source[${index}]`))
    || (!USER_ITEM_KINDS.has(item.kind) && specificTakers.has(item.id))
}

/** 短句要答得出是哪一題:出處附原題與編號,而且本項自己的 source 有同一句、同一題、同一個編號。 */
function shortQuoteProblems(quote, ref, item) {
  const missing = shortQuoteRefProblem(quote, ref)
  if (missing) return [missing]
  const asked = questionOf(ref)
  const same = (item.source ?? []).some((source) => {
    const own = questionOf(source.ref)
    return squash(source.quote) === squash(quote) && own?.question === asked.question && own.id === asked.id
  })
  return same ? [] : [`原話「${quote}」不到 ${SHORT_QUOTE_CHARS} 個字,而本項自己的 source 沒有同一句、同一個原題、同一個編號的登記(拿別題的短句不算)`]
}
/** userHold 能不能撐「使用者暫緩,沒有新事實」(空陣列 = 能)。 */
export function userHoldProblems(item, quoteIsReal) {
  const hold = item.userHold
  if (!hold?.quote || !hold.ref || !hold.date) return ['這一項沒有 userHold(user 逐字叫暫緩的原話、日期、出處),不能寫使用者暫緩']
  const problems = []
  if (isShortQuote(hold.quote)) problems.push(...shortQuoteProblems(hold.quote, hold.ref, item))
  else if (!(item.source ?? []).some((source) => squash(source.quote).includes(squash(hold.quote)))) problems.push('userHold 的原話不在本項自己的 source,不能確定他說的是這一項')
  else if (!quoteIsReal(hold.quote)) problems.push(`userHold 的原話「${hold.quote.slice(0, 30)}」核對不到(假原話)`)
  // 日期一律對著承載那句話的那一則 source(多則取最新):手填得比較晚,會把「之後他又說過話」蓋掉
  const carried = (item.source ?? []).filter((source) => squash(source.quote).includes(squash(hold.quote))).map((source) => source.date).sort().at(-1)
  if (carried && carried !== hold.date) problems.push(`userHold 的日期 ${hold.date} 跟那句原話在 source 的日期 ${carried} 不一樣,照 source 的寫`)
  if ((item.source ?? []).some((source) => source.date > hold.date)) problems.push(`userHold 是 ${hold.date} 的,本項之後還有更新的 user 原話 —— 不是「${USER_HOLD_BODY}」,照新的那一句處理`)
  return problems
}

/**
 * 一條延後理由合不合格(空陣列 = 合格)。reason = reasonOf(item);ctx:
 *   afterById(依賴要查那一項)、quoteIsReal(原話是真的嗎)、current(這一版的數字,發布後要比;沒給就不比)、
 *   kinds(這一題收哪幾種;預設 DEFERRAL_KINDS)。
 */
export function reasonProblems(reason, item, { afterById, quoteIsReal, current = null, kinds = DEFERRAL_KINDS, coverage = null, hasOwnQuote = null }) {
  const problems = []
  const kind = kindKey(reason.kind)
  if (!kinds.includes(kind)) return [`延後理由種類「${reason.kind}」不認得或這裡不收(這裡收:${kinds.join(' / ')})`]
  if (kind === 'user 原話') {
    const m = /「([^」]+)」\s*[(（]出處[:\uFF1A]\s*([^)）]{2,})[)）]/.exec(reason.body)
    if (!m) problems.push('user 原話格式應為「…」(出處:…)(出處不可空)')
    else if (isShortQuote(m[1])) problems.push(...shortQuoteProblems(m[1], reason.body, item))
    else if (!quoteIsReal(m[1])) problems.push(`原話「${m[1].slice(0, 30)}」不在正本 source(合回點看套用前;CI 另收這個 PR 新記進 source 的)/ 記憶檔 / 本 session 逐字稿裡(假原話)`)
  } else if (kind === '依賴') {
    const ids = reason.body.match(/BL-\d{3,}/g) ?? []
    if (!ids.length) problems.push('依賴要指名是哪一項(BL-###)')
    for (const id of ids) {
      const dep = afterById.get(id)
      if (id === item.id) problems.push('依賴不能指自己')
      else if (!dep) problems.push(`依賴 ${id} 不存在於正本`)
      else if (!isOpen(dep)) problems.push(`依賴 ${id} 已經是 ${dep.status},不能當作還沒完成的依賴`)
    }
  } else if (kind === 'human-only') {
    const id = reason.body.split(/[\s,\uFF0C、;\uFF1B(（]/)[0]
    if (!HUMAN_ONLY_SCOPES.includes(id)) problems.push(`scope「${id}」不在 human-only 集合(${HUMAN_ONLY_SCOPES.join('、')})`)
    else if (!isHumanOnlyItem(item, id)) problems.push(`這一項自己不是 human-only 類:要嘛 kind user-decision 且 scope 等於「${id}」、要嘛 askUser true、要嘛 status blocked 並有 blockedReason —— 只寫 scope id 不算`)
  } else if (kind === '外部依賴') {
    const m = /^(.*?)[;\uFF1B,\uFF0C。]?\s*讀回[:\uFF1A]\s*(.*)$/.exec(reason.body)
    if (!m || squash(m[1]).replace(/[;\uFF1B,\uFF0C。:]/g, '').length < 2) problems.push('外部依賴要寫依賴誰(「<依賴誰>;讀回:<怎麼讀回>」)')
    if (!m || squash(m[2]).length < 2) problems.push('外部依賴要寫讀回方式(「讀回:<怎麼確認對方好了>」)')
  } else if (kind === '發布後') {
    const m = VERSION_IN_TEXT_RE.exec(reason.body)
    if (!m) problems.push('發布後要寫等哪一版發布(0.1.0-beta.N)')
    else {
      const wait = Number(m[1])
      const at = scheduledVersion(item)
      if (current !== null && wait < current) problems.push(`等的 0.1.0-beta.${wait} 已經過去(這一版 ${current})—— 已發布就沒有理由再等`)
      if (at === null || at <= wait) problems.push(`要等 0.1.0-beta.${wait} 發布後才做,本項要排在它之後(「排 0.1.0-beta.${wait + 1}」或更後;現在 ${at === null ? '未排' : `排 ${at}`})`)
    }
  } else if (kind === '使用者暫緩') {
    if (reason.body.replace(/。$/, '') !== USER_HOLD_BODY) problems.push(`使用者暫緩的內容只收「${USER_HOLD_BODY}」;有別的理由就用那一種`)
    problems.push(...userHoldProblems(item, quoteIsReal))
  } else if (kind === '分診不符') {
    // 核對原話來源與明確接手，再看 valueGate 和理由有沒有逐條點到 ①②③(為什麼不符寫得對不對,由規格核對逐項看)
    if (USER_ITEM_KINDS.has(item.kind)) problems.push(`${item.kind} 是 user 交代 / 要 user 拍板的項,不能由 AI 判分診不符移出 —— user 說暫緩就把原話寫進 userHold(governance/backlog/README.md 第 8 條),否則照排`)
    else if ((hasOwnQuote ?? ownQuoteCheck({ items: afterById?.values() ?? [item] }, coverage))(item)) problems.push('這一項有 user 針對它的原話，不能判分診不符。請核對 source 與逐句覆蓋表的接手項')
    else if (item.valueGate !== 'recordOnly') problems.push(`先核對這一項沒有 user 原話且不符 ①②③，才可改成 recordOnly 並以分診不符移出（現在 ${item.valueGate ?? '沒有 valueGate'}）`)
    const missing = TRIAGE_GATES.filter((gate) => !reason.body.includes(gate))
    if (missing.length) problems.push(`分診不符要逐條寫為什麼不符(① 看得到的錯 / ② CI 紅或弄壞既有 / ③ user 針對這一項的原話),缺 ${missing.join('、')}`)
  }
  return problems
}

/**
 * 套用前後兩份正本 → 每一項「往後移」或「新項沒排版」的(含合格與否)。corpusTexts = 額外的逐字稿 / 記憶檔文字。
 * verifyQuote(quote) → boolean:有給就用它判原話是不是真的(quotes 包的 verifyQuotesAgainstTranscripts 接這裡,P6);沒給用本檔的子字串比對(不再擴充)。
 * 判兩種:(1) 套用前有預定版本、套用後變大或變未排;(2) 套用前沒有這一項(新的未結項)、套用後沒有「排 0.1.0-beta.<N>」(S2)。
 * 套用前就沒排的舊項不在這裡判(該做的項有沒有排這一版是 scheduleRequirements 的事,BL-720 (1))。
 */
export function deferrals({ before, after, coverage = null, corpusTexts = [], verifyQuote = null, version = null }) {
  const beforeById = new Map(before.items.map((i) => [i.id, i]))
  const afterById = new Map(after.items.map((i) => [i.id, i]))
  let checkQuote
  const hasOwnQuote = item => (checkQuote ??= ownQuoteCheck(after, coverage))(item)
  const corpus = squash([...before.items.flatMap((i) => (i.source ?? []).map((s) => s.quote)), ...corpusTexts].join('\n'))
  const quoteIsReal = verifyQuote ?? ((q) => corpus.includes(squash(q)))
  const current = versionNumber(version)
  const out = []
  for (const a of after.items) {
    const b = beforeById.get(a.id)
    if (!isOpen(a) || (b && !isOpen(b))) continue
    const to = scheduledVersion(a)
    let from = null
    if (b) {
      from = scheduledVersion(b)
      if (from === null) continue
      if (!(to === null || to > from)) continue
    } else if (to !== null) continue
    const row = { id: a.id, from, to, isNew: !b, title: a.title, problems: [] }
    const reason = reasonOf(a)
    const old = reasonOf(b)
    if (!reason) row.problems.push(b ? `沒有「延後理由(…):…」—— 只准 ${DEFERRAL_KINDS.join(' / ')} 這幾種,「之後再做」不算` : `新的未結項 orderReason 沒有「排 0.1.0-beta.<N>」,也沒有延後理由(${DEFERRAL_KINDS.join(' / ')})—— 不排版 = 沒人管`)
    else if (old && old.text === reason.text && kindKey(reason.kind) !== '使用者暫緩') row.problems.push('延後理由跟套用前一字不差(舊理由不能替這一次的移動背書)')
    else row.problems.push(...reasonProblems(reason, a, { afterById, quoteIsReal, current, hasOwnQuote }))
    out.push(row)
  }
  return out
}

// ── 該做的項要排這一版(BL-720 (1))────────────────────────────────────────────────────────────────────────
// 起因:排程閘原本只看「往後移」與「新項沒排」;2026-12-19 協調者全掃,價值閘 ①②③ 或 user 類的未結項有 52 項沒排這一版
// (版號空白四十多項、還寫排 167 的 2 項),其中 user 叫暫緩的只有 7 項(BL-720 evidence[0])。這一道判「現在的正本」本身,不看差異。
export const MUST_DO_VALUE_GATES = Object.freeze(['①', '②', '③'])
/** 該做的項 = 價值閘 ①②③,或 user 交代 / 要 user 拍板的(user 類沒有價值閘欄,schema allOf)。 */
export const isMustDo = (it) => MUST_DO_VALUE_GATES.includes(it?.valueGate) || it?.kind === 'user-directed' || it?.kind === 'user-decision'

/**
 * 現在的正本裡每一項未結項對「排這一版」的判定(純函式)。version = 這一版的版號字串(packages/design-system/package.json)。
 * 回 [{ id, at, kind: 'past' | 'not-this-version', exempt, problems }]:
 *   past:排在比這一版小的版號(已經過去)—— 一律紅,任何項都一樣(例外不收);
 *   not-this-version:該做(isMustDo)卻沒排這一版(未排或排別版)—— 例外只收 userHold(user 逐字原話叫暫緩)
 *     與延後理由 user 原話 / 外部依賴 / 發布後(reasonProblems 判,user 原話用往後移那一份判法);其餘紅。
 * 合格的例外也列(exempt = 'userHold' 或理由種類,problems 空),給 release:status 印現況數字。
 */
export function scheduleRequirements({ doc, version, corpusTexts = [], verifyQuote = null }) {
  const current = versionNumber(version)
  if (current === null) return []
  const byId = new Map(doc.items.map((i) => [i.id, i]))
  const corpus = squash([...doc.items.flatMap((i) => (i.source ?? []).map((s) => s.quote)), ...corpusTexts].join('\n'))
  const quoteIsReal = verifyQuote ?? ((q) => corpus.includes(squash(q)))
  const out = []
  for (const it of doc.items) {
    if (!isOpen(it)) continue
    const at = scheduledVersion(it)
    if (at !== null && at < current) {
      out.push({ id: it.id, at, kind: 'past', exempt: null, problems: [`排在已經過去的 0.1.0-beta.${at}(這一版 0.1.0-beta.${current})—— 過去的版號一律不收,改排這一版或帶合格理由排之後`] })
      continue
    }
    if (!isMustDo(it) || at === current) continue
    const row = { id: it.id, at, kind: 'not-this-version', exempt: null, problems: [] }
    const reason = reasonOf(it)
    if (it.userHold?.quote && it.userHold?.ref) row.exempt = 'userHold'
    else if (reason && SCHEDULE_EXCEPTION_KINDS.includes(kindKey(reason.kind))) {
      row.problems.push(...reasonProblems(reason, it, { afterById: byId, quoteIsReal, current, kinds: SCHEDULE_EXCEPTION_KINDS }))
      if (!row.problems.length) row.exempt = kindKey(reason.kind)
    } else {
      const gate = it.valueGate ? `價值閘 ${it.valueGate}` : it.kind
      row.problems.push(`該做(${gate})卻${at === null ? '沒排版本' : `排在 0.1.0-beta.${at}`},不是這一版 0.1.0-beta.${current}${reason ? `(延後理由「${reason.kind}」不是這一題收的例外)` : ''}—— 例外只收 userHold(user 逐字原話叫暫緩)與延後理由(${SCHEDULE_EXCEPTION_KINDS.join(' / ')})`)
    }
    out.push(row)
  }
  return out
}

/** scheduleRequirements 只回紅的:每條指名哪一項。 */
export function scheduleRequirementProblems({ doc, version, corpusTexts = [], verifyQuote = null }) {
  return scheduleRequirements({ doc, version, corpusTexts, verifyQuote })
    .filter((r) => r.problems.length)
    .map((r) => `${r.id} ${r.kind === 'past' ? '排在過去的版號' : '該做沒排這一版'}:${r.problems.join(';')}(BL-720 (1);scripts/lib/schedule-deferral.mjs scheduleRequirements)`)
}

// ── 原話的未落地列要有人接(BL-720 (2);M7「接手不取代」:要做的句子不准降成待查)────────────────────────────────
// 起因:登記 user 原話時把「要做」寫成「核對時再找 / 之後開項 / 合回時協調者可補」,沒有任何檢查會紅(BL-720 title)。
// 判的是有沒有指名接手(交付物上的編號),不是理由用了哪些字(M37 第十三種形狀):
//   接手 = 理由 / planned 裡寫「接手 BL-###」或「由 BL-### 接手」的那幾個編號(提到不算:「排在 BL-### 之後」「缺口 → BL-###」不是指名接手;未結,而且排這一版或是該做的項 —— 後者的排程由 scheduleRequirements 管;可以是本項自己,
//          本項沒結就不能收,coverageRequirement 'closed' 擋)或 pkg/b<這一版>-<包名>(這一版的包)。
//   user 叫暫緩(userHold)的項不判(那幾列等 user 開口)。
const PACKAGE_RE = /pkg\/b(\d+)-[A-Za-z0-9][\w-]*/g
const ID_LIST = String.raw`BL-\d{3,}(?:\s*[、,,/]\s*BL-\d{3,})*`
const NAMED_TAKER_RE = new RegExp(`接手\\s*[:\\uFF1A]?\\s*${ID_LIST}|${ID_LIST}\\s*接手?`, 'g')
/** 一個覆蓋單位(列或 split 的一段)的接手判定:回 { takers, problems }。item = 所在的項;byId 全部項;current = 這一版數字。 */
export function coverageTakerProblems(unit, item, { byId, current = null }) {
  const text = [unit.reason ?? '', ...(unit.planned ?? [])].join('\n')
  const ids = [...new Set([...text.matchAll(NAMED_TAKER_RE)].flatMap((m) => m[0].match(/BL-\d{3,}/g)))]
  const takers = []
  const stale = []
  for (const id of ids) {
    const t = byId.get(id)
    if (!t) { stale.push(`${id} 不存在`); continue }
    if (!isOpen(t)) { stale.push(`${id} 已 ${t.status}`); continue }
    const at = scheduledVersion(t)
    if (current === null || at === current || isMustDo(t)) takers.push(id)
    else stale.push(`${id} 只記、沒排這一版(${at === null ? '未排' : `排 ${at}`})`)
  }
  for (const m of text.matchAll(PACKAGE_RE)) {
    if (current === null || Number(m[1]) === current) takers.push(m[0])
    else stale.push(`${m[0]} 不是這一版的包(這一版 0.1.0-beta.${current})`)
  }
  if (takers.length) return { takers, problems: [] }
  return { takers, problems: [stale.length ? `寫的接手都接不住(${stale.join('、')})` : '沒有指名接手(理由寫「接手 BL-###」或 pkg/b<這一版>-<包名>)'] }
}

/**
 * 全部未結項(userHold 除外)的未落地單位(state open)逐一判接手(純函式;只讀正本)。
 * 回 [{ id, row, part, problems }](每個 open 單位一筆,problems 空 = 有人接),給 quoteCoverageProblems 與 release:status 共用。
 */
export function openCoverageUnits(doc, { version = null } = {}) {
  const byId = new Map(doc.items.map((i) => [i.id, i]))
  const current = versionNumber(version)
  const out = []
  for (const it of doc.items) {
    if (!isOpen(it) || it.userHold || !it.quoteCoverage) continue
    it.quoteCoverage.forEach((row, index) => {
      const units = row.state === 'split' ? row.parts.map((p, k) => [p, k]) : [[row, null]]
      for (const [unit, part] of units) {
        if (unit.state !== 'open') continue
        out.push({ id: it.id, row: index, part, sentence: part === null ? row.sentence : unit.text, ...coverageTakerProblems(unit, it, { byId, current }) })
      }
    })
  }
  return out
}

/**
 * 排程閘的全量那一道(BL-720 (2)):每一個未落地卻沒人接的單位一條紅,指名哪一項第幾列(split 寫第幾段)。
 * backlog.mjs quoteCoverageProblems 對同一支 coverageTakerProblems 分兩段生效(規則上線後登記的原話先擋、0.1.0-beta.169 起全擋),
 * 這裡不分新舊 —— 草稿補齊之前的舊資料由這一道在 CI 列出。
 */
export function openCoverageProblems({ doc, version }) {
  if (versionNumber(version) === null) return []
  return openCoverageUnits(doc, { version })
    .filter((u) => u.problems.length)
    .map((u) => `${u.id} 原話未落地列沒人接:第 ${u.row + 1} 列${u.part === null ? '' : `第 ${u.part + 1} 段`}「${u.sentence.length > 24 ? `${u.sentence.slice(0, 24)}…` : u.sentence}」${u.problems.join(';')}(BL-720 (2);scripts/lib/schedule-deferral.mjs coverageTakerProblems)`)
}

/** 只回紅的:每條指名哪一項。 */
export function deferralProblems(options) {
  const target = versionNumber(options.version)
  return deferrals(options)
    .filter((r) => r.problems.length)
    .map((r) => `${r.id} ${r.isNew ? '新項' : `預定版本 ${r.from} → ${r.to ?? '未排'}`}${target !== null && r.from === target ? '(從這一版拿掉)' : ''}:${r.problems.join(';')}(排程不得往後移,除非帶合格的延後理由;scripts/lib/schedule-deferral.mjs)`)
}

/** release:status 用:相對 base 往後移的每一項(含理由是否合格)。 */
export function deferralStatusLines(options) {
  return [...movedStatusLines(options), ...bornLaterStatusLines(options)]
}

/**
 * 新開的未結項一開始就排在這一版之後、又沒寫延後理由(BL-942;使用者 2026-12-22「不得擅自延期」)。
 * 只提醒、不擋:途中新發現預設就是記一行排下一版(work-process.md「派工單」);該做的項由 scheduleRequirements 擋。回編號。
 */
export function bornLaterWithoutReason({ before, after, version = null }) {
  const current = versionNumber(version)
  if (current === null) return []
  const known = new Set(before.items.map((i) => i.id))
  return after.items.filter((i) => isOpen(i) && !known.has(i.id) && !isMustDo(i) && scheduledVersion(i) > current && !reasonOf(i)).map((i) => i.id)
}

function bornLaterStatusLines(options) {
  const ids = bornLaterWithoutReason(options)
  return ids.length ? [`   🔔 新開就排到之後的版本、沒寫延後理由:${ids.length} 項(${ids.join('、')})—— 補上「延後理由(分診不符):① … ② … ③ …」`] : []
}

function movedStatusLines(options) {
  const { after } = options
  const rows = deferrals(options)
  if (!rows.length) return ['   ⓘ 排程往後移:相對 origin/main 沒有任何一項往後移或被拿掉']
  const bad = rows.filter((r) => r.problems.length)
  const lines = [`   ${bad.length ? '🔴' : 'ⓘ'} 排程往後移:相對 origin/main 有 ${rows.length} 項(理由不合格 ${bad.length};合格 = ${DEFERRAL_KINDS.join(' / ')})`]
  for (const r of rows) lines.push(`      ${r.problems.length ? '🔴' : '·'} ${r.id} ${r.isNew ? '新項未排' : `${r.from} → ${r.to ?? '未排'}`}:${r.problems.length ? r.problems.join(';') : `理由 ${reasonOf(after.items.find((i) => i.id === r.id)).kind}`}`)
  return lines
}

/**
 * release:status 防線健康用(BL-720 (4)):現在正本的三類現況數字 —— 該做沒排這一版 / 排在過去的版號 / 原話未落地列沒人接。
 * 紅的逐項列出;合格例外只計數(userHold / 各種理由各幾項)。
 */
export function scheduleHealthLines({ doc, version, corpusTexts = [], verifyQuote = null }) {
  const current = versionNumber(version)
  if (current === null) return [`   ⚠️ 排程現況:量不到(讀不到這一版的版號「${version ?? ''}」)`]
  const req = scheduleRequirements({ doc, version, corpusTexts, verifyQuote })
  const past = req.filter((r) => r.kind === 'past')
  const notThis = req.filter((r) => r.kind === 'not-this-version')
  const notThisBad = notThis.filter((r) => r.problems.length)
  const exempt = {}
  for (const r of notThis) if (r.exempt) exempt[r.exempt] = (exempt[r.exempt] ?? 0) + 1
  const units = openCoverageUnits(doc, { version })
  const noTaker = units.filter((u) => u.problems.length)
  const mark = (n) => (n ? '🔴' : 'ⓘ')
  const lines = [
    `   ${mark(notThisBad.length)} 該做沒排這一版(0.1.0-beta.${current}):${notThisBad.length} 項紅;合格例外 ${Object.entries(exempt).map(([k, n]) => `${k} ${n}`).join('、') || '0'}`,
    ...notThisBad.map((r) => `      🔴 ${r.id}:${r.problems.join(';')}`),
    `   ${mark(past.length)} 排在過去的版號:${past.length} 項`,
    ...past.map((r) => `      🔴 ${r.id} 排 0.1.0-beta.${r.at}`),
    `   ${mark(noTaker.length)} 原話未落地列沒人接:${noTaker.length} 列(未落地列共 ${units.length};user 叫暫緩的項不算)`,
    ...noTaker.slice(0, 20).map((u) => `      🔴 ${u.id} 第 ${u.row + 1} 列${u.part === null ? '' : `第 ${u.part + 1} 段`}:${u.problems.join(';')}`),
  ]
  if (noTaker.length > 20) lines.push(`      …其餘 ${noTaker.length - 20} 列(node scripts/gates/static/schedule-deferral-gate.mjs 逐列列出)`)
  return lines
}

// 記憶檔裡「這一行引的是 user 原話」的標記(0.1.0-beta.168 包 consentrel ⑥):原話 / 逐字 / verbatim,或 user(可帶日期 / 時間)緊接
// 說 / 問 / 糾正 / 定 / 拍板 / 抓 / 截圖怒 / directive / 冒號。「交給 user 決定」這種 AI 寫的句子不算標記(user 與動詞中間不准夾別的字)。
// 改前整份記憶檔都算 user 原話 —— 記憶檔大半是 AI 寫的規則句,抄一句 AI 規則當「user 原話」也會綠。
const USER_VERBATIM_MARKER = /原話|逐字|verbatim|\b(?:user|使用者|擁有者)\s*(?:\d{4}-\d{2}-\d{2}\s*|\d{1,2}-\d{1,2}\s*|\d{1,2}:\d{2}\s*)?(?:多輪|又|再)?(?:說|問|糾正|定|拍板|抓|截圖怒|directive|[::])/i
const QUOTED_FRAGMENT = /「([^「」\n]+)」|“([^“”\n]+)”|"([^"\n]+)"/g
/**
 * 一份記憶檔裡可當「user 原話」的部分:帶 USER_VERBATIM_MARKER 的行裡,「…」/ “…” / "…" 引號內的片段;沒有標記的行、引號外的字都不算。
 * 每段包回「…」再交出去(語料去空白後串接,包著才不會讓前一段的尾巴接下一段的開頭拼出一句不存在的話)。
 */
export function userVerbatimQuotes(text) {
  const out = []
  for (const line of String(text ?? '').split('\n')) {
    if (!USER_VERBATIM_MARKER.test(line)) continue
    for (const m of line.matchAll(QUOTED_FRAGMENT)) out.push(`「${m[1] ?? m[2] ?? m[3]}」`)
  }
  return out.join('\n')
}

/**
 * 額外的逐字原話來源:governance/memory/*.md 裡標明是 user 原話那幾行的引號片段(userVerbatimQuotes;files = merge-point 的 tracked 檔 Map,
 * path → 讀取函式)與環境變數 DEFER_TRANSCRIPT_FILES(逗號分隔的逐字稿檔,整份都算)。
 */
export function corpusTextsFrom({ files = null, readFile = null, env = process.env } = {}) {
  const texts = []
  if (files) for (const [p, read] of files) if (/^governance\/memory\/.+\.md$/.test(p)) texts.push(userVerbatimQuotes(read()))
  for (const f of String(env.DEFER_TRANSCRIPT_FILES ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    try { texts.push(readFile(f)) } catch { /* 讀不到 = 不當作證據,假原話會因此紅 */ }
  }
  return texts
}
