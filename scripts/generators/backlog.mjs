#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「待辦正本 `done` 且 `doneRef` 是版號的項,帳本那一版要有條目」 sha:e9379175a524
 * @implements-reviewed 2026-12-15: 相容政策段這版(0.1.0-beta.166,BL-525)加了「**`fix` 的修法**」一行(7 種,與 LEDGER_FIX_OPS 相同,閘 NC3 比對)、規則 3 改成「外部套件(Radix / TanStack)自己改的名字不是 DS 的舊名」、新增「4. **升級路徑**」(其中「**這一版自帶的升級程式之後能把它建的專案升到下一版**」由共用安裝驗證全新回合的前進實作);「done 的待辦要有帳本條目」那條沒變,本程式判定不用改
 * @implements-reviewed 2026-12-15: 相容政策段這版加的是規則 1 的「外部套件換大版的宣告」一條(「`externalMajors`」「有沒有 `fix` 都要寫」),是條目上給升版指令讀的欄位;本程式守「done 的待辦要有帳本條目」,判定不用改
 * @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「協調者寫回 `review`(`governance/backlog/README.md` 第 11 條)」 sha:4bf51300b546
 * @implements-reviewed 2026-12-16: 「每一包」v21(BL-509 (2))第 1 點加「交件另附逐狀態對照收據」、第 2 點加「有逐狀態對照收據的,逐處差異判原因跟規格對不對得上,對不上 = 做錯」、第 7 點例外加「`scripts/tools/state-compare.mjs` 除外」;本檔引的那句一字未改,判定不用改
 * @implements-reviewed 2026-12-16: 合回 quotes(v19)後 gate-reachability「改到的句子要有著落」逐句交代:第 2 點那一句因句尾加「同時逐列判草稿的」三欄而整句算改到;本檔 quoteCoverageProblems 對已結的 user 類項(coverageRequirement 為 closed)逐列要 review.verdict 為做到,沒寫回 → --check 紅,這是寫回 review 的下限。未結項的判定、核對報告第一張表的樣子、逐列判草稿三欄本檔量不到,登 textOnlyRules
 * @gate-contract
 *   保證: 待辦正本 governance/backlog/items.json 欄位合 schema、同一根因 / 同一句原話只有一項、user 的時機保留寫成 userHold、
 *         待辦只住這裡(單一住處)、做完的對到變更帳本、給 user 的視圖是最新的;user 類待辦的原話每一句逐字、照順序列在逐句覆蓋表,
 *         已落地的列錨點真的在 repo 追蹤的檔裡、去處接得住,做完的項每一句都落地或有去處而且有核對判定「做到」(README 第 8 / 10 / 11 條);
 *         目標缺口表(goal-coverage.json)塊的原話片段逐字出自目標原話、每個缺口指向存在且未結的待辦、現有手段的 檔:行 在(README「四個檔」);
 *         user 類項上的判定(decisions)每筆點名該項每一則原話、相關 / 衝突的片段逐字、衝突交到還沒拍板的 user 題,evidence 的判定字樣指到判定紀錄(README 第 12 條);
 *         正本裡宣稱是原話的字逐字在 source,2026-12-15 之後登記的原話那幾列覆蓋表理由逐字引一段原話(README 第 11 條「原話進正本」;BL-314)
 *   紅: --selftest 對真實正本與合成正本每一種壞法各弄壞一次(拿掉原話 / doneRef / 證據、id 重複、同句兩項、少一句、併句、換字、
 *       落地檔不在或在 tmp/、錨點不在、做完卻有未落地 / 待合回 / 缺判定、分段漏字、去處不存在或 dropped、帳本漏登、
 *       判定少點一則 / 重複 / 片段換字 / 衝突去處已拍板、evidence 判定字樣沒指到紀錄、宣稱的原話換字、新登記原話那列理由沒引或引錯原話…),每一種都必須紅並指名該項;
 *       真實正本拿掉某項覆蓋表最後一列、拿掉做完項一列的判定,必須指名該項;BL-011 的判定只點 source[7](錨例)必須紅並點名 source[6]
 *   綠: 真實正本原樣、合成的合格樣本(含進行中的待合回 / 未落地、分段每段都有去處、歷史項沒有表)必須綠;判定只讀 repo 檔案與 git ls-files,
 *       不看時間與網路,重跑結果相同
 */
// backlog.mjs —— 待辦正本(governance/backlog/items.json)的驗證、單一住處防線、給 user 的視圖產生器。
//
// 為什麼(2026-11-28):repo 沒有「待辦唯一住處」的規定也沒有檢查,每批工作在 git 不追蹤的 tmp/ 交接夾
// 自開清單,repo 內另有規劃文件、m22 / dim74 清單、規格裡的「待 user 決定」段;換交接夾時沒有搬遷核對,
// 「表格一次到位升級」(舊 A101 → BL-011)兩度遺失。規則與 user 原話錨:governance/backlog/README.md。
//
// 用法(由 scripts/data/governance-build-graph.json 的 backlog stage 呼叫):
//   node scripts/generators/backlog.mjs --generate   驗證正本 → 寫 governance/backlog/user-view.md
//   node scripts/generators/backlog.mjs --check      驗證正本 + 單一住處防線 + 視圖是否最新 + 目標缺口表(governance:check)
//   node scripts/generators/backlog.mjs --selftest   對照組:真實內容要綠、每一種弄壞都要紅
//   node scripts/generators/backlog.mjs --scaffold BL-xxx   印出該項「原話逐句覆蓋」的列(切句照 splitSentences;已有的列保留狀態)
//   node scripts/generators/backlog.mjs --brief BL-xxx [BL-yyy …]   印出派工 / 核對用的規格基準:user 類 = 原話逐字 + 逐句覆蓋表(+ 判定紀錄,不是基準);其餘 = 該項全文(派工單引這份全文,不另寫規格摘要、不指定只看幾列)
// 有 verifyCmd 的項可由 scripts/tools/verify-backlog.mjs 直接重跑(OPEN / RESOLVED)。

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import { runClosedGit } from '../lib/closed-tool-execution.mjs'
import { hasWords, orderedPartsLeftover, splitSentences, wordsOf } from '../lib/sentence-segments.mjs'
import { backlogMentions, compareVersions, LEDGER_REPO_PATH, ledgerSections } from '../../packages/design-system/tools/changes/ledger.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { locateQuote, parseAnchoredRef, verifyAnchoredRef } from '../lib/anchored-ref.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const ITEMS_PATH = 'governance/backlog/items.json'
export const VIEW_PATH = 'governance/backlog/user-view.md'
export const SCHEMA_PATH = 'infra/governance/schemas/backlog.schema.json'
const VERSION_REF = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/
const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
const USER_KINDS = new Set(['user-directed', 'user-decision'])

