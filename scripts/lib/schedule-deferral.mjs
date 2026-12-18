// schedule-deferral.mjs —— 「不把該做的往後排」的判定(純函式;BL-NEW-1,目標缺口 G5)。
//
// @implements AGENTS.md#自主執行 canonical 「**反 pattern**(禁):「省工」「下次再做」「下個 session」」 sha:ca7e5f2b251f
//
// @gate-contract
//   保證: 待辦正本(governance/backlog/items.json)裡某一項「預定版本」往後移、或從這一版拿掉(改成未排)時,
//         套用後的 orderReason 必須帶一條「延後理由」,而且理由是三種合格的之一:
//           (a) user 原話:逐字、附出處,逐字出現在套用前的正本 source / governance/memory/*.md 裡「標明是 user 原話的那一行」的引號片段
//               (userVerbatimQuotes;記憶檔其餘文字是 AI 寫的規則,不算 user 說過)/ 本 session 逐字稿(DEFER_TRANSCRIPT_FILES);
//           (b) 依賴:指名另一項尚未完成(不是 done / dropped)、不是自己的 BL 編號;
//           (c) human-only 邊界的 scope id(AGENTS.md#canonical-decision-authority 那一段的集合,見 HUMAN_ONLY_SCOPES)。
//         理由必須是這一次新寫的(跟套用前 orderReason 裡那一條逐字相同 = 舊理由,不算)。「AI 覺得之後再做」沒有對應格式,等於沒有理由。
//   判對象: 待辦正本的差異(交付物)。不讀回覆文字(M37 第十三種形狀)。
//   紅:   --selftest 造出無理由往後移、理由是假原話、理由指到已完成的項、不在集合的 scope、沿用舊理由 —— 都必須紅並指名哪一項;
//         合格的三種理由與「往前移 / 沒動 / 新項」必須綠。判定只讀傳進來的兩份正本,不看時間與網路。
//   預定版本 = orderReason 第一個「排 0.1.0-beta.<N>」(「原排 …」不算,「原排 166,改排 168」讀 168)(沿用既有欄位與既有寫法,不加欄位;沒有 = 未排)。
// 不改 merge-point.mjs:判定是這裡可 import 的純函式 deferralProblems,由 quotes 包在 merge-point --check-draft / --apply 接上(傳 version、corpusTexts 或 verifyQuote)。
// 預定版本的唯一讀法 = scheduledVersion;要拿它跟版號字串比的用 scheduledVersionLabel(版號字串只在這裡組)。
//   接上的讀者:user-review-page.mjs decisionVersion(決策題的目標版本)與「已定案、下一版做」那一行的預定版;
//   schedule-deferral-gate.mjs selftest 改真實正本的預定版本用 withScheduledVersion(只改 scheduledVersion 讀到的那一處)。
//   待辦標題的「目標 <版號>」不讀(2026-12-16 起;改前 user-review-page.mjs 另讀標題,同一個值兩種讀法)。
// 近親:G-32 / BL-537 管「版本計畫與實際版號對不對得上」(登記);本檔管「該不該排到後面」(理由)。
// 設計依據:AI 推導(kind c),不是業界一手來源的轉述:把「範圍往後移要有權者核可、有理由」套到本 repo 的待辦正本,
//   三種理由對應 AGENTS.md#canonical-decision-authority(user 拍板 / human-only)與依賴順序。2026-12-15 實讀的 Wikipedia Change control、
//   Scope creep、Scrum.org Product Backlog 都不是一手規範來源,且 Scrum.org 那句談的是估大小的取捨、不是排順序,不作依據;PMI 403、Atlassian 404 沒讀到。
//   待辦:BL-NEW-1 evidence 另記「找一手來源(PMBOK / Scrum Guide 原文)再比對」的追蹤。

// human-only scope id 不在這裡另列:唯一正本 = AGENTS.md#canonical-decision-authority 落成的 approval-evidence.mjs humanOnlyAuthorityScopes()
// (2026-12-16 合回點:原本這裡自編 5 個 id,其中 4 個不在正本裡,check-agents-bootstrap A8b 抓出,改成直接讀正本)。
import { humanOnlyAuthorityScopes } from '../../packages/design-system/ds-canonical/fork/launchers/approval-evidence.mjs'

export const HUMAN_ONLY_SCOPES = Object.freeze(humanOnlyAuthorityScopes())

const SCHEDULE_RE = /(?<!原)排\s*(?:在\s*)?(?:DS\s*)?0\.1\.0-beta\.(\d+)/
const MARK_RE = /延後理由[(（]([^)）]+)[)）][::]\s*([^\n]+)/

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

