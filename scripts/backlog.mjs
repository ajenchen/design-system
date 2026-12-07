#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「待辦正本 `done` 且 `doneRef` 是版號的項,帳本那一版要有條目」 sha:fc904843f154
// backlog.mjs —— 待辦正本(governance/backlog/items.json)的驗證、單一住處防線、給 user 的視圖產生器。
//
// 為什麼(2026-11-28):repo 沒有「待辦唯一住處」的規定也沒有檢查,每批工作在 git 不追蹤的 tmp/ 交接夾
// 自開清單,repo 內另有規劃文件、m22 / dim74 清單、規格裡的「待 user 決定」段;換交接夾時沒有搬遷核對,
// 「表格一次到位升級」(舊 A101 → BL-011)兩度遺失。規則與 user 原話錨:governance/backlog/README.md。
//
// 用法(由 scripts/governance-build-graph.json 的 backlog stage 呼叫):
//   node scripts/backlog.mjs --generate   驗證正本 → 寫 governance/backlog/user-view.md
//   node scripts/backlog.mjs --check      驗證正本 + 單一住處防線 + 視圖是否最新(governance:check)
//   node scripts/backlog.mjs --selftest   對照組:真實內容要綠、每一種弄壞都要紅
// 有 verifyCmd 的項可由 scripts/verify-backlog.mjs 直接重跑(OPEN / RESOLVED)。

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import { runClosedGit } from './lib/closed-tool-execution.mjs'
import { backlogMentions, compareVersions, LEDGER_REPO_PATH, ledgerSections } from '../packages/design-system/tools/changes/ledger.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ITEMS_PATH = 'governance/backlog/items.json'
export const VIEW_PATH = 'governance/backlog/user-view.md'
export const SCHEMA_PATH = 'infra/governance/schemas/backlog.schema.json'
const VERSION_REF = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/
const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
const USER_KINDS = new Set(['user-directed', 'user-decision'])

// 檔名像待辦清單、但已改成歷史 reference(內容指向 BL 編號)或本身是工具的已提交檔。新增一筆要寫理由。
export const ALLOWED_LIST_FILES = new Map([
  ['governance/planning/m22-citation-backlog.md', '歷史優先序快照;未結的驗證債已搬到 BL-025'],
  ['.claude/tracker/m22-citation-backlog.md', '同上一份的舊版鏡像(本機狀態區);檔頭指向 BL-025'],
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
const BL_REF_RE = /BL-\d{3}/g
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
// user 說開始(要比最後一句保留晚):「可以開始」「現在開始」「開始做吧」「開工」。同一句裡也有保留字樣的不算(「之後才會開始考慮」)。
export const USER_START_QUOTE_RE = /(?:可以|現在|那就|就)開始(?:做|吧|了)?|開始做吧|開工/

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

export function validateBacklog(doc, schema) {
  const errors = []
  // strictRequired 關掉:schema 的 if / then / not 子句只寫 required(欄位定義在上層 properties)。
  const validate = new Ajv2020({ allErrors: true, strict: true, strictRequired: false }).compile(schema)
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
      // 同一句話 = 同一天、同字。只比字會把不同天的短句(例:11-28 與 12-01 各一句「照你建議」)誤判成同一句(2026-12-01)
      const key = `${source.date}|${source.quote.replace(/\s+/g, '')}`
      if (openQuotes.has(key)) fail(errors, `${item.id}: 原話「${source.quote.slice(0, 24)}…」已在未結項 ${openQuotes.get(key)} —— 同一句話只能對應一項`)
      openQuotes.set(key, item.id)
    }
    if (USER_KINDS.has(item.kind)) {
      if (orders.has(item.order)) fail(errors, `${item.id}: order ${item.order} 與 ${orders.get(item.order)} 重複`)
      orders.set(item.order, item.id)
    }
  }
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
    const status = `${STATUS_LABEL[item.status]}${item.blockedReason ? `:${item.blockedReason}` : ''}(查證 ${item.verifiedAt})`
    return `| ${item.order} | ${item.id} | ${kind} | ${escapeCell(item.title)} | 「${escapeCell(excerpt)}」(${latest.date}) | ${escapeCell(status)} | ${escapeCell(item.orderReason)} |`
  })
  return [
    `<!-- @generated by scripts/backlog.mjs --generate from ${ITEMS_PATH}; DO NOT EDIT -->`,
    '# 待辦:給你看的那份',
    '',
    `正本 \`${ITEMS_PATH}\`(規則與錨見同資料夾 \`README.md\`)。這裡只列你交代過要做的與要你拍板的,照建議順序排;同一個根因只有一項。每次拿給你看之前先重跑查證,已解的先改成完成。`,
    '',
    '| 順序 | 編號 | 類別 | 這件事 | 你的原話(最近一則節錄) | 狀態 | 為什麼排這裡 |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    `AI 自己處理中 ${engineeringOpen.length} 項(不列明細,照價值閘分批自動做)。其中 ${askUser} 項 AI 判定要你拍板、還沒正式問過你(下一份決策頁一次問,問了才進上表);${humanOnly} 項卡在只有你能做的動作(需要時只問一個確切動作)。已完成 ${done} 項、不做 ${dropped} 項。`,
    ...(held.length ? ['', `你說先不用管的 ${held.length} 項(不列、不問,你提起時才拿出來):${held.map(item => item.id).join('、')}。`] : []),
    '',
  ].join('\n')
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