// 檔名像待辦清單、但已改成歷史 reference(內容指向 BL 編號)或本身是工具的已提交檔。新增一筆要寫理由。
export const ALLOWED_LIST_FILES = new Map([
  ['governance/planning/m22-citation-backlog.md', '歷史優先序快照;未結的驗證債已搬到 BL-025'],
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
// user 說開始(要比最後一句保留晚):「可以開始」「現在開始」「開始做吧」「開工」「順便開始」。同一句裡也有保留字樣的不算(「之後才會開始考慮」)。
// 「順便開始」:2026-12-13 BL-011 user 原話「可以照這個順序然後順便開始表格的那個待辦（升級研究）…」—— 用詞清單是 AI 列的,
// user 實際說開始的字樣不在清單裡就會把已放行的項判成仍暫緩(M37:清單代替「user 有沒有說開始」),照實際原話補。
export const USER_START_QUOTE_RE = /(?:可以|現在|那就|就|順便)開始(?:做|吧|了)?|開始做吧|開工/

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

// ── 原話逐句覆蓋(README 第 11 條;BL-314,2026-12-07)──────────────────────────────────────────────────────
// 起因:BL-279 的原話「同一項領域的檢查等內容是否都要確保有足夠SSOT?這樣所有檢查等才能最新？」被 AI 的設計草稿縮成
// 「門檻數字讀 spec / token」,規格核對又拿 AI 的對照表當基準,縮窄一路沒人抓到(user 2026-12-07:「所以可能是AI沒有強調到SSOT?」)。
// 這一道讓 user 類待辦的原話每一句都逐字列進表、各自對到落地處或寫明去處;做完的每一句都要有落地處與核對判定。
//
// 切句(splitSentences)與分段驗法住 scripts/lib/sentence-segments.mjs(與 @takes-over 逐句覆蓋同一支,BL-328);這裡原樣轉出給既有呼叫端。
export { splitSentences }

/** 一項的原話應有的列(source 序號 + 逐字句子),照原話順序。 */
export function expectedCoverageRows(item) {
  return (item.source || []).flatMap((source, index) => splitSentences(source.quote).map(sentence => ({ source: index, sentence })))
}

// 本規則從這一版起生效:更早做完的 user 類項(doneRef 是更早的版號)是歷史,不回頭補表。
export const COVERAGE_FROM_VERSION = '0.1.0-beta.161'
// doneRef 寫 commit(不是版號)的歷史項:版號比不出先後,逐項列出、附理由;只收本規則生效前就做完的,新項不得加進來。
export const HISTORICAL_COMMIT_DONE = new Map([
  ['BL-001', 'doneRef 3f49fd18 是分支 commit(squash 合併後 main 查不到),原話 2026-11-27 / 28,早於本規則'],
])
const LANDING_AT_RE = /^([^\s:]+):(\d+)(?:[–-](\d+))?$/

/**
 * 這一項要不要有覆蓋表、要多齊:
 *   'none'   不是 user 類;或本規則生效前做完的歷史項;或 user 說不做的(dropped + userHold)
 *   'closed' done、或沒有 userHold 的 dropped(AI 收掉 user 交代的項,每一句都要交代去處)—— 每一句都要落地或有去處,而且每一列有核對判定「做到」
 *   'open'   open / in-progress / blocked —— 表要在、句子要齊;已落地的列要驗得過,其餘可以是「待合回」或「未落地」
 */
export function coverageRequirement(item) {
  if (!USER_KINDS.has(item.kind)) return 'none'
  if (item.status === 'dropped') return item.userHold ? 'none' : 'closed'
  if (item.status !== 'done') return 'open'
  if (VERSION_REF.test(item.doneRef ?? '')) return compareVersions(item.doneRef, COVERAGE_FROM_VERSION) < 0 ? 'none' : 'closed'
  return HISTORICAL_COMMIT_DONE.has(item.id) ? 'none' : 'closed'
}

/**
 * 原話逐句覆蓋的問題清單(空 = 符合)。
 * files:Map<repo 相對路徑, () => 檔案文字>(只收 git 追蹤或未忽略的檔;tmp/ 交接夾不算落地處)。
 */
export function quoteCoverageProblems(doc, files, legacyAnchors = new Set()) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  const textCache = new Map()
  const textOf = (path) => {
    if (!files.has(path)) return null
    if (!textCache.has(path)) textCache.set(path, files.get(path)())
    return textCache.get(path)
  }
  for (const item of doc.items) {
    const requirement = coverageRequirement(item)
    const rows = item.quoteCoverage
    if (!rows) {
      if (requirement !== 'none') fail(errors, `${item.id}: 缺 quoteCoverage(原話逐句覆蓋,README 第 11 條)—— 跑 node scripts/generators/backlog.mjs --scaffold ${item.id} 取得逐字句子,每一句對到落地處(檔:行 + 錨點)或寫明去處`)
      continue
    }
    if (!USER_KINDS.has(item.kind)) { fail(errors, `${item.id}: quoteCoverage 只給 user 類(user-directed / user-decision)`); continue }
    const expected = expectedCoverageRows(item)
    const length = Math.max(expected.length, rows.length)
    let sentencesMatch = true
    for (let index = 0; index < length; index += 1) {
      const want = expected[index]
      const got = rows[index]
      if (want && got && want.source === got.source && want.sentence === got.sentence) continue
      sentencesMatch = false
      if (!got) fail(errors, `${item.id}: 原話 source[${want.source}] 的「${want.sentence}」沒有列進 quoteCoverage(第 ${index + 1} 列起缺)`)
      else if (!want) fail(errors, `${item.id}: quoteCoverage 第 ${index + 1} 列「${got.sentence}」不是原話的句子(多出來的列)`)
      else fail(errors, `${item.id}: quoteCoverage 第 ${index + 1} 列應為 source[${want.source}]「${want.sentence}」,實際 source[${got.source}]「${got.sentence}」—— 句子要逐字、照順序,不得合併、拆開或換字(切句規則見 scripts/generators/backlog.mjs splitSentences)`)
      break
    }
    if (!sentencesMatch) continue
    // 覆蓋表理由逐字引原話(BL-314 規格核對 2026-12-15 M2):原話登記日在 QUOTE_CLAIM_AFTER 之後的列 —— 舊列不追溯;
    // 合回工具另對「這次草稿動到的列」跑同一支(merge-point.mjs)
    const freshRows = rows.map((_, index) => index).filter(index => (item.source?.[rows[index].source]?.date ?? '') > QUOTE_CLAIM_AFTER)
    for (const message of coverageReasonProblems(item, freshRows)) fail(errors, message)
    // 一個單位 = 一列,或 split 列裡的一段:已落地要驗得過、去處要接得住;做完的項不准有待合回 / 未落地
    // 錨點 = 檔 + 逐字句,恰好一次(scripts/lib/anchored-ref.mjs,唯一定位法;行號只是提示、不比)。unique 過渡:唯一規則生效前
    // 就已經不唯一的舊債(legacyAnchors = LANDED_UNIQUE_BASE 那一版正本的「項 + 檔 + 錨點句」,而且那句在那一版的檔裡就出現 ≥ 2 次)先不紅;
    // 其餘一律唯一(舊列改了錨點、基準唯一後來檔裡多出同一句,都算新的)。--check 印出還有幾處,0 處時拿掉這個分支
    const checkUnit = (unit, at) => {
      if (unit.state === 'landed') {
        for (const landing of unit.landed) {
          const match = LANDING_AT_RE.exec(landing.at)
          if (!match) { fail(errors, `${at} 落地處「${landing.at}」格式要是 檔:行 或 檔:行–行`); continue }
          const [, path, first, last] = match
          const text = textOf(path)
          if (text === null) { fail(errors, `${at} 落地處 ${path} 不在 repo 追蹤的檔裡(交接夾 tmp/ 不算落地處)`); continue }
          const unique = !legacyAnchors.has(landedAnchorKey(item.id, path, landing.anchor))
          const anchored = verifyAnchoredRef({ path, hint: [Number(first), Number(last ?? first)], quote: landing.anchor }, textOf, { unique })
          if (anchored.ok) continue
          if (anchored.count > 1) fail(errors, `${at} 錨點「${landing.anchor}」${anchored.problem}`)
          else fail(errors, `${at} 錨點「${landing.anchor}」不在 ${path} 裡 —— 落地的內容被改掉或刪掉了,重新對到落地處(實作者搬到別的檔:草稿寫新落地處後跑 node scripts/gates/static/merge-point.mjs --apply-landing <草稿>,只套 at / anchor)`)
        }
      } else if (unit.state === 'out-of-scope') {
        const target = items.get(unit.to)
        if (!target) fail(errors, `${at} 去處 ${unit.to} 不存在`)
        else if (unit.to === item.id) fail(errors, `${at} 去處不能是自己`)
        else if (target.status === 'dropped') fail(errors, `${at} 去處 ${unit.to} 已 dropped —— 這一句就沒有任何地方接住`)
      } else if (requirement === 'closed') {
        fail(errors, `${at} 狀態「${unit.state}」—— ${item.status} 的項每一句(與 split 的每一段)都要已落地(landed)或寫明去處(out-of-scope);「待合回」與「未落地」只准出現在未結項`)
      }
    }
    rows.forEach((row, index) => {
      const at = `${item.id}: quoteCoverage 第 ${index + 1} 列「${row.sentence.length > 24 ? `${row.sentence.slice(0, 24)}…` : row.sentence}」`
      if (row.state === 'split') {
        // 一句裡有好幾個要求、各自落在不同地方:每一段逐字、照順序、不重疊,段與段之間只准剩標點與空白(沒有任何一段要求被丟掉)
        const { misplaced, leftover } = orderedPartsLeftover(row.sentence, row.parts.map(part => part.text))
        if (misplaced !== null) { fail(errors, `${at} 分段「${misplaced}」不是這一句在上一段之後的逐字片段(要逐字、照順序、不重疊)`); return }
        if (hasWords(leftover)) fail(errors, `${at} 分段沒蓋到「${wordsOf(leftover)}」—— 一句裡每一段要求都要在某一段裡(段與段之間只准剩標點與空白)`)
        row.parts.forEach((part, partIndex) => checkUnit(part, `${at} 第 ${partIndex + 1} 段「${part.text.length > 16 ? `${part.text.slice(0, 16)}…` : part.text}」`))
      } else checkUnit(row, at)
      if (requirement === 'closed' && row.review?.verdict !== '做到') {
        fail(errors, `${at} 沒有核對判定「做到」(review)—— ${item.status} 的項每一句都要經規格核對逐列判定(rules/work-process.md 第 2 點:核對報告第一張表 = 本表逐列判定)`)
      }
    })
  }
  return errors
}

// ── 判定逐則點名原話(README 第 12 條;BL-502,2026-12-14)──────────────────────────────────────────────────
// 起因:協調者在 BL-011 上一天三個判定(Tab 順序、表格結構採甲、BL-483 的 Space 時機)都沒有逐則對該項全部原話 ——
// 結構採甲只引了實作者的量測,漏了 source[6]「標竿訂好之後就是直接照著跑」;判定只寫在 evidence 的散文裡,沒有任何機器看得到漏了哪一則。
// 這一道讓判定寫成 decisions 的一筆、點名本項每一則 source(相關 / 無關 / 衝突),少一則就紅;user 補了一則新原話,每筆判定都要補判那一則。
// 機器只擋下限:判得對不對(相關判成無關、怎麼守寫得空泛)靠規格核對逐列看。
// evidence 裡寫了協調者判定字樣、卻沒指到判定紀錄 → 紅(只看規則上線之後的條目;字樣清單取自正本實際用過的寫法,
// 換個說法寫就抓不到 —— 這是交付物(正本)上的字面代理,README 第 12 條「靠人」那一句照實寫)。
export const DECISION_MARKER_RE = /協調者(?:自己)?(?:的)?(?:判定|決定|拍板|裁示)|協調者答|(?:判定|決定)[((]協調者/
const DECISION_REF_RE = /判定紀錄\s*((?:D\d+\s*[、,,和與及]?\s*)+)/g
// @value-source: governance/backlog/README.md:40 「2026-12-14 之後(2026-12-15 起)」
export const DECISION_MARKER_AFTER = '2026-12-14'
const clip = (text, length = 24) => (text.length > length ? `${text.slice(0, length)}…` : text)

/**
 * 判定紀錄的問題清單(純函式;空 = 符合)。只讀正本本身,不讀檔。
 * markerAfter:evidence 判定字樣只看日期在這一天之後的條目(條目裡第一個 YYYY-MM-DD;沒寫日期的照看)。
 */
export function decisionProblems(doc, { markerAfter = DECISION_MARKER_AFTER } = {}) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  for (const item of doc.items) {
    const decisionIds = new Set()
    for (const decision of item.decisions || []) {
      const at = `${item.id}: 判定 ${decision.id}「${clip(decision.topic)}」`
      if (decisionIds.has(decision.id)) fail(errors, `${at} 的 id 重複`)
      decisionIds.add(decision.id)
      const named = new Map()
      for (const check of decision.sourceChecks) {
        const other = check.item !== undefined
        const where = other ? `${check.item} source[${check.source}]` : `source[${check.source}]`
        if (other && check.item === item.id) { fail(errors, `${at} 的 ${where} 寫了 item = 自己 —— 本項的原話不寫 item`); continue }
        const target = other ? items.get(check.item) : item
        if (!target) { fail(errors, `${at} 判了 ${where},${check.item} 不在正本`); continue }
        const quote = target.source?.[check.source]?.quote
        if (typeof quote !== 'string') { fail(errors, `${at} 判了 ${where},這一則原話不存在`); continue }
        if (!other) named.set(check.source, (named.get(check.source) ?? 0) + 1)
        if (check.quote !== undefined && !quote.includes(check.quote)) {
          fail(errors, `${at} 對 ${where} 引的「${clip(check.quote, 30)}」不是那一則原話的逐字片段 —— 相關 / 衝突要引原話本身(不改字、不意譯),證明判的是那一則`)
        }
        if (check.verdict === '衝突') {
          const to = items.get(check.to)
          if (!to) fail(errors, `${at} 對 ${where} 判衝突,交 user 的去處 ${check.to} 不在正本`)
          else if (to.kind !== 'user-decision' && to.askUser !== true) fail(errors, `${at} 對 ${where} 判衝突,去處 ${check.to} 是 ${to.kind}、不是交 user 的項(user-decision 或 askUser)`)
          else if (!OPEN_STATUSES.has(to.status)) fail(errors, `${at} 對 ${where} 判衝突,去處 ${check.to} 已 ${to.status} —— user 拍板了就照答覆把這一則改判「相關」、寫怎麼守;不做了就重判`)
        }
      }
      const missing = (item.source || []).map((_, index) => index).filter(index => !named.has(index))
      if (missing.length) {
        fail(errors, `${at} 沒有判 ${missing.map(index => `source[${index}]`).join('、')} —— 每筆判定要點名本項每一則原話(相關:引逐字片段 + 怎麼守;無關:寫理由;衝突:引片段 + 交 user 的去處);user 補了新原話,每筆判定都要補判那一則(README 第 12 條)`)
      }
      const repeated = [...named].filter(([, count]) => count > 1).map(([index]) => `source[${index}]`)
      if (repeated.length) fail(errors, `${at} 重複判了 ${repeated.join('、')} —— 一則一列`)
      for (const ref of decision.refs || []) if (!items.has(ref)) fail(errors, `${at} 的 refs 指向不存在的 ${ref}`)
    }
    if (!USER_KINDS.has(item.kind)) continue
    ;(item.evidence || []).forEach((entry, index) => {
      // 指到的判定紀錄一律要在(不論日期);判定字樣沒指到紀錄只看上線之後的條目
      const refs = [...entry.matchAll(DECISION_REF_RE)].flatMap(match => match[1].match(/D\d+/g))
      for (const ref of refs) if (!decisionIds.has(ref)) fail(errors, `${item.id}: evidence[${index}] 指的判定紀錄 ${ref} 不在本項 decisions`)
      const marker = DECISION_MARKER_RE.exec(entry)
      if (!marker || refs.length) return
      const date = /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0]
      if (date && date <= markerAfter) return
      fail(errors, `${item.id}: evidence[${index}] 寫了「…${entry.slice(Math.max(0, marker.index - 8), marker.index + marker[0].length + 12)}…」,卻沒指到判定紀錄 —— user 類項上的判定寫成 decisions 的一筆(點名每一則 source),evidence 寫「判定紀錄 D<n>」指過去(README 第 12 條)`)
    })
  }
  return errors
}

// ── 正本裡宣稱是原話的字要逐字在 source(README 第 11 條「原話進正本」;BL-314 (1),2026-12-15)──────────────────────────
// 起因:user 說的話有沒有逐字進 source 只靠登記的人;AI 的整理(標題、建議、排序理由、覆蓋表理由、證據)會把原話寫成摘要,
// 再寫一句「原話「…」」或「「…」在 BL-xxx source」,讀的人就把摘要當原話(2026-12-15 BL-540 把原話改寫成相反的意思,source[2])。
// 這一道只看交付物(正本)本身,判兩種寫法:
//   (a)「「X」在 BL-xxx source[n]」:X 要逐字在那一項的 source[n](沒寫 [n] = 那一項任一則 source / userHold);不分日期、不分狀態;
//   (b)「原話「X」」(原話後面只准接「是 / 為」、一段括號註記(例「原話(逐字,問句):」)、冒號):X 要逐字在正本任一項的
//       source / userHold / parts.userQuote —— 原話先登記進某一項的 source 再引。
//       範圍:未結項的 title / suggestion / orderReason / 覆蓋表 reason 與沒寫日期的 evidence,以及任何一項 evidence 裡日期在
//       QUOTE_CLAIM_AFTER 之後的條目(條目裡第一個 YYYY-MM-DD)。舊條目不追溯:上線時正本裡這種寫法有 60 筆左右引的是沒登記的話(多半是工程項
//       evidence 裡的 user / 擁有者原話),逐筆補登要對對話紀錄,交給登記工具(merge-point.mjs --apply 對本機對話紀錄)往後擋。
// 逐字 = 拿掉空白(⏎ 也算空白)後相同;引文裡的刪節號(… / ...)是「中間省略」:各段依序都在同一則原話裡才算。
// 靠人的(README 第 11 條照實寫):不寫「原話」、不寫「在 BL-xxx source」的轉述或摘要抓不到;引得對、意思被改反(斷章)抓不到。
// @value-source: governance/backlog/README.md:34 「2026-12-15 之後(2026-12-16 起)」
export const QUOTE_CLAIM_AFTER = '2026-12-15'
/**
 * 落地錨點要唯一的基準(0.1.0-beta.167 規格核對 M3:直接量「這個錨點在唯一規則生效前就已經不唯一」,取代以原話登記日代替的寫法 ——
 * 登記日早的列在規則生效後改了錨點,舊寫法仍放它過渡):唯一規則合進 main 之前的 main(0.1.0-beta.166 發版合併 #200)。
 * 過渡只放那一版就有的舊債:正本已有這個「項 + 檔 + 錨點句」,而且那一句在那一版的檔裡就出現 ≥ 2 次(第二輪核對:只看「正本有這把鑰匙」
 * 會連「基準唯一、後來檔裡多出同一句」也放過 —— 代理,M37);其餘一律唯一。用固定 commit、不讀當下的 origin/main:合併後 origin/main 就含新列,
 * 新列會跟著變成過渡;治理重產的暫存工作區也只借得到物件(alternates)、沒有分支 ref。讀不到這個 commit(淺 clone)= 量不到,照紅。
 */
export const LANDED_UNIQUE_BASE = 'd944c7adb3d5d4323b1d82df673a6c187d90b4ea'
export const landedAnchorKey = (itemId, path, anchor) => `${itemId}\u0000${path}\u0000${anchor}`
/** 一份正本裡每個已落地錨點的「項 + 檔 + 錨點句」(純函式;split 的每一段也算)。 */
export function landedAnchorKeys(doc) {
  const keys = new Set()
  for (const item of doc?.items ?? []) for (const row of item.quoteCoverage || []) for (const unit of row.state === 'split' ? row.parts || [] : [row]) {
    if (unit.state !== 'landed') continue
    for (const landing of unit.landed || []) {
      const match = LANDING_AT_RE.exec(landing.at)
      if (match) keys.add(landedAnchorKey(item.id, match[1], landing.anchor))
    }
  }
  return keys
}
/**
 * 基準那一版就已經不唯一的鑰匙(純函式):baseDoc 的每一把「項 + 檔 + 錨點句」,只留那一句在 baseTextOf(path)(基準那一版的檔)裡出現 ≥ 2 次的。
 * baseTextOf 回 null(基準那一版沒有這個檔)→ 不留(那時就不在,談不上舊債)。
 */
export function legacyDuplicateAnchors(baseDoc, baseTextOf) {
  const keys = new Set()
  for (const key of landedAnchorKeys(baseDoc)) {
    const [, path, anchor] = key.split('\u0000')
    const text = baseTextOf(path)
    if (text !== null && locateQuote(text, anchor).count >= 2) keys.add(key)
  }
  return keys
}
// LANDED_UNIQUE_BASE 是完整的 commit 編號,那一版的內容不會變:同一個 repo 在同一個行程裡只讀一次(merge-point 一次合回 / --selftest 會呼叫幾十次,
// 每次 git show 再逐檔找重複約 2 秒,0.1.0-beta.167 的 Verify static (b) 因此超時)。讀不到照丟錯、不留快取;回傳複本,呼叫端改了也不影響下一次。
const legacyLandedAnchorsCache = new Map()
/** LANDED_UNIQUE_BASE 那一版就已經不唯一的已落地錨點(正本與檔都讀那一版)。讀不到正本 → 丟錯(呼叫端照紅:量不到不是過渡)。 */
export function readLegacyLandedAnchors(root = ROOT) {
  const key = `${root}\u0000${LANDED_UNIQUE_BASE}`
  if (!legacyLandedAnchorsCache.has(key)) legacyLandedAnchorsCache.set(key, computeLegacyLandedAnchors(root))
  return new Set(legacyLandedAnchorsCache.get(key))
}
function computeLegacyLandedAnchors(root) {
  const show = (path) => runClosedGit(['show', `${LANDED_UNIQUE_BASE}:${path}`], { cwd: root, maxOutputBytes: 64 * 1024 * 1024, timeoutMs: 30_000 })
  const result = show(ITEMS_PATH)
  if (result.error || result.status !== 0) throw new Error(`讀不到 ${LANDED_UNIQUE_BASE.slice(0, 8)}(唯一規則生效前的 main)的 ${ITEMS_PATH}(${String(result.stderr || result.error?.message || result.status).trim().slice(0, 120)})—— 淺 clone 請補抓歷史;量不到哪些是舊錨點,不是全部過渡`)
  const cache = new Map()
  const baseTextOf = (path) => {
    if (!cache.has(path)) {
      const file = show(path)
      if (file.error) throw new Error(`讀 ${LANDED_UNIQUE_BASE.slice(0, 8)}:${path} 失敗(${file.error.message})—— 量不到是不是舊債,不是過渡`)
      cache.set(path, file.status === 0 ? String(file.stdout) : null)
    }
    return cache.get(path)
  }
  return legacyDuplicateAnchors(JSON.parse(result.stdout), baseTextOf)
}
const QUOTE_FRAGMENT_RE = /「([^「」]{2,})」/g
const QUOTE_CLAIM_TARGET_RE = /^[^「」。;;\n]{0,8}?在\s*(BL-\d{3})\s*(?:的\s*)?source(?:\[(\d+)\])?/
const ORIGINAL_MARKER_RE = /原話(?:是|為)?(?:[((][^「」()()\n]{0,16}[))])?\s*[::]?\s*$/u
const squash = (text) => String(text).replace(/⏎/g, '').replace(/\s+/gu, '')
/** 引文(可含刪節號)逐字在 texts 某一則裡:各段依序出現在同一則。 */
export function fragmentInQuotes(fragment, texts) {
  const pieces = squash(fragment).split(/…+|\.{3,}/u).filter(Boolean)
  if (!pieces.length) return true
  return texts.some((text) => {
    const hay = squash(text)
    let at = 0
    for (const piece of pieces) {
      const found = hay.indexOf(piece, at)
      if (found < 0) return false
      at = found + piece.length
    }
    return true
  })
}
const quotesOfItem = (item) => [...(item.source || []).map(source => source.quote), ...(item.userHold ? [item.userHold.quote] : []), ...(item.parts || []).filter(part => part.userQuote).map(part => part.userQuote)]

/**
 * 覆蓋表理由逐字引原話(README 第 11 條;BL-314 evidence「至少:覆蓋表每列理由逐字引一段原話,規格核對逐列對原話判,不對摘要判」)。
 * 指定的列(與 split 的每一段)要有 reason,而且 reason 裡至少一段「…」是那一列 source[n] 原話的逐字子字串(拿掉空白後比,不收刪節號)。
 * 機器只擋「理由沒有錨在原話上」;理由跟原話意思相反判不了(BL-540 那一型),靠規格核對逐列對原話判。純函式,回傳訊息清單。
 */
export function coverageReasonProblems(item, rowIndexes, where = item.id) {
  const errors = []
  for (const index of rowIndexes) {
    const row = item.quoteCoverage?.[index]
    if (!row) continue
    const quote = item.source?.[row.source]?.quote ?? ''
    const units = row.state === 'split' ? (row.parts || []).map((part, partIndex) => ({ unit: part, label: `第 ${index + 1} 列第 ${partIndex + 1} 段` })) : [{ unit: row, label: `第 ${index + 1} 列` }]
    for (const { unit, label } of units) {
      const fragments = [...String(unit.reason ?? '').matchAll(QUOTE_FRAGMENT_RE)].map(match => match[1])
      if (fragments.some(fragment => squash(quote).includes(squash(fragment)))) continue
      fail(errors, `${where}: quoteCoverage ${label}的 reason ${unit.reason ? '沒有任何一段「…」是' : '沒寫(要引一段'} source[${row.source}] 原話的逐字片段${unit.reason ? '' : ')'} —— 理由先引這一列對到的那段原話(「…」逐字、不刪節),再寫怎麼做到;核對逐列對原話判,不對摘要判(README 第 11 條;BL-314)`)
    }
  }
  return errors
}

/** 正本裡宣稱是原話的字(上面 (a)(b))的問題清單(純函式;空 = 符合)。 */
export function quoteClaimProblems(doc, { after = QUOTE_CLAIM_AFTER } = {}) {
  const errors = []
  const items = new Map(doc.items.map(item => [item.id, item]))
  const allQuotes = doc.items.flatMap(quotesOfItem)
  for (const item of doc.items) {
    const open = OPEN_STATUSES.has(item.status)
    const fields = [['title', item.title], ['suggestion', item.suggestion], ['orderReason', item.orderReason]]
      .filter(([, text]) => text).map(([where, text]) => ({ where, text, original: open }))
    ;(item.quoteCoverage || []).forEach((row, index) => {
      if (row.reason) fields.push({ where: `quoteCoverage 第 ${index + 1} 列 reason`, text: row.reason, original: open })
      ;(row.parts || []).forEach((part, partIndex) => { if (part.reason) fields.push({ where: `quoteCoverage 第 ${index + 1} 列第 ${partIndex + 1} 段 reason`, text: part.reason, original: open }) })
    })
    ;(item.evidence || []).forEach((entry, index) => {
      const date = /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0]
      fields.push({ where: `evidence[${index}]`, text: entry, original: date ? date > after : open })
    })
    for (const { where, text, original } of fields) {
      for (const match of text.matchAll(QUOTE_FRAGMENT_RE)) {
        const fragment = match[1]
        const claim = QUOTE_CLAIM_TARGET_RE.exec(text.slice(match.index + match[0].length))
        if (claim) {
          const target = items.get(claim[1])
          const pool = !target ? [] : claim[2] !== undefined ? [target.source?.[Number(claim[2])]?.quote].filter(Boolean) : quotesOfItem(target)
          if (!target) fail(errors, `${item.id}: ${where} 說「${clip(fragment, 30)}」在 ${claim[1]} source,${claim[1]} 不在正本`)
          else if (!fragmentInQuotes(fragment, pool)) fail(errors, `${item.id}: ${where} 說「${clip(fragment, 30)}」在 ${claim[0].trim().replace(/^.*?在\s*/u, '')},那裡沒有這段字(逐字比,刪節號 = 中間省略)—— 改成原話本身,或改寫成不是引文的說法(README 第 11 條;BL-314)`)
          continue
        }
        if (!original || !ORIGINAL_MARKER_RE.test(text.slice(Math.max(0, match.index - 20), match.index))) continue
        if (!fragmentInQuotes(fragment, allQuotes)) fail(errors, `${item.id}: ${where} 寫「原話「${clip(fragment, 30)}」」,這段字不在正本任何一項的 source / userHold —— user 的原話先逐字登記進某一項的 source(合回時 merge-point.mjs 對本機對話紀錄)再引;不是原話就別寫成「原話「…」」(README 第 11 條;BL-314)`)
      }
    }
  }
  return errors
}