/**
 * 套用前後兩份正本 → 每一項「往後移」或「新項沒排版」的(含合格與否)。corpusTexts = 額外的逐字稿 / 記憶檔文字。
 * verifyQuote(quote) → boolean:有給就用它判原話是不是真的(quotes 包的 verifyQuotesAgainstTranscripts 接這裡,P6);沒給用本檔的子字串比對(不再擴充)。
 * 判兩種:(1) 套用前有預定版本、套用後變大或變未排;(2) 套用前沒有這一項(新的未結項)、套用後沒有「排 0.1.0-beta.<N>」(S2)。
 * 套用前就沒排的舊項不判(180 項裡 167 項歷史上沒排,逐項補不是本閘的事)。
 */
export function deferrals({ before, after, corpusTexts = [], verifyQuote = null }) {
  const beforeById = new Map(before.items.map((i) => [i.id, i]))
  const afterById = new Map(after.items.map((i) => [i.id, i]))
  const corpus = squash([...before.items.flatMap((i) => (i.source ?? []).map((s) => s.quote)), ...corpusTexts].join('\n'))
  const quoteIsReal = verifyQuote ?? ((q) => corpus.includes(squash(q)))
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
    if (!reason) row.problems.push(b ? '沒有「延後理由(…):…」—— 只准 user 原話 / 依賴另一項 / human-only scope 三種,「之後再做」不算' : '新的未結項 orderReason 沒有「排 0.1.0-beta.<N>」,也沒有延後理由(user 原話 / 依賴另一項 / human-only scope)—— 不排版 = 沒人管')
    else if (old && old.text === reason.text) row.problems.push('延後理由跟套用前一字不差(舊理由不能替這一次的移動背書)')
    else if (/^user ?原話$/.test(reason.kind)) {
      const m = /「([^」]{6,})」\s*[(（]出處[::]\s*([^)）]{2,})[)）]/.exec(reason.body)
      if (!m) row.problems.push('user 原話格式應為「…」(出處:…)(原話至少 6 字、出處不可空)')
      else if (!quoteIsReal(m[1])) row.problems.push(`原話「${m[1].slice(0, 30)}」不在正本 source(合回點看套用前;CI 另收這個 PR 新記進 source 的)/ 記憶檔 / 本 session 逐字稿裡(假原話)`)
    } else if (reason.kind === '依賴') {
      const ids = reason.body.match(/BL-\d{3,}/g) ?? []
      if (!ids.length) row.problems.push('依賴要指名是哪一項(BL-###)')
      for (const id of ids) {
        const dep = afterById.get(id)
        if (id === a.id) row.problems.push('依賴不能指自己')
        else if (!dep) row.problems.push(`依賴 ${id} 不存在於正本`)
        else if (!isOpen(dep)) row.problems.push(`依賴 ${id} 已經是 ${dep.status},不能當作還沒完成的依賴`)
      }
    } else if (/^human-?only$/i.test(reason.kind)) {
      const id = reason.body.split(/[\s,,、;;(（]/)[0]
      if (!HUMAN_ONLY_SCOPES.includes(id)) row.problems.push(`scope「${id}」不在 human-only 集合(${HUMAN_ONLY_SCOPES.join('、')})`)
      else if (!isHumanOnlyItem(a, id)) row.problems.push(`這一項自己不是 human-only 類:要嘛 kind user-decision 且 scope 等於「${id}」、要嘛 askUser true、要嘛 status blocked 並有 blockedReason —— 只寫 scope id 不算`)
    } else row.problems.push(`延後理由種類「${reason.kind}」不認得(user 原話 / 依賴 / human-only)`)
    out.push(row)
  }
  return out
}

/** 只回紅的:每條指名哪一項。 */
export function deferralProblems({ before, after, version = null, corpusTexts = [], verifyQuote = null }) {
  const target = versionNumber(version)
  return deferrals({ before, after, corpusTexts, verifyQuote })
    .filter((r) => r.problems.length)
    .map((r) => `${r.id} ${r.isNew ? '新項' : `預定版本 ${r.from} → ${r.to ?? '未排'}`}${target !== null && r.from === target ? '(從這一版拿掉)' : ''}:${r.problems.join(';')}(排程不得往後移,除非帶合格的延後理由;scripts/lib/schedule-deferral.mjs)`)
}

/** release:status 用:相對 base 往後移的每一項(含理由是否合格)。 */
export function deferralStatusLines({ before, after, corpusTexts = [], verifyQuote = null }) {
  const rows = deferrals({ before, after, corpusTexts, verifyQuote })
  if (!rows.length) return ['   ⓘ 排程往後移:相對 origin/main 沒有任何一項往後移或被拿掉']
  const bad = rows.filter((r) => r.problems.length)
  const lines = [`   ${bad.length ? '🔴' : 'ⓘ'} 排程往後移:相對 origin/main 有 ${rows.length} 項(理由不合格 ${bad.length};合格 = user 原話 / 依賴未完成項 / human-only scope)`]
  for (const r of rows) lines.push(`      ${r.problems.length ? '🔴' : '·'} ${r.id} ${r.isNew ? '新項未排' : `${r.from} → ${r.to ?? '未排'}`}:${r.problems.length ? r.problems.join(';') : `理由 ${reasonOf(after.items.find((i) => i.id === r.id)).kind}`}`)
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