// files:[{ path, text }],text 只在需要內容的檔才讀(呼叫端用 getter 延遲讀)。
export function scanSingleHome({ files, registry, knownIds }) {
  const errors = []
  for (const file of files) {
    const base = file.path.split('/').pop()
    if (LIST_EXT_RE.test(base) && LIST_NAME_RE.test(base.replace(LIST_EXT_RE, ''))
      && !file.path.startsWith('governance/backlog/') && !file.path.startsWith('governance/archive/')
      && !ALLOWED_LIST_FILES.has(file.path)) {
      fail(errors, `${file.path}: 檔名像待辦清單 —— 待辦只住 ${ITEMS_PATH}(歷史 reference 才進 scripts/backlog.mjs 的允許清單)`)
    }
    const isSpec = file.path.endsWith('.spec.md')
    const isCode = CODE_EXT_RE.test(file.path) && !file.path.includes('/node_modules/')
    if (!isSpec && !isCode) continue
    const lines = file.text.split('\n')
    lines.forEach((line, index) => {
      const at = `${file.path}:${index + 1}`
      if (isSpec && SPEC_PENDING_RE.test(line) && !/BL-\d{3}/.test(line)
        && !SPEC_PENDING_ALLOWLIST.some(entry => entry.path === file.path && line.includes(entry.includes))) {
        fail(errors, `${at}: 規格的「待 user 決定 / 待決 / 待定」必須帶 BL 編號(題目與狀態只住 ${ITEMS_PATH})`)
      }
      if (isCode && CODE_MARKER_RE.test(line) && !/BL-\d{3}/.test(line)) {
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
        try { return readFileSync(resolve(root, path), 'utf8') } catch { return '' }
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

export function checkRepository(root = ROOT) {
  const doc = readJson(root, ITEMS_PATH)
  const schema = readJson(root, SCHEMA_PATH)
  const errors = validateBacklog(doc, schema)
  if (errors.length) return errors
  const { files, registry } = repositorySnapshot(root)
  errors.push(...scanSingleHome({ files, registry, knownIds: new Set(doc.items.map(item => item.id)) }))
  errors.push(...ledgerBacklogProblems(doc, readJson(root, LEDGER_REPO_PATH)))
  let view = ''
  try { view = readFileSync(resolve(root, VIEW_PATH), 'utf8') } catch { /* 缺檔 = 過期 */ }
  if (view !== renderUserView(doc)) fail(errors, `${VIEW_PATH} 不是最新:跑 npm run governance:generate`)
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
  expect('弄壞:指向不存在的編號', scan([{ path: 'packages/design-system/src/components/X/x.tsx', text: `// 見 ${'BL-'}${'999'}` }]), true)
  expect('弄壞:active 規劃文件含未結表', scan([], { documents: [...snapshot.registry.documents, { path: 'governance/planning/x.md', status: 'active', text: '| id | 項目 | 狀態 |\n|---|---|---|\n| A1 | 某事 | 待做(工程) |' }] }), true)
  const staleView = renderUserView({ ...doc, items: doc.items.slice(1) })
  expect('弄壞:視圖過期(少一項)', staleView === renderUserView(doc) ? [] : ['視圖過期'], true)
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
    // 真實正本:找原話 / evidence 有時機保留的未結項(BL-011),拿掉 userHold → 紅且點名它;帶上 userHold(現行正本有就用原本那份)→ 綠
    const probe = doc.items.find(item => OPEN_STATUSES.has(item.status) && timingHoldWithoutUserHold({ ...item, userHold: undefined }))
    if (!probe) { results.push(false); console.log('FAIL  時機保留真實對照:正本裡找不到原話寫了時機保留的未結項(儀器失效:沒有樣本)') } else {
      const named = (errors) => errors.filter(error => error.startsWith(`${probe.id}: `) && error.includes('userHold 欄位'))
      const unheld = clone(); delete unheld.items.find(item => item.id === probe.id).userHold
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
    const missingId = `BL-${'999'}`
    const withMissing = cloneLedger(); withMissing.releases[newest].noVisibleChange = [...(withMissing.releases[newest].noVisibleChange ?? []), { backlog: [missingId], reason: '對照組。' }]
    expect('弄壞:帳本寫到不存在的編號', delta(ledgerBacklogProblems(doc, withMissing)), true)
    {
      const reopened = clone(); const item = reopened.items.find(x => x.id === olderDone.id); Object.assign(item, { status: 'open', verifiedAt: 'c706cbf7' }); delete item.doneRef
      expect('弄壞:帳本登記解掉的項在正本改回未結', delta(ledgerBacklogProblems(reopened, ledger)), true)
    }
  }
  const failed = results.filter(ok => !ok).length
  console.log(`\n═══ backlog selftest ${results.length - failed}/${results.length} PASS ═══`)
  return failed === 0
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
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
      const errors = checkRepository(root)
      if (errors.length) throw new Error(`${errors.length} problem(s):\n  ${errors.join('\n  ')}`)
      console.log('Backlog PASS: 正本、單一住處、視圖皆一致')
    } else if (mode === '--selftest') {
      if (!selftest(root)) process.exit(1)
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
      console.error('用法: node scripts/backlog.mjs --generate|--check|--selftest|--decisions [--root <dir>]')
      process.exit(2)
    }
  } catch (error) {
    console.error(`Backlog FAIL: ${error.message}`)
    process.exit(1)
  }
}