/** --scaffold:照原話重算句子,已有同一句(同 source、同字)的列保留原狀態,其餘新列標 open。 */
export function scaffoldCoverage(item) {
  const existing = new Map((item.quoteCoverage || []).map(row => [`${row.source}|${row.sentence}`, row]))
  return expectedCoverageRows(item).map(row => existing.get(`${row.source}|${row.sentence}`) ?? { ...row, state: 'open' })
}

const COVERAGE_STATE_LABEL = { landed: '已落地', 'out-of-scope': '不在本項', 'pending-merge': '待合回', open: '還沒對到落地處', split: '分段' }

// 每一種狀態都印理由(待合回的理由常寫著「哪一段沒有包處理」,不印就會在合回時被當成整句已落地)
const describeUnit = (unit) => {
  const where = unit.state === 'landed' ? unit.landed.map(landing => `${landing.at}「${landing.anchor}」`).join('、')
    : unit.state === 'out-of-scope' ? `→ ${unit.to}`
      : unit.state === 'pending-merge' ? `(預定)${(unit.planned || []).join('、')}` : ''
  return [where, unit.reason].filter(Boolean).join(':')
}

/**
 * --brief:派工 / 核對用的規格基準(markdown)。user 類 = 原話逐字 + 逐句覆蓋表(核對者把判定欄填上,就是核對報告的第一張表);
 * engineering / consumer-report = 該項全文(source 原話 / title / suggestion / evidence / parts 逐字),派工單只引編號 + 這份,不另寫摘要。
 * goals(選填,= goal-coverage.json goals 裡合理 / 部分合理、沒被取代的每一句):每一份 brief 都在最後印出 —— user 2026-12-15「此外，如果我的原話合理，
 * 確保所有任務的目標都有涵括我的原話」(BL-314 source[1]):任務的規格就是這份輸出(work-process 第 1 點),所以 user 的原話要在這份裡,
 * 不靠派工單另抄(166 之前由協調者手抄在交接夾的派工守則,CI 看不到)。
 */
export function renderBrief(item, { goals = null } = {}) {
  const goalLines = goals?.length ? [
    `### 所有任務共同的目標原話(${GOAL_COVERAGE_PATH} goals 裡合理、沒被取代的 ${goals.length} 句;每個任務的目標都包含它們)`,
    '',
    '交件草稿的 goalAlignment 每一句一列:goal(句子編號)、verdict(滿足 / 部分 / 違反 / 不適用)、ref(錨點「檔 「逐字句」」或一句理由;不適用寫為什麼碰不到這一句),判部分 / 違反另寫 item(由哪一項接,BL-### 或草稿的 BL-NEW-n);merge-point --check-draft 缺一句就紅。',
    '',
    ...goals.map(goal => `- ${goal.id}(${goal.from},${goal.verdict}):「${goal.text}」${goal.scope ? `—— 合理的範圍:${goal.scope}` : ''}`),
    '',
  ] : []
  const sources = (item.source || []).map((source, index) => `- source[${index}](${source.date},${source.ref}):「${source.quote}」`)
  if (!USER_KINDS.has(item.kind)) {
    return [
      `## ${item.id}(${item.kind},${item.status})`,
      '',
      '規格基準 = 本項全文(逐字取自 governance/backlog/items.json);派工摘要不是基準(rules/work-process.md 第 1 點)。',
      ...(sources.length ? ['', 'user 原話(逐字;目標要涵括它,不以下面 AI 寫的 title / suggestion 為準):', ...sources] : []),
      '',
      `- title:${item.title}`,
      ...(item.suggestion ? [`- suggestion:${item.suggestion}`] : []),
      ...(item.evidence || []).map((entry, index) => `- evidence[${index}]:${entry}`),
      ...(item.parts || []).map(part => `- parts(${part.oldId}):${part.text}${part.userQuote ? `(user:「${part.userQuote}」)` : ''}`),
      '',
      ...goalLines,
    ].join('\n')
  }
  const rows = scaffoldCoverage(item).map((row, index) => {
    const where = row.state === 'split'
      ? row.parts.map(part => `「${part.text}」${COVERAGE_STATE_LABEL[part.state]} ${describeUnit(part)}`).join(';')
      : describeUnit(row)
    return `| ${index + 1} | source[${row.source}] | ${escapeCell(row.sentence)} | ${COVERAGE_STATE_LABEL[row.state]} | ${escapeCell(where)} | ${row.review ? escapeCell(`${row.review.verdict}(${row.review.by})`) : ''} | |`
  })
  return [
    `## ${item.id}(${item.kind},${item.status})`,
    '',
    '規格基準 = 下面的原話逐字 + 逐句覆蓋表;title / suggestion / 派工摘要都是 AI 的整理,不是基準(rules/work-process.md 第 1、2 點;governance/backlog/README.md 第 11 條)。',
    '',
    ...sources,
    '',
    '| # | 出處 | 原話(逐字) | 狀態 | 落地處 / 去處 | 核對判定 | 檔:行 |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    ...renderDecisions(item),
    ...goalLines,
  ].join('\n')
}

/** --brief 用的目標原話(goal-coverage.json goal 指的那一則);讀不到 → null(brief 照印,不印目標段;--check 另驗目標缺口表)。 */
/** --brief 與草稿 goalAlignment 要逐句對到的目標句:goals 裡合理 / 部分合理、沒被取代的(goalIsActive)。讀不到或一句都沒有回 null(量不到)。 */
export function briefGoals(coverage) {
  const goals = (Array.isArray(coverage?.goals) ? coverage.goals : []).filter(goalIsActive)
    .map(goal => ({ id: goal.id, from: goal.from, verdict: goal.verdict, text: goal.text, ...(goal.scope ? { scope: goal.scope } : {}) }))
  return goals.length ? goals : null
}

/** --brief 的判定紀錄段(README 第 12 條):AI 的判定,不是規格基準;印出來讓實作與核對看得到每一則原話怎麼被判。 */
function renderDecisions(item) {
  if (!item.decisions?.length) return []
  return [
    '### 判定紀錄(協調者的判定,不是規格基準;每筆點名上面每一則原話 —— README 第 12 條)',
    '',
    ...item.decisions.flatMap(decision => [
      `- ${decision.id}(${decision.date},${decision.by})${decision.topic} → ${decision.decision}${decision.refs ? `(相關:${decision.refs.join('、')})` : ''}`,
      '',
      '  | 原話 | 判 | 逐字片段 | 怎麼守 / 理由 / 去處 |',
      '  |---|---|---|---|',
      ...decision.sourceChecks.map(check => `  | ${check.item ? `${check.item} ` : ''}source[${check.source}] | ${check.verdict} | ${check.quote ? escapeCell(`「${check.quote}」`) : ''} | ${escapeCell([check.how, check.reason, check.to ? `交 user → ${check.to}` : ''].filter(Boolean).join(';'))} |`),
      '',
    ]),
  ]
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
  // README 第 12 條:判定逐則點名原話(只讀正本,所以跟著 validateBacklog 走 —— --generate、--check 與合回工具 merge-point 同一套)
  errors.push(...decisionProblems(doc))
  // README 第 11 條「原話進正本」那一面(BL-314 (1)):正本裡宣稱是 user 原話的字,要逐字在某一項的 source(合回工具同一套)
  errors.push(...quoteClaimProblems(doc))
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

// ── 目標缺口表(README「四個檔」goal-coverage.json;BL-341 規劃 2.0,2026-12-08)────────────────────────────
// 起因:161 的治理配套由下往上一件件補,不合理處都要 user 追問才查出(BL-341 evidence[2]);由上往下的拆解只是一份報告,下一版沒有任何東西讀它。
// 這一道讓那張表住在待辦旁邊、跟正本一起驗:塊的原話片段逐字出自目標原話(goal 指的那一項 source)、每個缺口指向存在且未結的待辦
//(補上了就刪缺口,沒補上就換去處)、現有手段的 檔:行 真的在。缺口數只准縮 = scripts/lib/defense-health.mjs FROZEN_LIST_FILES(release:status)。
export const GOAL_COVERAGE_PATH = 'governance/backlog/goal-coverage.json'
export const GOAL_COVERAGE_SCHEMA_PATH = 'infra/governance/schemas/goal-coverage.schema.json'
const MEANS_REF_RE = /^([^\s:]+):(\d+)$/
const SOURCE_FROM_RE = /^(BL-\d{3,}) source\[(\d+)\]$/
/** 目標原話覆蓋時不必有塊接的連接詞(BL-421 (6)「標點、連接詞除外」;單字比對)。 */
export const GOAL_CONNECTORS = ['且', '並']
/** goalLink 必填的類別與起始號(BL-421 (2):舊項不追溯,規則上線時正本最大號 BL-438)。 */
const GOAL_LINK_KINDS = new Set(['engineering', 'consumer-report'])
// @value-source: governance/backlog/README.md:19 「編號大於 BL-438 的」
export const GOAL_LINK_AFTER = 438

/**
 * 引文的出處(from):`檔:行` = quote 逐字在那一行(repo 追蹤的檔);`BL-xxx source[n]` = quote 逐字在那則 user 原話。沒問題回 null。
 * 組成(components)與目標句(goals 的 from / alsoFrom)共用。
 */
function quoteFromProblem(from, quote, { files, items }) {
  const source = SOURCE_FROM_RE.exec(from ?? '')
  if (source) {
    const text = items.get(source[1])?.source?.[Number(source[2])]?.quote
    if (typeof text !== 'string') return `的出處 ${from} 不存在`
    return text.includes(quote) ? null : `的「${quote}」不是 ${from} 的逐字片段`
  }
  const match = MEANS_REF_RE.exec(from ?? '')
  if (!match) return `的出處「${from}」要是 檔:行 或 BL-xxx source[n]`
  const [, path, line] = match
  if (!files.has(path)) return `的出處 ${path} 不在 repo 追蹤的檔裡`
  const text = files.get(path)().split('\n')[Number(line) - 1]
  if (typeof text !== 'string') return `的出處 ${from} 超出檔案行數`
  return text.includes(quote) ? null : `的「${quote}」不在 ${from} 那一行 —— 要逐字取自出處(規劃的量法句、規則句或 user 原話);行號移了就改行號`
}
const componentFromProblem = (component, context) => quoteFromProblem(component.from, component.quote, context)

/** 依據(basis)一條:`檔:行`(檔在 repo、行號在檔內)、`BL-xxx source[n]`(存在)或一手來源網址。沒問題回 null。 */
function basisProblem(ref, { files, items }) {
  if (/^https:\/\/\S+$/.test(ref)) return null
  const source = SOURCE_FROM_RE.exec(ref)
  if (source) return typeof items.get(source[1])?.source?.[Number(source[2])]?.quote === 'string' ? null : `依據 ${ref} 不存在`
  // 檔內依據一律寫錨點(檔 + 逐字句;scripts/lib/anchored-ref.mjs):只寫 檔:行,行號位移後會指到別句還是綠
  const parsed = parseAnchoredRef(ref)
  if (!parsed || parsed.quote == null) return `依據「${ref}」要是 檔 「逐字句」(行號提示可省)、BL-xxx source[n] 或 https 網址 —— 只寫 檔:行,行號位移後會指到別句`
  const anchored = verifyAnchoredRef(parsed, (path) => (files.has(path) ? files.get(path)() : null))
  return anchored.ok ? null : `依據 ${anchored.problem}`
}

/** 目標句(goals 一列)要不要塊接:合理 / 部分合理、而且沒被取代。純函式。 */
export const goalIsActive = (goal) => Boolean(goal) && goal.verdict !== '不合理' && !goal.supersededBy

/**
 * frame 的問題(純函式;null = 符合)。frame 是原話覆蓋的第三種除外(前兩種是標點、連接詞),只准是
 * 目標句(goals 那一列的 text)開頭到第一段塊引文之前那一段(去掉尾端標點、空白與連接詞)—— 放寬成整句或任何更長的片段,
 * 「原話每一段都要有塊接」就整條失效(0.1.0-beta.162 goalgap 規格核對第 4 段第 1 點)。
 */
export function goalFrameProblem(target, frame, blockQuotes) {
  if (frame == null) return null
  const starts = blockQuotes.filter((quote) => typeof quote === 'string' && quote).map((quote) => target.indexOf(quote)).filter((at) => at >= 0)
  let head = target.slice(0, starts.length ? Math.min(...starts) : 0)
  while (head && (/[\s\p{P}]/u.test(head.at(-1)) || GOAL_CONNECTORS.includes(head.at(-1)))) head = head.slice(0, -1)
  if (frame === head) return null
  return head
    ? `frame「${frame}」只准是目標句開頭到第一段塊引文之前那一段「${head}」—— 多出來的字要由某一塊的 quotes 接`
    : `frame「${frame}」不准寫:目標句開頭就是塊引文,沒有主幹那一段`
}

/**
 * 目標句裡沒有被任何片段蓋到的段落(純函式;BL-421 (6))。target = goals 那一列的 text(逐字取自出處,量哪一段寫在 text,不再猜「」);
 * 標點、空白與 GOAL_CONNECTORS 不算。回傳沒蓋到的段落(照順序)。
 */
export function uncoveredGoalText(target, fragments) {
  const covered = new Array(target.length).fill(false)
  for (const fragment of fragments) {
    if (typeof fragment !== 'string' || !fragment) continue
    for (let at = target.indexOf(fragment); at >= 0; at = target.indexOf(fragment, at + 1)) covered.fill(true, at, at + fragment.length)
  }
  const out = []
  let run = ''
  for (let index = 0; index < target.length; index += 1) {
    const char = target[index]
    if (covered[index] || /[\s\p{P}]/u.test(char) || GOAL_CONNECTORS.includes(char)) { if (run) out.push(run); run = '' } else run += char
  }
  if (run) out.push(run)
  return out
}

/**
 * goals 每一列自己的問題(寫進 errors),回傳 Map<id, 列>。純函式。規則(README「四個檔」goal-coverage.json 那一列):
 *   - text 逐字取自 from(alsoFrom 同);判定只有 合理 / 部分合理 / 不合理,每一句都寫獨立理由(不合理的更要寫:留在檔裡,不准默默刪)與依據
 *   - 部分合理寫合理的範圍(scope);不量的片段(excluded)只准部分合理寫、要逐字在 text
 *   - 不重複:第一列以外每一列寫最接近的既有句(排在它前面的某一列)與差在哪;兩列的句子相同或一句包含另一句 → 紅(意思相同就併進 alsoFrom)
 *   - 取代不刪:supersededBy 指到另一列、日期 = 取代它的那句原話的日期(出處是待辦正本時)、不早於被取代的那一句、不繞圈
 */
function goalRowProblems({ coverage, items, files, errors, at }) {
  const goals = new Map()
  const rows = Array.isArray(coverage.goals) ? coverage.goals : []
  if (!rows.length) fail(errors, `${at}: 沒有 goals —— 目標原話一句一列,至少一列`)
  const sourceDate = (from) => { const match = SOURCE_FROM_RE.exec(from ?? ''); return match ? items.get(match[1])?.source?.[Number(match[2])]?.date ?? null : null }
  const squash = (value) => String(value ?? '').replace(/\s+/g, '')
  rows.forEach((goal, index) => {
    const where = `${at}: 目標句 ${goal.id}`
    if (goals.has(goal.id)) fail(errors, `${where} 的 id 重複`)
    const fromProblem = quoteFromProblem(goal.from, goal.text, { files, items })
    if (fromProblem) fail(errors, `${where} ${fromProblem}`)
    for (const entry of goal.alsoFrom || []) {
      const problem = quoteFromProblem(entry.from, entry.text, { files, items })
      if (problem) fail(errors, `${where} 的 alsoFrom ${problem}`)
      if (!String(entry.same ?? '').trim()) fail(errors, `${where} 的 alsoFrom ${entry.from} 沒寫為什麼跟這一列意思相同(same)`)
    }
    if (!String(goal.reason ?? '').trim()) fail(errors, `${where} 判「${goal.verdict}」沒寫理由 —— ${goal.verdict === '不合理' ? '不合理的句子留在檔裡、寫明為什麼不合理,不准默默刪' : '每一句都寫獨立的合理性理由'}`)
    if (!Array.isArray(goal.basis) || !goal.basis.length) fail(errors, `${where} 沒寫依據(basis)`)
    for (const ref of goal.basis || []) { const problem = basisProblem(ref, { files, items }); if (problem) fail(errors, `${where} 的${problem}`) }
    if (goal.verdict === '部分合理' && !String(goal.scope ?? '').trim()) fail(errors, `${where} 判部分合理,沒寫合理的範圍(scope)`)
    if (goal.verdict !== '部分合理' && (goal.scope || goal.excluded)) fail(errors, `${where} 判「${goal.verdict}」卻寫了 scope / excluded —— 只有部分合理才寫合理的範圍與不量的片段`)
    for (const part of goal.excluded || []) if (typeof goal.text === 'string' && !goal.text.includes(part.text)) fail(errors, `${where} 的 excluded「${part.text}」不是 text 的逐字片段`)
    // 不重複:新一列要寫最接近的既有句與差在哪
    if (index > 0) {
      const earlier = rows.slice(0, index).map((row) => row.id)
      if (!goal.nearest) fail(errors, `${where} 沒寫最接近的既有句(nearest)—— 新句進 goals 前先比對既有各列:意思相同就併進那一列的 alsoFrom(多掛一個出處),不同就寫最接近的是哪一列、差在哪`)
      else if (goal.nearest.goal === goal.id || !earlier.includes(goal.nearest.goal)) fail(errors, `${where} 的 nearest「${goal.nearest.goal}」要是排在它前面的某一列(既有句)`)
      else if (!String(goal.nearest.diff ?? '').trim()) fail(errors, `${where} 的 nearest 沒寫差在哪(diff)`)
    }
    goals.set(goal.id, goal)
  })
  // 兩列的句子(含 alsoFrom)相同或一句包含另一句 = 同一句開了兩列
  const texts = rows.flatMap((goal) => [goal.text, ...(goal.alsoFrom || []).map((entry) => entry.text)].map((text) => ({ id: goal.id, text: squash(text) })))
  const reported = new Set()
  for (const left of texts) {
    for (const right of texts) {
      if (left.id >= right.id || !left.text || !right.text || !(left.text.includes(right.text) || right.text.includes(left.text))) continue
      const key = `${left.id}|${right.id}`
      if (reported.has(key)) continue
      reported.add(key)
      fail(errors, `${at}: 目標句 ${left.id} 與 ${right.id} 有同一句(或一句包含另一句)—— 意思相同就併成一列、多掛一個出處(alsoFrom),不另開`)
    }
  }
  // 取代不刪
  for (const goal of goals.values()) {
    const by = goal.supersededBy
    if (!by) continue
    const where = `${at}: 目標句 ${goal.id} 的 supersededBy`
    const next = goals.get(by.goal)
    if (!next || next.id === goal.id) { fail(errors, `${where} 指的 ${by.goal} 不是另一列目標句`); continue }
    const nextDate = sourceDate(next.from)
    if (nextDate && by.date !== nextDate) fail(errors, `${where} 的日期 ${by.date} 不是取代它的那句原話(${next.from})的日期 ${nextDate}`)
    const ownDate = sourceDate(goal.from)
    if (nextDate && ownDate && nextDate < ownDate) fail(errors, `${where}:取代它的 ${next.id}(${nextDate})比它(${ownDate})舊 —— 只有較新的原話能推翻或收窄較舊的`)
    const seen = new Set([goal.id])
    for (let step = next; step?.supersededBy; step = goals.get(step.supersededBy.goal)) {
      if (seen.has(step.id)) { fail(errors, `${where} 繞圈(${[...seen].join(' → ')})`); break }
      seen.add(step.id)
    }
  }
  return goals
}

/**
 * 目標缺口表的問題清單(空 = 符合)。純函式。coverage = goal-coverage.json 解析後;doc = 待辦正本;
 * files = Map<repo 相對路徑, () => 檔案文字>(同 quoteCoverageProblems);schema 給了就先驗欄位(欄位錯就不往下判)。
 */
export function goalCoverageProblems({ coverage, doc, files, schema = null }) {
  const errors = []
  const at = GOAL_COVERAGE_PATH
  if (schema) {
    const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
    if (!validate(coverage)) {
      for (const error of validate.errors || []) fail(errors, `${at}: schema ${error.instancePath || '/'} ${error.message}`)
      return errors
    }
  }
  const items = new Map(doc.items.map(item => [item.id, item]))
  const goals = goalRowProblems({ coverage, items, files, errors, at })
  const gapById = new Map((coverage.gaps || []).map((gap) => [gap.id, gap]))
  const gapIds = new Set()
  const blockIds = new Set()
  const ranks = new Map()
  const components = new Map()
  // 手段的引用 = 錨點(檔 + 逐字句,恰好一次;scripts/lib/anchored-ref.mjs)。過渡(自己會關):整張表還沒有任何一條錨點時,舊的純 檔:行
  // 照舊驗行號在檔內;合回點套了遷移草稿(merge-point meansRefReplace)、表裡出現第一條錨點起,純 檔:行 → 紅
  const anchoredMeans = (coverage.blocks || []).some(block => (block.components || []).some(component => (component.means || []).some(mean => parseAnchoredRef(mean.ref)?.quote != null)))
  const meansProblem = (where, mean) => {
    const parsed = parseAnchoredRef(mean.ref)
    if (!parsed || (!parsed.hint && parsed.quote == null)) return `${where}的手段「${mean.what}」ref「${mean.ref}」要是 檔 「逐字句」(行號提示可省)`
    if (!files.has(parsed.path)) return `${where}的手段「${mean.what}」指的 ${parsed.path} 不在 repo 追蹤的檔裡`
    if (parsed.quote == null) {
      if (anchoredMeans) return `${where}的手段「${mean.what}」ref ${mean.ref} 沒有錨點句子 —— 這張表已換成錨點引用,寫成 ${parsed.path} 「<該句逐字>」(只寫行號,位移後會指到別句)`
      const lineCount = files.get(parsed.path)().split('\n').length
      return parsed.hint[0] < 1 || parsed.hint[1] > lineCount ? `${where}的手段「${mean.what}」指的 ${mean.ref} 超出檔案行數(${lineCount} 行)` : null
    }
    const anchored = verifyAnchoredRef(parsed, (path) => (files.has(path) ? files.get(path)() : null))
    return anchored.ok ? null : `${where}的手段「${mean.what}」${anchored.problem}`
  }
  for (const block of coverage.blocks || []) {
    if (blockIds.has(block.id)) fail(errors, `${at}: 塊 ${block.id} 重複`)
    blockIds.add(block.id)
    if (ranks.has(block.rank)) fail(errors, `${at}: 塊 ${block.id} 與 ${ranks.get(block.rank)} 同一個 rank ${block.rank}(最缺的那一塊要唯一)`)
    ranks.set(block.rank, block.id)
    // 塊引文寫明出自哪一句(goal);那一句要在 goals、要合理或部分合理、沒被取代,引文逐字在那一句裡、不在它標了不量的片段裡
    for (const quote of block.quotes || []) {
      const goal = goals.get(quote.goal)
      const where = `${at}: 塊 ${block.id} 的 quotes「${quote.text}」(${quote.goal})`
      if (!goal) { fail(errors, `${where} 指的目標句不在 goals`); continue }
      if (goal.supersededBy) fail(errors, `${where}:${goal.id} 已被 ${goal.supersededBy.goal} 取代(${goal.supersededBy.date} ${goal.supersededBy.how})—— 被取代的句子不准還有塊引它,改引取代它的那一句`)
      else if (goal.verdict === '不合理') fail(errors, `${where}:${goal.id} 判不合理,不量 —— 塊不准引它`)
      if (!goal.text.includes(quote.text)) fail(errors, `${where} 不是 ${goal.id} 的逐字片段 —— 目標句逐字取自 ${goal.from},這裡只能引它的逐字片段(不改字、不意譯)`)
      else if ((goal.excluded || []).some((part) => part.text.includes(quote.text))) fail(errors, `${where} 落在 ${goal.id} 標了不量的片段裡(excluded)—— 不合理的那一段不量`)
    }
    // 組成(BL-421 (1)):這一塊要量的每一樣,逐字取自出處(規劃 / 規則的那一行,或 user 原話);每一樣要嘛有現有手段、要嘛有缺口列
    for (const component of block.components || []) {
      const where = `${at}: 塊 ${block.id} 組成 ${component.id}「${component.plain}」`
      if (components.has(component.id)) fail(errors, `${where} 的 id 與塊 ${components.get(component.id).block} 重複`)
      components.set(component.id, { block: block.id, component })
      const fromProblem = componentFromProblem(component, { files, items })
      if (fromProblem) fail(errors, `${where} ${fromProblem}`)
      for (const mean of component.means || []) { const problem = meansProblem(where, mean); if (problem) fail(errors, problem) }
      if (!component.means?.length && !component.gaps?.length) {
        fail(errors, `${where} 沒有現有手段、也沒有缺口列 —— 這一樣掉了:有在做的寫手段(檔:行),沒有的在 gaps 開一列指到接手的未結待辦,再寫進這個組成的 gaps`)
      }
      for (const gapId of component.gaps || []) if (!gapById.has(gapId)) fail(errors, `${where} 指的缺口 ${gapId} 不在 gaps`)
    }
  }
  // 每一句合理、沒被取代的目標,每一段都要有塊接(BL-421 (6) 逐句化):引那一句的塊引文 + 那一句的 frame + 部分合理標了不量的片段
  // 合起來蓋滿那一句,標點與連接詞(GOAL_CONNECTORS)除外;frame 只准是開頭到第一段塊引文之前那一段(goalFrameProblem),
  // 不符就不算它蓋到的字 —— 寫寬了照樣列出沒有塊接的段落。被取代的、不合理的不要求(出處與理由留在 goals)
  for (const goal of goals.values()) {
    if (!goalIsActive(goal)) continue
    const blockQuotes = (coverage.blocks || []).flatMap((block) => (block.quotes || []).filter((quote) => quote.goal === goal.id).map((quote) => quote.text))
    const frameProblem = goalFrameProblem(goal.text, goal.frame, blockQuotes)
    if (frameProblem) fail(errors, `${at}: ${goal.id} 的 ${frameProblem}`)
    const uncovered = uncoveredGoalText(goal.text, [frameProblem ? null : goal.frame, ...(goal.excluded || []).map((part) => part.text), ...blockQuotes])
    if (uncovered.length) fail(errors, `${at}: 目標句 ${goal.id}(${goal.from})有 ${uncovered.length} 段沒有任何一塊接:「${uncovered.join('」「')}」—— 把它併進某一塊的 quotes(逐字、寫 goal: ${goal.id}),或開一塊;合理的原話每一段都要有人量`)
  }
  // 待辦正本裡 user 原話的長期目標判定(source[].goal / nonTaskPrompts[].goal;merge-point --apply 逐則要求判):
  // 判成某一句目標(字串)→ 那一列的 from 或 alsoFrom 要列這一則;非任務的話不會是目標句的出處(要先登記進某一項的 source)
  for (const item of doc.items) {
    (item.source || []).forEach((source, index) => {
      const ids = typeof source.goal === 'string' ? [source.goal] : Array.isArray(source.goal) ? source.goal : []
      const ref = `${item.id} source[${index}]`
      for (const id of ids) {
        const goal = goals.get(id)
        if (!goal) fail(errors, `${ref}: 判成長期目標 ${id},但 ${at} 的 goals 沒有這一列`)
        else if (goal.from !== ref && !(goal.alsoFrom || []).some((entry) => entry.from === ref)) fail(errors, `${ref}: 判成長期目標 ${id},但 ${at} 那一列的 from / alsoFrom 沒有列這一則 —— 意思相同就掛進 alsoFrom,不同就另開一列寫 nearest`)
      }
    })
  }
  for (const mark of doc.nonTaskPrompts || []) {
    if (typeof mark.goal === 'string' || Array.isArray(mark.goal)) fail(errors, `nonTaskPrompts(${mark.session}「${String(mark.quote).slice(0, 30)}」): 判成長期目標 ${mark.goal},但標成非任務 —— 長期目標要登記進某一項的 source 再進 goals`)
  }
  for (const gap of coverage.gaps || []) {
    if (gapIds.has(gap.id)) fail(errors, `${at}: 缺口 ${gap.id} 重複`)
    gapIds.add(gap.id)
    if (!blockIds.has(gap.block)) fail(errors, `${at}: 缺口 ${gap.id} 的 block「${gap.block}」不是任何一塊`)
    else if (![...components.values()].some((entry) => entry.block === gap.block && (entry.component.gaps || []).includes(gap.id))) {
      fail(errors, `${at}: 缺口 ${gap.id} 沒有掛在塊 ${gap.block} 的任何一個組成上 —— 每個缺口是某一樣量不到,寫進那個組成的 gaps`)
    }
    if (!Array.isArray(gap.backlog) || !gap.backlog.length) { fail(errors, `${at}: 缺口 ${gap.id} 沒有寫待辦編號 —— 每個缺口要有一項未結待辦接手(沒有就先在正本開一項)`); continue }
    for (const id of gap.backlog) {
      if (/^BL-NEW-\d+$/.test(id)) { fail(errors, `${at}: 缺口 ${gap.id} 指向佔號 ${id} —— 還沒取號:共用檔草稿套進正本後換成正式編號`); continue }
      const item = items.get(id)
      if (!item) fail(errors, `${at}: 缺口 ${gap.id} 指向不存在的 ${id}`)
      else if (!OPEN_STATUSES.has(item.status)) fail(errors, `${at}: 缺口 ${gap.id} 指向 ${id},它已 ${item.status} —— 缺口補上了就刪掉這一列(缺口只准縮);沒補上就換成接手它的未結項`)
    }
  }
  // 新登記的待辦要對到目標(BL-421 (2);README 第 4 條):編號大於 GOAL_LINK_AFTER 的 engineering / consumer-report 項寫 goalLink;
  // 對到的組成沒有任何現有手段(= 目標缺口)時,未結項不得只記,而且要在那個組成的缺口列裡
  for (const item of doc.items) {
    const number = Number(/^BL-(\d+)$/.exec(item.id)?.[1])
    const link = item.goalLink
    if (!link) {
      if (GOAL_LINK_KINDS.has(item.kind) && number > GOAL_LINK_AFTER) fail(errors, `${item.id}: 編號大於 BL-${GOAL_LINK_AFTER} 的 ${item.kind} 項要寫 goalLink —— 它對到 ${at} 哪一塊的哪個組成({ block, component }),對不到寫 { none: 理由 }`)
      continue
    }
    if (typeof link.none === 'string') continue
    const entry = components.get(link.component)
    if (!entry || entry.block !== link.block) { fail(errors, `${item.id}: goalLink 指的 ${link.block} / ${link.component} 不在 ${at}`); continue }
    if (!OPEN_STATUSES.has(item.status) || entry.component.means?.length) continue
    if (item.valueGate === 'recordOnly') fail(errors, `${item.id}: 對到的組成 ${link.component}「${entry.component.plain}」沒有任何現有手段(= 目標缺口),不得標 recordOnly —— 改價值閘或排進版次`)
    if (!(entry.component.gaps || []).some((gapId) => gapById.get(gapId)?.backlog?.includes(item.id))) {
      fail(errors, `${item.id}: 對到的組成 ${link.component}「${entry.component.plain}」沒有任何現有手段(= 目標缺口),要進缺口表 —— 在它的缺口列(${(entry.component.gaps || []).join('、') || '還沒有,開一列'})的 backlog 加 ${item.id}`)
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
    `<!-- @generated by scripts/generators/backlog.mjs --generate from ${ITEMS_PATH}; DO NOT EDIT -->`,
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

// 單一住處掃描會讀內容的檔:規格(.spec.md)與程式檔(CODE_EXT_RE),node_modules 除外。build graph 的 backlog 階段用同一個
// 判定宣告它的輸入(governance-build-graph.mjs 的 backlog-content-scan),暫存工作區才放得到這些檔(2026-12-15)。
export function backlogContentScanned(path) {
  if (path.startsWith('node_modules/') || path.includes('/node_modules/')) return false
  return path.endsWith('.spec.md') || CODE_EXT_RE.test(path)
}

// files:[{ path, text }],text 只在需要內容的檔才讀(呼叫端用 getter 延遲讀)。
export function scanSingleHome({ files, registry, knownIds }) {
  const errors = []
  for (const file of files) {
    const base = file.path.split('/').pop()
    if (LIST_EXT_RE.test(base) && LIST_NAME_RE.test(base.replace(LIST_EXT_RE, ''))
      && !file.path.startsWith('governance/backlog/') && !file.path.startsWith('governance/archive/')
      && !ALLOWED_LIST_FILES.has(file.path)) {
      fail(errors, `${file.path}: 檔名像待辦清單 —— 待辦只住 ${ITEMS_PATH}(歷史 reference 才進 scripts/generators/backlog.mjs 的允許清單)`)
    }
    if (!backlogContentScanned(file.path)) continue
    const isSpec = file.path.endsWith('.spec.md')
    const isCode = !isSpec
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
        // git 列出的檔讀不到 ≠ 裡面沒有待辦標記(M37):以前讀成空字串,暫存工作區少放一個檔就靜默放行(2026-12-15 規格核對必修)。
        try {
          return readFileSync(resolve(root, path), 'utf8')
        } catch (error) {
          throw new Error(`${path}: git 列出這個檔,卻讀不到(${error?.code ?? error?.message}) —— 刪掉的檔請連同刪除一起暫存;在治理重產的暫存工作區裡讀不到,代表 build graph 的 backlog 宣告漏了它`)
        }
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

const fileReaders = (files) => new Map(files.map(file => [file.path, () => file.text]))

/**
 * 落地錨點的過渡讀數(--check 印出;純函式):舊錨點同句多處幾處(legacyAnchors 過渡,0 處時拿掉 LANDED_UNIQUE_BASE 分支、全部照唯一判)、
 * 行號提示位移幾處(不紅;合回點由協調者 node scripts/lib/anchored-ref.mjs --fix governance/backlog/items.json 更新)。
 */
export function landedAnchorTransition(doc, files, legacyAnchors = new Set()) {
  const textOf = (path) => (files.has(path) ? files.get(path)() : null)
  let multiple = 0
  let moved = 0
  for (const item of doc.items) for (const row of item.quoteCoverage || []) for (const unit of row.state === 'split' ? row.parts : [row]) {
    if (unit.state !== 'landed') continue
    for (const landing of unit.landed) {
      const match = LANDING_AT_RE.exec(landing.at)
      if (!match) continue
      const anchored = verifyAnchoredRef({ path: match[1], hint: [Number(match[2]), Number(match[3] ?? match[2])], quote: landing.anchor }, textOf)
      if (!anchored.ok && anchored.count > 1 && legacyAnchors.has(landedAnchorKey(item.id, match[1], landing.anchor))) multiple += 1
      else if (anchored.ok && anchored.movedHint !== null) moved += 1
    }
  }
  return { multiple, moved }
}

export function checkRepository(root = ROOT, notes = null) {
  const doc = readJson(root, ITEMS_PATH)
  const schema = readJson(root, SCHEMA_PATH)
  const errors = validateBacklog(doc, schema)
  if (errors.length) return errors
  const { files, registry } = repositorySnapshot(root)
  errors.push(...scanSingleHome({ files, registry, knownIds: new Set(doc.items.map(item => item.id)) }))
  errors.push(...ledgerBacklogProblems(doc, readJson(root, LEDGER_REPO_PATH)))
  let legacyAnchors = new Set()
  try { legacyAnchors = readLegacyLandedAnchors(root) } catch (error) { fail(errors, error.message) }
  errors.push(...quoteCoverageProblems(doc, fileReaders(files), legacyAnchors))
  if (notes) notes.landed = landedAnchorTransition(doc, fileReaders(files), legacyAnchors)
  let coverage = null
  try { coverage = readJson(root, GOAL_COVERAGE_PATH) } catch (error) { fail(errors, `${GOAL_COVERAGE_PATH} 讀不到:${error.message}`) }
  if (coverage) errors.push(...goalCoverageProblems({ coverage, doc, files: fileReaders(files), schema: readJson(root, GOAL_COVERAGE_SCHEMA_PATH) }))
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
      ['保留之後 user 說「順便開始表格的那個待辦」(2026-12-13 BL-011 實際原話)', open({ source: [{ date: '2026-11-17', quote: '現在還不是時機吧' }, { date: '2026-12-13', quote: '可以照這個順序然後順便開始表格的那個待辦（升級研究）' }] }), false],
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
    // 真實正本:找原話 / evidence 有時機保留的未結項(BL-011),拿掉 userHold 與 user 說開始的原話 → 紅且點名它;帶上 userHold(現行正本有就用原本那份)→ 綠。
    // 說開始的原話一起拿掉:user 放行後(2026-12-13 BL-011)正本裡就沒有「保留中」的樣本了,不拿掉這個對照組會永遠找不到樣本
    const withoutStart = (item) => ({ ...item, userHold: undefined, source: (item.source || []).filter(source => !USER_START_QUOTE_RE.test(source.quote) || USER_TIMING_HOLD_QUOTE_RE.test(source.quote)) })
    const probe = doc.items.find(item => OPEN_STATUSES.has(item.status) && timingHoldWithoutUserHold(withoutStart(item)))
    if (!probe) { results.push(false); console.log('FAIL  時機保留真實對照:正本裡找不到原話寫了時機保留的未結項(儀器失效:沒有樣本)') } else {
      const named = (errors) => errors.filter(error => error.startsWith(`${probe.id}: `) && error.includes('userHold 欄位'))
      const unheld = clone(); { const target = unheld.items.find(item => item.id === probe.id); delete target.userHold; target.source = withoutStart(target).source }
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
  // README 第 11 條:原話逐句覆蓋(BL-314)。切句判定表 + 合成正本兩面對照 + 真實正本兩面對照。
  {
    const splitTable = [
      ['兩個全形問號', '還有多少是類似情況？寫了一段期間會跑但沒人觸法根本就不跑？', ['還有多少是類似情況？', '寫了一段期間會跑但沒人觸法根本就不跑？']],
      ['半形句點不斷(版號)', '版號 0.1.0-beta.161 要做完。', ['版號 0.1.0-beta.161 要做完。']],
      ['半形問號、驚嘆號都斷', '要SSOT? 對! 好。', ['要SSOT?', '對!', '好。']],
      ['右引號併進前一句', '「確保這些嗎？」這題是否也要放在CI?', ['「確保這些嗎？」', '這題是否也要放在CI?']],
      ['連續句末符號算同一句', '真的嗎？！那就做', ['真的嗎？！', '那就做']],
      ['⏎(原訊息換行)斷', '先列進待辦⏎真的要我看的才給我看', ['先列進待辦', '真的要我看的才給我看']],
      ['逗號與空白不斷', '永遠符合目標 這些應該包括所有infra對吧，是嗎', ['永遠符合目標 這些應該包括所有infra對吧，是嗎']],
      ['只有刪節號的片段併進前一句(逐字含中間空白)', '…追上最新版本的 ag grid吧? …', ['…追上最新版本的 ag grid吧? …']],
    ]
    for (const [label, quote, want] of splitTable) {
      const got = splitSentences(quote)
      // 逐字:每一句都是原話的子字串,而且接起來只少了空白與段落分隔符(沒有丟字、沒有換字)
      const ok = JSON.stringify(got) === JSON.stringify(want) && got.every(sentence => quote.includes(sentence))
        && got.join('').replace(/\s/g, '') === quote.replace(/[\s⏎\u2029]/g, '')
      results.push(ok)
      console.log(`${ok ? 'PASS' : 'FAIL'}  切句判定表:${label} → ${JSON.stringify(got)}`)
    }
    // 合成編號用組字串拼(寫死會被本檔自己的單一住處防線當成「指向不存在的待辦」)
    const fakeId = (n) => ['BL', n].join('-')
    const files = new Map([['docs/rule.md', () => '第一行\n規則:每一句都要有落地處\n第三行'], ['docs/dup.md', () => '規則:重複句\n規則:重複句\n']])
    const quote = '第一句要做。第二句也要做？「第三句」嗎？」接著⏎換行後一句'
    const reviewed = { verdict: '做到', by: 'selftest(合成)' }
    const landedRows = splitSentences(quote).map(sentence => ({ source: 0, sentence, state: 'landed', landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }], review: reviewed }))
    const userItem = (over) => ({ id: fakeId('900'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-900', status: 'done', doneRef: COVERAGE_FROM_VERSION, order: 900, orderReason: '合成夾具', source: [{ date: '2026-12-07', quote, ref: 'selftest' }], quoteCoverage: landedRows, ...over })
    const other = { id: fakeId('901'), oldIds: [], title: '合成去處', kind: 'engineering', rootCause: 'selftest-root-901', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具' }
    const dropped = { id: fakeId('902'), oldIds: [], title: '合成已不做', kind: 'engineering', rootCause: 'selftest-root-902', status: 'dropped', droppedReason: '合成夾具', valueGate: 'recordOnly', suggestion: '合成夾具' }
    const covered = (item) => quoteCoverageProblems({ items: [item, other, dropped] }, files)
    const rowsWith = (index, over) => landedRows.map((row, i) => (i === index ? { ...over(row) } : row))
    expect('對照:做完、每一句都落地且核對「做到」', covered(userItem({})), false)
    expect('對照:合成項過得了 schema', validateBacklog({ ...doc, items: [...doc.items, userItem({})] }, schema).filter(error => error.includes('/items/')), false)
    expect('弄壞:少列一句', covered(userItem({ quoteCoverage: landedRows.slice(0, -1) })), true)
    expect('弄壞:兩句併成一列', covered(userItem({ quoteCoverage: [{ ...landedRows[0], sentence: landedRows[0].sentence + landedRows[1].sentence }, ...landedRows.slice(2)] })), true)
    expect('弄壞:句子換一個字', covered(userItem({ quoteCoverage: rowsWith(1, row => ({ ...row, sentence: row.sentence.replace('也', '都') })) })), true)
    expect('弄壞:原話新增一則、表沒跟上', covered(userItem({ source: [{ date: '2026-12-07', quote, ref: 'selftest' }, { date: '2026-12-08', quote: '再加一句。', ref: 'selftest' }] })), true)
    expect('弄壞:落地處的檔不存在(或在 tmp/ 交接夾)', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'tmp/notes/brief.md:2', anchor: '每一句都要有落地處' }] })) })), true)
    expect('弄壞:錨點不在落地檔裡', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:2', anchor: '規則被改掉了' }] })) })), true)
    // 錨點是句子、行號只是提示(scripts/lib/anchored-ref.mjs 唯一定位法):提示偏了不紅;句子多處 → 新列紅、舊列過渡
    expect('對照:落地行號提示超出檔案、句子在 → 不紅(提示不比;合回點 anchored-ref.mjs --fix 更新提示)', covered(userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:40', anchor: '每一句都要有落地處' }] })) })), false)
    const dupRows = rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/dup.md:1', anchor: '重複句' }] }))
    // 舊 / 新 = 這個「項 + 檔 + 錨點句」在唯一規則生效前那一版就已經不唯一(LANDED_UNIQUE_BASE 的正本有這把鑰匙,而且那一版的檔裡就 ≥ 2 處;
    // 直接量,不看原話登記日)
    const legacyDup = new Set([landedAnchorKey(fakeId('900'), 'docs/dup.md', '重複句')])
    const oldDated = userItem({ quoteCoverage: dupRows })
    expect('弄壞:新錨點(規則生效前那一版沒有這個項 + 檔 + 錨點句)在落地檔出現兩次 → 紅', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files, new Set()).filter(error => error.includes('出現 2 次')), true)
    expect('弄壞:原話登記日早(舊寫法會放過渡)、但錨點是規則生效後才寫的 → 照樣紅', quoteCoverageProblems({ items: [userItem({ source: [{ date: '2026-12-01', quote, ref: 'selftest' }], quoteCoverage: dupRows }), other, dropped] }, files, new Set([landedAnchorKey(fakeId('900'), 'docs/dup.md', '別的句子')])).filter(error => error.includes('出現 2 次')), true)
    expect('對照:舊錨點(規則生效前那一版就有同一個項 + 檔 + 錨點句)出現兩次 → 過渡不紅', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files, legacyDup), false)
    expect('讀數:舊錨點同句多處算進過渡、新的不算、提示位移另算', JSON.stringify(landedAnchorTransition({ items: [oldDated] }, files, legacyDup)) === JSON.stringify({ multiple: 1, moved: 0 }) && landedAnchorTransition({ items: [oldDated] }, files, new Set()).multiple === 0 && landedAnchorTransition({ items: [userItem({ quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:40', anchor: '每一句都要有落地處' }] })) })] }, files).moved === 1 ? [] : ['讀數不對'], false)
    // 鑰匙怎麼算(legacyDuplicateAnchors;0.1.0-beta.167 第二輪核對 (c)):正本有這把鑰匙還不夠,要那一句在基準那一版的檔裡就 ≥ 2 處
    const baseDocDup = { items: [{ id: fakeId('900'), quoteCoverage: [{ source: 0, sentence: 's', state: 'landed', landed: [{ at: 'docs/dup.md:1', anchor: '重複句' }] }] }] }
    const baseOnce = (path) => (path === 'docs/dup.md' ? '重複句\n其他\n' : null)
    const baseTwice = (path) => (path === 'docs/dup.md' ? '重複句\n重複句\n' : null)
    expect('弄壞:基準那一版唯一、後來檔裡多出同一句 → 不是舊債,照紅(只看「正本有這把鑰匙」會放過,M37 代理)', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files, legacyDuplicateAnchors(baseDocDup, baseOnce)).filter(error => error.includes('出現 2 次')), true)
    expect('對照:基準那一版的檔裡就兩處(舊債)→ 過渡不紅', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files, legacyDuplicateAnchors(baseDocDup, baseTwice)), false)
    expect('弄壞:基準那一版沒有這個檔 → 不算舊債,照紅', quoteCoverageProblems({ items: [oldDated, other, dropped] }, files, legacyDuplicateAnchors(baseDocDup, () => null)).filter(error => error.includes('出現 2 次')), true)
    expect('對照:基準那一版讀得到(本 repo 的 git 物件)、而且收得到舊錨點', (() => { try { return readLegacyLandedAnchors(root).size > 0 ? [] : ['基準那一版沒有任何已落地錨點'] } catch (error) { return [error.message] } })(), false)
    expect('弄壞:讀不到基準那一版(不是 git repo 的資料夾)→ 丟錯,不當成全部過渡', (() => { const dir = mkdtempSync(join(tmpdir(), 'backlog-legacy-')); try { readLegacyLandedAnchors(dir); return [] } catch (error) { return [error.message] } })(), true)
    // 同一行程只讀一次(0.1.0-beta.167):讀不到不留快取 —— 同一個資料夾第二次照丟錯;讀得到的回複本,呼叫端改了不影響下一次
    expect('弄壞:讀不到的資料夾第二次照丟錯(失敗不進快取)', (() => { const dir = mkdtempSync(join(tmpdir(), 'backlog-legacy-')); const errs = []; for (let i = 0; i < 2; i += 1) { try { readLegacyLandedAnchors(dir) } catch (error) { errs.push(error.message) } } return errs.length === 2 ? errs : [] })(), true)
    expect('對照:第二次讀(走快取)內容相同,改掉第一次拿到的那份不影響下一次', (() => { try { const first = readLegacyLandedAnchors(root); const size = first.size; first.clear(); const again = readLegacyLandedAnchors(root); return size > 0 && again.size === size ? [] : [`第一次 ${size} 把、清掉後再讀 ${again.size} 把`] } catch (error) { return [error.message] } })(), false)
    expect('弄壞:做完的項有一句「未落地」', covered(userItem({ quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'open', review: reviewed })) })), true)
    expect('弄壞:做完的項有一句「待合回」', covered(userItem({ quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'pending-merge', planned: ['scripts/x.mjs'], review: reviewed })) })), true)
    expect('對照:進行中的項有「未落地」與「待合回」', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: rowsWith(2, row => ({ source: row.source, sentence: row.sentence, state: 'pending-merge', planned: ['scripts/x.mjs'] })).map((row, i) => (i === 3 ? { source: row.source, sentence: row.sentence, state: 'open' } : row)) })), false)
    expect('弄壞:進行中的項「已落地」那列錨點對不上(已落地的部分必齊)', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: rowsWith(0, row => ({ ...row, landed: [{ at: 'docs/rule.md:2', anchor: '不存在的錨點' }] })) })), true)
    expect('弄壞:做完的項有一句沒有核對判定', covered(userItem({ quoteCoverage: rowsWith(1, ({ review: _review, ...row }) => row) })), true)
    expect('弄壞:做完的項有一句核對判定「漏做」', covered(userItem({ quoteCoverage: rowsWith(1, row => ({ ...row, review: { verdict: '漏做', by: 'selftest' } })) })), true)
    const outOfScope = (to) => rowsWith(4, row => ({ source: row.source, sentence: row.sentence, state: 'out-of-scope', to, reason: '這一句屬另一個根因', review: reviewed }))
    expect('對照:不在本項範圍、去處存在', covered(userItem({ quoteCoverage: outOfScope(fakeId('901')) })), false)
    expect('弄壞:去處編號不存在', covered(userItem({ quoteCoverage: outOfScope(fakeId('999')) })), true)
    expect('弄壞:去處已 dropped', covered(userItem({ quoteCoverage: outOfScope(fakeId('902')) })), true)
    expect('弄壞:去處是自己', covered(userItem({ quoteCoverage: outOfScope(fakeId('900')) })), true)
    const bare = (over) => { const { quoteCoverage: _rows, ...item } = userItem(over); return item }
    expect('弄壞:未結的 user 類項沒有表', covered(bare({ status: 'open', doneRef: undefined })), true)
    expect(`弄壞:${COVERAGE_FROM_VERSION} 做完的 user 類項沒有表`, covered(bare({})), true)
    expect('對照:更早版本做完的歷史項沒有表', covered(bare({ doneRef: '0.1.0-beta.160' })), false)
    expect('弄壞:doneRef 是 commit、不在歷史名單、沒有表', covered(bare({ doneRef: 'abcdef1' })), true)
    expect('對照:doneRef 是 commit 的歷史項(HISTORICAL_COMMIT_DONE)沒有表', covered(bare({ id: [...HISTORICAL_COMMIT_DONE.keys()][0], doneRef: 'abcdef1' })), false)
    expect('弄壞:AI 收掉(dropped、沒有 userHold)的 user 類項沒有表', covered(bare({ status: 'dropped', doneRef: undefined, droppedReason: '合成夾具' })), true)
    expect('對照:user 說不做(dropped + userHold)的項沒有表', covered(bare({ status: 'dropped', doneRef: undefined, droppedReason: '合成夾具', userHold: { date: '2026-12-07', quote: '不用做', ref: 'selftest' } })), false)
    expect('弄壞:schema —「已落地」卻沒有落地處', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: rowsWith(0, ({ landed: _landed, ...row }) => row) })] }, schema), true)
    // 分段(split):一句裡有好幾個要求,各段各自落地 / 寫去處;段要逐字、照順序,段與段之間只准剩標點與空白
    const landedPart = (text) => ({ text, state: 'landed', landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }] })
    const awayPart = (text, to = fakeId('901')) => ({ text, state: 'out-of-scope', to, reason: '這一段屬另一個根因' })
    const splitRow = (parts, over = {}) => rowsWith(1, row => ({ source: row.source, sentence: row.sentence, state: 'split', parts, review: reviewed, ...over }))
    expect('對照:一句分兩段,一段落地、一段寫明去處', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')]) })), false)
    expect('對照:分段的列過得了 schema', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')]) })] }, schema).filter(error => error.includes('/items/')), false)
    expect('弄壞:分段漏了一段要求(段與段之間剩下字)', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('做')]) })), true)
    expect('弄壞:分段換了一個字', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('都要做')]) })), true)
    expect('弄壞:分段順序顛倒', covered(userItem({ quoteCoverage: splitRow([awayPart('也要做'), landedPart('第二句')]) })), true)
    expect('弄壞:分段的去處不存在', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做', fakeId('999'))]) })), true)
    expect('弄壞:做完的項有一段「待合回」', covered(userItem({ quoteCoverage: splitRow([landedPart('第二句'), { text: '也要做', state: 'pending-merge', planned: ['scripts/x.mjs'] }]) })), true)
    expect('對照:進行中的項有一段「待合回」', covered(userItem({ status: 'in-progress', doneRef: undefined, quoteCoverage: splitRow([landedPart('第二句'), { text: '也要做', state: 'pending-merge', planned: ['scripts/x.mjs'] }]) })), false)
    expect('弄壞:schema — 分段的列又寫了整句的落地處', validateBacklog({ ...doc, items: [...doc.items, userItem({ quoteCoverage: splitRow([landedPart('第二句'), awayPart('也要做')], { landed: [{ at: 'docs/rule.md:2', anchor: '每一句都要有落地處' }] }) })] }, schema), true)
    // 覆蓋表理由逐字引原話(BL-314 規格核對 M2):2026-12-15 之後登記的原話,那幾列的 reason(split 每一段)要有一段「…」逐字在 source[n];舊列不追溯
    const fragOf = (sentence) => /[^「」\s]{2,}/.exec(sentence)[0]
    const quoted = landedRows.map(row => ({ ...row, reason: `照「${fragOf(row.sentence)}」做到` }))
    const fresh = (over) => userItem({ source: [{ date: '2026-12-16', quote, ref: 'selftest' }], ...over })
    expect('對照:12-15 之後登記的原話,每列理由引一段逐字原話', covered(fresh({ quoteCoverage: quoted })), false)
    expect('弄壞:12-15 之後登記的原話,列沒寫理由', covered(fresh({})), true)
    expect('弄壞:理由引的「」換一個字', covered(fresh({ quoteCoverage: quoted.map((row, i) => (i === 1 ? { ...row, reason: '照「第二句都要做」做到' } : row)) })), true)
    expect('弄壞:理由只引 AI 的摘要', covered(fresh({ quoteCoverage: quoted.map((row, i) => (i === 0 ? { ...row, reason: '照「每一句都落地」做到' } : row)) })), true)
    expect('對照:12-15 當天(含)以前登記的原話,列沒寫理由不追溯', covered(userItem({ source: [{ date: '2026-12-15', quote, ref: 'selftest' }] })), false)
    const freshSplit = (parts) => fresh({ quoteCoverage: quoted.map((row, i) => (i === 1 ? { source: row.source, sentence: row.sentence, state: 'split', parts, review: reviewed } : row)) })
    expect('對照:split 每一段的理由都引逐字原話', covered(freshSplit([{ ...landedPart('第二句'), reason: '「第二句」已落地' }, { ...awayPart('也要做'), reason: '「也要做」屬另一個根因' }])), false)
    expect('弄壞:split 有一段的理由沒引原話', covered(freshSplit([{ ...landedPart('第二句'), reason: '「第二句」已落地' }, { ...awayPart('也要做'), reason: '屬另一個根因' }])), true)
    // 真實正本:拿掉某一項的最後一列 → 紅且點名它;做完的項把一列的核對判定拿掉 → 紅
    const repoFiles = fileReaders(snapshot.files)
    const repoLegacy = readLegacyLandedAnchors(root)
    expect('原樣:真實過渡名單不含「基準唯一、後來才多處」的鑰匙(第二輪核對實測的 BL-279 reviewerModel、BL-420 檢查重疊候選)', [landedAnchorKey('BL-279', GOAL_COVERAGE_PATH, 'reviewerModel'), landedAnchorKey('BL-420', 'scripts/lib/defense-health.mjs', '檢查重疊候選')].filter(key => repoLegacy.has(key)).map(key => key.replace(/\u0000/g, ' ')), false)
    const realBase = quoteCoverageProblems(doc, repoFiles, repoLegacy)
    expect('原樣:原話逐句覆蓋(真實正本)', realBase, null)
    const probe = doc.items.find(item => coverageRequirement(item) !== 'none' && item.quoteCoverage?.length)
    const closedProbe = doc.items.find(item => coverageRequirement(item) === 'closed' && item.quoteCoverage?.length)
    if (!probe || !closedProbe) { results.push(false); console.log('FAIL  原話逐句覆蓋真實對照:正本裡找不到有表的 user 類項(儀器失效:沒有樣本)') } else {
      const cut = clone(); cut.items.find(item => item.id === probe.id).quoteCoverage.pop()
      const cutErrors = quoteCoverageProblems(cut, repoFiles, repoLegacy).filter(error => !realBase.includes(error))
      results.push(cutErrors.some(error => error.startsWith(`${probe.id}: `)))
      console.log(`${cutErrors.length ? 'PASS' : 'FAIL'}  弄壞:${probe.id} 拿掉最後一列 → ${cutErrors.length ? `紅(${cutErrors[0].slice(0, 80)}…)` : '綠'}`)
      const unreviewed = clone(); delete unreviewed.items.find(item => item.id === closedProbe.id).quoteCoverage[0].review
      const unreviewedErrors = quoteCoverageProblems(unreviewed, repoFiles, repoLegacy).filter(error => !realBase.includes(error))
      results.push(unreviewedErrors.some(error => error.startsWith(`${closedProbe.id}: `)))
      console.log(`${unreviewedErrors.length ? 'PASS' : 'FAIL'}  弄壞:${closedProbe.id}(${closedProbe.status})第 1 列拿掉核對判定 → ${unreviewedErrors.length ? '紅' : '綠'}`)
    }
  }
  // 目標缺口表(BL-341 規劃 2.0「檢查」四格):原樣的錯當底(例:佔號還沒取號),每一格只看比原樣多出來的錯
  {
    const coverage = readJson(root, GOAL_COVERAGE_PATH)
    const goalSchema = readJson(root, GOAL_COVERAGE_SCHEMA_PATH)
    const repoFiles = fileReaders(snapshot.files)
    const judge = (table) => goalCoverageProblems({ coverage: table, doc, files: repoFiles, schema: goalSchema })
    const goalBase = judge(coverage)
    const goalDelta = (table) => judge(table).filter(error => !goalBase.includes(error))
    const cloneCoverage = () => JSON.parse(JSON.stringify(coverage))
    const only = (errors, needle) => errors.filter(error => error.includes(needle))
    const broken = cloneCoverage()
    broken.blocks[0].quotes[0].text = `${broken.blocks[0].quotes[0].text.slice(0, -1)}囗`
    expect(`弄壞:目標缺口表塊「${coverage.blocks[0].id}」的原話片段換一個字`, goalDelta(broken), true)
    const doneItem = doc.items.find(item => item.status === 'done')
    const toDone = cloneCoverage(); toDone.gaps[0].backlog = [doneItem.id]
    expect(`弄壞:缺口 ${coverage.gaps[0].id} 指向已做完的 ${doneItem.id}`, goalDelta(toDone), true)
    const bare = cloneCoverage(); delete bare.gaps[0].backlog
    expect(`弄壞:缺口 ${coverage.gaps[0].id} 沒寫待辦`, goalDelta(bare), true)
    const withMeans = (table) => table.blocks.flatMap(block => block.components).find(component => component.means?.length)
    const farLine = cloneCoverage(); withMeans(farLine).means[0].ref = `${withMeans(farLine).means[0].ref.split(':')[0]}:999999`
    expect('弄壞:現有手段的行號超出檔案', goalDelta(farLine), true)
    // 手段的引用 = 錨點(anchored-ref.mjs):句子在且唯一 → 綠(提示偏了也綠);句子不在 / 多處 → 紅;表裡有一條錨點後,純 檔:行 → 紅(過渡自己關)
    const allMeans = (table) => table.blocks.flatMap(block => block.components || []).flatMap(component => component.means || [])
    // @cite-fixture:行號故意偏(提示偏了仍綠的對照),不是真引用
    const readmeAnchor = 'governance/backlog/README.md:9 「待辦正本(整個 repo 唯一住處)」'
    const anchoredAll = cloneCoverage(); for (const mean of allMeans(anchoredAll)) mean.ref = readmeAnchor
    expect('對照:手段全部寫成錨點(句子在、唯一,行號提示偏了)', goalDelta(anchoredAll), false)
    const anchorGone = cloneCoverage(); for (const mean of allMeans(anchorGone)) mean.ref = readmeAnchor
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md 「待辦正本不存在的一句囗」'
    expect('弄壞:手段的錨點句子不在檔裡', goalDelta(anchorGone).filter(error => error.includes('句子不在')), true)
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md 「待辦」'
    expect('弄壞:手段的錨點句子在檔裡不只一處', goalDelta(anchorGone).filter(error => error.includes('出現')), true)
    allMeans(anchorGone)[0].ref = 'governance/backlog/README.md:1'
    expect('弄壞:表裡已有錨點引用,另一條還是純 檔:行', goalDelta(anchorGone).filter(error => error.includes('沒有錨點句子')), true)
    // 還原:同一份弄壞的表把四處改回原樣 → 沒有比原樣多出來的錯(判定只看內容、不記狀態)
    broken.blocks[0].quotes[0].text = coverage.blocks[0].quotes[0].text
    broken.gaps[0].backlog = [...coverage.gaps[0].backlog]
    withMeans(broken).means[0].ref = withMeans(coverage).means[0].ref
    expect('還原:四處改回原樣', goalDelta(broken), false)
    // BL-421 (1) 組成:拿掉「長久不變肥」的「檢查」組成的手段與缺口 → 紅(指名那一樣掉了);補回 → 綠
    const checksOf = (table) => table.blocks.find(block => block.id === 'sustainable')?.components.find(component => component.id === 'sus-checks')
    if (!checksOf(coverage)) expect('找不到 sustainable / sus-checks 組成(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const dropped = cloneCoverage(); delete checksOf(dropped).means; delete checksOf(dropped).gaps
      expect('弄壞:長久不變肥的「檢查」組成拿掉手段與缺口', only(goalDelta(dropped), '組成 sus-checks'), true)
      if (checksOf(coverage).means) checksOf(dropped).means = JSON.parse(JSON.stringify(checksOf(coverage).means))
      if (checksOf(coverage).gaps) checksOf(dropped).gaps = [...checksOf(coverage).gaps]
      expect('還原:「檢查」組成補回手段與缺口', goalDelta(dropped), false)
    }
    const misquote = cloneCoverage(); withMeans(misquote).quote = `${withMeans(misquote).quote}囗`
    expect('弄壞:組成的 quote 不在它出處那一行', only(goalDelta(misquote), '不在'), true)
    // BL-421 (6) 原話覆蓋(逐句):拿掉 speed 塊某一句的「如期」→ 紅、點名那一句且列出「如期」;補回 → 綠(受測物 = 真實資料裡接「如期」的那一句)
    const speedGoalId = coverage.blocks.flatMap(block => block.quotes || []).find(quote => quote.text === '如期')?.goal
    const isSpeed = (quote) => quote.goal === speedGoalId && quote.text === '如期'
    const speedOf = (table) => table.blocks.find(block => (block.quotes || []).some(isSpeed))
    const firstGoal = (coverage.goals || []).find(goal => goal.id === speedGoalId)
    const firstIndex = (coverage.goals || []).indexOf(firstGoal)
    if (!speedOf(coverage) || !firstGoal) expect('沒有任何一塊接「如期」(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const speedId = speedOf(coverage).id
      const uncovered = cloneCoverage(); const speedBlock = uncovered.blocks.find(block => block.id === speedId)
      speedBlock.quotes = speedBlock.quotes.filter(quote => !isSpeed(quote))
      expect(`弄壞:拿掉 ${speedGoalId}「如期」那一段 → 點名 ${speedGoalId}、列出沒蓋到的「如期」`, only(only(goalDelta(uncovered), `目標句 ${speedGoalId}(`), '「如期」'), true)
      speedBlock.quotes = JSON.parse(JSON.stringify(speedOf(coverage).quotes))
      expect('還原:補回「如期」', goalDelta(uncovered), false)
      // frame 只准開頭到第一段塊引文之前(goalFrameProblem):放寬成整句不得蓋掉沒有塊接的段落
      const sentence = firstGoal.text
      if (!firstGoal.frame || !sentence.startsWith(firstGoal.frame) || sentence === firstGoal.frame) expect(`${speedGoalId} 的 text / frame 讀不到(對照組的受測物不在)`, ['缺受測物'], false)
      else {
        const widened = cloneCoverage(); widened.goals[firstIndex].frame = sentence
        expect(`弄壞:${speedGoalId} frame 放寬成整句 → 紅(點名 frame)`, only(goalDelta(widened), `${speedGoalId} 的 frame`), true)
        widened.blocks.find(block => block.id === speedId).quotes = speedBlock.quotes.filter(quote => !isSpeed(quote))
        expect('弄壞:frame 整句、同時拿掉「如期」→ 仍列出「如期」', only(goalDelta(widened), '「如期」'), true)
        const longer = cloneCoverage(); longer.goals[firstIndex].frame = sentence.slice(0, firstGoal.frame.length + 1)
        expect('弄壞:frame 多吃第一段塊引文的一個字 → 紅', only(goalDelta(longer), `${speedGoalId} 的 frame`), true)
        widened.goals[firstIndex].frame = firstGoal.frame; widened.blocks.find(block => block.id === speedId).quotes = JSON.parse(JSON.stringify(speedOf(coverage).quotes))
        expect('還原:frame 與「如期」改回原樣', goalDelta(widened), false)
      }
    }
    // goals 逐句(2026-12-15 user「確保最佳實務且目標囊括我所有原話的目標，如果我原話合理的話」):每一句合理的原話都要被塊接住,
    // 拿掉一句的覆蓋 → 紅且點名那一句;補回 → 綠。受測物 = 第一句以外、有塊引文的現行目標句(真實資料,不合成)
    const active = (coverage.goals || []).filter(goal => goalIsActive(goal) && goal.id !== speedGoalId)
    const quotedOf = (table, id) => table.blocks.flatMap(block => (block.quotes || []).filter(quote => quote.goal === id))
    const probe = active.find(goal => goal.id !== coverage.goals[0].id && quotedOf(coverage, goal.id).length)
    if (!probe) expect('找不到「如期」那一句以外有塊引文的現行目標句(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const dropOne = cloneCoverage()
      for (const block of dropOne.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      expect(`弄壞:拿掉 ${probe.id} 的所有塊引文 → 紅且點名 ${probe.id}`, only(goalDelta(dropOne), `目標句 ${probe.id}(`), true)
      for (const [index, block] of dropOne.blocks.entries()) block.quotes = JSON.parse(JSON.stringify(coverage.blocks[index].quotes))
      expect(`還原:${probe.id} 的塊引文補回`, goalDelta(dropOne), false)
      // 塊引文寫錯出自哪一句(引到別一句沒有的字)→ 紅
      const probeQuote = quotedOf(coverage, probe.id)[0].text
      const other = (coverage.goals || []).find(goal => goalIsActive(goal) && goal.id !== probe.id && !goal.text.includes(probeQuote))
      const wrongGoal = cloneCoverage(); quotedOf(wrongGoal, probe.id)[0].goal = other.id
      expect(`弄壞:${probe.id} 的塊引文改標出自 ${other.id}(${other.id} 沒有那段字)`, only(goalDelta(wrongGoal), `不是 ${other.id} 的逐字片段`), true)
      // 依據寫錨點(anchored-ref.mjs):只寫 檔:行 → 紅;句子不在 → 紅;行號提示偏了 → 綠
      const basisWith = (ref) => { const table = cloneCoverage(); table.goals.find(goal => goal.id === probe.id).basis = [ref]; return table }
      expect(`弄壞:${probe.id} 的依據只寫 檔:行`, only(goalDelta(basisWith('governance/backlog/README.md:1')), '只寫 檔:行'), true)
      expect(`弄壞:${probe.id} 的依據錨點句子不在檔裡`, only(goalDelta(basisWith('governance/backlog/README.md 「待辦正本不存在的一句囗」')), '句子不在'), true)
      // @cite-fixture:行號故意偏(提示偏了仍綠的對照),不是真引用
      expect(`對照:${probe.id} 的依據寫錨點、行號提示偏了`, goalDelta(basisWith('governance/backlog/README.md:9 「待辦正本(整個 repo 唯一住處)」')), false)
      expect('弄壞:塊引文指到不存在的目標句', only(goalDelta((() => { const table = cloneCoverage(); quotedOf(table, probe.id)[0].goal = 'G999'; return table })()), '不在 goals'), true)
      // 不合理要寫理由(理由空白 → 紅;寫了 → 不合理的句子不必塊接,但塊也不准引它)
      const unreasonable = cloneCoverage(); const row = unreasonable.goals.find(goal => goal.id === probe.id)
      row.verdict = '不合理'; delete row.scope; delete row.excluded; row.reason = '    ' // 四個空白:過得了 schema 的 minLength 4,擋它的是逐列判定的 trim
      for (const block of unreasonable.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      expect(`弄壞:${probe.id} 判不合理、理由空白 → 紅`, only(goalDelta(unreasonable), '沒寫理由'), true)
      row.reason = '合成:這一句判不合理的理由'
      expect(`對照:${probe.id} 判不合理、寫了理由 → 不要求塊接、留在 goals`, goalDelta(unreasonable), false)
      for (const [index, block] of unreasonable.blocks.entries()) block.quotes = JSON.parse(JSON.stringify(coverage.blocks[index].quotes))
      expect(`弄壞:${probe.id} 判不合理,塊還引它 → 紅`, only(goalDelta(unreasonable), '判不合理,不量'), true)
      // 不重複:第一列以外沒寫最接近的既有句 → 紅;nearest 指到排在後面的列 → 紅;同一句開兩列 → 紅
      const noNearest = cloneCoverage(); delete noNearest.goals.find(goal => goal.id === probe.id).nearest
      expect(`弄壞:${probe.id} 沒寫最接近的既有句(nearest)`, only(goalDelta(noNearest), `目標句 ${probe.id} 沒寫最接近的既有句`), true)
      const forward = cloneCoverage(); forward.goals.find(goal => goal.id === probe.id).nearest.goal = forward.goals.at(-1).id === probe.id ? probe.id : forward.goals.at(-1).id
      expect(`弄壞:${probe.id} 的 nearest 指到排在它後面的列(或自己)`, only(goalDelta(forward), '要是排在它前面的某一列'), true)
      const dup = cloneCoverage(); const twin = JSON.parse(JSON.stringify(dup.goals.find(goal => goal.id === probe.id)))
      twin.id = 'G999'; twin.nearest = { goal: probe.id, diff: '合成:同一句' }; delete twin.supersededBy; dup.goals.push(twin)
      expect(`弄壞:${probe.id} 同一句開兩列 → 紅(要併成一列)`, only(goalDelta(dup), '有同一句'), true)
      // 取代不刪:被取代的句子不必塊接;塊還引被取代的句子 → 紅;取代日期對不上 → 紅
      const replaced = cloneCoverage(); const old = replaced.goals.find(goal => goal.id === probe.id)
      const newer = replaced.goals.find(goal => goal.id !== probe.id && goalIsActive(goal) && goal.id !== speedGoalId)
      const newerDate = (/^(BL-\d+) source\[(\d+)\]$/.exec(newer.from) || []).slice(1)
      const dateOf = newerDate.length ? doc.items.find(item => item.id === newerDate[0])?.source?.[Number(newerDate[1])]?.date : null
      old.supersededBy = { goal: newer.id, date: dateOf ?? '2026-12-15', how: '收窄' }
      expect(`弄壞:${probe.id} 已被 ${newer.id} 取代、塊還引它 → 紅`, only(goalDelta(replaced), '已被'), true)
      for (const block of replaced.blocks) block.quotes = block.quotes.filter(quote => quote.goal !== probe.id)
      const replacedErrors = goalDelta(replaced).filter(error => !error.includes('比它') )
      expect(`對照:${probe.id} 被取代、塊不再引它 → 不要求塊接(出處留在 goals)`, replacedErrors, false)
      if (dateOf) {
        old.supersededBy.date = '2000-01-01'
        expect(`弄壞:取代日期不是 ${newer.id} 那句原話的日期 → 紅`, only(goalDelta(replaced), '的日期'), true)
      }
      const looped = cloneCoverage(); const loopA = looped.goals.find(goal => goal.id === probe.id); const loopB = looped.goals.find(goal => goal.id === newer.id)
      loopA.supersededBy = { goal: newer.id, date: '2026-12-15', how: '推翻' }; loopB.supersededBy = { goal: probe.id, date: '2026-12-15', how: '推翻' }
      expect('弄壞:兩句互相取代(繞圈)→ 紅', only(goalDelta(looped), '繞圈'), true)
    }
    // 現行資料本身:被取代的每一列都沒有塊引它(0 列也成立 —— 0.1.0-beta.167 G18 改判部分合理後沒有被取代的列;規則本身由上面合成的
    // 「已被取代、塊還引它 → 紅」與對照組驗,不靠真實資料剛好有樣本)
    const realSuperseded = (coverage.goals || []).filter(goal => goal.supersededBy)
    expect(`原樣:真實 goals 被取代的列(${realSuperseded.length} 列)沒有塊引它`, realSuperseded.filter(goal => quotedOf(coverage, goal.id).length).map(goal => `${goal.id} 還有塊引它`), false)
    // 部分合理:沒寫合理範圍 → 紅
    const partial = (coverage.goals || []).find(goal => goal.verdict === '部分合理')
    if (!partial) expect('找不到部分合理的目標句(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const noScope = cloneCoverage(); delete noScope.goals.find(goal => goal.id === partial.id).scope
      expect(`弄壞:${partial.id} 判部分合理、沒寫合理範圍 → 紅`, only(goalDelta(noScope), '沒寫合理的範圍'), true)
    }
    // 每則原話的長期目標判定(source[].goal):判成某句卻沒掛進那一列的出處 → 紅;掛進 alsoFrom → 綠
    const judgedDoc = JSON.parse(JSON.stringify(doc))
    const stray = judgedDoc.items.find(item => item.source?.length && !(coverage.goals || []).some(goal => goal.from === `${item.id} source[0]` || (goal.alsoFrom || []).some(entry => entry.from === `${item.id} source[0]`)))
    stray.source[0].goal = coverage.goals[0].id
    const judgedErrors = (table) => goalCoverageProblems({ coverage: table, doc: judgedDoc, files: repoFiles, schema: goalSchema }).filter(error => !goalBase.includes(error))
    expect(`弄壞:${stray.id} source[0] 判成 ${coverage.goals[0].id}、那一列的出處沒列它 → 紅`, only(judgedErrors(coverage), `${stray.id} source[0]: 判成長期目標`), true)
    const listedGoal = cloneCoverage(); listedGoal.goals[0].alsoFrom = [...(listedGoal.goals[0].alsoFrom || []), { from: `${stray.id} source[0]`, text: stray.source[0].quote.slice(0, 8), same: '合成' }]
    expect(`還原:${stray.id} source[0] 掛進 ${coverage.goals[0].id} 的 alsoFrom`, judgedErrors(listedGoal).filter(error => error.includes('判成長期目標')), false)
    // BL-421 (2) 新待辦對到目標:合成一項編號大於 GOAL_LINK_AFTER 的 engineering(編號用組字串拼,理由同下方)
    const gapless = coverage.blocks.flatMap(block => block.components.map(component => ({ block: block.id, component }))).find(entry => !entry.component.means?.length)
    if (!gapless) expect('找不到沒有手段的組成(對照組的受測物不在)', ['缺受測物'], false)
    else {
      const synthId = `BL-${GOAL_LINK_AFTER + 600}`
      const withItem = (extra) => ({ ...doc, items: [...doc.items, { id: synthId, kind: 'engineering', status: 'open', valueGate: '③', title: '合成', ...extra }] })
      const judgeWith = (table, document) => goalCoverageProblems({ coverage: table, doc: document, files: repoFiles, schema: goalSchema }).filter(error => !goalBase.includes(error) && error.startsWith(`${synthId}: `))
      expect('弄壞:新登記的 engineering 項沒寫 goalLink', judgeWith(coverage, withItem({})), true)
      expect('對照:寫 goalLink { none: 理由 }', judgeWith(coverage, withItem({ goalLink: { none: '合成:對不到任何一塊' } })), false)
      const link = { block: gapless.block, component: gapless.component.id }
      expect(`弄壞:對到沒手段的組成 ${link.component} 卻標只記`, only(judgeWith(coverage, withItem({ goalLink: link, valueGate: 'recordOnly' })), 'recordOnly'), true)
      expect(`弄壞:對到沒手段的組成 ${link.component} 卻不在缺口表`, only(judgeWith(coverage, withItem({ goalLink: link })), '要進缺口表'), true)
      const listed = cloneCoverage(); const gapId = gapless.component.gaps[0]; listed.gaps.find(gap => gap.id === gapId).backlog.push(synthId)
      expect(`還原:合成項寫進缺口 ${gapId}、價值閘 ③`, judgeWith(listed, withItem({ goalLink: link })), false)
    }
  }
  // README 第 11 條「原話進正本」(BL-314 (1)):正本裡宣稱是原話的字要逐字在 source。合成項兩面 + 真實正本兩面
  {
    const fakeId = (n) => ['BL', n].join('-')
    const said = '此外，如果我的原話合理，確保所有任務的目標都有涵括我的原話'
    const holder = { id: fakeId('920'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-920', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 920, orderReason: '合成夾具', source: [{ date: '2026-12-15', quote: said, ref: 'selftest' }] }
    const eng = (over) => ({ id: fakeId('921'), oldIds: [], title: '合成工程項', kind: 'engineering', rootCause: 'selftest-root-921', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具', ...over })
    const claims = (over) => quoteClaimProblems({ items: [holder, eng(over)] })
    expect('對照:「「X」在 BL-xxx source[0]」X 逐字在那一則', claims({ evidence: [`2026-12-16:「確保所有任務的目標都有涵括我的原話」在 ${fakeId('920')} source[0]`] }), false)
    expect('對照:引文帶刪節號,各段依序在同一則原話', claims({ evidence: [`2026-12-16:「此外，如果我的原話合理…都有涵括我的原話」在 ${fakeId('920')} source`] }), false)
    expect('弄壞:「「X」在 BL-xxx source」X 換一個字(涵括 → 包含)', claims({ evidence: [`2026-12-16:「確保所有任務的目標都有包含我的原話」在 ${fakeId('920')} source[0]`] }), true)
    expect('弄壞:刪節號前後兩段順序顛倒', claims({ evidence: [`2026-12-16:「都有涵括我的原話…此外，如果我的原話合理」在 ${fakeId('920')} source`] }), true)
    expect('弄壞:舊條目(日期在上線前)的「在 BL-xxx source」宣稱也照驗', claims({ evidence: [`2026-12-01:「捏造的一句話」在 ${fakeId('920')} source`] }), true)
    expect('對照:未結項 suggestion 寫「原話「X」」,X 逐字在某一項 source', claims({ suggestion: `照 user 原話「確保所有任務的目標都有涵括我的原話」做` }), false)
    expect('弄壞:未結項 suggestion 寫「原話「X」」,X 是 AI 的摘要', claims({ suggestion: `照 user 原話「每個任務都要寫進原話」做` }), true)
    expect('弄壞:上線後的 evidence 寫「原話(逐字):「X」」,X 不在任何 source', claims({ evidence: ['2026-12-16 原話(逐字):「沒登記過的一句話」'] }), true)
    expect('對照:上線前的 evidence 寫「原話「X」」不追溯', claims({ evidence: ['2026-12-01 原話:「沒登記過的一句話」'] }), false)
    expect('對照:「原話」後面隔一段說明才接「」(不是引原話)不判', claims({ suggestion: '逐條找原話:找不到改標「AI 推導」' }), false)
    expect('對照:做完項沒寫日期的 evidence 不追溯', claims({ status: 'done', doneRef: COVERAGE_FROM_VERSION, verifiedAt: undefined, evidence: ['user 原話「沒登記過的一句話」'] }), false)
    // --brief:每一類都印 user 原話(工程項帶 source 的,之前只印 title / suggestion / evidence)、每一份都印目標原話(兩面)
    const goals = [{ id: 'G1', from: `${fakeId('920')} source[0]`, verdict: '合理', text: said }, { id: 'G2', from: 'selftest:1', verdict: '部分合理', text: '合成第二句', scope: '合成範圍' }]
    const engBrief = renderBrief(eng({ source: [{ date: '2026-12-15', quote: '工程項帶的一句原話', ref: 'selftest' }] }), { goals })
    expect('對照:工程項帶 source → --brief 逐字印出原話、也印目標原話', engBrief.includes('source[0](2026-12-15,selftest):「工程項帶的一句原話」') && engBrief.includes(`「${said}」`) ? [] : ['--brief 漏印原話或目標'], false)
    expect('對照:user 類 --brief 也印目標原話', renderBrief(holder, { goals }).includes('### 所有任務共同的目標原話') ? [] : ['user 類漏印目標'], false)
    // brief 教的欄位名 = 交件草稿 schema 的欄位(0.1.0-beta.167 規格核對 M4:曾教 how / notApplicable,schema 收的是 goal / verdict / ref / item)
    const alignmentFields = (() => { try { return Object.keys(readJson(root, 'scripts/schemas/shared-drafts.schema.json').properties.goalAlignment.items.properties) } catch { return [] } })()
    const briefText = renderBrief(holder, { goals })
    expect('對照:--brief 教的 goalAlignment 欄位 = 交件草稿 schema 的每一個欄位(讀不到 schema = 紅)', alignmentFields.length && alignmentFields.every(field => briefText.includes(`${field}(`)) ? [] : [`brief 沒教到 ${alignmentFields.filter(field => !briefText.includes(`${field}(`)).join('、') || 'schema 讀不到'}`], false)
    expect('對照:--brief 不教 schema 沒有的欄位(曾教 how / notApplicable)', /\b(?:how|notApplicable)\(/.test(briefText) ? ['教了 schema 不收的欄位'] : [], false)
    expect('弄壞:不給目標 → 不印目標段(讀不到時 CLI 另印「量不到」)', renderBrief(eng({}), {}).includes('所有任務共同的目標原話') ? [] : ['沒給目標就不該有目標段'], true)
    expect('對照:每一句目標都印、部分合理的印合理範圍', renderBrief(holder, { goals }).includes('G2(selftest:1,部分合理):「合成第二句」—— 合理的範圍:合成範圍') ? [] : ['漏印第二句或範圍'], false)
    const realGoals = (() => { try { return briefGoals(readJson(root, GOAL_COVERAGE_PATH)) } catch { return null } })()
    expect('原樣:真實目標缺口表讀得到合理、沒被取代的目標句(--brief 才印得出來)', realGoals ? [] : ['讀不到 goals'], false)
    const realCoverage = readJson(root, GOAL_COVERAGE_PATH)
    // 被取代的不印:在真實表上合成一列被取代(不靠真實資料剛好有樣本)
    const supersededCoverage = JSON.parse(JSON.stringify(realCoverage))
    const [keep, gone] = (supersededCoverage.goals || []).filter(goalIsActive)
    if (gone) gone.supersededBy = { goal: keep.id, date: '2026-12-15', how: '收窄' }
    const printed = gone ? briefGoals(supersededCoverage) : null
    expect('對照:被取代的目標句不印(只印現行的)', printed && !printed.some(goal => goal.id === gone.id) && printed.some(goal => goal.id === keep.id) ? [] : ['真實表不到兩句現行目標,或被取代的被印出來了'], false)
    // 真實正本:原樣綠;把 BL-314 evidence 裡「在 BL-537 source」那一句的引文換一個字 → 紅並點名 BL-314
    expect('原樣:正本裡宣稱是原話的字', quoteClaimProblems(doc), false)
    const real = clone()
    const target = real.items.find(item => (item.evidence || []).some(entry => /」在 BL-\d{3} source/.test(entry)))
    if (!target) { results.push(false); console.log('FAIL  原話宣稱真實樣本:正本裡找不到「…」在 BL-xxx source 的寫法(儀器失效:沒有樣本)') } else {
      target.evidence = target.evidence.map(entry => entry.replace(/「([^「」]{2,})」(在 BL-\d{3} source)/, (_, text, tail) => `「${text.slice(0, -1)}嗎」${tail}`))
      const red = quoteClaimProblems(real)
      expect(`弄壞:真實正本 ${target.id} 的「…」在 BL-xxx source 引文改一個字`, red.filter(error => error.startsWith(`${target.id}:`)), true)
    }
  }
  // README 第 12 條:判定逐則點名原話(BL-502)。合成判定表 + 真實樣本(BL-011 的原話與 2026-12-14 的三條判定 evidence)兩面對照
  {
    const fakeId = (n) => ['BL', n].join('-')
    const judge = (items, options) => decisionProblems({ items }, options)
    const userQuotes = ['表格要照標竿跑。', '既有好的不要改壞。', '捲軸不要比標竿退步。']
    const userItem = (over = {}) => ({ id: fakeId('910'), oldIds: [], title: '合成 user 項', kind: 'user-directed', rootCause: 'selftest-root-910', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 910, orderReason: '合成夾具', source: userQuotes.map((quote, index) => ({ date: '2026-12-14', quote, ref: `selftest ${index}` })), ...over })
    const askItem = { id: fakeId('911'), oldIds: [], title: '合成要 user 拍板', kind: 'user-decision', scope: 'product-ui-ux-decision', rootCause: 'selftest-root-911', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], order: 911, orderReason: '合成夾具', source: [{ date: '2026-12-14', quote: '結構要選哪個你先列出來', ref: 'selftest' }] }
    const engItem = { id: fakeId('912'), oldIds: [], title: '合成工程項', kind: 'engineering', rootCause: 'selftest-root-912', status: 'open', verifiedAt: 'abcdef1', evidence: ['合成夾具'], valueGate: '③', suggestion: '合成夾具' }
    const answered = { ...askItem, id: fakeId('913'), rootCause: 'selftest-root-913', status: 'done', doneRef: COVERAGE_FROM_VERSION, order: 913 }
    const checks = [
      { source: 0, verdict: '相關', quote: '照標竿跑', how: '結構照標竿' },
      { source: 1, verdict: '衝突', quote: '不要改壞', reason: '照標竿會讓快捲變慢,兩句相拉', to: fakeId('911') },
      { source: 2, verdict: '無關', reason: '這一題不碰捲軸' },
    ]
    const decision = (over = {}) => ({ id: 'D1', date: '2026-12-14', by: 'selftest', topic: '合成:表格結構', decision: '交 user 選', sourceChecks: checks, ...over })
    const withDecision = (over = {}, itemOver = {}) => [userItem({ decisions: [decision(over)], ...itemOver }), askItem, engItem, answered]
    const table = [
      ['每一則都點名(相關 / 衝突交 user / 無關)', withDecision(), false],
      ['少判一則(source[2])', withDecision({ sourceChecks: checks.slice(0, 2) }), true],
      ['同一則判兩次', withDecision({ sourceChecks: [...checks, { source: 2, verdict: '無關', reason: '再判一次' }] }), true],
      ['判了不存在的一則(source[5])', withDecision({ sourceChecks: [...checks, { source: 5, verdict: '無關', reason: '不存在' }] }), true],
      ['相關的片段不是原話逐字', withDecision({ sourceChecks: [{ ...checks[0], quote: '照著標竿跑' }, checks[1], checks[2]] }), true],
      ['衝突的去處不存在', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('999') }, checks[2]] }), true],
      ['衝突的去處是工程項(不是交 user)', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('912') }, checks[2]] }), true],
      ['衝突的去處 user 已拍板(done),判定沒照答覆改', withDecision({ sourceChecks: [checks[0], { ...checks[1], to: fakeId('913') }, checks[2]] }), true],
      ['user 補了一則新原話,判定沒補判', withDecision({}, { source: [...userItem().source, { date: '2026-12-15', quote: '再補一句。', ref: 'selftest 3' }] }), true],
      ['別項的原話(item)逐字', withDecision({ sourceChecks: [...checks, { item: fakeId('911'), source: 0, verdict: '相關', quote: '先列出來', how: '列兩候選' }] }), false],
      ['別項的原話片段不是逐字', withDecision({ sourceChecks: [...checks, { item: fakeId('911'), source: 0, verdict: '相關', quote: '先選一個', how: '列兩候選' }] }), true],
      ['item 寫自己', withDecision({ sourceChecks: [...checks, { item: fakeId('910'), source: 0, verdict: '無關', reason: '寫錯 item' }] }), true],
      ['判定 id 重複', [userItem({ decisions: [decision(), decision({ topic: '合成:另一題' })] }), askItem, engItem, answered], true],
      ['refs 指向不存在的編號', withDecision({ refs: [fakeId('999')] }), true],
      ['evidence 寫「協調者判定」、日期在上線之後、沒指到判定紀錄', [userItem({ evidence: ['2026-12-15 規格核對:協調者判定:M1 保留舊順序'] }), askItem], true],
      ['同一條 evidence 指到存在的判定紀錄', withDecision({}, { evidence: ['2026-12-15 規格核對:協調者判定:M1 保留舊順序(判定紀錄 D1)'] }), false],
      ['evidence 指到不存在的判定紀錄', withDecision({}, { evidence: ['2026-12-15 協調者答對、走 B(判定紀錄 D1、D9)'] }), true],
      ['evidence 判定字樣、日期是上線那天或更早(不追溯)', [userItem({ evidence: [`${DECISION_MARKER_AFTER} 協調者判定:M1 保留舊順序`] }), askItem], false],
      ['上線那天以前的 evidence 指到不存在的判定紀錄(指了就要在)', withDecision({}, { evidence: [`${DECISION_MARKER_AFTER} 協調者判定(判定紀錄 D7):保留`] }), true],
      ['evidence 判定字樣、沒寫日期', [userItem({ evidence: ['協調者自己拍板:採甲'] }), askItem], true],
      ['工程項的 evidence 判定字樣(不判,依據的 user 原話記在那一項)', [engItem, { ...engItem, id: fakeId('914'), rootCause: 'selftest-root-914', evidence: ['2026-12-15 協調者判定:不改'] }], false],
    ]
    for (const [label, items, want] of table) {
      const errors = judge(items)
      const got = errors.length > 0
      results.push(got === want)
      console.log(`${got === want ? 'PASS' : 'FAIL'}  判定逐則點名判定表:${label} → ${got ? `紅(${errors[0].slice(0, 90)}…)` : '綠'}(應${want ? '紅' : '綠'})`)
    }
    const schemaItems = (items) => validateBacklog({ ...doc, items: [...doc.items, ...items] }, schema).filter(error => error.includes('/items/'))
    expect('對照:合成判定過得了 schema', schemaItems(withDecision()), false)
    expect('弄壞:schema —「相關」沒寫怎麼守', schemaItems(withDecision({ sourceChecks: [{ source: 0, verdict: '相關', quote: '照標竿跑' }, checks[1], checks[2]] })), true)
    expect('弄壞:schema —「無關」寫了交 user 的去處', schemaItems(withDecision({ sourceChecks: [checks[0], checks[1], { ...checks[2], to: fakeId('911') }] })), true)
    expect('弄壞:schema — 工程項寫 decisions(判定記在它依據的 user 類項)', schemaItems([askItem, { ...engItem, decisions: [decision()] }]), true)
    const brief = renderBrief(userItem({ decisions: [decision()] }))
    expect('對照:--brief 印出判定紀錄與每一則的判定', brief.includes('### 判定紀錄') && checks.every(check => brief.includes(`| source[${check.source}] | ${check.verdict} |`)) ? [] : ['--brief 沒印判定紀錄'], false)
    expect('對照:沒有判定的項 --brief 不印判定段', renderBrief(userItem()).includes('### 判定紀錄') ? ['多印了'] : [], false)
    // 真實樣本(BL-011,錨例):2026-12-13「採 F2」只依 source[7] 下判定、2026-12-14 規格核對「M2 採甲」沒引任何一則 → 只點 source[7] 的判定要紅、而且點名漏掉的 source[6]
    //(「標竿訂好之後就是直接照著跑」);每一則都點名 → 綠。原話與 evidence 都讀真實正本(項目不刪,只改狀態,README 第 5 條)
    const anchor = doc.items.find(item => item.id === 'BL-011')
    const anchorQuote = (index, length = 12) => anchor?.source?.[index]?.quote.replace(/^[…\s「」]+/, '').slice(0, length)
    if (!anchor || (anchor.source || []).length < 8) { results.push(false); console.log('FAIL  判定真實樣本:正本裡找不到 BL-011 或它的原話少於 8 則(儀器失效:沒有樣本)') } else {
      const realOther = doc.items.filter(item => item.id !== anchor.id)
      const onlySeven = { id: 'D1', date: '2026-12-14', by: 'selftest(錨例重現)', topic: 'F2 規格核對 M2:表格結構', decision: '採甲(保留面板結構)', sourceChecks: [{ source: 7, verdict: '相關', quote: anchorQuote(7), how: '只依這一則下判定(錨例)' }] }
      const redErrors = judge([{ ...anchor, decisions: [onlySeven] }, ...realOther]).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(redErrors.some(error => error.includes('source[6]')))
      console.log(`${redErrors.some(error => error.includes('source[6]')) ? 'PASS' : 'FAIL'}  弄壞:BL-011 判定只點 source[7](錨例)→ ${redErrors.length ? `紅、點名漏掉的 source[6](${redErrors[0].slice(0, 70)}…)` : '綠'}`)
      const allNamed = { ...onlySeven, sourceChecks: anchor.source.map((_, index) => ({ source: index, verdict: '相關', quote: anchorQuote(index), how: '合成:每一則都點名' })) }
      const greenErrors = judge([{ ...anchor, decisions: [allNamed] }, ...realOther]).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(greenErrors.length === 0)
      console.log(`${greenErrors.length === 0 ? 'PASS' : 'FAIL'}  對照:BL-011 判定點名全部 ${anchor.source.length} 則原話 → ${greenErrors.length ? `紅(${greenErrors[0]})` : '綠'}`)
      // 接線:同兩份文件改走 validateBacklog(--check / --generate / merge-point 走的那條),不直接呼叫 decisionProblems ——
      // validateBacklog 沒接上判定時,上面兩格照綠、這兩格紅(2026-12-14 規格核對:拿掉 validateBacklog 裡那一行 selftest 仍全綠)
      const withAnchor = (decisions) => ({ ...doc, items: doc.items.map(item => item.id === anchor.id ? { ...anchor, decisions } : item) })
      const wiredRed = validateBacklog(withAnchor([onlySeven]), schema).filter(error => error.startsWith('BL-011: 判定 D1'))
      results.push(wiredRed.some(error => error.includes('source[6]')))
      console.log(`${wiredRed.some(error => error.includes('source[6]')) ? 'PASS' : 'FAIL'}  接線:validateBacklog 跑 BL-011 判定只點 source[7] → ${wiredRed.length ? `紅、點名 source[6](${wiredRed[0].slice(0, 60)}…)` : '綠(validateBacklog 沒接判定)'}`)
      // 正本的其他判定(D2…)照留:evidence 會指到它們,只換掉 D1 才是「比原樣不多任何一條錯」(e34fd632 套進 D2 / D3 之後只留 D1 = 假紅)
      expect('接線:validateBacklog 跑 BL-011 判定點名全部原話(比原樣不多任何一條錯)', validateBacklog(withAnchor([allNamed, ...(anchor.decisions || []).filter(item => item.id !== allNamed.id)]), schema), false)
      // evidence 的判定字樣:2026-12-14 那三條(F2 規格核對、更正、結構題併回)以「上線日 = 前一天」重判 —— 沒指到判定紀錄 → 每條都紅;指到 → 綠
      const strip = (entry) => entry.replace(/[((]?判定紀錄\s*(?:D\d+\s*[、,,和與及]?\s*)+[))]?/g, '')
      const marked = (anchor.evidence || []).filter(entry => DECISION_MARKER_RE.test(entry) && /\d{4}-\d{2}-\d{2}/.exec(entry)?.[0] === '2026-12-14')
      if (marked.length < 1) { results.push(false); console.log('FAIL  判定字樣真實樣本:BL-011 沒有 2026-12-14 寫了協調者判定字樣的 evidence(儀器失效:沒有樣本)') } else {
        const unreferenced = { ...anchor, decisions: [allNamed], evidence: marked.map(strip) }
        const markerRed = judge([unreferenced, ...realOther], { markerAfter: '2026-12-13' }).filter(error => /^BL-011: evidence\[\d+\]/.test(error))
        results.push(markerRed.length === marked.length)
        console.log(`${markerRed.length === marked.length ? 'PASS' : 'FAIL'}  弄壞:BL-011 的 ${marked.length} 條 2026-12-14 判定 evidence 不指判定紀錄(上線日當前一天)→ 紅 ${markerRed.length} 條`)
        const referenced = { ...unreferenced, evidence: marked.map(entry => `${strip(entry)}(判定紀錄 D1)`) }
        const markerGreen = judge([referenced, ...realOther], { markerAfter: '2026-12-13' }).filter(error => error.startsWith('BL-011: '))
        results.push(markerGreen.length === 0)
        console.log(`${markerGreen.length === 0 ? 'PASS' : 'FAIL'}  對照:同 ${marked.length} 條指到判定紀錄 D1 → ${markerGreen.length ? `紅(${markerGreen[0]})` : '綠'}`)
      }
    }
    // 真實正本上已登記的判定(有才驗):拿掉某筆的第一則本項點名 → 紅且點名該項
    const probe = doc.items.find(item => item.decisions?.some(entry => entry.sourceChecks.some(check => check.item === undefined)))
    if (!probe) console.log('SKIP  判定真實正本:正本還沒有任何判定紀錄(上面的合成與 BL-011 樣本照跑)')
    else {
      const realBase = decisionProblems(doc)
      expect('原樣:判定紀錄(真實正本)', realBase, null)
      const cut = clone(); const target = cut.items.find(item => item.id === probe.id).decisions.find(entry => entry.sourceChecks.some(check => check.item === undefined))
      target.sourceChecks.splice(target.sourceChecks.findIndex(check => check.item === undefined), 1)
      const cutErrors = decisionProblems(cut).filter(error => !realBase.includes(error))
      results.push(cutErrors.some(error => error.startsWith(`${probe.id}: 判定 ${target.id}`)))
      console.log(`${cutErrors.length ? 'PASS' : 'FAIL'}  弄壞:${probe.id} 判定 ${target.id} 拿掉一則點名 → ${cutErrors.length ? `紅(${cutErrors[0].slice(0, 80)}…)` : '綠'}`)
    }
  }
  const failed = results.filter(ok => !ok).length
  console.log(`\n═══ backlog selftest ${results.length - failed}/${results.length} PASS ═══`)
  return failed === 0
}

const isMain = isDirectRun(import.meta.url)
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
      const notes = {}
      const errors = checkRepository(root, notes)
      if (errors.length) throw new Error(`${errors.length} problem(s):\n  ${errors.join('\n  ')}`)
      console.log('Backlog PASS: 正本、單一住處、視圖皆一致')
      if (notes.landed) console.log(`  落地錨點(scripts/lib/anchored-ref.mjs):舊錨點同句多處 ${notes.landed.multiple} 處走過渡(唯一規則生效前 ${LANDED_UNIQUE_BASE.slice(0, 8)} 那一版正本就有、而且那一版的檔裡就不唯一的舊債;0 處時拿掉 LANDED_UNIQUE_BASE 分支)、行號提示位移 ${notes.landed.moved} 處(不紅;合回點 node scripts/lib/anchored-ref.mjs --fix governance/backlog/items.json)`)
    } else if (mode === '--selftest') {
      if (!selftest(root)) process.exit(1)
    } else if (mode === '--scaffold' || mode === '--brief') {
      const doc = readJson(root, ITEMS_PATH)
      let goals = null
      if (mode === '--brief') {
        try { goals = briefGoals(readJson(root, GOAL_COVERAGE_PATH)) } catch { goals = null }
        if (!goals) console.error(`(讀不到 ${GOAL_COVERAGE_PATH} 的目標原話:這份 brief 沒有印「所有任務共同的目標原話」段 —— 量不到,不是沒有目標)`)
      }
      const ids = process.argv.slice(3).filter(arg => /^BL-\d{3}$/.test(arg))
      if (!ids.length) throw new Error(`${mode} 要給至少一個 BL 編號`)
      for (const id of ids) {
        const item = doc.items.find(entry => entry.id === id)
        if (!item) throw new Error(`${id} 不在 ${ITEMS_PATH}`)
        if (mode === '--scaffold' && !USER_KINDS.has(item.kind)) throw new Error(`${id} 是 ${item.kind},原話逐句覆蓋只給 user 類(--brief 可以印它的全文)`)
        console.log(mode === '--scaffold' ? JSON.stringify(scaffoldCoverage(item), null, 2) : renderBrief(item, { goals }))
      }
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
      console.error('用法: node scripts/generators/backlog.mjs --generate|--check|--selftest|--decisions|--scaffold BL-xxx|--brief BL-xxx … [--root <dir>]')
      process.exit(2)
    }
  } catch (error) {
    console.error(`Backlog FAIL: ${error.message}`)
    process.exit(1)
  }
}
